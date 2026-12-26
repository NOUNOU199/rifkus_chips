import * as THREE from 'three';
import { rng } from '../util.js';

const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a, b, t) => a + (b - a) * t;
  const h = (i, j, k) => hash(X + i, Y + j, Z + k);
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z) => noise(x, y, z) * .55 + noise(x * 2.1, y * 2.1, z * 2.1) * .3 + noise(x * 4.3, y * 4.3, z * 4.3) * .15;

function finish(g, { amp, freq, a, b, spots, spotAmt = .35, edge }) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), A = new THREE.Color(a), B = new THREE.Color(b), S = new THREE.Color(spots), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = fbm(x * freq + 9, y * freq + 4, z * freq + 2) - .5;
    p.setXYZ(i, x + n.getX(i) * f * amp, y + n.getY(i) * f * amp, z + n.getZ(i) * f * amp);
    const m = fbm(x * freq * .7 + 3, y * freq * .7, z * freq * .7 + 7), s = noise(x * freq * 5, y * freq * 5, z * freq * 5);
    c.copy(A).lerp(B, THREE.MathUtils.clamp(m * 1.5 - .3 + (edge ? edge(x, y, z) : 0), 0, 1)); if (s > .74) c.lerp(S, spotAmt);
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

export const CHIP = {
  // Rolled corn cone with the ridges seen on the Kornix pack
  cone(q = 1) {
    const R = [], H = 1.35, n = 40 * q;
    for (let i = 0; i <= n; i++) { const t = i / n; R.push(new THREE.Vector2(.018 + t * .4 + Math.sin(t * 60) * .0085 * (t + .3), t * H)); }
    for (let i = n; i >= 2; i--) { const t = i / n; R.push(new THREE.Vector2(Math.max(.004, t * .4 - .035), t * H - .005)); }
    const g = new THREE.LatheGeometry(R, 30 * q); g.translate(0, -H * .55, 0);
    return finish(g, { amp: .035, freq: 3.4, a: '#f7bd4e', b: '#dd8a20', spots: '#b04a0c', edge: (x, y) => y * .22 });
  },
  ring(q = 1) { return finish(new THREE.TorusGeometry(.42, .13, 14 * q, 40 * q), { amp: .07, freq: 4.5, a: '#f8c566', b: '#dc9330', spots: '#a85a14' }); },
  potato(q = 1) {
    const g = new THREE.SphereGeometry(.56, 40 * q, 20 * q), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.hypot(x, z);
      const w = 1 + .1 * Math.sin(Math.atan2(z, x) * 2 + .6) + .05 * Math.sin(Math.atan2(z, x) * 3);
      y = y * .045 + (x * x * .42 - z * z * .3) + .035 * Math.sin(x * 8 + z * 3); p.setXYZ(i, x * w, y, z * w * .9 + r * 0);
    }
    return finish(g, { amp: .035, freq: 4, a: '#fad877', b: '#e6a838', spots: '#a8601a', edge: (x, y, z) => THREE.MathUtils.smoothstep(Math.hypot(x, z), .38, .6) * .7 });
  },
  ball(q = 1) { return finish(new THREE.IcosahedronGeometry(.3, 5 + q), { amp: .12, freq: 6, a: '#fbca48', b: '#e89a1c', spots: '#bf6510' }); },
  // Lattice leaf from the Harissa pack
  leaf(q = 1) {
    const s = new THREE.Shape(), L = .78, W = .33;
    s.moveTo(-L, 0); s.quadraticCurveTo(0, W * 2, L, 0); s.quadraticCurveTo(0, -W * 2, -L, 0);
    const dia = (x, y, a, b) => { const h = new THREE.Path(), k = .38; h.moveTo(x - a + y * k, y); h.lineTo(x + y * k, y + b); h.lineTo(x + a + y * k, y); h.lineTo(x + y * k, y - b); h.closePath(); s.holes.push(h); };
    for (const [x, y] of [[-.42, 0], [-.14, 0], [.14, 0], [.42, 0], [-.28, .125], [0, .15], [.28, .125], [-.28, -.125], [0, -.15], [.28, -.125]]) dia(x, y, .085, .043);
    const g0 = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .018, bevelThickness: .02, bevelSegments: 2, curveSegments: 18 * q });
    const p = g0.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - .025 + p.getX(i) ** 2 * .28 - p.getY(i) ** 2 * .5);
    return finish(g0, { amp: .02, freq: 7, a: '#f2701c', b: '#c93a0a', spots: '#7c1203', spotAmt: .6 });
  },
};
export const chipMat = (nrm, o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, normalMap: nrm, normalScale: new THREE.Vector2(.6, .6), envMapIntensity: .75, emissive: '#6b2a00', emissiveIntensity: .12, ...o });

// Scrubbable burst: position is a pure function of tau, so scrolling back rewinds it
export class Burst {
  constructor(kinds, mat, count, { seed = 1, speed = [3, 6], cone = .5, g = 5.5, scale = [.2, .36], shadows = false } = {}) {
    const r = rng(seed); this.group = new THREE.Group(); this.group.visible = false; this.g = g; this.sets = kinds.map((geo) => { const m = new THREE.InstancedMesh(geo, mat, Math.ceil(count / kinds.length)); m.frustumCulled = false; m.castShadow = shadows; this.group.add(m); return m; });
    this.parts = [];
    this.sets.forEach((m, k) => { for (let i = 0; i < m.count; i++) { const a = r() * 6.283, c = Math.sqrt(r()) * cone, s = speed[0] + r() * (speed[1] - speed[0]); this.parts.push({ m, i, k, v: [Math.cos(a) * c * s, s * (1 - c * c * .4), Math.sin(a) * c * s], d: r() * .5, ax: new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), w: 3 + r() * 9, s: scale[0] + r() * (scale[1] - scale[0]), o: [(r() - .5) * .5, r() * -.35, (r() - .5) * .2] }); } });
    this.q = new THREE.Quaternion(); this.mx = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.sc = new THREE.Vector3();
  }
  set(tau) {
    this.group.visible = tau > 0; if (tau <= 0) return;
    for (const c of this.parts) { const t = Math.max(0, tau - c.d); this.p.set(c.o[0] + c.v[0] * t, c.o[1] + c.v[1] * t - .5 * this.g * t * t, c.o[2] + c.v[2] * t); this.q.setFromAxisAngle(c.ax, c.w * t); const s = c.s * Math.min(1, t * 7); this.sc.set(s, s, s); c.m.setMatrixAt(c.i, this.mx.compose(this.p, this.q, this.sc)); }
    this.sets.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }
}

export class Confetti {
  constructor(n = 260) {
    this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.07, .045), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); this.m.frustumCulled = false; this.m.visible = false;
    const c = new THREE.Color(), pal = ['#f7e33a', '#ffffff', '#1f7fd0', '#1ea35a', '#f2901d']; this.p = [];
    for (let i = 0; i < n; i++) { this.m.setColorAt(i, c.set(pal[i % 5])); this.p.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6, w: 4 + Math.random() * 8, ax: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize() }); }
    this.q = new THREE.Quaternion(); this.mx = new THREE.Matrix4(); this.one = new THREE.Vector3(1, 1, 1); this.life = 0;
  }
  fire(x, y, z) { this.life = 6; this.m.visible = true; for (const c of this.p) { const a = Math.random() * 6.28, s = 2 + Math.random() * 6; c.p.set(x, y, z); c.v.set(Math.cos(a) * s, 1.5 + Math.random() * 6, Math.sin(a) * s * .55); } }
  update(dt) {
    if (this.life <= 0) return; this.life -= dt; if (this.life <= 0) { this.m.visible = false; return; }
    this.p.forEach((c, i) => { c.v.multiplyScalar(Math.exp(-1.9 * dt)); c.v.y -= 2.6 * dt; c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(this.life * 3 + i) * .25 * dt; c.r += c.w * dt; this.q.setFromAxisAngle(c.ax, c.r); this.m.setMatrixAt(i, this.mx.compose(c.p, this.q, this.one)); });
    this.m.instanceMatrix.needsUpdate = true;
  }
}
