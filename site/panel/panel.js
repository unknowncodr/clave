// Placeholder panel. Everything here is made up in the browser: no server, no network, nothing saved.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const clock = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const STEP = 2, CROWD = 168; // seconds per sample, and how many players want in
let state = 'running', cap = 200, joinRate = 60, waiting = 0, backupAt = Date.now() - 12 * 60e3, timer;
let ticks = [], crowd = [], phase = 3, cwd = [];

/* players: each one owns a block of the clover, which grows from the stem up, the lucky leaf last */
const blocks = $$('.dots rect').sort((a, b) => a.classList.contains('lucky') - b.classList.contains('lucky')
  || b.y.baseVal.value - a.y.baseVal.value || a.x.baseVal.value - b.x.baseVal.value);
const teams = ['North', 'East', 'South', 'West'];
function join(ago = 0) {
  const used = new Set(crowd.map(p => p.id)); let id = 1; while (used.has(id)) id++;
  const p = { id, name: 'player_' + String(id).padStart(3, '0'), team: teams[id % 4], ping: Math.round(rnd(12, 90)), since: Date.now() - ago };
  crowd.push(p); return p;
}
const leave = p => { crowd = crowd.filter(q => q !== p); };

async function kick(p) {
  if (!await ask(`Kick ${p.name}?`, 'They can join again straight away.', 'Kick')) return;
  leave(p); log(`${p.name} was kicked`); document.activeElement.blur(); drawPlayers(); toast(`${p.name} was kicked`);
}
function message(p) { location.hash = 'console'; setTimeout(() => { $('#line').value = `tell ${p.name} `; $('#line').focus(); }, 50); }
function drawPlayers(gentle) {
  $('#count').textContent = crowd.length; $$('.cap').forEach(e => e.textContent = cap);
  blocks.forEach((b, i) => { b.classList.toggle('in', i < crowd.length); b.classList.toggle('shut', i >= cap); });
  $('#queue').textContent = waiting ? `${waiting} waiting in the queue` : '';
  const q = $('#find').value.trim().toLowerCase(), hits = crowd.filter(p => (p.name + ' ' + p.team).toLowerCase().includes(q));
  $('#found').textContent = state !== 'running' ? 'The server is not running, so nobody is in.' : q ? `${hits.length} of ${crowd.length} players match.` : `${crowd.length} players are in.`;
  // leave the rows alone while someone is using a button in them
  if ($('#players').hidden || (gentle === true && ($('#list').contains(document.activeElement) || $('#list').matches(':hover')))) return;
  $('#list').replaceChildren(...hits.map(p => el('tr', {},
    el('td', { textContent: p.name }), el('td', { textContent: p.team }), el('td', { className: 'n', textContent: p.ping + ' ms' }),
    el('td', { className: 'n', textContent: Math.floor((Date.now() - p.since) / 60e3) + ' min' }),
    el('td', {}, el('button', { textContent: 'Message', ariaLabel: 'Message ' + p.name, onclick: () => message(p) }),
      el('button', { textContent: 'Kick', className: 'danger', ariaLabel: 'Kick ' + p.name, onclick: () => kick(p) })))));
}
blocks.forEach((b, i) => {
  b.addEventListener('pointerenter', () => { const p = crowd[i]; $('#who').textContent = p ? `${p.name}, team ${p.team}, ${p.ping} ms` : 'An empty place.'; });
  b.addEventListener('click', () => { const p = crowd[i]; if (p) { $('#find').value = p.name; location.hash = 'players'; } });
});
$('.dots').addEventListener('pointerleave', () => { $('#who').textContent = 'Each block is a place. It fills when a player joins.'; });
$('#find').addEventListener('input', drawPlayers);

/* time per tick */
const sample = () => +(9 + crowd.length * .105 + rnd(-2, 2.5) + (Math.random() < .04 ? rnd(6, 16) : 0)).toFixed(1);
let hover = null;
function drawChart() {
  const box = $('#chart'), w = box.clientWidth, h = Math.max(160, box.clientHeight), L = 34, B = 26, top = 60, n = 60, last = ticks.at(-1);
  $('#ms').textContent = last == null ? 'Not running.' : `${last} ms now.`;
  if (!w) return;
  const x = i => L + (i + n - ticks.length) / (n - 1) * (w - L - 4), y = v => 6 + (1 - v / top) * (h - B - 6);
  const grid = [0, 25, 50].map(v => `<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 50 ? '#8a5200' : '#c9ddd1'}" ${v === 50 ? 'stroke-dasharray="5 4"' : ''}/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join('');
  const line = ticks.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(Math.min(v, top)).toFixed(1)}`).join('');
  const hi = hover != null && ticks[hover] != null;
  const mark = hi ? `<line x1="${x(hover)}" x2="${x(hover)}" y1="6" y2="${y(0)}" stroke="#4a6055"/><circle cx="${x(hover)}" cy="${y(Math.min(ticks[hover], top))}" r="5" fill="#12804a" stroke="#fff" stroke-width="2"/>` : '';
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${grid}<text x="${L + 6}" y="${y(50) + 17}">Limit, 50 ms</text><text x="${L}" y="${h - 4}">2 min ago</text><text x="${w}" y="${h - 4}" text-anchor="end">Now</text><path d="${line}" fill="none" stroke="#12804a" stroke-width="2" stroke-linejoin="round"/>${mark}</svg>`;
  if (hi) {
    const s = (ticks.length - 1 - hover) * STEP;
    box.append(el('div', { className: 'tip', textContent: `${ticks[hover]} ms, ${s ? s + ' s ago' : 'now'}`, style: `left:${Math.max(80, Math.min(w - 80, x(hover)))}px` }));
  }
  if ($('details').open) $('#ticktable').replaceChildren(...ticks.map((v, i) => el('tr', {},
    el('td', { textContent: i === ticks.length - 1 ? 'Now' : (ticks.length - 1 - i) * STEP + ' s ago' }), el('td', { className: 'n', textContent: v + ' ms' }))).reverse());
}
const clampTick = i => ticks.length ? Math.max(0, Math.min(ticks.length - 1, i)) : null;
$('#chart').addEventListener('pointermove', e => { const r = $('#chart').getBoundingClientRect(); hover = clampTick(Math.round((e.clientX - r.left - 34) / (r.width - 38) * 59) - 60 + ticks.length); drawChart(); });
for (const t of ['pointerleave', 'blur']) $('#chart').addEventListener(t, () => { hover = null; drawChart(); });
$('#chart').addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); hover = clampTick((hover ?? ticks.length) + d); drawChart(); } });
$('details').addEventListener('toggle', drawChart); addEventListener('resize', drawChart);

const bar = (s, pct) => { $(s).style.width = pct + '%'; $(s).classList.toggle('high', pct > 88); };
function drawLoad() {
  const on = state === 'running', mem = on ? 14 + crowd.length * .09 : 0, cpu = on ? Math.min(100, (ticks.at(-1) || 0) * 2) : 0;
  bar('#mem', mem / 64 * 100); $('#memt').textContent = `${mem.toFixed(0)} of 64 GB`;
  bar('#cpu', cpu); $('#cput').textContent = `${cpu.toFixed(0)}%`;
}
function drawAttention() {
  const mins = Math.floor((Date.now() - backupAt) / 60e3), items = [];
  const add = (text, href, go, warn) => items.push(el('li', {}, el('span', { textContent: text, className: warn ? 'warn' : '' }), el('a', { href, textContent: go })));
  if (state === 'stopped') add('The server is stopped. Nobody can join.', '#console', 'See the log', true);
  if (ticks.at(-1) > 50) add('The game is running slowly.', '#console', 'See the log', true);
  if (waiting) add(`The server is full and ${waiting} are waiting.`, '#settings', 'Player limit', true);
  add(mins ? `Last backup was ${mins} min ago.` : 'Last backup was just now.', '#backups', 'Backups', mins > 60);
  if (phase < phases.length - 1) add(`Phase: ${phases[phase][0].toLowerCase()}. Next: ${phases[phase + 1][0].toLowerCase()}.`, '#plan', 'Event plan');
  else add('The event has ended. Your report is ready.', '../report/', 'See the report');
  if (planned.length) add(`Next planned message at ${planned[0][0]}.`, '#plan', 'Event plan');
  // don't rebuild links under someone's keyboard focus
  if (!$('#attention').contains(document.activeElement)) $('#attention').replaceChildren(...items);
}

/* power */
function setState(s) {
  state = s; const e = $('#state');
  e.className = 'state ' + ({ running: '', stopped: 'off' }[s] ?? 'wait');
  e.textContent = { running: 'Running', stopped: 'Stopped', starting: 'Starting', stopping: 'Stopping' }[s];
  $('#start').disabled = s !== 'stopped'; $('#stop').disabled = $('#restart').disabled = s !== 'running';
  all();
}
function up() { setState('starting'); log('Starting server'); clearTimeout(timer); timer = setTimeout(() => { log('Server is ready'); setState('running'); }, 2000); }
function down(then) {
  setState('stopping'); log('Saving the world before stopping'); clearTimeout(timer);
  timer = setTimeout(() => { crowd = []; ticks = []; waiting = 0; hover = null; log('Server stopped'); setState('stopped'); then?.(); }, 1500);
}
$('#start').onclick = up;
$('#stop').onclick = async () => { if (await ask('Stop the server?', `${crowd.length} players will be disconnected. The world is saved first.`, 'Stop server')) down(); };
$('#restart').onclick = async () => { if (await ask('Restart the server?', `${crowd.length} players will be disconnected and can join again when it is back.`, 'Restart')) down(up); };

/* console */
function log(text, cls = '') {
  const box = $('#log'), end = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.append(el('div', { className: cls, textContent: `[${clock(new Date())}] ${text}` }));
  $('#latest').prepend(el('li', { textContent: text.replace(/^> /, 'Command: ') })); while ($('#latest').childElementCount > 14) $('#latest').lastChild.remove();
  while (box.childElementCount > 300) box.firstChild.remove();
  if (end) box.scrollTop = box.scrollHeight;
}
$('#cmd').onsubmit = e => {
  e.preventDefault(); const t = $('#line').value.trim(); if (!t) return;
  $('#line').value = ''; log('> ' + t, 'me');
  const [c, ...rest] = t.split(/\s+/), arg = rest.join(' ');
  if (c === 'help') log('Sample commands: help, list, say <message>, tell <player> <message>, stop');
  else if (state !== 'running') log('The server is not running', 'warn');
  else if (c === 'stop') $('#stop').click();
  else if (c === 'list') log(`${crowd.length} of ${cap} players online`);
  else if (c === 'say' && arg) log('[Everyone] ' + arg);
  else if (c === 'tell' && rest.length > 1) crowd.some(p => p.name === rest[0]) ? log(`[To ${rest[0]}] ${rest.slice(1).join(' ')}`) : log(`${rest[0]} is not online`, 'warn');
  else log(`Unknown or unfinished command: ${t}. Try help`, 'warn');
  $('#log').scrollTop = $('#log').scrollHeight;
};

/* event plan */
const phases = [['Setup', 'Days before'], ['Rehearsal', 'The day before'], ['Doors open', 'Players join in turn'], ['Live', 'The event itself'], ['Ended', 'Save and hand over']];
function drawPlan() {
  $('#phases').replaceChildren(...phases.map(([a, b], i) => el('li', { className: i < phase ? 'done' : i === phase ? 'on' : '' }, el('b', { textContent: a }), el('span', { textContent: i < phase ? 'Done' : i === phase ? 'Now' : b }))));
  const end = phase === phases.length - 1;
  $('#next').textContent = end ? 'Event has ended' : `Go to: ${phases[phase + 1][0].toLowerCase()}`; $('#next').disabled = end;
}
$('#next').onclick = async () => {
  const to = phases[phase + 1][0].toLowerCase();
  if (await ask(`Go to ${to}?`, "Everyone on the server is told. You can't go back a phase.", 'Go')) { phase++; log('Event phase: ' + to); drawPlan(); drawAttention(); toast(`The event is now: ${to}`); }
};
['Map is generated in advance', 'Start was rehearsed with a full crowd', 'Backup is made and a restore is tested', 'Staff can sign in to the panel'].forEach((t, i) => $('#checks').append(el('label', {}, el('input', { type: 'checkbox', checked: i !== 2 }), t)));
/* messages planned for later: sent to everyone at their time, while the page is open */
const planned = [['19:55', 'The opening starts in five minutes'], ['21:30', 'Last call for team registration']];
function drawPlanned() {
  planned.sort((a, b) => a[0].localeCompare(b[0]));
  $('#planned').replaceChildren(...planned.map((p, i) => el('li', {}, el('b', { textContent: p[0] }), el('span', { textContent: p[1] }),
    el('button', { type: 'button', className: 'link', textContent: 'Remove', ariaLabel: `Remove the message at ${p[0]}`, onclick: () => { planned.splice(i, 1); drawPlanned(); drawAttention(); } }))),
    ...(planned.length ? [] : [el('li', { className: 'muted', textContent: 'Nothing planned.' })]));
}
$('#plan-msg').onsubmit = e => { e.preventDefault(); planned.push([$('#ptime').value, $('#ptext').value.trim()]); $('#ptext').value = ''; drawPlanned(); drawAttention(); toast(`Planned for ${$('#ptime').value}`); };
setInterval(() => {
  const hm = new Date().toTimeString().slice(0, 5);
  while (planned.length && planned[0][0] === hm) { const [, t] = planned.shift(); if (state === 'running') log('[Everyone] ' + t); drawPlanned(); drawAttention(); }
}, 15000);

$('#say').onsubmit = e => {
  e.preventDefault(); const t = $('#msg').value.trim(); if (!t) return;
  if (state !== 'running') return toast('The server is not running, so nobody would see it');
  log('[Everyone] ' + t); $('#msg').value = ''; toast(`Sent to ${crowd.length} players`);
};

/* files */
const root = { config: { 'server.conf': '# Sample file\nplayer-limit = 200\nview-distance = 8\ninvited-only = true\n', 'queue.conf': '# Sample file\njoins-per-minute = 60\n' }, mods: { 'sample-mod-a.jar': null, 'sample-mod-b.jar': null }, world: { 'map.dat': null }, 'notes.txt': 'Opening ceremony is at the main gate.\n' };
let editing = null;
const here = () => cwd.reduce((d, k) => d[k], root);
function drawFiles() {
  const go = p => () => { cwd = p; $('#editor').hidden = true; drawFiles(); };
  $('#crumb').replaceChildren(...['Server', ...cwd].flatMap((n, i) => [i ? ' / ' : '', i === cwd.length ? n : el('button', { className: 'link', textContent: n, onclick: go(cwd.slice(0, i)) })]));
  $('#tree').replaceChildren(...Object.entries(here()).map(([n, v]) => {
    const dir = v && typeof v === 'object';
    return el('tr', {}, el('td', {}, el('button', { className: 'link', textContent: dir ? n + '/' : n, onclick: dir ? go([...cwd, n]) : () => edit(n, v) })),
      el('td', { className: 'n', textContent: dir ? '' : v == null ? 'Sample' : new Blob([v]).size + ' B' }), el('td', { textContent: dir ? '' : 'Today' }));
  }));
}
function edit(n, v) {
  if (v == null) return toast("This file can't be edited as text");
  editing = [here(), n]; $('#edname').textContent = n; $('#text').value = v; $('#editor').hidden = false; $('#text').focus();
}
$('#editor').onsubmit = e => { e.preventDefault(); editing[0][editing[1]] = $('#text').value; drawFiles(); toast(`${editing[1]} is saved on this page only`); };
$('#close').onclick = () => { $('#editor').hidden = true; };

/* backups */
const saves = [[backupAt, 'Automatic', 4.2], [backupAt - 60 * 60e3, 'Automatic', 4.1], [backupAt - 26 * 3600e3, 'Before rehearsal', 3.8]];
async function restore(when) {
  if (!await ask('Restore this backup?', `The world goes back to ${when}. Everything built since then is lost, and players are disconnected.`, 'Restore')) return;
  log(`Restoring the backup from ${when}`);
  if (state === 'running') down(up); else toast('Restored. Start the server when you are ready');
}
function drawSaves() {
  $('#saves').replaceChildren(...saves.map(([t, why, gb]) => {
    const when = new Date(t).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    return el('tr', {}, el('td', { textContent: when }), el('td', { textContent: why }), el('td', { className: 'n', textContent: gb + ' GB' }),
      el('td', {}, el('button', { textContent: 'Download', onclick: () => toast('Downloading is a placeholder for now') }),
        el('button', { textContent: 'Restore', className: 'danger', disabled: state === 'starting' || state === 'stopping', onclick: () => restore(when) })));
  }));
}
$('#backup').onclick = () => {
  const b = $('#backup'); b.disabled = true; b.textContent = 'Backing up';
  setTimeout(() => { backupAt = Date.now(); saves.unshift([backupAt, 'By hand', 4.3]); b.disabled = false; b.textContent = 'Back up now'; log('Backup finished'); drawSaves(); drawAttention(); toast('Backup finished'); }, 1400);
};

/* settings */
$('#set').onsubmit = e => {
  e.preventDefault(); cap = +$('#cap').value; joinRate = +$('#rate').value; if (crowd.length < cap) waiting = 0; all();
  toast(crowd.length > cap ? `Saved. The ${crowd.length - cap} players over the limit can stay until they leave` : 'Settings are saved on this page only');
};
$$('[data-soon]').forEach(b => b.onclick = () => toast(b.dataset.soon + ' is a placeholder for now'));

/* shared */
function ask(title, text, yes) {
  const d = $('#ask'); $('#askh').textContent = title; $('#askp').textContent = text; $('#asky').textContent = yes;
  d.returnValue = 'no'; d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}
let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 3200); }
function all() { drawPlayers(); drawChart(); drawLoad(); drawAttention(); drawSaves(); }
function route() {
  const ids = $$('main > section').map(s => s.id), id = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  $$('main > section').forEach(s => { s.hidden = s.id !== id; });
  $$('nav a').forEach(a => {
    const on = a.hash === '#' + id; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    if (on) a.parentNode.scrollLeft = a.offsetLeft - 40;
  });
  document.title = `${document.getElementById(id).dataset.title}: Clave panel`;
  scrollTo(0, 0); all(); if (id === 'console') $('#log').scrollTop = $('#log').scrollHeight;
}
addEventListener('hashchange', route);

/* opened from the server setup: show the server that was set up there */
if (new URLSearchParams(location.search).has('mine')) {
  let s = null; try { s = JSON.parse(localStorage.getItem('clave-setup')); } catch { /* nothing saved, keep the sample */ }
  if (s && typeof s === 'object') {
    const str = v => String(v ?? '').slice(0, 60);
    $('#ename').textContent = str(s.name) || 'Your event';
    $('#what').textContent = [s.software === 'Other' ? str(s.other) || 'Other software' : str(s.software), str(s.version), str(s.city)].join(', ');
    cap = Math.min(200, Math.max(10, Math.round(+s.players) || 200)); $('#cap').value = cap; $('#invite').checked = s.invite === true;
    const kind = { Paper: 'plugins', Folia: 'plugins', Vanilla: 'datapacks' }[s.software] || 'mods', names = str(s.list) ? String(s.list).split('\n').map(x => x.trim()).filter(Boolean).slice(0, 40) : [];
    root.config['server.conf'] = `# Sample file\nplayer-limit = ${cap}\nview-distance = 8\ninvited-only = ${s.invite === true}\nfighting = ${s.pvp === true}\nworld-border = ${+s.border || 5000}\n`;
    delete root.mods; root[kind] = Object.fromEntries(names.map(n => [n, null]));
  }
}

/* start with a busy server, then let the crowd change a little with every sample */
for (let i = 0; i < Math.round(cap * .71); i++) join(rnd(1, 90) * 60e3);
for (let i = 0; i < 60; i++) ticks.push(sample());
for (const p of crowd.slice(-9)) log(p.name + ' joined');
const wanted = Math.round(cap * .84); // a little below the limit, so lowering it shows the queue
log('Panel opened with sample data');
setInterval(() => {
  if (state !== 'running') return;
  const want = phase < 4 ? Math.min(CROWD, wanted) : 0;
  for (let i = 0; i < Math.max(1, Math.round(joinRate / 60 * STEP)) && crowd.length < Math.min(cap, want); i++) if (Math.random() < .6) log(join().name + ' joined');
  if (crowd.length && (crowd.length > want || Math.random() < .3)) { const p = pick(crowd); leave(p); log(p.name + ' left'); }
  waiting = crowd.length >= cap - 1 && want > cap ? Math.max(1, want - crowd.length) : 0;
  ticks.push(sample()); ticks = ticks.slice(-60); if (ticks.at(-1) > 45) log(`Slow tick: ${ticks.at(-1)} ms`, 'warn');
  drawPlayers(true); drawChart(); drawLoad(); drawAttention();
}, STEP * 1000);
drawPlan(); drawFiles(); drawPlanned(); setState('running'); route();
