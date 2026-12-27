// The whole range pegged out on an Algiers rooftop clothesline
import * as THREE from 'three';
import { clamp, lerp, sseg, seg, damp } from '../util.js';
import { TOP } from './tunnel.js';
import { SEAM } from '../gl/engine.js';
import { shapeOf } from './flavors.js';
import { FLAVORS } from '../flavors.js';
import { makeBag } from '../gl/bag.js';
import { town, palm } from '../gl/casbah.js';
import { canvasTex, drawFrieze } from '../gl/textures.js';
import { makeSky } from '../gl/engine.js';
import { Kick } from '../gl/kit.js';
import { KIND } from '../gl/fx.js';
import { PACK } from '../poke.js';

export const GAP = 2.05, POST = GAP / 2; const ROPE_Y = 1.0, BS = 1.24;

export class Line {
  constructor(app) {
    this.app = app; const g = (this.group = new THREE.Group()), { lib } = app, n = FLAVORS.length, X0 = 9, X1 = -(n - 1) * GAP - 9, W = X0 - X1, mid = (X0 + X1) / 2;
    this.sky = makeSky(); const s = this.sky.u; s.uTop.value.set('#1c86d8'); s.uBot.value.set('#a9e0f2'); s.uStar.value = 0; s.uMoon.value = 0; s.uSea.value = 1; s.uSeaCol.value.set('#0f74b8'); g.add(this.sky.mesh);
    this.hemi = new THREE.HemisphereLight('#cfeaff', '#d9b98c', 1.05); this.sun = new THREE.DirectionalLight('#fff0d0', 3.1); this.sun.castShadow = true; const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.camera.left = -6; sc.camera.right = 6; sc.camera.bottom = -4; sc.camera.top = 4; sc.camera.far = 20; sc.radius = 3; sc.bias = -.0006; sc.normalBias = .02; g.add(this.hemi, this.sun, this.sun.target);

    // White city tumbling down to the bay
    this.t = town({ seed: 23, rows: 7, z0: -9, dz: 3.8, width: W + 14, valley: 40, foot: -7.6, rise: .15, litRatio: .55, minaret: [-7, -20] }); this.t.group.position.x = mid; this.t.mat.color.set('#f4efe4'); this.t.mat.envMapIntensity = .35; this.t.dome.color.set('#1a9a8c'); this.t.setWindows('#2f86c9', '#3a4a5c', 1); g.add(this.t.group);
    [[2.6, -5.3, -8.5, 1.3, 3], [-11, -5.1, -9, 1.3, 7], [-19.5, -5.4, -8.5, 1.3, 12], [-31, -5.2, -9, 1.3, 15]].forEach(([x, y, z, k, sd]) => { const p = palm(sd, 4.4); p.position.set(x, y, z); p.scale.setScalar(k); p.userData.trunkM.color.set('#8a6238'); p.userData.leafM.color.set('#3f8f3a'); g.add(p); (this.palms ||= []).push(p); });

    // Rooftop
    const tile = canvasTex(512, 512, (c) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 150 + ((x * 7 + y * 13) % 5) * 7; c.fillStyle = `rgb(${v + 52},${v * .56},${v * .36})`; c.fillRect(x * 128, y * 128, 128, 128); c.strokeStyle = 'rgba(90,40,20,.55)'; c.lineWidth = 5; c.strokeRect(x * 128, y * 128, 128, 128); } }, { repeat: true }); tile.repeat.set(W / 2.4, 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, 6), new THREE.MeshStandardMaterial({ map: tile, roughness: .85 })); floor.rotation.x = -Math.PI / 2; floor.position.set(mid, -1.62, .4); floor.receiveShadow = true; g.add(floor);
    const lime = new THREE.MeshStandardMaterial({ color: '#fbf8ef', roughness: .95, envMapIntensity: .5 }), fz = canvasTex(1024, 256, (c, w, h) => drawFrieze(c, w, h, ['#0f6fae', '#07355e', '#fff6d8', '#f2b21c'], 64), { repeat: true }); fz.repeat.set((W + 12) / 1.5, 1);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(W + 12, .82, .26), lime); wall.position.set(mid, -1.21, -1.75); wall.castShadow = wall.receiveShadow = true; const band = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, .38), new THREE.MeshStandardMaterial({ map: fz, roughness: .6 })); band.position.set(mid, -1.12, -1.617); band.receiveShadow = true; const cap = new THREE.Mesh(new THREE.BoxGeometry(W + 12, .07, .36), lime); cap.position.set(mid, -.78, -1.75); g.add(wall, band, cap);

    // Rope with sag, posts every two bags
    const pts = [], posts = []; for (let i = -2; i <= n + 2; i += 2) posts.push(POST - i * GAP); for (let x = X0; x >= X1; x -= .25) { pts.push(new THREE.Vector3(x, this.ropeY(x), 0)); }
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 420, .016, 7), new THREE.MeshStandardMaterial({ color: '#e9dcc0', roughness: 1 })); rope.castShadow = true; g.add(rope);
    const pm = new THREE.MeshStandardMaterial({ color: '#178f9a', roughness: .6 }); posts.forEach((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, 3.05, 14), pm); m.position.set(x, -.12, 0); m.castShadow = true; const a = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .6), pm); a.position.set(x, ROPE_Y + .2, 0); g.add(m, a); });

    const pin = new THREE.BoxGeometry(.034, .15, .05), pinM = ['#f7c331', '#e23c24', '#2a8bd4'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: .5 }));
    this.bags = FLAVORS.map((f, i) => { const b = makeBag(f.id, { lib, hi: true, wind: .05 }), h = new THREE.Group(), x = -i * GAP; h.position.set(x, this.ropeY(x), 0); b.group.scale.setScalar(BS); b.group.position.y = -.6 * BS; h.add(b.group); [-.26, .26].forEach((o, j) => { const p = new THREE.Mesh(pin, pinM[(i + j) % 3]); p.position.set(o, .01, 0); p.castShadow = true; h.add(p); }); g.add(h); return { ...b, h, i, foc: 0, kick: new Kick() }; });
    this.cloths = [[GAP * 1.35, 'polo'], [GAP * 2.2, 'rug', 0], [-GAP * (n + .3), 'jersey'], [-GAP * (n + 1.2), 'rug', 1], [-GAP * (n + 2.1), 'polo']].map(([x, k, v]) => this.cloth(x, k, v)); this.lift = 0;
  }
  ropeY(x) { return this.sag((((POST - x) % (GAP * 2)) + GAP * 2) % (GAP * 2) / (GAP * 2)); }
  sag(k) { return ROPE_Y - Math.sin(Math.PI * k) * .13 + (k < .02 || k > .98 ? .02 : 0); }

  cloth(x, kind, v = 0) { // the neighbours' washing, with a certain blue polo
    const tex = canvasTex(512, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      if (kind === 'rug') { c.save(); c.scale(1, .5); drawFrieze(c, w, 512, v ? ['#177c74', '#063b3a', '#ffe9b0', '#f2901d'] : ['#c22a1a', '#3a0a12', '#ffd56a', '#f2901d'], 128); c.translate(0, 512); drawFrieze(c, w, 512, v ? ['#177c74', '#063b3a', '#ffe9b0', '#f2901d'] : ['#c22a1a', '#3a0a12', '#ffd56a', '#f2901d'], 128); c.restore(); return; }
      const [a, b] = kind === 'polo' ? ['#1b62b8', '#0d3f86'] : ['#ffffff', '#0a8a4a']; c.fillStyle = a; c.strokeStyle = b; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); [[150, 20], [362, 20], [500, 120], [440, 225], [392, 190], [392, 500], [120, 500], [120, 190], [72, 225], [12, 120]].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); c.stroke();
      if (kind === 'polo') { c.fillStyle = b; c.beginPath(); c.moveTo(178, 20); c.lineTo(334, 20); c.lineTo(256, 92); c.fill(); c.fillStyle = '#2b78d3'; c.beginPath(); c.moveTo(165, 16); c.lineTo(256, 96); c.lineTo(205, 130); c.lineTo(150, 40); c.fill(); c.beginPath(); c.moveTo(347, 16); c.lineTo(256, 96); c.lineTo(307, 130); c.lineTo(362, 40); c.fill(); }
      else { c.fillStyle = b; c.fillRect(120, 240, 272, 60); c.font = '150px Lalezar'; c.textAlign = 'center'; c.fillText('10', 256, 440); c.fillStyle = '#d2222a'; c.font = '90px Lalezar'; c.fillText('★', 256, 215); }
    });
    const u = { uTime: { value: 0 } }, geo = new THREE.PlaneGeometry(1.05, 1.05, 24, 24); geo.translate(0, -.5, 0); const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, alphaTest: .5, roughness: .95 }), dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .5 });
    for (const m of [mat, dep]) m.onBeforeCompile = (s) => { s.uniforms.uTime = u.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <beginnormal_vertex>', `vec3 objectNormal=normalize(vec3(-.35*cos(position.x*5.+uTime*1.8)*(.3-position.y),.25*cos(position.y*4.-uTime*2.2),1.));`).replace('#include <begin_vertex>', 'vec3 transformed=position; { float h=-position.y; transformed.z+=(sin(position.x*5.+uTime*1.8)*.05+sin(h*4.+uTime*2.2)*.07)*h+.1*h*h*sin(uTime*.9); }'); };
    const m = new THREE.Mesh(geo, mat); m.customDepthMaterial = dep; m.castShadow = true; m.position.set(x, this.ropeY(x) + .03, -.02); this.group.add(m); return { m, u, kick: new Kick() };
  }

  at(p) { return lerp(-.55, FLAVORS.length - .45, sseg(p, 0, 1) * .35 + p * .65); }
  near(p) { return p > .85; }
  link(p) { return { seam: true, k: sseg(p, .85, 1), goo: '#ffcf12', seed: 9 }; }
  arrive(from, p, L) { this.lift = 3 * (1 - L.k); }
  goal(p) {
    const n = FLAVORS.length, q = clamp(this.at(p), 0, n - .001), i = Math.floor(q), f = q - i, j = Math.min(n - 1, i + 1), pt = this.app.eng.portrait;
    const last = p > .8, e = sseg(p, 0, .13), out = sseg(p, .78, .9), hop = -.44 + .13 * Math.sin(q * Math.PI * 2 - 1.57) - (pt ? .12 : 0), fall = lerp(lerp(TOP, hop, e), -.8, out), ride = Math.min(TOP, lerp(-SEAM, SEAM, sseg(p, .85, 1)) - .2);
    return { x: Math.sin(q * 2.2) * (pt ? .3 : .42) * e * (1 - out), y: Math.max(fall, ride), d: 4.6, h: lerp(pt ? .25 : .38, pt ? .17 : .27, e * (1 - out)), a: last ? 'leaf' : shapeOf(i), b: last ? 'corn' : shapeOf(j), k: last ? seg(p, .86, .99) : i === j ? 0 : seg(f, .2, .8), fa: last ? 'harissa' : FLAVORS[i].id, fb: last ? 'mhajeb' : FLAVORS[j].id, stiff: 70, spin: 1.4 };
  }
  // Packets swing on their pegs and drop a few chips, the washing flaps
  touch(P) {
    const { app } = this, { fx, sfx } = app, v = (this.tv ||= new THREE.Vector3()); for (const b of this.bags) if (b.h.visible) P.box(b.group, (q, x) => {
      b.kick.hit(app.T, v.set(clamp((b.h.position.x - q.x) * 3, -1, 1), 0, -.8), { push: .24, sq: .06 }); sfx.play('foil', { pan: x, g: 1.3 }); sfx.play('rattle', { pan: x, at: .05 }); v.copy(b.h.position); v.y -= .1; v.z += .16;
      fx.burst(KIND[shapeOf(b.i)], v, 5, { size: .24, speed: .9, up: 2, from: .14, g: 5.4, life: 1.3, dir: new THREE.Vector3(0, 0, .8) }); fx.burst('crumb', q, 9, { col: ['#ffd27a', '#e39a2c'], size: .018, speed: 1.1, up: 1, g: 5 });
    }, b, PACK); for (const c of this.cloths) P.box(c.m, (q, x) => { c.kick.hit(app.T, v.set(q.x > c.m.position.x ? -1 : 1, 0, -1), { push: .3 }); sfx.play('swish', { pan: x }); }, c);
  }
  update(p, dt, t, early) {
    const { app } = this, eng = app.eng, cam = eng.camera, q = this.at(p), x = -q * GAP, pt = eng.portrait, cur = Math.round(q);
    this.sky.u.uT.value = t; this.sun.position.set(x + 2.6, 5.2, 4.6); this.sun.target.position.set(x, -.3, 0); this.palms.forEach((m, i) => (m.userData.leaf.rotation.z = Math.sin(t * 1.1 + i) * .05));
    const vel = clamp(app.vel * .012, -.2, .2);
    this.bags.forEach((b) => { if (Math.abs(b.i - q) > 3.6) { b.h.visible = false; return; } b.h.visible = true; const u = b.u; u.uTime.value = t + b.i * 1.7; b.foc = damp(b.foc, b.i === cur ? 1 : 0, 5, dt); u.uWind.value = lerp(.085, .04, b.foc); b.h.rotation.y = b.foc * (app.mouse.x * .3 + Math.sin(t * .7) * .07) + clamp((b.i - q) * .12, -.3, .3); b.h.rotation.z = Math.sin(t * 1.3 + b.i) * .018 - vel; b.h.position.z = b.foc * .28; const k = b.kick.at(t); b.h.rotation.z += k.x * 1.3; b.h.rotation.x = k.z * -.9; u.uGust.value = k.z * .9; b.h.scale.set(1 + k.sq, 1 - k.sq * .5, 1 + k.sq); });
    this.cloths.forEach((c, i) => { c.u.uTime.value = t + i; c.m.rotation.z = -vel * .8; const k = c.kick.at(t); c.m.rotation.z += k.x * 1.6; c.m.rotation.x = k.z * -1.4; });
    const z = pt ? 6.4 : 6.6, y = pt ? .05 : .22; cam.position.set(x + app.mouse.x * .2, y + app.mouse.y * .08, z); cam.up.set(0, 1, 0); cam.lookAt(x + app.mouse.x * .05, pt ? -.05 : .02, 0); cam.position.y += early ? this.lift : -1.1 * sseg(p, .85, 1);
    eng.scene.fog.color.set('#9fd4ee'); eng.scene.fog.near = 12; eng.scene.fog.far = 95; eng.scene.environment = app.envs.noon; eng.scene.environmentIntensity = .42; eng.scene.environmentRotation.set(0, 0, 0); eng.bloom.strength = .04; eng.fx.uVig.value = .16; eng.fx.uCon.value = .28; eng.fx.uSat.value = .16; eng.fx.uHeat.value = 0;
  }
}
