// Ein Raum = eine Partie. Enthält Lobby, Brettspiel-Ablauf und Minispiel-Steuerung.
import { randomBytes, randomInt } from 'node:crypto';
import { WORLDS, buildBoard } from '../shared/worlds.js';
import { RULES, PLAY, LEVELS, COLORS, ITEMS, MINIGAMES, REACTIONS, playable, gamesForWorld, rankScores, teamScores, togetherGoal, formatScore, rng } from '../shared/rules.js';
import { Arena } from './arena.js';
import { Malen } from './malen.js';
import { boardFlow } from './board.js';
import { STATS, pack, unpack } from './save.js';

const BOT_NAMES = ['Berta', 'Günther', 'Heidi', 'Kalle', 'Uschi', 'Otto', 'Trudi', 'Waldi'];
const pick = (a) => a[randomInt(a.length)];
const freshStats = () => Object.fromEntries(STATS.map((k) => [k, 0]));
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = randomInt(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const cleanName = (s) => String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);

export class Room {
  /** @param opts.speed Zeitfaktor (Tests setzen ihn klein) */
  constructor(code, opts = {}) {
    this.code = code;
    this.speed = opts.speed ?? 1;
    this.conns = new Set();
    this.players = [];
    this.avatars = new Map();
    this.hostId = null;
    this.play = 'brett';
    this.world = 'garten';
    this.rounds = 8;
    this.level = 1;
    this.phase = 'lobby';
    this.timers = new Set();
    this.lastSeen = Date.now();
    this.gemalt = new Set(); // Wörter, die beim Montagsmaler schon dran waren
    this.played = {}; // wie oft welches Minispiel schon dran war
    this.saved = null; // geladener Spielstand, solange die Lobby offen ist
    this.resetGame();
  }

  resetGame() {
    this.round = 0;
    this.turn = null;
    this.order = [];
    this.crown = null;
    this.flood = false;
    this.passage = null; // offener Geheimgang im Geisterschloss
    this.hot = []; // Felder unter Lava im Dino-Vulkan
    this.stands = [];
    this.tally = null;
    this.prompt = null;
    this.mg = null;
    this.final = null;
  }

  // ---------- Zeit ----------
  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms * this.speed);
    this.timers.add(t);
    return t;
  }
  /** Pause im Ablauf. Lässt sich überspringen, siehe skip(). */
  sleep(ms) {
    return new Promise((r) => {
      const t = this.later(ms, () => { if (this.nap?.t === t) this.nap = null; r(); });
      this.nap = { t, r };
    });
  }
  /** Beendet die laufende Animation vorzeitig. Das Ergebnis steht da schon längst fest. */
  skip() {
    const n = this.nap;
    if (!n) return;
    this.nap = null;
    clearTimeout(n.t); this.timers.delete(n.t);
    this.ev('skip');
    n.r();
  }
  /** Bricht den laufenden Spielablauf ab; offene Versprechen verfallen einfach. */
  stopFlow() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    clearInterval(this.loop);
    this.loop = null;
    this.arena = null;
    this.malen = null;
    this.prompt = null;
    this.nap = null;
  }
  destroy() { this.stopFlow(); this.dead = true; for (const c of this.conns) c.close?.(); }

  // ---------- Verbindungen ----------
  send(conn, msg) { conn.send(JSON.stringify(msg)); }
  cast(msg) { const s = JSON.stringify(msg); for (const c of this.conns) c.send(s); }
  ev(e, data = {}) { this.cast({ t: 'ev', e, ...data }); }
  say(text) { this.ev('say', { text }); }
  sync() { this.cast({ t: 'state', s: this.state() }); }

  state() {
    const now = Date.now(), mg = this.mg;
    return {
      code: this.code, phase: this.phase, play: this.play, world: this.world, rounds: this.rounds, round: this.round, level: this.level, hostId: this.hostId,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, bot: p.bot, online: p.bot || p.online, av: p.av, team: p.team ?? null, open: p.open || undefined,
        coins: p.coins, crowns: p.crowns, pos: p.pos, items: p.items, place: p.place, won: p.stats.won, cursed: !!p.cursed, half: !!p.half,
      })),
      order: this.order, turn: this.turn, crown: this.crown, flood: this.flood, passage: this.passage, hot: this.hot, stands: this.stands, tally: this.tally,
      saved: this.saved && { round: this.saved.round },
      prompt: this.prompt && { id: this.prompt.id, pid: this.prompt.pid, kind: this.prompt.kind, data: this.prompt.data, left: Math.max(0, this.prompt.ends - now) },
      mg: mg && { key: mg.key, id: mg.id, seed: mg.seed, mode: mg.mode, teams: mg.teams, pids: mg.pids, stake: mg.stake, goal: mg.goal, reel: mg.reel, reelLeft: mg.reel ? Math.max(0, mg.reelEnd - now) : 0,
        ready: mg.ready, startIn: mg.startAt ? mg.startAt - now : null, dur: MINIGAMES[mg.id].dur, live: mg.live, results: mg.results, sum: mg.sum, win: mg.win },
      final: this.final,
    };
  }

  player(id) { return this.players.find((p) => p.id === id); }
  get humans() { return this.players.filter((p) => !p.bot); }

  attach(conn, pid) {
    this.conns.add(conn);
    conn.room = this; conn.pid = pid;
    this.lastSeen = Date.now();
    if (pid) {
      const p = this.player(pid);
      p.online = true;
      // Ein Spieler hat nur eine aktive Verbindung.
      for (const c of this.conns) if (c !== conn && c.pid === pid) { this.send(c, { t: 'replaced' }); this.conns.delete(c); c.room = null; c.close?.(); }
      if (!this.hostId || !this.player(this.hostId)?.online) this.hostId = pid;
    }
    this.send(conn, { t: 'welcome', code: this.code, you: pid, token: pid ? this.player(pid).token : null });
    this.sync();
  }

  detach(conn) {
    if (!this.conns.delete(conn)) return;
    this.lastSeen = Date.now();
    const p = conn.pid && this.player(conn.pid);
    conn.room = null;
    if (!p) return;
    p.online = false;
    if (this.hostId === p.id) {
      // Kurz warten: Ein Funkloch soll nicht gleich die Spielleitung kosten.
      setTimeout(() => { if (!this.dead && !p.online && this.hostId === p.id) { this.passHost(); this.sync(); } }, 8000 * this.speed).unref?.();
    }
    if (this.prompt?.pid === p.id) this.rush(4000);
    this.checkReady();
    this.sync();
  }

  passHost() {
    const n = this.humans.find((p) => p.online && p.id !== this.hostId);
    if (n) this.hostId = n.id;
  }

  // ---------- Spieler ----------
  addPlayer({ name, color, bot = false }) {
    if (this.saved) return { error: 'Das ist eine gespeicherte Partie. Neue Mitspieler passen hier nicht mehr hinein.' };
    if (this.players.length >= RULES.maxPlayers) return { error: 'Der Raum ist voll. Höchstens acht können mitspielen.' };
    const used = new Set(this.players.map((p) => p.color));
    const free = COLORS.filter((c) => !used.has(c.id));
    const col = free.find((c) => c.id === color)?.id ?? free[0].id;
    const base = cleanName(name) || (bot ? pick(BOT_NAMES.filter((n) => !this.players.some((p) => p.name === n))) : 'Gast');
    let nm = base, i = 2;
    while (this.players.some((p) => p.name.toLowerCase() === nm.toLowerCase())) nm = `${base.slice(0, 12)} ${i++}`;
    const p = {
      id: randomBytes(4).toString('hex'), token: randomBytes(16).toString('hex'), name: nm, color: col, bot, online: !bot, av: 0,
      coins: 0, crowns: 0, pos: 0, items: [], place: 1, stats: freshStats(), cursed: false, half: false,
      team: this.players.filter((q) => q.team === 'rot').length > this.players.length / 2 - 0.5 ? 'blau' : 'rot',
    };
    this.players.push(p);
    if (!this.hostId && !bot) this.hostId = p.id;
    return { player: p };
  }

  removePlayer(pid) {
    const p = this.player(pid);
    if (!p) return;
    if (this.phase === 'lobby' && this.saved) {
      this.setAvatar(pid, null);
      p.open = true; p.online = false; p.token = randomBytes(16).toString('hex');
    } else if (this.phase === 'lobby') {
      this.players = this.players.filter((q) => q !== p);
      this.avatars.delete(pid);
    } else {
      // Mitten im Spiel übernimmt der Computer. Das Foto geht mit dem Menschen.
      this.setAvatar(pid, null);
      p.bot = true; p.online = false; p.token = randomBytes(16).toString('hex');
      if (this.prompt?.pid === pid) this.rush(1200);
      if (this.mg?.live?.[pid]) this.mg.live[pid].done = true;
      this.checkReady();
    }
    if (this.hostId === pid) { this.hostId = null; const n = this.humans.find((q) => q.online) || this.humans[0]; this.hostId = n?.id ?? null; }
  }

  setAvatar(pid, buf, type) {
    const p = this.player(pid);
    if (!p) return;
    p.av = buf ? (this.avSeq = (this.avSeq || 0) + 1) : 0;
    if (buf) this.avatars.set(pid, { buf, type }); else this.avatars.delete(pid);
    this.sync();
  }

  // ---------- Nachrichten vom Handy ----------
  handle(conn, m) {
    const me = conn.pid && this.player(conn.pid);
    const host = me && me.id === this.hostId;
    const lobby = this.phase === 'lobby';
    switch (m.t) {
      case 'profile': {
        const p = m.pid && m.pid !== me?.id ? (host ? this.player(m.pid) : null) : me;
        if (!p) return;
        if (m.name !== undefined) {
          const n = cleanName(m.name);
          if (n && !this.players.some((q) => q !== p && q.name.toLowerCase() === n.toLowerCase())) p.name = n;
          else if (n) this.send(conn, { t: 'err', text: `„${n}“ ist schon vergeben.` });
        }
        if (m.color && lobby && COLORS.some((c) => c.id === m.color) && !this.players.some((q) => q !== p && q.color === m.color)) p.color = m.color;
        return this.sync();
      }
      case 'config':
        if (!host || !lobby) return;
        if (Number.isInteger(m.level) && m.level >= 0 && m.level < LEVELS.length) this.level = m.level;
        if (!this.saved && WORLDS.some((w) => w.id === m.world)) this.world = m.world;
        if (this.saved) return this.sync();
        if (Object.hasOwn(PLAY, m.play)) this.play = m.play;
        if (Number.isInteger(m.rounds) && m.rounds >= RULES.rounds.min && m.rounds <= RULES.rounds.max) this.rounds = m.rounds;
        return this.sync();
      case 'team': {
        const p = m.pid && m.pid !== me?.id ? (host ? this.player(m.pid) : null) : me;
        if (!p || !lobby || !['rot', 'blau'].includes(m.team)) return;
        p.team = m.team;
        return this.sync();
      }
      case 'skip': {
        const cur = this.player(this.turn);
        if (me && !this.prompt && ['board', 'mgIntro', 'mgResult'].includes(this.phase) && (host || cur === me || cur?.bot)) this.skip();
        return;
      }
      case 'play': // Minispiel-Auswahl im freien Modus
        if (host && this.phase === 'menu') this.playFree(m.id, m.mode);
        return;
      case 'bot':
        if (!host || !lobby) return;
        { const r = this.addPlayer({ bot: true }); if (r.error) this.send(conn, { t: 'err', text: r.error }); }
        return this.sync();
      case 'kick':
        if (!host || !lobby || m.pid === me.id) return;
        for (const c of [...this.conns]) if (c.pid === m.pid) { this.send(c, { t: 'kicked' }); this.conns.delete(c); c.room = null; }
        this.removePlayer(m.pid);
        return this.sync();
      case 'start':
        if (!host || !lobby) return;
        if (this.players.length < RULES.minPlayers) return this.send(conn, { t: 'err', text: 'Zum Spielen braucht ihr mindestens zwei. Hol jemanden dazu oder nimm einen Computergegner.' });
        return this.start();
      case 'tolobby':
        if (!host || lobby) return;
        return this.toLobby();
      case 'ans':
        if (this.prompt && me && this.prompt.pid === me.id && m.id === this.prompt.id) this.answer(m.v);
        return;
      case 'ready':
        if (this.phase === 'mgIntro' && me && this.mg.pids.includes(me.id) && !this.mg.ready.includes(me.id)) { this.mg.ready.push(me.id); this.sync(); this.checkReady(); }
        return;
      case 'in':
        if (this.arena && me && this.mg.pids.includes(me.id)) this.arena.input(me.id, +m.x, +m.z, !!m.a);
        return;
      case 'mal':
        if (this.malen && me && m.key === this.mg.key && this.mg.pids.includes(me.id)) this.malen.input(me.id, m);
        return;
      case 'full':
        if (this.malen) this.send(conn, { t: 'm', key: this.mg.key, ...this.malen.view(conn.pid, true) });
        if (this.arena) this.send(conn, { t: 'a', key: this.mg.key, full: true, ...this.arena.snapshot(true) });
        return;
      case 'sc':
        if (this.phase === 'mgPlay' && me && this.mg.live && m.key === this.mg.key && this.mg.pids.includes(me.id)) this.soloScore(me.id, m);
        return;
      case 'react':
        if (me && REACTIONS.includes(m.r)) {
          const now = Date.now();
          if (now - (me.lastReact || 0) < 500) return;
          me.lastReact = now;
          this.ev('react', { pid: me.id, r: m.r });
        }
        return;
    }
  }

  // ---------- Fragen an Spieler ----------
  ask(p, kind, data, ms, fallback) {
    return new Promise((resolve) => {
      const auto = p.bot || !p.online;
      const wait = auto ? (p.bot ? 700 + randomInt(700) : 1500) : ms;
      const id = randomBytes(3).toString('hex');
      this.nap = null;
      this.prompt = { id, pid: p.id, kind, data, ends: Date.now() + (auto ? ms : wait) * this.speed, resolve, fallback };
      this.prompt.timer = this.later(wait, () => this.answer(undefined));
      this.sync();
    });
  }
  rush(ms) {
    const q = this.prompt;
    if (!q) return;
    clearTimeout(q.timer); this.timers.delete(q.timer);
    q.timer = this.later(ms, () => this.answer(undefined));
  }
  answer(v) {
    const q = this.prompt;
    if (!q) return;
    if (v !== undefined && !this.validAnswer(q, v)) return;
    clearTimeout(q.timer); this.timers.delete(q.timer);
    this.prompt = null;
    q.resolve(v === undefined ? q.fallback() : v);
  }
  validAnswer(q, v) {
    if (q.kind === 'roll') return v === 'roll' || (Number.isInteger(v) && v >= 0 && v < q.data.items.length && !ITEMS[q.data.items[v]].passive);
    if (q.kind === 'number') return Number.isInteger(v) && v >= 1 && v <= q.data.max;
    if (q.kind === 'path') return q.data.options.some((o) => o.to === v);
    if (q.kind === 'crown') return typeof v === 'boolean';
    if (q.kind === 'target') return q.data.pids.includes(v);
    if (q.kind === 'drop') return Number.isInteger(v) && v >= 0 && v < q.data.items.length;
    if (q.kind === 'shop') { const o = q.data.offers[v]; return v === -1 || (!!o && !o.sold && o.price <= this.player(q.pid).coins); }
    return false;
  }

  // ---------- Partie ----------
  start() {
    this.stopFlow();
    const old = this.saved;
    this.saved = null;
    this.resetGame();
    if (old) return this.resume(old);
    this.sid = randomBytes(6).toString('hex');
    const fail = (err) => { console.error(`[${this.code}] Spielablauf abgebrochen:`, err); this.toLobby(); };
    for (const p of this.players) Object.assign(p, { coins: this.play === 'brett' ? RULES.startCoins : 0, crowns: 0, pos: 0, items: [], place: 1, stats: freshStats(), cursed: false, half: false });
    if (this.play === 'frei') { this.phase = 'menu'; return this.sync(); }
    if (this.play === 'freunde') return void this.series().catch(fail);
    for (const p of this.players) p.team = null;
    this.phase = 'board';
    this.board = buildBoard(this.world);
    this.order = shuffle(this.players.map((p) => p.id));
    this.placeCrown();
    this.run().catch(fail);
  }

  // ---------- Spielstand ----------
  /** Schickt den Stand an alle Handys. Gespeichert wird nur dort. */
  save() {
    const data = pack(this);
    for (const c of this.conns) if (c.pid) this.send(c, { t: 'save', data, seat: this.players.findIndex((p) => p.id === c.pid) });
  }
  /** Lädt einen Spielstand in einen neuen Raum. Die Plätze der Menschen warten auf ihre Handys. */
  load(raw) {
    const d = unpack(raw, cleanName);
    if (!d) return false;
    for (const q of d.players) {
      const { player } = this.addPlayer({ name: q.name, color: q.color, bot: true });
      Object.assign(player, { bot: q.bot, open: !q.bot, online: q.bot, coins: q.coins, crowns: q.crowns, pos: q.pos, items: q.items, stats: q.stats, cursed: q.cursed, half: q.half });
    }
    Object.assign(this, { saved: d, play: 'brett', world: d.world, rounds: d.rounds, level: d.level, played: d.played });
    this.rankPlayers();
    return true;
  }
  /** Freie Plätze eines geladenen Spielstands. */
  get seats() { return this.saved ? this.players.filter((p) => p.open).map((p) => ({ id: p.id, name: p.name, color: p.color })) : []; }
  claim(seatId, name) {
    const open = this.players.filter((p) => p.open), n = cleanName(name).toLowerCase();
    const p = open.find((q) => q.id === seatId) ?? (n && open.find((q) => q.name.toLowerCase() === n));
    if (!p) return null;
    p.open = false;
    return p;
  }
  resume(d) {
    this.sid = d.sid ?? randomBytes(6).toString('hex');
    this.phase = 'board';
    this.board = buildBoard(this.world);
    this.round = d.round;
    this.order = d.order.map((i) => this.players[i]).filter(Boolean).map((p) => p.id);
    for (const p of this.players) { if (p.open) { p.open = false; p.bot = true; } p.team = null; }
    if (d.crown === null) this.placeCrown(); else this.crown = d.crown;
    this.run(true).catch((err) => { console.error(`[${this.code}] Spielablauf abgebrochen:`, err); this.toLobby(); });
  }

  toLobby() {
    this.stopFlow();
    this.resetGame();
    this.phase = 'lobby';
    for (const p of [...this.humans]) if (!p.online) this.removePlayer(p.id);
    this.players.forEach((p, i) => { p.team ??= i % 2 ? 'blau' : 'rot'; });
    this.sync();
  }

  rankPlayers() {
    const v = (p) => (this.play === 'brett' ? p.crowns * 10000 + p.coins : p.stats.won);
    for (const p of this.players) p.place = 1 + this.players.filter((q) => v(q) > v(p)).length;
  }

  coins(p, d) {
    const before = p.coins;
    p.coins = Math.max(0, p.coins + d);
    const real = p.coins - before;
    this.rankPlayers();
    if (real || d) this.ev('coins', { pid: p.id, d: real });
    return real;
  }

  get late() { return this.rounds >= 4 && this.round > this.rounds - 2; }

  // ---------- Minispiele ----------
  /** Zieht das Minispiel, das am seltensten dran war. So wiederholt sich möglichst wenig. */
  pickGame(mode, n, all = false) {
    const pool = (all ? Object.keys(MINIGAMES) : gamesForWorld(this.world)).filter((id) => playable(id, mode, n));
    const least = Math.min(...pool.map((id) => this.played[id] ?? 0));
    let list = pool.filter((id) => (this.played[id] ?? 0) === least && id !== this.lastGame);
    // Freundschaftsspiele, die eigens dafür gebaut sind, kommen zuerst.
    if (mode === 'c') { const own = list.filter((id) => MINIGAMES[id].modes.includes('c')); if (own.length) list = own; }
    return { id: pick(list.length ? list : pool), pool };
  }

  checkReady() {
    if (this.phase === 'mgIntro' && this.mg.pids.map((id) => this.player(id)).filter((p) => !p.bot && p.online).every((p) => this.mg.ready.includes(p.id))) this.mg.go?.();
  }

  /** Teams-Modus: nur Minispiele. Sind alle in einer Farbe, spielen alle gemeinsam gegen Karl. */
  async series() {
    const teams = Object.fromEntries(this.players.map((p) => [p.id, p.team])), rot = Object.values(teams).filter((t) => t === 'rot').length;
    const mode = !rot || rot === this.players.length ? 'c' : Math.min(rot, this.players.length - rot) === 1 && this.players.length > 2 ? 'o' : 't';
    this.tally = mode === 'c' ? { wir: 0, karl: 0 } : { rot: 0, blau: 0 };
    for (this.round = 1; this.round <= this.rounds; this.round++) {
      await this.minigame({ mode, teams, stake: 'serie', all: true });
      const w = this.lastWin;
      if (mode === 'c') this.tally[w === 'alle' ? 'wir' : 'karl']++;
      else if (w === 'x') { this.tally.rot++; this.tally.blau++; } else this.tally[w]++;
      this.phase = 'mgResult';
      this.sync();
      await this.sleep(6500);
    }
    this.round = this.rounds;
    this.mg = null;
    const T = this.tally, first = (p) => (mode === 'c' ? T.wir >= T.karl : T[p.team] >= T[p.team === 'rot' ? 'blau' : 'rot']);
    this.final = this.players.map((p) => ({ pid: p.id, place: first(p) ? 1 : 2, won: p.stats.won })).sort((a, b) => a.place - b.place);
    this.phase = 'final';
    this.sync();
  }

  /** Freier Modus und Training: ein Spiel aussuchen, danach geht es zurück zur Auswahl. */
  playFree(id, mode) {
    const n = this.players.length;
    if (id !== null && !Object.hasOwn(MINIGAMES, id)) return;
    if (!['f', 't', 'o', 'c'].includes(mode)) mode = id ? ['f', 't', 'c'].find((k) => playable(id, k, n)) : 'f';
    if (!mode || (mode === 'o' && n < 3) || (id && !playable(id, mode, n))) return;
    const ids = shuffle(this.players.map((p) => p.id)), teams = Object.fromEntries(ids.map((pid, i) => [pid, mode === 'o' ? (i ? 'blau' : 'rot') : i % 2 ? 'blau' : 'rot']));
    this.round++;
    this.minigame({ id, mode, teams, stake: 'frei', all: true }).then(async () => {
      this.phase = 'mgResult';
      this.sync();
      await this.sleep(6500);
      this.mg = null; this.phase = 'menu';
      this.sync();
    }).catch((err) => { console.error(`[${this.code}] Minispiel abgebrochen:`, err); this.toLobby(); });
  }

  /**
   * Ein Minispiel von der Auslosung bis zur Siegerehrung.
   * mode: f jeder gegen jeden, t Team gegen Team, o alle gegen einen, c gemeinsam
   * stake: 'brett' (Taler nach Platz), 'duell' (5 Taler vom Verlierer), 'serie' und 'frei' (nur Siege)
   */
  async minigame({ id = null, mode = 'f', teams = {}, pids = this.players.map((p) => p.id), stake = 'brett', all = false } = {}) {
    const forced = id ?? pickEnv(mode, pids.length), draw = this.pickGame(mode, pids.length, all);
    id = forced ?? draw.id;
    const g = MINIGAMES[id], reelMs = forced ? 0 : 5200;
    this.played[id] = (this.played[id] ?? 0) + 1; this.lastGame = id;
    if (mode === 'f' || mode === 'c') teams = {};
    this.mg = {
      key: randomBytes(3).toString('hex'), id, mode, teams, pids, stake, seed: randomInt(2 ** 31), ready: this.players.filter((p) => p.bot).map((p) => p.id), startAt: null, live: null, results: null,
      goal: mode === 'c' ? togetherGoal(id, pids.length, this.level) : null, reel: forced ? null : shuffle(draw.pool).slice(0, 9).filter((q) => q !== id), reelEnd: Date.now() + reelMs * this.speed,
    };
    const mg = this.mg;
    this.phase = 'mgIntro';
    this.sync();
    if (reelMs) { await this.sleep(reelMs); mg.reelEnd = Date.now(); this.sync(); }
    this.nap = null;
    await new Promise((res) => {
      let once = false;
      const go = () => { if (!once) { once = true; res(); } };
      this.later(900, () => { mg.go = go; this.checkReady(); });
      this.later(30000, go);
    });
    this.phase = 'mgPlay';
    mg.startAt = Date.now() + 3600 * this.speed;
    const scores = g.kind === 'arena' ? await this.playArena(id) : g.kind === 'malen' ? await this.playMalen() : await this.playSolo(id, g);
    this.award(mg, scores);
    this.phase = 'mgResult';
    if (stake !== 'brett' && stake !== 'duell') return;
    this.sync();
    await this.sleep(stake === 'duell' ? 5200 : 7500);
    this.mg = null;
    this.phase = 'board';
    this.sync();
    await this.sleep(600);
  }

  /** Wertung und Taler. Läuft für jedes Minispiel genau einmal. */
  award(mg, scores) {
    if (mg.paid) return;
    mg.paid = true;
    const { id, mode, teams, stake } = mg, g = MINIGAMES[id], dir = g.score?.dir ?? 'desc', pay = stake === 'brett';
    const give = (p, n) => { p.coins = Math.max(0, p.coins + n); return n; };
    let ranks;
    if (mode === 'c') {
      const sum = g.modes.includes('c') ? Math.max(...Object.values(scores).map((v) => v ?? 0)) : Object.values(scores).reduce((a, v) => a + (v ?? 0), 0), ok = sum >= mg.goal;
      mg.win = ok ? 'alle' : 'karl'; mg.sum = { alle: formatScore(id, g.kind === 'solo' ? Math.round(sum) : Math.round(sum * 100) / 100) };
      ranks = Object.keys(scores).map((pid) => ({ pid, score: scores[pid], place: ok ? 1 : 2, prize: ok && pay ? RULES.teamPrize : 0 }));
    } else if (mode === 't' || mode === 'o') {
      const T = teamScores(id, scores, teams), better = dir === 'asc' ? T.rot < T.blau : T.rot > T.blau;
      mg.win = T.rot === T.blau ? 'x' : better ? 'rot' : 'blau';
      mg.sum = Object.fromEntries(Object.entries(T).map(([t, v]) => [t, formatScore(id, g.kind === 'solo' ? Math.round(v) : Math.round(v * 10) / 10)]));
      ranks = Object.keys(scores).map((pid) => { const first = mg.win === 'x' || teams[pid] === mg.win; return { pid, score: scores[pid], place: first ? 1 : 2, prize: pay && first ? (mg.win === 'x' ? RULES.teamPrize / 2 : RULES.teamPrize) : 0 }; }).sort((a, b) => a.place - b.place);
    } else {
      ranks = rankScores(scores, dir).map((r) => ({ ...r, prize: pay && r.score !== null ? RULES.prizes[r.place - 1] : 0 }));
      if (stake === 'duell') {
        const [a, b] = ranks;
        if (a.place !== b.place && a.score !== null) { const n = Math.min(RULES.duel, this.player(b.pid).coins); a.prize = n; b.prize = -n; }
      }
    }
    this.lastWin = mg.win ?? null;
    mg.results = ranks.map((r) => {
      const p = this.player(r.pid);
      if (r.place === 1 && r.score !== null && stake !== 'duell' && !(mode === 'c' && mg.win === 'karl')) p.stats.won++;
      give(p, r.prize);
      return { ...r, text: formatScore(id, r.score) };
    });
    this.rankPlayers();
  }

  playArena(id) {
    return new Promise((resolve) => {
      const a = new Arena(id, this.mg.pids.map((pid) => ({ id: pid, bot: this.player(pid).bot, team: this.mg.teams[pid] })), this.mg.seed, { play: this.mg.mode, level: this.level });
      this.arena = a;
      this.sync();
      this.cast({ t: 'a', key: this.mg.key, full: true, ...a.snapshot(true) });
      this.later(3600, () => {
        const dt = 1 / 30;
        let last = performance.now(), acc = 0;
        this.loop = setInterval(() => {
          const now = performance.now();
          acc += Math.min(0.25, (now - last) / 1000 / this.speed);
          last = now;
          while (acc >= dt && !a.done) {
            for (const q of a.ps) { const pl = this.player(q.id); if (pl) q.bot = pl.bot || !pl.online; }
            a.step(dt); acc -= dt;
          }
          this.cast({ t: 'a', key: this.mg.key, ...a.snapshot() });
          if (a.done) {
            clearInterval(this.loop); this.loop = null;
            this.ev('mgend');
            this.later(1600, () => { this.arena = null; resolve(a.scores()); });
          }
        }, Math.max(4, 50 * this.speed));
      });
    });
  }

  playMalen() {
    return new Promise((resolve) => {
      const mg = this.mg, m = new Malen(mg.pids.map((pid) => ({ id: pid, bot: this.player(pid).bot, team: mg.teams[pid] })), randomInt(2 ** 31), { mode: mg.mode, level: this.level, used: this.gemalt });
      this.malen = m;
      // Jedes Handy bekommt nur, was es sehen darf. Auch mg.seed taugt hier nicht, den kennen alle.
      const out = () => {
        const ops = m.ops.splice(0);
        if (ops.length) for (const c of this.conns) { const mine = ops.filter((o) => { const b = m.boards[o.b]; return m.sees(c.pid, b) && (b.auto || b.a !== c.pid); }); if (mine.length) this.send(c, { t: 'mo', key: mg.key, i: m.i, ops: mine }); }
        if (m.changed) { m.changed = false; for (const c of this.conns) this.send(c, { t: 'm', key: mg.key, ...m.view(c.pid) }); }
      };
      this.sync(); out();
      this.later(3600, () => {
        const dt = 1 / 20;
        let last = performance.now(), acc = 0;
        this.loop = setInterval(() => {
          const now = performance.now();
          acc += Math.min(0.25, (now - last) / 1000 / this.speed);
          last = now;
          while (acc >= dt && !m.done) {
            for (const q of m.ps) { const pl = this.player(q.id); if (pl) q.bot = pl.bot || !pl.online; }
            m.step(dt); acc -= dt;
          }
          if (!m.done) return out();
          clearInterval(this.loop); this.loop = null;
          this.ev('mgend');
          this.later(1200, () => { this.malen = null; resolve(m.scores()); });
        }, Math.max(4, 50 * this.speed));
      });
    });
  }

  playSolo(id, g) {
    return new Promise((resolve) => {
      const mg = this.mg, live = {};
      const ps = mg.pids.map((pid) => this.player(pid));
      for (const p of ps) live[p.id] = { s: null, p: 0, done: false };
      mg.live = live;
      const finish = () => {
        if (mg.over) return;
        mg.over = true;
        this.ev('mgend');
        this.later(1300, () => resolve(Object.fromEntries(Object.entries(live).map(([k, v]) => [k, v.s]))));
      };
      this.sync();
      for (const p of ps) if (p.bot) this.botSolo(g, p, live[p.id]);
      this.later(3600 + g.dur * 1000 + 2500, finish);
      const pulse = () => {
        if (mg.over) return;
        this.cast({ t: 'live', key: mg.key, live });
        if (ps.every((p) => live[p.id].done || (!p.online && !p.bot))) return this.later(500, finish);
        this.later(400, pulse);
      };
      this.later(3600, pulse);
    });
  }

  soloScore(pid, m) {
    const l = this.mg.live[pid], c = MINIGAMES[this.mg.id].score;
    if (!l || l.done || this.mg.over || !Number.isFinite(m.s)) return;
    l.s = Math.round(Math.max(c.min, Math.min(c.max, m.s)));
    l.p = Math.max(0, Math.min(1, +m.p || 0));
    if (m.done) l.done = true;
  }

  /** Computergegner bei Solo-Spielen: glaubwürdiges Ergebnis je nach Stufe, das über die Zeit wächst. */
  botSolo(g, p, l) {
    const r = rng(this.mg.seed ^ parseInt(p.id, 16));
    const u = Math.max(0, Math.min(1, [0.2, 0.42, 0.62, 0.8][this.level] + ((r() + r() + r()) / 3 - 0.5) * 0.75)); // mittig gehäuft
    const asc = g.score.dir === 'asc', [a, b] = asc ? [g.bot[1], g.bot[0]] : g.bot, score = Math.round(a + (b - a) * u);
    let end = g.end === 't' ? score : g.dur * 1000 * (g.end ? g.end + (r() - 0.5) * 0.2 : 1);
    end = Math.min(end, g.dur * 1000 - 300);
    const n = 14;
    for (let i = 1; i <= n; i++) {
      this.later(3600 + (end * i) / n, () => {
        l.p = i / n;
        if (!asc || i === n) l.s = asc ? score : Math.round((score * i) / n);
        if (i === n) l.done = true;
      });
    }
  }
}
Object.assign(Room.prototype, boardFlow);

// Zum Ausprobieren einzelner Minispiele: KARL_MINIGAME=slalom npm start
const pickEnv = (mode, n) => { const id = process.env.KARL_MINIGAME; return Object.hasOwn(MINIGAMES, id ?? '') && playable(id, mode, n) ? id : null; };
