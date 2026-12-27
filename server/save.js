// Spielstand: liegt nur auf den Handys der Mitspieler, der Server merkt sich nichts.
// Beim Laden wird jeder Wert geprüft, denn die Daten kommen von außen.
import { WORLDS, buildBoard } from '../shared/worlds.js';
import { RULES, COLORS, ITEMS, MINIGAMES, LEVELS } from '../shared/rules.js';

export const STATS = ['won', 'steps', 'minus', 'items', 'shop', 'events'];
const int = (v, a, b, d = a) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : d);

export function pack(room) {
  return {
    v: 1, sid: room.sid, world: room.world, rounds: room.rounds, round: room.round, level: room.level, crown: room.crown,
    order: room.order.map((id) => room.players.findIndex((p) => p.id === id)), played: room.played,
    players: room.players.map((p) => ({ name: p.name, color: p.color, bot: p.bot, coins: p.coins, crowns: p.crowns, pos: p.pos, items: p.items, stats: p.stats, cursed: !!p.cursed, half: !!p.half })),
  };
}

/** Liefert einen sauberen Spielstand oder null. */
export function unpack(d, cleanName) {
  if (!d || typeof d !== 'object' || d.v !== 1 || !Array.isArray(d.players)) return null;
  const world = WORLDS.find((w) => w.id === d.world);
  const n = d.players.length;
  if (!world || n < RULES.minPlayers || n > RULES.maxPlayers) return null;
  const nodes = buildBoard(world.id).nodes, names = new Set(), colors = new Set(), players = [];
  for (const q of d.players) {
    const name = cleanName(q?.name), color = COLORS.find((c) => c.id === q?.color)?.id;
    if (!name || !color || names.has(name.toLowerCase()) || colors.has(color)) return null;
    names.add(name.toLowerCase()); colors.add(color);
    players.push({
      name, color, bot: q.bot === true, coins: int(q.coins, 0, 999), crowns: int(q.crowns, 0, 50), pos: int(q.pos, 0, nodes.length - 1),
      items: (Array.isArray(q.items) ? q.items : []).filter((i) => typeof i === 'string' && Object.hasOwn(ITEMS, i)).slice(0, RULES.maxItems),
      stats: Object.fromEntries(STATS.map((k) => [k, int(q.stats?.[k], 0, 9999)])), cursed: q.cursed === true, half: q.half === true,
    });
  }
  if (!players.some((p) => !p.bot)) return null;
  const rounds = int(d.rounds, RULES.rounds.min, RULES.rounds.max, 8), round = int(d.round, 1, rounds);
  let order = Array.isArray(d.order) ? d.order.filter((i) => Number.isInteger(i) && i >= 0 && i < n) : [];
  order = [...new Set(order)]; for (let i = 0; i < n; i++) if (!order.includes(i)) order.push(i);
  const crown = Number.isInteger(d.crown) && nodes[d.crown]?.type === 'plus' && nodes[d.crown].branch < 0 ? d.crown : null;
  const played = {}; for (const id of Object.keys(MINIGAMES)) if (Number.isInteger(d.played?.[id])) played[id] = int(d.played[id], 0, 99);
  return { sid: /^[0-9a-f]{12}$/.test(d.sid) ? d.sid : null, world: world.id, rounds, round, level: int(d.level, 0, LEVELS.length - 1, 1), crown, order, played, players };
}
