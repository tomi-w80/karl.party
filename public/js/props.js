// Ausstattung der Welten mit den Modellen aus Blender (gebaut in tools/blender/modelle.py).
import * as THREE from '/vendor/three.module.js';
import { geo, part, model, prop, crowd, calm } from './stage.js';
import { windMat, ghostMat, atmosphere, flagMat, FIELD } from './shaders.js';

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

/** Lichterkette zwischen Masten: ein Kabel und viele kleine Glühbirnen. */
function bulbs(scene, runs, colors = ['#ffd98a', '#ff8f7a', '#ffe9b8', '#8fd0ff', '#ffd98a', '#a8f0b8']) {
  const at = [], cord = new THREE.MeshBasicMaterial({ color: '#2b2433' });
  for (const [a, b, sag = 0.5] of runs) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.max(4, Math.round(A.distanceTo(B) / 0.42));
    const pts = Array.from({ length: n + 1 }, (_, i) => { const p = A.clone().lerp(B, i / n); p.y -= Math.sin((i / n) * PI) * sag; return p; });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.012, 3), cord)); at.push(...pts.slice(1, -1));
  }
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), at.length), d = new THREE.Object3D(), c = new THREE.Color();
  at.forEach((p, i) => { d.position.copy(p); d.position.y -= 0.07; d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(colors[i % colors.length])); });
  m.computeBoundingSphere(); scene.add(m); return m;
}
/** Weicher Lichtschein als Textur. */
export function glowMap() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
/** Weiche Schatten unter Dingen, die außerhalb der Schattenkarte stehen. */
function blobs(scene, y, list) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: glowMap(), color: '#2a1408', transparent: true, opacity: 0.62, depthWrite: false }), list.length), d = new THREE.Object3D();
  list.forEach(([x, z, a, b = a, r = 0], i) => { d.position.set(x + 0.25 * Math.min(a, 3), y + 0.03, z - 0.2 * Math.min(b, 3)); d.rotation.set(0, r, 0); d.scale.set(a, 1, b); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.computeBoundingSphere(); m.renderOrder = 1; scene.add(m);
}
/** Warme Lichtflecken am Boden: viel billiger als echte Lampen. */
function pools(scene, places, r = 2.2, color = '#ffb765') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.4, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, blending: THREE.AdditiveBlending }), places.length), d = new THREE.Object3D();
  places.forEach((p, i) => { d.position.set(p.x, p.y + 0.06, p.z); d.scale.setScalar(r); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.computeBoundingSphere(); m.renderOrder = 1; scene.add(m);
}

/** Schmetterlinge oder Vögel: zwei Flügelscharen, die an gemeinsamen Rümpfen schlagen. */
function flock(scene, anim, { n, colors, size = 0.2, speed = 1, beat = 9, height, home, reach = 1.6, glide = 0 }) {
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute(glide ? [0, 0, -0.28, 0, 0, 0.3, 0.75, 0.1, 0.02, 0.75, 0.1, 0.02, 0, 0, 0.3, 0.7, 0.1, 0.2, 0.75, 0.1, 0.02, 0.7, 0.1, 0.2, 1.7, 0, 0.32] : [0, 0, -0.1, 0.9, 0, -0.75, 1, 0, 0, 0, 0, -0.1, 1, 0, 0, 0, 0, 0.1, 0, 0, 0.1, 0.75, 0, 0.05, 0.65, 0, 0.75], 3)); wing.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), set = [1, -1].map(() => { const m = new THREE.InstancedMesh(wing, mat, n); m.frustumCulled = false; scene.add(m); return m; }), c = new THREE.Color(), d = new THREE.Object3D();
  const list = Array.from({ length: n }, (_, i) => { set.forEach((m) => m.setColorAt(i, c.set(colors[i % colors.length]))); const [x, z] = home(i); return { x, z, o: i * 2.7 }; });
  anim.push((dt, t) => { list.forEach((q, i) => {
    const a = t * speed * (0.8 + (i % 3) * 0.2) + q.o, x = q.x + Math.cos(a) * reach + Math.sin(a * 2.3) * reach * 0.3, z = q.z + Math.sin(a) * reach * 0.8, vx = -Math.sin(a), vz = Math.cos(a) * 0.8, flap = glide ? Math.sin(t * beat + q.o) * 0.35 * (0.5 + 0.5 * Math.sin(t * 0.7 + q.o)) + 0.12 : Math.sin(t * beat + q.o * 3) * 1.05;
    set.forEach((m, k) => { d.position.set(x, height(x, z) + Math.sin(a * 1.7) * 0.35 + (glide ? i % 3 : 0), z); d.rotation.set(0, Math.atan2(-vx, -vz), 0); d.scale.set(k ? -size : size, size, size); d.rotateZ(k ? -flap : flap); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
  }); set.forEach((m) => { m.instanceMatrix.needsUpdate = true; }); });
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
    const bunt = spots(7, { min: 1.3 }); if (bunt.length) flock(scene, anim, { n: 14, colors: ['#ffd24a', '#ff8a3a', '#ffffff', '#6fb8ff', '#ff9ac8'], size: 0.17, speed: 0.55, beat: 13, home: (i) => [bunt[i % bunt.length].x, bunt[i % bunt.length].z], height: (x, z) => height(x, z) + 1.15 });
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
    flock(scene, anim, { n: 7, colors: ['#ffffff', '#f2f4f6'], size: 0.5, speed: 0.16, beat: 5, glide: 1, reach: 8, home: (i) => [i % 2 ? 6 : -6, i % 3 ? 2 : -5], height: () => 6.2 });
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
    // Wehende Fahnen auf den Türmen
    const cloth = new THREE.PlaneGeometry(0.95, 0.42, 14, 4).translate(0.475, 0, 0), gold = flagMat({ color: '#e0a92c' }), red = flagMat({ color: '#b3262e' });
    for (const [x, z, h] of [[-3.6, 3, 4], [3.6, 3, 4], [-3.6, -3.4, 5], [3.6, -3.4, 5]]) { const f = new THREE.Mesh(cloth, h > 4 ? gold : red); f.position.set(x + 0.02, y + h + 3.02, z); f.castShadow = true; scene.add(f); }
    flock(scene, anim, { n: 5, colors: ['#3a3440'], size: 0.3, speed: 0.25, beat: 7, glide: 1, reach: 5, home: () => [0, 0], height: () => 11 });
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
    flock(scene, anim, { n: 5, colors: ['#2c2f3a'], size: 0.32, speed: 0.2, beat: 6, glide: 1, reach: 7, home: (i) => [i % 2 ? 5 : -5, -3], height: () => 7.5 });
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

  jahrmarkt({ scene, rand, height, spots, carpet, keep, anim, board, w }) {
    const N = board.nodes, free = (n, r) => { // freier Platz neben einem Feld
      let best = -1, out; for (let k = 0; k < 24; k++) { const a = (k / 24) * PI * 2, x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r, d = Math.min(3, ...N.filter((o) => o !== n).map((o) => Math.hypot(o.x - x, o.z - z))) - Math.max(0, Math.sin(a)) * 0.5; if (d > best) { best = d; out = [x, z]; } } return out;
    };
    const fix = [[-6, 0.8, 2.7], [4.6, 3.6, 1.7], [1.5, 2.6, 1.5], [1.9, -1.2, 1.5], [-4.4, -3, 1.5], [6.6, -4.2, 1.7]];
    const rides = N.filter((n) => n.ride).map((n) => ({ n, at: free(n, 1.75) })), lamps = N.filter((n, i) => i % 4 === 1 && !n.ride).map((n) => free(n, 1.35));
    keep(...fix, ...rides.map((q) => [...q.at, 1.2]), ...lamps.map((q) => [...q, 0.8]));
    const put = (id, x, z, r = 0, o) => { const m = prop(`jahrmarkt/${id}`, o); m.position.set(x, height(x, z), z); m.rotation.y = r; scene.add(m); return m; };
    // Fahrgeschäfte
    const karussell = put('karussell', -6, 0.8); anim.push((dt) => { karussell.rotation.y += dt * 0.5; });
    put('zelt', 4.6, 3.6).scale.setScalar(1.45); put('zelt', 6.6, -4.2, 1).scale.setScalar(1.3);
    put('bude_zucker', 1.5, 2.6, -0.5); put('bude_lose', 1.9, -1.2, -0.35); put('bude_dosen', -4.4, -3, 0.25);
    const wheel = new THREE.Group(), rim = prop('jahrmarkt/riesenrad_rad'); wheel.add(prop('jahrmarkt/riesenrad_gestell'), rim); rim.position.y = 5.5; wheel.position.set(-3.5, w.sea.y, -14.2); wheel.scale.setScalar(1.3); scene.add(wheel);
    const cabins = Array.from({ length: 10 }, (_, i) => { const g = prop(`jahrmarkt/gondel_${['rot', 'gelb', 'blau'][i % 3]}`); wheel.add(g); return g; });
    anim.push((dt, t) => { rim.rotation.z += dt * 0.16; cabins.forEach((g, i) => { const a = rim.rotation.z + ((i + 0.5) / 10) * PI * 2; g.position.set(Math.cos(a) * 4.1, 5.5 + Math.sin(a) * 4.1, 0); g.rotation.z = Math.sin(t * 1.3 + i) * 0.05; }); });
    // Achterbahn hinter dem Platz
    const y = w.sea.y, line = new THREE.CatmullRomCurve3([[4, 1.2, -13], [9, 1.4, -13.2], [14, 5.6, -13], [18, 2, -9], [19, 0.9, -2], [20.5, 3.4, 4], [23.5, 1.6, 0], [22.5, 3.6, -9], [18, 6.6, -16], [11, 2.2, -17.6], [6, 4.4, -17.4], [2.6, 1.6, -15.6]].map(([a, b, c]) => new THREE.Vector3(a, y + b, c)), true);
    const steel = new THREE.MeshStandardMaterial({ color: '#e6ded2', roughness: 0.4, metalness: 0.2 }), wood = new THREE.MeshStandardMaterial({ color: '#c9333a', roughness: 0.6 });
    const off = (f, k) => { const p = line.getPointAt(f % 1), t = line.getTangentAt(f % 1); return p.add(new THREE.Vector3(-t.z, 0, t.x).normalize().multiplyScalar(k)); };
    for (const k of [-0.24, 0.24]) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 110 }, (_, i) => off(i / 110, k)), true), 260, 0.05, 5, true), steel));
    const d = new THREE.Object3D(), ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.06, 0.1), wood, 150), legs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 1, 6).translate(0, -0.5, 0), steel, 34);
    for (let i = 0; i < 150; i++) { const f = i / 150, t = line.getTangentAt(f); d.position.copy(line.getPointAt(f)); d.position.y -= 0.06; d.rotation.set(0, Math.atan2(t.x, t.z), 0); d.scale.set(1, 1, 1); d.updateMatrix(); ties.setMatrixAt(i, d.matrix); }
    for (let i = 0; i < 34; i++) { d.position.copy(line.getPointAt(i / 34)); d.position.y -= 0.08; d.rotation.set(0, 0, 0); d.scale.set(1, d.position.y - y + 0.2, 1); d.updateMatrix(); legs.setMatrixAt(i, d.matrix); }
    for (const m of [ties, legs]) { m.computeBoundingSphere(); scene.add(m); }
    const train = Array.from({ length: 4 }, () => { const m = prop('jahrmarkt/wagen'); m.scale.setScalar(1.15); scene.add(m); return m; }); let run = 0, v = 0.05;
    anim.push((dt) => { // bergab schneller, bergauf langsamer
      const slope = line.getTangentAt(run % 1).y; v += (0.055 - slope * 0.045 - v) * Math.min(1, dt * 1.5); run = (run + dt * v) % 1;
      train.forEach((m, i) => { const f = (run - i * 0.0155 + 1) % 1, p = line.getPointAt(f); m.position.copy(p); m.lookAt(p.add(line.getTangentAt(f))); });
    });
    // An den Ereignisfeldern steht, was einen dort erwartet
    for (const { n, at: [x, z] } of rides) {
      if (n.ride === 'rad') { const s = 0.82, a = put('gluecksrad_fuss', x, z), b = prop('jahrmarkt/gluecksrad'); a.scale.setScalar(s); b.scale.setScalar(s); b.position.set(x, a.position.y + 1.7 * s, z + 0.1); scene.add(b); anim.push((dt, t) => { b.rotation.z -= dt * (0.4 + Math.max(0, Math.sin(t * 0.6 + n.id)) * 3); }); } else {
        const a = put('wagen', x, z, Math.atan2(n.x - x, n.z - z) + PI / 2); a.position.y += 0.12; a.scale.setScalar(1.15);
        const r = model([-0.25, 0.25].map((k) => part(geo.box, '#e6ded2', [k, 0.06, 0], [0.07, 0.09, 2.1])).concat([-0.8, -0.3, 0.3, 0.8].map((k) => part(geo.box, '#c9333a', [0, 0.02, k], [0.66, 0.06, 0.12])))); r.position.set(x, height(x, z), z); r.rotation.y = a.rotation.y; scene.add(r);
      }
    }
    // Laternen, Lichterketten, Lichtflecken
    const post = lamps.map(([x, z], i) => ({ x, y: height(x, z), z, r: i * 0.8 })); scene.add(crowd('jahrmarkt/laterne', post));
    const top = (x, z, h) => [x, height(x, z) + h, z], runs = [[top(1.5, 2.6, 2.95), top(1.9, -1.2, 2.95), 0.35], [top(-6, 0.8, 3.7), top(-4.4, -3, 2.8), 0.6], [top(4.6, 3.6, 2.9), top(1.5, 2.6, 2.95), 0.4], [top(6.6, -4.2, 2.6), top(1.9, -1.2, 2.95), 0.6]];
    for (let i = 0; i < post.length; i++) { const a = post[i], b = post[(i + 1) % post.length]; if (Math.hypot(a.x - b.x, a.z - b.z) < 8.5) runs.push([[a.x, a.y + 2.2, a.z], [b.x, b.y + 2.2, b.z], 0.5]); }
    const lit = bulbs(scene, runs), base = new THREE.Color(); if (!calm) anim.push((dt, t) => { base.setScalar(0.9 + Math.sin(t * 2.2) * 0.1); lit.material.color.copy(base); });
    pools(scene, [...post, ...fix.slice(2, 5).map(([x, z]) => ({ x: x - 0.4, y: height(x - 0.4, z + 1), z: z + 1 }))]);
    for (const [x, z, h, c, p] of [[-6, 0.8, 4.6, '#ffb060', 34], [1.2, 1, 3.4, '#ff9d70', 26]]) { const l = new THREE.PointLight(c, p, 9); l.position.set(x, height(x, z) + h, z + 1.6); scene.add(l); }
    // Grün und Umgebung
    scene.add(crowd('jahrmarkt/baum1', spots(9, { tall: true, min: 1.8, lo: 0.8, hi: 1.1 }), wind), crowd('jahrmarkt/busch', spots(16, { min: 1.35, lo: 0.8, hi: 1.2 }), wind), crowd('jahrmarkt/ballons', spots(6, { tall: true, min: 1.7, lo: 0.95, hi: 1.15 }), wind), extra('jahrmarkt/gras', carpet(380, { lo: 0.55, hi: 1.1 })));
    const town = []; for (let i = 0; i < 90 && town.length < 54; i++) { const a = rand() * PI * 2, r = 27 + rand() * 24, x = Math.cos(a) * r, z = Math.sin(a) * r; if (town.every((q) => Math.hypot(q.x - x, q.z - z) > 4.2)) town.push({ x, y, z, r: Math.round(rand() * 3) * PI / 2 + 0.3, s: rand.range(1.1, 1.6) }); }
    scene.add(...mixed(['jahrmarkt/haus1', 'jahrmarkt/haus2'], town, { shadow: false }), crowd('jahrmarkt/baum1', Array.from({ length: 14 }, () => { const a = rand() * PI * 2, r = 22 + rand() * 16; return { x: Math.cos(a) * r * 1.1, y, z: Math.sin(a) * r, r: a * 9, s: rand.range(1, 1.5) }; }), { ...wind, shadow: false }));
  },

  geister({ scene, rand, height, spots, carpet, keep, anim, board, w, doors }) {
    const N = board.nodes, put = (id, x, z, r = 0, s = 1) => { const m = prop(`geister/${id}`); m.position.set(x, height(x, z), z); m.rotation.y = r; m.scale.setScalar(s); scene.add(m); return m; };
    const free = (n, r) => { let best = -1, out; for (let k = 0; k < 24; k++) { const a = (k / 24) * PI * 2, x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r, d = Math.min(3, ...N.filter((o) => o !== n).map((o) => Math.hypot(o.x - x, o.z - z))); if (d > best) { best = d; out = [x, z]; } } return out; };
    // Das Schloss ragt hinter der Insel aus dem Nebel
    const castle = prop('geister/schloss'); castle.scale.setScalar(1.3); castle.position.set(-0.5, w.sea.y + 1.2, -15.2); scene.add(castle);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: '#f4f1dc', fog: false, toneMapped: false })), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#9fb2ff', transparent: true, opacity: 0.55, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    moon.position.set(-34, 30, -95); moon.lookAt(0, 0, 0); glow.position.copy(moon.position); glow.scale.setScalar(58); scene.add(glow, moon);
    // Geheimgänge: Torbogen am Eingang, das Bücherregal darin fährt auf und zu
    const gates = board.world.branches.map((b, i) => {
      const a = N.find((n) => n.next.some((id) => N[id].branch === i)), c = N[a.next.find((id) => N[id].branch === i)], f = 0.5, x = a.x + (c.x - a.x) * f, z = a.z + (c.z - a.z) * f, r = Math.atan2(a.x - c.x, a.z - c.z);
      put('tor', x, z, r, 1.22); const d = put('regal', x, z, r, 1.2), y = d.position.y; doors.push({ branch: b.secret, open: false });
      const q = doors[i]; let k = 0; anim.push((dt) => { k += Math.sign((q.open ? 1 : 0) - k) * Math.min(Math.abs((q.open ? 1 : 0) - k), dt * 0.7); d.position.y = y - k * 2.9; d.position.x = x + (k > 0 && k < 1 && !calm ? Math.sin(k * 90) * 0.02 : 0); d.visible = k < 1; }); return [x, z, 1.6];
    });
    const lamps = N.filter((n, i) => i % 4 === 2).map((n) => free(n, 1.35)), candles = N.filter((n, i) => i % 5 === 0 && i).map((n) => free(n, 1.3));
    const crypt = [8.4, 1.6], yard = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) yard.push([-1.9 + i * 1.35 + (k % 2) * 0.35, -2.4 + k * 2.1, 0.8]);
    keep([...crypt, 2.2], ...gates, ...yard, ...lamps.map((q) => [...q, 0.8]), ...candles.map((q) => [...q, 0.7]));
    put('gruft', ...crypt, -0.35, 1.05);
    const at = ([x, z], i, s = 1) => ({ x, y: height(x, z), z, r: Math.sin(i * 7.3) * 0.25, s });
    ['grab1', 'grab2', 'grab3'].forEach((id, k) => scene.add(crowd(`geister/${id}`, yard.filter((_, i) => i % 3 === k).map((q, i) => at(q, i + k, 1.05)))));
    scene.add(crowd('geister/zaun', [-1.8, 0.2, 2.2].map((x) => ({ x: x + 0.1, y: height(x, -4) - 0.05, z: -4, r: 0 }))));
    scene.add(crowd('geister/kandelaber', lamps.map((q, i) => at(q, i))), crowd('geister/kerzen', candles.map((q, i) => at(q, i, 1.1))));
    pools(scene, [...lamps, ...candles].map((q, i) => at(q, i)), 2.3, '#ff9c45');
    pools(scene, [at([crypt[0] - 0.5, crypt[1] + 1.7], 0)], 2.4, '#4fe0a8');
    const l = new THREE.PointLight('#ffa050', 20, 9); l.position.set(0.3, height(0.3, 1) + 2.6, 3.2); scene.add(l); if (!calm) anim.push((dt, t) => { l.intensity = 20 * (0.86 + Math.sin(t * 11) * 0.08 + Math.sin(t * 19) * 0.06); });
    // Bewuchs
    scene.add(...mixed(['geister/kahl1', 'geister/kahl2'], spots(15, { tall: true, min: 1.8, lo: 0.85, hi: 1.25 })), crowd('geister/kuerbis', spots(11, { min: 1.35, lo: 0.8, hi: 1.25, face: true })), crowd('geister/busch', spots(15, { min: 1.35, lo: 0.75, hi: 1.15 }), wind), crowd('geister/steine', spots(12, { min: 1.3, lo: 0.6, hi: 1.1 })), extra('geister/gras', carpet(480, { lo: 0.55, hi: 1.15 })));
    // Gespenster ziehen ihre Runden, Fledermäuse kreisen um die Türme
    [[-1, -0.5, 3.4, 2.4, 0.23], [7.5, 0.5, 2.6, 3, -0.19], [-8.5, 1.5, 1.6, 2.6, 0.27]].forEach(([x, z, a, b, v], i) => {
      const g = prop('geister/gespenst', { material: ghostMat, shadow: false }); g.scale.setScalar(0.9); scene.add(g);
      anim.push((dt, t) => { const f = t * v + i * 2; g.position.set(x + Math.cos(f) * a, 2.5 + Math.sin(t * 1.1 + i) * 0.3 + i * 0.1, z + Math.sin(f) * b); g.rotation.y = Math.sin(t * 0.5 + i) * 0.6; });
    });
    const bats = Array.from({ length: 7 }, () => { const m = prop('geister/fledermaus', { shadow: false }); scene.add(m); return m; });
    anim.push((dt, t) => bats.forEach((m, i) => { const f = t * (0.5 + (i % 3) * 0.12) + i * 1.9, r = 4.5 + (i % 4) * 1.6; m.position.set(-0.5 + Math.cos(f) * r, 9 + Math.sin(t * 0.7 + i * 2) * 2.2, -13 + Math.sin(f) * r * 0.55); m.rotation.y = -f; m.scale.set(1.3, 1.3 * Math.sin(t * 13 + i * 2), 1.3); }));
  },

  weltraum({ scene, rand, anim }) {
    const planet = (id, r, x, y, z, air, ring) => {
      const g = new THREE.Group(), b = prop(`weltraum/${id}`, { shadow: false }); b.scale.setScalar(r); b.receiveShadow = false; g.add(b, atmosphere(r, air));
      if (ring) { const q = prop('weltraum/ring', { shadow: false }); q.scale.setScalar(r); q.receiveShadow = false; g.add(q); g.rotation.set(0.42, 0, 0.22); }
      const R = Math.hypot(x, z) + 1.5, a0 = Math.atan2(z, x); scene.add(g); anim.push((dt, t) => { const a = a0 + t * 0.011 * (14 / R); g.position.set(Math.cos(a) * R, y, Math.sin(a) * R * 0.92); b.rotation.y += dt * 0.05; });
    };
    planet('planet_gas', 4.5, -13, -7, -17, '#d98a50', true); planet('planet_eis', 2.6, 17, -4, -14, '#4fb8c4'); planet('planet_fels', 1.8, -19, -3, 3, '#b0607a'); planet('planet_blau', 3.4, 14, -9, 10, '#4a90e0');
    const pl = []; for (let i = 0; i < 30; i++) { const a = rand() * 6.283, r = 15 + rand() * 10; pl.push({ x: Math.cos(a) * r, y: rand() * 7 - 5, z: Math.sin(a) * r * 0.8, r: rand() * 6, s: 0.4 + rand() ** 2 * 1.4 }); }
    scene.add(...mixed(['weltraum/asteroid1', 'weltraum/asteroid2'], pl, { shadow: false }));
    const rocket = prop('weltraum/rakete'); rocket.position.set(-5.5, 1.2, 1); scene.add(rocket); anim.push((dt, t) => { rocket.position.y = 1.2 + Math.sin(t * 0.8) * 0.25; });
    const sat = prop('weltraum/satellit'); scene.add(sat); anim.push((dt, t) => { sat.position.set(Math.cos(t * 0.13) * 11, 6.5, Math.sin(t * 0.13) * 9 - 2); sat.rotation.y += dt * 0.25; sat.rotation.z = 0.3; });
  },

  dino({ scene, rand, height, spots, carpet, keep, anim, board, w }) {
    const put = (id, x, z, r = 0, k = 1, o) => { const m = prop(`dino/${id}`, o); m.position.set(x, height(x, z), z); m.rotation.y = r; m.scale.setScalar(k); scene.add(m); return m; };
    const rex = [5.6, 0.4], long = [-6.4, 0.6], tri = [3.2, 4.2], nests = [[8.2, 2.6], [-4.4, 4.6]], bones = [3.4, -3.6];
    keep([...rex, 2.5], [5.9, 3, 1.7], [...long, 2.6], [-6.4, 3.4, 1.7], [...tri, 1.7], [...bones, 1.5], ...nests.map((q) => [...q, 1.1]));
    // Der Vulkan hinter der Insel raucht vor sich hin
    const C = [1.5, w.sea.y, -25.5], K = 1.35, vol = prop('dino/vulkan', { shadow: false }); vol.position.set(...C); vol.scale.setScalar(K); scene.add(vol); board.crater = [C[0], C[1] + 5.4 * K, C[2]];
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ff6a22', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(C[0], board.crater[1] + 0.8, C[2] + 1.5); glow.scale.setScalar(9); glow.renderOrder = 3; scene.add(glow);
    const sm = glowMap(), puffs = Array.from({ length: 11 }, (_, i) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: sm, color: '#6b5f63', transparent: true, depthWrite: false })); p.renderOrder = 2; scene.add(p); return { p, o: i / 11 }; });
    let wild = 0; board.rage = () => { wild = 4.5; };
    anim.push((dt, t) => { wild = Math.max(0, wild - dt); const hot = Math.min(1, wild); glow.material.opacity = 0.5 + Math.sin(t * 1.7) * 0.1 + hot * 0.5; glow.scale.setScalar(9 + hot * 9);
      for (const q of puffs) { const f = (q.o + t * 0.035) % 1; q.p.position.set(board.crater[0] + f * 7 + Math.sin(f * 9 + q.o * 20) * 0.7, board.crater[1] + f * 12, board.crater[2]); q.p.scale.setScalar(3 + f * 9 + hot * 2); q.p.material.opacity = Math.min(1, f * 6) * (1 - f) * (0.55 + hot * 0.35); q.p.material.color.setRGB(0.2 + (1 - f) ** 6 * 0.7, 0.16 + (1 - f) ** 6 * 0.2, 0.17); } });
    // Saurier
    const a = put('trex', ...rex, 0.5, 1.05), b = put('langhals', ...long, 0.75, 1.1), c = put('dreihorn', ...tri, -0.6, 1.05), y0 = [a, b, c].map((m) => m.position.y);
    anim.push((dt, t) => { const roar = Math.max(0, Math.sin(t * 0.45)) ** 12; a.rotation.set(-roar * 0.16, 0.5 + Math.sin(t * 0.37) * 0.35, 0); a.position.y = y0[0] + Math.abs(Math.sin(t * 1.3)) * 0.03; b.rotation.set(Math.sin(t * 0.5) * 0.025, 0.75 + Math.sin(t * 0.21) * 0.16, Math.sin(t * 0.33) * 0.02); c.rotation.set(Math.max(0, Math.sin(t * 0.8)) * 0.07, -0.6 + Math.sin(t * 0.29) * 0.2, 0); });
    nests.forEach(([x, z], i) => put('nest', x, z, i * 2, 1.05)); put('gerippe', ...bones, 1.2, 1.1);
    const fly = [[0, 0, 11, 0.16, 9], [3, -6, 8, -0.2, 7.4]].map(([x, z, r, v, h], i) => { const g = new THREE.Group(), wings = [1, -1].map((s) => { const m = prop('dino/ptero_fluegel'); m.scale.x = s; g.add(m); return m; }); g.add(prop('dino/ptero')); g.scale.setScalar(0.95); scene.add(g); return { g, wings, x, z, r, v, h, o: i * 2.6 }; });
    anim.push((dt, t) => { for (const q of fly) { const f = t * q.v + q.o, k = Math.sin(t * 5 + q.o) * (0.25 + 0.25 * Math.sin(t * 0.6 + q.o)); q.g.position.set(q.x + Math.cos(f) * q.r, q.h + Math.sin(t * 0.5 + q.o) * 0.6, q.z + Math.sin(f) * q.r * 0.75); q.g.rotation.y = Math.atan2(-Math.sin(f) * Math.sign(q.v), Math.cos(f) * 0.75 * Math.sign(q.v)); q.g.rotation.z = -0.22 * Math.sign(q.v); q.wings[0].rotation.z = k; q.wings[1].rotation.z = -k; } });
    // Urwald
    scene.add(...mixed(['dino/farnbaum1', 'dino/farnbaum2'], spots(17, { tall: true, min: 1.8, lo: 0.85, hi: 1.25 }), wind), crowd('dino/urbaum', spots(8, { tall: true, min: 1.9, lo: 0.85, hi: 1.15 }), wind), ...mixed(['dino/farn', 'dino/farn2'], spots(30, { min: 1.3, lo: 0.7, hi: 1.25 }), wind), crowd('dino/busch', spots(14, { min: 1.35, lo: 0.75, hi: 1.15 }), wind), crowd('dino/steine', spots(13, { min: 1.3, lo: 0.6, hi: 1.25 })),
      extra('dino/gras', carpet(460, { lo: 0.55, hi: 1.2 })), extra('dino/farn2', carpet(46, { min: 1.25, lo: 0.35, hi: 0.6 })));
    const bunt = spots(5, { min: 1.3 }); if (bunt.length) flock(scene, anim, { n: 8, colors: ['#ff5a3a', '#ffd24a', '#5ad8ff'], size: 0.24, speed: 0.6, beat: 16, home: (i) => [bunt[i % bunt.length].x, bunt[i % bunt.length].z], height: (x, z) => height(x, z) + 1.3 });
  },

  kueche({ scene, rand, height, spots, carpet, keep, anim, board, w }) {
    const Y = w.sea.y, put = (id, x, z, r = 0, k = 1, y = height(x, z), o) => { const m = prop(`kueche/${id}`, o); m.position.set(x, y, z); m.rotation.y = r; m.scale.setScalar(k); scene.add(m); return m; }, far = (id, x, z, r, k = 1) => put(id, x, z, r, k, Y, { shadow: false });
    const TO = [-4.4, 0.2], cake = [8, 3.4], cup = [7.2, -3.6], board1 = [-7.6, 4.6], jam = [-0.2, 3.9], roll = [-0.6, -4.2], salt = [0.2, -0.6], herbs = [[-8.4, -4], [6.6, 0.2], [-1.2, 1.7]];
    keep([...TO, 3], [cake[0], cake[1], 1.9], [...cup, 1.6], [...board1, 2.2], [...jam, 1.1], [...roll, 1.3], [roll[0] - 1.6, roll[1], 1.2], [roll[0] + 1.6, roll[1], 1.2], [...salt, 1.3], ...herbs.map((q) => [...q, 1.1]));
    // Der Toaster: Hebel, Glut und ein Hüpfer beim Auswerfen
    const y0 = height(...TO) + 0.02, g = new THREE.Group(), body = prop('kueche/toaster'), lever = prop('kueche/hebel'); lever.position.set(1.72, 1.72, 0); g.add(body, lever); g.position.set(TO[0], y0, TO[1]); g.rotation.y = 0.3; scene.add(g);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#ff7a2a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(0, 2.5, 0.2); glow.scale.set(4.2, 2.4, 1); glow.renderOrder = 3; g.add(glow);
    board.toaster = { slot: new THREE.Vector3(TO[0], y0 + 2.2, TO[1]),
      druck(k, e) { lever.position.y = 1.72 - k * 0.92; glow.material.opacity = k * (0.55 + (calm ? 0 : Math.sin(e * 60) * 0.12)); g.position.x = TO[0] + (calm ? 0 : Math.sin(e * 90) * 0.025 * e); },
      ruhe() { lever.position.y = 1.72; glow.material.opacity = 0; g.position.set(TO[0], y0, TO[1]); body.scale.y = 1; },
      huepf(t) { const q = Math.max(0, 1 - t * 2.4); body.scale.y = 1 + Math.sin(t * 26) * 0.07 * q; g.position.y = y0 + Math.max(0, Math.sin(Math.min(1, t * 3) * PI)) * 0.35; } };
    // Dampf über allem, was heiß ist
    const sm = glowMap(), steam = (x, y, z, n, k, c = '#ffffff') => { const list = Array.from({ length: n }, (_, i) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: sm, color: c, transparent: true, depthWrite: false })); p.renderOrder = 2; scene.add(p); return { p, o: i / n }; }); anim.push((dt, t) => { for (const q of list) { const f = (q.o + t * 0.09) % 1; q.p.position.set(x + Math.sin(f * 7 + q.o * 19) * 0.22 * k, y + f * 2.4 * k, z); q.p.scale.setScalar((0.5 + f * 1.3) * k); q.p.material.opacity = Math.min(1, f * 5) * (1 - f) * 0.32; } }); };
    put('kuchen', ...cake, 0.4, 1.08); put('tasse', ...cup, -0.5, 1.1); steam(cup[0], height(...cup) + 1.1, cup[1], 6, 0.9);
    put('brett', ...board1, 0.35, 1); put('marmelade', ...jam, 0.2, 1.05); put('nudelholz', ...roll, 0.12, 0.92); put('salz', salt[0] - 0.45, salt[1], 0, 1.15); put('pfeffer', salt[0] + 0.55, salt[1] + 0.25, 0, 1.15);
    herbs.forEach(([x, z], i) => scene.add(crowd('kueche/kraeuter', [{ x, y: height(x, z) - 0.02, z, r: i * 1.3, s: 1.05 }], wind)));
    // Auf dem Tisch rundherum steht das große Geschirr
    far('topf', -6, -26, 0.4, 1.15); steam(-6, Y + 5, -26, 9, 4.2); far('kessel', 9.5, -24.5, -0.35, 1.15); steam(5.4, Y + 4, -23.2, 6, 2); far('milch', 19.5, -17.5, -0.35, 1.2); far('obstschale', -21.5, -14.5, 0.3, 1.1); far('brotlaib', 23.5, 7, -1.1, 1.15); far('teller', -21, 5, 0, 1.7); far('besteck', -19.6, 11.5, 0.25, 1.7); far('zucker', 18, 14, 0.4, 1.6); far('erdbeere', 14.6, 15.6, 0.4, 1.7); far('tomate', -14.5, 17, 0, 1.9); far('zitrone', -10.5, 18.4, 0.5, 1.9); far('nudelholz', 2.5, 18.2, 0.12, 1.8);
    blobs(scene, Y, [[-6, -26, 7.6], [9.5, -24.5, 5], [19.5, -17.5, 3], [-21.5, -14.5, 4.6], [23.5, 7, 3, 6.4, 0.45], [-21, 5, 3], [-19.2, 11.7, 1.9, 4.6, 0.25], [18, 14, 1.9], [14.6, 15.6, 0.9], [-14.5, 17, 1.4], [-10.5, 18.4, 1.7, 1.1], [2.5, 18.2, 4.8, 1.3, 0.12]]);
    // Gemüsegarten auf der Decke
    scene.add(...mixed(['kueche/brokkoli1', 'kueche/brokkoli2'], spots(15, { tall: true, min: 1.8, lo: 0.85, hi: 1.2 })), crowd('kueche/petersilie', spots(13, { min: 1.35, lo: 0.65, hi: 1 }), wind), ...mixed(['kueche/tomate', 'kueche/pilz', 'kueche/erdbeere', 'kueche/moehre', 'kueche/zitrone', 'kueche/zucker'], spots(30, { min: 1.35, lo: 0.75, hi: 1.05, face: true })),
      extra('kueche/streusel1', carpet(120, { lo: 0.7, hi: 1.15 })), extra('kueche/streusel2', carpet(120, { lo: 0.7, hi: 1.15 })));
    const bunt = spots(4, { min: 1.3 }); if (bunt.length) flock(scene, anim, { n: 5, colors: ['#ffd23a', '#3a2c22'], size: 0.13, speed: 0.7, beat: 26, home: (i) => [bunt[i % bunt.length].x, bunt[i % bunt.length].z], height: (x, z) => height(x, z) + 1.5 });
  },
};
