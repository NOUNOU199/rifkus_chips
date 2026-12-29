import * as THREE from 'three';
import gsap from 'gsap';
import Lenis from 'lenis';
import { Engine, View } from './gl/engine.js';
import { loadBag, loadPacks } from './gl/bag.js';
import { loadWords } from './gl/words.js';
import { filmNormal, grainNormal, lining } from './gl/textures.js';
import { CHIP, chipMat } from './gl/chips.js';
import { Street } from './acts/street.js';
import { Tunnel } from './acts/tunnel.js';
import { Line } from './acts/line.js';
import { Flavors } from './acts/flavors.js';
import { HeroChip } from './gl/herochip.js';
import { Terrace } from './acts/terrace.js';
import { FLAVORS } from './flavors.js';
import { Sfx } from './sound.js';
import { Fx } from './gl/fx.js';
import { Poke } from './poke.js';
import { clamp, damp, sseg, glide } from './util.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const qs = new URLSearchParams(location.search), root = document.documentElement, loader = $('#loader');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tick = (n = 1) => new Promise((r) => { let i = n; const f = () => (i-- > 0 ? requestAnimationFrame(f) : r()); f(); });

const app = { mouse: { x: 0, y: 0 }, to: { x: 0, y: 0 }, sfx: new Sfx(), vel: 0, calm, envs: {}, lib: {} };
const tv = new THREE.Vector3();
app.toCam = (v) => { const c = app.eng.camera; c.updateMatrixWorld(); tv.copy(v).applyMatrix4(c.matrixWorldInverse); const T = Math.tan(c.fov * Math.PI / 360) * -tv.z; return { x: tv.x / (T * c.aspect), y: tv.y / T, d: -tv.z }; };

$('#fl').innerHTML = FLAVORS.map((f, i) => `<article class="fl" data-i="${i}" style="--fm:${f.main};--fd:${f.deep};--fi:${f.ink}"><h3>${f.ar}</h3><p class="fr" lang="fr">${f.fr}</p><p class="ln">${f.line}</p><p class="kd">${f.kind}</p></article>`).join('');

async function boot() {
  history.scrollRestoration = 'manual'; scrollTo(0, 0);
  let done = 0; const total = FLAVORS.length + 10, step = async () => { loader.style.setProperty('--k', ++done / total); await tick(); };
  const eng = (app.eng = new Engine($('#gl'))); eng.locked = qs.has('hq');
  await Promise.all([document.fonts.load('40px Lalezar', 'ريفكوس'), document.fonts.load('500 20px Readex', 'ريفكوس'), loadBag(), loadWords(), Terrace.init()]); await step();
  await loadPacks(FLAVORS, step);
  app.lib.film = filmNormal(); app.lib.lining = lining(); app.lib.grain = grainNormal(256); await step();
  app.lib.geo = Object.fromEntries(Object.entries(CHIP).map(([k, f]) => [k, f(k === 'ball' ? 0 : .5)])); app.lib.geoHi = { ring: CHIP.ring(3) }; app.lib.mat = chipMat(app.lib.grain); app.lib.grain.repeat.set(3, 3); await step();
  Object.assign(app.envs, {
    night: eng.env({ sky: '#141c55', floor: '#0a0c28', strips: [['#ffb45e', 5, -7, 2, 4, 2, 9], ['#7f9bff', 4, 7, 4, 5, 3, 8], ['#ffffff', 6, 1, 9, 4, 8, 1.6], ['#ff8a3a', 2.5, 0, -7, 4, 10, 2]] }),
    day: eng.env({ sky: '#ffb45a', floor: '#a8330f', strips: [['#fff4d8', 6, -6, 3, 6, 2, 9], ['#ffffff', 6, 6, 6, 5, 2.4, 9], ['#fff1c0', 5, 0, 10, 2, 9, 2]] }),
    lining: eng.env({ sky: '#8f857b', floor: '#5c4638', strips: [['#fff6e8', 2.9, -6, 5, 3, 3.4, 10], ['#ffdca8', 2.3, 7, 1, -3, 2.6, 10], ['#ffffff', 2.4, 0, 9, 2, 9, 2.6], ['#c9d6e6', 1.6, 3, -7, 4, 8, 3]] }),
    noon: eng.env({ sky: '#8fd0f5', floor: '#e7c39a', strips: [['#ffffff', 5, -6, 5, 6, 3, 8], ['#fffaf0', 4.5, 6, 7, 4, 3, 7], ['#ffffff', 3, 0, 9, 1, 10, 2]] }),
    hot: eng.env({ sky: '#4a0a04', floor: '#ff4a0a', strips: [['#ff6a1a', 6, -7, -1, 4, 2, 9], ['#ffb14a', 5, 7, 1, 4, 2, 9], ['#ffe0c0', 5, 0, 9, 4, 8, 1.4]] }),
    cheese: eng.env({ sky: '#fff0bd', floor: '#d07a08', strips: [['#ffffff', 5, -6, 4, 5, 2, 8], ['#fff6da', 4, 6, 6, 4, 3, 6], ['#ffffff', 3.5, 0, 9, 2, 9, 1.4]] }),
    sauce: eng.env({ sky: '#e8402a', floor: '#3a0202', strips: [['#ffffff', 7, -5, 4, 5, 1.1, 8], ['#ffffff', 6, 5, 5, 4, 1.6, 6], ['#ffd8cc', 5, 0, 9, 1, 8, 1]] }),
    lamp: eng.env({ sky: '#3b2a6e', floor: '#3a1820', strips: [['#ffcf86', 6, -4, 6, 4, 4, 3], ['#ff9a52', 4, 6, 2, 4, 2, 7], ['#8f7ae0', 2.5, 0, 6, -6, 12, 2]] }),
  }); await step();
  const street = new Street(app); await step(); const tunnel = new Tunnel(app); await step(); const line = new Line(app); await step(); app.chip = new HeroChip(app); app.fx = new Fx(app.lib); app.poke = new Poke(app); await step(); const flavors = new Flavors(app); await step(); const terrace = new Terrace(app); await step();
  Object.assign(app, { street, tunnel, line, flavors, terrace }); flavors.prime();

  const map = { hero: street, tear: street, tunnel, flavors, line, terrace }, worlds = [street, tunnel, flavors, line, terrace], chip = app.chip;
  // Shaders are compiled one world at a time, in the format the composer draws to (three's
  // compile() ignores visibility, so a world joins the scene only for its own turn).
  const tiny = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples: 4 });
  const warm = async (w) => {
    const R = eng.renderer, sc = eng.scene, rest = sc.children.slice(), solo = (f) => { const s = [sc.environment, sc.environmentIntensity, eng.camera.position.clone(), eng.camera.quaternion.clone(), w.group.visible]; rest.forEach((o) => sc.remove(o)); sc.add(w.group, chip.group, chip.crumbs, app.fx.group); const fv = app.fx.group.visible; app.fx.group.visible = true; w.group.visible = true; const cv = chip.group.visible, vv = [chip.vox.visible, chip.hull.visible]; chip.group.visible = true; if (w === flavors) chip.vox.visible = chip.hull.visible = true; const r = f(); chip.group.visible = cv; [chip.vox.visible, chip.hull.visible] = vv; R.setRenderTarget(null); app.fx.group.visible = fv; sc.remove(w.group, chip.group, chip.crumbs, app.fx.group); rest.forEach((o) => sc.add(o)); [sc.environment, sc.environmentIntensity] = s; eng.camera.position.copy(s[2]); eng.camera.quaternion.copy(s[3]); w.group.visible = s[4]; return r; };
    await solo(() => { sc.environment = app.envs.day; R.setRenderTarget(tiny); return R.compileAsync(sc, eng.camera); });
    const tex = new Set(); w.group.traverse((o) => [].concat(o.material || []).forEach((m) => ['map', 'normalMap', 'emissiveMap', 'bumpMap'].forEach((k) => m[k] && tex.add(m[k])))); for (const x of tex) { R.initTexture(x); if (w !== street) await tick(); }
    solo(() => { sc.environment = app.envs.day; R.setRenderTarget(tiny); R.render(sc, eng.camera); });
    sc.add(w.group); w.group.visible = false;
  };
  eng.scene.add(chip.group, chip.crumbs, app.fx.group); await warm(street); if (!qs.has('auto')) street.enterHero(.35); await step();

  const acts = $$('.act').map((el) => ({ el, id: el.dataset.act, w: map[el.dataset.act], beats: $$('.beat', el).map((b) => ({ b, a: +b.dataset.in, z: +b.dataset.out })) }));
  const measure = () => { const vh = innerHeight; acts.forEach((a, i) => { a.top = a.el.offsetTop; a.h = a.el.offsetHeight - (i === acts.length - 1 ? vh : 0); }); app.max = document.body.scrollHeight - vh; street.ratio = acts[1].h / acts[2].h; flavors.ratio = acts[2].h / (acts[3].h / FLAVORS.length); };
  measure(); eng.onResize = measure; new ResizeObserver(measure).observe($('main'));
  const lenis = (app.lenis = new Lenis({ lerp: calm ? 1 : .075, wheelMultiplier: .9, autoRaf: false }));

  wire(app, acts, lenis);
  const cord = $('#cord'), fl = $$('.fl'), live = new Set(); let curAct = null, last = performance.now(), T = 0, cr = 0; worlds.forEach((w) => (w.view = new View()));
  // Everything that has to be set before world w is drawn. rgb and alpha let the chip melt from one world into the next
  const show = (w, rgb = 1, alpha = 1) => { for (const o of live) o.group.visible = o === w; app.fx.on(w); w.view.use(eng); if (w.show) w.show(); else { chip.style(0, 0); chip.setVox(0); } chip.place(eng.camera, w.unit); chip.out(rgb, alpha); };
  const retire = (w) => { w.leave?.(); w.group.visible = false; live.delete(w); };
  const admit = (w) => { live.add(w); if (!w.group.parent) eng.scene.add(w.group); w.group.visible = true; w.enter?.(); };
  const f0 = (n) => (FLAVORS[n].id === 'poulet' ? .1 : 0); // the ring has to land on the spit before the words come up
  const frame = (now) => {
    if (!app.manual) requestAnimationFrame(frame); const dt = app.manual ? app.manual : Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; T += dt; app.T = T; if (!app.manual) { lenis.raf(now); if (app.warm) eng.adapt(dt); }
    const y = app.forceY ?? window.scrollY; app.vel = damp(app.vel, app.manual ? 0 : lenis.velocity || 0, 6, dt); app.mouse.x = damp(app.mouse.x, app.to.x, 4, dt); app.mouse.y = damp(app.mouse.y, app.to.y, 4, dt);
    let i = 0; acts.forEach((k, j) => { if (y >= k.top - 1) i = j; }); const a = acts[i], p = clamp((y - a.top) / a.h), W = a.w, nx = acts[i + 1]?.w, N = nx && nx !== W && W.near(p) ? nx : null;
    if (a !== curAct) { curAct = a; document.body.dataset.act = a.id; }
    for (const w of live) if (w !== W && w !== N) retire(w);
    for (const w of [W, N]) if (w && !live.has(w)) admit(w);

    // This world, with the chip in it
    eng.dual = null; const tp = a.id === 'tear' ? p : 0;
    if (W === street) { const hp = a.id === 'hero' ? p : 1; street.update(hp, tp, dt, T); chip.update(street.goal(hp, tp), dt, T); }
    else if (W === flavors) { flavors.pre(p); chip.update(flavors.goal(p), dt, T); flavors.update(p, dt, T); }
    else { W.update(p, dt, T); chip.update(W.goal(p, T), dt, T); }
    W.view.take(eng);
    // The next one, already moving behind it
    if (N) {
      const L = W.link(p), f = L.fade ?? 1; N.arrive(W, p, L); if (N === flavors) chip.place(eng.camera); N.update(0, dt, T, true); N.view.take(eng);
      eng.dual = { ...L, x: chip.s.x, show: (n) => (L.seam ? show(n ? N : W, 1, 0) : n ? show(N) : show(W, f, f)) }; W.view.mix(eng, N.view, L.mix ?? L.k);
    } else if (!eng.dual) show(W);

    app.sfx.tick(app, a.id, p, dt);
    for (const k of acts) for (const b of k.beats) b.b.classList.toggle('on', k === a && p >= b.a && p < b.z);
    // Each flavour's words belong to its page: they come up with it and leave with it
    const r = a.id === 'flavors' ? flavors.r : a.id === 'tunnel' ? (p - 1) * flavors.ratio : a.id === 'line' ? 8 + p * 4 : -9;
    fl.forEach((e, n) => { const l = r - n, v = l > -.12 && l < .9; if (!v && !e.vis) return; e.vis = v; const s = e.style; s.visibility = v ? 'visible' : 'hidden'; const w = f0(n); s.opacity = (sseg(l, w - .04, w + .16) * (1 - sseg(l, .6, .76))).toFixed(3); s.transform = calm ? 'none' : `translateY(${((1 - sseg(l, w - .1, w + .22)) * 20 - sseg(l, .56, .86) * 34).toFixed(2)}vh)`; e.classList.toggle('on', l > .06 && l < .7); });
    cr = damp(cr, clamp(app.vel * -.7, -38, 38), 6, dt); cord.style.setProperty('--p', y / app.max); cord.style.setProperty('--r', `${cr + Math.sin(T * 1.6) * 5}deg`); cord.style.setProperty('--c', a.id === 'flavors' ? FLAVORS[flavors.i].main : '#d8201a');
    app.fx.update(dt); eng.render(T); app.poke.step(W, p);
  };
  app.frame = frame; app.acts = acts; window.__app = app;
  document.body.classList.remove('loading'); measure(); lenis.resize(); requestAnimationFrame(frame); app.sfx.load();
  app.ready = (async () => { await tick(20); for (const w of worlds.slice(1)) if (!w.group.parent) { await warm(w); if (live.has(w)) w.group.visible = true; await tick(4); } app.warm = performance.now(); })();
  if (qs.has('auto')) app.ready.then(() => autopilot(app, lenis));
}

function wire(app, acts, lenis) {
  const { sfx } = app, un = () => sfx.unlock(); ['pointerdown', 'keydown'].forEach((k) => addEventListener(k, un, { capture: true }));
  $('#snd').addEventListener('click', (e) => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); sfx.set(on); if (on) sfx.play('crunch'); }); addEventListener('click', (e) => { if (e.target.closest?.('.btn, .logo')) sfx.play('ui'); });
  $('#go').addEventListener('click', (e) => { e.preventDefault(); const a = acts.find((k) => k.id === 'flavors'); lenis.scrollTo(a.top + a.h * .045, { duration: calm ? 0 : 7.5, easing: (t) => t * t * (3 - 2 * t) }); });
  $('.logo').addEventListener('click', (e) => { e.preventDefault(); lenis.scrollTo(0, { immediate: true }); });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { app.to.x = (e.clientX / innerWidth) * 2 - 1; app.to.y = -((e.clientY / innerHeight) * 2 - 1); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyP') autopilot(app, lenis); if (e.code === 'KeyH') document.body.classList.toggle('film'); if (e.code === 'KeyM') sfx.tuneOn = !sfx.tuneOn; });
}

// Hands-free run for screen recording: open with ?auto (or ?auto=60 for a 60 second run), or press P.
// One continuous glide through every scene: the speed changes, but never in jumps
function autopilot(app, lenis) {
  if (app.flying) { lenis.stop(); lenis.start(); app.flying = false; document.body.classList.remove('film'); return; }
  app.flying = true; document.body.classList.add('film'); const { acts } = app, run = [['hero', 1, 5.4], ['tear', .5, 4.6], ['tear', 1, 6.4], ['tunnel', 1, 9.6], ['flavors', 1, 37], ['line', 1, 7.4], ['terrace', 1, 3]], total = run.reduce((s, r) => s + r[2], 0), want = +qs.get('auto') || 0, S = want > 10 ? want - 7.6 : total;
  const at = (id, p) => { const a = acts.find((k) => k.id === id); return a.top + a.h * p; }, wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), land = () => { app.flying = false; document.body.classList.remove('film'); };
  (async () => {
    lenis.scrollTo(0, { immediate: true }); await app.ready; app.street.enterHero(.2); await wait(3.6); if (!app.flying) return;
    let t = 0; const keys = [[0, 0], ...run.map(([id, p, s]) => [(t += s) / total, at(id, p)])], path = glide(keys), end = keys[keys.length - 1][1];
    await new Promise((r) => lenis.scrollTo(end, { duration: S, easing: (k) => path(k) / end, onComplete: r, force: true })); if (!app.flying) return; await wait(4); land();
  })();
}

boot().catch((e) => { console.error(e); loader.innerHTML = '<p>المتصفح تاعك ما يقدرش يفتح التجربة ثلاثية الأبعاد. جرّب Chrome ولا Safari جديد.</p>'; });
