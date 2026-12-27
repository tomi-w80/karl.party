// Dialoge: Einstellungen, Anleitung, Statistik, Erfolge und Minispiel-Auswahl.
import { WORLDS } from '/shared/worlds.js';
import { RULES, FIELDS, ITEMS, MINIGAMES, playable, formatScore } from '/shared/rules.js';
import { h, sheet, store } from './ui.js';
import { icon, itemIcon, gameArt } from './art.js';
import { sfx, setSound, soundOn, volume, setVolume } from './sound.js';
import { statistik, ERFOLGE, loesche } from './erfolge.js';
import { tileIcon } from './tiles.js';

/** Zwei Regler und ein Schalter. */
export function regler() {
  const row = (k, name) => { const inp = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(volume(k) * 100)), 'aria-label': `Lautstärke ${name}`, oninput: (e) => { setVolume(k, e.target.value / 100); btn.textContent = label(); }, onchange: () => k === 'effekte' && sfx('coin') }); return h('label.regler', null, h('span', null, name), inp); };
  const label = () => (soundOn() ? 'Ton ganz aus' : 'Ton wieder an'), btn = h('button.btn.alt', { onclick: () => { setSound(!soundOn()); btn.textContent = label(); if (soundOn()) sfx('coin'); } }, label());
  return h('div.stack', null, row('musik', 'Musik'), row('effekte', 'Effekte'), btn);
}
export const einstellungen = () => sheet('Lautstärke', regler());

export function hilfe() {
  const list = (o) => h('div.itemlist', null, o);
  sheet('So wird gespielt', h('div.stack.help', null,
    h('p', null, `Reihum würfelt ihr und lauft über das Brett. Wer an Karl vorbeikommt, kann für ${RULES.crownPrice} Taler eine Krone kaufen. Danach zieht Karl um. Am Ende gewinnt, wer die meisten Kronen hat. Bei Gleichstand zählen die Taler.`),
    h('details', { open: true }, h('summary', null, 'Felder'), list(Object.entries(FIELDS).map(([k, f]) => h('div', null, h('i.feld', null, tileIcon(k)), h('span', null, h('b', null, f.name), f.text)))),
      h('p.small', null, 'In den letzten zwei Runden zählen Blau und Rot doppelt.')),
    h('details', null, h('summary', null, 'Minispiele und Taler'), h('p', null, `Nach jeder Runde kommt ein Minispiel. Auf welchem Feld du stehst, bestimmt deine Farbe: Alle gleich heißt jeder gegen jeden, sonst spielt Rot gegen Blau. Ab und zu spielt ihr alle gemeinsam gegen Karl.`),
      h('p', null, `Platz 1 bekommt ${RULES.prizes[0]} Taler, Platz 2 ${RULES.prizes[1]} und Platz 3 ${RULES.prizes[2]}. Im Team bekommt jeder aus dem Siegerteam ${RULES.teamPrize}. Sind die Teams ungleich groß, zählt der Durchschnitt.`)),
    h('details', null, h('summary', null, 'Items'), h('p', null, `Du trägst höchstens ${RULES.maxItems} Items. Vor dem Würfeln darfst du eins einsetzen. Es gibt sie auf Item-Feldern und an Verkaufsständen.`), list(Object.entries(ITEMS).map(([id, it]) => h('div', null, h('i', { html: itemIcon[id] }), h('span', null, h('b', null, it.name), it.text, it.price ? ` Kostet ${it.price} Taler.` : ''))))),
    h('details', null, h('summary', null, 'Zum Schluss'), h('p', null, 'Karl vergibt drei Bonuskronen, eine davon immer für die meisten gewonnenen Minispiele. Erst danach steht fest, wer gewonnen hat.'))));
}

/** Statistik, Erfolge und Bestwerte dieses Geräts. */
export function rekorde(start = 0) {
  const box = h('div.stack'), tabs = ['Statistik', 'Erfolge', 'Bestwerte'];
  const draw = (t) => {
    const s = statistik(), z = (n, l) => h('div', null, h('b', null, String(n)), h('span', null, l)), q = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '–');
    const views = [
      () => [h('div.zahlen', null, z(s.partien, 'Partien'), z(s.siege, 'Siege'), z(s.niederlagen, 'Niederlagen'), z(q(s.siege, s.partien), 'Siegquote'), z(s.kronen, 'Kronen'), z(s.taler, 'Taler am Ende'), z(s.spiele, 'Minispiele'), z(s.spielsiege, 'davon gewonnen'), z(s.maxStraehne ?? 0, 'Siege am Stück'), z(`${s.duellsiege}/${s.duelle}`, 'Duelle gewonnen'), z(`${s.seriensiege}/${s.serien}`, 'Teamserien'), z(s.gemeinsam, 'mal Karl besiegt')),
        h('p.small', null, 'Gezählt wird nur auf diesem Gerät.'), h('button.link.danger', { onclick: () => { const c = sheet('Statistik löschen?', h('div.stack', null, h('p', null, 'Zahlen, Erfolge und Bestwerte sind dann weg.'), h('button.btn.big', { onclick: () => { loesche(); c(); draw(0); } }, 'Löschen'), h('button.btn.alt.big', { onclick: () => c() }, 'Behalten'))); } }, 'Alles löschen')],
      () => [h('p.small', null, `${s.fertig.length} von ${ERFOLGE.length} geschafft`), h('div.erfolge', null, ERFOLGE.map((e) => { const ok = s.fertig.includes(e.id), v = Math.min(e.ziel, e.wert(s)); return h(`div${ok ? '.ok' : ''}`, { style: { '--p': `${ok ? 100 : (v / e.ziel) * 100}%` } }, h('i', { html: icon.pokal }), h('span', null, h('b', null, e.name), e.text, h('em', null, ok ? 'Geschafft' : `${v} von ${e.ziel}`))); }))],
      () => { const l = Object.entries(s.beste).filter(([id]) => MINIGAMES[id]); return l.length ? [h('ul.beste', null, l.map(([id, v]) => h('li', null, h('i', { html: gameArt[id] }), h('b', null, MINIGAMES[id].name), h('span', null, formatScore(id, v)))))] : [h('p', null, 'Noch nichts da. Bestwerte gibt es für Spiele, die jeder auf seinem eigenen Handy spielt.')]; },
    ];
    box.replaceChildren(h('div.seg', { role: 'group' }, tabs.map((n, i) => h('button', { 'aria-pressed': String(i === t), onclick: () => draw(i) }, h('b', null, n)))), ...views[t]().flat(3));
  };
  draw(start); sheet('Statistik und Erfolge', box);
}

const MODES = [['f', 'Jeder gegen jeden'], ['t', 'Teams'], ['o', 'Alle gegen einen'], ['c', 'Gemeinsam']];
let mode = 'f', filter = 'alle';
/** Minispiele zum Aussuchen: erst die Spielart, dann das Spiel. */
export function auswahl(n, host, onpick, redraw) {
  const groups = [['alle', 'Überall'], ...WORLDS.map((w) => [w.id, w.name])], set = (k, v) => () => { if (k === 'm') mode = v; else filter = v; sfx('tap'); redraw(); };
  if (mode === 'o' && n < 3) mode = 'f';
  const ids = Object.keys(MINIGAMES).filter((id) => playable(id, mode, n) && (filter === 'alle' || (MINIGAMES[id].world ?? 'ueberall') === filter));
  return [h('div.seg.vier', { role: 'group', 'aria-label': 'Spielart' }, MODES.map(([k, t]) => h('button', { 'aria-pressed': String(k === mode), disabled: k === 'o' && n < 3, onclick: set('m', k) }, h('b', null, t)))),
    h('div.reiter', { role: 'group', 'aria-label': 'Welt' }, [['alle', 'Alle'], ['ueberall', 'In jeder Welt'], ...groups.slice(1)].map(([k, t]) => h('button', { 'aria-pressed': String(k === filter), onclick: set('w', k) }, t))),
    host && h('button.btn.big', { onclick: () => onpick(null, mode) }, 'Überrasch uns'),
    ids.length ? h('div.spiele', null, ids.map((id) => h('button', { disabled: !host, onclick: () => onpick(id, mode) }, h('i', { html: gameArt[id] }), h('span', null, MINIGAMES[id].name)))) : h('p.center', null, 'Hier gibt es für diese Spielart nichts Eigenes. Nimm eine andere Welt oder Spielart.')];
}

export const gespeichert = () => { const s = store.get('partie'), d = s?.data; return d?.players && WORLDS.some((w) => w.id === d.world) ? s : null; };
