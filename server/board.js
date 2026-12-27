// Ablauf auf dem Spielbrett: Runden, Züge, Felder, Items, Verkaufsstände, Kronen.
// Wird in server/room.js an die Klasse Room gehängt.
import { randomInt } from 'node:crypto';
import { worldById, distance } from '../shared/worlds.js';
import { RULES, ITEMS, FIELDS, modeFor } from '../shared/rules.js';
import { botRoll, botTarget, botNumber, botPath, botShop, botDrop } from './bots.js';

const pick = (a) => a[randomInt(a.length)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = randomInt(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
/** Verlosung nach Seltenheit (w in ITEMS). */
export function drawItem(not = []) {
  const list = Object.keys(ITEMS).filter((id) => !not.includes(id));
  let u = randomInt(list.reduce((a, id) => a + ITEMS[id].w, 0));
  return list.find((id) => (u -= ITEMS[id].w) < 0);
}
const nameList = (l) => l.map((p) => p.name).join(' und ');

export const boardFlow = {
  placeCrown() {
    const b = this.board, taken = new Set(this.players.map((p) => p.pos));
    let opts = b.nodes.filter((n) => n.branch < 0 && n.type === 'plus' && n.id !== this.crown && !taken.has(n.id) && !this.hot.includes(n.id));
    // Nicht direkt vor jemandes Nase und nicht gleich nebenan vom alten Platz.
    const fair = opts.filter((n) => this.players.every((p) => distance(b, p.pos, n.id) >= 5) && (this.crown === null || distance(b, this.crown, n.id) >= 6));
    if (fair.length) opts = fair;
    this.crown = pick(opts.length ? opts : b.nodes.filter((n) => n.branch < 0 && n.type === 'plus' && !this.hot.includes(n.id))).id;
  },

  priceFor(p) { return p.half ? RULES.crownPrice / 2 : RULES.crownPrice; },

  /** Schutzschild: fängt von selbst ein Unglück ab und ist dann verbraucht. */
  async shield(p) {
    const i = p.items.indexOf('schild');
    if (i < 0) return false;
    p.items.splice(i, 1);
    this.ev('block', { pid: p.id });
    this.say(`${p.name} hat ein Schutzschild. Nichts passiert!`);
    this.sync();
    await this.sleep(1900);
    return true;
  },

  /** Neue Ware an allen Verkaufsständen, manchmal ist etwas reduziert. */
  stock() {
    this.stands = this.board.nodes.filter((n) => n.type === 'shop').map((n) => {
      const goods = [];
      while (goods.length < 3) goods.push(drawItem(['klau', ...goods]));
      const sale = randomInt(100) < 35 ? randomInt(3) : -1;
      return { node: n.id, offers: goods.sort((a, b) => ITEMS[a].price - ITEMS[b].price).map((item, i) => ({ item, price: i === sale ? Math.ceil(ITEMS[item].price / 2) : ITEMS[item].price, off: i === sale })) };
    });
  },

  async run(resume = false) {
    const w = worldById(this.world);
    this.stock();
    this.sync();
    await this.sleep(1200);
    if (resume) this.say(`Weiter geht’s: ${w.name}, Runde ${this.round} von ${this.rounds}.`);
    else this.say(`Willkommen: ${w.name}! Sammelt Kronen. Eine kostet ${RULES.crownPrice} Taler.`);
    this.ev('look', { node: this.crown });
    await this.sleep(4200);
    if (!resume) { this.say(`Die Reihenfolge ist ausgelost. ${this.player(this.order[0]).name} fängt an.`); await this.sleep(2400); }

    for (this.round = resume ? this.round : 1; this.round <= this.rounds; this.round++) {
      this.phase = 'board';
      this.save();
      await this.roundStart();
      for (const pid of this.order) await this.takeTurn(this.player(pid));
      this.turn = null;
      this.sync();
      await this.sleep(700);
      await this.boardGame();
    }
    this.round = this.rounds;
    await this.finale();
  },

  /** Die Farben nach der Runde bestimmen, wer mit wem spielt. Ab und zu gibt es ein Freundschaftsspiel. */
  async boardGame() {
    const teams = Object.fromEntries(this.players.map((p) => [p.id, p.team ?? 'blau']));
    let mode = modeFor(teams);
    if (this.round > 1 && randomInt(6) === 0) mode = 'c';
    await this.minigame({ mode, teams, stake: 'brett' });
    for (const p of this.players) p.team = null;
  },

  async roundStart() {
    if (this.round > 1) this.stock();
    this.ev('round', { n: this.round, of: this.rounds });
    this.sync();
    await this.sleep(1700);
    if (this.round === this.rounds - 1) {
      this.say('Endspurt! Ab jetzt zählen blaue und rote Felder doppelt.');
      await this.sleep(2600);
    }
    if (this.world === 'geister') await this.movePassage();
    if (this.world === 'dino') await this.volcano();
    if (this.world === 'nordsee') {
      const flood = this.round % 3 === 0;
      if (flood !== this.flood) {
        this.flood = flood;
        this.ev('tide', { flood });
        this.sync();
        this.say(flood ? 'Die Flut kommt! Der Wattweg ist diese Runde zu.' : 'Ebbe! Der Wattweg ist wieder frei.');
        await this.sleep(2600);
        if (flood) {
          const wet = this.players.filter((p) => this.board.nodes[p.pos].branch >= 0);
          for (const p of wet) await this.teleport(p, 0, 'wave');
          if (wet.length) { this.say(`${nameList(wet)} ${wet.length > 1 ? 'werden' : 'wird'} zurück an den Start gespült.`); await this.sleep(1800); }
        }
      }
    }
  },

  /** Alle drei Runden bricht der Vulkan aus: Der Lavapfad ist zu, und fünf Felder verschwinden für eine Runde unter Lava. */
  async volcano() {
    const b = this.board, on = this.round % 3 === 0;
    if (!on) {
      if (this.hot.length) { this.hot = []; this.ev('lava', { hot: [] }); this.sync(); this.say('Die Lava ist abgekühlt. Alle Felder sind wieder frei.'); await this.sleep(2300); }
      else if (this.round % 3 === 2) { this.ev('quake'); this.say('Der Vulkan grummelt. Nächste Runde wird es heiß!'); await this.sleep(2300); }
      return;
    }
    const free = b.nodes.filter((n) => n.branch < 0 && n.id !== 0 && n.id !== this.crown && n.type !== 'shop' && n.next.length === 1), hot = [];
    for (const n of shuffle(free)) if (hot.length < 5 && hot.every((id) => Math.abs(id - n.id) > 1)) hot.push(n.id);
    this.hot = [...hot, ...b.nodes.filter((n) => n.branch >= 0).map((n) => n.id)];
    this.ev('lava', { hot: this.hot });
    this.sync();
    this.say('Der Vulkan bricht aus! Der Lavapfad ist zu. Über die glühenden Felder hüpft ihr diese Runde hinweg.');
    await this.sleep(4200);
    const burnt = this.players.filter((p) => this.hot.includes(p.pos));
    for (const p of burnt) {
      if (!await this.shield(p)) { this.say(`${p.name} bekommt heiße Füße: 3 Taler weg.`); this.coins(p, -3); }
      let to = p.pos; while (this.hot.includes(to)) to = b.nodes[to].next[0];
      await this.teleport(p, to, 'catapult');
    }
  },

  /** Im Geisterschloss ist je Runde genau ein Geheimgang offen. Wer schon drin ist, kommt immer heraus. */
  async movePassage() {
    const list = this.board.world.branches;
    this.passage = this.round % list.length === 1 ? 0 : 1;
    this.ev('gang', { open: this.passage });
    this.sync();
    this.say(`Es knarrt in den Mauern! Diese Runde ist der ${list[this.passage].label} offen.`);
    await this.sleep(3000);
  },

  async teleport(p, to, style) {
    p.pos = to;
    this.ev('tele', { pid: p.id, to, style });
    this.sync();
    await this.sleep(1500);
  },

  async takeTurn(p) {
    this.turn = p.id;
    this.ev('turn', { pid: p.id });
    this.sync();
    await this.sleep(900);
    if (p.cursed) { this.say(`Auf ${p.name} liegt ein Fluch: Es wird nur 1 bis ${RULES.curse} gewürfelt.`); await this.sleep(1500); }

    const max = p.cursed ? RULES.curse : RULES.dice;
    let used = false, dice = 1, bonus = 0, wish = null;
    while (!wish) {
      const items = used ? [] : [...p.items];
      const v = await this.ask(p, 'roll', { items, dice, bonus, max }, 25000, () => (p.bot ? botRoll(this, p, items) : 'roll'));
      if (v === 'roll') break;
      const item = items[v], res = await this.useItem(p, item, max);
      if (ITEMS[item].dice) dice = ITEMS[item].dice;
      if (ITEMS[item].bonus) bonus = ITEMS[item].bonus;
      if (res?.wish) wish = res.wish;
      used = item !== 'box'; // was aus der Überraschungsbox kommt, darf man gleich benutzen
    }
    p.cursed = false;
    this.sync();
    const values = wish ? [wish] : Array.from({ length: dice }, () => 1 + randomInt(max)), sum = values.reduce((a, b) => a + b, 0);
    this.ev('dice', { pid: p.id, values, bonus, sum, total: sum + bonus, max });
    await this.sleep(2500 + (values.length - 1) * 650 + (bonus ? 900 : 0));

    await this.walk(p, sum + bonus);
    await this.land(p);
    await this.sleep(500);
  },

  async walk(p, steps) {
    let left = steps;
    while (left > 0) {
      const node = this.board.nodes[p.pos];
      let to = node.next[0];
      if (node.next.length > 1) {
        const opts = node.next.map((id) => {
          const n = this.board.nodes[id];
          const b = n.branch >= 0 ? this.board.world.branches[n.branch] : null;
          return {
            to: id, label: b ? b.label : 'Hauptweg', crown: distance(this.board, id, this.crown) + 1, toll: b?.toll || 0,
            blocked: b?.tide && this.flood ? 'überflutet' : b?.lava && this.hot.length ? 'voller Lava' : b?.secret !== undefined && b.secret !== this.passage ? 'verschlossen' : b?.toll && p.coins < b.toll ? 'zu wenig Taler' : null,
          };
        });
        const open = opts.filter((o) => !o.blocked);
        if (open.length > 1) to = await this.ask(p, 'path', { options: open, all: opts, left }, 15000, () => (p.bot ? botPath(this, p, open) : open[0].to));
        else to = open[0].to;
        const o = opts.find((q) => q.to === to);
        if (o.toll) { this.coins(p, -o.toll); this.say(`${p.name} zahlt ${o.toll} Taler Zoll.`); await this.sleep(900); }
      }
      const hot = this.hot.includes(to); // glühende Felder werden übersprungen und zählen nicht
      p.pos = to; p.stats.steps++; if (!hot) left--;
      this.ev('step', { pid: p.id, to, left, hot });
      this.sync();
      await this.sleep(360);
      if (p.pos === this.crown) await this.atCrown(p);
      else if (left > 0 && !hot && this.board.nodes[p.pos].type === 'shop') await this.atShop(p, true);
    }
  },

  async atCrown(p) {
    await this.sleep(350);
    const price = this.priceFor(p);
    if (p.coins < price) {
      this.say(`Hier gibt es die Krone! ${p.name} fehlen aber ${price - p.coins} Taler.`);
      this.ev('sad', { pid: p.id });
      await this.sleep(1900);
      return;
    }
    const yes = await this.ask(p, 'crown', { price }, 15000, () => true);
    if (!yes) { this.sync(); return; }
    this.coins(p, -price);
    p.crowns++; p.half = false;
    this.rankPlayers();
    this.ev('crown', { pid: p.id });
    this.say(`${p.name} kauft eine Krone!`);
    this.sync();
    await this.sleep(4200);
    this.placeCrown();
    this.ev('look', { node: this.crown });
    this.sync();
    this.say('Die nächste Krone wartet hier.');
    await this.sleep(2600);
    this.ev('look', { pid: p.id });
    await this.sleep(500);
  },

  /** Verkaufsstand: auch im Vorbeigehen. Jede Ware gibt es einmal pro Runde. */
  async atShop(p, passing) {
    const stand = this.stands.find((s) => s.node === p.pos);
    if (!stand) return;
    const can = () => p.items.length < RULES.maxItems && stand.offers.some((o) => !o.sold && o.price <= p.coins);
    if (!can()) {
      if (!passing) { this.say(p.items.length >= RULES.maxItems ? `${p.name} hat die Taschen voll und schaut nur.` : `${p.name} kann sich hier gerade nichts leisten.`); await this.sleep(1700); }
      return;
    }
    this.ev('shop', { pid: p.id, node: p.pos });
    while (can()) {
      const v = await this.ask(p, 'shop', { offers: stand.offers.map((o) => ({ ...o })), passing }, 25000, () => (p.bot ? botShop(this, p, stand.offers) : -1));
      if (v < 0) break;
      const o = stand.offers[v];
      o.sold = true;
      this.coins(p, -o.price); p.stats.shop += o.price;
      p.items.push(o.item);
      this.ev('item', { pid: p.id, item: o.item });
      this.say(`${p.name} kauft: ${ITEMS[o.item].name}.`);
      this.sync();
      await this.sleep(1700);
    }
    this.sync();
  },

  async land(p) {
    const type = this.board.nodes[p.pos].type;
    this.ev('land', { pid: p.id, type });
    const k = this.late ? 2 : 1;
    if (type === 'plus' || type === 'start') { this.coins(p, RULES.plus * k); this.sync(); await this.sleep(900); }
    else if (type === 'minus') { p.stats.minus++; if (!await this.shield(p)) { this.coins(p, -RULES.minus * k); this.sync(); await this.sleep(900); } }
    else {
      p.stats.events++;
      if (type === 'item') await this.giveItem(p);
      else if (type === 'karl') await this.karl(p);
      else if (type === 'event') await this.event(p);
      else if (type === 'shop') await this.atShop(p, false);
      else if (type === 'warp') await this.warp(p);
      else if (type === 'glueck') await this.luck(p);
      else if (type === 'pech') await this.badLuck(p);
      else if (type === 'duell') await this.duel(p);
    }
    const t = FIELDS[type].team, team = t === 'los' ? pick(['rot', 'blau']) : t;
    p.team = team;
    this.ev('farbe', { pid: p.id, team, los: t === 'los' });
    this.sync();
    await this.sleep(t === 'los' ? 1900 : 450);
  },

  /** Item-Auslosung. Ist die Tasche voll, entscheidet man, was man abgibt. */
  async giveItem(p, id = null) {
    const item = id ?? drawItem();
    this.ev('slot', { pid: p.id, item, reel: [...Array(11)].map(() => drawItem()).concat(item) });
    await this.sleep(4300);
    await this.putItem(p, item);
  },
  async putItem(p, item) {
    this.ev('item', { pid: p.id, item });
    this.say(`${p.name} bekommt: ${ITEMS[item].name}.`);
    if (p.items.length >= RULES.maxItems) {
      const all = [...p.items, item]; // in der Tasche liegen auch währenddessen nie mehr als drei
      const i = await this.ask(p, 'drop', { items: all }, 15000, () => (p.bot ? botDrop(this, all) : all.length - 1));
      p.items = all.filter((_, k) => k !== i);
      this.say(`${p.name} gibt ab: ${ITEMS[all[i]].name}.`);
    } else p.items.push(item);
    this.sync();
    await this.sleep(1500);
  },

  async useItem(p, item, max) {
    p.items.splice(p.items.indexOf(item), 1);
    p.stats.items++;
    this.ev('use', { pid: p.id, item });
    this.say(`${p.name} setzt ein: ${ITEMS[item].name}.`);
    this.sync();
    await this.sleep(1300);
    if (item === 'wunsch') return { wish: await this.ask(p, 'number', { max }, 15000, () => botNumber(this, p, max)) };
    if (item === 'box') { await this.giveItem(p, drawItem(['box'])); return null; }
    if (ITEMS[item].target) {
      const others = this.players.filter((q) => q !== p), pids = others.map((q) => q.id);
      const t = this.player(await this.ask(p, 'target', { item, pids }, 15000, () => botTarget(this, p, item, pids)));
      if (item === 'tausch') await this.swap(p, t);
      else if (await this.shield(t)) return null;
      else if (item === 'fluch') {
        t.cursed = true;
        this.ev('curse', { pid: t.id });
        this.say(`${t.name} würfelt beim nächsten Mal nur 1 bis ${RULES.curse}.`);
        this.sync(); await this.sleep(1900);
      } else {
        const n = Math.min(ITEMS[item].steal, t.coins);
        this.coins(t, -n); this.coins(p, n);
        this.say(n ? `${p.name} holt sich ${n} Taler von ${t.name}.` : `Bei ${t.name} ist nichts zu holen.`);
        this.sync(); await this.sleep(1700);
      }
    }
    if (item === 'express') await this.teleport(p, this.beforeCrown(), 'warp');
    return null;
  },
  /** Das Feld direkt vor der Krone, auf dem Hauptweg. */
  beforeCrown() { return this.board.nodes.find((n) => n.branch < 0 && n.next.includes(this.crown)).id; },

  async swap(p, t) {
    [p.pos, t.pos] = [t.pos, p.pos];
    this.ev('tele', { pid: p.id, to: p.pos, style: 'warp' });
    this.ev('tele', { pid: t.id, to: t.pos, style: 'warp' });
    this.say(`${p.name} und ${t.name} tauschen die Plätze.`);
    this.sync();
    await this.sleep(1900);
  },


  async warp(p) {
    const others = this.players.filter((q) => q !== p && q.pos !== p.pos);
    if (!others.length) { this.say('Alle stehen hier. Das Warp-Feld summt nur leise.'); await this.sleep(1700); return; }
    this.say('Das Warp-Feld! Wer tauscht mit dir den Platz?');
    await this.sleep(1700);
    await this.swap(p, pick(others));
  },

  /** Karte mit allen Möglichkeiten, eine davon wird gezogen. */
  async deal(p, art, deals) {
    const i = randomInt(deals.length);
    this.ev('karl', { pid: p.id, options: deals.map((d) => d.label), index: i, art });
    await this.sleep(4600);
    const d = deals[i];
    if (d.bad && await this.shield(p)) return;
    await d.run();
    this.rankPlayers();
    this.sync();
    await this.sleep(1700);
  },

  async karl(p) {
    const others = this.players.filter((q) => q !== p);
    await this.deal(p, 'karl', [
      { label: 'Steuer: 5 Taler', bad: true, run: () => { this.coins(p, -5); } },
      { label: 'Geschenk: 10 Taler', run: () => { this.coins(p, 10); } },
      { label: 'Alle teilen gerecht', run: () => {
        const sum = this.players.reduce((a, q) => a + q.coins, 0), each = Math.floor(sum / this.players.length);
        for (const q of this.players) this.coins(q, each - q.coins);
      } },
      { label: 'Alle geben dir 3 Taler', run: () => { for (const q of others) { const n = Math.min(3, q.coins); this.coins(q, -n); this.coins(p, n); } } },
      { label: 'Du gibst jedem 2 Taler', bad: true, run: () => { for (const q of others) { const n = Math.min(2, p.coins); this.coins(p, -n); this.coins(q, n); } } },
      { label: 'Items für alle', run: () => {
        for (const q of this.players) if (q.items.length < RULES.maxItems) { const it = drawItem(); q.items.push(it); this.ev('item', { pid: q.id, item: it, quiet: true }); }
      } },
    ]);
  },

  luck(p) {
    return this.deal(p, 'glueck', [
      { label: '6 Taler', run: () => { this.coins(p, 6); } },
      { label: '12 Taler', run: () => { this.coins(p, 12); } },
      { label: 'Ein Item', run: () => this.giveItem(p) },
      { label: 'Nächste Krone zum halben Preis', run: () => { p.half = true; } },
      { label: 'Jeder schenkt dir 2 Taler', run: () => { for (const q of this.players) if (q !== p) { const n = Math.min(2, q.coins); this.coins(q, -n); this.coins(p, n); } } },
      { label: 'Ein Schutzschild', run: () => this.putItem(p, 'schild') },
    ]);
  },

  badLuck(p) {
    return this.deal(p, 'pech', [
      { label: '4 Taler weg', bad: true, run: () => { this.coins(p, -4); } },
      { label: '8 Taler weg', bad: true, run: () => { this.coins(p, -8); } },
      { label: p.items.length ? 'Ein Item weg' : '3 Taler weg', bad: true, run: () => { if (p.items.length) { const [it] = p.items.splice(randomInt(p.items.length), 1); this.say(`Weg ist es: ${ITEMS[it].name}.`); } else this.coins(p, -3); } },
      { label: 'Vier Felder zurück', bad: true, run: () => {
        let to = p.pos; for (let i = 0; i < 4 && to !== 0; i++) to = this.board.nodes.find((n) => n.next.includes(to) && (n.branch < 0 || this.board.nodes[to].branch >= 0)).id;
        return this.teleport(p, to, 'slide');
      } },
      { label: 'Du gibst jedem 1 Taler', bad: true, run: () => { for (const q of this.players) if (q !== p) { const n = Math.min(1, p.coins); this.coins(p, -n); this.coins(q, n); } } },
      { label: `Nächstes Mal nur 1 bis ${RULES.curse}`, bad: true, run: () => { p.cursed = true; this.ev('curse', { pid: p.id }); } },
    ]);
  },

  /** Duell-Feld: ein Minispiel zu zweit um bis zu 5 Taler. */
  async duel(p) {
    const pids = this.players.filter((q) => q !== p).map((q) => q.id);
    this.say(`Duell! ${p.name} sucht sich jemanden aus. Es geht um ${RULES.duel} Taler.`);
    const t = this.player(await this.ask(p, 'target', { item: 'duell', pids }, 15000, () => (p.bot ? botTarget(this, p, 'duell', pids) : pick(pids))));
    this.ev('duel', { a: p.id, b: t.id });
    await this.sleep(2300);
    await this.minigame({ mode: 'f', pids: [p.id, t.id], stake: 'duell' });
  },

  async event(p) {
    const b = this.board, w = b.world;
    if (w.id === 'geister') return this.haunt(p);
    if (b.nodes[p.pos].ride) return b.nodes[p.pos].ride === 'bahn' ? this.coaster(p) : this.luckyWheel(p);
    this.say(`${w.eventName}! ${w.eventHint}`);
    await this.sleep(2300);
    if (w.id === 'garten') {
      const holes = b.nodes.filter((n) => n.type === 'event' && n.id !== p.pos);
      await this.teleport(p, pick(holes).id, 'tunnel');
    } else if (w.id === 'nordsee') {
      const u = randomInt(10);
      if (u < 4) { this.say('In der Flasche klimpert es: 8 Taler!'); this.coins(p, 8); this.sync(); await this.sleep(1700); }
      else if (u < 7) await this.giveItem(p);
      else if (u < 9) { this.say('Eine alte Rechnung. Macht 5 Taler.'); await this.sleep(1200); if (!await this.shield(p)) { this.coins(p, -5); this.sync(); await this.sleep(900); } }
      else { this.say(`Eine Schatzkarte: ${ITEMS.express.name}!`); await this.putItem(p, 'express'); }
    } else if (w.id === 'burg') {
      await this.teleport(p, pick(b.nodes.filter((n) => n.id !== p.pos && n.id !== this.crown)).id, 'catapult');
    } else if (w.id === 'alpen') {
      const valley = b.nodes.find((n) => Math.hypot(n.x + 9, n.z + 1) < 1.8) || b.nodes[0];
      const high = this.players.filter((q) => b.nodes[q.pos].y > 2.4);
      this.ev('quake');
      if (!high.length) { this.say('Oben steht niemand. Der Schnee rauscht ins Leere.'); await this.sleep(1700); }
      for (const q of high) { q.pos = valley.id; this.ev('tele', { pid: q.id, to: valley.id, style: 'slide' }); }
      this.sync();
      if (high.length) await this.sleep(2200);
    } else if (w.id === 'weltraum') {
      const others = this.players.filter((q) => q !== p && q.pos !== p.pos);
      if (others.length) await this.swap(p, pick(others));
      else { this.say('Alle stehen hier. Das Wurmloch zuckt mit den Schultern.'); await this.sleep(1700); }
    } else if (w.id === 'kueche') {
      await this.toaster(p);
    } else if (w.id === 'dino') {
      const spots = [...new Set(this.players.filter((q) => q !== p && q.pos !== p.pos).map((q) => q.pos))];
      if (spots.length) { const to = pick(spots); this.ev('tele', { pid: p.id, to, style: 'ptero' }); p.pos = to; this.sync(); await this.sleep(3000); }
      else { this.say('Er dreht eine Runde und findet niemanden. Als Entschuldigung gibt es 5 Taler.'); this.coins(p, 5); this.sync(); await this.sleep(1900); }
    }
  },

  /** Der Toaster: Goldbraun landet man zwei bis sechs Felder vor Karl, verbrannt irgendwo. Direkt bei Karl landet niemand. */
  async toaster(p, golden = randomInt(10) < 6) {
    const free = this.board.nodes.filter((n) => n.id !== p.pos && n.id !== this.crown), near = free.filter((n) => { const d = distance(this.board, n.id, this.crown); return d >= 2 && d <= 6; });
    const gold = golden && near.length > 0, to = pick(gold ? near : free).id;
    p.pos = to;
    this.ev('tele', { pid: p.id, to, style: gold ? 'toast' : 'toastschwarz' });
    this.sync();
    await this.sleep(2200);
    this.say(gold ? 'Pling! Goldbraun. Das ging in die richtige Richtung.' : 'Pling! Verbrannt. Mal sehen, wo das endet.');
    await this.sleep(2500);
  },

  /** Achterbahn: vier bis acht Felder weiter. Wäre man an Karl vorbei, hält sie kurz vor ihm. */
  async coaster(p) {
    this.say('Einsteigen, bitte! Die Achterbahn fährt dich ein Stück weiter.');
    await this.sleep(2300);
    const crown = distance(this.board, p.pos, this.crown);
    let n = 4 + randomInt(5), to = p.pos;
    if (crown > 1 && crown <= n) n = crown - 1;
    while (n-- > 0) to = this.board.nodes[to].next[0];
    while (to === this.crown || this.hot.includes(to)) to = this.board.nodes[to].next[0];
    p.pos = to;
    this.ev('tele', { pid: p.id, to, style: 'coaster' });
    this.sync();
    await this.sleep(2600);
  },

  /** Das Gespenst nimmt irgendwem 4 bis 9 Taler ab und bringt sie jemand anderem. */
  async haunt(p) {
    this.say(`${this.board.world.eventName}! ${this.board.world.eventHint}`);
    await this.sleep(2300);
    const rich = this.players.filter((q) => q.coins > 0);
    if (!rich.length) {
      this.say(`Hier ist nichts zu holen. Aus Mitleid bekommt ${p.name} 3 Taler.`);
      this.coins(p, 3); this.sync(); await this.sleep(1800);
      return;
    }
    const from = pick(rich), to = pick(this.players.filter((q) => q !== from)), n = Math.min(from.coins, 4 + randomInt(6));
    if (await this.shield(from)) return;
    this.ev('spuk', { from: from.id, to: to.id, n });
    await this.sleep(1300);
    this.coins(from, -n); this.sync();
    await this.sleep(1900);
    this.coins(to, n); this.sync();
    this.say(`${n === 1 ? 'Ein Taler wandert' : `${n} Taler wandern`} von ${from.name} zu ${to.name}.`);
    await this.sleep(2000);
  },

  async luckyWheel(p) {
    const values = [5, -3, 10, -5, 3, -4, 15, -8], index = randomInt(values.length);
    this.say('Das Glücksrad! Hier gewinnst oder verlierst du Taler.');
    await this.sleep(1500);
    this.ev('rad', { pid: p.id, values, index });
    await this.sleep(4600);
    if (values[index] < 0 && await this.shield(p)) return;
    this.coins(p, values[index]);
    this.sync();
    await this.sleep(1600);
  },

  // ---------- Finale ----------
  async finale() {
    this.turn = null;
    this.phase = 'board';
    this.sync();
    this.say('Das war die letzte Runde! Karl vergibt noch drei Bonuskronen.');
    await this.sleep(3200);
    const more = shuffle([
      { id: 'steps', name: 'Kilometerfresser', text: 'am weitesten gelaufen' },
      { id: 'minus', name: 'Pechvogel', text: 'am häufigsten auf roten Feldern gelandet' },
      { id: 'items', name: 'Trickkiste', text: 'die meisten Items eingesetzt' },
      { id: 'shop', name: 'Stammkunde', text: 'am meisten Taler ausgegeben' },
      { id: 'events', name: 'Abenteurer', text: 'auf den meisten besonderen Feldern gelandet' },
    ]).slice(0, 2);
    for (const a of [{ id: 'won', name: 'Minispielheld', text: 'die meisten Minispiele gewonnen' }, ...more]) {
      const top = Math.max(...this.players.map((p) => p.stats[a.id]));
      const win = top > 0 ? this.players.filter((p) => p.stats[a.id] === top) : [];
      for (const p of win) p.crowns++;
      this.rankPlayers();
      this.ev('award', { ...a, pids: win.map((p) => p.id) });
      this.sync();
      await this.sleep(4200);
    }
    this.rankPlayers();
    this.final = [...this.players].sort((a, b) => a.place - b.place).map((p) => ({ pid: p.id, place: p.place, crowns: p.crowns, coins: p.coins, won: p.stats.won }));
    this.phase = 'final';
    this.sync();
  },
};
