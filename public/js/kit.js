// Zeichenhelfer für die Minispiele auf dem Handy.
import { h } from './ui.js';
import { drawFace, INK, shade } from './art.js';

/** Zeichenfläche mit festen Spielkoordinaten, passt sich an jede Handygröße an. */
export function board(el, W, H, draw) {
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
export function disc(g, img, x, y, r, rim = '#fff', w = 0.12) {
  g.fillStyle = rim; g.beginPath(); g.arc(x, y, r * (1 + w), 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(img, x - r, y - r, r * 2, r * 2); g.restore();
}
export function decoy(seed, color) { const c = document.createElement('canvas'); c.width = c.height = 128; drawFace(c.getContext('2d'), 128, seed, color); return c; }
export const text = (g, s, x, y, size, color, stroke) => {
  g.font = `400 ${size}px Chango, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (stroke) { g.lineJoin = 'round'; g.lineWidth = size * 0.24; g.strokeStyle = stroke; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
};
export const rr = (g, x, y, w, hh, r) => { g.beginPath(); g.roundRect(x, y, w, hh, r); g.fill(); };
export const komma = (n, d) => n.toFixed(d).replace('.', ',');

/**
 * Zeichenfläche samt Eingaben. on.down/move/up bekommen Spielkoordinaten und die Finger-Nummer,
 * on.key(name, gedrückt) meldet tap, left, right, up und down von der Tastatur.
 */
export function pad(ctx, W, H, draw, on = {}) {
  const area = h('div.fill'); ctx.el.append(area);
  const b = board(area, W, H, draw), down = new Set();
  area.onpointerdown = (e) => { e.preventDefault(); try { area.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ } down.add(e.pointerId); on.down?.(b.at(e), e.pointerId); };
  area.onpointermove = (e) => { if (down.has(e.pointerId)) on.move?.(b.at(e), e.pointerId); };
  area.onpointerup = area.onpointercancel = (e) => { if (down.delete(e.pointerId)) on.up?.(b.at(e), e.pointerId); };
  const names = { ' ': 'tap', Enter: 'tap', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
  const key = (e) => { const n = names[e.key]; if (!n || e.repeat || !on.key) return; e.preventDefault(); on.key(n, e.type === 'keydown'); };
  addEventListener('keydown', key); addEventListener('keyup', key);
  return { b, area, destroy: () => { b.destroy(); removeEventListener('keydown', key); removeEventListener('keyup', key); } };
}
/** Aufsteigende Schrift, z. B. „+3“. */
export function pops() {
  let list = [];
  return {
    add: (s, x, y, color = '#ffc21a', size = 30) => { const b = Math.min(180, String(s).length * size * 0.36 + 6); list.push({ s: String(s), x: Math.max(b, Math.min(360 - b, x)), y, color, size, t: 0 }); },
    draw(g, dt) { for (const p of list) { p.t += dt; g.globalAlpha = Math.max(0, Math.min(1, (0.9 - p.t) * 3)); text(g, p.s, p.x, p.y - p.t * 48, p.size * Math.min(1, 0.5 + p.t * 5), p.color, INK); g.globalAlpha = 1; } list = list.filter((p) => p.t < 0.9); },
  };
}
/** Farbverlauf über die ganze sichtbare Fläche. */
export function backdrop(g, v, ...colors) {
  const q = g.createLinearGradient(0, v.y0, 0, v.y1); colors.forEach((c, i) => q.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, c));
  g.fillStyle = q; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
}
/** Spielfigur von vorn: Kegel in Spielerfarbe mit Foto. (x, y) ist der Fußpunkt. */
export function figure(g, ctx, pid, x, y, s = 1, tilt = 0, squash = 1) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s * (2 - squash), s * squash);
  g.fillStyle = shade(ctx.color(pid), -0.12); g.beginPath(); g.moveTo(-17, 0); g.quadraticCurveTo(-7, -14, -6, -30); g.lineTo(6, -30); g.quadraticCurveTo(7, -14, 17, 0); g.closePath(); g.fill();
  g.fillStyle = shade(ctx.color(pid), 0.2); g.beginPath(); g.ellipse(0, -1, 17, 4, 0, 0, 7); g.fill();
  disc(g, ctx.img(pid), 0, -44, 20, '#fff', 0.13); g.restore();
}
/** Rennleiste: zeigt, wie weit alle schon sind. */
export function raceline(g, ctx, live, mine, x0, x1, y) {
  g.lineCap = 'round'; g.strokeStyle = 'rgba(30,17,71,.45)'; g.lineWidth = 11; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  g.strokeStyle = '#ffc21a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + (x1 - x0) * mine, y); g.stroke();
  for (const p of ctx.players) if (p.id !== ctx.me && live?.[p.id]) disc(g, ctx.img(p.id), x0 + (x1 - x0) * Math.min(1, live[p.id].p || 0), y, 9, ctx.color(p.id), 0.25);
  disc(g, ctx.img(ctx.me), x0 + (x1 - x0) * Math.min(1, mine), y, 13, '#fff', 0.2);
}
/** Gibt nur alle `sec` Sekunden wahr zurück. */
export const every = (sec) => { let t = 0; return (dt) => { t += dt; if (t < sec) return false; t = 0; return true; }; };
/** Uhr, die auch bei ruckelnden Handys stimmt: Millisekunden seit dem Start. */
export const clock = (ctx) => { const t0 = performance.now() - ctx.late; return () => performance.now() - t0; };
/** Wertung für alle, die nicht ins Ziel kommen: Wer weiter ist, liegt vorn. */
export const unfinished = (p) => Math.round(80000 + (1 - Math.min(1, p)) * 9000);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
