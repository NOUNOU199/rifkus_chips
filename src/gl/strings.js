// Melted cheese strings that catch the chip as it flies out of the bag.
import * as THREE from 'three';
import { clamp, damp, lerp, sseg } from '../util.js';

// The chip's flight, worked out once with scroll as time: it leaves the bag at the speed the camera had, falls a
// little, runs into the strings and swings on them until it hangs still. u: flavour pages, 0 is the first page
export class Catch {
  // from: [x, y, z] and speed when it lets go of the camera (u0); rest: where it ends up; hit: how deep the strings hang
  constructor({ u0, from, speed, rest, hit = [0, .16, .9] }) {
    const n = 900, u1 = .6, du = (u1 - u0) / n, T = (this.T = new Float32Array((n + 1) * 3)); this.u0 = u0; this.u1 = u1; this.n = n;
    const time = (from[2] - hit[2]) / speed, g = 7, p = [...from], v = [(hit[0] - from[0]) / time, (hit[1] - from[1]) / time + g * time / 2, -speed], w = 11.5, z = .5; this.hit = u0 + time;
    for (let i = 0; i <= n; i++) { T.set(p, i * 3); const u = u0 + i * du; if (u < this.hit) v[1] -= g * du; else for (let j = 0; j < 3; j++) v[j] += ((rest[j] - p[j]) * w * w - 2 * z * w * v[j]) * du; for (let j = 0; j < 3; j++) p[j] += v[j] * du; }
  }
  at(u, out = []) { const x = clamp((u - this.u0) / (this.u1 - this.u0)) * this.n, i = Math.min(this.n - 1, Math.floor(x)), k = x - i; for (let j = 0; j < 3; j++) out[j] = lerp(this.T[i * 3 + j], this.T[i * 3 + 3 + j], k); return out; }
}

const N = 30, M1 = 13, M2 = 16, SUB = 2, SEG = 12, RINGS = (N - 1) * SUB + 1; // nodes per string; the ones that stick to the chip; mesh detail
const LOW = M2 + 4, HIGH = M1 - 3; // where a string gives way, below and above the chip
const TOP = [2.32, -1.98], FLOOR = -2.0;

export class Strings {
  // each: dx place across the chip (-.5..5), w thickness, dz depth, up / dn: how far aside it starts and ends, low / high: when the part below / above the chip snaps
  constructor(parent, mat, list, onSnap) {
    this.onSnap = onSnap; this.ra = new THREE.Vector3(); this.rb = new THREE.Vector3(); this.to = new THREE.Vector3(); this.a = list.map((o) => ({ ...o, p: new Float32Array(N * 3), v: new Float32Array(N * 3), r: new Float32Array(N), g: 0, ql: 1, qh: 1 }));
    const I = []; list.forEach((_, s) => { for (let i = 0; i < RINGS - 1; i++) for (let k = 0; k < SEG; k++) { const o = s * RINGS * SEG, a = o + i * SEG + k, b = o + i * SEG + (k + 1) % SEG; I.push(a, b, a + SEG, b, b + SEG, a + SEG); } });
    const g = (this.geo = new THREE.BufferGeometry()), n = list.length * RINGS * SEG; g.setIndex(I); this.P = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.N = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.P); g.setAttribute('normal', this.N);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; parent.add(this.mesh); this.cs = Array.from({ length: SEG }, (_, k) => [Math.cos(k / SEG * Math.PI * 2), Math.sin(k / SEG * Math.PI * 2)]);
  }
  // Hang the strings where the chip will come through: hit is that point
  hang(hit, S, spread = 1, aside = 0) { for (const o of this.a) { const x = hit[0] + o.dx * S, z = hit[2] + o.dz; o.top = [x + o.up * spread + aside, TOP[0], TOP[1]]; o.end = [x + o.dn * spread, FLOOR, TOP[1] + (z - TOP[1]) * (TOP[0] - FLOOR) / (TOP[0] - hit[1])]; o.z = z; o.live = false; } }
  // u: scroll, hitAt: when the chip gets here. The strings hold it by its edge, wherever that is after it has turned and changed shape
  step(dt, t, u, chip, hitAt) {
    dt = Math.min(dt, .034); const c = chip.group.position, back = .06 * chip.group.scale.x; chip.trace(); const n = 5, h = dt / n;
    this.a.forEach((o, id) => {
      const { p, v } = o, sway = 1.6 * Math.sin(t * 1.3 + id * 2.1); if (!o.live) { o.live = true; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { p[i * 3 + j] = lerp(o.top[j], o.end[j], i / (N - 1)); v[i * 3 + j] = 0; } }
      const at = hitAt - o.dz * .03, was = o.caught; if (!o.caught && u > at && (c.z < o.z + .16 || u > at + .1)) o.caught = true; else if (o.caught && u < at - .012) o.caught = false; if (o.caught && !was) this.onSnap?.(0);
      const low = o.caught && u > o.low, high = o.caught && u > o.high; if ((low && !o.cl) || (high && !o.ch)) this.onSnap?.(1); o.cl = low; o.ch = high;
      o.g = damp(o.g, o.caught ? 1 : 0, o.caught ? 26 : 9, dt); o.ql = damp(o.ql, low ? 0 : 1, low ? 3.2 : 14, dt); o.qh = damp(o.qh, high ? 0 : 1, high ? 3.2 : 14, dt);
      chip.rim(Math.PI / 2 - o.dx * 2.5, this.ra); chip.rim(-Math.PI / 2 + o.dx * 2.5, this.rb);
      for (let s = 0; s < n; s++) {
        for (let i = 1; i < N - 1; i++) { const a = i * 3, L = !(low && i === LOW + 1) && !(high && i === HIGH + 1), R = !(low && i === LOW) && !(high && i === HIGH);
          for (let j = 0; j < 3; j++) { const x = p[a + j]; v[a + j] += ((L ? p[a - 3 + j] - x : 0) * 4200 + (R ? p[a + 3 + j] - x : 0) * 4200 + (j === 1 ? -6 : j ? 0 : sway) - v[a + j] * (low && i > M2 || high && i < M1 ? 11 : 3.4)) * h; } }
        for (let i = 1; i < N - 1; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] += v[i * 3 + j] * h;
        if (o.caught) for (const [i, e, to, lift] of [[M1, 1, this.ra, -back], [M2, -1, this.rb, back * .35]]) { // the end sits on the edge and its last bit lies along the chip
          const a = i * 3, n = a + e * 3, k = o.g > .97 ? 1 : 1 - Math.exp(-60 * h); for (let j = 0; j < 3; j++) { const q = to.getComponent(j), m = c.getComponent(j), z = j === 2 ? lift : 0; p[a + j] = lerp(p[a + j], q * .95 + m + z, k); p[n + j] = lerp(p[n + j], q * .52 + m + z, k); v[a + j] *= .5; v[n + j] = 0; }
        }
      }
      this.shape(o, low, high, (t * 5.5 + id * 11) % 46);
    });
    this.skin(); this.P.needsUpdate = this.N.needsUpdate = true;
  }
  // Thin where it is stretched, thick where it holds on, round where it snapped
  shape(o, low, high, bead) {
    const { p, r } = o, d = (this.d ||= new Float32Array(N)), len = (i) => Math.hypot(p[i * 3 + 3] - p[i * 3], p[i * 3 + 4] - p[i * 3 + 1], p[i * 3 + 5] - p[i * 3 + 2]), L = (this.L ||= new Float32Array(N)); for (let i = 0; i < N - 1; i++) L[i] = (low && i === LOW) || (high && i === HIGH) ? -1 : len(i);
    for (let i = 0; i < N; i++) { const a = i ? L[i - 1] : L[0], b = i < N - 1 ? L[i] : L[N - 2], m = a < 0 ? b : b < 0 ? a : (a + b) / 2; r[i] = o.w * .042 * clamp(Math.sqrt(.23 / Math.max(m, .01)), .42, 1.7) + o.w * .017 * Math.exp(-(((i - bead) / 1.1) ** 2)); }
    if (o.g > .01) for (let i = M1 + 1; i < M2; i++) r[i] *= 1 - o.g;
    const flare = (from, dir, stop, wide, long) => { let q = 0; for (let i = from; i !== stop; i += dir) { r[i] += o.w * (wide * Math.exp(-q / (long * .22)) + wide * .32 * Math.exp(-q / long)); const l = L[dir > 0 ? i : i - 1]; if (l < 0) break; q += l; } };
    flare(0, 1, M1, .09, .5); flare(N - 1, -1, M2, .24, .6); if (o.g > .01) { flare(M1, -1, 0, .075 * o.g, .55); flare(M2, 1, N - 1, .075 * o.g, .5); }
    const end = (from, dir) => { let q = 0; for (let i = from; i >= 0 && i < N; i += dir) { if (q > .3) break; r[i] = (r[i] + .02 * Math.exp(-(((q - .1) / .07) ** 2))) * Math.sqrt(1 - (1 - Math.min(1, q / .09)) ** 2); q += Math.max(.004, L[dir > 0 ? i : i - 1] ?? 0); } };
    if (low) { end(LOW, -1); end(LOW + 1, 1); for (let i = M2; i < N; i++) r[i] *= o.ql; } if (high) { end(HIGH, -1); end(HIGH + 1, 1); for (let i = 0; i <= M1; i++) r[i] *= o.qh; } r[M1 + 1] *= 1 - o.g; r[M2 - 1] *= 1 - o.g; for (let i = 0; i < N; i++) if (r[i] < .0045) r[i] = 0;
  }
  skin() {
    const A = this.P.array, B = this.N.array, q = (this.q ||= new Float32Array(RINGS * 4)); let w = 0; const flat = (i, g) => { const n = i / SUB, d = Math.min(Math.abs(n - M1), Math.abs(n - M2), n > M1 && n < M2 ? 0 : 9); return 1 - .62 * g * Math.exp(-d * d * .9); };
    for (const { p, r, cl, ch, g } of this.a) { let last = [0, -1, 0];
      for (let i = 0; i < N - 1; i++) { const gap = (cl && i === LOW) || (ch && i === HIGH), a = i * 3, i0 = i && !((cl && i === LOW + 1) || (ch && i === HIGH + 1)) ? a - 3 : a, i3 = i < N - 2 && !((cl && i + 1 === LOW) || (ch && i + 1 === HIGH)) ? a + 6 : a + 3;
        for (let s = 0; s < SUB; s++) { const t = gap ? 0 : s / SUB, o = (i * SUB + s) * 4; for (let j = 0; j < 3; j++) { const x0 = p[i0 + j], x1 = p[a + j], x2 = p[a + 3 + j], x3 = p[i3 + j]; q[o + j] = x1 + .5 * t * (x2 - x0 + t * (2 * x0 - 5 * x1 + 4 * x2 - x3 + t * (3 * (x1 - x2) + x3 - x0))); } q[o + 3] = gap ? 0 : lerp(r[i], r[i + 1], t); } }
      { const o = (RINGS - 1) * 4, a = (N - 1) * 3; q[o] = p[a]; q[o + 1] = p[a + 1]; q[o + 2] = p[a + 2]; q[o + 3] = r[N - 1]; }
      for (let i = 0; i < RINGS; i++) {
        const o = i * 4, a = Math.max(0, i - 1) * 4, b = Math.min(RINGS - 1, i + 1) * 4; let tx = q[b] - q[a], ty = q[b + 1] - q[a + 1], tz = q[b + 2] - q[a + 2], l = Math.hypot(tx, ty, tz); const sl = clamp((q[b + 3] - q[a + 3]) / Math.max(l, .012), -3, 3); if (l < .004) { [tx, ty, tz] = last; } else { tx /= l; ty /= l; tz /= l; last = [tx, ty, tz]; }
        let ex = 0, ey = tz, ez = -ty; const m = Math.hypot(ey, ez) || 1; ey /= m; ez /= m; const fx = ty * ez - tz * ey, fy = tz * ex - tx * ez, fz = tx * ey - ty * ex, R = q[o + 3], F = flat(i, g);
        for (const [c, s] of this.cs) { const nx = ex * c + fx * s, ny = ey * c + fy * s, nz = ez * c + fz * s; A[w] = q[o] + nx * R; A[w + 1] = q[o + 1] + ny * R; A[w + 2] = q[o + 2] + nz * R * F; const zz = nz / F, k = 1 / Math.sqrt(nx * nx + ny * ny + zz * zz + sl * sl); B[w++] = (nx - tx * sl) * k; B[w++] = (ny - ty * sl) * k; B[w++] = (zz - tz * sl) * k; }
      }
    }
  }
}
export const cover = (u, hit) => ({ cover: sseg(u, hit - .005, hit + .11), low: lerp(-1.05, .1, sseg(u, hit + .24, hit + .52)) });
