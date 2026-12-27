// Darstellung der Echtzeit-Minispiele aus dem Party-Update. Je Spiel:
//   look [Farbe, Lage, Maßstab, Rahmen] · build(v, w) Aufbau · data(v, m) Serverdaten · tick(v, dt, t) · event(v, e, w)
//   status(v) Zeile unter der Anzeige: { text, p, c } oder { teams: [rot, blau] } · lift(v, w, i) Höhe der Figur
import * as THREE from '/vendor/three.module.js';
import { FARBEN, TEAMS } from '/shared/rules.js';
import { geo, part, model, prop, calm } from './stage.js';
import { floorMat, lavaMat, dress, worldMat, lacquer, LAYER } from './shaders.js';
import { glowMap } from './props.js';
import { use } from './models.js';

const HW = 5, HH = 7.6, PI = Math.PI;
const flat = (g) => g.rotateX(-PI / 2), disc = flat(new THREE.CircleGeometry(1, 40)), quad = flat(new THREE.PlaneGeometry(1, 1)), hoop = flat(new THREE.RingGeometry(0.88, 1, 48));
for (const g of [disc, quad, hoop]) g.shared = true;
const decal = (g, color, x, z, sx = 1, sz = sx, y = 0.025, opacity = 1) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.position.set(x, y, z); m.scale.set(sx, 1, sz); m.renderOrder = 1; return m; };
const block = (w, h, d, layer = LAYER.stone, tint = '#d8d0c8') => { const m = new THREE.Mesh(dress(new THREE.BoxGeometry(w, h, d), layer, tint, 0.5), worldMat); m.castShadow = m.receiveShadow = true; return m; };
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const zeichen = (text, color = '#fff', back = null) => picture(64, 64, (g) => { if (back) { g.fillStyle = back; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); } g.fillStyle = color; g.font = '44px Chango, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 32, 35); });
const blick = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const ich = (v) => v.pawns.find((w) => w.id === v.me);
const chequer = () => picture(128, 32, (g) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#1e1147' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } });

/** Bewegliche Dinge, je Art ein Baumeister: liefert { g, tick? }. */
const THINGS = {
  platte: () => {
    const g = new THREE.Group(), top = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.16, 36), lacquer({ color: '#ef3340', emissive: '#ef3340', emissiveIntensity: 0.15 })); top.castShadow = top.receiveShadow = true;
    g.add(model([part(geo.cyl, '#7f8596', [0, 0.04, 0], [0.92, 0.09, 0.92]), part(geo.cyl, '#3a3f52', [0, 0.075, 0], [0.8, 0.05, 0.8])]), top);
    return { g, tick(o, dt) { top.position.y += ((o.x4 ? 0.07 : 0.17) - top.position.y) * Math.min(1, dt * 18); const c = o.x4 ? '#1fc78a' : '#ef3340'; if (c !== o.c) { o.c = c; top.material.color.set(c); top.material.emissive.set(c); top.material.emissiveIntensity = o.x4 ? 0.55 : 0.15; } } };
  },
  ei: (r) => {
    const g = new THREE.Group(), q = new THREE.Group(), e = prop('arena/ei'); e.position.y = -0.255; q.add(e); q.scale.setScalar(r / 0.235); g.add(q); const ax = new THREE.Vector3(), dq = new THREE.Quaternion();
    return { g, tick(o, dt) { q.position.y = r * 1.03; const dx = o.x - (o.px ?? o.x), dz = o.z - (o.pz ?? o.z), d = Math.hypot(dx, dz); o.px = o.x; o.pz = o.z; if (d > 0.0005 && d < 1) q.quaternion.premultiply(dq.setFromAxisAngle(ax.set(dz / d, 0, -dx / d), d / r)); } };
  },
  gatter: () => { const g = prop('arena/tor'); g.scale.set(1.9, 0.95, 1.6); return { g, tick(o, dt) { g.position.y += ((o.x4 ? -1.2 : 0) - g.position.y) * Math.min(1, dt * 11); } }; },
  ritter: () => ({ g: prop('arena/ritter'), s: 0.82, walk: 9 }), ritter2: () => ({ g: prop('arena/ritter2'), s: 1.3, walk: 6 }),
  karotte: (_, gold) => {
    const g = new THREE.Group(), c = prop(gold ? 'arena/goldkarotte' : 'arena/karotte'), hill = prop('arena/huegel', { shadow: false }); hill.scale.setScalar(1.3); g.add(c, hill); g.rotation.y = Math.random() * 6; g.scale.setScalar(1.25);
    return { g, tick(o, dt, t) { o.tug = Math.max(0, (o.tug || 0) - dt * 4); c.position.y += (-0.12 + o.x4 * 0.62 + o.tug * 0.12 - c.position.y) * Math.min(1, dt * 20); c.rotation.z = Math.sin(t * 40) * o.tug * 0.22; } };
  },
  goldkarotte: () => THINGS.karotte(0, true),
  hase: (_, k) => { const g = prop(`arena/${k || 'hase'}`); g.scale.setScalar(1.15); return { g, tick(o, dt) { const v = Math.hypot(o.x - (o.px ?? o.x), o.z - (o.pz ?? o.z)) / Math.max(dt, 0.004); o.px = o.x; o.pz = o.z; o.hop = (o.hop || 0) + dt * (v > 0.4 ? 9 + v : 0); g.position.y = v > 0.4 ? Math.abs(Math.sin(o.hop)) * 0.35 : g.position.y * 0.8; g.rotation.x = v > 0.4 ? -Math.cos(o.hop * 2) * 0.16 : 0; if (v > 0.4) g.rotation.y = blick(g.rotation.y, o.x4, Math.min(1, dt * 12)); } }; },
  goldhase: () => THINGS.hase(0, 'goldhase'),
  meteor: (r) => {
    const g = new THREE.Group(), m = prop('arena/meteor'), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ff7a2a', transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending })), sh = decal(disc, '#120826', 0, 0, r * 0.95, r * 0.95, 0.03, 0.45); m.scale.setScalar(r / 0.44); m.position.y = r * 0.8 + 0.25; s.scale.setScalar(r * 4.2); s.position.y = m.position.y; g.add(m, s, sh);
    return { g, tick(o, dt, t) { m.rotation.set(t * 2.1 + o.id, t * 1.6, o.id); } };
  },
  loch: () => { const g = new THREE.Group(); g.add(decal(disc, '#1b1230', 0, 0, 0.46, 0.46, 0.028, 0.92)); const r = prop('arena/huegel', { shadow: false }); r.position.set(0.5, 0.04, -0.28); r.scale.setScalar(0.95); g.add(r); return { g }; },
  muenze: () => { const g = prop('allgemein/taler'); g.scale.setScalar(0.8); return { g, tick(o, dt, t) { g.position.y = 0.42 + Math.sin(t * 3 + o.id) * 0.05; g.rotation.y = t * 3 + o.id; } }; },
  beutel: () => ({ g: prop('arena/beutel'), s: 1.55, tick(o, dt, t) { o.g.rotation.y = t; } }),
  wache: () => {
    const g = new THREE.Group(), m = prop('arena/wache'), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zeichen('!', '#fff', '#ef3340'), depthWrite: false })); s.scale.setScalar(0.85); s.position.y = 2.75; g.add(m, s, decal(hoop, '#ef3340', 0, 0, 1.05, 1.05, 0.03, 0.6)); g.scale.setScalar(0.95);
    return { g, tick(o, dt, t) { s.visible = o.kind === 'wache2'; m.rotation.y = blick(m.rotation.y, o.x4, Math.min(1, dt * 9)); m.position.y = Math.abs(Math.sin(t * (s.visible ? 11 : 6))) * 0.07; m.rotation.z = Math.sin(t * (s.visible ? 11 : 6)) * 0.05; } };
  },
};
for (let i = 0; i < 4; i++) {
  THINGS[`obst${i}`] = () => ({ g: prop(`arena/obst${i}`), s: 1.35, tick(o, dt, t) { o.g.position.y = Math.abs(Math.sin(t * 2.2 + o.id)) * 0.06; o.g.rotation.y = o.id; } });
  THINGS[`alien${i}`] = () => { const g = new THREE.Group(); g.add(prop('arena/alien', { material: skin(i) }), prop('arena/alien_gesicht')); g.scale.setScalar(0.92); return { g, tick(o, dt, t) { g.rotation.y = blick(g.rotation.y, o.x4, Math.min(1, dt * 7)); g.position.y = Math.abs(Math.sin(t * 7 + o.id)) * 0.12; g.rotation.z = Math.sin(t * 7 + o.id) * 0.08; } }; };
}
const skins = []; const skin = (i) => (skins[i] ??= Object.assign(lacquer({ color: FARBEN[i][1], roughness: 0.5 }), { shared: true }));

/** Gleicht die Liste vom Server mit den Modellen ab. */
export function things(v, list) {
  const seen = new Set();
  for (const [id, kind, x, z, x4] of list) {
    seen.add(id); let o = v.things.get(id); const base = kind === 'wache2' ? 'wache' : kind;
    if (!o) { const f = THINGS[base]; if (!f) continue; o = { id, base, x, z, ...f(x4) }; if (o.s) o.g.scale.setScalar(o.s); o.born = 0; o.g.position.x = x; o.g.position.z = z; o.k = o.g.scale.clone(); v.scene.add(o.g); v.things.set(id, o); }
    o.kind = kind; o.tx = x; o.tz = z; o.x4 = x4; if (Math.hypot(o.x - x, o.z - z) > 2.5) { o.x = x; o.z = z; }
  }
  for (const [id, o] of v.things) if (!seen.has(id)) { v.things.delete(id); if (['ritter', 'ritter2', 'karotte', 'goldkarotte', 'hase', 'goldhase'].includes(o.base) || o.base.startsWith('alien')) { o.t = 0; o.vx = (o.vx || 0) * 0.5; v.flying.push(o); } else v.scene.remove(o.g); }
}
export function tickThings(v, dt, t) {
  for (const o of v.things.values()) {
    const k = Math.min(1, dt * 14); o.x += (o.tx - o.x) * k; o.z += (o.tz - o.z) * k; o.g.position.x = o.x; o.g.position.z = o.z;
    if (o.born < 1) { o.born = Math.min(1, o.born + dt * 4); const s = o.born * (1 + Math.sin(o.born * PI) * 0.25); o.g.scale.copy(o.k).multiplyScalar(Math.max(0.01, s)); }
    if (o.walk && !calm) { o.g.position.y = Math.abs(Math.sin(t * o.walk + o.id)) * 0.09; o.g.rotation.z = Math.sin(t * o.walk + o.id) * 0.09; }
    o.tick?.(o, dt, t);
  }
  // Umgerempelte und Eingefangene fliegen davon
  v.flying = v.flying.filter((o) => { o.t += dt; const hit = o.walk; o.g.position.y = hit ? o.t * 9 - o.t * o.t * 9 : o.g.position.y + dt * 5; if (hit) { o.g.position.z -= dt * 7; o.g.rotation.x -= dt * 9; } else o.g.rotation.y += dt * 12; o.g.scale.copy(o.k).multiplyScalar(Math.max(0.01, 1 - o.t * (hit ? 0.9 : 1.9))); if (o.t < (hit ? 1 : 0.5)) return true; v.scene.remove(o.g); return false; });
}

/** Mauern und Felsen, die der Server einmal am Anfang schickt. */
function obstacles(v, m) {
  if (m.walls && !v.walled) { v.walled = true; for (const [x, z, w, h] of m.walls) { if (w < 0.03) continue; const b = block(w * 2, 0.85, h * 2 + (v.mode === 'parcours' ? 0.08 : 0)); b.position.set(x, 0.42, z); v.scene.add(b); } }
  if (m.rocks && !v.rocked) {
    v.rocked = true;
    for (const [x, z, r, kind] of m.rocks) {
      const g = prop(`arena/${kind}`); g.position.set(x, 0, z);
      if (kind === 'fels') { g.scale.setScalar(r / 0.4); g.rotation.y = x * 3 + z; } if (kind === 'hecke') { g.scale.setScalar(0.78); g.rotation.y = z; }
      if (kind === 'truhe') { v.chest = new THREE.Group(); const lid = v.lid = prop('arena/deckel'); lid.position.set(0, 0.6, -0.49); g.position.set(0, 0, 0); v.chest.add(g, lid); v.chest.scale.setScalar(1.4); v.chest.position.set(x, 0, z); v.gold = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ffc21a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); v.gold.scale.setScalar(4); v.gold.position.set(x, 1.2, z); v.scene.add(v.chest, v.gold); } else v.scene.add(g);
    }
  }
}
const rasen = ['#ffffff', LAYER.grass, 0.5, 'holz'], stein = ['#d9cdd8', LAYER.stone, 0.4, 'stein'], mond = ['#a99cc4', LAYER.rock, 0.32, 'stein'];
const zieltafel = (v) => { const m = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: chequer() })); m.scale.set(HW * 2, 1, 0.55); m.position.set(0, 0.03, -6.15); v.scene.add(m); };

export const NEU = {
  seilziehen: {
    look: rasen,
    build(v) {
      const s = v.scene; s.add(decal(disc, '#5a3d28', 0, 0, 2.4, 1.15, 0.02, 0.95), decal(disc, '#3f2a1c', 0.1, 0.05, 1.9, 0.8, 0.024, 0.9));
      for (const [z, k] of [[-1.7, 'rot'], [1.7, 'blau']]) s.add(decal(quad, TEAMS[k].hex, 0, z, 6, 0.14, 0.03, 0.9));
      v.tau = new THREE.Group(); const rope = new THREE.Mesh(dress(new THREE.CylinderGeometry(0.075, 0.075, 15, 8).rotateX(PI / 2), 0, '#d9b377', 1), worldMat); rope.castShadow = true; rope.position.y = 0.95;
      v.tau.add(rope, model([part(geo.box, '#ffc21a', [0, 0.72, 0], [0.1, 0.5, 0.34]), part(geo.ball, '#ffc21a', [0, 0.95, 0], 0.17)])); s.add(v.tau);
      const ring = (c, o) => { const m = new THREE.Mesh(hoop, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, toneMapped: false })); m.position.y = 1; m.renderOrder = 9; s.add(m); return m; }; v.ziel = ring('#ffffff', 0.95); v.lauf = ring('#ffc21a', 0.95); v.f = -1.2; v.pd = 1.3; v.rp = 0; v.zug = 0;
    },
    data(v, m) { v.f = m.f; v.pd = m.pd; v.rope = m.rp; },
    event(v, e, w) { if (e.e === 'pull' && w) { w.zug = 1; v.burst.fire(w.x, 0.15, w.z, { n: 4, colors: ['#7a5636', '#9a7048'], v: 2, up: 2.4, size: 0.12, life: 0.4 }); if (e.v > 1) v.burst.fire(w.x, 1.9, w.z, { n: 6, colors: ['#ffc21a', '#fff'], v: 2, up: 3, size: 0.12, life: 0.5 }); } },
    tick(v, dt) {
      const b = v.f + v.age / v.pd, f = b - Math.floor(b), near = Math.min(f, 1 - f) * v.pd; v.rp += ((v.rope ?? 0) - v.rp) * Math.min(1, dt * 9); v.tau.position.z = v.rp * 0.45;
      const s = b < -1 ? 0 : 1.15 + (1 - f) * 2.3; v.lauf.scale.set(s, 1, s); v.lauf.material.opacity = 0.25 + f * 0.75; const hit = near < 0.11; v.ziel.scale.setScalar(hit ? 1.28 : 1.15); v.ziel.material.color.set(hit ? '#1fc78a' : '#ffffff');
      for (const w of v.pawns) { w.zug = Math.max(0, (w.zug || 0) - dt * 3.4); w.body.rotation.x = (v.teams?.[w.id] === 'rot' ? -1 : 1) * (0.12 + w.zug * 0.42); }
    },
    status: (v) => { const t = v.teams?.[v.me], k = Math.round((v.rope ?? 0) * 4) / 40; return { text: t ? 'Zieh, wenn sich die Ringe treffen' : 'Rot gegen Blau', p: 0.5 + (t === 'rot' ? -k : k), c: TEAMS[t ?? 'blau'].hex }; },
  },

  farben: {
    look: ['#3f9fe0', LAYER.snow, 0.22, 'stein'], tief: -0.05, // der Rahmen ist darunter massiv
    build(v) {
      const n = 35, box = new THREE.BoxGeometry(1.94, 0.5, 2.11), c = new THREE.Color(); v.tiles = new THREE.InstancedMesh(box, lacquer({ color: '#fff', roughness: 0.42 }), n); v.tiles.receiveShadow = true; v.tiles.frustumCulled = false;
      for (let i = 0; i < n; i++) v.tiles.setColorAt(i, c); v.scene.add(v.tiles); v.ty = Array(n).fill(-0.25); v.dm = new THREE.Object3D(); v.spritz = ['#8fdcf2', '#fff'];
    },
    data(v, m) { if (m.tl !== v.tl) { v.tl = m.tl; const c = new THREE.Color(); [...m.tl].forEach((k, i) => v.tiles.setColorAt(i, c.set(FARBEN[k][1]))); v.tiles.instanceColor.needsUpdate = true; } v.call = m.i; v.ph = m.w; v.f = m.f; },
    tick(v, dt) { if (!v.tl) return; for (let i = 0; i < 35; i++) { const down = v.ph === 'fall' && +v.tl[i] !== v.call, to = down ? -2.3 : -0.25; v.ty[i] += (to - v.ty[i]) * Math.min(1, dt * (down ? 6 : 9)); v.dm.position.set(((i % 5) + 0.5) * 2 - HW, v.ty[i], (Math.floor(i / 5) + 0.5) * (15.2 / 7) - HH); v.dm.updateMatrix(); v.tiles.setMatrixAt(i, v.dm.matrix); } v.tiles.instanceMatrix.needsUpdate = true; },
    status: (v) => (v.tl ? { text: `Auf ${FARBEN[v.call][0]}!`, p: v.ph === 'run' ? v.f : 0, c: FARBEN[v.call][1] } : null),
  },

  truhe: {
    look: ['#efe6d6', LAYER.stone, 0.4, 'stein'],
    data(v, m) { things(v, m.o); v.c = m.c; },
    event(v, e) { if (e.e === 'lock') { v.jolt = 1; v.burst.fire(0, 1.2, 0, { n: 30, colors: ['#ffc21a', '#fff1a8', '#ffd24a'], v: 4, up: 7, size: 0.15, life: 0.9 }); v.burst.wave(0, 0.08, 0, 3, '#ffe3a1'); } },
    tick(v, dt) { if (!v.lid || !v.c) return; const f = v.c[0] / v.c[1]; v.jolt = Math.max(0, (v.jolt || 0) - dt * 2.4); v.lid.rotation.x += (-(f >= 1 ? 1.9 : f * 0.55) - v.jolt * 0.3 - v.lid.rotation.x) * Math.min(1, dt * 9); v.gold.material.opacity = f * 0.45 + v.jolt * 0.5; v.chest.scale.setScalar(1.4 + v.jolt * 0.12); },
    status: (v) => (v.c ? { text: `${v.c[0]} von ${v.c[1]} Schlössern offen`, p: v.c[0] / v.c[1] } : null),
  },

  transport: {
    look: ['#f3e2bb', LAYER.sand, 0.32, 'stein'],
    data(v, m) { things(v, m.o); if (m.nest && !v.nests) { v.nests = m.nest.map(([x, z, t]) => { const n = prop('arena/nest'); n.position.set(x, 0, z); n.scale.setScalar(1.85); v.scene.add(decal(hoop, t ? TEAMS[t].hex : '#ffc21a', x, z, 1.35, 1.35, 0.03, 0.9), n); return n; }); } v.c = m.c; v.tn = m.tn; },
    event(v, e) { if (e.e === 'nest') { const i = e.t === 'blau' ? 1 : 0, n = v.nests?.[i]; if (n) { v.burst.fire(n.position.x, 0.8, n.position.z, { n: 28, v: 4, up: 6 }); v.burst.wave(n.position.x, 0.1, n.position.z, 2.4, '#ffe3a1'); } } },
    status: (v) => (v.c ? { text: `${v.c[0]} von ${v.c[1]} Eiern im Nest`, p: v.c[0] / v.c[1] } : v.tn ? { teams: [`${v.tn.rot ?? 0}`, `${v.tn.blau ?? 0}`] } : null),
  },

  parcours: {
    look: ['#e6dccb', LAYER.stone, 0.4, 'stein'], build: zieltafel,
    data(v, m) { things(v, m.o); v.c = m.c; },
    status: (v) => (v.c ? { text: `${v.c[0]} von ${v.c[1]} im Ziel`, p: v.c[0] / v.c[1] } : null),
  },

  lotse: {
    look: ['#d9cdd8', LAYER.stone, 0.4, 'stein'],
    build(v) {
      zieltafel(v); v.felder = [-2.6, 2.6].map((x0) => { const m = new THREE.InstancedMesh(dress(new THREE.BoxGeometry(1.36, 0.1, 1.5), LAYER.stone, '#ffffff', 0.5), new THREE.MeshStandardMaterial({ roughness: 0.75 }), 24), d = new THREE.Object3D(), c = new THREE.Color('#cfc4e6'); m.receiveShadow = true; for (let i = 0; i < 24; i++) { d.position.set(x0 + ((i % 3) - 1) * 1.45, 0.05, 6.4 - (Math.floor(i / 3) + 0.5) * 1.6); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c); } m.frustumCulled = false; m.visible = false; v.scene.add(m); return m; });
      v.warn = Array.from({ length: 48 }, () => { const s = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: v.warnT ??= zeichen('✕', '#fff'), transparent: true, depthWrite: false })); s.scale.setScalar(0.95); s.position.y = 0.13; s.visible = false; s.renderOrder = 1; v.scene.add(s); return s; });
    },
    data(v, m) {
      if (m.tn) v.tn = m.tn; if (!m.ln) return; v.ln = m.ln; const key = JSON.stringify(m.ln); if (key === v.lk) return; v.lk = key; const c = new THREE.Color(); v.warn.forEach((s) => { s.visible = false; });
      m.ln.forEach(([t, x, str, lead], k) => {
        const f = v.felder[x > 0 ? 1 : 0], see = lead === v.me; f.visible = true;
        [...str].forEach((q, i) => { f.setColorAt(i, c.set(q === '2' || (see && q === '1') ? '#e2323e' : see ? '#5fd6a2' : t === 'rot' ? '#f3cdd0' : '#cddafb')); if (q === '2' || (see && q === '1')) { const s = v.warn[(x > 0 ? 24 : 0) + i]; s.visible = true; s.position.x = x + ((i % 3) - 1) * 1.45; s.position.z = 6.4 - (Math.floor(i / 3) + 0.5) * 1.6; } }); f.instanceColor.needsUpdate = true;
      });
    },
    event(v, e) { if (e.e === 'trap') { v.burst.fire(e.x, 0.3, e.z, { n: 18, colors: ['#ef3340', '#5b4a5e', '#fff'], v: 3.4, up: 6 }); v.burst.wave(e.x, 0.1, e.z, 1.3, '#ef3340'); } if (e.e === 'way') v.burst.fire(e.t === 'blau' ? 2.6 : -2.6, 1.5, -6.4, { n: 30, v: 4, up: 6 }); },
    lift: (v, w) => { const l = v.ln?.some((q) => q[3] === w.id) && (v.ln.find((q) => q[3] === w.id) && v.pawns.filter((o) => v.teams?.[o.id] === v.teams?.[w.id]).length > 1); w.hoch = (w.hoch || 0) + ((l ? 1.15 : 0) - (w.hoch || 0)) * 0.12; return w.hoch > 0.05 ? w.hoch + (calm ? 0 : Math.sin(performance.now() / 330) * 0.1) : null; },
    status: (v) => (v.tn ? { teams: [`${v.tn.rot ?? 0}`, `${v.tn.blau ?? 0}`], text: v.ln?.some((q) => q[3] === v.me) ? 'Du bist der Lotse: Rot ist Falle' : v.teams?.[v.me] ? 'Folge deinem Lotsen' : '' } : null),
  },

  verteidigen: {
    look: ['#d8cfc2', LAYER.stone, 0.4, 'stein'],
    build(v) { v.tore = [-3.75, -1.25, 1.25, 3.75].map((x) => { const g = prop('arena/tor'); g.scale.set(2.45, 0.85, 1.6); g.position.set(x, 0, HH - 0.12); v.scene.add(g); return g; }); v.scene.add(decal(quad, '#ef3340', 0, HH - 0.6, HW * 2, 0.1, 0.03, 0.7)); },
    data(v, m) { things(v, m.o); v.c = m.c; },
    event(v, e) { if (e.e === 'clang') v.burst.fire(e.x, 0.9, e.z, { n: 12, colors: ['#ffc21a', '#fff', '#c3cbe0'], v: 4, up: 4, size: 0.13, life: 0.5 }); if (e.e === 'bust') { v.burst.fire(e.x, 0.8, e.z, { n: 16, colors: ['#9aa3b5', '#d5dcea', '#ef3340'], v: 4, up: 6, size: 0.17 }); v.burst.wave(e.x, 0.08, e.z, 1.2, '#ffffff'); } if (e.e === 'gate') { v.shake = 0.28; v.burst.fire(e.x, 0.5, HH - 0.4, { n: 16, colors: ['#5b6070', '#ef3340'], v: 4, up: 5 }); v.beben = 1; } },
    tick(v, dt, t) { v.beben = Math.max(0, (v.beben || 0) - dt * 2); const k = v.c ? 1 - v.c[0] / v.c[1] : 0; v.tore.forEach((g, i) => { g.rotation.x = k * 0.5 * (0.6 + (i % 3) * 0.3) + Math.sin(t * 50) * v.beben * 0.06; }); },
    status: (v) => (v.c ? { text: `Das Tor hält noch ${v.c[0]} Treffer aus`, p: v.c[0] / v.c[1], c: v.c[0] < 4 ? '#ef3340' : undefined } : null),
  },

  karotten: { look: ['#8a6242', LAYER.crop, 0.32, 'holz'], data(v, m) { things(v, m.o); }, event(v, e) { if (e.e === 'tug') { const o = v.things.get(e.o); if (o) { o.tug = 1; v.burst.fire(o.x, 0.2, o.z, { n: 4, colors: ['#6b4a30', '#8f6845'], v: 1.8, up: 3, size: 0.1, life: 0.4 }); } } if (e.e === 'got') v.burst.fire(e.x, 0.4, e.z, { n: 14, colors: e.v > 1 ? ['#ffc21a', '#fff1a8'] : ['#f08c2e', '#6b4a30', '#5fae3a'], v: 3, up: 5, size: 0.14, life: 0.7 }); } },

  maeherrennen: {
    look: ['#dcc9a4', LAYER.path, 0.4, 'holz'],
    build(v) {
      const s = v.scene, bed = new THREE.Mesh(dress(new THREE.CylinderGeometry(1, 1.05, 0.34, 48), LAYER.grass, '#ffffff', 1.4), worldMat); bed.scale.set(1.5, 1, 4.1); bed.position.y = 0.17; bed.receiveShadow = bed.castShadow = true; s.add(bed);
      for (const [x, z, k] of [[0, -2.9, 1], [0.5, -1.5, 1.2], [-0.4, -0.3, 1], [0.35, 1.1, 1.15], [-0.2, 2.5, 1]]) { const h = prop('arena/hecke'); h.position.set(x, 0.42, z); h.scale.setScalar(0.62 * k); h.rotation.y = z * 2; s.add(h); }
      const l = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: chequer() })); l.scale.set(3.1, 1, 0.5); l.position.set(-3.42, 0.03, 1.3); s.add(l);
    },
    data(v, m) {
      if (!m.pads || v.pads) return;
      const arrow = picture(128, 128, (g) => { g.fillStyle = '#ffc21a'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#1e1147'; g.lineWidth = 15; g.lineJoin = g.lineCap = 'round'; for (const y of [34, 62, 90]) { g.beginPath(); g.moveTo(34, y + 12); g.lineTo(64, y - 10); g.lineTo(94, y + 12); g.stroke(); } });
      v.pads = m.pads.map(([x, z, k]) => { if (!k) { const g = decal(disc, '#4a3020', x, z, 1, 0.9, 0.024, 0.95); v.scene.add(g, decal(disc, '#6d4a31', x + 0.15, z - 0.1, 0.6, 0.45, 0.027, 0.8)); return g; } const g = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: arrow, transparent: true })); g.scale.setScalar(1.9); g.position.set(x, 0.03, z); g.rotation.y = Math.atan2(z / 36, -x / 11.6); g.renderOrder = 1; v.scene.add(g); return g; });
    },
    tick(v, dt) { for (const w of v.pawns) if (w.alive && Math.hypot(w.vx, w.vz) > 5.6 && Math.random() < dt * 30) v.burst.fire(w.x, 0.3, w.z, { n: 2, colors: ['#ffc21a', '#fff'], v: 1.4, up: 2, size: 0.13, life: 0.35 }); },
  },

  kaninchen: { look: rasen, data(v, m) { things(v, m.o); }, event(v, e) { if (e.e === 'got') v.burst.fire(e.x, 0.6, e.z, { n: e.v > 1 ? 24 : 12, colors: e.v > 1 ? ['#ffc21a', '#fff1a8'] : ['#fff', '#b98d62'], v: 3, up: 5, size: 0.14, life: 0.7 }); } },

  obst: {
    look: rasen, build(v) { v.arme = v.pawns.map((w) => { const g = new THREE.Group(); g.position.set(0, 0.62, 0.62); w.root.add(g); return g; }); v.ld = []; },
    data(v, m) {
      things(v, m.o);
      if (m.bk && !v.bk) v.bk = m.bk.map(([x, z], i) => { const g = prop('arena/korb'); g.position.set(x, 0, z); g.scale.setScalar(1.15); v.scene.add(g, decal(hoop, '#' + v.pawns[i].bodyMat.color.getHexString(), x, z, 1.15, 1.15, 0.03), decal(disc, '#' + v.pawns[i].bodyMat.color.getHexString(), x, z, 1, 1, 0.026, 0.45)); return g; });
      m.ld?.forEach((s, i) => { if (s === v.ld[i]) return; v.ld[i] = s; v.arme[i].clear(); [...s].forEach((k, n) => { const f = prop(`arena/obst${k}`); f.position.set((n - (s.length - 1) / 2) * 0.42, 0, 0); f.scale.setScalar(1.05); v.arme[i].add(f); }); });
    },
    event(v, e, w) { if (e.e === 'got') { v.burst.fire(e.x, 0.8, e.z, { n: 6 + e.v * 6, colors: ['#1fc78a', '#ffc21a', '#ef3340'], v: 3, up: 5, size: 0.14, life: 0.7 }); v.burst.wave(e.x, 0.1, e.z, 1.5, '#ffe3a1'); } if (e.e === 'spill' && w) v.burst.fire(w.x, 1, w.z, { n: 14, colors: ['#ef3340', '#ffc21a', '#9333ea'], v: 4, up: 4, size: 0.14, life: 0.6 }); },
  },

  schlauch: {
    look: rasen,
    build(v) {
      const g = new THREE.CylinderGeometry(0.17, 0.09, 1, 10, 1, true).rotateX(PI / 2).translate(0, 0, 0.5);
      v.jets = v.pawns.map((w) => { const q = new THREE.Group(), jet = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#9fdcff', transparent: true, opacity: 0.8, roughness: 0.05, emissive: '#2f7fd0', emissiveIntensity: 0.35, depthWrite: false })); jet.position.set(0, 0.85, 0.65); jet.visible = false; q.add(jet, model([part(geo.cyl, '#2f9e5a', [0.36, 0.8, 0.28], [0.07, 0.6, 0.07], [PI / 2, 0, 0]), part(geo.cyl, '#ffc21a', [0.36, 0.8, 0.62], [0.09, 0.18, 0.09], [PI / 2, 0, 0])])); if (w.id === v.me) q.add(v.pfeil = decal(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.32, 0, 0.95, 0, 0, 1.5, 0.32, 0, 0.95], 3)), '#ffffff', 0, 0, 1, 1, 0.05, 0.9)); w.root.add(q); return { q, jet, dir: 0, on: 0, l: 1 }; });
    },
    data(v, m) { m.l?.forEach(([d, on, l], i) => { const j = v.jets[i]; if (j) { j.to = d; j.lit = on; j.l = l; } }); },
    event(v, e) { if (e.e === 'wet') { const q = v.pawns.find((o) => o.id === e.q); if (q) { v.burst.fire(q.x, 1.2, q.z, { n: 26, colors: ['#9fdcff', '#fff', '#4fa6e8'], v: 4, up: 6, size: 0.16, life: 0.8 }); q.nass = 1.2; } } },
    tick(v, dt) { v.jets.forEach((j, i) => { j.dir = blick(j.dir, j.to ?? 0, Math.min(1, dt * 18)); j.q.rotation.y = j.dir; j.on += ((j.lit > 0 ? 1 : 0) - j.on) * Math.min(1, dt * (j.lit > 0 ? 16 : 9)); j.jet.visible = j.on > 0.05; j.jet.scale.set(j.on, j.on, Math.max(0.1, (j.l - 0.65) * j.on)); if (j.lit > 0 && Math.random() < dt * 40) { const w = v.pawns[i]; v.burst.fire(w.x + Math.sin(j.dir) * j.l, 0.8, w.z + Math.cos(j.dir) * j.l, { n: 3, colors: ['#9fdcff', '#fff'], v: 2.4, up: 3, size: 0.12, life: 0.45 }); } if (v.pfeil && i === v.pawns.findIndex((w) => w.id === v.me)) v.pfeil.material.color.set(v.pawns[i].cool > 0 ? '#8b93a8' : '#ffffff'); }); },
  },

  meteoriten: { look: mond, data(v, m) { things(v, m.o); }, tick(v, dt) { for (const o of v.things.values()) if (Math.random() < dt * 14) v.burst.fire(o.x, 0.6, o.z, { n: 1, colors: ['#ff7a1a', '#ffc21a'], v: 1, up: 1.6, g: 2, size: 0.18, life: 0.5 }); } },

  schatzsuche: {
    look: mond, build(v) { v.funk = decal(hoop, '#ffc21a', 0, 0, 1, 1, 0.06, 0); v.funk.renderOrder = 3; v.scene.add(v.funk); v.takt = 0; },
    data(v, m) { things(v, m.o); if (m.n) v.n = m.n[v.pawns.findIndex((w) => w.id === v.me)] ?? 0; },
    event(v, e, w) { if (e.e === 'gem') { v.burst.fire(e.x, 0.6, e.z, { n: 30, colors: ['#6fe6ff', '#fff', '#c77bff'], v: 4, up: 7 }); v.burst.wave(e.x, 0.1, e.z, 2, '#6fe6ff'); const g = prop('arena/kristall'); g.position.set(e.x, 0.6, e.z); g.scale.setScalar(1.3); v.scene.add(g); v.flying.push({ g, k: g.scale.clone(), t: -0.35 }); } if (e.e === 'dig' && w) v.burst.fire(w.x, 0.2, w.z, { n: 12, colors: ['#7d6fa0', '#5b4f7a'], v: 3, up: 5, size: 0.14, life: 0.6 }); },
    // Das Funkgerät pocht umso schneller, je näher der Schatz liegt.
    tick(v, dt) { const w = ich(v), n = v.n || 0; if (!w) return; v.takt += dt * (n > 0.03 ? 0.9 + n * 5.5 : 0); if (v.takt > 1) { v.takt %= 1; v.cb({ e: 'ping', p: v.me, v: n }, w); } v.funk.position.set(w.x, 0.06, w.z); const s = 0.7 + v.takt * 1.7; v.funk.scale.set(s, 1, s); v.funk.material.opacity = n > 0.03 ? (1 - v.takt) * 0.95 : 0; v.funk.material.color.set(n > 0.8 ? '#1fc78a' : n > 0.4 ? '#ffc21a' : '#8fb8ff'); },
    status: (v) => (ich(v) ? { text: v.n > 0.8 ? 'Hier graben!' : v.n > 0.4 ? 'Ganz warm' : v.n > 0.03 ? 'Schwaches Signal' : 'Kein Signal', p: Math.round((v.n || 0) * 12) / 12, c: v.n > 0.8 ? '#1fc78a' : undefined } : null),
  },

  aliens: {
    look: mond, data(v, m) { things(v, m.o); v.call = m.i; v.f = m.f; },
    event(v, e, w) { if (e.e === 'got') v.burst.fire(e.x, 0.9, e.z, { n: 14, colors: [FARBEN[v.call ?? 0][1], '#fff'], v: 3, up: 5, size: 0.14, life: 0.6 }); if (e.e === 'zap' && w) v.burst.fire(w.x, 1.2, w.z, { n: 14, colors: ['#ffe14a', '#fff'], v: 4, up: 3, size: 0.11, life: 0.4 }); },
    status: (v) => (v.call === undefined ? null : { text: `Fang die in ${FARBEN[v.call][0]}!`, p: Math.round(v.f * 40) / 40, c: FARBEN[v.call][1] }),
  },

  kronenjagd: {
    look: ['#efe6d6', LAYER.stone, 0.4, 'stein'], build(v) { v.krone = prop('allgemein/krone'); v.schein = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ffc21a', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); v.schein.scale.setScalar(3); v.scene.add(v.krone, v.schein); v.kp = new THREE.Vector3(0, 0.5, 0); },
    data(v, m) { v.hat = m.h; v.k = m.k; },
    event(v, e, w) { if (e.e === 'steal' && w) { v.burst.fire(w.x, 2, w.z, { n: 18, colors: ['#ffc21a', '#fff'], v: 4, up: 4, size: 0.14, life: 0.6 }); v.burst.wave(w.x, 0.08, w.z, 1.8, '#ffc21a'); } },
    tick(v, dt, t) { const w = v.pawns.find((q) => q.id === v.hat), to = w ? [w.root.position.x, w.root.position.y + 2, w.root.position.z] : [v.k?.[0] ?? 0, 0.5 + Math.sin(t * 3) * 0.12, v.k?.[1] ?? 0]; v.kp.lerp(new THREE.Vector3(...to), Math.min(1, dt * 16)); v.krone.position.copy(v.kp); v.krone.scale.setScalar(w ? 0.95 : 1.25); v.krone.rotation.y = w ? 0 : t * 1.6; v.schein.position.copy(v.kp); v.schein.position.y += 0.3; },
  },

  goldmuenzen: { look: ['#efe6d6', LAYER.stone, 0.4, 'stein'], data(v, m) { things(v, m.o); }, event(v, e, w) { if (e.e === 'catch' && w) { v.burst.fire(w.x, 1.4, w.z, { n: 8 + (e.v || 0) * 3, colors: ['#ffc21a', '#fff1a8'], v: 5, up: 6, size: 0.17, life: 0.9 }); v.shake = 0.14; } } },

  lava: {
    look: [null, 0, 0, 'dino/rahmen'],
    build(v) {
      const n = 54, f = new THREE.Mesh(quad, lavaMat(0.09)); f.scale.set(12.4, 1, 17.6); f.position.y = -0.72; v.scene.add(f); v.tiles = new THREE.InstancedMesh(new THREE.BufferGeometry(), worldMat, n); v.tiles.castShadow = v.tiles.receiveShadow = true; v.tiles.frustumCulled = false; v.tiles.visible = false; use('dino/platte', (g) => { v.tiles.geometry = g; v.tiles.visible = true; }); v.scene.add(v.tiles);
      const c = new THREE.Color('#fff'); for (let i = 0; i < n; i++) v.tiles.setColorAt(i, c);
      // Glühende Risse, sobald eine Platte bröckelt
      const risse = picture(128, 128, (g) => { g.lineCap = 'round'; for (const [w, col] of [[9, 'rgba(255,70,0,.55)'], [3.5, '#ffd24a']]) { g.lineWidth = w; g.strokeStyle = col; for (const p of [[64, 60, 40, 40, 30, 12, 8, 4], [64, 60, 92, 48, 100, 20, 122, 10], [64, 60, 58, 90, 34, 104, 20, 124], [64, 60, 88, 82, 96, 110, 118, 116], [40, 40, 16, 48, 4, 66], [92, 48, 112, 62, 124, 60], [58, 90, 70, 112, 66, 126]]) { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); } } });
      v.risse = new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ map: risse, transparent: true, depthWrite: false, toneMapped: false }), n); v.risse.frustumCulled = false; v.risse.renderOrder = 1; v.scene.add(v.risse); v.ty = Array(n).fill(0); v.rz = Array(n).fill(0); v.dm = new THREE.Object3D(); v.spritz = ['#ff7a1a', '#ffc21a', '#ff3a0a'];
    },
    data(v, m) { v.tl = m.tl; v.ai = m.ai; },
    event(v, e) { if (e.e === 'crack') { const x = ((e.v % 6) + 0.5) * (10 / 6) - HW, z = (Math.floor(e.v / 6) + 0.5) * (15.2 / 9) - HH; v.burst.fire(x, -0.3, z, { n: 7, colors: ['#ff7a1a', '#4a3a36', '#ffc21a'], v: 2, up: 5, size: 0.15, life: 0.6 }); } if (e.e === 'lava') { v.burst.fire(e.x, -0.4, e.z, { n: 30, colors: ['#ff7a1a', '#ffc21a', '#ff3a0a'], v: 3.5, up: 9, size: 0.24, life: 1 }); v.shake = 0.15; } },
    tick(v, dt, t) {
      if (!v.tl) return; const d = v.dm;
      for (let i = 0; i < 54; i++) {
        const k = +v.tl[i], to = k === 2 ? -2 : k === 1 ? -0.07 : 0; v.ty[i] += (to - v.ty[i]) * Math.min(1, dt * (k === 2 ? 5 : 8)); const j = k === 1 && !calm ? Math.sin(t * 45 + i) * 0.025 : 0, x = ((i % 6) + 0.5) * (10 / 6) - HW + j, z = (Math.floor(i / 6) + 0.5) * (15.2 / 9) - HH;
        d.position.set(x, v.ty[i], z); d.rotation.set(0, ((i * 7) % 4) * PI / 2, 0); d.scale.set(1, 1, 1); d.updateMatrix(); v.tiles.setMatrixAt(i, d.matrix); v.rz[i] += ((k === 1 ? 1 : 0) - v.rz[i]) * Math.min(1, dt * 7); d.position.y = v.ty[i] + 0.045; d.scale.set(1.6 * v.rz[i], 1, 1.6 * v.rz[i]); if (v.rz[i] < 0.02) d.scale.setScalar(0); d.updateMatrix(); v.risse.setMatrixAt(i, d.matrix);
      }
      v.tiles.instanceMatrix.needsUpdate = v.risse.instanceMatrix.needsUpdate = true;
    },
    lift: (v, w, i) => { const a = Math.max(0, (v.ai?.[i] || 0) - v.age); w.sprung = (w.sprung || 0) + ((a > 0 ? Math.sin((1 - a / 0.5) * PI) * 1.25 : 0) - (w.sprung || 0)) * 0.45; return w.sprung > 0.03 ? w.sprung : null; },
  },
};
export { obstacles };
