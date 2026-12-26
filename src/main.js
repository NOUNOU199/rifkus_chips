import * as THREE from 'three';
import gsap from 'gsap';
import Lenis from 'lenis';
import { Engine } from './gl/engine.js';
import { loadBag, loadPacks } from './gl/bag.js';
import { loadWords } from './gl/words.js';
import { foilNormal, grainNormal } from './gl/textures.js';
import { CHIP, chipMat } from './gl/chips.js';
import { Street } from './acts/street.js';
import { Tunnel } from './acts/tunnel.js';
import { Line } from './acts/line.js';
import { Flavors } from './acts/flavors.js';
import { HeroChip } from './gl/herochip.js';
import { Terrace } from './acts/terrace.js';
import { FLAVORS } from './flavors.js';
import { Sfx } from './sound.js';
import { clamp, damp } from './util.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const qs = new URLSearchParams(location.search), root = document.documentElement, loader = $('#loader');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tick = (n = 1) => new Promise((r) => { let i = n; const f = () => (i-- > 0 ? requestAnimationFrame(f) : r()); f(); });

const app = { mouse: { x: 0, y: 0 }, to: { x: 0, y: 0 }, sfx: new Sfx(), vel: 0, calm, envs: {}, lib: {}, fadeK: 0 };
const fadeCol = {};
app.fade = (hex, k) => { const fx = app.eng.fx; fadeCol[hex] ||= new THREE.Color(hex).convertLinearToSRGB(); fx.uFadeCol.value.copy(fadeCol[hex]); fx.uFade.value = k; };
const tv = new THREE.Vector3();
app.toCam = (v) => { const c = app.eng.camera; c.updateMatrixWorld(); tv.copy(v).applyMatrix4(c.matrixWorldInverse); const T = Math.tan(c.fov * Math.PI / 360) * -tv.z; return { x: tv.x / (T * c.aspect), y: tv.y / T, d: -tv.z }; };
app.punch = (k) => { if (!calm) gsap.fromTo(app.eng.fx.uPunch, { value: k }, { value: 0, duration: .8, ease: 'expo.out', overwrite: true }); };

$('#fl').innerHTML = FLAVORS.map((f, i) => `<article class="fl beat" data-i="${i}" style="--fm:${f.main};--fd:${f.deep};--fi:${f.ink}"><h3>${f.ar}</h3><p class="fr" lang="fr">${f.fr}</p><p class="ln">${f.line}</p><p class="kd">${f.kind}</p></article>`).join('');

async function boot() {
  history.scrollRestoration = 'manual'; scrollTo(0, 0);
  let done = 0; const total = FLAVORS.length + 10, step = async () => { loader.style.setProperty('--k', ++done / total); await tick(); };
  const eng = (app.eng = new Engine($('#gl'))); eng.locked = qs.has('hq');
  await Promise.all([document.fonts.load('40px Lalezar', 'ريفكوس'), document.fonts.load('500 20px Readex', 'ريفكوس'), loadBag(), loadWords(), Terrace.init()]); await step();
  await loadPacks(FLAVORS, step);
  app.lib.foil = foilNormal(384); app.lib.grain = grainNormal(256); await step();
  app.lib.geo = Object.fromEntries(Object.entries(CHIP).map(([k, f]) => [k, f(k === 'ball' ? 0 : .5)])); app.lib.geoHi = { cone: CHIP.cone(2), ring: CHIP.ring(3), potato: CHIP.potato(2.5) }; app.lib.mat = chipMat(app.lib.grain); app.lib.grain.repeat.set(3, 3); await step();
  Object.assign(app.envs, {
    night: eng.env({ sky: '#141c55', floor: '#0a0c28', strips: [['#ffb45e', 5, -7, 2, 4, 2, 9], ['#7f9bff', 4, 7, 4, 5, 3, 8], ['#ffffff', 6, 1, 9, 4, 8, 1.6], ['#ff8a3a', 2.5, 0, -7, 4, 10, 2]] }),
    day: eng.env({ sky: '#ffb45a', floor: '#a8330f', strips: [['#fff4d8', 6, -6, 3, 6, 2, 9], ['#ffffff', 6, 6, 6, 5, 2.4, 9], ['#fff1c0', 5, 0, 10, 2, 9, 2]] }),
    foil: eng.env({ sky: '#3a2418', floor: '#160a22', strips: [['#fff2dc', 5, -6, 5, 3, 1.1, 12], ['#ffb054', 4, 6, 3, -3, 1.4, 12], ['#ffffff', 4, 0, 9, 0, 9, .8], ['#ff6a1a', 3, 0, -8, 0, 9, 1.6], ['#5f8cff', 3, -8, -2, -2, 1.2, 10]] }),
    noon: eng.env({ sky: '#8fd0f5', floor: '#e7c39a', strips: [['#ffffff', 5, -6, 5, 6, 3, 8], ['#fffaf0', 4.5, 6, 7, 4, 3, 7], ['#ffffff', 3, 0, 9, 1, 10, 2]] }),
    hot: eng.env({ sky: '#4a0a04', floor: '#ff4a0a', strips: [['#ff6a1a', 6, -7, -1, 4, 2, 9], ['#ffb14a', 5, 7, 1, 4, 2, 9], ['#ffe0c0', 5, 0, 9, 4, 8, 1.4]] }),
    cheese: eng.env({ sky: '#fff0bd', floor: '#d07a08', strips: [['#ffffff', 5, -6, 4, 5, 2, 8], ['#fff6da', 4, 6, 6, 4, 3, 6], ['#ffffff', 3.5, 0, 9, 2, 9, 1.4]] }),
    sauce: eng.env({ sky: '#e8402a', floor: '#3a0202', strips: [['#ffffff', 7, -5, 4, 5, 1.1, 8], ['#ffffff', 6, 5, 5, 4, 1.6, 6], ['#ffd8cc', 5, 0, 9, 1, 8, 1]] }),
    lamp: eng.env({ sky: '#3b2a6e', floor: '#3a1820', strips: [['#ffcf86', 6, -4, 6, 4, 4, 3], ['#ff9a52', 4, 6, 2, 4, 2, 7], ['#8f7ae0', 2.5, 0, 6, -6, 12, 2]] }),
  }); await step();
  const street = new Street(app); await step(); const tunnel = new Tunnel(app); await step(); const line = new Line(app); await step(); app.chip = new HeroChip(app); await step(); const flavors = new Flavors(app); await step(); const terrace = new Terrace(app); await step();
  Object.assign(app, { street, tunnel, line, flavors, terrace });

  const map = { hero: street, tear: street, tunnel, flavors, line, terrace }, worlds = [street, tunnel, flavors, line, terrace], chip = app.chip;
  // Shaders are compiled one world at a time, in the format the composer draws to (three's
  // compile() ignores visibility, so a world joins the scene only for its own turn).
  const tiny = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples: 4 });
  const warm = async (w) => {
    const R = eng.renderer, sc = eng.scene, rest = sc.children.slice(), solo = (f) => { const s = [sc.fog, sc.environment, sc.environmentIntensity, eng.camera.position.clone(), eng.camera.quaternion.clone(), w.group.visible]; rest.forEach((o) => sc.remove(o)); sc.add(w.group, chip.group, chip.crumbs); w.group.visible = true; const cv = chip.group.visible; chip.group.visible = true; const r = f(); chip.group.visible = cv; R.setRenderTarget(null); sc.remove(w.group, chip.group, chip.crumbs); rest.forEach((o) => sc.add(o)); [sc.fog, sc.environment, sc.environmentIntensity] = s; eng.camera.position.copy(s[3]); eng.camera.quaternion.copy(s[4]); w.group.visible = s[5]; return r; };
    await solo(() => { sc.fog = new THREE.Fog('#000', 1, 60); sc.environment = app.envs.day; R.setRenderTarget(tiny); return R.compileAsync(sc, eng.camera); });
    const tex = new Set(); w.group.traverse((o) => [].concat(o.material || []).forEach((m) => ['map', 'normalMap'].forEach((k) => m[k] && tex.add(m[k])))); for (const x of tex) { R.initTexture(x); if (w !== street) await tick(); }
    solo(() => { sc.fog = new THREE.Fog('#000', 1, 60); sc.environment = app.envs.day; R.setRenderTarget(tiny); R.render(sc, eng.camera); });
    sc.add(w.group); w.group.visible = false;
  };
  eng.scene.add(chip.group, chip.crumbs); await warm(street); street.enterHero(.35); app.fade('#000', 0); eng.fx.uHeat.value = 0; await step();

  const acts = $$('.act').map((el) => ({ el, id: el.dataset.act, w: map[el.dataset.act], beats: $$('.beat:not(.fl)', el).map((b) => ({ b, a: +b.dataset.in, z: +b.dataset.out })) }));
  const measure = () => { const vh = innerHeight; acts.forEach((a, i) => { a.top = a.el.offsetTop; a.h = a.el.offsetHeight - (i === acts.length - 1 ? vh : 0); }); app.max = document.body.scrollHeight - vh; };
  measure(); eng.onResize = measure; new ResizeObserver(measure).observe($('main'));
  const lenis = (app.lenis = new Lenis({ lerp: calm ? 1 : .085, wheelMultiplier: .9, autoRaf: false }));

  wire(app, acts, lenis);
  const cord = $('#cord'), fl = $$('.fl'); let cur = null, curAct = null, last = performance.now(), T = 0, cr = 0, ci = -1;
  const frame = (now) => {
    if (!app.manual) requestAnimationFrame(frame); const dt = app.manual ? app.manual : Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; T += dt; if (!app.manual) { lenis.raf(now); if (app.warm) eng.adapt(dt); }
    const y = app.forceY ?? window.scrollY; app.vel = damp(app.vel, app.manual ? 0 : lenis.velocity || 0, 8, dt); app.mouse.x = damp(app.mouse.x, app.to.x, 4, dt); app.mouse.y = damp(app.mouse.y, app.to.y, 4, dt);
    let a = acts[0]; for (const k of acts) if (y >= k.top - 1) a = k; const p = clamp((y - a.top) / a.h);
    if (a.w !== cur) { if (cur) { cur.leave?.(); cur.group.visible = false; } cur = a.w; if (!cur.group.parent) eng.scene.add(cur.group); cur.group.visible = true; eng.fx.uHeat.value = 0; cur.enter?.(); if (T > 1) app.sfx.whoosh(); } if (a !== curAct) { curAct = a; document.body.dataset.act = a.id; }
    if (cur === street) { const h = a.id === 'hero' ? p : 1, r = a.id === 'tear' ? p : 0; street.update(h, r, dt, T); chip.update(street.goal(h, r), dt, T); }
    else if (cur.pre) { cur.pre(); chip.update(cur.goal(p, T), dt, T); cur.update(p, dt, T); } else { cur.update(p, dt, T); chip.update(cur.goal(p, T), dt, T); }
    if (a.id === 'tear' && p > .4 && p < .58 && app.vel > 1) app.sfx.rip();
    for (const k of acts) for (const b of k.beats) b.b.classList.toggle('on', k === a && p >= b.a && p < b.z);
    const fi = a.id === 'flavors' ? flavors.idx : -1; if (a.id === 'flavors') ci = flavors.i; fl.forEach((e, i) => e.classList.toggle('on', i === fi));
    cr = damp(cr, clamp(app.vel * -.7, -38, 38), 6, dt); cord.style.setProperty('--p', y / app.max); cord.style.setProperty('--r', `${cr + Math.sin(T * 1.6) * 5}deg`); cord.style.setProperty('--c', ci >= 0 && a.id === 'flavors' ? FLAVORS[ci].main : '#d8201a');
    eng.render(T);
  };
  app.frame = frame; app.acts = acts; window.__app = app;
  document.body.classList.remove('loading'); measure(); lenis.resize(); requestAnimationFrame(frame);
  app.ready = (async () => { await tick(20); for (const w of worlds.slice(1)) if (!w.group.parent) { await warm(w); if (cur === w) w.group.visible = true; await tick(4); } app.warm = performance.now(); })();
  if (qs.has('auto')) app.ready.then(() => autopilot(app, lenis));
}

function wire(app, acts, lenis) {
  const { sfx } = app, un = () => sfx.unlock(); ['pointerdown', 'keydown'].forEach((k) => addEventListener(k, un, { capture: true }));
  $('#snd').addEventListener('click', (e) => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); sfx.set(on); if (on) sfx.crunch(.7); });
  $('#go').addEventListener('click', (e) => { e.preventDefault(); const a = acts.find((k) => k.id === 'flavors'); lenis.scrollTo(a.top + a.h * .03, { duration: calm ? 0 : 7, easing: (t) => t * t * (3 - 2 * t) }); });
  $('.logo').addEventListener('click', (e) => { e.preventDefault(); lenis.scrollTo(0, { immediate: true }); });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { app.to.x = (e.clientX / innerWidth) * 2 - 1; app.to.y = -((e.clientY / innerHeight) * 2 - 1); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyP') autopilot(app, lenis); if (e.code === 'KeyH') document.body.classList.toggle('film'); });
}

// Hands-free run for screen recording: open with ?auto (or ?auto=60 for a 60 second run), or press P
function autopilot(app, lenis) {
  if (app.flying) { lenis.stop(); lenis.start(); app.flying = false; document.body.classList.remove('film'); return; }
  app.flying = true; document.body.classList.add('film'); const { acts } = app, run = [['hero', 1, 1.6], ['tear', .34, 4], ['tear', 1, 6], ['tunnel', 1, 9], ['flavors', 1, 34], ['line', 1, 8], ['terrace', 1, 3.5]], K = (+qs.get('auto') || 0) > 10 ? (+qs.get('auto') - 7) / run.reduce((s, r) => s + r[2], 0) : 1;
  const at = (id, p) => { const a = acts.find((k) => k.id === id); return a.top + a.h * p; }, go = (y, s) => new Promise((r) => lenis.scrollTo(y, { duration: s, easing: (t) => t, onComplete: r, force: true })), wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
  (async () => { lenis.scrollTo(0, { immediate: true }); await app.ready; app.street.enterHero(.2); await wait(3); for (const [id, p, s] of run) { if (!app.flying) return; await go(at(id, p), s * K); } await wait(4); app.flying = false; document.body.classList.remove('film'); })();
}

boot().catch((e) => { console.error(e); loader.innerHTML = '<p>المتصفح تاعك ما يقدرش يفتح التجربة ثلاثية الأبعاد. جرّب Chrome ولا Safari جديد.</p>'; });
