// Steps 1 and 2 of the setup: five live Minecraft scenes, one per kind of event, and a courtyard with the server software on pedestals, drawn in the browser with Three.js.
// Blocks, textures, Steve and the items are the game's own files, read at runtime from public copies:
// vanilla 1.21.4 from github.com/InventivetalentDev/minecraft-assets, and Create, Botania and Ars Nouveau from their own repositories.
// The Folia, Fabric and NeoForge logos come from those projects' own repositories.
// Nothing here talks to a Clave server. Press S on step 1 or 2 to switch the shader look off and on.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
/* ================= Minecraft renderer =================
   Reads the game's own model files and textures, and lights them the way the game does:
   a fixed shade per side, soft corners (ambient occlusion), and sky and block light that spread from block to block. */
const GH = 'https://raw.githubusercontent.com/';
const both = p => [`${p}main/resources/assets/`, `${p}generated/resources/assets/`];
const CDN = {
  minecraft: ['https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@1.21.4/assets/minecraft/'],
  create: both(GH + 'Creators-of-Create/Create/mc1.21.1/dev/src/').map(b => b + 'create/'),
  botania: both(GH + 'VazkiiMods/Botania/1.20.x/Xplat/src/').map(b => b + 'botania/'),
  ars_nouveau: both(GH + 'baileyholl/Ars-Nouveau/main/src/').map(b => b + 'ars_nouveau/'),
};
const split = id => id.includes(':') ? id.split(':') : ['minecraft', id];
const memo = f => { const m = new Map(); return k => { if (!m.has(k)) m.set(k, f(k)); return m.get(k); }; };
const PI = Math.PI, rad = d => d * PI / 180, V3 = THREE.Vector3;
const rnd = (x, y = 0, z = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };

/* ---- files ---- */
let wanted = 0, got = 0, onProgress = () => {};
const counted = p => { wanted++; return p.finally(() => { got++; onProgress(got / wanted); }); };
const json = memo(path => counted((async () => {
  const [ns, p] = split(path);
  for (const base of /(andesite|brass|copper)_casing|block\/mana_pool_full/.test(p) ? [...CDN[ns]].reverse() : CDN[ns]) { const r = await fetch(base + p); if (r.ok) return r.json(); }
  throw new Error('missing ' + path);
})()));
const animated = [];
const texture = memo(id => counted((async () => {
  const [ns, p] = split(id), url = `${CDN[ns][0]}textures/${p}.png`;
  const img = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + id)); i.src = url; });
  const t = new THREE.Texture(img), tall = img.height > img.width && img.height % img.width === 0;
  const frames = /^(block|particle)\//.test(p) && tall ? img.height / img.width : 1, small = frames > 1 || !/^block/.test(p);
  t.flipY = false; t.magFilter = THREE.NearestFilter; t.minFilter = small ? THREE.NearestFilter : THREE.NearestMipmapLinearFilter; t.generateMipmaps = !small; t.needsUpdate = true;
  const anim = { n: frames, time: 1, order: [], uniform: { value: new THREE.Vector2(0, frames) } };
  if (frames > 1) {
    try { const a = (await (await fetch(url + '.mcmeta')).json()).animation; anim.time = a.frametime || 1; anim.order = (a.frames || []).map(f => typeof f === 'number' ? f : f.index); } catch { /* plain order */ }
    animated.push(anim);
  }
  return { t, img, anim, id };
})()));
const playFrames = time => { for (const a of animated) { const k = Math.floor(time * 20 / a.time); a.uniform.value.x = a.order.length ? a.order[k % a.order.length] : k % a.n; } };
const model = memo(async id => {
  if (id.includes('|')) { // a plain block from one texture, or a log from two:  cube|side|top
    const [, side, top = side] = id.split('|'), F = Object.fromEntries(['north', 'south', 'west', 'east', 'up', 'down'].map(d => [d, { texture: d === 'up' || d === 'down' ? top : side, cullface: d }]));
    return { textures: {}, display: {}, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: F }] };
  }
  const [ns, p] = split(id), m = await json(`${ns}:models/${p}.json`), own = { textures: m.textures || {}, elements: m.elements, display: m.display || {} };
  if (!m.parent || /builtin|item\/generated$/.test(m.parent)) return own;
  const up = await model(m.parent);
  return { textures: { ...up.textures, ...own.textures }, elements: own.elements || up.elements, display: { ...up.display, ...own.display } };
});
const texOf = (m, ref) => { // follow #names until a real file; a few mod files forget the #
  let k = ref;
  for (let n = 0; k && n < 9; n++) { if (k.startsWith('#')) k = m.textures[k.slice(1)]; else if (!k.includes('/') && m.textures[k]) k = m.textures[k]; else return k; }
  return null;
};

/* ---- materials ---- */
const FX = { value: 1 }, TIME = { value: 0 }, CAST = { value: 0 }; // FX 1 = with the shader pack, 0 = the plain game look
const LIN = 'uniform float fx; vec3 lin(vec3 c) { return fx > 0.5 ? pow(max(c, vec3(0.0)), vec3(2.2)) : c; }\n';
const VERT = `attribute vec3 tint; attribute vec2 light; centroid varying vec2 vUv; varying vec3 vTint, vAt, vN; varying vec2 vLight; varying float vFog;
uniform vec2 frame; uniform float entity, sway, fx, time; uniform vec2 lit;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  if (sway > 0.0 && fx > 0.5) { // leaves stir a little, plants bend from the root
    float k = sway > 1.5 ? (1.0 - uv.y) * 0.11 : 0.035, g = sin(time * 0.7 + w.x * 0.25) * 0.5 + 0.8; vec3 q = w.xyz;
    w.x += (sin(time * 1.9 + q.x * 1.3 + q.z * 0.9 + q.y * 0.7) + sin(time * 3.1 + q.z * 2.1)* 0.4) * k * g; w.z += cos(time * 1.6 + q.z * 1.2 + q.x * 0.8) * k * 0.7 * g;
  }
  vec4 v = viewMatrix * w; gl_Position = projectionMatrix * v; vFog = length(v.xyz); vAt = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  vUv = vec2(uv.x, (uv.y + frame.x) / frame.y); float s = 1.0; vLight = light;
  if (entity > 0.5) { // the two lamps the game shines on anything that moves
    vLight = lit; s = min(1.0, 0.4 + 0.6 * (max(0.0, dot(vN, vec3(0.16, 0.81, -0.566))) + max(0.0, dot(vN, vec3(-0.16, 0.81, 0.566)))));
  }
  vTint = tint * s;
}`;
const FRAG = `precision highp sampler2DShadow;
uniform sampler2D map; uniform sampler2DShadow shadowMap; uniform mat4 sunView; uniform vec3 sky, glow, ambient, fog, sunDir, sunCol, air, high; uniform vec2 fogAt; uniform float flick, alpha, boost, entity, shine, water, time, casting;
centroid varying vec2 vUv; varying vec3 vTint, vAt, vN; varying vec2 vLight; varying float vFog;
${LIN}
float sunAt(vec3 p, vec3 n) { // soft edges from nine looks at the shadow map
  vec3 s = (sunView * vec4(p + n * 0.05, 1.0)).xyz * 0.5 + 0.5; if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  float k = 0.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) k += texture(shadowMap, vec3(s.xy + vec2(x, y) * 0.00075, s.z - 0.0006)); return k / 9.0;
}
void main() {
  vec4 c = texture2D(map, vUv); if (c.a < 0.1) discard;
  if (casting > 0.5) { gl_FragColor = vec4(1.0); return; }
  if (fx < 0.5) {
    c.rgb *= vTint * min(vec3(1.0), ambient + sky * vLight.x + glow * vLight.y * flick) * boost;
    c.rgb = mix(c.rgb, fog, clamp((vFog - fogAt.x) / (fogAt.y - fogAt.x), 0.0, 1.0)); gl_FragColor = vec4(c.rgb, ALPHA); return;
  }
  vec3 n = normalize(vN), a = lin(c.rgb * min(vTint, vec3(1.0))), eye = normalize(cameraPosition - vAt); float m = max(abs(n.x), max(abs(n.y), abs(n.z)));
  float face = entity < 0.5 && m < 0.9 ? 0.6 : max(dot(n, sunDir), 0.0), open = smoothstep(0.0, 0.3, vLight.x), sun = face > 0.0 ? face * sunAt(vAt, n) * open : 0.0;
  vec3 light = air * (0.06 + vLight.x * vLight.x * 0.94) + sunCol * sun * 1.25 + lin(glow) * vLight.y * (0.35 + vLight.y) * 2.1 * flick;
  light += air * 0.35 * pow(1.0 - max(dot(n, eye), 0.0), 3.0) * entity * vLight.x; // a thin edge of sky light around characters
  light += air * 0.55 * max(dot(n, eye), 0.0) * entity * (0.4 + 0.6 * vLight.x); // a little light from the viewer's side, so faces stay readable
  vec3 o = a * light * boost; float lum = dot(c.rgb, vec3(0.4, 0.45, 0.15)); o += a * shine * lum * lum * flick;
  float al = ALPHA;
  if (water > 0.5) { // small waves that mirror the sky and sparkle in the sun
    float flow = abs(n.y) > 0.5 ? 1.0 : 0.25; vec3 wn = normalize(n + flow * vec3(sin(vAt.x * 5.0 + time * 1.7) * 0.05 + sin(vAt.z * 9.0 - time * 2.3) * 0.04, 0.0, cos(vAt.z * 6.0 + time * 1.4) * 0.05 + sin((vAt.x + vAt.z) * 11.0 + time * 2.9) * 0.03));
    float f = 0.04 + 0.96 * pow(1.0 - max(dot(wn, eye), 0.0), 4.0); vec3 r = reflect(-eye, wn); vec3 mirror = mix(lin(fog), lin(high), clamp(r.y * 1.6, 0.0, 1.0)) * (0.35 + vLight.x);
    o = mix(o, mirror, f) + sunCol * pow(max(dot(r, sunDir), 0.0), 220.0) * 9.0 * open * sunAt(vAt, n); al = clamp(al + f * 0.5, 0.0, 1.0);
  }
  o = mix(o, lin(fog) * 1.05, 0.85 * clamp((vFog - fogAt.x) / (fogAt.y - fogAt.x), 0.0, 1.0)); gl_FragColor = vec4(o, al);
}`;
const SWAY = id => /leaves/.test(id) ? 1 : /short_grass|block\/(fern|poppy|dandelion|cornflower|oxeye_daisy|azure_bluet|allium|blue_orchid|dead_bush|wheat_stage)/.test(id) ? 2 : 0;
const SHINE = id => /fire_\d|campfire_fire/.test(id) ? 4.6 : /lava/.test(id) ? 4.6 : /glowstone|lamp_on|log_lit|torch|lantern|end_rod/.test(id) ? 5 : /magma|mana_water/.test(id) ? 2.6 : /amethyst/.test(id) ? .5 : /archwood_leaves/.test(id) ? .7 : 0;
const SEE = /water|glass|portal|slime|ice$/;
function material(env, tex, o = {}) {
  const clear = o.clear ?? SEE.test(tex.id);
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG.replaceAll('ALPHA', clear ? 'c.a * alpha' : '1.0'),
    uniforms: { ...env, map: { value: tex.t }, frame: tex.anim.uniform, entity: { value: o.entity ? 1 : 0 }, lit: { value: new THREE.Vector2(...(o.lit || [1, 0])) }, alpha: { value: o.alpha ?? 1 }, boost: { value: o.boost ?? 1 }, fx: FX, time: TIME, casting: CAST, sway: { value: o.entity ? 0 : SWAY(tex.id) }, shine: { value: SHINE(tex.id) }, water: { value: /block\/water/.test(tex.id) ? 1 : 0 } },
    transparent: clear, depthWrite: !clear, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
}
const WHITE = [1, 1, 1], four = v => [v, v, v, v];
class Bag { // collects corners, one bag per texture
  constructor() { this.pos = []; this.uv = []; this.tint = []; this.light = []; this.norm = []; this.idx = []; }
  quad(p, uv, tint, light, n, flip) {
    const i = this.pos.length / 3;
    for (let k = 0; k < 4; k++) { this.pos.push(...p[k]); this.uv.push(...uv[k]); this.tint.push(...tint[k]); this.light.push(...light[k]); this.norm.push(...n); }
    this.idx.push(...(flip ? [i + 1, i + 2, i + 3, i + 1, i + 3, i] : [i, i + 1, i + 2, i, i + 2, i + 3]));
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.pos, 3); f('uv', this.uv, 2); f('tint', this.tint, 3); f('light', this.light, 2); f('normal', this.norm, 3); g.setIndex(this.idx); return g;
  }
}

/* ---- block models: the corners of every face, in the game's own order ---- */
const DIR = { north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0], up: [0, 1, 0], down: [0, -1, 0] };
const CORNERS = {
  north: ([a, b, c], [x, y]) => [[x, y, c], [x, b, c], [a, b, c], [a, y, c]],
  south: ([a, b], [x, y, z]) => [[a, y, z], [a, b, z], [x, b, z], [x, y, z]],
  west: ([a, b, c], [, y, z]) => [[a, y, c], [a, b, c], [a, b, z], [a, y, z]],
  east: ([, b, c], [x, y, z]) => [[x, y, z], [x, b, z], [x, b, c], [x, y, c]],
  up: ([a, , c], [x, y, z]) => [[a, y, c], [a, y, z], [x, y, z], [x, y, c]],
  down: ([a, b, c], [x, , z]) => [[a, b, z], [a, b, c], [x, b, c], [x, b, z]],
};
const AUTO = { // the part of the picture a face gets when the model doesn't say
  north: ([a, b], [x, y]) => [16 - x, 16 - y, 16 - a, 16 - b], south: ([a, b], [x, y]) => [a, 16 - y, x, 16 - b],
  west: ([, b, c], [, y, z]) => [c, 16 - y, z, 16 - b], east: ([, b, c], [, y, z]) => [16 - z, 16 - y, 16 - c, 16 - b],
  up: ([a, , c], [x, , z]) => [a, c, x, z], down: ([a, , c], [x, , z]) => [a, 16 - z, x, 16 - c],
};
const spin = ([x, y, z], rx, ry) => { // the turns a blockstate file asks for, in steps of 90
  for (let i = 0; i < rx / 90; i++) [y, z] = [z, -y];
  for (let i = 0; i < ry / 90; i++) [x, z] = [-z, x];
  return [x, y, z];
};
const normalOf = ([a, b, c]) => new V3(...b).sub(new V3(...a)).cross(new V3(...c).sub(new V3(...b))).normalize().toArray();
function faces(m, rx = 0, ry = 0) {
  const out = [];
  for (const e of m.elements || []) for (const [d, f] of Object.entries(e.faces)) {
    const tex = texOf(m, f.texture); if (!tex) continue;
    const [u1, v1, u2, v2] = (f.uv || AUTO[d](e.from, e.to)).map(n => n / 16), c = [[u1, v1], [u1, v2], [u2, v2], [u2, v1]], r = (f.rotation || 0) / 90, tilt = e.rotation?.angle;
    const turn = v => {
      if (!tilt) return v;
      const o = e.rotation.origin, a = rad(tilt), ax = 'xyz'.indexOf(e.rotation.axis), i = (ax + 1) % 3, j = (ax + 2) % 3, k = e.rotation.rescale ? 1 / Math.cos(a) : 1, q = [...v], p = v[i] - o[i], s = v[j] - o[j];
      q[i] = o[i] + (p * Math.cos(a) - s * Math.sin(a)) * k; q[j] = o[j] + (p * Math.sin(a) + s * Math.cos(a)) * k; return q;
    };
    const p = CORNERS[d](e.from, e.to).map(v => spin(turn(v).map(t => t / 16 - .5), rx, ry).map(t => t + .5));
    out.push({ p, uv: c.map((_, i) => c[(i + r) % 4]), n: tilt ? normalOf(p) : spin(DIR[d], rx, ry), tex, cull: DIR[f.cullface] ? spin(DIR[f.cullface], rx, ry) : null, tinted: f.tintindex !== undefined, flat: e.shade === false });
  }
  return out;
}
const GLOW = { torch: 14, wall_torch: 14, lantern: 15, lantern_hanging: 15, campfire: 15, soul_campfire: 10, glowstone: 15, sea_lantern: 15, redstone_lamp_on: 15, furnace_on: 13, blast_furnace_on: 13, end_rod: 14, amethyst_cluster: 5, shroomlight: 15, magma_block: 3, soul_lantern: 10, jack_o_lantern: 15 };
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255);
const DYE = { white: 0xF9FFFE, orange: 0xF9801D, red: 0xB02E26, blue: 0x3C44AA, yellow: 0xFED83D, black: 0x1D1D21, lime: 0x80C71F, purple: 0x8932B8, cyan: 0x169C9C, light_blue: 0x3AB3DA };
const curve = l => { l /= 15; return l / (4 - 3 * l); };
const base = id => id.split(/[:/|]/).pop();

class World {
  constructor(env, c = {}) { this.env = env; this.b = new Map(); this.grass = hex(c.grass ?? 0x91BD59); this.leaf = hex(c.leaf ?? 0x77AB2F); this.water = hex(c.water ?? 0x3F76E4); this.group = new THREE.Group(); }
  key(x, y, z) { return (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512); }
  get(x, y, z) { return this.b.get(this.key(x, y, z)); }
  set(x, y, z, id, o = {}) {
    if (!id) this.b.delete(this.key(x, y, z)); else this.b.set(this.key(x, y, z), { x, y, z, parts: [{ id, rx: o.x || 0, ry: o.y || 0 }], light: o.light });
    return this;
  }
  add(x, y, z, id, o = {}) { const b = this.get(x, y, z); if (!b) return this.set(x, y, z, id, o); b.parts.push({ id, rx: o.x || 0, ry: o.y || 0 }); return this; }
  fill(x1, y1, z1, x2, y2, z2, id, o) { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) this.set(x, y, z, typeof id === 'function' ? id(x, y, z) : id, o); return this; }
  tint(id) { return /spruce/.test(id) ? hex(0x619961) : /birch/.test(id) ? hex(0x80A755) : /leaves|vine/.test(id) ? this.leaf : /grass|fern/.test(id) ? this.grass : WHITE; }
  lightAt(x, y, z) { const i = this.index(Math.floor(x), Math.floor(y), Math.floor(z)); return i < 0 ? [1, 0] : [curve(this.sky[i]), curve(this.lamp[i])]; }
  async mesh() {
    const ids = new Set(); for (const b of this.b.values()) for (const p of b.parts) if (p.id[0] !== '~') ids.add(p.id);
    const models = new Map(); await Promise.all([...ids].map(async i => models.set(i, await model(/[:|]/.test(i) ? i : 'block/' + i))));
    const cache = new Map(), faceOf = p => { const k = `${p.id}/${p.rx}/${p.ry}`; if (!cache.has(k)) cache.set(k, faces(models.get(p.id), p.rx, p.ry)); return cache.get(k); };
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const b of this.b.values()) {
      [b.x, b.y, b.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
      const id = b.parts[0].id, el = models.get(id)?.elements, cube = !!el && el.some(e => e.from.every(v => v === 0) && e.to.every(v => v === 16));
      b.glass = /glass/.test(id); b.whole = cube && !b.glass; b.solid = b.whole && !/leaves/.test(id);
      b.glow = b.light ?? Math.max(...b.parts.map(p => p.id === '~lava' || /fire_/.test(p.id) ? 15 : GLOW[base(p.id)] || 0)); b.fluid = b.parts.find(p => p.id[0] === '~')?.id;
    }
    /* light: the sky falls straight down, then both kinds spread and lose one step per block */
    lo = lo.map(v => v - 2); hi = hi.map(v => v + 2); const floor = lo[1] + 2, [sx, sy, sz] = hi.map((v, i) => v - lo[i] + 1);
    this.index = (x, y, z) => { x -= lo[0]; y -= lo[1]; z -= lo[2]; return x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? -1 : (x * sy + y) * sz + z; };
    const n = sx * sy * sz, sky = this.sky = new Uint8Array(n), lamp = this.lamp = new Uint8Array(n), wall = new Uint8Array(n), full = new Uint8Array(n);
    for (const b of this.b.values()) { const i = this.index(b.x, b.y, b.z); wall[i] = +b.solid; full[i] = +b.whole; lamp[i] = b.glow; }
    for (let x = 0; x < sx; x++) for (let z = 0; z < sz; z++) { let l = 15; for (let y = sy - 1; y >= 0; y--) { const i = (x * sy + y) * sz + z; if (wall[i]) break; if (full[i]) l = Math.max(0, l - 1); sky[i] = l; } }
    const step = [sy * sz, -sy * sz, sz, -sz, 1, -1];
    for (const L of [sky, lamp]) {
      let q = []; for (let i = 0; i < n; i++) if (L[i] > 1) q.push(i);
      while (q.length) {
        const next = [];
        for (const i of q) {
          const y = Math.floor(i / sz) % sy, z = i % sz;
          for (let k = 0; k < 6; k++) {
            if ((k === 2 && y === sy - 1) || (k === 3 && !y) || (k === 4 && z === sz - 1) || (k === 5 && !z)) continue;
            const j = i + step[k]; if (j < 0 || j >= n || wall[j] || L[j] >= L[i] - 1) continue; L[j] = L[i] - 1; next.push(j);
          }
        }
        q = next;
      }
    }
    const bags = new Map(), bag = t => { if (!bags.has(t)) bags.set(t, new Bag()); return bags.get(t); };
    const shade = n => Math.abs(n[1]) > .7 ? (n[1] > 0 ? 1 : .5) : Math.abs(n[2]) > Math.abs(n[0]) ? .8 : .6;
    const at = (x, y, z) => { const i = this.index(x, y, z); return i < 0 ? { w: 0, f: 0, s: 15, l: 0 } : { w: wall[i], f: full[i], s: sky[i], l: lamp[i] }; };
    const corner = (b, p, nn, smooth) => { // the four cells that touch a corner decide how dark it is
      const a = nn.findIndex(v => Math.abs(v) > .9), c = [b.x, b.y, b.z];
      if (!smooth || a < 0) { const q = b.solid ? at(...c.map((v, i) => v + Math.round(nn[i]))) : at(...c); return [1, curve(q.s), curve(q.l)]; }
      const edge = nn[a] > 0 ? p[a] > .99 : p[a] < .01, from = [...c]; if (edge) from[a] += Math.sign(nn[a]);
      const i = (a + 1) % 3, j = (a + 2) % 3, di = p[i] < .5 ? -1 : 1, dj = p[j] < .5 ? -1 : 1, seen = []; let ao = 0, s = 0, l = 0, k = 0;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const q = [...from]; q[i] += u * di; q[j] += v * dj; let o = at(...q); if (u && v && seen[1].w && seen[2].w) o = seen[1]; seen.push(o);
        ao += o.f && (edge || u || v) ? .2 : 1; if (!o.w) { s += curve(o.s); l += curve(o.l); k++; }
      }
      return [ao / 4, k ? s / k : curve(seen[0].s), k ? l / k : curve(seen[0].l)];
    };
    for (const b of this.b.values()) {
      for (const part of b.parts) if (part.id[0] !== '~') for (const f of faceOf(part)) {
        if (f.cull) { const o = this.get(b.x + f.cull[0], b.y + f.cull[1], b.z + f.cull[2]); if (o && (o.solid || (o.glass && b.glass))) continue; if (b.y === floor && f.cull[1] < 0) continue; }
        const t = f.tinted ? this.tint(part.id) : WHITE, sh = f.flat ? 1 : shade(f.n), v = f.p.map(p => corner(b, p, f.n, !b.glow && !f.flat));
        bag(f.tex).quad(f.p.map(p => [p[0] + b.x, p[1] + b.y, p[2] + b.z]), f.uv, v.map(c => t.map(q => q * sh * c[0])), v.map(c => [c[1], c[2]]), f.n, v[0][0] + v[2][0] < v[1][0] + v[3][0]);
      }
      if (b.fluid) this.fluid(b, bag, at);
    }
    await Promise.all([...bags].map(async ([id, g]) => { const m = new THREE.Mesh(g.geometry(), material(this.env, await texture(id))); m.renderOrder = /overlay/.test(id) ? 1 : SEE.test(id) ? 3 : 0; this.group.add(m); }));
    return this.group;
  }
  fluid(b, bag, at) {
    const kind = b.fluid.slice(1), t = kind === 'water' ? this.water : WHITE, top = this.get(b.x, b.y + 1, b.z)?.fluid === b.fluid ? 1 : 14 / 16, o = at(b.x, b.y, b.z), L = four([curve(o.s), curve(o.l)]);
    for (const d in DIR) {
      const q = this.get(b.x + DIR[d][0], b.y + DIR[d][1], b.z + DIR[d][2]); if (d === 'down' || (q && (q.solid || q.fluid === b.fluid))) continue;
      const up = d === 'up', s = up ? 1 : DIR[d][2] ? .8 : .6, uv = up ? [[0, 0], [0, 1], [1, 1], [1, 0]] : [[0, .5 - top / 2], [0, .5], [.5, .5], [.5, .5 - top / 2]];
      bag(`block/${kind}_${up ? 'still' : 'flow'}`).quad(CORNERS[d]([0, 0, 0], [1, top, 1]).map(p => [p[0] + b.x, p[1] + b.y, p[2] + b.z]), uv, four(t.map(v => v * s)), L, DIR[d]);
    }
  }
}

/* ---- loose things: machines that turn, items, players and animals ---- */
async function prop(env, id, o = {}) { // a model on its own, around its middle
  const m = await model(id), bags = new Map(), g = new THREE.Group(); g.display = m.display;
  for (const f of faces(m, o.x || 0, o.y || 0)) { if (!bags.has(f.tex)) bags.set(f.tex, new Bag()); bags.get(f.tex).quad(f.p.map(p => p.map(v => v - .5)), f.uv, four(f.tinted && o.tint ? o.tint : WHITE), four([1, 0]), f.n); }
  await Promise.all([...bags].map(async ([t, b]) => g.add(new THREE.Mesh(b.geometry(), material(env, await texture(t), { entity: true, lit: o.lit, ...o.mat })))));
  if (o.at) g.position.set(...o.at); return g;
}
const DISPLAY = { // how the game holds each kind of item
  handheld: { rotation: [0, -90, 55], translation: [0, 4, .5], scale: [.85, .85, .85] }, flat: { translation: [0, 3, 1], scale: [.55, .55, .55] },
  bow: { rotation: [-80, 260, -40], translation: [-1, -2, 2.5], scale: [.9, .9, .9] }, block: { rotation: [75, 45, 0], translation: [0, 2.5, 0], scale: [.375, .375, .375] },
};
const pixels = memo(async id => { const { img } = await texture(id), n = img.width, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return { n, d: x.getImageData(0, 0, n, n).data }; });
async function item(env, id, o = {}) { // a flat picture pressed one pixel thick, as in the game
  const t = await texture(id), { n, d } = await pixels(id), b = new Bag(), on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && d[(y * n + x) * 4 + 3] > 25, z = 1 / 32, W = four(WHITE), L = four([1, 0]), P = (x, y, s) => [x / n - .5, .5 - y / n, s];
  b.quad([P(0, 0, z), P(0, n, z), P(n, n, z), P(n, 0, z)], [[0, 0], [0, 1], [1, 1], [1, 0]], W, L, [0, 0, 1]); b.quad([P(n, 0, -z), P(n, n, -z), P(0, n, -z), P(0, 0, -z)], [[1, 0], [1, 1], [0, 1], [0, 0]], W, L, [0, 0, -1]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on(x, y)) {
    const uv = four([(x + .5) / n, (y + .5) / n]);
    if (!on(x - 1, y)) b.quad([P(x, y, -z), P(x, y + 1, -z), P(x, y + 1, z), P(x, y, z)], uv, W, L, [-1, 0, 0]);
    if (!on(x + 1, y)) b.quad([P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, -z), P(x + 1, y, -z)], uv, W, L, [1, 0, 0]);
    if (!on(x, y - 1)) b.quad([P(x, y, -z), P(x, y, z), P(x + 1, y, z), P(x + 1, y, -z)], uv, W, L, [0, 1, 0]);
    if (!on(x, y + 1)) b.quad([P(x, y + 1, z), P(x, y + 1, -z), P(x + 1, y + 1, -z), P(x + 1, y + 1, z)], uv, W, L, [0, -1, 0]);
  }
  const g = new THREE.Group(); g.add(new THREE.Mesh(b.geometry(), material(env, t, { entity: true, lit: o.lit }))); return g;
}
/* one box of a character, with the texture laid out as in the game's files; bend folds it in the middle like a knee */
function box(tw, th, [u, v], [x, y, z, w, h, d], grow = 0, mirror = false, bend = 0, tint = WHITE) {
  let x1 = x - grow, x2 = x + w + grow; const y1 = y - grow, y2 = y + h + grow, z1 = z - grow, z2 = z + d + grow, ym = y + h / 2, b = new Bag(); if (mirror) [x1, x2] = [x2, x1];
  const c = Math.cos(bend), s = Math.sin(bend), T = Math.tan(bend / 2), place = ([px, py, pz]) => !bend || py < ym - .01 ? [px, py, pz] : py < ym + .01 ? [px, ym - pz * T, pz] : [px, ym + (py - ym) * c - pz * s, (py - ym) * s + pz * c];
  const put = (p, u1, v1, u2, v2) => { let q = p.map(place), uv = [[u2, v1], [u1, v1], [u1, v2], [u2, v2]].map(([a, e]) => [a / tw, e / th]); if (mirror) { q = q.reverse(); uv = uv.reverse(); } b.quad(q, uv, four(tint), four([1, 0]), normalOf(q)); };
  const A = t => [x1, t, z1], B = t => [x2, t, z1], C = t => [x1, t, z2], D = t => [x2, t, z2], V = v + d;
  const side = (a, e, u1, u2) => { if (!bend) return put([a(y1), e(y1), e(y2), a(y2)], u1, V, u2, V + h); put([a(y1), e(y1), e(ym), a(ym)], u1, V, u2, V + h / 2); put([a(ym), e(ym), e(y2), a(y2)], u1, V + h / 2, u2, V + h); };
  put([D(y1), C(y1), A(y1), B(y1)], u + d, v, u + d + w, V); put([B(y2), A(y2), C(y2), D(y2)], u + d + w, V, u + d + 2 * w, v);
  side(A, C, u, u + d); side(B, A, u + d, u + d + w); side(D, B, u + d + w, u + 2 * d + w); side(C, D, u + 2 * d + w, u + 2 * d + 2 * w);
  return b.geometry();
}
const LIMBS = { // where each part hangs, its box, its corner on the skin and that of the outer layer
  head: { at: [0, 0, 0], box: [-4, -8, -4, 8, 8, 8], uv: [0, 0], over: [32, 0], grow: .5 }, body: { at: [0, 0, 0], box: [-4, 0, -2, 8, 12, 4], uv: [16, 16], over: [16, 32], grow: .25 },
  rArm: { at: [-5, 2, 0], box: [-3, -2, -2, 4, 12, 4], uv: [40, 16], over: [40, 32], grow: .25 }, lArm: { at: [5, 2, 0], box: [-1, -2, -2, 4, 12, 4], uv: [32, 48], over: [48, 48], grow: .25 },
  rLeg: { at: [-1.9, 12, 0], box: [-2, 0, -2, 4, 12, 4], uv: [0, 16], over: [0, 32], grow: .25 }, lLeg: { at: [1.9, 12, 0], box: [-2, 0, -2, 4, 12, 4], uv: [16, 48], over: [0, 48], grow: .25 },
};
const ARMOUR = { head: [['head', [0, 0], 1]], chest: [['body', [16, 16], 1], ['rArm', [40, 16], 1], ['lArm', [40, 16], 1, true]], legs: [['body', [16, 16], .5], ['rLeg', [0, 16], .5], ['lLeg', [0, 16], .5, true]], feet: [['rLeg', [0, 16], .95], ['lLeg', [0, 16], .95, true]] };
const SHADE = new THREE.ShaderMaterial({ uniforms: { fx: FX }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 u; void main() { u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; uniform float fx; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, (fx > 0.5 ? 0.35 : 0.5) * max(0.0, 1.0 - length(u))); }' });
const shadow = r => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), SHADE); m.rotation.x = -PI / 2; m.position.y = .02; m.renderOrder = 4; return m; }; // the round one the game draws under everyone
/* a player. pose: for each part r = [x, y, z] turns as in the game's code, p = moved by, bend = knee or elbow */
async function player(env, o = {}) {
  const skin = await texture(`entity/player/wide/${o.skin || 'steve'}`), root = new THREE.Group(), flip = new THREE.Group(), turn = new THREE.Group(), parts = {}, pose = o.pose || {}, lit = o.lit;
  const mat = material(env, skin, { entity: true, lit }), mat2 = material(env, skin, { entity: true, lit, double: true });
  for (const k in LIMBS) {
    const l = LIMBS[k], g = parts[k] = new THREE.Group(), q = pose[k] || {}, bend = q.bend || 0; g.rotation.order = 'ZYX'; g.position.set(...l.at); if (q.p) g.position.add(new V3(...q.p)); g.rotation.set(...(q.r || [0, 0, 0])); g.rest = g.rotation.clone();
    g.add(new THREE.Mesh(box(64, 64, l.uv, l.box, 0, false, bend), mat), new THREE.Mesh(box(64, 64, l.over, l.box, l.grow, false, bend), mat2));
    const mid = l.box[1] + l.box[4] / 2, e = new THREE.Group(); g.end = new THREE.Group(); e.position.y = mid; e.rotation.x = bend; g.end.position.y = -mid; e.add(g.end); g.add(e); flip.add(g);
  }
  for (const [slot, name] of Object.entries(o.armour || {})) {
    const m = material(env, await texture(`entity/equipment/humanoid${slot === 'legs' ? '_leggings' : ''}/${name}`), { entity: true, lit, double: true });
    for (const [k, uv, grow, mirror] of ARMOUR[slot]) parts[k].add(new THREE.Mesh(box(64, 32, uv, LIMBS[k].box, grow, mirror, pose[k]?.bend || 0, name === 'leather' ? hex(0xA06540) : WHITE), m));
  }
  flip.scale.set(-.9375 / 16, -.9375 / 16, .9375 / 16); flip.position.y = 1.501 * .9375; turn.rotation.set(pose.tilt?.[0] || 0, PI + (pose.tilt?.[1] || 0), pose.tilt?.[2] || 0); turn.add(flip); root.add(turn, shadow(.62));
  const me = { root, parts, flip, turn };
  const shown = (thing, d, s) => { const i = new THREE.Group(), [a, b, c] = d.translation || [0, 0, 0], r = d.rotation || [0, 0, 0]; i.position.set(s * a / 16, b / 16, c / 16); i.rotation.set(rad(r[0]), rad(r[1] * s), rad(r[2] * s)); i.scale.set(...(d.scale || [1, 1, 1])); i.add(thing); return i; };
  me.hold = (thing, display, left) => { // the same steps the game takes to put an item in a hand
    const s = left ? -1 : 1, a = new THREE.Group(), y = new THREE.Group(), t = new THREE.Group(); a.scale.setScalar(16); a.rotation.x = -PI / 2; y.rotation.y = PI; t.position.set(s / 16, .125, -.625); a.add(y); y.add(t); const i = shown(thing, display, s); t.add(i); parts[left ? 'lArm' : 'rArm'].end.add(a); return i;
  };
  me.wear = (thing, display) => { const a = new THREE.Group(); a.position.y = -4; a.rotation.y = PI; a.scale.set(10, -10, -10); a.add(shown(thing, display, 1)); parts.head.add(a); };
  if (o.right) me.hold(await item(env, 'item/' + o.right, { lit }), DISPLAY[o.rightAs || 'handheld']);
  if (o.left) me.hold(await item(env, 'item/' + o.left, { lit }), DISPLAY[o.leftAs || 'handheld'], true);
  if (o.shield) { const s = await boxes(env, 'entity/shield_base_nopattern', [64, 64], [[[0, 0], [-6, -11, -2, 12, 22, 1]], [[26, 0], [-1, -3, -1, 2, 6, 6]]], { lit }), h = new THREE.Group(), c = new THREE.Group(); s.scale.set(1 / 16, -1 / 16, -1 / 16); c.position.set(-.5, -.5, -.5); c.add(s); h.add(c); me.hold(h, { rotation: [0, 90, 0], translation: [10, 6, 12] }, true); }
  if (o.at) root.position.set(...o.at); root.rotation.y = o.yaw || 0; return me;
}
const walk = (p, t, k = .6) => { const c = Math.cos(t) * k; p.parts.rLeg.rotation.x = c; p.parts.lLeg.rotation.x = -c; p.parts.lArm.rotation.x = p.parts.lArm.rest.x + c * .7; p.parts.rArm.rotation.x = p.parts.rArm.rest.x - c * .7; };
const breathe = (p, t, k = 1) => {
  for (const [a, s] of [['rArm', 1], ['lArm', -1]]) { const g = p.parts[a]; g.rotation.z = g.rest.z + s * (Math.cos(t * 1.8) * .035 + .02) * k; g.rotation.x = g.rest.x + s * Math.sin(t * 1.34) * .035 * k; }
  const h = p.parts.head; h.rotation.y = h.rest.y + Math.sin(t * .6) * .07 * k; h.rotation.x = h.rest.x + Math.sin(t * .9) * .025 * k;
};
const legs4 = (x, y, z1, z2, b, uv) => [[-x, y, z1], [x, y, z1], [-x, y, z2], [x, y, z2]].map((at, i) => ({ at, leg: i % 3 ? -1 : 1, boxes: [[uv, b]] }));
const ANIMALS = {
  pig: { tex: 'entity/pig/pig', parts: [{ at: [0, 12, -6], head: 1, boxes: [[[0, 0], [-4, -4, -8, 8, 8, 8]], [[16, 16], [-2, 0, -9, 4, 3, 1]]] }, { at: [0, 11, 2], rx: PI / 2, boxes: [[[28, 8], [-5, -10, -7, 10, 16, 8]]] }, ...legs4(3, 18, 7, -5, [-2, 0, -2, 4, 6, 4], [0, 16])] },
  cow: { tex: 'entity/cow/cow', parts: [{ at: [0, 4, -8], head: 1, boxes: [[[0, 0], [-4, -4, -6, 8, 8, 6]], [[22, 0], [-5, -5, -4, 1, 3, 1]], [[22, 0], [4, -5, -4, 1, 3, 1]]] }, { at: [0, 5, 2], rx: PI / 2, boxes: [[[18, 4], [-6, -10, -7, 12, 18, 10]], [[52, 0], [-2, 2, -8, 4, 6, 1]]] }, ...legs4(4, 12, 7, -6, [-2, 0, -2, 4, 12, 4], [0, 16])] },
  sheep: { tex: 'entity/sheep/sheep', fur: 'entity/sheep/sheep_fur', parts: [{ at: [0, 6, -8], head: 1, boxes: [[[0, 0], [-3, -4, -6, 6, 6, 8]]], wool: [[0, 0], [-3, -4, -4, 6, 6, 6], .6] }, { at: [0, 5, 2], rx: PI / 2, boxes: [[[28, 8], [-4, -10, -7, 8, 16, 6]]], wool: [[28, 8], [-4, -10, -7, 8, 16, 6], 1.75] }, ...legs4(3, 12, 7, -5, [-2, 0, -2, 4, 12, 4], [0, 16]).map(l => ({ ...l, wool: [[0, 16], [-2, 0, -2, 4, 6, 4], .5] }))] },
  chicken: { tex: 'entity/chicken', parts: [{ at: [0, 15, -4], head: 1, boxes: [[[0, 0], [-2, -6, -2, 4, 6, 3]], [[14, 0], [-2, -4, -4, 4, 2, 2]], [[14, 4], [-1, -2, -3, 2, 2, 2]]] }, { at: [0, 16, 0], rx: PI / 2, boxes: [[[0, 9], [-3, -4, -3, 6, 8, 6]]] }, { at: [-2, 19, 1], leg: 1, boxes: [[[26, 0], [-1, 0, -3, 3, 5, 3]]] }, { at: [1, 19, 1], leg: -1, boxes: [[[26, 0], [-1, 0, -3, 3, 5, 3]]] }, { at: [-4, 13, 0], boxes: [[[24, 13], [0, 0, -3, 1, 4, 6]]] }, { at: [4, 13, 0], boxes: [[[24, 13], [-1, 0, -3, 1, 4, 6]]] }] },
  creeper: { tex: 'entity/creeper/creeper', parts: [{ at: [0, 6, 0], head: 1, boxes: [[[0, 0], [-4, -8, -4, 8, 8, 8]]] }, { at: [0, 6, 0], boxes: [[[16, 16], [-4, 0, -2, 8, 12, 4]]] }, ...legs4(2, 18, 4, -4, [-2, 0, -2, 4, 6, 4], [0, 16])] },
};
async function animal(env, kind, o = {}) {
  const a = ANIMALS[kind], m = material(env, await texture(a.tex), { entity: true, lit: o.lit, double: true }), fur = a.fur && material(env, await texture(a.fur), { entity: true, lit: o.lit, double: true }), root = new THREE.Group(), flip = new THREE.Group(), legs = []; let head;
  for (const p of a.parts) { const g = new THREE.Group(); g.position.set(...p.at); g.rotation.x = p.rx || 0; for (const [uv, b] of p.boxes) g.add(new THREE.Mesh(box(64, 32, uv, b), m)); if (p.wool) g.add(new THREE.Mesh(box(64, 32, p.wool[0], p.wool[1], p.wool[2]), fur)); if (p.leg) legs.push([g, p.leg]); if (p.head) head = g; flip.add(g); }
  flip.scale.set(-1 / 16, -1 / 16, 1 / 16); flip.position.y = 1.501; const turn = new THREE.Group(); turn.rotation.y = PI; turn.add(flip); root.add(turn, shadow(kind === 'chicken' ? .4 : .8)); if (o.at) root.position.set(...o.at); root.rotation.y = o.yaw || 0; const s = rnd(root.position.x, root.position.z) * 9;
  return { root, head, walk: t => legs.forEach(([g, d]) => { g.rotation.x = Math.cos(t) * .5 * d; }), idle: t => { const e = Math.sin(t * .35 + s); head.rotation.x = kind !== 'creeper' && e > .35 ? Math.min(1, (e - .35) * 4) * .75 + Math.sin(t * 7) * .06 : 0; head.rotation.y = Math.sin(t * .5 + s) * .35; } };
}
async function boxes(env, tex, size, list, o = {}) { const m = material(env, await texture(tex), { entity: true, lit: o.lit, double: true, ...o.mat }), g = new THREE.Group(); for (const [uv, b] of list) g.add(new THREE.Mesh(box(...size, uv, b, 0, false, 0, o.tint), m)); return g; }
async function chest(env, o = {}) {
  const g = new THREE.Group(), i = new THREE.Group(), t = 'entity/chest/normal', b = await boxes(env, t, [64, 64], [[[0, 19], [1, 0, 1, 14, 10, 14]]], o), l = await boxes(env, t, [64, 64], [[[0, 0], [1, 0, 0, 14, 5, 14]], [[0, 0], [7, -2, 14, 2, 4, 1]]], o);
  l.position.set(0, 9, 1); l.rotation.x = -(o.open || 0); i.add(b, l); i.scale.setScalar(1 / 16); i.position.set(-.5, 0, -.5); g.add(i); if (o.at) g.position.set(...o.at); g.rotation.y = o.yaw || 0; g.lid = l; return g;
}
async function banner(env, o) { // standing on its pole, or hung on a wall
  const g = new THREE.Group(), f = new THREE.Group(), k = new THREE.Group(), t = new THREE.Group(), s = rnd(o.at[0], o.at[2]) * 9;
  for (const [p, c] of [['base', o.colour], ...(o.marks || [])]) { const q = await boxes(env, 'entity/banner/' + p, [64, 64], [[[0, 0], [-10, 0, -2, 20, 40, 1]]], { lit: o.lit, tint: hex(DYE[c]), mat: p === 'base' ? {} : { clear: true } }); q.position.z = -f.children.length * .08; q.children.forEach(c => { c.renderOrder = f.children.length; }); f.add(q); }
  f.position.y = -44; k.add(f, await boxes(env, 'entity/banner_base', [64, 64], [...(o.wall ? [] : [[[44, 0], [-1, -42, -1, 2, 42, 2]]]), [[0, 42], [-10, -44, -1, 20, 2, 2]]], { lit: o.lit }));
  k.scale.set(-1 / 24, -1 / 24, 1 / 24); t.rotation.y = PI; t.add(k); g.add(t); g.position.set(...o.at); g.rotation.y = o.yaw || 0; g.wave = n => { f.rotation.x = (-.0125 + .012 * Math.cos(n * 1.5 + s)) * PI * 1.6; }; return g;
}

/* ---- small drifting things: smoke, sparks, glyphs ---- */
const pointScale = { value: 400 }, PUFFLIGHT = { value: new V3(1, 1, 1) };
const PV = `attribute float size, frame, fade; attribute vec3 tint; varying float vF, vA; varying vec3 vT; uniform float scale;
void main() { vec4 v = viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = size * scale * projectionMatrix[1][1] / -v.z; vF = frame; vA = fade; vT = tint; }`;
const PF = `${LIN} uniform sampler2D map; uniform float count, hot; uniform vec3 shade; varying float vF, vA; varying vec3 vT;
void main() { vec4 c = texture2D(map, vec2((gl_PointCoord.x + floor(vF + 0.5)) / count, gl_PointCoord.y)); if (c.a * vA < 0.03) discard; gl_FragColor = vec4(lin(c.rgb * vT) * (fx > 0.5 ? mix(shade, vec3(hot), step(0.01, hot)) : vec3(1.0)), c.a * vA); }`;
async function particles(ids, n, spawn, o = {}) {
  const t = await Promise.all(ids.map(i => texture('particle/' + i))), s = Math.max(...t.map(i => i.img.width)), c = document.createElement('canvas'); c.width = s * t.length; c.height = s; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; t.forEach((i, k) => x.drawImage(i.img, 0, 0, i.img.width, i.img.width, k * s, 0, s, s));
  const map = new THREE.CanvasTexture(c); map.flipY = false; map.magFilter = map.minFilter = THREE.NearestFilter; map.generateMipmaps = false;
  const g = new THREE.BufferGeometry(), A = (k, z) => { const a = new THREE.BufferAttribute(new Float32Array(n * z), z); g.setAttribute(k, a); return a; }, pos = A('position', 3), size = A('size', 1), frame = A('frame', 1), fade = A('fade', 1), tint = A('tint', 3);
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: map }, count: { value: t.length }, scale: pointScale, fx: FX, hot: { value: o.add || /flame/.test(ids[0]) ? 5 : 0 }, shade: PUFFLIGHT } })); m.frustumCulled = false; m.renderOrder = 6;
  const list = Array.from({ length: n }, (_, i) => { const p = spawn(i); p.age = Math.random() * p.life; return p; });
  m.tick = (dt, time) => {
    list.forEach((p, i) => {
      p.age += dt; if (p.age > p.life) { p = list[i] = spawn(i); p.age = 0; }
      const a = p.age, k = a / p.life, w = (p.wob || 0) * k;
      pos.setXYZ(i, p.x + p.vx * a + Math.sin(time * 1.3 + i) * w, p.y + p.vy * a + (p.g || 0) * a * a, p.z + p.vz * a + Math.cos(time + i * 2) * w); size.setX(i, p.size * (p.shrink ? 1 - k * k : 1));
      frame.setX(i, p.pick ?? Math.min(t.length - 1, Math.floor((o.reverse ? 1 - k : k) * t.length))); fade.setX(i, (p.a ?? 1) * (p.soft ? Math.min(1, k * 6) * (1 - k) : 1)); tint.setXYZ(i, ...(p.tint || WHITE));
    });
    for (const a of [pos, size, frame, fade, tint]) a.needsUpdate = true;
  };
  m.tick(0, 0); return m;
}
const r1 = (a = 1) => (Math.random() - .5) * 2 * a;
const SMOKE = Array.from({ length: 12 }, (_, i) => 'big_smoke_' + i), PUFF = Array.from({ length: 8 }, (_, i) => 'generic_' + i);
const campSmoke = (x, y, z, n = 16, tint = WHITE, size = 1) => particles(SMOKE, n, () => ({ x: x + r1(.2), y, z: z + r1(.2), vx: .08, vy: .55 + Math.random() * .25, vz: 0, life: 5 + Math.random() * 4, size: (.8 + Math.random() * .5) * size, a: .8, soft: true, wob: .5, tint, pick: Math.floor(Math.random() * 12) }));

/* ---- sky ---- */
function dome(o) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new V3(...hex(o.low)) }, b: { value: new V3(...hex(o.high)) }, r: { value: o.reach ?? .5 }, fx: FX, d: { value: new V3(...(o.sun || [0, 1, 0])).normalize() }, s: { value: new V3(...(o.sunCol || [0, 0, 0])) } }, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }', fragmentShader: LIN + 'varying vec3 p; uniform vec3 a, b, d, s; uniform float r; void main() { vec3 n = normalize(p); vec3 c = lin(mix(a, b, smoothstep(-0.02, r, n.y))); if (fx > 0.5) c = c * 1.15 + s * (pow(max(dot(n, d), 0.0), 9.0) * 0.16 + pow(max(dot(n, d), 0.0), 180.0) * 0.5); gl_FragColor = vec4(c, 1.0); }' }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
async function clouds(o = {}) { // the game's own cloud map, as flat boxes
  const { img } = await texture('environment/clouds'), c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, 256, 256).data, S = o.size || 5, N = 44, list = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < 24; j++) if (d[(((j + 40) % 256) * 256 + (i + (o.seed || 30)) % 256) * 4 + 3] > 100) list.push([i, j]);
  const q = new THREE.InstancedMesh(new THREE.BoxGeometry(S, 1.4, S), new THREE.ShaderMaterial({ transparent: true, uniforms: { c: { value: new V3(...hex(o.colour ?? 0xffffff)) }, a: { value: o.alpha ?? .85 }, fx: FX }, vertexShader: 'varying float s; void main() { s = normal.y < -0.5 ? 0.88 : abs(normal.z) > 0.5 ? 0.94 : 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: LIN + 'varying float s; uniform vec3 c; uniform float a; void main() { gl_FragColor = vec4(lin(c * s) * (fx > 0.5 ? 1.35 : 1.0), a); }' }), list.length), M = new THREE.Matrix4();
  list.forEach(([i, j], k) => q.setMatrixAt(k, M.makeTranslation((i - N / 2) * S, o.y ?? 34, -16 - j * S))); q.frustumCulled = false; q.renderOrder = 2; q.tick = (dt, t) => { q.position.x = (t * .25) % S; }; return q;
}
async function disc(id, at, size) {
  const t = await texture(id), m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ uniforms: { map: { value: t.t } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; uniform sampler2D map; void main() { gl_FragColor = vec4(texture2D(map, u).rgb, 1.0); }' }));
  m.position.set(...at); m.lookAt(0, 2, 5); m.renderOrder = -9; return m;
}
function stars(n = 260) {
  const g = new THREE.BufferGeometry(), p = []; for (let i = 0; i < n; i++) { const a = rnd(i, 1) * PI * 2, h = rnd(i, 2) * .9 + .06, r = Math.sqrt(1 - h * h); p.push(Math.cos(a) * r * 120, h * 120, Math.sin(a) * r * 120); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 2.4; }', fragmentShader: 'void main() { gl_FragColor = vec4(0.85, 0.85, 1.0, 0.75); }' })); m.renderOrder = -9; m.frustumCulled = false; return m;
}
const makeEnv = o => ({ sky: { value: new V3(...(o.sky || [1, 1, 1])) }, glow: { value: new V3(...(o.glow || [1, .82, .58])) }, ambient: { value: new V3(...(o.ambient || [.06, .06, .07])) }, fog: { value: new V3(...hex(o.fog)) }, fogAt: { value: new THREE.Vector2(...(o.fogAt || [30, 80])) }, flick: { value: 1 }, high: { value: new V3(...hex(o.high)) }, air: { value: new V3(...o.air) }, sunDir: { value: new V3(...o.sun).normalize() }, sunCol: { value: new V3(...o.sunCol) }, sunView: { value: new THREE.Matrix4() }, shadowMap: { value: null } });
/* ================= The shader pack =================
   Each scene is first drawn from the sun to see what it reaches (the shadows), then from the camera in bright, unclipped light.
   After that come the beams of light in the air, the glow around bright things, and film-like colours.
   Press S on the page to compare with the plain game look. */
const passQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), passScene = new THREE.Scene(), passCam = new THREE.Camera(); passQuad.frustumCulled = false; passScene.add(passQuad);
const pass = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
const val = value => ({ value });
const BRIGHT = pass('varying vec2 u; uniform sampler2D map; uniform vec2 px; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) c += min(texture2D(map, u + px * (vec2(i & 1, i >> 1) * 2.0 - 1.0) * 0.5).rgb, vec3(12.0)) * 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(2.6, 5.0, l), 1.0); }', { map: val(null), px: val(new THREE.Vector2()) });
const DOWN = pass('varying vec2 u; uniform sampler2D map; uniform vec2 px; void main() { vec3 c = texture2D(map, u).rgb * 4.0; c += texture2D(map, u + px).rgb + texture2D(map, u - px).rgb + texture2D(map, u + vec2(px.x, -px.y)).rgb + texture2D(map, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }', { map: val(null), px: val(new THREE.Vector2()) });
const UP = pass('varying vec2 u; uniform sampler2D map; uniform vec2 px; void main() { vec3 c = vec3(0.0); c += texture2D(map, u + px * vec2(-1.0, 0.0)).rgb + texture2D(map, u + px * vec2(1.0, 0.0)).rgb + texture2D(map, u + px * vec2(0.0, 1.0)).rgb + texture2D(map, u + px * vec2(0.0, -1.0)).rgb; c += 2.0 * (texture2D(map, u + px * vec2(0.5, 0.5)).rgb + texture2D(map, u + px * vec2(-0.5, 0.5)).rgb + texture2D(map, u + px * vec2(0.5, -0.5)).rgb + texture2D(map, u - px * 0.5).rgb); gl_FragColor = vec4(c / 12.0, 1.0); }', { map: val(null), px: val(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true });
const BEAMS = pass(`precision highp sampler2DShadow; varying vec2 u; uniform sampler2D depth; uniform sampler2DShadow shadowMap; uniform mat4 back, sunView; uniform vec3 eyeAt, sunDir, sunCol; uniform vec4 area; uniform float haze;
void main() {
  float z = texture2D(depth, area.xy + u * area.zw).r; vec4 w = back * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); vec3 ray = w.xyz / w.w - eyeAt; float far = min(length(ray), 42.0); ray = normalize(ray);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0;
  for (int i = 0; i < 20; i++) { vec3 p = eyeAt + ray * far * (float(i) + n) / 20.0; vec3 s = (sunView * vec4(p, 1.0)).xyz * 0.5 + 0.5; float inside = step(0.0, s.x) * step(s.x, 1.0) * step(0.0, s.y) * step(s.y, 1.0); sum += mix(0.6, texture(shadowMap, vec3(s.xy, min(s.z, 1.0))), inside) * exp(-max(p.y, 0.0) * 0.07); }
  float g = 0.5 + 0.9 * pow(max(dot(ray, sunDir), 0.0), 3.0); gl_FragColor = vec4(sunCol * sum / 20.0 * far * haze * g, 1.0);
}`, { depth: val(null), shadowMap: val(null), back: val(new THREE.Matrix4()), sunView: val(null), eyeAt: val(new V3()), sunDir: val(null), sunCol: val(null), area: val(new THREE.Vector4()), haze: val(.01) });
const FILM = pass(`varying vec2 u; uniform sampler2D map, glow, beams; uniform vec2 px;
vec3 film(vec3 x) { return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 b = (texture2D(beams, u + px).rgb + texture2D(beams, u - px).rgb + texture2D(beams, u + vec2(px.x, -px.y)).rgb + texture2D(beams, u + vec2(-px.x, px.y)).rgb) * 0.25;
  vec3 c = texture2D(map, u).rgb + b + texture2D(glow, u).rgb * 0.16; c = pow(film(c * 0.72), vec3(1.0 / 2.2)); c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.18); gl_FragColor = vec4(c, 1.0);
}`, { map: val(null), glow: val(null), beams: val(null), px: val(new THREE.Vector2()) });

class Film {
  constructor(w, h) {
    const O = { type: THREE.HalfFloatType, depthBuffer: false }; this.w = w; this.h = h; this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.beams = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), O); this.steps = []; for (let i = 1; i <= 5; i++) this.steps.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), O));
  }
  dispose() { for (const t of [this.main, this.beams, ...this.steps]) t.dispose(); this.main.depthTexture.dispose(); }
  run(m, target) { passQuad.material = m; gl.setRenderTarget(target); gl.render(passScene, passCam); }
  /* areas: { st, cam, x, y, w, h } in pixels from the bottom left */
  draw(areas, target = null) {
    const keep = gl.getPixelRatio(); gl.setPixelRatio(1); const auto = gl.autoClear; gl.autoClear = false;
    for (const a of areas) sunlight(a.st);
    const T = this.main; T.scissorTest = false; T.viewport.set(0, 0, this.w, this.h); gl.setRenderTarget(T); gl.clear();
    for (const a of areas) { T.viewport.set(a.x, a.y, a.w, a.h); T.scissor.set(a.x, a.y, a.w, a.h); T.scissorTest = true; gl.setRenderTarget(T); pointScale.value = a.h / 2; gl.render(a.st.scene, a.cam); }
    const B = this.beams, q = BEAMS.uniforms; B.scissorTest = false; gl.setRenderTarget(B); gl.clear(); B.scissorTest = true; q.depth.value = T.depthTexture;
    for (const a of areas) {
      const e = a.st.env; B.viewport.set(a.x / 2, a.y / 2, a.w / 2, a.h / 2); B.scissor.copy(B.viewport); q.shadowMap.value = e.shadowMap.value; q.sunView.value = e.sunView.value; q.sunDir.value = e.sunDir.value; q.sunCol.value = e.sunCol.value; q.haze.value = a.st.haze; q.eyeAt.value.copy(a.cam.position);
      q.back.value.copy(a.cam.matrixWorld).multiply(a.cam.projectionMatrixInverse); q.area.value.set(a.x / this.w, a.y / this.h, a.w / this.w, a.h / this.h); this.run(BEAMS, B);
    }
    const S = this.steps, go = (m, from, to) => { m.uniforms.map.value = from.texture; m.uniforms.px.value.set(1 / from.width, 1 / from.height); this.run(m, to); };
    go(BRIGHT, T, S[0]); for (let i = 1; i < S.length; i++) go(DOWN, S[i - 1], S[i]); for (let i = S.length - 1; i > 0; i--) go(UP, S[i], S[i - 1]);
    const f = FILM.uniforms; f.map.value = T.texture; f.glow.value = S[0].texture; f.beams.value = B.texture; f.px.value.set(1 / B.width, 1 / B.height); gl.setRenderTarget(target); if (!target) { gl.setScissorTest(false); gl.setViewport(0, 0, this.w, this.h); } this.run(FILM, target); gl.setRenderTarget(null); gl.setPixelRatio(keep); gl.autoClear = auto;
  }
}
let blank = null;
function shadeMap(n) { const t = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), d = t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return t; }
function noShadow() { if (!blank) { blank = shadeMap(1); gl.setRenderTarget(blank); gl.clear(); gl.setRenderTarget(null); } return blank.depthTexture; } // the graphics card insists on a real shadow texture, even while none is ready
const sunCam = new THREE.OrthographicCamera(); let turnNo = 0;
function sunlight(st) { // what the sun can see; calm columns take turns, the chosen one is always fresh
  const e = st.env, R = st.reach || 20; st.no ??= turnNo++;
  if (!st.sunMap) { st.sunMap = shadeMap(2048); st.frame = -1; }
  st.frame++; if (st.frame && (st.hot || 0) < .3 && (st.frame + st.no) % 2) return;
  const c = new V3(0, 4, 4 - R * .72); sunCam.left = sunCam.bottom = -R; sunCam.right = sunCam.top = R; sunCam.near = 1; sunCam.far = 110; sunCam.position.copy(c).addScaledVector(e.sunDir.value, 55); sunCam.lookAt(c); sunCam.updateProjectionMatrix(); sunCam.updateMatrixWorld();
  e.sunView.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse); e.shadowMap.value = noShadow(); CAST.value = 1; gl.setRenderTarget(st.sunMap); gl.clear(); gl.render(st.scene, sunCam); CAST.value = 0; e.shadowMap.value = st.sunMap.depthTexture;
}
/* ================= The five scenes =================
   South (+z) is towards the viewer. Steve stands at 0, 0, 0 and the ground is the layer at y = -1.
   Stairs rise to the east by default: y 90 = south, 180 = west, 270 = north. */
async function stage(o) {
  const env = makeEnv(o), scene = new THREE.Scene(), ticks = []; scene.add(dome({ low: o.fog, high: o.high, reach: o.reach, sun: o.sun, sunCol: o.sunCol }));
  const add = (...things) => { for (const t of things) { scene.add(t.root || t); if (t.tick) ticks.push(t.tick); if (t.wave) ticks.push((dt, n) => t.wave(n)); } return things[0]; };
  if (o.clouds) add(await clouds(o.clouds));
  return { env, scene, ticks, add, haze: o.haze ?? .006, reach: o.box ?? 20, tick(dt, t) { env.flick.value = .93 + .05 * Math.sin(t * 9) + .04 * Math.sin(t * 23 + 1); for (const f of ticks) f(dt, t); } };
}
const pick = (list, ...at) => list[Math.floor(rnd(...at) * list.length)];
function tree(w, x, y, z, kind, h = 5) {
  for (let i = 0; i < h; i++) w.set(x, y + i, z, kind + '_log');
  const leaf = (a, b, c) => { if (!w.get(a, b, c)) w.set(a, b, c, kind + '_leaves'); };
  if (kind === 'spruce') { for (let i = 2; i <= h + 1; i++) { const r = i > h ? 0 : i === h ? 1 : (h - i) % 2 ? 2 : 1; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (!(r && Math.abs(a) === r && Math.abs(c) === r)) leaf(x + a, y + i, z + c); } return; }
  for (let i = h - 3; i <= h; i++) { const r = i > h - 2 ? 1 : 2; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (!(Math.abs(a) === r && Math.abs(c) === r && (i === h || rnd(x + a, i, z + c) > .5))) leaf(x + a, y + i, z + c); }
}
function burn(w, x, y, z) { // fire on the ground, or licking at whatever it touches
  if (w.get(x, y, z)) return; const under = w.get(x, y - 1, z), near = [[0, -1, 0], [1, 0, 90], [0, 1, 180], [-1, 0, 270]], k = () => rnd(x, y, z) > .5 ? 1 : 0;
  if (under && !/leaves/.test(under.parts[0].id)) { w.add(x, y, z, 'fire_floor' + k()); near.forEach(([, , r]) => w.add(x, y, z, 'fire_side' + k(), { y: r })); } else near.forEach(([a, c, r]) => { const b = w.get(x + a, y, z + c); if (b && /log|leaves|planks/.test(b.parts[0].id)) w.add(x, y, z, 'fire_side' + k(), { y: r }); });
}
const plants = (w, list, n, spot, seed = 0) => { for (let i = 0; i < n; i++) { const [x, y, z] = spot(rnd(i, seed, 1), rnd(i, seed, 2)), g = w.get(x, y - 1, z); if (g && g.parts[0].id === 'grass_block' && !w.get(x, y, z)) w.set(x, y, z, pick(list, i, seed, 3)); } };
async function thing(s, w, id, at, turn = [0, 0, 0], scale = .85) { const g = await item(s.env, 'item/' + id, { lit: w.lightAt(...at) }); g.position.set(...at); g.rotation.order = 'YXZ'; g.rotation.set(...turn); g.scale.setScalar(scale); return s.add(g); }
const planted = (s, w, id, x, z, yaw = 0, lean = .2) => thing(s, w, id, [x, .36, z], [0, yaw, -PI * .75 + lean]); // point down in the ground
const dropped = (s, w, id, x, z, yaw = 0) => thing(s, w, id, [x, .035, z], [-PI / 2, yaw, 0]);

/* ---- Civilization event: a walled town with its own colours, and people at work ---- */
async function civ() {
  const s = await stage({ fog: 0xC3DCF5, high: 0x6FA3EE, fogAt: [26, 85], sky: [1, .98, .93], clouds: { y: 30 }, sun: [-.62, .6, .5], sunCol: [3.1, 2.35, 1.5], air: [.5, .64, .9], haze: .0016, box: 23 }), w = new World(s.env);
  w.fill(-16, -1, -48, 16, -1, 5, 'grass_block');
  for (let z = -24; z <= 5; z++) for (let x = -1; x <= 1; x++) if (x === 0 || rnd(x, z) > .18) w.set(x, -1, z, rnd(z, x) > .8 ? 'gravel' : 'dirt_path');
  const stone = (x, y, z) => pick(['stone_bricks', 'stone_bricks', 'stone_bricks', 'cracked_stone_bricks', 'mossy_stone_bricks', 'andesite'], x, y, z);
  /* the wall, the gate and its two towers */
  w.fill(-14, 0, -13, 14, 4, -13, stone); for (let x = -14; x <= 14; x += 2) w.set(x, 5, -13, 'stone_bricks');
  for (const c of [-3, 3]) { w.fill(c - 1, 0, -14, c + 1, 6, -12, stone); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a + b) % 2 === 0) w.set(c + a, 7, -13 + b, 'stone_bricks'); }
  w.fill(-1, 0, -13, 1, 3, -13, null); w.fill(-1, 4, -13, 1, 4, -13, stone); for (const [x, r] of [[-1, 180], [1, 0]]) w.set(x, 3, -13, 'stone_brick_stairs', { x: 180, y: r }); w.set(-1, 5, -13, 'stone_bricks').set(1, 5, -13, 'stone_bricks');
  for (const x of [-2, 2]) w.set(x, 3, -11, 'wall_torch', { y: 270 });
  /* the town behind it climbs up to a keep */
  w.fill(-16, 0, -48, 16, 1, -24, 'grass_block'); w.fill(-6, 2, -44, 6, 3, -36, stone); w.fill(-3, 4, -42, 3, 10, -37, stone); for (let x = -3; x <= 3; x += 2) w.set(x, 11, -37, 'stone_bricks'); for (let i = 0; i < 2; i++) w.fill(-1, i, -24 + 1 - i, 1, i, -24 + 1 - i, 'stone_brick_stairs', { y: 270 });
  for (const c of [-4, 4]) { w.fill(c - 1, 2, -39, c + 1, 12, -37, stone); for (let i = 0; i < 4; i++) { const r = Math.max(0, 2 - i); w.fill(c - r, 13 + i, -38 - r, c + r, 13 + i, -38 + r, i < 3 ? 'blue_concrete' : 'gold_block'); } w.set(c, 10, -37, 'glass'); w.set(c, 7, -37, 'glass'); }
  for (const x of [-1, 1]) for (const y of [5, 8]) w.set(x, y, -37, 'glass');
  const house = (x, y, z, wall, roof, lit) => { // gable towards the road
    w.fill(x, y, z - 4, x + 4, y + 3, z, wall); for (const a of [x, x + 4]) for (const c of [z - 4, z]) w.fill(a, y, c, a, y + 3, c, 'oak_log'); w.fill(x + 1, y, z - 3, x + 3, y + 3, z - 1, null);
    for (let i = 0; i < 3; i++) for (let c = z - 5; c <= z + 1; c++) { w.set(x - 1 + i, y + 3 + i, c, roof + '_stairs'); w.set(x + 5 - i, y + 3 + i, c, roof + '_stairs', { y: 180 }); } for (let c = z - 5; c <= z + 1; c++) w.set(x + 2, y + 6, c, roof + '_slab'); for (const c of [z, z - 4]) { w.fill(x + 1, y + 4, c, x + 3, y + 4, c, 'oak_planks'); w.set(x + 2, y + 5, c, 'oak_planks'); }
    w.set(x + 1, y + 1, z, 'glass').set(x + 3, y + 1, z, 'glass'); if (lit) w.set(x + 2, y + 2, z - 2, 'glowstone'); w.set(x + 2, y, z, null).set(x + 2, y + 1, z, null);
  };
  house(-7, 0, -6, 'white_terracotta', 'spruce', true); house(3, 0, -8, 'cobblestone', 'dark_oak', true); house(-8, 2, -26, 'white_terracotta', 'spruce'); house(4, 2, -27, 'bricks', 'dark_oak');
  /* a market stall, the smithy, a field and a fire */
  for (const [x, z] of [[2, -3], [4, -3], [2, -5], [4, -5]]) w.set(x, 0, z, 'oak_fence_post').set(x, 1, z, 'oak_fence_post'); for (let x = 2; x <= 4; x++) for (let z = -5; z <= -3; z++) w.set(x, 2, z, x % 2 ? 'white_wool' : 'blue_wool'); w.set(3, 0, -3, 'barrel').set(3, 0, -5, 'hay_block').set(4, 0, -4, 'barrel');
  w.fill(-6, -1, -3, -2, -1, 2, (x, y, z) => x === -4 ? '~water' : 'farmland_moist'); for (let x = -6; x <= -2; x++) for (let z = -3; z <= 2; z++) if (x !== -4) w.set(x, 0, z, pick(['wheat_stage7', 'wheat_stage7', 'wheat_stage6', 'wheat_stage5'], x, z));
  w.set(2, 0, -1, 'campfire'); w.set(-2, 0, -5, 'anvil', { y: 90 }); w.set(2, 0, 2, 'hay_block').set(3, 0, 1, 'oak_log', { x: 90 });
  for (const [x, z, h] of [[-11, -9, 5], [10, -6, 6], [7, -18, 5], [-8, -19, 6], [13, 3, 5], [-9, 3, 5]]) tree(w, x, z < -23 ? 2 : 0, z, 'oak', h);
  plants(w, ['short_grass', 'short_grass', 'short_grass', 'poppy', 'dandelion', 'cornflower'], 150, (a, b) => [Math.round(a * 26 - 13), 0, Math.round(b * 17 - 12)]);
  s.add(await w.mesh());
  const M = [['stripe_center', 'yellow'], ['circle', 'white']], B = (at, yaw = 0) => banner(s.env, { at, yaw, colour: 'blue', marks: M, wall: true, lit: [1, .1] });
  s.add(await B([-3, 5.2, -11.42])); s.add(await B([3, 5.2, -11.42])); s.add(await B([0, 10.5, -36.42])); s.add(await banner(s.env, { at: [-1.45, 0, -2.2], yaw: .35, colour: 'blue', marks: M, lit: [1, .2] }));
  s.add(await campSmoke(2.5, .8, -.5, 20));
  const L = [1, .1], smith = await player(s.env, { skin: 'efe', at: [-1.15, 0, -4.6], yaw: -PI / 2, right: 'iron_axe', armour: { chest: 'leather' }, lit: L }), walker = await player(s.env, { skin: 'alex', at: [.6, 0, -8], right: 'iron_hoe', lit: L, armour: { legs: 'leather' } }), other = await player(s.env, { skin: 'zuri', at: [-.6, 0, -18], yaw: PI, right: 'stone_pickaxe', lit: L });
  const guards = await Promise.all([-1.9, 1.9].map(x => player(s.env, { skin: x < 0 ? 'kai' : 'makena', at: [x, 0, -11], right: 'iron_sword', shield: true, armour: { head: 'iron', chest: 'iron', legs: 'iron', feet: 'iron' }, lit: [1, .4], pose: { rArm: { r: [-.25, 0, .1] }, lArm: { r: [-.6, .4, 0] } } })));
  const cow = await animal(s.env, 'cow', { at: [4.2, 0, 1.6], yaw: -2 }), hens = await Promise.all([[1.55, -3.6, 1], [-1.5, .9, 2.4]].map(([x, z, y]) => animal(s.env, 'chicken', { at: [x, 0, z], yaw: y })));
  s.add(smith, walker, other, cow, ...hens, ...guards);
  const steve = await player(s.env, { right: 'iron_sword', shield: true, armour: { head: 'gold', chest: 'iron', feet: 'iron' }, lit: [1, .12], yaw: .22, pose: { head: { r: [-.16, -.1, 0] }, rArm: { r: [-1.5, .55, 0], bend: -.35 }, lArm: { r: [-.45, .25, -.3], bend: -.4 }, rLeg: { r: [.12, .1, .08] }, lLeg: { r: [-.28, -.1, -.08], bend: .25 } } });
  s.add(steve);
  s.ticks.push((dt, t) => {
    breathe(steve, t); steve.parts.rArm.rotation.x += Math.sin(t * 2.2) * .07; smith.parts.rArm.rotation.x = -1.5 + Math.max(-.2, Math.sin(t * 5)) * 1.1; smith.parts.head.rotation.x = .45; guards.forEach((g, i) => breathe(g, t + i * 2)); cow.idle(t); hens.forEach(h => h.idle(t * 1.6));
    const go = (p, a, b, sp, off) => { const k = (t * sp + off) % 2, f = k < 1 ? k : 2 - k; p.root.position.z = a + (b - a) * f; p.root.rotation.y = (b > a) === k < 1 ? 0 : PI; walk(p, t * 7.5); }; go(walker, -20, -3.2, .085, .5); go(other, -22, -9, .1, 0);
  });
  return Object.assign(s, { steve, cam: { at: [0, 2.6, 6.6], look: [0, 1.8, 0], fov: 52 }, shots: [{ at: [9, 7, 5], look: [-1, 2.5, -14], fov: 55, text: 'A walled town with its own colours' }, { at: [2.2, 1.9, -19.5], look: [-3, 2, -4], fov: 62, text: 'The road in, with guards at the gate' }] });
}

/* ---- Tournament: the horn with its chests, weapons everywhere, and a forest on fire ---- */
async function cup() {
  const s = await stage({ fog: 0xC9572B, high: 0x2A1626, reach: .62, fogAt: [12, 62], sky: [.62, .43, .38], glow: [1, .68, .36], ambient: [.1, .06, .07], sun: [.75, .42, -.3], sunCol: [2.6, .85, .3], air: [.42, .25, .26], haze: .007 }), w = new World(s.env, { grass: 0x8E814D, leaf: 0x7C6A2A });
  w.fill(-16, -1, -36, 16, -1, 5, (x, y, z) => { const d = Math.hypot(x, z + 12); return d < 5 ? pick(['stone', 'andesite', 'cobblestone', 'gravel'], x, z) : pick(['grass_block', 'grass_block', 'grass_block', 'coarse_dirt', 'podzol', 'coarse_dirt'], Math.floor(x / 1.5), Math.floor(z / 1.5), 4); });
  for (const [x, z] of [[-3, -3], [2, -5], [-2, 1], [3, 0], [-4, -8], [5, -9]]) w.set(x, -1, z, 'magma_block');
  /* the horn: golden rings that get smaller and climb towards the tail */
  for (let i = 0; i < 9; i++) { const r = 3.6 - i * .36, cy = r - .9 + Math.max(0, i - 3) * .75, z = -11 - i; for (let x = -5; x <= 5; x++) for (let y = 0; y < 10; y++) { const d = Math.hypot(x, y - cy); if (d <= r && d > r - (i > 7 ? 9 : 1.15)) w.set(x, y, z, rnd(x, y, z) > .86 ? 'raw_gold_block' : 'gold_block'); } }
  w.set(0, 0, -15, 'glowstone').set(-1, 0, -13, 'barrel').set(1, 0, -14, 'crafting_table');
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, x = Math.round(Math.sin(a) * 9), z = Math.round(-12 + Math.cos(a) * 9); if (Math.abs(x) > 1) w.set(x, 0, z, 'polished_blackstone_slab'); }
  const trees = [[-4, -5, 8], [4, -7, 9], [-6, -10, 10], [7, -12, 10], [-4, -20, 11], [5, -21, 12], [-9, -16, 11], [10, -18, 11], [0, -27, 13], [-8, -26, 12], [8, -28, 13], [6, -1, 8], [-8, -2, 9], [-13, -8, 10], [13, -8, 10], [3, -32, 13], [-4, -33, 13]];
  trees.forEach(([x, z, h], i) => { if (i % 4 === 3) { for (let y = 0; y < h - 2; y++) w.set(x, y, z, 'stripped_spruce_log'); w.set(x + 1, h - 5, z, 'spruce_log', { x: 90, y: 90 }); } else tree(w, x, 0, z, 'spruce', h); });
  for (const [x, z, h] of trees) for (let y = 0; y <= h + 2; y++) for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) if (rnd(x + a, y, z + c) > (y > 1 ? .8 : .93) && [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]].some(([e, f, g]) => /log|leaves/.test(w.get(x + a + e, y + f, z + c + g)?.parts[0].id || ''))) burn(w, x + a, y, z + c);
  for (const [x, z] of [[-2, -4], [-3, -4], [2, -3], [3, -2], [-2, -8], [3, -10], [-3, 1], [-5, 0], [2, -8], [5, -4]]) burn(w, x, 0, z);
  w.fill(2, 0, -5, 4, 0, -5, 'spruce_log', { x: 90, y: 90 }); burn(w, 3, 1, -5); plants(w, ['short_grass', 'dead_bush', 'fern'], 70, (a, b) => [Math.round(a * 22 - 11), 0, Math.round(b * 22 - 19)]);
  s.add(await w.mesh());
  for (const a of [['iron_sword', -.95, -.5, .5], ['stone_axe', 1.05, -1.6, -.5, .35], ['trident', -.75, -2.6, .3, -.1], ['golden_sword', .85, -4.1, .2], ['diamond_sword', -.3, -6.4, .1, .05], ['iron_axe', -1.7, -6.8, .7], ['stone_sword', 1.5, -7.4, -.4], ['wooden_sword', 2.4, .2, .4]]) await planted(s, w, ...a);
  for (const a of [['bow', .95, .55, .6], ['arrow', -.75, .75, 1], ['arrow', -.9, .95, 1.7], ['crossbow_standby', .45, -2.3, 2.2], ['arrow', .9, -.7, .2], ['golden_apple', -.45, -1.6, .4], ['iron_helmet', -1.2, -3.9, 1], ['shears', 1.4, -5.6, 2], ['bow', -.9, -8.5, 1.2], ['bread', .2, -4.9, 0]]) await dropped(s, w, ...a);
  for (const [x, z, y, o] of [[-1.5, -9.6, .25, 1.1], [0, -9.9, 0, 1.4], [1.5, -9.6, -.25, .7], [-.9, -11.6, .1, 0], [.9, -11.6, -.1, .5]]) s.add(await chest(s.env, { at: [x, 0, z], yaw: y, open: o, lit: [.7, .5] }));
  const E = (x, y, z, sp) => () => ({ x: x + r1(sp), y: y + Math.random() * 2, z: z + r1(sp * 1.6), vx: .25 + r1(.3), vy: .7 + Math.random(), vz: r1(.2), life: 3 + Math.random() * 4, size: .05 + Math.random() * .05, wob: .9, shrink: true, tint: [1, .45 + Math.random() * .4, .12] });
  s.add(await particles(['generic_0'], 70, E(0, 0, -3, 2.6), { add: true })); s.add(await particles(['generic_1'], 90, E(0, 1, -12, 7), { add: true })); s.add(await particles(['flame'], 14, () => ({ x: r1(3), y: .3, z: -4 + r1(5), vx: 0, vy: .6, vz: 0, life: 1.4, size: .18, shrink: true })));
  for (const [x, y, z] of [[-4, 8, -5], [4, 9, -7], [-4, 11, -20], [5, 12, -21], [0, 13, -27]]) s.add(await campSmoke(x, y, z, 12, [.28, .22, .24], 2.1));
  const lit = [.75, .55], red = await player(s.env, { skin: 'ari', at: [-1.1, 0, -7.2], yaw: PI / 2 - .2, right: 'iron_sword', armour: { chest: 'leather', head: 'chainmail' }, lit, pose: { lLeg: { r: [-.5, 0, 0], bend: .4 }, rLeg: { r: [.4, 0, 0] }, lArm: { r: [-.5, 0, -.2] } } }), blue = await player(s.env, { skin: 'noor', at: [.55, 0, -7.2], yaw: -PI / 2, right: 'stone_axe', shield: true, lit, pose: { lArm: { r: [-1.1, .5, 0] }, rLeg: { r: [-.4, 0, 0], bend: .3 }, lLeg: { r: [.35, 0, 0] } } }), run = await player(s.env, { skin: 'sunny', at: [4, 0, -13], yaw: -1, right: 'wooden_sword', lit });
  const steve = await player(s.env, { right: 'bow_pulling_2', rightAs: 'bow', armour: { chest: 'chainmail', feet: 'leather' }, lit, yaw: .5, pose: { head: { r: [-.04, .12, 0] }, body: { r: [0, .25, 0] }, rArm: { r: [-PI / 2 - .06, -.5, 0] }, lArm: { r: [-PI / 2 - .06, .34, 0], bend: -.35, p: [-.6, 0, -1] }, rLeg: { r: [-.42, .2, .04], bend: .35 }, lLeg: { r: [.42, -.2, -.06], bend: .18 } } });
  steve.hold(await item(s.env, 'item/arrow', { lit }), { rotation: [-80, 260, -40], translation: [-1, -2, 2.5], scale: [.01, .01, .01] }); s.add(red, blue, run, steve);
  s.ticks.push((dt, t) => {
    const b = steve.parts; b.head.rotation.x = b.head.rest.x + Math.sin(t * 1.1) * .03; b.rArm.rotation.x = b.rArm.rest.x + Math.sin(t * 1.1) * .03; b.lArm.rotation.x = b.lArm.rest.x + Math.sin(t * 1.1) * .03; b.lArm.rotation.y = b.lArm.rest.y + Math.sin(t * 17) * .006;
    const hit = Math.max(0, Math.sin(t * 3.2)), back = Math.max(0, Math.sin(t * 3.2 + PI)); red.parts.rArm.rotation.x = -.5 - hit * 1.9; blue.parts.rArm.rotation.x = -.4 - back * 1.8; red.root.position.x = -1.1 + hit * .25 - back * .2; blue.root.position.x = .55 - back * .25 + hit * .2; blue.root.position.y = Math.max(0, Math.sin(t * 3.2 + .6)) * .12;
    const a = t * .42; run.root.position.set(Math.sin(a) * 6.5, 0, -14 + Math.cos(a) * 5); run.root.rotation.y = a + PI / 2; walk(run, t * 11, .95);
  });
  return Object.assign(s, { steve, cam: { at: [0, 2.6, 6.6], look: [0, 1.8, 0], fov: 52 }, shots: [{ at: [.7, 2.5, -2.9], look: [-.2, 1.7, -12], fov: 62, text: 'The chests in the middle, where everyone runs first' }, { at: [1.9, 1.7, -5.7], look: [-3, 1.2, -8.4], fov: 64, text: 'Two players meet with whatever they grabbed' }] });
}

/* ---- Modpack week: a Create workshop on one side, a magic grove on the other ---- */
async function pack() {
  const s = await stage({ fog: 0x4B3A78, high: 0x0F0C2A, reach: .7, fogAt: [14, 60], sky: [.62, .58, .78], glow: [1, .84, .6], ambient: [.13, .12, .18], sun: [.6, .7, .3], sunCol: [.75, .65, 1.6], air: [.3, .27, .52], haze: .009 }), w = new World(s.env, { grass: 0x5FA07A, leaf: 0x5FA07A }), C = 'create:block/', A = t => `cube|ars_nouveau:block/${t}`, BOT = t => `cube|botania:block/${t}`;
  w.fill(-14, -1, -30, 14, -1, 5, (x, y, z) => x + Math.round(rnd(z) * 1.4) <= 0 ? ((x + z) % 2 ? 'polished_andesite' : 'spruce_planks') : 'grass_block');
  for (let z = -12; z <= 5; z++) if (rnd(z, 7) > .25) w.set(1 + (z < -5 ? 1 : 0), -1, z, BOT('livingrock_bricks'));
  /* the machine hall */
  w.fill(-10, 0, -7, 0, 9, -7, (x, y) => y === 0 || y === 9 ? C + 'andesite_casing' : x === 0 || x === -5 || x === -10 ? C + 'brass_casing' : y === 4 ? C + 'copper_casing' : (y === 7 || y === 2) && (x === -2 || x === -7) ? 'glass' : pick(['deepslate_bricks', 'deepslate_bricks', 'deepslate_tiles', 'polished_deepslate'], x, y));
  w.fill(0, 0, -12, 0, 9, -8, (x, y, z) => y % 4 === 0 ? C + 'brass_casing' : 'deepslate_bricks'); w.fill(-10, 10, -12, 1, 10, -6, 'cut_copper'); w.fill(-4, 10, -10, -3, 14, -9, 'bricks'); for (const x of [-4, -1]) w.set(x, 9, -6, 'lantern_hanging');
  /* belt with a press over it */
  for (let z = -6; z <= 1; z++) w.set(-2, 0, z, C + 'andesite_casing'); w.set(-2, 3, -2, C + 'mechanical_press/block', { y: 90 }).add(-2, 3, -2, C + 'shaft', { x: 90, y: 90 }); w.fill(-3, 0, -2, -3, 4, -2, C + 'brass_casing'); w.set(-2, 4, -2, C + 'brass_casing').set(-3, 0, 0, 'barrel').set(-4, 0, 1, C + 'copper_casing').set(-3, 1, 0, 'lantern').set(-3, 0, -5, C + 'brass_casing').set(-3, 1, -5, 'lantern');
  /* the grove */
  const grow = (x, z, h, col) => { for (let y = 0; y < h; y++) w.set(x, y, z, `${A('archwood_log')}|ars_nouveau:block/archwood_log_top`); for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) for (let y = h - 2; y <= h + 1; y++) { const d = Math.abs(a) + Math.abs(c) + Math.max(0, y - h + 1); if (d < 4 && rnd(x + a, y, z + c) > .1 && !w.get(x + a, y, z + c)) w.set(x + a, y, z + c, A(`${col}_archwood_leaves`), { light: rnd(a, y, c) > .9 ? 11 : 0 }); } };
  grow(3, -7, 6, 'purple'); grow(6, -11, 8, 'blue'); grow(2, -14, 9, 'purple'); grow(8, -4, 6, 'purple'); grow(4, -20, 10, 'blue'); grow(9, -17, 9, 'purple'); grow(-3, -19, 12, 'blue'); grow(-9, -20, 12, 'purple'); grow(12, -10, 8, 'blue');
  w.set(1, 0, -2, 'botania:block/mana_pool_full', { light: 11 }).set(2, 0, -2, BOT('livingrock')).set(2, 1, -2, 'amethyst_cluster').set(2, 0, -4, 'botania:block/runic_altar', { light: 8 }).set(1, 0, -5, BOT('livingrock_bricks')).set(1, 1, -5, 'soul_lantern').set(3, 0, -1, 'amethyst_block').set(3, 1, -1, 'amethyst_cluster');
  w.set(2, 0, 1, 'enchanting_table', { light: 9 }).set(3, 0, 1, 'bookshelf').set(3, 1, 1, 'bookshelf').set(3, 0, 2, 'bookshelf'); for (const [x, z, h] of [[3, -4, 2], [1, -9, 3], [5, -6, 2]]) { w.fill(x, 0, z, x, h - 1, z, BOT('livingrock')); w.set(x, h, z, 'end_rod'); }
  plants(w, ['short_grass', 'fern', 'allium', 'blue_orchid', 'short_grass'], 110, (a, b) => [Math.round(a * 12 + 1), 0, Math.round(b * 20 - 16)]);
  s.add(await w.mesh());
  /* the gear train: a large wheel turns a small one twice as fast, the other way */
  const L = [.55, .55], big = await prop(s.env, C + 'large_cogwheel', { lit: L }), small = await prop(s.env, C + 'cogwheel', { lit: L }), gears = [];
  const gear = (src, x, y, z, v, off = 0) => { const h = new THREE.Group(), g = src.clone(); h.rotation.x = PI / 2; h.position.set(x, y, z); h.add(g); s.add(h); gears.push([g, v, off]); };
  for (const [x, y, k] of [[-2, 2, 0], [0, 4, 0], [-2, 6, 0], [0, 8, 0], [-4, 4, 0], [-4, 8, 0], [-6, 2, 0], [-6, 6, 0]]) gear(big, x + .5 - .5, y + .5, -5.5, 1, k); for (const [x, y] of [[-1, 3], [-1, 5], [-1, 7], [-3, 3], [-3, 5], [-3, 7], [-5, 3], [-5, 5]]) gear(small, x, y + .5, -5.5, -2, PI / 8);
  const head = await prop(s.env, C + 'mechanical_press/head', { lit: L }); head.position.set(-1.5, 3.5, -1.5); s.add(head);
  const belt = await Promise.all(['start', ...Array(6).fill('middle'), 'end'].map((k, i) => prop(s.env, `${C}belt/${k}`, { lit: L, at: [-1.5, 1.2, -5.5 + i] }))); belt.forEach(b => s.add(b));
  const cargo = await Promise.all(['iron_ingot', 'raw_copper', 'iron_ingot', 'gold_ingot', 'raw_copper'].map(async i => { const g = await item(s.env, 'item/' + i, { lit: L }); g.rotation.x = -PI / 2; g.scale.setScalar(.5); return s.add(g); }));
  const runes = await Promise.all(['rune_fire', 'rune_air', 'rune_earth', 'rune_greed'].map(async r => { const g = await item(s.env, 'botania:item/' + r, { lit: [.8, .6] }); g.scale.setScalar(.42); return s.add(g); }));
  const book = new THREE.Group(), P = await boxes(s.env, 'entity/enchanting_table_book', [64, 32], [], {}), leaf = async (uv, b, turn, z = 0) => { const g = await boxes(s.env, 'entity/enchanting_table_book', [64, 32], [[uv, b]], { lit: [.9, .7] }); g.rotation.y = turn; g.position.z = z; P.add(g); }; await leaf([0, 0], [-6, -5, -.005, 6, 10, .01], PI + 1.15, -1); await leaf([16, 0], [0, -5, -.005, 6, 10, .01], -1.15, 1); await leaf([12, 0], [-1, -5, 0, 2, 10, .01], PI / 2); await leaf([0, 10], [0, -5, -.99, 5, 10, 1], 1.15); await leaf([12, 10], [0, -5, -.01, 5, 10, 1], -1.15); P.scale.set(-1 / 16, -1 / 16, 1 / 16); P.rotation.z = 1.2; book.add(P); book.position.set(2.5, 1.2, 1.5); s.add(book);
  const mana = (x, y, z, n, sp, col, up = .5) => particles(['generic_0', 'generic_1', 'generic_2'], n, () => ({ x: x + r1(sp), y, z: z + r1(sp), vx: r1(.06), vy: up * (.5 + Math.random()), vz: r1(.06), life: 2 + Math.random() * 2, size: .07 + Math.random() * .07, shrink: true, wob: .3, tint: col }), { add: true });
  s.add(await mana(1.5, .5, -1.5, 34, .38, [.2, .85, 1])); s.add(await mana(2.5, .9, -3.5, 22, .4, [.4, 1, .6])); s.add(await mana(3, 1, -9, 90, 5, [.75, .45, 1], .35)); s.add(await particles('abcdefghijklmnopqrstuvwxyz'.split('').map(c => 'sga_' + c), 26, () => { const a = Math.random() * 6.3; return { x: 2.5 + Math.cos(a) * 1.2, y: 1.5 + Math.random() * .7, z: 1.5 + Math.sin(a) * 1.2, vx: -Math.cos(a) * .5, vy: -.1, vz: -Math.sin(a) * .5, life: 2, size: .16, soft: true, pick: Math.floor(Math.random() * 26), tint: [.85, .75, 1] }; }));
  s.add(await campSmoke(-3, 15, -8.5, 14, [.75, .72, .8], 1.7)); s.add(stars()); const puff = await particles(PUFF, 14, () => ({ x: -1.5 + r1(.3), y: 1.4, z: -1.5 + r1(.3), vx: r1(.4), vy: .35, vz: r1(.4), life: 1.1, size: .22, soft: true }), { reverse: true }); s.add(puff);
  const lit = [.75, .62], steve = await player(s.env, { lit, yaw: .2, armour: { feet: 'gold' }, pose: { head: { r: [.04, -.1, 0] }, rArm: { r: [-1.18, -.42, 0], bend: -.3 }, lArm: { r: [-2.35, 0, .5], bend: -.3 }, rLeg: { r: [.14, .12, .1] }, lLeg: { r: [-.24, -.12, -.1], bend: .2 } } });
  const gun = await prop(s.env, 'create:item/potato_cannon/item', { lit }), gog = await prop(s.env, C + 'goggles', { lit }), cog = await prop(s.env, 'create:item/potato_cannon/cog', { lit }); gun.add(cog); steve.hold(gun, gun.display.thirdperson_righthand); steve.wear(gog, gog.display.head);
  const spell = await item(s.env, 'item/amethyst_shard', { lit: [1, 1] }); spell.scale.setScalar(.32); s.add(spell); const spark = await mana(0, 0, 0, 30, .2, [.8, .5, 1], .4); s.add(spark); s.add(steve);
  const mage = await player(s.env, { skin: 'noor', at: [3.3, 0, -3.1], yaw: -1.9, armour: { chest: 'gold' }, lit: [.7, .5], pose: { rArm: { r: [-1.5, -.2, 0] }, lArm: { r: [-1.5, .2, 0] }, head: { r: [.3, 0, 0] } } }), eng = await player(s.env, { skin: 'kai', at: [-2.9, 0, -4], yaw: .9, armour: { chest: 'leather' }, lit: L, pose: { rArm: { r: [-1.2, 0, 0] } } }), wr = await prop(s.env, 'create:item/wrench/item', { lit: L }); eng.hold(wr, wr.display.thirdperson_righthand); s.add(mage, eng);
  s.ticks.push((dt, t) => {
    gears.forEach(([g, v, o]) => { g.rotation.y = o + t * .55 * v; }); const c = t * .55 % 1, down = c > .45 && c < .75 ? Math.sin((c - .45) / .3 * PI) : 0; head.position.y = 3.5 - down * 1.15; puff.visible = c > .55;
    cargo.forEach((g, i) => { const k = (t * .55 + i * 1.6) % 8; g.position.set(-1.5, 1.46, -6 + k); }); runes.forEach((g, i) => { const a = t * .9 + i * PI / 2; g.position.set(2.5 + Math.cos(a) * .62, 1.35 + Math.sin(t * 1.6 + i) * .1, -3.5 + Math.sin(a) * .62); g.rotation.y = -a + PI / 2; });
    book.position.y = 1.22 + Math.sin(t * 1.8) * .06; book.rotation.y = -.9 + Math.sin(t * .5) * .5; breathe(steve, t); breathe(mage, t + 1, 1.4); breathe(eng, t); eng.parts.rArm.rotation.x = -1.3 + Math.sin(t * 3) * .25;
    steve.parts.lArm.end.updateWorldMatrix(true, false); const p = new V3(1, 13, 0).applyMatrix4(steve.parts.lArm.end.matrixWorld); spell.position.set(p.x, p.y + .22 + Math.sin(t * 2) * .04, p.z); spell.rotation.y = t * 1.5; spark.position.set(p.x, p.y + .05, p.z);
  });
  return Object.assign(s, { steve, cam: { at: [-1, 2.6, 6.5], look: [.22, 1.8, 0], fov: 52 }, shots: [{ at: [.6, 3.2, -.4], look: [-4, 3, -7], fov: 64, text: 'A workshop that runs on gears and belts' }, { at: [5.4, 2.4, 2.6], look: [1.4, 1.1, -6], fov: 58, text: 'Magic on the other side of the wall' }] });
}

/* ---- Open survival: a big valley with animals, a waterfall and something behind a tree ---- */
async function wide() {
  const s = await stage({ fog: 0xB9D6F7, high: 0x5C97F0, fogAt: [34, 110], sky: [1, 1, .97], clouds: { y: 33, seed: 90 }, sun: [.3, .62, .72], sunCol: [3.1, 2.6, 1.8], air: [.46, .62, .9], haze: .0016, box: 25 }), w = new World(s.env, { grass: 0x79C05A, leaf: 0x59AE30 });
  const river = z => Math.round(2.6 + Math.sin(z * .28) * 1.6 + (z > -4 ? (z + 4) * .25 : 0)), cliff = -25, H = (x, z) => {
    if (z > cliff) { const bank = Math.abs(x - river(z)); return bank < 2 ? -1 : z > 0 && Math.abs(x) < 5 ? 0 : Math.max(0, Math.round((bank - 5) * .28 + Math.sin(x * .5 + z * .3) * .5)); }
    const d = cliff - z; return Math.round(5 + d * .34 + Math.sin(x * .45 + 2) * 1.6 + Math.cos(z * .4 + x * .2) * 1.3 + Math.max(0, 11 - Math.hypot(x + 4, z + 36)) * 1.35 + Math.max(0, 8 - Math.hypot(x - 8, z + 34)) * .9);
  };
  for (let x = -18; x <= 18; x++) for (let z = -44; z <= 5; z++) {
    const h = H(x, z), low = z <= cliff ? Math.min(h, H(x, z + 1), H(x - 1, z), H(x + 1, z)) - 1 : h - 2;
    for (let y = Math.max(-2, low); y < h; y++) { const top = y === h - 1, rock = h > 11 || (z <= cliff && !top); w.set(x, y, z, h > 17 && y > h - 3 ? (top ? 'snow_block' : 'stone') : rock ? pick(['stone', 'stone', 'stone', 'andesite', 'cobblestone', y < 3 ? 'coal_ore' : 'stone', y < 2 ? 'iron_ore' : 'stone'], x, y, z) : top ? 'grass_block' : 'dirt'); if (z <= cliff && h <= 11 && rnd(x >> 1, z >> 1, 8) > .42) w.set(x, h - 1, z, pick(['stone', 'mossy_cobblestone', 'andesite', 'stone'], x, z)); }
    if (z > cliff && Math.abs(x - river(z)) < 2) { w.set(x, -2, z, rnd(x, z) > .5 ? 'sand' : 'gravel').set(x, -1, z, '~water'); }
  }
  const fx = river(cliff + 1), fh = Math.max(H(fx, cliff), H(fx + 1, cliff)); for (const x of [fx - 1, fx]) { for (let y = -1; y < fh; y++) w.set(x, y, cliff + 1, '~water'); for (let z = cliff; z > cliff - 5; z--) { for (let y = fh; y < fh + 4; y++) w.set(x, y, z, null); w.set(x, fh - 1, z, '~water'); w.set(x, fh - 2, z, 'stone'); } }
  /* a cave with lava in the cliff */
  w.fill(-7, 0, cliff - 7, -1, 4, cliff - 1, 'stone'); w.fill(-5, 0, cliff - 3, -3, 2, cliff + 1, null); w.set(-4, 3, cliff, null); w.fill(-6, -1, cliff - 4, -2, -1, cliff, 'stone'); w.fill(-5, 0, cliff - 4, -3, 3, cliff - 4, 'stone'); w.set(-4, 2, cliff - 3, '~lava').set(-4, 1, cliff - 3, '~lava').set(-4, 0, cliff - 3, '~lava').set(-4, -1, cliff - 2, '~lava');
  for (const [x, z, k, h] of [[-4, -6, 'oak', 5], [-6, -10, 'birch', 6], [-4, -15, 'oak', 5], [-8, -3, 'oak', 5], [8, -7, 'birch', 6], [7, -13, 'oak', 6], [-9, -15, 'oak', 6], [10, -1, 'oak', 5], [11, -16, 'birch', 7], [-13, -9, 'oak', 6], [14, -8, 'oak', 6], [6, -18, 'oak', 5], [-6, 2, 'birch', 5]]) tree(w, x, H(x, z), z, k, h);
  for (const [x, z] of [[-1, -33], [-9, -27], [7, -28], [-13, -27], [12, -28], [5, -35]]) if (Math.abs(x - fx) > 1) tree(w, x, H(x, z), z, 'spruce', 6);
  plants(w, ['short_grass', 'short_grass', 'short_grass', 'short_grass', 'fern', 'poppy', 'dandelion', 'oxeye_daisy', 'azure_bluet'], 420, (a, b) => { const x = Math.round(a * 30 - 15), z = Math.round(b * 23 - 18); return Math.abs(x) < 2 && z > -2 ? [0, 99, 0] : [x, H(x, z), z]; }); w.set(-2, 0, 1, 'poppy').set(1, 0, 2, 'short_grass').set(-1, 0, 3, 'dandelion').set(1, 0, -1, 'short_grass').set(-2, 0, 0, 'short_grass');
  s.add(await w.mesh()); s.add(await particles(PUFF, 40, () => ({ x: fx + r1(1.1), y: -.1, z: cliff + 2.2 + r1(.4), vx: r1(.6), vy: .8 + Math.random() * .8, vz: .6, g: -.7, life: 1.2, size: .5, soft: true, a: .8 }), { reverse: true }));
  const on = (x, z) => [x, H(Math.round(x - .5), Math.round(z - .5)), z], herd = await Promise.all([['sheep', -1.5, -3.2, 1.1], ['sheep', -.2, -8.5, 2.4], ['cow', -2.2, -11.4, -1.2], ['pig', -.6, -14.5, 1], ['sheep', -5, -1.4, .6], ['cow', 6.8, -4.5, -.8], ['chicken', 1.15, -1.1, -.9]].map(([k, x, z, y]) => animal(s.env, k, { at: on(x, z), yaw: y, lit: [1, 0] }))), creep = await animal(s.env, 'creeper', { at: on(-2.95, -6.4), yaw: .35, lit: [.85, 0] }), roam = await animal(s.env, 'pig', { at: [0, 0, 0], lit: [1, 0] }); s.add(...herd, creep, roam);
  const steve = await player(s.env, { right: 'iron_axe', left: 'bow', leftAs: 'bow', armour: { feet: 'leather' }, lit: [1, 0], yaw: -.3, pose: { head: { r: [-.08, .42, 0] }, rArm: { r: [-.62, 0, .12], bend: -1.75 }, lArm: { r: [.5, 0, -.08], bend: -.3 }, rLeg: { r: [.5, 0, .02], bend: .45 }, lLeg: { r: [-.55, 0, -.02], bend: .3 } } }); s.add(steve);
  const friend = await player(s.env, { skin: 'alex', at: on(-.2, -16.5), yaw: PI, right: 'iron_pickaxe', armour: { head: 'iron' }, lit: [1, 0] }); s.add(friend);
  s.ticks.push((dt, t) => { breathe(steve, t); steve.parts.head.rotation.y += Math.sin(t * .4) * .15; herd.forEach(a => a.idle(t)); creep.head.rotation.y = Math.sin(t * .7) * .35; creep.root.position.x = -3.1 + Math.max(0, Math.sin(t * .45)) * .75; friend.parts.rArm.rotation.x = -1.2 + Math.max(-.3, Math.sin(t * 6)) * .7;
    const a = t * .25; roam.root.position.set(-4.4 + Math.cos(a) * 1.5, 0, -8.6 + Math.sin(a) * 2); roam.root.position.y = H(Math.floor(roam.root.position.x), Math.floor(roam.root.position.z)); roam.root.rotation.y = -a; roam.walk(t * 8); });
  return Object.assign(s, { steve, cam: { at: [0, 2.6, 6.6], look: [0, 1.8, 0], fov: 52 }, shots: [{ at: [.6, 7.5, 5], look: [1.6, 2.6, -20], fov: 62, text: 'One valley of a much bigger map' }, { at: [6.6, 2.4, -9.5], look: [-2.5, 3.6, -22], fov: 62, text: 'The falls, and a cave worth a look' }] });
}

/* ---- From scratch: an empty, flat world where a house builds itself ---- */
async function own() {
  const s = await stage({ fog: 0xCFE4F8, high: 0x78A9F2, fogAt: [30, 95], sky: [1, 1, 1], clouds: { y: 34, seed: 160 }, sun: [-.55, .66, .5], sunCol: [3.1, 2.6, 1.8], air: [.5, .64, .9], haze: .0012 }), w = new World(s.env);
  w.fill(-22, -1, -46, 22, -1, 5, 'grass_block'); w.fill(-4, -1, -18, 3, -1, -11, (x, y, z) => (x + z) % 2 ? 'white_concrete' : 'light_gray_concrete');
  for (const [x, z] of [[-5, -19], [4, -19], [-5, -10], [4, -10]]) w.set(x, 0, z, 'structure_block');
  /* scaffolding and everything you might need */
  for (let y = 0; y < 5; y++) w.set(4, y, -14, 'scaffolding_stable').set(4, y, -15, 'scaffolding_stable'); w.set(-2, 0, -1, 'crafting_table').set(-3, 0, -1, 'barrel').set(-3, 1, -1, 'lantern').set(-3, 0, -2, 'furnace').set(2, 0, -2, 'bricks').set(3, 0, -2, 'bricks').set(3, 1, -2, 'oak_log').set(3, 0, -1, 'oak_planks').set(2, 0, 1, 'orange_concrete').set(3, 0, 1, 'light_blue_concrete').set(3, 1, 1, 'lime_concrete').set(3, 0, 2, 'magenta_concrete').set(-3, 0, 2, 'redstone_lamp_on').set(-4, 0, 1, 'diamond_block');
  s.add(await w.mesh()); s.add(await chest(s.env, { at: [-1.35, 0, -2.6], yaw: .4, open: 1.2, lit: [1, 0] }));
  /* the house, in the order it is built */
  const plan = [], put = (x, y, z, id, o = {}) => plan.push({ x, y, z, id, o }), X = [-3, 2], Z = [-17, -12];
  for (let y = 0; y < 4; y++) for (let x = X[0]; x <= X[1]; x++) for (let z = Z[0]; z <= Z[1]; z++) { const a = x === X[0] || x === X[1], b = z === Z[0] || z === Z[1]; if (!a && !b) continue; if (z === Z[1] && (x === -1 || x === 0) && y < 2) continue; put(x, y, z, a && b ? 'oak_log' : y === 0 ? 'cobblestone' : (y === 2 || y === 1) && (z === Z[1] ? false : (x + z) % 3 === 0) ? 'glass' : y === 2 && z === Z[1] && (x === -2 || x === 1) ? 'glass' : 'birch_planks'); }
  for (let i = 0; i < 4; i++) for (let z = Z[0] - 1; z <= Z[1] + 1; z++) { put(X[0] - 1 + i, 4 + i - (i ? 0 : 0), z, 'brick_stairs'); put(X[1] + 1 - i, 4 + i, z, 'brick_stairs', { y: 180 }); if (i && i < 4 && (z === Z[1] || z === Z[0])) for (let x = X[0] + i; x <= X[1] - i; x++) put(x, 4 + i - 1, z, i === 2 && (x === -1 || x === 0) ? 'glass' : 'oak_planks'); }
  const src = new Map(), M = await Promise.all([...new Set(plan.map(p => `${p.id}/${p.o.y || 0}`))].map(async k => { const [id, y] = k.split('/'); src.set(k, await prop(s.env, 'block/' + id, { y: +y, lit: [1, 0] })); })); void M;
  const parts = plan.map(p => { const g = src.get(`${p.id}/${p.o.y || 0}`).clone(); g.home = new V3(p.x + .5, p.y + .5, p.z + .5); return s.add(g); });
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(8, 8.2, 8)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })); frame.position.set(0, 4.1, -14); s.add(frame);
  const puff = await particles(PUFF, 18, () => ({ x: s.spot?.x + r1(.5) || 0, y: s.spot?.y - .4 || -9, z: s.spot?.z + r1(.5) || 0, vx: r1(.6), vy: .2, vz: r1(.6), life: .6, size: .28, soft: true }), { reverse: true }); s.add(puff);
  const block = await prop(s.env, 'block/bricks', { lit: [1, 0] }), steve = await player(s.env, { left: 'diamond_pickaxe', armour: { feet: 'diamond' }, lit: [1, 0], yaw: .12, pose: { head: { r: [-.05, -.18, 0] }, rArm: { r: [-1.2, .55, 0], bend: -.3 }, lArm: { r: [.12, 0, -.14], bend: -.35 }, rLeg: { r: [-.14, .15, .08], bend: .1 }, lLeg: { r: [.1, -.15, -.08] } } }); steve.hold(block, DISPLAY.block); s.add(steve);
  const mate = await player(s.env, { skin: 'makena', at: [4.5, 5, -13.5], yaw: -1.2, right: 'brick', rightAs: 'flat', armour: { head: 'gold' }, lit: [1, 0] }), hen = await animal(s.env, 'chicken', { at: [1.35, 0, -3.4], yaw: -.6 }); s.add(mate, hen);
  const each = .11, N = parts.length, hold = 7, all = N * each + hold + 2.5, start = N * each * .62;
  s.ticks.push((dt, t0) => {
    const t = (t0 + start) % all, going = t > N * each + hold ? (t - N * each - hold) / 2.5 : 0;
    parts.forEach((g, i) => { const k = Math.min(1, Math.max(0, (t - i * each) / .45)), e = 1 - (1 - k) ** 3, off = Math.min(1, Math.max(0, going * 1.6 - (1 - i / N) * .6)); g.visible = k > 0 && off < 1; g.position.copy(g.home); g.position.y += (1 - e) * 3.2 + off * off * 7; g.scale.setScalar((.35 + .65 * e) * (1 - off)); });
    const now = Math.floor((t - .4) / each); s.spot = parts[now]?.home; puff.visible = now >= 0 && now < N; frame.material.opacity = t < N * each ? .55 + Math.sin(t0 * 4) * .25 : 0;
    breathe(steve, t0); breathe(mate, t0); mate.parts.rArm.rotation.x = -1 + Math.sin(t0 * 5) * .5; hen.idle(t0 * 1.5);
  });
  return Object.assign(s, { steve, cam: { at: [0, 2.6, 6.6], look: [0, 1.8, 0], fov: 52 }, shots: [{ at: [8.5, 6.5, -4.5], look: [-.5, 2.2, -14], fov: 55, text: 'An empty, flat world and a first building' }, { at: [-5.6, 1.7, 2.4], look: [.6, 1.6, -9], fov: 60, text: 'Start with the blocks you want' }] });
}
const SCENES = { civ, cup, pack, wide, own };
/* ================= Step 1: the five columns =================
   Works with setup.js: choosing a column ticks its hidden preset radio, and setup.js fills in the rest of the setup.
   The scenes load the first time step 1 is shown, and are only drawn while it is on screen. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const ABOUT = {
  civ: 'Players split into nations, claim land and build towns. Then they decide for themselves whether to trade, team up or go to war. Everyone shares one map from start to finish.',
  cup: 'Everyone starts with nothing and grabs what they can find. Play it in rounds, alone or in teams, while the rest watch. The last one standing wins.',
  pack: 'A week in one modpack, with everyone starting on the same day. Build machines with a mod like Create, learn magic with a mod like Botania, and visit each other’s bases.',
  wide: 'Plain survival with a lot of people. Everyone picks a direction, settles down and meets the neighbours. The map is big enough that nobody has to build on top of each other.',
  own: 'Nothing is decided for you. Start from a plain server and choose the software, the size, the world and the extras one by one.',
};
/* the titles and the settings come from setup.js, so the columns always match what gets filled in */
const order = Object.keys(ABOUT), stages = {}, still = matchMedia('(prefers-reduced-motion: reduce)');
const days = n => `${n} ${n === 1 ? 'day' : 'days'}`;
const KINDS = Object.fromEntries(order.map(k => { const [title, line, s] = presets[k]; return [k, { title, line, short: `${s.software}, ${s.players} players, ${days(s.days)}`, about: ABOUT[k],
  facts: [['Software', `${s.software}, ${s.version}`], ['Players', `Up to ${s.players}`], ['Length', `${days(s.days)}${s.before ? `, and ${s.before} to set up` : ''}`], ['World', `${s.border.toLocaleString('en-GB')} blocks wide`], ['Extras', s.extras.length ? s.extras.map(x => extras[x][0]).join(', ') : 'None yet']] }]; }));
const step = $('#event'), pit = $('.ev-stage'), list = $('.ev-cols'), form = $('#f');
list.innerHTML = order.map(k => `<button type="button" class="ev-col" data-k="${k}" aria-haspopup="dialog"><span class="ev-label"><b>${KINDS[k].title}</b><span>${KINDS[k].line}</span><small>${KINDS[k].short}</small></span><i class="ev-load" aria-hidden="true"></i></button>`).join('');
const cols = Object.fromEntries($$('.ev-col').map(c => [c.dataset.k, c]));

/* which column is chosen lives in the form, so it is saved and restored with everything else */
const picked = () => form.elements.preset.value;
function mark() { const k = picked(); for (const o of order) cols[o].classList.toggle('chosen', o === k); }
addEventListener('hashchange', () => { mark(); if (step.hidden) hide(true); }); mark();

/* ---- one canvas behind the columns, drawn column by column ---- */
const canvas = $('.ev-canvas'); let gl = null, ratio = Math.min(devicePixelRatio || 1, 1.5), size = [0, 0];
try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.autoClear = false; gl.setClearColor(0x0b1f15, 1); } catch { list.classList.add('flat'); }
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }, aim = new V3();
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; });
function view(st, k, w, h, t) { // tall columns show the whole scene; short, wide ones move in on Steve
  const eye = st.eye, c = st.cam, a = w / h, near = Math.min(1, Math.max(0, (a - .8) / 1.2)), hot = st.hot = (st.hot || 0) + ((cols[k].matches(':hover, :focus-visible, .open') ? 1 : 0) - (st.hot || 0)) * .08;
  eye.aspect = a; const slim = Math.min(1.5, Math.max(1, .38 / a)); // step back when a column is very slim
  eye.fov = Math.atan(Math.tan(rad(c.fov * (1 - near * .42) * (1 - hot * .035)) / 2) * slim) * 360 / PI; eye.position.set(c.at[0] + mouse.sx * .22 + Math.sin(t * .22) * .06, c.at[1] - near * .55 + mouse.sy * .1, c.at[2] - near * .6 - hot * .25);
  const low = near ? 0 : Math.min(1, Math.max(0, (820 - h) / 200)); // a short window needs more room under his feet for the words
  aim.set(c.look[0] + mouse.sx * .1 - near * 1.5, c.look[1] - near * .55 - low * .5, c.look[2]); eye.lookAt(aim); eye.updateProjectionMatrix();
}
let last = 0, clock = 0, slow = 0, reel = null, loading = null;
function draw(now) {
  requestAnimationFrame(draw); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (step.hidden) return; loading ??= load(); // nothing to draw on the other steps
  if (canvas.parentNode !== pit) { pit.prepend(canvas); size = [0, 0]; } // step 2 borrows the same canvas
  if (!still.matches) clock += dt; const t = clock + 3, box = pit.getBoundingClientRect(), W = Math.round(box.width), H = Math.round(box.height), areas = [];
  if (!W || !H) return;
  if (size[0] !== W || size[1] !== H || size[2] !== ratio) { gl.setPixelRatio(ratio); gl.setSize(W, H, false); size = [W, H, ratio]; reel?.dispose(); reel = null; }
  mouse.sx += (mouse.x - mouse.sx) * .05; mouse.sy += (mouse.y - mouse.sy) * .05; playFrames(t); TIME.value = t;
  for (const k of order) {
    const st = stages[k], r = cols[k].getBoundingClientRect(); if (!st || r.bottom < 0 || r.top > innerHeight || r.width < 2) continue;
    st.tick(still.matches ? 0 : dt, t); view(st, k, r.width, r.height, t);
    areas.push({ st, cam: st.eye, x: Math.round((r.left - box.left) * ratio), y: Math.round((box.bottom - r.bottom) * ratio), w: Math.round(r.width * ratio), h: Math.round(r.height * ratio) });
  }
  if (FX.value) { reel ??= new Film(canvas.width, canvas.height); reel.draw(areas); } else {
    gl.setScissorTest(false); gl.clear(); gl.setScissorTest(true);
    for (const a of areas) { const b = [a.x, a.y, a.w, a.h].map(v => v / ratio); gl.setViewport(...b); gl.setScissor(...b); pointScale.value = a.h / 2; gl.render(a.st.scene, a.cam); }
    gl.setScissorTest(false);
  }
  slow = document.hidden || dt < .022 ? Math.max(0, slow - 1) : slow + 1; if (slow > 90) { slow = 0; if (ratio > .75) ratio = Math.max(.75, ratio - .25); else FX.value = 0; } // a slow computer first gets fewer pixels, then the plain look
}
addEventListener('keydown', e => { if (!step.hidden && e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) FX.value = FX.value ? 0 : 1; });
/* a picture from inside a scene, taken by another camera */
const shots = new Map(), shot = key => { const id = key + FX.value; if (!shots.has(id)) shots.set(id, snap(key)); return shots.get(id); };
async function snap(key) {
  const [k, n] = key.split(':'), st = stages[k], s = st.shots[n], w = 768, h = 432, rt = new THREE.WebGLRenderTarget(w, h, { samples: FX.value ? 0 : 4 }), cam = new THREE.PerspectiveCamera(s.fov, w / h, .1, 400), px = new Uint8Array(w * h * 4);
  cam.layers.enable(1); cam.position.set(...s.at); cam.lookAt(...s.look); cam.updateMatrixWorld(); st.steve.root.visible = false; pointScale.value = h / 2;
  if (FX.value) { const f = new Film(w, h), hot = st.hot; st.hot = 1; f.draw([{ st, cam, x: 0, y: 0, w, h }], rt); st.hot = hot; f.dispose(); } else { gl.setRenderTarget(rt); gl.clear(); gl.render(st.scene, cam); }
  gl.readRenderTargetPixels(rt, 0, 0, w, h, px); gl.setRenderTarget(null); st.steve.root.visible = true; rt.dispose();
  const c = document.createElement('canvas'), x = c.getContext('2d'), d = new ImageData(w, h); c.width = w; c.height = h; for (let y = 0; y < h; y++) d.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; x.putImageData(d, 0, 0); return c.toDataURL('image/png');
}

/* ---- the white panel: about the event, two pictures, the name and Choose ---- */
const info = $('#ev-info'), name = $('#event .name'); let open = null;
function show(k) {
  if (open) cols[open].classList.remove('open'); open = k; const p = KINDS[k], st = stages[k]; cols[k].classList.add('open'); list.classList.add('reading');
  info.classList.toggle('left', order.indexOf(k) > 2);
  info.innerHTML = `<button type="button" class="ev-x" aria-label="Close">×</button><h2 id="ev-it" tabindex="-1">${p.title}</h2><p class="ev-line">${p.line}</p><p>${p.about}</p><div class="ev-shots">${st ? st.shots.map(s => `<figure><img alt="${s.text}"><figcaption>${s.text}</figcaption></figure>`).join('') : ''}</div><h3>What we fill in for you</h3><dl>${p.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div class="ev-end"></div>`;
  const use = Object.assign(document.createElement('button'), { type: 'button', className: 'ev-use', textContent: picked() === k ? `${p.title} is chosen` : `Choose ${p.title}` });
  info.querySelector('.ev-end').append(name, use); name.hidden = false;
  info.hidden = false; info.scrollTop = 0; requestAnimationFrame(() => info.classList.add('in')); info.querySelectorAll('img').forEach(async (img, i) => { img.src = await shot(`${k}:${i}`); }); $('#ev-it').focus({ preventScroll: true });
  info.querySelector('.ev-x').onclick = () => hide();
  use.onclick = () => { const r = $(`#presets input[value=${k}]`); r.checked = true; r.dispatchEvent(new Event('input', { bubbles: true })); mark(); hide(); };
}
function hide(quiet) { if (!open) return; const k = open; open = null; info.classList.remove('in'); cols[k].classList.remove('open'); list.classList.remove('reading'); if (!quiet) cols[k].focus({ preventScroll: true }); setTimeout(() => { if (!open) info.hidden = true; }, still.matches || quiet ? 0 : 260); }
for (const k of order) cols[k].onclick = () => open === k ? hide() : show(k);
info.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === name.querySelector('input')) { e.preventDefault(); info.querySelector('.ev-use').click(); } });
addEventListener('keydown', e => { if (step.hidden) return; if (e.key === 'Escape') hide(); const i = order.indexOf(document.activeElement?.dataset?.k); if (i >= 0 && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) { e.preventDefault(); cols[order[(i + (/Right|Down/.test(e.key) ? 1 : 4)) % 5]].focus(); } });

function load() {
  return Promise.all(order.map(async k => { try { const s = await SCENES[k](); s.tick(0, 3); s.env.shadowMap.value = noShadow(); s.eye = new THREE.PerspectiveCamera(48, 1, .1, 400); s.eye.layers.enable(1);
    s.scene.traverse(o => { if (o.material && (o.material.transparent || !o.material.depthWrite)) o.layers.set(1); }); // see-through things cast no shadow
    gl.compile(s.scene, s.eye); stages[k] = s; cols[k].classList.add('live'); } catch (e) { console.error(k, e); cols[k].classList.add('failed'); cols[k].querySelector('.ev-load').textContent = 'The scene needs an internet connection'; } }));
}
if (gl) requestAnimationFrame(draw);
/* ================= The software courtyard =================
   Seven pedestals in an arc, each holding a game block that stands for one server software. */
const SW = [ // key, the block on top, how to draw it
  ['Paper', 'item/paper', 'item'],
  ['Folia', { url: 'PaperMC/website@main/src/assets/brand/folia.svg', size: 24 }, 'logo'],
  ['Fabric', { url: 'FabricMC/fabricmc.net@main/assets/logo.png' }, 'logo'],
  ['Forge', 'block/anvil', 'block'],
  ['NeoForge', { url: 'neoforged/NeoForge@26.4.x/src/main/resources/assets/neoforge/textures/gui/sprites/icon/neo_logo.png' }, 'logo'],
  ['Vanilla', 'block/grass_block', 'grass'],
  ['Other', 'block/command_block', 'block'],
];
/* a software's own logo, from its own repository, pressed into a pixel icon like the game's items */
const logo = memo(o => counted((async () => {
  const img = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('missing logo ' + o.url)); i.src = 'https://cdn.jsdelivr.net/gh/' + o.url; });
  let w = img.naturalWidth || 256, h = img.naturalHeight || 256, src = img, sx = 0, sw = w;
  if (o.size) { // a drawing: draw it big, keep only the first shape if asked (the anvil, not the word), then make it small
    const k = 512 / Math.max(w, h), big = document.createElement('canvas'); big.width = Math.round(w * k); big.height = Math.round(h * k); const x = big.getContext('2d'); x.drawImage(img, 0, 0, big.width, big.height);
    if (o.first) { const a = x.getImageData(0, 0, big.width, big.height).data, col = c => { for (let y = 0; y < big.height; y++) if (a[(y * big.width + c) * 4 + 3] > 20) return true; return false; }; let c = 0; while (c < big.width && !col(c)) c++; sx = c; while (c < big.width && col(c)) c++; sw = c - sx; }
    else sw = big.width;
    src = big; h = big.height; const s = o.size / Math.max(sw, h); w = Math.max(1, Math.round(sw * s)); h = Math.max(1, Math.round(h * s));
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = !!o.size;
  x.drawImage(src, sx, 0, o.size ? sw : w, o.size ? src.height : h, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h); for (let i = 3; i < px.data.length; i += 4) px.data[i] = px.data[i] > 110 ? 255 : 0; x.putImageData(px, 0, 0); // hard pixel edges, as in the game
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return { id: 'logo/' + o.url, t, img: c, w, h, d: px.data, anim: { n: 1, time: 1, order: [], uniform: { value: new THREE.Vector2(0, 1) } } };
})()));
async function logoItem(env, o, lit) {
  const t = await logo(o), { w, h, d } = t, n = Math.max(w, h), b = new Bag(), on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 25, z = Math.max(.5 / n, .025), W = four(WHITE), L = four([1, 0]);
  const P = (x, y, s) => [(x - w / 2) / n, (h / 2 - y) / n, s], U = (x, y) => [x / w, y / h];
  b.quad([P(0, 0, z), P(0, h, z), P(w, h, z), P(w, 0, z)], [U(0, 0), U(0, h), U(w, h), U(w, 0)], W, L, [0, 0, 1]); b.quad([P(w, 0, -z), P(w, h, -z), P(0, h, -z), P(0, 0, -z)], [U(w, 0), U(w, h), U(0, h), U(0, 0)], W, L, [0, 0, -1]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) {
    const uv = four(U(x + .5, y + .5));
    if (!on(x - 1, y)) b.quad([P(x, y, -z), P(x, y + 1, -z), P(x, y + 1, z), P(x, y, z)], uv, W, L, [-1, 0, 0]);
    if (!on(x + 1, y)) b.quad([P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, -z), P(x + 1, y, -z)], uv, W, L, [1, 0, 0]);
    if (!on(x, y - 1)) b.quad([P(x, y, -z), P(x, y, z), P(x + 1, y, z), P(x + 1, y, -z)], uv, W, L, [0, 1, 0]);
    if (!on(x, y + 1)) b.quad([P(x, y + 1, z), P(x, y + 1, -z), P(x + 1, y + 1, -z), P(x + 1, y + 1, z)], uv, W, L, [0, -1, 0]);
  }
  const g = new THREE.Group(); g.add(new THREE.Mesh(b.geometry(), material(env, t, { entity: true, lit, clear: true }))); return g;
}
async function court() {
  const s = await stage({ fog: 0xF3CFA0, high: 0x6F9CE6, fogAt: [26, 85], sky: [1, 1, .97], clouds: { y: 30, seed: 40 }, sun: [-.75, .42, .35], sunCol: [3.3, 2.3, 1.3], air: [.5, .58, .82], haze: .0035, box: 17 }), w = new World(s.env, { grass: 0x79C05A, leaf: 0x59AE30 });
  /* the yard: worn stone in the middle, grass around it */
  for (let x = -16; x <= 16; x++) for (let z = -22; z <= 7; z++) {
    const yard = Math.abs(x) <= 10 && z >= -12 && z <= 3;
    w.set(x, -1, z, yard ? pick(['stone_bricks', 'stone_bricks', 'stone_bricks', 'mossy_stone_bricks', 'cracked_stone_bricks', 'polished_andesite'], x, z) : 'grass_block');
    if (!yard) w.set(x, -2, z, 'dirt');
  }
  for (let x = -2; x <= 1; x++) for (let z = -4; z <= 3; z++) w.set(x, -1, z, (x + z) % 2 ? 'polished_andesite' : 'chiseled_stone_bricks');
  /* the wall behind, with its battlements, lanterns and a gate in the middle */
  for (let x = -11; x <= 11; x++) {
    const gate = Math.abs(x + .5) < 2;
    for (let y = 0; y < 5; y++) if (!(gate && y < 3)) w.set(x, y, -13, pick(['stone_bricks', 'stone_bricks', 'mossy_stone_bricks', 'cracked_stone_bricks'], x, y));
    if (x % 2 === 0) w.set(x, 5, -13, 'stone_bricks');
    if (x % 4 === 2 && !gate) w.set(x, 3, -12, 'lantern');
  }
  for (const x of [-11, 11]) for (let z = -12; z <= -8; z++) for (let y = 0; y < 4; y++) w.set(x, y, z, pick(['stone_bricks', 'mossy_stone_bricks'], x, y, z));
  for (const [x, z, k, h] of [[-8, -17, 'oak', 6], [-2, -19, 'birch', 7], [5, -17, 'oak', 6], [10, -19, 'oak', 7], [-13, -16, 'birch', 6], [14, -6, 'oak', 5], [-14, -4, 'oak', 5]]) tree(w, x, 0, z, k, h);
  plants(w, ['short_grass', 'short_grass', 'short_grass', 'poppy', 'dandelion', 'oxeye_daisy', 'cornflower'], 170, (a, b) => { const x = Math.round(a * 32 - 16), z = Math.round(b * 29 - 22); return Math.abs(x) <= 10 && z >= -12 && z <= 3 ? [0, 99, 0] : [x, 0, z]; });
  /* the pedestals: closer at the ends, so they make an arc */
  const at = SW.map((_, i) => { const d = i - 3; return [d * 2, Math.round(-7.5 + d * d * .26)]; });
  at.forEach(([x, z], i) => { w.set(x, 0, z, 'chiseled_stone_bricks').set(x, 1, z, 'polished_andesite'); if (i < 6) w.set(x + 1, 0, Math.round((z + at[i + 1][1]) / 2) + 1, i % 2 ? 'lantern' : null); });
  w.set(-6, 0, 2, 'barrel').set(-6, 1, 2, 'lantern').set(6, 0, 2, 'crafting_table').set(7, 0, 1, 'chest');
  s.add(await w.mesh());
  for (const [x, z, yaw] of [[-4.5, -12.45, 0], [3.5, -12.45, 0]]) s.add(await banner(s.env, { at: [x + .5, 3.6, z], yaw, colour: 'green', marks: [], wall: true, lit: [1, .1] }));
  /* the seven things, each turning slowly on its pedestal */
  const picks = await Promise.all(SW.map(async ([k, id, how], i) => {
    const [x, z] = at[i], g = new THREE.Group(), lit = [1, .15];
    const m = how === 'logo' ? await logoItem(s.env, id, lit) : how === 'item' ? await item(s.env, id, { lit }) : await prop(s.env, id, { lit, tint: how === 'leaf' ? hex(0x59AE30) : how === 'grass' ? hex(0x79C05A) : undefined });
    m.scale.setScalar(how === 'logo' ? 1.55 : how === 'item' ? 1.35 : .8); g.rotation.y = i * .9 + .5; g.add(m); g.home = new V3(x + .5, 2.72, z + .5); g.position.copy(g.home); g.key = k; g.lift = 0; s.add(g); return g;
  }));
  /* sparkles around the chosen one */
  s.sel = picks[0];
  s.add(await particles(['generic_0', 'generic_1', 'generic_2'], 40, () => { const a = Math.random() * 6.3, p = s.sel.home; return { x: p.x + Math.cos(a) * .55, y: p.y - .55, z: p.z + Math.sin(a) * .55, vx: 0, vy: .45 + Math.random() * .4, vz: 0, life: 1.6 + Math.random(), size: .06 + Math.random() * .06, shrink: true, wob: .15, tint: [.45, 1, .65] }; }, { add: true }));
  const fire = (x, y, z) => particles(['flame'], 6, () => ({ x: x + r1(.08), y, z: z + r1(.08), vx: 0, vy: .12, vz: 0, life: .6 + Math.random() * .4, size: .07, shrink: true }), { add: true });
  /* Steve at the side with a book, looking at whatever is pointed at */
  const steve = await player(s.env, { right: 'writable_book', armour: { feet: 'leather' }, lit: [1, 0], yaw: .75, pose: { head: { r: [.12, 0, 0] }, rArm: { r: [-.55, 0, .1], bend: -1.2 }, lArm: { r: [.1, 0, -.08] } } });
  steve.root.position.set(-8.6, 0, -1.2); s.add(steve);
  let look = 0;
  s.ticks.push((dt, t) => {
    breathe(steve, t);
    const aim = s.hover || s.sel, dx = aim.home.x - steve.root.position.x, dz = aim.home.z - steve.root.position.z, want = Math.max(-1.1, Math.min(1.1, Math.atan2(dx, dz) - steve.root.rotation.y));
    look += (want - look) * Math.min(1, dt * 5); steve.parts.head.rotation.y = look; steve.parts.head.rotation.x = .12 + Math.sin(t * .6) * .04;
    picks.forEach((g, i) => {
      const up = g === s.hover ? 1 : g === s.sel ? .55 : 0; g.lift += (up - g.lift) * Math.min(1, dt * 6);
      g.rotation.y += dt * (.5 + g.lift * 1.6); g.position.y = g.home.y + Math.sin(t * 1.8 + i * .9) * .07 + g.lift * .38; g.scale.setScalar(1 + g.lift * .12);
    });
  });
  return Object.assign(s, { steve, picks, at, cam: { at: [0, 3.25, 5.9], look: [0, 2, -6.5], fov: 48 }, shots: [] });
}
/* ================= Step 2: the software on seven pedestals =================
   Works with setup.js like step 1: choosing a pedestal ticks the hidden software radio, and setup.js keeps the version list, the note and the saving.
   Borrows step 1's canvas and renderer, so the page has one WebGL context. The scene loads the first time step 2 is shown. */
{
  const WHAT = { Paper: 'paper', Folia: 'the Folia leaf', Fabric: 'the Fabric logo', Forge: 'an anvil', NeoForge: 'the NeoForge fox', Vanilla: 'a grass block', Other: 'a command block' };
  const order = SW.map(x => x[0]), title = k => software[k].title || k, step = $('#software'), pit = $('.sw-stage'), tags = $('.sw-tags'), about = $('.sw-about');
  let st = null, loading = null;
  $('.sw-panel').append(...$('#kinds .under').children); // the version, the name for Something else and the note
  tags.innerHTML = order.map(k => `<button type="button" role="radio" class="sw-tag" data-k="${k}" aria-checked="false"><span>${title(k)}</span></button>`).join('');
  const tag = Object.fromEntries($$('.sw-tag').map(b => [b.dataset.k, b])), pickOf = k => st?.picks[order.indexOf(k)];
  const picked = () => form.elements.software.value || 'Paper';
  function choose(k) { const r = $(`#kinds input[value=${k}]`); r.checked = true; r.dispatchEvent(new Event('input', { bubbles: true })); mark(); }
  function mark() {
    const k = picked(), s = software[k];
    for (const o of order) { tag[o].classList.toggle('on', o === k); tag[o].setAttribute('aria-checked', o === k); tag[o].tabIndex = o === k ? 0 : -1; }
    if (st) st.sel = pickOf(k);
    if (about.dataset.k === k) return; about.dataset.k = k;
    about.innerHTML = `<p class="sw-kicker">On the pedestal: ${WHAT[k]}</p><h2>${title(k)}</h2><p class="sw-line">${s.text}</p><dl><div><dt>Runs</dt><dd>${s.runs}</dd></div><div><dt>Players</dt><dd>${s.join}</dd></div></dl>`;
  }
  for (const k of order) {
    const b = tag[k];
    b.onpointerenter = b.onfocus = () => { if (st) st.hover = pickOf(k); };
    b.onpointerleave = b.onblur = () => { if (st && st.hover === pickOf(k)) st.hover = null; };
    b.onclick = () => choose(k);
    b.onkeydown = e => { const i = order.indexOf(k), d = /Right|Down/.test(e.key) ? 1 : /Left|Up/.test(e.key) ? -1 : 0; if (d) { e.preventDefault(); const n = order[(i + d + 7) % 7]; tag[n].focus(); choose(n); } };
  }
  form.addEventListener('input', mark); addEventListener('hashchange', mark); mark();

  /* the scene, on the borrowed canvas */
  const aim = new V3(), P = new V3();
  function view(w, h) { // a narrow picture steps back so all seven fit
    const eye = st.eye, c = st.cam, a = w / h, back = Math.max(0, 1.75 - a) * 8;
    eye.aspect = a; eye.fov = c.fov; eye.position.set(c.at[0] + mouse.sx * .35, c.at[1] + back * .38 + mouse.sy * .15, c.at[2] + back);
    aim.set(c.look[0] + mouse.sx * .12, c.look[1] - back * .05, c.look[2]); eye.lookAt(aim); eye.updateProjectionMatrix(); eye.updateMatrixWorld();
  }
  const screen = (x, y, z, w, h) => { P.set(x, y, z).project(st.eye); return [(P.x + 1) / 2 * w, (1 - P.y) / 2 * h]; };
  function place(w, h) { // each button covers its pedestal and the thing above it
    order.forEach((k, i) => {
      const [x, z] = st.at[i], [l] = screen(x - .25, 1, z + .5, w, h), [r] = screen(x + 1.25, 1, z + .5, w, h), [, top] = screen(x + .5, 3.5, z + .5, w, h), [, bot] = screen(x + .5, 0, z + 1, w, h), b = tag[k].style;
      b.left = l + 'px'; b.width = (r - l) + 'px'; b.top = top + 'px'; b.height = (bot - top) + 'px';
      const s = tag[k].firstChild, c = (l + r) / 2, half = s.offsetWidth / 2 + 8; s.style.setProperty('--dx', (Math.min(w - half, Math.max(half, c)) - c) + 'px'); // keep the name inside the picture
    });
  }
  let last = 0, clock = 0, slow = 0, reel = null, size = [0, 0];
  function draw(now) {
    requestAnimationFrame(draw); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (step.hidden) return; loading ??= load(); if (!st) return;
    if (canvas.parentNode !== pit) { pit.prepend(canvas); size = [0, 0]; }
    if (!still.matches) clock += dt; const t = clock + 3, box = pit.getBoundingClientRect(), W = Math.round(box.width), H = Math.round(box.height); if (!W || !H) return;
    if (size[0] !== W || size[1] !== H || size[2] !== ratio) { gl.setPixelRatio(ratio); gl.setSize(W, H, false); size = [W, H, ratio]; reel?.dispose(); reel = null; }
    mouse.sx += (mouse.x - mouse.sx) * .05; mouse.sy += (mouse.y - mouse.sy) * .05; playFrames(t); TIME.value = t;
    st.tick(still.matches ? 0 : dt, t); view(W, H); place(W, H);
    const area = { st, cam: st.eye, x: 0, y: 0, w: Math.round(W * ratio), h: Math.round(H * ratio) };
    if (FX.value) { reel ??= new Film(canvas.width, canvas.height); reel.draw([area]); } else { gl.setRenderTarget(null); gl.setScissorTest(false); gl.setViewport(0, 0, W, H); gl.clear(); pointScale.value = area.h / 2; gl.render(st.scene, st.eye); }
    slow = document.hidden || dt < .022 ? Math.max(0, slow - 1) : slow + 1; if (slow > 90) { slow = 0; if (ratio > .75) ratio = Math.max(.75, ratio - .25); else FX.value = 0; }
  }
  addEventListener('keydown', e => { if (!step.hidden && e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) FX.value = FX.value ? 0 : 1; });
  function load() {
    return court().then(s => { s.tick(0, 3); s.env.shadowMap.value = noShadow(); s.eye = new THREE.PerspectiveCamera(46, 1, .1, 400); s.eye.layers.enable(1);
      s.scene.traverse(o => { if (o.material && (o.material.transparent || !o.material.depthWrite)) o.layers.set(1); }); // see-through things cast no shadow
      gl.compile(s.scene, s.eye); st = s; mark(); pit.classList.add('live'); })
      .catch(e => { console.error(e); pit.classList.add('failed'); $('.sw-wait').textContent = 'The scene needs an internet connection. You can still choose below.'; });
  }
  if (gl) requestAnimationFrame(draw); else pit.classList.add('flat');
}
