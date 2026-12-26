export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (p, a, b) => clamp((p - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const sseg = (p, a, b) => smooth(seg(p, a, b));
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;
export const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Catmull-Rom through [t, value|array] keys, for scrubbed camera moves
export function track(keys) {
  const dim = keys[0][1].length;
  return (p, out = []) => {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const k1 = keys[i], k2 = keys[i + 1], k0 = keys[i - 1] || k1, k3 = keys[i + 2] || k2;
    const d = k2[0] - k1[0];
    const t = clamp((p - k1[0]) / d);
    const t2 = t * t, t3 = t2 * t;
    for (let c = 0; c < dim; c++) {
      const m1 = k0 === k1 ? 0 : ((k2[1][c] - k0[1][c]) / (k2[0] - k0[0])) * d;
      const m2 = k3 === k2 ? 0 : ((k3[1][c] - k1[1][c]) / (k3[0] - k1[0])) * d;
      out[c] = (2 * t3 - 3 * t2 + 1) * k1[1][c] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * k2[1][c] + (t3 - t2) * m2;
    }
    return out;
  };
}
