import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { WORLDS, buildBoard, distance } from '../shared/worlds.js';
import { MINIGAMES, ITEMS, FIELDS, RULES, rankScores, gamesForWorld, playable, modeFor, teamScores, formatScore, COLORS, STIFTE, rng } from '../shared/rules.js';
import { Arena, HW, HH } from '../server/arena.js';
import { Malen, RUNDEN } from '../server/malen.js';
import { WORTE, MIT_BILD, bild, auswahl } from '../server/worte.js';
import { Room } from '../server/room.js';
import { createApp } from '../server/index.js';

test('jede Welt ist ein zusammenhängender Rundweg mit Abzweigung', () => {
  for (const w of WORLDS) {
    const b = buildBoard(w.id);
    assert.equal(b.nodes[0].type, 'start');
    for (const n of b.nodes) {
      assert.ok(n.type, `${w.id} Feld ${n.id} hat einen Typ`);
      assert.ok(n.next.length >= 1);
      assert.ok(Number.isFinite(distance(b, 0, n.id)), `${w.id} Feld ${n.id} erreichbar`);
      assert.ok(Number.isFinite(distance(b, n.id, 0)));
    }
    assert.equal(b.nodes.filter((n) => n.next.length === 2).length, w.branches.length);
    assert.ok(gamesForWorld(w.id).length >= 6);
    const types = new Set(b.nodes.map((n) => n.type));
    for (const t of Object.keys(FIELDS)) assert.ok(types.has(t), `${w.id} hat ein Feld ${t}`);
  }
});

test('Rangliste: Gleichstand teilt den Platz, fehlende Punkte sind letzter', () => {
  assert.deepEqual(rankScores({ a: 5, b: 9, c: 5, d: null }).map((r) => [r.pid, r.place]), [['b', 1], ['a', 2], ['c', 2], ['d', 4]]);
  assert.deepEqual(rankScores({ a: 5, b: 9, c: null }, 'asc').map((r) => [r.pid, r.place]), [['a', 1], ['b', 2], ['c', 3]]);
});

for (const id of Object.keys(MINIGAMES).filter((k) => MINIGAMES[k].kind === 'arena')) {
  test(`Arena ${id} endet für 2 bis 8 Computergegner`, () => {
    for (const play of ['f', 't', 'o', 'c']) for (let n = 2; n <= 8; n++) {
      if (!playable(id, play, n)) continue;
      const a = new Arena(id, Array.from({ length: n }, (_, i) => ({ id: `p${i}`, bot: true, team: play === 'o' ? (i ? 'blau' : 'rot') : i % 2 ? 'blau' : 'rot' })), n * 77, { play, level: n % 4 });
      let steps = 0;
      while (!a.done && steps++ < 30 * 200) {
        a.step(1 / 30);
        if (steps % 2 === 0) JSON.stringify(a.snapshot());
        for (const p of a.ps) {
          assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
          if (p.alive && id !== 'schubsen') assert.ok(Math.abs(p.x) <= HW + 1.2 && Math.abs(p.z) <= HH + 1.2);
        }
      }
      assert.ok(a.done);
      assert.ok(a.t <= MINIGAMES[id].dur + 0.1);
      const s = a.scores();
      assert.equal(Object.keys(s).length, n);
      for (const v of Object.values(s)) assert.ok(Number.isFinite(v));
    }
  });
}

test('komplette Partien nur mit Computergegnern laufen in jeder Welt durch', { timeout: 120000 }, async () => {
  await Promise.all(WORLDS.map(async (w, i) => {
    const r = new Room('TEST', { speed: 0.0015 });
    r.world = w.id; r.rounds = 8;
    for (let k = 0; k < 2 + i; k++) r.addPlayer({ bot: true });
    r.start();
    while (r.phase !== 'final') {
      await new Promise((f) => setTimeout(f, 20));
      assert.notEqual(r.phase, 'lobby', 'Ablauf darf nicht abbrechen');
      for (const p of r.players) { assert.ok(p.coins >= 0 && Number.isInteger(p.coins)); assert.ok(p.items.length <= 3); }
    }
    assert.equal(r.final.length, r.players.length);
    assert.equal(r.final[0].place, 1);
    r.destroy();
  }));
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 1)]);

test('Beitreten, Profilbild tauschen, Wiederkommen, Rechte', { timeout: 20000 }, async () => {
  const app = createApp({ speed: 0.01 });
  await new Promise((r) => app.server.listen(0, r));
  const port = app.server.address().port, base = `http://127.0.0.1:${port}`;
  const open = async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const box = [], waits = [];
    ws.on('message', (d) => { const m = JSON.parse(d); box.push(m); for (const w of [...waits]) if (w.f(m)) { waits.splice(waits.indexOf(w), 1); w.r(m); } });
    await new Promise((r) => ws.on('open', r));
    return { ws, box, send: (m) => ws.send(JSON.stringify(m)), until: (f) => new Promise((r) => { const hit = box.find(f); if (hit) r(hit); else waits.push({ f, r }); }) };
  };
  try {
    const a = await open(), b = await open();
    a.send({ t: 'create', name: 'Anna', color: 'rot' });
    const wa = await a.until((m) => m.t === 'welcome');
    b.send({ t: 'join', code: wa.code.toLowerCase(), name: 'anna', color: 'rot' });
    const wb = await b.until((m) => m.t === 'welcome');
    const st = await a.until((m) => m.t === 'state' && m.s.players.length === 2);
    assert.notEqual(st.s.players[0].name.toLowerCase(), st.s.players[1].name.toLowerCase());
    assert.notEqual(st.s.players[0].color, st.s.players[1].color);

    const post = (pid, token, body = JPEG) => fetch(`${base}/avatar/${wa.code}/${pid}`, { method: 'POST', headers: { 'x-token': token }, body });
    assert.equal((await post(wb.you, wb.token)).status, 200, 'eigenes Bild');
    assert.equal((await post(wb.you, wa.token)).status, 200, 'Spielleitung ändert fremdes Bild');
    assert.equal((await post(wa.you, wb.token)).status, 403, 'andere dürfen das nicht');
    assert.equal((await post(wa.you, 'quatsch')).status, 403);
    assert.equal((await post(wa.you, wa.token, Buffer.from('<svg onload=alert(1)>'.repeat(20)))).status, 415);
    assert.equal((await post(wa.you, wa.token, Buffer.alloc(500 * 1024, 1))).status, 413);
    const img = await fetch(`${base}/avatar/${wa.code}/${wb.you}`);
    assert.equal(img.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await img.arrayBuffer()), JPEG);

    // Fremde Token dürfen nie im Spielzustand auftauchen.
    assert.ok(!JSON.stringify(a.box.filter((m) => m.t === 'state')).includes(wb.token));

    b.send({ t: 'start' });
    b.send({ t: 'config', world: 'burg' });
    a.send({ t: 'config', world: 'alpen', rounds: 4 });
    await a.until((m) => m.t === 'state' && m.s.world === 'alpen');
    a.send({ t: 'start' });
    await b.until((m) => m.t === 'state' && m.s.phase === 'board');
    b.ws.close();
    await a.until((m) => m.t === 'state' && m.s.players.some((p) => !p.online));
    const c = await open();
    c.send({ t: 'join', code: wa.code, name: 'Spät' });
    assert.equal((await c.until((m) => m.t === 'err')).code, 'running');
    c.send({ t: 'resume', code: wa.code, token: wb.token });
    assert.equal((await c.until((m) => m.t === 'welcome')).you, wb.you);

    for (const p of ['/../package.json', '/shared/../server/index.js', '/%2e%2e/package.json', '/vendor/../../package.json', '/..%2fpackage.json']) {
      assert.equal((await fetch(base + p)).status, 404, p);
    }
    assert.equal((await fetch(`${base}/health`)).status, 200);
    a.ws.close(); c.ws.close();
  } finally { app.close(); }
});

test('Jahrmarkt: Achterbahn fährt vorwärts, das Glücksrad zahlt genau das gezogene Feld', async () => {
  const b = buildBoard('jahrmarkt'), rides = b.nodes.filter((n) => n.type === 'event');
  assert.deepEqual(new Set(rides.map((n) => n.ride)), new Set(['bahn', 'rad']));
  for (let k = 0; k < 40; k++) {
    const r = new Room('RUMM', { speed: 0.0005 }), log = [];
    r.world = 'jahrmarkt'; r.board = b;
    const p = r.addPlayer({ bot: true }).player; p.coins = 10; r.placeCrown();
    r.attach({ send: (s) => log.push(JSON.parse(s)), close() {} }, null);
    p.pos = rides[k % rides.length].id; const start = p.pos, crown = distance(b, start, r.crown);
    await r.event(p);
    if (b.nodes[start].ride === 'bahn') {
      const d = distance(b, start, p.pos);
      assert.ok(d >= 1 && d <= 9, `${d} Felder`); assert.notEqual(p.pos, r.crown);
      if (crown > 1 && crown <= 4) assert.equal(distance(b, p.pos, r.crown), 1, 'hält kurz vor Karl');
    } else {
      const m = log.find((q) => q.e === 'rad');
      assert.equal(p.coins, Math.max(0, 10 + m.values[m.index])); assert.equal(p.pos, start);
    }
    r.destroy();
  }
});

test('Autoscooter: Der Punkt geht an den Schnelleren', () => {
  const a = new Arena('autoscooter', [{ id: 'a', bot: false }, { id: 'b', bot: false }], 1), [p, q] = a.ps;
  Object.assign(p, { x: -2, z: 0, vx: 5, vz: 0, safe: 0 }); Object.assign(q, { x: 0, z: 0, vx: 0, vz: 0, safe: 0 });
  for (let i = 0; i < 30; i++) a.step(1 / 30);
  assert.equal(p.score, 1); assert.equal(q.score, 0);
});

test('Geisterschloss: Das Gespenst verschiebt Taler, keiner geht verloren', async () => {
  const r = new Room('SPUK', { speed: 0.0005 }), log = [];
  r.world = 'geister'; r.board = buildBoard('geister');
  for (let i = 0; i < 4; i++) r.addPlayer({ bot: true });
  r.attach({ send: (s) => log.push(JSON.parse(s)), close() {} }, null);
  for (let k = 0; k < 40; k++) {
    r.players.forEach((p, i) => { p.coins = [0, 3, 10, 30][i]; });
    log.length = 0; await r.event(r.players[k % 4]);
    const m = log.find((q) => q.e === 'spuk'), was = (id) => [0, 3, 10, 30][r.players.findIndex((p) => p.id === id)];
    assert.notEqual(m.from, m.to); assert.ok(m.n >= 1 && m.n <= 9);
    assert.equal(r.player(m.from).coins, was(m.from) - m.n); assert.equal(r.player(m.to).coins, was(m.to) + m.n);
  }
  for (const p of r.players) p.coins = 0;
  await r.event(r.players[1]); assert.equal(r.players[1].coins, 3, 'ohne Beute gibt es Trost');
  r.destroy();
});

test('Geisterschloss: Je Runde ist genau ein Geheimgang offen', async () => {
  const b = buildBoard('geister'), forks = b.nodes.filter((n) => n.next.length > 1), seen = new Set();
  assert.equal(forks.length, 2);
  for (const round of [1, 2, 3, 4]) {
    const r = new Room('GANG', { speed: 0.0005 }), log = [];
    r.world = 'geister'; r.board = b; r.round = round;
    const p = r.addPlayer({ bot: true }).player; r.placeCrown(); p.coins = 0;
    r.attach({ send: (s) => log.push(JSON.parse(s)), close() {} }, null);
    await r.movePassage(); seen.add(r.passage);
    for (const f of forks) for (let k = 0; k < 25; k++) {
      p.pos = f.id; await r.walk(p, 1);
      const br = b.nodes[p.pos].branch;
      assert.ok(br < 0 || b.world.branches[br].secret === r.passage, 'verschlossener Gang bleibt zu');
    }
    assert.equal(r.state().passage, r.passage); r.destroy();
  }
  assert.deepEqual(seen, new Set([0, 1]));
});

test('Licht aus: Die Lampe trifft nur nach vorn, und jeder Treffer zählt einmal', () => {
  const mk = () => { const a = new Arena('lichtaus', ['a', 'b', 'c'].map((id) => ({ id, bot: false })), 1); for (const p of a.ps) p.safe = 0; return a; };
  const a = mk(), [p, q, r] = a.ps;
  Object.assign(p, { x: 0, z: 0, dir: 0 }); Object.assign(q, { x: 0.3, z: 3 }); Object.assign(r, { x: 0, z: -3 });
  a.input('a', 0, 0, true); for (let i = 0; i < 20; i++) a.step(1 / 30);
  assert.deepEqual(a.scores(), { a: 1, b: 0, c: 0 }); assert.ok(q.stun > 0); assert.equal(r.stun, 0);
  // Zwei leuchten sich an: beide punkten
  const b = mk(), [s, t, u] = b.ps;
  Object.assign(s, { x: 0, z: 0, dir: 0 }); Object.assign(t, { x: 0, z: 3, dir: Math.PI }); Object.assign(u, { x: 4, z: -6 });
  b.input('a', 0, 0, true); b.input('b', 0, 0, true); b.step(1 / 30);
  assert.deepEqual(b.scores(), { a: 1, b: 1, c: 0 });
  // Zwei Lampen auf dasselbe Opfer: ein Punkt
  const c = mk(), [v, x, y] = c.ps;
  Object.assign(v, { x: 0, z: -3, dir: 0 }); Object.assign(x, { x: 3, z: 0, dir: -Math.PI / 2 }); Object.assign(y, { x: 0, z: 0 });
  c.input('a', 0, 0, true); c.input('b', 0, 0, true); c.step(1 / 30);
  assert.equal(c.ps.reduce((n, o) => n + o.score, 0), 1);
});

test('acht Farben, acht Plätze', () => {
  const r = new Room('VOLL', { speed: 0.01 });
  for (let i = 0; i < 8; i++) assert.ok(r.addPlayer({ bot: true }).player);
  assert.ok(r.addPlayer({ bot: true }).error);
  assert.equal(new Set(r.players.map((p) => p.color)).size, COLORS.length);
  r.destroy();
});

test('wer mitten im Minispiel geht, hält die anderen nicht auf', { timeout: 10000 }, async () => {
  const r = new Room('WEGG', { speed: 0.02 });
  const conn = () => ({ send() {}, close() {} });
  const a = r.addPlayer({ name: 'A' }).player, b = r.addPlayer({ name: 'B' }).player, ca = conn(), cb = conn();
  r.attach(ca, a.id); r.attach(cb, b.id);
  r.order = [a.id, b.id];
  const until = async (f) => { while (!f()) await new Promise((x) => setTimeout(x, 5)); };
  const over = r.minigame({ id: 'krabben' }), t0 = Date.now();
  r.handle(ca, { t: 'ready' });
  r.detach(cb);
  await until(() => r.phase === 'mgPlay');
  assert.ok(Date.now() - t0 < 300, 'Ansage wartet nicht auf getrennte Spieler');
  const cb2 = conn(); r.attach(cb2, b.id);
  await new Promise((x) => setTimeout(x, 120));
  r.handle(ca, { t: 'sc', key: r.mg.key, s: 12000, p: 1, done: true });
  r.detach(cb2); r.removePlayer(b.id);
  await until(() => r.phase === 'mgResult');
  assert.ok(Date.now() - t0 < 600, 'Ergebnis kommt sofort');
  assert.deepEqual(r.mg.results.map((x) => [x.pid, x.place, x.prize]), [[a.id, 1, 10], [b.id, 2, 0]]);
  await over; r.destroy();
});

test('Impressum und Datenschutz zeigen die Angaben des Betreibers', async () => {
  const run = async (operator, f) => { const app = createApp({ operator }); await new Promise((r) => app.server.listen(0, r)); try { await f(`http://localhost:${app.server.address().port}`); } finally { app.close(); } };
  const o = { name: 'Erika <Muster>', adresse: 'Weg 1|12345 Ort', email: 'e@example.org' };
  await run(o, async (u) => {
    for (const p of ['/impressum', '/datenschutz', '/impressum/']) {
      const r = await fetch(u + p), t = await r.text();
      assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/html/);
      assert.ok(t.includes('Erika &lt;Muster&gt;') && t.includes('Weg 1<br>12345 Ort') && !t.includes('class="todo"'));
      assert.ok(!/undefined|null/.test(t));
    }
  });
  await run({}, async (u) => assert.ok((await (await fetch(`${u}/impressum`)).text()).includes('class="todo"')));
});

test('wer die Partie verlässt, nimmt sein Foto mit', () => {
  const room = new Room('FOTO', { speed: 1 }), a = room.addPlayer({ name: 'A' }).player, b = room.addPlayer({ name: 'B' }).player;
  room.phase = 'board'; room.setAvatar(a.id, Buffer.from('x'), 'image/png'); room.setAvatar(b.id, Buffer.from('y'), 'image/png');
  room.removePlayer(a.id);
  assert.equal(room.avatars.has(a.id), false); assert.equal(room.player(a.id).av, 0); assert.ok(room.avatars.has(b.id));
  room.destroy();
});

// ---------- Party-Update ----------
const quiet = (world = 'garten', n = 4, speed = 0.0005) => {
  const r = new Room('PROB', { speed }), log = [];
  r.world = world; r.board = buildBoard(world); r.level = 3;
  for (let i = 0; i < n; i++) r.addPlayer({ bot: true });
  r.order = r.players.map((p) => p.id); r.players.forEach((p) => { p.coins = 30; });
  r.placeCrown(); r.stock(); r.phase = 'board';
  r.attach({ send: (x) => log.push(JSON.parse(x)), close() {} }, null);
  return { r, log, p: r.players };
};

test('mindestens 30 Minispiele, jedes mit Anleitung, Steuerung und Spielart', () => {
  assert.ok(Object.keys(MINIGAMES).length >= 30);
  for (const [id, g] of Object.entries(MINIGAMES)) {
    assert.ok(g.how && g.control && g.dur && /^[ftoc]+$/.test(g.modes), id);
    if (g.kind === 'solo') assert.ok(g.score && g.bot?.length === 2, `${id}: Wertung und Computerwerte`);
  }
  for (const w of WORLDS) for (const [m, n] of [['f', 2], ['f', 4], ['t', 4], ['o', 4], ['c', 2]]) assert.ok(gamesForWorld(w.id).filter((id) => playable(id, m, n)).length >= 4, `${w.id} ${m}`);
});

test('Teamfarben bestimmen die Spielart', () => {
  const T = (s) => modeFor(Object.fromEntries([...s].map((c, i) => [i, c === 'r' ? 'rot' : 'blau'])));
  assert.equal(T('bbbb'), 'f'); assert.equal(T('rrrr'), 'f'); assert.equal(T('bbbr'), 'o'); assert.equal(T('rrrb'), 'o'); assert.equal(T('rrbb'), 't'); assert.equal(T('rb'), 'f'); assert.equal(T('rrbbbb'), 't');
  assert.deepEqual(teamScores('ballon', { a: 10, b: 20, c: 40 }, { a: 'rot', b: 'rot', c: 'blau' }), { rot: 15, blau: 40 });
});

test('Taler nach Platz: 10, 5, 2, 0. Im Team 10 für jeden Sieger. Nie doppelt.', () => {
  const { r, p } = quiet(), [a, b, c, d] = p.map((q) => q.id), get = () => p.map((q) => q.coins - 30), reset = () => p.forEach((q) => { q.coins = 30; q.stats.won = 0; });
  const mg = (o) => ({ id: 'ballon', mode: 'f', teams: {}, stake: 'brett', ...o }), sc = { [a]: 9, [b]: 40, [c]: 20, [d]: 1 };
  const one = mg(); r.award(one, sc); assert.deepEqual(get(), [2, 10, 5, 0]); r.award(one, sc); assert.deepEqual(get(), [2, 10, 5, 0], 'zweites Mal zählt nicht');
  reset(); r.award(mg(), { ...sc, [c]: 40 }); assert.deepEqual(get(), [2, 10, 10, 0], 'Gleichstand teilt den Platz');
  reset(); r.award(mg({ mode: 't', teams: { [a]: 'rot', [b]: 'rot', [c]: 'blau', [d]: 'blau' } }), sc); assert.deepEqual(get(), [10, 10, 0, 0]);
  reset(); r.award(mg({ mode: 'o', teams: { [a]: 'blau', [b]: 'rot', [c]: 'blau', [d]: 'blau' } }), sc); assert.deepEqual(get(), [0, 10, 0, 0]);
  reset(); r.award(mg({ mode: 'c', goal: 70 }), sc); assert.deepEqual(get(), [10, 10, 10, 10]); assert.deepEqual(p.map((q) => q.stats.won), [1, 1, 1, 1]);
  reset(); r.award(mg({ mode: 'c', goal: 71 }), sc); assert.deepEqual(get(), [0, 0, 0, 0]);
  reset(); p[0].coins = 3; r.award(mg({ stake: 'duell' }), { [a]: 1, [b]: 2 }); assert.deepEqual([p[0].coins, p[1].coins], [0, 33]);
  reset(); r.award(mg({ stake: 'frei' }), sc); assert.deepEqual(get(), [0, 0, 0, 0]);
  r.destroy();
});

test('jedes Item tut, was draufsteht', async () => {
  const { r, log, p } = quiet(), [a, b] = p, dice = () => log.filter((m) => m.e === 'dice').at(-1);
  const turn = async (item, answers = {}) => {
    p.forEach((q) => { q.items = []; q.coins = 0; q.pos = 0; q.cursed = false; }); a.items = [item]; b.coins = 12; log.length = 0;
    const ask = r.ask; r.ask = async (q, kind, data) => (kind === 'roll' ? (data.items.length && !data.done ? 0 : 'roll') : answers[kind] ?? (kind === 'path' ? data.options[0].to : kind === 'shop' ? -1 : kind === 'target' ? b.id : 0));
    const walk = r.walk, land = r.land; r.walk = async (q, n) => { r.walked = n; }; r.land = async () => {};
    await r.takeTurn(a); Object.assign(r, { ask, walk, land });
  };
  await turn('pilz'); assert.equal(dice().bonus, 3); assert.equal(r.walked, dice().values[0] + 3);
  await turn('goldpilz'); assert.equal(r.walked, dice().values[0] + 5);
  await turn('doppel'); assert.equal(dice().values.length, 2); assert.equal(r.walked, dice().values[0] + dice().values[1]);
  await turn('dreifach'); assert.equal(dice().values.length, 3);
  await turn('wunsch', { number: 7 }); assert.deepEqual(dice().values, [7]);
  await turn('magnet'); assert.equal(a.coins, 5); assert.equal(b.coins, 7);
  await turn('klau'); assert.equal(a.coins, 8); assert.equal(b.coins, 4);
  await turn('fluch'); assert.ok(b.cursed);
  await turn('express'); assert.equal(distance(r.board, a.pos, r.crown), 1);
  // Verfluchte würfeln 1 bis 3, einmal
  for (let i = 0; i < 20; i++) { b.cursed = true; b.items = []; log.length = 0; const w = r.walk, l = r.land; r.walk = r.land = async () => {}; await r.takeTurn(b); Object.assign(r, { walk: w, land: l }); assert.ok(dice().values[0] <= 3); assert.equal(b.cursed, false); }
  // Schild wehrt einmal ab
  a.items = ['magnet']; a.coins = 0; b.items = ['schild']; b.coins = 9; r.ask = async () => b.id;
  await r.useItem(a, 'magnet', 10); assert.equal(b.coins, 9); assert.deepEqual(b.items, []);
  a.pos = 3; b.pos = 9; a.items = ['tausch']; await r.useItem(a, 'tausch', 10); assert.deepEqual([a.pos, b.pos], [9, 3]);
  assert.equal(r.validAnswer({ kind: 'roll', data: { items: ['schild'] } }, 0), false, 'das Schild wirkt von selbst');
  delete r.ask; r.destroy();
});

test('volle Tasche: Wer ein viertes Item bekommt, gibt eins ab', async () => {
  const { r, p } = quiet(); p[0].items = ['pilz', 'express', 'schild'];
  r.ask = async (q, kind, data) => { assert.equal(kind, 'drop'); assert.equal(data.items.length, 4); return 0; };
  await r.giveItem(p[0], 'doppel'); assert.deepEqual(p[0].items, ['express', 'schild', 'doppel']); r.destroy();
});

test('Verkaufsstand: Preis stimmt, jede Ware nur einmal, nie über drei Items', async () => {
  const { r, p } = quiet(), s = r.stands[0], q = p[0]; q.pos = s.node; q.coins = 100; q.items = [];
  for (const st of r.stands) for (const o of st.offers) { assert.ok(ITEMS[o.item].price > 0); assert.equal(o.price, o.off ? Math.ceil(ITEMS[o.item].price / 2) : ITEMS[o.item].price); }
  let i = 0; r.ask = async () => i++; await r.atShop(q, true);
  assert.equal(q.items.length, 3); assert.equal(q.coins, 100 - s.offers.reduce((n, o) => n + o.price, 0)); assert.ok(s.offers.every((o) => o.sold));
  const check = (v) => r.validAnswer({ kind: 'shop', pid: q.id, data: { offers: s.offers } }, v); assert.equal(check(0), false); assert.equal(check(-1), true); assert.equal(check('x'), false);
  r.destroy();
});

test('jedes Feld läuft durch und verteilt eine Teamfarbe', { timeout: 30000 }, async () => {
  for (const w of WORLDS) {
    const { r, p } = quiet(w.id); r.minigame = async (o) => { assert.equal(o.pids.length, 2); assert.equal(o.stake, 'duell'); };
    for (const n of r.board.nodes) for (let k = 0; k < 2; k++) { const q = p[(n.id + k) % 4]; q.pos = n.id; q.team = null; await r.land(q); assert.ok(['rot', 'blau'].includes(q.team)); for (const o of p) assert.ok(o.coins >= 0 && o.items.length <= 3 && r.board.nodes[o.pos], `${w.id} ${n.type}`); }
    r.destroy();
  }
});

test('Krone: 20 Taler, halber Preis mit Glück, danach steht sie woanders', async () => {
  const { r, p } = quiet(), q = p[0]; let old = r.crown; q.pos = old; q.coins = 25; await r.atCrown(q);
  assert.equal(q.crowns, 1); assert.equal(q.coins, 5); assert.notEqual(r.crown, old);
  old = r.crown; q.pos = old; await r.atCrown(q); assert.equal(q.crowns, 1, 'ohne Geld keine Krone'); assert.equal(r.crown, old);
  q.half = true; q.coins = 10; await r.atCrown(q); assert.equal(q.crowns, 2); assert.equal(q.coins, 0); assert.equal(q.half, false); r.destroy();
});

test('Dino-Vulkan: Der Ausbruch sperrt Felder für genau eine Runde', async () => {
  const { r, p } = quiet('dino'); r.round = 3; p.forEach((q, i) => { q.pos = 4 + i * 3; }); await r.volcano();
  assert.ok(r.hot.length >= 5); assert.ok(!r.hot.includes(r.crown) && !r.hot.includes(0)); for (const q of p) assert.ok(!r.hot.includes(q.pos));
  for (let k = 0; k < 60; k++) { const q = p[k % 4]; q.coins = 0; await r.walk(q, 3); assert.ok(!r.hot.includes(q.pos), 'niemand bleibt in der Lava stehen'); }
  r.round = 4; await r.volcano(); assert.deepEqual(r.hot, []); r.destroy();
});

test('Riesenküche: Goldbraun landet man kurz vor Karl, verbrannt irgendwo, aber nie auf der Krone', async () => {
  const { r, p, log } = quiet('kueche'), q = p[0], events = r.board.nodes.filter((n) => n.type === 'event');
  assert.ok(events.length >= 3);
  for (let k = 0; k < 80; k++) {
    const from = events[k % events.length].id; q.pos = from; q.coins = 30; r.placeCrown(); log.length = 0; await r.toaster(q, k % 2 === 0);
    const e = log.find((m) => m.k === 'tele' || m.style); assert.equal(e.style, k % 2 ? 'toastschwarz' : 'toast'); assert.equal(e.to, q.pos);
    assert.notEqual(q.pos, r.crown); assert.notEqual(q.pos, from); assert.equal(q.coins, 30);
    if (k % 2 === 0) { const d = distance(r.board, q.pos, r.crown); assert.ok(d >= 2 && d <= 6, `Abstand ${d}`); }
  }
  r.destroy();
});

const maler = (n, mode = 'f', bot = false, seed = 5) => new Malen(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, bot, team: i % 2 ? 'blau' : 'rot' })), seed, { mode });
const bis = (m, ph) => { for (let i = 0; i < 4000 && m.ph !== ph && !m.done; i++) m.step(0.05); };
const strich = (m, b = m.boards[0]) => m.input(b.a, { n: 1, c: 0, w: 2, d: [100, 100, 900, 900] });

test('Montagsmaler: Begriffe, Bilder und Auswahl passen zusammen', () => {
  assert.equal(new Set(WORTE).size, WORTE.length); assert.ok(MIT_BILD.length >= 60);
  for (const w of MIT_BILD) for (const [c, d, ...p] of bild(w)) assert.ok(STIFTE[c] && d >= 1 && d <= 3 && p.length >= 4 && p.length % 2 === 0 && p.every((v) => v >= 0 && v <= 1000), w);
  for (const w of WORTE) for (let k = 0; k < 5; k++) { const a = auswahl(w, rng(k)); assert.equal(new Set(a).size, 9, w); assert.ok(a.includes(w)); }
});

test('Montagsmaler: Das Wort sieht nur, wer zeichnet, und das Blatt nur das eigene Team', () => {
  for (const mode of ['f', 't', 'c']) {
    const m = maler(4, mode);
    for (const ph of ['vor', 'mal']) { bis(m, ph); for (const id of ['p0', 'p1', 'p2', 'p3', null]) { const v = m.view(id, true), malt = m.boards.some((b) => b.a === id); assert.equal(v.wort, malt ? m.wort : undefined); assert.equal(v.opt, undefined, 'Auswahl erst mit dem ersten Strich'); } }
    for (const b of m.boards) strich(m, b);
    for (const p of m.ps) { const v = m.view(p.id, true); if (mode === 't') assert.deepEqual(v.boards.map((b) => b.team), [p.team]); if (v.role === 'rat') { assert.ok(v.opt.includes(m.wort)); assert.equal(v.wort, undefined); assert.equal(v.ja, -1); } }
    assert.equal(m.view(null, true).boards.length, mode === 't' ? 2 : 1);
  }
});

test('Montagsmaler: Punkte nach Tempo, drei Versuche, jeder zeichnet einmal', () => {
  const m = maler(4), dran = [];
  while (!m.done) {
    bis(m, 'mal'); if (m.done) break;
    const a = m.boards[0].a, [x, y, z] = m.guessers(m.boards[0]).map((p) => p.id), ok = m.opt.indexOf(m.wort), vor = m.scores(); dran.push(a);
    m.input(x, { g: ok }); assert.equal(m.got.length, 0, 'vor dem ersten Strich gilt nichts');
    strich(m); m.input(a, { g: m.opt.indexOf(m.wort) }); assert.equal(m.got.length, 0, 'wer zeichnet, rät nicht');
    m.input(x, { g: ok }); m.input(x, { g: ok }); m.input(y, { g: ok });
    const falsch = m.opt.map((_, k) => k).filter((k) => k !== ok);
    m.input(z, { g: falsch[0] }); m.input(z, { g: ok }); assert.ok(!m.got.includes(z), 'nach einem Fehler kurz gesperrt');
    for (const k of falsch.slice(1, 3)) { for (let i = 0; i < 32; i++) m.step(0.05); m.input(z, { g: k }); }
    assert.equal(m.ph, 'zeig', 'alle fertig');
    const s = m.scores(); assert.deepEqual([x, y, z, a].map((id) => s[id] - vor[id]), [5, 4, 0, 3]);
    bis(m, 'vor');
  }
  assert.deepEqual(dran.sort(), ['p0', 'p1', 'p2', 'p3']);
});

test('Montagsmaler: Teams um die Wette, gemeinsam gegen die Zeit, anderes Wort nur einmal', () => {
  const t = maler(4, 't'); bis(t, 'mal'); for (const b of t.boards) strich(t, b);
  const rot = t.ps.find((p) => p.team === 'rot' && p.id !== t.boards[0].a); t.input(rot.id, { g: t.opt.indexOf(t.wort) });
  assert.equal(t.ph, 'zeig'); for (const p of t.ps) assert.equal(p.score, p.team === 'rot' ? 1 : 0);
  let n = 1; while (!t.done) { bis(t, 'vor'); if (!t.done) { n++; bis(t, 'mal'); } } assert.equal(n, RUNDEN);
  const c = maler(2, 'c'); let k = 0; while (!c.done && k < 4) { bis(c, 'mal'); strich(c); c.input(c.guessers(c.boards[0])[0].id, { g: c.opt.indexOf(c.wort) }); k++; bis(c, 'vor'); }
  assert.deepEqual(c.scores(), { p0: 4, p1: 4 });
  const s = maler(3), w = s.wort, a = s.boards[0].a; s.input(a, { s: 1 }); const w2 = s.wort; assert.notEqual(w2, w); s.input(a, { s: 1 }); assert.equal(s.wort, w2);
  bis(s, 'mal'); for (const d of [[1], [1, NaN], 'x', Array(402).fill(1), [1, null]]) s.input(a, { n: 1, c: 0, w: 1, d }); s.input(a, { n: 1, c: 9, w: 1, d: [1, 1] }); assert.equal(s.boards[0].st.length, 0);
  strich(s); s.input(a, { k: 'u' }); assert.equal(s.boards[0].st.length, 0); for (let i = 0; i < 3000; i++) s.input(a, { n: 0, c: 0, w: 1, d: [-5, 5000, 3, 3] }); assert.ok(s.boards[0].points <= 5000 && s.boards[0].st.flat().every((v) => v >= 0 && v <= 1000));
});

test('Montagsmaler: Geht jemand mitten im Bild, malt der Computer weiter, und jede Partie endet', { timeout: 20000 }, async () => {
  const m = maler(3); while (!MIT_BILD.includes(m.wort)) m.word(false); bis(m, 'mal'); strich(m); const p = m.p(m.boards[0].a); p.bot = true; for (let i = 0; i < 200; i++) m.step(0.05); assert.ok(m.boards[0].auto && m.boards[0].st.length > 0);
  for (const mode of ['f', 't', 'c']) for (let n = 2; n <= 8; n++) if (playable('montagsmaler', mode, n)) { const q = maler(n, mode, true, n * 7); let i = 0; while (!q.done && i++ < 6000) q.step(0.05); assert.ok(q.done, `${mode} ${n}`); assert.ok(Object.values(q.scores()).every((v) => Number.isInteger(v) && v >= 0)); }
  assert.ok(!playable('montagsmaler', 'f', 2) && !playable('montagsmaler', 't', 3) && playable('montagsmaler', 'c', 2));
  const { r, p: ps, log } = quiet('garten', 4, 0.0025); ps[0].bot = false; ps[0].online = true; await r.minigame({ id: 'montagsmaler', mode: 'f' });
  assert.equal(r.malen, null); assert.ok(ps.reduce((a, q) => a + q.coins, 0) > 120); assert.ok(log.some((x) => x.t === 'mo')); assert.ok(log.filter((x) => x.t === 'm' && x.ph !== 'zeig').every((x) => x.wort === undefined), 'der Fernseher verrät nichts'); r.destroy();
});

test('Minispiele wiederholen sich erst, wenn alle dran waren', () => {
  const { r } = quiet(), seen = [], n = gamesForWorld('garten').filter((id) => playable(id, 'f', 4)).length;
  for (let i = 0; i < n; i++) { const { id } = r.pickGame('f', 4); seen.push(id); r.played[id] = (r.played[id] ?? 0) + 1; r.lastGame = id; }
  assert.equal(new Set(seen).size, n); r.destroy();
});

test('Spielstand: speichern, auf neuem Server laden, Platz wiederfinden, weiterspielen', { timeout: 20000 }, async () => {
  const { r } = quiet('burg', 2); const h = r.addPlayer({ name: 'Mia' }).player, k = r.addPlayer({ name: 'Tom' }).player; r.order.push(h.id, k.id); r.round = 5; r.sid = 'abcdefabcdef';
  Object.assign(h, { coins: 17, crowns: 2, pos: 9, items: ['pilz', 'schild'] }); let got; r.attach({ send: (x) => { const m = JSON.parse(x); if (m.t === 'save') got = m; }, close() {} }, h.id); r.save();
  assert.equal(got.seat, 2); assert.ok(!JSON.stringify(got).includes(h.token)); assert.ok(JSON.stringify(got).length < 6000);
  const q = new Room('NEUU', { speed: 0.0005 }); assert.ok(q.load(got.data)); assert.equal(q.seats.length, 2);
  assert.ok(q.addPlayer({ name: 'Neu' }).error); const me = q.claim(q.players[got.seat].id, 'Mia'); assert.equal(me.name, 'Mia'); assert.equal(q.claim(null, 'mia'), null, 'Platz ist vergeben');
  q.start(); assert.equal(q.round, 5); assert.deepEqual([me.coins, me.crowns, me.pos, me.items], [17, 2, 9, ['pilz', 'schild']]); assert.equal(q.player(q.order[3]).bot, true, 'freier Platz wird Computer');
  while (q.phase !== 'final') { await new Promise((f) => setTimeout(f, 10)); assert.notEqual(q.phase, 'lobby'); }
  for (const bad of [null, 5, {}, { v: 1 }, { ...got.data, world: 'x' }, { ...got.data, players: [] }, { ...got.data, players: [...got.data.players, got.data.players[0]] }]) assert.equal(new Room('X').load(bad), false);
  const e = new Room('Y'); assert.ok(e.load({ ...got.data, round: 99, crown: 0, order: 'x', players: got.data.players.map((x) => ({ ...x, coins: 1e9, pos: 1e9, items: ['__proto__', 'pilz', 'pilz', 'pilz', 'pilz'], stats: null })) }));
  assert.ok(e.players.every((x) => x.coins === 999 && x.items.length === 3 && e.state()));
  for (const x of [r, q, e]) x.destroy();
});

test('Teams-Modus und freier Modus', { timeout: 30000 }, async () => {
  for (const teams of ['rb', 'rrbb', 'rbbb', 'bbb']) {
    const r = new Room('TEAM', { speed: 0.001 }); r.play = 'freunde'; r.rounds = 4; for (const c of teams) r.addPlayer({ bot: true }).player.team = c === 'r' ? 'rot' : 'blau';
    r.start(); while (r.phase !== 'final') { await new Promise((f) => setTimeout(f, 10)); assert.notEqual(r.phase, 'lobby'); }
    const T = Object.values(r.tally).reduce((a, b) => a + b, 0); assert.ok(T >= 4); assert.equal(r.final.length, teams.length); r.destroy();
  }
  const r = new Room('FREI', { speed: 0.001 }), c = { send() {}, close() {} }; r.play = 'frei'; const me = r.addPlayer({ name: 'Ich' }).player; for (let i = 0; i < 3; i++) r.addPlayer({ bot: true }); r.attach(c, me.id); r.start();
  assert.equal(r.phase, 'menu');
  for (const [id, mode] of [['ballon', 'f'], ['seilziehen', 't'], ['truhe', 'c'], [null, 'o']]) {
    r.handle(c, { t: 'play', id, mode }); assert.equal(r.phase, 'mgIntro', id); if (id) assert.equal(r.mg.id, id);
    while (r.phase !== 'menu') { await new Promise((f) => setTimeout(f, 5)); if (r.phase === 'mgIntro') r.handle(c, { t: 'ready' }); assert.notEqual(r.phase, 'lobby'); }
  }
  for (const bad of ['quatsch', '__proto__', 7, undefined]) { r.handle(c, { t: 'play', id: bad, mode: 'f' }); assert.equal(r.phase, 'menu'); }
  r.handle(c, { t: 'play', id: 'seilziehen', mode: 'f' }); assert.equal(r.phase, 'menu', 'Seilziehen geht nur im Team'); r.destroy();
});

test('Überspringen beendet nur die laufende Pause', async () => {
  const { r } = quiet('garten', 2, 1); let done = false; const s = r.sleep(60000).then(() => { done = true; }); r.skip(); await s; assert.ok(done); r.skip(); r.destroy();
});

test('stärkere Computergegner gewinnen öfter, ohne besser zu würfeln', { timeout: 60000 }, () => {
  const wins = [0, 0];
  for (let s = 0; s < 40; s++) for (const id of ['karotten', 'kaninchen', 'goldmuenzen']) {
    const a = new Arena(id, [{ id: 'l', bot: true }, { id: 'm', bot: true }], s + 1); a.ps[0].ai.skill = 0.45; a.ps[1].ai.skill = 0.96;
    while (!a.done) a.step(1 / 30); const o = a.scores(); if (o.l !== o.m) wins[o.m > o.l ? 1 : 0]++;
  }
  assert.ok(wins[1] > wins[0] * 1.6, `Meister ${wins[1]} : Leicht ${wins[0]}`);
});

test('Teamwertung: Überlebende zählen mit der vollen Spielzeit, Zahlen sind deutsch geschrieben', () => {
  const t = { a: 'rot', b: 'blau', c: 'blau', d: 'blau' }, s = teamScores('kanonen', { a: 9999, b: 3.5, c: 9999, d: 8 }, t);
  assert.equal(formatScore('kanonen', s.rot), 'überlebt');
  assert.ok(s.blau < s.rot && s.blau > 8, `Durchschnitt ${s.blau}`);
  assert.equal(formatScore('lichtaus', 6.5), '6,5 Punkte');
  assert.equal(formatScore('ballon', -4), '−4 Punkte');
  assert.equal(formatScore('truhe', 1), '1 Schloss');
});
