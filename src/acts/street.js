// Acts 1 + 2: the pack rises over the sleeping casbah like the sun, brings the day with it, flies up to us, then tears open
import * as THREE from 'three';
import gsap from 'gsap';
import { lerp, seg, sseg, smooth, glide, track } from '../util.js';
import { makeBag } from '../gl/bag.js';
import { Burst } from '../gl/chips.js';
import { town, palm, ConeGuy } from '../gl/casbah.js';
import { wordGeometry } from '../gl/words.js';
import { canvasTex, drawFrieze, FRIEZE } from '../gl/textures.js';
import { makeSky } from '../gl/engine.js';
import { dawn, dawnUniforms } from '../gl/dawn.js';
import { SCALE } from './tunnel.js';
import { Kick } from '../gl/kit.js';
import { PACK } from '../poke.js';

const RIM = .51; // height of the torn edge on the bag
const S = 1.25, REST = new THREE.Vector3(0, .2, 0);

// Both acts run on one line of time: 0 is where act 2 starts, and act 1 is the stretch before it
// (as long as the two --h values in index.html make it). Every curve below crosses 0 without a stop.
const T0 = -230 / 430, FAR = 13.1, TURN = Math.PI * 2; // FAR: how far behind the parapet the pack comes up
const RISE = glide([[T0, 0], [-.25, 1]]); // out from behind the roofs
const NEAR = glide([[T0, 0], [-.4, .1], [-.18, .6], [.05, 1]]); // from over there to right here
const LIGHT = glide([[T0, .27], [-.42, .36], [-.29, .62], [-.15, 1.25], [.02, 3.4]]); // size of the disc of day
const YAW = glide([[T0, -.42], [-.2, -.12], [.1, TURN * .5], [.36, TURN]]);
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

    this.town = town({ seed: 11 }); g.add(this.town.group); const w = (this.wave = dawnUniforms()), T = this.town, two = (mat, k) => dawn(mat, w, NIGHT[k], DAY[k]);
    T.setWindows('#ffd772', '#2a1558', 1.1); T.win.geometry.setAttribute('aDay', T.win.instanceColor.clone()); T.setWindows('#ffbf52', '#161d52', 2.1); dawn(T.win.material, w, NIGHT.wall, DAY.wall, true);
    two(T.mat, 'wall'); T.dome.color.set('#fff'); two(T.dome, 'dome'); w.uFogN.value.copy(NIGHT.fog); w.uFogD.value.copy(DAY.fog);
    this.palms = [[-4.6, -2.4, -6.6, 1.05, 2], [4.9, -2.6, -7.4, 1.15, 5], [-8.4, -1.6, -11, 1.2, 9], [9.4, -1.8, -12.5, 1.3, 4]].map(([x, y, z, s, seed]) => { const p = palm(seed); p.position.set(x, y, z); p.scale.setScalar(s); two(p.userData.trunkM, 'trunk'); two(p.userData.leafM, 'leaf'); g.add(p); return p; });

    // Parapet with the Amazigh frieze
    const fr = canvasTex(2048, 512, (c, w, h) => drawFrieze(c, w, h, FRIEZE, 128), { repeat: true }); fr.repeat.set(2.4, 1);
    this.wallMat = two(new THREE.MeshStandardMaterial({ map: fr, roughness: .9 }), 'flagst'); this.topMat = two(new THREE.MeshStandardMaterial({ color: '#c23a2a', roughness: .95 }), 'flagst');
    const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 1.25, .9), [this.topMat, this.topMat, this.topMat, this.topMat, this.wallMat, this.topMat]); wall.position.set(0, -1.72, .55); wall.receiveShadow = true; g.add(wall); this.wall = wall;

    this.guys = [[-1.3, -.68, .72, 1, .34], [-.66, -.8, .86, .74, .16], [1.86, -1.02, -.02, .8, -.3]].map(([x, y, z, s, ry], i) => { const c = new ConeGuy(lib.geo.cone, lib.mat, i + 1); c.base = y; c.s = s; c.group.position.set(x, y, z); c.group.rotation.y = ry; g.add(c.group); return c; });

    this.bag = makeBag('mhajeb', { lib, hi: true, inside: true }); this.holder = new THREE.Group(); this.holder.add(this.bag.group); this.bag.group.scale.setScalar(S); g.add(this.holder);
    this.holder.traverse((o) => [].concat(o.material || []).forEach((m) => { m.fog = false; if (m.clearcoat) { m.emissive.set('#fff'); m.emissiveMap = m.map; } })); // it carries its own light, however far away

    this.word = new THREE.Mesh(wordGeometry('rifkus', { depth: .26, bevel: .03 }), [new THREE.MeshPhysicalMaterial({ color: '#8a7410', roughness: .3, clearcoat: 1, clearcoatRoughness: .2, emissive: '#ffd90a', emissiveIntensity: .8, fog: false }), new THREE.MeshStandardMaterial({ color: '#0d4f9e', roughness: .45, emissive: '#0d4f9e', emissiveIntensity: .5, fog: false })]); g.add(this.word);
    this.burst = new Burst([lib.geo.cone, lib.geo.cone, lib.geo.leaf], lib.mat, 84, { seed: 21, speed: [1.8, 3.9], cone: .46, g: 4, scale: [.13, .24] }); g.add(this.burst.group);

    this.kick = new Kick(); this.wkick = new Kick(); this.up = 0; this.wk = 0; this.c = C('#000'); this.pos = REST.clone(); this.bq = new THREE.Vector2();
    this.cam = track([[T0, [.5, .2, 6.2]], [-.3, [.5, .16, 5.7]], [0, [.5, .12, 4.6]], [.2, [.5, .1, 4.1]], [.42, [-.15, .75, 3.9]], [.62, [0, 1.15, 4.3]], [.78, [0, 2.5, 2.7]], [.9, [0, 2.6, 1.2]], [1, [0, 2.4, .6]]]);
    this.look = track([[T0, [.5, .28, 0]], [-.3, [.5, .42, 0]], [0, [.5, .14, 0]], [.2, [.42, .16, 0]], [.42, [0, .5, 0]], [.62, [0, .85, 0]], [.78, [0, .84, 0]], [.9, [0, .7, 0]], [1, [0, .5, 0]]]);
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

  // Entrance: the pack comes up from behind the roofs and the name comes up after it
  enterHero(delay = 0) {
    this.up = this.wk = 0; gsap.killTweensOf(this, 'up,wk'); const k = this.app.calm ? .01 : 1;
    gsap.to(this, { up: 1, duration: 3.4 * k, delay: delay * k, ease: 'power2.out' }); gsap.to(this, { wk: 1, duration: 2 * k, delay: (delay + .5) * k, ease: 'power3.out' });
  }

  // Where the pack is. Far away it is as many times bigger as it is further, so coming closer never looks like a jump
  fly(p, c) {
    const pz = this.app.eng.portrait, u = NEAR(p), d = (c.z + FAR) ** (1 - u) * c.z ** u, k = sseg(u, .14, 1), x = lerp(pz ? -.058 : -.118, -c.x / c.z, k), y = lerp(lerp(-.25, lerp(.02, .155, RISE(p)), this.up), (REST.y - c.y) / c.z, k);
    this.pos.set(c.x + x * d, c.y + y * d, c.z - d); this.lean = 4 * k * (1 - k); this.far = 1 - k; return (this.size = d / c.z * lerp(.9, 1, k));
  }

  update(ph, pt, dt, t) {
    const { app } = this, eng = app.eng, cam = eng.camera, b = this.holder, p = (this.p = pt > 0 ? pt : (1 - ph) * T0), still = 1 - sseg(p, 0, .1), mx = app.mouse.x, my = app.mouse.y;

    // Camera: one crane shot. It follows the pack up, closes in, then settles onto the tunnel's own path before it reaches the mouth
    const c = this.cam(p, []), l = this.look(p, []), w = 1 - sseg(p, .66, .84); if (eng.portrait) { c[2] = lerp(c[2], c[2] * 1.42, w); c[0] -= c[0] * w; l[0] *= 1 - w; c[1] -= .34 * w; l[1] -= .34 * w; }
    cam.position.set(...c); const big = this.fly(p, cam.position); cam.position.x += mx * .22 * w; cam.position.y += my * .1 * w;
    cam.up.set(0, 1, 0); cam.lookAt(l[0], l[1], l[2]); const j = sseg(p, .7, .93); if (j > 0) { this.fromTunnel((p - 1) * this.ratio); cam.position.lerp(this.sp, j); cam.quaternion.slerp(this.sq, j); }

    // The day is a disc that grows out of the pack
    const v = this.sky.u, R = LIGHT(p) * (eng.portrait ? lerp(.66, 1, sseg(p, T0, -.12)) : 1) * sseg(this.up, .2, .9), d = sseg(R, .5, 1.35), o = cam.position, q = this.bq.set((this.pos.x - o.x) / (o.z - this.pos.z), (this.pos.y - o.y) / (o.z - this.pos.z)), a = sseg(p, 0, .22); q.set(lerp(q.x, 0, a), lerp(q.y, .04, a));
    v.uDay.value = Math.min(1, R / 3.4); v.uT.value = t; v.uC.value.copy(q); v.uEdge.value = lerp(.1, .28, d); v.uStar.value = R < 1.6 ? 1 : 0; v.uMoon.value = v.uStar.value; eng.portrait ? v.uMP.value.set(.09, .225) : v.uMP.value.set(.05, .205);
    const W = this.wave; W.uC.value.copy(q); W.uEdge.value = v.uEdge.value; W.uR.value = R < 2 ? R : R + (R - 2) * 1e4;
    this.palms.forEach((m, i) => (m.userData.leaf.rotation.z = Math.sin(t * .8 + i) * .035)); const m = (k) => this.c.copy(NIGHT[k]).lerp(DAY[k], d);
    this.hemi.color.copy(m('hemiA')); this.hemi.groundColor.copy(m('hemiB')); this.hemi.intensity = lerp(1.35, 1.05, d); this.key.color.copy(m('key')); this.key.intensity = lerp(1.7, 2.1, d);
    this.rim.position.set(this.pos.x - 1.8 * big, this.pos.y + 1.2 * big, this.pos.z - 1.6 * big); this.rim.distance = 9 * big; this.rim.intensity = lerp(16, 12, d) * big ** 1.6 * lerp(1, .4 * smooth(this.up), this.far); this.bag.mats.forEach((k) => (k.emissiveIntensity = .3 * this.far));
    eng.scene.fog.color.copy(m('fog')); eng.scene.fog.near = 9; this.day = d; eng.scene.fog.far = lerp(58, 74, d); eng.scene.environment = eng.mixEnv(app.envs.night, app.envs.day, d); eng.scene.environmentIntensity = lerp(.85, .42, d);

    // The cones sleep on the wall until the light gets to them
    this.guys.forEach((g, i) => { const s = g.group.position, z = o.z - s.z, x = (s.x - o.x) / z, y = (g.base - o.y) / z, on = (1 - sseg(Math.hypot(x - q.x, y - q.y), R - .22, R)) * sseg(p, T0, -.43); g.update(dt, t, on, p < 0 ? (q.x - x) * 3 : null, 1); g.group.visible = p < .8; s.y -= sseg(p, .58, .74) * 2.4 + (i === 2 ? sseg(p, 0, .12) * 1.6 : 0); });
    if (p > -.33 && !this.woke) { this.woke = true; if (p < .1) app.sfx.win(); } else if (p < -.45) this.woke = false;

    // Act 2: spin, peel, erupt, dive in
    const u = this.bag.u; u.uTime.value = t;
    const peel = seg(p, .4, .6), tilt = sseg(p, .36, .5) * (1 - sseg(p, .66, .8)) * .16; u.uPeel.value = peel; u.uOpen.value = sseg(p, .46, .68); u.uTear.value = p > .395 ? 1 : 0; this.bag.strip.visible = p > .395 && p < .84; u.uVoid.value = sseg(p, .62, .76) + sseg(p, .8, .88);
    const fly = seg(p, .56, .78); this.bag.strip.position.set(fly * 2.4, fly * 2.1 - fly * fly * 1.1, fly * 1.6); this.bag.strip.rotation.set(fly * 4, fly * 3, fly * -5);
    b.position.copy(this.pos); b.position.y += Math.sin(t * 1.5) * .025 * still * big; b.scale.setScalar(big); b.rotation.set(tilt + my * .12 * still + this.lean * .2, YAW(p) + mx * .32 * (1 - sseg(p, .62, .74)), Math.sin(t * .9) * .018 * still - this.lean * .2); u.uWind.value = .04 * still;
    if (!this.kick.still) { const k = this.kick.at(t); b.position.x += k.x * big; b.position.y += k.y * big; b.position.z += k.z * big; b.rotation.z -= k.x * .9; b.rotation.x += k.z * .5; b.scale.set(big * (1 + k.sq), big * (1 - k.sq), big * (1 + k.sq * 1.4)); }
    this.burst.group.position.set(0, REST.y + .55 * S, 0); this.burst.set((p - .5) * 6.6); if (p > .84) this.burst.group.visible = false;

    eng.bloom.strength = lerp(.42, .12, d); eng.fx.uCon.value = lerp(.35, .3, d); eng.fx.uSat.value = .14; eng.fx.uHeat.value = 0; this.stick(cam, eng, t, this.wk * (1 - sseg(p, -.35, -.13))); eng.fx.uVig.value = lerp(.5, .25, d);
  }
  arrive() {}
  // Before it tears, the packet only squeezes and hops; once it is open, chips fly out of it. The cones wake up, the name turns over
  touch(P) {
    const { app, p, size: K } = this, { fx, sfx } = app, C = ['#ffd27a', '#e07a1c'];
    if (p < .8) P.box(this.bag.group, (q, x) => {
      this.kick.hit(app.T, this.sp.subVectors(this.pos, q).setZ(-.3 * K).normalize(), { push: .14, sq: .1, hop: .12 }); sfx.play('foil', { pan: x, g: 1.3 }); sfx.play('rattle', { pan: x, at: .05 });
      if (p > .5) { sfx.play('toss', { pan: x, g: .8 }); fx.burst('cone', this.mouth, 8, { size: .22, speed: 1, up: 3.6, from: .15, g: 5.4, life: 1.5 }); } fx.burst('crumb', q, 10, { col: C, size: .018, speed: 1.2, up: 1, g: 4, k: K });
    }, this, PACK);
    for (const g of this.guys) if (g.group.visible) P.ball(g.group.position, .4 * g.s, (q, x) => { g.hop(app.T); sfx.play('giggle', { pan: x, rate: 1.25 - g.s * .25 }); sfx.play('pop', { pan: x, g: .5 }); }, g);
    if (this.word.visible) P.box(this.word, (q, x) => { this.wkick.hit(app.T, this.sp.set(0, 0, 0), { sq: .2, turn: 1, hop: .16 }); sfx.play('doum', { pan: x }); sfx.play('tek', { pan: x, at: .16 }); sfx.play('tek', { pan: x, at: .3 }); }, this.word);
  }

  // The 3D name sits exactly where the DOM headline is, whatever the viewport. It comes up after the pack and goes back down as the pack takes off
  stick(cam, eng, t, k) {
    const w = this.word, el = (this.slot ||= document.querySelector('h1')); w.visible = k > .001; if (!w.visible) return;
    const r = el.getBoundingClientRect(); if (!r.width || r.bottom < -r.height) { w.visible = false; return; }
    const D = 4.2, hh = Math.tan(cam.fov * Math.PI / 360) * D, s = (r.width / eng.h) * 2 * hh / (w.geometry.boundingBox.max.x - w.geometry.boundingBox.min.x);
    cam.updateMatrixWorld(); w.position.set(((r.left + r.width / 2) / eng.w * 2 - 1) * hh * eng.aspect, -((r.top + r.height * .4) / eng.h * 2 - 1) * hh - (1 - k) * hh * 1.7, -D).applyMatrix4(cam.matrixWorld);
    w.quaternion.copy(cam.quaternion); w.rotateY(Math.sin(t * 1.1) * .16 - .1 + this.app.mouse.x * .2); w.rotateX(Math.sin(t * .8) * .06 + .05); w.rotateX((1 - k) * .6); w.scale.setScalar(s * .96); if (!this.wkick.still) { const q = this.wkick.at(t); w.translateY(q.y * hh); w.rotateX(-q.turn); w.scale.multiply(this.sp.set(1 + q.sq, 1 - q.sq, 1 + q.sq)); }
  }
}
