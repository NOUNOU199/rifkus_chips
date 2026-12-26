import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { clamp } from '../util.js';

const Final = {
  uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, uBloom: { value: .3 }, uT: { value: 0 }, uHeat: { value: 0 }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Color('#000') }, uVig: { value: .3 }, uAb: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uPunch: { value: 0 }, uCon: { value: .35 }, uSat: { value: .12 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse,tBloom; uniform float uBloom,uT,uHeat,uFade,uVig,uAb,uPunch,uCon,uSat; uniform vec3 uFadeCol; uniform vec2 uRes;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    vec3 tone(vec3 c){ float x=min(c.r,min(c.g,c.b)); c-=x<.08?x-6.25*x*x:.04; float p=max(c.r,max(c.g,c.b)); if(p<.76) return max(c,0.); float n=1.-.0576/(p-.52); c*=n/p; return max(mix(c,vec3(n),1.-1./(.15*(p-n)+1.)),0.); }
    void main(){ vec2 uv=vUv; vec2 c=uv-.5; float asp=uRes.x/uRes.y; uv-=c*uPunch*.06;
      if(uHeat>0.001){ vec2 q=vec2(uv.x*asp,uv.y); float a=n(vec2(q.x*9.,q.y*7.-uT*2.6)),b=n(vec2(q.x*21.+4.,q.y*15.-uT*4.4)); uv+=vec2(a-.5,b-.5)*vec2(.022,.03)*uHeat*(1.15-uv.y*.5); }
      float r2=dot(c,c); vec2 ab=c*(uAb+uHeat*.35)*r2*.035; vec3 col=vec3(texture2D(tDiffuse,uv+ab).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-ab).b); if(uBloom>0.) col+=texture2D(tBloom,uv).rgb*uBloom; col=tone(col); col=mix(12.92*col,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
      col=clamp(col,0.,1.); col=mix(col,col*col*(3.-2.*col),uCon); col=max(vec3(0.),mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.+uSat)); col*=1.-uVig*smoothstep(.12,.75,r2*1.7); col+=(h(vUv*uRes+fract(uT)*61.)-.5)*.022; col=mix(col,uFadeCol,uFade); gl_FragColor=vec4(col,1.); }`,
};

const GROW = 1.3; // how far past the corners the tear opens

// Draws the scene; when an act sets eng.dual, a second world is torn open over the first
class WorldPass {
  constructor(eng) {
    this.eng = eng;
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, tB: { value: null }, uK: { value: 0 }, uC: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uRim: { value: new THREE.Color('#fff') } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tA,tB; uniform float uK,uAsp; uniform vec2 uC; uniform vec3 uRim;
        float h(float n){return fract(sin(n*127.1)*43758.5453);} float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
        void main(){ vec2 p=(vUv*2.-1.-uC)*vec2(uAsp,1.); float r=length(p),a=atan(p.y,p.x)/6.28318+.5; float R=length((1.+abs(uC))*vec2(uAsp,1.))*${GROW.toFixed(2)}*uK;
          float w=abs(fract(a*34.)-.5)*.05+(n1(a*90.)-.5)*.05+(sin(a*6.28318*3.+2.)+sin(a*6.28318*5.))*.045; w=mix(w,(sin(a*18.85+2.)+sin(a*31.4))*.045,smoothstep(.02,.0,min(a,1.-a))); float d=R*(1.+w)-r; float t=.022+.02*n1(a*60.);
          if(d<0.){ gl_FragColor=vec4(texture2D(tA,vUv).rgb*(1.-.5*smoothstep(-.2,0.,d)*smoothstep(0.,.05,uK)),1.); } else if(d<t){ gl_FragColor=vec4(mix(uRim,vec3(1.05),.55+.45*n1(a*240.+d*90.)),1.); } else gl_FragColor=vec4(texture2D(tB,vUv).rgb*mix(.62,1.,smoothstep(0.,.1,d-t)),1.); }`,
    }));
    // Stamps the hole into the depth buffer first, so the old world is not shaded where the new one will cover it
    this.mask = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.ShaderMaterial({ colorWrite: false, fog: false, uniforms: { uM: { value: new THREE.Vector4() } }, vertexShader: 'uniform vec4 uM; void main(){ gl_Position=vec4(uM.xy+position.xy*uM.zw,-.9999,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' })); this.mask.frustumCulled = false; this.mask.renderOrder = -1000; this.mask.visible = false; eng.scene.add(this.mask);
  }
  setSize(w, h) { this.sz = [w, h]; this.rt?.setSize(w, h); this.out?.setSize(w, h); }
  render(r, read) {
    const { eng } = this, d = eng.dual, ac = r.autoClear, A = eng.aspect; r.autoClear = true;
    const full = d ? Math.hypot((1 + Math.abs(d.x)) * A, 1 + Math.abs(d.y)) : 1, R = d ? full * GROW * d.k : 0;
    if (R * .84 > full) { d.show(1); r.setRenderTarget(read); r.render(eng.scene, eng.camera); r.autoClear = ac; return read.texture; } // the old world is already out of sight
    d?.show(0); if (d) { const m = R * .84; this.mask.visible = m > .02; this.mask.material.uniforms.uM.value.set(d.x, d.y, m / A, m); } r.setRenderTarget(read); r.render(eng.scene, eng.camera); this.mask.visible = false; let out = read.texture;
    if (d && d.k > .001) {
      const [W, H] = this.sz, rt = (this.rt ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: eng.samples })), px = (v, n) => clamp(Math.round((v * .5 + .5) * n), 0, n), q = R * 1.18;
      const x0 = px(d.x - q / A, W), x1 = px(d.x + q / A, W), y0 = px(d.y - q, H), y1 = px(d.y + q, H); rt.scissorTest = true; rt.scissor.set(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); // only draw what the hole shows
      d.show(1); r.setRenderTarget(rt); r.render(eng.scene, eng.camera);
      const u = this.quad.material.uniforms; u.tA.value = read.texture; u.tB.value = rt.texture; u.uK.value = d.k; u.uC.value.set(d.x, d.y); u.uAsp.value = A; u.uRim.value.set(d.rim); r.autoClear = false; r.setRenderTarget((this.out ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }))); this.quad.render(r); out = this.out.texture;
    }
    r.autoClear = ac; return out;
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
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(32, 1, .05, 220); this.maxDpr = Math.min(devicePixelRatio || 1, innerWidth < 800 ? 2 : 1.6); this.dpr = this.maxDpr;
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
  render(t) {
    const r = this.renderer, fx = this.fx, b = this.bloom, on = b.strength > .02; fx.uT.value = t % 100; const tex = this.world.render(r, this.rt); fx.uBloom.value = on ? b.strength * .42 : 0;
    if (on) fx.tBloom.value = b.render(r, tex, this.rt.width, this.rt.height); fx.tDiffuse.value = tex; r.setRenderTarget(null); this.final.render(r);
  }
}

export function makeSky() {
  const u = { uTop: { value: new THREE.Color('#070c2c') }, uBot: { value: new THREE.Color('#27337a') }, uRayA: { value: new THREE.Color('#c8391a') }, uRayB: { value: new THREE.Color('#f2852a') }, uGlow: { value: new THREE.Color('#ffc353') }, uDay: { value: 0 }, uT: { value: 0 }, uStar: { value: 1 }, uC: { value: new THREE.Vector2(0, .04) }, uMoon: { value: 1 }, uSea: { value: 0 }, uSeaCol: { value: new THREE.Color('#1473b5') } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uTop,uBot,uRayA,uRayB,uGlow,uSeaCol; uniform float uDay,uT,uStar,uMoon,uSea; uniform vec2 uC;
      float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){ vec3 n=normalize(d); vec2 q=n.xy/max(.05,-n.z); vec3 col=mix(uBot,uTop,smoothstep(-.02,.5,n.y));
        if(uStar>0.){ vec3 g=n*95.; vec3 i=floor(g); float r=h(i); vec3 f=fract(g)-.5; float s=smoothstep(.2,.0,length(f+(.3*(vec3(h(i+1.),h(i+2.),h(i+3.))-.5))))*step(.985,r)*smoothstep(-.02,.2,n.y); col+=s*uStar*(.6+.4*sin(uT*2.+r*900.)); }
        if(uMoon>0.&&n.z<0.){ vec2 m=q-vec2(.335,.335); float a=smoothstep(.0535,.052,length(m)); float b=smoothstep(.05,.0515,length(m-vec2(.024,.012))); col=mix(col,vec3(.98,.95,.82)*1.15,a*b*uMoon); col+=vec3(.25,.28,.5)*uMoon*.35*exp(-length(m)*7.); }
        if(uDay>0.){ vec2 p=q-uC; float an=atan(p.y,p.x)+uT*.035; float r=length(p); float ray=smoothstep(-.06,.06,sin(an*13.)); vec3 dc=mix(uRayA,uRayB,ray); dc=mix(dc,uGlow,exp(-r*3.4)*.95); dc=mix(dc,uGlow*.95,smoothstep(.12,-.1,q.y)*.35); float rv=uDay*3.4; float k=n.z<0.?smoothstep(rv,rv-.28,r):step(.95,uDay); float rim=n.z<0.?exp(-pow((r-rv+.1)*7.,2.))*(1.-smoothstep(.6,1.,uDay)):0.; col=mix(col,dc,k)+rim*vec3(1.,.8,.4); }
        if(uSea>0.){ float s=smoothstep(.002,-.002,n.y); float w=.5+.5*sin(n.x*260./(abs(n.y)*30.+.3)+uT*1.4); col=mix(col,uSeaCol*(.9+.25*w*smoothstep(-.14,0.,n.y)),s*uSea); }
        gl_FragColor=vec4(col,1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; return { mesh: m, u };
}
