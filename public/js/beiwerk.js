// Zubehör des Spielbretts: 3D-Würfel, Verkaufsstände, Lava, Tageszeiten und die Effekte der Felder.
import * as THREE from '/vendor/three.module.js';
import { FIELDS } from '/shared/rules.js';
import { prop, sky, calm, model, part, geo } from './stage.js';
import { lacquer, lavaMat, bubbleMat, beam, setSky, SUN } from './shaders.js';
import { tileCanvas } from './tiles.js';

const PI = Math.PI, smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const keepMap = (m) => { m.shared = true; return m; };

// ---------- Würfel ----------
const faces = new Map();
function dieFace(n, cursed) {
  const key = `${n}${cursed}`; if (faces.has(key)) return faces.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 192; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 192, 192); gr.addColorStop(0, cursed ? '#8b3fd1' : '#ffffff'); gr.addColorStop(1, cursed ? '#54208f' : '#f0e6d6'); g.fillStyle = gr; g.fillRect(0, 0, 192, 192);
  g.strokeStyle = cursed ? '#c79bf0' : '#e32636'; g.lineWidth = 9; g.beginPath(); g.roundRect(20, 20, 152, 152, 34); g.stroke();
  g.fillStyle = cursed ? '#fff' : '#1e1147'; g.font = `${n > 9 ? 92 : 112}px Chango, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 96, 102);
  if (n === 6 || n === 9) g.fillRect(70, 148, 52, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = keepMap(lacquer({ map: t, roughness: 0.28 })); faces.set(key, m); return m;
}
const dieGeo = (() => { // Würfel mit runden Kanten
  const g = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3(), r = 0.14, h = 0.5 - r;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); q.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z))); v.sub(q); if (v.lengthSq() > 1e-9) { v.normalize(); N.setXYZ(i, v.x, v.y, v.z); q.addScaledVector(v, r); P.setXYZ(i, q.x, q.y, q.z); } }
  g.shared = true; return g;
})();
const FALL = 0.62, B1 = 0.34, B2 = 0.19, LAND = FALL + B1 + B2, GAP = 0.65, SIZE = 1.25;

// ---------- Tageszeiten ----------
const MORNING = { top: '#7fb2e6', hor: '#ffd9c2', sun: '#ffd2a0', p: 0.86, h: 0.95, at: [-14, 9, 8] }, NOON = { at: [-9, 14, 10], p: 1, h: 1 }, EVENING = { top: '#3f4488', hor: '#ff9e63', sun: '#ff9a55', p: 0.82, h: 0.74, at: [-15, 7.5, 7] };
const mixC = (a, b, f) => `#${new THREE.Color(a).lerp(new THREE.Color(b), f).getHexString()}`;

export const Beiwerk = {
  // ---------- Würfeln ----------
  dice({ pid, values, max = 10 }) {
    this.clearDice(true); this.flight = null; const w = this.pawns.get(pid); if (!w) return;
    const n = this.board.nodes[w.node], N = values.length, space = !this.w.ground, z = n.z + 1.75;
    this.dieList = values.map((value, i) => {
      const rest = Array.from({ length: max }, (_, k) => k + 1).filter((k) => k !== value).sort(() => Math.random() - 0.5), f = (k) => dieFace(max < 5 ? 1 + ((value + k) % max) : rest[k % rest.length], max < 5);
      const m = new THREE.Mesh(dieGeo, [f(0), f(1), dieFace(value, max < 5), f(2), f(3), f(4)]); m.castShadow = true; m.scale.setScalar(SIZE);
      const x = n.x + (i - (N - 1) / 2) * 1.65, y = (space ? n.y + 0.1 : Math.max(this.height(x, z), this.w.sea.y, n.y - 0.1)) + SIZE / 2;
      m.visible = false; this.scene.add(m);
      const axis = new THREE.Vector3(Math.random() - 0.5, 0.3, Math.random() - 0.5).normalize();
      return { m, x, y, z, t: calm ? LAND : -i * GAP, axis, spin: 13 + Math.random() * 5, yaw: (Math.random() - 0.5) * 0.35 };
    });
    this.dieAt = { x: n.x, y: n.y + 1, z: n.z + 0.9, wide: N };
    if (space) { const p = prop('weltraum/scholle', { shadow: false }); p.position.set(n.x, n.y + 0.08, z); p.scale.setScalar(N > 1 ? 1.7 : 0.95); this.scene.add(p); this.diePad = p; }
  },
  clearDice(now) {
    if (!this.dieList) return;
    this.dieAt = null; if (this.diePad) { this.scene.remove(this.diePad); this.diePad = null; }
    for (const d of this.dieList) if (now) this.scene.remove(d.m); else (this.dieGone ??= []).push(d);
    this.dieList = null; if (now) { for (const d of this.dieGone ?? []) this.scene.remove(d.m); this.dieGone = []; }
  },
  tickDice(dt) {
    const q = new THREE.Quaternion(), tilt = new THREE.Quaternion();
    for (const d of this.dieList ?? []) {
      const before = d.t; d.t += Math.max(dt, Math.min(this.raw ?? 0, 0.4)); // auch auf langsamen Handys im Takt mit der Zahl
      if (d.t < 0) continue;
      d.m.visible = true; let h, t = d.t;
      if (t < FALL) h = 13 * (1 - (t / FALL) ** 2); else if ((t -= FALL) < B1) h = 6.2 * (t / B1) * (1 - t / B1); else if ((t -= B1) < B2) h = 1.6 * (t / B2) * (1 - t / B2); else h = 0;
      const p = Math.min(1, d.t / LAND), e = smooth(LAND + 0.05, LAND + 0.4, d.t);
      q.setFromAxisAngle(d.axis, d.spin * (1 - p) ** 1.4); tilt.setFromEuler(new THREE.Euler(e * 0.62, d.yaw * (1 - e), 0));
      d.m.quaternion.copy(tilt).multiply(q); d.m.position.set(d.x, d.y + h + e * 0.42, d.z);
      for (const [at, r, n] of [[FALL, 2.1, 12], [FALL + B1, 1.3, 5]]) if (before < at && d.t >= at) { this.burst.wave(d.x, d.y - SIZE / 2 + 0.06, d.z, r, '#fff3d6'); this.burst.fire(d.x, d.y - 0.4, d.z, { n, colors: ['#e9dcc0', '#c9b894', '#ffffff'], v: 4, up: 3, size: 0.13, life: 0.6 }); if (n > 6 && !calm) this.shake = Math.max(this.shake ?? 0, 0.16); }
    }
    for (const d of this.dieGone ?? []) { const s = d.m.scale.x - dt * 5.5; d.m.rotation.y += dt * 8; if (s > 0.02) d.m.scale.setScalar(s); else { this.scene.remove(d.m); d.end = true; } }
    if (this.dieGone?.some((d) => d.end)) this.dieGone = this.dieGone.filter((d) => !d.end);
  },

  // ---------- Verkaufsstände ----------
  /** Sucht die Plätze der Stände, bevor das Gelände entsteht, damit der Boden darunter eben wird. */
  stallPlaces() {
    const { nodes, curves } = this.board, pts = curves.flat().filter((_, i) => i % 6 === 0), out = [];
    for (const n of nodes) if (n.type === 'shop') {
      let best = -99, at;
      for (let r = 2; r < 2.7; r += 0.3) for (let k = 0; k < 28; k++) {
        const a = (k / 28) * PI * 2, x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r;
        const d = Math.min(2.2, ...nodes.filter((o) => o !== n).map((o) => Math.hypot(o.x - x, o.z - z))), way = Math.min(1.9, ...pts.map((p) => Math.hypot(p[0] - x, p[2] - z)));
        const slope = this.w.ground ? Math.max(0, n.y - this.height(x, z) - 0.3) : 0, s = d + way * 1.6 - Math.sin(a) * 0.9 - slope * 3 - r * 0.3;
        if (s > best) { best = s; at = [x, z]; }
      }
      out.push({ n, x: at[0], z: at[1], y: this.w.ground ? this.height(...at) : n.y - 0.05 });
    }
    this.pads = this.w.ground ? out : null; return out;
  },
  stalls(places) {
    const id = `stand_${this.worldId}`, pts = this.board.curves.flat().filter((_, i) => i % 6 === 0); this.stallAt = []; this.stallList = new Map();
    for (const { n, x, z, y } of places) {
      const g = new THREE.Group(), man = prop(`${id}/haendler`);
      if (!this.w.ground) { const s = prop('weltraum/scholle', { shadow: false }); s.scale.setScalar(1.95); g.add(s); }
      const turn = Math.max(-0.95, Math.min(0.95, Math.atan2(n.x - x, n.z - z))), side = [1, -1].map((s) => { const px = x + Math.cos(turn) * s * 1.35, pz = z - Math.sin(turn) * s * 1.35 + 0.3; return { s, px, pz, d: Math.min(...pts.map((p) => Math.hypot(p[0] - px, p[2] - pz))) }; }).sort((a, b) => b.d - a.d)[0], y1 = this.w.ground ? this.height(side.px, side.pz) - y : 0;
      g.add(prop(`${id}/stand`), man); man.position.set(side.s * 1.35, y1, 0.3); g.position.set(x, y, z); g.rotation.y = turn; this.scene.add(g); this.stallAt.push([side.px, side.pz, 0.9]);
      this.stallAt.push([x, z, 1.7]); const s = { g, man, hey: 0, o: n.id, sign: null }; this.stallList.set(n.id, s);
      this.anim.push((dt, t) => { s.hey = Math.max(0, s.hey - dt); const k = s.hey > 0 ? 1 : 0.18; man.rotation.y = Math.sin(t * (s.hey > 0 ? 7 : 1.1) + s.o) * 0.3 * k; man.position.y = y1 + Math.abs(Math.sin(t * (s.hey > 0 ? 8 : 1.6) + s.o)) * 0.14 * k; if (s.sign) s.sign.rotation.z = Math.sin(t * 2.4) * 0.12; });
    }
  },
  /** Der Händler freut sich über Kundschaft. */
  visit(node) { const s = this.stallList.get(node); if (!s) return; s.hey = 2.6; const p = s.g.position; this.burst.fire(p.x, p.y + 2, p.z + 0.6, { n: 14, colors: ['#ffc21a', '#fff1a8', this.w.ui.main], v: 3, up: 4 }); },
  /** Ein Schild am Stand zeigt, wo es gerade Rabatt gibt. */
  sale(stands) {
    for (const { node, offers } of stands) {
      const s = this.stallList.get(node), on = offers.some((o) => o.off && !o.sold); if (!s || !!s.sign === on) continue;
      if (!on) { s.g.remove(s.sign); s.sign.material.map.dispose(); s.sign.material.dispose(); s.sign.geometry.dispose(); s.sign = null; continue; }
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.fillStyle = '#e32636'; g.beginPath(); for (let i = 0; i < 28; i++) { const r = i % 2 ? 52 : 63; g.lineTo(Math.cos((i / 14) * PI) * r, Math.sin((i / 14) * PI) * r); } g.fill(); g.fillStyle = '#fff'; g.font = '64px Chango, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('%', 0, 5);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; s.sign = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5 })); s.sign.position.set(0.85, 1.95, 0.95); s.g.add(s.sign);
    }
  },

  // ---------- Vulkan ----------
  setHot(ids) {
    const key = ids.join(); if (key === (this.hotKey ?? '')) return; this.hotKey = key;
    if (this.hotM) { const old = this.hotM; this.hotM = null; old.out = true; }
    if (!ids.length) return;
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.02, 1.18, 0.14, 26), this.hotMat ??= keepMap(lavaMat(0.28)), ids.length), at = ids.map((id) => this.board.nodes[id]); m.at = at; m.k = calm ? 1 : -1.6; m.frustumCulled = false; this.scene.add(m); this.hotM = m;
    const d = new THREE.Object3D(), f = (dt, t) => {
      if (m.out) m.k = Math.min(1, m.k) - dt * 0.8; else m.k = Math.min(1, m.k + dt * 0.7);
      if (m.out && m.k <= 0) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); this.anim.splice(this.anim.indexOf(f), 1); return; }
      at.forEach((n, i) => { const k = smooth(0, 1, m.k * 1.6 - (i % 7) * 0.09); d.position.set(n.x, n.y + 0.17 + (1 - k) * -0.2, n.z); d.scale.set(Math.max(0.001, k), 1, Math.max(0.001, k)); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.instanceMatrix.needsUpdate = true;
      if (m.k > 0.6 && Math.random() < dt * 9) { const n = at[(Math.random() * at.length) | 0]; this.burst.fire(n.x + (Math.random() - 0.5), n.y + 0.25, n.z + (Math.random() - 0.5), { n: 2, colors: ['#ffb02e', '#ff5a1a', '#4a3a3a'], v: 0.8, up: 3.2, size: 0.12, g: 4, life: 1 }); }
    };
    this.anim.push(f); f(0, 0);
  },
  /** Ausbruch: Beben, Lavabrocken aus dem Krater, Einschläge auf den Feldern. */
  erupt() {
    this.shake = calm ? 0 : 2.6; this.volcano?.(); const at = this.hotM?.at ?? [], C = this.crater ?? [0, 8, -24]; let t = 0, k = 0;
    const list = at.slice(0, 9).map((n, i) => { const m = prop('arena/meteor'); m.visible = false; m.scale.setScalar(0.9); this.scene.add(m); return { m, n, t: -0.5 - i * 0.17 }; });
    const f = (dt) => {
      t += dt; if (t < 2.4 && (k += dt) > 0.07) { k = 0; this.burst.fire(C[0], C[1], C[2], { n: 5, colors: ['#ff5a1a', '#ffc02e', '#3a2a2a'], v: 7, up: 15, size: 0.6, g: 15, life: 2 }); }
      for (const q of list) { q.t += dt; const e = q.t / 1.5; if (e < 0 || q.done) continue; q.m.visible = true; q.m.position.set(C[0] + (q.n.x - C[0]) * e, C[1] + (q.n.y - C[1]) * e + Math.sin(e * PI) * 9, C[2] + (q.n.z - C[2]) * e); q.m.rotation.set(t * 5, t * 3, 0); if (e >= 1) { q.done = true; this.scene.remove(q.m); this.burst.wave(q.n.x, q.n.y + 0.2, q.n.z, 2.2, '#ffb02e'); this.burst.fire(q.n.x, q.n.y + 0.3, q.n.z, { n: 9, colors: ['#ff5a1a', '#ffc02e', '#5a4038'], v: 4, up: 5 }); } }
      if (t > 4) { for (const q of list) this.scene.remove(q.m); this.anim.splice(this.anim.indexOf(f), 1); }
    };
    this.anim.push(f);
  },
  quake() { this.shake = calm ? 0 : 2; for (const n of this.board.nodes) if (Math.random() < 0.4) this.burst.fire(n.x, n.y, n.z, { n: 3, colors: ['#c9b894', '#8a7458'], v: 2, up: 3, life: 0.8 }); },
  /** Der Flugsaurier trägt die Figur davon. */
  carry(w, a, f, dt) {
    const r = w.root;
    if (!a.bird) { const g = new THREE.Group(), body = prop('dino/ptero'), wings = [1, -1].map((s) => { const m = prop('dino/ptero_fluegel'); m.scale.x = s; g.add(m); return m; }); g.add(body); g.scale.setScalar(1.35); this.scene.add(g); a.bird = { g, wings, t: 0 }; this.burst.wave(a.from.x, a.from.y + 0.05, a.from.z, 1.6, '#ffd08a'); }
    const b = a.bird; b.t += dt; const flap = Math.sin(b.t * 13) * 0.55; b.wings[0].rotation.z = flap; b.wings[1].rotation.z = -flap;
    const e = smooth(0.2, 0.86, f), dir = Math.atan2(a.goal.x - a.from.x, a.goal.z - a.from.z);
    r.position.lerpVectors(a.from, a.goal, e); r.position.y += Math.sin(e * PI) * 4.6;
    b.g.position.copy(r.position); b.g.position.y += 2.35 + smooth(0.2, 0, f) * 6 + smooth(0.88, 1, f) * 5; const off = smooth(0.2, 0, f) * -7 + smooth(0.88, 1, f) * 5; b.g.position.x += Math.sin(dir) * off; b.g.position.z += Math.cos(dir) * off;
    b.g.rotation.set(0, dir, 0); w.body.rotation.z = f > 0.2 && f < 0.88 ? Math.sin(b.t * 7) * 0.22 : 0;
  },

  /** Der Toaster verschluckt die Figur, röstet kurz und schießt sie auf einer Toastscheibe zum Ziel. */
  toast(w, a, f, dt) {
    const r = w.root, T = this.board.toaster, burnt = a.k === 'toastschwarz', IN = 0.2, UP = 0.5; if (!T) { r.position.lerpVectors(a.from, a.goal, f); r.position.y += Math.sin(f * PI) * 6; return; }
    if (f < IN) { const e = f / IN; r.position.lerpVectors(a.from, T.slot, e); r.position.y += Math.sin(e * PI) * 2.6; w.body.rotation.z = e * PI * 2; return; }
    if (f < UP) {
      const e = (f - IN) / (UP - IN), k = smooth(0, 0.3, e); if (!a.drin) { a.drin = true; this.burst.wave(T.slot.x, T.slot.y + 0.1, T.slot.z, 1.6, '#ffb765'); }
      w.body.rotation.z = 0; r.position.copy(T.slot).y -= k * 1.75; r.scale.setScalar(Math.max(0.01, 1 - k)); T.druck(k, e); a.rauch = (a.rauch ?? 0) + dt;
      if (e > 0.35 && a.rauch > 0.07) { a.rauch = 0; this.burst.fire(T.slot.x + (Math.random() - 0.5) * 1.8, T.slot.y + 0.2, T.slot.z, { n: 1, colors: burnt ? ['#3a3236', '#57494c'] : ['#fff6e6', '#ffe2b8'], v: 0.5, up: 3, g: -1, size: burnt ? 0.42 : 0.26, life: 1.1 }); }
      return;
    }
    if (!a.brot) { a.brot = prop(`kueche/toast${burnt ? '_schwarz' : ''}`); this.scene.add(a.brot); T.ruhe(); a.hops = 0; this.burst.wave(T.slot.x, T.slot.y + 0.3, T.slot.z, 3, burnt ? '#8a7a7a' : '#ffd24a'); this.burst.fire(T.slot.x, T.slot.y + 0.3, T.slot.z, { n: 20, colors: burnt ? ['#2c201c', '#5a4438', '#ff7a1a'] : ['#ffd796', '#c07a38', '#fff1a8'], v: 4, up: 8 }); }
    a.hops += dt; T.huepf(a.hops); const e = (f - UP) / (1 - UP); r.scale.setScalar(1); r.position.lerpVectors(T.slot, a.goal, e); r.position.y += Math.sin(e * PI) * (5.5 + T.slot.distanceTo(a.goal) * 0.12); w.body.rotation.z = Math.sin(e * PI * 3) * 0.3;
    // Die Figur reitet auf der Scheibe, erst kurz vor der Landung rutscht sie weg.
    const lay = smooth(0, 0.22, e), off = smooth(0.86, 1, e); a.brot.position.copy(r.position); a.brot.position.y += 0.02 - off * 0.3; a.brot.rotation.set(-lay * PI / 2, 0, Math.sin(e * 9) * 0.2); a.brot.scale.setScalar(Math.max(0.01, 1.35 * (1 - off)));
    if (!a.los && e > 0.97) { a.los = true; this.burst.fire(a.goal.x, a.goal.y + 0.2, a.goal.z, { n: 14, colors: burnt ? ['#2c201c', '#5a4438'] : ['#ffd796', '#c07a38'], v: 3, up: 3.5, size: 0.14 }); this.burst.wave(a.goal.x, a.goal.y + 0.05, a.goal.z, 2, burnt ? '#8a7a7a' : '#ffd24a'); }
  },

  // ---------- Feld-Effekte ----------
  coins(from, to, n, late = 0) { for (let i = 0; i < n; i++) { const m = prop('allgemein/taler'); m.scale.setScalar(0.8); m.visible = false; this.scene.add(m); (this.fly ??= []).push({ m, a: from.clone(), b: to.clone(), t: -late - i * 0.09, up: 1.6 + Math.random() * 0.8, side: (Math.random() - 0.5) * 1.6 }); } },
  /** Das Zeichen des Feldes steigt auf, dazu ein eigener Effekt je Feldtyp. */
  landed(pid, type) {
    const w = this.pawns.get(pid); if (!w) return; const n = this.board.nodes[w.node], c = FIELDS[type]?.hex ?? '#fff', P = new THREE.Vector3(n.x, n.y + 0.2, n.z), hi = P.clone().add(new THREE.Vector3(0, 1.6, 0)), b = this.burst;
    b.wave(n.x, n.y + 0.2, n.z, 2.1, c);
    const map = new THREE.CanvasTexture(tileCanvas(type)); map.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, toneMapped: false })); this.scene.add(s); (this.signs ??= []).push({ s, t: 0, P });
    if (type === 'plus') this.coins(P, hi, 3);
    if (type === 'minus') this.coins(hi, P, 3);
    if (type === 'event') b.fire(P.x, P.y, P.z, { n: 22, colors: [c, '#d8ffe6', '#ffffff'], v: 3, up: 7 });
    if (type === 'item') b.fire(P.x, P.y + 0.4, P.z, { n: 20, colors: ['#ff7a1a', '#ffd9a8', '#e32636', '#2b6bf3'], v: 4, up: 6, size: 0.2 });
    if (type === 'glueck') for (let i = 0; i < 3; i++) this.later(i * 0.18, () => b.fire(P.x, P.y, P.z, { n: 14, colors: ['#8fe04a', '#ffc21a', '#ffffff'], v: 2.4, up: 9, size: 0.15 }));
    if (type === 'pech') { const g = model([[-0.35, 0, 0.42], [0.3, 0.05, 0.45], [0, 0.2, 0.5], [0.62, -0.05, 0.28], [-0.65, -0.05, 0.26]].map(([x, y, r]) => part(geo.ball ?? geo.box, '#4a4560', [x, y, 0], r)), false), l = new THREE.PointLight('#ffe27a', 0, 7); g.position.copy(P).y += 3.1; l.position.copy(P).y += 2.4; this.scene.add(g, l); let t = 0; const f = (dt) => { t += dt; g.scale.setScalar(Math.max(0.01, smooth(0, 0.3, t) - smooth(1.7, 2, t))); g.position.x = P.x + Math.sin(t * 3) * 0.15; l.intensity = !calm && ((t > 0.6 && t < 0.72) || (t > 0.95 && t < 1.05)) ? 90 : 0; if (Math.random() < 0.5 && t < 1.7) b.fire(P.x + (Math.random() - 0.5) * 1.3, P.y + 2.7, P.z, { n: 1, colors: ['#8fb4e8'], v: 0.1, up: -1, size: 0.09, life: 0.5 }); if (t > 2) { this.scene.remove(g, l); g.geometry.dispose(); l.dispose(); this.anim.splice(this.anim.indexOf(f), 1); } }; this.anim.push(f); }
    if (type === 'warp') { let t = 0; const f = (dt) => { t += dt; const a = t * 11; b.fire(P.x + Math.cos(a) * (1.2 - t * 0.8), P.y + t * 2, P.z + Math.sin(a) * (1.2 - t * 0.8), { n: 2, colors: [c, '#ffffff'], v: 0.2, up: 0.6, g: 1, size: 0.13, life: 0.8 }); if (t > 1.2) this.anim.splice(this.anim.indexOf(f), 1); }; this.anim.push(f); }
    if (type === 'duell') for (const [x, k] of [[-1, '#e32636'], [1, '#2b6bf3']]) b.fire(P.x + x * 0.8, P.y + 1, P.z, { n: 14, colors: [k, '#ffffff'], v: 3.5, up: 5, size: 0.17 });
    if (type === 'karl' || type === 'start') b.fire(P.x, P.y, P.z, { n: 18, colors: ['#ffc21a', '#9333ea', '#ffffff'], v: 3, up: 7 });
  },
  later(s, f) { (this.todo ??= []).push({ t: s, f }); },
  shield(pid) { const w = this.pawns.get(pid); if (!w) return; const m = new THREE.Mesh(new THREE.SphereGeometry(1.35, 32, 20), bubbleMat()); w.root.add(m); m.position.y = 1; let t = 0; const f = (dt) => { t += dt; m.scale.setScalar(smooth(0, 0.25, t) * (1 + Math.sin(t * 14) * 0.03)); m.material.uniforms.uA.value = 1.3 * smooth(1.5, 1, t); if (t > 1.5) { w.root.remove(m); m.geometry.dispose(); m.material.dispose(); this.anim.splice(this.anim.indexOf(f), 1); } }; this.anim.push(f); },
  crowned(pid) {
    const w = this.pawns.get(pid); if (!w) return; const p = w.root.position, l = beam(); l.position.copy(p); this.scene.add(l); let t = 0, k = 0;
    const f = (dt) => { t += dt; l.scale.set(1, smooth(0, 0.4, t), 1).multiplyScalar(1 - smooth(3, 3.6, t) * 0.99); if ((k += dt) > 0.22 && t < 3) { k = 0; this.burst.fire(p.x, p.y + 1.6, p.z, { n: 12, colors: ['#ffc21a', '#fff1a8', '#e32636', '#ffffff'], v: 5, up: 8 }); this.burst.wave(p.x, p.y + 0.2, p.z, 3, '#ffd24a'); } if (t > 3.6) { this.scene.remove(l); l.geometry.dispose(); l.material.dispose(); this.anim.splice(this.anim.indexOf(f), 1); } };
    this.anim.push(f);
  },
  tickFx(dt, t) {
    this.tickDice(dt); this.tickDay(dt);
    if (this.todo?.length) { const go = this.todo.filter((q) => (q.t -= dt) <= 0); this.todo = this.todo.filter((q) => q.t > 0); for (const q of go) q.f(); }
    for (const q of this.fly ?? []) { q.t += dt; const f = q.t / 0.65; q.m.visible = f > 0; if (f <= 0) continue; q.m.position.lerpVectors(q.a, q.b, Math.min(1, f)); q.m.position.y += Math.sin(Math.min(1, f) * PI) * q.up; q.m.position.x += Math.sin(Math.min(1, f) * PI) * q.side; q.m.rotation.y = t * 9; if (f >= 1) { this.scene.remove(q.m); q.end = true; this.burst.fire(q.b.x, q.b.y, q.b.z, { n: 3, colors: ['#ffc21a', '#fff1a8'], v: 2, up: 3, size: 0.09, life: 0.5 }); } }
    if (this.fly?.some((q) => q.end)) this.fly = this.fly.filter((q) => !q.end);
    for (const q of this.signs ?? []) { q.t += dt; const e = smooth(0, 0.35, q.t); q.s.position.set(q.P.x, q.P.y + e * 3 + q.t * 0.25, q.P.z); q.s.quaternion.copy(this.camera.quaternion); if (!calm) q.s.rotateY((1 - e) * 6); q.s.scale.setScalar(0.4 + e * 0.75); q.s.material.opacity = 1 - smooth(0.95, 1.3, q.t); if (q.t > 1.3) { this.scene.remove(q.s); q.s.geometry.dispose(); q.s.material.map.dispose(); q.s.material.dispose(); q.end = true; } }
    if (this.signs?.some((q) => q.end)) this.signs = this.signs.filter((q) => !q.end);
  },

  // ---------- Kamera und Zeit ----------
  /** Besondere Blickpunkte: Würfel, Flug zur Krone. Liefert [x, y, z, Abstand] oder null. */
  sight() {
    if (this.dieAt) { const near = this.dieList?.some((d) => d.t > 0.1); return [this.dieAt.x, this.dieAt.y + 0.1, this.dieAt.z, near ? 0.62 + (this.dieAt.wide - 1) * 0.12 : 0.85]; }
    if (this.flight && this.crownAt !== null) {
      const N = this.board.nodes, L = N.filter((n) => n.branch < 0).length, c = N[this.crownAt], f = this.flight.t; if (f >= 1) return [c.x, c.y + 1, c.z, 1];
      const e = smooth(0, 1, f), i = ((this.crownAt + L - Math.round(12 * (1 - e))) % L), at = c.branch < 0 ? N[i] : c; return [at.x, at.y + 1, at.z, 1.12];
    }
    return null;
  },
  daytime(f) { if (this.dayTo === f || !this.w.ground) return; if (this.dayTo === undefined) this.day = f; this.dayTo = f; this.dayDirty = true; },
  /** Die Partie beginnt am Morgen und endet am Abend. */
  tickDay(dt) {
    if (this.flight) this.flight.t += dt / 2.6;
    if (!this.dayDirty) return;
    this.day += Math.sign(this.dayTo - this.day) * Math.min(Math.abs(this.dayTo - this.day), dt * 0.12); if (this.day === this.dayTo) this.dayDirty = false;
    const w = this.w, dark = w.dusk ? 0.35 : 1, f = this.day, am = smooth(0.38, 0, f) * 0.75 * dark, pm = smooth(0.55, 1, f) * dark, L = pm > 0 ? EVENING : MORNING, k = Math.max(am, pm);
    const top = mixC(w.sky[0], L.top, k * 0.75), hor = mixC(w.sky[1], L.hor, k * 0.8), col = mixC(w.sun[0], L.sun, k);
    const old = this.scene.background; this.scene.background = sky(top, hor); old?.dispose?.(); this.scene.fog?.color.set(hor);
    this.sun.color.set(col); this.sun.intensity = w.sun[1] * (1 + (L.p - 1) * k); this.sun.hemi.intensity = (this.hemi0 ??= this.sun.hemi.intensity) * (1 + (L.h - 1) * k);
    SUN.set(...NOON.at.map((v, i) => v + (L.at[i] - v) * k * 0.8)).normalize(); this.sun.position.copy(SUN).multiplyScalar(30); setSky(top, hor, col); this.sea?.material.uniformsKarl.uHaze.value.set(hor);
  },
  /** Bricht alle laufenden Animationen ab. */
  skip() {
    this.clearDice(true); this.haunt?.(); this.shake = 0; this.flight = null;
    for (const q of this.fly ?? []) this.scene.remove(q.m); this.fly = [];
    for (const w of this.pawns.values()) if (w.q.length) { for (const a of w.q) this.derail(a); w.q = []; w.gone.value = 0; w.hat.scale.setScalar(1); w.root.scale.setScalar(1); w.body.rotation.set(0, 0, 0); w.body.scale.set(1, 1, 1); w.root.position.copy(this.slot(w)); }
  },
};
