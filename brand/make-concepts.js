// Draws the icon concepts as plain single-path SVGs (the C is a real hole, no masks).
// Needs paper.js:  npm i paper@0.12.18   then  node brand/make-concepts.js
const paper = require('paper/dist/paper-core');
const fs = require('fs'), path = require('path');
paper.setup(new paper.Size(64, 64));
const P = paper.Path, pt = (x, y) => new paper.Point(x, y);
const out = path.join(__dirname, 'concepts');
const circ = (x, y, r) => new P.Circle(pt(x, y), r);
const union = a => a.reduce((s, p) => s.unite(p));
const polar = (r, deg) => pt(32 + r * Math.cos(deg * Math.PI / 180), 32 + r * Math.sin(deg * Math.PI / 180));

// A letter C centred on 32,32, opening to the right by +-open degrees.
function C(R, r, open) {
  const w = new P([pt(32, 32), polar(90, -open), polar(90, open)]); w.closed = true;
  return circ(32, 32, R).subtract(circ(32, 32, r)).subtract(w);
}
const heart = deg => { // clover leaf pointing up, tip at the centre
  const p = new P('M32 34 C26 28 14.5 21 14.5 12.2 C14.5 6.4 18.6 2.6 23.6 2.6 C27.4 2.6 30.4 4.6 32 7.8 C33.6 4.6 36.6 2.6 40.4 2.6 C45.4 2.6 49.5 6.4 49.5 12.2 C49.5 21 38 28 32 34 Z');
  p.rotate(deg, pt(32, 32)); return p;
};
const save = (name, parts) => fs.writeFileSync(path.join(out, name + '.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="currentColor" color="#12804a">\n` +
  parts.map(([p, extra]) => `  <path fill-rule="evenodd" ${extra || ''}d="${(p.exportSVG ? p.pathData : p)}"/>`).join('\n') + '\n</svg>\n');

// 1 Cut: round four-leaf clover with a stem, C punched through the middle
{
  const d = 12.9, r = 14.6, cy = 28.6;
  let s = union([circ(32 - d, cy - d, r), circ(32 + d, cy - d, r), circ(32 - d, cy + d, r), circ(32 + d, cy + d, r), circ(32, cy, 16)]);
  const stem = new P('M29.6 42 C29.6 52 32.4 58.6 38.6 63 C39.6 63.7 40.6 63.5 41.4 62.7 L43.4 60.6 C44.2 59.8 44 58.8 43.2 58.2 C37.6 54 35 49.6 35 42 Z');
  // a thin gap keeps the stem apart from the leaf it passes
  const gap = new P('M35 42 C35 49.6 37.6 54 43.2 58.2 L47 62 L50 57 C42 54 37.6 50 37.2 42 Z');
  s = s.subtract(gap).unite(stem);
  const c = C(16.4, 9, 43); c.translate(pt(0, cy - 32));
  save('1-cut', [[s.subtract(c)]]);
}
// 2 Fourth leaf: heart leaves; the right leaf runs through the C's opening into the core
{
  const open = 45;
  const wedge = new P([pt(32, 32), polar(90, -open), polar(90, open)]); wedge.closed = true;
  let s = union([heart(0), heart(-90), heart(180), heart(90), circ(32, 32, 20)]);
  // notches along the diagonals part the leaves, stopping short of the C
  for (const a of [45, 135, 225, 315]) { const q = new P.Rectangle(new paper.Rectangle(52.6, 30.5, 40, 3), new paper.Size(1.5, 1.5)); q.rotate(a, pt(32, 32)); s = s.subtract(q); }
  const core = circ(32, 32, 9.4);
  s = s.subtract(C(16.6, 9.4, open));
  save('2-fourth-leaf', [[s.subtract(wedge).subtract(core)], [s.intersect(wedge.unite(core)), 'class="lucky" ']]);
}
// 3 Tile: solid tile; the empty space is itself a clover with one leaf missing, which makes the C
{
  const tile = new P.Rectangle(new paper.Rectangle(2, 2, 60, 60), new paper.Size(15, 15));
  const d = 11.6, r = 12.6, x = 34.5;
  const leaves = union([circ(x, 32 - d, r), circ(x - d, 32, r), circ(x, 32 + d, r)]);
  const core = circ(x + 1, 32, 7.6).unite(new P([pt(x - 0.06, 24.47), pt(60, 20.88), pt(60, 43.12), pt(x - 0.06, 39.53)])); // tangent, flaring 8 degrees
  save('3-tile', [[tile.subtract(leaves.subtract(core))]]);
}
// 4 Blocks: drawn on a 16 x 16 grid
{
  const top = [
    '..XXXXX..XXXXX..',
    '.XXXXXX..XXXXXX.',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    'XXXXX......XXXXX',
    'XXXX........XXXX',
    'XXXX..XXXXXXXXXX',
    '..XX..XXXXXXXX..'];
  const rows = [...top, ...[...top].reverse()]; let s = null;
  rows.forEach((row, y) => { for (const m of row.matchAll(/X+/g)) { const q = new P.Rectangle(new paper.Rectangle(m.index * 4, y * 4, m[0].length * 4, 4)); s = s ? s.unite(q) : q; } });
  save('4-blocks', [[s]]);
}
