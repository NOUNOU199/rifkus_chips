// Act 6: the rooftop gathering. Bags and chips tumble onto the table (rigid bodies).
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { lerp, sseg, rng, clamp, damp } from '../util.js';
import { KIND } from '../gl/fx.js';
import { shapeOf } from './flavors.js';
import { TOP } from './tunnel.js';
import { FLAVORS } from '../flavors.js';
import { makePile } from '../gl/bag.js';
import { town, palm, ConeGuy } from '../gl/casbah.js';
import { wordGeometry } from '../gl/words.js';
import { canvasTex, drawFrieze } from '../gl/textures.js';
import { makeSky } from '../gl/engine.js';
import { Kick } from '../gl/kit.js';
import { PACK } from '../poke.js';

const BS = .86, TABLE = .5; // size of a pack, height of the table
const LOOSE = 13, SPARE = 5, POUR = { cone: 0, ring: 1, potato: 2, leaf: 3 }; // of every kind: chips lying about, and more that wait inside the packs
const SCALE = [0, 2, 3, 5, 7, 8, 10]; // the string lights are tuned to this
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
    this.neon = new THREE.Group(); g.add(this.neon); this.lines = ['slog1', 'slog2'].map((k, i) => { const m = [new THREE.MeshBasicMaterial({ fog: false }), new THREE.MeshStandardMaterial({ color: '#0d4f9e', roughness: .4, emissive: '#1a62d6', fog: false })], w = new THREE.Mesh(wordGeometry(k, { depth: .16, bevel: .03 }), m); w.position.y = i ? -.5 : .5; this.neon.add(w); return { m, w }; }); this.neonL = new THREE.PointLight('#ffc23a', 0, 9, 1.5); this.neonL.position.set(0, 2.6, -1.9); g.add(this.neonL); const hc = canvasTex(256, 128, (c, w, h) => { c.scale(1, .5); const gr = c.createRadialGradient(w / 2, h, 0, w / 2, h, w / 2); gr.addColorStop(0, 'rgba(255,190,60,.9)'); gr.addColorStop(.45, 'rgba(255,140,40,.35)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h * 2); }); this.halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.6), new THREE.MeshBasicMaterial({ map: hc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.halo.position.z = -.35; this.neon.add(this.halo); this.on = 0; this.yel = new THREE.Color(); this.sun = new THREE.Color('#ffdb1f'); this.dim = new THREE.Color('#6b5320');
    const N = 26, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(2.1), toneMapped: false }), N * 2), m = new THREE.Matrix4(), wp = []; this.bulbs = bulbs; this.lit = new Float32Array(N * 2); this.bp = []; for (let k = 0; k < 2; k++) { const pts = []; for (let i = 0; i < N; i++) { const u = i / (N - 1), x = lerp(-6.5, 6.5, u), y = (k ? 4.78 : 5.08) - Math.sin(((u * (k ? 2 : 3)) % 1) * Math.PI) * .55, z = k ? -1.2 : -2.4; pts.push(new THREE.Vector3(x, y, z)); m.makeTranslation(x, y - .08, z); bulbs.setMatrixAt(k * N + i, m); bulbs.setColorAt(k * N + i, this.yel.set('#fff')); this.bp.push(new THREE.Vector3(x, y - .08, z)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, .009, 5), new THREE.MeshBasicMaterial({ color: '#120c28' }))); } g.add(bulbs);

    // Two of the cones made it to the party
    this.guys = [[-4.15, 1.3, .4], [4.1, 1.15, -.45]].map(([x, s, ry], i) => { const c = new ConeGuy(lib.geo.cone, lib.mat, i + 4); c.s = s; c.base = .56 * s; c.base += .95; c.group.position.set(x, c.base, -2.96); c.group.rotation.y = ry; g.add(c.group); return c; });

    // Physics
    const w = (this.world = new RAPIER.World({ x: 0, y: -9.2, z: 0 })), fix = (d, x, y, z) => w.createCollider(d.setTranslation(x, y, z).setFriction(.8));
    fix(RAPIER.ColliderDesc.cuboid(12, .5, 8), 0, -.46, 0); fix(RAPIER.ColliderDesc.cylinder(TABLE / 2, 2.3), 0, TABLE / 2, .1); fix(RAPIER.ColliderDesc.cuboid(1.95, .21, .26), 0, TABLE + .21, -.72); fix(RAPIER.ColliderDesc.cuboid(9, 5, .2), 0, 5, -2.9); fix(RAPIER.ColliderDesc.cuboid(9, 5, .2), 0, 5, 3.6); this.sideL = fix(RAPIER.ColliderDesc.cuboid(.2, 5, 5), -3.6, 5, 0); this.sideR = fix(RAPIER.ColliderDesc.cuboid(.2, 5, 5), 3.6, 5, 0);
    this.guys.forEach((c) => fix(RAPIER.ColliderDesc.cylinder(.55, .32), c.group.position.x, .55, -1.9));
    // Packs drop in one after another, back row first, and settle where they belong
    const count = FLAVORS.map((_, i) => PACKS.filter((q) => q[6] === i).length); this.piles = FLAVORS.map((f, i) => { const m = makePile(f.id, count[i], lib); g.add(m); return m; }); const n = FLAVORS.map(() => 0), e = new THREE.Euler();
    this.packs = PACKS.map(([x, y, z, rx, ry, rz, f], i) => { const q = new THREE.Quaternion().setFromEuler(e.set(rx, ry, rz)); w.createCollider(RAPIER.ColliderDesc.cuboid(.34 * BS, .5 * BS, .12 * BS).setTranslation(x, y, z).setRotation(q).setFriction(.8)); return { x, y, z, q, f, j: n[f]++, at: .15 + i * .055, hit: false, hv: 0, kick: new Kick(), matrixWorld: new THREE.Matrix4() }; }); this.clock = 0;
    this.chips = []; const kinds = [[lib.geo.cone, .13, .2], [lib.geo.ring, .07, .24], [lib.geo.potato, .05, .24], [lib.geo.leaf, .05, .24]], per = LOOSE + SPARE; this.cm = kinds.map(([geo, hy, r]) => { const im = new THREE.InstancedMesh(geo, lib.mat, per); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); for (let i = 0; i < per; i++) { const sc = .42 + this.r() * .12, rb = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAngularDamping(.6)); w.createCollider((geo === lib.geo.cone ? RAPIER.ColliderDesc.cylinder(.55 * sc, .22 * sc) : RAPIER.ColliderDesc.cylinder(hy * sc * 1.6, .48 * sc)).setDensity(.35).setFriction(.8).setRestitution(.25), rb); this.chips.push({ rb, im, i, sc, kind: this.chips.length / per | 0, spare: i >= LOOSE, k: 1, out: 0, vy: 0, hv: 0, p: new THREE.Vector3() }); } return im; });
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.plane = new THREE.Plane(); this.acc = 0; this.reset(); for (let i = 0; i < 40; i++) this.world.step(); this.reset(); // the first steps are slow, so they happen while loading
  }
  // Loose chips rain onto the tray and the rug once the packs are down
  reset() { const r = this.r; this.clock = 0; this.packs.forEach((b) => { b.hit = false; }); this.chips.forEach((c) => { c.k = c.spare ? 0 : 1; c.out = c.left = 0; if (c.spare) c.rb.setEnabled(false); else this.drop(c, 9 + r() * 9); }); }
  // One chip falls onto the tray or the rug
  drop(c, y) { const r = this.r, tray = c.i < 6, s = r() > .5 ? 1 : -1; c.rb.setEnabled(true); this.put(c, tray ? (r() - .5) * .9 : s * (r() * 2.6), y, tray ? .95 + (r() - .5) * .6 : 1.9 + r() * 1.2); }
  put(c, x, y, z, vx = 0, vy = 0, vz = 0) { const r = this.r; c.vy = 0; c.rb.setTranslation({ x, y, z }, true); c.rb.setLinvel({ x: vx, y: vy, z: vz }, true); c.rb.setAngvel({ x: r() * 6, y: r() * 6, z: r() * 6 }, true); }
  floor(p) { return Math.hypot(p.x, p.z - .1) < 2.3 ? TABLE : .04; }

  // Touching things. Loose chips are eaten and new ones fall, packets hop and pour out their own chips, the cones jump,
  // the table is a drum, the tray rings, the sign goes out and comes back, and the string lights play a scale
  touch(P) {
    const { app } = this, { fx, sfx } = app, { origin: o, direction: d } = P.ray;
    for (const c of this.chips) if (c.k > .5 && !c.out) P.ball(c.p, c.sc * .5 + .03, (q, x) => this.eat(c, x), c);
    for (const b of this.packs) if (b.hit) P.box(b, (q, x) => this.pour(b, q, x), b, PACK);
    for (const c of this.guys) P.ball(c.group.position, .46 * c.s, (q, x) => { c.hop(app.T); sfx.play('giggle', { pan: x }); sfx.play('pop', { pan: x, g: .5 }); fx.burst('crumb', this.v.copy(c.group.position).setY(c.base + .9 * c.s), 16, { col: ['#ffb14a', '#ff6a1a', '#ffe08a'], size: .018, speed: .9, up: 2.6, g: 1.5, life: 1.2 }); }, c);
    for (const { w } of this.lines) P.box(w, (q, x) => { if (this.dark > 0) return; this.dark = 1; sfx.play('cutoff', { pan: x }); fx.burst('crumb', q, 18, { col: ['#fff3c0', '#ffdb1f', '#8fc1ff'], size: .014, speed: 1.6, up: .8, g: 6, life: .8 }); }, this.neon);
    this.bp.forEach((b, i) => { const n = i % 26; P.ball(b, .15, (q, x) => { this.lit[i] = 1; sfx.play('bell', { pan: x, rate: 2 ** ((SCALE[n % 7] + 12 * Math.floor(n / 7) - 19) / 12) }); }, b); });
    const near = (x, z, r) => (p) => Math.hypot(p.x - x, p.z - z) < r;
    P.plane(TABLE + .06, (q, x) => { sfx.play('tray', { pan: x }); sfx.play('rattle', { pan: x, g: .7, at: .12 }); this.shake(q, 1, 2.3); }, 'tray', near(0, .95, .72));
    P.plane(TABLE, (q, x) => { const rim = Math.hypot(q.x, q.z - .1) > 1.55; sfx.play(rim ? 'tek' : 'doum', { pan: x }); sfx.play('wood', { pan: x, g: .35 }); this.shake(q, 1.3, rim ? 1.1 : 1.9); }, 'table', near(0, .1, 2.32)); P.plane(.03, (q, x) => { sfx.play('ka', { pan: x }); this.shake(q, .8, 1.3); }, 'floor', (p) => Math.abs(p.x) < 6 && p.z > -2.8 && p.z < 5);
  }
  eat(c, x) { const { fx, sfx } = this.app; sfx.play('bite', { pan: x }); sfx.play('crumb', { pan: x, at: .09 }); fx.burst('crumb', c.p, 22, { col: c.kind === 3 ? ['#f2701c', '#c93a0a', '#ffb060'] : ['#ffd27a', '#e39a2c', '#fff0c4'], size: .024, speed: 1.2, up: 1.5, g: 5.5 }); c.k = 0; c.vy = 0; c.out = c.spare ? 0 : .7 + Math.random() * .5; c.left = 0; c.rb.setEnabled(false); this.shake(c.p, .55, .9); }
  // Everything loose around q hops
  shake(q, R, up) { for (const c of this.chips) { const x = c.p.x - q.x, z = c.p.z - q.z, d = Math.hypot(x, z); if (d > R || c.out || !c.k || Math.abs(c.p.y - q.y) > .7) continue; const k = 1 - d / R * .7, v = c.rb.linvel(); c.rb.setLinvel({ x: v.x + x / (d + .1) * .5 * k, y: v.y + up * k * (.8 + Math.random() * .4), z: v.z + z / (d + .1) * .5 * k }, true); c.rb.setAngvel({ x: (Math.random() - .5) * 9, y: (Math.random() - .5) * 9, z: (Math.random() - .5) * 9 }, true); } }
  pour(b, q, x) {
    const { app } = this, { sfx, fx } = app, kind = POUR[KIND[shapeOf(b.f)]]; b.kick.hit(app.T, this.v.set(b.x - q.x, 0, -.3).normalize(), { push: .07, sq: .13, hop: .24 }); sfx.play('foil', { pan: x, g: 1.3 }); sfx.play('toss', { pan: x, g: .55 }); sfx.play('pop', { pan: x, g: .5 }); this.v.set(0, .62, 0).applyMatrix4(b.matrixWorld); fx.burst('crumb', this.v, 14, { col: ['#ffd27a', '#e39a2c'], size: .02, speed: 1, up: 2, g: 6 });
    const { x: X, y: Y, z: Z } = this.v, mine = this.chips.filter((c) => c.spare && c.kind === kind).sort((a, c) => a.left - c.left).slice(0, 4); mine.forEach((c, i) => { c.left = 9 + i * .3; c.k = .3; c.rb.setEnabled(true); this.put(c, X + (i - 1.5) * .13, Y + .12 + i * .06, Z + .1, (i - 1.5) * .5 - X * .25 + (Math.random() - .5) * .5, 2.9 + Math.random() * 1.1, .9 + Math.random() * .9 - Z * .3); });
  }
  bitten() { const u = (this.app.T - this.t0) / 3.6, f = u % 1; if (f < .5) this.t0 -= (.5 - f) * 3.6; } // a bite, and the big chip soon turns into its next shape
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
      const u = (this.clock - b.at) / .85, k = clamp(u), T = Math.max(0, (this.clock - b.at) - .85), sq = u > 1 ? .13 * Math.exp(-5.5 * T) * Math.cos(T * 17) : -.05 * k; if (u >= 1 && !b.hit) { b.hit = true; app.sfx.play('pack', { pan: b.x / 3.4, g: .45 + Math.random() * .2 }); }
      const o = b.kick.at(t), s2 = sq + o.sq; b.hv = damp(b.hv, app.hot === b ? 1 : 0, 12, dt); const S = BS * (1 + b.hv * .035); this.v.set(b.x + o.x, b.y + 5.6 * (1 - k * k) - Math.max(0, sq) * .3 + o.y, b.z + o.z); this.sv.set(S * (1 + s2 * .4), S * (1 - s2), S * (1 + s2 * .8)); this.piles[b.f].setMatrixAt(b.j, b.matrixWorld.compose(this.v, b.q, this.sv));
    } this.piles.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    this.chips.forEach((c) => {
      if (c.out > 0 && (c.out -= dt) <= 0) { c.out = 0; this.drop(c, 5.6); } if (c.left > 0 && (c.left -= dt) <= 0) { c.left = 0; c.rb.setEnabled(false); } const on = c.rb.isEnabled(); c.k = damp(c.k, on && !(c.spare && c.left < .5) ? 1 : 0, on ? 14 : 40, dt); c.hv = damp(c.hv, app.hot === c ? 1 : 0, 14, dt);
      const a = c.rb.translation(), q = c.rb.rotation(); c.p.set(a.x, a.y, a.z); if (on) { const v = c.rb.linvel().y; if (c.vy < -1.6 && v > c.vy + 1.3 && p > .02 && !(this.hush > 0)) app.sfx.play('tick', { pan: a.x / 3.4, g: Math.min(1, -c.vy / 6) }); c.vy = v; }
      c.im.setMatrixAt(c.i, this.m.compose(c.p, this.q.set(q.x, q.y, q.z, q.w), this.sv.setScalar(c.out > 0 || (c.spare && !on) ? 0 : c.sc * c.k * (1 + c.hv * .16))));
    }); this.cm.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    this.hush = app.poke.used ? 0 : (this.hush || 0) - dt; if (p > .9 && !app.poke.used && (this.nudge = (this.nudge ?? 4) - dt) < 0) { this.nudge = 2.6; const c = this.chips[Math.floor(Math.random() * 4) * (LOOSE + SPARE) + Math.floor(Math.random() * 6)]; if (Math.abs(c.vy) < .2) { this.shake(c.p, .06, 2); this.hush = 1.4; } } // until somebody touches one, a chip on the tray hops now and then, without a sound
    this.sky.u.uT.value = t; this.guys.forEach((c, i) => { c.group.position.x = [-1, 1][i] * (pt ? 2.35 : 4.12); c.update(dt, t, 1, null); }); this.neon.scale.setScalar(pt ? .58 : 1.02); this.neon.position.set(0, pt ? 3.9 : 3.62, -2.7);  this.neon.rotation.y = app.mouse.x * .05;
    // The sign stutters on, one line then the other, like the real ones do
    if (this.dark > 0) { this.dark -= dt; this.on = -.01; } else if (p > .16 && !early) this.on += dt; else this.on = -.01; let glow = 0; this.lines.forEach(({ m }, i) => { const o = this.on - i * .55, k = o < 0 ? 0 : o < .7 ? (Math.sin(o * 61 + i) + Math.sin(o * 23) > .3 ? 1 : .12) : 1 - .05 * Math.max(0, Math.sin(t * 47 + i * 2)) * (Math.sin(t * 1.7 + i) > .8 ? 1 : 0); if (o > 0 && !this['z' + i]) { this['z' + i] = 1; app.sfx.play('zap', { v: i }); if (!i) app.sfx.play('sub', { g: .5 }); } if (o < 0) this['z' + i] = 0; m[0].color.copy(this.dim).lerp(this.sun, k).multiplyScalar(1 + k * .78); m[1].emissiveIntensity = k * .9; glow += k; }); this.glow = glow / 2; { let any = false; const { lit, bulbs, bp } = this; for (let i = 0; i < lit.length; i++) if (lit[i] > 0) { lit[i] = Math.max(0, lit[i] - dt * 1.1); const f = lit[i] ** 1.5; bulbs.setColorAt(i, this.yel.setScalar(1 + f * 5)); bulbs.setMatrixAt(i, this.m.makeScale(1 + f * 1.3, 1 + f * 1.3, 1 + f * 1.3).setPosition(bp[i])); any = true; } if (any) bulbs.instanceColor.needsUpdate = bulbs.instanceMatrix.needsUpdate = true; } this.neonL.intensity = glow * 9; this.halo.material.opacity = glow * .3;
    cam.position.set(app.mouse.x * .5, lerp(3.2, 2.5, sseg(p, 0, .7)) + app.mouse.y * .2, pt ? 15.5 : 8.4); cam.up.set(0, 1, 0); cam.lookAt(0, pt ? 2 : 1.86, 0); if (early) cam.position.y += this.lift;
    eng.scene.fog.color.set('#5b2a62'); eng.scene.fog.near = 12; eng.scene.fog.far = 70; eng.scene.environment = app.envs.lamp; eng.scene.environmentIntensity = .55; eng.scene.environmentRotation.set(0, 0, 0); eng.bloom.strength = .2; eng.fx.uVig.value = .42; eng.fx.uCon.value = .35; eng.fx.uSat.value = .14; eng.fx.uHeat.value = 0;
  }
}
