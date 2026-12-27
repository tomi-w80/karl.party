// Impressum und Datenschutz. Die Angaben zum Betreiber kommen aus Umgebungsvariablen (.env), nicht aus dem Repo.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const lines = (s) => s.split('|').map((x) => esc(x.trim())).filter(Boolean).join('<br>');

const paras = (s) => s.split('|').map((x) => `<p>${esc(x.trim())}</p>`).join('');

/** Liest die Angaben. In Werten steht | für einen Zeilenumbruch. */
export function operator(env = process.env) {
  const v = (k) => (env[k] || '').trim();
  return { name: v('KARL_NAME'), adresse: v('KARL_ADRESSE'), email: v('KARL_EMAIL'), telefon: v('KARL_TELEFON'), projekt: v('KARL_PROJEKT'), logs: v('KARL_LOGS'), behoerde: v('KARL_BEHOERDE'), stand: v('KARL_STAND') };
}

const page = (title, body) => `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} – Karl Party</title><meta name="robots" content="noindex"><meta name="theme-color" content="#1e1147">
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/legal.css"></head>
<body><header><a href="/">Karl Party</a></header><main><h1>${title}</h1>${body}</main>
<footer><a href="/">Zum Spiel</a><a href="/impressum">Impressum</a><a href="/datenschutz">Datenschutz</a></footer></body></html>
`;
const missing = '<p class="todo">Hier fehlen noch die Angaben des Betreibers. Sie werden in der Datei <code>.env</code> eingetragen, siehe README.</p>';
const complete = (o) => o.name && o.adresse && o.email;
const contact = (o) => `<address>${esc(o.name)}<br>${lines(o.adresse)}</address>
<p>${o.telefon ? `Telefon: <a href="tel:${esc(o.telefon.replace(/[^+\d]/g, ''))}">${esc(o.telefon)}</a><br>` : ''}E-Mail: <a href="mailto:${esc(o.email)}">${esc(o.email)}</a></p>`;

const impressum = (o) => page('Impressum', complete(o) ? `
<h2>Angaben gemäß § 18 Abs. 1 Medienstaatsvertrag (MStV)</h2>${contact(o)}
${o.projekt ? `<h2>Über dieses Projekt</h2>${paras(o.projekt)}` : ''}
<h2>Haftung für Links</h2><p>Karl Party verlinkt auf GitHub. Auf Inhalte fremder Websites haben wir keinen Einfluss, für sie ist der jeweilige Anbieter verantwortlich. Werden uns Rechtsverletzungen bekannt, entfernen wir den Link umgehend.</p>
<h2>Urheberrecht und Quellcode</h2><p>Texte, Grafiken, Musik und Programm von Karl Party stehen unter der GPL 3.0. Der <a href="https://github.com/tomi-w80/Karl.party" rel="noopener">Quellcode liegt auf GitHub</a>. Fotos in den Spielräumen stammen von den Mitspielenden.</p>` : missing);

const datenschutz = (o) => page('Datenschutz', `
<p>Kurz gesagt: Karl Party braucht kein Konto, setzt keine Cookies, zählt keine Besucher und zeigt keine Werbung. Namen und Fotos bleiben nur so lange auf dem Server, wie euer Raum besteht.</p>
<h2>Verantwortlich</h2>${complete(o) ? contact(o) : missing}

<h2>Was beim Spielen verarbeitet wird</h2>
<ul>
<li><b>Name und Farbe</b>, die du einträgst. Ein Spitzname genügt.</li>
<li><b>Dein Foto</b>, falls du eines aufnimmst oder auswählst. Das ist freiwillig, ohne Foto bekommst du ein gezeichnetes Gesicht. Dein Handy schneidet das Bild zu und verkleinert es, nur dieser Ausschnitt wird übertragen.</li>
<li><b>Spielverlauf</b>, also Züge, Taler, Kronen, Ergebnisse und Reaktionen.</li>
<li><b>Deine Zeichnungen</b> beim Montagsmaler. Sie werden verworfen, sobald das nächste Bild beginnt oder das Minispiel endet.</li>
<li><b>Ein zufälliger Schlüssel</b>, damit du nach einem Verbindungsabbruch deinen Platz wiederbekommst.</li>
</ul>
<p>Name, Foto, Zeichnungen und Spielverlauf sehen alle im selben Raum. Einige Minispiele wie „Wer ist das?“ spielen mit euren Fotos. Wer den Raumcode kennt, kann beitreten oder zuschauen. Gib ihn also nur an Leute weiter, die dein Foto sehen dürfen. Wer den Raum leitet, kann die Bilder der anderen ändern.</p>
<p>Diese Daten liegen nur im Arbeitsspeicher des Servers. Verlässt du den Raum über das Menü, wird dein Foto sofort gelöscht. Sind alle Verbindungen zum Raum beendet, wird er nach etwa 15 Minuten gelöscht. Ein Neustart des Servers löscht alles sofort. Die Browser der Mitspielenden können Fotos noch bis zu einer Stunde zwischenspeichern.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, denn ohne diese Daten kann das Spiel nicht laufen. Für dein Foto ist es deine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO. Du kannst sie jederzeit widerrufen: Tippe auf dein Bild und dann auf „Foto entfernen“. Bist du noch keine 16, frag bitte vorher deine Eltern, denn dann brauchst du ihr Einverständnis.</p>
<h3>Fotos von anderen</h3>
<p>Lade Bilder anderer Menschen nur hoch, wenn sie einverstanden sind. Bei Kindern entscheiden die Eltern.</p>

<h2>Was auf deinem Gerät gespeichert wird</h2>
<p>Im lokalen Speicher deines Browsers merkt sich Karl Party:</p>
<ul>
<li>Name, Farbe und Foto fürs nächste Mal</li>
<li>Raumcode und Schlüssel deines Platzes, bis du den Raum verlässt</li>
<li>Lautstärke von Musik und Effekten</li>
<li>den Spielstand eurer letzten angefangenen Partie, also Namen, Farben, Taler, Kronen, Items und Positionen aller, die mitspielen. Fotos sind nicht dabei. So könnt ihr später weiterspielen. Ist die Partie zu Ende, wird er gelöscht.</li>
<li>deine Statistik, Bestwerte und Erfolge</li>
</ul>
<p>Den Spielstand haben alle, die mitspielen, auf ihrem Gerät. Statistik und Erfolge gibt es nur auf deinem. Der Server bekommt den Spielstand erst, wenn du auf „Partie fortsetzen“ tippst. Das alles ist für die Funktionen nötig, die du nutzt (§ 25 Abs. 2 Nr. 2 TDDDG), und dient nicht dazu, dich wiederzuerkennen oder zu verfolgen. Du löschst es, indem du in deinem Browser die Websitedaten dieser Seite löschst.</p>

<h2>Kamera und Galerie</h2>
<p>Karl Party greift nicht selbst auf Kamera oder Galerie zu. Dein Handy öffnet sie, wenn du es antippst, und übergibt nur das Bild, das du auswählst.</p>

<h2>Aufruf der Seite</h2>
<p>Damit die Seite bei dir ankommt, verarbeitet der Server deine IP-Adresse und die üblichen Angaben deines Browsers. Das Spiel selbst schreibt darüber kein Protokoll.</p>
${o.logs ? paras(o.logs) : ''}
<p>Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und funktionierenden Angebot (Art. 6 Abs. 1 lit. f DSGVO).</p>

<h2>Keine Inhalte von Dritten</h2>
<p>Schriften, Grafiken und Programme kommen vom selben Server wie das Spiel. Beim Spielen werden keine Anfragen an andere Anbieter gestellt. Der Link zu GitHub (GitHub Inc., USA) ist ein normaler Link: Erst wenn du ihn antippst, verbindet sich dein Browser dorthin.</p>

<h2>E-Mail</h2>
<p>Wenn du uns schreibst, verwenden wir deine Adresse und deine Nachricht nur, um dir zu antworten (Art. 6 Abs. 1 lit. b oder f DSGVO). Wir löschen die E-Mail, wenn die Sache erledigt ist und keine Aufbewahrungspflicht besteht.</p>

<h2>Deine Rechte</h2>
<p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit (Art. 15 bis 20 DSGVO). Einwilligungen kannst du für die Zukunft widerrufen. Eine E-Mail an die Adresse oben genügt.</p>
<p><b>Widerspruch:</b> Soweit die Verarbeitung auf einem berechtigten Interesse beruht, kannst du ihr aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit widersprechen (Art. 21 DSGVO).</p>
<p>Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO)${o.behoerde ? `. Zuständig ist:</p><p>${lines(o.behoerde)}` : ', zum Beispiel an deinem Wohnort.'}</p>
${o.stand ? `<p class="stand">Stand: ${esc(o.stand)}</p>` : ''}`);

export const legalPages = (o = operator()) => new Map([['/impressum', impressum(o)], ['/datenschutz', datenschutz(o)]]);
