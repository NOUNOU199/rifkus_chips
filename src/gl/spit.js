// Rings on a rotisserie spit. Scroll plays the part of time: the whole ride is worked out once, step by
// step, with gravity, friction, a stop and a pointed end, and then read back at any scroll position.
// f: how far down the page. S: size of the ring (the chip's own units to world units)
import * as THREE from 'three';
import { clamp, lerp, sseg } from '../util.js';

export const ROD = .052, LEAN = .6; // rod half width; how much a hanging ring follows the rod's slope
const G = 170, MU = .1, N = 1800, END = .9;
export const HOOP = { R: .44, t: .132 }, RING = { R: .42, t: .13 }; // tube circle and tube radius
// Distance from the ring's centre to the middle of its tube, in the direction that is up right now: the hoop is not quite round
export const hoopR = (roll) => { const a = Math.PI / 2 - roll, t = .132 * (1 + .08 * Math.sin(a * 2 + 2.5)); return (HOOP.R + .014 * Math.sin(a * 2 + 1) - t) * Math.hypot(1.08 * Math.cos(a), .94 * Math.sin(a)) + t; };

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), A = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
export class Ride {
  // rest: where the ring's centre hangs when the rod is level. top: height the ring starts falling from
  constructor(rest, S, { up = .56, down = .56, top = 1.9, yaw = .42, tip = 1.3 } = {}) {
    const k = S / 1.19; this.S = S; this.LEAN = LEAN; this.up = up; this.down = down; this.tip = tip * k; this.piv = .42 * k; this.R = HOOP.R * S; this.t = HOOP.t * S; this.cy = Math.cos(yaw); this.sy = Math.sin(yaw);
    this.land = this.off = null; this.pivot = [rest[0] - this.piv * this.cy, rest[1] + this.R - this.t - ROD, rest[2] - this.piv * this.sy]; this.run(top);
  }
  // Tip up to catch the ring, level to roast, tip down to let it go
  tilt(f) { const j = (f0, a) => (f0 != null && f > f0 ? a * Math.exp((f0 - f) * 34) * Math.sin((f - f0) * 210) : 0); return lerp(this.up, 0, sseg(f, .17, .32)) - this.down * sseg(f, .41, .53) + j(this.land, -.035) + j(this.off && this.off + .045, .03); }
  dir(q) { return [Math.cos(q) * this.cy, Math.sin(q), Math.cos(q) * this.sy]; }
  nor(q) { return [-Math.sin(q) * this.cy, Math.cos(q), -Math.sin(q) * this.sy]; }
  rod(s, q) { const d = this.dir(q), m = s + this.piv; return this.pivot.map((v, i) => v + d[i] * m); }
  // Centre of a ring that hangs from the rod at s: its tube rests on top of the steel. b: slope of the ring's own axis
  hang(s, q, b, R = this.R, t = this.t) { const p = this.rod(s, q), n = this.nor(q), w = [Math.sin(b) * this.cy, -Math.cos(b), Math.sin(b) * this.sy]; return p.map((v, i) => v + n[i] * (ROD + t) + w[i] * R); }
  // Attitude of a ring whose axis slopes by b and that has turned by roll
  attitude(b, roll, q) { const y = Y.set(-Math.sin(b) * this.cy, Math.cos(b), -Math.sin(b) * this.sy), z = Z.set(Math.cos(b) * this.cy, Math.sin(b), Math.cos(b) * this.sy); return q.setFromRotationMatrix(M.makeBasis(X.crossVectors(y, z), y, z)).multiply(Q.setFromAxisAngle(A, roll)); }
  run(top) {
    const df = END / N, T = (this.T = new Float32Array((N + 1) * 5)), q0 = this.tilt(0), sc = this.tip - (this.R - this.t - ROD) * Math.tan(q0), c0 = this.hang(sc, q0, q0); // where it lands: the point passed through the middle of the hole
    this.land = Math.sqrt(2 * Math.max(.02, top - c0[1]) / G); this.start = c0; let mode = 0, s = sc, v = 0, b = q0, w = 0, c = [...c0], vel = [0, 0, 0]; this.off = this.stop = null;
    for (let i = 0; i <= N; i++) {
      const f = i * df, q = this.tilt(f);
      if (mode === 0) { c[1] = c0[1] + .5 * G * (this.land ** 2 - f * f); if (f >= this.land) { mode = 1; v = -G * f * Math.sin(q); w = -7; } }
      if (mode === 1) {
        const slope = Math.sin(q), grip = MU * Math.cos(q); if (Math.abs(v) < .3 && Math.abs(slope) < grip) v = 0; else v += (-G * slope - G * grip * Math.sign(v || -slope)) * df;
        if (v < 0) v -= v * Math.min(1, 34 * clamp(1 - s / this.piv) * df); // it meets the greasy end of the bar and eases up to the collar
        s += v * df; if (s < 0) { s = 0; this.stop ??= f; w -= v * .35; v = v < -1 ? -v * .24 : 0; }
        w += (-2600 * (b - LEAN * q) - 22 * w) * df; b += w * df; const was = c; c = this.hang(s, q, b);
        if (s > this.tip - .06) { mode = 2; this.off = f; vel = c.map((x, j) => (x - was[j]) / df); }
      } else if (mode === 2) { vel[1] -= G * df; c = c.map((x, j) => x + vel[j] * df); w += 26 * df; b += w * df; }
      T.set([c[0], c[1], c[2], b, mode === 1 ? s : mode === 0 ? this.tip : 99], i * 5);
    }
  }
  // -> centre x, y, z, slope of the ring's axis, place on the rod
  at(f, out = []) { const x = clamp(f / END) * N, i = Math.min(N - 1, Math.floor(x)), k = x - i; for (let j = 0; j < 5; j++) out[j] = lerp(this.T[i * 5 + j], this.T[i * 5 + 5 + j], k); return out; }
}
