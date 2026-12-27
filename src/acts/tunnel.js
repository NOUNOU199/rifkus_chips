// Act 3: gliding through the inside of the bag. The bag's mouth is the near end of this tunnel
// (see toStreet), and its far end is left open so the first flavour shows through it.
import * as THREE from 'three';
import { lerp, seg, sseg, rng } from '../util.js';
import { cheeseGoo } from './flavors.js';

const RIM = 5, LEN = 84, RUN = 78.5, V0 = .9; // where the mouth is, how long the bag is, how far the camera goes, its speed at the mouth
export const SCALE = 7.25; // tunnel units in one street unit

// The wall: soft pleats that gather at both seals. The near end has the shape of the bag's real mouth
export function wall(a, z, out) {
  const s = (RIM - z) / LEN, g = sseg(s, 0, .1), e = sseg(s, .9, 1), k = 1 + g * (1 - sseg(s, .58, .75) * .85) * (.085 * Math.sin(a * 3 - z * .5) + .06 * Math.sin(a * 5 + z * .83) + .05 * Math.abs(Math.sin(a * 4.5 + Math.sin(z * .4))) + .018 * Math.sin(a * 13 + z * 2.1)) + .02 * Math.sin(a * 17 + Math.sin(z)) * (1 - g);
  return out.set(Math.cos(a) * lerp(2.81, 3.1, g) * k * (1 + e * .3), Math.sin(a) * lerp(3.04, 2.5, g) * k * (1 + e * .3), z);
}

// The flat welded seam that runs down the back of every packet: fine ribs between two edges
const WELD = `{ float f=vW.x-.335-.006*sin(vW.y*31.),w=.03,y=vW.y*${LEN}.*9.,k=1.-smoothstep(.25,.6,fwidth(y)); float in_=smoothstep(w,w-.002,abs(f)),rib=.5+.5*cos(y*6.28318); diffuseColor.rgb*=mix(1.,mix(1.02,.84+.3*rib,k),in_); diffuseColor.rgb*=1.-.5*exp(-abs(f+w)/.0035)*step(f,-w)-.28*exp(-abs(f-w)/.002); }`;

// The far end is coated in the melted cheese of the first world: it runs up the wall in tongues, folds over the rim
// and hangs from it, so the way out of the bag is already the way into the cheese
const OUT = RIM - LEN, wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
function melt(mat) {
  const r = rng(31), NA = 288, NZ = 150, NL = 12, Z0 = -48, P = [], I = [], v = new THREE.Vector3(), R0 = 2.85, BASE = -63.5;
  // Runs of cheese, each with a fat round tip: angle, half width, where the tip is
  const runs = Array.from({ length: 17 }, (_, i) => [i / 17 * 6.283 + r() * .28, .26 + r() * .2, BASE + (i % 2 ? .9 + r() * 1.6 : 2.6 + r() * 2.6)]), smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const field = (a, z) => { let d = z - BASE - .5 * Math.sin(a * 3 + 1) - .3 * Math.sin(a * 7); for (const [c, w, tip] of runs) { const x = wrap(a - c - .05 * Math.sin(z * .55 + c * 9)) * R0, k = seg(z, tip - 2.6, tip), rad = w * (1 - .42 * k); d = smin(d, Math.hypot(x, Math.max(0, z - tip, BASE - 1 - z)) - rad, .8); } return d; }; // below 0: covered
  const thick = (a, z) => { const d = -field(a, z); if (d <= 0) return Math.max(-.3, d * 1.6); const s = Math.max(0, -Math.sin(a)), in_ = sseg(BASE + 1 - z, 0, 8); return lerp(.07, .23, sseg(BASE + 4.5 - z, 0, 6)) * Math.sqrt(1 - (1 - Math.min(1, d / .5)) ** 2) + in_ * (.14 + .3 * s * s + .07 * Math.sin(a * 3 - z * .4) + .045 * Math.sin(a * 6 + z * .24)); };
  const spot = (a, z, t) => { wall(a, z, v); const R = Math.hypot(v.x, v.y), k = 1 - t / R; v.x *= k; v.y *= k; return R - t; };
  for (let i = 0; i <= NA; i++) {
    const a = i / NA * Math.PI * 2, z1 = OUT - .2 - .16 * Math.sin(a * 5 + 2) - .1 * Math.sin(a * 11);
    for (let j = 0; j <= NZ; j++) { const z = lerp(Z0, z1, j / NZ); spot(a, z, thick(a, z)); P.push(v.x, v.y, z); }
    const R = spot(a, z1, thick(a, z1)), q = .36 + .07 * Math.sin(a * 9), ux = v.x / R, uy = v.y / R; for (let j = 1; j <= NL; j++) { const f = j / NL * 3.3, o = R + q * (1 - Math.cos(f)); P.push(ux * o, uy * o, z1 - q * Math.sin(f)); }
  }
  const M = NZ + NL + 1; for (let i = 0; i < NA; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < M; j++) { const b = NA * M + j; v.set(N.getX(j) + N.getX(b), N.getY(j) + N.getY(b), N.getZ(j) + N.getZ(b)).normalize(); N.setXYZ(j, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  // Height of the cheese straight above (up = 1) or below (-1) x
  const at = (x, z, up) => { let lo = 0, hi = Math.PI; z = Math.max(z, OUT - .1); for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; spot(m * up, z, thick(m * up, z)); if (v.x > x) lo = m; else hi = m; } return v.y; };
  const lean = (x, z, up) => { const y = at(x, z, up); return [y, (at(x + .15, z, up) - at(x - .15, z, up)) / .3, (at(x, z + .15, up) - at(x, z - .15, up)) / .3]; };
  // Drops along the ceiling and the rim, then strings pulled between ceiling and floor on both sides of the way.
  // Their ends spread out along the surface they come from, so they grow out of it without an edge
  const dp = [], di = [], NS = 16, hang = (n, prof, x, z, h, w, sway, floor) => {
    const [y0, gx, gz] = lean(x, z, 1), [f0, fx, fz] = floor ? lean(x, z, -1) : [y0 - h, 0, 0], o = dp.length / 3;
    for (let i = 0; i <= n; i++) { const u = i / n, e = floor ? .5 - .5 * Math.cos(Math.PI * u) : u > .5 ? 1 - (1 - u) ** 2 * 2 : u * u * 2, q = prof(e) * w, near = Math.exp(-e * (floor ? 9 : 5)), low = floor ? Math.exp(-(1 - e) * 9) : 0; for (let k = 0; k < NS; k++) { const t = k / NS * Math.PI * 2, dx = Math.cos(t) * q, dz = Math.sin(t) * q; dp.push(x + dx + sway * Math.sin(Math.PI * e), lerp(y0 + .03, f0 - .03, e) + (gx * dx + gz * dz) * near + (fx * dx + fz * dz) * low, z + dz); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < NS; k++) { const A = o + i * NS + k, B = o + i * NS + (k + 1) % NS; di.push(A, B, A + NS, B, B + NS, A + NS); }
  };
  for (let i = 0; i < 30; i++) { const rim = i > 11, x = rim ? lerp(-3, 3, (i - 12 + r() * .7) / 17.6) : (r() - .5) * 3, z = rim ? OUT - .12 - r() * .25 : lerp(-67, -77, (i + r()) / 12), h = rim ? .5 + r() * 1.05 : .4 + r() * .7; hang(46, (y) => (.5 * Math.exp(-y * 16) + .14 * Math.exp(-y * 4) + .035 + .062 * Math.exp(-(((y - .9) / .085) ** 2))) * Math.sqrt(Math.max(0, 1 - Math.max(0, (y - .9) / .1) ** 2)) + 1e-4, x, z, h, .8 + r() * .5, 0); }
  for (const [x, z, w, t] of [[-1.95, -68.5, .9, .08], [1.95, -71.5, 1.05, -.1], [-1.85, -75, .85, -.06], [2.3, -77.6, 1.1, .08], [-2.5, -78.4, 1, .05]]) hang(70, (y) => .035 + .5 * Math.exp(-y * 26) + .14 * Math.exp(-y * 7) + .6 * Math.exp(-(1 - y) * 24) + .18 * Math.exp(-(1 - y) * 7), x, z, 0, w, t, true);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals();
  const grp = new THREE.Group(); grp.add(new THREE.Mesh(dg, mat));
  const skin = new THREE.Mesh(g, mat); skin.receiveShadow = true; grp.add(skin); return grp;
}

export class Tunnel {
  constructor(app) {
    this.app = app; const g = (this.group = new THREE.Group()), { lib } = app, r = rng(4), v = new THREE.Vector3(), w = new THREE.Vector3();
    const cg = new THREE.CylinderGeometry(1, 1, LEN, 120, 300, true), P = cg.attributes.position, U = cg.attributes.uv; for (let i = 0; i < P.count; i++) { wall(U.getX(i) * Math.PI * 2, RIM - U.getY(i) * LEN, v); P.setXYZ(i, v.x, v.y, v.z); } cg.computeVertexNormals();
    { const N = cg.attributes.normal; for (let j = 0; j <= 300; j++) { const a = j * 121, b = a + 120, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), m = Math.hypot(x, y, z); N.setXYZ(a, x / m, y / m, z / m); N.setXYZ(b, x / m, y / m, z / m); } }
    const tile = (t) => { const c = t.clone(); c.repeat.set(5, 8); c.needsUpdate = true; return c; };
    this.lin = new THREE.MeshStandardMaterial({ map: tile(lib.lining.map), normalMap: tile(lib.lining.nrm), normalScale: new THREE.Vector2(1, 1), metalness: .72, roughness: .43, side: THREE.DoubleSide, emissive: '#b8400c', emissiveMap: tile(lib.lining.glow), emissiveIntensity: .3, envMapIntensity: 1.15 });
    this.lin.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vW.y>.992+.0035*sin(vW.x*107.)+.0025*sin(vW.x*251.)+.002*sin(vW.x*39.)) discard;').replace('#include <map_fragment>', `#include <map_fragment>\n${WELD}`); }; this.lin.customProgramCacheKey = () => 'lining';
    const skin = new THREE.Mesh(cg, this.lin); skin.receiveShadow = true; g.add(skin);
    const goo = cheeseGoo(); goo.side = THREE.DoubleSide; goo.fog = false; goo.envMap = app.envs.cheese; goo.envMapIntensity = .4; goo.clearcoat = .14; goo.specularIntensity = .24; goo.roughness = .38; g.add(melt(goo));

    this.hemi = new THREE.HemisphereLight('#fff6ea', '#b08a6c', 1.1); this.key = new THREE.DirectionalLight('#fff2de', 1.7); this.lamp = new THREE.PointLight('#ffb25a', 10, 14, 1.4); this.sun = new THREE.PointLight('#ffc42e', 40, 40, 1.4); this.sun.position.set(0, .8, RIM - LEN - 5); g.add(this.hemi, this.key, this.key.target, this.lamp, this.sun);

    // The bag's own chips, family by family: cones, then rings, then potato chips. Some float, most lie on the bottom
    this.sw = []; const { geo } = lib, sets = [[geo.cone, 1, -27, 62], [geo.ring, -22, -51, 56], [geo.potato, -45, -73, 60], [geo.leaf, 0, -70, 22]];
    this.meshes = sets.map(([G, z0, z1, n]) => { const m = new THREE.InstancedMesh(G, lib.mat, n); m.frustumCulled = false; g.add(m); for (let i = 0; i < n; i++) { const z = lerp(z0, z1, (i + r()) / n), lie = i % 5 > 1, a = lie ? -Math.PI / 2 + (r() - .5) * 1.7 : r() * 6.283, s = .2 + r() * .22; wall(a, z, v); w.set(v.x, v.y, 0).normalize(); if (lie) v.addScaledVector(w, -(.1 + r() * .2) - s * .3); else v.multiplyScalar(.5 + r() * .3).setZ(z); const ax = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(); this.sw.push({ m, i, p: v.clone(), s, ax, w: lie ? 0 : (r() - .5) * 1.1, o: r() * 6.28, lie }); } return m; });

    // Far away the open end is just a glow; it clears as the camera gets near
    this.glow = { value: 1 }; this.end = new THREE.Mesh(new THREE.CircleGeometry(4.4, 48), new THREE.ShaderMaterial({ uniforms: { uA: this.glow }, vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uA; void main(){ vec3 c=mix(vec3(1.,.72,.12),vec3(1.,.42,.02),smoothstep(0.,.42,length(v))); gl_FragColor=vec4(c*uA,uA); }' })); this.end.position.z = RIM - LEN - .4; g.add(this.end);
    this.q = new THREE.Quaternion(); this.mx = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.fog = new THREE.Color('#4b2a18');
  }

  // Camera at p; below 0 it is still outside, on its way down to the mouth
  z(p) { return 3.5 - RUN * (p < 0 ? V0 * p : p * p * (3 - 2 * p) + V0 * p * (1 - p) * (1 - p)); }
  pose(p, pos, quat) {
    const { mouse } = this.app, z = this.z(p), k = 1 - sseg(p, .74, 1), x = Math.sin(z * .11) * .34 * k, y = Math.cos(z * .09) * .18 * k; pos.set(x + mouse.x * .18, y + mouse.y * .12, z);
    quat.setFromRotationMatrix(this.mx.lookAt(pos, this.v.set(x * .4 + mouse.x * .3, y * .4 + mouse.y * .2, z - 7), this.up)).multiply(this.q.setFromAxisAngle(this.sv.set(0, 0, 1), Math.sin(z * .07) * .1 * k));
  }
  // The chip becomes whatever family it is flying through: cone, ring, potato chip
  shape(p) { return p < .38 ? { a: 'corn', b: 'ring', k: seg(p, .17, .33), fa: 'mhajeb', fb: 'pizza' } : { a: 'ring', b: 'potato', k: seg(p, .42, .59), fa: 'pizza', fb: 'cheese' }; }
  goal(p) { const { flavors } = this.app; return { ...flavors.landing(this.path(p), (p - 1) * flavors.ratio), ...this.shape(p), roll: p * Math.PI * 2 }; }
  path(p) {
    const pt = this.app.eng.portrait, x = (lerp(lerp(0, -.25, sseg(p, .02, .13)), 0, sseg(p, .2, .36)) + .28 * sseg(p, .44, .6)) * (pt ? .25 : 1);
    return { x, y: lerp(0, pt ? .22 : .02, sseg(p, .02, .12)) + Math.sin(p * 22) * .035, d: 4.2, h: lerp(.3, pt ? .28 : .42, sseg(p, 0, .12)) };
  }
  // The open end: how much of the picture it takes, and when nothing else is left
  near(p) { return p > .3; }
  link(p) {
    const e = this.app.toCam(this.v.set(0, 0, RIM - LEN)), R = e.d > .4 ? 4.6 / (e.d * Math.tan(this.app.eng.camera.fov * Math.PI / 360)) : 9, A = this.app.eng.aspect;
    return { k: .5, full: p > .985, box: R > 1.6 ? null : [e.x - R / A, e.y - R, e.x + R / A, e.y + R], fade: sseg(e.d, 3, 8), mix: sseg(p, .8, .97) };
  }
  // from: camera already placed (coming in through the mouth)
  update(p, dt, t, from) {
    const { app } = this, eng = app.eng, cam = eng.camera; if (!from) this.pose(p, cam.position, cam.quaternion); const z = cam.position.z, fog = eng.scene.fog;
    this.key.position.set(1.6, 4, z + 4); this.key.target.position.set(0, 0, z - 6); this.lamp.position.set(0, .3, z - 6.4); this.glow.value = 1 - sseg(p, .3, .5); { const k = 1 - sseg(p, .46, .7); this.hemi.intensity = lerp(.72, 1.1, k); this.key.intensity = lerp(1.15, 1.7, k); this.lamp.intensity = lerp(1, 4.5, k); }
    for (const c of this.sw) { this.q.setFromAxisAngle(c.ax, c.lie ? c.o : t * c.w + c.o + p * 5); this.v.copy(c.p); if (!c.lie) { this.v.x += Math.sin(t * .4 + c.o) * .07; this.v.y += Math.cos(t * .5 + c.o) * .07; } this.sv.setScalar(c.s); c.m.setMatrixAt(c.i, this.mx.compose(this.v, this.q, this.sv)); } this.meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    fog.color.copy(this.fog); fog.near = 9; fog.far = 62; eng.scene.environment = app.envs.lining; eng.scene.environmentIntensity = 1; eng.scene.environmentRotation.set(0, 0, 0); eng.bloom.strength = .14; eng.fx.uVig.value = .34; eng.fx.uCon.value = .28; eng.fx.uSat.value = .12; eng.fx.uHeat.value = 0;
  }
  arrive() { const { eng } = this.app; this.app.street.toTunnel(eng.camera, this.v, this.q2 ||= new THREE.Quaternion()); eng.camera.position.copy(this.v); eng.camera.quaternion.copy(this.q2); eng.camera.updateMatrixWorld(); }
}
export const TOP = .7; // where the chip comes in, just under the top edge of the screen
export const END = 3.5 - RUN;
