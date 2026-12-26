// The chip that travels with the visitor: one mesh, four shapes.
// Every shape is a closed loop swept around an axis (a disc is a ring whose hole has shut,
// a cone is a disc whose centre was pulled out), so they share a grid and morph cleanly.
import * as THREE from 'three';
import { fbm } from './chips.js';
import { clamp, lerp, damp, rng } from '../util.js';

// Random values in a small repeating volume: one lookup replaces eight hashes per noise call
const noise = (() => { const r = rng(77), t = new THREE.Data3DTexture(Uint8Array.from({ length: 32768 }, () => r() * 256), 32, 32, 32); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
const NU = 232, NV = 104, TAU = Math.PI * 2;
export const SHAPES = ['potato', 'ring', 'cone', 'leaf'];

function surface(k, u, v) { // -> x, y, z, tone (browning), hole (>0 is cut out)
  const a = u * TAU, c = Math.cos(a), s = Math.sin(a), side = v <= .5 ? 1 : -1, r = Math.abs(Math.cos(Math.PI * v));
  if (k === 'ring') { const f = v * TAU, R = .425 + .012 * Math.sin(a * 3 + 1), t = .15 * (1 + .08 * Math.sin(a * 2 + .5)), q = R + t * Math.cos(f); return [c * q, s * q, t * Math.sin(f) * .95, .28 + .3 * Math.cos(f), -1]; }
  if (k === 'potato') {
    const R = .6 * (1 + .05 * Math.sin(a * 2 + .6) + .03 * Math.sin(a * 3) + .016 * Math.sin(a * 7) + .01 * Math.sin(a * 13 + 1)), x = c * r * R * 1.14, y = s * r * R * .92, t = .021 * Math.sqrt(Math.max(0, 1 - r ** 6)), curl = r ** 5 * (.07 * Math.sin(a * 3 + .8) + .05 * Math.sin(a * 5 + 2));
    const bl = [[.2, .12, .13], [-.25, -.05, .1], [.02, -.26, .11], [-.12, .25, .09], [.36, -.12, .08], [-.42, .16, .07]].reduce((m, [bx, by, br]) => { const q = Math.hypot(x - bx, y - by) / br; return q < 1 ? m + (1 - q * q) ** 2 * br * .34 : m; }, 0);
    return [x, y, side * t + x * x * .5 - y * y * .4 + curl + bl + .02 * Math.sin(x * 11 + y * 5) + .014 * Math.sin(y * 15 - x * 4) - .05, clamp((r - .8) / .2) * 1.05 + bl * 5.5, -1];
  }
  if (k === 'cone') { const t = .02 * (1 - r ** 10 * .6), q = Math.max(0, r * .43 + side * t * (r > .05 ? 1 : r * 20)) + Math.sin(r * 52) * .009 * r; return [c * q, s * q * .95, (1 - r) * 1.3 - .56 - (side < 0 ? .05 * (1 - r) : 0), clamp((r - .8) * 3) * .5 + (side < 0 ? .35 : 0), -1]; }
  // leaf: pointed oval with a diagonal lattice, strands rounded towards every hole
  const L = .8, W = .4, x = L * c * r, y = W * s * Math.abs(s) * r + W * .06 * s * r, C = .235, p = (x * .82 + y * 1.25) / C, q = (x * .82 - y * 1.25) / C;
  const d = (n) => Math.abs(n - Math.round(n)) * C * .72, strand = .036, rim = (1 - r) * W * (.35 + .65 * Math.abs(s)) - .045, hole = Math.min(Math.min(d(p), d(q)) - strand, rim);
  const e = clamp(-hole / strand), t = .046 * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) * Math.sqrt(Math.max(.0, 1 - r ** 14));
  return [x, y, side * t + x * x * .34 - y * y * .5 + .02 * Math.sin(x * 6), clamp((r - .8) * 4) * .6 + (1 - e) * .35, hole];
}

function bake() {
  const n = NU * NV, out = {}, idx = [], at = (i, j) => ((j + NV) % NV) * NU + ((i + NU) % NU);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); idx.push(a, b, c, a, c, d); }
  const tone = new Float32Array(n * 4), hole = new Float32Array(n), bump = { potato: .034, ring: .055, cone: .026, leaf: .012 };
  SHAPES.forEach((k, si) => {
    const p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx);
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const o = at(i, j), q = surface(k, i / NU, j / NV); p.set(q.slice(0, 3), o * 3); tone[o * 4 + si] = q[3]; if (k === 'leaf') hole[o] = q[4]; }
    const pole = () => { if (k === 'ring') return; const N = g.attributes.normal; let x = 0, y = 0, z = 0; for (let i = 0; i < NU; i++) { const o = at(i, NV / 2); x += N.getX(o); y += N.getY(o); z += N.getZ(o); } const m = Math.hypot(x, y, z) || 1; for (let i = 0; i < NU; i++) N.setXYZ(at(i, NV / 2), x / m, y / m, z / m); };
    g.computeVertexNormals(); pole(); const N = g.attributes.normal, f = k === 'ring' ? 4.4 : 5.2;
    for (let o = 0; o < n; o++) { const x = p[o * 3], y = p[o * 3 + 1], z = p[o * 3 + 2], b = (fbm(x * f + 9, y * f + 4, z * f + 2) - .5) * bump[k]; p[o * 3] += N.getX(o) * b; p[o * 3 + 1] += N.getY(o) * b; p[o * 3 + 2] += N.getZ(o) * b; }
    g.computeVertexNormals(); pole(); out[k] = [p, g.attributes.normal.array];
  });
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(out.potato[0], 3)); g.setAttribute('normal', new THREE.BufferAttribute(out.potato[1], 3));
  ['ring', 'cone', 'leaf'].forEach((k, i) => { g.setAttribute(`aP${i + 1}`, new THREE.BufferAttribute(out[k][0], 3)); g.setAttribute(`aN${i + 1}`, new THREE.BufferAttribute(out[k][1], 3)); });
  g.setAttribute('aTone', new THREE.BufferAttribute(tone, 4)); g.setAttribute('aHole', new THREE.BufferAttribute(hole, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.4);
  return g;
}

const VHEAD = `attribute vec3 aP1,aP2,aP3,aN1,aN2,aN3; attribute vec4 aTone; attribute float aHole; uniform vec4 uW; uniform float uTw,uInf; varying float vTone,vHole; varying vec3 vO;
  mat2 twr(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }`;
const VPOS = `vec3 mp=position*uW.x+aP1*uW.y+aP2*uW.z+aP3*uW.w; float tr=length(mp.xy); mat2 tw=twr(uTw*(1.-tr)*2.2); mp.xy=tw*mp.xy; mp*=1.+uTw*.12*sin(tr*14.);`;
function patch(mat, u, { depth = false, hull = false } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VHEAD}`)
      .replace('#include <beginnormal_vertex>', `vec3 mn=normalize(normal*uW.x+aN1*uW.y+aN2*uW.z+aN3*uW.w+1e-5); mn.xy=twr(uTw*(1.-length((position*uW.x+aP1*uW.y+aP2*uW.z+aP3*uW.w).xy))*2.2)*mn.xy; vec3 objectNormal=mn; vTone=dot(aTone,uW); vHole=aHole;`)
      .replace('#include <begin_vertex>', `${VPOS} vO=mp; ${hull ? 'vHole=aHole; vTone=0.; { vec3 hn=normalize(normal*uW.x+aN1*uW.y+aN2*uW.z+aN3*uW.w+1e-5); mp+=hn*uInf; }' : ''} ${depth ? 'vHole=aHole; vTone=0.;' : ''} vec3 transformed=mp;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vTone,vHole; varying vec3 vO; uniform vec4 uW; uniform vec3 uBase,uEdge,uPow,uSpice; uniform float uPowK,uToon,uHot,uTimeC,uSpK;
      uniform highp sampler3D tN; float cn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture(tN,(i+f+.5)/32.).r; }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if(vHole>mix(.13,0.,smoothstep(.35,1.,uW.w))) discard;`);
    if (depth || hull) return;
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      float n1=cn(vO*7.+3.), n2=cn(vO*21.), n3=cn(vO*52.); vec3 cc=mix(uBase,uEdge,clamp(vTone*.8+(n1-.45)*.75,0.,1.)); cc=mix(cc,uEdge*.72,smoothstep(.66,.8,n1*.55+n2*.45)*.55);
      cc=mix(cc,uPow,uPowK*smoothstep(.36,.72,n1*.45+n2*.35+n3*.2)); float sp=smoothstep(.8,.86,cn(vO*61.+7.))*smoothstep(.45,.7,cn(vO*9.+2.)); cc=mix(cc,uSpice,sp*uSpK); diffuseColor.rgb=cc;`)
      .replace('#include <normal_fragment_maps>', `{ float b=cn(vO*30.)*.6+cn(vO*70.)*.4; vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); vec3 r1=cross(dpy,normal),r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dFdx(b)*r1+dFdy(b)*r2); normal=normalize(abs(dt)*normal-.017*gr*(1.-uToon)); }`)
      .replace('#include <opaque_fragment>', `
      if(uToon>0.){ float l=dot(outgoingLight,vec3(.33))/max(.02,dot(diffuseColor.rgb,vec3(.33))); float bd=l<.42?.42:(l<.95?.82:1.15); vec3 fl=mix(uBase,uEdge,step(.55,clamp(vTone*.9+(n1-.5)*.6,0.,1.))); fl=mix(fl,uPow,step(.62,n1*.6+n2*.4)*.6); outgoingLight=mix(outgoingLight,fl*bd,uToon); }
      if(uHot>0.){ float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.6); float fl=.6+.4*sin(uTimeC*7.+vO.x*9.+n1*8.); outgoingLight+=vec3(1.9,.34,.03)*uHot*(fr*1.1+smoothstep(.5,.95,vTone+n1*.4)*.7)*fl; }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `chip${+depth}${+hull}`; return mat;
}

const PAL = { // base, browned edge, seasoning, specks, how much of each
  cheese: ['#fbd876', '#e39a2c', '#ff9c1c', '#d8601a', .34, .7], chicken: ['#f6d68a', '#cb8b36', '#dfa548', '#356f28', .25, 1], ketchup: ['#f8cb6e', '#d97a2a', '#e2321a', '#a01409', .5, .8], pizza: ['#f9c863', '#dc8a2c', '#e8571f', '#2f7a2a', .3, 1],
  poulet: ['#eab450', '#a5581a', '#8e4012', '#321606', .34, .9], kornix: ['#f59a34', '#d2560f', '#e23c12', '#8a1407', .42, .8], mhajeb: ['#f3aa42', '#c95c17', '#dc3a18', '#6d0f06', .4, 1], harissa: ['#ffa03c', '#cf3a0e', '#e0300e', '#4a0602', .4, 1],
};
const base = (dir) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...dir).normalize());
const POSE = { potato: base([.4, .5, 1]), ring: base([-.45, .3, 1]), cone: base([.42, -.86, -.5]), leaf: base([.2, .34, 1]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), .5)) };

export class HeroChip {
  constructor(app) {
    this.app = app; const p = PAL.mhajeb, col = (h) => ({ value: new THREE.Color(h) });
    this.u = { uW: { value: new THREE.Vector4(0, 0, 1, 0) }, uTw: { value: 0 }, uInf: { value: .022 }, uBase: col(p[0]), uEdge: col(p[1]), uPow: col(p[2]), uSpice: col(p[3]), uPowK: { value: p[4] }, uSpK: { value: p[5] }, uToon: { value: 0 }, uHot: { value: 0 }, uTimeC: { value: 0 }, tN: { value: noise } };
    this.pal = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.map((c) => (typeof c === 'string' ? new THREE.Color(c) : c))]));
    const geo = bake(), mat = patch(new THREE.MeshPhysicalMaterial({ roughness: .58, side: THREE.DoubleSide, clearcoat: .22, clearcoatRoughness: .5, envMapIntensity: .8 }), this.u);
    this.group = new THREE.Group(); this.mesh = new THREE.Mesh(geo, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), this.u, { depth: true });
    this.hull = new THREE.Mesh(geo, patch(new THREE.MeshBasicMaterial({ color: '#0a1036', side: THREE.BackSide, fog: false }), this.u, { hull: true })); this.hull.frustumCulled = false; this.hull.visible = false; this.group.add(this.mesh, this.hull); this.group.visible = false;
    // Voxel double of the cone for the Kornix world
    const cells = [], S = .062, r = rng(3); for (let z = -.58; z < .8; z += S) for (let y = -.5; y < .5; y += S) for (let x = -.5; x < .5; x += S) { const k = 1 - (z + .56) / 1.3; if (k > -.02 && k < 1.04 && Math.abs(Math.hypot(x, y) - .43 * k) < S * .56) cells.push([x, y, z, r()]); }
    this.vox = new THREE.InstancedMesh(new THREE.BoxGeometry(S * .97, S * .97, S * .97), new THREE.MeshStandardMaterial({ roughness: .55, envMapIntensity: .5 }), cells.length); this.vox.castShadow = true; this.vox.frustumCulled = false; const c = new THREE.Color(), A = new THREE.Color('#ffa63a'), B = new THREE.Color('#e2570f'); cells.forEach((q, i) => this.vox.setColorAt(i, c.copy(A).lerp(B, q[3] * .8 + (Math.round(q[2] / S) % 2 ? .2 : 0)))); this.cells = cells; this.vox.visible = false; this.group.add(this.vox); this.vk = -1;
    // Crumbs shed when it speeds up or changes shape
    this.crumbs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .8, flatShading: true }), 90); this.crumbs.frustumCulled = false; this.cr = Array.from({ length: 90 }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, a: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize() })); this.ci = 0;
    this.s = { x: 0, y: 0, d: 5, h: .4 }; this.v = { x: 0, y: 0, d: 0, h: 0 }; this.spin = 0; this.w = [0, 0, 1, 0]; this.shape = 'cone'; this.q = POSE.cone.clone(); this.tilt = 0; this.tm = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.e = new THREE.Euler(); this.sc = new THREE.Vector3(); this.flavor = 'mhajeb'; this.mixK = 0; this.pop = 0;
  }
  // goal: x, y in screen units (-1..1), d distance, h share of the viewport height; a/b/k shapes; fa/fb flavours
  update(goal, dt, t) {
    const { app, u, s, v } = this, eng = app.eng, cam = eng.camera; if (!goal) { this.group.visible = this.crumbs.visible = false; this.fresh = true; return; }
    this.group.visible = this.crumbs.visible = true; if (this.fresh) { this.fresh = false; for (const k in s) { s[k] = goal[k]; v[k] = 0; } }
    const K = goal.stiff ?? 70, D = 2 * Math.sqrt(K) * .78, n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) for (const k in s) { v[k] += ((goal[k] - s[k]) * K - v[k] * D) * h; s[k] += v[k] * h; }
    // shape weights
    const ia = SHAPES.indexOf(goal.a), ib = SHAPES.indexOf(goal.b ?? goal.a), k = goal.k ?? 0, ease = k * k * (3 - 2 * k), W = [0, 0, 0, 0]; W[ia] += 1 - ease; W[ib] += ease; u.uW.value.set(...W); const mid = ia === ib ? 0 : Math.sin(Math.PI * ease); u.uTw.value = mid * 1.1; if (ia !== ib && (this.mixK - .5) * (ease - .5) < 0) { this.shed(26, 2.6); app.sfx.crunch(.45); } this.mixK = ease;
    const A = this.pal[goal.fa || 'mhajeb'], B = this.pal[goal.fb || goal.fa || 'mhajeb']; u.uBase.value.copy(A[0]).lerp(B[0], ease); u.uEdge.value.copy(A[1]).lerp(B[1], ease); u.uPow.value.copy(A[2]).lerp(B[2], ease); u.uSpice.value.copy(A[3]).lerp(B[3], ease); u.uPowK.value = lerp(A[4], B[4], ease); u.uSpK.value = lerp(A[5], B[5], ease); u.uTimeC.value = t;
    // camera space -> world
    const T = Math.tan(cam.fov * Math.PI / 360) * s.d, size = s.h * 2 * T / 1.15; cam.updateMatrixWorld(); this.group.position.set(s.x * T * eng.aspect, s.y * T, -s.d).applyMatrix4(cam.matrixWorld); this.group.scale.setScalar(size);
    this.spin += dt * (.32 + Math.abs(app.vel) * .05) * (goal.spin ?? 1) + app.vel * dt * .05; this.tilt = damp(this.tilt, clamp(app.vel * .02, -.7, .7), 5, dt);
    this.qa.copy(POSE[SHAPES[ia]]).slerp(POSE[SHAPES[ib]], ease); if (goal.pose) this.qa.slerp(goal.pose, goal.poseK ?? 1); this.q.slerp(this.qa, 1 - Math.exp(-9 * dt));
    this.qb.setFromEuler(this.e.set(-this.tilt + v.y * -.25 + app.mouse.y * -.25 + Math.sin(t * .9) * .1, v.x * .35 + app.mouse.x * .4 + Math.sin(t * .7) * .14 + mid * 1.4, v.x * -.22)); this.group.quaternion.copy(cam.quaternion).multiply(this.qb).multiply(this.q).multiply(this.qa.setFromAxisAngle(this.a.set(0, 0, 1), this.spin + (goal.roll || 0)));
    if (Math.abs(app.vel) > 9 && Math.random() < dt * 26) this.shed(1, 1.1); this.fly(dt);
    const vx = goal.vox ?? 0; this.mesh.visible = vx < .5; this.vox.visible = vx > .01; if (vx !== this.vk && this.vox.visible) { this.vk = vx; this.cells.forEach((c, i) => { const m = clamp(vx * 1.9 - c[3] * .9), o = 1 - m, f = 1 + o * o * 2.6; this.a.set(c[0] * f, c[1] * f, c[2] * f); this.vox.setMatrixAt(i, this.tm.compose(this.a, this.qa.setFromAxisAngle(this.cr[i % 90].a, o * 5), this.sc.setScalar(Math.max(.0001, m)))); }); this.vox.instanceMatrix.needsUpdate = true; }
  }
  style(toon, hot) { this.u.uToon.value = toon; this.u.uHot.value = hot; this.hull.visible = toon > .5 && this.mesh.visible; }
  shed(n, k = 1) { const S = this.group.scale.x; for (let i = 0; i < n; i++) { const c = this.cr[this.ci = (this.ci + 1) % 90]; c.l = .7 + Math.random() * .7; c.s = S * (.012 + Math.random() * .03); c.v.set(Math.random() - .5, Math.random() - .35, Math.random() - .5).multiplyScalar(S * 2.2 * k); c.p.copy(this.group.position).addScaledVector(c.v, .12); } }
  fly(dt) { this.crumbs.material.color.copy(this.u.uEdge.value); this.cr.forEach((c, i) => { if (c.l > 0) { c.l -= dt; c.v.y -= 3.4 * dt * this.group.scale.x; c.v.multiplyScalar(Math.exp(-1.4 * dt)); c.p.addScaledVector(c.v, dt); } this.crumbs.setMatrixAt(i, this.tm.compose(c.p, this.qb.setFromAxisAngle(c.a, c.l * 9), this.sc.setScalar(c.l > 0 ? c.s * Math.min(1, c.l * 3) : 1e-5))); }); this.crumbs.instanceMatrix.needsUpdate = true; }
}
