// Handy-Minispiele aus Karls Riesenküche.
import { INK, shade } from './art.js';
import { pad, pops, backdrop, figure, clamp, text, rr } from './kit.js';

const mix = (a, b, f) => { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * clamp(f, 0, 1))).join()})`; };
/** Farbe des Teigs: 0 roh, 1 goldbraun, 2 verkohlt. */
const teig = (q) => (q < 1 ? mix('#fbeec2', '#d98f35', q ** 1.4) : mix('#d98f35', '#2a1a14', q - 1));
const oval = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };

// ---------- Pfannkuchen wenden ----------
export function pfannkuchen(ctx) {
  const { rand } = ctx, W = 360, H = 540, PX = 180, PY = 356, RX = 118, RY = 46, plan = Array.from({ length: 80 }, () => rand());
  // Nach jedem Wenden brät es etwas schneller, jeder Pfannkuchen hat dazu sein eigenes Tempo.
  let n = Math.round(ctx.part * 18), score = ctx.had, q = 0, side = 0, t = 0, air = 0, under = 0, top = 0, row = 0, start = null, shake = 0, burnt = 0, stack = [], smoke = [];
  const pop = pops(), speed = () => Math.min(0.92, 0.44 + n * 0.02) * (0.8 + plan[n % 80] * 0.45), HALF = 0.13;
  const rate = () => { const d = Math.abs(q - 1); return d < HALF * 0.75 ? 2 : d < HALF * 1.5 ? 1 : 0; };
  const flip = () => {
    if (air > 0 || burnt > 0 || t < 0.3) return;
    if (q < 0.3) { shake = 0.25; return; }
    const r = rate(), late = q > 1; row = r === 2 ? row + 1 : 0; const p = r === 2 ? 10 + Math.min(5, Math.max(0, row - 1)) : r === 1 ? 6 : 2; score += p; n++;
    pop.add(r === 2 ? (row > 2 ? `Perfekt ×${row}` : 'Perfekt!') : r === 1 ? 'Gut' : late ? 'Zu dunkel' : 'Zu blass', 180, 200, r === 2 ? '#ffc21a' : r === 1 ? '#8ff0c0' : '#ff9aa4', 32); pop.add(`+${p}`, 180, 242, '#ffffff', 26);
    ctx.sfx(r === 2 ? 'good' : r === 1 ? 'hop' : 'bad'); ctx.score(score, Math.min(1, score / 190)); under = q; air = 0.0001; shake = 0;
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; shake = Math.max(0, shake - dt);
    if (air > 0) { air += dt / 0.62; if (air >= 1) { air = 0; ctx.sfx('brutzel'); if (side) { stack.push([top, under]); side = 0; top = 0; } else { side = 1; top = under; } q = 0; } } else if (burnt > 0) { burnt -= dt; if (burnt <= 0) { side = 0; q = 0; top = 0; } } else {
      q += dt * speed(); if (q >= 1.75) { burnt = 1; row = 0; n++; ctx.sfx('knack'); pop.add('Verbrannt!', 180, 210, '#ff9aa4', 32); }
      if (Math.random() < dt * (3 + q * 9)) smoke.push({ x: PX + (Math.random() - 0.5) * 170, y: PY - 14, t: 0, d: q > 1.25 });
    }
    // Küche: Fliesen, Herd und der Koch
    backdrop(g, v, '#8fc4c0', '#a9d5cf'); g.fillStyle = 'rgba(255,255,255,.35)'; for (let y = Math.floor(v.y0 / 52) * 52; y < 300; y += 52) g.fillRect(v.x0, y, v.x1 - v.x0, 3); for (let x = Math.floor(v.x0 / 60) * 60; x < v.x1; x += 60) g.fillRect(x, v.y0, 3, 300 - v.y0);
    g.fillStyle = '#d9b27c'; g.fillRect(v.x0, 292, v.x1 - v.x0, v.y1 - 292); g.fillStyle = '#c1965d'; g.fillRect(v.x0, 292, v.x1 - v.x0, 8); g.fillStyle = '#4b4552'; rr(g, 22, 318, 316, 130, 26); g.fillStyle = '#332e3a'; rr(g, 30, 324, 300, 116, 22);
    oval(g, PX, PY + 22, 124, 48, '#6b3b2a'); for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.283; oval(g, PX + Math.cos(a) * 118, PY + 24 + Math.sin(a) * 42 - 4, 6, 12 + Math.sin(t * 17 + k * 2) * 4, k % 2 ? '#3f9cf0' : '#8fd0ff'); }
    // Teller mit fertigen Pfannkuchen
    oval(g, 300, 278, 50, 15, 'rgba(60,30,10,.25)'); oval(g, 300, 274, 48, 14, '#fbf6ea'); oval(g, 300, 272, 36, 9, '#e4dccb'); const show = stack.slice(-11); show.forEach(([a, b], k) => { const y = 270 - k * 7; oval(g, 300 + Math.sin(k * 3) * 2, y + 3, 33, 9, teig(b * 0.8)); oval(g, 300 + Math.sin(k * 3) * 2, y, 33, 9, teig(a)); });
    if (show.length) { const y = 266 - (show.length - 1) * 7; g.fillStyle = '#ffe27a'; rr(g, 291, y - 5, 17, 9, 3); }
    figure(g, ctx, ctx.me, 62, 292, 1.35, Math.sin(t * 2) * 0.03, air > 0 ? 1.06 : 1); g.save(); g.translate(62, 292 - 86); g.fillStyle = '#fff'; for (const [a, b, c] of [[-13, -14, 13], [13, -14, 13], [0, -21, 15]]) oval(g, a, b, c, c, '#fff'); rr(g, -18, -10, 36, 17, 4); g.strokeStyle = 'rgba(30,17,71,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-18, 1); g.lineTo(18, 1); g.stroke(); g.restore();
    // Pfanne, beim Wenden kippt sie kurz
    const kick = air > 0 && air < 0.25 ? Math.sin((air / 0.25) * Math.PI) : 0; g.save(); g.translate(PX + (shake ? Math.sin(t * 70) * 5 : 0), PY - kick * 16); g.rotate(-kick * 0.07);
    g.strokeStyle = '#1f1a24'; g.lineCap = 'round'; g.lineWidth = 27; g.beginPath(); g.moveTo(66, 40); g.lineTo(126, 176); g.stroke(); g.strokeStyle = '#8a4a2a'; g.lineWidth = 17; g.beginPath(); g.moveTo(88, 90); g.lineTo(126, 176); g.stroke();
    oval(g, 0, 12, RX + 13, RY + 12, '#17131c'); oval(g, 0, 0, RX + 13, RY + 10, '#57505f'); oval(g, 0, 3, RX + 4, RY + 4, '#2b2631'); oval(g, -26, -8, 62, 15, 'rgba(255,255,255,.05)');
    if (!air) {
      const ed = burnt > 0 ? 2 : q, bob = Math.sin(t * 24) * Math.min(1, q) * 0.8; oval(g, 0, 5 + bob, 96, 35, teig(ed)); oval(g, 0, 1 + bob, 94, 33, burnt > 0 ? '#33211a' : mix('#fbeec2', '#f3d489', side ? 1 : q * 0.8)); if (side && !burnt) { oval(g, 0, 0 + bob, 84, 28, teig(top)); g.fillStyle = 'rgba(90,40,10,.16)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(Math.cos(k * 2.4) * 16 * Math.sqrt(k), Math.sin(k * 2.4) * 6 * Math.sqrt(k), 9, 4, k, 0, 7); g.fill(); } }
      // Blasen im Teig zeigen, wie weit er ist
      if (!side && !burnt) for (let k = 0; k < 16; k++) if (q > 0.25 + k * 0.045) { const a = k * 2.4, r = Math.sqrt((k + 0.5) / 16); g.strokeStyle = 'rgba(150,95,30,.55)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(Math.cos(a) * 78 * r, Math.sin(a) * 26 * r, 4.5, 2.4, 0, 0, 7); g.stroke(); }
      if (!burnt) { g.strokeStyle = teig(q); g.lineWidth = 7; g.beginPath(); g.ellipse(0, 2 + bob, 94, 33, 0, 0, 7); g.stroke(); }
    } g.restore();
    if (air > 0) { const e = air, land = side ? [300, 262 - Math.min(11, stack.length) * 7, 0.36] : [PX, PY, 1], x = PX + (land[0] - PX) * e, y = PY + (land[1] - PY) * e - Math.sin(e * Math.PI) * 215, c = Math.cos(e * Math.PI * (side ? 2 : 3)), s = 1 + (land[2] - 1) * e; oval(g, x, y + 5 * s, 94 * s, Math.max(6, Math.abs(c) * 46) * s, teig(c > 0 ? under : top)); oval(g, x, y, 92 * s, Math.max(4, Math.abs(c) * 44) * s, c > 0 ? (side ? teig(top) : '#f7dfa0') : teig(under)); }
    for (const w of smoke) { w.t += dt; oval(g, w.x + Math.sin(w.t * 4 + w.x) * 6, w.y - w.t * 70, 7 + w.t * 12, 7 + w.t * 12, w.d ? `rgba(60,50,55,${0.34 * (1 - w.t)})` : `rgba(255,255,255,${0.3 * (1 - w.t)})`); } smoke = smoke.filter((w) => w.t < 1);
    // Bräunungsanzeige
    const X0 = 36, BW = 288, at = (k) => X0 + (Math.min(k, 1.75) / 1.75) * BW; g.fillStyle = INK; rr(g, X0 - 6, 466, BW + 12, 34, 17); const gr = g.createLinearGradient(X0, 0, X0 + BW, 0); for (let k = 0; k <= 10; k++) gr.addColorStop(k / 10, teig((k / 10) * 1.75)); g.fillStyle = gr; rr(g, X0, 472, BW, 22, 11);
    g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.strokeRect(at(1 - HALF * 0.75), 467, at(1 + HALF * 0.75) - at(1 - HALF * 0.75), 32); if (!air && !burnt) { const x = at(q); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 474); g.lineTo(x - 11, 454); g.lineTo(x + 11, 454); g.closePath(); g.fill(); g.stroke(); }
    if (!air && !burnt && rate() === 2) { g.strokeStyle = '#ffc21a'; g.lineWidth = 6; g.beginPath(); g.moveTo(180, 324); g.lineTo(180, 282); g.moveTo(164, 298); g.lineTo(180, 280); g.lineTo(196, 298); g.stroke(); }
    g.fillStyle = 'rgba(30,17,71,.55)'; rr(g, 118, 14, 124, 46, 23); text(g, String(score), 180, 38, 28, '#fff'); if (t < 5 && !score) { text(g, 'Goldbraun?', 180, 94, 22, '#fff', INK); text(g, 'Dann hochwischen!', 180, 124, 19, '#fff', INK); } pop.draw(g, dt);
  }, { down: (e, id) => { start = { ...e, id }; }, move: (e, id) => { if (start && start.id === id && start.y - e.y > 42) { start = null; flip(); } }, up: () => { start = null; }, key: (k, d) => d && (k === 'up' || k === 'tap') && flip() });
  return { stop: () => score, destroy: p.destroy };
}

// ---------- Burger bauen ----------
const ZUTAT = [['Fleisch', '#7a4326', 17], ['Käse', '#ffc62e', 9], ['Salat', '#6cc04a', 11], ['Tomate', '#e8402e', 11], ['Zwiebel', '#d9b3e8', 10], ['Gurke', '#4f9a3c', 9]];
/** Eine Schicht von der Seite, y ist die Unterkante. */
function schicht(g, k, x, y, w = 1) {
  const h = k < 0 ? 0 : ZUTAT[k][2] * w, R = 58 * w, c = k < 0 ? '' : ZUTAT[k][1];
  if (k === -1) { g.fillStyle = '#d9914a'; g.beginPath(); g.roundRect(x - R, y - 18 * w, R * 2, 18 * w, [4 * w, 4 * w, 12 * w, 12 * w]); g.fill(); g.fillStyle = '#f6dca6'; g.fillRect(x - R + 2 * w, y - 18 * w, R * 2 - 4 * w, 5 * w); return 18 * w; }
  if (k === -2) { g.fillStyle = '#d9914a'; g.beginPath(); g.moveTo(x - R, y); g.bezierCurveTo(x - R, y - 46 * w, x + R, y - 46 * w, x + R, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(x - 18 * w, y - 25 * w, 22 * w, 5 * w, -0.2, 0, 7); g.fill(); g.fillStyle = '#fff3cf'; for (const [a, b] of [[-30, 14], [-12, 24], [8, 28], [26, 19], [-2, 15], [38, 10]]) { g.beginPath(); g.ellipse(x + a * w, y - b * w, 3.6 * w, 2 * w, a, 0, 7); g.fill(); } return 36 * w; }
  g.fillStyle = c;
  if (k === 0) { rr(g, x - R - 1 * w, y - h, R * 2 + 2 * w, h, 8 * w); g.fillStyle = shade(c, 0.16); for (let i = 0; i < 6; i++) rr(g, x - R + (8 + i * 18) * w, y - h + 3 * w, 9 * w, 3 * w, 1.5 * w); }
  if (k === 1) { rr(g, x - R - 3 * w, y - h, R * 2 + 6 * w, h * 0.6, 2 * w); g.beginPath(); g.moveTo(x - 34 * w, y - h * 0.5); g.lineTo(x - 14 * w, y + 8 * w); g.lineTo(x + 6 * w, y - h * 0.5); g.moveTo(x + 20 * w, y - h * 0.5); g.lineTo(x + 34 * w, y + 5 * w); g.lineTo(x + 48 * w, y - h * 0.5); g.fill(); }
  if (k === 2) { g.beginPath(); g.moveTo(x - R - 7 * w, y - h * 0.3); for (let i = 0; i <= 14; i++) g.lineTo(x - R - 7 * w + ((R * 2 + 14 * w) * i) / 14, y - (i % 2 ? h * 1.05 : h * 0.55)); for (let i = 14; i >= 0; i--) g.lineTo(x - R - 7 * w + ((R * 2 + 14 * w) * i) / 14, y - (i % 2 ? h * 0.35 : -h * 0.15)); g.fill(); }
  if (k === 3) for (const a of [-29, 29]) { g.fillStyle = c; rr(g, x + (a - 28) * w, y - h, 56 * w, h, 5 * w); g.fillStyle = '#ff8a72'; rr(g, x + (a - 22) * w, y - h + 3 * w, 44 * w, h - 6 * w, 2.5 * w); }
  if (k === 4) for (const a of [-38, 0, 38]) { g.fillStyle = c; rr(g, x + (a - 21) * w, y - h, 42 * w, h, 5 * w); g.fillStyle = '#f7e8fb'; rr(g, x + (a - 14) * w, y - h + 3 * w, 28 * w, h - 6 * w, 2 * w); }
  if (k === 5) for (const a of [-39, -13, 13, 39]) { g.fillStyle = c; rr(g, x + (a - 13) * w, y - h, 25 * w, h, 4 * w); g.fillStyle = '#b8dc8a'; rr(g, x + (a - 9) * w, y - h + 2.5 * w, 17 * w, h - 5 * w, 2 * w); }
  return h;
}
const hoehe = (l) => l.reduce((a, k) => a + ZUTAT[k][2], 0);
export function burger(ctx) {
  const { rand } = ctx, W = 360, H = 540, plan = Array.from({ length: 40 }, () => { const l = []; while (l.length < 8) { const k = rand.int(6); if (k !== l.at(-1)) l.push(k); } return l; });
  let score = ctx.had, i = Math.round(ctx.part * 9), len = clamp(3 + Math.floor(score / 8), 3, 7), st = 'zeigen', t = 0, all = 0, got = [], fall = [], bad = -1, press = -1, pt = 0; const pop = pops();
  const order = () => plan[i % 40].slice(0, len), lookTime = () => 0.9 + len * 0.5, cell = (k) => [14 + (k % 3) * 113, 384 + Math.floor(k / 3) * 76, 106, 69];
  const next = (d) => { len = clamp(len + d, 3, 7); i++; st = 'zeigen'; t = 0; got = []; bad = -1; };
  const tap = (k) => {
    if (st === 'zeigen') { if (t > 0.35) { st = 'bauen'; t = 0; } else return; } else if (st !== 'bauen') return;
    press = k; pt = 0.18; const o = order();
    if (o[got.length] !== k) { bad = o[got.length]; st = 'falsch'; t = 0; fall = [...got, k].map((q, n) => ({ k: q, x: 0, y: n * 12, vx: (Math.random() - 0.5) * 260, vy: 130 + Math.random() * 160, r: 0 })); ctx.sfx('bad'); pop.add('Falsch!', 180, 150, '#ff9aa4', 32); return; }
    got.push(k); fall = [{ drop: 1 }]; ctx.sfx('plopp');
    if (got.length === o.length) { st = 'fertig'; t = 0; score += o.length; ctx.score(score, Math.min(1, score / 45)); ctx.sfx('good'); pop.add(`+${o.length}`, 180, 130, '#ffc21a', 40); }
  };
  const p = pad(ctx, W, H, (g, dt, v) => {
    t += dt; all += dt; pt = Math.max(0, pt - dt); if (st === 'zeigen' && t > lookTime()) { st = 'bauen'; t = 0; } if (st === 'fertig' && t > 0.85) next(1); if (st === 'falsch' && t > 1.5) next(-1); const o = order();
    // Imbiss
    backdrop(g, v, '#f6c98a', '#f9dfb4'); for (let x = Math.floor(v.x0 / 44), n = 0; x * 44 < v.x1; x++, n++) { g.fillStyle = x & 1 ? '#fff6e4' : '#e0503c'; g.beginPath(); g.roundRect(x * 44, v.y0, 44, 74 - v.y0, [0, 0, 22, 22]); g.fill(); }
    g.fillStyle = '#b06a3a'; g.fillRect(v.x0, 340, v.x1 - v.x0, v.y1); g.fillStyle = '#c98750'; g.fillRect(v.x0, 340, v.x1 - v.x0, 12);
    figure(g, ctx, ctx.me, 50, 340, 1.3, Math.sin(all * 2) * 0.03, st === 'fertig' ? 1 + Math.sin(t * 16) * 0.06 : 1);
    if (st === 'zeigen') { // Bestellzettel
      const n = o.length, k0 = Math.min(1.25, 200 / (hoehe(o) + 54 + n * 5)), x = 214, k = Math.min(1, t * 6); g.save(); g.translate(x, 214); g.scale(k, k); g.rotate(-0.02); g.fillStyle = 'rgba(60,20,0,.2)'; rr(g, -112, -122, 232, 254, 12); g.fillStyle = '#fffdf6'; rr(g, -118, -130, 232, 254, 12); g.fillStyle = INK; rr(g, -26, -140, 48, 18, 8);
      let y = 112; y -= schicht(g, -1, 8, y, k0) + 5 * k0; o.forEach((q, j) => { const h = ZUTAT[q][2] * k0; text(g, String(j + 1), -86, y - h / 2, 15, INK); y -= schicht(g, q, 8, y, k0) + 5 * k0; }); schicht(g, -2, 8, y, k0); if (i === 0 && !score) { text(g, 'Von unten', 0, -98, 18, INK); text(g, 'nach oben merken', 0, -76, 15, INK); } g.restore();
      g.fillStyle = 'rgba(30,17,71,.25)'; rr(g, 104, 350, 220, 10, 5); g.fillStyle = '#1fa84a'; rr(g, 104, 350, 220 * Math.max(0, 1 - t / lookTime()), 10, 5);
    } else {
      const slide = st === 'fertig' ? Math.max(0, t - 0.45) * 900 : 0, x = 205 + slide; oval(g, x, 336, 84, 13, 'rgba(60,20,0,.22)'); oval(g, x, 331, 82, 12, '#fbf6ea'); let y = 330; y -= schicht(g, -1, x, y);
      if (st !== 'falsch') { if (fall[0]?.drop) fall[0].drop = Math.max(0, fall[0].drop - dt * 7); got.forEach((q, j) => { const d = j === got.length - 1 && fall[0]?.drop ? fall[0].drop * 70 : 0; y -= schicht(g, q, x, y - d); }); if (st === 'fertig') schicht(g, -2, x, y - Math.max(0, 1 - t * 6) * 70); } else {
        for (const f of fall) { f.vy -= 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vx * dt * 0.02; if (f.y > -260) { g.save(); g.translate(x + f.x, y - f.y); g.rotate(f.r); schicht(g, f.k, 0, 0); g.restore(); } }
        text(g, `Hier fehlte: ${ZUTAT[bad][0]}`, 205, 214, 19, '#fff', INK);
      }
      if (st === 'bauen') for (let j = 0; j < o.length; j++) { g.fillStyle = j < got.length ? '#1fa84a' : 'rgba(30,17,71,.25)'; g.beginPath(); g.arc(205 + (j - (o.length - 1) / 2) * 22, 359, 6.5, 0, 7); g.fill(); }
    }
    // Zutaten
    for (let k = 0; k < 6; k++) { const [x, y, w, h] = cell(k), on = press === k && pt > 0, hint = st === 'falsch' && bad === k && Math.sin(t * 14) > 0; g.fillStyle = 'rgba(60,20,0,.3)'; rr(g, x, y + 5, w, h, 14); g.fillStyle = hint ? '#ffe27a' : '#fffaf0'; rr(g, x, y + (on ? 4 : 0), w, h, 14); schicht(g, k, x + w / 2, y + 36 + (on ? 4 : 0), 0.72); text(g, ZUTAT[k][0], x + w / 2, y + 54 + (on ? 4 : 0), 15, INK); }
    g.fillStyle = INK; rr(g, 264, 12, 84, 46, 23); text(g, String(score), 306, 36, 28, '#fff'); if (i === 0 && !got.length && st === 'bauen') text(g, 'Jetzt nachbauen', 205, 214, 20, '#fff', INK); pop.draw(g, dt);
  }, { down: (e) => { for (let k = 0; k < 6; k++) { const [x, y, w, h] = cell(k); if (e.x >= x - 4 && e.x <= x + w + 4 && e.y >= y - 3 && e.y <= y + h + 4) tap(k); } } });
  // Mit Tastatur: Zahlen 1 bis 6
  const num = (e) => { const k = +e.key - 1; if (k >= 0 && k < 6 && !e.repeat) tap(k); }; addEventListener('keydown', num);
  return { stop: () => score, destroy: () => { p.destroy(); removeEventListener('keydown', num); } };
}
