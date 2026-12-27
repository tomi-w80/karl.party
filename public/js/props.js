// Ausstattung der Welten mit den Modellen aus Blender (gebaut in tools/blender/modelle.py).
import * as THREE from '/vendor/three.module.js';
import { geo, part, model, prop, crowd } from './stage.js';
import { windMat, atmosphere, FIELD } from './shaders.js';

const PI = Math.PI, wind = { material: windMat };
/** Reiner Zierrat: wirft keinen Schatten und verschwindet auf sehr langsamen Handys. */
const extra = (id, places) => { const m = crowd(id, places, { ...wind, shadow: false }); m.userData.extra = true; return m; };
/** Verteilt Plätze abwechselnd auf mehrere Varianten eines Modells. */
const mixed = (ids, places, o) => ids.map((id, k) => crowd(id, places.filter((_, i) => i % ids.length === k), o));

function flags(place, pts, h, colors) {
  const parts = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.round(Math.hypot(bx - ax, bz - az) / 0.42);
    parts.push(part(geo.cyl, '#c8a878', [ax, place(ax, az) + h / 2, az], [0.045, h, 0.045]));
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const f = k / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f, y = place(ax, az) * (1 - f) + place(bx, bz) * f + h - Math.sin(f * PI) * 0.45;
      if (prev) { const d = new THREE.Vector3(x - prev[0], y - prev[1], z - prev[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); parts.push(part(geo.cyl, '#efe8d8', [(x + prev[0]) / 2, (y + prev[1]) / 2, (z + prev[2]) / 2], [0.01, l, 0.01], [e.x, e.y, e.z])); }
      if (k && k < n) parts.push(part(geo.cone4, colors[k % colors.length], [x, y - 0.16, z], [0.13, 0.32, 0.015], [PI, 0, 0]));
      prev = [x, y, z];
    }
  }
  const [lx, lz] = pts[pts.length - 1];
  parts.push(part(geo.cyl, '#c8a878', [lx, place(lx, lz) + h / 2, lz], [0.045, h, 0.045]));
  return model(parts);
}

/**
 * keep hält Plätze (x, z, Radius) für feste Gebäude frei.
 * ctx: { scene, rand, height(x,z), spots(n, o) und carpet(n, o) → [{x,y,z,r,s}], anim:[fn(dt,t)], board }
 */
export const decorate = {
  garten({ scene, rand, height, spots, carpet, keep, anim, w }) {
    keep([-5, -2.5, 2.3], [5, 3.5, 1.6], [7, 0.6, 1.6], [4.2, -1.5, 1.6], [-5.5, 3, 1.6], [-3, 3.4, 0.9]);
    scene.add(...mixed(['garten/apfel1', 'garten/apfel2'], spots(15, { tall: true, min: 1.8, lo: 0.85, hi: 1.25 }), wind), ...mixed(['garten/busch', 'garten/busch2'], spots(22, { min: 1.35, lo: 0.8, hi: 1.25 }), wind),
      crowd('garten/sonnenblume', spots(18, { min: 1.25, face: true, lo: 0.9, hi: 1.25 }), wind), crowd('garten/rosen', spots(18, { min: 1.2, lo: 0.8, hi: 1.1 }), wind), crowd('garten/zwerg', spots(9, { min: 1.25, lo: 0.85, hi: 1.1, face: true })),
      extra('garten/gras', carpet(520, { lo: 0.55, hi: 1.15 })));
    const at = (id, x, z, r) => { const m = prop(id); m.position.set(x, height(x, z), z); m.rotation.y = r; scene.add(m); return m; };
    at('garten/laube', -5, -2.5, 0.4);
    scene.add(crowd('garten/beet', [[5, 3.5, 0.2], [7, 0.6, -0.3], [4.2, -1.5, 0.1], [-5.5, 3, 0.5]].map(([x, z, r]) => ({ x, y: height(x, z), z, r }))));
    const spr = at('garten/sprenger', -3, 3.4, 0); anim.push((dt) => { spr.rotation.y += dt * 3; });
    scene.add(crowd('garten/zaun', [[-7.6, -4.6, 0.4], [-6.0, -5.3, 0.4], [8.4, 2.4, 1.2], [7.8, 4.0, 1.2]].map(([x, z, r]) => ({ x, y: height(x, z), z, r }))));
    scene.add(flags(height, [[-8, 2.5], [-5.2, 0.4], [-2.4, 0.8]], 2, ['#c8323a', '#e9b63c', '#3463b0', '#f3ede0']));
    // Bäume und Büsche an den Feldrändern der Umgebung
    const far = [], low = [];
    for (let i = 0; i < 420; i++) {
      const row = Math.floor(rand.range(-9, 7)), edge = rand() < 0.5, u = rand.range(-75, 75), c = Math.floor(u / FIELD.w) * FIELD.w - (row & 1 ? FIELD.shift : 0);
      const qx = edge ? c : u, qz = edge ? (row + rand()) * FIELD.h : row * FIELD.h, x = FIELD.cos * qx - FIELD.sin * qz, z = FIELD.sin * qx + FIELD.cos * qz;
      if (Math.abs(x) < 20 && Math.abs(z) < 17) continue;
      (i % 5 ? low : far).push({ x, y: w.sea.y, z, r: rand() * 6.28, s: i % 5 ? rand.range(0.9, 1.7) : rand.range(1.1, 1.8) });
    }
    scene.add(extra('garten/baum_fern', far.slice(0, 60)), extra('garten/busch_fern', low.slice(0, 240)));
  },

  nordsee({ scene, height, spots, carpet, keep, anim, w }) {
    keep([8, 1.2, 2]);
    scene.add(crowd('nordsee/strandhafer', spots(46, { min: 1.2, lo: 0.8, hi: 1.35 }), wind), extra('nordsee/strandhafer', carpet(110, { min: 1.3, lo: 0.6, hi: 1.15, test: (x, z) => height(x, z) > 0.75 })),
      crowd('nordsee/korb_rot', spots(6, { tall: true, min: 1.7, face: true, lo: 0.95, hi: 1.05 })), crowd('nordsee/korb_blau', spots(6, { tall: true, min: 1.7, face: true, lo: 0.95, hi: 1.05 })), crowd('nordsee/steine', spots(16, { min: 1.3, lo: 0.7, hi: 1.2 })));
    const lh = prop('nordsee/leuchtturm'); lh.position.set(8, height(8, 1.2), 1.2); scene.add(lh);
    const bg = new THREE.ConeGeometry(0.9, 7, 24, 1, true).rotateZ(PI / 2).translate(3.5, 0, 0);
    const beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vX; void main() { vX = position.x / 7.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying float vX; void main() { float f = 1.0 - vX; gl_FragColor = vec4( vec3( 1.0, 0.9, 0.6 ) * f * f * 0.3, 1.0 ); }' }));
    beam.position.set(8, height(8, 1.2) + 5.42, 1.2); scene.add(beam); anim.push((dt) => { beam.rotation.y += dt * 0.6; });
    for (const [x, z, r] of [[-6.5, 10.6, 0.15], [1.5, 11.0, -0.1], [15.6, 8.2, 0.8]]) { const b = prop('nordsee/buhne'); b.position.set(x, w.sea.y, z); b.rotation.y = r; scene.add(b); }
    const boats = [[21, 15, 0.05, 0], [30, 24, -0.032, 2.4]].map(([rx, rz, v, o]) => { const b = prop('nordsee/kutter'); b.scale.setScalar(1.15); scene.add(b); return { b, rx, rz, v, o }; });
    anim.push((dt, t) => { for (const { b, rx, rz, v, o } of boats) { const a = t * v + o; b.position.set(Math.cos(a) * rx, w.sea.y + 0.12 + Math.sin(t * 1.3 + o) * 0.05, Math.sin(a) * rz); b.rotation.set(Math.sin(t * 1.1 + o) * 0.05, Math.atan2(-Math.cos(a) * rz * Math.sign(v), -Math.sin(a) * rx * Math.sign(v)), Math.sin(t * 0.9) * 0.03); } });
  },

  burg({ scene, height, spots, carpet, keep, anim }) {
    keep([7.4, 3.6, 2]);
    scene.add(...mixed(['burg/eiche1', 'burg/eiche2'], spots(17, { tall: true, min: 1.8, lo: 0.85, hi: 1.25, test: (x, z) => Math.hypot(x, z) > 6.7 }), wind), crowd('burg/busch', spots(20, { min: 1.35, lo: 0.8, hi: 1.25, test: (x, z) => Math.hypot(x, z) > 6.2 }), wind), crowd('burg/steine', spots(15, { min: 1.3, lo: 0.7, hi: 1.25, test: (x, z) => Math.hypot(x, z) > 5.8 })),
      extra('burg/gras', carpet(560, { lo: 0.55, hi: 1.2, test: (x, z) => Math.abs(x) > 4.6 || Math.abs(z) > 4.6 })));
    const y = height(3.4, 0) - 0.3, castle = prop('burg/burg'); castle.position.y = y; scene.add(castle);
    const kat = prop('burg/katapult'); kat.position.set(7.4, height(7.4, 3.6), 3.6); kat.rotation.y = -0.7; scene.add(kat);
    scene.add(crowd('burg/zelt_rot', spots(3, { tall: true, min: 2, face: true, test: (x, z) => z > 3 })), crowd('burg/zelt_gelb', spots(3, { tall: true, min: 2, face: true, test: (x, z) => z > 3 })));
    for (const x of [-1.36, 1.36]) {
      const h = prop('burg/fackel'); h.position.set(x, y + 2.25, 3.55); h.rotation.x = 0.25; scene.add(h);
      const f = new THREE.PointLight('#ff8f35', 16, 7); f.position.set(x, y + 2.5, 3.75); scene.add(f);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 10, 4).translate(0, 0.2, 0), new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false })); fl.position.set(x, y + 2.32, 3.58); scene.add(fl);
      anim.push((dt, t) => { const k = 0.85 + Math.sin(t * 13 + x * 5) * 0.1 + Math.sin(t * 23 + x) * 0.07; f.intensity = 16 * k; fl.scale.set(1, k * 1.1, 1); fl.rotation.z = Math.sin(t * 9 + x) * 0.1; });
    }
  },

  alpen({ scene, height, spots, carpet, keep, anim, board }) {
    keep([-3.4, 3.2, 2.2]);
    const high = (x, z) => height(x, z) > 1.6, tree = { tall: true, min: 1.55, lo: 0.75, hi: 1.3 };
    scene.add(...mixed(['alpen/schneetanne1', 'alpen/schneetanne2'], spots(26, { ...tree, test: high }), wind), ...mixed(['alpen/tanne1', 'alpen/tanne2'], spots(26, { ...tree, test: (x, z) => !high(x, z) }), wind), crowd('alpen/steine', spots(18, { min: 1.3, lo: 0.7, hi: 1.4 })));
    scene.add(crowd('alpen/kuh', spots(6, { min: 1.4, lo: 0.95, hi: 1.1, test: (x, z) => height(x, z) < 1.3 })));
    const meadow = (x, z) => height(x, z) < 1.25;
    scene.add(extra('alpen/gras', carpet(380, { lo: 0.5, hi: 1.1, test: meadow })), extra('alpen/enzian', carpet(50, { min: 1.2, test: meadow })));
    const hut = prop('alpen/huette'); hut.position.set(-3.4, height(-3.4, 3.2) - 0.15, 3.2); hut.rotation.y = 0.35; scene.add(hut);
    const peak = prop('alpen/gipfel', { shadow: false }); peak.position.set(2, 0.4, -16); scene.add(peak);
    // Skilift über dem Abzweig
    const c = board.curves[1], at = (f) => c[Math.min(c.length - 1, Math.floor(f * (c.length - 1)))];
    scene.add(crowd('alpen/liftmast', [0.1, 0.5, 0.92].map((f) => { const [x, y, z] = at(f); return { x: x + 1.25, y, z }; })));
    const rope = [0.02, 0.1, 0.3, 0.5, 0.7, 0.92, 0.99].map((f, i) => { const [x, y, z] = at(f); return new THREE.Vector3(x + 1.25, y + 2.66 - (i % 2 ? 0 : 0.12), z); }), curve = new THREE.CatmullRomCurve3(rope);
    for (const s of [-0.42, 0.42]) { const r = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.016, 5).translate(s, 0, 0), new THREE.MeshStandardMaterial({ color: '#3a4048', roughness: 0.5 })); scene.add(r); }
    for (const o of [0, 0.33, 0.66]) for (const s of [-1, 1]) {
      const g = prop('alpen/gondel'); scene.add(g);
      anim.push((dt, t) => { const f = (t * 0.05 + o + (s > 0 ? 0.16 : 0)) % 1; curve.getPoint(s > 0 ? f : 1 - f, g.position); g.position.x += s * 0.42; g.position.y -= 0.96; g.rotation.x = Math.sin(t * 1.4 + o * 9) * 0.04; });
    }
  },

  weltraum({ scene, rand, anim }) {
    const planet = (id, r, x, y, z, air, ring) => {
      const g = new THREE.Group(), b = prop(`weltraum/${id}`, { shadow: false }); b.scale.setScalar(r); b.receiveShadow = false; g.add(b, atmosphere(r, air));
      if (ring) { const q = prop('weltraum/ring', { shadow: false }); q.scale.setScalar(r); q.receiveShadow = false; g.add(q); g.rotation.set(0.42, 0, 0.22); }
      g.position.set(x, y, z); scene.add(g); anim.push((dt) => { b.rotation.y += dt * 0.05; });
    };
    planet('planet_gas', 4.5, -13, -7, -17, '#d98a50', true); planet('planet_eis', 2.6, 17, -4, -14, '#4fb8c4'); planet('planet_fels', 1.8, -19, -3, 3, '#b0607a'); planet('planet_blau', 3.4, 14, -9, 10, '#4a90e0');
    const pl = []; for (let i = 0; i < 30; i++) { const a = rand() * 6.283, r = 15 + rand() * 10; pl.push({ x: Math.cos(a) * r, y: rand() * 7 - 5, z: Math.sin(a) * r * 0.8, r: rand() * 6, s: 0.4 + rand() ** 2 * 1.4 }); }
    scene.add(...mixed(['weltraum/asteroid1', 'weltraum/asteroid2'], pl, { shadow: false }));
    const rocket = prop('weltraum/rakete'); rocket.position.set(-5.5, 1.2, 1); scene.add(rocket); anim.push((dt, t) => { rocket.position.y = 1.2 + Math.sin(t * 0.8) * 0.25; });
    const sat = prop('weltraum/satellit'); scene.add(sat); anim.push((dt, t) => { sat.position.set(Math.cos(t * 0.13) * 11, 6.5, Math.sin(t * 0.13) * 9 - 2); sat.rotation.y += dt * 0.25; sat.rotation.z = 0.3; });
  },
};
