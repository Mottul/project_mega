---
name: fernsteuerung-seite
description: Handy-/Browser-Seite einer Mottulbox-Fernsteuerung bauen oder ändern (Player, Jingle, OSC, Timer, Bühnen-Anzeige) – HTML-String-Seite, relative API-Pfade, alte TV-Browser, SSE mit Neuverbindung, Befehle prüfen. Verwenden, bevor eine solche Seite oder ihr Server angefasst wird.
---

# Fernsteuer-Seite

Server: `services/remote/remoteHttp.ts` (`createRemoteHost`, `sendJson`, `readBody`), je Werkzeug ein
`…RemoteServer.ts` mit der Seite als HTML-String (`…RemotePage.ts`, Anzeige: `timerDisplayPage.ts`).
Start/Stopp/Merken/Autostart: `registerRemoteControl()` in `ipc/remoteControls.ts`. Die
Fernsteuer-App (Port 8090, `remoteAppServer.ts`) bindet laufende Fernsteuerungen unter `/<id>/`
ein; zusätzliche Links auf ihrer Startseite über `links` in der App-Definition.

**Im Werkzeug (Renderer)** immer die gemeinsamen Bausteine aus `components/RemoteControl.tsx`,
nie eigene Kopien: `useRemoteControl(api.<werkzeug>, standardPort, nachDemStart?)` (Status,
gemerkter Port, Ein/Aus mit Meldung bei belegtem Port), `RemoteToggle` als Schalter „Handy“ in
der Ausgabe-Leiste und `RemoteSection` als Bereich „Handy“ der Schublade (Gruppe „Ausgaben“; Port,
QR-Code, Adressen – `title` wie das `label` des Schalters, weitere Seiten desselben Servers als
`children`, Muster Stage-Timer „Handy & Browser“). Die Preload-API der Fernsteuerung braucht dafür `remoteStatus`, `remoteStart`,
`remoteStop` und `onRemoteChanged`.

## Regeln

1. **API-Pfade immer relativ** (`api/state`, nie `/api/state`), sonst bricht der Mount unter
   `/<id>/`. Folge: Eine Seite, die auch mit Schrägstrich am Ende erreichbar wäre (`/anzeige/`),
   löst ihre Pfade falsch auf und bleibt schwarz → mit relativem `Location` umleiten
   (`../anzeige`, 301), nicht ausliefern.
2. **Steuerseiten:** `pwaHead()` aus `remotePwa.ts` in den Kopf (Manifest und Icons sind absolut
   und gehören der App-Wurzel; enthält den EventSource-Schutz und den Verbindungs-Baustein aus
   Regel 4) und `PWA_SCRIPT`. Reine Anzeigeseiten ohne Bedienung dürfen auf beides verzichten
   (so `timerDisplayPage.ts`), binden dann aber `CONN_SCRIPT` und `CONN_BANNER` selbst ein.
3. **Alte TV-Browser:** ES5 (kein `let`/Pfeilfunktionen/`fetch`), `XMLHttpRequest` mit Timeout,
   `EventSource` mit Polling-Fallback (übernimmt der Baustein aus Regel 4), keine Annahmen über
   Zeitzone, Sprache oder Wake Lock (über http nicht verfügbar).
4. **Verbindung nur über den Baustein `mbVerbindung`** (`remotePwa.ts`), nie ein eigenes
   `EventSource` oder ein eigener Abruf von `api/state` – `remotePwa.test.ts` sucht danach, sein
   Verhalten prüft `verbindung.test.ts`. In den Kopf gehören `CONN_DOT` (Punkt „Verbindung zur
   Mottulbox“, grün/rot, auf jeder Seite dieselbe Bedeutung – was das Werkzeug meldet, steht als
   Text daneben) und `CONN_BANNER` (gelb; die Anzeige gibt ihm eigene Farben). Aufruf:
   `mbVerbindung({events:'api/events', state:'api/state', onState, onMessage, onOpen, staleMs})`,
   nur die ersten drei sind Pflicht.
   - `onState` bekommt jeden Stand. Der Server schickt ihn bei JEDER Verbindung mit (`openSse`),
     nach einer Rückkehr ist die Seite also ohne eigenen Abruf aktuell. Was nicht im Stand steckt
     (Bibliothek des Players), lädt `onOpen(wieder)` nach; andere Meldungen gehen an `onMessage`.
     Jeder Weg, der so etwas ändert, meldet es Fenstern und Handy zugleich, auch das Löschen
     (`bibliothekGeaendert()` in `ipc/player.handlers.ts` – bis B48 erfuhr das Handy nichts, wenn am
     Rechner ein Medium gelöscht wurde). Bis die Liste da ist, ist sie `null`, nicht leer: Sonst steht
     kurz „0 von 3“ da.
   - Ohne Verbindung setzt der Baustein nach 2 s `mb-offline` am `<html>` (kurze Aussetzer bleiben
     still): Banner sichtbar, alles außer dem Kopf und die Knöpfe im Kopf außer `.navbtn`
     abgeblendet und gesperrt, Elemente mit `data-online-only` ausgeblendet. Dorthin gehören die
     Hinweise des Werkzeugs („Jingle-Player ist nicht geöffnet“) – ohne Verbindung ist der Stand
     unbekannt. Ein solcher Hinweis erscheint erst mit dem ersten Stand, nie schon beim Laden.
   - Neu verbinden: `EventSource` tut es nach Netzwerkfehlern selbst, nach einer Abweisung
     (HTTP-Fehler, `readyState` 2) nicht – dann baut der Baustein den Strom alle 3 s neu auf, nie
     „Seite neu laden“. Ohne `EventSource` fragt er `api/state` jede Sekunde ab (XHR mit Timeout).
   - **Eingefrorene Anzeige darf nie wie echte Daten aussehen:** Jede Seite gibt `staleMs: 3000`
     mit. Dann gilt der Strom nach 3 s Stille als tot (auch bei „offenem“ Socket nach
     WLAN-Aussetzer) und wird neu aufgebaut. Das Lebenszeichen dazu kommt von `createRemoteHost`
     für jeden Strom aus `openSse` (seit B21): eine Sekunde nichts gesendet → `{"type":"ping"}`,
     ein belebter Strom bekommt keins. Kein eigener Herzschlag je Werkzeug. Der Baustein schluckt
     `ping`, `onMessage` sieht es nie; wer `api/events` selbst liest (Startseite der
     Fernsteuer-App), prüft `type` und übergeht Unbekanntes. Es ist eine echte Meldung (`data:`),
     weil `onmessage` Kommentarzeilen (`: ping`) nicht sieht. Ein Neuaufbau kann einen zweiten
     Anlauf brauchen – im Test großzügig warten.
5. **Uhrzeit vom Rechner:** `api/time` liefert `{ now, tz }` (Zeitzone des Rechners, Minuten
   östlich von UTC); die Seite synchronisiert den Versatz regelmäßig und formatiert mit `tz`,
   nicht mit der Zone des Geräts.
6. **Befehle vom Handy sind fremde Eingaben:** feldweise prüfen (Allowlist, Werte begrenzen),
   Muster `parseTimerCommand` in `timerRemoteServer.ts` und `player/remoteCommand.ts`; Größe der
   Anfrage begrenzen (`readBody` – liest als UTF-8, Umlaute auf einer Blockgrenze bleiben ganz).
   **Jeder Befehl steht mit einem gültigen Beispiel in `docs/FERNSTEUERUNG.md`** („Steuern aus eigenen
   Programmen“, für Companion und Stream Deck, F4): `remote/steuerSchnittstelle.test.ts` vergleicht die
   Namen mit den `case` des Prüfers und schickt jedes Beispiel hindurch.
   **Dateien** (Medien, Vorschaubilder) nur mit `sendFile()` aus `services/serveFile.ts`
   ausliefern: versteht `Range` samt `bytes=-N` (`shared/range.ts`) und schließt die Datei,
   wenn das Handy mitten im Abruf abbricht – mit `pipe()` blieb sie offen.
   **Ein Knopf schickt den Zielzustand, den er zeigt, nie „umschalten“** (B17): `play`/`pause`,
   `setMuted: true`, `setPlaying` am Toggle-Pad. Zwei Tipps bei trägem WLAN drehten sich sonst
   gegenseitig um. Den Befehl dort setzen, wo die Seite den Knopf malt
   (`knopf.dataset.cmd = state.playing ? 'pause' : 'play'` neben dem Symbol), nicht beim Tippen
   neu ausrechnen; vor dem ersten Stand schickt er nichts. Achtung, versteckte Umschalter: Der
   Befehl `trigger` der Jingles schaltet erst im Renderer um. `toggle` bleibt im Prüfer für
   Companion, Stream Deck und Tastatur.
   **Startet und hält derselbe Knopf an, nimmt er nach einem Tipp 300 ms nichts an** (B68, Entscheidung 21).
   Der Zielzustand hilft nur im langsamen Netz: Im schnellen ist der neue Stand ab 5 ms da (gemessen), der
   Knopf zeigt beim zweiten Tipp das Gegenteil und schaltete zurück („kurz Play, dann wieder Pause“, am
   Handy 31.12.2026). Direkt vor dem Befehl `if(!mbTipp(e,'play'))return;` (`TIPP_SCRIPT` in
   `remotePwa.ts`, auf jeder Seite da). Die Kennung gilt je Knopf, bei Pads die des Pads. Erst prüfen, ob der
   Tipp etwas schickt – einer, der nichts bewirkt, darf nicht sperren. Die Sperre haben nur Play/Pause,
   Start/Pause und Toggle-Pads; „Weiter“, „Zurück“, One-Shot-Pads und OSC-Schalter wirken bei jedem Tipp.
   **Ein Befehl mit Platz nennt auch die Kennung, und was nachrückt, ist kurz gesperrt** (B40, ✕ in
   der Playlist). Beides ist nötig: `mediaId` neben `index` schützt, solange das Handy noch die alte
   Liste zeigt (träges WLAN, am Rechner umsortiert). Bei 20 bis 50 ms Laufzeit steht die neue Liste
   aber schon nach 25 bis 55 ms da (gemessen), und der zweite Tipp trifft den nächsten Titel mit
   richtiger Kennung – dagegen hilft nur die Zeit: ✕ nimmt nach einem Tipp und nach jeder neuen
   Reihenfolge 0,3 s nichts an.
   Gesperrt wird beim Neuzeichnen (`mbTipp.sperren('x')`), wenn sich die Folge der Kennungen geändert hat (die ganze Liste
   vergleichen: bei A A B sieht die erste Zeile danach gleich aus), nicht bei jedem Stand – sonst
   sperrt jede Lautstärke-Änderung mit. Uhr ist `performance.now()` (`Date.now()` springt, wenn das
   Handy die Zeit stellt), für den Tipp seine eigene Zeit (`event.timeStamp`, sonst zählt er nach einem
   Hänger doch, B52) – beides macht `mbTipp`; ein gesperrtes ✕ darf nicht als Tipp auf die Zeile dahinter
   zählen (Sprung). Am Rechner halten es alle Listen genauso (`SPERRE_MS` in `lib/doppelklick.ts`, B41 und
   B43): Dauer und Regel an beiden Stellen gleich halten.
7. **Mehrere offene Fenster:** Befehle gehen nur an das Fenster, dessen Stand das Handy zeigt –
   nichts doppelt ausführen.
8. **Nur Geräte im Netz steuern, keine Websites:** Jeder Server entsteht über `createRemoteHost`
   – dort prüft `nurEigeneHerkunft()` jede Anfrage (`remoteHerkunft.ts`: `Origin` muss zum `Host`
   passen, der `Host` ein Name des eigenen Netzes sein; sonst 403). Für eine Seite heißt das:
   - Zustand ändern nur per **POST** (`api/command`, `api/upload`). Ein GET trägt kein `Origin`,
     der Wächter erkennt eine fremde Seite dort nicht.
   - Die Seite spricht nur ihre eigene Herkunft an (relative Pfade, Regel 1). Ein anderer Port
     desselben Rechners ist schon eine fremde Herkunft und bekommt 403 – deshalb bindet die
     Fernsteuer-App die Handler unter `/<id>/` ein, statt auf deren Ports zu zeigen.
   - Kein eigener `createServer`, kein `Access-Control-Allow-Origin`.
   - Anfragen ohne `Origin` (Companion, curl, Skripte) gehen weiter durch: Das ist die
     Schnittstelle für eigene Programme.
9. **Aus heißt aus** (B42): Beim Ausschalten endet jede laufende Anfrage, und eine neue auf einer
   Verbindung von vorher wird getrennt (`stop()` und der Riegel in `start()` in `remoteHttp.ts`).
   Eine Route muss dafür nichts tun.
   - Was dann noch fertig werden soll, meldet sich mit `zuEndeLassen(req, stilleMs, beiStille)` an,
     erst **nach** allen Prüfungen. Das tut nur der Upload, und dabei bleibt es ohne neue Entscheidung
     („Zu Ende laden“, 22. Dezember 2026): Ein Befehl gehört nie dazu.
   - Es muss außerdem als laufend zählen, auch wenn die Fernsteuerung aus ist (B47): beim Upload
     `laufendeUploads()` → `LaufendStand` (`services/beenden/`). Sonst schläft der Rechner ein, und
     beim Beenden ist es ohne Rückfrage verloren – die offene Seite, die sonst als verbundenes Gerät
     zählt, ist dann ja weg. Gezählt wird ab der Annahme, bis der Import die Datei hat; ein neuer
     Ausgang aus `receiveUpload` läuft über `fail`, dort wird abgemeldet.
   - Getrennt statt abgewiesen, aus zwei Gründen: Eine Absage hält einen halb geschickten Befehl
     nicht auf, und `EventSource` verbindet nur nach einem Netzwerkfehler von selbst neu (Regel 4).
   - Unter der Fernsteuer-App gilt es je Werkzeug: `doSync()` in `remoteApp.ts` trennt nur, was zu
     einer ausgeschalteten Fernsteuerung gehört. Neues weist sie mit 503 und JSON ab (`error` zeigt
     die Seite). Bei großen Dateien kommt dieser Grund nicht an, dort sieht die Seite nur den Abriss
     (am selben Rechner gemessen: bis 200 KB kam er fast immer an, ab 1 MB nie).
10. **Eine Anfrage darf fünf Minuten brauchen, ein Upload so lange, wie etwas ankommt** (B44). Die Uhr
    läuft je Anfrage in `start()` (`remoteHttp.ts`) und trennt, was dann nicht ganz da ist, damit sich
    keine halb geschickten Anfragen ansammeln. Nur die Anfrage zählt: Antworten (Live-Strom, Medien)
    dauern beliebig. Eine Route muss dafür nichts tun.
    - Nodes eigene Grenze (`requestTimeout`) kennt keine Ausnahme und ist deshalb aus. Die Falle dabei:
      `createServer({ requestTimeout: 0 })` schaltet auch die Grenze für die Kopfzeilen ab (60 s). Erst
      nach dem Anlegen auf 0 setzen, dann bleibt sie.
    - `zuEndeLassen` nimmt eine Anfrage davon aus und verlangt dafür eine Stille-Grenze (Upload: eine
      Minute, `UPLOAD_LIMITS.stilleMs`). Die braucht es auch bei ausgeschalteter Fernsteuerung: Nach
      `server.close()` prüft Node gar nichts mehr, der Rechner wartete ewig auf ein Handy, das weg ist.
    - Eine Datei heißt bis zum Schluss `<Kennung>.unfertig` und bekommt ihren Namen erst, wenn sie ganz
      da ist; Reste räumt `raeumeHalbeUploads()` beim Start weg (`player/uploads.ts`). Fertige Originale
      liegen in Unterordnern, daraus konvertiert die Bibliothek neu. Sie gehen mit dem letzten Medium,
      das daraus entstand (B49, `player/mediaLibrary.ts`).
    - Reißt ein Upload ab, versucht Chromium es einmal von selbst neu, erst danach meldet die Seite
      „Verbindung abgebrochen“. Der Status der Antwort ändert daran nichts (408 und 400 gemessen).
11. **Was länger als ein paar Sekunden dauert, zeigt am Handy eine Zahl, die sich bewegt** (B56) – und
    danach, was daraus wurde. Vorbild ist das Hochladen im Player (`remotePage.ts`, ab `onPick`):
    - Eine Leiste (`#uprog`) klebt unten am Rand (`position: fixed`, der `body` lässt dafür Platz), damit
      sie da ist, während man etwas anderes bedient, und nichts verrutscht. „850 MB von 2,0 GB · 30 MB/s ·
      noch etwa 40 s“: Die Restzeit rechnet mit dem Tempo der letzten 10 s und ohne die erste Sekunde, da
      füllt sich nur der Puffer des Handys. Kommt 5 s nichts durch, sagt sie „stockt seit …“ statt weiter
      eine Restzeit.
    - Das Tempo daneben (B68) zählt die letzten 5 s, höchstens jede Sekunde neu, sonst flackert es. Auf
      langsamer Leitung meldet Chromium nur alle 1 bis 1,5 s ein Stück (gemessen mit 90 KB/s). Deshalb bis zum
      letzten Stück rechnen, nicht bis jetzt; erst nach 2 s ohne eins zählt die Zeit mit, und die Zahl sinkt.
    - Was nur als Bitte geht, steht als Satz dabei, solange es gilt („Display anlassen, bis alles hochgeladen
      ist“): Wake Lock gibt es nur über https, die Steuerseiten laufen über http.
    - Was der **Rechner** damit macht, kommt aus dem main: `handyImporte.ts` merkt sich jeden Import vom
      Handy samt Ausgang und schickt die Liste im Stand (`importe`) und bei jeder Änderung (Meldung
      `importe`). Im Stand muss sie stehen: Wer gerade kein WLAN hatte oder neu lädt, erfährt sonst nie,
      wie es ausging.
    - Die Antwort auf den Upload nennt die Kennung des Auftrags (`{ ok: true, auftrag }`). Das Handy merkt
      sich seine eigenen (`localStorage` `av-uploads`) und zeigt nur die: Ein zweites Handy geht das nichts
      an. Die Wörter sind dieselben wie am Rechner (`shared/auftragsSchritt.ts`).
    - Kennt der Rechner eine Datei nicht mehr (App neu gestartet), verschwindet sie. Das entscheidet nur
      ein Stand, der **nach** ihr ankam (`importeVon` gegen `seit`), nie die Uhr allein: Im schlechten WLAN
      geht das Hochladen gerade noch durch, die Meldungen hängen, und nach 5 s verschwand die Datei samt
      dem Grund, falls der Import scheiterte (`remoteHochladen.test.ts`, „hängt danach die Verbindung“).
    - Ein **Grund** bleibt, bis ihn jemand wegtippt; „Fertig“ geht von selbst. Er geht ohne Ordner hinaus
      (`ohneOrdner`): Node nennt in seinen Fehlern den ganzen Pfad, unter Windows samt Benutzername, und die
      Seite kann jeder im Netz öffnen.
    - Verschwindet unter dem Finger etwas (die Leiste nach ✕), liegt 0,3 s ein durchsichtiges Schild
      (`schild()`, `#schild`) über der Seite – ein doppelter Tipp träfe sonst, was darunter lag. Dasselbe beim
      Einklappen der Bibliothek (B68): Die Seite wird kürzer und rutscht nach, unter dem Finger liegt ein Titel.
      Eingeklappt steht da, was drin ist (die Zahl), und was man oft braucht, bleibt außerhalb und an seinem
      Platz („+ Hochladen“); gemerkt je Handy (`localStorage` `av-libzu`). Damit es dort wirklich bleibt,
      braucht die Zeile in beiden Zuständen gleich viel Platz: Was fehlt, wird nur unsichtbar
      (`visibility`), was dazukommt, steht `absolute`. Mit `display: none` brach sie auf schmalen Handys und
      mit breiter Schrift nur aufgeklappt um, und der Knopf sprang um 48 px – gesehen hat es der Linux-Lauf
      der CI, nicht der Rechner hier.
12. **Ansehen und Auslösen sind zwei Tipps, wo das Auslösen auf der Wand landet** (B64, Playlists des
    Players). Was jemand nur ansieht, steht in einer Variablen der Seite (`offen`) und geht nie an den
    Rechner; was läuft, kommt aus dem Stand (`playlistName`). Sobald beides dasselbe ist oder das
    Angesehene fehlt, folgt die Seite wieder dem Stand (`offen=null`). Kopf und Transport gelten immer dem
    Laufenden. Der Knopf zum Auslösen und die Zeilen darunter behalten in beiden Ansichten ihre Höhe:
    Beim ersten Entwurf war eine Zeile ohne ✕ 12 px niedriger, und der zweite Tipp eines doppelten hätte
    den Titel daneben gestartet. Dieselben Regeln rechnet am Rechner `video-player/layout.ts` – beide
    Stellen gleich halten.

## Prüfen

Unit-Tests wie `timerRemoteServer.test.ts` (Routen, Redirect, `api/time`, keine absoluten
`/api/`-Pfade), der Verbindungs-Baustein in `verbindung.test.ts` (mit nachgestelltem
`EventSource`, `XMLHttpRequest` und falscher Zeit), das Lebenszeichen in `remoteHttp.test.ts`. Was
ein Knopf je Zustand schickt: `steuerBefehle.test.ts` – `oeffnen(SEITE)` lässt das Skript der Seite
in einer kleinen Nachbildung des Browsers laufen (`remote/testSeite.ts`), `zustand(…)` gibt den Stand,
`tippen('play')` tippt (`tippen('play', 200)`: der Tipp entstand schon vor 200 ms, die Seite hing so lange),
`befehle()` liest mit; neue Knöpfe dort eintragen. Das Einklappen prüft `player/remoteBibliothek.test.ts`, das Hochladen
`player/remoteHochladen.test.ts`: `hochladen(['Clip.mov', bytes])` wählt Dateien, an `uploads` hängen
`geladen(bytes)`, `antwort(status, koerper)` und `abriss()`, `meldung('importe', liste)` schickt den Stand
des Rechners; mit demselben `speicher` ist ein zweites `oeffnen` die neu geladene Seite. Auch Listen, die die Seite per
`innerHTML` baut, sind dort Elemente mit ihren `data-…`, Text und `disabled`
(`element('playlist').kinder`, antippen mit `tippen(knopf)`, der Klick steigt zu den Eltern auf).
`bibliothek('A B')` gibt der Seite neue Medien, die Uhr stellt `warten(ms)` (Muster „✕
entfernt nur den Titel“: Seite und echter `playerState`, der Test bestimmt, wann Befehl und neuer
Stand ankommen). Die Seite selbst mit `/electron-e2e` im
„fremden Browser“ prüfen: `e2e/steuerseiten.mjs` (je Steuerseite Fernsteuerung aus → Banner,
Sperre; derweil am Rechner etwas ändern; wieder an → neuer Stand ohne Neuladen, auch unter der
Fernsteuer-App; alle vier über `frierbareWeiterleitung`: ruhig ohne Neuaufbau, eingefroren →
Banner, Netz zurück → neuer Stand; Hochladen über eine gebremste Leitung und ein Import, der scheitert; der
zweite Tipp, sobald der Knopf umgeschlagen ist (`doppeltNachWechsel`); Bibliothek einklappen; ✕ noch einmal auf dieselbe Stelle,
sobald die Liste nachgerückt ist; am Rechner ein Medium löschen → am Handy weg, Reiter zählen weniger,
sein Original vom Handy geht mit; ausschalten, während Datei und Befehl erst halb da sind; danach
bleibt der Rechner wach, und „Wirklich beenden?“ nennt die Datei; die App beenden, während eine
Datei hochlädt, und neu starten),
`e2e/timer.mjs` (Anzeige: Verbindungsabbruch, Zeitzone, toter Strom). Ausschalten: `remoteHttp.test.ts`,
`remoteApp.test.ts` und `player/remoteUpload.test.ts` mit einer eigenen Verbindung aus
`remote/testLeitung.ts` – `leitung(port)` öffnet sie, `schicken(pfad, koerper, laenge)` mit einer
größeren `laenge` lässt die Anfrage halb fertig stehen. Zeitgrenzen: `remote/testGrenzen.ts` stellt
Nodes Vorgaben auf Millisekunden (`kurz.ms`, Aufruf im Kopf der Datei), für einen Upload dazu
`UPLOAD_LIMITS.stilleMs`. Herkunft: `remoteHerkunft.test.ts`
(Regeln), `remoteHttp.test.ts` (Wächter über echtes HTTP) und `e2e/haertung.mjs` (fremder
`Origin` und fremder `Host` gegen die laufende App – mit `http.request`: Nodes `fetch` übergeht
eine gesetzte `Host`-Kopfzeile, gemessen). Doku: `docs/FERNSTEUERUNG.md`, `docs/SICHERHEIT.md`.

Am Gerät abgenommen (Android, 6. Dezember 2026): Abriss und Rückkehr auf allen vier
Steuerseiten – WLAN aus und an, Fernsteuerung am Rechner aus und an –, die Anzeige im Browser
mit rotem Streifen und das Schild PAUSE. Was das E2E nicht kann (echtes WLAN, Handy-Browser),
hat damit gehalten; nach einem Umbau des Bausteins wieder am Handy prüfen. Am 25. Dezember 2026 am
Video-Player: Nach zehn Sekunden Flugmodus verbindet sich die Seite selbst, zweimal schnell auf ✕ nimmt
einen Titel weg, ein Video mit 2 GB kommt ganz an. Dabei fiel auf, was kein Test meldet: „Lade 1/1“ über
eine Minute lang sah aus wie ein Hänger, und ein gescheiterter Import stand nur am Rechner. Daraus wurde
Regel 11. Am 30. Dezember 2026 abgenommen: die neue Leiste beim Hochladen (2,2 GB, der Fortschritt ist gut
zu erkennen) und der Flugmodus an allen vier Steuerseiten. Am 31. Dezember 2026 fiel der doppelte Tipp durch
(kurz Play, dann wieder Pause): Die Tests tippten zweimal, bevor der neue Stand da war – der Fall, der schon
ging. Daraus wurde die Sperre in Regel 6, am Gerät noch offen. Offen sind auch die Leiste nach dem Neuladen der
Seite, der Home-Balken am iPhone und ein Upload über fünf Minuten.
