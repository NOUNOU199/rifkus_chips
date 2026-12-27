// The eight flavours, stacked like the pages of one long scroll. Each is its own world in its own 3D
// style. The chip falls out of the bottom of one, changes shape in the sauce between them, and drops
// into the next from the top while the camera follows it down.
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, seg, sseg, easeOutBack, rng } from '../util.js';
import { FLAVORS } from '../flavors.js';
import { makeBag } from '../gl/bag.js';
import { fbm } from '../gl/chips.js';
import { flameMat } from '../gl/casbah.js';
import { canvasTex, clayNormal } from '../gl/textures.js';
import { backdrop, colU, surface, Drift, Kick, toon, inked, edible, faced } from '../gl/kit.js';
import { KIND } from '../gl/fx.js';
import { PACK } from '../poke.js';
import { food, spill, PEP, OLI } from '../gl/sculpt.js';
import { SEAM } from '../gl/engine.js';
import { Catch, Strings, cover } from '../gl/strings.js';
import { Ride, ROD, RING, hoopR } from '../gl/spit.js';
import { TOP, END } from './tunnel.js';

const V = (...a) => new THREE.Vector3(...a), phys = (o) => new THREE.MeshPhysicalMaterial(o), std = (o) => new THREE.MeshStandardMaterial(o);
const serve = (list, mat) => (i) => new THREE.Mesh(food(list[i % list.length]), mat);

class World {
  constructor(app, f, look) {
    this.app = app; this.f = f; this.group = new THREE.Group(); this.look = { hemiA: '#fff', hemiB: '#888', hemi: 1, key: '#fff', keyI: 2.4, keyP: [2.6, 4.2, 5], p1: ['#fff', 0, 0, 0, 0], p2: ['#fff', 0, 0, 0, 0], env: 'noon', envI: .5, fog: ['#000', 30, 90], toon: 0, hot: 0, bloom: .06, vig: .2, con: .28, sat: .14, goo: f.main, ...look };
    for (const k of ['hemiA', 'hemiB', 'key']) this.look[k] = new THREE.Color(this.look[k]); for (const k of ['p1', 'p2', 'fog']) this.look[k][0] = new THREE.Color(this.look[k][0]);
    this.bag = makeBag(f.id, { lib: app.lib, hi: true }); this.holder = new THREE.Group(); this.holder.add(this.bag.group); this.group.add(this.holder); this.kick = new Kick(); this.build(app);
  }
  place(l, t) { // the pack turns to face you as its page comes up
    let e = sseg(l, -.3, .12); const { eng, mouse, vel } = this.app, pt = eng.portrait, i = FLAVORS.indexOf(this.f), s = pt ? 1.3 : 1.78, x = pt ? -.32 : -1.32 * Math.min(1.12, eng.aspect);
    if (!i) e = sseg(l, -1.1, .1); const z = this.front ?? -.45, m = (7 - z) / 7.45; this.holder.position.set(x * m, (lerp(-.9, pt ? .86 : .12, e) + Math.sin(t * 1.1 + i) * .04) * m, z); this.holder.scale.setScalar(s * m); // same size on screen however close it stands
    this.holder.rotation.set(mouse.y * -.08, (1 - e) * 1.05 + (pt ? .2 : .3) + mouse.x * .22 + Math.sin(t * .6 + i) * .06, (i % 2 ? -.07 : .09) + clamp(vel * -.003, -.1, .1)); this.bag.u.uTime.value = t;
    if (!this.kick.still) { const k = this.kick.at(this.app.T), h = this.holder; h.position.x += k.x; h.position.y += k.y; h.position.z += k.z; h.rotation.z += k.x * -.9; h.rotation.x += k.z * .5; h.scale.set(s * m * (1 + k.sq), s * m * (1 - k.sq), s * m * (1 + k.sq * 1.4)); }
  }
  // The packet: a squeeze, and a handful of its own chips jumps out of the top
  touch(P) {
    const { app } = this, { fx, sfx } = app; P.box(this.bag.group, (p, x) => {
      const h = this.holder, top = V(0, .5, -.05).applyMatrix4(this.bag.group.matrixWorld), n = FLAVORS.indexOf(this.f); this.kick.hit(app.T, V(h.position.x - p.x, .2, -.5).normalize(), { push: .16, sq: .1, hop: .1 }); sfx.play('foil', { pan: x, g: 1.3 }); sfx.play('rattle', { pan: x, at: .05 }); sfx.play('pop', { pan: x, g: .6, at: .02 });
      fx.burst(KIND[shapeOf(n)], top, 6, { size: .3, speed: 1.1, up: 3.3, from: .16, g: 6.4, life: 1.5, spin: 7, dir: V(.35, 0, .5) }); fx.burst('crumb', top, 12, { col: ['#ffd27a', '#e39a2c'], size: .022, speed: 1.2, up: 2.4, from: .2, g: 6 });
    }, this, PACK); this.poke?.(P);
  }
  // One touch on a piece of food: its sound, and what flies off it. juice: [kind, colours, how many, how big]
  bits(p, x, sound, juice, o) { const { fx, sfx } = this.app; [].concat(sound).forEach((k, i) => sfx.play(k, { pan: x, at: i * .03, ...o })); if (juice) { const [kind, col, n = 12, size = .035] = juice; fx.burst(kind, p, n, { col, size, speed: 1.5, up: 1.4, from: .08, g: 5 }); } }
  build() {} step() {}
}

/* 1. Three cheese: molten goo */
const FLOOR = { envMapIntensity: .5, specularIntensity: .3, clearcoat: .3, roughness: .3 };
const POOL = 'vec3 W(vec2 q){ float x=(q.x-.5)*18., z=mix(4.,-8.,q.y)+max(0.,.06-q.y)*900.; float d=distance(vec2(x,z),uP.xz); float y=uY+.05*sin(x*1.2+uTime)+.035*sin(z*1.3+uTime*1.1+x*.6)+.07*sin(d*4.6-uTime*3.4)*exp(-d*.7); for(int i=0;i<7;i++){ float f=float(i); float T=uTime*.32+H(f); float k=fract(T); vec2 c=vec2(H(f+floor(T))*11.-5.5,H(f*3.+floor(T))*5.-3.5); float g=length(vec2(x,z)-c); float gg=clamp(1.-g*g*1.7,0.,1.); y+=.2*sin(k*3.14159)*gg*gg; } return vec3(x,y,z); }';
const cheeseGoo = () => phys({ color: '#ffb21c', roughness: .2, clearcoat: 1, clearcoatRoughness: .12, emissive: '#e06a00', emissiveIntensity: .16 });
class Cheese extends World {
  build(app) {
    const goo = cheeseGoo, g = this.group; this.T = { value: 0 }; this.G = { value: 0 }; this.P = { value: V() };
    g.add((this.bg = backdrop(colU({ a: '#ffd65a', b: '#ff9410' }), 'float r=length(p-vec2(-.35,.05)); c=mix(a,b,smoothstep(.1,1.7,r)); c*=1.+.05*smoothstep(-.02,.02,sin(atan(p.y-.05,p.x+.35)*14.+uT*.1));')));
    g.add(surface(goo(), { uTime: this.T, uG: this.G }, 'vec3 W(vec2 q){ float x=(q.x-.5)*13.*(1.+4.*pow(abs(q.x-.5)*2.,8.)),v0=1.-q.y,v=max(0.,(v0-.1)/.9); float L=.72+.2*sin(x*1.1+1.)+.08*sin(x*3.1),tip=0.; for(int i=0;i<11;i++){ float f=float(i); float xi=-6.+f*1.2+.45*sin(f*7.3); float g=exp(-pow((x-xi)/(.17+.09*H(f)),2.)); L+=g*(.35+1.25*H(f+3.))*uG*(.86+.14*sin(uTime*.7+f)); tip+=g; } float z=-2.1+.34*sqrt(max(0.,1.-pow(v,9.)))+tip*.17*smoothstep(.5,.88,v)*(1.-smoothstep(.93,1.,v)); return vec3(x,2.85-v*L+max(0.,.1-v0)*60.,z); }', 340, 66));
    const fl = goo(); fl.color.set('#f59200'); Object.assign(fl, FLOOR); fl.emissiveIntensity = .1; g.add(surface(fl, { uTime: this.T, uP: this.P, uY: { value: -1.95 } }, POOL, 220, 130));
    // Strings hang from the curtain to the pool. They catch the chip as it comes out of the bag; the last three let go when it leaves
    this.str = new Strings(g, faced(goo()), [[-.42, 1.15, .1, -.4, -.85, -.13, .52], [-.27, .5, -.1, -.15, -.52, -.21, -.02], [-.13, .85, 0, -.36, -.1, -.17, .03], [.04, 1.5, .06, .12, -.22, -.09, .56], [.17, .45, -.12, .02, .5, -.2, 0], [.29, .8, -.05, .55, .28, -.15, -.04], [.43, 1.05, .08, .5, .95, -.11, .5]].map(([dx, w, dz, up, dn, low, high]) => ({ dx, w, dz, up, dn, low, high })), (snap) => app.sfx.play(snap ? 'snap' : 'squish'));
    this.dr = new Drift(g, serve(['emmental', 'edam', 'camembert', 'emmental', 'edam'], edible(.4, .35, { emissive: '#c46a00', emissiveIntensity: .06 })), [[-3.35, -.75, -.9, .78, 1.2, [.5, -.5, .12]], [.75, 1.2, -1.5, .8, 1.6, [.55, 3.5, -.2]], [1.85, -1.4, -.2, .85, 1.7, [.75, .9, .1]], [3.45, 1.15, -2.2, .95, 1.1, [.45, -.9, .1]], [-1.75, -1.5, .7, .62, 1.9, [.6, 3.0, .15]]], 3);
  }
  poke(P) { const Y = ['#ffc02e', '#ff9d0a', '#ffdf73']; this.dr.touch(P, this.app, (i, p, c, x) => this.bits(p, x, ['squish', 'pop'], ['crumb', Y, 14, .04])); P.plane(-1.95, (p, x) => this.bits(p, x, ['blub', 'squish'], ['drop', Y, 14, .06]), 'pool', (p) => p.z > -7 && p.z < 4); }
  step(l, dt, t, c) {
    this.T.value = t; this.G.value = lerp(.25, 1.1, sseg(l, -.2, .8)); this.P.value.copy(c.group.position); this.dr.update(l, t, this.app.hot); const F = this.app.flavors.flight(); if (F !== this.F) { this.F = F; this.str.hang(F.point, F.S1, ...(this.app.eng.portrait ? [.5, .5] : [])); /* on a phone they pass beside the pack, not through it */ } this.str.step(dt, t, l, c, F.hit);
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
    this.clouds = [[-3.2, 1.7, -3.6, 1], [1.2, 2.15, -4, .8], [4.1, 1.35, -3.6, 1]].map(([x, y, z, s]) => { const c = new THREE.Group(); c.position.set(x, y, z); c.scale.setScalar(s); [[0, 0, .42], [.45, -.06, .32], [-.46, -.08, .3], [.12, .2, .3]].forEach(([a, b, r]) => ball('#fdf8ec', a, b, 0, r, r * .85, r * .6, c)); g.add(c); return c; });
    this.sun = new THREE.Group(); this.sun.position.set(2.6, 1.75, -4.6); ball('#ffc928', 0, 0, 0, .5, .5, .22, this.sun); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, m = ball('#ff9f1e', Math.cos(a) * .74, Math.sin(a) * .74, 0, .17, .065, .07, this.sun); m.rotation.set(0, 0, a); } g.add(this.sun);
    for (let i = 0; i < 7; i++) { const m = new THREE.Mesh((this.pg ||= lump(new THREE.CapsuleGeometry(.075, .62, 6, 14), .05, 4)), mat('#c98a4c')); m.position.set(1.0 + i * .52, -1.28 + Math.sin(i) * .04, -1.35); m.rotation.z = Math.sin(i * 5) * .08; m.castShadow = true; g.add(m); } [-1.12, -1.4].forEach((y) => { const m = new THREE.Mesh(lump(new THREE.CapsuleGeometry(.05, 3.6, 6, 12), .04, 3), mat('#b5763c')); m.rotation.z = Math.PI / 2; m.position.set(2.6, y, -1.27); m.castShadow = true; g.add(m); });
    const clay = std({ vertexColors: true, roughness: .86, normalMap: N, normalScale: new THREE.Vector2(.5, .5), envMapIntensity: .35 }), put = (k, x, y, z, sc, ry = 0, par = g) => { const m = new THREE.Mesh(food(k), clay); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(sc); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
    put('coop', 3.35, -.75, -2.3, .92, -.45); put('tree', -3.5, -.75, -2.1, .85); put('tree', -2.5, -1.05, -2.7, .55, 2); put('tree', 4.6, -.55, -3.2, .8, 1);
    const hen = (this.hen = new THREE.Group()); g.add(hen); hen.scale.setScalar(.8); put('hen', 0, 0, 0, 1, 0, hen); this.head = new THREE.Group(); this.head.position.set(.42, .42, 0); hen.add(this.head); put('henHead', 0, .1, 0, 1, 0, this.head);
    this.legs = [-.1, .14].map((x, i) => { const L = new THREE.Mesh(lump(new THREE.CapsuleGeometry(.035, .3, 5, 10), .02, 6), mat('#f29a1c')); L.position.set(x, -.58, i ? .1 : -.1); hen.add(L); ball('#f29a1c', x + .06, -.76, i ? .1 : -.1, .1, .035, .07, hen); return L; });
    this.chicks = [0, 1, 2].map(() => { const c = new THREE.Group(); put('chick', 0, 0, 0, .72, 0, c); g.add(c); return c; });
    this.dr = new Drift(g, serve(['rosemary', 'garlic', 'rosemary', 'garlic'], clay), [[-3.25, .75, -.6, .8, 1.5, [.3, 0, .6]], [.62, 1.35, -.8, .7, 1.9, [.4, 0, -.3]], [.5, -.95, .9, .62, 2.2, [.2, 0, -.8]], [-3.0, -.55, .5, .6, 1.8, [.3, 0, .3]]], 8);
  }
  step(l, dt, t) {
    const n = Math.floor(t * 9), T = n / 9, j = (k) => (Math.sin(n * 12.9 + k * 78.2) * 43758.5 % 1) * .02; this.N.offset.set(n * .37 % 1, n * .61 % 1); this.N2.offset.set(n * .13 % 1, n * .29 % 1); const w = clamp(l + .1, 0, 1);
    this.hen.position.set(lerp(3.1, 1.75, sseg(l, -.2, .35)), -1.02 + Math.abs(Math.sin(T * 5)) * .05, .15); this.hen.rotation.set(j(1), Math.PI + .5 + j(2), j(3)); const pk = Math.max(0, Math.sin(T * 1.7)) ** 6; this.head.rotation.z = -pk * 1.1 + Math.sin(T * 5) * .1; this.legs.forEach((L, i) => (L.rotation.z = Math.sin(T * 5 + i * 3.14) * .35));
    this.chicks.forEach((c, i) => { c.position.set(this.hen.position.x + .72 + i * .38, -1.5 + Math.abs(Math.sin(T * 7 + i)) * .08, .5 + (i % 2) * .22); c.rotation.set(j(i), Math.PI + .3, j(i + 4)); }); this.clouds.forEach((c, i) => { c.rotation.z = Math.sin(T * .6 + i) * .04; }); this.sun.rotation.z = T * .25; this.dr.update(l, T, this.app.hot);
    // Clay jumps on nines too
    this.pets ||= [[this.hen, .8], ...this.chicks.map((c) => [c, 1]), ...this.clouds.map((c) => [c, c.scale.x]), [this.sun, 1]].map(([o, s]) => ({ o, s, kick: new Kick(), y: o.position.y }));
    this.pets.forEach((c, i) => { if (c.kick.still && !c.moved) return; const k = c.kick.at(T), { o, s } = c; c.moved = !c.kick.still; if (i > 3) o.position.y = c.y; o.position.y += k.y; if (i < 4) o.rotation.y += k.turn; else if (i === 7) o.rotation.z += k.turn; o.scale.set(s * (1 + k.sq), s * (1 - k.sq), s * (1 + k.sq)); });
  }
  poke(P) {
    const { app } = this, up = V(0, 0, 0), w = (this.w ||= V()), pet = (i, dy, r, sound, juice, o) => { const c = this.pets[i]; P.ball(c.o.getWorldPosition(w).setY(w.y + dy), r, (p, x) => { c.kick.hit(app.T, up, { sq: .2, ...o }); this.bits(p, x, sound, juice); }, c); };
    this.dr.touch(P, app, (i, p, c, x) => this.bits(p, x, i % 2 ? ['pop', 'tick'] : 'foil', ['crumb', i % 2 ? ['#fff6e2', '#d9c7a4'] : ['#3f8a3a', '#6fb04a'], 10, .035])); if (!this.pets) return;
    pet(0, .05, .62, 'cluck', ['crumb', ['#fffaf0', '#ffffff', '#ffd9a8'], 12, .045], { hop: .55, turn: 1 }); [1, 2, 3].forEach((i) => pet(i, 0, .24, 'peep', ['crumb', ['#ffd83a', '#ffb91f'], 7, .025], { hop: .4, turn: -1 })); [4, 5, 6].forEach((i) => pet(i, 0, .55, ['boing', 'pop'], null, { sq: .3 })); pet(7, 0, .62, 'boing', ['crumb', ['#ffc928', '#ff9f1e'], 10, .05], { turn: 1 });
  }
}

/* 3. Ketchup: liquid, real merging blobs */
// A splash caught in the air: a thin wall of sauce that ends in heavy round drops. Up the outside, over the lip, down the inside
const CROWN = /* glsl */`vec3 W(vec2 q){ float a=q.x*6.28318, s=q.y, u=s<.4?s/.4:s>.6?(1.-s)/.4:1., f=s<.4?0.:s>.6?3.14159:3.14159*(s-.4)/.2;
  float t=pow(.5+.5*cos(a*9.+sin(a*2.)*.8+sin(a*3.)*.4),1.25), h=uH*(.42+t*(.6+.26*sin(a*3.+1.)+.05*sin(uTime*1.7+a*5.)));
  float r=.62+.16*uH+(u*u*.5+.04*sin(uTime*1.4+a*4.)*u)*uH*(.7+.45*t), sl=u*uH*(.7+.45*t)/max(h,.05); vec2 T=normalize(vec2(sl,1.)), N=vec2(T.y,-T.x);
  float th=mix(.075,.022,smoothstep(0.,.55,u))+smoothstep(.74,1.,u)*(.02+.075*t); vec2 c=vec2(r,u*h-.05)+(cos(f)*N+sin(f)*T)*th*min(1.,uH*3.);
  return vec3(cos(a)*c.x,c.y,-sin(a)*c.x*.8); }`;
const tear = () => { const g = new THREE.SphereGeometry(1, 32, 24), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = y > 0 ? 1 - .55 * y * y : 1; P.setXYZ(i, P.getX(i) * k, y > 0 ? y * 1.55 : y, P.getZ(i) * k); } g.computeVertexNormals(); return g; };
class Sauce extends World {
  build() {
    const g = this.group, red = () => phys({ color: '#c90a06', roughness: .07, clearcoat: 1, clearcoatRoughness: .04, emissive: '#5a0000', emissiveIntensity: .3 }); this.T = { value: 0 }; this.P = { value: V() };
    g.add((this.bg = backdrop(colU({ a: '#ff5a3a', b: '#8d0605' }), 'float r=length(p-vec2(-.35,.1)); c=mix(a,b,smoothstep(0.,1.6,r));')));
    this.mc = new MarchingCubes(58, red(), false, false, 90000); this.mc.scale.setScalar(2.15); this.mc.frustumCulled = false; this.mc.isolation = 70; this.mc.castShadow = false; g.add(this.mc);
    g.add(surface(Object.assign(red(), FLOOR), { uTime: this.T, uP: this.P, uY: { value: -1.95 } }, POOL, 220, 130)); const cr = red(); cr.side = THREE.DoubleSide; this.H = { value: 0 }; this.crown = surface(cr, { uTime: this.T, uH: this.H }, CROWN, 360, 44); g.add(this.crown);
    this.fr = new Drift(g, serve(['tomato', 'tomatoHalf', 'tomato', 'tomatoHalf', 'basil'], edible(.2, .9)), [[-3.3, -.7, -.8, .85, 1.3, [.35, 0, .2]], [.72, 1.25, -1, .78, 1.7, [.95, 0, .25]], [3.3, 1.3, -1.9, .8, 1.1, [.3, 1, -.3]], [2.0, -1.2, .2, .8, 1.9, [1.0, .5, -.2]], [-3.2, 1.15, -.6, .7, 1.6, [.2, .2, .7]]], 5);
    this.dr = new Drift(g, (i, r) => { const m = new THREE.Mesh((this.sg ||= tear()), this.dm ||= red()); m.scale.setScalar(.05 + r() * .12); return m; }, Array.from({ length: 13 }, (_, i) => [Math.sin(i * 7.7) * 3.7, Math.cos(i * 4.1) * 1.7, -1.6 + (i % 5) * .7, 1, 1 + (i % 4) * .6]), 6);
    this.pump = new Kick(); this.b = Array.from({ length: 9 }, (_, i) => ({ a: i * 2.4, r: .19 + (i % 3) * .035, w: .42 + (i % 4) * .13, y: (i % 5 - 2) * .045, s: .24 + (i % 3) * .1 }));
  }
  step(l, dt, t, c) {
    this.T.value = t; const p = c.group.position; this.P.value.copy(p); this.dr.update(l, t, this.app.hot); this.fr.update(l, t, this.app.hot); this.H.value = sseg(l, .02, .3) * (1 - sseg(l, .5, .8) * .75) + this.pump.at(t).y; this.crown.visible = this.H.value > .01; this.crown.position.set(p.x, -1.9, p.z - 1.15); this.mc.position.set(p.x, p.y, p.z - .55); this.mc.reset(); const sp = sseg(l, -.2, .25), out = 1 + sseg(l, .55, .95) * .5;
    for (const b of this.b) { const a = b.a + t * b.w + l * 3, R = lerp(.02, b.r, sp) * out; this.mc.addBall(.5 + Math.cos(a) * R * 1.25, .5 + Math.sin(a * 1.0) * R + b.y + Math.sin(t * 1.3 + b.a) * .03, .5 + Math.sin(a * .7 + b.a) * .1, b.s * lerp(.5, 1, sp), 12); }
    this.mc.addBall(.5, .5 + Math.sin(t) * .02, .42, .42 * sp, 12); this.mc.update();
  }
  poke(P) {
    const R = ['#e0120a', '#b00804', '#ff3a20']; this.fr.touch(P, this.app, (i, p, c, x) => (i === 4 ? this.bits(p, x, 'foil', ['crumb', ['#2f8a2c', '#58b53e'], 8, .03], { g: .6 }) : this.bits(p, x, ['smack', 'blub'], ['drop', R, 18, .05]))); this.dr.touch(P, this.app, (i, p, c, x) => this.bits(p, x, 'blub', ['drop', R, 6, .035]));
    P.plane(-1.95, (p, x) => { this.pump.hit(this.app.T, V(0, 1, 0), { push: .42 }); this.bits(p, x, 'splash', ['drop', R, 22, .07], { g: .8 }); }, 'pool', (p) => p.z > -7 && p.z < 4);
  }
}

/* 4. Pizza: pop-art comic */
class Comic extends World {
  build() {
    const g = this.group; g.add((this.bg = backdrop(colU({ a: '#17a3d6', b: '#0c6fa6', y: '#ffd21a', uC: new THREE.Vector2() }), `vec2 q=p-uC; float r=length(q); float ring=step(.5,fract(r*2.1-uT*.18)); c=mix(a,b,ring); float an=atan(q.y,q.x); float bl=step(r,.98+.13*(abs(fract(an*2.2282)-.5)*4.-1.)); float bk=step(r,1.03+.14*(abs(fract(an*2.2282)-.5)*4.-1.)); c=mix(c,vec3(.003,.006,.04),bk); c=mix(c,y,bl);
      vec2 d=mat2(.7071,-.7071,.7071,.7071)*p*24.; float dt=length(fract(d)-.5); float s=mix(.05,.46,clamp(.55-p.y*.55+(bl>.5?-.25+r*.5:0.),0.,1.)); vec3 dc=bl>.5?vec3(1.,.28,.01):vec3(.004,.05,.17); c=mix(c,dc,step(dt,s)*(bl>.5?.75:.5));`)));
    const L = this.L = ['slice', 'tomato', 'mushroom', 'slice', 'olive', 'mushroom', 'basil', 'oliveSprig', 'slice', 'basil', 'oliveRing', 'oliveRing'];
    this.dr = new Drift(g, (i) => { const o = toon(food(L[i]), L[i].startsWith('olive') || L[i] === 'basil' ? .02 : .027); return L[i] === 'slice' ? inked(o, [...PEP.map(([x, y]) => [x, y, .1, .164, .017]), ...OLI.map(([x, y]) => [x, y, .115, .092, .013])]) : o; }, [[-3.35, .9, -1.4, 1, 1.3, [.1, .3, .5]], [-3.25, -1.0, -.5, .8, 1.7, [.3, 0, .2]], [.72, 1.25, -1.2, .95, 1.5, [.1, .2, -.3]], [3.2, 1.15, -1.9, .9, 1.2, [.1, -.4, -.5]], [1.12, -.3, .7, .82, 2, [.62, 0, -.42]], [-2.12, -1.5, .3, .8, 1.8, [.1, .35, -.35]], [1.45, -1.4, -.4, .8, 1.9, [.1, .2, -.9]], [2.7, -1.45, -.1, .9, 1.6, [.1, -.15, -.1]], [-1.6, 1.75, -1.9, .72, 1.1, [.1, .1, 2.4]], [2.2, 1.7, -1.6, .8, 1.3, [.1, 0, .8]], [-.95, -1.5, 1, .5, 2.4, [1.15, 0, .35]], [1.5, .62, .2, .5, 1.6, [1.1, 0, -.5]]], 12);
  }
  step(l, dt, t, c) { const { eng } = this.app; const q = this.app.flavors.rest(3); this.bg.material.uniforms.uC.value.set(lerp(q.x, c.s.x, .2) * eng.aspect, lerp(q.y, c.s.y, .2) + this.off); this.dr.update(l, Math.floor(t * 14) / 14, this.app.hot); if (this.app.eng.portrait !== this.pt) { this.pt = this.app.eng.portrait; const o = this.dr.a[4]; [o.x, o.y] = this.pt ? [-.45, -1.0] : [1.12, -.3]; /* a phone has no room beside the chip, so the olive goes under it */ } }
  poke(P) {
    const X = { slice: [['smack', 'squish'], ['drop', ['#ffc21a', '#e0301a'], 14, .045]], tomato: [['smack', 'blub'], ['drop', ['#ff2a12', '#c40d06'], 16, .045]], mushroom: [['boing'], ['crumb', ['#fff3df', '#c98a52'], 10, .04]], basil: [['foil'], ['crumb', ['#1f9a2e', '#0e5c1c'], 10, .03]], olive: [['pop', 'smack'], ['drop', ['#a6cf1e', '#ff3a22'], 14, .04]], oliveSprig: [['foil', 'pop'], ['crumb', ['#1f8a2a', '#3a1a55', '#a6cf1e'], 14, .03]], oliveRing: [['pop', 'blub'], ['drop', ['#5a3a86', '#2b1246'], 10, .035]] };
    this.dr.touch(P, this.app, (i, p, c, x) => this.bits(p, x, ...X[this.L[i]]));
  }
}

/* 5. Rotisserie: chrome, coals and slow motion */
class Rotisserie extends World {
  build(app) {
    const g = this.group, { lib } = app; g.add((this.bg = backdrop(colU({ a: '#8a3a14', b: '#1a0906' }), 'float r=length((p-vec2(-.2,-.9))*vec2(.7,1.)); c=mix(a,b,smoothstep(0.,1.55,r)); c*=.92+.08*sin(uT*3.1+p.x*2.);')));
    this.coil = new THREE.MeshBasicMaterial({ toneMapped: false }); const cg = new THREE.CapsuleGeometry(.045, 9, 6, 12); cg.rotateZ(Math.PI / 2); this.cb = [];[-1.5, -.86, -.22, .42, 1.06, 1.7].forEach((y) => { const m = new THREE.Mesh(cg, this.coil.clone()); m.position.set(0, y, -3.4); g.add(m); this.cb.push(m); }); const cage = new THREE.InstancedMesh(new THREE.CylinderGeometry(.018, .018, 4.6, 8), std({ color: '#8d9099', metalness: 1, roughness: .3 }), 15), mx = new THREE.Matrix4(); for (let i = 0; i < 15; i++) cage.setMatrixAt(i, mx.makeTranslation(-4.6 + i * .66, 0, -3.1)); g.add(cage);
    // The spit: a twisted square bar with a point, resting in the fork of a stand. Its own axis is x
    const chrome = std({ color: '#dfe2e8', metalness: 1, roughness: .2, envMapIntensity: 1.9 }), dark = std({ color: '#6d6a6c', metalness: 1, roughness: .42, envMapIntensity: 1.2 }), add = (geo, par, mat = chrome) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
    this.spit = new THREE.Group(); g.add(this.spit); this.bar = new THREE.Group(); this.spit.add(this.bar); this.steel = add(new THREE.BufferGeometry(), this.bar);
    const collar = (this.collar = [0, 0, 0].map(() => add(new THREE.CylinderGeometry(.115, .115, .07, 28).rotateZ(Math.PI / 2), this.bar))); collar.forEach((m) => { const b = add(new THREE.CylinderGeometry(.022, .022, .13, 12), m); b.position.y = .13; });
    this.stand = new THREE.Group(); g.add(this.stand); add(new THREE.TorusGeometry(.1, .026, 10, 28, Math.PI).rotateZ(Math.PI), this.stand, dark); [-.1, .1].forEach((x) => (add(new THREE.CapsuleGeometry(.026, .1, 6, 12), this.stand, dark).position.set(x, .05, 0))); add(new THREE.CylinderGeometry(.032, .04, 3, 14).translate(0, -1.6, 0), this.stand, dark);
    const rm = lib.mat.clone(); rm.color.set('#e6ad72'); rm.envMapIntensity = 1; rm.roughness = .42; this.rings = [0, 1.3].map((o) => { const m = add(lib.geoHi.ring, g, rm); m.userData = { o, a: 0, v: 0 }; return m; });
    const glaze = edible(.34, .55, { envMapIntensity: .3 }); this.roast = new THREE.Group(); this.roast.position.set(2.05, -1.28, -.75); const bird = new THREE.Mesh(food('roast'), glaze); bird.castShadow = bird.receiveShadow = true; const skewer = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 12, 16), chrome); skewer.rotation.z = Math.PI / 2; this.roast.add(bird, skewer); [-1, 1].forEach((s) => { const f = new THREE.Group(); f.position.x = s * .92; f.scale.x = -s; f.userData.s = s; (this.forks ||= []).push(f); add(new THREE.CylinderGeometry(.09, .09, .1, 22).rotateZ(Math.PI / 2), f); [-1, 1].forEach((k) => { add(new THREE.CapsuleGeometry(.02, .2, 6, 10), f).position.y = k * .12; const p = add(new THREE.CapsuleGeometry(.02, .36, 6, 10).rotateZ(Math.PI / 2), f); p.position.set(.19, k * .24, 0); }); this.roast.add(f); }); g.add(this.roast);
    this.dr = new Drift(g, serve(['rosemary', 'garlic', 'rosemary'], edible(.5, .3)), [[-3.2, 1.2, -.7, .85, 1.5, [.3, 0, .7]], [.72, 1.3, -.8, .7, 1.7, [.4, 0, -.4]], [.55, -.75, .9, .62, 2.1, [.2, 0, -.9]]], 6); this.fat = new THREE.InstancedMesh(tear(), phys({ color: '#ffb84a', roughness: .1, clearcoat: 1, emissive: '#c45a08', emissiveIntensity: .5 }), 9); this.fat.frustumCulled = false; g.add(this.fat);
    // Fat swells under the meat, lets go, and flares up where it hits the coals
    this.drops = Array.from({ length: 9 }, (_, i) => ({ i, src: i % 5, on: -i * .37, p: V(), v: 0, s: .034 + (i % 3) * .007 })); this.flares = Array.from({ length: 5 }, () => { const u = { uT: { value: 0 }, uK: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(.5, .8).translate(0, .4, 0), flameMat(u)); m.visible = false; m.renderOrder = 3; g.add(m); return { m, u, a: 0 }; }); this.nf = 0;
    const r = rng(4), coals = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.3, 0), std({ color: '#241512', roughness: 1, emissive: '#ff4a0a', emissiveIntensity: .2, flatShading: true }), 70), q = new THREE.Quaternion(), c = new THREE.Color(); for (let i = 0; i < 70; i++) { coals.setMatrixAt(i, mx.compose(V((r() - .5) * 10, -2.02 + r() * .16, -3 + r() * 5), q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, 0)), V(1, .7, 1).multiplyScalar(.7 + r() * .7))); coals.setColorAt(i, c.setScalar(.4 + r())); } coals.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float dn=clamp(.62-.62*normal.y,0.,1.); totalEmissiveRadiance*=.05+5.*dn*dn; }'); }; coals.material.customProgramCacheKey = () => 'coal'; this.coals = coals; g.add(coals); this.sparks = embers(260); g.add(this.sparks.m);
  }
  step(l, dt, t, c) {
    const { flavors, eng, sfx } = this.app, R = flavors.spit(), q = R.tilt(clamp(l, 0, .9)), mx = (this.mx ||= new THREE.Matrix4()), X = (this.X ||= V()).set(...R.dir(q)), Y = (this.Y ||= V()).set(...R.nor(q)), Z = (this.Z ||= V()).crossVectors(X, Y), Q = (this.Q ||= new THREE.Quaternion()), v = (this.v ||= V()), one = (this.one ||= V()); if (R !== this.R) { this.R = R; this.forge(R); }
    this.front = eng.portrait ? -.45 : 1.5; // the pack stands in front of the spit when there is room beside it
    if (eng.portrait) { this.roast.position.set(-.42, -1.42, -.75); this.roast.children[0].scale.setScalar(.72); this.forks.forEach((f) => { f.position.x = f.userData.s * .66; f.scale.set(-f.userData.s * .72, .72, .72); }); } else { this.roast.position.set(2.05, -1.28, -.75); this.roast.children[0].scale.setScalar(1); this.forks.forEach((f) => { f.position.x = f.userData.s * .92; f.scale.set(-f.userData.s, 1, 1); }); }
    { const k = (this.roll ||= new Kick()).at(t); this.roast.rotation.set(t * .55 + l * 3 + k.turn, 0, .04 + k.y); this.roast.position.y += k.y; } this.dr.update(l, t, this.app.hot); this.cb.forEach((m, i) => m.material.color.set('#ff6a16').multiplyScalar(.72 + .22 * Math.sin(t * 1.6 + i * 1.1))); this.coals.material.emissiveIntensity = .16 + .07 * Math.sin(t * 2.3); this.sparks.set(t, .75, eng.dpr);
    this.spit.position.set(...R.pivot); this.spit.quaternion.setFromRotationMatrix(mx.makeBasis(X, Y, Z)); this.turn = (this.turn || 0) + dt * .8 + (l - (this.pl ?? l)) * 5; this.bar.rotation.x = this.turn; this.stand.position.set(...R.pivot); this.stand.rotation.y = Math.PI / 2 - Math.atan2(R.sy, R.cy);
    // Every other ring hangs by its inner edge and swings when the bar moves under it
    const acc = clamp((q - (this.pq ?? q)) / Math.max(dt, .001), -6, 6); this.pq = q; this.rings.forEach((m, i) => { const u = m.userData; for (let n = 0; n < 4; n++) { u.v += (-70 * (u.a - (R.LEAN * q)) - 2.4 * u.v + acc * 5) * dt / 4; u.a += u.v * dt / 4; } const b = u.a + .03 * Math.sin(t * 1.7 + u.o), c = R.hang(R.slots[i], q, b, RING.R * R.S, RING.t * R.S); m.position.set(...c); m.scale.setScalar(R.S); m.quaternion.copy(R.attitude(b, t * .35 + u.o + l * 2, Q)); });
    for (const d of this.drops) { const at = d.src < 2 ? v.copy(this.rings[d.src].position).setY(this.rings[d.src].position.y - (RING.R + RING.t) * R.S) : v.copy(this.roast.position).add(one.set((d.src - 3) * .42 + (d.i % 2) * .16, -.44, .04)); d.on += dt; const grow = clamp(d.on / 1.3); if (d.on < 1.3) { d.p.copy(at); d.p.y -= d.s * grow * .7; d.v = 0; } else { d.v += 9 * dt; d.p.y -= d.v * dt; if (d.p.y < -1.86) { this.flare(d.p); d.on = -.3 - Math.random() * 1.6; } } const k = d.on < 0 ? 0 : d.s * grow; this.fat.setMatrixAt(d.i, mx.compose(d.p, Q.identity(), one.set(k, k * (1 + Math.min(.7, d.v * .16)), k))); } this.fat.instanceMatrix.needsUpdate = true;
    for (const f of this.flares) if (f.m.visible) { f.a += dt; const k = Math.min(1, f.a * 9) * Math.exp(-f.a * 3.4); f.u.uT.value = t + f.o; f.u.uK.value = clamp(k * 1.6); f.m.scale.set(.5 + k * .7, .3 + k * 1.1, 1); if (f.a > 1.1) f.m.visible = false; }
    if (this.pl != null) { const past = (f0) => this.pl < f0 && l >= f0; if (past(R.land)) sfx.play('clink'); if (past(R.off - .06)) sfx.play('scrape', { pan: .3 }); if (past(R.off + .03)) sfx.play('swish', { g: .7 }); } this.pl = l;
  }
  poke(P) {
    const { app } = this, { sfx, fx } = app, w = (this.w ||= V()); this.dr.touch(P, app, (i, p, c, x) => this.bits(p, x, i === 1 ? ['pop', 'tick'] : 'foil', ['crumb', i === 1 ? ['#fff6e2', '#e0c9a0'] : ['#3a7a34', '#5a9a44'], 10, .03]));
    this.rings.forEach((m, i) => P.ball(m.position, .56 * m.scale.x, (p, x) => { m.userData.v += (x < 0 ? -1 : 1) * 9; this.bits(p, x, ['crunch', 'clink'], ['crumb', ['#e6ad72', '#b56a26'], 14, .03]); }, m)); P.ball(this.roast.position, this.app.eng.portrait ? .5 : .72, (p, x) => { this.roll.hit(app.T, V(0, 1, 0), { push: .12, turn: 1 }); this.bits(p, x, ['smack', 'sizzle'], ['drop', ['#ffb84a', '#e8871c'], 16, .035]); }, this.roast);
    P.plane(-1.86, (p, x) => { this.flare(p); this.flare(p.clone().add(V(.24, 0, .1))); sfx.play('whoomp', { pan: x, g: .5, rate: 1.3 }); fx.burst('crumb', p, 14, { col: ['#ffb14a', '#ff6a1a'], size: .016, speed: .9, up: 3, g: 1.5, life: 1.1 }); }, 'coals', (p) => p.z > -3.2 && p.z < 2.2);
  }
  flare(p) { const f = this.flares[this.nf = (this.nf + 1) % this.flares.length]; f.a = 0; f.o = p.x * 7; f.m.position.set(p.x, -1.98, p.z); f.m.visible = true; if (this.pl > -.2 && this.pl < .8) this.app.sfx.play('sizzle', { g: .7, pan: p.x / 3.6 }); }
  // The bar is cut to the length the ride was worked out for
  forge(R) {
    const k = R.S / 1.19, a = -5.6 * k, b = R.tip + R.piv, n = 220, geo = new THREE.BoxGeometry(b - a, 1, 1, n, 4, 4), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + (a + b) / 2, w = x * 7.5 / k, e = clamp((b - x) / (.34 * k)), r = ROD * 1.5 * Math.pow(e, .6), y = P.getY(i), z = P.getZ(i), m = Math.max(Math.abs(y), Math.abs(z)), h = Math.hypot(y, z) || 1, q = lerp(m / h, 1, .16) * r; P.setXYZ(i, x, (y * Math.cos(w) - z * Math.sin(w)) * q, (y * Math.sin(w) + z * Math.cos(w)) * q); } geo.computeVertexNormals(); this.steel.geometry.dispose(); this.steel.geometry = geo;
    R.slots = [-2.7, -3.72].map((s) => s * k); this.collar.forEach((m, i) => { m.position.x = R.piv + [-R.t - .035, R.slots[0] + .24 * k, R.slots[1] + .24 * k][i]; m.scale.setScalar(k); });
    }
}

/* 6. Kornix 3D: everything is cubes */
class Voxels extends World {
  build() {
    const g = this.group, S = .3, C = [], r = rng(15), add = (x, y, z, col, d = r() * .5) => C.push({ x, y, z, col: new THREE.Color(col), d }); g.add((this.bg = backdrop(colU({ a: '#0b8f56', b: '#ffd45a' }), 'float y=floor(p.y*13.)/13.; c=mix(b,a,smoothstep(-.35,.75,y));')));
    const H = (x, z) => Math.round(1.5 * Math.sin(x * .32 + 1) + 1.3 * Math.sin(z * .5 + x * .16) + (z > 7 ? (z - 7) * .9 : 0)); for (let z = 0; z < 15; z++) for (let x = -19; x <= 19; x++) { const h = H(x, z), y = -7.6 + h * .5; add(x, Math.round(y), 3 - z, ['#e2571f', '#ef7a2a', '#d2431a', '#f59a3a'][Math.abs(x * 3 + z * 5 + h) % 4], Math.hypot(x, z) * .02 + r() * .12); }
    const cactus = (x, z, h) => { const y0 = Math.round(-7.6 + H(x, 3 - z) * .5) + 1; for (let i = 0; i < h; i++) add(x, y0 + i, z, i % 2 ? '#1f8f45' : '#27a852'); for (const [s, a, b] of [[-1, 2, 2], [1, 3, 3]]) { add(x + s, y0 + a, z, '#1f8f45'); add(x + s * 2, y0 + a, z, '#27a852'); for (let i = 1; i <= b; i++) add(x + s * 2, y0 + a + i, z, i % 2 ? '#1f8f45' : '#27a852'); } add(x, y0 + h, z, '#ff4fa0'); }; cactus(-12, -3, 7); cactus(1, -9, 6); cactus(14, -9, 5); cactus(6, -2, 4);
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < 5.2) add(13 + x, 11 + y, -38, Math.hypot(x, y) < 3.6 ? '#ff5a2a' : '#ff3a1e', .2 + r() * .3); for (const [cx, cy, n] of [[-9, 8, 5], [1, 9, 4], [14, 7, 4]]) for (let i = 0; i < n; i++) { add(cx + i, cy, -9, '#fff8e8'); if (i > 0 && i < n - 1) add(cx + i, cy + 1, -9, '#fff8e8'); }
    const vm = std({ roughness: .6, envMapIntensity: .45 }), h = .075, bx = new THREE.BoxGeometry(h * .98, h * .98, h * .98), L = ['chili', 'hat', 'cob', 'bottle', 'tomato', 'chili'];
    this.dr = new Drift(g, (i) => { const a = spill(L[i], h), m = new THREE.InstancedMesh(bx, vm, a.length), M = new THREE.Matrix4(), c = new THREE.Color(); a.forEach((q, j) => { m.setMatrixAt(j, M.makeTranslation(q.x, q.y, q.z)); m.setColorAt(j, c.setRGB(...q.c).multiplyScalar(.88 + r() * .24)); }); m.frustumCulled = false; const o = new THREE.Group(); o.add(m); return o; }, [[-3.2, .85, -.5, 1, 1.5, [.2, .3, .4]], [.75, 1.35, -1, .8, 1.5, [.45, 0, -.2]], [.62, -.75, .7, .62, 2, [.2, 0, .6]], [3.3, -.95, -.6, .9, 1.4, [.15, 0, -.22]], [-3.2, -.95, .1, .8, 1.8, [.4, 0, .1]], [3.3, 1.35, -1.6, .85, 1.2, [.1, .5, -.6]]], 7);
    this.C = C; this.S = S; this.m = new THREE.InstancedMesh(new RoundedBoxGeometry(S, S, S, 1, .025), std({ roughness: .75, envMapIntensity: .4 }), C.length); C.forEach((c, i) => this.m.setColorAt(i, c.col.multiplyScalar(.9 + r() * .2))); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; g.add(this.m); this.mx = new THREE.Matrix4(); this.last = -9;
  }
  // A touch on the ground sends a ring of cubes jumping outwards
  poke(P) {
    const { app } = this, C = [['#ff3a1e', '#2faa4a'], ['#ffd23a', '#e2571f'], ['#ffd23a', '#3aa24a'], ['#ff3a1e', '#fff2d8'], ['#ff3a1e', '#2faa4a'], ['#ff3a1e', '#2faa4a']]; this.dr.touch(P, app, (i, p, c, x) => this.bits(p, x, 'blip', ['cube', C[i], 14, .05]));
    P.plane(-1.95, (p, x) => { this.ring = { x: p.x, z: p.z, t: app.T }; this.bits(p, x, 'jump', ['cube', ['#ef7a2a', '#f59a3a', '#d2431a'], 12, .055]); }, 'ground', (p) => p.z > -3.4 && p.z < 3.4);
  }
  step(l, dt, t, c) { const o = this.ring, ra = o ? t - o.t : 9, jump = ra < 1.8 ? (x, z) => { const d = Math.hypot(x - o.x, z - o.z), k = ra * 4.6 - d; return k > 0 && k < 1.5 ? Math.sin(k / 1.5 * Math.PI) * .62 * Math.exp(-d * .34) : 0; } : null; const S = this.S, a = clamp((l + .3) / .5) * 1.6, P = c.group.position, A = this.m.instanceMatrix.array; this.C.forEach((q, i) => { const k = easeOutBack(clamp((a - q.d) * 1.6), 2), x = q.x * S, z = q.z * S, w = q.y < -2 ? Math.sin(Math.hypot(x - P.x, z - P.z) * 2.2 - t * 3) * .07 + (jump ? jump(x, z) : 0) : q.y > 3 ? Math.sin(t * .9 + q.x * .2) * .04 : 0, o = i * 16; A[o] = A[o + 5] = A[o + 10] = Math.max(.001, k); A[o + 1] = A[o + 2] = A[o + 4] = A[o + 6] = A[o + 8] = A[o + 9] = 0; A[o + 12] = x; A[o + 13] = q.y * S + w - (1 - k) * 3; A[o + 14] = z; A[o + 15] = 1; }); this.m.instanceMatrix.needsUpdate = true; this.dr.update(l, t, this.app.hot); }
}

/* 7. Mhajeb: a zellige wall that breathes */
class Tiles extends World {
  build() {
    const g = this.group, S = .46, NX = 30, NY = 15; g.add((this.bg = backdrop(colU({ a: '#3a0a10' }), 'c=a;')));
    const star = (c, x, y, r, n, k, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }, tex = canvasTex(1024, 512, (c) => { [['#b3200e', '#ffc63a', '#5e0a08'], ['#f2a01c', '#a31408', '#fff0c8'], ['#0f7f7a', '#ffe7b0', '#083a44'], ['#f6e6c4', '#c22a12', '#0f6f8a']].forEach(([a, b, d], i) => { const x = i % 4 * 256; c.fillStyle = a; c.fillRect(x, 0, 256, 256); star(c, x + 128, 128, 122, 8, .72, d); star(c, x + 128, 128, 98, 8, .7, b); star(c, x + 128, 128, 58, 8, .6, a); c.fillStyle = d; c.beginPath(); c.arc(x + 128, 128, 15, 0, 7); c.fill(); [[0, 0], [256, 0], [0, 256], [256, 256]].forEach(([p, q]) => { c.save(); c.beginPath(); c.rect(x, 0, 256, 256); c.clip(); star(c, x + p, q, 52, 4, .5, b); c.restore(); }); c.fillStyle = ['#8f170b', '#c97a10', '#0a5f5c', '#e2cc9f'][i]; c.fillRect(x, 256, 256, 256); star(c, x + 128, 384, 60, 4, .45, a); }); });
    const n = NX * NY, geo = new RoundedBoxGeometry(S * .965, S * .965, .16, 2, .03), aC = new Float32Array(n * 4), r = rng(5); this.u = { uP: { value: V() }, uTime: { value: 0 }, uF: { value: 0 }, uQ: { value: V(0, 0, 99) }, uQ2: { value: V(0, 0, 99) } }; const m = std({ map: tex, roughness: .32, envMapIntensity: .8 }), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / S + .5, P.getY(i) / S + .5);
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC; uniform vec3 uP,uQ,uQ2; uniform float uTime,uF; float turn(vec3 q){ return 6.28318*smoothstep(0.,1.,clamp((q.z*4.2-distance(aC.xy,q.xy))*.75,0.,1.)); } float tA(){ float d=distance(aC.xy,uP.xy); return 3.14159*smoothstep(0.,1.,clamp((uF-d)*.9+aC.w*.35,0.,1.))+turn(uQ)+turn(uQ2); }`).replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv=vec2((uv.x+aC.z)*.25, uv.y*.5+(normal.z>-.5?0.:.5)); if(normal.z<=-.5) vMapUv.x=((1.-uv.x)+aC.z)*.25;`).replace('#include <beginnormal_vertex>', `float ta=tA(); mat2 tr=mat2(cos(ta),-sin(ta),sin(ta),cos(ta)); vec3 objectNormal=normal; objectNormal.xz=tr*objectNormal.xz;`).replace('#include <begin_vertex>', `vec3 transformed=position; transformed.xz=tr*transformed.xz; { float d=distance(aC.xy,uP.xy); float w=sin(d*2.9-uTime*2.6); transformed.z+=w*.17*exp(-d*.16)+sin(ta)*.5; }`); };
    m.customProgramCacheKey = () => 'tiles'; this.m = new THREE.InstancedMesh(geo, m, n); const mx = new THREE.Matrix4(); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, x = (i - (NX - 1) / 2) * S, y = (j - (NY - 1) / 2) * S; this.m.setMatrixAt(k, mx.makeTranslation(x, y, -1.7)); aC.set([x, y, Math.abs(i - 14) % 4 === 0 && j % 4 === 3 ? 2 : (i + j) % 2 ? 0 : ((i + j) % 4 ? 1 : 3), r()], k * 4); } geo.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4)); this.m.receiveShadow = true; this.m.frustumCulled = false; g.add(this.m);
    this.dr = new Drift(g, serve(['mhajeb', 'chili', 'mhajeb', 'tomato', 'chili', 'coriander', 'coriander'], edible(.42, .45)), [[-3.2, -.85, .3, .95, 1.6, [-.35, .4, .2]], [-3.25, 1.05, .1, .95, 1.5, [.1, 0, .5]], [2.3, -1.35, .3, .95, 1.7, [-.55, -.35, -.12]], [.72, 1.3, -.2, .62, 1.7, [.4, 0, .3]], [.6, -1.05, .9, .7, 2.2, [.1, 0, -.9]], [3.45, 1.35, .1, .8, 1.3, [.1, 0, -.3]], [-1.9, -1.6, .8, .7, 2, [.1, 0, .6]]], 9);
  }
  step(l, dt, t, c) { this.u.uP.value.copy(c.group.position); this.u.uTime.value = t; this.u.uF.value = lerp(-.6, 8.5, seg(l, -.12, .42)); this.u.uQ.value.z += dt; this.u.uQ2.value.z += dt; this.dr.update(l, t, this.app.hot); }
  // The wall turns over once, outwards from the finger
  poke(P) {
    const { app } = this, { ray } = P, G = ['#3f9a35', '#7cc24a'], X = [[['squish', 'sizzle'], ['crumb', ['#e8b25a', '#c4401a', '#f3d28a'], 14, .035]], ['crunch', ['crumb', ['#ff2a10', '#ffd23a'], 14, .03]], 0, [['smack', 'blub'], ['drop', ['#e8200c', '#ff5a3a'], 14, .04]], 0, ['foil', ['crumb', G, 9, .025]], ['foil', ['crumb', G, 9, .025]]]; X[2] = X[0]; X[4] = X[1]; this.dr.touch(P, app, (i, p, c, x) => this.bits(p, x, ...X[i]));
    const t = (-1.62 - ray.origin.z) / ray.direction.z, p = (this.w ||= V()).copy(ray.origin).addScaledVector(ray.direction, t); P.at(p, (q, x) => { const a = this.u.uQ.value, b = this.u.uQ2.value, o = a.z > b.z ? a : b; if (o.z < 1.1) return app.sfx.play('tile', { pan: x }); o.set(q.x, q.y, 0); app.sfx.play('ripple', { pan: x, g: .9 }); }, 'wall');
  }
}

/* 8. Harissa: fire */
class Fire extends World {
  build() {
    const g = this.group, r = rng(9); g.add((this.bg = backdrop(colU({ a: '#ffb224', b: '#a81a04', k: '#3a0503', uC: new THREE.Vector2(), uH: 0 }), 'vec2 q=p-uC; float r=length(q),an=atan(q.y,q.x); float ray=smoothstep(-.08,.08,sin(an*12.+uT*.35+sin(r*5.-uT*2.)*.16)); c=mix(k,b,ray*(.45+.55*uH)); c=mix(c,a,exp(-r*r*(3.2-uH*1.2))*(.72+.28*uH));')));
    this.fl = []; for (let i = 0; i < 17; i++) { const row = i % 2, u = { uT: { value: 0 }, uK: { value: .9 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.7), flameMat(u, row ? {} : { a: '#ff9a2a', b: '#e8380a', c: '#8f0d03' })); m.position.set(lerp(-5, 5, i / 16), 0, row ? 1.7 : -1.6); m.renderOrder = row ? 5 : 1; g.add(m); this.fl.push({ m, u, row, o: r() * 20, k: .75 + r() * .5, edge: Math.abs(i / 16 - .5) * 2 }); }
    this.sparks = embers(300); g.add(this.sparks.m); this.dr = new Drift(g, serve(['chili', 'chili', 'garlic', 'chili', 'tomatoHalf', 'chili'], edible(.24, .9)), [[-3.3, .75, -.5, 1.05, 1.6, [.1, 0, .4]], [.78, 1.25, -.8, .9, 1.6, [.1, .4, -.7]], [3.3, 1.4, -1.4, .85, 1.2, [.4, 0, -.3]], [.7, -.8, .8, .8, 2.2, [.1, 0, -.4]], [-3.0, -.65, .2, .75, 1.7, [1, 0, .3]], [2.5, 1.65, -1.6, .85, 1.3, [.2, 1, 1.9]]], 4);
  }
  step(l, dt, t, c) { const h = (this.h = sseg(l, -.1, .6)), { eng } = this.app, y0 = eng.portrait ? -1.95 : -2.1; const q = this.app.flavors.rest(7); this.bg.material.uniforms.uC.value.set(lerp(q.x, c.s.x, .25) * eng.aspect, lerp(q.y, c.s.y, .25) + this.off); this.bg.material.uniforms.uH.value = h; this.fl.forEach((f) => { f.u.uT.value = t * (.85 + h * .3) + f.o; const s = f.k * (.36 + h * .22 + f.edge * f.edge * (.42 + h * .5)) + (f.up ||= new Kick()).at(t).y; f.m.scale.set(1 + h * .2, s, 1); f.m.position.y = y0 - (f.row ? .06 : .52) + s * 1.1; }); this.sparks.set(t, .4 + h, eng.dpr); this.dr.update(l, t, this.app.hot); this.look.hot = .04 + h * .26; }
  poke(P) {
    const { app } = this, S = ['#ffb14a', '#ff5a1a', '#ffe08a']; this.dr.touch(P, app, (i, p, c, x) => { this.bits(p, x, i === 2 ? ['pop', 'tick'] : i === 4 ? ['smack', 'sizzle'] : ['crunch', 'sizzle'], ['crumb', i === 2 ? ['#fff3dc', '#e0b890'] : ['#ff2a10', '#ffb03a'], 14, .03]); app.fx.burst('crumb', p, 12, { col: S, size: .014, speed: 1, up: 2.6, g: 1, life: 1.2 }); });
    P.plane(-1.75, (p, x) => { this.fl.forEach((f) => { const d = Math.abs(f.m.position.x - p.x); if (d < 1.9) f.up.hit(app.T, V(0, 1, 0), { push: .85 * (1 - d / 2.2) }); }); this.bits(p, x, 'whoomp', null, { g: .8, rate: 1.15 }); app.fx.burst('crumb', p, 26, { col: S, size: .016, speed: 1.2, up: 3.6, g: 1, life: 1.3 }); }, 'fire', (p) => p.z > -5 && p.z < 3.5);
  }
}

function embers(n) {
  const r = rng(n), pos = new Float32Array(n * 3), sd = new Float32Array(n * 2); for (let i = 0; i < n; i++) { pos.set([(r() - .5) * 10, r() * 5 - 2, (r() - .5) * 6 - .5], i * 3); sd.set([r(), r()], i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 2)); const u = { uT: { value: 0 }, uK: { value: 0 }, uPx: { value: 1 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 aS; uniform float uT,uPx,uK; varying float a; void main(){ vec3 p=position; float y=mod(p.y+2.+uT*(.5+aS.x*1.3),5.); p.y=y-2.3; p.x+=sin(uT*1.6+aS.y*20.)*.25; a=smoothstep(0.,.4,y)*smoothstep(5.,3.,y)*(.35+uK)*(.6+.4*sin(uT*9.+aS.x*40.)); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=uPx*(14.+aS.y*30.)/-m.z; }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.45,.1)*2.2,smoothstep(.5,.0,d)*a); }' })); m.frustumCulled = false; return { m, set: (t, k, px) => { u.uT.value = t; u.uK.value = k; u.uPx.value = px; } };
}

const SHAPE = { cheese: 'potato', chicken: 'oval', ketchup: 'curly', pizza: 'ring', poulet: 'hoop', kornix: 'cone', mhajeb: 'corn', harissa: 'leaf' };
export const shapeOf = (i) => SHAPE[FLAVORS[i].id];
const LOOK = {
  cheese: [Cheese, { goo: '#ffae14', hemiA: '#fff3cf', hemiB: '#e07a08', hemi: .62, keyI: 1.9, env: 'cheese', envI: .4 }],
  chicken: [Clay, { goo: '#b8641c', hemiA: '#dff3ff', hemiB: '#7fae5a', hemi: 1.15, key: '#fff1d6', keyI: 2.7, keyP: [-3.4, 4.6, 5], env: 'noon', envI: .4 }],
  ketchup: [Sauce, { goo: '#cf0d06', hemiA: '#ffe2da', hemiB: '#8a0a06', hemi: .85, keyI: 2.5, env: 'sauce', envI: 1, vig: .3 }],
  pizza: [Comic, { goo: '#ffc414', hemiA: '#fff', hemiB: '#bcd', hemi: 1.2, keyI: 2.2, env: 'noon', envI: .35, toon: 1, bloom: 0, vig: 0, con: .2, sat: .22 }],
  poulet: [Rotisserie, { goo: '#a03c06', hemiA: '#ffeedb', hemiB: '#8a4a28', hemi: .62, key: '#fff0da', keyI: 2.2, keyP: [-1.6, 4.5, 5], p1: ['#ffd9b0', 3.5, 2.4, .2, 2.4], p2: ['#ff7a28', 7, .5, .4, -2.4], env: 'cheese', envI: .3, bloom: .2, vig: .42, con: .32, fog: ['#1a0a06', 10, 26] }],
  kornix: [Voxels, { goo: '#ff5a14', hemiA: '#fff0c8', hemiB: '#d2571f', hemi: 1.1, key: '#fff0d0', keyI: 2.8, keyP: [-3, 4.4, 4.6], env: 'noon', envI: .4, fog: ['#ffcf62', 9, 24] }],
  mhajeb: [Tiles, { goo: '#d8360a', hemiA: '#ffd9b0', hemiB: '#7a1408', hemi: .7, key: '#ffe6c4', keyI: 2.5, keyP: [-3.6, 3.6, 4.4], p1: ['#ffc46a', 5, -1.6, .4, 2.6], env: 'day', envI: .42, vig: .35 }],
  harissa: [Fire, { goo: '#c01404', hemiA: '#ffd9b0', hemiB: '#d8601f', hemi: .6, key: '#fff0dc', keyI: 1.9, p1: ['#ffb45a', 4, 0, -1.4, 2.4], env: 'hot', envI: .42, hot: 1, bloom: .3, vig: .3, con: .35 }],
};

const LIFT = 3.5, SINK = 1.5; // how far above its page the camera starts, how far below it ends
const soft = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }; // min() without the corner

export class Flavors {
  constructor(app) {
    this.app = app; app.flavors = this; const g = (this.group = new THREE.Group()); this.hemi = new THREE.HemisphereLight(); this.key = new THREE.DirectionalLight(); this.key.castShadow = true; const s = this.key.shadow; s.mapSize.set(1536, 1536); s.camera.left = s.camera.bottom = -4.6; s.camera.right = s.camera.top = 4.6; s.camera.far = 18; s.radius = 4; s.bias = -.0006; s.normalBias = .025; this.p1 = new THREE.PointLight('#fff', 1, 12, 1.6); this.p2 = new THREE.PointLight('#fff', 1, 12, 1.6); g.add(this.hemi, this.key, this.key.target, this.p1, this.p2);
    this.n = FLAVORS.length; this.ratio = 2.5; this.r = this.i = this.f = this.k = 0; this.worlds = FLAVORS.map((f) => { const [C, look] = LOOK[f.id], w = new C(app, f, look); g.add(w.group); return w; }); this.eye = V();
  }
  rig(w) {
    const L = w.look, sc = this.app.eng.scene, { chip } = this.app; this.worlds.forEach((o) => (o.group.visible = o === w)); this.app.fx.on(w); this.hemi.color.copy(L.hemiA); this.hemi.groundColor.copy(L.hemiB); this.hemi.intensity = L.hemi; this.key.color.copy(L.key); this.key.intensity = L.keyI; this.key.position.set(...L.keyP); [['p1', this.p1], ['p2', this.p2]].forEach(([k, p]) => { p.color.copy(L[k][0]); p.intensity = L[k][1]; p.position.set(...L[k].slice(2)); }); sc.environment = this.app.envs[L.env]; sc.environmentIntensity = L.envI; sc.environmentRotation.set(0, 0, 0); sc.fog.color.copy(L.fog[0]); sc.fog.near = L.fog[1]; sc.fog.far = L.fog[2];
    chip.setVox(w.f.id === 'kornix' ? (w === this.worlds[this.i] ? 1 - sseg(this.f, .3, .5) : 1) : 0); chip.style(L.toon, L.hot);
  }
  show() { this.rig(this.worlds[this.i]); }
  // Every world takes its first steps while the page loads, so none of them does it in the middle of the ride
  prime() { for (const w of this.worlds) for (let i = 0; i < 3; i++) { w.off = 0; w.step(-.9, 1 / 60, i / 60, this.app.chip); } this.worlds[4].pl = null; }
  own() { return this.worlds[this.i]; }
  touch(P) { if (this.k < .03) this.own().touch(P); }
  // Where the chip settles in world i, on screen or (with out) in space
  rest(i, out) { const { eng } = this.app, pt = eng.portrait, x = pt ? .26 : -.045 + (i % 2 ? .02 : 0), y = pt ? .02 : [-.16, -.12, -.02, -.12, -.08, -.1, -.14, -.12][i]; if (!out) return { x, y }; const T = Math.tan(eng.camera.fov * Math.PI / 360) * 5.7; return out.set(x * T * eng.aspect, y * T, 1.3); }
  size(i) { return this.app.eng.portrait ? .27 : [.42, .43, .4, .43, .42, .47, .47, .45][i]; }
  // Out of the bag and into the cheese: one flight that both acts read. u: flavour pages before (-) or after the first one starts
  flight() {
    const { app } = this, { eng, tunnel } = app, key = `${eng.aspect.toFixed(3)} ${this.ratio.toFixed(3)}`; if (this.fkey === key) return this.fly; this.fkey = key; const u0 = -.8, p0 = 1 + u0 / this.ratio, P = tunnel.path(p0), T = this.tan(), r = this.rest(0, V());
    const F = (this.fly = new Catch({ u0, from: this.out(P, p0, false, V()).toArray(), speed: (tunnel.z(p0 - .001) - tunnel.z(p0 + .001)) / .002 / this.ratio, rest: r.toArray(), hit: [r.x + .12, r.y + .42, 1.7] })); F.p0 = p0; F.P = P; F.S0 = P.h * 2 * T * P.d / 1.15; F.S1 = this.size(0) * 2 * T * 5.7 / 1.15; F.from = V(...F.at(u0)); F.point = F.at(F.hit); return F;
  }
  tan() { return Math.tan(this.app.eng.camera.fov * Math.PI / 360); }
  // Where a spot on the tunnel's screen is in the first world
  out(P, p, hand, v) { const { app } = this, { mouse, eng } = app, m = [mouse.x, mouse.y], q = (this.oq ||= new THREE.Quaternion()), c = (this.oc ||= V()), T = this.tan() * P.d; if (!hand) mouse.x = mouse.y = 0; app.tunnel.pose(p, c, q); [mouse.x, mouse.y] = m; v.set(P.x * T * eng.aspect, P.y * T, -P.d).applyQuaternion(q).add(c); v.z += 7 - END; return v; }
  caught(u) {
    const { app } = this, cam = app.eng.camera, F = this.flight(), v = (this.cv ||= V()).set(...F.at(u, this.ca ||= [])), w = 1 - sseg(u, F.u0, F.hit); if (w > 0) v.addScaledVector(this.out(F.P, F.p0, true, this.cw ||= V()).sub(F.from), w);
    const c = (this.sp ||= V()).copy(cam.position), q = (this.sq ||= new THREE.Quaternion()).copy(cam.quaternion); if (u < 0) this.turnTo(1 + u / this.ratio); const s = app.toCam(v); cam.position.copy(c); cam.quaternion.copy(q); cam.updateMatrixWorld();
    return { x: s.x, y: s.y, d: s.d, h: lerp(F.S0, F.S1, sseg(u, F.u0, F.hit + .12)) * 1.15 / (2 * this.tan() * s.d), a: 'curly', b: 'potato', k: seg(u, F.hit + .02, F.hit + .36), fa: 'ketchup', fb: 'cheese', melt: .8, flip: .2, zeta: lerp(1, .5, sseg(u, F.hit - .03, F.hit + .06)), goo: cover(u, F.hit) };
  }
  // The rotisserie ride. The ring starts just above the picture, where the pizza page leaves it
  spit() {
    const { eng } = this.app, key = eng.aspect.toFixed(3); if (this.skey === key) return this.ride; this.skey = key; const pt = eng.portrait, T = this.tan(), r = this.rest(4, V()); if (pt) { r.x = -.3 * T * 5.7 * eng.aspect; r.y -= .06 * T * 5.7; }
    return (this.ride = new Ride(r.toArray(), this.size(4) * 2 * T * 5.7 / 1.15, { top: 1.11 * T * 5.3, ...(pt ? { yaw: .75, tip: 1.15, up: .46 } : {}) }));
  }
  spun(f, k, chip) { // the chip while the steel has it: place, size and attitude
    const R = this.spit(), a = R.at(f, this.ra ||= []), v = (this.rv ||= V()).set(a[0], a[1], a[2]), b = a[3], e = (hoopR(chip.spin) - R.R / R.S) * R.S * sseg(f, R.land - .05, R.land); v.x += Math.sin(b) * R.cy * e; v.y -= Math.cos(b) * e; v.z += Math.sin(b) * R.sy * e; v.y += SINK * k;
    const s = this.app.toCam(v); return { ...s, h: R.S * 1.15 / (2 * this.tan() * s.d), quat: R.attitude(b, chip.spin, this.rq ||= new THREE.Quaternion()) };
  }
  goal(p) {
    const n = this.n, r = (this.r = clamp(p * n, 0, n - .0005)), i = (this.i = Math.floor(r)), f = (this.f = r - i), k = (this.k = sseg(f, .62, 1)), j = (i + 1) % n, pt = this.app.eng.portrait, id = FLAVORS[i].id, spit = id === 'poulet', o = this.rest(i), H = this.size(i);
    // Down from the top edge, a pause in the middle, out through the bottom; then the seam carries it up to the next top edge
    const { chip } = this.app, next = FLAVORS[j].id === 'poulet' ? this.spun(0, 0, chip) : null, top = next ? next.y : TOP, end = sseg(f, .74, 1), rise = lerp(-SEAM, SEAM, k) - .2, ride = soft(rise, top, .3) + (next ? (top - soft(SEAM - .2, top, .3)) * end : 0), home = (i ? sseg(f, .02, .3) : 1) * (1 - sseg(f, .5, .8)), low = pt ? .25 : .38;
    const g = { d: next ? lerp(5.7, next.d, end) : 5.7, h: lerp(next ? lerp(low, next.h, end) : low, H, home), a: shapeOf(i), b: shapeOf(j), k: seg(f, .68, .97), fa: id, fb: FLAVORS[j].id, stiff: 110, ...(next ? { quat: next.quat, lockQ: sseg(f, .82, 1) } : {}) };
    if (spit) {
      const R = this.spit(), s = this.spun(f, k, chip), go = sseg(f, .74, .97), hold = 1 - sseg(f, R.off + .01, R.off + .09); return { ...g, x: soft(s.x, .62, .4) * (1 - go), y: -soft(-Math.max(s.y, -3), -ride, .25), d: lerp(s.d, 5.7, go), h: lerp(s.h, low, go), quat: s.quat, lock: sseg(f, 0, .04) * hold, lockQ: 1 - sseg(f, R.off + .02, .8) };
    }
    const inn = i ? sseg(f, 0, .33) : 1, out = sseg(f, .47, .75), stay = lerp(TOP, o.y, inn) - .05 * Math.sin(Math.PI * seg(f, .2, .62)), fall = lerp(stay, -.8, out); g.x = o.x * home + Math.sin(f * Math.PI * 2) * .035 + (next ? next.x * end : 0); g.y = -soft(-fall, -ride, .25);
    if (i || f > .7) return g;
    // The first page starts in the strings
    const c = this.caught(f), m = sseg(f, .3, .5), low2 = lerp(c.goo.low, 1.25, sseg(f, .49, .62)); return { ...g, x: lerp(c.x, g.x, m), y: lerp(c.y, g.y, m), d: lerp(c.d, g.d, m), h: lerp(c.h, g.h, m), ...(f < .2 ? { a: c.a, b: c.b, k: c.k, fa: c.fa, fb: c.fb, melt: c.melt, flip: c.flip } : {}), zeta: lerp(c.zeta, 1, sseg(f, .5, .6)), goo: { cover: c.goo.cover, low: low2 } };
  }
  pre() { const { eng, mouse } = this.app, c = eng.camera; c.position.set(mouse.x * .22, mouse.y * .12, 7); c.up.set(0, 1, 0); c.lookAt(mouse.x * .05, 0, 0); }
  near(p) { return p * this.n > this.n - .38; }
  link() { return { seam: true, k: this.k, goo: this.worlds[this.i].look.goo, seed: this.i, soft: .16 }; }
  // Coming out of the bag: the camera is still behind the first world, flying up to it
  arrive(from, p) { this.r = this.i = this.f = this.k = 0; this.lead = (p - 1) * this.ratio; this.turnTo(p); }
  turnTo(p) { const c = this.app.eng.camera, z = c.position.z - END, x = c.position.x, y = c.position.y, q = (this.q ||= new THREE.Quaternion()).copy(c.quaternion), e = sseg(p, .72, 1); this.pre(); c.position.set(lerp(x, c.position.x, e), lerp(y, c.position.y, e), 7 + z); c.quaternion.copy(q.slerp(c.quaternion, e)); c.updateMatrixWorld(); }
  update(p, dt, t, early) {
    const { app, worlds: W, i, f, k } = this, { eng, chip } = app, a = W[i], b = W[i + 1], cam = eng.camera; this.eye.copy(cam.position);
    const at = (off) => { cam.position.copy(this.eye); cam.position.y += off; cam.updateMatrixWorld(); chip.place(cam); }, run = (w, l, off) => { at(off); w.off = off * -.3; w.place(l, t); w.step(l, dt, t, chip); const u = w.bg.material.uniforms; u.uT.value = t; u.uAsp.value = eng.aspect; u.uOff.value = w.off; };
    const down = -SINK * k, up = LIFT * (1 - k); if (k > 0 && b) run(b, f - 1, up); run(a, early ? this.lead : f, down); this.rig(a);
    const A = a.look, B = b?.look, hot = (w, m) => (w?.f.id === 'harissa' ? (w.h || 0) * m : w?.f.id === 'poulet' ? .22 * m : 0), set = (n) => (B ? lerp(A[n], B[n], k) : A[n]); eng.bloom.strength = set('bloom'); eng.fx.uVig.value = set('vig'); eng.fx.uCon.value = set('con'); eng.fx.uSat.value = set('sat'); eng.fx.uHeat.value = app.calm ? 0 : (hot(a, 1 - k) + hot(b, k)) * .5;
    if (k > 0 && b) eng.dual = { ...this.link(), flat: A.toon, x: chip.s.x, soft: b.f.id === 'kornix' ? .07 : .16, show: (n) => { at(n ? up : down); this.rig(n ? b : a); chip.out(1, 0); } };
  }
}
