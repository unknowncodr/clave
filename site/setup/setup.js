// Custom server setup. Runs only in the browser: nothing is sent or ordered.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const f = $('#f'), KEY = 'clave-setup';

/* Which versions each software has, checked 16 December 2026 at the projects' own download pages.
   ready = marked stable or recommended there. early = only an alpha, beta or unrecommended build. */
const CHECKED = '16 December 2026';
const software = {
  Paper: { runs: 'Plugins', join: 'Players join with the normal game', text: 'Fast and well supported. The usual pick for plugin servers, minigames and tournaments.', ready: ['26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.6'], early: ['26.4'] },
  Folia: { runs: 'Plugins made for Folia', join: 'Players join with the normal game', text: 'Paper split over many processor cores. Good when a big crowd is spread over a large map.', ready: ['26.3', '26.1.2', '1.21.11', '1.21.8'], early: ['26.2'] },
  Fabric: { runs: 'Mods', join: 'Players may need the same mods', text: 'Light, and quick to support new versions. Can also run server-only mods.', ready: ['26.4', '26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.1'], early: [] },
  Forge: { runs: 'Mods', join: 'Players usually need the same mods', text: 'The long-running mod loader, with many older modpacks.', ready: ['26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.1'], early: ['26.4'] },
  NeoForge: { runs: 'Mods', join: 'Players usually need the same mods', text: 'Grew out of Forge, and is used by many newer modpacks.', ready: ['26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1'], early: ['26.4'] },
  Vanilla: { runs: 'Nothing extra', join: 'Players join with the normal game', text: 'The plain server from Mojang. Data packs work, but plugins and mods do not.', ready: ['26.4', '26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.6', '1.20.1'], early: [] },
  Other: { title: 'Something else', runs: 'Tell us', join: 'Depends on the software', text: 'Another server, or one you built yourself. We check that it can run first.', ready: [], early: [] },
};
const LATER = 'Another version';
const extras = {
  queue: ['Join queue', 'Lets people in at a steady pace, so the first minute does not break the server.'],
  test: ['Load test', 'Simulated players fill the server before your real ones do.'],
  voice: ['Voice chat', 'Players hear those near them. They need a mod for it, and big crowds make it heavy.', true],
  log: ['Block log and rollback', 'See who changed what, and undo it.', true],
  staff: ['Staff tools', 'Mute, freeze, temporary bans and a staff chat.', true],
  backup: ['Extra backups', 'More often during the event, and kept on another machine.'],
};
const FIRST = 'Helsinki'; // opens first, the others follow
const cities = { Helsinki: [60.17, 24.94, 'Opens first'], Germany: [50.48, 12.37, 'Falkenstein, later'], 'New York': [40.71, -74.01, 'Later'], 'Los Angeles': [34.05, -118.24, 'Later'] };
const regions = { 'Nordic countries': [59.3, 18.1], 'UK and Ireland': [52.5, -1.5], 'Central Europe': [50, 8], 'Southern Europe': [41.9, 12.5], 'Eastern Europe': [52.2, 21], 'US and Canada, east': [40.7, -75], 'US and Canada, middle': [41.9, -90], 'US and Canada, west': [37, -120], 'South America': [-20, -50], 'East Asia': [35.7, 139.7], 'Australia': [-33.9, 151.2] };
const presets = {
  civ: ['Civilization event', 'Teams build nations on one map.', { software: 'Fabric', version: '1.21.1', players: 200, days: 3, before: 3, border: 6000, pvp: true, invite: true, extras: ['queue', 'test', 'voice', 'log', 'staff', 'backup'] }],
  cup: ['Tournament', 'Rounds, teams and spectators.', { software: 'Paper', version: '26.3', players: 100, days: 1, before: 2, border: 2000, pvp: true, invite: true, extras: ['queue', 'test', 'staff'] }],
  pack: ['Modpack week', 'A community plays a modpack.', { software: 'NeoForge', version: '1.21.1', players: 60, days: 7, before: 2, border: 10000, pvp: false, invite: true, extras: ['log', 'backup'] }],
  wide: ['Open survival', 'A big crowd spread over a big map.', { software: 'Folia', version: '26.3', players: 200, days: 7, before: 3, border: 20000, pvp: true, invite: false, extras: ['queue', 'test', 'staff', 'backup'] }],
  own: ['From scratch', 'Choose every part yourself.', { software: 'Paper', version: '26.3', players: 100, days: 2, before: 2, border: 5000, pvp: true, invite: true, extras: [] }],
};

/* each kind of event as a map seen from above */
const scenes = {
  civ: ['...............', '.XXX.......LL..', 'XXXX......LLLL.', '.XX...o....LL..', '......o........', '....ooooo......', '.LL...o....XX..', 'LLLL..o...XXXX.', '.LL........XX..'],
  cup: ['ooooooooooooooo', 'o......o......o', 'o.XX...o...LL.o', 'o.XX...o...LL.o', 'o.XX...o...LL.o', 'o.XX...o...LL.o', 'o.XX...o...LL.o', 'o......o......o', 'ooooooooooooooo'],
  pack: ['...............', '....ooooooo....', '....oXXXXXo....', '....oXLLLXo....', '....oXLXLXo....', '....oXLLLXo....', '....oXXXXXo....', '....ooooooo....', '...............'],
  wide: ['X...o....X....o', '...X...o....X..', '.o....L....o...', '....o....X....X', 'X......o...L...', '...L.....o.....', '.o....X......X.', '....o....L..o..', 'X.....o....X...'],
  own: ['ooooooooooooooo', 'o.............o', 'o.............o', 'o......L......o', 'o.....LLL.....o', 'o......L......o', 'o.............o', 'o.............o', 'ooooooooooooooo'],
};
const scene = k => { const b = el('div'); b.innerHTML = `<svg class="scene" viewBox="0 0 15 9" aria-hidden="true">${scenes[k].map((r, y) => [...r].map((c, x) => c === '.' ? '' : `<rect class="${c}" x="${x + .11}" y="${y + .11}" width=".78" height=".78" rx=".12"/>`).join('')).join('')}</svg>`; return b.firstChild; };

/* build the choices */
const card = (type, name, value, title, text, ...more) => el('label', { className: 'card' }, el('input', { type, name, value }), el('b', { textContent: title }), el('span', { textContent: text }), ...more);
for (const [k, [t, d, s]] of Object.entries(presets)) $('#presets').append(card('radio', 'preset', k, t, d, el('small', { textContent: `${s.software}, ${s.players} players, ${s.days} ${s.days > 1 ? 'days' : 'day'}` }), scene(k)));
for (const [k, s] of Object.entries(software)) $('#kinds .under').before(card('radio', 'software', k, s.title || k, s.text, el('small', { textContent: 'Runs: ' + s.runs[0].toLowerCase() + s.runs.slice(1) }), el('small', { textContent: s.join })));
for (const [k, [, , land]] of Object.entries(cities)) $('#cities').append(card('radio', 'city', k, k, land, el('small')));
for (const k of Object.keys(regions)) $('#regions').append(el('label', {}, el('input', { type: 'checkbox', name: 'from', value: k }), k));
for (const [k, [t, d]] of Object.entries(extras)) $('#addons').append(card('checkbox', 'extras', k, t, d));
const lands = { Helsinki: 'Helsinki, Finland', Germany: 'Falkenstein, Germany', 'New York': 'New York, USA', 'Los Angeles': 'Los Angeles, USA' };
const globe = makeGlobe($('#globe'), Object.entries(cities).map(([id, [lat, lon]]) => ({ id, label: lands[id], note: '[Hosting provider and datacenter]', lat, lon })), id => {
  if (f.elements.city.value !== id) { f.elements.city.value = id; update(); }
});
// choosing the same place again turns the globe back to it
$('#cities').addEventListener('click', e => { if (e.target.name === 'city') globe.select(e.target.value); });
const blocks = $$('.dots rect').sort((a, b) => a.classList.contains('lucky') - b.classList.contains('lucky') || b.y.baseVal.value - a.y.baseVal.value || a.x.baseVal.value - b.x.baseVal.value);

/* state: the form is the state; this reads and writes it */
const read = () => {
  const d = new FormData(f), g = k => (d.get(k) || '').toString().trim(), num = (k, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+g(k)) || lo));
  const s = { preset: g('preset'), name: g('name'), software: g('software'), version: g('version'), other: g('other'), players: num('players', 10, 200), start: g('start'), days: num('days', 1, 7), before: num('before', 0, 7), city: g('city'), from: d.getAll('from'), world: g('world'), seed: g('seed'), border: num('border', 500, 20000), pregen: d.has('pregen'), difficulty: g('difficulty'), pvp: d.has('pvp'), invite: d.has('invite'), list: g('list'), extras: d.getAll('extras') };
  if (s.software === 'Vanilla') s.extras = s.extras.filter(k => !extras[k][2]);
  return s;
};
function write(s) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  for (const [k, v] of Object.entries(s)) {
    if (!own(f.elements, k) && !f.elements[k]) continue;
    const e = f.elements[k];
    if (k === 'from' || k === 'extras') { if (Array.isArray(v)) $$(`[name=${k}]`).forEach(b => { b.checked = v.includes(b.value); }); }
    else if (k === 'software') { if (own(software, v)) { e.value = v; versions(); } }
    else if (e.type === 'checkbox') e.checked = v === true;
    else if (k === 'version') { if ([...e.options].some(o => o.value === v)) e.value = v; }
    else if (['string', 'number'].includes(typeof v)) e.value = v;
  }
}
function versions() {
  const sel = $('#version'), old = sel.value, s = software[f.elements.software.value];
  sel.replaceChildren(...[...s.early.map(v => [v, v + ' (early build)']), ...s.ready.map(v => [v, v])].sort((a, b) => b[0].localeCompare(a[0], 'en', { numeric: true })).map(([value, textContent]) => el('option', { value, textContent })), el('option', { value: LATER, textContent: 'Another version' }));
  sel.value = [...s.ready, ...s.early, LATER].includes(old) ? old : s.ready.includes('26.3') ? '26.3' : LATER;
}

/* distance: light in fibre covers about 200 km a millisecond, there and back */
const km = ([a, b], [c, d]) => { const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const least = d => Math.max(1, Math.round(d / 100));
function best(from) {
  if (!from.length) return null;
  return Object.keys(cities).map(c => ({ c, avg: from.reduce((t, r) => t + km(cities[c], regions[r]), 0) / from.length })).sort((a, b) => a.avg - b.avg)[0].c;
}
const farthest = (c, from) => from.map(r => [r, km(cities[c], regions[r])]).sort((a, b) => b[1] - a[1])[0];

const title = s => s.software === 'Other' ? s.other || 'Other software' : software[s.software].title || s.software;
const full = s => `${title(s)}, ${s.version === LATER ? 'version to be agreed' : s.version}`;
const day = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const plus = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d; };
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const when = s => s.start && !isNaN(plus(s.start, 0)) ? `${day(plus(s.start, 0))}${s.days > 1 ? ' to ' + day(plus(s.start, s.days - 1)) : ''}` : 'Date to be agreed';
const past = s => s.start && plus(s.start, -s.before) < new Date();
const listKind = s => ({ Plugins: 'Plugins', Mods: 'Mods', 'Plugins made for Folia': 'Plugins', 'Nothing extra': 'Data packs' })[software[s.software].runs] || 'Mods or plugins';
const listed = s => s.list.split('\n').map(x => x.trim()).filter(Boolean);

/* things worth knowing before you go on: [text, step, serious] */
function checks(s) {
  const c = [], sw = software[s.software], add = (...a) => c.push(a);
  if (sw.early.includes(s.version)) add(`${title(s)} only has an early build for ${s.version}. Don't use it for an event.`, 'software', true);
  if (s.version === LATER) add('The Minecraft version needs to be agreed.', 'software');
  if (s.software === 'Other') add('We need to check that this software can run before a date is set.', 'software');
  if (s.software === 'Folia') {
    add('Folia only loads plugins that are marked for Folia. Check each one.', 'world');
    if (s.border < 5000) add('Folia helps when players are spread out. On a map this small, Paper may do better.', 'world', true);
  }
  if (['Mods', 'Tell us'].includes(sw.runs) && listed(s).length) add('Send players the list of mods in good time before the start.', 'world');
  if (past(s)) add('The setup days start in the past. Pick a later date.', 'size', true);
  if (!s.start) add('Pick a date, or agree on one with us.', 'size');
  if (!s.before) add('There is no day to set up and rehearse.', 'size', true);
  if (s.players >= 100 && !s.extras.includes('queue')) add(`With ${s.players} players, a join queue makes the start safer.`, 'extras', true);
  if (s.players >= 100 && !s.extras.includes('test')) add(`With ${s.players} players, run a load test first.`, 'extras', true);
  if (s.players >= 100 && s.extras.includes('voice')) add('Voice chat is heavy when a big crowd stands together.', 'extras');
  if (s.world === 'new' && !s.pregen) add('Without a generated map, exploring slows the server down.', 'world', true);
  if (s.world === 'own') add('Have your world ready to send before the setup days.', 'world');
  if (s.city !== FIRST) add(`${s.city} opens after ${FIRST}. Agree on it with us before you set a date.`, 'location', true);
  const b = best(s.from);
  if (b && b !== s.city) add(`${b} is closer overall to your players than ${s.city}.`, 'location', true);
  if (s.from.length) { const [r, d] = farthest(s.city, s.from); if (d > 6000) add(`${r} is far from ${s.city}, so expect at least ${least(d)} ms delay there.`, 'location'); }
  return c;
}

function rows(s) {
  return [['Software', full(s), 'software'], ['Players', `Up to ${s.players}`, 'size'], ['Event', `${when(s)}, ${many(s.days, 'day')}`, 'size'], ['Setup', s.before ? `${many(s.before, 'day')} before` : 'None', 'size'], ['Location', s.city, 'location'],
    ['World', (s.world === 'own' ? 'My own' : s.seed ? `New, seed ${s.seed}` : 'New, random seed') + `, ${s.border.toLocaleString('en-GB')} blocks wide${s.pregen ? ', generated in advance' : ''}`, 'world'],
    ['Rules', `${s.difficulty}, fighting ${s.pvp ? 'on' : 'off'}, ${s.invite ? 'invited players only' : 'open to all'}`, 'world'],
    [listKind(s), listed(s).length ? listed(s).join(', ') : 'None listed', 'world'], ['Extras', s.extras.length ? s.extras.map(k => extras[k][0]).join(', ') : 'None', 'extras']];
}

function update() {
  const s = read(), sw = software[s.software];
  // software
  $('#otherbox').hidden = s.software !== 'Other';
  const early = sw.early.includes(s.version);
  $('#vnote').className = 'tell' + (early ? ' warn' : '');
  $('#vnote').textContent = s.software === 'Other' ? 'Write the name, and the version if you know it.' : s.version === LATER ? 'We agree on the version together.' : early ? `${s.software} only has an early build for ${s.version}. Pick another version for an event.` : `${s.software} has a ${s.software === 'Vanilla' ? 'full' : 'ready'} release for ${s.version}. Checked ${CHECKED}.${sw.runs === 'Mods' ? ' Check that your mods support it too.' : ''}`;
  // size
  $('#pcount').textContent = s.players; blocks.forEach((b, i) => b.classList.toggle('in', i < s.players));
  const total = s.before + s.days;
  $('#cal').replaceChildren(...Array.from({ length: 14 }, (_, i) => el('i', { className: i < s.before ? 'set' : i < total ? 'on' : '', textContent: i < total && s.start ? plus(s.start, i - s.before).getDate() : '' })));
  $('#caltext').textContent = `${s.before ? many(s.before, 'day') + ' to set up, then ' : ''}${many(s.days, 'event day')}. ${when(s)}.`;
  $('#cal').setAttribute('aria-label', $('#caltext').textContent);
  // location
  const b = best(s.from);
  $$('#cities .card').forEach(c => {
    const k = c.querySelector('input').value, far = s.from.length && farthest(k, s.from);
    c.querySelector('small').textContent = far ? `At least ${least(far[1])} ms for ${far[0]}` : '';
    c.classList.toggle('best', k === b);
  });
  if (globe.selected !== s.city) globe.select(s.city);
  $('#advice').textContent = !b ? 'Tick where your players live to get a suggestion.' : b === s.city ? `${b} is the closest of the four for the places you ticked.` : `${b} is closer overall for the places you ticked.`;
  $('#advice').className = 'tell' + (b && b !== s.city ? ' warn' : '');
  // world
  $$('[data-if]').forEach(e => { e.hidden = e.dataset.if !== s.world; });
  f.elements.pregen.closest('label').hidden = s.world !== 'new';
  $('#listname').textContent = listKind(s);
  $('#listhint').textContent = { Paper: 'One plugin per line.', Folia: 'One plugin per line. Each must be marked as supporting Folia.', Vanilla: 'One data pack per line. The plain server can\'t run plugins or mods.' }[s.software] || 'One per line, or a link to the modpack.';
  // extras
  $$('#addons .card').forEach(c => { const i = c.querySelector('input'), no = s.software === 'Vanilla' && extras[i.value][2]; i.disabled = !!no; c.classList.toggle('no', !!no); });
  $('#exhint').textContent = s.software === 'Vanilla' ? 'The plain server can\'t run voice chat, the block log or staff tools. Paper or Fabric can.' : 'What each extra can do depends on the software and version, so we confirm them with you.';
  // review
  const c = checks(s), serious = c.filter(x => x[2]).length;
  $('#rname').textContent = s.name || 'Your server';
  $('#sum').replaceChildren(...rows(s).map(([k, v, step]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }), el('a', { href: '#' + step, textContent: 'Change', ariaLabel: 'Change ' + k.toLowerCase() }))));
  $('#checkhead').textContent = c.length ? 'Before the event' : 'Nothing stands out';
  $('#checks').replaceChildren(...c.sort((x, y) => !!y[2] - !!x[2]).map(([t, step, bad]) => el('li', { className: bad ? 'warn' : '' }, el('span', { textContent: t }), el('a', { href: '#' + step, textContent: 'Look', ariaLabel: 'Look at: ' + t }))));
  // the list on the left shows what is chosen
  const side = { event: s.name || (presets[s.preset] || [''])[0], software: full(s), size: `${s.players} players, ${many(s.days, 'day')}`, location: s.city, world: `${s.world === 'own' ? 'My own' : 'New'}, ${s.border.toLocaleString('en-GB')} wide`, extras: s.extras.length ? `${s.extras.length} chosen` : 'None', review: serious ? `${many(serious, 'thing')} to look at` : 'Ready' };
  $$('nav a').forEach(a => { a.querySelector('small').textContent = side[a.hash.slice(1)]; });
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: the choices just aren't remembered */ }
}

f.addEventListener('input', e => {
  if (e.target.name === 'preset') write(presets[e.target.value][2]);
  if (e.target.name === 'software') versions();
  update(); gate();
});
f.addEventListener('submit', e => e.preventDefault());

/* steps */
const ids = $$('main section').map(s => s.id);
const now = () => ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'event';
function route() {
  const id = now(), i = ids.indexOf(id);
  $$('main section').forEach(s => { s.hidden = s.id !== id; });
  $$('nav a').forEach(a => { const on = a.hash === '#' + id; on ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'); if (on) a.parentNode.scrollLeft = a.offsetLeft - 40; });
  document.body.classList.toggle('on-event', id === 'event'); document.body.classList.toggle('on-sw', id === 'software'); gate(); $('#next').hidden = i === ids.length - 1; $('#where').textContent = `${i + 1} of ${ids.length}`;
  document.title = `${document.getElementById(id).dataset.title}: Clave`; scrollTo(0, 0); $('main').scrollTop = 0;
}
// step 1 waits for a kind of event; Back from step 1 goes to Your events
const gate = () => { $('#next').disabled = now() === 'event' && !f.elements.preset.value; };
const go = d => {
  if (d < 0 && !ids.indexOf(now())) { location.href = '../account/'; return; }
  const bad = d > 0 && [...document.getElementById(now()).querySelectorAll('input')].find(e => !e.checkValidity());
  if (bad) return bad.reportValidity();
  location.hash = ids[ids.indexOf(now()) + d];
};
$('#back').onclick = () => go(-1); $('#next').onclick = () => go(1);
addEventListener('hashchange', route);

/* review buttons */
let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 3200); }
const copy = (t, ok) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(ok), () => toast('The browser did not allow copying'));
$('#copy').onclick = () => { const s = read(); copy(`${s.name || 'Server setup'}\n` + rows(s).map(([k, v]) => `${k}: ${v}`).join('\n'), 'The setup is copied'); };
$('#link').onclick = () => copy(`${location.origin}${location.pathname}?s=${encodeURIComponent(JSON.stringify(read()))}#review`, 'The link is copied. It opens this setup');
$('#send').onclick = () => {
  const serious = checks(read()).find(c => c[2] && c[0].includes('in the past'));
  if (serious) { toast(serious[0]); location.hash = 'size'; return; }
  try { localStorage.setItem('clave-request', JSON.stringify({ setup: read(), sent: Date.now(), notes: [] })); } catch { /* private window: the request page shows a sample */ }
  location.href = '../request/#sent';
};
$('#reset').onclick =() => { f.reset(); start({ ...presets.own[2] }); location.hash = 'event'; toast('Back to the start'); };

function start(s) { f.elements.software.value = 'Paper'; f.elements.city.value = 'Helsinki'; versions(); write(s); update(); }
let saved = null;
try { saved = JSON.parse(new URLSearchParams(location.search).get('s') || localStorage.getItem(KEY)); } catch { /* a broken link or old save: start fresh */ }
start(saved && typeof saved === 'object' ? saved : { ...presets.own[2] });
if (location.search) history.replaceState(null, '', location.pathname + location.hash);
route();
