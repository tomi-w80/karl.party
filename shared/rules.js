// Gemeinsame Konstanten: Farben, Items, Minispiele, Spielregeln.

export const RULES = {
  minPlayers: 2,
  maxPlayers: 8,
  startCoins: 10,
  crownPrice: 20,
  plus: 3,
  minus: 3,
  maxItems: 3,
  dice: 10,
  roundOptions: [4, 8, 12],
  prizes: [10, 6, 4, 3, 2, 2, 1, 1],
};

export const COLORS = [
  { id: 'rot', name: 'Rot', hex: '#ef3340' },
  { id: 'blau', name: 'Blau', hex: '#2b6bf3' },
  { id: 'gelb', name: 'Gelb', hex: '#ffb800' },
  { id: 'gruen', name: 'Grün', hex: '#1fa84a' },
  { id: 'lila', name: 'Lila', hex: '#9333ea' },
  { id: 'orange', name: 'Orange', hex: '#ff7a1a' },
  { id: 'pink', name: 'Pink', hex: '#f0439b' },
  { id: 'tuerkis', name: 'Türkis', hex: '#0fb5ae' },
];
export const colorHex = (id) => (COLORS.find((c) => c.id === id) || COLORS[0]).hex;

export const ITEMS = {
  doppel: { name: 'Doppelwürfel', text: 'Du würfelst mit zwei Würfeln.' },
  wunsch: { name: 'Wunschwürfel', text: 'Du suchst dir eine Zahl von 1 bis 10 aus.' },
  klau: { name: 'Langfinger', text: 'Klaut jemandem bis zu 8 Taler.', target: true },
  tausch: { name: 'Platztausch', text: 'Du tauschst das Feld mit jemand anderem.', target: true },
  express: { name: 'Kronenexpress', text: 'Bringt dich kurz vor die Krone.' },
};

export const REACTIONS = ['😂', '😱', '👏', '😭', '😈', '❤️'];

// kind: 'arena' läuft in Echtzeit auf dem Server, 'solo' läuft auf jedem Handy mit gleichem Startwert.
// score (nur solo): dir 'desc' = mehr ist besser, 'asc' = weniger ist besser.
export const MINIGAMES = {
  // überall
  talerregen: { name: 'Talerregen', kind: 'arena', dur: 40, how: 'Sammle Taler ein. Große zählen fünf. Finger weg von den Bomben!', control: 'Ziehen zum Laufen' },
  kartoffel: { name: 'Heiße Kartoffel', kind: 'arena', dur: 70, how: 'Berühre jemanden, um die Kartoffel loszuwerden. Wenn sie platzt, bist du raus.', control: 'Ziehen zum Laufen, Knopf zum Sprinten' },
  fahndung: { name: 'Fahndung', kind: 'solo', dur: 35, how: 'Finde das gesuchte Gesicht in der Menge und tippe es an.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 60, unit: 'gefunden' } },
  punktlandung: { name: 'Punktlandung', kind: 'solo', dur: 45, how: 'Stoppe die Uhr so genau wie möglich. Die Anzeige verschwindet nach zwei Sekunden.', control: 'Tippen', score: { dir: 'asc', min: 0, max: 9000, unit: 'daneben' } },
  weristdas: { name: 'Wer ist das?', kind: 'solo', dur: 43, how: 'Eure Bilder werden langsam scharf. Tippe an, wer es ist. Je früher, desto mehr Punkte, aber du hast nur einen Versuch.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 600, unit: 'Punkte' } },
  // Schrebergarten
  rasenmaehen: { name: 'Rasen mähen', kind: 'arena', dur: 35, world: 'garten', how: 'Mähe den meisten Rasen in deiner Farbe. Übermähen ist erlaubt.', control: 'Ziehen zum Fahren, Knopf für Vollgas' },
  maulwurf: { name: 'Maulwurfalarm', kind: 'solo', dur: 30, world: 'garten', how: 'Tippe auf alles, was aus dem Loch guckt. Nur Karl lässt du in Ruhe!', control: 'Tippen', score: { dir: 'desc', min: -60, max: 150, unit: 'Punkte' } },
  // Nordsee
  krabben: { name: 'Krabbenrennen', kind: 'solo', dur: 30, world: 'nordsee', how: 'Tippe abwechselnd links und rechts. Wer stolpert, verliert Zeit.', control: 'Links, rechts, links, rechts', score: { dir: 'asc', min: 0, max: 60000, unit: 'time' } },
  sandbank: { name: 'Sandbank gesucht', kind: 'arena', dur: 60, world: 'nordsee', how: 'Steh auf einer Sandbank, wenn die Welle kommt. Es werden immer weniger.', control: 'Ziehen zum Laufen, Knopf zum Rempeln' },
  // Burg
  kanonen: { name: 'Kanonenhagel', kind: 'arena', dur: 45, world: 'burg', how: 'Weiche den Kugeln aus. Der Schatten zeigt, wo sie einschlagen.', control: 'Ziehen zum Laufen, Knopf zum Sprinten' },
  turmbau: { name: 'Turmbau', kind: 'solo', dur: 40, world: 'burg', how: 'Lass die Steine genau übereinander fallen. Was übersteht, bricht ab.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 200, unit: 'Steine' } },
  // Alpen
  schubsen: { name: 'Schollen\u00adschubsen', kind: 'arena', dur: 50, world: 'alpen', how: 'Schubse die anderen von der Eisscholle. Sie wird immer kleiner.', control: 'Ziehen zum Laufen, Knopf zum Rempeln' },
  slalom: { name: 'Riesenslalom', kind: 'solo', dur: 45, world: 'alpen', how: 'Fahr durch alle Tore. Jedes verpasste kostet zwei Sekunden.', control: 'Links oder rechts halten', score: { dir: 'asc', min: 0, max: 90000, unit: 'time' } },
  // Weltraum
  rakete: { name: 'Raketenflug', kind: 'solo', dur: 40, world: 'weltraum', how: 'Tippe für Schub und flieg durch die Lücken. Ein Crash kostet Zeit.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 80, unit: 'Lücken' } },
  funkspruch: { name: 'Funkspruch', kind: 'solo', dur: 50, world: 'weltraum', how: 'Merk dir die Folge der Signale und tippe sie nach. Sie wird immer länger.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 40, unit: 'Signale' } },
  // Geisterschloss
  lichtaus: { name: 'Licht aus', kind: 'arena', dur: 50, world: 'geister', how: 'Es ist stockdunkel! Mit dem Knopf blitzt deine Taschenlampe kurz auf. Wen du damit erwischst, der bringt dir einen Punkt.', control: 'Ziehen zum Laufen, Knopf für die Taschenlampe' },
  geisterfoto: { name: 'Geisterfoto', kind: 'solo', dur: 40, world: 'geister', how: 'Drück ab, wenn der Geist hell leuchtet und mitten im Sucher schwebt. Du hast acht Bilder. Karl im Nachthemd kostet Punkte!', control: 'Tippen', score: { dir: 'desc', min: -40, max: 80, unit: 'Punkte' } },
  // Jahrmarkt
  autoscooter: { name: 'Autoscooter', kind: 'arena', dur: 45, world: 'jahrmarkt', how: 'Ramme die anderen! Wer mit mehr Schwung trifft, bekommt den Punkt. Mit Vollgas gibt es zwei.', control: 'Ziehen zum Fahren, Knopf für Vollgas' },
  dosenwerfen: { name: 'Dosenwerfen', kind: 'solo', dur: 40, world: 'jahrmarkt', how: 'Wirf die Dosen um. Je weiter du wischst, desto höher fliegt der Ball. Goldene zählen drei, alle auf einmal gibt fünf extra.', control: 'Nach oben wischen', score: { dir: 'desc', min: 0, max: 300, unit: 'Punkte' } },
};

/** Taschenlampe in „Licht aus“: Reichweite und halber Öffnungswinkel. */
export const BEAM = { r: 4.4, half: 0.42 };

export const gamesForWorld = (worldId) =>
  Object.keys(MINIGAMES).filter((id) => !MINIGAMES[id].world || MINIGAMES[id].world === worldId);

export function formatScore(gameId, s) {
  const g = MINIGAMES[gameId];
  if (s === null || s === undefined) return 'nicht dabei';
  if (g.kind === 'solo') {
    const u = g.score.unit;
    if (u === 'time') return s >= 50000 && gameId === 'krabben' ? 'nicht im Ziel' : s >= 80000 ? 'nicht im Ziel' : `${(s / 1000).toFixed(2).replace('.', ',')} s`;
    if (u === 'daneben') return `${(s / 1000).toFixed(2).replace('.', ',')} s daneben`;
    if (s === 1 && u === 'Punkte') return '1 Punkt';
    if (s === 1 && u === 'Steine') return '1 Stein';
    if (s === 1 && u === 'Signale') return '1 Signal';
    if (s === 1 && u === 'Lücken') return '1 Lücke';
    return `${s} ${u}`;
  }
  if (gameId === 'talerregen') return s === 1 ? '1 Taler' : `${s} Taler`;
  if (gameId === 'autoscooter' || gameId === 'lichtaus') return s === 1 ? '1 Punkt' : `${s} Punkte`;
  if (gameId === 'rasenmaehen') return `${s} % gemäht`;
  return s >= 9999 ? 'überlebt' : `${s.toFixed(1).replace('.', ',')} s überlebt`;
}

/** Sortiert Punkte zu Platzierungen; Gleichstand teilt sich den Platz. */
export function rankScores(scores, dir = 'desc') {
  const val = (s) => (s === null || s === undefined ? -Infinity : dir === 'asc' ? -s : s);
  const list = Object.entries(scores).map(([pid, s]) => ({ pid, score: s ?? null, v: val(s) }));
  list.sort((a, b) => (a.v === b.v ? 0 : b.v - a.v));
  let place = 0;
  return list.map((e, i) => {
    if (i === 0 || e.v !== list[i - 1].v) place = i + 1;
    return { pid: e.pid, score: e.score, place };
  });
}

/** Kleiner deterministischer Zufallsgenerator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.shuffle = (arr) => {
    const a2 = [...arr];
    for (let i = a2.length - 1; i > 0; i--) { const j = f.int(i + 1); [a2[i], a2[j]] = [a2[j], a2[i]]; }
    return a2;
  };
  return f;
}
