import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { WORLDS, buildBoard, distance } from '../shared/worlds.js';
import { MINIGAMES, rankScores, gamesForWorld, COLORS } from '../shared/rules.js';
import { Arena, HW, HH } from '../server/arena.js';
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
  }
});

test('Rangliste: Gleichstand teilt den Platz, fehlende Punkte sind letzter', () => {
  assert.deepEqual(rankScores({ a: 5, b: 9, c: 5, d: null }).map((r) => [r.pid, r.place]), [['b', 1], ['a', 2], ['c', 2], ['d', 4]]);
  assert.deepEqual(rankScores({ a: 5, b: 9, c: null }, 'asc').map((r) => [r.pid, r.place]), [['a', 1], ['b', 2], ['c', 3]]);
});

for (const id of Object.keys(MINIGAMES).filter((k) => MINIGAMES[k].kind === 'arena')) {
  test(`Arena ${id} endet für 2 bis 8 Computergegner`, () => {
    for (let n = 2; n <= 8; n++) {
      const a = new Arena(id, Array.from({ length: n }, (_, i) => ({ id: `p${i}`, bot: true })), n * 77);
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
  const over = r.minigame('krabben'), t0 = Date.now();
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
