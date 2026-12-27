// Act 6: the rooftop gathering. Bags and chips tumble onto the table (rigid bodies).
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { lerp, sseg, rng, clamp } from '../util.js';
import { TOP } from './tunnel.js';
import { FLAVORS } from '../flavors.js';
import { makePile } from '../gl/bag.js';
import { town, palm, ConeGuy } from '../gl/casbah.js';
import { wordGeometry } from '../gl/words.js';
import { canvasTex, drawFrieze } from '../gl/textures.js';
import { makeSky } from '../gl/engine.js';

const BS = .86, TABLE = .5; // size of a pack, height of the table
// Where every pack ends up: x, y (its middle), z, lean back, turn, roll, flavour
const PACKS = (() => {
  const r = rng(6), a = [], put = (n, x0, x1, y, z, lean, bow, order) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : .5, x = lerp(x0, x1, u); a.push([x, y, z + Math.abs(x) * bow, lean + (r() - .5) * .08, -x * .17 + (r() - .5) * .14, (r() - .5) * .16, order[i % order.length]]); } };
  put(6, -1.62, 1.62, TABLE + .92, -.72, -.1, .12, [3, 0, 6, 2, 7, 4]); // on the crate at the back
  put(4, -1.98, -.72, TABLE + .5, -.2, -.2, .16, [5, 1, 0, 2]); put(4, .72, 1.98, TABLE + .5, -.2, -.2, .16, [6, 3, 5, 0]);
  put(3, -1.72, -.78, TABLE + .3, .5, -.72, .1, [7, 4, 6]); put(3, .78, 1.72, TABLE + .3, .5, -.72, .1, [1, 7, 3]);
  put(2, -3.05, -2.5, .42, .75, -.42, 0, [2, 3]); put(2, 2.5, 3.05, .42, .75, -.42, 0, [4, 5]); put(1, -2.3, -2.3, .2, 1.75, -1.25, 0, [1]); put(1, 2.35, 2.35, .2, 1.75, -1.25, 0, [6]);
  return a;
})();
export class Terrace {
  static async init() { await RAPIER.init(); }
  constructor(app) {
    this.app = app; const g = (this.group = new THREE.Group()), { lib } = app; this.r = rng(12);
    this.sky = makeSky(); const s = this.sky.u; s.uTop.value.set('#0a0a2e'); s.uBot.value.set('#7a3160'); s.uSea.value = 1; s.uSeaCol.value.set('#141a4a'); g.add(this.sky.mesh);
    this.t = town({ seed: 31, rows: 7, z0: -9, dz: 3.6, width: 26, valley: 9, foot: -5.6, rise: .5, litRatio: .62, minaret: [7.6, -18] }); this.t.mat.color.set('#4a3f86'); this.t.dome.color.set('#2f6d8c'); this.t.setWindows('#ffc05a', '#1b1546', 2.2); g.add(this.t.group);
    [[-6.4, -4, -6, 1.3, 2], [6.8, -4, -6.6, 1.35, 8]].forEach(([x, y, z, k, sd]) => { const p = palm(sd); p.position.set(x, y, z); p.scale.setScalar(k); p.userData.trunkM.color.set('#241a4c'); p.userData.leafM.color.set('#2a2560'); g.add(p); });
    g.add(new THREE.HemisphereLight('#8f7ae0', '#5a2a3a', 1.15)); this.lamp = new THREE.SpotLight('#ffcf8a', 74, 16, .85, .7, 1.7); this.lamp.position.set(-1.2, 6.2, 3.6); this.lamp.target.position.set(0, 0, 0); this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(2048, 2048); this.lamp.shadow.radius = 4; this.lamp.shadow.bias = -.0004; this.lamp.shadow.normalBias = .02; const fill = new THREE.PointLight('#ff8a4a', 9, 12, 1.4); fill.position.set(3.6, 3.4, 3.4); g.add(this.lamp, this.lamp.target, fill);

    const zel = canvasTex(1024, 1024, (c, w) => { const n = 8, u = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (x + y) % 2; c.fillStyle = o ? '#e9dcc4' : '#1c6b8f'; c.fillRect(x * u, y * u, u, u); c.save(); c.translate((x + .5) * u, (y + .5) * u); c.fillStyle = o ? '#c8431f' : '#f4e6c2'; for (let k = 0; k < 2; k++) { c.rotate(Math.PI / 4); c.fillRect(-u * .27, -u * .27, u * .54, u * .54); } c.fillStyle = o ? '#f2b21c' : '#1c6b8f'; c.beginPath(); c.arc(0, 0, u * .12, 0, 7); c.fill(); c.restore(); } }, { repeat: true }); zel.repeat.set(4.5, 2.5);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), new THREE.MeshStandardMaterial({ map: zel, roughness: .5, envMapIntensity: .6 })); floor.rotation.x = -Math.PI / 2; floor.position.z = .8; floor.receiveShadow = true; g.add(floor);
    const rugT = canvasTex(1024, 640, (c, w, h) => { drawFrieze(c, w, h / 2, ['#a81d14', '#2c0710', '#f7c64e', '#f2901d'], 128); c.save(); c.translate(0, h); c.scale(1, -1); drawFrieze(c, w, h / 2, ['#a81d14', '#2c0710', '#f7c64e', '#f2901d'], 128); c.restore(); }); const rug = new THREE.Mesh(new THREE.BoxGeometry(6.4, .04, 3.6), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: i === 2 ? '#fff' : '#7a130c', map: i === 2 ? rugT : null, roughness: 1, envMapIntensity: .2 }))); rug.position.set(0, .02, .55); rug.receiveShadow = true; g.add(rug);
    const lime = new THREE.MeshStandardMaterial({ color: '#c9bfe6', roughness: .95, envMapIntensity: .4 }), wall = new THREE.Mesh(new THREE.BoxGeometry(18, .95, .3), lime); wall.position.set(0, .47, -3); wall.receiveShadow = true; g.add(wall); for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.4, .22, .3), lime); m.position.set(-8.6 + i * .75, 1.05, -3); g.add(m); }

    // Meida: low round table with a brass tray
    const grain = canvasTex(512, 512, (c, w, h) => { const q = rng(3); c.fillStyle = '#8a4a20'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const y = q() * h; c.strokeStyle = `rgba(${q() > .5 ? '46,18,6' : '190,120,60'},${.08 + q() * .2})`; c.lineWidth = .6 + q() * 2.6; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * .012 + i) * 5 * q()); c.stroke(); } for (let i = 1; i < 4; i++) { c.fillStyle = 'rgba(20,6,2,.75)'; c.fillRect(0, i * h / 4 - 2, w, 4); } }, { repeat: true });
    const wood = new THREE.MeshStandardMaterial({ map: grain, roughness: .5 }), brass = new THREE.MeshStandardMaterial({ color: '#d89c34', metalness: 1, roughness: .46 }), solid = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    solid(new THREE.CylinderGeometry(2.32, 2.24, .1, 80), wood, 0, TABLE - .05, .1); solid(new THREE.TorusGeometry(2.3, .035, 10, 90), brass, 0, TABLE - .03, .1).rotation.x = Math.PI / 2; solid(new THREE.BoxGeometry(3.9, .42, .52), wood, 0, TABLE + .21, -.72);
    solid(new THREE.LatheGeometry([[0, 0], [.62, 0], [.7, .05], [.73, .055], [.73, .035], [.64, -.02], [0, -.02]].map((q) => new THREE.Vector2(...q)), 64), brass, 0, TABLE + .025, .95); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + .3; solid(new THREE.CylinderGeometry(.07, .05, TABLE - .08, 12), wood, Math.cos(a) * 1.75, (TABLE - .08) / 2, .1 + Math.sin(a) * 1.75); }

    // Neon word + string lights
    this.neon = new THREE.Group(); g.add(this.neon); this.lines = ['slog1', 'slog2'].map((k, i) => { const m = [new THREE.MeshBasicMaterial({ fog: false }), new THREE.MeshStandardMaterial({ color: '#0d4f9e', roughness: .4, emissive: '#1a62d6', fog: false })], w = new THREE.Mesh(wordGeometry(k, { depth: .16, bevel: .03 }), m); w.position.y = i ? -.5 : .5; this.neon.add(w); return { m, w }; }); this.neonL = new THREE.PointLight('#ffc23a', 0, 9, 1.5); this.neonL.position.set(0, 2.6, -1.9); g.add(this.neonL); const hc = canvasTex(256, 128, (c, w, h) => { c.scale(1, .5); const gr = c.createRadialGradient(w / 2, h, 0, w / 2, h, w / 2); gr.addColorStop(0, 'rgba(255,190,60,.9)'); gr.addColorStop(.45, 'rgba(255,140,40,.35)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h * 2); }); this.halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.6), new THREE.MeshBasicMaterial({ map: hc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.halo.position.z = -.35; this.neon.add(this.halo); this.on = 0; this.yel = new THREE.Color('#ffdb1f'); this.dim = new THREE.Color('#6b5320');
    const N = 26, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(2.1), toneMapped: false }), N * 2), m = new THREE.Matrix4(), wp = []; for (let k = 0; k < 2; k++) { const pts = []; for (let i = 0; i < N; i++) { const u = i / (N - 1), x = lerp(-6.5, 6.5, u), y = (k ? 4.78 : 5.08) - Math.sin(((u * (k ? 2 : 3)) % 1) * Math.PI) * .55, z = k ? -1.2 : -2.4; pts.push(new THREE.Vector3(x, y, z)); m.makeTranslation(x, y - .08, z); bulbs.setMatrixAt(k * N + i, m); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, .009, 5), new THREE.MeshBasicMaterial({ color: '#120c28' }))); } g.add(bulbs);

    // Two of the cones made it to the party
    this.guys = [[-4.15, 1.3, .4], [4.1, 1.15, -.45]].map(([x, s, ry], i) => { const c = new ConeGuy(lib.geo.cone, lib.mat, i + 4); c.s = s; c.base = .56 * s; c.base += .95; c.group.position.set(x, c.base, -2.96); c.group.rotation.y = ry; g.add(c.group); return c; });

    // Physics
    const w = (this.world = new RAPIER.World({ x: 0, y: -9.2, z: 0 })), fix = (d, x, y, z) => w.createCollider(d.setTranslation(x, y, z).setFriction(.8));
    fix(RAPIER.ColliderDesc.cuboid(12, .5, 8), 0, -.46, 0); fix(RAPIER.ColliderDesc.cylinder(TABLE / 2, 2.3), 0, TABLE / 2, .1); fix(RAPIER.ColliderDesc.cuboid(1.95, .21, .26), 0, TABLE + .21, -.72); fix(RAPIER.ColliderDesc.cuboid(9, 5, .2), 0, 5, -2.9); fix(RAPIER.ColliderDesc.cuboid(9, 5, .2), 0, 5, 3.6); this.sideL = fix(RAPIER.ColliderDesc.cuboid(.2, 5, 5), -3.6, 5, 0); this.sideR = fix(RAPIER.ColliderDesc.cuboid(.2, 5, 5), 3.6, 5, 0);
    this.guys.forEach((c) => fix(RAPIER.ColliderDesc.cylinder(.55, .32), c.group.position.x, .55, -1.9));
    // Packs drop in one after another, back row first, and settle where they belong
    const count = FLAVORS.map((_, i) => PACKS.filter((q) => q[6] === i).length); this.piles = FLAVORS.map((f, i) => { const m = makePile(f.id, count[i], lib); g.add(m); return m; }); const n = FLAVORS.map(() => 0), e = new THREE.Euler();
    this.packs = PACKS.map(([x, y, z, rx, ry, rz, f], i) => { const q = new THREE.Quaternion().setFromEuler(e.set(rx, ry, rz)); w.createCollider(RAPIER.ColliderDesc.cuboid(.34 * BS, .5 * BS, .12 * BS).setTranslation(x, y, z).setRotation(q).setFriction(.8)); return { x, y, z, q, f, j: n[f]++, at: .15 + i * .055, hit: false }; }); this.clock = 0;
    this.chips = []; const kinds = [[lib.geo.cone, .13, .2], [lib.geo.ring, .07, .24], [lib.geo.potato, .05, .24], [lib.geo.leaf, .05, .24]], per = 13; this.cm = kinds.map(([geo, hy, r]) => { const im = new THREE.InstancedMesh(geo, lib.mat, per); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); for (let i = 0; i < per; i++) { const sc = .42 + this.r() * .12, rb = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAngularDamping(.6)); w.createCollider((geo === lib.geo.cone ? RAPIER.ColliderDesc.cylinder(.55 * sc, .22 * sc) : RAPIER.ColliderDesc.cylinder(hy * sc * 1.6, .48 * sc)).setDensity(.35).setFriction(.8).setRestitution(.25), rb); this.chips.push({ rb, im, i, sc }); } return im; });
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.plane = new THREE.Plane(); this.acc = 0; this.reset(); for (let i = 0; i < 40; i++) this.world.step(); this.reset(); // the first steps are slow, so they happen while loading
  }
  // Loose chips rain onto the tray and the rug once the packs are down
  reset() { const r = this.r; this.clock = 0; this.packs.forEach((b) => { b.hit = false; }); this.chips.forEach((c, i) => { const tray = i % 13 < 6, s = r() > .5 ? 1 : -1; c.rb.setTranslation({ x: tray ? (r() - .5) * .9 : s * (r() * 2.6), y: 9 + r() * 9, z: tray ? .95 + (r() - .5) * .6 : 1.9 + r() * 1.2 }, true); c.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); c.rb.setAngvel({ x: r() * 6, y: r() * 6, z: r() * 6 }, true); }); }
  enter() { this.reset(); this.t0 = null; this.lift = 0; }
  near() { return false; }
  arrive(from, p, L) { this.lift = 3 * (1 - L.k); }
  // Last stop: the chip comes down between the packs and keeps turning into each of its shapes
  goal(p, t) {
    const S = ['corn', 'leaf', 'potato', 'hoop', 'cone', 'curly', 'ring', 'oval'], F = ['mhajeb', 'harissa', 'cheese', 'poulet', 'kornix', 'ketchup', 'pizza', 'chicken'], eng = this.app.eng, a = sseg(p, 0, .6); if (this.t0 === null || a < .5) this.t0 = t; const u = (t - this.t0) / 3.6, i = Math.floor(u) % 8, j = (i + 1) % 8;
    const w = this.app.toCam((this.g1 ||= new THREE.Vector3()).set(0, 1.42 + Math.sin(t * 1.2) * .04, 1.05)), size = (eng.portrait ? .8 : .92) * 1.15 / (2 * Math.tan(eng.camera.fov * Math.PI / 360) * w.d);
    return { x: lerp(0, w.x, a), y: lerp(TOP, w.y, a), d: lerp(4.6, w.d, a), h: lerp(eng.portrait ? .25 : .38, size, a), a: S[i], b: S[j], k: clamp(((u % 1) - .6) / .4), fa: F[i], fb: F[j], stiff: 60, spin: 1.6 };
  }
  update(p, dt, t, early) {
    const { app } = this, eng = app.eng, cam = eng.camera, pt = eng.portrait;
    this.acc = Math.min(.05, this.acc + dt); while (this.acc >= 1 / 60) { this.world.timestep = 1 / 60; this.world.step(); this.acc -= 1 / 60; }
    this.clock += dt; for (const b of this.packs) {
      const u = (this.clock - b.at) / .85, k = clamp(u), T = Math.max(0, (this.clock - b.at) - .85), sq = u > 1 ? .13 * Math.exp(-5.5 * T) * Math.cos(T * 17) : -.05 * k; if (u >= 1 && !b.hit) { b.hit = true; app.sfx.thud(5); }
      this.v.set(b.x, b.y + 5.6 * (1 - k * k) - Math.max(0, sq) * .3, b.z); this.sv.set(BS * (1 + sq * .4), BS * (1 - sq), BS * (1 + sq * .8)); this.piles[b.f].setMatrixAt(b.j, this.m.compose(this.v, b.q, this.sv));
    } this.piles.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    this.chips.forEach((c) => { const a = c.rb.translation(), q = c.rb.rotation(); c.im.setMatrixAt(c.i, this.m.compose(this.v.set(a.x, a.y, a.z), this.q.set(q.x, q.y, q.z, q.w), this.sv.setScalar(c.sc))); }); this.cm.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    this.sky.u.uT.value = t; this.guys.forEach((c, i) => { c.group.position.x = [-1, 1][i] * (pt ? 2.35 : 4.12); c.update(dt, t, 1, null); }); this.neon.scale.setScalar(pt ? .58 : 1.02); this.neon.position.set(0, pt ? 3.9 : 3.62, -2.7);  this.neon.rotation.y = app.mouse.x * .05;
    // The sign stutters on, one line then the other, like the real ones do
    if (p > .16 && !early) this.on += dt; else this.on = 0; let glow = 0; this.lines.forEach(({ m }, i) => { const o = this.on - i * .55, k = o < 0 ? 0 : o < .7 ? (Math.sin(o * 61 + i) + Math.sin(o * 23) > .3 ? 1 : .12) : 1 - .05 * Math.max(0, Math.sin(t * 47 + i * 2)) * (Math.sin(t * 1.7 + i) > .8 ? 1 : 0); if (o > 0 && !this['z' + i]) { this['z' + i] = 1; app.sfx.zap?.(); } if (o < 0) this['z' + i] = 0; m[0].color.copy(this.dim).lerp(this.yel, k).multiplyScalar(1 + k * .78); m[1].emissiveIntensity = k * .9; glow += k; }); this.neonL.intensity = glow * 9; this.halo.material.opacity = glow * .3;
    cam.position.set(app.mouse.x * .5, lerp(3.2, 2.5, sseg(p, 0, .7)) + app.mouse.y * .2, pt ? 15.5 : 8.4); cam.up.set(0, 1, 0); cam.lookAt(0, pt ? 2 : 1.86, 0); if (early) cam.position.y += this.lift;
    eng.scene.fog.color.set('#5b2a62'); eng.scene.fog.near = 12; eng.scene.fog.far = 70; eng.scene.environment = app.envs.lamp; eng.scene.environmentIntensity = .55; eng.scene.environmentRotation.set(0, 0, 0); eng.bloom.strength = .2; eng.fx.uVig.value = .42; eng.fx.uCon.value = .35; eng.fx.uSat.value = .14; eng.fx.uHeat.value = 0;
  }
}
