// Montagsmaler: Einer zeichnet, die anderen raten. Das Wort kennt außer dem Server nur, wer zeichnet.
// f: reihum zeichnet jeder einmal · t: beide Teams zeichnen gleichzeitig dasselbe · c: gemeinsam so viele Bilder wie möglich.
import { rng } from '../shared/rules.js';
import { WORTE, MIT_BILD, bild, auswahl } from './worte.js';

const VOR = 2.8, MAX = 5000;
export const VERSUCHE = 3, RUNDEN = 5, GEMEINSAM = 60;
const PUNKTE = [5, 4, 3, 2];

export class Malen {
  /** @param used Menge schon gezeichneter Wörter in diesem Raum, wird ergänzt */
  constructor(ps, seed, { mode = 'f', level = 1, used = new Set() } = {}) {
    this.ps = ps.map((p) => ({ ...p, score: 0 }));
    this.rand = rng(seed); this.mode = mode; this.level = level; this.used = used;
    const ids = this.rand.shuffle(this.ps.map((p) => p.id));
    this.order = mode === 't' ? ['rot', 'blau'].map((t) => ids.filter((id) => this.p(id).team === t)) : [ids];
    this.n = mode === 'f' ? ids.length : mode === 't' ? RUNDEN : null;
    this.sec = mode === 't' ? 28 : ids.length <= 4 ? 32 : ids.length <= 6 ? 24 : 18;
    this.eng = mode === 'f' && ids.length > 4; // viele Leute, viele Bilder: dann geht alles etwas flotter
    this.rest = GEMEINSAM; this.count = 0; this.i = -1; this.done = false; this.ops = []; this.changed = true;
    this.next();
  }
  p(id) { return this.ps.find((q) => q.id === id); }

  // ---------- Ablauf ----------
  word(bot) {
    const pool = bot ? MIT_BILD : WORTE; let free = pool.filter((w) => !this.used.has(w));
    if (!free.length) { for (const w of pool) this.used.delete(w); free = pool; }
    const w = this.rand.pick(free); this.used.add(w);
    this.wort = w; this.opt = auswahl(w, this.rand);
  }
  next() {
    this.i++;
    if (this.mode === 'c' ? this.rest <= 0.5 : this.i >= this.n) { this.done = true; return; }
    this.boards = this.order.map((l, b) => ({ b, a: l[this.i % l.length], team: this.mode === 't' ? (b ? 'blau' : 'rot') : null, st: [], points: 0, len: 0, open: false, seen: 0, tries: VERSUCHE, away: 0, auto: false }));
    this.word(this.boards.some((b) => this.p(b.a).bot));
    this.swapped = false; this.got = []; this.gain = {}; this.ops = [];
    for (const p of this.ps) {
      Object.assign(p, { got: false, tries: VERSUCHE, wrong: [], lock: 0 });
      const L = this.level, at = [14, 11.5, 9.5, 7.5][L] * (0.6 + this.rand() * 0.8);
      p.at = at; p.irr = this.rand() < [0.5, 0.35, 0.2, 0.1][L] ? at * 0.7 : null;
    }
    this.ph = 'vor'; this.t = VOR; this.changed = true;
  }
  step(dt) {
    if (this.done) return;
    this.t -= dt;
    if (this.ph === 'vor') { if (this.t <= 0) { this.ph = 'mal'; this.t = this.mode === 'c' ? Math.min(25, this.rest) : this.sec; this.idle = 0; this.changed = true; } return; }
    if (this.ph === 'zeig') { if (this.t <= 0) this.next(); return; }
    if (this.mode === 'c') this.rest -= dt;
    for (const p of this.ps) if (p.lock > 0) p.lock -= dt;
    for (const b of this.boards) this.artist(b, dt);
    if (this.ph !== 'mal') return;
    // Computergegner erkennen nichts, sie raten nach einer Weile. Vorher muss aber etwas auf dem Blatt sein.
    for (const b of this.boards) {
      if (b.auto ? b.st.length && b.drawn > 0.35 : b.len > 500) b.seen += dt;
      for (const p of this.guessers(b)) if (p.bot && !p.got && this.ph === 'mal') {
        if (p.irr !== null && b.seen > p.irr) { p.irr = null; const w = this.opt.map((_, k) => k).filter((k) => this.opt[k] !== this.wort && !this.wrong(b, p).includes(k)); if (w.length) this.guess(p.id, this.rand.pick(w)); } else if (b.seen > p.at && p.lock <= 0) this.guess(p.id, this.opt.indexOf(this.wort));
      }
    }
    if (this.ph !== 'mal') return;
    this.idle = this.boards.some((b) => b.st.length) ? 0 : this.idle + dt;
    if (this.t <= 0 || this.idle > 14) this.reveal();
  }
  /** Zeichnet für Computergegner und springt ein, wenn jemand mitten im Bild verschwindet. */
  artist(b, dt) {
    const p = this.p(b.a);
    if (!b.auto) {
      b.away = p.bot ? b.away + dt : 0;
      if (!p.bot || (b.away < 4 && this.t < this.sec - 1 && b.st.length)) return;
      const pic = bild(this.wort);
      if (!pic) { b.weg = true; if (this.boards.every((q) => q.weg)) this.reveal(); return; }
      if (b.st.length) { b.st = []; this.ops.push({ b: b.b, k: 'k' }); }
      Object.assign(b, { auto: true, pic, s: 0, k: 0, drawn: 0, wait: 0.7, total: pic.reduce((a, s) => a + (s.length - 2) / 2, 0), dur: 8 + this.rand() * 4 });
    }
    if ((b.wait -= dt) > 0) return;
    b.todo = (b.todo ?? 0) + (b.total * dt) / b.dur;
    while (b.todo >= 1 && b.s < b.pic.length) {
      const s = b.pic[b.s], n = (s.length - 2) / 2, k = Math.min(Math.floor(b.todo), n - b.k);
      this.put(b, b.k === 0, s[0], s[1], s.slice(2 + b.k * 2, 2 + (b.k + k) * 2));
      b.k += k; b.todo -= k; b.drawn += k / b.total;
      if (b.k >= n) { b.s++; b.k = 0; }
    }
  }
  put(b, fresh, c, w, d) {
    if (b.points + d.length / 2 > MAX) return;
    if (fresh || !b.st.length) b.st.push([c, w]); const s = b.st.at(-1);
    for (let i = 0; i < d.length; i += 2) { if (s.length > 2) b.len += Math.hypot(d[i] - s.at(-2), d[i + 1] - s.at(-1)); s.push(d[i], d[i + 1]); }
    b.points += d.length / 2;
    this.ops.push({ b: b.b, n: fresh ? 1 : 0, c, w, d });
    if (!b.open) { b.open = true; this.changed = true; }
  }

  // ---------- Eingaben ----------
  input(pid, m) {
    if (this.done) return;
    if (Number.isInteger(m.g)) return this.guess(pid, m.g);
    const b = this.boards.find((q) => q.a === pid);
    if (!b || b.auto) return;
    if (m.s && !this.swapped && this.mode !== 't' && !b.st.length && this.ph !== 'zeig') { this.swapped = true; this.word(false); this.changed = true; return; }
    if (this.ph !== 'mal') return;
    if (m.k === 'u' && b.st.length) { b.st.pop(); this.ops.push({ b: b.b, k: 'u' }); return; }
    if (m.k === 'k' && b.st.length) { b.st = []; this.ops.push({ b: b.b, k: 'k' }); return; }
    if (!Array.isArray(m.d) || m.d.length < 2 || m.d.length > 400 || m.d.length % 2 || !m.d.every(Number.isFinite)) return;
    if (!Number.isInteger(m.c) || m.c < 0 || m.c > 8 || ![1, 2, 3].includes(m.w)) return;
    this.put(b, !!m.n || !b.st.length, m.c, m.w, m.d.map((v) => Math.round(Math.max(0, Math.min(1000, v)))));
  }
  guessers(b) { return this.ps.filter((p) => p.id !== b.a && (!b.team || p.team === b.team)); }
  boardOf(p) { return this.boards.find((b) => !b.team || b.team === p.team); }
  /** Im Team teilen sich alle die Versuche, sonst zählt jeder für sich. */
  wrong(b, p) { return this.mode === 'f' ? p.wrong : this.guessers(b).flatMap((q) => q.wrong); }
  triesLeft(b, p) { return this.mode === 'f' ? p.tries : b.tries; }
  guess(pid, k) {
    const p = this.p(pid), b = p && this.boardOf(p);
    if (this.ph !== 'mal' || !b || b.a === pid || !b.open || p.got || p.lock > 0 || !(k >= 0 && k < this.opt.length) || this.triesLeft(b, p) <= 0 || this.wrong(b, p).includes(k)) return;
    this.changed = true;
    if (this.opt[k] !== this.wort) {
      p.wrong.push(k); p.lock = 1.5; if (this.mode === 'f') p.tries--; else b.tries--;
      if (this.boards.every((q) => this.guessers(q).every((o) => o.got || this.triesLeft(q, o) <= 0))) this.reveal();
      return;
    }
    p.got = true; this.got.push(pid);
    if (this.mode === 'f') {
      this.gain[pid] = PUNKTE[Math.min(this.got.length, PUNKTE.length) - 1];
      this.t = Math.min(this.t, this.eng ? 5 : 8); // Wer es noch nicht hat, muss sich jetzt beeilen
      if (this.guessers(b).every((o) => o.got || o.tries <= 0)) this.reveal();
    } else {
      if (this.mode === 'c') this.count++;
      for (const o of this.ps) if (!b.team || o.team === b.team) this.gain[o.id] = 1;
      this.reveal();
    }
  }
  reveal() {
    if (this.ph !== 'mal') return;
    // Wer zeichnet, bekommt bis zu 5 Punkte: je mehr es erkannt haben, desto mehr.
    if (this.mode === 'f' && this.got.length) this.gain[this.boards[0].a] = Math.max(1, Math.round((5 * this.got.length) / (this.ps.length - 1)));
    for (const [id, v] of Object.entries(this.gain)) this.p(id).score += v;
    this.ph = 'zeig'; this.t = this.eng ? 2.8 : 3.6; this.changed = true;
  }
  scores() { return Object.fromEntries(this.ps.map((p) => [p.id, p.score])); }

  // ---------- Was wer sehen darf ----------
  sees(pid, b) { const p = this.p(pid); return !p || !b.team || this.ph === 'zeig' || p.team === b.team; }
  view(pid, full = false) {
    const p = this.p(pid), show = this.ph === 'zeig', mine = p && this.boardOf(p), maler = !!p && mine.a === pid, open = p ? mine.open : this.boards.some((b) => b.open);
    return {
      ph: this.ph, i: this.i, n: this.n, left: Math.max(0, Math.round(this.t * 1000)), role: maler ? 'maler' : p ? 'rat' : 'zu',
      boards: this.boards.filter((b) => this.sees(pid, b)).map((b) => ({ b: b.b, a: b.a, team: b.team, st: full || show ? b.st : undefined })),
      wort: maler || show ? this.wort : undefined, opt: !maler && (open || show) ? this.opt : undefined,
      wrong: p && !maler ? this.wrong(mine, p) : [], tries: p && !maler ? this.triesLeft(mine, p) : 0, lock: p?.lock > 0 ? Math.round(p.lock * 1000) : 0,
      swap: maler && !this.swapped && this.mode !== 't' && !mine.auto && !show, auto: maler && mine.auto,
      ja: p?.got && !maler ? this.opt.indexOf(this.wort) : -1, got: this.got, gain: show ? this.gain : undefined, pts: this.scores(), count: this.mode === 'c' ? this.count : undefined, rest: this.mode === 'c' ? Math.max(0, Math.round(this.rest * 1000)) : undefined,
    };
  }
}
