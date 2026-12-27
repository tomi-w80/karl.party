// Große Einblendungen: Auslosungen, Karten, Glücksrad, Krönung, Duell.
import { h } from './ui.js';
import { icon, itemIcon, karlSvg, gameArt } from './art.js';
import { ITEMS, MINIGAMES, TEAMS } from '/shared/rules.js';
import { sfx } from './sound.js';

const pop = () => document.getElementById('pop'), later = (ms, f) => setTimeout(f, ms);
export function showCard(node, ms) { const el = h('div.shade.soft', null, node); pop().append(el); later(ms, () => el.remove()); return el; }
/** Ruft `step` erst schnell, dann immer langsamer auf, bis `total` Schritte in `ms` vergangen sind. */
function slowing(total, ms, alive, step) {
  const w = Array.from({ length: total }, (_, i) => 1 + (i / total) ** 3 * 9), sum = w.reduce((a, b) => a + b, 0); let t = 0;
  w.forEach((q, i) => { t += (q / sum) * ms; later(t, () => alive() && step(i + 1)); });
}

/** Walze mit senkrecht laufenden Bildern. Das letzte Bild gewinnt. */
function reel(items, ms, cls = '') {
  const strip = h('div.walze-band', { style: { '--n': items.length } }, items.map((x) => h('div', null, x))), el = h(`div.walze${cls}`, null, strip);
  requestAnimationFrame(() => requestAnimationFrame(() => { strip.style.transition = `transform ${ms}ms cubic-bezier(.12, .55, .12, 1)`; strip.style.transform = `translateY(-${((items.length - 1) / items.length) * 100}%)`; }));
  return el;
}

/** Item-Feld: Slot-Animation, dann das Item ganz groß. */
export function slot(m, title) {
  const list = [...m.reel.slice(0, -1), ...m.reel], out = h('div.gewinn', null), card = showCard(h('div.bigcard.slotcard', null, h('h2', null, title), reel(list.map((id) => h('i', { html: itemIcon[id] })), 2700), out), 4300);
  slowing(20, 2600, () => card.isConnected, () => sfx('tick'));
  later(2850, () => { const it = ITEMS[m.item]; card.firstChild.classList.add('da'); out.append(h('b', null, it.name), h('span', null, it.text), it.w <= 6 && h('em', null, 'Selten!')); sfx(it.w <= 6 ? 'glueck' : 'item'); });
}

/** Auslosung vor dem Minispiel: Bilder laufen durch und werden langsamer. */
export function minispielWalze(mg, ms, headline) {
  const names = [...mg.reel, ...mg.reel, ...mg.reel].slice(0, 22), run = Math.max(400, ms - 1500), all = [...names, mg.id], label = h('h2.mgname', null, ' ');
  const box = reel(all.map((id) => h('i', { html: gameArt[id] })), run, '.breit'), el = h('section.mg.auslosung', null, h('p.where', null, headline), box, label);
  slowing(all.length - 1, run, () => el.isConnected, (i) => { label.textContent = MINIGAMES[all[i]].name; if (i < all.length - 1) sfx('tick'); });
  later(run + 60, () => { if (!el.isConnected) return; el.classList.add('da'); label.textContent = MINIGAMES[mg.id].name; sfx('fanfare'); });
  return el;
}

/** Karl-, Glücks- oder Pechkarte: sechs Möglichkeiten, ein Lichtpunkt springt durch. */
export function karte(m, title) {
  const rows = m.options.map((o) => h('li', null, o)), art = { karl: karlSvg, glueck: icon.klee, pech: icon.wolke }[m.art] ?? karlSvg;
  const card = showCard(h(`div.bigcard.karlcard.k-${m.art}`, null, h('i.karl', { html: art }), h('h2', null, title), h('ul', null, rows)), 5900);
  const total = 18 + m.index;
  later(200, () => slowing(total, 3600, () => card.isConnected, (i) => { rows.forEach((r, k) => { r.className = k === i % 6 ? 'on' : ''; }); sfx('tick'); if (i === total) { rows[m.index].className = 'on won'; sfx(m.art === 'pech' ? 'pech' : m.art === 'glueck' ? 'glueck' : 'item'); } }));
}

/** Glücksrad: dreht sich so, dass das gezogene Feld unter dem Zeiger landet. */
export function luckyWheel(m, title) {
  const n = m.values.length, step = 360 / n, cols = ['#ef3340', '#ffc21a', '#2b6bf3', '#1fa84a'], at = (a, r) => `${(100 + Math.sin((a * Math.PI) / 180) * r).toFixed(1)} ${(100 - Math.cos((a * Math.PI) / 180) * r).toFixed(1)}`;
  const seg = m.values.map((v, i) => `<path d="M100 100 L${at((i - 0.5) * step, 92)} A92 92 0 0 1 ${at((i + 0.5) * step, 92)}Z" fill="${cols[i % 4]}"/><text transform="rotate(${i * step} 100 100)" x="100" y="38" text-anchor="middle" fill="${i % 4 === 1 ? '#1e1147' : '#fff'}" font-size="25" font-weight="800">${v > 0 ? '+' : '−'}${Math.abs(v)}</text>`).join('');
  const wheel = h('div.turn', { html: `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="#1e1147"/>${seg}<circle cx="100" cy="100" r="15" fill="#fff"/></svg>` }), out = h('p', { 'aria-live': 'polite' }, ' ');
  const card = showCard(h('div.bigcard.radcard', null, h('h2', null, title), h('div.rad', null, wheel, h('i')), out), 5200);
  later(60, () => { wheel.style.transform = `rotate(${1440 - m.index * step}deg)`; });
  slowing(26, 3200, () => card.isConnected, () => sfx('tick'));
  later(3400, () => { if (!card.isConnected) return; const v = m.values[m.index]; out.textContent = `${Math.abs(v)} Taler ${v > 0 ? 'gewonnen!' : 'verloren!'}`; sfx(v > 0 ? 'win' : 'bad'); });
}

/** Krönung: Strahlen, Krone senkt sich aufs Foto, Taler regnen. */
export function kroenung(faceEl, title) {
  const rain = Array.from({ length: 16 }, (_, i) => h('i.muenze', { html: icon.taler, style: { left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.13).toFixed(2)}s` } }));
  sfx('fanfare'); later(900, () => sfx('jubel'));
  return showCard(h('div.kroenung', null, h('div.strahlen'), rain, h('div.thron', null, h('i.krone', { html: icon.krone }), faceEl), h('h2', null, title)), 3900);
}
/** Duell: Zwei Gesichter prallen aufeinander. */
export function duell(a, b, na, nb) {
  sfx('duell'); return showCard(h('div.duellkarte', null, h('div', null, a, h('b', null, na)), h('i', { html: icon.schwerter }), h('div', null, b, h('b', null, nb))), 2300);
}
/** Farbauslosung nach dem Zug: Rot oder Blau. */
export function teamFarbe(team, los) {
  const el = h(`div.fly.teamwurf${los ? '.los' : ''}`, { style: { '--t': TEAMS[team].hex } }, h('b', null, los ? '?' : TEAMS[team].name));
  if (!los) return el;
  const b = el.firstChild; slowing(9, 950, () => el.isConnected, (i) => { const t = i === 9 ? team : i % 2 ? 'rot' : 'blau'; el.style.setProperty('--t', TEAMS[t].hex); if (i === 9) { b.textContent = `Team ${TEAMS[team].name}`; el.classList.add('da'); sfx('farbe'); } else sfx('tick'); });
  return el;
}
