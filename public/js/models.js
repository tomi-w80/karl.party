// Lädt die in Blender gebauten Modelle und Materialien (siehe tools/blender).
import * as THREE from '/vendor/three.module.js';

const LAYERS = 16, SIZE = 512;
/** Texturstapel: Farbe und Relief, je 16 Lagen. Bis zum Laden steht hier ein neutraler Platzhalter. */
function stack(srgb, r, g, b) {
  const d = new Uint8Array(LAYERS * 4); for (let i = 0; i < LAYERS; i++) d.set([r, g, b, 255], i * 4);
  const t = new THREE.DataArrayTexture(d, 1, 1, LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true; return t;
}
export const layers = { albedo: stack(true, 200, 200, 200), relief: stack(false, 128, 128, 200) };

async function fill(tex, url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(SIZE * SIZE * 4 * LAYERS);
  for (let i = 0; i < LAYERS; i++) {
    // Bildzeilen laufen nach unten, Texturen nach oben
    g.setTransform(1, 0, 0, -1, 0, SIZE); g.drawImage(img, (i % 4) * SIZE, (i >> 2) * SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
    out.set(g.getImageData(0, 0, SIZE, SIZE).data, i * SIZE * SIZE * 4);
  }
  tex.dispose(); tex.image = { data: out, width: SIZE, height: SIZE, depth: LAYERS };
  tex.anisotropy = 4; tex.needsUpdate = true;
}

// ---------- Modelle ----------
const packs = new Map(), store = new Map(), waiting = new Map();
function geometry(buf, base, e) {
  let at = base + e.at; const v = e.v, P = new Uint16Array(buf, at, v * 4); at += v * 8;
  const col = new Uint8Array(buf, at, v * 4); at += v * 4; const uv = new Int16Array(buf, at, v * 2); at += v * 4;
  const nor = new Int8Array(buf, at, v * 4); at += v * 4; const idx = e.w === 2 ? new Uint16Array(buf, at, e.i) : new Uint32Array(buf, at, e.i);
  const pos = new Float32Array(v * 3), lay = new Uint8Array(v), k = e.sk / 65535;
  for (let i = 0; i < v; i++) { for (let j = 0; j < 3; j++) pos[i * 3 + j] = e.lo[j] + P[i * 4 + j] * k; lay[i] = P[i * 4 + 3]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aTint', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aLayer', new THREE.BufferAttribute(lay, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.shared = true;
  return g;
}
/** Lädt ein Modellpaket (allgemein oder eine Welt) höchstens einmal. */
export function load(name) {
  if (!packs.has(name)) packs.set(name, (async () => {
    const res = await fetch(`/models/${name}.bin`); if (!res.ok) throw new Error(`Modelle ${name}: ${res.status}`);
    const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    for (const [k, e] of Object.entries(head)) { const id = `${name}/${k}`, g = geometry(buf, 4 + n, e); store.set(id, g); waiting.get(id)?.forEach((f) => f(g)); waiting.delete(id); }
  })().catch((e) => { packs.delete(name); console.warn(e.message); }));
  return packs.get(name);
}
/** Ruft f mit der Geometrie auf, sofort oder sobald sie geladen ist. */
export function use(id, f) {
  const g = store.get(id); if (g) return f(g);
  if (!waiting.has(id)) waiting.set(id, []);
  waiting.get(id).push(f); load(id.split('/')[0]);
}
const texturesReady = Promise.all([fill(layers.albedo, '/models/farbe.webp'), fill(layers.relief, '/models/relief.webp')]).catch((e) => console.warn('Materialien:', e.message));
export const ready = (world) => Promise.all([texturesReady, load('allgemein'), world && load(world)]);
