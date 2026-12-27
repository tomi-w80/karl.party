// Montagsmaler auf dem Handy: Blatt, Stifte und Auswahl. Den Ablauf bestimmt der Server (server/malen.js).
import { h, region } from './ui.js';
import { STIFTE, TEAMS, colorHex } from '/shared/rules.js';

const BREITE = [0, 9, 20, 46];
const svg = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  gummi: svg('<path d="m12 26-7-7 14-14 9 9-12 12zM12 12l9 9M12 26h15"/>'),
  zurueck: svg('<path d="M12 7 5 14l7 7M6 14h13a7 7 0 0 1 0 14h-5"/>'),
  leer: svg('<path d="M5 9h22M12 9V5h8v4M8 9l2 18h12l2-18"/>'),
  stift: svg('<path d="m6 26 2-8L22 4l6 6-14 14z"/>'),
};

/** Ein Blatt Papier. Striche: [Farbe, Stärke, x, y, x, y, …] in 0 bis 1000. */
class Blatt {
  constructor(a, team) {
    this.a = a; this.st = []; this.cv = h('canvas', { 'aria-label': 'Zeichenblatt' }); this.g = this.cv.getContext('2d');
    this.el = h(`div.blatt${team ? `.${team}` : ''}`, null, this.cv);
    this.ro = new ResizeObserver(() => { const n = Math.round(this.cv.clientWidth * Math.min(devicePixelRatio || 1, 2)); if (n && n !== this.cv.width) { this.cv.width = this.cv.height = n; this.draw(); } }); this.ro.observe(this.cv);
  }
  /** Neu gezeichnet wird höchstens einmal je Bild. */
  dirty() { this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  draw() {
    const g = this.g, k = this.cv.width / 1000; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, this.cv.width, this.cv.height); g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round';
    for (const s of this.st) {
      g.strokeStyle = g.fillStyle = STIFTE[s[0]][1]; g.lineWidth = BREITE[s[1]] * (s[0] === 8 ? 1.9 : 1); g.beginPath();
      if (s.length <= 4) { g.arc(s[2], s[3], g.lineWidth / 2, 0, 7); g.fill(); continue; }
      g.moveTo(s[2], s[3]); for (let i = 4; i < s.length - 2; i += 2) g.quadraticCurveTo(s[i], s[i + 1], (s[i] + s[i + 2]) / 2, (s[i + 1] + s[i + 3]) / 2); g.lineTo(s.at(-2), s.at(-1)); g.stroke();
    }
  }
  op(o) {
    if (o.k === 'k') this.st = []; else if (o.k === 'u') this.st.pop(); else { if (o.n || !this.st.length) this.st.push([o.c, o.w]); this.st.at(-1).push(...o.d); }
    this.dirty();
  }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); }
}

export function montagsmaler({ S, me, P, g, net, sfx, face }) {
  const mg = S.mg, key = mg.key, list = mg.pids.map(P).filter(Boolean), team = mg.mode === 't', name = (id) => (id === me ? 'Du' : P(id)?.name ?? 'Jemand');
  const zeit = h('span.time'), top = h('div.mkopf'), mitte = h('div.mblatt'), unten = h('div.munten'), strip = h('div.strip');
  const cells = list.map((p) => { const t = h('span', null, '0'); return { p, t, el: h(`div${team ? '.farbig' : ''}`, { 'data-pid': p.id, style: { '--c': colorHex(p.color), ...(team && { '--t': TEAMS[mg.teams[p.id]].hex }) } }, face(p), t) }; });
  strip.append(...cells.map((c) => c.el));
  const el = h('section.solo.g-montagsmaler', null, h('div.bar', null, h('span.round', null, g.name), zeit), strip, h('div.malen', null, top, mitte, unten));
  let v = null, sheets = new Map(), end = 0, turn = '', farbe = 0, dick = 2, last = null, lockT = null;

  // ---------- Zeichnen ----------
  const pen = { id: null, buf: [], fresh: false, sent: 0 };
  const flush = () => { if (!pen.buf.length) return; net.send({ t: 'mal', key, n: pen.fresh ? 1 : 0, c: farbe, w: dick, d: pen.buf.splice(0, 400) }); pen.fresh = false; pen.sent = performance.now(); if (pen.buf.length) flush(); };
  const mine = () => (v?.role === 'maler' && !v.auto && v.ph === 'mal' ? [...sheets.values()].find((b) => b.a === me) : null);
  const add = (e, first) => {
    const b = mine(); if (!b) return;
    const r = b.cv.getBoundingClientRect(), f = (n) => Math.round(Math.max(0, Math.min(1000, n * 1000)));
    for (const q of first ? [e] : e.getCoalescedEvents?.() ?? [e]) {
      const x = f((q.clientX - r.left) / r.width), y = f((q.clientY - r.top) / r.height), s = b.st.at(-1);
      if (first) b.st.push([farbe, dick, x, y]); else if (!s || Math.hypot(x - s.at(-2), y - s.at(-1)) < 5) continue; else s.push(x, y);
      pen.buf.push(x, y);
    }
    b.dirty(); if (first) pen.fresh = true; if (!first && performance.now() - pen.sent > 60) flush();
  };
  mitte.onpointerdown = (e) => { if (pen.id !== null || !mine() || !e.target.closest('canvas')) return; e.preventDefault(); flush(); pen.id = e.pointerId; try { mitte.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ } add(e, true); if (v.swap) { v.swap = false; kopf(); } };
  mitte.onpointermove = (e) => { if (e.pointerId === pen.id) add(e); };
  mitte.onpointerup = mitte.onpointercancel = (e) => { if (e.pointerId === pen.id) { pen.id = null; flush(); } };
  const wisch = (k) => () => { const b = mine(); if (!b?.st.length) return; flush(); if (k === 'u') b.st.pop(); else b.st = []; b.dirty(); net.send({ t: 'mal', key, k }); sfx('klick'); };

  // ---------- Anzeige ----------
  const kopf = () => {
    const [b] = v.boards, wer = team && v.role === 'zu' ? 'Beide Teams zeichnen dasselbe' : `${name(b.a)} zeichne${b.a === me ? 'st' : 't'}`;
    region(top, [v.i, v.ph, v.role, v.wort, v.swap, v.auto, v.got.length, v.tries, v.count], () => {
      if (v.ph === 'zeig') return [h('p.mklein', null, 'Es war'), h('p.mwort', null, v.wort)];
      if (v.role === 'maler') return [h('p.mklein', null, v.auto ? 'Der Computer malt für dich weiter' : v.ph === 'vor' ? 'Du zeichnest gleich' : 'Zeichne'), h('div.mzeile', null, h('p.mwort', null, v.wort), v.swap && h('button.btn.alt', { onclick: () => { net.send({ t: 'mal', key, s: 1 }); sfx('klick'); } }, 'Anderes Wort'))];
      const hab = v.got.includes(me);
      return [h('p.mklein', null, v.n ? `Bild ${v.i + 1} von ${v.n}` : `${v.count} von ${mg.goal} Bildern erraten`), h('p.mwort', null, v.ph === 'vor' ? wer : v.role === 'zu' ? wer : hab ? 'Richtig!' : v.tries <= 0 ? 'Keine Versuche mehr' : 'Was ist das?')];
    });
  };
  const fuss = () => {
    // Beim Auflösen bleibt die Höhe gleich, sonst springt das Blatt.
    if (v.ph !== 'zeig') unten.style.minHeight = ''; else if (!unten.style.minHeight) unten.style.minHeight = `${unten.offsetHeight}px`;
    const maler = v.role === 'maler' && v.ph !== 'zeig';
    region(unten, maler ? ['stifte', v.i, v.auto, farbe, dick] : ['wahl', v.i, v.ph, v.opt, v.wrong, v.got, v.tries, v.gain, v.lock > 0], () => {
      if (maler) {
        return v.auto ? [] : [h('div.farben', null, STIFTE.map(([n, c], i) => h(`button${i === 8 ? '.gummi' : ''}`, { 'aria-label': n, 'aria-pressed': String(farbe === i), style: { '--c': c }, onclick: () => { flush(); farbe = i; fuss(); } }, i === 8 && h('i', { html: ICON.gummi })))),
          h('div.dicken', null, [1, 2, 3].map((w) => h('button', { 'aria-label': ['Dünn', 'Mittel', 'Dick'][w - 1], 'aria-pressed': String(dick === w), onclick: () => { flush(); dick = w; fuss(); } }, h('i.punktgr', { style: { '--g': `${[7, 13, 23][w - 1]}px` } }))),
            h('button.breit', { onclick: wisch('u') }, h('i', { html: ICON.zurueck }), 'Zurück'), h('button.breit', { onclick: wisch('k') }, h('i', { html: ICON.leer }), 'Leeren'))];
      }
      if (v.ph === 'zeig') {
        const n = v.got.length, wer = v.got.map((id) => (id === me ? 'dir' : P(id)?.name));
        return h('p.mfazit', null, !n ? 'Das hat niemand erkannt.' : team ? `Punkt für Team ${TEAMS[mg.teams[v.got[0]]].name}` : v.count !== undefined ? `Erraten von ${wer[0]}` : `Erraten von ${wer.length > 1 ? `${wer.slice(0, -1).join(', ')} und ${wer.at(-1)}` : wer[0]}`);
      }
      const zu = v.role === 'zu', fertig = v.got.includes(me) || v.tries <= 0, opt = v.opt ?? Array(9).fill('');
      return [h('div.worte', null, opt.map((w, k) => h(`button${v.wrong.includes(k) ? '.nein' : v.ja === k ? '.ja' : ''}${w.length > 11 ? '.lang' : ''}`, { disabled: !w || zu || fertig || v.lock > 0 || v.wrong.includes(k), onclick: () => net.send({ t: 'mal', key, g: k }) }, w))),
        h('p.mklein', null, zu ? 'Tippt auf euren Handys' : !v.opt ? 'Die Wörter kommen mit dem ersten Strich' : fertig ? 'Warte auf die anderen' : `Noch ${v.tries} ${v.tries === 1 ? 'Versuch' : 'Versuche'}${mg.mode === 'f' ? '' : ' für euch alle'}`)];
    });
  };
  const blaetter = () => {
    // Ein neues Bild oder ein neues Blatt (zum Beispiel das des anderen Teams beim Auflösen)
    const now = `${v.i}|${v.boards.map((b) => b.b)}`;
    if (now !== turn) {
      const neu = turn.split('|')[0] !== String(v.i); turn = now;
      if (neu) { for (const b of sheets.values()) b.destroy(); sheets = new Map(); pen.id = null; pen.buf = []; farbe = 0; dick = 2; }
      for (const b of v.boards) if (!sheets.has(b.b)) sheets.set(b.b, new Blatt(b.a, b.team));
      mitte.replaceChildren(...v.boards.map((b) => sheets.get(b.b).el)); mitte.classList.toggle('zwei', v.boards.length > 1);
    }
    for (const b of v.boards) if (b.st) { const q = sheets.get(b.b); q.st = b.st.map((s) => [...s]); q.dirty(); }
    for (const b of v.boards) { const q = sheets.get(b.b); region(q.kopf ??= q.el.appendChild(h('div.vorhang')), [v.ph === 'vor'], () => (v.ph === 'vor' ? h('div', null, face(P(b.a), '.large'), h('b', null, b.a === me ? 'Du bist dran!' : P(b.a)?.name)) : [])); }
    mitte.classList.toggle('ichmale', v.role === 'maler' && v.ph === 'mal' && !v.auto);
  };
  const leiste = () => {
    for (const c of cells) {
      const id = c.p.id, pts = v.pts[id] ?? 0, malt = v.boards.some((b) => b.a === id) && v.ph !== 'zeig';
      c.t.textContent = malt ? '' : v.gain?.[id] ? `+${v.gain[id]}` : String(pts); if (malt) c.t.innerHTML = ICON.stift;
      c.el.classList.toggle('malt', malt); c.el.classList.toggle('hat', v.got.includes(id) || !!v.gain?.[id]);
    }
  };

  return {
    el,
    on(m) {
      if (m.t === 'mo') { if (v && m.i === v.i) for (const o of m.ops) sheets.get(o.b)?.op(o); return; }
      const old = v; v = m; end = Date.now() + (m.rest !== undefined && m.ph !== 'zeig' ? m.rest : m.left);
      blaetter(); kopf(); fuss(); leiste();
      clearTimeout(lockT); if (m.lock) lockT = setTimeout(() => { if (v === m) { m.lock = 0; fuss(); } }, m.lock);
      if (!old) return;
      if (m.ph === 'mal' && old.ph === 'vor') sfx(m.role === 'maler' ? 'go' : 'klick');
      if (m.got.includes(me) && !old.got.includes(me)) { sfx('good'); navigator.vibrate?.(60); } else if (m.i === old.i && m.wrong.length > old.wrong.length) { sfx('bad'); navigator.vibrate?.(120); } else if (m.i === old.i && m.got.length > old.got.length) sfx('plopp');
      if (m.ph === 'zeig' && old.ph === 'mal' && !m.got.includes(me)) sfx(m.got.length ? 'glueck' : 'pech');
    },
    /** Die Uhr läuft nur, solange gezeichnet wird. */
    tick(before) {
      if (!v) return;
      const run = v.ph === 'mal' && !before, s = run ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : v.rest !== undefined ? Math.ceil(v.rest / 1000) : '';
      if (s === last) return;
      last = s; zeit.textContent = s; zeit.classList.toggle('low', run && s <= 5); if (run && s <= 5 && s > 0) sfx('tick');
    },
    destroy() { clearTimeout(lockT); for (const b of sheets.values()) b.destroy(); },
  };
}
