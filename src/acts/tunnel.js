// Act 3: flying through the inside of the bag
import * as THREE from 'three';
import { clamp, lerp, seg, sseg, rng } from '../util.js';
import { wordGeometry, shatter, patchShatter } from '../gl/words.js';

export class Tunnel {
  constructor(app) {
    this.app = app; const g = (this.group = new THREE.Group()), { lib } = app, LEN = 84, r = rng(4);
    const cg = new THREE.CylinderGeometry(2.7, 2.7, LEN, 72, 260, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, -LEN / 2 + 5); const cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), a = Math.atan2(y, x), k = 1 + .09 * Math.sin(a * 5 + z * .9) + .07 * Math.sin(a * 3 - z * 1.7) + .045 * Math.abs(Math.sin(a * 9 + z * 2.3)) + .03 * Math.sin(a * 17 + z * 5); cp.setXY(i, x * k * 1.15, y * k * .92); } cg.computeVertexNormals();
    const fn = lib.foil.clone(); fn.repeat.set(5, 26); fn.needsUpdate = true;
    this.foil = new THREE.MeshStandardMaterial({ color: '#dfe3ea', metalness: 1, roughness: .3, normalMap: fn, normalScale: new THREE.Vector2(.9, .9), side: THREE.BackSide, envMapIntensity: 1 }); g.add(new THREE.Mesh(cg, this.foil));
    this.hemi = new THREE.HemisphereLight('#ffe2bd', '#5a2a70', .55); this.key = new THREE.DirectionalLight('#fff0d8', 2.3); this.lamp = new THREE.PointLight('#ff8a2c', 13, 13, 1.5); g.add(this.hemi, this.key, this.key.target, this.lamp);

    // Drifting chips of every shape
    this.sw = []; const kinds = [lib.geo.cone, lib.geo.ring, lib.geo.potato, lib.geo.ball, lib.geo.leaf], per = 34;
    kinds.forEach((geo, k) => { const m = new THREE.InstancedMesh(geo, lib.mat, per); m.frustumCulled = false; g.add(m); for (let i = 0; i < per; i++) { const a = r() * 6.283, R = 1.15 + r() * .95; this.sw.push({ m, i, x: Math.cos(a) * R, y: Math.sin(a) * R * .8, z: -3 - r() * 74, s: .16 + r() * .24, ax: new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), w: (r() - .5) * 2.4, o: r() * 6 }); } }); this.meshes = [...new Set(this.sw.map((c) => c.m))];

    this.ub = { uBreak: { value: 0 } }; const front = patchShatter(new THREE.MeshPhysicalMaterial({ color: '#8a7410', roughness: .25, clearcoat: 1, clearcoatRoughness: .2, side: THREE.DoubleSide, emissive: '#ffd90a', emissiveIntensity: .82, fog: false }), this.ub), side = patchShatter(new THREE.MeshStandardMaterial({ color: '#0d4f9e', roughness: .4, side: THREE.DoubleSide, emissive: '#0a3c86', emissiveIntensity: .6 }), this.ub);
    this.word = new THREE.Mesh(shatter(wordGeometry('garmech', { depth: .24, bevel: .028, seg: 9 }), 60, r), [front, side]); this.word.scale.setScalar(1.35); this.word.position.set(0, .05, -63); this.word.frustumCulled = false; g.add(this.word);
    this.end = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ float r=length(v)*2.; float a=atan(v.y,v.x); vec3 c=mix(vec3(1.,.21,.015),vec3(.62,.05,.008),smoothstep(0.,.62,r)); c*=.9+.1*smoothstep(-.1,.1,sin(a*13.)); gl_FragColor=vec4(c,1.); }' })); this.end.position.z = -78; g.add(this.end);
    this.q = new THREE.Quaternion(); this.mx = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.crunched = false;
  }
  goal(p) {
    const pt = this.app.eng.portrait, thru = sseg(p, .37, .455) * (1 - sseg(p, .47, .54)), sd = sseg(p, .24, .33) - 0, x = lerp(lerp(-.24, 0, sd), .3, sseg(p, .5, .58)) * (1 - sseg(p, .66, .72)), y = pt ? .24 : .02;
    return { x: pt ? 0 : x, y: lerp(y, 0, Math.max(thru, sseg(p, .66, .72))) + Math.sin(p * 40) * .03, d: lerp(4.2, 1.15, thru), h: lerp(lerp(.12, pt ? .3 : .46, sseg(p, 0, .1)), 5.2, thru) - sseg(p, .7, .78) * .12, a: p < .4 ? 'cone' : 'ring', b: p < .4 ? 'ring' : 'potato', k: p < .4 ? seg(p, .24, .31) : seg(p, .465, .53), fa: p < .4 ? 'mhajeb' : 'pizza', fb: p < .4 ? 'pizza' : 'cheese', pose: this.face ||= new THREE.Quaternion(), poseK: thru, stiff: 90, roll: p * 9 };
  }
  camZ(p) { return 3.5 - 76 * (p * .86 + p * p * .14); }
  update(p, dt, t) {
    const { app } = this, eng = app.eng, cam = eng.camera, z = this.camZ(p), wx = Math.sin(z * .11) * .28, wy = Math.cos(z * .09) * .16, calm = sseg(p, .33, .4) * (1 - sseg(p, .46, .52));
    cam.position.set(wx * (1 - calm) + app.mouse.x * .18, wy * (1 - calm) + app.mouse.y * .12, z); cam.up.set(0, 1, 0); cam.lookAt(wx * .4 * (1 - calm) + app.mouse.x * .35, wy * .4 * (1 - calm) + app.mouse.y * .2, z - 7); cam.rotation.z += Math.sin(z * .07) * .1 * (1 - calm) * (1 - sseg(p, .7, .8));
    this.key.position.set(2, 3, z + 5); this.key.target.position.set(0, 0, z - 6); this.lamp.position.set(0, -.1, z - 6.4);
    for (const c of this.sw) { this.q.setFromAxisAngle(c.ax, t * c.w + c.o + p * 9); this.v.set(c.x + Math.sin(t * .5 + c.o) * .06, c.y + Math.cos(t * .6 + c.o) * .06, c.z); this.sv.setScalar(c.s); c.m.setMatrixAt(c.i, this.mx.compose(this.v, this.q, this.sv)); } this.meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    const pt = eng.portrait; 
    const dz = z - this.word.position.z, br = clamp((3.9 - dz) / 3.9); this.ub.uBreak.value = br * br * 1.7 + br * .12; this.word.rotation.y = app.mouse.x * .15; if (pt) this.word.scale.setScalar(.72);
    if (br > .04 && !this.crunched) { this.crunched = true; app.sfx.crunch(1); app.punch(1.2); } if (br < .01) this.crunched = false;
    if (!eng.scene.fog) eng.scene.fog = new THREE.Fog('#000', 1, 30); eng.scene.fog.color.set('#2a0f2c').lerp(this.c || (this.c = new THREE.Color('#ffd89a')), sseg(p, .84, 1)); eng.scene.fog.near = 5; eng.scene.fog.far = lerp(34, 27, p);
    eng.scene.environment = app.envs.foil; eng.scene.environmentIntensity = 1; eng.scene.environmentRotation.set(0, 0, z * .05); eng.bloom.strength = .22; eng.fx.uVig.value = .42; eng.fx.uCon.value = .4; eng.fx.uSat.value = .15;
    if (p < .5) app.fade('#c9ced8', 1 - sseg(p, 0, .045)); else app.fade('#fff6e2', sseg(p, .93, 1));
  }
}
