// Einstieg: hält den Spielstand, wählt den Bildschirm, spielt Ereignisse ab.
import qrcode from '/vendor/qrcode.mjs';
import { WORLDS, worldById } from '/shared/worlds.js';
import { RULES, PLAY, LEVELS, TEAMS, COLORS, ITEMS, REACTIONS, MINIGAMES, colorHex, formatScore, modeName, rng } from '/shared/rules.js';
import { $, h, region, toast, sheet, store } from './ui.js';
import { avatar, onAvatar, drawFace, icon, itemIcon, karlSvg, gameArt } from './art.js';
import { Net } from './net.js';
import { sfx, note, unlock, playMusic } from './sound.js';
import { Stage, calm } from './stage.js';
import { Board3D } from './board3d.js';
import { Arena3D, Podium3D } from './arena3d.js';
import { GAMES } from './games.js';
import { montagsmaler } from './montagsmaler.js';
import { showCard, slot, minispielWalze, karte, luckyWheel, kroenung, duell, teamFarbe } from './show.js';
import { regler, einstellungen, hilfe, rekorde, auswahl, gespeichert } from './menus.js';
import { onErfolg, zaehle, hoechst, minispiel, partie } from './erfolge.js';
import { photoButtons, crop, toDataUrl, fromDataUrl, upload } from './photo.js';

const hud = $('#hud'), dock = $('#dock'), screen = $('#screen'), pop = $('#pop'), sayEl = $('#say'), floatEl = $('#float');
let S = null;            // letzter Spielstand vom Server
let me = null, token = null;
let game = null;         // laufendes Minispiel auf diesem Gerät
let bonus = [];          // Ehrenkronen fürs Finale
let joinError = '', busy = false, seats = null;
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
  else if (m.t === 'm' || m.t === 'mo') { if (game?.key === m.key) game.malen?.on(m); }
  else if (m.t === 'live') { if (S?.mg?.key === m.key) { S.mg.live = m.live; game?.live?.(m.live); } }
  else if (m.t === 'save') store.set('partie', { code: S?.code ?? wantCode, data: m.data, seat: m.seat });
  else if (m.t === 'peek') { busy = false; seats = m.seats?.length ? m.seats : null; if (!seats) joinError = 'In dieser gespeicherten Partie sind alle Plätze vergeben.'; if (!S) render(); }
  else if (m.t === 'welcome') {
    me = m.you; token = m.token; busy = false; joinError = ''; seats = null;
    const fresh = me && store.get('platz')?.token !== token;
    if (me) store.set('platz', { code: m.code, token });
    wantCode = m.code;
    history.replaceState(null, '', `/${m.code}${me ? '' : '?tv'}`);
    if (fresh && profile.photo) upload(m.code, me, token, fromDataUrl(profile.photo)).catch(() => toast('Dein Foto ließ sich nicht hochladen.'));
  } else if (m.t === 'err') {
    busy = false;
    if (S) return toast(m.text);
    if (m.code === 'seat') return net.send({ t: 'peek', code: wantCode });
    if (m.code === 'badsave') { store.del('partie'); toast(m.text); return render(); }
    if (m.code === 'noseat' || (m.code === 'noroom' && store.get('platz'))) { const old = store.get('platz'); store.del('platz'); if (old?.code === wantCode && m.code === 'noroom') { wantCode = ''; history.replaceState(null, '', '/'); } }
    else joinError = m.code === 'running' ? 'running' : m.text;
    if (m.code === 'noroom' && tv) { wantCode = ''; joinError = m.text; }
    render();
  } else if (m.t === 'kicked') goHome('Du wurdest aus dem Raum genommen.');
  else if (m.t === 'replaced') { net.stop(); pop.replaceChildren(h('div.shade', null, h('div.sheet.stack', null, h('h2', null, 'Du spielst jetzt woanders weiter'), h('p', null, 'Dieser Platz ist in einem anderen Fenster geöffnet.'), h('button.btn.big', { onclick: () => location.reload() }, 'Hier weiterspielen')))); }
}

function goHome(text) {
  S = null; me = null; token = null; wantCode = ''; seats = null; store.del('platz'); history.replaceState(null, '', '/');
  endGame(); closeProfile?.(); document.querySelectorAll('body > .shade').forEach((e) => e.remove());
  for (const el of [pop, sayEl, floatEl]) el.replaceChildren(); sayEl.className = ''; floats.clear();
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
    const wide = innerWidth > 820, panel = $('.panel', screen); document.body.style.setProperty('--hud', `${hud.offsetHeight}px`);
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
  hud.hidden = !['board', 'mgPlay'].includes(ph) || (ph === 'mgPlay' && MINIGAMES[S.mg.id].kind !== 'arena');
  if (ph !== 'board') refreshOverview?.(true); else refreshOverview?.();
  dock.hidden = ph !== 'board';
  if (ph !== 'board') { sayEl.className = ''; }

  if (ph === 'home') { home(); }
  else if (ph === 'lobby') { bonus = []; lobby(); }
  else if (ph === 'board') { region(screen, 'board', () => null); board(); }
  else if (ph === 'mgIntro') mgIntro();
  else if (ph === 'mgPlay') mgPlay();
  else if (ph === 'mgResult') mgResult();
  else if (ph === 'menu') wahl();
  else if (ph === 'final') final();
  playMusic(S ? (['final', 'mgResult'].includes(ph) ? 'sieger' : w.id) : null, ph === 'mgPlay');
  if (S) awake();
  inset();
}

// ---------- Startseite ----------
function home() {
  const v = showBoard(homeWorld, 'start'); v.mode = 'attract'; v.zoom = 0.8;
  const seat = store.get('platz');
  region(screen, ['home', wantCode, joinError, profile.name && 1, profile.color, !!profile.photo, profile.photo?.length, seat?.code, seats, gespeichert()?.data.round, gespeichert()?.data.sid], () => {
    const alt = gespeichert();
    const name = h('input.name', { value: profile.name, placeholder: 'Dein Name', maxlength: '14', autocomplete: 'nickname', 'aria-label': 'Dein Name', enterkeyhint: 'done', oninput: (e) => { profile.name = e.target.value; saveProfile(); } });
    const need = () => { if (profile.name.trim()) return true; name.focus(); name.classList.remove('shake'); void name.offsetWidth; name.classList.add('shake'); toast('Wie heißt du? Trag erst deinen Namen ein.'); return false; };
    const enter = (msg) => { if (busy || !need()) return; busy = true; net.send({ ...msg, name: profile.name, color: profile.color }, true); };
    const code = h('input.code', { value: wantCode, placeholder: 'Code', maxlength: '4', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Raumcode', enterkeyhint: 'go',
      oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); joinBtn.disabled = e.target.value.length !== 4; }, onkeydown: (e) => { if (e.key === 'Enter' && !joinBtn.disabled) joinBtn.click(); } });
    const joinBtn = h('button.btn', { disabled: wantCode.length !== 4, onclick: () => { const c = code.value; if (need()) { wantCode = c; joinError = ''; enter({ t: 'join', code: c }); } } }, 'Mitspielen');
    return [logo(), h('section.panel.stack', null,
      h('div.who', null, selfFace(), h('div.grow', null, name, h('button.link', { onclick: () => editProfile(null) }, profile.photo ? 'Foto und Farbe ändern' : 'Foto machen oder auswählen'))),
      joinError && joinError !== 'running' && h('p.warn', { role: 'alert' }, joinError),
      seats ? h('div.stack', null, h('p', null, h('b', null, 'Hier geht eine gespeicherte Partie weiter.'), ' Wer bist du?'), h('div.targets', null, seats.map((q) => h('button', { onclick: () => { busy = false; enter({ t: 'join', code: wantCode, seat: q.id }); } }, h('i.punktgross', { style: { '--c': colorHex(q.color) } }), h('span', null, q.name)))), h('button.link', { onclick: () => { seats = null; wantCode = ''; history.replaceState(null, '', '/'); render(); } }, 'Anderer Raum')) : joinError === 'running' ? h('div.stack', null, h('p.warn', null, `In Raum ${wantCode} läuft schon eine Partie. Schau zu und steig danach ein.`), h('button.btn.big', { onclick: () => net.send({ t: 'watch', code: wantCode }) }, 'Zuschauen'), h('button.link', { onclick: () => { joinError = ''; wantCode = ''; history.replaceState(null, '', '/'); render(); } }, 'Anderer Raum'))
        : urlCode && wantCode === urlCode ? [h('div.row.joinrow', null, code, joinBtn), h('button.link', { onclick: () => enter({ t: 'create' }) }, 'Lieber einen eigenen Raum öffnen')]
          : [h('button.btn.big', { onclick: () => enter({ t: 'create' }) }, 'Neuen Raum öffnen'), h('div.row.joinrow', null, code, joinBtn),
            alt && h('button.btn.alt.weiter', { onclick: () => enter({ t: 'create', save: alt.data, seat: alt.seat }) }, h('i', { html: icon.spielen }), h('span', null, h('b', null, 'Partie fortsetzen'), `${worldById(alt.data.world).name}, Runde ${alt.data.round} von ${alt.data.rounds}`))],
      !seats && joinError !== 'running' && h('div.dreier', null, h('button', { onclick: () => enter({ t: 'create', training: true }) }, h('i', { html: icon.spielen }), 'Üben'), h('button', { onclick: () => rekorde() }, h('i', { html: icon.pokal }), 'Erfolge'), h('button', { onclick: einstellungen }, h('i', { html: icon.ton ?? icon.menue }), 'Ton'), h('button', { onclick: hilfe }, h('i', { html: icon.wuerfel }), 'Regeln')), legal())];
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
  const brett = S.play === 'brett', teams = S.play === 'freunde', bots = S.players.some((p) => p.bot);
  region(screen, ['lobby', S.code, S.world, S.rounds, S.level, S.play, S.saved, S.hostId, me, S.players.map((p) => [p.id, p.name, p.color, p.av, p.online, p.open, p.bot, teams && p.team])], () => {
    const old = $('.panel', screen)?.scrollTop ?? 0, send = (o) => () => { net.send({ t: 'config', ...o }); sfx('tap'); };
    const move = (d) => { const i = WORLDS.findIndex((x) => x.id === S.world); send({ world: WORLDS[(i + d + WORLDS.length) % WORLDS.length].id })(); };
    const ready = S.players.length >= RULES.minPlayers, one = teams && new Set(S.players.map((p) => p.team)).size < 2;
    const seg = (label, cls, list) => h(`div.seg${cls}`, { role: 'group', 'aria-label': label }, list.map(([t, on, f, sub]) => h('button', { 'aria-pressed': String(on), onclick: f }, h('b', null, t), sub && h('span', null, sub))));
    const names = { brett: `${S.rounds} Runden`, freunde: `${S.rounds} Minispiele`, frei: 'Minispiele nach Wahl' }[S.play];
    const panel = h('section.panel.stack', null,
      h('div.invite', null, h('div', null, h('span.small', null, 'Raumcode'), h('strong.bigcode', null, S.code)), h('div.row', null,
        h('button.btn.alt', { onclick: () => invite(link) }, 'QR-Code'), h('button.btn.alt', { onclick: () => share(link) }, h('i', { html: icon.teilen }), 'Link teilen'))),
      S.saved && h('p.warn', null, `Gespeicherte Partie, es geht mit Runde ${S.saved.round} weiter. Wer beim Start fehlt, wird vom Computer gespielt.`),
      h('div.slots', null, S.players.map((p) => {
        const can = !p.open && (p.id === me || host);
        return h('div.slotbox', null, h(`button.slot${p.open ? '.leer' : ''}`, { disabled: !can, 'aria-label': can ? `${p.name} bearbeiten` : p.name, onclick: () => editProfile(p.id) }, face(p), can && h('i.cam', { html: icon.kamera }), h('span', { class: p.online ? '' : 'off' }, p.open ? `${p.name} fehlt` : p.name), p.id === S.hostId && h('i.host', { html: icon.krone, title: 'Spielleitung' })),
          teams && h('button.team', { disabled: !can, style: { '--t': TEAMS[p.team]?.hex }, 'aria-label': `${p.name}: Team ${TEAMS[p.team]?.name}, wechseln`, onclick: () => { net.send({ t: 'team', pid: p.id, team: p.team === 'rot' ? 'blau' : 'rot' }); sfx('tap'); } }, TEAMS[p.team]?.name));
      }), host && !S.saved && S.players.length < RULES.maxPlayers && h('div.slotbox', null, h('button.slot.add', { onclick: () => { net.send({ t: 'bot' }); sfx('tap'); } }, h('b', null, '+'), h('span', null, 'Computer')))),
      host && !S.saved ? [seg('Spielart', '', Object.entries(PLAY).map(([k, v]) => [v.name, S.play === k, send({ play: k })])), h('p.small.center', null, one ? 'Alle in einem Team: Ihr spielt gemeinsam gegen Karl.' : PLAY[S.play].text),
        S.play !== 'frei' && h('div.stufen', null, h('button', { 'aria-label': 'Weniger Runden', disabled: S.rounds <= RULES.rounds.min, onclick: send({ rounds: S.rounds - 1 }) }, '−'), h('span', null, h('b', null, names), brett && `ungefähr ${Math.round((S.rounds * (S.players.length * 0.27 + 1.3)) / 5) * 5 || 5} Minuten`), h('button', { 'aria-label': 'Mehr Runden', disabled: S.rounds >= RULES.rounds.max, onclick: send({ rounds: S.rounds + 1 }) }, '+'))]
        : !host && h('p.center', null, `${PLAY[S.play].name}, ${names}. ${me ? `${P(S.hostId)?.name ?? 'Jemand'} startet das Spiel.` : 'Du schaust zu.'}`),
      host && bots && h('div.stack.eng', null, h('span.small', null, 'So stark spielt der Computer'), seg('Stärke der Computergegner', '.vier', LEVELS.map((n, i) => [n, S.level === i, send({ level: i })]))),
      host && h('button.btn.big.start', { disabled: !ready, onclick: () => net.send({ t: 'start' }) }, !ready ? 'Noch jemand muss mitspielen' : S.saved ? 'Weiterspielen' : 'Los geht’s'),
      !me && !S.saved && S.players.length < RULES.maxPlayers && !tv && h('button.btn.big', { onclick: () => { if (!profile.name.trim()) return goHome('Trag erst deinen Namen ein.'); location.href = `/${S.code}`; } }, 'Mitspielen'),
      h('div.row.foot', null, h('button.link', { onclick: hilfe }, 'So wird gespielt'), h('button.link', { onclick: einstellungen }, 'Ton'), me && h('button.link', { onclick: leave }, 'Raum verlassen')));
    requestAnimationFrame(() => { panel.scrollTop = old; });
    const pick = host && !S.saved;
    return [h('div.worldpick', null, pick && h('button.arrow', { 'aria-label': 'Vorige Welt', onclick: () => move(-1) }, '‹'), h('div', null, h('h2', null, w.name), h('p', null, w.tagline)), pick && h('button.arrow', { 'aria-label': 'Nächste Welt', onclick: () => move(1) }, '›')), panel];
  });
}
/** Freier Modus: Minispiel aussuchen. */
function wahl() {
  const v = showBoard(S.world, S.code); v.mode = 'attract'; v.zoom = 1; v.sync(S.players); floatEl.replaceChildren(); floats.clear();
  const host = isHost(), draw = () => { screen._key = ''; wahl(); };
  region(screen, ['wahl', host, S.players.length, S.round, S.players.map((p) => p.won)], () => {
    const old = $('.panel', screen)?.scrollTop ?? 0;
    const panel = h('section.panel.stack.wahlpanel', null, h('div.kopf', null, h('h2', null, host ? 'Was spielt ihr?' : 'Gleich geht es los'), !host && h('p', null, `${P(S.hostId)?.name ?? 'Jemand'} sucht das nächste Minispiel aus.`)),
      auswahl(S.players.length, host, (id, mode) => { net.send({ t: 'play', id, mode }); sfx('tap'); }, draw),
      h('div.row.foot', null, h('button.link', { onclick: menu }, 'Menü'), host && h('button.link', { onclick: () => net.send({ t: 'tolobby' }) }, 'Zurück in die Lobby')));
    requestAnimationFrame(() => { panel.scrollTop = old; }); return [panel];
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

// ---------- Brett ----------
function board() {
  const v = showBoard(S.world, S.code); if (v.mode === 'attract') { v.mode = 'play'; v.focus = null; v.active = S.turn; v.cut = undefined; }
  if (S.turn && v.active !== S.turn && !v.focus) v.active = S.turn;
  v.sync(S.players, { crown: S.crown, flood: S.flood, passage: S.passage, hot: S.hot, round: S.round, rounds: S.rounds, stands: S.stands });
  const mine = P(me); if (mine) hoechst('maxTaler', mine.coins);
  drawHud(); drawDock();
}
function drawHud() {
  const arena = S.phase === 'mgPlay', mg = S.mg;
  region(hud, [S.players.map((p) => [p.id, p.name, p.color, p.coins, p.crowns, p.online, p.av, p.place, p.items, p.team, p.cursed, p.half]), S.turn, S.round, S.phase, mg?.key, S.order, v3()?.over], () => {
    const list = arena ? mg.pids.map(P).filter(Boolean) : S.order.length ? S.order.map(P).filter(Boolean) : S.players;
    return [h('div.bar', null, h('span.round', null, arena ? MINIGAMES[mg.id].name : S.round ? `Runde ${S.round} von ${S.rounds}` : worldById(S.world).name),
      arena ? h('span.time') : [h('button.ico', { 'aria-label': 'Alle Spieler und Items', onclick: overview, html: icon.leute }), h('button.ico', { 'aria-label': 'Karte zeigen', 'aria-pressed': String(!!v3()?.over), onclick: () => { v3().overview(!v3().over); hud._key = ''; drawHud(); }, html: icon.karte })],
      h('button.ico', { 'aria-label': 'Menü', onclick: menu, html: icon.menue })),
    h(`div.chips${list.length > 4 ? '.many' : ''}${arena ? '.arena' : ''}`, null, list.map((p) => { const team = arena ? ['t', 'o'].includes(mg.mode) && mg.teams[p.id] : p.team; return h(`button.chip${p.id === S.turn && !arena ? '.now' : ''}${p.online ? '' : '.off'}${p.id === me ? '.me' : ''}${team ? '.farbig' : ''}`, { style: { '--c': colorHex(p.color), ...(team && { '--t': TEAMS[team].hex }) }, 'aria-label': `${p.name}, Platz ${p.place}, ${p.items.length ? p.items.map((i) => ITEMS[i].name).join(', ') : 'keine Items'}`, 'data-chip': p.id, onclick: () => !arena && whoIs(p.id) }, face(p),
      arena ? h('span.score', { 'data-score': p.id }, '0') : h('span.nums', null, amount('krone', p.crowns), amount('taler', p.coins)),
      !arena && h('span.taschen', null, Array.from({ length: RULES.maxItems }, (_, i) => h('i', { html: p.items[i] ? itemIcon[p.items[i]] : '' }))), !arena && p.cursed && h('i.fluch', { html: itemIcon.fluch, title: 'Verflucht' }), !arena && p.half && h('i.fluch', { html: icon.klee, title: 'Krone zum halben Preis' })); })),
    arena && h('div', { id: 'lage' })];
  });
}
const v3 = () => (stage.view === boardView ? boardView : null);
function whoIs(pid) {
  const p = P(pid), mine = pid === me;
  sheet(p.name, h('div.stack', null, face(p, '.huge'), h('div.row.center', null, amount('krone', p.crowns), amount('taler', p.coins), h('span', null, `Platz ${p.place}`)),
    p.items.length ? h('div.itemlist', null, p.items.map((i) => h('div', null, h('i', { html: itemIcon[i] }), h('span', null, h('b', null, ITEMS[i].name), ITEMS[i].text)))) : h('p.center', null, 'Keine Items in der Tasche.'),
    (mine || isHost()) && h('button.btn.alt', { onclick: (e) => { e.target.closest('.shade').querySelector('.x').click(); editProfile(pid); } }, mine ? 'Mein Foto ändern' : 'Foto ändern')));
}
/** Alle auf einen Blick: Kronen, Taler, gewonnene Minispiele, Items. */
let refreshOverview = null;
function overview() {
  const box = h('div.stack'), draw = () => box.replaceChildren(h('ol.ranks.alle', null, [...S.players].sort((a, b) => a.place - b.place).map((p) => h(`li${p.id === me ? '.me' : ''}`, null, h('b.pl', null, `${p.place}.`), face(p), h('div.grow', null, h('b', null, p.name), h('div.mini', null, amount('krone', p.crowns), amount('taler', p.coins), h('span', null, `${p.won} ${p.won === 1 ? 'Minispiel' : 'Minispiele'}`)), h('div.mini', null, p.items.length ? p.items.map((i) => h('span.ding', null, h('i', { html: itemIcon[i] }), ITEMS[i].name)) : h('span', null, 'Tasche leer'), p.cursed && h('span.ding', null, 'verflucht'), p.half && h('span.ding', null, 'Krone zum halben Preis')))))));
  draw(); const close = sheet('Alle im Überblick', box, () => { refreshOverview = null; });
  refreshOverview = (end) => (end ? close() : draw());
}
function menu() {
  const b = (t, f, c = '') => h(`button.btn.alt.big${c}`, { onclick: () => { close(); f(); } }, t), brett = S.play === 'brett';
  const close = sheet('Pause? Gibt’s nicht.', h('div.stack', null, regler(),
    me && b('Mein Foto ändern', () => editProfile(me)), b('Leute einladen und zuschauen lassen', () => invite(`${location.origin}/${S.code}`)), b('So wird gespielt', hilfe), b('Statistik und Erfolge', () => rekorde()),
    isHost() && S.phase !== 'lobby' && b('Abbrechen, zurück zur Lobby', () => { const c2 = sheet('Wirklich abbrechen?', h('div.stack', null, h('p', null, brett ? 'Alle landen wieder in der Lobby. Der Stand vom Anfang dieser Runde bleibt auf euren Handys. Auf der Startseite könnt ihr die Partie später fortsetzen.' : 'Alle landen wieder in der Lobby.'), h('button.btn.big', { onclick: () => { c2(); net.send({ t: 'tolobby' }); } }, 'Abbrechen'), h('button.btn.alt.big', { onclick: () => c2() }, 'Weiterspielen'))); }, '.danger'),
    b(me ? 'Raum verlassen' : 'Nicht mehr zuschauen', leave, '.danger'), legal()));
}

const DOING = { roll: 'ist am Zug', path: 'sucht einen Weg aus', crown: 'steht vor der Krone', number: 'wünscht sich eine Zahl', target: 'sucht jemanden aus', shop: 'geht einkaufen', drop: 'räumt die Tasche auf' };
const ASK = { klau: 'Wem willst du Taler klauen?', magnet: 'Wen soll der Magnet treffen?', fluch: 'Wen willst du verfluchen?', tausch: 'Mit wem willst du tauschen?', duell: 'Wen forderst du heraus?' };
function drawDock() {
  const q = S.prompt, mine = q && q.pid === me, who = P(q?.pid ?? S.turn);

  const skip = me && !q && (isHost() || S.turn === me || P(S.turn)?.bot);
  region(dock, [q?.id, mine, S.turn, !!me, who?.name, skip, P(me)?.items], () => {
    const ans = (v) => () => { net.send({ t: 'ans', id: q.id, v }); sfx('tap'); dock.classList.add('sent'); };
    dock.classList.remove('sent');
    const timer = q && h('div.timer', null, h('i', { style: { animationDuration: `${q.left}ms` } }));
    const react = me && h('div.reacts', null, REACTIONS.map((r) => h('button', { 'aria-label': `Reaktion ${r}`, onclick: () => { net.send({ t: 'react', r }); } }, r)));
    const bag = me && h('div.tasche', { 'aria-label': 'Deine Items' }, Array.from({ length: RULES.maxItems }, (_, i) => { const it = P(me)?.items[i]; return it ? h('button', { 'aria-label': ITEMS[it].name, html: itemIcon[it], onclick: () => toast(`${ITEMS[it].name.replace('\u00ad', '')}: ${ITEMS[it].text}`) }) : h('i'); }));
    if (!mine) {
      const doing = !who ? '' : q ? DOING[q.kind] : 'ist unterwegs';
      return [h('div.turnline', null, who ? [face(who), h('span', null, h('b', null, who.id === me ? 'Du' : who.name), ` ${who.id === me ? 'bist unterwegs' : doing}`)] : h('span', null, 'Gleich geht es weiter'), skip && h('button.ico', { 'aria-label': 'Animation überspringen', title: 'Überspringen', html: icon.weiter, onclick: () => net.send({ t: 'skip' }) })), h('div.unten', null, bag, react)];
    }
    const zurueck = (t) => h('button.btn.alt', { onclick: ans(-1) }, t);
    if (q.kind === 'shop') return [timer, h('p.ask', null, q.data.passing ? 'Ein Verkaufsstand! Magst du etwas?' : 'Was darf es sein?'), h('div.waren', null, q.data.offers.map((o, i) => h(`button${o.off ? '.rabatt' : ''}`, { disabled: o.sold || o.price > P(me).coins, onclick: ans(i) }, h('i', { html: itemIcon[o.item] }), h('b', null, ITEMS[o.item].name), h('span', null, ITEMS[o.item].text), o.sold ? h('em', null, 'Verkauft') : amount('taler', o.price), o.off && !o.sold && h('u', null, 'Halber Preis')))), zurueck('Nichts kaufen')];
    if (q.kind === 'drop') return [timer, h('p.ask', null, 'Deine Tasche ist voll. Was gibst du ab?'), h('div.waren.vier', null, q.data.items.map((id, i) => h('button', { onclick: ans(i) }, h('i', { html: itemIcon[id] }), h('b', null, ITEMS[id].name), h('span', null, ITEMS[id].text))))];
    if (q.kind === 'roll') return [timer, h('div.rollrow', null, h('div.items', null, q.data.items.length ? q.data.items.map((it, i) => h('button.item', { onclick: ITEMS[it].passive ? () => toast('Das Schutzschild wirkt von selbst, sobald dir etwas passiert.') : ans(i), 'aria-label': `${ITEMS[it].name}${ITEMS[it].passive ? '' : ' einsetzen'}. ${ITEMS[it].text}` }, h('i', { html: itemIcon[it] }), h('span', null, ITEMS[it].name), ITEMS[it].passive && h('em', null, 'wirkt von selbst'))) : h('p', null, 'Du bist dran!')),
      h('button.rollbtn', { onclick: ans('roll') }, h('i', { html: icon.wuerfel }), q.data.dice > 1 ? `${q.data.dice}× würfeln` : 'Würfeln', q.data.bonus ? h('small', null, `+${q.data.bonus} Felder`) : q.data.max < RULES.dice && h('small', null, `nur 1 bis ${q.data.max}`)))];
    if (q.kind === 'path') return [timer, h('p.ask', null, `Wohin? Noch ${q.data.left} ${q.data.left === 1 ? 'Schritt' : 'Schritte'}`), h('div.row', null, q.data.all.map((o) => h('button.btn.path', { disabled: !!o.blocked, onclick: ans(o.to) }, h('b', null, o.label), h('span', null, o.blocked ?? `Krone in ${o.crown}${o.toll ? `, kostet ${o.toll} Taler` : ''}`))))];
    if (q.kind === 'crown') return [timer, h('p.ask', null, `Eine Krone für ${q.data.price} Taler?`), h('div.row', null, h('button.btn.big', { onclick: ans(true) }, h('i', { html: icon.krone }), 'Krone kaufen'), h('button.btn.alt', { onclick: ans(false) }, 'Nein'))];
    if (q.kind === 'number') return [timer, h('p.ask', null, 'Wie weit willst du laufen?'), h('div.nums10', null, Array.from({ length: q.data.max }, (_, i) => h('button.btn', { onclick: ans(i + 1) }, String(i + 1))))];
    return [timer, h('p.ask', null, ASK[q.data.item] ?? 'Wen suchst du dir aus?'), h('div.targets', null, q.data.pids.map((id) => { const p = P(id); return h('button', { onclick: ans(id) }, face(p), h('span', null, p.name), q.data.item === 'fluch' ? amount('krone', p.crowns) : q.data.item !== 'tausch' && amount('taler', p.coins)); }))];
  });
}

// ---------- Ereignisse ----------
const later = (ms, f) => setTimeout(f, ms);
function onEvent(m) {
  if (!S) return;
  const v = v3(), p = P(m.pid), mein = m.pid === me;
  switch (m.e) {
    case 'say': return say(m.text);
    case 'skip': for (const e of pop.querySelectorAll('.shade.soft, .banner')) e.remove(); floatEl.replaceChildren(); floats.clear(); stepEl = null; sayEl.className = ''; v?.skip?.(); return;
    case 'round': banner(`Runde ${m.n}`, m.n === m.of ? 'Die letzte!' : `von ${m.of}`); v?.look(null); return sfx('number');
    case 'turn':
      v?.follow(m.pid); if (v?.over) { v.overview(false); }
      if (m.pid === me) { banner('Du bist dran!', null, p); sfx('turn'); navigator.vibrate?.([60, 40, 60]); } else sfx('tap');
      return;
    case 'look': if (m.node !== undefined) v?.look(m.node); else v?.follow(m.pid ?? S.turn); return;
    case 'dice': v?.follow(m.pid); return dice(m);
    case 'step': if (mein) weg++; v?.follow(m.pid); v?.step(m.pid, m.to, m.hot); steps(m); return sfx('hop');
    case 'land': stepEl?.remove(); stepEl = null; if (mein && weg) { zaehle('felder', weg); weg = 0; } v?.landed?.(m.pid, m.type); if (m.type === 'pech') sfx('pech'); else if (m.type === 'glueck') sfx('glueck'); return;
    case 'farbe': return void fly(m.pid, teamFarbe(m.team, m.los), m.los ? 1800 : 1000);
    case 'slot': return slot(m, mein ? 'Was ist drin?' : `${p.name} zieht ein Item`);
    case 'shop': v?.visit?.(m.node); return sfx('shop');
    case 'block': flyIcon(m.pid, itemIcon.schild); v?.shield?.(m.pid); return sfx('schild');
    case 'curse': flyIcon(m.pid, itemIcon.fluch); return sfx('fluch');
    case 'duel': pop.replaceChildren(); return duell(face(P(m.a), '.large'), face(P(m.b), '.large'), P(m.a).name, P(m.b).name);
    case 'lava': if (m.hot.length) { v?.overview(true); later(3600, () => v?.overview(false)); v?.erupt?.(); } return sfx(m.hot.length ? 'ausbruch' : 'gluck');
    case 'coins': if (!m.d) return; flyText(m.pid, `${m.d > 0 ? '+' : '−'}${Math.abs(m.d)}`, m.d > 0 ? 'plus' : 'minus'); bumpChip(m.pid); return sfx(m.d > 0 ? 'coin' : 'lose');
    case 'item': if (!m.quiet) flyIcon(m.pid, itemIcon[m.item]); return sfx('item');
    case 'use': if (mein) zaehle('items'); flyIcon(m.pid, itemIcon[m.item]); return sfx('whoosh');
    case 'sad': return sfx('bad');
    case 'tele': v?.tele(m.pid, m.to, m.style); if (['tunnel', 'warp', 'catapult', 'coaster', 'ptero', 'toast', 'toastschwarz'].includes(m.style)) v?.follow(m.pid); return sfx(m.style === 'ptero' ? 'ptero' : m.style.startsWith('toast') ? 'toaster' : m.style === 'wave' || m.style === 'slide' ? 'wave' : m.style === 'catapult' ? 'boom' : 'whoosh');
    case 'rad': return luckyWheel(m, mein ? 'Du drehst das Glücksrad' : `${p.name} dreht das Glücksrad`);
    case 'tide': v?.overview(true); later(2400, () => v?.overview(false)); return sfx('wave');
    case 'gang': { const n = v?.board.nodes.find((q) => q.branch === m.open); if (n) v.look(n.id); return sfx('knarr'); }
    case 'spuk': v?.follow(m.from); v?.spook(m.from, m.to); return sfx('spuk');
    case 'quake': v?.overview(true); later(2600, () => v?.overview(false)); v?.quake?.(); return sfx('beben');
    case 'crown': { v?.crowned?.(m.pid); return kroenung(face(p, '.huge'), mein ? 'Deine Krone!' : `${p.name} hat eine Krone!`); }
    case 'karl': return karte(m, { karl: mein ? 'Karl hat etwas für dich' : `Karl hat etwas für ${p.name}`, glueck: mein ? 'Du hast Glück!' : `${p.name} hat Glück!`, pech: mein ? 'So ein Pech!' : `${p.name} hat Pech!` }[m.art] ?? '');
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

let weg = 0;
/** Der 3D-Würfel fällt aufs Brett, danach steht die Zahl groß über der Figur. Zusatzschritte werden sichtbar addiert. */
function dice(m) {
  const n = m.values.length, one = calm ? 250 : 1150, gap = calm ? 300 : 650, el = h('div.zahl', null, h('b')), b = el.firstChild, all = one + (n - 1) * gap;
  const set = (t, cls = '') => { if (!el.isConnected) return; b.textContent = t; el.className = `zahl ${cls}`; b.classList.remove('neu'); void b.offsetWidth; b.classList.add('neu'); };
  v3()?.dice?.(m); sfx('roll'); fly(m.pid, el, 2450 + (n - 1) * 650 + (m.bonus ? 900 : 0));
  m.values.forEach((v, i) => later(one + i * gap, () => { if (!el.isConnected) return; sfx('wurf'); set(m.values.slice(0, i + 1).join(' + ')); }));
  if (n > 1) later(all + 420, () => { set(String(m.sum), 'summe'); if (el.isConnected) sfx('number'); });
  if (m.bonus) { const t = all + (n > 1 ? 900 : 500); later(t, () => { set(`${m.sum} + ${m.bonus}`, 'plus'); if (el.isConnected) sfx('item'); }); later(t + 650, () => { set(String(m.total), 'summe'); if (el.isConnected) sfx('number'); }); }
}
let stepEl = null;
function steps(m) {
  if (!stepEl || !stepEl.isConnected) { stepEl = h('div.steps'); const f = { pid: m.pid, el: stepEl }; floats.add(f); floatEl.append(stepEl); const el = stepEl, chk = setInterval(() => { if (!el.isConnected) { floats.delete(f); clearInterval(chk); } }, 500); }
  stepEl.textContent = m.left || ''; if (!m.left) later(350, () => { stepEl?.remove(); stepEl = null; });
}
// ---------- Minispiele ----------
const teamNames = (t) => S.mg.pids.filter((id) => S.mg.teams[id] === t).map(P).filter(Boolean);
/** Woher kommt das Minispiel und worum geht es? */
function stakeText() {
  const { stake, pids } = S.mg;
  if (stake === 'duell') return `Duell: ${pids.map((id) => P(id)?.name).join(' gegen ')}. Es geht um ${RULES.duel} Taler.`;
  if (stake === 'serie') return `Minispiel ${S.round} von ${S.rounds}. ${S.tally.wir !== undefined ? `Ihr ${S.tally.wir}, Karl ${S.tally.karl}` : `Rot ${S.tally.rot}, Blau ${S.tally.blau}`}`;
  return stake === 'frei' ? 'Zum Üben und Spaßhaben' : `Minispiel nach Runde ${S.round}`;
}
function mgIntro() {
  const mg = S.mg, g = MINIGAMES[mg.id], w = worldById(S.world), play = mg.pids.includes(me), team = ['t', 'o'].includes(mg.mode);
  sayEl.className = ''; floatEl.replaceChildren(); floats.clear();
  if (mg.reel && mg.reelLeft > 700) { region(screen, ['reel', mg.key], () => [minispielWalze(mg, mg.reelLeft, stakeText()), isHost() && h('button.btn.alt.ueber', { onclick: () => net.send({ t: 'skip' }) }, 'Überspringen')]); return; }
  region(screen, ['intro', mg.key], () => {
    const box = (id, cls, title, sub) => h(`div.lager${cls}`, null, h('b', null, title), h('div.readyrow', { 'data-lager': id }), sub && h('span', null, sub));
    const mine = team && mg.teams[me], rolle = mine && mg.mode === 'o' && teamNames(mine).length === 1;
    return [h('section.mg.vorstellung', null, h('p.where', null, stakeText()), h('h2.mgname', null, g.name), h('p.modus', null, mg.mode === 'c' ? 'Alle gemeinsam gegen Karl' : modeName(mg.mode, mg.teams)), h('div.art', { html: gameArt[mg.id] }),
      h('p.how', null, g.how), h('p.ctrl', null, g.control),
      mg.mode === 'c' && h('p.zielzeile', null, `Euer Ziel: ${mg.goal === 1 && g.unit === 'tor' ? 'Das Tor muss stehen bleiben' : g.unit === 'ziel' ? 'Alle kommen oben an' : g.modes.includes('c') ? `${mg.goal} ${g.what}` : `zusammen ${formatScore(mg.id, mg.goal)}`}`),
      team ? h('div.lagerreihe', null, box('rot', '.rot', 'Team Rot'), h('i.gegen', { html: icon.schwerter }), box('blau', '.blau', 'Team Blau')) : box('alle', '', ''),
      team && mg.mode === 'o' && h('p.small', null, rolle ? 'Du spielst allein gegen alle. Gewertet wird der Durchschnitt der anderen.' : 'Bei ungleichen Teams zählt der Durchschnitt.'),
      play ? h('button.btn.big', { id: 'readybtn', onclick: () => { net.send({ t: 'ready' }); sfx('good'); } }, 'Bereit') : h('p.how', null, 'Du schaust zu.'))];
  });
  for (const el of screen.querySelectorAll('[data-lager]')) el.replaceChildren(...(el.dataset.lager === 'alle' ? mg.pids.map(P).filter(Boolean) : teamNames(el.dataset.lager)).map((p) => h(`span${mg.ready.includes(p.id) ? '.ok' : ''}`, null, face(p))));
  const b = $('#readybtn'); if (b && mg.ready.includes(me)) { b.disabled = true; b.textContent = 'Warte auf die anderen'; }
}

function mgPlay() {
  if (game?.key === S.mg.key) { if (game.kind === 'arena') drawHud(); return; }
  endGame();
  const id = S.mg.id, g = MINIGAMES[id], startAt = Date.now() + (S.mg.startIn ?? 0), endAt = startAt + g.dur * 1000;
  pop.replaceChildren(); game = { key: S.mg.key, id, kind: g.kind, timers: [] };
  const cur = game, at = (t, f) => { const d = t - Date.now(); if (d > -300) cur.timers.push(setTimeout(f, Math.max(0, d))); };
  if (g.kind === 'arena') startArena(cur, id); else if (g.kind === 'malen') { stage.paused = true; cur.malen = montagsmaler({ S, me, P, g, net, sfx, face, img: (p) => avatar(p, S.code).canvas }); region(screen, ['malen', cur.key], () => [cur.malen.el]); net.send({ t: 'full' }); } else startSolo(cur, id, g, startAt, endAt);
  if (startAt - Date.now() > 300) {
    const c = h('div.count'); pop.append(c); cur.count = c;
    [3, 2, 1].forEach((n) => at(startAt - n * 1000, () => { c.replaceChildren(h('b', null, String(n))); sfx('count'); }));
    at(startAt, () => { c.replaceChildren(h('b.go', null, 'Los!')); sfx('go'); at(Date.now() + 600, () => c.remove()); });
  }
  let last = null;
  cur.tick = setInterval(() => {
    if (cur.malen) return cur.malen.tick(Date.now() < startAt);
    const s = Math.max(0, Math.ceil((endAt - Math.max(startAt, Date.now())) / 1000)), el = $('.time', g.kind === 'arena' ? hud : screen);
    if (el && s !== last) { el.textContent = s; el.classList.toggle('low', s <= 5); if (s <= 5 && s > 0 && Date.now() > startAt) sfx('tick'); last = s; }
  }, 100);
}
function endGame() {
  if (!game) return;
  clearInterval(game.tick); game.timers.forEach(clearTimeout); game.count?.remove(); game.solo?.destroy(); game.malen?.destroy(); game.off?.();
  if (game.view && stage.view === game.view) stage.show(null);
  game = null; stage.paused = false;
}

const LAUT = { coin: 'coin', boom: 'boom', bump: 'bump', dash: 'whoosh', pass: 'tick', hit: 'bad', wave: 'wave', flash: 'klick', slip: 'bad', pull: 'zieh', drop: 'fall', plate: 'klick', lock: 'riegel', nest: 'glueck', home: 'good', trap: 'fall', way: 'win', clang: 'schild', bust: 'crash', gate: 'boom', tug: 'plopp', got: 'plopp', zoom: 'whoosh', call: 'piep', zap: 'bad', pick: 'plopp', spill: 'fall', jet: 'wasser', wet: 'gluck', gem: 'glueck', dig: 'schaufel', steal: 'crown', catch: 'bad', hop: 'hop', lava: 'fall', crack: 'knack' };
/** Diese Geräusche hört nur, wen es betrifft. */
const NUR_ICH = new Set(['coin', 'bump', 'dash', 'ram', 'caught', 'slip', 'tug', 'zoom', 'pick', 'jet', 'dig', 'hop', 'zap', 'got', 'home', 'spill', 'wet', 'crack']);
const UNITS = { taler: String, punkte: String, prozent: (v) => `${v} %`, sek: (v) => `${v.toFixed(1).replace('.', ',')} s`, runden: (v) => v.toFixed(1).replace('.', ',') };
function startArena(cur, id) {
  const mg = S.mg, g = MINIGAMES[id], list = mg.pids.map(P).filter(Boolean), team = ['t', 'o'].includes(mg.mode), inPlay = mg.pids.includes(me) && !P(me)?.bot, unit = UNITS[g.unit];
  const view = new Arena3D(id, list, S.code, me, S.world, (e, w) => {
    const mine = e.p === me || e.q === me, snd = e.e === 'ram' ? (e.p === me ? 'coin' : 'bump') : e.e === 'caught' ? (e.p === me ? 'coin' : 'bad') : LAUT[e.e];
    if (snd && (!NUR_ICH.has(e.e) || mine || (g.unit === 'zug' && mg.teams[e.p] === mg.teams[me]))) sfx(snd);
    const buzz = (n) => navigator.vibrate?.(n), plus = (t, who = me) => flyText(who, t, 'plus'), minus = (t) => flyText(me, t, 'minus');
    if (e.p === me) {
      if (['coin', 'ram', 'got'].includes(e.e) && e.v) plus(`+${e.v}`);
      if (e.e === 'gem') plus('+1');
      if (e.e === 'ping') note(420 + e.v * 640, 0.06);
      if (e.e === 'hit') { minus('−3'); buzz(120); }
      if (e.e === 'catch') { minus(`−${e.v ?? 5}`); buzz(140); }
      if (e.e === 'zap') { minus('−1'); buzz(90); }
      if (e.e === 'spill') { minus('Hoppla!'); buzz(90); }
      if (e.e === 'slip') minus('Zu früh!');
      if (e.e === 'pull') { plus(e.v > 1 ? 'Perfekt!' : 'Hau ruck!'); buzz(25); }
      if (e.e === 'steal') plus('Deine Krone!');
      if (e.e === 'trap') { minus('Falle!'); buzz(120); }
      if (e.e === 'home') plus('Geschafft!');
      if (e.e === 'dig') minus('Nichts');
      if (e.e === 'caught') plus('+1', e.q);
      if (e.e === 'wet') plus('+1');
      if (e.e === 'pass') buzz(80);
    }
    if (e.q === me) { if (e.e === 'caught') { minus('Erwischt!'); buzz(140); } if (e.e === 'ram') buzz(90); if (e.e === 'wet') { minus('Nass!'); buzz(60); } if (e.e === 'steal') { minus('Geklaut!'); buzz(140); } }
    if (e.e === 'out') { if (e.p === me) { buzz(200); banner('Du bist raus!'); sfx('lose'); } else if (w) say(`${P(e.p)?.name} ist raus.`); }
  }, { mode: mg.mode, teams: mg.teams, goal: mg.goal });
  cur.view = view; stage.show(view); drawHud();
  const onData = view.onData.bind(view), avg = (l) => l.reduce((a, w) => a + w.score, 0) / (l.length || 1);
  let shown = '';
  view.onData = (m) => {
    onData(m);
    for (const w of view.pawns) {
      const el = hud.querySelector(`[data-score="${w.id}"]`); if (!el) continue;
      const t = unit ? unit(w.score ?? 0) : w.alive || g.unit !== 'leben' ? P(w.id)?.name ?? '' : 'raus';
      if (el.textContent !== t) { el.textContent = t; el.closest('.chip').classList.toggle('off', !w.alive); }
    }
    // Zwischenstand: erst das, was das Spiel selbst meldet, sonst die Summe der Teams
    let st = view.status?.();
    if (!st && unit && team) { const [r, b] = ['rot', 'blau'].map((k) => view.pawns.filter((w) => mg.teams[w.id] === k)), even = r.length === b.length && ['taler', 'punkte'].includes(g.unit), f = (l) => (even ? String(l.reduce((a, w) => a + w.score, 0)) : unit(Math.round(avg(l) * 10) / 10)).replace('.', ','); st = { teams: [f(r), f(b)] }; }
    if (!st && unit && mg.mode === 'c') { const n = view.pawns.reduce((a, w) => a + w.score, 0); st = { text: `Zusammen ${unit(Math.round(n * 10) / 10)} von ${unit(mg.goal)}`, p: n / mg.goal }; }
    const k = JSON.stringify(st ?? null), box = $('#lage');
    if (box && (k !== shown || !box.firstChild)) { shown = k; box.replaceChildren(...(!st ? [] : st.teams ? [h('span.stand', null, h('b.rot', null, st.teams[0]), h('b.blau', null, st.teams[1])), st.text && h('span.lage', null, st.text)].filter(Boolean) : [h('span.lage', { style: { '--p': `${Math.min(1, Math.max(0, st.p ?? 0)) * 100}%`, ...(st.c && { '--l': st.c }) } }, st.text)])); }
    const mine = view.pawns.find((w) => w.id === me), d = $('#dash');
    if (d && mine) { d.classList.toggle('wait', mine.cool > 0); d.disabled = !mine.alive; }
  };
  region(screen, ['arena', cur.key], () => [inPlay && h('div.stickzone', { id: 'zone' }, h('div.stick', { id: 'stick' }, h('i'))), inPlay && g.btn && h('button.dash', { id: 'dash' }, g.btn), !inPlay && h('p.watching', null, 'Du schaust zu')]);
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
  const mg = S.mg, list = mg.pids.map(P).filter(Boolean), team = ['t', 'o'].includes(mg.mode), tint = (p) => team && { '--t': TEAMS[mg.teams[p.id]].hex };
  const play = mg.pids.includes(me) && !P(me)?.bot && !mg.live?.[me]?.done;
  const area = h('div.soloarea'), strip = h('div.strip');
  region(screen, ['solo', cur.key], () => [h(`section.solo.g-${id}`, null, h('div.bar', null, h('span.round', null, g.name), h('span.time')), strip, area)]);
  const cells = list.map((p) => { const t = h('span', null, '–'); return { p, t, el: h(`div${team ? '.farbig' : ''}`, { style: { '--c': colorHex(p.color), ...tint(p) } }, face(p), t) }; });
  strip.append(...cells.map((c) => c.el));
  const bars = () => {
    const live = S.mg?.live || {}, rows = list.map((p) => ({ p, l: live[p.id] || { p: 0, s: null } }));
    return rows.map(({ p, l }) => h('li', { style: { '--c': colorHex(p.color), '--p': `${Math.round((l.p || 0) * 100)}%` } }, face(p), h('div', null, h('b', null, p.name), h('i')), h('span', null, l.done && l.s !== null ? formatScore(id, l.s) : l.done ? 'fertig' : '…')));
  };
  let wait = null;
  const showWait = (score) => { area.replaceChildren(h('div.done', null, score !== null && h('div.stack.center', null, h('h2', null, 'Fertig!'), h('p.how', null, formatScore(id, score)), h('p', null, 'Die anderen spielen noch.')), wait = h('ul.bars', null, bars()))); };
  cur.live = (l) => {
    for (const c of cells) { const v = l[c.p.id]; if (!v) continue; c.t.textContent = v.done ? '✓' : v.s === null ? '–' : ['time', 'daneben', 'ms'].includes(g.score.unit) ? `${Math.round(v.p * 100)} %` : String(v.s); }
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
  const mg = S.mg, g = MINIGAMES[mg.id], res = mg.results, team = ['t', 'o'].includes(mg.mode), win = res.filter((r) => r.place === 1 && r.score !== null && mg.win !== 'karl');
  minispiel(mg, me);
  if (stage.view?.kind !== mg.key) { const v = new Podium3D(S.players, res, S.code, S.world, { team: team || mg.mode === 'c', win: mg.mode === 'c' && mg.win === 'karl' ? [] : win.map((r) => r.pid), coins: mg.stake !== 'frei' && mg.stake !== 'serie' }); v.kind = mg.key; stage.show(v); boardView = null; pop.replaceChildren(); }
  region(screen, ['result', mg.key, S.tally], () => {
    const mine = res.find((r) => r.pid === me), ich = win.some((r) => r.pid === me);
    sfx(!win.length ? 'pech' : 'win'); if (win.length) later(500, () => sfx('jubel'));
    const n = win.map((r) => P(r.pid)?.name), title = mg.mode === 'c' ? (mg.win === 'alle' ? 'Gemeinsam geschafft!' : 'Karl war stärker') : team ? (mg.win === 'x' ? 'Unentschieden!' : `Team ${TEAMS[mg.win].name} gewinnt!`) : !win.length ? 'Niemand gewinnt' : ich && win.length === 1 ? 'Gewonnen!' : win.length > 1 ? `${n.slice(0, 3).join(' und ')} gewinnen!` : `${n[0]} gewinnt!`;
    const zeile = mg.mode === 'c' ? `${mg.sum.alle}${g.unit === 'tor' || g.unit === 'ziel' ? '' : `, Ziel war ${mg.goal}`}` : team ? `Rot: ${mg.sum.rot}. Blau: ${mg.sum.blau}.` : g.name;
    let row = 0;
    return [h('h2.champ', null, title), h('section.panel.stack.ergebnis', null, h('p.center', null, h('b', null, zeile)), S.tally && h('p.center.serie', null, S.tally.wir !== undefined ? [h('b', null, `Ihr ${S.tally.wir}`), h('b', null, `Karl ${S.tally.karl}`)] : [h('b.rot', null, `Rot ${S.tally.rot}`), h('b.blau', null, `Blau ${S.tally.blau}`)]),
      h('ol.ranks', null, res.map((r) => { const p = P(r.pid); return p && h(`li${r.pid === me ? '.me' : ''}${team ? '.farbig' : ''}`, { style: { '--i': row++, ...(team && { '--t': TEAMS[mg.teams[r.pid]].hex }) } }, mg.mode === 'f' && h('b.pl', null, `${r.place}.`), face(p), h('span.grow', null, p.name, h('em', null, r.text)), ['brett', 'duell'].includes(mg.stake) && h(`span.prize${r.prize > 0 ? '.gold' : ''}`, null, `${r.prize < 0 ? '−' : '+'}${Math.abs(r.prize)}`, h('i', { html: icon.taler }))); })),
      isHost() && h('button.link.mitte', { onclick: () => net.send({ t: 'skip' }) }, 'Weiter'))];
  });
}

function final() {
  const brett = S.play === 'brett', T = S.tally;
  if (stage.view?.kind !== S.code + S.final.length) { const first = S.final.filter((f) => f.place === 1).map((f) => f.pid), v = new Podium3D(S.players, S.final, S.code, S.world, { team: !brett, win: T && T.karl > T.wir ? [] : first, gross: true }); v.kind = S.code + S.final.length; stage.show(v); boardView = null; sfx('fanfare'); later(1100, () => sfx('jubel')); pop.replaceChildren(); }
  partie(S, me); if (brett && gespeichert()?.code === S.code) store.del('partie');
  region(screen, ['final', isHost()], () => {
    const top = S.final.filter((f) => f.place === 1).map((f) => P(f.pid)?.name);
    const title = T?.wir !== undefined ? (T.wir > T.karl ? 'Ihr habt Karl besiegt!' : T.wir === T.karl ? 'Unentschieden gegen Karl!' : 'Karl gewinnt!') : T ? (T.rot === T.blau ? 'Unentschieden!' : `Team ${T.rot > T.blau ? 'Rot' : 'Blau'} gewinnt!`) : top.length > 1 ? `${top.join(' und ')} gewinnen!` : `${top[0]} gewinnt!`;
    return [h('h2.champ', null, title), h('section.panel.stack', null, T && h('p.center.serie', null, T.wir !== undefined ? [h('b', null, `Ihr ${T.wir}`), h('b', null, `Karl ${T.karl}`)] : [h('b.rot', null, `Rot ${T.rot}`), h('b.blau', null, `Blau ${T.blau}`)]),
      h('ol.ranks', null, S.final.map((f) => { const p = P(f.pid); return p && h(`li${p.id === me ? '.me' : ''}${T?.rot !== undefined ? '.farbig' : ''}`, { style: p.team ? { '--t': TEAMS[p.team].hex } : {} }, brett && h('b.pl', null, `${f.place}.`), face(p), h('span.grow', null, p.name, bonus.filter((b) => b.pids.includes(p.id)).map((b) => h('em', null, b.name)), !brett && h('em', null, `${f.won} ${f.won === 1 ? 'Minispiel' : 'Minispiele'} gewonnen`)), brett && amount('krone', f.crowns), brett && amount('taler', f.coins)); })),
      isHost() ? h('button.btn.big', { onclick: () => net.send({ t: 'tolobby' }) }, 'Nochmal spielen') : h('p.center', null, me ? `${P(S.hostId)?.name ?? 'Jemand'} kann die nächste Partie starten.` : 'Gleich geht es zurück in die Lobby.'), me && h('button.link.mitte', { onclick: () => rekorde() }, 'Statistik und Erfolge'))];
  });
}

/** Neuer Erfolg: kleine Karte von oben, nacheinander. */
let erfolgT = 0;
onErfolg((e) => { const at = Math.max(Date.now() + (S?.phase === 'final' ? 4200 : 700), erfolgT); erfolgT = at + 3400; later(at - Date.now(), () => { const el = h('div.erfolg', { role: 'status' }, h('i', { html: icon.pokal }), h('span', null, h('b', null, `Erfolg: ${e.name}`), e.text)); document.body.append(el); sfx('glueck'); later(3200, () => el.remove()); }); });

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
