import * as THREE from 'three';
import { canvasTex, drawFrieze } from './textures.js';
import { clamp } from '../util.js';

const NX = 64, NY = 88, N = (NX + 1) * (NY + 1);
let shared = null;

// Bag mesh comes from a Blender cloth simulation (sealed + pressurised, and torn open).
export async function loadBag() {
  const buf = new Int16Array(await (await fetch(`${import.meta.env.BASE_URL}data/bag.bin`)).arrayBuffer());
  const P = Float32Array.from(buf, (v) => v / 16000);
  // The simulation pinches the waist more than a full packet does: let it out again
  for (let o = 0; o < 4; o++) for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const v = j / NY, k = Math.sin(Math.PI * v), t = clamp((.85 - v) / .3); P[(o * N + j * (NX + 1) + i) * 3] *= 1 + (o < 2 ? .17 * k ** .7 : .12 * k * t * t * (3 - 2 * t)); }
  shared = { closed: P.subarray(0, N * 6), open: P.subarray(N * 6) };
  shared.lo = build(.5); shared.hi = build(2);
  return shared;
}

function sample(src, side, gi, gj, out) { // Catmull-Rom on the simulation grid
  const i = Math.min(NX - 1, Math.floor(gi)), j = Math.min(NY - 1, Math.floor(gj)), fx = gi - i, fy = gj - j;
  const w = (t) => [-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3];
  const wx = w(fx), wy = w(fy); out[0] = out[1] = out[2] = 0;
  for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
    const ii = Math.min(NX, Math.max(0, i + a - 1)), jj = Math.min(NY, Math.max(0, j + b - 1));
    const k = (side * N + jj * (NX + 1) + ii) * 3, q = wx[a] * wy[b];
    out[0] += src[k] * q; out[1] += src[k + 1] * q; out[2] += src[k + 2] * q;
  }
  return out;
}

function build(f) {
  const nx = NX * f, ny = NY * f, n = (nx + 1) * (ny + 1);
  const mk = (src) => {
    const p = new Float32Array(n * 6), o = [0, 0, 0];
    for (let s = 0; s < 2; s++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.set(sample(src, s, i / f, j / f, o), (s * n + j * (nx + 1) + i) * 3);
    return p;
  };
  const g = new THREE.BufferGeometry(), uv = new Float32Array(n * 4), grid = new Float32Array(n * 4), idx = [];
  for (let s = 0; s < 2; s++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const k = (s * n + j * (nx + 1) + i) * 2;
    grid[k] = i / nx; grid[k + 1] = uv[k + 1] = j / ny; uv[k] = s ? 1 - i / nx : i / nx;
  }
  for (let s = 0; s < 2; s++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = s * n + j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1;
    s ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  }
  g.setIndex(idx);
  const normals = (p) => { g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.deleteAttribute('normal'); g.computeVertexNormals(); return g.getAttribute('normal'); };
  const open = mk(shared.open), oN = normals(open);
  g.setAttribute('aOpen', new THREE.BufferAttribute(open, 3)); g.setAttribute('aOpenN', oN);
  g.setAttribute('normal', normals(mk(shared.closed)));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aGrid', new THREE.BufferAttribute(grid, 2));
  g.addGroup(0, nx * ny * 6, 0); g.addGroup(nx * ny * 6, nx * ny * 6, 1);
  g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6;
  return g;
}

const VERT_HEAD = /* glsl */`
attribute vec3 aOpen; attribute vec3 aOpenN; attribute vec2 aGrid;
uniform float uOpen,uPeel,uPart,uTime,uWind,uGust,uHeat; varying vec2 vGrid;
float bagK(){ return uPart>.5 ? 0. : uOpen*smoothstep(0.,1.,clamp(uPeel*1.7-aGrid.x*.7,0.,1.)); }
vec2 bagWind(out float dy){ // hung from the top: bend grows towards the bottom
  float h=1.-aGrid.y; float ph=uTime*2.3+h*2.6+aGrid.x*1.3;
  float s=sin(ph)*.6+sin(uTime*3.7+h*4.1)*.25; dy=-(uWind*(2.*h*s)+uWind*h*h*cos(ph)*1.5+uGust*2.*h);
  return vec2(uWind*h*h*s+uGust*h*h, uWind*.35*h*h*sin(uTime*1.7+h*1.8)); }
`;
const NORMAL = /* glsl */`
float bk=bagK(); objectNormal=normalize(mix(objectNormal,aOpenN,bk)); float bdy; vec2 bw=bagWind(bdy);
objectNormal=normalize(vec3(objectNormal.x,objectNormal.y+bdy*.6*objectNormal.z,objectNormal.z)); vGrid=aGrid;`;
const BEGIN = /* glsl */`
vec3 transformed=mix(position,aOpen,bagK()); { float d; vec2 w=bagWind(d); transformed.z+=w.x*1.2; transformed.x+=w.y; transformed.y+=abs(w.x)*.18; }
if(uPart>.5){ float L=clamp(uPeel*1.35-aGrid.x,0.,1.4); transformed.y+=L*L*.42; transformed.z+=L*L*.5+sin(L*5.)*.05*L; transformed.x+=L*L*.16; }
transformed+=normalize(position+vec3(0.,0.,.001))*uHeat*.03*sin(uTime*21.+aGrid.y*22.+aGrid.x*13.);`;
const FRAG_HEAD = /* glsl */`
uniform float uTear,uPart,uPeel,uVoid; varying vec2 vGrid;
float tearLine(float x){ return .927+.009*sin(x*23.)+.006*sin(x*71.+1.)+.004*sin(x*160.); }`;
const FRAG_CUT = /* glsl */`
{ float zz=abs(fract(vGrid.x*46.)-.5)*.009; if(vGrid.y>.9965-zz||vGrid.y<.0035+zz) discard; }
if(uTear>.5){ float l=tearLine(vGrid.x); if(uPart<.5&&vGrid.y>l) discard; if(uPart>.5&&vGrid.y<l) discard; }`;

// Heat-sealed ribs across both ends, and a slightly richer print
const RIBS = /* glsl */`{ float z=max(smoothstep(.934,.942,vGrid.y),smoothstep(.06,.052,vGrid.y)),f=fwidth(vGrid.y)*88.; float b=cos(vGrid.y*552.9)*z*(1.-smoothstep(.3,.6,f)); vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); vec3 q=normalize(abs(dt)*normal-.0035*sign(dt)*(dFdx(b)*r1+dFdy(b)*r2)); normal=q; clearcoatNormal=normalize(mix(clearcoatNormal,q,z)); }`;
export function patch(mat, u, { edge = true, inner = false } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_HEAD}`);
    s.vertexShader = s.vertexShader.includes('#include <beginnormal_vertex>')
      ? s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${NORMAL}`)
      : s.vertexShader.replace('#include <begin_vertex>', `vGrid=aGrid;\n#include <begin_vertex>`);
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', BEGIN);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FRAG_CUT}${inner ? '\nif(vGrid.y>.93&&(uTear<.5||uPart>.5)||uPeel<=0.&&vGrid.y<.062) discard; /* inside a closed seal there is no lining to see */' : '\nif(uVoid>1.&&vGrid.y<(uVoid-1.)*.5) discard;'}`);
    if (inner) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n { float a=mix(1.,smoothstep(.7,.92,vGrid.y),min(uVoid,1.)); gl_FragColor=vec4(gl_FragColor.rgb*a,a); }`); // deeper down, the tunnel takes over
    if (edge) s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>\n${RIBS}`).replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb=max(vec3(0.),mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,1.14));
      if(uTear>.5&&uPeel>.0){ float e=smoothstep(.007,.003,abs(vGrid.y-tearLine(vGrid.x))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.88,.92),e*step(vGrid.x,uPeel*1.35)); }`);
  };
  mat.customProgramCacheKey = () => `bag${edge}${inner}`;
  return mat;
}

export const packTex = {};
export async function loadPacks(flavors, onOne) {
  const L = new THREE.TextureLoader();
  const logo = await new THREE.ImageLoader().loadAsync(`${import.meta.env.BASE_URL}logo.webp`);
  packTex.logo = new THREE.Texture(logo); packTex.logo.colorSpace = THREE.SRGBColorSpace; packTex.logo.anisotropy = 8; packTex.logo.needsUpdate = true;
  await Promise.all(flavors.map(async (f) => {
    const t = await L.loadAsync(`${import.meta.env.BASE_URL}packs/${f.id}.webp`);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 12;
    packTex[f.id] = { front: t, back: backTex(f, logo) }; onOne?.();
  }));
}

function backTex(f, logo) {
  return canvasTex(720, 1008, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, f.main); gr.addColorStop(.62, f.main); gr.addColorStop(1, f.deep); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * .3); g.globalAlpha = .13; g.fillStyle = '#fff';
    for (let i = 0; i < 22; i++) { g.rotate(Math.PI / 11); g.beginPath(); g.moveTo(0, 0); g.lineTo(-60, -900); g.lineTo(60, -900); g.fill(); }
    g.restore();
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, w, h * .05); g.fillRect(0, h * .95, w, h * .05);
    g.drawImage(logo, w / 2 - 190, 92, 380, 380 * logo.height / logo.width);
    g.textAlign = 'center'; g.direction = 'rtl'; g.fillStyle = f.id === 'cheese' ? f.ink : '#fff';
    let s = 118; do { g.font = `${s}px Lalezar`; s -= 4; } while (g.measureText(f.ar).width > w * .82);
    g.fillText(f.ar, w / 2, 585);
    g.font = '38px Lalezar'; g.fillText('مع ريفكوس تحلى القعدوس', w / 2, 655);
    g.save(); g.translate(0, 712); drawFrieze(g, w, 170, [f.deep, '#000', '#f7e33a', f.main], 72); g.restore();
    g.font = '32px Lalezar'; g.fillStyle = '#fff'; g.fillText('100% جزائري', w / 2, 930);
  });
}

const film = (id, side, lib) => new THREE.MeshPhysicalMaterial({ map: packTex[id][side], roughness: .42, metalness: .05, normalMap: lib.film, normalScale: new THREE.Vector2(.55, .55), clearcoat: .75, clearcoatRoughness: .2, clearcoatNormalMap: lib.film, clearcoatNormalScale: new THREE.Vector2(.5, .5), envMapIntensity: .95 });
const knobs = (wind = 0) => ({ uOpen: { value: 0 }, uPeel: { value: 0 }, uTear: { value: 0 }, uPart: { value: 0 }, uTime: { value: 0 }, uWind: { value: wind }, uGust: { value: 0 }, uHeat: { value: 0 }, uVoid: { value: 0 } });
const shade = (u) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), u, { edge: false });

// A whole pile of one flavour in a single draw
export function makePile(id, n, lib) { const u = knobs(), m = new THREE.InstancedMesh(shared.lo, ['front', 'back'].map((s) => patch(film(id, s, lib), u)), n); m.customDepthMaterial = shade(u); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }

export function makeBag(id, { lib, hi = false, inside = false, wind = 0 } = {}) {
  const u = knobs(wind), mk = (side, uu) => patch(film(id, side, lib), uu), dep = shade;
  const geo = hi ? shared.hi : shared.lo, grp = new THREE.Group();
  const body = new THREE.Mesh(geo, [mk('front', u), mk('back', u)]);
  body.castShadow = true; body.receiveShadow = true; body.customDepthMaterial = dep(u); grp.add(body);
  let strip = null;
  if (inside) {
    const us = { ...u, uPart: { value: 1 } };
    strip = new THREE.Group();
    const sm = new THREE.Mesh(geo, [mk('front', us), mk('back', us)]); sm.customDepthMaterial = dep(us); sm.castShadow = true;
    const lin = (t) => { const c = t.clone(); c.repeat.set(2, 1); c.needsUpdate = true; return c; }, lm = lin(lib.lining.map), ln = lin(lib.lining.nrm);
    const inner = (uu) => patch(new THREE.MeshStandardMaterial({ map: lm, metalness: .72, roughness: .43, normalMap: ln, normalScale: new THREE.Vector2(.7, .7), side: THREE.BackSide, emissive: '#c9a98c', emissiveIntensity: .2, emissiveMap: lm }), uu, { edge: false, inner: true });
    grp.add(new THREE.Mesh(geo, inner(u))); strip.add(sm, new THREE.Mesh(geo, inner(us))); grp.add(strip); strip.visible = false;
  }
  return { group: grp, body, strip, u, mats: body.material };
}
