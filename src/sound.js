// The sounds and the music. Short sounds are cut out of public/sounds/cues.mp3, the beds that run underneath come from
// loops.mp3, and music.mp3 is the tune. Almost all of it is recorded (see CREDITS.txt next to the files).
import { clamp, damp, lerp, sseg } from './util.js';

const DIR = `${import.meta.env.BASE_URL}sounds/`;
// name: [how loud next to the others, how much echo, shortest time between two, how far the pitch may wander]
const CUE = {
  bite: [1, .08, .07, .05], crunch: [.8, .1, .07, .06], crumb: [.34, .06, .05, .12], foil: [.55, .12, .06, .1], toss: [.6, .14, .1, .06], off: [.65, .16, .2, .04], rattle: [.4, .12, .06, .1], tick: [.26, .1, .055, .16], pack: [.62, .12, .12, .08],
  doum: [.9, .16, .03, .01], tek: [.6, .18, .03, .02], ka: [.4, .18, .03, .02], wood: [.8, .14, .05, .05], tray: [.42, .22, .08, .03], clink: [.5, .22, .1, .03], scrape: [.3, .16, .3, .05], jingle: [.35, .2, .08, .05],
  smack: [.75, .08, .05, .08], squish: [.6, .06, .06, .09], blub: [.55, .1, .03, .16], snap: [.55, .12, .06, .1], splash: [.85, .12, .15, .05], sizzle: [.34, .08, .12, .08], swish: [.42, .14, .09, .1], pop: [.5, .1, .04, .12],
  boing: [.6, .08, .08, .06], cluck: [.6, .12, .12, .05], peep: [.4, .14, .07, .1], giggle: [.55, .16, .1, .06], blip: [.32, .06, .04, 0], jump: [.4, .06, .06, .04], level: [.36, .1, .4, 0], tile: [.45, .16, .03, .08], ripple: [.5, .18, .3, .03], bell: [.42, .3, .03, 0],
  zap: [.4, .14, .1, 0], cutoff: [.45, .14, .1, 0], pow: [.9, .1, .2, .03], whoomp: [.9, .14, .3, .04], swell: [.6, .2, 1, 0],
  woosh: [.5, .08, .45, .07], dive: [.62, 0, 2, 0], sub: [.7, 0, .8, 0], ui: [.4, .05, .05, .04],
};
const BED = { air: .7, fire: .8, rip: 1.2, goo: .85, night: .3, inside: .32, day: .42, farm: .34, hum: .34, pan: .42 };
const MUSIC = .5; // how loud the tune is
const RATE = matchMedia('(pointer: coarse)').matches ? 32000 : 48000; // phones keep smaller copies in memory
const room = (c, s, hz) => { const n = Math.floor(c.sampleRate * s), b = c.createBuffer(2, n, c.sampleRate), k = Math.exp(-6.283 * hz / c.sampleRate); for (let j = 0; j < 2; j++) { const d = b.getChannelData(j); let y = 0; for (let i = 0; i < n; i++) { y = (Math.random() * 2 - 1) * (1 - k) + y * k; d[i] = y * Math.exp(-6.5 * i / n); } } const v = c.createConvolver(); v.buffer = b; return v; };

export class Sfx {
  constructor() { this.on = true; this.last = {}; this.pick = {}; this.beds = {}; this.was = {}; this.v = 0; this.run = 3; this.tuneOn = true; }
  // Decoded while the page loads, so the first click already has its sound (a live AudioContext has to wait for that click)
  async load() {
    try { const off = new OfflineAudioContext(1, 1, RATE), get = async (f) => { const r = await fetch(DIR + f); if (!r.ok) throw new Error(`${f} ${r.status}`); return r; }, buf = async (f) => off.decodeAudioData(await (await get(f)).arrayBuffer()); const [cues, loops, man] = await Promise.all([buf('cues.mp3'), buf('loops.mp3'), get('sounds.json').then((r) => r.json())]); let top = 0, tick = 0; const d = cues.getChannelData(0); for (let i = 0; i < RATE * .1; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); tick = i / RATE; }
      Object.assign(this, { cues, loops, man, slip: tick - .05 }); this.song = await buf('music.mp3'); } catch (e) { console.warn('No sound:', e.message); } // slip: browsers disagree by a few hundredths on where an mp3 starts, a tick in the file tells
  }
  ctx() {
    if (this.c) return this.c; const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; const c = (this.c = new C()), lim = c.createDynamicsCompressor(), gain = (v) => { const g = c.createGain(); g.gain.value = v; return g; };
    lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 10; lim.attack.value = .002; lim.release.value = .16; this.g = gain(this.on ? 1 : 0); this.out = gain(1); this.out.connect(lim).connect(this.g).connect(c.destination);
    this.mf = c.createBiquadFilter(); this.mf.type = 'lowpass'; this.mf.Q.value = .3; this.mf.frequency.value = this.mh = 500; this.mg = gain(this.mv = 0); this.duck = gain(1); this.mr = gain(0); this.mf.connect(this.mg).connect(this.duck).connect(this.out);
    this.echo = gain(1); this.mg.connect(this.mr).connect(this.echo); this.near = gain(0); this.far = gain(1); this.echo.connect(room(c, .4, 2400)).connect(this.near).connect(this.out); this.echo.connect(room(c, 1.7, 4200)).connect(this.far).connect(this.out); // inside a packet, out in the street
    document.addEventListener('visibilitychange', () => (document.hidden ? c.suspend() : c.resume())); return c;
  }
  unlock() { const c = this.ctx(); if (c?.state === 'suspended') c.resume(); this.live = !!c; }
  set(on) { this.on = on; if (this.c) this.g.gain.setTargetAtTime(on ? 1 : 0, this.c.currentTime, .03); }
  // pan: where it is on screen, -1..1. at: seconds from now. v: one certain take, otherwise never the same one twice in a row
  play(name, { g = 1, rate = 1, pan = 0, at = 0, v } = {}) {
    const { c, man, last, pick } = this; if (!this.live || !this.on || !man || !c) return; const takes = man.cues[name], [loud, echo, gap, wander] = CUE[name], t = c.currentTime + at, n = takes.length; if (Math.abs(t - (last[name] ?? -9)) < gap) return; last[name] = t;
    const i = v ?? (n > 1 ? ((pick[name] ?? 0) + 1 + Math.floor(Math.random() * (n - 1))) % n : 0), [from, len] = takes[i]; pick[name] = i; const s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner(), e = c.createGain();
    s.buffer = this.cues; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * wander); a.gain.value = loud * g; p.pan.value = clamp(pan * .7, -.8, .8); e.gain.value = echo; s.connect(a).connect(p); p.connect(this.out); p.connect(e).connect(this.echo); s.onended = () => { p.disconnect(); e.disconnect(); }; s.start(t, Math.max(0, from + this.slip), len);
    const k = loud * g; if (k > .4 && this.tune) { const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(1 - .32 * Math.min(1, k), t, .012); d.setTargetAtTime(1, t + .12, .22); } // the music steps back for a moment
  }
  // The tune starts by itself after the first click. It loops on a bar line, at a place where it repeats itself anyway.
  // g: how loud, hz: how open it sounds (low is like hearing it through a wall), room: how much of the packet's echo it gets
  music(g, hz, room) {
    const { c, man, song } = this, t = c.currentTime; if (!song) return; if (!this.tuneOn) g = 0;
    if (!this.tune) { const s = (this.tune = c.createBufferSource()); s.buffer = song; s.loop = true; [s.loopStart, s.loopEnd] = man.music.loop; s.connect(this.mf); s.start((this.m0 = t + .05), man.music.start); }
    if (Math.abs(g - this.mv) > .004 || (!g && this.mv)) { this.mv = g; this.mg.gain.setTargetAtTime(g * MUSIC, t, g ? .25 : .12); } if (Math.abs(hz / this.mh - 1) > .015) { this.mh = hz; this.mf.frequency.setTargetAtTime(hz, t, .07); } if (Math.abs(room - (this.rm || 0)) > .01) { this.rm = room; this.mr.gain.setTargetAtTime(room, t, .1); }
  }
  // Seconds to the next half beat, so that arrivals land in time with the music
  beat() { if (!this.tune || !this.tuneOn) return 0; const q = 30 / this.man.music.bpm, x = (this.c.currentTime - this.m0) / q; return Math.max(0, (Math.ceil(x) - x) * q); }
  // A loop that stays on underneath: how loud, how fast, and how bright it is
  bed(name, g, rate = 1, hz = 18000, tau = .16) {
    const { c, beds } = this, t = c.currentTime; let b = beds[name]; g = g < .004 ? 0 : Math.min(g, 1.2);
    if (!b) { if (!g) return; const [from, len] = this.man.loops[name], s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.loops; s.loop = true; s.loopStart = from; s.loopEnd = from + len; f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = hz; s.playbackRate.value = rate; a.gain.value = 0; s.connect(f).connect(a).connect(this.out); s.start(t, from + Math.random() * len); b = beds[name] = { s, f, a, g: 0, hz, rate, t }; }
    if (Math.abs(g - b.g) > .004 || (!g && b.g)) { b.g = g; b.a.gain.setTargetAtTime(g * BED[name], t, tau); } if (g) b.t = t; else if (t - b.t > 3) { b.s.stop(); b.a.disconnect(); delete beds[name]; return; }
    if (Math.abs(rate / b.rate - 1) > .01) { b.rate = rate; b.s.playbackRate.setTargetAtTime(rate, t, tau); } if (Math.abs(hz / b.hz - 1) > .03) { b.hz = hz; b.f.frequency.setTargetAtTime(hz, t, tau); }
  }

  // The city wakes up: a breath of wind, a deep hit when the light arrives, and the cones laughing
  win() { this.play('swell'); [[-.45, 0, 1], [-.2, .375, 1.12], [.5, .625, .92]].forEach(([pan, at, rate], v) => this.play('giggle', { v, pan, at: 1.5 + at, rate, g: .7 })); }
  // Every page says hello in its own way, on the beat
  hello(n) {
    const w = this.beat(), P = (k, o = {}) => this.play(k, { ...o, at: (o.at || 0) + w }); ({
      0: () => { P('squish'); P('blub', { at: .125, pan: -.4 }); P('blub', { at: .25, pan: .4 }); }, 1: () => { P('boing'); P('cluck', { at: .25, pan: .5, g: .8 }); P('peep', { at: 1, pan: .7, g: .7 }); }, 2: () => { P('splash'); P('blub', { at: .5, pan: .3 }); P('blub', { at: .75, pan: -.3 }); }, 3: () => P('pow'),
      4: () => { P('sizzle', { g: 1.3 }); P('clink', { g: .4, at: .125, pan: -.4 }); }, 5: () => P('level'), 6: () => P('ripple'), 7: () => P('whoomp'),
    })[n]?.();
  }
  // What the place sounds like, every frame. Whatever moves with the scroll is only heard while it moves
  tick(app, id, p, dt) {
    if (!this.live || !this.man || !this.c) return; const { was } = this, { street: S, flavors: F, terrace: R } = app, u = (a, b) => sseg(p, a, b), is = (k, v = 1) => (id === k ? v : 0), speed = (k, x) => { const d = Math.abs(x - (was[k] ?? x)) / Math.max(dt, .004); was[k] = x; return d; };
    const w = (this.v = damp(this.v, 1 - Math.exp(-Math.abs(app.vel) / 16), 5, dt)), early = id === 'hero' || id === 'tear', day = early ? S.day : 0, open = 1 - is('tear', u(.78, .94)), shut = is('tear', u(.8, .95)) + is('tunnel', 1 - u(.88, 1)), mix = (...a) => is('flavors', lerp(a[F.i] || 0, a[F.i + 1] || 0, F.k));
    this.bed('air', w * (.22 + .7 * w) * (1 - .4 * shut), .75 + w * .5, 300 + 2600 * w * w, .1); this.bed('night', (early ? (1 - day) * open : 0) + is('line', .8 * u(.8, 1)) + is('terrace', .8)); this.bed('day', early * day * .55 * open + is('line', 1 - u(.88, 1))); this.bed('farm', mix(0, 1)); this.bed('inside', shut);
    const peel = S.bag.u.uPeel.value; this.bed('rip', is('tear', Math.min(1, speed('peel', peel) * 1.5)), .8 + peel * .5, 16000, .05);
    this.bed('goo', Math.min(1, speed('seam', id === 'flavors' ? F.i + F.k : id === 'line' ? 8 + u(.85, 1) : 0) * .8) * (id === 'flavors' || id === 'line') + mix(.14, 0, .36), 1, 5000, .12);
    this.bed('pan', mix(.16, 0, 0, 0, .3, 0, 1)); this.bed('fire', mix(0, 0, 0, 0, .34, 0, 0, .32 + .6 * (F.worlds[7].h || 0))); this.bed('hum', is('terrace', (R.glow || 0) * .3), 1, 9000, .02);
    this.near.gain.value = 1.6 * shut + is('flavors', .5); this.far.gain.value = open * (id === 'tunnel' ? 0 : id === 'flavors' ? .45 : 1);

    // The music: from far away while the city sleeps, wide open by day, through the wall of the packet inside it, and it dips where two pages meet
    const k = id === 'flavors' ? Math.sin(Math.PI * F.k) : 0, wall = is('tear', u(.76, .95)) + is('tunnel', 1 - u(.8, 1)), far = is('hero', 1 - S.day);
    this.music((1 - .3 * far) * (1 - .18 * wall) * (1 - .14 * k) * (id === 'line' ? .92 : 1), 19000 * 2 ** -(4.7 * far + 5.1 * wall * (1 - .16 * is('tunnel', p)) + 2.1 * k), .3 * wall);

    // Along the way
    const P = (k, o) => this.play(k, o), z = id === 'hero' ? -1 : id === 'tear' ? p : id === 'tunnel' ? 1 + p : 9, a = this.z ?? z, by = (x) => z < 9 && a < x && z >= x && z - x < .3; this.z = z;
    if (by(.1)) P('swish', { g: .8 }); if (by(.4)) P('foil', { g: 1.2 }); if (by(.5)) { P('toss'); P('rattle', { at: .06 }); P('pop', { at: .02 }); } if (by(.6)) { P('off', { pan: .6 }); P('swish', { pan: .7, at: .1, g: .6 }); } if (by(.8)) P('swish', { rate: .8 }); if (by(.84)) P('dive'); if (by(.9)) P('foil', { g: .8 }); if (by(1.82)) P('woosh', { rate: .85, g: 1.1 }); if (id === 'flavors' && a < 9 && a > 1.7) P('sub', { at: this.beat() });
    if (id === 'tunnel' && (this.run -= Math.abs(app.vel) * dt) < 0) { this.run = 2 + Math.random() * 5; const pan = Math.random() < .5 ? -.8 : .8; P(Math.random() < .6 ? 'crumb' : 'foil', { pan, g: .8, rate: .9 }); }
    const r = id === 'flavors' ? F.i + F.k : null, seam = r === null ? null : Math.floor(r + (r >= (this.r ?? r) ? .88 : .12)); if (seam !== null && this.seam != null && seam !== this.seam) P('woosh', { pan: seam % 2 ? -.25 : .25 }); this.seam = seam; this.r = r;
    const page = id === 'flavors' ? F.i + (F.k > .55 ? 1 : 0) : null; if (page !== null && this.page != null && page !== this.page) this.hello(page); this.page = page;
    const pack = id === 'line' ? Math.round(app.line.at(p)) : null; if (pack !== null && this.pack != null && pack !== this.pack) P('foil', { g: .5 }); this.pack = pack;
  }
}
