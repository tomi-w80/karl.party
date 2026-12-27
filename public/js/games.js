// Solo-Minispiele: laufen auf jedem Handy lokal, alle bekommen denselben Startwert.
// Jedes Spiel bekommt `ctx` und liefert { stop() → Endstand, destroy(), live?(daten) }.
import { h } from './ui.js';
import { drawFace, INK, shade } from './art.js';

/** Zeichenfläche mit festen Spielkoordinaten, passt sich an jede Handygröße an. */
function board(el, W, H, draw) {
  const cv = h('canvas.game-cv'), g = cv.getContext('2d');
  el.append(cv);
  let raf, last = 0, k = 1, ox = 0, oy = 0;
  const fit = () => {
    const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    k = Math.min(r.width / W, r.height / H); ox = (r.width - W * k) / 2; oy = (r.height - H * k) / 2;
    b.view = { x0: -ox / k, x1: W + ox / k, y0: -oy / k, y1: H + oy / k };
    g.dpr = dpr;
  };
  const b = { g, cv, view: null, at: (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / k, y: (e.clientY - r.top - oy) / k }; } };
  const loop = (t) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(k * g.dpr, 0, 0, k * g.dpr, ox * g.dpr, oy * g.dpr);
    draw(g, dt, b.view);
  };
  const ro = new ResizeObserver(fit); ro.observe(el); fit();
  raf = requestAnimationFrame(loop);
  b.destroy = () => { cancelAnimationFrame(raf); ro.disconnect(); cv.remove(); };
  return b;
}
function disc(g, img, x, y, r, rim = '#fff', w = 0.12) {
  g.fillStyle = rim; g.beginPath(); g.arc(x, y, r * (1 + w), 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(img, x - r, y - r, r * 2, r * 2); g.restore();
}
function decoy(seed, color) { const c = document.createElement('canvas'); c.width = c.height = 128; drawFace(c.getContext('2d'), 128, seed, color); return c; }
const text = (g, s, x, y, size, color, stroke) => {
  g.font = `400 ${size}px Chango, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (stroke) { g.lineJoin = 'round'; g.lineWidth = size * 0.24; g.strokeStyle = stroke; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
};
const rr = (g, x, y, w, hh, r) => { g.beginPath(); g.roundRect(x, y, w, hh, r); g.fill(); };
const komma = (n, d) => n.toFixed(d).replace('.', ',');

// ---------- Geisterfoto ----------
function geisterfoto(ctx) {
  const { el, rand, players, img } = ctx, W = 360, H = 520, FX = W / 2, FY = 205, FS = 100, FILM = 8, END = 39;
  const area = h('div.fill'); el.append(area);
  // Alle bekommen dieselben Erscheinungen. Jede dritte bis vierte ist Karl im Nachthemd.
  const karl = new Image(); karl.src = ctx.karl;
  const order = rand.shuffle(players), list = []; let at = 2.2, sinceKarl = 0;
  for (let i = 0; at < END - 1; i++) {
    const k = i > 1 && (sinceKarl >= 3 || rand() < 0.28); sinceKarl = k ? 0 : sinceKarl + 1;
    const a = rand() * 6.28, quick = Math.min(1, i / 11), off = i < 2 ? 0 : rand.range(-22, 22);
    list.push({ k, who: order[i % order.length], tm: at, vx: Math.cos(a) * (55 + quick * 75), vy: Math.sin(a) * (26 + quick * 40), ox: off, oy: off * 0.6, w: 0.62 - quick * 0.26, s: rand.range(0.92, 1.12), hue: i, got: false });
    at += rand.range(2.1, 3.1) - quick * 0.55;
  }
  let t = ctx.late / 1000, score = ctx.had, used = Math.min(FILM, Math.round(ctx.part * FILM)), flash = 0, wait = 0, prints = [], over = used >= FILM;
  const glow = (o) => Math.exp(-(((t - o.tm) / o.w) ** 2)), pos = (o) => { const d = t - o.tm; return [FX + o.ox + o.vx * d, FY + o.oy + o.vy * d + Math.sin(t * 2.2 + o.hue) * 7]; };
  const value = (o) => { const [x, y] = pos(o); return glow(o) * Math.max(0, 1 - Math.max(0, Math.hypot(x - FX, y - FY) - 12) / (FS * 0.95)); };
  const spook = (g, o, x, y, a, s) => {
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = a;
    if (a > 0.3) { const gl = g.createRadialGradient(0, 0, 20, 0, 0, 112); gl.addColorStop(0, `rgba(170,200,255,${(a * 0.5).toFixed(3)})`); gl.addColorStop(1, 'rgba(170,200,255,0)'); g.fillStyle = gl; g.fillRect(-115, -115, 230, 230); }
    const sway = Math.sin(t * 3 + o.hue) * 5; g.fillStyle = o.k ? '#f3e7d2' : '#e3ecff'; g.beginPath(); g.moveTo(-44, -8); g.bezierCurveTo(-44, -78, 44, -78, 44, -8); g.lineTo(52 + sway, 72);
    for (let i = 0; i < 5; i++) { const x0 = 52 - i * 21 + sway; g.quadraticCurveTo(x0 - 5, 88 + Math.sin(t * 5 + i) * 5, x0 - 10.5, 72); g.quadraticCurveTo(x0 - 15, 60, x0 - 21, 72); } g.closePath(); g.fill();
    g.fillStyle = 'rgba(70,80,140,.16)'; g.beginPath(); g.ellipse(-24, 40, 5, 34, 0.1, 0, 7); g.ellipse(18, 44, 6, 32, -0.1, 0, 7); g.fill();
    if (o.k) { if (karl.complete && karl.naturalWidth) g.drawImage(karl, -40, -70, 80, 83); g.fillStyle = '#c9333a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 26 + i * 15, 3.4, 0, 7); g.fill(); } } else disc(g, img(o.who.id), 0, -16, 30, '#ffffff', 0.08);
    g.restore();
  };
  const room = (g, v) => {
    const vw = v.x1 - v.x0, vh = v.y1 - v.y0; g.fillStyle = '#332c57'; g.fillRect(v.x0, v.y0, vw, vh);
    g.fillStyle = '#3b3363'; for (let x = Math.floor(v.x0 / 36) * 36; x < v.x1; x += 36) g.fillRect(x, v.y0, 18, vh);
    // Fenster mit Mond
    g.fillStyle = '#1d1838'; g.beginPath(); g.moveTo(22, 200); g.lineTo(22, 92); g.quadraticCurveTo(68, 30, 114, 92); g.lineTo(114, 200); g.fill(); g.fillStyle = '#5a6bb8'; g.beginPath(); g.moveTo(30, 192); g.lineTo(30, 96); g.quadraticCurveTo(68, 44, 106, 96); g.lineTo(106, 192); g.fill();
    g.fillStyle = '#f4f1dc'; g.beginPath(); g.arc(82, 98, 14, 0, 7); g.fill(); g.fillStyle = '#1d1838'; g.fillRect(66, 60, 4, 134); g.fillRect(30, 134, 76, 4);
    // Ahnenbild
    g.fillStyle = '#b8863a'; rr(g, 252, 74, 78, 98, 5); g.fillStyle = '#1f1a3a'; g.fillRect(260, 82, 62, 82); g.fillStyle = '#6a5f94'; g.beginPath(); g.ellipse(291, 160, 24, 26, 0, 3.14, 6.29); g.arc(291, 116, 14, 0, 7); g.fill(); g.fillStyle = '#fff'; const e = Math.sin(t * 0.8) * 2.4; g.fillRect(284 + e, 113, 3, 4); g.fillRect(295 + e, 113, 3, 4);
    // Täfelung, Kommode, Kerzen
    g.fillStyle = '#241e44'; g.fillRect(v.x0, 330, vw, v.y1 - 330); g.fillStyle = '#463c72'; g.fillRect(v.x0, 324, vw, 9); g.strokeStyle = '#352c5c'; g.lineWidth = 3; for (let x = Math.floor(v.x0 / 60) * 60 + 6; x < v.x1; x += 60) g.strokeRect(x, 346, 48, v.y1 - 360);
    for (const [x, hh] of [[18, 34], [336, 44], [318, 28]]) { const f = 0.8 + Math.sin(t * 11 + x) * 0.12; const gl = g.createRadialGradient(x, 318 - hh, 3, x, 318 - hh, 60); gl.addColorStop(0, `rgba(255,180,90,${0.5 * f})`); gl.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = gl; g.fillRect(x - 60, 258 - hh, 120, 120); g.fillStyle = '#efe6d2'; g.fillRect(x - 5, 326 - hh, 10, hh); g.fillStyle = '#ffc65a'; g.beginPath(); g.ellipse(x, 317 - hh, 4, 9 * f, 0, 0, 7); g.fill(); }
  };
  const shoot = () => {
    if (over || wait > 0 || t > END) return;
    let best = null, bv = 0; for (const o of list) if (!o.got) { const q = value(o); if (q > bv) { bv = q; best = o; } }
    used++; wait = 0.55; flash = 1; let pts = 0, word = 'Nichts drauf';
    if (best && bv > 0.12) { best.got = true; if (best.k) { pts = -5; word = 'Das war Karl!'; } else { pts = Math.max(1, Math.round(bv * 10)); word = pts > 8 ? 'Perfekt!' : pts > 5 ? 'Schön!' : pts > 2 ? 'Verwackelt' : 'Kaum zu sehen'; } }
    // Abzug: genau der Ausschnitt im Sucher
    const c = document.createElement('canvas'); c.width = c.height = 120; const q = c.getContext('2d'), k = 120 / (FS * 2); q.setTransform(k, 0, 0, k, -(FX - FS) * k, -(FY - FS) * k); room(q, { x0: 0, x1: W, y0: 0, y1: H });
    if (best) { const [x, y] = pos(best); spook(q, best, x, y, 0.12 + 0.88 * glow(best), best.s); }
    prints.push({ c, pts, word, t: 0, i: used - 1 }); score += pts; ctx.sfx('klick'); setTimeout(() => ctx.sfx(pts > 0 ? 'good' : 'bad'), 120);
    ctx.score(score, used / FILM); if (used >= FILM) { over = true; setTimeout(() => ctx.done(score), 1700); }
  };
  const b = board(area, W, H, (g, dt, v) => {
    t += dt; wait -= dt; flash = Math.max(0, flash - dt * 4); room(g, v);
    for (const o of list) if (!o.got && Math.abs(t - o.tm) < 3.2) { const [x, y] = pos(o); if (x > v.x0 - 120 && x < v.x1 + 120) spook(g, o, x, y, Math.min(1, 3.2 - Math.abs(t - o.tm)) * (0.13 + 0.87 * glow(o)), o.s); }
    // Außerhalb des Suchers ist es dunkler
    g.fillStyle = 'rgba(10,6,30,.45)'; g.beginPath(); g.rect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); g.roundRect(FX - FS, FY - FS, FS * 2, FS * 2, 18); g.fill('evenodd');
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.moveTo(FX + sx * FS, FY + sy * (FS - 34)); g.lineTo(FX + sx * FS, FY + sy * FS); g.lineTo(FX + sx * (FS - 34), FY + sy * FS); g.stroke(); }
    g.lineWidth = 2.5; g.globalAlpha = 0.7; g.beginPath(); g.moveTo(FX - 9, FY); g.lineTo(FX + 9, FY); g.moveTo(FX, FY - 9); g.lineTo(FX, FY + 9); g.stroke(); g.globalAlpha = 1;
    // Abzüge in zwei Reihen, leere Plätze zeigen den restlichen Film
    for (let i = 0; i < FILM; i++) { const x = 48 + (i % 4) * 88, y = 378 + Math.floor(i / 4) * 86; if (i >= used) { g.fillStyle = 'rgba(255,255,255,.16)'; rr(g, x - 34, y - 36, 68, 74, 6); } else if (!prints.some((p) => p.i === i)) { g.fillStyle = '#8d86a8'; rr(g, x - 34, y - 36, 68, 74, 6); } }
    for (const p of prints) {
      p.t += dt; const f = Math.min(1, Math.max(0, (p.t - 0.75) / 0.35)), e = f * f * (3 - 2 * f), x = FX + (48 + (p.i % 4) * 88 - FX) * e, y = FY + (378 + Math.floor(p.i / 4) * 86 - FY) * e, s = 1.9 - 0.9 * e;
      g.save(); g.translate(x, y); g.rotate((1 - e) * -0.06 + Math.sin(p.i * 5) * 0.05); g.scale(s, s); g.fillStyle = '#fbf8f0'; rr(g, -34, -36, 68, 74, 4); g.drawImage(p.c, -29, -31, 58, 50);
      text(g, p.pts > 0 ? `+${p.pts}` : p.pts < 0 ? `−${-p.pts}` : '0', 0, 29, 15, p.pts > 0 ? '#1fa84a' : '#ef3340'); g.restore();
      if (p.t < 0.95) text(g, p.word, FX, FY - FS - 28, 27, p.pts > 0 ? '#ffc21a' : '#ff8f9a', INK);
    }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 0.85})`; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); }
    text(g, String(score), FX, Math.max(v.y0 + 30, 34), 40, '#fff', INK);
  });
  area.onpointerdown = (e) => { e.preventDefault(); shoot(); };
  const key = (e) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); shoot(); } }; addEventListener('keydown', key);
  return { stop: () => score, destroy: () => { removeEventListener('keydown', key); b.destroy(); } };
}

// ---------- Fahndung ----------
function fahndung(ctx) {
  const { el, rand, players, img } = ctx;
  const W = 360, H = 470, colors = ['#ef3340', '#2b6bf3', '#ffb800', '#1fa84a', '#9333ea', '#ff7a1a', '#f0439b', '#0fb5ae'];
  const crowd = Array.from({ length: 22 }, (_, i) => decoy(`k${i * 13}${rand()}`, colors[i % 8]));
  const pic = h('canvas', { width: 160, height: 160 }), who = h('b');
  el.append(h('div.wanted', null, h('span', null, 'Gesucht:'), pic, who));
  let level = 0, found = 0, faces = [], want, lock = 0, flash = null, order = rand.shuffle(players);
  const area = h('div.fill'); el.append(area);
  const next = () => {
    want = order[level % order.length]; level++;
    pic.getContext('2d').drawImage(img(want.id), 0, 0, 160, 160); who.textContent = want.name;
    const n = Math.min(9 + level * 3, 36), r = Math.max(23, 38 - level * 1.3);
    faces = [];
    for (let i = 0; i < n; i++) {
      const pool = rand() < 0.35 ? players.filter((p) => p !== want).map((p) => img(p.id)) : crowd;
      faces.push({ im: i ? rand.pick(pool.length ? pool : crowd) : img(want.id), hit: i === 0, x: 0, y: 0, r, vx: 0, vy: 0 });
      const f = faces[i];
      for (let t = 0; t < 60; t++) { f.x = rand.range(r + 4, W - r - 4); f.y = rand.range(r + 4, H - r - 4); if (faces.slice(0, i).every((o) => Math.hypot(o.x - f.x, o.y - f.y) > r * 1.45)) break; }
      if (level > 3) { const a = rand() * 6.28, v = Math.min(70, 14 + level * 6); f.vx = Math.cos(a) * v; f.vy = Math.sin(a) * v; }
    }
    // Das gesuchte Gesicht liegt irgendwo im Stapel, aber nie ganz verdeckt.
    const f = faces.shift(); faces.splice(rand.int(faces.length + 1), 0, f);
    if (faces.some((o) => o !== f && Math.hypot(o.x - f.x, o.y - f.y) < r * 1.2)) { faces.splice(faces.indexOf(f), 1); faces.push(f); }
  };
  next();
  const b = board(area, W, H, (g, dt) => {
    lock -= dt;
    for (const f of faces) {
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < f.r || f.x > W - f.r) { f.vx *= -1; f.x = Math.max(f.r, Math.min(W - f.r, f.x)); }
      if (f.y < f.r || f.y > H - f.r) { f.vy *= -1; f.y = Math.max(f.r, Math.min(H - f.r, f.y)); }
      disc(g, f.im, f.x, f.y, f.r);
    }
    if (lock > 0) { g.fillStyle = 'rgba(239,51,64,.35)'; g.fillRect(-500, -500, 1400, 1500); }
    if (flash) { flash.t -= dt; if (flash.t > 0) text(g, '+1', flash.x, flash.y - (0.6 - flash.t) * 50, 40, '#ffc21a', INK); else flash = null; }
  });
  area.onpointerdown = (e) => {
    if (lock > 0) return;
    const p = b.at(e), hit = [...faces].reverse().find((f) => Math.hypot(f.x - p.x, f.y - p.y) < f.r * 1.1);
    if (!hit) return;
    if (hit.hit) { found++; ctx.sfx('good'); flash = { x: p.x, y: p.y, t: 0.6 }; ctx.score(found, Math.min(1, found / 20)); next(); } else { lock = 0.9; ctx.sfx('bad'); }
  };
  return { stop: () => found, destroy: b.destroy };
}

// ---------- Punktlandung ----------
function punktlandung(ctx) {
  const { el, rand } = ctx, targets = [rand.range(3.5, 5), rand.range(5, 7), rand.range(4, 8)].map((t) => Math.round(t * 2) / 2);
  const num = h('div.clock'), goal = h('div.goal'), log = h('div.tries', null, ...targets.map(() => h('span', null, '…')));
  const btn = h('button.stop', { disabled: true }, 'Stopp');
  el.append(h('div.punkt', null, goal, num, btn, log));
  let i = -1, t0 = 0, run = false, off = [], raf, to, over = false;
  const round = () => {
    if (++i >= 3) { over = true; ctx.done(total()); return; }
    goal.textContent = `Stoppe bei ${komma(targets[i], 1)} s`; num.textContent = '0,00'; num.className = 'clock'; btn.disabled = true;
    to = setTimeout(() => { t0 = performance.now(); run = true; btn.disabled = false; ctx.sfx('go'); }, 1700);
  };
  const total = () => Math.round(off.reduce((a, b) => a + b, 0) + (3 - off.length) * 3000);
  const halt = (late) => {
    if (!run) return;
    run = false; btn.disabled = true;
    const v = (performance.now() - t0) / 1000, d = Math.min(3000, Math.abs(v - targets[i]) * 1000); off.push(late ? 3000 : d);
    num.className = `clock ${d < 150 ? 'great' : ''}`; num.textContent = late ? 'zu spät' : komma(v, 2);
    log.children[i].textContent = late ? 'zu spät' : `${v < targets[i] ? '−' : '+'}${komma(d / 1000, 2)} s`;
    ctx.sfx(d < 300 ? 'good' : 'bad'); ctx.score(total(), off.length / 3); to = setTimeout(round, 1500);
  };
  btn.addEventListener('pointerdown', () => halt());
  btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) halt(); });
  const loop = () => {
    raf = requestAnimationFrame(loop); if (!run) return;
    const v = (performance.now() - t0) / 1000;
    num.textContent = v < 2 ? komma(v, 2) : '?'; if (v > targets[i] + 3) halt(true);
  };
  loop(); round();
  return { stop: () => (over ? undefined : total()), destroy: () => { cancelAnimationFrame(raf); clearTimeout(to); } };
}

// ---------- Maulwurfalarm ----------
function maulwurf(ctx) {
  const { el, rand, players, img } = ctx, W = 360, H = 480, C = 3, R = 4;
  const lead = [...players].sort((a, b) => a.place - b.place)[0];
  const holes = Array.from({ length: C * R }, (_, i) => ({ x: 62 + (i % C) * 118, y: 100 + Math.floor(i / C) * 112, up: 0, kind: null, t: 0, hit: 0 }));
  let score = 0, t = 0, spawn = 0.3; const pops = [];
  el.append(h('p.hint', null, `Maulwurf +1, ${lead.name} führt und bringt +3, Karl −3`));
  const area = h('div.fill'); el.append(area);
  const karl = new Image(); karl.src = ctx.karl;
  const mole = (g, x, y) => {
    g.fillStyle = '#5b4a5e'; g.beginPath(); g.ellipse(x, y, 34, 42, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 12, y - 14, 6, 0, 7); g.arc(x + 12, y - 14, 6, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(x - 11, y - 13, 3, 0, 7); g.arc(x + 11, y - 13, 3, 0, 7); g.fill();
    g.fillStyle = '#ff9db0'; g.beginPath(); g.ellipse(x, y - 1, 9, 7, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 5, y + 9, 10, 8);
  };
  const b = board(area, W, H, (g, dt, v) => {
    t += dt; spawn -= dt;
    if (spawn <= 0) {
      spawn = Math.max(0.24, 0.72 - t * 0.016) * rand.range(0.7, 1.2);
      const free = holes.filter((q) => !q.kind && q.up <= 0);
      if (free.length) { const q = rand.pick(free), u = rand(); q.kind = u < 0.2 ? 'karl' : u < 0.32 ? 'lead' : 'mole'; q.t = Math.max(0.65, 1.25 - t * 0.018) * (q.kind === 'karl' ? 1.25 : 1); q.hit = 0; }
    }
    g.fillStyle = '#74c947'; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    g.fillStyle = '#68ba3e'; for (let y = Math.floor(v.y0 / 56) * 56; y < v.y1; y += 112) g.fillRect(v.x0, y, v.x1 - v.x0, 56);
    for (const q of holes) {
      if (q.kind) { q.t -= dt; const goal = q.t > 0 && !q.hit ? 1 : 0; q.up += (goal - q.up) * Math.min(1, dt * 16); if (!goal && q.up < 0.04) { q.up = 0; q.kind = null; } }
      g.fillStyle = '#4c2d18'; g.beginPath(); g.ellipse(q.x, q.y, 48, 18, 0, 0, 7); g.fill();
      if (q.kind) {
        g.save(); g.beginPath(); g.rect(q.x - 60, q.y - 120, 120, 120); g.ellipse(q.x, q.y, 48, 17, 0, 0, Math.PI); g.clip();
        const y = q.y + 46 - q.up * 78, sq = q.hit ? 0.75 : 1; g.translate(q.x, y); g.scale(1 / sq, sq); g.translate(-q.x, -y);
        if (q.kind === 'mole') mole(g, q.x, y); else if (q.kind === 'lead') disc(g, img(lead.id), q.x, y - 4, 34, '#ffc21a', 0.16); else if (karl.complete) g.drawImage(karl, q.x - 42, y - 52, 84, 88);
        g.restore();
      }
      g.strokeStyle = '#8a5a36'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.ellipse(q.x, q.y + 1, 50, 19, 0, 0.1, Math.PI - 0.1); g.stroke();
    }
    for (const p of pops) { p.t -= dt; text(g, p.s, p.x, p.y - (0.7 - p.t) * 60, 34, p.c, INK); } while (pops[0]?.t <= 0) pops.shift();
  });
  area.onpointerdown = (e) => {
    const p = b.at(e), q = holes.find((o) => o.kind && !o.hit && o.up > 0.25 && Math.abs(o.x - p.x) < 52 && p.y > o.y - 92 && p.y < o.y + 26);
    if (!q) return;
    const v = { mole: 1, lead: 3, karl: -3 }[q.kind]; q.hit = 1; score += v;
    pops.push({ s: v > 0 ? `+${v}` : '−3', x: q.x, y: q.y - 60, t: 0.7, c: v > 0 ? '#ffc21a' : '#ff7a86' });
    ctx.sfx(v > 0 ? (v > 1 ? 'coin' : 'bump') : 'bad'); ctx.score(score, Math.max(0, Math.min(1, score / 40)));
  };
  return { stop: () => score, destroy: b.destroy };
}

// ---------- Krabbenrennen ----------
function krabben(ctx) {
  const { el, players, img } = ctx, STEPS = 70, W = 360;
  const n = players.length, lane = Math.min(66, 420 / n), H = lane * n + 40;
  let pos = 0, side = null, t = 0, over = false, trip = 0, live = {}; const show = {};
  const area = h('div.fill'), L = h('button.pad', null, 'Links'), R = h('button.pad', null, 'Rechts');
  el.append(area, h('div.pads', null, L, R));
  const mark = () => { L.classList.toggle('next', side !== 'L'); R.classList.toggle('next', side !== 'R'); };
  const crab = (g, x, y, s, c, w) => {
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = shade(c, -0.25); g.lineWidth = 5; g.lineCap = 'round';
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const a = Math.sin(w + i * 2) * 5; g.beginPath(); g.moveTo(k * 16, 8); g.lineTo(k * (25 + i * 3), 17 + a * k); g.stroke(); }
    g.fillStyle = c; g.beginPath(); g.ellipse(0, 4, 25, 17, 0, 0, 7); g.fill();
    for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 31, -10 + Math.sin(w) * 3, 9, k > 0 ? 0.3 : -2.6, k > 0 ? 5.4 : 2.5); g.lineTo(k * 31, -10); g.fill(); }
    g.restore();
  };
  const b = board(area, W, H, (g, dt, v) => {
    if (!over) t += dt; trip -= dt;
    g.fillStyle = '#f1d391'; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#1e1147' : '#fff'; g.fillRect(W - 24, 20 + (i * lane * n) / 12, 9, (lane * n) / 12); g.fillStyle = i % 2 ? '#fff' : '#1e1147'; g.fillRect(W - 15, 20 + (i * lane * n) / 12, 9, (lane * n) / 12); }
    players.forEach((p, i) => {
      const y = 20 + lane * i, goal = p.id === ctx.me ? pos / STEPS : live[p.id]?.p || 0;
      show[p.id] = (show[p.id] || 0) + (goal - (show[p.id] || 0)) * Math.min(1, dt * (p.id === ctx.me ? 20 : 4));
      if (i % 2) { g.fillStyle = 'rgba(200,150,70,.22)'; g.fillRect(v.x0, y, v.x1 - v.x0, lane); }
      if (p.id === ctx.me) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(v.x0, y, v.x1 - v.x0, lane); }
      const x = 34 + show[p.id] * (W - 74), s = lane / 66; crab(g, x, y + lane * 0.66, s, ctx.color(p.id), show[p.id] * 90);
      g.save(); if (p.id === ctx.me && trip > 0) { g.translate(x, y + lane * 0.42); g.rotate(Math.sin(trip * 40) * 0.4); g.translate(-x, -y - lane * 0.42); } disc(g, img(p.id), x, y + lane * 0.42, 19 * s); g.restore();
    });
  });
  const tap = (s) => {
    if (over || trip > 0) return;
    if (side === s) { trip = 0.45; pos = Math.max(0, pos - 2); ctx.sfx('bad'); } else { side = s; pos++; ctx.sfx('hop'); }
    mark();
    if (pos >= STEPS) { over = true; ctx.sfx('good'); ctx.done(Math.round(t * 1000)); } else ctx.score(final(), pos / STEPS);
  };
  const final = () => Math.round(50000 + (1 - pos / STEPS) * 10000);
  L.addEventListener('pointerdown', () => tap('L')); R.addEventListener('pointerdown', () => tap('R'));
  const key = (e) => { if (e.repeat) return; if (e.key === 'ArrowLeft') tap('L'); if (e.key === 'ArrowRight') tap('R'); };
  addEventListener('keydown', key); mark();
  return { live: (l) => { live = l; }, stop: () => (over ? undefined : final()), destroy: () => { b.destroy(); removeEventListener('keydown', key); } };
}

// ---------- Turmbau ----------
function turmbau(ctx) {
  const { el, rand } = ctx, W = 360, H = 560, BH = 34, tone = ['#b5a5c6', '#8d7ba0'];
  let tower = [{ x: 95, w: 170 }], cur, cam = 0, over = false, chips = [], perfect = 0, n = 0; const phase = rand() * 6;
  const spawn = () => { const l = tower[tower.length - 1]; cur = { w: l.w, t: phase + n, sp: 1.7 + n * 0.09, fall: null }; };
  spawn();
  const area = h('div.fill'); el.append(area);
  const b = board(area, W, H, (g, dt, v) => {
    const want = Math.max(0, (tower.length - 7) * BH); cam += (want - cam) * Math.min(1, dt * 5);
    const Y = (i) => H - 60 - i * BH + cam;
    g.fillStyle = '#6d9a4c'; g.fillRect(v.x0, Y(0) + BH, v.x1 - v.x0, 900);
    tower.forEach((q, i) => {
      const y = Y(i); g.fillStyle = tone[i % 2]; rr(g, q.x, y, q.w, BH - 2, 4);
      g.fillStyle = 'rgba(30,17,71,.16)'; for (let k = 1; k * 40 < q.w; k++) g.fillRect(q.x + k * 40 - (i % 2) * 18, y, 2, BH - 2);
      if (q.p) { g.fillStyle = '#ffc21a'; rr(g, q.x, y, q.w, 6, 3); }
    });
    if (!over && cur) {
      cur.t += dt * cur.sp; const amp = (W - 20) / 2; cur.x = W / 2 + Math.sin(cur.t) * amp - cur.w / 2;
      const top = Y(tower.length) - 74; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(cur.x + cur.w / 2, v.y0); g.lineTo(cur.x + cur.w / 2, top); g.stroke();
      g.fillStyle = '#ffc21a'; rr(g, cur.x, top, cur.w, BH - 2, 4);
    }
    for (const c of chips) { c.vy += 900 * dt; c.y += c.vy * dt; g.fillStyle = c.c; g.fillRect(c.x, c.y + cam, c.w, BH - 2); }
    chips = chips.filter((c) => c.y < H + 200);
    text(g, String(tower.length - 1), W / 2, Math.max(70, v.y0 + 60), 64, '#fff', INK);
    if (perfect > 0) { perfect -= dt; text(g, 'Passt genau!', W / 2, Math.max(120, v.y0 + 112), 24, '#ffc21a', INK); }
  });
  const drop = () => {
    if (over) return;
    const l = tower[tower.length - 1], y0 = H - 60 - tower.length * BH;
    let x0 = Math.max(l.x, cur.x), x1 = Math.min(l.x + l.w, cur.x + cur.w), p = false;
    if (Math.abs(cur.x - l.x) < 6) { p = true; x0 = l.x; x1 = l.x + Math.min(170, l.w + (l.w < 150 ? 4 : 0)); perfect = 0.7; }
    if (x1 - x0 < 5) { over = true; chips.push({ x: cur.x, y: y0, w: cur.w, vy: 0, c: '#ffc21a' }); ctx.sfx('lose'); ctx.done(tower.length - 1); return; }
    if (!p) { const left = cur.x < l.x; chips.push({ x: left ? cur.x : x1, y: y0, w: cur.w - (x1 - x0), vy: 0, c: '#ffc21a' }); }
    tower.push({ x: x0, w: x1 - x0, p }); n++; ctx.sfx(p ? 'coin' : 'bump'); ctx.score(tower.length - 1, Math.min(1, tower.length / 25)); spawn();
  };
  area.onpointerdown = drop;
  const key = (e) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); drop(); } }; addEventListener('keydown', key);
  return { stop: () => (over ? undefined : tower.length - 1), destroy: () => { b.destroy(); removeEventListener('keydown', key); } };
}

// ---------- Riesenslalom ----------
function slalom(ctx) {
  const { el, rand, img, me } = ctx, W = 360, H = 560, N = 24, GAP = 215;
  const gates = Array.from({ length: N }, (_, i) => ({ y: 420 + i * GAP, x: W / 2 + Math.sin(i * 1.15 + rand() * 0.8) * rand.range(60, 108), w: Math.max(74, 104 - i), ok: null }));
  const END = 420 + N * GAP + 80, trees = Array.from({ length: 46 }, () => ({ x: rand() < 0.5 ? rand.range(-90, 26) : rand.range(334, 450), y: rand.range(100, END), s: rand.range(0.8, 1.3) }));
  let x = W / 2, y = 0, vx = 0, sp = 120, t = 0, miss = 0, over = false, dir = 0, msg = 0; const trail = [];
  const area = h('div.fill'), hold = new Map(); el.append(area);
  const b = board(area, W, H, (g, dt, v) => {
    if (!over) {
      t += dt; vx += (dir * 330 - vx) * Math.min(1, dt * 6); x += vx * dt; sp += ((x < 24 || x > W - 24 ? 150 : 330) - sp) * dt * 0.9; const py = y; y += sp * dt;
      if (x < 6 || x > W - 6) { x = Math.max(6, Math.min(W - 6, x)); vx = 0; }
      for (const q of gates) if (q.ok === null && py < q.y && y >= q.y) { q.ok = Math.abs(x - q.x) < q.w / 2; if (q.ok) { ctx.sfx('good'); sp += 12; } else { miss++; msg = 1; ctx.sfx('bad'); } ctx.score(partial(), y / END); }
      trail.push([x, y]); if (trail.length > 90) trail.shift();
      if (y >= END) { over = true; ctx.sfx('win'); ctx.done(final()); }
    }
    const O = 170 - y;
    g.fillStyle = '#fff'; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); g.fillStyle = '#e6f0fb'; g.fillRect(v.x0, v.y0, 0 - v.x0 + 14, v.y1 - v.y0); g.fillRect(W - 14, v.y0, v.x1 - W + 14, v.y1 - v.y0);
    g.strokeStyle = '#c9dcf2'; g.lineWidth = 4; g.lineCap = 'round'; for (const k of [-6, 6]) { g.beginPath(); trail.forEach(([a, c], i) => (i ? g.lineTo(a + k, c + O) : g.moveTo(a + k, c + O))); g.stroke(); }
    for (const q of gates) {
      const Y = q.y + O; if (Y < v.y0 - 60 || Y > v.y1 + 60) continue;
      const c = q.ok === null ? (gates.indexOf(q) % 2 ? '#2b6bf3' : '#ef3340') : q.ok ? '#1fa84a' : '#9aa3b8';
      if (q.ok === null) { g.fillStyle = `${c}22`; g.fillRect(q.x - q.w / 2, Y - 4, q.w, 8); }
      for (const s of [-1, 1]) { const px = q.x + (s * q.w) / 2; g.fillStyle = INK; g.fillRect(px - 2, Y - 42, 4, 46); g.fillStyle = c; g.beginPath(); g.moveTo(px, Y - 42); g.lineTo(px + s * 24, Y - 34); g.lineTo(px, Y - 24); g.fill(); }
    }
    const ey = END + O; for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? INK : '#fff'; g.fillRect(i * 20, ey, 20, 12); g.fillStyle = i % 2 ? '#fff' : INK; g.fillRect(i * 20, ey + 12, 20, 12); }
    // Fahrer
    const Y = 170, lean = vx / 900; g.save(); g.translate(x, Y); g.rotate(-lean);
    g.strokeStyle = INK; g.lineWidth = 6; for (const k of [-8, 8]) { g.beginPath(); g.moveTo(k, -14); g.lineTo(k, 24); g.stroke(); }
    g.fillStyle = ctx.color(me); g.beginPath(); g.ellipse(0, -8, 15, 18, 0, 0, 7); g.fill(); g.rotate(lean); disc(g, img(me), 0, -34, 21); g.restore();
    for (const q of trees) { const ty = q.y + O; if (ty < v.y0 - 80 || ty > v.y1 + 90) continue; for (let i = 0; i < 3; i++) { g.fillStyle = i ? '#338a60' : '#2c7a55'; const s = q.s; g.beginPath(); g.moveTo(q.x, ty - (70 - i * 0 + i * 18) * s); g.lineTo(q.x + (28 - i * 6) * s, ty - i * 22 * s); g.lineTo(q.x - (28 - i * 6) * s, ty - i * 22 * s); g.fill(); } }
    if (msg > 0) { msg -= dt; text(g, '+2 s', x, Y - 84, 32, '#ff7a86', INK); }
    text(g, `${komma(t + miss * 2, 1)} s`, W / 2, Math.max(36, v.y0 + 34), 30, '#fff', INK);
  });
  const final = () => Math.round(t * 1000 + miss * 2000);
  const partial = () => Math.min(90000, Math.round(80000 + (1 - y / END) * 10000));
  const steer = () => { const l = [...hold.values()]; dir = l.length ? l[l.length - 1] : 0; };
  const at = (e) => { const r = area.getBoundingClientRect(); return e.clientX - r.left < r.width / 2 ? -1 : 1; };
  area.onpointerdown = (e) => { area.setPointerCapture?.(e.pointerId); hold.set(e.pointerId, at(e)); steer(); };
  area.onpointermove = (e) => { if (hold.has(e.pointerId)) { hold.set(e.pointerId, at(e)); steer(); } };
  area.onpointerup = area.onpointercancel = (e) => { hold.delete(e.pointerId); steer(); };
  const key = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; if (e.type === 'keydown') hold.set(e.key, d); else hold.delete(e.key); steer(); };
  addEventListener('keydown', key); addEventListener('keyup', key);
  return { stop: () => (over ? undefined : partial()), destroy: () => { b.destroy(); removeEventListener('keydown', key); removeEventListener('keyup', key); } };
}

// ---------- Raketenflug ----------
function rakete(ctx) {
  const { el, rand, img, me } = ctx, W = 360, H = 520, GAPX = 205;
  const gates = Array.from({ length: 60 }, (_, i) => ({ x: 420 + i * GAPX, y: rand.range(120, H - 120), h: Math.max(112, 172 - i * 3), ok: false }));
  const stars = Array.from({ length: 60 }, () => [Math.random() * 900 - 270, Math.random() * 900 - 190, Math.random() * 1.6 + 0.6]);
  let x = 0, y = 230, vy = 0, sp = 130, score = 0, dead = 0, safe = 1.5, boost = 0, bits = [];
  const area = h('div.fill'); el.append(area); const PX = 96, r = 19;
  const crash = () => { dead = 1.1; ctx.sfx('boom'); for (let i = 0; i < 18; i++) { const a = Math.random() * 6.3, s = Math.random() * 200; bits.push({ x: PX, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0.8 }); } };
  const b = board(area, W, H, (g, dt, v) => {
    if (dead > 0) { dead -= dt; if (dead <= 0) { safe = 1.6; y = gates.find((q) => q.x - x > PX)?.y ?? 230; vy = -120; } } else {
      safe -= dt; vy += 820 * dt; y += vy * dt; x += sp * dt; sp = Math.min(190, sp + dt * 1.2); boost -= dt;
      if (y < r) { y = r; vy = 0; } if (y > H - r) { if (safe > 0) { y = H - r; vy = -220; } else crash(); }
      for (const q of gates) { const gx = q.x - x; if (gx > PX + 60 || gx < PX - 60) continue; if (Math.abs(gx - PX) < 26 + r * 0.7 && Math.abs(y - q.y) > q.h / 2 - r * 0.75 && safe <= 0 && dead <= 0) crash(); if (!q.ok && gx < PX - 30) { q.ok = true; if (Math.abs(y - q.y) < q.h / 2) { score++; ctx.sfx('good'); ctx.score(score, Math.min(1, score / 26)); } } }
    }
    g.fillStyle = '#fff'; for (const s of stars) { const sx = ((s[0] - x * 0.12 * s[2] + 270) % 900 + 900) % 900 - 270; g.globalAlpha = 0.35 + s[2] * 0.25; g.fillRect(sx, s[1], s[2] * 1.6, s[2] * 1.6); } g.globalAlpha = 1;
    for (const q of gates) { const gx = q.x - x; if (gx < v.x0 - 60 || gx > v.x1 + 60) continue; for (const [a, c] of [[v.y0, q.y - q.h / 2], [q.y + q.h / 2, v.y1]]) { g.fillStyle = '#7b68b8'; rr(g, gx - 26, a, 52, c - a, 10); g.fillStyle = '#8ff0e4'; const e = a === v.y0 ? c - 14 : a; rr(g, gx - 32, e, 64, 14, 7); } }
    g.fillStyle = 'rgba(255,122,26,.8)'; g.fillRect(v.x0, H - 3, v.x1 - v.x0, v.y1 - H + 3);
    if (dead <= 0 && (safe <= 0 || Math.floor(safe * 9) % 2)) {
      g.save(); g.translate(PX, y); g.rotate(Math.max(-0.4, Math.min(0.6, vy / 700)));
      if (boost > 0) { g.fillStyle = '#ffc21a'; g.beginPath(); g.moveTo(-24, -9); g.lineTo(-52 - Math.random() * 14, 0); g.lineTo(-24, 9); g.fill(); }
      g.fillStyle = ctx.color(me); g.beginPath(); g.moveTo(-16, -14); g.lineTo(-32, -24); g.lineTo(-28, 24); g.lineTo(-16, 14); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(2, 0, 34, 17, 0, 0, 7); g.fill(); disc(g, img(me), 5, 0, 17, '#2b9cf3'); g.restore();
    }
    for (const p of bits) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; g.fillStyle = p.t > 0.4 ? '#ffc21a' : '#ff7a1a'; g.fillRect(p.x, p.y, 8, 8); } bits = bits.filter((p) => p.t > 0);
    text(g, String(score), W / 2, Math.max(48, v.y0 + 46), 48, '#fff', INK);
  });
  const go = () => { if (dead <= 0) { vy = -285; boost = 0.16; ctx.sfx('hop'); } };
  area.onpointerdown = go;
  const key = (e) => { if ((e.key === ' ' || e.key === 'ArrowUp') && !e.repeat) { e.preventDefault(); go(); } }; addEventListener('keydown', key);
  return { stop: () => score, destroy: () => { b.destroy(); removeEventListener('keydown', key); } };
}

// ---------- Funkspruch ----------
function funkspruch(ctx) {
  const { el, rand } = ctx, F = [330, 440, 554, 659], names = ['Rot', 'Gelb', 'Blau', 'Grün'];
  const seq = Array.from({ length: 40 }, () => rand.int(4)); let len = 3, i = 0, best = 0, open = false, over = false; const timers = new Set();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
  const info = h('div.goal', { 'aria-live': 'polite' });
  const pads = names.map((n, k) => h(`button.sig.s${k}`, { 'aria-label': n, onpointerdown: () => hit(k), onkeydown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) hit(k); } }, h('span', null, ['●', '▲', '■', '◆'][k])));
  el.append(h('div.funk', null, info, h('div.sigs', null, pads)));
  const glow = (k, ms) => { pads[k].classList.add('on'); ctx.note(F[k], ms / 1000); later(ms, () => pads[k].classList.remove('on')); };
  const play = () => { open = false; el.classList.remove('open'); info.textContent = 'Zuhören …'; const step = Math.max(230, 520 - len * 26); for (let k = 0; k < len; k++) later(500 + k * step, () => glow(seq[k], step * 0.7)); later(500 + len * step, () => { open = true; i = 0; el.classList.add('open'); info.textContent = `Du bist dran: ${len} Signale`; }); };
  const hit = (k) => {
    if (!open || over) return; glow(k, 180);
    if (k !== seq[i]) { over = true; open = false; el.classList.remove('open'); info.textContent = 'Das war falsch!'; pads[seq[i]].classList.add('on'); ctx.sfx('bad'); ctx.done(best); return; }
    if (++i === len) { best = len; open = false; ctx.score(best, Math.min(1, best / 12)); info.textContent = 'Richtig!'; later(200, () => ctx.sfx('good')); len++; later(700, play); }
  };
  play();
  return { stop: () => (over ? undefined : best), destroy: () => { for (const t of timers) clearTimeout(t); } };
}

// ---------- Wer ist das? ----------
function weristdas(ctx) {
  const { el, rand, players, img } = ctx, ROUNDS = 6, LOOK = 5600, EACH = 7000, STEPS = [4, 5, 7, 9, 12, 16, 22, 32, 46];
  // Fremde Gesichter füllen auf, wenn wenige mitspielen.
  const taken = new Set(players.map((p) => p.name.toLowerCase())), karl = document.createElement('canvas'); karl.width = karl.height = 256;
  const ki = new Image(); ki.onload = () => { const g = karl.getContext('2d'); g.fillStyle = '#e9dfff'; g.fillRect(0, 0, 256, 256); g.drawImage(ki, 8, 6, 240, 250); }; ki.src = ctx.karl;
  const extra = ['Erna', 'Hinnerk', 'Moni', 'Jupp', 'Trude', 'Waldi'].filter((n) => !taken.has(n.toLowerCase())).map((name, i) => ({ name, im: decoy(`wer${i}${rand()}`, ['#0fb5ae', '#ff7a1a', '#f0439b', '#1fa84a', '#9333ea', '#ffb800'][i]) }));
  if (!taken.has('karl')) extra.unshift({ name: 'Karl', im: karl });
  const mine = players.map((p) => ({ name: p.name, im: img(p.id) })), all = [...mine, ...extra.slice(0, Math.max(0, 6 - mine.length))];
  let list = rand.shuffle(mine).slice(0, ROUNDS); list.push(...all.slice(mine.length).slice(0, 2), ...rand.shuffle(mine), ...rand.shuffle(mine)); list = list.slice(0, ROUNDS);
  for (let k = 0; k < 30; k++) { list = rand.shuffle(list); if (list.every((f, i) => f !== list[i - 1])) break; }
  const crops = list.map(() => { const s = rand.range(150, 215); return [rand() * (256 - s), rand() * (256 - s) * 0.6, s]; });

  const pic = h('canvas', { width: 480, height: 480 }), g = pic.getContext('2d'), tiny = document.createElement('canvas'), tg = tiny.getContext('2d', { willReadFrequently: true }), info = h('div.goal', { 'aria-live': 'polite' }), bar = h('i');
  const btns = rand.shuffle(all).map((f) => { const c = h('canvas', { width: 128, height: 128 }), b = h('button', { onclick: () => guess(f) }, c, h('span', null, f.name)); return { f, c, b }; });
  el.append(h('div.wer', null, info, h('div.bild', null, pic, h('div.zeit', null, bar)), h(`div.wahl${all.length > 6 ? '.viele' : ''}`, null, btns.map((b) => b.b))));
  const t0 = performance.now() - ctx.late; let r = -1, picked = null, total = ctx.had, shown = 0, open = false, raf, faces = 0;
  const pixel = (f, n, [sx, sy, s]) => {
    // Schrittweise verkleinern, damit jedes Kästchen den echten Mittelwert zeigt.
    const u = f.im.width / 256; let src = f.im, x = sx * u, y = sy * u, w = s * u;
    for (let m = 128; m > n * 1.5; m /= 2) { const c = document.createElement('canvas'); c.width = c.height = m; const q = c.getContext('2d'); q.drawImage(src, x, y, w, w, 0, 0, m, m); src = c; x = y = 0; w = m; }
    tiny.width = tiny.height = n; tg.drawImage(src, x, y, w, w, 0, 0, n, n);
    // Grau, sonst verrät schon die Spielerfarbe alles.
    const d = tg.getImageData(0, 0, n, n), a = d.data; for (let i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; tg.putImageData(d, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(tiny, 0, 0, 480, 480);
  };
  const now = () => performance.now() - t0 - r * EACH;
  const guess = (f) => {
    if (!open || picked) return;
    picked = f; const ok = f === list[r], pts = ok ? Math.round(100 - 90 * Math.min(1, now() / LOOK)) : 0; total += pts;
    for (const b of btns) { b.b.disabled = true; b.b.classList.toggle('mein', b.f === f); }
    info.textContent = 'Festgelegt!'; ctx.sfx('tap'); ctx.pts = pts;
  };
  const loop = () => {
    raf = requestAnimationFrame(loop); const t = performance.now() - t0, k = Math.floor(t / EACH);
    if (k >= ROUNDS) { cancelAnimationFrame(raf); ctx.done(total); return; }
    // Fotos können nachgeladen werden, deshalb die Knöpfe ab und zu neu malen.
    if (t > faces) { faces = t + 1000; for (const b of btns) b.c.getContext('2d').drawImage(b.f.im, 0, 0, 128, 128); }
    if (k !== r) { r = k; picked = null; shown = 0; open = true; ctx.pts = 0; info.textContent = `Bild ${r + 1} von ${ROUNDS}`; for (const b of btns) { b.b.disabled = false; b.b.className = ''; } }
    const q = now(), n = STEPS[Math.min(STEPS.length - 1, Math.floor((q / LOOK) * STEPS.length))]; bar.style.transform = `scaleX(${Math.max(0, 1 - q / LOOK)})`;
    if (q < LOOK) { if (n !== shown) { shown = n; pixel(list[r], n, crops[r]); } return; }
    if (!open) return;
    open = false; g.imageSmoothingEnabled = true; g.drawImage(list[r].im, 0, 0, 480, 480); const ok = picked === list[r];
    for (const b of btns) { b.b.disabled = true; b.b.classList.toggle('ja', b.f === list[r]); b.b.classList.toggle('nein', b.f === picked && !ok); }
    info.textContent = `${list[r].name}! ${ok ? `+${ctx.pts} Punkte` : picked ? 'Leider falsch' : 'Nicht getippt'}`; ctx.sfx(ok ? 'good' : 'bad'); ctx.score(total, (r + 1) / ROUNDS);
  };
  loop();
  return { stop: () => total, destroy: () => cancelAnimationFrame(raf) };
}

// ---------- Dosenwerfen ----------
function dosenwerfen(ctx) {
  const { el } = ctx, W = 360, H = 520, SHELF = 292, BX = W / 2, BY = 462, CW = 42, CH = 50, col = ['#ef3340', '#2b6bf3', '#1fa84a', '#9333ea'];
  const area = h('div.fill'); el.append(area);
  let level = 0, cans = [], size = 3, t = 0, score = 0, ball = null, wait = 0, next = 0, fresh = true, from = null, drag = null, aim = null, pops = [], thrown = false;
  const stack = () => {
    size = [3, 3, 4, 4, 5][Math.min(level, 4)]; cans = []; fresh = true;
    for (let j = 0; j < size; j++) for (let i = 0; i < size - j; i++) cans.push({ j, i, up: true, gold: level > 0 && j === size - 1, c: col[(i + j * 2 + level) % 4], x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0 });
    level++;
  };
  const place = (c) => [W / 2 + (c.i - (size - 1 - c.j) / 2) * CW + sway(), SHELF - CH / 2 - c.j * CH];
  const sway = () => (level > 2 ? Math.sin(t * (0.7 + Math.min(level, 8) * 0.12)) * Math.min(70, 25 + level * 6) : 0);
  stack();
  const pop = (s, x, y, big) => pops.push({ s, x, y, t: 0.9, big });
  const throwTo = (x, y) => { if (ball || wait > 0) return; thrown = true; ball = { x: Math.max(-40, Math.min(W + 40, x)), y: Math.max(40, y), t: 0 }; ctx.sfx('whoosh'); };
  const land = () => {
    const { x, y } = ball, mid = W / 2 + sway(), up = cans.filter((c) => c.up); ball = null; wait = 0.28;
    let hit = up.filter((c) => { const [cx, cy] = place(c); return Math.abs(cx - x) < CW / 2 + 9 && Math.abs(cy - y) < CH / 2 + 9; });
    if (!hit.length) { ctx.sfx('bump'); return; }
    // Volltreffer unten in die Mitte räumt alles ab.
    if (Math.abs(x - mid) < 11 && hit.some((c) => c.j === 0)) hit = up;
    const fall = new Set(hit); let more = true;
    while (more) { more = false; for (const c of up) if (!fall.has(c) && c.j > 0 && cans.some((o) => o.j === c.j - 1 && (o.i === c.i || o.i === c.i + 1) && (!o.up || fall.has(o)))) { fall.add(c); more = true; } }
    let pts = 0;
    for (const c of fall) { [c.x, c.y] = place(c); c.up = false; pts += c.gold ? 3 : 1; const k = c.x - x; c.vx = k * 5 + (Math.random() - 0.5) * 120; c.vy = -140 - Math.random() * 190; c.vr = (Math.random() - 0.5) * 14; }
    const clear = cans.every((c) => !c.up), all = clear && fresh; if (all) { pts += 5; pop('Alle!', W / 2, 120, true); }
    fresh = false; score += pts; pop(`+${pts}`, x, y - 30); ctx.sfx('bump'); ctx.sfx(all ? 'item' : 'good'); ctx.score(score, Math.min(1, score / 60)); if (clear) next = 0.75;
  };
  const can = (g, x, y, r, c) => {
    g.save(); g.translate(x, y); g.rotate(r); const w = CW - 4, hh = CH - 2, gr = g.createLinearGradient(-w / 2, 0, w / 2, 0), base = c.gold ? '#ffc21a' : c.c;
    gr.addColorStop(0, shade(base, -0.35)); gr.addColorStop(0.3, shade(base, 0.35)); gr.addColorStop(0.55, base); gr.addColorStop(1, shade(base, -0.45)); g.fillStyle = gr; rr(g, -w / 2, -hh / 2, w, hh, 5);
    g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(-w / 2, -7, w, 15); g.fillStyle = 'rgba(30,17,71,.18)'; g.fillRect(w / 6, -7, w / 3, 15);
    g.fillStyle = '#e4e8f0'; g.beginPath(); g.ellipse(0, -hh / 2 + 2, w / 2, 4.5, 0, 0, 7); g.fill(); g.fillStyle = '#a7afc0'; g.beginPath(); g.ellipse(0, -hh / 2 + 2, w / 2 - 4, 2.8, 0, 0, 7); g.fill(); g.restore();
  };
  const drawBall = (g, x, y, r, a) => { g.save(); g.translate(x, y); g.rotate(a); const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#d9cfe0'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = '#ef3340'; g.lineWidth = r * 0.14; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 1.25, 0, r * 0.95, s > 0 ? 2.35 : -0.8, s > 0 ? 3.93 : 0.8); g.stroke(); } g.restore(); };
  const b = board(area, W, H, (g, dt, v) => {
    t += dt; wait -= dt; const vw = v.x1 - v.x0;
    // Rückwand, Markise, Brett, Tresen
    for (let x = Math.floor(v.x0 / 30) * 30; x < v.x1; x += 30) { g.fillStyle = (x / 30) & 1 ? '#6b3a5c' : '#74415f'; g.fillRect(x, v.y0, 30, v.y1 - v.y0); }
    const lg = g.createRadialGradient(W / 2, 150, 30, W / 2, 170, 330); lg.addColorStop(0, 'rgba(255,205,130,.5)'); lg.addColorStop(1, 'rgba(20,8,40,.45)'); g.fillStyle = lg; g.fillRect(v.x0, v.y0, vw, v.y1 - v.y0);
    const my = Math.max(v.y0, -60) + 34; for (let i = Math.floor(v.x0 / 36); i * 36 < v.x1; i++) { g.fillStyle = i & 1 ? '#ef3340' : '#fff4e2'; g.fillRect(i * 36, v.y0, 36.5, my - v.y0); g.beginPath(); g.arc(i * 36 + 18, my, 18, 0, 3.15); g.fill(); }
    for (let i = Math.floor(v.x0 / 36); i * 36 < v.x1; i++) { g.fillStyle = Math.sin(t * 4 + i * 1.7) > -0.3 ? '#ffe9a8' : '#c99a4a'; g.beginPath(); g.arc(i * 36, my + 22, 4.5, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(20,8,40,.35)'; g.fillRect(v.x0, SHELF + 18, vw, 22); g.fillStyle = '#d9a566'; g.fillRect(v.x0, SHELF, vw, 9); g.fillStyle = '#a87848'; g.fillRect(v.x0, SHELF + 9, vw, 13);
    if (next > 0) { next -= dt; if (next <= 0) stack(); }
    for (const c of cans) if (c.up) { const [x, y] = place(c); can(g, x, y, 0, c); }
    for (const c of cans) if (!c.up && c.y < v.y1 + 60) { c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; can(g, c.x, c.y, c.r, c); }
    g.fillStyle = '#2f62b5'; g.fillRect(v.x0, 420, vw, v.y1 - 420); g.fillStyle = '#ffc98a'; g.fillRect(v.x0, 412, vw, 12); g.fillStyle = 'rgba(255,255,255,.14)'; for (let x = Math.floor(v.x0 / 60) * 60; x < v.x1; x += 60) g.fillRect(x, 424, 30, v.y1 - 424);
    if (ball) {
      ball.t += dt / 0.4; const f = Math.min(1, ball.t); drawBall(g, BX + (ball.x - BX) * f, BY + (ball.y - BY) * f - Math.sin(f * Math.PI) * 46, 27 - 12 * f, f * 7); if (f >= 1) land();
    } else if (wait <= 0) {
      const dx = drag ? Math.max(-30, Math.min(30, (drag.x - from.x) * 0.25)) : 0, dy = drag ? Math.max(-34, Math.min(18, (drag.y - from.y) * 0.25)) : 0; drawBall(g, BX + dx, BY + dy, 27, dx * 0.02);
      if (aim) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(aim.x, aim.y, 13, 0, 7); g.moveTo(aim.x - 20, aim.y); g.lineTo(aim.x + 20, aim.y); g.moveTo(aim.x, aim.y - 20); g.lineTo(aim.x, aim.y + 20); g.stroke(); }
      if (!thrown) { const k = (t * 0.9) % 1; g.globalAlpha = 1 - k; g.strokeStyle = '#ffc21a'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); const y = BY - 40 - k * 60; g.moveTo(BX - 14, y + 14); g.lineTo(BX, y); g.lineTo(BX + 14, y + 14); g.stroke(); g.globalAlpha = 1; }
    }
    for (const p of pops) { p.t -= dt; g.globalAlpha = Math.max(0, Math.min(1, p.t * 2)); text(g, p.s, p.x, p.y - (0.9 - p.t) * 45, p.big ? 46 : 32, '#ffc21a', INK); g.globalAlpha = 1; } pops = pops.filter((p) => p.t > 0);
    text(g, String(score), W / 2, my + 58, 40, '#fff', INK);
  });
  area.onpointerdown = (e) => { from = drag = b.at(e); aim = null; area.setPointerCapture?.(e.pointerId); };
  area.onpointermove = (e) => { if (from) drag = b.at(e); };
  area.onpointerup = (e) => { if (!from) return; const p = b.at(e), dx = p.x - from.x, dy = p.y - from.y; from = drag = null; if (dy < -22) throwTo(BX + dx * 1.45, BY + dy * 1.45); };
  area.onpointercancel = () => { from = drag = null; };
  // Mit der Tastatur: zielen mit den Pfeilen, werfen mit der Leertaste.
  const key = (e) => {
    const m = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[e.key];
    if (m) { e.preventDefault(); aim ??= { x: W / 2, y: 260 }; aim.x = Math.max(20, Math.min(W - 20, aim.x + m[0])); aim.y = Math.max(60, Math.min(290, aim.y + m[1])); }
    if (e.key === ' ' && !e.repeat) { e.preventDefault(); aim ??= { x: W / 2, y: 260 }; throwTo(aim.x, aim.y); }
  }; addEventListener('keydown', key);
  return { stop: () => score, destroy: () => { b.destroy(); removeEventListener('keydown', key); } };
}

export const GAMES = { geisterfoto, weristdas, dosenwerfen, fahndung, punktlandung, maulwurf, krabben, turmbau, slalom, rakete, funkspruch };
