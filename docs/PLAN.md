# Gesamtplan

Alles, was an der Mottulbox ansteht – Bedienung, Funktionen, Technik – in einem Dokument, mit
einer Reihenfolge und einheitlichen Paketen. Er ersetzt seit dem 14. November 2026 die Roadmap und
die Pläne zur Durchsicht, zur Arbeitsfläche des Video-Players und zu den kleinen Werkzeugen. Was
die Werkzeuge heute können, beschreibt [WERKZEUGE.md](WERKZEUGE.md); die Geschichte steht im
Git-Log.

**Stand:** 14. November 2026

Die Punkte sind Vorschläge. Was umgesetzt wird und in welcher Reihenfolge, entscheidet Matthias.
Was noch zu entscheiden ist, steht gesammelt unter [Entscheidungen](#entscheidungen); was sich nur
am Gerät prüfen lässt, unter [Abnahmen am Gerät](#abnahmen-am-gerät).

Vier große Vorhaben haben zusätzlich einen **Entwurf** mit Messwerten, Festlegungen und
Stolpersteinen: [PLAN-ATEM.md](PLAN-ATEM.md), [PLAN-MINI-MANUAL.md](PLAN-MINI-MANUAL.md),
[PLAN-VIDEO-GENERATOR.md](PLAN-VIDEO-GENERATOR.md) und [PLAN-BILDZEIT.md](PLAN-BILDZEIT.md)
(Stream, ST6). Dort steht, **wie** gebaut wird. **Was** offen
ist und **wann** es drankommt, steht nur hier.

- [Leitbild: zwei Muster](#leitbild-zwei-muster) – [Arbeitsfläche](#muster-1-arbeitsfläche),
  [Kleines Werkzeug](#muster-2-kleines-werkzeug)
- [So wird ein Paket umgesetzt](#so-wird-ein-paket-umgesetzt)
- [Übersicht und Reihenfolge](#übersicht-und-reihenfolge)
- **Bedienung:** [W – Arbeitsfläche für weitere Werkzeuge](#w--arbeitsfläche-für-weitere-werkzeuge),
  [K – Kleine Werkzeuge](#k--kleine-werkzeuge),
  [B – kleine Pakete](#b--bedienung-und-design-kleine-pakete), [D – Rückgängig](#d--rückgängig)
- **Funktionen:** [F – Mehr Nutzen](#f--mehr-nutzen), [Verzahnung](#verzahnung),
  [AT – ATEM-Steuerung](#at--atem-steuerung), [MM – Mini-Manual](#mm--mini-manual),
  [VG – Video-Generator](#vg--video-generator), [G – Neue Werkzeuge](#g--neue-werkzeuge)
- **Technik:** [S – Sicherheit und Auslieferung](#s--sicherheit-und-auslieferung),
  [E – Aufräumen und Qualität](#e--aufräumen-und-qualität), [U – Upgrades](#u--upgrades),
  [H – Skills](#h--skills-und-einstellungen-für-die-arbeit-mit-claude)
- [Abnahmen am Gerät](#abnahmen-am-gerät) · [Entscheidungen](#entscheidungen) ·
  [Nicht tun, nicht geplant](#nicht-tun-nicht-geplant) ·
  [Erledigt](#erledigt--nicht-neu-planen)

## Leitbild: zwei Muster

Zwei Umbauten vom November 2026 haben die Bedienung deutlich verbessert (Rückmeldung von Matthias,
14. November 2026): der **Video-Player ohne Scrollen** und der **neue Aufbau von Testtongenerator
und RTA**. Beide sollen auf andere Werkzeuge übertragen werden. Dieser Abschnitt hält fest, was
die Vorbilder ausmacht, und misst jedes andere Werkzeug daran. Daraus entstehen die Teile
[W](#w--arbeitsfläche-für-weitere-werkzeuge) und [K](#k--kleine-werkzeuge).

### Was beide gemeinsam haben

Sieben Regeln für jede Oberfläche der App – neue Werkzeuge werden gleich so gebaut:

1. **Im Betrieb zuerst.** Was man in der Show greift – Start und Stopp, Transport, die Antwort
   eines Rechners –, steht oben, groß und immer an derselben Stelle. Es verrutscht nicht, wenn
   darunter etwas wechselt.
2. **Einmal Eingestelltes aus dem Weg.** Im großen Werkzeug in die Schublade, im kleinen in eine
   zugeklappte Karte, die ihre Werte als Kurzfassung zeigt.
3. **Ohne Scrollen im kleinsten üblichen Format.** Großes Werkzeug: Fenster 1024 × 600. Kleines
   Werkzeug: Handy im Browser, 393 × 710. Listen scrollen in sich, die Seite nicht.
4. **Der Zustand sagt sich selbst.** Restzeit, „Danach“, „Stumm“, die Kurzfassung einer
   zugeklappten Karte – nichts Wichtiges steckt nur in einem kleinen Symbol.
5. **Wählen mit einem Tipp.** Wenige Möglichkeiten als Knopfgruppe statt als Liste, übliche Werte
   als Schnellwahl, Erklärungen hinter dem ⓘ.
6. **Kein Klick nimmt versehentlich etwas weg.** Löschen und Leeren fragen nach – oder lassen
   sich zurücknehmen (Teil [D](#d--rückgängig)).
7. **Gemessen, nicht geschätzt.** Jede Umstellung beginnt mit einer Messung am heutigen Stand und
   endet mit einer E2E-Prüfung derselben Maße.

### Muster 1: Arbeitsfläche

**Vorbild:** Video-Player (Schritte P1 bis P3, November 2026). **Für:** große Werkzeuge mit
mehreren Bereichen, die gleichzeitig zu sehen sein müssen. Vor dem Umbau war die Seite des Players
bei 1366 × 768 doppelt so hoch wie das Fenster (1323 statt 666 px): Wer zur Playlist scrollte, sah
den Transport nicht mehr.

![Breites Fenster: Bibliothek, Playlist und Bühne nebeneinander](bilder/player-layout-breit.svg)

![Mittleres Fenster: Playlist über Bibliothek, rechts die Bühne](bilder/player-layout-mittel.svg)

- **Felder statt Seite:** Die Arbeitsfläche besteht aus Feldern (`Pane`) in einem Raster
  (`WorkArea`). Jedes Feld hat einen Kopf – Titel, Anzahl, höchstens zwei Aktionen und ein Menü
  „⋯“ – und scrollt in sich.
- **Drei Stufen aus dem gemessenen Platz,** nicht aus der Fensterbreite: `breit` (ab 1180 px),
  `mittel` (ab 760 px), `schmal` (darunter oder niedriger als 420 px: eine Spalte, die
  Arbeitsfläche scrollt). So stimmt es auch mit angehefteter Schublade und im eigenen Fenster:
  1024 × 600 ergibt `mittel` (Arbeitsfläche 1024 × 498) – auch mit offener Schublade, denn in
  Fenstern unter 1100 px Breite schwebt sie über der Arbeitsfläche (`ToolShell.tsx`);
  1366 × 768 ergibt `breit` (1366 × 666), angeheftet `mittel` (1006 × 666); 1920 × 1080 ist
  immer `breit`.
- **Die Felder stehen in jeder Stufe in derselben Reihenfolge,** nur ihr Platz im Raster wechselt.
  Sonst baut React beim Öffnen der Schublade alles neu auf – im Player lüde das laufende Video
  neu.
- **Ein Feld für das, was läuft** („Bühne“): Vorschau im Seitenverhältnis der Ausgabe, darunter
  groß, was läuft, wie lange noch und was danach kommt. Sie bekommt den Platz, der übrig ist.
- **Abstände 12 px,** keine Höhen in Pixeln: Raster und `flex` mit `min-h-0` lösen es, gemessen
  wird nur für die Stufe.
- **Bausteine:** `components/WorkArea.tsx` (`WorkArea`, `Pane`, `useStufe`),
  `components/workAreaRaster.ts` (Stufen und Raster, rein und getestet) und
  `components/ui/menu.tsx` (das Menü „⋯“; seine Liste hängt am `<body>`, weil ein Feld abschneidet,
  was über seinen Rand ragt), `lib/useDateiAblage.ts` (Dateien ins ganze Feld ziehen, `Pane` mit
  `ablage`). Vorbild für das Raster eines Werkzeugs: `video-player/layout.ts`, mit einem Feld,
  das nur manchmal da ist (Aufträge): `video-generator/layout.ts`; für ein Feld mit
  Liste: `video-player/Playlist.tsx`; mit Kacheln, Suche und einer Auftragsliste als Fuß:
  `video-player/Library.tsx`; für die Abnahme: `e2e/player-layout.mjs` und
  `e2e/video-generator-layout.mjs`. Anleitung im Skill `neues-werkzeug`, Lehren im Skill
  `review-checkliste` („Raster und SVG“).
- **Nicht für Dokumente:** Werkzeuge, die man von oben nach unten liest – Video-Konverter,
  Medien-Info, Packliste, YouTube-Downloader, Handbücher, Netzwerk-Scanner –, scrollen weiter
  als Seite.

**Gemessen am 14. November 2026** in der gebauten App mit frischem Profil: um wie viele Pixel
die Seite höher ist als die sichtbare Arbeitsfläche. „zu“ und „an“ heißt: Schublade zugeklappt
bzw. offen und angeheftet. „passt“: Die Seite scrollt nicht. Die Spalte 1024 × 600 ist nach B8
neu gemessen (17. und 21. November 2026): Dort schwebt die Schublade, auch wenn sie angeheftet
ist.

| Werkzeug | 1024 × 600 (zu · an) | 1366 × 768 (zu · an) | 1920 × 1080 (zu · an) | Folge |
| -------- | -------------------- | -------------------- | --------------------- | ----- |
| Video-Player | passt · passt (Stufe `mittel`, vorher `schmal`) | passt · passt | passt · passt | Vorbild |
| Video-Generator (12 Bilder) | passt · passt (vorher +732 · +732) | passt · passt (vorher +490 · +639) | passt · passt (vorher +169 · +318) | erledigt (W1, 25. November 2026) |
| Stage-Timer (8 Abschnitte à 5 min) | +114 · +114 (am 14.11. +142 · +771) | passt · passt | passt · passt | **W2** |
| Testbildgenerator | +124 · +124 (vorher +143) | +57 · +57 | passt · passt | **W3** |
| NovaStar-Steuerung | +96 · +96 (vorher +112) | passt · passt | passt · passt | **W4** |
| Mini-Manual (leere Anleitung) | +404 · +404 (vorher +817) | +196 · +196 | passt · passt | **W5** |
| LED-Wall-Konfigurator | +46 · +46 (vorher +1009) | passt · passt | passt · passt | später W6 |
| ATEM-Steuerung (Probebetrieb, Mini Extreme) | passt · passt | passt · passt | passt · passt | nichts: links scrollt die Seite in sich, die Spalte „Übergang“ steht |
| Jingle-Player (acht leere Pads), OSC-Steuerung (Vorgabe) | passt · passt | passt · passt | passt · passt | nichts |
| Video-Konverter, Medien-Info, Packliste, YouTube-Downloader, Handbücher, Netzwerk-Scanner | leer: passt | leer: passt | leer: passt | Dokumente – bleiben |

- **Die Schublade war der größte einzelne Hebel:** Angeheftet ließ sie der Arbeitsfläche in
  einem 1024 px breiten Fenster nur 664 px – daher die großen Zahlen, die in der Spalte „an“ in
  Klammern stehen. Seit B8 schwebt sie in Fenstern unter 1100 px Breite über der Arbeitsfläche,
  auch wenn sie angeheftet ist; „angeheftet“ bleibt gemerkt und gilt wieder, sobald das Fenster
  breiter ist. Bei 1024 × 600 gleicht die Spalte „an“ deshalb der Spalte „zu“.
- **So wurde gemessen:** Playwright über `e2e/harness.mjs`, je Werkzeug und Fenstergröße
  `scrollHeight` gegen `clientHeight` des Bereichs `data-testid="tool-main"`. Inhalte: im
  Stage-Timer acht Abschnitte (Befehl `setSegments`; seit dem 17. November je 5 min mit kurzem
  Sprecher und Titel – am 14. November, mit anderen Abschnitten, 28 px mehr, obwohl der
  Stage-Timer dazwischen unverändert war), im Video-Generator zwölf Bilder über „Bilder &
  Videos“, die ATEM-Steuerung im Probebetrieb. Jedes W-Paket stellt seine Messung als
  E2E-Schritt nach, bevor es etwas ändert.

### Muster 2: Kleines Werkzeug

**Vorbild:** Testtongenerator und RTA (November 2026). **Für:** die elf kleinen Werkzeuge im
eigenen Fenster und in der Handy-PWA – und jedes neue. Vor dem Umbau zeigte der RTA am Handy beim
ersten Öffnen über 1.800 px; im Testtongenerator blieben neben der Beschriftung kaum 150 px für
die Bedienelemente.

- **Eine Karte, ein Strich:** oben, was man im Betrieb greift (Start, Pegel, Kanäle); unter dem
  Strich, was je nach Wahl wechselt (die Felder des Signals). Oben verrutscht beim Umschalten
  nichts.
- **Start und Hauptwert in einer Zeile:** großer Knopf (`RunButton` mit `big`; läuft es, eine
  rote Fläche „Stopp“), daneben das, worum es geht – der Pegel, das gespielte Signal.
- **Bedienfelder in ganzer Breite:** Knopfgruppen, Schieber und Schnellwahl mit der Beschriftung
  darüber und dem Wert rechts (`FieldBlock`). Knopfgruppen brechen in gleichmäßig gefüllten
  Reihen um (`Segmented` mit `wrap`), Schnellwahlen sehen aus wie Knopfgruppen (`QuickPick` mit
  `fill`). Zahlenfelder bleiben Zeilen mit der Beschriftung links (`FieldRow`) – die brauchen die
  Breite nicht.
- **Selten Gebrauchtes zugeklappt:** `FoldCard` zeigt zugeklappt eine Zeile mit dem Stand
  („Mittelung schnell“, die stärkste Feedback-Spitze in Rot). Welche Karten offen sind, bleibt
  gemerkt. Ein Rechner mit zwei Fragen (Pilot Stromlast, K5) klappt beide Karten so und zeigt
  zugeklappt die Antwort („7 Geräte je Kreis“); die zweite ist ab Werk nur offen, wenn sie neben
  der ersten steht (`defaultOpen="nebeneinander"`) – am Handy zu, im breiten Fenster offen. So
  sind seit K6 alle Rechner mit zwei Fragen gebaut; ist die erste Karte nur Einstellung
  (Kameraobjektiv), ist sie die zugeklappte.
- **Passt aufs Handy:** Bei 393 × 710 steht das Wichtige ohne Scrollen da – der
  Testtongenerator ganz, beim RTA Messen, Pegel, Spektrum und dessen Bedienung.
- **Meldungen in der Seite** (`Alert`), der Stand bleibt gemerkt, Erklärungen hinter dem ⓘ.
- **Bausteine:** `tools/_calc/ui.tsx` und `components/ui/segmented.tsx`; Regeln fürs Handy im
  Skill `rechner-pwa`. Vorbild für einen Rechner: `tools/power-load/PowerLoad.tsx` (Antwort
  zuerst, Knopfgruppen, zwei zuklappbare Karten), für die Abnahme der Schritt „Stromlast (Pilot
  Muster 2)“ in `e2e/layout.mjs`.

**Gemessen am 14. November 2026** in der PWA bei 393 × 710 (sichtbar unter der Kopfzeile: 657 px,
ohne Tastatur):

| Werkzeug | Höhe der Seite | Karten (Höhe in px) | Listen (Einträge) | Folge |
| -------- | -------------- | ------------------- | ----------------- | ----- |
| Testtongenerator | passt | eine (603) | – | Vorbild |
| RTA | 824 px (+167; Messen, Pegel und Spektrum stehen oben ohne Scrollen) | Kopf mit Messen, Pegel und Spektrum; vier zugeklappte Karten (je 64; offen Anzeige 594, Eingang 463, Feedback 274 – vor K6 390, 395, 240) | eine: Eingang (vor K6 zehn, in den Karten) | Vorbild; K6 erledigt (26. November 2026) |
| Rigging-Last | passt: 631 px (vor K6 1281, +624) | Traverse 469 offen, Bridle 50 zugeklappt (offen 1315; vor K6 447 und 723) | – | K6 erledigt (25. November 2026) |
| Kameraobjektiv | passt: 610 px (vor K6 1071, +414) | Kamera 50 zugeklappt, Motiv 512 offen (offen 1064; vor K6 423 und 601) | Sensor (8) (vor K6 auch Telekonverter (4)) | K6 erledigt (25. November 2026) |
| Stromlast & Absicherung | passt: 508 px (vor K5 929, +272) | Last 362 offen, Geräte je Stromkreis 50 zugeklappt (offen 524; vor K5 315 und 519) | – (vor K5 Anschluss (2), Absicherung (4), Auslastung (2)) | Pilot (K5, 24. November 2026), Vorbild für K6 |
| Timecode-Rechner | passt: 569 px (vor K6 749, +92) | Umrechnen 461 offen, Dauer 61 zugeklappt (offen 927; vor K6 321 und 381) | – (vor K6 Bildrate (10)) | K6 erledigt (25. November 2026) |
| Beamer-Lumen | passt: 558 px (vor K6 741, +84) | Projektion 460 offen, Vorhandener Beamer 50 zugeklappt (offen 758; vor K6 423 und 271) | – (vor K6 Umgebungslicht (4)) | K6 erledigt (25. November 2026) |
| Audio-Delay & SPL | passt: 476 px (vor K6 695, +38) | Delay 378 offen, Pegel über Distanz 50 zugeklappt (offen 718; vor K6 367 und 281) | – | K6 erledigt (25. November 2026) |
| Projektionsverhältnis | passt: 522 px (vor K6 556; mit beiden Karten offen 654) | Leinwand 424 offen, Objektiv 50 zugeklappt (vor K6 337 und 171) | – (vor K6 Seitenverhältnis (6)) | K6 erledigt (26. November 2026) |
| DMX-Dip-Schalter | passt | eine (287; vor K3 mit der Zeile „Adresse“ 389) | – | nichts |
| Kreisrechner | passt | eine (267) | – | nichts |

**Wo die Antwort steht:** In jeder Karte mit eigener Antwort steht das hervorgehobene Ergebnis
über den Feldern – in der Stromlast seit K5 (vorher endete „Max. Geräte“ bei 757 px von 710), in
den übrigen Rechnern seit K6 (vorher lagen „Kraft je Strang“ und der Bildausschnitt unter dem
Rand des Bildschirms, Unterkante bei 795 und 797 px, „Pegel in Ziel-Distanz“ halb). Ob sie mit
offener Tastatur sichtbar bleibt, ist am Gerät zu prüfen.

## So wird ein Paket umgesetzt

Ein Auftrag lautet: **„Setze Paket B3 aus docs/PLAN.md um.“** Mehr braucht es nicht – alles
Weitere steht hier und in den genannten Dateien. So lässt sich ein Paket auch einem anderen Modell
geben, das die Vorgeschichte nicht kennt.

1. **Frisch anfangen:** `git switch main`, `git pull --ff-only`, gemergte lokale Branches
   löschen, neuen Branch anlegen (Name wie das Paket, z. B. `scanner-adapter`). Nach einem
   Dependabot-Merge zuerst `npm ci` und `npm run electron:bin`.
2. **Lesen:** `CLAUDE.md`, das [Leitbild](#leitbild-zwei-muster), dann die im Paket genannten
   Skills (`.claude/skills/<name>/SKILL.md`) und Dateien; bei AT, MM und VG zuerst den Entwurf. Die
   Fundstellen stammen vom November 2026 – **erst am Code prüfen, ob der Befund noch stimmt.**
   Stimmt er nicht mehr, das Paket hier streichen und es sagen.
3. **Nachstellen, bevor etwas geändert wird:** einen Test schreiben, der am heutigen Stand
   scheitert – Unit-Test (`npx vitest run <datei>`) oder E2E-Schritt (`node e2e/<name>.mjs`
   gegen den gebauten alten Stand). Ein Test, der schon vorher grün ist, prüft nichts.
4. **Umsetzen:** nur dieses Paket. Fällt dabei etwas anderes auf, hier als neuen Punkt
   eintragen, nicht mit erledigen.
5. **Prüfen:** Skill `abschluss-check` (Format, `check:refs`, `check:files`, Lint, Typen, Tests,
   bei Änderungen an der Oberfläche `npm run e2e`), bei kleinen Werkzeugen zusätzlich
   `npm run pwa:build`, dazu der Skill `review-checkliste`.
6. **Nachziehen:** `docs/WERKZEUGE.md` (was die App jetzt kann), bei Bedarf weitere Doku, die
   Skills in `.claude/skills/` (jede Änderung zieht sie nach: neue Lehren, neue E2E-Skripte) –
   und **das Paket aus diesem Dokument streichen:** die Zeile in der Tabelle seines Teils und den
   Abschnitt, in der [Übersicht](#übersicht-und-reihenfolge) seine Kennung. Ist ein Teil leer,
   auch seine Überschrift. Was sonst doppelt geplant würde, bekommt eine Zeile unter
   [Erledigt](#erledigt--nicht-neu-planen).
7. **Abliefern:** ein Commit, Push, Pull Request (Freigabe vom 8. Oktober 2026). Gemergt wird
   von Matthias.

Regeln, die für jedes Paket gelten:

- **Ein Paket, ein Pull Request.** Ausnahme: die mit „zusammen“ gekennzeichneten.
- **Nichts erfinden, was das Paket nicht verlangt** – keine neuen Optionen, keine Umbauten
  „bei der Gelegenheit“.
- **Offene Frage im Paket?** Erst fragen, dann bauen. Eine Vorgabe in Klammern gilt nur, wenn
  Matthias sie bestätigt hat.
- **Punkte ohne Abnahme** (F6 bis F17, V1 bis V5, Teil G) sind Wünsche, keine Aufträge: erst als
  Paket ausarbeiten – Heute, So, Abnahme – und freigeben lassen.
- Größen: **S** bis etwa zwei Stunden, **M** ein halber bis ganzer Tag, **L** mehrere Tage und
  ein eigener Entwurf (`docs/PLAN-<THEMA>.md`), bevor Code entsteht. Der Entwurf hält fest, wie
  gebaut wird; Stand, Reihenfolge und Entscheidungen bleiben hier.
- **Größere Änderungen an der Bedienung eines Show-Werkzeugs** beginnen mit einer Skizze und der
  Freigabe durch Matthias, nicht mit Code – das gilt für W2, W5 und die ATEM-Steuerung.

Stolpersteine aus der bisherigen Arbeit:

- Die Arbeitskopie hat unter Windows CRLF. Dateien mit dem Edit-Werkzeug ändern, nicht per
  Skript neu schreiben; danach `npx prettier --write <dateien>` nur auf die geänderten.
- Backslashes gehen auf dem Weg durch Shell und Skript leicht verloren. Reguläre Ausdrücke in
  neuen Dateien nachlesen und `node --check <datei>` laufen lassen.
- `npm run check:refs` prüft jeden Dateinamen in Backticks. **Geplante Dateien** deshalb in
  einen Textblock schreiben, nicht in Backticks.
- `npm run format:check` meldet lokal die unversionierte Datei „OBS-Test“ im Ordner
  `Beispiele/` (Paket E6) – das ist kein Fehler der eigenen Änderung. Sie nicht in Backticks
  nennen: `check:refs` fände sie lokal, in der CI aber nicht.
- Kleine Werkzeuge öffnen ein eigenes Fenster und sind keine Route im Hauptfenster:
  `openRoute(page, '/tool/<id>')` springt zurück zum Start. Im E2E über
  `window.api.openToolWindow('<id>')` öffnen und auf das neue Fenster warten (`openSmall` in
  `e2e/layout.mjs`, Skill `electron-e2e`).
- **Nach jeder Änderung an einem kleinen Werkzeug `npm run pwa:build`.** Er bricht ab, wenn ein
  kleines Werkzeug `api` oder Einstellungen hereinzieht oder eine Datei außerhalb von
  `src/pwa/build/sources.ts` einbindet. `npx vitest run src/pwa` prüft, dass PWA-Liste und
  `SMALL_TOOLS` gleich sind.
- **Es gibt keine Komponententests** (Vitest läuft ohne DOM, Paket E8). Rechnen und Entscheiden
  gehören in reine Module mit Test; Verhalten der Oberfläche prüft ein E2E-Schritt. Ob ein Umbau
  ohne sichtbare Änderung wirklich nichts ändert, zeigt trotzdem ein Wegwerf-Test: HTML per
  `renderToStaticMarkup` vorher und nachher vergleichen (Skill `aufraeumen`).
- `npm run dev` startet nicht neben der installierten Mottulbox (Einzelinstanz, gleicher
  Benutzerordner). Die E2E-Läufe haben eigene Ordner.
- Testausgaben mit Ersatzzeichen (U+FFFD, die Raute mit Fragezeichen) nicht in Code, Kommentare
  oder Doku übernehmen: Sie sehen danach aus wie ein Kodierfehler der Datei. Vor dem Commit mit
  `git grep` nach dem Zeichen suchen (bekannt und gewollt: je eines in `youtube.mjs`,
  `ytRequest.ts` und im Skill `review-checkliste`, alle zur Ausgabe von yt-dlp).

## Übersicht und Reihenfolge

Empfohlen von oben nach unten. Die Etappen sind keine Sperren: Jedes Paket nennt, was es braucht,
alles andere lässt sich vorziehen.

| Etappe | Pakete | Warum an dieser Stelle |
| ------ | ------ | ---------------------- |
| **2 – Muster übertragen** | W2 → W3 → W4 → W5 | Der größte Gewinn in der Bedienung: Gemessen scrollen vier große Werkzeuge (den Video-Generator hat W1 umgebaut, die Rechner passen seit K6 aufs Handy) |
| **3 – Täglich spürbar** | B2 bis B4, B7, B9 bis B15 · F3 | Kleine Pakete, die man bei jeder Benutzung merkt |
| **4 – Sicherheitsnetz** | S3 · D · F1 · E4 | Aktualisierung, damit Korrekturen ohne neuen Installer ankommen; Rückgängig und Sicherung, damit nichts verloren geht |
| **5 – Mehr Nutzen** | G14 · F2, F4, F6 bis F17, F20, V1 bis V5 · AT · MM · VG · G | Funktionen nach Show-Bedarf; die großen Vorhaben nach ihrem Entwurf; G14 (Curving-Rechner) nach B15 |
| **Nebenher** | E1 bis E10 · U1 bis U3 · H1 bis H4 · S1, S2, S4 · ST6 | Wenn das Thema ohnehin anfällt oder ein Paket es braucht (S1 vor AT8); ST6 macht den macOS-Lauf der CI wieder verlässlich |
| **Laufend** | Update-PRs, [Abnahmen am Gerät](#abnahmen-am-gerät) | montags bzw. wenn das Gerät da ist |

**Laufend – Update-PRs von Dependabot:** jeden Montag durchsehen und nach grüner CI mergen (7 Tage
Abstand, [SICHERHEIT.md](SICHERHEIT.md#updates-einspielen)). Eine neue Electron-Hauptversion vor
dem Merge an den Breaking Changes prüfen (Skill `abhaengigkeiten`).

## W – Arbeitsfläche für weitere Werkzeuge

Das [Muster 1](#muster-1-arbeitsfläche) für die Werkzeuge, deren Seite gemessen scrollt – in der
Reihenfolge des Gewinns. Je Werkzeug ein Pull Request.

| Paket | Werkzeug | Seite zu hoch um (Schublade zu: 1024 · 1366 · 1920) | Größe | Braucht |
| ----- | -------- | --------------------------------------------------- | ----- | ------- |
| **W2** | Stage-Timer | 114 px · passt · passt (8 Abschnitte) | M | Skizze |
| **W3** | Testbildgenerator | 124 · 57 px · passt | S–M | – |
| **W4** | NovaStar-Steuerung | 96 px · passt · passt | S | – |
| **W5** | Mini-Manual | 404 · 196 px · passt (leer) | M | erst ansehen, Skizze |
| **W6** | LED-Wall-Konfigurator auf `Pane` | 46 px · passt · passt | M | nur wenn sich der Baustein bewährt |

Für jedes W-Paket gilt:

1. **Erst messen, mit Inhalt,** bei 1024 × 600, 1366 × 768 und 1920 × 1080, Schublade zu und
   angeheftet – und die Messung als E2E-Schritt festhalten, der am alten Stand scheitert. Wo die
   Seite nicht scrollt, gibt es nichts zu tun.
2. **W2 und W5 beginnen mit einer Skizze** der Felder in den Stufen `breit` und `mittel` (SVG
   in `docs/bilder/`, wie die Bilder des Players und des Video-Generators) und der Freigabe durch
   Matthias. Bei W3 und W4 genügt die Beschreibung hier.
3. **Raster als reines Modul** neben dem Werkzeug, mit Test – wie `video-player/layout.ts`. Die
   Felder stehen in jeder Stufe in derselben Reihenfolge; keine Höhen in Pixeln; kein `sm:` oder
   `lg:` für den Aufbau der Felder (die richten sich nach dem Fenster).
4. **Nur Anordnung und Anzeige.** Zustand, Befehle und Schublade bleiben, wie sie sind; was man
   einmal einstellt und heute in der Arbeitsfläche steht, darf in die Schublade wandern – ohne
   neue Optionen.
5. **Abnahme wie beim Player:** `tool-main` scrollt nicht bei den drei Größen (1366 × 768 auch
   mit angehefteter Schublade); das Wichtige liegt ganz im Fenster; Listen scrollen in sich; bei
   700 × 600 eine Spalte, die scrollt; der Wechsel der Stufe baut nichts neu auf (Marke am
   Element, wie am `<video>` des Players).

### W2 – Stage-Timer

**Heute:** `StageTimer.tsx` legt zwei Spalten in ein Raster ohne Höhe
(`minmax(0, min(38%, 34rem)) 1fr`, Rand 24 px): links Vorschau, Steuerung und Nachricht an die
Bühne, rechts die Abschnitte; unter 820 px Breite eine Spalte. Die Seite scrollt als Ganzes. Mit
acht Abschnitten ist sie bei 1024 × 600 um 114 px zu hoch (nach B8 gemessen), mit offener
Schublade ebenso – sie schwebt dort. Ab 1366 × 768 passt es, auch angeheftet.

**So:** zwei Felder. **Bühne:** Vorschau, Transport mit der Restzeit, Nachricht an die Bühne; so
hoch wie ihr Inhalt. **Abschnitte:** Kopf mit Anzahl und Gesamtdauer, die Liste scrollt in sich;
der laufende Abschnitt bleibt sichtbar (wie in der Playlist des Players: `scrollIntoView` mit
`container: 'nearest'`, nicht, während die Maus über der Liste arbeitet). `breit` und `mittel`
nebeneinander, die Bühne höchstens 38 % breit wie heute; `schmal` Bühne über Abschnitten. Im
Modus „Uhr“ ein Feld.

**Danach:** E1 für `StageTimer.tsx` (837 Zeilen) und F3 (Schnellstart, bis Uhrzeit, Ablauf
einfügen) – in dieser Reihenfolge, sonst wird zweimal umgebaut.

**Abnahme:** neue Schritte in `e2e/timer.mjs` oder ein eigenes Skript: acht Abschnitte über den
Befehl `setSegments`; bei 1024 × 600 und 1366 × 768 (auch angeheftet) scrollt `tool-main` nicht;
Vorschau, Start/Pause und die ersten vier Abschnitte liegen im Fenster; `goto` auf den letzten
Abschnitt – seine Zeile ist sichtbar.

### W3 – Testbildgenerator

**Heute:** `TestPatterns.tsx` zeigt die Vorschau in voller Spaltenbreite und darunter die Karte
„Export“. Die Seite ist bei 1024 × 600 um 124 px, bei 1366 × 768 um 57 px zu hoch – „Export“
liegt unter dem Rand.

**So:** zwei Felder. **Vorschau** füllt die Höhe und hält das Seitenverhältnis der Ausgabe (Kasten
per Container-Einheiten wie die Vorschau der Bühne in `Stage.tsx`). **Export** als schmales Feld
rechts daneben (`breit`, `mittel`) bzw. darunter (`schmal`).

**Abnahme:** `e2e/testpattern.mjs`: kein Scrollen bei den drei Größen; Breite durch Höhe der
Vorschau entspricht der eingestellten Ausgabe (16 : 9 und 32 : 9 prüfen).

### W4 – NovaStar-Steuerung

**Heute:** `Novastar.tsx` stapelt drei Karten: „Helligkeit“, „Presets / Szenen“ und „Roh-Befehl
(erweitert)“. Bei 1024 × 600 ist die Seite um 96 px zu hoch.

**So:** „Helligkeit“ und „Presets / Szenen“ stehen nebeneinander, sobald der Platz reicht; der
„Roh-Befehl“ ist zugeklappt (selten gebraucht, Regel 2 des Leitbilds) und zeigt aufgeklappt Feld,
Prüfsumme und „Senden“ wie heute. Er bleibt in der Arbeitsfläche – „Senden“ ist eine Aktion und
gehört nicht in die Schublade.

**Abnahme:** `e2e/layout.mjs` (prüft die Leiste der NovaStar-Steuerung): bei 1024 × 600 scrollt
`tool-main` nicht, Helligkeit und Presets liegen im Fenster; der Roh-Befehl lässt sich aufklappen
und senden wie bisher.

### W5 – Mini-Manual

**Heute:** `MiniManual.tsx` zeigt ab 1000 px Breite das Formular des Kapitels und daneben die
Vorschau, die beim Scrollen der Seite oben haften bleibt (`sticky`); darunter stehen beide
untereinander. Schon eine leere Anleitung ist bei 1366 × 768 um 196 px, bei 1024 × 600 um 404 px
zu hoch. Das Formular ist ein Dokument und darf scrollen – die Frage ist, ob die Vorschau dabei
immer sichtbar bleibt.

**Erst ansehen:** mit einer gefüllten Anleitung (Vorlage aus `e2e/mini-manual.mjs`) bei den drei
Größen prüfen, ob die Vorschau beim Bearbeiten eines langen Kapitels im Bild bleibt und ob die
Leiste der Kapitel erreichbar ist. Bleibt sie es, entfällt das Paket.

**So, falls nötig:** zwei Felder – „Kapitel“ (scrollt in sich) und „Vorschau“ (bleibt stehen,
Art der Vorschau im Kopf); `schmal`: Vorschau hinter einem Umschalter im Kopf statt unter dem
Formular.

**Abnahme:** `e2e/mini-manual.mjs`: Beim Scrollen im Kapitel bleibt die Vorschau im Fenster;
`tool-main` scrollt nicht bei 1366 × 768.

### W6 – LED-Wall-Konfigurator auf `Pane`

Der Konfigurator hat sein eigenes Gerüst (`LedWall.tsx`: Kennzahlen, Zeichenfläche, Pläne) und
passt ab 1366 × 768. Bei 1024 × 600 fehlen 46 px, auch mit offener Schublade: Sie schwebt dort
seit B8, das Gerüst bricht nicht mehr um (vorher 1009 px zu hoch). Ob er `WorkArea` und `Pane`
übernimmt, entscheidet sich, wenn sich der Baustein in W1 bis W3 bewährt hat. Bis dahin kein
Auftrag.


## K – Kleine Werkzeuge

Das [Muster 2](#muster-2-kleines-werkzeug) haben seit K6 alle Rechner, seit K4 merken sie sich
die Eingaben, seit K9 fällt am Handy quer die Kopfzeile weg, seit K10 hat der RTA ein
Querformat (siehe [Erledigt](#erledigt--nicht-neu-planen)). Offen ist zurzeit kein K-Paket. Was
für jedes weitere kleine Werkzeug gilt, steht unter den Regeln, Ideen unter „Später möglich“; das
nächste kleine Werkzeug ist der Curving-Rechner ([G14](#g14--curving-rechner-us2-für-app-und-handy)).
Elf Werkzeuge stehen in `SMALL_TOOLS` (`src/shared/toolWindows.ts`):
Kreisrechner, DMX-Dip-Schalter, Projektionsverhältnis, Audio-Delay & SPL, RTA, Testtongenerator,
Beamer-Lumen, Timecode-Rechner, Stromlast, Kameraobjektiv, Rigging-Last. Jedes öffnet sich im
eigenen kleinen Fenster (Höhe folgt dem Inhalt, schmal bis 320 px) und läuft unverändert in der PWA
(`src/pwa/tools.ts`). Neun davon sind Formulare aus den Bausteinen in `tools/_calc/ui.tsx`; um sie
geht es hier. Gerechnet wird je Rechner in einem geprüften Kern neben der Komponente (`math.ts` mit
Test, beim Kameraobjektiv `optics.ts`, beim Timecode `tc.ts`) – jede Änderung an einer Formel
beginnt dort.

Was bleibt: eine kurze Zeile je Karte, alles Weitere hinter dem ⓘ, Zahlen mit Komma, berechnete
Felder in Akzentfarbe.

Vor jeder Arbeit an einem kleinen Werkzeug den Skill `rechner-pwa` lesen.

### Regeln für die kleinen Werkzeuge

- **Kein `api`, keine Einstellungen, kein Toast** in einem kleinen Werkzeug (Skill
  `rechner-pwa`) – der PWA-Build bricht sonst ab. Meldungen als `Alert` in der Seite.
- **Gerechnet wird nur im Rechenkern** (`math.ts` neben der Komponente, mit `math.test.ts`):
  Zahlen hinein, Zahlen oder `null` heraus; die Komponente liest Text und zeigt an. Eine
  Änderung an einer Formel, Grenze oder Ersetzung beginnt mit dem Test.
- **Keine neuen Formeln, Einheiten oder Felder** in den Rechnern.
- **Keinen zweiten Ton-Kern** – Töne nur über `tools/_tone`.
- **`tools/rta/testSignals.ts` nicht mit dem Rauschen des Ton-Kerns zusammenlegen:** andere
  Verteilung, die Tests des RTA hängen an den Zahlen.
- **Keine Beschreibungen vorhandener Werkzeuge ändern** – sie sind seit B6 auf die Kachel
  zugeschnitten (höchstens 50 Zeichen, prüft `tools/registry.test.ts`).
- **Namen der PWA im Code lassen:** „Rechner-PWA“, `out-pwa`, der Cache-Name im Service Worker
  (ein neuer ließe die alten Caches auf den Handys liegen). Geändert werden nur sichtbare Texte.

### Später möglich

Ideen aus der Planung, keine Aufträge:

- Testtongenerator: rosa Rauschen je Oktav- oder Terzband (einzelne Wege prüfen), Sweep mit
  wählbarem Bereich.
- Im RTA ein Knopf „Rauschen“, der rosa Rauschen aus dem Ton-Kern spielt – Generator und
  Analysator auf einem Gerät.
- „Immer im Vordergrund“ für die Fenster der kleinen Werkzeuge.
- Der Punkt „läuft“ an der Kachel des Startbildschirms (`launcher/useToolActivity.ts` kennt
  heute nur, was der main-Prozess selbst weiß).
- LTC-Generator und -Leser (G10) auf dem Ton-Kern.

## B – Bedienung und Design, kleine Pakete

Kleine Pakete, die man täglich merkt. Unabhängig voneinander, soweit nichts anderes dasteht.

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **B2** | Strg+K: Werkzeug wechseln von überall | M | – |
| **B3** | Netzwerk-Scanner: sinnvoller Adapter vorgewählt | S | – |
| **B4** | Stopp-Symbole gefüllt | S | – |
| **B7** | App-Einstellungen als Dialog mit Reitern | M | – |
| **B9** | „Über und Diagnose“: Version, Protokoll, Datenordner | M | B7 |
| **B10** | Mini-Manual: Schritt-Texte ganz sichtbar | S | – |
| **B11** | Kundenansicht ohne Aufblitzen des Startbildschirms | S | – |
| **B12** | ATEM: Mischer im Netz suchen | M | – |
| **B13** | Helles Design: Akzent als Schrift lesbar | S | – |
| **B14** | Bibliothek des Players: Zustände auf Deutsch, Knöpfe per Tastatur, „Bibliothek leeren“ nennt die Playlist | S | – |
| **B15** | LED-Wall: Zahlen in Draufsicht und PDF mit Komma | S | – |

### B2 – Strg+K: Werkzeug wechseln von überall

**So:** Strg+K (macOS Cmd+K) öffnet in jedem Fenster mit Kopfleiste ein kleines Suchfeld über
der Seite: tippen, Pfeiltasten, Enter öffnet, Esc schließt. Gleiche Suche wie am Startbildschirm
(`matches()` in `launcher/Launcher.tsx`, dafür in ein eigenes Modul gezogen), die Treffer in der
Reihenfolge der Anzeige dort (erst Favoriten-Kategorien, dann die Kategorien von oben nach unten)
– als reine Funktion mit Unit-Test; geöffnet wird auf demselben Weg wie mit einem Klick auf die
Kachel (kleine Werkzeuge im eigenen Fenster). Das Suchfeld des Startbildschirms bleibt, wie es
ist (B1 ist gestrichen). Nicht in der Kundenansicht, nicht in Ausgabefenstern, nicht in den
Fenstern der kleinen Werkzeuge. Ausgewertet im Renderer (`keydown`), nicht im main – die App hat
kein Programm-Menü.

**Vorher prüfen:** Belegt ein Werkzeug Strg+K schon? (`grep -rn "'k'" src/renderer`: die
Kundenansicht nutzt Strg+**Shift**+K.)

**Abnahme:** E2E: im Video-Konverter Strg+K, „timer“, Enter – Route `/tool/stage-timer`; in der
Kundenansicht öffnet sich nichts.

### B3 – Netzwerk-Scanner: sinnvoller Adapter vorgewählt

**Heute:** `NetScan.tsx` wählt den ersten Adapter der Liste vor
(`setIface((cur) => cur || list[0]?.address || '')`). Auf dem Entwicklungsrechner war das
„Ethernet 2 · 169.254.213.138“ – ein Anschluss ohne DHCP – statt des WLANs.

**So:** reine Funktion im Ordner des Werkzeugs: zuerst der zuletzt gewählte Adapter, wenn es
ihn noch gibt (gemerkt per `usePersistentState`), sonst der erste, dessen Adresse nicht mit
`169.254.` beginnt, sonst der erste. Die Auswahl selbst bleibt unverändert.

**Abnahme:** Unit-Test der Funktion (drei Fälle). `e2e/layout.mjs` prüft die Adapter-Liste
schon – dort darf nichts rot werden.

### B4 – Stopp-Symbole gefüllt

**Heute:** Das Stopp-Zeichen ist ein leeres Quadrat und sieht aus wie eine Checkbox – im
Stage-Timer steht es direkt über der echten Checkbox „blinkend“.

**So:** `fill-current` an den drei `Square`-Symbolen: `StageTimer.tsx` („Stopp“) und
`JinglePlayer.tsx` („Stopp (Esc)“ in der Leiste und das kleine am Pad). Sonst nichts.

### B7 – App-Einstellungen als Dialog mit Reitern

**Heute:** `AppMenu.tsx` klappt ein 340 px breites Feld mit acht Bereichen auf (Design,
Akzentfarbe, Anzeige, Projektordner, Firmenprofil, Online-Ablage, ffmpeg, yt-dlp). Bei 768 px
Fensterhöhe läuft es unten aus dem Bild und scrollt in sich.

**So:** Der Knopf öffnet einen Dialog (Muster `FirmenprofilDialog.tsx`: Rolle `dialog`, Esc und
Klick daneben schließen, Fokus bleibt im Dialog) mit `Reiter` aus `reiter.tsx`:
**Darstellung** (Design, Akzentfarbe, Anzeige), **Ordner und Profil** (Projektordner,
Firmenprofil, Online-Ablage), **Programme** (ffmpeg, yt-dlp). Die Inhalte bleiben die
vorhandenen Komponenten. Design, Akzent und Dichte wirken weiter sofort.

**Abnahme:** `e2e/layout.mjs` prüft das App-Menü (13 Akzentfarben, yt-dlp-Bereich) und
`e2e/mini-manual.mjs` das Firmenprofil über das Menü – beide anpassen. Neu: Bei 1024 × 600 liegt
der ganze Dialog im Fenster.

### B9 – „Über und Diagnose“: Version, Protokoll, Datenordner

**Heute:** Die Version der App steht seit S5 (28. November 2026) neben dem Namen auf dem
Startbildschirm und im App-Menü, daneben „Was ist neu“ mit den mitgelieferten Neuigkeiten jeder
Version (das war der Wunsch vom 27. November 2026). Die Versionen von Electron, Chromium und
Node stehen nirgends; das Protokoll (`avtoolbox-debug.log`) erreicht man nur über einen Knopf in
der Manuals-Bibliothek.

**So:** Vierter Reiter **Über** im Dialog aus B7: Version der App, von Electron, Chromium und
Node, ffmpeg und yt-dlp (beides gibt es schon), Betriebssystem. Knöpfe „Protokoll zeigen“
(`api.getLogPath` und `api.showItemInFolder` gibt es), „Datenordner öffnen“, „Angaben
kopieren“ (alles als Text, für eine Fehlermeldung). Neuer Kanal für die Versionsangaben nach
Skill `ipc-kanal`. Der Abschnitt „Mottulbox“ des App-Menüs (Version, neue Version, „Was ist neu“)
zieht mit in den Reiter.

**Abnahme:** E2E: Reiter öffnen, die Version gleicht `package.json`; „Angaben kopieren“ füllt
die Zwischenablage (über die Brücke lesen).

### B10 – Mini-Manual: Schritt-Texte ganz sichtbar

**Heute:** Schritte und Fragen stehen in einzeiligen Feldern (`LiveInput` aus `textarea.tsx`,
verwendet in `BloeckeEditor.tsx` und `FehlersucheEditor.tsx`). Ein Satz, der länger ist als das
Feld, ist abgeschnitten; man sieht ihn nur in der Vorschau.

**So:** `TextArea` bekommt eine Art „wächst mit“: eine Zeile hoch, wächst mit dem Inhalt
(`field-sizing: content`, Chromium kann es), ohne Griff zum Ziehen. Für Schritt-Texte und
Fragen zusätzlich „einzeilig“: Enter übernimmt und fügt keinen Umbruch ein, eingefügte
Umbrüche werden zu Leerzeichen. Nur die Felder für Schritt-Text und Frage umstellen – Namen,
Kurznamen und Ähnliches bleiben `LiveInput`.

**Abnahme:** `e2e/mini-manual.mjs`: einen Schritt mit 120 Zeichen eintragen – das Feld ist
danach höher als eine Zeile, `scrollWidth` gleich `clientWidth`; im gespeicherten Text steht
kein Zeilenumbruch.

### B11 – Kundenansicht ohne Aufblitzen des Startbildschirms

**Heute:** In der Kundenansicht lädt das Hauptfenster erst den Startbildschirm; ein Effekt in
`launcher/Launcher.tsx` liest danach die Einstellung und springt ins Werkzeug. Für einen Moment
ist der Startbildschirm zu sehen und anklickbar.

**So:** `createMainWindow()` in `src/main/index.ts` liest `kioskToolId` aus den Einstellungen
und lädt gleich die Route `/tool/<id>?kiosk=1` (Kennung prüfen wie in `smallToolWindows.ts`:
nur Kleinbuchstaben, Ziffern, Bindestrich). Der Effekt im Launcher bleibt als Netz.

**Abnahme:** E2E mit `launchApp({ settings: { kioskToolId: 'media-info' } })`: Die erste
geladene Adresse des Hauptfensters endet auf `kiosk=1`; „Werkzeug suchen…“ war nie im Dokument
(im main die Navigationen mitschreiben).

### B12 – ATEM: Mischer im Netz suchen

**Heute:** Die Adresse des Mischers tippt man in `AtemControl.tsx` von Hand. Der
Netzwerk-Scanner erkennt ATEMs schon per UDP-Handshake (`probeAtem()` in `netscan/atem.ts`).

**So:** Knopf „Suchen“ neben dem Adressfeld: fragt über einen neuen Kanal alle Adressen der
lokalen /24-Netze ab (je Adapter, in Gruppen, mit dem Zeitlimit von `probeAtem`) und zeigt die
Treffer als Liste; ein Klick trägt die Adresse ein. Kein Treffer: „Kein Mischer gefunden – ist
er per Ethernet angeschlossen?“ Die Adressliste und das Gruppieren als reine Funktion.

**Skills:** `atem-steuerung`, `ipc-kanal`. **Abnahme:** Unit-Test der reinen Funktion (Netz
192.168.1.0/24 ohne die eigene Adresse; Netze größer als /24 werden auf das /24 um die eigene
Adresse begrenzt, wie im Scanner). Am echten Mischer von Hand – der Schein-Mischer der E2E
lauscht nur auf 127.0.0.1.

### B13 – Helles Design: Akzent als Schrift lesbar

**Heute:** Im hellen Design ist der Akzent als Schriftfarbe zu schwach: Gold
(`--primary: 41 96% 44%` in `main.css`) hat auf Weiß einen Kontrast von 2,5 : 1. Betroffen sind
alle Texte mit `text-primary` – Bereichstitel in Versalien, Kennzahlen, das Etikett der Leiste.
Üblich sind 4,5 : 1.

**So:** Eigene Variable für Akzent-**Schrift** im hellen Design, `--primary` bleibt für
Flächen und Rahmen:

- Reine Funktion neben den Akzenten in `accent.ts`: dunkelt eine Farbe (H S L) so weit ab, bis
  ihr Kontrast auf Weiß mindestens 4,5 : 1 ist.
- `cssFor()` setzt daraus `--primary-text` für `:root.light`; im dunklen Design ist
  `--primary-text` gleich `--primary`.
- Eine Regel in `main.css`: Im hellen Design nimmt `.text-primary` die neue Variable. So muss
  keine der vielen Stellen angefasst werden.

**Abnahme:** Unit-Test: Für alle 13 Akzente ist der Kontrast der Schrift-Variante auf Weiß
mindestens 4,5 : 1, und der Farbton bleibt gleich. E2E: im hellen Design hat das Etikett der
Ausgabe-Leiste eine dunklere Farbe als der Knopf „Vollbild starten“. Die PWA hat eigene Farben
(`src/pwa/colors.ts`) – nachsehen, ob sie dieselbe Regel braucht, und `npm run pwa:build`.

### B14 – Bibliothek des Players: Zustände auf Deutsch, Knöpfe per Tastatur, „Bibliothek leeren“ nennt die Playlist

**Heute** (beim Bau von P5 gesehen, 15. November 2026, nicht geändert):

- Die Import-Liste (`video-player/ConvertQueue.tsx`) zeigt den Zustand eines Auftrags roh:
  „queued“, „probing“, „thumbnail“, dazu „45%“. Video-Konverter und Video-Generator sagen
  „Warteschlange“, „Analyse“ (`STATUS_META` in `VideoConverter.tsx`, `STATUS` in
  `video-generator/JobList.tsx`).
- Die Knöpfe an einer Kachel der Bibliothek (zur Playlist, neu einbacken, löschen) erscheinen nur
  beim Darüberfahren (`opacity-0 group-hover:opacity-100` in `video-player/Library.tsx`); mit der
  Tastatur erreicht, bleiben sie unsichtbar.
- „Bibliothek leeren …“ fragt „Gesamte Bibliothek löschen? Die konvertierten Dateien werden
  entfernt.“ Der main leert dabei auch die Playlist (Befehl `clear` nach `libraryClear`), was
  läuft, stoppt – das sagt die Frage nicht.

**So:** deutsche Wörter für jeden Zustand des Imports, Prozent mit Leerzeichen („45 %“); die
Knöpfe der Kachel auch mit dem Tastaturfokus zeigen (`focus-within:opacity-100`, wie die Knöpfe
oben in der Vorschau der Bühne); die Frage nennt die Zahl der Medien und sagt, dass die Playlist
mitgeht und stoppt, was läuft (wie „Playlist leeren …“).

**Abnahme:** Unit-Test der Bezeichnungen (jeder `ConvertStatus` hat ein deutsches Wort).
`e2e/player-layout.mjs`: Tab bis auf den Papierkorb einer Kachel – seine Knopfleiste hat die
Deckkraft 1; die Rückfrage von „Bibliothek leeren …“ (Stub schreibt mit) nennt die Playlist.

### B15 – LED-Wall: Zahlen in Draufsicht und PDF mit Komma

**Heute** (beim Bau von F18 gesehen, 27. November 2026, nicht geändert): Die Draufsicht
(`led-wall/topdown.ts`, dieselbe Grafik in App und PDF) beschriftet mit Punkt – die Winkel je
Modul „2.5°“, „Sehne: 5.893 m“, „h: 0.509 m“ (`toFixed` bzw. die Zahl roh); ebenso die
Winkel-Pillen im PDF (`printHtml.ts`). Die Pillen in der App (`Curving.tsx`) und alle übrigen
Zahlen des Werkzeugs schreiben mit Komma.

**So:** Beschriftungen der Draufsicht und Pillen des PDF mit Komma, ohne überflüssige Nullen bei
den Winkeln (wie `fmt` in `tools/_calc/ui.tsx`), Sehne und Stichhöhe weiter mit drei Stellen.

**Abnahme:** Unit-Test: Das Markup eines 35°-Segments aus 12 Modulen enthält „2,5°“,
„Sehne: 5,893 m“ und „h: 0,509 m“ und in keiner Beschriftung einen Dezimalpunkt; die Pillen im
PDF-HTML lauten „2,5°“.

## D – Rückgängig

**Heute:** Kein Editor der App kennt Strg+Z – weder die OSC-Fläche noch der Kabelverlauf, das
Mini-Manual, die Packliste, das Storyboard oder die Jingle-Pads (im Renderer kommt „undo“ nicht
vor). Eine gelöschte Kachel oder ein gelöschter Schritt ist weg. Das ist die größte einzelne
Lücke in der Bedienung.

Größe L. Bevor Code entsteht, wird daraus ein eigener Entwurf (Datei „PLAN-RUECKGAENGIG“ in
`docs/`). Wovon er ausgeht:

- **Ein Baustein für alle zustand-Stores**, rein und getestet: Er beobachtet einen Store, merkt
  sich frühere Stände des **Arbeitsstands** (nicht Bedienzustand, nicht die Bindung an eine
  Projektdatei) und kann zurück- und vorgehen. Je Store legt eine Funktion fest, was zum
  Arbeitsstand gehört.
- **Ein Schritt ist, was der Nutzer als eine Handlung erlebt:** Änderungen kurz hintereinander
  (Tippen in ein Feld, Ziehen eines Reglers) zählen als ein Schritt. Höchstens 50 Schritte.
- **Kein Schritt:** Laden einer Projektdatei, „Neu“, Übernahme aus einem anderen Werkzeug und
  der Abgleich mit einem anderen Fenster (`syncAcrossWindows` in `persistStorage.ts`) – sie
  leeren den Verlauf. Der Verlauf gehört dem Fenster und wird nicht gespeichert.
- **„Ungespeichert“ stimmt von selbst:** Der Punkt am Dateinamen kommt aus einem Vergleich des
  Standes mit dem gespeicherten (`projectFile.ts`); wer bis zum gespeicherten Stand zurückgeht,
  hat nichts Ungespeichertes mehr.
- **Tasten:** Strg+Z, Strg+Y und Strg+Shift+Z im Renderer, **nicht in Textfeldern** – dort gilt
  das Rückgängig des Feldes. Dazu zwei Knöpfe in der Leiste des Werkzeugs.
- **Reihenfolge:** OSC-Steuerung zuerst (dort schmerzt Löschen am meisten), dann
  LED-Wall-Konfigurator, Mini-Manual, Packliste, Video-Generator, Jingle-Player – je Werkzeug
  ein Pull Request mit E2E („löschen, Strg+Z, wieder da“).

**Video-Player:** Sein Zustand lebt im main, der Baustein für zustand-Stores deckt ihn nicht ab;
Löschen und Leeren fragen dort nach (P4, P5). Ein „Rückgängig“ ließe sich nachrüsten, die
Rückfrage steht dem nicht im Weg: für die Playlist klein (das Fenster merkt sich die Kennungen vor
dem Leeren und schickt sie per `replace` zurück; dazu braucht `toast` einen Knopf), für die
Bibliothek mittel – heute löscht `deleteMedia` Datei, Miniatur und Datenbank-Zeile sofort; nötig
wäre ein Papierkorb im main (Dateien verschieben, Zeile merken, nach Ablauf oder beim Beenden
endgültig löschen, `conv_key` beim erneuten Import beachten), und die Playlist-Plätze, die
`dropMediaFromPlaylist` entfernt, müssten mit zurück.

Offen und im Entwurf zu klären: Wie fasst man Änderungen aus gepufferten Feldern (`useDraft`,
Übernahme nach 250 ms) zu einem Schritt zusammen? Was passiert mit Fotos des Mini-Manuals, die
ein rückgängig gemachter Schritt wieder braucht? Soll ein Hinweis sagen, was zurückgenommen
wurde („Kachel wiederhergestellt“)?


## F – Mehr Nutzen

Fünf ausgearbeitete Pakete, darunter die Wünsche je Werkzeug und die Verzahnung.

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **F1** | Sicherung und Umzug auf einen anderen Rechner | L | eigener Entwurf nötig |
| **F2** | Show-Datei: OSC, Jingle, Timer, Packliste in der `.mottul` | M je Werkzeug | – |
| **F3** | Stage-Timer: Schnellstart, bis Uhrzeit, Ablauf einfügen | S–M | besser nach W2 |
| **F4** | Steuer-Schnittstelle dokumentieren | S | – |
| **F20** | LED-Wall: Kreissegment aus Sehne – Winkel bis zum Halbkreis | S | Antwort auf die offene Frage |

### F1 – Sicherung und Umzug auf einen anderen Rechner

**Wozu:** Der Ersatz-Laptop für die Show soll in einer Minute dieselben Einstellungen,
OSC-Projekte, Jingles, Bausteine und das Firmenprofil haben.

**Größe L, eigener Entwurf nötig.** Richtung: „Sicherung speichern …“ und „Sicherung einlesen …“
im Reiter „Ordner und Profil“ der App-Einstellungen. Eine Datei (ZIP wie die Projektdatei, der
Leser und Schreiber in `zip.ts` ist da) mit `settings.json`, den Ständen der Werkzeuge, den
eigenen Bausteinen und dem Firmenlogo; die Jingle-Dateien wahlweise dazu. Einlesen ersetzt
nach Rückfrage und legt vorher eine Sicherung des jetzigen Stands ab. Zu klären: Pfade, die
auf dem anderen Rechner nicht stimmen (Zielordner, Projektordner), die Player-Bibliothek (groß,
eher nicht), Versionen.

### F2 – Show-Datei: weitere Werkzeuge in der `.mottul`

Die Projektdatei hat heute Abschnitte für LED-Wall und Mini-Manual. Nach Skill `projektdatei`
je Werkzeug ein Pull Request: zuerst **Packliste** (bringt die Ersatzteile ins Mini-Manual), dann
**OSC-Steuerung** (hat heute gar keinen Export – Projekte lassen sich weder weitergeben noch
sichern), **Jingle-Player** (Belegung; die Audiodateien als Anhang wie die Fotos des
Mini-Manuals) und **Stage-Timer** (Abschnitte und Schwellen). Das ist der erste Schritt zum
Show-Profil (V4); „Event öffnen …“ folgt mit MM5.

### F3 – Stage-Timer: Schnellstart, bis Uhrzeit, Ablauf einfügen

Drei unabhängige Pakete:

- **Schnellstart (S):** Im leeren Timer Knöpfe „5 · 10 · 15 · 20 · 30 min“ – ein Klick legt
  einen Abschnitt an und macht ihn startbereit. Heute muss man erst einen Abschnitt anlegen und
  die Zeit eintippen.
- **Bis Uhrzeit (M):** ein Abschnitt, der auf eine Uhrzeit herunterzählt („Beginn 20:00“).
  Zustand und Ablauf leben im main (`stageTimer.ts`); auch die Fernsteuerung und die
  Bühnen-Anzeige müssen ihn kennen (Skill `fernsteuerung-seite`).
- **Ablauf einfügen (S–M):** Zeilen aus Excel einfügen („Titel ⇥ Dauer“, auch „Redner ⇥ Titel ⇥
  Dauer“), Dauer als `mm:ss` oder Minuten. Reiner Leser mit Tests, Vorschau vor dem Übernehmen.

### F4 – Steuer-Schnittstelle dokumentieren

Die Fernsteuerungen nehmen Befehle als `POST api/command` an – das taugt für Companion, Stream
Deck und eigene Skripte, steht aber nirgends. Neuer Abschnitt in `docs/FERNSTEUERUNG.md`: je
Werkzeug Adresse, Befehle mit Feldern und Grenzen (aus den Prüfern: `parseTimerCommand` in
`timerRemoteServer.ts`, `parsePlayerRemoteCommand` in `player/remoteCommand.ts`, die Prüfer von
OSC und Jingle), `api/state` zum Lesen, je ein Beispiel mit `curl`. Hinweis: ohne
`Origin`-Kopfzeile schicken (Herkunftsprüfung). Ein Test hält die Liste der Befehle in der
Doku und im Code gleich.

### F20 – LED-Wall: Kreissegment aus Sehne – Winkel bis zum Halbkreis

**Heute** (beim Bau von F19 gemessen, 28. November 2026, nicht geändert): `calcArc` in
`tools/led-wall/math.ts` sucht den Gesamtwinkel nur in einem Fenster bis 10° über dem Idealkreis.
Die Modulzahl stimmt damit immer, der Winkel nicht überall: Im Raster Sehne 1 bis 12 m in
0,1-m-Schritten × Stichhöhe 0,1 m bis zum Halbkreis (3.580 Eingaben) ergibt eine Suche bis 180°
bei gleicher Modulzahl in 169 Fällen einen anderen Winkel. In 73 davon wird es mehr als ein
Halbkreis, die Enden biegen nach innen – Sehne 4 m und Stichhöhe 2 m ergeben 12 Module mit 185°
(Sehne 3,652 m), der Halbkreis aus 12 Modulen (Sehne 3,820 m, Stichhöhe 1,910 m) passte auch. In
96 bleibt der Bogen flacher als möglich, wenn weniger Module passen als beim Idealkreis – Sehne
1,2 m und Stichhöhe 0,2 m ergeben 2 Module mit 85°, 90° passten.

**Offene Frage:** Soll `calcArc` den Winkel wie `arcOptions` bis zum Halbkreis suchen – und über
den Halbkreis hinaus nur, wenn die Stichhöhe größer ist als die halbe Sehne (heute geht das, etwa
Sehne 2 m und Stichhöhe 1,5 m: 237,5°)?

**Abnahme** (nach der Antwort): Unit-Test: Im Raster oben wird es nie mehr als ein Halbkreis,
und `calcArc` findet dieselbe Form wie eine Suche bis 180° (größte Modulzahl, dann größter
Winkel); Sehne 4 m und Stichhöhe 2 m ergeben 12 Module mit 180°.

### Wünsche je Werkzeug

Funktionen nach Show-Bedarf. Noch keine Aufträge: Wer einen Punkt umsetzt, arbeitet ihn zuerst als
Paket aus (Heute, So, Abnahme) und lässt es freigeben.

| Punkt | Werkzeug | Inhalt |
| ----- | -------- | ------ |
| **F6** | OSC-Steuerung | MadMapper-Vorlagen (Surfaces, Medien, Cues) – bisher gibt es nur Beispiel-Kacheln |
| **F7** | OSC-Steuerung | „Restzeit aus OSC-Position“: Anzeige-Modus, der aus der eingehenden MadMapper-Position (0–1) und einer eingetragenen Clip-Dauer die Restzeit als mm:ss errechnet – MadMapper liefert nur die Position. Die Restzeit des eigenen Video-Players kann die Anzeige schon |
| **F8** | OSC-Steuerung | OSC-Trigger aus anderen Werkzeugen: Jingle-Player, Stage-Timer und Video-Player senden OSC |
| **F9** | OSC-Steuerung | Weitere Bedienelemente: Auto-Center-Fader/Wippe (federt in die Mitte zurück – Jog, PTZ, Speed), Tap-Tempo/BPM, Set-Wechsel-Knopf, Farbregler wahlweise vertikal |
| **F10** | NovaStar-Steuerung | Testbild; Ist-Zustand vom Gerät lesen (heute zeigt die Oberfläche den zuletzt gesendeten Stand); weitere Modelle (VX-Serie, MCTRL) |
| **F11** | Video-Player | Logo-Overlay (PNG mit Alpha; Größe, Position, Deckkraft – als Ebene, nicht eingebacken) |
| **F12** | Video-Player | Playlist beim Start von selbst laden und abspielen, Loop und Zufall über einen Neustart merken – heute heißt es nach dem Einschalten „Playlist antippen“ |
| **F13** | Video-Konverter | ProRes auf der GPU auch unter Windows/Linux (ffmpegs neuer `prores_ks_vulkan`) prüfen; ProRes 4444 mit Alpha über VideoToolbox freigeben, sobald auf einem Mac bestätigt (heute geht Transparenz bewusst über die CPU) |
| **F14** | Stage-Timer | Steuerung per OSC (Start, Pause, ±1 min aus Companion oder Stream Deck) – heute nur über die HTTP-Fernsteuerung, siehe F4 |
| **F15** | Testbildgenerator | AV-Sync auch als Video mit Ton exportieren (für Medienserver und Player ohne Mottulbox) |
| **F16** | Jingle-Player | Ducking, MIDI-Pads |
| **F17** | Manuals-Bibliothek | OCR für gescannte PDFs; Stecker-/Kabel-Kompendium mit Pin-Belegungen, Steckertypen und technischen Daten |

### Verzahnung

Was heute zwischen den Werkzeugen übergeben wird, steht in
[WERKZEUGE.md](WERKZEUGE.md#übergaben-zwischen-werkzeugen). Geplant, ebenfalls erst auszuarbeiten:

| Punkt | Inhalt |
| ----- | ------ |
| **V1** | **Übergabe-Speicher verallgemeinern.** Heute gibt es nur einen NovaStar-IP-Slot; deshalb setzt „IP in der OSC-Steuerung verwenden“ nur die NovaStar-IP, nicht das OSC-Ziel. Ein Slot „Wert + Zielwerkzeug“ ist die Grundlage für alles Weitere – auch für „In der ATEM-Steuerung verwenden“ im Netzwerk-Scanner (bis dahin sucht B12 den Mischer selbst) und für „In den LED-Wall-Konfigurator übernehmen“ im Curving-Rechner (G14, entschieden am 28. November 2026: erst mit V1) |
| **V2** | **LED-Wall → Stromlast und Rigging:** Gewicht und Stromaufnahme sind schon berechnet |
| **V3** | **Packliste aus mehr Quellen:** Rigging (Anschlagmittel je Bridle), Stromlast (Kabel und Verteiler je Kreis), ATEM (Mischer, Kabel, Tally) |
| **V4** | **Show-Profil:** Wandauflösung, Geräte-IPs, NovaStar- und OSC-Ziele und Packliste werkzeugübergreifend speichern und als „Event“ laden. Grundlage ist die Projektdatei `.mottul` (ein Abschnitt je Werkzeug, heute LED-Wall und Anleitung). Der Weg: F2 (weitere Abschnitte), dann MM5 („Event öffnen …“) |
| **V5** | **ATEM:** Standbild aus Testbild und Video-Generator per `uploadStill` in den Media-Pool; das Kapitel Bedienfeld des Mini-Manuals übernimmt Seiten und Makro-Namen; später ein Kachel-Ziel „ATEM“ in der OSC-Steuerung, damit Companion und Stream Deck über OSC mitschalten und SuperSource-Layouts abrufen |

## Große Vorhaben mit eigenem Entwurf

Vier Vorhaben sind zu groß für ein Paket. Ihr Entwurf – Aufbau, Messwerte, Festlegungen,
Stolpersteine – steht je in einem eigenen Dokument; hier steht, was davon offen ist. Vor jeder
Phase den Entwurf und den genannten Skill lesen.

### AT – ATEM-Steuerung

Entwurf: [PLAN-ATEM.md](PLAN-ATEM.md), Skill `atem-steuerung`. **Gebaut:** Dienst, Simulator
(Probebetrieb), Verbinden und die Seiten Mischen, Keyer, Makros, Medien und AUX als Pult (Phasen 1
und 2); die Probe ohne Mischer (Installer auf drei Systemen, Schein-Mischer im E2E). Die Seite
„Mischen“ lief am ATEM Mini Extreme. Offen:

| Paket | Inhalt | Fertig, wenn | Braucht |
| ----- | ------ | ------------ | ------- |
| **AT0** | Rest der Probe am Gerät: Verbinden aus dem Installer unter Windows und macOS; Messungen zur Animation (Länge einer Makro-Pause bei 25p und 50p, wirken mehrere Box-Befehle im selben Bild, wie viele Schritte fasst ein Makro, Dauer des Hochladens, direkte Befehle je Bild); USB-Ausgang des Extreme als Kamera im Fenster samt Bus und Verzögerung | der Installer verbindet sich unter Windows und macOS (sonst Entscheidung: `disableMultithreaded`, Abhängigkeit ersetzen oder eigener, kleiner Protokoll-Client); der Weg der Animation steht fest | Mischer |
| **AT3** | SuperSource: Seite mit Boxen, Quellen, Beschnitt, Art und Layouts, Abschnitt in der Projektdatei | Layout anlegen, abrufen, in anderem Projekt laden; Abnahme am Mischer | – |
| **AT4** | Animation: Schritte je Bild, Kurven, Makro und direktes Senden, Abbruch | ein Wechsel läuft bei 25p und 50p ohne Sprung und endet exakt im Ziel, belegt an einer Aufnahme | AT0, AT3, Entscheidung 9 |
| **AT5** | Multiview: Kamera-Gerät wählen, USB-Ausgang umschalten, Bild mit Raster, Tally, Klick schaltet, eigenes Fenster, Ansicht ohne Bild | das Bild steht im Werkzeug, die Fenster treffen bei jeder Aufteilung; Abnahme am Mischer | AT0 – hängt sonst nur an der Seite „Mischen“ und lässt sich vorziehen |
| **AT6** | Ton: Master und Eingänge, Pegel, Stream und Aufzeichnung | beide Ton-Welten (klassisch, Fairlight) laufen, mindestens im Simulator | – |
| **AT7** | Eigene Seiten auf dem Raster der OSC-Steuerung, Abschnitt in der Projektdatei | Seite anlegen, speichern, in anderem Projekt laden | – |
| **AT8** | Handy: Steuerseite, Fernsteuer-App | das Tablet schaltet, ohne PIN geht nichts | S1 |
| **AT9** | Pult für große Mischer und Finger: Bänke (heute brechen die Reihen um), größere Reiter für Touch | – | bei Bedarf |

- **Die Abnahmen am Mischer** für das Gebaute stehen unter
  [Abnahmen am Gerät](#abnahmen-am-gerät); Rückmeldungen daraus gehören in einen neuen Branch ab
  `main`.
- **Bedienung besprechen, nicht eigenmächtig umbauen** (Wunsch von Matthias, 1. November 2026):
  erst den Entwurf zeigen, bauen nach Zustimmung.
- **Später:** Animation auch für DVE-Keyer (für Mischer ohne SuperSource; dort gibt es zudem die
  eingebauten Fly-Keys), Fensterbelegung des Multiview ändern, HyperDeck, mehrere Mischer
  gleichzeitig, Kamerasteuerung, automatisches Umschalten nach Tonpegel.

### MM – Mini-Manual

Entwurf: [PLAN-MINI-MANUAL.md](PLAN-MINI-MANUAL.md), Skills `projektdatei`, `kabelverlauf`,
`anleitung-inhalte`. **Gebaut:** Projektordner und Projektdatei, das Werkzeug mit Handbuch,
Kurzkarte und Handy-Fassung, Online-Ablage, mehrere Wände, Kabelverlauf mit Prozessor, Strom und
Glasfaser, Tastenfeld-Editor und die Übernahme aus Jingle-Player, OSC-Steuerung und Video-Player
(Phasen 0 bis 2b und der größte Teil von Phase 3). Offen:

| Paket | Inhalt | Fertig, wenn | Braucht |
| ----- | ------ | ------------ | ------- |
| **MM3** | Importe für Bedienfelder, je Format ein Pull Request: OBS-Szenensammlung (am einfachsten – eine Beispieldatei liegt im Ordner `Beispiele/`), Companion, Stream-Deck-Profil. Mit dem ersten Import der Skill „fremdformat-import“ (anonymisierte Beispieldateien als Fixtures, Größen- und ZIP-Grenzen, tolerant lesen, nichts ausführen, Zugangsdaten verwerfen) | Bedienfeld- und Szenenseiten ohne Abtippen; je Format ein Test mit Beispieldatei | Beispieldateien (Entscheidung 12) |
| **MM4** | Weitere Quellen: MadMapper live über OSCQuery (erst testen, ob Namen von Timelines und Szenen im Baum stehen), MadMapper-Datei nur nach Prüfung echter Dateien, NovaLCT nur bei Bedarf, OBS live, Resolume als Ausblick | Cue- und Szenenlisten automatisch | Beispieldateien, MadMapper zum Testen |
| **MM5** | Team und Gesamtprojekt: Bausteinordner für Kollegen (geteilter Ordner, eine Datei je Baustein), Etiketten für Kabel und Geräte, „Event öffnen …“ am Startbildschirm (listet die Abschnitte einer Datei und bindet die gewählten Werkzeuge – eine Aktion, kein Zustand), Dateizuordnung `.mottul` (braucht `perMachine: true` im Installer) | ein Projekt für Planung, Material und Übergabe | F2 |
| **MM6** | Kleinigkeiten, je für sich: Foto-Speicher aufräumen (heute wächst er nur – etwa Fotos löschen, die seit 180 Tagen weder eingefügt noch geöffnet wurden und in keinem Arbeitsstand stehen); Logo als SVG (muss vorher bereinigt werden); eingebettete Schrift im PDF (heute Systemschriften, je Betriebssystem anders – im Probedruck prüfen); Drehregler und Touchleisten im Tastenfeld-Editor (stehen vorerst in der Notiz); Vorschaubilder der Clips bei der Übernahme aus dem Video-Player | – | – |

- **Laufend:** weitere Fehlerfälle aus der Praxis in die Bibliothek (Skill `anleitung-inhalte`).
- **Im Betrieb nachsehen** (halten nichts auf): Redundanz-Paare 5 → 6 und 7 → 8 am Tessera S8;
  Empfangskarte und Prozessor des rX3ioBF – beides unter
  [Abnahmen am Gerät](#abnahmen-am-gerät).
- **Die Oberfläche** (Formular und Vorschau) ist Paket W5.

### VG – Video-Generator

Entwurf: [PLAN-VIDEO-GENERATOR.md](PLAN-VIDEO-GENERATOR.md) mit den geprüften ffmpeg-Befehlen,
Messwerten und Stolpersteinen; Skills `ffmpeg-labor`, `konvertierungs-kern`. **Gebaut:** Phasen 0
bis 2 – Storyboard, Übergänge, Ken Burns, nahtlose Schleife, Musik, Live-Vorschau und „Vorschau
rechnen“. Offen:

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **VG3** | Nach Bedarf, je für sich: Titel- und Texttafeln (im Renderer gezeichnet → PNG → Standbild-Element, wie der Testbild-Export), eingebackenes Logo (`overlay`, PNG mit Alpha), Farbkorrektur/LUT (`lut3d`), benannte Projekt-Vorlagen, Transparenz (HAP Alpha, ProRes 4444) | je M | – |
| **VG4** | Zwei offene Messungen: die 4:4:4-Zwischenstufe für ProRes- und HAP-Ziele (gemessen ist nur `yuv420p`) und der Neustart des Players an der Naht einer nahtlosen Schleife | S–M | erst messen |

- **Später:** Schnitt auf den Takt der Musik, „ein Video je Ordner“.

### ST – Stream fürs Heimnetz (Heimkino-Box)

Entwurf: „Live-Bild von der Mottulbox auf die Heimkino-Box“ – er liegt im Heimkino-Projekt
(PLAN-STREAM.md im Ordner project_MI), weil er Sender und Empfänger umfasst; die Stufen dort
gelten. Skills `ffmpeg-labor` (Messungen zu Bild- und Ton-Zeit), `electron-e2e` (`stream.mjs`).
**Gebaut:** Stufe 1 (Stream vom Stage-Timer, #243), die Hänger daraus behoben (#245), Stufe 2
(Video-Player mit Ton, Erfassung mit NDI geteilt, #246), Ton und Bild auch am Mac zusammen (#248:
der Sender misst laufend, wie viel später das Bild in den Strom kommt – Phase der Anzeige im
Spiegel, Weg zum paint, Raster von ffmpeg – und legt den Ton so viel später), auch unter Last
(#249: zu früh gemeldete Renderzeiten werden nicht mehr zum Anker des Tons, ein neuer Weg rückt
den Ton nur um die Änderung, vom Spiegel gelten nur Sprünge, die Bilder gehen über TCP statt
stdin), NDI und Stream in voller Größe auch auf kleinem Bildschirm (#251: Electron begrenzte das
unsichtbare Fenster auf die Arbeitsfläche, 1920 × 1080 kam als 1920 × 1032), und der Stream
zählt im Protokoll, wie oft der main stockt (#253: „main-Prozess stockte“ – „Bild spät an
ffmpeg“ sah das nicht). Offen für die Mottulbox:

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **ST4** | Ankündigen per mDNS (Dienst _mottulbox._tcp, TXT: Name, Pfad /live.ts, Werkzeug), Feld „Name“ im Bereich „Stream fürs Heimnetz“; abmelden beim Stoppen und Beenden | M | Stufe 3 im Heimkino-Projekt (Empfang mit Adresse von Hand) |
| **ST5** | Doku für Anwender (Seite oder Abschnitt zum Stream, Eintrag im README) | S | ST4 |
| **ST6** | Entwurf: [PLAN-BILDZEIT.md](PLAN-BILDZEIT.md) (Messung abgeschlossen in #250, Empfehlung: der Spiegel zeichnet Video und Kennung selbst). **Entschieden wird nach der Abnahme am Mac** (Matthias, 22.11.2026): Stockt der main dort so wie auf dem macOS-Runner? Das zeigt seit #253 die Protokollzeile „main-Prozess stockte“ ([Abnahmen am Gerät](#abnahmen-am-gerät)). Bilder mit Zeitstempeln aus dem Spiegel statt aus dem main. Heute stempelt ffmpeg ein Bild beim Lesen; stockt der main-Prozess, kommt das paint zu spät, und das Bild liegt so viel zu spät im Strom (macOS-Runner, #249: paint bis 200 ms nach der Anzeige im Spiegel, Blitz −92 ms; der Ton ist davon frei, er bekommt seine Zeit im Spiegel). Bauen: ffmpeg zählt die Bilder (`setpts` wie `asetpts` beim Ton), der Sender legt jedes Bild nach seiner Anzeigezeit in den Takt und füllt Lücken; Hänger, Neustart und Standbild wie heute. Bis dahin ist der macOS-Lauf der CI im Schritt „Ton lippensynchron“ wackelig. Abnahme: macOS-Job mehrmals neu gestartet grün, Laufnummern im PR | L | Abnahme am Mac |

- **Offene Frage aus dem Entwurf:** nur Video-Player und Stage-Timer – oder später auch
  Testbildgenerator und die Vorschau des Video-Generators?

## G – Neue Werkzeuge

Steckbriefe, keine Aufträge – außer G14, das als Paket mit Skizze ausgearbeitet ist (unter der
Tabelle). Jedes andere Werkzeug bekommt vor der Umsetzung einen eigenen Entwurf
(`docs/PLAN-<NAME>.md`) und folgt dem Skill `neues-werkzeug`. Geordnet nach Nutzen je Aufwand.
Neue Werkzeuge entstehen gleich nach dem [Leitbild](#leitbild-zwei-muster): kleine nach Muster 2
und auch in der PWA, große mit mehreren Bereichen nach Muster 1.

| Nr. | Werkzeug | Wozu | Baut auf | Größe |
| --- | -------- | ---- | -------- | ----- |
| **G1** | **Betrachtungsabstand und Schriftgröße** | Ab welchem Abstand sieht man die Pixel, wie groß muss Schrift auf Wand oder Leinwand sein | Rechner-Bausteine, Daten der LED-Module; auch in der PWA | S–M |
| **G2** | **IP- und Subnetz-Rechner** | Netz, Maske, Bereich für Dante, NDI, AV-over-IP | Rechner-Bausteine; passt zum Netzwerk-Scanner | S–M |
| **G3** | **Show-Check für den Rechner** | Ampel vor der Show: Netzteil, Energieplan, Benachrichtigungen, Monitore und Skalierung, freier Speicher, Audiogeräte, GPU-Encoder | Ampel-Muster der Medien-Info, Encoder-Erkennung | M |
| **G4** | **Cue-Liste** | Ein „Go“ löst nacheinander aus: Clip im Player, Jingle, OSC-Befehl, ATEM-Makro, Timer-Start – macht aus der Werkzeugkiste eine Show-Steuerung | Befehle aller Werkzeuge im main; eigener Abschnitt in der `.mottul` | L |
| **G5** | **Teleprompter** | Lauftext auf dem Referentenmonitor | Ausgabefenster und Fernsteuerung des Stage-Timers | M |
| **G6** | **Art-Net/sACN-Tester** | DMX übers Netz senden, Geräte finden | UDP wie OSC; DMX-Dip-Schalter | M–L |
| **G7** | **Bauchbinden** | Name und Titel einblenden – per NDI mit Transparenz oder als Key für den ATEM | NDI-Sender, ATEM-Steuerung | L |
| **G8** | **PTZ-Steuerung** | Kameras per VISCA over IP: Presets, Schwenk, Zoom | Netzwerk-Scanner erkennt PTZ-Kameras schon | L |
| **G9** | **Patchliste und Stageplot** | Kanalliste und Bühnenplan als PDF | Druck-Bausteine, Projektdatei | L |
| **G10** | **LTC-Generator und -Leser** | Timecode als Ton ausgeben und mitlesen | Testton, Timecode-Rechner | M–L |
| **G11** | **Weitere Rechner** | Spannungsabfall und Kabelquerschnitt (an die Stromlast angedockt), Edge-Blend (Beamer-Softedge), Video-Datenrate und Dateigröße, Gel-/Farbfilter (Lee ↔ Rosco ↔ RGB), Funkfrequenz-Planer, Sonnenstand und Dämmerung für Open-Air | Rechner-Bausteine; auch in der PWA | je S–M |
| **G12** | **DMX-Universum-Planer** | Automatische Adressvergabe, Kollisions-Check | DMX-Dip-Schalter; zusammen mit G6 | M |
| **G13** | **Manuals am Tablet oder Handy** | Handbücher als eigene App (z. B. Capacitor); Konverter und Testbilder bleiben am Desktop | Manuals-Bibliothek | L, Idee |
| **G14** | **Curving-Rechner (uS2+)** | Kreissegment und Vollkreis vor Ort am Handy rechnen und ansehen – als Paket ausgearbeitet, siehe unten | Rechenkern und Draufsicht des LED-Wall-Konfigurators; auch in der PWA | M |

### G14 – Curving-Rechner (uS2+) für App und Handy

![Curving-Rechner am Handy: Antwort, Draufsicht, Winkel je Modul, darunter Form, Vorgabe, Felder und die Liste der baubaren Stichhöhen; klein die Vorgabe Sehne und der Vollkreis](bilder/curving-rechner-handy.svg)

![Curving-Rechner im kleinen Fenster der App, 880 px breit: links Antwort und Draufsicht, rechts Eingaben und Liste](bilder/curving-rechner-fenster.svg)

**Wunsch** (Matthias, 28. November 2026): „dieses curving wäre als pwa app auch sehr hilfreich.
den ganzen konfigurator als app wäre overkill, aber das curving feature zum schnellen berechnen
vor Ort und einer Visualisierung stelle ich mir sehr fein vor.“

**Heute:** Curving für das uS2+ (0,5 m je Modul, Winkel im 2,5°-Raster, höchstens 45° je Modul)
gibt es nur im LED-Wall-Konfigurator – einem großen Werkzeug mit `api` und Projektdatei, also
nicht in der PWA. Eingestellt wird in der Schublade (`led-wall/Settings.tsx`: `CircleInputs`,
`SegmentInputs`, `ArcOptionList`), das Ergebnis steht im Reiter „Draufsicht“
(`led-wall/Curving.tsx`). Gerechnet wird ohne Electron: `led-wall/math.ts` hängt nur an
`./data` (`calcArc`, seit F18 `arcOptions`, `fitArcLength` und `sagInputFor`, dazu
`distributeAngles`, `measureFootprint`), `led-wall/topdown.ts` zeichnet die Draufsicht als
SVG-Text und hängt nur an `./math`, die Vollkreise stehen in `CIRCLE_TABLE`
(`led-wall/data.ts`).

**So** (Skizzen oben): ein neues kleines Werkzeug nach [Muster 2](#muster-2-kleines-werkzeug) –
eine Karte „Curving · uS2+“, in der App im eigenen Fenster und in der PWA (Skills
`neues-werkzeug`, `rechner-pwa`).

- **Antwort oben, fest:** Module und Gesamtwinkel groß, rechts der Radius; darunter Sehne,
  Stichhöhe und Fläche B × T der gebauten Form (mit Modultiefe, `measureFootprint`). Beim
  Vollkreis Winkel je Modul, Durchmesser und Umfang. Der Radius ist der des Kreises mit gleicher
  Bogenlänge und gleichem Gesamtwinkel; bei flachen Bögen stehen außen gerade Module (6 m bei
  0,25 m Stichhöhe: „3 × 0° · 5 × 2,5° · 4 × 0°“) – dort ist die Form kein Kreisbogen, das sagt
  das ⓘ am Radius.
- **Draufsicht in fester Höhe** (`topDownMarkup` mit `fill` und `maxHeightPx`): Tiefe Bögen
  werden schmaler, darunter verrutscht nichts. Sehne und Stichhöhe wie im Konfigurator. Die
  Winkel am Modul nur, wenn alle hineinpassen – bei 12 Modulen weder am Handy (25 px je Modul)
  noch im Fenster (29 px; in der Skizze stießen die „2,5°“ dort aneinander und an „h:“). Dafür
  eine neue Option in `topdown.ts`; ohne sie bleiben Konfigurator und PDF, wie sie sind.
- **Winkel je Modul** als eine Zeile, in Gruppen von links nach rechts („5 × 2,5° · 2 × 5° ·
  5 × 2,5°“): `distributeAngles` vergibt höchstens zwei Winkel in drei Gruppen, die Zeile bricht
  nicht um.
- **Unter dem Strich die Eingaben:** Form (Segment | Kreis) und Vorgabe (Sehne | Bogenlänge wie
  im Konfigurator seit F18, ab Werk Bogenlänge) als Knopfgruppen nebeneinander; Bogenlänge bzw.
  Sehne und Stichhöhe als zwei Felder nebeneinander. Über dem Feld „Stichhöhe“ steht die gebaute
  („→ 0,509 m“) – sichtbar auch beim Tippen, wenn die Tastatur die Antwort verdeckt. Bei
  Bogenlänge darunter die Liste aller baubaren Stichhöhen wie im Konfigurator (scrollt in sich,
  die markierte Zeile mittig, ein Tipp übernimmt sie über `sagInputFor`); bei Sehne keine Liste;
  beim Kreis statt der Felder die acht Vollkreise.
- **Ab Werk:** Bogenlänge 6 m, Stichhöhe 0,5 m – 12 Module, 35°, gebaut 0,509 m, Sehne 5,893 m,
  R 9,822 m, Fläche 5,89 × 0,58 m.
- **Am Handy ohne Scrollen** (393 × 710, sichtbar 657 px): Die Karte füllt die Höhe genau, die
  Draufsicht ist 96 px hoch, die Liste zeigt knapp vier Zeilen (28 px hoch für den Finger, im
  Fenster 24). Nach einer Änderung kommt „Zurücksetzen“ dazu, 48 px wie bei allen Rechnern.
- **Im Fenster der App** 880 px breit (Eintrag in `SMALL_TOOLS` wie Stromlast und RTA), dieselbe
  Karte in zwei Spalten: links Antwort, Draufsicht über die übrige Höhe und Winkel, rechts die
  Eingaben und die Liste mit acht Zeilen; rund 510 px hoch. Schmaler als 768 px eine Spalte wie
  am Handy.
- **Fehleingaben** rot (`NumField`); ohne gültige Stichhöhe (leer, 0, negativ, unlesbar) „–“ in
  der Antwort und keine Draufsicht, die Liste bleibt zum Wählen da; zu flach oder zu tief: gebaut
  wird die Form am Rand der Liste, über dem Feld „→ 1,910 m · tiefste“ – ein Alert schöbe die
  Karte nach unten.
- **Gemerkt** per `useCalcFields`: Form, Vorgabe, Breite, Stichhöhe und der gewählte Vollkreis;
  offline über den Service Worker wie alle Rechner.
- **Ein Kern, kein zweiter:** Der Rechner nimmt `math.ts`, `topdown.ts` und `data.ts` aus dem
  Ordner des Konfigurators. Die drei Dateien kommen als Einträge in `src/pwa/build/sources.ts`
  (wie `tools/types.ts`), oben in jeder ein Satz, dass sie auch in der PWA laufen (kein `api`).
  Was der Rechner selbst entscheidet – die Antwort je Form, die Gruppen der Winkel, `invalid` –,
  steht in einem eigenen Rechenkern neben der Komponente, mit Test.
- **Neues Werkzeug** (Skill `neues-werkzeug`): Kennung curving-calc, Name „Curving-Rechner“,
  Kategorie wie der Konfigurator; Einträge in `SMALL_TOOLS`, `tools/registry.ts` und
  `src/pwa/tools.ts`, Beschreibung im Manifest und in `src/pwa/index.html`, „Was ist neu“
  (`src/pwa/neuigkeiten.ts`), WERKZEUGE und README.

**Entschieden am 28. November 2026** (an der Skizze, siehe
[Entscheidungen](#entscheidungen)): so bauen; Formen Segment und Vollkreis – Builder und Squircle
bleiben im Konfigurator; nur das uS2+; keine Übergabe an den LED-Wall-Konfigurator, die kommt
erst mit V1.

**Abnahme:**

- Unit-Tests des Rechenkerns: ab Werk 12 Module, 35°, 0,509 m; Vorgabe Sehne wie `calcArc`
  (6 m und 1,5 m: 13 Module, 105°); Vollkreis aus `CIRCLE_TABLE`; Gruppen der Winkel, auch mit
  geraden Modulen außen; Stichhöhe leer, 0, negativ, unlesbar ergibt kein Ergebnis, lesbar und
  unbrauchbar steht in `invalid`; zu tief ergibt die tiefste Form. Dazu die Option in
  `topdown.ts`: bei schmalen Modulen fehlen alle Winkel, ohne Option ist das Markup gleich wie
  heute.
- E2E-Schritt in `e2e/layout.mjs` (kleine Werkzeuge): im Fenster mit 880 px zwei Spalten, die
  Antwort über dem ersten Feld; bei 393 px höchstens 657 px hoch, die Liste scrollt in sich; Tipp
  auf die Zeile 72,5° – Antwort 1,005 m, ihre Stichhöhe im Feld, es bleiben 12 Module; Vorgabe
  Sehne mit 6 m und 1,5 m – 13 Module; Kreis – R 0,955 m; 320 px ohne Querscrollen; am Ende
  `zuruecksetzen`.
- `npm run pwa:build` und `npx vitest run src/pwa`; in der PWA im Browser-Bereich bei 393 × 710
  mit grobem Zeiger: Die Seite scrollt nicht, die Liste schon (Skill `rechner-pwa`, „Prüfen“).
- Am Gerät (neue Zeile unter [Abnahmen am Gerät](#abnahmen-am-gerät)): Liste mit dem Finger
  scrollen und tippen, „→ 0,509 m“ über der Tastatur.

**Größe:** M. **Braucht:** F19 und B15 – sonst erbt der Rechner beides: mit Vorgabe Sehne bei
tiefen Bögen ein Modul zu wenig, in der Draufsicht Punkt statt Komma.

## S – Sicherheit und Auslieferung

Was die App heute schützt, steht in [SICHERHEIT.md](SICHERHEIT.md). Offen:

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **S1** | **PIN oder Token für die Fernsteuerungen** (optional): Sie sind ohne Passwort; Befehle werden geprüft, Uploads begrenzt, Websites abgewiesen – wer im selben Netz ist, kann aber steuern. Voraussetzung für die ATEM-Steuerung vom Handy (AT8) | M | – |
| **S2** | **CSP ohne `'unsafe-inline'`** für Skripte im Produktiv-Build; braucht eine eigene Dev-CSP, weil der Vite-Dev-Server eine Inline-Präambel lädt. (`'unsafe-eval'` ist bereits entfernt.) | M | – |
| **S3** | **App-Aktualisierung** (`electron-updater` über GitHub Releases): Electron mit Chromium und alle npm-Pakete kommen heute nur mit einem neuen Installer – selbst aktuell halten sich nur ffmpeg und yt-dlp. Seit S5 (28. November 2026) meldet die App eine neue Version und führt zur Seite des Release; offen ist das direkte Aktualisieren (laden, beim Beenden installieren – nie neu starten, solange etwas läuft). Die Installer baut die CI schon und legt sie bei einem Tag `v*` als GitHub Release ab („Installer bauen“); `electron-updater` braucht dort zusätzlich die `latest*.yml` und `.blockmap`-Dateien. Windows warnt ohne Signatur beim Installieren, macOS geht nur mit einem Apple-Entwicklerzertifikat | L | – |
| **S4** | **NDI im Installer:** Die Lizenz erlaubt die Weitergabe mit Auflagen, die die App noch nicht erfüllt – siehe [NDI.md](NDI.md) | M | S3 |

## E – Aufräumen und Qualität

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **E1** | Große Komponenten teilen | M je Datei | – |
| **E2** | `shared/types.ts` nach Bereichen teilen | M | – |
| **E3** | Lint mit Typwissen, E2E-Skripte linten | M | – |
| **E4** | Werkzeug-Stände als Dateien statt Local Storage | L | eigener Entwurf nötig |
| **E5** | ffmpeg mit niedriger Priorität, solange eine Ausgabe läuft | M | erst messen |
| **E6** | Kleinkram: Beispiele-Ordner, Prüfung der Werkzeug-Zahl in der Doku | S | Entscheidungen 7 und 8 |
| **E7** | Tests für Player-Zustand, yt-dlp und Fernsteuer-Parser | M | – |
| **E8** | Komponententests möglich machen | M | – |
| **E9** | Handy-Steuerseiten als echte Dateien | L | eigener Entwurf nötig |
| **E10** | Menü-Baustein in LED-Wall-, Datei- und Handy-Menü | S | – |

### E1 – Große Komponenten teilen

Fünf Dateien tragen zu viel in einer Komponente: `VideoConverter.tsx` (1106 Zeilen, 6
Funktionen), `MediaInfo.tsx` (1008), `led-wall/Settings.tsx` (921),
`video-generator/Inspector.tsx` (915), `StageTimer.tsx` (837). Vorbild ist `VideoPlayer.tsx`,
das so von 1.765 auf unter 300 Zeilen kam; `Rta.tsx` ist erledigt (siehe
[Erledigt](#erledigt--nicht-neu-planen)).

**So:** Skill `aufraeumen` (Helfer `teilen.mjs`, Pixelvergleich `pixel.mjs`): je Datei ein Pull
Request, **ohne sichtbare Änderung** – das E2E des Werkzeugs und der Pixelvergleich vor und
nach dem Umbau sind die Abnahme. `StageTimer.tsx` erst nach dem Umbau auf die Arbeitsfläche
(Paket W2) – sonst wird zweimal umgebaut.

### E2 – `shared/types.ts` nach Bereichen teilen

1985 Zeilen, 199 Exporte. Je Bereich eine Datei (Player, Timer, Konvertierung, Video-Generator,
OSC, ATEM, Netzwerk, Einstellungen …) in einem neuen Ordner unter `src/shared/`; `types.ts`
bleibt als Sammel-Export, damit kein Import brechen muss. `AppSettings` und `DEFAULT_SETTINGS`
kommen zuletzt. Skill `aufraeumen` (`move.mjs` rechnet Importe neu). Abnahme: Typecheck und
Tests unverändert grün; die gebaute `index.js` des main-Prozesses (unter out/main) ist vor und
nach dem Umbau gleich bis auf Namen.

### E3 – Lint mit Typwissen, E2E-Skripte linten

**Heute:** `eslint.config.mjs` lintet bewusst ohne Typen (schnell). Damit fehlt
`no-floating-promises` – gerade bei IPC nützlich, wo ein vergessenes `await` oder `void` einen
Fehler verschluckt. `e2e/` (rund 9.000 Zeilen) und `scripts/` sind vom Lint ausgenommen.

**So:** Zuerst messen: Laufzeit und Zahl der Funde mit `no-floating-promises` und
`no-misused-promises` für `src/`. Bleibt der Lauf unter etwa 30 Sekunden, die beiden Regeln als
Fehler aufnehmen und die Funde beheben (kein pauschales Abschalten). `e2e/` und `scripts/` mit
den Grundregeln für JavaScript linten (ungenutzte Variablen, nicht definierte Namen).

### E4 – Werkzeug-Stände als Dateien statt Local Storage

**Heute:** OSC-Projekte, Packlisten, Jingle-Belegung, Anleitungen und Planungen ohne Datei
liegen in Chromiums `Local Storage/` im Benutzerordner. Das ist der einzige Speicherort ohne
Wiederherstellung – `settings.json` und `library.db` werden bei einem Defekt gesichert und neu
angelegt, dieser nicht – und er ist für alle Werkzeuge zusammen begrenzt.

**Größe L, eigener Entwurf nötig.** Richtung: je Store eine Datei im Benutzerordner, geschrieben
vom main (atomar wie `settings.json`, mit Sicherung des vorigen Stands), der Renderer spricht
über einen Kanal statt über `localStorage`; Umzug der vorhandenen Stände beim ersten Start. Zu
klären: Abgleich zwischen Fenstern (heute über das `storage`-Ereignis), die Rechner-PWA (hat
keinen main), Tests. Etwas Druck nimmt schon heraus, dass ein gescheitertes Speichern seit
November 2026 gemeldet wird und der Stand bis zum Schließen erhalten bleibt
(`setStorageErrorHandler` in `persistStorage.ts`); F1 nimmt weiteren.

### E5 – ffmpeg mit niedriger Priorität, solange eine Ausgabe läuft

**Idee:** Ein Import oder eine Konvertierung während der Show konkurriert mit der Wiedergabe um
die Rechenzeit. ffmpeg könnte mit niedrigerer Priorität laufen, solange eine Ausgabe oder NDI
aktiv ist (`os.setPriority` auf den Prozess in `runFfmpeg.ts`).

**Erst messen** (Skill `ffmpeg-labor`): Ruckelt die Wiedergabe heute überhaupt, wenn nebenher
vier Importe laufen – und wird es mit niedriger Priorität besser? Ohne messbaren Gewinn
entfällt das Paket. Mit Gewinn: der Schalter „Ausgabe läuft“ kommt als Rückruf in den Läufer,
nicht per Import aus `beenden/laufend.ts` (Kreis in den Importen).

### E6 – Kleinkram

- **Ordner `Beispiele/`** (liegt unversioniert im Projekt, `npm run format:check` scheitert
  lokal daran): in `.gitignore` und `.prettierignore` eintragen – oder einchecken und
  formatieren (Entscheidung 7).
- **Zahl der Werkzeuge:** Seit dem Testtongenerator (13. November 2026) nennen `README.md` und
  `docs/WERKZEUGE.md` die richtige Zahl (27). Offen: `scripts/check-doc-refs.mjs` um eine
  Prüfung ergänzen – die Zahl vor „Werkzeuge“ in beiden Dateien gleicht der Zahl der Einträge
  in `tools/registry.ts`, sonst läuft sie beim nächsten Werkzeug wieder auseinander.
- **Liegengebliebener Worktree:** Seit #243 liegt der Worktree von Stufe 1 des Streams unter
  .claude/worktrees/stream-stufe1 (ohne Branch, Stand ist in main). Sein `node_modules` ist eine
  Verknüpfung (Junction) auf das `node_modules` des Projektordners – vor dem Entfernen erst die
  Verknüpfung mit `cmd /c rmdir` lösen, sonst kann das Löschen den gemeinsamen Ordner treffen.
  Der Worktree von Electron 45 ist entfernt (Entscheidung 8).
- **Startbildschirm, Video-Player:** Die Kachel zeigt „Ausgabe“ beim Ausgabefenster und seit
  Stufe 2 des Streams auch beim Stream, aber nicht bei NDI (der Stage-Timer schon). Wie dort
  `ndiActive` in den Player-Zustand (`playerState.ts`, `useToolActivity.ts`). Gefunden am
  21. November 2026.
- **Startbildschirm, kleine Kacheln:** Namen sind auch zweizeilig abgeschnitten, bei 1366 × 768
  „DMX-Dip-Schalter“, „Projektionsverhältnis“, „Stromlast & Absicherung“, „Audio-Delay & SPL“
  und „RTA (Echtzeit-Analysator)“. Neben Symbol, Platz für den Stern (`pr-7`) und dem
  Fenster-Zeichen der kleinen Werkzeuge bleiben dem Namen rund 60 px (`ToolCard.tsx`). Mittlere
  und große Kacheln sind seit B6 ganz lesbar. Gefunden in B6 am 24. November 2026.
- **Video-Generator, Storyboard: Die Einfüge-Markierung flackert beim Ziehen.** Hält man eine
  Kachel über einer anderen, springt der Balken bei jedem `dragover` zwischen „vor dieser Kachel“
  und „am Ende“ (gemessen über Kachel 3: 12 zu 13 Proben), weil Kachel und Liste beide `over`
  aufrufen (`Storyboard.tsx`) – die Liste überschreibt die Kachel. Eingefügt wird trotzdem an der
  richtigen Stelle. Abhilfe wie beim Loslassen seit W1: `over` tut nichts, wenn ein inneres Ziel
  das Ereignis schon genommen hat (`defaultPrevented`); E2E mit echtem Zug über `page.mouse`.
  Älter als W1, gefunden dort am 26. November 2026.

### E7 – Tests für Player-Zustand, yt-dlp und Fernsteuer-Parser

Drei Stellen mit Lücken: `playerState` hat seit P6 einen Test für die Plätze in der Playlist, seit
P7 auch für den gewürfelten Platz bei Zufall, seit P8 für ✕ am laufenden Eintrag
(`playerState.test.ts`, Bibliothek und Einstellungen per `vi.mock`, Zufall per
`vi.spyOn(Math, 'random')`) – darauf aufbauen für die
Wiedergabe (`next`, `prev`, `ended` mit Loop und Zufall), `replace` und die Einstellungs-Befehle;
dazu die yt-dlp-Argumente und -Ausgabezeilen sowie die Parser der Fernsteuerungen (Body, OSC- und
Jingle-Befehle, Upload). Je Stelle ein Pull Request, ohne Änderung am Verhalten.

### E8 – Komponententests möglich machen

Vitest sammelt Dateien mit der Endung „.test.tsx“ schon ein, sie laufen aber ohne DOM. jsdom und
@testing-library ergänzen (Skill `abhaengigkeiten`: Pakete mit 7 Tagen Abstand), ein erster Test
für einen Baustein aus `tools/_calc/ui.tsx` als Vorbild – naheliegend `NumField` (rot bei
Fehleingabe, `invalid`, `signed` und `digits` → `inputMode`) und `Readout` mit `tone`, die seit
K2 und K3 nur E2E-Schritte (`aria-invalid` und `inputmode` in einzelnen Rechnern) und ein
Wegwerf-Vergleich des HTML prüfen. Danach lassen sich Bausteine wie `FoldCard` und `Segmented` ohne E2E prüfen.

### E9 – Handy-Steuerseiten als echte Dateien

Die Steuerseiten der Fernsteuerungen sind rund 1.200 Zeilen HTML, CSS und JavaScript in
Template-Strings – ungelintet und ohne Typen. Ziel: echte Build-Artefakte bzw. `?raw`-Importe, die
Lint und Prettier sehen. Größe L, eigener Entwurf nötig (Skill `fernsteuerung-seite`: alte
TV-Browser, relative API-Pfade, Einbindung in die Fernsteuer-App).

### E10 – Menü-Baustein in LED-Wall-, Datei- und Handy-Menü

`WallMenu.tsx` und `ProjectFileMenu.tsx` bauen je ein eigenes Aufklappmenü, das Menü „Handy“ des
Mini-Manuals (`mini-manual/ui/HandyMenu.tsx`) leiht sich `useMenu` und `MenuItem` aus dem
Datei-Menü. Seit P4 gibt es den Baustein (`components/ui/menu.tsx`: `Menu`, `MenuItem` mit
`checked`, `shortcut` und `title`, `MenuSeparator`, `MenuLabel`): alle drei darauf umstellen,
`useMenu` und das alte `MenuItem` entfallen – ohne sichtbare Änderung bis auf die Tastatur (der
Baustein setzt den Fokus in die Liste, ↑/↓ wandern). Vorbild für einen Knopf mit Text und Pfeil:
„Importieren“ in `video-player/Library.tsx` (seit P5; dort `variant="secondary"`, in der Leiste
bleibt `outline`). `e2e/projektdatei.mjs`, `e2e/kabelverlauf.mjs` und `e2e/mini-manual.mjs`
bleiben grün.

## U – Upgrades

Große Umstiege sind eigene Vorhaben und in `.github/dependabot.yml` als Hauptversion ausgenommen
(Skill `abhaengigkeiten`).

| Paket | Inhalt |
| ----- | ------ |
| **U1** | **React 18 → 19** – mechanisch: 160× globales `JSX.Element` → `React.JSX.Element` |
| **U2** | **Tailwind 3 → 4** – eigene Tokens und die `light:`-Variante auf `@theme`/`@custom-variant` umstellen; postcss und autoprefixer entfallen |
| **U3** | **lucide-react 0.577 → 1.x** – Icon-Umbenennungen prüfen |

**Beobachten:** Vite 8 (electron-vite 6 kann es schon; offen sind @vitejs/plugin-react und
vitest), TypeScript 7 („tsgo“).

## H – Skills und Einstellungen für die Arbeit mit Claude

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **H1** | Veraltete Skill-Beschreibungen | S | – |
| **H2** | Lange Skills teilen | M | – |
| **H3** | Fehlende Skills (`rechner-pwa` gibt es seit 13.11.) | S je Skill | – |
| **H4** | Versionierte Claude-Einstellungen, Prettier-Hook | S | – |

### H1 – Veraltete Skill-Beschreibungen

Die Beschreibung im Kopf entscheidet, ob ein Skill greift. Drei sind überholt:

- `neues-werkzeug`: nennt „den geplanten Video-Generator“ – es gibt ihn. Neu: „… (großes
  Werkzeug oder Rechner im eigenen Fenster).“
- `konvertierungs-kern`: „später Video-Generator“ – er nutzt den Kern längst. Neu: „(Video-
  Konverter, Player-Import, Video-Generator, Testbild-Export)“.
- `projektdatei`: „geplant Anleitung und Packliste“ – die Anleitung hat ihren Abschnitt. Neu:
  „(LED-Wall und Mini-Manual haben es, geplant Packliste)“.

### H2 – Lange Skills teilen

`review-checkliste` (rund 370 Zeilen), `electron-e2e` (rund 330) und Schritt 4 von
`neues-werkzeug` laden bei jedem Aufruf ganz. Je Skill: die `SKILL.md` auf Ablauf und
Inhaltsverzeichnis kürzen, die Sammlungen in Nachschlage-Dateien im selben Ordner legen, die
nur bei Bedarf gelesen werden (bei `review-checkliste` je Thema eine, bei `neues-werkzeug`
Drucken, Zeichnen auf Canvas, Rechner). Abnahme: `npm run check:refs`, und jede Lehre steht
noch genau einmal da.

### H3 – Fehlende Skills

Je Skill ein kleiner Pull Request, am besten dann, wenn das Thema das nächste Mal anfällt:

- **`oberflaeche`** – Änderungen an bestehenden Werkzeugen: die sieben Regeln und die beiden
  Muster aus dem [Leitbild](#leitbild-zwei-muster), dazu Tokens, `Alert` und `STATUS`, `Select`,
  Kontrast im hellen Design, Leerzustände. Am besten mit dem ersten W-Paket.
- **„fremdformat-import“** – Importer für fremde Dateien, mit dem ersten Import des Mini-Manuals
  (MM3).
- **`ausgabe-ndi`** – Ausgabefenster und NDI-Sender: Starten und Stoppen mit Zähler, was ein
  Fenster im Hintergrund nicht bekommt, Wachhalten.
- **`fehlersuche-log`** – das Protokoll lesen: wo es liegt, welche Zeilen was bedeuten,
  typische Muster in der gepackten App.

### H4 – Versionierte Claude-Einstellungen, Prettier-Hook

**Heute:** Es gibt nur eine unversionierte Datei „settings.local“ im Ordner `.claude` mit
Einmal-Freigaben voller alter Pfade. Jede neue Sitzung fragt für die Standardbefehle wieder
nach.

**So** (mit dem Skill `update-config`, der das Format kennt): eine versionierte Datei
„settings“ im Ordner `.claude` mit Freigaben für die Befehle aus `CLAUDE.md` (Lint, Typecheck,
Tests, `check:*`, Prettier auf einzelne Dateien, `node e2e/run.mjs`, Git lesend, `gh pr` und
`gh run`) und einem Hook, der nach jeder Bearbeitung Prettier auf die geänderte Datei laufen
lässt (nur `ts`, `tsx`, `mjs`, `json`, `css` – Markdown ist ausgenommen). Die lokalen
Einmal-Freigaben aufräumen.

## Abnahmen am Gerät

Was kein Test kann und nur Matthias mit dem Gerät prüfen kann. Ergebnisse gehören in
`docs/WERKZEUGE.md` und in den genannten Skill – auch, was nicht geht. Fehler daraus werden ein
neues Paket in diesem Plan.

**Video-Player** (nach P1 bis P3, wieder nach P4 und P5): ein echtes Video mit Ton abspielen, die
Ausgabe auf einem zweiten Monitor öffnen, im laufenden Betrieb umsortieren – am Griff ziehen,
auch den laufenden Eintrag, und mit den Pfeil-Knöpfen per Tastatur – und zwischen gespeicherten
Playlists wechseln: ohne Ruckeln und ohne Idle-Bild dazwischen. Das E2E prüft das nur an der
Vorschau im Fenster (dasselbe Medium läuft weiter, wird nicht neu gestartet), nicht an der
Ausgabe auf dem Monitor. Seit P5 dazu: echte Dateien und einen Ordner aus Explorer bzw. Finder
auf die Bibliothek ziehen – auch auf den Kopf und die Suche –, der gestrichelte Rahmen kommt und
geht ohne Flackern, beim Verlassen und nach dem Loslassen ist er weg, der Import startet. Das E2E
stellt nur die Ereignisse nach (Playwright kann keine Dateien des Systems ziehen).

**Testtongenerator und RTA am Handy** (Skill `rechner-pwa`) – mit der veröffentlichten PWA oder
`npm run pwa:preview` im LAN (dort ohne HTTPS: kein Wachhalten, kein Offline):

- **iPhone, als App installiert:** Der Testton startet nach einem Tipp; hörbar auch bei
  umgelegtem Stummschalter (ab iOS 17); der Bildschirm bleibt an (in der installierten App ab iOS
  18.4); App wechseln und zurück – der Knopf zeigt „Ton starten“, ein Hinweis sagt warum; danach
  misst der RTA wieder (das Mikrofon geht).
- **Android (Chrome):** dasselbe; dazu, ob das Metronom bei gesperrtem Bildschirm sauber läuft
  oder anhält – beides ist in Ordnung, solange die Anzeige stimmt.
- **Beide:** Metronom mit „Tippen“; Knopfgruppen ohne Querscrollen; der Testtongenerator passt
  ohne Scrollen; im RTA Karten auf- und zuklappen – der Zustand bleibt gemerkt. ⓘ antippen –
  Blase da; daneben tippen – weg; scrollen – sie läuft mit.
- **Seit K3:** Timecode nur mit Ziffern eintippen – die drei Timecode-Felder öffnen die
  Zifferntastatur (`digits`, `inputMode="numeric"`), „1020312“ ergibt 01:02:03:12. Zeigt sie am
  iPhone und unter Android wirklich nur Ziffern, und geht das Tippen ohne Doppelpunkt flüssig?
  −5 °C im Audio-Delay: „Temperatur“ hat `signed` (die volle Tastatur, `inputMode="text"` statt
  `decimal`, weil die Dezimaltastatur des iPhones kein Minus hat). Ist das Minus am iPhone ohne
  Suchen zu erreichen, und taugt die Tastatur auch unter Android? Wenn nicht, bekommt `NumField`
  statt der vollen Tastatur einen Knopf „±“ am Feld (neues Paket).
- **Seit K5, Stromlast (Pilot, Vorbild für K6):** Am Handy ist ab Werk nur „Last“ offen,
  „Geräte pro Stromkreis“ zeigt zugeklappt „7 Geräte je Kreis“ – passt die Seite ohne Scrollen?
  Aufklappen und in „Leistung je Gerät“ tippen: Bleibt die Antwort „Max. Geräte“ über der
  Tastatur sichtbar? Anschluss, Absicherung und Auslastung per Knopf, App schließen und wieder
  öffnen – die aufgeklappte Karte ist noch offen. Am Rechner im breiten Fenster: beide Karten
  offen nebeneinander.
- **Seit K6, Rigging, Kameraobjektiv, Timecode, Beamer-Lumen, Audio-Delay und
  Projektionsverhältnis:** wie die Stromlast – am Handy ist ab Werk nur die Frage offen (beim
  Kameraobjektiv „Motiv & Bildausschnitt“; „Kamera & Objektiv“ ist zu und zeigt „Vollformat ·
  200 mm“), die zweite Karte zeigt zugeklappt ihre Antwort („TR 1,6 · 8 m“). Passt jede Seite ohne Scrollen? Aufklappen und tippen: Bleibt
  die Antwort über der Tastatur sichtbar? Telekonverter, Framerate, Umgebungslicht,
  Seitenverhältnis (Projektionsverhältnis) und die Einstellungen in den Karten des RTA per Knopf –
  sind die zehn Framerates auf dem Handy lesbar und gut zu treffen?
- **Seit K4, alle Rechner:** Werte eintippen, die Web-App ganz schließen (aus der Übersicht der
  offenen Apps wischen) und wieder öffnen – stehen die Werte noch da? „Zurücksetzen“ unter den
  Karten holt die Beispielwerte und verschwindet.
- **Seit K8 und K11, iPhone als App installiert (iOS 26):** Die Kopfzeile steht ganz unter dem
  Verlauf der Statusleiste – das passt (Bildschirmfoto vom iPhone eines Kollegen, 27. November
  2026, iOS-Version unbekannt; der Zuschlag von 1rem in `src/pwa/pwa.css` bleibt). Offen: Meldet
  sich „Neue Version bereit“, lässt sich „Neu laden“ antippen, und danach steht unten auf der
  Startseite eine neue Version? „Was ist neu“ zeigt die Einträge; der Punkt an „Was ist neu?“
  kommt mit einem neueren Eintrag und verschwindet nach dem Öffnen.
- **Seit K9, iPhone und Android quer:** Auf einer Rechner-Seite fehlt die Kopfzeile, der runde
  Knopf „←“ steht oben links neben der Notch und führt zur Übersicht; nichts liegt unter Notch
  oder Home-Balken, auch nicht am rechten Rand. Startseite und „Was ist neu“ behalten ihre
  Kopfzeile. Testton starten, drehen – er spielt weiter. Unter Android im Menü „Darstellung“
  Vollbild an (Status- und Navigationsleiste weg) und wieder aus, ebenso mit „Zurück“ – danach
  zeigt das Menü „Aus“, und die Ränder stimmen. Am iPhone fehlt der Eintrag „Vollbild“. Offen
  dazu: Steht installiert am iPhone quer über dem Inhalt ein leerer Streifen? Dann ist es der
  Zuschlag von 1rem aus K8, der quer ohne Statusleiste vielleicht entfallen kann (neues Paket).
- **Seit K10, RTA quer am iPhone und unter Android:** messen, einfrieren und wieder weiter, das
  Fadenkreuz mit dem Finger durchs Spektrum und den Wasserfall ziehen (Ablesung wie hochkant);
  während der Messung drehen – sie zeichnet weiter. Passt die Spalte rechts samt „Einstellungen“
  auch mit dem Home-Balken des iPhones, ohne dass sie scrollt? „Einstellungen“ öffnen, in der
  Schublade scrollen und eine Karte bedienen, daneben tippen – sie geht zu.
- **Am Rechner:** das Ausgabegerät des Testtons im Betrieb wechseln.

**ATEM-Steuerung am Mischer** (Skill `atem-steuerung`, Messwerte im Entwurf):

1. **Am ATEM Mini Extreme mit Quellen und Monitor:** Übergänge, Hebel und Fade to Black im Bild.
   Der Hebel lief mit dem Stand nach dem 1. November 2026 nur am Schein-Mischer und im
   Probebetrieb (drei Fehler behoben: Einrasten am Ende, Hängen an einer Textauswahl, Dauer bei
   50p).
2. **Null am Ende des Hebels:** Gesendet wird 10000 und danach 0, wie ältere Hardware-Steuerungen
   (aus der Erinnerung an die Arduino-Bibliothek von SKAARHOJ). Im Grobtest fiel nichts auf; ob die
   Null nötig ist, wurde aber nicht gemessen.
3. **Am ATEM Mini:** Verbinden, Quellen und Stile wie am Gerät, Reiter nur für das, was er kann.
4. **Keyer, Makros, Medien, AUX am Extreme:** Key und DSK hart und mit Übergang, DSK-Auto mit
   Dauer, Fill und Cut; Makros mit Pause; Standbilder im Media-Player. Zeigt die Liste bei den
   AUX-Bussen nur, was der jeweilige Bus annimmt? Die Bibliothek nennt vier AUX-Bits; welches zu
   welchem Bus gehört, ist nicht belegt. Ist einer der Busse der USB-Ausgang, gilt die Vorsicht
   aus dem Entwurf („Multiview im Werkzeug“).
5. **Zählung der Dauer:** Gemessen ist nur der Mix bei 1080p50 (Dauer 50 = 1981 ms). FTB, DSK,
   Dip, Wipe und DVE sowie 59,94p und 60p sind daraus übertragen. Zeigt eines davon die falschen
   Sekunden, gehört das in `bilderJeSchritt`.
6. **Das Pult** (seit 2. November 2026): Keyer-Streifen mit „Auf Sendung“, „Mit Übergang“ und
   DSK-„Auto“, die Reihenfolge der kleinen Quellen, die Spalte „Übergang“ auf jeder Seite.

**Mini-Manual und LED-Wall:** die Handy-Fassung (HTML-Datei) auf iPhone und Android öffnen, auch
als Anhang in WhatsApp; die Kabelpläne ausdrucken – ist die gelbe Kette lesbar? Im Betrieb
nachsehen: Gehen am Tessera S8 auch die Redundanz-Paare 5 → 6 und 7 → 8 (das Handbuch nennt nur
1 → 2 und 3 → 4)? Welche Empfangskarte und welcher Prozessor gehören zum rX3ioBF (die Tabelle
rechnet bis dahin mit der Grenze des UHD Jr)? Zeigt die Anzeige am 496-2,0 wirklich blau für die
Main- und leicht violett für die Backup-Leitung?

**Video-Konverter:** GPU-Encoder auf echter Hardware gegenprüfen (NVENC, Quick Sync, AMF,
VideoToolbox samt ProRes) – ohne GPU im Testrechner sind nur Erkennung, Argumente und der
Rückfall auf die CPU geprüft. ProRes 4444 mit Alpha über VideoToolbox auf einem Mac (F13).

**Stream fürs Heimnetz** (Stage-Timer, seit dem 21. November 2026 ohne die gemeldeten Hänger):
am Rechner, an dem die Hänger auftraten (mit Bildschirm-Skalierung), den Stream eine
Viertelstunde in VLC am Handy und am PC ansehen, dabei Timer und Uhr-Modus – stockt er noch,
springt die Anzeige? Das E2E stellt die Hänger nur mit einer Warteschleife im main-Prozess und
die Skalierung mit `--force-device-scale-factor` nach. Offen seit Stufe 1: Empfang auf der
TV-Box über WLAN, NVENC und AMF, macOS. **Seit Stufe 2 (Video-Player mit Ton):** ein Video mit
Sprache in VLC am Fernseher oder Handy – passt der Ton zu den Lippen (das E2E misst seit #248
unter Windows und macOS meist −7 … 0 ms an Blitz und Piep, nach einem Hänger in einzelnen Läufen
bis −36 ms, aber nur bis ffmpeg, ohne Decoder und Lautsprecher des Empfängers; auf dem
Linux-Runner liegen Blitze nach einem Hänger ein Bild daneben, bis der Sender nach 2–3 s
nachzieht)? Am Mac dazu die Protokollzeile „Weg des Bildes“
notieren (der Sender legt den Ton um so viel später; in der CI auf dem macOS-Runner 50 ms, unter
Windows −11) und unter Last nachsehen, ob „Renderzeit zu früh“ oder „Ton nachgeführt“ im
Protokoll steht. **Vor der Entscheidung über ST6, am Mac:** den Stream des Video-Players eine
Viertelstunde in VLC am Fernseher ansehen und dabei normal arbeiten – ein Video konvertieren,
die Playlist umsortieren, die Ausgabe öffnen; notieren, ob das Bild in VLC kurz hakt. Danach im
Protokoll (am Mac `~/Library/Application Support/Mottulbox/avtoolbox-debug.log`) nach
„main-Prozess stockte“ suchen – seit #253 höchstens alle 5 s eine Zeile mit Anzahl und längster
Dauer, gezählt ab 50 ms. Fehlt die Zeile oder steht sie nur selten da, ist ST6 nicht dringend;
steht sie öfter, mit 100 ms und mehr, ST6 bauen. NDI und
Stream gleichzeitig mit echten Empfängern (NDI Studio Monitor und VLC); NDI ein- und ausschalten,
während VLC zuschaut – fängt sich das Bild nach dem kurzen Neustart von ffmpeg? Eine breite Wand
(z. B. 3840 × 1080) mit NDI „Wand 1:1“: steht sie im Stream eingepasst mit schwarzem Rand?

## Entscheidungen

Offen. In Klammern steht jeweils der Vorschlag; er gilt erst, wenn du ihn bestätigst. Entschiedene
behalten ihre Nummer, damit Verweise darauf stimmen:

1. **Reihenfolge:** die Etappen wie in der [Übersicht](#übersicht-und-reihenfolge) – erst die
   Vorbilder fertig, dann die Muster übertragen? (Ja.)
2. **Neuer Aufbau der Rechner** (K6) – entschieden am 24. November 2026, siehe unten.
3. **Rechner merken sich die Eingaben** (K4) – entschieden am 24. November 2026, siehe unten.
4. **Heißt die Kategorie weiter „Rechner“?** (Ja.) Mit RTA und Testtongenerator wäre „Rechner &
   Messen“ treffender – das ändert eine Beschriftung in `tools/types.ts` und die Überschriften in
   Doku und README.
5. **Arbeitsfläche für weitere Werkzeuge** – entschieden am 24. November 2026: W1
   (Video-Generator) zuerst, siehe unten. Für W2 bis W5 gilt die Reihenfolge der Tabelle unter
   [W](#w--arbeitsfläche-für-weitere-werkzeuge) als Vorschlag.
6. **Verbundene Geräte wach halten?** Eine offene Verbindung zu ATEM, NovaStar oder OSC hält den
   Rechner heute nicht wach und steht auch nicht in „Wirklich beenden?“. Wenn ja: ein Feld mehr
   in `LaufendStand` (`services/beenden/`), dann fragt das Beenden danach und der Rechner bleibt
   wach. (Offen.)
7. **Ordner `Beispiele/`:** ignorieren oder einchecken (E6)? (Ignorieren; die OBS-Datei darin
   kommt anonymisiert als Test-Fixture ins Repo, sobald MM3 den OBS-Import baut.)
8. **Worktree `wonderful-taussig-0eac94`** – entschieden am 27. November 2026 („Ja,
   archivieren“): mit seiner Sitzung archiviert, Worktree (1,8 GB) und Branch
   `electron-45-pruefung` gelöscht; der Stand war ganz in main.
9. **ATEM: Darf die Animation einen Makro-Platz belegen?** (Ja, ein freier von hinten.)
10. **ATEM: wofür zuerst** – für den Laptop neben dem Mischer oder als Bedienung vom Tablet? Beim
    Tablet rücken S1 (PIN) und AT8 nach vorn. (Laptop.)
11. **ATEM: Sperre** – genügt ein Schalter, oder soll Entsperren eine eigene Bestätigung
    verlangen? (Ein Schalter.)
12. **Mini-Manual: Beispieldateien** für die Importe – exportiertes Stream-Deck-Profil (am besten
    je Gerät), Companion-Export, ein MadMapper-6-Projekt und ein Abzug seines OSCQuery-Baums,
    NovaLCT-Dateien. Eine OBS-Szenensammlung liegt vor. (Matthias sammelt; ohne Datei kein
    Import.)
13. **Welche neuen Werkzeuge** aus Teil G überhaupt – und welches zuerst? (Offen. Gewünscht und
    als Paket ausgearbeitet ist G14, der Curving-Rechner – siehe unten.)
14. **LED-Wall: Kreissegment aus Sehne bis zum Halbkreis** ([F20](#f20--led-wall-kreissegment-aus-sehne--winkel-bis-zum-halbkreis))
    – soll der Winkel nur bis 180° gesucht werden, darüber nur bei einer Stichhöhe über der halben
    Sehne? (Ja.)

Entschieden – damit nichts neu gefragt wird:

- **Neue Version melden und „Was ist neu“** (28. November 2026, an der Skizze: „So bauen“, „Ja,
  ab Werk an“): Die Version steht klein neben dem Namen auf dem Startbildschirm, nicht in jeder
  Kopfleiste; „0.3.0 ist da“ nur auf dem Startbildschirm, in Werkzeugen nur ein Punkt am Menü;
  die Prüfung bei GitHub ist ab Werk an und im App-Menü abschaltbar. Umgesetzt mit S5.
- **Curving-Rechner als kleines Werkzeug** (28. November 2026, an der Skizze: „So bauen“,
  „Segment und Vollkreis“, „Nur uS2+“, „Nein, später mit V1“): G14 kommt nach der Skizze in App
  und PWA. Formen Segment und Vollkreis – Builder und Squircle bleiben im LED-Wall-Konfigurator;
  nur das uS2+; keine Übergabe an den Konfigurator, bis V1 den Übergabe-Speicher verallgemeinert.
- **Handy quer: Die Kopfzeile fällt von selbst weg** (27. November 2026, „Kopfzeile quer von
  selbst“): Im Querformat verschwindet die Kopfzeile einer Rechner-Seite ohne eigenen Knopf, ein
  kleiner Knopf „←“ bleibt. Umgesetzt mit K9.
- **LED-Wall: Die Bogenlänge ist die Breite entlang der Kurve** (27. November 2026, „Breite ist
  entlang der Kurve“): Die neue Vorgabe im Kreissegment meint die Breite der LED-Fläche entlang
  der Kurve, also eine feste Zahl von Modulen (F18). Die Liste der baubaren Stichhöhen kommt
  (28. November 2026, an der Skizze: „Mit Liste bauen“).
- **Projektionsverhältnis: zuklappbar wie alle Rechner** (26. November 2026, „Ja, zuklappbar“):
  „Leinwand“ und „Objektiv & Abstand“ sind zuklappbare Karten wie im Piloten; am Handy und im
  520 px breiten Fenster ist „Objektiv & Abstand“ ab Werk zu und zeigt „TR 1,6 · 8 m“, dazu die
  Knopfgruppe für das Seitenverhältnis. Die Antwort vom 25. November („Nein, offen lassen“) war
  doppeldeutig beschriftet und gilt nicht mehr.
- **Timecode: „Frames (gesamt)“ zählt nur ganze Frames** (24. November 2026, „Ja, rot
  markieren“; früher Befund 18): Eine gebrochene Framezahl wie „1,5“ ist rot und ergibt kein
  Ergebnis, wie jeder Wert, mit dem nicht gerechnet wird. Vorher rechnete der Rechner still mit
  Frame 2, und das Feld behielt „1,5“. Die Echtzeit in Sekunden rundet weiter auf das nächste
  Bild. Umgesetzt mit K6.
- **Neuer Aufbau für alle Rechner** (24. November 2026, nach dem Pilot an der Stromlast: „PWA
  Apps gefallen mir so. Mit Umschalter fände ich aber auch nicht schlecht. … Definitiv aber alle
  einheitlich“, dann „Ja, zugeklappt“): Antwort zuerst, Knopfgruppen statt Listen und die zweite
  Frage als zugeklappte Karte wie im Piloten – in allen Rechnern gleich (K6). Kein Umschalter: Mit
  der Karte stehen im breiten Fenster beide Fragen nebeneinander, ein Umschalter zeigt immer nur
  eine. Er bleibt, wo sich die Möglichkeiten ausschließen (im Testtongenerator spielt immer nur
  ein Signal).
- **Rechner merken sich die Eingaben** (24. November 2026, „Rechner sollen sich die Eingaben
  merken“): K4 wie beschrieben, mit „Zurücksetzen“, nach K6.
- **Arbeitsfläche: zuerst der Video-Generator** (24. November 2026, „Video-Generator als
  Nächstes skizzieren“): W1 beginnt mit Messung und Skizze. Die Skizze ist am 25. November 2026
  freigegeben („Ja, freigeben“), mit drei Punkten über den Plan hinaus: eine Zeile je Auftrag
  statt der Karten, das Zeitlineal im Fuß des Storyboards bei den Hinweisen, Sortieren, Mischen
  und „Alle entfernen …“ im Menü „⋯“. Umgesetzt mit W1.
- **DMX-Dip-Schalter: Adresse = Summe der eingeschalteten Werte** (16. November 2026, Rückmeldung
  von Matthias: Adresse 1 ist an den Geräten Schalter 1 an). Vorher rechnete der Rechner Summe + 1
  (alle aus = Adresse 1). Mit neun Schaltern reicht es bis 511; Adresse 512 braucht einen zehnten
  Schalter (Wert 512), den nur manche Geräte dafür nutzen – das sagt das ⓘ. Einen zehnten
  Schalter bekommt der Rechner nicht (17. November 2026, „Nein, so lassen“). Umgesetzt mit K3.

- **Stromlast am Drehstrom: „Geräte pro Stromkreis“ zählt je Außenleiter** (16. November 2026,
  „Ja, je Außenleiter“): Einphasige Geräte hängen je an einem Leiter (U ÷ √3), die Absicherung
  gilt je Leiter – Max. Geräte = 3 × ⌊Absicherung × Auslastung ÷ Strom je Gerät am Leiter⌋.
  „Strom je Gerät“ und „Summe Strom“ meinen den Strom am Außenleiter, das ⓘ der Karte sagt es.
  Für Drehstromgeräte sind es höchstens zwei zu wenig, nie zu viele; eine Wahl der Geräteart
  (ein neues Feld) gibt es nicht. Vorher zählte der Rechner, als ließe sich die Leistung
  beliebig auf die Leiter teilen – für einphasige Geräte bis zu zwei zu viel (500 W an 32 A: 44
  statt 42). Umgesetzt in K7.

- **Video-Player ohne Zufall: nach ✕ am letzten, laufenden Eintrag geht es mit „Danach“ weiter**
  (15. November 2026, „Ja, ‚Danach‘“): wie bei ⏭, nicht mehr mit dem Eintrag davor – mit Loop
  „Alle“ startet der erste Eintrag, mit Loop „Aus“ hält der Player an (nichts mehr gewählt, die
  Ausgabe zeigt das Idle-Bild). Mit Loop „Eines“ bleibt es beim Eintrag davor. Ebenso, wenn das
  laufende Medium aus der Bibliothek gelöscht wird. Umgesetzt in P9.
- **Video-Player bei Zufall: nach ✕ am laufenden Eintrag startet „Danach“** (15. November 2026,
  „Ja, ‚Danach‘“): wie bei ⏭, nicht der Eintrag, der an seinen Platz rückt – die Bühne hat es
  angekündigt, die Ausgabe hat es schon vorgeladen. Ebenso, wenn das laufende Medium aus der
  Bibliothek gelöscht wird. Umgesetzt in P8.
- **Die beiden Muster übertragen** (14. November 2026): Der Aufbau von Testtongenerator und RTA
  und der neue Video-Player haben die Bedienung deutlich verbessert; sie sollen auf andere
  Werkzeuge angewendet werden. Wie weit, entscheiden die Punkte 2 und 5 (seit 24. November: alle
  Rechner, als Erstes die Arbeitsfläche des Video-Generators).
- **Video-Player** (13. November 2026, „passt alles so“): Übergang und Bild-Standzeit in die
  Schublade (am Handy bleiben sie auf der Steuerseite); Löschen mit Rückfrage statt
  „Rückgängig“; Reihenfolge der Felder Bibliothek · Playlist · Bühne; stumm ab Werk bleibt, die
  Bühne zeigt es; die Ansicht der Bibliothek wandert ins Menü „⋯“.
- **Testtongenerator** (13. November 2026): Der Testbildgenerator behält seinen Ton (beide nutzen
  denselben Kern), „Gegenphase“ ist die fünfte Kanalwahl.
- **ATEM-Steuerung** (31. Oktober bis 2. November 2026): eigenes Werkzeug; Steuerung nur über
  das Netzwerk, USB verworfen; Aufbau als Pult mit der Spalte „Übergang“ auf jeder Seite; feste
  Bedeutungen (massiv löst aus, Rot auf Sendung, Grün Vorschau, Gelb wirkt beim Übergang); Fade
  to Black behält den zweiten Klick; Schublade anfangs zu. Einzelheiten im Entwurf.
- **Mini-Manual und Projektdatei** (Oktober 2026): die Festlegungen 1 bis 34 im Entwurf.
- **Video-Generator** (7. Oktober 2026): Name, Hauptzweck Diashow und Sponsor-Loop, Musik, kein
  Schnitt-Editor – „Festlegungen“ im Entwurf.

## Nicht tun, nicht geplant

Regeln, die über die einzelnen Pakete hinaus gelten:

- **Keinen Zustand verlagern:** Was im main lebt (Wiedergabe, Timer, ATEM-Verbindung), bleibt
  dort; Fenster spiegeln. Ein Knopf zeigt, was das Gerät meldet, nie, was gedrückt wurde.
- **Keine neue Farbe und keine neue Bedeutung:** Rot bleibt „live“, Bernstein der laufende
  Auftrag, Gelb in der ATEM-Steuerung „wirkt beim Übergang“. Farben nur über die Tokens.
- **Kein app-weites „aktives Projekt“** und keine Export-„Mappen“: Jedes Werkzeug liest und
  schreibt nur seinen Abschnitt der Projektdatei.
- **Kein Verlauf von selbst:** Der Kabelverlauf der LED-Wall wird von Hand angegeben – kein
  Einspeisepunkt, keine gerechnete Zuleitung.
- **Nichts ins Repo, was nicht öffentlich sein darf:** Firmenlogo, Kontakte, Handbücher der
  Hersteller, Kundendateien. Beispieldateien nur anonymisiert.
- **Die PWA bleibt bei den kleinen Werkzeugen:** kein `api`, keine Einstellungen, kein Toast –
  und kein großes Werkzeug als PWA.

Bewusst nicht geplant:

- **Startbildschirm: Enter im Suchfeld öffnet den ersten Treffer** (früher B1; 24. November
  2026, „B1 nein (find ich nicht so sinnvoll)“). Strg+K (B2) bleibt als Vorschlag und bringt die
  Reihenfolge der Treffer selbst mit.
- **Video-Generator:** Schnitt-Editor (Clips teilen, mehrere Ausschnitte je Clip, Schnittmarken,
  mehrere Spuren) – dafür gibt es Schnittprogramme.
- **Mini-Manual:** DOCX-Export, englische Ausgabe, „Sie“-Form; Rich-Text- oder WYSIWYG-Editor;
  Editor in der PWA oder als eigene App; eingebaute Cloud-Synchronisation (ein geteilter Ordner
  reicht); Verschlüsselung von Zugangsdaten in der Datei; Fremdmodule im LED-Wall-Konfigurator
  (vorerst); grafischer Baum-Editor für die Fehlersuche (beschrieben, nicht eingeplant); Import
  von NovaLCT-Empfangskarten-Dateien und Brompton-Projekten.
- **ATEM-Steuerung:** Steuerung über USB (neu bewerten nur, wenn Windows dort von selbst WinUSB
  nimmt und ein Einsatz ohne Netzwerkkabel wirklich gebraucht wird); Multiview aufs Handy.
- **Video-Player:** Änderungen an der Steuerseite fürs Handy im Zuge von P5.
- **RTA: wählbare Fensterfunktion** (26. November 2026, Frage eines Kollegen): Der RTA misst mit
  den Analysatoren von Web Audio, die fest ein Blackman-Fenster anlegen; `rta/bands.ts` und
  `rta/feedback.ts` rechnen es heraus, Terzen und Sinuspegel stimmen. Andere Fenster
  (Blackman-Harris für mehr Dynamik, Flat-Top für genaue Sinuspegel) bräuchten eine eigene FFT
  statt `AnalyserNode` – viel Aufwand, in der Terzanzeige kaum zu sehen. Neu bewerten nur für
  eine Messaufgabe, die es braucht.

## Erledigt – nicht neu planen

Damit nichts doppelt geplant wird. Was die App kann, steht in [WERKZEUGE.md](WERKZEUGE.md), wie
sie gebaut ist, in [ENTWICKLUNG.md](ENTWICKLUNG.md), die Einzelheiten im Git-Log.

- **November 2026:** Show-Härtung (kein Standardmenü von Electron, Zoom fest auf 100 %, kein
  Energiesparen, solange etwas läuft, eine Mottulbox je Benutzerordner, Fernsteuerungen weisen
  fremde Websites ab); drei kleine Fehler aus der Durchsicht (Medien ausliefern, Umlaute in
  Befehlen vom Handy, gescheitertes Speichern der Werkzeug-Stände); Video-Player ohne Scrollen
  (Teil P, abgeschlossen am 15. November) mit der Bühne (P1 bis P3) und der Playlist (P4, mit dem
  Menü-Baustein für „⋯“; P6: der laufende Eintrag bleibt auch bei doppelten Medien an seinem
  Platz; P7: bei Zufall bleibt „Danach“ beim Umsortieren derselbe Eintrag; P8: bei Zufall startet
  nach ✕ am laufenden Eintrag „Danach“; P9: ohne Zufall auch am Ende der Liste – mit Loop „Alle“
  der erste Eintrag, mit Loop „Aus“ hält der Player an) und der Bibliothek (P5: „Importieren“ und
  „⋯“ im Kopf, Suche, Kacheln nach Platz, Import-Liste unten, Löschen fragt);
  der Video-Generator als Arbeitsfläche nach dem Muster des Players (W1, 25. November: Storyboard
  links, rechts die Vorschau über den Aufträgen, mit zwölf Elementen scrollt die Seite bei keiner
  der drei Größen – vorher bis 732 px zu hoch; das gewählte Element bleibt im Storyboard sichtbar;
  Skizzen `docs/bilder/video-generator-layout-breit.svg` und `…-mittel.svg`, von Matthias
  freigegeben mit drei Punkten: eine Zeile je Auftrag statt der Karten, das Zeitlineal im Fuß bei
  den Hinweisen, Sortieren, Mischen und „Alle entfernen …“ im Menü „⋯“);
  Testtongenerator; neuer Aufbau von Testtongenerator und RTA; Rechenkerne mit Tests für sieben
  Rechner (K1: je Rechner `math.ts`, ohne sichtbare Änderung); die Stromlast zählt „Geräte pro
  Stromkreis“ am Drehstrom je Außenleiter (K7); Bausteine für die Rechner (K2: `NumField` umrandet
  Fehleingaben rot, `invalid`, `signed`, `parse`; `Readout` mit `tone`; eine Lese-Funktion
  `parseDecimal`); Eingaben und Meldungen der Rechner angeglichen (K3: ein Feld, mit dem nicht
  gerechnet wird, ist rot, nichts wird still ersetzt – die Rechenkerne melden `invalid`, auch das
  Kameraobjektiv mit `lensView`; Gain ≤ 0, cos φ außerhalb von 0 bis 1 und ein negatives
  Eigengewicht ergeben kein Ergebnis, Vorgaben stehen als Platzhalter im leeren Feld; Timecode aus
  reinen Ziffern, Temperatur mit Minus, Bewertung und Winkel-Warnungen in den Statusstufen,
  DMX-Schalter mit `aria-pressed`, ein Ergebnis „Adresse“ weniger, „Werkzeuge“ statt „Rechner“ in
  der PWA, `trimNum` ohne Exponent); der DMX-Dip-Schalter zählt wie die Geräte (Adresse = Summe
  der Schalter, Schalter 1 an = Adresse 1); die Schublade schwebt in Fenstern unter 1100 px
  Breite, auch wenn sie angeheftet ist – die Nadel ist dort ausgegraut, ein Klick in die
  Arbeitsfläche schließt die schwebende und übernimmt vorher ein angefangenes Feld (B8). Erstes
  Release `v0.1.0` am 24. November mit den vier Installern, dazu der Skill `release` (F5).
  Video-Generator: Ein leeres Projekt zeigt unter der Ablagefläche keinen roten Hinweis mehr,
  „Video erzeugen“ bleibt trotzdem gesperrt (B5, 24. November).
  Neuer Aufbau am Pilot Stromlast (K5, 24. November): Antwort „Max. Geräte“ über den Feldern,
  Anschluss, Absicherung und Auslastung als Knopfgruppen statt Listen, beide Karten zuklappbar
  mit der Antwort als Kurzfassung, die zweite ab Werk nur nebeneinander offen
  (`FoldCard` mit `defaultOpen="nebeneinander"`, `CalcPage` misst seine Spalten) – am Handy
  508 statt 929 px. Derselbe Aufbau in den übrigen Rechnern (K6, 25. und 26. November): Rigging,
  Kameraobjektiv, Timecode, Beamer-Lumen und Audio-Delay mit der Antwort zuerst und der zweiten
  Frage zugeklappt, das Projektionsverhältnis mit zugeklapptem „Objektiv & Abstand“, alle passen
  ab Werk aufs Handy (vorher bis zu 1281 px); Knopfgruppen statt Listen, auch im
  Projektionsverhältnis und in den Karten des RTA (nur „Eingang“ bleibt eine Liste); passen
  Titel und Kurzfassung nicht in eine Zeile, steht die Kurzfassung darunter; „Frames (gesamt)“
  zählt nur ganze Frames (Befund 18). Die Rechner merken sich die Eingaben (K4, 26. November:
  `useCalcFields`, je Rechner `calc:<kennung>`, beim Lesen geprüft), unter den Karten holt
  „Zurücksetzen“ die Beispielwerte. Am installierten iPhone (iOS 26) lag der Streifen „Neue
  Version bereit“ unter der Statusleiste, und ein Verlauf verdeckte ein Drittel der Kopfzeile:
  Den oberen Rand trägt seither das äußerste Element, installiert unter iOS 1rem mehr (K8,
  27. November). Ganz unten auf der Startseite der Handy-App steht die Version (der Hash über den
  Build, derselbe wie im Cache des Workers – nie Datum oder Commit, sonst wäre jeder Build neu),
  ein Tipp darauf öffnet „Was ist neu“ mit den Änderungen je Tag (K11, 27. November, gewünscht am
  selben Tag). Am Handy quer fällt die Kopfzeile einer Rechner-Seite von selbst weg, links bleibt
  eine schmale Leiste mit dem runden „←“ (per CSS, Drehen baut nichts neu auf; quer sichtbar 390
  statt 337 px), unter Android schaltet „Darstellung“ Vollbild ein und aus – am iPhone gibt es
  das nicht (K9, 27. November, gewünscht am 26.). Der RTA hat ein Querformat (K10, 27. November,
  gewünscht am 26.; Skizzen `docs/bilder/rta-quer-handy.svg` und `…-fenster.svg`, von Matthias
  freigegeben): Am Handy quer und im niedrig gezogenen Fenster stehen links Spektrum und
  Wasserfall auf derselben Frequenzachse in voller Höhe, darunter Leq, Max und Spitze als Zeile,
  rechts die Bedienung als schmale Spalte; „Einstellungen“ schiebt die Karten als Schublade über
  das Spektrum. Nichts scrollt (vorher 722 px Seite bei 390 sichtbar), Drehen baut nichts neu
  auf; hochkant ist der RTA pixelgleich wie vorher.
  LED-Wall: Kreissegment aus Bogenlänge (F18, 28. November, gewünscht am 26.; Skizze
  `docs/bilder/led-wall-segment-bogenlaenge.svg`, von Matthias mit der Liste freigegeben): Im
  Bereich Curving wählt „Vorgabe“ die Sehne (wie bisher) oder die Bogenlänge – die LED-Fläche
  entlang der Kurve, also eine feste Modulzahl. Gebaut wird die baubare Stichhöhe, die der
  eingegebenen am nächsten liegt; die Liste zeigt alle (bei 6 m 72, gemessen an der gebauten
  Form), ein Tipp übernimmt eine Zeile. Abschnitt `ledWall` Version 7 (`segWidth`).
  Neue Version melden und „Was ist neu“ (S5, 28. November, gewünscht am selben Tag vor dem
  Release 0.2.0; Skizze `docs/bilder/update-hinweis.svg`, freigegeben): Die Version steht klein
  neben dem Namen auf dem Startbildschirm, daneben „Was ist neu“ mit den mitgelieferten
  Neuigkeiten jeder Version (`src/shared/neuigkeiten.json`, auch oben im Text des Release).
  Eine Minute nach dem Start und danach einmal am Tag liest die App die Weiterleitung von
  …/releases/latest; ist die Version neuer, steht rechts „0.3.0 ist da“ (in Werkzeugen nur ein
  Punkt am Menü), „Herunterladen“ öffnet die Seite des Release. Geladen wird nichts – das
  direkte Aktualisieren bleibt S3.
- **Show-Härtung davor:** Fehlergrenzen je Werkzeug, globale Fehler-Handler, Hinweise in der App
  statt stiller Fehler, Wiederherstellung von `settings.json` und der Player-Bibliothek,
  versionierte Stores.
- **Speichern:** eine Persistenz-Regel mit vier Orten (Einstellungen, Werkzeug-Store,
  Bedien-Kleinigkeiten, Projektdatei), keine eigenen localStorage-Parser; kein Datenverlust
  zwischen Fenstern (Teiländerungen feldweise zusammengeführt, atomar geschrieben, Abgleich der
  Werkzeug-Stände).
- **Technik:** Electron 40 → 45, better-sqlite3 13 (N-API, kein Rebuild je Electron-Version),
  pdfjs-dist 6, react-router 7; Dependabot mit 7 Tagen Abstand, Electron-Binary gegen Prüfsumme;
  ffmpeg hält sich beim Entwickeln und in der fertigen App aktuell; CI auf Linux, Windows und
  macOS mit Unit-Tests, Build und allen E2E-Skripten. Die Windows-Installer aus „Installer bauen“
  tragen Symbol und Versionsangaben der Mottulbox in der `.exe`, die App meldet sich unter ihrer
  appId (28. November – vorher zeigten Taskleiste, Startmenü und Desktop das Electron-Logo).
- **Sicherheit:** Fenster-Wächter für alle Fenster, Berechtigungen nach Allowlist,
  Fernsteuer-Befehle feldweise geprüft, Uploads begrenzt, CSP ohne `unsafe-eval`, yt-dlp nur mit
  http(s)-Adressen.
- **Konvertierung:** ein Kern für Video-Konverter, Player-Import, Video-Generator und
  Testbild-Export; eigene Player-Spur in der Warteschlange; GPU-Encoder nach Probelauf mit
  Rückfall auf die CPU; Lautheit in zwei Durchgängen.
- **Fernsteuerung:** Fernsteuer-App mit gemeinsamer Startseite (Port 8090), Stage-Timer am
  Handy, Bühnen-Anzeige im Browser, Start und Stopp über `registerRemoteControl()`.
- **Oberfläche:** gleiche Kopfleiste, Ausgabe-Leiste und Schublade in allen großen Werkzeugen;
  die kleinen Werkzeuge im eigenen Fenster und als PWA; Statusfarben als Tokens, eine Hinweisbox
  (`Alert`), eine Status-Tabelle; Startbildschirm mit Favoriten, Kachelgröße und Ausgabe-Status;
  dort seit B6 (24. November 2026) Namen und Beschreibungen ganz lesbar: Name bis zwei Zeilen,
  Beschreibung höchstens 50 Zeichen, was wegfiel, in den Stichworten der Suche.
- **Aufgeräumt:** `main/services` nach Bereichen, Fensterlogik aus `main/index.ts`, der
  IPC-Vertrag als einzige Quelle, `VideoPlayer.tsx` von 1.765 auf unter 300 Zeilen,
  `OscControl.tsx` von 3.276 auf 387, `Rta.tsx` von 818 auf 170 (E1, 27. November 2026: Messen
  und Zeichnen in `useRtaMessung.ts`, Spektrum und Spektrogramm in `RtaSpektrum.tsx`, ihre
  Bedienung und die Statuszeile in `RtaBedienung.tsx` – vorher und nachher pixelgleich).
- **Große Vorhaben:** Video-Generator Phasen 0 bis 2; Mini-Manual mit Projektdatei, mehreren
  Wänden, Kabelverlauf, Handy-Fassung und Tastenfeld-Editor; ATEM-Steuerung mit den Seiten
  Mischen, Keyer, Makros, Medien und AUX.
