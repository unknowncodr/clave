// The report after an event. Every number is made up, from a fixed seed so it is the same on every visit.
const rnd = seeded(2026);
const ended = new Date(); ended.setDate(ended.getDate() - 24); ended.setHours(22, 0, 0, 0);
const began = new Date(ended); began.setDate(began.getDate() - 1); began.setHours(14, 0, 0, 0);
const KEEP = 30, gone = 24; // files are kept 30 days, and 24 have passed
const FEEDBACK = 'clave-feedback';

/* the crowd: two evenings, a rush at each start and quiet nights */
const at = i => { const t = new Date(began.getTime() + i * 30 * 60e3); return `${day(t)} ${t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`; };
const halfHours = Math.round((ended - began) / (30 * 60e3)) + 1;
const players = [], ticks = [];
for (let i = 0; i < halfHours; i++) {
  const h = (14 + i / 2) % 24, evening = h >= 18 && h < 23, start = (i === 8 || i === 56), night = h >= 1 && h < 12;
  const v = night ? 4 + rnd() * 10 : evening ? 80 + rnd() * 16 : start ? 94 : 35 + rnd() * 30;
  players.push({ at: at(i), v: Math.round(Math.min(96, v)) });
  ticks.push({ at: at(i), v: +(12 + v * .2 + rnd() * 6 + (start ? 22 : 0)).toFixed(1) });
}
const peak = players.reduce((a, b) => (b.v > a.v ? b : a));
const slow = ticks.reduce((a, b) => (b.v > a.v ? b : a));
const avg = (ticks.reduce((t, p) => t + p.v, 0) / ticks.length).toFixed(1);

/* summary */
$('#unique').textContent = 96;
$('#peaknote').textContent = `At most ${peak.v} at the same time, ${peak.at}.`;
$('#figures').replaceChildren(...[
  ['Playing time', '1,240 hours, all players together'],
  ['Longest stay', '9 h 40 min, in one go'],
  ['Average tick', `${avg} ms`],
  ['Slowest moment', `${slow.v} ms, ${slow.at}`],
  ['Restarts', 'None'],
  ['Backups made', '48, every 30 minutes'],
].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))));
$('#timeline').replaceChildren(...[
  ['Rehearsal', day(new Date(began.getTime() - 864e5)), 'done'], ['Doors open', at(8), 'done'], ['Final', at(56), 'done'], ['Ended', at(halfHours - 1), 'done'], ['Files deleted', day(new Date(ended.getTime() + KEEP * 864e5)), 'soon'],
].map(([k, v, c]) => el('li', { className: c }, el('b', { textContent: k }), el('span', { className: 'muted', textContent: v }))));
let wiped = false;
function drawKeep() {
  const left = wiped ? 0 : KEEP - gone;
  $('#keepline').textContent = wiped ? 'Your files are deleted.' : `Kept ${left} more days, then deleted for good.`;
  $('#days').setAttribute('aria-label', $('#keepline').textContent);
  $('#days').replaceChildren(...Array.from({ length: KEEP }, (_, i) => el('i', { className: wiped || i < gone ? 'past' : '' })));
  $('#fileline').textContent = wiped ? 'The files are deleted. In the real service, this could not be undone.' : `Sample files. They are kept until ${day(new Date(ended.getTime() + KEEP * 864e5))}, then deleted for good.`;
  $$('#downloads button').forEach(b => { b.disabled = wiped; });
  $('#wipe').disabled = wiped;
}

/* players and speed */
const busy = players.map((p, i) => ({ ...p, i })).sort((a, b) => b.v - a.v).slice(0, 4);
$('#busy').replaceChildren(...busy.map(p => el('li', {}, el('span', { textContent: p.at }), el('b', { textContent: many(p.v, 'player') }))));
$('#teams').replaceChildren(...[['North', 25], ['East', 24], ['South', 24], ['West', 23]].map(([t, n]) => el('li', {}, el('span', { textContent: t }), el('b', { textContent: many(n, 'player') }))));
$('#notes').replaceChildren(...[
  `The slowest moment was ${slow.at}, when ${peak.v} players were in at once.`,
  'The join queue let players in at 60 a minute, so the doors opened without a crash.',
  'Nobody waited in the queue for more than 2 minutes.',
].map(t => el('li', { textContent: t })));
$('#tips').replaceChildren(...[
  'Spread the final over two areas, so the crowd does not stand in one place.',
  'Generate 1,000 more blocks of map: players reached the edge on day two.',
].map(t => el('li', { textContent: t })));

/* files */
$('#downloads').replaceChildren(...[
  ['world.zip', 'The world as it was at the end', '6.8 GB'], ['backups.zip', 'All 48 backups', '41 GB'], ['logs.zip', 'Server log, chat and the block log', '320 MB'], ['report.pdf', 'This report, to share', '2 MB'],
].map(([n, w, sz]) => el('tr', {}, el('td', { textContent: n }), el('td', { textContent: w }), el('td', { className: 'n', textContent: sz }),
  el('td', {}, el('button', { textContent: 'Download', ariaLabel: 'Download ' + n, onclick: () => toast('Downloading is a placeholder in this draft') })))));
$('#wipe').onclick = async () => {
  if (!await ask('Delete the files now?', 'The world, the backups and the logs are deleted for good. Download what you need first.', 'Delete them')) return;
  wiped = true; drawKeep(); toast('Deleted. In this draft nothing was really there');
};

/* book again: the same setup, opened in the setup page */
const again = { name: 'Winter Cup 2', software: 'Paper', version: '1.21.11', players: 100, days: 2, before: 2, city: 'Helsinki', world: 'new', border: 3000, pregen: true, pvp: true, invite: true, extras: ['queue', 'test', 'staff'] };
$('#again').href = `../setup/?s=${encodeURIComponent(JSON.stringify(again))}#review`;

/* feedback */
const saved = store.get(FEEDBACK) || {};
let stars = +saved.stars || 0;
function drawStars() {
  $('#stars').replaceChildren(...[1, 2, 3, 4, 5].map(n => el('label', { className: n <= stars ? 'on' : '' },
    el('input', { type: 'radio', name: 'stars', value: n, checked: n === stars, className: 'sr', onchange: () => { stars = n; drawStars(); $(`#stars input[value="${n}"]`).focus(); } }),
    el('span', { textContent: n, ariaHidden: 'true' }), el('span', { className: 'sr', textContent: many(n, 'block') }))));
}
$('#what-good').value = saved.good || ''; $('#what-bad').value = saved.bad || '';
$('#rate').onsubmit = e => {
  e.preventDefault();
  if (!stars) return toast('Pick from 1 to 5 blocks first');
  store.set(FEEDBACK, { stars, good: $('#what-good').value, bad: $('#what-bad').value }); toast('Thank you. In this draft it stays in your browser');
};

drawKeep(); drawStars();
let charted = false;
tabs('summary', id => {
  if (charted || (id !== 'players' && id !== 'speed')) return;
  charted = true;
  lineChart($('#pchart'), players, { max: 100, unit: ' players', table: $('#ptable') });
  lineChart($('#tchart'), ticks, { max: 60, limit: 50, limitText: 'Limit, 50 ms', unit: ' ms', table: $('#ttable') });
});
