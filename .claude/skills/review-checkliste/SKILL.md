---
name: review-checkliste
description: Projektspezifische Prüfliste für Änderungen an Mottulbox, abgeleitet aus bestätigten Review-Befunden (Parallelität, Fernsteuer-Seiten, veraltete Zustände nach await, Einstellungs-Migration, Projektdateien und Dateisystem, Rückfragen über mehrere Fenster). Verwenden zusätzlich zu /code-review, bevor eine Änderung als fertig gilt.
---

# Review-Checkliste Mottulbox

Aus dem Review über die Änderungen vom 7. Oktober 2026 (vier Prüf-Dimensionen, jeder Befund von
zwei Gegenprüfern widerlegt oder bestätigt): Diese Fehlerklassen kamen tatsächlich vor.
Zusätzlich gilt der allgemeine `/code-review`.

## Parallelität und Warteschlangen

- **Sperrschlüssel = Dedup-Identität.** Das Schloss pro Quelle hatte den vollen Pfad, die
  Deduplizierung (`convKeyFor`: Größe-Änderungszeit-Dateiname, ohne Ordner) nicht → zwei
  gleichnamige Kopien aus verschiedenen Ordnern liefen parallel und scheiterten an
  `UNIQUE conv_key`, mit verwaisten Dateien. Schlüssel müssen dieselbe Identität haben; zusätzlich
  vor dem Schreiben noch einmal prüfen (synchron = atomar) und bei Treffer die eigenen Ausgaben
  löschen.
- **Ausschluss gehört in die Warteschlange, nicht in einen belegten Slot.** Wer im Slot auf ein
  Schloss wartet, blockiert andere Quellen und lässt sich nicht abbrechen. Wartende bleiben in
  `waiting` (`JobQueue.add(…, key)`, in Auftragslisten `add(job, spec, key)`).
- Fehlerpfade räumen auf: Ausgabedateien, halbfertige Einträge, Sperren (`finally`).

## Zustand nach `await`

- **Nach einer Rückfrage (`api.confirm`) oder jedem `await` nicht mit dem Stand vom Klick
  weiterarbeiten.** Playlist löschen schrieb eine alte Liste zurück und löschte eine in einem
  anderen Fenster gespeicherte. Einstellungen ersetzen Listen, sie mergen sie nicht → frischen
  Stand holen (`api.getSettings()`) und daraus filtern.
- Der Einstellungs-Broadcast erreicht das auslösende Fenster nicht; mehrere Fenster mitdenken.
- **Fehlschläge nicht zwischenspeichern, wenn sie vorübergehend sein können** (Zeitlimit,
  Netz, gerade gesperrte Datei): `binaryVersion` merkte sich `null` bis zum Neustart, und die
  gepackte App meldete unter macOS „kein ffmpeg“, weil der erste Start länger als 10 s dauerte
  (22.10.2026). Erfolg merken, Fehlschlag beim nächsten Mal neu fragen.
- **Ein Start mit `await` kann von einem Stopp oder zweiten Start überholt werden.** Die
  NDI-Sender öffneten nach dem Erstellen des Senders ihr Offscreen-Fenster, auch wenn inzwischen
  gestoppt oder neu gestartet war → verwaiste Fenster, die unbemerkt weitersendeten (Oktober 2026).
  Generation zählen (Start und Stopp erhöhen), nach jedem `await` vergleichen und das gerade
  Erstellte wieder abbauen (`services/ndi/ndiSender.ts`, Regressionstest `e2e/ndi.mjs`). Ebenso
  beim Testton: Ein React-Effekt rief `update()`, während `start()` noch auf das Gerät
  wartete – zwei Stimmen spielten gleichzeitig (doppelter Pegel). Während des Starts nur den
  Stand merken, `start()` baut danach mit dem neuesten (`_tone/engine.ts`, `e2e/testton.mjs`).
  Und beim RTA: Wer das Werkzeug verlässt oder den Eingang wechselt, während die Freigabe noch
  läuft, ließ das Mikrofon offen – Zähler in `rta/engine.ts`, Gegenprobe in `e2e/rta.mjs`
  (offene Spuren über ein umgelenktes `getUserMedia` zählen).
- **zustand-Store und lokaler `useState` nach `await` nicht im selben Atemzug setzen, wenn ein
  Effekt beide liest.** Der Store rendert sofort (useSyncExternalStore), der lokale Zustand erst
  im nächsten Durchlauf – ein Wächter-Effekt sieht den Mischstand und dreht die Änderung zurück
  (Video-Generator, 8. Oktober 2026: „Gerechnet“ sprang auf „Live“ zurück). Den Store erst in
  einem Effekt auf den lokalen Zustand nachziehen.
- **Eine Liste aus main, die mehrere Teile anzeigen, nicht je Komponente einmal beim Einhängen
  laden.** Der Hinweis „Neuere Fassung“ hätte nach „Ersetzen“ im selben Fenster nichts gemerkt,
  weil er die eigenen Bausteine nur beim Aufbau las (22.10.2026). Ein Hook für alle
  (`useEigeneBausteine` in `mini-manual/ui/eigeneBausteine.ts`): lädt bei einem Fenster-Ereignis
  nach jeder Änderung und beim Fokus (anderes Fenster); nur die letzte Anfrage darf setzen.
- **„Noch nicht geladen“ ist nicht „leer“.** Mit `[]` als Anfangswert der Bibliothek hätten die
  Reiter gespeicherter Playlists beim Öffnen kurz „0 von 3“ gezeigt und gesperrt ausgesehen (B48,
  24.12.2026). Zählt oder sperrt etwas nach einer Liste, ist sie `null`, bis sie da ist (`geladen` in
  `VideoPlayer.tsx`, `lib` in `player/remotePage.ts`), und ein Test prüft den Stand davor.
- **`key` von Listen mit Medien nicht aus der Position bilden**, wenn Einträge den Platz
  wechseln: Das `<video>` wird sonst neu geladen und hakt (Live-Vorschau beim Übergang).
- **Und umgekehrt: einen Platz in einer Liste mit doppelten Einträgen nie über die Kennung
  suchen.** Dasselbe Medium darf mehrfach in der Playlist stehen. Der main suchte den laufenden
  Eintrag nach `move`, `add` und `remove` per `findIndex` über die Kennung und landete auf dem
  ersten Vorkommen: A, B, A mit dem zweiten A laufend, B nach vorn – Platz 1 statt 2, Markierung
  und „Danach“ falsch, das zweite A lief ein zweites Mal (P6, 15.11.2026). Den Platz aus dem
  Befehl mitführen: der gezogene Eintrag nach `to`, die dazwischen ±1, davor eingefügt plus
  Anzahl, davor entfernt minus eins, beim Herausfiltern minus die Entfernten davor
  (`indexAfterMove`, `keepEntries` in `playerState.ts`; Test `playerState.test.ts` mit A, B, A).
  Das gilt für jeden gemerkten Platz: **„gültig“ heißt nicht „derselbe Eintrag“.** Der vorab
  gewürfelte `shuffleNext` blieb stehen, solange er im Bereich lag und nicht der laufende war
  (`normalizeShuffleNext`) – nach dem Umsortieren stand dort ein anderer Eintrag, „Danach“ sprang
  und die Ausgabe lud ein anderes Medium vor als das schon geladene (P7, 15.11.2026). Seitdem
  läuft er durch dieselbe Rechnung wie der laufende Platz; fällt sein Eintrag weg (auch bei
  `replace`), steht er auf −1 und wird neu gewürfelt, nie auf den laufenden Platz. Im Review bei
  jedem „bleibt stehen, solange gültig“ fragen: Wird der Wert bei jeder Änderung der Liste
  mitgeführt?
  **Was angekündigt ist, kommt auch.** Fiel der laufende Eintrag weg (✕, Medium gelöscht),
  startete der Eintrag, der an seinen Platz rückte – bei Zufall nicht der gewürfelte, den Bühne und
  Playlist als „Danach“ zeigten und die Ausgabe schon vorgeladen hatte (P8, 15.11.2026); am Ende
  der Liste ohne Zufall der davor, der schon gelaufen war, obwohl „Danach“ mit Loop „Alle“ den
  ersten und mit Loop „Aus“ „Ende“ zeigte (P9, 15.11.2026). Seitdem wählt `indexAfterCurrentGone`,
  was ⏭ wählen würde: bei Zufall den mitgeführten `shuffleNext`, sonst den nachrückenden, am Ende
  den ersten oder keinen (−1, der Player hält an); den davor nur noch, wo es kein „Danach“ gibt
  (Loop „Eines“, der gewürfelte fiel mit weg). **Ein Klemmen ist eine Wahl:** `Math.min(i, n − 1)`
  sah aus wie eine Absicherung und wählte am Ende still den Eintrag davor. Im Review bei jedem Weg,
  der den laufenden Eintrag wechselt, fragen: Wählt er dasselbe wie `nextIndex` – oder kündigt die
  Bühne etwas an, das nicht kommt? Getestet wird je Loop-Art (Alle, Eines, Aus), mit und ohne
  Zufall, auch am Rand der Liste – in der Mitte stimmte es schon.

## Fernsteuer- und Browser-Seiten

Siehe `/fernsteuerung-seite`: relative Pfade (Schrägstrich-Variante umleiten), Lebenszeichen und
Watchdog gegen halboffene Verbindungen, Zeitzone des Rechners, ES5. Jede neue Route bekommt
einen Test **mit** und **ohne** Schrägstrich.

- **Ein Befehl „umschalten“ über das Netz ist nicht wiederholbar.** Zwei Tipps bei trägem WLAN
  heben sich auf (B17, 22.12.2026: Play/Pause, Start/Pause; dazu das Toggle-Pad der Jingles, das
  erst im Renderer umschaltet und deshalb beim Durchsehen der Seite nicht auffiel). Frage je Knopf:
  Was geschieht, wenn derselbe Befehl zweimal ankommt? Auch Befehle mit Platz statt Kennung
  (`remove` mit Index, B40) treffen beim zweiten Mal etwas anderes.
- **Zweimal tippen in beiden Netzen durchdenken, im langsamen und im schnellen.** Der Zielzustand fing nur
  das langsame: Im schnellen WLAN steht der Knopf beim zweiten Tipp schon auf dem Gegenteil und schaltet
  zurück (am Handy 31.12.2026, B68). Der Test dazu war grün, weil er beide Tipps schickte, bevor der neue
  Stand ankam. Den zweiten erst schicken, wenn sich das Bild geändert hat, und verlangen, dass es das tat.
- **Was liegt nach dem ersten Tipp unter dem Finger?** Rückt eine Liste nach, trifft der zweite Tipp
  den nächsten Eintrag, und zwar mit richtiger Kennung. Die Kennung im Befehl fing deshalb nur den
  Fall „Netz langsamer als der Doppeltipp“; bei 20 bis 50 ms Laufzeit stand die neue Liste schon
  nach 25 bis 55 ms da (B40, 22.12.2026). Erst messen, wie schnell das neue Bild kommt, dann die
  Abhilfe wählen. Mit der Maus gilt dasselbe (B41, unten bei der Playlist des Video-Players).

- **`orientation: landscape` heißt nur „breiter als hoch“.** Wird die Seite mit offener Tastatur
  niedriger, gilt das auch hochkant (360 × 346), und die Anordnung springt beim Tippen um (B70,
  1.1.2027). Mindestbreite dazu. Und jede Seite, in der nur ein innerer Bereich scrollt, mit
  offener Tastatur durchdenken: Was wird kleiner, die Seite oder nur der Ausschnitt?
- **„Im selben Netz“ schließt Websites ein, die dort in einem Browser offen sind.** Die
  Fernsteuerungen nahmen einen blinden POST jeder fremden Seite an (10.11.2026, in der gebauten
  App gemessen: 200 statt 403). Jeder Server läuft deshalb über `createRemoteHost` und damit durch
  `nurEigeneHerkunft()` (`Origin` ≠ `Host` → fremde Seite, fremder Name im `Host` → DNS-Rebinding;
  Regeln in `remoteHerkunft.ts`). Folgen für neue Routen: Zustand ändern nur per **POST** (ein GET
  trägt kein `Origin`, der Wächter sähe eine fremde Seite dort nicht), kein eigener
  `createServer`, kein `Access-Control-Allow-Origin`. Anfragen ohne `Origin` (Companion, curl)
  bleiben erlaubt – das ist Absicht, kein Loch.
- **`server.close()` schließt nur Verbindungen, die gerade ruhen.** Offen bleiben die mit laufender
  Antwort, mit halb angekommener Anfrage und die, die der Browser in Reserve hält – über alle drei
  ließ sich weiter steuern, während die App „aus“ zeigte (B42, 22.12.2026; im echten Browser
  überlebte in 24 von 56 Versuchen eine). Frage bei jedem `stop()`: Was kommt über eine Verbindung,
  die es schon vorher gab, noch durch? Prüfen mit einer eigenen Verbindung (`remote/testLeitung.ts`),
  nicht mit `fetch`: Das sucht sie sich selbst aus. Muss nichts fertig werden, genügt
  `closeAllConnections()` (`stream/streamSender.ts`).
- **Nodes Vorgaben gelten auch, wenn sie nirgends im Code stehen.** Ein Server bricht jede Anfrage ab,
  die nach 300 s nicht ganz da ist (`requestTimeout`) – lange Uploads vom Handy scheiterten daran
  (B42, B44). Bei allem, was lange laufen darf, danach fragen. Wer so eine Grenze abschaltet, prüft, was
  mit ihr wegfällt: `requestTimeout: 0` als Option nimmt die für die Kopfzeilen mit, und nach
  `server.close()` gilt keine mehr.
- **Dauer begrenzen oder Stille?** Was je nach Größe und Netz beliebig lange dauert, bekommt eine Grenze
  für die Zeit, in der nichts passiert, nicht für das Ganze – und die muss auch dann noch laufen, wenn
  das, was sie überwacht, schon ausgeschaltet ist (B44).
- **Ein Test mit verkürzter Zeitgrenze kann grün sein, ohne etwas zu prüfen.** Der wichtigste Test zu B44
  war es zuerst auch am alten Stand: Ist Nodes Grenze für die Kopfzeilen größer als die für die ganze
  Anfrage, vertauscht Node beide, und statt 300 ms galt eine Minute. Aufgefallen ist es nur, weil die
  Liste der roten Tests einzeln durchgesehen wurde – die Zahl allein („8 rot“) sah gut aus.
- **`req.complete` heißt „alles empfangen“, nicht „alles verarbeitet“.** Schließt die Verbindung,
  während das letzte Stück noch auf das Laufwerk wartet, ist es schon wahr. Ob der eigene Code alles
  bekommen hat, sagt `readableEnded` (B44).
- **Halbe Dateien erkennt nur, wer sie anders nennt.** Beendet man die App beim Schreiben, läuft kein
  Aufräumen mehr, und eine halbe Datei unter ihrem richtigen Namen sieht wie eine ganze aus (B44, in der
  App nachgestellt). Unter einem vorläufigen Namen schreiben, am Ende umbenennen (`renameWithRetry`),
  Reste beim nächsten Start wegräumen, bevor neue entstehen können.

Aus dem Review vom Dezember 2026 (R1 und R2, unter „Erledigt“ im Gesamtplan):

- **Text aus fremden Dateien, der als HTML erscheint: erst escapen, dann eigene Marker ersetzen.**
  Die Suchtreffer der Handbücher ließen SQLite `<mark>` in den PDF-Text setzen und gaben das
  Ganze als HTML aus – ein `<img onerror>` im PDF lief im Renderer mit der ganzen `api`. Heute
  markiert die Suche mit Steuerzeichen, die der PDF-Text nie enthält, und `snippetAlsHtml`
  (`manuals/snippet.ts`) escapt, bevor daraus `<mark>` wird. Test immer mit `<img onerror>`.
- **Kein `statSync` auf Nutzerdateien, auch nicht auf einzelne Dateien.** Die Regel in CLAUDE.md
  nennt Ordner; eine Quelle auf einem toten Netzlaufwerk hängt `statSync` genauso (Schlüssel der
  Konvertierung, Ausliefern an das Handy). `await stat` und den Fehler abfangen.
- **Jeder Server im Netz läuft durch den Herkunfts-Wächter, auch der für Video.** Der Stream fürs
  Heimnetz hatte einen eigenen `createServer` mit `Access-Control-Allow-Origin: *`; eine fremde
  Seite hätte ihn einbetten können. Heute `streamHandler` (`stream/streamHttp.ts`).
- **Eine Ersetzung im Build, die still nicht mehr greifen kann, braucht einen Abbruch.** Die CSP
  der gebauten index.html entstand per `replace` einer festen Zeichenkette – nach einer
  Änderung der CSP wäre sie wirkungslos geblieben. `ohneInlineSkripte` (`src/shared/csp.ts`)
  wirft, und `npm run check:csp` prüft das Ergebnis.
- **Fehlertexte, die das Haus verlassen, nennen keinen Ordner** (B56, 25.12.2026). Node schreibt in
  jeden Fehler den ganzen Pfad (`EBUSY …, stat 'C:\Users\…'`), unter Windows samt Benutzername. Seit der
  Grund eines gescheiterten Imports am Handy steht, stünde er auf einer Seite, die jeder im Netz öffnen
  kann; `ohneOrdner` in `player/handyImporte.ts` lässt nur den Dateinamen übrig. Bei allem, was eine
  Fernsteuerung neu mitschickt, fragen: Woher kommt der Text, und was steht im schlimmsten Fall darin?
- **Eine Prüfung an drei Stellen kopiert, ist an einer falsch.** Die Regel für sichere Dateinamen
  stand dreimal da und ließ überall `..` durch; heute `istGespeicherterName`
  (`shared/dateiname.ts`).

Drei Fehler aus der Durchsicht vom November 2026 (Pakete A1–A3, je am alten Stand im Test
nachgestellt, bevor etwas geändert wurde):

- **`strom.pipe(res)` lässt den Lesestrom offen, wenn der Empfänger abbricht.** Die Medien der
  Player-Fernsteuerung gingen so hinaus; ein `<video>`, das springt, kappt die Verbindung
  ständig – die Datei blieb bis zum Beenden der App geöffnet (unter Windows: nicht löschbar,
  nicht neu einzubacken). `pipeline()` aus `node:stream` zerstört ihn. Dateien nur über
  `services/serveFile.ts` ausliefern; ein Abbruch (`ERR_STREAM_PREMATURE_CLOSE`) ist kein
  Fehler fürs Protokoll. Nachstellen: große Datei, nach dem ersten Block `req.destroy()`, dann
  `strom.destroyed` prüfen (`serveFile.test.ts`).
- **Eine Berechnung an drei Stellen läuft auseinander.** Den Byte-Bereich (`Range`) rechneten
  `media:`, `jingle:` und die Fernsteuerung je selbst; nur eine verstand `bytes=-500` (die
  letzten 500 Bytes), die anderen lieferten die ersten 501. Heute `parseRange()` in
  `shared/range.ts`. Ebenso bei der dritten Kopie eines HTTP-Details: einen Baustein ziehen.
- **Text aus einem Strom nie blockweise mit `+=` zusammensetzen.** Jeder Block wird einzeln als
  UTF-8 gelesen; ein Umlaut auf der Grenze zweier Blöcke wird zu zwei Ersatzzeichen (U+FFFD,
  die Raute mit Fragezeichen). `req.setEncoding('utf8')` vor dem ersten `data` –
  Node setzt geteilte Zeichen dann selbst zusammen. Nachstellen: den Körper als zwei `write()`
  mitten durch ein Zeichen schicken (`remoteHttp.test.ts`).

## Speichern im Renderer (November 2026)

- **Ein gescheitertes Speichern darf den Stand nicht vergessen.** `debouncedStorage` fing den
  Fehler von `localStorage.setItem` (Speicher voll) ab und leerte danach trotzdem die
  Vormerkliste – die Arbeit war nach dem nächsten Start still weg. Nur entfernen, was wirklich
  geschrieben ist; Gescheitertes bleibt vorgemerkt und geht beim nächsten Versuch mit.
- **Melden ja, aber einmal und von außen.** Ein Fehler beim Speichern kommt bei jedem
  Tastendruck wieder – gemeldet wird einmal je Ausfall und Store, nach einem Erfolg erst wieder
  beim nächsten Ausfall. Module, die auch in der Rechner-PWA laufen (`persistStorage.ts`),
  ziehen weder Toasts noch `api` herein: Die App setzt beim Start einen Melder
  (`setStorageErrorHandler` in `main.tsx`), die PWA keinen. Ein Melder, der selbst wirft, darf
  die übrigen Stores nicht am Schreiben hindern.
- **Wer etwas abbaut, in dem gerade getippt wird, verlässt vorher das Feld.** `TextField` und
  `NumberField` übernehmen erst beim Verlassen (`blur`) oder mit Enter. Schloss ein Klick in die
  Arbeitsfläche die schwebende Schublade sofort beim `pointerdown`, war das Feld weg, bevor der
  Fokus wanderte – kein `blur`, die getippte Breite der Wand ging verloren (17.11.2026, im E2E
  gegengeprüft). Deshalb `document.activeElement.blur()`, wenn der Fokus in dem Teil liegt, der
  verschwindet, und erst dann schließen (`schliessenDaneben` in `ToolShell.tsx`). Gilt für jedes
  Schließen ohne Klick auf einen Knopf: Klick daneben, Tastenkürzel, Wechsel der Ansicht.

## Raster und SVG (Oktober 2026)

- **SVG mit `viewBox` nie `height:100%; width:auto` in eine Rasterzelle.** Die Breite folgt dann
  der Höhe: In der Bank der OSC-Steuerung ragten hohe Potis in die Nachbarn (App), am Handy
  verbreiterten sie ihre Spalte und schoben die hinteren aus der Kachel. Beide Maße auf 100 %
  setzen (`viewBox` hält das Bild rund und mittig) und Spalten als `minmax(0, 1fr)` statt `1fr`.
  Prüfen mit hoher, schmaler Kachel (`e2e/osc.mjs`, Rechtecke vergleichen).

- **`sm:` und `lg:` richten sich nach dem Fenster, nicht nach dem Platz.** Die Schublade nimmt davon
  360 px. Im Raster der ATEM-Steuerung lag das Dauer-Feld dadurch über den Stil-Knöpfen, unklickbar
  (31.10.2026, nur auf den kleinen CI-Bildschirmen von Windows und macOS rot, lokal und unter Linux
  grün). Für Inhalte neben der Schublade `flex-wrap` mit `min-w-…`, und im E2E einmal mit
  `page.setViewportSize({ width: 1024, height: 700 })` und `click({ trial: true })` prüfen.
  Für ganze Anordnungen gibt es dafür `WorkArea` (Stufe aus dem gemessenen Platz).

Aus der festen Bühne des Players und der Schublade beim Schmalerziehen (B23/B24, 22.12.2026):

- **Ein Rasterelement mit `justify-self` (nicht `stretch`) ist so breit wie sein Inhalt, nicht wie
  seine Spalte.** Ein Feld mit fester Breite darin (`w-24`) zählt dabei voll mit, `min-w-0 shrink`
  ändert daran nichts: Der Ton der Player-Bühne (184 px) ragte in einer 154 px breiten Spalte über
  den Knopf „Zurück“ – sichtbar erst mit einem E2E-Schritt, der je zwei Bedienelemente auf
  gemeinsame Fläche prüft (`bedienung()` in `e2e/player-layout.mjs`); „liegt im Feld“ allein war
  grün. Grenzen wie `EINZEILIG_AB` stehen deshalb als Summe der gemessenen Teile im Code (B39), und
  das E2E prüft knapp darüber und darunter – bei 700 px war Platz genug und alles grün.
- **Hängt ein Schwellwert im Rahmen (ToolShell) an einem Kind (WorkArea), meldet das Kind ihn per
  Kontext in einem Layout-Effekt** (`MittelMelden`), nicht jedes Werkzeug per Prop: So bekommt es
  jedes Werkzeug mit Arbeitsfläche ohne eigenen Code, und weil `setState` in einem Layout-Effekt vor
  dem Zeichnen neu rendert, steht die Schublade nie ein Bild lang falsch. Beim Abbauen `null`
  melden – sonst gälte die Grenze weiter, wenn die Arbeitsfläche im selben Werkzeug wegfällt.

Aus dem RTA im Querformat (K10, 27.11.2026):

- **Eine Tailwind-Variante, die `sm:` schlagen soll, als Bildschirm anlegen, nicht per
  `addVariant`.** Plugin-Varianten stehen im CSS vor den Bildschirmen: `quer:h-full` verlor gegen
  `sm:h-72`, am Handy quer (844 px breit, also auch `sm`) galten die festen Höhen. `quer` steht
  deshalb in `tailwind.config.js` unter `theme.extend.screens` (`raw`). Nachprüfen im gebauten
  CSS: Steht `.quer\:…` hinter `.sm\:…`? Umgekehrt nimmt `:where(…)` einer Variante das Gewicht, wenn
  sie nur den Ruhezustand ändern soll und `group-hover:` weiter gewinnen muss (`finger:`, B19).
- **Raster mit fester Höhe und Elementen mit `overflow-hidden` staucht `auto`-Zeilen.** Die
  automatische Mindestgröße solcher Elemente ist 0, das Raster verteilt nur seine Höhe auf die
  Zeilen; mit `items-start` behält jede Karte ihre volle Höhe und liegt über der nächsten
  (Schublade der Karten im RTA quer). `auto-rows-max` am Raster – dann scrollt es in sich.
- **Gleiche Elemente, andere Anordnung, ohne Umbau des Baums:** Gruppen, die hochkant
  `contents` sind (die Reihenfolge setzt `order`), werden quer zu Spalten (`quer:flex`). Abstände
  dann mit `gap` statt `space-y` (das greift nicht durch `contents`). Ob hochkant alles bleibt,
  zeigt der Pixelvergleich (Skill `aufraeumen`). **Die Reihenfolge im Baum zählt trotz `order`:**
  Steht Schrift im Baum hinter einer Zeichenfläche (`canvas`), glättet Chromium sie in Graustufen,
  davor mit Subpixeln. Mit zwei Gruppen (Bedienung vor bzw. hinter dem Spektrum) wich der RTA
  hochkant in zwei bis drei Bildern ab; mit drei Gruppen, in denen jedes Element seine alte Seite
  behält, war er byte-gleich.

Aus dem Umbau des Video-Players auf die Arbeitsfläche (P1/P2, 13.11.2026):

- **Ein Wechsel der Anordnung darf den React-Baum nicht ändern.** Rendert eine Stufe andere
  Hüllen oder eine andere Reihenfolge, baut React beim Öffnen der Schublade die Kinder neu auf –
  im Player die Wiedergabe-Engine, deren Video dann neu lädt. Die Felder stehen deshalb immer in
  derselben Reihenfolge; die Anordnung kommt aus `grid-template-areas`. Geprüft wird das mit
  einer Marke am Element (`video.__marke = 1`), Stufe wechseln, Marke noch da
  (`e2e/player-layout.mjs`).
- **`container-type: size` braucht eine Größe, die nicht vom Inhalt kommt.** Das Element zählt
  seinen Inhalt dann nicht mit – mit Höhe `auto` hat es die Höhe 0. Größe aus dem Seitenverhältnis
  (`aspect-ratio` und `w-full`) oder aus dem umgebenden Flex/Raster geben.
- **Freie Höhe nicht mit `flex-1` an die Vorschau geben, wenn darunter Knöpfe stehen.** Dann
  schwebt die Vorschau in großen Fenstern mitten im Feld, und die Knöpfe kleben am unteren Rand
  (1920 × 1080, im Bild gesehen – der Messtest war grün). Besser: Rahmen mit Seitenverhältnis, der
  nur schrumpft (`flex-shrink`, `min-h-…`), der Kasten darin per Container-Einheiten
  (`width: min(100cqw, calc(100cqh * w / h))` mit dem Verhältnis der Wand); freier Platz bleibt
  unten.
- **Eine Zeichenfläche, die ihr Seitenverhältnis halten soll, bekommt keinen `border`.** Mit
  `box-sizing: border-box` (Tailwind-Vorgabe) gilt `aspect-ratio` für den Kasten samt Rand; der
  Inhalt ist 2 px schmaler und niedriger, das Bild darin leicht verzerrt – nachgerechnet bei
  32 : 9 in 969 × 272 px 0,7 %, unter der Prüfgrenze von `e2e/testpattern.mjs` (1 %). Rand als
  `ring-1 ring-border` (Schatten, zählt nicht zur Größe), Muster `test-patterns/PatternPreview.tsx`
  (W3, 20.12.2026).
- **Ein Test, der am alten Stand absichtlich scheitert, ist kein eigener Pull Request.** Er
  machte die CI rot. Test und Umbau in einen Pull Request, als zwei Commits; das Skript erst mit
  dem Umbau in `e2e/run.mjs` eintragen.
- **Messen, dann bauen – und nachrechnen, bevor man Verhältnisse festlegt.** Geplant war links
  11 : 9 (Playlist zu Bibliothek); nachgerechnet hätte die Playlist bei 1024 × 600 nur vier statt
  fünf Zeilen gezeigt. Erst mit 5 : 3 und kompakteren Zeilen passte es.

Aus der Bühne des Video-Players (P3, 13.11.2026):

- **Knöpfe über der Wiedergabe-Engine brauchen `z-20`.** Ihre Video-Ebenen tragen `z-index` bis 10
  ohne eigenen Stapelkontext; ein Knopf ohne `z-index` liegt darunter – unsichtbar beim
  Darüberfahren und nicht klickbar. Im Messtest unauffällig, im Bild gesehen; seither klickt das
  E2E den Knopf „FPS“ (Playwright scheitert, wenn etwas darüber liegt).
- **`pstate.wall` ist nicht die Wand aus den Einstellungen.** Der main zieht es erst nach, wenn
  das Ausgabefenster aufgeht. Für Anzeigen im Fenster (Seitenverhältnis der Vorschau) die
  Wand-Auflösung aus den Einstellungen nehmen (`wallW`/`wallH` in `VideoPlayer.tsx`).

Aus der Playlist des Video-Players (P4, 15.11.2026; im E2E oder in der gebauten App gemessen,
wo nicht anders gesagt):

- **Verschachtelte Ablageziele: nur einer wertet aus.** Zeile und Liste nahmen beide `drop` an,
  ohne `stopPropagation` – ein Medium aus der Bibliothek landete zweimal in der Playlist (an der
  Zeile und am Ende). Heute wertet nur die Liste aus und sucht die Zeile per
  `closest('[data-sort-id]')`; die Zeilen halten nur das eigene Sortieren an (`sortable.tsx`).
  Im E2E die Einträge zählen, nicht nur „enthalten“ prüfen.
- **`scrollIntoView` scrollt alle Vorfahren, auch `overflow-hidden`.** Gemessen in Electrons
  Chromium: `block: 'nearest'` schob den äußeren Bereich um 300 px mit – in der Stufe schmal wäre
  die Bühne bei jedem Titelwechsel aus dem Bild gelaufen, in breit/mittel hätte ein halber Pixel
  die Arbeitsfläche (nicht scrollbar für den Nutzer) dauerhaft verschoben. `container: 'nearest'`
  (Chromium ab 140, in lib.dom noch nicht) scrollt nur den nächsten Bereich. E2E: `scrollTop` der
  äußeren Bereiche bleibt 0.
- **Nichts unter dem Zeiger verschieben.** Rückt eine Liste von selbst nach (laufender Eintrag),
  dann nicht, während die Maus über ihr arbeitet oder gezogen wird – sonst trifft ein Klick auf ✕
  einen anderen Eintrag. Nachholen, sobald die Hand weg ist (`pointerleave`, `dragend`/`drop`, zur
  Sicherheit beim nächsten `pointerdown`, falls das Ende eines Ziehens nicht ankam). Aber nicht an
  „Maus ist darüber“ hängen: In der Show bleibt sie dort liegen, die Liste folgte nie mehr (aus dem
  eigenen Review) – zählen die letzten 3 s Bewegung (`pointermove`). Seit W2 ein Baustein für
  alle Listen: `lib/useNachruecken.ts` – nicht nachbauen.
- **Ein Doppelklick auf ✕ trifft zwei Einträge** (B41, 22.12.2026, mit echten Mausklicks gemessen):
  6 bis 30 ms nach dem Klick ist die Liste nachgerückt, und unter dem Zeiger liegt das ✕ des
  nächsten Titels – bei 80, 150 und 250 ms Abstand waren jedes Mal zwei weg. Die Kennung im Befehl
  hilft nicht, der zweite Klick nennt ja schon den nächsten. Deshalb nimmt ✕ nach einem Klick und
  nach jeder neuen Reihenfolge 0,3 s nichts an. Seit B43 ein Baustein für alle Listen:
  `lib/doppelklick.ts` – nicht nachbauen. `ohneDoppelklick()` um das Löschen genügt, solange sich
  die Liste nur durch diesen Klick ändert; `useLoeschSperre(folge)`, wenn auch main, ein Handy oder
  ein fertiger Auftrag sie ändert. `folge` sind alle Kennungen, nicht die einer Zeile (A A B), und
  nie Namen oder Werte: Ein Feld übernimmt sie beim Verlassen, also beim Drücken auf ✕, und genau
  dieser Klick zählte dann nicht (Gegenprobe im Stage-Timer). Nie je Zeile sperren – der zweite
  Klick trifft eine andere Zeile, die vom ersten nichts weiß. Im Review bei jeder Liste mit ✕ oder
  Papierkorb ohne Rückfrage fragen: Was trifft der zweite Klick? Vor B43 waren es an 24 Stellen zwei
  Einträge. Zwei davon (Medien-Info, Import-Liste des Players) zeigten es erst, wenn die Liste lang
  genug war, um in sich zu scrollen; der Stern unter „Alle“ erst, wenn darüber eine ganze Reihe
  Favoriten wegfiel. Gerechnet wird mit der Zeit des Klicks
  (`event.timeStamp`), nicht mit der des Verarbeitens: Hing das Fenster dazwischen 450 ms, zählte der
  zweite sonst doch (B52, 30.12.2026). Jede neue Sperre gegen Doppelklick ebenso.
  Und die Reihenfolge muss schon beim Öffnen stimmen: Der YouTube-Downloader
  ordnete seine Liste erst mit der ersten Meldung – das war der Abbruch selbst, und der zweite Klick
  brach einen anderen Download ab. Dort half keine Sperre, sondern gleich zu sortieren.
- **Ein Knopf, der nach dem Klick verschwindet, macht seinem Nachbarn Platz** (B45, 23.12.2026):
  Nach „Abbrechen“ rückte im Video-Konverter die Lupe 48 px weiter, genau unter den Zeiger, und der
  zweite Klick eines Doppelklicks öffnete die Medien-Info. Eine Sperre hilft nicht, er gilt ja einem
  anderen Knopf. Sitzt daneben etwas Klickbares, den Knopf unsichtbar machen statt entfernen
  (`className={cn(!canCancel && 'invisible')}`): kein Klick, kein Tab, für Vorleser nicht da, und
  der Rest der Zeile steht still. Im Review fragen: Was liegt nach dem Klick unter dem Zeiger?
- **Dasselbe passiert, wenn davor etwas auftaucht** (B46, 23.12.2026): „Live“ und „Läuft“ schoben
  die Knöpfe der Leiste beim Start um 42 bis 53 px weiter. Am linken Rand von „Konvertieren“ lag
  dann „Ausgabeordner zurücksetzen“, am linken Drittel von „Stopp“ im Jingle-Player der Schalter
  „Handy“ – dafür reichte ein einzelner Klick: Wer die Maus schon auf „Stopp“ liegen hatte, stoppte
  den Jingle nicht, sondern schaltete die Fernsteuerung ein. Was mit dem Zustand kommt und geht,
  gehört auf einen Platz, der immer da ist: beide Fassungen in dieselbe Zelle eines `grid`, die
  gerade nicht gilt `invisible` (`ToolBar`). Erst alle Werkzeuge messen, dann entscheiden: Die
  Fassung aus dem Plan (Schild ganz rechts) hätte die Leiste des Video-Konverters bei 1024 px noch
  höher gemacht (81 statt 77 px), anstelle der Beschriftung bleibt sie einzeilig (49 px).
- **Ein Knopf, der nach dem Klick sein Gegenteil zeigt, nimmt den Klick beim Doppelklick zurück**
  (B46): Eine Ausgabe ging auf und gleich wieder zu (an der echten Ausgabe bei fünf von fünf
  Doppelklicks), „Laden“ im YouTube-Downloader lud beim Doppelklick nie.
  `useWechselSperre(läuft)` aus `lib/doppelklick.ts` um beide Klicks: gesperrt ist 0,3 s nach dem
  Klick und nach jedem Wechsel – der kommt aus main, manchmal ohne Klick (zweimal Esc). Rückt nach
  dem Start etwas anderes unter den Zeiger, zählt der Zustand, mit dem es rückt. Im Video-Konverter
  ist das weder „läuft etwas“ (es kann schon etwas laufen) noch `starting`: Der Store zeigt die
  leere Auswahl sofort, `setStarting(false)` gilt erst einen Durchlauf später, und dazwischen lag
  „Alle abbrechen“ ungesperrt unter dem Zeiger – gefunden beim Lesen, danach im Test nachgestellt.
  Keine Sperre auf einen Stopp, den man in der Show sofort braucht; dort muss er stattdessen
  stillstehen.
- **Eine Rückfrage gilt für den Stand, nach dem sie fragt.** „Playlist leeren (3 Einträge)?“ – lädt
  währenddessen das Handy eine andere Playlist, leerte „clear“ die neue. Nach der Antwort den Stand
  im main mit dem gefragten vergleichen und bei Abweichung neu fragen.
  Nennt die Frage eine Zahl, gilt das doppelt („Bibliothek leeren (13 Medien)?“, B14). Am sichersten
  vergleicht der main in demselben Aufruf, der dann ausführt: Der Renderer schickt mit, wonach er
  gefragt hat, und bekommt den Stand von jetzt zurück, wenn der ein anderer ist („Beenden“ in „Jetzt
  live“, `liveBeenden(id, wohin)`, F25). Zwischen Vergleichen im Fenster und Ausführen im main läge sonst
  wieder eine Lücke.
- **Knöpfe, die erst beim Darüberfahren erscheinen, brauchen auch `has-[:focus-visible]`.** Mit
  `opacity-0 group-hover:opacity-100` allein steht der Tastaturfokus auf einem unsichtbaren Knopf.
  `focus-within` hilft, lässt sie aber nach jedem Mausklick stehen, weil der Knopf den Fokus behält –
  über einem Bild oder Titel stört das (Kacheln der Bibliothek, B14). Prüfen: Tab darauf, dann
  klicken und mit der Maus wegfahren.
- **Ein Kürzel für die ganze App hört in der Capture-Phase zu und hält die Taste an**
  (`stopImmediatePropagation`, `launcher/SchnellSuche.tsx`, B2). Werkzeuge hören am `window` mit, und nicht
  alle prüfen auf Strg: Im Jingle-Player startete Strg+K das Pad auf „K“. Umgekehrt fragt ein Werkzeug, das
  einzelne Buchstaben auswertet, immer erst nach `ctrlKey`, `metaKey` und `altKey`.
- **… und `finger:opacity-50` für den Touch-Monitor** (B19, 24.12.2026). Dort fährt nichts darüber,
  die Knöpfe waren unsichtbar und trotzdem antippbar. `pointer: coarse` hilft nicht: Es fragt nach dem
  Hauptzeiger, und das ist an einem Rechner mit Touch-Monitor die Maus. `any-pointer: coarse` träfe
  jedes Notebook mit Touchscreen, auch wenn ihn niemand berührt. `lib/finger.ts` merkt sich darum,
  womit zuletzt bedient wurde. Halb, damit nicht jede Kachel voller Knöpfe steht; ganz (`opacity-100`),
  wo sie über Text liegen – halb durchsichtig las man dort beides nicht. Seit B53 an allen Stellen;
  neue Knöpfe dieser Art bekommen beides gleich mit (`grep -rn "opacity-0" src/renderer`). In der PWA greift sie nicht
  (`beobachteFinger` ruft nur die App auf), dort genügt `pointer: coarse`.
- **Klebt oben in einem Feld etwas (`sticky`), brauchen die Knöpfe darunter `scroll-mt-…` in dessen
  Höhe.** Der Browser rollt ein Element mit Tastaturfokus nur bis an den Rand des Felds, und dort
  liegt es unter dem Klebenden: In der Bibliothek waren es neben der Import-Liste 17 von 17 Knöpfen
  (B14, erst im Bild gesehen, die Deckkraft stimmte). Prüfen: das Feld niedrig machen, vom letzten
  Knopf mit Umschalt+Tab zurück und jedes Mal `elementFromPoint`.
- **`sr-only` in einer scrollenden Liste braucht einen positionierten Vorfahren.** `position:
  absolute` ohne `relative` darüber entkommt dem `overflow` der Liste: Die versteckten Pfeile der
  Zeilen unter dem Rand machten bei 1024 × 600 die ganze Seite 40 px höher (rot im alten Schritt
  „Seite scrollt nicht“, die neuen Schritte waren grün). Die Zeile bekommt `relative`.
- **Eine verschobene Zeile verliert den Fokus.** React 18 setzt Einträge mit Schlüssel per
  `insertBefore` um; der Fokus darin fällt auf `body` (gemessen). Bei „nach unten“ wandert die
  fokussierte Zeile selbst. Nach dem Umsortieren den Knopf derselben Zeile (Schlüssel) wieder
  fokussieren – nur, wenn der Fokus auf `body` liegt.
- **Menüs in Feldern hängen am `<body>`.** Ein `Pane` schneidet ab (`overflow-hidden`), ein Menü
  darin wäre im niedrigen Feld halb weg. Am `<body>` steht es nicht mehr hinter dem Knopf in der
  Tab-Folge: `components/ui/menu.tsx` setzt den Fokus deshalb selbst und gibt Tasten, die es
  auswertet, nicht ans Werkzeug weiter – `usePlayback` lauscht am `window` und nimmt jede
  Leertaste als Play/Pause (auch an Knöpfen, nur Eingabefelder sind ausgenommen) und ↑/↓ als
  Lautstärke. Neue Bedienelemente im Player, die solche Tasten selbst brauchen, halten das
  Ereignis an; Knöpfe dort löst man per Enter aus.
- **Höhe des Feldkopfs** (nachgerechnet): `Pane` reserviert 40 px; ein Knopf `size="sm"` (32 px)
  im Kopf macht ihn 45 px hoch und nimmt der Liste darunter Platz. Knöpfe im Kopf `h-6`. Mit
  Miniatur (22 px) wären Zeilen mit `py-1` 32 px hoch – bei 1024 × 600 (Liste rund 170 px)
  passten keine fünf mehr; mit `py-0.5` sind es 28 px, der E2E-Schritt „fünf Zeilen im Bild“ ist
  grün.

Aus der Bibliothek des Video-Players (P5, 15.11.2026; im Bild oder im E2E gesehen):

- **`position: sticky` klebt am inneren Rand des Polsters.** In einem scrollenden Bereich mit
  `p-3` hält Chromium `top: 0` 12 px unter dem oberen Rand. Das Suchfeld sollte mit `-mt-3` den
  Rand mit abdecken – es rutschte so 12 px über die erste Kachelreihe, und gescrollt schauten
  darüber Kacheln hervor. Die Messtests waren grün, gesehen erst im Bild. Abhilfe: `top` so weit
  negativ wie das Polster (`-top-3`); das E2E misst seither beides (Skill `electron-e2e`,
  „`sticky` prüfen“).
- **Ein Fuß, der keine Höhe abgibt, schneidet ein niedriges Feld ab.** Die Import-Liste als Fuß
  mit `shrink-0` machte das Feld der Bibliothek bei 1024 × 600 10 px zu hoch (181 statt 171 px):
  Der scrollende Inhalt darüber schrumpft nur bis auf sein Polster. Der Fuß von `Pane` hat
  deshalb `min-h-0` und gibt Höhe ab, seine Liste scrollt in sich. Bei jedem Teil, der nur
  manchmal erscheint (Aufträge, Fehler), die kleinste Fenstergröße auch MIT diesem Teil messen.
- **Ein gezogenes `<img>` bringt in Chromium den Typ „Files“ mit.** Wer Dateien aus dem Explorer
  an `dataTransfer.types` erkennt, hielte sonst auch eine Kachel, die am Vorschaubild gezogen wird,
  für Dateien (Rahmen auf der eigenen Bibliothek). Bilder in ziehbaren Kacheln `draggable={false}`
  – dann zieht die Kachel selbst und trägt nur, was ihr `dragstart` setzt (wie die Miniaturen der
  Playlist).
- **Hineinziehen ins ganze Feld: Betreten und Verlassen zählen.** Jedes Kind meldet beides; beim
  Wechsel von Kind zu Kind kommt erst `dragenter` am neuen, dann `dragleave` am alten – gezählt
  bleibt der Rahmen stehen. Fehlt ein Verlassen, weil das Element unter dem Zeiger neu gebaut
  wurde, beendet das Ausbleiben von `dragover` das Ziehen (`lib/useDateiAblage.ts`, `Pane` mit
  `ablage`). Der Rahmen liegt mit `pointer-events-none` über dem Feld, sonst änderte er selbst, was
  unter dem Zeiger liegt.

Aus dem Mini-Manual (B38, 21.12.2026; im E2E gemessen, `e2e/mini-manual-layout.mjs`):

- **Eine klebende Spalte, die höher ist als der sichtbare Bereich, klebt nur scheinbar.** `sticky`
  hält sie, solange es geht – mitten im Formular sieht man ihren Anfang, am Ende ihr Ende. Kopf
  und Umschalter darüber waren am Ende eines langen Kapitels weg, ein Test „Vorschau sichtbar“
  blieb trotzdem grün. Abhilfe: `maxHeight` aus der gemessenen Höhe des scrollenden Bereichs
  (nicht `100vh` – Leisten brechen um), Kopf `shrink-0`, nur das Blatt scrollt in sich; im Test
  jedes Teil der Spalte einzeln auf „ganz sichtbar“ prüfen.
- **Ein Feld, das mit dem Text wächst, braucht eine Mindestbreite** (B10, 24.12.2026). Neben Griff,
  Nummer und Knöpfen blieben ihm in der schmalsten Anordnung 120 px: Der Satz war ganz da, aber zehn
  Zeilen hoch. Der Test bei 1366 px war grün, gesehen erst im Bild mit offener Schublade. Zeile
  `flex-wrap`, Feld `grow basis-60`, die Knöpfe als eine Gruppe mit `ml-auto` – dann rücken sie
  darunter (`SATZ_ZEILE` in `mini-manual/ui/teile.tsx`). Im Test die schmalste Anordnung mitmessen.
- **Ein erklärender Satz ist eine Behauptung über das Verhalten – am Code nachprüfen** (B34,
  24.12.2026). Von rund 140 Sätzen der Info-Zeile klangen zwei richtig und waren falsch: „Am Ende der
  Playlist ist Schluss“ (mit Zufall geht es auch ohne Loop weiter) und das Ruhebild „wenn die Playlist
  zu Ende ist“ (das letzte Bild bleibt stehen). Zwei ließen sich falsch verstehen: „Startet den Timer,
  sobald es einen Abschnitt gibt“ klingt, als liefe er von selbst los. Beim Nachsehen fiel ein echter
  Fehler auf (B50). Im Review je Satz fragen: Stimmt er in jedem Zustand, in dem er erscheint?
- **„Behalten“ braucht etwas, das es wert ist** (B50, 24.12.2026). `setSegments` im Stage-Timer behielt
  die Restzeit, solange der Abschnitt derselbe war. Im Lauf ist das richtig, vor dem Start falsch: Die
  Dauer stand auf 5:00, „Start“ zählte ab 10:00. Im Review bei jedem „gleiche Kennung, also bleibt der
  Wert“ fragen: Ist an ihm schon etwas geschehen, oder ist er nur die alte Vorgabe? Dann folgt er der
  neuen. Je Lage ein Test: bereit, läuft (auch vor dem ersten Takt, mit voller Zeit), pausiert, von
  Hand verstellt, am Ende.
- **Ein Symbol in einer Hülle ohne `flex` steht auf der Grundlinie der Textzeile** (B51, 24.12.2026).
  Die `absolute`-Hülle des ⓘ war ein Block mit der Zeilenhöhe ihrer Umgebung (24 px), der
  `inline-flex`-Knopf (16 px) saß darin 6 px zu tief, in jedem `Field` der App. Hülle `flex`. Gemessen
  wird Mitte gegen Mitte der ersten Textzeile, nicht des ganzen Elements – sonst stimmt eine
  zweizeilige Beschriftung nie.
- **Ein gesperrter Knopf nimmt keine Maus an** (`disabled:pointer-events-none` in `Button`, B34).
  `pointerover` trifft seine Umgebung, und zwischen zwei gesperrten Knöpfen kommt gar kein neues. Was
  beim Darüberfahren etwas zeigen soll, sucht den Knopf unter dem Zeiger selbst
  (`gesperrtUnter` in `components/InfoZeile.tsx`).
- **Kontrast dort rechnen, wo die Schrift steht, nicht auf Weiß** (B13, 24.12.2026). Akzentschrift
  steht oft auf der eigenen Tönung (`bg-primary/10` bis `/20`); was auf Weiß gerade 4,5 : 1 hat,
  kommt dort nur auf 3,3 bis 3,9 (für alle Akzente nachgerechnet). `schriftAufHell()` in `lib/accent.ts` rechnet deshalb gegen die 20-%-Tönung. Umgekehrt
  ist die abgedunkelte Schrift auf festem Schwarz zu dunkel (Knöpfe auf dem Videobild): dort
  `text-[hsl(var(--primary))]`.
- **Was erst sichtbar wird, wenn ein Rand ins Bild kommt.** Die Seiten der Seitenansicht waren
  so breit wie das ganze Feld (gemessene Breite), die Liste mit senkrechter Scroll-Leiste also
  zu schmal – die waagrechte Leiste lag unter dem Fenster, bis die Liste in die Spalte passte.
  Inhalt in einer scrollenden Liste `width: 100%` statt einer gemessenen Pixelbreite; das E2E
  prüft `scrollWidth - clientWidth === 0`.

Aus dem Video-Generator als Arbeitsfläche (W1, 25.11.2026; gemessen in der gebauten App):

- **Eine `auto`-Zeile im Raster bekommt ihre Höhe vor jeder `fr`-Zeile.** So rechnet CSS Grid:
  Inhaltsgrößen zuerst, `1fr` verteilt nur den Rest. Die Aufträge (Zeile `auto`) nehmen sich
  also immer ihre Höhe, die Vorschau darüber (`minmax(0, 1fr)`) muss nachgeben. Was nachgeben
  soll, steht deshalb in der `fr`-Zeile und schrumpft selbst (Rahmen mit `shrink` und `min-h`,
  `video-generator/Rahmen.tsx`); was in der `auto`-Zeile steht, bleibt klein (`max-h-20`). Mit
  den früheren Auftragskarten (78–94 px je Auftrag) wäre die Vorschau bei 1024 × 600 unter ihre
  Bedienung gerutscht – daher eine Zeile je Auftrag (freigegeben).
- **Ein Feld, das nur manchmal da ist, bekommt ein Raster ohne seinen Bereich.** Sonst bleibt
  der Abstand der leeren Zeile stehen (12 px), und die rechte Spalte endet höher als die linke.
  Im DOM steht es als letztes: Kommt es dazu, bleiben die Felder davor, wie sie sind
  (`vgenRaster(mitAuftraegen)`).
- **Verschachtelte Ablageziele: das innere nimmt, ohne anzuhalten.** Das Storyboard fügt Dateien
  an der Kachel ein, über der sie losgelassen werden, das Feld darum nimmt sie am Ende an. Hielte
  die Kachel das Ereignis an (`stopPropagation`), bliebe der gestrichelte Rahmen des Felds stehen,
  bis `dragover` ausbleibt (1 s). Darum ruft das innere Ziel `preventDefault()` und lässt das
  Ereignis weiterlaufen; jedes äußere prüft `defaultPrevented` und nimmt nicht ein zweites Mal
  (Storyboard und `useDateiAblage`). Das gilt für `dragover` genauso wie für `drop`: Dort fehlte die
  Prüfung, Kachel und Feld setzten abwechselnd ihre Stelle, und die Einfüge-Markierung flackerte (E6).
- **Was man gerade einstellt, bleibt im Feld sichtbar.** Geht die Schublade „Auswahl“ auf, bricht
  das Storyboard neu um, und das gewählte Element lag unter dem Rand. Nach der Wahl und bei jeder
  Größenänderung (`ResizeObserver`) `scrollIntoView` mit `container: 'nearest'` – nicht während
  eines Ziehens, sonst rückte die Kachel unter dem Zeiger weg.

Aus dem Stage-Timer als Arbeitsfläche (W2, 21.12.2026; gemessen in der gebauten App):

- **Eine Liste mit Eingabefeldern rückt nicht nach, solange getippt wird.** Die Abschnitte des
  Timers schalten von selbst weiter („automatisch weiter“), während jemand einen Titel ändert –
  ohne Sperre liefe das Feld unter dem Cursor aus dem Bild. `useNachruecken` wartet, solange ein
  `input`, `textarea` oder `select` der Liste den Fokus hat (ein Knopf zählt nicht – sonst folgte
  die Playlist nach einem Klick auf einen Titel nie mehr), und holt es beim `blur` nach: erst im
  nächsten Takt prüfen, ob der Fokus in ein anderes Feld der Liste gewandert ist.
- **Eine feste Spalte braucht eigene Grenzen der Stufen.** Neben der 450 px breiten Bühne blieben
  bei der Vorgabe (`mittel` ab 760 px) für die Liste 274 px – zu wenig für Nummer, Redner, Titel,
  Dauer, Pfeile und ✕. Grenzen aus dem Inhalt nachrechnen und an `WorkArea` geben (`grenzen`,
  `TIMER_GRENZEN` in `stage-timer/layout.ts`: `mittel` ab 900), Test der Stufen je Fenstergröße
  aus dem E2E daneben.
- **Ein Knopf, der nur ein Symbol zeigt, trägt seinen Namen im `aria-label`.** Mit den Knöpfen wie
  im Player verlor Start/Pause seinen Text; ein E2E, das Knöpfe über `textContent` sucht, fand
  ihn nicht mehr. Im E2E über die Rolle und den Namen suchen (`getByRole('button', { name })`),
  das trägt beides.
- **Ob eine Knopfzeile in eine Zeile passt, messen, nicht schätzen.** Geschätzt waren 708 px (die
  alten Knöpfe mit Text); gemessen braucht die Zeile wie im Player 373 px – sie passt in die
  424 px der festen Bühne, und die Vorschau bekommt bei 1024 × 600 die Höhe einer Zeile mehr.

Aus der ausblendbaren Vorschau des Players (B25, 26.12.2026; gemessen in der gebauten App):

- **Aufteilungen zählen, nicht nur ansehen.** Der erste Entwurf – die Bühne als flacher Streifen über
  beiden Listen – sah am ruhigsten aus, nahm der Playlist in breiten Fenstern aber Zeilen: bei
  1366 × 768 zeigte sie ohne Vorschau 13 statt 16. Deshalb je Fenstergröße dieselbe lange Liste
  hineinstellen und ganze Zeilen und Kacheln zählen, vorher und nachher. Andere Aufteilungen brauchen
  dafür keinen neuen Build: `gridTemplateAreas` und Spalten der `arbeitsflaeche` per `evaluate` setzen.
- **Ordnet ein Knopf alles um, trifft der zweite Klick eines Doppelklicks, was danach dort liegt.** Hier
  ein Medium der Bibliothek, und es stand in der Playlist. `useSchild()` aus `lib/doppelklick.ts` legt
  0,3 s eine leere Fläche darüber. `useWechselSperre` hilft da nicht, sie sperrt nur den Knopf selbst.
- **Verborgen (`hidden`) heißt: Fläche 0 × 0.** Was sich nach seiner eigenen Größe zeichnet und nur auf
  `resize` des Fensters hört, bleibt nach dem Einblenden leer (Ruhebild, `IdlePattern.tsx`). Ein
  `ResizeObserver` an der Zeichenfläche meldet beides, Einblenden und neues Format.
- **Verborgen heißt nicht angehalten.** Ein `<video>` in einem verborgenen Bereich spielt und dekodiert
  weiter. Gewollt, wo es den Ton trägt und die Playlist weiterschaltet; abbauen, wo es nur zum
  Ansehen da war (Live-Vorschau neben der offenen Ausgabe).
- **Eine Liste, die niedriger wird, lässt die laufende Zeile unter dem Rand liegen** – im Player schon
  beim Öffnen der Schublade, im Stage-Timer in einem niedrigeren Fenster. `useNachruecken` hört deshalb
  seit B25 auch auf die Höhe der Liste, nicht nur auf den Wechsel der Zeile. Wer einen gemeinsamen
  Baustein ändert, misst alle Werkzeuge, die ihn benutzen: Der Stage-Timer fiel erst dabei auf.

## Einstellungen und gemerkte Stände

- Ändert eine Option, was ein bestehender Schalter bedeutet (Beispiel: „Kennung“ blendete früher
  Uhr und Sekundenring mit aus), prüfen, was gespeicherte Voreinstellungen jetzt anzeigen –
  Migration oder bewusst begründete Ausnahme.
- Neue Felder: `DEFAULT_SETTINGS`, nur geänderte Felder patchen, Stores mit `version`/`migrate`.
- **Zieht eine Einstellung um** (aus einem Werkzeug in den Dialog, B35: Encoder aus Player und
  Konverter in `settings.encoder`), die alten Felder beim Lesen übernehmen – rein und getestet
  (`encoderAusAlterFassung` in `shared/encoderChoice.ts`, angewendet in `services/store.ts` nach
  `mergeSettings`); sonst fällt eine bewusste Wahl wie „Nur CPU“ still auf die Vorgabe zurück.
  Widersprechen sich alte Felder, gewinnt die vorsichtigere Stellung.
- Textfelder für Einstellungen puffern (`useDraft`/`TextField`).
- **Gemerktes auch zurücklesen.** Der Codec der M/E-Wahl las wegen eines fehlenden Backslash nie etwas
  (`/^d$/`), geschrieben wurde richtig, nichts fiel auf (ATEM, 31.10.2026, gefunden beim Lesen). Im E2E
  Wert setzen, Werkzeug zu und auf, Wert prüfen.

## Projektdateien und fremde Dateien (Oktober 2026)

- Fremde Dateien nur in den Speicher lesen, mit Grenzen (Größe, Anzahl, Namen ohne `..`), und
  Feld für Feld prüfen – Muster `src/main/services/projects/zip.ts` und `sanitize…` je Werkzeug.
  Ein kaputter Teil macht die Datei ungültig, statt beim Speichern still wegzufallen.
- Schreiben nur in freigegebene Pfade (Dialog, geöffnete Datei) – nie in einen Pfad, den der
  Renderer einfach schickt (`projectFiles.ts`, Freigabe).
- Datei-Bindung nach `await`: Prüfsumme vor dem Speichern nehmen, danach nur binden, wenn nicht
  inzwischen anders gebunden wurde (`lib/projectFile.ts`).
- Bindung und Bedienzustand nicht in Vorlagen bzw. nicht in den Datei-Abschnitt.

Aus dem Review von Phase 0 (16. Oktober 2026, alle mit Test oder E2E-Schritt belegt):

- **Fehlercodes unterscheiden.** `load()` machte aus JEDEM `stat`-Fehler „fehlt“ – ein kurzer
  Aussetzer des Netzlaufwerks ließ eine vorhandene Datei als neu gelten, und sie wurde ohne
  Sicherung durch eine mit nur dem eigenen Abschnitt ersetzt. Nur `ENOENT`/`ENOTDIR` heißt
  „fehlt“; alles andere bricht ab. Neue Dateien **exklusiv** anlegen (`'wx'`,
  `fsAtomic.writeNewFileAsync`) – legt sie jemand dazwischen an, neu lesen statt ersetzen.
- **Nur schreiben, was sich wieder lesen lässt.** Gespeichert wurde nach einer Grenze in
  Zeichen über kompaktes JSON, geschrieben eingerückt, gelesen mit einer Grenze in Bytes – eine
  riesige Wand (Tippfehler in den Maßen) ließ sich speichern, aber nie wieder öffnen. Vor dem
  Schreiben dieselben Grenzen und Prüfungen wie beim Lesen anwenden (`packProject`).
- **Schlüssel aus fremden Dateien nie mit `obj[key] ?? …` oder `key in obj` nachschlagen.**
  „constructor“ lieferte eine Funktion – die IPC-Antwort ließ sich nicht klonen, die Datei nicht
  öffnen. `Object.hasOwn` (oder `Map`).
- **Rückfragen sperren nur das eigene Fenster.** Wer nach einem Dialog Daten und Bindung frisch
  aus dem Store liest, schreibt womöglich, was ein anderes Fenster inzwischen geöffnet hat, und
  kapert dessen Bindung. Stand zu Beginn der Aktion festhalten, genau den schreiben und nach
  JEDER Rückfrage prüfen, ob sich etwas geändert hat (`changedMeanwhile`) – auch nach „Änderungen
  speichern?“, sonst wirft „Verwerfen“ die Arbeit des anderen Fensters weg. E2E: Abgleich per
  `localStorage` + `StorageEvent` während der Rückfrage auslösen (`e2e/projektdatei.mjs`).
- **Zerstörende Schritte erst nach Erfolg.** „Leere anlegen“ setzte die Planung vor dem
  Schreiben zurück – scheiterte das Schreiben, hing eine leere Planung an der alten Datei, und
  Strg+S hätte sie überschrieben. Weicht so eine Aktion auf „Speichern unter …“ aus, den
  festgehaltenen Stand mitgeben (`doSaveAs(carry)`), sonst speichert sie den alten.
- **Tastenkürzel nehmen den Fokus nicht weg.** Strg+O aus einem gepufferten Feld: Der Entwurf
  zählte nicht als ungespeichert und landete nach dem Öffnen in der neuen Planung. Vor JEDER
  Aktion, die den Arbeitsstand liest oder ersetzt, offene Eingaben übernehmen.
- **Rückfragen nennen das wirkliche Ziel** (Dateiname des Pfads, in den geschrieben wird), nicht
  die gebundene Datei.
- **`writeSync` schreibt bei fast voller Platte still nur einen Teil** und wirft nicht – die
  settings.json war danach abgeschnitten, beim nächsten Start alles zurückgesetzt. Ganze Inhalte
  mit `writeFileSync(fd, …)`/`fh.writeFile` schreiben; jeder Fehlerweg räumt seine Nachbardatei
  weg (eindeutige Namen werden sonst nie wiederverwendet). Unter Windows `rename` bei
  EPERM/EACCES/EBUSY kurz wiederholen, bevor ein nicht-atomarer Notweg greift.
- **Nie synchron auf Nutzerordner zugreifen** (`statSync`, `existsSync`): Ein getrenntes
  Netzlaufwerk hält den main bis zum SMB-Timeout an. `isDirReachable()` mit Zeitlimit.
- **Was die App selbst erzeugt, muss ihre eigene Prüfung bestehen.** `sanitize` verwarf Builder
  mit mehr als 50 Modulen (die „Im Builder weiterbearbeiten“ erzeugt), Raster über 200 Spalten
  (100-m-Wand) und Bögen, deren Winkel nach dem Verkleinern über Anzahl × 45° lag – beim Öffnen
  war die Form samt Verkabelung still weg. Grenzen an die Oberfläche koppeln, kappen statt
  verwerfen, und einen Test „was die App erzeugt, übersteht die Prüfung“.
- **Abgeleitete Größen nicht zerstörend anpassen.** `ensureGridSize` schnitt die Raster beim
  Umschalten von Modul oder Curving ab; zurückgeschaltet war die Verkabelung weg. Abgeschnittenes
  für die Sitzung merken (`led-wall/store.ts`, `shadow`) – aber **nur Belegtes**: Die erste
  Fassung merkte die Hülle aller je erreichten Größen, nach zwei korrigierten Tippfehlern
  (4000 statt 4 m, 2500 statt 2,5 m) 40 Mio. Zellen, 16 s je Tastendruck.
- **Grenzen in Summe prüfen, nicht nur je Teil.** 1000 Builder-Abschnitte zu je 1000 Modulen
  bestanden jede Einzelprüfung – eine 33-KB-Datei hätte eine Wand mit 1 Mio. Spalten angelegt.
  Vor dem Übernehmen die errechnete Größe prüfen (`fileSection.ts`).
- **Sicherungen** je Datei (Name + Pfad-Hash) und nie überschreiben (`COPYFILE_EXCL`).
- **Exklusiv anlegen heißt nicht: unter dem Zielnamen schreiben.** `open(…, 'wx')` und dann
  schreiben hinterließ bei einem Abbruch eine halbe Datei, die den Pfad sperrte. Erst fertig in
  die Nachbardatei, dann `link()` (atomar, EEXIST) bzw. ohne Hardlinks reservieren + umbenennen
  (`writeNewFileAsync`).
- **Unter Windows nie einmal umbenennen, was gerade erst entstanden oder gelaufen ist.**
  Virenscanner halten frische Dateien fest, eine eben gestartete .exe auch Sekunden; dann
  scheitert `rename` mit EPERM – auch für den Ordner darum (`main` rot nach #239, 16.11.2026:
  ffmpeg-Aktualisierung nach dem Selbsttest). Immer `renameWithRetry` aus `services/fsAtomic.ts`,
  bei einer .exe mit längeren Pausen (`AFTER_SELFTEST_WAITS` in `ffmpegUpdate.ts`). Nachstellen:
  PowerShell öffnet die Datei mit `[System.IO.File]::Open(pfad, 'Open', 'Read', 'Read')` – ohne
  Löschfreigabe; eine laufende .exe allein sperrt den Ordner nicht.

Aus dem Löschen der Originale vom Handy (B49, 24.12.2026; im Test mit echter Datenbank in einem
temporären Benutzerordner, `player/mediaLibrary.test.ts` und `db.test.ts`):

- **Wegräumen, „was niemand mehr nennt“, braucht eine vollständige Liste.** Nach einer defekten
  `library.db` ist die neue leer, und jedes Original sähe verwaist aus. Im Review fragen: Woran merkt
  der Code, dass die Liste alles kennt? Hier räumt er nie, wenn eine defekte Datenbank weggesichert
  daliegt (`datenbankWarDefekt`), erst ab 30 Tagen und nur Ordner, die wie ein Upload heißen
  (`raeumeVerwaisteOriginale`).
- **Gespeicherte Pfade überleben den Umzug des Benutzerordners nicht.** Medien von vor der Umbenennung
  der App nennen noch den alten Ordner; ein Vergleich ganzer Pfade hätte ihre Originale für verwaist
  gehalten. Am eigenen Ordnernamen erkennen (`uploadKennung`), nicht am Pfad.
- **Vor dem Wegsichern schließen.** Scheitert eine Datenbank erst beim ersten Befehl, hält der Zugriff
  die Datei offen, und Windows benennt sie nicht um (EBUSY). Die Wiederherstellung einer defekten
  `library.db` lief dort deshalb nie, obwohl sie im Code stand: Einen Notweg einmal wirklich auslösen.
- **Wer einen toten Weg gangbar macht, macht auch seine Fehler wirksam.** Weggesichert wurde bei JEDEM
  Fehler; unter Windows blieb das nur wegen der offenen Datei ohne Folgen. Mit der Korrektur allein
  wäre eine heile Bibliothek verschwunden, sobald sie schreibgeschützt oder die Platte voll war (im
  eigenen Review gefunden, dann im Test gesehen). Codes unterscheiden – SQLite meldet einen Defekt als
  `SQLITE_CORRUPT` oder `SQLITE_NOTADB` – und fragen: Was hat das Scheitern bisher verhindert?

## Fenster (Oktober 2026)

- **`before-quit`: `preventDefault()` hält die übrigen Handler nicht an.** Alle registrierten
  Listener laufen trotzdem – der NDI-Stopp hätte die Ausgabe beendet, obwohl die Rückfrage
  „Wirklich beenden?“ noch offen war und danach „Abbrechen“ kam. Deshalb fragt
  `services/beenden/rueckfrage.ts` als ERSTER Handler, und jeder weitere prüft
  `beendenFreigegeben()`. Beim Schließen des letzten Fensters muss die Frage schon in `'close'`
  kommen – bei `before-quit` wäre das Fenster weg.
- **Electron meldet `'closed'` asynchron.** Wer ein Fenster schließt und sofort ein neues in
  dieselbe Modul-Variable legt (Monitorwechsel der Ausgaben), bekommt das `'closed'` des ALTEN
  Fensters erst danach – ein `win = null` dort verliert das neue Fenster (Zustand „zu“, Schließen
  wirkt nicht, das Fenster bleibt verwaist offen). Immer `const self = win` im Handler und
  `if (win !== self) return`. Regressionstest: `e2e/layout.mjs` (zweimal öffnen, dann prüfen).
- **„Live“-Anzeigen** brauchen die Wahrheit aus dem main (Event), nicht den letzten Klick im
  Renderer: Ausgabefenster schließen auch per Esc oder vom Betriebssystem.
- **`Field` umschließt sein Kind mit einem `<label>`.** Bei einer Knopfgruppe (`Segmented`) gilt es
  für den ersten Knopf: Er hieß „Dokument Dokument“ statt „Handbuch“, und ein Klick auf die
  Beschriftung schaltete still um. Knopfgruppen immer mit `<Field group>`.
- **Tasten eines Werkzeugs, die auf Sendung wirken** (ATEM, 31.10.2026, alle im E2E gefunden):
  Ein angeklickter Knopf behält den Fokus, die Leertaste löst ihn dann erneut aus: Sie trennte die
  Verbindung und öffnete die Sperre. Fokus nach Mausklicks abgeben (`e.detail > 0`), die Taste auch
  im gesperrten Zustand mit `preventDefault` verschlucken, gehaltene Tasten (`repeat`) nie
  wiederholen, und den Griff eines Hebels nicht wie ein Textfeld von der Tastatur ausschließen.
- **Exit-Hooks aus Bibliotheken:** Sie beenden bei SIGTERM gern hart per `process.exit` und übergehen
  Rückfrage und Aufräumen. Nur entfernen genügt nicht, dann gilt das Standardverhalten des Systems
  statt Electrons: eigener Listener mit `app.quit()` (`atemVerbindung.ts`).
- **Ziehflächen brauchen `select-none`, auch drumherum.** Der Hebel hatte `touch-none`, aber kein
  `select-none`, und wer ihn knapp verfehlte, markierte „Cut“ und „Auto“ (ATEM, 1.11.2026). Lag er dann
  in dieser Auswahl, zog Chromium den Text: `dragstart`, `pointercancel`, Verbotszeichen, der Griff
  stand. Sah aus wie ein Fehler am Hebel und trat „ab und zu“ auf. Bedienflächen ganz `select-none`,
  und beim Drücken eine vorhandene Auswahl löschen (Strg+A). Gegen so etwas hilft kein Blick in den
  Code: Bei „hängt ab und zu“ `pointercancel` und `dragstart` im Capture mitschreiben.
- **Gepufferte Felder für Werte, die ein Gerät zurückmeldet, zeigen nach der Eingabe den Stand des
  Geräts** (`NumberField` mit `zeigtMeldung`). `useDraft` übernimmt einen Wert nur, wenn er sich
  ändert; fallen zwei Änderungen in eine gedrosselte Meldung und endet sie beim alten Wert, blieb die
  Eingabe stehen, obwohl das Gerät anderes fuhr (ATEM, 2.11.2026, nur in der langsamen Windows-CI).
  Nachstellen mit zurückgehaltenen Antworten (`halteZurueck()` am Schein-Mischer).
- **Bedeutungsfarben nie aus der Akzentfarbe.** Die ATEM-Steuerung zeigte „gewählt für den Übergang“
  im Akzent. Der ist wählbar, Grün sähe aus wie die Vorschau, und ab Werk ist er fast dasselbe Gelb,
  das sonst „gewählt“ heißt (2.11.2026). Was eine Bedeutung trägt (live, Vorschau, gewählt, Warnung),
  kommt aus festen Tokens; der Akzent bleibt Schmuck und Fokus.
- **Ein Name ist keine Einheit.** `remainingFrames` und „Dauer in Bildern“ klangen nach Videobildern,
  der ATEM zählt ab 50p aber in Schritten von zwei Bildern. Aus Modus und Dauer gerechnet stand „1 s“
  neben einem Übergang von 2 s, und der Plan rechnete mit dem Gegenteil. Was ein Gerät zählt, am Gerät
  messen, und im Code nach dem nennen, was der Wert ist (`rate`, nicht `bilder`).
- **Eine Taste an genau einer Stelle auswerten.** Testbild und Timer schlossen bei Esc doppelt
  (before-input-event im main UND keydown im Renderer) – harmlos, solange ein Druck genügte. Mit
  „zweimal Esc“ hätte so schon ein Druck geschlossen. Tasten der Ausgabefenster nur im main
  (`services/windows/outputWindow.ts`).
- **Drei Kopien laufen auseinander.** Die Ausgabefenster waren dreimal kopiert und unterschieden
  sich nach und nach (Esc ja/nein, Knopf oben/unten, Drosselung an/aus, kein „Monitor wechseln“
  beim Timer). Bei der dritten Kopie einen gemeinsamen Baustein ziehen.
- **Fenster ohne App-Menü** (kleine Werkzeuge): Was app-weit wirkt, darf nicht an einem
  Bedienelement hängen, das dort fehlt. Die Darstellung hing am App-Menü – ein offenes kleines
  Fenster bekam Akzent, Design und Kompaktmodus nie mit. Heute `useAppearanceSync` an der
  App-Wurzel; neue app-weite Zustände ebenso.
- **Feste, auf einem Rechner gemessene Maße** (Fensterhöhe) stimmen unter Linux/macOS (andere
  Schrift) und im Kompaktmodus nicht – am echten Inhalt ausrichten. Messen im versteckten
  Fenster: `requestAnimationFrame`/`ResizeObserver` sind dort gedrosselt, die erste Messung
  synchron.
- **macOS beendet die App mit dem letzten Fenster nicht** – Tests, die auf das Ende warten,
  dort anders prüfen (Fensterzahl).
- **Ein Werkzeug zieht in ein eigenes Fenster – wer schickt ihm etwas?** Der Übergabe-Speicher
  `lib/handoff.ts` lebt je Fenster (zustand ohne Persistenz). Als die NovaStar-Steuerung ein
  kleines Werkzeug wurde (W4, 20. Dezember 2026), hätte „IP im NovaStar-Tool verwenden“ im
  Netzwerk-Scanner die IP ins Leere geschrieben und per `navigate('/tool/novastar')` auch noch
  das Hauptfenster zum Startbildschirm umgeleitet. Bei jedem Umzug nach Aufrufern suchen
  (`grep` nach der Route und der id); Übergabe über den gemerkten Store des Ziels mit
  `flushStore` vor `api.openToolWindow`.

Aus der Playlist ohne Werkzeug (B60, 26.12.2026; in der gebauten App nachgestellt):

- **Was weiterlaufen muss, darf nicht an einem Fenster hängen, das man wegklickt.** Die Vorschau im
  Werkzeug zählte die Zeit und meldete das Ende eines Titels. War das Werkzeug zu, blieb die Playlist
  für NDI und Stream stehen; minimiert hielt Chromium die Vorschau an, mit demselben Ergebnis. Heute
  treibt genau eine Engine, zuerst die, die sendet (`treiber` in `shared/player.ts`). Im Review bei
  jedem Takt in einem Fenster fragen: Was, wenn es minimiert, verdeckt oder zu ist?
- **Eine Meldung an den main nennt, wozu sie gehört.** Zwei offene Fenster meldeten beide „Titel zu
  Ende“, und der übernächste kam. Mit einer Marke, die mit jedem Titel steigt (`seekSeq`), zählt jede
  Meldung nur einmal, und eine verspätete verstellt den neuen Titel nicht. Die Marke ist die des
  Titels, den die Engine gerade zeigt, nicht die aus dem neuesten Stand.
- **Wer übernimmt, holt nach, was schon war.** Das Video des Nachfolgers kann beim Wechsel schon zu
  Ende sein; sein `ended` kam, als es noch nicht zählte, und kommt nicht noch einmal. Beim
  Übernehmen den Stand prüfen, nicht nur auf das nächste Ereignis warten.
- **Ein `<video>` am Ende steht, auch nach einem Sprung zurück.** Es hält dort von selbst an;
  `currentTime = 0` spielt nicht ab. Derselbe Titel zweimal hintereinander blieb deshalb beim zweiten
  Mal stehen, auch auf der Wand (`steht` in `PlaybackEngine.tsx`).

## Ton im Fenster (Testton, 13. November 2026)

- **Vorausplanen heißt nicht nachholen.** Der Testton plant Klicks und Pulse alle 100 ms bis
  0,4 s voraus. Hing die Seite, startete der nächste Takt alle verpassten Ereignisse zugleich:
  nach 1,6 s zwei Polaritätspulse übereinander, Spitze 0,252 statt 0,126 – am Pegel-Deckel
  vorbei (im alten Stand gemessen, `e2e/testton.mjs`). Was beim Planen schon vorbei ist,
  entfällt; das Raster bleibt (`planMetronome` in `_tone/plan.ts`, `beep` in `_tone/engine.ts`).
- **Was man im Betrieb ändert, darf den Ablauf nicht neu starten.** Jede Tempo-Änderung baute
  die Stimme des Metronoms neu, es begann wieder bei der Eins – mit „schneller/langsamer“-Knöpfen
  stottert das (aus dem Code). Fortlaufend planen: der nächste Schlag im neuen Abstand nach dem
  zuletzt eingeplanten, schon Eingeplantes bleibt. E2E: Jeder Abstand ist der alte oder der neue.
- **Overlays am `<body>` beim Scrollen mitlaufen lassen, nicht schließen.** Das ⓘ schloss beim
  Scrollen – ein Klick auf ein ⓘ weiter unten scrollt es aber erst ins Bild, und die gerade
  geöffnete Blase ging wieder zu (`e2e/layout.mjs`). Schließen beim Tippen daneben (capture), denn
  auf dem Handy kommt dabei oft kein `blur` – aber nur mit der Maus schon bei `pointerdown`: Damit
  beginnt auch jedes Wischen, und die Blase ging zu, bevor etwas scrollte. Mit Finger und Stift
  zählt ein `pointerup` nahe am Aufsetzen; `pointercancel` lässt sie offen (B22, `info-tip.tsx`).
- **Wer nach Mausklicks den Fokus wegräumt (Tastenkürzel), lässt Elemente aus, die beim
  Fokusverlust schließen** – das ⓘ trägt dafür `data-infotip`.
- **Ein `error` am `AudioContext` heißt nicht immer „Gerät weg“.** Chromium meldet einen Rechner
  ohne Audioausgabe mit `error` gleich nach dem Anlegen, hält den Kontext an und rechnet nach
  `resume()` auf einem Ersatzgerät weiter. Der Testton wertete jedes `error` als Abbruch: lokal
  grün, auf den CI-Rechnern unter Linux und Windows (ohne Audiogerät) stoppte jeder Start sofort
  (PR 223). Heute bis 1 s nach dem Anlaufen Hinweis und wieder anwerfen, danach Ton aus
  (`deviceError` in `_tone/engine.ts`). Neue Ereignisse am Kontext auch ohne Audiogerät
  durchdenken.
- **Ein angehaltener Ton-Kontext hält auch das Bild an.** Läuft der Ton eines `<video>` über Web Audio
  (`createMediaElementSource`), gibt der Kontext ihm den Takt. Ohne Ausgabegerät steht er, und mit ihm
  jedes Video mit Tonspur: NDI und Stream zeigten nur das erste Bild (B60). Fehlt das Gerät, rechnet
  der Spiegel unter Windows und Linux ohne eines weiter (`setSinkId({ type: 'none' })`, dann
  `resume()`); der Ton liegt dabei so genau beim Bild wie sonst (−6 statt −4 ms, gemessen).
- **Was sich nur einmal anbinden lässt, darf nicht der Probelauf eines Effekts bekommen** (B66, 31. Dezember
  2026). Bei `npm run dev` startet React jeden Effekt erst zur Probe, räumt ihn auf und startet ihn dann richtig
  (StrictMode). `createMediaElementSource` bindet ein `<video>` aber für immer: B65 rief es gleich im Effekt
  auf, der verworfene Lauf bekam die Videos, und NDI und Stream standen beim ersten Titel mit Ton. Vorher stand
  ein `await` davor, und danach war `cancelled` schon wahr – das schützte, ohne dass es jemand wusste. Heute
  steht es da: erst `await Promise.resolve()`, dann `cancelled` prüfen, dann anbinden. Gilt ebenso für
  `transferControlToOffscreen` und `attachShadow`. Und bei jedem `await`, das wegfällt oder nach hinten
  rückt, fragen: Was hat die Pause bisher verhindert? Geprüft wird es mit `E2E_DEV=1` (Skill `electron-e2e`).
- **Ein Ersatz, der läuft, läuft noch nicht im richtigen Tempo – gegen die Uhr messen, auf jedem
  System.** Am Mac waren die Videos mit diesem Ausweg drei- bis viermal zu langsam; gemerkt hat es erst
  die CI (PR 358). Ohne Gerät taktet Chromium den Kontext mit einem Zeitgeber alle 10 ms und lässt aus,
  was zu spät kommt. Auf denselben Zeitgeber wechselt es auch mit Lautsprechern, sobald 30 s lang nur
  Stille kam – und ein Graph, der in Gain 0 endet, ist immer still (Mac der CI: erst 1,00, nach 33 s
  0,44). Dagegen hilft ein Knoten ohne verbundenen Ausgang (Worklet, Analyser): Chromium rechnet ihn
  trotzdem und sucht dann nicht nach Stille. Ohne Gerät spielt der Spiegel am Mac stumm
  (`PlayerNdiOutput.tsx`). Im Review bei jedem Ersatzgerät und jedem „läuft ohne weiter“ fragen: Wie
  schnell läuft es gegen die Wanduhr, auch nach einer Minute?

## Was Electron und das System von selbst tun (10. November 2026)

Vier Funde aus einer Durchsicht der ganzen App, alle in der gebauten App nachgestellt, bevor
etwas geändert wurde (`e2e/haertung.mjs` war gegen den alten Stand in 9 von 10 Schritten rot).
Gemeinsam ist ihnen: Der eigene Code war richtig, die Vorgabe darunter nicht.

- **Electron hängt ein Standardmenü an jedes Fenster, und seine Tastenkürzel gelten auch
  unsichtbar** (`autoHideMenuBar` blendet nur die Leiste aus). Strg+W schloss ein Ausgabefenster
  am „zweimal Esc“ vorbei, Strg+R lud das Hauptfenster neu (Jingles und Testton brachen ab),
  Strg+Minus zoomte, F11 nahm das Vollbild, „View“ führte in der Kundenansicht zu den DevTools.
  Heute `Menu.setApplicationMenu(null)`, macOS mit eigener Vorlage (`appMenuTemplate` in
  `windowPolicy.ts`). Eine neue Rolle dort nur, wenn sie kein Fenster schließt, lädt, zoomt oder
  ausblendet – auch Cmd+H und Cmd+M nähmen eine Ausgabe vom Schirm. Tastenkürzel der App laufen
  über `before-input-event` (main) oder `keydown` (Renderer), nie über Menü-Rollen.
- **Chromium merkt sich den Zoom im Benutzerordner – je Seite, für alle Fenster gemeinsam.**
  Gemessen: `setZoomFactor(0.8)` im Hauptfenster zoomte auch die Timer-Ausgabe und galt nach dem
  Neustart weiter. `loadRoute` setzt ihn deshalb bei jedem Laden auf 1. Wer etwas entfernt, womit
  der Nutzer einen Zustand verstellen konnte, setzt den gemerkten Zustand mit zurück – sonst
  bleibt er für immer stehen.
- **Nichts hält den Rechner wach, nur weil die App etwas zeigt.** Chromium tut das allein für ein
  laufendes Video; Timer, Testbild, pausierter Player und jeder Auftrag liefen in den Standby.
  `energie/wachhalten.ts` fragt den Stand aus `beenden/laufend.ts` alle drei Sekunden ab: Was die
  Rückfrage beim Beenden nennt, hält den Rechner wach, eine Ausgabe oder ein verbundener ATEM auch
  den Bildschirm (`wachBedarf.ts`). Etwas Neues, das läuft, gehört also in `LaufendStand` – dann fragt das
  Beenden danach UND der Rechner bleibt wach; geht es hinaus, auch in `LIVE_KENNUNGEN` (`shared/live.ts`),
  sonst fehlt es in „Jetzt live“. Das gilt auch für alles, was nach dem Ausschalten
  weiterläuft: Seit B42 lädt ein Upload zu Ende, gezählt wurde aber nur die offene Handy-Seite. War
  die Fernsteuerung aus, durfte der Rechner einschlafen, und die App ging ohne Rückfrage zu (B47,
  23.12.2026). Bei jeder Ausnahme von „aus“ fragen: Wer weiß, dass das noch läuft?
- **Und wer weiß, dass es zu Ende ist?** Was kein Ende meldet, hielte den Rechner für immer wach. Es
  zählt deshalb befristet (`ebenNoch` in `beenden/laufend.ts`, zehn Minuten, F26): OSC nach der letzten
  Nachricht, der ATEM nach einem Abriss. Sofort aufhören wäre auch falsch: Schläft der Rechner nach
  einem Aussetzer gleich ein, kommt die Verbindung nie wieder. Im Test beide Seiten der Frist.
- **Ein bekannter Knopf an einem neuen Ort trifft auf einen anderen Zustand** (F25, 26.12.2026). „Vollbild
  beenden“ gab es lange, aber nur im Werkzeug des Players, und dort übernimmt die Vorschau. Mit „Beenden“ am
  Startbildschirm ist das Werkzeug zu: Der Player stand weiter auf „spielt“, hielt den Rechner wach und
  lief beim nächsten Öffnen von selbst los. Alle Tests waren grün, weil sie nur prüften, ob das Fenster
  zugeht. Bei jedem neuen Weg zu einer vorhandenen Aktion fragen: Was ist hier offen, was nicht – und wie
  sieht der Zustand eine Minute später aus?
- **Ändert sich ein Verhalten, prüfen manche Tests danach weniger, ohne rot zu werden.** Seit der Player mit
  seiner letzten Ausgabe anhält, hätten die Lastmessungen in `e2e/stream.mjs` nach dem Neustart des
  Streams ein Standbild gemessen – und bestanden. Nach so einer Änderung in `e2e/` nach denselben
  Aufrufen suchen (hier `streamStop`, `closeOutput`) und je Fundstelle fragen, ob der Schritt danach
  noch misst, was er soll.
- **Wer einen Stand im Takt abfragt, liest nach, was die Abfrage auslöst.** `getTimerNdiStatus()`
  und `getPlayerNdiStatus()` laden über `available` das NDI-Modul; im Takt gefragt, wäre es bei
  jedem Start geladen worden. Dafür gibt es `isTimerNdiRunning()`/`isPlayerNdiRunning()`.
- **Zwei Prozesse auf einem Benutzerordner** überschreiben einander `settings.json` (jeder hält
  sie im eigenen Zwischenspeicher). `requestSingleInstanceLock()` in `main/index.ts`; die zweite
  Instanz endet mit `app.exit(0)`, nicht `quit()` – das liefe durch die `before-quit`-Schritte
  und fasste dabei Einstellungen und Datenbank der laufenden App an. Die Sperre legt den
  Benutzerordner an: Was auf „Ordner fehlt noch“ prüft (`migrateUserData`), läuft davor.
  Nebenwirkung: `npm run dev` startet nicht neben der installierten App (gleicher Ordner).
- **Werte des Systems lesen** (Registry, powercfg, Show-Check): erst in JEDER Stellung am echten
  Gerät nachmessen, dann einbauen. Der Show-Check las „Nicht stören“ aus
  `NOC_GLOBAL_SETTING_TOASTS_ENABLED` – ein Wert von Windows 10, den Windows 11 nicht mehr setzt;
  er fehlte also immer, und „fehlt = an“ machte daraus in jeder Stellung „An“ (Abnahme 10.12.2026).
  Fehlt ein Wert, ist „unbekannt“ ehrlicher als eine Vorgabe; `SHQueryUserNotificationState`
  meldete in allen Stellungen dasselbe und taugt nicht als Gegenprobe.
- **„Das kann Chromium nicht“ messen, bevor die App deswegen ablehnt** (B57, 25.12.2026). Im Code stand,
  PCM-Ton spiele der Player nicht; der Import wies deshalb Kamera-Videos ab, und der Plan wollte ihren
  Ton umrechnen. Gemessen spielt er ihn. Umgekehrt bleibt er bei Dolby, DTS und Apple Lossless stumm,
  ohne einen Fehler zu melden. Bei jeder Liste „kann er / kann er nicht“ fragen: Wer hat das wann
  gemessen? Und was sähe der Nutzer, wenn sie falsch ist – eine Absage oder ein stummes Video?

## Fortschritt und Zustände (Import und Upload, 25. Dezember 2026)

Aus der Abnahme von Matthias: „Analyse ist wenig aussagekräftig“, der Balken stand auf einem Drittel und
sprang dann ans Ende (B55); am Handy war unklar, „ob’s hängt oder funktioniert“ (B56).

- **Ein Balken ohne Zahl darf nicht aussehen wie eine Zahl.** Der Baustein stand fest auf 33 % und
  blinkte. Ohne Zahl läuft er durch (`components/ui/progress.tsx`), mit abgeschalteten Animationen füllt
  er blass die ganze Breite.
- **Welche Arbeit steckt hinter dem Wort, und wie lange kann sie dauern?** „Analyse“ hieß fast immer:
  misst die Lautheit und liest dafür die ganze Datei. Ihren Fortschritt gab es längst (`onProgress`),
  der Import reichte ihn nur nicht weiter. Bei jedem Schritt über ein paar Sekunden: Wie heißt er für
  den, der davor sitzt, und woher kommt die Zahl?
- **Stillstand zeigen statt einer Schätzung.** Eine Restzeit aus altem Tempo läuft weiter, wenn die
  Verbindung steht. Kommt eine Weile nichts Neues, sagt die Anzeige das („stockt seit 12 s“). Und umgekehrt:
  Zwischen zwei Meldungen darf ein Tempo nicht sinken. Erst messen, wie oft überhaupt etwas kommt (Chromium
  meldet beim Hochladen mit 90 KB/s nur alle 1 bis 1,5 s ein Stück, B68).
- **Der Ausgang gehört in den Stand, nicht nur in eine Meldung.** Wer die Meldung verpasst (kein WLAN,
  Seite neu geladen, „Erledigte entfernen“ am Rechner), erfährt sonst nie, dass etwas scheiterte.
- **„Steht nicht in der Liste“ gilt nur, wenn die Liste neuer ist als das Gesuchte.** Die Handy-Seite
  verwarf eine Datei, die der Rechner nach 5 s nicht nannte – der letzte Stand war aber von davor, weil
  die Verbindung hing. Den Zeitpunkt des Stands mitführen und damit vergleichen, nicht mit der Uhr.

## Live-Ausgaben (Stream fürs Heimnetz, 21. November 2026)

Gemeldet aus VLC am PC und am Handy: Hänger von mehreren Sekunden, danach sprang die Anzeige oder
lief schneller. Nachgestellt in `e2e/stream.mjs` (fünf Hänger des main-Prozesses zu 0,8 s: am
alten Stand 3,98 s Rückstand), dann behoben.

- **Die Zeit eines Live-Stroms kommt von der Uhr – auch wenn ffmpeg die Bilder zählt.** ffmpeg las
  rohe Bilder von stdin und leitete die Zeit aus ihrer Anzahl ab; nach einem Hänger setzte der
  Sender den Takt neu an, statt nachzuliefern. Jedes ausgelassene Bild fehlte der Zeit im Strom
  für immer, bis der Puffer des Empfängers leer war. Danach stempelte ffmpeg jedes Bild beim Lesen
  mit der Wanduhr – gestaute paints lagen nach einem Hänger auf einem Haufen, der Ton nicht (ST6).
  Heute zählt ffmpeg die Bilder ab einem Rasterpunkt seit 1970 (`setpts`, `streamArgs.ts`), und
  der Bildtakt schreibt jeden Platz genau einmal: das Bild zu seiner Zeit, fehlt eins, das vorige
  (`stream/bildtakt.ts`). Im Review bei jedem „Takt neu ansetzen“ fragen: Geht dabei Zeit
  verloren, und bekommt jeder Platz genau ein Bild?
- **Ein Takt, der Lücken füllt, wartet, bis eine Weile nichts Neues kam.** Nach einem Hänger kommen
  die gestauten paints nacheinander dran, die Schläge des Takts dazwischen. Füllte ein Schlag die
  Plätze bis zur Uhr mit dem letzten Bild, fielen die echten Bilder danach als „zu spät“ weg
  (gefunden im Test des Bildtakts, bevor es gebaut war). Heute füllt er erst, wenn länger als die
  Geduld (200 ms) kein neues Bild kam – wie der Ton-Takt mit Stille. Im Review bei jedem Takt,
  der „fehlende“ Daten erzeugt, fragen: Was, wenn die echten gerade in der Schlange stehen?
- **Rückstand gleich nach dem Start ist Anlauf, kein „kommt nicht nach“.** Der Stream schreibt beim
  Verbinden alle Plätze seit dem Startpunkt auf einmal (das erste Bild), und danach liest ffmpeg oft
  noch über eine Sekunde nichts – es öffnet den Ton und startet den Encoder (Quick Sync). Zählte
  das mit, stünde nach manchem Start „ffmpeg kommt nicht nach“ im Protokoll (lokal in zwei von
  vier Läufen), und dauerte das Verbinden über 3 s, startete ffmpeg immer wieder neu. Heute zählt
  der Anlauf nicht als Rückstand (`rueckstandOhneAnlauf`), und gemeldet wird erst ab 3 s nach der
  Verbindung. Im Review bei jeder Schwelle für „kommt nicht nach“ fragen: Was misst sie in den
  ersten Sekunden?
- **Wann ein Bild entstand, sagt nur eine Kennung im selben Bild.** Ein Bild aus einem anderen
  Prozess (paint des Offscreen-Fensters) lässt sich weder nach der Reihenfolge noch über eine
  Marke, die im Rückruf daneben gezeichnet wird, sicher zuordnen: Die Marke landete je nach System
  im selben paint oder eines später (macOS 31 % zu 68 %), „erster paint nach der Anzeige“ traf
  unter Last jedes fünfte Mal ein anderes Bild, und 4–5 % der Bilder wurden nie gemalt (ST6,
  #250). Sicher ist nur, was im selben Rückruf in dieselbe Leinwand gezeichnet wird – der Spiegel
  des Players zeichnet darum selbst, mit der Kennung darunter (`shared/bildkennung.ts`). Auch im
  Rückruf gilt die Zeit nur für das Bild, das gezeichnet wird: Chromium wechselt das Bild des
  Videos auf einem anderen Thread, unter Last war es bei `drawImage(video)` oft schon das nächste
  (CI-Linux 25 von 140). Darum `new VideoFrame(video)` zeichnen und dessen Zeitstempel als
  Medienzeit nehmen (`bildDesVideos` in `PlaybackEngine.tsx`). Und die Zeit muss die Uhr sein, nach
  der auch der Ton liegt: Bis ST8 war die Kennung die Wanduhr des Zeichnens, und wie spät der
  Spiegel nach der Medien-Uhr zeichnet, wechselte von Bild zu Bild (macOS-Runner: 10 ms nach, 21 ms
  vor) – der Sender glich nur den Median aus, einzelne Bilder lagen bis ±37 ms neben dem Ton.
  Seither trägt jedes Bild, wann die Medien-Uhr bei ihm stand (`kennungNachMedienUhr.ts`). Ebenso
  die Umrechnung auf die Wanduhr: Die Renderzeit des Tons lief bis dahin über
  `performance.timeOrigin + performance.now()`, die Kennung über `Date.now()` – die beiden laufen
  über Stunden auseinander, der main misst mit `Date.now()`. Und die Kennung gilt dem Bild, das man
  sieht: Zeichnet die verborgene Ebene (nächstes Medium vorgeladen, Fenstergröße geändert), bleibt
  die Leiste – sonst trüge das stehende Bild eine neue Zeit, und im Stream nähme es dem nächsten
  echten Bild den Platz. Im Review bei jeder Zuordnung über Prozessgrenzen fragen: Woran erkennt der
  Empfänger, welches Bild es ist – und läuft seine Zeit nach derselben Uhr wie der Ton?
- **Im paint-Handler nichts Teures, und nichts ohne Abnehmer.** Bei Bildschirm-Skalierung über
  100 % malt ein Offscreen-Fenster nicht genau in der eingestellten Größe (gemessen 641 × 362 statt
  640 × 360 bei 150 %). „Passt die Größe nicht, skalieren“ lief deshalb bei JEDEM Bild im
  main-Prozess, dazu `toBitmap()` (8 MB bei 1080p) auch ohne Zuschauer und ein `invalidate()` im
  Takt. Heute wandelt der Sender nur, solange ffmpeg läuft, und ffmpeg skaliert selbst.
  Nachstellen ohne HiDPI-Bildschirm: `launchApp({ args: ['--force-device-scale-factor=1.5'] })`.
- **Ein Neustart des Kodierers darf die Zeit nicht zurückdrehen.** Auf dem macOS-Runner sprang
  die Zeit im Strom einmal 11,5 s zurück, während die Bilder weiter im Takt kamen – das Zeichen
  eines neu gestarteten ffmpeg, dessen Zeitstempel wieder bei 0 begannen (nachgestellt durch ein
  größeres Offscreen-Fenster: 5,5 s zurück). Neu starten muss der Sender bei jeder anderen
  Bildgröße (auch wenn NDI dazukommt oder geht). Heute behält `-copyts` die absoluten
  Zeitstempel, jeder Start beginnt am nächsten Rasterpunkt der Uhr (`rasterStart`), ein Neustart
  ist eine Lücke von gut einer halben Sekunde; dazu zählen paint-Bilder nur vom aktuellen
  Fenster. Im Review bei jedem
  Neustart eines Live-Prozesses fragen: Was sieht der Empfänger danach?
- **Ton eines Live-Stroms: die Zeit aus der Sample-Nummer, nicht aus dem Lesezeitpunkt** (Stufe
  2, im Labor gemessen, bevor gebaut wurde). Wanduhr-Stempel am Ton setzt ffmpeg erst am Ende
  eines Roh-PCM-Pakets (4096 Samples = 85 ms), und nach einem Hänger kommen die gestauten Blöcke
  als Schub – ffmpeg hält das für eine Lücke (bis 162 ms Versatz). Darum trägt jeder Block des
  AudioWorklets seine Sample-Nummer (`currentFrame`), der Sender legt ihn danach lückenlos an
  seinen Platz (`stream/tontakt.ts`), und ffmpeg rechnet die Zeit nur aus der Samplezahl
  (`asetpts`). Im Review bei jedem zweiten Eingang fragen: Woher kennt ffmpeg seine Zeit?
- **Eine geschätzte Zeit nur dann am Extremwert ausrichten, wenn ihr Fehler nur in eine Richtung
  geht.** Der Ton-Takt nahm den pünktlichsten Block als Anker – richtig für Ankunftszeiten (nur
  zu spät), falsch für Renderzeiten aus dem Spiegel: Holt der Ton-Thread nach einem Stocken auf,
  sind sie zu früh, und der Ton lag um genau diesen Fehler daneben (main f810d49, macOS-Runner:
  −126 ms). Ebenso übernahm jedes Neuansetzen nach einem neuen Weg des Bildes die Zeit des Blocks,
  der gerade kam. Seit #249: Median, und eine bekannte Änderung verschiebt nur. Im Review bei
  jedem Minimum oder Maximum über Messwerten fragen: In welche Richtung kann sich die Messung
  irren?
- **Eine Toleranz stammt aus der Zeit ihrer Messung – wird die genauer, die Toleranz nachziehen.**
  Der Ton-Takt führte erst ab 40 ms nach: passend, als er nur Ankunftszeiten kannte. Mit
  Renderzeit wackelt der Median nur um wenige ms, und seit ST6 liegt das Bild genau an seiner
  Kennung – die 40 ms waren damit der größte Fehler im Strom: Setzte die Ton-Ausgabe des
  macOS-Runners aus, lag der Ton 22, dann 40 ms zu früh (Ton − Bild bis −57 ms bei einer Grenze von
  60), der Takt wusste es und tat nichts. Seither 10 ms mit Renderzeit, 40 nur noch für
  Ankunftszeiten. Im Review bei jeder Schwelle fragen: Für welche Messung wurde sie gewählt, und
  welchen Fehler lässt sie heute stehen?
- **Große Daten an einen Kindprozess nicht über stdin, wenn die Zeit am Lesen hängt.** libuv gibt
  dem Kindprozess unter macOS ein Unix-Socket-Paar mit 8 KB Puffer je Seite; ein Bild des Streams
  (3,7 MB) brauchte Hunderte Runden im Event-Loop des main-Prozesses, und ffmpeg stempelt erst,
  wenn es ganz da ist – unter Last lag es zu spät im Strom (#249). Heute über TCP auf 127.0.0.1.
  Im Review bei jedem `proc.stdin.write` mit großen Puffern fragen: Was passiert mit der Zeit,
  wenn der main beschäftigt ist?
- **Ein Fenster für alle Ausgänge eines Werkzeugs.** NDI und Stream hatten je ein eigenes
  Offscreen-Fenster – der Player dekodierte sein Video dann zweimal, und die Fallen der Fenster
  (`closed` nur vom aktuellen, Stopp mitten im Start) standen doppelt. Neue Offscreen-Ausgaben
  hängen sich an `erfassung/offscreenErfassung.ts`, statt ein Fenster zu öffnen.
- **Electron legt ein neues Fenster höchstens so groß an wie die Arbeitsfläche des Bildschirms** –
  auch unsichtbare Offscreen-Fenster, auch mit `enableLargerThanScreen` (gemessen unter Windows,
  ST7, 22.11.2026). Auf einem 1080p-Bildschirm mit Taskleiste malte so die Vorgabe des Streams
  (1920 × 1080) nur 1920 × 1032, eine breite Wand für NDI nur Bildschirmgröße; aufgefallen erst am
  Windows-Runner mit 1024 breitem Bildschirm. Ein `setContentSize` gleich nach dem Anlegen gilt in
  voller Größe. Im Review bei jedem Fenster mit fester Ausgabegröße fragen: Was, wenn der
  Bildschirm kleiner ist? Prüfen mit einer Größe über jedem Bildschirm (`e2e/stream.mjs`,
  2560 × 1440).
- **Wer Verspätung zählen will, muss vor der Stelle stempeln, die sich verspätet.** „Bild spät an
  ffmpeg“ misst vom paint bis ffmpeg. Stockt der main, kommt aber schon das paint zu spät, und die
  Erfassung stempelt es erst bei der Ankunft – danach geht es schnell, die Zeile bleibt still. Sie
  war schon als Beleg für die Abnahme am Mac genannt (22.11.2026). Fürs Stocken selbst zählt
  `stream/stockWaechter.ts` einen Takt mit monotoner Uhr (#253). Im Review bei jeder
  Protokollzeile, die ein Problem zeigen soll, fragen: Wo entsteht die Verspätung, und wo wird
  gestempelt?

Aus ST9 (Import ließ den Stream stocken, 18. Dezember 2026; gemessen in der echten App):

- **Niedrige Priorität schützt nicht vor allem.** Sie teilt nur CPU-Zeit zu. Ein Decoder mit allen
  Threads belegt auch die zweiten Hyperthreads und den Speicher, und das Kopieren der Bilder im main
  wurde trotz Priorität langsam (5,3 s → 2,0 s; erst 2 Threads je Auftrag: 0,09 s). Ein Labor ohne
  Electron zeigte das nicht (dort reichte die Priorität). Im Review bei jedem „läuft im
  Hintergrund mit niedriger Priorität“ fragen: Ist es CPU-Zeit, die fehlt – oder Speicher, Kerne,
  GPU? Gemessen in der App, nicht im nachgestellten Labor.
- **Ein Lasttest braucht die echte Größe.** Der E2E-Schritt mit dem Stream in 1280 × 720 war am
  alten Stand grün (0,07 s) – er scheiterte nur an der neuen Protokollzeile. Erst in 1920 × 1080
  (wie bei der Abnahme) lag der alte Stand über der Grenze. Gegenprobe heißt: Der Test scheitert
  am alten Stand an der Sache selbst, nicht an einer neuen Zeile.
- **Ein Neustart, der verwerfen soll, beendet den alten Prozess sofort und überhört ihn.** Lief das
  alte ffmpeg noch 2 s aus und schrieb in denselben Strom, lagen seine Bilder zwischen denen des
  neuen (Zeitsprünge +3,3/−3,3 s). Ausgabe nur vom aktuellen Prozess (`if (this.ffmpeg !== proc)`).
- **Wer auf eine Lage wartet, die niemand meldet, fragt im Takt nach** (ST10). Neue Aufträge
  warten, solange zwei Streams laufen; ein Stream oder NDI, das endet, stößt die Schlange aber
  nicht an (`onFfmpegLageWechsel` meldet nur den Wechsel der Priorität, der bei zwei → einem
  Stream ausbleibt). Ohne Takt hätte ein wartender Import bis zum nächsten fertigen Auftrag
  gestanden – also womöglich nie. Im Review bei jedem „wartet, bis …“ fragen: Wer sagt Bescheid,
  wenn es so weit ist? Und den Takt nur, solange etwas wartet, die Lage einmal je Durchlauf.

## Bilder, PDF und fremdes HTML (Phase 1 Mini-Manual, 16. Oktober 2026)

- **Nicht übernehmen, was ein Werkzeug „sicher“ tut – messen.** Electrons `nativeImage`
  ignoriert die EXIF-Ausrichtung: Ein hochkant gehaltenes Handyfoto käme quer an. Die App liest
  die Ausrichtung selbst und dreht (`services/fotos/fotoImage.ts`); Test mit einem JPEG, dem
  eine EXIF-Ausrichtung 6 eingesetzt wurde (`e2e/fotos.mjs`, Farben oben/unten prüfen).
- **Neu kodieren entfernt Metadaten** (GPS des Aufbauorts) – gewollt bei allem, was an Kunden geht.
- **Inhalte aus fremden Dateien nur unter ihrem geprüften Hash ablegen**, sonst ersetzt eine
  präparierte Datei ein Foto einer anderen Planung (`extractFotos` in `projectFiles.ts`).
- **Fremdes HTML in einem Fenster lädt alles, was es nennt** – auch `file://server/…` (UNC,
  Windows meldet sich an) und protokollrelative Adressen (`//host/x` wird bei einer Datei-Seite
  zu UNC). Eigene Partition mit Anfragefilter, Gegenprobe mit lokalem Spion-Server.
- **URLs über 2 MB** (`data:`) lehnt Chromium ab – große Inhalte über eine temporäre Datei laden.
- **Nummern im Text müssen zur Reihenfolge der Ausgabe passen.** Das Handbuch gab die
  Fehlerfälle nach Bereich gruppiert aus, nummerierte sie aber nach der Liste – „6.“ stand vor
  „2.“, und „weiter mit Fall 3“ suchte man vergeblich. Aufgefallen erst beim Ansehen des PDFs
  (Skill `electron-e2e`, „PDF ansehen“); Test `seiten.test.ts` prüft die Reihenfolge.
- **Stilwerte aus Einstellungen oder Dateien nie ungeprüft ins CSS** (Akzentfarbe als Hex prüfen,
  sonst Vorgabe) – `red;}body{display:none` wäre sonst ein Stylesheet.
- **Bilder als Flex-Kind brauchen `align-self`** (oder einen Block drumherum): In einer
  Flex-Spalte streckt der Browser ein `<img>` auf die volle Breite und begrenzt nur die Höhe –
  das Deckblatt-Foto war verzerrt (17.10.2026), obwohl `max-width`/`max-height` gesetzt waren.
  Im Test **Hochformat** nehmen: Ein Querformat blieb in der schmalen Vorschau unter der
  Höhengrenze, der Test war auch ohne Korrektur grün (Gegenprobe!).

## Fremde Programme (YouTube-Downloader, 31.10.2026)

- **Code 0 heißt nicht: Ergebnis da.** yt-dlp überspringt einen vergebenen Dateinamen und meldet
  Erfolg („Fertig“ nach zwei Sekunden, Datei fehlte: Arte nennt jede Folge nur „Tracks“, im Ordner
  lag eine andere). Ebenso eine leere Playlist. „Fertig“ erst, wenn das Programm das Ergebnis
  ausdrücklich genannt hat (`--print after_move:…`), sonst Fehler.
- **Eine Pipe unter Windows ist nicht UTF-8.** Ohne Konsole schreibt ein Programm in der
  Systemkodierung: `ä` kam als Byte 0xE4, in Node als „�“, `：` fehlte ganz. Kodierung erzwingen
  (`--encoding utf-8`) und `stream.setEncoding('utf8')` statt `chunk.toString()`, sonst zerreißt
  ein Zeichen an der Grenze zweier Stücke. Im Labor wie die App starten: `spawn` mit
  `windowsHide`, Rohbytes ansehen. **Lesen nie bei einem Dekodierfehler beenden:** Hört der
  Leser auf, ist die Pipe zu, und das Programm scheitert beim nächsten Schreiben – yt-dlp unter
  Windows mit „Unable to download video: [Errno 22] Invalid argument“, noch vor dem ersten
  Fortschritt. Gesehen im MottulVideoLoader (Rust, `lines()` endete am Byte 0xA0 eines
  ARTE-Titels, 7.11.2026); die Mottulbox war durch `--encoding utf-8` und `setEncoding` sicher.
- **Pfade nie aus Anzeigezeilen lesen.** Sie sind für Menschen geschrieben und können von dem
  abweichen, was auf der Platte liegt. Einen eigenen, maschinenlesbaren Weg nehmen.
- **`shell.showItemInFolder` schweigt bei einem Pfad, den es nicht gibt** (gemessen: kein Fenster,
  kein Fehler). Ein falscher Pfad fällt also niemandem auf; im E2E prüfen, dass die Datei existiert.
- **Eine Sicherung kann selbst schaden: an den Wiederholungsfall denken.** Die erste Fassung lud
  bei vergebenem Namen immer unter eindeutigem Namen – eine erneut gestartete Playlist hätte jede
  Folge doppelt geladen, die yt-dlp vorher übersprang. Erst der Vergleich der Länge trennt
  „dasselbe Video“ von „anderes Video, gleicher Name“.
- **Die letzte Fehlerzeile nennt oft nicht die Ursache** (7.11.2026). Mit Firefox-Cookies kam
  „age-restricted“, Cookies und Konto stimmten aber. `yt-dlp -v` zeigte `JS runtimes: none`:
  Seit 2025.11 löst yt-dlp YouTubes Prüfaufgaben nur mit einer JavaScript-Laufzeit, ohne sie fiel
  der Zugang weg, der das Video geliefert hätte. Fremde Fehler mit `-v` nachstellen und die
  Warnungen davor lesen; ein selbst aktualisiertes Programm ändert seine Voraussetzungen. Electron
  bringt Node mit (`process.execPath` + `ELECTRON_RUN_AS_NODE=1` nur im Kindprozess).
- **ZIP unter Windows mit dem tar von Windows, nicht mit Expand-Archive** (Windows-CI und `main`
  rot ab 21.11.2026). Läuft ein Node-Skript unter PowerShell 7 (CI, Windows Terminal), erbt das
  gestartete `powershell` (Windows PowerShell 5.1) deren `PSModulePath` und lädt die Module von 7.
  Seit 7.6.10 (Archiv-Modul 1.2.7) ruft deren `Expand-Archive` eine .NET-Überladung, die es in
  5.1 nicht gibt: Fehlermeldung, **Exit-Code 0**, nichts entpackt – und die Meldung danach riet
  auf den Virenscanner. Deshalb `%SystemRoot%\System32\tar.exe` (bsdtar, kann ZIP; das tar aus Git
  im PATH kann es nicht) wie `ffmpegUpdate.ts` und beide Download-Skripte in `scripts/`. Muss
  doch Windows PowerShell ran: ohne `PSModulePath` starten (`windowsPowerShellEnv()` in
  `scripts/fetch-electron-bin.mjs`) und das Ergebnis prüfen, nie den Code. Nachstellen ohne
  PowerShell 7: ein Ordner `Microsoft.PowerShell.Archive` mit einem `Expand-Archive`, das
  `[System.IO.Compression.ZipFileExtensions]::ExtractToDirectory($zip, $ziel, $true)` aufruft,
  vorn in `PSModulePath`; `powershell` mit `-ExecutionPolicy Bypass` (sonst lädt das Modul gar
  nicht). Ob ein Runner-Update schuld ist: Zeile `Image`/`Version` im Log von grünem und rotem
  Lauf vergleichen, die Liste der Programme verlinkt der Log selbst.

## Netzwerk (Scanner, 1.11.2026)

- **Eine Deckelung für den Aufwand ist kein Filter fürs Ergebnis.** `hostRange` kürzt ein /16 aufs
  /24 um die eigene Adresse, und dieselben Grenzen verwarfen auch ARP und mDNS. Ein ATEM ohne DHCP
  (169.254.36.88 neben 169.254.164.96) fehlte im Scanner, obwohl `arp -a` ihn zeigte. „Gehört
  dazu“ entscheidet das echte Netz (`inSubnet`), und was der Sweep nicht erfasst hat, wird gezielt
  nachgeprüft (`probeExtra`).
- **Mehrere Adapter können im selben Netz liegen.** Kabel zum Mischer und Loopback-Adapter hatten
  beide 169.254.x.x/16 mit gleicher Metrik: Ohne Bindung entscheidet die Route, und `addMembership`
  ohne Adresse nimmt den bevorzugten Adapter, meist das WLAN. Absender festlegen: `localAddress`
  (TCP), `bind(0, adresse)` (UDP), `addMembership(gruppe, adresse)` + `setMulticastInterface`, unter
  Windows `arp -a -N adresse`. Gemessen: über Ethernet antwortet der Mischer, über Loopback nicht.
- **Langsame Systembefehle nicht vor die Anzeige hängen.** PowerShell braucht unter Windows 2–3 s
  bis zur ersten Ausgabe. Was nur Komfort ist (Adapter-Namen), bekommt einen eigenen Kanal und kommt
  nach; die Liste selbst bleibt sofort da. Ausgabe per `[Console]::OutputEncoding` auf UTF-8 setzen.
  Das Zeitlimit großzügig wählen, weil niemand darauf wartet: Kalt und auf einem ausgelasteten
  Rechner brauchte die Abfrage 10,3 s, mit 10 s Grenze kamen gar keine Namen (Windows-CI,
  16.11.2026; jetzt 20 s in `services/netscan/netNames.ts`).
- **Was an Geräte im Einsatz geht, hält ein Test fest (F21, 4.12.2026).** Der Scanner läuft in
  Netzen, in denen gerade eine Show fährt. Jedes Paket, das er sendet, steht Byte für Byte in
  `netscan/senden.test.ts` (Ziel, Port, Anzahl, auch mit „Nur zuhören“); ein neues kommt erst nach
  dem Eintrag im Katalog und der Prüfung „liest nur“ dazu (Skill `netzwerk-scanner`). Was einzelne
  Adressen anspricht, gehört hinter `!listenOnly`. Antworten von Geräten sind fremde Eingaben:
  Länge und Format prüfen, Steuerzeichen weg, kürzen. Kein Test sendet ins echte Netz – Attrappe
  oder Schein-Gerät auf 127.0.0.1, und jede Rundfrage bekommt im Test einen eigenen Port, auch
  die, um die es nicht geht.
- **Die MAC allein ist kein Gerätetyp.** Früher machte die Blackmagic-MAC jedes Gerät zum ATEM,
  auch einen HyperDeck; seit die Hersteller aus dem IEEE-Register kommen, hätte „Sony mit
  Web-Oberfläche“ jeden Fernseher zur Kamera gemacht. Eine neue Regel aus dem Hersteller am echten
  Register gegenprüfen: Welche Geräte dieses Herstellers hängen sonst im Netz?

## Tests

- **Tests laden nichts aus dem Netz – auch nicht nebenbei.** Jeder E2E-Start lud wegen der
  yt-dlp-Prüfung beim Start yt-dlp herunter; die gesperrte `yt-dlp.exe` machte die Windows-CI
  immer wieder rot (Aufräumen mit EPERM), obwohl kein Schritt fehlschlug. Hintergrund-Arbeit, die
  die App beim Start anwirft (Downloads, Prüfungen), im Harness abschalten; Aufräumen darf nie
  einen Lauf scheitern lassen (`e2e/harness.mjs`).
- **Ein Messskript ist keine Gegenprobe.** Das erste Skript zum PDF-Weg zeigte einen Absturz der
  ganzen App bei einer `data:`-URL über 2 MB – er kam aber vom Skript (es druckte nach dem
  Ladefehler weiter). Die echte App warf nur `ERR_INVALID_URL`. Aussagen über das Verhalten der
  App erst nach der Gegenprobe in der App (E2E gegen den alten Stand) in Doku und Commits schreiben.
- **Ein Test darf die Regeln der App nicht umgehen.** Der RTA-Test startete Chromium mit
  `--use-fake-ui-for-media-stream` – das übergeht den Berechtigungs-Handler der App, der Test
  war grün, in der echten App hätte „Messen“ mit „Zugriff verweigert“ geendet (Oktober 2026).
  Prüfen, was ein Testschalter außer dem Gewünschten noch abschaltet; danach eine Gegenprobe
  gegen den alten Stand: Der Test muss dort scheitern.
- **Erwartungen, die nie scheitern können** (beide im eigenen Review gefunden, 18.10.2026):
  `expect(liste).not.toContain(expect.stringMatching(/…/))` – `toContain` vergleicht strikt, ein
  Matcher-Objekt ist nie enthalten, das `not` ist also immer wahr; stattdessen
  `expect(liste.some((t) => /…/.test(t))).toBe(false)`. Und kein stilles `if (…) return` im Test,
  wenn eine Vorbedingung fehlt – dann prüft er nichts und bleibt grün; die Vorbedingung selbst
  erwarten (`expect(ids).toContain('lib-wand-dunkel')`).
  Dasselbe gilt für `continue` in einer Schleife über alle Werkzeuge: Der Schritt „Tastatur“
  übersprang still jedes ohne Feld (B70). Mitschreiben, was übersprungen wurde, und die Liste
  erwarten (`['rta']`).
- **Zufall im Test festlegen – und jeden Wurf darüber hinaus scheitern lassen.** „Danach bleibt
  derselbe Eintrag“ ist auch dann grün, wenn der Code neu gewürfelt hat und zufällig dasselbe
  herauskam (P7, 15.11.2026). `vi.spyOn(Math, 'random')` mit einer Vorgabe, die wirft, dazu je
  erwartetem Wurf `mockReturnValueOnce` (Muster `playerState.test.ts`, „Zufall“); nach jedem Fall
  `vi.restoreAllMocks()` – `vitest.config.ts` setzt kein `restoreMocks`, der Spion bliebe sonst
  für die folgenden Tests stehen.
- **Ein Zähler für etwas Laufendes hat viele Ausgänge, und vergisst einer das Abmelden, bleibt er
  stehen** (Uploads vom Handy, B47: Der Rechner schliefe nicht mehr ein, bis man die App beendet).
  Eine Menge statt einer Zahl (`Set`, dann zieht kein Weg doppelt ab), abgemeldet an der einen Stelle,
  durch die jeder Fehler geht, und am Ende des Erfolgswegs per `finally`. Im Test je Ausgang ein Fall,
  der an der Antwort prüft, dass es der gemeinte war, und den Unterschied zum Stand davor misst: Mit
  festen Zahlen machte ein einziges vergessenes Abmelden 12 Tests rot, auch unbeteiligte.
- **Zeitprüfungen im E2E messen leicht den Rechner statt der App.** Erwartet ein Test, was seine
  eigenen Pausen ergeben sollten (Klicks alle 500 ms, also 120 BPM), oder jeden Schlag eines
  Takts, wird er auf dem macOS-Runner rot, obwohl die App richtig rechnet (`main` rot nach #226,
  #227, #230, #233 und #236, 14. bis 16.11.2026). Im Review fragen: Rechnet der Test mit den
  Zeitstempeln, die die App sieht – bei Takten in der Zeit des Audio-Kontexts, nicht der Wanduhr?
  Lässt er zu, was die App mit Absicht tut (einen verpassten Schlag auslassen)?
  Misst er nach einer gestörten Messung den nächsten Zyklus, statt die Erwartung aufzuweichen?
  Liest die App selbst eine Uhr (Sperre nach einem Klick), hält er diese an (`mitStehenderUhr`)?
  Und wird er weiter rot, wenn die App wirklich falsch liegt (Neubeginn, Doppelklick, vertauschte
  Kanäle)? Muster und Nachstellen: Skill `electron-e2e`, „Zeitabstände“.

- **Reine Module importieren Stores anderer Werkzeuge nur als Typ.** Ein Store zieht `api`
  (`window.api`) mit – in den Node-Tests gibt es kein `window`, der Test bricht schon beim Import.
  Was ein reines Modul an Werten braucht (Beschriftungen, Tastenkürzel), liegt in einer eigenen
  Datei ohne Store (`osc-control/labels.ts`, `jingle-player/hotkeys.ts`, der Store exportiert es
  weiter); die Oberfläche lädt den Store erst beim Klick per `await import(…)` (Übernahme ins
  Mini-Manual, 23.10.2026). Ebenso Druck-HTML: Wer `PrintDialog` füttert, baut das HTML in
  einer eigenen reinen Datei (`packing-list/printHtml.ts`, `led-wall/printHtml.ts`) und testet dort.

## Vor dem Abschluss

Hat der Befund ein Gegenstück in der echten App? Mit `/electron-e2e` nachstellen, bevor man
ihn behebt, und danach als Regressionstest behalten. Behebungen einzeln bestätigen: Ein Teil der
Befunde war real, aber geringfügig (Durchsatz statt Datenverlust), ein Teil nicht haltbar
(Preset-Migration, fehlender EventSource-Schutz auf einer reinen Anzeigeseite) – das Gewicht
benennen, nicht alles gleich schwer nehmen.

Für ein großes Review mit mehreren Prüfern (Sicherheit, Build, Bedienung): die Aufträge und die
Negativliste in `pruefauftraege.md` in diesem Ordner.
