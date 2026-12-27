// Act 3: gliding through the inside of the bag. The bag's mouth is the near end of this tunnel
// (see toStreet), and its far end is left open so the first flavour shows through it.
import * as THREE from 'three';
import { lerp, seg, sseg, rng } from '../util.js';

const RIM = 5, LEN = 78, RUN = 78.5, V0 = .9; // where the mouth is, how long the bag is, how far the camera goes, its speed at the mouth
export const SCALE = 7.25; // tunnel units in one street unit

// The wall: soft pleats that gather at both seals. The near end has the shape of the bag's real mouth
export function wall(a, z, out) {
  const s = (RIM - z) / LEN, g = sseg(s, 0, .1), e = sseg(s, .9, 1), k = 1 + g * (1 - sseg(s, .86, 1) * .5) * (.085 * Math.sin(a * 3 - z * .5) + .06 * Math.sin(a * 5 + z * .83) + .05 * Math.abs(Math.sin(a * 4.5 + Math.sin(z * .4))) + .018 * Math.sin(a * 13 + z * 2.1)) + .02 * Math.sin(a * 17 + Math.sin(z)) * (1 - g);
  return out.set(Math.cos(a) * lerp(2.81, 3.1, g) * k * (1 + e * .3), Math.sin(a) * lerp(3.04, 2.5, g) * k * (1 + e * .3), z);
}

// The flat welded seam that runs down the back of every packet: fine ribs between two edges
const WELD = `{ float f=vW.x-.335-.006*sin(vW.y*31.),w=.03,y=vW.y*${LEN}.*9.,k=1.-smoothstep(.25,.6,fwidth(y)); float in_=smoothstep(w,w-.002,abs(f)),rib=.5+.5*cos(y*6.28318); diffuseColor.rgb*=mix(1.,mix(1.02,.84+.3*rib,k),in_); diffuseColor.rgb*=1.-.5*exp(-abs(f+w)/.0035)*step(f,-w)-.28*exp(-abs(f-w)/.002); }`;

export class Tunnel {
  constructor(app) {
    this.app = app; const g = (this.group = new THREE.Group()), { lib } = app, r = rng(4), v = new THREE.Vector3(), w = new THREE.Vector3();
    const cg = new THREE.CylinderGeometry(1, 1, LEN, 120, 300, true), P = cg.attributes.position, U = cg.attributes.uv; for (let i = 0; i < P.count; i++) { wall(U.getX(i) * Math.PI * 2, RIM - U.getY(i) * LEN, v); P.setXYZ(i, v.x, v.y, v.z); } cg.computeVertexNormals();
    { const N = cg.attributes.normal; for (let j = 0; j <= 300; j++) { const a = j * 121, b = a + 120, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), m = Math.hypot(x, y, z); N.setXYZ(a, x / m, y / m, z / m); N.setXYZ(b, x / m, y / m, z / m); } }
    const tile = (t) => { const c = t.clone(); c.repeat.set(5, 8); c.needsUpdate = true; return c; };
    this.lin = new THREE.MeshStandardMaterial({ map: tile(lib.lining.map), normalMap: tile(lib.lining.nrm), normalScale: new THREE.Vector2(1, 1), metalness: .72, roughness: .43, side: THREE.DoubleSide, emissive: '#b8400c', emissiveMap: tile(lib.lining.glow), emissiveIntensity: .3, envMapIntensity: 1.15 });
    this.lin.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vW.y>.992+.0035*sin(vW.x*107.)+.0025*sin(vW.x*251.)+.002*sin(vW.x*39.)) discard; if(vW.y<.0035+.007*abs(fract(vW.x*64.)-.5)) discard;').replace('#include <map_fragment>', `#include <map_fragment>\n${WELD}`); }; this.lin.customProgramCacheKey = () => 'lining';
    const skin = new THREE.Mesh(cg, this.lin); skin.receiveShadow = true; g.add(skin);

    this.hemi = new THREE.HemisphereLight('#fff6ea', '#b08a6c', 1.1); this.key = new THREE.DirectionalLight('#fff2de', 1.7); this.lamp = new THREE.PointLight('#ffb25a', 10, 14, 1.4); this.sun = new THREE.PointLight('#ffc42e', 60, 40, 1.5); this.sun.position.set(0, .8, RIM - LEN - 5); g.add(this.hemi, this.key, this.key.target, this.lamp, this.sun);

    // The bag's own chips, family by family: cones, then rings, then potato chips. Some float, most lie on the bottom
    this.sw = []; const { geo } = lib, sets = [[geo.cone, 1, -27, 62], [geo.ring, -22, -51, 56], [geo.potato, -45, -65, 52], [geo.leaf, 0, -63, 20]];
    this.meshes = sets.map(([G, z0, z1, n]) => { const m = new THREE.InstancedMesh(G, lib.mat, n); m.frustumCulled = false; g.add(m); for (let i = 0; i < n; i++) { const z = lerp(z0, z1, (i + r()) / n), lie = i % 5 > 1, a = lie ? -Math.PI / 2 + (r() - .5) * 1.7 : r() * 6.283, s = .2 + r() * .22; wall(a, z, v); w.set(v.x, v.y, 0).normalize(); if (lie) v.addScaledVector(w, -(.1 + r() * .2) - s * .3); else v.multiplyScalar(.5 + r() * .3).setZ(z); const ax = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(); this.sw.push({ m, i, p: v.clone(), s, ax, w: lie ? 0 : (r() - .5) * 1.1, o: r() * 6.28, lie }); } return m; });

    // Far away the open end is just a glow; it clears as the camera gets near
    this.glow = { value: 1 }; this.end = new THREE.Mesh(new THREE.CircleGeometry(4.4, 48), new THREE.ShaderMaterial({ uniforms: { uA: this.glow }, vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uA; void main(){ vec3 c=mix(vec3(1.,.72,.12),vec3(1.,.42,.02),smoothstep(0.,.42,length(v))); gl_FragColor=vec4(c*uA,uA); }' })); this.end.position.z = RIM - LEN - .4; g.add(this.end);
    this.q = new THREE.Quaternion(); this.mx = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.fog = new THREE.Color('#4b2a18');
  }

  // Camera at p; below 0 it is still outside, on its way down to the mouth
  z(p) { return 3.5 - RUN * (p < 0 ? V0 * p : p * p * (3 - 2 * p) + V0 * p * (1 - p) * (1 - p)); }
  pose(p, pos, quat) {
    const { mouse } = this.app, z = this.z(p), k = 1 - sseg(p, .74, 1), x = Math.sin(z * .11) * .34 * k, y = Math.cos(z * .09) * .18 * k; pos.set(x + mouse.x * .18, y + mouse.y * .12, z);
    quat.setFromRotationMatrix(this.mx.lookAt(pos, this.v.set(x * .4 + mouse.x * .3, y * .4 + mouse.y * .2, z - 7), this.up)).multiply(this.q.setFromAxisAngle(this.sv.set(0, 0, 1), Math.sin(z * .07) * .1 * k));
  }
  // The chip becomes whatever family it is flying through: cone, ring, potato chip
  shape(p) { return p < .38 ? { a: 'corn', b: 'ring', k: seg(p, .17, .33), fa: 'mhajeb', fb: 'pizza' } : { a: 'ring', b: 'curly', k: seg(p, .42, .58), fa: 'pizza', fb: 'ketchup' }; }
  goal(p) { const { flavors } = this.app, u = (p - 1) * flavors.ratio, c = flavors.flight(); this.free = u > c.u0; return { ...this.path(p), ...this.shape(p), roll: p * Math.PI * 2, ...(this.free ? flavors.caught(u) : {}) }; }
  path(p) {
    const pt = this.app.eng.portrait, x = (lerp(lerp(0, -.25, sseg(p, .02, .13)), 0, sseg(p, .2, .36)) + .28 * sseg(p, .44, .6)) * (pt ? .25 : 1);
    return { x, y: lerp(0, pt ? .22 : .02, sseg(p, .02, .12)) + Math.sin(p * 22) * .035, d: 4.2, h: lerp(.3, pt ? .28 : .42, sseg(p, 0, .12)) };
  }
  // The open end: how much of the picture it takes, and when nothing else is left. The chip is lit by whichever side it is on
  near(p) { return p > .3; }
  link(p) {
    const { app } = this, e = app.toCam(this.v.set(0, 0, RIM - LEN)), R = e.d > .4 ? 4.6 / (e.d * Math.tan(app.eng.camera.fov * Math.PI / 360)) : 9, A = app.eng.aspect;
    // once the way out is wider than the picture there is no bag left to draw
    const T = Math.tan(app.eng.camera.fov * Math.PI / 360) * e.d, gone = e.d < 6.5 && (T * A / 3.4) ** 2 + (T / 2.7) ** 2 < 1; return { k: .5, full: gone, box: R > 1.6 ? null : [e.x - R / A, e.y - R, e.x + R / A, e.y + R], fade: sseg(e.d - app.chip.s.d, .5, 4), mix: sseg(p, .7, .88) };
  }
  // from: camera already placed (coming in through the mouth)
  update(p, dt, t, from) {
    const { app } = this, eng = app.eng, cam = eng.camera; if (!from) this.pose(p, cam.position, cam.quaternion); const z = cam.position.z, fog = eng.scene.fog;
    this.key.position.set(1.6, 4, z + 4); this.key.target.position.set(0, 0, z - 6); this.lamp.position.set(0, .3, z - 6.4); this.glow.value = 1 - sseg(p, .34, .56); { const k = 1 - sseg(p, .6, .85); this.hemi.intensity = lerp(.9, 1.1, k); this.lamp.intensity = 4.5; }
    for (const c of this.sw) { this.q.setFromAxisAngle(c.ax, c.lie ? c.o : t * c.w + c.o + p * 5); this.v.copy(c.p); if (!c.lie) { this.v.x += Math.sin(t * .4 + c.o) * .07; this.v.y += Math.cos(t * .5 + c.o) * .07; } { const a = c.eat === undefined ? 9 : t - c.eat; this.sv.setScalar(c.s * (a < 9 ? Math.max(1 - a / .08, sseg(a, 3.4, 4), 0) : 1) * (app.hot === c ? 1.12 : 1)); } c.m.setMatrixAt(c.i, this.mx.compose(this.v, this.q, this.sv)); } this.meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    fog.color.copy(this.fog); fog.near = 9; fog.far = 62; eng.scene.environment = app.envs.lining; eng.scene.environmentIntensity = 1; eng.scene.environmentRotation.set(0, 0, 0); eng.bloom.strength = .14; eng.fx.uVig.value = .34; eng.fx.uCon.value = .28; eng.fx.uSat.value = .12; eng.fx.uHeat.value = 0;
  }
  // Every loose chip in here can be eaten; another one is there a little later. The bag itself just crinkles
  touch(P) {
    const { app } = this, { fx, sfx } = app, z = P.ray.origin.z; for (const c of this.sw) { const d = z - c.p.z; if (d < .8 || d > 22 || app.T - (c.eat ?? -9) < 4) continue; P.ball(c.p, c.s * .66, (q, x) => { c.eat = app.T; sfx.play('bite', { pan: x }); sfx.play('crumb', { pan: x, at: .08 }); fx.burst('crumb', c.p, 20, { col: ['#ffcf72', '#e08a2a', '#ffe9b8'], size: .035, speed: 1.5, up: .8, g: 3 }); }, c); }
    P.at(this.v.copy(P.ray.origin).addScaledVector(P.ray.direction, 24), (q, x) => sfx.play('foil', { pan: x, g: .8 }), null);
  }
  arrive() { const { eng } = this.app; this.app.street.toTunnel(eng.camera, this.v, this.q2 ||= new THREE.Quaternion()); eng.camera.position.copy(this.v); eng.camera.quaternion.copy(this.q2); eng.camera.updateMatrixWorld(); }
}
export const TOP = .7; // where the chip comes in, just under the top edge of the screen
export const END = 3.5 - RUN;
