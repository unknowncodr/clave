// Clave's own view: fleet health, incoming requests, the booking calendar and incidents.
// Every machine, customer and number here is made up. Actions only change this browser (localStorage).
const KEY = 'clave-admin';
const saved = store.get(KEY) || {};
const keep = () => store.set(KEY, { acks: [...acks], notes, maint: [...maint], reqs: reqState, incs: incidents });
const acks = new Set(saved.acks || []), maint = new Set(saved.maint || []), notes = saved.notes || {};
const ago = min => min < 60 ? `${Math.round(min)} min ago` : min < 1440 ? `${Math.round(min / 60)} h ago` : `${Math.round(min / 1440)} days ago`;
const dayAt = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const esc = t => String(t ?? '');

/* ---------------- the fleet ---------------- */
// level: 4 down, 3 critical, 2 warning, 1 planned work, 0 healthy
const LEVEL = [['Healthy', 'ok'], ['Planned work', 'maint'], ['Warning', 'warn'], ['Critical', 'crit'], ['Down', 'down']];
const AX = 'Ryzen 9 7950X3D, 16 cores, 128 GB, 2 x 1.92 TB';
const fleet = [
  { id: 'hel-a1', city: 'Helsinki', kind: 'event', who: 'Event host', cpu: 31, mem: 44, disk: 38, temp: 58, usual: { temp: 57 }, players: 0, backup: 12, up: 41, servers: ['Builders Weekend (setting up)'] },
  { id: 'hel-a2', city: 'Helsinki', kind: 'spare', who: 'Spare', cpu: 2, mem: 6, disk: 11, temp: 41, usual: { temp: 40 }, players: 0, backup: 300, up: 12, servers: [],
    issues: [{ level: 2, min: 190, text: 'Disk 2 has 14 worn-out sectors. Last week it had none.', fix: 'Ask the host to swap the disk before this machine is booked.' }] },
  { id: 'hel-a3', city: 'Helsinki', kind: 'customer', who: 'Rented: Network machine', cpu: 46, mem: 39, disk: 20, temp: 63, usual: { temp: 62 }, players: 27, backup: 8, up: 63, servers: ['Proxy', 'Lobby', 'Survival', 'Minigames', 'Modded'] },
  { id: 'hel-a4', city: 'Helsinki', kind: 'event', who: 'Event host', cpu: 18, mem: 30, disk: 71, temp: 55, usual: { temp: 55 }, players: 0, backup: 52, up: 19, servers: ['Winter Cup files (kept 6 more days)'],
    issues: [{ level: 2, min: 52, text: 'The last backup failed: the backup storage is full.', fix: 'Delete files from finished events that are past their 30 days, or add storage.' }] },
  { id: 'hel-a5', city: 'Helsinki', kind: 'customer', who: 'Rented: Skyblock Network', cpu: 64, mem: 58, disk: 44, temp: 84, usual: { temp: 61 }, players: 88, backup: 22, up: 102, servers: ['Proxy', 'Hub', 'Skyblock 1', 'Skyblock 2'],
    issues: [{ level: 2, min: 35, text: 'Processor at 84 °C. It usually runs at 61 °C with the same load.', fix: 'A fan may have failed. Ask the host to check it in the next quiet hour.' }] },
  { id: 'hel-a6', city: 'Helsinki', kind: 'event', who: 'Event host', cpu: 3, mem: 8, disk: 15, temp: 44, usual: { temp: 44 }, players: 0, backup: 120, up: 7, servers: [],
    issues: [{ level: 1, min: -2880, text: 'System update planned for Sunday 05:00.', fix: 'Nothing booked then. Check again on Saturday.' }] },
  { id: 'hel-a7', city: 'Helsinki', kind: 'event', who: 'Event host', live: 'Spring Civilization', cpu: 92, mem: 71, disk: 33, temp: 76, usual: { temp: 70, tick: 28 }, players: 142, backup: 6, up: 9, servers: ['Spring Civilization (live)'],
    issues: [{ level: 3, min: 4, text: 'Time per tick is 61 ms on Spring Civilization. It is usually 28 ms.', fix: 'Open the lag finder in the panel. If a farm or a crowd is the cause, warn the organiser before lowering view distance.' }] },
  { id: 'hel-a8', city: 'Helsinki', kind: 'customer', who: 'Rented: Modpack Club', cpu: 38, mem: 61, disk: 52, temp: 60, usual: { temp: 61 }, players: 31, backup: 14, up: 55, servers: ['ATM pack', 'Creative'] },
  { id: 'fsn-b1', city: 'Germany', kind: 'customer', who: 'Rented: Survival Friends', cpu: 41, mem: 96, disk: 37, temp: 62, usual: { temp: 60, mem: 70 }, players: 54, backup: 31, up: 88, servers: ['Proxy', 'Survival', 'Events'],
    issues: [{ level: 2, min: 70, text: 'Memory at 96 %. It is usually around 70 %.', fix: 'Probably a plugin keeping old data. Tell the customer, and suggest a restart of Survival tonight.' }] },
  { id: 'fsn-b2', city: 'Germany', kind: 'customer', who: 'Rented: PvP Arena', cpu: 0, mem: 0, disk: 0, temp: 0, usual: { temp: 59 }, players: 0, backup: 410, up: 0, servers: ['Proxy', 'Arena', 'Practice'], down: true,
    issues: [{ level: 4, min: 6, text: 'Not answering for 6 minutes. The network to the machine is fine.', fix: 'Try a remote restart. If it stays down, open a hardware ticket with the host and tell the customer.' }] },
  { id: 'fsn-b3', city: 'Germany', kind: 'event', who: 'Event host', cpu: 9, mem: 12, disk: 18, temp: 47, usual: { temp: 48 }, players: 0, backup: 60, up: 23, servers: [],
    issues: [{ level: 2, min: 1440 * 9, text: 'Its security certificate for the panel runs out in 9 days.', fix: 'Renewal should be automatic. Check why it has not renewed yet.' }] },
  { id: 'fsn-b4', city: 'Germany', kind: 'spare', who: 'Spare', cpu: 1, mem: 5, disk: 9, temp: 39, usual: { temp: 40 }, players: 0, backup: 600, up: 30, servers: [] },
];
fleet.forEach(f => { f.issues = f.issues || []; });
const level = f => f.issues.reduce((t, i) => Math.max(t, maint.has(f.id) && i.level < 4 ? 1 : i.level), maint.has(f.id) ? 1 : 0);
const worst = f => [...f.issues].sort((a, b) => b.level - a.level)[0];
const unacked = f => f.issues.some(i => i.level >= 2 && !acks.has(f.id + i.text));
const score = f => level(f) * 1e7 + (f.live ? 5e6 : 0) + (unacked(f) ? 2e6 : 0) + (worst(f) ? Math.max(0, 1e5 - Math.abs(worst(f).min)) : 0);
const pctCell = (v, high, usual, unit = ' %') => {
  const td = el('td', { className: 'n' + (v >= high ? ' hot' : '') });
  td.append(el('span', { className: 'gauge' }, el('i', { style: `width:${Math.min(100, v)}%` })), el('span', { textContent: `${v}${unit}` }));
  if (usual && v - usual > 15) td.append(el('small', { textContent: `usually ${usual}${unit}` }));
  return td;
};
const statusTag = f => { const [t, c] = LEVEL[level(f)]; return el('span', { className: 'st ' + c }, el('i', { ariaHidden: 'true' }), t); };

for (const c of [...new Set(fleet.map(f => f.city))]) $('#fcity').append(el('option', { value: c, textContent: c }));
function drawFleet() {
  const q = $('#fq').value.trim().toLowerCase(), kind = $('#fkind').value, city = $('#fcity').value, bad = $('#fbad').checked;
  const list = fleet.filter(f => (!kind || f.kind === kind) && (!city || f.city === city) && (!bad || level(f) >= 2) && (!q || [f.id, f.who, f.live, ...f.issues.map(i => i.text)].join(' ').toLowerCase().includes(q))).sort((a, b) => score(b) - score(a));
  const counts = [0, 0, 0, 0, 0]; fleet.forEach(f => counts[level(f)]++);
  $('#tiles').replaceChildren(...[4, 3, 2, 1, 0].map(l => el('button', { type: 'button', className: 'tile ' + LEVEL[l][1] + (counts[l] ? '' : ' none'), onclick: () => { $('#fbad').checked = l >= 2; $('#fq').value = ''; drawFleet(); } },
    el('b', { textContent: counts[l] }), el('span', {}, el('i', { ariaHidden: 'true' }), LEVEL[l][0]))));
  const players = fleet.reduce((t, f) => t + f.players, 0), problems = counts[4] + counts[3] + counts[2];
  $('#fleetline').textContent = `${many(fleet.length, 'machine')}, ${many(players, 'player')} online. ${problems ? many(problems, 'machine') + ' need' + (problems === 1 ? 's' : '') + ' looking at.' : 'Nothing needs looking at.'}`;
  $('#nfleet').textContent = problems || ''; $('#nfleet').title = problems ? `${problems} with problems` : '';
  $('#updated').textContent = `Updated ${new Date().toLocaleTimeString('en-GB')}`;
  $('#fbody').replaceChildren(...list.map(f => {
    const w = worst(f), tr = el('tr', { className: 'lv' + level(f) + (w && acks.has(f.id + w.text) ? ' acked' : '') },
      el('td', {}, statusTag(f)),
      el('td', {}, el('button', { type: 'button', className: 'link mname', textContent: f.id, onclick: () => openMachine(f) }), el('small', { textContent: `${f.city}. ${f.live ? 'Live: ' + f.live : f.who}` })),
      el('td', { className: 'problem' }, w ? el('span', { textContent: (w.level === 1 ? '' : `${ago(w.min)}: `) + w.text }) : el('span', { className: 'muted', textContent: 'Nothing unusual' }), w && acks.has(f.id + w.text) ? el('small', { textContent: 'Seen by you' }) : ''),
      ...(f.down ? [el('td', { className: 'n muted', colSpan: 4, textContent: 'No data while it is down' })] : [pctCell(f.cpu, 90), pctCell(f.mem, 90, f.usual.mem), pctCell(f.disk, 85), pctCell(f.temp, 80, f.usual.temp, ' °C')]),
      el('td', { className: 'n', textContent: f.players || '' }),
      el('td', { className: f.backup > 60 * 6 ? 'old' : '', textContent: ago(f.backup) }));
    return tr;
  }), ...(list.length ? [] : [el('tr', {}, el('td', { colSpan: 9, className: 'muted', textContent: 'No machine matches.' }))]));
}
for (const id of ['fq', 'fkind', 'fcity', 'fbad']) $('#' + id).addEventListener('input', drawFleet);

/* one machine, in a side panel */
function openMachine(f) {
  $('#dh').textContent = f.id;
  const rnd = seeded(f.id.charCodeAt(4) * 31 + f.id.length), pts = Array.from({ length: 25 }, (_, i) => ({ at: i === 24 ? 'Now' : `${24 - i} h ago`, v: f.down && i > 22 ? 0 : Math.round(Math.max(0, Math.min(100, f.cpu * (.6 + rnd() * .5) + (i > 20 ? (f.cpu - 30) * .4 : 0)))) }));
  const body = el('div', { className: 'mdetail' },
    el('p', {}, statusTag(f), ' ', el('span', { className: 'muted', textContent: `${f.city}. ${f.who}. ${AX}. Up for ${f.up} days.` })),
    el('h3', { textContent: 'Problems' }),
    el('ul', { className: 'rows' }, ...(f.issues.length ? f.issues.map(i => el('li', { className: 'issue' },
      el('div', {}, el('b', { textContent: i.text }), el('p', { className: 'muted', textContent: 'What to do: ' + i.fix })),
      i.level >= 2 ? el('button', { type: 'button', textContent: acks.has(f.id + i.text) ? 'Seen' : 'Mark as seen', disabled: acks.has(f.id + i.text), onclick: e => { acks.add(f.id + i.text); keep(); e.target.textContent = 'Seen'; e.target.disabled = true; drawFleet(); } }) : '')) : [el('li', { className: 'muted', textContent: 'Nothing unusual.' })])),
    el('h3', { textContent: 'Processor, last 24 hours' }),
    el('div', { className: 'chart', id: 'mchart', role: 'group', ariaLabel: 'Processor use over the last 24 hours. Use the left and right arrow keys to read values.' }),
    el('h3', { textContent: 'On it' }),
    el('ul', { className: 'rows' }, ...(f.servers.length ? f.servers.map(s => el('li', { textContent: s })) : [el('li', { className: 'muted', textContent: 'Nothing.' })])),
    el('h3', { textContent: 'Actions' }),
    el('p', { className: 'act' },
      el('button', { type: 'button', textContent: maint.has(f.id) ? 'End planned work' : 'Start planned work', onclick: () => { maint.has(f.id) ? maint.delete(f.id) : maint.add(f.id); keep(); drawFleet(); drawCalendar(); $('#drawer').close(); toast(maint.has(f.id) ? `${f.id} is marked as under planned work` : `${f.id} is back in service`); } }),
      el('button', { type: 'button', textContent: 'Move servers away', disabled: !f.servers.length || f.kind === 'customer', onclick: () => toast('Moving servers is a placeholder in this draft') }),
      el('button', { type: 'button', className: 'danger', textContent: 'Restart the machine', onclick: async () => { $('#drawer').close(); if (await ask(`Restart ${f.id}?`, `${f.players ? many(f.players, 'player') + ' will be disconnected. ' : ''}${f.kind === 'customer' ? 'Tell the customer first.' : ''} In this draft nothing restarts.`, 'Restart')) toast(`${f.id} would restart now`); } })),
    el('label', { className: 'notes' }, el('span', { textContent: 'Notes for the team' }), el('textarea', { rows: 3, value: notes[f.id] || '', oninput: e => { notes[f.id] = e.target.value; keep(); } })));
  $('#dbody').replaceChildren(body);
  $('#drawer').showModal();
  lineChart($('#mchart'), pts, { max: 100, limit: 90, limitText: 'Busy, 90 %', unit: ' %' });
}

/* a little movement every few seconds, so it feels live */
const jitter = seeded(99);
setInterval(() => {
  for (const f of fleet) if (!f.down) {
    f.cpu = Math.max(1, Math.min(99, Math.round(f.cpu + (jitter() - .5) * 6)));
    f.temp = Math.max(35, Math.round(f.temp + (jitter() - .5) * 2));
    if (f.players) f.players = Math.max(1, Math.round(f.players + (jitter() - .5) * 4));
    f.backup += 5 / 60;
  }
  if (!$('#fleet').hidden && !$('#drawer').open) drawFleet();
}, 5000);

/* ---------------- requests ---------------- */
const STAGES = [['new', 'New'], ['waiting', 'Waiting for them'], ['offer', 'Offer sent'], ['booked', 'Booked'], ['declined', 'Declined']];
const sampleReqs = [
  { id: 'r1', name: 'Nations at War', who: 'org@nations.example', soft: 'Fabric', ver: '1.21.1', players: 200, start: 9, days: 3, before: 3, city: 'Helsinki', extras: ['Join queue', 'Load test', 'Voice chat', 'Block log'], got: 25, stage: 'new' },
  { id: 'r2', name: 'School Build Day', who: 'teacher@school.example', soft: 'Paper', ver: '26.3', players: 40, start: 5, days: 1, before: 1, city: 'Helsinki', extras: ['Staff tools'], got: 190, stage: 'new' },
  { id: 'r3', name: 'Folia Frontier', who: 'admin@frontier.example', soft: 'Folia', ver: '26.2', players: 180, start: 16, days: 7, before: 2, city: 'Germany', extras: ['Join queue', 'Load test'], got: 600, stage: 'new' },
  { id: 'r4', name: 'Creator Cup', who: 'team@creatorcup.example', soft: 'Paper', ver: '1.21.11', players: 120, start: 20, days: 2, before: 2, city: 'New York', extras: ['Join queue', 'Staff tools'], got: 1500, stage: 'waiting' },
  { id: 'r5', name: 'Builders Weekend', who: 'hello@builders.example', soft: 'Paper', ver: '26.3', players: 80, start: 12, days: 2, before: 2, city: 'Germany', extras: ['Extra backups'], got: 4000, stage: 'booked', machine: 'hel-a1' },
  { id: 'r6', name: 'Speedrun Night', who: 'runs@speed.example', soft: 'Vanilla', ver: '26.4', players: 60, start: 3, days: 1, before: 0, city: 'Helsinki', extras: [], got: 5200, stage: 'declined' },
];
const mine = store.get('clave-request');
if (mine && mine.setup) {
  const s = mine.setup, startIn = s.start ? Math.round((new Date(s.start + 'T12:00:00') - dayAt(0)) / 864e5) : null;
  sampleReqs.unshift({ id: 'mine', name: esc(s.name).slice(0, 40) || 'Your request', who: 'Sent from this browser', soft: s.software === 'Other' ? esc(s.other).slice(0, 30) || 'Other' : esc(s.software), ver: esc(s.version), players: +s.players || 100, start: startIn, days: +s.days || 2, before: +s.before || 0, city: esc(s.city) || 'Helsinki', extras: (s.extras || []).map(e => ({ queue: 'Join queue', test: 'Load test', voice: 'Voice chat', log: 'Block log', staff: 'Staff tools', backup: 'Extra backups' })[e]).filter(Boolean), got: Math.max(1, (Date.now() - (+mine.sent || Date.now())) / 60e3), stage: 'new', yours: true });
}
const reqState = saved.reqs || {};
const reqs = sampleReqs.map(r => ({ ...r, ...(reqState[r.id] || {}), msgs: (reqState[r.id] && reqState[r.id].msgs) || [] }));
const setReq = (r, patch) => { Object.assign(r, patch); reqState[r.id] = { stage: r.stage, machine: r.machine, msgs: r.msgs, offer: r.offer }; keep(); };
let showStage = 'new', openReq = null;

const EARLY = { Paper: ['26.4'], Folia: ['26.2'], Forge: ['26.4'], NeoForge: ['26.4'] };
function reqChecks(r) {
  const c = [];
  if ((EARLY[r.soft] || []).includes(r.ver)) c.push(['bad', `${r.soft} ${r.ver} is only an early build. Suggest another version.`]);
  if (r.soft === 'Folia') c.push(['warn', 'Folia needs a machine with 16 real cores, and only loads plugins marked for Folia.']);
  if (r.players >= 150) c.push(['warn', `${r.players} players: needs a load test on the exact setup before we promise it.`]);
  if (r.city !== 'Helsinki') c.push(['warn', `${r.city} is not open yet. Offer Helsinki${r.city === 'Germany' ? ' or Falkenstein once it opens' : ''}, or a monthly machine there.`]);
  if (r.start == null) c.push(['warn', 'No date yet. Ask which days suit them.']);
  else if (r.start - r.before < 2) c.push(['bad', `Setup would start in ${Math.max(0, r.start - r.before)} days. Too soon to rehearse properly.`]);
  if (!r.before) c.push(['bad', 'No day to set up and rehearse.']);
  if (!c.length) c.push(['ok', 'Nothing stands out. It can be offered as asked.']);
  return c;
}
function freeMachine(r) {
  if (r.start == null) return null;
  const from = r.start - r.before, to = r.start + r.days - 1;
  return fleet.find(f => f.kind === 'event' && f.city === 'Helsinki' && level(f) < 3 && !maint.has(f.id) && !bookings().some(b => b.m === f.id && b.to >= from && b.from <= to));
}
function drawRequests() {
  const counts = Object.fromEntries(STAGES.map(([k]) => [k, reqs.filter(r => r.stage === k).length]));
  $('#nreq').textContent = counts.new || '';
  $('#rfilters').replaceChildren(...STAGES.map(([k, t]) => el('button', { type: 'button', ariaPressed: String(k === showStage), textContent: `${t} ${counts[k]}`, onclick: () => { showStage = k; openReq = null; drawRequests(); } })));
  const list = reqs.filter(r => r.stage === showStage).sort((a, b) => (a.start ?? 999) - (b.start ?? 999));
  if (!openReq || openReq.stage !== showStage) openReq = list[0] || null;
  $('#rlist').replaceChildren(...list.map(r => el('li', {}, el('button', { type: 'button', className: 'ritem' + (r === openReq ? ' on' : ''), onclick: () => { openReq = r; drawRequests(); } },
    el('span', { className: 'top' }, el('b', { textContent: r.name }), r.yours ? el('span', { className: 'tag', textContent: 'From this browser' }) : '', reqChecks(r).some(c => c[0] === 'bad') ? el('span', { className: 'tag wait', textContent: 'Needs care' }) : ''),
    el('span', { className: 'muted', textContent: `${r.soft} ${r.ver}, ${r.players} players, ${r.city}` }),
    el('span', { className: 'muted small', textContent: `${r.start == null ? 'No date' : 'Starts ' + day(dayAt(r.start))}. Came in ${ago(r.got)}.` })))),
    ...(list.length ? [] : [el('li', { className: 'muted empty', textContent: 'Nothing here.' })]));
  drawRequest();
}
function drawRequest() {
  const r = openReq, box = $('#rdetail');
  if (!r) return box.replaceChildren(el('p', { className: 'muted', textContent: 'Pick a request on the left.' }));
  const m = r.machine || freeMachine(r)?.id;
  box.replaceChildren(
    el('div', { className: 'head' }, el('div', {}, el('h2', { textContent: r.name }), el('p', { className: 'muted', textContent: `${r.who}. Came in ${ago(r.got)}.` })), el('span', { className: 'tag ' + (r.stage === 'declined' ? 'off' : r.stage === 'booked' ? '' : 'wait'), textContent: STAGES.find(s => s[0] === r.stage)[1] })),
    el('dl', { className: 'facts' }, ...[['Software', `${r.soft} ${r.ver}`], ['Players', `Up to ${r.players}`], ['Dates', r.start == null ? 'To be agreed' : `${day(dayAt(r.start))}, ${many(r.days, 'day')}, ${r.before ? many(r.before, 'day') + ' to set up before' : 'no setup days'}`], ['Place', r.city], ['Extras', r.extras.join(', ') || 'None']]
      .map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))),
    el('h3', { textContent: 'Checked for you' }),
    el('ul', { className: 'checks' }, ...reqChecks(r).map(([c, t]) => el('li', { className: c }, el('i', { ariaHidden: 'true' }), t))),
    el('h3', { textContent: 'Machine' }),
    el('p', { textContent: r.machine ? `Booked on ${r.machine}.` : m ? `${m} is free for the setup and event days.` : r.start == null ? 'Pick one when the dates are known.' : 'No Helsinki event host is free on those days. Look at the calendar.' }),
    el('h3', { textContent: 'Messages' }),
    el('ul', { className: 'thread' }, ...(r.msgs.length ? r.msgs.map(([who, t]) => el('li', { className: who }, el('b', { textContent: who === 'us' ? 'Clave' : 'Them' }), el('span', { textContent: t }))) : [el('li', { className: 'muted', textContent: 'No messages yet.' })])),
    ...(r.stage === 'booked' || r.stage === 'declined' ? [] : [el('form', { className: 'reply', onsubmit: e => { e.preventDefault(); const t = e.target.elements.msg.value.trim(); if (!t) return; setReq(r, { msgs: [...r.msgs, ['us', t]], stage: r.stage === 'new' ? 'waiting' : r.stage }); toast('Sent. In this draft nobody gets it'); showStage = r.stage; drawRequests(); } },
      el('label', { className: 'sr', htmlFor: 'msg', textContent: 'Message' }),
      el('textarea', { id: 'msg', name: 'msg', rows: 3, placeholder: 'Write to them' }),
      el('div', { className: 'quick' }, ...['Which days suit you?', 'Could you use version 26.3 instead?', 'Helsinki opens first. Would that work for your players?'].map(t => el('button', { type: 'button', className: 'link', textContent: t, onclick: () => { $('#msg').value = t; $('#msg').focus(); } }))),
      el('p', { className: 'act' },
        el('button', { textContent: 'Send message' }),
        el('button', { type: 'button', className: 'main', textContent: r.stage === 'offer' ? 'They accepted: book it' : 'Send offer', disabled: r.stage === 'offer' && !m, onclick: async () => {
          if (r.stage === 'offer') { setReq(r, { stage: 'booked', machine: m }); toast(`Booked on ${m}`); showStage = 'booked'; drawRequests(); drawCalendar(); return; }
          if (await ask(`Send an offer to ${r.name}?`, 'The price is a placeholder in this draft.', 'Send the offer', true)) { setReq(r, { stage: 'offer', msgs: [...r.msgs, ['us', 'Here is your offer. Price: to be set.']] }); toast('Offer sent. In this draft nobody gets it'); showStage = 'offer'; drawRequests(); }
        } }),
        el('button', { type: 'button', className: 'danger', textContent: 'Decline', onclick: async () => { if (await ask(`Decline ${r.name}?`, 'They are told we cannot host it, with the reason you wrote in the message box.', 'Decline')) { setReq(r, { stage: 'declined', msgs: [...r.msgs, ['us', $('#msg').value.trim() || 'Sorry, we cannot host this one.']] }); showStage = 'declined'; drawRequests(); } } })))]));
}

/* ---------------- calendar ---------------- */
const DAYS = 28;
const baseBookings = [
  { m: 'hel-a7', from: -3, to: -1, kind: 'setup', what: 'Spring Civilization setup' }, { m: 'hel-a7', from: 0, to: 1, kind: 'event', what: 'Spring Civilization' },
  { m: 'hel-a1', from: 10, to: 11, kind: 'setup', what: 'Builders Weekend setup' }, { m: 'hel-a1', from: 12, to: 13, kind: 'event', what: 'Builders Weekend' },
  { m: 'hel-a4', from: 15, to: 15, kind: 'setup', what: 'Club night setup' }, { m: 'hel-a4', from: 16, to: 16, kind: 'event', what: 'Club night' },
  { m: 'fsn-b3', from: 21, to: 22, kind: 'setup', what: 'Charity stream setup' }, { m: 'fsn-b3', from: 23, to: 25, kind: 'event', what: 'Charity stream' },
];
function bookings() {
  const b = [...baseBookings];
  for (const f of fleet) if (f.kind === 'customer') b.push({ m: f.id, from: -30, to: 60, kind: 'rent', what: f.who.replace('Rented: ', '') + ', monthly' });
  b.push({ m: 'hel-a6', from: (7 - new Date().getDay()) % 7, to: (7 - new Date().getDay()) % 7, kind: 'maint', what: 'System update' });
  for (const id of maint) b.push({ m: id, from: 0, to: 0, kind: 'maint', what: 'Planned work' });
  for (const r of (typeof reqs === 'undefined' ? [] : reqs)) if (r.stage === 'booked' && r.machine && r.start != null && r.id !== 'r5') {
    if (r.before) b.push({ m: r.machine, from: r.start - r.before, to: r.start - 1, kind: 'setup', what: r.name + ' setup' });
    b.push({ m: r.machine, from: r.start, to: r.start + r.days - 1, kind: 'event', what: r.name });
  }
  return b;
}
function drawCalendar() {
  const b = bookings(), head = el('tr', {}, el('th', { textContent: 'Machine' }), ...Array.from({ length: DAYS }, (_, i) => { const d = dayAt(i); return el('th', { className: 'd' + (i === 0 ? ' today' : '') + ([0, 6].includes(d.getDay()) ? ' we' : ''), textContent: d.getDate(), title: day(d) }); }));
  $('#cal').replaceChildren(el('thead', {}, head), el('tbody', {}, ...fleet.map(f => el('tr', {},
    el('th', {}, el('span', { textContent: f.id }), el('small', { textContent: f.kind === 'customer' ? 'Customer' : f.kind === 'spare' ? 'Spare' : 'Event host' })),
    ...Array.from({ length: DAYS }, (_, i) => {
      const hit = b.filter(x => x.m === f.id && x.from <= i && x.to >= i).sort((x, y) => (y.kind === 'maint') - (x.kind === 'maint'))[0];
      return el('td', { className: hit ? hit.kind : '', title: `${f.id}, ${day(dayAt(i))}: ${hit ? hit.what : 'free'}` }, el('span', { className: 'sr', textContent: hit ? hit.what : 'free' }));
    })))));
  const freeHosts = fleet.filter(f => f.kind === 'event' && !b.some(x => x.m === f.id && x.to >= 0 && x.from <= 13)).map(f => f.id);
  $('#calnote').textContent = `Event hosts free for the next two weeks: ${freeHosts.join(', ') || 'none'}. Hover over a day to see what is booked.`;
}

/* ---------------- incidents ---------------- */
const incidents = saved.incs || [
  { id: 'i1', title: 'PvP Arena machine not answering', open: true, start: 6, where: 'fsn-b2', updates: [['internal', 6, 'Alert: fsn-b2 stopped answering. Network is fine.']] },
  { id: 'i2', title: 'Slow ticks on Spring Civilization', open: true, start: 4, where: 'hel-a7', updates: [['internal', 4, 'Tick time doubled after the final opened. Watching.']] },
  { id: 'i3', title: 'Backups delayed in Helsinki', open: false, start: 2880, where: 'hel-a4', updates: [['public', 2880, 'Backups in Helsinki are running late. Servers are not affected.'], ['public', 2700, 'Fixed. Backups are on time again.']] },
];
let openInc = incidents[0];
function drawIncidents() {
  $('#ninc').textContent = incidents.filter(i => i.open).length || '';
  $('#ilist').replaceChildren(...[...incidents].sort((a, b) => b.open - a.open || a.start - b.start).map(i => el('li', {}, el('button', { type: 'button', className: 'ritem' + (i === openInc ? ' on' : ''), onclick: () => { openInc = i; drawIncidents(); } },
    el('span', { className: 'top' }, el('b', { textContent: i.title }), el('span', { className: 'tag ' + (i.open ? 'wait' : 'off'), textContent: i.open ? 'Open' : 'Solved' })),
    el('span', { className: 'muted small', textContent: `${i.where}. Started ${ago(i.start)}.` })))));
  const i = openInc, box = $('#idetail');
  if (!i) return box.replaceChildren();
  const pub = i.updates.filter(u => u[0] === 'public');
  box.replaceChildren(
    el('div', { className: 'head' }, el('h2', { textContent: i.title }), el('button', { type: 'button', textContent: i.open ? 'Mark as solved' : 'Open again', onclick: () => { i.open = !i.open; i.updates.push(['internal', 0, i.open ? 'Opened again.' : 'Marked as solved.']); keep(); drawIncidents(); } })),
    el('p', { className: 'muted', textContent: `Affects ${i.where}. Started ${ago(i.start)}.` }),
    el('h3', { textContent: 'Timeline' }),
    el('ol', { className: 'thread' }, ...i.updates.map(([k, t, text]) => el('li', { className: k }, el('b', { textContent: `${k === 'public' ? 'Public' : 'Team only'}, ${ago(t)}` }), el('span', { textContent: text })))),
    el('form', { className: 'reply', onsubmit: e => { e.preventDefault(); const t = e.target.elements.upd.value.trim(); if (!t) return; i.updates.push([e.target.elements.pub.checked ? 'public' : 'internal', 0, t]); keep(); drawIncidents(); toast(e.target.elements.pub.checked ? 'Posted. In this draft the public page does not change' : 'Saved for the team'); } },
      el('label', { htmlFor: 'upd', textContent: 'Add an update' }), el('textarea', { id: 'upd', name: 'upd', rows: 3, placeholder: 'What happened, what we are doing, and when the next update comes' }),
      el('label', { className: 'tick' }, el('input', { type: 'checkbox', name: 'pub' }), 'Show it on the public status page'),
      el('p', {}, el('button', { className: 'main', textContent: 'Add update' }))),
    el('h3', { textContent: 'Customers see on the status page' }),
    el('div', { className: 'preview' }, pub.length ? el('div', {}, el('b', { textContent: i.title }), ...pub.map(([, t, text]) => el('p', { textContent: `${ago(t)}: ${text}` }))) : el('p', { className: 'muted', textContent: 'Nothing. Only updates marked public are shown.' })));
}
$('#newinc').onclick = () => { const i = { id: 'i' + Date.now(), title: 'New incident', open: true, start: 0, where: 'Not set', updates: [['internal', 0, 'Opened.']] }; incidents.unshift(i); openInc = i; keep(); drawIncidents(); $('#upd').focus(); };

drawFleet(); drawRequests(); drawCalendar(); drawIncidents();
tabs('fleet');
