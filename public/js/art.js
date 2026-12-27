// Gezeichnete Grafik: Gesichter, Symbole, Karl.
import { colorHex } from '/shared/rules.js';
import { iconNeu, itemNeu, gameArtNeu } from './art-neu.js';

export const INK = '#1e1147';

const hash = (s) => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; };
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Ersatzgesicht für alle ohne Foto. */
export function drawFace(g, S, seed, color) {
  const n = hash(seed), pick = (a, s) => a[(n >>> s) % a.length];
  const skin = pick(['#ffdcb8', '#f2bd8e', '#d9976a', '#a86a43', '#7a4a2e', '#ffe6cd'], 3);
  const hair = pick(['#3b2417', '#1f1a24', '#8a4b20', '#e2ad3b', '#c9542b', '#b8b8c6'], 7);
  const u = S / 100;
  g.save(); g.scale(u, u);
  g.fillStyle = color; g.fillRect(0, 0, 100, 100);
  g.fillStyle = shade(color, 0.22); g.beginPath(); g.arc(50, 108, 46, 0, 7); g.fill();
  const style = (n >>> 11) % 5;
  g.fillStyle = hair;
  if (style === 1) { g.beginPath(); g.ellipse(50, 56, 37, 40, 0, 0, 7); g.fill(); }
  if (style === 2) { for (const x of [18, 82]) { g.beginPath(); g.arc(x, 40, 13, 0, 7); g.fill(); } }
  g.fillStyle = skin;
  g.beginPath(); g.ellipse(50, 55, 30, 33, 0, 0, 7); g.fill();
  g.beginPath(); g.arc(20, 57, 7, 0, 7); g.arc(80, 57, 7, 0, 7); g.fill();
  g.fillStyle = hair;
  g.beginPath();
  if (style === 0) { g.moveTo(19, 48); g.bezierCurveTo(16, 10, 84, 10, 81, 48); g.bezierCurveTo(70, 34, 40, 40, 19, 48); }
  else if (style === 3) { for (let i = 0; i < 7; i++) { const x = 20 + i * 10; g.moveTo(x - 8, 40); g.lineTo(x, 12 + (i % 2) * 6); g.lineTo(x + 8, 40); } }
  else if (style === 4) { g.ellipse(50, 24, 13, 9, 0, 0, 7); }
  else { g.moveTo(19, 50); g.bezierCurveTo(18, 12, 82, 12, 81, 50); g.bezierCurveTo(60, 28, 40, 28, 19, 50); }
  g.fill();
  // Augen, Nase, Mund
  g.fillStyle = '#fff'; for (const x of [38, 62]) { g.beginPath(); g.ellipse(x, 53, 7.5, 9, 0, 0, 7); g.fill(); }
  g.fillStyle = INK; const look = ((n >>> 15) % 3) - 1;
  for (const x of [38, 62]) { g.beginPath(); g.arc(x + look * 2, 54, 4, 0, 7); g.fill(); }
  if ((n >>> 18) % 4 === 0) { g.strokeStyle = INK; g.lineWidth = 2.6; for (const x of [38, 62]) { g.beginPath(); g.arc(x, 53, 11, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(49, 53); g.lineTo(51, 53); g.stroke(); }
  g.fillStyle = shade(skin, -0.18); g.beginPath(); g.ellipse(50, 64, 5, 4, 0, 0, 7); g.fill();
  const mouth = (n >>> 20) % 3;
  g.strokeStyle = INK; g.fillStyle = '#8c1c33'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
  if (mouth === 0) { g.arc(50, 69, 11, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
  else if (mouth === 1) { g.arc(50, 71, 9, 0, Math.PI); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(42, 71, 16, 3); }
  else { g.moveTo(42, 76); g.quadraticCurveTo(52, 80, 59, 73); g.stroke(); }
  if ((n >>> 23) % 5 === 0) { g.fillStyle = hair; g.beginPath(); g.moveTo(50, 67); g.bezierCurveTo(40, 64, 34, 70, 32, 75); g.bezierCurveTo(42, 75, 47, 73, 50, 70); g.bezierCurveTo(53, 73, 58, 75, 68, 75); g.bezierCurveTo(66, 70, 60, 64, 50, 67); g.fill(); }
  g.restore();
}

// ---------- Profilbilder ----------
const cache = new Map();
const listeners = new Set();
export const onAvatar = (f) => { listeners.add(f); return () => listeners.delete(f); };

/** Liefert ein Canvas mit dem Bild. Ist das Foto noch nicht geladen, wird es nachgereicht. */
export function avatar(p, code) {
  const key = `${p.id}|${p.av}|${p.color}`;
  let e = cache.get(p.id);
  if (e?.key === key) return e;
  const canvas = e?.canvas || Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const g = canvas.getContext('2d');
  const old = e;
  e = { key, canvas, url: null, rev: (old?.rev || 0) + 1 };
  cache.set(p.id, e);
  if (p.av && code) {
    e.url = `/avatar/${code}/${p.id}?v=${p.av}`;
    const img = new Image();
    if (!old) drawFace(g, 256, p.name + p.id, colorHex(p.color));
    img.onload = () => { if (cache.get(p.id) !== e) return; g.drawImage(img, 0, 0, 256, 256); e.rev++; for (const f of listeners) f(p.id); };
    img.src = e.url;
  } else {
    drawFace(g, 256, p.name + p.id, colorHex(p.color));
    e.url = canvas.toDataURL('image/png');
    queueMicrotask(() => { for (const f of listeners) f(p.id); });
  }
  return e;
}

// ---------- Symbole ----------
const svg = (body, vb = '0 0 32 32') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
export const icon = {
  taler: svg('<circle cx="16" cy="16" r="14" fill="#d98a00"/><circle cx="16" cy="15" r="13" fill="#ffc21a"/><circle cx="16" cy="15" r="9.5" fill="none" stroke="#d98a00" stroke-width="1.6"/><path d="M12.5 9.5v11M20 9.5l-6.5 5.6L20 20.5" fill="none" stroke="#9a5b00" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  krone: svg('<path d="M4 25 2.5 9.5l7.5 6L16 5l6 10.5 7.5-6L28 25z" fill="#ffc21a" stroke="#1e1147" stroke-width="2" stroke-linejoin="round"/><path d="M4 25h24v3.5H4z" fill="#ef3340" stroke="#1e1147" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="19" r="2.2" fill="#2b6bf3"/>'),
  wuerfel: svg('<rect x="4" y="4" width="24" height="24" rx="6" fill="#fff" stroke="#1e1147" stroke-width="2"/><g fill="#1e1147"><circle cx="11" cy="11" r="2.3"/><circle cx="21" cy="21" r="2.3"/><circle cx="16" cy="16" r="2.3"/><circle cx="21" cy="11" r="2.3"/><circle cx="11" cy="21" r="2.3"/></g>'),
  kamera: svg('<path d="M3 11a3 3 0 0 1 3-3h4l2-3h8l2 3h4a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="currentColor"/><circle cx="16" cy="17" r="6" fill="#fff"/><circle cx="16" cy="17" r="3.4" fill="currentColor"/>'),
  galerie: svg('<rect x="3" y="6" width="26" height="20" rx="3.5" fill="currentColor"/><path d="m6 23 7-9 5 6 3-3 5 6z" fill="#fff"/><circle cx="21.5" cy="11.5" r="2.3" fill="#fff"/>'),
  karte: svg('<path d="m3 8 8-3 10 3 8-3v19l-8 3-10-3-8 3z" fill="currentColor"/><path d="M11 5v19M21 8v19" stroke="#fff" stroke-width="1.8"/>'),
  ton: svg('<path d="M4 12h5l7-6v20l-7-6H4z" fill="currentColor"/><path d="M20 11q4 5 0 10M23.5 8q6.5 8 0 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
  stumm: svg('<path d="M4 12h5l7-6v20l-7-6H4z" fill="currentColor"/><path d="m20 12 8 8m0-8-8 8" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
  menue: svg('<path d="M5 9h22M5 16h22M5 23h22" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>'),
  teilen: svg('<path d="M16 20V4m-6 6 6-6 6 6M6 17v10h20V17" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  ...iconNeu,
};
export const itemIcon = {
  ...itemNeu,
  doppel: svg('<rect x="2" y="9" width="17" height="17" rx="4" fill="#ef3340" stroke="#1e1147" stroke-width="2"/><rect x="13" y="4" width="17" height="17" rx="4" fill="#fff" stroke="#1e1147" stroke-width="2"/><g fill="#1e1147"><circle cx="18" cy="9" r="1.7"/><circle cx="25" cy="16" r="1.7"/><circle cx="21.5" cy="12.5" r="1.7"/></g>'),
  wunsch: svg('<rect x="4" y="4" width="24" height="24" rx="6" fill="#9333ea" stroke="#1e1147" stroke-width="2"/><path d="m16 8 2.4 5.2 5.6.7-4.1 3.9 1 5.6-4.9-2.8-4.9 2.8 1-5.6L8 13.9l5.6-.7z" fill="#ffc21a"/>'),
  klau: svg('<path d="M9 28v-7l-4-6 2.5-2L11 16V6a2 2 0 0 1 4 0v7-9a2 2 0 0 1 4 0v9-7a2 2 0 0 1 4 0v8-4a2 2 0 0 1 4 0v9l-4 9z" fill="#2b2440" stroke="#1e1147" stroke-width="1.5" stroke-linejoin="round"/><circle cx="17" cy="20" r="4" fill="#ffc21a"/>'),
  tausch: svg('<path d="M4 12h17l-5-6M28 20H11l5 6" fill="none" stroke="#1e1147" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 12h17l-5-6" fill="none" stroke="#2b9cf3" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 20H11l5 6" fill="none" stroke="#ff7a1a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  express: svg('<path d="M7 13h18v17H7z" fill="#ffc21a" stroke="#1e1147" stroke-width="2"/><path d="M4 7h24v8H4z" fill="#ffd75e" stroke="#1e1147" stroke-width="2" stroke-linejoin="round"/><path d="M11 17v11M9 9v4" stroke="#fff6cf" stroke-width="2.6" stroke-linecap="round"/><path d="M16 1v5m-3-2.500 3 3 3-3" stroke="#1fc78a" stroke-width="2.200" fill="none" stroke-linecap="round"/>'),
};

/** Karl selbst, der Gastgeber. */
export const karlSvg = svg(`
  <path d="M18 100c0-26 14-34 32-34s32 8 32 34z" fill="#9333ea"/><path d="M42 66h16l3 34H39z" fill="#fff"/>
  <g fill="#1e1147"><circle cx="46" cy="84" r="1.8"/><circle cx="54" cy="90" r="1.8"/><circle cx="47" cy="95" r="1.8"/></g>
  <ellipse cx="50" cy="47" rx="25" ry="25" fill="#ffd2a6"/>
  <path d="M25 48c-1 26 12 33 25 33s26-7 25-33c-4 9-10 10-14 9-5-2-8-3-11-3s-6 1-11 3c-4 1-10 0-14-9z" fill="#c9542b"/>
  <path d="M37 61c5-5 10-4 13-1 3-3 8-4 13 1-4 4-9 4-13 2-4 2-9 2-13-2z" fill="#8f3417"/>
  <path d="M43 68q7 6 14 0" fill="#7d1530"/><ellipse cx="50" cy="55" rx="6" ry="5" fill="#f3a77b"/>
  <g fill="#fff"><ellipse cx="40" cy="45" rx="6" ry="7"/><ellipse cx="60" cy="45" rx="6" ry="7"/></g><g fill="#1e1147"><circle cx="41.5" cy="46" r="3.2"/><circle cx="58.5" cy="46" r="3.2"/></g>
  <path d="M32 35q7-5 13-1M55 34q7-4 13 1" stroke="#8f3417" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  <path d="m24 30-5-25 16 11L50 0l15 16L81 5l-5 25z" fill="#ffc21a" stroke="#1e1147" stroke-width="2.6" stroke-linejoin="round"/><path d="M24 24h52v8H24z" fill="#ef3340" stroke="#1e1147" stroke-width="2.6" stroke-linejoin="round"/><circle cx="50" cy="16" r="3.5" fill="#2b6bf3"/>`, '0 -4 100 104');

// ---------- Bilder für die Minispiel-Ankündigung ----------
const face = (x, y, r, c = '#ffd2a6') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#fff" stroke-width="3"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.1}" r="${r * 0.13}" fill="#1e1147"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.1}" r="${r * 0.13}" fill="#1e1147"/><path d="M${x - r * 0.4} ${y + r * 0.3}q${r * 0.4} ${r * 0.4} ${r * 0.8} 0" stroke="#1e1147" stroke-width="2" fill="none" stroke-linecap="round"/>`;
const coin = (x, y, r) => `<circle cx="${x}" cy="${y + 1.5}" r="${r}" fill="#d98a00"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffc21a"/><circle cx="${x}" cy="${y}" r="${r * 0.68}" fill="none" stroke="#d98a00" stroke-width="${r * 0.14}"/>`;
const pic = (b) => svg(b, '0 0 120 90');
export const gameArt = {
  weristdas: pic(`<rect x="24" y="8" width="72" height="72" rx="9" fill="#fff"/>${[...'334433' + '342243' + '411114' + '451154' + '311113' + '631136'].map((c, i) => `<path d="M${28 + (i % 6) * 10.7} ${12 + Math.floor(i / 6) * 10.7}h10.8v10.8h-10.8z" fill="${{ 1: '#ffd2a6', 2: '#8a4b20', 3: '#2b9cf3', 4: '#5a3a22', 5: '#1e1147', 6: '#1f7fd0' }[c]}"/>`).join('')}<circle cx="96" cy="70" r="17" fill="#ffc21a"/><path d="M90 65c0-9 13-9 13-1 0 5-6 5-6 10m0 5v1" stroke="#1e1147" stroke-width="4.5" stroke-linecap="round" fill="none"/>`),
  autoscooter: pic(`<path d="M0 62h120v28H0z" fill="#3a3560"/><g><rect x="8" y="46" width="46" height="22" rx="11" fill="#ef3340"/><rect x="4" y="60" width="54" height="10" rx="5" fill="#1e1147"/><path d="M14 48V4" stroke="#d5dcea" stroke-width="3"/>${face(32, 34, 14)}</g><g><rect x="68" y="46" width="46" height="22" rx="11" fill="#2b6bf3"/><rect x="64" y="60" width="54" height="10" rx="5" fill="#1e1147"/><path d="M108 48V4" stroke="#d5dcea" stroke-width="3"/>${face(90, 34, 14, '#a7dc8b')}</g><path d="m61 44 3 8 8-2-5 7 7 5-8 1 1 8-6-6-6 6 1-8-8-1 7-5-5-7 8 2z" fill="#ffc21a"/>`),
  lichtaus: pic(`<path d="M34 48 112 14v66z" fill="#ffd97a"/><path d="M34 48 112 26v42z" fill="#fff1c0"/>${face(24, 50, 17)}<rect x="33" y="44" width="13" height="9" rx="3" fill="#8b93a8"/><path d="M46 41v15l6 3V38z" fill="#d5dcea"/>${face(88, 48, 16, '#a7dc8b')}<g fill="#dfe8ff"><ellipse cx="52" cy="14" rx="2.6" ry="4"/><ellipse cx="61" cy="14" rx="2.6" ry="4"/><ellipse cx="60" cy="82" rx="2.6" ry="4"/><ellipse cx="69" cy="82" rx="2.6" ry="4"/></g>`),
  geisterfoto: pic(`<circle cx="101" cy="17" r="10" fill="#f4f1dc"/><path d="M39 48c0-17 9-28 21-28s21 11 21 28v28l-7-6-7 6-7-6-7 6-7-6-7 6z" fill="#dfe8ff"/><g fill="#1e1147"><ellipse cx="53" cy="42" rx="3.4" ry="5"/><ellipse cx="67" cy="42" rx="3.4" ry="5"/><ellipse cx="60" cy="55" rx="4" ry="5.5"/></g><path d="M22 24V9h16M98 24V9H82M22 66v15h16M98 66v15H82" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="13" r="5" fill="#ef3340"/>`),
  dosenwerfen: pic(`<path d="M0 68h120v22H0z" fill="#a87848"/>${[[30, 46, 0], [50, 46, 1], [70, 46, 2], [40, 23, 2], [60, 23, 0], [50, 0, 1]].map(([x, y, c]) => `<path d="M${x} ${y + 1}h18v21h-18z" fill="${['#ef3340', '#ffc21a', '#2b6bf3'][c]}"/><path d="M${x} ${y + 8}h18v6h-18z" fill="#fff" fill-opacity=".85"/>`).join('')}<circle cx="99" cy="50" r="12" fill="#fff" stroke="#ef3340" stroke-width="4"/><path d="M112 82q6-8 0-16" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  talerregen: pic(`${coin(24, 22, 11)}${coin(62, 12, 8)}${coin(97, 34, 13)}${coin(46, 40, 7)}<circle cx="76" cy="34" r="10" fill="#2b2440"/><path d="M82 26q4-7 9-5" stroke="#ff7a1a" stroke-width="3" fill="none"/>${face(58, 70, 16, '#8fd3ff')}`),
  kartoffel: pic(`<ellipse cx="60" cy="46" rx="33" ry="26" fill="#c98a45" transform="rotate(-14 60 46)"/><g fill="#8a5a28"><circle cx="46" cy="42" r="2.5"/><circle cx="66" cy="60" r="3"/><circle cx="76" cy="38" r="2.5"/><circle cx="57" cy="32" r="2"/></g><path d="M84 25q8-12 18-8" stroke="#1e1147" stroke-width="3.5" fill="none"/><path d="m104 6 3 8 8 1-6 6 2 8-8-4-7 4 2-8-6-6 8-1z" fill="#ffc21a"/><path d="M22 74q6-8 0-16M36 82q6-8 0-14M92 78q6-8 0-14" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>`),
  fahndung: pic(`${face(18, 24, 12, '#d9976a')}${face(46, 18, 12, '#8fd3ff')}${face(100, 22, 12, '#ffc21a')}${face(20, 62, 12, '#f0a0c8')}${face(102, 66, 12, '#a7dc8b')}${face(62, 48, 15)}<circle cx="62" cy="48" r="23" fill="#fff" fill-opacity=".18" stroke="#1e1147" stroke-width="6"/><path d="m79 65 17 18" stroke="#1e1147" stroke-width="9" stroke-linecap="round"/>`),
  punktlandung: pic('<circle cx="60" cy="49" r="35" fill="#fff" stroke="#1e1147" stroke-width="6"/><path d="M52 6h16M60 6v8M88 18l6 6" stroke="#1e1147" stroke-width="6" stroke-linecap="round"/><path d="M60 49V26" stroke="#ef3340" stroke-width="5" stroke-linecap="round"/><path d="M60 14a35 35 0 0 1 30 17L60 49z" fill="#ffc21a" fill-opacity=".8"/><circle cx="60" cy="49" r="4.5" fill="#1e1147"/>'),
  rasenmaehen: pic('<path d="M0 60h120v30H0z" fill="#3f9e3a"/><path d="M0 60h58v30H0z" fill="#a8e46c"/><path d="m60 62 4-14 4 14 4-14 4 14 4-14 4 14 4-14 4 14 4-14 4 14 4-14 4 14 4-14 4 14z" fill="#3f9e3a"/><path d="M34 40h38l6 22H30z" fill="#ef3340"/><path d="M34 42 12 14" stroke="#1e1147" stroke-width="5" stroke-linecap="round"/><circle cx="38" cy="66" r="9" fill="#1e1147"/><circle cx="70" cy="66" r="9" fill="#1e1147"/><circle cx="38" cy="66" r="3.5" fill="#fff"/><circle cx="70" cy="66" r="3.5" fill="#fff"/>'),
  maulwurf: pic('<path d="M0 62h120v28H0z" fill="#8a5a36"/><path d="M0 58h120v9H0z" fill="#74c947"/><path d="M34 66c0-40 8-50 26-50s26 10 26 50z" fill="#5b4a5e"/><circle cx="50" cy="38" r="3.5" fill="#fff"/><circle cx="70" cy="38" r="3.5" fill="#fff"/><ellipse cx="60" cy="47" rx="8" ry="6" fill="#ff9db0"/><path d="M50 57h20" stroke="#1e1147" stroke-width="3"/><path d="M36 72q-6-14 8-12M84 72q6-14-8-12" fill="#ff9db0"/><ellipse cx="60" cy="70" rx="38" ry="9" fill="#5a3820"/>'),
  krabben: pic('<path d="M0 66h120v24H0z" fill="#f1d391"/><ellipse cx="60" cy="50" rx="30" ry="20" fill="#ef3340"/><path d="M34 58 18 72M40 66l-10 14M86 58l16 14M80 66l10 14" stroke="#c4202e" stroke-width="5" stroke-linecap="round"/><path d="M34 42C20 40 14 26 22 16c2 8 6 8 12 2 4 10 2 18-4 22M86 42c14-2 20-16 12-26-2 8-6 8-12 2-4 10-2 18 4 22" fill="#ef3340"/><path d="M50 32V20M70 32V20" stroke="#c4202e" stroke-width="4"/><circle cx="50" cy="18" r="6" fill="#fff"/><circle cx="70" cy="18" r="6" fill="#fff"/><circle cx="51" cy="19" r="2.8" fill="#1e1147"/><circle cx="71" cy="19" r="2.8" fill="#1e1147"/><path d="M50 54q10 8 20 0" stroke="#1e1147" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  sandbank: pic(`<path d="M0 44h120v46H0z" fill="#2f97bd"/><ellipse cx="60" cy="66" rx="34" ry="13" fill="#f1d391"/>${face(60, 44, 17)}<path d="M0 90V30c14-22 34-20 34 0-10-6-16 2-10 10 6 10 4 28-24 50z" fill="#8fdcf2"/><path d="M4 24c12-16 28-12 30 6" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>`),
  kanonen: pic('<ellipse cx="78" cy="78" rx="30" ry="7" fill="#1e1147" fill-opacity=".45"/><circle cx="78" cy="30" r="20" fill="#2b2440"/><circle cx="71" cy="23" r="5" fill="#fff" fill-opacity=".6"/><path d="M66 4v-8M78 2v-8M92 5v-8" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="m6 82 8-34 34 12-8 22z" fill="#6b5a80"/><circle cx="22" cy="78" r="11" fill="#8a5a36"/><circle cx="22" cy="78" r="4" fill="#1e1147"/>'),
  turmbau: pic('<path d="M26 74h68v16H26z" fill="#8d7ba0"/><path d="M30 58h60v16H30z" fill="#b5a5c6"/><path d="M36 42h54v16H36z" fill="#8d7ba0"/><path d="M36 26h48v16H36z" fill="#b5a5c6"/><path d="M52 4h48v14H52z" fill="#ffc21a"/><path d="M42 11H30m0 0 6-5m-6 5 6 5" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
  schubsen: pic(`<path d="M0 60h120v30H0z" fill="#2c5fb8"/><path d="m14 60 12-10h70l12 10-14 14H28z" fill="#e9f6ff"/><path d="m28 74 66 0-8 8H36z" fill="#a8d4f2"/>${face(44, 36, 17)}${face(78, 34, 17, '#a7dc8b')}<path d="m61 10 2 8M54 14l5 6M69 13l-3 6" stroke="#ffc21a" stroke-width="4" stroke-linecap="round"/>`),
  slalom: pic('<path d="M0 90 0 40 120 14v76z" fill="#fff"/><path d="M26 66V30l16 5-16 6M96 60V20l16 5-16 6" stroke="#1e1147" stroke-width="3" fill="#ef3340" stroke-linejoin="round"/><path d="M50 84q30-10 14-26T78 30" stroke="#a8c8ee" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="60" cy="58" r="10" fill="#ffd2a6" stroke="#1e1147" stroke-width="2"/><path d="M52 52q8-10 16 0z" fill="#2b6bf3"/><path d="M42 82l26-8M48 88l26-8" stroke="#1e1147" stroke-width="4" stroke-linecap="round"/>'),
  rakete: pic('<g fill="#fff"><circle cx="14" cy="16" r="1.8"/><circle cx="104" cy="70" r="1.8"/><circle cx="30" cy="76" r="1.5"/><circle cx="62" cy="8" r="1.5"/></g><path d="M82 0h22v26H82zM82 64h22v26H82z" fill="#8ff0e4"/><g transform="rotate(20 46 46)"><path d="M22 34h30c16 0 24 12 24 12s-8 12-24 12H22z" fill="#fff"/><path d="M58 36c10 2 18 10 18 10s-8 8-18 10z" fill="#ef3340"/><circle cx="46" cy="46" r="7" fill="#2b6bf3"/><path d="M22 34 12 24v44l10-10z" fill="#ef3340"/><path d="M12 38-6 46l18 8z" fill="#ffc21a"/></g>'),
  funkspruch: pic('<circle cx="42" cy="30" r="17" fill="#ef3340"/><circle cx="80" cy="30" r="17" fill="#ffc21a"/><circle cx="42" cy="66" r="17" fill="#2b9cf3"/><circle cx="80" cy="66" r="17" fill="#1fc78a"/><circle cx="80" cy="30" r="22" fill="none" stroke="#fff" stroke-width="4"/><path d="M106 16q8 14 0 28M16 16q-8 14 0 28" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>'),
  ...gameArtNeu,
};
