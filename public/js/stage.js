// Gemeinsame 3D-Bühne: ein Renderer, wechselnde Szenen. Dazu Bausteine für Low-Poly-Modelle.
import * as THREE from '/vendor/three.module.js';
import { avatar, onAvatar, shade } from './art.js';
import { vmat, goldMat, lambert, dissolve, outline, outlineMesh, tickShaders } from './shaders.js';
import { colorHex } from '/shared/rules.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Stage {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.inset = { top: 0, bottom: 0, left: 0 };
    this.last = performance.now(); this.t = 0;
    this.slow = 0; this.tick = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(raw, 0.05);
      this.last = now;
      if (!this.view || this.paused) return;
      this.t += dt;
      tickShaders(calm ? this.t * 0.25 : this.t);
      // Auf schwachen Handys die Auflösung senken, bis es flüssig läuft.
      if (raw > 0.03 && raw < 0.5) { if (++this.slow > 60 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.35); this.slow = 0; this.resize(); } else if (this.slow > 60) this.r.shadowMap.autoUpdate = false; } else this.slow = Math.max(0, this.slow - 0.5);
      this.view.update(dt, this.t);
      // Reicht das nicht, werden die Schatten nur noch jedes dritte Bild neu berechnet.
      if (!this.r.shadowMap.autoUpdate) this.r.shadowMap.needsUpdate = this.tick++ % 3 === 0;
      this.r.render(this.view.scene, this.view.camera);
    };
    loop();
  }
  resize() {
    this.w = innerWidth; this.h = innerHeight;
    this.r.setPixelRatio(this.ratio);
    this.r.setSize(this.w, this.h, false);
    this.fit();
  }
  /** Platz, den die Bedienung verdeckt. Die Kamera zentriert auf den freien Rest. */
  setInset(top, bottom, left = 0) {
    const i = this.inset;
    if (i.top === top && i.bottom === bottom && i.left === left) return;
    this.inset = { top, bottom, left }; this.fit();
  }
  fit() {
    const c = this.view?.camera;
    if (!c) return;
    const free = Math.max(120, this.h - this.inset.top - this.inset.bottom);
    c.aspect = this.w / this.h;
    c.setViewOffset(this.w, this.h, -this.inset.left / 2, (this.inset.bottom - this.inset.top) / 2, this.w, this.h);
    this.view.resize?.(this.w - this.inset.left, free, this.h);
    c.updateProjectionMatrix();
  }
  show(view) {
    if (this.view === view) return;
    this.view?.dispose?.();
    this.view = view;
    if (view) { view.stage = this; this.fit(); }
  }
  /** Weltpunkt → Bildschirmkoordinaten */
  project(v) {
    const p = v.clone().project(this.view.camera);
    return { x: (p.x * 0.5 + 0.5) * this.w, y: (-p.y * 0.5 + 0.5) * this.h, ok: p.z < 1 };
  }
}

// ---------- Baukasten ----------
export const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.IcosahedronGeometry(1, 2),
  ballLo: new THREE.IcosahedronGeometry(1, 1),
  rock: new THREE.IcosahedronGeometry(1, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cylHi: new THREE.CylinderGeometry(1, 1, 1, 56),
  hex: new THREE.CylinderGeometry(1, 1, 1, 6),
  cone: new THREE.ConeGeometry(1, 1, 14),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cone7: new THREE.ConeGeometry(1, 1, 7),
  torus: new THREE.TorusGeometry(1, 0.12, 8, 28),
  disc: new THREE.CircleGeometry(1, 32),
};
const col = new THREE.Color();
/** Teil eines Modells: Grundform, Farbe, Position, Größe, Drehung. */
export const part = (g, color, p = [0, 0, 0], s = 1, r = [0, 0, 0]) => ({ g, color, p, s: Array.isArray(s) ? s : [s, s, s], r });

/** Verschmilzt Teile zu einer Geometrie mit Eckpunktfarben (ein Zeichenaufruf pro Modell). */
export function bake(parts) {
  const pos = [], nor = [], clr = [], low = Math.min(...parts.map((t) => t.p[1] - t.s[1])), m = new THREE.Matrix4(), q = new THREE.Quaternion(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const t of parts) {
    // Kleine Kugeln brauchen keine 320 Dreiecke.
    const src = t.g === geo.ball && Math.max(...t.s) < 0.32 ? geo.ballLo : t.g, g = src.index ? src.toNonIndexed() : src;
    m.compose(new THREE.Vector3(...t.p), q.setFromEuler(new THREE.Euler(...t.r)), new THREE.Vector3(...t.s));
    nm.getNormalMatrix(m);
    const P = g.attributes.position, N = g.attributes.normal;
    col.set(t.color);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      // Eingebackene Umgebungsverdeckung: am Fuß und an Unterseiten dunkler
      const ao = (0.7 + 0.3 * Math.min(1, Math.max(0, (pos.at(-2) - low) / 0.7))) * (nor.at(-2) < -0.3 ? 0.86 : 1);
      clr.push(col.r * ao, col.g * ao, col.b * ao);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
  return out;
}
export { vmat };
export const mat = (c, o = {}) => lambert({ color: c, ...o });
export function model(parts, shadow = true, material = vmat) {
  const m = new THREE.Mesh(bake(parts), material);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}
export function scatter(parts, places, shadow = true, material = vmat) {
  const m = new THREE.InstancedMesh(bake(parts), material, places.length), d = new THREE.Object3D();
  places.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.r || 0, 0); d.scale.setScalar(p.s || 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere();
  return m;
}

export function sky(top, bottom) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(0.75, bottom); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function lights(scene, { dark = false, warm = false, span = 16 } = {}) {
  scene.add(new THREE.HemisphereLight(dark ? '#b9a8ff' : '#ffffff', dark ? '#4b3a9a' : warm ? '#a07fc0' : '#9fb48a', dark ? 2.1 : 1.9));
  const sun = new THREE.DirectionalLight(warm ? '#ffd9ae' : '#fff6e4', dark ? 1.9 : 2.3);
  sun.position.set(-9, 20, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 60 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  return sun;
}

export function disposeScene(scene) {
  const keep = new Set([...Object.values(geo)]);
  scene.traverse((o) => {
    if (o.geometry && !keep.has(o.geometry) && !o.geometry.shared) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    for (const m of [o.material].flat()) if (m && !m.shared) { m.map?.dispose(); m.uniformsKarl?.uMap.value.dispose(); m.dispose(); }
  });
  scene.background?.dispose?.();
}

// ---------- Krone ----------
export function crownParts(s = 1, y = 0) {
  const out = [part(geo.cyl, '#ef3340', [0, y + 0.08 * s, 0], [0.42 * s, 0.16 * s, 0.42 * s]), part(geo.cyl, '#ffc21a', [0, y + 0.26 * s, 0], [0.4 * s, 0.26 * s, 0.4 * s])];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 0.33 * s, z = Math.sin(a) * 0.33 * s;
    out.push(part(geo.cone4, '#ffc21a', [x, y + 0.5 * s, z], [0.17 * s, 0.34 * s, 0.17 * s], [0, -a, 0]), part(geo.ball, i % 2 ? '#2b6bf3' : '#ef3340', [x, y + 0.7 * s, z], 0.07 * s));
  }
  return out;
}

export function karlFigure() {
  const m = model([
    part(geo.cone, '#9333ea', [0, 0.65, 0], [0.62, 1.4, 0.62]), part(geo.cyl, '#ffffff', [0, 0.08, 0], [0.64, 0.16, 0.64]),
    part(geo.ball, '#ffd2a6', [0, 1.45, 0], 0.42), part(geo.ball, '#c9542b', [0, 1.27, 0.13], [0.38, 0.36, 0.36]),
    part(geo.ball, '#ffd2a6', [0, 1.5, 0.12], [0.35, 0.26, 0.33]), part(geo.ball, '#f3a77b', [0, 1.45, 0.47], 0.09),
    part(geo.ball, '#1e1147', [-0.14, 1.56, 0.4], 0.055), part(geo.ball, '#1e1147', [0.14, 1.56, 0.4], 0.055),
    part(geo.ball, '#9333ea', [-0.55, 1, 0.1], [0.16, 0.34, 0.16], [0, 0, -0.9]), part(geo.ball, '#9333ea', [0.55, 1, 0.1], [0.16, 0.34, 0.16], [0, 0, 0.9]),
    ...crownParts(0.95, 1.72),
  ]);
  m.add(outlineMesh(outline(m.geometry, 0.04)));
  return m;
}

// ---------- Spielfigur: Foto als Pappaufsteller auf einem Kegel ----------
const rimGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 40).rotateX(Math.PI / 2);
const faceGeo = new THREE.CircleGeometry(0.54, 40);
const bodyGeo = new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.52, 0.1], [0.44, 0.18], [0.26, 0.5], [0.2, 0.82], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
const ringGeo = new THREE.RingGeometry(0.62, 0.8, 32).rotateX(-Math.PI / 2);
const bodyLine = outline(bodyGeo, 0.045);
let hatGeo, hatLine;
for (const g of [rimGeo, faceGeo, bodyGeo, ringGeo, bodyLine]) g.shared = true;

export class Pawn {
  constructor(p, code, { mower = false } = {}) {
    this.id = p.id;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.gone = { value: 0 }; // 0 sichtbar, 1 aufgelöst
    this.bodyMat = dissolve(new THREE.MeshLambertMaterial({ color: colorHex(p.color) }), this.gone);
    const base = new THREE.Mesh(bodyGeo, this.bodyMat);
    base.castShadow = true; this.line = outlineMesh(bodyLine); base.add(this.line);
    if (mower) {
      const c = colorHex(p.color);
      this.cart = model([part(geo.box, c, [0, 0.32, 0.05], [0.85, 0.3, 1.1]), part(geo.box, shade(c, -0.3), [0, 0.5, 0.42], [0.6, 0.2, 0.3]),
        ...[[-0.46, 0.4], [0.46, 0.4], [-0.46, -0.35], [0.46, -0.35]].map(([x, z]) => part(geo.cyl, '#2b2440', [x, 0.2, z], [0.2, 0.14, 0.2], [0, 0, Math.PI / 2]))]);
      this.root.add(this.cart);
      base.scale.setScalar(0.75); base.position.y = 0.4;
    }
    this.head = new THREE.Group();
    this.head.position.y = mower ? 1.5 : 1.36;
    const rim = new THREE.Mesh(rimGeo, dissolve(new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#777777' }), this.gone));
    rim.castShadow = true;
    this.tex = new THREE.CanvasTexture(avatar(p, code).canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.face = new THREE.Mesh(faceGeo, dissolve(new THREE.MeshBasicMaterial({ map: this.tex }), this.gone));
    this.face.position.z = 0.056;
    hatGeo ??= Object.assign(bake(crownParts(0.8)), { shared: true });
    hatLine ??= Object.assign(outline(hatGeo, 0.035), { shared: true });
    this.hat = new THREE.Mesh(hatGeo, goldMat); this.hat.add(outlineMesh(hatLine));
    this.hat.position.set(0, 0.5, 0); this.hat.visible = false;
    this.head.add(rim, this.face, this.hat);
    this.body.add(base, this.head);
    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 }));
    this.ring.position.y = 0.05; this.ring.visible = false;
    this.root.add(this.ring);
    this.phase = Math.random() * 6;
    this.off = onAvatar((id) => { if (id === this.id) this.tex.needsUpdate = true; });
  }
  setPlayer(p, code) { avatar(p, code); this.bodyMat.color.set(colorHex(p.color)); }
  /** Kopf zur Kamera drehen und leicht wackeln lassen. */
  tick(t, camera) {
    this.head.quaternion.copy(camera.quaternion);
    const w = calm ? 0 : Math.sin(t * 2.4 + this.phase) * 0.05;
    this.head.rotateZ(w);
    this.line.visible = this.gone.value < 0.05;
  }
  dispose() { this.off(); }
}

// ---------- Konfetti, Rauch und Druckwellen ----------
const waveGeo = Object.assign(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), { shared: true });
export class Burst {
  constructor(scene, n = 220) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }));
    this.m = new THREE.InstancedMesh(geo.box, mat('#ffffff'), n);
    this.rings = Array.from({ length: 5 }, () => { const r = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); r.visible = false; r.life = 0; scene.add(r); return r; });
    this.m.frustumCulled = false;
    this.d = new THREE.Object3D(); this.d.scale.setScalar(0);
    for (let i = 0; i < n; i++) { this.d.updateMatrix(); this.m.setMatrixAt(i, this.d.matrix); this.m.setColorAt(i, col.set('#fff')); }
    scene.add(this.m);
  }
  fire(x, y, z, { n = 24, colors = ['#ef3340', '#ffc21a', '#2b6bf3', '#1fc78a', '#f0439b'], v = 5, up = 6, size = 0.16, g = 14, life = 1.2 } = {}) {
    for (let k = 0; k < n; k++) {
      const i = this.i++ % this.n, a = Math.random() * 6.283, s = Math.random() * v;
      this.p[i] = { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.4 + Math.random() * 0.8), r: Math.random() * 6, s: size * (0.6 + Math.random() * 0.8), g, life: life * (0.6 + Math.random() * 0.5), max: life };
      this.m.setColorAt(i, col.set(colors[k % colors.length]));
    }
    this.m.instanceColor.needsUpdate = true;
  }
  /** Ring, der über den Boden läuft. */
  wave(x, y, z, r = 2, color = '#ffffff') {
    const w = this.rings.reduce((a, b) => (a.life < b.life ? a : b));
    w.position.set(x, y, z); w.material.color.set(color); w.r = r; w.life = 1; w.visible = true;
  }
  update(dt) {
    for (const w of this.rings) if (w.visible) { w.life -= dt * 2.2; const f = 1 - Math.max(0, w.life); w.scale.setScalar(0.2 + w.r * (1 - (1 - f) ** 3)); w.material.opacity = 0.9 * (1 - f); w.visible = w.life > 0; }
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.life <= 0 && !p.on) continue;
      p.on = p.life > 0; p.life -= dt;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 7;
      this.d.position.set(p.x, p.y, p.z); this.d.rotation.set(p.r, p.r * 0.7, 0);
      this.d.scale.setScalar(p.life > 0 ? p.s * Math.min(1, (p.life / p.max) * 2) : 0);
      this.d.updateMatrix(); this.m.setMatrixAt(i, this.d.matrix);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}
