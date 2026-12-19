// The Clave icon, and everywhere it is used:  node brand/make-icon.js
// Exactly 200 blocks: 186 in the clover and 14 in the stem. X = leaf, L = lucky leaf, . = empty.
const fs = require('fs'), path = require('path');
const { outline } = require('./make-round2.js');
const rows = [
  '..XXXXX..LLLLL..',
  '.XXXXXX..LLLLLL.',
  'XXXXXXXXLLLLLLLL',
  'XXXXXXXXLLLLLLLL',
  'XXXXX......LLLLL',
  'XXXX........LLLL',
  'XXXX...LLL..LLLL',
  '..XX..LLLLLLLL..',
  '..XX..LLLLLLLL..',
  'XXXX...LLL..XXXX',
  'XXXX........XXXX',
  'XXXXX......XXXXX',
  'XXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXX',
  '.XXXXX.XX.XXXXX.',
  '..XXXX.XX.XXXX..',
  '.......XX.......',
  '.......XXX......',
  '.......XXXXX....',
  '........XXXX....'];
if (rows.join('').replace(/\./g, '').length !== 200) throw new Error('the icon must be 200 blocks');
const small = rows.slice(0, 16); // without the stem: 16 x 16, so it is sharp at 16, 32 and 48 px
const paths = (r, ox) => `<path d="${outline(r, 'XL', 0, 1, ox, 0)}"/><path class="lucky" d="${outline(r, 'L', 0, 1, ox, 0)}"/>`;
const full = paths(rows, 2), tiny = paths(small, 0);
fs.mkdirSync(path.join(__dirname, 'icon'), { recursive: true });
const file = (n, box, style, body) => fs.writeFileSync(path.join(__dirname, 'icon', n + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}"><style>path{fill-rule:evenodd}${style}</style>${body}</svg>\n`);
const light = 'path{fill:#12804a}.lucky{fill:#4cc27f}', dark = 'path{fill:#3ddc84}.lucky{fill:#b6f5cf}';
file('clave', 20, light, full); file('clave-on-dark', 20, dark, full);
file('clave-on-forest', 20, 'path{fill:#b6f5cf}.lucky{fill:#fff}', full);
file('clave-black', 20, 'path{fill:#000}', full); file('clave-white', 20, 'path{fill:#fff}', full);
file('clave-small', 16, light, tiny); file('clave-small-on-dark', 16, dark, tiny);

const site = path.join(__dirname, '..', 'site');
// a short fingerprint after each file name, so browsers never mix a new page with an old stylesheet.
// Text is read with plain line endings, so Windows and other systems give the same fingerprint.
const stamp = (dir, name) => name + '?v=' + require('crypto').createHash('sha1').update(/\.(png|woff2)$/.test(name) ? fs.readFileSync(path.join(dir, name)) : fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
fs.writeFileSync(path.join(site, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><style>path{fill-rule:evenodd}${light}@media(prefers-color-scheme:dark){${dark}}</style>${tiny}</svg>\n`);
const squares = rows.flatMap((r, y) => [...r].map((c, x) => c === '.' ? '' : `<rect${c === 'L' ? ' class="lucky"' : ''} x="${(x + 2.11).toFixed(2)}" y="${(y + .11).toFixed(2)}" width=".78" height=".78" rx=".12"/>`)).join('');
// The whole clover as one path, for the small clovers that fill up step by step.
const blockPath = rows.flatMap((r, y) => [...r].map((c, x) => c === '.' ? '' : `M${(x + 2.11).toFixed(2)} ${(y + .11).toFixed(2)}h.78v.78h-.78z`)).join('');
// Small pictures in the same blocks. X = busy, L = light, o = quiet.
const art = {
  // thirty days: a few rented, or all of them
  days: ['oooooooooo', 'oooLXXXooo', 'oooooooooo'],
  month: ['XXXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXXX'],
  // one machine shared out: a proxy, then servers in their own containers
  machine: ['L.XXX.XX.o', 'L.XXX.XX.o', 'L.XXX.XX.o'],
  rush: [
    'XXXXXXXXXXX.o..........',
    'XXXXXXXXXXXXo..........',
    'XXXXXXXXXXXXo....L.....',
    'XXXXXXXXXXXXXX.L....L..',
    'XXXXXXXXXXXXo...L......',
    'XXXXXXXXXXXXo..........',
    'XXXXXXXXXXX.o..........'],
  core: [
    'oo.oo.LL.oo.oo.oo.oo.oo',
    'oo.oo.XX.oo.oo.oo.oo.oo',
    'oo.oo.XX.oo.oo.oo.oo.oo',
    'oo.oo.XX.oo.oo.oo.oo.oo',
    'oo.oo.XX.oo.oo.oo.oo.oo',
    'oo.oo.XX.oo.oo.oo.oo.oo',
    'XX.XX.XX.XX.XX.XX.XX.XX'],
  crowd: [
    'o..o....o.....o...o..o.',
    '...o..o....XX....o.....',
    'o........XXXXXX.....o..',
    '..o..o..XXXLLXXX..o....',
    '.........XXXXXX.......o',
    'o...o......XX...o..o...',
    '..o....o.....o.......o.'],
};
const draw = r => r.flatMap((row, y) => [...row].map((c, x) => c === '.' ? '' : `<rect class="${c}" x="${(x + .11).toFixed(2)}" y="${(y + .11).toFixed(2)}" width=".78" height=".78" rx=".12"/>`)).join('');
const map = fs.readFileSync(path.join(__dirname, 'map.txt'), 'utf8').trim().split('\n').flatMap((r, y) => [...r].map((c, x) => c === 'o' ? `M${(x + .11).toFixed(2)} ${(y + .11).toFixed(2)}h.78v.78h-.78z` : '')).join('');
// every page in site/, so new pages get the logo, the generated parts and the fingerprints too
const pages = fs.readdirSync(site, { recursive: true }).filter(p => p.endsWith('.html')).map(p => p.split(path.sep).join('/'));
for (const page of pages) {
  const f = path.join(site, page);
  if (!fs.existsSync(f)) continue;
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8')
    .replace(/((?:href|src)=")((?:[\w.-]+\/)*[\w-]+\.(?:css|js|svg|png))(?:\?v=\w+)?"/g, (_, a, n) => `${a}${stamp(path.dirname(f), n)}"`)
    .replace(/<!--map-->[^]*?<!--\/map-->/, `<!--map--><path d="${map}"/><!--/map-->`)
    .replace(/<!--path-->[^]*?<!--\/path-->/, `<!--path--><path id="clover" d="${blockPath}"/><!--/path-->`)
    .replace(/<!--art:(\w+)-->[^]*?<!--\/art-->/g, (_, n) => `<!--art:${n}-->${draw(art[n])}<!--/art-->`)
    .replace(/<!--dots-->[^]*?<!--\/dots-->/, `<!--dots-->${squares}<!--/dots-->`)
    .replace(/(<a class="brand"[^>]*>)<svg[^]*?<\/svg>/, `$1<svg viewBox="0 0 20 20" shape-rendering="crispEdges" fill-rule="evenodd" aria-hidden="true">${full}</svg>`));
}
