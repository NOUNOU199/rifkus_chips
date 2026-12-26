// The eight flavours. Each one is its own world in its own 3D style; the travelling chip
// changes shape between them and the next world tears open outwards from it.
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, seg, sseg, easeOutBack, rng, damp } from '../util.js';
import { FLAVORS } from '../flavors.js';
import { makeBag } from '../gl/bag.js';
import { fbm } from '../gl/chips.js';
import { flameMat } from '../gl/casbah.js';
import { canvasTex, clayNormal } from '../gl/textures.js';
import { backdrop, colU, surface, Drift, toon, pepper } from '../gl/kit.js';

const V = (...a) => new THREE.Vector3(...a), phys = (o) => new THREE.MeshPhysicalMaterial(o), std = (o) => new THREE.MeshStandardMaterial(o);

class World {
  constructor(app, f, look) {
    this.app = app; this.f = f; this.group = new THREE.Group(); this.look = { hemiA: '#fff', hemiB: '#888', hemi: 1, key: '#fff', keyI: 2.4, keyP: [2.6, 4.2, 5], p1: ['#fff', 0, 0, 0, 0], p2: ['#fff', 0, 0, 0, 0], env: 'noon', envI: .5, fog: ['#000', 30, 90], toon: 0, hot: 0, bloom: .06, vig: .2, con: .28, sat: .14, ...look };
    for (const k of ['hemiA', 'hemiB', 'key']) this.look[k] = new THREE.Color(this.look[k]); for (const k of ['p1', 'p2', 'fog']) this.look[k][0] = new THREE.Color(this.look[k][0]);
    this.bag = makeBag(f.id, { foil: app.lib.foil, hi: true }); this.holder = new THREE.Group(); this.holder.add(this.bag.group); this.group.add(this.holder); this.build(app);
  }
  place(l, t) { // the pack swings up into its spot
    const { eng, mouse, vel } = this.app, pt = eng.portrait, a = seg(l, -.26, .04), e = easeOutBack(a, 1.3), i = FLAVORS.indexOf(this.f), s = pt ? 1.36 : 1.86, x = pt ? -.32 : -1.3 * Math.min(1.12, eng.aspect);
    this.holder.position.set(x, lerp(-4.8, pt ? .86 : .12, e) + Math.sin(t * 1.1 + i) * .04, -.45); this.holder.scale.setScalar(s); this.holder.rotation.set(mouse.y * -.08, (1 - e) * 3.4 + (pt ? .2 : .3) + mouse.x * .22 + Math.sin(t * .6 + i) * .06, (i % 2 ? -.07 : .09) + clamp(vel * -.004, -.12, .12)); this.bag.u.uTime.value = t;
  }
  build() {} step() {}
}

/* 1. Three cheese: molten goo */
const FLOOR = { envMapIntensity: .5, specularIntensity: .3, clearcoat: .3, roughness: .3 };
const POOL = 'vec3 W(vec2 q){ float x=(q.x-.5)*18., z=mix(4.,-8.,q.y); float d=distance(vec2(x,z),uP.xz); float y=uY+.05*sin(x*1.2+uTime)+.035*sin(z*1.3+uTime*1.1+x*.6)+.07*sin(d*4.6-uTime*3.4)*exp(-d*.7); for(int i=0;i<7;i++){ float f=float(i); float T=uTime*.32+H(f); float k=fract(T); vec2 c=vec2(H(f+floor(T))*11.-5.5,H(f*3.+floor(T))*5.-3.5); float g=length(vec2(x,z)-c); float gg=clamp(1.-g*g*1.7,0.,1.); y+=.2*sin(k*3.14159)*gg*gg; } return vec3(x,y,z); }';
class Cheese extends World {
  build() {
    const goo = () => phys({ color: '#ffb21c', roughness: .2, clearcoat: 1, clearcoatRoughness: .12, emissive: '#e06a00', emissiveIntensity: .16 }), g = this.group; this.T = { value: 0 }; this.G = { value: 0 }; this.P = { value: V() };
    g.add((this.bg = backdrop(colU({ a: '#ffd65a', b: '#ff9410' }), 'float r=length(p-vec2(-.35,.05)); c=mix(a,b,smoothstep(.1,1.7,r)); c*=1.+.05*smoothstep(-.02,.02,sin(atan(p.y-.05,p.x+.35)*14.+uT*.1));')));
    g.add(surface(goo(), { uTime: this.T, uG: this.G }, 'vec3 W(vec2 q){ float x=(q.x-.5)*13.,v=1.-q.y; float L=.72+.2*sin(x*1.1+1.)+.08*sin(x*3.1),tip=0.; for(int i=0;i<11;i++){ float f=float(i); float xi=-6.+f*1.2+.45*sin(f*7.3); float g=exp(-pow((x-xi)/(.17+.09*H(f)),2.)); L+=g*(.35+1.25*H(f+3.))*uG*(.86+.14*sin(uTime*.7+f)); tip+=g; } float z=-2.1+.34*sqrt(max(0.,1.-pow(v,9.)))+tip*.17*smoothstep(.5,.88,v)*(1.-smoothstep(.93,1.,v)); return vec3(x,2.85-v*L,z); }', 340, 60));
    const fl = goo(); fl.color.set('#f59200'); Object.assign(fl, FLOOR); fl.emissiveIntensity = .1; g.add(surface(fl, { uTime: this.T, uP: this.P, uY: { value: -1.95 } }, POOL, 220, 130));
    this.str = [-.16, .05, .2].map((o, i) => { const u = { uA: { value: V() }, uB: { value: V() }, uR: { value: .03 }, uS: { value: o } }, m = surface(goo(), u, 'vec3 W(vec2 q){ float a=q.x*6.28318,s=q.y*mix(q.y,1.,.3); vec3 c=mix(uA,uB,s); c.x+=sin(s*3.14159)*uS; float e=max(0.,1.-s/.085); float r=(uR+.085*exp(-s*8.)+.17*exp(-(1.-s)*6.))*sqrt(max(0.,1.-e*e)); return c+vec3(cos(a),0.,-sin(a))*r; }', 28, 72); g.add(m); return { u, o, i, m }; });
    const wedge = () => { const s = new THREE.Shape(); s.moveTo(-.62, -.3); s.lineTo(.62, -.3); s.quadraticCurveTo(.7, -.28, .66, -.2); s.lineTo(-.46, .42); s.quadraticCurveTo(-.62, .44, -.64, .3); s.closePath(); for (const [x, y, r] of [[-.36, -.02, .13], [-.02, -.12, .1], [.3, -.17, .06], [-.42, .24, .05]]) { const h = new THREE.Path(); h.absarc(x, y, r, 0, 6.3, true); s.holes.push(h); } const e = new THREE.ExtrudeGeometry(s, { depth: .42, bevelEnabled: true, bevelSize: .045, bevelThickness: .045, bevelSegments: 4, curveSegments: 18 }); e.center(); return new THREE.Mesh(e, phys({ color: '#ffc53a', roughness: .38, clearcoat: .5, emissive: '#e07a00', emissiveIntensity: .1 })); };
    this.dr = new Drift(g, wedge, [[-3.5, -.6, -1.2, .8, 1.2], [.7, 1.15, -1.6, .62, 1.6], [1.75, -1.5, -.3, .62, 1.9], [3.4, 1.0, -2.2, .85, 1.1], [.5, -1.15, .9, .5, 2.4]], 3);
  }
  step(l, dt, t, c) {
    this.T.value = t; this.G.value = lerp(.25, 1.1, sseg(l, -.2, .8)); this.P.value.copy(c.group.position); this.dr.update(l, t); const S = c.group.scale.x, snap = sseg(l, .52, .7), pt = this.app.eng.portrait;
    this.str.forEach(({ u, o, m }, i) => { u.uA.value.copy(c.group.position).add(this.tmp ||= V()).setX(c.group.position.x + (pt ? .06 + o * .9 : o * 1.6) * S).setY(c.group.position.y + [.2, .04, .27][i] * S).setZ(c.group.position.z + .17 * S); u.uB.value.set(c.group.position.x + (pt ? .3 + o * 1.4 : o * 3.2), 2.5, pt ? -.2 : -1.6); u.uR.value = lerp(.045, -.05, snap) + .008 * Math.sin(t * 2 + i); u.uS.value = o * .4 + Math.sin(t * 1.4 + i) * .05; m.visible = l > -.12 && snap < .98; });
  }
}

/* 2. Chicken: claymation, shot on nines */
class Clay extends World {
  build(app) {
    const g = this.group, N = (this.N = app.lib.clay ||= clayNormal()), mats = {}, mat = (c) => (mats[c] ||= std({ color: c, roughness: .88, normalMap: N, normalScale: new THREE.Vector2(.75, .75), envMapIntensity: .35 })); N.repeat.set(1.6, 1.6); const N2 = (this.N2 = N.clone()); N2.repeat.set(11, 7); const big = (c) => { const m = mat(c + '').clone(); m.normalMap = N2; m.normalScale.set(.55, .55); return m; };
    const lump = (geo, a = .05, f = 3) => { geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (fbm(x * f + 5, y * f + 5, z * f + 5) - .5) * a; p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k); } geo.computeVertexNormals(); return geo; };
    const ball = (c, x, y, z, sx, sy = sx, sz = sx, par = g) => { const m = new THREE.Mesh((this.sg ||= lump(new THREE.SphereGeometry(1, 48, 32).rotateY(-Math.PI / 2), .12, 2.4)), sx > 3 ? big(c) : mat(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
    g.add((this.bg = backdrop(colU({ a: '#59b9e6', b: '#c4ecf3' }), 'c=mix(b,a,smoothstep(-.7,1.,p.y));')));
    ball('#57a844', -3.6, -4.6, -4, 5.2, 3.6, 3); ball('#7cc253', 3.4, -4.9, -2.8, 5.6, 3.6, 2.8); ball('#92d160', -1, -5.4, -.6, 6.5, 3.6, 3);
    this.clouds = [[-3.2, 1.7, -3.6, 1], [1.2, 2.15, -4, .8], [3.9, 1.15, -3.4, 1.05]].map(([x, y, z, s]) => { const c = new THREE.Group(); c.position.set(x, y, z); c.scale.setScalar(s); [[0, 0, .42], [.45, -.06, .32], [-.46, -.08, .3], [.12, .2, .3]].forEach(([a, b, r]) => ball('#fdf8ec', a, b, 0, r, r * .85, r * .6, c)); g.add(c); return c; });
    this.sun = new THREE.Group(); this.sun.position.set(2.6, 1.75, -4.6); ball('#ffc928', 0, 0, 0, .5, .5, .22, this.sun); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, m = ball('#ff9f1e', Math.cos(a) * .74, Math.sin(a) * .74, 0, .17, .065, .07, this.sun); m.rotation.set(0, 0, a); } g.add(this.sun);
    for (let i = 0; i < 7; i++) { const m = new THREE.Mesh((this.pg ||= lump(new THREE.CapsuleGeometry(.075, .62, 6, 14), .05, 4)), mat('#c98a4c')); m.position.set(1.0 + i * .52, -1.28 + Math.sin(i) * .04, -1.35); m.rotation.z = Math.sin(i * 5) * .08; m.castShadow = true; g.add(m); } [-1.12, -1.4].forEach((y) => { const m = new THREE.Mesh(lump(new THREE.CapsuleGeometry(.05, 3.6, 6, 12), .04, 3), mat('#b5763c')); m.rotation.z = Math.PI / 2; m.position.set(2.6, y, -1.27); m.castShadow = true; g.add(m); });
    const hen = (this.hen = new THREE.Group()); g.add(hen); hen.scale.setScalar(.8); ball('#f6efe0', 0, 0, 0, .56, .47, .44, hen); ball('#efe4cf', -.42, .2, 0, .24, .32, .1, hen).rotation.z = .7; ball('#f6efe0', -.52, .06, 0, .22, .28, .09, hen).rotation.z = 1; this.wing = ball('#e8d9bd', -.04, .02, .4, .3, .2, .09, hen);
    const head = (this.head = new THREE.Group()); head.position.set(.42, .42, 0); hen.add(head); ball('#f6efe0', 0, .12, 0, .23, .3, .22, head); [[-.06, .43, .09], [.05, .47, .1], [.15, .42, .08]].forEach(([x, y, r]) => ball('#d8301c', x, y, 0, r, r * 1.15, r * .6, head)); ball('#d8301c', .2, -.03, .02, .06, .1, .05, head); const bk = new THREE.Mesh(lump(new THREE.ConeGeometry(.08, .22, 14), .02, 5), mat('#f29a1c')); bk.rotation.z = -Math.PI / 2; bk.position.set(.31, .13, 0); head.add(bk); [-1, 1].forEach((s) => ball('#1a1210', .13, .2, s * .17, .036, .045, .036, head)); this.legs = [-.1, .14].map((x, i) => { const L = new THREE.Mesh(lump(new THREE.CapsuleGeometry(.035, .3, 5, 10), .02, 6), mat('#f29a1c')); L.position.set(x, -.58, i ? .1 : -.1); hen.add(L); ball('#f29a1c', x + .06, -.76, i ? .1 : -.1, .1, .035, .07, hen); return L; });
    this.chicks = [0, 1].map((i) => { const c = new THREE.Group(); ball('#ffd23a', 0, 0, 0, .15, .14, .14, c); ball('#ffd23a', .1, .14, 0, .1, .1, .1, c); ball('#f29a1c', .2, .14, 0, .045, .025, .03, c); ball('#1a1210', .15, .18, .07, .018, .02, .018, c); g.add(c); return c; });
    this.dr = new Drift(g, () => { const o = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = ball('#2f8a3e', (i % 2 ? .1 : -.1), i * .11 - .28, 0, .13, .035, .05, o); m.rotation.z = i % 2 ? .6 : Math.PI - .6; } return o; }, [[-3.3, .6, -.6, 1, 1.5], [.55, 1.35, -.8, .9, 1.9], [.45, -1.0, .8, .8, 2.3], [-3.0, -1.0, .4, .9, 2]], 8);
  }
  step(l, dt, t) {
    const n = Math.floor(t * 9), T = n / 9, j = (k) => (Math.sin(n * 12.9 + k * 78.2) * 43758.5 % 1) * .02; this.N.offset.set(n * .37 % 1, n * .61 % 1); this.N2.offset.set(n * .13 % 1, n * .29 % 1); const w = clamp(l + .1, 0, 1);
    this.hen.position.set(lerp(3.1, 1.75, sseg(l, -.2, .35)), -1.02 + Math.abs(Math.sin(T * 5)) * .05, .15); this.hen.rotation.set(j(1), Math.PI + .5 + j(2), j(3)); const pk = Math.max(0, Math.sin(T * 1.7)) ** 6; this.head.rotation.z = -pk * 1.1 + Math.sin(T * 5) * .1; this.wing.rotation.x = -.25 - .5 * Math.max(0, Math.sin(T * 9)) * (1 - pk); this.legs.forEach((L, i) => (L.rotation.z = Math.sin(T * 5 + i * 3.14) * .35));
    this.chicks.forEach((c, i) => { c.position.set(this.hen.position.x + .75 + i * .4, -1.62 + Math.abs(Math.sin(T * 7 + i)) * .1, .5 + i * .1); c.rotation.set(j(i), Math.PI + .3, j(i + 4)); }); this.clouds.forEach((c, i) => { c.rotation.z = Math.sin(T * .6 + i) * .04; }); this.sun.rotation.z = T * .25; this.dr.update(l, T);
  }
}

/* 3. Ketchup: liquid, real merging blobs */
class Sauce extends World {
  build() {
    const g = this.group, red = () => phys({ color: '#c90a06', roughness: .07, clearcoat: 1, clearcoatRoughness: .04, emissive: '#5a0000', emissiveIntensity: .3 }); this.T = { value: 0 }; this.P = { value: V() };
    g.add((this.bg = backdrop(colU({ a: '#ff5a3a', b: '#8d0605' }), 'float r=length(p-vec2(-.35,.1)); c=mix(a,b,smoothstep(0.,1.6,r));')));
    this.mc = new MarchingCubes(58, red(), false, false, 90000); this.mc.scale.setScalar(2.15); this.mc.frustumCulled = false; this.mc.isolation = 70; this.mc.castShadow = false; g.add(this.mc);
    g.add(surface(Object.assign(red(), FLOOR), { uTime: this.T, uP: this.P, uY: { value: -1.95 } }, POOL, 220, 130)); this.dr = new Drift(g, (i, r) => { const m = new THREE.Mesh((this.sg ||= new THREE.SphereGeometry(1, 28, 20)), this.dm ||= red()); m.scale.setScalar(.07 + r() * .16); return m; }, Array.from({ length: 16 }, (_, i) => [Math.sin(i * 7.7) * 3.7, Math.cos(i * 4.1) * 1.7, -1.6 + (i % 5) * .7, 1, 1 + (i % 4) * .6]), 6);
    this.b = Array.from({ length: 9 }, (_, i) => ({ a: i * 2.4, r: .19 + (i % 3) * .035, w: .42 + (i % 4) * .13, y: (i % 5 - 2) * .045, s: .24 + (i % 3) * .1 }));
  }
  step(l, dt, t, c) {
    this.T.value = t; const p = c.group.position; this.P.value.copy(p); this.dr.update(l, t); this.mc.position.set(p.x, p.y, p.z - .55); this.mc.reset(); const sp = sseg(l, -.2, .25), out = 1 + sseg(l, .55, .95) * .5;
    for (const b of this.b) { const a = b.a + t * b.w + l * 3, R = lerp(.02, b.r, sp) * out; this.mc.addBall(.5 + Math.cos(a) * R * 1.25, .5 + Math.sin(a * 1.0) * R + b.y + Math.sin(t * 1.3 + b.a) * .03, .5 + Math.sin(a * .7 + b.a) * .1, b.s * lerp(.5, 1, sp), 12); }
    this.mc.addBall(.5, .5 + Math.sin(t) * .02, .42, .42 * sp, 12); this.mc.update();
  }
}

/* 4. Pizza: pop-art comic */
class Comic extends World {
  build() {
    const g = this.group; g.add((this.bg = backdrop(colU({ a: '#17a3d6', b: '#0c6fa6', y: '#ffd21a', uC: new THREE.Vector2() }), `vec2 q=p-uC; float r=length(q); float ring=step(.5,fract(r*2.1-uT*.18)); c=mix(a,b,ring); float an=atan(q.y,q.x); float bl=step(r,.98+.13*(abs(fract(an*2.2282)-.5)*4.-1.)); float bk=step(r,1.03+.14*(abs(fract(an*2.2282)-.5)*4.-1.)); c=mix(c,vec3(.003,.006,.04),bk); c=mix(c,y,bl);
      vec2 d=mat2(.7071,-.7071,.7071,.7071)*p*24.; float dt=length(fract(d)-.5); float s=mix(.05,.46,clamp(.55-p.y*.55+(bl>.5?-.25+r*.5:0.),0.,1.)); vec3 dc=bl>.5?vec3(1.,.28,.01):vec3(.004,.05,.17); c=mix(c,dc,step(dt,s)*(bl>.5?.75:.5));`)));
    const slice = () => { const s = new THREE.Shape(); s.moveTo(0, -.85); s.quadraticCurveTo(.05, -.8, .52, .42); s.lineTo(-.52, .42); s.quadraticCurveTo(-.05, -.8, 0, -.85); const o = new THREE.Group(), ex = (sh, d) => { const e = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 14 }); e.translate(0, 0, -d / 2); return e; }; o.add(toon(ex(s, .09), '#ffc832')); const cr = toon(new THREE.CapsuleGeometry(.13, .98, 8, 18), '#d98232'); cr.rotation.z = Math.PI / 2; cr.position.y = .5; o.add(cr); [[-.17, .17], [.2, .2], [.0, -.2]].forEach(([x, y]) => { const p = toon(new THREE.CylinderGeometry(.14, .14, .05, 22), '#e2301c', .02); p.rotation.x = Math.PI / 2; p.position.set(x, y, .095); o.add(p); }); [[.02, .1], [-.13, -.1]].forEach(([x, y]) => { const p = toon(new THREE.TorusGeometry(.05, .024, 8, 16), '#24304a', .015); p.position.set(x, y, .1); o.add(p); }); return o; };
    const mush = () => { const s = new THREE.Shape(); s.moveTo(-.09, -.32); s.lineTo(.09, -.32); s.lineTo(.08, -.02); s.lineTo(.34, -.04); s.bezierCurveTo(.4, .42, -.4, .42, -.34, -.04); s.lineTo(-.08, -.02); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 16 }); e.center(); return toon(e, '#f6e3c3'); }, tom = () => { const o = toon(new THREE.SphereGeometry(.3, 28, 20), '#ea2f1d'), k = toon(new THREE.ConeGeometry(.16, .1, 5), '#37a03c', .02); k.position.y = .3; o.add(k); return o; }, ol = () => toon(new THREE.TorusGeometry(.13, .07, 12, 24), '#33415e');
    this.dr = new Drift(g, (i) => [slice, tom, mush, slice, ol, mush, tom, ol, slice][i](), [[-3.35, .95, -1.4, .95, 1.3], [-3.3, -.95, -.5, .85, 1.9], [.72, 1.2, -1.2, .95, 1.5], [2.85, 1.05, -1.9, .8, 1.2], [.62, -.35, .8, .85, 2.5], [3.2, -1.25, -.9, .95, 1.8], [1.15, -1.35, -.7, .7, 2.1], [-1.9, -1.55, .7, .9, 2.4], [-1.55, 1.75, -1.9, .7, 1.1]], 12);
  }
  step(l, dt, t, c) { const { eng } = this.app; this.bg.material.uniforms.uC.value.set(c.s.x * eng.aspect, c.s.y); this.dr.update(l, Math.floor(t * 14) / 14, 1); }
}

/* 5. Rotisserie: chrome, coals and slow motion */
class Rotisserie extends World {
  build(app) {
    const g = this.group, { lib } = app; g.add((this.bg = backdrop(colU({ a: '#6a1f06', b: '#090303' }), 'float r=length((p-vec2(-.2,-.9))*vec2(.7,1.)); c=mix(a,b,smoothstep(0.,1.55,r)); c*=.92+.08*sin(uT*3.1+p.x*2.);')));
    this.coil = new THREE.MeshBasicMaterial({ toneMapped: false }); const cg = new THREE.CapsuleGeometry(.045, 9, 6, 12); cg.rotateZ(Math.PI / 2); this.cb = [];[-1.5, -.86, -.22, .42, 1.06, 1.7].forEach((y) => { const m = new THREE.Mesh(cg, this.coil.clone()); m.position.set(0, y, -3.4); g.add(m); this.cb.push(m); }); const cage = new THREE.InstancedMesh(new THREE.CylinderGeometry(.018, .018, 4.6, 8), std({ color: '#8d9099', metalness: 1, roughness: .3 }), 15), mx = new THREE.Matrix4(); for (let i = 0; i < 15; i++) cage.setMatrixAt(i, mx.makeTranslation(-4.6 + i * .66, 0, -3.1)); g.add(cage);
    this.spit = new THREE.Group(); g.add(this.spit); const chrome = std({ color: '#e9ecf2', metalness: 1, roughness: .14, envMapIntensity: 2.2 }), rod = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 8, 20).translate(0, 4 - 1.02, 0), chrome), tip = new THREE.Mesh(new THREE.ConeGeometry(.045, .3, 20).rotateZ(-Math.PI / 2), chrome); rod.rotation.z = Math.PI / 2; tip.position.x = 1.17; rod.castShadow = true; this.spit.add(rod, tip);
    const rm = lib.mat.clone(); rm.color.set('#e6ad72'); rm.envMapIntensity = 1; rm.roughness = .42; this.rings = [-4.3, -2.95, -1.6].map((x, i) => { const m = new THREE.Mesh(lib.geoHi.ring, rm); m.position.x = x; m.castShadow = m.receiveShadow = true; m.userData.o = i * 1.3; this.spit.add(m); return m; }); [-2.3, .8].forEach((x) => { const f = new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 10, 24), chrome); f.rotation.y = Math.PI / 2; f.position.x = x; this.spit.add(f); });
    this.fat = new THREE.InstancedMesh(new THREE.SphereGeometry(.035, 12, 10), phys({ color: '#ffb84a', roughness: .1, clearcoat: 1, emissive: '#c45a08', emissiveIntensity: .5 }), 12); this.fat.frustumCulled = false; g.add(this.fat);
    const r = rng(4), coals = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.3, 0), std({ color: '#241512', roughness: 1, emissive: '#ff4a0a', emissiveIntensity: .2, flatShading: true }), 70), q = new THREE.Quaternion(), c = new THREE.Color(); for (let i = 0; i < 70; i++) { coals.setMatrixAt(i, mx.compose(V((r() - .5) * 10, -2.02 + r() * .16, -3 + r() * 5), q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, 0)), V(1, .7, 1).multiplyScalar(.7 + r() * .7))); coals.setColorAt(i, c.setScalar(.4 + r())); } coals.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float dn=clamp(.62-.62*normal.y,0.,1.); totalEmissiveRadiance*=.05+5.*dn*dn; }'); }; coals.material.customProgramCacheKey = () => 'coal'; this.coals = coals; g.add(coals); this.sparks = embers(260); g.add(this.sparks.m);
  }
  step(l, dt, t, c) {
    const p = c.group.position, S = c.group.scale.x; this.cb.forEach((m, i) => m.material.color.set('#ff7a1e').multiplyScalar(1.15 + .4 * Math.sin(t * 1.6 + i * 1.1))); this.coals.material.emissiveIntensity = .16 + .07 * Math.sin(t * 2.3); this.spit.position.copy(p); this.spit.rotation.set(0, -.16, .07); this.spit.children[0].rotation.x = t; this.sparks.set(t, .75, this.app.eng.dpr);
    this.rings.forEach((m) => { m.scale.setScalar(S * .96); m.rotation.set(0, 1.12, 0); m.rotateZ(t * .5 + m.userData.o + l * 4); }); const mx = (this.mx ||= new THREE.Matrix4()), k = (this.k ||= new THREE.Vector3()), q = (this.qq ||= new THREE.Quaternion()), s = (this.ss ||= new THREE.Vector3()); for (let i = 0; i < 12; i++) { const u = (t * .55 + i * .083 * 5.3) % 1, x = this.rings[i % 3].position.x * .985; k.set(p.x + x + Math.sin(i) * .1, p.y - S * .5 - u * u * 1.7, p.z); s.set(1, 1 + u * 1.2, 1).multiplyScalar(u < .1 ? u * 10 : 1); this.fat.setMatrixAt(i, mx.compose(k, q, s)); } this.fat.instanceMatrix.needsUpdate = true;
  }
}

/* 6. Kornix 3D: everything is cubes */
class Voxels extends World {
  build() {
    const g = this.group, S = .3, C = [], r = rng(15), add = (x, y, z, col, d = r() * .5) => C.push({ x, y, z, col: new THREE.Color(col), d }); g.add((this.bg = backdrop(colU({ a: '#0b8f56', b: '#ffd45a' }), 'float y=floor(p.y*13.)/13.; c=mix(b,a,smoothstep(-.35,.75,y));')));
    const H = (x, z) => Math.round(1.5 * Math.sin(x * .32 + 1) + 1.3 * Math.sin(z * .5 + x * .16) + (z > 7 ? (z - 7) * .9 : 0)); for (let z = 0; z < 15; z++) for (let x = -19; x <= 19; x++) { const h = H(x, z), y = -7.6 + h * .5; add(x, Math.round(y), 3 - z, ['#e2571f', '#ef7a2a', '#d2431a', '#f59a3a'][Math.abs(x * 3 + z * 5 + h) % 4], Math.hypot(x, z) * .02 + r() * .12); }
    const cactus = (x, z, h) => { const y0 = Math.round(-7.6 + H(x, 3 - z) * .5) + 1; for (let i = 0; i < h; i++) add(x, y0 + i, z, i % 2 ? '#1f8f45' : '#27a852'); for (const [s, a, b] of [[-1, 2, 2], [1, 3, 3]]) { add(x + s, y0 + a, z, '#1f8f45'); add(x + s * 2, y0 + a, z, '#27a852'); for (let i = 1; i <= b; i++) add(x + s * 2, y0 + a + i, z, i % 2 ? '#1f8f45' : '#27a852'); } add(x, y0 + h, z, '#ff4fa0'); }; cactus(-12, -3, 7); cactus(1, -9, 6); cactus(14, -9, 5); cactus(6, -2, 4);
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < 5.2) add(13 + x, 11 + y, -38, Math.hypot(x, y) < 3.6 ? '#ff5a2a' : '#ff3a1e', .2 + r() * .3); for (const [cx, cy, n] of [[-9, 8, 5], [1, 9, 4], [14, 7, 4]]) for (let i = 0; i < n; i++) { add(cx + i, cy, -9, '#fff8e8'); if (i > 0 && i < n - 1) add(cx + i, cy + 1, -9, '#fff8e8'); }
    this.C = C; this.S = S; this.m = new THREE.InstancedMesh(new RoundedBoxGeometry(S, S, S, 1, .025), std({ roughness: .75, envMapIntensity: .4 }), C.length); C.forEach((c, i) => this.m.setColorAt(i, c.col.multiplyScalar(.9 + r() * .2))); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; g.add(this.m); this.mx = new THREE.Matrix4(); this.last = -9;
  }
  step(l, dt, t, c) { const S = this.S, a = clamp((l + .3) / .5) * 1.6, P = c.group.position, A = this.m.instanceMatrix.array; this.C.forEach((q, i) => { const k = easeOutBack(clamp((a - q.d) * 1.6), 2), x = q.x * S, z = q.z * S, w = q.y < -2 ? Math.sin(Math.hypot(x - P.x, z - P.z) * 2.2 - t * 3) * .07 : q.y > 3 ? Math.sin(t * .9 + q.x * .2) * .04 : 0, o = i * 16; A[o] = A[o + 5] = A[o + 10] = Math.max(.001, k); A[o + 1] = A[o + 2] = A[o + 4] = A[o + 6] = A[o + 8] = A[o + 9] = 0; A[o + 12] = x; A[o + 13] = q.y * S + w - (1 - k) * 3; A[o + 14] = z; A[o + 15] = 1; }); this.m.instanceMatrix.needsUpdate = true; }
}

/* 7. Mhajeb: a zellige wall that breathes */
class Tiles extends World {
  build() {
    const g = this.group, S = .46, NX = 30, NY = 15; g.add((this.bg = backdrop(colU({ a: '#3a0a10' }), 'c=a;')));
    const star = (c, x, y, r, n, k, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }, tex = canvasTex(1024, 512, (c) => { [['#b3200e', '#ffc63a', '#5e0a08'], ['#f2a01c', '#a31408', '#fff0c8'], ['#0f7f7a', '#ffe7b0', '#083a44'], ['#f6e6c4', '#c22a12', '#0f6f8a']].forEach(([a, b, d], i) => { const x = i % 4 * 256; c.fillStyle = a; c.fillRect(x, 0, 256, 256); star(c, x + 128, 128, 122, 8, .72, d); star(c, x + 128, 128, 98, 8, .7, b); star(c, x + 128, 128, 58, 8, .6, a); c.fillStyle = d; c.beginPath(); c.arc(x + 128, 128, 15, 0, 7); c.fill(); [[0, 0], [256, 0], [0, 256], [256, 256]].forEach(([p, q]) => { c.save(); c.beginPath(); c.rect(x, 0, 256, 256); c.clip(); star(c, x + p, q, 52, 4, .5, b); c.restore(); }); c.fillStyle = ['#8f170b', '#c97a10', '#0a5f5c', '#e2cc9f'][i]; c.fillRect(x, 256, 256, 256); star(c, x + 128, 384, 60, 4, .45, a); }); });
    const n = NX * NY, geo = new RoundedBoxGeometry(S * .965, S * .965, .16, 2, .03), aC = new Float32Array(n * 4), r = rng(5); this.u = { uP: { value: V() }, uTime: { value: 0 }, uF: { value: 0 } }; const m = std({ map: tex, roughness: .32, envMapIntensity: .8 }), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / S + .5, P.getY(i) / S + .5);
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC; uniform vec3 uP; uniform float uTime,uF; float tA(){ float d=distance(aC.xy,uP.xy); return 3.14159*smoothstep(0.,1.,clamp((uF-d)*.9+aC.w*.35,0.,1.)); }`).replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv=vec2((uv.x+aC.z)*.25, uv.y*.5+(normal.z>-.5?0.:.5)); if(normal.z<=-.5) vMapUv.x=((1.-uv.x)+aC.z)*.25;`).replace('#include <beginnormal_vertex>', `float ta=tA(); mat2 tr=mat2(cos(ta),-sin(ta),sin(ta),cos(ta)); vec3 objectNormal=normal; objectNormal.xz=tr*objectNormal.xz;`).replace('#include <begin_vertex>', `vec3 transformed=position; transformed.xz=tr*transformed.xz; { float d=distance(aC.xy,uP.xy); float w=sin(d*2.9-uTime*2.6); transformed.z+=w*.17*exp(-d*.16)+sin(ta)*.5; }`); };
    m.customProgramCacheKey = () => 'tiles'; this.m = new THREE.InstancedMesh(geo, m, n); const mx = new THREE.Matrix4(); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, x = (i - (NX - 1) / 2) * S, y = (j - (NY - 1) / 2) * S; this.m.setMatrixAt(k, mx.makeTranslation(x, y, -1.7)); aC.set([x, y, Math.abs(i - 14) % 4 === 0 && j % 4 === 3 ? 2 : (i + j) % 2 ? 0 : ((i + j) % 4 ? 1 : 3), r()], k * 4); } geo.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4)); this.m.receiveShadow = true; this.m.frustumCulled = false; g.add(this.m);
    this.dr = new Drift(g, () => pepper(), [[-3.2, .9, .1, .85, 1.7], [.72, 1.1, -.2, .7, 1.9], [.6, -1.05, .9, .75, 2.5], [-3.1, -1.1, .7, .8, 2.2], [3.3, -1.2, .2, .8, 1.8]], 9);
  }
  step(l, dt, t, c) { this.u.uP.value.copy(c.group.position); this.u.uTime.value = t; this.u.uF.value = lerp(-.6, 8.5, seg(l, -.12, .42)); this.dr.update(l, t); }
}

/* 8. Harissa: fire */
class Fire extends World {
  build() {
    const g = this.group, r = rng(9); g.add((this.bg = backdrop(colU({ a: '#ffb224', b: '#a81a04', k: '#3a0503', uC: new THREE.Vector2(), uH: 0 }), 'vec2 q=p-uC; float r=length(q),an=atan(q.y,q.x); float ray=smoothstep(-.08,.08,sin(an*12.+uT*.35+sin(r*5.-uT*2.)*.16)); c=mix(k,b,ray*(.45+.55*uH)); c=mix(c,a,exp(-r*r*(3.2-uH*1.2))*(.72+.28*uH));')));
    this.fl = []; for (let i = 0; i < 17; i++) { const row = i % 2, u = { uT: { value: 0 }, uK: { value: .9 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.7), flameMat(u, row ? {} : { a: '#ff9a2a', b: '#e8380a', c: '#8f0d03' })); m.position.set(lerp(-5, 5, i / 16), 0, row ? 1.7 : -1.6); m.renderOrder = row ? 5 : 1; g.add(m); this.fl.push({ m, u, row, o: r() * 20, k: .75 + r() * .5, edge: Math.abs(i / 16 - .5) * 2 }); }
    this.sparks = embers(300); g.add(this.sparks.m); this.dr = new Drift(g, () => pepper('#e01c08'), [[-3.3, .7, -.7, .95, 1.8], [.75, 1.2, -.9, .8, 1.6], [2.9, 1.2, -1.4, .9, 1.3], [.65, -.8, .7, .7, 2.5]], 4);
  }
  step(l, dt, t, c) { const h = (this.h = sseg(l, -.1, .6)), { eng } = this.app, y0 = eng.portrait ? -1.95 : -2.1; this.bg.material.uniforms.uC.value.set(c.s.x * eng.aspect, c.s.y); this.bg.material.uniforms.uH.value = h; this.fl.forEach((f) => { f.u.uT.value = t * (.85 + h * .3) + f.o; const s = f.k * (.36 + h * .22 + f.edge * f.edge * (.42 + h * .5)); f.m.scale.set(1 + h * .2, s, 1); f.m.position.y = y0 - (f.row ? .06 : .52) + s * 1.1; }); this.sparks.set(t, .4 + h, eng.dpr); this.dr.update(l, t); this.look.hot = .04 + h * .26; }
}

function embers(n) {
  const r = rng(n), pos = new Float32Array(n * 3), sd = new Float32Array(n * 2); for (let i = 0; i < n; i++) { pos.set([(r() - .5) * 10, r() * 5 - 2, (r() - .5) * 6 - .5], i * 3); sd.set([r(), r()], i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 2)); const u = { uT: { value: 0 }, uK: { value: 0 }, uPx: { value: 1 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 aS; uniform float uT,uPx,uK; varying float a; void main(){ vec3 p=position; float y=mod(p.y+2.+uT*(.5+aS.x*1.3),5.); p.y=y-2.3; p.x+=sin(uT*1.6+aS.y*20.)*.25; a=smoothstep(0.,.4,y)*smoothstep(5.,3.,y)*(.35+uK)*(.6+.4*sin(uT*9.+aS.x*40.)); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=uPx*(14.+aS.y*30.)/-m.z; }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.45,.1)*2.2,smoothstep(.5,.0,d)*a); }' })); m.frustumCulled = false; return { m, set: (t, k, px) => { u.uT.value = t; u.uK.value = k; u.uPx.value = px; } };
}

const SHAPE = { cheese: 'potato', chicken: 'potato', ketchup: 'potato', pizza: 'ring', poulet: 'ring', kornix: 'cone', mhajeb: 'cone', harissa: 'leaf' };
export const shapeOf = (i) => SHAPE[FLAVORS[i].id];
const LOOK = {
  cheese: [Cheese, { hemiA: '#fff3cf', hemiB: '#e07a08', hemi: .62, keyI: 1.9, env: 'cheese', envI: .4 }],
  chicken: [Clay, { hemiA: '#dff3ff', hemiB: '#7fae5a', hemi: 1.15, key: '#fff1d6', keyI: 2.7, keyP: [-3.4, 4.6, 5], env: 'noon', envI: .4 }],
  ketchup: [Sauce, { hemiA: '#ffe2da', hemiB: '#8a0a06', hemi: .85, keyI: 2.5, env: 'sauce', envI: 1, vig: .3 }],
  pizza: [Comic, { hemiA: '#fff', hemiB: '#bcd', hemi: 1.2, keyI: 2.2, env: 'noon', envI: .35, toon: 1, bloom: 0, vig: 0, con: .2, sat: .22 }],
  poulet: [Rotisserie, { hemiA: '#c98a5a', hemiB: '#d9641c', hemi: .55, key: '#ffe2ba', keyI: 2.1, keyP: [-2, 4.5, 4], p1: ['#ffa04a', 5, -.6, -1.5, 2.4], p2: ['#ff7a28', 13, .5, .4, -1.9], env: 'hot', envI: .5, bloom: .3, vig: .55, con: .4, fog: ['#0b0403', 9, 22] }],
  kornix: [Voxels, { hemiA: '#fff0c8', hemiB: '#d2571f', hemi: 1.1, key: '#fff0d0', keyI: 2.8, keyP: [-3, 4.4, 4.6], env: 'noon', envI: .4, fog: ['#ffcf62', 9, 24] }],
  mhajeb: [Tiles, { hemiA: '#ffd9b0', hemiB: '#7a1408', hemi: .7, key: '#ffe6c4', keyI: 2.5, keyP: [-3.6, 3.6, 4.4], p1: ['#ffc46a', 5, -1.6, .4, 2.6], env: 'day', envI: .42, vig: .35 }],
  harissa: [Fire, { hemiA: '#ffd9b0', hemiB: '#d8601f', hemi: .6, key: '#fff0dc', keyI: 1.9, p1: ['#ffb45a', 4, 0, -1.4, 2.4], env: 'hot', envI: .42, hot: 1, bloom: .3, vig: .3, con: .35 }],
};

export class Flavors {
  constructor(app) {
    this.app = app; const g = (this.group = new THREE.Group()); this.hemi = new THREE.HemisphereLight(); this.key = new THREE.DirectionalLight(); this.key.castShadow = true; const s = this.key.shadow; s.mapSize.set(1536, 1536); s.camera.left = s.camera.bottom = -4.6; s.camera.right = s.camera.top = 4.6; s.camera.far = 18; s.radius = 4; s.bias = -.0006; s.normalBias = .025; this.p1 = new THREE.PointLight('#fff', 1, 12, 1.6); this.p2 = new THREE.PointLight('#fff', 1, 12, 1.6); g.add(this.hemi, this.key, this.key.target, this.p1, this.p2);
    this.worlds = FLAVORS.map((f) => { const [C, look] = LOOK[f.id], w = new C(app, f, look); g.add(w.group); return w; }); this.idx = -1; this.n = FLAVORS.length; this.ringPose = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(.88, .1, .46).normalize());
  }
  rig(w) { const L = w.look, sc = this.app.eng.scene; this.worlds.forEach((o) => (o.group.visible = o === w)); this.hemi.color.copy(L.hemiA); this.hemi.groundColor.copy(L.hemiB); this.hemi.intensity = L.hemi; this.key.color.copy(L.key); this.key.intensity = L.keyI; this.key.position.set(...L.keyP); [['p1', this.p1], ['p2', this.p2]].forEach(([k, p]) => { p.color.copy(L[k][0]); p.intensity = L[k][1]; p.position.set(...L[k].slice(2)); }); sc.environment = this.app.envs[L.env]; sc.environmentIntensity = L.envI; sc.environmentRotation.set(0, 0, 0); sc.fog.color.copy(L.fog[0]); sc.fog.near = L.fog[1]; sc.fog.far = L.fog[2]; this.app.chip.style(L.toon, L.hot); }
  goal(p) {
    const n = this.n, r = clamp(p * n, 0, n - .001), i = Math.floor(r), f = r - i, k = i < n - 1 ? sseg(f, .7, 1) : 0, j = Math.min(n - 1, i + 1), pt = this.app.eng.portrait, b = Math.sin(Math.PI * k), rx = (q) => (pt ? .26 : -.045 + (q % 2 ? .02 : 0)), ry = (q) => (pt ? .02 : [-.16, -.1, 0, -.12, -.08, -.1, -.14, -.12][q]), H = (q) => (pt ? .27 : [.43, .42, .4, .44, .44, .48, .48, .46][q]);
    this.i = i; this.f = f; this.k = k; const on = FLAVORS[i].id, nx = FLAVORS[j].id, vx = on === 'kornix' ? 1 - sseg(f, .3, .5) : nx === 'kornix' && k > .5 ? 1 : 0, rot = on === 'poulet' ? 1 - sseg(k, 0, .4) : nx === 'poulet' ? sseg(k, .5, 1) : 0;
    return { x: lerp(lerp(rx(i), rx(j), k), 0, b * .8), y: lerp(lerp(ry(i), ry(j), k), 0, b) + Math.sin(f * 6.28) * .03, d: 5.7, h: lerp(H(i), H(j), k) + b * (pt ? .1 : .16), a: shapeOf(i), b: shapeOf(j), k: seg(k, .22, .78), fa: on, fb: nx, vox: vx, pose: rot ? this.ringPose : null, poseK: rot };
  }
  pre() { const { eng, mouse } = this.app, c = eng.camera; c.position.set(mouse.x * .22, mouse.y * .12, 7); c.up.set(0, 1, 0); c.lookAt(mouse.x * .05, 0, 0); }
  update(p, dt, t) {
    const { app, worlds: W, i, f, k } = this, { eng, chip } = app, a = W[i], b = W[Math.min(this.n - 1, i + 1)]; if (!eng.scene.fog) eng.scene.fog = new THREE.Fog('#000', 1, 30);
    const run = (w, l) => { w.place(l, t); w.step(l, dt, t, chip); w.bg.material.uniforms.uT.value = t; w.bg.material.uniforms.uAsp.value = eng.aspect; }; run(a, f); if (k > 0) run(b, f - 1);
    if (k > 0) { eng.dual = { k, x: chip.s.x, y: chip.s.y, rim: b.f.main, show: (n) => this.rig(n ? b : a) }; if (!this.torn) { this.torn = true; app.sfx.rip(); } } else { eng.dual = null; this.rig(a); this.torn = false; }
    const A = a.look, B = b.look, mix = (n) => lerp(A[n], B[n], k); eng.bloom.strength = mix('bloom'); eng.fx.uVig.value = mix('vig'); eng.fx.uCon.value = mix('con'); eng.fx.uSat.value = mix('sat'); const ho = (w, m) => (w.f.id === 'harissa' ? (w.h || 0) * m : w.f.id === 'poulet' ? .22 * m : 0); eng.fx.uHeat.value = app.calm ? 0 : (ho(a, 1 - k) + ho(b, k)) * .55;
    this.idx = f < .69 && (f > .02 || i === 0) ? i : -1; const fire = i === 7; if (fire !== this.wasFire) { this.wasFire = fire; app.sfx.fire(fire); }
    if (p < .5) app.fade('#fff6e2', 1 - sseg(p, 0, .012)); else app.fade('#ffe9b8', sseg(p, .984, 1));
  }
  leave() { this.app.eng.dual = null; this.idx = -1; this.app.sfx.fire(false); this.wasFire = false; this.app.chip.style(0, 0); this.app.eng.fx.uHeat.value = 0; }
}
