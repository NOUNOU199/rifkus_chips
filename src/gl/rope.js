// What the first bag hangs from: a laid rope tied in an eye, a steel ring, and a clip that bites the top seal
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from './textures.js';
import { rng } from '../util.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

// Strands laid around a path. R: rope radius, lay: length of one full turn
function laid(curve, R, { n = 3, lay = R * 6.4, seg, k = 8 } = {}) {
  const L = curve.getLength(), N = seg || Math.ceil(L / lay * 15), F = curve.computeFrenetFrames(N, false), P = curve.getSpacedPoints(N), off = R * .5, rs = R * .57, out = [];
  for (let s = 0; s < n; s++) {
    const c = P.map((p, i) => { const a = i / N * L / lay * TAU + s / n * TAU; return p.clone().addScaledVector(F.normals[i], Math.cos(a) * off).addScaledVector(F.binormals[i], Math.sin(a) * off); }), pos = [], nor = [], uv = [], idx = [], t = V(0, 0), q = V(0, 0), d = V(0, 0);
    for (let i = 0; i <= N; i++) {
      t.subVectors(c[Math.min(N, i + 1)], c[Math.max(0, i - 1)]).normalize(); q.subVectors(c[i], P[i]); q.addScaledVector(t, -q.dot(t)).normalize(); d.crossVectors(t, q);
      for (let j = 0; j <= k; j++) { const a = j / k * TAU, x = Math.cos(a), y = Math.sin(a); nor.push(q.x * x + d.x * y, q.y * x + d.y * y, q.z * x + d.z * y); pos.push(c[i].x + nor.at(-3) * rs, c[i].y + nor.at(-2) * rs, c[i].z + nor.at(-1) * rs); uv.push(j / k, i / N * L / (R * 9) + s * .37); if (i < N && j < k) { const o = i * (k + 1) + j; idx.push(o, o + 1, o + k + 1, o + 1, o + k + 2, o + k + 1); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); out.push(g);
  }
  return mergeGeometries(out);
}
const path = (pts, ten = .5) => new THREE.CatmullRomCurve3(pts, false, 'catmullrom', ten);

// Yarn: fine fibres running at an angle to the strand. grey: the same drawing as height
const yarn = (grey) => canvasTex(128, 256, (c, w, h) => {
  const r = rng(6); c.fillStyle = grey ? '#777' : '#d6b07a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 620; i++) { const x = r() * w * 1.6 - w * .5, y = r() * h, l = 30 + r() * 70, b = r(); c.strokeStyle = grey ? `rgba(${b > .5 ? '255,255,255' : '0,0,0'},.34)` : ['rgba(238,203,146,.6)', 'rgba(122,78,34,.42)', 'rgba(214,166,100,.6)', 'rgba(90,54,22,.34)'][(b * 4) | 0]; c.lineWidth = .7 + r() * 1.5; for (const o of [0, -h, h]) { c.beginPath(); c.moveTo(x, y + o); c.quadraticCurveTo(x + l * .22, y + o + l * .5, x + l * .34, y + o + l); c.stroke(); } }
}, { repeat: true, srgb: !grey });

export class Hanger {
  constructor() {
    const g = (this.group = new THREE.Group()), add = (geo, m, par) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    const hemp = new THREE.MeshStandardMaterial({ map: yarn(false), bumpMap: yarn(true), bumpScale: 1.4, roughness: .95, envMapIntensity: .55 }), twine = new THREE.MeshStandardMaterial({ color: '#b5301c', roughness: .85, envMapIntensity: .5 });
    const steel = new THREE.MeshStandardMaterial({ color: '#dcdfe6', metalness: 1, roughness: .24, envMapIntensity: 1.25 }), dull = new THREE.MeshStandardMaterial({ color: '#b9bdc8', metalness: 1, roughness: .4 });

    // The rope comes down, goes round the eye and lies back against itself; y = 0 is the bottom of the eye
    const R = .023, top = 3.4, rope = (this.rope = new THREE.Group()); g.add(rope);
    add(laid(path([V(-.006, top), V(-.006, top * .66), V(-.007, top * .33), V(-.008, .6), V(-.012, .4), V(-.022, .3, .002), V(-.029, .22, .004), V(-.052, .13, .002), V(-.05, .055), V(-.022, .006), V(.022, .006), V(.05, .055), V(.052, .13, -.002), V(.03, .22, -.004), V(.026, .3, -.002), V(.03, .385, .004)]), R), hemp, rope);
    // Bound tight with thin red twine
    const wrap = []; for (let i = 0; i <= 11 * 18; i++) { const a = i / 18 * TAU, y = .214 + i / (11 * 18) * .122, w = i < 12 || i > 11 * 18 - 12 ? .97 : 1; wrap.push(V(-.0005 + Math.cos(a) * .0535 * w, y, Math.sin(a) * .0275 * w)); }
    add(new THREE.TubeGeometry(path(wrap), 11 * 22, .0068, 7), twine, rope);
    // The cut end has come undone a little
    const r = rng(12), fr = []; for (let i = 0; i < 26; i++) { const a = r() * TAU, q = Math.sqrt(r()) * .019, x = .03 + Math.cos(a) * q, z = .004 + Math.sin(a) * q, l = .035 + r() * .045, s = .012 + r() * .03; fr.push(new THREE.TubeGeometry(path([V(x, .37, z), V(x + Math.cos(a) * s * .35 + .004, .385 + l * .5, z + Math.sin(a) * s * .35), V(x + Math.cos(a) * s + .012, .385 + l, z + Math.sin(a) * s)]), 6, .0019 + r() * .0012, 4)); } add(mergeGeometries(fr), hemp, rope);

    // Ring: hangs in the eye, holds the bar of the clip
    const ring = (this.ring = add(new THREE.TorusGeometry(.05, .0082, 14, 56), steel, g)); ring.rotation.y = 1.02;

    // Clip: two sprung plates on a bar, notched where the ring goes round it
    const clip = (this.clip = new THREE.Group()); g.add(clip); const w = .062, h = .092, c = .014, s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-.02, 0); s.lineTo(-.02, -.024); s.quadraticCurveTo(0, -.036, .02, -.024); s.lineTo(.02, 0); s.lineTo(w, 0); s.lineTo(w, -h + c); s.quadraticCurveTo(w, -h, w - c, -h); s.lineTo(-w + c, -h); s.quadraticCurveTo(-w, -h, -w, -h + c); s.closePath();
    const plate = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -.002);
    this.jaws = [1, -1].map((d) => { const j = new THREE.Group(); clip.add(j); const m = add(plate, steel, j); m.position.z = d * .013; const lip = add(new THREE.CylinderGeometry(.0072, .0072, w * 2 - .014, 12).rotateZ(Math.PI / 2), steel, j); lip.position.set(0, -h + .003, d * .017); if (d > 0) [-.036, .036].forEach((x) => { const b = add(new THREE.SphereGeometry(.0095, 16, 12), dull, j); b.scale.z = .5; b.position.set(x, -.05, .019); }); return j; });
    add(new THREE.CylinderGeometry(.008, .008, w * 2 + .012, 14).rotateZ(Math.PI / 2), dull, clip); [-1, 1].forEach((d) => add(new THREE.CylinderGeometry(.0165, .0165, .04, 18).rotateZ(Math.PI / 2), steel, clip).position.x = d * .042);
    this.u = V(0, 1); this.at = V(0, 0); this.tw = 0;
  }
  // at: the bar of the clip; ang: how the bag leans; pivot: where the rope is tied, far up. Everything between is pulled straight
  hang(at, ang, pivot, t) { this.at.copy(at); this.u.subVectors(pivot, at).normalize(); this.lean = Math.atan2(-this.u.x, this.u.y); this.ang = ang; this.tw = Math.sin(t * .9) * .07; this.place(0, 0); }
  // Let go: the clip springs open and the rope whips up out of sight. k: 0 to 1
  go(k) { this.place(k * k * 3.2, Math.min(1, k * 7) * .5); }
  place(up, open) {
    const { at, u, clip, ring, rope, lean } = this, put = (o, d) => o.position.copy(at).addScaledVector(u, d + up); put(clip, 0); clip.rotation.z = this.ang; this.jaws[0].rotation.x = -open; this.jaws[1].rotation.x = open;
    put(ring, .034); ring.rotation.set(0, 1.02 + this.tw, lean, 'ZYX'); put(rope, .053); rope.rotation.set(0, this.tw * .6, lean, 'ZYX');
  }
}
