/* The globe on the location step. Plain canvas, no libraries. It fills the box it is put in.
   const globe = makeGlobe(box, places, id => ...);   places: [{ id, label, note, lat, lon }]
   globe.selected reads the choice, globe.select(id) sets it and turns the globe there, globe.remove() stops it.
   Needs GLOBE_LAND from globe-land.js. */
function makeGlobe(box, places, onSelect) {
  const RAD = Math.PI / 180, STEP = 1.6;
  const LEAF = '#12804a', calm = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), tip = document.createElement('div');
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Interactive globe of data center locations');
  tip.className = 'globe-tip'; tip.hidden = true;
  const tipName = document.createElement('b'), tipNote = document.createElement('span');
  tip.append(tipName, tipNote); box.append(canvas, tip);

  /* points on a ball, worked out once: [cos(lat), sin(lat), lon], angles in radians */
  const point = (lon, lat) => [Math.cos(lat * RAD), Math.sin(lat * RAD), lon * RAD];
  const land = [];
  GLOBE_LAND.forEach((runs, i) => {
    const lat = -58 + i * STEP, step = STEP / Math.max(Math.cos(lat * RAD), .2);
    let k = 0;
    runs.forEach((n, j) => { if (j % 2) for (let q = k; q < k + n; q++) land.push(point(-180 + q * step, lat)); k += n; });
  });
  const lines = [];
  for (let lon = -180; lon < 180; lon += 15) lines.push(Array.from({ length: 61 }, (_, i) => point(lon, -90 + i * 3)));
  for (let lat = -75; lat <= 75; lat += 15) lines.push(Array.from({ length: 121 }, (_, i) => point(-180 + i * 3, lat)));
  const marks = places.map(p => ({ ...p, at: point(p.lon, p.lat), x: 0, y: 0, z: -1 }));

  let w = 0, h = 0, R = 0, size = 18, lon0 = -30, lat0 = 28, vx = 0, vy = 0;
  let selected = null, hovered = null, target = null, drag = null, idle = 0, last = 0, frame = 0;

  const turn = ([c, s, lon]) => {
    const d = lon - lon0 * RAD, a = Math.sin(lat0 * RAD), b = Math.cos(lat0 * RAD), k = c * Math.cos(d);
    return [w / 2 + R * c * Math.sin(d), h / 2 - R * (b * s - a * k), a * s + b * k];
  };
  const tilt = v => Math.max(-70, Math.min(70, v));
  const round = v => ((v + 180) % 360 + 360) % 360 - 180;

  function move(dt) {
    if (drag) return;
    if (target) {
      const dx = round(target.lon - lon0), dy = target.lat - lat0, k = calm.matches ? 1 : 1 - .92 ** (dt / 16.7);
      lon0 = round(lon0 + dx * k); lat0 += dy * k;
      if (Math.abs(dx) < .05 && Math.abs(dy) < .05) target = null;
    } else if (Math.abs(vx) + Math.abs(vy) > .0005) {
      lon0 = round(lon0 + vx * dt); lat0 = tilt(lat0 + vy * dt);
      const slow = .94 ** (dt / 16.7); vx *= slow; vy *= slow; idle = 0;
    } else if (!selected && !hovered && !calm.matches && (idle += dt) > 2500) lon0 = round(lon0 + .004 * dt);
  }

  function draw(time) {
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    // sea: nearly clear, a little darker at the rim
    const sea = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    sea.addColorStop(.2, 'rgba(76,194,127,.03)'); sea.addColorStop(.8, 'rgba(76,194,127,.08)'); sea.addColorStop(1, 'rgba(18,128,74,.17)');
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = sea; g.fill();
    g.strokeStyle = 'rgba(18,128,74,.3)'; g.lineWidth = 1.2; g.stroke();
    // grid lines, the far side fainter
    const near = new Path2D(), far = new Path2D();
    for (const line of lines) {
      let a = turn(line[0]);
      for (let i = 1; i < line.length; i++) { const b = turn(line[i]), p = a[2] + b[2] >= 0 ? near : far; p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); a = b; }
    }
    g.lineWidth = 1; g.strokeStyle = 'rgba(18,128,74,.09)'; g.stroke(far); g.strokeStyle = 'rgba(18,128,74,.16)'; g.stroke(near);
    // land in blocks, like the logo: far side, edge, near side
    const back = new Path2D(), edge = new Path2D(), front = new Path2D(), s = R * STEP * RAD;
    for (const p of land) {
      const [x, y, z] = turn(p), e = s * (z < 0 ? .36 : z < .3 ? .44 : .5 + z * .2);
      (z < 0 ? back : z < .3 ? edge : front).rect(x - e / 2, y - e / 2, e, e);
    }
    g.fillStyle = 'rgba(18,128,74,.17)'; g.fill(back);
    g.fillStyle = 'rgba(18,128,74,.42)'; g.fill(edge);
    g.fillStyle = '#4fae7c'; g.fill(front);
    // places; the chosen one and the one under the pointer go on top
    for (const m of marks) [m.x, m.y, m.z] = turn(m.at);
    const rank = m => m.id === hovered ? 2 : m.id === selected ? 1 : 0;
    for (const m of [...marks].sort((a, b) => rank(a) - rank(b))) if (m.z >= .05) marker(m, time);
    label();
  }

  function marker(m, time) {
    const on = m.id === selected, k = size / 18 * (m.id === hovered ? 20 / 18 : 1), r = 18 * k;
    const block = (q, c) => { g.beginPath(); g.roundRect(m.x - q, m.y - q, q * 2, q * 2, c); };
    g.save(); g.globalAlpha = Math.min(1, m.z * 4);
    if (on && !calm.matches) {
      const t = time % 1800 / 1800, q = r + (4 + 20 * t) * size / 18;
      block(q, q * .35); g.strokeStyle = `rgba(18,128,74,${.45 * (1 - t)})`; g.lineWidth = 2; g.stroke();
    }
    g.shadowColor = 'rgba(11,31,21,.3)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
    block(r, r * .35); g.fillStyle = on ? LEAF : '#fff'; g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = on ? '#fff' : LEAF; g.lineWidth = 2; g.stroke();
    // the server rack
    g.fillStyle = g.strokeStyle; g.lineWidth = 1.6 * k;
    for (const y of [-4.5, 4.5]) {
      g.beginPath(); g.roundRect(m.x - 7 * k, m.y + (y - 3.5) * k, 14 * k, 7 * k, 1.5 * k); g.stroke();
      g.beginPath(); g.arc(m.x - 3.8 * k, m.y + y * k, .9 * k, 0, 7); g.fill();
    }
    g.restore();
  }

  /* one label: for the place under the pointer, or else the chosen one */
  function label() {
    const m = marks.find(p => p.id === (hovered ?? selected));
    tip.hidden = !m || m.z < .05;
    if (tip.hidden) return;
    if (tipName.textContent !== m.label) { tipName.textContent = m.label; tipNote.textContent = m.note; }
    const tw = tip.offsetWidth, th = tip.offsetHeight, gap = size + 12;
    // right of the icon if there is room, or else left, above or below, without covering another icon
    const mid = Math.max(0, Math.min(w - tw, m.x - tw / 2)), up = Math.max(0, Math.min(h - th, m.y - 28));
    const fits = [[m.x + gap, up], [m.x - gap - tw, up], [mid, m.y - gap - th], [mid, m.y + gap]].filter(([x, y]) => x >= 0 && x + tw <= w && y >= 0 && y + th <= h);
    const clear = ([x, y]) => marks.every(o => o === m || o.z < .05 || o.x + size < x || o.x - size > x + tw || o.y + size < y || o.y - size > y + th);
    const [x, y] = fits.find(clear) || fits[0] || [mid, up];
    tip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  function tick(time) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(50, time - last); last = time;
    try { move(dt); draw(time); } catch (e) { console.error(e); }
  }
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };
  // the loop only runs while the globe is on screen: a hidden step has no size
  const watch = new ResizeObserver(() => {
    w = box.clientWidth; h = box.clientHeight;
    if (!w || !h) return stop();
    const sharp = Math.min(2, devicePixelRatio || 1);
    R = Math.min(w * .45, h * .48); size = Math.max(12, Math.min(18, R / 13.5));
    canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
    g.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (frame) draw(performance.now()); else { last = performance.now(); frame = requestAnimationFrame(tick); }
  });
  watch.observe(box);

  /* pointer: drag to turn, click to choose */
  const spot = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const hit = ([x, y]) => marks.filter(m => m.z >= .05).map(m => [Math.hypot(m.x - x, m.y - y), m.id]).filter(a => a[0] <= 26).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  const hover = id => { hovered = id; canvas.style.cursor = drag ? 'grabbing' : id ? 'pointer' : 'grab'; };
  canvas.addEventListener('pointerdown', e => {
    if (drag || e.button) return;
    const [x, y] = spot(e);
    drag = { id: e.pointerId, x, y, x0: x, y0: y, far: false, t: e.timeStamp }; vx = vy = 0; idle = 0;
    canvas.setPointerCapture(e.pointerId); hover(hit([x, y]));
  });
  canvas.addEventListener('pointermove', e => {
    const [x, y] = spot(e);
    if (!drag) { idle = 0; return hover(hit([x, y])); }
    if (e.pointerId !== drag.id) return;
    if (!drag.far && Math.hypot(x - drag.x0, y - drag.y0) <= 4) return;
    if (!drag.far) { drag.far = true; target = null; hover(null); }
    const deg = 57.3 / R, dx = -(x - drag.x) * deg, dy = (y - drag.y) * deg, dt = Math.max(1, e.timeStamp - drag.t);
    lon0 = round(lon0 + dx); lat0 = tilt(lat0 + dy);
    vx = vx * .4 + dx / dt * .6; vy = vy * .4 + dy / dt * .6;
    Object.assign(drag, { x, y, t: e.timeStamp });
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag; drag = null; idle = 0;
    if (e.timeStamp - was.t > 80 || calm.matches) vx = vy = 0; // it was held still before letting go
    const id = e.type === 'pointerup' ? hit(spot(e)) : null;
    if (!was.far && id) select(id);
    hover(e.pointerType === 'mouse' ? id : null);
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { if (!drag) hover(null); });

  function select(id) {
    const p = places.find(q => q.id === id);
    if (!p) return;
    selected = id; vx = vy = 0; target = { lon: p.lon, lat: Math.min(45, p.lat * .7) };
    onSelect?.(id);
  }
  return { get selected() { return selected; }, select, remove() { stop(); watch.disconnect(); canvas.remove(); tip.remove(); } };
}
