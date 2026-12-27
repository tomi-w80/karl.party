// Echtzeit-Minispiele aus dem Party-Update. Jeder Modus beschreibt nur sein eigenes Verhalten:
//   init(a) · step(a, dt) · act(a, p) Knopf · touch(a, p, q) Berührung · think(a, p, h) Computergegner
//   snap(a, m, full) Übertragung · score(a, p) Endstand
// a = Arena (server/arena.js). m.o sind bewegliche Dinge: [Nummer, Art, x, z, Zusatz].
import { HW, HH, R } from './arena.js';

const r2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot, PI = Math.PI;
const living = (a, p) => (p.alive ? 9999 : r2(p.out));
const points = (a, p) => p.score;
const spot = (a, m = 0.8) => ({ x: a.rand.range(-HW + m, HW - m), z: a.rand.range(-HH + m, HH - m) });
/** Freier Platz mit Abstand zu allen anderen Dingen. */
function clear(a, list, gap, m = 0.9) {
  let best, bd = -1;
  for (let i = 0; i < 24; i++) { const s = spot(a, m), d = Math.min(99, ...list.map((q) => hyp(q.x - s.x, q.z - s.z) - (q.r ?? 0))); if (d > bd) { bd = d; best = s; } if (d > gap) break; }
  return best;
}
const line = (a) => a.ps.forEach((p, i) => { const n = a.ps.length; p.x = ((i + 0.5) / n - 0.5) * Math.min(8.6, n * 1.6); p.z = 6.4; });
export const FARBEN = [['Rot', '#ef3340'], ['Blau', '#2b6bf3'], ['Gelb', '#ffc21a'], ['Grün', '#1fa84a'], ['Lila', '#9333ea']];

export const MODES = {
  // ---------- Seilziehen: im Takt drücken ----------
  seilziehen: {
    init(a) {
      a.phys = { acc: 0, fric: 9, max: 0, dash: 0, bump: 0 }; a.free = true; a.rope = 0; a.beats = -1.2; a.period = 1.3;
      const cnt = { rot: 0, blau: 0 };
      for (const p of a.ps) { p.side = p.team === 'rot' ? -1 : 1; p.slot = cnt[p.team]++; p.beat = -9; p.ai.k = 0; }
      a.cnt = cnt; this.place(a);
    },
    place(a) { for (const p of a.ps) { p.x = (p.slot % 2 ? 0.75 : -0.75); p.z = p.side * (2.3 + p.slot * Math.min(1.05, 3.6 / a.cnt[p.team])) + a.rope * 0.45; } },
    act(a, p) {
      const b = a.beats - 0.05 / a.period, k = Math.round(b), off = Math.abs(b - k) * a.period; // 50 ms Funkweg abziehen
      if (k < 0) return true;
      let pull;
      if (p.beat === k || off > 0.3) { pull = -0.25; p.stun = 0.45; a.events.push({ e: 'slip', p: p.id }); }
      else { pull = off < 0.1 ? 1.2 : 1 - (off / 0.3) * 0.7; a.events.push({ e: 'pull', p: p.id, v: r2(pull) }); }
      p.beat = k; a.rope += p.side * pull * 0.62 / a.cnt[p.team];
      return true;
    },
    step(a, dt) {
      a.period = Math.max(0.72, a.period - dt * 0.017); a.beats += dt / a.period; this.place(a);
      if (Math.abs(a.rope) >= 5) { a.done = true; a.rope = Math.sign(a.rope) * 5; }
    },
    think(a, p) {
      const ai = p.ai; ai.t = 0;
      if (ai.at === undefined || a.beats > ai.k + 0.6) { ai.k = Math.max(0, Math.round(a.beats) + (ai.at === undefined ? 0 : 1)); ai.at = ai.k + 0.05 + (a.rand() + a.rand() - 1) * (1.12 - ai.skill) * 0.55; }
      if (a.beats >= ai.at && p.beat !== ai.k && ai.did !== ai.k) { ai.did = ai.k; if (a.rand() < 0.75 + ai.skill * 0.25) p.act = true; }
      return { x: 0, z: 0, w: 0 };
    },
    snap(a, m) { m.f = r2(a.beats); m.pd = r2(a.period); m.rp = r2(a.rope); },
    score: (a, p) => r2(50 + p.side * a.rope * 10),
  },

  // ---------- Farbenspiel ----------
  farben: {
    C: 5, Z: 7,
    init(a) { a.round = 0; this.neu(a); },
    neu(a) {
      a.round++; const n = this.C * this.Z, k = Math.min(5, 3 + Math.floor(a.round / 2));
      a.call = a.rand.int(k); const want = Math.max(2, 9 - a.round), cells = a.rand.shuffle([...Array(n).keys()]);
      a.tiles = Array(n).fill(0); cells.forEach((c, i) => { a.tiles[c] = i < want ? a.call : (a.call + 1 + (i % (k - 1))) % k; });
      a.ph = 'run'; a.phT = a.phT0 = Math.max(1.7, 4.4 - a.round * 0.3);
    },
    cell(p) { return clamp(Math.floor((p.z + HH) / (2 * HH) * this.Z), 0, this.Z - 1) * this.C + clamp(Math.floor((p.x + HW) / (2 * HW) * this.C), 0, this.C - 1); },
    step(a, dt) {
      a.phT -= dt; if (a.phT > 0) return;
      if (a.ph === 'run') {
        a.events.push({ e: 'drop' });
        for (const p of a.alive) if (a.tiles[this.cell(p)] !== a.call) a.kill(p, 'fall');
        a.ph = 'fall'; a.phT = 1.5; a.last = a.alive.length <= 1;
      } else if (a.last || a.t > a.dur - 3) a.done = true; else this.neu(a);
    },
    think(a, p, h) {
      if (a.ph !== 'run' || a.phT > a.phT0 - 0.75 * (1.35 - p.ai.skill)) return { x: 0, z: 0, w: 0 };
      if (a.tiles[this.cell(p)] === a.call) { // zur Mitte der Platte
        const c = this.cell(p), q = this.mid(c); return hyp(q.x - p.x, q.z - p.z) < 0.4 ? { x: 0, z: 0, w: 0 } : h.go(q.x, q.z, 0.6);
      }
      const t = h.near(a.tiles.map((c, i) => (c === a.call ? this.mid(i) : null)).filter(Boolean)); if (t.d > 3 && a.phT < 1.2) p.act = true;
      return h.go(t.q.x, t.q.z);
    },
    mid(i) { return { x: ((i % this.C) + 0.5) * (2 * HW / this.C) - HW, z: (Math.floor(i / this.C) + 0.5) * (2 * HH / this.Z) - HH }; },
    snap(a, m) { m.tl = a.tiles.join(''); m.i = a.call; m.w = a.ph; m.f = r2(Math.max(0, a.phT / a.phT0)); },
    score: living,
  },

  // ---------- Die Schatztruhe: alle Platten gleichzeitig ----------
  truhe: {
    init(a) { a.phys.dash = 0; a.open = 0; a.rocks.push({ x: 0, z: 0, r: 1.15, k: 'truhe' }); this.neu(a); },
    neu(a) {
      const n = a.ps.length, k = n <= 4 ? n : n - 1; a.plates = []; a.hold = 0;
      for (let i = 0; i < k; i++) { const s = clear(a, [{ x: 0, z: 0, r: 1.4 }, ...a.plates], 2.4, 1); a.plates.push({ ...s, id: a.nextId++, on: false, vx: a.open >= 4 ? a.rand.range(-0.7, 0.7) : 0, vz: a.open >= 4 ? a.rand.range(-0.7, 0.7) : 0 }); }
    },
    step(a, dt) {
      const used = new Set();
      for (const q of a.plates) {
        q.x += q.vx * dt; q.z += q.vz * dt; if (Math.abs(q.x) > HW - 1) q.vx = -Math.sign(q.x) * Math.abs(q.vx); if (Math.abs(q.z) > HH - 1) q.vz = -Math.sign(q.z) * Math.abs(q.vz);
        if (hyp(q.x, q.z) < 2.1) { const l = hyp(q.x, q.z) || 1; q.x = q.x / l * 2.1; q.z = q.z / l * 2.1; q.vx = -q.vx; q.vz = -q.vz; }
        const p = a.ps.find((o) => !used.has(o) && hyp(o.x - q.x, o.z - q.z) < 0.85); if (p) used.add(p);
        if (!!p !== q.on) { q.on = !!p; if (p) a.events.push({ e: 'plate', p: p.id }); }
      }
      a.hold = a.plates.every((q) => q.on) ? a.hold + dt : 0;
      if (a.hold > 0.45) { a.open++; a.events.push({ e: 'lock', v: a.open }); if (a.open >= a.goal) a.done = true; else this.neu(a); }
    },
    think(a, p, h) { // jeder nimmt die Platte, für die er am nächsten ist
      const mine = a.plates.map((q) => ({ q, d: hyp(q.x - p.x, q.z - p.z), other: Math.min(99, ...a.ps.filter((o) => o !== p).map((o) => hyp(o.x - q.x, o.z - q.z))) }));
      const own = mine.filter((e) => e.other > 0.85 && (e.d <= e.other + 0.01)).sort((x, y) => x.d - y.d)[0] ?? mine.filter((e) => e.other > 0.85).sort((x, y) => x.d - y.d)[0];
      if (!own) return { x: 0, z: 0, w: 0 };
      return own.d < 0.3 ? { x: 0, z: 0, w: 0 } : h.go(own.q.x, own.q.z, 0.55 + p.ai.skill * 0.4);
    },
    snap(a, m) { m.o = a.plates.map((q) => [q.id, 'platte', r2(q.x), r2(q.z), q.on ? 1 : 0]); m.c = [a.open, a.goal]; },
    score: (a) => a.open,
  },

  // ---------- Das dicke Ei: ins Nest schieben ----------
  transport: {
    init(a) {
      a.phys.dash = 0; const duo = a.play !== 'c' && a.play !== 'f';
      a.lanes = duo ? [{ t: 'rot', x: -2.6, w: 2.3 }, { t: 'blau', x: 2.6, w: 2.3 }] : [{ t: null, x: 0, w: HW }];
      if (duo) a.walls.push({ x: 0, z: 0, w: 0.3, h: HH });
      for (const l of a.lanes) {
        l.n = 0; l.r = duo ? 0.8 : 1; l.rocks = [];
        const zs = duo ? [1.9, -0.7, -3.4] : [2, -0.7, -3.5];
        zs.forEach((z, i) => { const k = (i % 2 ? 1 : -1) * (a.lanes[0] === l ? 1 : -1); const q = duo ? { x: l.x + k * 1.35, z, r: 0.62 } : { x: k * 2, z, r: 1 }; l.rocks.push(q); a.rocks.push(q); });
        this.neu(a, l);
      }
      const cnt = {}; for (const p of a.ps) { const l = this.lane(a, p), i = cnt[l.x] = (cnt[l.x] ?? -1) + 1; p.x = l.x + ((i % 3) - 1) * 1.2; p.z = 6.7 - Math.floor(i / 3) * 1.1; }
    },
    lane: (a, p) => a.lanes.find((l) => !l.t || l.t === p.team),
    neu(a, l) { l.egg = { id: a.nextId++, x: l.x, z: 4.2, vx: 0, vz: 0 }; },
    step(a, dt) {
      for (const p of a.ps) { const l = this.lane(a, p); p.x = clamp(p.x, l.x - l.w + R, l.x + l.w - R); }
      for (const l of a.lanes) {
        const e = l.egg;
        for (const p of a.ps) {
          if (this.lane(a, p) !== l) continue;
          let dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz) || 0.01; const min = l.r + R; if (d >= min) continue;
          dx /= d; dz /= d; const o = min - d; p.x -= dx * o * 0.7; p.z -= dz * o * 0.7; e.x += dx * o * 0.3; e.z += dz * o * 0.3;
          const push = Math.max(0, p.vx * dx + p.vz * dz); e.vx += dx * push * 6.5 * dt; e.vz += dz * push * 6.5 * dt;
        }
        const f = Math.exp(-2.4 * dt); e.vx *= f; e.vz *= f; const v = hyp(e.vx, e.vz); if (v > 3.6) { e.vx *= 3.6 / v; e.vz *= 3.6 / v; }
        const x0 = l.x - l.w, x1 = l.x + l.w; // am Rand geht es leicht bergauf, damit das Ei nicht in der Ecke klemmt
        if (e.x < x0 + l.r + 0.9) e.vx += 5 * dt; if (e.x > x1 - l.r - 0.9) e.vx -= 5 * dt; if (e.z > HH - l.r - 0.9) e.vz -= 5 * dt;
        e.x += e.vx * dt; e.z += e.vz * dt; e.x = clamp(e.x, x0 + l.r, x1 - l.r); e.z = clamp(e.z, -HH + l.r, HH - l.r);
        for (const q of l.rocks) { const dx = e.x - q.x, dz = e.z - q.z, d = hyp(dx, dz) || 0.01, min = q.r + l.r; if (d < min) { e.x = q.x + dx / d * min; e.z = q.z + dz / d * min; const vn = (e.vx * dx + e.vz * dz) / d; if (vn < 0) { e.vx -= dx / d * vn * 1.3; e.vz -= dz / d * vn * 1.3; } } }
        if (hyp(e.x - l.x, e.z + 6.4) < 1.15) { l.n++; a.events.push({ e: 'nest', t: l.t, v: l.n }); if (l.n >= a.goal) { a.done = true; l.egg = { ...e, x: l.x, z: -6.4 }; } else this.neu(a, l); }
      }
    },
    think(a, p, h) {
      const l = this.lane(a, p), e = l.egg; let gx = l.x, gz = -6.4;
      for (const q of l.rocks) if (e.z > q.z - 0.4 && e.z < q.z + 2.9) { gx = q.x + (q.x > l.x ? -1 : 1) * (q.r + l.r + 0.35); gz = q.z - 0.3; break; }
      if (e.z < -4.4) { gx = l.x; gz = -6.4; }
      const L = hyp(gx - e.x, gz - e.z) || 1, dx = (gx - e.x) / L, dz = (gz - e.z) / L, i = a.ps.filter((q) => this.lane(a, q) === l).indexOf(p), side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
      const bx = e.x - dx * (l.r + R * 0.9) - dz * side, bz = e.z - dz * (l.r + R * 0.9) + dx * side, rel = (p.x - e.x) * dx + (p.z - e.z) * dz;
      if (rel > -0.35) { const s = Math.sign((p.x - e.x) * -dz + (p.z - e.z) * dx) || 1; return h.go(e.x - dz * s * (l.r + 1) - dx * 1.2, e.z + dx * s * (l.r + 1) - dz * 1.2); }
      return hyp(bx - p.x, bz - p.z) > 0.55 ? h.go(bx, bz) : h.go(e.x + dx, e.z + dz, 0.5 + p.ai.skill * 0.45);
    },
    snap(a, m, full) { m.o = a.lanes.map((l) => [l.egg.id, 'ei', r2(l.egg.x), r2(l.egg.z), l.r]); if (full) m.nest = a.lanes.map((l) => [l.x, -6.4, l.t]); if (a.play === 'c') m.c = [a.lanes[0].n, a.goal]; else m.tn = Object.fromEntries(a.lanes.map((l) => [l.t, l.n])); },
    score(a, p) { const l = this.lane(a, p); return l.n >= a.goal ? a.goal : r2(l.n + clamp((4.2 - l.egg.z) / 10.6, 0, 0.9)); },
  },

  // ---------- Einer hält die Tür ----------
  parcours: {
    init(a) {
      a.phys.dash = 0; a.free = true; a.gates = [];
      for (const z of [3.7, -0.1, -3.9]) {
        const x = a.rand.range(-3.4, 3.4), g = { z, x, w: 0.95, open: 0, plates: [1.65, -1.75].map((d) => ({ x: clamp(-x + a.rand.range(-1.6, 1.6), -4, 4), z: z + d, on: false })) };
        if (Math.abs(g.plates[0].x - x) < 2.2) g.plates[0].x = x > 0 ? x - 2.6 : x + 2.6; if (Math.abs(g.plates[1].x - x) < 2.2) g.plates[1].x = x > 0 ? x - 2.6 : x + 2.6;
        const l = (x - g.w + HW) / 2, r = (HW - x - g.w) / 2; a.walls.push({ x: -HW + l, z, w: l, h: 0.24 }, { x: HW - r, z, w: r, h: 0.24 }); g.wall = { x, z, w: g.w, h: 0.2, tor: true }; a.walls.push(g.wall); a.gates.push(g);
      }
      line(a);
    },
    step(a, dt) {
      for (const g of a.gates) {
        for (const q of g.plates) { const p = a.ps.find((o) => hyp(o.x - q.x, o.z - q.z) < 0.85); if (!!p !== q.on) { q.on = !!p; if (p) a.events.push({ e: 'plate', p: p.id }); } }
        g.open = g.plates.some((q) => q.on) ? 0.35 : Math.max(0, g.open - dt);
        g.wall.off = g.open > 0 || a.ps.some((p) => Math.abs(p.x - g.x) < g.w && Math.abs(p.z - g.z) < 0.6); // niemand wird eingeklemmt
      }
      for (const p of a.ps) if (!p.home && p.z < -6.1) { p.home = true; a.events.push({ e: 'home', p: p.id }); }
      if (a.ps.every((p) => p.home)) a.done = true;
    },
    think(a, p, h) {
      const g = a.gates.find((q) => a.ps.some((o) => o.z > q.z - 0.3));
      const stay = { x: 0, z: 0, w: 0 }, to = (q) => (hyp(q.x - p.x, q.z - p.z) < 0.3 ? stay : h.go(q.x, q.z, 0.6 + p.ai.skill * 0.35));
      if (!g) return p.z < -6.4 ? stay : h.go(p.x, -7);
      const unten = a.ps.filter((o) => o.z > g.z - 0.3), oben = a.ps.filter((o) => o.z <= g.z - 0.3), nah = (l, q) => l.reduce((b, o) => (!b || hyp(o.x - q.x, o.z - q.z) < hyp(b.x - q.x, b.z - q.z) ? o : b), null);
      if (oben.includes(p)) { if (nah(oben, g.plates[1]) === p) return to(g.plates[1]); const n = a.gates[a.gates.indexOf(g) + 1]; return n ? to({ x: n.plates[0].x + 1.2, z: n.plates[0].z + 0.3 }) : h.go(p.x, -7); }
      if (!oben.length && nah(unten, g.plates[0]) === p && unten.length > 1) return to(g.plates[0]);
      if (Math.abs(p.x - g.x) > 0.45 && p.z > g.z + 0.4) return to({ x: g.x, z: g.z + 1.15 });
      return g.wall.off || p.z < g.z + 0.6 ? h.go(g.x, g.z - 1.5) : to({ x: g.x, z: g.z + 1.1 });
    },
    snap(a, m) { m.o = a.gates.flatMap((g, i) => [...g.plates.map((q, k) => [i * 3 + k + 1, 'platte', r2(q.x), r2(q.z), q.on ? 1 : 0]), [i * 3 + 3, 'gatter', r2(g.x), g.z, g.wall.off ? 1 : 0]]); m.c = [a.ps.filter((p) => p.home).length, a.ps.length]; },
    score: (a) => r2(a.ps.filter((p) => p.home).length / a.ps.length),
  },

  // ---------- Der Lotse: einer sieht die Fallen, die anderen laufen ----------
  lotse: {
    C: 3, Z: 8, W: 1.45, H: 1.6,
    init(a) {
      a.phys.dash = 0; a.free = true; a.lanes = ['rot', 'blau'].map((t, i) => ({ t, x: i ? 2.6 : -2.6, ways: 0, lead: -1, ps: a.ps.filter((p) => p.team === t) })).filter((l) => l.ps.length);
      a.walls.push({ x: 0, z: 0, w: 0.3, h: HH }); for (const l of a.lanes) this.neu(a, l);
    },
    neu(a, l) {
      l.lead = (l.lead + 1) % l.ps.length; const safe = new Set(); let c = a.rand.int(3);
      for (let r = 0; r < this.Z; r++) { safe.add(r * 3 + c); let n = a.rand.int(3); if (r && n === c) n = a.rand.int(3); while (r < this.Z - 1 && c !== n) { c += Math.sign(n - c); safe.add(r * 3 + c); } }
      l.safe = safe; l.seen = new Set(); l.best = 0;
      l.ps.forEach((p, i) => { p.fly = i === l.lead && l.ps.length > 1; p.home = false; this.start(l, p, i); });
    },
    start(l, p, i = l.ps.indexOf(p)) { p.x = l.x + ((i % 3) - 1) * 1.25; p.z = 7; p.vx = p.vz = 0; },
    cell(l, p) { const c = Math.floor((p.x - l.x) / this.W + 1.5), r = Math.floor((6.4 - p.z) / this.H); return c < 0 || c > 2 || r < 0 || r >= this.Z ? -1 : r * 3 + c; },
    mid(l, i) { return { x: l.x + ((i % 3) - 1) * this.W, z: 6.4 - (Math.floor(i / 3) + 0.5) * this.H }; },
    step(a) {
      for (const l of a.lanes) {
        for (const p of l.ps) {
          p.x = clamp(p.x, l.x - 2.15 + (p.fly ? 0 : 0.05), l.x + 2.15); if (p.fly) continue;
          if (p.z < -6.5) { if (!p.home) { p.home = true; a.events.push({ e: 'home', p: p.id }); } p.z = Math.min(p.z, -6.75); continue; }
          const c = this.cell(l, p); l.best = Math.max(l.best, clamp((6.4 - p.z) / 12.8, 0, 1));
          if (c >= 0 && !l.safe.has(c)) { const m = this.mid(l, c); if (Math.abs(p.x - m.x) < this.W / 2 - 0.16 && Math.abs(p.z - m.z) < this.H / 2 - 0.16) { l.seen.add(c); a.events.push({ e: 'trap', p: p.id, x: r2(m.x), z: r2(m.z) }); this.start(l, p); p.stun = 0.8; } }
        }
        if (l.ps.every((p) => p.fly || p.home)) { l.ways++; a.events.push({ e: 'way', t: l.t, v: l.ways }); this.neu(a, l); }
      }
    },
    route(l) { // sichere Felder in Laufrichtung
      const out = []; let c = [0, 1, 2].find((k) => l.safe.has(k) && [k - 1, k + 1].filter((q) => q >= 0 && q < 3 && l.safe.has(q)).length < 2) ?? 1;
      for (let r = 0; r < this.Z; r++) { const row = [0, 1, 2].filter((k) => l.safe.has(r * 3 + k)); const up = r < this.Z - 1 ? row.find((k) => l.safe.has((r + 1) * 3 + k)) ?? row[0] : row[0]; if (!row.includes(c)) c = row[0]; out.push(r * 3 + c); while (c !== up) { c += Math.sign(up - c); out.push(r * 3 + c); } }
      return out;
    },
    think(a, p, h) {
      const l = a.lanes.find((q) => q.ps.includes(p)), stay = { x: 0, z: 0, w: 0 };
      if (p.fly) { // fliegt dem hintersten Läufer ein Feld voraus
        const w = l.ps.filter((q) => !q.fly && !q.home).sort((x, y) => y.z - x.z)[0]; if (!w) return stay;
        const rt = this.route(l), i = rt.indexOf(this.cell(l, w)), n = rt[i + 1] ?? null, m = n === null ? { x: w.x, z: -7 } : this.mid(l, n);
        return hyp(m.x - p.x, m.z - p.z) < 0.25 ? stay : h.go(m.x, m.z, 0.5 + p.ai.skill * 0.5);
      }
      if (p.home) return stay;
      const g = l.ps.find((q) => q.fly) ?? null; if (!g) { const rt = this.route(l), n = rt[rt.indexOf(this.cell(l, p)) + 1]; const m = n === undefined ? { x: p.x, z: -7 } : this.mid(l, n); return h.go(m.x, m.z, 0.5); }
      if (g.z < -6.4) { const c = this.cell(l, p); return c >= (this.Z - 1) * 3 ? h.go(p.x, -7.2) : stay; }
      const gc = this.cell(l, g), c = this.cell(l, p); if (gc < 0) return stay;
      const m = this.mid(l, gc), here = c < 0 ? { x: p.x, z: 6.8 } : this.mid(l, c), dx = Math.abs(m.x - here.x) > 0.5, dz = here.z - m.z > 0.8;
      if (c === gc) return hyp(m.x - p.x, m.z - p.z) < 0.35 ? stay : h.go(m.x, m.z, 0.4);
      if (c < 0) return Math.abs(p.x - m.x) > 0.3 ? h.go(m.x, 6.95, 0.7) : dz && here.z - m.z < 2 ? h.go(m.x, m.z, 0.6) : stay;
      if (dx && dz) return stay; // schräg: lieber warten, bis der Lotse genau zeigt
      if (hyp(m.x - here.x, m.z - here.z) > 1.9) return stay;
      if (dz && Math.abs(p.x - here.x) > 0.25) return h.go(here.x, p.z, 0.5); if (dx && Math.abs(p.z - here.z) > 0.3) return h.go(p.x, here.z, 0.5);
      return h.go(m.x, m.z, 0.45 + p.ai.skill * 0.3);
    },
    snap(a, m) { m.ln = a.lanes.map((l) => [l.t, l.x, Array.from({ length: 24 }, (_, i) => (l.seen.has(i) ? 2 : l.safe.has(i) ? 0 : 1)).join(''), l.ps[l.lead].id, l.ways]); m.tn = Object.fromEntries(a.lanes.map((l) => [l.t, l.ways])); },
    score(a, p) { const l = a.lanes.find((q) => q.ps.includes(p)); return r2(l.ways + l.best * 0.95); },
  },

  // ---------- Schloss verteidigen ----------
  verteidigen: {
    init(a) { a.phys.cool = 0.9; a.phys.dash = 9.5; a.mobs = []; a.hp = 10; a.spawn = 0.8; a.ps.forEach((p, i) => { p.x = ((i + 0.5) / a.ps.length - 0.5) * 7.5; p.z = 3.6 + (i % 2) * 1.2; }); },
    step(a, dt) {
      a.spawn -= dt;
      if (a.spawn <= 0 && a.t < a.dur - 5) { a.spawn = Math.max(0.55, 1.75 - a.t * 0.026) / Math.max(0.75, a.ps.length / 2.6); const big = a.t > 14 && a.rand() < 0.2; a.mobs.push({ id: a.nextId++, x: a.rand.range(-HW + 0.8, HW - 0.8), z: -HH - 0.6, r: big ? 0.8 : 0.5, hp: big ? 3 : 1, big, v: (big ? 1.1 : a.rand.range(1.5, 2.3)) + a.t * 0.016, kx: 0, kz: 0 }); }
      for (const m of a.mobs) {
        const f = Math.exp(-3.4 * dt); m.kx *= f; m.kz *= f; m.x = clamp(m.x + m.kx * dt, -HW + m.r, HW - m.r); m.z += m.kz * dt + (hyp(m.kx, m.kz) > 1.5 ? 0 : m.v * dt);
        for (const p of a.ps) {
          const dx = m.x - p.x, dz = m.z - p.z, d = hyp(dx, dz) || 0.01, min = m.r + R; if (d >= min) continue;
          if (p.dash > 0 && !(m.last === p.id && a.t - m.at < 0.4)) {
            m.hp--; m.last = p.id; m.at = a.t; const l = hyp(p.vx, p.vz) || 1; m.kx = p.vx / l * 9; m.kz = Math.min(-2, p.vz / l * 9); a.events.push({ e: 'clang', p: p.id, x: r2(m.x), z: r2(m.z) }); p.vx *= 0.4; p.vz *= 0.4;
            if (m.hp <= 0) { m.gone = true; p.score++; a.events.push({ e: 'bust', x: r2(m.x), z: r2(m.z), v: m.big ? 1 : 0 }); }
          }
          const o = (min - d) * 0.8; p.x -= dx / d * o; p.z -= dz / d * o;
        }
        if (!m.gone && m.z > HH - 0.5) { m.gone = true; const n = m.big ? 2 : 1; a.hp = Math.max(0, a.hp - n); a.events.push({ e: 'gate', x: r2(m.x), v: n }); }
      }
      a.mobs = a.mobs.filter((m) => !m.gone);
      if (a.hp <= 0 || (a.t > a.dur - 5 && !a.mobs.length)) a.done = true;
    },
    think(a, p, h) {
      const o = a.mobs.map((m) => ({ m, c: -m.z * 1.3 + hyp(m.x - p.x, m.z - p.z) + (a.ps.some((q) => q !== p && hyp(m.x - q.x, m.z - q.z) < hyp(m.x - p.x, m.z - p.z)) ? 3 : 0) })).sort((x, y) => x.c - y.c)[0];
      if (!o) return h.go(p.x * 0.8, 3.5, 0.4);
      const tz = p.z < o.m.z ? o.m.z + 1.6 : o.m.z, tx = p.z < o.m.z ? o.m.x + Math.sign(p.x - o.m.x || 1) * 1.3 : o.m.x;
      if (p.z >= o.m.z - 0.2 && hyp(o.m.x - p.x, o.m.z - p.z) < 2.1 && a.rand() < 0.35 + p.ai.skill * 0.55) p.act = true;
      return h.go(tx, tz);
    },
    snap(a, m) { m.o = a.mobs.map((q) => [q.id, q.big ? 'ritter2' : 'ritter', r2(q.x), r2(q.z), q.hp]); m.c = [a.hp, 10]; },
    score: (a) => a.hp,
  },

  // ---------- Karotten-Ernte ----------
  karotten: {
    init(a) { a.phys.dash = 0; a.phys.cool = 0; a.veg = []; for (let i = 0; i < 6 + a.ps.length; i++) this.neu(a); },
    neu(a) { const g = a.rand() < 0.16; a.veg.push({ ...clear(a, [...a.veg, ...a.ps], 1.5), id: a.nextId++, hp: g ? 7 : 3, max: g ? 7 : 3, gold: g }); },
    act(a, p) {
      if (a.t - (p.last ?? -1) < 0.1) return true; p.last = a.t;
      const v = a.veg.find((q) => hyp(q.x - p.x, q.z - p.z) < 1.05); if (!v) return true;
      v.hp--; p.busy = 0.22; a.events.push({ e: 'tug', p: p.id, o: v.id });
      if (v.hp <= 0) { v.gone = true; p.score += v.gold ? 3 : 1; a.events.push({ e: 'got', p: p.id, v: v.gold ? 3 : 1, x: r2(v.x), z: r2(v.z) }); }
      return true;
    },
    step(a, dt) { for (const p of a.ps) { p.busy = Math.max(0, (p.busy ?? 0) - dt); p.boost = p.busy > 0 ? 0.25 : 1; } if (a.veg.some((v) => v.gone)) { a.veg = a.veg.filter((v) => !v.gone); while (a.veg.length < 6 + a.ps.length) this.neu(a); } },
    think(a, p, h) {
      const t = h.near(a.veg.map((v) => ({ ...v, x: v.x, z: v.z }))); if (!t.q) return { x: 0, z: 0, w: 0 };
      if (t.d < 0.85) { p.ai.t = 0.1; if (a.rand() < 0.3 + p.ai.skill * 0.45) p.act = true; return { x: 0, z: 0, w: 0 }; } return h.go(t.q.x, t.q.z);
    },
    snap(a, m) { m.o = a.veg.map((v) => [v.id, v.gold ? 'goldkarotte' : 'karotte', r2(v.x), r2(v.z), r2(1 - v.hp / v.max)]); },
    score: points,
  },

  // ---------- Rasenmäher-Rennen ----------
  maeherrennen: {
    ex: 1.9, ez: 4.5,
    init(a) {
      a.phys = { acc: 21, fric: 3.6, max: 5.2, dash: 8.6, bump: 3, cool: 3 };
      a.pads = [[3.5, -3.6, 1], [-3.5, 3, 1], [0.4, 6.1, 1], [-3.4, -2.2, 0], [3.4, 2, 0], [-0.4, -6, 0]].map(([x, z, k]) => ({ x: x + a.rand.range(-0.5, 0.5), z: z + a.rand.range(-0.6, 0.6), k }));
      a.ps.forEach((p, i) => { const inn = (i + Math.floor(i / 2)) % 2; p.x = inn ? -2.7 : -4; p.z = (inn ? 0.9 : -0.5) + Math.floor(i / 2) * 1.25; p.a = this.ang(p); p.prog = 0; });
    },
    ang: (p) => Math.atan2(p.z / 6, p.x / 3.4),
    step(a, dt) {
      for (const p of a.ps) {
        const k = hyp(p.x / this.ex, p.z / this.ez); if (k < 1) { p.x /= k || 1; p.z /= k || 1; }
        const n = this.ang(p); let d = n - p.a; d = Math.atan2(Math.sin(d), Math.cos(d)); p.a = n; p.prog += d; p.score = r2(Math.max(0, p.prog / (2 * PI)));
        const q = a.pads.find((o) => hyp(o.x - p.x, o.z - p.z) < 0.95), want = q ? (q.k ? 1.55 : 0.5) : 1;
        if (q?.k && !p.on) a.events.push({ e: 'zoom', p: p.id }); p.on = !!q; p.boost = want < 1 ? want : Math.max(want, (p.boost ?? 1) - dt * 0.5);
      }
    },
    think(a, p, h) {
      const n = p.a + 0.55, far = 1 + (p.ai.skill - 0.6) * 0.1, t = { x: Math.cos(n) * 3.45 * far, z: Math.sin(n) * 6 * far }; if (a.rand() < 0.05 * p.ai.skill) p.act = true;
      const mud = a.pads.find((o) => !o.k && hyp(o.x - p.x, o.z - p.z) < 2.4); if (mud && a.rand() < p.ai.skill) t.x += Math.sign(p.x - mud.x || 1) * 0.9; return h.go(t.x, t.z, 0.62 + p.ai.skill * 0.33);
    },
    snap(a, m, full) { if (full) m.pads = a.pads.map((q) => [r2(q.x), r2(q.z), q.k]); },
    score: points,
  },

  // ---------- Kaninchen fangen ----------
  kaninchen: {
    init(a) { a.phys.cool = 1.6; a.hop = []; for (let i = 0; i < 3 + Math.ceil(a.ps.length * 0.7); i++) this.neu(a); },
    neu(a) { const g = !a.hop.some((q) => q.gold) && a.rand() < 0.35; a.hop.push({ ...clear(a, a.ps, 3), id: a.nextId++, gold: g, vx: 0, vz: 0, puff: 1.5, t: 0, dx: 0, dz: 0 }); },
    step(a, dt) {
      for (const q of a.hop) {
        const p = a.ps.reduce((b, o) => (hyp(o.x - q.x, o.z - q.z) < hyp(b.x - q.x, b.z - q.z) ? o : b)), d = hyp(p.x - q.x, p.z - q.z);
        q.t -= dt; let v = 0;
        if (d < 2.7) {
          let fx = 0, fz = 0; for (const o of a.ps) { const e = hyp(o.x - q.x, o.z - q.z) || 0.1; if (e < 4) { fx += (q.x - o.x) / e / e; fz += (q.z - o.z) / e / e; } }
          for (const s of [-1, 1]) { fx -= s * 0.55 / Math.max(0.35, HW - s * q.x) ** 1.4; fz -= s * 0.55 / Math.max(0.35, HH - s * q.z) ** 1.4; }
          const l = hyp(fx, fz) || 1; q.dx = fx / l; q.dz = fz / l; q.puff = Math.max(0, q.puff - dt); v = (q.gold ? 5.4 : 4.7) * (q.puff > 0 ? 1 : 0.55);
        } else { q.puff = Math.min(1.6, q.puff + dt * 0.7); if (q.t <= 0) { q.t = a.rand.range(0.6, 1.8); const w = a.rand() * 2 * PI; q.go = a.rand() < 0.6; q.dx = Math.cos(w); q.dz = Math.sin(w); } v = q.go ? 1.4 : 0; }
        const k = Math.min(1, dt * 9); q.vx += (q.dx * v - q.vx) * k; q.vz += (q.dz * v - q.vz) * k; q.x = clamp(q.x + q.vx * dt, -HW + 0.4, HW - 0.4); q.z = clamp(q.z + q.vz * dt, -HH + 0.4, HH - 0.4);
        const c = a.ps.find((o) => o.stun <= 0 && hyp(o.x - q.x, o.z - q.z) < R + 0.42); if (c) { q.gone = true; const n = q.gold ? 3 : 1; c.score += n; a.events.push({ e: 'got', p: c.id, v: n, x: r2(q.x), z: r2(q.z) }); }
      }
      const n = a.hop.length; a.hop = a.hop.filter((q) => !q.gone); for (let i = a.hop.length; i < n; i++) this.neu(a);
    },
    think(a, p, h) { const o = h.near(a.hop); if (!o.q) return { x: 0, z: 0, w: 0 }; if (o.d < 2.3 && a.rand() < 0.12 + p.ai.skill * 0.25) p.act = true; return h.go(o.q.x + o.q.vx * 0.25 * p.ai.skill, o.q.z + o.q.vz * 0.25 * p.ai.skill, 0.65 + p.ai.skill * 0.32); },
    snap(a, m) { m.o = a.hop.map((q) => [q.id, q.gold ? 'goldhase' : 'hase', r2(q.x), r2(q.z), r2(Math.atan2(q.vx, q.vz))]); },
    score: points,
  },

  // ---------- Obst sammeln ----------
  obst: {
    init(a) { a.phys.cool = 2; a.fruit = []; const n = a.ps.length; a.ps.forEach((p, i) => { const w = (i / n) * 2 * PI + PI / 2 + (n === 2 ? 0 : 0.0001); p.bx = clamp(Math.cos(w) * 6, -4.1, 4.1); p.bz = clamp(Math.sin(w) * 8, -6.7, 6.7); p.x = p.bx * 0.7; p.z = p.bz * 0.75; p.load = []; }); for (let i = 0; i < 7 + n; i++) this.neu(a); },
    neu(a, at = null) { a.fruit.push({ ...(at ?? clear(a, [...a.fruit, ...a.ps.map((p) => ({ x: p.bx, z: p.bz, r: 0.8 }))], 1.4, 1.2)), id: a.nextId++, k: a.rand.int(4), wait: at ? 0.5 : 0 }); },
    ram(a, p, q) { for (const [x, y] of [[p, q], [q, p]]) if (x.dash > 0 && a.foe(x, y) && y.load.length) { for (const k of y.load) { this.neu(a, { x: clamp(y.x + a.rand.range(-1.3, 1.3), -4.4, 4.4), z: clamp(y.z + a.rand.range(-1.3, 1.3), -7, 7) }); a.fruit.at(-1).k = k; } y.load = []; y.stun = 0.5; a.events.push({ e: 'spill', p: y.id }); } },
    step(a, dt) {
      for (const p of a.ps) {
        for (const f of a.fruit) if (!f.gone && f.wait <= 0 && p.load.length < 3 && p.stun <= 0 && hyp(f.x - p.x, f.z - p.z) < R + 0.42) { f.gone = true; p.load.push(f.k); a.events.push({ e: 'pick', p: p.id }); }
        if (p.load.length && hyp(p.bx - p.x, p.bz - p.z) < 1.15) { p.score += p.load.length; a.events.push({ e: 'got', p: p.id, v: p.load.length, x: r2(p.bx), z: r2(p.bz) }); p.load = []; }
        p.boost = 1 - p.load.length * 0.14;
      }
      for (const f of a.fruit) f.wait = Math.max(0, f.wait - dt); a.fruit = a.fruit.filter((f) => !f.gone);
      a.spawn = (a.spawn ?? 0.5) - dt; if (a.spawn <= 0) { a.spawn = 1.1 / a.ps.length ** 0.6; if (a.fruit.length < 7 + a.ps.length) this.neu(a); }
    },
    think(a, p, h) {
      const f = h.near(a.fruit.filter((q) => q.wait <= 0)), home = hyp(p.bx - p.x, p.bz - p.z), full = p.load.length >= (p.ai.skill > 0.6 ? 3 : 2) || (p.load.length && (home < f.d || a.t > a.dur - 5)), v = h.near(a.ps.filter((q) => a.foe(p, q) && q.load.length > 1));
      if (v.d < 2 && p.cool <= 0 && a.rand() < p.ai.skill * 0.3) { p.act = true; return h.go(v.q.x, v.q.z); }
      return full ? h.go(p.bx, p.bz) : f.q ? h.go(f.q.x, f.q.z, 0.6 + p.ai.skill * 0.38) : { x: 0, z: 0, w: 0 };
    },
    snap(a, m, full) { m.o = a.fruit.map((f) => [f.id, `obst${f.k}`, r2(f.x), r2(f.z), 0]); m.ld = a.ps.map((p) => p.load.join('')); if (full) m.bk = a.ps.map((p) => [r2(p.bx), r2(p.bz)]); },
    score: points,
  },

  // ---------- Gartenschlauch-Duell ----------
  schlauch: {
    L: 4.8,
    init(a) { a.phys = { acc: 30, fric: 7, max: 4.2, dash: 0, bump: 2, cool: 1.3 }; for (const [x, z] of [[-2, -3], [2, -0.6], [-1.6, 2.6], [2.4, 4.4], [2.6, -5]]) a.rocks.push({ x, z, r: 0.7, k: 'hecke' }); for (const p of a.ps) { p.dir = Math.atan2(-p.x, -p.z); p.jet = 0; p.safe = 1.2; } },
    act(a, p) { if (p.cool > 0) return true; p.jet = 0.4; p.cool = a.phys.cool; a.events.push({ e: 'jet', p: p.id }); return true; },
    reach(a, p) { let l = this.L; const sx = Math.sin(p.dir), sz = Math.cos(p.dir); for (const q of a.rocks) { const dx = q.x - p.x, dz = q.z - p.z, t = dx * sx + dz * sz, s = Math.abs(dx * sz - dz * sx); if (t > 0 && s < q.r) l = Math.min(l, t - Math.sqrt(q.r ** 2 - s ** 2)); } return Math.max(0.4, l); },
    aim(a, p, q, l = this.reach(a, p)) { const sx = Math.sin(p.dir), sz = Math.cos(p.dir), dx = q.x - p.x, dz = q.z - p.z, t = dx * sx + dz * sz; return t > 0 && t < l + 0.3 && Math.abs(dx * sz - dz * sx) < R + 0.12; },
    step(a, dt) {
      for (const p of a.ps) {
        p.safe = Math.max(0, p.safe - dt); p.jet = Math.max(0, p.jet - dt);
        if (hyp(p.ix, p.iz) > 0.2) { const o = Math.atan2(p.ix, p.iz) - p.dir; p.dir += clamp(Math.atan2(Math.sin(o), Math.cos(o)), -10 * dt, 10 * dt); } p.boost = p.jet > 0 ? 0.35 : 1;
      }
      for (const p of a.ps) if (p.jet > 0) { p.reach = this.reach(a, p); for (const q of a.ps) if (q !== p && q.safe <= 0 && a.foe(p, q) && this.aim(a, p, q, p.reach)) { p.score++; q.safe = 1.5; q.stun = 0.35; q.vx += Math.sin(p.dir) * 8; q.vz += Math.cos(p.dir) * 8; q.push = 5; a.events.push({ e: 'wet', p: p.id, q: q.id }); } }
    },
    think(a, p, h) {
      const o = h.near(a.ps.filter((q) => a.foe(p, q) && q.safe < 0.4)); if (!o.q) return h.go(-p.x, -p.z, 0.5);
      if (p.cool <= 0 && this.aim(a, p, o.q) && a.rand() < 0.12 + p.ai.skill * 0.45) p.act = true; const s = o.d > 3.2 ? 0 : (Math.floor(a.t * 0.7 + p.x) % 2 ? 1 : -1) * 0.5; return h.go(o.q.x + (o.q.z - p.z) * s * 0.4, o.q.z - (o.q.x - p.x) * s * 0.4, o.d < 1.8 ? 0.4 : 0.85);
    },
    snap(a, m) { m.l = a.ps.map((p) => [r2(p.dir), r2(p.jet), r2(p.reach ?? this.L)]); },
    score: points,
  },

  // ---------- Meteoriten ausweichen ----------
  meteoriten: {
    init(a) { a.phys.cool = 2; a.met = []; a.spawn = 0.6; },
    step(a, dt) {
      a.spawn -= dt;
      if (a.spawn <= 0) {
        a.spawn = Math.max(0.17, 0.95 - a.t * 0.024); const w = a.rand() * 2 * PI, x = Math.cos(w) * 9, z = Math.sin(w) * 11, l = a.alive, t = a.rand() < 0.45 && l.length ? a.rand.pick(l) : spot(a), v = a.rand.range(2.8, 4.2) + a.t * 0.05, d = hyp(t.x - x, t.z - z), big = a.t > 10 && a.rand() < 0.22;
        a.met.push({ id: a.nextId++, x, z, vx: (t.x - x) / d * v, vz: (t.z - z) / d * v, r: big ? 1.15 : a.rand.range(0.45, 0.75) });
      }
      for (const q of a.met) { q.x += q.vx * dt; q.z += q.vz * dt; if (Math.abs(q.x) > 13 || Math.abs(q.z) > 15) q.gone = true; for (const p of a.alive) if (hyp(q.x - p.x, q.z - p.z) < q.r + R * 0.72) { a.kill(p, 'boom'); a.events.push({ e: 'boom', x: r2(p.x), z: r2(p.z), r: 1.1 }); } }
      a.met = a.met.filter((q) => !q.gone); if (a.alive.length <= 1) a.done = true;
    },
    think(a, p, h) {
      let best = -1e9, out = { x: 0, z: 0, w: 0 }; if (a.rand() > 0.55 + p.ai.skill * 0.43) return out;
      for (let k = 0; k < 9; k++) {
        const w = k / 8 * 2 * PI, x = k === 8 ? p.x : clamp(p.x + Math.cos(w) * 1.6, -HW + R, HW - R), z = k === 8 ? p.z : clamp(p.z + Math.sin(w) * 1.6, -HH + R, HH - R); let s = -hyp(x, z) * 0.08;
        for (const q of a.met) for (const t of [0.15, 0.35, 0.6]) { const d = hyp(q.x + q.vx * t - (p.x + (x - p.x) * Math.min(1, t * 2.6)), q.z + q.vz * t - (p.z + (z - p.z) * Math.min(1, t * 2.6))) - q.r - R; if (d < 0.9) s -= (0.9 - d) * 5; }
        if (s > best) { best = s; out = k === 8 ? { x: 0, z: 0, w: 0 } : h.go(x, z); }
      }
      return out;
    },
    snap(a, m) { m.o = a.met.map((q) => [q.id, 'meteor', r2(q.x), r2(q.z), r2(q.r)]); },
    score: living,
  },

  // ---------- Weltraum-Schatzsuche ----------
  schatzsuche: {
    init(a) { a.phys.dash = 0; a.phys.cool = 0.9; a.gems = []; a.holes = []; for (let i = 0; i < 3 + Math.ceil(a.ps.length / 2); i++) this.neu(a); for (const p of a.ps) p.dig = 0; },
    neu(a) { a.gems.push(clear(a, [...a.gems, ...a.ps], 2.6)); },
    signal: (a, p) => Math.max(0, ...a.gems.map((g) => 1 - Math.max(0, hyp(g.x - p.x, g.z - p.z) - 0.25) / 4)),
    act(a, p) {
      if (p.cool > 0) return true; p.cool = a.phys.cool; p.stun = 0.45; p.vx = p.vz = 0; const g = a.gems.find((q) => hyp(q.x - p.x, q.z - p.z) < 1);
      a.holes.push([a.nextId++, r2(p.x), r2(p.z)]); if (a.holes.length > 24) a.holes.shift();
      if (g) { a.gems.splice(a.gems.indexOf(g), 1); p.score++; a.events.push({ e: 'gem', p: p.id, x: r2(p.x), z: r2(p.z) }); this.neu(a); } else a.events.push({ e: 'dig', p: p.id });
      return true;
    },
    step() {},
    think(a, p, h) { // läuft nach Gehör: wird das Signal schwächer, dreht er ab
      const ai = p.ai, s = this.signal(a, p); ai.t = 0.18; if (s > 0.8 + ai.skill * 0.05 && p.cool <= 0) { if (a.rand() < 0.35 + ai.skill * 0.5) p.act = true; return { x: 0, z: 0, w: 0 }; }
      if (ai.w === undefined || Math.abs(p.x) > HW - 0.9 || Math.abs(p.z) > HH - 0.9) ai.w = Math.atan2(-p.x + a.rand.range(-2, 2), -p.z + a.rand.range(-3, 3)); else if (s < (ai.s ?? 0) - 0.005) ai.w += (a.rand() < 0.5 ? 1 : -1) * a.rand.range(1.2, 2.6); else if (!s && a.rand() < 0.1) ai.w += a.rand.range(-1.5, 1.5);
      ai.s = s; return { x: Math.sin(ai.w), z: Math.cos(ai.w), w: s > 0.6 ? 0.45 : 0.7 + ai.skill * 0.25 };
    },
    snap(a, m) { m.n = a.ps.map((p) => r2(this.signal(a, p))); m.o = a.holes.map(([i, x, z]) => [i, 'loch', x, z, 0]); },
    score: points,
  },

  // ---------- Außerirdische fangen ----------
  aliens: {
    init(a) { a.phys.cool = 1.9; a.al = []; a.call = a.rand.int(4); a.callT = 7; for (let i = 0; i < 7 + a.ps.length; i++) this.neu(a); for (const p of a.ps) p.safe = 0; },
    neu(a) { const k = a.al.filter((q) => q.k === a.call).length < 3 ? a.call : a.rand.int(4); a.al.push({ ...clear(a, a.ps, 2.4), id: a.nextId++, k, w: a.rand() * 6.28, t: 0 }); },
    step(a, dt) {
      a.callT -= dt; if (a.callT <= 0) { a.call = (a.call + 1 + a.rand.int(3)) % 4; a.callT = 7; a.events.push({ e: 'call', v: a.call }); }
      for (const p of a.ps) p.safe = Math.max(0, p.safe - dt);
      for (const q of a.al) {
        q.t -= dt; if (q.t <= 0) { q.t = a.rand.range(0.5, 1.4); q.w += a.rand.range(-1.3, 1.3); if (Math.abs(q.x) > HW - 1 || Math.abs(q.z) > HH - 1) q.w = Math.atan2(-q.x, -q.z); }
        const v = 1.3 + a.t * 0.015; q.x = clamp(q.x + Math.sin(q.w) * v * dt, -HW + 0.4, HW - 0.4); q.z = clamp(q.z + Math.cos(q.w) * v * dt, -HH + 0.4, HH - 0.4);
        const p = a.ps.find((o) => o.stun <= 0 && hyp(o.x - q.x, o.z - q.z) < R + 0.4); if (!p) continue;
        if (q.k === a.call) { q.gone = true; p.score++; a.events.push({ e: 'got', p: p.id, v: 1, x: r2(q.x), z: r2(q.z) }); }
        else if (p.safe <= 0) { q.gone = true; p.safe = 1; p.score = Math.max(0, p.score - 1); p.stun = 0.4; a.events.push({ e: 'zap', p: p.id }); }
      }
      const n = a.al.length; a.al = a.al.filter((q) => !q.gone); for (let i = a.al.length; i < n; i++) this.neu(a);
    },
    think(a, p, h) {
      const o = h.near(a.al.filter((q) => q.k === a.call)), bad = h.near(a.al.filter((q) => q.k !== a.call)); let r = o.q ? h.go(o.q.x, o.q.z, 0.6 + p.ai.skill * 0.35) : { x: 0, z: 0, w: 0 };
      if (bad.d < 1.5 && bad.d < o.d && a.rand() < p.ai.skill) { const g = h.go(bad.q.x, bad.q.z); const s = g.x * r.z - g.z * r.x > 0 ? 1 : -1; r = { x: r.x * 0.5 - g.z * s - g.x * 0.5, z: r.z * 0.5 + g.x * s - g.z * 0.5, w: 0.8 }; } return r;
    },
    snap(a, m) { m.o = a.al.map((q) => [q.id, `alien${q.k}`, r2(q.x), r2(q.z), r2(q.w)]); m.i = a.call; m.f = r2(a.callT / 7); },
    score: points,
  },

  // ---------- Kronenjagd ----------
  kronenjagd: {
    init(a) { a.phys.cool = 2; a.holder = null; a.pass = 0; a.cx = 0; a.cz = 0; for (const [x, z] of [[-2.4, -3.4], [2.4, 3.4], [2.6, -2.2], [-2.6, 2.2]]) a.rocks.push({ x, z, r: 0.6, k: 'saeule' }); },
    touch(a, p, q) { if (a.pass > 0 || !a.holder) return; const h = p.id === a.holder ? p : q.id === a.holder ? q : null; if (!h) return; const o = h === p ? q : p; if (!a.foe(p, q) || o.stun > 0) return; a.holder = o.id; a.pass = 0.9; h.stun = 0.35; a.events.push({ e: 'steal', p: o.id, q: h.id }); },
    step(a, dt) {
      a.pass = Math.max(0, a.pass - dt); const h = a.ps.find((p) => p.id === a.holder); for (const p of a.ps) p.boost = p === h ? 0.94 : 1;
      if (h) { h.time = (h.time ?? 0) + dt; h.score = Math.round(h.time * 10) / 10; a.cx = h.x; a.cz = h.z; } else { const p = a.ps.find((o) => hyp(o.x - a.cx, o.z - a.cz) < R + 0.45); if (p) { a.holder = p.id; a.pass = 0.6; a.events.push({ e: 'steal', p: p.id }); } }
    },
    think(a, p, h) {
      const o = a.ps.find((q) => q.id === a.holder);
      if (o === p) { let x = -p.x * 0.12, z = -p.z * 0.09; for (const q of a.ps) if (a.foe(p, q)) { const d = hyp(q.x - p.x, q.z - p.z) || 0.1; if (d < 5) { x += (p.x - q.x) / d / d; z += (p.z - q.z) / d / d; if (d < 1.6 && a.rand() < 0.35 * p.ai.skill) p.act = true; } } const l = hyp(x, z) || 1; return { x: x / l, z: z / l, w: 1 }; }
      if (o && !a.foe(p, o)) { const e = h.near(a.ps.filter((q) => a.foe(p, q))); return e.q ? h.go((e.q.x + o.x) / 2, (e.q.z + o.z) / 2, 0.8) : { x: 0, z: 0, w: 0 }; }
      const x = o ? o.x + o.vx * 0.3 * p.ai.skill : a.cx, z = o ? o.z + o.vz * 0.3 * p.ai.skill : a.cz; if (o && hyp(x - p.x, z - p.z) < 2.4 && a.rand() < 0.08 + p.ai.skill * 0.22) p.act = true; return h.go(x, z, 0.7 + p.ai.skill * 0.28);
    },
    snap(a, m) { m.h = a.holder; m.k = [r2(a.cx), r2(a.cz)]; },
    score: points,
  },

  // ---------- Goldmünzen sammeln ----------
  goldmuenzen: {
    init(a) { a.phys.cool = 2.2; a.gold = []; for (let i = 0; i < 12 + a.ps.length * 2; i++) this.neu(a); a.guards = [[-3.4, -5], [3.4, 0], [-3, 4.6]].slice(0, a.ps.length < 3 ? 2 : 3).map(([x, z]) => ({ x, z, id: a.nextId++, w: 0, go: null })); for (const p of a.ps) p.safe = 2; },
    neu(a) { a.gold.push({ ...clear(a, a.gold, 0.9, 0.7), id: a.nextId++, v: a.rand() < 0.1 ? 3 : 1 }); },
    step(a, dt) {
      for (const p of a.ps) { p.safe = Math.max(0, p.safe - dt); for (const g of a.gold) if (!g.gone && p.stun <= 0 && hyp(g.x - p.x, g.z - p.z) < R + 0.35) { g.gone = true; p.score += g.v; a.events.push({ e: 'coin', p: p.id, v: g.v }); } }
      a.gold = a.gold.filter((g) => !g.gone); a.wait = (a.wait ?? 0) - dt; if (a.gold.length < 12 + a.ps.length * 2 && a.wait <= 0) { this.neu(a); a.wait = 0.55 / a.ps.length; }
      for (const g of a.guards) {
        const t = a.ps.filter((p) => p.safe <= 0 && hyp(p.x - g.x, p.z - g.z) < 3.3).sort((x, y) => hyp(x.x - g.x, x.z - g.z) - hyp(y.x - g.x, y.z - g.z))[0]; g.hunt = !!t;
        if (!t && (!g.go || hyp(g.go.x - g.x, g.go.z - g.z) < 0.5)) g.go = spot(a, 1.2); const q = t ?? g.go, d = hyp(q.x - g.x, q.z - g.z) || 1, v = t ? 3.5 + a.t * 0.012 : 1.9; g.w = Math.atan2(q.x - g.x, q.z - g.z); g.x += (q.x - g.x) / d * v * dt; g.z += (q.z - g.z) / d * v * dt;
        if (t && d < R + 0.5) { const l = Math.min(5, t.score); t.score -= l; t.safe = 3; t.stun = 1; a.events.push({ e: 'catch', p: t.id, v: l }); }
      }
    },
    think(a, p, h) {
      const g = h.near(a.guards); if (p.safe <= 0.2 && g.d < 2.3 && a.rand() < p.ai.skill) { if (g.d < 1.5) p.act = true; const r = h.go(g.q.x, g.q.z); return { x: -r.x - p.x * 0.12, z: -r.z - p.z * 0.09, w: 1 }; }
      const c = a.gold.map((q) => ({ q, d: hyp(q.x - p.x, q.z - p.z) - q.v * 0.6 + (a.guards.some((o) => hyp(o.x - q.x, o.z - q.z) < 2) ? 3 : 0) })).sort((x, y) => x.d - y.d)[0]; return c ? h.go(c.q.x, c.q.z, 0.65 + p.ai.skill * 0.33) : { x: 0, z: 0, w: 0 };
    },
    snap(a, m) { m.o = [...a.gold.map((g) => [g.id, g.v > 1 ? 'beutel' : 'muenze', r2(g.x), r2(g.z), 0]), ...a.guards.map((g) => [g.id, g.hunt ? 'wache2' : 'wache', r2(g.x), r2(g.z), r2(g.w)])]; },
    score: points,
  },

  // ---------- Der Boden ist Lava ----------
  lava: {
    C: 6, Z: 9,
    init(a) { a.phys = { acc: 34, fric: 8, max: 4.3, dash: 0, bump: 2.4, cool: 1.5 }; a.tl = Array(this.C * this.Z).fill(0); a.fall = 0; for (const p of a.ps) p.air = 0; },
    cell(p) { return clamp(Math.floor((p.z + HH) / (2 * HH) * this.Z), 0, this.Z - 1) * this.C + clamp(Math.floor((p.x + HW) / (2 * HW) * this.C), 0, this.C - 1); },
    mid(i) { return { x: ((i % this.C) + 0.5) * (2 * HW / this.C) - HW, z: (Math.floor(i / this.C) + 0.5) * (2 * HH / this.Z) - HH }; },
    act(a, p) { if (p.cool > 0 || p.air > 0 || a.t < 0.6) return true; p.air = 0.5; p.cool = a.phys.cool; const l = hyp(p.ix, p.iz); if (l > 0.2) { p.vx = p.ix / l * 6; p.vz = p.iz / l * 6; p.push = 2.4; } a.events.push({ e: 'hop', p: p.id }); return true; },
    step(a, dt) {
      if (a.t > 0.8) for (const p of a.alive) {
        p.air = Math.max(0, p.air - dt); if (p.air > 0) { p.boost = 1.35; continue; } p.boost = 1; const c = this.cell(p);
        if (a.tl[c] < 0) { a.kill(p, 'fall'); a.events.push({ e: 'lava', x: r2(p.x), z: r2(p.z) }); } else if (!a.tl[c]) a.tl[c] = Math.max(0.7, 1.6 - a.t * 0.02);
      }
      a.fall -= dt; if (a.t > 18 && a.fall <= 0) { a.fall = 0.55; const o = a.tl.map((v, i) => i).filter((i) => !a.tl[i]); if (o.length) a.tl[a.rand.pick(o)] = 1; }
      a.tl.forEach((v, i) => { if (v < 0) { a.tl[i] = v - dt; if (v < -(6 + a.t * 0.45) && !a.ps.some((p) => p.alive && this.cell(p) === i)) a.tl[i] = 0; } if (v > 0) { a.tl[i] = v - dt; if (a.tl[i] <= 0) { a.tl[i] = -1; a.events.push({ e: 'crack', v: i }); } } });
      if (a.alive.length <= 1) a.done = true;
    },
    near(i) { const x = i % this.C, z = Math.floor(i / this.C), out = []; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (x + dx >= 0 && x + dx < this.C && z + dz >= 0 && z + dz < this.Z) out.push(i + dx + dz * this.C); return out; },
    think(a, p, h) {
      const c = this.cell(p), ai = p.ai; ai.t = 0.08 + (1 - ai.skill) * 0.3; if (ai.to !== undefined && a.tl[ai.to] === 0 && ai.to !== c) return h.go(this.mid(ai.to).x, this.mid(ai.to).z);
      const ok = (i) => { const d = i - c, dz = Math.round(d / this.C), dx = d - dz * this.C; return !dx || !dz || (a.tl[c + dx] >= 0 && a.tl[c + dz * this.C] >= 0); };
      if (a.tl[c] > 0.45 + (1 - ai.skill) * 0.5 && a.rand() < 0.8) return { x: 0, z: 0, w: 0 };
      const room = (i) => { const seen = new Set([i]), q = [i]; while (q.length && seen.size < 14) for (const k of this.near(q.shift())) if (a.tl[k] === 0 && !seen.has(k)) { seen.add(k); q.push(k); } return seen.size; };
      const n = this.near(c).filter((i) => a.tl[i] === 0 && ok(i)).map((i) => ({ i, s: (ai.skill > 0.7 ? room(i) : this.near(i).filter((k) => a.tl[k] === 0).length) + a.rand() * 1.5 - (Math.abs(i - c) === 1 || Math.abs(i - c) === this.C ? 0 : 2) - a.alive.filter((q) => q !== p && this.cell(q) === i).length * 3 })).sort((x, y) => y.s - x.s)[0];
      if (n) { ai.to = n.i; const m = this.mid(n.i); return h.go(m.x, m.z); }
      const f = h.near(a.tl.map((v, i) => (v === 0 ? this.mid(i) : null)).filter(Boolean)); if (f.q) { p.ix = (f.q.x - p.x) / f.d; p.iz = (f.q.z - p.z) / f.d; p.act = true; return h.go(f.q.x, f.q.z); } return { x: 0, z: 0, w: 0 };
    },
    snap(a, m) { m.tl = a.tl.map((v) => (v < 0 ? 2 : v > 0 ? 1 : 0)).join(''); m.ai = a.ps.map((p) => r2(p.air)); },
    score: living,
  },
};
