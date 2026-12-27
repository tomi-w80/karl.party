// 3D-Spielbrett: Gelände, Felder, Figuren, Kamera.
import * as THREE from '/vendor/three.module.js';
import { buildBoard } from '/shared/worlds.js';
import { rng } from '/shared/rules.js';
import { prop, crowd, mat, sky, lights, disposeScene, Pawn, Burst, calm } from './stage.js';
import { decorate } from './props.js';
import { terrainMat, heightMap, surroundings, nebula, beam, lacquer, ghostMat } from './shaders.js';
import { ready } from './models.js';
import { INK } from './art.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TILE = { start: ['#ffffff', INK], plus: ['#2b6bf3', '#fff'], minus: ['#ef3340', '#fff'], event: ['#ffc21a', INK], item: ['#1fa84a', '#fff'], karl: ['#9333ea', '#ffc21a'] };

function tileTexture(type) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), [bg, fg] = TILE[type];
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 55, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = fg; g.lineWidth = 16; g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (type === 'plus') { g.moveTo(64, 38); g.lineTo(64, 90); g.moveTo(38, 64); g.lineTo(90, 64); g.stroke(); }
  if (type === 'minus') { g.moveTo(38, 64); g.lineTo(90, 64); g.stroke(); }
  if (type === 'event') { g.font = '900 88px "Rubik Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 64, 70); }
  if (type === 'item') { g.lineWidth = 9; g.strokeRect(38, 58, 52, 34); g.strokeRect(33, 42, 62, 16); g.moveTo(64, 42); g.lineTo(64, 92); g.stroke(); g.beginPath(); g.ellipse(52, 33, 11, 7, 0.5, 0, 7); g.ellipse(76, 33, 11, 7, -0.5, 0, 7); g.stroke(); }
  if (type === 'karl') { g.moveTo(32, 88); g.lineTo(26, 42); g.lineTo(48, 60); g.lineTo(64, 34); g.lineTo(80, 60); g.lineTo(102, 42); g.lineTo(96, 88); g.closePath(); g.fill(); }
  if (type === 'start') { g.lineWidth = 9; g.moveTo(46, 98); g.lineTo(46, 32); g.stroke(); g.fillStyle = '#ef3340'; g.fillRect(50, 32, 46, 32); g.fillStyle = '#fff'; g.fillRect(50, 32, 15, 16); g.fillRect(80, 32, 16, 16); g.fillRect(65, 48, 15, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Board3D {
  constructor(worldId, code) {
    this.worldId = worldId; this.code = code;
    this.board = buildBoard(worldId);
    const w = this.w = this.board.world;
    this.scene = new THREE.Scene();
    this.scene.background = sky(...w.sky);
    if (w.ground) this.scene.fog = new THREE.Fog(w.sky[1], 38, 80);
    this.camera = new THREE.PerspectiveCamera(42, 1, 1, 330);
    lights(this.scene, w, 20); this.ready = ready(worldId);
    this.anim = []; this.pawns = new Map(); this.t = 0;
    this.rand = rng(worldId.length * 977 + 13);
    if (w.ground) this.terrain(); else this.scene.add(nebula());
    this.tiles();
    decorate[worldId]({ scene: this.scene, rand: this.rand, height: (x, z) => this.height(x, z), spots: (n, o) => this.spots(n, o), carpet: (n, o) => this.carpet(n, o), keep: (...list) => { this.used = list; }, anim: this.anim, board: this.board, w, doors: this.doors = [] });
    this.crown = new THREE.Group();
    this.crownM = new THREE.Group(); const gold = prop('allgemein/krone'); gold.scale.setScalar(1.7); this.crownM.add(gold);
    this.karl = prop('allgemein/karl'); this.karl.scale.setScalar(0.95);
    this.halo = beam();
    this.crown.add(this.crownM, this.karl, this.halo); this.crown.visible = false;
    this.scene.add(this.crown);
    this.burst = new Burst(this.scene);
    this.cam = { x: 0, y: 0, z: 0, d: 30, pan: null };
    this.mode = 'attract'; this.a = 0.4; this.zoom = 1;
  }

  // ---------- Gelände ----------
  height(x, z) { return this.probe(x, z).y; }
  /** Höhe und Abstand zum Weg an einer Stelle. */
  probe(x, z) {
    // Gewichtete Höhe der nächsten Wegpunkte, zum Rand hin fällt die Insel ab.
    let sw = 0, sy = 0, dmin = 1e9;
    for (const p of this.pathPts()) {
      const d2 = (p[0] - x) ** 2 + (p[2] - z) ** 2, k = 1 / (d2 + 0.25) ** 2;
      sw += k; sy += k * p[1]; if (d2 < dmin) dmin = d2;
    }
    const d = Math.sqrt(dmin), y = sy / sw;
    const inside = this.isInside(x, z);
    const n = (Math.sin(x * 0.9 + z * 0.5) + Math.sin(z * 1.1 - x * 0.4)) * 0.5 * this.w.noise * smooth(1.2, 3, d);
    let h = y - 0.09 + n - (inside ? 0 : smooth(1.6, 4.2, d) * (this.w.drop + Math.max(0, y)));
    // Unter einem Feld bleibt der Boden flach, damit er am Hang nicht durch die Scheibe stößt.
    for (const q of this.board.nodes) { const e = Math.hypot(q.x - x, q.z - z); if (e < 2) h = Math.min(h, q.y - 0.09 + Math.max(0, e - 1.35) * 1.4); }
    return { y: h, d };
  }
  pathPts() {
    if (!this._pp) { this._pp = []; for (const c of this.board.curves) for (let i = 0; i < c.length; i += 5) this._pp.push(c[i]); }
    return this._pp;
  }
  isInside(x, z) {
    const c = this.board.curves[0]; let r = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i, i += 3) {
      const [xi, , zi] = c[i], [xj, , zj] = c[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) r = !r;
    }
    return r;
  }
  terrain() {
    const w = this.w, W = 46, D = 40, nx = 152, nz = 132;
    const g = new THREE.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2), P = g.attributes.position;
    const path = new Float32Array(P.count), hs = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), q = this.probe(x, z);
      // Zerklüftete Abbruchkante
      const c = smooth(1.9, 3.4, q.d) * (this.isInside(x, z) ? 0 : 1), y = q.y + c * (Math.sin(x * 2.3 + z * 1.1) * Math.sin(z * 2.9 - x * 0.7) * 0.28 + Math.sin(x * 5.1) * Math.sin(z * 4.7) * 0.1);
      P.setY(i, y); hs[i] = y; path[i] = q.d;
    }
    g.setAttribute('aPath', new THREE.BufferAttribute(path, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, terrainMat(w)); m.receiveShadow = true;
    this.scene.add(m);
    const watery = w.sea.kind === 'water';
    this.sea = surroundings(w, heightMap(hs, nx + 1, nz + 1, W, D)); this.seaTo = w.sea.y;
    this.scene.add(this.sea);
    if (watery) this.anim.push((dt, t) => { this.sea.position.y += (this.seaTo + Math.sin(t * 0.9) * 0.05 - this.sea.position.y) * Math.min(1, dt * 1.4); });
  }
  spots(n, { min = 1.4, lo = 0.8, hi = 1.15, test = null, face = false, tall = false } = {}) {
    this.used ??= [];
    const out = [], pts = this.pathPts();
    for (let tries = 0; out.length < n && tries < n * 40; tries++) {
      const x = this.rand.range(-16.5, 16.5), z = this.rand.range(-13, 12.5);
      if (test && !test(x, z)) continue;
      let d = 1e9; for (const p of pts) d = Math.min(d, (p[0] - x) ** 2 + (p[2] - z) ** 2);
      if (d < min * min || (d > 7 && !this.isInside(x, z))) continue;
      // Hohes nie direkt vor den Weg stellen, sonst verdeckt es die Figuren.
      if (tall && pts.some((p) => p[2] < z && z - p[2] < 3 && Math.abs(p[0] - x) < 1.9)) continue;
      if (this.used.some((u) => Math.hypot(u[0] - x, u[1] - z) < (u[2] ?? 0.95))) continue;
      const y = this.height(x, z);
      if (y < this.w.sea.y + 0.25) continue;
      // Nichts an steile Hänge stellen.
      if (Math.abs(this.height(x + 0.4, z) - y) + Math.abs(this.height(x, z + 0.4) - y) > 0.42) continue;
      this.used.push([x, z]);
      out.push({ x, y, z, r: face ? this.rand.range(-0.5, 0.5) : this.rand() * 6.28, s: this.rand.range(lo, hi) });
    }
    return out;
  }

  /** Dichter Bewuchs, der nur den Weg und andere Dinge ausspart. */
  carpet(n, { min = 1.0, lo = 0.7, hi = 1.3, test = null } = {}) {
    const out = [], pts = this.pathPts();
    for (let tries = 0; out.length < n && tries < n * 6; tries++) {
      const x = this.rand.range(-17, 17), z = this.rand.range(-13.5, 13);
      let d = 1e9; for (const p of pts) d = Math.min(d, (p[0] - x) ** 2 + (p[2] - z) ** 2);
      if (d < min * min || (d > 4.5 && !this.isInside(x, z)) || (test && !test(x, z))) continue;
      const y = this.height(x, z); if (y < this.w.sea.y + 0.3) continue;
      out.push({ x, y, z, r: this.rand() * 6.28, s: this.rand.range(lo, hi) });
    }
    return out;
  }

  // ---------- Felder ----------
  tiles() {
    const { nodes, curves } = this.board, d = new THREE.Object3D(), space = !this.w.ground;
    const by = {};
    for (const n of nodes) (by[n.type] ??= []).push(n);
    const top = new THREE.CircleGeometry(0.84, 30).rotateX(-Math.PI / 2);
    const rim = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, 0.08], [0.84, 0.08], [0.89, 0.065], [0.92, 0.03], [0.95, -0.02], [0.95, -0.09]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 36), mat('#f6f2ea'), nodes.length);
    nodes.forEach((n, i) => { d.position.set(n.x, n.y + 0.07, n.z); d.updateMatrix(); rim.setMatrixAt(i, d.matrix); });
    rim.receiveShadow = rim.castShadow = true; rim.computeBoundingSphere(); this.scene.add(rim);
    for (const [type, list] of Object.entries(by)) {
      const m = new THREE.InstancedMesh(top, lacquer({ map: tileTexture(type), roughness: 0.4 }), list.length);
      list.forEach((n, i) => { d.position.set(n.x, n.y + 0.155, n.z); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
      m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m);
    }
    // Trittsteine zwischen den Feldern
    const steps = [];
    curves.forEach((c, ci) => {
      let acc = 0;
      for (let i = 1; i < c.length; i++) {
        const a = c[i - 1], b = c[i]; acc += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        if (acc < 0.42) continue;
        acc = 0;
        if (nodes.some((n) => (n.x - b[0]) ** 2 + (n.z - b[2]) ** 2 < 0.95)) continue;
        steps.push({ x: b[0], y: b[1], z: b[2], b: ci });
      }
    });
    this.scene.add(crowd('allgemein/trittstein', steps.map((q, i) => ({ ...q, y: q.y + (space ? 0.02 : -0.045), r: i * 1.9, s: 0.85 + ((i * 7) % 5) * 0.09 })), { shadow: space }));
    if (space) this.scene.add(crowd('weltraum/scholle', nodes.map((n, i) => ({ x: n.x, y: n.y, z: n.z, r: i * 1.7, s: 1 })), { shadow: false }));
    // Wegweiser an jeder Abzweigung
    for (const n of nodes) if (n.next.length > 1) {
      const t = nodes[n.next[1]], a = Math.atan2(t.x - n.x, t.z - n.z);
      const s = prop('allgemein/wegweiser');
      s.position.set(n.x + Math.sin(a - 0.75) * 1.25, n.y, n.z + Math.cos(a - 0.75) * 1.25); s.rotation.y = a + Math.PI; this.scene.add(s);
    }
  }

  // ---------- Figuren ----------
  /** Gleicht die Figuren mit dem Spielstand ab. */
  sync(players, { crown = null, flood = false, passage = null } = {}) {
    const ids = new Set(players.map((p) => p.id));
    for (const [id, pw] of this.pawns) if (!ids.has(id)) { this.derail(pw.q[0]); this.scene.remove(pw.root); pw.dispose(); this.pawns.delete(id); }
    const best = Math.min(...players.map((p) => p.place));
    const lead = players.filter((p) => p.place === best);
    for (const p of players) {
      let w = this.pawns.get(p.id);
      if (!w) {
        w = new Pawn(p, this.code); w.node = p.pos ?? 0; w.q = [];
        this.pawns.set(p.id, w); this.scene.add(w.root);
        const s = this.slot(w, players.length); w.root.position.copy(s); w.fresh = true;
      }
      w.setPlayer(p, this.code);
      w.hat.visible = this.mode !== 'attract' && lead.length === 1 && lead[0] === p && p.crowns + p.coins > 0;
      if (w.node !== p.pos && !w.q.length) { w.node = p.pos; w.q.push({ k: 'hop' }); }
    }
    if (crown !== null && crown !== this.crownAt) this.setCrown(crown);
    if (crown === null) { this.crown.visible = false; this.crownAt = null; }
    for (const d of this.doors) d.open = this.mode !== 'attract' && d.branch === passage;
    if (this.sea && this.w.sea.flood !== undefined) this.seaTo = flood ? this.w.sea.flood : this.w.sea.y;
  }
  slot(w, _n) {
    const n = this.board.nodes[w.node];
    const same = [...this.pawns.values()].filter((q) => q.node === w.node);
    const v = new THREE.Vector3(n.x, n.y + 0.16, n.z);
    if (same.length > 1 && w.id !== this.active) {
      const list = same.filter((q) => q.id !== this.active), i = list.indexOf(w), m = list.length, withA = m < same.length;
      const a = (i / m) * Math.PI * 2 + 0.6, r = withA ? 1.15 : m === 1 ? 0 : 0.35 + m * 0.11;
      v.x += Math.cos(a) * r; v.z += Math.sin(a) * r * 0.85;
    }
    return v;
  }
  step(pid, to) { const w = this.pawns.get(pid); if (w) { w.node = to; w.q.push({ k: 'hop', to }); } }
  tele(pid, to, style) {
    const w = this.pawns.get(pid); if (!w) return;
    const a = { k: style, to }, N = this.board.nodes;
    if (style === 'coaster') { a.way = [w.node]; while (a.way.at(-1) !== to && a.way.length < 20) a.way.push(N[a.way.at(-1)].next[0]); }
    w.node = to; w.q.push(a);
  }
  /** Gleise der Achterbahn: über den Weg gebaut, solange die Fahrt dauert. */
  rails(a) {
    const N = this.board.nodes, n = a.way.length - 1;
    a.line = new THREE.CatmullRomCurve3(a.way.map((id, i) => { const f = i / n; return new THREE.Vector3(N[id].x, N[id].y + 0.2 + Math.sin(f * Math.PI) ** 0.6 * (1.5 + Math.abs(Math.sin(f * Math.PI * 2)) * 1.7), N[id].z); }));
    const g = a.track = new THREE.Group(), side = (f, k) => { const p = a.line.getPoint(f), t = a.line.getTangent(f); return p.add(new THREE.Vector3(-t.z, 0, t.x).normalize().multiplyScalar(k)); };
    const steel = lacquer({ color: '#e9e4da', roughness: 0.35 });
    for (const k of [-0.24, 0.24]) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n * 5 + 1 }, (_, i) => side(i / (n * 5), k))), n * 10, 0.045, 6), steel));
    const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.05, 0.08), lacquer({ color: '#c9333a' }), n * 5 + 1), d = new THREE.Object3D();
    for (let i = 0; i <= n * 5; i++) { const f = i / (n * 5), t = a.line.getTangent(f); d.position.copy(a.line.getPoint(f)); d.position.y -= 0.05; d.rotation.set(0, Math.atan2(t.x, t.z), 0); d.updateMatrix(); ties.setMatrixAt(i, d.matrix); }
    g.add(ties); a.car = prop('jahrmarkt/wagen'); g.add(a.car); this.scene.add(g);
  }
  /** Das Gespenst nimmt `from` Taler ab und fliegt damit zu `to`. */
  spook(from, to) {
    const A = this.pawns.get(from), B = this.pawns.get(to); if (!A || !B) return;
    this.haunt?.();
    const g = new THREE.Group(), m = prop('geister/gespenst', { material: ghostMat, shadow: false }), c = prop('allgemein/taler'); c.position.set(0, 0.95, 0.75); c.visible = false; m.scale.setScalar(1.25); g.add(m, c); this.scene.add(g);
    const p = new THREE.Vector3(), q = new THREE.Vector3(), up = (v, w, h) => v.copy(w.root.position).add(new THREE.Vector3(0, h, -0.5)); let t = 0, hit = false; up(g.position, A, 6);
    const f = (dt) => {
      t += calm ? dt / 0.3 : dt;
      if (t < 1.3) { up(q, A, 0.9); up(p, A, 6); g.position.lerpVectors(p, q, smooth(0, 1.1, t)); g.rotation.y = Math.sin(t * 9) * 0.3; } else if (t < 3.1) {
        const e = smooth(1.3, 3, t); up(p, A, 0.9); up(q, B, 0.9); g.position.lerpVectors(p, q, e); g.position.y += Math.sin(e * Math.PI) * 2.4; g.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) * 0.6;
        if (!c.visible) { c.visible = true; this.burst.fire(p.x, p.y + 0.6, p.z, { n: 14, colors: ['#ffc21a', '#cfe0ff'], v: 3 }); }
        if (Math.random() < 0.4) this.burst.fire(g.position.x, g.position.y + 0.5, g.position.z, { n: 1, colors: ['#bcd4ff', '#ffc21a'], v: 1, up: 1, size: 0.12, life: 0.7 });
      } else { if (!hit) { hit = true; c.visible = false; this.burst.fire(g.position.x, g.position.y + 0.8, g.position.z, { n: 18, colors: ['#ffc21a', '#fff1a8'], v: 3, up: 5 }); } g.position.y += dt * 3 * (calm ? 3 : 1); g.scale.setScalar(Math.max(0.01, 1 - (t - 3.1) * 1.1)); }
      c.rotation.y += dt * 5; if (t > 4) { this.haunt(); this.follow(to); }
    };
    this.chase = g; this.haunt = () => { this.scene.remove(g); this.chase = null; const i = this.anim.indexOf(f); if (i >= 0) this.anim.splice(i, 1); this.haunt = null; };
    this.anim.push(f);
  }
  derail(a) { if (!a?.track) return; this.scene.remove(a.track); a.track.traverse((o) => { if (o.isMesh && o !== a.car) { o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } }); a.track = null; }
  setCrown(id) {
    const n = this.board.nodes[id];
    this.crownAt = id; this.crown.visible = true; this.crown.position.set(n.x, n.y, n.z); this.crownPop = 0;
    // Karl steht dort neben dem Feld, wo am meisten Platz ist.
    let best = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, x = Math.cos(a) * 1.5, z = Math.sin(a) * 1.5;
      const d = Math.min(3, ...this.board.nodes.filter((o) => o !== n).map((o) => Math.hypot(o.x - n.x - x, o.z - n.z - z))) + Math.abs(Math.cos(a)) * 0.5;
      if (d > best) { best = d; this.karl.position.set(x, 0.1, z); }
    }
  }
  pawnPos(pid, up = 2.4) { const w = this.pawns.get(pid); return w && w.root.position.clone().add(new THREE.Vector3(0, up, 0)); }

  // ---------- Kamera ----------
  follow(pid) { this.mode = 'play'; this.active = pid; this.focus = null; this.cam.pan = null; }
  look(node) { this.mode = 'play'; this.focus = node; this.cam.pan = null; }
  overview(on) { this.over = on; this.cam.pan = null; }
  drag(dx, dy) {
    if (this.mode === 'attract') { this.a -= dx * 0.005; return; }
    const k = this.cam.d * 0.0021, p = this.cam.pan ??= { x: this.cam.x, z: this.cam.z };
    p.x = Math.max(-16, Math.min(16, p.x - dx * k)); p.z = Math.max(-14, Math.min(14, p.z - dy * k * 1.3)); this.panT = 5;
  }
  resize(w, free, full) { this.port = w / free; this.fullK = full / free; }

  update(dt, t) {
    this.t = t;
    for (const f of [...this.anim]) f(calm ? dt * 0.3 : dt, t);
    if (this.crown.visible) {
      this.crownPop = Math.min(1, (this.crownPop ?? 1) + dt * 1.6);
      const s = this.crownPop < 1 ? 1 + Math.sin(this.crownPop * Math.PI) * 0.5 : 1;
      this.crownM.scale.setScalar(s * Math.min(1, this.crownPop * 2)); this.crownM.position.y = 2.2 + Math.sin(t * 2) * 0.15; this.crownM.rotation.y += dt * 1.6;
      this.karl.lookAt(this.camera.position.x, this.crown.position.y + 0.1, this.camera.position.z); this.karl.position.y = 0.1 + Math.abs(Math.sin(t * 3)) * 0.1;
    }
    const n = this.pawns.size;
    for (const w of this.pawns.values()) this.movePawn(w, dt, t, n);
    this.burst.update(dt);
    this.moveCamera(dt);
    for (const w of this.pawns.values()) w.tick(t, this.camera);
  }

  movePawn(w, dt, t, n) {
    const r = w.root, a = w.q[0];
    w.ring.visible = w.id === this.active && this.mode === 'play';
    if (w.ring.visible) { const s = 1 + Math.sin(t * 5) * 0.08; w.ring.scale.set(s, 1, s); }
    if (!a) {
      const s = this.slot(w, n); r.position.lerp(s, Math.min(1, dt * 7));
      w.body.scale.y += (1 - w.body.scale.y) * Math.min(1, dt * 12); w.body.scale.x = w.body.scale.z = 2 - w.body.scale.y;
      return;
    }
    if (!a.from) { a.from = r.position.clone(); a.t = 0; if (a.to !== undefined) { const nd = this.board.nodes[a.to]; a.goal = new THREE.Vector3(nd.x, nd.y + 0.16, nd.z); } else a.goal = this.slot(w, n); }
    const dur = { hop: 0.3, catapult: 1.3, slide: 1.4, wave: 1.3, coaster: 2.4 }[a.k] ?? 1.2;
    a.t += (dt / dur) * (w.q.length > 2 ? 1.6 : 1);
    const f = Math.min(1, a.t);
    if (a.k === 'hop') {
      r.position.lerpVectors(a.from, a.goal, f); r.position.y += Math.sin(f * Math.PI) * 0.75;
      w.body.scale.y = 1 + Math.sin(f * Math.PI) * 0.16; w.body.scale.x = w.body.scale.z = 1 / Math.sqrt(w.body.scale.y);
    } else if (a.k === 'catapult') {
      r.position.lerpVectors(a.from, a.goal, f); r.position.y += Math.sin(f * Math.PI) * 9; w.body.rotation.z = f * Math.PI * 6;
    } else if (a.k === 'slide' || a.k === 'wave') {
      const e = f * f * (3 - 2 * f); r.position.lerpVectors(a.from, a.goal, e); r.position.y += a.k === 'wave' ? Math.sin(f * Math.PI) * 1.2 : 0.1; w.body.rotation.z = Math.sin(f * 20) * 0.35;
      if (Math.random() < 0.5) this.burst.fire(r.position.x, r.position.y, r.position.z, { n: 2, colors: ['#fff', a.k === 'wave' ? '#8fdcf2' : '#e6f1ff'], v: 2, up: 3, size: 0.26, life: 0.7 });
    } else if (a.k === 'coaster' && a.way.length > 1) {
      if (!a.line) this.rails(a);
      const e = f < 0.35 ? f * 0.7 : 0.245 + (f - 0.35) * 1.1615, p = a.line.getPoint(Math.min(1, e)), q = a.line.getTangent(Math.min(1, e));
      a.car.position.copy(p); a.car.lookAt(p.clone().add(q)); r.position.copy(p); r.position.y += 0.28; w.body.rotation.z = -q.y * 0.25 * Math.sign(q.x || 1);
      if (Math.random() < 0.3) this.burst.fire(p.x, p.y, p.z, { n: 1, colors: ['#ffe2a0', '#ff7a1a'], v: 1.5, up: 2, size: 0.1, life: 0.5 });
    } else if (a.k === 'warp') { // auflösen und am Ziel wieder zusammensetzen
      const down = f < 0.5, k = down ? 1 - f * 2 : (f - 0.5) * 2;
      r.position.copy(down ? a.from : a.goal); r.position.y += (1 - k) * 0.6; w.gone.value = 1.02 * (1 - k); w.hat.scale.setScalar(Math.max(0.01, k));
      if (!a.pre) { a.pre = true; this.burst.wave(a.from.x, a.from.y + 0.05, a.from.z, 1.8, '#8ff0e4'); }
      if (!down && !a.pop) { a.pop = true; this.burst.wave(a.goal.x, a.goal.y + 0.05, a.goal.z, 1.8, '#8ff0e4'); this.burst.fire(a.goal.x, a.goal.y + 0.3, a.goal.z, { n: 16, colors: ['#8ff0e4', '#fff', '#c084fc'], v: 3 }); }
    } else { // Tunnel: im Boden verschwinden und anderswo auftauchen
      const down = f < 0.5, k = down ? 1 - f * 2 : (f - 0.5) * 2;
      r.position.copy(down ? a.from : a.goal); r.position.y -= (1 - k) * 1.2; r.scale.setScalar(Math.max(0.01, k));
      if (!down && !a.pop) { a.pop = true; this.burst.fire(a.goal.x, a.goal.y + 0.3, a.goal.z, { n: 16, colors: ['#8a5a36', '#6b4226'], v: 3 }); }
    }
    if (f >= 1) { this.derail(a); if (a.k === 'catapult') this.burst.wave(a.goal.x, a.goal.y + 0.05, a.goal.z, 2.4); w.gone.value = 0; w.hat.scale.setScalar(1); r.position.copy(a.goal); r.scale.setScalar(1); w.body.rotation.set(0, 0, 0); w.body.scale.set(1.12, 0.84, 1.12); w.q.shift(); }
  }

  moveCamera(dt) {
    const c = this.cam, cam = this.camera, narrow = Math.max(0.42, Math.min(1.5, this.port || 1));
    if (this.mode === 'attract') {
      if (!calm) this.a += dt * 0.09;
      const d = (24 + 11 / narrow) * this.zoom * (this.fullK || 1) ** 0.5, r = d * 0.8; this.haze(d);
      cam.position.set(Math.sin(this.a) * r, d * 0.55, Math.cos(this.a) * r); cam.lookAt(0, 0.5, 0);
      return;
    }
    let tx, ty, tz, d = 11 + 4.6 / narrow;
    const nd = this.focus !== null && this.focus !== undefined ? this.board.nodes[this.focus] : null;
    const w = this.pawns.get(this.active);
    if (this.over) { // ganze Insel samt Karl ins Bild
      const xs = this.board.nodes.map((n) => n.x), lo = Math.min(...xs) - 2.6, hi = Math.max(...xs) + 3.4;
      tx = (lo + hi) / 2; ty = 0; tz = 0; d = Math.max(40, (hi - lo) / 2 / (0.384 * Math.max(0.42, this.port || 1)) * 0.98);
    } else if (this.chase) { const q = this.chase.position; tx = q.x; ty = Math.min(q.y, 4); tz = q.z; } else if (nd) { tx = nd.x; ty = nd.y + 1; tz = nd.z; } else if (w) { tx = w.root.position.x; ty = Math.min(w.root.position.y, 7) + 1; tz = w.root.position.z; } else { tx = 0; ty = 0; tz = 0; d *= 1.6; }
    if (c.pan) { this.panT -= dt; if (this.panT <= 0) c.pan = null; else { tx = c.pan.x; tz = c.pan.z; } }
    d *= this.fullK || 1;
    if (this.cut !== false) { this.cut = false; Object.assign(c, { x: 0, y: 0, z: 0, d: d * 2 }); }
    const k = Math.min(1, dt * (c.pan ? 14 : 3.4));
    c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.z += (tz - c.z) * k; c.d += (d - c.d) * Math.min(1, dt * 2.6);
    const steep = this.over ? 0.95 : 0.74;
    cam.position.set(c.x, c.y + c.d * steep * 0.9, c.z + c.d * 0.72);
    cam.lookAt(c.x, c.y, c.z);
    this.haze(c.d);
  }
  haze(d) { const f = this.scene.fog; if (f) { f.near = d * 1.1 + 14; f.far = d * 1.6 + 48; } this.sea?.material.uniformsKarl.uFog.value.set(d * 1.25 + 14, d * 2.6 + 80); }

  dispose() { for (const w of this.pawns.values()) w.dispose(); disposeScene(this.scene); }
}
