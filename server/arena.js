// Echtzeit-Minispiele. Der Server simuliert, die Handys schicken nur Richtung + Knopf.
import { MINIGAMES, BEAM, rng } from '../shared/rules.js';
import { MODES } from './modes.js';

export const HW = 5;    // halbe Breite des Spielfelds
export const HH = 7.6;  // halbe Höhe
export const R = 0.55;  // Spielerradius
export const GRID = { w: 20, h: 30 };

const r2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Arena {
  /**
   * @param players [{id, bot, team}]
   * @param opts.play f jeder gegen jeden · t Team gegen Team · o alle gegen einen · c gemeinsam
   * @param opts.level Stärke der Computergegner 0 bis 3
   */
  constructor(mode, players, seed = 1, { play, level = 1 } = {}) {
    this.mode = mode;
    this.def = MODES[mode];
    this.play = play ?? MINIGAMES[mode].modes[0];
    this.goal = MINIGAMES[mode].goal;
    this.walls = []; this.rocks = [];
    this.rand = rng(seed);
    this.t = 0;
    this.dur = MINIGAMES[mode].dur;
    this.done = false;
    this.events = [];
    this.nextId = 1;
    const n = players.length;
    this.ps = players.map((p, i) => {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2;
      return {
        id: p.id, bot: !!p.bot, team: this.play === 'f' || this.play === 'c' ? null : p.team ?? (i % 2 ? 'blau' : 'rot'), x: Math.cos(a) * 3, z: Math.sin(a) * 3.4, vx: 0, vz: 0,
        ix: 0, iz: 0, act: false, dash: 0, cool: 0, stun: 0, alive: true, out: null, score: 0,
        ai: { t: 0, x: 0, z: 0, skill: [0.42, 0.62, 0.79, 0.93][level] + this.rand() * 0.07 },
      };
    });
    this.phys = { acc: 34, fric: 7.5, max: 4.6, dash: 9, bump: 3.5 };
    if (this.def) this.def.init(this); else this[`init_${mode}`]();
  }

  /** Sind p und q Gegner? */
  foe(p, q) { return p !== q && (!p.team || p.team !== q.team); }

  input(pid, x, z, act) {
    const p = this.ps.find((q) => q.id === pid);
    if (!p) return;
    const l = Math.hypot(x, z);
    if (!Number.isFinite(l)) return;
    const k = l > 1 ? 1 / l : 1;
    p.ix = x * k; p.iz = z * k;
    if (act) p.act = true;
  }

  get alive() { return this.ps.filter((p) => p.alive); }

  kill(p, how) {
    if (!p.alive) return;
    p.alive = false; p.out = this.t;
    this.events.push({ e: 'out', p: p.id, how });
  }

  step(dt) {
    if (this.done) return;
    this.t += dt;
    const { acc, fric, max, dash, bump } = this.phys;
    for (const p of this.ps) {
      if (!p.alive) continue;
      if (p.bot) this.think(p, dt);
      p.cool = Math.max(0, p.cool - dt);
      p.dash = Math.max(0, p.dash - dt);
      p.stun = Math.max(0, p.stun - dt);
      const can = p.stun <= 0;
      if (p.act && can && this.def?.act) { p.act = false; this.def.act(this, p); }
      if (p.act && can && p.cool <= 0 && this.phys.dash) {
        const l = Math.hypot(p.ix, p.iz);
        if (l > 0.2) {
          p.vx = (p.ix / l) * dash; p.vz = (p.iz / l) * dash;
          p.dash = 0.25; p.cool = this.phys.cool ?? 2;
          this.events.push({ e: 'dash', p: p.id });
        }
      }
      if (p.act && can) this.flash?.(p);
      p.act = false;
      if (can) { p.vx += p.ix * acc * dt; p.vz += p.iz * acc * dt; }
      const f = Math.exp(-fric * dt);
      p.vx *= f; p.vz *= f;
      const top = p.dash > 0 ? dash : max * (p.boost || 1) + (p.push || 0);
      p.push = Math.max(0, (p.push || 0) - dt * 14);
      const sp = Math.hypot(p.vx, p.vz);
      if (sp > top) { p.vx *= top / sp; p.vz *= top / sp; }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (this.mode !== 'schubsen') {
        p.x = clamp(p.x, -HW + R, HW - R); p.z = clamp(p.z, -HH + R, HH - R);
      }
      if (!p.fly) this.solid(p);
    }
    const a = this.free ? [] : this.alive;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const p = a[i], q = a[j];
      if (p.fly || q.fly) continue;
      let dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d >= 2 * R) continue;
      if (d < 0.001) { dx = 0.01; dz = 0; d = 0.01; }
      const nx = dx / d, nz = dz / d, over = (2 * R - d) / 2;
      p.x -= nx * over; p.z -= nz * over; q.x += nx * over; q.z += nz * over;
      const rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz;
      if (rel > 0) this.def?.ram?.(this, p, q);
      if (rel > 0) this.ram?.(p, q, p.vx * nx + p.vz * nz, -(q.vx * nx + q.vz * nz));
      if (rel > 0) {
        const pd = p.dash > 0 ? 1 : 0, qd = q.dash > 0 ? 1 : 0;
        const imp = rel * 0.9 + bump * 0.5;
        const toQ = imp * (1 + pd * 0.9 - qd * 0.4), toP = imp * (1 + qd * 0.9 - pd * 0.4);
        q.vx += nx * toQ; q.vz += nz * toQ; p.vx -= nx * toP; p.vz -= nz * toP;
        q.push = Math.max(q.push || 0, toQ); p.push = Math.max(p.push || 0, toP);
        if (rel > 3) this.events.push({ e: 'bump', p: p.id, q: q.id });
      }
      if (this.def) this.def.touch?.(this, p, q); else this.touch?.(p, q);
    }
    if (this.def) this.def.step(this, dt); else this[`step_${this.mode}`](dt);
    if (this.t >= this.dur) this.done = true;
  }

  /** Wände (Rechtecke) und runde Hindernisse schieben den Spieler hinaus. */
  solid(p) {
    for (const w of this.walls) {
      if (w.off) continue;
      const dx = p.x - clamp(p.x, w.x - w.w, w.x + w.w), dz = p.z - clamp(p.z, w.z - w.h, w.z + w.h), d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d < 1e-6) { p.z = p.z > w.z ? w.z + w.h + R : w.z - w.h - R; continue; }
      p.x += (dx / d) * (R - d); p.z += (dz / d) * (R - d);
    }
    for (const q of this.rocks) {
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 0.01, min = q.r + R;
      if (d < min) { p.x = q.x + (dx / d) * min; p.z = q.z + (dz / d) * min; }
    }
  }

  // ---------- Talerregen ----------
  init_talerregen() { this.drops = []; this.spawn = 0; }
  step_talerregen(dt) {
    this.spawn -= dt;
    if (this.spawn <= 0 && this.drops.length < 26) {
      this.spawn = 0.62 / Math.sqrt(this.ps.length) * (this.t > 28 ? 0.6 : 1);
      const u = this.rand();
      this.drops.push({
        id: this.nextId++, kind: u < 0.2 ? 0 : u < 0.32 ? 5 : 1, h: 7,
        x: this.rand.range(-HW + 0.6, HW - 0.6), z: this.rand.range(-HH + 0.6, HH - 0.6), life: 6,
      });
    }
    for (const d of this.drops) {
      d.h = Math.max(0, d.h - 7 * dt);
      if (d.h > 0.9) continue;
      if (d.kind === 0 && d.h <= 0) {
        d.gone = true;
        this.events.push({ e: 'boom', x: r2(d.x), z: r2(d.z), r: 1.3 });
        for (const p of this.ps) if (Math.hypot(p.x - d.x, p.z - d.z) < 1.3 + R * 0.5) {
          p.stun = 1.1; p.score = Math.max(0, p.score - 3);
          this.events.push({ e: 'hit', p: p.id });
        }
        continue;
      }
      if (d.kind > 0) {
        for (const p of this.ps) if (p.stun <= 0 && Math.hypot(p.x - d.x, p.z - d.z) < R + 0.4) {
          p.score += d.kind; d.gone = true;
          this.events.push({ e: 'coin', p: p.id, v: d.kind });
          break;
        }
        d.life -= dt;
        if (d.life <= 0) d.gone = true;
      }
    }
    this.drops = this.drops.filter((d) => !d.gone);
  }

  // ---------- Heiße Kartoffel ----------
  init_kartoffel() { this.phys.cool = 2.5; this.pass = 1.5; this.newPotato(); }
  newPotato() {
    const a = this.alive;
    this.holder = this.rand.pick(a).id;
    this.fuse0 = this.fuse = this.rand.range(5.5, 8.5) * (this.ps.length > 5 ? 0.85 : this.ps.length < 4 ? 1.6 : 1);
    this.pass = 1;
  }
  touch(p, q) {
    if (this.mode !== 'kartoffel' || this.pass > 0) return;
    if (p.id === this.holder || q.id === this.holder) {
      this.holder = p.id === this.holder ? q.id : p.id;
      this.pass = 0.7;
      this.events.push({ e: 'pass', p: this.holder });
    }
  }
  step_kartoffel(dt) {
    this.pass = Math.max(0, this.pass - dt);
    this.fuse -= dt;
    for (const p of this.ps) p.boost = p.id === this.holder ? 1.14 : 1;
    if (this.fuse <= 0) {
      const p = this.ps.find((q) => q.id === this.holder);
      this.events.push({ e: 'boom', x: r2(p.x), z: r2(p.z), r: 1.5 });
      this.kill(p, 'boom');
      if (this.alive.length <= 1) { this.done = true; this.holder = null; } else this.newPotato();
    }
  }

  // ---------- Rasen mähen ----------
  init_rasenmaehen() {
    this.grid = new Int8Array(GRID.w * GRID.h).fill(-1);
    this.diff = [];
    this.phys = { acc: 22, fric: 4.2, max: 4.4, dash: 8, bump: 3, cool: 3 };
  }
  step_rasenmaehen() {
    const cw = (2 * HW) / GRID.w, ch = (2 * HH) / GRID.h;
    this.ps.forEach((p, i) => {
      const gx0 = Math.floor((p.x - 0.75 + HW) / cw), gx1 = Math.floor((p.x + 0.75 + HW) / cw);
      const gz0 = Math.floor((p.z - 0.75 + HH) / ch), gz1 = Math.floor((p.z + 0.75 + HH) / ch);
      for (let gz = Math.max(0, gz0); gz <= Math.min(GRID.h - 1, gz1); gz++) {
        for (let gx = Math.max(0, gx0); gx <= Math.min(GRID.w - 1, gx1); gx++) {
          const cx = (gx + 0.5) * cw - HW, cz = (gz + 0.5) * ch - HH;
          if (Math.hypot(cx - p.x, cz - p.z) > 0.72) continue;
          const k = gz * GRID.w + gx;
          if (this.grid[k] !== i) { this.grid[k] = i; this.diff.push(k, i); }
        }
      }
    });
    const count = new Array(this.ps.length).fill(0);
    for (const v of this.grid) if (v >= 0) count[v]++;
    this.ps.forEach((p, i) => { p.score = Math.round((count[i] / this.grid.length) * 100); p.cells = count[i]; });
  }

  // ---------- Sandbank gesucht ----------
  init_sandbank() { this.round = 0; this.phys.cool = 1.6; this.phys.bump = 5; this.newBanks(); }
  newBanks() {
    this.round++;
    const n = this.alive.length;
    const count = Math.max(1, Math.ceil(n * 0.6) - Math.floor(this.round / 3));
    const rad = Math.max(0.85, 1.35 - this.round * 0.09);
    this.banks = [];
    for (let tries = 0; this.banks.length < count && tries < 400; tries++) {
      const b = { x: this.rand.range(-HW + 1.3, HW - 1.3), z: this.rand.range(-HH + 1.3, HH - 1.3), r: rad };
      if (this.banks.every((o) => Math.hypot(o.x - b.x, o.z - b.z) > rad * 2 + 0.8)) this.banks.push(b);
    }
    this.ph = 'run';
    this.phT = Math.max(2.6, 4.8 - this.round * 0.3);
    this.phT0 = this.phT;
  }
  step_sandbank(dt) {
    this.phT -= dt;
    if (this.phT > 0) return;
    if (this.ph === 'run') {
      const a = this.alive;
      const safe = a.filter((p) => this.banks.some((b) => Math.hypot(p.x - b.x, p.z - b.z) < b.r + 0.12));
      this.events.push({ e: 'wave' });
      for (const p of a) if (!safe.includes(p)) this.kill(p, 'wave');
      this.ph = 'wave'; this.phT = 1.5;
      if (this.alive.length <= 1) this.finishing = true;
    } else if (this.finishing || this.t > this.dur - 3) this.done = true;
    else this.newBanks();
  }

  // ---------- Kanonenhagel ----------
  init_kanonen() { this.shots = []; this.spawn = 1.2; this.phys.cool = 2.2; }
  step_kanonen(dt) {
    this.spawn -= dt;
    if (this.spawn <= 0) {
      this.spawn = Math.max(0.1, 0.8 - this.t * 0.022);
      const a = this.alive, aim = a.length && this.rand() < 0.45 ? this.rand.pick(a) : null;
      const big = this.t > 12 && this.rand() < 0.2;
      this.shots.push({
        id: this.nextId++, r: big ? 1.9 : this.rand.range(0.95, 1.3), t: big ? 1.7 : Math.max(0.85, 1.35 - this.t * 0.01),
        x: aim ? clamp(aim.x + aim.vx * 0.4 + this.rand.range(-0.8, 0.8), -HW, HW) : this.rand.range(-HW, HW),
        z: aim ? clamp(aim.z + aim.vz * 0.4 + this.rand.range(-0.8, 0.8), -HH, HH) : this.rand.range(-HH, HH),
      });
    }
    for (const s of this.shots) {
      s.t -= dt;
      if (s.t <= 0) {
        s.gone = true;
        this.events.push({ e: 'boom', x: r2(s.x), z: r2(s.z), r: r2(s.r) });
        for (const p of this.alive) if (Math.hypot(p.x - s.x, p.z - s.z) < s.r + R * 0.35) this.kill(p, 'boom');
      }
    }
    this.shots = this.shots.filter((s) => !s.gone);
    if (this.alive.length <= 1) this.done = true;
  }

  // ---------- Schollenschubsen ----------
  init_schubsen() {
    this.rad = 5.2;
    this.phys = { acc: 14, fric: 2.4, max: 4.2, dash: 7.5, bump: 1.6, cool: 1.8 };
  }
  step_schubsen(dt) {
    if (this.t > 5) this.rad = Math.max(1.3, this.rad - dt * 0.1);
    for (const p of this.alive) if (Math.hypot(p.x, p.z) > this.rad + 0.1) this.kill(p, 'fall');
    if (this.alive.length <= 1) this.done = true;
  }

  // ---------- Autoscooter ----------
  init_autoscooter() {
    this.phys = { acc: 15, fric: 1.7, max: 5, dash: 8.5, bump: 4.5, cool: 2.4 };
    for (const p of this.ps) p.safe = 1;
    this.ram = this.ramCar;
  }
  /** a und b: wie schnell p und q aufeinander zufahren. Der Punkt geht an den, der mehr Schwung hat. */
  ramCar(p, q, a, b) {
    const [w, l, v, o] = a >= b ? [p, q, a, b] : [q, p, b, a];
    if (!this.foe(w, l) || v < 2 || v - o < 0.4 || l.safe > 0 || w.stun > 0) return;
    const n = w.dash > 0 ? 2 : 1;
    w.score += n; l.safe = 1.1; l.stun = 0.45;
    this.events.push({ e: 'ram', p: w.id, q: l.id, v: n });
  }
  step_autoscooter(dt) {
    for (const p of this.ps) {
      p.safe = Math.max(0, p.safe - dt);
      // Von der Bande abprallen
      if (Math.abs(p.x) >= HW - R - 0.001 && p.vx * p.x > 0) p.vx *= -0.6;
      if (Math.abs(p.z) >= HH - R - 0.001 && p.vz * p.z > 0) p.vz *= -0.6;
    }
  }

  // ---------- Licht aus ----------
  init_lichtaus() {
    this.phys = { acc: 26, fric: 7, max: 3.9, dash: 0, bump: 2, cool: 1.5 };
    for (const p of this.ps) { p.dir = Math.atan2(-p.x, -p.z); p.light = 0; p.safe = 1.5; }
    this.flash = (p) => {
      if (p.cool > 0 || p.light > 0) return;
      p.light = 0.7; p.cool = this.phys.cool + p.light;
      this.events.push({ e: 'flash', p: p.id });
    };
  }
  /** Steht q im Lichtkegel von p? */
  inBeam(p, q) {
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d > BEAM.r + R) return false;
    if (d < 2 * R + 0.1) return true;
    const off = Math.atan2(dx, dz) - p.dir;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < BEAM.half + Math.asin(Math.min(1, (R * 0.7) / d));
  }
  step_lichtaus(dt) {
    for (const p of this.ps) {
      p.safe = Math.max(0, p.safe - dt); p.light = Math.max(0, p.light - dt);
      if (p.stun <= 0 && Math.hypot(p.ix, p.iz) > 0.2) {
        const off = Math.atan2(p.ix, p.iz) - p.dir; // die Lampe schwenkt nicht schlagartig herum
        p.dir += clamp(Math.atan2(Math.sin(off), Math.cos(off)), -9 * dt, 9 * dt);
      }
    }
    // Erst alle Treffer sammeln, dann werten: Wer sich gegenseitig anleuchtet, punktet auf beiden Seiten.
    const hits = [];
    for (const p of this.ps) if (p.light > 0 && p.stun <= 0) for (const q of this.ps) if (this.foe(p, q) && q.safe <= 0 && this.inBeam(p, q)) hits.push([p, q]);
    for (const [p, q] of hits) {
      if (q.safe > 0 && q.by) continue; // im selben Moment von zwei Lampen getroffen: zählt nur einmal
      p.score++; q.by = p.id; q.safe = 2.4; q.stun = 1; q.light = 0;
      this.events.push({ e: 'caught', p: p.id, q: q.id });
    }
    for (const [, q] of hits) q.by = null;
  }

  // ---------- Computergegner ----------
  think(p, dt) {
    const ai = p.ai;
    ai.t -= dt;
    if (ai.t > 0) { p.ix = ai.x; p.iz = ai.z; return; }
    ai.t = 0.12 + (1 - ai.skill) * 0.35;
    let tx = 0, tz = 0, w = 1;
    const go = (x, z) => { const l = Math.hypot(x - p.x, z - p.z) || 1; tx = (x - p.x) / l; tz = (z - p.z) / l; };
    const near = (list) => list.reduce((b, q) => {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      return d < b.d ? { d, q } : b;
    }, { d: Infinity, q: null });
    const others = this.alive.filter((q) => this.foe(p, q));
    const j = (1 - ai.skill) * 0.7;
    if (this.def) {
      const m = this.def.think(this, p, { near, go: (x, z, w = 1) => { const l = Math.hypot(x - p.x, z - p.z) || 1; return { x: (x - p.x) / l, z: (z - p.z) / l, w }; } });
      const l = Math.max(1, Math.hypot(m.x, m.z));
      ai.x = (m.x / l) * m.w + (this.rand() - 0.5) * j * m.w; ai.z = (m.z / l) * m.w + (this.rand() - 0.5) * j * m.w;
      p.ix = ai.x; p.iz = ai.z;
      return;
    }

    if (this.mode === 'talerregen') {
      const bomb = near(this.drops.filter((d) => d.kind === 0 && d.h < 5));
      if (bomb.d < 1.9 && this.rand() < ai.skill) { go(bomb.q.x, bomb.q.z); tx = -tx; tz = -tz; } else {
        const c = near(this.drops.filter((d) => d.kind > 0 && d.h < 4).map((d) => ({ x: d.x, z: d.z })));
        if (c.q) go(c.q.x, c.q.z); else w = 0;
      }
    } else if (this.mode === 'kartoffel') {
      if (p.id === this.holder) { const o = near(others); if (o.q) go(o.q.x, o.q.z); if (o.d < 2.2) p.act = this.rand() < 0.4; } else {
        const h = this.ps.find((q) => q.id === this.holder);
        if (h) {
          go(h.x, h.z); tx = -tx - p.x * 0.09; tz = -tz - p.z * 0.07;
          if (Math.hypot(h.x - p.x, h.z - p.z) > 4.5) w = 0.25;
          else if (Math.hypot(h.x - p.x, h.z - p.z) < 1.7) p.act = this.rand() < 0.25;
        }
      }
    } else if (this.mode === 'rasenmaehen') {
      if (!ai.goal || Math.hypot(ai.goal.x - p.x, ai.goal.z - p.z) < 0.6 || this.rand() < 0.04) {
        const me = this.ps.indexOf(p);
        let best = null, bs = -Infinity;
        for (let k = 0; k < 10; k++) {
          const gx = this.rand.int(GRID.w), gz = this.rand.int(GRID.h), own = this.grid[gz * GRID.w + gx];
          const x = (gx + 0.5) * (2 * HW / GRID.w) - HW, z = (gz + 0.5) * (2 * HH / GRID.h) - HH;
          const s = (own === me ? -6 : own === -1 ? 2 : 0) - Math.hypot(x - p.x, z - p.z) * 0.6;
          if (s > bs) { bs = s; best = { x, z }; }
        }
        ai.goal = best;
      }
      go(ai.goal.x, ai.goal.z); w = 0.7 + ai.skill * 0.25; if (this.rand() < 0.02) p.act = true;
    } else if (this.mode === 'sandbank') {
      if (this.ph === 'run' && this.phT < this.phT0 - 0.5 * (1.4 - ai.skill)) {
        const scored = this.banks.map((b) => ({ x: b.x, z: b.z, r: b.r, c: Math.hypot(b.x - p.x, b.z - p.z) + others.filter((o) => Math.hypot(o.x - b.x, o.z - b.z) < b.r).length * 1.2 }));
        scored.sort((a, b) => a.c - b.c);
        const b = scored[0], d = Math.hypot(b.x - p.x, b.z - p.z);
        go(b.x, b.z); w = d < 0.3 ? 0 : 1;
        const o = near(others);
        if (o.d < 1.3 && d < 1.5 && this.rand() < 0.15) { go(o.q.x, o.q.z); p.act = true; }
      } else w = 0;
    } else if (this.mode === 'kanonen') {
      const danger = this.shots.filter((s) => Math.hypot(s.x - p.x, s.z - p.z) < s.r + 0.9);
      if (danger.length && this.rand() < ai.skill * 1.02) {
        let best = -Infinity;
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2, x = clamp(p.x + Math.cos(a) * 1.7, -HW + R, HW - R), z = clamp(p.z + Math.sin(a) * 1.7, -HH + R, HH - R);
          const s = Math.min(9, ...this.shots.map((q) => Math.hypot(q.x - x, q.z - z) - q.r)) - Math.hypot(x, z) * 0.05;
          if (s > best) { best = s; tx = Math.cos(a); tz = Math.sin(a); }
        }
        if (danger.some((s) => s.t < 0.35) && this.rand() < 0.3) p.act = true;
      } else { w = 0.3; go(this.rand.range(-3, 3), this.rand.range(-4, 4)); }
    } else if (this.mode === 'autoscooter') {
      const o = near(others.filter((q) => !(q.safe > 0.5)));
      if (o.q) {
        go(o.q.x + o.q.vx * 0.3, o.q.z + o.q.vz * 0.3); w = 0.55 + ai.skill * 0.4;
        const l = Math.hypot(p.vx, p.vz) || 1;
        if (o.d < 3.2 && (p.vx * tx + p.vz * tz) / l > 0.9 && this.rand() < 0.35 * ai.skill) p.act = true;
      } else { w = 0.7; go(-p.x, -p.z); }
    } else if (this.mode === 'lichtaus') {
      // Auch der Computer sieht im Dunkeln nur, was nah ist oder gerade leuchtet.
      const o = near(others.filter((q) => q.safe <= 0.3 && (q.light > 0 || Math.hypot(q.x - p.x, q.z - p.z) < 1.7 + ai.skill * 1.3)));
      if (o.q) {
        go(o.q.x, o.q.z); w = 0.8;
        if (this.inBeam(p, o.q) && this.rand() < 0.2 * ai.skill) p.act = true;
      } else {
        if (!ai.goal || Math.hypot(ai.goal.x - p.x, ai.goal.z - p.z) < 0.8 || this.rand() < 0.03) ai.goal = { x: this.rand.range(-HW + 1, HW - 1), z: this.rand.range(-HH + 1, HH - 1) };
        go(ai.goal.x, ai.goal.z); w = 0.75; if (this.rand() < 0.03) p.act = true;
      }
    } else if (this.mode === 'schubsen') {
      const d = Math.hypot(p.x, p.z), o = near(others);
      const ex = p.x + p.vx * 0.35, ez = p.z + p.vz * 0.35;
      if (Math.hypot(ex, ez) > this.rad * 0.72) { go(-p.vx * 0.3, -p.vz * 0.3); } else if (o.q) {
        go(o.q.x, o.q.z); w = 0.8;
        if (o.d < 1.9 && d < this.rad * 0.5 && this.rand() < 0.3 * ai.skill) p.act = true;
      }
    }
    const l = Math.hypot(tx, tz) || 1;
    ai.x = (tx / l) * w + (this.rand() - 0.5) * j * w; ai.z = (tz / l) * w + (this.rand() - 0.5) * j * w;
    p.ix = ai.x; p.iz = ai.z;
  }

  // ---------- Übertragung ----------
  snapshot(full = false) {
    const m = {
      ms: Math.round(this.t * 1000),
      p: this.ps.map((p) => [r2(p.x), r2(p.z), r2(p.vx), r2(p.vz),
        (p.alive ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.dash > 0 ? 4 : 0), p.score, r2(p.cool)]),
    };
    if (!full) { if (this.events.length) m.ev = this.events; this.events = []; }
    if (this.def) {
      this.def.snap?.(this, m, full);
      if (full && this.walls.length) m.walls = this.walls.filter((w) => !w.tor).map((w) => [r2(w.x), r2(w.z), r2(w.w), r2(w.h)]);
      if (full && this.rocks.length) m.rocks = this.rocks.map((q) => [r2(q.x), r2(q.z), r2(q.r), q.k ?? 'fels']);
    }
    if (this.mode === 'talerregen') m.d = this.drops.map((d) => [d.id, d.kind, r2(d.x), r2(d.z), r2(d.h)]);
    if (this.mode === 'kartoffel') { m.h = this.holder; m.f = r2(this.fuse / this.fuse0); }
    if (this.mode === 'rasenmaehen') { if (full) m.g = Array.from(this.grid); else { m.gd = this.diff; this.diff = []; } }
    if (this.mode === 'sandbank') { m.b = this.banks.map((b) => [r2(b.x), r2(b.z), r2(b.r)]); m.w = this.ph; m.f = r2(Math.max(0, this.phT / this.phT0)); }
    if (this.mode === 'kanonen') m.s = this.shots.map((s) => [s.id, r2(s.x), r2(s.z), r2(s.r), r2(s.t)]);
    if (this.mode === 'lichtaus') m.l = this.ps.map((p) => [r2(p.dir), r2(p.light)]);
    if (this.mode === 'schubsen') m.r = r2(this.rad);
    return m;
  }

  /** Endpunkte je Spieler; bei Ausscheidungsspielen zählt die Überlebenszeit. */
  scores() {
    const out = {};
    for (const p of this.ps) {
      if (this.def) out[p.id] = this.def.score(this, p);
      else if (this.mode === 'talerregen') out[p.id] = p.score;
      else if (['rasenmaehen', 'autoscooter', 'lichtaus'].includes(this.mode)) out[p.id] = p.score;
      else out[p.id] = p.alive ? 9999 : r2(p.out);
    }
    return out;
  }
}
