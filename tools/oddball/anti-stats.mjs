// Stats of the antipode numeral layout per read-down shape: node tools/oddball/anti-stats.mjs
import * as O from '../../src/oddball.js';
import * as P from '../../src/polyhedra.js';
for (const o of P.ODDBALLS) {
  if (o.read !== 'down') continue;
  const v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
  const faces = P.hull(v), labs = o.labelFaces ? o.labelFaces(faces) : P.assignLabels(faces, o.labels);
  if (o.layout !== 'edges' || !o.edgeNumbers) { console.log(o.id, 'tips/other', faces.length); continue; }
  if (o.id.includes('~long') || o.id === 'd7~prism' || /^d\d$/.test(o.id)) { console.log(o.id, 'edge layout'); continue; }
  const items = o.edgeNumbers(faces, labs), cnt = items.map(a => a.length), fr = faces.map(O.faceFrame);
  const num = labs.filter(l => l != null).length;
  let moved = 0, maxMove = 0, minRad = 9; items.forEach(a => a.forEach(it => { const m = Math.hypot(it.x - it.exact[0], it.y - it.exact[1]); maxMove = Math.max(maxMove, m); }));
  console.log(o.id, 'faces', faces.length, 'numbered', num, 'items', cnt.reduce((a, b) => a + b, 0), 'perFace max', Math.max(...cnt), 'facesWith0', cnt.filter(c => !c).length, 'maxMove', maxMove.toFixed(2), 'min r', Math.min(...fr.map(f => f.r)).toFixed(3));
}
