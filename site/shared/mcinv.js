// Minecraft-style inventory screens, drawn the way the game draws them: the same 176-pixel-wide
// panels, slot positions, labels, tooltips, stack counts, durability bars and enchantment glint.
// Item icons come from the "minecraft-textures" package on jsDelivr; nothing from the game's own
// files is used. Item data has the shape the CatRack Host Agent sends:
//   { slot, id, count, glint, tooltip: [[{text, color, bold, italic, ...}], ...], contents?, damage?, maxDamage? }
// Usage: McInv.mount(hostElement, playerData, 'inventory' | 'ender', { version: '1.21.1' })  ->  { dispose(), setView() }
(() => {
  const ICON_VERSIONS = ['26.3', '26.2', '1.21.11'];
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const pretty = id => String(id).replace(/^[a-z0-9_.-]+:/, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const linesOf = it => (Array.isArray(it.tooltip) ? it.tooltip : null);
  const label = it => { const l = (linesOf(it) || [])[0]; return (Array.isArray(l) ? l.filter(s => !s.obfuscated).map(s => s.text).join('') : '').trim() || pretty(it.id); };
  const bySlot = items => new Map((items || []).map(i => [i.slot, i]));

  /* ---------- icons ---------- */
  let icons = null, iconsLoading = null;
  function loadIcons() {
    if (iconsLoading) return iconsLoading;
    if (document.fonts) { document.fonts.load('16px Minecraft').catch(() => {}); document.fonts.load('bold 16px Minecraft').catch(() => {}); }
    iconsLoading = (async () => {
      for (const v of ICON_VERSIONS) {
        try { const r = await fetch(`https://cdn.jsdelivr.net/npm/minecraft-textures@26/dist/textures/json/${v}.id.json`); if (r.ok) { const d = await r.json(); icons = d.items || d; return icons; } } catch { /* try the next one */ }
      }
      icons = {}; return icons;
    })();
    return iconsLoading;
  }

  /* ---------- blocks in 3D ----------
     The game draws block items as small cubes: the top and two sides, seen from above at the same
     angle, with the top brightest. We read the block's model to know which texture goes where, and
     build the cube in CSS 3D, so its edges stay smooth at any size while the textures stay pixel-sharp.
     Blocks that are not plain cubes keep their flat picture, as in the game. */
  // Textures and models come from the server's own Minecraft version when we know it, so a 1.8.9
  // server shows 1.8.9's items. Unknown or missing versions use the newest we have.
  const LATEST = '26.3';
  const base = v => `https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@${v}/assets/minecraft/`;
  const versionOk = new Map();
  function pickVersion(raw) {
    const m = String(raw || '').match(/\b(1\.\d+(?:\.\d+)?|2\d\.\d+(?:\.\d+)?)\b/), v = m ? m[1] : LATEST;
    if (!versionOk.has(v)) versionOk.set(v, fetch(`${base(v)}models/item/stick.json`).then(r => (r.ok ? v : LATEST)).catch(() => LATEST));
    return versionOk.get(v);
  }
  const models = new Map(), looks = new Map();
  const getJson = url => { if (!models.has(url)) models.set(url, fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null)); return models.get(url); };
  const bare = ref => String(ref || '').replace(/^minecraft:/, '');
  // How an item looks in a slot: { cube: {up, north, east} } or { flat: url }, or null to keep the icon
  async function look(id, version) {
    const name = bare(id), key = version + ':' + name;
    if (!/^[a-z0-9_]+$/.test(name)) return null;
    if (looks.has(key)) return looks.get(key);
    const p = (async () => {
      const B = base(version);
      // newer versions describe items in items/<name>.json, older ones only in models/item/<name>.json
      const def = await getJson(`${B}items/${name}.json`);
      let model = def && def.model && def.model.type === 'minecraft:model' ? bare(def.model.model) : 'item/' + name;
      let tex = {}, m = await getJson(`${B}models/${model}.json`), hops = 0, kind = null;
      if (!def && !m) return null; // this version has no such item: keep the newest picture
      if (/shulker_box$/.test(name)) { const u = `${B}textures/block/${name}.png`; return { cube: { up: u, north: u, east: u } }; }
      while (m && hops++ < 10) {
        tex = { ...(m.textures || {}), ...tex };
        const parent = bare(m.parent);
        if (m.elements && !parent.startsWith('item/')) break; // a shape of its own
        if (parent === 'block/cube') { kind = 'cube'; break; }
        if (/^(item\/generated|item\/handheld\w*|builtin\/generated)$/.test(parent)) { kind = 'flat'; break; }
        if (!parent || parent === 'block/block' || parent === 'block/leaves' || parent.startsWith('builtin/')) break;
        m = await getJson(`${B}models/${parent}.json`);
      }
      // grass and leaves are grey in the files and coloured by the game: colour them here the same way
      const FOLIAGE = { birch_leaves: '#80a755', spruce_leaves: '#619961' };
      if (/^grass_block$/.test(name)) {
        const T = n => `${B}textures/block/${n}.png`, top = await tint(T('grass_block_top'), '#91bd59'), side = await tint(T('grass_block_side_overlay'), '#91bd59', T('grass_block_side'));
        return top && side ? { cube: { up: top, north: side, east: side } } : null;
      }
      const res = k => { let v = tex[k], n = 0; while (typeof v === 'string' && v.startsWith('#') && n++ < 8) v = tex[v.slice(1)]; if (v && typeof v === 'object') v = v.sprite; return v ? `${B}textures/${bare(v)}.png` : null; };
      if (kind === 'flat' && res('layer0') && !tex.layer1) return { flat: res('layer0') };
      if (kind === 'cube') { const c = { up: res('up'), north: res('north'), east: res('east') }; if (c.up && c.north && c.east) return { cube: c }; }
      if (/_leaves$/.test(name) && !/cherry|azalea|pale/.test(name)) { const u = await tint(`${B}textures/block/${name}.png`, FOLIAGE[name] || '#48b518'); if (u) return { cube: { up: u, north: u, east: u } }; }
      return null;
    })();
    looks.set(key, p); return p;
  }
  // multiplies a grey texture by a colour, keeping its see-through pixels; optionally over a base texture
  const tints = new Map();
  function tint(url, color, under) {
    const key = url + color + (under || '');
    if (!tints.has(key)) tints.set(key, (async () => {
      const load = u => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = u; });
      try {
        const img = await load(url), base = under ? await load(under) : null, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d'), o = document.createElement('canvas'); o.width = img.width; o.height = img.height; const ox = o.getContext('2d');
        ox.drawImage(img, 0, 0); ox.globalCompositeOperation = 'multiply'; ox.fillStyle = color; ox.fillRect(0, 0, o.width, o.height); ox.globalCompositeOperation = 'destination-in'; ox.drawImage(img, 0, 0);
        if (base) x.drawImage(base, 0, 0); x.drawImage(o, 0, 0);
        return c.toDataURL();
      } catch { return null; }
    })());
    return tints.get(key);
  }
  function cubeEl(f) {
    const c = mk('span', 'mc-cube');
    for (const [k, cls] of [['up', 'top'], ['north', 'left'], ['east', 'right']]) { const s = mk('span', 'face ' + cls); s.style.backgroundImage = `url("${f[k]}")`; c.append(s); }
    return c;
  }

  /* ---------- pixel pictures ---------- */
  // The panel edge, pixel for pixel, as an SVG the size of the screen in GUI pixels.
  function panelImage(w, h) {
    const r = [], px = (x, y, ww, hh, c) => r.push(`<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${c}"/>`);
    px(1, 1, w - 2, h - 2, '#c6c6c6');
    px(2, 1, w - 5, 2, '#fff'); px(1, 2, 2, h - 5, '#fff'); px(3, 3, 1, 1, '#fff');
    px(3, h - 3, w - 5, 2, '#555'); px(w - 3, 3, 2, h - 5, '#555'); px(w - 4, h - 4, 1, 1, '#555');
    px(2, 0, w - 5, 1, '#000'); px(3, h - 1, w - 5, 1, '#000'); px(0, 2, 1, h - 5, '#000'); px(w - 1, 3, 1, h - 5, '#000');
    px(1, 1, 1, 1, '#000'); px(w - 3, 1, 1, 1, '#000'); px(w - 2, 2, 1, 1, '#000'); px(1, h - 3, 1, 1, '#000'); px(2, h - 2, 1, 1, '#000'); px(w - 2, h - 2, 1, 1, '#000');
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${r.join('')}</svg>`)}")`;
  }
  // Faint outlines for empty armour and off-hand slots, 16 x 16, drawn for Clave.
  const GHOST = {
    head: ['', '', '', '    ########', '   #........#', '  #..........#', '  #..........#', '  #..#....#..#', '  #..#....#..#', '  ####....####'],
    chest: ['', '', '  ###.....###', ' #..#.....#..#', ' #...#####...#', ' #...........#', '  ##.......##', '    #.....#', '    #.....#', '    #.....#', '    #.....#', '    #######'],
    legs: ['', '', '   #########', '   #.......#', '   #...#...#', '   #..# #..#', '   #..# #..#', '   #..# #..#', '   #..# #..#', '   #..# #..#', '   #### ####'],
    feet: ['', '', '', '', '', '   ##    ##', '   #.#  #.#', '   #.#  #.#', '  #..#  #..#', ' #...#  #...#', ' #####  #####'],
    shield: ['', '', '  ###########', '  #.........#', '  #.........#', '  #.........#', '  #.........#', '  #.........#', '   #.......#', '    #.....#', '     #...#', '      ###'],
  };
  function ghost(kind) {
    const g = mk('span', 'mc-ghost');
    (GHOST[kind] || []).forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') { const i = mk('i'); i.style.cssText = `left:calc(var(--u)*${x});top:calc(var(--u)*${y})`; g.append(i); } }));
    return g;
  }

  /* ---------- items and slots ---------- */
  const slotItem = new WeakMap();
  let currentVersion = null; // a promise of the version to draw, set by mount()
  function itemEl(it) {
    const box = mk('span', 'mc-item'), meta = icons && icons[it.id], tex = meta && meta.texture;
    if (tex) { const img = mk('img'); img.alt = ''; img.src = tex; img.draggable = false; box.append(img); }
    else box.append(mk('span', 'mc-noicon', pretty(it.id).slice(0, 3)));
    // then swap in the server version's own look: a 3D cube for blocks, its own picture for items
    (currentVersion || pickVersion()).then(v => look(it.id, v)).then(l => {
      if (!l) return; const old = box.firstChild; if (!old || !(old.tagName === 'IMG' || old.className === 'mc-noicon')) return;
      if (l.cube) old.replaceWith(cubeEl(l.cube));
      else { const img = mk('img'); img.alt = ''; img.draggable = false; img.onload = () => old.replaceWith(img); img.src = l.flat; if (it.glint) { const g = box.querySelector('.mc-glint'); if (g) { const mm = `url("${l.flat}")`; g.style.webkitMaskImage = mm; g.style.maskImage = mm; } } }
    });
    if (it.glint) {
      const g = mk('span', 'mc-glint');
      if (tex) { const m = `url("${String(tex).replace(/["\\\n]/g, encodeURIComponent)}")`; g.style.webkitMaskImage = m; g.style.maskImage = m; }
      box.append(g);
    }
    if (Number(it.maxDamage) > 0 && Number(it.damage) > 0) {
      const left = Math.max(0, 1 - it.damage / it.maxDamage), bar = mk('span', 'mc-dura'), fill = mk('i');
      fill.style.width = `calc(var(--u) * ${Math.round(13 * left)})`; fill.style.background = `hsl(${Math.round(left * 120)}, 100%, 50%)`;
      bar.append(fill); box.append(bar);
    }
    if (it.count > 1) box.append(mk('span', 'mc-count', it.count));
    return box;
  }
  const at = (x, y) => `left:calc(var(--u)*${x});top:calc(var(--u)*${y})`;
  // x and y are where the item is drawn, as in the game; the slot frame sits one pixel outside it
  function slot(x, y, it, ghostKind, big) {
    const s = mk('span', 'mc-slot' + (big ? ' big' : '') + (it ? ' filled' : ' empty'));
    s.style.cssText = at(x - (big ? 5 : 1), y - (big ? 5 : 1));
    if (it) {
      slotItem.set(s, it); s.append(itemEl(it)); s.tabIndex = 0;
      s.setAttribute('role', 'button'); s.setAttribute('aria-label', `${it.count > 1 ? it.count + ' ' : ''}${label(it)}${it.contents ? ', can be opened' : ''}`);
    } else { s.append(mk('span', 'mc-item')); if (ghostKind) s.append(ghost(ghostKind)); }
    return s;
  }
  const text = (x, y, t) => { const n = mk('span', 'mc-label', t); n.style.cssText = at(x, y); return n; };
  function screen(w, h, kids) {
    const s = mk('div', 'mc-screen'); s.style.width = `calc(var(--u) * ${w})`; s.style.height = `calc(var(--u) * ${h})`;
    s.style.backgroundImage = panelImage(w, h); s.append(...kids); return s;
  }
  // the player's own 36 slots, at the bottom of every screen
  function playerRows(inv, top, hotbarTop) {
    const m = bySlot(inv), out = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) out.push(slot(8 + c * 18, top + r * 18, m.get(9 + r * 9 + c)));
    for (let c = 0; c < 9; c++) out.push(slot(8 + c * 18, hotbarTop, m.get(c)));
    return out;
  }

  /* ---------- the screens ---------- */
  function inventoryScreen(d) {
    const m = bySlot(d.inventory), kids = [];
    [[103, 'head'], [102, 'chest'], [101, 'legs'], [100, 'feet']].forEach(([s, g], i) => kids.push(slot(8, 8 + i * 18, m.get(s), g)));
    const model = mk('span', 'mc-model'); model.style.cssText = `${at(25, 7)};width:calc(var(--u)*51);height:calc(var(--u)*72)`;
    const canvas = mk('canvas'); model.append(canvas); kids.push(model);
    kids.push(slot(77, 62, m.get(-106) || m.get(150), 'shield'));
    kids.push(text(97, 8, 'Crafting'));
    [[98, 18], [116, 18], [98, 36], [116, 36]].forEach(([x, y]) => kids.push(slot(x, y)));
    const arrow = mk('span', 'mc-arrow'); arrow.style.cssText = at(135, 29); kids.push(arrow);
    kids.push(slot(154, 28));
    kids.push(...playerRows(d.inventory, 84, 142));
    const s = screen(176, 166, kids); s.dataset.model = '1'; return s;
  }
  // A chest-like container (chest, barrel, ender chest, shulker box) with the player's inventory below.
  function chestScreen(title, rows, items, inv, loot) {
    const h = 114 + rows * 18, m = bySlot(items), kids = [text(8, 6, title)];
    for (let r = 0; r < rows; r++) for (let c = 0; c < 9; c++) kids.push(slot(8 + c * 18, 18 + r * 18, loot ? null : m.get(r * 9 + c)));
    kids.push(text(8, h - 94, 'Inventory'), ...playerRows(inv, h - 82, h - 24));
    return screen(176, h, kids);
  }
  function gridScreen(title, items, inv) { // dispenser, dropper, crafter
    const m = bySlot(items), kids = [text(88 - title.length * 3, 6, title)];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) kids.push(slot(62 + c * 18, 17 + r * 18, m.get(r * 3 + c)));
    kids.push(text(8, 72, 'Inventory'), ...playerRows(inv, 84, 142));
    return screen(176, 166, kids);
  }
  function hopperScreen(title, items, inv) {
    const m = bySlot(items), kids = [text(8, 6, title)];
    for (let i = 0; i < 5; i++) kids.push(slot(44 + i * 18, 20, m.get(i)));
    kids.push(text(8, 39, 'Inventory'), ...playerRows(inv, 51, 109));
    return screen(176, 133, kids);
  }
  function containerScreen(it, inv) {
    const c = it.contents, title = label(it), id = String(it.id), size = Number(c.size) || 27;
    if (/dispenser|dropper|crafter/.test(id) || size === 9) return gridScreen(title, c.items, inv);
    if (/hopper/.test(id) || size === 5) return hopperScreen(title, c.items, inv);
    const s = chestScreen(title, Math.max(1, Math.min(6, Math.ceil(size / 9))), c.items, inv, c.lootTable);
    if (c.lootTable) s.append(text(8, 30, 'Not opened yet: its loot is decided\nwhen someone opens it.'));
    return s;
  }

  /* ---------- tooltip ---------- */
  const tip = mk('div', 'mc-tip'); tip.hidden = true; tip.setAttribute('aria-hidden', 'true');
  let tipFor = null, pinned = null;
  const shadow = hex => { const v = parseInt(hex.slice(1), 16); return `rgb(${(v >> 16 & 255) >> 2},${(v >> 8 & 255) >> 2},${(v & 255) >> 2})`; };
  let obf = new Set(), obfTimer = null;
  const OBF = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  function lineEl(segs) {
    const line = mk('span', 'mc-line');
    for (const seg of Array.isArray(segs) ? segs : []) {
      const span = mk('span'), color = /^#[0-9a-f]{6}$/i.test(seg.color) ? seg.color : '#FFFFFF';
      span.style.color = color; span.style.textShadow = `var(--u) var(--u) 0 ${shadow(color)}`;
      if (seg.bold) span.style.fontWeight = '700';
      if (seg.italic) span.className = 'mc-i';
      const deco = [seg.underlined && 'underline', seg.strikethrough && 'line-through'].filter(Boolean); if (deco.length) span.style.textDecoration = deco.join(' ');
      const t = String(seg.text ?? '');
      span.textContent = t; // text only ever goes in as text: names and lore come from players
      if (seg.obfuscated) { span.dataset.text = t; obf.add(span); if (!obfTimer && !matchMedia('(prefers-reduced-motion: reduce)').matches) obfTimer = setInterval(scramble, 50); }
      line.append(span);
    }
    return line;
  }
  function scramble() {
    for (const s of obf) { if (!s.isConnected) { obf.delete(s); continue; } s.textContent = [...s.dataset.text].map(c => (/\s/.test(c) ? c : OBF[Math.floor(Math.random() * OBF.length)])).join(''); }
    if (!obf.size) { clearInterval(obfTimer); obfTimer = null; }
  }
  function showTip(it, x, y, u) {
    const lines = linesOf(it) || [[{ text: pretty(it.id), color: '#FFFFFF' }]];
    if (!lines.length) return hideTip();
    if (tipFor !== it) {
      tip.replaceChildren(...lines.map(lineEl));
      const c = it.contents;
      if (c && c.kind === 'bundle') {
        const items = c.items || [], grid = mk('div', 'mc-bundle'), shown = items.length > 12 ? 11 : items.length;
        items.slice(0, shown).forEach(i => { const s = mk('span', 'mc-slot'); s.style.position = 'relative'; s.append(itemEl(i)); grid.append(s); });
        if (items.length > shown) grid.append(mk('span', 'mc-slot more', `+${items.length - shown}`));
        if (items.length) tip.append(grid);
        const w = Number(c.weight) || 0, cap = Number(c.capacity) || 64, bar = mk('div', 'mc-bar' + (w >= cap ? ' full' : '')), fill = mk('i');
        fill.style.width = `calc((100% - 2 * var(--u)) * ${Math.min(1, w / cap)})`; bar.append(fill, mk('span', '', w <= 0 ? 'Empty' : w >= cap ? 'Full' : `${w}/${cap}`)); tip.append(bar);
      }
      tipFor = it;
    }
    tip.style.setProperty('--u', u + 'px'); tip.hidden = false;
    const dpr = devicePixelRatio || 1, w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth, vh = innerHeight;
    let left = x + 12 * u; if (left + w > vw - 4) left = x - 12 * u - w; left = Math.max(4, Math.min(left, vw - 4 - w));
    const top = Math.max(4, Math.min(y - 12 * u, vh - 4 - h));
    tip.style.left = Math.round(left * dpr) / dpr + 'px'; tip.style.top = Math.round(top * dpr) / dpr + 'px';
  }
  function hideTip() { tip.hidden = true; tipFor = null; pinned = null; }

  /* ---------- the 3D player, who looks toward the pointer as in the game ---------- */
  async function mountModel(canvas, uuid, root) {
    if (!window.skinview3d || !canvas) return null;
    const box = canvas.parentElement;
    let v;
    try {
      v = new skinview3d.SkinViewer({ canvas, width: box.clientWidth, height: box.clientHeight });
      v.zoom = .7; v.fov = 38; v.autoRotate = false;
      if (v.controls) { v.controls.enabled = false; }
      v.animation = null;
    } catch { return null; }
    const look = e => {
      const r = box.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * .25;
      const yaw = Math.atan((e.clientX - cx) / 40) , pitch = Math.atan((e.clientY - cy) / 40);
      v.playerObject.rotation.y = yaw * .4;
      v.playerObject.skin.head.rotation.y = yaw * .6;
      v.playerObject.skin.head.rotation.x = pitch * .5;
    };
    root.addEventListener('pointermove', look);
    const sources = [async () => { const r = await fetch(`https://mc-api.io/profile/${encodeURIComponent(uuid)}`); const d = await r.json(); return d.decodedTexture.textures.SKIN.url; },
      () => `https://api.mineatar.io/skin/${encodeURIComponent(uuid)}`];
    for (const s of sources) { try { await v.loadSkin(await s()); break; } catch { /* try the next one, or keep the default skin */ } }
    return { dispose() { root.removeEventListener('pointermove', look); try { v.dispose(); } catch { /* already gone */ } }, resize() { v.width = box.clientWidth; v.height = box.clientHeight; } };
  }

  /* ---------- mounting ---------- */
  // the largest whole-device-pixel scale (up to 3) at which a 176 + 4 pixel screen fits
  function fitScale(avail) { const dpr = devicePixelRatio || 1; return Math.max(1, Math.min(Math.round(3 * dpr), Math.floor(avail * dpr / 180))) / dpr; }

  function mount(host, data, view = 'inventory', opts = {}) {
    currentVersion = pickVersion(opts.version);
    // inside the open dialog if there is one: a modal dialog is drawn above everything outside it
    const layer = host.closest('dialog') || document.body;
    if (tip.parentNode !== layer) layer.append(tip);
    const root = mk('div', 'mcs'), over = mk('div', 'mc-over'); over.hidden = true; over.setAttribute('role', 'dialog'); over.setAttribute('aria-modal', 'true');
    let model = null, stack = [], u = 2;
    const fit = () => { u = fitScale(host.clientWidth || 360); root.style.setProperty('--u', u + 'px'); over.style.setProperty('--u', u + 'px'); model?.resize(); };
    const draw = async () => {
      if (!icons) { root.replaceChildren(mk('span', 'mc-label', 'Loading item icons...')); await loadIcons(); }
      const s = view === 'ender' ? chestScreen('Ender Chest', 3, data.enderchest, data.inventory) : inventoryScreen(data);
      root.replaceChildren(s);
      model?.dispose(); model = null;
      if (s.dataset.model && data.uuid) model = await mountModel(s.querySelector('canvas'), data.uuid, root);
    };
    const openC = it => { hideTip(); stack.push(it); const sc = containerScreen(it, data.inventory); over.replaceChildren(sc); over.setAttribute('aria-label', label(it)); over.hidden = false; (sc.querySelector('.mc-slot.filled') || sc).focus?.(); };
    const closeC = () => { hideTip(); stack.pop(); if (stack.length) openC(stack.pop()); else { over.hidden = true; over.replaceChildren(); } };
    const slotOf = t => t && t.closest ? t.closest('.mc-slot.filled') : null;
    let lastPointer = 'mouse';
    const onDown = e => { lastPointer = e.pointerType; };
    const onMove = e => { if (e.pointerType === 'touch') return; const s = slotOf(e.target); if (s) showTip(slotItem.get(s), e.clientX, e.clientY, u); else if (tipFor && !pinned) hideTip(); };
    const onClick = e => {
      const s = slotOf(e.target);
      if (!s) { if (e.currentTarget === over && e.target === over) closeC(); else hideTip(); return; }
      const it = slotItem.get(s);
      if (lastPointer === 'touch' && pinned !== s) { pinned = s; showTip(it, e.clientX, e.clientY, u); return; }
      if (it.contents && it.contents.kind !== 'bundle') openC(it);
      else if (it.contents) { pinned = s; showTip(it, e.clientX, e.clientY, u); }
    };
    const onKey = e => {
      if (e.key === 'Escape') { if (!over.hidden) { e.stopPropagation(); closeC(); } else hideTip(); return; }
      const s = slotOf(e.target);
      if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const it = slotItem.get(s); if (it.contents && it.contents.kind !== 'bundle') openC(it); else { const r = s.getBoundingClientRect(); showTip(it, r.right, r.top, u); } }
    };
    const onFocus = e => { const s = slotOf(e.target); if (s && s.matches(':focus-visible')) { const r = s.getBoundingClientRect(); showTip(slotItem.get(s), r.right, r.top, u); } };
    for (const el of [root, over]) {
      el.addEventListener('pointerdown', onDown, true); el.addEventListener('pointermove', onMove); el.addEventListener('click', onClick); el.addEventListener('keydown', onKey); el.addEventListener('focusin', onFocus);
      el.addEventListener('pointerleave', () => { if (!pinned) hideTip(); });
    }
    const ro = new ResizeObserver(fit); ro.observe(host);
    layer.append(over); host.replaceChildren(root); fit(); draw();
    return { dispose() { ro.disconnect(); hideTip(); model?.dispose(); over.remove(); root.remove(); }, setView(v) { view = v; hideTip(); draw(); } };
  }
  addEventListener('scroll', () => { if (!pinned) hideTip(); }, true);
  window.McInv = { mount, loadIcons, label };
})();
