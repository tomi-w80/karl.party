// Darstellung der Echtzeit-Minispiele und des Siegerpodests.
import * as THREE from '/vendor/three.module.js';
import { worldById } from '/shared/worlds.js';
import { colorHex, BEAM, TEAMS } from '/shared/rules.js';
import { geo, part, model, prop, crowd, sky, lights, disposeScene, Pawn, Burst, calm } from './stage.js';
import { shade } from './art.js';
import { surroundings, nebula, seaMat, iceMat, floorMat, darkMat, dress, worldMat, windMat, LAYER } from './shaders.js';
import { ready, load } from './models.js';
import { NEU, tickThings, obstacles } from './arena-neu.js';

const HW = 5, HH = 7.6, GW = 20, GH = 30;
// Boden und Rahmen je Spiel: Farbe, Lage im Materialstapel, Maßstab
const LOOK = {
  talerregen: ['#efe6d6', LAYER.stone, 0.4, 'stein'], kartoffel: ['#ffffff', LAYER.planks, 0.42, 'holz'], kanonen: ['#d9cdd8', LAYER.stone, 0.4, 'stein'], rasenmaehen: ['#ffffff', LAYER.grass, 0.5, 'holz'],
  autoscooter: ['#9aa3b5', LAYER.metal, 0.5, 'jahrmarkt/rahmen_scooter'], lichtaus: ['#c9b8a8', LAYER.planks, 0.42, 'geister/rahmen_saal'],
};

export class Arena3D {
  constructor(mode, players, code, me, worldId, cb, { mode: play = 'f', teams = null } = {}) {
    const N = this.neu = NEU[mode]; this.teams = ['t', 'o'].includes(play) ? teams : null; this.things = new Map(); this.flying = [];
    this.mode = mode; this.me = me; this.cb = cb; this.players = players;
    const w = worldById(worldId), s = this.scene = new THREE.Scene();
    s.background = sky(...w.sky);
    this.camera = new THREE.PerspectiveCamera(36, 1, 2, 330);
    lights(s, w.ground || !['schubsen', 'sandbank'].includes(mode) ? (mode === 'lichtaus' ? { ...w, dusk: 0.62, sun: [w.sun[0], 1.5] } : w) : worldById('nordsee'), 11); this.ready = Promise.all([ready(worldId), N && load('arena'), mode === 'lava' && load('dino')]);
    this.pawns = players.map((p) => {
      const pw = new Pawn(p, code, { mower: ['rasenmaehen', 'maeherrennen'].includes(mode), scooter: mode === 'autoscooter' });
      pw.x = pw.z = pw.vx = pw.vz = 0; pw.alive = true; pw.hop = 0;
      pw.ring.visible = p.id === me; pw.ring.material.color.set('#fff');
      const team = this.teams?.[p.id];
      if (team) { const r = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: TEAMS[team].hex, transparent: true, opacity: 0.92, depthWrite: false })); r.position.y = 0.045; r.renderOrder = 2; pw.root.add(r); }
      s.add(pw.root); return pw;
    });
    this.burst = new Burst(s);
    this.items = new Map(); this.age = 0; this.shake = 0;
    this.floor(mode, w);
  }

  floor(mode, w) {
    const s = this.scene, N = this.neu;
    if (mode === 'schubsen') {
      this.sea = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), seaMat('water', ['#4fa6b4', '#0b3a5c', '#f2f8fb'], '#a9c8dc', { floes: 1 })); this.sea.position.y = -0.9; s.add(this.sea);
      this.ice = new THREE.Mesh(new THREE.LatheGeometry([[0, -1.3], [0.9, -1.3], [0.955, -0.9], [0.965, -0.35], [1, -0.16], [0.996, -0.03], [0.985, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 72), iceMat(this.iceRad = { value: 5 })); this.ice.receiveShadow = true; s.add(this.ice);
      const bits = new THREE.InstancedMesh(dress(new THREE.CylinderGeometry(1, 0.86, 0.5, 7), LAYER.snow, '#ffffff', 0.4), worldMat, 14), d = new THREE.Object3D();
      for (let i = 0; i < 14; i++) { const a = i * 0.55, r = 7.2 + (i % 3) * 1.6; d.position.set(Math.cos(a) * r, -0.92, Math.sin(a) * r * 1.2); d.rotation.set(0.05, i, 0.04); d.scale.set(0.45 + (i % 4) * 0.22, 0.9, 0.4 + (i % 3) * 0.25); d.updateMatrix(); bits.setMatrixAt(i, d.matrix); }
      s.add(bits); return;
    }
    if (mode === 'rasenmaehen') {
      const c = this.cv = document.createElement('canvas'); c.width = GW * 8; c.height = GH * 8; this.g = c.getContext('2d');
      this.grid = new Int8Array(GW * GH).fill(-1);
      for (let i = 0; i < GW * GH; i++) this.cell(i);
      this.gt = new THREE.CanvasTexture(c); this.gt.colorSpace = THREE.SRGBColorSpace;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH * 2).rotateX(-Math.PI / 2), floorMat({ map: this.gt }, LAYER.grass, 0.5, 2.1)); f.receiveShadow = true; f.position.y = 0.01; s.add(f);
      // Hohe Halme, die beim Mähen verschwinden
      this.blades = crowd('garten/gras', Array.from({ length: GW * GH }, () => ({ x: 0, y: 0, z: 0 })), { shadow: false, material: windMat });
      this.dummy = new THREE.Object3D(); for (let i = 0; i < GW * GH; i++) this.blade(i, 1); this.blades.frustumCulled = false; s.add(this.blades);
    } else if (mode === 'sandbank') return this.shallows(w);
    const [color, layer, scale, frame] = N?.look ?? LOOK[mode];
    if (mode !== 'rasenmaehen' && color) { const f = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 0.4, HH * 2 + 0.4).rotateX(-Math.PI / 2), floorMat({ color }, layer, scale)); f.receiveShadow = true; f.position.y = N?.tief ?? 0.01; s.add(f); }
    N?.build?.(this, w);
    s.add(prop(frame.includes('/') ? frame : `allgemein/rahmen_${frame}`));
    if (mode === 'autoscooter') for (const [x, z, c] of [[-3.5, -5, '#ff6fa0'], [3.5, 5, '#6fb4ff']]) { const l = new THREE.PointLight(c, 30, 12); l.position.set(x, 3.4, z); s.add(l); }
    if (w.ground) { const m = surroundings(w); m.position.y = -1.1; s.add(m); } else s.add(nebula());
    if (mode === 'lichtaus') {
      this.lamps = this.pawns.map(() => ({ dir: 0, on: 0, aim: 0 }));
      this.dark = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH * 2).rotateX(-Math.PI / 2), darkMat(8, BEAM.half, BEAM.r)); this.dark.position.y = 0.05; this.dark.renderOrder = 2; s.add(this.dark);
      const eye = new THREE.MeshBasicMaterial({ color: '#dfe8ff', toneMapped: false });
      this.eyes = this.pawns.map((w) => { const g = new THREE.Group(); for (const x of [-0.16, 0.16]) { const e = new THREE.Mesh(geo.ball, eye); e.scale.set(0.09, 0.13, 0.09); e.position.set(x, 0, 0); g.add(e); } g.visible = false; s.add(g); w.gone.value = w.id === this.me ? 0 : 1.02; return g; });
    }
    if (mode === 'kartoffel') {
      this.potato = prop('allgemein/kartoffel');
      this.hot = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ef3340', transparent: true, opacity: 0.85 })); this.hot.position.y = 0.04;
      s.add(this.potato, this.hot);
    }
  }

  /** Flaches Wasser mit Sandbänken; Bojen zeigen den Rand des Spielfelds. */
  shallows(w) {
    const s = this.scene, bed = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), floorMat({ color: '#b9c9b4' }, LAYER.sand, 0.3)); bed.receiveShadow = true; s.add(bed);
    this.banks = [];
    this.wave = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), seaMat('water', ['#58b3a6', '#12617a', '#f2f8f8'], w.sky[1], { floes: 6, opacity: 'max( 0.78, foam )' })); this.wave.position.y = 0.06; s.add(this.wave);
    const b = []; for (let i = 0; i <= 5; i++) for (const k of [-1, 1]) b.push([-HW + i * 2, k * (HH + 0.1)]); for (let i = 1; i < 8; i++) for (const k of [-1, 1]) b.push([k * (HW + 0.1), -HH + i * 1.9]);
    this.buoys = model(b.flatMap(([x, z], i) => [part(geo.ball, i % 2 ? '#ffffff' : '#ef3340', [x, 0.12, z], 0.24), part(geo.cyl, '#1e1147', [x, 0.38, z], [0.03, 0.2, 0.03])])); s.add(this.buoys);
  }

  cell(i) {
    const x = i % GW, y = Math.floor(i / GW), o = this.grid[i], c = o < 0 ? '#3f9e3a' : shade(colorHex(this.players[o].color), 0.32);
    this.g.fillStyle = (Math.floor(x / 2) % 2) ? c : shade(c, 0.12); this.g.fillRect(x * 8, y * 8, 8, 8);
  }
  blade(i, s) {
    const x = i % GW, y = Math.floor(i / GW), d = this.dummy;
    d.position.set(((x + 0.5) / GW) * HW * 2 - HW, 0, ((y + 0.5) / GH) * HH * 2 - HH); d.rotation.y = i * 2.4; d.scale.setScalar(s || 0.0001); d.updateMatrix(); this.blades.setMatrixAt(i, d.matrix);
    this.blades.instanceMatrix.needsUpdate = true;
  }

  // ---------- Serverdaten ----------
  onData(m) {
    this.age = 0; this.ms = m.ms;
    m.p.forEach((d, i) => {
      const w = this.pawns[i]; if (!w) return;
      const first = w.sx === undefined;
      [w.sx, w.sz, w.vx, w.vz] = d;
      const alive = !!(d[4] & 1);
      if (w.alive && !alive && m.full) w.root.visible = false;
      w.alive = alive; w.stun = !!(d[4] & 2); w.dash = !!(d[4] & 4); w.score = d[5]; w.cool = d[6];
      if (first) { w.x = w.sx; w.z = w.sz; }
    });
    if (this.neu) { obstacles(this, m); this.neu.data?.(this, m); for (const e of m.ev || []) this.event(e); return; }
    if (m.h !== undefined) { this.holder = this.pawns.findIndex((w) => w.id === m.h); this.fuse = m.f; }
    if (m.g) m.g.forEach((v, i) => { if (v !== this.grid[i]) { this.grid[i] = v; this.cell(i); this.blade(i, v < 0 ? 1 : 0); } });
    if (m.gd) for (let k = 0; k < m.gd.length; k += 2) { const i = m.gd[k]; this.grid[i] = m.gd[k + 1]; this.cell(i); this.blade(i, 0); }
    if ((m.g || m.gd?.length) && this.gt) this.gt.needsUpdate = true;
    if (m.l) m.l.forEach(([dir, on], i) => { const l = this.lamps[i]; if (l) { l.to = dir; l.lit = on > 0; } });
    if (m.r !== undefined) this.rad = m.r;
    if (m.b) this.setBanks(m);
    if (m.d) this.setDrops(m.d);
    if (m.s) this.setShots(m.s);
    for (const e of m.ev || []) this.event(e);
  }
  event(e) {
    const w = e.p && this.pawns.find((q) => q.id === e.p);
    if (e.e === 'boom') { this.burst.fire(e.x, 0.3, e.z, { n: 26, colors: ['#ff7a1a', '#ffc21a', '#fff', '#5b4a5e'], v: 5 * e.r, up: 7, size: 0.26, life: 0.8 }); this.burst.wave(e.x, 0.08, e.z, e.r * 1.7, '#ffe3a1'); this.shake = 0.25; }
    if (e.e === 'coin' && w) this.burst.fire(w.x, 1, w.z, { n: e.v > 1 ? 12 : 5, colors: ['#ffc21a', '#fff1a8'], v: 2.5, up: 5, size: 0.12, life: 0.6 });
    if (e.e === 'dash' && w) this.burst.fire(w.x, 0.2, w.z, { n: 7, colors: ['#fff'], v: 2, up: 2, size: 0.18, life: 0.45 });
    if (e.e === 'bump' && w) this.burst.fire(w.x, 0.9, w.z, { n: 6, colors: ['#ffc21a', '#fff'], v: 3, up: 3, size: 0.13, life: 0.5 });
    if (e.e === 'ram' && w) { const q = this.pawns.find((o) => o.id === e.q) || w, x = (w.x + q.x) / 2, z = (w.z + q.z) / 2; this.burst.fire(x, 0.7, z, { n: 8 + e.v * 7, colors: ['#ffc21a', '#fff', '#ff7a1a'], v: 4, up: 4, size: 0.15, life: 0.55 }); this.burst.wave(x, 0.08, z, 1 + e.v * 0.4, '#ffe3a1'); if (e.v > 1) this.shake = Math.max(this.shake, 0.12); }
    if (e.e === 'flash' && w) { const l = this.lamps[this.pawns.indexOf(w)]; l.on = 1; }
    if (e.e === 'caught') { const q = this.pawns.find((o) => o.id === e.q); if (q) { this.burst.fire(q.x, 1.6, q.z, { n: 14, colors: ['#ffc21a', '#fff', '#ffe9a8'], v: 3.5, up: 4, size: 0.15, life: 0.6 }); this.burst.wave(q.x, 0.1, q.z, 1.4, '#ffe3a1'); } }
    if (e.e === 'pass' && w) this.burst.wave(w.x, 0.08, w.z, 1.6, '#ff7a1a');
    if (e.e === 'out' && w) { w.how = e.how; w.out = 0; }
    this.neu?.event?.(this, e, w); this.cb(e, w);
  }
  /** Zeile unter der Anzeige: { text, p, c } oder { teams }. */
  status() { return this.neu?.status?.(this) ?? null; }
  setBanks(m) {
    const key = JSON.stringify(m.b);
    if (key !== this.bk) {
      this.bk = key; for (const b of this.banks) { this.scene.remove(b); b.geometry.dispose(); }
      this.banks = m.b.map(([x, z, r]) => { const b = new THREE.Mesh(dress(new THREE.LatheGeometry([[r * 1.12, -0.25], [r, 0.02], [r * 0.9, 0.11], [r * 0.6, 0.16], [0, 0.17]].map(([q, y]) => new THREE.Vector2(q, y)), 48), LAYER.sand, '#fff6e4', 0.4), worldMat); b.receiveShadow = true; b.r = r; b.position.set(x, 0.14, z); b.scale.setScalar(0.01); this.scene.add(b); return b; });
    }
    this.phase = m.w; this.pf = m.f;
  }
  setDrops(list) {
    const seen = new Set();
    for (const [id, kind, x, z, h] of list) {
      seen.add(id); let o = this.items.get(id);
      if (!o) {
        const s = kind === 5 ? 0.62 : 0.4;
        o = { g: prop(kind ? 'allgemein/taler' : 'allgemein/bombe'),
          sh: new THREE.Mesh(geo.disc, new THREE.MeshBasicMaterial({ color: kind ? '#1e1147' : '#ef3340', transparent: true, opacity: kind ? 0.22 : 0.5, depthWrite: false })), kind, h };
        o.sh.rotation.x = -Math.PI / 2; o.g.scale.setScalar(s / 0.4); if (!kind) o.g.scale.setScalar(1); o.sh.position.set(x, 0.03, z); o.sh.scale.setScalar(kind ? 0.4 : 1.3); o.g.position.set(x, h + 0.5, z);
        this.scene.add(o.g, o.sh); this.items.set(id, o);
      }
      o.th = h;
    }
    this.prune(seen);
  }
  setShots(list) {
    const seen = new Set();
    for (const [id, x, z, r, t] of list) {
      seen.add(id); let o = this.items.get(id);
      if (!o) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), new THREE.MeshBasicMaterial({ color: '#ef3340' })), fill = new THREE.Mesh(geo.disc, new THREE.MeshBasicMaterial({ color: '#ef3340', transparent: true, opacity: 0.45, depthWrite: false }));
        const sh = new THREE.Group(); sh.add(ring, fill); sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.035, z); sh.scale.setScalar(r);
        o = { g: prop('allgemein/bombe'), sh, fill, t0: t }; o.g.scale.setScalar(r); o.g.position.set(x, 20, z);
        this.scene.add(o.g, sh); this.items.set(id, o);
      }
      o.t = t;
    }
    this.prune(seen);
  }
  prune(seen) { for (const [id, o] of this.items) if (!seen.has(id)) { this.scene.remove(o.g, o.sh); this.items.delete(id); } }

  resize(w, free, full) {
    // Das ganze Feld muss zwischen Anzeige und Unterkante passen.
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const dw = (HW + 0.75) / (tan * (w / full)), dh = (HH + 1.6) / (tan * (free / full)) * 0.92;
    this.dist = Math.max(dw + 3.1, dh);
  }

  update(dt, t) {
    this.age += dt;
    const lead = Math.min(this.age, 0.15);
    this.pawns.forEach((w, i) => {
      const r = w.root;
      if (w.sx === undefined) return;
      if (w.alive) {
        // Letzte Serverposition fortschreiben und weich annähern: ruckelfrei und trotzdem direkt.
        const gx = w.sx + w.vx * lead, gz = w.sz + w.vz * lead, k = Math.min(1, dt * (w.id === this.me ? 22 : 15));
        w.x += (gx - w.x) * k; w.z += (gz - w.z) * k;
        const sp = Math.hypot(w.vx, w.vz);
        w.hop += dt * sp * 3.2;
        const car = !!w.cart;
        const y = this.neu?.lift?.(this, w, i) ?? (this.wave ? this.standing(w) : calm || car ? 0 : Math.abs(Math.sin(w.hop)) * Math.min(0.28, sp * 0.07));
        r.position.set(w.x, y, w.z);
        if (car && sp > 0.3) { const a = Math.atan2(w.vx, w.vz); let d = a - w.cart.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); w.cart.rotation.y += d * Math.min(1, dt * 12); }
        w.body.rotation.z = w.stun ? Math.sin(t * 28) * 0.35 : car ? 0 : -w.vx * 0.045;
        w.body.scale.y = w.dash ? 0.85 : 1;
      } else if (w.out !== undefined && w.root.visible) {
        w.out += dt;
        if (w.how === 'boom') { r.position.y += dt * 13; w.body.rotation.z += dt * 14; r.scale.setScalar(Math.max(0.01, 1 - w.out * 0.7)); } else if (w.how === 'wave') { r.position.x += dt * 7; r.position.y = Math.sin(w.out * 6) * 0.3; w.body.rotation.z -= dt * 5; r.scale.setScalar(Math.max(0.01, 1 - w.out * 0.6)); } else { r.position.x += w.vx * dt; r.position.z += w.vz * dt; r.position.y -= w.out * dt * 14; if (r.position.y < -1.5 && !w.splash) { w.splash = true; this.burst.fire(r.position.x, -1.4, r.position.z, { n: 22, colors: this.spritz ?? ['#8fdcf2', '#fff'], v: 3, up: 8, size: 0.24, life: 0.9 }); } }
        if (w.out > 1.4) w.root.visible = false;
      }
      w.tick(t, this.camera);
      if (i === this.holder && this.potato) { this.potato.position.set(w.x, 2.75 + Math.sin(t * 12) * 0.06, w.z - 0.55); this.hot.position.set(w.x, 0.04, w.z); const s = 1 + (1 - this.fuse) * 0.6 + Math.sin(t * (8 + (1 - this.fuse) * 26)) * 0.14; this.potato.scale.setScalar(s); this.hot.scale.setScalar(0.9 + s * 0.15); }
    });
    if (this.neu) { this.neu.tick?.(this, dt, t); tickThings(this, dt, t); }
    if (this.dark) this.shine(dt, t);
    if (this.potato) this.potato.visible = this.hot.visible = this.holder >= 0;
    for (const o of this.items.values()) {
      if (o.t0) { const f = 1 - Math.max(0, o.t - this.age) / o.t0; o.g.position.y = 18 * (1 - f) + 0.4; o.fill.scale.setScalar(Math.max(0.05, f)); } else { o.h += (o.th - o.h) * Math.min(1, dt * 16); o.g.position.y = o.h + (o.kind ? 0.55 : 0.45); if (o.kind) o.g.rotation.y += dt * 4; }
    }
    if (this.ice && this.rad) { const f = this.sea.material.uniformsKarl.uFloe.value[0]; f.set(0, 0, this.ice.scale.x); this.iceRad.value = this.ice.scale.x; const k = this.ice.scale.x + (this.rad - this.ice.scale.x) * Math.min(1, dt * 8); this.ice.scale.set(k, 1, k); }
    if (this.wave) {
      const up = this.phase === 'wave' ? 0.5 : 0.06 + (this.pf < 0.35 ? (0.35 - this.pf) * 0.28 : 0), fl = this.wave.material.uniformsKarl.uFloe.value;
      this.wave.position.y += (up - this.wave.position.y) * Math.min(1, dt * 9); this.buoys.position.y = this.wave.position.y - 0.06 + Math.sin(t * 2.4) * 0.03;
      this.banks.forEach((b, i) => { const k = b.scale.x + (1 - b.scale.x) * Math.min(1, dt * 9); b.scale.set(k, 1, k); b.position.y = this.phase === 'wave' ? 0.46 : 0.14; if (fl[i]) fl[i].set(b.position.x, b.position.z, b.r * k * 0.98); });
      for (let i = this.banks.length; i < fl.length; i++) fl[i].z = -99;
    }
    this.burst.update(dt);
    this.shake = Math.max(0, this.shake - dt);
    const q = calm ? 0 : this.shake, d = this.dist || 24;
    this.camera.position.set((Math.random() - 0.5) * q, d * 0.92 + (Math.random() - 0.5) * q, d * 0.39 + 0.4); this.camera.lookAt(0, 0, 0.2);
  }
  /** Licht aus: Zu sehen ist nur, wer dir ganz nah ist oder gerade im Licht steht. Vom Rest blitzen ab und zu die Augen auf. */
  shine(dt, t) {
    const u = this.dark.material.uniforms, mine = this.pawns.find((w) => w.id === this.me), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    this.pawns.forEach((w, i) => { const l = this.lamps[i]; l.dir += turn(l.dir, l.to ?? 0) * Math.min(1, dt * 18); l.on += ((l.lit ? 1 : 0) - l.on) * Math.min(1, dt * (l.lit ? 30 : 10)); u.uLamp.value[i].set(w.x, w.z, l.dir, l.on); });
    if (mine) { const l = this.lamps[this.pawns.indexOf(mine)]; u.uMe.value.set(mine.x, mine.z, l.dir, 1); u.uAim.value += ((mine.cool > 0 || mine.stun ? 0 : 1) - u.uAim.value) * Math.min(1, dt * 8); }
    this.pawns.forEach((w, i) => {
      const lit = w === mine || w.stun || this.lamps[i].on > 0.3 || (mine && Math.hypot(w.x - mine.x, w.z - mine.z) < 2.1)
        || this.pawns.some((o, k) => o !== w && this.lamps[k].on > 0.3 && Math.hypot(w.x - o.x, w.z - o.z) < BEAM.r && Math.abs(turn(this.lamps[k].dir, Math.atan2(w.x - o.x, w.z - o.z))) < BEAM.half + 0.1);
      w.gone.value += ((lit ? 0 : 1.02) - w.gone.value) * Math.min(1, dt * (lit ? 16 : 7)); if (lit && w.gone.value < 0.03) w.gone.value = 0;
      const hid = w.gone.value > 0.95; w.root.visible = !hid; w.root.rotation.y = 0;
      const e = this.eyes[i], f = (t * 0.45 + i * 0.37) % 1; e.visible = hid && f < 0.2; e.position.set(w.x, 1.5, w.z + 0.2); e.scale.y = Math.sin((f / 0.2) * Math.PI);
    });
  }
  /** Auf einer Sandbank steht man höher als im Wasser. */
  standing(w) { const on = this.banks.some((b) => Math.hypot(b.position.x - w.x, b.position.z - w.z) < b.r); w.h = (w.h || 0) + ((on ? this.banks[0].position.y + 0.14 : -0.12) - (w.h || 0)) * 0.2; return w.h; }
  pawnPos(pid, up = 2.2) { const w = this.pawns.find((q) => q.id === pid); return w && w.root.position.clone().add(new THREE.Vector3(0, up, 0)); }
  dispose() { for (const w of this.pawns) w.dispose(); disposeScene(this.scene); }
}

/**
 * Siegerehrung. Einzeln: Treppchen für die ersten drei. Team und gemeinsam: Bühne für alle Gewinner.
 * win: Gewinner · coins: es regnet Taler · gross: Ende der Partie, mit Feuerwerk
 */
export class Podium3D {
  constructor(players, list, code, worldId, { team = false, win = null, coins = false, gross = false } = {}) {
    const w = worldById(worldId), s = this.scene = new THREE.Scene(), W = new Set(win ?? list.filter((f) => f.place === 1).map((f) => f.pid));
    s.background = sky(...w.sky); this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 80); this.gross = gross; this.jubel = W.size > 0;
    lights(s, w, 9); this.ready = ready(worldId);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(40, 40).rotateX(-Math.PI / 2), w.ground ? floorMat({ color: worldId === 'nordsee' || !w.tint ? '#ffffff' : w.tint }, worldId === 'nordsee' ? LAYER.sand : LAYER.grass, 0.5) : floorMat({ color: '#8f82b8' }, LAYER.rock, 0.35)); fl.receiveShadow = true;
    if (w.sea?.kind === 'table') { const t = surroundings(w); t.position.y = 0; s.add(t); } else s.add(fl);
    const H = [2, 1.35, 0.85], up = team ? list.filter((f) => W.has(f.pid)) : [], down = team ? list.filter((f) => !W.has(f.pid)) : [], row = (n, i, gap, max) => (i - (n - 1) / 2) * Math.min(gap, max / Math.max(1, n));
    s.add(team ? model([part(geo.box, '#ffc21a', [0, 0.6, -0.1], [6.2, 1.2, 1.9]), part(geo.box, '#fff', [0, 1.21, -0.1], [6.3, 0.06, 2]), part(geo.box, '#fff', [0, 0.05, 0.1], [6.8, 0.12, 2.8])])
      : model([part(geo.box, '#ffc21a', [0, H[0] / 2, 0], [1.9, H[0], 1.7]), part(geo.box, '#d5dcea', [-1.95, H[1] / 2, 0.1], [1.9, H[1], 1.6]), part(geo.box, '#e09a5a', [1.95, H[2] / 2, 0.1], [1.9, H[2], 1.6]), part(geo.box, '#fff', [0, 0.05, 0.1], [6.4, 0.12, 2.4])]));
    this.pawns = list.map((f, i) => {
      const p = players.find((q) => q.id === f.pid) || players[0], pw = new Pawn(p, code), n = list.length - 3;
      const at = team ? (W.has(f.pid) ? [row(up.length, up.indexOf(f), 1.5, 5.6), 1.24, (up.indexOf(f) % 2) * -0.35] : [row(down.length, down.indexOf(f), 1.35, 6.4), 0, 2.5]) : i < 3 ? [[0, H[0], 0], [-1.95, H[1], 0.1], [1.95, H[2], 0.1]][i] : [(i - 3 - (n - 1) / 2) * 1.35, 0, 2.4];
      pw.home = new THREE.Vector3(...at); pw.root.position.copy(pw.home); pw.hat.visible = pw.first = W.has(f.pid); s.add(pw.root); return pw;
    });
    this.karl = prop('allgemein/karl'); this.karl.position.set(team ? -4.1 : -4, 0, -0.9); this.karl.rotation.y = 0.5; s.add(this.karl);
    if (coins && W.size && !calm) { const on = this.pawns.filter((q) => q.first); this.coins = Array.from({ length: 22 }, (_, i) => { const g = prop('allgemein/taler'), q = on[i % on.length]; g.scale.setScalar(0.62); s.add(g); return { g, x: q.home.x + (Math.random() - 0.5) * 0.9, z: q.home.z + 0.25 + Math.random() * 0.4, base: q.home.y, t: -0.5 - i * 0.09, r: Math.random() * 6 }; }); }
    this.burst = new Burst(s, 320); this.next = 0;
  }
  resize(w, free, full) { const k = Math.tan((this.camera.fov * Math.PI) / 360); this.dist = Math.max(4.3 / (k * (w / full)), 3.6 / (k * (free / full))); }
  update(dt, t) {
    this.next -= dt;
    if (this.next <= 0 && !calm && this.jubel) { this.next = this.gross ? 0.32 : 0.45; const x = (Math.random() - 0.5) * 6, hoch = this.gross && Math.random() < 0.5; this.burst.fire(x, hoch ? 4 + Math.random() * 2 : 5.5, hoch ? -2 : (Math.random() - 0.5) * 2, hoch ? { n: 26, v: 6, up: 5, g: 5, life: 1.3, size: 0.13 } : { n: 18, v: 3.5, up: 2.5, g: 3.5, life: 2.8, size: 0.17 }); }
    for (const p of this.pawns) { p.root.position.y = p.home.y + (p.first && !calm ? Math.abs(Math.sin(t * 5 + p.home.x)) * 0.5 : 0); p.tick(t, this.camera); if (!p.first && !this.jubel) p.body.rotation.z = Math.sin(t * 1.5 + p.phase) * 0.06; }
    for (const c of this.coins || []) { c.t += dt; const f = Math.max(0, c.t), y = c.base + 5.5 - f * f * 6; let h = y; if (y < c.base + 0.2) { const b = f - Math.sqrt(5.3 / 6); h = c.base + 0.2 + Math.max(0, b * 3 - b * b * 6); if (b > 0.05 && !c.hit) { c.hit = 1; this.burst.fire(c.x, c.base + 0.4, c.z, { n: 3, colors: ['#ffc21a', '#fff1a8'], v: 2, up: 3, size: 0.1, life: 0.4 }); } } c.g.visible = c.t > 0 && f < 2.6; c.g.position.set(c.x + (c.hit ? (f - 0.94) * (c.r - 3) * 0.12 : 0), h, c.z); c.g.rotation.set(0, c.r + t * 6, 0); }
    this.karl.position.y = this.jubel ? Math.abs(Math.sin(t * 4)) * 0.12 : 0; this.burst.update(dt);
    const d = this.dist || 12; this.camera.position.set(calm ? 0 : Math.sin(t * 0.3) * 1.2, 2.4 + d * 0.16, d); this.camera.lookAt(0, 1.7, 0);
  }
  pawnPos() { return null; }
  dispose() { for (const w of this.pawns) w.dispose(); disposeScene(this.scene); }
}
