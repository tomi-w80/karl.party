// Weltdefinitionen – wird von Server (Spielregeln) und Client (3D-Darstellung) gemeinsam genutzt.
//
// Feldtypen: s Start · b +Taler · r −Taler · e Weltereignis · i Item · k Karl-Feld
//            h Verkaufsstand · w Warp · g Glück · p Pech · d Duell
// Punkte sind [x, y, z]; y ist die Höhe. Die Felder werden gleichmäßig auf der Kurve verteilt.

export const WORLDS = [
  {
    id: 'garten',
    name: 'Schrebergarten',
    tagline: 'Maulwürfe, Gartenzwerge und ein sehr kurzer Rasen.',
    eventName: 'Maulwurfsloch',
    eventHint: 'Der Maulwurf zieht dich durch seinen Tunnel zu einem anderen Loch.',
    ui: { main: '#2f9e44', deep: '#14532d', soft: '#d8f5c8' },
    sky: ['#4a94d8', '#cfe3ea'], sun: ['#fff1d6', 3.4],
    tint: '#ffffff', rock: '#d8a884',
    ground: '#74c947', high: '#8fd95a', side: '#9a6238',
    trail: '#d9bd84',
    sea: { kind: 'fields', colors: ['#dfe8c4', '#ffffff', '#fff0d8', '#ffe39a'], y: -1.5 },
    path: '#f3dfae',
    drop: 2.6, noise: 0.25,
    loop: {
      pts: [[-11, 0, 5], [-6, 0, 8], [0, 0.3, 6.5], [6, 0.5, 8.5], [11.5, 0.3, 5], [10, 0.8, -1],
        [12, 1, -6], [6, 1.2, -8.5], [1, 1, -6], [-5, 0.8, -8.5], [-11.5, 0.5, -6], [-9.5, 0, -1]],
      types: 'sbbigerbkhebpbidebbrwkbehibdbegb',
    },
    branches: [
      { from: [0, 6.5], to: [1, -6], pts: [[0.6, 0.5, 2], [0, 0.7, -2]], types: 'rber', label: 'Trampelpfad' },
    ],
  },
  {
    id: 'nordsee',
    name: 'Nordseeinsel',
    tagline: 'Strandkorb, Leuchtturm – und alle drei Runden kommt die Flut.',
    eventName: 'Flaschenpost',
    eventHint: 'Eine Flaschenpost! Darin kann alles Mögliche stecken.',
    ui: { main: '#0f7fa8', deep: '#0b3c57', soft: '#d3effa' },
    sky: ['#3f8fd2', '#d5e8f0'], sun: ['#fff3dc', 3.5],
    rock: '#ffe0b0',
    ground: '#f1d391', high: '#a9cf6b', side: '#d9ad63',
    trail: '#e3bd78',
    sea: { kind: 'water', colors: ['#4fb0a4', '#0f5877', '#f2f8f8'], y: -0.42, flood: 0.12 },
    path: '#fff3cf',
    drop: 2.4, noise: 0.2,
    loop: {
      pts: [[-13, 0.4, 3], [-8, 0.4, 7], [-2, 0.4, 8], [4, 0.5, 6], [8, 0.5, 8.5], [13, 0.6, 5],
        [13.5, 0.8, -1], [9, 1.2, -5], [3.5, 1.4, -7.5], [-2, 1, -5], [-7, 0.8, -7.5], [-12.5, 0.6, -4]],
      types: 'sbebgirbkhbebpbidbekwrbihebdbbgb',
    },
    branches: [
      { from: [4, 6], to: [-2, -5], pts: [[2.4, -0.1, 2.4], [-0.6, -0.1, -1.4]], types: 'bib', label: 'Wattweg', tide: true },
    ],
  },
  {
    id: 'burg',
    name: 'Burg Karlstein',
    tagline: 'Abendrot, Katapulte und eine Zugbrücke, die Zoll kostet.',
    eventName: 'Katapult',
    eventHint: 'Das Katapult schießt dich irgendwohin. Wohin, weiß keiner.',
    ui: { main: '#c2410c', deep: '#43206b', soft: '#ffe3cf' },
    sky: ['#4b5f9a', '#f2b48a'], sun: ['#ffd0a0', 3.6],
    tint: '#fff0bc', rock: '#c9bcc4',
    ground: '#6d9a4c', high: '#88ab58', side: '#7b6a86',
    trail: '#b59c7c',
    sea: { kind: 'water', colors: ['#4d7c86', '#1d4568', '#f6e3d4'], y: -1.0 },
    path: '#d8cfe0',
    drop: 3.2, noise: 0.3,
    loop: {
      pts: [[-12, 0.2, 6], [-6, 0.2, 9], [1, 0.4, 8.5], [8, 0.8, 8], [12.5, 1.2, 3], [11.5, 1.8, -3.5],
        [6.5, 2.4, -8], [0, 2.8, -9], [-6.5, 2.4, -8], [-11.5, 1.6, -4.5], [-13, 0.8, 1]],
      types: 'sbibgebrkhbiedbpbkbewribhebdbgbb',
    },
    branches: [
      { from: [1, 8.5], to: [0, -9], pts: [[0.5, 1.4, 4], [0, 2, 0], [0, 2.4, -4.5]], types: 'bibkbb', label: 'Zugbrücke', toll: 5 },
    ],
  },
  {
    id: 'alpen',
    name: 'Karlspitze',
    tagline: 'Oben liegt Schnee. Er bleibt aber nicht oben.',
    eventName: 'Lawine',
    eventHint: 'Lawine! Wer weit oben steht, rutscht ins Tal.',
    ui: { main: '#3565d8', deep: '#1c2f6b', soft: '#e2ecff' },
    sky: ['#2f7bd0', '#dbe9f6'], sun: ['#fff6e6', 3.5],
    tint: '#eaf0d2', rock: '#e2e6ee',
    ground: '#8fc07a', high: '#ffffff', side: '#7e8ba6', snowAt: 1.7,
    trail: '#cdb48e',
    sea: { kind: 'clouds', colors: ['#8ea9cc', '#4f7fb8', '#ffffff'], y: -1.2 },
    path: '#e8d6ba',
    drop: 3.4, noise: 0.35,
    loop: {
      pts: [[-12, 0, 7], [-6, 0.2, 9], [1, 0.3, 8], [7, 0.6, 9], [12.5, 1.2, 5], [11, 2.4, -1],
        [12, 3.8, -6], [6, 5, -8.5], [0, 5.6, -6.5], [-5, 4.4, -8.5], [-11, 2.8, -6.5], [-9, 1.4, -1], [-13, 0.5, 3]],
      types: 'sbbibgrbkhebidbpebkbiwebrbhegbdbib',
    },
    branches: [
      { from: [1, 8], to: [0, -6.5], pts: [[2.5, 2, 3.5], [1.5, 4, -1.5]], types: 'rbir', label: 'Skilift' },
    ],
  },
  {
    id: 'weltraum',
    name: 'Karl-Orbit',
    tagline: 'Schwebende Felder und Wurmlöcher ohne Manieren.',
    eventName: 'Wurmloch',
    eventHint: 'Das Wurmloch tauscht dich mit jemand anderem.',
    ui: { main: '#7c3aed', deep: '#1d1050', soft: '#e9dfff' },
    sky: ['#1a1440', '#4a3a78'], sun: ['#fff4e2', 3.3],
    ground: null, side: '#5b4a9e',
    path: '#8ff0e4',
    loop: {
      pts: [[-12, 0, 5], [-7, 1, 8.5], [-1, 2, 7], [3, 1, 3.5], [8, 0, 6.5], [13, 1, 4],
        [12, 2.2, -3], [7, 3, -7.5], [2, 2, -4], [-3, 1, -8], [-9, 2, -8], [-13, 1, -2]],
      types: 'sbbegibrbhkebdibpbekwbirhebbgbdb',
    },
    branches: [
      { from: [3, 3.5], to: [2, -4], pts: [[2.2, 2.6, 0]], types: 'er', label: 'Sternenbrücke' },
    ],
  },
  {
    id: 'jahrmarkt',
    name: 'Karls Jahrmarkt',
    tagline: 'Riesenrad, Lichterketten und eine Achterbahn ohne Fahrplan.',
    eventName: 'Achterbahn oder Glücksrad',
    eventHint: 'Die Bahn fährt dich ein Stück weiter, am Rad gewinnst oder verlierst du Taler.',
    ui: { main: '#c2255c', deep: '#2b1a55', soft: '#ffe0ea' },
    sky: ['#27306e', '#e59a8c'], sun: ['#ffc8a6', 2.7],
    tint: '#f2e6c4', rock: '#c9a08c',
    dusk: 0.88,
    ground: '#6f9a4a', high: '#8db05c', side: '#8a5f4c',
    trail: '#cdb089',
    sea: { kind: 'fields', colors: ['#c4cfa8', '#cfc6b4', '#d8c8a4', '#e0c890'], y: -1.2 },
    path: '#f0dcc0',
    drop: 2.2, noise: 0.16,
    loop: {
      pts: [[-12, 0, 5.5], [-7, 0, 8.5], [-1.5, 0.2, 6.5], [4, 0.3, 8.5], [10, 0.3, 7.5], [13, 0.4, 2.5], [9.5, 0.6, -1],
        [12, 0.8, -6], [6, 0.8, -8.5], [0, 0.6, -6.5], [-6, 0.6, -8.5], [-12.5, 0.4, -6], [-10, 0.1, -0.5]],
      types: 'sbebigrbekhbpeidbkbewribhegdbbib',
    },
    branches: [
      { from: [-1.5, 6.5], to: [0, -6.5], pts: [[-1.8, 0.4, 2.5], [-0.6, 0.5, -2.5]], types: 'ribe', label: 'Budengasse' },
    ],
  },
  {
    id: 'geister',
    name: 'Geisterschloss',
    tagline: 'Nebel, Kerzenlicht und ein Gespenst mit klebrigen Fingern.',
    eventName: 'Das Gespenst geht um',
    eventHint: 'Es klaut jemandem Taler und bringt sie jemand anderem.',
    ui: { main: '#5b4fc4', deep: '#1b1838', soft: '#e6e4fb' },
    sky: ['#141a42', '#6a72a6'], sun: ['#c4d2ff', 2.7],
    tint: '#93a9bd', rock: '#a39fc0',
    dusk: 0.8,
    ground: '#5c7a68', high: '#7f9a86', side: '#5a5574',
    trail: '#9c93a8',
    sea: { kind: 'clouds', colors: ['#6c76a8', '#2b3160', '#b9c2e6'], y: -1.1 },
    path: '#c9c3da',
    drop: 3, noise: 0.28,
    loop: {
      pts: [[-12.5, 0.2, 6], [-7, 0.1, 8.8], [-0.5, 0.2, 8], [6, 0.3, 8.8], [12, 0.5, 6.5], [12.5, 0.9, 0.5],
        [10.5, 1.4, -5], [5, 1.7, -8], [-1, 1.8, -7], [-7, 1.4, -8.5], [-12.5, 0.9, -5.5], [-11, 0.4, 0]],
      types: 'sbibregkhribedbpkbewribbrghebibd',
    },
    // Geheimgänge: je Runde ist genau einer offen.
    branches: [
      { from: [-5, 8.6], to: [-5, -8], pts: [[-5.2, 0.4, 4], [-4.6, 0.9, -1], [-5, 1.2, -4.5]], types: 'birebk', label: 'Geheimgang', secret: 0 },
      { from: [5, 8.7], to: [5, -8], pts: [[4.8, 0.5, 4], [4.2, 1, -0.5], [4.8, 1.4, -4.5]], types: 'riebib', label: 'Gruftgang', secret: 1 },
    ],
  },
  {
    id: 'dino',
    name: 'Dino-Vulkan',
    tagline: 'Farne, Saurier und ein Berg mit schlechter Laune.',
    eventName: 'Flugsaurier',
    eventHint: 'Der Flugsaurier schnappt dich und setzt dich bei jemand anderem ab.',
    ui: { main: '#c23a16', deep: '#3a1420', soft: '#ffe2d0' },
    sky: ['#5c7fa6', '#f3b98c'], sun: ['#ffd9ae', 3.5],
    tint: '#e6e08a', rock: '#8a6f6a',
    ground: '#5f9a3c', high: '#7a6a5c', side: '#5a3d38',
    trail: '#b98f68',
    sea: { kind: 'water', colors: ['#5f9c86', '#1f5a58', '#eef2dc'], y: -1.0 },
    path: '#ecd2ac',
    drop: 2.8, noise: 0.3,
    loop: {
      pts: [[-12.5, 0.1, 5], [-8, 0.1, 8.5], [-2, 0.2, 7], [3.5, 0.3, 8.8], [9.5, 0.3, 7.5], [13, 0.6, 2.5],
        [11, 1, -2.5], [12, 1.4, -7], [6.5, 1.8, -8.8], [0.5, 1.8, -7], [-5.5, 1.5, -8.8], [-11.5, 0.9, -6.5], [-10, 0.4, -0.5]],
      types: 'sbeibgrbkhebpidbekbrwbeihrbgbebd',
    },
    branches: [
      { from: [-2, 7], to: [0.5, -7], pts: [[-2.6, 0.7, 3], [-1.6, 1.2, -1.5]], types: 'gibr', label: 'Lavapfad', lava: true },
    ],
  },
  {
    id: 'kueche',
    name: 'Karls Riesenküche',
    tagline: 'Brokkoli so hoch wie Bäume. Ihr seid klein wie Zuckerwürfel.',
    eventName: 'Der Toaster',
    eventHint: 'Er schleudert dich über das Brett. Goldbraun geht es näher zu Karl, verbrannt irgendwohin.',
    ui: { main: '#d6452f', deep: '#4a1f1a', soft: '#ffe9d6' },
    sky: ['#f7e3bd', '#f3e2c8'], sun: ['#ffeccd', 3.3],
    // Statt Rasen liegt eine karierte Tischdecke auf dem Küchentisch.
    cloth: ['#fbf3e2', '#86b3bd'],
    ground: '#cfe0dd', high: '#ffffff', side: '#9a6a42',
    trail: '#fbf6ec', steps: 'kueche/keks',
    sea: { kind: 'table', colors: ['#c98f56', '#ffffff', '#fff0d8', '#e0b080'], y: -1.25 },
    path: '#fff7e8',
    drop: 2.5, noise: 0.22,
    loop: {
      pts: [[-12, 0.2, 6.5], [-6.5, 0.1, 8.6], [-1, 0.2, 7.2], [4.5, 0.3, 8.8], [10.5, 0.3, 7.2], [13, 0.5, 1.8],
        [10.6, 0.8, -2.4], [12.4, 1, -6.6], [7, 1.1, -8.8], [1.5, 0.9, -7], [-4, 0.9, -8.6], [-10, 0.8, -7.8], [-13, 0.5, -2.6], [-10.4, 0.2, 1.6]],
      types: 'sbegibrbkhebpidebkbwrbeihgbrebdb',
    },
    branches: [
      { from: [4.5, 8.8], to: [1.5, -7], pts: [[4.2, 0.4, 4.6], [3.2, 0.6, 0.6], [3.4, 0.8, -3.4]], types: 'bigrb', label: 'Krümelpfad' },
    ],
  },
];

export const worldById = (id) => WORLDS.find((w) => w.id === id) || WORLDS[0];

// ---------- Kurven ----------

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return p1.map((_, i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t
    + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
    + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

/** Tastet eine Catmull-Rom-Kurve fein ab. */
export function sampleCurve(pts, closed, per = 24) {
  const n = pts.length, out = [];
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < per; k++) out.push(catmull(at(i - 1), at(i), at(i + 1), at(i + 2), k / per));
  }
  out.push([...(closed ? out[0] : pts[n - 1])]);
  return out;
}

/** Verteilt `count + 1` Punkte (inkl. beider Enden) nach Bogenlänge. */
function spread(samples, count) {
  const len = [0];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const total = len[len.length - 1], out = [];
  let j = 1;
  for (let i = 0; i <= count; i++) {
    const want = (total * i) / count;
    while (j < len.length - 1 && len[j] < want) j++;
    const f = (want - len[j - 1]) / (len[j] - len[j - 1] || 1);
    out.push(samples[j - 1].map((v, k) => v + (samples[j][k] - v) * f));
  }
  return out;
}

const TYPE = { s: 'start', b: 'plus', r: 'minus', e: 'event', i: 'item', k: 'karl', h: 'shop', w: 'warp', g: 'glueck', p: 'pech', d: 'duell' };
const cache = new Map();

/**
 * Baut den Spielplan-Graphen.
 * nodes: [{id,x,y,z,type,next:[id],branch}] – `branch` ist der Index der Abzweigung oder −1.
 */
export function buildBoard(worldId) {
  if (cache.has(worldId)) return cache.get(worldId);
  const w = worldById(worldId);
  const nodes = [];
  const n = w.loop.types.length;
  const pos = spread(sampleCurve(w.loop.pts, true), n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos[i];
    nodes.push({ id: i, x, y, z, type: TYPE[w.loop.types[i]], next: [(i + 1) % n], branch: -1 });
  }
  const nearest = ([x, z]) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(nodes[i].x - x, nodes[i].z - z);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const curves = [sampleCurve(w.loop.pts, true)];
  w.branches.forEach((b, bi) => {
    const from = nodes[nearest(b.from)], to = nodes[nearest(b.to)];
    const curve = sampleCurve([[from.x, from.y, from.z], ...b.pts, [to.x, to.y, to.z]], false);
    curves.push(curve);
    const bp = spread(curve, b.types.length + 1);
    let prev = from;
    for (let k = 0; k < b.types.length; k++) {
      const [x, y, z] = bp[k + 1];
      const node = { id: nodes.length, x, y, z, type: TYPE[b.types[k]], next: [], branch: bi };
      nodes.push(node);
      prev.next.push(node.id);
      prev = node;
    }
    prev.next.push(to.id);
  });
  // Auf dem Jahrmarkt wechseln sich Achterbahn und Glücksrad ab.
  if (w.id === 'jahrmarkt') nodes.filter((q) => q.type === 'event').forEach((q, i) => { q.ride = i % 2 ? 'rad' : 'bahn'; });
  const board = { world: w, nodes, curves, loopLength: n };
  cache.set(worldId, board);
  return board;
}

/** Kürzeste Schrittzahl von a nach b (für Hinweise und Bots). */
export function distance(board, a, b) {
  if (a === b) return 0;
  const seen = new Set([a]);
  let front = [a], d = 0;
  while (front.length) {
    d++;
    const nx = [];
    for (const id of front) for (const t of board.nodes[id].next) {
      if (t === b) return d;
      if (!seen.has(t)) { seen.add(t); nx.push(t); }
    }
    front = nx;
  }
  return Infinity;
}
