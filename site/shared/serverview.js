// Every CatRack feature, in Clave's words: a list of servers with live numbers, and for each server
// its overview with graphs, console, players (with a Minecraft-style inventory) and settings.
// Works on any ClaveAgent link: the real agent or the sample one. Needs app.js, mcinv.js.
(() => {
  // the game's own heart and food sprites (newest version; they have looked the same for years)
  const HUD = 'https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@26.3/assets/minecraft/textures/gui/sprites/hud/';
  const fmtUp = ms => { if (ms == null) return ''; const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`; };
  const speed = tps => tps == null ? null : tps >= 19.5 ? ['Full speed', 'ok'] : tps >= 15 ? ['A little slow', 'warn'] : ['Slow', 'bad'];
  const GAMEMODES = ['Survival', 'Creative', 'Adventure', 'Spectator'];
  const dim = d => ({ 'minecraft:overworld': 'Overworld', 'minecraft:the_nether': 'Nether', 'minecraft:the_end': 'End' })[d] || String(d || '').replace(/^minecraft:/, '');
  const pos = p => (Array.isArray(p) ? p.map(n => Math.round(n)).join(', ') : 'Unknown');
  // the flat face (not the 3D head, which sits off-centre); Steve's face for names with no skin
  const STEVE = 'https://mc-heads.net/avatar/MHF_Steve/32';
  const head = name => { const i = el('img', { className: 'face', alt: '', width: 20, height: 20, loading: 'lazy' }); i.src = `https://mc-heads.net/avatar/${encodeURIComponent(name)}/32`; i.onerror = () => { i.onerror = () => { i.style.visibility = 'hidden'; }; i.src = STEVE; }; return i; };
  const icon = (s, st) => { const src = (st && st.icon) || s.icon; return src ? el('img', { className: 'sicon', src, alt: '' }) : el('span', { className: 'sicon none', textContent: (s.name[0] || '?').toUpperCase() }); };
  const QUICK = [['Who is on', 'list'], ['Save the world', 'save-all'], ['Make it day', 'time set day'], ['Clear weather', 'weather clear']];

  class ServerView {
    // root: an element to draw into. link: a ClaveAgent link. opts: { onOpen(name), onBack() }
    constructor(root, link, opts = {}) {
      this.root = root; this.link = link; this.opts = opts; this.open = null; this.tab = 'overview'; this.filter = 'all'; this.q = ''; this.ptab = 'online'; this.player = null; this.inv = null; this.cmdHistory = []; this.cmdAt = 0;
      link.on('*', (type, msg) => this.onMsg(type, msg));
    }
    onMsg(type, msg) {
      if (type === 'error') toast(msg.error);
      if (type === 'player_detail' && this.player && msg.uuid === this.player.uuid) this.drawPlayer(msg.data);
      if (type === 'vitals_set' && this.player && msg.uuid === this.player.uuid) { toast(`${this.player.name}: ${[msg.health != null && 'health', msg.food != null && 'food'].filter(Boolean).join(' and ')} filled`); this.link.send({ type: 'get_player', server: msg.server, uuid: msg.uuid }); }
      if (!this.root.isConnected) return;
      if (this.open) {
        if (type === 'console' && msg.server === this.open) return this.addLine(msg.line);
        if (type === 'stats' && msg.server !== this.open) return;
        if (['stats', 'history', 'server_list', 'permissions', 'log_history', 'known_players'].includes(type)) this.drawDetail(type);
      } else if (['stats', 'server_list', 'host_stats', 'permissions', 'state'].includes(type)) this.drawList();
    }

    /* ---------------- the list ---------------- */
    showList() { if (this.open) this.link.send({ type: 'unwatch' }); this.open = null; this.closePlayer(); this.drawList(true); }
    drawList(full) {
      const L = this.link, all = [...L.servers.values()].sort((a, b) => (b.status === 'online') - (a.status === 'online') || a.name.localeCompare(b.name));
      const running = all.filter(s => s.status === 'online'), players = running.reduce((t, s) => t + (L.stats.get(s.name)?.players?.online || 0), 0);
      if (full || !this.root.querySelector('.sv-list')) {
        this.root.replaceChildren(el('div', { className: 'sv-list' },
          el('div', { className: 'sv-tiles', id: 'svTiles' }),
          el('div', { className: 'sv-bar' },
            el('label', { className: 'sv-find' }, el('span', { className: 'sr', textContent: 'Find a server' }), el('input', { type: 'search', placeholder: 'Find a server', value: this.q, oninput: e => { this.q = e.target.value.toLowerCase(); this.drawList(); } })),
            el('div', { className: 'sv-seg', role: 'group', ariaLabel: 'Show' }, ...[['all', 'All'], ['online', 'Running'], ['offline', 'Stopped']].map(([k, t]) => el('button', { type: 'button', textContent: t, ariaPressed: String(k === this.filter), onclick: () => { this.filter = k; this.drawList(true); } }))),
            el('button', { type: 'button', textContent: 'Look for new servers', onclick: () => { L.send({ type: 'rescan' }); toast('Looking for server folders'); } })),
          el('div', { className: 'sv-grid', id: 'svGrid' })));
      }
      const h = L.host;
      $('#svTiles').replaceChildren(...[
        ['Servers running', `${running.length} of ${all.length}`], ['Players online', players],
        ['Machine processor', h ? `${Math.round(h.cpu)} %` : running.length ? `${Math.round(running.reduce((t, s) => t + (L.stats.get(s.name)?.cpu || 0), 0))} %` : '0 %'],
        ['Memory in use', h ? `${(h.memoryUsedMB / 1024).toFixed(1)} of ${(h.memoryTotalMB / 1024).toFixed(0)} GB` : `${(running.reduce((t, s) => t + (L.stats.get(s.name)?.memoryMB || 0), 0) / 1024).toFixed(1)} GB`],
      ].map(([k, v]) => el('div', { className: 'sv-tile' }, el('span', { textContent: k }), el('b', { textContent: v }))));
      const shown = all.filter(s => (this.filter === 'all' || s.status === this.filter) && (!this.q || s.name.toLowerCase().includes(this.q)));
      $('#svGrid').replaceChildren(...shown.map(s => {
        const st = L.stats.get(s.name), on = s.status === 'online', sp = speed(st?.tps);
        return el('button', { type: 'button', className: 'sv-card' + (on ? ' on' : ''), onclick: () => this.openServer(s.name) },
          el('span', { className: 'top' }, icon(s, st), el('span', { className: 'nm' }, el('b', { textContent: s.name }), el('span', { className: 'muted', textContent: `${s.version === 'unknown' ? 'Version unknown' : s.version}, port ${s.port}` }))),
          el('span', { className: 'state' + (on ? '' : ' off'), textContent: on ? 'Running' : 'Stopped' }),
          on && st ? el('span', { className: 'nums' }, el('span', { textContent: `${st.players ? st.players.online : 0} playing` }), el('span', { textContent: `${st.cpu ?? 0} % processor` }), el('span', { textContent: `${((st.memoryMB || 0) / 1024).toFixed(1)} GB` }), el('span', { textContent: fmtUp(st.uptimeMs) })) : el('span', { className: 'nums muted', textContent: on ? 'Reading numbers...' : 'Not running' }),
          sp ? el('span', { className: 'speed ' + sp[1], textContent: sp[0] }) : '');
      }), ...(shown.length ? [] : [el('p', { className: 'muted', textContent: all.length ? 'No server matches.' : 'No servers yet. Every folder next to the agent counts as a server.' })]));
    }

    /* ---------------- one server ---------------- */
    openServer(name) {
      this.open = name; this.tab = 'overview'; this.ptab = 'online';
      this.link.send({ type: 'watch', server: name }); this.link.send({ type: 'get_players', server: name });
      if (this.link.can(name, 'console')) this.link.send({ type: 'get_logs', server: name });
      this.drawDetail('all'); this.opts.onOpen?.(name);
    }
    drawDetail(why) {
      const L = this.link, s = L.servers.get(this.open);
      if (!s) { this.root.replaceChildren(el('p', { className: 'muted', textContent: 'This server is gone. It may have been renamed or removed.' }), el('button', { type: 'button', textContent: 'Back to all servers', onclick: () => { this.showList(); this.opts.onBack?.(); } })); return; }
      const on = s.status === 'online', admin = L.can(s.name, 'admin'), cons = L.can(s.name, 'console');
      if (why === 'all' || why === 'server_list' || why === 'permissions' || !this.root.querySelector('.sv-detail')) {
        const tabs = [['overview', 'Overview'], ...(cons ? [['console', 'Console']] : []), ['players', 'Players'], ...(admin ? [['settings', 'Settings']] : [])];
        if (!tabs.some(t => t[0] === this.tab)) this.tab = 'overview';
        this.root.replaceChildren(el('div', { className: 'sv-detail' },
          el('div', { className: 'sv-head' },
            el('button', { type: 'button', className: 'link', textContent: 'All servers', onclick: () => { this.showList(); this.opts.onBack?.(); } }),
            el('div', { className: 'who' }, icon(s, L.stats.get(s.name)), el('div', {}, el('h2', { textContent: s.name }), el('p', { className: 'muted' }, el('span', { className: 'state' + (on ? '' : ' off'), textContent: on ? 'Running' : 'Stopped' }), ` ${s.version}, port ${s.port}`))),
            admin ? el('div', { className: 'power' },
              on ? el('button', { type: 'button', textContent: 'Restart', onclick: async () => { if (await ask(`Restart ${s.name}?`, 'Players are disconnected and can join again in a minute.', 'Restart', true)) L.send({ type: 'restart', server: s.name }); } }) : '',
              on ? el('button', { type: 'button', className: 'danger', textContent: 'Stop', onclick: async () => { const n = L.stats.get(s.name)?.players?.online || 0; if (await ask(`Stop ${s.name}?`, n ? `${many(n, 'player')} will be disconnected. The world is saved first.` : 'The world is saved first.', 'Stop')) L.send({ type: 'stop', server: s.name }); } })
                : el('button', { type: 'button', className: 'main', textContent: 'Start', onclick: () => { L.send({ type: 'start', server: s.name }); toast(`Starting ${s.name}`); } })) : el('p', { className: 'muted small', textContent: 'You can look, but not start or stop it.' })),
          el('div', { className: 'sv-tabs', role: 'tablist' }, ...tabs.map(([k, t]) => el('button', { type: 'button', role: 'tab', ariaSelected: String(k === this.tab), textContent: t, onclick: () => { this.tab = k; this.drawDetail('all'); } }))),
          el('div', { className: 'sv-pane', id: 'svPane' })));
        this.drawPane();
      } else if (this.tab === 'overview' || (this.tab === 'players' && why === 'known_players') || (this.tab === 'players' && why === 'stats')) this.drawPane(why);
    }
    drawPane(why) {
      const L = this.link, s = L.servers.get(this.open), st = L.stats.get(this.open) || {}, on = s.status === 'online', pane = $('#svPane');
      if (!pane) return;
      if (this.tab === 'overview') {
        const sp = speed(st.tps), hist = L.history.get(this.open) || [];
        if (!pane.querySelector('.sv-ov') || why !== 'stats') {
          pane.replaceChildren(el('div', { className: 'sv-ov' },
            el('div', { className: 'sv-tiles', id: 'svNow' }),
            el('div', { className: 'sv-charts' }, ...[['cpu', 'Processor', ' %'], ['memoryMB', 'Memory', ' MB'], ['mspt', 'Time per tick', ' ms']].map(([k, t]) =>
              el('figure', { className: 'sv-chart' }, el('figcaption', { textContent: t }), el('div', { className: 'chart', id: 'ch_' + k, role: 'group', ariaLabel: `${t}, last 15 minutes. Use the arrow keys to read values.` })))),
            el('div', { className: 'sv-online' }, el('h3', { textContent: 'Playing now' }), el('div', { className: 'chips', id: 'svChips' }))));
        }
        $('#svNow').replaceChildren(...[
          ['Players', on && st.players ? `${st.players.online} of ${st.players.max}` : '0'], ['Game speed', on ? (sp ? sp[0] : 'Measuring') : 'Stopped', sp && sp[1]],
          ['Processor', on && st.cpu != null ? `${st.cpu} %` : '0 %'], ['Memory', on && st.memoryMB != null ? `${(st.memoryMB / 1024).toFixed(1)} GB` : '0 GB'],
          ['Running for', on ? fmtUp(st.uptimeMs) || '...' : 'Not running'], ['Message of the day', st.motd ? String(st.motd).replace(/§./g, '').slice(0, 60) : '...'],
        ].map(([k, v, c]) => el('div', { className: 'sv-tile' + (c ? ' ' + c : '') }, el('span', { textContent: k }), el('b', { textContent: v }))));
        const pts = (k, scale = 1) => { const h = hist.filter(x => x[k] != null).slice(-120); if (h.length < 2) return null; return h.map(x => ({ at: new Date(x.t).toTimeString().slice(0, 5), v: +(x[k] * scale).toFixed(1) })); };
        for (const [k, max, limit, text] of [["cpu", 100], ["memoryMB", Math.ceil(Math.max(1024, (s.ramMB || 0), ...hist.map(x => x.memoryMB || 0)) * 1.1 / 1024) * 1024], ['mspt', 60, 50, 'Limit, 50 ms']]) {
          const box = $('#ch_' + k), p = pts(k);
          if (!p) { box.replaceChildren(el('p', { className: 'muted', textContent: on ? (k === 'mspt' ? 'Measured while this page is open, on Minecraft 1.20.3 and newer.' : 'Collecting...') : 'Not running.' })); continue; }
          lineChart(box, p, { max: Math.ceil(max), limit, limitText: text, unit: k === 'cpu' ? ' %' : k === 'mspt' ? ' ms' : ' MB' });
        }
        const sample = on && st.players && st.players.sample || [];
        $('#svChips').replaceChildren(...(sample.length ? sample.map(p => el('button', { type: 'button', className: 'chip', onclick: () => this.openPlayer({ name: p.name, uuid: p.uuid || p.id, online: true }) }, head(p.name), p.name)) : [el('p', { className: 'muted', textContent: on ? (st.players?.online ? 'Players are on, but the server does not share their names.' : 'Nobody right now.') : 'The server is stopped.' })]));
        return;
      }
      if (this.tab === 'console') {
        if (why) return;
        const log = el('div', { className: 'log', id: 'svLog', role: 'log', tabIndex: 0, ariaLabel: `${s.name} console` });
        (L.console.get(this.open) || []).forEach(l => log.append(el('div', { textContent: l })));
        const input = el('input', { id: 'svCmd', autocomplete: 'off', spellcheck: false, placeholder: on ? 'Type a command, like list or say hello' : 'Start the server to send commands', disabled: !on, onkeydown: e => {
          if (e.key === 'Enter') this.sendCmd(input.value);
          else if (e.key === 'ArrowUp' && this.cmdHistory.length) { e.preventDefault(); this.cmdAt = Math.max(0, this.cmdAt - 1); input.value = this.cmdHistory[this.cmdAt] || ''; }
          else if (e.key === 'ArrowDown') { e.preventDefault(); this.cmdAt = Math.min(this.cmdHistory.length, this.cmdAt + 1); input.value = this.cmdHistory[this.cmdAt] || ''; }
        } });
        pane.replaceChildren(el('div', { className: 'sv-console' }, log,
          el('div', { className: 'row' }, input, el('button', { type: 'button', textContent: 'Send', disabled: !on, onclick: () => this.sendCmd(input.value) })),
          el('div', { className: 'quick' }, el('span', { className: 'muted', textContent: 'Quick:' }), ...QUICK.map(([t, c]) => el('button', { type: 'button', textContent: t, disabled: !on, onclick: () => this.sendCmd(c) })),
            el('button', { type: 'button', textContent: 'Say to everyone', disabled: !on, onclick: () => { input.value = 'say '; input.focus(); } }))));
        log.scrollTop = log.scrollHeight; return;
      }
      if (this.tab === 'players') {
        const sample = on && st.players && st.players.sample || [], onlineNames = new Set(sample.map(p => p.name.toLowerCase()));
        const offline = (L.known.get(this.open) || []).filter(p => !onlineNames.has(p.name.toLowerCase()));
        const list = this.ptab === 'online' ? sample.map(p => ({ name: p.name, uuid: p.uuid || p.id, online: true })) : offline.map(p => ({ ...p, online: false }));
        const keep = pane.querySelector('#svPq')?.value || '';
        const shown = list.filter(p => !keep || p.name.toLowerCase().includes(keep.toLowerCase()));
        if (why === 'stats' && pane.contains(document.activeElement)) return;
        pane.replaceChildren(el('div', { className: 'sv-players' },
          el('div', { className: 'sv-bar' },
            el('div', { className: 'sv-seg', role: 'group', ariaLabel: 'Players' }, el('button', { type: 'button', textContent: `Playing now ${sample.length}`, ariaPressed: String(this.ptab === 'online'), onclick: () => { this.ptab = 'online'; this.drawPane(); } }),
              el('button', { type: 'button', textContent: `Have played ${offline.length}`, ariaPressed: String(this.ptab === 'offline'), onclick: () => { this.ptab = 'offline'; L.send({ type: 'get_players', server: this.open }); this.drawPane(); } })),
            el('label', { className: 'sv-find' }, el('span', { className: 'sr', textContent: 'Find a player' }), el('input', { type: 'search', id: 'svPq', placeholder: 'Find a player', value: keep, oninput: () => this.drawPane() }))),
          el('div', { className: 'chips big' }, ...(shown.length ? shown.map(p => el('button', { type: 'button', className: 'chip', onclick: () => this.openPlayer(p) }, head(p.name), p.name)) : [el('p', { className: 'muted', textContent: this.ptab === 'online' ? (on ? 'Nobody is playing right now.' : 'The server is stopped.') : 'Nobody else has played here yet.' })]))));
        if (keep) { const q = $('#svPq'); q.focus(); q.setSelectionRange(keep.length, keep.length); }
        return;
      }
      if (this.tab === 'settings') {
        if (why) return;
        const gb = s.ramMB ? s.ramMB / 1024 : 0;
        pane.replaceChildren(el('form', { className: 'sv-settings', onsubmit: e => {
          e.preventDefault(); const own = $('#svOwn').checked, mb = own ? null : Math.round(+$('#svMb').value), port = +$('#svPort').value;
          if (!own && !(mb >= 512 && mb <= 65536)) return toast('Memory must be between 512 MB and 64 GB');
          if (!(Number.isInteger(port) && port >= 1 && port <= 65535)) return toast('The port must be a number from 1 to 65535');
          L.send({ type: 'set_ram', server: s.name, ramMB: mb }); if (port !== s.port) L.send({ type: 'set_port', server: s.name, port });
          toast(on ? 'Saved. It takes effect when the server starts again' : 'Saved');
        } },
          el('div', { className: 'field' }, el('span', {}, 'Memory', el('small', { textContent: 'How much the server may use. More helps with many players or mods.' })), el('span', { className: 'gbs' },
            el('input', { type: 'range', id: 'svGb', min: 1, max: 32, step: 1, value: gb || 4, disabled: !s.ramMB, ariaLabel: 'Memory in GB', oninput: e => { $('#svMb').value = e.target.value * 1024; $('#svGbv').textContent = e.target.value + ' GB'; } }),
            el('b', { id: 'svGbv', textContent: s.ramMB ? `${gb.toFixed(gb % 1 ? 1 : 0)} GB` : 'From its start script' }))),
          el('label', { className: 'field' }, el('span', {}, "Use the server's own start script", el('small', { textContent: 'Its start.bat or run.bat decides the memory, as when you start it by hand.' })),
            el('input', { type: 'checkbox', id: 'svOwn', checked: !s.ramMB, onchange: e => { $('#svGb').disabled = e.target.checked; $('#svMb').disabled = e.target.checked; $('#svGbv').textContent = e.target.checked ? 'From its start script' : $('#svGb').value + ' GB'; } })),
          el('details', { className: 'adv' }, el('summary', { textContent: 'Advanced' }),
            el('label', { className: 'field' }, el('span', {}, 'Memory in MB', el('small', { textContent: 'Exact value, from 512 to 65536.' })), el('input', { type: 'number', id: 'svMb', min: 512, max: 65536, step: 128, value: s.ramMB || 4096, disabled: !s.ramMB })),
            el('label', { className: 'field' }, el('span', {}, 'Port', el('small', { textContent: 'Players add it after the address. 25565 is the usual one.' })), el('input', { type: 'number', id: 'svPort', min: 1, max: 65535, value: s.port }))),
          el('p', {}, el('button', { className: 'main', textContent: 'Save' }), ' ', el('span', { className: 'muted small', textContent: on ? 'Changes take effect at the next start.' : '' }))));
      }
    }
    sendCmd(text) {
      const t = String(text || '').trim(); if (!t) return;
      this.link.send({ type: 'command', server: this.open, text: t }); this.cmdHistory.push(t); this.cmdAt = this.cmdHistory.length;
      const i = $('#svCmd'); if (i) i.value = '';
    }
    addLine(line) { const log = $('#svLog'); if (!log) return; const end = log.scrollHeight - log.scrollTop - log.clientHeight < 40; log.append(el('div', { textContent: line })); while (log.childElementCount > 1000) log.firstChild.remove(); if (end) log.scrollTop = log.scrollHeight; }

    /* ---------------- a player ---------------- */
    openPlayer(p) {
      this.player = p; this.view = 'inventory';
      let d = $('#svPlayer');
      if (!d) {
        d = el('dialog', { id: 'svPlayer', className: 'sv-player' }); document.body.append(d);
        d.addEventListener('close', () => this.closePlayer(true));
        d.addEventListener('click', e => { if (e.target === d) d.close(); });
      }
      d.replaceChildren(el('div', { className: 'dhead' }, el('h2', {}, head(p.name), p.name), el('button', { type: 'button', className: 'link', textContent: 'Close', onclick: () => d.close() })), el('p', { className: 'muted', textContent: 'Reading the player file...' }));
      if (!d.open) d.showModal();
      this.link.send({ type: 'get_player', server: this.open, uuid: p.uuid });
    }
    drawPlayer(data) {
      const d = $('#svPlayer'), p = this.player, L = this.link; if (!d || !p) return;
      const s = L.servers.get(this.open), running = s && s.status === 'online', act = running && L.can(this.open, 'console'), f = data.flags || {};
      const cmd = async (text, confirmText) => { if (confirmText && !await ask(confirmText[0], confirmText[1], confirmText[2])) return; L.send({ type: 'command', server: this.open, text }); toast(`Sent: ${text}`); setTimeout(() => { if (this.player === p) L.send({ type: 'get_player', server: this.open, uuid: p.uuid }); }, 900); };
      // health and food as the game draws them: hearts fill from the left, food from the right
      const canFill = L.can(this.open, 'admin');
      const icon = (layers, cls) => el('span', { className: 'hud-i ' + cls }, ...layers.map(u => el('img', { src: HUD + u + '.png', alt: '', width: 9, height: 9, draggable: false })));
      const hearts = (v, max) => { const n = Math.ceil(max / 2), rows = []; for (let r = 0; r * 10 < n; r++) rows.push(el('span', { className: 'hud-row' }, ...Array.from({ length: Math.min(10, n - r * 10) }, (_, j) => { const i = r * 10 + j; return icon(['heart/container', ...(v >= i * 2 + 2 ? ['heart/full'] : v > i * 2 ? ['heart/half'] : [])], 'heart'); }))); return el('span', { className: 'hud' }, ...rows.reverse()); };
      const food = v => el('span', { className: 'hud food' }, el('span', { className: 'hud-row' }, ...Array.from({ length: 10 }, (_, k) => { const i = 9 - k; return icon(['food_empty', ...(v >= i * 2 + 2 ? ['food_full'] : v > i * 2 ? ['food_half'] : [])], 'shank'); })));
      const vital = (k, v, max, drawn, what, b) => el('div', { className: 'vital' }, el('div', { className: 'vh' }, el('span', { textContent: k }), el('b', { textContent: `${Math.round(v * 10) / 10} of ${max}` })),
        el('div', { className: 'vr' }, el('span', { role: 'img', ariaLabel: `${k}: ${Math.round(v * 10) / 10} of ${max}` }, drawn), canFill ? el('button', { type: 'button', textContent: b, disabled: v >= max, title: v >= max ? 'Already full' : '', onclick: () => L.send({ type: 'set_vitals', server: this.open, uuid: p.uuid, [what]: true }) }) : ''));
      const hp = data.health ?? 0, hpMax = Math.max(20, Math.ceil(hp));
      const rows = [];
      if (data.hasData) rows.push(['Where', `${pos(data.pos)} in the ${dim(data.dimension)}`], ['Last death', data.death ? `${pos(data.death.pos)} in the ${dim(data.death.dimension)}` : 'Never'], ['Experience', `Level ${data.xpLevel ?? 0}`], ['Game mode', GAMEMODES[data.gameMode] || String(data.gameMode ?? 'Unknown')]);
      if (data.stats) rows.push(['Played', `${(data.stats.playTimeTicks / 72000).toFixed(1)} hours`], ['Deaths', data.stats.deaths], ['Mobs killed', data.stats.mobKills], ['Players killed', data.stats.playerKills], ['Walked', `${(data.stats.walkCm / 100000).toFixed(1)} km`], ['Jumps', data.stats.jumps]);
      const badges = [f.op && 'Operator', f.whitelisted && 'On the whitelist', f.banned && 'Banned'].filter(Boolean);
      const invBox = el('div', { className: 'pinv' });
      d.replaceChildren(
        el('div', { className: 'dhead' }, el('h2', {}, head(p.name), p.name, el('span', { className: 'tag' + (p.online ? '' : ' off'), textContent: p.online ? 'Playing now' : 'Offline' }), ...badges.map(b => el('span', { className: 'tag', textContent: b }))), el('button', { type: 'button', className: 'link', textContent: 'Close', onclick: () => d.close() })),
        el('div', { className: 'pgrid' },
          el('div', {}, data.hasData ? el('div', { className: 'sv-seg', role: 'group', ariaLabel: 'Show' }, ...[['inventory', 'Inventory'], ['ender', 'Ender chest']].map(([k, t]) => el('button', { type: 'button', textContent: t, ariaPressed: String(this.view === k), onclick: e => { this.view = k; [...e.target.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.target))); this.inv?.setView(k); } }))) : '',
            data.hasData ? invBox : el('p', { className: 'muted', textContent: 'No saved data for this player yet. It appears after their first autosave.' }),
            data.hasData ? el('p', { className: 'muted small', textContent: 'As of the last save. Point at an item for its details; open shulker boxes and other containers.' }) : ''),
          el('div', { className: 'pside' },
            data.hasData && (data.health != null || data.food != null) ? el('div', { className: 'vitals' }, vital('Health', hp, hpMax, hearts(hp, hpMax), 'health', 'Heal'), vital('Hunger', data.food ?? 0, 20, food(data.food ?? 0), 'food', 'Feed'),
              canFill ? el('p', { className: 'muted small', textContent: p.online ? 'Works straight away in the game.' : 'Offline: their save file is changed, so it shows when they next join.' }) : '') : '',
            el('dl', { className: 'facts' }, ...rows.map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))),
            act ? el('div', { className: 'act' },
              el('button', { type: 'button', textContent: 'Refresh', onclick: () => { cmd('save-all'); } }),
              el('button', { type: 'button', textContent: 'Kick', disabled: !p.online, onclick: () => cmd(`kick ${p.name}`, [`Kick ${p.name}?`, 'They can join again straight away.', 'Kick']) }),
              f.banned ? el('button', { type: 'button', textContent: 'Unban', onclick: () => cmd(`pardon ${p.name}`) }) : el('button', { type: 'button', className: 'danger', textContent: 'Ban', onclick: () => cmd(`ban ${p.name}`, [`Ban ${p.name}?`, 'They cannot join this server until you unban them.', 'Ban']) }),
              el('button', { type: 'button', textContent: f.whitelisted ? 'Take off the whitelist' : 'Put on the whitelist', onclick: () => cmd(`whitelist ${f.whitelisted ? 'remove' : 'add'} ${p.name}`) }),
              el('button', { type: 'button', textContent: f.op ? 'Remove operator' : 'Make operator', onclick: () => cmd(`${f.op ? 'deop' : 'op'} ${p.name}`, f.op ? null : [`Make ${p.name} an operator?`, 'Operators can use every command, including stopping the server.', 'Make operator']) }))
              : el('p', { className: 'muted small', textContent: running ? 'You can look, but not act on players here.' : 'Start the server to act on players.' }))));
      this.inv?.dispose(); this.inv = data.hasData ? McInv.mount(invBox, { ...data, uuid: data.uuid || p.uuid }, this.view, { version: s && s.version }) : null;
    }
    closePlayer(fromDialog) { this.inv?.dispose(); this.inv = null; this.player = null; const d = $('#svPlayer'); if (d && d.open && !fromDialog) d.close(); }
  }
  window.ServerView = ServerView;
})();
