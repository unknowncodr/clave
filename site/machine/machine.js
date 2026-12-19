// Your own machine: a whole dedicated machine where the customer builds servers, each in its own container.
// Browser only. Nothing is created anywhere: the machine is a sample kept in localStorage.
const KEY = 'clave-machine';
const SPEC = { cores: 16, fast: 8, mem: 128, system: 4, disk: 3840, city: 'Helsinki' };
const SOFT = {
  // proxies have their own versions; they accept players of many Minecraft versions
  Velocity: { kind: 'proxy', versions: ['3.4 (latest)'] },
  Paper: { kind: 'plugins', versions: ['26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.6'] },
  Folia: { kind: 'plugins', versions: ['26.3', '26.1.2', '1.21.11', '1.21.8'] },
  Fabric: { kind: 'mods', versions: ['26.4', '26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.1'] },
  Forge: { kind: 'mods', versions: ['26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.1'] },
  NeoForge: { kind: 'mods', versions: ['26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1'] },
  Vanilla: { kind: 'plain', versions: ['26.4', '26.3', '26.2', '26.1.2', '1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.20.6', '1.20.1'] },
};
const ROLE = { proxy: 'Proxy', lobby: 'Lobby', game: 'Behind the proxy', alone: 'On its own' };
const sample = () => ({
  name: 'Network machine', domain: '', first: 2, fwd: true, fallback: true, upd: 'Sunday 05:00', next: 6,
  servers: [
    { id: 1, name: 'Proxy', soft: 'Velocity', ver: '3.4 (latest)', role: 'proxy', cores: 1, mem: 2, disk: 10, fast: false, state: 'running', players: 0 },
    { id: 2, name: 'Lobby', soft: 'Paper', ver: '26.3', role: 'lobby', cores: 2, mem: 6, disk: 40, fast: false, state: 'running', players: 0 },
    { id: 3, name: 'Survival', soft: 'Paper', ver: '26.3', role: 'game', cores: 4, mem: 16, disk: 400, fast: true, state: 'running', players: 0 },
    { id: 4, name: 'Minigames', soft: 'Paper', ver: '26.3', role: 'game', cores: 3, mem: 10, disk: 120, fast: true, state: 'running', players: 0 },
    { id: 5, name: 'Modded', soft: 'Fabric', ver: '1.21.1', role: 'alone', cores: 3, mem: 16, disk: 200, fast: false, state: 'stopped', players: 0 },
  ],
  snaps: [[Date.now() - 2 * 864e5, 'Before the 26.3 update']],
});
let m = store.get(KEY);
if (!m || !Array.isArray(m.servers)) m = sample();
const save = () => store.set(KEY, m);
const byId = id => m.servers.find(s => s.id === id);
const used = k => m.servers.reduce((t, s) => t + (+s[k] || 0), 0);
const free = () => ({ cores: SPEC.cores - used('cores'), mem: SPEC.mem - SPEC.system - used('mem'), disk: SPEC.disk - used('disk') });
const short = s => s.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2) || '?';
const proxy = () => m.servers.find(s => s.role === 'proxy');
const behind = () => m.servers.filter(s => s.role === 'game' || s.role === 'lobby');
const port = s => s.role === 'proxy' ? 25565 : s.role === 'alone' ? 25566 + m.servers.filter(x => x.role === 'alone').indexOf(s) : null;
const host = () => m.domain || 'hel-a3.clave.example';

/* which core goes to which server: servers that asked for fast cores get them first */
function cores() {
  const map = Array(SPEC.cores).fill(null);
  let f = 0, o = SPEC.fast;
  for (const s of [...m.servers].sort((a, b) => b.fast - a.fast)) for (let i = 0; i < s.cores; i++) {
    if (s.fast && f < SPEC.fast) map[f++] = s; else if (o < SPEC.cores) map[o++] = s; else if (f < SPEC.fast) map[f++] = s;
  }
  return map;
}

/* overview */
const stateTag = s => el('span', { className: 'tag ' + (s.state === 'running' ? '' : s.state === 'stopped' ? 'off' : 'wait'), textContent: { running: 'Running', stopped: 'Stopped', starting: 'Starting' }[s.state] });
function drawOverview() {
  const map = cores(), fr = free();
  $('#mname').textContent = m.name;
  $('#mspec').textContent = `${SPEC.city}. ${SPEC.cores} cores, ${SPEC.mem} GB memory, ${(SPEC.disk / 1000).toFixed(1)} TB disk`;
  $('#coremap').replaceChildren(...map.map((s, i) => el('i', { className: (i < SPEC.fast ? 'fastc ' : '') + (s ? (s.state === 'running' ? 'on' : 'idle') : ''), title: s ? `Core ${i + 1}: ${s.name}` : `Core ${i + 1}: free`, textContent: s ? short(s) : '' })));
  $('#coremap').setAttribute('aria-label', `${SPEC.cores} cores. ${map.filter(Boolean).length} given to servers, ${fr.cores} free.`);
  $('#corenote').textContent = `One block per core. The top row has the large cache. ${fr.cores ? many(fr.cores, 'core') + ' free.' : 'All cores are in use.'}`;
  $('#facts').replaceChildren(...[
    ['Memory', `${used('mem')} of ${SPEC.mem - SPEC.system} GB given out`], ['Disk', `${used('disk')} of ${SPEC.disk} GB given out`], ['Place', SPEC.city], ['Address', host()],
  ].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))));
  $('#ovservers').replaceChildren(...m.servers.map(s => el('li', {},
    el('span', { className: 'kind', textContent: short(s) }), el('span', { className: 'nm' }, el('b', { textContent: s.name }), el('span', { className: 'muted', textContent: `${s.soft} ${s.ver.split(' ')[0]}, ${ROLE[s.role].toLowerCase()}` })),
    stateTag(s), el('span', { className: 'n', textContent: s.state === 'running' && s.role !== 'proxy' ? many(s.players, 'player') : '' }))));
  const total = m.servers.filter(s => s.role !== 'proxy').reduce((t, s) => t + s.players, 0);
  $('#ovplayers').textContent = total;
  $('#ovjoin').textContent = proxy() ? `Players join at ${host()} and the proxy sends them on.` : 'Each server has its own address. Add a proxy to give them one shared address.';
  const now = [];
  const stopped = m.servers.filter(s => s.state === 'stopped');
  if (stopped.length) now.push([`${stopped.map(s => s.name).join(', ')} ${stopped.length > 1 ? 'are' : 'is'} stopped.`, '#servers', 'Servers']);
  if (fr.cores === 0) now.push(['Every core is in use. A new server needs cores from another.', '#resources', 'Resources']);
  if (proxy() && !behind().some(s => s.role === 'lobby')) now.push(['The proxy has no lobby to send players to first.', '#network', 'Network']);
  now.push([`Last snapshot ${m.snaps.length ? day(new Date(m.snaps[0][0])) : 'never'}.`, '#backups', 'Backups'], [`Updates: ${m.upd.toLowerCase()}.`, '#machine', 'Machine']);
  $('#ovnow').replaceChildren(...now.map(([t, h, g]) => el('li', {}, el('span', { textContent: t }), el('a', { href: h, textContent: g }))));
}

/* servers */
async function power(s, to) {
  if (to === 'stopped' && s.role === 'proxy' && !await ask('Stop the proxy?', 'Nobody can join any server behind it until it runs again.', 'Stop the proxy')) return;
  if (to === 'stopped' && s.players && !await ask(`Stop ${s.name}?`, `${many(s.players, 'player')} will be ${m.fallback && s.role === 'game' ? 'moved to the lobby' : 'disconnected'}.`, 'Stop')) return;
  s.state = to === 'running' ? 'starting' : 'stopped'; if (to === 'stopped') s.players = 0;
  save(); all();
  if (to === 'running') setTimeout(() => { s.state = 'running'; save(); all(); toast(`${s.name} is running`); }, 1600);
}
async function remove(s) {
  if (!await ask(`Delete ${s.name}?`, 'The container, its world and its files are deleted. Its backups are kept for a while.', 'Delete it')) return;
  m.servers = m.servers.filter(x => x !== s); if (m.first === s.id) m.first = behind()[0]?.id || 0;
  save(); all(); toast(`${s.name} is deleted`);
}
function drawServers() {
  $('#srvcards').replaceChildren(...m.servers.map(s => el('article', { className: 'card srv' },
    el('div', { className: 'top' }, el('span', { className: 'kind', textContent: short(s) }), el('div', {}, el('h3', { textContent: s.name }), el('p', { className: 'muted', textContent: `${s.soft} ${s.ver}` })), stateTag(s)),
    el('dl', { className: 'facts' }, ...[
      ['Role', ROLE[s.role]], ['Join at', port(s) ? `${host()}${port(s) === 25565 ? '' : ':' + port(s)}` : `Through the proxy, as "${s.name.toLowerCase()}"`],
      ['Gets', `${many(s.cores, 'core')}${s.fast ? ', fast' : ''}, ${s.mem} GB, ${s.disk} GB disk`], ['Players', s.role === 'proxy' ? 'Passes them on' : s.state === 'running' ? `${s.players} online` : 'None'],
    ].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))),
    el('p', { className: 'act' },
      s.state === 'stopped' ? el('button', { type: 'button', className: 'main', textContent: 'Start', onclick: () => power(s, 'running') }) : el('button', { type: 'button', textContent: 'Stop', disabled: s.state === 'starting', onclick: () => power(s, 'stopped') }),
      el('button', { type: 'button', textContent: 'Console', disabled: s.state !== 'running', onclick: () => openConsole(s) }),
      el('button', { type: 'button', textContent: 'Open', disabled: s.role === 'proxy', title: s.role === 'proxy' ? 'The proxy has no world or players of its own' : '', onclick: () => openDetail(s) }),
      el('button', { type: 'button', className: 'danger', textContent: 'Delete', ariaLabel: 'Delete ' + s.name, onclick: () => remove(s) })))),
  el('button', { type: 'button', className: 'card add', onclick: openCreate }, el('b', { textContent: 'New server' }), el('span', { className: 'muted', textContent: `${many(free().cores, 'core')} and ${free().mem} GB free` })));
}

/* network */
function drawNetwork() {
  const p = proxy(), back = behind(), alone = m.servers.filter(s => s.role === 'alone');
  const W = 760, nodeW = 150, gap = 18, rowY = [20, 150, 280];
  const node = (x, y, s, text, sub) => `<g class="node ${s ? s.state : 'net'}"><rect x="${x}" y="${y}" width="${nodeW}" height="62" rx="10"/><text x="${x + 14}" y="${y + 27}" class="t">${text}</text><text x="${x + 14}" y="${y + 47}" class="s">${sub}</text></g>`;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let svg = node(W / 2 - nodeW / 2, rowY[0], null, 'Players', esc(host()));
  const lines = [];
  if (p) {
    const px = W / 2 - nodeW / 2 - (alone.length ? 90 : 0);
    svg += node(px, rowY[1], p, esc(p.name), `Port 25565, ${esc(p.soft)}`);
    lines.push([W / 2, rowY[0] + 62, px + nodeW / 2, rowY[1]]);
    const total = back.length * nodeW + (back.length - 1) * gap, start = Math.max(0, px + nodeW / 2 - total / 2);
    back.forEach((s, i) => { const x = Math.min(W - nodeW, start + i * (nodeW + gap)); svg += node(x, rowY[2], s, esc(s.name), s.id === m.first ? 'Players start here' : esc(`${s.soft} ${s.ver}`)); lines.push([px + nodeW / 2, rowY[1] + 62, x + nodeW / 2, rowY[2]]); });
  }
  alone.forEach((s, i) => { const x = p ? W - nodeW - i * (nodeW + gap) : W / 2 - nodeW / 2 + (i - (alone.length - 1) / 2) * (nodeW + gap); svg += node(x, rowY[1], s, esc(s.name), `Port ${port(s)}`); lines.push([W / 2, rowY[0] + 62, x + nodeW / 2, rowY[1]]); });
  if (!m.servers.length) svg += `<text x="${W / 2}" y="${rowY[1] + 30}" text-anchor="middle" class="s">No servers yet</text>`;
  const path = ([x1, y1, x2, y2]) => `<path d="M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}"/>`;
  $('#topo').innerHTML = `<svg viewBox="0 0 ${W} 350" aria-hidden="true"><g class="lines">${lines.map(path).join('')}</g>${svg}</svg>`;
  $('#topo').setAttribute('aria-label', p ? `Players reach ${p.name}, which sends them to ${back.map(s => s.name).join(', ') || 'no servers yet'}.${alone.length ? ` ${alone.map(s => s.name).join(', ')} can be reached directly.` : ''}` : 'There is no proxy. Each server is reached directly.');
  $('#addrs').replaceChildren(...[p, ...alone].filter(Boolean).map(s => el('li', {}, el('span', { textContent: s.name }), el('code', { textContent: `${host()}${port(s) === 25565 ? '' : ':' + port(s)}` }))),
    ...back.map(s => el('li', {}, el('span', { textContent: `${s.name}, inside` }), el('code', { textContent: `${s.name.toLowerCase().replace(/\s+/g, '-')}.internal:25565` }))));
  $('#first').replaceChildren(...back.map(s => el('option', { value: s.id, textContent: s.name, selected: s.id === m.first })));
  $('#first').disabled = !p || !back.length;
  $('#ports').replaceChildren(...[p, ...alone].filter(Boolean).map(s => el('li', {}, el('span', { textContent: `${port(s)}, TCP` }), el('span', { className: 'muted', textContent: s.name }))),
    ...(p || alone.length ? [] : [el('li', { className: 'muted', textContent: 'Nothing is open yet.' })]));
}
$('#domain').value = m.domain;
$('#domain').addEventListener('change', () => { m.domain = $('#domain').value.trim().replace(/[^a-z0-9.-]/gi, '').slice(0, 60); $('#domain').value = m.domain; save(); all(); toast(m.domain ? `Players can join at ${m.domain} once it points here` : 'Back to the Clave address'); });
$('#first').addEventListener('change', () => { m.first = +$('#first').value; save(); drawNetwork(); });
for (const k of ['fwd', 'fallback']) { $('#' + k).checked = m[k]; $('#' + k).addEventListener('change', () => { m[k] = $('#' + k).checked; save(); }); }

/* resources */
function drawResources() {
  $('#restbody').replaceChildren(...m.servers.map(s => {
    const r = el('tr', {},
      el('td', {}, el('b', { textContent: s.name })),
      el('td', {}, el('input', { type: 'number', min: 1, max: SPEC.cores, value: s.cores, name: 'cores', ariaLabel: `Cores for ${s.name}` })),
      el('td', {}, el('input', { type: 'number', min: 1, max: 64, value: s.mem, name: 'mem', ariaLabel: `Memory in GB for ${s.name}` }), ' GB'),
      el('td', {}, el('input', { type: 'number', min: 5, max: 2000, step: 5, value: s.disk, name: 'disk', ariaLabel: `Disk in GB for ${s.name}` }), ' GB'),
      el('td', {}, el('input', { type: 'checkbox', checked: s.fast, name: 'fast', ariaLabel: `Fast cores for ${s.name}` })));
    r.dataset.id = s.id;
    return r;
  }));
  sumRes();
}
const readRes = () => $$('#restbody tr').map(r => ({ id: +r.dataset.id, cores: +r.querySelector('[name=cores]').value, mem: +r.querySelector('[name=mem]').value, disk: +r.querySelector('[name=disk]').value, fast: r.querySelector('[name=fast]').checked }));
function sumRes() {
  const r = readRes(), c = r.reduce((t, x) => t + x.cores, 0), me = r.reduce((t, x) => t + x.mem, 0), d = r.reduce((t, x) => t + x.disk, 0), f = r.filter(x => x.fast).reduce((t, x) => t + x.cores, 0);
  const over = [c > SPEC.cores && `${c - SPEC.cores} cores too many`, me > SPEC.mem - SPEC.system && `${me - SPEC.mem + SPEC.system} GB of memory too much`, d > SPEC.disk && `${d - SPEC.disk} GB of disk too much`, f > SPEC.fast && `only ${SPEC.fast} fast cores exist, ${f} are asked for`].filter(Boolean);
  $('#restotal').textContent = over.length ? `Too much: ${over.join(', ')}.` : `Given out: ${c} of ${SPEC.cores} cores, ${me} of ${SPEC.mem - SPEC.system} GB memory (${SPEC.system} GB stays with the machine), ${d.toLocaleString('en-GB')} of ${SPEC.disk.toLocaleString('en-GB')} GB disk.`;
  $('#restotal').className = over.length ? 'warn' : 'muted';
  $('#saveres').disabled = !!over.length;
  return over;
}
$('#restbody').addEventListener('input', sumRes);
$('#saveres').onclick = async () => {
  const r = readRes(), changed = r.filter(x => { const s = byId(x.id); return s && (s.cores !== x.cores || s.mem !== x.mem || s.fast !== x.fast); });
  if (sumRes().length) return;
  if (changed.length && !await ask('Apply the changes?', `${changed.map(x => byId(x.id).name).join(', ')} restart${changed.length > 1 ? '' : 's'} to get the new cores or memory.`, 'Apply', true)) return;
  for (const x of r) Object.assign(byId(x.id), x);
  for (const x of changed) { const s = byId(x.id); if (s.state === 'running') { s.state = 'starting'; setTimeout(() => { s.state = 'running'; save(); all(); }, 1600); } }
  save(); all(); toast('The machine is shared out the new way');
};

/* backups */
const every = ['Every 30 minutes', 'Every hour', 'Every 6 hours', 'Every day', 'Off'];
function drawBackups() {
  $('#bkbody').replaceChildren(...m.servers.map((s, i) => el('tr', {},
    el('td', { textContent: s.name }),
    el('td', {}, el('select', { ariaLabel: `How often to back up ${s.name}`, onchange: e => { s.every = e.target.value; save(); } }, ...every.map(v => el('option', { textContent: v, selected: v === (s.every || (s.role === 'proxy' ? 'Every day' : 'Every hour')) })))),
    el('td', { textContent: s.every === 'Off' ? 'Off' : `${10 + i * 7} min ago` }), el('td', { className: 'n', textContent: s.role === 'proxy' ? '20 MB' : (s.disk / 40).toFixed(1) + ' GB' }),
    el('td', {}, el('button', { type: 'button', className: 'danger', textContent: 'Restore', ariaLabel: 'Restore ' + s.name, onclick: async () => { if (await ask(`Restore ${s.name}?`, 'It goes back to its last backup, and anything since is lost.', 'Restore')) toast(`${s.name} is restored. Nothing was really there in this draft`); } })))));
  $('#snaps').replaceChildren(...m.snaps.map(([t, why], i) => el('li', {}, el('span', {}, el('b', { textContent: day(new Date(t)) }), ' ', el('span', { className: 'muted', textContent: why })),
    el('button', { type: 'button', className: 'danger', textContent: 'Roll back', ariaLabel: 'Roll back to ' + why, onclick: async () => { if (await ask('Roll everything back?', `Every server goes back to ${day(new Date(t))}.`, 'Roll back')) toast('Rolled back. In this draft nothing changed'); } }))),
    ...(m.snaps.length ? [] : [el('li', { className: 'muted', textContent: 'No snapshots yet.' })]));
}
$('#snap').onclick = () => { m.snaps.unshift([Date.now(), 'By hand']); m.snaps = m.snaps.slice(0, 8); save(); drawBackups(); drawOverview(); toast('Snapshot taken of every server'); };

/* machine */
function drawMachine() {
  $('#rental').replaceChildren(...[['Machine', `${SPEC.cores} cores (${SPEC.fast} with a large cache), ${SPEC.mem} GB, 2 x 1.92 TB`], ['Place', SPEC.city], ['Rented', 'Monthly, sample'], ['Price', 'To be set']]
    .map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', {}, v === 'To be set' ? el('span', { className: 'ph', textContent: v }) : v))));
  $('#upd').value = m.upd;
  $('#updnote').textContent = m.upd === 'Only when I say so' ? 'Security updates wait for you. We remind you when one is waiting.' : `Next time: ${m.upd.toLowerCase()}. The proxy goes last, so players can stay in the lobby.`;
}
$('#upd').addEventListener('change', () => { m.upd = $('#upd').value; save(); drawMachine(); drawOverview(); });
$('#wipe').onclick = async () => { if (!await ask('Empty the machine?', 'Every server and its files are deleted. Snapshots are kept.', 'Empty it')) return; m.servers = []; m.first = 0; save(); all(); toast('The machine is empty'); };
$('#endrent').onclick = () => ask('End the rental?', 'In the real service, you would download your files first and the machine would be wiped. This draft does nothing.', 'I understand', true);
$$('[data-soon]').forEach(b => b.onclick = () => toast(b.dataset.soon + ' is a placeholder for now'));

/* creating servers: one at a time, or a whole proxy network */
const templates = {
  one: ['One server', 'Choose the software and size yourself.'],
  network: ['Proxy network', 'A proxy, a lobby and two game servers, joined up and ready.'],
  copy: ['Copy of a server', 'The same software, settings and size as one you have.'],
};
let tmpl = 'one';
function openCreate() {
  tmpl = 'one';
  $('#templates').replaceChildren(...Object.entries(templates).map(([k, [t, d]]) => el('label', { className: 'tpl' }, el('input', { type: 'radio', name: 'tpl', value: k, checked: k === tmpl, disabled: k === 'copy' && !m.servers.some(s => s.role !== 'proxy') }), el('b', { textContent: t }), el('span', { className: 'muted', textContent: d }))));
  $('#csoft').replaceChildren(...Object.keys(SOFT).map(k => el('option', { textContent: k, selected: k === 'Paper' })));
  $('#cname').value = ''; tplChanged(); $('#create').showModal();
}
function tplChanged() {
  tmpl = $('#templates input:checked').value;
  const fr = free(), net = tmpl === 'network';
  $('#single').hidden = net; $('#cname').required = !net;
  if (tmpl === 'copy') { const s = m.servers.find(x => x.role !== 'proxy'); $('#csoft').value = s.soft; softChanged(); $('#cver').value = s.ver; $('#cname').value = `${s.name} 2`; $('#ccores').value = s.cores; $('#cmem').value = s.mem; }
  $('#cfree').textContent = net ? `Needs 7 cores and 26 GB: a proxy (1 core, 2 GB), a lobby (2, 6 GB) and two game servers (2 cores, 9 GB each). ${fr.cores} cores and ${fr.mem} GB are free.` : `${fr.cores} cores and ${fr.mem} GB of memory are free.`;
  if (!net) softChanged(true);
  sizes();
}
function softChanged(keep) {
  const sw = SOFT[$('#csoft').value], old = $('#cver').value;
  $('#cver').replaceChildren(...sw.versions.map(v => el('option', { textContent: v })));
  if (keep && sw.versions.includes(old)) $('#cver').value = old;
  $('#crole').querySelector('[value=game]').textContent = sw.kind === 'proxy' ? 'The proxy for this machine' : 'Behind the proxy';
}
function sizes() {
  $('#ccv').textContent = $('#ccores').value; $('#cmv').textContent = $('#cmem').value + ' GB';
  const fr = free(), net = tmpl === 'network', needC = net ? 7 : +$('#ccores').value, needM = net ? 26 : +$('#cmem').value;
  const short_ = needC > fr.cores || needM > fr.mem;
  $('#cgo').disabled = short_ || (net && !!proxy());
  $('#cgo').textContent = net && proxy() ? 'There is a proxy already' : short_ ? 'Not enough room' : net ? 'Create the network' : 'Create';
}
$('#templates').addEventListener('change', tplChanged);
$('#csoft').addEventListener('change', () => softChanged());
for (const k of ['ccores', 'cmem']) $('#' + k).addEventListener('input', sizes);
$('#create').addEventListener('close', () => {
  if ($('#create').returnValue !== 'ok') return;
  const add = (name, soft, ver, role, c, me, d) => { const s = { id: m.next++, name, soft, ver, role, cores: c, mem: me, disk: d, fast: false, state: 'starting', players: 0 }; m.servers.push(s); setTimeout(() => { s.state = 'running'; save(); all(); }, 2200); return s; };
  if (tmpl === 'network') {
    add('Proxy', 'Velocity', '3.4 (latest)', 'proxy', 1, 2, 10); const l = add('Lobby', 'Paper', '26.3', 'lobby', 2, 6, 40); add('Game 1', 'Paper', '26.3', 'game', 2, 9, 100); add('Game 2', 'Paper', '26.3', 'game', 2, 9, 100);
    if (!behind().some(s => s.id === m.first)) m.first = l.id;
    toast('Creating a proxy, a lobby and two game servers');
  } else {
    const soft = $('#csoft').value, role = SOFT[soft].kind === 'proxy' ? 'proxy' : $('#crole').value === 'alone' || !proxy() ? 'alone' : 'game';
    if (role === 'proxy' && proxy()) return toast('This machine already has a proxy');
    add($('#cname').value.trim() || 'Server', soft, $('#cver').value, role, +$('#ccores').value, +$('#cmem').value, 60);
    toast(`Creating ${$('#cname').value.trim() || 'the server'}${role === 'alone' && $('#crole').value === 'game' ? ', on its own because there is no proxy yet' : ''}`);
  }
  save(); all(); location.hash = 'servers';
});
$('#cform').addEventListener('submit', e => { if (e.submitter?.value === 'ok' && !$('#single').hidden && !$('#cname').value.trim()) { e.preventDefault(); $('#cname').reportValidity(); } });
$('#newserver').onclick = openCreate;

/* a small console per server */
let consoleFor = null;
function openConsole(s) {
  consoleFor = s; $('#coh').textContent = `${s.name} console`;
  $('#clog').replaceChildren(el('div', { textContent: `[${s.soft}] ${s.name} is running. Sample console: try help or list.` }));
  $('#console').showModal(); $('#cline').focus();
}
function sendLine() {
  const t = $('#cline').value.trim(); if (!t || !consoleFor) return; $('#cline').value = '';
  const s = consoleFor, out = t === 'help' ? 'Sample commands: help, list, say <message>' : t === 'list' ? `${s.players} players online` : t.startsWith('say ') ? `[Everyone on ${s.name}] ${t.slice(4)}` : `Unknown command: ${t}`;
  $('#clog').append(el('div', { className: 'me', textContent: '> ' + t }), el('div', { textContent: out })); $('#clog').scrollTop = 1e6;
}
$('#csend').onclick = sendLine;
$('#cline').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendLine(); } });

/* players come and go a little */
const rnd = seeded(7);
function tick() {
  for (const s of m.servers) {
    if (s.state !== 'running' || s.role === 'proxy') { s.players = 0; continue; }
    const want = { lobby: 14, game: s.name === 'Survival' ? 46 : 28, alone: 18 }[s.role] || 10;
    s.players = Math.max(0, Math.round(s.players + (want - s.players) * .3 + (rnd() - .5) * 4));
  }
  drawOverview(); if (!$('#servers').hidden) drawServers();
}
/* one server in full: the same view as a real machine, fed by a stand-in agent in this browser */
let sv = null, svLink = null;
function openDetail(s) {
  svLink?.close();
  const crowd = { lobby: 2, game: s.name === 'Survival' ? 5 : 3, alone: 2 };
  svLink = new ClaveAgent.SampleLink(m.servers.filter(x => x.role !== 'proxy').map(x => ({ name: x.name, version: String(x.ver).split(' ')[0], port: port(x) || 25565, ramMB: x.mem * 1024, icon: null, status: x.state === 'stopped' ? 'offline' : 'online', crowd: crowd[x.role] ?? 2 })));
  svLink.on('status_change', e => { const x = m.servers.find(y => y.name === e.server); if (x) { x.state = e.status === 'online' ? 'running' : 'stopped'; save(); drawOverview(); drawServers(); } });
  sv = new ServerView($('#sv'), svLink, { onBack: () => { location.hash = 'servers'; } });
  svLink.on('state', st => { if (st === 'online') sv.openServer(s.name); });
  svLink.connect();
  location.hash = 'detail';
}
$('aside nav').addEventListener('click', () => { svLink?.close(); svLink = null; });

function all() { drawOverview(); drawServers(); drawNetwork(); drawBackups(); drawMachine(); if (!$('#resources').hidden || !$('#restbody').childElementCount) drawResources(); }
tick(); all(); tabs('overview', id => { if (id === 'resources') drawResources(); });
setInterval(tick, 3000);
