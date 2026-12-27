// Ein Raum = eine Partie. Enthält Lobby, Brettspiel-Ablauf und Minispiel-Steuerung.
import { randomBytes, randomInt } from 'node:crypto';
import { WORLDS, worldById, buildBoard, distance } from '../shared/worlds.js';
import { RULES, COLORS, ITEMS, MINIGAMES, REACTIONS, gamesForWorld, rankScores, formatScore, rng } from '../shared/rules.js';
import { Arena } from './arena.js';

const BOT_NAMES = ['Berta', 'Günther', 'Heidi', 'Kalle', 'Uschi', 'Otto', 'Trudi', 'Waldi'];
const pick = (a) => a[randomInt(a.length)];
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
    this.world = 'garten';
    this.rounds = 8;
    this.phase = 'lobby';
    this.timers = new Set();
    this.lastSeen = Date.now();
    this.recentGames = [];
    this.resetGame();
  }

  resetGame() {
    this.round = 0;
    this.turn = null;
    this.order = [];
    this.crown = null;
    this.flood = false;
    this.passage = null; // offener Geheimgang im Geisterschloss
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
  sleep(ms) { return new Promise((r) => this.later(ms, r)); }
  /** Bricht den laufenden Spielablauf ab; offene Versprechen verfallen einfach. */
  stopFlow() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    clearInterval(this.loop);
    this.loop = null;
    this.arena = null;
    this.prompt = null;
  }
  destroy() { this.stopFlow(); this.dead = true; for (const c of this.conns) c.close?.(); }

  // ---------- Verbindungen ----------
  send(conn, msg) { conn.send(JSON.stringify(msg)); }
  cast(msg) { const s = JSON.stringify(msg); for (const c of this.conns) c.send(s); }
  ev(e, data = {}) { this.cast({ t: 'ev', e, ...data }); }
  say(text) { this.ev('say', { text }); }
  sync() { this.cast({ t: 'state', s: this.state() }); }

  state() {
    const now = Date.now();
    return {
      code: this.code, phase: this.phase, world: this.world, rounds: this.rounds, round: this.round, hostId: this.hostId,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, bot: p.bot, online: p.bot || p.online, av: p.av,
        coins: p.coins, crowns: p.crowns, pos: p.pos, items: p.items, place: p.place,
      })),
      order: this.order, turn: this.turn, crown: this.crown, flood: this.flood, passage: this.passage,
      prompt: this.prompt && { id: this.prompt.id, pid: this.prompt.pid, kind: this.prompt.kind, data: this.prompt.data, left: Math.max(0, this.prompt.ends - now) },
      mg: this.mg && { key: this.mg.key, id: this.mg.id, seed: this.mg.seed, ready: this.mg.ready, startIn: this.mg.startAt ? this.mg.startAt - now : null,
        dur: MINIGAMES[this.mg.id].dur, live: this.mg.live, results: this.mg.results },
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
    if (this.players.length >= RULES.maxPlayers) return { error: 'Der Raum ist voll. Höchstens acht können mitspielen.' };
    const used = new Set(this.players.map((p) => p.color));
    const free = COLORS.filter((c) => !used.has(c.id));
    const col = free.find((c) => c.id === color)?.id ?? free[0].id;
    const base = cleanName(name) || (bot ? pick(BOT_NAMES.filter((n) => !this.players.some((p) => p.name === n))) : 'Gast');
    let nm = base, i = 2;
    while (this.players.some((p) => p.name.toLowerCase() === nm.toLowerCase())) nm = `${base.slice(0, 12)} ${i++}`;
    const p = {
      id: randomBytes(4).toString('hex'), token: randomBytes(16).toString('hex'), name: nm, color: col, bot, online: !bot, av: 0,
      coins: 0, crowns: 0, pos: 0, items: [], place: 1, stats: { won: 0, steps: 0, minus: 0 },
    };
    this.players.push(p);
    if (!this.hostId && !bot) this.hostId = p.id;
    return { player: p };
  }

  removePlayer(pid) {
    const p = this.player(pid);
    if (!p) return;
    if (this.phase === 'lobby') {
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
        if (WORLDS.some((w) => w.id === m.world)) this.world = m.world;
        if (RULES.roundOptions.includes(m.rounds)) this.rounds = m.rounds;
        return this.sync();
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
        if (this.phase === 'mgIntro' && me && !this.mg.ready.includes(me.id)) { this.mg.ready.push(me.id); this.sync(); this.checkReady(); }
        return;
      case 'in':
        if (this.arena && me) this.arena.input(me.id, +m.x, +m.z, !!m.a);
        return;
      case 'full':
        if (this.arena) this.send(conn, { t: 'a', key: this.mg.key, full: true, ...this.arena.snapshot(true) });
        return;
      case 'sc':
        if (this.phase === 'mgPlay' && me && this.mg.live && m.key === this.mg.key) this.soloScore(me.id, m);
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
    if (q.kind === 'roll') return v === 'roll' || (Number.isInteger(v) && v >= 0 && v < q.data.items.length);
    if (q.kind === 'number') return Number.isInteger(v) && v >= 1 && v <= RULES.dice;
    if (q.kind === 'path') return q.data.options.some((o) => o.to === v);
    if (q.kind === 'crown') return typeof v === 'boolean';
    if (q.kind === 'target') return q.data.pids.includes(v);
    return false;
  }

  // ---------- Partie ----------
  start() {
    this.stopFlow();
    this.resetGame();
    this.phase = 'board';
    this.board = buildBoard(this.world);
    this.order = shuffle(this.players.map((p) => p.id));
    for (const p of this.players) Object.assign(p, { coins: RULES.startCoins, crowns: 0, pos: 0, items: [], place: 1, stats: { won: 0, steps: 0, minus: 0 } });
    this.placeCrown();
    this.run().catch((err) => { console.error(`[${this.code}] Spielablauf abgebrochen:`, err); this.toLobby(); });
  }

  toLobby() {
    this.stopFlow();
    this.resetGame();
    this.phase = 'lobby';
    for (const p of [...this.humans]) if (!p.online) this.removePlayer(p.id);
    this.sync();
  }

  rankPlayers() {
    const v = (p) => p.crowns * 10000 + p.coins;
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

  placeCrown() {
    const b = this.board, taken = new Set(this.players.map((p) => p.pos));
    let opts = b.nodes.filter((n) => n.branch < 0 && n.type === 'plus' && n.id !== this.crown && !taken.has(n.id));
    // Nicht direkt vor jemandes Nase und nicht gleich nebenan vom alten Platz.
    const fair = opts.filter((n) => this.players.every((p) => distance(b, p.pos, n.id) >= 5) && (this.crown === null || distance(b, this.crown, n.id) >= 6));
    if (fair.length) opts = fair;
    this.crown = pick(opts).id;
  }

  async run() {
    const w = worldById(this.world);
    this.sync();
    await this.sleep(1200);
    this.say(`Willkommen: ${w.name}! Sammelt Kronen. Eine kostet ${RULES.crownPrice} Taler.`);
    this.ev('look', { node: this.crown });
    await this.sleep(4200);
    this.say(`Die Reihenfolge ist ausgelost. ${this.player(this.order[0]).name} fängt an.`);
    await this.sleep(2400);

    for (this.round = 1; this.round <= this.rounds; this.round++) {
      this.phase = 'board';
      await this.roundStart();
      for (const pid of this.order) await this.takeTurn(this.player(pid));
      this.turn = null;
      this.sync();
      await this.sleep(700);
      await this.minigame();
    }
    this.round = this.rounds;
    await this.finale();
  }

  get late() { return this.rounds >= 4 && this.round > this.rounds - 2; }

  async roundStart() {
    this.ev('round', { n: this.round, of: this.rounds });
    this.sync();
    await this.sleep(1700);
    if (this.round === this.rounds - 1) {
      this.say('Endspurt! Ab jetzt zählen Plus- und Minusfelder doppelt.');
      await this.sleep(2600);
    }
    if (this.world === 'geister') await this.movePassage();
    if (this.world === 'nordsee') {
      const flood = this.round % 3 === 0;
      if (flood !== this.flood) {
        this.flood = flood;
        this.ev('tide', { flood });
        this.sync();
        this.say(flood ? 'Die Flut kommt! Der Wattweg ist diese Runde zu.' : 'Ebbe! Der Wattweg ist wieder frei.');
        await this.sleep(2600);
        if (flood) {
          const wet = this.players.filter((p) => this.board.nodes[p.pos].branch >= 0);
          for (const p of wet) await this.teleport(p, 0, 'wave');
          if (wet.length) { this.say(`${wet.map((p) => p.name).join(' und ')} ${wet.length > 1 ? 'werden' : 'wird'} zurück an den Start gespült.`); await this.sleep(1800); }
        }
      }
    }
  }

  /** Im Geisterschloss ist je Runde genau ein Geheimgang offen. Wer schon drin ist, kommt immer heraus. */
  async movePassage() {
    const list = this.board.world.branches;
    this.passage = this.round % list.length === 1 ? 0 : 1;
    this.ev('gang', { open: this.passage });
    this.sync();
    this.say(`Es knarrt in den Mauern! Diese Runde ist der ${list[this.passage].label} offen.`);
    await this.sleep(3000);
  }

  async teleport(p, to, style) {
    p.pos = to;
    this.ev('tele', { pid: p.id, to, style });
    this.sync();
    await this.sleep(1500);
  }

  async takeTurn(p) {
    this.turn = p.id;
    this.ev('turn', { pid: p.id });
    this.sync();
    await this.sleep(900);

    let usedItem = false, dice = 1, wish = null;
    for (;;) {
      const items = usedItem ? [] : [...p.items];
      const v = await this.ask(p, 'roll', { items, dice }, 25000, () => (p.bot ? this.botItem(p, items) : 'roll'));
      if (v === 'roll') break;
      const item = items[v];
      const res = await this.useItem(p, item);
      if (res === 'dice2') dice = 2;
      if (res?.wish) wish = res.wish;
      usedItem = true;
      if (wish) break;
    }
    this.sync();
    const values = wish ? [wish] : Array.from({ length: dice }, () => 1 + randomInt(RULES.dice));
    const total = values.reduce((a, b) => a + b, 0);
    this.ev('dice', { pid: p.id, values, total });
    await this.sleep(values.length > 1 ? 2300 : 1700);

    await this.walk(p, total);
    await this.land(p);
    await this.sleep(500);
  }

  async walk(p, steps) {
    let left = steps;
    while (left > 0) {
      const node = this.board.nodes[p.pos];
      let to = node.next[0];
      if (node.next.length > 1) {
        const opts = node.next.map((id) => {
          const n = this.board.nodes[id];
          const b = n.branch >= 0 ? this.board.world.branches[n.branch] : null;
          return {
            to: id, label: b ? b.label : 'Hauptweg', crown: distance(this.board, id, this.crown) + 1, toll: b?.toll || 0,
            blocked: b?.tide && this.flood ? 'überflutet' : b?.secret !== undefined && b.secret !== this.passage ? 'verschlossen' : b?.toll && p.coins < b.toll ? 'zu wenig Taler' : null,
          };
        });
        const open = opts.filter((o) => !o.blocked);
        if (open.length > 1) {
          to = await this.ask(p, 'path', { options: open, all: opts, left }, 15000, () => {
            if (!p.bot) return open[0].to;
            const s = [...open].sort((a, b) => a.crown - b.crown);
            return randomInt(10) < 8 ? s[0].to : pick(open).to;
          });
        } else to = open[0].to;
        const o = opts.find((q) => q.to === to);
        if (o.toll) { this.coins(p, -o.toll); this.say(`${p.name} zahlt ${o.toll} Taler Zoll.`); await this.sleep(900); }
      }
      p.pos = to; p.stats.steps++; left--;
      this.ev('step', { pid: p.id, to, left });
      this.sync();
      await this.sleep(360);
      if (p.pos === this.crown) await this.atCrown(p);
    }
  }

  async atCrown(p) {
    await this.sleep(350);
    if (p.coins < RULES.crownPrice) {
      this.say(`Hier gibt es die Krone! ${p.name} fehlen aber ${RULES.crownPrice - p.coins} Taler.`);
      this.ev('sad', { pid: p.id });
      await this.sleep(1900);
      return;
    }
    const yes = await this.ask(p, 'crown', { price: RULES.crownPrice }, 15000, () => true);
    if (!yes) { this.sync(); return; }
    this.coins(p, -RULES.crownPrice);
    p.crowns++;
    this.rankPlayers();
    this.ev('crown', { pid: p.id });
    this.say(`${p.name} kauft eine Krone!`);
    this.sync();
    await this.sleep(3000);
    this.placeCrown();
    this.ev('look', { node: this.crown });
    this.sync();
    this.say('Die nächste Krone wartet hier.');
    await this.sleep(2600);
    this.ev('look', { pid: p.id });
    await this.sleep(500);
  }

  async land(p) {
    const type = this.board.nodes[p.pos].type;
    this.ev('land', { pid: p.id, type });
    const k = this.late ? 2 : 1;
    if (type === 'plus' || type === 'start') { this.coins(p, RULES.plus * k); this.sync(); await this.sleep(900); }
    else if (type === 'minus') { p.stats.minus++; this.coins(p, -RULES.minus * k); this.sync(); await this.sleep(900); }
    else if (type === 'item') await this.giveItem(p);
    else if (type === 'karl') await this.karl(p);
    else if (type === 'event') await this.event(p);
  }

  async giveItem(p, id = null) {
    if (p.items.length >= RULES.maxItems) {
      this.say(`${p.name} hat die Taschen voll und bekommt 5 Taler.`);
      this.coins(p, 5); this.sync(); await this.sleep(1600);
      return;
    }
    const item = id ?? pick(['doppel', 'doppel', 'doppel', 'wunsch', 'wunsch', 'klau', 'klau', 'tausch', 'tausch', 'express']);
    p.items.push(item);
    this.ev('item', { pid: p.id, item });
    this.say(`${p.name} bekommt: ${ITEMS[item].name}.`);
    this.sync();
    await this.sleep(2000);
  }

  async useItem(p, item) {
    p.items.splice(p.items.indexOf(item), 1);
    this.ev('use', { pid: p.id, item });
    this.say(`${p.name} setzt ein: ${ITEMS[item].name}.`);
    this.sync();
    await this.sleep(1300);
    if (item === 'doppel') return 'dice2';
    if (item === 'wunsch') {
      const n = await this.ask(p, 'number', {}, 15000, () => {
        const d = distance(this.board, p.pos, this.crown);
        return d <= RULES.dice ? d : RULES.dice;
      });
      return { wish: n };
    }
    if (item === 'klau' || item === 'tausch') {
      const others = this.players.filter((q) => q !== p);
      const t = this.player(await this.ask(p, 'target', { item, pids: others.map((q) => q.id) }, 15000, () => {
        const best = item === 'klau' ? [...others].sort((a, b) => b.coins - a.coins)[0]
          : [...others].sort((a, b) => distance(this.board, a.pos, this.crown) - distance(this.board, b.pos, this.crown))[0];
        return best.id;
      }));
      if (item === 'klau') {
        const n = Math.min(8, t.coins);
        this.coins(t, -n); this.coins(p, n);
        this.say(n ? `${p.name} klaut ${n} Taler von ${t.name}.` : `Bei ${t.name} ist nichts zu holen.`);
        this.sync(); await this.sleep(1700);
      } else await this.swap(p, t);
    }
    if (item === 'express') {
      const back = this.board.nodes.filter((n) => n.branch < 0 && distance(this.board, n.id, this.crown) === 2);
      await this.teleport(p, back[0].id, 'warp');
    }
    return null;
  }

  async swap(p, t) {
    [p.pos, t.pos] = [t.pos, p.pos];
    this.ev('tele', { pid: p.id, to: p.pos, style: 'warp' });
    this.ev('tele', { pid: t.id, to: t.pos, style: 'warp' });
    this.say(`${p.name} und ${t.name} tauschen die Plätze.`);
    this.sync();
    await this.sleep(1900);
  }

  botItem(p, items) {
    const d = distance(this.board, p.pos, this.crown), rich = p.coins >= RULES.crownPrice;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it === 'express' && rich && d > 4) return i;
      if (it === 'wunsch' && rich && d <= 10) return i;
      if (it === 'doppel' && randomInt(10) < 6) return i;
      if (it === 'klau' && this.players.some((q) => q !== p && q.coins >= 6)) return i;
      if (it === 'tausch' && rich && this.players.some((q) => q !== p && distance(this.board, q.pos, this.crown) < d - 4)) return i;
    }
    return 'roll';
  }

  async karl(p) {
    const others = this.players.filter((q) => q !== p);
    const deals = [
      { id: 'steuer', label: 'Steuer: 5 Taler', run: () => { this.coins(p, -5); } },
      { id: 'geschenk', label: 'Geschenk: 10 Taler', run: () => { this.coins(p, 10); } },
      { id: 'teilen', label: 'Alle teilen gerecht', run: () => {
        const sum = this.players.reduce((a, q) => a + q.coins, 0), each = Math.floor(sum / this.players.length);
        for (const q of this.players) this.coins(q, each - q.coins);
      } },
      { id: 'kollekte', label: 'Alle geben dir 3 Taler', run: () => { for (const q of others) { const n = Math.min(3, q.coins); this.coins(q, -n); this.coins(p, n); } } },
      { id: 'runde', label: 'Du gibst jedem 2 Taler', run: () => { for (const q of others) { const n = Math.min(2, p.coins); this.coins(p, -n); this.coins(q, n); } } },
      { id: 'items', label: 'Items für alle', run: () => {
        for (const q of this.players) if (q.items.length < RULES.maxItems) { const it = pick(Object.keys(ITEMS)); q.items.push(it); this.ev('item', { pid: q.id, item: it, quiet: true }); }
      } },
    ];
    const i = randomInt(deals.length);
    this.ev('karl', { pid: p.id, options: deals.map((d) => d.label), index: i });
    await this.sleep(4600);
    deals[i].run();
    this.rankPlayers();
    this.sync();
    await this.sleep(1700);
  }

  async event(p) {
    const b = this.board, w = b.world;
    if (w.id === 'geister') return this.haunt(p);
    if (b.nodes[p.pos].ride) return b.nodes[p.pos].ride === 'bahn' ? this.coaster(p) : this.luckyWheel(p);
    this.say(`${w.eventName}! ${w.eventHint}`);
    await this.sleep(2300);
    if (w.id === 'garten') {
      const holes = b.nodes.filter((n) => n.type === 'event' && n.id !== p.pos);
      await this.teleport(p, pick(holes).id, 'tunnel');
    } else if (w.id === 'nordsee') {
      const u = randomInt(10);
      if (u < 4) { this.say('In der Flasche klimpert es: 8 Taler!'); this.coins(p, 8); this.sync(); await this.sleep(1700); }
      else if (u < 7) await this.giveItem(p);
      else if (u < 9) { this.say('Eine alte Rechnung. Macht 5 Taler.'); this.coins(p, -5); this.sync(); await this.sleep(1700); }
      else { this.say('Eine Schatzkarte: Kronenexpress!'); await this.giveItem(p, 'express'); }
    } else if (w.id === 'burg') {
      await this.teleport(p, pick(b.nodes.filter((n) => n.id !== p.pos && n.id !== this.crown)).id, 'catapult');
    } else if (w.id === 'alpen') {
      const valley = b.nodes.find((n) => Math.hypot(n.x + 9, n.z + 1) < 1.8) || b.nodes[0];
      const high = this.players.filter((q) => b.nodes[q.pos].y > 2.4);
      this.ev('quake');
      if (!high.length) { this.say('Oben steht niemand. Der Schnee rauscht ins Leere.'); await this.sleep(1700); }
      for (const q of high) { q.pos = valley.id; this.ev('tele', { pid: q.id, to: valley.id, style: 'slide' }); }
      this.sync();
      if (high.length) await this.sleep(2200);
    } else if (w.id === 'weltraum') {
      const others = this.players.filter((q) => q !== p && q.pos !== p.pos);
      if (others.length) await this.swap(p, pick(others));
      else { this.say('Alle stehen hier. Das Wurmloch zuckt mit den Schultern.'); await this.sleep(1700); }
    }
  }

  /** Achterbahn: vier bis acht Felder weiter. Wäre man an Karl vorbei, hält sie kurz vor ihm. */
  async coaster(p) {
    this.say('Einsteigen, bitte! Die Achterbahn fährt dich ein Stück weiter.');
    await this.sleep(2300);
    const crown = distance(this.board, p.pos, this.crown);
    let n = 4 + randomInt(5), to = p.pos;
    if (crown > 1 && crown <= n) n = crown - 1;
    while (n-- > 0) to = this.board.nodes[to].next[0];
    if (to === this.crown) to = this.board.nodes[to].next[0];
    p.pos = to;
    this.ev('tele', { pid: p.id, to, style: 'coaster' });
    this.sync();
    await this.sleep(2600);
  }

  /** Das Gespenst nimmt irgendwem 4 bis 9 Taler ab und bringt sie jemand anderem. */
  async haunt(p) {
    this.say(`${this.board.world.eventName}! ${this.board.world.eventHint}`);
    await this.sleep(2300);
    const rich = this.players.filter((q) => q.coins > 0);
    if (!rich.length) {
      this.say(`Hier ist nichts zu holen. Aus Mitleid bekommt ${p.name} 3 Taler.`);
      this.coins(p, 3); this.sync(); await this.sleep(1800);
      return;
    }
    const from = pick(rich), to = pick(this.players.filter((q) => q !== from)), n = Math.min(from.coins, 4 + randomInt(6));
    this.ev('spuk', { from: from.id, to: to.id, n });
    await this.sleep(1300);
    this.coins(from, -n); this.sync();
    await this.sleep(1900);
    this.coins(to, n); this.sync();
    this.say(`${n === 1 ? 'Ein Taler wandert' : `${n} Taler wandern`} von ${from.name} zu ${to.name}.`);
    await this.sleep(2000);
  }

  async luckyWheel(p) {
    const values = [5, -3, 10, -5, 3, -4, 15, -8], index = randomInt(values.length);
    this.say('Das Glücksrad! Hier gewinnst oder verlierst du Taler.');
    await this.sleep(1500);
    this.ev('rad', { pid: p.id, values, index });
    await this.sleep(4600);
    this.coins(p, values[index]);
    this.sync();
    await this.sleep(1600);
  }

  // ---------- Minispiele ----------
  pickGame() {
    const pool = gamesForWorld(this.world);
    const fresh = pool.filter((g) => !this.recentGames.includes(g));
    const id = pick(fresh.length ? fresh : pool);
    this.recentGames.push(id);
    while (this.recentGames.length > pool.length - 2) this.recentGames.shift();
    return id;
  }

  checkReady() {
    if (this.phase === 'mgIntro' && this.humans.filter((p) => p.online).every((p) => this.mg.ready.includes(p.id))) this.mg.go?.();
  }

  async minigame(forced) {
    const id = forced ?? pickEnv() ?? this.pickGame();
    const g = MINIGAMES[id];
    this.mg = { key: randomBytes(3).toString('hex'), id, seed: randomInt(2 ** 31), ready: this.players.filter((p) => p.bot).map((p) => p.id), startAt: null, live: null, results: null };
    this.phase = 'mgIntro';
    this.sync();
    await new Promise((res) => {
      let once = false;
      const go = () => { if (!once) { once = true; res(); } };
      this.later(1200, () => { this.mg.go = go; this.checkReady(); });
      this.later(25000, go);
    });
    this.phase = 'mgPlay';
    const cd = 3600 * this.speed;
    this.mg.startAt = Date.now() + cd;
    const scores = g.kind === 'arena' ? await this.playArena(id) : await this.playSolo(id, g);

    const ranks = rankScores(scores, g.score?.dir ?? 'desc');
    this.mg.results = ranks.map((r) => {
      const p = this.player(r.pid);
      const prize = r.score === null ? 0 : RULES.prizes[r.place - 1];
      if (r.place === 1 && r.score !== null) p.stats.won++;
      p.coins += prize;
      return { ...r, prize, text: formatScore(id, r.score) };
    });
    this.rankPlayers();
    this.phase = 'mgResult';
    this.sync();
    await this.sleep(6500);
    this.mg = null;
    this.phase = 'board';
    this.sync();
    await this.sleep(600);
  }

  playArena(id) {
    return new Promise((resolve) => {
      const a = new Arena(id, this.players.map((p) => ({ id: p.id, bot: p.bot })), this.mg.seed);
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

  playSolo(id, g) {
    return new Promise((resolve) => {
      const mg = this.mg, live = {};
      for (const p of this.players) live[p.id] = { s: null, p: 0, done: false };
      mg.live = live;
      const finish = () => {
        if (mg.over) return;
        mg.over = true;
        this.ev('mgend');
        this.later(1300, () => resolve(Object.fromEntries(Object.entries(live).map(([k, v]) => [k, v.s]))));
      };
      this.sync();
      for (const p of this.players) if (p.bot) this.botSolo(id, g, p, live[p.id]);
      this.later(3600 + g.dur * 1000 + 2500, finish);
      const pulse = () => {
        if (mg.over) return;
        this.cast({ t: 'live', key: mg.key, live });
        if (this.players.every((p) => live[p.id].done || (!p.online && !p.bot))) return this.later(500, finish);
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

  /** Computergegner bei Solo-Spielen: glaubwürdiges Ergebnis, das über die Zeit wächst. */
  botSolo(id, g, p, l) {
    const r = rng(this.mg.seed ^ parseInt(p.id, 16));
    const u = (r() + r() + r()) / 3; // 0..1, mittig gehäuft
    let score, end = g.dur * 1000;
    if (id === 'krabben') { score = 11000 + (1 - u) * 11000; end = score; }
    else if (id === 'slalom') { score = 27000 + (1 - u) * 12000; end = Math.min(end, score); }
    else if (id === 'punktlandung') { score = 250 + (1 - u) * 2600; end = 24000 + r() * 8000; }
    else if (id === 'fahndung') score = 5 + u * 14;
    else if (id === 'maulwurf') score = 10 + u * 26;
    else if (id === 'turmbau') { score = 4 + u * 16; end = 9000 + score * 1200; }
    else if (id === 'weristdas') score = 130 + u * 340;
    else if (id === 'geisterfoto') score = 22 + u * 40;
    else if (id === 'dosenwerfen') score = 14 + u * 34;
    else if (id === 'rakete') score = 4 + u * 14;
    else { score = 3 + u * 7; end = 8000 + score * 3500; }
    score = Math.round(score); end = Math.min(end, g.dur * 1000 - 300);
    const asc = g.score.dir === 'asc';
    const n = 14;
    for (let i = 1; i <= n; i++) {
      this.later(3600 + (end * i) / n, () => {
        l.p = i / n;
        if (!asc || i === n) l.s = asc ? score : Math.round((score * i) / n);
        if (i === n) l.done = true;
      });
    }
  }

  // ---------- Finale ----------
  async finale() {
    this.turn = null;
    this.phase = 'board';
    this.sync();
    this.say('Das war die letzte Runde! Karl vergibt noch drei Ehrenkronen.');
    await this.sleep(3200);
    const awards = [
      { id: 'won', name: 'Minispielheld', text: 'die meisten Minispiele gewonnen' },
      { id: 'steps', name: 'Kilometerfresser', text: 'am weitesten gelaufen' },
      { id: 'minus', name: 'Pechvogel', text: 'am häufigsten auf Minusfeldern gelandet' },
    ];
    for (const a of awards) {
      const top = Math.max(...this.players.map((p) => p.stats[a.id]));
      const win = top > 0 ? this.players.filter((p) => p.stats[a.id] === top) : [];
      for (const p of win) p.crowns++;
      this.rankPlayers();
      this.ev('award', { ...a, pids: win.map((p) => p.id) });
      this.sync();
      await this.sleep(4200);
    }
    this.rankPlayers();
    this.final = [...this.players].sort((a, b) => a.place - b.place).map((p) => ({ pid: p.id, place: p.place, crowns: p.crowns, coins: p.coins }));
    this.phase = 'final';
    this.sync();
  }
}

// Zum Ausprobieren einzelner Minispiele: KARL_MINIGAME=slalom npm start
const pickEnv = () => (MINIGAMES[process.env.KARL_MINIGAME] ? process.env.KARL_MINIGAME : null);
