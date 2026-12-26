// Shared pieces for the flavour worlds
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../util.js';

// Full-frame painted backdrop. frag receives vec2 p (screen units, y up, -1..1) and returns linear colour in c
export function backdrop(u, frag) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uAsp: { value: 1.78 }, ...u }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: `varying vec2 vP; uniform float uT,uAsp; ${Object.entries(u).map(([k, v]) => `uniform ${v.value.isColor ? 'vec3' : v.value.isVector2 ? 'vec2' : 'float'} ${k};`).join(' ')} float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} void main(){ vec2 p=vP*vec2(uAsp,1.); vec3 c; ${frag} gl_FragColor=vec4(c,1.); }` }));
  m.frustumCulled = false; m.renderOrder = -20; return m;
}
export const colU = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: typeof v === 'string' ? new THREE.Color(v) : v }]));

// Parametric surface evaluated on the GPU: glsl defines vec3 W(vec2 q)
const ids = new Map();
export function surface(mat, u, glsl, sx, sy) {
  const g = new THREE.PlaneGeometry(1, 1, sx, sy), id = ids.get(glsl) || ids.set(glsl, `surf${ids.size}`).get(glsl), decl = Object.entries(u).map(([k, v]) => `uniform ${v.value.isVector3 ? 'vec3' : 'float'} ${k};`).join(' ');
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${decl}\nfloat H(float n){return fract(sin(n*91.7)*4375.85);}\n${glsl}`).replace('#include <beginnormal_vertex>', 'vec3 w0=W(uv); vec3 objectNormal=normalize(cross(W(uv+vec2(.003,0.))-w0,W(uv+vec2(0.,.003))-w0)+vec3(0.,0.,1e-6));').replace('#include <begin_vertex>', 'vec3 transformed=w0;'); };
  mat.customProgramCacheKey = () => id; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; return m;
}

// Things that hang in the air and drift past as you scroll
export class Drift {
  constructor(parent, make, spots, seed = 1) { const r = rng(seed); this.a = spots.map(([x, y, z, s = 1, k = 1.4], i) => { const o = make(i, r); o.scale.multiplyScalar(s); parent.add(o); o.traverse?.((m) => { if (m.isMesh) m.castShadow = true; }); return { o, x, y, z, k, w: [(r() - .5) * 1.1, (r() - .5) * 1.3, (r() - .5) * .8], p: r() * 6, r0: [r() * 6, r() * 6, r() * 6] }; }); }
  update(l, t, face = 0) { for (const c of this.a) { c.o.position.set(c.x + Math.sin(t * .5 + c.p) * .08, c.y + (l - .35) * c.k * 2 + Math.sin(t * .8 + c.p) * .09, c.z); face ? c.o.rotation.set(Math.sin(t * .7 + c.p) * .35, Math.sin(t * .5 + c.p) * .6, c.r0[2] + t * c.w[2] * .5) : c.o.rotation.set(c.r0[0] + t * c.w[0], c.r0[1] + t * c.w[1] + l * 2, c.r0[2] + t * c.w[2]); } }
}

// Comic look: banded light plus an ink hull
const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([95, 95, 180, 180, 255, 255, 255, 255]), 8, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const inks = {};
export function toon(geo, color, w = .03) {
  const g = new THREE.Group(), smooth = mergeVertices(new THREE.BufferGeometry().setAttribute('position', geo.toNonIndexed ? (geo.index ? geo.toNonIndexed() : geo).attributes.position.clone() : geo.attributes.position), 1e-3); smooth.computeVertexNormals();
  const ink = (inks[w] ||= Object.assign(new THREE.MeshBasicMaterial({ color: '#0a1036', side: THREE.BackSide, fog: false }), { onBeforeCompile: (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normal*${w.toFixed(3)};`); }, customProgramCacheKey: () => `ink${w}` }));
  g.add(new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color, gradientMap: ramp })), new THREE.Mesh(smooth, ink)); return g;
}

export function pepper(color = '#d8160a') {
  const pts = [[0, 0, 0], [.02, -.28, .02], [.1, -.58, .03], [.3, -.86, 0]].map((p) => new THREE.Vector3(...p)), c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 34, .13, 18), P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= 34; i++) { const u = i / 34, k = Math.pow(1 - u, .55) * (.78 + .22 * Math.sin(Math.min(1, u * 5) * 1.57)) * (u > .985 ? 0 : 1), o = c.getPointAt(u); for (let j = 0; j <= 18; j++) { const n = i * 19 + j; v.fromBufferAttribute(P, n).sub(o).multiplyScalar(k).add(o); P.setXYZ(n, v.x, v.y, v.z); } } g.computeVertexNormals();
  const o = new THREE.Group(), body = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: .22, clearcoat: 1, clearcoatRoughness: .1 })), gr = new THREE.MeshStandardMaterial({ color: '#2f8a2a', roughness: .6 }), cap = new THREE.Mesh(new THREE.SphereGeometry(.125, 16, 8, 0, 6.3, 0, 1.5), gr), st = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .08, 0], [.02, .2, 0], [.09, .3, 0]].map((p) => new THREE.Vector3(...p))), 8, .025, 7), gr);
  cap.scale.y = .8; body.position.y = cap.position.y = 0; o.add(body, cap, st); o.children.forEach((m) => (m.position.y += .35)); return o;
}
