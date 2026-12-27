// Statistik und Erfolge. Alles bleibt auf diesem Gerät, der Server bekommt nichts davon.
import { store } from './ui.js';
import { MINIGAMES } from '/shared/rules.js';
import { WORLDS } from '/shared/worlds.js';

const EMPTY = { partien: 0, siege: 0, niederlagen: 0, serien: 0, seriensiege: 0, spiele: 0, spielsiege: 0, duelle: 0, duellsiege: 0, gemeinsam: 0, kronen: 0, taler: 0, items: 0, felder: 0, straehne: 0, beste: {}, gespielt: {}, welten: [], fertig: [], neu: [] };
const load = () => { const s = store.get('statistik'); return { ...structuredClone(EMPTY), ...(s && typeof s === 'object' && !Array.isArray(s) ? s : {}) }; };
export const statistik = () => load();
const n = (o) => Object.keys(o).length, TOTAL = Object.keys(MINIGAMES).length;

// ziel: Wie viel nötig ist, wert: Wie viel schon da ist. Daraus entsteht der Fortschrittsbalken.
export const ERFOLGE = [
  { id: 'start', name: 'Erster Wurf', text: 'Spiel eine Partie bis zum Ende.', ziel: 1, wert: (s) => s.partien },
  { id: 'sieg', name: 'Gekrönt', text: 'Gewinn eine Partie.', ziel: 1, wert: (s) => s.siege },
  { id: 'sieg10', name: 'Hochadel', text: 'Gewinn zehn Partien.', ziel: 10, wert: (s) => s.siege },
  { id: 'stamm', name: 'Stammgast', text: 'Spiel 25 Partien bis zum Ende.', ziel: 25, wert: (s) => s.partien },
  { id: 'welten', name: 'Weltreise', text: 'Spiel in jeder Welt eine Partie.', ziel: WORLDS.length, wert: (s) => s.welten.length },
  { id: 'krone10', name: 'Hutsammlung', text: 'Sammle zehn Kronen.', ziel: 10, wert: (s) => s.kronen },
  { id: 'krone50', name: 'Kronjuwelen', text: 'Sammle 50 Kronen.', ziel: 50, wert: (s) => s.kronen },
  { id: 'mini10', name: 'Flinke Finger', text: 'Gewinn zehn Minispiele.', ziel: 10, wert: (s) => s.spielsiege },
  { id: 'mini100', name: 'Minispielmeister', text: 'Gewinn 100 Minispiele.', ziel: 100, wert: (s) => s.spielsiege },
  { id: 'straehne', name: 'Lauf', text: 'Gewinn drei Minispiele nacheinander.', ziel: 3, wert: (s) => s.maxStraehne ?? 0 },
  { id: 'alle30', name: 'Neugierig', text: 'Probier 30 verschiedene Minispiele aus.', ziel: 30, wert: (s) => n(s.gespielt) },
  { id: 'alle', name: 'Alles gesehen', text: 'Spiel jedes Minispiel mindestens einmal.', ziel: TOTAL, wert: (s) => n(s.gespielt) },
  { id: 'team', name: 'Mannschaftsgeist', text: 'Gewinn als Team eine Serie.', ziel: 1, wert: (s) => s.seriensiege },
  { id: 'freunde', name: 'Zusammen stark', text: 'Schafft fünf gemeinsame Spiele gegen Karl.', ziel: 5, wert: (s) => s.gemeinsam },
  { id: 'duell', name: 'Satisfaktion', text: 'Gewinn fünf Duelle.', ziel: 5, wert: (s) => s.duellsiege },
  { id: 'item', name: 'Trickkiste', text: 'Setz 20 Items ein.', ziel: 20, wert: (s) => s.items },
  { id: 'weit', name: 'Wandertag', text: 'Lauf 500 Felder weit.', ziel: 500, wert: (s) => s.felder },
  { id: 'reich', name: 'Volles Sparschwein', text: 'Hab 60 Taler auf einmal.', ziel: 60, wert: (s) => s.maxTaler ?? 0 },
];

let listener = () => {};
export const onErfolg = (f) => { listener = f; };
/** Ändert die Statistik und meldet frisch erreichte Erfolge. */
function change(f) {
  const s = load(); if (f(s) === false) return;
  const fresh = ERFOLGE.filter((e) => !s.fertig.includes(e.id) && e.wert(s) >= e.ziel);
  s.fertig.push(...fresh.map((e) => e.id)); store.set('statistik', s);
  for (const e of fresh) listener(e);
}
export const zaehle = (k, d = 1) => change((s) => { s[k] = (s[k] || 0) + d; });
export const hoechst = (k, v) => { if (v > (load()[k] ?? 0)) change((s) => { s[k] = v; }); };

/** Ein Minispiel ist vorbei. Jeder Schlüssel zählt nur einmal, auch nach dem Neuladen. */
export function minispiel(mg, me) {
  const r = mg.results?.find((q) => q.pid === me); if (!r) return;
  change((s) => {
    if (s.neu.includes(mg.key)) return false;
    s.neu = [...s.neu, mg.key].slice(-30); s.gespielt[mg.id] = (s.gespielt[mg.id] || 0) + 1;
    const g = MINIGAMES[mg.id]; if (r.score !== null && !(g.score?.unit === 'time' && r.score >= (g.late ?? 80000))) { const b = s.beste[mg.id], asc = g.score?.dir === 'asc'; if (g.kind === 'solo' && (b === undefined || (asc ? r.score < b : r.score > b))) s.beste[mg.id] = r.score; }
    if (mg.stake === 'frei') return true; // Üben zählt nicht als Sieg
    const won = r.place === 1 && r.score !== null && mg.win !== 'karl';
    if (mg.stake === 'duell') { s.duelle++; if (won && r.prize >= 0 && mg.results.some((q) => q.place > 1)) s.duellsiege++; return true; }
    s.spiele++; if (won) { s.spielsiege++; s.straehne++; s.maxStraehne = Math.max(s.maxStraehne ?? 0, s.straehne); } else s.straehne = 0;
    if (mg.mode === 'c' && won) s.gemeinsam++;
    return true;
  });
}
/** Eine Partie oder Teamserie ist vorbei. */
export function partie(S, me) {
  const f = S.final?.find((q) => q.pid === me); if (!f) return;
  const key = `${S.code}${S.final.map((q) => `${q.pid}${q.crowns ?? ''}.${q.coins ?? ''}.${q.won}`).join()}`;
  change((s) => {
    if (s.neu.includes(key)) return false;
    s.neu = [...s.neu, key].slice(-30);
    if (S.play === 'freunde') { s.serien++; const T = S.tally, tie = T?.wir !== undefined ? T.wir <= T.karl : T?.rot === T?.blau; if (f.place === 1 && !tie) s.seriensiege++; return true; }
    s.partien++; if (f.place === 1) s.siege++; else s.niederlagen++;
    s.kronen += f.crowns ?? 0; s.taler += f.coins ?? 0; if (!s.welten.includes(S.world)) s.welten.push(S.world);
    return true;
  });
}
export const loesche = () => store.del('statistik');
