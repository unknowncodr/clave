// Round 2: concept 4's blocks with concept 2's lighter leaf. Plain Node, no packages.
// X = leaf, L = the lucky leaf and the middle of the C, . = empty. node brand/make-round2.js
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, 'round2');
// Icons 5, 6 and 7 are each made of exactly 200 blocks, one per player.
const N = 200, hyp = Math.hypot;
const stemRows = [
  '...XXXX...LLLL...',
  '..XXXXXX.LLLLLL..',
  'XXXXXXXXXLLLLLLLL',
  'XXXXXXXXXLLLLLLLL',
  'XXXXX.......LLLLL',
  'XXXX.........LLLL',
  '..XX...LLL..LLL..',
  '..XX..LLLLLLLLL..',
  '..XX..LLLLLLLLL..',
  '..XX..LLLLLLLLL..',
  '..XX...LLL..XXX..',
  'XXXX.........XXXX',
  'XXXXX.......XXXXX',
  'XXXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXXX',
  '..XXXXXXXXXXXXX..',
  '...XXXX.X.XXXX...',
  '........XXX......',
  '.........XX......'];
// The others: sample a drawn shape on a grid and keep the best layout that gives exactly 200.
function field(kind) {
  let best = null; const leaf = kind === 'leaf';
  for (const size of [18, 19, 20, 21]) for (let lobe = 2.4; lobe <= 5; lobe += .1) for (let a = leaf ? 1.8 : 0; a <= (leaf ? 3.4 : 0); a += .2)
    for (let b = leaf ? 5 : 3.6; b <= (leaf ? 8 : 6); b += .2) for (const ri of [2.3, 2.6, 2.9]) for (const wall of [1, 1.4, 1.8]) {
      const ro = ri + 2.2, m = (size - 1) / 2, rows = []; let n = 0;
      if (b + lobe > m + .5 || b + lobe < m - .4 || (leaf && lobe < a + .1)) continue;
      for (let j = 0; j < size; j++) {
        let row = '';
        for (let i = 0; i < size; i++) {
          const x = i - m, y = j - m, R = hyp(x, y), heart = (u, v) => hyp(Math.abs(u) - a, v + b) <= lobe;
          let c = '.';
          if (R <= ro + wall) c = 'X';
          if (leaf) { if (heart(x, y) || heart(x, -y) || heart(y, x) || heart(y, -x)) c = 'X'; if (c === 'X' && x > Math.abs(y)) c = 'L'; }
          else { if (hyp(Math.abs(x) - b, Math.abs(y) - b) <= lobe) c = 'X'; if (c === 'X' && x > 0 && y < 0) c = 'L'; }
          const open = x > 0 && Math.abs(y) <= 1.5;
          if (R <= ro && R > ri && !open) c = '.';
          if (R <= ri || (R <= ro && open)) c = 'L';
          if (c !== '.') n++; row += c;
        }
        rows.push(row);
      }
      if (n !== N) continue;
      const score = -Math.abs(ri - 2.6) - Math.abs(wall - 1.4) - (leaf ? Math.abs(lobe - a - .5) + Math.abs(a - 2.4) : Math.abs(b - lobe - .9));
      if (!best || score > best.score) best = { score, rows };
    }
  if (!best) throw new Error('no 200 for ' + kind);
  return best.rows;
}
// Concept 4's outline with the top right leaf as the lucky one: exactly 200 blocks on a 16 x 16 grid.
const cornerRows = [
  '..XXXXX..LLLLL..',
  '.XXXXXX..LLLLLL.',
  'XXXXXXXXLLLLLLLL',
  'XXXXXXXXLLLLLLLL',
  'XXXXXX....LLLLLL',
  'XXXX........LLLL',
  'XXXX..LLLLLLLLLL',
  '.XXX..LLLLLLLLL.',
  '.XXX..LLLLLLLLL.',
  'XXXX..LLLLXXXXXX',
  'XXXX........XXXX',
  'XXXXXX....XXXXXX',
  'XXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXX',
  '.XXXXXX..XXXXXX.',
  '..XXXXX..XXXXX..'];
const fields = { leaf: field('leaf'), corner: cornerRows, stem: stemRows };
const art = {};
// few, big blocks
art['8-big-blocks'] = [
  '.XXX.LLL.',
  'XXXXLLLLL',
  'XX.....LL',
  'XX.LLLLLL',
  '.X.LLLLL.',
  'XX.LLXXXX',
  'XX.....XX',
  'XXXXXXXXX',
  '.XXX.XXX.'];

// joins the cells of one letter into outlines, with corners rounded by r cells
function outline(rows, want, r, s, ox, oy) {
  const on = (x, y) => want.includes((rows[y] || '')[x]), next = new Map();
  const add = (a, b) => { const k = a.join(); next.has(k) ? next.get(k).push(b) : next.set(k, [b]); };
  rows.forEach((row, y) => [...row].forEach((_, x) => {
    if (!on(x, y)) return;
    if (!on(x, y - 1)) add([x, y], [x + 1, y]);
    if (!on(x + 1, y)) add([x + 1, y], [x + 1, y + 1]);
    if (!on(x, y + 1)) add([x + 1, y + 1], [x, y + 1]);
    if (!on(x - 1, y)) add([x, y + 1], [x, y]);
  }));
  let d = '';
  while (next.size) {
    const start = next.keys().next().value.split(',').map(Number); let p = start, dir = null; const pts = [];
    do {
      const k = p.join(), opts = next.get(k);
      // where two blocks touch at a corner, turn right so they stay separate shapes
      let i = 0; if (opts.length > 1 && dir) { i = opts.findIndex(o => (o[0] - p[0]) === -dir[1] && (o[1] - p[1]) === dir[0]); if (i < 0) i = 0; }
      const q = opts.splice(i, 1)[0]; if (!opts.length) next.delete(k);
      const nd = [q[0] - p[0], q[1] - p[1]];
      if (!dir || nd[0] !== dir[0] || nd[1] !== dir[1]) pts.push(p);
      dir = nd; p = q;
    } while (p.join() !== start.join());
    const f = (x, y) => `${+(ox + x * s).toFixed(2)} ${+(oy + y * s).toFixed(2)}`;
    if (!r) { d += 'M' + pts.map(a => f(...a)).join('L') + 'Z'; continue; }
    pts.forEach((c, i) => {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
      const t = e => { const l = Math.hypot(e[0] - c[0], e[1] - c[1]), m = Math.min(r, l / 2); return [c[0] + (e[0] - c[0]) / l * m, c[1] + (e[1] - c[1]) / l * m]; };
      d += (i ? 'L' : 'M') + f(...t(a)) + 'Q' + f(...c) + ' ' + f(...t(b));
    }); d += 'Z';
  }
  return d;
}
const wrap = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="currentColor" color="#12804a">\n${body}\n</svg>\n`;
// the whole clover, with the lucky leaf laid on top, so there are no seams in one colour
function icon(name, rows, r = 0) {
  const n = Math.max(rows.length, rows[0].length), s = 64 / n, ox = (64 - rows[0].length * s) / 2, oy = (64 - rows.length * s) / 2;
  fs.writeFileSync(path.join(out, name + '.svg'), wrap(
    `  <path fill-rule="evenodd" d="${outline(rows, 'XL', r, s, ox, oy)}"/>\n  <path class="lucky" fill-rule="evenodd" d="${outline(rows, 'L', r, s, ox, oy)}"/>`));
}
icon('5-pixel-leaf', fields.leaf);
icon('6-lucky-corner', fields.corner);
icon('7-stem', fields.stem);
icon('8-big-blocks', art['8-big-blocks']);
icon('9-soft-blocks', art['8-big-blocks'], .5);

for (const [name, rows] of Object.entries(fields)) {
  if (rows.join('').replace(/\./g, '').length !== N) throw new Error(name + ' is not 200');
  const s = 64 / Math.max(rows.length, rows[0].length), ox = (64 - rows[0].length * s) / 2, w = (s * .78).toFixed(2);
  fs.writeFileSync(path.join(out, `200-${name}.svg`), wrap(rows.flatMap((r, y) => [...r].map((c, x) => c === '.' ? '' :
    `<rect${c === 'L' ? ' class="lucky"' : ''} x="${(ox + (x + .11) * s).toFixed(2)}" y="${((y + .11) * s).toFixed(2)}" width="${w}" height="${w}" rx=".4"/>`)).join('')));
}
module.exports = { outline };
