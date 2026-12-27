import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { clamp, lerp } from '../util.js';

const Final = {
  uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, uBloom: { value: .3 }, uT: { value: 0 }, uHeat: { value: 0 }, uVig: { value: .3 }, uRes: { value: new THREE.Vector2(1, 1) }, uPunch: { value: 0 }, uCon: { value: .35 }, uSat: { value: .12 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse,tBloom; uniform float uBloom,uT,uHeat,uVig,uPunch,uCon,uSat; uniform vec2 uRes;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    vec3 tone(vec3 c){ float x=min(c.r,min(c.g,c.b)); c-=x<.08?x-6.25*x*x:.04; float p=max(c.r,max(c.g,c.b)); if(p<.76) return max(c,0.); float n=1.-.0576/(p-.52); c*=n/p; return max(mix(c,vec3(n),1.-1./(.15*(p-n)+1.)),0.); }
    void main(){ vec2 uv=vUv; vec2 c=uv-.5; float asp=uRes.x/uRes.y; uv-=c*uPunch*.06;
      if(uHeat>0.001){ vec2 q=vec2(uv.x*asp,uv.y); float a=n(vec2(q.x*9.,q.y*7.-uT*2.6)),b=n(vec2(q.x*21.+4.,q.y*15.-uT*4.4)); uv+=vec2(a-.5,b-.5)*vec2(.022,.03)*uHeat*(1.15-uv.y*.5); }
      float r2=dot(c,c); vec2 ab=c*uHeat*.35*r2*.035; vec3 col=vec3(texture2D(tDiffuse,uv+ab).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-ab).b); if(uBloom>0.) col+=texture2D(tBloom,uv).rgb*uBloom; col=tone(col); col=mix(12.92*col,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
      col=clamp(col,0.,1.); col=mix(col,col*col*(3.-2.*col),uCon); col=max(vec3(0.),mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.+uSat)); col*=1.-uVig*smoothstep(.12,.75,r2*1.7); col+=(h(vUv*uRes+fract(uT)*61.)-.5)*.022; gl_FragColor=vec4(col,1.); }`,
};

// What a scene leaves set for the renderer. Two scenes can be on screen at once, so each keeps its own copy
export class View {
  constructor() { this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion(); this.rot = new THREE.Euler(); this.fog = new THREE.Color(); this.fx = {}; }
  take(eng) { const { scene: s, camera: c, fx } = eng; this.pos.copy(c.position); this.quat.copy(c.quaternion); this.fog.copy(s.fog.color); this.near = s.fog.near; this.far = s.fog.far; this.env = s.environment; this.envI = s.environmentIntensity; this.rot.copy(s.environmentRotation); this.bloom = eng.bloom.strength; for (const k of LOOKS) this.fx[k] = fx[k].value; return this; }
  use(eng) { const { scene: s, camera: c } = eng; c.position.copy(this.pos); c.quaternion.copy(this.quat); c.updateMatrixWorld(); s.fog.color.copy(this.fog); s.fog.near = this.near; s.fog.far = this.far; s.environment = this.env; s.environmentIntensity = this.envI; s.environmentRotation.copy(this.rot); return this; }
  mix(eng, o, k) { eng.bloom.strength = lerp(this.bloom, o.bloom, k); for (const n of LOOKS) eng.fx[n].value = lerp(this.fx[n], o.fx[n], k); }
}
const LOOKS = ['uVig', 'uCon', 'uSat', 'uHeat'];

export const SEAM = 1.34; // the seam starts and ends this far from the middle of the screen, in half-heights

// Draws the scene. eng.dual puts a second one on screen:
//   portal: the next scene shows wherever the first one leaves the picture open (alpha 0)
//   seam:   the next scene comes up from below, under a running lip of sauce, with the chip in front of both
class WorldPass {
  constructor(eng) {
    this.eng = eng; const vertexShader = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', mk = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, tB: { value: null }, ...uniforms }, vertexShader, fragmentShader: `varying vec2 vUv; uniform sampler2D tA,tB; ${fragmentShader}` }));
    this.portal = mk({}, 'void main(){ vec4 a=texture2D(tA,vUv); gl_FragColor=vec4(a.rgb+texture2D(tB,vUv).rgb*(1.-clamp(a.a,0.,1.)),1.); }');
    this.seam = mk({ uK: { value: 0 }, uAsp: { value: 1 }, uT: { value: 0 }, uSoft: { value: .16 }, uX: { value: 0 }, uDip: { value: .2 }, uFlat: { value: 0 }, uGoo: { value: new THREE.Color() }, uSeed: { value: 0 } }, `
      uniform float uK,uAsp,uT,uSoft,uX,uDip,uFlat,uSeed; uniform vec3 uGoo;
      float h(float n){ return fract(sin(n*127.1+uSeed*3.7)*43758.5453); }
      float edge(float x){ float e=sin(3.14159*uK),y=mix(-${SEAM},${SEAM},uK)+e*(.06*sin(x*1.8+uT*.45+uSeed)+.03*sin(x*4.1-uT*.7+uSeed*2.));
        for(int i=0;i<8;i++){ float f=float(i),q=(x-(f-3.5)*.56-.18*sin(f*7.3+uSeed))/(.055+.06*h(f)); y-=e*(.06+.3*h(f+3.)*h(f+9.))*exp(-q*q); }
        float c=(x-uX)/.24; return y-e*uDip*exp(-c*c); }
      void main(){ vec2 p=(vUv*2.-1.)*vec2(uAsp,1.); float y=edge(p.x),s=(edge(p.x+.004)-edge(p.x-.004))/.008,g=1./sqrt(1.+s*s),d=(p.y-y)*g; const float W=.062;
        vec4 A=texture2D(tA,vUv),B=texture2D(tB,vUv); vec3 col;
        if(d>0.) col=A.rgb*mix(.72,1.,smoothstep(0.,.05,d));
        else if(d>-W){ float u=-d/W*2.-1.,z=sqrt(max(0.,1.-u*u)); vec3 n=vec3(vec2(-s,1.)*g*-u,z); float l=max(0.,dot(n,normalize(vec3(-.45,.65,.6)))),sp=pow(max(0.,dot(n,normalize(vec3(-.3,.5,.9)))),42.); vec3 c=uGoo*(.34+.86*l)+sp*.85+uGoo*pow(1.-z,2.)*.35; vec3 fl=mix(vec3(.004,.008,.045),uGoo,step(abs(u),.62)); col=mix(c,fl,uFlat); }
        else col=B.rgb*(1.-.5*exp((d+W)/.085)*smoothstep(0.,.12,uK));
        float k=smoothstep(-uSoft,uSoft,p.y-y+.02),m=clamp(1.-mix(B.a,A.a,k),0.,1.); gl_FragColor=vec4(mix(col,mix(B.rgb,A.rgb,k),m),1.); }`);
  }
  setSize(w, h) { this.sz = [w, h]; this.rt?.setSize(w, h); this.out?.setSize(w, h); }
  draw(r, target, box) { // box: part of the screen to draw, in -1..1
    const [W, H] = this.sz, px = (v, n) => clamp(Math.round((v * .5 + .5) * n), 0, n); target.scissorTest = !!box; if (box) { const x = px(box[0], W), y = px(box[1], H); target.scissor.set(x, y, Math.max(1, px(box[2], W) - x), Math.max(1, px(box[3], H) - y)); } r.setRenderTarget(target); r.render(this.eng.scene, this.eng.camera); target.scissorTest = false;
  }
  render(r, read) {
    const { eng } = this, d = eng.dual, ac = r.autoClear; r.autoClear = true;
    if (!d || d.k <= 0) { d?.show(0); this.draw(r, read); return read.texture; }
    if (d.k >= 1 || d.full) { d.show(1); this.draw(r, read); return read.texture; }
    const [W, H] = this.sz, rt = (this.rt ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: eng.samples })); let q = this.portal;
    if (d.seam) {
      const e = Math.sin(Math.PI * d.k), y = lerp(-SEAM, SEAM, d.k), u = (q = this.seam).material.uniforms, m = d.soft ?? .16; u.uK.value = d.k; u.uAsp.value = eng.aspect; u.uT.value = eng.t % 1000; u.uSoft.value = m; u.uX.value = d.x * eng.aspect; u.uDip.value = d.dip ?? .2; u.uFlat.value = d.flat || 0; u.uSeed.value = d.seed || 0; u.uGoo.value.set(d.goo);
      d.show(0); this.draw(r, read, [-1, y - e * .66 - m - .03, 1, 1]); d.show(1); this.draw(r, rt, [-1, -1, 1, y + e * .1 + m + .03]);
    } else { d.show(0); this.draw(r, read); d.show(1); this.draw(r, rt, d.box); }
    q.material.uniforms.tA.value = read.texture; q.material.uniforms.tB.value = rt.texture; r.autoClear = false; r.setRenderTarget((this.out ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }))); q.render(r); r.autoClear = ac; return this.out.texture;
  }
}

// Small bloom: soft threshold into a half-size mip, blur down five levels, add back up
class Bloom {
  constructor() {
    const v = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', mk = (frag, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: v, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; ${frag}`, ...o }));
    this.cut = mk('vec3 f(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(6.)); float l=dot(c,vec3(.2126,.7152,.0722)),m=max(l,max(c.r,max(c.g,c.b))*.55); return c*smoothstep(.82,1.25,m); } void main(){ gl_FragColor=vec4((f(vec2(-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.)))*.25,1.); }');
    this.down = mk('void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv-px).rgb+texture2D(t,vUv+px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor=vec4(c/8.,1.); }');
    this.up = mk('void main(){ vec3 c=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb)*2.; c+=texture2D(t,vUv+vec2(px.x*2.,0.)).rgb+texture2D(t,vUv-vec2(px.x*2.,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y*2.)).rgb+texture2D(t,vUv-vec2(0.,px.y*2.)).rgb; gl_FragColor=vec4(c/12.,1.); }', { blending: THREE.AdditiveBlending, transparent: true });
    this.rt = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); this.strength = .3;
  }
  setSize(w, h) { this.rt.forEach((r, i) => r.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  pass(r, q, from, to, w, h) { q.material.uniforms.t.value = from; q.material.uniforms.px.value.set(1 / w, 1 / h); r.setRenderTarget(to); q.render(r); }
  render(r, tex, w, h) { const R = this.rt, ac = r.autoClear; r.autoClear = false; this.pass(r, this.cut, tex, R[0], w, h); for (let i = 1; i < 6; i++) this.pass(r, this.down, R[i - 1].texture, R[i], R[i - 1].width, R[i - 1].height); for (let i = 5; i > 0; i--) this.pass(r, this.up, R[i].texture, R[i - 1], R[i].width, R[i].height); r.autoClear = ac; return R[0].texture; }
}

export class Engine {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.NoToneMapping; r.setClearColor('#000', 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#000', 1, 60); this.camera = new THREE.PerspectiveCamera(32, 1, .05, 220); this.maxDpr = Math.min(devicePixelRatio || 1, innerWidth < 800 ? 2 : 1.6); this.dpr = this.maxDpr;
    this.samples = this.maxDpr > 1.4 ? 2 : 4; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.samples }); this.world = new WorldPass(this); this.bloom = new Bloom();
    this.final = new FullScreenQuad(new THREE.ShaderMaterial({ ...Final, depthTest: false, depthWrite: false, toneMapped: false })); this.fx = this.final.material.uniforms; this.ms = 16;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.aspect = w / h; this.portrait = this.aspect < .85;
    this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); const W = Math.floor(w * this.dpr), H = Math.floor(h * this.dpr); this.rt.setSize(W, H); this.world.setSize(W, H); this.bloom.setSize(W, H); this.fx.uRes.value.set(w, h); this.onResize?.();
  }
  adapt(dt) { // drop resolution before dropping frames, climb back once things calm down
    if (this.locked) return; this.ms += (dt * 1000 - this.ms) * .03; this.cool = (this.cool ?? 2) - dt; if (this.cool > 0) return;
    if (this.ms > 21 && this.dpr > 1) { if (this.rose) this.cap = Math.max(1, this.dpr - .2); this.dpr = Math.max(1, this.dpr - .2); this.cool = 2.5; this.rose = false; this.resize(); }
    else if (this.ms < 17.6 && this.dpr < (this.cap ?? this.maxDpr)) { this.dpr = Math.min(this.cap ?? this.maxDpr, this.dpr + .2); this.cool = 8; this.rose = true; this.resize(); }
  }
  // Softbox environments: long strips read well on foil
  env({ sky = '#223', floor = '#111', strips = [] }) {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer);
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(sky) }, b: { value: new THREE.Color(floor) } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(-.35,.45,normalize(p).y)),1.); }' })));
    for (const [col, k, x, y, z, w, h] of strips) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    const t = pm.fromScene(s, .02).texture; pm.dispose(); return t;
  }
  // The light between two of these, mixed on the graphics card: every face of the two cubes, at every blur level
  mixEnv(a, b, k) {
    k = Math.round(k * 128) / 128; if (k <= 0) return a; if (k >= 1) return b; let m = this.em; const r = this.renderer, n = a.image.width || a.mipmaps[0].width, levels = a.mipmaps.length;
    if (!m) {
      m = this.em = { k: -1, rt: new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false }), q: new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: a }, b: { value: b }, k: { value: 0 }, lod: { value: 0 }, f: { value: new THREE.Matrix3() } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform samplerCube a,b; uniform float k,lod; uniform mat3 f; void main(){ vec3 d=f*vec3(v,1.); gl_FragColor=mix(textureLod(a,d,lod),textureLod(b,d,lod),k); }' })) };
      for (let l = 0; l < levels; l++) m.rt.texture.mipmaps.push({ width: n >> l, height: n >> l }); m.rt.texture.isPMREMTexture = true; // rows below: where a face's across, up and out point
      m.f = [[0, 0, 1, 0, -1, 0, -1, 0, 0], [0, 0, -1, 0, -1, 0, 1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
    }
    if (m.k !== k) { m.k = k; const u = m.q.material.uniforms, was = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; u.a.value = a; u.b.value = b; u.k.value = k; for (let l = 0; l < levels; l++) { u.lod.value = l; m.rt.viewport.set(0, 0, n >> l, n >> l); for (let i = 0; i < 6; i++) { u.f.value.set(...m.f[i]); r.setRenderTarget(m.rt, i, l); m.q.render(r); } } r.autoClear = ac; r.setRenderTarget(was); }
    return m.rt.texture;
  }
  render(t) {
    const r = this.renderer, fx = this.fx, b = this.bloom, on = b.strength > .02; fx.uT.value = t % 100; this.t = t; const tex = this.world.render(r, this.rt); fx.uBloom.value = on ? b.strength * .42 : 0;
    if (on) fx.tBloom.value = b.render(r, tex, this.rt.width, this.rt.height); fx.tDiffuse.value = tex; r.setRenderTarget(null); this.final.render(r);
  }
}

export function makeSky() {
  const u = { uTop: { value: new THREE.Color('#070c2c') }, uBot: { value: new THREE.Color('#27337a') }, uRayA: { value: new THREE.Color('#c8391a') }, uRayB: { value: new THREE.Color('#f2852a') }, uGlow: { value: new THREE.Color('#ffc353') }, uDay: { value: 0 }, uT: { value: 0 }, uStar: { value: 1 }, uC: { value: new THREE.Vector2(0, .04) }, uEdge: { value: .28 }, uMoon: { value: 1 }, uMP: { value: new THREE.Vector2(.335, .335) }, uSea: { value: 0 }, uSeaCol: { value: new THREE.Color('#1473b5') } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uTop,uBot,uRayA,uRayB,uGlow,uSeaCol; uniform float uDay,uT,uStar,uMoon,uSea,uEdge; uniform vec2 uC,uMP;
      float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){ vec3 n=normalize(d); vec2 q=n.xy/max(.05,-n.z); vec3 col=mix(uBot,uTop,smoothstep(-.02,.5,n.y));
        if(uStar>0.){ vec3 g=n*95.; vec3 i=floor(g); float r=h(i); vec3 f=fract(g)-.5; float s=smoothstep(.2,.0,length(f+(.3*(vec3(h(i+1.),h(i+2.),h(i+3.))-.5))))*step(.985,r)*smoothstep(-.02,.2,n.y); col+=s*uStar*(.6+.4*sin(uT*2.+r*900.)); }
        if(uMoon>0.&&n.z<0.){ vec2 m=q-uMP; float a=smoothstep(.0535,.052,length(m)); float b=smoothstep(.05,.0515,length(m-vec2(.024,.012))); col=mix(col,vec3(.98,.95,.82)*1.15,a*b*uMoon); col+=vec3(.25,.28,.5)*uMoon*.35*exp(-length(m)*7.); }
        if(uDay>0.){ vec2 p=q-uC; float an=atan(p.y,p.x)+uT*.035; float r=length(p); float ray=smoothstep(-.06,.06,sin(an*13.)); vec3 dc=mix(uRayA,uRayB,ray); dc=mix(dc,uGlow,exp(-r*3.4)*.95); dc=mix(dc,uGlow*.95,smoothstep(.12,-.1,q.y)*.35); float rv=uDay*3.4; float k=n.z<0.?1.-smoothstep(rv-uEdge,rv,r):0.; k=max(k,smoothstep(.85,.97,uDay)); float rim=n.z<0.?exp(-pow((r-rv+.1)*7.,2.))*(1.-smoothstep(.6,1.,uDay)):0.; rim*=smoothstep(.02,.3,uDay); col+=vec3(.8,.22,.16)*.3*exp(-max(0.,r-rv+.08)*7.)*(1.-smoothstep(.3,.7,uDay))*smoothstep(0.,.07,uDay); col=mix(col,dc,k)+rim*vec3(1.,.8,.4); }
        if(uSea>0.){ float s=smoothstep(.002,-.002,n.y); float w=.5+.5*sin(n.x*260./(abs(n.y)*30.+.3)+uT*1.4); col=mix(col,uSeaCol*(.9+.25*w*smoothstep(-.14,0.,n.y)),s*uSea); }
        gl_FragColor=vec4(col,1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; return { mesh: m, u };
}
