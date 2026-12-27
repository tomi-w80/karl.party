// Dekoration der Welten. Jede Funktion bekommt einen Bauplatz-Helfer und füllt die Szene.
import * as THREE from '/vendor/three.module.js';
import { geo, part, model, scatter } from './stage.js';
import { windMat } from './shaders.js';

/** Pflanzen, die sich im Wind bewegen */
const plants = (parts, places, shadow = true) => scatter(parts, places, shadow, windMat);

const { box, ball, rock, cyl, cone, cone4, cone7, torus } = geo;
const PI = Math.PI;

const tree = [part(cyl, '#8a5a36', [0, 0.5, 0], [0.16, 1, 0.16]), part(ball, '#3f9e3a', [0, 1.5, 0], [0.8, 0.75, 0.8]), part(ball, '#4fb446', [0.35, 1.85, 0.2], 0.5), part(ball, '#368a34', [-0.4, 1.7, -0.1], 0.48)];
const apple = [...tree, ...[[0.6, 1.4, 0.45], [-0.3, 1.5, 0.72], [0.1, 2.05, 0.6], [-0.7, 1.7, 0.2], [0.75, 1.9, 0]].map((p) => part(ball, '#ef3340', p, 0.11))];
const bush = [part(ball, '#4aa83f', [0, 0.25, 0], [0.45, 0.4, 0.45]), part(ball, '#5cbd4d', [0.3, 0.2, 0.12], 0.28)];
const flower = (c) => [part(cyl, '#3f9e3a', [0, 0.4, 0], [0.04, 0.8, 0.04]), part(cyl, c, [0, 0.85, 0.02], [0.25, 0.06, 0.25], [1.2, 0, 0]), part(cyl, '#6b3f1d', [0, 0.86, 0.06], [0.12, 0.06, 0.12], [1.2, 0, 0])];
const pine = (snow) => [part(cyl, '#6f4a2c', [0, 0.25, 0], [0.14, 0.5, 0.14]), part(cone7, '#2c7a55', [0, 0.9, 0], [0.72, 1, 0.72]), part(cone7, snow ? '#f4f9ff' : '#338a60', [0, 1.4, 0], [0.55, 0.85, 0.55]), part(cone7, snow ? '#ffffff' : '#3b996b', [0, 1.85, 0], [0.36, 0.7, 0.36])];
const tuft = (a, b) => [-0.16, -0.05, 0.07, 0.17].map((x, i) => part(cone4, i % 2 ? a : b, [x, 0.17, ((i * 7) % 3) * 0.07], [0.05, 0.42, 0.05], [0, 0, -x * 1.6]));
const stone = (c) => [part(rock, c, [0, 0.12, 0], [0.42, 0.3, 0.36]), part(rock, c, [0.36, 0.05, 0.12], 0.18)];
const gnome = [part(cone, '#2b6bf3', [0, 0.3, 0], [0.28, 0.65, 0.28]), part(ball, '#ffd2a6', [0, 0.66, 0], 0.19), part(ball, '#fff', [0, 0.56, 0.1], [0.17, 0.22, 0.13]), part(cone, '#ef3340', [0, 1, 0], [0.21, 0.55, 0.21])];

function flags(place, pts, h, colors) {
  const parts = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.round(Math.hypot(bx - ax, bz - az) / 0.6);
    parts.push(part(cyl, '#fff', [ax, place(ax, az) + h / 2, az], [0.05, h, 0.05]));
    for (let k = 1; k < n; k++) {
      const f = k / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f, y = place(ax, az) * (1 - f) + place(bx, bz) * f + h - Math.sin(f * PI) * 0.45;
      parts.push(part(cone4, colors[k % colors.length], [x, y, z], [0.16, 0.34, 0.04], [PI, 0, 0]));
    }
  }
  const [lx, lz] = pts[pts.length - 1];
  parts.push(part(cyl, '#fff', [lx, place(lx, lz) + h / 2, lz], [0.05, h, 0.05]));
  return model(parts);
}

/**
 * ctx: { scene, rand, height(x,z), spots(n, {min,max,test}) → [{x,y,z,r,s}], anim:[fn(dt,t)] }
 */
export const decorate = {
  garten({ scene, height, spots, anim }) {
    scene.add(plants(apple, spots(16, { tall: true, min: 1.7, lo: 0.8, hi: 1.25 })), plants(bush, spots(26, { min: 1.3 })),
      plants(flower('#ffc21a'), spots(20, { min: 1.2 })), plants(flower('#f0439b'), spots(16, { min: 1.2, lo: 0.6, hi: 0.9 })), scatter(gnome, spots(9, { min: 1.25, lo: 0.9, hi: 1.2, face: true })));
    scene.add(plants(tuft('#3f9e3a', '#a6e06a'), spots(110, { min: 1.15, lo: 0.8, hi: 1.5 }), false));
    // Gartenlaube
    const shed = model([part(box, '#e2574c', [0, 0.9, 0], [2.4, 1.8, 1.9]), part(cone4, '#5d4a72', [0, 2.35, 0], [2.1, 1.2, 1.8], [0, PI / 4, 0]), part(box, '#fff', [-0.55, 0.7, 0.96], [0.7, 1.3, 0.06]), part(box, '#9be0ff', [0.6, 1.05, 0.96], [0.7, 0.6, 0.06]), part(box, '#fff', [0.6, 0.7, 1.05], [0.85, 0.16, 0.22]), part(ball, '#f0439b', [0.4, 0.86, 1.08], 0.13), part(ball, '#ffc21a', [0.72, 0.86, 1.08], 0.13)]);
    shed.position.set(-5, height(-5, -2.5), -2.5); shed.rotation.y = 0.4;
    // Beete
    const bed = [part(box, '#7a4a2a', [0, 0.08, 0], [2.2, 0.2, 1]), ...[-0.8, -0.3, 0.25, 0.8].flatMap((x, i) => [part(ball, i % 2 ? '#7bd15a' : '#9be36e', [x, 0.3, 0.2], 0.2), part(cone, '#ff7a1a', [x, 0.25, -0.25], [0.1, 0.25, 0.1], [PI, 0, 0]), part(cone, '#4fb446', [x, 0.42, -0.25], [0.12, 0.25, 0.12])])];
    const beds = scatter(bed, [[5, 3.5, 0.2], [7, 0.6, -0.3], [4.2, -1.5, 0.1], [-5.5, 3, 0.5]].map(([x, z, r]) => ({ x, y: height(x, z), z, r })));
    // Rasensprenger
    const spr = model([part(cyl, '#2b6bf3', [0, 0.2, 0], [0.12, 0.4, 0.12]), part(box, '#2b6bf3', [0, 0.42, 0], [0.9, 0.09, 0.09])]);
    spr.position.set(-3, height(-3, 3.4), 3.4); anim.push((dt) => { spr.rotation.y += dt * 3; });
    scene.add(shed, beds, spr, flags(height, [[-8, 2.5], [-5.2, 0.4], [-2.4, 0.8]], 2, ['#ef3340', '#ffc21a', '#2b6bf3', '#fff']));
  },

  nordsee({ scene, height, spots, anim }) {
    const grass = [-0.2, -0.08, 0.05, 0.18, 0.28].map((x, i) => part(cone4, i % 2 ? '#7fae4a' : '#95c25a', [x, 0.28, (i % 3) * 0.08], [0.06, 0.65, 0.06], [0, 0, -x * 1.4]));
    const korb = (c) => [part(box, '#f4ead2', [0, 0.28, 0], [1, 0.56, 0.75]), part(box, c, [0, 0.62, 0.05], [0.86, 0.12, 0.62]), part(box, '#f4ead2', [0, 1, -0.3], [1, 1, 0.16], [-0.15, 0, 0]), part(cyl, c, [0, 1.42, -0.12], [0.42, 1, 0.42], [0, 0, PI / 2]), part(box, '#f4ead2', [-0.47, 0.85, 0], [0.07, 0.7, 0.6]), part(box, '#f4ead2', [0.47, 0.85, 0], [0.07, 0.7, 0.6])];
    scene.add(plants(grass, spots(60, { min: 1.2, lo: 0.8, hi: 1.5 })), scatter(korb('#ef3340'), spots(6, { tall: true, min: 1.7, face: true, lo: 0.9, hi: 1 })), scatter(korb('#2b6bf3'), spots(6, { tall: true, min: 1.7, face: true, lo: 0.9, hi: 1 })), scatter(stone('#8fa0a8'), spots(14, { min: 1.3 })));
    const lh = model([part(cyl, '#e9e2d0', [0, 0.2, 0], [1.1, 0.4, 1.1]), ...[0, 1, 2, 3, 4].map((i) => part(cyl, i % 2 ? '#fff' : '#ef3340', [0, 0.85 + i * 0.9, 0], [0.82 - i * 0.07, 0.9, 0.82 - i * 0.07])), part(cyl, '#2b2440', [0, 5, 0], [0.75, 0.12, 0.75]), part(cyl, '#ffe98a', [0, 5.4, 0], [0.42, 0.7, 0.42]), part(cone, '#ef3340', [0, 6, 0], [0.62, 0.6, 0.62])]);
    lh.position.set(8, height(8, 1.2), 1.2);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.9, 7, 16, 1, true).rotateZ(PI / 2).translate(3.5, 0, 0), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(8, height(8, 1.2) + 5.4, 1.2); anim.push((dt) => { beam.rotation.y += dt * 0.9; });
    const boat = model([part(box, '#2b6bf3', [0, 0, 0], [2, 0.5, 0.9]), part(cone4, '#2b6bf3', [1.3, 0, 0], [0.45, 0.8, 0.5], [0, 0, -PI / 2]), part(box, '#fff', [-0.4, 0.55, 0], [0.8, 0.7, 0.65]), part(box, '#ef3340', [-0.4, 0.95, 0], [0.95, 0.1, 0.8]), part(cyl, '#5c4326', [0.4, 0.8, 0], [0.05, 1.5, 0.05])]);
    anim.push((dt, t) => { const a = t * 0.07; boat.position.set(Math.cos(a) * 21, -0.1 + Math.sin(t * 1.5) * 0.07, Math.sin(a) * 15); boat.rotation.set(Math.sin(t * 1.2) * 0.06, -a - PI / 2, 0); });
    scene.add(lh, beam, boat);
  },

  burg({ scene, height, spots, anim }) {
    scene.add(plants(tree, spots(18, { tall: true, min: 1.7, lo: 0.7, hi: 1.1, test: (x, z) => Math.hypot(x, z) > 6.5 })), plants(bush, spots(20, { min: 1.3, test: (x, z) => Math.hypot(x, z) > 6 })), scatter(stone('#9a8aa8'), spots(12, { min: 1.3 })));
    scene.add(plants(tuft('#4f7d3a', '#93b95c'), spots(90, { min: 1.15, lo: 0.8, hi: 1.5, test: (x, z) => Math.hypot(x, z) > 5.5 }), false));
    const S = '#b9abc8', D = '#94849f', y = height(3.4, 0) - 0.3, parts = [];
    for (const [x, z, h, c] of [[-3.6, 3, 4, '#ef3340'], [3.6, 3, 4, '#ef3340'], [-3.6, -3.4, 5, '#2b6bf3'], [3.6, -3.4, 5, '#2b6bf3']]) {
      parts.push(part(cyl, S, [x, h / 2, z], [0.95, h, 0.95]), part(cyl, D, [x, h, z], [1.1, 0.35, 1.1]), part(cone, c, [x, h + 1, z], [1.15, 1.8, 1.15]), part(box, '#ffd35c', [x, h * 0.62, z + 0.93], [0.24, 0.5, 0.08]), part(cyl, '#fff', [x, h + 2.2, z], [0.04, 0.8, 0.04]), part(box, '#ffc21a', [x + 0.28, h + 2.4, z], [0.5, 0.3, 0.04]));
    }
    for (const x of [-3.6, 3.6]) { parts.push(part(box, S, [x, 1.3, -0.2], [0.7, 2.6, 5.4])); for (let k = -2; k <= 2; k++) parts.push(part(box, S, [x, 2.8, k * 1.05 - 0.2], [0.7, 0.45, 0.5])); }
    for (const z of [3, -3.4]) for (const s of [-1, 1]) { parts.push(part(box, S, [s * 2.1, 1.3, z], [1.6, 2.6, 0.7]), part(box, S, [s * 1.6, 2.8, z], [0.5, 0.45, 0.7]), part(box, S, [s * 2.5, 2.8, z], [0.5, 0.45, 0.7])); }
    parts.push(part(box, D, [-2.1, 1.2, -0.6], [1.7, 2.4, 2.4]), part(cone4, '#7a4fb0', [-2.1, 3, -0.6], [1.5, 1.3, 1.9], [0, PI / 4, 0]), part(box, '#ffd35c', [-1.24, 1.3, -0.2], [0.05, 0.6, 0.4]));
    const castle = model(parts); castle.position.y = y; scene.add(castle);
    const kat = model([part(box, '#7a4a2a', [0, 0.35, 0], [1.1, 0.25, 1.7]), ...[[-0.6, 0.6], [0.6, 0.6], [-0.6, -0.6], [0.6, -0.6]].map(([x, z]) => part(cyl, '#4c2d18', [x, 0.28, z], [0.3, 0.14, 0.3], [0, 0, PI / 2])), part(box, '#7a4a2a', [-0.4, 0.9, 0], [0.12, 1, 0.12]), part(box, '#7a4a2a', [0.4, 0.9, 0], [0.12, 1, 0.12]), part(box, '#a06a3e', [0, 1.2, 0.3], [0.13, 0.13, 2.2], [0.7, 0, 0]), part(ball, '#2b2440', [0, 0.55, 1.15], 0.26)]);
    kat.position.set(7.4, height(7.4, 3.6), 3.6); kat.rotation.y = -0.7; scene.add(kat);
    const tent = (c) => [part(cone, c, [0, 0.8, 0], [0.95, 1.6, 0.95]), part(cyl, '#fff', [0, 0.12, 0], [0.98, 0.12, 0.98]), part(cyl, '#fff', [0, 1.8, 0], [0.03, 0.5, 0.03])];
    scene.add(scatter(tent('#ef3340'), spots(3, { tall: true, min: 2, test: (x, z) => z > 3 })), scatter(tent('#ffc21a'), spots(3, { tall: true, min: 2, test: (x, z) => z > 3 })));
    for (const x of [-1.15, 1.15]) {
      const f = new THREE.PointLight('#ff9a3c', 14, 7); f.position.set(x, y + 2.3, 3.6); scene.add(f);
      const fl = model([part(cone, '#ffb02e', [0, 0.2, 0], [0.13, 0.45, 0.13])], false); fl.position.copy(f.position); scene.add(fl);
      anim.push((dt, t) => { const k = 0.85 + Math.sin(t * 13 + x * 5) * 0.15; f.intensity = 14 * k; fl.scale.setScalar(k); });
    }
  },

  alpen({ scene, height, spots, anim, board }) {
    scene.add(plants(pine(true), spots(30, { tall: true, min: 1.5, lo: 0.8, hi: 1.3, test: (x, z) => height(x, z) > 1.6 })), plants(pine(false), spots(30, { tall: true, min: 1.5, lo: 0.8, hi: 1.3, test: (x, z) => height(x, z) <= 1.6 })), scatter(stone('#8a93aa'), spots(16, { min: 1.3 })));
    scene.add(plants(tuft('#4d9155', '#a5d68c'), spots(70, { min: 1.15, lo: 0.8, hi: 1.4, test: (x, z) => height(x, z) < 1.3 }), false));
    const kuh = [part(box, '#fff', [0, 0.55, 0], [0.5, 0.45, 0.85]), part(box, '#5b3a22', [0.1, 0.6, 0.15], [0.42, 0.38, 0.32]), part(box, '#fff', [0, 0.8, 0.55], [0.32, 0.34, 0.34]), part(box, '#ff9db0', [0, 0.72, 0.74], [0.28, 0.16, 0.06]), ...[[-0.17, 0.3], [0.17, 0.3], [-0.17, -0.3], [0.17, -0.3]].map(([x, z]) => part(box, '#5b3a22', [x, 0.18, z], [0.12, 0.36, 0.12]))];
    scene.add(scatter(kuh, spots(6, { min: 1.4, lo: 0.9, hi: 1.05, test: (x, z) => height(x, z) < 1.3 })));
    const hut = model([part(box, '#a06a3e', [0, 0.7, 0], [2.3, 1.4, 1.8]), part(box, '#fff', [0, 0.25, 0], [2.4, 0.5, 1.9]), part(box, '#5c3a22', [-0.68, 1.75, 0], [1.9, 0.14, 2.3], [0, 0, 0.6]), part(box, '#5c3a22', [0.68, 1.75, 0], [1.9, 0.14, 2.3], [0, 0, -0.6]), part(box, '#ffffff', [-0.7, 1.88, 0], [1.6, 0.12, 2.1], [0, 0, 0.6]), part(box, '#ffffff', [0.7, 1.88, 0], [1.6, 0.12, 2.1], [0, 0, -0.6]), part(box, '#5c3a22', [0, 0.65, 0.93], [0.5, 1, 0.06]), part(box, '#ffe07a', [-0.75, 0.85, 0.93], [0.45, 0.45, 0.06]), part(box, '#ffe07a', [0.75, 0.85, 0.93], [0.45, 0.45, 0.06])]);
    hut.position.set(-3.4, height(-3.4, 3.2), 3.2); hut.rotation.y = 0.35; scene.add(hut);
    const peak = model([part(cone7, '#8792ad', [0, 3, 0], [6.5, 7.5, 4]), part(cone7, '#fff', [0, 5.05, 0], [2.9, 3.45, 1.85]), part(cone7, '#9aa4bd', [6.5, 1.5, -0.5], [4.5, 5, 3]), part(cone7, '#fff', [6.5, 3, -0.5], [1.9, 2.1, 1.3]), part(cone7, '#7e8ba6', [-7, 1.3, -0.5], [4.5, 4.8, 3])], false);
    peak.position.set(2, 1.5, -15); scene.add(peak);
    // Skilift über dem Abzweig
    const c = board.curves[1], at = (f) => c[Math.min(c.length - 1, Math.floor(f * (c.length - 1)))], posts = [];
    for (const f of [0.1, 0.5, 0.92]) { const [x, y, z] = at(f); posts.push(part(cyl, '#ef3340', [x + 1.25, y + 1.3, z], [0.090, 2.9, 0.090]), part(box, '#ef3340', [x + 1.25, y + 2.7, z], [0.9, 0.1, 0.1])); }
    scene.add(model(posts));
    for (const o of [0, 0.33, 0.66]) {
      const g = model([part(cyl, '#2b2440', [0, 0.5, 0], [0.03, 0.9, 0.03]), part(box, '#ffc21a', [0, 0, 0], [0.6, 0.5, 0.45])]); scene.add(g);
      anim.push((dt, t) => { const f = (t * 0.06 + o) % 1, p = at(f * 0.98); g.position.set(p[0] + 1.25, p[1] + 1.75, p[2]); });
    }
  },

  weltraum({ scene, rand, anim }) {
    const n = 700, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = rand() * 6.283, b = rand() * 1.6 - 0.8, r = 45 + rand() * 25; p.set([Math.cos(a) * r, Math.sin(b) * r * 0.8 - 8, Math.sin(a) * r], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.85 })));
    const planet = (c, d, r, x, y, z, ring) => {
      const parts = [part(ball, c, [0, 0, 0], r), part(ball, d, [r * 0.3, r * 0.25, r * 0.35], r * 0.72), part(ball, d, [-r * 0.55, -r * 0.3, r * 0.3], r * 0.45)];
      if (ring) parts.push(part(torus, ring, [0, 0, 0], [r * 1.6, r * 1.6, r * 0.35], [1.25, 0.2, 0]));
      const m = model(parts, false); m.position.set(x, y, z); scene.add(m); anim.push((dt) => { m.rotation.y += dt * 0.08; });
    };
    planet('#ff8a5c', '#ffb07a', 4.5, -13, -7, -17, '#ffe0a3'); planet('#38c7b4', '#6be0cf', 2.6, 17, -4, -14); planet('#f0439b', '#ff7fbd', 1.8, -19, -3, 3); planet('#5a8cff', '#8db0ff', 3.4, 14, -9, 10);
    const ast = [part(rock, '#7b68b8', [0, 0, 0], [0.8, 0.6, 0.7]), part(rock, '#8f7dcb', [0.5, 0.2, 0.2], 0.35), part(cone4, '#8ff0e4', [0, 0.75, 0], [0.16, 0.7, 0.16]), part(cone4, '#c9fff7', [0.22, 0.65, 0.1], [0.1, 0.45, 0.1], [0, 0, -0.4])];
    const pl = []; for (let i = 0; i < 26; i++) { const a = rand() * 6.283, r = 15 + rand() * 9; pl.push({ x: Math.cos(a) * r, y: rand() * 7 - 5, z: Math.sin(a) * r * 0.8, r: rand() * 6, s: 0.6 + rand() * 1.1 }); }
    scene.add(scatter(ast, pl, false));
    const rocket = model([part(cyl, '#fff', [0, 1.4, 0], [0.62, 2.2, 0.62]), part(cone, '#ef3340', [0, 3.1, 0], [0.62, 1.2, 0.62]), part(ball, '#2b9cf3', [0, 1.9, 0.5], [0.28, 0.28, 0.2]), ...[0, 1, 2].map((i) => part(box, '#ef3340', [Math.sin(i * 2.094) * 0.7, 0.55, Math.cos(i * 2.094) * 0.7], [0.12, 1, 0.75], [0, i * 2.094, 0])), part(cyl, '#5b4a9e', [0, 0.1, 0], [1.6, 0.25, 1.6]), part(cone, '#5b4a9e', [0, -0.75, 0], [1.5, 1.5, 1.5], [PI, 0, 0])]);
    rocket.position.set(-5.5, 1.2, 1); scene.add(rocket); anim.push((dt, t) => { rocket.position.y = 1.2 + Math.sin(t * 0.8) * 0.25; });
    const sat = model([part(box, '#d6d0ff', [0, 0, 0], [0.8, 0.8, 1.1]), part(box, '#2b6bf3', [1.5, 0, 0], [1.8, 0.06, 0.8]), part(box, '#2b6bf3', [-1.5, 0, 0], [1.8, 0.06, 0.8]), part(cone, '#fff', [0, 0, 0.8], [0.45, 0.4, 0.45], [-PI / 2, 0, 0])]);
    scene.add(sat); anim.push((dt, t) => { sat.position.set(Math.cos(t * 0.13) * 11, 6.5, Math.sin(t * 0.13) * 9 - 2); sat.rotation.y += dt * 0.4; });
  },
};

