// Shared pieces for the flavour worlds
import * as THREE from 'three';
import { rng } from '../util.js';

// Full-frame painted backdrop. frag receives vec2 p (screen units, y up, -1..1) and returns linear colour in c
export function backdrop(u, frag) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uAsp: { value: 1.78 }, uOff: { value: 0 }, ...u }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: `varying vec2 vP; uniform float uT,uAsp,uOff; ${Object.entries(u).map(([k, v]) => `uniform ${v.value.isColor ? 'vec3' : v.value.isVector2 ? 'vec2' : 'float'} ${k};`).join(' ')} float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} void main(){ vec2 p=vP*vec2(uAsp,1.)+vec2(0.,uOff); vec3 c; ${frag} gl_FragColor=vec4(c,1.); }` }));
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

// Things that hang in the air and drift past as you scroll. Each spot: x, y, z, size, drift speed, resting angles
export class Drift {
  constructor(parent, make, spots, seed = 1) { const r = rng(seed); this.a = spots.map(([x, y, z, s = 1, k = 1.4, a], i) => { const o = make(i, r); o.scale.multiplyScalar(s); parent.add(o); o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return { o, x, y, z, k, a: a || [r() * 6, r() * 6, r() * 6], p: r() * 6 }; }); }
  update(l, t) { for (const c of this.a) { c.o.position.set(c.x + Math.sin(t * .5 + c.p) * .07, c.y + (l - .35) * c.k * 1.3 + Math.sin(t * .8 + c.p) * .08, c.z); c.o.rotation.set(c.a[0] + Math.sin(t * .55 + c.p) * .22 + l * .5, c.a[1] + Math.sin(t * .4 + c.p * 2) * .45 + l * .9, c.a[2] + Math.sin(t * .6 + c.p * 3) * .16); } }
}
export const edible = (rough = .45, coat = .3, o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: .3, ...o });

// Comic look: banded light plus an ink hull
const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([95, 95, 180, 180, 255, 255, 255, 255]), 8, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const inks = {};
export function toon(geo, w = .03) {
  const g = new THREE.Group();
  const ink = (inks[w] ||= Object.assign(new THREE.MeshBasicMaterial({ color: '#0a1036', side: THREE.BackSide, fog: false }), { onBeforeCompile: (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normal*${w.toFixed(3)};`); }, customProgramCacheKey: () => `ink${w}` }));
  g.add(new THREE.Mesh(geo, new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true })), new THREE.Mesh(geo, ink)); return g;
}
// Ink rings drawn around things that lie on a comic object: [x, y, z, radius, line width]
export function inked(g, rings) { const m = new THREE.MeshBasicMaterial({ color: '#0a1036', fog: false }); for (const [x, y, z, r, w] of rings) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 44), m); t.position.set(x, y, z); g.add(t); } return g; }
// Rounded, glossy things have normals that point past the edge; without this they flash grey there
export const FACE = 'vec3 vd=normalize(vViewPosition); normal=normalize(normal+vd*max(0.,.12-dot(normal,vd))); clearcoatNormal=normalize(clearcoatNormal+vd*max(0.,.12-dot(clearcoatNormal,vd)));';
export const faced = (mat) => { mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>\n { ${FACE} }`); }; mat.customProgramCacheKey = () => 'faced'; return mat; };
