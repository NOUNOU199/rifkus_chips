import * as THREE from 'three';
import { rng } from '../util.js';

export function canvasTex(w, h, draw, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

// Tiling height field -> normal map
function heightToNormal(size, H, strength, tall = size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = tall;
  const g = c.getContext('2d');
  const id = g.createImageData(size, tall);
  const at = (x, y) => H[((y + tall) % tall) * size + ((x + size) % size)];
  for (let y = 0; y < tall; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    id.data[i] = (-dx / l * 0.5 + 0.5) * 255;
    id.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
    id.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
    id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function grainNormal(size = 256, seed = 3) {
  const r = rng(seed), H = new Float32Array(size * size);
  for (let k = 0; k < 2600; k++) {
    const cx = r() * size, cy = r() * size, R = 2 + r() * 6, a = (r() - 0.35) * 0.9;
    for (let j = -R | 0; j <= R; j++) for (let i = -R | 0; i <= R; i++) {
      const d = Math.hypot(i, j) / R;
      if (d < 1) H[((cy + j + size) % size | 0) * size + ((cx + i + size) % size | 0)] += a * (1 - d * d);
    }
  }
  return heightToNormal(size, H, 1.5);
}

// Kabyle/Amazigh band drawn from the brand's campaign: diamond frieze over triangle row
export function drawFrieze(g, w, h, pal, unit) {
  const [bg, ink, hi, mid] = pal;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const rowD = h * 0.56, n = Math.round(w / unit), u = w / n;
  const poly = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); };
  const dia = (cx, cy, rx, ry, f) => poly([[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]], f);
  g.fillStyle = hi; g.fillRect(0, h * 0.035, w, h * 0.035);
  for (let i = 0; i <= n; i++) {
    const x = i * u, y = h * 0.1 + rowD / 2, ry = rowD * 0.44;
    dia(x + u / 2, y, u * 0.47, ry, ink); dia(x + u / 2, y, u * 0.34, ry * 0.72, hi); dia(x + u / 2, y, u * 0.21, ry * 0.45, bg); dia(x + u / 2, y, u * 0.09, ry * 0.2, hi);
    poly([[x - u * 0.13, h * 0.1], [x + u * 0.13, h * 0.1], [x, h * 0.1 + rowD * 0.2]], mid);
    poly([[x - u * 0.13, h * 0.1 + rowD], [x + u * 0.13, h * 0.1 + rowD], [x, h * 0.1 + rowD * 0.8]], mid);
  }
  g.fillStyle = hi; g.fillRect(0, h * 0.69, w, h * 0.03);
  for (let i = 0; i <= n; i++) {
    const x = i * u, y0 = h * 0.99, y1 = h * 0.755;
    poly([[x, y0], [x + u, y0], [x + u / 2, y1]], ink); poly([[x + u * 0.22, y0], [x + u * 0.78, y0], [x + u / 2, y1 + h * 0.09]], hi);
  }
}
export const FRIEZE = ['#b81f16', '#3a0a12', '#f7c64e', '#f2901d'];

// Clay: thumb whorls pressed into a lumpy surface
export function clayNormal(size = 384, seed = 5) {
  const r = rng(seed), H = new Float32Array(size * size), W = Array.from({ length: 15 }, () => [r() * size, r() * size, size * (.09 + r() * .07), r() * 6.28, .85 + r() * .35, r()]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = .5 * Math.sin(x / size * 12.57 + Math.sin(y / size * 6.28) * 1.4) * Math.sin(y / size * 18.85 + Math.sin(x / size * 6.28)) * .55;
    for (const [cx, cy, R, a, f, o] of W) { let dx = x - cx, dy = y - cy; if (dx > size / 2) dx -= size; else if (dx < -size / 2) dx += size; if (dy > size / 2) dy -= size; else if (dy < -size / 2) dy += size; const px = dx * Math.cos(a) + dy * Math.sin(a), py = (dy * Math.cos(a) - dx * Math.sin(a)) * 1.35, d = Math.hypot(px, py); if (d < R) { const m = Math.min(1, (R - d) / (R * .35)); v = v * (1 - m * .6) + m * (.16 * Math.sin((d + py * .35 * o) * f * 1.25) - .22 * (1 - d / R)); } }
    H[y * size + x] = v;
  }
  return heightToNormal(size, H, 2.1);
}

// Tiling value noise, n cells per side
function tileNoise(n, seed) {
  const r = rng(seed), g = Float32Array.from({ length: n * n }, r), f = (t) => t * t * (3 - 2 * t);
  return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = f(x - i), b = f(y - j), q = (p, o) => g[((o % n) + n) % n * n + ((p % n) + n) % n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
}

// The inside of the packet: matt silver-grey film, folded and creased, with the grease and spice crisps leave on it
export function lining(size = 512) {
  const H = new Float32Array(size * size), F = new Float32Array(size * size), big = tileNoise(5, 12), glow = tileNoise(4, 13), W = tileNoise(7, 90), W2 = tileNoise(7, 91);
  // One unbroken sheet folded into flat facets, at three sizes
  const sheet = (n, seed) => { const r = rng(seed), g = Float32Array.from({ length: n * n }, r), d = Float32Array.from({ length: n * n }, r), q = (i, j) => g[(j % n) * n + (i % n)]; return (u, v) => { const x = (u + 1) * n, y = (v + 1) * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, A = q(i, j), B = q(i + 1, j), C = q(i, j + 1), D = q(i + 1, j + 1); return d[(j % n) * n + (i % n)] > .5 ? (a + b < 1 ? A + (B - A) * a + (C - A) * b : D + (C - D) * (1 - a) + (B - D) * (1 - b)) : a > b ? A + (B - A) * a + (D - B) * b : A + (D - C) * a + (C - A) * b; }; };
  for (const [n, amp, seed] of [[7, 1, 5], [16, .9, 6], [37, .3, 7]]) { const f = sheet(n, seed); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size, v = y / size, h = f(u + (W(u, v) - .5) * .12, v + (W2(u, v) - .5) * .12); H[y * size + x] += h * amp / n; F[y * size + x] += (h - .5) * amp * .4; } }
  const soft = new Float32Array(H.length), g = (x, y) => H[((y + size) % size) * size + ((x + size) % size)]; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) soft[y * size + x] = (g(x, y) * 2 + g(x - 1, y) + g(x + 1, y) + g(x, y - 1) + g(x, y + 1)) / 6;
  const nrm = heightToNormal(size, soft, 230);
  const map = canvasTex(size * 2, size * 2, (c, w) => {
    const id = c.createImageData(w, w), d = id.data; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const k = .8 + F[(y >> 1) * size + (x >> 1)] * .16 + (big(x / w, y / w) - .5) * .1, i = (y * w + x) * 4; d[i] = 222 * k; d[i + 1] = 217 * k; d[i + 2] = 210 * k; d[i + 3] = 255; } c.putImageData(id, 0, 0);
    const r = rng(8), wrap = (x, y, R, f) => { for (const a of [0, -w, w]) for (const b of [0, -w, w]) if (x + a > -R && x + a < w + R && y + b > -R && y + b < w + R) { c.save(); c.translate(x + a, y + b); f(); c.restore(); } };
    for (let i = 0; i < 18; i++) { const R = 30 + r() * 120, x = r() * w, y = r() * w, t = r(), g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, `rgba(150,100,50,${.05 + t * .09})`); g.addColorStop(.75, `rgba(140,92,46,${.05 + t * .08})`); g.addColorStop(1, 'rgba(140,84,36,0)'); wrap(x, y, R, () => { c.scale(1, .7 + t * .3); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); }); }
    const spice = ['#c4521a', '#de8a2e', '#96300f', '#e8a63e', '#6f2a10']; for (let k = 0; k < 34; k++) { const cx = r() * w, cy = r() * w, R = 40 + r() * 150, n = 24 + r() * 60; for (let i = 0; i < n; i++) { const a = r() * 6.283, q = R * r(), s = .8 + r() ** 3 * 4.4, x = (cx + Math.cos(a) * q + w) % w, y = (cy + Math.sin(a) * q + w) % w; c.globalAlpha = .55 + r() * .45; c.fillStyle = spice[(r() * 5) | 0]; wrap(x, y, 6, () => { c.beginPath(); c.ellipse(0, 0, s, s * (.5 + r() * .5), a, 0, 7); c.fill(); }); } } c.globalAlpha = 1;
  }, { repeat: true });
  const gl = canvasTex(256, 256, (c, w) => { const id = c.createImageData(w, w), d = id.data; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const k = Math.max(0, glow(x / w, y / w) - .3) ** 1.5 * 1.5, i = (y * w + x) * 4; d[i] = 255 * k; d[i + 1] = 215 * k; d[i + 2] = 170 * k; d[i + 3] = 255; } c.putImageData(id, 0, 0); }, { repeat: true });
  return { map, nrm, glow: gl };
}

// Stretch marks in the printed film: pleats running in from both seals and the corners
export function filmNormal(w = 384, h = 536) {
  const r = rng(19), H = new Float32Array(w * h), n = tileNoise(5, 3), n2 = tileNoise(11, 4);
  const P = Array.from({ length: 46 }, (_, i) => ({ top: i % 2, x: (i + r()) / 46, len: .1 + r() ** 2 * .36, wd: .006 + r() * .014, sl: (r() - .5) * .5, a: .4 + r() * .6 }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h; let k = n(u, v) * .55 + n2(u, v) * .16; for (const p of P) { const t = (p.top ? v : 1 - v) - .06; if (t < 0 || t > p.len) continue; const s = t / p.len, q = (u - p.x - p.sl * t * (p.x < .5 ? 1 : -1)) / (p.wd * (1 + s * 1.6)); k += p.a * .2 * (1 - s) * Math.min(1, t * 40) * Math.exp(-q * q); } H[y * w + x] = k; }
  const t = heightToNormal(w, H, 5, h); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
