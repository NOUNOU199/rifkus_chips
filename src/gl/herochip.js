// The chip that travels with the visitor: one mesh, eight shapes (one per flavour).
// Every shape is a closed loop swept around an axis (a disc is a ring whose hole has shut,
// a cone is a disc whose centre was pulled out), so they share one grid. The shapes live in a
// texture; the vertex shader melts one into soft dough and lets it set again as the next one,
// starting from the underside, the way the chip falls.
import * as THREE from 'three';
import { fbm } from './chips.js';
import { FACE } from './kit.js';
import { clamp, damp, lerp, rng, smooth } from '../util.js';

// Random values in a small repeating volume: one lookup replaces eight hashes per noise call
const noise = (() => { const r = rng(77), t = new THREE.Data3DTexture(Uint8Array.from({ length: 32768 }, () => r() * 256), 32, 32, 32); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
const NU = 232, NV = 104, TAU = Math.PI * 2;

// Three potato chips from the same batch: no two curl alike
const SPUD = {
  potato: { w: 1.14, h: .92, ph: 0, sx: .5, sy: -.4, curl: 1, bl: [[.2, .12, .13], [-.25, -.05, .1], [.02, -.26, .11], [-.12, .25, .09], [.36, -.12, .08], [-.42, .16, .07]] },
  oval: { w: .92, h: 1.16, ph: 1.9, sx: -.3, sy: .52, curl: .7, bl: [[-.18, .2, .12], [.2, -.1, .14], [-.05, -.34, .09], [.12, .36, .08]] },
  curly: { w: 1.08, h: 1, ph: 4.1, sx: .74, sy: .16, curl: 1.7, bl: [[.1, .3, .1], [-.3, .1, .13], [.28, -.2, .1], [-.08, -.2, .08], [.02, .02, .09]] },
};
function surface(k, u, v) { // -> x, y, z, tone (browning), hole (>0 is cut out)
  const a = u * TAU, c = Math.cos(a), s = Math.sin(a), side = v <= .5 ? 1 : -1, r = Math.abs(Math.cos(Math.PI * v));
  if (k === 'ring' || k === 'hoop') { const o = k === 'hoop', f = v * TAU, R = (o ? .44 : .425) + .014 * Math.sin(a * (o ? 2 : 3) + 1), t = (o ? .132 : .15) * (1 + .08 * Math.sin(a * 2 + .5 + (o ? 2 : 0))), q = R + t * Math.cos(f); return [c * q * (o ? 1.08 : 1), s * q * (o ? .94 : 1), t * Math.sin(f) * .95 + (o ? .05 * Math.cos(a * 2) : 0), .28 + .3 * Math.cos(f), -.1]; }
  if (SPUD[k]) {
    const o = SPUD[k], b = a + o.ph, R = .6 * (1 + .05 * Math.sin(b * 2 + .6) + .03 * Math.sin(b * 3) + .016 * Math.sin(a * 7 + o.ph) + .01 * Math.sin(a * 13 + 1)), x = c * r * R * o.w, y = s * r * R * o.h, t = .021 * Math.sqrt(Math.max(0, 1 - r ** 6)), curl = r ** 5 * o.curl * (.07 * Math.sin(b * 3 + .8) + .05 * Math.sin(b * 5 + 2));
    const bl = o.bl.reduce((m, [bx, by, br]) => { const q = Math.hypot(x - bx, y - by) / br; return q < 1 ? m + (1 - q * q) ** 2 * br * .34 : m; }, 0);
    return [x, y, side * t + x * x * o.sx + y * y * o.sy + curl + bl + .02 * Math.sin(x * 11 + y * 5 + o.ph) + .014 * Math.sin(y * 15 - x * 4) - .05, clamp((r - .8) / .2) * 1.05 + bl * 5.5, -.1];
  }
  if (k === 'cone' || k === 'corn') { // plain rolled cone, and the knobbly corn one from the Mhajeb pack
    const t = .02 * (1 - r ** 10 * .6), n = k === 'corn', kn = n ? Math.sqrt(Math.abs(Math.sin(a * 9 + Math.floor(r * 9.55) * 1.57) * Math.sin(r * 30))) * .03 * Math.min(1, r * 3) : 0, q = Math.max(0, r * .43 + side * t * (r > .05 ? 1 : r * 20)) + (n ? kn * (side > 0 ? 1 : .2) - .008 : Math.sin(r * 52) * .009 * r);
    return [c * q, s * q * .95, (1 - r) * 1.3 - .56 - (side < 0 ? .05 * (1 - r) : 0), clamp((r - .8) * 3) * .5 + (side < 0 ? .35 : 0) + (n && side > 0 ? .45 - kn * 18 : 0), -.1];
  }
  // leaf: pointed oval with a diagonal lattice, strands rounded towards every hole
  const L = .8, W = .4, x = L * c * r, y = W * s * Math.abs(s) * r + W * .06 * s * r, C = .235, p = (x * .82 + y * 1.25) / C, q = (x * .82 - y * 1.25) / C;
  const d = (n) => Math.abs(n - Math.round(n)) * C * .72, strand = .036, rim = (1 - r) * W * (.35 + .65 * Math.abs(s)) - .045, hole = Math.min(Math.min(d(p), d(q)) - strand, rim);
  const e = clamp(-hole / strand), t = .046 * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) * Math.sqrt(Math.max(.0, 1 - r ** 14));
  return [x, y, side * t + x * x * .34 - y * y * .5 + .02 * Math.sin(x * 6), clamp((r - .8) * 4) * .6 + (1 - e) * .35, hole];
}
const BUMP = { potato: .034, oval: .034, curly: .034, ring: .055, hoop: .05, cone: .026, corn: .014, leaf: .012 };
export const SHAPES = Object.keys(BUMP);
const EN = 56, EDGE = SHAPES.map((k) => Array.from({ length: EN }, (_, i) => surface(k, i / EN, 0).slice(0, 3))); // the outer edge of every shape

function bake() { // two layers per shape: position + tone, normal + hole
  const n = NU * NV, idx = [], at = (i, j) => ((j + NV) % NV) * NU + ((i + NU) % NU), grid = new Float32Array(n * 3), data = new Float32Array(n * 8 * SHAPES.length);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); idx.push(a, b, c, a, c, d); grid.set([i, j, 0], a * 3); }
  SHAPES.forEach((k, si) => {
    const p = new Float32Array(n * 3), w = new Float32Array(n * 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx);
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const o = at(i, j), q = surface(k, i / NU, j / NV); p.set(q.slice(0, 3), o * 3); w[o * 2] = q[3]; w[o * 2 + 1] = q[4]; }
    const pole = () => { if (k === 'ring' || k === 'hoop') return; const N = g.attributes.normal; let x = 0, y = 0, z = 0; for (let i = 0; i < NU; i++) { const o = at(i, NV / 2); x += N.getX(o); y += N.getY(o); z += N.getZ(o); } const m = Math.hypot(x, y, z) || 1; for (let i = 0; i < NU; i++) N.setXYZ(at(i, NV / 2), x / m, y / m, z / m); };
    g.computeVertexNormals(); pole(); let N = g.attributes.normal; const f = k === 'ring' ? 4.4 : 5.2, sd = si * 3.7;
    for (let o = 0; o < n; o++) { const x = p[o * 3], y = p[o * 3 + 1], z = p[o * 3 + 2], b = (fbm(x * f + 9 + sd, y * f + 4, z * f + 2) - .5) * BUMP[k]; p[o * 3] += N.getX(o) * b; p[o * 3 + 1] += N.getY(o) * b; p[o * 3 + 2] += N.getZ(o) * b; }
    g.computeVertexNormals(); pole(); N = g.attributes.normal; const A = si * 2 * n * 4, B = A + n * 4;
    for (let o = 0; o < n; o++) { data.set([p[o * 3], p[o * 3 + 1], p[o * 3 + 2], w[o * 2]], A + o * 4); data.set([N.getX(o), N.getY(o), N.getZ(o), w[o * 2 + 1]], B + o * 4); }
  });
  const tex = new THREE.DataArrayTexture(data, NU, NV, SHAPES.length * 2); tex.format = THREE.RGBAFormat; tex.type = THREE.FloatType; tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(grid, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.4);
  return { g, tex };
}

// uM: shape before, shape after, progress. Progress climbs the chip from its underside (uUp is "up" on screen)
const MORPH = `uniform highp sampler2DArray tS; uniform vec3 uM; uniform float uMelt,uStr,uTm;
  vec4 sh(ivec2 g,float s,int n){ return texelFetch(tS,ivec3((g.x+${NU})%${NU},(g.y+${NV})%${NV},int(s+.5)*2+n),0); }
  vec3 dough(ivec2 g){ float a=float(g.x)/${NU}.*6.2831853,f=float((g.y+${NV})%${NV})/${NV}.,r=abs(cos(3.14159265*f)); vec3 n=vec3(cos(a)*r,sin(a)*r,(f<=.5?1.:-1.)*sqrt(max(0.,1.-r*r))); return n*vec3(.5,.47,.34)*(1.+.045*sin(n.x*5.+uTm*2.)+.045*sin(n.y*6.-uTm*1.6+n.z*3.)); }
  vec3 cp(ivec2 g,out float e,out float m){ vec3 A=sh(g,uM.x,0).xyz,p=A; e=m=0.;
    if(uM.z>0.){ vec3 B=sh(g,uM.y,0).xyz; e=clamp(uM.z*2.-clamp(dot(mix(A,B,.5),uUp)*.8+.5,0.,1.),0.,1.); e=e*e*e*(e*(e*6.-15.)+10.); m=4.*e*(1.-e); m=m*m*(3.-2.*m); p=mix(mix(A,B,e),dough(g),m*uMelt); }
    float s=uStr*(.3+.7*m); return p*(1.-.42*s)+uUp*dot(p,uUp)*1.42*s; }`;
// Melted cheese on the chip. uGo: how far it has crept over the edges, how high it has drawn back up. uVw: "towards the camera"
const COAT = `uniform vec2 uGo; uniform vec3 uUp,uVw;
  float coat(vec3 p,float w){ if(uGo.x<=0.) return 0.; float y=dot(p,uUp),x=dot(p,cross(uUp,uVw)),r=length(vec2(x,y))/.56,wv=.5*sin(x*11.+y*4.)+.3*sin(y*17.-x*6.+1.)+.2*sin(x*27.+2.);
    float on=uGo.x*1.5-.12-(1.-r)-wv*.13, dr=pow(.5+.5*sin(x*15.+1.2*sin(x*4.+.6)),3.)*(.1+.13*fract(sin(floor((x*15.+1.2*sin(x*4.+.6)+1.5708)/6.28318)*91.7)*43.7)), up=y-uGo.y+dr+.03*sin(x*9.);
    return smoothstep(-w,w,on)*smoothstep(-w,w,up); }`;
// Up to three bites, each a scalloped hole that closes again: centre and size in the chip's own space
const BITE = `uniform vec4 uBt[3];
  float bt(vec3 p){ float d=9.; for(int i=0;i<3;i++) if(uBt[i].w>.001){ vec3 q=p-uBt[i].xyz; float a=atan(q.y,q.x); d=min(d,length(q)-uBt[i].w*(.88+.15*abs(sin(a*4.5+float(i)))+.025*sin(a*31.+q.z*40.))); } return d; }`;
const MESHV = `varying float vTone,vHole,vE,vM; varying vec3 vO; uniform float uInf; vec3 cP,cN;
  void chip(){ ivec2 g=ivec2(position.xy+.5); cP=cp(g,vE,vM); vO=cP; vec4 a=sh(g,uM.x,1); cN=a.xyz; vHole=a.w; vTone=sh(g,uM.x,0).w; float e,m;
    if(uM.z>0.){ vec4 b=sh(g,uM.y,1); vTone=mix(vTone,sh(g,uM.y,0).w,vE); vHole=mix(vHole,b.w,vE); cN=normalize(mix(cN,b.xyz,vE)+1e-5); vec3 f=cross(cp(g+ivec2(2,0),e,m)-cP,cp(g+ivec2(0,1),e,m)-cP); float l=length(f); if(l>1e-8) cN=normalize(mix(cN,f/l,smoothstep(0.,.2,vE)*smoothstep(1.,.8,vE))+1e-5); } if(uGo.x>0.) cP+=cN*.026*coat(cP,.05); }`;
const OUT = 'gl_FragColor=vec4(gl_FragColor.rgb*uO.x,uO.y);'; // lets the compositor tell the chip from its surroundings
function patch(mat, u, kind) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COAT}\n${MORPH}\n${MESHV}`);
    s.vertexShader = kind ? s.vertexShader.replace('#include <begin_vertex>', `chip(); vec3 transformed=cP${kind === 'hull' ? '+cN*uInf' : ''};`)
      : s.vertexShader.replace('#include <beginnormal_vertex>', 'chip(); vec3 objectNormal=cN;').replace('#include <begin_vertex>', 'vec3 transformed=cP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vTone,vHole,vE,vM; varying vec3 vO; uniform vec3 uPA[4],uPB[4]; uniform vec4 uAm; uniform float uToon,uHot,uTm; uniform vec2 uO;
      ${BITE}
      ${kind ? '' : COAT}
      uniform highp sampler3D tN; float cn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture(tN,(i+f+.5)/32.).r; }`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vHole>0.) discard; float bd0=bt(vO); if(bd0<BD0) discard;'.replace('BD0', kind === 'hull' ? '-.028' : '0.')) /* the ink reaches a little into the hole, so a bite is outlined as well */;
    if (kind === 'depth') return;
    s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${OUT}`);
    if (kind) return;
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      vec3 uBase=mix(uPA[0],uPB[0],vE),uEdge=mix(uPA[1],uPB[1],vE),uPow=mix(uPA[2],uPB[2],vE); float soft=1.-vM;
      float n1=cn(vO*7.+3.), n2=cn(vO*21.), n3=cn(vO*52.); vec3 cc=mix(uBase,uEdge,clamp(vTone*.8+(n1-.45)*.75,0.,1.)); cc=mix(cc,uEdge*.72,smoothstep(.66,.8,n1*.55+n2*.45)*.55*soft);
      cc=mix(cc,uPow,mix(uAm.x,uAm.z,vE)*smoothstep(.36,.72,n1*.45+n2*.35+n3*.2)); float sp=smoothstep(.8,.86,cn(vO*61.+7.))*smoothstep(.45,.7,cn(vO*9.+2.)); cc=mix(cc,mix(uPA[3],uPB[3],vE),sp*mix(uAm.y,uAm.w,vE)*soft); cc=mix(cc,mix(uBase,uPow,.18),vM*.72); cc=mix(cc,mix(uBase,vec3(1.,.86,.6),.45)*(.8+.4*n3),(gl_FrontFacing?.85:1.)*smoothstep(gl_FrontFacing?.03:.3,0.,bd0)); float gm=coat(vO,.02); diffuseColor.rgb=mix(cc*(1.-.45*coat(vO,.09)*(1.-gm)),vec3(1.,.445,.0116),gm);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(roughnessFactor,.24,vM*.85),.2,gm);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.74,.14,0.)*.16*gm;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat=mix(material.clearcoat,1.,gm); material.clearcoatRoughness=mix(material.clearcoatRoughness,.12,gm);')
      .replace('#include <normal_fragment_maps>', `{ float b=(cn(vO*30.)*.6+cn(vO*70.)*.4)*(1.-gm)+coat(vO,.055)*1.9+gm*cn(vO*5.)*1.6; vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); vec3 r1=cross(dpy,normal),r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dFdx(b)*r1+dFdy(b)*r2); normal=normalize(abs(dt)*normal-.017*gr*(1.-uToon)*(1.-vM*.9)); }`)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>\n if(gm>0.){ ${FACE} }`)
      .replace('#include <opaque_fragment>', `
      if(uToon>0.){ float l=dot(outgoingLight,vec3(.33))/max(.02,dot(diffuseColor.rgb,vec3(.33))); float bd=l<.42?.42:(l<.95?.82:1.15); vec3 fl=mix(uBase,uEdge,step(.55,clamp(vTone*.9+(n1-.5)*.6,0.,1.))); fl=mix(fl,uPow,step(.62,n1*.6+n2*.4)*.6); outgoingLight=mix(outgoingLight,fl*bd,uToon); }
      if(uHot>0.){ float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.6); float fl=.6+.4*sin(uTm*7.+vO.x*9.+n1*8.); outgoingLight+=vec3(1.9,.34,.03)*uHot*(fr*1.1+smoothstep(.5,.95,vTone+n1*.4)*.7)*fl; }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `chip-${kind || 'main'}`; return mat;
}
// The same moving surface, sampled by little cubes that click onto a grid
const CELL = .062;
function patchVox(mat, u, depth) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COAT}\n${MORPH}\nattribute vec2 aV; uniform float uV;\n${BITE}\n varying float vH; float hc(vec3 p){ return fract(sin(dot(p,vec3(12.7,31.1,74.7)))*4375.85); }`)
      .replace('#include <begin_vertex>', `float e,m; vec3 q=cp(ivec2(aV+.5),e,m),c=floor(q/${CELL}+.5); vH=hc(c); q=mix(c*${CELL},q,m); float k=clamp(uV*2.-vH,0.,1.)*step(0.,bt(q)); vec3 transformed=position*k*k*(3.-2.*k)+q;`);
    if (depth) return; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform vec2 uO;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(1.,.37,.045),vec3(.76,.1,.006),vH);').replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${OUT}`);
  };
  mat.customProgramCacheKey = () => `chipvox${+!!depth}`; return mat;
}

const PAL = { // base, browned edge, seasoning, specks, how much of each
  cheese: ['#fbd876', '#e39a2c', '#ff9c1c', '#d8601a', .34, .7], chicken: ['#f6d68a', '#cb8b36', '#dfa548', '#356f28', .25, 1], ketchup: ['#f8cb6e', '#d97a2a', '#e2321a', '#a01409', .5, .8], pizza: ['#f9c863', '#dc8a2c', '#e8571f', '#2f7a2a', .3, 1],
  poulet: ['#eab450', '#a5581a', '#8e4012', '#321606', .34, .9], kornix: ['#f59a34', '#d2560f', '#e23c12', '#8a1407', .42, .8], mhajeb: ['#f6b545', '#cf6a1a', '#dc3a18', '#6d0f06', .3, 1], harissa: ['#ffa03c', '#cf3a0e', '#e0300e', '#4a0602', .4, 1],
};
const base = (dir) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...dir).normalize());
const POSE = { potato: base([.4, .5, 1]), oval: base([-.3, .42, 1]), curly: base([.5, .3, 1]), ring: base([-.45, .3, 1]), hoop: base([.4, .38, 1]), cone: base([.42, -.86, -.5]), corn: base([-.4, -.86, -.5]), leaf: base([.2, .34, 1]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), .5)) };
const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

export class HeroChip {
  constructor(app) {
    this.app = app; const { g, tex } = bake(), cols = () => ({ value: [0, 0, 0, 0].map(() => new THREE.Color()) });
    this.pal = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.map((c) => (typeof c === 'string' ? new THREE.Color(c) : c))]));
    this.u = { tS: { value: tex }, tN: { value: noise }, uM: { value: new THREE.Vector3(5, 5, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uVw: { value: new THREE.Vector3(0, 0, 1) }, uGo: { value: new THREE.Vector2(0, -1) }, uMelt: { value: .62 }, uStr: { value: 0 }, uTm: { value: 0 }, uInf: { value: .022 }, uPA: cols(), uPB: cols(), uAm: { value: new THREE.Vector4() }, uToon: { value: 0 }, uHot: { value: 0 }, uO: { value: new THREE.Vector2(1, 1) }, uV: { value: 0 }, uBt: { value: [0, 0, 0].map(() => new THREE.Vector4()) } }; this.pos = tex.image.data; this.bites = [];
    const mat = patch(new THREE.MeshPhysicalMaterial({ roughness: .58, side: THREE.DoubleSide, clearcoat: .22, clearcoatRoughness: .5, envMapIntensity: .8 }), this.u);
    this.group = new THREE.Group(); this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), this.u, 'depth');
    this.hull = new THREE.Mesh(g, patch(new THREE.MeshBasicMaterial({ color: '#0a1036', side: THREE.BackSide, fog: false }), this.u, 'hull')); this.hull.frustumCulled = false; this.hull.visible = false; this.group.add(this.mesh, this.hull); this.group.visible = false;
    const at = []; for (let j = 0; j < NV; j += 2) for (let i = 0; i < NU; i += 3) at.push(i, j); const box = new THREE.BoxGeometry(CELL * .97, CELL * .97, CELL * .97), n = at.length / 2; box.setAttribute('aV', new THREE.InstancedBufferAttribute(Float32Array.from(at), 2));
    this.vox = new THREE.InstancedMesh(box, patchVox(new THREE.MeshStandardMaterial({ roughness: .55, envMapIntensity: .5 }), this.u), n); const id = new THREE.Matrix4(); for (let i = 0; i < n; i++) this.vox.setMatrixAt(i, id); this.vox.customDepthMaterial = patchVox(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), this.u, true); this.vox.castShadow = true; this.vox.frustumCulled = false; this.vox.visible = false; this.group.add(this.vox);
    // A few crumbs come off when it travels fast
    this.crumbs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .8, flatShading: true }), 40); this.crumbs.frustumCulled = false; this.cr = Array.from({ length: 40 }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, a: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize() })); this.ci = 0;
    this.s = { x: 0, y: 0, d: 5, h: .4 }; this.v = { x: 0, y: 0, d: 0, h: 0 }; this.spin = 0; this.q = POSE.corn.clone(); this.rel = new THREE.Quaternion(); this.tilt = 0; this.tm = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.e = new THREE.Euler(); this.sc = new THREE.Vector3();
  }
  // goal: x, y in screen units (-1..1), d distance, h share of the viewport height; a/b/k shapes; fa/fb flavours.
  // zeta: under 1 it swings like something elastic. lock: 1 keeps it exactly on its track. quat/lockQ: the same for its attitude
  update(goal, dt, t) {
    const { app, u, s, v } = this, cam = app.eng.camera; if (!goal) { this.group.visible = this.crumbs.visible = false; this.fresh = true; return; }
    this.group.visible = this.crumbs.visible = true; if (this.fresh) { this.fresh = false; for (const k in s) { s[k] = goal[k]; v[k] = 0; } }
    const K = goal.stiff ?? 90, D = 2 * Math.sqrt(K) * (goal.zeta ?? 1), n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) for (const k in s) { v[k] += ((goal[k] - s[k]) * K - v[k] * D) * h; s[k] += v[k] * h; }
    const lock = goal.lock || 0, g0 = (this.g0 ||= {}); for (const k in s) { if (lock) { s[k] = lerp(s[k], goal[k], lock); v[k] = lerp(v[k], clamp((goal[k] - (g0[k] ?? goal[k])) / Math.max(dt, .001), -9, 9), lock); } g0[k] = goal[k]; }
    for (let i = 0; i < 3; i++) { const b = this.bites[i]; if (!b) { u.uBt.value[i].w = 0; continue; } b.t += dt; u.uBt.value[i].set(b.c.x, b.c.y, b.c.z, b.r * Math.min(1, b.t * 16) * (1 - smooth(clamp((b.t - 1.7) / .9)))); } if (this.bites[0]?.t > 2.6) this.bites.shift();
    u.uMelt.value = damp(u.uMelt.value, goal.melt ?? .62, 8, dt); u.uGo.value.set(goal.goo?.cover ?? 0, goal.goo?.low ?? -1);
    const a = goal.a, b = goal.b ?? a, k = a === b && goal.fa === (goal.fb ?? goal.fa) ? 0 : clamp(goal.k ?? 0), ease = smooth(k); u.uM.value.set(SHAPES.indexOf(a), SHAPES.indexOf(b), k); u.uTm.value = t; const mid = Math.sin(Math.PI * ease);
    const A = this.pal[goal.fa], B = this.pal[goal.fb || goal.fa]; for (let i = 0; i < 4; i++) { u.uPA.value[i].copy(A[i]); u.uPB.value[i].copy(B[i]); } u.uAm.value.set(A[4], A[5], B[4], B[5]); u.uStr.value = damp(u.uStr.value, clamp(Math.abs(v.y) * .1, 0, .3), 7, dt);
    this.spin += dt * (.32 + Math.abs(app.vel) * .03) * (goal.spin ?? 1) + app.vel * dt * .03; this.tilt = damp(this.tilt, clamp(app.vel * .014, -.5, .5), 4, dt);
    this.qa.copy(POSE[a]).slerp(POSE[b], ease); if (goal.pose) this.qa.slerp(goal.pose, goal.poseK ?? 1); this.q.slerp(this.qa, 1 - Math.exp(-9 * dt));
    this.rel.setFromEuler(this.e.set(-this.tilt + v.y * -.12 + app.mouse.y * -.25 + Math.sin(t * .9) * .1, v.x * .3 + app.mouse.x * .4 + Math.sin(t * .7) * .14 + mid * (goal.flip ?? .9), v.x * -.2)).multiply(this.q).multiply(this.qa.setFromAxisAngle(Z, this.spin + (goal.roll || 0)));
    if (goal.lockQ) this.rel.slerp(this.qb.copy(cam.quaternion).invert().multiply(goal.quat), goal.lockQ);
    u.uUp.value.copy(UP).applyQuaternion(this.qb.copy(this.rel).invert()); u.uVw.value.copy(Z).applyQuaternion(this.qb); this.place(cam);
    if (Math.abs(app.vel) > 14 && Math.random() < dt * 14) this.shed(1); this.fly(dt, A[1]); this.setVox(goal.vox ?? 0);
  }
  // Where a line touches the chip (its corners are checked one by one, on the shape it has now)
  pick(ray) {
    const r = (this.pr ||= new THREE.Ray()).copy(ray).applyMatrix4(this.tm.copy(this.group.matrixWorld).invert()), { origin: o, direction: d } = r; d.normalize(); if (r.distanceToPoint(this.a.set(0, 0, 0)) > 1.05) return null;
    const m = this.u.uM.value, n = NU * NV, A = Math.round(m.z < .5 ? m.x : m.y) * 2 * n * 4, P = this.pos; let best = 1e9, bi = -1, miss = .14, mi = -1; for (let i = 0; i < n; i++) { const j = A + i * 4; if (P[j + n * 4 + 3] > 0) continue; const x = P[j] - o.x, y = P[j + 1] - o.y, z = P[j + 2] - o.z, t = x * d.x + y * d.y + z * d.z, q = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)); if (q < .03) { if (t < best) { best = t; bi = j; } } else if (q < miss) { miss = q; mi = j; } }
    const j = bi < 0 ? mi : bi; if (j < 0) return null; return (this.hitp ||= new THREE.Vector3()).set(P[j], P[j + 1], P[j + 2]).applyMatrix4(this.group.matrixWorld);
  }
  // A mouthful out of the nearest edge. The hole closes again by itself
  bite(p) {
    const { app, v } = this, k = Math.round(this.u.uM.value.z < .5 ? this.u.uM.value.x : this.u.uM.value.y), c = p.clone().applyMatrix4(this.tm.copy(this.group.matrixWorld).invert()); let e = null, dist = /cone|corn/.test(SHAPES[k]) ? .34 : 9; for (const q of EDGE[k]) { const d = Math.hypot(q[0] - c.x, q[1] - c.y, q[2] - c.z); if (d < dist) { dist = d; e = q; } } if (e) c.lerp(this.a.set(...e), .85);
    if (this.bites.length > 2) this.bites.shift(); this.bites.push({ c, r: .19 + Math.random() * .035, t: 0 }); const s = app.toCam(p), x = clamp((this.s.x - s.x) * 5, -1, 1), y = clamp((this.s.y - s.y) * 3, -1, 1), S = this.group.scale.x, A = this.u.uPA.value; v.h -= this.s.h * 2.6; v.x += x * .7; v.y += y * .9; this.spin += (x || .5) * .25;
    app.sfx.play('bite', { pan: s.x }); app.sfx.play('crumb', { pan: s.x, at: .09 }); app.fx.burst('crumb', p, 26, { col: [`#${A[0].getHexString()}`, `#${A[1].getHexString()}`, '#ffe9b8'], size: .023 * S, speed: 1.15 * S, up: .75 * S, from: .1 * S, g: 3.4 * S, life: 1 });
  }
  // Same spot on screen for any camera, so two worlds can show it at once. m: size of this world's unit
  place(cam, m = 1) { const { s } = this, d = s.d * m, T = Math.tan(cam.fov * Math.PI / 360) * d; cam.updateMatrixWorld(); this.group.position.set(s.x * T * cam.aspect, s.y * T, -d).applyMatrix4(cam.matrixWorld); this.group.scale.setScalar(s.h * 2 * T / 1.15); this.group.quaternion.copy(cam.quaternion).multiply(this.rel); this.group.updateMatrixWorld(true); }
  // The chip's edge as it is right now, seen from the front: rim(angle) gives a point on it, from the centre, in world units
  trace() {
    const { x: ia, y: ib, z: k } = this.u.uM.value, S = this.group.scale.x, R = (this.edge ||= Array.from({ length: EN }, () => ({ p: new THREE.Vector3(), a: 0 }))); let e = clamp(k * 2 - .5); e = e * e * e * (e * (e * 6 - 15) + 10); let m = 4 * e * (1 - e); m = m * m * (3 - 2 * m) * this.u.uMelt.value;
    R.forEach((r, i) => { const A = EDGE[ia][i], B = EDGE[ib][i], g = i / EN * TAU; r.p.set(lerp(lerp(A[0], B[0], e), Math.cos(g) * .5, m), lerp(lerp(A[1], B[1], e), Math.sin(g) * .47, m), lerp(A[2], B[2], e) * (1 - m)).applyQuaternion(this.group.quaternion).multiplyScalar(S); r.a = Math.atan2(r.p.y, r.p.x); });
  }
  rim(a, out) { let best = 9, hit = this.edge[0]; const wrap = (x) => x - TAU * Math.round(x / TAU); for (let i = 0; i < EN; i++) { const p = this.edge[i], q = this.edge[(i + 1) % EN], d0 = wrap(p.a - a), d1 = wrap(q.a - a); if (d0 * d1 <= 0 && Math.abs(d0 - d1) < 2) return out.copy(p.p).lerp(q.p, d0 === d1 ? 0 : d0 / (d0 - d1)); if (Math.abs(d0) < best) { best = Math.abs(d0); hit = p; } } return out.copy(hit.p); }
  setVox(v) { this.u.uV.value = v; this.mesh.visible = v < .995; this.vox.visible = v > .005; this.hull.visible = this.u.uToon.value > .5 && this.mesh.visible; }
  style(toon, hot) { this.u.uToon.value = toon; this.u.uHot.value = hot; this.hull.visible = toon > .5 && this.mesh.visible; }
  out(k, a) { this.u.uO.value.set(k, a); }
  shed(n) { const S = this.group.scale.x; for (let i = 0; i < n; i++) { const c = this.cr[this.ci = (this.ci + 1) % 40]; c.l = .7 + Math.random() * .7; c.s = S * (.01 + Math.random() * .018); c.v.set(Math.random() - .5, Math.random() - .35, Math.random() - .5).multiplyScalar(S * 1.6); c.p.copy(this.group.position).addScaledVector(c.v, .2); } }
  fly(dt, col) { this.crumbs.material.color.copy(col); this.cr.forEach((c, i) => { if (c.l > 0) { c.l -= dt; c.v.y -= 3 * dt * this.group.scale.x; c.v.multiplyScalar(Math.exp(-1.4 * dt)); c.p.addScaledVector(c.v, dt); } this.crumbs.setMatrixAt(i, this.tm.compose(c.p, this.qb.setFromAxisAngle(c.a, c.l * 9), this.sc.setScalar(c.l > 0 ? c.s * Math.min(1, c.l * 3) : 1e-5))); }); this.crumbs.instanceMatrix.needsUpdate = true; }
}
