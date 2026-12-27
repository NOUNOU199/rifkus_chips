// Acts 1 + 2: the bag hangs over the casbah at night, the rope lets go, then it tears open
import * as THREE from 'three';
import gsap from 'gsap';
import { clamp, lerp, seg, sseg, smooth, easeOut, damp, track } from '../util.js';
import { makeBag } from '../gl/bag.js';
import { Burst, Confetti } from '../gl/chips.js';
import { town, palm, ConeGuy } from '../gl/casbah.js';
import { wordGeometry } from '../gl/words.js';
import { canvasTex, drawFrieze, FRIEZE } from '../gl/textures.js';
import { makeSky } from '../gl/engine.js';
import { SCALE } from './tunnel.js';

const RIM = .51; // height of the torn edge on the bag
const S = 1.25, REST = new THREE.Vector3(0, .2, 0), PIVOT = new THREE.Vector3(0, 3.7, 0), LEN = PIVOT.y - REST.y, AMP = .56, OMEGA = 1.42;
const C = (h) => new THREE.Color(h);
const NIGHT = { wall: C('#3b4796'), dome: C('#2f6d8c'), sign: C('#ffd21a'), trunk: C('#1a2050'), leaf: C('#1c2a63'), hemiA: C('#5f74d8'), hemiB: C('#1a1c4a'), key: C('#9db4ff'), fog: C('#1f2a6b'), flagst: C('#8d83c9') };
const DAY = { wall: C('#5a3bb0'), dome: C('#1f9c86'), sign: C('#ffe22e'), trunk: C('#2b1763'), leaf: C('#33208a'), hemiA: C('#ffc58a'), hemiB: C('#7a2a6a'), key: C('#ffedd0'), fog: C('#d9602a'), flagst: C('#ffffff') };

export class Street {
  constructor(app) {
    this.app = app; const g = (this.group = new THREE.Group()), { lib } = app;
    this.sky = makeSky(); g.add(this.sky.mesh);
    this.hemi = new THREE.HemisphereLight('#fff', '#000', 1.1); this.key = new THREE.DirectionalLight('#fff', 2.2); this.key.position.set(3.2, 5, 5.5); this.key.castShadow = true;
    const sc = this.key.shadow; sc.mapSize.set(1024, 1024); sc.camera.left = sc.camera.bottom = -3.4; sc.camera.right = sc.camera.top = 3.4; sc.camera.far = 14; sc.radius = 5; sc.bias = -.0008; sc.normalBias = .02;
    this.rim = new THREE.PointLight('#ffb14a', 14, 9, 1.6); this.rim.position.set(-1.8, 1.4, -1.6); g.add(this.hemi, this.key, this.key.target, this.rim);

    this.town = town({ seed: 11 }); g.add(this.town.group); this.town.setWindows('#ffbf52', '#161d52', 2.1);
    this.palms = [[-4.6, -2.4, -6.6, 1.05, 2], [4.9, -2.6, -7.4, 1.15, 5], [-8.4, -1.6, -11, 1.2, 9], [9.4, -1.8, -12.5, 1.3, 4]].map(([x, y, z, s, seed]) => { const p = palm(seed); p.position.set(x, y, z); p.scale.setScalar(s); g.add(p); return p; });

    // Parapet with the Amazigh frieze
    const fr = canvasTex(2048, 512, (c, w, h) => drawFrieze(c, w, h, FRIEZE, 128), { repeat: true }); fr.repeat.set(2.4, 1);
    this.wallMat = new THREE.MeshStandardMaterial({ map: fr, roughness: .9 }); this.topMat = new THREE.MeshStandardMaterial({ color: '#a32115', roughness: .95 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 1.25, .9), [this.topMat, this.topMat, this.topMat, this.topMat, this.wallMat, this.topMat]); wall.position.set(0, -1.72, .55); wall.receiveShadow = true; g.add(wall); this.wall = wall;

    this.guys = [[-1.3, -.68, .72, 1, .34], [-.66, -.8, .86, .74, .16], [1.86, -1.02, -.02, .8, -.3]].map(([x, y, z, s, ry], i) => { const c = new ConeGuy(lib.geo.cone, lib.mat, i + 1); c.base = y; c.s = s; c.group.position.set(x, y, z); c.group.rotation.y = ry; g.add(c.group); return c; });

    this.bag = makeBag('mhajeb', { lib, hi: true, inside: true }); this.holder = new THREE.Group(); this.holder.add(this.bag.group); this.bag.group.scale.setScalar(S); g.add(this.holder);
    const ropeT = canvasTex(64, 64, (c) => { c.fillStyle = '#b98a4c'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#6e4a1f'; c.lineWidth = 9; for (let i = -1; i < 4; i++) { c.beginPath(); c.moveTo(-10, i * 32 + 32); c.lineTo(74, i * 32); c.stroke(); } }, { repeat: true }); ropeT.repeat.set(1, 34);
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1, 10, 1), new THREE.MeshStandardMaterial({ map: ropeT, roughness: 1 })); this.rope.geometry.translate(0, -.5, 0); this.rope.position.copy(PIVOT); g.add(this.rope);
    const clip = (this.clip = new THREE.Mesh(new THREE.TorusGeometry(.045, .012, 8, 20), new THREE.MeshStandardMaterial({ color: '#d8dbe2', metalness: 1, roughness: .25 }))); clip.position.y = .62 * S; this.holder.add(clip);

    this.word = new THREE.Mesh(wordGeometry('rifkus', { depth: .26, bevel: .03 }), [new THREE.MeshPhysicalMaterial({ color: '#8a7410', roughness: .3, clearcoat: 1, clearcoatRoughness: .2, emissive: '#ffd90a', emissiveIntensity: .8, fog: false }), new THREE.MeshStandardMaterial({ color: '#0d4f9e', roughness: .45, emissive: '#0d4f9e', emissiveIntensity: .5, fog: false })]); this.word.scale.setScalar(0); this.wk = 0; g.add(this.word);
    this.conf = new Confetti(); g.add(this.conf.m);
    this.pop = new Burst([lib.geo.cone, lib.geo.ring, lib.geo.potato], lib.mat, 42, { seed: 8, speed: [3, 6], cone: .95, g: 6.5, scale: [.14, .26] }); this.pop.group.position.set(0, .1, -.7); g.add(this.pop.group);
    this.burst = new Burst([lib.geo.cone, lib.geo.cone, lib.geo.leaf], lib.mat, 84, { seed: 21, speed: [1.8, 3.9], cone: .46, g: 4, scale: [.13, .24] }); g.add(this.burst.group);

    this.state = 'idle'; this.day = 0; this.tm = 0; this.dropK = 0; this.pos = REST.clone(); this.vel = new THREE.Vector3(); this.ang = 0; this.popT = -1; this.ropeK = 1; this.joy = 0; this.c = C('#000');
    this.cam = track([[0, [.5, .12, 5.2]], [.2, [.5, .1, 4.1]], [.42, [-.15, .75, 3.9]], [.62, [0, 1.15, 4.3]], [.78, [0, 2.5, 2.7]], [.9, [0, 2.6, 1.2]], [1, [0, 2.4, .6]]]);
    this.look = track([[0, [.5, .12, 0]], [.2, [.42, .16, 0]], [.42, [0, .5, 0]], [.62, [0, .85, 0]], [.78, [0, .84, 0]], [.9, [0, .7, 0]], [1, [0, .5, 0]]]);
    this.unit = 1 / SCALE; this.mouth = new THREE.Vector3(0, REST.y + RIM * S, -.05 * S); this.turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); this.back = this.turn.clone().invert(); this.tp = new THREE.Vector3(); this.tq = new THREE.Quaternion(); this.sp = new THREE.Vector3(); this.sq = new THREE.Quaternion();
  }

  // The bag's mouth is the near end of the tunnel: same place, looking down here and ahead there
  toTunnel(cam, pos, quat) { const c = cam.position, m = this.mouth; pos.set((c.x - m.x) * SCALE, (m.z - c.z) * SCALE, 5 + (c.y - m.y) * SCALE); quat.copy(this.turn).multiply(cam.quaternion); }
  fromTunnel(p) { const m = this.mouth, q = this.tp; this.app.tunnel.pose(p, q, this.tq); this.sp.set(m.x + q.x / SCALE, m.y + (q.z - 5) / SCALE, m.z - q.y / SCALE); this.sq.copy(this.back).multiply(this.tq); }

  // The chip rises out of the bag, waits beside it, then drops in through the middle of the mouth without touching it
  goal(ph, pt) {
    if (pt < .5) return null; const m = this.app.toCam(this.mouth), pz = this.app.eng.portrait, a = sseg(pt, .5, .66), c = sseg(pt, .67, .8), z = sseg(pt, .8, .92), q = 1 - sseg(pt, .9, .97);
    const d = lerp(lerp(m.d, 2.4, a), m.d - .75, c); // always nearer than the rim until it is over the middle of the hole
    return { x: lerp(lerp(m.x, pz ? 0 : -.47, a), m.x * q, c), y: lerp(lerp(m.y, pz ? .5 : .26, a), m.y * q + .5 * (1 - z), c), d: lerp(d, m.d + 1.4 * sseg(pt, .8, 1) - .62, sseg(pt, .78, .86)) * SCALE, h: lerp(lerp(.02, pz ? .26 : .46, a), lerp(.4, .3, sseg(pt, .8, .96)), c), a: 'corn', fa: 'mhajeb', stiff: 80, spin: 1.4 };
  }
  near(p) { return p > .62; }
  link(pt) { // the tunnel shows through the open mouth
    const { toCam } = this.app, m = toCam(this.mouth); let box = null; if (m.d > .75) { box = [1, 1, -1, -1]; for (let i = 0; i < 10; i++) { const a = i * .6283, q = toCam(this.sp.set(this.mouth.x + Math.cos(a) * .46, this.mouth.y - .02, this.mouth.z + Math.sin(a) * .5)); box = [Math.min(box[0], q.x), Math.min(box[1], q.y), Math.max(box[2], q.x), Math.max(box[3], q.y)]; } const d = toCam(this.sp.set(0, this.mouth.y - .5, this.mouth.z)); box[1] = Math.min(box[1], d.y - .2); }
    return { k: .5, full: pt > .996, box, fade: 1 - sseg(pt, .87, .97), mix: sseg(pt, .82, .98) };
  }

  // A long first swing that settles into a gentle sway
  theta(t) { return (AMP * Math.exp(-t * .42) + .085) * Math.sin(OMEGA * t + 1.57); }

  // Entrance: the bag drops in on its rope, the name lands beside it
  enterHero(delay = 0) {
    this.state = 'hang'; this.joy = 0; this.tm = 0; this.ropeK = 1; this.dropK = 0; this.wk = 0; gsap.killTweensOf(this, 'day,k,ropeK,wk,dropK');
    gsap.to(this, { day: 0, duration: .8 }); gsap.to(this, { dropK: 1, duration: 1.25, delay, ease: 'back.out(1.15)' }); gsap.to(this, { wk: 1, duration: 1.2, delay: delay + .45, ease: 'elastic.out(1,.5)' });
  }

  release(instant = false) {
    if (this.state === 'free') return; this.state = 'free'; this.joy = 1; const { fx } = this.app.eng;
    this.from = this.pos.clone(); this.fromA = this.ang; this.k = 0; gsap.killTweensOf(this, 'k,day'); gsap.to(this, { k: 1, duration: instant ? .01 : .9, ease: 'elastic.out(1,.55)' });
    gsap.to(this, { day: 1, duration: instant ? .5 : 1.5, ease: 'power2.inOut' }); gsap.to(this, { ropeK: 0, duration: .5 });
    if (!instant) { gsap.fromTo(fx.uPunch, { value: .5 }, { value: 0, duration: 1.1, ease: 'sine.out' }); this.conf.fire(0, .3, -.6); this.popT = 0; this.app.sfx.win(); }
  }

  update(ph, pt, dt, t) {
    const { app } = this, eng = app.eng, cam = eng.camera; this.tm += this.state === 'hang' ? dt : 0;
    if ((ph > .34 || pt > 0) && this.state !== 'free') this.release(pt > .02); else if (ph < .12 && pt === 0 && this.state === 'free') this.enterHero();
    const b = this.holder;
    if (this.state !== 'free') {
      const th = this.theta(this.tm), L = LEN * lerp(-.25, 1, this.dropK); this.pos.set(PIVOT.x + Math.sin(th) * L, PIVOT.y - Math.cos(th) * L, 0); this.ang = th * 1.12 + Math.cos(OMEGA * this.tm + 1.2) * .06;
      this.rope.visible = true; this.rope.rotation.z = th; this.rope.scale.y = Math.max(.01, L - .62 * S);
    } else { this.pos.lerpVectors(this.from || REST, REST, this.k); this.ang = lerp(this.fromA || 0, 0, this.k); }
    if (this.state === 'free') { this.rope.scale.y = Math.max(.001, (LEN - .62 * S) * this.ropeK); this.rope.visible = this.ropeK > .02; }
    this.clip.visible = this.state !== 'free';

    // Day/night
    const d = this.day, m = (k) => this.c.copy(NIGHT[k]).lerp(DAY[k], d), v = this.sky.u;
    v.uDay.value = d; v.uT.value = t; v.uStar.value = 1 - d; v.uMoon.value = 1 - clamp(d * 2);
    this.town.mat.color.copy(m('wall')); this.town.dome.color.copy(m('dome')); this.palms.forEach((p, i) => { p.userData.trunkM.color.copy(m('trunk')); p.userData.leafM.color.copy(m('leaf')); p.userData.leaf.rotation.z = Math.sin(t * .8 + i) * .035; });
    this.hemi.color.copy(m('hemiA')); this.hemi.groundColor.copy(m('hemiB')); this.hemi.intensity = lerp(1.35, 1.05, d); this.key.color.copy(m('key')); this.key.intensity = lerp(1.7, 2.1, d); this.rim.intensity = lerp(16, 12, d); this.wallMat.color.copy(m('flagst')); this.topMat.color.copy(m('flagst')).multiply(this.c.set('#c23a2a'));
    eng.scene.fog.color.copy(m('fog')); eng.scene.fog.near = 9; eng.scene.fog.far = lerp(58, 74, d); eng.scene.environment = d > .35 ? app.envs.day : app.envs.night; eng.scene.environmentIntensity = lerp(.85, .42, d);
    const wd = d > .5 ? 1 : 0; if (wd !== this.wd) { this.wd = wd; wd ? this.town.setWindows('#ffd772', '#2a1558', 1.1) : this.town.setWindows('#ffbf52', '#161d52', 2.1); }

    this.guys.forEach((g) => g.update(dt, t, this.joy, this.state === 'free' ? null : (this.pos.x - g.group.position.x) * .7)); this.conf.update(dt); if (this.popT >= 0) { this.popT += dt; this.pop.set(this.popT > 4 ? -1 : this.popT); }

    // Act 2: spin, peel, erupt, dive in
    const p = pt, u = this.bag.u; u.uTime.value = t; const fl = 1 - sseg(p, 0, .1), spin = sseg(p, .02, .34) * Math.PI * 2;
    const peel = seg(p, .4, .6), tilt = sseg(p, .36, .5) * (1 - sseg(p, .66, .8)) * .16; u.uPeel.value = peel; u.uOpen.value = sseg(p, .46, .68); u.uTear.value = p > .395 ? 1 : 0; this.bag.strip.visible = p > .395 && p < .84; u.uVoid.value = sseg(p, .62, .76) + sseg(p, .8, .88);
    const fly = seg(p, .56, .78); this.bag.strip.position.set(fly * 2.4, fly * 2.1 - fly * fly * 1.1, fly * 1.6); this.bag.strip.rotation.set(fly * 4, fly * 3, fly * -5);
    const idle = this.state === 'free' ? 1 : 0; b.position.copy(this.pos); b.position.y += Math.sin(t * 1.5) * .025 * idle * fl; b.rotation.set(tilt + app.mouse.y * .12 * idle * fl, spin + app.mouse.x * .32 * idle * (1 - sseg(p, .62, .74)), this.ang);  u.uWind.value = idle ? 0 : .05;
    this.burst.group.position.set(0, REST.y + .55 * S, 0); this.burst.set((p - .5) * 6.6); if (p > .84) this.burst.group.visible = false; this.guys.forEach((g, i) => { g.group.visible = p < .8; g.group.position.y -= sseg(p, .58, .74) * 2.4; if (i === 2) g.group.position.y -= sseg(p, 0, .06) * 1.6; });

    // Camera: a crane shot that settles onto the tunnel's own path before it reaches the mouth
    const c = this.cam(p, []), l = this.look(p, []), pz = eng.portrait ? 1.42 : 1, w = 1 - sseg(p, .66, .84); cam.position.set(c[0] + app.mouse.x * .22 * w, c[1] + app.mouse.y * .1 * w, lerp(c[2], c[2] * pz, w)); if (eng.portrait) { cam.position.x -= c[0] * w; l[0] *= 1 - w; cam.position.y -= .34 * w; l[1] -= .34 * w; }
    cam.up.set(0, 1, 0); cam.lookAt(l[0], l[1], l[2]); const j = sseg(p, .7, .93); if (j > 0) { this.fromTunnel((p - 1) * this.ratio); cam.position.lerp(this.sp, j); cam.quaternion.slerp(this.sq, j); }
    eng.bloom.strength = lerp(.42, .12, d); eng.fx.uCon.value = lerp(.35, .3, d); eng.fx.uSat.value = .14; eng.fx.uHeat.value = 0; this.stick(cam, eng, t); eng.fx.uVig.value = lerp(.5, .25, d);
  }
  arrive() {}

  // The 3D name sits exactly where the DOM headline is, whatever the viewport
  stick(cam, eng, t) {
    const w = this.word, el = (this.slot ||= document.querySelector('h1')); w.visible = this.wk > .01; if (!w.visible) return;
    const r = el.getBoundingClientRect(); if (!r.width || r.bottom < -r.height) { w.visible = false; return; }
    const D = 4.2, hh = Math.tan(cam.fov * Math.PI / 360) * D, s = (r.width / eng.h) * 2 * hh / (w.geometry.boundingBox.max.x - w.geometry.boundingBox.min.x);
    cam.updateMatrixWorld(); w.position.set(((r.left + r.width / 2) / eng.w * 2 - 1) * hh * eng.aspect, -((r.top + r.height * .4) / eng.h * 2 - 1) * hh, -D).applyMatrix4(cam.matrixWorld);
    w.quaternion.copy(cam.quaternion); w.rotateY(Math.sin(t * 1.1) * .16 - .1 + this.app.mouse.x * .2); w.rotateX(Math.sin(t * .8) * .06 + .05); w.rotateZ((1 - this.wk) * .5); w.scale.setScalar(s * .96 * this.wk);
  }
}
