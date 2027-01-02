---
name: electron-e2e
description: E2E-Tests der gebauten Mottulbox-App mit Playwright schreiben, ausführen und Fehler daran suchen. Verwenden, wenn Oberfläche, IPC, Ausgabefenster, Fernsteuerung oder Importe geändert wurden oder ein Verhalten in der echten App geprüft werden soll.
---

# Electron-E2E

Ausführen: `npm run e2e` (baut die App, dann alle Skripte) oder gezielt
`npm run e2e -- timer player`; ohne neuen Build `npm run e2e:run -- smoke`. Skripte liegen in
`e2e/`, `run.mjs` kennt sie über die Liste `all` – **ein neues Skript dort eintragen**.
Arbeitet gerade jemand am Rechner: siehe „Unsichtbar und stumm“ unten.

| Skript | Prüft |
|---|---|
| `smoke.mjs` | Start, Kachelhöhen (Kacheln eines Rasters gleich hoch, in beiden Anordnungen – Symbol über dem Namen und daneben –; die Anordnung in settings.json gemerkt), kein Name einer Kachel abgeschnitten (1366 × 768, beide Anordnungen und alle drei Größen: höchstens zwei Zeilen – gezählt nur unter Windows und macOS –, gleich hoch), die Kachel des Players mit offener Ausgabe (Fenster, nicht Vollbild): Symbol mittig bzw. links, roter Punkt (`danger`) oben rechts am Symbol, Stern rechts – beide Anordnungen, alle drei Größen –, der Stern öffnet das Werkzeug nicht; derselbe Punkt, wenn nur NDI läuft (E6: Das Modul fehlt in der CI, der Schritt schickt `player:state` mit `ndiActive` selbst an die Fenster); sechs Kategorie-Titel mit Symbol in eigener Farbe und der Zahl der Werkzeuge (B31); Farbe einer Favoriten-Kategorie über das Menü an der Überschrift – Strich und Symbol in der Farbe, Block getönt (auf das Ende von `transition-colors` warten), in settings.json gemerkt, danach wieder ohne; der Stern eines Favoriten ist in der Kategorie ohne Maus unsichtbar (Deckkraft 0), unter „Alle“ sichtbar; keine Beschreibung abgeschnitten (nur Windows; beide Anordnungen, auch in den Favoriten, deren Pfeile keinen Platz mehr freihalten – drei Sterne gesetzt und wieder gelöscht); in den Favoriten überdecken sich Stern, „In neuem Fenster öffnen“ und die Pfeile zum Verschieben nicht, der Stern auch nicht den Namen (1366 und 1920 px, beide Anordnungen, alle drei Größen; gemessen wird auch, was erst beim Darüberfahren erscheint – am alten Stand rot mit „Fenster über Pfeile“), Suche, Werkzeug öffnen, Programmbrücke, Datei-Dialoge merken sich den Ordner; Kundenansicht (B11, je eine zweite App mit `settings: { kioskToolId }` und `startMitschrift.cjs`): Die erste geladene Adresse endet auf `/tool/media-info?kiosk=1`, der Startbildschirm stand nie im Dokument, Strg+Umschalt+K führt hin; ein unbekanntes Werkzeug landet auf dem Startbildschirm – zugleich die Gegenprobe, dass die Mitschrift ihn sieht; keine Konsolenfehler |
| `schnellzugriff.mjs` | „Zuletzt benutzt“ am Startbildschirm (B18: umgekehrte Reihenfolge, kleines Fenster zählt, nicht mit Suchtext oder unter „Favoriten“, nach Neustart noch da) und Strg+K (B2: Treffer, Pfeile im Kreis, Fokus zurück, keine Taste kommt beim Werkzeug darunter an; nicht im kleinen Fenster, über einem Dialog, in der Kundenansicht) |
| `jetzt-live.mjs` | Leiste „Jetzt live“ am Startbildschirm (F25), Ausgaben nur als Fenster: ohne Ausgabe keine Leiste; Testbild auf → rot getönt (`farbeIst` gegen ein Probe-Element), direkt unter der Kopfzeile, die Kacheln rücken darunter, ein anderes Testbild steht sofort da; Stage-Timer mit Abschnitt und mitlaufender Restzeit, angehalten sagt sie es; „Beenden“ per `dblclick` fragt einmal (`fragenHalten`: Rückfragen mitschreiben und offen halten, bis `resolveConfirm` kommt), vorgewählt „Abbrechen“, danach alles wie vorher; mit „Beenden“ geht nur diese Ausgabe zu, der Timer läuft weiter; geht sie derweil von selbst zu, trifft die Antwort nichts anderes; Klick auf den Namen öffnet das Werkzeug, Leiste dort weiter live; Info-Zeile für Name und Knopf; fünf Felder zugleich (gemeldet per `live:onStand`, Titel und Zeit per `player:state`/`timer:state`) bei 1920 × 1080, 1366 × 768 und 1024 × 600: jeder Knopf trifft (`elementFromPoint`), die Restzeit ist ganz zu lesen, nichts scrollt quer, Maße im Protokoll; Video-Player mit Clip (Titel, Restzeit, „angehalten“; Fenster von außen geschlossen, während das Werkzeug offen ist – die Vorschau spielt weiter; vom Startbildschirm aus beendet – die Frage sagt „Der Player hält an.“, er steht an derselben Stelle und läuft beim Öffnen des Werkzeugs nicht los; braucht ffmpeg); stille Jingles im eigenen Fenster (überall 1024 × 700, Schublade zu), minimiert – der Name holt es hervor, „Beenden“ stoppt sie dort –, Testton im kleinen Fenster (als einziger Schritt kurz zu hören); jeder Wechsel steht nach höchstens 1,5 s da, je Weg zweimal auf und zu (sonst fände ihn erst der Takt des Wachhaltens, 3 s: gegengeprüft, alle 16 rot); ein anderer Monitor zwischen Frage und Antwort (Ersatz für `live:beenden`, da der CI der zweite fehlt): neue Frage mit dem neuen Ziel |
| `startMitschrift.cjs` | kein Skript: `launchApp({ args: ['-r', <Pfad>] })` lädt es vor dem ersten Fenster; im main schreibt es jede Navigation mit (`globalThis.__geladen`), als zusätzlicher Preload merkt es sich per `MutationObserver`, ob das Suchfeld des Startbildschirms je im Dokument stand (`<html data-startbildschirm="ja">`) – Playwright sieht ein Fenster erst, wenn es geladen ist, ein Aufblitzen ist dann vorbei |
| `layout.mjs` | Werkzeug-Muster: Kopfleiste, Einstellungs-Dialog (bei 1024 × 600 ganz im Fenster, kein Bereich scrollt – Nachladendes wie Versionen vorher abwarten –, Tab bleibt im Dialog, Fokus zurück zum Knopf; er merkt sich den Reiter – im Test immer ausdrücklich `getByRole('tab', …)` wählen), Bereich „Tastenkürzel“ (B20: nichts abgeschnitten, passt auch mit Verdana – die Schriften von Linux und Mac sind breiter, ein unter Windows gerade passender Text bricht dort um; Tasten am Mac anders geschrieben), Leiste/Schublade von LED-Wall, Netzwerk-Scanner (auch Adapter-Namen: unter Windows muss die PowerShell-Abfrage etwas liefern; Vorwahl des Adapters, B3, mit zwei Schein-Adaptern über den ersetzten Handler `netscan:interfaces`: nicht der Anschluss ohne DHCP, der vorn steht, und beim nächsten Öffnen der selbst gewählte), YouTube-Downloader und Packliste, yt-dlp im App-Menü, App-Menü (13 Akzentfarben), Schublade (anheften/lösen/schließen, je Werkzeug gemerkt; bei 1024 px schwebt sie trotz „angeheftet“ – `data-pinned="false"`, Nadel `aria-disabled` und ausgegraut mit Hinweis, ein Klick darauf ändert nichts –, bei 1366 px wieder `true`; ein Klick in die Arbeitsfläche schließt nur die schwebende, oben rechts auf den Rand des Inhalts, vorher per `elementFromPoint` geprüft, dass dort nichts Bedienbares liegt; ein angefangenes Zahlenfeld „Breite“ der Wand kommt dabei an – ohne `blur()` vor dem Schließen ging es verloren, gegengeprüft), ⓘ (Klick daneben schließt; mit dem Finger, B22, Helfer `mitFinger`: Wischen in der Schublade lässt die Blase offen und im selben Abstand unter ihrem ⓘ, ein Zug über 25 px, wo nichts scrollt, ebenso, ein Tipp daneben schließt sie; es steht neben seiner Beschriftung, B51: je `Field` der Player-Schublade die Mitte des ⓘ gegen die der ersten Textzeile, höchstens 1 px), Knöpfe der Kacheln mit dem Finger (B19: Deckkraft mal die ihrer Leiste – Stern, „In neuem Fenster öffnen“ und Pfeile mit der Maus 0, nach einem Tipp daneben 0,5, nach einer Mausbewegung wieder 0; an den OSC-Kacheln nach dem Tipp 1, mit Tab nur an der eigenen Kachel), Ausgabe-Leiste live/aus (Esc und Schließen von außen), Monitorwechsel von Testbild- und Player-Ausgabe, Auftrags-Leiste, LED-Wall (Projekt-Leiste, Reiter, Draufsicht nur mit Curving, Kette zeichnen; Kreissegment aus Bogenlänge, F18: uS2+, „Segment“, Vorgabe „Bogenlänge“, 6 m, Stichhöhen 0,5 · 1 · 1,5 m – Gesamtwinkel 35°, 72,5°, 122,5°, immer 12 Module, Sehne und Radius aus den Kacheln der Draufsicht per `readout`; die markierte Zeile der Liste (`radio` mit `checked`) liegt in ihrem sichtbaren Teil, das SVG der Draufsicht hat 12 `path` und ändert sich; ein Tipp auf die Zeile 60° setzt „0,768“; danach zurück auf Sehne und flaches Modul), NovaStar-Steuerung (W4, kleines Fenster nur in der App): `scheinProzessor()` lauscht auf 127.0.0.1 (Port 0), zerlegt die Rahmen und prüft per `erwarte(register, daten)` die Bytes je Befehl; ohne Verbindung alles gesperrt, verbunden `assertFits` und Schieber, Blackout und Preset 3 im Fenster; Helligkeit über den Setter des Prototyps plus `input` (`fill` auf `range` erreicht React nicht), 40 % → `[102]`; „rot“ per `istRot` (Probe-Element `hsl(var(--destructive))`, vorher Maus auf `header [data-info-aus]`); Roh-Befehl aufklappen und mit angehängter Prüfsumme Byte für Byte senden; „Wirklich beenden?“ nennt die Verbindung, „Abbrechen“ lässt sie (F26, `beendenNennt`); „Trennen“ – der Server sieht keine Verbindung mehr; IP und Port nach Schließen und Öffnen gemerkt. Kleine Werkzeuge im eigenen Fenster (Kachel, Umleitung, eines je Werkzeug, Breite/Lage gemerkt, Höhe folgt dem Inhalt ohne Sprung, zweispaltig, 320 px ohne Querscrollen, Kompaktmodus live, gehen mit dem Hauptfenster, ab Werk kein Feld mit `aria-invalid`); Fehleingaben in Rechnern (`aria-invalid` bei „abc“ im Kreisrechner, nicht bei leer oder „2,5“; im Timecode-Rechner bei „01:00:00:25“ mit 25 fps, im Feld der ersten Karte – die zweite ist im 520-px-Fenster ab Werk zu; „Frames (gesamt)“ bei „-5“ und „1,5“); Stromlast als Pilot des neuen Aufbaus der Rechner (880 px: beide Karten offen nebeneinander; 393 px – Breite per `setContentSize`, Schließen und Öffnen: die zweite Karte `aria-expanded="false"` mit Kurzfassung „7 Geräte je Kreis“, aufgeklappt nach Schließen und Öffnen noch offen; keine `select`; „Max. Geräte“ über dem ersten Feld; Knopfgruppen 3∼ · 32 A · 80 % Dauer = 33 Geräte; danach wieder 880 px, sonst wären die Karten in „alle kleinen Werkzeuge“ nicht nebeneinander; Kartenköpfe per `h2 > button[aria-expanded]` zählen – das ⓘ trägt auch `aria-expanded`); Rigging, Kameraobjektiv und Timecode (K6) je ein Schritt nach demselben Muster (Helfer `kartenKopf`, `knopf`, `antwortZuerst`, `keineKurzeListe`, `mitBreite`): Kurzfassungen „141 kg je Strang · 45°“, „Vollformat · 200 mm“ (beim Kameraobjektiv ist die erste Karte die zugeklappte) und „00:05:30:00“, Bridle mit 8 m Punktabstand „So nicht anschlagen“ (63°) direkt unter der Antwort, Telekonverter 2× („Amerikanisch · 86 %“), Framerate 29,97 DF (107892 Frames); der Timecode öffnet ab Werk mit 520 px – für „breit offen“ zieht der Schritt ihn live auf 880 px und stellt am Ende 520 zurück; ebenso Beamer-Lumen (Umgebungslicht per Knopf mit der Erklärung `umgebungslicht-text`, „Tageslicht“ macht 6.500 lm „zu dunkel“; die Bewertung mit einem Symbol der Statusstufe prüft dieser Schritt, weil ihre Karte im 520-px-Fenster ab Werk zu ist) und Audio-Delay („74 dB in 20 m“); Projektionsverhältnis (im 520-px-Fenster „Objektiv & Abstand“ zu mit „TR 1,6 · 8 m“, live auf 880 px offen, aufgeklappt gemerkt; Seitenverhältnis per Knopf, bei 320 px zwei Reihen zu je drei); RTA: in den aufgeklappten Karten nur „Eingang“ als Liste (`select.labels`), neun Knopfgruppen, „Mittelung“ im breiten Fenster eine Reihe, bei 320 px zwei; Rechner merken sich die Eingaben (K4: Kreisrechner Durchmesser 3, zu und auf – 3 steht da, Radius 1,5; „Zurücksetzen“ – 1, der Knopf ist weg, auch nach erneutem Öffnen; Stromlast 3∼ mit 400 V bleibt); jeder Schritt, der Werte eines Rechners verstellt, endet mit `zuruecksetzen(w)`, und „alle kleinen Werkzeuge“ prüft für die Rechner aus `MERKEN`, dass keiner „Zurücksetzen“ zeigt (der RTA hat einen eigenen Knopf dieses Namens); Curving-Rechner (G14, eine Karte, daher nicht in `TWO_COLUMNS`): bei 880 px Antwort links neben dem ersten Feld und darüber, bei 393 px höchstens 657 px hoch, die Liste `Baubare Stichhöhen` scrollt in sich, Tipp auf die Zeile 72,5° – „1,005“ im Feld, `curving-gebaut` „→ 1,005 m“, `curving-module` „12 Module · 72,5°“; Vorgabe Sehne mit 1,5 m – „13 Module · 105°“, keine Liste; Kreis – `curving-radius` „R 0,955“, acht Vollkreise, samt „Zurücksetzen“ höchstens 657 px hoch mit grobem Zeiger wie am Handy (B36: Helfer `mitGrobemZeiger` schaltet per CDP `Emulation.setTouchEmulationEnabled` `pointer: coarse` ein und danach aus – mit der Maus sind die Zeilen niedriger, die Grenze griffe am alten Stand nicht; Höhe per `seitenHoehe`; nur unter Windows, mit breiterer Schrift bricht der Kopf der Antwort um, B37), nach Schließen und Öffnen noch gewählt; danach `zuruecksetzen` und wieder 880 px; Betrachtungsabstand & Schrift (G1, in `TWO_COLUMNS`): bei 880 px beide Karten offen, die Antworten per `data-testid` `vd-abstand` und `vd-schrift` („2,6 m … 8,9 m“, „116 mm … 27 pt“), Ablesungen 2.304 px, 12 Module, 64 px (die letzte hat ein ⓘ: Ihre Beschriftung enthält dann den Knopf, `readout()` findet sie über „Erklärung zu „…““ – mit `getByText(label, { exact: true })` allein lief der Schritt am 6. Dezember 2026 in der CI 30 s ins Leere); bei 393 px „Schrift“ zu mit „116 mm · 27 pt“, „Abstand“ mit „ab 2,6 m“, passt ohne Scrollen; 5 m und „knapp“ – „Zu wenige Pixel“, Kurzfassung „15 mm · 3 pt“; Leinwand – „Breite des Bildes“, „3,1 m … 10,7 m“, eigene Auflösung 100 mit `aria-invalid` und Kurzfassung „–“; nach Schließen und Öffnen „Schrift“ noch offen; danach `zuruecksetzen` und wieder 880 px; Packliste: langer Blocktitel breiter als die frühere Grenze von 240 px, Farbe über die Auswahl am Tupfen (Rand des Blocks), Bereich „PDF“ in der Schublade; helles Design (B13): Etikett der Ausgabe-Leiste dunkler als die Fläche des Startknopfs und mindestens 4,5 : 1 auf Weiß, im dunklen beide gleich – umgestellt über den Dialog, Maus vorher auf den freien Platz der Kopfzeile, `transition-colors` abwarten, danach zurück auf „Dunkel“ |
| `security.mjs` | Fenster-Wächter und Shell-Kanäle: Navigation zu Webseite oder fremder Datei bleibt in der App (auch mit kaputter %-Kodierung), `window.open` öffnet nichts (eine `javascript:`-Adresse sperrt schon die CSP), das Ausgabefenster ist genauso bewacht, Berechtigungen (Kamera, Standort, Benachrichtigungen verweigert; Mikrofon nur im RTA-Fenster), Namen der Audio-Ausgabegeräte, „Ordner öffnen“ nur für lokale Ordner, „Im Ordner zeigen“ nur mit absolutem Pfad (`shell` per `app.evaluate` ersetzt) |
| `haertung.mjs` | Show-Härtung: kein Standardmenü von Electron (macOS nur Beenden und Bearbeiten), Strg+W/Strg+R/Strg+Minus/F11 ändern an Ausgabe- und Hauptfenster nichts (Marke in der Seite gegen Neuladen, Zoom, Vollbild), F12 öffnet die DevTools – in der Kundenansicht nicht, Wachhalten (Ausgabe → „Bildschirm bleibt an“, laufender Timer → „Rechner bleibt wach“, danach frei; `powerSaveBlocker.isStarted` und die letzte `[wach]`-Zeile im Protokoll), Fernsteuerung weist fremden `Origin` und fremden `Host` mit 403 ab (eigene Seite und Anfragen ohne `Origin` gehen durch), zweiter Start im selben Benutzerordner beendet sich und holt das Hauptfenster vor, ein verstellter Zoom ist nach dem Neustart wieder 100 %. Eigener Benutzerordner, startet die App dreimal |
| `testpattern.mjs` | Testbildgenerator als Arbeitsfläche (W3, Muster wie `player-layout.mjs`): bei 1024 × 600, 1366 × 768 und 1920 × 1080, je Schublade zu und angeheftet, scrollen weder `tool-content`, `tool-main` noch `arbeitsflaeche`, kein Feld schneidet ab, `data-stufe` stimmt; Zeichenfläche der Vorschau, „PNG speichern“ und „Video exportieren“ ganz im Fenster; Seitenverhältnis der Zeichenfläche = Auflösung (1 % Spiel), sie füllt ihren Rahmen `testbild-rahmen` in einer Richtung ganz (±2 px) – 16 : 9 und 3840 × 1080 über „Breite“/„Höhe“ der Schublade (1366 × 768 und 1024 × 600, angeheftet); 700 × 600 eine Spalte, `feld-vorschau` über `feld-export`; Marke an der Zeichenfläche über breit → mittel → mittel (schwebend) → schmal → breit. Danach 2-px-Rasterlinien pixelgenau (Raster und Mapping-Testbild; `/output` im Hauptfenster). Still: kein Ausgabefenster, kein Ton – läuft auch lokal, während Matthias den Rechner nutzt |
| `testton.mjs` | Testton im Testbildgenerator gemessen (Analysator aus `toneTap.mjs`) – Einblenden und Pegel −18 dBFS, Deckel −6 dBFS, 1 kHz, alle Signale unter dem Pegel, Kanal „Links“ (am Dauerton), Metronom: zehn Tempowechsel im Betrieb, jeder Abstand ist der alte oder der neue (kein Neubeginn; höchstens ein ausgelassener Schlag, `checkBeatGaps`), Polaritätspuls nach 1,6 s blockierter Seite ohne gestapelte Pulse, Gegenphase (Summe still), Kennungs-Pausen je Kanal (erste Messung gestört: der nächste Zyklus), AV-Sync-Piep zur vollen Sekunde (gemessen etwa −55 ms = Ausgabelatenz), Blitz in der Vorschau, Ton endet beim Verlassen. Ohne laufende Audioausgabe übersprungen |
| `tone-generator.mjs` | Testtongenerator (kleines Fenster): Start/„Stopp“, Pegel per Schnellwahl und Schieber (Deckel −6 dBFS), Frequenz per Schnellwahl und logarithmischem Schieber (Mitte 632 Hz), alle sieben Signale, Kanäle „Links“ und Gegenphase, Kennung sperrt die Kanäle, Metronom (120 BPM im Takt, zwanzigmal „Schneller“ ohne Doppelklick, Schlag-Anzeige `data-beat`), „Tippen“ per `mouse.down/up` (Playwrights `click` braucht zu lange für den Takt; erwartet wird das Tempo aus den mitgeschriebenen `pointerdown`-Zeitstempeln, nicht 120), Leertaste (nicht im Zahlenfeld), minimiertes Fenster hält den Takt (höchstens ein Aussetzer – gedrosselt fehlte fast jeder zweite Schlag), „Wirklich beenden?“ nennt „Testton läuft“, gemerkter Stand nach Schließen. Ohne Audioausgabe übersprungen |
| `schublade-gruppen.mjs` | Schublade in Gruppen (B35): Video-Player und Stage-Timer mit Inhalt, Ablauf, Ausgaben, Erweitert in fester Reihenfolge, Ausgaben so benannt wie die Schalter der Leiste, Import zugeklappt; Timer oder Uhr über der Vorschau (als Uhr fällt „Ablauf“ weg), „Handy & Browser“ ohne Start-Knopf; im Dialog „Linien“: keine Überschrift, Linie ab der zweiten Gruppe (`getComputedStyle(g, '::before')`), mindestens 70 px kürzer. Gemeinsame Bausteine (Schritt 2): NDI in Player und Timer mit Kopf „„Name“ · B × H · fps“, mit Binding dieselben Felder (Ton nur im Player), ohne der Hinweis; Auflösung in Player („Wand-Auflösung“), Testbild („Auflösung“) und Video-Generator („Größe“) mit Breite, Höhe, vier Vorgaben (`aria-pressed`) und „Aus LED-Wall“ (frischer Konfigurator: 1920 × 1200, Herkunft darunter). Aktionen raus aus der Schublade (Schritt 3): Menü „Vorlagen ▾“ (`getByRole('menu', { name: 'Vorlagen' })`) in Testbild, LED-Wall und Packliste – speichern über den Namensdialog, laden (Testbild: Auflösung 1280 statt 1920), löschen per `aktion` mit `stubConfirm` (danach „Noch keine gespeichert.“), die alten Abschnitte fehlen; Medien-Info „Kopieren & Export“ in der Arbeitsfläche, OSC-Monitor nur in der Leiste, Anmeldung nicht mehr im Downloader, Jingle „Set „Set 2“ löschen“ neben „+“; Encoder im Player nur angezeigt, „Ändern …“ öffnet den Dialog auf „Programme“ (`aria-selected`), dort „Nur CPU“ und „Cookies aus“ bis in settings.json. Die übrigen Werkzeuge (Schritt 4): je Werkzeug Gruppen und Abschnittstitel ab Werk gegen `SCHUBLADEN`, Reihenfolge gegen `ORDNUNG`, kein Abschnitt außerhalb einer Gruppe, jede Ausgabe mit Knopf gleichen Namens in der Leiste, „Erweitert“ zu (NovaStar ist seit W4 ein kleines Werkzeug ohne Schublade); OSC: ohne Auswahl keine Gruppe „Auswahl“, nach „+ Widget“ steht sie oben; LED-Wall: Modul als `group` „Modul“ über der `region` „Kennzahlen“, Schublade ab Werk ohne Scrollen, uS2+ bringt Curving; seit B28 je Modul-Knopf genau über zwei Kennzahlen (Kanten ±1 px), mindestens 56 px hoch, das gewählte mit der Akzentfarbe als Fläche (Vergleich mit einem Probe-Element `hsl(var(--primary))`, nach dem Ende von `transition-colors`), Mauszeiger `pointer`, Auswahlkreis `[data-auswahlkreis]`, Moduldaten im Tooltip (`title`), keine Zeile daneben; Platz: 1366 × 768 scrollt nicht, bei 1024 × 600 ist die Arbeitsfläche nicht höher als ihre Mindesthöhe (34rem), gemessene Höhen im Protokoll; Mini-Manual: `prueflisten` in `tool-main`, zugeklappt. Die Einstellung im Test über den Dialog setzen: `api.setSettings` erreicht das eigene Fenster nicht, nur die anderen. Still |
| `doppelklick.mjs` | Doppelklick auf ✕ oder Papierkorb (B43) in jeder Liste, die ohne Rückfrage löscht und nachrückt: Packliste (Positionen; Kategorien bei 1024 px, da eine Spalte), Musik im Video-Generator, Dateien im Video-Konverter, Mini-Manual (Geräte, Ausgänge, Zugänge, Kontakte, Schritte, Blöcke, leere Seiten eines Bedienfelds, Schritte eines Fehlerfalls), Builder der LED-Wall, OSC (Einträge, Zuordnungen), Medien-Info („Entfernen“ unter der Liste, 14 Dateien), Import-Liste des Players (sechs Schein-Aufträge über ersetzte IPC-Handler, kein ffmpeg), Kontakte im Firmenprofil, Stern (in den Favoriten und, bei 820 px, unter „Alle“) und Kategorien der Favoriten, Referenzen im RTA. Zwei Klicks auf dieselbe Stelle, nach der angehaltenen Uhr der Seite 80 ms auseinander, entfernen genau einen Eintrag, ein dritter nach 0,4 s den nächsten (`pruefeDoppelklick` aus dem Harness). Dazu der YouTube-Downloader gleich nach dem Öffnen (drei Schein-Downloads): Seine Reihenfolge steht von Anfang an, der zweite Klick trifft nichts. Und der Video-Konverter (B45, drei Schein-Aufträge): zwei echte Mausklicks auf „Abbrechen“ brechen einen Auftrag ab, das Werkzeug bleibt offen, und die Lupe daneben steht still. Dazu fünf Schritte „Leiste, …“ (B46, alles mit Schein-Antworten, kein Fenster geht auf): Ein Doppelklick auf „Konvertieren“ (linker und rechter Rand), „Vollbild starten“ und „beenden“, „Scannen“ und „Stopp“ zählt einmal, der Knopf steht danach an derselben Stelle; „Laden“ lädt, ein einzelner Klick auf „Prüfe…“ bricht ab; „Stopp“ im Jingle-Player (stille Datei) steht beim Start still und stoppt sofort, das kleine am laufenden Pad ist ein gefülltes Quadrat (B4, `getComputedStyle(rect).fill` ist nicht `none`; „Stopp (Esc)“ prüft `layout.mjs`, den Stage-Timer `timer-layout.mjs`). Eine neue Liste dieser Art bekommt hier eine Zeile `liste({ name, vorbereiten, knopf, eintrag, n })`; die Playlist prüft `player-layout.mjs`, die Abschnitte `timer-layout.mjs`. Still, etwa eine Minute |
| `info-zeile.mjs` | Info-Zeile der Kopfzeile (B34): Kachel und Stern auf dem Startbildschirm, Checkbox mit ⓘ im Werkzeug (Name und nur der erste Satz, höchstens zwei Zeilen), Tab, nichts hinter einem modalen Dialog, kleines Fenster (Höhe erst messen, wenn main sie dem Inhalt angepasst hat; ein langer `data-info` per `evaluate` bricht auf zwei Zeilen um – Kopf und Fenster bleiben gleich hoch, denn die Zeile liegt `absolute` über dem freien Platz), keine Zeile in einer Ausgabe; mit `MOTTULBOX_TEST_AKKU=1` die Akku-Tönung, die bleibt, während ihr Text weicht (bei ruhender Maus nur 3 s – auch `show-check.mjs` wartet deshalb bis zu 10 s auf den Text, die Maus liegt dort nach „Erneut prüfen“ auf dem Knopf). Name und Text der Zeile stehen nur als CSS-Inhalt im Bild – lesen über `data-name`/`data-text`, `innerText` ist leer. Vor jedem Messen die Maus auf den freien Platz der Kopfzeile (`header [data-info-aus]`) fahren: Nach einem Seitenwechsel beschreibt die Zeile sonst, was unter der ruhenden Maus liegt, und verdeckt die Akku-Warnung. **Ein Satz für alles** (Stage-Timer leer, mit Abschnitten und als Uhr, Video-Player mit zwei Medien und einem gescheiterten Import, offene Ausgabe als Fenster): `ohneSatz(p, auswahl)` fährt jedes sichtbare Element an und liefert, wo der Satz fehlt oder nicht in zwei Zeilen passt; gesperrte Knöpfe zählen mit, was die Maus nicht trifft (Pfeile der Playlist), bekommt den Fokus. `anzeigenOhneSatz` nimmt dazu, was kein Bedienelement ist (Restzeit, „Danach“, Anzahl im Kopf eines Felds), `allesAuf` klappt die Schublade auf, `menue` öffnet ein Menü. Mit `E2E_SAETZE=1` druckt das Skript jeden Satz – durchlesen, der Test prüft nur, dass einer da ist |
| `leiste.mjs` | Leiste unter der Kopfzeile gleich hoch, egal wie lang der Name darin ist (B62): Stage-Timer, LED-Wall, Packliste, Testbildgenerator, Import der Bedienungsanleitungen (Meldung `manuals:importProgress` vom main nachgestellt), je kurz und lang bei 960 bis 1366 px; nichts ragt heraus, Zeit und Zähler ungekürzt. Den Video-Player prüft `player-layout.mjs`. Neues Werkzeug mit einem Namen in der Leiste: Zeile hier ergänzen |
| `show-check.mjs` | Show-Check (kleines Fenster, nur App): sieben Zeilen mit `data-stufe` in fester Reihenfolge (erster Probelauf der Encoder bis 45 s), Gesamtampel, „Erneut prüfen“; Akku-Warnung über `MOTTULBOX_TEST_AKKU=1` (main spielt Akku vor, nur ungepackt) und still „etwas läuft“ per `api.setAktiv('jingle', true)` – getönte Kopfzeile (`akku-hinweis`) im Hauptfenster und im kleinen Fenster, gleich hoch wie ohne; geht wieder mit `setAktiv(…, false)`. Die Knöpfe „Einstellungen …“ nie klicken: Sie öffnen die echten Systemeinstellungen |
| `toneTap.mjs` | kein Skript: Analysator vor jedem Ausgang (links, rechts, Summe), `record` (je Messung Wanduhr und Zeit des Audio-Kontexts), `hang` (Seite blockieren, danach Spitze messen), `onsets` mit Hysterese (`timeCol: AUDIO_MS` für Takte), `checkBeatGaps` (Schlagabstände im Takt, ein ausgelassener Schlag erlaubt), `aufnahmeLage` (für die Fehlermeldung: hing die Seite, oder stockte die Audioausgabe?) – für `testton.mjs` und `tone-generator.mjs` |
| `timer.mjs` | Startbildschirm-Status, Ausgabe schließen bei minimiertem Hauptfenster, Bühnen-Anzeige im Browser, Abbruch/Neuverbindung, Zeitzone, toter Strom |
| `timer-layout.mjs` | Stage-Timer als Arbeitsfläche (W2, Muster wie `player-layout.mjs`): acht Abschnitte à 5 min über `setSegments`; bei 1024 × 600, 1366 × 768 und 1920 × 1080, je Schublade zu und angeheftet, scrollen weder `tool-content`, `tool-main` noch `arbeitsflaeche`, kein Feld schneidet ab, `data-stufe` stimmt (1366 angeheftet `mittel`); Vorschau (`timer-vorschau`), Start/Pause (Name im `aria-label`) und die ersten vier Abschnitte im Fenster UND im sichtbaren Teil ihrer Liste; `goto` auf den letzten und den ersten von 16 Abschnitten – die Zeile ist sichtbar, mit bewegter Maus über der Liste erst nach dem Verlassen bzw. nach 3 s Ruhe; wird das Fenster niedriger (1366 × 1000 → 620, B25), liegt der laufende nicht unter dem Rand; Modus „Uhr“ ein Feld; 700 × 600 eine Spalte, `feld-buehne` über `feld-abschnitte`, `goto` scrollt nur die Liste; Marke an Vorschau und Feld „Redner“ über breit → mittel → mittel (schwebend) → schmal → breit; ✕ eines Abschnitts (B43): Ein Doppelklick entfernt einen, und ein Klick gleich nach dem Eintippen einer Dauer in einer anderen Zeile zählt sofort (`click({ delay: 80 })`, damit das Feld wie von Hand beim Drücken übernimmt); eine Dauer im Feld ändern (B50): Solange der erste Abschnitt bereitsteht, zeigt die Vorschau gleich „7:30“, und „Start“ zählt von dort, im Lauf geändert bleibt die Restzeit (`getState`); „Stopp“ ist ein gefülltes Quadrat (B4); leere Liste (F3): fünf Knöpfe für den Schnellstart, auch bei 1024 × 600 ohne Scrollen, „15 min“ legt einen startbereiten Abschnitt an, ein zweiter Klick auf dieselbe Stelle trifft nichts. Gibt die Messwerte aus (um wie viel die Seite zu hoch ist). Still: kein Ausgabefenster, keine Fernsteuerung, kein Ton – läuft auch lokal |
| `player.mjs` | Playlist-Rückfrage, parallele Importe, doppelte Quelle, gleichnamige Kopien; „Unverändert“ (B57): ein `.mov` mit PCM-Ton landet bitgleich als „… · Unverändert“, eins mit Dolby (`ac3`) als „… · Ton umgerechnet“ (`.mp4`, Prüfsumme der Videospur gleich, `bildSumme`), und beide sind in der Vorschau zu hören (`hatTon`, siehe „Ist der Ton zu hören?“). Braucht ffmpeg, nur in der CI |
| `player-layout.mjs` | Video-Player ohne Scrollen (Muster 1 im Leitbild von docs/PLAN.md, Vorbild für die W-Pakete): 14 Medien per lavfi (Wand 1280 × 720, schneller Import), drei gespeicherte Playlists; bei 1024 × 600, 1366 × 768 (auch mit angehefteter Schublade) und 1920 × 1080 scrollen weder `tool-content`, `tool-main` noch `arbeitsflaeche`, kein Feld (`[data-pane]`) schneidet ab, `data-stufe` stimmt; Vorschau, Play/Pause und die ersten fünf Zeilen der Playlist liegen im Fenster UND im sichtbaren Teil der Liste; Listen scrollen in sich; Vorschau höchstens 60 % der Höhe; bei 700 × 600 eine Spalte, Bühne vor Playlist vor Bibliothek; bei 1024 × 600 mit offener, angeheftet gemerkter Schublade schwebt sie, Stufe `mittel` und Arbeitsfläche 1024 px breit (vorher `schmal`); ein Wechsel der Stufe baut das `<video>` nicht neu auf (Marke am Element), auch nicht der Wechsel von angeheftet zu schwebend. Seit B62 bleibt die Leiste mit kurzem und langem Titel gleich hoch (derselbe Stand mit anderem Namen, per `webContents.send('player:state', …)` ans Fenster). Seit B24 ist die Bühne in `breit` und `mittel` 450 px breit (`feldBreite()` aus `mass()`, bei 1280 × 800 und 1920 × 1080, auch angeheftet und in `mittel`; die Marke am `<video>` bleibt – `markieren()`/`nochDa()`), Ton, Transport und Modi liegen ganz in der Bühne und überdecken sich nicht (`bedienung()`: Rechteck je Knopf, je zwei Rechtecke ohne gemeinsame Fläche – fand am alten Stand die Anzeige „Stumm“ über „Zurück“), seit B39 auch um die Grenze für eine Zeile (528 px innen) bei 588 und 540 px. Seit B23: mit angehefteter Schublade von 1200 auf 1000 px in 10-px-Schritten nie `schmal`, angeheftet genau ab `SCHWEBT_UNTER` (1120 px; am alten Stand bei 1110 und 1100 px angeheftet und `schmal`). Seit P3 die Bühne: Restzeit `−m:ss` (`restzeit`), ⓘ „Tastenkürzel“ statt der Zeile, „Danach“ (`danach`; `goto`, Loop „Eines“, Ende), „Stumm“ (`ton`) per Ton-Knopf, Übergang und Standzeit im Bereich „Wiedergabe“ der Schublade, Vorschau 3840 × 1080 über die Felder „Breite“/„Höhe“ der Schublade, Knopf „FPS“ über dem Video klickbar. Seit P4 die Playlist: `goto` auf den letzten Eintrag – seine Zeile liegt im sichtbaren Teil der Liste (1024 × 600; in der Stufe schmal, ohne dass `arbeitsflaeche`, `tool-main` oder `tool-content` mitscrollen), Maus über der Liste bewegt = kein Nachrücken, erst nach dem Verlassen oder nach 3 s Ruhe; Griff (`role="img"`, „Eintrag ziehen zum Verschieben“) und Miniatur 40 × 22 px, `aria-current` am laufenden Eintrag, Marke `playlist-danach` (Zufall, Loop „Eines“, Ende); Umsortieren am Griff und per Pfeil-Knopf mit Enter, während der längste Clip läuft (dasselbe Medium, `seekSeq` unverändert, das `<video>` der Vorschau läuft weiter), der Fokus bleibt am Knopf; seit B41 das ✕: Doppelklick (Helfer `klickSobaldNeu`, 80 ms) entfernt genau einen Titel, `seekSeq` steigt um eins, ein Klick nach 0,4 s nimmt den nächsten; rückt die Liste von selbst nach (`remove` über die Brücke, A A B C), ist ✕ kurz gesperrt, nach einem Stand mit derselben Liste (Loop) nicht; Medium aus der Bibliothek auf eine Zeile (genau einmal, davor), auf die freie Fläche, in die leere Liste; „Speichern“ im Kopf (`[data-pane-kopf]`, Enter/Esc); „Playlist leeren …“ im Menü „⋯“ (Esc und Klick daneben schließen, `stubConfirm` false lässt die Liste, true leert sie, leer gesperrt). Seit P5 die Bibliothek: Kopf eine Zeile (höchstens 41 px bei 1366 × 768, auch angeheftet, und 1024 × 600), keine Knöpfe „Dateien“, „Ordner“ und Ansicht mehr im Feld; „Importieren“ → „Dateien …“/„Ordner …“ (`dialog.showOpenDialog` ersetzt, schreibt `properties` mit: `openFile` + `multiSelections` bzw. `openDirectory`, danach zurückgesetzt); die Listen beider Menüs hängen am `<body>` und liegen bei 1024 × 600 ganz im Fenster (Probeklick `trial` auf den letzten Eintrag); Kacheln nach Platz (jede Breite ≥ Vorgabe und < 2 × Vorgabe + 8 px Abstand – das ist auto-fill; erst in der Vorgabe-Ansicht gemessen, dann über das Menü), Ansicht als `menuitemradio` mit `checked`; Suche (`searchbox` „Bibliothek durchsuchen“: ganzer Titel, klein geschriebener Teil, „Kein Medium heißt so“; ungescrollt deckt sie keine Kachel ab, gescrollt klebt sie oben – `data-testid="bibliothek-suche"`); Rahmen fürs Hineinziehen (siehe „Dateien hineinziehen nachstellen“: vom Inhalt auf den Kopf bleibt er, nach dem Verlassen ist er weg, eine Sekunde ohne `dragover` beendet das Ziehen, danach hält `dragover` ihn auch beim nächsten Wechsel – ohne `Math.max(tiefe, 1)` in `useDateiAblage` verschwand er dort, gegengeprüft; dazu ein echter Zug einer Kachel am Vorschaubild ohne Rahmen); Import-Liste mit vier kaputten Dateien (Fehler bleiben stehen: unten im Feld, auch wenn der Inhalt ganz nach unten scrollt, drei von vier ganz sichtbar in `import-auftraege`, scrollt in sich, bei 1024 × 600 schneidet kein Feld ab; „Erledigte entfernen“ räumt `import-liste` weg); seit B14 je Zustand, seit B55 je Schritt ein Schein-Auftrag (`scheinImporte()`: `webContents.send('player:convertUpdate', job)`, am Ende `canceled`; `IMPORT_STAENDE` nennt Wort und Balken – „Warteschlange“, „Prüft die Datei“, „Misst die Lautheit · 45 %“ …; die Zeile bleibt 24 px hoch, der Titel daneben nicht abgeschnitten), der Balken ohne Zahl läuft durch (20 Lagen in 2 s, mehr als eine Balkenbreite auseinander; mit `reducedMotion: 'reduce'` füllt er blass die ganze Breite), ein echter Import mit 15 min Ton und „Lautheit angleichen“: Prozente und Balken steigen schon beim Messen (jede Änderung der Zeile mitgeschrieben), danach „Rechnet um“ und die Knöpfe einer Kachel (Deckkraft der Leiste: 1 mit Tab aus dem Suchfeld und mit der Maus darüber, 0 nach einem Mausklick, sobald die Maus weg ist; neben der Import-Liste von der letzten Kachel mit Umschalt+Tab zurück – `elementFromPoint` trifft jeden Knopf, keiner liegt unter dem Suchfeld); Papierkorb an „Foto 4“ (`stubConfirm` false behält, ein Stub mit Mitschrift: die Frage nennt den Titel, `type: 'warning'`); „Alle zur Playlist“, „Medienordner öffnen“ (`shell.openPath` ersetzt, Pfad endet auf `player-media`), „Bibliothek leeren …“ (B14: Rückfragen mitgeschrieben und offen gehalten – `globalThis.__fragen` und `resolveConfirm`: Zahl der Medien, Playlist, „stoppt“, gespeicherte Playlists; löscht derweil jemand ein Medium, fragt sie mit der neuen Zahl noch einmal; leer: Hinweis in der Mitte des Inhalts, kein Suchfeld, Einträge gesperrt). Seit B48 die Reiter gespeicherter Playlists: Medien aus „Pause“ per `libraryDelete` löschen → „1 von 3“, dann „0 von 3“; ansehen geht, „Starten“ ist gesperrt, und ein `replace` mit lauter gelöschten Kennungen lässt Liste, Platz und Wiedergabe, wie sie sind, die Info-Zeile nennt den Grund; „Gala Abend“ startet, was noch da ist. Seit B64 Ansehen und Starten (`mitZweiPlaylists`: „Einlass“ aus vier Bildern läuft ab dem zweiten, Standzeit 600 s, damit nichts von selbst weiterschaltet; `reiter()`, `wandZeile()`, `startKnopf()`, `gezeigt()`): Reiter anklicken lässt den Stand im main gleich, auch `seekSeq`, laufend und angehalten; Doppelklick auf „Starten“ erhöht `seekSeq` um genau eins; Klick auf einen Titel startet ab dort; geleert startet Play die angesehene; ✕ an der laufenden ändert die gespeicherte erst mit „Speichern“; gelöscht läuft sie weiter. Eine, die nicht läuft, umbauen (Pfeil, ✕ mit Doppelklick, Doppelklick und `dragTo` aus der Bibliothek): jedes Mal gleich in settings.json (`gespeicherteTitel()`), `wand()` unverändert, danach startet sie so; „+ Neu“ (vergebener Name: `alert` „Gibt es schon“), Umbenennen, Leeren, mit 15 Playlists ist der neue Reiter ganz zu sehen. Nach einem Befehl auf den Text im Fenster warten (`zeigtZeile()`, `zeigtListe()`), nicht auf den Stand im main – das Fenster zeichnet ihn erst danach (B64, unter Linux in der CI rot). Solche Stellen findet man lokal, indem man in einer Kopie des Skripts per `app.evaluate` `webContents.send` für `player:state` um 150 ms verzögert; die CPU zu bremsen zeigt sie nicht. Seit B25 die ausgeblendete Vorschau (Helfer `vorschauZeigen(an)`): je Fenster Playlist links über die volle Höhe, Knöpfe über der Bibliothek, keine Liste niedriger als mit der Vorschau (in `mittel` beide höher, die Playlist mindestens 1,3-mal), kein Element der Bühne über einem anderen (`nichtsUeberdeckt`, auch angeheftet bei 1120 px und bis 540 px); das Video lädt nicht neu, die laufende Zeile bleibt beim Einblenden im Bild (ebenso, wenn die Schublade aufgeht und die Liste niedriger wird), beim nächsten Öffnen noch ausgeblendet; echter Doppelklick auf das Auge (`mouse.dblclick`) nimmt nichts in die Playlist; Ruhebild nach dem Einblenden gezeichnet und mit anderer Wand unverzerrt. Braucht ffmpeg |
| `playlist-lauf.mjs` | Die Playlist läuft weiter, gleich welches Fenster offen ist (B60, `treiber` in `src/shared/player.ts`): drei Bilder, drei Videos zu 2 s und eins zu 50 s, alle mit stiller Tonspur, der Player-Stream auf Port 18096 ohne Zuschauer (ffmpeg kodiert nichts; er steht für beide, NDI nutzt denselben Spiegel). `laeuftWeiter(n, was, kurz)` liest mit, was der main allen meldet, und verlangt jeden Titel genau einmal und der Reihe nach, keinen kürzer als `kurz` Sekunden und keinen von vorn: nur der Stream mit Werkzeug zu, auf und wieder zu; die Vorschau per Takt angehalten (wie minimiert); Ausgabefenster auf und zu, kein Bild beginnt neu; die Ausgabe geht zu, während das Video im Spiegel schon zu Ende ist; das Werkzeug in zwei Fenstern, mit dem letzten hält er an; derselbe Titel zweimal hintereinander; nichts sendet und Werkzeug zu – angehalten an derselben Stelle, letzte `[wach]`-Zeile „wieder frei“, wieder geöffnet steht er noch dort; das lange Video läuft nach 33 s noch in seinem Tempo (`tempoImSpiegel`: Zeit im Video gegen `performance.now()`, 6 s lang, auf 10 % – am Mac wechselte Chromium nach 30 s Stille die Uhr); seit B25 mit ausgeblendeter Vorschau – nichts sendet, die Playlist läuft durch; Ausgabe offen und Live-Vorschau an, ausgeblendet kein `<video>` mehr in der Vorschau, die Ausgabe spielt weiter –; Neustart mit `--fail-audio-stream-creation`, die Videos laufen trotzdem, am Mac nennt der Stream „ohne Ton“ als Fehler, und die Vorschau ist noch ausgeblendet; seit B63 – Ausgabe offen, die Live-Vorschau zweimal 2,5 s angehalten und `document.hidden` gesetzt: gleich danach höchstens 0,5 s neben der Ausgabe; das Fenster des Werkzeugs darf nur ruhen, wenn die Vorschau weder treibt noch zu hören ist; seit B67 – das Ausgabefenster lädt 3 s länger (`loadFile` und `loadURL` von `BrowserWindow.prototype` im main verzögert, danach zurückgesetzt) und beginnt trotzdem höchstens 1,5 s neben dem Spiegel (`versatz(p, gegen)`: Stelle minus Uhrzeit). Zuletzt ohne Tonausgabe mit einem Ton-Abgriff, der 1,5 s braucht (B65): kein Video scheitert, die Playlist läuft. In der CI unter Linux läuft es ein zweites Mal mit `E2E_DEV=1` (B66). Gegenprobe: am alten Stand sechs Schritte rot, der ohne Tonausgabe ohne den Ausweg auf den stillen Ausgang. Still, gut zwei Minuten |
| `rta.mjs` | RTA mit eingespeistem Mikrofon (Fake-Gerät liest eine WAV, Signale per lavfi; Einstellungen in den Karten per Knopf über `knopf(w, 'Gruppe', 'Name')` – seit K6 keine Listen mehr außer „Eingang“): Sinus 1 kHz −20 dBFS – Pegel, Terz und Nachbarn über die Fadenkreuz-Ablesung, Feedback-Finder (H5), Kalibrieren auf 94 dB, Referenz/Differenz 0 dB, Wasserfall (Linie unter der Spitze, Ablesung) und Zeitachse per Pixel; quer (K10: Fenster per `setContentSize` auf 844 × 390, Helfer `rtaFenster` und `lageQuer`) Spektrum und Wasserfall ganz im Fenster und auf derselben Achse, „Stopp“ rechts daneben, weder Seite noch Spalte (`rta-spalte`) scrollen, dieselbe Zeichenfläche wie hochkant (Marke), Ablesung im Spektrum und im Wasserfall, „Einstellungen“ zeigt die Karten als Schublade, ohne „Stopp“ zu verdecken (`elementFromPoint`), ✕ schließt – danach Fenstergröße zurück; Stopp; rosa Rauschen – Terzen 63 Hz … 4 kHz flach, kein Feedback. Freigabe über die echte Berechtigungsregel |
| `rechner-pwa.mjs` | Die Handy-App (Rechner-PWA, B70): baut sie mit Vite in einen eigenen Ordner, liefert sie auf 127.0.0.1:5291 aus und öffnet sie mit `openBrowserWindow(…, { fluessig: true })`; Handygröße über `Emulation.setDeviceMetricsOverride`, grober Zeiger über `mitGrobemZeiger`. Die Werkzeuge liest es von der Startseite (Name und Adresse), `oeffne(id)` wartet auf den Namen in der Kopfzeile und auf Inhalt. Drei Schritte: alle öffnen sich ohne Querscrollen und ohne Fehler; Tastatur offen (360 × 690 → 346) – Kopfzeile bleibt, das letzte Feld ist zu sehen, nur der RTA hat ab Werk keins, und 844 × 390 ohne Kopfzeile; Curving-Rechner bei 393 × 824, 471 und 710 – Breite der Wand, Höhe der Zeichnung, kein Scrollen (nicht unter Linux: breitere Schrift, die Zeichnung gibt nach). Am alten Stand sind zwei von drei rot. Still, rund 10 s |
| `osc.mjs` | OSC-Steuerung gegen einen lokalen UDP-Empfänger: leeres Set, Kacheln aller Arten über „+ Widget“, Learn, Bank (Hinzufügen-Knopf je Modus; hohe Potis bleiben in ihrer Kachel – App und Handy-Seite per Rechteck-Vergleich), Schalter im Live-Modus, Befehle vom Handy (`api/command`), Feedback per UDP an den Feedback-Port, Monitor (eigenes Fenster aus der Leiste per `app.waitForEvent('window')`; es zeigt den gemerkten Stand `osc:monitorStand` sofort); Zustand über `api/state` der Handy-Fernsteuerung |
| `steuerseiten.mjs` | Handy-Steuerseiten von Player, Jingle, OSC und Timer im „fremden Browser“ bei Verbindungsverlust (B16): Fernsteuerung aus → `html.mb-offline`, Banner `#mb-conn`, Punkt „getrennt“, Bedienung `pointer-events: none`, Startseite/Vollbild frei, Hinweise (`data-online-only`) weg; derweil am Rechner etwas ändern (Zufall, Werkzeug öffnen, Abschnitt); wieder an → verbindet selbst, zeigt den neuen Stand. Dazu die Timer-Seite unter der Fernsteuer-App (`:8090/timer/`, übersprungen, wenn 8090 belegt ist). Seit B21 alle vier Seiten zugleich über `frierbareWeiterleitung`: 7 s Ruhe ohne neuen Strom (`stroeme()`), eingefroren → Banner, Netz zurück → neuer Stand (Jingle und OSC per `api.….publish`, ohne das Werkzeug zu öffnen). Seit B17 zweimal auf Start/Pause, Play/Pause (Bild `build/icon.png`, braucht ffmpeg) und ein Toggle-Pad (WAV voller Stille, Belegung per `localStorage`), seit B68 mit `doppeltNachWechsel`: Der zweite Tipp entsteht gleich nach dem ersten, kommt aber erst an, wenn der Knopf umgeschlagen ist – und der Schritt verlangt, dass er umschlug. Mit `doppelt` (beide sofort) war er grün, am Handy ging es trotzdem nicht. Seit B68 auch „Bibliothek einklappen“ in Handygröße: unter dem Finger liegt `#schild`, danach wirklich ein Titel (wohin gerollt wird, misst der Schritt erst: Mit der Schrift unter Linux lag dort sonst keiner); „+ Hochladen“ bleibt an seinem Platz, auch bei 320 px, wo die Zeile umbricht, und nach dem Neuladen ist sie noch zu. Seit B40 ✕ in der Playlist (vier Bilder aus `src/pwa/public/icons`, das erste läuft): `doppelt`, dann ein zweiter Tipp auf dieselbe Stelle, sobald die Liste nachgerückt ist – je genau ein Titel weg –, nach 0,3 s geht der nächste. Seit B42 „aus heißt aus“: je ein Bild und ein Befehl erst halb geschickt (`halbGeschickt`), direkt und unter `:8090/player/`, dann Fernsteuerung aus → beide Bilder kommen in die Bibliothek, beide Befehle nicht an. Seit B44 am Ende eine eigene App: ein Bild ganz hochgeladen, eins halb, App beenden, im selben Benutzerordner neu starten → in `player-uploads/` liegt nur noch das ganze, unverändert (seit B49 legt der Schritt dazwischen ein 40 Tage altes Original ohne Medium an, `utimesSync` am Ordner – es ist weg). Seit B48 und B49 „am Rechner gelöscht“: Was gelöscht wird, steht nicht in der Playlist (sonst käme mit ihr ein neuer Stand, und der Schritt prüfte nicht die Meldung der Bibliothek) → am Handy ein Medium weniger, Reiter „Gala 2 von 3“ und „Pause 0 von 1“; seit B64 zeigt ein Tipp sie nur (`#starten` frei bzw. gesperrt, am Rechner ändert sich nichts), „Starten“ und ein Tipp auf einen Titel starten, und die Zeilen sind angesehen und laufend gleich hoch; zwei Bilder hochgeladen, eines gelöscht → nur sein Ordner in `player-uploads/` ist weg. Seit B47 davor noch eine eigene App: ein halbes Bild, Fernsteuerung aus → letzte `[wach]`-Zeile „Rechner bleibt wach: Video-Player: 1 Datei vom Handy lädt noch“, `app.quit()` → die Rückfrage nennt nur diese Zeile, nach „Abbrechen“ kommt der Rest an, danach „Energiesparen wieder frei“. Seit B56 „Hochladen“ in Handygröße (393 × 710): ein Video mit 14 MB über eine auf 2 MB/s gebremste Leitung – bei 20 bis 80 % liegt am Rechner erst ein Teil (`….unfertig`), Zahl und Balken steigen und passen zusammen, Tempo (seit B68, 1,2 bis 2,7 MB/s) und Restzeit stehen da, der Satz zum Display genau so lange, die Bibliothek verrutscht nicht; danach „Misst die Lautheit“, Seite neu laden, „Rechnet um“, „Fertig“, nach 6 s ist die Leiste weg. Und eine kaputte Datei: Der Grund am Handy ist der vom Rechner, steht nach 7 s noch da, und nach ✕ liegt unter dem Finger kurz `#schild`. Still – läuft auch lokal, siehe „Fernsteuerung lokal“ |
| `ffmpeg-update.mjs` | ffmpeg-Aktualisierung der fertigen App gegen einen lokalen Schein-Release-Server (`MOTTULBOX_FFMPEG_RELEASES_URL`): 7-Tage-Regel, Prüfsumme, Aktivierung nach Neustart (`launchApp({ userData })`), zurück zum mitgelieferten. Die Schein-Builds tragen Namen der Reihe `FFMPEG_REIHE` (8.1, S10) – der Selbsttest verlangt ein ffmpeg dieser Reihe, das Archiv enthält das gebündelte |
| `app-update.mjs` | Neue Version melden (Punkt am Bereich „Über“ des Einstellungs-Dialogs), „Über“ mit Versionen, „Angaben kopieren“ (Zwischenablage über `app.evaluate(({ clipboard }) => …)` lesen) und Diagnosepaket (Speichern-Dialog umgebogen, ZIP mit drei Teilen) und „Was ist neu“ gegen einen lokalen Schein-Server (`MOTTULBOX_UPDATE_URL`: Weiterleitung von `/releases/latest`, Neuigkeiten unter `/raw/<tag>/…`): Version und Hinweis auf dem Startbildschirm, Dialog, Punkt in der Werkzeug-Kopfleiste, App-Menü, „Später“ bis zur nächsten Version, Punkt an „Was ist neu“ (per `localStorage` und `page.reload()`), umgebogene Weiterleitung; ohne Testadresse fragt die App nirgends nach. „Herunterladen“ öffnet im Test keinen Browser, `api.appUpdate.openDownload()` liefert nur die Adresse |
| `ndi.mjs` | NDI-Ausgabe von Timer und Player mit dem echten Binding (ohne `vendor/grandiose`, z. B. in der CI, übersprungen): Bilder gehen raus, `ndiActive` im Player-Zustand folgt, Werte begrenzt, Start/Stopp in schneller Folge ohne verwaiste Offscreen-Fenster, Fenster von außen geschlossen |
| `stream.mjs` | Stream fürs Heimnetz vom Stage-Timer mit echtem ffmpeg (ffprobe als Empfänger, ohne gebündeltes ffmpeg übersprungen): H.264 High in der eingestellten Größe, zwei Empfänger mit Zähler und Datenrate, Werte begrenzt, Stopp gibt Port und Fenster frei, belegter Port meldet sich verständlich. **Zeitachse:** ein Empfänger aus `tsMitschnitt.mjs` schneidet 24 s mit, der main-Prozess hängt fünfmal 0,8 s (`app.evaluate` mit Warteschleife) – die Zeit im Strom darf danach höchstens 0,3 s hinter der Uhr liegen (am Stand von Stufe 1: 3,98 s); der Sender muss die Hänger im Protokoll melden („main-Prozess stockte“, zusammen mindestens fünfmal, längstens ab 700 ms – `stream/stockWaechter.ts`). **Größer als der Bildschirm:** Timer-Stream mit 2560 × 1440 – Fenster und paint müssen genau so groß sein (Electron begrenzte neue Fenster auf die Arbeitsfläche, ST7). **Neustart:** mitten im Strom das Offscreen-Fenster per `setContentSize` vergrößern – ffmpeg startet neu (zwei Zeilen „ffmpeg läuft“ im Protokoll), die Zeit darf nicht zurückspringen (ohne `-copyts`: −5,5 s). Zweite App mit `--force-device-scale-factor=1.5`: Das Offscreen-Bild kommt in 641 × 362, ffmpeg bekommt es so (Logzeile „ffmpeg läuft: … 641x362“) und skaliert auf 640 × 360. **Stufe 2:** Timer-NDI (1280 × 720) und Timer-Stream aus EINEM Offscreen-Fenster (der Stream skaliert auf 640 × 360), NDI zählt weiter Bilder, NDI aus → Stream läuft weiter; Testclip per lavfi (alle 2 s weißes Bild und 1-kHz-Piep, 100 ms) über `player.import` in den Player, Player-Stream auf Port 18094: H.264 1280 × 720 und AAC 48 kHz Stereo, `streamActive` im Player-Zustand; **lippensynchron:** 20 s mitschneiden (`datei`), der main-Prozess hängt zweimal 0,8 s, `blitzUndPiep` – jedes Paar vor und nach den Hängern höchstens 60 ms auseinander (vor dem Ausgleich im Sender −34 … +12 ms und am Mac bis −66 ms; seit #248 unter Windows und macOS meist −7 … 0 ms, nach einem Hänger in einzelnen Läufen bis −36 ms (bis ST6: Weg zum paint länger, Blitz ein Raster später), auf dem Linux-Runner ohne GPU −38 … +29 ms (bis ST8: dort zeigte der Spiegel nach einem Hänger ein Bild später, bis der Sender nach 2–3 s nachzog); die Grenze lässt langsamen CI-Rechnern Luft, die Laborfehler lagen bei 85 ms und mehr; Bilder vom Anfang eines Blitzes, die kein paint zeigte, rechnet der Schritt heraus – `ausgelassen` aus `streamZuordnung`, siehe unten). Dazu je Lauf „Weg des Bildes laut Sender“ (jeder Wert, den der Sender gesetzt hat, auf eigener Zeile mit Einzelheiten und der Zeit seit dem Start von ffmpeg – jeder rückt den Ton, es sollen wenige sein), „Sender meldet“ (Ton nachgeführt oder neu angesetzt, Blöcke mit zu früher Renderzeit, Bilder zu spät für ihren Platz, ffmpeg kommt nicht nach, Uhr gesprungen, main-Prozess stockte), „je Blitz im Strom: Bild nach der Kennung / Piep nach der Renderzeit“ (PTS − 1,4 s Muxer gegen die Kennung des hellen paints bzw. die Renderzeit – zeigt, auf welcher Seite ein Ausreißer entsteht), „je Blitz zerlegt“ (Ton-Takt neben der Renderzeit = Piep nach der Renderzeit minus den Weg, der da galt / Kennung vor der Medien-Uhr = Medien-Uhr des Blitzbildes, wie die Diagnose sie im Spiegel misst, minus seine Kennung – seit ST8 nur das Zittern beim Lesen der Uhr / Rest = Renderzeit des Pieps gegen die Medien-Uhr und das Bild neben seinem Platz im Takt – die drei ergeben Ton − Bild), die Zeile „s seit dem Start von ffmpeg“ mit Blitzen (Ankunft beim Empfänger) und Hängern – so lassen sich Wechsel und Ausreißer zuordnen – und die Diagnose je Teilstrecke aus `e2e/avDiagnose.mjs` (Gang der Uhren, wie spät der Spiegel nach der Medien-Uhr zeichnet, paint nach der Kennung, je Blitz paint und Ton gegen die Kennung, Blöcke mit ≥ 25 ms zu früher Renderzeit) – so ist ein roter macOS-Lauf ohne Wiederholung zu erklären. Blitze IN einem Hänger zählen nicht (kein Bild), ebenso die letzte halbe Sekunde (`silencedetect` meldet am Ende der Tonspur ein letztes `silence_end` – ein Blitz davor paarte sich damit, −112 ms ohne echten Versatz), ebenso ein Blitz im ersten Bild des Mitschnitts (das Video beginnt erst am ersten Schlüsselbild, eins je Sekunde und nie am Szenenwechsel – liegt es mitten im Blitz, fehlt dessen Anfang, der Piep davor nicht: −103 ms ohne echten Versatz, CI 47270363608; `anfang` aus `blitzUndPiep`); Clip 60 s, damit er während der Messung nicht loopt; den Player-Stream neu starten nur mit `playerStreamNeu(cfg)` (Stopp, Port frei, Start, `play`): Bei geschlossenem Werkzeug hält der Player mit dem Stream an (F25), ohne `play` ginge ein Standbild hinaus, und die Lastschritte blieben grün, ohne etwas zu messen; die Logzeile „erster PCM-Block empfangen“ muss eine Sample-Nummer nennen (sonst legte der Sender die Blöcke nur der Reihe nach, das Messen bliebe trotzdem grün); ohne diese Zeile (keine Audioausgabe) übersprungen; **Import während des Streams (ST9):** der Player-Stream startet dafür in 1920 × 1080 neu (danach zurück auf 1280 × 720), zwei Hochkant-Clips (1080 × 1920, 20 s, Rauschen, per lavfi) gehen mit Blur auf eine Wand in 1920 × 1080, während 30 s mitgeschnitten wird – die Zeit im Strom darf ab dem Import höchstens 0,3 s hinter der Uhr liegen (`hinterDerUhr`; Gegenprobe lokal: Stand vor ST9 4,8 s, danach 0,09 s; in 1280 × 720 blieb der alte Stand bei 0,07 s – zu wenig Last; CI Linux/Windows mit libx264 0,11/0,09 s). Ausnahme: libx264 und weniger als 4 Kerne (macOS-Runner: 3 Kerne, kein VideoToolbox) – dort 1280 × 720, denn in 1920 × 1080 kam der Stream schon vor dem Import nicht nach (1,66 s, rot am 18.12.2026). Kommt der Stream vor dem Import nicht nach („ffmpeg kommt nicht nach“ im Protokoll), importiert der Schritt nicht und meldet „übersprungen“ – er misst sonst den Rechner; auf knappen Runnern gilt höchstens 1 s statt 0,3 s (der macOS-Runner lag bei gleichem Stand 0,13, 0,30 und 0,73 s dahinter, holte aber immer wieder auf), und scheitert der Schritt, bricht er seine Importe ab (sonst belegen sie die Spur, und die ST10-Schritte scheitern mit); das Protokoll muss je Import Encoder, Grund und „niedrige Priorität und N Threads, solange läuft: Video-Player: Stream fürs Heimnetz“ nennen; **Zwei Streams (ST10):** Player- und Timer-Stream (mit GPU-Encoder 1920 × 1080, mit libx264 1280 × 720), beide mitgeschnitten, nach 12 s ein Hochkant-Import (Basis von `hinterDerUhr` erst ab 6 s: zwei Encoder holen ihren Anlauf länger als 1 s auf) – er muss warten („Wartet, solange zwei Streams laufen“ in `convertList`, „[player] wartet: …“ im Protokoll), beide Streams ab dann höchstens 0,3 s hinter der Uhr, auf knappen Runnern 1 s (Grenze für ST9 und ST10 aus `streamRechner()`; dieselbe Probe „ohne Luft“ wie bei ST9); danach mit kleinen Clips: endet der Timer-Stream, startet der wartende Import von selbst, und „Trotzdem jetzt“ (geklickt in der Bibliothek, `/tool/video-player`, Zeile `import-wartet`) startet ihn sofort; Player-NDI mit Ton parallel aus demselben Fenster (Bilder und Tonblöcke zählen), danach Stopp |
| `spiegel.mjs` | Spiegel des Video-Players für NDI und Stream (ST6, stumme Testmedien per lavfi, ohne gebündeltes ffmpeg übersprungen; der Player-Stream auf Port 18095 öffnet den Spiegel): Fenster 1280 × 728 (Bild + Leiste); **jede Kennung passt zu ihrem Bild** – im main je paint Bildnummer des Clips und Kennung aus der Leiste (CRC-8), im Spiegel je Videobild die Medien-Uhr (wann sie beim Bild stand, gerechnet wie im Spiegel; ST8), jede Kennung muss auf 15 ms zur Medien-Uhr ihres Bildes passen – ein Bild daneben wären 33 ms (Bilder ohne eigenen Rückruf vom nächsten gemessenen hochgerechnet; hat das Video beim Zeichnen schon das nächste Bild, nimmt der Spiegel dessen Zeitstempel, siehe unten); dasselbe **unter Last** auf 25 ms (Seite des Spiegels per DevTools 20× gedrosselt, 10 s – das Video ist beim Zeichnen dann manchmal schon weiter, übersprungen, wenn nie); der Stream bekommt das Bild ohne die Leiste (unten der grüne Streifen des Clips); Einpassen (4:3 unverändert übernommen → schwarze Ränder links und rechts), Standbild (quadratisch, mit Rändern), Überblendung (Zwischenbilder, nie schwarz, am Ende das neue Video), Ruhebild (SMPTE-Balken, „aus“ schwarz), Stopp gibt Fenster und Port frei |
| `tsMitschnitt.mjs` | kein Skript: Empfänger für den Stream – liest MPEG-TS über HTTP, zerlegt PAT/PMT/PES und schreibt je Bild und Tonblock Ankunft und PTS mit (`mitschneiden`, auf Wunsch auch in eine Datei); `zeitachse` misst daraus Rückstand (dauerhaft verlorene Zeit), größten Versatz (nötiger Puffer), Bilder je Sekunde, den üblichen Abstand zweier Bilder und jeden Sprung der PTS; `hinterDerUhr(eintraege, abS)` misst, wie weit die Zeit im Strom ab einem Zeitpunkt hinter der Uhr liegt (Ankunft − PTS gegen den Median davor, dazu das Maximum je 2 s); `blitzUndPiep` findet in einem mitgeschnittenen Testclip Blitze (`signalstats`) und Pieps (`silencedetect`) und liefert je Paar den Versatz Ton − Bild |
| `youtube.mjs` | YouTube-Downloader mit echtem yt-dlp gegen einen lokalen Server (direkte Dateiadressen, kein Netz): fertiger Download, Abbrechen mitten im Laden (Verbindung und Prozess weg), höchstens zwei gleichzeitig, Beenden der App mitten im Download, Anmeldung per cookies.txt (Adresse nur mit Cookie), Cloudflare-artige Sperre (403 mit `cf-mitigated`, erst der zweite Versuch als Browser kommt durch), Umlaut und Doppelpunkt im Dateinamen (gemeldete Datei existiert), gleicher Name mit gleicher, anderer und unbekannter Länge (Videoseite mit JSON-LD unter `/seite/<kennung>-<sekunden>.html` – direkte Dateiadressen nennen keine Länge), Lauf ohne Datei (leerer RSS-Feed endet mit Code 0), Knopf „Im Ordner zeigen“ (`shell.showItemInFolder` per `app.evaluate` ersetzt, sonst öffnet jeder Lauf den Explorer). yt-dlp aus `MOTTULBOX_E2E_YTDLP` oder der installierten Mottulbox, sonst übersprungen (CI) |
| `projektdatei.mjs` | Projektdatei am LED-Wall-Konfigurator: Projektordner (Standard und eigener), Speichern unter im Projektordner, Punkt „ungespeichert“ und Fenstertitel, Strg+S, Bedienzustand bleibt sauber, Konflikt mit anderswo geänderter Datei (Rückfrage, Datei unverändert, dann Überschreiben), Neu mit Rückfrage, Öffnen, Schreiben nur in freigegebene Pfade; zwei Wände anlegen, benennen, wechseln, speichern (Abschnitt Version 7), Packliste je Wand (aus `localStorage` `packing-list`), wieder öffnen; Kreissegment aus Bogenlänge (F18): `segWidth: 'arc'` und `segSag` stehen nach Strg+S in der Datei, nach Neu und Öffnen stehen Vorgabe, Breite und Stichhöhe wieder da (markierte Zeile 72,5°, nichts ungespeichert), zurück auf „Sehne“ fehlt das Feld wieder in der Datei |
| `kabelverlauf.mjs` | Kabelverlauf im LED-Wall-Konfigurator: Kette ohne Verlauf (Hinweis, kein Pfeil-SVG), Startecke → 7 Pfeile bei 8 Modulen (Pfeil-SVG über `getByTestId('sig-verlauf')`), Hinten (Startpunkt wandert, Beschriftung „unten rechts“), Kette zeichnen per `page.mouse` (down, move mit `steps`, up) und verlängern, gespeicherter Stand aus `localStorage` `led-wall-konfigurator`, Signal + Strom nebeneinander (Rechtecke), Backup mit „B“ (`data-backup` im Pfeil-SVG), Warnung über der Grenze je Port (`getByTestId('signal-warnungen')`), VX4S mit 4 Ports, zweite Wand teilt den Prozessor (Tabelle „Signalketten“ mit fortlaufenden Ports), PDF; „Backup bei allen an“ (Paare 1 → 2, 3 → 4), Backup-Ports in Hälften (1 → 9, 2 → 10, gespeichert als `processor.backupPorts`), danach wieder wie vorher – die Schritte danach rechnen mit S1 + Backup 2 |
| `pdf.mjs` | PDF-Export über die Brücke: gut 4 MB HTML mit Fotos (die frühere `data:`-URL brach ab 2 MB mit `ERR_INVALID_URL` ab), A4 hoch/quer und A5 (MediaBox mit 2 pt Spiel), fremde Adressen werden nie angefragt (lokaler Spion-Server, Datei außerhalb im Debug-Log) |
| `fotos.mjs` | Fotos für Projektdateien: Einfügen über den gestubbten Dialog (3000 × 1500 mit EXIF 6 → 1000 × 2000, Farben oben/unten im main gelesen, kein EXIF mehr), falsches Format, Anzeige über `foto://`, Speichern in die Datei und Zurückholen beim Öffnen, Einsetzen ins PDF |
| `mini-manual-layout.mjs` | Mini-Manual: Was bleibt beim Bearbeiten eines langen Kapitels im Bild? (Messung zu W5 – entfallen, weil die Vorschau daneben klebt –, Abnahme von B38.) Gefüllte Anleitung ohne Klicks: vor dem Öffnen des Werkzeugs `localStorage.setItem('mini-manual', { state: { anleitung, file: null }, version: 8 })` und `reload()` – der Store prüft jeden geladenen Stand (`merge` → `sanitizeAnleitung`), fehlende Felder und Kapitel füllt er selbst. Kapitel „Ein- und Ausschalten“ mit 30 Schritten; je Fenster (1024 × 600, 1366 × 768, 1920 × 1080, Schublade zu und angeheftet) alle Scroll-Bereiche nach oben, dann das Feld des letzten Schritts per `focus({ preventScroll: true })` und `scrollIntoView({ block: 'nearest' })` – wie wer es bearbeitet. Verlangt: mindestens 200 px der Vorschau sichtbar, Kopf der Vorschau („Kapitel | Seiten“) und Prüflisten ganz, die Leiste der Kapitel ganz, am oberen Rand von `tool-main` klebend, mit Hintergrund (`getComputedStyle(…).backgroundColor` nicht durchsichtig) und obenauf (`document.elementFromPoint` in ihrer Mitte trifft sie – außer unter der schwebenden Schublade); dazu Seitenansicht bei 1024 × 600 und eine Spalte bei 700 × 600; „sichtbar“ = das Rechteck, das übrig bleibt, wenn das Fenster und JEDER Vorfahr mit `overflow` ≠ `visible` es beschneiden (gilt für `sticky` in einer scrollenden Seite wie für Felder, die in sich scrollen). Gibt aus, um wie viel die Seite zu hoch ist. Gegenproben: ohne `sticky` an der Spalte der Vorschau 0 px, 6 von 7 Schritten rot; vor B38 8 von 15 rot (Leiste weg, Kopf und Prüflisten am Ende einer zu hohen Spalte weg). `MM_SHOTS=<Ordner>` schreibt Bilder. Still – läuft auch lokal |
| `mini-manual.mjs` | Mini-Manual wie ein Nutzer: Werkzeug-Muster, Firmenprofil über den Dialog im App-Menü, Gerät mit Kurzname → Platzhalter fett in der Vorschau (Shadow DOM, `getComputedStyle`), Kontakt aus dem Profil (Prüfung meldet ihn nicht mehr), Fall aus der Bibliothek, Kurzkarte A5 genau eine Seite, Handbuch A4 ≥ 6 Seiten, Projektdatei mit Foto (Hochformat behält auf dem Deckblatt sein Seitenverhältnis; Datei enthält `fotos/<hash>.jpg`, Abschnitt per `projects.peek`), LED-Wall derselben Datei übernehmen (Abschnitt Version 2, also auch die alte Form) und „Planung geändert (Stand 1 → 2)“ mit Unterschieden, dann eine zweite Wand per Version 3 („Bar (neu)“, Liste und Vorschau nennen beide); Signalweg: Prozessor bespielt beide Wände (Checkboxen in der Gruppe „Bespielt“), Laptop mit Ausgang, Bildgröße und Ausschnitt, Liste der Signalwege in der Vorschau, Datei mit Anleitung Version 3; eigene Bausteine (gleicher Name, Export/Import); Vorschlag nach Stichworten (Knopf „1 passt“, „passt zum Projekt“ in der Auswahl) und „Neuere Fassung“: eigenen Baustein einfügen, per „Ersetzen“ auf Version 2 heben, Hinweis „Aktualisieren“ verschwindet danach; Bedienfeld: Taste beschriften, zweite Seite mit Navigationstaste, Taste per Ziehen (in Schritten) tauschen, kleineres Gerät mit Rückfrage. Achtung: Jedes Kapitel hat in der Schublade eine Checkbox „… in der Anleitung“ – `getByLabel(…, { exact: true })`; Knöpfe zum Hinzufügen tragen ein eigenes `aria-label` („Bedienfeld hinzufügen“), sonst gleicht ihr Text einem Kapitelnamen; Übernahme: Jingle-Belegung vorher per `localStorage.setItem('jingle-player', …)` im Hauptfenster setzen (der Store ist dort noch nicht geladen und liest sie beim dynamischen Import), zweimal übernehmen = Rückfrage „ersetzen?“ und weiter nur ein Feld; OSC nimmt das Beispiel-Projekt einer frischen App (Vorschau Desktop – der Kopf nennt „· Desktop“; die Handy-Vorschau stellt man im Werkzeug über den Knopf mit Titel „Handy-Vorschau“ ein, derselbe Store gilt dann sofort im Mini-Manual desselben Fensters), Video-Player den Text ohne Playlist; Vorschau „Seiten“: echtes PDF über `util.renderPdf`, mindestens 3 Seiten (`pdf-seite`, bis 30 s – gedruckt wird nach einer Pause im main), Liste zum Kapitel gescrollt (`scrollTop > 0`), danach zurück auf „Kapitel“, weil die späteren Schritte die Shadow-DOM-Vorschau lesen; Bedienbarkeit: „Was fehlt noch“ (seit B35 über der Vorschau in `prueflisten`, ab Werk zu: aufklappen; Summe „x von y erledigt“, Klick auf „Kontakt wählen“ springt ins Kapitel; die Online-Adresse steht im Abschnitt „Handy“ der Schublade, vorher „Ausgabe“), „Mehr“ zugeklappt (keine Häkchen, aber Marke „Antwort aus der Planung“), Stufen-Knopf (Klick schaltet weiter, drei Klicks zurück); Schritt-Texte (B10): 120 Zeichen in „Schritt 1“ und in die Frage eines Falls – das Feld wächst und schneidet nichts ab, Enter und eingefügte Umbrüche (`execCommand('insertText')`, nicht die Zwischenablage) ergeben keinen, ein Wort aus 150 Zeichen schiebt die Zeile nicht hinaus, bei 1024 px bleibt das Feld mindestens 200 px breit. Schreibmarke an den Anfang per `setSelectionRange(0, 0)`: „Pos1“ springt in einem umbrechenden Feld nur an den Anfang der sichtbaren Zeile. **Felder unter „Mehr“** (Signalweg, IP, Hinweis eines Geräts; Foto, Hinweis, Häkchen eines Schritts) erst mit dem Knopf „Mehr zu <Name bzw. Schritt n>“ öffnen; geführter Einstieg (als letzter Schritt, er ersetzt die Anleitung): Datei → „Neu“ mit `stubConfirmSequence(app, [1])` (ungespeichert = Verwerfen), Hinweis `einstieg-hinweis` → „Einrichten“, Dialog „Neue Anleitung einrichten“ (Felder per Label; Geräte über „Rolle des neuen Geräts“, „Name des neuen Geräts“ und Knopf „Gerät“ mit `exact: true`), Kapitel-Vorschlag an den Checkboxen im Dialog ablesen, nach „Fertig“ verschwinden Dialog und Hinweis |
| `shutdown.mjs` | App mitten in Konverter-, Generator- und Vorschau-Läufen beenden: kein ffmpeg läuft weiter, keine halben Dateien, Beenden unter 10 s |
| `atem.mjs` | ATEM-Steuerung auf zwei Wegen. Probebetrieb für die Oberfläche: Schublade anfangs zu (Helfer `schublade()` öffnet sie), Reihen je Modell und Reihenfolge der kleinen Quellen ohne Key-Signal, Cut, Auto, Stil und Dauer (echte Bilder, gerade Zahlen bei 50p, Schnellwahl), Gelb für „gewählt“ (Farbe gegen ein `bg-warning`-Probeelement, wegen `transition-colors` mit `waitFor`), Übergangsspalte auf jeder Seite und Hebelhöhe nach Fenster (1440 × 900 gegen 1024 × 700, FTB nie gestaucht), Übergang und Dauer-Felder überlappen nicht (1024 × 700 mit schwebender Schublade, 1100 × 700 angeheftet – die schmalste Arbeitsfläche, 740 px); das Skript läuft sonst bei 1366 × 768, damit die angeheftete Schublade keine Knöpfe abdeckt, Fade to Black mit zweitem Klick, Hebel (Mitte, Ende, Zurückziehen, Ruhelage, ohne Absetzen hin und zurück, Sprung ans Ende, verfehlter Griff, Griff in einer Textauswahl; Lage des Griffs über `boundingBox`, `vomEnde(px)` statt fester Pixel), Tastatur, Sperre, M/E-Auswahl. Dazu Keyer-Streifen, Makros mit Pause, Seite Keyer nur zum Einrichten (Marke „Auf Sendung“), Medien und AUX, Sperre auf allen Seiten, gemerkte M/E, Clips auf großen Modellen. Schein-Mischer `atemFake.mjs` für den echten Weg über atem-connection und UDP: Knopf erst nach Rückmeldung (auch Keyer), „läuft“ endet ohne Antwort, Änderung am Panel erscheint, Bytes der Befehle (auch Keyer, DSK, Makros, Medien, AUX), Drossel des Hebels, Prüfung im main, Werkzeug zu und auf ohne zweite Anmeldung, Socket-Thread stirbt und kommt wieder, Verbindung weg und zurück, unbekannte Firmware, Verbinden beim Start, verbunden bleibt auch der Bildschirm an (B58, letzte `[wach]`-Zeile im Protokoll), „Wirklich beenden?“ nennt den verbundenen Mischer und „Abbrechen“ lässt ihn (F26, `beendenNennt`), SIGTERM (nur macOS, Linux). Details im Skill `atem-steuerung` |
| `paket.mjs` | Die **gepackte** App (`dist/*-unpacked`, im Ablauf „Installer bauen“ per `MOTTULBOX_PAKET_EXE` die wirklich installierte; nur auf Wunsch: `npm run package:dir`, dann `npm run e2e -- paket`; CI je Betriebssystem nach den E2E): Start aus dem `app.asar`, ffmpeg aus `extraResources`, PDF über die Brücke erzeugen, als Handbuch importieren und auf Seite 1 finden (pdfjs-dist aus `app.asar.unpacked`, better-sqlite3), ATEM über `api.atem` gegen den Schein-Mischer (Socket-Thread als `worker_threads`) und eine Multiview-Beschriftung mit FreeType. Gegenprobe: ohne `app.asar.unpacked/node_modules/pdfjs-dist` wird der Import-Schritt rot. `launchApp({ executablePath, settings })` |
| `video-generator.mjs` | Rechenlauf über die Brücke (Bilder/Samples exakt, Cache, Schleife, Abbrechen, Eingabeprüfung, Vorschau rechnen, Musik, Quelladressen), Oberfläche mit gestubbten Datei-/Speicherdialogen (leeres Projekt ohne rote Schrift in `tool-main` und mit gesperrtem „Video erzeugen“, Live-Vorschau, Ken-Burns-Rahmen, Bereichsregler, Musik-Panel). „Bilder & Videos …“ ist ein `menuitem` im Menü „Hinzufügen“ des Storyboards; Anzahl und Gesamtdauer („3 · 12 s“) im Kopf des Felds (`feld-storyboard` → `[data-pane-kopf]`, `exact: true`) |
| `video-generator-layout.mjs` | Video-Generator als Arbeitsfläche (W1, Muster wie `player-layout.mjs`): zwölf Elemente per lavfi (elf Fotos, zwei davon 640 × 480 mit Hinweis „stark vergrößert“, ein Clip mit Ton als zwölftes); bei 1024 × 600, 1366 × 768 und 1920 × 1080, je Schublade zu und angeheftet, scrollen weder `tool-content`, `tool-main` noch `arbeitsflaeche`, kein Feld schneidet ab, `data-stufe` stimmt; das gewählte letzte Element liegt zugleich mit Vorschau (`vgen-stage`) und Abspielknopf ganz im Fenster UND im sichtbaren Teil seines Scroll-Bereichs (nächster Vorfahr mit `overflow-y: auto` – greift am alten Stand wie am neuen); gewählt wird bei geschlossener Schublade, erst danach geht sie auf (eine schwebende läge über dem Storyboard, und das gewählte Element muss beim Umbrechen sichtbar bleiben); 1024 × 600: Storyboard scrollt in sich, die zwei Hinweise stehen außerhalb des scrollenden Inhalts (`vgen-hinweise`); Dateien (nachgestellt, Typ „Files“) über einer Kachel: Rahmen `ablage-rahmen` über dem Feld, nach `drop` auf der Kachel 150 ms später weg (Gegenprobe: hält die Kachel das Ereignis an, steht er noch – rot) und keine Kachel mehr; eine Kachel über einer anderen halten (echter Zug, E6): Die Einfüge-Markierung steht bei jeder Bewegung an derselben Stelle (am alten Stand abwechselnd dort und am Ende), mit Esc abgebrochen oder außerhalb des Storyboards ist sie weg; vier Aufträge, die sofort scheitern (eine „kaputt.jpg“ über `api.videoGen.enqueue`) – Feld `feld-auftraege` erst dann, Liste `auftraege-liste` scrollt, höchstens drei Zeilen ganz sichtbar, nichts scrollt bei gewähltem Clip (Ausschnitt unter der Vorschau), „Fertige entfernen“ nimmt das Feld weg; 700 × 600 eine Spalte, Vorschau vor Storyboard; Marke an `vgen-stage` und dem `<video>` des Clips über breit → mittel → mittel (schwebend) → schmal → breit. Mit `VGEN_SHOTS=<Ordner>` Bildschirmfotos je Größe. Braucht ffmpeg |

## Neues Skript

```js
import assert from 'node:assert/strict'
import { launchApp, openRoute, runSteps } from './harness.mjs'

const ctx = await launchApp() // frisches userData je Lauf (ctx.userData)
const { app, page } = ctx
try {
  await runSteps('Mein Werkzeug', [
    ['tut etwas', async () => { await openRoute(page, '/tool/meine-id') /* assert … */ }]
  ])
} finally {
  await ctx.close()
}
```

Helfer in `e2e/harness.mjs`: `launchApp`, `openRoute`, `waitFor` (statt `sleep`), `stubConfirm`,
`stubConfirmSequence`, `holdConfirm`/`resolveConfirm`, `beendenNennt` (Beenden anstoßen, mit
„Abbrechen“ antworten: welche Zeilen nennt „Wirklich beenden?“), `openBrowserWindow` (mit
`fluessig: true` für viele Klicks oder Größen, siehe unten), `findFfmpeg`,
`portFree`, `frierbareWeiterleitung` (Verbindung einfrieren), `mitStehenderUhr` (`performance.now()`
und `timeStamp` der Seite anhalten), `mitFinger`/`mitGrobemZeiger` (Berührungen), `deckkraft` (wie
deutlich man Knöpfe sieht, die beim Darüberfahren erscheinen), `katalogKachel`
(Kachel am Startbildschirm – nicht über den Namen allein, als Favorit und unter „Zuletzt benutzt“ steht
dasselbe Werkzeug noch einmal da), `Skip` (Schritt überspringen), `runSteps` (✓/✗/–, Exit-Code 1 bei Fehlern).

`openRoute` setzt nur den Hash und wartet nicht aufs Rendern. Beim Wechsel zwischen Werkzeugen
deshalb erst warten, bis die alte Leiste weg ist (`getByTestId('tool-bar').waitFor({ state:
'detached' })` nach `openRoute(page, '/')`, Muster `tool()` in `e2e/layout.mjs`) – sonst liest
der nächste Schritt auf dem macOS-Runner noch Attribute des vorigen Werkzeugs. Oder direkt auf
den Namen des neuen Werkzeugs im Kopf warten (`header`, `getByRole('heading', { level: 1, name,
exact: true })`) und erst dann lesen, Muster `oeffnen()` in `e2e/schublade-gruppen.mjs`. Ob die
Schublade offen ist, steht am Knopf „Einstellungen“ (`aria-expanded`) – nicht an der
Sichtbarkeit der Schublade: Die kam in der macOS-CI erst nach dem Nachsehen, der Klick schloss sie
wieder (PR 318).

**Ein neues Skript zuerst gegen den unveränderten Build laufen lassen** (Skript schreiben, `node
e2e/<name>.mjs` vor der Änderung am Code): Es muss dort rot sein, und zwar aus dem Grund, den der
Schritt nennt. `haertung.mjs` war so in 9 von 10 Schritten rot – und zeigte nebenbei, dass
Strg+R das Hauptfenster wirklich neu lud, was vorher nur aus dem Menü abgelesen war. Ein
Schritt, der schon vorher grün ist, prüft nichts.

**Nach einem neuen Schritt mitten im Skript auch alle Schritte danach laufen lassen**, nicht nur
den neuen: Sie übernehmen, was er verstellt (Auswahl, Seite, Fenstergröße). Der Schritt zur
Einfüge-Markierung (E6, `video-generator-layout.mjs`) ließ die erste Kachel gewählt. Ein späterer
Schritt wählte deshalb erst selbst wieder den Clip, suchte dessen `<video>` 4–5 ms zu früh und war
in der CI rot; ein anderer blieb grün, prüfte aber nicht mehr den engsten Fall (Ausschnitt unter
der Vorschau). Was ein Schritt braucht, stellt er deshalb selbst her (`waehle(11)`), und auf
alles, was erst nach einer Antwort aus main im Dokument steht, wartet er mit `waitFor`. **Ein im main
ersetzter Handler bleibt bis zum Ende** (`ipcMain.removeHandler` und `handle`): In `jetzt-live.mjs`
antwortete so der Ersatz für einen Schritt auch den beiden danach, und es sah aus, als stoppe „Beenden“
die Jingles nicht (26.12.2026). So ein Schritt kommt ans Ende des Skripts. **Beim
Schreiben** nimmt `E2E_NUR='B56|Hochladen'` nur die Schritte, deren Name passt, und jede
„Vorbereitung …“ (`runSteps`); vor dem Pull Request immer ohne.

## Unsichtbar und stumm (lokal, während jemand am Rechner arbeitet)

Die Skripte öffnen sonst Fenster, auch im Vollbild, holen sich den Fokus und spielen Testtöne. So
ist nichts davon zu merken (23.12.2026: sieben Skripte, 180 Schritte, alle grün):

```bash
npx electron-vite build
node --import ./.claude/skills/electron-e2e/unsichtbar.mjs e2e/run.mjs layout timer-layout
```

`unsichtbar.mjs` lädt in jede gestartete App zuerst `unsichtbar-main.cjs`: Fenster mit Deckkraft 0,
ohne Fokus, nicht in der Taskleiste, die Maus geht hindurch, der Ton ist aus. Für die App sind sie
offen (`isVisible()`), gezeichnet wird mit voller Rate (gemessen 59 Bilder/s).

- Skripte ohne Ausgaben und ohne echten Fensterfokus laufen so: `player-layout`, `layout`,
  `doppelklick`, `timer-layout`, `smoke`, `schnellzugriff`, `info-zeile`, `leiste`, `schublade-gruppen`, `mini-manual`,
  `mini-manual-layout`, `video-generator-layout`, `jetzt-live` und `playlist-lauf` (Ausgaben nur als
  Fenster), `steuerseiten`. Braucht ein
  Schritt den echten Fokus oder prüft er das Vollbild auf dem Monitor, entscheidet die CI.
- **Mehrere zugleich:** Jedes Skript hat seinen eigenen Benutzerordner. Drei nebeneinander auf
  sechs Kernen waren stabil; `player-layout` allein braucht zwei Minuten.
- **Erst den alten Stand:** Die neuen Schritte gegen das schon gebaute `out/` laufen lassen, bevor
  der Code neu gebaut wird – so sieht man ohne zweiten Ordner, ob sie aus dem richtigen Grund rot
  sind. Solange sie laufen, nicht bauen.
- **Vor dem Pull Request alle Skripte, die das Geänderte anfassen**, nicht nur das des Werkzeugs:
  im Ordner `e2e` nach Beschriftung und Element suchen. B10 machte aus den Schritten des Mini-Manuals
  mehrzeilige Felder; `doppelklick` suchte sie weiter als `input` und war zweimal rot, bemerkt erst
  beim nächsten Paket (24.12.2026). Textfelder im Selektor deshalb als
  `:is(input, textarea)[aria-label…]`.
- Fenster, die ein Skript in `app.evaluate` selbst öffnet, sind die echte Klasse: dort immer
  `show: false`.
- Fernsteuer-Server lösen die Rückfrage der Windows-Firewall trotzdem aus (siehe „Fernsteuerung
  lokal“).

## Wie bei `npm run dev`: `E2E_DEV=1`

Alle Skripte prüfen sonst die gebaute App – Matthias testet aber mit `npm run dev`. Dort läuft die
Entwicklungsfassung von React, und die startet jeden Effekt erst zur Probe und verwirft ihn gleich wieder
(StrictMode). B65 hängte schon dabei die Videos des Spiegels an einen Ton-Kontext, der gleich darauf zuging: NDI
und Stream standen beim ersten Titel mit Ton, und alle fünf Prüfungen waren grün (B66, 31. Dezember 2026).

```bash
npx electron-vite build   # main und Preload kommen weiter aus out/
E2E_DEV=1 node --import ./.claude/skills/electron-e2e/unsichtbar.mjs e2e/run.mjs playlist-lauf
```

- Der Harness startet dafür einen Vite-Server mit der Konfiguration der App (Port 5290, eigener
  Zwischenspeicher, ohne Hot Reload) und gibt der App seine Adresse (`ELECTRON_RENDERER_URL`). Er liest `src/`
  beim Start: Eine Änderung am Renderer braucht hier keinen neuen Build.
- Die CI lässt so `playlist-lauf` unter Linux ein zweites Mal laufen. Lokal immer dann, wenn ein Effekt etwas
  anbindet, öffnet oder startet – Ton, Fenster, Verbindungen, Leinwände.
- Meldet jemand einen Fehler, den die gebaute App nicht hat: zuerst so nachstellen. Im Protokoll steht bei
  `npm run dev` und `npm start` gleich `packaged=false`; ob es `npm run dev` war, zeigt nur der Fehler.

## Am Mac messen, ohne einen zu haben

Ist nur der macOS-Lauf rot, hilft Raten so wenig wie ein neuer Anlauf der ganzen CI (25 min). Ein
eigener Branch mit einem eigenen kleinen Ablauf misst in etwa 10 min (PR 358, 26.12.2026):

- Ablauf unter `.github/workflows/`, der nur auf `push` dieses Branches hört
  (`branches: [claude/diagnose-…]`). `ci.yml` läuft dort nicht mit, sie hört auf Pull Requests und
  main.
- `e2e/stream.mjs` taugt auf `macos-15-intel` nicht: Der Rechner kommt beim Streamen nicht nach, mit altem
  und neuem Stand je zweimal rot an wechselnden Schritten (26.12.2026). Dort nur `playlist-lauf`.
- `matrix.os: [macos-latest, macos-15-intel]`: Für `macos-latest` (Apple-Prozessor) fand GitHub beim
  ersten Lauf auch nach einer halben Stunde keinen Rechner, der Intel-Mac kam nach fünf Minuten. Beide
  verhalten sich ähnlich, aber nicht gleich – die CI prüft auf `macos-latest`.
- Schritte wie in `ci.yml` bis zum Build, ffmpeg nur lesend aus dem Cache von main
  (`actions/cache/restore`), dann `E2E_NUR='…' node e2e/run.mjs <Skript>`.
- **Gegenprobe gleich mit:** `matrix.stand: [alt, neu]`. „alt“ nimmt den neuen Test und holt nur den
  Code von vorher (`git fetch --depth 1 origin <Commit>`, dann `git checkout FETCH_HEAD -- <Ordner>`).
- Protokoll eines fertigen Jobs, auch wenn der Lauf noch läuft:
  `gh api --allow-escape-sequences "repos/Mottul/project_mega/actions/jobs/<Job>/logs"`.
- Danach den Branch auf GitHub löschen.

## Was sich bewährt hat (jeweils schon in Skripten gelöst)

- **Zustand über die Brücke setzen** statt klicken: `page.evaluate(() => window.api.…)`.
- **Anordnung prüfen:** `page.setViewportSize` je Fenstergröße, Schublade über den Knopf
  „Einstellungen“ (`exact: true`) auf- oder zuklappen und anheften, dann kurz warten (Raster und
  `ResizeObserver` ziehen nach). **Anheften geht erst ab einer Fensterbreite:** ohne Arbeitsfläche
  aus Feldern 1100 px, mit ihr Schublade + Grenze `mittel` (`schwebtUnter` in
  `components/workAreaRaster.ts`, B23 – Player, Testbild, Video-Generator 360 + 760 = 1120 px,
  Stage-Timer 360 + 900 = 1260 px; im Skript als `SCHWEBT_UNTER`); darunter
  schwebt sie (`data-pinned="false"`) und deckt die linken 360 px der Arbeitsfläche ab, die Nadel
  ist `aria-disabled` – Playwright wartet bei `click()` darauf, bis die Zeit abläuft (`force: true`
  klickt trotzdem: so prüft man, dass ein Klick auf Gesperrtes nichts tut). Die neue
  Breite kommt per `matchMedia` ein Bild nach `setViewportSize` an: erst warten, bis die Nadel
  bedienbar ist, dann anheften (`schublade()` in `e2e/player-layout.mjs`). „Scrollt nicht“ heißt `scrollHeight <= clientHeight + 1` für
  jeden Scroll-Bereich (`tool-content`, `tool-main`, `arbeitsflaeche`) und jedes Feld
  (`[data-pane]` – sonst schneidet ein Feld still ab). „Im Bild“ heißt: im Fenster UND im
  sichtbaren Rechteck der Liste, die es umgibt – eine Zeile unter dem Rand der Liste kann noch im
  Fenster liegen. Bilder dazu mit `page.screenshot` ansehen: Ein grüner Messtest zeigte nicht,
  dass die Vorschau bei 1920 × 1080 mitten im Feld schwebte. Muster `e2e/player-layout.mjs`.
- **`setViewportSize` geht unter die kleinste Fenstergröße der App.** Haupt- und Werkzeugfenster
  werden nicht kleiner als 960 × 620 px (`TOOL_WINDOW`; unter Windows 944 × 581 px innen, der Player
  steht dort in `mittel`). Ein Befund bei 540 px ist deshalb noch kein Fehler, den jemand sieht: Mit
  `BrowserWindow.setSize` nachstellen und `getSize()` lesen (B39: 540 bestellt, 960 bekommen).
- **Neu aufgebaut oder nicht?** Eine Marke an das Element hängen (`el.__marke = 1`), das
  Auslösende tun (Schublade auf, Fenster schmaler), dann prüfen, ob die Marke noch da ist.
- **Läuft die Wiedergabe durch?** (Umsortieren im Betrieb, `e2e/player-layout.mjs`): im main
  dasselbe Medium am laufenden Platz, `playing` und `seekSeq` unverändert (jedes `goto` und
  `seek` zählt hoch), dazu in der Vorschau das `<video>` mit diesem Medium (`style.display ===
  'block'`, `src` enthält die Kennung): nicht pausiert, `currentTime` größer als vorher. Den
  längsten Clip nehmen, sonst endet er mitten im Schritt. Allgemein: Wer nach `goto` wartet
  (hier 3 s Ruhe der Maus), hält an (`pause`) – der letzte Clip der Testmedien ist 3 s lang, und
  sein Ende verlegte den laufenden Eintrag genau zur Prüfung (rot, obwohl die App richtig lag;
  erst ein Mitschrieb der Ereignisse zeigte es). Die Ausgabe auf dem Monitor prüft das
  nicht – das bleibt eine Abnahme am Gerät.
- **Die Maus bleibt, wo der letzte Schritt sie gelassen hat** – auch nach `setViewportSize`. Was
  vom Darüberfahren abhängt (die Playlist rückt nicht nach, solange die Maus über ihr arbeitet), vorher
  mit `page.mouse.move(1, 1)` freimachen und das Verhalten selbst mit `mouse.move` über die Liste
  prüfen.
- **Menüs aus `components/ui/menu.tsx` hängen am `<body>`:** Einträge über
  `page.getByRole('menuitem', { name })` suchen, nicht im Feld. Schließen per Esc und per Klick auf
  die Überschrift des Felds prüfen. Eine Auswahl (`MenuItem` mit `checked`) ist ein
  `menuitemradio`: `page.getByRole('menuitemradio', { checked: true })`.
- **Dateien hineinziehen nachstellen** (Playwright kann keine Dateien des Systems ziehen):
  `const dt = new DataTransfer(); dt.items.add(new File(['x'], 'Probe.mp4'))` – damit ist
  `dt.types` gleich `['Files']` – und `new DragEvent(art, { bubbles: true, cancelable: true,
  dataTransfer: dt })` per `dispatchEvent` an ein Element im Feld schicken (`ziehUeber` in
  `e2e/player-layout.mjs`); React nimmt sie an. Ein Wechsel von Kind zu Kind ist erst `dragenter`
  am neuen, dann `dragleave` am alten. Gegenprobe mit `dt.setData('text/x-media-id', …)` (ein
  Medium aus der App, kein Rahmen). `api.pathForFile` liefert für so eine Datei einen leeren Pfad,
  ein `drop` importiert also nichts. Ob echte Dateien ankommen, bleibt eine Abnahme am Gerät. Ein
  echter Zug innerhalb der Seite geht mit `page.mouse` (down, `move` in Schritten); solange die
  Maus gedrückt ist, misst `page.evaluate` weiter. Dabei ist jede Bewegung ein `dragover`, die erste
  über einem neuen Element aber nur dessen `dragenter` (gemessen am 24.12.2026): Wer prüft, was
  `dragover` setzt, bewegt die Maus dort noch einmal und misst dann.
- **Den Rahmen am Stil zählen, nicht an einer Kennung:** sichtbare Elemente mit
  `getComputedStyle(el).borderTopStyle === 'dashed'` im Feld. Das greift am alten Stand (dort
  stand der Rahmen immer) wie am neuen – der Schritt war vorher rot, aus dem genannten Grund.
- **Rot oder nicht – an der Farbe, nicht an einem Text:** ein Probeelement mit `text-danger` an
  den `<body>` hängen, seine `color` lesen, es wieder entfernen und im Bereich alle sichtbaren
  Elemente (`checkVisibility()`) mit dieser Farbe UND eigenem Text (ein Textknoten als Kind)
  sammeln – Farbe erbt sich, ohne die zweite Bedingung zählte jedes Kind mit. So fällt jeder rote
  Satz auf, nicht nur der bekannte, und die Meldung nennt ihn. Am alten Stand rot mit „Noch keine
  Bilder oder Videos.“ (`e2e/video-generator.mjs`, „leeres Projekt“, B5).
- **Am alten Stand an der Messung scheitern, nicht am fehlenden Knopf:** Die Kachelbreiten erst in
  der Ansicht beim Öffnen messen, bevor das neue Menü „⋯“ gebraucht wird – sonst wäre der Schritt
  nur rot, weil der Knopf fehlt, und man wüsste nicht, ob die Messung greift (alt: 106 px statt
  mindestens 170).
- **Rot am alten Stand heißt nicht, dass der Rest des Schritts stimmt.** Er bricht dort bei der ersten
  Abweichung ab, alles danach ist ungeprüft. In zwei Schritten zu B48 stand eine feste Zahl, die ein
  früherer Schritt schon geändert hatte (ein Medium gelöscht, eines mehr in der Bibliothek) – gesehen
  erst am neuen Stand, und das sah zuerst nach einem Fehler der App aus. Zahlen vom Stand aus rechnen,
  den der Schritt vorfindet, und diese Vorbedingung selbst prüfen.
- **Mehrere Gegenproben in einem Lauf:** Fehler in die gebauten Dateien einbauen, die verschiedene
  Schritte treffen (main: index.js unter out/main, Fenster: die Datei unter out/renderer/assets mit dem
  gesuchten Text), einmal laufen lassen, nachsehen, ob genau diese Schritte rot sind, danach neu bauen.
  So fiel am 26.12.2026 auf, dass eine Prüfung nur das Rechteck der Restzeit maß: Mit abgeschnittener
  Zeit blieb sie grün.
- **Bleibt ein Schritt in der Gegenprobe grün, prüft er noch nichts.** „Die laufende Zeile bleibt beim
  Ausblenden sichtbar“ war auch ohne die Korrektur grün (B25): Chromium holt die alte Scroll-Lage
  selbst zurück, wenn eine Liste erst höher und dann wieder niedriger wird. Rot wurde er erst, als der
  Titel im höheren Zustand wechselte. Erst messen, wann der Fehler wirklich auftritt (Lage der Zeile
  und `scrollTop` nach jedem Schritt ausgeben), dann den Schritt darauf bauen. Den `ResizeObserver`
  schaltet man dafür ohne neuen Build ab: `ResizeObserver.prototype.observe` vor dem Öffnen des
  Werkzeugs ersetzen und das eine Element auslassen.
- **Einen Schritt allein laufen lassen (`E2E_NUR`) heißt auch: ohne die Fenstergröße der Schritte davor.**
  `info-zeile` war so mit drei Sätzen „zu lang“ rot, im ganzen Lauf grün (26.12.2026).
- **Bricht die Leiste um, sind die Listen darunter 28 px niedriger** (B62) – unter Linux früher als unter
  Windows, weil die Schrift breiter ist. In Werkzeugen mit `statusKuerzt` geschieht das nicht mehr.
- **Abgeschnittenen Text prüfen:** bei `truncate` `scrollWidth > clientWidth + 1`, bei
  `line-clamp` `scrollHeight > clientHeight + 1` (Chromium meldet dort die volle Höhe), Zeilen als
  `scrollHeight / lineHeight` (`e2e/smoke.mjs`). **Schriften sind je System verschieden breit:**
  Die App nimmt die Systemschrift; DejaVu Sans unter Linux ist rund 18 % breiter als Segoe UI
  (zum Nachstellen unter Windows `document.body.style.fontFamily = 'Verdana'` – fast dieselben
  Maße). Vor einer Prüfung auf ganze Texte die Luft messen – die kleinste Breite, bei der der
  Text noch passt (Breite des Elements per Intervallhalbierung suchen), gegen die vorhandene.
  Bei den Beschreibungen der Kacheln waren es in Segoe UI mindestens 15 %, in Verdana 1 %:
  geprüft wird nur unter Windows (`Skip`). Die Namen hatten mindestens 18 % – bis G1
  (6. Dezember 2026): Bei „Betrachtungsabstand & Schrift“ braucht die zweite Zeile „abstand &
  Schrift“ in der mittleren Kachel 110 px in Segoe UI, 122 in Verdana, Platz sind 119 (das
  Fenster-Zeichen kleiner Werkzeuge nimmt 20 px). Seither zählen die Zeilen der Namen nur unter
  Windows und macOS, unter Linux nur die Breite. Breiten unter Windows schnell per
  `System.Drawing` (`MeasureString` mit `GenericTypographic`, 14 px) vergleichen.
- **Aufträge, die stehen bleiben:** Dateien, die keine Medien sind (`writeFileSync(f, 'kein
  Video')` als `.mp4`), enden beim Import sofort mit Fehler und bleiben in der Liste, bis
  „Erledigte entfernen“ – so füllt man eine Auftragsliste verlässlich. Laufende Aufträge sind mit
  den kleinen Testclips nach Bruchteilen einer Sekunde fertig. Im Video-Generator dasselbe über
  die Brücke: ein Projekt mit einer „kaputt.jpg“ an `api.videoGen.enqueue` – der Plan meldet
  „keine lesbare Bildspur“, der Auftrag endet mit Fehler (`gescheiterteAuftraege()` in
  `e2e/video-generator-layout.mjs`).
- **„Gewählt und sichtbar“ ohne Kennung des Felds messen:** den nächsten Vorfahren mit
  `overflow-y: auto|scroll` suchen und prüfen, dass das Element in dessen Rechteck liegt. Das greift
  am alten Stand (dort ist es `tool-main`) wie am neuen (das Feld) – der Schritt war vorher rot,
  weil die Vorschau unter dem Rand lag, nicht weil ein Feld fehlte (`e2e/video-generator-layout.mjs`).
- **`sticky` prüfen:** ungescrollt liegt die erste Zeile unter dem klebenden Block (`top` der Zeile
  ≥ `bottom` des Blocks), gescrollt ist `top` des Blocks gleich `top` des scrollenden Bereichs –
  so fällt auf, wenn er über den Inhalt rutscht oder darüber etwas hervorschaut (Suche der
  Bibliothek, Skill `review-checkliste`).
- **Knöpfe, die nur mit Tastaturfokus erscheinen** (`sr-only`, bis die Zeile `:focus-visible`
  enthält – die Pfeile der Playlist): `locator.focus()` geht auch unsichtbar, sichtbar werden sie
  erst nach einem Tastendruck – Fokus aus dem Skript nach Mausaktionen zählt in Chromium nicht als
  Tastaturfokus. Sichtbarkeit am Rahmen messen (`parentElement.getBoundingClientRect().width`, 1 px
  = versteckt), nicht mit `boundingBox()` des Knopfs: Der bleibt 20 px breit, auch wenn sein
  Rahmen ihn auf 1 px zuschneidet.
- **Zählen statt „ist enthalten“:** Der Schritt „Medium aus der Bibliothek auf eine Zeile“
  erwartet genau einen Eintrag mehr – so fiel auf, dass die alte Playlist ihn zweimal einfügte
  (Zeile und Liste nahmen `drop` an). Zeilen nicht über `[draggable="true"]` zählen: Mit Griff
  sind sie erst beim Drücken ziehbar (`:scope > div` der Liste).
- **Verdeckt oder nicht?** `click()` von Playwright klickt nur, wenn das Element den Klick auch
  bekommt – liegt eine andere Ebene darüber, scheitert es mit „intercepts pointer events“. Knöpfe,
  die erst beim Darüberfahren erscheinen: erst `hover()` auf den Bereich, dann `click()`. So fällt
  ein Knopf auf, der unsichtbar unter den Video-Ebenen der Wiedergabe-Engine liegt
  (`e2e/player-layout.mjs`, „FPS“).
- **Tastenkürzel wie vom Betriebssystem:** `w.webContents.sendInputEvent({ type: 'keyDown',
  keyCode, modifiers: ['control'] })` (danach `keyUp`) löst unter Windows und Linux auch
  Menü-Kürzel aus – so fiel auf, dass Strg+W eine Ausgabe schloss. Unter macOS laufen
  Menü-Kürzel über das System und kommen so nicht an; dort prüft `haertung.mjs` die Rollen aus
  `Menu.getApplicationMenu()`. Ob eine Seite **neu geladen** wurde, zeigt eine Marke in der Seite
  (`window.__marke = 1`, danach wieder lesen). Immer mit Gegenprobe, dass der Tastendruck
  überhaupt ankommt (F12 öffnet die DevTools, erst dann „in der Kundenansicht nicht“).
- **Protokollzeilen: die letzte lesen, nicht irgendeine.** Ein früherer Schritt hatte „[wach]
  Bildschirm bleibt an“ schon geschrieben; der Test fand die alte Zeile sofort und zählte die
  Sperren, bevor der Abgleich im main (alle 3 s) gelaufen war. `wachZeile()` in
  `e2e/haertung.mjs` nimmt die letzte Zeile mit der Kennung.
- **Zweite Instanz:** `spawn(require('electron'), ['--user-data-dir=<derselbe>', root])` und auf
  `'exit'` warten (Code 0); in der laufenden App vorher per `app.evaluate` `second-instance`
  zählen. Zwei Apps auf demselben Benutzerordner gibt es seit der Einzelinstanz-Sperre nicht
  mehr: `launchApp({ userData })` für einen Neustart erst nach `ctx.close()`.
- **Kopfzeilen frei setzen** (fremder `Origin`, fremder `Host` an einer Fernsteuerung): mit
  `http.request` aus `node:http`. Nodes `fetch` setzt `Origin`, übergeht aber einen gesetzten
  `Host` (gemessen) – die Anfrage käme mit der echten Adresse an.
- **Eine langsame Leitung nachstellen** (B56, `mitHandy` in `e2e/steuerseiten.mjs`): über die Seite, per
  `app.context().newCDPSession(page)` und `Network.emulateNetworkConditions`. Electrons
  `session.enableNetworkEmulation` bremst das Hochladen nicht (gemessen: 14 MB in 0,3 s statt in 7).
- **Was nur kurz dasteht, mitschreiben statt nachsehen** (B55, B56): Zwischen zwei Blicken des Tests
  liegen auf einem schnellen Rechner ganze Schritte. Ein `MutationObserver` in der Seite hält jede
  Änderung fest (Text und Breite des Balkens), geprüft wird danach der Verlauf – so fällt auch auf, wenn
  eine Zahl zurückspringt. Ob etwas ausgeblendet ist, sagt `getComputedStyle(e).display`: `innerText`
  liefert den Text auch dann.
- **Ist der Ton zu hören?** (B57, `hatTon` in `e2e/player.mjs`) Kann Chromium den Ton einer Datei nicht,
  läuft das Bild weiter, ohne `error`. Nur `webkitAudioDecodedByteCount` am `<video>` bleibt dann 0;
  gezählt wird auch, wenn der Ton stumm geschaltet ist. Die Gegenprobe gehört dazu: Dieselbe Stelle mit
  einer Dolby-Datei muss „nein“ sagen.
- **Ein Bild von einem Fenster, das der Test selbst öffnet** (die Handy-Seite, unsichtbar):
  `webPreferences: { offscreen: true }`. Ein verborgenes Fenster zeichnet sonst nicht, und die Aufnahme
  kommt nie.
- **Etwas mitten in der Übertragung prüfen** (Ausschalten beim Hochladen, `e2e/steuerseiten.mjs`,
  B42): keine große Datei schicken und auf den richtigen Moment hoffen, sondern `content-length` für
  das Ganze angeben, nur die Hälfte per `write` schicken und den Rest erst nach dem Eingriff per
  `end` (`halbGeschickt`). Vor dem Eingriff an der Wirkung feststellen, dass die Anfrage angekommen
  ist (beim Upload am Eintrag in `player-uploads/`), sonst prüft der Schritt nur, dass nichts da war.
- **Lange Zeitgrenzen in der echten App im Zeitraffer messen** (B44: 300 s in 20 s): vor dem Start des
  Servers per `app.evaluate` `createServer` aus `process.mainModule.require('node:http')` ersetzen und
  `requestTimeout`, `headersTimeout`, `connectionsCheckingInterval`, `keepAliveTimeout` und
  `IncomingMessage.prototype.setTimeout` durch denselben Faktor teilen. Der gebaute main ruft beides
  über das Modul auf, der Eingriff wirkt also ohne Umbau. Am alten Build gegenprüfen (dort muss die
  bekannte Zeit herauskommen) und einmal in Echtzeit bestätigen: Eine Grenze, die man nicht kennt,
  teilt man auch nicht.
- **Vorbedingung prüfen, wenn ein Test auf laufende Arbeit angewiesen ist:** Testdaten so lang
  wählen, dass die Arbeit auch auf einem schnellen Rechner noch läuft, und das vor dem Schritt
  ausdrücklich feststellen (`api.converter.list()` = `running`). `shutdown.mjs` hatte 60 s Video:
  ProRes war nach gut 10 s fertig, das vollständige Ergebnis sah wie eine liegen gebliebene halbe
  Datei aus. Lehre: Vor einer Ursache im App-Code das Protokoll ansehen (`avtoolbox-debug.log` im
  `userData` des Tests, die Rückfrage nennt die Zahl der Aufträge) und gegen `main` gegenprüfen.
- **Zeitgrenzen im Bildtakt nie als feste Millisekunden** („hell nur bis 60 ms“): Ein Frame kann
  auf dem macOS-Runner 30 ms und mehr dauern, und wer im selben Frame vor dem Zeichnen misst,
  sieht das alte Bild. Stattdessen den Verzug am vorigen Frame messen – „hell nach 60 ms nur,
  wenn der Frame davor noch im Blitz lag“ (`e2e/testton.mjs`, AV-Sync, macOS rot bei #179 mit
  39 → 69 ms). Gegenprobe: ein Blitz zur falschen Zeit muss weiter rot werden. Drei Nachträge
  vom November 2026 (macOS rot in #246 und auf main 6903999): die Zeit beim **Eintritt** in den
  Rückruf nehmen, vor `getImageData` (das Auslesen der Leinwand dauert auf dem Runner, eine Zeit
  danach liegt zu spät); den vorigen Frame **auch in der verworfenen Anlaufzeit** merken (sonst
  fehlt dem ersten Wert der Vorgänger – erster Frame bei 72 ms noch hell); und dieselbe Regel für
  die Mitte der Sekunde (ein langer Abstand ließ dort einen Frame mit dem Blitz von davor stehen).
  Jede Meldung nennt die Messwerte (welche Frames, ihr Vorgänger, Wert) und die Lage der Seite:
  rAF-Abstand, `document.visibilityState`, `document.hasFocus()` – so ist eine Drosselung von
  einem Messfehler zu unterscheiden, ohne den Lauf zu wiederholen.
- **`app.evaluate((electron, arg) => …, arg)`: Das Argument kommt als zweiter Parameter.** Der
  erste ist das Electron-Modul. Eine Warteschleife `(ms) => { … Date.now() + ms … }` rechnete mit
  dem Modul, lief gar nicht, und der Labor-Lauf „mit Last“ (ST6) sah aus wie ohne – erst die
  ausgegebene Dauer je Aufruf (bestellt 102 ms, gedauert 1 ms) verriet es. Künstliche Last deshalb
  immer mit gemessener Dauer ausgeben (`MOTTULBOX_E2E_LAST=1` in `e2e/stream.mjs`).
- **Messungen kosten selbst Zeit – teure nur im Labor.** Für die Messung zu ST6 rechnete der
  Spiegel je Bild ein Vorschaubild (3–15 ms), und genau dieser Lauf wurde auf dem Windows-Runner im
  Schritt „lippensynchron“ rot (−62 ms). Die Diagnose im Stream-E2E liest je paint nur, was billig
  ist (Helligkeit der Mitte, Kennung aus der Leiste). Eine Bildnummer im Clip lesen heißt: in der
  Fläche des Videos – auf dem Windows-Runner ist das Offscreen-Fenster nur 1024 breit, der Clip
  liegt eingepasst (`spiegel.mjs`).
- **Der Spiegel des Players ist um die Leiste höher als das Bild (ST6).** Unter dem Bild steht in
  8 CSS-px die Kennung (`shared/bildkennung.ts`), mit Bildschirm-Skalierung sind es mehr Zeilen
  (`leistenZeilen`: 1280 × 728 kam als 1282 × 729). Wer im paint misst – Mitte, Ränder,
  Bildnummer –, zieht die Leiste ab: `paintHoehe − round(8 · paintHoehe / Inhaltshöhe)` mit
  `win.getContentSize()` (`avDiagnose.mjs`, `spiegel.mjs`); NDI und Stream bekommen das Bild ohne
  sie. Der Stage-Timer hat keine Leiste.
- **Was im Rückruf eines Videos gezeichnet wird, landet im selben paint.** Der Spiegel zeichnet
  jedes Bild in `requestVideoFrameCallback` in eine Leinwand und schreibt dort die Kennung – im
  Labor (3.12.2026) passten 1.100 von 1.100 paints. Chromium wechselt das Bild des Videos aber auf
  einem anderen Thread: Unter Last hat das Video beim Zeichnen oft schon das nächste (CI-Linux 25
  von 140; Versuch mit 70 ms Warten im Rückruf: jedes Mal zwei Bilder weiter), `drawImage(video)`
  zeichnete es mit der Kennung des vorigen. Der Spiegel zeichnet darum `new VideoFrame(video)` und
  nimmt dessen Zeitstempel als Medienzeit des Bildes (`bildDesVideos` in `PlaybackEngine.tsx`;
  ohne CORS wirft der Konstruktor, dann das Video wie früher); die Kennung ist seit ST8, wann die
  Medien-Uhr bei diesem Bild stand (`kennungNachMedienUhr.ts`). Eine Marke neben einem `<video>`,
  das der Compositor selbst zeigt, landete je nach System im selben oder im nächsten paint. Ein
  `<video>` mit `display: none` dekodiert weiter und ruft weiter zurück. Prüfen, ob Kennung und
  Bild zusammengehören (`spiegel.mjs`): Eine eigene Probe im Spiegel rechnet in jedem Rückruf wie
  der Spiegel, wann die Medien-Uhr beim Bild stand (Medienzeit aus dem `VideoFrame`, sonst
  `mediaTime`); die Kennung jedes paints muss auf 15 ms zur Uhr seiner Bildnummer passen (die Nummer
  steht im Bild, ein Bild daneben wären 33 ms), Bilder ohne eigenen Rückruf werden vom nächsten
  gemessenen um ganze Bilder hochgerechnet. Gegengeprüft (4.12.2026, lokal): Mit der Wanduhr des
  Zeichnens als Kennung lagen alle 179 Kennungen 28 ms neben der Uhr, gedrosselt 27 bis 160 ms –
  beide Schritte rot. Bis ST8 (Kennung = Wanduhr des Zeichnens) suchte der Test den Rückruf, aus dem
  die Kennung stammte (±2 ms) – nicht vom letzten Rückruf davor hochrechnen: `now` ist die Zeit des
  Frames im Fenster (60 Hz), nicht die des Videobildes, ein Rückruf einen halben Abstand vor der
  Kennung rundete auf das falsche Bild (CI-Linux eines von 176). Last nachstellen:
  `webContents.debugger` mit `Emulation.setCPUThrottlingRate` (20×) – das Video wechselt weiter,
  Rückruf und Zeichnen kommen spät (gegengeprüft: ohne die Korrektur zeigten Kennungen auf das
  vorige Bild). Gedrosselt gilt eine Kennung erst über 25 ms als daneben (`NEBEN_LAST_MAX_MS`; so
  weit legt `stream/bildtakt.ts` ein Bild noch auf den Platz im Takt): Die Drosselung hält den
  Thread des Spiegels an beliebiger Stelle an, fällt das zwischen Wanduhr und Medien-Uhr, liegt eine
  Kennung um die Pause daneben (macOS-Runner 1 bis 2 von 270 paints, −18 bis −21 ms – mit 15 ms
  war der Schritt dort zufällig rot, 6.12.2026). Einen Blitz im Spiegel seinem paint zuordnen ebenso über die Kennung
  (`avDiagnose.mjs`: Medien-Uhr des Blitzbildes, 15 ms).
- **Werte aus dem Protokoll: das Muster muss die Form treffen, die wirklich geschrieben wird.**
  Das Stream-E2E suchte `Weg des Bildes: (\d+) ms`, der Sender schrieb `9.89990234375 ms` –
  drei Läufe meldeten „nicht gemessen“, obwohl gemessen wurde (22.11.2026). Werte fürs Protokoll
  runden, im Muster Vorzeichen und Nachkommastellen zulassen, und fehlt die Zeile, die letzten
  Zeilen des Dienstes ausgeben statt nur „fehlt“ (`e2e/stream.mjs`).
- **Ton − Bild zerlegen, bevor ein Verdächtiger feststeht.** Nach ST6 war ein macOS-Lauf knapp
  grün (CI 47225191053: −27 … −57 ms, die letzten vier Blitze gleich −35), und es sah aus, als
  messe der Sender den Spiegel ein Bild daneben. Zerlegt (Ton − Bild = Renderzeit des Pieps −
  Kennung + Piep nach der Renderzeit − Bild nach der Kennung) lag der Ausgleich des Spiegels meist
  auf ±5 ms – aber der Ton-Takt 22, später 40 ms neben seiner eigenen Renderzeit: Die Ton-Ausgabe
  des Runners setzte zweimal rund 20 ms aus (wie beim Testtongenerator, siehe unten), und der Takt
  führte erst ab 40 ms nach (seither ab 10 ms, Skill `ffmpeg-labor`). Das E2E gibt die Zerlegung
  seither je Blitz aus („je Blitz zerlegt“); die Windows- und Linux-Läufe desselben Stands zeigten
  dort 0 bis 6 ms. Gleich im ersten Lauf danach zeigte sie den nächsten Fall: −103 ms am ersten
  Blitz (CI 47270363608), Ton-Takt −8, Spiegel 8, alles im Rest – also weder Sender noch Spiegel,
  sondern die Messung: Der Mitschnitt begann mitten im Blitz (Video erst ab dem ersten
  Schlüsselbild, siehe `stream.mjs` oben). Ein Wert am Rand eines Mitschnitts ist erst einmal
  verdächtig, an beiden Enden.
- **Erst die Zeiten nebeneinander, dann die Erklärung.** Unter Linux setzte der Stream-Sender den
  Weg des Bildes in 20 s viermal (−17, 10, 16, −13 ms) – das sah nach einem Median aus, der hin
  und her kippt, und eine Sperre dagegen war schon gebaut. Erst mit allen Zeiten seit dem Start
  von ffmpeg zeigte sich: Jeder Wechsel kam 2–3 s nach einem Hänger und glich einen echten Sprung
  der Anzeige um ein Bild aus (Blitz davor −38, danach −5; +29, danach 0) – die Sperre hätte ihn
  verzögert (22.11.2026). Deshalb gibt `e2e/stream.mjs` Blitze, Hänger und jeden Wechsel in
  derselben Zeit aus. Ein Wechsel braucht aber keinen Hänger davor: Auf einem macOS-Runner kippte
  die Anzeige auch so zwischen zwei Lagen ein Bild auseinander (Spiegel 10 ms nach und 21 ms vor
  der Medien-Uhr; CI 47281705487, Versuch 2, 4.12.2026). Der Sender setzte den Weg fünfmal und lag
  trotzdem bei vier Blitzen ±33 ms daneben – kein Fehler im Sender, sondern der Median, der dem
  Kippen nur verspätet folgt (damals Spalte „Spiegel“ in „je Blitz zerlegt“). Seit ST8 trägt jedes
  Bild die Medien-Uhr als Kennung, den Median gibt es nicht mehr; die Spalte heißt „Kennung vor
  der Medien-Uhr“ und zeigt nur noch das Zittern beim Lesen der Uhr.
- **Lässt der Spiegel den Anfang eines Blitzes aus, ist das kein Versatz.** Auf dem Linux-Runner
  zeichnet der Spiegel nur 21–24 Bilder/s. Mal fehlte das erste Bild eines Blitzes (Ton − Bild −36
  statt −3 ms), einmal auch das zweite (−70 ms, rot; 3.12.2026) – dabei lag im Strom jedes Bild an
  seinem Platz („Bild nach der Kennung“ überall 6–7 ms). `streamZuordnung` zählt darum je Blitz die
  Bilder vom Anfang, die kein paint zeigte (`ausgelassen`), und der Schritt wertet ohne sie.
  Gezählt an der Medienzeit des ersten hellen paints – seit ST8 über den Rückruf, dessen Medien-Uhr
  seiner Kennung am nächsten liegt, plus ganze Bilder (`bildDesPaints`). Nie über Wanduhren zählen,
  sonst sähe ein Spiegel, der zu spät zeichnet, aus wie ausgelassene Bilder. Nachstellen:
  `MOTTULBOX_E2E_DROSSEL=16` drosselt im Stream-E2E die Seite des Spiegels. Am Windows-PC schaffte
  er 8-fach noch 29 Bilder/s, 16-fach nur 15 – die ausgelassenen Bilder erkannte die Zählung dabei
  richtig (−32 → 1 ms, −65 → 2 ms), der Schritt war aber zu Recht rot: Bei so viel Last werden die
  Zeiten des Spiegels selbst unruhig (+64 und −99 ms ohne ausgelassenes Bild), mehr als am Runner.
- **Zeitfehler, die nur unter Last kommen: mehrere Läufe je Betriebssystem.** Nach #248 waren
  zwei Branch-Läufe am Mac grün, main danach rot (−126 ms: eine zu früh gemeldete Renderzeit
  wurde zum Anker des Tons). Vor dem Melden den macOS-Job mehrmals neu starten
  (`gh run rerun <Lauf> --job <Job>`, nacheinander – ein neuer Push bricht den Lauf ab) und alle
  Laufnummern mit ihren Werten in den PR schreiben.
- **Zeitgrenze für knappe Runner: EINE Regel für alle Schritte, und daneben eine Prüfung ohne
  Uhr.** Der ST10-Schritt in `stream.mjs` war auf dem macOS-Runner (3 Kerne, libx264) dreimal rot,
  obwohl der Import richtig wartete: Player / Timer 0,36 / 0,40 s (CI 50387660602), 0,56 / 0,77 s
  (50742621461), 0,38 / 0,23 s (50998416451) hinter der Uhr, nach 2 bis 6 s aufgeholt; sonst 0,03
  bis 0,25 s (18. bis 22.12.2026). Der ST9-Schritt davor erlaubte dort schon 1 s, ST10 nicht – die
  Ausnahme stand nur in einem Schritt. Beide nehmen sie jetzt aus `streamRechner()`; mit
  GPU-Encoder oder ab 4 Kernen bleibt es bei 0,3 s. Wer eine Grenze lockert, misst die Gegenprobe
  auf DEM Rechner, für den sie gilt: Ohne Warten lag ein Strom am Laptop 2,4 s zurück, auf dem
  macOS-Runner nur 0,51 / 1,06 s (CI 51019775713) – die 1 s trennt dort kaum. Verlässlich rot
  halten den Schritt dort `wartet` und `status === 'queued'` (ohne Warten `converting`); solche
  Prüfungen beim Lockern nie weglassen. So geht die Gegenprobe ohne PR und ohne Commit mit
  kaputter App: Wegwerf-Branch, in dem `ci.yml` nur auf `push` dieses Branches hört, einen
  macOS-Job mit dem einen Skript startet und die App-Zeile erst im Runner ersetzt; danach löschen.
  **Vorher die alten Läufe auslesen:** Schreibt der Schritt seinen Messwert ins Protokoll, liegen beide
  Seiten oft schon da (`gh run view <Lauf> --job <Job> --log`, mit `--attempt` auch frühere Versuche).
  So beim Tempo des langen Videos in `playlist-lauf.mjs`, rot mit 0,86 in einem Pull Request, der den
  Player nicht berührt (PR 371, 1.1.2027): 23 Macs der CI 0,85 bis 1,00, auch schon vor den 30 s, mit
  dem Fehler 0,44 und 0,63, Linux und Windows immer 1,00. Die Grenze liegt am Mac deshalb bei 0,75, sonst
  bei 0,9.
- **`stream.mjs` ist still, aber nicht unsichtbar:** Der Testclip piept nur im Strom – der Spiegel
  gibt nichts aus, und die Vorschau im Werkzeug ist ab Werk stumm (`muted: true` in
  `shared/player.ts`). Kein Vollbild; das normale Hauptfenster geht auf, und die Importe lasten
  den Rechner aus.
- **Zeitabstände: prüfen, was die App bekommt, nicht was der Test wollte.** Auf dem macOS-Runner
  kommen Eingaben von Playwright später an, als die Pausen im Test sagen, und die Seite hängt
  gelegentlich kurz (`main` rot nach #226 und #227, 14.11.2026: „Tippen“ ergab 111 statt etwa
  120 BPM, ein Metronom-Abstand 594 statt 300 ms). Deshalb die Zeitstempel mitschreiben, aus
  denen die App rechnet (`pointerdown`-Hörer in der Seite, `e2e/tone-generator.mjs`), und das
  Ergebnis daraus nachrechnen; bei Takten einen ausgelassenen Schlag zulassen, wo die App ihn
  nach einem Hänger mit Absicht auslässt (`checkBeatGaps` in `e2e/toneTap.mjs`), höchstens einen –
  auch im minimierten Fenster: Gedrosselt fehlt dort fast jeder zweite Schlag, ein einzelner
  Aussetzer ist ein Hänger (`main` rot nach #233, 15.11.2026: 500, …, 1000, 500; streng gelassen
  war das zu streng). **Abstände im Takt in der Zeit des Audio-Kontexts messen**
  (`onsets(rec, { timeCol: AUDIO_MS })`), nicht mit der Wanduhr: Nach ihr plant der Ton-Kern.
  Stockt die Audioausgabe des Runners, steht die Kontextzeit still, die Wanduhr läuft weiter –
  ein Abstand wird länger, danach liegt jeder Schlag später (`main` rot nach #236, 16.11.2026:
  497, 620, 505). Ein Neubeginn oder Drosseln zeigt sich auch dort; Piepe zur vollen Sekunde
  (AV-Sync) bleiben auf der Wanduhr. Gezählte Ereignisse in einem
  festen Zyklus (Pausen der Kanal-Kennung, `main` rot nach #230, 15.11.2026: rechts 1 statt 2
  Pausen): Ist die erste Messung gestört, einmal den nächsten Zyklus messen, statt die Erwartung
  aufzuweichen – ein echter Fehler (vertauschte Kanäle) zeigt sich in beiden; die gestörte
  Messung ins Protokoll schreiben. Nachstellen lokal: die Seite per `page.evaluate` mit einer
  Warteschleife 350 bis 450 ms blockieren bzw. die Pause zwischen den Klicks verlängern – der
  alte Stand der Prüfung muss dann rot werden. Stockende Audioausgabe: während der Aufnahme in
  der Seite `ctx.suspend()`, 150 ms warten, `resume()` – vorher `state` per
  `Object.defineProperty` auf `'running'` festhalten, sonst beendet der Kern den Ton. Ein
  AudioWorklet, das 150 ms blockiert, verschob unter Windows nichts (Chromium holt auf).
- **Nach Öffnen oder Klick nie sofort zählen oder Attribute lesen:** Auf macOS in der CI sind
  Leiste und Schublade dann oft noch nicht nachgezogen (rot bei #153: Schublade noch da, Knopf
  „PDF exportieren“ noch nicht da). `expectCount(locator, n, was)` / `expectAttr(…)` in
  `e2e/layout.mjs` warten bis 5 s; sonst `assert.ok(await waitFor(…))` mit Trefferzahl in der Meldung.
  Ebenso **Zustand, den ein anderer Teil nachmeldet**: Der Stand der OSC-Fernsteuerung
  (`api/state`) kommt erst nach dem OSC-Paket vom Renderer zurück – einmal gelesen stand die
  Auswahl in der macOS-CI noch auf 0 (17.10.2026, `e2e/osc.mjs`). Ein Ereignis abwarten heißt
  nicht, dass alles danach Gemeldete schon da ist.
  Ebenso **eine Anzeige, die schon dasteht**: `waitFor()` auf die Info-Zeile war sofort zufrieden,
  weil sie noch vom Schritt davor da war (die Maus ruhte auf dem Papierkorb einer Kachel). Gelesen
  wurde der alte Satz, bevor React den neuen gezeichnet hatte: `main` nach PR 349 nur unter Linux
  rot, im Pull Request überall grün (24.12.2026, `e2e/player-layout.mjs`). Auf den Inhalt warten,
  nicht auf das Element, und in der Meldung nennen, was da stand. Nachgestellt mit verzögertem
  `MessagePort.postMessage` (siehe unten, „Nach dem Löschen“).
  Ebenso **was der Startbildschirm aus den Einstellungen zeigt** (Favoriten, „Zuletzt benutzt“): Er lädt
  sie bei jedem Zurückkommen neu, die Kacheln stehen schon vorher da – auf eine Kachel zu warten genügt
  nicht (PR 365, nur unter Linux rot, `reiheDa()` in `e2e/schnellzugriff.mjs`). Nachgestellt, indem
  `ipcMain._invokeHandlers` für `settings:get` 500 ms später antwortet.
  Feste Pausen (`sleep(900)`, dann einmal
  messen) kippen unter Last: In der vollen Suite blendete der Testton nach 900 ms noch ein
  (`e2e/testton.mjs`). Liegt der Zielwert auf dem Weg einer Rampe (Einblenden, Pegel-Deckel),
  **zweimal in Folge** treffen lassen – sonst besteht ein kaputter Wert, der nur durchläuft.
  Ebenso Bilder: Im Spiegel stand nach `clear` und `sleep(1000)` auf dem macOS-Runner noch das
  letzte Videobild statt des Ruhebilds (PR 306, `spiegel.mjs`) – jetzt wartet der Schritt mit
  `waitFor` auf Testbild und Schwarz und nennt im Fehler die zuletzt gelesenen Proben.
- **Native Dialoge ersetzen** (`api.confirm` → `dialog.showMessageBox` im main): Stub per
  `app.evaluate`; mit `holdConfirm` bleibt er offen, bis man ihn beantwortet. `api.choose`
  (mehr als zwei Antworten) läuft über denselben Dialog: `stubConfirmSequence(app, [1])` wählt
  den zweiten Knopf („Beide behalten“, `e2e/mini-manual.mjs`). Eine leere Folge antwortet mit 1
  – vor dem nächsten Bestätigen wieder `stubConfirm(app, true)` setzen.
- **Ziehen zum Sortieren** (`components/ui/sortable.tsx`): **nicht `dragTo`**, sondern von Hand
  in Schritten – `griff.hover()`, `mouse.down()`, ein Stück bewegen (Ziehen startet), dann über
  die Zielzeile bewegen (mit `steps`, zweimal), `mouse.up()`. `dragTo` bewegt die Maus nur einmal:
  unter Windows ging das, in der macOS-CI kam kein `dragover`/`drop` an, und die Reihenfolge blieb
  (PR #166, 18.10.2026; Playwright-Doku: „mindestens zwei Mausbewegungen“). Die obere Hälfte der
  Zielzeile heißt „davor“. Der Griff (`role="img"`, Name „Gerät ziehen zum Verschieben“) macht
  die Zeile erst beim Drücken ziehbar, also am Griff ansetzen, nicht an der Zeile. Danach die
  Reihenfolge prüfen (Wert vorher feststellen, sonst besteht der Test ohne Ziehen). Muster
  `e2e/mini-manual.mjs`.
- **Einstellungs-Broadcast erreicht das auslösende Fenster nicht.** „Ein anderes Fenster
  speichert“ also wirklich testen: `api.openToolWindow(id)` + `app.waitForEvent('window')`.
  Umgekehrt: `window.api.setSettings(…)` aus dem Testfenster ändert zwar settings.json, aber
  nicht die Oberfläche desselben Fensters (Menüpunkt blieb „deaktiviert“, 18.10.2026) – solche
  Einstellungen über die Oberfläche setzen (App-Menü, Dialog per Stub), wie ein Nutzer.
- **Exportierte HTML-Seite durchklicken** (Handy-Fassung mit eigenem Skript): in main ein
  `BrowserWindow` die Datei `loadFile`-en lassen und es über `app.waitForEvent('window')` als
  Playwright-Seite greifen (`e2e/mini-manual.mjs`) – so laufen Skript und Klicks wie im Browser.
- **Dieselbe Route noch einmal setzen lädt nichts neu**, und Ausgabe-Routen (`#/output`) lesen
  ihre Konfiguration nur beim Öffnen: erst `/`, dann die Zielroute.
- **Gesteuerte Checkboxen:** `.check()` scheitert, wenn der Zustand erst nach dem Speichern
  umspringt – `click()` und dann mit `waitFor` auf das Ergebnis warten.
- **Ton messen statt hören:** `installToneTap(page)` aus `e2e/toneTap.mjs` vor dem Start – jede
  Verbindung zum `AudioDestinationNode` bekommt zusätzlich Analysatoren (links, rechts, Summe;
  die Summe ist gegenphasig still); Spitzen per `getFloatTimeDomainData`, Frequenz per FFT,
  Verläufe per `setInterval` in der Seite. Bei einem kleinen Werkzeug in dessen Fenster
  einbauen, nicht im Hauptfenster. Der Analysator sieht den Ton um die Ausgabelatenz früher, als
  er aus dem Gerät kommt. Messfenster so legen, dass beide Grenzen sicher im Ton liegen, nicht
  in einer Pause. **Kurze Klicks mit 2048 Samples aufnehmen:** Der Ton wird in Blöcken von etwa
  10 ms gerechnet, ein Fenster von 256 Samples sieht nur einen Teil jedes Blocks und erwischte
  jeden zweiten Metronom-Klick erst abgeklungen (0,026 statt 0,071) – das sah aus wie „nur jeder
  zweite Schlag“, gespielt hatte die Engine alle. Im Zweifel `AudioScheduledSourceNode.prototype.start`
  umlenken und mitschreiben, was wirklich eingeplant wird (`AudioBufferSourceNode` hat ein
  eigenes `start`). **Ob ein Kanal klingt, am Dauerton prüfen, nicht am Polaritätspuls** (1 ms, alle
  0,5 s): Stockt der Rechner, fängt eine kurze Aufnahme keinen Puls ein. In PR 357 war so nur der
  macOS-Lauf rot („links still“, 26.12.2026), und der Schritt danach gleich mit, weil der Kanal noch
  auf „Links“ stand.
- **Die CI-Rechner unter Linux und Windows haben kein Audiogerät** (macOS schon): Chromium
  feuert dort gleich nach dem Anlegen `error` am `AudioContext`, hält ihn an und rechnet nach
  `resume()` auf einem Ersatzgerät weiter – der Analysator misst trotzdem. Lokal mit Gerät kommt
  dieser Fehler nie: Ein Ton-Test, der lokal grün und in der CI rot ist, zuerst daraufhin
  ansehen. Nachstellen lässt er sich mit einer Unterklasse von `AudioContext`, die nach dem
  Anlegen `error` sendet und `suspend()` ruft (letzter Schritt in `e2e/tone-generator.mjs`).
- **Einen Rechner ohne Tonausgabe nachstellen:** `launchApp({ args: ['--fail-audio-stream-creation'] })`
  – jeder Ton-Kontext hält gleich wieder an, `resume()` allein scheitert (letzter Schritt in
  `playlist-lauf.mjs`; ein abgezogener HDMI-Monitor mit Ton ist am Gerät noch nicht geprüft). Läuft
  danach alles, ist es erst die halbe Prüfung: das Tempo gegen die Uhr messen, auch am Mac.
  `--disable-audio-output` taugt dafür nicht: Damit läuft alles auf einem Ersatzgerät.
  **Ein Wettlauf beim Aufbau** zeigt sich nur auf einem langsamen Rechner (B65, 30. Dezember 2026: einmal in
  der Windows-CI, lokal dreimal grün): Die langsame Stelle mit `app.context().addInitScript(…)` aufhalten
  (dort `AudioWorklet.prototype.addModule` um 1,5 s), bevor das Fenster aufgeht – es gilt auch für
  Fenster, die der main erst später öffnet. Dann ist der Fehler jedes Mal da.
- **Zeichenflächen haben Fenstergröße:** vor Pixelprüfungen `page.setViewportSize(…)`, gelesen
  wird mit `getImageData`.
- **Fernsteuer-Seiten** in `openBrowserWindow` öffnen (unsichtbares Electron-Fenster ohne
  Preload, Zeitzone per `timezoneId`); Playwright-Chromium ist nicht installiert. Eigene Ports
  verwenden (z. B. 18092), damit eine laufende Mottulbox nicht stört; vor Tests auf den festen
  Port 8090 mit `portFree` prüfen.
- **Ein nur verstecktes Fenster zeichnet etwa einmal je Sekunde** – und Playwright wartet vor jedem
  Klick und nach jedem `setViewportSize` auf gezeichnete Bilder. Für viele Seiten oder Größen
  `openBrowserWindow(app, url, { fluessig: true })` (offscreen, volle Rate) und die Größe über
  `Emulation.setDeviceMetricsOverride` (B70: 13 Seiten in 2 statt 26 s).
- **Maße in der CI vorab mit anderen Schriften prüfen:** eine Wegwerf-Kopie des Skripts, in der nach
  dem Öffnen `addStyleTag({ content: '*{font-family:Tahoma !important}' })` steht (≈ macOS, `Verdana`
  ≈ Linux) und `process.platform` ersetzt ist. In B70 wäre ein hier grüner Schritt auf beiden rot
  gewesen, ohne dass etwas falsch war.
- **Warten auf die neue Seite, nicht auf irgendeine:** Adresse und Kopfzeile wechseln sofort, der
  Inhalt wird nachgeladen – so lange steht noch das vorige Werkzeug da. `main h2` war deshalb auch
  beim Testtongenerator „da“, der gar keine Kartenüberschrift hat, und beim zweiten Mal (schon
  geladen) lief dasselbe Warten ins Leere (B70). Auf etwas warten, das nur die neue Seite hat.
- **Zweiter Tipp auf dieselbe Stelle, sobald sich das Bild ändert** (Doppeltipp auf eine Liste, die
  nachrückt; `e2e/steuerseiten.mjs`, B40): nicht mit festem Abstand klicken – ob die neue Liste dann
  schon da ist, entscheidet der Rechner. In einem `evaluate` die Mitte des Knopfs merken, per
  `document.elementFromPoint` antippen, im `MutationObserver` auf die neue Liste warten und an
  derselben Stelle noch einmal `elementFromPoint(…).click()`. Dazu festhalten, WAS getroffen wurde
  (Titel der Zeile): Lag dort gar kein Knopf, wäre der Schritt grün, ohne etwas zu prüfen.
  In der App liegt dort oft das Symbol (`<svg>`), und das hat kein `click()`: erst `closest(…)` zum
  Knopf (`klickSobaldNeu` in `e2e/player-layout.mjs`, B41).
  **Den Abstand („80 ms“) gibt die Uhr der Seite vor, nicht der Rechner:** `mitStehenderUhr(page, fn,
  arg)` hält `performance.now()` an, solange `fn` in der Seite läuft, `window.uhrVor(80)` stellt es
  weiter. Vorher wartete eine Schleife in der Seite. Auch das half nicht, als ein macOS-Rechner der
  CI zwischen den Klicks 344 ms stockte (24.12.2026, Lauf 51483886550): Die Sperre von 0,3 s war zu
  Recht vorbei, der Schritt rot, obwohl die App richtig lag. So eine Härtung in beide Richtungen
  gegenprüfen: Mit einem Hänger von 400 ms vor dem zweiten Klick (Schleife über `Date.now()`, in einer
  Kopie des Ordners `e2e`) ist der alte Helfer rot und der neue grün, ohne Sperre in der App sind es
  beide. Einen echten Hänger prüft der Schritt zu B52 in `e2e/timer-layout.mjs`: Mausklicks per CDP
  (`Input.dispatchMouseEvent`) 120 ms auseinander, dazwischen hält eine Schleife die Seite 450 ms an.
  `el.click()` taugt dafür nicht, sein `timeStamp` entsteht erst beim Aufruf; ohne Hänger geht es mit einem
  `new MouseEvent()`, das man später abschickt (`e2e/steuerseiten.mjs`).
  Läuft die Sperre über `setTimeout` statt über diese Uhr (`useSchild`), die Zeitgeber mit 300 ms
  zurückhalten, bis beide Klicks da sind (`schildBleibt` in `e2e/player-layout.mjs`, B25).
  **Eine Sperre hat mehrere Auslöser, jeder braucht seinen Fall:** Der
  Doppelklick blieb grün, als die Sperre in der Gegenprobe nur noch nach dem Klick griff – erst eine
  neue Reihenfolge per Befehl, mit zweimal demselben Titel vorn, deckte es auf.
  Für eine Liste mit ✕ gibt es das fertig: `pruefeDoppelklick(page, { knopf, eintrag })` im Harness
  (B43). Es verlangt, dass der zweite Klick wirklich das nächste ✕ trifft, und das hängt an der
  Länge der Liste: Steht der Knopf unter ihr (Medien-Info) oder ist sie unten angeheftet
  (Import-Liste), liegt dort mit drei Einträgen nichts, mit einer scrollenden Liste schon. „Trifft
  nicht“ heißt also erst einmal: mit mehr Einträgen versuchen, nicht: kein Fehler. Ebenso die
  Breite: Der Stern unter „Alle“ schien in Ordnung (0 von 30 Kacheln bei 1366 px), bei drei
  Kacheln je Reihe traf der zweite Klick dann doch eine andere. Gegenprobe für alle Listen:
  `SPERRE_MS = 0` – jeder Schritt aus `liste(…)` muss rot werden. Ohne neuen Build: die Konstante in
  der gebauten Datei unter `out/renderer/assets` ändern (sie steht dort einmal), danach zurück.
  **Rückt ein anderer Knopf nach, taugt `doppelklick` nicht:** Er klickt nur, was wieder `knopf`
  ist, der Schritt bliebe am alten Stand grün. Dann die Stelle merken (`boundingBox`) und zweimal
  `page.mouse.click` darauf, das zweite Mal erst, wenn die Zeile umgebaut ist (Video-Konverter,
  B45). Für die Leiste unter der Kopfzeile gibt es das fertig: `doppelklickLeiste(name, dann, x)` in
  `e2e/doppelklick.mjs` (B46). Es klickt an der Stelle von `name`, was auch immer dort liegt, sobald
  die Knöpfe `dann` da sind, und liefert, was der zweite Klick traf und wie weit `dann[0]`
  verrutscht ist. `x` wählt den Rand: Am linken lag der Nachbar von links, am rechten der von
  rechts, in der Mitte war beides nicht zu sehen. Der zweite Klick kommt sofort nach dem Umbau, noch
  vor dem nächsten Durchlauf von React: So fiel auf, dass Store und `useState` nacheinander greifen
  (Video-Konverter) – mit einem `sleep` dazwischen wäre der Schritt grün geblieben. Meldungen aus
  main dabei so früh schicken wie die echten: `meldung` geht sofort hinaus, `antwort` erst nach
  `nach` ms.
  **Eine Sperre schluckt auch den ersten Klick des Tests**, wenn gerade etwas gewechselt hat: erst
  0,4 s warten. Ein Messskript, das nach dem Schließen nur 150 ms wartete, maß deshalb den zweiten
  Klick als ersten – und sah dabei sogar gut aus.
  **Start und Stopp ohne echten Start:** `antworteMit({ kanal: { antwort, meldung, nach } })`
  ersetzt die IPC-Handler und meldet den neuen Stand wie main, `angekommen(kanal)` zählt die Aufrufe
  – so prüft ein stilles Skript auch „Vollbild starten“. Einstellungen, die das Werkzeug dabei
  liest, beim Start mitgeben (`launchApp({ settings })`): `api.setSettings` erreicht das eigene
  Fenster nicht.
  **Nach dem Löschen auf den Inhalt warten, nicht auf die Anzahl** (`listeWird` im Harness): Haben
  die Zeilen den Index als Schlüssel (`key={i}`, Builder der LED-Wall und OSC), ist die Zeile schon
  weg, während im Feld noch die alte Zahl steht – `useDraft` übernimmt den neuen Wert erst im
  nächsten Durchgang (gemessen 2 bis 7 ms, gebremst bis 69 ms). In der CI las der Schritt unter
  Linux genau dann, und es sah aus, als lösche die App den falschen Abschnitt (CI 51178108970). Die
  Seite zu bremsen, stellte das nicht nach (neunmal grün). Erst als `MessagePort.postMessage`,
  worüber React den zweiten Durchgang plant, 80 ms später kam, war der alte Schritt jedes Mal rot.
  **Eine Sperre in der App trifft auch die anderen Skripte:** Playwright ist nach etwa 50 ms beim
  nächsten Knopf, und die Sperre schluckt diesen Klick. `smoke.mjs` setzt drei Sterne nacheinander
  und wartet deshalb dazwischen 350 ms (`sternKlicken`). Wer das Verhalten eines Knopfs ändert,
  sucht vorher in `e2e/`, wer ihn noch klickt – die eigenen Skripte grün zu haben, reicht nicht.
- **Stand eines Stores setzen, dessen Werkzeug schon offen war:** `debouncedStorage` sichert
  Ausstehendes beim Verlassen der Seite und überschreibt damit, was der Test kurz davor in den
  localStorage geschrieben hat – das Neuladen brachte den alten Stand. Deshalb erst im `pagehide`
  schreiben (`neuLaden()` in `e2e/doppelklick.mjs`, B43). An der alten App fiel es nicht auf: Dort
  scheiterte der Schritt davor, und bis zum Neuladen war längst gespeichert.
- **Auf ein Ereignis in der Seite nur mit Zeitlimit warten** (`setTimeout(() => fertig(false), …)`
  neben dem `MutationObserver`): Weder `page.evaluate` noch `runSteps` haben eines – kommt das
  Ereignis nie, steht der Lauf, bis die CI den Job nach 45 Minuten abbricht, ohne zu sagen, wo.
- **Importierte Medien an `originalName` erkennen, nicht am `title`:** Der Titel bekommt nach dem
  Umwandeln einen Zusatz („icon-192 · Letterbox“). Wer nach dem Dateinamen sucht, wartet bis zum
  Zeitlimit. Am Ende des Schritts per `libraryDelete` wieder weg damit.
- **Verbindungsabbruch:** `frierbareWeiterleitung(port, ziel)` aus dem Harness „friert“ Sockets
  ein (Beispiele `e2e/timer.mjs`, `e2e/steuerseiten.mjs`) und bildet so das halboffene
  WLAN-Aussetzen nach; Erholung großzügig abwarten.
- **Fernsteuerung lokal** (Windows): Der erste Server einer `electron.exe` löst die Rückfrage der
  Windows-Firewall aus, je Pfad einmal – in einem frischen Worktree also mitten auf dem
  Bildschirm. `Get-NetFirewallApplicationFilter` zeigt, welche Pfade schon bekannt sind;
  `ELECTRON_OVERRIDE_DIST_PATH=<…>/node_modules/electron/dist` nimmt für den Lauf eine bekannte
  `electron.exe` derselben Version.
- **Mit dem Finger tippen und wischen:** `mitFinger(w, async ({ tipp, wische }) => …)` in
  `e2e/harness.mjs` schickt einzelne Berührungen (`Input.dispatchTouchEvent`), Chromium macht daraus
  Klick oder Scrollen samt `pointercancel`. Die fertigen Gesten `Input.synthesizeTapGesture` und
  `synthesizeScrollGesture` lösten beides nicht aus, es kamen nur `pointerdown` und `pointerup` an
  (gemessen am 23.12.2026 mit Electron 45.7, B22). Zum Wischen an einer Stelle aufsetzen, an der
  nichts zu bedienen ist, und auf die neue Lage warten statt auf eine Zeit. Ein Tipp ins Leere trifft den
  nächsten Knopf im Umkreis: (4, 4) öffnete das App-Menü, und erst die Schritte danach waren rot
  (30.12.2026). Darum auf eine Überschrift mitten in einem Feld tippen.
- **Testmedien per lavfi** (`findFfmpeg()`), ohne ffmpeg `throw new Skip(…)`.
- **Mikrofon einspeisen:** `launchApp({ args: ['--use-fake-device-for-media-stream',
  '--use-file-for-fake-audio-capture=<datei.wav>'] })` (Beispiel `e2e/rta.mjs`). **Nicht**
  `--use-fake-ui-for-media-stream`:
  Das umgeht die Berechtigungsregel der App – so blieb unbemerkt, dass sie dem RTA das Mikrofon
  sperrte. Chromium spielt die Datei in Schleife; an der Naht spritzt es kurz breitbandig (eine
  Nachbarterz las −56 statt −134 dB) – Signale lang machen (60 s). Zeichenflächen prüfen über
  `getImageData` mit dem hellsten Wert in einem kleinen Fenster (eine Sinus-Linie ist ~1 px –
  Wasserfall/Zeitachse in `e2e/rta.mjs`). Messwerte nie einmal sofort ablesen, sondern mit
  `waitFor` bis eingeschwungen: Direkt nach dem Start klingt das Einschwingen breitbandig ab –
  die Windows-CI las eine Nachbarterz mit −59,4 statt unter −60 dB (Oktober 2026; die CI-Karte
  läuft dazu mit 44,1 statt 48 kHz). Ihr `aria-label` nie wie ein Feld nennen, sonst findet
  `getByLabel` beide. Ganze Werte zeigt die
  Oberfläche ohne „,0“ (`fmt`) – Muster mit optionaler Nachkommastelle.
- **Frische Stores sind nicht leer:** Die OSC-Steuerung startet mit einem Beispiel-Set (fünf
  Kacheln) – Zählungen und eindeutige Knöpfe („AUS“) nur in einem neu angelegten Set.
- **Zustand eines Werkzeugs mit Handy-Fernsteuerung** über deren `api/state` lesen und Befehle per
  `api/command` schicken (eigener Port, vorher `portFree`): so sieht der Test, was das Handy sieht.
- **UDP-Ziele** (OSC): `dgram`-Socket auf Port 0 binden, die App per `setConfig` dorthin zeigen;
  Pakete im Test lesen und schreiben (OSC-Kodierung steht in `e2e/osc.mjs`).
- **Datei- und Speicherdialoge** ebenso per `app.evaluate` ersetzen: `dialog.showOpenDialog` /
  `dialog.showSaveDialog` liefern feste Pfade (Beispiel `e2e/video-generator.mjs`). Die Optionen
  stehen im letzten Argument (davor ggf. das Elternfenster) – so lässt sich auch der Startpfad
  prüfen (Beispiel `e2e/smoke.mjs`).
- **`app.evaluate` in Warteschleifen** mit `.catch(() => false)`: Kurz nach dem Start wirft
  Playwright gelegentlich „Resulting promise was garbage collected“ (CI unter Linux).
- **Beenden testen:** `app.quit()` per `app.evaluate` (in `setTimeout`, sonst reißt die Antwort
  ab), auf `app.process()` 'exit' warten; übrige Prozesse am Pfad des gebündelten ffmpeg
  erkennen (PowerShell `Get-Process … ; exit 0` – ohne Treffer endet es sonst mit 1). Beispiel
  `e2e/shutdown.mjs`.
- **Fehlersuche:** `E2E_DEBUG=1` schreibt Ausgabe und Ende des main-Prozesses sowie
  Fenster-Ereignisse (neu, geschlossen, abgestürzt) mit. `E2E_FENSTER=1024x730` stellt das
  Hauptfenster so klein ein wie auf den CI-Bildschirmen unter Windows und macOS (siehe unten).
- **Werkzeug-Muster greifen:** `page.getByTestId('tool-bar')` (Attribute `data-active`, `data-kind`)
  und `getByTestId('settings-drawer')` (`data-pinned` sagt, was gilt – unter der Grenze `false`,
  auch wenn „angeheftet“ gemerkt ist: 1100 px, in Werkzeugen mit Arbeitsfläche Schublade +
  `mittel`, siehe „Anordnung prüfen“); Knöpfe über ihre Namen („Einstellungen“,
  „Schublade lösen“, „Vollbild starten“). Eine Bereichs-Überschrift heißt Titel + Zusammenfassung –
  mit Regex suchen (`{ name: /Handy & Browser/ }`). Die Gruppen der Schublade (B35) sind
  `[role=group][data-gruppe]` mit dem Namen als `aria-label` – die Reihenfolge prüft
  `schublade-gruppen.mjs`. Einen Abschnitt eindeutig über seinen Titel greifen:
  `drawer.locator('section > button[data-info-name="Verbindung"]')` (die Zusammenfassung im
  Namen ändert sich mit den Werten); was unter „Erweitert“ ab Werk zu ist (ATEM-Verbindung,
  Zielordner, Verarbeitung), vor dem Zugriff an `aria-expanded` prüfen und aufklappen. Das Modul
  der LED-Wand steht seit B35 in der Arbeitsfläche: `getByTestId('modul-wahl').getByRole('button',
  { name: 'uS2+', exact: true })` – seit B28 trägt jeder Knopf den Modulnamen als `aria-label`,
  Pixelabstand und Art stehen sichtbar darunter, der Rest im `title`. Unter 1100 px (Bildschirme der CI unter Windows und macOS)
  schwebt eine offene Schublade über der Arbeitsfläche und fängt Klicks dorthin ab – Playwright
  wartet dann 30 s mit „… from <aside data-testid="settings-drawer"> subtree intercepts pointer
  events“. Lokal mit breitem Bildschirm fällt das nicht auf (PR 320): Schublade vorher zu, danach
  wieder auf (Helfer `modul()` in `e2e/projektdatei.mjs`), oder das Fenster per
  `setViewportSize` breiter stellen. Prüfen lässt es sich lokal mit einer Wegwerf-Kopie des
  Skripts, die gleich nach `launchApp()` `setViewportSize({ width: 1024, height: 700 })` setzt.
- **Tastendruck im Ausgabefenster** (zweimal Esc schließt): `win.keyboard.press` erreicht
  `before-input-event` nicht zuverlässig. Erst warten, bis das Fenster geladen ist
  (`webContents.isLoading()` = false), dann per `app.evaluate` `w.focus()` und
  `w.webContents.sendInputEvent({ type: 'keyDown' | 'keyUp', keyCode: 'Escape' })` – zweimal
  innerhalb einer Sekunde. Dass ein einzelner Druck NICHT schließt: einmal drücken, 1,3 s warten,
  Fenster noch da; danach zählt der nächste Druck wieder als erster (Beispiel `e2e/layout.mjs`).
- **`getByLabel` trifft zwei Elemente:** Ein `Field` oder eine `Checkbox` mit `hint` hat auch den ⓘ-Knopf „Erklärung zu …“, und beim `Select` gehören die Optionen zum Namen. `getByRole('checkbox', { name })` nehmen, das `Select` über die Schublade (`getByTestId('settings-drawer').locator('select')`). `getByLabel` liest auch `aria-label`: Tragen die Zeilen einer Liste den Feldnamen vorn (Baubare Stichhöhen der LED-Wall: „Stichhöhe 0,509 m, Sehne …“), trifft `getByLabel(/^Stichhöhe/)` das Feld und alle 72 Zeilen – das Feld dann per `getByRole('textbox', { name: /^Stichhöhe/ })`.
- **`process.mainModule` in der Entwicklungs-App** gehört zu Electron, nicht zum Projekt: `require('threadedclass')` scheitert dort, im Paket geht es. Im Dev-Lauf den absoluten Pfad übergeben (`join(root, 'node_modules', …)`, Muster `e2e/atem.mjs`).
- **Text prüfen, der zweimal auf der Seite stehen kann:** „1,00 s“ stand neben der Dauer und neben der FTB-Dauer; `/1,00 s/` auf das ganze `fieldset` war deshalb sofort wahr, und der Test lief los, bevor der Mischer geantwortet hatte (Windows-CI rot, PR #208). Auf das Feld eingrenzen (`locator('xpath=ancestor::label[1]')`). Wer am Schein-Mischer `halteZurueck()` ruft, gibt in `finally` frei, sonst werden alle folgenden Schritte rot.
- **Abgebrochenes Ziehen nachstellen:** `page.mouse` löst auch das native Ziehen von Chromium aus. Vor dem Schritt per `page.evaluate` `pointercancel` und `dragstart` im Capture auf `document` zählen, eine Textauswahl mit `getSelection().selectAllChildren(document.body)` setzen (Strg+A gäbe es auf macOS nicht) und zuerst prüfen, dass sie wirklich steht. Am Ende den Wert nicht aus dem Griff lesen, sondern aus dem, was der Mischer meldet: `aria-valuenow`, Muster `e2e/atem.mjs`.
- **Tastatur nach einem Klick testen:** Der Fokus bleibt auf dem geklickten Element. Ein Test, der nur frisch tippt, sieht nicht, dass Ziffern nach dem Hebel ins Leere gehen oder die Leertaste die Sperre löst (`e2e/atem.mjs`). `:focus-visible` wird beim ersten Tastendruck auch auf mausfokussierten Knöpfen wahr.
- **Knopf sichtbar, `getByRole(…, { name })` findet ihn nicht:** Der barrierefreie Name weicht ab.
  `await locator.ariaSnapshot()` zeigt ihn. Fund: Ein `Segmented` in einem `Field` ohne `group` –
  das `<label>` benennt den ersten Knopf um. Fehlermeldungen kürzt `runSteps`; für die ganze
  Meldung `e.message` im `catch` ausgeben.
- **Druckvorschau** (`PrintDialog`): Knopf „Drucken / PDF“ in der Leiste, Dialog per
  `getByRole('dialog', { name: /drucken$/ })`. Erst warten, bis die Seiten stehen
  (`druck-stand` nennt das Format, `druck-seite` je Seite), dann „Als PDF speichern…“ mit
  ersetztem `dialog.showSaveDialog`. Das Mini-Manual fragt bei Prüffehlern nach: vorher
  `stubConfirm(app, true)`, sonst wartet der Klick ewig. **„Drucken…“ nie echt klicken:**
  `window.print()` hält das Fenster an, bis der Systemdialog zu ist, und auch Playwrights Klick
  kommt erst dann zurück (Windows 11: `PrintDialog.exe`, Fenster „… – Drucken“ einer fremden
  App-Hülle, nicht im Electron-Prozess). Stattdessen `window.print` per `page.evaluate` ersetzen,
  darin Wurzel und Stil festhalten und über `webContents.printToPDF({ preferCSSPageSize: true,
  margins: { marginType: 'none' } })` nachstellen – das zeigt Seitenzahl und Format des Drucks
  (Muster `e2e/mini-manual.mjs`).
- **Ausgabe „Als Fenster“ und der Schließen-Knopf:** `bar().getByLabel('Ausgabe-Monitor')
  .selectOption('fenster')`, Knopf „Im Fenster starten“, danach „Fenster schließen“; Vollbild
  per `isFullScreen()` im main prüfen. Den Knopf im Ausgabefenster greift man über dessen
  Playwright-Seite (`app.windows().find((p) => p.url().endsWith('#/output'))`) und
  `getByTestId('ausgabe-schliessen')`: ohne Mausbewegung `opacity` 0 und Mauszeiger `none`, nach
  `out.mouse.move(…)` sichtbar. Danach die Auswahl zurück auf einen Monitor stellen – die
  folgenden Schritte erwarten ihn.
- **Fenster eines kleinen Werkzeugs** (`#/tool/<id>?fenster=1`): `app.waitForEvent('window')`
  VOR dem Klick anlegen. Zum Suchen in `BrowserWindow.getAllWindows()` immer
  `!x.isDestroyed() && !x.webContents.isDestroyed()` prüfen – ein Fenster, das gerade schließt,
  ist noch in der Liste, `getURL()` wirft dann „Object has been destroyed“. Schließen über
  `app.evaluate(… w.close())` statt `page.close()`, sonst läuft der 'close'-Handler (Lage
  merken) nicht wie beim Bediener. Helfer in `e2e/layout.mjs`: `toolWin(id, methode, …args)` ruft
  eine BrowserWindow-Methode auf (ohne Methode: Größe und Lage), `closeToolWindow`, `openSmall`,
  `assertFits`.
- **Screenshots nach `setContentSize`:** Playwrights `page.screenshot()` kennt die neue Größe
  nicht (liefert die alte) – über Electron aufnehmen: `(await w.webContents.capturePage())
  .toPNG()` per `app.evaluate`, als Base64 zurückgeben. Größe und Inhalt der Seite selbst
  (`innerHeight`, `scrollHeight`) stimmen.
- **Kleines Fenster quer** (`e2e/rta.mjs`, K10): `setContentSize(844, 390)` und warten, bis
  `innerWidth × innerHeight` stimmt. Hochkant setzt der main ein kleines Fenster nach jeder
  Änderung des Inhalts wieder auf dessen Höhe; quer bleibt es nur, weil der RTA
  `data-fuellt-quer` trägt (ToolHost). Größe in `finally` zurücksetzen und auf `innerHeight > 500`
  warten – die folgenden Schritte erwarten hochkant (Karten im Fluss, nicht in der Schublade).
  Der Schritt liegt im Lauf mit Sinus: unter macOS (Fake-Mikrofon still) wird er mit übersprungen.
- **Versteckte Fenster** (`show: false`, bis main sie zeigt): `requestAnimationFrame` und
  `ResizeObserver` laufen dort gedrosselt – wer im Renderer misst, misst das erste Mal synchron.
  Ob ein Fenster ungemessen erschien, steht im Debug-Log (`ctx.userData`/avtoolbox-debug.log,
  Prüfung `assertNoJump` in `e2e/layout.mjs`).
- **Die CI-Bildschirme sind klein** (Windows/macOS etwa 1024 × 768, Arbeitsfläche ~730 px):
  Fenster werden dort auf Bildschirmhöhe gekürzt oder nach oben gerückt; ein Klick weiter unten
  scrollt die Seite – vor Mausbewegungen auf ein Element `scrollIntoViewIfNeeded()`. Lage-, Größen- und
  „wird niedriger“-Prüfungen mit einem niedrigen Werkzeug (Kreisrechner) machen; lokal auf
  großem Bildschirm fällt das nicht auf. **Das Hauptfenster ist dort schmaler als 1100 px, die
  Schublade schwebt also:** Wer sie offen braucht und zugleich in die Arbeitsfläche klickt, stellt
  vorher ein breites Fenster ein (`page.setViewportSize`, z. B. 1366 × 768 – `BREIT` in
  `e2e/layout.mjs`, am Anfang von `e2e/player.mjs`, `e2e/atem.mjs` und `e2e/mini-manual.mjs`);
  sonst schließt der Klick sie oder sie deckt das Ziel ab („… subtree intercepts pointer
  events“). Lokal nachstellen: `E2E_FENSTER=1024x730 npm run e2e:run -- <skript>` (der Harness
  verkleinert das Hauptfenster nach dem Start; Skripte mit eigenem `setViewportSize` gelten
  danach mit ihrer Größe). Ein neues Skript, das mit offener Schublade in der Arbeitsfläche
  klickt, einmal so laufen lassen – lokal auf großem Bildschirm fällt es sonst nicht auf.
  **Das gilt auch für ein großes Werkzeug im eigenen Fenster** (`api.openToolWindow`), und das
  verkleinert `E2E_FENSTER` nicht: Der Klick auf ein Jingle-Pad war in PR 357 unter Windows und macOS
  rot, lokal und unter Linux grün. Im Schritt selbst per `app.evaluate` `setContentSize(1024, 700)`
  setzen und die Schublade über „Einstellungen“ schließen (`e2e/jetzt-live.mjs`), dann läuft er
  überall gleich.
- **Kleine Werkzeuge sind keine Route im Hauptfenster mehr:** `openRoute(page, '/tool/timecode')`
  öffnet ein eigenes Fenster und springt zurück zu `/`. Für „irgendein Werkzeug öffnen“ ein großes
  nehmen (Rauchtest: `/tool/media-info`).
- `ELECTRON_RUN_AS_NODE` aus der Umgebung entfernt der Harness (sonst startet Electron als Node).
  Die App setzt die Variable selbst, aber nur für yt-dlp (`spawnYtDlp` in
  `services/ytdlp/ytDlp.ts`): yt-dlp startet die App als JavaScript-Laufzeit für YouTube.
- **`e2e/youtube.mjs` lädt nur über den allgemeinen Extraktor** (lokaler Server): YouTube selbst,
  Browser-Cookies und die JavaScript-Laufzeit prüft es nicht. Für einen echten Abruf ein
  Einmal-Skript im Scratchpad: eigenes `userData` mit kopiertem `yt-dlp.exe` und
  `{ ytdlpAutoUpdate: false, youtube: { cookies: 'firefox', cookiesFile: '' } }` in der
  `settings.json`, `launchApp({ userData, executablePath })`, dann
  `page.evaluate((u) => window.api.youtube.probe(u), adresse)` – liefert Titel und Länge oder die
  erklärte Fehlermeldung. Gegenprobe ohne Laufzeit: `yt-dlp -v --simulate`, Zeile `JS runtimes:`.
- **Packen, während die App des Nutzers läuft:** Startet sie aus `dist/win-unpacked`, sperrt sie
  den Ordner (EBUSY beim Packen). Nie beenden – in einen anderen Ordner packen:
  `npx --yes electron-builder@26 --dir -c.directories.output=<ordner im Scratchpad>`.
- **Frischer Benutzerordner ohne Downloads:** `launchApp()` legt eine `settings.json` mit
  `ytdlpAutoUpdate: false` an. Die yt-dlp-Prüfung beim Start lud sonst yt-dlp aus dem Netz und
  startete es; schloss ein kurzes Skript die App mittendrin, blieb `yt-dlp.exe` unter Windows
  gesperrt und das Aufräumen (`rmSync` → EPERM) brach den ganzen Lauf ab – Windows-CI rot,
  obwohl alle Schritte grün waren. Aufräumen versucht es jetzt mehrmals und lässt den Ordner
  notfalls liegen. Wer den Download testen will, startet mit eigenem `userData` (wie
  `e2e/youtube.mjs`, `e2e/ffmpeg-update.mjs`). Die Suche nach einer neuen Version der App fragt
  im E2E nie bei GitHub nach: Ungepackt läuft sie nur mit `MOTTULBOX_UPDATE_URL`
  (`e2e/app-update.mjs`).
- **Namen matchen als Teilstring:** `getByRole('cell', { name: 'Breite' })` trifft auch
  „Auflösung (Breite)“, `/^Kapitel/` auch „Kapitel nach oben“ – `exact: true` oder ein genaues
  Muster (`/^Kapitel \d+ von/`). Meldungen stehen oft doppelt (Hinweis im Inhalt und Prüfung in
  der Schublade) – auf das gemeinte Element eingrenzen.
- **Shadow DOM** (Vorschau des Mini-Manuals): Playwright-Locator gehen hinein, Text am
  einfachsten über `el.shadowRoot.textContent` per `evaluate` (Beispiel `e2e/mini-manual.mjs`).
- **Gepufferte Felder** (`LiveInput`, `TextArea`) übernehmen nach 250 ms Pause oder beim
  Verlassen – nach `fill()` einmal `Tab`, dann prüfen.
- **Segmented** (Umschalter wie „Ausgabe für“, „Blickrichtung der Pläne“) ist eine `group` mit
  Knöpfen (`aria-pressed`), keine Radios: `getByRole('group', { name: 'Ausgabe für' })
  .getByRole('button', { name: 'Technik' })`. Die Modulwahl der LED-Wall dagegen sind Radios.
- **HTML-Seite ansehen** (Kapitel des Mini-Manuals ohne den ganzen Klickweg): das HTML einmal mit
  einem temporären vitest-Test aus `handbuchHtml()` in den Scratch-Ordner schreiben (Test danach
  löschen), dann in der gebauten App ein verstecktes `BrowserWindow` `loadFile` + `capturePage`
  (per `launchApp` und `app.evaluate`). Das Browser-Fenster der Desktop-App zeigt lokale Dateien
  nur als Standbild ohne Werkzeuge.
- **PDF ansehen statt nur zählen:** Im main ein `BrowserWindow` mit `webPreferences: { plugins:
  true }` die PDF-Datei laden lassen, nach 2–3 s `capturePage()` – zeigt Chromiums Betrachter mit
  der ersten Seite (so fiel die Reihenfolge der Fehlerfälle im Handbuch auf). Die Zieldatei
  vorher löschen: `waitFor(() => existsSync(f))` ist sonst sofort wahr, und man sieht das PDF
  vom letzten Lauf (so fehlte scheinbar die neue Tabelle, 17.10.2026).

## Grenzen

- **macOS-Job ohne Rechner:** Steht an einem abgebrochenen Job mit 0 Schritten „The job was not
  acquired by Runner“, hatte GitHub keinen Mac frei (seit dem 10. Dezember 2026 häufig) – kein
  Testfehler. Der Ablauf „Nicht zugeteilte Jobs neu starten“ (`ci-neustart.yml`) startet solche
  Jobs bis zu zweimal selbst neu, auch die von „Installer bauen“; erst danach bleibt der Lauf rot. Nachsehen:
  `gh api repos/Mottul/project_mega/check-runs/<job-id>/annotations`.
- **Alle Skripte laufen in einem Prozess nacheinander** (`run.mjs` importiert sie): Hängt eines,
  steht der ganze Lauf bis zum Abbruch der CI (45 min). Deshalb beendet `ctx.close()` die App mit
  Zeitlimit (20 s) und danach hart – in der macOS-CI hing `app.close()` nach `player.mjs` mit
  allen Schritten grün (PR #169). Steht im Log „App nach 20 s nicht beendet“, hängt das Beenden,
  nicht ein Test. Wer so eine Frist selbst baut, räumt ihren `setTimeout` danach ab: Der Verlierer
  eines `Promise.race` läuft weiter und hielt jeden Lauf noch 20 s offen (bis B70). Neue
  Wartestellen im Skript immer mit Zeitlimit (`waitFor`, `timeout`).
- **Rückfrage „Wirklich beenden?“:** `ctx.close()` beantwortet sie mit „Beenden“ (Knopf 0). Wer
  selbst `app.quit()` auslöst oder das letzte Fenster schließt, während etwas läuft, stubbt
  `dialog.showMessageBox` vorher (Muster `e2e/shutdown.mjs`: Antworten mitschreiben, erst
  „Abbrechen“, dann „Beenden“) – sonst wartet die App auf den Dialog. Betroffen sind alle
  Skripte mit `app.quit()` (`grep -n "quit()" e2e/*.mjs`: shutdown, steuerseiten, tone-generator,
  youtube) – `youtube.mjs` war nach Einführung der Rückfrage rot, weil es niemand gesucht hatte.
  **Prüft ein Schritt, dass etwas Neues die Rückfrage auslöst, geht die App am alten Stand einfach
  zu** (`beendenNennt` liefert dann `null`). Dafür eine eigene App (`launchApp()`), sonst sind alle
  Schritte danach mit rot – oder den Schritt für die Gegenprobe allein laufen lassen (F26). Die Mitschrift
  mit `.catch(() => [])` abfragen und in die Meldung schreiben, ob der Prozess zu ist – sonst steht
  dort nur, dass Playwright sein Fenster verloren hat. Und in dieser App darf sonst nichts laufen,
  auch kein Import: Er löste die Rückfrage selbst aus (`e2e/steuerseiten.mjs`, B47).
- **`app.process()` nur beim Start holen:** Hat sich die App schon selbst beendet (Hauptfenster
  zu in `layout.mjs`, `shutdown.mjs`), wirft Playwright beim Abfragen („reading '_object'“) – so
  war #170 unter Windows und macOS rot. Änderungen am Harness gegen **alle** Skripte prüfen, nicht
  nur gegen das, um das es ging; besonders die, in denen die App sich selbst beendet.
- `timer.mjs` öffnet kurz das Timer-Ausgabefenster auf dem ersten Bildschirm und minimiert
  einmal das Hauptfenster.
- **Die CSP des Builds meldet sich als Konsolenfehler:** Seit R1 hat `script-src` kein
  `'unsafe-inline'` mehr; eine `javascript:`-Adresse (`security.mjs`, `window.open`) führt
  Chromium nicht aus und schreibt „Running the JavaScript URL violates … Content Security
  Policy“ in die Konsole – „keine Konsolenfehler“ war damit in PR 305 rot. Der Schritt erwartet
  genau diese Meldung (sie zeigt, dass die CSP greift) und nimmt nur sie aus `ctx.errors`.
  Muster für jede erwartete Meldung: Länge von `ctx.errors` vorher merken, danach mit `waitFor`
  auf die Meldung warten und nur sie per `splice` entfernen – nie die Liste leeren.
- **Das Hauptfenster erscheint erst bei `ready-to-show`**, manchmal nach dem ersten Inhalt;
  `launchApp` wartet deshalb, bis es sichtbar ist (sonst galt es beim Schließen einer Ausgabe
  noch nicht als gezeigt, und die App beendete sich – timer.mjs war jeden zweiten Lauf rot).
  In der Linux-CI blieb es zweimal über 15 s unsichtbar (22.10.2026, im Neulauf grün): Der Harness
  wartet jetzt 30 s und nennt im Fehler Fenster (sichtbar, lädt, URL) und Konsolenfehler;
  `createWindow` zeigt das Fenster nach 5 s auch ohne `ready-to-show`.
- **Gepackte App unter macOS:** Der erste Start einer frisch gepackten Binary (ffmpeg) dauert
  länger als das Zeitlimit der App (10 s) – Versionen deshalb mit `waitFor` erneut abfragen
  (`e2e/paket.mjs`); `binaryVersion` merkt sich ein `null` nicht. Liegen mehrere Mac-Pakete in
  `dist/` (der Ablauf „Installer bauen“ baut arm64 und x64), nimmt das Skript das, was auf dem
  Rechner nativ läuft (`mac-arm64` auf Apple Silicon) – ffmpeg ist dort trotzdem ein Intel-Build
  (evermeet), der über Rosetta läuft; daher der langsame erste Aufruf.
- **Verdeckte und minimierte Fenster bekommen kein `requestAnimationFrame`:** Was im Bildtakt
  misst oder zählt, steht dann still. Messen per Timer; Prüfung: Fenster minimieren und schauen,
  dass Werte nachkommen (`e2e/rta.mjs`).
- **Ob der Player wirklich spielt, sagt nur `api.player.onTick`** – `getState()` rechnet die Stelle zwischen
  zwei Meldungen bis zu 10 s weiter, auch wenn niemand mehr spielt (B67). Ein „läuft weiter“ daran geprüft wäre
  grün, obwohl alles steht (`gemeldet()` in `playlist-lauf.mjs`, `spieler()` in `jetzt-live.mjs`).
- **`currentTime > 0` heißt nicht, dass ein `<video>` läuft:** Setzt die App die Stelle vor dem Laden, nennt es
  sie sofort, `paused` ist nach `play()` auch schon falsch, und `duration` ist noch `NaN`. Mit der gebauten App
  ging das gut, mit `E2E_DEV=1` maß der Schritt zu früh. Dazu `readyState > 2` verlangen (`video()` in
  `playlist-lauf.mjs`).
- **Playwright hält jede Seite sichtbar.** `document.visibilityState` bleibt `visible`, auch wenn das
  Fenster minimiert ist, und Chromium drosselt nichts: Videos und Takte laufen im Test weiter, die in
  der echten App stehen (B60, die Playlist stand mit der minimierten Vorschau). Was ein minimiertes
  Fenster wirklich tut, zeigt nur die App ohne Playwright: `electron.exe -r <mess.cjs> .` mit eigenem
  `--user-data-dir`, im main `win.minimize()` und den Zustand mitschreiben. Im Skript das Fenster von
  Hand anhalten (Videos der Vorschau im Takt auf `pause()`, Muster `playlist-lauf.mjs`). So gemessen
  bei B63 (28.12.2026), auch still: im Mess-Skript jedes Fenster mit `setOpacity(0)`, ohne Fokus und
  Taskleiste, Schalter `mute-audio` – aber nicht `unsichtbar-main.cjs`, das schaltet das Drosseln ab. Ob ein
  Fenster ruhen darf, sagt auch unter Playwright `webContents.getBackgroundThrottling()`. Mit Deckkraft 0 gilt
  ein Fenster der gebauten App schon als verdeckt (`document.hidden`), sofern es ruhen darf – so misst man
  „verdeckt“, ohne etwas zu zeigen (B66, 31.12.2026). Mit `npm run dev` blieb die Seite dabei „visible“.
- **Fake-Mikrofon auf macOS (CI) liefert Stille** – auch eine vom Werkzeug unabhängige Kette
  misst −∞ dBFS bei laufendem Kontext und sichtbarem Fenster. `e2e/rta.mjs` misst das vorab
  (`probeSignal`) und überspringt die Signal-Schritte dort mit dieser Begründung; Stille auf
  Windows/Linux bleibt ein Fehler. Erst so eine Vorab-Messung trennt Testumgebung von App-Fehler –
  die erste Vermutung (angehaltener Bildtakt) war falsch.
- **Windows meldet minimierte Fenster als unsichtbar** (`isVisible()` = false) – nie daraus
  schließen, dass kein Fenster mehr offen ist. **macOS zeichnet minimierte Fenster nicht neu**:
  Bei minimiertem Fenster den Zustand im main prüfen (`app.evaluate`), nicht in dessen Seite.
- **Unter Linux gibt es in der CI keinen Fenstermanager:** `minimize()` wirkt dort nicht verlässlich,
  ein Warten auf `isMinimized` läuft ins Leere. Kommt es auf „nicht zu sehen“ an, dort `hide()` und
  `isVisible()` nehmen (Jingle-Fenster in `jetzt-live.mjs`), sonst den Schritt überspringen
  (`layout.mjs`). Lokal prüfen: Kopie des Skripts mit fest eingestelltem Linux-Weg laufen lassen.
- Unter Linux ohne Display `xvfb-run -a …`; der Harness setzt dort `--no-sandbox`. Die CI läuft
  alle E2E-Skripte auf Linux, Windows und macOS (Job „App“ in `.github/workflows/ci.yml`) – ein
  neues Skript in `e2e/run.mjs` läuft dort automatisch mit.
- Fehlschlag zuerst als Testproblem prüfen (Zeitfenster zu eng, Route nicht neu geladen),
  bevor die App geändert wird – wie beim „toten Strom“, wo erst ein zweiter Anlauf die Verbindung
  wiederherstellt.
