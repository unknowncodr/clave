// Your events. A pretend sign-in that only remembers an email in this browser, and a list of events
// built from what this browser saved in the setup and request pages, plus made-up samples.
const USER = 'clave-user', TEAM = 'clave-team';
let user = store.get(USER);

/* who is signed in */
const gate = () => {
  const inside = !!(user && user.email);
  $('aside nav').hidden = !inside;
  if (!inside) { $$('main > section').forEach(s => { s.hidden = s.id !== 'signin'; }); document.title = 'Sign in: Clave'; return false; }
  return true;
};
$('#in').onsubmit = e => {
  e.preventDefault();
  user = { email: $('#email').value.trim(), name: '' }; store.set(USER, user);
  toast('Signed in. In the real service you would click the link in your email first');
  start();
};
$('#out').onclick = async () => {
  if (!await ask('Sign out?', 'Your saved setup and request stay in this browser.', 'Sign out', true)) return;
  store.drop(USER); user = null; location.hash = ''; gate();
};

/* the events */
const setup = store.get('clave-setup'), request = store.get('clave-request');
const label = s => `${s.software === 'Other' ? String(s.other || 'Other software').slice(0, 30) : String(s.software || 'Paper')}, ${s.version === 'Another version' ? 'version to be agreed' : String(s.version || '').slice(0, 12)}, ${String(s.city || 'Helsinki').slice(0, 20)}`;
const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
function events() {
  const list = [];
  if (request && request.setup) {
    const s = request.setup;
    list.push({ name: String(s.name || 'Your event').slice(0, 40), what: label(s), when: s.start ? day(new Date(s.start + 'T12:00:00')) : 'Dates to be agreed', group: 'soon', state: ['Request sent', 'wait'], fill: .06, go: ['../request/', 'Follow the request'], players: `Up to ${+s.players || 100} players` });
  }
  if (setup && (!request || JSON.stringify(setup) !== JSON.stringify(request.setup))) {
    list.push({ name: String(setup.name || 'Unsent setup').slice(0, 40), what: label(setup), when: 'Not sent yet', group: 'soon', state: ['Draft', 'off'], fill: 0, go: ['../setup/#review', 'Carry on'], players: `Up to ${+setup.players || 100} players` });
  }
  // Your own computer, once this browser has connected to its CatRack agent. Nobody else sees it.
  let catrack = false;
  try { catrack = !!localStorage.getItem('clave-catrack-url'); } catch { /* storage off */ }
  if (catrack) list.push({ name: 'catrack', what: 'Your own computer and its Minecraft servers', when: 'Always on hand', group: 'live', state: ['Private', 'mine'], go: ['../catrack/', 'Open catrack'], players: 'Only this browser can see it', pic: '../catrack/caticon.png' });
  list.push(
    { name: 'Spring Civilization', what: 'Fabric, 1.21.1, Helsinki', when: `${day(inDays(-1))} to ${day(inDays(1))}`, group: 'live', state: ['Running', ''], fill: .71, go: ['../panel/', 'Open the panel'], players: '142 of 200 players in', sample: true },
    { name: 'Network machine', what: 'Your own machine: proxy, lobby and 3 servers, Helsinki', when: 'Rented monthly', group: 'live', state: ['Running', ''], fill: .8, go: ['../machine/', 'Open the machine'], players: '27 players online', sample: true },
    { name: 'Builders Weekend', what: 'Paper, 26.3, Germany', when: `${day(inDays(12))} to ${day(inDays(13))}`, group: 'soon', state: ['Setting up', 'wait'], fill: .4, go: ['../request/#preparing', 'Follow the setup'], players: 'Up to 80 players', sample: true },
    { name: 'Winter Cup', what: 'Paper, 1.21.11, Helsinki', when: `${day(inDays(-24))}`, group: 'done', state: ['Finished', 'off'], fill: 1, done: true, go: ['../report/', 'See the report'], players: '96 players joined', sample: true });
  return list;
}
let show = 'all';
function drawEvents() {
  const all = events(), shown = all.filter(e => show === 'all' || e.group === show);
  $('#hello').textContent = `${user.name ? user.name + ', you' : 'You'} have ${many(all.filter(e => e.group !== 'done').length, 'event')} coming up or running.`;
  $('#list').replaceChildren(...shown.map(e => el('li', {},
    el('a', { className: 'event', href: e.go[0] },
      el('span', { className: 'pic' + (e.pic ? ' img' : '') }, e.pic ? el('img', { src: e.pic, alt: '', width: 64, height: 64 }) : clover(e.fill, e.done ? 'done' : '')),
      el('span', { className: 'body' },
        el('span', { className: 'top' }, el('b', { textContent: e.name }), el('span', { className: 'tag ' + e.state[1], textContent: e.state[0] }), ...(e.sample ? [el('span', { className: 'tag sample', textContent: 'Sample' })] : [])),
        el('span', { className: 'muted', textContent: e.what }),
        el('span', { textContent: `${e.when}. ${e.players}.` }),
        el('span', { className: 'go', textContent: e.go[1] }))))),
    ...(shown.length ? [] : [el('li', { className: 'none', textContent: 'Nothing here yet.' })]));
}
$$('[data-show]').forEach(b => b.onclick = () => { show = b.dataset.show; $$('[data-show]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawEvents(); });

/* the team: kept in this browser */
let team = store.get(TEAM)?.people;
if (!Array.isArray(team)) team = [['Moderator', 'mod@example.com'], ['Viewer', 'stream@example.com']];
function drawTeam() {
  $('#people').replaceChildren(
    el('tr', {}, el('td', { textContent: `${user.email} (you)` }), el('td', { textContent: 'Owner' }), el('td')),
    ...team.map((p, i) => el('tr', {}, el('td', { textContent: p[1] }), el('td', { textContent: p[0] }),
      el('td', {}, el('button', { textContent: 'Remove', className: 'danger', ariaLabel: 'Remove ' + p[1], onclick: async () => {
        if (!await ask(`Remove ${p[1]}?`, 'They lose access to the panel for your events.', 'Remove')) return;
        team.splice(i, 1); store.set(TEAM, { people: team }); drawTeam(); toast('Removed from the team');
      } })))));
}
$('#invite').onsubmit = e => {
  e.preventDefault(); const mail = $('#iname').value.trim();
  if (team.some(p => p[1] === mail) || mail === user.email) return toast('They are already on the team');
  team.push([$('#irole').value, mail]); store.set(TEAM, { people: team }); $('#iname').value = ''; drawTeam(); toast(`${mail} is added. No invitation is sent in this draft`);
};

/* account */
$('#me').onsubmit = e => {
  e.preventDefault(); user = { ...user, name: $('#myname').value.trim(), email: $('#myemail').value.trim() }; store.set(USER, user);
  drawEvents(); drawTeam(); toast('Saved in this browser');
};

function start() {
  if (!gate()) return;
  $('#myname').value = user.name || ''; $('#myemail').value = user.email;
  drawEvents(); drawTeam();
  tabs('events');
}
if (!gate()) $('#email').focus(); else start();
