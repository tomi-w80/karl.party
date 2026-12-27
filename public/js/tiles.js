// Zeichnet die Spielfelder: ein Kreis in der Feldfarbe mit einem eigenen Symbol.
import { FIELDS } from '/shared/rules.js';
const INK = '#1e1147', DARK = ['start', 'glueck', 'warp'];

export function drawTile(g, type) {
  const fg = DARK.includes(type) ? INK : type === 'karl' ? '#ffc21a' : '#fff', line = (w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = FIELDS[type].hex; g.beginPath(); g.arc(64, 64, 55, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = fg; g.lineCap = g.lineJoin = 'round';
  if (type === 'plus') { line(16, [64, 38], [64, 90]); line(16, [38, 64], [90, 64]); }
  if (type === 'minus') line(16, [38, 64], [90, 64]);
  if (type === 'event') { line(17, [64, 32], [64, 70]); g.beginPath(); g.arc(64, 95, 10, 0, 7); g.fill(); }
  if (type === 'item') { g.lineWidth = 9; g.strokeRect(38, 58, 52, 34); g.strokeRect(33, 42, 62, 16); line(9, [64, 42], [64, 92]); g.beginPath(); g.ellipse(52, 33, 11, 7, 0.5, 0, 7); g.moveTo(87, 33); g.ellipse(76, 33, 11, 7, -0.5, 0, 7); g.stroke(); }
  if (type === 'karl') { g.beginPath(); for (const [x, y] of [[32, 88], [26, 42], [48, 60], [64, 34], [80, 60], [102, 42], [96, 88]]) g.lineTo(x, y); g.closePath(); g.fill(); }
  if (type === 'start') { line(9, [46, 98], [46, 32]); g.fillStyle = '#ef3340'; g.fillRect(50, 32, 46, 32); g.fillStyle = '#fff'; g.fillRect(50, 32, 15, 16); g.fillRect(80, 32, 16, 16); g.fillRect(65, 48, 15, 16); }
  if (type === 'shop') { g.beginPath(); g.moveTo(34, 52); g.lineTo(94, 52); g.lineTo(88, 98); g.lineTo(40, 98); g.closePath(); g.fill(); g.lineWidth = 9; g.beginPath(); g.arc(64, 52, 17, Math.PI, 0); g.stroke(); g.fillStyle = FIELDS.shop.hex; g.beginPath(); g.arc(52, 66, 5, 0, 7); g.arc(76, 66, 5, 0, 7); g.fill(); }
  if (type === 'warp') { g.lineWidth = 11; g.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.2, r = 4 + i * 0.6; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.stroke(); }
  if (type === 'glueck') { for (const [x, y] of [[50, 48], [78, 48], [50, 74], [78, 74]]) { g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); } line(9, [64, 62], [70, 102]); }
  if (type === 'pech') { g.beginPath(); g.moveTo(74, 26); g.lineTo(42, 70); g.lineTo(62, 70); g.lineTo(52, 104); g.lineTo(88, 56); g.lineTo(67, 56); g.closePath(); g.fillStyle = '#ffc21a'; g.fill(); }
  if (type === 'duell') { line(11, [36, 34], [90, 94]); line(11, [92, 34], [38, 94]); line(9, [74, 98], [98, 76]); line(9, [54, 98], [30, 76]); }
}
export function tileCanvas(type) { const c = document.createElement('canvas'); c.width = c.height = 128; drawTile(c.getContext('2d'), type); return c; }
export const tileIcon = tileCanvas;
