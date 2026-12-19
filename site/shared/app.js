// Small helpers shared by the newer app pages (Your events, report). Browser only: nothing is sent anywhere.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const many = (n, w) => `${n.toLocaleString('en-GB')} ${w}${n === 1 ? '' : 's'}`;
const day = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const store = {
  get(k) { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : null; } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: not remembered */ } },
  drop(k) { try { localStorage.removeItem(k); } catch { /* nothing saved */ } },
};

let toastTimer;
function toast(t) {
  const e = $('#toast'); if (!e) return;
  e.textContent = t; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 3200);
}
// A yes or no question in the page's <dialog id="ask">. Resolves true for yes.
function ask(title, text, yes, safe) {
  const d = $('#ask'); $('#askh').textContent = title; $('#askp').textContent = text;
  $('#asky').textContent = yes; $('#asky').className = safe ? 'main' : 'danger';
  d.returnValue = 'no'; d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}

// Pages with a sidebar: each <section> in <main> is a tab, opened by its #id.
function tabs(fallback, onShow) {
  const ids = $$('main > section').map(s => s.id);
  const show = () => {
    const id = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : fallback;
    $$('main > section').forEach(s => { s.hidden = s.id !== id; });
    $$('aside nav a').forEach(a => { const on = a.hash === '#' + id; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) a.parentNode.scrollLeft = a.offsetLeft - 40; });
    const t = document.getElementById(id).dataset.title; if (t) document.title = `${t}: Clave`;
    scrollTo(0, 0); onShow?.(id);
  };
  addEventListener('hashchange', show); show();
}

// The Clave clover, filled from the stem up to `part` (0 to 1). Uses <path id="clover"> written into the page by make-icon.js.
let clips = 0;
function clover(part, cls = '') {
  const id = 'fill' + ++clips, top = 20 - 20 * Math.max(0, Math.min(1, part));
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '1 0 18 20'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'mini ' + cls);
  s.innerHTML = `<clipPath id="${id}"><rect x="0" y="${top}" width="20" height="20"/></clipPath><use href="#clover" class="empty"/><use href="#clover" class="full" clip-path="url(#${id})"/>`;
  return s;
}

// Numbers that look real but stay the same on every visit, so samples don't jump around.
function seeded(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/* A line chart with one series: hover or arrow keys show values, and a table holds every value.
   box: the element to draw in. points: [{at: label, v: number}]. o: {max, limit, limitText, unit, table: tbody element} */
function lineChart(box, points, o) {
  let hover = null;
  const draw = () => {
    const w = box.clientWidth, h = Math.max(150, box.clientHeight), L = 40, B = 26, top = o.max, n = points.length;
    if (!w) return;
    const x = i => L + i / (n - 1) * (w - L - 6), y = v => 8 + (1 - v / top) * (h - B - 8);
    const steps = [0, top / 2, top];
    const grid = steps.map(v => `<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="#c9ddd1"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${Math.round(v)}</text>`).join('');
    const limit = o.limit ? `<line x1="${L}" x2="${w}" y1="${y(o.limit)}" y2="${y(o.limit)}" stroke="#8a5200" stroke-dasharray="5 4"/><text x="${L + 6}" y="${y(o.limit) + 17}">${o.limitText}</text>` : '';
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(Math.min(p.v, top)).toFixed(1)}`).join('');
    const hi = hover != null;
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${grid}${limit}<text x="${L}" y="${h - 4}">${points[0].at}</text><text x="${w}" y="${h - 4}" text-anchor="end">${points[n - 1].at}</text><path d="${line}" fill="none" stroke="#12804a" stroke-width="2" stroke-linejoin="round"/>${hi ? `<line x1="${x(hover)}" x2="${x(hover)}" y1="8" y2="${y(0)}" stroke="#4a6055"/><circle cx="${x(hover)}" cy="${y(Math.min(points[hover].v, top))}" r="5" fill="#12804a" stroke="#fff" stroke-width="2"/>` : ''}</svg>`;
    if (hi) box.append(el('div', { className: 'tip', textContent: `${points[hover].v.toLocaleString('en-GB')}${o.unit}, ${points[hover].at}`, style: `left:${Math.max(90, Math.min(w - 90, x(hover)))}px` }));
  };
  const at = e => { const r = box.getBoundingClientRect(); hover = Math.max(0, Math.min(points.length - 1, Math.round((e.clientX - r.left - 40) / (r.width - 46) * (points.length - 1)))); draw(); };
  box.tabIndex = 0;
  box.addEventListener('pointermove', at);
  for (const t of ['pointerleave', 'blur']) box.addEventListener(t, () => { hover = null; draw(); });
  box.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); hover = Math.max(0, Math.min(points.length - 1, (hover ?? (d > 0 ? -1 : points.length)) + d)); draw(); } });
  new ResizeObserver(draw).observe(box);
  if (o.table) o.table.replaceChildren(...points.map(p => el('tr', {}, el('td', { textContent: p.at }), el('td', { className: 'n', textContent: p.v.toLocaleString('en-GB') + o.unit }))));
  draw();
}
