// Everything can be touched. A click or a tap (not a drag) looks along the line under the finger, and whatever is nearest
// there gets a push. Each act tells what it has in touch(P): P.box, P.ball and P.at offer a target and what it does.
import * as THREE from 'three';

const inv = new THREE.Matrix4(), ray = new THREE.Ray(), q = new THREE.Vector3(), boxes = new WeakMap();
// The box around a thing in its own space, worked out once
export const boxOf = (o) => { let b = boxes.get(o); if (!b) { const m = o.isMesh ? o : o.children[0]; if (m.isInstancedMesh) { m.computeBoundingBox(); b = m.boundingBox; } else { m.geometry.boundingBox || m.geometry.computeBoundingBox(); b = m.geometry.boundingBox; } b = b.clone(); boxes.set(o, b); } return b; };
export const PACK = new THREE.Box3(new THREE.Vector3(-.37, -.53, -.16), new THREE.Vector3(.37, .53, .16)); // a packet, in its own space

class Probe {
  constructor() { this.ray = new THREE.Ray(); this.pt = new THREE.Vector3(); }
  reset() { this.d = 1e9; this.go = this.key = null; return this; }
  at(p, go, key = go) { if (!p) return; const d = q.subVectors(p, this.ray.origin).dot(this.ray.direction); if (d > .05 && d < this.d) { this.d = d; this.go = go; this.key = key; this.pt.copy(p); } }
  box(o, go, key, box = boxOf(o)) { inv.copy(o.matrixWorld).invert(); ray.copy(this.ray).applyMatrix4(inv); const p = ray.intersectBox(box, this.t ||= new THREE.Vector3()); if (p) this.at(p.applyMatrix4(o.matrixWorld), go, key); }
  ball(c, r, go, key) { const p = this.ray.closestPointToPoint(c, this.u ||= new THREE.Vector3()); if (p.distanceTo(c) < r) this.at(p, go, key); }
  plane(y, go, key, ok) { const { origin: o, direction: d } = this.ray, t = (y - o.y) / d.y; if (t > 0) { const p = (this.w ||= new THREE.Vector3()).copy(o).addScaledVector(d, t); if (!ok || ok(p)) this.at(p, go, key); } }
}

export class Poke {
  constructor(app) {
    this.app = app; this.P = new Probe(); this.rc = new THREE.Raycaster(); this.nd = new THREE.Vector2(); this.n = 0; let d = null; const free = (e) => !e.target.closest?.('a,button');
    addEventListener('pointerdown', (e) => { d = e.button === 0 && free(e) ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
    addEventListener('pointerup', (e) => { if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10 && e.timeStamp - d.t < 500) this.tap(e.clientX, e.clientY); d = null; });
    addEventListener('pointercancel', () => { d = null; }); addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') this.m = free(e) ? [e.clientX, e.clientY] : null; }); document.addEventListener('pointerleave', () => { this.m = null; });
  }
  find(x, y) {
    const { app, P } = this, { eng, chip } = app, W = this.W; P.reset(); if (!W) return P; W.view.use(eng); this.rc.setFromCamera(this.nd.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), eng.camera); P.ray.copy(this.rc.ray);
    if (chip.group.visible) P.at(chip.pick(P.ray), (p) => { chip.bite(p); W.bitten?.(); }, chip); W.touch?.(P, this.p); return P;
  }
  tap(x, y) { const { app } = this, P = this.find(x, y); if (!P.go) return; app.fx.own(this.W.own?.() ?? this.W); P.go(P.pt.clone(), this.nd.x); if (!this.used) { this.used = true; document.body.classList.add('touched'); } }
  // After every frame: which act is on, and what the mouse is resting on
  step(W, p) {
    this.W = W; this.p = p; if (++this.n % 5) return; const hot = this.m && Math.abs(this.app.vel) < 4 ? this.find(...this.m).key : null; if (hot === this.app.hot) return; this.app.hot = hot; document.documentElement.classList.toggle('hot', !!hot);
  }
}
