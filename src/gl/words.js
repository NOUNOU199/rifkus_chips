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
