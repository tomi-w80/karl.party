// Handy-Minispiele, die in jeder Welt vorkommen.
import { INK, shade } from './art.js';
import { pad, pops, backdrop, figure, raceline, every, clock, unfinished, clamp, disc, decoy, text, rr } from './kit.js';

// ---------- Reaktionstest ----------
export function reaktion(ctx) {
  const { rand } = ctx, N = 5, W = 360, H = 520, LAMP = { rot: '#ef3340', gelb: '#ffc21a', blau: '#2b9cf3', gruen: '#23d27f' };
  // Für alle dieselbe Abfolge: erst Rot, dann vielleicht Täuschungen, dann Grün.
  const plan = Array.from({ length: N }, (_, i) => { const fakes = Array.from({ length: i ? rand.int(3) : 0 }, () => ({ c: rand.pick(['gelb', 'blau']), a: rand.range(0.7, 1.5), d: rand.range(0.35, 0.6) })); return { fakes, last: rand.range(0.9, 2.2) }; });
  const off = []; let i = -1, q = [], since = 0, on = 'rot', green = 0, rest = 0.6, msg = '', good = 0, over = false; const pop = pops();
  const total = () => Math.round((off.reduce((a, b) => a + b, 0) + (N - off.length) * 2000) / N);
  const begin = () => { i++; if (i >= N) { over = true; on = 'aus'; ctx.done(total()); return; } const p = plan[i]; q = [...p.fakes.flatMap((f) => [['rot', f.a], [f.c, f.d]]), ['rot', p.last], ['gruen', 2]]; since = 0; on = q[0][0]; msg = ''; };
  const settle = (ms, t) => { off.push(ms); msg = t; good = ms < 1000 ? 1 : 0; rest = 1.1; on = 'aus'; ctx.sfx(good ? 'good' : 'bad'); ctx.score(total(), off.length / N); };
  const hit = () => {
    if (over || rest > 0) return;
    if (on === 'gruen') { const ms = Math.round(performance.now() - green); settle(Math.min(2000, ms), `${ms} ms`); pop.add(ms < 280 ? 'Blitzschnell!' : ms < 400 ? 'Schnell!' : 'Gut', W / 2, 90, '#fff', 30); } else settle(1000, on === 'rot' ? 'Zu früh!' : 'Reingelegt!');
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    if (rest > 0) { rest -= dt; if (rest <= 0) begin(); } else if (!over) { since += dt; if (since > q[0][1]) { q.shift(); since = 0; if (!q.length) settle(2000, 'Verschlafen'); else { on = q[0][0]; if (on === 'gruen') green = performance.now(); } } }
    backdrop(g, v, '#3a2f73', '#1e1147');
    g.fillStyle = '#120a30'; rr(g, 60, 70, 240, 300, 46); g.fillStyle = '#2b2160'; rr(g, 70, 80, 220, 280, 38); g.fillStyle = '#120a30'; g.fillRect(166, 370, 28, v.y1 - 370);
    const c = LAMP[on];
    if (c) { const q2 = g.createRadialGradient(180, 220, 40, 180, 220, 230); q2.addColorStop(0, `${c}aa`); q2.addColorStop(1, `${c}00`); g.fillStyle = q2; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); }
    g.fillStyle = c || '#3b2f6d'; g.beginPath(); g.arc(180, 220, 92, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(152, 178, 34, 20, -0.6, 0, 7); g.fill();
    if (on === 'gruen') text(g, 'Jetzt!', 180, 222, 46, '#fff', INK); else if (msg) text(g, msg, 180, 222, 34, good ? '#fff' : '#ffb3ba', INK);
    for (let k = 0; k < N; k++) { const x = 180 + (k - 2) * 58; g.fillStyle = k < off.length ? (off[k] < 1000 ? '#1fc78a' : '#ef3340') : 'rgba(255,255,255,.18)'; rr(g, x - 25, 418, 50, 38, 10); if (k < off.length) text(g, off[k] < 1000 ? String(off[k]) : '✗', x, 438, 17, '#fff'); }
    text(g, over ? '' : 'Bei Grün tippen', 180, 490, 20, '#cfc6f5'); pop.draw(g, dt);
  }, { down: hit, key: (n, d) => n === 'tap' && d && hit() });
  return { stop: () => (over ? undefined : total()), destroy: p.destroy };
}

// ---------- Hindernisrennen ----------
export function hindernis(ctx) {
  const { rand } = ctx, W = 360, H = 520, GY = 380, LEN = 6100, X = 86, now = clock(ctx);
  const obs = []; for (let x = 520; x < LEN - 260;) { const k = rand.pick(['kiste', 'kiste', 'hoch', 'pfuetze', 'pfuetze']), w = { kiste: 34, hoch: 34, pfuetze: 84 }[k]; obs.push({ x, k, w, h: { kiste: 36, hoch: 66, pfuetze: 0 }[k], hit: false }); x += rand.range(210, 380) + w; }
  let x = ctx.part * LEN, y = 0, vy = 0, sp = 0, hold = false, safe = 0, trip = 0, end = 0, live = null, run = 0; const pop = pops(), tick = every(0.4);
  const press = () => { hold = true; if (y <= 0 && trip <= 0 && !end) { vy = 430; ctx.sfx('hop'); } };
  const p = pad(ctx, W, H, (g, dt, v) => {
    if (!end) {
      trip -= dt; safe -= dt; sp += ((trip > 0 ? 40 : 270) - sp) * Math.min(1, dt * (trip > 0 ? 9 : 1.9)); x += sp * dt; run += sp * dt;
      vy -= (hold && vy > 0 ? 760 : 1750) * dt; y = Math.max(0, y + vy * dt); if (y === 0 && vy < 0) vy = 0;
      for (const o of obs) if (!o.hit && safe <= 0 && x > o.x - 13 && x < o.x + o.w + (o.k === 'pfuetze' ? 0 : 13) && y < o.h + (o.k === 'pfuetze' ? 5 : -2)) { o.hit = true; trip = 0.75; safe = 1.5; sp = 30; ctx.sfx(o.k === 'pfuetze' ? 'wave' : 'bump'); pop.add(o.k === 'pfuetze' ? 'Platsch!' : 'Autsch!', X + 20, GY - 110, '#ff8f9a', 27); }
      if (tick(dt)) ctx.score(Math.round(now()), Math.min(0.99, x / LEN));
      if (x >= LEN) { end = Math.round(now()); ctx.sfx('win'); ctx.done(end); }
    }
    backdrop(g, v, '#79c7f2', '#dff3fb');
    const layer = (f, step, draw) => { for (let i = Math.floor((x * f + v.x0 - 80) / step); i * step < x * f + v.x1 + 80; i++) draw(i * step - x * f, i); };
    g.fillStyle = '#a9d8a4'; layer(0.18, 150, (px, i) => { g.beginPath(); g.ellipse(px, GY, 120, 70 + Math.abs(Math.sin(i * 3)) * 60, 0, 3.14, 6.29); g.fill(); });
    layer(0.45, 110, (px, i) => { const s = 0.8 + Math.abs(Math.sin(i * 7)) * 0.5; g.fillStyle = '#8a5a36'; g.fillRect(px - 5 * s, GY - 46 * s, 10 * s, 46 * s); g.fillStyle = i % 2 ? '#4f9e46' : '#62b04f'; g.beginPath(); g.arc(px, GY - 66 * s, 32 * s, 0, 7); g.arc(px - 20 * s, GY - 50 * s, 20 * s, 0, 7); g.arc(px + 20 * s, GY - 50 * s, 20 * s, 0, 7); g.fill(); });
    g.fillStyle = '#d9b27c'; g.fillRect(v.x0, GY, v.x1 - v.x0, v.y1 - GY); g.fillStyle = '#6fb84c'; g.fillRect(v.x0, GY - 6, v.x1 - v.x0, 14); g.fillStyle = 'rgba(120,80,40,.25)'; layer(1, 90, (px, i) => rr(g, px, GY + 30 + ((i * 37) % 60), 34, 7, 4));
    for (const o of obs) {
      const px = o.x - x + X; if (px < v.x0 - 120 || px > v.x1 + 40) continue;
      if (o.k === 'pfuetze') { g.fillStyle = '#3f9fce'; g.beginPath(); g.ellipse(px + o.w / 2, GY + 5, o.w / 2, 10, 0, 0, 7); g.fill(); g.fillStyle = '#a7def3'; g.beginPath(); g.ellipse(px + o.w / 2 - 8, GY + 2, o.w / 4, 3, 0, 0, 7); g.fill(); } else for (let k = 0; k < (o.k === 'hoch' ? 2 : 1); k++) { const yy = GY - 34 - k * 33; g.fillStyle = '#8a5a2c'; rr(g, px, yy, 34, 34, 4); g.fillStyle = '#c98f4e'; g.fillRect(px + 3, yy + 3, 28, 28); g.strokeStyle = '#8a5a2c'; g.lineWidth = 5; g.beginPath(); g.moveTo(px + 4, yy + 30); g.lineTo(px + 30, yy + 4); g.stroke(); }
    }
    const fx = LEN - x + X; if (fx < v.x1 + 60) { for (let i = 0; i < 10; i++) for (const k of [0, 1]) { g.fillStyle = (i + k) % 2 ? '#fff' : INK; g.fillRect(fx + k * 12, GY - 130 + i * 13, 12, 13); } }
    g.fillStyle = 'rgba(30,17,71,.22)'; g.beginPath(); g.ellipse(X, GY + 3, 19 - Math.min(9, y * 0.07), 5, 0, 0, 7); g.fill();
    if (safe <= 0 || Math.floor(safe * 12) % 2 === 0 || trip > 0) figure(g, ctx, ctx.me, X, GY - y - (y > 0 ? 0 : Math.abs(Math.sin(run * 0.045)) * 7), 1.12, trip > 0 ? Math.sin(trip * 22) * 0.4 : y > 0 ? -0.1 : Math.sin(run * 0.045) * 0.09, y > 0 ? 1.08 : 1);
    raceline(g, ctx, live, x / LEN, 34, 326, 30); pop.draw(g, dt);
    if (x < 260) text(g, 'Tippen zum Springen', 180, 470, 20, INK);
  }, { down: press, up: () => { hold = false; }, key: (n, d) => { if (n === 'tap' || n === 'up') d ? press() : (hold = false); } });
  return { live: (l) => { live = l; }, stop: () => (end ? undefined : unfinished(x / LEN)), destroy: p.destroy };
}

// ---------- Gedächtnisspiel ----------
export function gedaechtnis(ctx) {
  const { rand, players } = ctx, W = 360, H = 500, cols = ['#ef3340', '#2b6bf3', '#ffb800', '#1fa84a', '#9333ea', '#ff7a1a', '#f0439b', '#0fb5ae'];
  let cards = [], open = [], show = 0, lock = 0, found = ctx.had, field = 0; const pop = pops();
  const deal = () => {
    const pairs = field++ ? 8 : 6, C = pairs > 6 ? 4 : 3, R = 4, w = C === 4 ? 78 : 96, hh = 108;
    const pool = [...rand.shuffle(players).map((p) => ({ im: ctx.img(p.id), c: ctx.color(p.id) })), ...Array.from({ length: 8 }, (_, i) => ({ im: decoy(`paar${field}${i}${rand()}`, cols[(i * 3 + field) % 8]), c: cols[(i * 3 + field) % 8] }))].slice(0, pairs);
    cards = rand.shuffle(pool.flatMap((q, i) => [{ q, i }, { q, i }])).map((c, k) => ({ ...c, x: W / 2 + ((k % C) - (C - 1) / 2) * (w + 8), y: 62 + hh / 2 + Math.floor(k / C) * (hh + 6) - 8, w, h: hh, f: 0, up: true, gone: 0, d: k * 0.03 }));
    void R; show = 1.5 + pairs * 0.12; open = [];
  };
  deal();
  const tap = (at) => {
    if (show > 0 || lock > 0) return;
    const c = cards.find((k) => !k.gone && !k.up && Math.abs(k.x - at.x) < k.w / 2 && Math.abs(k.y - at.y) < k.h / 2); if (!c) return;
    c.up = true; open.push(c); ctx.sfx('tap');
    if (open.length < 2) return;
    if (open[0].i === open[1].i) { const pair = open; open = []; found++; ctx.sfx('good'); pop.add('+1', at.x, at.y, '#ffc21a', 34); for (const k of pair) k.gone = 0.001; ctx.score(found, Math.min(1, found / 16)); if (cards.every((k) => k.gone)) lock = 0.6; } else lock = 0.75;
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    backdrop(g, v, '#2f7a5a', '#1d5540');
    if (show > 0) { show -= dt; if (show <= 0) { for (const c of cards) c.up = false; ctx.sfx('whoosh'); } }
    if (lock > 0) { lock -= dt; if (lock <= 0) { if (cards.every((k) => k.gone)) deal(); else { for (const c of open) c.up = false; open = []; } } }
    text(g, show > 0 ? 'Gut merken!' : `Paare: ${found}`, W / 2, 28, 24, '#fff', INK);
    for (const c of cards) {
      c.f += ((c.up ? 1 : 0) - c.f) * Math.min(1, dt * 14); if (c.gone) { c.gone += dt * 3; if (c.gone > 1) continue; }
      const s = Math.abs(c.f * 2 - 1), k = c.gone ? 1 - c.gone : 1;
      g.save(); g.translate(c.x, c.y); g.scale(Math.max(0.03, s) * k, k); g.fillStyle = 'rgba(0,0,0,.22)'; rr(g, -c.w / 2 + 2, -c.h / 2 + 4, c.w, c.h, 11); g.fillStyle = '#fff'; rr(g, -c.w / 2, -c.h / 2, c.w, c.h, 11);
      if (c.f > 0.5) disc(g, c.q.im, 0, 0, c.w * 0.38, c.q.c, 0.13); else { g.fillStyle = '#9333ea'; rr(g, -c.w / 2 + 5, -c.h / 2 + 5, c.w - 10, c.h - 10, 7); g.fillStyle = '#ffc21a'; g.beginPath(); for (const [a, b] of [[-20, 13], [-23, -11], [-10, -1], [0, -17], [10, -1], [23, -11], [20, 13]]) g.lineTo(a, b); g.fill(); }
      g.restore();
    }
    pop.draw(g, dt);
  }, { down: tap });
  return { stop: () => found, destroy: p.destroy };
}

// ---------- Balance-Spiel ----------
export function balance(ctx) {
  const { rand } = ctx, W = 360, H = 520, gust = Array.from({ length: 40 }, () => rand.range(-1, 1)), cols = ['#ef3340', '#2b6bf3', '#ffc21a', '#1fc78a', '#f0439b', '#ff7a1a', '#9333ea'];
  let t = ctx.late / 1000, a = 0.02, va = 0, push = 0, score = ctx.had, down = 0, drop = null, lean = 0; const fingers = new Map(), tick = every(0.5), pop = pops();
  const steer = () => { push = [...fingers.values()].at(-1) ?? 0; };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; const i = Math.floor(t / 1.6), f = (t / 1.6) % 1, wind = (gust[i % 40] * (1 - f) + gust[(i + 1) % 40] * f) * (0.35 + Math.min(1.7, t / 19));
    if (down > 0) { down -= dt; if (down <= 0) { a = 0; va = 0; drop = null; } } else {
      va += (a * 5.2 + wind * 1.25 + push * 5.4) * dt; va *= 1 - dt * 0.55; a += va * dt; score = Math.min(420, score + dt * 10 * (Math.abs(a) < 0.18 ? 1 : 0.6));
      if (Math.abs(a) > 0.85) { down = 1.7; ctx.sfx('boom'); pop.add('Klirr!', W / 2, 170, '#ff8f9a', 40); drop = cols.map((c, k) => ({ c, x: Math.sin(a) * (120 + k * 13), y: -Math.cos(a) * (120 + k * 13), vx: Math.sign(a) * (60 + k * 22), vy: -40 - k * 12, r: a })); }
    }
    if (tick(dt)) ctx.score(Math.round(score), Math.min(1, t / 40));
    backdrop(g, v, '#7a3fd0', '#f07ab0'); g.fillStyle = 'rgba(255,255,255,.1)'; for (let k = 0; k < 12; k++) { g.beginPath(); g.moveTo(W / 2, 470); g.arc(W / 2, 470, 700, k * 0.5236 + t * 0.05, k * 0.5236 + 0.26 + t * 0.05); g.fill(); }
    g.fillStyle = '#4a2a80'; g.beginPath(); g.ellipse(W / 2, 480, 190, 34, 0, 0, 7); g.fill(); g.fillStyle = '#ffc21a'; g.beginPath(); g.ellipse(W / 2, 470, 176, 27, 0, 0, 7); g.fill();
    lean += (push * 0.16 - lean) * Math.min(1, dt * 10); const hx = W / 2 + push * 10, hy = 396; figure(g, ctx, ctx.me, W / 2, 470, 1.7, lean);
    g.save(); g.translate(hx, hy - 46); g.rotate(down > 0 ? 0 : a); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -114); g.stroke();
    if (!drop) cols.forEach((c, k) => { g.fillStyle = shade(c, -0.25); g.beginPath(); g.ellipse(Math.sin(a * 2.5) * k * 2.4, -117 - k * 13, 44 - k * 3.4, 10, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(Math.sin(a * 2.5) * k * 2.4, -121 - k * 13, 44 - k * 3.4, 8, 0, 0, 7); g.fill(); }); g.restore();
    if (drop) for (const q of drop) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += dt * 6; g.save(); g.translate(hx + q.x, hy - 46 + q.y); g.rotate(q.r); g.fillStyle = q.c; g.beginPath(); g.ellipse(0, 0, 32, 8, 0, 0, 7); g.fill(); g.restore(); }
    // Windsack
    text(g, 'Wind', 306, 86, 17, '#fff'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(306 - wind * 24, 112); g.lineTo(306 + wind * 24, 112); g.stroke(); if (Math.abs(wind) > 0.12) { const s = Math.sign(wind), e = 306 + wind * 24; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(e + s * 13, 112); g.lineTo(e, 102); g.lineTo(e, 122); g.fill(); }
    for (const s of [-1, 1]) { g.globalAlpha = push === s ? 0.95 : 0.5; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2 + s * 160, 300); g.lineTo(W / 2 + s * 128, 272); g.lineTo(W / 2 + s * 128, 328); g.fill(); g.globalAlpha = 1; }
    text(g, String(Math.round(score)), W / 2, 44, 46, '#fff', INK); pop.draw(g, dt);
  }, { down: (q, id) => { fingers.set(id, q.x < W / 2 ? -1 : 1); steer(); }, up: (_, id) => { fingers.delete(id); steer(); }, key: (n, d) => { const s = { left: -1, right: 1 }[n]; if (s) { if (d) fingers.set(n, s); else fingers.delete(n); steer(); } } });
  return { stop: () => Math.round(score), destroy: p.destroy };
}

// ---------- Ballonplatzen ----------
export function ballon(ctx) {
  const { rand } = ctx, W = 360, H = 520, cols = ['#ef3340', '#2b6bf3', '#ffc21a', '#1fc78a', '#f0439b', '#9333ea'], list = [];
  // Der Ablauf steht vorher fest, damit alle dieselben Ballons bekommen.
  const plan = []; for (let at = 0.2, i = 0; at < 34; i++) { const bomb = i > 3 && rand() < 0.17, r = bomb ? 31 : rand.pick([42, 42, 33, 33, 25]); plan.push({ at, bomb, r, x: rand.range(44, W - 44), v: rand.range(92, 128) + at * 3.4 + (45 - r) * 2.2, c: rand.pick(cols), s: rand() * 6 }); at += rand.range(0.34, 0.62) - at * 0.005; }
  let t = ctx.late / 1000, score = ctx.had, bits = [], shake = 0; const pop = pops();
  while (plan.length && plan[0].at < t - 1) plan.shift();
  const tap = (q) => {
    const b = list.filter((o) => Math.hypot(o.px - q.x, (o.y - q.y) * 0.85) < o.r * 1.18).at(-1); if (!b) return;
    list.splice(list.indexOf(b), 1); const pts = b.bomb ? -5 : b.r > 40 ? 1 : b.r > 30 ? 2 : 3; score += pts;
    for (let i = 0; i < 12; i++) bits.push({ x: b.px, y: b.y, a: i * 0.52, t: 0, c: b.bomb ? '#ff7a1a' : b.c });
    if (b.bomb) shake = 0.3; ctx.sfx(b.bomb ? 'boom' : 'plopp'); pop.add(pts > 0 ? `+${pts}` : '−5', b.px, b.y, pts > 0 ? '#ffc21a' : '#ff8f9a'); ctx.score(score, Math.min(1, t / 35));
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; shake = Math.max(0, shake - dt); while (plan.length && plan[0].at < t) list.push({ ...plan.shift(), y: v.y1 + 50 });
    backdrop(g, v, '#4aa8ec', '#c9ecfb'); g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 5; i++) { const x = ((i * 97 + t * 9) % 480) - 60, y = 60 + i * 84; g.beginPath(); g.arc(x, y, 20, 0, 7); g.arc(x + 23, y - 9, 25, 0, 7); g.arc(x + 48, y, 18, 0, 7); g.fill(); }
    g.save(); if (shake) g.translate(Math.sin(t * 90) * shake * 20, 0);
    for (const o of [...list]) {
      o.y -= o.v * dt; o.px = o.x + Math.sin(t * 1.7 + o.s) * 16; if (o.y < v.y0 - 60) { list.splice(list.indexOf(o), 1); continue; }
      g.strokeStyle = 'rgba(30,17,71,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(o.px, o.y + o.r); g.quadraticCurveTo(o.px + 8 * Math.sin(t * 3 + o.s), o.y + o.r + 20, o.px, o.y + o.r + 40); g.stroke();
      g.fillStyle = o.bomb ? '#2b2440' : o.c; g.beginPath(); g.ellipse(o.px, o.y, o.r * (o.bomb ? 1 : 0.88), o.r, 0, 0, 7); g.fill(); if (!o.bomb) { g.beginPath(); g.moveTo(o.px, o.y + o.r - 3); g.lineTo(o.px - 6, o.y + o.r + 7); g.lineTo(o.px + 6, o.y + o.r + 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(o.px - o.r * 0.32, o.y - o.r * 0.42, o.r * 0.2, o.r * 0.32, 0.5, 0, 7); g.fill();
      if (o.bomb) { g.strokeStyle = '#c98f4e'; g.lineWidth = 4; g.beginPath(); g.moveTo(o.px + 12, o.y - 26); g.quadraticCurveTo(o.px + 18, o.y - 46, o.px + 32, o.y - 42); g.stroke(); g.fillStyle = Math.sin(t * 30) > 0 ? '#ffc21a' : '#ff7a1a'; g.beginPath(); g.arc(o.px + 33, o.y - 42, 6, 0, 7); g.fill(); text(g, '−5', o.px, o.y + 2, 21, '#fff'); }
    }
    bits = bits.filter((b) => (b.t += dt) < 0.35); for (const b of bits) { const d = 20 + b.t * 190; g.globalAlpha = 1 - b.t / 0.35; g.fillStyle = b.c; g.beginPath(); g.arc(b.x + Math.cos(b.a) * d, b.y + Math.sin(b.a) * d, 5, 0, 7); g.fill(); } g.globalAlpha = 1; g.restore();
    text(g, String(score), W / 2, Math.max(v.y0 + 34, 34), 44, '#fff', INK); pop.draw(g, dt);
  }, { down: tap });
  return { stop: () => score, destroy: p.destroy };
}

// ---------- Plattform-Springen ----------
export function plattform(ctx) {
  const { rand } = ctx, W = 360, H = 560, M = 26, plats = [{ x: 180, y: 0, w: 360, k: 'fest' }];
  for (let y = 78, x = 180, i = 0; i < 260; i++) { x = rand.range(Math.max(48, x - 140), Math.min(W - 48, x + 140)); const lv = Math.min(1, i / 90), r = rand(); plats.push({ x, y, w: 84 - lv * 26, k: r < 0.16 + lv * 0.16 ? 'riss' : r < 0.26 + lv * 0.24 ? 'fahrt' : r > 0.95 ? 'feder' : 'fest', s: rand() * 6 }); y += rand.range(62, 84) + lv * 22; }
  let t = 0, best = ctx.had, x = 180, y = ctx.had * M, vx = 0, vy = 700, cam = y - 160, dir = 0, safe = plats[0], fall = 0, sq = 1, live = null; const fingers = new Map(), pop = pops(), tick = every(0.5);
  if (y > 0) safe = plats.filter((q) => q.y <= y && q.k !== 'riss').at(-1);
  const steer = () => { dir = [...fingers.values()].at(-1) ?? 0; }, at = (q) => q.x + (q.k === 'fahrt' ? Math.sin(t * 1.3 + q.s) * Math.min(60, 176 - Math.abs(q.x - 180) - q.w / 2) : 0);
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt;
    if (fall > 0) { fall -= dt; if (fall <= 0) { x = at(safe); y = safe.y + 4; vy = 640; vx = 0; } } else {
      vx += (dir * 330 - vx) * Math.min(1, dt * 7); x += vx * dt; if (x < -16) x = W + 16; if (x > W + 16) x = -16;
      const py = y; vy -= 1350 * dt; y += vy * dt; sq += (1 - sq) * Math.min(1, dt * 8);
      if (vy < 0) for (const q of plats) if (!q.gone && py >= q.y && y <= q.y && Math.abs(at(q) - x) < q.w / 2 + 11) { y = q.y; vy = q.k === 'feder' ? 1050 : 640; sq = 0.75; ctx.sfx(q.k === 'feder' ? 'whoosh' : 'hop'); if (q.k === 'riss') q.gone = 0.001; else safe = q; break; }
      const m = Math.floor(y / M); if (m > best) best = m; if (tick(dt)) ctx.score(best, Math.min(1, best / 220));
      if (y < cam - 40) { fall = 0.9; ctx.sfx('lose'); pop.add('Ups!', W / 2, 260, '#ff8f9a', 42); }
    }
    cam += (Math.max(cam, y - 210) - cam) * Math.min(1, dt * 6); if (fall > 0) cam += (safe.y - 170 - cam) * Math.min(1, dt * 5);
    const Y = (q) => H - 30 - (q - cam), hi = Math.min(1, cam / 5200); backdrop(g, v, hi < 0.5 ? '#58b4ee' : '#2b2a7a', hi < 0.5 ? '#d9f1fb' : '#7a6fd8');
    g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = Math.floor((cam * 0.4) / 130); i < (cam * 0.4 + 700) / 130; i++) { const cx = 40 + ((i * 137) % 290), cy = H - (i * 130 - cam * 0.4); g.beginPath(); g.arc(cx, cy, 18, 0, 7); g.arc(cx + 22, cy - 8, 23, 0, 7); g.arc(cx + 45, cy, 16, 0, 7); g.fill(); }
    for (const q of plats) {
      const yy = Y(q.y); if (yy < v.y0 - 20 || yy > v.y1 + 60) continue; if (q.gone) { q.gone += dt * 2.4; if (q.gone > 1) continue; }
      const px = at(q); g.save(); g.translate(px, yy + (q.gone || 0) * 60); g.rotate((q.gone || 0) * 0.5); g.globalAlpha = 1 - (q.gone || 0);
      g.fillStyle = { fest: '#3f8f3a', riss: '#8a6a4a', fahrt: '#2b6bf3', feder: '#3f8f3a' }[q.k]; rr(g, -q.w / 2, 0, q.w, 16, 7); g.fillStyle = { fest: '#74c947', riss: '#c9a27a', fahrt: '#6fb4ff', feder: '#74c947' }[q.k]; rr(g, -q.w / 2, 0, q.w, 9, 5);
      if (q.k === 'riss') { g.strokeStyle = '#5a3f28'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-6, 0); g.lineTo(1, 6); g.lineTo(-4, 10); g.lineTo(3, 16); g.stroke(); } if (q.k === 'feder') { g.strokeStyle = '#ef3340'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(i % 2 ? 8 : -8, -i * 4); g.stroke(); g.fillStyle = '#ffc21a'; rr(g, -13, -22, 26, 6, 3); } g.restore();
    }
    if (live) for (const o of ctx.players) { const l = live[o.id]; if (o.id !== ctx.me && l?.s) { const yy = Y(l.s * M); if (yy > v.y0 && yy < v.y1) { g.globalAlpha = 0.75; disc(g, ctx.img(o.id), 16, yy, 11, ctx.color(o.id), 0.25); g.globalAlpha = 1; } } }
    if (fall <= 0) figure(g, ctx, ctx.me, x, Y(y), 1, vx * 0.0006, sq); g.fillStyle = 'rgba(30,17,71,.4)'; rr(g, 118, 16, 124, 46, 23); text(g, `${best} m`, 180, 40, 28, '#fff'); pop.draw(g, dt);
    if (t < 3) for (const s of [-1, 1]) { g.fillStyle = 'rgba(30,17,71,.5)'; g.beginPath(); g.moveTo(180 + s * 160, 380); g.lineTo(180 + s * 126, 352); g.lineTo(180 + s * 126, 408); g.fill(); }
  }, { down: (q, id) => { fingers.set(id, q.x < W / 2 ? -1 : 1); steer(); }, move: (q, id) => { fingers.set(id, q.x < W / 2 ? -1 : 1); steer(); }, up: (_, id) => { fingers.delete(id); steer(); }, key: (n, d) => { const s = { left: -1, right: 1 }[n]; if (s) { if (d) fingers.set(n, s); else fingers.delete(n); steer(); } } });
  return { live: (l) => { live = l; }, stop: () => best, destroy: p.destroy };
}

// ---------- Rhythmusspiel ----------
export function rhythmus(ctx) {
  const { rand } = ctx, W = 360, H = 540, LY = 440, BEAT = 0.5, cols = ['#ef3340', '#ffc21a', '#2b9cf3'], X = [66, 180, 294], tone = [0, 4, 7], root = [262, 262, 349, 392], now = clock(ctx), notes = [];
  for (let b = 4, last = 1; b < 70; b++) { const hard = Math.min(1, b / 50); if (b % 8 === 7 && rand() < 0.6) continue; let l = rand.int(3); if (l === last && rand() < 0.5) l = (l + 1) % 3; last = l; notes.push({ b, l }); if (rand() < 0.18 + hard * 0.34) notes.push({ b: b + 0.5, l: (l + 1 + rand.int(2)) % 3 }); else if (rand() < hard * 0.22) notes.push({ b, l: (l + 1) % 3 }); }
  let score = ctx.had, combo = 0, beat = -1; const glow = [0, 0, 0], pop = pops(), t0 = () => now() / 1000;
  const hit = (l) => {
    const t = t0(); glow[l] = 1; const n = notes.filter((o) => !o.done && o.l === l).sort((a, b) => Math.abs(a.b * BEAT - t) - Math.abs(b.b * BEAT - t))[0], d = n ? Math.abs(n.b * BEAT - t) : 9;
    if (d > 0.17) { combo = 0; ctx.sfx('bad'); return; }
    n.done = 1; combo++; const pts = (d < 0.07 ? 2 : 1) + Math.min(2, Math.floor(combo / 10)); score += pts; ctx.note(root[Math.floor(n.b / 4) % 4] * 2 ** (tone[l] / 12) * 2, 0.24); pop.add(d < 0.07 ? 'Genau!' : 'Gut', X[l], LY - 50, d < 0.07 ? '#ffc21a' : '#fff', 23); ctx.score(score, Math.min(1, t / 36));
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    const t = t0(); if (Math.floor(t / BEAT) !== beat) { beat = Math.floor(t / BEAT); if (beat % 4 === 0) ctx.sfx('bump'); else ctx.sfx('tick'); }
    backdrop(g, v, '#2a1a5e', '#6a2f9a'); const beatf = 1 - ((t / BEAT) % 1);
    X.forEach((x, l) => { glow[l] = Math.max(0, glow[l] - dt * 4); g.fillStyle = `rgba(255,255,255,${0.07 + glow[l] * 0.2})`; g.fillRect(x - 52, v.y0, 104, v.y1 - v.y0); });
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(v.x0, LY - 2, v.x1 - v.x0, 4);
    X.forEach((x, l) => { g.lineWidth = 6; g.strokeStyle = cols[l]; g.fillStyle = `rgba(20,10,50,${0.6 - glow[l] * 0.4})`; g.beginPath(); g.arc(x, LY, 40 + beatf * 3 + glow[l] * 6, 0, 7); g.fill(); g.stroke(); });
    for (const n of notes) { const d = n.b * BEAT - t; if (n.done || d > 1.7 || d < -0.4) continue; if (d < -0.17 && !n.miss) { n.miss = true; combo = 0; } const y = LY - d * 262; g.globalAlpha = n.miss ? 0.3 : 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(X[n.l], y, 34, 0, 7); g.fill(); g.fillStyle = cols[n.l]; g.beginPath(); g.arc(X[n.l], y, 28, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(X[n.l] - 9, y - 11, 10, 6, -0.6, 0, 7); g.fill(); g.globalAlpha = 1; }
    text(g, String(score), W / 2, 40, 44, '#fff', INK); if (combo > 4) text(g, `Serie ${combo}`, W / 2, 82, 21, '#ffc21a', INK); if (t < 2.4) text(g, 'Auf der Linie tippen', W / 2, 240, 22, '#fff', INK); pop.draw(g, dt);
  }, { down: (q) => hit(q.x < 123 ? 0 : q.x < 237 ? 1 : 2), key: (n, d) => { const l = { left: 0, down: 1, tap: 1, up: 1, right: 2 }[n]; if (d && l !== undefined) hit(l); } });
  return { stop: () => score, destroy: p.destroy };
}

// ---------- Eisschollen-Springen ----------
export function eisschollen(ctx) {
  const { rand } = ctx, W = 360, H = 540, R = 74, rows = Array.from({ length: 100 }, (_, i) => { const lv = Math.min(1, i / 40); return i % 10 === 0 ? { land: true } : { w: 104 - lv * 40 + rand.range(-8, 8), amp: rand.range(56, 118), v: (0.8 + lv * 1 + rand() * 0.5) * (rand() < 0.5 ? -1 : 1), s: rand() * 6.28 }; });
  let t = ctx.late / 1000, row = Math.max(0, ctx.had), best = ctx.had, x = 180, off = 0, cam = row, hop = null, wet = 0, sq = 1; const pop = pops();
  const at = (r, tt = t) => 180 + (rows[r].land ? 0 : Math.sin(tt * rows[r].v + rows[r].s) * rows[r].amp);
  const go = () => { if (hop || wet > 0 || row >= 99) return; hop = { t: 0, x, to: row + 1 }; ctx.sfx('hop'); };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; sq += (1 - sq) * Math.min(1, dt * 9);
    if (hop) {
      hop.t += dt / 0.3;
      if (hop.t >= 1) { const r = rows[hop.to]; row = hop.to; x = hop.x; hop = null; sq = 0.8; if (r.land || Math.abs(x - at(row)) < r.w / 2 + 6) { off = x - at(row); if (row > best) { best = row; ctx.score(best, Math.min(1, best / 34)); if (r.land) { pop.add('Festes Eis!', 180, 250, '#fff', 28); ctx.sfx('good'); } } } else { wet = 0.9; ctx.sfx('wave'); pop.add('Platsch!', clamp(x, 70, 290), 300, '#bfe9f7', 34); } }
    } else if (wet > 0) { wet -= dt; if (wet <= 0) { row = Math.max(0, row - 3); x = at(row); off = 0; } } else x = clamp(at(row) + off, -30, 390);
    cam += (row + (hop ? hop.t : 0) - cam) * Math.min(1, dt * 7); const Y = (r) => 420 - (r - cam) * R; backdrop(g, v, '#1d6f94', '#2f97bd');
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 4; for (let i = 0; i < 16; i++) { const yy = ((i * 61 + cam * R) % 640) - 40, xx = ((i * 113) % 340) + Math.sin(t + i) * 12; g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + 16, yy - 6, xx + 32, yy); g.stroke(); }
    for (let r = Math.min(99, Math.ceil(cam + 7)); r >= Math.max(0, Math.floor(cam - 3)); r--) {
      const q = rows[r], yy = Y(r), fx = at(r); if (q.land) { g.fillStyle = '#8fc3dd'; g.fillRect(v.x0, yy - 22, v.x1 - v.x0, 60); g.fillStyle = '#f4fbff'; g.fillRect(v.x0, yy - 28, v.x1 - v.x0, 54); if (r) text(g, String(r), v.x0 + 34, yy, 24, '#8fb8d0'); continue; }
      g.fillStyle = '#7fb6d2'; rr(g, fx - q.w / 2, yy - 14, q.w, 42, 15); g.fillStyle = '#f1faff'; rr(g, fx - q.w / 2, yy - 20, q.w, 40, 15); g.fillStyle = 'rgba(140,190,220,.5)'; rr(g, fx - q.w / 4, yy - 6, q.w / 3, 6, 3);
    }
    const f = hop ? hop.t : 0, px = hop ? hop.x : x, py = Y(row + f) + 6 - Math.sin(f * 3.14) * 34; if (wet <= 0) { g.fillStyle = 'rgba(30,17,71,.25)'; g.beginPath(); g.ellipse(px, Y(row + f) + 7, 19, 6, 0, 0, 7); g.fill(); figure(g, ctx, ctx.me, px, py, 0.98, 0, hop ? 1.1 : sq); } else { g.strokeStyle = '#fff'; g.lineWidth = 4; for (const k of [0, 0.3]) { const w = (1 - wet / 0.9 + k) % 1; g.globalAlpha = 1 - w; g.beginPath(); g.ellipse(x, Y(row), 14 + w * 44, 6 + w * 18, 0, 0, 7); g.stroke(); } g.globalAlpha = 1; }
    g.fillStyle = 'rgba(30,17,71,.45)'; rr(g, 128, 16, 104, 48, 24); text(g, String(best), 180, 41, 32, '#fff'); pop.draw(g, dt);
  }, { down: go, key: (n, d) => d && (n === 'tap' || n === 'up') && go() });
  return { stop: () => best, destroy: p.destroy };
}
