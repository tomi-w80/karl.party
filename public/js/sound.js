// Alle Klänge werden im Browser erzeugt, es gibt keine Audiodateien.
import { store } from './ui.js';

let ctx, master, music, noiseBuf;
let on = store.get('sound', true);

export const soundOn = () => on;
export function setSound(v) { on = v; store.set('sound', v); if (master) master.gain.value = v ? 0.5 : 0; }

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.16; music.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume();
}

function tone(f, dur, { type = 'triangle', at = 0, vol = 0.3, to = null, out = master } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { at = 0, vol = 0.3, f = 900, to = null, q = 0.8, type = 'lowpass' } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(b).connect(g).connect(master); s.start(t); s.stop(t + dur);
}
const seq = (fs, step, o) => fs.forEach((f, i) => f && tone(f, o?.len ?? step * 1.6, { ...o, at: i * step }));

const FX = {
  tap: () => tone(520, 0.07, { vol: 0.18, to: 700 }),
  hop: () => tone(300, 0.1, { vol: 0.2, to: 520, type: 'sine' }),
  roll: () => { for (let i = 0; i < 9; i++) tone(260 + Math.random() * 300, 0.05, { at: i * 0.09, vol: 0.12, type: 'square' }); },
  number: () => seq([660, 990], 0.08, { vol: 0.25 }),
  coin: () => seq([988, 1319], 0.07, { vol: 0.2, type: 'square', len: 0.14 }),
  lose: () => seq([392, 330, 262], 0.11, { vol: 0.22 }),
  item: () => seq([523, 659, 784, 1047], 0.07, { vol: 0.22 }),
  crown: () => { seq([523, 659, 784, 1047, 784, 1047, 1319], 0.11, { vol: 0.26, len: 0.3 }); seq([262, 0, 392, 0, 523], 0.13, { vol: 0.2, type: 'sawtooth', len: 0.3 }); },
  turn: () => seq([587, 880], 0.12, { vol: 0.26, type: 'square', len: 0.2 }),
  whoosh: () => noise(0.6, { f: 300, to: 3500, vol: 0.25, type: 'bandpass' }),
  boom: () => { noise(0.5, { f: 1400, to: 80, vol: 0.55 }); tone(110, 0.4, { to: 35, vol: 0.45, type: 'sine' }); },
  bump: () => tone(170, 0.12, { to: 70, vol: 0.4, type: 'sine' }),
  good: () => seq([784, 1175], 0.06, { vol: 0.2 }),
  bad: () => tone(160, 0.25, { to: 90, vol: 0.28, type: 'sawtooth' }),
  tick: () => tone(1200, 0.04, { vol: 0.14, type: 'square' }),
  count: () => tone(440, 0.18, { vol: 0.3, type: 'square' }),
  go: () => tone(880, 0.45, { vol: 0.32, type: 'square' }),
  end: () => { noise(0.35, { f: 2600, vol: 0.12, type: 'highpass' }); seq([1047, 1047, 1047], 0.13, { vol: 0.25, type: 'square', len: 0.12 }); },
  win: () => { seq([523, 523, 523, 698, 880, 784, 698, 880, 1047], 0.14, { vol: 0.26, type: 'square', len: 0.24 }); },
  knarr: () => { for (let i = 0; i < 7; i++) tone(95 + i * 9 + (i % 2) * 22, 0.13, { at: i * 0.15, vol: 0.2, type: 'sawtooth', to: 70 + i * 8 }); noise(1.2, { f: 160, to: 90, vol: 0.3 }); },
  spuk: () => { tone(330, 0.7, { vol: 0.24, type: 'sine', to: 620 }); tone(620, 0.9, { at: 0.6, vol: 0.24, type: 'sine', to: 260 }); tone(270, 1, { at: 1.5, vol: 0.2, type: 'sine', to: 480 }); },
  klick: () => { noise(0.05, { f: 3200, vol: 0.3, type: 'highpass' }); tone(1800, 0.05, { vol: 0.12, type: 'square' }); },
  wave: () => noise(1.3, { f: 200, to: 1800, vol: 0.4 }),
};
export function sfx(name, arg) { if (ctx && on && ctx.state === 'running') FX[name]?.(arg); }
/** Einzelner Ton, z. B. für den Funkspruch. */
export function note(f, dur = 0.25) { if (ctx && on && ctx.state === 'running') tone(f, dur, { vol: 0.3 }); }

// ---------- Kirmesorgel: ein kleiner Endlos-Sequenzer, jede Welt mit eigener Tonart und eigenem Tempo ----------
const MOOD = {
  garten: { root: 60, bpm: 112, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 0], lead: 'square' },
  nordsee: { root: 62, bpm: 100, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0, 6, 3, 0], lead: 'triangle' },
  burg: { root: 57, bpm: 104, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 6, 5, 4], lead: 'sawtooth' },
  alpen: { root: 65, bpm: 126, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 4, 0], lead: 'square', waltz: true },
  geister: { root: 57, bpm: 88, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 5, 3, 4], lead: 'triangle', waltz: true },
  jahrmarkt: { root: 64, bpm: 138, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 0, 3], lead: 'square', waltz: true },
  weltraum: { root: 58, bpm: 96, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 2, 6], lead: 'triangle' },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let song = null, timer = null;

export function playMusic(world, fast = false) {
  const key = world ? `${world}${fast ? '!' : ''}` : null;
  if (song?.key === key) return;
  song = key ? { key, m: MOOD[world], next: 0, i: 0, seed: world.length * 7, fast } : null;
  clearInterval(timer);
  if (song) timer = setInterval(pump, 90);
}
function pump() {
  if (!song || !ctx || !on || ctx.state !== 'running' || document.hidden) return;
  const { m } = song, beats = m.waltz ? 3 : 4, step = 60 / (m.bpm * (song.fast ? 1.35 : 1)) / 2;
  if (song.next < ctx.currentTime) song.next = ctx.currentTime + 0.05;
  while (song.next < ctx.currentTime + 0.25) {
    const i = song.i++, per = beats * 2, bar = Math.floor(i / per), s = i % per, deg = m.prog[Math.floor(bar / 1) % 4];
    const at = song.next - ctx.currentTime, nt = (d) => m.root + m.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    if (s === 0) tone(hz(nt(deg) - 24), step * 1.8, { at, vol: 0.9, type: 'triangle', out: music });
    else if (s % 2 === 0) for (const k of [0, 2, 4]) tone(hz(nt(deg + k)), step * 0.8, { at, vol: 0.2, type: 'square', out: music });
    // Melodie: feste, aus der Position abgeleitete Figur, die sich alle 8 Takte wiederholt
    const p = (bar % 8) * per + s, r = Math.abs(Math.sin((p + 1) * 12.9898 + song.seed) * 43758.5453) % 1;
    if (r < (s % 2 ? 0.3 : 0.72)) tone(hz(nt(deg + [0, 2, 4, 5, 7, 4][Math.floor(r * 40) % 6]) + 12), step * (r < 0.25 ? 1.7 : 0.9), { at, vol: 0.28, type: m.lead, out: music });
    song.next += step;
  }
}
