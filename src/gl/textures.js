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
function heightToNormal(size, H, strength) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const id = g.createImageData(size, size);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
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

// Crumpled foil: folded planes (tiling Worley ridges at two scales)
export function foilNormal(size = 512, seed = 7) {
  const r = rng(seed), H = new Float32Array(size * size);
  for (const [n, amp] of [[16, 1], [60, 0.42]]) {
    const pts = Array.from({ length: n }, () => [r() * size, r() * size, (r() - 0.5) * 2, (r() - 0.5) * 2, r()]);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let b = 1e9, v = 0;
      for (const p of pts) {
        let dx = x - p[0], dy = y - p[1];
        if (dx > size / 2) dx -= size; else if (dx < -size / 2) dx += size;
        if (dy > size / 2) dy -= size; else if (dy < -size / 2) dy += size;
        const d = dx * dx + dy * dy;
        if (d < b) { b = d; v = (dx * p[2] + dy * p[3]) / size * 5 + p[4] * 0.35; }
      }
      H[y * size + x] += v * amp;
    }
  }
  // soften the creases
  const B = new Float32Array(H.length);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += at(x + i, y + j);
    B[y * size + x] = s / 25;
  }
  return heightToNormal(size, B, 9);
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
