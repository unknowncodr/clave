// catrack: the owner's own computer, run by the CatRack Host Agent. Clave connects to the agent from
// this browser; the key is only ever sent to the agent's own address.
let link = null, view = null;
const STATE = { connecting: 'Connecting...', online: 'Connected', reconnecting: 'Lost the connection, trying again', refused: 'Not connected', offline: 'Not connected' };

function connect(url, token, keep) {
  link?.close();
  link = new ClaveAgent.SocketLink(url, token);
  view = new ServerView($('#view'), link);
  link.on('state', s => {
    $('#pill').textContent = STATE[s] || s; $('#pill').className = s === 'online' ? 'on' : s === 'reconnecting' || s === 'connecting' ? 'wait' : '';
    if (s === 'online') {
      ClaveAgent.saved.set(url, token, keep);
      $('#gate').hidden = true; $('#view').hidden = false; $('#err').textContent = '';
      if (!view.open) view.drawList(true);
    }
    if (s === 'refused') { $('#gate').hidden = false; $('#view').hidden = true; $('#err').textContent = link.error; $('#go').disabled = false; }
    drawInfo();
  });
  link.on('permissions', drawInfo);
  link.connect();
}
function drawInfo() {
  const s = ClaveAgent.saved.get();
  $('#info').replaceChildren(...[['Machine', 'catrack, your own computer'], ['Address', s.url || 'None saved'], ['State', link ? STATE[link.state] || link.state : 'Not connected'],
    ['Key', link && link.perms.label ? `Accepted, as "${link.perms.label}"` : 'Not checked yet'], ['Kept', s.keep ? 'On this device until you forget it' : 'For this tab only']]
    .map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))));
  if (!link || !link.perms) return $('#perms').replaceChildren();
  const describe = p => !p ? 'Nothing' : ['admin', 'console'].filter(k => p[k]).map(k => ({ admin: 'start, stop and change settings', console: 'use the console and act on players' })[k]).join(', ') || 'look only';
  const rows = Object.entries(link.perms.servers || {}).map(([n, p]) => [n, describe(p)]);
  if (link.perms.default) rows.unshift(['Every server', describe(link.perms.default)]);
  $('#perms').replaceChildren(...rows.map(([n, d]) => el('li', {}, el('b', { textContent: n }), el('span', { textContent: d }))));
}

$('#conn').onsubmit = e => {
  e.preventDefault(); $('#err').textContent = ''; $('#go').disabled = true;
  connect($('#url').value.trim().replace(/\/ws\/?$/, '').replace(/\/$/, ''), $('#tok').value.trim(), $('#keep').checked);
  setTimeout(() => { $('#go').disabled = false; }, 4000);
};
$('#reconnect').onclick = () => { const s = ClaveAgent.saved.get(); if (s.url && s.token) connect(s.url, s.token, s.keep); else location.hash = 'servers'; };
$('#forget').onclick = async () => {
  if (!await ask('Disconnect and forget catrack?', 'The address and key are removed from this browser. Your servers keep running.', 'Forget it')) return;
  link?.close(); link = null; ClaveAgent.saved.forget(); $('#gate').hidden = false; $('#view').hidden = true; $('#tok').value = ''; $('#url').value = ''; location.hash = 'servers'; drawInfo(); toast('Forgotten in this browser');
};

const s = ClaveAgent.saved.get();
$('#url').value = s.url; $('#keep').checked = s.keep;
if (s.url && s.token) connect(s.url, s.token, s.keep);
drawInfo();
tabs('servers');
