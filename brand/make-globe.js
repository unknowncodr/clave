// Finds where the globe in the server setup has land, into site/setup/globe-land.js. Only needed again if the grid changes.
// Natural Earth 110m land and lakes (public domain).  npm i world-atlas topojson-client d3-geo
// Lakes: ne_110m_lakes.geojson from github.com/nvkelso/natural-earth-vector
// Then: node brand/make-globe.js path/to/ne_110m_lakes.geojson && node brand/make-icon.js
const fs = require('fs'), path = require('path');
const { feature } = require('topojson-client'), { geoContains } = require('d3-geo');
const land = feature(require('world-atlas/land-110m.json'), 'land');
// the lakes file winds its rings the other way round from what d3-geo expects, so turn them
const lakes = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).features.map(f => {
  const turn = p => p.map(ring => [...ring].reverse()), g = f.geometry;
  const turned = { type: g.type, coordinates: g.type === 'Polygon' ? turn(g.coordinates) : g.coordinates.map(turn) };
  return require('d3-geo').geoArea(g) > 2 * Math.PI ? turned : g;
});
const STEP = 1.6, rows = [];
let total = 0;
// Each row goes round the world from 180 W; the steps widen towards the pole so the blocks stay evenly spaced.
for (let i = 0; -58 + i * STEP <= 84; i++) {
  const lat = -58 + i * STEP, step = STEP / Math.max(Math.cos(lat * Math.PI / 180), .2), runs = [];
  let on = false, n = 0;
  for (let k = 0; -180 + k * step < 180; k++) {
    const p = [-180 + k * step, lat], is = geoContains(land, p) && !lakes.some(l => geoContains(l, p));
    if (is !== on) { runs.push(n); n = 0; on = is; }
    n++; total += is;
  }
  if (on) runs.push(n);
  rows.push(runs);
}
fs.writeFileSync(path.join(__dirname, '..', 'site', 'setup', 'globe-land.js'),
  `// Made by brand/make-globe.js from Natural Earth (public domain). One row per ${STEP} degrees from 58 S: steps of sea, land, sea, land, and so on.\nconst GLOBE_LAND = ${JSON.stringify(rows)};\n`);
console.log(total, 'blocks of land');
