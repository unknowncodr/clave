// From request to ready server. Runs only in the browser: nothing is sent, and Clave's messages are made up.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const KEY = 'clave-request';

/* the request: saved by "Send the request" in the setup, or a sample when there is none */
const sample = { name: 'Sample event', software: 'Fabric', version: '1.21.1', other: '', players: 200, start: '', days: 3, before: 3, city: 'Helsinki', world: 'new', border: 6000, pregen: true, list: '', extras: ['queue', 'test', 'voice', 'log', 'staff', 'backup'] };
let req = null;
try { req = JSON.parse(localStorage.getItem(KEY)); } catch { /* broken save: use the sample */ }
if (!req || typeof req !== 'object' || !req.setup || typeof req.setup !== 'object') req = { setup: sample, sent: Date.now(), notes: [], sample: true };
if (!Array.isArray(req.notes)) req.notes = [];
const s = { ...sample, ...req.setup };
const save = () => { if (!req.sample) try { localStorage.setItem(KEY, JSON.stringify(req)); } catch { /* private window */ } };

/* words */
const str = v => String(v ?? '').slice(0, 60);
const LATER = 'Another version';
const extraNames = { queue: 'Join queue', test: 'Load test', voice: 'Voice chat', log: 'Block log and rollback', staff: 'Staff tools', backup: 'Extra backups' };
const soft = s.software === 'Other' ? str(s.other) || 'Other software' : str(s.software);
const version = s.version === LATER ? 'version to be agreed' : str(s.version);
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const day = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const plus = n => { const d = new Date(s.start + 'T12:00:00'); d.setDate(d.getDate() + n); return d; };
const dated = !!s.start && !isNaN(plus(0));
const when = dated ? `${day(plus(0))}${s.days > 1 ? ' to ' + day(plus(s.days - 1)) : ''}` : 'Dates to be agreed';
const kind = { Paper: 'plugins', Folia: 'plugins', Vanilla: 'data packs' }[s.software] || 'mods';
const listed = String(s.list || '').split('\n').map(x => x.trim()).filter(Boolean);
const extras = (Array.isArray(s.extras) ? s.extras : []).filter(k => extraNames[k]);

/* the seven stages. fill = how much of the clover is filled when the stage starts, in per cent */
const stages = [
  ['sent', 'Sent', 6, 'Waiting for us', 'wait'],
  ['checked', 'Checked', 16, 'Checked', ''],
  ['offer', 'Offer', 26, 'Waiting for you', 'wait'],
  ['confirmed', 'Accepted', 36, 'Accepted', ''],
  ['preparing', 'Setting up', 40, 'Setting up', 'wait'],
  ['rehearsal', 'Rehearsal', 90, 'Ready to rehearse', ''],
  ['ready', 'Ready', 100, 'Ready', '']];
const ids = stages.map(x => x[0]);
const now = () => ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'sent';

/* what we check first, as [text, needs an answer] */
const checks = [];
if (s.software === 'Other') checks.push([`We need to try ${soft} on our machine first. Can you send it?`, true]);
else if (s.version === LATER) checks.push([`Which Minecraft version should ${soft} run?`, true]);
else checks.push([`${soft} ${version} can run.`, false]);
checks.push(listed.length ? [`${many(listed.length, kind.replace(/s$/, ''))} listed. We check that each one supports ${version}.`, false] : [`No ${kind} listed. Fine if you play without them.`, false]);
checks.push(s.players >= 150 && !extras.includes('test') ? [`Up to ${s.players} players. At this size we suggest a load test. Should we add one?`, true] : [`Up to ${s.players} players at the same time.`, false]);
checks.push(dated ? [`${when}, with ${many(+s.before || 0, 'day')} to set up before.`, false] : ['No date yet. Which days suit you?', true]);
checks.push(s.city === 'Helsinki' ? ['Helsinki, where Clave opens first.', false] : [`${str(s.city)} opens after Helsinki. Should we use Helsinki, or wait for ${str(s.city)}?`, true]);
const questions = checks.filter(c => c[1]).length;

/* setting up: each step fills part of the clover */
const tasks = [
  `Machine reserved in ${str(s.city)}`,
  'System, firewall and backups set up',
  `${soft} ${version} installed`,
  s.world === 'own' ? 'Your world loaded' : `New world made, ${(+s.border || 5000).toLocaleString('en-GB')} blocks wide`,
  ...(s.world !== 'own' && s.pregen ? ['Map generated in advance'] : []),
  ...(listed.length ? [`Your ${kind} installed`] : []),
  ...(extras.includes('test') ? ['Load test with simulated players'] : []),
  'Panel ready for you'];
let done = 0, timer;

/* the clover: grows from the stem up, the lucky leaf last, like the panel */
const blocks = $$('.dots rect').sort((a, b) => a.classList.contains('lucky') - b.classList.contains('lucky')
  || b.y.baseVal.value - a.y.baseVal.value || a.x.baseVal.value - b.x.baseVal.value);
const plain = blocks.filter(b => !b.classList.contains('lucky')).length;
function fill(pct) {
  // the plain leaves fill on the way to the rehearsal (90%); the lucky leaf only when the server is ready
  $('#pct').textContent = pct;
  const n = pct >= 100 ? blocks.length : Math.round(Math.min(pct, 90) / 90 * plain);
  blocks.forEach((b, i) => b.classList.toggle('in', i < n));
}
const percent = id => {
  const i = ids.indexOf(id);
  return id === 'preparing' ? Math.round(stages[i][2] + (stages[i + 1][2] - stages[i][2]) * done / tasks.length) : stages[i][2];
};

/* messages: Clave's are written for each stage; yours stay in this browser */
const from = { checked: questions ? `Thanks for the request. We have ${many(questions, 'question')} before we can make an offer. They are on the left.` : 'Thanks for the request. Everything can run as you asked, so the offer is ready.', offer: 'Here is your offer. Ask us anything before you accept.', preparing: 'We have started setting up. You can follow each step here.', rehearsal: 'The server is ready to rehearse, and the panel is open for you.', ready: 'All done. Good luck with the event.' };
const mine = { sent: 'You sent the request.', confirmed: 'You accepted the offer.' };
function drawTalk() {
  const at = ids.indexOf(now()), items = [];
  ids.slice(0, at + 1).forEach((id, i) => {
    if (mine[id]) items.push(el('li', { className: 'note' }, mine[id]));
    if (from[id]) items.push(el('li', { className: 'them' }, el('b', { textContent: 'Clave' }), from[id]));
    req.notes.filter(n => n.at === i).forEach(n => items.push(el('li', { className: 'me' }, el('b', { textContent: 'You' }), n.text)));
  });
  $('#msgs').replaceChildren(...items);
  $('#msgs').scrollTop = $('#msgs').scrollHeight;
}
$('#write').onsubmit = e => {
  e.preventDefault(); const t = $('#text').value.trim(); if (!t) return;
  req.notes.push({ at: ids.indexOf(now()), text: t.slice(0, 300) }); save(); $('#text').value = ''; drawTalk();
  toast('Kept in this browser. Nothing is sent in the draft');
};
$$('[data-ask]').forEach(b => b.onclick = () => $('#text').focus());

/* each stage */
function drawStages() {
  const at = ids.indexOf(now());
  $('#stages').replaceChildren(...stages.map(([id, name], i) => {
    const a = el('a', { href: '#' + id, className: i < at ? 'done' : i > at ? 'later' : '' }, name, el('small', { textContent: i < at ? 'Done' : i === at ? 'Now' : '' }));
    if (i === at) a.setAttribute('aria-current', 'step');
    return a;
  }));
  const [, , , label, cls] = stages[at];
  const asking = at === 1 && questions;
  $('#state').className = 'state ' + (asking ? 'wait' : cls);
  $('#state').textContent = asking ? 'Waiting for you' : label;
  $('#change').hidden = at > 2;
}
function drawTasks() {
  $('#tasks').replaceChildren(...tasks.map((t, i) => el('li', { className: i < done ? 'ok' : i === done ? 'now' : '' }, el('span', { textContent: t }), el('small', { textContent: i < done ? 'Done' : i === done ? 'Working on it' : 'Next' }))));
  $('#torehearse').disabled = done < tasks.length;
  fill(percent('preparing'));
  $('#fillnote').textContent = done < tasks.length ? `${done} of ${tasks.length} setup steps done.` : 'Set up. The lucky leaf fills when the rehearsal is done.';
}
function route() {
  const id = now(), at = ids.indexOf(id);
  $$('.stage section').forEach(x => { x.hidden = x.dataset.stage !== id; });
  clearTimeout(timer);
  if (id === 'preparing') {
    if (done >= tasks.length) done = 0; // preview it again from the start
    const step = () => { drawTasks(); if (done < tasks.length && now() === 'preparing') timer = setTimeout(() => { done++; step(); }, 900); };
    step();
  } else {
    done = at > 4 ? tasks.length : 0;
    fill(percent(id));
    $('#fillnote').textContent = { sent: 'Each block is a part of the work. The clover fills as your server gets ready.', ready: 'Every block is filled. Your server is ready.', rehearsal: 'Almost there. The lucky leaf fills when the rehearsal is done.' }[id] || 'Each block is a part of the work. The clover fills as your server gets ready.';
  }
  drawStages(); drawTalk();
  document.title = `${stages[at][1]}: your request: Clave`;
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
$$('[data-go]').forEach(b => b.onclick = () => { location.hash = b.dataset.go; });

/* fixed parts */
$('#ename').textContent = str(s.name) || 'Your event';
$('#what').textContent = `${soft}, ${version}, ${str(s.city)}`;
$('#sent').textContent = `${req.sample ? 'Sample request. ' : ''}Sent ${day(new Date(req.sent))}`;
const rows = (box, list) => $(box).replaceChildren(...list.map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', {}, v))));
rows('#sum', [['Software', `${soft}, ${version}`], ['Players', `Up to ${s.players}`], ['Event', `${when}, ${many(+s.days || 1, 'day')}`], ['Location', str(s.city)], ['World', s.world === 'own' ? 'My own' : `New, ${(+s.border || 5000).toLocaleString('en-GB')} blocks wide`], ['Extras', extras.length ? extras.map(k => extraNames[k]).join(', ') : 'None']]);
const ph = t => el('span', { className: 'ph', textContent: t });
const rehearse = dated && +s.before ? day(plus(-1)) : 'the day before the event';
rows('#offer', [
  ['Server', `${soft} ${version}, up to ${s.players} players`],
  ['Where', str(s.city)],
  ['Event', `${when}, ${many(+s.days || 1, 'day')}`],
  ['Before it', +s.before ? `${many(+s.before, 'day')} to set up, and a rehearsal on ${rehearse}` : 'No setup days. We advise at least one'],
  ['Included', ['A whole machine, only for your event', 'The panel for you and your staff',...(s.world !== 'own' && s.pregen ? ['Map generated in advance'] : []), ...extras.map(k => extraNames[k])].map((t, i) => i ? t[0].toLowerCase() + t.slice(1) : t).join(', ')],
  ['Afterwards', el('span', {}, 'You download the world, then the machine is wiped. Files are kept for ', ph('time to be decided'), '.')],
  ['Price', ph('Price to be set')],
  ['Offer valid', ph('Time to be decided')]]);
$('#setupday').textContent = dated && +s.before ? day(plus(-s.before)) : 'When the dates are agreed';
$('#checklead').textContent = questions ? `${many(questions, 'question')} for you. Answer in the messages, and we update the offer.` : 'Everything can run as you asked.';
$('#checklist').replaceChildren(...checks.map(([t, q]) => el('li', { className: q ? 'q' : 'ok' }, el('span', { textContent: t }), el('small', { textContent: q ? 'Question' : 'Fine' }))));
$('#rehearsewhen').textContent = `On ${rehearse}. Try the start once with your staff, so the real one has no surprises.`;
['Staff can sign in to the panel', 'Doors open, and players join in turn', ...(extras.includes('test') ? ['Simulated players fill the server'] : []), 'A backup is made and restored'].forEach(t => $('#practice').append(el('label', {}, el('input', { type: 'checkbox' }), t)));
$('#readywhen').textContent = `${when}, ${str(s.city)}`;
$('#need').textContent = { Paper: 'The normal game', Folia: 'The normal game', Vanilla: 'The normal game', Other: 'Depends on the software' }[s.software] || `The same ${kind}. Send them the list in good time`;

/* buttons that ask first */
$('#accept').onclick = async () => { if (await ask('Accept the offer?', 'Your dates are held for you. In this draft the price and payment are placeholders.', 'Accept', true)) { location.hash = 'confirmed'; toast('Offer accepted'); } };
$('#decline').onclick = async () => { if (await ask('Decline the offer?', 'We release the dates. You can change the request and ask for a new offer.', 'Decline')) { location.hash = 'sent'; toast('Offer declined. Change the request to get a new one'); } };
$('#withdraw').onclick = async () => {
  if (!await ask('Withdraw the request?', 'It is removed from this browser. Your setup stays, so you can send it again.', 'Withdraw')) return;
  try { localStorage.removeItem(KEY); } catch { /* nothing saved */ }
  toast('The request is withdrawn'); setTimeout(() => { location.href = '../setup/#review'; }, 1200);
};
$('#rehearsed').onclick = () => { location.hash = 'ready'; toast('Your server is ready'); };

/* shared */
function ask(title, text, yes, good) {
  const d = $('#ask'); $('#askh').textContent = title; $('#askp').textContent = text; $('#asky').textContent = yes;
  $('#asky').className = good ? 'main' : 'danger';
  d.returnValue = 'no'; d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}
let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 3200); }
route();
