// Draws North America and Europe in blocks, into map.txt. Only needed again if the area changes.
// Land outlines: Natural Earth (public domain), through world-atlas.  npm i world-atlas topojson-client d3-geo
// Then: node brand/make-map.js && node brand/make-icon.js
const fs = require('fs'), path = require('path');
const { feature } = require('topojson-client'), { geoContains } = require('d3-geo');
const land = feature(require('world-atlas/land-110m.json'), 'land');
const rows = [];
// One block is 3 degrees wide and 2 degrees high, from 130 W, 72 N.
for (let y = 0; y < 25; y++) {
  let r = '';
  for (let x = 0; x < 58; x++) r += geoContains(land, [-130 + x * 3 + 1.5, 72 - y * 2 - 1]) ? 'o' : '.';
  rows.push(r);
}
fs.writeFileSync(path.join(__dirname, 'map.txt'), rows.join('\n') + '\n');
console.log(rows.join('\n'));
