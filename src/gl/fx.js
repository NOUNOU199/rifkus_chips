// Loose bits: crumbs, drops of sauce, and whole chips that jump out of a packet. They stay in the world they were made in
import * as THREE from 'three';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), rnd = (a = 1) => (Math.random() * 2 - 1) * a;
export const KIND = { cone: 'cone', corn: 'cone', ring: 'ring', hoop: 'ring', potato: 'potato', oval: 'potato', curly: 'potato', leaf: 'leaf' }; // which loose chip goes with which shape

export class Fx {
  constructor(lib) {
    this.group = new THREE.Group(); this.group.visible = false; this.live = 0;
    const pool = (geo, mat, n, tint) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = true; M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { m.setMatrixAt(i, M); if (tint) m.setColorAt(i, C.set('#fff')); } this.group.add(m); return { m, i: 0, a: Array.from({ length: n }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), ax: new THREE.Vector3(rnd(), rnd(), rnd()).normalize() })) }; };
    this.pools = { crumb: pool(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .75, flatShading: true, envMapIntensity: .6 }), 130, true), cube: pool(new THREE.BoxGeometry(1.5, 1.5, 1.5), new THREE.MeshStandardMaterial({ roughness: .6, envMapIntensity: .5 }), 70, true), drop: pool(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhysicalMaterial({ roughness: .12, clearcoat: 1, clearcoatRoughness: .08 }), 70, true), ...Object.fromEntries(['cone', 'ring', 'potato', 'leaf'].map((k) => [k, pool(lib.geo[k], lib.mat, 14)])) };
  }
  // Whose bits these are; the ones from the last place are gone
  own(w) { if (w === this.owner) return; this.owner = w; for (const k in this.pools) for (const b of this.pools[k].a) b.l = 0; }
  on(w) { this.group.visible = this.live > 0 && w === this.owner; }
  // p: where from. k: size of this world's unit. dir: which way most of them go
  burst(kind, p, n, { col, size = .03, speed = 1.7, up = 1.1, from = .05, g = 5.5, life = .9, dir, spin = 9, k = 1 } = {}) {
    const P = this.pools[kind]; this.live = 1; for (let i = 0; i < n; i++) {
      const b = P.a[P.i]; b.L = b.l = life * (.7 + Math.random() * .6); b.s = size * k * (.55 + Math.random() * .9); b.g = g * k; b.w = spin * (.4 + Math.random()) * (Math.random() < .5 ? -1 : 1); D.set(rnd(), rnd(), rnd()); b.p.copy(p).addScaledVector(D, from * k); b.v.copy(D).multiplyScalar(speed * k * .8); b.v.y += up * k * (.6 + Math.random() * .8); if (dir) b.v.addScaledVector(dir, k * (.6 + Math.random() * .8));
      if (col) P.m.setColorAt(P.i, C.set(Array.isArray(col) ? col[Math.floor(Math.random() * col.length)] : col)); P.i = (P.i + 1) % P.a.length;
    } if (col) P.m.instanceColor.needsUpdate = true;
  }
  update(dt) {
    if (!this.live) return; this.live = 0; const floor = this.owner?.floor; for (const k in this.pools) {
      const { m, a } = this.pools[k], wet = k === 'drop'; let n = 0; a.forEach((b, i) => {
        if (b.l <= 0) { if (b.on) { b.on = false; m.setMatrixAt(i, M.makeScale(0, 0, 0)); n++; } return; } n++; b.on = true; b.l -= dt; b.v.y -= b.g * dt; b.v.multiplyScalar(Math.exp(-.7 * dt)); b.p.addScaledVector(b.v, dt); if (floor) { const y = floor(b.p) + b.s; if (b.p.y < y && b.v.y < 0) { b.p.y = y; b.v.y *= -.28; b.v.x *= .5; b.v.z *= .5; b.w *= .4; } }
        const s = b.s * Math.min(1, b.l * 5) * Math.min(1, (b.L - b.l) * 14 + .3); if (wet) { const v = b.v.length(); Q.setFromUnitVectors(UP, D.copy(b.v).divideScalar(v || 1)); S.set(s, s * (1 + Math.min(1.1, v * .28)), s); } else { Q.setFromAxisAngle(b.ax, b.w * (b.L - b.l) + i); S.setScalar(s); } m.setMatrixAt(i, M.compose(b.p, Q, S));
      }); m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; this.live += n; }
    }
  }
}
