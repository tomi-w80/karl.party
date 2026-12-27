// Darstellung der Echtzeit-Minispiele und des Siegerpodests.
import * as THREE from '/vendor/three.module.js';
import { worldById } from '/shared/worlds.js';
import { colorHex } from '/shared/rules.js';
import { geo, part, model, bake, vmat, mat, sky, lights, disposeScene, karlFigure, Pawn, Burst, calm } from './stage.js';
import { shade } from './art.js';
import { surroundings, nebula, seaMat, iceMat, floorMat } from './shaders.js';

const HW = 5, HH = 7.6, GW = 20, GH = 30;
const LOOK = {
  talerregen: { floor: '#e9dcc4', edge: '#c9b590' }, kartoffel: { floor: '#ffd98a', edge: '#d99a3d' }, rasenmaehen: { floor: '#3f9e3a', edge: '#8a5a36' },
  sandbank: { floor: '#5fb8d6', edge: '#2f97bd' }, kanonen: { floor: '#a99bbb', edge: '#74668a' }, schubsen: { floor: '#e9f6ff', edge: '#a8d4f2' },
};

export class Arena3D {
  constructor(mode, players, code, me, worldId, cb) {
    this.mode = mode; this.me = me; this.cb = cb; this.players = players;
    const w = worldById(worldId), s = this.scene = new THREE.Scene();
    s.background = sky(...(mode === 'schubsen' ? ['#1f56a8', '#6fb1e8'] : mode === 'sandbank' ? ['#2f97bd', '#8fdcf2'] : w.sky));
    this.camera = new THREE.PerspectiveCamera(36, 1, 2, 330);
    lights(s, { span: 10, warm: mode === 'kanonen', dark: worldId === 'weltraum' && mode !== 'schubsen' });
    this.pawns = players.map((p) => {
      const pw = new Pawn(p, code, { mower: mode === 'rasenmaehen' });
      pw.x = pw.z = pw.vx = pw.vz = 0; pw.alive = true; pw.hop = 0;
      pw.ring.visible = p.id === me; pw.ring.material.color.set('#fff');
      s.add(pw.root); return pw;
    });
    this.burst = new Burst(s);
    this.items = new Map(); this.age = 0; this.shake = 0;
    this.floor(mode, w);
  }

  floor(mode, w) {
    const s = this.scene, L = LOOK[mode];
    if (mode === 'schubsen') {
      this.sea = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), seaMat('water', ['#5cc4e6', '#1c55b0', '#a9e2f7'], '#6fb1e8', { floes: 1 })); this.sea.position.y = -0.9; s.add(this.sea);
      this.ice = model([part(geo.cylHi, '#f4fbff', [0, -0.1, 0], [1, 0.2, 1]), part(geo.cylHi, '#a8d4f2', [0, -0.55, 0], [0.96, 0.75, 0.96])], true, iceMat(this.iceRad = { value: 5 })); s.add(this.ice);
      const bits = []; for (let i = 0; i < 12; i++) { const a = i * 0.55, r = 7 + (i % 3) * 1.6; bits.push(part(geo.hex, '#dff0fb', [Math.cos(a) * r, -0.9, Math.sin(a) * r * 1.2], [0.5 + (i % 4) * 0.2, 0.25, 0.5])); }
      s.add(model(bits, false)); return;
    }
    if (mode === 'rasenmaehen') {
      const c = this.cv = document.createElement('canvas'); c.width = GW * 8; c.height = GH * 8; this.g = c.getContext('2d');
      this.grid = new Int8Array(GW * GH).fill(-1);
      for (let i = 0; i < GW * GH; i++) this.cell(i);
      this.gt = new THREE.CanvasTexture(c); this.gt.colorSpace = THREE.SRGBColorSpace;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH * 2).rotateX(-Math.PI / 2), floorMat({ map: this.gt })); f.receiveShadow = true; f.position.y = 0.01; s.add(f);
      // Hohe Halme, die beim Mähen verschwinden
      this.blades = new THREE.InstancedMesh(bake([part(geo.cone4, '#2f8a34', [-0.1, 0.22, 0], [0.07, 0.5, 0.07]), part(geo.cone4, '#4fb446', [0.08, 0.18, 0.08], [0.07, 0.42, 0.07]), part(geo.cone4, '#3c9c39', [0.05, 0.25, -0.1], [0.06, 0.56, 0.06])]), vmat, GW * GH);
      this.dummy = new THREE.Object3D(); for (let i = 0; i < GW * GH; i++) this.blade(i, 1); this.blades.frustumCulled = false; s.add(this.blades);
    } else {
      const c = document.createElement('canvas'); c.width = 320; c.height = 486; const g = c.getContext('2d');
      g.fillStyle = L.floor; g.fillRect(0, 0, 320, 486);
      if (mode !== 'sandbank') { g.fillStyle = shade(L.floor, -0.07); for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32); } else { g.strokeStyle = '#8fd6ea'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = (i * 97) % 300, y = (i * 61) % 470; g.beginPath(); g.arc(x, y, 9, 3.5, 5.9); g.arc(x + 17, y, 9, 3.5, 5.9); g.stroke(); } }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH * 2).rotateX(-Math.PI / 2), floorMat({ map: t })); f.receiveShadow = true; f.position.y = 0.01; s.add(f);
    }
    if (mode === 'sandbank') return this.shallows(w);
    const edge = [part(geo.box, L.edge, [0, -0.55, 0], [HW * 2 + 0.7, 1.1, HH * 2 + 0.7])];
    for (const sx of [-1, 1]) edge.push(part(geo.box, '#fff', [sx * (HW + 0.18), 0.1, 0], [0.34, 0.3, HH * 2 + 0.7]), part(geo.box, '#fff', [0, 0.1, sx * (HH + 0.18)], [HW * 2 + 0.7, 0.3, 0.34]));
    s.add(model(edge));
    if (w.ground) { const m = surroundings(w); m.position.y = -1.1; s.add(m); } else s.add(nebula());
    if (mode === 'kartoffel') {
      this.potato = model([part(geo.ball, '#c98a45', [0, 0, 0], [0.42, 0.34, 0.34], [0, 0, 0.3]), part(geo.ball, '#8a5a28', [0.15, 0.2, 0.22], 0.05), part(geo.ball, '#8a5a28', [-0.18, 0, 0.3], 0.05), part(geo.cyl, '#1e1147', [0.1, 0.42, 0], [0.035, 0.25, 0.035]), part(geo.ball, '#ff7a1a', [0.1, 0.58, 0], 0.1)]);
      this.hot = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ef3340', transparent: true, opacity: 0.85 })); this.hot.position.y = 0.04;
      s.add(this.potato, this.hot);
    }
  }

  /** Flaches Wasser mit Sandbänken; Bojen zeigen den Rand des Spielfelds. */
  shallows(w) {
    const s = this.scene, bed = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), floorMat({ color: LOOK.sandbank.floor })); bed.receiveShadow = true; s.add(bed);
    this.banks = [];
    this.wave = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), seaMat('water', ['#4fcfd0', '#1a86b8', '#c9f6f2'], w.sky[1], { floes: 6, opacity: 'max( 0.8, foam )' })); this.wave.position.y = 0.06; s.add(this.wave);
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
    if (m.h !== undefined) { this.holder = this.pawns.findIndex((w) => w.id === m.h); this.fuse = m.f; }
    if (m.g) m.g.forEach((v, i) => { if (v !== this.grid[i]) { this.grid[i] = v; this.cell(i); this.blade(i, v < 0 ? 1 : 0); } });
    if (m.gd) for (let k = 0; k < m.gd.length; k += 2) { const i = m.gd[k]; this.grid[i] = m.gd[k + 1]; this.cell(i); this.blade(i, 0); }
    if ((m.g || m.gd?.length) && this.gt) this.gt.needsUpdate = true;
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
    if (e.e === 'pass' && w) this.burst.wave(w.x, 0.08, w.z, 1.6, '#ff7a1a');
    if (e.e === 'out' && w) { w.how = e.how; w.out = 0; }
    this.cb(e, w);
  }
  setBanks(m) {
    const key = JSON.stringify(m.b);
    if (key !== this.bk) {
      this.bk = key; for (const b of this.banks) this.scene.remove(b);
      this.banks = m.b.map(([x, z, r]) => { const b = model([part(geo.cylHi, '#d9ad63', [0, 0, 0], [r, 0.2, r]), part(geo.cylHi, '#f1d391', [0, 0.06, 0], [r * 0.9, 0.2, r * 0.9])], false); b.r = r; b.position.set(x, 0.14, z); b.scale.setScalar(0.01); this.scene.add(b); return b; });
    }
    this.phase = m.w; this.pf = m.f;
  }
  setDrops(list) {
    const seen = new Set();
    for (const [id, kind, x, z, h] of list) {
      seen.add(id); let o = this.items.get(id);
      if (!o) {
        const s = kind === 5 ? 0.62 : 0.4;
        o = { g: kind ? model([part(geo.cyl, '#d98a00', [0, 0, 0], [s, 0.13, s], [Math.PI / 2, 0, 0]), part(geo.cyl, '#ffc21a', [0, 0, 0], [s * 0.84, 0.17, s * 0.84], [Math.PI / 2, 0, 0])]) : model([part(geo.ball, '#2b2440', [0, 0, 0], 0.48), part(geo.cyl, '#8a5a36', [0, 0.55, 0], [0.05, 0.3, 0.05]), part(geo.ball, '#ff7a1a', [0, 0.74, 0], 0.12)]),
          sh: new THREE.Mesh(geo.disc, new THREE.MeshBasicMaterial({ color: kind ? '#1e1147' : '#ef3340', transparent: true, opacity: kind ? 0.22 : 0.5, depthWrite: false })), kind, h };
        o.sh.rotation.x = -Math.PI / 2; o.sh.position.set(x, 0.03, z); o.sh.scale.setScalar(kind ? 0.4 : 1.3); o.g.position.set(x, h + 0.5, z);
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
        o = { g: model([part(geo.ball, '#2b2440', [0, 0, 0], r * 0.5)]), sh, fill, t0: t }; o.g.position.set(x, 20, z);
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
        const car = this.mode === 'rasenmaehen';
        const y = this.wave ? this.standing(w) : calm || car ? 0 : Math.abs(Math.sin(w.hop)) * Math.min(0.28, sp * 0.07);
        r.position.set(w.x, y, w.z);
        if (car && sp > 0.3) { const a = Math.atan2(w.vx, w.vz); let d = a - w.cart.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); w.cart.rotation.y += d * Math.min(1, dt * 12); }
        w.body.rotation.z = w.stun ? Math.sin(t * 28) * 0.35 : car ? 0 : -w.vx * 0.045;
        w.body.scale.y = w.dash ? 0.85 : 1;
      } else if (w.out !== undefined && w.root.visible) {
        w.out += dt;
        if (w.how === 'boom') { r.position.y += dt * 13; w.body.rotation.z += dt * 14; r.scale.setScalar(Math.max(0.01, 1 - w.out * 0.7)); } else if (w.how === 'wave') { r.position.x += dt * 7; r.position.y = Math.sin(w.out * 6) * 0.3; w.body.rotation.z -= dt * 5; r.scale.setScalar(Math.max(0.01, 1 - w.out * 0.6)); } else { r.position.x += w.vx * dt; r.position.z += w.vz * dt; r.position.y -= w.out * dt * 14; if (r.position.y < -1.5 && !w.splash) { w.splash = true; this.burst.fire(r.position.x, -1.4, r.position.z, { n: 22, colors: ['#8fdcf2', '#fff'], v: 3, up: 8, size: 0.24, life: 0.9 }); } }
        if (w.out > 1.4) w.root.visible = false;
      }
      w.tick(t, this.camera);
      if (i === this.holder && this.potato) { this.potato.position.set(w.x, 2.5 + Math.sin(t * 12) * 0.06, w.z); this.hot.position.set(w.x, 0.04, w.z); const s = 1 + (1 - this.fuse) * 0.6 + Math.sin(t * (8 + (1 - this.fuse) * 26)) * 0.14; this.potato.scale.setScalar(s); this.hot.scale.setScalar(0.9 + s * 0.15); }
    });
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
  /** Auf einer Sandbank steht man höher als im Wasser. */
  standing(w) { const on = this.banks.some((b) => Math.hypot(b.position.x - w.x, b.position.z - w.z) < b.r); w.h = (w.h || 0) + ((on ? this.banks[0].position.y + 0.14 : -0.12) - (w.h || 0)) * 0.2; return w.h; }
  pawnPos(pid, up = 2.2) { const w = this.pawns.find((q) => q.id === pid); return w && w.root.position.clone().add(new THREE.Vector3(0, up, 0)); }
  dispose() { for (const w of this.pawns) w.dispose(); disposeScene(this.scene); }
}

/** Siegerehrung */
export class Podium3D {
  constructor(players, final, code, worldId) {
    const w = worldById(worldId), s = this.scene = new THREE.Scene();
    s.background = sky(...w.sky); this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 80);
    lights(s, { span: 9, warm: worldId === 'burg', dark: worldId === 'weltraum' });
    const fl = new THREE.Mesh(new THREE.CircleGeometry(40, 40).rotateX(-Math.PI / 2), floorMat({ color: w.ground || '#3a2580' })); fl.receiveShadow = true; s.add(fl);
    const H = [2, 1.35, 0.85];
    s.add(model([part(geo.box, '#ffc21a', [0, H[0] / 2, 0], [1.9, H[0], 1.7]), part(geo.box, '#d5dcea', [-1.95, H[1] / 2, 0.1], [1.9, H[1], 1.6]), part(geo.box, '#e09a5a', [1.95, H[2] / 2, 0.1], [1.9, H[2], 1.6]), part(geo.box, '#fff', [0, 0.05, 0.1], [6.4, 0.12, 2.4])]));
    this.pawns = final.map((f, i) => {
      const p = players.find((q) => q.id === f.pid) || players[0], pw = new Pawn(p, code), n = final.length - 3;
      const at = i < 3 ? [[0, H[0], 0], [-1.95, H[1], 0.1], [1.95, H[2], 0.1]][i] : [(i - 3 - (n - 1) / 2) * 1.35, 0, 2.4];
      pw.home = new THREE.Vector3(...at); pw.root.position.copy(pw.home); pw.hat.visible = f.place === 1; pw.first = f.place === 1; s.add(pw.root); return pw;
    });
    this.karl = karlFigure(); this.karl.position.set(-4, 0, -0.9); this.karl.rotation.y = 0.5; s.add(this.karl);
    this.burst = new Burst(s, 320); this.next = 0;
  }
  resize(w, free, full) { const k = Math.tan((this.camera.fov * Math.PI) / 360); this.dist = Math.max(4.3 / (k * (w / full)), 3.6 / (k * (free / full))); }
  update(dt, t) {
    this.next -= dt;
    if (this.next <= 0 && !calm) { this.next = 0.45; this.burst.fire((Math.random() - 0.5) * 6, 5.5, (Math.random() - 0.5) * 2, { n: 18, v: 3.5, up: 2.5, g: 3.5, life: 2.8, size: 0.17 }); }
    for (const p of this.pawns) { p.root.position.y = p.home.y + (p.first && !calm ? Math.abs(Math.sin(t * 5)) * 0.5 : 0); p.tick(t, this.camera); }
    this.karl.position.y = Math.abs(Math.sin(t * 4)) * 0.12; this.burst.update(dt);
    const d = this.dist || 12; this.camera.position.set(calm ? 0 : Math.sin(t * 0.3) * 1.2, 2.4 + d * 0.16, d); this.camera.lookAt(0, 1.7, 0);
  }
  pawnPos() { return null; }
  dispose() { for (const w of this.pawns) w.dispose(); disposeScene(this.scene); }
}

