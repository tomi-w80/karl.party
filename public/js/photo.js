// Foto aufnehmen oder aus der Galerie wählen, zuschneiden, hochladen.
import { h, sheet, toast } from './ui.js';
import { icon } from './art.js';

/** Zwei Knöpfe: Kamera und Galerie. Funktioniert auch ohne HTTPS, weil das Handy selbst die Kamera öffnet. */
export function photoButtons(onfile) {
  const pick = (capture) => {
    const i = h('input', { type: 'file', accept: 'image/*', hidden: true });
    if (capture) i.setAttribute('capture', 'user');
    i.onchange = () => { const f = i.files[0]; i.remove(); if (f) onfile(f); };
    document.body.append(i); i.click();
  };
  return h('div.row', null,
    h('button.btn.alt', { type: 'button', onclick: () => pick(true) }, h('i', { html: icon.kamera }), 'Selfie machen'),
    h('button.btn.alt', { type: 'button', onclick: () => pick(false) }, h('i', { html: icon.galerie }), 'Aus der Galerie'));
}

async function load(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    // Große Handyfotos zuerst verkleinern, sonst ruckelt das Schieben.
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

/** Zuschneiden: schieben, mit zwei Fingern oder Regler zoomen. Ergebnis ist ein JPEG mit 384×384. */
export async function crop(file) {
  let src;
  try { src = await load(file); } catch { toast('Dieses Bild lässt sich nicht öffnen. Nimm ein anderes.'); return null; }
  return new Promise((resolve) => {
    const S = 384, cv = h('canvas.crop', { width: S, height: S }), g = cv.getContext('2d');
    const base = S / Math.min(src.width, src.height); let z = 1, x = src.width / 2, y = src.height * (src.height > src.width ? 0.44 : 0.5), done = false;
    const draw = () => {
      const k = base * z, half = S / 2 / k; x = Math.max(half, Math.min(src.width - half, x)); y = Math.max(half, Math.min(src.height - half, y));
      g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); g.drawImage(src, S / 2 - x * k, S / 2 - y * k, src.width * k, src.height * k);
    };
    const range = h('input', { type: 'range', min: '1', max: '4', step: '0.01', value: '1', 'aria-label': 'Vergrößern' });
    const zoom = (v) => { z = Math.max(1, Math.min(4, v)); range.value = z; draw(); };
    range.oninput = () => zoom(+range.value);
    const pts = new Map(); let gap = 0;
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); gap = 0; };
    cv.onpointermove = (e) => {
      const o = pts.get(e.pointerId); if (!o) return;
      const r = S / cv.getBoundingClientRect().width;
      if (pts.size === 1) { x -= ((e.clientX - o.clientX) * r) / (base * z); y -= ((e.clientY - o.clientY) * r) / (base * z); }
      pts.set(e.pointerId, e);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gap) zoom(z * (d / gap)); gap = d; }
      draw();
    };
    cv.onpointerup = cv.onpointercancel = (e) => { pts.delete(e.pointerId); gap = 0; };
    cv.onwheel = (e) => { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.08 : 0.93)); };
    const close = sheet('Gesicht in den Kreis schieben', h('div.stack', null, h('div.cropbox', null, cv), range,
      h('button.btn.big', { onclick: () => cv.toBlob((b) => { done = true; close(); resolve(b); }, 'image/jpeg', 0.86) }, 'Bild übernehmen')), () => { if (!done) resolve(null); });
    draw();
  });
}

export const toDataUrl = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
export function fromDataUrl(s) {
  const [head, b64] = s.split(','), bin = atob(b64), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: head.slice(5, head.indexOf(';')) });
}
export async function upload(code, pid, token, blob) {
  const r = await fetch(`/avatar/${code}/${pid}`, { method: blob ? 'POST' : 'DELETE', headers: { 'x-token': token }, body: blob || undefined });
  if (!r.ok) throw new Error(await r.text());
}
