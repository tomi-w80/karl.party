// Entscheidungen der Computergegner auf dem Brett. Sie sehen nur, was auch alle anderen sehen:
// Taler, Items, Felder und die Krone. Gewürfelt wird für sie genauso wie für Menschen.
import { randomInt } from 'node:crypto';
import { distance } from '../shared/worlds.js';
import { RULES, ITEMS } from '../shared/rules.js';

const pick = (a) => a[randomInt(a.length)];
/** Wie oft die Stufe den guten Zug findet: Leicht, Normal, Schwer, Meister. */
const SHARP = [30, 62, 86, 100];
const VALUE = { start: 3, plus: 3, minus: -3, event: 1, item: 5, shop: 1, warp: 0, glueck: 6, pech: -5, duell: 0, karl: 1.5 };
/** Wie gern man ein Item behält. */
const KEEP = { express: 10, wunsch: 8, tausch: 6, dreifach: 6, klau: 6, goldpilz: 5, doppel: 5, magnet: 5, schild: 4, fluch: 4, pilz: 3, box: 2 };

const sharp = (room) => randomInt(100) < SHARP[room.level];
const dist = (room, p) => distance(room.board, p.pos, room.crown);
const others = (room, p) => room.players.filter((q) => q !== p);
const threat = (room, q) => q.crowns * 20 + q.coins + (q.coins >= RULES.crownPrice ? 15 - Math.min(15, dist(room, q)) : 0);

/** Welches Item vor dem Würfeln? Liefert den Platz in der Tasche oder 'roll'. */
export function botRoll(room, p, items) {
  if (!items.some((it) => !ITEMS[it].passive)) return 'roll';
  if (!sharp(room)) { const i = randomInt(items.length * 2); return i < items.length && !ITEMS[items[i]].passive ? i : 'roll'; }
  const d = dist(room, p), rich = p.coins >= room.priceFor(p), max = p.cursed ? RULES.curse : RULES.dice, full = items.length >= RULES.maxItems, foes = others(room, p);
  const top = Math.max(...foes.map((q) => q.coins)), worst = Math.max(...foes.map((q) => threat(room, q)));
  const score = (it) => {
    const { bonus = 0, dice = 1 } = ITEMS[it];
    switch (it) {
      case 'express': return rich && d > 3 ? 100 : 0;
      case 'wunsch': return rich && d <= max ? 95 : 0;
      case 'tausch': return rich && foes.some((q) => distance(room.board, q.pos, room.crown) < d - 5) ? 85 : 0;
      case 'pilz': case 'goldpilz': return rich && d > bonus && d <= max + bonus + 3 ? 60 + bonus : full ? 12 : 0;
      case 'doppel': case 'dreifach': return rich && d > 7 ? 55 + Math.min(d, dice * 6) : full ? 10 : 0;
      case 'magnet': return top >= 5 ? (p.coins < 20 && p.coins + 5 >= 20 ? 75 : 42) : 0;
      case 'klau': return top >= 6 ? (p.coins < 20 && p.coins + Math.min(8, top) >= 20 ? 78 : 45) : 0;
      case 'fluch': return worst > 40 ? 48 : full ? 15 : 0;
      case 'box': return 30;
      default: return 0;
    }
  };
  const best = items.map((it, i) => ({ i, s: score(it) })).sort((a, b) => b.s - a.s)[0];
  return best.s > 0 ? best.i : 'roll';
}

export function botTarget(room, p, item, pids) {
  const list = pids.map((id) => room.player(id));
  if (!sharp(room)) return pick(pids);
  const by = (f) => [...list].sort((a, b) => f(b) - f(a))[0].id;
  if (item === 'tausch') return by((q) => -distance(room.board, q.pos, room.crown));
  if (item === 'fluch') return by((q) => threat(room, q));
  if (item === 'duell') return by((q) => Math.min(5, q.coins) * 4 + (q.bot ? 0 : 1) + randomInt(3));
  return by((q) => q.coins);
}

export function botNumber(room, p, max) {
  const d = dist(room, p);
  if (d <= max && p.coins >= room.priceFor(p)) return d;
  let to = p.pos, best = -99, n = max;
  for (let i = 1; i <= max; i++) { to = room.board.nodes[to].next[0]; const v = VALUE[room.board.nodes[to].type] + (sharp(room) ? 0 : randomInt(6)); if (v >= best) { best = v; n = i; } }
  return n;
}

export function botPath(room, p, options) {
  if (!sharp(room)) return pick(options).to;
  const rich = p.coins >= room.priceFor(p);
  const worth = (o) => {
    let id = o.to, sum = 0;
    for (let i = 0; i < 4; i++) { sum += VALUE[room.board.nodes[id].type]; id = room.board.nodes[id].next[0]; }
    return (rich ? -o.crown * 3 : -o.crown * 0.4) + sum * 0.5 - o.toll * (p.coins - o.toll < 20 && p.coins >= 20 ? 6 : 0.6);
  };
  return [...options].sort((a, b) => worth(b) - worth(a))[0].to;
}

/** Am Verkaufsstand: spart für die Krone, solange sie in Reichweite ist. */
export function botShop(room, p, offers) {
  const can = offers.map((o, i) => ({ ...o, i })).filter((o) => o.price <= p.coins && !o.sold);
  if (!can.length) return -1;
  if (!sharp(room)) return randomInt(10) < 4 ? pick(can).i : -1;
  const d = dist(room, p), price = room.priceFor(p), save = p.coins >= price ? (d < 16 ? price : price - 6) : 4;
  const want = can.map((o) => {
    const left = p.coins - o.price;
    let v = KEEP[o.item] * 2.4 - o.price * 0.55 + (o.off ? 4 : 0) - p.items.filter((q) => q === o.item).length * 5;
    if (o.item === 'express') v += left >= price ? 30 : -20;
    if (o.item === 'wunsch') v += left >= price && d <= 18 ? 12 : -4;
    if (left < save && o.item !== 'express') v -= 25;
    return { i: o.i, v };
  }).sort((a, b) => b.v - a.v)[0];
  return want.v > 3 ? want.i : -1;
}

/** Tasche voll: Welches der vier Items fliegt raus? */
export function botDrop(room, items) {
  return sharp(room) ? items.map((it, i) => ({ i, v: KEEP[it] })).sort((a, b) => a.v - b.v)[0].i : randomInt(items.length);
}
