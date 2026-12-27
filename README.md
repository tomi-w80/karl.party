# Karl Party

Ein Party-Brettspiel für den Browser. Jeder spielt auf dem eigenen Handy, ohne App und ohne Konto. Ihr würfelt euch über ein 3D-Spielbrett, kauft bei Karl Kronen und tretet nach jeder Runde in einem Minispiel an.

- 2 bis 8 Mitspieler, freie Plätze übernimmt auf Wunsch der Computer
- 9 Welten mit eigenem Spielbrett, eigenen Ereignissen und eigenem Verkaufsstand
- 62 Minispiele: jeder gegen jeden, Team gegen Team, alle gegen einen oder gemeinsam gegen Karl
- 12 Items, elf Feldtypen und Computergegner in vier Stärken
- Drei Spielarten: Brettspiel, Teams und freie Minispiele zum Üben
- Spielstand, Statistik und Erfolge auf dem eigenen Gerät
- Spielfiguren mit euren Fotos: Selfie, Bild aus der Galerie oder gezeichnetes Gesicht
- Zuschauer-Ansicht für den Fernseher

![Startseite, Spielbrett, Minispiel und Siegerehrung](docs/screenshots.png)

## Auf dem eigenen Server starten

Du brauchst Docker mit dem Compose-Plugin.

```bash
git clone https://github.com/tomi-w80/Karl.party.git
cd Karl.party
docker compose up -d
```

Docker lädt dabei das fertige Image `ghcr.io/tomi-w80/karl.party`, das GitHub nach jeder Änderung baut. Das Spiel läuft dann auf `http://DEIN-SERVER:3000`. Einen anderen Port wählst du so:

```bash
KARL_PORT=8080 docker compose up -d
```

Damit der Port auch später gilt, trägst du `KARL_PORT=8080` in die Datei `.env` ein (Vorlage: `.env.example`).

### Updates kommen von selbst

Zusammen mit dem Spiel startet [Watchtower](https://github.com/nicholas-fedor/watchtower). Es sieht jede Stunde nach, ob es ein neues Image gibt, und startet Karl Party damit neu.

- Solange ein Raum offen ist, wartet das Update bis zur nächsten Stunde. Laufende Partien werden also nicht unterbrochen.
- Watchtower fasst nur Karl Party an, keine anderen Container auf deinem Server.
- Es braucht Docker ab Version 24 und Zugriff auf den Docker-Socket. Damit hat es weitgehende Rechte auf dem Server. Wer das nicht möchte, startet mit `docker compose up -d karl-party` nur das Spiel und aktualisiert von Hand: `docker compose pull && docker compose up -d karl-party`.
- Ändert sich `docker-compose.yml` selbst, brauchst du einmal `git pull && docker compose up -d`.

Was Watchtower zuletzt getan hat, zeigt `docker logs karl-party-watchtower`.

### Selbst bauen

Mit eigenen Änderungen am Quellcode baust du das Image auf dem Server. Watchtower lässt es dann in Ruhe:

```bash
docker compose -f docker-compose.yml -f docker-compose.bauen.yml up -d --build karl-party
```

### Hinter einem Reverse Proxy

Für eine eigene Adresse mit HTTPS leitest du sie auf Port 3000 weiter. Der Proxy muss **WebSockets** durchlassen, sonst bleibt das Spiel auf der Startseite stehen.

Caddy (kann WebSockets von allein):

```
party.example.de {
    reverse_proxy localhost:3000
}
```

nginx:

```nginx
location / {
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 1h;
}
```

Im Nginx Proxy Manager schaltest du beim Host „Websockets Support“ ein.

Selfies funktionieren auch ohne HTTPS, weil das Handy seine eigene Kamera-App öffnet. Mit HTTPS bleibt zusätzlich der Bildschirm während der Partie an.

### Einstellungen

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `KARL_PORT` | `3000` | Port auf dem Server (nur Docker Compose) |
| `PORT` | `3000` | Port, auf dem der Node-Server lauscht |
| `MAX_ROOMS` | `100` | So viele Räume dürfen gleichzeitig offen sein |

### Impressum und Datenschutz

Die Seiten `/impressum` und `/datenschutz` sind fertig und von der Startseite verlinkt. Deine Angaben stehen nicht im Repo, sondern in einer Datei `.env` neben der `docker-compose.yml`:

```bash
cp .env.example .env
nano .env
docker compose up -d
```

Der Datenschutztext beschreibt, was dieses Programm tut. Änderst du das Programm oder speichert dein Server mehr, passe `server/legal.js` oder die `.env` an.

## So wird gespielt

1. Einer öffnet einen Raum. Die anderen scannen den QR-Code oder geben den vierstelligen Code ein.
2. Wer den Raum geöffnet hat, sucht Welt, Spielart, Rundenzahl (4 bis 20) und die Stärke der Computergegner aus.
3. Reihum wird gewürfelt, vorher darfst du ein Item einsetzen. Wer an Karl vorbeikommt, kann für 20 Taler eine Krone kaufen. Danach zieht Karl um.
4. Nach jeder Runde wird ein Minispiel ausgelost. Der erste Platz bringt 10 Taler, der zweite 5, der dritte 2. Im Team bekommt jeder Sieger 10.
5. Am Ende vergibt Karl Ehrenkronen. Die meisten Kronen gewinnen, bei Gleichstand zählen die Taler.

**Rot oder Blau:** Das Feld, auf dem du landest, bestimmt deine Farbe. Auf grünen Feldern, Item- und Warp-Feldern wird sie ausgelost. Die Farben entscheiden, wie das Minispiel läuft: zwei gegen zwei, drei gegen einen, oder bei lauter gleichen Farben jeder gegen jeden.

**Spielarten:** Beim Brettspiel geht es um Kronen. Bei „Teams“ spielt Rot gegen Blau eine Reihe von Minispielen, sind alle in einem Team, geht es gemeinsam gegen Karl. Unter „Minispiele“ sucht ihr euch einzelne Spiele aus, das geht über „Üben“ auch allein.

**Später weiterspielen:** Jedes Handy merkt sich den Stand vom Beginn der letzten Runde. Auf der Startseite steht dann „Partie fortsetzen“. Die anderen treten mit dem neuen Code bei und nehmen ihren alten Platz.

**Fotos tauschen:** Tippe in der Lobby auf dein Gesicht oder während der Partie auf deine Anzeige oben. Wer den Raum leitet, kann auch die Bilder der anderen ändern, auch die der Computergegner.

**Fernseher:** Öffne `http://DEIN-SERVER:3000/CODE?tv` (mit eurem Raumcode), um nur zuzuschauen.

**Funkloch:** Verbindung weg oder Seite neu geladen? Das Spiel bringt dich an deinen Platz zurück. So lange spielt der Computer für dich.

## Felder

| Feld | Was passiert |
| --- | --- |
| Blau | 3 Taler dazu |
| Rot | 3 Taler weg |
| Grün | Das Ereignis der jeweiligen Welt |
| Item | Ein Item wird ausgelost, seltene kommen seltener |
| Verkaufsstand | Einkaufen, auch im Vorbeigehen. Das Angebot wechselt, manches gibt es zum halben Preis |
| Warp | Du tauschst den Platz mit jemand anderem |
| Glück | Etwas Gutes passiert |
| Pech | Etwas Dummes passiert, ein Schutzschild hilft |
| Duell | Minispiel gegen jemanden deiner Wahl um 5 Taler |
| Karl | Karl entscheidet |

## Items

Jeder trägt höchstens drei Items.

| Item | Wirkung | Preis |
| --- | --- | --- |
| Pilz | 3 Felder weiter als gewürfelt | 5 |
| Goldener Pilz | 5 Felder weiter als gewürfelt | 10 |
| Doppelwürfel | Zweimal würfeln | 8 |
| Dreifachwürfel | Dreimal würfeln | 15 |
| Warp-Item | Platz mit jemandem deiner Wahl tauschen | 12 |
| Goldene Röhre | Ein Feld vor die Krone | 25 |
| Wunschwürfel | Zahl von 1 bis 10 aussuchen | 15 |
| Münzmagnet | 5 Taler von jemand anderem | 8 |
| Schutzschild | Wehrt das nächste Unglück ab | 5 |
| Fluchwürfel | Jemand würfelt beim nächsten Mal nur 1 bis 3 | 7 |
| Überraschungsbox | Irgendein anderes Item | 6 |
| Langfinger | Klaut bis zu 8 Taler | nicht zu kaufen |

## Welten

| Welt | Besonderheit | Eigene Minispiele |
| --- | --- | --- |
| Schrebergarten | Der Maulwurf zieht dich zu einem anderen Loch | Rasen mähen, Maulwurfalarm, Karotten-Ernte, Rasenmäher-Rennen, Blumen richtig gießen, Kaninchen fangen, Obst sammeln, Schneckenrennen, Gartenschlauch-Duell, Unkraut entfernen |
| Nordseeinsel | Alle drei Runden sperrt die Flut den Wattweg, dazu Flaschenpost | Krabbenrennen, Sandbank gesucht |
| Burg Karlstein | Katapult, und die Zugbrücke kostet Zoll | Kanonenhagel, Turmbau, Kronenjagd, Ritterturnier, Schatzkammer öffnen, Schloss-Labyrinth, Burgturm erklimmen, Königliches Wettrennen, Goldmünzen sammeln |
| Karlspitze | Eine Lawine spült alle ins Tal, die weit oben stehen | Schollenschubsen, Riesenslalom |
| Karl-Orbit | Das Wurmloch tauscht dich mit jemand anderem | Raketenflug, Funkspruch, Planeten-Rennen, Meteoriten ausweichen, Raketen starten, Weltraum-Schatzsuche, Planeten zuordnen, Schwerelosigkeits-Parcours, Außerirdische fangen, Satelliten reparieren |
| Karls Jahrmarkt | Die Achterbahn fährt dich ein Stück weiter, am Glücksrad gewinnst oder verlierst du Taler | Autoscooter, Dosenwerfen |
| Geisterschloss | Ein Gespenst klaut jemandem Taler und bringt sie jemand anderem, zwei Geheimgänge öffnen und schließen sich im Wechsel | Licht aus, Geisterfoto |
| Dino-Vulkan | Der Vulkan bricht aus und sperrt Felder mit Lava, der Flugsaurier trägt dich fort | Der Boden ist Lava, Eierlauf |
| Karls Riesenküche | Der Toaster schleudert dich über das Brett: goldbraun näher zu Karl, verbrannt irgendwohin | Pfannkuchen wenden, Burger bauen |

Überall dabei: Montagsmaler, Talerregen, Heiße Kartoffel, Fahndung, Punktlandung, „Wer ist das?“ mit euren eigenen Fotos, Reaktionstest, Hindernisrennen, Gedächtnisspiel, Seilziehen, Farbenspiel, Balance-Spiel, Ballonplatzen, Plattform-Springen, Rhythmusspiel, Eisschollen-Springen, Die Schatztruhe, Das dicke Ei, Einer hält die Tür, Der Lotse und Schloss verteidigen.

## Datenschutz

Räume, Namen und Fotos liegen nur im Arbeitsspeicher des Servers. Sind alle weg, werden sie nach 15 Minuten gelöscht, ein Neustart löscht sie sofort. Name und Foto merkt sich zusätzlich das eigene Handy fürs nächste Mal, ebenso Spielstand (ohne Fotos), Statistik, Erfolge und Lautstärke. Es gibt keine Datenbank, kein Tracking und keine Anfragen an fremde Server.

Ein Neustart des Containers beendet deshalb auch laufende Partien. Mit „Partie fortsetzen“ geht es danach weiter.

## Entwickeln

Node.js 20 oder neuer, kein Build-Schritt:

```bash
npm install
npm run dev     # http://localhost:3000, startet bei Änderungen am Server neu
npm test
```

Ein bestimmtes Minispiel nach jeder Runde: `KARL_MINIGAME=slalom npm run dev`

```
server/   HTTP und WebSocket (index.js), Räume und Minispiel-Ablauf (room.js), Brettspiel (board.js), Computergegner (bots.js),
          Echtzeit-Minispiele (arena.js, modes.js), Montagsmaler (malen.js, Begriffe und Bilder in worte.js), Spielstand (save.js), Impressum und Datenschutz (legal.js)
shared/   Welten (worlds.js) und Spielregeln (rules.js), von Server und Browser genutzt
public/   Oberfläche: 3D-Brett (board3d.js), Arena (arena3d.js), Shader (shaders.js), Solo-Minispiele (games.js, spiele-*.js)
          models/ enthält die fertigen 3D-Modelle und Materialien
tools/    Blender-Skripte, die diese Modelle und Materialien erzeugen
test/     Automatische Tests
```

- **Neue Welt:** Eintrag in `shared/worlds.js` (samt Umgebung `sea`: `water`, `fields`, `clouds` oder `table`), Modelle in `tools/blender/modelle.py`, ihre Plätze in `public/js/props.js`, Ereignis in `event()` in `server/board.js`, Musik in `public/js/sound.js`.
- **Neuer Begriff für den Montagsmaler:** Wort in `GRUPPEN` in `server/worte.js` ergänzen. Mit einem Bild in `BILD` können ihn auch Computergegner zeichnen.
- **Neues Solo-Minispiel:** Eintrag in `MINIGAMES` in `shared/rules.js`, Spiel in einer der Dateien `public/js/spiele-*.js` und in `games-neu.js` angemeldet, Bild in `public/js/art-neu.js`, Computergegner in `botSolo()` in `server/room.js`.

### Modelle und Materialien ändern

Bäume, Burg, Strandkörbe, Karl und alles andere entstehen per Skript in Blender, ebenso die Materialien wie Rasen, Sand, Fels und Mauerwerk. Zum Spielen brauchst du das nicht, die fertigen Dateien liegen in `public/models`. Nach Änderungen an den Skripten (Python 3.13):

```bash
cd tools/blender
pip install -r requirements.txt
python modelle.py ../../public/models          # alle Modelle
python modelle.py ../../public/models burg     # nur eine Welt
python texturen.py ../../public/models         # Materialien
```

## Lizenz

GPL-3.0, siehe [LICENSE](LICENSE). Genutzt werden [three.js](https://threejs.org), [ws](https://github.com/websockets/ws) und [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (alle MIT) sowie die Schriften Chango und Rubik (SIL Open Font License).

Karl Party ist ein eigenständiges Projekt mit eigenen Figuren, Welten und Klängen und steht in keiner Verbindung zu Nintendo.
