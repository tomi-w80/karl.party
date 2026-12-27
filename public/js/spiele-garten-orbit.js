// Handy-Minispiele aus dem Schrebergarten und dem Karl-Orbit.
import { INK, shade } from './art.js';
import { pad, pops, backdrop, raceline, every, clock, unfinished, clamp, disc, text, rr } from './kit.js';

const PETAL = ['#ef3340', '#f0439b', '#ffc21a', '#9333ea', '#ff7a1a', '#2b9cf3'];
function flower(g, x, y, s, c, open = 1, droop = 0) {
  g.save(); g.translate(x, y); g.rotate(droop); g.strokeStyle = '#3f8f3a'; g.lineWidth = 6 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(4 * s, -20 * s, 0, -42 * s); g.stroke();
  g.fillStyle = '#4fa63f'; g.beginPath(); g.ellipse(11 * s, -16 * s, 12 * s, 5 * s, -0.5, 0, 7); g.ellipse(-11 * s, -22 * s, 12 * s, 5 * s, 0.5, 0, 7); g.fill();
  g.translate(0, -48 * s); g.fillStyle = c; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(Math.cos(i * 0.9) * 13 * s * open, Math.sin(i * 0.9) * 13 * s * open, 10 * s * (0.4 + open * 0.6), 10 * s * (0.4 + open * 0.6), 0, 0, 7); g.fill(); } g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(0, 0, 8 * s, 0, 7); g.fill(); g.restore();
}

// ---------- Blumen richtig gießen ----------
export function blumen(ctx) {
  const { rand } = ctx, W = 360, H = 520, fresh = (i) => { const lo = rand.range(0.42, 0.74); return { i, lo, hi: lo + rand.range(0.13, 0.2), w: rand.range(0, 0.16), v: rand.range(0.42, 0.72), c: rand.pick(PETAL), st: 'durst', t: 0 }; };
  const pots = Array.from({ length: 6 }, (_, i) => fresh(i)), held = new Map(), pos = (i) => [72 + (i % 3) * 108, 246 + Math.floor(i / 3) * 216]; let score = ctx.had, t = ctx.late / 1000; const pop = pops();
  const settle = (q) => {
    const [x, y] = pos(q.i); if (q.w >= q.lo && q.w <= q.hi) { const mid = Math.abs(q.w - (q.lo + q.hi) / 2) < (q.hi - q.lo) * 0.24; q.st = 'gut'; score += mid ? 5 : 4; pop.add(mid ? 'Perfekt +5' : '+4', x, y - 128, '#ffc21a', 24); ctx.sfx('good'); } else if (q.w > q.hi) { q.st = 'nass'; score -= 1; pop.add('Zu viel −1', x, y - 128, '#ff8f9a', 23); ctx.sfx('bad'); } else return;
    q.t = 0; ctx.score(score, Math.min(1, t / 40));
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; backdrop(g, v, '#bfe6f5', '#eaf6dc'); g.fillStyle = '#c98f4e'; for (const y of [246, 462]) { g.fillStyle = '#9a6a3a'; g.fillRect(v.x0, y + 2, v.x1 - v.x0, 18); g.fillStyle = '#d9a566'; g.fillRect(v.x0, y - 2, v.x1 - v.x0, 9); }
    for (const q of pots) {
      const [x, y] = pos(q.i), on = [...held.values()].includes(q); if (on && q.st === 'durst') { q.w = Math.min(1, q.w + q.v * dt * (0.55 + q.w)); if (q.w >= 1) { settle(q); } }
      if (q.st !== 'durst') { q.t += dt; if (q.t > 1) { Object.assign(q, fresh(q.i)); q.t = 0; } }
      const good = q.st === 'gut', k = good ? Math.min(1, q.t * 4) : 0; flower(g, x, y - 56, 0.72 + k * 0.42, q.c, 0.25 + k * 0.75, q.st === 'nass' ? 0.9 : Math.sin(t * 2 + q.i) * 0.05 + (good ? 0 : 0.16));
      // Der Topf ist aus Glas, damit man den Wasserstand sieht.
      const L = (f) => y - 6 - f * 52; g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(x - 38, y - 62); g.lineTo(x + 38, y - 62); g.lineTo(x + 29, y); g.lineTo(x - 29, y); g.fill(); g.save(); g.clip(); g.fillStyle = q.st === 'nass' ? '#5a6fae' : '#4aa8ec'; g.fillRect(x - 40, L(q.w), 80, 90); g.fillStyle = 'rgba(31,199,138,.55)'; g.fillRect(x - 40, L(q.hi), 80, L(q.lo) - L(q.hi)); g.restore();
      g.strokeStyle = '#0c7f56'; g.lineWidth = 3; g.setLineDash([6, 5]); for (const f of [q.lo, q.hi]) { g.beginPath(); g.moveTo(x - 36, L(f)); g.lineTo(x + 36, L(f)); g.stroke(); } g.setLineDash([]); g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 40, y - 64); g.lineTo(x - 29, y); g.lineTo(x + 29, y); g.lineTo(x + 40, y - 64); g.stroke();
      if (on && q.st === 'durst') { g.fillStyle = '#ef3340'; g.save(); g.translate(x + 30, y - 128); g.rotate(-0.5); rr(g, -4, -17, 40, 34, 8); g.fillRect(-24, -8, 24, 8); g.strokeStyle = '#ef3340'; g.lineWidth = 5; g.beginPath(); g.arc(38, 0, 14, -1.4, 1.4); g.stroke(); g.restore(); g.fillStyle = '#4aa8ec'; for (let i = 0; i < 6; i++) { const f = (t * 2.4 + i / 6) % 1; g.beginPath(); g.arc(x + 4 + Math.sin(i * 4) * 7, y - 116 + f * 50, 3.4, 0, 7); g.fill(); } }
    }
    text(g, String(score), W / 2, 34, 44, '#fff', INK); pop.draw(g, dt);
  }, { down: (q, id) => { const o = pots.find((k) => { const [x, y] = pos(k.i); return Math.abs(q.x - x) < 52 && q.y < y + 26 && q.y > y - 170; }); if (o?.st === 'durst') { held.set(id, o); ctx.sfx('gluck'); } }, up: (_, id) => { const o = held.get(id); held.delete(id); if (o?.st === 'durst') settle(o); } });
  return { stop: () => score, destroy: p.destroy };
}

// ---------- Schneckenrennen ----------
export function schnecken(ctx) {
  const { rand } = ctx, W = 360, H = 520, LEN = 21, now = clock(ctx), shade2 = [];
  for (let x = 3.5; x < LEN - 2;) { const w = rand.range(1.3, 2.4); shade2.push([x, x + w]); x += w + rand.range(2.4, 4); }
  let x = ctx.part * LEN, heat = 0.1, hold = false, hide = 0, t = 0, end = 0, live = null, puff = 0; const tick = every(0.4), pop = pops(), PX = 84;
  const lane = ctx.players, snail = (g, pid, px, y, s, inn, me) => {
    g.save(); g.translate(px, y); g.scale(s, s); const st = me && hold && !inn ? Math.sin(t * 9) * 4 : 0; g.fillStyle = '#e2b277';
    if (!inn) { g.beginPath(); g.moveTo(-40 - st, 0); g.quadraticCurveTo(-20, -16, 14, -13); g.quadraticCurveTo(30, -34, 42 + st, -30); g.quadraticCurveTo(56 + st, -26, 48 + st, 0); g.closePath(); g.fill(); g.strokeStyle = '#e2b277'; g.lineWidth = 4; g.lineCap = 'round'; for (const k of [0, 9]) { g.beginPath(); g.moveTo(40 + st + k, -26); g.lineTo(44 + st + k * 1.5, -46); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(44 + st + k * 1.5, -48, 3.4, 0, 7); g.fill(); } }
    g.fillStyle = shade(ctx.color(pid), -0.22); g.beginPath(); g.arc(-4, -26, 29, 0, 7); g.fill(); g.strokeStyle = shade(ctx.color(pid), 0.25); g.lineWidth = 5; g.beginPath(); g.arc(-4, -26, 24, 0.4, 5.4); g.stroke(); disc(g, ctx.img(pid), -4, -26, 17, '#fff', 0.12); g.restore();
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; const inShade = shade2.some(([a, b]) => x > a && x < b);
    if (!end) {
      if (hide > 0) { hide -= dt; heat = Math.max(0, heat - dt * 0.42); } else if (hold) { heat += dt * (inShade ? 0.2 : 0.42); x += dt * (0.55 + heat * 1.25); if (heat >= 1) { hide = 2.1; hold = false; ctx.sfx('bad'); pop.add('Zu heiß!', 180, 210, '#ff8f9a', 36); } } else heat = Math.max(0, heat - dt * 0.85);
      if (tick(dt)) ctx.score(Math.round(now()), Math.min(0.99, x / LEN)); if (x >= LEN) { end = Math.round(now()); ctx.sfx('win'); ctx.done(end); }
    }
    backdrop(g, v, '#8ed0f5', '#dff3e0'); g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(312, 92, 26 + Math.sin(t * 2) * 2 + heat * 8, 0, 7); g.fill();
    const S = 110, sx = (q) => PX + (q - x) * S; g.fillStyle = '#5fa844'; g.fillRect(v.x0, 150, v.x1 - v.x0, v.y1 - 150);
    for (let i = Math.floor(x - 2); i < x + 4; i++) { g.fillStyle = i % 2 ? '#67b34a' : '#5fa844'; g.fillRect(sx(i), 150, S, v.y1 - 150); g.strokeStyle = '#3f8f3a'; g.lineWidth = 5; g.lineCap = 'round'; for (let k = 0; k < 5; k++) { const gx = sx(i + k / 5), b = Math.sin(t * 1.6 + i + k) * 5; g.beginPath(); g.moveTo(gx, 156); g.quadraticCurveTo(gx + 3, 130, gx + 8 + b, 106 + ((k * 13 + i * 7) % 24)); g.stroke(); } }
    for (const [a, b] of shade2) { g.fillStyle = 'rgba(20,50,40,.36)'; g.fillRect(sx(a), 150, (b - a) * S, v.y1 - 150); g.fillStyle = '#2f8a46'; g.beginPath(); g.ellipse(sx((a + b) / 2), 128, ((b - a) * S) / 2 + 12, 34, 0, 3.14, 6.29); g.fill(); g.strokeStyle = '#1f6a34'; g.lineWidth = 4; g.beginPath(); g.moveTo(sx(a) - 8, 126); g.lineTo(sx(b) + 8, 126); g.stroke(); }
    const others = lane.filter((o) => o.id !== ctx.me); others.forEach((o, i) => { const l = live?.[o.id]; if (!l) return; o.sx = (o.sx ?? 0) + ((l.p || 0) * LEN - (o.sx ?? 0)) * Math.min(1, dt * 2.5); const px = sx(o.sx); if (px > v.x0 - 60 && px < v.x1 + 60) { g.globalAlpha = 0.85; snail(g, o.id, px, 200 + i * 22, 0.55, false); g.globalAlpha = 1; } });
    const fx = sx(LEN); if (fx < v.x1 + 40) for (let i = 0; i < 26; i++) for (const k of [0, 1]) { g.fillStyle = (i + k) % 2 ? '#fff' : INK; g.fillRect(fx + k * 13, 150 + i * 13, 13, 13); }
    g.fillStyle = 'rgba(230,245,255,.4)'; rr(g, v.x0 - 20, 384, PX - v.x0 - 10, 9, 4); snail(g, ctx.me, PX, 392, 1.25, hide > 0, true);
    if (heat > 0.7 && hide <= 0) { puff += dt; g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 3; i++) { const f = (puff * 1.4 + i / 3) % 1; g.beginPath(); g.arc(PX + 34 + Math.sin(i * 5 + f * 4) * 9, 318 - f * 44, 5 + f * 7, 0, 7); g.fill(); } }
    // Thermometer
    g.fillStyle = 'rgba(30,17,71,.5)'; rr(g, 24, 440, 312, 40, 20); const q = g.createLinearGradient(32, 0, 328, 0); q.addColorStop(0, '#2b9cf3'); q.addColorStop(0.55, '#ffc21a'); q.addColorStop(0.9, '#ef3340'); g.fillStyle = q; rr(g, 32, 447, Math.max(26, 296 * Math.min(1, heat)), 26, 13); text(g, hide > 0 ? 'Abkühlen …' : heat > 0.8 ? 'Loslassen!' : 'Halten zum Kriechen', 180, 461, 17, '#fff', INK);
    raceline(g, ctx, live, x / LEN, 34, 326, 30); pop.draw(g, dt);
  }, { down: () => { if (hide <= 0) hold = true; }, up: () => { hold = false; }, key: (n, d) => { if (n === 'tap' || n === 'right') hold = d && hide <= 0; } });
  return { live: (l) => { live = l; }, stop: () => (end ? undefined : unfinished(x / LEN)), destroy: p.destroy };
}

// ---------- Unkraut entfernen ----------
export function unkraut(ctx) {
  const { rand } = ctx, W = 360, H = 520, spots = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) spots.push({ x: 54 + c * 84 + (r % 2 ? 6 : -6), y: 150 + r * 106, k: null, t: 0, wait: rand() * 0.5 });
  let score = ctx.had, t = ctx.late / 1000, grab = null, fly = []; const pop = pops(), NEED = { klein: 34, distel: 74 };
  const sprout = (s) => { const r = rand(); s.k = r < 0.3 ? 'blume' : r < 0.78 ? 'klein' : 'distel'; s.c = rand.pick(PETAL); s.t = 0; s.stay = s.k === 'blume' ? rand.range(3, 6) : 99; s.pull = 0; };
  const draw = (g, s, x, y, up, size) => {
    g.save(); g.translate(x, y - up); g.scale(size, size);
    if (up > 0) { g.strokeStyle = '#c9a27a'; g.lineWidth = 3; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(i * 5, 10, i * 6, Math.min(34, up * 0.6)); g.stroke(); } }
    if (s.k === 'blume') flower(g, 0, 2, 0.86, s.c, 1, Math.sin(t * 2 + s.x) * 0.06); else if (s.k === 'klein') { g.fillStyle = '#5c8f2c'; for (let i = 0; i < 7; i++) { g.save(); g.rotate((i - 3) * 0.42); g.beginPath(); g.moveTo(-6, 0); g.lineTo(-9, -18); g.lineTo(-4, -20); g.lineTo(-6, -30); g.lineTo(0, -40); g.lineTo(6, -28); g.lineTo(4, -20); g.lineTo(9, -16); g.lineTo(6, 0); g.fill(); g.restore(); } g.fillStyle = '#7fb23c'; g.beginPath(); g.arc(0, -4, 8, 0, 7); g.fill(); } else { g.fillStyle = '#3f6f4a'; rr(g, -5, -46, 10, 48, 4); for (let i = 0; i < 4; i++) for (const m of [-1, 1]) { g.beginPath(); g.moveTo(m * 3, -6 - i * 10); g.lineTo(m * 26, -18 - i * 10); g.lineTo(m * 4, -16 - i * 10); g.fill(); } g.fillStyle = '#8a4bc9'; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(-3 + i * 2, -46); g.lineTo(i * 6, -70); g.lineTo(3 + i * 2, -46); g.fill(); } g.fillStyle = '#4f8a58'; g.beginPath(); g.ellipse(0, -47, 13, 10, 0, 0, 7); g.fill(); }
    g.restore();
  };
  const pull = (s, dx) => {
    const pts = s.k === 'blume' ? -3 : s.k === 'distel' ? 2 : 1; score += pts; ctx.sfx(pts > 0 ? 'plopp' : 'bad'); pop.add(pts > 0 ? `+${pts}` : 'Blume! −3', s.x, s.y - 60, pts > 0 ? '#ffc21a' : '#ff8f9a', 28); fly.push({ s: { ...s }, x: s.x, y: s.y - 50, vx: dx * 5, vy: -420, r: 0 }); s.k = null; s.wait = rand.range(0.25, 0.8); ctx.score(score, Math.min(1, t / 35));
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; backdrop(g, v, '#7a5230', '#8f623a'); g.fillStyle = 'rgba(50,28,12,.28)'; for (let r = 0; r < 5; r++) g.fillRect(v.x0, 112 + r * 106 - 8, v.x1 - v.x0, 22);
    for (const s of spots) {
      g.fillStyle = '#5a3820'; g.beginPath(); g.ellipse(s.x, s.y + 4, 32, 10, 0, 0, 7); g.fill(); if (!s.k) { s.wait -= dt; if (s.wait <= 0) sprout(s); continue; }
      s.t += dt; if (s.t > s.stay && grab?.s !== s) { s.k = null; s.wait = 0.3; continue; } const mine = grab?.s === s; draw(g, s, s.x + (mine ? clamp(grab.dx * 0.3, -14, 14) : 0), s.y, mine ? clamp(grab.up * 0.55, 0, 44) : 0, Math.min(1, s.t * 3.2)); g.fillStyle = '#6e4628'; g.beginPath(); g.ellipse(s.x, s.y + 8, 28, 7, 0, 0, 3.14); g.fill();
    }
    for (const f of fly) { f.vy += 1100 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 7; g.save(); g.translate(f.x, f.y); g.rotate(f.r); draw(g, f.s, 0, 20, 1, 1); g.restore(); } fly = fly.filter((f) => f.y < v.y1 + 90);
    text(g, String(score), W / 2, 40, 44, '#fff', INK); if (t < 3) text(g, 'Anfassen und hochziehen', W / 2, 84, 19, '#fff', INK); pop.draw(g, dt);
  }, { down: (q) => { const s = spots.filter((o) => o.k && Math.abs(o.x - q.x) < 42 && q.y < o.y + 24 && q.y > o.y - 80).sort((a, b) => Math.hypot(a.x - q.x, a.y - 25 - q.y) - Math.hypot(b.x - q.x, b.y - 25 - q.y))[0]; if (s) grab = { s, x: q.x, y: q.y, up: 0, dx: 0 }; },
    move: (q) => { if (!grab) return; grab.up = grab.y - q.y; grab.dx = q.x - grab.x; if (!grab.s.k) { grab = null; return; } if (grab.up > (NEED[grab.s.k] ?? 34)) { const g2 = grab; grab = null; pull(g2.s, g2.dx); } }, up: () => { grab = null; } });
  return { stop: () => score, destroy: p.destroy };
}

// ---------- Weltraum-Helfer ----------
const stars = (g, v, t, dy = 0) => { g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const x = v.x0 + ((i * 137.5) % (v.x1 - v.x0)), y = v.y0 + ((((i * 91.7 + dy * (0.2 + (i % 3) * 0.16)) % (v.y1 - v.y0)) + (v.y1 - v.y0)) % (v.y1 - v.y0)); g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.4 + i)); g.beginPath(); g.arc(x, y, 0.8 + (i % 3) * 0.6, 0, 7); g.fill(); } g.globalAlpha = 1; };
const PLANETS = [['#e8a05a', '#c97a3a'], ['#6fb4ff', '#3a78d0'], ['#ef6a5a', '#b83a3a'], ['#8fe0a0', '#3f9e6a'], ['#d9a8ff', '#8a4bd0'], ['#ffe08a', '#d9a030'], ['#9fd8e0', '#4a93a8'], ['#f0a0c8', '#c0508a']];
function planet(g, x, y, r, k, spin = 0) {
  const [a, b] = PLANETS[k % 8]; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle = b; g.globalAlpha = 0.55;
  if (k % 3 === 0) for (let i = -2; i < 3; i++) g.fillRect(x - r, y + i * r * 0.42 + Math.sin(i * 3 + k) * r * 0.1, r * 2, r * 0.16); else for (let i = 0; i < 7; i++) { const q = ((i * 0.37 + spin * 0.06) % 1) * 2.6 - 1.3; g.beginPath(); g.ellipse(x + q * r, y + Math.sin(i * 5 + k) * r * 0.75, r * (0.14 + (i % 3) * 0.1), r * (0.12 + (i % 2) * 0.09), 0, 0, 7); g.fill(); }
  g.globalAlpha = 1; const s = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.15); s.addColorStop(0, 'rgba(255,255,255,.35)'); s.addColorStop(0.45, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(15,5,50,.62)'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  if (k % 4 === 1) { g.strokeStyle = 'rgba(255,240,210,.75)'; g.lineWidth = r * 0.14; g.beginPath(); g.ellipse(x, y, r * 1.55, r * 0.42, -0.35, -0.25, 3.4); g.stroke(); }
}

// ---------- Planeten-Rennen ----------
export function planetenrennen(ctx) {
  const { rand } = ctx, W = 360, H = 560, list = [{ x: 180, y: 0, r: 34, k: 1 }];
  for (let i = 1, x = 180, y = 0; i < 100; i++) { const lv = Math.min(1, i / 28); x = clamp(x + rand.range(70, 150) * (x > 180 ? -1 : 1) * (rand() < 0.85 ? 1 : -0.4), 62, 298); y += rand.range(150, 185); list.push({ x, y, r: 36 - lv * 15 + rand.range(-3, 3), k: rand.int(8) }); }
  const orb = (i) => list[i].r + 24; let on = clamp(ctx.had, 0, 99), best = ctx.had, a = -1.6, w = 2.7, fly = null, cam = list[on].y, t = 0, lost = 0, trail = [], x = 0, y = 0; const pop = pops();
  const go = () => { if (fly || lost > 0) return; const q = list[on], s = Math.sign(w); fly = { x: q.x + Math.cos(a) * orb(on), y: q.y + Math.sin(a) * orb(on), vx: -Math.sin(a) * s * 390, vy: Math.cos(a) * s * 390, t: 0 }; ctx.sfx('whoosh'); };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt;
    if (lost > 0) { lost -= dt; if (lost <= 0) { a = 1.57; trail = []; } } else if (fly) {
      fly.t += dt; fly.x += fly.vx * dt; fly.y += fly.vy * dt; ({ x, y } = fly);
      for (let i = on + 1; i < Math.min(100, on + 4); i++) if (Math.hypot(list[i].x - x, list[i].y - y) < orb(i) + 6) { const q = list[i], cr = (x - q.x) * fly.vy - (y - q.y) * fly.vx; w = (cr > 0 ? 1 : -1) * Math.min(5.2, 2.7 + i * 0.06); a = Math.atan2(y - q.y, x - q.x); const n = i - on; on = i; fly = null; if (i > best) { best = i; ctx.score(best, Math.min(1, best / 28)); } ctx.sfx('good'); pop.add(n > 1 ? 'Übersprungen!' : '+1', 180, 210, '#ffc21a', n > 1 ? 30 : 26); break; }
      if (fly && (x < v.x0 - 30 || x > v.x1 + 30 || fly.t > 1.3)) { fly = null; lost = 0.8; ctx.sfx('bad'); pop.add('Verflogen!', 180, 240, '#ff8f9a', 34); }
    } else { a += w * dt; x = list[on].x + Math.cos(a) * orb(on); y = list[on].y + Math.sin(a) * orb(on); }
    cam += (list[on].y - cam) * Math.min(1, dt * 4.5); const Y = (q) => 410 - (q - cam); if (lost <= 0) { trail.push([x, y]); if (trail.length > 26) trail.shift(); }
    backdrop(g, v, '#1a1150', '#3a1f7a'); stars(g, v, t, cam * 0.5);
    for (let i = Math.max(0, on - 1); i < Math.min(100, on + 5); i++) { const q = list[i]; g.strokeStyle = i === on ? 'rgba(143,240,228,.55)' : i === on + 1 ? 'rgba(255,194,26,.8)' : 'rgba(255,255,255,.22)'; g.lineWidth = 2.5; g.setLineDash([7, 8]); g.beginPath(); g.arc(q.x, Y(q.y), orb(i), t * 0.4, t * 0.4 + 6.29); g.stroke(); g.setLineDash([]); planet(g, q.x, Y(q.y), q.r, q.k, t); }
    trail.forEach(([tx, ty], i) => { g.fillStyle = `rgba(255,194,26,${(i / trail.length) * 0.7})`; g.beginPath(); g.arc(tx, Y(ty), 2 + (i / trail.length) * 5, 0, 7); g.fill(); });
    if (lost <= 0) { if (!fly) { const s = Math.sign(w), dx = -Math.sin(a) * s, dy = -Math.cos(a) * s; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.setLineDash([4, 9]); g.beginPath(); g.moveTo(x, Y(y)); g.lineTo(x + dx * 90, Y(y) + dy * 90); g.stroke(); g.setLineDash([]); } disc(g, ctx.img(ctx.me), x, Y(y), 16, ctx.color(ctx.me), 0.28); }
    g.fillStyle = 'rgba(30,17,71,.6)'; rr(g, 130, 16, 100, 46, 23); text(g, String(best), 180, 40, 30, '#fff'); if (t < 3) text(g, 'Tippen zum Abspringen', 180, 510, 20, '#fff', INK); pop.draw(g, dt);
  }, { down: go, key: (n, d) => d && (n === 'tap' || n === 'up') && go() });
  return { stop: () => best, destroy: p.destroy };
}

// ---------- Raketen starten ----------
export function raketenstart(ctx) {
  const { rand } = ctx, W = 360, H = 540, N = 5, plan = Array.from({ length: N }, (_, i) => ({ mid: rand.range(0.55, 0.88), w: 0.11 - i * 0.012, v: 0.36 + i * 0.09 + rand.range(0, 0.06) }));
  let i = Math.min(N, Math.round(ctx.part * N)), fuel = 0, hold = false, st = i >= N ? 'aus' : 'bereit', t = 0, z = 0, score = ctx.had, pts = 0, T = 0; const pop = pops(), marks = [];
  const lift = () => {
    if (st !== 'tankt') return; hold = false; const q = plan[i], d = Math.abs(fuel - q.mid); pts = fuel > 1 ? 0 : Math.max(0, Math.round(100 - Math.max(0, d - 0.008) * 100 / (q.w * 2.4) * 1)); st = pts > 0 ? 'fliegt' : 'puff'; t = 0; score += pts; marks.push(pts); ctx.sfx(pts ? 'rakete' : 'bad'); pop.add(pts >= 85 ? `Bilderbuchstart +${pts}` : pts ? `+${pts}` : fuel >= 1 ? 'Übergelaufen!' : 'Daneben!', 160, 130, pts ? '#ffc21a' : '#ff8f9a', pts >= 85 ? 22 : 32); ctx.score(score, (i + 1) / N);
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    T += dt; t += dt; const q = plan[Math.min(i, N - 1)];
    if (st === 'tankt') { fuel += q.v * dt * (0.45 + fuel * 0.9); if (fuel >= 1) { fuel = 1.01; lift(); } }
    if (st === 'fliegt') z = t * t * (170 + pts * 5); if (['fliegt', 'puff'].includes(st) && t > 1.7) { i++; z = 0; fuel = 0; if (i >= N) { st = 'aus'; ctx.done(score); } else st = 'bereit'; }
    backdrop(g, v, '#12093a', '#5a3aa8'); stars(g, v, T); planet(g, 292, 88, 40, 4, T); g.fillStyle = '#6b5f94'; g.beginPath(); g.ellipse(180, 560, 420, 110, 0, 0, 7); g.fill(); g.fillStyle = '#584c80'; for (const [x, y, r] of [[60, 500, 22], [300, 486, 16], [330, 522, 26]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.35, 0, 0, 7); g.fill(); }
    g.fillStyle = '#2b2160'; rr(g, 96, 452, 128, 16, 6); if (st !== 'aus') {
      const sh = st === 'tankt' ? Math.sin(T * 60) * fuel * 2.4 : 0; g.save(); g.translate(160 + sh, 452 - z); if (st === 'puff') g.rotate(Math.min(0.5, t * 0.6));
      if (st === 'fliegt') { const f = 34 + Math.sin(T * 50) * 8 + pts * 0.3; g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(-17, 0); g.lineTo(0, f * 1.7); g.lineTo(17, 0); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, f); g.lineTo(9, 0); g.fill(); }
      g.fillStyle = ctx.color(ctx.me); g.beginPath(); g.moveTo(-28, -58); g.lineTo(-50, -2); g.lineTo(-20, -12); g.moveTo(28, -58); g.lineTo(50, -2); g.lineTo(20, -12); g.fill(); g.fillStyle = '#f4f1fb'; g.beginPath(); g.moveTo(-29, -6); g.lineTo(-29, -118); g.quadraticCurveTo(-24, -166, 0, -190); g.quadraticCurveTo(24, -166, 29, -118); g.lineTo(29, -6); g.fill(); g.fillStyle = ctx.color(ctx.me); g.beginPath(); g.moveTo(-26, -136); g.quadraticCurveTo(-20, -170, 0, -190); g.quadraticCurveTo(20, -170, 26, -136); g.fill(); g.fillStyle = 'rgba(30,17,71,.14)'; g.fillRect(9, -132, 20, 126); disc(g, ctx.img(ctx.me), 0, -92, 21, '#8b93a8', 0.24); g.fillStyle = '#8b93a8'; g.fillRect(-22, -7, 44, 9); g.restore();
    }
    if (st === 'fliegt' || st === 'puff') { g.fillStyle = 'rgba(230,225,250,.7)'; for (let k = 0; k < 9; k++) { const f = Math.min(1, t * 1.2); g.globalAlpha = 1 - f * 0.9; g.beginPath(); g.arc(160 + (k - 4) * 24 * (0.5 + f), 452 - Math.abs(Math.sin(k * 3)) * 26 * f, 14 + f * 22, 0, 7); g.fill(); } g.globalAlpha = 1; }
    // Tankuhr mit grünem Bereich
    const GX = 268, GY = 440, GH = 290; g.fillStyle = '#120a30'; rr(g, GX - 8, GY - GH - 8, 62, GH + 16, 18); g.fillStyle = '#3b2f73'; rr(g, GX, GY - GH, 46, GH, 12); g.fillStyle = '#ff9b3d'; const hh = Math.min(1, fuel) * GH; rr(g, GX, GY - hh, 46, hh, 10); g.fillStyle = 'rgba(31,199,138,.5)'; g.fillRect(GX, GY - (q.mid + q.w) * GH, 46, q.w * 2 * GH); g.fillStyle = '#23d27f'; g.fillRect(GX, GY - (q.mid + 0.012) * GH, 46, 0.024 * GH); g.strokeStyle = '#23d27f'; g.lineWidth = 3; g.strokeRect(GX, GY - (q.mid + q.w) * GH, 46, q.w * 2 * GH);
    for (let k = 0; k < N; k++) { g.fillStyle = k < marks.length ? (marks[k] ? '#1fc78a' : '#ef3340') : 'rgba(255,255,255,.2)'; rr(g, 20 + k * 42, 20, 37, 30, 8); if (k < marks.length) text(g, String(marks[k]), 38.5 + k * 42, 36, 15, '#fff'); }
    if (st === 'bereit') text(g, 'Halten zum Tanken', 160, 506, 21, '#fff', INK); pop.draw(g, dt);
  }, { down: () => { if (st === 'bereit') { st = 'tankt'; hold = true; t = 0; ctx.sfx('gluck'); } }, up: () => hold && lift(), key: (n, d) => { if (n !== 'tap') return; if (d) { if (st === 'bereit') { st = 'tankt'; hold = true; } } else if (hold) lift(); } });
  return { stop: () => (st === 'aus' ? undefined : score), destroy: p.destroy };
}

// ---------- Planeten zuordnen ----------
export function planetenordnen(ctx) {
  const { rand } = ctx, W = 360, H = 520, SUN = [180, 268]; let list = [], want = [], n = 0, ask = '', kind = '', score = ctx.had, lock = 0, t = 0, set = 0, bad = null; const pop = pops();
  const next = () => {
    const c = Math.min(6, 4 + Math.floor(set / 4)); kind = rand.pick(['klein', 'gross', 'nah', 'fern']); ask = { klein: 'Vom kleinsten zum größten', gross: 'Vom größten zum kleinsten', nah: 'Sonne zuerst, dann nach außen', fern: 'Vom äußersten zur Sonne' }[kind]; set++; n = 0;
    const size = rand.shuffle(Array.from({ length: c }, (_, i) => 14 + i * (24 / (c - 1)))), ks = rand.shuffle([0, 1, 2, 3, 4, 5, 6, 7]), base = rand() * 6.28, turn = rand.shuffle(Array.from({ length: c }, (_, i) => i));
    list = size.map((r, i) => ({ r, k: ks[i], d: 62 + i * (112 / (c - 1)), a: base + turn[i] * (6.28 / c) + rand.range(-0.2, 0.2), done: 0, i })); want = [...list].sort((a, b) => ({ klein: a.r - b.r, gross: b.r - a.r, nah: a.d - b.d, fern: b.d - a.d })[kind]);
  };
  next(); const at = (q) => [SUN[0] + Math.cos(q.a) * q.d * 0.86, SUN[1] + Math.sin(q.a) * q.d * 1.16];
  const tap = (o) => {
    if (lock > 0) return; const q = list.filter((k) => !k.done).map((k) => ({ k, d: Math.hypot(at(k)[0] - o.x, at(k)[1] - o.y) - k.r })).sort((a, b) => a.d - b.d)[0]; if (!q || q.d > 16) return;
    if (q.k === want[n]) { n++; q.k.done = n; ctx.sfx('good'); if (n === want.length) { score++; pop.add('Richtig! +1', 180, 200, '#ffc21a', 34); ctx.score(score, Math.min(1, score / 22)); lock = 0.55; bad = null; } } else { bad = q.k; lock = 1; ctx.sfx('bad'); }
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; if (lock > 0) { lock -= dt; if (lock <= 0) { if (n === want.length) next(); else { for (const q of list) q.done = 0; n = 0; bad = null; } } } for (const q of list) q.a += dt * 0.1;
    backdrop(g, v, '#150c42', '#352070'); stars(g, v, t); g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = 2; for (const q of list) { g.beginPath(); g.ellipse(...SUN, q.d * 0.86, q.d * 1.16, 0, 0, 7); g.stroke(); }
    const s = g.createRadialGradient(...SUN, 8, ...SUN, 58); s.addColorStop(0, '#fff6c0'); s.addColorStop(0.45, '#ffb52a'); s.addColorStop(1, 'rgba(255,140,20,0)'); g.fillStyle = s; g.fillRect(SUN[0] - 60, SUN[1] - 60, 120, 120);
    for (const q of list) { const [x, y] = at(q), sh = q === bad ? Math.sin(t * 50) * 5 : 0; g.globalAlpha = q.done ? 0.5 : 1; planet(g, x + sh, y, q.r, q.k, t); g.globalAlpha = 1; if (q.done) { g.fillStyle = '#1fc78a'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); text(g, String(q.done), x, y + 1, 17, '#fff'); } if (q === bad) { g.strokeStyle = '#ef3340'; g.lineWidth = 5; g.beginPath(); g.arc(x + sh, y, q.r + 6, 0, 7); g.stroke(); } }
    g.fillStyle = '#fff'; rr(g, 16, 8, 328, 42, 14); text(g, ask, 180, 30, 17.5, INK); text(g, String(score), 180, 494, 34, '#fff', INK); pop.draw(g, dt);
  }, { down: tap });
  return { stop: () => score, destroy: p.destroy };
}

// ---------- Schwerelosigkeits-Parcours ----------
export function schwerelos(ctx) {
  const { rand } = ctx, W = 360, H = 540; let x = 180, y = 430, vx = 0, vy = 0, aim = null, score = ctx.had, t = 0, puff = []; const pop = pops(), keys = new Set();
  const make = (prev) => { let r; do r = { x: rand.range(56, 304), y: rand.range(100, 470), a: rand.pick([0, 1.57, 0.78, -0.78]) }; while (Math.hypot(r.x - prev.x, r.y - prev.y) < 150); return { ...r, w: 0 }; };
  let ring = make({ x, y }), next = make(ring), side = 0; const sideOf = () => (x - ring.x) * Math.cos(ring.a) + (y - ring.y) * Math.sin(ring.a); side = sideOf();
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; const size = Math.max(35, 50 - score * 0.7);
    if (keys.size) { const kx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), ky = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0); aim = { x: x + kx * 100, y: y + ky * 100 }; }
    if (aim) { const dx = aim.x - x, dy = aim.y - y, l = Math.hypot(dx, dy); if (l > 5) { vx += (dx / l) * 440 * dt; vy += (dy / l) * 440 * dt; if (Math.random() < 0.6) puff.push({ x: x - (dx / l) * 18, y: y - (dy / l) * 18, vx: vx - (dx / l) * 130 + (Math.random() - 0.5) * 50, vy: vy - (dy / l) * 130 + (Math.random() - 0.5) * 50, t: 0 }); } }
    vx *= 1 - dt * 0.5; vy *= 1 - dt * 0.5; x += vx * dt; y += vy * dt; if (x < 20 || x > W - 20) { vx *= -0.6; x = clamp(x, 20, W - 20); ctx.sfx('bump'); } if (y < 70 || y > H - 20) { vy *= -0.6; y = clamp(y, 70, H - 20); ctx.sfx('bump'); }
    const s = sideOf(), along = Math.abs(-(x - ring.x) * Math.sin(ring.a) + (y - ring.y) * Math.cos(ring.a));
    if (Math.sign(s) !== Math.sign(side) && Math.abs(s - side) < 80) { if (along < size) { score++; ctx.sfx('good'); pop.add('+1', ring.x, ring.y, '#ffc21a', 34); ctx.score(score, Math.min(1, score / 28)); ring = next; next = make(ring); } } side = sideOf();
    backdrop(g, v, '#0f0a38', '#2f3a8a'); stars(g, v, t); planet(g, 60, 500, 80, 1, t); g.strokeStyle = 'rgba(143,240,228,.35)'; g.lineWidth = 3; g.setLineDash([10, 10]); g.strokeRect(6, 56, W - 12, H - 62); g.setLineDash([]);
    const torus = (r, now, front) => { g.save(); g.translate(r.x, r.y); g.rotate(r.a); g.scale(0.34, 1); g.lineWidth = 13; g.strokeStyle = now ? '#b56b00' : 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(0, 0, size + 7, front ? -1.57 : 1.57, front ? 1.57 : 4.71); g.stroke(); g.lineWidth = 8; g.strokeStyle = now ? `hsl(${44 + Math.sin(t * 6) * 5} 100% 58%)` : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(0, 0, size + 7, front ? -1.57 : 1.57, front ? 1.57 : 4.71); g.stroke(); g.restore(); };
    torus(next, false, false); torus(next, false, true); torus(ring, true, false);
    puff = puff.filter((q) => (q.t += dt) < 0.5); for (const q of puff) { q.x += q.vx * dt; q.y += q.vy * dt; g.fillStyle = `rgba(200,235,255,${0.7 - q.t * 1.4})`; g.beginPath(); g.arc(q.x, q.y, 3 + q.t * 13, 0, 7); g.fill(); }
    g.save(); g.translate(x, y); g.rotate(clamp(vx * 0.0022, -0.5, 0.5)); g.fillStyle = '#8b93a8'; rr(g, -19, 2, 38, 27, 7); g.fillStyle = '#eef1fa'; rr(g, -14, 8, 28, 29, 10); g.fillStyle = ctx.color(ctx.me); g.fillRect(-14, 20, 28, 5); disc(g, ctx.img(ctx.me), 0, -4, 17, '#fff', 0.25); g.strokeStyle = 'rgba(180,230,255,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(0, -4, 22, 0, 7); g.stroke(); g.restore();
    torus(ring, true, true); if (aim && !keys.size) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(aim.x, aim.y, 14, 0, 7); g.stroke(); }
    text(g, String(score), 180, 32, 40, '#fff', INK); if (t < 3) text(g, 'Halten: dorthin schweben', 180, 516, 19, '#fff', INK); pop.draw(g, dt);
  }, { down: (q) => { aim = q; }, move: (q) => { aim = q; }, up: () => { aim = null; }, key: (n, d) => { if (n === 'tap') return; if (d) keys.add(n); else keys.delete(n); if (!keys.size) aim = null; } });
  return { stop: () => score, destroy: p.destroy };
}

// ---------- Satelliten reparieren ----------
export function satelliten(ctx) {
  const { rand } = ctx, W = 360, H = 520, COL = ['#ef3340', '#2b9cf3', '#ffc21a', '#1fc78a', '#f0439b', '#ff7a1a'], SYM = ['●', '■', '▲', '✚', '★', '◆']; let left = [], right = [], done = [], drag = null, score = ctx.had, set = 0, t = 0, wait = 0, zap = 0, slide = 1; const pop = pops();
  const next = () => { const n = Math.min(6, 3 + Math.floor(set / 2)); set++; const c = rand.shuffle([0, 1, 2, 3, 4, 5]).slice(0, n); left = rand.shuffle(c); right = rand.shuffle(c); done = []; drag = null; slide = 1; };
  next(); const Y = (i, n) => 278 + (i - (n - 1) / 2) * Math.min(66, 290 / n), wob = () => Math.sin(t * 0.8) * 5;
  const wire = (g, x0, y0, x1, y1, c, live) => { g.lineCap = 'round'; for (const [w, q] of [[14, INK], [9, c], [3, 'rgba(255,255,255,.5)']]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + 70, y0, x1 - 70, y1, x1, y1); g.stroke(); } if (live) { const f = (t * 1.3) % 1, m = 1 - f, bx = m ** 3 * x0 + 3 * m * m * f * (x0 + 70) + 3 * m * f * f * (x1 - 70) + f ** 3 * x1, by = m ** 3 * y0 + 3 * m * m * f * y0 + 3 * m * f * f * y1 + f ** 3 * y1; g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, 5, 0, 7); g.fill(); } };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; zap = Math.max(0, zap - dt); slide = Math.max(0, slide - dt * 3.4); if (wait > 0) { wait -= dt; if (wait <= 0) next(); } const oy = wob(), ox = slide ** 2 * 400 - (wait > 0 ? (1 - wait / 0.6) ** 2 * 420 : 0);
    backdrop(g, v, '#10093a', '#3a2a86'); stars(g, v, t); planet(g, 300, 70, 46, 6, t); g.save(); g.translate(ox, oy);
    g.fillStyle = '#2f4fa8'; for (const s of [0, 1]) { const x = s ? 334 : -60; g.fillRect(x, 170, 86, 216); g.strokeStyle = '#8fb4ff'; g.lineWidth = 2; for (let i = 0; i < 5; i++) g.strokeRect(x + 4, 174 + i * 42, 78, 40); } g.fillStyle = '#8b93a8'; rr(g, 24, 96, 312, 364, 26); g.fillStyle = '#d5dcea'; rr(g, 30, 98, 300, 352, 22); g.fillStyle = '#2b2440'; rr(g, 46, 122, 268, 308, 14); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 7; i++) g.fillRect(46, 136 + i * 42, 268, 2);
    const n = left.length; const plug = (x, y, c, on) => { g.fillStyle = on ? '#fff' : '#a9b2c8'; rr(g, x - 26, y - 21, 52, 42, 11); g.fillStyle = COL[c]; rr(g, x - 21, y - 16, 42, 32, 8); g.fillStyle = c === 2 ? INK : '#fff'; g.font = '700 19px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SYM[c], x, y + 1); };
    for (const c of done) wire(g, 92, Y(left.indexOf(c), n), 268, Y(right.indexOf(c), n), COL[c], true); if (drag) wire(g, 92, Y(left.indexOf(drag.c), n), drag.x, drag.y - oy, COL[drag.c]); left.forEach((c, i) => plug(76, Y(i, n), c, done.includes(c))); right.forEach((c, i) => plug(284, Y(i, n), c, done.includes(c))); g.restore();
    if (zap > 0) { g.fillStyle = `rgba(255,240,150,${zap})`; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); } text(g, String(score), 180, 44, 44, '#fff', INK); if (t < 3) text(g, 'Von links nach rechts ziehen', 180, 490, 18, '#fff', INK); pop.draw(g, dt);
  }, { down: (q) => { if (wait > 0) return; const n = left.length, i = left.findIndex((c, k) => !done.includes(c) && q.x < 150 && Math.abs(Y(k, n) + wob() - q.y) < 27); if (i >= 0) { drag = { c: left[i], x: q.x, y: q.y }; ctx.sfx('tap'); } }, move: (q) => { if (drag) { drag.x = q.x; drag.y = q.y; } },
    up: (q) => { if (!drag) return; const n = right.length, i = right.findIndex((c, k) => !done.includes(c) && q.x > 226 && Math.abs(Y(k, n) + wob() - q.y) < 29); if (i >= 0) { if (right[i] === drag.c) { done.push(drag.c); score++; ctx.sfx('good'); pop.add('+1', 250, q.y); ctx.score(score, Math.min(1, score / 40)); if (done.length === n) { wait = 0.6; ctx.sfx('item'); } } else { zap = 0.5; score = Math.max(0, score - 1); ctx.sfx('bad'); pop.add('Kurzschluss −1', 180, q.y, '#ff8f9a', 25); ctx.score(score, Math.min(1, score / 40)); } } drag = null; } });
  return { stop: () => score, destroy: p.destroy };
}
