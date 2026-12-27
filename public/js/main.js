// Einstieg: hält den Spielstand, wählt den Bildschirm, spielt Ereignisse ab.
import qrcode from '/vendor/qrcode.mjs';
import { WORLDS, worldById } from '/shared/worlds.js';
import { RULES, COLORS, ITEMS, REACTIONS, MINIGAMES, colorHex, formatScore, rng } from '/shared/rules.js';
import { $, h, region, toast, sheet, store } from './ui.js';
import { avatar, onAvatar, drawFace, icon, itemIcon, karlSvg, gameArt } from './art.js';
import { Net } from './net.js';
import { sfx, note, unlock, playMusic, setSound, soundOn } from './sound.js';
import { Stage } from './stage.js';
import { Board3D } from './board3d.js';
import { Arena3D, Podium3D } from './arena3d.js';
import { GAMES } from './games.js';
import { photoButtons, crop, toDataUrl, fromDataUrl, upload } from './photo.js';

const hud = $('#hud'), dock = $('#dock'), screen = $('#screen'), pop = $('#pop'), sayEl = $('#say'), floatEl = $('#float');
let S = null;            // letzter Spielstand vom Server
let me = null, token = null;
let game = null;         // laufendes Minispiel auf diesem Gerät
let bonus = [];          // Ehrenkronen fürs Finale
let joinError = '', busy = false;
const urlCode = (location.pathname.match(/^\/([A-Za-z]{4})$/) || [])[1]?.toUpperCase() || '';
let wantCode = urlCode;
const tv = new URLSearchParams(location.search).has('tv');
const profile = store.get('ich', { name: '', color: COLORS[Math.floor(Math.random() * 8)].id, photo: null });
const saveProfile = () => store.set('ich', profile);

let stage;
try { stage = new Stage($('#gl')); } catch (e) {
  console.error(e);
  screen.replaceChildren(h('div.panel.stack', null, h('h2', null, 'Dein Browser zeigt kein 3D'), h('p', null, 'Karl Party braucht WebGL. Öffne die Seite in einem aktuellen Chrome, Safari oder Firefox.')));
  throw e;
}

const P = (id) => S?.players.find((p) => p.id === id);
const isHost = () => S && me === S.hostId;
const face = (p, cls = '') => {
  const el = h(`img.face${cls}`, { alt: '', draggable: 'false', src: avatar(p, S?.code).url, 'data-pid': p.id, style: { '--c': colorHex(p.color) } });
  return el;
};
onAvatar((id) => { const p = P(id); if (p) for (const i of document.querySelectorAll(`img[data-pid="${id}"]`)) { const u = avatar(p, S.code).url; if (i.getAttribute('src') !== u) i.src = u; } });
const amount = (kind, n) => h(`span.amt.${kind}`, { 'aria-label': `${n} ${kind === 'krone' ? 'Kronen' : 'Taler'}` }, h('i', { html: icon[kind] }), String(n));

// ---------- Verbindung ----------
const net = new Net(onMessage, (on) => { $('#offline').hidden = on || !S; if (!on) busy = false; });
net.hello = () => {
  const seat = store.get('platz');
  if (S && !me) return { t: 'watch', code: S.code };
  if (tv && wantCode) return { t: 'watch', code: wantCode };
  if (seat && (!wantCode || seat.code === wantCode)) return { t: 'resume', code: seat.code, token: seat.token };
  return null;
};
addEventListener('visibilitychange', () => { if (!document.hidden) { net.wake(); unlock(); awake(); } });
addEventListener('online', () => net.wake());

let lock;
async function awake() { try { if (S && S.phase !== 'lobby' && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch { /* braucht HTTPS */ } }

function onMessage(m) {
  if (m.t === 'state') { S = m.s; render(); }
  else if (m.t === 'ev') onEvent(m);
  else if (m.t === 'a') { if (game?.key === m.key && game.view) game.view.onData(m); }
  else if (m.t === 'live') { if (S?.mg?.key === m.key) { S.mg.live = m.live; game?.live?.(m.live); } }
  else if (m.t === 'welcome') {
    me = m.you; token = m.token; busy = false; joinError = '';
    const fresh = me && store.get('platz')?.token !== token;
    if (me) store.set('platz', { code: m.code, token });
    wantCode = m.code;
    history.replaceState(null, '', `/${m.code}${me ? '' : '?tv'}`);
    if (fresh && profile.photo) upload(m.code, me, token, fromDataUrl(profile.photo)).catch(() => toast('Dein Foto ließ sich nicht hochladen.'));
  } else if (m.t === 'err') {
    busy = false;
    if (S) return toast(m.text);
    if (m.code === 'noseat' || (m.code === 'noroom' && store.get('platz'))) { const old = store.get('platz'); store.del('platz'); if (old?.code === wantCode && m.code === 'noroom') { wantCode = ''; history.replaceState(null, '', '/'); } }
    else joinError = m.code === 'running' ? 'running' : m.text;
    if (m.code === 'noroom' && tv) { wantCode = ''; joinError = m.text; }
    render();
  } else if (m.t === 'kicked') goHome('Du wurdest aus dem Raum genommen.');
  else if (m.t === 'replaced') { net.stop(); pop.replaceChildren(h('div.shade', null, h('div.sheet.stack', null, h('h2', null, 'Du spielst jetzt woanders weiter'), h('p', null, 'Dieser Platz ist in einem anderen Fenster geöffnet.'), h('button.btn.big', { onclick: () => location.reload() }, 'Hier weiterspielen')))); }
}

function goHome(text) {
  S = null; me = null; token = null; wantCode = ''; store.del('platz'); history.replaceState(null, '', '/');
  endGame(); closeProfile?.(); document.querySelectorAll('body > .shade').forEach((e) => e.remove());
  for (const el of [pop, sayEl, floatEl]) el.replaceChildren(); sayEl.className = '';
  render(); if (text) toast(text);
}

// ---------- Bühne ----------
let boardView = null;
function showBoard(worldId, code) {
  const key = `${worldId}|${code}`;
  if (boardView?.key !== key || stage.view !== boardView) { boardView = new Board3D(worldId, code); boardView.key = key; stage.show(boardView); }
  return boardView;
}
function inset() {
  requestAnimationFrame(() => {
    const wide = innerWidth > 820, panel = $('.panel', screen);
    if (panel && wide) return stage.setInset(0, 0, panel.getBoundingClientRect().right);
    stage.setInset(!hud.hidden ? hud.offsetHeight : $('.champ')?.getBoundingClientRect().bottom ?? 0, panel ? Math.max(0, innerHeight - panel.getBoundingClientRect().top) : !dock.hidden ? dock.offsetHeight : S?.phase === 'mgPlay' && !wide ? 84 : 0);
  });
}
new ResizeObserver(inset).observe(hud); new ResizeObserver(inset).observe(dock); addEventListener('resize', inset);

// ---------- Zeichnen ----------
let homeWorld = WORLDS[Math.floor(Math.random() * WORLDS.length)].id;
function render() {
  const ph = S?.phase ?? 'home';
  document.body.dataset.phase = ph;
  const w = worldById(S?.world ?? homeWorld);
  for (const [k, v] of Object.entries(w.ui)) document.body.style.setProperty(`--w-${k}`, v);
  if (ph !== 'mgPlay') endGame();
  hud.hidden = !['board', 'mgPlay'].includes(ph) || (ph === 'mgPlay' && MINIGAMES[S.mg.id].kind === 'solo');
  dock.hidden = ph !== 'board';
  if (ph !== 'board') { sayEl.className = ''; }

  if (ph === 'home') { home(); }
  else if (ph === 'lobby') { bonus = []; lobby(); }
  else if (ph === 'board') { region(screen, 'board', () => null); board(); }
  else if (ph === 'mgIntro') mgIntro();
  else if (ph === 'mgPlay') mgPlay();
  else if (ph === 'mgResult') mgResult();
  else if (ph === 'final') final();
  playMusic(S && ph !== 'final' ? w.id : null, ph === 'mgPlay');
  if (S) awake();
  inset();
}

// ---------- Startseite ----------
function home() {
  const v = showBoard(homeWorld, 'start'); v.mode = 'attract'; v.zoom = 0.8;
  const seat = store.get('platz');
  region(screen, ['home', wantCode, joinError, profile.name && 1, profile.color, !!profile.photo, profile.photo?.length, seat?.code], () => {
    const name = h('input.name', { value: profile.name, placeholder: 'Dein Name', maxlength: '14', autocomplete: 'nickname', 'aria-label': 'Dein Name', enterkeyhint: 'done', oninput: (e) => { profile.name = e.target.value; saveProfile(); } });
    const need = () => { if (profile.name.trim()) return true; name.focus(); name.classList.remove('shake'); void name.offsetWidth; name.classList.add('shake'); toast('Wie heißt du? Trag erst deinen Namen ein.'); return false; };
    const enter = (msg) => { if (busy || !need()) return; busy = true; net.send({ ...msg, name: profile.name, color: profile.color }, true); };
    const code = h('input.code', { value: wantCode, placeholder: 'Code', maxlength: '4', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Raumcode', enterkeyhint: 'go',
      oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); joinBtn.disabled = e.target.value.length !== 4; }, onkeydown: (e) => { if (e.key === 'Enter' && !joinBtn.disabled) joinBtn.click(); } });
    const joinBtn = h('button.btn', { disabled: wantCode.length !== 4, onclick: () => { const c = code.value; if (need()) { wantCode = c; joinError = ''; enter({ t: 'join', code: c }); } } }, 'Mitspielen');
    return [logo(), h('section.panel.stack', null,
      h('div.who', null, selfFace(), h('div.grow', null, name, h('button.link', { onclick: () => editProfile(null) }, profile.photo ? 'Foto und Farbe ändern' : 'Foto machen oder auswählen'))),
      joinError && joinError !== 'running' && h('p.warn', { role: 'alert' }, joinError),
      joinError === 'running' ? h('div.stack', null, h('p.warn', null, `In Raum ${wantCode} läuft schon eine Partie. Schau zu und steig danach ein.`), h('button.btn.big', { onclick: () => net.send({ t: 'watch', code: wantCode }) }, 'Zuschauen'), h('button.link', { onclick: () => { joinError = ''; wantCode = ''; history.replaceState(null, '', '/'); render(); } }, 'Anderer Raum'))
        : urlCode && wantCode === urlCode ? [h('div.row.joinrow', null, code, joinBtn), h('button.link', { onclick: () => enter({ t: 'create' }) }, 'Lieber einen eigenen Raum öffnen')]
          : [h('button.btn.big', { onclick: () => enter({ t: 'create' }) }, 'Neuen Raum öffnen'), h('div.row.joinrow', null, code, joinBtn)], legal())];
  });
}
const legal = () => h('p.legal', null, h('a', { href: '/impressum', target: '_blank', rel: 'noopener' }, 'Impressum'), h('a', { href: '/datenschutz', target: '_blank', rel: 'noopener' }, 'Datenschutz'));
function logo() {
  const cols = ['#ef3340', '#ffc21a', '#1fc78a', '#2b9cf3', '#ff7a1a', '#f0439b', '#9333ea', '#ffc21a', '#ef3340'], tilt = [-7, 4, -3, 6, -5, 3, -6, 4, 8]; let i = 0;
  const word = (s) => h('span.word', null, [...s].map((c) => { const k = i++; return h('b', { style: { '--c': cols[k], '--r': `${tilt[k]}deg`, '--d': `${k * 60}ms` } }, c, k === 0 && h('i', { html: icon.krone })); }));
  return h('h1.logo', { 'aria-label': 'Karl Party' }, word('Karl'), word('Party'));
}
function selfFace() {
  const el = h('button.selfie', { 'aria-label': 'Foto ändern', onclick: () => editProfile(null), style: { '--c': colorHex(profile.color) } });
  if (profile.photo) el.append(h('img', { src: profile.photo, alt: '' })); else { const c = h('canvas', { width: 160, height: 160 }); drawFace(c.getContext('2d'), 160, 'ich', colorHex(profile.color)); el.append(c); }
  el.append(h('i', { html: icon.kamera })); return el;
}

// ---------- Profil bearbeiten (eigenes, oder als Spielleitung das von anderen) ----------
let closeProfile = null;
function editProfile(pid) {
  const other = pid && pid !== me, p = () => (S ? P(pid || me) : null);
  const box = h('div.stack');
  const apply = async (blob) => {
    try {
      if (!other) { profile.photo = blob ? await toDataUrl(blob) : null; saveProfile(); }
      if (S) await upload(S.code, pid || me, token, blob);
    } catch (e) { toast(e.message || 'Das Bild ließ sich nicht hochladen.'); }
    draw(); if (!S) render();
  };
  const draw = () => {
    const q = p(), color = q?.color ?? profile.color, hasPhoto = q ? q.av > 0 : !!profile.photo;
    const taken = new Set(S ? S.players.filter((x) => x !== q).map((x) => x.color) : []);
    const big = q ? face(q, '.huge') : (() => { const b = selfFace(); b.classList.add('huge'); b.querySelector('i').remove(); b.replaceWith(); return h('span.huge', { style: { '--c': colorHex(color) } }, ...b.childNodes); })();
    const name = h('input.name', { value: q?.name ?? profile.name, maxlength: '14', 'aria-label': 'Name', onchange: (e) => { const v = e.target.value.trim(); if (!v) return; if (!other) { profile.name = v; saveProfile(); } if (S) net.send({ t: 'profile', pid: pid || me, name: v }); else render(); } });
    box.replaceChildren(big, photoButtons(async (f) => { const b = await crop(f); if (b) apply(b); }), name,
      (!S || S.phase === 'lobby') && h('div.colors', { role: 'group', 'aria-label': 'Farbe' }, COLORS.map((c) => h('button', { 'aria-label': c.name, 'aria-pressed': String(c.id === color), disabled: taken.has(c.id), style: { '--c': c.hex }, onclick: () => { if (!other) { profile.color = c.id; saveProfile(); } if (S) net.send({ t: 'profile', pid: pid || me, color: c.id }); else { render(); draw(); } } }))),
      h('div.row', null, hasPhoto && h('button.link', { onclick: () => apply(null) }, 'Foto entfernen'), other && S.phase === 'lobby' && h('button.link.danger', { onclick: () => { net.send({ t: 'kick', pid }); close(); } }, `${q.name} rausnehmen`)),
      h('button.btn.big', { onclick: () => { name.blur(); close(); } }, 'Fertig'));
  };
  draw();
  const close = sheet(other ? `Bild von ${p().name}` : 'Das bist du', box, () => { closeProfile = null; refreshProfile = null; });
  closeProfile = close;
  let key = JSON.stringify(p());
  refreshProfile = () => { const q = p(); if (S && !q) return close(); const k = JSON.stringify([q?.color, q?.av, q?.name, S?.phase]); if (k !== key && !box.contains(document.activeElement?.closest?.('input'))) { key = k; draw(); } };
}
let refreshProfile = null;

// ---------- Lobby ----------
function lobby() {
  const v = showBoard(S.world, S.code); v.mode = 'attract'; v.zoom = 1; v.sync(S.players);
  refreshProfile?.();
  const host = isHost(), w = worldById(S.world), link = `${location.origin}/${S.code}`;
  region(screen, ['lobby', S.code, S.world, S.rounds, S.hostId, me, S.players.map((p) => [p.id, p.name, p.color, p.av, p.online])], () => {
    const old = $('.panel', screen)?.scrollTop ?? 0;
    const move = (d) => { const i = WORLDS.findIndex((x) => x.id === S.world); net.send({ t: 'config', world: WORLDS[(i + d + WORLDS.length) % WORLDS.length].id }); sfx('tap'); };
    const ready = S.players.length >= RULES.minPlayers;
    const panel = h('section.panel.stack', null,
      h('div.invite', null, h('div', null, h('span.small', null, 'Raumcode'), h('strong.bigcode', null, S.code)), h('div.row', null,
        h('button.btn.alt', { onclick: () => invite(link) }, 'QR-Code'), h('button.btn.alt', { onclick: () => share(link) }, h('i', { html: icon.teilen }), 'Link teilen'))),
      h('div.slots', null, S.players.map((p) => { const can = p.id === me || host; return h('button.slot', { disabled: !can, 'aria-label': can ? `${p.name} bearbeiten` : p.name, onclick: () => editProfile(p.id) }, face(p), can && h('i.cam', { html: icon.kamera }), h('span', { class: p.online ? '' : 'off' }, p.name), p.id === S.hostId && h('i.host', { html: icon.krone, title: 'Spielleitung' })); }),
        host && S.players.length < RULES.maxPlayers && h('button.slot.add', { onclick: () => { net.send({ t: 'bot' }); sfx('tap'); } }, h('b', null, '+'), h('span', null, 'Computer'))),
      host ? h('div.seg', { role: 'group', 'aria-label': 'Spieldauer' }, RULES.roundOptions.map((n) => h('button', { 'aria-pressed': String(n === S.rounds), onclick: () => net.send({ t: 'config', rounds: n }) }, h('b', null, `${n} Runden`), h('span', null, { 4: 'kurz', 8: 'normal', 12: 'lang' }[n])))) : h('p.center', null, `${S.rounds} Runden. ${me ? `${P(S.hostId)?.name ?? 'Jemand'} startet das Spiel.` : 'Du schaust zu.'}`),
      host && h('button.btn.big', { disabled: !ready, onclick: () => net.send({ t: 'start' }) }, ready ? 'Los geht’s' : 'Noch jemand muss mitspielen'),
      !me && S.players.length < RULES.maxPlayers && !tv && h('button.btn.big', { onclick: () => { if (!profile.name.trim()) return goHome('Trag erst deinen Namen ein.'); location.href = `/${S.code}`; } }, 'Mitspielen'),
      h('div.row.foot', null, h('button.link', { onclick: help }, 'So wird gespielt'), me && h('button.link', { onclick: leave }, 'Raum verlassen')));
    requestAnimationFrame(() => { panel.scrollTop = old; });
    return [h('div.worldpick', null, host && h('button.arrow', { 'aria-label': 'Vorige Welt', onclick: () => move(-1) }, '‹'), h('div', null, h('h2', null, w.name), h('p', null, w.tagline)), host && h('button.arrow', { 'aria-label': 'Nächste Welt', onclick: () => move(1) }, '›')), panel];
  });
}
function qr(link) {
  const q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR-Code zum Beitreten"><path fill="#fff" d="M-2-2h${n + 4}v${n + 4}H-2z"/><path fill="#1e1147" d="${d}"/></svg>`;
}
function invite(link) { sheet('Scannen und mitspielen', h('div.stack', null, h('div.qr', { html: qr(link) }), h('p.center', null, link.replace(/^https?:\/\//, '')), h('p.center.small', null, 'Auf dem Fernseher zuschauen? Häng ?tv an die Adresse.'))); }
async function share(link) {
  if (navigator.share) { try { await navigator.share({ title: 'Karl Party', text: `Spiel mit! Raum ${S.code}`, url: link }); } catch { /* abgebrochen */ } return; }
  try { await navigator.clipboard.writeText(link); toast('Link kopiert.'); } catch { invite(link); }
}
function leave() { net.send({ t: 'leave' }); goHome(); }
function help() {
  const f = (c, t, x) => h('li', null, h('i.dot', { style: { '--c': c } }), h('span', null, h('b', null, t), ` ${x}`));
  sheet('So wird gespielt', h('div.stack.help', null, h('p', null, `Reihum würfelt ihr und lauft über das Brett. Wer an Karl vorbeikommt, kann für ${RULES.crownPrice} Taler eine Krone kaufen. Danach zieht Karl um.`),
    h('p', null, 'Nach jeder Runde spielt ihr ein Minispiel. Dort gibt es die meisten Taler. Am Ende gewinnt, wer die meisten Kronen hat.'),
    h('ul', null, f('#2b6bf3', 'Plus:', '3 Taler dazu.'), f('#ef3340', 'Minus:', '3 Taler weg.'), f('#ffc21a', 'Ausrufezeichen:', 'Hier passiert etwas, das es nur in dieser Welt gibt.'), f('#1fa84a', 'Geschenk:', 'ein Item für deinen nächsten Zug.'), f('#9333ea', 'Krone:', 'Karl entscheidet. Das kann gut ausgehen.')),
    h('p', null, 'In den letzten zwei Runden zählen Plus und Minus doppelt. Zum Schluss vergibt Karl drei Ehrenkronen.')));
}

// ---------- Brett ----------
function board() {
  const v = showBoard(S.world, S.code); if (v.mode === 'attract') { v.mode = 'play'; v.focus = null; v.active = S.turn; v.cut = undefined; }
  if (S.turn && v.active !== S.turn && !v.focus) v.active = S.turn;
  v.sync(S.players, { crown: S.crown, flood: S.flood, passage: S.passage });
  drawHud(); drawDock();
}
function drawHud() {
  const arena = S.phase === 'mgPlay';
  region(hud, [S.players.map((p) => [p.id, p.name, p.color, p.coins, p.crowns, p.online, p.av, p.place, p.items.length]), S.turn, S.round, S.phase, S.mg?.key, S.order, soundOn(), v3()?.over], () => {
    const list = S.order.length ? S.order.map(P).filter(Boolean) : S.players;
    return [h('div.bar', null, h('span.round', null, arena ? MINIGAMES[S.mg.id].name : S.round ? `Runde ${S.round} von ${S.rounds}` : worldById(S.world).name),
      arena ? h('span.time') : h('button.ico', { 'aria-label': 'Karte zeigen', 'aria-pressed': String(!!v3()?.over), onclick: () => { v3().overview(!v3().over); hud._key = ''; drawHud(); } , html: icon.karte }),
      h('button.ico', { 'aria-label': 'Menü', onclick: menu, html: icon.menue })),
    h(`div.chips${list.length > 4 ? '.many' : ''}`, null, list.map((p) => h(`button.chip${p.id === S.turn && !arena ? '.now' : ''}${p.online ? '' : '.off'}${p.id === me ? '.me' : ''}`, { style: { '--c': colorHex(p.color) }, 'aria-label': `${p.name}, Platz ${p.place}`, 'data-chip': p.id, onclick: () => !arena && whoIs(p.id) }, face(p),
      arena ? h('span.score', { 'data-score': p.id }, '0') : h('span.nums', null, amount('krone', p.crowns), amount('taler', p.coins)))))];
  });
}
const v3 = () => (stage.view === boardView ? boardView : null);
function whoIs(pid) {
  const p = P(pid), mine = pid === me;
  sheet(p.name, h('div.stack', null, face(p, '.huge'), h('div.row.center', null, amount('krone', p.crowns), amount('taler', p.coins), h('span', null, `Platz ${p.place}`)),
    p.items.length ? h('div.itemlist', null, p.items.map((i) => h('div', null, h('i', { html: itemIcon[i] }), h('span', null, h('b', null, ITEMS[i].name), ITEMS[i].text)))) : h('p.center', null, 'Keine Items in der Tasche.'),
    (mine || isHost()) && h('button.btn.alt', { onclick: (e) => { e.target.closest('.shade').querySelector('.x').click(); editProfile(pid); } }, mine ? 'Mein Foto ändern' : 'Foto ändern')));
}
function menu() {
  const b = (t, f, c = '') => h(`button.btn.alt.big${c}`, { onclick: () => { close(); f(); } }, t);
  const close = sheet('Pause? Gibt’s nicht.', h('div.stack', null, b(soundOn() ? 'Ton ausschalten' : 'Ton einschalten', () => { setSound(!soundOn()); if (soundOn()) sfx('coin'); }),
    me && b('Mein Foto ändern', () => editProfile(me)), b('Leute einladen und zuschauen lassen', () => invite(`${location.origin}/${S.code}`)), b('So wird gespielt', help),
    isHost() && S.phase !== 'lobby' && b('Partie abbrechen, zurück zur Lobby', () => { const c2 = sheet('Partie wirklich abbrechen?', h('div.stack', null, h('p', null, 'Der Spielstand geht verloren. Alle landen wieder in der Lobby.'), h('button.btn.big', { onclick: () => { c2(); net.send({ t: 'tolobby' }); } }, 'Partie abbrechen'), h('button.btn.alt.big', { onclick: () => c2() }, 'Weiterspielen'))); }, '.danger'),
    b(me ? 'Raum verlassen' : 'Nicht mehr zuschauen', leave, '.danger'), legal()));
}


function drawDock() {
  const q = S.prompt, mine = q && q.pid === me, who = P(q?.pid ?? S.turn);

  region(dock, [q?.id, mine, S.turn, !!me, who?.name], () => {
    const ans = (v) => () => { net.send({ t: 'ans', id: q.id, v }); sfx('tap'); dock.classList.add('sent'); };
    dock.classList.remove('sent');
    const timer = q && h('div.timer', null, h('i', { style: { animationDuration: `${q.left}ms` } }));
    const react = me && h('div.reacts', null, REACTIONS.map((r) => h('button', { 'aria-label': `Reaktion ${r}`, onclick: () => { net.send({ t: 'react', r }); } }, r)));
    if (!mine) {
      const doing = !who ? '' : q ? { roll: 'ist am Zug', path: 'sucht einen Weg aus', crown: 'steht vor der Krone', number: 'wünscht sich eine Zahl', target: 'sucht ein Opfer' }[q.kind] : 'ist unterwegs';
      return [h('div.turnline', null, who ? [face(who), h('span', null, h('b', null, who.id === me ? 'Du' : who.name), ` ${who.id === me ? (q ? '' : 'bist unterwegs') : doing}`)] : h('span', null, 'Gleich geht es weiter')), react];
    }
    if (q.kind === 'roll') return [timer, h('div.rollrow', null, h('div.items', null, q.data.items.length ? q.data.items.map((it, i) => h('button.item', { onclick: ans(i), 'aria-label': `${ITEMS[it].name} einsetzen. ${ITEMS[it].text}` }, h('i', { html: itemIcon[it] }), h('span', null, ITEMS[it].name))) : h('p', null, 'Du bist dran!')),
      h('button.rollbtn', { onclick: ans('roll') }, h('i', { html: icon.wuerfel }), q.data.dice > 1 ? '2× würfeln' : 'Würfeln'))];
    if (q.kind === 'path') return [timer, h('p.ask', null, `Wohin? Noch ${q.data.left} ${q.data.left === 1 ? 'Schritt' : 'Schritte'}`), h('div.row', null, q.data.all.map((o) => h('button.btn.path', { disabled: !!o.blocked, onclick: ans(o.to) }, h('b', null, o.label), h('span', null, o.blocked ?? `Krone in ${o.crown}${o.toll ? `, kostet ${o.toll} Taler` : ''}`))))];
    if (q.kind === 'crown') return [timer, h('p.ask', null, `Eine Krone für ${q.data.price} Taler?`), h('div.row', null, h('button.btn.big', { onclick: ans(true) }, h('i', { html: icon.krone }), 'Krone kaufen'), h('button.btn.alt', { onclick: ans(false) }, 'Nein'))];
    if (q.kind === 'number') return [timer, h('p.ask', null, 'Wie weit willst du laufen?'), h('div.nums10', null, Array.from({ length: RULES.dice }, (_, i) => h('button.btn', { onclick: ans(i + 1) }, String(i + 1))))];
    return [timer, h('p.ask', null, q.data.item === 'klau' ? 'Wem willst du Taler klauen?' : 'Mit wem willst du tauschen?'), h('div.targets', null, q.data.pids.map((id) => { const p = P(id); return h('button', { onclick: ans(id) }, face(p), h('span', null, p.name), q.data.item === 'klau' && amount('taler', p.coins)); }))];
  });
}

// ---------- Ereignisse ----------
const later = (ms, f) => setTimeout(f, ms);
function onEvent(m) {
  if (!S) return;
  const v = v3(), p = P(m.pid);
  switch (m.e) {
    case 'say': return say(m.text);
    case 'round': banner(`Runde ${m.n}`, m.n === m.of ? 'Die letzte!' : `von ${m.of}`); v?.look(null); return sfx('number');
    case 'turn':
      v?.follow(m.pid); if (v?.over) { v.overview(false); }
      if (m.pid === me) { banner('Du bist dran!', null, p); sfx('turn'); navigator.vibrate?.([60, 40, 60]); } else sfx('tap');
      return;
    case 'look': if (m.node !== undefined) v?.look(m.node); else v?.follow(m.pid ?? S.turn); return;
    case 'dice': v?.follow(m.pid); return dice(m);
    case 'step': v?.follow(m.pid); v?.step(m.pid, m.to); steps(m); return sfx('hop');
    case 'land': stepEl?.remove(); stepEl = null; return;
    case 'coins': if (!m.d) return; flyText(m.pid, `${m.d > 0 ? '+' : '−'}${Math.abs(m.d)}`, m.d > 0 ? 'plus' : 'minus'); bumpChip(m.pid); return sfx(m.d > 0 ? 'coin' : 'lose');
    case 'item': if (!m.quiet) flyIcon(m.pid, itemIcon[m.item]); return sfx('item');
    case 'use': flyIcon(m.pid, itemIcon[m.item]); return sfx('whoosh');
    case 'sad': return sfx('bad');
    case 'tele': v?.tele(m.pid, m.to, m.style); if (['tunnel', 'warp', 'catapult', 'coaster'].includes(m.style)) v?.follow(m.pid); return sfx(m.style === 'wave' || m.style === 'slide' ? 'wave' : m.style === 'catapult' ? 'boom' : 'whoosh');
    case 'rad': return luckyWheel(m, p);
    case 'tide': v?.overview(true); later(2400, () => v?.overview(false)); return sfx('wave');
    case 'gang': { const n = v?.board.nodes.find((q) => q.branch === m.open); if (n) v.look(n.id); return sfx('knarr'); }
    case 'spuk': v?.follow(m.from); v?.spook(m.from, m.to); return sfx('spuk');
    case 'quake': v?.overview(true); later(2600, () => v?.overview(false)); return sfx('wave');
    case 'crown': { const w = v?.pawns.get(m.pid); if (w) { const q = w.root.position; for (let i = 0; i < 4; i++) later(i * 260, () => v.burst.fire(q.x, q.y + 2, q.z, { n: 40 })); } sfx('crown'); return showCard(h('div.bigcard', null, h('i.spin', { html: icon.krone }), face(p, '.huge'), h('h2', null, m.pid === me ? 'Deine Krone!' : `${p.name} hat eine Krone!`)), 2700); }
    case 'karl': return karlWheel(m, p);
    case 'award': bonus.push(m); sfx(m.pids.length ? 'crown' : 'bad'); return showCard(h('div.bigcard', null, h('i', { html: icon.krone }), h('h2', null, m.name), h('p', null, m.text), h('div.row.center', null, m.pids.length ? m.pids.map((id) => P(id) && h('div.winner', null, face(P(id), '.large'), P(id).name)) : 'Niemand. Karl behält die Krone.')), 3900);
    case 'react': if (p) flyText(m.pid, m.r, 'emoji'); return;
    case 'mgend': game?.over?.(); banner('Schluss!'); return sfx('end');
  }
}
let sayT;
function say(text) {
  sayEl.replaceChildren(h('i', { html: karlSvg }), h('p', null, text)); sayEl.className = 'on';
  clearTimeout(sayT); sayT = setTimeout(() => { sayEl.className = ''; }, 1600 + text.length * 48);
}
function banner(text, sub, p) {
  const el = h('div.banner', null, p && face(p, '.large'), h('b', null, text), sub && h('span', null, sub));
  pop.append(el); later(1500, () => el.remove());
}
function showCard(node, ms) { const el = h('div.shade.soft', null, node); pop.append(el); later(ms, () => el.remove()); return el; }

const floats = new Set();
function anchor(pid) {
  const pos = stage.view?.pawnPos?.(pid); if (pos) { const q = stage.project(pos); if (q.ok && q.x > -40 && q.x < innerWidth + 40 && q.y > 0 && q.y < innerHeight) return q; }
  const c = hud.querySelector(`[data-chip="${pid}"]`) || screen.querySelector(`[data-pid="${pid}"]`); if (!c) return null;
  const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom + 34 };
}
function fly(pid, el, ms) {
  floatEl.append(el); const f = { pid, el }; floats.add(f); place(f);
  later(ms, () => { floats.delete(f); el.remove(); }); return f;
}
function place(f) { const a = anchor(f.pid); if (a) { f.el.style.left = `${a.x}px`; f.el.style.top = `${a.y}px`; f.el.style.visibility = ''; } else f.el.style.visibility = 'hidden'; }
(function track() { requestAnimationFrame(track); for (const f of floats) place(f); })();
const flyText = (pid, t, cls) => fly(pid, h(`div.fly.${cls}`, null, h('b', null, t)), 1500);
const flyIcon = (pid, svg) => fly(pid, h('div.fly.icon', null, h('b', { html: svg })), 1700);
function bumpChip(pid) { const c = hud.querySelector(`[data-chip="${pid}"]`); if (c) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }

function dice(m) {
  const n = m.values.length, els = m.values.map(() => h('b', null, '?')), el = h('div.dice', null, els), f = fly(m.pid, el, n > 1 ? 2300 : 1700);
  sfx('roll');
  m.values.forEach((v, i) => {
    const t = setInterval(() => { els[i].textContent = 1 + Math.floor(Math.random() * RULES.dice); }, 60);
    later(850 + i * 350, () => { clearInterval(t); els[i].textContent = v; els[i].classList.add('set'); sfx('number'); });
  });
  if (n > 1) later(1650, () => { el.replaceChildren(h('b.set', null, String(m.total))); sfx('coin'); });
  return f;
}
let stepEl = null;
function steps(m) {
  if (!stepEl || !stepEl.isConnected) { stepEl = h('div.steps'); const f = { pid: m.pid, el: stepEl }; floats.add(f); floatEl.append(stepEl); const el = stepEl, chk = setInterval(() => { if (!el.isConnected) { floats.delete(f); clearInterval(chk); } }, 500); }
  stepEl.textContent = m.left || ''; if (!m.left) later(350, () => { stepEl?.remove(); stepEl = null; });
}
function karlWheel(m, p) {
  const rows = m.options.map((o) => h('li', null, o));
  const card = showCard(h('div.bigcard.karlcard', null, h('i.karl', { html: karlSvg }), h('h2', null, p.id === me ? 'Karl hat etwas für dich' : `Karl hat etwas für ${p.name}`), h('ul', null, rows)), 5900);
  const total = 18 + m.index; let i = 0;
  const go = () => { if (!card.isConnected) return; rows.forEach((r, k) => { r.className = k === i % 6 ? 'on' : ''; }); sfx('tick'); if (i === total) { rows[m.index].className = 'on won'; return sfx('item'); } i++; later(60 + (i / total) ** 3 * 330, go); };
  later(300, go);
}

/** Glücksrad: dreht sich so, dass das gezogene Feld unter dem Zeiger landet. */
function luckyWheel(m, p) {
  const n = m.values.length, step = 360 / n, cols = ['#ef3340', '#ffc21a', '#2b6bf3', '#1fa84a'], at = (a, r) => `${(100 + Math.sin((a * Math.PI) / 180) * r).toFixed(1)} ${(100 - Math.cos((a * Math.PI) / 180) * r).toFixed(1)}`;
  const seg = m.values.map((v, i) => `<path d="M100 100 L${at((i - 0.5) * step, 92)} A92 92 0 0 1 ${at((i + 0.5) * step, 92)}Z" fill="${cols[i % 4]}"/><text transform="rotate(${i * step} 100 100)" x="100" y="38" text-anchor="middle" fill="${i % 4 === 1 ? '#1e1147' : '#fff'}" font-size="25" font-weight="800">${v > 0 ? '+' : '−'}${Math.abs(v)}</text>`).join('');
  const wheel = h('div.turn', { html: `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="#1e1147"/>${seg}<circle cx="100" cy="100" r="15" fill="#fff"/></svg>` }), out = h('p', { 'aria-live': 'polite' }, ' ');
  const card = showCard(h('div.bigcard.radcard', null, h('h2', null, p.id === me ? 'Du drehst das Glücksrad' : `${p.name} dreht das Glücksrad`), h('div.rad', null, wheel, h('i')), out), 5200);
  later(60, () => { wheel.style.transform = `rotate(${1440 - m.index * step}deg)`; });
  for (let i = 0, t = 0; i < 26; i++) { t += 45 + (i / 26) ** 3 * 330; if (t < 3200) later(t, () => card.isConnected && sfx('tick')); }
  later(3400, () => { const v = m.values[m.index]; out.textContent = `${Math.abs(v)} Taler ${v > 0 ? 'gewonnen!' : 'verloren!'}`; sfx(v > 0 ? 'win' : 'bad'); });
}

// ---------- Minispiele ----------
function mgIntro() {
  const g = MINIGAMES[S.mg.id], w = worldById(S.world);
  sayEl.className = ''; floatEl.replaceChildren(); floats.clear();
  region(screen, ['intro', S.mg.key], () => [h('section.mg', null, h('p.where', null, g.world ? `Minispiel nur hier: ${w.name}` : 'Minispiel'), h('h2.mgname', null, g.name), h('div.art', { html: gameArt[S.mg.id] }), h('p.how', null, g.how), h('p.ctrl', null, g.control), h('div.readyrow', { id: 'readyrow' }),
    me && h('button.btn.big', { id: 'readybtn', onclick: () => { net.send({ t: 'ready' }); sfx('good'); } }, 'Bereit'))]);
  $('#readyrow').replaceChildren(...S.players.map((p) => h(`span${S.mg.ready.includes(p.id) ? '.ok' : ''}`, null, face(p))));
  const b = $('#readybtn'); if (b && S.mg.ready.includes(me)) { b.disabled = true; b.textContent = 'Warte auf die anderen'; }
}

function mgPlay() {
  if (game?.key === S.mg.key) { if (game.kind === 'arena') drawHud(); return; }
  endGame();
  const id = S.mg.id, g = MINIGAMES[id], startAt = Date.now() + (S.mg.startIn ?? 0), endAt = startAt + g.dur * 1000;
  game = { key: S.mg.key, id, kind: g.kind, timers: [] };
  const cur = game, at = (t, f) => { const d = t - Date.now(); if (d > -300) cur.timers.push(setTimeout(f, Math.max(0, d))); };
  if (g.kind === 'arena') startArena(cur, id); else startSolo(cur, id, g, startAt, endAt);
  if (startAt - Date.now() > 300) {
    const c = h('div.count'); pop.append(c); cur.count = c;
    [3, 2, 1].forEach((n) => at(startAt - n * 1000, () => { c.replaceChildren(h('b', null, String(n))); sfx('count'); }));
    at(startAt, () => { c.replaceChildren(h('b.go', null, 'Los!')); sfx('go'); at(Date.now() + 600, () => c.remove()); });
  }
  let last = null;
  cur.tick = setInterval(() => {
    const s = Math.max(0, Math.ceil((endAt - Math.max(startAt, Date.now())) / 1000)), el = $('.time', g.kind === 'arena' ? hud : screen);
    if (el && s !== last) { el.textContent = s; el.classList.toggle('low', s <= 5); if (s <= 5 && s > 0 && Date.now() > startAt) sfx('tick'); last = s; }
  }, 100);
}
function endGame() {
  if (!game) return;
  clearInterval(game.tick); game.timers.forEach(clearTimeout); game.count?.remove(); game.solo?.destroy(); game.off?.();
  if (game.view && stage.view === game.view) stage.show(null);
  game = null; stage.paused = false;
}

function startArena(cur, id) {
  const inPlay = !!me && S.players.some((p) => p.id === me && !p.bot);
  const view = new Arena3D(id, S.players, S.code, me, S.world, (e, w) => {
    const snd = { coin: 'coin', boom: 'boom', bump: 'bump', dash: 'whoosh', pass: 'tick', hit: 'bad', wave: 'wave', ram: e.p === me ? 'coin' : 'bump', flash: 'klick', caught: e.p === me ? 'coin' : 'bad' }[e.e];
    if (snd && (!['coin', 'bump', 'dash', 'ram', 'caught'].includes(e.e) || e.p === me || e.q === me)) sfx(snd);
    if (e.e === 'coin' && e.p === me) flyText(me, `+${e.v}`, 'plus');
    if (e.e === 'hit' && e.p === me) { flyText(me, '−3', 'minus'); navigator.vibrate?.(120); }
    if (e.e === 'ram' && e.p === me) flyText(me, `+${e.v}`, 'plus');
    if (e.e === 'caught' && e.p === me) flyText(e.q, '+1', 'plus');
    if (e.e === 'caught' && e.q === me) { flyText(me, 'Erwischt!', 'minus'); navigator.vibrate?.(140); }
    if (e.e === 'ram' && e.q === me) navigator.vibrate?.(90);
    if (e.e === 'pass' && e.p === me) navigator.vibrate?.(80);
    if (e.e === 'out') { if (e.p === me) { navigator.vibrate?.(200); banner('Du bist raus!'); sfx('lose'); } else if (w) say(`${P(e.p)?.name} ist raus.`); }
  });
  cur.view = view; stage.show(view); drawHud();
  const onData = view.onData.bind(view);
  view.onData = (m) => {
    onData(m);
    for (const w of view.pawns) {
      const el = hud.querySelector(`[data-score="${w.id}"]`); if (!el) continue;
      const t = ['talerregen', 'autoscooter', 'lichtaus'].includes(id) ? String(w.score) : id === 'rasenmaehen' ? `${w.score} %` : w.alive ? P(w.id)?.name ?? '' : 'raus';
      if (el.textContent !== t) { el.textContent = t; el.closest('.chip').classList.toggle('off', !w.alive); }
    }
    const mine = view.pawns.find((w) => w.id === me), d = $('#dash');
    if (d && mine) { d.classList.toggle('wait', mine.cool > 0); d.disabled = !mine.alive; }
  };
  const dash = /Knopf/.test(MINIGAMES[id].control);
  region(screen, ['arena', cur.key], () => [inPlay && h('div.stickzone', { id: 'zone' }, h('div.stick', { id: 'stick' }, h('i'))), inPlay && dash && h('button.dash', { id: 'dash' }, { rasenmaehen: 'Vollgas', autoscooter: 'Vollgas', kartoffel: 'Sprint', kanonen: 'Sprint', lichtaus: 'Licht!' }[id] ?? 'Rempeln'), !inPlay && h('p.watching', null, 'Du schaust zu')]);
  net.send({ t: 'full' });
  if (inPlay) cur.off = controls(cur);
}

/** Virtueller Steuerknüppel: erscheint dort, wo der Daumen aufsetzt. Tastatur geht auch. */
function controls(cur) {
  const zone = $('#zone'), st = $('#stick'), knob = st.firstChild, btn = $('#dash'), keys = new Set();
  let id = null, bx = 0, by = 0, x = 0, y = 0, act = false, sent = '', lastT = 0;
  const push = (force) => {
    const now = performance.now(), k = `${x.toFixed(2)}|${y.toFixed(2)}`;
    if (!act && (k === sent || (!force && now - lastT < 45))) return;
    net.send({ t: 'in', x: +x.toFixed(2), z: +y.toFixed(2), ...(act ? { a: 1 } : {}) }); sent = k; lastT = now; act = false;
  };
  zone.onpointerdown = (e) => { if (id !== null) return; id = e.pointerId; zone.setPointerCapture(id); bx = e.clientX; by = e.clientY; st.style.left = `${bx}px`; st.style.top = `${by}px`; st.classList.add('on'); knob.style.transform = ''; };
  zone.onpointermove = (e) => {
    if (e.pointerId !== id) return;
    const R = 46; let dx = e.clientX - bx, dy = e.clientY - by; const l = Math.hypot(dx, dy);
    if (l > R) { bx += dx * (1 - R / l) * 0.35; by += dy * (1 - R / l) * 0.35; dx *= R / l; dy *= R / l; st.style.left = `${bx}px`; st.style.top = `${by}px`; }
    x = l < 6 ? 0 : dx / R; y = l < 6 ? 0 : dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`; push();
  };
  zone.onpointerup = zone.onpointercancel = (e) => { if (e.pointerId !== id) return; id = null; x = y = 0; st.classList.remove('on'); push(true); };
  const fire = () => { act = true; push(true); };
  btn?.addEventListener('pointerdown', fire);
  const map = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
  const key = (e) => {
    if (e.key === ' ' && e.type === 'keydown' && !e.repeat) { e.preventDefault(); return fire(); }
    if (!map[e.key]) return; if (e.type === 'keydown') keys.add(e.key); else keys.delete(e.key);
    x = y = 0; for (const k of keys) { x += map[k][0]; y += map[k][1]; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } push(true);
  };
  addEventListener('keydown', key); addEventListener('keyup', key);
  // Regelmäßig nachschicken, damit keine Bewegung verloren geht.
  const t = setInterval(() => push(), 50);
  return () => { clearInterval(t); removeEventListener('keydown', key); removeEventListener('keyup', key); };
}

function startSolo(cur, id, g, startAt, endAt) {
  stage.paused = true;
  const play = me && P(me) && !P(me).bot && !S.mg.live?.[me]?.done;
  const area = h('div.soloarea'), strip = h('div.strip');
  region(screen, ['solo', cur.key], () => [h(`section.solo.g-${id}`, null, h('div.bar', null, h('span.round', null, g.name), h('span.time')), strip, area)]);
  const cells = S.players.map((p) => { const t = h('span', null, '–'); return { p, t, el: h('div', { style: { '--c': colorHex(p.color) } }, face(p), t) }; });
  strip.append(...cells.map((c) => c.el));
  const bars = () => {
    const live = S.mg?.live || {}, rows = S.players.map((p) => ({ p, l: live[p.id] || { p: 0, s: null } }));
    return rows.map(({ p, l }) => h('li', { style: { '--c': colorHex(p.color), '--p': `${Math.round((l.p || 0) * 100)}%` } }, face(p), h('div', null, h('b', null, p.name), h('i')), h('span', null, l.done && l.s !== null ? formatScore(id, l.s) : l.done ? 'fertig' : '…')));
  };
  let wait = null;
  const showWait = (score) => { area.replaceChildren(h('div.done', null, score !== null && h('div.stack.center', null, h('h2', null, 'Fertig!'), h('p.how', null, formatScore(id, score)), h('p', null, 'Die anderen spielen noch.')), wait = h('ul.bars', null, bars()))); };
  cur.live = (l) => {
    for (const c of cells) { const v = l[c.p.id]; if (!v) continue; c.t.textContent = v.done ? '✓' : v.s === null ? '–' : ['time', 'daneben'].includes(g.score.unit) ? `${Math.round(v.p * 100)} %` : String(v.s); }
    if (wait?.isConnected) wait.replaceChildren(...bars());
    cur.solo?.live?.(l);
  };
  if (!play) { showWait(null); return; }
  const send = (s, p, done) => net.send({ t: 'sc', key: cur.key, s, p, done });
  let ended = false;
  const finish = (s) => { if (ended) return; ended = true; send(s, 1, true); cur.timers.push(setTimeout(() => { if (game !== cur) return; cur.solo?.destroy(); cur.solo = null; area.className = 'soloarea'; showWait(s); }, 1300)); };
  const begin = () => {
    if (game !== cur) return;
    cur.solo = GAMES[id]({
      el: area, late: Math.max(0, Date.now() - startAt), had: S.mg.live?.[me]?.s || 0, part: S.mg.live?.[me]?.p || 0, rand: rng(S.mg.seed), players: S.players, me, karl: `data:image/svg+xml,${encodeURIComponent(karlSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="208"'))}`,
      img: (pid) => avatar(P(pid) || S.players[0], S.code).canvas, color: (pid) => colorHex(P(pid)?.color), sfx, note, score: (s, p) => { if (!ended) send(s, p, false); }, done: finish,
    });
    cur.timers.push(setTimeout(() => { if (ended) return; const s = cur.solo?.stop(); if (s !== undefined) finish(s); }, Math.max(0, endAt - Date.now())));
  };
  cur.over = () => { if (!ended) { const s = cur.solo?.stop(); if (s !== undefined) finish(s); } };
  const d = startAt - Date.now(); area.append(h('div.soon', { html: gameArt[id] }));
  cur.timers.push(setTimeout(() => { area.replaceChildren(); begin(); }, Math.max(0, d)));
}

function mgResult() {
  const g = MINIGAMES[S.mg.id];
  region(screen, ['result', S.mg.key], () => {
    const mine = S.mg.results.find((r) => r.pid === me);
    sfx(mine?.place === 1 ? 'win' : 'item');
    return [h('section.mg.results', null, h('h2.mgname', null, mine?.place === 1 && mine.score !== null ? 'Gewonnen!' : g.name), h('ol', null, S.mg.results.map((r, i) => { const p = P(r.pid); return h(`li${r.pid === me ? '.me' : ''}`, { style: { '--c': colorHex(p.color), '--i': i } }, h('b.pl', null, `${r.place}.`), face(p), h('div', null, h('b', null, p.name), h('span', null, r.text)), h('span.prize', null, `+${r.prize}`, h('i', { html: icon.taler }))); })))];
  });
}

function final() {
  if (stage.view?.kind !== S.code + S.final.length) { const v = new Podium3D(S.players, S.final, S.code, S.world); v.kind = S.code + S.final.length; stage.show(v); boardView = null; sfx('win'); pop.replaceChildren(); }
  region(screen, ['final', isHost()], () => {
    const top = S.final.filter((f) => f.place === 1).map((f) => P(f.pid)?.name);
    return [h('h2.champ', null, top.length > 1 ? `${top.join(' und ')} gewinnen!` : `${top[0]} gewinnt!`), h('section.panel.stack', null,
      h('ol.ranks', null, S.final.map((f) => { const p = P(f.pid); return p && h(`li${p.id === me ? '.me' : ''}`, null, h('b.pl', null, `${f.place}.`), face(p), h('span.grow', null, p.name, bonus.filter((b) => b.pids.includes(p.id)).map((b) => h('em', null, b.name))), amount('krone', f.crowns), amount('taler', f.coins)); })),
      isHost() ? h('button.btn.big', { onclick: () => net.send({ t: 'tolobby' }) }, 'Nochmal spielen') : h('p.center', null, me ? `${P(S.hostId)?.name ?? 'Jemand'} kann die nächste Partie starten.` : 'Gleich geht es zurück in die Lobby.'))];
  });
}

// ---------- Eingaben ----------
addEventListener('pointerdown', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
{
  const cv = $('#gl'); let p = null;
  cv.addEventListener('pointerdown', (e) => { p = e; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (p && p.pointerId === e.pointerId) { stage.view?.drag?.(e.clientX - p.clientX, e.clientY - p.clientY); p = e; } });
  cv.addEventListener('pointerup', () => { p = null; }); cv.addEventListener('pointercancel', () => { p = null; });
}

document.fonts?.load('40px Chango').catch(() => {});
render();
