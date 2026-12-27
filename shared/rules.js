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
  curse: 3,
  rounds: { min: 4, max: 20 },
  prizes: [10, 5, 2, 0, 0, 0, 0, 0],
  teamPrize: 10,
  duel: 5,
};

/** Spielarten der Lobby. */
export const PLAY = {
  brett: { name: 'Brettspiel', text: 'Würfeln, Kronen sammeln und nach jeder Runde ein Minispiel.' },
  freunde: { name: 'Teams', text: 'Rot gegen Blau, nur Minispiele. Sind alle in einem Team, spielt ihr gemeinsam gegen Karl.' },
  frei: { name: 'Minispiele', text: 'Sucht euch aus, was ihr spielen wollt. Ganz ohne Brett.' },
};
export const LEVELS = ['Leicht', 'Normal', 'Schwer', 'Meister'];
export const TEAMS = { rot: { name: 'Rot', hex: '#ef3340' }, blau: { name: 'Blau', hex: '#2b6bf3' } };

/** Feldtypen: Farbe, Name, Erklärung und die Teamfarbe nach dem Zug („los“ = wird ausgelost). */
export const FIELDS = {
  start: { name: 'Start', hex: '#ffffff', team: 'blau', text: 'Hier beginnt die Reise. Bringt 3 Taler.' },
  plus: { name: 'Blaues Feld', hex: '#2b6bf3', team: 'blau', text: '3 Taler dazu.' },
  minus: { name: 'Rotes Feld', hex: '#ef3340', team: 'rot', text: '3 Taler weg.' },
  event: { name: 'Grünes Feld', hex: '#1fa84a', team: 'los', text: 'Hier passiert etwas, das es nur in dieser Welt gibt.' },
  item: { name: 'Item-Feld', hex: '#ff7a1a', team: 'los', text: 'Ein Item wird ausgelost.' },
  shop: { name: 'Verkaufsstand', hex: '#0fb5ae', team: 'blau', text: 'Einkaufen, auch im Vorbeigehen.' },
  warp: { name: 'Warp-Feld', hex: '#38bdf8', team: 'los', text: 'Du tauschst den Platz mit jemand anderem.' },
  glueck: { name: 'Glücksfeld', hex: '#ffc21a', team: 'blau', text: 'Etwas Gutes passiert.' },
  pech: { name: 'Pechfeld', hex: '#3d3553', team: 'rot', text: 'Etwas Dummes passiert.' },
  duell: { name: 'Duell-Feld', hex: '#f0439b', team: 'rot', text: 'Fordere jemanden zum Minispiel heraus. Es geht um 5 Taler.' },
  karl: { name: 'Karl-Feld', hex: '#9333ea', team: 'blau', text: 'Karl entscheidet. Das kann gut ausgehen.' },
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

// w: Gewicht bei der Verlosung (selten = klein), price: Preis am Verkaufsstand.
export const ITEMS = {
  pilz: { name: 'Pilz', text: '3 Felder weiter als gewürfelt.', price: 5, w: 16, bonus: 3 },
  goldpilz: { name: 'Goldener Pilz', text: '5 Felder weiter als gewürfelt.', price: 10, w: 8, bonus: 5 },
  doppel: { name: 'Doppelwürfel', text: 'Du würfelst zweimal.', price: 8, w: 14, dice: 2 },
  dreifach: { name: 'Dreifach­würfel', text: 'Du würfelst dreimal.', price: 15, w: 5, dice: 3 },
  tausch: { name: 'Warp-Item', text: 'Du tauschst den Platz mit jemandem deiner Wahl.', price: 12, w: 7, target: true },
  express: { name: 'Goldene Röhre', text: 'Bringt dich ein Feld vor die Krone.', price: 25, w: 2 },
  wunsch: { name: 'Wunschwürfel', text: 'Du suchst dir eine Zahl von 1 bis 10 aus.', price: 15, w: 5 },
  magnet: { name: 'Münzmagnet', text: 'Zieht jemandem 5 Taler aus der Tasche.', price: 8, w: 10, target: true, steal: 5 },
  schild: { name: 'Schutzschild', text: 'Wehrt von selbst das nächste Unglück ab.', price: 5, w: 13, passive: true },
  fluch: { name: 'Fluchwürfel', text: 'Jemand würfelt beim nächsten Mal nur 1 bis 3.', price: 7, w: 10, target: true },
  box: { name: 'Überraschungs\u00adbox', text: 'Da ist irgendein anderes Item drin.', price: 6, w: 6 },
  klau: { name: 'Langfinger', text: 'Klaut jemandem bis zu 8 Taler. Gibt es nicht zu kaufen.', price: 0, w: 4, target: true, steal: 8 },
};

export const REACTIONS = ['😂', '😱', '👏', '😭', '😈', '❤️'];

// kind: 'arena' läuft in Echtzeit auf dem Server, 'solo' läuft auf jedem Handy mit gleichem Startwert.
// score (nur solo): dir 'desc' = mehr ist besser, 'asc' = weniger ist besser.
// modes: f jeder gegen jeden · t Team gegen Team · o alle gegen einen · c gemeinsam gegen Karl.
// kind 'malen' ist der Montagsmaler: Der Server verrät das Wort nur denen, die zeichnen.
// btn: Beschriftung des Knopfs, unit: Einheit der Echtzeitspiele, min: so viele müssen mindestens mitspielen.
// bot: schwächstes und bestes Ergebnis der Computergegner, end: wann sie fertig sind ('t' = nach ihrer Zeit).
export const MINIGAMES = {
  // überall
  talerregen: { name: 'Talerregen', modes: 'fto', each: [18, 55], unit: 'taler', kind: 'arena', dur: 40, how: 'Sammle Taler ein. Große zählen fünf. Finger weg von den Bomben!', control: 'Ziehen zum Laufen' },
  kartoffel: { name: 'Heiße Kartoffel', modes: 'f', unit: 'leben', btn: 'Sprint', kind: 'arena', dur: 70, how: 'Berühre jemanden, um die Kartoffel loszuwerden. Wenn sie platzt, bist du raus.', control: 'Ziehen zum Laufen, Knopf zum Sprinten' },
  fahndung: { name: 'Fahndung', modes: 'fto', bot: [5, 19], kind: 'solo', dur: 35, how: 'Finde das gesuchte Gesicht in der Menge und tippe es an.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 60, unit: 'gefunden' } },
  punktlandung: { name: 'Punktlandung', modes: 'fto', bot: [250, 2850], end: 0.7, kind: 'solo', dur: 45, how: 'Stoppe die Uhr so genau wie möglich. Die Anzeige verschwindet nach zwei Sekunden.', control: 'Tippen', score: { dir: 'asc', min: 0, max: 9000, unit: 'daneben' } },
  weristdas: { name: 'Wer ist das?', modes: 'fto', bot: [130, 470], kind: 'solo', dur: 43, how: 'Eure Bilder werden langsam scharf. Tippe an, wer es ist. Je früher, desto mehr Punkte, aber du hast nur einen Versuch.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 600, unit: 'Punkte' } },
  // Schrebergarten
  rasenmaehen: { name: 'Rasen mähen', modes: 'fto', unit: 'prozent', btn: 'Vollgas', kind: 'arena', dur: 35, world: 'garten', how: 'Mähe den meisten Rasen in deiner Farbe. Übermähen ist erlaubt.', control: 'Ziehen zum Fahren, Knopf für Vollgas' },
  maulwurf: { name: 'Maulwurfalarm', modes: 'fto', bot: [10, 36], kind: 'solo', dur: 30, world: 'garten', how: 'Tippe auf alles, was aus dem Loch guckt. Nur Karl lässt du in Ruhe!', control: 'Tippen', score: { dir: 'desc', min: -60, max: 150, unit: 'Punkte' } },
  // Nordsee
  krabben: { name: 'Krabbenrennen', modes: 'fto', bot: [11000, 22000], end: 't', late: 50000, kind: 'solo', dur: 30, world: 'nordsee', how: 'Tippe abwechselnd links und rechts. Wer stolpert, verliert Zeit.', control: 'Links, rechts, links, rechts', score: { dir: 'asc', min: 0, max: 60000, unit: 'time' } },
  sandbank: { name: 'Sandbank gesucht', modes: 'f', unit: 'leben', btn: 'Rempeln', kind: 'arena', dur: 60, world: 'nordsee', how: 'Steh auf einer Sandbank, wenn die Welle kommt. Es werden immer weniger.', control: 'Ziehen zum Laufen, Knopf zum Rempeln' },
  // Burg
  kanonen: { name: 'Kanonenhagel', modes: 'fo', unit: 'leben', btn: 'Sprint', kind: 'arena', dur: 45, world: 'burg', how: 'Weiche den Kugeln aus. Der Schatten zeigt, wo sie einschlagen.', control: 'Ziehen zum Laufen, Knopf zum Sprinten' },
  turmbau: { name: 'Turmbau', modes: 'fto', bot: [4, 20], end: 0.75, kind: 'solo', dur: 40, world: 'burg', how: 'Lass die Steine genau übereinander fallen. Was übersteht, bricht ab.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 200, unit: 'Steine' } },
  // Alpen
  schubsen: { name: 'Schollen\u00adschubsen', modes: 'f', unit: 'leben', btn: 'Rempeln', kind: 'arena', dur: 50, world: 'alpen', how: 'Schubse die anderen von der Eisscholle. Sie wird immer kleiner.', control: 'Ziehen zum Laufen, Knopf zum Rempeln' },
  slalom: { name: 'Riesenslalom', modes: 'fto', bot: [27000, 39000], end: 't', late: 80000, kind: 'solo', dur: 45, world: 'alpen', how: 'Fahr durch alle Tore. Jedes verpasste kostet zwei Sekunden.', control: 'Links oder rechts halten', score: { dir: 'asc', min: 0, max: 90000, unit: 'time' } },
  // Weltraum
  rakete: { name: 'Raketenflug', modes: 'fto', bot: [4, 18], kind: 'solo', dur: 40, world: 'weltraum', how: 'Tippe für Schub und flieg durch die Lücken. Ein Crash kostet Zeit.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 80, unit: 'Lücken' } },
  funkspruch: { name: 'Funkspruch', modes: 'fto', bot: [3, 10], end: 0.8, kind: 'solo', dur: 50, world: 'weltraum', how: 'Merk dir die Folge der Signale und tippe sie nach. Sie wird immer länger.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 40, unit: 'Signale' } },
  // Geisterschloss
  lichtaus: { name: 'Licht aus', modes: 'ft', unit: 'punkte', btn: 'Licht!', kind: 'arena', dur: 50, world: 'geister', how: 'Es ist stockdunkel! Mit dem Knopf blitzt deine Taschenlampe kurz auf. Wen du damit erwischst, der bringt dir einen Punkt.', control: 'Ziehen zum Laufen, Knopf für die Taschenlampe' },
  geisterfoto: { name: 'Geisterfoto', modes: 'fto', bot: [22, 62], kind: 'solo', dur: 40, world: 'geister', how: 'Drück ab, wenn der Geist hell leuchtet und mitten im Sucher schwebt. Du hast acht Bilder. Karl im Nachthemd kostet Punkte!', control: 'Tippen', score: { dir: 'desc', min: -40, max: 80, unit: 'Punkte' } },
  // Jahrmarkt
  autoscooter: { name: 'Autoscooter', modes: 'ft', unit: 'punkte', btn: 'Vollgas', kind: 'arena', dur: 45, world: 'jahrmarkt', how: 'Ramme die anderen! Wer mit mehr Schwung trifft, bekommt den Punkt. Mit Vollgas gibt es zwei.', control: 'Ziehen zum Fahren, Knopf für Vollgas' },
  dosenwerfen: { name: 'Dosenwerfen', modes: 'fto', bot: [14, 48], kind: 'solo', dur: 40, world: 'jahrmarkt', how: 'Wirf die Dosen um. Je weiter du wischst, desto höher fliegt der Ball. Goldene zählen drei, alle auf einmal gibt fünf extra.', control: 'Nach oben wischen', score: { dir: 'desc', min: 0, max: 300, unit: 'Punkte' } },
  // überall, jeder gegen jeden oder Team gegen Team
  reaktion: { name: 'Reaktionstest', kind: 'solo', modes: 'fto', dur: 40, bot: [290, 620], end: 0.75, how: 'Tippe, sobald das Licht grün wird. Fünf Versuche zählen. Bei Gelb und Blau bleibst du ruhig!', control: 'Tippen', score: { dir: 'asc', min: 0, max: 2000, unit: 'ms' } },
  hindernis: { name: 'Hindernis\u00adrennen', kind: 'solo', modes: 'fto', dur: 45, bot: [21000, 32000], end: 't', late: 80000, how: 'Spring über Kisten und Pfützen. Wer stolpert, verliert Zeit. Lange drücken heißt höher springen.', control: 'Tippen oder halten', score: { dir: 'asc', min: 0, max: 90000, unit: 'time' } },
  gedaechtnis: { name: 'Gedächtnis\u00adspiel', kind: 'solo', modes: 'fto', dur: 50, bot: [5, 14], how: 'Finde die Paare. Ist das Feld leer, kommt ein neues.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 60, unit: 'Paare' } },
  seilziehen: { name: 'Seilziehen', kind: 'arena', modes: 'to', dur: 35, unit: 'zug', btn: 'Zieh!', how: 'Zieht genau dann, wenn sich die Ringe treffen. Wer zu früh drückt, rutscht weg.', control: 'Knopf im Takt drücken' },
  farben: { name: 'Farbenspiel', kind: 'arena', modes: 'f', dur: 60, unit: 'leben', btn: 'Sprint', how: 'Lauf auf die angesagte Farbe. Alle anderen Platten fallen gleich weg.', control: 'Ziehen zum Laufen, Knopf zum Sprinten' },
  balance: { name: 'Balance-Spiel', kind: 'solo', modes: 'fto', dur: 40, bot: [90, 380], how: 'Halte den Tellerstapel gerade. Der Wind wird immer stärker. Fällt er um, fängst du neu an.', control: 'Links oder rechts halten', score: { dir: 'desc', min: 0, max: 420, unit: 'Punkte' } },
  ballon: { name: 'Ballonplatzen', kind: 'solo', modes: 'fto', dur: 35, bot: [22, 58], how: 'Lass die Ballons platzen. Kleine zählen mehr. Die schwarzen mit Zündschnur kosten fünf.', control: 'Tippen', score: { dir: 'desc', min: -50, max: 220, unit: 'Punkte' } },
  plattform: { name: 'Plattform-Springen', kind: 'solo', modes: 'fto', dur: 45, bot: [60, 190], how: 'Hüpf von Brett zu Brett nach oben. Rissige Bretter halten nur einmal.', control: 'Links oder rechts halten', score: { dir: 'desc', min: 0, max: 500, unit: 'Meter' } },
  rhythmus: { name: 'Rhythmusspiel', kind: 'solo', modes: 'fto', dur: 38, bot: [85, 215], how: 'Tippe die Spur an, wenn die Note auf der Linie ist. Lange Serien geben mehr Punkte.', control: 'Drei Spuren tippen', score: { dir: 'desc', min: 0, max: 400, unit: 'Punkte' } },
  eisschollen: { name: 'Eisschollen-Springen', kind: 'solo', modes: 'fto', dur: 40, bot: [9, 27], how: 'Spring von Scholle zu Scholle über den Fluss. Wer ins Wasser fällt, rutscht drei Reihen zurück.', control: 'Tippen zum Springen', score: { dir: 'desc', min: 0, max: 90, unit: 'Schollen' } },
  // überall, gemeinsam
  truhe: { name: 'Die Schatztruhe', kind: 'arena', modes: 'c', dur: 50, unit: 'coop', goal: 10, one: 'Schloss', what: 'Schlösser', how: 'Auf jeder Platte muss jemand stehen, und zwar gleichzeitig. Dann springt ein Schloss auf. Schafft ihr zehn?', control: 'Ziehen zum Laufen' },
  transport: { name: 'Das dicke Ei', kind: 'arena', modes: 'ct', dur: 55, unit: 'coop', goal: 4, one: 'Ei im Nest', what: 'Eier im Nest', how: 'Schiebt das Ei um die Felsen herum ins Nest. Zu zweit geht es viel leichter.', control: 'Ziehen zum Schieben' },
  parcours: { name: 'Einer hält die Tür', kind: 'arena', modes: 'c', dur: 60, unit: 'ziel', goal: 1, how: 'Ein Tor bleibt nur offen, solange jemand auf der Platte steht. Helft euch, bis alle oben im Ziel sind.', control: 'Ziehen zum Laufen' },
  lotse: { name: 'Der Lotse', kind: 'arena', modes: 't', min: 4, dur: 60, unit: 'wege', how: 'Der Lotse schwebt und sieht die Fallen. Die anderen laufen ihm nach. Oben angekommen, wird getauscht.', control: 'Ziehen zum Laufen', roles: true },
  verteidigen: { name: 'Schloss verteidigen', kind: 'arena', modes: 'c', dur: 50, unit: 'tor', goal: 1, btn: 'Rempeln', how: 'Die Blechritter wollen zum Tor. Rempelt sie um, bevor sie unten ankommen. Dicke brauchen mehrere Stöße.', control: 'Ziehen zum Laufen, Knopf zum Rempeln' },
  // Schrebergarten
  karotten: { name: 'Karotten-Ernte', kind: 'arena', modes: 'fto', each: [16, 42], dur: 40, world: 'garten', unit: 'punkte', btn: 'Zupfen', how: 'Stell dich zu einer Karotte und zieh sie mit dem Knopf heraus. Goldene sitzen fester, zählen aber drei.', control: 'Ziehen zum Laufen, Knopf zum Zupfen' },
  maeherrennen: { name: 'Rasenmäher-Rennen', kind: 'arena', modes: 'fto', each: [4.4, 6.2], dur: 45, world: 'garten', unit: 'runden', btn: 'Vollgas', how: 'Fahr im Uhrzeigersinn um das Beet. Gelbe Pfeile machen schnell, Matsch bremst.', control: 'Ziehen zum Fahren, Knopf für Vollgas' },
  blumen: { name: 'Blumen richtig gießen', kind: 'solo', modes: 'fto', dur: 40, world: 'garten', bot: [35, 95], how: 'Halte den Finger auf einen Topf, bis das Wasser zwischen den Strichen steht. Zu viel ist auch nicht gut.', control: 'Halten und loslassen', score: { dir: 'desc', min: 0, max: 200, unit: 'Punkte' } },
  kaninchen: { name: 'Kaninchen fangen', kind: 'arena', modes: 'fto', each: [7, 26], dur: 40, world: 'garten', unit: 'punkte', btn: 'Sprint', how: 'Die Kaninchen hauen ab, sobald du kommst. Treib sie in die Ecke! Das goldene zählt drei.', control: 'Ziehen zum Laufen, Knopf zum Sprinten' },
  obst: { name: 'Obst sammeln', kind: 'arena', modes: 'fto', each: [12, 32], dur: 45, world: 'garten', unit: 'punkte', btn: 'Rempeln', how: 'Trag das Obst in deinen Korb. Drei Stück passen in die Arme, machen dich aber langsam. Gerempelte lassen fallen.', control: 'Ziehen zum Laufen, Knopf zum Rempeln' },
  schnecken: { name: 'Schneckenrennen', kind: 'solo', modes: 'fto', dur: 45, world: 'garten', bot: [21000, 32000], end: 't', late: 80000, how: 'Halten zum Kriechen. Wird die Schnecke zu warm, verkriecht sie sich im Haus. Lass sie rechtzeitig verschnaufen.', control: 'Halten und loslassen', score: { dir: 'asc', min: 0, max: 90000, unit: 'time' } },
  schlauch: { name: 'Gartenschlauch-Duell', kind: 'arena', modes: 'ft', dur: 45, world: 'garten', unit: 'punkte', btn: 'Spritz!', how: 'Spritz die anderen nass. Der Strahl geht dahin, wohin du läufst.', control: 'Ziehen zum Laufen, Knopf zum Spritzen' },
  unkraut: { name: 'Unkraut entfernen', kind: 'solo', modes: 'fto', dur: 35, world: 'garten', bot: [16, 42], how: 'Wisch das Unkraut nach oben heraus. Die Blumen bleiben stehen!', control: 'Nach oben wischen', score: { dir: 'desc', min: -40, max: 160, unit: 'Punkte' } },
  // Karl-Orbit
  planetenrennen: { name: 'Planeten-Rennen', kind: 'solo', modes: 'fto', dur: 45, world: 'weltraum', bot: [6, 20], how: 'Du kreist um einen Planeten. Tippe im richtigen Moment und flieg zum nächsten.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 90, unit: 'Planeten' } },
  meteoriten: { name: 'Meteoriten ausweichen', kind: 'arena', modes: 'f', dur: 50, world: 'weltraum', unit: 'leben', btn: 'Schub', how: 'Meteoriten fliegen von allen Seiten herein. Lass dich nicht erwischen.', control: 'Ziehen zum Laufen, Knopf für Schub' },
  raketenstart: { name: 'Raketen starten', kind: 'solo', modes: 'fto', dur: 45, world: 'weltraum', bot: [130, 400], end: 0.8, how: 'Halte zum Tanken und lass genau im grünen Bereich los. Läuft der Tank über, bleibt sie am Boden. Fünf Raketen!', control: 'Halten und loslassen', score: { dir: 'desc', min: 0, max: 500, unit: 'Punkte' } },
  schatzsuche: { name: 'Weltraum-Schatzsuche', kind: 'arena', modes: 'fto', each: [6, 14], dur: 50, world: 'weltraum', unit: 'punkte', btn: 'Graben', how: 'Dein Funkgerät schlägt aus, wenn ein Schatz in der Nähe liegt. Grab an der richtigen Stelle!', control: 'Ziehen zum Laufen, Knopf zum Graben' },
  planetenordnen: { name: 'Planeten zuordnen', kind: 'solo', modes: 'fto', dur: 45, world: 'weltraum', bot: [6, 20], how: 'Tippe die Planeten in der richtigen Reihenfolge an: mal nach Größe, mal nach Abstand zur Sonne.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 90, unit: 'richtig' } },
  schwerelos: { name: 'Schwerelosigkeits-Parcours', kind: 'solo', modes: 'fto', dur: 45, world: 'weltraum', bot: [8, 26], how: 'Tippe irgendwohin, und dein Rucksack schiebt dich dorthin. Flieg durch die Ringe. Bremsen musst du selbst!', control: 'Tippen oder halten', score: { dir: 'desc', min: 0, max: 90, unit: 'Ringe' } },
  aliens: { name: 'Außerirdische fangen', kind: 'arena', modes: 'fto', each: [4, 17], dur: 45, world: 'weltraum', unit: 'punkte', btn: 'Schub', how: 'Fang nur Außerirdische in der angesagten Farbe. Die falschen kosten einen Punkt.', control: 'Ziehen zum Laufen, Knopf für Schub' },
  satelliten: { name: 'Satelliten reparieren', kind: 'solo', modes: 'fto', dur: 45, world: 'weltraum', bot: [12, 38], how: 'Verbinde die Kabel mit den gleichen Farben. Ist alles dran, kommt der nächste Satellit.', control: 'Ziehen', score: { dir: 'desc', min: 0, max: 100, unit: 'Kabel' } },
  // Burg Karlstein
  kronenjagd: { name: 'Kronenjagd', kind: 'arena', modes: 'fto', dur: 45, world: 'burg', unit: 'sek', btn: 'Rempeln', how: 'Schnapp dir die Krone und halte sie fest. Wer dich berührt, nimmt sie dir weg.', control: 'Ziehen zum Laufen, Knopf zum Rempeln' },
  ritter: { name: 'Ritterturnier', kind: 'solo', modes: 'fto', dur: 45, world: 'burg', bot: [160, 420], end: 0.85, how: 'Die Lanze schwankt. Tippe, wenn die Spitze auf die Mitte des Schilds zeigt. Sechs Durchgänge.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 600, unit: 'Punkte' } },
  schatzkammer: { name: 'Schatzkammer öffnen', kind: 'solo', modes: 'fto', dur: 45, world: 'burg', bot: [3, 9], how: 'Dreh das Rad langsam. Wird das Ticken schneller, bist du nah dran. Bleib stehen, bis es klickt.', control: 'Im Kreis ziehen', score: { dir: 'desc', min: 0, max: 60, unit: 'Riegel' } },
  labyrinth: { name: 'Schloss-Labyrinth', kind: 'solo', modes: 'fto', dur: 50, world: 'burg', bot: [14000, 38000], end: 't', late: 80000, how: 'Finde den Weg zur Krone. Wisch in die Richtung, in die du laufen willst.', control: 'Wischen', score: { dir: 'asc', min: 0, max: 90000, unit: 'time' } },
  burgturm: { name: 'Burgturm erklimmen', kind: 'solo', modes: 'fto', dur: 35, world: 'burg', bot: [28, 74], how: 'Tippe immer den hellen Stein in der untersten Reihe an. Lose Steine lassen dich abrutschen.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 220, unit: 'Steine' } },
  wettrennen: { name: 'Königliches Wettrennen', kind: 'solo', modes: 'fto', dur: 45, world: 'burg', bot: [25000, 35000], end: 't', late: 80000, how: 'Wechsle die Spur. Möhren machen dein Pferd schneller, Heuballen und Pfützen bremsen.', control: 'Links oder rechts tippen', score: { dir: 'asc', min: 0, max: 90000, unit: 'time' } },
  goldmuenzen: { name: 'Goldmünzen sammeln', kind: 'arena', modes: 'fto', each: [14, 48], dur: 40, world: 'burg', unit: 'taler', btn: 'Sprint', how: 'Sammle die Münzen vom Boden. Lass dich nicht von den Wachen schnappen, sonst sind fünf weg.', control: 'Ziehen zum Laufen, Knopf zum Sprinten' },
  // Dino-Vulkan
  lava: { name: 'Der Boden ist Lava', kind: 'arena', modes: 'f', dur: 60, world: 'dino', unit: 'leben', btn: 'Hopser', how: 'Jede Platte bröckelt, sobald du draufstehst. Mit dem Knopf hüpfst du über Lücken. Nach einer Weile tauchen Platten wieder auf.', control: 'Ziehen zum Laufen, Knopf zum Hüpfen' },
  eierlauf: { name: 'Eierlauf', kind: 'solo', modes: 'fto', dur: 40, world: 'dino', bot: [50, 185], how: 'Führ den Löffel mit dem Finger den Weg entlang. Ruckelst du zu sehr, rollt das Dino-Ei herunter.', control: 'Ruhig ziehen', score: { dir: 'desc', min: 0, max: 400, unit: 'Meter' } },
  // überall, mit eigenem Ablauf
  montagsmaler: { name: 'Montagsmaler', kind: 'malen', modes: 'ftc', min: { f: 3, t: 4 }, dur: 120, unit: 'punkte', goal: 4, what: 'Bilder erraten', how: 'Einer zeichnet, die anderen raten. Wer schnell ist, bekommt mehr Punkte, und wer gut zeichnet, auch. Buchstaben und Zahlen gelten nicht.', control: 'Zeichnen oder auf das richtige Wort tippen' },
  // Karls Riesenküche
  pfannkuchen: { name: 'Pfannkuchen wenden', kind: 'solo', modes: 'fto', dur: 40, world: 'kueche', bot: [55, 165], how: 'Wisch nach oben, sobald der Rand goldbraun ist. Zweimal wenden, dann ist er fertig. Zu früh ist er blass, zu spät verbrannt.', control: 'Nach oben wischen', score: { dir: 'desc', min: 0, max: 320, unit: 'Punkte' } },
  burger: { name: 'Burger bauen', kind: 'solo', modes: 'fto', dur: 50, world: 'kueche', bot: [8, 32], how: 'Merk dir die Bestellung und stapel sie von unten nach oben. Jede richtige Bestellung wird länger.', control: 'Tippen', score: { dir: 'desc', min: 0, max: 140, unit: 'Zutaten' } },
};

/** Stifte beim Montagsmaler. Die Nummer 8 ist der Radierer. */
export const STIFTE = [['Schwarz', '#1e1147'], ['Rot', '#ef3340'], ['Orange', '#ff7a1a'], ['Gelb', '#ffc21a'], ['Grün', '#1fa84a'], ['Blau', '#2b6bf3'], ['Braun', '#8a4a2a'], ['Rosa', '#f58ab0'], ['Radierer', '#ffffff']];
/** Plattenfarben im Farbenspiel. */
export const FARBEN = [['Rot', '#ef3340'], ['Blau', '#2b6bf3'], ['Gelb', '#ffc21a'], ['Grün', '#1fa84a'], ['Lila', '#9333ea']];
/** Taschenlampe in „Licht aus“: Reichweite und halber Öffnungswinkel. */
export const BEAM = { r: 4.4, half: 0.42 };

export const gamesForWorld = (worldId) => Object.keys(MINIGAMES).filter((id) => !MINIGAMES[id].world || MINIGAMES[id].world === worldId);

/** Punktespiele gehen auch gemeinsam: Dann zählt die Summe aller. */
const summed = (g) => g.modes.includes('t') && (g.kind === 'solo' ? g.score.dir === 'desc' : !!g.each);
export function playable(id, mode, n) {
  const g = MINIGAMES[id];
  if (n < ((typeof g.min === 'object' ? g.min[mode] : g.min) ?? 2)) return false;
  return mode === 'c' ? g.modes.includes('c') || summed(g) : mode === 'o' ? n > 2 && g.modes.includes('o') : g.modes.includes(mode);
}
/** Gemeinsames Ziel: bei Punktespielen etwa das, was n ordentliche Spieler zusammen schaffen. */
export function togetherGoal(id, n, level = 1) {
  const g = MINIGAMES[id];
  if (g.modes.includes('c')) return g.goal;
  const [a, b] = g.bot ?? g.each, v = n * (a + (b - a) * (0.3 + level * 0.09));
  return v > 40 ? Math.round(v / 5) * 5 : Math.round(v);
}

/** Teamfarben → Spielmodus. Alle gleich oder nur zwei Leute: jeder gegen jeden. */
export function modeFor(teams) {
  const list = Object.values(teams), rot = list.filter((t) => t === 'rot').length, blau = list.length - rot;
  if (list.length < 3 || !rot || !blau) return 'f';
  return Math.min(rot, blau) === 1 ? 'o' : 't';
}
export function modeName(mode, teams = {}) {
  if (mode === 'c') return 'Alle gemeinsam';
  const list = Object.values(teams), rot = list.filter((t) => t === 'rot').length, blau = list.length - rot;
  return mode === 'f' ? 'Jeder gegen jeden' : `${Math.max(rot, blau)} gegen ${Math.min(rot, blau)}`;
}

const zahl = (n) => String(n).replace('.', ',').replace('-', '−');
const plain = (n, one, many) => (n === 1 ? `1 ${one}` : `${zahl(n)} ${many}`);
const komma = (v, d) => v.toFixed(d).replace('.', ',');
const ONE = { Punkte: 'Punkt', Steine: 'Stein', Signale: 'Signal', Lücken: 'Lücke', Paare: 'Paar', Schollen: 'Scholle', Planeten: 'Planet', Ringe: 'Ring', Kabel: 'Kabel', Riegel: 'Riegel', Meter: 'Meter', Zutaten: 'Zutat' };
export function formatScore(gameId, s) {
  const g = MINIGAMES[gameId];
  if (s === null || s === undefined) return 'nicht dabei';
  if (g.kind === 'solo') {
    const u = g.score.unit;
    if (u === 'time') return s >= (g.late ?? 80000) ? 'nicht im Ziel' : `${komma(s / 1000, 2)} s`;
    if (u === 'daneben') return `${komma(s / 1000, 2)} s daneben`;
    if (u === 'ms') return s >= 2000 ? 'verschlafen' : `${s} ms im Schnitt`;
    return ONE[u] ? plain(s, ONE[u], u) : `${zahl(s)} ${u}`;
  }
  switch (g.unit) {
    case 'taler': return plain(s, 'Taler', 'Taler');
    case 'punkte': return plain(s, 'Punkt', 'Punkte');
    case 'prozent': return `${zahl(s)} % gemäht`;
    case 'sek': return `${komma(s, 1)} s gehalten`;
    case 'runden': return `${komma(s, 1)} Runden`;
    case 'wege': return plain(Math.floor(s), 'Weg geschafft', 'Wege geschafft');
    case 'zug': return s > 50 ? 'gewonnen' : s < 50 ? 'umgezogen' : 'gleichauf';
    case 'coop': return s === 1 ? `1 ${g.one}` : `${komma(s, s % 1 ? 1 : 0)} ${g.what}`;
    case 'ziel': return s >= 1 ? 'alle im Ziel' : `${Math.round(s * 100)} % im Ziel`;
    case 'tor': return s > 0 ? `Tor steht noch (${s} von 10)` : 'Tor gefallen';
    default: return s >= g.dur ? 'überlebt' : `${komma(s, 1)} s überlebt`;
  }
}

/** Wertung für Teams: Es zählt der Durchschnitt, damit auch drei gegen einen fair ist. */
export function teamScores(gameId, scores, teams) {
  const g = MINIGAMES[gameId], asc = g.score?.dir === 'asc', none = asc ? g.score.max : g.score?.min ?? 0, out = {};
  for (const t of ['rot', 'blau']) {
    const list = Object.keys(scores).filter((p) => teams[p] === t).map((p) => (g.unit === 'leben' ? Math.min(scores[p] ?? none, g.dur) : scores[p] ?? none)); // wer überlebt, zählt mit der vollen Zeit
    if (list.length) out[t] = list.reduce((a, b) => a + b, 0) / list.length;
  }
  return out;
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
