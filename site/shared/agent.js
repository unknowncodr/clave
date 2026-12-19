// Talking to a CatRack Host Agent, or to a stand-in that speaks the same protocol with sample data.
// Both keep the same state and send the same messages, so one server view works for either.
// Protocol: see the agent's README. Nothing here stores or sends the token anywhere but the agent.
(() => {
  class Link {
    constructor() {
      this.servers = new Map(); this.stats = new Map(); this.history = new Map(); this.console = new Map(); this.known = new Map(); this.host = null;
      this.perms = { default: null, servers: {} }; this.state = 'offline'; this.error = ''; this.handlers = new Map();
    }
    on(type, fn) { if (!this.handlers.has(type)) this.handlers.set(type, new Set()); this.handlers.get(type).add(fn); return () => this.handlers.get(type).delete(fn); }
    emit(type, data) { for (const fn of this.handlers.get(type) || []) try { fn(data); } catch (e) { console.error(e); } for (const fn of this.handlers.get('*') || []) try { fn(type, data); } catch (e) { console.error(e); } }
    setState(s, error = '') { this.state = s; this.error = error; this.emit('state', s); }
    can(name, what) { const p = this.perms.servers[name] || this.perms.default || {}; return p[what] === true; }
    // the same handling CatRack's own dashboard does, so both read the agent alike
    receive(msg) {
      switch (msg.type) {
        case 'permissions': this.perms = { label: msg.label, default: msg.default || null, servers: msg.servers || {} }; break;
        case 'server_list':
          this.servers = new Map((msg.servers || []).map(s => [s.name, s]));
          for (const n of [...this.history.keys()]) if (this.servers.get(n)?.status !== 'online') this.history.delete(n);
          break;
        case 'console': { const l = this.console.get(msg.server) || []; l.push(msg.line); if (l.length > 1000) l.shift(); this.console.set(msg.server, l); break; }
        case 'log_history': this.console.set(msg.server, (msg.lines || []).slice()); break;
        case 'history': { const off = Date.now() - msg.now; this.history.set(msg.server, (msg.samples || []).map(s => ({ ...s, t: s.t + off }))); break; }
        case 'stats': {
          this.stats.set(msg.server, { ...(this.stats.get(msg.server) || {}), ...msg.data });
          const h = this.history.get(msg.server) || []; h.push({ t: Date.now(), cpu: msg.data.cpu ?? null, memoryMB: msg.data.memoryMB ?? null, tps: msg.data.tps ?? null, mspt: msg.data.mspt ?? null });
          while (h.length > 225) h.shift(); this.history.set(msg.server, h); break;
        }
        case 'host_stats': this.host = msg.data; break;
        case 'known_players': this.known.set(msg.server, msg.players || []); break;
      }
      this.emit(msg.type, msg);
    }
  }

  /* the real agent, over a WebSocket */
  class SocketLink extends Link {
    constructor(url, token) { super(); this.url = url; this.token = token; this.ws = null; this.wasOnline = false; this.timer = null; this.closed = false; }
    wsUrl() { const u = new URL('/ws', this.url); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.searchParams.set('token', this.token); return u.toString(); }
    connect() {
      clearTimeout(this.timer); this.closed = false;
      let url; try { url = this.wsUrl(); } catch { return this.setState('refused', 'That address is not a web address.'); }
      this.setState(this.wasOnline ? 'reconnecting' : 'connecting');
      const ws = this.ws = new WebSocket(url); let opened = false;
      ws.onopen = () => { opened = true; this.wasOnline = true; this.setState('online'); };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } this.receive(m); };
      ws.onclose = async () => {
        if (this.closed || ws !== this.ws) return;
        if (this.wasOnline) { this.setState('reconnecting'); this.timer = setTimeout(() => this.connect(), 4000); return; }
        if (opened) return;
        // tell "wrong token" from "can't reach it": the agent's /status answers without a token
        let reachable = false;
        try { await fetch(new URL('/status', this.url), { mode: 'no-cors', cache: 'no-store' }); reachable = true; } catch { /* not reachable */ }
        const local = /^(localhost|127\.|\[::1\]|10\.|192\.168\.)/.test(new URL(this.url).hostname) && location.protocol === 'https:';
        this.setState('refused', local ? 'Your browser blocks this website from reaching your own computer directly. Use the tunnel address, or allow local network access for this site in the browser.'
          : reachable ? 'Something answered at that address, but the connection was refused. Check the key, and that the tunnel leads to the agent.' : 'Could not reach the agent at that address. Is it running, and is the tunnel up?');
      };
    }
    send(msg) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(msg)); return true; } return false; }
    close() { this.closed = true; clearTimeout(this.timer); try { this.ws?.close(); } catch { /* already closed */ } this.setState('offline'); }
  }

  /* a stand-in agent in the browser: sample servers, made-up numbers, same messages */
  class SampleLink extends Link {
    constructor(list) {
      super(); this.list = list; this.started = new Map(); this.rnd = (s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)(42); this.timer = null; this.watching = null; this.tick = new Map();
    }
    connect() {
      this.setState('connecting');
      setTimeout(() => {
        this.setState('online');
        this.receive({ type: 'permissions', label: 'sample', default: { console: true, admin: true, files: false, logs: false }, servers: {} });
        for (const s of this.list) if (s.status === 'online') this.started.set(s.name, Date.now() - (2 + this.rnd() * 30) * 3600e3);
        this.sendList();
        for (const s of this.list) this.console.set(s.name, this.boot(s));
        this.timer = setInterval(() => this.poll(), 2000); this.poll();
      }, 150);
    }
    close() { clearInterval(this.timer); this.setState('offline'); }
    sendList() { this.receive({ type: 'server_list', servers: this.list.map(s => ({ ...s })) }); }
    boot(s) { return s.status === 'online' ? [`[Server thread/INFO]: Starting minecraft server version ${s.version}`, `[Server thread/INFO]: Preparing level "world"`, '[Server thread/INFO]: Done (6.214s)! For help, type "help"'] : []; }
    line(name, text) { const t = new Date().toTimeString().slice(0, 8); this.receive({ type: 'console', server: name, line: `[${t}] [Server thread/INFO]: ${text}` }); }
    players(name) { const s = this.list.find(x => x.name === name); return s && s.status === 'online' ? ClaveSamples.players.slice(0, s.crowd ?? 3) : []; }
    poll() {
      for (const s of this.list) {
        if (s.status !== 'online') continue;
        const crowd = this.players(s.name), load = 8 + crowd.length * 6 + this.rnd() * 10, mspt = +(4 + crowd.length * 2.4 + this.rnd() * 6).toFixed(1);
        const watched = this.watching === s.name;
        this.receive({ type: 'stats', server: s.name, data: { uptimeMs: Date.now() - this.started.get(s.name), cpu: +load.toFixed(1), memoryMB: Math.round((s.ramMB || 4096) * (.45 + this.rnd() * .2)),
          players: { online: crowd.length, max: 20, sample: crowd.map(p => ({ name: p.name, id: p.uuid, uuid: p.uuid })) }, icon: null, motd: s.motd || 'A Minecraft Server',
          ...(watched ? { tps: mspt <= 50 ? 20 : +(1000 / mspt).toFixed(1), mspt } : {}) } });
      }
      const up = this.list.filter(s => s.status === 'online');
      this.receive({ type: 'host_stats', data: { cpu: +(6 + up.length * 7 + this.rnd() * 5).toFixed(1), memoryUsedMB: 9000 + up.length * 3500, memoryTotalMB: 65536, uptimeMs: 9 * 864e5 } });
      if (this.rnd() < .25) { const s = up[Math.floor(this.rnd() * up.length)]; if (s) this.line(s.name, `<${this.players(s.name)[0]?.name || 'player_007'}> ${['anyone got iron?', 'gg', 'meet at spawn', 'nice build!'][Math.floor(this.rnd() * 4)]}`); }
    }
    send(msg) {
      const s = this.list.find(x => x.name === msg.server), err = e => this.receive({ type: 'error', error: e });
      setTimeout(() => {
        switch (msg.type) {
          case 'rescan': this.sendList(); break;
          case 'start': if (!s) return err('Unknown server'); if (s.status === 'online') return err('Already running');
            s.status = 'online'; this.started.set(s.name, Date.now()); this.sendList(); this.receive({ type: 'status_change', server: s.name, status: 'online' }); this.boot(s).forEach(l => this.line(s.name, l.replace(/^\[Server thread\/INFO\]: /, ''))); break;
          case 'stop': if (!s) return err('Unknown server'); this.line(s.name, 'Stopping the server'); s.status = 'offline'; this.stats.delete(s.name); this.sendList(); this.receive({ type: 'status_change', server: s.name, status: 'offline' }); break;
          case 'restart': this.send({ type: 'stop', server: msg.server }); setTimeout(() => this.send({ type: 'start', server: msg.server }), 900); break;
          case 'command': {
            if (!s || s.status !== 'online') return err('Server is not running');
            const t = String(msg.text || ''), [c, ...a] = t.split(/\s+/);
            this.receive({ type: 'console', server: s.name, line: `> ${t}` });
            const out = { list: `There are ${this.players(s.name).length} of a max of 20 players online: ${this.players(s.name).map(p => p.name).join(', ')}`, 'save-all': 'Saved the game', say: `[Server] ${a.join(' ')}`,
              time: `Set the time to ${a[1] || 'day'}`, weather: `Set the weather to ${a[0] || 'clear'}`, kick: `Kicked ${a[0]}`, ban: `Banned ${a[0]}`, pardon: `Unbanned ${a[0]}`, op: `Made ${a[0]} a server operator`, deop: `Made ${a[0]} no longer a server operator`,
              whitelist: `${a[0] === 'remove' ? 'Removed' : 'Added'} ${a[1]} ${a[0] === 'remove' ? 'from' : 'to'} the whitelist`, effect: `Applied effect to ${a[1]}`, help: 'Sample server: try list, say, time set day, weather clear, save-all' }[c];
            this.line(s.name, out || `Unknown or incomplete command, see below for error: ${t}`); break;
          }
          case 'get_logs': this.receive({ type: 'log_history', server: msg.server, lines: (this.console.get(msg.server) || []).slice() }); break;
          case 'watch': this.watching = msg.server; this.receive({ type: 'history', server: msg.server, now: Date.now(), samples: Array.from({ length: 60 }, (_, i) => { const m = +(6 + this.rnd() * 9 + (i > 40 && i < 46 ? 20 : 0)).toFixed(1); return { t: Date.now() - (60 - i) * 4000, cpu: +(10 + this.rnd() * 25).toFixed(1), memoryMB: Math.round((s?.ramMB || 4096) * (.45 + this.rnd() * .2)), tps: m <= 50 ? 20 : +(1000 / m).toFixed(1), mspt: m }; }) }); break;
          case 'unwatch': this.watching = null; break;
          case 'set_ram': if (s) { s.ramMB = msg.ramMB; this.sendList(); } break;
          case 'set_port': if (s) { s.port = msg.port; this.sendList(); } break;
          case 'get_players': this.receive({ type: 'known_players', server: msg.server, players: ClaveSamples.players }); break;
          case 'get_player': { const i = ClaveSamples.players.findIndex(p => p.uuid === msg.uuid); this.receive({ type: 'player_detail', server: msg.server, uuid: msg.uuid, data: { ...ClaveSamples.player(msg.uuid, Math.max(0, i)), ...(this.vitals?.get(msg.server + '|' + msg.uuid) || {}) } }); break; }
          case 'set_vitals': {
            // like the real agent: the save file is changed, so offline players count too
            this.vitals ||= new Map();
            const k = msg.server + '|' + msg.uuid, v = { ...(this.vitals.get(k) || {}) }, name = ClaveSamples.players.find(p => p.uuid === msg.uuid)?.name;
            if (msg.health) v.health = 20; if (msg.food) v.food = 20;
            this.vitals.set(k, v);
            if (s?.status === 'online' && name) { if (msg.health) this.line(s.name, `Applied effect Instant Health to ${name}`); if (msg.food) this.line(s.name, `Applied effect Saturation to ${name}`); }
            this.receive({ type: 'vitals_set', server: msg.server, uuid: msg.uuid, ...v }); break;
          }
          default: err(`Unknown message type: ${msg.type}`);
        }
      }, 120);
      return true;
    }
  }

  /* where the private connection is kept: the address in this browser, the token only for this tab unless asked */
  const KEYS = { url: 'clave-catrack-url', token: 'clave-catrack-token', keep: 'clave-catrack-keep' };
  const saved = {
    get() { try { const keep = localStorage.getItem(KEYS.keep) === '1'; return { url: localStorage.getItem(KEYS.url) || '', token: (keep ? localStorage : sessionStorage).getItem(KEYS.token) || '', keep }; } catch { return { url: '', token: '', keep: false }; } },
    set(url, token, keep) { try { localStorage.setItem(KEYS.url, url); localStorage.setItem(KEYS.keep, keep ? '1' : '0'); (keep ? localStorage : sessionStorage).setItem(KEYS.token, token); (keep ? sessionStorage : localStorage).removeItem(KEYS.token); } catch { /* private window */ } },
    forget() { try { for (const k of Object.values(KEYS)) { localStorage.removeItem(k); sessionStorage.removeItem(k); } } catch { /* nothing saved */ } },
    known() { try { return !!localStorage.getItem(KEYS.url); } catch { return false; } },
  };
  window.ClaveAgent = { Link, SocketLink, SampleLink, saved };
})();
