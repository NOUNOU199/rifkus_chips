import * as THREE from 'three';
let data = null;
export async function loadWords() { data = await (await fetch(`${import.meta.env.BASE_URL}data/words.json`)).json(); }

export function wordGeometry(key, { depth = .22, bevel = .022, seg = 7 } = {}) {
  const sp = new THREE.ShapePath();
  for (const c of data[key].c) {
    if (c[0] === 'M') sp.moveTo(c[1], c[2]);
    else if (c[0] === 'L') sp.lineTo(c[1], c[2]);
    else if (c[0] === 'Q') sp.quadraticCurveTo(c[1], c[2], c[3], c[4]);
    else if (c[0] === 'C') sp.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
  }
  // Classify contours by winding: the largest contour is always an outer one
  const area = (s) => THREE.ShapeUtils.area(s.getPoints(6));
  const paths = sp.subPaths.filter((s) => s.curves.length > 1), areas = paths.map(area);
  const sign = Math.sign(areas[areas.reduce((m, a, i) => (Math.abs(a) > Math.abs(areas[m]) ? i : m), 0)]);
  const outer = [], holes = [];
  paths.forEach((p, i) => (Math.sign(areas[i]) === sign ? outer : holes).push({ p, a: Math.abs(areas[i]) }));
  const shapes = outer.map((o) => { const s = new THREE.Shape(); s.curves = o.p.curves; s.currentPoint = o.p.currentPoint; o.s = s; o.pts = o.p.getPoints(6); return o; });
  const inside = (pt, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > pt.y) !== (poly[j].y > pt.y) && pt.x < ((poly[j].x - poly[i].x) * (pt.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) r = !r; return r; };
  for (const h of holes) { const pt = h.p.getPoints(4)[0]; const host = shapes.filter((o) => inside(pt, o.pts)).sort((a, b) => a.a - b.a)[0]; host?.s.holes.push(h.p); }
  const g = new THREE.ExtrudeGeometry(shapes.map((o) => o.s), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: seg });
  g.center(); g.computeBoundingBox();
  return g;
}

// Split the word into chunks that fly apart when uBreak goes 0 -> 1
export function shatter(geo, cells = 46, rand = Math.random) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, n = p.count, bb = geo.boundingBox;
  const c = Array.from({ length: cells }, () => new THREE.Vector3(THREE.MathUtils.lerp(bb.min.x, bb.max.x, rand()), THREE.MathUtils.lerp(bb.min.y, bb.max.y, rand()), 0));
  const cen = new Float32Array(n * 3), rnd = new Float32Array(n * 3), v = new THREE.Vector3(), rs = c.map(() => [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1]);
  for (let i = 0; i < n; i += 3) {
    v.set(0, 0, 0); for (let k = 0; k < 3; k++) { v.x += p.getX(i + k) / 3; v.y += p.getY(i + k) / 3; }
    let b = 0, d = 1e9; c.forEach((q, j) => { const e = q.distanceToSquared(v); if (e < d) { d = e; b = j; } });
    for (let k = 0; k < 3; k++) { cen.set([c[b].x, c[b].y, 0], (i + k) * 3); rnd.set(rs[b], (i + k) * 3); }
  }
  g.setAttribute('aCen', new THREE.BufferAttribute(cen, 3)); g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 3));
  return g;
}
export function patchShatter(mat, u) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aCen,aRnd; uniform float uBreak;
      mat3 rotAx(vec3 a,float t){ a=normalize(a); float c=cos(t),s=sin(t),o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n mat3 bR=rotAx(aRnd+.01,uBreak*(4.+aRnd.x*5.)); objectNormal=bR*objectNormal;`)
      .replace('#include <begin_vertex>', `vec3 transformed=bR*(position-aCen)+aCen+uBreak*(vec3(normalize(aCen.xy+aRnd.xy*.2+.001)*(.9+aRnd.y*.6),1.1+aRnd.z*1.4));`);
  };
  return mat;
}
