import * as THREE from 'three';
import { rng } from '../util.js';

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  quad(a, b, c, d, n, ca, cb) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) this.n.push(...n); for (const k of [ca, ca, cb, ca, cb, cb]) this.c.push(k, k, k); }
  box(x, y, z, w, h, d, s, base = .45) { // y = foot; gradient fakes the occlusion between houses
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h, lo = s * base, hi = s;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], lo, hi);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], lo * .9, hi * .92);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], lo * .9, hi * .92);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], hi * 1.06, hi * 1.06);
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}

export function archShape(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2 * 1.06, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s; }

export function town({ seed = 5, rows = 9, z0 = -8, dz = 3.4, width = 26, valley = 5, foot = -3, rise = .62, litRatio = .5, minaret = [6.4, -17] } = {}) {
  const r = rng(seed), b = new Builder(), wins = [], domes = [], grp = new THREE.Group();
  const merlons = (x, y, z, w, d, s) => { const n = Math.max(2, Math.round(w / .42)), u = w / n; for (let i = 0; i < n; i++) { b.box(x - w / 2 + u * (i + .5), y, z + d / 2 - .06, u * .55, .17, .12, s, .9); if (i % 2 === 0) b.box(x - w / 2 + u * (i + .5), y + .17, z + d / 2 - .06, u * .27, .09, .12, s, 1); } };
  for (let k = 0; k < rows; k++) {
    const z = z0 - k * dz, half = width / 2 + k * 2.6; let x = -half;
    while (x < half) {
      const w = 1.3 + r() * 1.5, cx = x + w / 2, side = Math.min(1, Math.abs(cx) / (valley + k * 1.2)), hill = foot + k * rise * (.35 + .65 * side) + side * side * 1.1;
      const h = 1.5 + r() * 2.1 * (.45 + side) + side * .7, d = 1.7 + r(), zz = z + (r() - .5) * 1.4, s = .72 + r() * .3;
      b.box(cx, hill - 3, zz, w * 1.02, h + 3, d, s, .28); merlons(cx, hill + h, zz, w, d, s);
      if (r() > .62) { const w2 = w * (.4 + r() * .25), h2 = .5 + r() * .8, ox = (r() - .5) * (w - w2); b.box(cx + ox, hill + h, zz - .2, w2, h2, d * .6, s * .95, .7); merlons(cx + ox, hill + h + h2, zz - .2, w2, d * .6, s * .95); }
      if (r() > .84 && k > 0) domes.push([cx, hill + h, zz, w * .3]);
      const cols = Math.max(1, Math.round(w / .62)), fl = Math.floor((h + .6) / .82);
      for (let f = 0; f < fl; f++) for (let c = 0; c < cols; c++) if (r() > .24) wins.push([cx - w / 2 + (w / cols) * (c + .5), hill + h - .72 - f * .82, zz + d / 2 + .012, .17 + r() * .07, r() < litRatio ? .55 + r() * .45 : 0]);
      x += w * (.94 + r() * .1);
    }
  }
  if (minaret) { // square Maghrebi minaret
    const [mx, mz] = minaret, y = -1; b.box(mx, y - 2, mz, 1.5, 8.4, 1.5, 1, .35); merlons(mx, y + 6.4, mz, 1.5, 1.5, 1); b.box(mx, y + 6.4, mz, .8, 1.35, .8, 1, .8); merlons(mx, y + 7.75, mz, .8, .8, 1); domes.push([mx, y + 7.8, mz, .36, true]);
    for (let f = 0; f < 4; f++) wins.push([mx, y + 1.2 + f * 1.25, mz + .77, .3, 1]);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .3 });
  const mesh = new THREE.Mesh(b.geo(), mat); mesh.receiveShadow = true; grp.add(mesh);
  const dm = new THREE.MeshStandardMaterial({ color: '#2a8f86', roughness: .5, envMapIntensity: .6 });
  const dg = new THREE.SphereGeometry(1, 24, 12, 0, 6.3, 0, 1.58); domes.forEach(([x, y, z, s, tip]) => { const m = new THREE.Mesh(dg, tip ? dm : mat.clone()); m.userData.wall = !tip; m.position.set(x, y, z); m.scale.setScalar(s); m.scale.y *= 1.25; grp.add(m); if (tip) { const c = new THREE.Mesh(new THREE.ConeGeometry(.03, .7, 6), dm); c.position.set(x, y + s * 1.2 + .3, z); grp.add(c); } });
  grp.children.forEach((m) => { if (m.userData.wall) { m.geometry = dg.clone(); const col = new Float32Array(dg.attributes.position.count * 3).fill(.95); m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.material = mat; } });
  const win = new THREE.InstancedMesh(new THREE.ShapeGeometry(archShape(1, 1.75), 6), new THREE.MeshBasicMaterial({ toneMapped: false }), wins.length), mx = new THREE.Matrix4(), q = new THREE.Quaternion();
  wins.forEach(([x, y, z, s], i) => win.setMatrixAt(i, mx.compose(new THREE.Vector3(x, y - s * .9, z), q, new THREE.Vector3(s, s, s)))); win.frustumCulled = false; grp.add(win);
  const c = new THREE.Color(), lit = new THREE.Color(), off = new THREE.Color();
  const setWindows = (litCol, offCol, gain = 1) => { lit.set(litCol); off.set(offCol); wins.forEach((w, i) => { c.copy(off); if (w[4]) c.lerp(lit, .4 + w[4] * .6).multiplyScalar(w[4] ? gain : 1); win.setColorAt(i, c); }); win.instanceColor.needsUpdate = true; };
  return { group: grp, mat, dome: dm, win, setWindows };
}

export function palm(seed = 1, h = 4.2) {
  const r = rng(seed), g = new THREE.Group(), trunkM = new THREE.MeshStandardMaterial({ roughness: 1, color: '#fff' }), leafM = new THREE.MeshStandardMaterial({ roughness: .8, color: '#fff', side: THREE.DoubleSide });
  const bend = (r() - .5) * .9, curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * .25, h * .5, 0), new THREE.Vector3(bend, h, 0)]);
  const t = new THREE.TubeGeometry(curve, 26, .12, 7), tp = t.attributes.position; for (let i = 0; i < tp.count; i++) { const k = 1 + .18 * Math.sin(tp.getY(i) * 15); const c = curve.getPoint(Math.min(1, Math.max(0, tp.getY(i) / h))); tp.setX(i, c.x + (tp.getX(i) - c.x) * k); tp.setZ(i, tp.getZ(i) * k); } t.computeVertexNormals();
  g.add(new THREE.Mesh(t, trunkM));
  const pos = [], idx = []; let v = 0;
  for (let f = 0; f < 19; f++) {
    const a = (f / 19) * 6.283 + r() * .3, L = 1.7 + r() * .7, up = .35 + r() * .95, S = 44;
    for (let i = 0; i <= S; i++) { const u = i / S, rad = u * L, y = up * u * 1.5 - u * u * (1.7 + up), w = .3 * Math.sin(Math.PI * Math.min(1, u * .93 + .07)) ** .7 * (i % 2 ? 1 : .24); for (const s of [-1, 0, 1]) pos.push(Math.cos(a) * rad - Math.sin(a) * w * s, y - Math.abs(s) * w * .5, Math.sin(a) * rad + Math.cos(a) * w * s); }
    for (let i = 0; i < S; i++) { const b = v + i * 3; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4); } v += (S + 1) * 3;
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); lg.computeVertexNormals(); const lm = new THREE.Mesh(lg, leafM); lm.position.set(bend, h, 0); g.add(lm);
  g.userData = { trunkM, leafM, leaf: lm }; return g;
}

// The brand's cone characters: asleep or sulky at night, on fire when they are happy
export class ConeGuy {
  constructor(coneGeo, mat, seed = 0) {
    this.group = new THREE.Group(); this.seed = seed; this.joy = 0; this.t = seed * 3;
    const ink = new THREE.MeshStandardMaterial({ color: '#2b0f08', roughness: .5 }), white = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: .25 });
    const body = new THREE.Mesh(coneGeo, mat); body.rotation.x = Math.PI; body.scale.setScalar(.72); body.position.y = .16; body.castShadow = true; this.group.add(body);
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Group(); e.position.set(s * .088, .07, .2); const ball = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 16), white), pup = new THREE.Mesh(new THREE.SphereGeometry(.034, 14, 12), ink); pup.scale.z = .35;
      const lid = new THREE.Mesh(new THREE.SphereGeometry(.0795, 20, 12, 0, 6.3, 0, 1.6), mat.clone()); lid.material.vertexColors = false; lid.material.color.set('#e0851b'); const lash = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-.8, -.4, 0, .4, .8].map((a) => { const y = -.34 - .3 * Math.cos(a * 1.9), c = Math.sqrt(1 - y * y); return new THREE.Vector3(Math.sin(a) * c, y, Math.cos(a) * c).multiplyScalar(.081); })), 16, .0065, 6), ink); e.add(ball, pup, lid, lash); this.group.add(e); return { e, pup, lid, lash, s };
    });
    const mk = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 14, r, 6), ink);
    this.sad = mk([[-.07, -.14, .27], [0, -.108, .285], [.07, -.14, .27]], .009); this.group.add(this.sad);
    const ms = new THREE.Shape(); ms.moveTo(-.1, 0); ms.quadraticCurveTo(0, .025, .1, 0); ms.quadraticCurveTo(.075, -.13, 0, -.135); ms.quadraticCurveTo(-.075, -.13, -.1, 0);
    this.happy = new THREE.Group(); const mm = new THREE.Mesh(new THREE.ShapeGeometry(ms, 12), new THREE.MeshBasicMaterial({ color: '#4a0608' })), tg = new THREE.Mesh(new THREE.CircleGeometry(.05, 16), new THREE.MeshBasicMaterial({ color: '#ff5a4d' })); tg.position.set(0, -.098, .003); tg.scale.y = .6; this.happy.add(mm, tg); this.happy.position.set(0, -.085, .288); this.happy.rotation.x = -.12; this.group.add(this.happy);
    this.legs = [-1, 1].map((s) => { const m = mk([[s * .1, -.36, 0], [s * .11, -.47, 0], [s * .11, -.555, .01], [s * .15, -.565, .07]], .014); this.group.add(m); return m; });
    this.arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * .2, -.08, .05); const m = mk([[0, 0, 0], [s * .1, -.06, .02], [s * .17, -.13, .03]], .012), h = new THREE.Mesh(new THREE.SphereGeometry(.032, 12, 10), white); h.position.set(s * .175, -.14, .03); a.add(m, h); this.group.add(a); return { a, s }; });
    this.flameU = { uT: { value: 0 }, uK: { value: 0 } };
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(.42, .62), flameMat(this.flameU)); this.flame.position.set(0, .82, .02); this.group.add(this.flame);
  }
  // Somebody tapped it: it wakes up, jumps, and turns right round
  hop(t) { this.h0 = t; this.ry ??= this.group.rotation.y; }
  update(dt, t, joy, gaze = null, sleep = 0) {
    const ha = t - (this.h0 ?? -9), hu = Math.min(1, ha / .7); if (ha < 1.9) joy = 1; if (ha < 1.2) this.group.rotation.y = this.ry + 6.28319 * (1 - (1 - Math.min(1, ha / .95)) ** 3);
    this.gz = (this.gz || 0) + (THREE.MathUtils.clamp(gaze ?? Math.sin((t + this.seed) * .6) * .5, -1, 1) - (this.gz || 0)) * (1 - Math.exp(-9 * dt));
    this.joy += (joy - this.joy) * (1 - Math.exp(-7 * dt)); const j = this.joy, T = t + this.seed * 1.7, z = sleep * Math.max(0, 1 - j * 2.5) ** 2, blink = Math.max(0, 1 - Math.abs(((T * .37) % 1) - .5) * 60) * (1 - z);
    this.group.position.y = this.base + Math.abs(Math.sin(T * 6.2)) * .17 * j + 4 * hu * (1 - hu) * .62 * this.s; this.group.rotation.z = Math.sin(T * 6.2) * .09 * j + Math.sin(T * .9) * .025 * (1 - j); this.group.rotation.x = z * (.13 + .03 * Math.sin(T * 1.7)); const sq = 1 - .06 * j * Math.cos(T * 12.4) + .035 * z * Math.sin(T * 1.7); this.group.scale.set(this.s / sq, this.s * sq, this.s);
    this.eyes.forEach(({ e, pup, lid, lash, s }) => { lid.rotation.x = THREE.MathUtils.lerp(.42 + 1.1 * z, -.95, j) + blink * 1.2; lid.rotation.z = s * .28 * (1 - j) * (1 - z); const x = this.gz * .032 * (1 - z), y = -.012 + .016 * j, d = Math.sqrt(.066 ** 2 - x * x - y * y); pup.position.set(x, y, d); pup.rotation.set(-Math.atan2(y, d), Math.atan2(x, d), 0); lash.visible = z > .01; lash.scale.setScalar(.75 + .25 * Math.sqrt(z)); e.scale.setScalar(1 + .22 * j); });
    this.sad.visible = j < .5; this.sad.scale.set(1 - .55 * z, 1 - 1.7 * z, 1); this.sad.position.y = -.2 * z; this.happy.visible = j >= .5; this.happy.scale.setScalar(.6 + .5 * j);
    this.arms.forEach(({ a, s }) => (a.rotation.z = s * (j * (2.1 + Math.sin(T * 12) * .35)))); this.flameU.uK.value = j; this.flameU.uT.value = t; this.flame.visible = j > .05;
  }
}

export function flameMat(u, { a = '#ffe14d', b = '#ff7a12', c = '#d41c05' } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uT,uK; uniform vec3 uA,uB,uC;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec2 p=vU; float w=n(vec2(p.x*3.,p.y*3.-uT*3.4))-.5; w+=.5*(n(vec2(p.x*7.,p.y*6.-uT*5.))-.5); p.x+=w*.42*p.y; float r=mix(.36,.0,pow(p.y,.9))*(1.-pow(1.-min(1.,p.y*5.),2.)*.55); float d=r-abs(p.x-.5); float k=uK; d-= (1.-k)*.4;
        float o=smoothstep(0.,.012,d); vec3 col=mix(uC,uB,smoothstep(.035,.05,d)); col=mix(col,uA,smoothstep(.115,.135,d+(.35-p.y)*.12)); col=mix(col,mix(uA,vec3(1.),.55),smoothstep(.2,.225,d+(.2-p.y)*.16)); gl_FragColor=vec4(col*1.3,o); }`,
  });
}
