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

Drei große Vorhaben haben zusätzlich einen **Entwurf** mit Messwerten, Festlegungen und
Stolpersteinen: [PLAN-ATEM.md](PLAN-ATEM.md), [PLAN-MINI-MANUAL.md](PLAN-MINI-MANUAL.md) und
[PLAN-VIDEO-GENERATOR.md](PLAN-VIDEO-GENERATOR.md). Dort steht, **wie** gebaut wird. **Was** offen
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
  1024 × 600 ergibt `mittel` (Arbeitsfläche 1024 × 498) – auch mit offener Schublade, denn sie
  schwebt über der Arbeitsfläche, sobald diese neben ihr unter die Grenze `mittel` fiele
  (`ToolShell.tsx`, seit B23: Schublade + Grenze, beim Player 360 + 760 = 1120 px);
  1366 × 768 ergibt `breit` (1366 × 666), angeheftet `mittel` (1006 × 666); 1920 × 1080 ist
  immer `breit`.
- **Die Felder stehen in jeder Stufe in derselben Reihenfolge,** nur ihr Platz im Raster wechselt.
  Sonst baut React beim Öffnen der Schublade alles neu auf – im Player lüde das laufende Video
  neu.
- **Ein Feld für das, was läuft** („Bühne“): Vorschau im Seitenverhältnis der Ausgabe, darunter
  groß, was läuft, wie lange noch und was danach kommt. In `breit` und `mittel` fest 450 px breit
  (`BUEHNE_BREITE`; Stage-Timer seit W2, Video-Player seit B24), in `schmal` so breit wie die
  Spalte – die übrigen Felder teilen sich den Rest. Blendet man die Vorschau aus (Video-Player seit
  B25), ist das Feld nur so hoch wie seine Knöpfe, und der Platz geht an die Listen.
- **Abstände 12 px,** keine Höhen in Pixeln: Raster und `flex` mit `min-h-0` lösen es, gemessen
  wird nur für die Stufe.
- **Bausteine:** `components/WorkArea.tsx` (`WorkArea`, `Pane`, `useStufe`),
  `components/workAreaRaster.ts` (Stufen, Raster, Breite der Bühne und ab wann die Schublade
  schwebt – rein und getestet) und
  `components/ui/menu.tsx` (das Menü „⋯“; seine Liste hängt am `<body>`, weil ein Feld abschneidet,
  was über seinen Rand ragt), `lib/useDateiAblage.ts` (Dateien ins ganze Feld ziehen, `Pane` mit
  `ablage`), `lib/useNachruecken.ts` (die laufende Zeile einer Liste im Blick halten, ohne der
  Hand etwas wegzuziehen). Vorbild für das Raster eines Werkzeugs: `video-player/layout.ts`, mit einem Feld,
  das nur manchmal da ist (Aufträge): `video-generator/layout.ts`, mit fester Bühne und eigenen
  Grenzen der Stufen: `stage-timer/layout.ts`; für ein Feld mit
  Liste: `video-player/Playlist.tsx`, mit Eingabefeldern in den Zeilen: `stage-timer/Abschnitte.tsx`;
  mit Kacheln, Suche und einer Auftragsliste als Fuß:
  `video-player/Library.tsx`; für ein Feld, das nur eine Vorschau zeigt und mit ihr die ganze
  Höhe füllt: `test-patterns/PatternPreview.tsx`; für die Abnahme: `e2e/player-layout.mjs`,
  `e2e/video-generator-layout.mjs`, `e2e/testpattern.mjs` und `e2e/timer-layout.mjs`. Anleitung im Skill
  `neues-werkzeug`, Lehren im Skill `review-checkliste` („Raster und SVG“).
- **Nicht für Dokumente:** Werkzeuge, die man von oben nach unten liest – Video-Konverter,
  Medien-Info, Packliste, YouTube-Downloader, Handbücher, Netzwerk-Scanner –, scrollen weiter
  als Seite. Ebenso das Formular des Mini-Manuals: Seine Vorschau klebt daneben und bleibt beim
  Bearbeiten im Bild, deshalb ist W5 entfallen (siehe [Erledigt](#erledigt--nicht-neu-planen)).

**Gemessen am 14. November 2026** in der gebauten App mit frischem Profil: um wie viele Pixel
die Seite höher ist als die sichtbare Arbeitsfläche. „zu“ und „an“ heißt: Schublade zugeklappt
bzw. offen und angeheftet. „passt“: Die Seite scrollt nicht. Die Spalte 1024 × 600 ist nach B8
neu gemessen (17. und 21. November 2026): Dort schwebt die Schublade, auch wenn sie angeheftet
ist.

| Werkzeug | 1024 × 600 (zu · an) | 1366 × 768 (zu · an) | 1920 × 1080 (zu · an) | Folge |
| -------- | -------------------- | -------------------- | --------------------- | ----- |
| Video-Player | passt · passt (Stufe `mittel`, vorher `schmal`) | passt · passt | passt · passt | Vorbild |
| Video-Generator (12 Bilder) | passt · passt (vorher +732 · +732) | passt · passt (vorher +490 · +639) | passt · passt (vorher +169 · +318) | erledigt (W1, 25. November 2026) |
| Stage-Timer (8 Abschnitte à 5 min) | passt · passt (vorher +168 · +168, Uhr +112; am 14.11. +142 · +771) | passt · passt | passt · passt | erledigt (W2, 21. Dezember 2026) |
| Testbildgenerator | passt · passt (vorher +124 · +124, am 14.11. +143) | passt · passt (vorher +57 · +57) | passt · passt | erledigt (W3, 20. Dezember 2026) |
| NovaStar-Steuerung | vorher +96 · +96 (am 14.11. +112) | vorher passt · passt | vorher passt · passt | erledigt (W4, 20. Dezember 2026): kleines Werkzeug nach Muster 2, Maße dort |
| Mini-Manual (langes Kapitel, 30 Schritte; am 21. Dezember 2026) | +2346 · +2346 (leer am 14.11.: +404) | +2114 · +2138 (leer: +196) | +1802 · +1802 (leer: passt) | entfallen (W5, 21. Dezember 2026): Das Formular scrollt als Seite, die Vorschau klebt daneben und bleibt im Bild; seit B38 kleben auch die Leiste der Kapitel und der Kopf der Vorschau (siehe [Erledigt](#erledigt--nicht-neu-planen)) |
| LED-Wall-Konfigurator | +46 · +46 (vorher +1009) | passt · passt | passt · passt | später W6 |
| ATEM-Steuerung (Probebetrieb, Mini Extreme) | passt · passt | passt · passt | passt · passt | nichts: links scrollt die Seite in sich, die Spalte „Übergang“ steht |
| Jingle-Player (acht leere Pads), OSC-Steuerung (Vorgabe) | passt · passt | passt · passt | passt · passt | nichts |
| Video-Konverter, Medien-Info, Packliste, YouTube-Downloader, Handbücher, Netzwerk-Scanner | leer: passt | leer: passt | leer: passt | Dokumente – bleiben |

- **Die Schublade war der größte einzelne Hebel:** Angeheftet ließ sie der Arbeitsfläche in
  einem 1024 px breiten Fenster nur 664 px – daher die großen Zahlen, die in der Spalte „an“ in
  Klammern stehen. Seit B8 schwebt sie in Fenstern unter 1100 px Breite über der Arbeitsfläche,
  auch wenn sie angeheftet ist; „angeheftet“ bleibt gemerkt und gilt wieder, sobald das Fenster
  breiter ist. Bei 1024 × 600 gleicht die Spalte „an“ deshalb der Spalte „zu“. Seit B23 hängt
  die Grenze bei Werkzeugen mit Arbeitsfläche an deren Stufe: Die Schublade schwebt, sobald die
  Arbeitsfläche neben ihr unter `mittel` fiele (Player, Testbild, Video-Generator unter 1120 px,
  Stage-Timer unter 1260 px); ohne Arbeitsfläche bleibt es bei 1100 px.
- **So wurde gemessen:** Playwright über `e2e/harness.mjs`, je Werkzeug und Fenstergröße
  `scrollHeight` gegen `clientHeight` des Bereichs `data-testid="tool-main"`. Inhalte: im
  Stage-Timer acht Abschnitte (Befehl `setSegments`; seit dem 17. November je 5 min mit kurzem
  Sprecher und Titel – am 14. November, mit anderen Abschnitten, 28 px mehr, obwohl der
  Stage-Timer dazwischen unverändert war), im Video-Generator zwölf Bilder über „Bilder &
  Videos“, die ATEM-Steuerung im Probebetrieb. Jedes W-Paket stellt seine Messung als
  E2E-Schritt nach, bevor es etwas ändert.

### Muster 2: Kleines Werkzeug

**Vorbild:** Testtongenerator und RTA (November 2026). **Für:** die dreizehn kleinen Werkzeuge im
eigenen Fenster und in der Handy-PWA, Show-Check und NovaStar-Steuerung nur im Fenster der App –
und jedes neue. Vor dem Umbau zeigte der RTA am Handy beim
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
| Curving-Rechner | passt genau: 657 px (28. November 2026; seit F30 mit der Form im Kopf wieder 657, gemessen mit Fingerbedienung); auf einem höheren Handy wächst seit B70 die Zeichnung in den freien Platz | eine (625) | – (die Liste der baubaren Stichhöhen scrollt in sich, seit F30 gut drei Zeilen) | neu mit G14 (29. November 2026), Vorgabe Radius mit F30 (19. Dezember 2026) |
| Betrachtungsabstand & Schrift | passt: 636 px (6. Dezember 2026; beide Karten offen 954) | Abstand 538 offen, Schrift 50 zugeklappt (offen 368) | – | neu mit G1 (6. Dezember 2026) |
| NovaStar-Steuerung (nur App: Fenster 520 px breit, Höhe mit Kopfzeile) | verbunden 509 px, getrennt 584, beide Karten offen 737 (20. Dezember 2026; verbunden passt es auch auf einen Laptop mit 552 px Arbeitsfläche) | Verbindung 50 (getrennt 125), Bedienung 238, Ausblenden und Roh-Befehl je 50 zugeklappt (offen 150 und 178) | – (Presets als Knopfgruppe 1–8) | neu mit W4 (20. Dezember 2026), vorher eine Seite im Hauptfenster |

**Wo die Antwort steht:** In jeder Karte mit eigener Antwort steht das hervorgehobene Ergebnis
über den Feldern – in der Stromlast seit K5 (vorher endete „Max. Geräte“ bei 757 px von 710), in
den übrigen Rechnern seit K6 (vorher lagen „Kraft je Strang“ und der Bildausschnitt unter dem
Rand des Bildschirms, Unterkante bei 795 und 797 px, „Pegel in Ziel-Distanz“ halb). Mit offener
Tastatur wird die Seite unter Android seit B70 niedriger, die Kopfzeile bleibt stehen; ob die Antwort
dabei sichtbar bleibt, ist am Gerät zu prüfen.

## So wird ein Paket umgesetzt

Ein Auftrag lautet: **„Setze Paket B30 aus docs/PLAN.md um.“** Mehr braucht es nicht – alles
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
  Freigabe durch Matthias, nicht mit Code – das gilt etwa für die ATEM-Steuerung.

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
| **1 – Zuerst** | – | Erledigt: die Korrekturen aus dem Review vom 4. Dezember (R1, 7. Dezember 2026; R2 am 5. Dezember) und der vorgezogene Rechner Betrachtungsabstand (G1, 6. Dezember 2026) – weiter mit Etappe 2 |
| **2 – Muster übertragen** | – | Erledigt: der Show-Check (G3, 10. Dezember 2026) und die Arbeitsfläche für die großen Werkzeuge – den Video-Generator hat W1 umgebaut, den Stage-Timer W2, den Testbildgenerator W3, die NovaStar-Steuerung ist seit W4 ein kleines Werkzeug, die Rechner passen seit K6 aufs Handy; beim Mini-Manual bleibt die Vorschau schon im Bild (W5 entfallen, 21. Dezember 2026) – weiter mit Etappe 3 |
| **3 – Täglich spürbar** | B12, B27, B30, B32 bis B35, B37, B54, B61 · F3 | Kleine Pakete, die man bei jeder Benutzung merkt (B27, B30, B32 und B33 aus der Design-Runde vom 6. Dezember, B34 vom 10. Dezember, B37 vom 21. Dezember, B54 vom 24. Dezember, B61 vom 26. Dezember, B64 vom 28. Dezember) |
| **4 – Sicherheitsnetz** | S3 · D · F1 · E4 · F28 | Aktualisierung, damit Korrekturen ohne neuen Installer ankommen; Rückgängig und Sicherung, damit nichts verloren geht; der Show-Modus sperrt, was mitten in der Show etwas zerstört |
| **5 – Mehr Nutzen** | F2, F6 bis F17, F22 bis F24, F27, F29, V1 bis V5 · AT · MM · VG · ST · G | Funktionen nach Show-Bedarf; die großen Vorhaben nach ihrem Entwurf |
| **Nebenher** | E1 bis E4, E6 bis E15 · U1 bis U3 · H1 bis H4 · S1, S4, S6 bis S9 | Wenn das Thema ohnehin anfällt oder ein Paket es braucht (S1 vor AT8) |
| **Laufend** | Update-PRs, [Abnahmen am Gerät](#abnahmen-am-gerät) | montags bzw. wenn das Gerät da ist |

**Laufend – Update-PRs von Dependabot:** jeden Montag durchsehen und nach grüner CI mergen (7 Tage
Abstand, [SICHERHEIT.md](SICHERHEIT.md#updates-einspielen)). Eine neue Electron-Hauptversion vor
dem Merge an den Breaking Changes prüfen (Skill `abhaengigkeiten`).

## W – Arbeitsfläche für weitere Werkzeuge

Das [Muster 1](#muster-1-arbeitsfläche) für die Werkzeuge, deren Seite gemessen scrollt – in der
Reihenfolge des Gewinns. Je Werkzeug ein Pull Request.

| Paket | Werkzeug | Seite zu hoch um (Schublade zu: 1024 · 1366 · 1920) | Größe | Braucht |
| ----- | -------- | --------------------------------------------------- | ----- | ------- |
| **W6** | LED-Wall-Konfigurator auf `Pane` | 46 px · passt · passt | M | nur wenn sich der Baustein bewährt |

Für jedes W-Paket gilt:

1. **Erst messen, mit Inhalt,** bei 1024 × 600, 1366 × 768 und 1920 × 1080, Schublade zu und
   angeheftet – und die Messung als E2E-Schritt festhalten, der am alten Stand scheitert. Wo die
   Seite nicht scrollt, gibt es nichts zu tun.
2. **Raster als reines Modul** neben dem Werkzeug, mit Test – wie `video-player/layout.ts`. Die
   Felder stehen in jeder Stufe in derselben Reihenfolge; keine Höhen in Pixeln; kein `sm:` oder
   `lg:` für den Aufbau der Felder (die richten sich nach dem Fenster).
3. **Nur Anordnung und Anzeige.** Zustand, Befehle und Schublade bleiben, wie sie sind; was man
   einmal einstellt und heute in der Arbeitsfläche steht, darf in die Schublade wandern – ohne
   neue Optionen.
4. **Abnahme wie beim Player:** `tool-main` scrollt nicht bei den drei Größen (1366 × 768 auch
   mit angehefteter Schublade); das Wichtige liegt ganz im Fenster; Listen scrollen in sich; bei
   700 × 600 eine Spalte, die scrollt; der Wechsel der Stufe baut nichts neu auf (Marke am
   Element, wie am `<video>` des Players).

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
für jedes weitere kleine Werkzeug gilt, steht unter den Regeln, Ideen unter „Später möglich“.
Fünfzehn Werkzeuge stehen in `SMALL_TOOLS` (`src/shared/toolWindows.ts`):
Kreisrechner, DMX-Dip-Schalter, Projektionsverhältnis, Audio-Delay & SPL, RTA, Testtongenerator,
Beamer-Lumen, Timecode-Rechner, Stromlast, Kameraobjektiv, Rigging-Last, Curving-Rechner (seit
G14, 29. November 2026), Betrachtungsabstand (G1) und – nur in der App, weil sie den main brauchen –
Show-Check (G3) und NovaStar-Steuerung (W4). Jedes öffnet sich im
eigenen kleinen Fenster (Höhe folgt dem Inhalt, schmal bis 320 px); die übrigen dreizehn laufen
unverändert in der PWA (`src/pwa/tools.ts`). Zehn davon sind Formulare aus den Bausteinen in `tools/_calc/ui.tsx`; um sie
geht es hier. Gerechnet wird je Rechner in einem geprüften Kern neben der Komponente (`math.ts` mit
Test, beim Kameraobjektiv `optics.ts`, beim Timecode `tc.ts`) – jede Änderung an einer Formel
beginnt dort. Der Curving-Rechner rechnet mit dem Kern des LED-Wall-Konfigurators und entscheidet
in seinem eigenen nur, was er anzeigt.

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
| **B12** | ATEM: Mischer im Netz suchen | M | – |
| **B27** | Schublade: ziehbare Breite, abhängige Optionen eingerückt, Abweichung von der Vorgabe – Kategorie-Leiste nach B35 neu entscheiden | M | Entscheidung Nr. 19, erst messen |
| **B30** | Stream fürs Heimnetz: QR-Code der Adresse (Player, Stage-Timer) | S | – |
| **B32** | Zahlenfelder wie in Profi-Software: Pfeiltasten, Mausrad, Rechnen im Feld | M | – |
| **B33** | Strg+K: auch Befehle – Ausgabe öffnen, Stream starten, Playlist starten | M | – |
| **B34** | Info-Zeile: kurze Erklärungen je Werkzeug – Video-Player und Stage-Timer erledigt, die übrigen offen | S je Werkzeug | – |
| **B35** | Einstellungen der Werkzeuge aufräumen: Schubladen nach demselben Muster wie der Dialog aus B7 – Schritte 1 bis 4 erledigt, offen die Abnahme am Gerät | M | – (entschieden, Entwurf PLAN-EINSTELLUNGEN) |
| **B37** | Curving-Rechner am Handy: Kopf der Antwort mit „Kreis“ auch mit der Schrift des iPhone in einer Zeile | S | Messung am iPhone, Vorschlag bestätigen |
| **B54** | NovaStar-Steuerung merkt, dass der Prozessor aus ist | S | Prozessor zum Testen |
| **B61** | Video-Player: Bildrate von Wand und Rechner zeigen, Hinweis, wenn sie nicht zusammenpassen | S | Vorschlag bestätigen, zwei Monitore zum Messen |

### B12 – ATEM: Mischer im Netz suchen

**Heute:** Die Adresse des Mischers tippt man in `AtemControl.tsx` von Hand. Der
Netzwerk-Scanner erkennt ATEMs schon: über Bonjour (`_blackmagic._tcp` mit `class=AtemSwitcher`,
Katalog `netscan/geraete.ts`), den Handshake (`probeAtem()` in `netscan/atem.ts`) schickt er nur
noch Blackmagic-Geräten ohne Bonjour (Entscheidung 16.2) – „Suchen“ sollte es ebenso halten.

**So:** Knopf „Suchen“ neben dem Adressfeld: fragt über einen neuen Kanal alle Adressen der
lokalen /24-Netze ab (je Adapter, in Gruppen, mit dem Zeitlimit von `probeAtem`) und zeigt die
Treffer als Liste; ein Klick trägt die Adresse ein. Kein Treffer: „Kein Mischer gefunden – ist
er per Ethernet angeschlossen?“ Die Adressliste und das Gruppieren als reine Funktion.

**Skills:** `atem-steuerung`, `ipc-kanal`. **Abnahme:** Unit-Test der reinen Funktion (Netz
192.168.1.0/24 ohne die eigene Adresse; Netze größer als /24 werden auf das /24 um die eigene
Adresse begrenzt, wie im Scanner). Am echten Mischer von Hand – der Schein-Mischer der E2E
lauscht nur auf 127.0.0.1.

### B27 – Schublade: ziehbare Breite, abhängige Optionen, Abweichung von der Vorgabe

**Stand (17. Dezember 2026):** B35 hat einen Teil vorweggenommen – alle Schubladen stehen seit dem
10. Dezember in Gruppen fester Reihenfolge, Selten Gebrauchtes zugeklappt unter „Erweitert“; die
LED-Wall hat nur noch vier bis fünf Bereiche und scrollt ab Werk nicht mehr (582 px). Die
**Kategorie-Leiste** unten („ein Bereich zur Zeit“) widerspricht B35, Frage 8: Ein Reiter
versteckt die anderen, in der Show braucht man aber Wand und Wiedergabe oder Anzeige und Ablauf
zugleich. **Vorschlag:** Die Leiste entfällt; B27 behält die ziehbare Breite mit zwei Spalten,
die eingerückten abhängigen Optionen und den Punkt bei Abweichung von der Vorgabe mit „Auf
Vorgabe zurück“. Pilot dann am Video-Player (acht Bereiche, 1195 px ab Werk) statt an der
LED-Wall. Offen als [Entscheidung Nr. 19](#entscheidungen); der Text unten ist der Stand vom
6. Dezember.

**Heute:** Die Schublade (`ToolShell`, 360 px, Jingle 400, OSC 380) stapelt ihre Bereiche
(`PanelSection`) in einer Spalte. Bei vielen Bereichen wird es schnell unübersichtlich: LED-Wall
7, Video-Player 6, Video-Generator 5 – im Curving der LED-Wall öffnet eine Wahl weitere Felder,
die wieder weitere öffnen. Es gibt auch Werkzeuge mit wenigen Bereichen und viel Inhalt darin.

**So (Design-Runde vom 6. Dezember 2026, Skizze „Heute / A / B“; gewählt „A + ziehbare Breite“,
erst an einem Werkzeug ausprobieren):**

1. **Erst messen:** je Werkzeug die Höhe des Inhalts der Schublade mit allen Bereichen offen
   (bei 1280 × 800) und die Zahl der Felder je Bereich – die Regel richtet sich nach dem Inhalt,
   nicht nur nach der Zahl der Bereiche (Wunsch von Matthias). Ergebnis als Tabelle hier.
2. **Pilot LED-Wall:**
   - Kategorie-Leiste links in der Schublade: ein Symbol je Bereich (Name im Tooltip und
     darunter klein), ein Bereich zur Zeit. Über dem Bereich seine Zusammenfassung wie heute.
     Gemerkt, welcher Bereich offen ist.
   - Breite per Rand ziehbar (360 bis 640 px, gemerkt je Werkzeug, Doppelklick = Vorgabe); ab
     etwa 560 px stehen die Felder eines Bereichs in zwei Spalten.
   - Abhängige Optionen eingerückt mit einer Linie links, statt irgendwo darunter aufzutauchen.
   - Ein Punkt an Leiste und Bereich, wenn ein Wert von der Vorgabe abweicht; „Auf Vorgabe
     zurück“ je Bereich.
   - Selten Gebrauchtes je Bereich unter „Erweitert“ (zugeklappt, gemerkt).
3. **Danach entscheiden** (am Pilot): welche Werkzeuge die Leiste bekommen (nach der Messung),
   ob die zwei Spalten bleiben, ob es Teil von Muster 1 im Leitbild wird.

Bausteine in `components/ToolShell.tsx` (Leiste, Griff) und `PanelSection` (Punkt, „Erweitert“),
damit jedes Werkzeug sie ohne eigenen Code bekommt. Die Grenze, ab der die Schublade schwebt,
hängt seit B23 an ihrer Breite (`schwebtUnter` in `components/workAreaRaster.ts`) – dort die
gezogene Breite einsetzen.

**Abnahme:** E2E an der LED-Wall: Leiste zeigt die Bereiche, ein Klick wechselt, gemerkt nach
Neustart; Rand auf 600 px ziehen – zwei Spalten, die Arbeitsfläche bleibt in ihrer Stufe (B23);
ein geänderter Wert zeigt den Punkt, „Auf Vorgabe zurück“ nimmt ihn weg. Am Gerät: Ist es
übersichtlicher? Skizze vor dem Bau.

### B30 – Stream fürs Heimnetz: QR-Code der Adresse

**Heute:** Der Bereich „Stream fürs Heimnetz“ in Video-Player und Stage-Timer zeigt die Adressen
als Text; am Handy tippt man `http://<Rechner>:8094/live.ts` ab.

**So (Wunsch vom 6. Dezember 2026):** ein QR-Code je Adresse mit dem vorhandenen Baustein
`components/QrCode.tsx` (wie bei den Fernsteuerungen), groß zum Anklicken. Vorher am Handy
prüfen, was der Code öffnen soll: die nackte Adresse (der Browser lädt die Datei herunter, statt
zu spielen) oder ein Link, den VLC annimmt (Android: `intent:`-Adresse auf VLC, iPhone:
`vlc-x-callback`) – Vorschlag: die Adresse, darunter der Hinweis „in VLC: Netzwerk-Stream
öffnen“, und den VLC-Link nur, wenn er am Gerät geht.

**Abnahme:** E2E: Stream an – QR-Code zeigt die Adresse (Inhalt des Bildes gegen die Adresse);
am Gerät: Code scannen, Stream läuft in VLC.

### B32 – Zahlenfelder wie in Profi-Software: Pfeiltasten, Mausrad, Rechnen im Feld

**Heute:** Es gibt fünf Arten von Zahlenfeldern: `NumberField` und `DecimalField`
(Ordner `components/ui`), `NumField`/`NumInput` der Rechner (`tools/_calc/ui.tsx`), `NumCommit`
der LED-Wall (`tools/led-wall/ui.tsx`) und zwei rohe `type="number"` (NovaStar-Teil der
OSC-Steuerung, Packliste; die vier der NovaStar-Steuerung sind seit W4 `NumberField` und
`DecimalField`). In den ersten vier tun die Pfeiltasten nichts, in den rohen zählen sie
ohne Komma und ohne die Grenzen der App. Rechnen geht nirgends – wer eine halbe Modulbreite oder
ein Drittel von 1920 braucht, rechnet im Kopf.

**So (Design-Runde vom 6. Dezember 2026):** Ein gemeinsames Verhalten für alle Zahlenfelder (ein
Hook, den alle vier Arten nutzen; die rohen Felder ziehen auf `NumberField` bzw. `DecimalField`
um):

- **↑/↓** ändern um den Schritt des Feldes, mit Umschalt um das Zehnfache, mit Alt um ein Zehntel
  (nur Dezimalfelder). Der Wert gilt sofort wie nach Enter, begrenzt auf `min`/`max`.
- **Mausrad** ändert nur, wenn das Feld den Fokus hat und der Zeiger darüber steht. Sonst scrollt
  die Seite wie heute – im Vorbeiscrollen ändert sich nichts.
- **Rechnen im Feld:** „6*0,5“, „1920/3“, „2+0,25“ – ausgerechnet beim Verlassen oder Enter.
  Ein eigener kleiner Leser (+ − * / und Klammern, Komma und Punkt), kein `eval`; rein, mit
  Unit-Test, ohne `api` (die Rechner laufen auch in der PWA).
- **Am Label ziehen** (zweiter Schritt, nur App und Maus): waagerecht ziehen ändert den Wert, mit
  Umschalt schneller. Am Handy bleibt das Label ein Label – dort scrollt der Finger.

**Stolpersteine:** Felder mit `zeigtMeldung` (ATEM) senden jeden Schritt an den Mischer – dort erst
nach dem Loslassen der Taste senden; im Probebetrieb prüfen. `NumberField` lässt heute nur
Ziffern durch (`replace(/[^\d]/g, '')`): für Rechenzeichen lockern, das Ergebnis bleibt
ganzzahlig. Am Handy hat die Zifferntastatur keine Rechenzeichen; die Tastatur je Feld bleibt, wie
sie ist (`inputMode`, Skill `rechner-pwa`). Verknüpfte Felder (`useLinkedFields`) rechnen nach
jedem Schritt nach.

**Abnahme:** Unit-Test des Lesers (Komma, Punkt, Klammern, Division durch null und Text →
ungültig, das Feld springt zurück); Test der Pfeiltasten mit Schritt, Umschalt und Grenzen; E2E:
in der LED-Wall „6*0,5“ und Enter in ein Maßfeld – es steht 3 darin.

### B33 – Strg+K: auch Befehle – Ausgabe öffnen, Stream starten, Playlist starten

**Heute:** Strg+K wechselt nur das Werkzeug (`launcher/SchnellSuche.tsx`; ihre Zeilen sind schon
`Eintrag`, nicht `ToolModule`). Wer eine Ausgabe öffnen oder den Stream
starten will, muss erst ins Werkzeug und dort den Knopf suchen.

**So (Design-Runde vom 6. Dezember 2026):** Dieselbe Suche findet auch Befehle. Jedes Werkzeug
nennt seine in seinem `ToolModule` (im `index.ts` des Werkzeugs, nicht in der lazy geladenen
Seite – die Suche darf kein Werkzeug laden). Die ersten Befehle (Vorschlag, vor dem Bau
festlegen): Ausgabe von Testbild, Player und Timer öffnen bzw. schließen, Stream und NDI starten
bzw. stoppen, „Playlist starten: <Name>“ (die Namen kommen vom main; `replace` mit `name`, damit ihr Reiter ▶ trägt), Timer starten bzw. pausieren,
Show-Modus an/aus (F28), Notfall (F23). Ausgeführt über `api` auf demselben Weg wie die Knöpfe im
Werkzeug – keine zweite Logik. In der Liste stehen Werkzeuge oben, Befehle darunter; ein Befehl,
der etwas live schaltet, zeigt den Monitor und den roten Punkt (Rot-Regel). Wie B2 nicht in der
Kundenansicht, in Ausgaben und in den Fenstern der kleinen Werkzeuge.

**Stolpersteine:** Nur Befehle für das, was der main ohne offenes Werkzeug kann (Player, Timer,
Stream, Ausgaben). Was nur im Fenster läuft (Testton, `useAktivMelden`), öffnet das Werkzeug statt
eines Befehls. Neue Befehle kommen in die Liste der Kürzel (`lib/kuerzel.ts`), wenn sie eins haben.

**Abnahme:** Unit-Test der Suche über Werkzeuge und Befehle (Reihenfolge, Treffer); E2E:
Strg+K, „testbild ausgabe“, Enter – das Ausgabefenster ist offen; noch einmal Strg+K – oben
steht „Testbild-Ausgabe schließen“.

### B34 – Info-Zeile: kurze Erklärungen je Werkzeug

**Wunsch** (Matthias, 10. Dezember 2026): Fährt die Maus über einen Knopf, eine Einstellung, eine
Auswahl oder eine Anzeige, steht im freien Platz der Kopfzeile eine kurze Beschreibung oder
wenigstens der Name – wie die Info-Ansicht unten links in MadMapper oder Ableton.

**Heute:** Der Mechanismus steht (10. Dezember 2026, s. „Erledigt“, auch Linie und zwei Zeilen):
Die Info-Zeile zeigt fett den Namen und den ersten Satz der Erklärung des Elements unter der Maus
oder im Tab-Fokus (`components/InfoZeile.tsx`, Suche in `lib/infoZeile.ts`), fließend über
höchstens zwei Zeilen. Den Namen hat fast alles. Video-Player und Stage-Timer haben seit dem
24. Dezember 2026 überall einen Satz (s. „Erledigt“), in den übrigen Werkzeugen steht einer nur,
wo es schon einen `hint` (ⓘ), einen `title` oder eine Beschreibung gibt.

**So:** je Werkzeug ein kurzer Satz für jedes Bedienelement ohne Erklärung: an Feldern als `hint`
(dann auch hinter dem ⓘ), an Knöpfen und Anzeigen als `data-info` (nur die Info-Zeile), an den
Bausteinen als `info` (Skill `neues-werkzeug`). Ein Satz, der sagt, was passiert, nicht was das
Element ist („Blendet über die eingestellte Zeit zum nächsten Clip“), am Code nachgeprüft. Die Sätze in
Video-Player und Stage-Timer passen so, und die verzögerten Tooltips (`title`) bleiben daneben stehen
(Abnahme am 25. Dezember 2026) – die übrigen Werkzeuge können drankommen.

**Abnahme:** im jeweiligen Werkzeug jedes Bedienelement anfahren – die Zeile zeigt einen Satz;
`e2e/info-zeile.mjs` um je einen Schritt ergänzen (`ohneSatz()` nennt, was fehlt).

### B35 – Einstellungen der Werkzeuge aufräumen

**Heute:** Die globalen Einstellungen sind seit B7 und B9 (10. Dezember 2026) ein Dialog mit vier
Bereichen. Die Einstellungen der Werkzeuge stehen weiter in ihrer Schublade, jedes Werkzeug mit
eigener Auswahl, Reihenfolge und eigenen Namen (Wunsch von Matthias am 10. Dezember 2026:
„eigentlich dachte ich auch an die Tool-bezogenen Einstellungen … können aber später folgen“).
Die Bestandsaufnahme mit Messwerten, Befunden, Vorschlag und Skizze steht im Entwurf
[PLAN-EINSTELLUNGEN.md](PLAN-EINSTELLUNGEN.md): 14 Werkzeuge mit Schublade, der Video-Player
scrollt ab Werk 2,1-fach, das Mini-Manual 3,2-fach; acht Abschnitte enthalten Aktionen, drei sind
Eigenschaften der Auswahl, manches steht doppelt.

**So (Vorschlag im Entwurf):** vier Gruppen in fester Reihenfolge – Inhalt, Ablauf, Ausgaben (immer
NDI, Stream fürs Heimnetz, Handy), Erweitert; Aktionen in Leiste oder Arbeitsfläche, Verwaltung
von Vorlagen in ein Menü der Leiste; zuerst Video-Player und Stage-Timer nach der Skizze
(`docs/bilder/schublade-player-timer.svg`, dazu `schublade-led-wall.svg`), danach die übrigen Werkzeuge in vier Schritten.

**Entschieden** am 10. Dezember 2026 an einer Vergleichsseite mit echten Aufnahmen: alle neun
Vorschläge des Entwurfs angenommen, die Skizzen freigegeben. Dazu zwei Wünsche von Matthias: ein
Schalter „Überschriften | Linien“ für die Gruppen im Einstellungs-Dialog unter „Darstellung“, und
das Modul des LED-Wall-Konfigurators als Knopfgruppe oben in der Arbeitsfläche wie „Timer oder
Uhr“ (die Schublade scrollt dann bei 1366 × 768 nicht mehr). Einzelheiten im Entwurf unter
„Entschieden“.

**Stand:** Alle vier Schritte erledigt (10. Dezember 2026, s. „Erledigt“): Baustein `PanelGroup`
mit dem Schalter, Video-Player und Stage-Timer geordnet; NDI und Auflösung als gemeinsame
Bausteine; Aktionen aus den Schubladen (Menü „Vorlagen ▾“), Encoder und Anmeldung für yt-dlp im
Dialog; die übrigen zwölf Werkzeuge in der Ordnung, mit der Gruppe „Auswahl“, dem Modul der
LED-Wand in der Arbeitsfläche und den Prüflisten des Mini-Manuals über der Vorschau. Offen ist
die [Abnahme am Gerät](#abnahmen-am-gerät); danach den Entwurf in `docs/WERKZEUGE.md` überführen
(dort steht schon alles bis auf die Messwerte und die Fragen) und löschen.

**Abnahme:** je Schritt ein E2E-Schritt (Gruppen in fester Reihenfolge, drei Ausgaben mit denselben
Namen in jedem Werkzeug), die Messwerte aus dem Entwurf vorher und nachher, Abnahme am Gerät.

### B37 – Curving-Rechner am Handy: Kopf der Antwort mit „Kreis“ in einer Zeile

**Heute** (gemessen bei B36 am 21. Dezember 2026 im Browser-Bereich, 393 × 710, grober Zeiger):
Mit „Kreis“ stehen im Kopf der Antwort „12 Module · je 30°“ (20 px fett) und rechts
„R 0,955 m ⓘ“, Platz sind 301 px. Mit Segoe UI (Windows, ähnlich Roboto unter Android) brauchen
die acht Vollkreise 268 bis 295 px – alles in einer Zeile, die Seite ist 651,5 px hoch. Mit
Tahoma, nachgestellt für die breitere Schrift SF von macOS und iPhone, brauchen sechs der acht
302 bis 320 px (nur 45° und 40° passen): Der Radius rückt in eine zweite Zeile, die Seite wird
679,5 px hoch und scrollt um 23 px. Ob SF wirklich so breit ist, zeigt erst das iPhone. Mit einem
Scrollbalken (Browser am Rechner, Fenster der App: 10 px) fehlen auch mit Segoe bei
„16 Module · je 22,5°“ 4 px – das kommt nur vor, wenn die Seite ohnehin scrollt.

Nebenbei: Mit „Segment“ steht nach jeder geänderten Eingabe „Zurücksetzen“ unter der Karte; nach
derselben Rechnung (Knopf 32 px, Abstand 16) ist die Seite dann 705 px hoch, nur der Knopf liegt
unter dem Rand. Nichts geplant – Antwort, Draufsicht, Felder und Liste bleiben sichtbar.

**So:** erst am iPhone nachsehen ([Abnahme](#abnahmen-am-gerät) „Seit B36“). Bricht der Kopf dort
um: (Vorschlag: mit „Kreis“ im Kopf nur „12 Module“ – der Winkel je Modul steht direkt darunter in
der Zeile „Winkel je Modul 12 × 30°“ und in der markierten Zeile der Liste.) Das weicht von der
Skizze `docs/bilder/curving-rechner-handy.svg` ab („12 Module · je 30°“) – erst bestätigen.

**Abnahme:** im Browser-Bereich mit `*{font-family:Tahoma !important}` alle acht Vollkreise
höchstens 657 px hoch; die Kreis-Messung in `e2e/layout.mjs` gilt dann auch unter macOS (heute nur
unter Windows).

### B54 – NovaStar-Steuerung merkt, dass der Prozessor aus ist

**Heute** (bei F26 aus dem Code gelesen, nicht nachgestellt, 24. Dezember 2026): Geht der Prozessor ohne
Abmeldung aus (Strom weg, Kabel gezogen), bleibt die Steuerung auf „verbunden“, bis ein Befehl scheitert,
und auch das erst, wenn das Betriebssystem aufgibt. Seit F26 hält diese Verbindung den Rechner wach: Wer
nach der Show nicht trennt, dessen Laptop schläft nicht ein.

**So:** `setKeepAlive` am Socket in `novastar/novastarService.ts`: Das Betriebssystem fragt in Pausen nach,
ohne Befehl an den Prozessor. Kommt keine Antwort, folgt `close`, und das Werkzeug zeigt „getrennt“.
Ob der Prozessor diese Nachfragen verträgt, zeigt nur das Gerät.

**Abnahme:** am Prozessor: Strom weg – nach höchstens zwei Minuten „getrennt“; eine Stunde verbunden ohne
Bedienung – kein Abriss. Ein Schein-Gerät auf 127.0.0.1 zeigt das nicht: Dort antwortet das
Betriebssystem weiter.

### B61 – Video-Player: Bildrate von Wand und Rechner zeigen

**Frage** (Matthias, 26. Dezember 2026): Eine Bildrate für die Wand ist nicht einstellbar. Läuft alles in
der Rate der Inhalte, oder schickt der Player, was das Gerät verlangt?

**Heute** (Code und Quelltext von Chromium gelesen, nicht gemessen – dafür braucht es zwei Monitore): Der
Ausgang sendet immer, was Windows für diesen Monitor eingestellt hat. Der Clip ändert daran nichts, seine
Bilder werden wiederholt: 25 und 50 Bilder/s gehen auf 50 Hz auf, 30 und 60 auf 60 Hz; 25 auf 60 Hz ruckelt
leicht. Beim Import behält ein Clip seine Rate (schwankende wird gleichmäßig, Halbbilder 25i werden 50
Vollbilder). Ihn umzurechnen macht nichts glatter. NDI und Stream haben ihre eigene Bildrate in der
Schublade.

**Der Haken:** Unter Windows gibt der Hauptbildschirm den Takt für alle Fenster vor (`vsync_thread_win_dxgi.cc`
in Chromium). Läuft der Laptop mit 60 Hz und die Wand mit 50 Hz, ruckelt auf der Wand auch ein Clip mit 50
Bildern/s leicht. In der App sieht man davon nichts, die Hz nennt nur der Show-Check.

**So (Vorschlag):** Die Auswahl des Monitors nennt die Hz („Monitor 2 – 1920×1080 · 50 Hz“). Laufen
Hauptbildschirm und Wand verschieden, sagt es die Schublade bei der Wand, mit dem Knopf zu den
Anzeigeeinstellungen aus dem Show-Check; ebenso, wenn die Rate des laufenden Clips nicht aufgeht. Die App
stellt nichts um und rechnet nichts um.

**Vor dem Bau:** am Gerät nachmessen, ob der Haken stimmt (Laptop 60 Hz, Wand 50 Hz, Clip mit 50
Bildern/s; danach beide auf 50 Hz). Ruckelt es nicht, bleibt nur die Anzeige der Hz.

**Abnahme:** Unit-Test der Regel, welche Rate worauf aufgeht (auch 23,976 und 29,97); E2E: Die Auswahl
nennt die Hz.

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

Ausgearbeitete Pakete, darunter die Wünsche je Werkzeug und die Verzahnung.

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **F1** | Sicherung und Umzug auf einen anderen Rechner | L | eigener Entwurf nötig |
| **F2** | Show-Datei: OSC, Jingle, Timer, Packliste in der `.mottul` | M je Werkzeug | – |
| **F3** | Stage-Timer: bis Uhrzeit, Ablauf einfügen | S–M | – |
| **F22** | Netzwerk-Scanner, Stufe 2: PJLink-Suche, Art-Net, Allen & Heath, Brompton-Prozessoren | M | Mitschnitte vom Gerät |
| **F23** | Notfall-Knopf: alle Ausgaben schwarz, alles stumm | M | Skizze (Fragen entschieden) |
| **F24** | Wiederaufnahme nach einem Absturz | M–L | – (Fragen entschieden) |
| **F27** | Projektkopf: ein Name und ein Kunde je Projektdatei | M | – |
| **F28** | Show-Modus: was zerstört, ist gesperrt; Live-Knöpfe groß | M | – |
| **F29** | Arbeitsplätze: Werkzeuge, Ausgaben und Monitore als Einrichtung speichern | M–L | besser nach F24 |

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

### F3 – Stage-Timer: bis Uhrzeit, Ablauf einfügen

Zwei unabhängige Pakete (das dritte, der Schnellstart, ist seit dem 24. Dezember 2026 gebaut):

- **Bis Uhrzeit (M):** ein Abschnitt, der auf eine Uhrzeit herunterzählt („Beginn 20:00“).
  Zustand und Ablauf leben im main (`stageTimer.ts`); auch die Fernsteuerung und die
  Bühnen-Anzeige müssen ihn kennen (Skill `fernsteuerung-seite`).
- **Ablauf einfügen (S–M):** Zeilen aus Excel einfügen („Titel ⇥ Dauer“, auch „Redner ⇥ Titel ⇥
  Dauer“), Dauer als `mm:ss` oder Minuten. Reiner Leser mit Tests, Vorschau vor dem Übernehmen.

### F22 – Netzwerk-Scanner, Stufe 2

**Wozu:** F21 hat dem Scanner beigebracht, was sich aus veröffentlichten Formaten sicher bauen
ließ (siehe [Erledigt](#erledigt--nicht-neu-planen), die Funktionen in `docs/WERKZEUGE.md`). F22
bringt den Rest – je Abfrage erst, wenn eine echte Antwort mitgeschnitten ist (Matthias oder ein
Kollege mit Wireshark, anonymisiert): ohne Mitschnitt kein Leser. Es gelten die Regeln aus
[Entscheidung 16](#entscheidungen) und dem Skill `netzwerk-scanner` (nur lesen, Katalog, Test
der gesendeten Pakete, „Nur zuhören“).

**Heute** (nach F21, 4. Dezember 2026): Projektoren erkennt der Scanner nur am offenen TCP-Port
4352, Art-Net-Geräte gar nicht. Allen & Heath und Brompton stehen nicht unter eigenem Namen im
MAC-Register des IEEE (MA-L, MA-M und MA-S, Stand Dezember 2026) – anders als geplant erkennt F21
sie also auch nicht an der MAC; die Regeln im Katalog greifen erst, wenn sie dort auftauchen.

| Gerät | Abfrage | Liefert | Quelle |
| ----- | ------- | ------- | ------ |
| **Projektoren** (PJLink) | PJLink-Suche `%2SRCH` an UDP 4352 (Broadcast), Antwort `%2ACKN=<MAC>`; die Kennung `PJLINK 0`/`PJLINK 1` lesen, die der Projektor beim Verbinden selbst schickt | MAC, „PJLink mit/ohne Passwort“ | [PJLink](https://pjlink.jbmia.or.jp/english/) Class 2 (JBMIA); Suche an UDP 4352 auch in den Handbüchern von Canon, Epson, Fujifilm |
| **Art-Net** (Knoten, Lichtpulte) | ArtPoll (OpCode 0x2000, ohne Diagnose) an UDP 6454, Antwort ArtPollReply (0x2100) | Kurz- und Langname, ESTA-Hersteller | Art-Net 4 (Artistic Licence); [Wireshark: Art-Net](https://www.wireshark.org/docs/dfref/a/artnet.html) |
| **Allen & Heath** (Qu, SQ, CQ, dLive, Avantis) | `<Familie> Find` (`SQ`, `Qu-567`, `GLD`, `Bridge`, `TLD`) an UDP 51320, das Pult antwortet von Port 51320 | Familie | [Qu MIDI Protocol V1.9](https://www.allen-heath.com/content/uploads/2023/06/Qu_MIDI_Protocol_V1.9.pdf) (nur eine TCP-Verbindung); Port 51320 laut A&H-Forum; die „Find“-Texte nur aus dem nachgebauten [OpenMix](https://github.com/OpenMix-dev/OpenMix) |
| **Brompton Tessera** (SX40, S8, S4, M2) | einmal `GET http://<ip>/api/…` der „IP Control API“, nur an Geräte, die schon als Brompton erkannt sind. Woran das vor der Frage geht (Bonjour? MAC-Block eines Zulieferers?), zeigt erst ein Mitschnitt – ein GET an jede Web-Oberfläche kommt nicht in Frage | Modell, Name | Companion-Modul [brompton-tessera](https://github.com/bitfocus/companion-module-brompton-tessera) (HTTP an Port 80, Pfad `/api/`) |

**An Mitschnitten prüfen** (F21 hat es nach den Quellen gebaut, belegt ist es noch nicht):

- ATEM: Steht das Modell im TXT-Schlüssel `name` von `_blackmagic._tcp`?
- Midas M32: Antwortet es auf `/xinfo` wie das X32, und wie heißen M32C und M32R im Modellfeld?
- Dante: Stehen Hersteller und Modell in den TXT-Schlüsseln `mf` und `model`?
- Shure-Funkempfänger (ULX-D, QLX-D, Axient Digital, SLX-D): Melden sie `_shure._tcp` mit TXT
  `model` wie SCM820 und DCA901?
- Sennheiser EW-DX ab Firmware 4.0 (SSCv2): Diensttyp `_ssc._tcp`?

**Stolpersteine:**

- **Allen & Heath:** Der Qu lässt nur **eine** TCP-MIDI-Verbindung zu (Qu MIDI Protocol V1.9),
  SQ und CQ nutzen denselben Port 51325. Dort nie anklopfen – `PROBE_PORTS` tut es nicht, ein
  Test hält das fest. Ob der alte Qu-16 auf „Find“ antwortet und auf welchen Text, ist offen
  (OpenMix schickt `Qu-567 Find` für die neue Serie).
- **Antworten an feste Ports:** Auf die PJLink-Suche antwortet der Projektor an UDP 4352 des
  Fragenden, Art-Net an 6454. Hält eine andere Software den Port (QLC+, grandMA onPC, Resolume),
  bleibt die Rundfrage aus; der Scan schreibt es ins Protokoll. X32 und WING antworten dagegen an
  den Absender-Port.
- **NovaStar:** Das Modell stünde in Register 0x02 (Companion liest es nach dem Verbinden,
  „0475“ = NovaPro UHD), lesen ginge aber über die Steuerverbindung – nicht in F22.
- **Lizenzen:** OpenMix steht unter GPL-3.0 – nur die Fakten (Port, Texte) übernehmen, keinen
  Code; ebenso bei den Companion-Modulen nur Ports, Diensttypen und Formate.

**Abnahme F22:** je Abfrage ein Eintrag im Katalog `netscan/geraete.ts` mit Leser und einem Test
gegen den Mitschnitt (unter `netscan/antworten/`, mit Quelle); der Test der gesendeten Pakete
(`netscan/senden.test.ts`) kennt die neuen Pakete, je Rundfrage höchstens zwei; mit „Nur zuhören“
gehen nur Rundfragen, nie TCP. Am Gerät: siehe [Abnahmen am Gerät](#abnahmen-am-gerät).

### F23 – Notfall-Knopf: alle Ausgaben schwarz, alles stumm

**Heute:** Läuft etwas Falsches auf der Wand, muss man die richtige Ausgabe finden und schließen
oder stoppen – je Werkzeug anders. Es gibt keinen einen Hebel.

**So (Richtung):** Ein Kürzel und ein Knopf, die alles, was `laufendStand()`
(`beenden/laufend.ts`) als Bild oder Ton meldet, auf einmal schwarz bzw. stumm schalten:
Testbild, Player, Timer, NDI und Stream schwarz, Player, Jingle und Testton stumm. Diese Wege stehen
schon beisammen, mit Ziel und Beenden (`WEGE` in `live/jetztLive.ts`, aus F25). Der main wertet
das Kürzel aus (wie Esc in den Ausgaben, `outputWindow.ts`), damit es auch in einer Ausgabe mit
Fokus wirkt. Danach zeigt jedes Werkzeug, dass es im Notfall-Zustand ist (Rot-Regel: das ist kein
„live“). Eintrag in der Liste der Kürzel (`lib/kuerzel.ts`).

**Entschieden am 6. Dezember 2026** (alle Vorschläge angenommen; vor dem Bau eine Skizze):

- Schwarz und stumm **halten**: Die Ausgaben bleiben offen, ein zweiter Druck oder „Weiter“ holt
  den Stand zurück – die Fenster bleiben, wo sie sind, und es geht ohne Suchen weiter.
- Kürzel **Strg+Leertaste** (blind mit einer Hand, fällt nicht aus Versehen; Esc bleibt, was es
  ist).
- Nur, wenn ein Fenster der Mottulbox den Fokus hat (auch eine Ausgabe), nicht systemweit.
- Auch per Handy (Fernsteuer-App) und OSC, als eigener Befehl – erst nach S1 (PIN).
- Kein Fade to Black am ATEM: Der Mischer hat seinen eigenen Hebel.

**Abnahme:** E2E: Testbild und Timer-Ausgabe offen, Player spielt → Kürzel → alle Ausgaben
schwarz (Pixel prüfen), Player stumm, Fenster offen; zweiter Druck → alles wie vorher.

### F24 – Wiederaufnahme nach einem Absturz

**Heute:** Stürzt die App ab oder geht der Rechner aus, startet sie mit dem Startbildschirm –
Ausgaben, Wiedergabe und Timer müssen von Hand wiederhergestellt werden, während das Publikum
eine schwarze Wand sieht. Abschnitte und Restzeit des Timers liegen schon in settings.json,
die Playlist des Players ebenso.

**So (Richtung):** Der main schreibt beim Start eine Marke „läuft“ in den Benutzerordner und
löscht sie beim geordneten Beenden (`shutdown.ts`). Findet er sie beim nächsten Start, war es
ein Absturz: Dann bietet der Startbildschirm an, wiederherzustellen, was laut dem zuletzt
gespeicherten `laufendStand()` lief – Ausgaben auf demselben Monitor, Player an derselben Stelle
der Playlist, Timer mit der Restzeit. Gespeichert wird der Stand bei jeder Änderung, gedrosselt.
Denselben Weg „Einrichtung wiederherstellen“ nutzt F29 (Arbeitsplätze) – als eine Funktion im
main bauen, nicht zweimal.

**Entschieden am 6. Dezember 2026** (alle Vorschläge angenommen):

- Fragen, mit „Alles wiederherstellen“ als Vorgabe – nach 10 Sekunden ohne Antwort von selbst.
- Timer: um die vergangene Zeit weitergezählt – die Uhr im Saal lief weiter.
- Player: derselbe Eintrag an derselben Stelle im Clip, pausiert – nichts läuft ungewollt los.
- Fehlt der Monitor einer Ausgabe, öffnet sie nicht; das Angebot sagt, warum.

**Abnahme:** E2E: Ausgaben öffnen, Prozess hart beenden, neu starten → Angebot erscheint,
„Wiederherstellen“ öffnet dieselben Ausgaben; nach geordnetem Beenden erscheint nichts.

### F27 – Projektkopf: ein Name und ein Kunde je Projektdatei

**Heute:** Die LED-Wall hat eigene Felder „Projektname“ und „Kunde“ (Bereich „Projekt“, im
Abschnitt `ledWall`); die Projektdatei (`.mottul`) hat nur ihren Dateinamen. Beide können
verschieden heißen – das verwirrt (Design-Runde vom 6. Dezember 2026). Die Anleitung kennt keinen
Kunden.

**So (entschieden am 6. Dezember 2026, „Kopf in der Projektdatei“):** Name und Kunde stehen
einmal im Kopf der `.mottul` (neben `abschnitte`, `shared/projectFile.ts`). Jedes Werkzeug, das
an die Datei gebunden ist, zeigt und ändert dieselben; der Dateiname wird beim ersten Speichern
aus dem Namen vorgeschlagen. Ohne Datei arbeitet jedes Werkzeug wie heute für sich – es bleibt
bei Festlegung 6 des [Mini-Manual-Entwurfs](PLAN-MINI-MANUAL.md#grundsatz): kein app-weites
„aktives Projekt“. Die LED-Wall liest den Kopf statt ihrer Felder; PDF und Vorlagen bekommen den
Namen daher (Vorlagen brauchen dann einen eigenen Namen, heute heißen sie nach dem Projektnamen).

**Stolpersteine:** Eine ältere Mottulbox kennt den Kopf nicht und würde ihn beim Speichern
verlieren – darum schreibt die LED-Wall Name und Kunde für eine Übergangszeit zusätzlich in ihren
Abschnitt (Schema-Version hoch), und beim Öffnen gewinnt der Kopf. Zwei Werkzeuge an derselben
Datei ändern den Kopf: dieselbe Konfliktprüfung wie für Abschnitte (`projectFileCore.ts`). Skill
`projektdatei` nachziehen.

**Abnahme:** Tests in `projectFileCore` (Kopf lesen, schreiben, Konflikt, alte Datei ohne Kopf
übernimmt Name und Kunde aus `ledWall`); E2E: LED-Wall-Datei speichern, in der Anleitung
öffnen – derselbe Name; Name ändern – die LED-Wall zeigt ihn nach dem Neuladen.

### F28 – Show-Modus: was zerstört, ist gesperrt; Live-Knöpfe groß

**Heute:** Nur die ATEM-Steuerung hat eine Sperre (`atem:sperre` in `AtemControl.tsx`): Maus und
Tastatur schalten dort nichts. In allen anderen Werkzeugen steht mitten in der Show alles offen:
„Bibliothek leeren …“ und „Playlist leeren …“ sind zwei Klicks entfernt, „Vorlage laden“ ersetzt
die Wand, „Neu“ im Datei-Menü leert das Werkzeug, eine aufgezogene Schublade verdeckt die Vorschau.

**So (Richtung, Design-Runde vom 6. Dezember 2026):** Ein Schalter „Show-Modus“ im App-Menü
(`components/app/AppMenu.tsx`) und als Kürzel (Eintrag in `lib/kuerzel.ts`). Der Zustand steht in
settings.json, damit alle Fenster und der main ihn kennen und er einen Neustart übersteht (F24).
Im Show-Modus:

- Rückfragen mit `danger` öffnen nicht, sondern melden „Im Show-Modus gesperrt“ – zentral im
  Handler von `dialog:confirm` (`api.confirm`), damit kein Werkzeug es vergisst. Die Werkzeuge
  grauen dieselben Einträge aus (ein gemeinsamer Hook), damit niemand erst klickt.
- Im Datei-Menü (`ProjectFileMenu`) sind „Neu“, „Öffnen …“ und „Vorlage laden“ gesperrt;
  Speichern geht.
- Die Schubladen schließen beim Einschalten.
- Der Ausgabe-Knopf der Leiste (`ToolBar`) und Start/Stopp werden größer – ein Ziel, das man im
  Halbdunkel trifft.
- Jedes Fenster zeigt den Modus in der Kopfleiste, als Hinweis, nicht rot (Rot-Regel).

Bedienen bleibt: Abspielen, Ausgaben, Lautstärke, Timer. Die ATEM-Sperre bleibt eigenständig (sie
sperrt auch das Schalten); Notfall-Knopf (F23) und „Jetzt live“ am Startbildschirm wirken weiter (dessen
Rückfrage trägt deshalb kein `danger`).

**Vor dem Bau klären (mit Vorschlag):** Schubladen nur zu oder ganz gesperrt? (Vorschlag: zu,
Aufziehen geht – Lautstärke und Pegel braucht man auch in der Show.) Welches Kürzel? (Nicht
Strg+Leertaste – das ist F23 –, nicht Strg+Umschalt+K – das ist die Kundenansicht.) Gilt er auch
auf den Handy-Steuerseiten? (Vorschlag: Sie haben heute nichts Zerstörendes – prüfen, dann bleibt
es so.)

**Vorher prüfen:** alle `danger: true` und alle Löschen- und Leeren-Knöpfe auflisten, auch die ohne
Rückfrage (`grep -rnE "danger: true|leeren|Trash2" src/renderer`), etwa „Liste leeren“ in
Medien-Info und RTA.

**Abnahme:** Test des Handlers: Im Show-Modus gibt `dialog:confirm` mit `danger` ohne Dialog
„nein“ zurück, ohne `danger` fragt er wie heute; E2E: Show-Modus an – im Player ist „Bibliothek
leeren …“ ausgegraut, im Datei-Menü der LED-Wall „Neu“, die Schublade ist zu; aus – alles wie
vorher.

### F29 – Arbeitsplätze: Werkzeuge, Ausgaben und Monitore als Einrichtung speichern

**Heute:** Kleine Werkzeuge merken Lage und Breite (`toolWindowBounds` in settings.json), jede
Ausgabe ihren Monitor. Welche Werkzeuge und Ausgaben zusammen offen sind, merkt sich nichts: Wer
jede Woche dieselbe Show fährt, öffnet jedes Mal dieselben Fenster von Hand und zieht sie auf
dieselben Monitore.

**So (Richtung, Design-Runde vom 6. Dezember 2026):** Im App-Menü „Arbeitsplätze“: „Jetzigen
Stand speichern als …“ mit Namen, darunter die Liste zum Öffnen, Umbenennen und Löschen.
Gespeichert wird, was offen ist: das Werkzeug im Hauptfenster, die kleinen Werkzeuge mit Lage,
die Ausgaben mit Monitor bzw. `'fenster'`. Nicht gespeichert werden Inhalte (Playlist,
Timer-Abschnitte, Wand) – die gehören in die Projektdatei (F2). Vor dem Öffnen eine Liste wie bei
F24: was aufgeht und auf welchem Monitor; fehlt ein Monitor, bleibt die Ausgabe zu, und die Liste
sagt, warum. Hergestellt wird über dieselbe Funktion wie bei F24 – darum besser danach.

**Vor dem Bau klären (mit Vorschlag):** Gehört ein Arbeitsplatz auch in die Projektdatei? (Vorschlag:
nein – er hängt am Rechner und seinen Monitoren, die Projektdatei soll auf jedem Rechner gehen.)

**Abnahme:** Unit-Test: Speichern, Lesen, fehlender Monitor; E2E: zwei Werkzeuge und die
Testbild-Ausgabe im Fenster öffnen, als Arbeitsplatz speichern, alles schließen, Arbeitsplatz
öffnen – dieselben Fenster und dieselbe Ausgabe sind da.

### Wünsche je Werkzeug

Funktionen nach Show-Bedarf. Noch keine Aufträge: Wer einen Punkt umsetzt, arbeitet ihn zuerst als
Paket aus (Heute, So, Abnahme) und lässt es freigeben.

| Punkt | Werkzeug | Inhalt |
| ----- | -------- | ------ |
| **F6** | OSC-Steuerung | MadMapper-Vorlagen (Surfaces, Medien, Cues) – bisher gibt es nur Beispiel-Kacheln |
| **F7** | OSC-Steuerung | „Restzeit aus OSC-Position“: Anzeige-Modus, der aus der eingehenden MadMapper-Position (0–1) und einer eingetragenen Clip-Dauer die Restzeit als mm:ss errechnet – MadMapper liefert nur die Position. Die Restzeit des eigenen Video-Players kann die Anzeige schon |
| **F8** | OSC-Steuerung | OSC-Trigger aus anderen Werkzeugen: Jingle-Player, Stage-Timer und Video-Player senden OSC |
| **F9** | OSC-Steuerung | Weitere Bedienelemente: Auto-Center-Fader/Wippe (federt in die Mitte zurück – Jog, PTZ, Speed), Tap-Tempo/BPM, Set-Wechsel-Knopf, Farbregler wahlweise vertikal |
| **F10** | NovaStar-Steuerung | Testbild; Ist-Zustand vom Gerät lesen (heute zeigt die Oberfläche den zuletzt gesendeten Stand – seit W4 beginnt sie nach dem Schließen des kleinen Fensters wieder bei 100 %, die Verbindung bleibt); weitere Modelle (VX-Serie, MCTRL) |
| **F11** | Video-Player | Logo-Overlay (PNG mit Alpha; Größe, Position, Deckkraft – als Ebene, nicht eingebacken) |
| **F12** | Video-Player | Playlist beim Start der App von selbst starten, Loop und Zufall über einen Neustart merken – heute heißt es nach dem Einschalten „Playlist antippen“ |
| **F13** | Video-Konverter | ProRes auf der GPU auch unter Windows/Linux (ffmpegs neuer `prores_ks_vulkan`) prüfen; ProRes 4444 mit Alpha über VideoToolbox freigeben, sobald auf einem Mac bestätigt (heute geht Transparenz bewusst über die CPU) |
| **F14** | Stage-Timer | Steuerung per OSC (Start, Pause, ±1 min aus Companion oder Stream Deck) – heute nur über die HTTP-Fernsteuerung ([FERNSTEUERUNG.md](FERNSTEUERUNG.md#steuern-aus-eigenen-programmen)) |
| **F15** | Testbildgenerator | AV-Sync auch als Video mit Ton exportieren (für Medienserver und Player ohne Mottulbox) |
| **F16** | Jingle-Player | Ducking, MIDI-Pads |
| **F17** | Manuals-Bibliothek | OCR für gescannte PDFs; Stecker-/Kabel-Kompendium mit Pin-Belegungen, Steckertypen und technischen Daten |

### Verzahnung

Was heute zwischen den Werkzeugen übergeben wird, steht in
[WERKZEUGE.md](WERKZEUGE.md#übergaben-zwischen-werkzeugen). Geplant, ebenfalls erst auszuarbeiten:

| Punkt | Inhalt |
| ----- | ------ |
| **V1** | **Übergabe-Speicher verallgemeinern.** Heute gibt es nur einen NovaStar-IP-Slot (gilt nur im selben Fenster; die NovaStar-Steuerung bekommt die IP seit W4 über ihren gemerkten Stand); deshalb setzt „IP in der OSC-Steuerung verwenden“ nur die NovaStar-IP, nicht das OSC-Ziel. Ein Slot „Wert + Zielwerkzeug“ ist die Grundlage für alles Weitere – auch für „In der ATEM-Steuerung verwenden“ im Netzwerk-Scanner (bis dahin sucht B12 den Mischer selbst) und für „In den LED-Wall-Konfigurator übernehmen“ im Curving-Rechner (entschieden am 28. November 2026: erst mit V1) |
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
- **Die Oberfläche** (Formular und Vorschau) bleibt eine Seite: W5 ist entfallen, weil die
  Vorschau neben dem Formular klebt und beim Bearbeiten im Bild bleibt (siehe
  [Erledigt](#erledigt--nicht-neu-planen)); seit B38 kleben auch die Leiste der Kapitel und der
  Kopf der Vorschau.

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
ffmpeg“ sah das nicht). Seit ST6 (Dezember 2026, #289 und #290) liegen
die Bilder des Players im Strom nach ihrer Kennung: Der Spiegel zeichnet Video und Kennung
selbst, ffmpeg zählt die Bilder, und der Bildtakt legt jedes auf seinen Platz – auch wenn der
main stockte und die paints gestaut ankommen; der Stage-Timer bekommt den Bildtakt mit der
Ankunftszeit. Seit dem 4. Dezember folgt der Ton seiner Renderzeit auf 10 ms statt 40: Setzte die
Ton-Ausgabe kurz aus, lag er vorher bis zu 40 ms zu früh (macOS-Runner). Seit ST8 trägt jedes
Bild als Kennung, wann die Medien-Uhr bei ihm stand – nach derselben Uhr läuft der Ton, der
Ausgleich der Verspätung des Spiegels ist weg. Seit ST9 (18. Dezember) steht ein Auftrag zurück,
solange eine Ausgabe läuft, und nach einem Stau verwirft der Stream ihn; seit ST10 warten neue
Aufträge ganz, solange Player und Stage-Timer zugleich senden. Offen für die Mottulbox:

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **ST4** | Ankündigen per mDNS (Dienst _mottulbox._tcp, TXT: Name, Pfad /live.ts, Werkzeug), Feld „Name“ im Bereich „Stream fürs Heimnetz“; abmelden beim Stoppen und Beenden | M | Stufe 3 im Heimkino-Projekt (Empfang mit Adresse von Hand) |
| **ST5** | Doku für Anwender (Seite oder Abschnitt zum Stream, Eintrag im README) | S | ST4 |
| **ST11** | Erfassung in Stream-Größe: Bilder ohne Kopie im main an ffmpeg (erst messen) | L | zwei Streams mit Import kommen in der Praxis vor |

**ST11 – Erfassung in Stream-Größe (erst messen).** *Heute:* Senden Player und Stage-Timer je
einen Stream, wartet ein neuer Auftrag, bis einer endet (ST10) – oder er startet mit „Trotzdem
jetzt“, und die Streams stocken. Gemessen für ST9/ST10 auf dem Laptop der Abnahme (i7-8750H,
Erfassung auf der Intel-Grafik): zwei Streams in 1920 × 1080 mit einem Import bis 4,5 s hinter der
Uhr, der Stream startete etwa alle 15 s neu und verwarf den Stau; ohne Import 0,05 s. Gleich bei
NVENC oder libx264 für den Import, beim Dekodieren auf der CPU oder der GPU (NVDEC), mit 2 oder 4
Threads; mit zwei Importen stockte der main bis 1 s. Ohne Electron (Stream nachgestellt) lief
dasselbe glatt – es bremst der Weg der Bilder: Der main kopiert jedes Bild (8 MB bei 1080p) aus der
Erfassung und schickt es über TCP an ffmpeg, 60 Bilder je Sekunde bei zwei Streams. *So:* nur
angehen, wenn zwei Streams mit Import in der Praxis vorkommen (entschieden am 18. Dezember 2026).
Dann erst messen (Skill `ffmpeg-labor`, `stream.mjs` und das Laborskript aus ST9): Was kostet
die Kopie im main, was das Senden über TCP, was der Encoder? Erst danach umbauen – Bild in
Stream-Größe erfassen, ohne Kopie weiterreichen. *Abnahme:* zwei Streams und ein 4K-Import, beide
höchstens 0,3 s hinter der Uhr, ohne dass der Import wartet.

## G – Neue Werkzeuge

Steckbriefe, keine Aufträge. Jedes Werkzeug bekommt vor der Umsetzung einen eigenen Entwurf
(`docs/PLAN-<NAME>.md`) oder wird hier als Paket mit Skizze ausgearbeitet (wie G14 und G3) und
folgt dem Skill `neues-werkzeug`. Geordnet nach Nutzen je Aufwand.
Neue Werkzeuge entstehen gleich nach dem [Leitbild](#leitbild-zwei-muster): kleine nach Muster 2
und auch in der PWA, große mit mehreren Bereichen nach Muster 1.

| Nr. | Werkzeug | Wozu | Baut auf | Größe |
| --- | -------- | ---- | -------- | ----- |
| **G2** | **IP- und Subnetz-Rechner** | Netz, Maske, Bereich für Dante, NDI, AV-over-IP | Rechner-Bausteine; passt zum Netzwerk-Scanner | S–M |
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

## S – Sicherheit und Auslieferung

Was die App heute schützt, steht in [SICHERHEIT.md](SICHERHEIT.md). Offen:

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **S1** | **PIN oder Token für die Fernsteuerungen** (optional): Sie sind ohne Passwort; Befehle werden geprüft, Uploads begrenzt, Websites abgewiesen – wer im selben Netz ist, kann aber steuern. Voraussetzung für die ATEM-Steuerung vom Handy (AT8) | M | – |
| **S3** | **App-Aktualisierung** (`electron-updater` über GitHub Releases): Electron mit Chromium und alle npm-Pakete kommen heute nur mit einem neuen Installer – selbst aktuell halten sich nur ffmpeg und yt-dlp. Seit S5 (28. November 2026) meldet die App eine neue Version und führt zur Seite des Release; offen ist das direkte Aktualisieren (laden, beim Beenden installieren – nie neu starten, solange etwas läuft). Die Installer baut die CI schon und legt sie bei einem Tag `v*` als GitHub Release ab („Installer bauen“); `electron-updater` braucht dort zusätzlich die `latest*.yml` und `.blockmap`-Dateien. Windows warnt ohne Signatur beim Installieren, macOS geht nur mit einem Apple-Entwicklerzertifikat | L | – |
| **S4** | **NDI im Installer:** Die Lizenz erlaubt die Weitergabe mit Auflagen, die die App noch nicht erfüllt – siehe [NDI.md](NDI.md) | M | S3 |
| **S6** | **Electron-Fuses und electron-builder fest** (zusammen) | S | – |
| **S7** | **Download-Skripte härten:** Proxy, feste ffmpeg-Quellen, NDI-Binding auf festen Commit | M | – |
| **S8** | **main defensiv:** Absender je Kanal, Grenzen für Bytes und Empfänger, kein Befehl über die Shell | M | – |
| **S9** | **SBOM im Release** (Liste aller Pakete mit Versionen, CycloneDX) | S | – |

S6 bis S9 stammen aus dem Review vom 4. Dezember 2026; keines schließt eine bekannte Lücke, sie
machen künftige Fehler unschädlicher oder Releases nachprüfbar.

### S6 – Electron-Fuses und electron-builder fest

**Heute:** Die gepackte App lässt sich mit `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` oder
`--inspect` als beliebige Node-Laufzeit starten (Fuses sind nicht gesetzt,
`electron-builder.yml`). electron-builder läuft per `npx --yes electron-builder@26` – jede neue
26.x kommt ungeprüft in den Installer, entgegen der 7-Tage-Regel.

**So:** Fuses über `electronFuses` in `electron-builder.yml`: `enableNodeOptionsEnvironmentVariable`
und `enableNodeCliInspectArguments` aus, `onlyLoadAppFromAsar` an, `enableEmbeddedAsarIntegrityValidation`
an, wo electron-builder es für die Plattform kann. **`runAsNode` bleibt an:** Der
YouTube-Downloader startet die App selbst mit `ELECTRON_RUN_AS_NODE=1` als JavaScript-Laufzeit für
yt-dlp (`ytDlp.ts`) – ohne die Fuse ginge kein Download mehr. Erst abschalten, wenn yt-dlp eine
andere Laufzeit bekommt. electron-builder als devDependency mit fester Version (Skill
`abhaengigkeiten`), `npx electron-builder` in `package.json` und den Workflows.

**Abnahme:** CI „Installer bauen“ grün inklusive der Ausführungsprobe; im gepackten Build:
`NODE_OPTIONS=--require=…` wirkt nicht, ein YouTube-Download (E2E `youtube.mjs` oder von Hand)
läuft weiter, NDI lädt (optional, falls eingerichtet).

### S7 – Download-Skripte härten

**Heute:** `download-ffmpeg.mjs` und `fetch-electron-bin.mjs` ignorieren `HTTPS_PROXY` – hinter
einem Firmen-Proxy scheitern `npm run dev` und das Paketieren mit einem unklaren Fehler. Der Build
von BtbN kommt aus „latest“ (die Prüfsumme stammt aus demselben Release) – seit S10 aus derselben
Reihe wie in der App (`FFMPEG_REIHE` in `ffmpegUpdatePlan.ts`, ein Test hält die Adressen gleich),
aber ohne die 7 Tage Mindestalter. Der von evermeet (macOS, seit B59 eine feste Fassung) wird nur an der Größe geprüft. `setup-ndi.mjs` klont grandiose ohne festen Stand und
kompiliert den C++-Code. In der App selbst ist das sauber (feste Releases, Sperre der Adressen,
`ffmpegUpdatePlan.ts`).

**So:** Proxy aus der Umgebung übernehmen – oder bei gesetztem `HTTPS_PROXY` klar sagen, dass er
nicht unterstützt wird. Für ffmpeg dieselben festen Releases wie in der App (die Logik dort
wiederverwenden statt doppelt pflegen). grandiose auf einen festen Commit klonen, die Kennung im
Skript und in [NDI.md](NDI.md).

**Abnahme:** `npm run ff:fetch` lädt dieselbe Version wie das Update in der App; mit gesetztem
Proxy (lokaler Test-Proxy) läuft der Download oder bricht mit klarer Meldung ab.

### S8 – main defensiv

**Heute** – nichts davon ist ausnutzbar, jede Stelle hängt aber an einer anderen Schutzschicht:

- `ipc/kanal.ts` prüft den Absender nicht; das übernehmen heute die Fenster-Wächter (nur eigene
  Seiten werden geladen).
- Bytes vom Renderer gehen ohne Obergrenze in Prozesse und Dateien (`pattern.handlers.ts`,
  `novastar.handlers.ts`).
- SSE und Stream nehmen beliebig viele Empfänger an (`remoteHttp.ts`, `streamSender.ts`); das
  Lesen des Bodys hat kein Zeitlimit; `/api/command` antwortet `ok` auch auf einen unbekannten
  Befehl.
- `netscan/arp.ts` baut eine Befehlszeile für `exec`, `binaryVersion.ts` kann `shell: true` –
  heute nur mit festen Argumenten.

**So:** je Punkt eine kleine Änderung mit Test: Absender in `kanal.ts` an einer Stelle prüfen
(nur eigene Seiten, sonst verwerfen und protokollieren); feste Grenzen je Kanal; höchstens 32
Empfänger je Server, darüber 503; Zeitlimit beim Lesen des Bodys; 400 für unbekannte Befehle
(die Steuerseiten melden das); `execFile` mit Argumentliste statt `exec`, `shell` nur, wo
Windows es für `.cmd` braucht. Skill `review-checkliste` um die Regeln ergänzen.

**Abnahme:** Tests je Punkt; E2E unverändert grün (die Fenster sprechen nur mit eigenen Seiten).

### S9 – SBOM im Release

**So:** Im Ablauf „Installer bauen“ (`installer.yml`) eine Liste aller Pakete mit Versionen
(CycloneDX, `npm sbom --sbom-format cyclonedx`) erzeugen und neben SHA256SUMS.txt ins Release
legen. Bei der nächsten Lücke in einem Paket zeigt sie in Sekunden, welche Version betroffen
ist. Skill `release` nennt die Datei.

**Abnahme:** nächstes Release hat die Datei; sie nennt Electron und better-sqlite3 mit den
Versionen aus `package-lock.json`.

## E – Aufräumen und Qualität

| Paket | Inhalt | Größe | Braucht |
| ----- | ------ | ----- | ------- |
| **E1** | Große Komponenten teilen | M je Datei | – |
| **E2** | `shared/types.ts` nach Bereichen teilen | M | – |
| **E3** | Lint mit Typwissen, E2E-Skripte linten | M | – |
| **E4** | Werkzeug-Stände als Dateien statt Local Storage | L | eigener Entwurf nötig |
| **E6** | Kleinkram: Beispiele-Ordner, Prüfung der Werkzeug-Zahl in der Doku | S | Entscheidungen 7 und 8 |
| **E7** | Tests für Player-Zustand, yt-dlp und Fernsteuer-Parser | M | – |
| **E8** | Komponententests möglich machen | M | – |
| **E9** | Handy-Steuerseiten als echte Dateien | L | eigener Entwurf nötig |
| **E10** | Menü-Baustein in LED-Wall-, Datei- und Handy-Menü | S | – |
| **E11** | CI und Repo: doppelter Typecheck, `npm audit`, Pakete im Repo, Skript `package` | S–M | – |
| **E12** | Zustand: vier kleine Wettläufe und Lücken | S je Punkt | – |
| **E13** | Leistung am Startbildschirm, in der LED-Wall und beim Drucken | M | erst messen |
| **E14** | Handy-Steuerseiten im E2E: Befehle und Handy-Format | M | – |
| **E15** | Prüfungen ohne Code: Chaos, Monitore, Barrierefreiheit, zwei Fenster | M | – |

### E1 – Große Komponenten teilen

Vier Dateien tragen zu viel in einer Komponente: `VideoConverter.tsx` (1106 Zeilen, 6
Funktionen), `MediaInfo.tsx` (1008), `led-wall/Settings.tsx` (921),
`video-generator/Inspector.tsx` (915). Vorbild ist `VideoPlayer.tsx`,
das so von 1.765 auf unter 300 Zeilen kam; `Rta.tsx` ist erledigt (siehe
[Erledigt](#erledigt--nicht-neu-planen)), `StageTimer.tsx` hat W2 mit dem Umbau geteilt (von 774
auf 413 Zeilen: Bühne, Abschnitte und Eingabefelder in eigenen Dateien).

**So:** Skill `aufraeumen` (Helfer `teilen.mjs`, Pixelvergleich `pixel.mjs`): je Datei ein Pull
Request, **ohne sichtbare Änderung** – das E2E des Werkzeugs und der Pixelvergleich vor und
nach dem Umbau sind die Abnahme.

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

### E6 – Kleinkram

- **Zahl der Werkzeuge:** Seit dem Testtongenerator (13. November 2026) nennen `README.md` und
  `docs/WERKZEUGE.md` die richtige Zahl (28, seit G1). Offen: `scripts/check-doc-refs.mjs` um eine
  Prüfung ergänzen – die Zahl vor „Werkzeuge“ in beiden Dateien gleicht der Zahl der Einträge
  in `tools/registry.ts`, sonst läuft sie beim nächsten Werkzeug wieder auseinander.
- **Test der Fernsteuer-App wackelt unter macOS:** In der CI zu PR 308 (8. Dezember 2026)
  scheiterte `remote/remoteApp.test.ts` einmal („Lebenszyklus“, die App lief nach `sync()`
  nicht). Erneut gestartet war er grün. Vermutete Ursache: `freierPort()` (seit B42 in
  `remote/testLeitung.ts`, von drei Testdateien benutzt) gibt den gefundenen Port frei, bevor die
  App ihn belegt – dazwischen kann ein anderer Test ihn nehmen. Abhilfe: bei belegtem Port mit einem
  neuen wiederholen oder den Port erst beim Start vergeben lassen.
- **Zwei Streams wackeln auf dem macOS-Runner trotz der Grenze von 1 s:** Auf `main` nach B41
  (22. Dezember 2026, CI 51152378092, Versuch 3) war der ST10-Schritt in `e2e/stream.mjs` rot:
  Player 1,00 s und Timer 1,11 s hinter der Uhr. Der Import wartete dabei richtig, und beide Ströme
  fielen zugleich zurück, erst in den letzten vier Sekunden – vermutlich stockte der Runner. In den
  20 Mac-Läufen davor (21. und 22. Dezember) waren es meist unter 0,3 s, höchstens 0,77 s, im
  nächsten danach 0,09 und 0,06 s (CI 51178108970). Zum zweiten Mal rot am 30. Dezember in einem Pull
  Request, der nur Text änderte (CI 52852329431, Versuch 2): Timer 1,34 s, Player 0,59 s, der Import wartete
  wieder richtig; im Versuch danach 0,03 und 0,06 s. (Vorschlag: Auf knappen Rechnern den Rückstand
  nur noch ausgeben und nur werten, dass der Import wartet – das hält den Schritt dort nach der
  Gegenprobe im Skill `electron-e2e` verlässlich rot, die Zeit kaum.)
- **ffmpeg am Mac heben:** Seit B59 fest auf 9.0.2 vom 18. September 2026, spätere Korrekturen fehlen
  dort. Am 25. Dezember 2026 hatte FFmpeg den Fehler von 9.1 noch nicht behoben (seither keine
  Änderung am AAC-Encoder), und 9.0.3 gab es bei evermeet nicht. Sobald eine davon da ist: Adressen
  in `scripts/download-ffmpeg.mjs` ändern, dann muss die Mac-CI grün sein (Ablauf im Skill
  `abhaengigkeiten`).

- **Ein Video, das der Spiegel nicht laden kann, schaltet den Ton von NDI und Stream ab:** Aus dem Code
  gelesen (30. Dezember 2026, bei B65), nicht gemessen. `onTapVideoError` in `video-player/PlaybackEngine.tsx`
  lädt nach jedem Fehler ohne CORS neu, und dabei bleibt es bis zum nächsten Start der Ausgabe – auch wenn
  nur eine Datei defekt war. Erst nachstellen (Playlist mit einer defekten Datei, danach ein Video mit Ton),
  dann entscheiden.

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

### E11 – CI und Repo

Aus dem Review vom 4. Dezember 2026, je für sich:

- `ci.yml` prüft die Typen zweimal (`npm run typecheck` und noch einmal in `npm run build`) –
  einmal reicht.
- Ein Schritt `npm audit --omit=dev --audit-level=high` in der CI: meldet Lücken in dem, was in
  den Installer kommt (die Werkzeuge der Entwicklung prüft Dependabot).
- `isolatedModules` und `verbatimModuleSyntax` in `tsconfig.node.json` und `tsconfig.web.json`
  (esbuild übersetzt jede Datei einzeln; die Optionen melden, was dabei schiefgehen kann). Erst
  zählen, wie viele Importe sich ändern.
- `assets/brand/` enthält zwei große Dateien, die nichts nutzt (745-KB-SVG, 515-KB-JPG): prüfen,
  löschen oder begründen.
- Das Skript `package` in `package.json` räumt Symbole mit einem Einzeiler auf und lädt ffmpeg
  zweimal – in ein Skript unter scripts/ ziehen.
- Wahlweise CodeQL in der CI (kostenlos für öffentliche Repos): Funde nur bei Zuwachs melden.
  Erst ansehen, ob es neben den ESLint-Regeln etwas findet.

### E12 – Zustand: vier kleine Wettläufe und Lücken

Je Punkt **erst nachstellen** (Schritt 3 des Ablaufs) – nicht alle Befunde des Reviews sind
belegt:

- **Import-Aufträge im Player:** `useImportAuftraege` (`ConvertQueue.tsx`) setzt die Antwort von
  `fetchJobs()` über die Liste – ein Ereignis, das vorher kam, wird mit einem älteren Stand
  überschrieben. Zusammenführen statt ersetzen (das Neuere gewinnt).
- **Testtongenerator:** Der Store hat `version: 1`, aber kein `migrate` (`tone-generator/store.ts`).
  Heute harmlos; beim nächsten Erhöhen der Version verwirft zustand den gespeicherten Stand.
  Ein `migrate` ergänzen und die Regel in den Skill `review-checkliste` („jeder persistierte Store
  mit `version` hat `migrate`“), dazu ein Test, der alle persistierten Stores prüft.
- **Einstellungen:** Das Review vermutet, dass Antworten von `updateSettings`
  (`lib/settings.ts`) bei schnellen Änderungen vertauscht ankommen und ein älterer Stand den
  neueren überschreibt. Prüfen, ob der main die Kanäle der Reihe nach beantwortet – dann
  entfällt der Punkt.
- **PWA „Was ist neu“:** Wer die Seite öffnet, setzt den Punkt „Neu“ zurück, der Punkt im selben
  Fenster bleibt aber stehen (`WasIstNeu.tsx`, zwei `usePersistentState` mit demselben
  Schlüssel). Am Handy nachstellen.

### E13 – Leistung am Startbildschirm, in der LED-Wall und beim Drucken

Vermutungen des Reviews, **erst messen** (React-Profiler, Speicher im Task-Manager): rendert der
Startbildschirm bei jedem Fortschritt eines Auftrags alle Kacheln neu (`ToolCard` in `memo`)?
Laden die Ausgabe-Routen im ersten Bündel mit (`App.tsx`, dann `lazy()`)? Abonnieren die oberen
Komponenten der LED-Wall den ganzen Store (`LedWall.tsx`, dann Selektoren mit `useShallow`)? Hält
der Druck alle Seiten als Data-URL im Speicher (`pdfDruck.ts`, spürbar ab etwa 30 Seiten)? Nur
umsetzen, was messbar hilft; je Punkt ein Pull Request.

### E14 – Handy-Steuerseiten im E2E: Befehle und Handy-Format

**Heute:** Seit B16 prüft `e2e/steuerseiten.mjs` je Steuerseite (Player, Jingle, OSC, Timer), wie
die Verbindung abreißt und zurückkommt, seit B21 auch die nur scheinbar offene; die Bühnen-Anzeige
prüft `timer.mjs`. Ob ein Tipp auf der Seite in der App wirkt, prüft es seit B17 für Start/Pause
(Timer), Play/Pause (Player) und ein Toggle-Pad (Jingle), seit B40 für ✕ in der Playlist, sonst
nicht. Was ein Knopf je Zustand schickt, prüft ohne App `remote/steuerBefehle.test.ts` – nicht für
OSC. Die Seiten laufen im Fenster 1280 × 720 statt im Handy-Format.

**So:** `e2e/steuerseiten.mjs` erweitern: die Seiten mit Touch-Viewport öffnen (Skill
`electron-e2e`), je Seite wirkt ein Befehl in der App, und der Zustand der App erscheint auf der
Seite. Vorbild für alte Browser: Skill `fernsteuerung-seite`.

**Abnahme:** `npm run e2e -- steuerseiten` grün in der CI.

### E15 – Prüfungen ohne Code

Einmal durchgehen und je Ergebnis einen Punkt hier eintragen oder unter
[Abnahmen am Gerät](#abnahmen-am-gerät) festhalten – nicht selbst etwas ändern:

- **Chaos:** ffmpeg mitten im Import beenden; WLAN weg während eines Uploads vom Handy; Platte
  voll während Konvertierung und Schreiben der Datenbank; Netzlaufwerk trennen während der
  Wiedergabe; Beamer abziehen bei Vollbild-Ausgabe; Deckel zu bei laufendem NDI. Jede Antwort
  der App notieren.
- **Monitore:** Beamer an und ab, 1024 × 768 am 4K-Laptop, Bildschirm schläft – was macht
  `createOutputWindow()`? Was sich automatisieren lässt, als E2E mit `screen.getAllDisplays()`.
- **Barrierefreiheit:** axe-core über alle Werkzeuge und die PWA (in Playwright); die
  kritischen Abläufe (Timer aufsetzen, Jingle auslösen, Konverter starten) einmal ohne Maus,
  einmal mit Windows-Kontrastmodus und NVDA. Fehlende Fokus-Ringe Baustein für Baustein, nicht
  je Werkzeug.
- **Zwei Fenster, eine Projektdatei:** LED-Wall in zwei Fenstern, beide speichern – wer
  gewinnt, geht etwas verloren?

## U – Upgrades

Große Umstiege sind eigene Vorhaben und in `.github/dependabot.yml` als Hauptversion ausgenommen
(Skill `abhaengigkeiten`).

| Paket | Inhalt |
| ----- | ------ |
| **U1** | **React 18 → 19** – mechanisch: 160× globales `JSX.Element` → `React.JSX.Element`. React 18 bekommt keine Korrekturen mehr (Review vom 4. Dezember 2026) – damit ist U1 das dringendste der Upgrades |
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
neues Paket in diesem Plan. Jeder Punkt trägt vorn sein Zeichen: ✅ abgenommen · 🟡 teilweise ·
⏳ offen · ❌ Mangel (als Paket eingetragen).

Zum Abarbeiten gibt es die offenen Punkte seit dem 30. Dezember 2026 auch als Abfrage im Browser (Artefakt
„Mottulbox Abnahmen“, nur für Matthias sichtbar): Man wählt, welche Geräte da sind, und bekommt je Punkt die
Schritte, „Passt, wenn“, vier Knöpfe und ein Feld für Notizen. Quelle bleibt dieser Abschnitt – Antworten von
dort hierher übertragen, und was hier dazukommt oder wegfällt, dort nachziehen.

**Stand auf einen Blick:**

| Bereich | Stand | Offen |
| ------- | ----- | ----- |
| Handy-Steuerseiten, Pause des Stage-Timers | ✅ Android, 6.12. | – |
| Seit B17, B21, B40, B42, B44, B56 und B68: Handy-Steuerseiten, doppelter Tipp, Flugmodus, Ausschalten, langes Hochladen und die Leiste dabei, Bibliothek einklappen | 🟡 Player, 25. bis 31.12., Flugmodus überall | seit B68 zweimal auf Play, die Bibliothek eingeklappt und das Tempo beim Hochladen; die Leiste nach dem Neuladen der Seite und am iPhone; beim Hochladen ausschalten; wirklich über fünf Minuten hochladen und dabei sperren |
| Video-Player | 🟡 Windows, 6. und 25.12. | seit B55 die Anzeige beim Import, seit B57 „Unverändert“ mit Kamera-Video; seit B24 die Bühne mit 450 px; seit B41 ✕ in der Playlist, seit B43 in allen Listen; seit B25 die Aufteilung ohne Vorschau |
| Testtongenerator, RTA, Rechner am Handy | 🟡 Android, 6. und 25.12. | Android der neue Betrachtungsabstand (G1) und die Vorgabe Radius im Curving-Rechner (F30); iPhone alles bis auf die Kopfzeile |
| Testton am Rechner: Ausgabegerät wechseln | ⏳ | alles |
| ATEM-Steuerung am Mischer | ⏳ | alle sieben Punkte; im Probebetrieb blieb der Rechner wach (25.12.), der Bildschirm soll es seit B58 auch |
| Mini-Manual und LED-Wall | ⏳ | alles |
| Video-Konverter | 🟡 Quick Sync 6.12., NVENC 18.12. | AMF, VideoToolbox, ProRes 4444 am Mac |
| Stream fürs Heimnetz und NDI | 🟡 Player, 6. und 25.12. | der Ton über Titelwechsel (seit B65; der Mangel vom 31.12. ist mit B66 und B67 behoben); zwei Streams und ein Import (seit ST10); NDI über Nacht nur im Protokoll; Stage-Timer am Rechner mit Skalierung, TV-Box über WLAN, AMF, macOS, Protokoll, NDI-Punkte |
| Netzwerk-Scanner | ⏳ | alles |
| Seit R1: Manuals-Suche, Stream in VLC | 🟡 VLC, 25.12. | Manuals-Suche |
| Seit B26, B31 und B19: Startbildschirm | 🟡 helles Design, 25.12. | „Zuletzt benutzt“ und Strg+K (seit B18 und B2); Touch-Monitor (auch OSC-Kacheln), Farben auf Beamer oder mattem Monitor |
| Seit G3: Show-Check | 🟡 Windows, 10. und 25.12. | Monitor abziehen; Knöpfe „Einstellungen …“ am Mac |
| Seit B35: Schubladen in Gruppen, seit B28 die Modul-Knöpfe | ⏳ | alle fünf Punkte |
| Seit W2: Stage-Timer als Arbeitsfläche | ⏳ | alle drei Punkte |
| Seit W3: Testbildgenerator als Arbeitsfläche | ⏳ | beide Punkte |
| Seit W4: NovaStar-Steuerung als kleines Werkzeug | ⏳ | alle vier Punkte, mit echtem Prozessor |
| Seit B29: Curving-Zeichnung ohne Überlappung | ⏳ | Handy (iPhone und Android), Konfigurator und PDF |
| Seit B36: Vollkreis im PDF, Curving-Rechner mit „Kreis“ am Handy | ⏳ | PDF quer, Handy (iPhone und Android) |
| Seit B70: Rechner mit offener Tastatur, größere Zeichnung im Curving-Rechner | ⏳ | Android; am iPhone nur nachsehen |
| Seit B34: Sätze der Info-Zeile in Video-Player und Stage-Timer | ✅ 25.12. | – (die Tooltips bleiben) |
| Seit F25: Leiste „Jetzt live“ am Startbildschirm | ⏳ | mit zweitem Monitor, Stream und Ton in einem anderen Fenster |
| Seit B60: Playlist über NDI und Stream, ohne das Werkzeug | 🟡 30.12. | alles, was sendet: der erste Punkt noch einmal (der Mangel vom 30.12. ist mit B66 behoben), mit Vollbild, HDMI-Monitor abziehen, am Mac |
| Seit B63: Vorschau des Players nach dem Minimieren | 🟡 30.12. | mit Ausgabe auf dem zweiten Monitor |
| Seit B64: Playlist ansehen und starten | 🟡 Handy, 30.12. | mit Ausgabe auf dem zweiten Monitor |
| Seit F4: Steuern aus eigenen Programmen | ⏳ | mit einem echten Companion, falls genutzt |

🟡 **Video-Player** (nach P1 bis P3, wieder nach P4 und P5): ein echtes Video mit Ton abspielen, die
Ausgabe auf einem zweiten Monitor öffnen, im laufenden Betrieb umsortieren – am Griff ziehen,
auch den laufenden Eintrag, und mit den Pfeil-Knöpfen per Tastatur – und zwischen gespeicherten
Playlists wechseln: ohne Ruckeln und ohne Idle-Bild dazwischen. Das E2E prüft das nur an der
Vorschau im Fenster (dasselbe Medium läuft weiter, wird nicht neu gestartet), nicht an der
Ausgabe auf dem Monitor. Seit P5 dazu: echte Dateien und einen Ordner aus Explorer bzw. Finder
auf die Bibliothek ziehen – auch auf den Kopf und die Suche –, der gestrichelte Rahmen kommt und
geht ohne Flackern, beim Verlassen und nach dem Loslassen ist er weg, der Import startet. Das E2E
stellt nur die Ereignisse nach (Playwright kann keine Dateien des Systems ziehen).

- ✅ **Windows-Laptop, 6. Dezember 2026:** Umsortieren (Griff und Pfeil-Knöpfe), die
  Tastatursteuerung komplett, Playlists wechseln, Dateien auf die Bibliothek, auch auf Kopf und
  Suche – alles wie erwartet.
- ✅ **Ausgabe im Vollbild auf einem zweiten Monitor** (Matthias, 25. Dezember 2026): Beim Umsortieren läuft
  das Video ohne Ruckeln weiter, beim Öffnen und beim Wechsel der Playlist blitzt nichts auf. Der Wechsel
  startet sofort den ersten Titel der neuen Playlist – so ist es gebaut.
- ✅ Beim Schmalerziehen kurz alles untereinander (❌ am 6. Dezember) – seit B23 schwebt die
  angeheftete Schublade unter 1120 px, die Felder bleiben in zwei Spalten: passt (Matthias, 25. Dezember
  2026).
- ⏳ Seit B24 ist die Bühne fest 450 px breit (Wunsch vom 6. Dezember): Passt die Steuerung in
  450 px? Ton und Modi stehen jetzt immer in einer zweiten Zeile unter dem Transport, die
  Vorschau ist bei jedem Fenster 424 × 239 px; Playlist und Bibliothek bekommen den Rest.
- ⏳ Seit B41 entfernt ein Doppelklick auf ✕ in der Playlist nur einen Titel, seit B43 gilt das am
  Rechner in jeder Liste (Abschnitte des Stage-Timers, Packliste, Mini-Manual …). Mehrere Einträge
  nacheinander mit der Maus entfernen: Geht das flott genug, oder kommt dir die Sperre von
  0,3 Sekunden in die Quere?
- ✅ Seit B46 bleibt eine Ausgabe nach einem Doppelklick auf „Vollbild starten“ offen, und ein Doppelklick
  auf „Vollbild beenden“ startet sie nicht neu (Matthias, 25. Dezember 2026, auch in Stage-Timer und
  Testbild; „durch das lokale Testen vielleicht nicht 100 % zuverlässig“).
- ⏳ **Seit B55, Anzeige beim Import:** „Lautheit angleichen“ an, ein großes Video importieren. Steigt der
  Balken schon bei „Misst die Lautheit“, und sagt dir die Zeile jederzeit, was gerade passiert?
- ⏳ **Seit B57, „Unverändert“ mit einem Kamera-Video** (`.MOV` mit PCM-Ton – am 25. Dezember 2026 lehnte
  der Import es noch ab): Es landet mit dem Zusatz „Unverändert“ in der Bibliothek, spielt mit Ton und
  ohne Ruckeln, auch als Schleife im Ausgabefenster. Hast du ein Video mit Dolby-Ton, heißt es „Ton
  umgerechnet“ und ist ebenso zu hören.
- ⏳ **Seit B25, Vorschau ausblenden** (das Auge rechts neben Zufall): Links steht dann die Playlist über die
  volle Höhe, rechts die Steuerung über der Bibliothek. Passt dir die Aufteilung in deiner üblichen
  Fenstergröße, und findest du das Auge ohne Suchen?

🟡 **Testtongenerator und RTA am Handy** (Skill `rechner-pwa`) – mit der veröffentlichten PWA oder
`npm run pwa:preview` im LAN (dort ohne HTTPS: kein Wachhalten, kein Offline):

- ⏳ **iPhone, als App installiert:** Der Testton startet nach einem Tipp; hörbar auch bei
  umgelegtem Stummschalter (ab iOS 17); der Bildschirm bleibt an (in der installierten App ab iOS
  18.4); App wechseln und zurück – der Knopf zeigt „Ton starten“, ein Hinweis sagt warum; danach
  misst der RTA wieder (das Mikrofon geht).
- ✅ **Android (Chrome):** Das Metronom läuft beim Sperren und Entsperren sauber weiter, der Ton
  auch nach einem App-Wechsel; solange das Metronom läuft, bleibt der Bildschirm an, und nach
  einem App-Wechsel misst der RTA wieder (Matthias, 6. Dezember 2026). Die Blase eines ⓘ bleibt
  beim Wischen offen (seit B22; Matthias, 25. Dezember 2026).
- 🟡 **Beide** (offen: iPhone)**:** Metronom mit „Tippen“; Knopfgruppen ohne Querscrollen; der Testtongenerator passt
  ohne Scrollen; im RTA Karten auf- und zuklappen – der Zustand bleibt gemerkt. ⓘ antippen –
  Blase da; daneben tippen – weg; scrollen – sie läuft mit. Unter Android (6. Dezember 2026)
  passte alles bis auf das Letzte: Die Blase ging beim Wischen zu. Seit B22 (23. Dezember 2026)
  bleibt sie offen – unter Android bestätigt (25. Dezember 2026). Der Testtongenerator
  passt dort hochkant ohne Scrollen, der RTA auch quer.
- 🟡 **Seit K3** (offen: iPhone)**:** Timecode nur mit Ziffern eintippen – die drei Timecode-Felder öffnen die
  Zifferntastatur (`digits`, `inputMode="numeric"`), „1020312“ ergibt 01:02:03:12. Zeigt sie am
  iPhone und unter Android wirklich nur Ziffern, und geht das Tippen ohne Doppelpunkt flüssig?
  −5 °C im Audio-Delay: „Temperatur“ hat `signed` (die volle Tastatur, `inputMode="text"` statt
  `decimal`, weil die Dezimaltastatur des iPhones kein Minus hat). Ist das Minus am iPhone ohne
  Suchen zu erreichen, und taugt die Tastatur auch unter Android? Wenn nicht, bekommt `NumField`
  statt der vollen Tastatur einen Knopf „±“ am Feld (neues Paket). Unter Android öffnen die
  Timecode-Felder die Zifferntastatur, das Tippen ohne Doppelpunkt geht, und −5 °C lassen sich
  eingeben (6. Dezember 2026); offen ist das iPhone.
- ✅ **K4, K5 und K6 unter Android:** passt (Matthias, 6. Dezember 2026 – auch die zehn Framerates,
  und Werte wie aufgeklappte Karten stehen nach dem Schließen der Web-App noch da). Offen ist das
  iPhone in den drei Punkten darunter.
- ⏳ **Seit K5, Stromlast (Pilot, Vorbild für K6), iPhone:** Am Handy ist ab Werk nur „Last“ offen,
  „Geräte pro Stromkreis“ zeigt zugeklappt „7 Geräte je Kreis“ – passt die Seite ohne Scrollen?
  Aufklappen und in „Leistung je Gerät“ tippen: Bleibt die Antwort „Max. Geräte“ über der
  Tastatur sichtbar? Anschluss, Absicherung und Auslastung per Knopf, App schließen und wieder
  öffnen – die aufgeklappte Karte ist noch offen.
- ⏳ **Seit K6, Rigging, Kameraobjektiv, Timecode, Beamer-Lumen, Audio-Delay und
  Projektionsverhältnis, iPhone:** wie die Stromlast – am Handy ist ab Werk nur die Frage offen (beim
  Kameraobjektiv „Motiv & Bildausschnitt“; „Kamera & Objektiv“ ist zu und zeigt „Vollformat ·
  200 mm“), die zweite Karte zeigt zugeklappt ihre Antwort („TR 1,6 · 8 m“). Passt jede Seite ohne Scrollen? Aufklappen und tippen: Bleibt
  die Antwort über der Tastatur sichtbar? Telekonverter, Framerate, Umgebungslicht,
  Seitenverhältnis (Projektionsverhältnis) und die Einstellungen in den Karten des RTA per Knopf –
  sind die zehn Framerates auf dem Handy lesbar und gut zu treffen?
- ⏳ **Seit K4, alle Rechner, iPhone:** Werte eintippen, die Web-App ganz schließen (aus der Übersicht der
  offenen Apps wischen) und wieder öffnen – stehen die Werte noch da? „Zurücksetzen“ unter den
  Karten holt die Beispielwerte und verschwindet.
- 🟡 **Seit K8 und K11, iPhone als App installiert (iOS 26):** Die Kopfzeile steht ganz unter dem
  Verlauf der Statusleiste – das passt (Bildschirmfoto vom iPhone eines Kollegen, 27. November
  2026, iOS-Version unbekannt; der Zuschlag von 1rem in `src/pwa/pwa.css` bleibt). Offen: Meldet
  sich „Neue Version bereit“, lässt sich „Neu laden“ antippen, und danach steht unten auf der
  Startseite eine neue Version? „Was ist neu“ zeigt die Einträge; der Punkt an „Was ist neu?“
  kommt mit einem neueren Eintrag und verschwindet nach dem Öffnen.
- ✅ **K9, K10 und G14 unter Android:** passt (Matthias, 3. Dezember 2026: „am Handy passt alles
  (zumindest Android)“). Offen ist das iPhone in den drei Punkten darunter.
- ⏳ **Seit K9, iPhone quer** (Android abgenommen)**:** Auf einer Rechner-Seite fehlt die Kopfzeile, der runde
  Knopf „←“ steht oben links neben der Notch und führt zur Übersicht; nichts liegt unter Notch
  oder Home-Balken, auch nicht am rechten Rand. Startseite und „Was ist neu“ behalten ihre
  Kopfzeile. Testton starten, drehen – er spielt weiter. Unter Android im Menü „Darstellung“
  Vollbild an (Status- und Navigationsleiste weg) und wieder aus, ebenso mit „Zurück“ – danach
  zeigt das Menü „Aus“, und die Ränder stimmen. Am iPhone fehlt der Eintrag „Vollbild“. Offen
  dazu: Steht installiert am iPhone quer über dem Inhalt ein leerer Streifen? Dann ist es der
  Zuschlag von 1rem aus K8, der quer ohne Statusleiste vielleicht entfallen kann (neues Paket).
- ⏳ **Seit K10, RTA quer am iPhone** (Android abgenommen)**:** messen, einfrieren und wieder weiter, das
  Fadenkreuz mit dem Finger durchs Spektrum und den Wasserfall ziehen (Ablesung wie hochkant);
  während der Messung drehen – sie zeichnet weiter. Passt die Spalte rechts samt „Einstellungen“
  auch mit dem Home-Balken des iPhones, ohne dass sie scrollt? „Einstellungen“ öffnen, in der
  Schublade scrollen und eine Karte bedienen, daneben tippen – sie geht zu.
- ⏳ **Seit G14, Curving-Rechner am iPhone** (Android abgenommen)**:** Passt die Seite ab Werk ohne
  Scrollen? Die Liste der baubaren Stichhöhen mit dem Finger scrollen und eine Zeile antippen –
  trifft der Finger die Zeile (28 px), und steht ihre Stichhöhe danach im Feld? In „Stichhöhe“
  tippen: Bleibt „→ 0,509 m“ über der Tastatur sichtbar? Draufsicht und Winkel je Modul lesbar
  (auch hell, auch draußen)?
- ⏳ **Seit F30, Curving-Rechner mit Radius** (iPhone und Android)**:** „Segment | Kreis“ steht
  klein im Kopf der Karte – trifft der Daumen die beiden Knöpfe? Passt die Seite ab Werk weiter
  ohne Scrollen (die Liste ist 11,5 px niedriger, gut drei Zeilen)? Vorgabe „Radius“, 6 m und
  5 m: „12 Module · 65°“, darunter „± 2,6 cm“. In „Radius“ tippen: Bleibt „→ ± 2,6 cm“ über der
  Tastatur sichtbar? 1,5 m: Hinweis zum Halbkreis gelb; 0,5 m: rot ohne Ergebnis. Am Bau: Liegt
  eine so gebaute Wand mit dem Maßband so nah am Kreis wie angezeigt?
- ⏳ **Seit G1, Betrachtungsabstand & Schrift** (iPhone und Android)**:** Passt die Seite ab Werk
  ohne Scrollen? In „Hinterster Platz“ tippen: Bleibt „Großbuchstaben mindestens …“ über der
  Tastatur sichtbar? An einer echten Wand: Stimmt „Bild wirkt geschlossen ab“ mit dem Eindruck
  überein – und welche Faustregel (1, 1,5 oder 2 m je mm) passt? Ist Text in der empfohlenen Größe
  aus der letzten Reihe lesbar?
- ⏳ **Am Rechner:** das Ausgabegerät des Testtons im Betrieb wechseln.

⏳ **ATEM-Steuerung am Mischer** (Skill `atem-steuerung`, Messwerte im Entwurf):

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
7. **Wach bleiben** (seit F26 der Rechner, seit B58 auch der Bildschirm): Laptop am Mischer, sonst läuft
   nichts, das Energiesparen auf eine Minute gestellt und nichts anfassen – der Bildschirm bleibt an, mit
   und ohne Netzteil. Mischer aus: Nach gut zehn Minuten geht er aus, und der Laptop schläft ein. Im
   Probebetrieb (Matthias, 25. Dezember 2026) blieb der Rechner wach, und „Wirklich beenden?“ nannte die
   Verbindung; der Bildschirm ging damals nach einer Minute aus. Offen: der Bildschirm im Probebetrieb und
   alles am echten Mischer.

⏳ **Mini-Manual und LED-Wall:** die Handy-Fassung (HTML-Datei) auf iPhone und Android öffnen, auch
als Anhang in WhatsApp; die Kabelpläne ausdrucken – ist die gelbe Kette lesbar? Im Betrieb
nachsehen: Gehen am Tessera S8 auch die Redundanz-Paare 5 → 6 und 7 → 8 (das Handbuch nennt nur
1 → 2 und 3 → 4)? Welche Empfangskarte und welcher Prozessor gehören zum rX3ioBF (die Tabelle
rechnet bis dahin mit der Grenze des UHD Jr)? Zeigt die Anzeige am 496-2,0 wirklich blau für die
Main- und leicht violett für die Backup-Leitung?

🟡 **Video-Konverter:** GPU-Encoder auf echter Hardware gegenprüfen (NVENC, Quick Sync, AMF,
VideoToolbox samt ProRes) – ohne GPU im Testrechner sind nur Erkennung, Argumente und der
Rückfall auf die CPU geprüft. ProRes 4444 mit Alpha über VideoToolbox auf einem Mac (F13).

- ✅ **Quick Sync** (Windows-Laptop mit Intel-Grafik und NVIDIA Quadro P1000, 6. Dezember 2026):
  Jede Konvertierung lief – laut Protokoll über Quick Sync, nicht über die NVIDIA-Karte.
- ✅ **NVENC seit S10** (Quadro P1000 mit Treiber 582.78, 18. Dezember 2026): Bis dahin startete
  NVENC auf diesem Laptop nicht – der master-Build von ffmpeg verlangt einen Treiber ab 610. Mit
  ffmpeg aus der Reihe 8.1 (Treiber ab 570) zeigte eine Konvertierung nach H.264 in der
  Auftragszeile „NVIDIA NVENC (GPU)“, und der Task-Manager zeigte die GPU bei der Arbeit. Ein in
  v0.2.4 schon aktualisiertes ffmpeg (master) ersetzt die App von selbst durch einen 8.1-Build,
  sobald einer 7 Tage alt ist (ab dem übernächsten Start).
- ⏳ AMF, VideoToolbox samt ProRes 4444 mit Alpha am Mac.

🟡 **Stream fürs Heimnetz und NDI** – Stand 6. Dezember 2026 (Windows-Laptop, Empfänger
Android):

- ✅ Stream des Video-Players lippensynchron, etwa 3 s Verspätung am Empfänger.
- ✅ NDI ruhig und mit sehr kurzer Verzögerung.
- ✅ Dauerlauf über gut 10 Stunden (laut Protokoll 6. Dezember 2026, 1:05 bis 11:29 Uhr): NDI
  von Player und Stage-Timer, beide Streams bereit, alle Fernsteuerungen – stabil, kein Fehler.
  Gerechnet hat der Stream aber nur, solange ein Empfänger zusah (ffmpeg startet erst dann):
  1:09 bis 1:12 und 9:57 bis 10:22 Uhr. Ob NDI über Nacht hakte, sagt das Protokoll nicht.
- ✅ **Stream mit Import** (seit ST9; am 6. Dezember stockte der Stream beim Import, die Verspätung
  wuchs auf 9 s und blieb): Matthias, 25. Dezember 2026, in VLC am selben Rechner, währenddessen
  mehrere Videos importiert – die Verspätung blieb bei etwa 3 s. Im Protokoll steht je Import
  „niedrige Priorität und 2 Threads, solange läuft: Video-Player: Stream fürs Heimnetz“ und kein
  „ffmpeg kommt nicht nach“. Aufgefallen ist dabei die Anzeige des Imports (seit B55 nennt sie jeden
  Schritt).
- ⏳ **Zwei Streams und ein Import** (seit ST10, Dezember 2026): Streams von Player und Stage-Timer
  an zwei Empfängern ansehen (Android und VLC), dann ein Video importieren. Die Zeile in der
  Bibliothek zeigt „Wartet, solange zwei Streams laufen“ (grau, nicht rot), beide Verspätungen
  bleiben bei etwa 3 s. Den Timer-Stream stoppen: Der Import startet nach höchstens einer Sekunde
  von selbst. Noch einmal mit beiden Streams und „Trotzdem jetzt“: Der Import startet sofort, die
  Streams dürfen dabei stocken. Im Protokoll „[player] wartet: … laufen zugleich“ und „[player]
  wartet nicht mehr: … – nur noch ein Werkzeug sendet“ bzw. „… – „Trotzdem jetzt“ …“.
- Aufgefallen im Protokoll: Als um 1:10 Uhr beide Streams zugleich Empfänger bekamen, stockte der
  main anderthalb Minuten lang 20- bis 36-mal je 5 s (längstens 337 ms), und der Ton wurde oft
  nachgeführt – danach ruhig. In der Messung von ST9 wieder gesehen: Zwei Streams sind die Grenze
  dieses Laptops (seit ST10 wartet ein neuer Auftrag dann; ST11 nur bei Bedarf).
- ⏳ Alles darunter, was nicht abgehakt ist: Stage-Timer am Rechner mit Skalierung, TV-Box über
  WLAN, AMF im Stream, macOS, die Protokollzeilen, NDI-Leiste, NDI aus und an, breite Wand. NVENC
  im Stream nimmt die App seit S10 von selbst (Protokoll „ffmpeg läuft: h264_nvenc …“).

**Stream fürs Heimnetz** (Stage-Timer, seit dem 21. November 2026 ohne die gemeldeten Hänger):
am Rechner, an dem die Hänger auftraten (mit Bildschirm-Skalierung), den Stream eine
Viertelstunde in VLC am Handy und am PC ansehen, dabei Timer und Uhr-Modus – stockt er noch,
springt die Anzeige? Das E2E stellt die Hänger nur mit einer Warteschleife im main-Prozess und
die Skalierung mit `--force-device-scale-factor` nach. Offen seit Stufe 1: Empfang auf der
TV-Box über WLAN, NVENC und AMF, macOS. **Seit Stufe 2 (Video-Player mit Ton):** ein Video mit
Sprache in VLC am Fernseher oder Handy – passt der Ton zu den Lippen (das E2E misst seit ST6
lokal unter Windows 0 bis −10 ms, in jedem Lauf an allen Blitzen gleich, auch nach zwei Hängern
des main; in der CI auf allen drei Systemen meist 0 bis −10 ms, einzelne Blitze zwischen −38 und
30 ms, fast immer nach einem Hänger – der Spiegel sprang um ein Bild, und der Ausgleich zog erst
nach zwei bis drei Sekunden nach (bis ST8); einmal schon davor, als ein Bild im Strom einen Platz
später lag (Linux-Runner, der nur 21 Bilder/s zeichnete). Zeichnet der Spiegel den Anfang eines
Blitzes gar nicht, beginnt der Blitz im Strom ein oder zwei Bilder später (bis −70 ms) – das E2E
rechnet diese Bilder heraus. Setzte die Ton-Ausgabe des Runners aus, lag der Ton bis zum 4. Dezember
22, dann 40 ms zu früh (−27 bis −57 ms), weil der Ton-Takt erst ab 40 ms nachführte – seither ab
10 ms.
Auf einem macOS-Runner liefen Medien-Uhr und Ton um 3 ms je Sekunde auseinander.
Gemessen wird nur bis ffmpeg, ohne Decoder und Lautsprecher des Empfängers)? Dazu die
Protokollzeile „Weg des Bildes“ notieren (der Sender legt den Ton um so viel später; seit ST8 nur
noch, wie weit die Bilder im Takt neben ihrer Kennung liegen – lokal unter Windows −12 bis 14 ms, je
Start anders; bis ST8 kam der Spiegel dazu, −21 bis 12 ms nach der Medien-Uhr) und unter Last
nachsehen, ob „Renderzeit zu früh“ oder „Ton nachgeführt“ im Protokoll steht.
**Nach ST6 (Bildzeit aus dem Spiegel), mit echtem Empfänger – Heimkino-Box und NDI:** den Stream
des Video-Players eine Viertelstunde auf der Heimkino-Box (oder in VLC am Fernseher) ansehen und
dabei am Rechner normal arbeiten – ein Video konvertieren, die Playlist umsortieren, die Ausgabe
öffnen, zu einem Standbild überblenden; notieren, ob das Bild hakt oder Ton und Lippen
auseinanderlaufen, vor allem nach einem Hänger. Danach im Protokoll (Windows
`%APPDATA%\Mottulbox\avtoolbox-debug.log`, am Mac
`~/Library/Application Support/Mottulbox/avtoolbox-debug.log`) nach „main-Prozess stockte“, „Bild
zu spät für seinen Platz“ und „ffmpeg kommt nicht nach“ suchen (höchstens alle 5 s eine Zeile
mit Anzahl). NDI und Stream gleichzeitig mit echten Empfängern (NDI Studio Monitor und
Heimkino-Box bzw. VLC): Am unteren Rand des NDI-Bildes steht keine Leiste mit der Kennung; NDI
ein- und ausschalten, während der Stream läuft – fängt sich das Bild nach dem kurzen Neustart von
ffmpeg? Eine breite Wand (z. B. 3840 × 1080) mit der NDI-Auflösung „Wand (3840 × 1080)“: steht sie im
Stream eingepasst mit schwarzem Rand?
**Seit B65 (30. Dezember 2026), Ton über Titelwechsel:** Eine Playlist aus mehreren Videos mit Ton über Stream und
NDI, über mindestens zwei Titelwechsel. Ist der Ton vom ersten Video an da, bleibt er, und passt er zum
Bild? Sein Weg ist umgebaut, damit ein Rechner ohne Tonausgabe nicht stehen bleibt. Am 31. Dezember 2026 nicht
(Matthias, mit `npm run dev`, NDI und VLC am Android-Handy): Standbild vom ersten Bild jedes Titels, kein Ton,
am Ende des Titels stand die Playlist, dazu die Meldung „Audio-Tap: Failed to execute
'createMediaElementSource'“. Ursache war B65, behoben mit B66 – bitte noch einmal. Dass das Vollbild ein paar
Sekunden zu früh begann, kam zum größten Teil auch daher, der Rest ist seit B67 weg.

🟡 **Seit R1 (Review vom 4. Dezember):**

- ⏳ **Manuals-Bibliothek:** Suchen – die Treffer zeigen ihre Stelle markiert wie vorher; die
  Markierung kommt seit R1 nicht mehr als HTML aus dem PDF-Text (Steuerzeichen als Marker,
  der Text escapt).
- ✅ **Stream fürs Heimnetz in VLC:** Der Strom läuft wie vorher (Matthias, 25. Dezember 2026; VLC
  schickt weder `Origin` noch `Sec-Fetch-Site`). Dass eine fremde Website 403 bekommt, prüft
  `stream/streamHttp.test.ts`.

⏳ **Seit B26, B31 und B19, Startbildschirm** (8. und 24. Dezember 2026):

- ⏳ **„Zuletzt benutzt“ und Strg+K** (seit B18 und B2, 30. Dezember 2026): Steht die Reihe unter den Favoriten
  richtig, oder lieber ganz oben? Und passt die Reihenfolge der Treffer von Strg+K beim schnellen Tippen?
- ⏳ **Touch-Monitor:** Stern, Punkt und „In neuem Fenster öffnen“ an der neuen Kachel antippen,
  in beiden Anordnungen (Symbol oben und daneben) – der Stern schaltet den Favoriten um, ohne das
  Werkzeug zu öffnen. Seit B19 sind Stern, Fenster-Knopf und die Pfeile der Favoriten nach der ersten
  Berührung halb sichtbar und verschwinden, sobald sich die Maus bewegt. Ebenso in der OSC-Steuerung
  im Edit-Modus „Duplizieren“ und „Entfernen“, dort ganz. Seit B53 auch an drei weiteren Stellen, alle
  halb: die Leiste einer Favoriten-Kategorie, die Knöpfe an den Kacheln der Player-Bibliothek, „FPS“ und
  „Live-Vorschau“ über der Vorschau. Reicht halb, oder lieber deutlicher?
- 🟡 **Helles Design und am echten Bildschirm:** Im hellen Design ist alles lesbar (Matthias,
  25. Dezember 2026). Offen: Sind die sechs Farben der Kategorie-Titel und einer getönten
  Favoriten-Kategorie auch auf einem Beamer oder einem matten Monitor gut zu unterscheiden? Der
  Kontrast ist im Test gerechnet, nicht gesehen.

🟡 **Seit G3, Show-Check** (10. Dezember 2026; das E2E spielt den Akku nur vor):

- ✅ **Netzteil ziehen,** während der Stage-Timer ausgibt: Die Kopfzeile wird gelb und meldet den
  Akku (Matthias, Windows-Laptop, 10. Dezember 2026).
- ✅ **„Nicht stören“ und der Hauptschalter der Benachrichtigungen:** Seit der Korrektur stimmt die
  Anzeige nach „Erneut prüfen“ (Matthias, 25. Dezember 2026). Am 10. Dezember war sie falsch: Der
  gelesene Registry-Wert gehört zu Windows 10, Windows 11 setzt ihn nicht mehr. Seitdem liest der
  Show-Check den Hauptschalter (`ToastEnabled`) und das Profil von „Nicht stören“ im CloudStore –
  am selben Tag an diesem Laptop in allen drei Stellungen nachgemessen.
- ⏳ **Ausgabe-Monitor des Players abziehen:** Die Zeile „Monitore“ wird rot; wieder anstecken –
  grün.
- 🟡 **Die Knöpfe „Einstellungen …“** öffnen unter Windows die passende Seite (✅ Matthias,
  10. Dezember 2026); offen: am Mac die Systemeinstellungen (Batterie, Fokus, Displays, Ton –
  ältere macOS öffnen nur die Systemeinstellungen).

⏳ **Netzwerk-Scanner** (nach F21, nie während eines Einsatzes): Greifbar sind ATEM Mini, ATEM Mini
Extreme, NovaPro UHD Jr, Midas M32, Sennheiser ew 300 G3 und „ew digital“ (Entscheidung 16) –
Einstellungen dürfen sich dabei auf keinen Fall ändern. Erst mit „Nur zuhören“ scannen, dann
normal. Während jedes Scans beobachten: Program und Preview am ATEM, Bild auf der LED-Wand,
Szene und Fader am M32, Kanal und Frequenz der Sennheiser-Empfänger – nichts darf sich ändern,
keine Verbindung (ATEM Software Control, NovaLCT, M32-Edit) darf abreißen. Stehen Typ, Modell und
Name richtig da? Den Scan mit Wireshark mitschneiden: Geht an jedes Gerät nur, was
`docs/WERKZEUGE.md` unter „Was der Scan sendet“ nennt? Für F22 je Gerät die Antwort auf
PJLink-Suche, ArtPoll und „Find“ von Allen & Heath mitschneiden (Filter `udp.port == 4352 ||
udp.port == 6454 || udp.port == 51320`), dazu Bonjour (`udp.port == 5353`) für die Punkte „An
Mitschnitten prüfen“ in F22; Namen und Seriennummern unkenntlich machen und die Datei
weitergeben – daraus werden die Antworten der Tests.

⏳ **Seit B35, Schubladen in Gruppen** (10. Dezember 2026, alle vier Schritte; die E2E prüfen
Reihenfolge, Namen und Höhen, nicht, ob man es findet):

- ⏳ **Finden:** Je Werkzeug eine Einstellung suchen, die man selten braucht (OSC: Feedback-Port,
  ATEM: „Beim Start verbinden“, Konverter: „gleichzeitig“, YouTube: Zielordner) – findet man sie
  unter „Erweitert“, ohne zu suchen?
- ⏳ **Überschriften oder Linien:** einmal je Stellung durch die Werkzeuge gehen – stört die
  Überschrift bei Werkzeugen mit nur einer Gruppe (Packliste, Medien-Info: „INHALT“ über allem)?
  Wenn ja, wird daraus ein kleines Paket (eine einzelne Gruppe ohne Überschrift).
- ⏳ **Auswahl:** Im Jingle-Player ein Pad, in der OSC-Steuerung ein Widget, im Video-Generator ein
  Element anklicken – die Gruppe „Auswahl“ erscheint oben, ohne Auswahl ist sie weg. Springt die
  Schublade dabei störend?
- ⏳ **LED-Wall:** Modul über den Kennzahlen umschalten, mit zwei Wänden auch die Wand wechseln –
  zeigen die Knöpfe das Modul der gewählten Wand? Mit der Maus am Laptop (1366 × 768) scrollt die
  Schublade ab Werk nicht mehr. Seit B28 (19. Dezember 2026) sind die Knöpfe groß: Sieht man auf
  einen Blick, welches Modul gewählt ist? Merkt man ohne Erklärung, dass man darauf klicken kann
  (Auswahlkreis, Färbung beim Darüberfahren)? Am 17. Dezember bestätigt: Die Knöpfe zeigen das
  Modul der gewählten Wand.
- ⏳ **Mini-Manual:** „Was fehlt noch“ und „Vor dem Export“ über der Vorschau – reicht der Kopf
  zugeklappt, und stört die Höhe die Vorschau beim Schreiben (die Spalte bleibt beim Scrollen
  stehen)? Im Video-Generator „Nach vorn“, „Nach hinten“ und „Entfernen“ im „⋯“ des Storyboards
  finden (Alt+←/→ und Entf gehen weiter).

⏳ **Seit W2, Stage-Timer als Arbeitsfläche** (21. Dezember 2026; das E2E prüft Maße, dass der
laufende Abschnitt sichtbar bleibt und dass beim Wechsel der Stufe nichts neu aufbaut – nicht den
Eindruck):

- ⏳ **Am Laptop (1366 × 768 und 1024 × 600, auch mit angehefteter Schublade):** Bühne und
  Abschnitte ohne Scrollen? Ist die Vorschau bei 1024 × 600 (293 × 165 px) groß genug, um Restzeit
  und Nachricht zu lesen?
- ⏳ **Knöpfe wie im Player:** Findet man ↺ (Abschnitt von vorn) und ■ (Stopp) ohne die
  Beschriftung von vorher, und trifft man ⏮, Start/Pause und ⏭ sicher?
- ⏳ **In der Show:** Den Timer mit „Automatisch nächster Abschnitt“ laufen lassen und dabei in
  einer Zeile tippen – bleibt das Feld stehen, und rückt die Liste danach zum laufenden Abschnitt?
  Modus „Uhr“: Die Bühne steht links, rechts bleibt die Fläche frei – stört das?

⏳ **Seit W3, Testbildgenerator als Arbeitsfläche** (20. Dezember 2026; das E2E prüft Maße und
Seitenverhältnis, nicht den Eindruck):

- ⏳ **Am Laptop (1366 × 768, auch mit angehefteter Schublade):** Vorschau und Export ohne
  Scrollen? Ein Video exportieren (MP4 und HAP Q) – stehen Fortschritt und der gespeicherte Pfad
  lesbar im schmalen Feld „Export“?
- ⏳ **Breite LED-Wand** (z. B. 3840 × 1080 oder „Aus LED-Wall“): Die Vorschau wird flach und
  steht mittig in ihrem Feld – passt das so, oder stört die leere Fläche darüber und darunter?

⏳ **Seit W4, NovaStar-Steuerung als kleines Werkzeug** (20. Dezember 2026; das E2E prüft mit einem
Schein-Prozessor auf 127.0.0.1 Maße und die gesendeten Bytes, nicht die Wand):

- ⏳ **Mit echtem Prozessor** (NovaPro UHD Jr): verbinden, Helligkeit ziehen, Blackout, Einfrieren
  und Fade to Black ein und aus, ein Preset abrufen – reagiert die Wand jedes Mal, und sind die
  Knöpfe nur rot, solange es wirkt? Während „Fade to Black“ das Fenster verdecken – blendet es
  ohne Stocken weiter?
- ⏳ **Neben der Show:** Fenster schließen und wieder öffnen – steht „verbunden“ noch da (die
  Verbindung hält die App)? Die Anzeige beginnt dann wieder bei 100 %, Blackout steht aus (sie
  zeigt nur, was dieses Fenster zuletzt gesendet hat): Stört das im Betrieb? Wenn ja, wird daraus
  ein Paket (F10, Ist-Zustand vom Gerät).
- ⏳ **Netzwerk-Scanner:** beim Prozessor „IP im NovaStar-Tool verwenden“ – öffnet sich das kleine
  Fenster mit der IP im Feld, und bleibt der Scanner offen? Auch, wenn das Fenster schon offen ist.
- ⏳ **Laptop:** verbunden ohne Scrollen (gemessen 509 px Inhalt bei 552 px Arbeitsfläche)? Getrennt
  reicht der Platz dort nicht ganz (584 px), dann scrollen die zugeklappten Karten unten.

⏳ **Seit B29, Curving-Zeichnung ohne Überlappung** (20. Dezember 2026; die Tests prüfen 40 Fälle
aus Form und Größe mit geschätzter Schriftbreite, nicht die echte Schrift am Gerät):

- ⏳ **Curving-Rechner am Handy** (iPhone und Android, hell und dunkel): Ab Werk stehen über der
  Wand „5 × 2,5°“, „2 × 5°“, „5 × 2,5°“, rechts die Maßlinie mit „h: 0,509 m“, darunter
  „Sehne: 5,893 m“ – alles lesbar, nichts abgeschnitten, auch mit der breiteren Schrift des
  iPhone? Mit „Kreis“ „12 × 30°“ unter dem Kreis?
- ⏳ **LED-Wall-Konfigurator, Draufsicht:** ein flaches Segment (12 Module, 0,4 m Stichhöhe) und
  eine 20 m breite Wand – stehen die Winkel einzeln bzw. „40 × 1°“ über der Wand, und ist die
  Maßlinie als Stichhöhe zu erkennen? Die Winkel rechts vom Scheitel stehen über der Hilfslinie,
  manche dadurch etwas höher als ihre Nachbarn: stört das?
- ⏳ **PDF** hoch und quer mit Segment: Draufsicht wie am Bildschirm, „Sehne“ ganz zu sehen?

⏳ **Seit B36, Vollkreis im PDF und Curving-Rechner mit „Kreis“ am Handy** (21. Dezember 2026; das
PDF ist still über `printToPDF` geprüft, das E2E misst den Rechner nur unter Windows):

- ⏳ **PDF quer mit Vollkreis** aus dem LED-Wall-Konfigurator (uS2+, „Vollkreis“, z. B. 36 × 10°):
  Steht alles bis zur „Winkelverteilung je Modul“ auf Seite 1, und beginnt „Signalverkabelung“
  oben auf Seite 2? Ist der kleinere Kreis (höchstens 280 px hoch) mit „36 × 10°“ darunter gut
  lesbar? Hochformat: Kreis höchstens 420 px.
- ⏳ **Curving-Rechner am Handy**, Form „Kreis“ (darunter steht dann „Zurücksetzen“): Unter Android
  ohne Scrollen, „Zurücksetzen“ ganz zu sehen? Am iPhone: Stehen „12 Module · je 30°“ und
  „R 0,955 m“ in einer Zeile, auch bei „16 Module · je 22,5°“? Wenn nicht, gilt B37.

⏳ **Seit B70, Rechner am Handy mit offener Tastatur und größerer Zeichnung** (1. Januar 2027, aus der Abnahme
vom 31. Dezember; die Lücke ist aus dem Bildschirmfoto nachgerechnet und die Abhilfe mit einer niedrigeren
Seite nachgestellt, an einem echten Android noch nicht gesehen). Vorher auf der Startseite unten nachsehen,
dass die neue Version läuft:

- ⏳ **Tastatur, Android:** im Curving-Rechner in „Radius“ tippen. Bleibt die Kopfzeile oben stehen, ist das Feld zu
  sehen, und ist die große leere Fläche über der Tastatur weg? Dasselbe im Kreisrechner, im DMX-Dip-Schalter, im
  Testtongenerator und in der Projektion: Dort war sie am größten. Im Kreisrechner und im DMX-Dip-Schalter
  bleibt ein kleiner Rest frei, weil ihre Seite so kurz ist. Tastatur zu: Steht alles wie vorher?
- ⏳ **Tastatur, Android quer:** im RTA unter „Einstellungen“ und in der Stromlast in ein Feld tippen: Siehst du,
  was du tippst? Mit laufender Messung im RTA: Zeichnet er danach weiter?
- ⏳ **Zeichnung im Curving-Rechner, Android:** 6 m mit 0,5 m und mit 1,9 m Stichhöhe, dann „Kreis“. Sind die
  Zeichnungen jetzt groß genug und etwa gleich groß? Passt die Seite weiter ohne Scrollen, auch wenn „Zurücksetzen“
  darunter steht? Beim Halbkreis stehen die Winkel nur noch in der Zeile unter der Zeichnung: Fehlen sie dir darin?
- ⏳ **iPhone:** die Zeichnung ebenso. Die Tastatur sollte sich dort verhalten wie vorher – springt etwas?

⏳ **Seit F25, Leiste „Jetzt live“ am Startbildschirm** (26. Dezember 2026; das E2E prüft Ausgaben als
Fenster, stille Jingles und den Testton, einen zweiten Monitor hat die CI nicht):

1. Video-Player im Vollbild auf dem zweiten Monitor, zurück zum Startbildschirm: Steht dort derselbe
   „Monitor 2“ wie in der Auswahl des Werkzeugs, und zählt die Restzeit mit?
2. „Beenden“ → „Beenden“: Geht nur diese Ausgabe zu, und läuft der Rest ohne Ruckeln weiter?
3. Einen Stream starten und in VLC ansehen: Steigt die Zahl der Zuschauer (nach höchstens 3 s)?
4. Jingles in einem eigenen Fenster abspielen: „Beenden“ blendet sie aus.
5. Den Video-Player beenden, während sein Werkzeug zu ist, danach das Werkzeug öffnen: Er steht an
   derselben Stelle und läuft nicht von selbst los. Passt das so? (Neu und nicht vorher gefragt; vorher
   lief er beim Öffnen von selbst weiter, mit Ton.)

🟡 **Seit B60, Playlist über NDI und Stream ohne das Werkzeug** (26. Dezember 2026; das E2E prüft Bilder und
Videos am Stream, NDI nutzt dasselbe unsichtbare Fenster):

1. Nur NDI oder Stream an, eine Playlist aus Videos und Bildern: die Mottulbox minimieren, danach ein
   anderes Werkzeug öffnen. Läuft beim Empfänger alles weiter, auch der Ton? Am 30. Dezember 2026 nicht
   (Matthias, mit `npm run dev`): NDI blieb stehen, die Zeiten auch, und nach der Rückkehr begann die Vorschau
   an der alten Stelle. Ursache war B65, behoben mit B66 – bitte noch einmal.
2. Dazu das Vollbild auf dem zweiten Monitor starten und wieder beenden: Läuft es beim Empfänger ohne
   Sprung weiter, und beginnt das Vollbild dort, wo der Titel gerade ist (seit B67)? Bis es geladen ist,
   bleibt am Rechner eine Pause von etwa 0,3 s (mit `npm run dev` bis 0,8 s). Stört sie? Dann müsste die
   Vorschau weiterspielen, bis das Vollbild so weit ist – ein eigenes Paket.
3. ✅ Nichts sendet, die Vorschau spielt: zurück zum Startbildschirm. Es ist still, und beim Öffnen steht der
   Player an derselben Stelle (Matthias, 30. Dezember 2026).
4. Kommt der Ton des Rechners aus dem HDMI-Monitor: diesen abziehen, während NDI oder der Stream ein Video
   mit Ton zeigt. Läuft es beim Empfänger weiter?
5. Am Mac: ein Video mit Ton, länger als eine Minute, über den Stream. Bleibt es im Tempo, und liegt der
   Ton beim Bild? (Vorher lief es auf den Macs der CI nach 30 Sekunden zu langsam.)

🟡 **Seit B63, Vorschau des Players nach dem Minimieren** (28. Dezember 2026, an echten minimierten Fenstern
gemessen):

1. Vollbild auf dem zweiten Monitor, Live-Vorschau an: die Mottulbox ein paar Mal minimieren oder ganz
   verdecken und zurückholen. Zeigt die Vorschau gleich wieder dasselbe wie die Wand?
2. ✅ Nichts sendet, eine Playlist läuft in der Vorschau: minimieren und nach einer Minute zurück. Sie ist
   weitergelaufen (Matthias, 30. Dezember 2026).

🟡 **Seit B64, Playlist ansehen und starten** (29. Dezember 2026):

1. Eine gespeicherte Playlist läuft auf dem zweiten Monitor: einen anderen Reiter anklicken. Läuft die Wand
   ohne Ruckler weiter, und siehst du auf einen Blick, was läuft und was du nur ansiehst?
2. „Starten“, danach ein Klick auf einen Titel in einer anderen Playlist: Wechselt die Wand ohne schwarzes
   Bild dazwischen?
3. ✅ Dasselbe am Handy: „Starten“ ist gut zu treffen, und beim Durchsehen startet nichts aus Versehen
   (Matthias, 30. Dezember 2026).
4. Während eine läuft: „+ Neu“, Medien hineinlegen, umsortieren, dann starten. Ist immer klar, dass die Medien
   dort landen und nicht auf der Wand?

⏳ **Seit F4, Steuern aus eigenen Programmen** (30. Dezember 2026, nur falls genutzt): in Companion eine
Verbindung „Generic HTTP“ nach [FERNSTEUERUNG.md](FERNSTEUERUNG.md) anlegen und den Player starten. Reicht die
Anleitung, um weitere Befehle einzurichten?

✅ **Seit B34, Sätze der Info-Zeile in Video-Player und Stage-Timer:** passt (Matthias, 25. Dezember 2026) –
kein Satz ist unklar, und die Tooltips des Systems (`title`) stören daneben nicht. Sie bleiben also. Die
übrigen Werkzeuge bekommen ihre Sätze nach demselben Muster
([B34](#b34--info-zeile-kurze-erklärungen-je-werkzeug)).

🟡 **Seit B17, B21, B40, B42, B44, B56 und B68, Handy-Steuerseiten** (das E2E prüft alles mit
eingefrorener und gebremster Verbindung, zwei Tipps ohne Abstand und halb geschickten Dateien, aber
nicht mit echtem WLAN und Handy-Browser):

- 🟡 **Leiste beim Hochladen** (B56): Sie ist da, der Fortschritt ist gut zu erkennen, und danach meldet sie, dass
  der Rechner den Ton umrechnet (Matthias, 30. Dezember 2026, ein Video mit 2,2 GB). Offen: die Seite neu laden,
  solange der Rechner rechnet – die Leiste ist wieder da. Am iPhone: Ist die unterste Zeile frei vom
  Home-Balken?
- ⏳ **Tempo beim Hochladen** (B68, aus der Abnahme: „bei langsamer übertragung passiert wenig“): weit weg vom
  WLAN-Router ein Video hochladen. Zeigt die Leiste nach etwa drei Sekunden, wie schnell es geht, und siehst du
  daran, dass etwas läuft? Darunter steht „Display anlassen, bis alles hochgeladen ist“ – reicht der Hinweis?
- ⏳ **Bibliothek einklappen** (B68): auf „Bibliothek“ tippen. Ist sie zu, und bist du mit „+ Hochladen“ und der
  Kamera so schnell wie vorher? Die Seite neu laden: Sie bleibt zu.
- ✅ **Flugmodus** (B21) an allen vier Steuerseiten – Video-Player, Jingles, OSC und Stage-Timer: Im Flugmodus sind
  die Bedienelemente gesperrt, danach geht die Seite rasch wieder (Matthias, Player 25. Dezember, alle
  30. Dezember 2026).
- ⏳ **Zweimal schnell tippen** (B17, seit B68 auch im schnellen WLAN) auf Play im Player, Start im Timer und
  ein Jingle-Pad im Modus „Toggle“: Es spielt bzw. läuft und bleibt dabei, nah am Router und weit weg. Am
  31. Dezember 2026 ging es kurz an und gleich wieder aus (Matthias: „Jeder Tipp zählt. Bei Pause bewirkt das
  einmal kurz Play, dann wieder Pause“) – daraus wurde die Sperre von 0,3 Sekunden (Entscheidung 21). Danach
  absichtlich kurz nacheinander Play und Pause: Kommt sie dir in die Quere?
- 🟡 **Zweimal schnell auf ✕ tippen** (B40) in der Playlist des Players: Es ist genau einer weg (Matthias,
  25. Dezember 2026). Offen: weit weg vom WLAN-Router; mehrere Titel nacheinander
  entfernen: Geht das flott genug, oder kommt dir die Sperre von 0,3 Sekunden in die Quere? Beim
  letzten Titel der Liste rückt die Bibliothek nach; am Tablet (820 × 1180) lag dann „+ Hochladen“
  unter dem Finger, ein zweiter Tipp öffnet die Dateiauswahl – stört das?
- ⏳ **Beim Hochladen ausschalten** (B42): im Player am Handy zwei größere Videos auf einmal
  auswählen und am Rechner „Handy“ ausschalten, solange das erste noch hochlädt. Kommt das erste
  ganz in die Bibliothek, und steht das zweite am Handy unter „nicht geladen“? Dann erscheint das
  Banner, und nichts lässt sich mehr steuern. Wieder eingeschaltet, verbindet sich die Seite selbst.
- 🟡 **Länger als fünf Minuten hochladen** (B44): Videos mit 2 GB und mehr kamen dreimal ganz an (Matthias, 25. und
  30. Dezember 2026), aber schon nach 68, 81 und 161 Sekunden – die fünf Minuten sind damit nicht geprüft.
  Dafür im Player am Handy ein Video auswählen, das so lange braucht (im schnellen WLAN mehr als 4 GB, höchstens
  8 GB; sonst weit weg vom Router), und das Display anlassen.
  Kommt es ganz in die Bibliothek? Danach dasselbe noch einmal und das Handy dabei sperren: Lädt es
  weiter, oder steht nach dem Entsperren „Verbindung abgebrochen“ da? Der Rechner wartet eine Minute
  auf das nächste Stück. Ist das für ein Handy in der Hosentasche zu kurz, lässt es sich ändern.

## Entscheidungen

Offen sind Nr. 12 (seit dem 6. Dezember 2026) und Nr. 19 (seit dem 17. Dezember 2026). In Klammern steht
jeweils der Vorschlag; er gilt erst, wenn du ihn bestätigst.
Entschiedene behalten ihre Nummer, damit Verweise darauf stimmen:

1. **Reihenfolge** – entschieden am 6. Dezember 2026 („Ja, wie im Plan“): die Etappen wie in der
   [Übersicht](#übersicht-und-reihenfolge), dazu G1 und G3 aus Nr. 13.
2. **Neuer Aufbau der Rechner** (K6) – entschieden am 24. November 2026, siehe unten.
3. **Rechner merken sich die Eingaben** (K4) – entschieden am 24. November 2026, siehe unten.
4. **Kategorie „Rechner“** – entschieden am 6. Dezember 2026: Sie heißt weiter „Rechner“, nicht
   „Rechner & Messen“.
5. **Arbeitsfläche für weitere Werkzeuge** – entschieden am 24. November 2026: W1
   (Video-Generator) zuerst, siehe unten. Für W2 bis W5 gilt die Reihenfolge der Tabelle unter
   [W](#w--arbeitsfläche-für-weitere-werkzeuge) als Vorschlag.
6. **Verbundene Geräte wach halten** – entschieden am 6. Dezember 2026 („Ja, wach halten und
   nachfragen“): gebaut am 24. Dezember 2026 (F26, unter „Erledigt“).
7. **Ordner `Beispiele/`** – entschieden am 6. Dezember 2026: ignoriert (`.gitignore`); die
   OBS-Datei darin kommt anonymisiert als Test-Fixture ins Repo, sobald MM3 den OBS-Import baut.
8. **Worktree `wonderful-taussig-0eac94`** – entschieden am 27. November 2026 („Ja,
   archivieren“): mit seiner Sitzung archiviert, Worktree (1,8 GB) und Branch
   `electron-45-pruefung` gelöscht; der Stand war ganz in main.
9. **ATEM: Makro-Platz für die SuperSource-Animation** – entschieden am 6. Dezember 2026: Ja, ein
   freier von hinten (nie ein fremder, siehe [Entwurf](PLAN-ATEM.md)).
10. **ATEM: wofür zuerst** – entschieden am 6. Dezember 2026: für den Laptop neben dem Mischer;
    S1 (PIN) und AT8 bleiben, wo sie sind.
11. **ATEM: Sperre** – entschieden am 6. Dezember 2026: ein Schalter, Entsperren ohne Rückfrage.
12. **Mini-Manual: Beispieldateien** für die Importe – exportiertes Stream-Deck-Profil (am besten
    je Gerät), Companion-Export, ein MadMapper-6-Projekt und ein Abzug seines OSCQuery-Baums,
    NovaLCT-Dateien. Eine OBS-Szenensammlung liegt vor. (Matthias sammelt; ohne Datei kein
    Import.)
13. **Neue Werkzeuge** – entschieden am 6. Dezember 2026: G1 (Betrachtungsabstand) vorgezogen in
    Etappe 1 nach R1, G3 (Show-Check) als Erstes in Etappe 2. Die übrigen aus Teil G bleiben
    Steckbriefe. Der gewünschte Curving-Rechner ist seit dem 28. November 2026 gebaut,
    G1 seit dem 6. Dezember 2026.
14. **LED-Wall: Kreissegment aus Sehne bis zum Halbkreis** – entschieden am 3. Dezember 2026
    („Vorschlag angenommen“): Der Winkel wird bis 180° gesucht, darüber nur bei einer Stichhöhe
    über der halben Sehne. Umgesetzt mit F20 (siehe Erledigt).
15. **Stream: Bild nach der Medien-Uhr legen (ST8)** – entschieden am 4. Dezember 2026 („Setze
    Paket ST8 aus docs/PLAN.md um“, auf den Vorschlag „ST8 bauen“): Der Spiegel schreibt als
    Kennung, wann die Medien-Uhr beim Bild stand, der Ausgleich seiner Verspätung fällt weg.
    Grundlage waren vier CI-Läufe (47270363608, 47281705487 mit Wiederholung, 47291960171): Der
    Spiegel lag in vier von zehn bis ±32 … 37 ms daneben, Ton-Takt und Rest meist um wenige ms.
    Umgesetzt mit ST8 (siehe Erledigt).
16. **Netzwerk-Scanner erkennt AV-Geräte (F21, F22)** – entschieden am 4. Dezember 2026 („1, 2
    und 3 wie vorgeschlagen“), siehe unten. Umgesetzt mit F21 (siehe Erledigt), die Regeln stehen
    im Skill `netzwerk-scanner`; für [F22](#f22--netzwerk-scanner-stufe-2) fehlen die Mitschnitte.
17. **Review vom 4. Dezember 2026** – entschieden am 5. Dezember 2026, siehe unten; die Fragen in
    F23 (Notfall-Knopf), F24 (Wiederaufnahme) und B18 (Zuletzt benutzt) am 6. Dezember 2026, siehe
    dort (alle Vorschläge angenommen).
18. **Zoomen auf den Handy-Steuerseiten** – entschieden am 6. Dezember 2026: bleibt gesperrt
    (`user-scalable=no`). Im Einsatz verhindert die Sperre, dass ein Tipp neben den Knopf die
    Seite vergrößert und die Knöpfe verschwinden; wer schlecht sieht, stellt am Handy eine größere
    Schrift ein.
19. **Schublade nach B35: Kategorie-Leiste aus B27 streichen?** Die Design-Runde vom 6. Dezember
    wählte eine Leiste mit einem Bereich zur Zeit; B35 hat am 10. Dezember entschieden, dass die
    Schublade keine Reiter bekommt, weil man in der Show mehrere Bereiche zugleich braucht. (Ja,
    streichen; B27 behält ziehbare Breite, eingerückte abhängige Optionen und den Punkt bei
    Abweichung von der Vorgabe, Pilot am Video-Player.)
20. **Curving aus Radius und Bogenlänge** (F30) – entschieden am 19. Dezember 2026 an der Skizze
    `docs/bilder/curving-radius.svg` („1–4 wie vorgeschlagen“): in beiden Werkzeugen, ein dritter
    Knopf „Radius“ unter „Vorgabe“ (im Rechner die Form im Kopf der Karte), gebaut wird die Form
    mit der kleinsten Abweichung vom Kreis (in cm angezeigt), nicht über den Halbkreis hinaus
    (mit Hinweis). Umgesetzt mit F30 (siehe Erledigt).
21. **Zweiter Tipp im schnellen WLAN** (nach B17) – entschieden am 31. Dezember 2026, nachdem Matthias es am
    Handy ausprobiert hat („Jeder Tipp zählt. Bei Pause bewirkt das einmal kurz Play, dann wieder Pause.“):
    Nach einem Tipp nimmt derselbe Knopf 300 ms nichts an, und zwar nur Play/Pause, Start/Pause und
    Jingle-Pads im Modus „Toggle“ (umgesetzt mit B68). OSC-Schalter gehören nicht dazu. Fürs
    Löschen per ✕ gibt es die Sperre am Handy (B40) und am Rechner (B41, B43), für „Vollbild
    starten“ und die anderen Start-Knöpfe der Leiste am Rechner (B46), siehe unten. Keine haben am
    Rechner Play/Pause, Start/Pause, die Schalter der Leiste (NDI, Stream, Handy, Ton) und der Start
    von Testton und RTA; dort ist nicht gemessen, was ein Doppelklick anrichtet.
22. **ATEM verbunden: auch den Bildschirm anlassen?** (B58) – entschieden am 25. Dezember 2026 („Alle vier
    bauen“): ja, solange der Mischer verbunden ist, auch im Probebetrieb. NovaStar und OSC halten weiter
    nur den Rechner wach.
23. **„Unverändert“ mit Ton, den der Player nicht kann: vorher fragen?** (B57) – entschieden am 25. Dezember
    2026 („Alle vier bauen“): ohne Frage umrechnen und es am Medium zeigen („· Ton umgerechnet“). Am Bild
    ändert sich nichts, und lädt jemand vom Handy hoch, sitzt vielleicht niemand am Rechner, der antwortet.
24. **Playlist: ein Klick zeigt sie nur, gestartet wird extra?** (B64) – entschieden am 29. Dezember 2026
    („Ja, so bauen“, in zwei PRs): ja, am Rechner und am Handy, wie in der Skizze. Eine Playlist, die nicht
    läuft, speichert Änderungen sofort, die laufende erst mit „Speichern“.

Entschieden – damit nichts neu gefragt wird:

- **Verlässt man den Video-Player und keine Ausgabe läuft, hält er an** (B60, 26. Dezember 2026, „Ja, B60 als
  Nächstes bauen“ auf den Vorschlag): an derselben Stelle. Beim Öffnen steht er dort und läuft erst auf
  „Play“ weiter.
- **„Jetzt live“ zeigt nur Ausgaben, und „Beenden“ fragt nach** (F25, 26. Dezember 2026, an der Skizze:
  „Jetzt mal ohne graue leiste find ich gut. Beim Drücken des beenden Knopfes aber besser einmal
  nachfragen und nicht sofort schließen“): Die graue Zeile darunter (laufende Aufträge, verbundene
  Handys) kommt vorerst nicht. Aus der Skizze außerdem angenommen: „Beenden“ statt „Stopp“ (im Stage-Timer
  setzt „Stopp“ auf den ersten Abschnitt zurück), je Ausgabe ein eigener Knopf und kein „Alles beenden“ –
  das wird der Notfall-Knopf (F23).
- **„Live“ und „Läuft“ in der Leiste** (B46, 23. Dezember 2026, an einem Bild mit vorher und
  nachher, „So bauen“): Das Schild steht anstelle der Beschriftung („Ausgabe“, „Auftrag“), nicht
  dahinter und nicht rechts. Nach dem Start nimmt der Knopf an derselben Stelle 0,3 Sekunden lang
  nichts an, wie ✕ in den Listen; „Stopp“ im Jingle-Player bekommt keine Sperre.
- **Fernsteuerung ausschalten, während ein Handy hochlädt** (B42, 22. Dezember 2026, „Zu Ende
  laden“): Die Datei, die gerade übertragen wird, kommt noch ganz an. Alles andere ist sofort aus –
  keine Befehle, keine weiteren Dateien. Kommt eine Minute lang nichts mehr, endet auch sie (B44).
- **✕ und Papierkorb in Listen** (22. Dezember 2026; Playlist am Handy B40, „Mit 0,3 s Sperre“, am
  Rechner B41 dasselbe, alle anderen Listen B43): Ohne Rückfrage verschwindet nur der Eintrag, auf
  den getippt oder geklickt wurde; rückt die Liste nach, nimmt ✕ kurz nichts an. Für Play/Pause,
  Start/Pause und Toggle-Pads am Handy gilt dieselbe Zeit (Nr. 21).
- **Stage-Timer als Arbeitsfläche** (W2, 21. Dezember 2026, an den Skizzen
  `docs/bilder/stage-timer-layout-breit.svg`, `docs/bilder/stage-timer-layout-mittel.svg`,
  `docs/bilder/stage-timer-layout-schmal.svg` und einem Vergleich
  zweier Varianten): Die Bühne ist fest 450 px breit wie beim Player (B24) – die Vorschau soll in
  jedem Fenster gleich groß sein, ihre größte Größe wie dort. Die Nachricht an die Bühne bleibt in
  der Bühne (nicht als eigenes Feld unter den Abschnitten, dann wäre die Vorschau auch bei
  1024 × 600 voll groß, die Liste aber nur vier Zeilen hoch). Mit der Zeile „Danach: …“. Knöpfe
  und Symbole wie beim Player, damit alles einheitlich ist.

- **Einstellungen der Werkzeuge und Rahmen der Info-Zeile** (10. Dezember 2026, an der
  Vergleichsseite „Schubladen vorher und nachher“ mit echten Aufnahmen): B35 alle neun Vorschläge
  angenommen, Skizzen freigegeben, dazu der Schalter „Überschriften | Linien“ und das Modul des
  LED-Wall-Konfigurators als Knopfgruppe in der Arbeitsfläche (siehe B35); B34 ohne Rahmen, mit
  feiner Linie davor, und auf Nachfrage zwei Zeilen in gleicher Schrift (siehe „Erledigt“).
- **Design-Runde vom 6. Dezember 2026** (an Skizzen im Chat):
  1. Schublade: „A + ziehbare Breite mal repräsentativ probieren an einem Tool“ – Pilot an der
     LED-Wall, vorher messen, welche Werkzeuge viel Inhalt in der Schublade haben, auch mit
     wenigen Bereichen (B27).
  2. Modul der LED-Wall als drei Knöpfe oben in der Arbeitsfläche (umgesetzt am 10. Dezember
     2026 mit B35, größer gewünscht am 17. Dezember, groß seit B28 am 19. Dezember 2026).
  3. Startbildschirm: Kategorie-Titel größer, mit Farbe am Titel; die Kacheln bleiben in der
     Akzentfarbe (B31, umgesetzt am 8. Dezember 2026 zusammen mit B26).
  4. NovaStar wird ein kleines Werkzeug im eigenen Fenster, nur in der App (W4).
  5. Name und Kunde im Kopf der Projektdatei, kein app-weites Projekt (F27).
  6. Curving-Zeichnung: Winkel außerhalb der Kurve, Stichhöhe als seitliche Maßlinie (B29,
     umgesetzt am 20. Dezember 2026 – dazu am selben Tag die drei Vorschläge vom 17. Dezember
     angenommen: Winkel je Gruppe, Rand aus der Schrift, eine Prüfung für alle Beschriftungen).
  7. QR-Code für den Stream (B30).
  8. Die vier weiteren Vorschläge („Alle vier“) als Pakete: Show-Modus (F28), Zahlenfelder wie in
     Profi-Software (B32), Strg+K auch für Befehle (B33), Arbeitsplätze (F29).

- **Review vom 4. Dezember 2026** (5. Dezember 2026, die vier Vorschläge bestätigt):
  1. Die Pause des Stage-Timers sieht auch die Bühne: Ausgabe, Bühnen-Anzeige, NDI, Stream und
     Handy (R2).
  2. Die Korrekturen in der Arbeitskopie gehen als zwei Pull Requests nach main: Sicherheit und
     Technik (R1), Bedienung (R2) – beide erledigt (7. und 5. Dezember 2026).
  3. Als Pakete aufgenommen: Notfall-Knopf (F23), Wiederaufnahme nach einem Absturz (F24),
     Leiste „Jetzt live“ (F25, umgesetzt am 26. Dezember 2026), „Zuletzt benutzt“ (B18, umgesetzt am 30. Dezember 2026). Die übrigen Vorschläge stehen als
     kleinere Pakete in B, E und S oder unter [Nicht tun](#nicht-tun-nicht-geplant).
  4. Der Bericht selbst wird nicht aufbewahrt: Was offen ist, steht hier; die Prüfaufträge der
     vier Prüfer stehen im Skill `review-checkliste`.

- **Netzwerk-Scanner erkennt AV-Geräte** (4. Dezember 2026, „1, 2 und 3 wie vorgeschlagen“):
  1. Der Scan fragt bei „Scannen“ je einmal ins gewählte Netz: `/xinfo` an UDP 10023 und 10024,
     `WING?` an UDP 2222, Bonjour nach rund 30 Diensttypen.
  2. ATEM zuerst über Bonjour; den Handshake an UDP 9910 bekommen nur noch Adressen mit
     Blackmagic-MAC, die sich nicht per Bonjour gemeldet haben.
  3. Ein Schalter „Nur zuhören“ in der Leiste, keine Sperrliste.
  4. Matthias: Ein Scan darf nichts Unvorhergesehenes auslösen – keinen Quellenwechsel am
     Videomischer, keine geänderte Einstellung (am 5. Dezember war noch Einsatz). Nach dem Einsatz
     greifbar für die Abnahme: ATEM Mini, ATEM Mini Extreme, NovaPro UHD Jr, Midas M32,
     Sennheiser ew 300 G3 und „ew digital“ (EW-D hat kein Netzwerk, EW-DX schon – am Gerät
     klären); Einstellungen dürfen sich dabei auf keinen Fall ändern.
- **ST6: Umfang, Kennung, Bildtakt, zwei PRs** (3. Dezember 2026, „Ja, alle vier so“):
  1. Die Kennung bekommt nur der Video-Player. Der Stage-Timer bekommt nur den Bildtakt, mit der
     Ankunftszeit wie heute; Werkzeuge, die später dazukommen (Testbildgenerator, Vorschau des
     Video-Generators), nutzen denselben Baustein.
  2. Die Kennung steht in einer 8 px hohen Leiste unter dem Bild; NDI und Stream bekommen das
     Bild ohne die Leiste – nicht in den untersten Bits des Bildes.
  3. Bildtakt: Lücken nach einem Hänger auf einmal füllen, mit gestauten echten Bildern, sonst
     das letzte wiederholen. Ein Neustart von ffmpeg bekommt einen neuen Startpunkt wie beim Ton,
     die Zeit springt nie zurück. Kommt ffmpeg nicht nach, das letzte Bild wiederholen; ab 3 s
     Rückstand Neustart mit Protokollzeile.
  4. Zwei PRs: zuerst „Spiegel zeichnet selbst“ (Zeiten wie heute, Ausgabe gleich), dann
     „Bildtakt“ mit der Abnahme über mehrere macOS-Läufe.
- **ST6 ohne Abnahme am Mac bauen** (3. Dezember 2026, „ST6 jetzt bauen“, nachdem Aufwand –
  mehrere Tage – und Risiko – der Ausgabeweg der Show – erklärt waren): Bisher sollte erst die
  Abnahme am Mac zeigen, ob der main dort so stockt wie auf dem macOS-Runner. Die Abnahme bleibt
  als Prüfung danach.
- **Neue Version melden und „Was ist neu“** (28. November 2026, an der Skizze: „So bauen“, „Ja,
  ab Werk an“): Die Version steht klein neben dem Namen auf dem Startbildschirm, nicht in jeder
  Kopfleiste; „0.3.0 ist da“ nur auf dem Startbildschirm, in Werkzeugen nur ein Punkt am Menü;
  die Prüfung bei GitHub ist ab Werk an und im App-Menü abschaltbar. Umgesetzt mit S5.
- **Curving-Rechner als kleines Werkzeug** (28. November 2026, an der Skizze: „So bauen“,
  „Segment und Vollkreis“, „Nur uS2+“, „Nein, später mit V1“): G14 kommt nach der Skizze in App
  und PWA. Formen Segment und Vollkreis – Builder und Squircle bleiben im LED-Wall-Konfigurator;
  nur das uS2+; keine Übergabe an den Konfigurator, bis V1 den Übergabe-Speicher verallgemeinert.
  Umgesetzt mit G14.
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
  2026, „B1 nein (find ich nicht so sinnvoll)“). Bei Strg+K (B2, umgesetzt am 30. Dezember 2026) öffnet Enter
  den gewählten Treffer.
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
- **Aus dem Review vom 4. Dezember 2026, bewusst nicht eingeplant:** Mutation-Testing
  (StrykerJS), Property-Tests mit fast-check (der Zufallstest aus R1 deckt die Grenzen zu
  fremden Eingaben ab) und ein Dauerlauf über eine Nacht – neu bewerten, wenn ein Fehler
  auftaucht, den die Tests hätten finden müssen. Eine Quittungsschicht für Befehle der
  Fernsteuerungen – B17 löst den doppelten Tipp einfacher. Eine Dichtestufe „Groß“ – neu
  bewerten, wenn jemand sie braucht.

## Erledigt – nicht neu planen

Damit nichts doppelt geplant wird. Was die App kann, steht in [WERKZEUGE.md](WERKZEUGE.md), wie
sie gebaut ist, in [ENTWICKLUNG.md](ENTWICKLUNG.md), die Einzelheiten im Git-Log.
- **Januar 2027:** Rechner am Handy nach der Abnahme vom 31. Dezember (B70, 1. Januar). Am Gerät offen.
  - **Lücke über der Tastatur:** Chrome unter Android macht seit Version 108 nur den sichtbaren Ausschnitt
    kleiner, die Seite bleibt so hoch wie ohne Tastatur. In der Handy-App scrollt nur der Inhalt, also schob Chrome
    die ganze Seite hoch, bis an ihr leeres Ende: Die Kopfzeile war weg, über der Tastatur blieben bis zu 473 px
    leer (Kreisrechner; DMX-Dip-Schalter 453, Testtongenerator 136, Projektion 117, Curving-Rechner 114; nachgerechnet
    an allen 13 Werkzeugen, am Foto auf den Pixel). „Betrachtungsabstand“ fiel nicht auf, weil seine Seite den
    Bildschirm füllt. Jetzt wird die Seite selbst niedriger (`interactive-widget=resizes-content` in
    `src/pwa/index.html`). Das Querformat gilt dafür erst ab 500 px Breite – mit Tastatur ist ein Handy
    auch hochkant breiter als hoch, und die Kopfzeile wäre beim Tippen verschwunden.
  - **Zeichnung im Curving-Rechner:** Sie war am Handy fest 96 px hoch, ein Halbkreis nicht halb so breit wie ein flacher
    Bogen, weil links und rechts von ihm Winkel standen. Jetzt füllt sie den freien Platz, und Winkel, die die Wand in
    der niedrigen Zeichnung deutlich verkleinern, fallen weg (sie stehen in der Zeile darunter). Bei 393 × 824: flacher
    Bogen 236 px breit wie vorher, Halbkreis 236 statt 107, Vollkreise 173 bis 192 statt 54 bis 72. Kein Knopf
    zum Vergrößern, keine Seite scrollt, die vorher nicht scrollte. Der Kreisrechner blieb, wie er ist: Er hat
    keine Zeichnung, gemeint war „Kreis“ im Curving-Rechner.
  - **Abnahme:** neues `e2e/rechner-pwa.mjs`, das erste E2E der Handy-App: alle 13 Werkzeuge in Handygröße, mit offener
    Tastatur, dazu die Maße der Zeichnung (am alten Stand zwei von drei Schritten rot). Nebenbei endet jeder
    E2E-Lauf 20 s früher, ein Zeitgeber hielt ihn nach dem Schließen der App noch offen.

- **Januar 2027:** Handy-Steuerseiten nach der Abnahme vom 31. Dezember (B68, 1. Januar). Am Gerät offen.
  - **Doppelter Tipp** (Entscheidung 21): Play/Pause, Start/Pause und Toggle-Pads nehmen nach einem Tipp 300 ms
    nichts an. Die Sperre ist ein Baustein für alle Steuerseiten (`mbTipp` in `remote/remotePwa.ts`), das ✕ der
    Playlist benutzt ihn mit. Sie gilt je Knopf und rechnet mit der Zeit des Tipps, nicht der Verarbeitung (B52).
    In `remote/steuerBefehle.test.ts` und `e2e/steuerseiten.mjs` schlägt der Knopf zwischen den beiden Tipps
    wirklich um; am alten Stand sind alle drei Werkzeuge rot.
  - **Bibliothek einklappen:** ab Werk offen, das Handy merkt es sich. Eingeklappt steht die Zahl der Medien
    daneben, „+ Hochladen“ und die Kamera bleiben an ihrem Platz, auch auf schmalen Handys, wo die Zeile
    umbricht. Die Seite wird dabei kürzer und rutscht nach; ein Schild fängt so lange den zweiten Tipp ab,
    sonst startete er den Titel, der dann dort liegt.
  - **Hochladen:** Die Leiste zeigt das Tempo der letzten fünf Sekunden, höchstens jede Sekunde neu. Auf
    langsamer Leitung meldet der Browser nur etwa alle 1 bis 1,5 s ein Stück (gemessen mit 90 und 420 KB/s), erst
    nach 2 s ohne eins sinkt die Zahl, bis dort „stockt“ steht. Dazu „Display anlassen, bis alles hochgeladen
    ist“: nur ein Satz, denn wach halten darf eine Seite das Handy nur über https.
- **Dezember 2026:** Ausgabe, NDI und Stream des Video-Players beginnen dort, wo der Titel gerade ist (B67,
  31. Dezember; aus dem Mangel vom selben Tag). Solange das Fenster lädt, meldet niemand die Stelle – es begann
  bei der letzten Meldung vor dem Klick, 0,3 bis 0,6 s zu früh (mit `npm run dev` bis 1,2 s), und blieb so weit
  hinter Stream und NDI, bis der nächste Titel kam. Jetzt rechnet der main beim Laden die Zeit seit der letzten
  Meldung dazu (`playerStateJetzt`): gemessen 0,15 bis 0,26 s daneben, so lange braucht das Video zum Anlaufen.
  Neuer Schritt in `e2e/playlist-lauf.mjs` (das Fenster lädt dort 3 s länger), am alten Stand rot: 3,3 s neben
  dem Stream.
- **Dezember 2026:** NDI und Stream standen bei `npm run dev` still (B66, 31. Dezember; Mangel aus der Abnahme
  vom 30. Dezember, Ursache B65). Beim ersten Titel mit Tonspur blieben Bild, Playlist und Zeiten stehen. Die
  Entwicklungsfassung von React startet jeden Effekt erst zur Probe, und seit B65 bekam schon dieser
  verworfene Start die Videos des Spiegels – ein `<video>` hängt aber für immer an seinem ersten
  Ton-Kontext. Jetzt bindet erst der Start an, der bleibt. Die gebaute App war nie betroffen, deshalb blieb die CI
  grün: Sie lässt `playlist-lauf` unter Linux jetzt ein zweites Mal laufen, mit der Oberfläche wie bei
  `npm run dev` (`E2E_DEV=1`).
- **Dezember 2026:** Stream und NDI ohne Tonausgabe am Rechner (B65, 30. Dezember). Die Videos des Spiegels
  hängen jetzt am Ton-Kontext, sobald es ihn gibt, bis zum Tap am stummen Ausgang – vorher erst nach dem Laden
  des Worklets. Startete ein Video früher, scheiterte es ohne Tonausgabe, der Stream blieb stumm, und die
  Playlist konnte stehen (einmal in der Windows-CI). Kommt der Tap gar nicht zustande, läuft die Playlist
  trotzdem weiter. Die Meldung nennt den Fehler des Videos statt CORS zu vermuten. Nachgestellt mit 1,5 s
  Verzug (`e2e/playlist-lauf.mjs`, am alten Stand rot).
- **Dezember 2026:** Tastenkürzel-Übersicht und Anleitung zum Steuern aus eigenen Programmen (B20, F4, 30. Dezember).
  - **Tastenkürzel (B20):** eigener Bereich im Einstellungs-Dialog, bei 1024 × 600 ohne Scrollen. Alle Kürzel
    stehen in `lib/kuerzel.ts`; das ⓘ des Players, „Tastatur“ der ATEM-Steuerung und die Menüs lesen dort. Ein
    Test vergleicht mit dem, was Player und ATEM auswerten, und meldet ein Werkzeug, das auf Tasten hört und
    nicht darin steht. Nicht aufgenommen: F12 (Diagnose) und was jedes Programm so macht (Enter im Feld).
  - **Steuern aus eigenen Programmen (F4):** Abschnitt in [FERNSTEUERUNG.md](FERNSTEUERUNG.md) mit Adresse,
    allen Befehlen und Grenzen je Werkzeug. Ein Test schickt jedes Beispiel durch den Prüfer der App und
    vergleicht die Namen – ein neuer Befehl ohne Zeile dort ist rot. Mit einem echten Companion nicht probiert.
- **Dezember 2026:** Schneller zum nächsten Werkzeug (B18, B2, 30. Dezember; in der gebauten App geprüft).
  Am Gerät offen: ob die Reihe an der richtigen Stelle steht.
  - **„Zuletzt benutzt“ (B18):** die letzten sechs, das neueste links, unter „Alle“ direkt über den
    Kategorien und unter den Favoriten – so rückt, was man selbst angeordnet hat, nicht nach unten. Bei
    mittlerer Kachel eine Zeile im Fenster ab Werk (1240 px), bei großer zwei. Es zählt jeder Weg zu einem
    Werkzeug, auch Strg+K und das eigene Fenster, nur nicht die Kundenansicht: Sie öffnet sich selbst.
    Die Liste schreibt allein der main (`recentToolIds`), zwei Fenster überschrieben sich sonst.
  - **Strg+K (B2):** Suche über der Seite, auch am Startbildschirm. Ohne Text stehen alle Werkzeuge da, die
    Favoriten zuerst. Am Mac nur Cmd+K, weil Ctrl+K dort in Textfeldern bis zum Zeilenende löscht. Über
    einem offenen Dialog öffnet sie sich nicht. Sie fängt die Taste vor allen anderen ab: Im Jingle-Player
    startete Strg+K sonst das Pad auf „K“. Zu finden ist das Kürzel in der Info-Zeile von „Start“.
- **Dezember 2026:** Drei kleine Pakete zur Bedienung (B52, B53, B62, 30. Dezember; je ein Schritt im E2E, am
  alten Stand rot). Am Gerät offen: nur B53 am Touch-Monitor.
  - **Doppelklick auf ✕, während das Fenster hängt (B52):** Die Sperre rechnet mit der Zeit, zu der der Klick
    kam (`timeStamp`), nicht mit der, zu der das Fenster ihn verarbeitet. Gemessen mit echten Mausklicks:
    122 ms auseinander, nach einem Hänger 459 ms auseinander verarbeitet – vorher fehlten zwei Abschnitte,
    jetzt einer. Ebenso bei Start und Stopp in der Leiste und bei ✕ auf der Handy-Seite des Players.
  - **Mit dem Finger sichtbar (B53):** Die Leiste einer Favoriten-Kategorie, die Knöpfe an den Kacheln der
    Bibliothek und über der Vorschau sind nach einer Berührung halb zu sehen (`finger:opacity-50`). Halb auch
    an den kleinen Kacheln: Im Bild angesehen bleibt vom Vorschaubild genug frei.
  - **Leiste gleich hoch (B62):** Ein langer Name rechts in der Leiste schob die Arbeitsfläche 28 px nach
    unten, im Stage-Timer von selbst beim nächsten Abschnitt. Jetzt endet er mit „…“ (`statusKuerzt` an
    `ToolBar`): im Video-Player (seit B64), in Stage-Timer, LED-Wall, Packliste, Testbildgenerator und beim
    Import der Bedienungsanleitungen. Zeit, Zähler und Auflösung stehen immer ganz da. Nicht nötig, weil
    kein Name darin steht und der längste Text bei 960 px passt: Video-Konverter, YouTube-Downloader,
    Jingle-Player, ATEM (dort darf nur eine Fehlermeldung umbrechen, die soll man lesen). Im Video-Generator
    ist neben dem einen Knopf immer Platz. Nicht mit umgebaut: das Mini-Manual, dessen Knöpfe selbst unter
    1200 px zwei Zeilen brauchen.
- **Dezember 2026:** Playlists des Video-Players ansehen, umbauen und neu anlegen, während eine andere läuft
  (B64, 29. Dezember; gemeldet von Matthias, Entscheidung Nr. 24). Am Gerät offen: vier Punkte. Vorher gab es
  nur eine Liste, die auf der Wand: Ein Klick auf einen Reiter ersetzte sie und startete ihren ersten Titel.
  - **Ansehen ist kein Befehl.** Der main weiß, welche läuft (`playlistName`), welche offen ist, weiß nur
    das Fenster oder das Handy. Auf die Wand kommt sie mit „Starten“ oder einem Klick auf einen Titel.
  - **Gespeicherte ändert der main** (`player/playlists.ts`), nicht das Fenster: Es schriebe sonst die ganze
    Liste zurück und nähme mit, was ein anderes gerade gespeichert hat.
  - **Verworfen:** den Wechsel nur nicht mehr starten lassen (die Wand stünde, vorbereiten ginge weiter
    nicht); den laufenden Titel zu Ende spielen und dann wechseln – als „Nach diesem Titel“ neben „Starten“
    später denkbar.
- **Dezember 2026:** Die Vorschau des Video-Players bleibt bei der Wand (B63, 28. Dezember; gemeldet von
  Matthias). Am Gerät offen: zwei Punkte. Chromium hält stumme Videos in einem minimierten oder ganz
  verdeckten Fenster an. Gemessen ohne Playwright, das jede Seite sichtbar hält:
  - **Mit offener Ausgabe** blieb die Live-Vorschau stehen und lief danach um diese Zeit versetzt weiter, mit
    jedem Mal mehr (zweimal 5 s: 10 s). Jetzt vergleicht sie sich mit der Stelle, die der main meldet, und
    springt ab einer halben Sekunde nach (`video-player/gleichlauf.ts`); 0,15 s nach dem Zurückholen lag sie
    höchstens 0,15 s daneben. Unsichtbar ruht sie weiter, das spart in der Show Rechenzeit.
  - **Sendet nichts,** treibt die Vorschau die Playlist, und die stand mit ihr; Bilder zu 2 s wechselten nach
    8 s. Jetzt läuft das Fenster weiter, solange sie treibt oder zu hören ist (`vorschauGebraucht` in
    `shared/player.ts`, `haltWach` in `windows/appWindows.ts`): Bilder wechseln minimiert nach 2,0 bis 2,1 s.
- **Dezember 2026:** Die Vorschau des Video-Players lässt sich ausblenden (B25, 26. Dezember; in der
  gebauten App gemessen). Am Gerät offen: ob die Aufteilung passt.
  - **Aufteilung:** links die Playlist über die volle Höhe, rechts die Knöpfe über der Bibliothek, in `breit`
    und `mittel` gleich; `schmal` bleibt eine Spalte, nur ohne das Bild. Ganze Einträge der Playlist mit → ohne
    Vorschau: 1024 × 600 5 → 10, 1366 × 768 16 → 16, dort mit Schublade 9 → 16, 1920 × 1080 26 → 26. Auch
    die Bibliothek hat in allen vier Fällen mehr Fläche.
  - **Verworfen:** die Knöpfe als flacher Streifen über beiden Listen. Er nahm der Playlist in breiten Fenstern
    Einträge (1366 × 768: 13 statt 16).
  - **Die Fragen aus dem Plan:** Der Knopf geht immer. Ohne Ausgabe läuft die Wiedergabe ausgeblendet weiter,
    mit Ton; mit offener Ausgabe rechnet die Live-Vorschau ausgeblendet nicht mit.
  - **Dabei gefunden und behoben:** Der laufende Eintrag lag unter dem Rand, wenn seine Liste niedriger wurde –
    im Player beim Öffnen der Schublade, im Stage-Timer in einem niedrigeren Fenster. Und das Ruhebild war nach
    einer anderen Wand-Auflösung verzerrt, bis man die Größe des Fensters änderte.
- **Dezember 2026:** Die Playlist läuft weiter, gleich welches Fenster offen ist (B60, 26. Dezember; in der
  gebauten App gemessen, am alten Stand rot). Am Gerät offen: fünf Punkte.
  - **Es treibt immer genau einer:** das Ausgabefenster, sonst der Spiegel von NDI und Stream, sonst die
    Vorschau (`treiber` in `shared/player.ts`). Anders als im Plan treibt der Spiegel auch bei offenem
    Werkzeug: Chromium hält ein minimiertes Fenster an, und mit der Vorschau stand der Stream. Bilder
    wechselten nach 8,2 statt nach 2 Sekunden, Videos gar nicht.
  - **Wer übernimmt, macht dort weiter:** Geht das Ausgabefenster auf oder zu, läuft der Spiegel ohne
    Neuladen weiter, und ein Bild steht nur so lange, wie es soll. Vorher begann es von vorn.
  - **Nichts sendet, und man verlässt das Werkzeug:** Der Player hält an derselben Stelle an. Vorher stand er
    weiter auf „spielt“, der Rechner blieb wach, und beim nächsten Öffnen lief er von selbst los.
  - **Dabei gefunden und behoben:** War das Werkzeug in zwei Fenstern offen, fielen Titel aus, weil beide das
    Ende meldeten; jetzt nennt jede Meldung ihren Titel. Derselbe Titel zweimal hintereinander blieb beim
    zweiten Mal stehen, auch auf der Wand. Löschte man den laufenden Titel aus der Bibliothek, begann der
    nächste mittendrin. „Pause“ kurz vor dem Ende eines Titels ging verloren (nur im Unit-Test
    nachgestellt). Und auf einem Rechner ohne Tonausgabe zeigten NDI und Stream von jedem Video mit Ton nur
    das erste Bild.
  - **Am Mac liefen Videos mit Ton über NDI und Stream nach 30 Sekunden zu langsam**, auch mit Lautsprechern
    (auf zwei Macs der CI: 0,44- und 0,63-faches Tempo). Aufgefallen, weil der neue Test nur dort rot war.
    Der Spiegel ist immer still, und nach 30 Sekunden Stille nimmt Chromium statt der Tonausgabe einen
    Zeitgeber, der am Mac nachgeht; unter Windows und Linux stimmt er. Der Spiegel bleibt am Mac jetzt bei
    der Tonausgabe. Hat ein Mac keine, sendet er ohne Ton und sagt es. Gemessen nur auf den Macs der CI –
    ob ein echter genauso nachging, ist offen.
- **Dezember 2026:** Leiste „Jetzt live“ am Startbildschirm (F25, 26. Dezember, nach der Skizze). Am Gerät
  offen: fünf Punkte. Dabei gefunden: B60.
  - **Eine Tabelle für alle Wege nach draußen:** `services/live/jetztLive.ts` nennt je Weg (Monitor oder
    Fenster, NDI, Stream von Player und Timer, Testbild, Testton, Jingle) Name, Ziel und wie man ihn
    beendet. Ob er läuft, sagt weiter `LaufendStand` – dieselbe Antwort wie in „Wirklich beenden?“.
    Gemeldet wird jeder Wechsel sofort; nur Zuschauerzahl und abgesteckte Monitore findet der Takt des
    Wachhaltens (3 s).
  - **„Beenden“ gilt der Ausgabe, nach der gefragt wurde:** Liegt sie nach der Antwort auf einem anderen
    Monitor, bleibt sie offen, und die Frage kommt neu mit dem neuen Ziel. Das prüft der main, nicht das
    Fenster – zwischen Frage und Antwort können Sekunden liegen.
  - **Ton endet dort, wo er läuft:** Der main bittet genau die Fenster, die ihn melden, um ihr eigenes
    „Stopp“ (`useAktivMelden` kennt es jetzt). Jingles blenden aus wie im Werkzeug.
  - **Ist der Player nirgends mehr zu sehen, hält er an:** Vom Startbildschirm aus ist sein Werkzeug meist
    zu, und niemand treibt die Wiedergabe weiter. Gemessen vor der Korrektur: nach „Beenden“ weiter
    „spielt“, eingefroren bei 1,7 s, der Rechner blieb wach, und beim Öffnen des Werkzeugs lief der Clip
    von selbst los. Jetzt hält er an derselben Stelle an, sobald seine letzte Ausgabe endet (auch nach
    zweimal Esc, bei NDI und Stream) und das Werkzeug in keinem Fenster offen ist (`ausgabeZuEnde()` in
    `player/playerState.ts`). Die Rückfrage sagt es dazu, wie beim Timer („Der Timer läuft weiter.“).
  - **Anders als im Plan:** keine Aufträge und keine Fernsteuerungen (graue Zeile, siehe Entscheidungen),
    „Beenden“ statt „Stopp“.
- **Dezember 2026:** Am Mac bleibt das Umrechnen nicht mehr stehen (B59, 25. Dezember; gemessen auf
  einem Apple- und einem Intel-Mac der CI). War der Ton mono und lag ein reiner Ton neben völliger Stille,
  rechnete ffmpeg 9.1 endlos: Sein neuer AAC-Encoder (Vorgabe „NMR“) fand bei 192 kbit/s – der Rate
  von Import und Konverter – nie ein Ende. Stereo, Rauschen, Akkorde und andere Raten liefen. Gefunden
  hat es der Labortest zu B57, der in der Mac-CI 44 Minuten hing. Der Mac lud bis dahin immer das
  Neueste von evermeet; so kam 9.1 ungeprüft in die Mac-Installer (in 0.2.2 nachgewiesen, nach dem
  Ladedatum in allen von 0.1.0 bis 0.2.4). Windows und Linux haben 8.1 und waren nie betroffen. Jetzt
  steht im Skript eine feste Fassung, 9.0.2, und Installer und CI brechen ab, wenn noch der falsche
  Build im Cache liegt. Labortests beenden ein hängendes ffmpeg nach einer Minute und nennen den
  Befehl.
- **Dezember 2026:** Drei Punkte aus E6 (25. Dezember, am alten Stand im Test rot). Am Gerät ist nichts
  offen.
  - **Das Protokoll füllt sich nicht mehr mit „[atem] reconnect“:** Mit „Beim Start verbinden“ und ohne
    Mischer schrieb die App alle 30 Sekunden eine Zeile, das waren 90.000 von 95.000; im Diagnosepaket
    (die letzten 2 MB) stand dann fast nur das. Jetzt steht eine Zeile je Abriss da.
  - **Ein Reiter der Playlist sagt, dass er startet:** „laden und mit dem ersten Titel starten“ in
    Info-Zeile und Tooltip; ein leer gespeicherter sagt, dass er die Playlist leert.
  - **Storyboard des Video-Generators:** Der Balken, der zeigt, wo eingefügt wird, geht weg, sobald man
    das Ziehen mit Esc abbricht oder das Storyboard verlässt – vorher blieb er bis zum nächsten Ziehen.
- **Dezember 2026:** Vier Pakete aus der Abnahme am 25. Dezember (B55 bis B58, noch vor 0.3.0). Am Gerät
  passt die Leiste beim Hochladen (B56, 30. Dezember); offen sind die übrigen drei.
  - **Der Import sagt, was gerade passiert (B55):** „Analyse“ stand minutenlang neben einem Balken, der
    fest auf einem Drittel stand – fast immer maß die App dabei die Lautheit und las dafür die ganze Datei.
    Jetzt nennt jeder Auftrag seinen Schritt mit Fortschritt („Misst die Lautheit · 45 %“), im Import, im
    Video-Konverter und am Handy mit denselben Wörtern (`shared/auftragsSchritt.ts`). Ein Balken ohne Zahl
    läuft durch, in der ganzen App. Anders als geplant heißt es „Rechnet den Ton um“ statt „Kopiert“, wenn
    nur das Bild übernommen wird: Bei einem Video mit 2 GB waren das 56 s, in denen ffmpeg am Ton rechnet.
  - **Fortschritt beim Hochladen vom Handy (B56):** Eine Leiste klebt unten am Rand der Steuerseite, damit
    sie auch da ist, während man etwas anderes bedient: Prozent, Restzeit, „stockt seit …“, danach der
    Stand des Imports und bei einem Fehler der Grund, ohne Ordnernamen des Rechners. Der Server merkt sich
    dafür, welche Importe vom Handy kamen und wie sie ausgingen (`player/handyImporte.ts`); jedes Handy
    zeigt nur seine eigenen.
  - **„Unverändert“ nimmt Kamera-Videos (B57):** Geplant war, ihren PCM-Ton umzurechnen. Nachgemessen
    spielt der Player ihn aber, in MOV wie in MP4 – die Absage beim Import war falsch, solche Dateien gehen
    jetzt 1:1 durch. Umgerechnet wird nur, was er wirklich nicht kann: Bei Dolby, DTS, Apple Lossless, MP2
    und WMA läuft das Bild, aber stumm und ohne Fehler. Das Bild bleibt dabei Bit für Bit (`keepVideo` im
    Kern, Labortest mit H.264, H.265, VP9 und AV1).
  - **ATEM verbunden: auch der Bildschirm bleibt an (B58):** Am Laptop neben dem Mischer sieht man dort, was
    auf Sendung ist; ging er aus und jemand weckte ihn mit der Leertaste, schnitt das womöglich. Nach einem
    Abriss gilt es noch zehn Minuten.
- **Dezember 2026:** Noch vier kleine Pakete vor 0.3.0 (24. Dezember, je ein Test oder ein Schritt im
  E2E, am alten Stand rot). Am Gerät bestätigt (25. Dezember): der Schnellstart im Stage-Timer, die Kachel
  bei laufender NDI-Ausgabe, wach im Probebetrieb des ATEM. Offen: der Touch-Monitor und der echte Mischer.
  - **Verbundene Geräte halten den Rechner wach (F26):** `LaufendStand` trägt `verbindungen` für ATEM,
    NovaStar und OSC. Daraus folgen die Zeilen in „Wirklich beenden?“, das Wachhalten (der Bildschirm
    darf ausgehen) und die Akku-Warnung; Aufträge stehen deswegen nicht zurück. Was kein Ende meldet,
    zählt befristet: OSC kennt keine Verbindung und zählt bis zehn Minuten nach der letzten Nachricht,
    bloßes Zuhören nicht. Reißt der ATEM ab, zählt er noch zehn Minuten – so lange kann die App ihn
    wieder verbinden, und nach der Show schläft der Rechner trotzdem. Test mit den echten Diensten:
    `beenden/laufend.test.ts`. Dabei gefunden: B54.
  - **Schnellstart im leeren Stage-Timer (F3, erster Teil):** Knöpfe für 5, 10, 15, 20 und 30 Minuten
    legen den ersten Abschnitt startbereit an. Sie stehen unter dem Hinweis, nicht darüber: Dort läge
    nach dem ersten Klick die neue Zeile mit ihrem ✕ unter dem Zeiger.
  - **Knöpfe der Kacheln mit dem Finger (B19):** Nach einer Berührung sind Stern, „In neuem Fenster
    öffnen“ und die Pfeile halb sichtbar, „Duplizieren“ und „Entfernen“ an den OSC-Kacheln ganz, bis sich
    die Maus wieder bewegt. Anders als geplant nicht per `pointer: coarse`: Das trifft keinen Rechner, an
    dem auch eine Maus hängt, also gerade nicht den mit Touch-Monitor. `any-pointer: coarse` träfe jedes
    Notebook mit Touchscreen und nähme dort die Entscheidung aus B26 zurück (Stern der Favoriten nur beim
    Darüberfahren). Jetzt zählt, womit zuletzt bedient wurde (`lib/finger.ts`, Variante `finger:`). An
    den OSC-Kacheln zeigt sie auch der Tastaturfokus, am Startbildschirm war das schon so. Die andere
    Hälfte des Pakets, der Dialog des App-Menüs, war mit dem Einstellungs-Dialog erledigt. Dabei
    gefunden: B53 (erledigt am 30. Dezember).
  - **Zwei Punkte aus E6:** Die Kachel des Video-Players zeigt auch eine laufende NDI-Ausgabe
    (`ndiActive` im Zustand, wie beim Stage-Timer). Im Storyboard des Video-Generators steht die
    Einfüge-Markierung beim Ziehen still; sie sprang bei jeder Bewegung zwischen der Kachel und dem Ende
    hin und her.
- **Dezember 2026:** Zwei Funde aus B34 behoben (B50, B51, 24. Dezember, je ein Schritt im E2E, am
  alten Stand rot). Am Gerät ist nichts offen.
  - **Geänderte Dauer gilt sofort (B50):** Steht ein Abschnitt des Stage-Timers noch mit voller Zeit
    bereit, übernimmt er eine neue Dauer gleich, auch auf der Bühne; vorher zählte „Start“ ab der
    alten. Läuft oder pausiert er, oder ist die Zeit mit −1/+1 min verstellt, bleibt sie.
    `setSegments` in `timer/stageTimer.ts`, je Lage ein Test.
  - **ⓘ auf Höhe der Beschriftung (B51):** Es saß in jedem `Field` 6 px zu tief, weil der Knopf in
    seiner Hülle auf der Grundlinie der Textzeile stand. Nachgemessen in allen großen Werkzeugen mit
    ganz aufgeklappter Schublade: 0 px, auch neben einer zweizeiligen Beschriftung.
  - **Die E2E-Klicks messen die App, nicht den Rechner:** Ein macOS-Rechner der CI stockte zwischen
    den zwei Klicks eines Doppelklicks 344 ms. Die Sperre von 0,3 s war zu Recht vorbei, der Schritt
    rot. Jetzt steht die Uhr der Seite dabei still (`mitStehenderUhr` in `e2e/harness.mjs`).
    Gegenprobe mit 400 ms Hänger: vorher 28 Schritte rot, jetzt keiner; ohne Sperre in der App
    weiter 29 rot. Dabei gefunden: B52 (erledigt am 30. Dezember).
- **Dezember 2026:** Info-Zeile mit einem Satz für alles in Video-Player und Stage-Timer (B34, 24.
  Dezember, die übrigen Werkzeuge bleiben in B34). Der Schritt im E2E klappt alles auf, fährt jedes
  Bedienelement an und nennt, was keinen Satz hat; am alten Stand rot. Am Gerät offen, samt der Frage
  nach den Tooltips.
  - **Bausteine:** `PanelSection`, `Menu`, `MenuItem`, `InfoTip` und die Möglichkeiten von `Segmented`
    nehmen `info`, die `ToolBar` `statusName` und `statusInfo` für das, was rechts gerade läuft. NDI,
    Stream, Handy und die Ausgabe-Leiste haben ihre Sätze damit in jedem Werkzeug.
  - **Gesperrte Knöpfe** nehmen keine Maus an (`disabled:pointer-events-none`), die Zeile blieb dort leer.
    Jetzt sucht `InfoZeile.tsx` den gesperrten Knopf unter dem Zeiger. Gerade dort will man wissen, was fehlt.
  - **Die Sätze am Code nachgeprüft:** Zwei klangen richtig und waren falsch. Das Ruhebild kommt nicht,
    wenn die Playlist zu Ende ist (das letzte Bild bleibt stehen), und mit Zufall hat sie auch ohne Loop
    kein Ende. Beim Nachsehen gefunden und am selben Tag behoben: B50.
- **Dezember 2026:** Drei kleine Pakete vor 0.3.0 (24. Dezember, je ein Schritt im E2E, am alten Stand
  rot). Am Gerät ist nur das helle Design noch einmal anzusehen.
  - **Kundenansicht ohne Aufblitzen (B11):** Das Hauptfenster lädt gleich das gesperrte Werkzeug
    (`kioskRoute()` in `toolWindows.ts`). Der Effekt im Startbildschirm bleibt als Netz. Ein Werkzeug,
    das es nicht gibt, führt wie bisher zum Startbildschirm; den Umweg macht jetzt `ToolHost.tsx`, sonst
    stünde dort eine Fehlerseite. `e2e/startMitschrift.cjs` schreibt ab dem ersten Moment mit, was das
    Fenster lädt.
  - **Schritt-Texte ganz sichtbar (B10):** Schritte und Fragen im Mini-Manual wachsen mit dem Text.
    Statt zweier Schalter an `TextArea` ein eigener Baustein, `LiveSatz` in `textarea.tsx`: „wächst mit“
    und „einzeilig“ braucht nur er. Erst im Bild gesehen: Neben der offenen Schublade blieben der Frage
    im Fehlerfall 120 px, der Satz war zehn Zeilen hoch. Seitdem rücken die Knöpfe bei wenig Platz unter
    das Feld (`SATZ_ZEILE` in `mini-manual/ui/teile.tsx`).
  - **Akzent als Schrift lesbar (B13):** `--primary-text`, im hellen Design abgedunkelt, für alle Akzente
    mindestens 4,5 : 1. Strenger als geplant: gerechnet nicht auf Weiß, sondern auf der eigenen Tönung mit
    20 %, denn dort steht Akzentschrift oft. Statt einer CSS-Regel für `.text-primary` nimmt Tailwind die
    Variable (`textColor.primary`), so gelten auch `hover:` und `marker:`, und die Handy-App bekommt es mit.
- **Dezember 2026:** Vom Handy hochgeladene Originale gehen mit dem letzten Medium, das daraus
  entstand (B49, 24. Dezember), beim Löschen wie bei „Bibliothek leeren …“; beide Rückfragen sagen es
  dazu. Originale am Rechner fasst die App weiter nie an. Anders als geplant räumt der Start nicht
  alles weg, was kein Medium nennt, sondern nur, was älter als 30 Tage ist: Wird die App mitten im
  Import beendet, liegt eine Aufnahme aus der Handy-Seite vielleicht nur noch hier. Und gar nichts, wenn
  die Datenbank hier einmal defekt war – die neue kennt die alten Medien nicht, jedes Original sähe
  verwaist aus. Dabei gefunden: Unter Windows ließ sich eine defekte `library.db` nie wegsichern, weil
  der gescheiterte Zugriff sie offen hielt; Bibliothek und Anleitungen blieben gesperrt, bei jedem
  Start. Jetzt schließt er sie vorher. Und weggesichert wird nur noch, was SQLite als defekt meldet:
  Vorher galt jeder Fehler beim Öffnen als Defekt, auch „gesperrt“ oder „Platte voll“ (am Code gesehen).
  Abnahme: `mediaLibrary.test.ts` und `db.test.ts` mit echter Datenbank in einem temporären
  Benutzerordner, zwei Schritte in `e2e/steuerseiten.mjs`, am alten Stand rot. Am Gerät ist nichts offen.
- **Dezember 2026:** Gespeicherte Playlists zählen Gelöschtes nicht mehr mit, und eine ohne ein
  einziges Medium leert nicht mehr, was gerade läuft (B48, 24. Dezember). Ihr Reiter zeigt „2 von 3“;
  ist nichts mehr da, ist er gesperrt und sagt, warum – in der App (`playlistReiter()` in
  `video-player/layout.ts`) wie am Handy. Der main weist ein solches `replace` ab, von wo es auch kommt;
  eine leer gespeicherte Playlist leert die Liste wie bisher. Dabei gefunden: Löschte man am Rechner ein
  Medium, erfuhr das Handy nichts davon und zeigte es bis zur nächsten Verbindung weiter an. Abnahme:
  `playerState.test.ts`, `layout.test.ts`, `steuerBefehle.test.ts` und je ein Schritt in
  `e2e/player-layout.mjs` und `e2e/steuerseiten.mjs`, am alten Stand alle rot. Am Gerät ist nichts offen.
- **Dezember 2026:** Am Handy bleibt die Blase eines ⓘ beim Wischen offen und läuft mit (B22,
  23. Dezember). Nachgestellt mit rohen Berührungen: Jedes Wischen beginnt mit `pointerdown`, und das
  nahm die Blase als Tipp daneben. Mit Finger und Stift schließt jetzt erst das Loslassen, und nur
  weniger als 10 px neben dem Aufsetzen; nimmt der Browser den Finger zum Scrollen, kommt
  `pointercancel`, und sie bleibt (`info-tip.tsx`). Mit der Maus schließt wie bisher das Drücken.
  Abnahme: ein Schritt in `e2e/layout.mjs`, am alten Stand rot. Die im Plan genannten fertigen Gesten
  (`Input.synthesizeScrollGesture`) lösten in Electron kein Scrollen aus, der Schritt schickt deshalb
  einzelne Berührungen (`mitFinger()`). Am Handy offen, iPhone und Android.
- **Dezember 2026:** Die Bibliothek des Players spricht Deutsch, ihre Knöpfe gehen mit der Tastatur,
  und „Bibliothek leeren …“ sagt, was mitgeht (B14, 23. Dezember). In der Import-Liste standen
  „queued“, „probing“, „thumbnail“ und „45%“, jetzt „Warteschlange“, „Analyse“, „Vorschaubild“ und
  „45 %“ (`importZustand()` in `video-player/format.ts`, dieselben Wörter wie im Video-Konverter).
  Steht man mit Tab auf einem Knopf einer Kachel, ist er zu sehen – anders als geplant per
  `has-[:focus-visible]` statt `focus-within`: Nach einem Mausklick behält der Knopf den Fokus, die
  Leiste bliebe über dem Bild stehen. Sichtbar allein genügte nicht: Neben der Import-Liste rollte
  der Browser alle Knöpfe unter das Suchfeld, das oben klebt (17 von 17, in der Listenansicht 9);
  `scroll-margin-top` hält den Streifen frei. Die Rückfrage nennt die Zahl der Medien, dass die Playlist
  mitgeht und stoppt, was läuft, und dass gespeicherte Playlists danach nichts mehr laden (dazu B48).
  Ändert sich die Bibliothek, während die Frage offen ist, kommt sie mit der neuen Zahl noch einmal,
  wie bei „Playlist leeren …“. Abnahme: `format.test.ts` und vier Schritte in
  `e2e/player-layout.mjs`, ohne die Änderungen alle rot. Am Gerät ist nichts offen.
- **Dezember 2026:** Jedes Stopp-Symbol ist ein gefülltes Quadrat (B4, 23. Dezember): im Stage-Timer,
  in der Leiste des Jingle-Players und klein am laufenden Pad. Leer sah es aus wie eine Checkbox.
  Abnahme: je eine Prüfung in `e2e/timer-layout.mjs`, `e2e/layout.mjs` und `e2e/doppelklick.mjs`.
- **Dezember 2026:** Der Netzwerk-Scanner wählt einen brauchbaren Adapter vor (B3, 23. Dezember): den
  zuletzt gewählten, sonst den ersten mit einem Netz. Vorher war es der erste der Liste, auf dem
  Entwicklungsrechner ein Anschluss ohne DHCP (169.254.…) statt des WLANs. Gemerkt sind Name und
  Adresse (`netscan/adapter.ts`), denn in jedem Netz hat derselbe Adapter eine andere Adresse. Wer
  einen Anschluss ohne DHCP selbst wählt – das Kabel direkt zum Mischpult –, behält ihn. Abnahme:
  `adapter.test.ts` und ein Schritt in `e2e/layout.mjs`, am alten Stand rot.
- **Dezember 2026:** Solange eine Datei vom Handy hochlädt, bleibt der Rechner wach, und „Wirklich
  beenden?“ nennt sie (B47, 23. Dezember; Nebenbefund aus B44). Schaltet man die Fernsteuerung aus,
  lädt eine angefangene Datei zu Ende (B42), nur wusste die App nichts davon: Der Rechner durfte
  einschlafen, und beim Beenden war die Datei ohne Rückfrage verloren. Jetzt zählt `receiveUpload`
  (`player/remoteServer.ts`) jede Datei von der Annahme, bis der Import sie hat oder der Upload
  scheitert, und `LaufendStand` trägt die Zahl (`uploads`). Daraus folgen die Zeile „Video-Player:
  1 Datei vom Handy lädt noch“, das Wachhalten (der Bildschirm darf ausgehen) und die Akku-Warnung;
  Aufträge stehen deswegen nicht zurück. Abnahme: `laufendText.test.ts`, `wachBedarf.test.ts`,
  `remoteUpload.test.ts` (acht Ausgänge, danach zählt keiner mehr) und zwei Schritte in
  `e2e/steuerseiten.mjs`, am alten Stand beide rot: Nichts hielt den Rechner wach, und die App ging
  ohne Rückfrage zu. Am Gerät ist nichts offen.
- **Dezember 2026:** Ein Doppelklick auf einen Start-Knopf der Leiste startet nur noch (B46,
  23. Dezember; Nebenbefund aus B45). Das hatte zwei Ursachen. Erstens erschien das Schild „Live“
  oder „Läuft“ erst beim Start und schob alles dahinter um 42 bis 53 px weiter: Am linken Rand von
  „Konvertieren“ lag dann „Ausgabeordner zurücksetzen“, am linken Drittel von „Stopp“ im
  Jingle-Player der Schalter „Handy“ – wer die Maus dort schon liegen hatte, stoppte den Jingle
  nicht, sondern schaltete die Fernsteuerung ein. Zweitens wird „Vollbild starten“ an derselben
  Stelle zu „Vollbild beenden“: Ein Doppelklick schloss die Ausgabe gleich wieder (an der echten
  Ausgabe als Fenster fünf von fünf Mal), und „Laden“ im YouTube-Downloader lud dann nie. Jetzt
  steht das Schild anstelle der Beschriftung, und nach dem Start nimmt der Knopf an dieser Stelle
  0,3 s nichts an (`useWechselSperre()` in `lib/doppelklick.ts`), ebenso nach einem Ende ohne Klick
  (zweimal Esc). An der echten Ausgabe bleibt sie nun offen, wenn der zweite Klick bis 0,38 s nach
  dem ersten kommt; ab 0,43 s zählt er wieder. Verworfen: das Schild ganz rechts, wie es hier
  vorgeschlagen war – bei 1024 px wuchs die Leiste des Video-Konverters damit beim Start auf 81 px
  (vorher 77), jetzt bleibt sie bei 49. Weiter rückt, was hinter „Monitor wechseln“ liegt (NDI,
  Stream, Handy), und in den Handbüchern „Debug-Log“ hinter dem Fortschritt. Keine Sperre brauchen
  Video-Generator und Handbücher, dort öffnet der Start erst einen Dialog. Abnahme: fünf Schritte
  „Leiste, …“ in `e2e/doppelklick.mjs`, am alten Stand alle rot. Am Gerät offen.
- **Dezember 2026:** Hochladen vom Handy darf länger als fünf Minuten dauern (B44, 23. Dezember;
  Nebenbefund aus B42). Node bricht jede Anfrage ab, die nach 300 s nicht ganz da ist; bei 40 MBit/s
  war nach etwa 1,5 GB Schluss. Beim Upload zählt jetzt die Stille: Er darf dauern, solange etwas
  ankommt, und endet, wenn eine Minute lang nichts kommt (`zuEndeLassen()` in `remote/remoteHttp.ts`).
  Das gilt auch bei ausgeschalteter Fernsteuerung, dort wartete der Rechner bis zum Beenden der App auf
  ein Handy, das weg ist. Für alles andere bleiben die fünf Minuten; Node kennt keine Ausnahme,
  deshalb zählt sie der Server selbst. Bis eine Datei ganz da ist, heißt sie `….unfertig`: Beendet man
  die App mitten im Hochladen, blieb die halbe Datei vorher unter ihrem richtigen Namen liegen
  (nachgestellt), jetzt räumt der nächste Start sie weg. Halbe Dateien aus früheren Versionen bleiben,
  sie sind von ganzen nicht zu unterscheiden. Gemessen in der gebauten App: Uploads über 350 und 360 s
  kommen ganz an, auch mit nur alle 40 s einem Stück; ein stiller endet nach 60 s und hinterlässt
  nichts, ein halber Befehl nach 300 s, halbe Kopfzeilen nach 90 s. Am alten Stand (im Zeitraffer) war
  jeder Upload nach 327 s zu Ende, ein stiller bei ausgeschalteter Fernsteuerung nie. Verworfen: Nodes
  Grenze nur höher setzen (jede feste Dauer ist für 8 GB im langsamen WLAN zu kurz oder für einen
  halben Befehl zu lang). Abnahme: `remoteUpload.test.ts` und `remoteHttp.test.ts` (am alten Stand 9
  von 40 rot) und der letzte Schritt in `e2e/steuerseiten.mjs` (App beim Hochladen beenden, am alten
  Stand rot). Dabei gefunden: B47. Am Gerät offen.
- **Dezember 2026:** Ein Doppelklick auf „Abbrechen“ im Video-Konverter öffnet nicht mehr die
  Medien-Info (B45, 23. Dezember; Nebenbefund aus B43). Der Knopf verschwand nach dem Abbruch, und
  die Lupe daneben rückte 48 px weiter, genau unter den Zeiger. Jetzt wird er unsichtbar, und sein
  Platz bleibt frei – auch bei „Fehler“; bei „Fertig“ stehen dort die Knöpfe fürs Ergebnis. Nicht
  betroffen, weil dort kein Knopf nachrückt: „Alle abbrechen“ (gemessen) und die Aufträge von
  Video-Generator und YouTube-Downloader (am Code gesehen). Abnahme: ein Schritt in
  `e2e/doppelklick.mjs` mit echten Mausklicks, am alten Stand rot; am Gerät ist nichts offen. Dabei
  gefunden: B46.
- **Dezember 2026:** Ein Doppelklick auf ✕ oder Papierkorb entfernt in allen Listen nur einen
  Eintrag (B43, 22. Dezember; Nebenbefund aus B41). Die Sperre der Playlist ist jetzt ein Baustein,
  `lib/doppelklick.ts`: `ohneDoppelklick()` überall, wo ein Klick ohne Rückfrage löscht und der
  nächste Eintrag nachrückt; `useLoeschSperre()` sperrt zusätzlich nach jeder neuen Reihenfolge, wo
  sich die Liste auch ohne diesen Klick ändert (Playlist, Import-Liste des Players, Stage-Timer).
  Nachgestellt an 24 Stellen, mehr als das Paket nannte. Dazu kamen: im Mini-Manual Ausgänge,
  Zugänge, Blöcke, leere Seiten der Bedienfelder und Schritte eines Fehlerfalls, die Kategorien der
  Packliste, „Entfernen“ in der Medien-Info, die Import-Liste des Players (der Doppelklick brach zwei
  Importe ab), die Kontakte im Firmenprofil, die Referenzen im RTA, auch in der Handy-App, und auf
  dem Startbildschirm die Kategorien der Favoriten und der Stern – auch unter „Alle“, wenn darüber
  eine Reihe Favoriten wegfällt. Im YouTube-Downloader drehte sich die Liste mit der ersten Meldung
  um, und der Doppelklick brach zwei Downloads ab; jetzt stehen die neuesten gleich oben. Nicht
  betroffen ist, was nachfragt (Vorlagen, Sets, Projekte, Bibliothek, gespeicherte Playlists,
  Handbücher, Fehlerfälle) oder nichts nachrücken lässt (Aufträge von Konverter und Generator,
  Jingle-Pads, OSC-Kacheln). Verworfen: eine Sperre je Zeile – der zweite Klick trifft eine andere.
  Abnahme: `e2e/doppelklick.mjs` (23 Stellen, am alten Stand alle rot; mit einer Sperre von 0 ms die
  22, die sie brauchen) und zwei Schritte in `e2e/timer-layout.mjs`; der zweite – ✕ gleich nach dem
  Eintippen einer Dauer – wird rot, sobald auch Werte zur Reihenfolge zählen. Dabei gefunden: B45.
  Am Gerät offen.
- **Dezember 2026:** Fernsteuerung aus heißt aus (B42, 22. Dezember; Nebenbefund aus B40).
  `server.close()` schließt nur Verbindungen, die gerade ruhen. Lief beim Ausschalten noch etwas
  (Vorschaubild, halb geschickter Befehl, Upload) oder hielt der Browser eine Verbindung in Reserve,
  ließ sich darüber weiter steuern und ein neuer Strom öffnen. Jetzt beendet `stop()` in
  `remote/remoteHttp.ts` jede laufende Anfrage, und eine neue auf einer alten Verbindung wird
  getrennt, solange die Fernsteuerung aus ist. Ausgenommen ist, was sich mit `zuEndeLassen()`
  anmeldet: der Upload. Die Fernsteuer-App (Port 8090) wies Neues schon ab, ein halb geschickter
  Befehl kam aber noch durch; sie trennt jetzt genauso, nur für die ausgeschaltete Fernsteuerung.
  Gemessen im echten Browser, ausgeschaltet, während die Seite 24 Vorschaubilder lädt: Vorher
  überlebte in 24 von 56 Versuchen eine Verbindung, die Seite blieb bedienbar und das Banner aus;
  jetzt in keinem von 28. Auf ruhigen Seiten kam es in der Messung unter Windows auch vorher nicht
  vor (72 Versuche mit dem Player, 80 mit der Bühnen-Anzeige). Ausschließen lässt es sich nicht: Auf
  dem Mac blieb am 22. Dezember in `e2e/timer.mjs` einmal „Keine Verbindung“ auf der Anzeige aus (CI
  zu PR 339), vermutlich wegen einer Verbindung in Reserve. Verworfen: `closeAllConnections()`
  (bricht den Upload ab) und eine Absage statt der Trennung (ein halb geschickter Befehl käme noch
  durch). Abnahme: `remoteHttp.test.ts`, `remoteApp.test.ts` und `remoteUpload.test.ts` (am alten
  Stand 6 Tests rot), dazu ein Schritt in `e2e/steuerseiten.mjs` (ohne die neuen Zeilen rot). Dabei
  gefunden: B44. Am Gerät offen.
- **Dezember 2026:** Video-Player am Rechner: Ein Doppelklick auf ✕ in der Playlist entfernt nur
  einen Titel (B41, 22. Dezember; Nebenbefund aus B40). Dasselbe wie am Handy: ✕ nennt zusätzlich
  das Medium und nimmt nach einem Klick und nach jeder neuen Reihenfolge 0,3 s nichts an
  (seit B43 in `lib/doppelklick.ts`); ein neuer Stand mit derselben Liste sperrt nicht.
  Gemessen mit echten Mausklicks: Die neue Liste steht 6 bis 30 ms nach dem Klick da. Bei 80, 150
  und 250 ms Abstand waren am alten Stand jedes Mal zwei Titel weg, und die Wiedergabe sprang
  zweimal weiter; jetzt ist es einer, bei 400 ms sind es weiterhin zwei. Abnahme: zwei Schritte in
  `e2e/player-layout.mjs`, am alten Stand beide rot, ebenso mit dem Medium allein. Der zweite wird
  auch rot, wenn die Sperre nur nach dem Klick greift, bei jedem neuen Stand oder nur die erste
  Zeile vergleicht. Dabei gefunden: B43. Am Gerät offen.
- **Dezember 2026:** Player am Handy: Ein doppelter Tipp auf ✕ entfernt nur einen Titel (B40,
  22. Dezember; Nebenbefund aus B17). `remove` nennt zusätzlich das Medium (`mediaId`, geprüft in
  `player/remoteCommand.ts`), und der Player entfernt nur, wenn es an dem Platz noch steht; ohne die
  Angabe zählt wie bisher der Platz (eigene Programme, bis B41 die Playlist am Rechner). Das genügt
  nicht: In der echten App stand die neue Liste 5 bis 9 ms nach dem Tipp da, mit 20 ms Hin- und
  Rückweg im Netz nach 23 bis 26, mit 50 ms nach 53 bis 55 – beim zweiten Tipp, 60 bis 300 ms
  später, lag schon der nächste Titel unter dem Finger. Am alten Stand war er in allen 20 Versuchen
  mit weg. Deshalb nimmt ✕ nach einem Tipp und nach jeder neuen Reihenfolge 0,3 s nichts an
  (seit B68 über `mbTipp` in `remote/remotePwa.ts`); ein neuer Stand mit derselben Liste sperrt nicht.
  Abnahme: `remote/steuerBefehle.test.ts` (die Nachbildung des Browsers baut jetzt auch die Zeilen
  der Playlist und hat eine Uhr), `remoteCommand.test.ts` und `playerState.test.ts` (am alten Stand
  10 Tests rot), dazu zwei Schritte in `e2e/steuerseiten.mjs` (am alten Stand beide rot, nur mit
  dem Medium und ohne Sperre der zweite). Dabei gefunden: B41 und B42. Am Gerät offen.
- **Dezember 2026:** Video-Player: Der Ton überdeckt in der Bühne nicht mehr den Knopf „Zurück“
  (B39, 22. Dezember; Nebenbefund aus B24). Ton, Transport und Modi stehen erst ab 528 px
  Innenbreite in einer Zeile, nicht schon ab 460: `EINZEILIG_AB` in `video-player/Stage.tsx` ergibt
  sich jetzt aus den gemessenen Breiten (zweimal Ton 184, Transport 136, zwei Abstände zu 12).
  Darunter stehen sie in zwei Zeilen wie in der 450-px-Bühne. Verworfen: ein Regler, der schmaler
  wird – er stellte den Ton gröber. Abnahme: `e2e/player-layout.mjs` prüft die Bedienzeile
  zusätzlich bei 588 px (schmalstes Fenster mit einer Zeile) und 540 px; am alten Stand rot bei
  540 px, gemessen lag der Ton von 520 bis 563 px über „Zurück“. Am Gerät ist nichts offen: In der
  App war das seit B24 nicht mehr zu sehen. Ihr Fenster wird nicht kleiner als 960 × 620 px
  (540 × 600 bestellt, 960 × 620 bekommen), und dort bleibt die Bühne 450 px breit; schmaler wurde
  sie nur im Test. Nicht geprüft: ein Bildschirm, der selbst schmaler ist als 960 px.
- **Dezember 2026:** Handy-Steuerseiten: doppelter Tipp und tote Verbindung (B17 und B21,
  22. Dezember). **B17:** Play/Pause und Start/Pause schicken `play`/`pause` bzw. `start`/`pause`
  statt `toggle`; der Befehl wird mit dem Symbol des Knopfs gesetzt und kann ihm nicht
  widersprechen. Schleife, Zufall und Stumm schickten schon den Zielzustand, vor dem ersten Stand
  aber einen geratenen – jetzt nichts. Dazu gefunden: Ein Jingle-Pad im Modus „Toggle“ kehrte sich
  genauso um; sein Befehl heißt jetzt `setPlaying` (Schnappschuss der Pads mit `toggle`), One-Shot
  bleibt `trigger`. `toggle` und `trigger` gelten für Companion, Stream Deck und Tastatur
  unverändert. **B21:** `createRemoteHost` schickt jedem Strom, der eine Sekunde nichts bekam,
  `{"type":"ping"}`; der Baustein `mbVerbindung` behält es für sich, alle Seiten geben
  `staleMs: 3000` mit. `startHeartbeat()` des Timers ist entfallen, ebenso das TCP-Keepalive (greift
  nur auf ruhigen Verbindungen). Abnahme: `remote/steuerBefehle.test.ts` (die Skripte der Seiten in
  einer Nachbildung des Browsers, bis in den echten Zustand von Player und Timer),
  `remoteHttp.test.ts` und `e2e/steuerseiten.mjs` (am alten Stand 18 Tests und 5 von 11 Schritten
  rot: Player, Jingle und OSC merkten den Abriss nicht). Am Gerät ist B21 abgenommen (30. Dezember 2026); B17
  reichte im schnellen WLAN nicht (31. Dezember 2026), siehe B68.
- **Dezember 2026:** Video-Player: Bühne fest 450 px breit (B24, 22. Dezember; entschieden am
  6. Dezember) und kein Zwischenschritt „untereinander“ beim Schmalerziehen (B23, aus der Abnahme
  am 6. Dezember). Die Bühne steht in `breit` und `mittel` fest 450 px breit wie im Stage-Timer –
  eine Konstante für beide, `BUEHNE_BREITE` in `components/workAreaRaster.ts`; in `schmal` so
  breit wie die Spalte. Playlist und Bibliothek teilen sich den Rest, links ohne Mindestbreite (an
  der Grenze zu `mittel`, 760 px, bleiben 274 px; in `breit` je mindestens 280 px, bei 1920 px
  nach dem Raster je 711 statt 557 px). Vorschau überall 424 × 239 px, auch bei 1024 × 600
  (vorher wuchs sie mit, 40 % der Breite, 420 bis 960 px). In 424 px Innenbreite stehen Ton,
  Transport und Modi in zwei Zeilen – wie vorher in einer schmalen Bühne; eine Zeile bräuchte
  528 px (Ton 184, Transport 136, Modi 92, zwei Abstände). Die angeheftete Schublade schwebt,
  sobald die Arbeitsfläche neben ihr unter `mittel` fiele: `schwebtUnter()` in derselben Datei
  (Schublade + Grenze; Ränder kommen nicht dazu, zwischen Fenster und Arbeitsfläche liegt nur die
  Schublade), die `WorkArea` meldet ihre Grenze an `ToolShell` (`MittelMelden`), kein Werkzeug gibt
  sie selbst weiter. Player, Testbild und Video-Generator schweben damit unter 1120 px, der
  Stage-Timer unter 1260 px (zwei Spalten erst ab 900 px; vorher stand er zwischen 1100 und 1260 px
  angeheftet untereinander); ohne Arbeitsfläche bleibt es bei 1100 px. Abnahme: `layout.test.ts`
  (Player und Stage-Timer), `workAreaRaster.test.ts` (Grenze je Schubladenbreite 340 bis 400 px;
  am alten Stand 15 Tests rot) und `e2e/player-layout.mjs`: Bühne 450 px bei 1280 und 1920 px,
  auch angeheftet und in `mittel`, ohne dass die Vorschau neu lädt; Ton, Transport und Modi ganz
  in der Bühne, nichts überdeckt sich; von 1200 auf 1000 px in 10-px-Schritten mit angehefteter
  Schublade nie `schmal` (am alten Stand bei 1110 und 1100 px angeheftet und `schmal`; 3 von 41
  Schritten rot). Dabei gefunden: Am alten Stand überdeckte bei 1280 px die Anzeige „Stumm“ den
  Knopf „Zurück“ – in der 450-px-Bühne nicht mehr, Rest in der Stufe `schmal`: B39.
- **Dezember 2026:** Mini-Manual: Leiste der Kapitel und Kopf der Vorschau bleiben im Bild (B38,
  21. Dezember; Matthias: „Ja, kleines Paket“). Die Leiste der Kapitel klebt oben über dem
  Formular – über die ganze Breite, mit Hintergrund, unter der schwebenden Schublade. Die Spalte
  rechts klebt darunter und ist höchstens so hoch wie der Rest des sichtbaren Bereichs (gemessen,
  nicht aus `100vh`: die Leiste „Anleitung“ bricht um): Prüflisten und Kopf stehen, nur das Blatt
  scrollt in sich; sehr lange Prüflisten scrollen ebenfalls in sich, damit mindestens 200 px Blatt
  bleiben. Nebenbei: Die Seiten der Seitenansicht sind so breit wie ihre Liste (vorher ragten sie
  unter deren Scroll-Leiste hindurch, die Liste bekam eine waagrechte Leiste). Abnahme
  `e2e/mini-manual-layout.mjs` am letzten Schritt des langen Kapitels: bei allen sechs Fenstern
  Leiste, Kopf und Prüflisten ganz im Bild (vorher überall weg – 8 von 15 Schritten rot), die
  Seitenansicht bei 1024 × 600 mit 206 px unter dem Kopf (178 px Seiten), bei 700 × 600 klebt
  die Leiste auch über einer Spalte. Vom Blatt sieht man dafür weniger als vorher am Ende der zu
  hohen Spalte: 206 statt 452 px (1024 × 600), 414 statt 660 bzw. angeheftet 512 px
  (1366 × 768), 726 statt 972 bzw. 872 px (1920 × 1080) – darüber stehen jetzt Prüflisten und
  Kopf. Die Seite ist 16 px höher (Polster der Leiste). Nicht dabei: Die Leiste „Anleitung“
  bricht bei 1024 × 600 weiter in zwei Zeilen um (452 statt 498 px).
- **Dezember 2026:** Mini-Manual als Arbeitsfläche – entfallen (W5, 21. Dezember; Matthias:
  „W5 streichen“). Erst angesehen, wie das Paket es verlangte: eine gefüllte Anleitung mit einem
  langen Kapitel („Ein- und Ausschalten“, neun Blöcke, 30 Schritte), bearbeitet am letzten
  Schritt, bei 1024 × 600, 1366 × 768 und 1920 × 1080, Schublade zu und angeheftet
  (`e2e/mini-manual-layout.mjs`). Die Seite ist 1802 bis 2346 px zu hoch, die Vorschau bleibt
  aber überall im Bild: Das Werkzeug stellt Formular und Vorschau ab 1000 px Breite nebeneinander
  – gemessen mit Innenabstand, also auch bei 1024 × 600 und bei 1366 × 768 mit angehefteter
  Schublade (340 px) –, und die Spalte der Vorschau klebt (`sticky`). Am letzten Schritt sichtbar:
  452 von 629 px (1024 × 600), 660 von 838 px und angeheftet 512 von 631 px (1366 × 768), 972 von
  1176 px und angeheftet 872 von 967 px (1920 × 1080). Gegenprobe ohne `sticky`: 0 px, sechs von
  sieben Schritten rot. Das Formular bleibt ein Dokument, das als Seite scrollt (Leitbild, „Nicht
  für Dokumente“). Dass die Leiste der Kapitel dabei wegscrollte, behob B38 (Eintrag darüber).
- **Dezember 2026:** Stage-Timer als Arbeitsfläche (W2, 21. Dezember; Skizzen
  `docs/bilder/stage-timer-layout-breit.svg`, `docs/bilder/stage-timer-layout-mittel.svg` und
  `docs/bilder/stage-timer-layout-schmal.svg`, freigegeben am
  selben Tag, siehe Entscheidungen). Zwei Felder nach Muster 1: links die **Bühne**, fest 450 px
  breit (Timer oder Uhr, Vorschau 16 : 9, Transport wie im Player – ⏮ · Start/Pause · ⏭, links
  ±1 min, rechts ↺ und ■, in 424 px eine Zeile –, „Danach: …“, Nachricht an die Bühne), rechts die
  **Abschnitte** (Kopf mit Anzahl, Gesamtdauer und „Hinzufügen“; die Liste scrollt in sich und
  hält den laufenden Abschnitt im Bild). Zwei Spalten erst ab 900 px Breite der Arbeitsfläche
  (`TIMER_GRENZEN`: neben der festen Bühne braucht die Liste gut 400 px), darunter untereinander;
  im Modus „Uhr“ nur die Bühne am selben Platz. Raster in `stage-timer/layout.ts`. Das Nachrücken
  der Playlist ist jetzt ein gemeinsamer Baustein (`lib/useNachruecken.ts`), der zusätzlich
  wartet, solange in einem Feld der Liste getippt wird; die Knöpfe im Kopf eines Felds heißen
  `KOPF_KNOPF` (`components/WorkArea.tsx`). Gemessen in der gebauten App (`e2e/timer-layout.mjs`,
  acht Abschnitte à 5 min, frisches Profil): vorher war die Seite bei 1024 × 600 um 168 px zu hoch
  (Schublade zu und angeheftet – seit B35 steht „Timer | Uhr“ in einer eigenen Zeile, daher mehr
  als die 114 px vom November), im Modus „Uhr“ um 112 px; 1366 × 768 und 1920 × 1080 passten. Am
  alten Stand scheiterten 11 von 18 Schritten. Nachher scrollt die Seite bei keiner Größe; die
  Vorschau ist bei 1366 × 768 (auch angeheftet) und 1920 × 1080 424 × 239 px, bei 1024 × 600
  293 × 165; alle acht Abschnitte stehen ganz im Bild (eine Zeile 42 statt 50 px hoch).
- **Dezember 2026:** Curving: Vollkreis im PDF, Curving-Rechner mit „Kreis“ am Handy (B36,
  21. Dezember; zwei Befunde von B29), dazu der Name zuklappbarer Karten in der Info-Zeile
  (Vermerk bei B34 aus W4). **PDF:** Die Draufsicht hat dort auch eine Höhe, quer 280 px und hoch
  420 px (`maxHeightPx` in `druckAuftrag` von `LedWall.tsx`). Still per `printToPDF` gemessen
  (A4, Ränder wie `htmlToPdf`): Mit 320 px, wie im Plan geschätzt, blieb „Winkelverteilung je
  Modul“ schon bei 36 × 10° allein unten auf Seite 1, die Winkel auf Seite 2; mit 280 px stehen
  bei 24, 36, 72 und 120 Modulen (bis drei Reihen Winkel) Kreis und Winkel auf Seite 1,
  „Signalverkabelung“ oben auf Seite 2. Vorher rutschte der Kreis quer allein auf Seite 2 (drei
  Seiten statt zwei). **Curving-Rechner:** Ursache der 3 px war nicht die Liste, sondern
  „Zurücksetzen“: Mit „Kreis“ weicht die Form vom Beispielwert ab, der Knopf (32 px + 16 Abstand)
  kam unter die Karte, die Kreis-Ansicht selbst ist 45 px niedriger als „Segment“. Die acht
  Zeilen der Vollkreise sind mit grobem Zeiger 27 statt 28 px hoch – die Seite 651,5 px statt
  660. `e2e/layout.mjs` misst „Kreis“ mit grobem Zeiger wie am Handy (CDP
  `Emulation.setTouchEmulationEnabled`; mit der Maus lag die Seite auch am alten Stand darunter),
  nur unter Windows – mit breiterer Schrift bricht der Kopf der Antwort um, daraus B37.
  **Info-Zeile:** Der Kopf einer `FoldCard` trägt `data-info-name` mit dem Titel; vorher stand
  dort „Roh-BefehlPrüfsumme wird angehängt“ (Test in `tools/_calc/ui.test.ts` am echten Markup).
- **Dezember 2026:** Curving-Zeichnung ohne Überlappung (B29, 20. Dezember; Skizze vom
  6. Dezember, dazu am 20. Dezember am Prüfbild die drei Vorschläge vom 17. Dezember angenommen).
  Eine Zeichnung (`led-wall/topdown.ts`) für Draufsicht, PDF und Curving-Rechner, jetzt in
  Bildschirm-Pixeln gebaut: Der Maßstab wird gesucht, bis Wand und Beschriftungen in den Platz
  passen – der Rand kommt aus der Schrift, „Sehne: 19,596 m“ wird bei 20 m nicht mehr
  abgeschnitten. Winkel außerhalb der Kurve (an der Kante weg vom Krümmungsmittelpunkt, entlang der
  Normalen versetzt), die Stichhöhe als Maßlinie rechts neben der Wand; Winkel, die die
  Hilfslinie am Scheitel kreuzen würden, rücken darüber. Alle Beschriftungen sind Kästen
  (`led-wall/beschriftung.ts`: Breite aus den Zeichen, Überlappung mit Kästen, Modulen und
  Linien); es gilt die erste Stufe ohne Überlappung: Winkel einzeln, je Gruppe (`winkelGruppen`
  jetzt in `led-wall/math.ts`), dann ohne „↓ Publikum“, zuletzt ohne Winkel – und nur, solange die
  Wand mindestens halb so groß bleibt wie ohne Beschriftung. `angleLabelsIfRoom` entfällt.
  Prüfbild der Matrix vorher (Winkel als Ziffernband, „Sehne“ abgeschnitten, „h“ über den Winkeln)
  und nachher; `led-wall/topdownMatrix.test.ts` liest das fertige SVG über acht Formen und fünf
  Größen (vorher 133 von 274 Prüfungen rot). Am Handy (393 × 710) passt der Curving-Rechner mit
  „Segment“ weiter genau (657 px). Neu dabei: B36.
- **Dezember 2026:** NovaStar-Steuerung als kleines Werkzeug (W4, 20. Dezember; entschieden am
  6. Dezember statt einer Arbeitsfläche, ohne Skizze). Eigenes Fenster nach Muster 2, nur in der
  App (`nurApp` und `background` in `SMALL_TOOLS`, die Verbindung bleibt im main): oben
  „Verbindung“ (IP und Port, verbunden eine Zeile mit „Trennen“), eine Karte mit der Helligkeit als
  großem Schieber, Blackout, Einfrieren und Fade to Black (rot nur, solange sie wirken) und den
  Presets 1–8 als Knopfgruppe (bis 26 über die Nummer), zugeklappt „Ausblenden“ und „Roh-Befehl“.
  IP, Port und Ausblenden merkt ein Store mit Fenster-Abgleich (`tools/novastar/store.ts`);
  darüber übergibt jetzt auch der Netzwerk-Scanner die IP, denn der Übergabe-Speicher gilt nur je
  Fenster. Gemessen: vorher war die Seite im Hauptfenster bei 1024 × 600 um 96 px zu hoch
  (1366 × 768 passte); nachher ein Fenster 520 px breit, Inhalt verbunden 509 px, getrennt 584,
  beide Karten offen 737 – verbunden passt es auch auf einen Laptop mit 552 px Arbeitsfläche.
  Abnahme in `e2e/layout.mjs` mit einem Schein-Prozessor auf 127.0.0.1 (Bytes je Befehl).
- **Dezember 2026:** Testbildgenerator als Arbeitsfläche (W3, 20. Dezember; nach der
  Beschreibung im Plan, ohne Skizze). Zwei Felder nach Muster 1: links die **Vorschau** über die
  ganze Höhe im Seitenverhältnis der Ausgabe (Zeichenfläche per Container-Einheiten im Rahmen, der
  das Feld füllt; die Auflösung steht im Kopf des Felds), rechts der **Export** als schmales Feld
  (ein Viertel der Breite, 280 bis 360 px; PNG, darunter Video), unter 760 px Breite darunter.
  Raster in `test-patterns/layout.ts`. Gemessen in der gebauten App (`e2e/testpattern.mjs`,
  Vorgabe 1920 × 1080): vorher war die Seite bei 1024 × 600 um 124 px (Schublade zu und
  angeheftet) und bei 1366 × 768 um 57 px zu hoch, „Export“ lag unter dem Rand, 1920 × 1080
  passte; nachher scrollt sie bei keiner der drei Größen, auch angeheftet. Die Vorschau ist bei
  1024 × 600 682 × 384 px, bei 1366 × 768 969 × 545, bei 1920 × 1080 1498 × 843; 3840 × 1080
  (32 : 9) bei 1366 × 768 969 × 272.
- **Dezember 2026:** Curving aus Radius und Bogenlänge (F30, 19. Dezember, gewünscht am selben
  Tag; Skizze `docs/bilder/curving-radius.svg`, Entscheidung Nr. 20 „1–4 wie vorgeschlagen“).
  Im LED-Wall-Konfigurator und im Curving-Rechner ein dritter Knopf „Radius“ unter „Vorgabe“:
  Bogenlänge und Radius; gebaut wird unter allen Formen der Bogenlänge die, deren Vorderkante am
  wenigsten neben dem Kreis liegt (Wandmitte auf dem Kreis, gemessen an der gebauten Form;
  `fitRadius` und `kreisAbweichung` in `led-wall/math.ts`). 6 m und 5 m: 65° mit 2,6 cm statt
  70° mit 9,8 cm (nächster mittlerer Radius). Gesucht wird über alle Formen – an 4785 Fällen lag
  die beste bis zu 18 Stufen vom Idealwinkel, mit Nebenminima –, mit Abbruch, sobald eine Form
  schlechter ist, und Zwischenspeicher. Grenzen: unter 0,637 m keine Form (rot), über den
  Halbkreis der Halbkreis mit Hinweis, flacher als 2,5° die flachste Form. Projektdatei Version 8
  (`segWidth: 'radius'`, `segRadius` fehlt für 5 m – Prüfsummen bleiben). Im Rechner steht die
  Form klein im Kopf der Karte, die Liste wurde 11,5 px niedriger (Seite am Handy weiter 657 px),
  die acht Vollkreise passen ohne Scrollen; die Abweichung steht unter dem Radius, weil sie
  daneben die Antwort umbrach.
- **Dezember 2026:** Modul-Knöpfe der LED-Wall groß (B28, 19. Dezember; Skizze
  `docs/bilder/led-wall-modul-knoepfe.svg`, Vorschlag A freigegeben, den Auswahlkreis auf die
  Frage „Wie ist ersichtlich, dass das zum Klicken ist?“). Je Modul ein Knopf über zwei Zeilen im
  Raster der Kennzahlen, jeder genau über zweien: Name groß und fett, darunter Pixelabstand und Art,
  beim uS2+ „Curving“; das gewählte in der Akzentfarbe gefüllt, Auswahlkreis vor dem Namen, Färbung
  beim Darüberfahren; die Zeile daneben steht im Tooltip. Gemessen in der gebauten App: Modul-Wahl
  38 → 58 px, Zeichenfläche bei 1366 × 768 500 → 480 px (die Arbeitsfläche scrollt weiter nicht,
  mit und ohne Schublade), bei 1024 × 600 378 → 358 px (die Seite scrollt wie vorher 46 px, die
  Mindesthöhe der Arbeitsfläche ist 34rem). Verworfen: Name und Moduldaten in einer Zeile (42 px,
  Zeichenfläche −4 px).
- **Dezember 2026:** Bei zwei Streams wartet ein neuer Auftrag (ST10, 18. Dezember; entschieden
  „warten bauen“ statt die Erfassung umzubauen, der Umbau steht als ST11 mit „erst messen“ im
  Plan). Gemessen in ST9: Player- und Timer-Stream je 1920 × 1080 mit einem Import bis 4,5 s hinter
  der Uhr, auch mit den Grenzen aus ST9; ohne Import 0,05 s. Seither hält die Warteschlange neue
  Aufträge von Player-Import, Video-Konverter und Video-Generator zurück, solange Player und
  Stage-Timer zugleich aus ihrer Erfassung senden (Stream oder NDI; Stream und NDI eines Werkzeugs
  teilen sich eine Kopie und zählen als eins), rein in `auftragWartet`. Downloads warten nicht
  (ffmpeg kopiert dort nur oder kodiert Ton). Laufende Aufträge bleiben. Die Zeile zeigt „Wartet,
  solange zwei Streams laufen“ mit dem Knopf „Trotzdem jetzt“ (startet mit den Grenzen aus ST9);
  endet ein Stream, starten Wartende nach höchstens 1 s von selbst (die Schlange fragt im Takt
  nach). Wartende zählen bei „Wirklich beenden?“ mit. Im E2E (`stream.mjs`, lokal mit NVENC):
  zwei Streams in 1920 × 1080, der Import wartet, Player 0,11 s und Timer 0,07 s hinter der Uhr;
  Gegenprobe ohne den Halt 2,4 s und 2,1 s, steigend.
- **Dezember 2026:** Import lässt den Stream nicht mehr stocken (ST9 mit E5, 18. Dezember).
  Gemessen auf dem Laptop der Abnahme (i7-8750H, Quadro P1000, Erfassung auf der Intel-Grafik), ein
  Stream und ein Import von 4K-HEVC, im E2E-Mitschnitt: vorher bis 5,3 s hinter der Uhr und 4
  Neustarts von ffmpeg, mit niedriger Priorität allein noch 1,7 bis 2,0 s, mit 2 Threads je Auftrag 0,09 s
  (ein Hochkant-Video mit Blur 0,14 s). Zwei Importe gleichzeitig 0,54 s – darum rechnet je Spur nur
  einer, solange eine Ausgabe läuft (Warteschlange mit Rückruf `setEinzeln`). Ohne Electron hatte
  die Priorität gereicht (13,5 s → 0,07 s); in der App bremste nicht die CPU-Zeit, sondern Speicher
  und Kerne beim Kopieren der Bilder im main. Der Encoder bleibt: NVENC war zu 30 % ausgelastet,
  Quick Sync oder die CPU für den Import machten es schlechter (25,7 s bzw. 18 s ohne Electron).
  Nach einem Stau startet ffmpeg neu und verwirft ihn – vorher lief das alte ffmpeg noch 2 s weiter
  und mischte Bilder mit Zeitsprüngen von 3,3 s zurück in den Strom; nur verwerfen half allein aber
  nicht (ein früherer Neustart ab 0,5 s ergab 41 Neustarts). Das Protokoll nennt den Encoder von
  Import und Stream mit Grund. Grenze: zwei Streams und ein Import – seit ST10 wartet der Import dann.
- **Dezember 2026:** ffmpeg der Reihe 8.1 statt master (S10, 18. Dezember). Aus der Abnahme am
  6. Dezember: NVENC startete auf dem Laptop mit der Quadro P1000 (Treiber 582.78) nie, die App
  wich still auf Quick Sync aus. Geprüft vor dem Umbau: BtbN baut master und die Reihe 9.x mit den
  NVENC-Headern 13.1 (Treiber ab 610), die Reihen 8.0 und 8.1 mit 13.0 (Treiber ab 570) –
  `scripts.d/50-ffnvcodec.sh` bei BtbN, Mindest-Treiber laut README von `nv-codec-headers`; Pascal
  bekommt nach der Reihe 580 keine Treiber mehr. Auf dem Laptop nachgestellt: master scheitert
  („Required: 13.1 Found: 13.0“), n8.1.4 kodiert H.264 und H.265 mit NVENC. Skript und
  Aktualisierung in der App laden dieselbe Reihe (`FFMPEG_REIHE` in `ffmpegUpdatePlan.ts`, ein Test
  hält die Adressen im Skript gleich); einen Build aus einer anderen Quelle lädt das Skript sofort
  neu (sonst hätten `--max-age` und der Cache der CI einen frischen master-Build behalten), die App
  ersetzt einen master-Build durch den ersten 8.1-Build, der 7 Tage alt ist. Scheitert ein
  Probelauf, steht der Grund im Protokoll (`convert/probelaufGrund.ts`); einen zu alten
  NVIDIA-Treiber („Treiber zu alt: braucht 570, da ist …“, Version per nvidia-smi) zeigen auch
  der Dialog „Programme“ unter Encoder und der Show-Check. Eine neuere Reihe erst, wenn BtbN sie
  wieder mit den Headern 13.0 baut – oder wenn ältere Treiber bewusst wegfallen.
- **Dezember 2026:** Einstellungs-Dialog neu und „Über“ (B9, 10. Dezember). Nach dem ersten
  Stand von B7 am selben Tag gewünscht: Platz besser nutzen, kein Scrollen, mehr Breite, Elemente
  nebeneinander, die Akzentfarbe einbeziehen – und wie „Über“ aussieht (Entwurf im Chat
  freigegeben). Jetzt Bereiche links als senkrechte `Reiter`, Kästen in zwei Spalten
  (`components/app/Kasten.tsx`, Überschrift in der Akzentfarbe), lange Erklärungen hinter ⓘ;
  `e2e/layout.mjs` prüft, dass bei 1024 × 600 kein Bereich scrollt. „Über“: Versionen
  (`api.ueber`, rein in `shared/ueber.ts`), Angaben kopieren, Protokoll, Datenordner und das
  Diagnosepaket aus dem Review vom 4. Dezember (ZIP über den eigenen ZIP-Schreiber der
  Projektdatei, Einstellungen geschwärzt).
- **Dezember 2026:** App-Einstellungen als Dialog mit Reitern (B7, 10. Dezember): Das 340 px
  schmale Klappfeld des App-Menüs lief bei 768 px Fensterhöhe aus dem Bild; jetzt ein Dialog
  (`components/app/EinstellungenDialog.tsx`, feste Höhe, damit er beim Wechsel nicht springt)
  mit Darstellung, Ordner und Profil, Programme; noch am selben Tag mit B9 umgebaut (s. o.).
- **Dezember 2026:** Show-Check (G3, 10. Dezember): kleines Werkzeug im eigenen Fenster, nur in
  der App (neue Kennung `nurApp` in `SMALL_TOOLS`, die W4 mitnutzt), Gesamtampel und sieben
  Zeilen, nur lesend; Akku-Warnung als getönte Kopfzeile aller Bedienfenster, solange etwas läuft
  (im Takt des Wachhaltens). Entschieden am 10. Dezember an der Skizze
  (`docs/bilder/show-check.svg`): eigenes Fenster statt Hauptfenster, Kopfzeile statt Leiste,
  keine Haken zum Abhaken, Windows voll und macOS Grundstock. Abweichung von der Skizze: Nur der
  Player merkt sich seinen Ausgabe-Monitor – die Zeile „Monitore“ kann nur bei ihm sagen, dass er
  fehlt. Die Hover-Hilfe im selben freien Platz kam am selben Tag mit B34 (nächster Eintrag).
- **Dezember 2026:** Info-Zeile in der Kopfzeile (B34, Mechanismus, 10. Dezember): Name fett und
  erster Satz der Erklärung des Elements unter der Maus oder im Tab-Fokus, auf dem
  Startbildschirm (dort auch die Beschreibung jeder Kachel), in Werkzeugen und kleinen Fenstern,
  nie in Ausgaben. Eine Quelle für den Text (`lib/infoZeile.ts`, rein getestet): vom Element
  aufwärts `data-info-name`/`data-info` der Bausteine (`Field`, `Checkbox`, `FieldRow`,
  `FieldBlock`, `Readout`, `SectionCard`, das ⓘ), sonst `aria-label`, sichtbarer Text,
  `title`; hinter modalen Dialogen nichts. Entschieden am 10. Dezember: kein Schalter zum
  Abschalten (sie belegt nur Platz, der sonst leer wäre). Die Akku-Warnung behält ihre Tönung,
  ihr Text weicht der Zeile, bei ruhender Maus aber nur 3 s – im Test fiel auf, dass die Maus nach
  einem Klick auf dem Knopf liegen bleibt und die Warnung sonst dauerhaft verdeckt wäre (in der
  Show: GO). Kurze Erklärungen je Werkzeug bleiben in B34.
- **Dezember 2026:** Schublade in Gruppen, Schritt 1 (B35, 10. Dezember): `PanelGroup` in
  `components/ToolShell.tsx` ordnet die Abschnitte in Inhalt, Ablauf, Ausgaben und Erweitert, leere
  Gruppen fallen weg; im Einstellungs-Dialog unter „Darstellung“ „Gruppen in der Schublade:
  Überschriften | Linien“ (`schubladeGruppen` in settings.json; die Linie liegt als `::before` im
  Abstand und kostet nichts). Video-Player: Wand, Bild einpassen · Wiedergabe, „Wenn nichts läuft“
  (statt „Idle-Bild“) · NDI, Stream fürs Heimnetz, Handy · Import (zugeklappt). Stage-Timer: Timer
  oder Uhr als Knopfgruppe über der Vorschau; Anzeige · Ablauf und Farben · NDI, Stream fürs
  Heimnetz, „Handy & Browser“ (Port, Steuerseite und Bühnenanzeige in einem Bereich, ohne
  Start-Knopf). Der Bereich der Fernsteuerung heißt überall wie der Schalter in der Leiste.
  Gemessen bei 1366 × 768 (sichtbar 613 px): Stage-Timer 674 px mit Überschriften, 600 mit Linien
  (scrollt nicht mehr; vorher 744), Video-Player 1195 bzw. 1097 (vorher 1290). Test
  `e2e/schublade-gruppen.mjs`.
- **Dezember 2026:** Gemeinsame Bausteine, Schritt 2 (B35, 10. Dezember): NDI in Video-Player und
  Stage-Timer derselbe Abschnitt (`components/NdiAusgabe.tsx`: `useNdi` und `NdiSection` wie
  beim Stream; Kopf „Name · Auflösung · Bildrate“ in beiden, „Ton mitsenden“ nur im Player, die
  Player-Auflösungen heißen „Wand“ und „Halbe Wand“). Die Auflösung in Video-Player, Testbild und
  Video-Generator derselbe Baustein (`components/AufloesungFeld.tsx`, Vorgaben und Rechnung rein in
  `lib/aufloesung.ts`): Breite × Höhe, vier Vorgaben (die gewählte markiert), „Vom Monitor“, „Aus
  LED-Wall“ (neu auch im Testbild) und im Video-Generator „Wie Player-Wand“ und Hochkant; woher
  übernommene Maße stammen, steht darunter statt als Meldung. Gemessen offen bei 1366 × 768:
  Player „Wand“ 227 → 221 px, Testbild „Auflösung & Anzeige“ 331 → 327, Video-Generator „Ausgabe“
  551 → 539, NDI im Player 283 → 279, im Timer 247 → 247. Test `e2e/schublade-gruppen.mjs`.
- **Dezember 2026:** Aktionen raus aus der Schublade, Schritt 3 (B35, 10. Dezember): Menü
  „Vorlagen ▾“ in der Leiste (`components/VorlagenMenu.tsx`: laden, löschen mit Rückfrage,
  „… speichern …“ mit Namensdialog, der vor dem Überschreiben warnt) für Testbild (früher
  „Presets“), LED-Wall (früher Abschnitt „Vorlagen“) und Packliste („Gespeicherte Jobs“).
  Medien-Info: „Kopieren & Export ▾“ in der Knopfreihe; OSC: der Abschnitt mit dem kleinen Log
  fällt weg, das Monitor-Fenster aus der Leiste zeigt beim Öffnen den letzten Stand
  (`osc:monitorStand`); Jingle: „Set löschen“ als Papierkorb neben „+“ mit Rückfrage (Sets sind
  Bänke der Arbeitsfläche, keine Vorlagen). Encoder einmal für die ganze App (Frage 2,
  `settings.encoder` „Automatisch“ oder „Nur CPU“, übernommen aus den alten Feldern von Player und
  Konverter – „Nur CPU“ in einem gewinnt; die Wahl eines bestimmten H.264-Encoders im Player
  entfällt), Anmeldung von yt-dlp (Frage 7) – beide im Dialog unter „Programme“; Schubladen zeigen
  den Encoder nur an, „Ändern …“ und „Anmeldung einstellen …“ öffnen den Dialog dort
  (`components/app/einstellungenOeffnen.ts`). Gemessen ab Werk bei 1366 × 768 (erster bis letzter
  Abschnitt): Medien-Info 708 → 373 px, Packliste 272 → 145, Testbild 694 → 624, LED-Wall 890 →
  820, YouTube 416 → 346, OSC 668 → 602, Video-Konverter, Jingle und Video-Player gleich
  (Player „Import“ offen 251 → 243); der Dialog „Programme“ passt bei 1024 × 600 weiter ohne
  Scrollen (485 von 485 px, auch mit cookies.txt). Test `e2e/schublade-gruppen.mjs`.
- **Dezember 2026:** Die übrigen Werkzeuge in der Ordnung, Schritt 4 (B35, 10. Dezember): eine
  fünfte Gruppe **Auswahl** ganz oben, nur solange etwas gewählt ist (Frage 3: Pad im
  Jingle-Player, Widget in der OSC-Steuerung, Elemente im Video-Generator – der Hinweis „nichts
  gewählt“ fällt weg, er steht unter der Fläche bzw. im Storyboard). LED-Wall: das Modul als
  Knopfgruppe über den Kennzahlen (ab fünf Modulen eine Liste, daneben Typ, Pitch, Pixel, Maß),
  in der Schublade Wand, Curving, Prozessor, Strom · Projekt (Erweitert, zu). Testbild: Testbild,
  Auflösung · „Ton“ (vorher „Testton“, jetzt wie der Schalter der Leiste). Jingle: Pad · Set ·
  Handy. OSC: Widget · Handy · Verbindung und NovaStar (Erweitert, zu). Video-Generator: Auswahl ·
  Ausgabe, Vorgaben, Ton & Musik; „Nach vorn“, „Nach hinten“ und „Entfernen“ stehen im „⋯“ des
  Storyboards (Aktionen nicht in die Schublade). Video-Konverter: Format, Bild & Ton ·
  Verarbeitung (zu). Medien-Info, Packliste: Inhalt. YouTube: Format · Zielordner (zu). ATEM:
  Verbindung (jetzt zu), Tastatur unter Erweitert. NovaStar: Ausblenden (Ablauf) · Verbindung
  (Erweitert, aber offen – ohne IP lässt sich nicht verbinden). Mini-Manual: „Was fehlt noch“ und
  „Vor dem Export“ als zuklappbare Felder über der Vorschau (Frage 6, ab Werk zu, Listen scrollen
  in sich), in der Schublade Projekt, Kapitel · „Handy“ (vorher „Ausgabe“, wie das Menü der
  Leiste). Eigene Beschriftungen auf `Field`/`Checkbox` (Testbild, Raster des Mappings,
  Video-Generator, Pads). Gemessen ab Werk bei 1366 × 768 (sichtbar 613 px), vorher → nachher mit
  Überschriften (mit Linien): LED-Wall 820 → 582 (533) – scrollt nicht mehr, mit uS2+ 1255 → 1017
  (968); Mini-Manual 1926 → 1133 (1084); OSC 602 → 243 (194); ATEM 243 → 149 (124); Jingle 239 →
  177 (128); Video-Generator 1368 → 1270 (1245); Video-Konverter 867 → 829 (780); YouTube 346 →
  338 (289). Länger wird nur, wo vorher keine Gruppe stand, um 25 px je Überschrift: Testbild 624
  → 673 (624; scrollt weiter), NovaStar 450 → 499 (450), Medien-Info 373 → 398 (373), Packliste
  145 → 170 (145). Test `e2e/schublade-gruppen.mjs` (alle Werkzeuge: Gruppen und Abschnitte in
  fester Reihenfolge, Ausgaben mit Knopf gleichen Namens in der Leiste, Erweitert zu, Auswahl,
  Modul, Prüflisten).
- **Dezember 2026:** Info-Zeile mit Linie und zwei Zeilen (B34, 10. Dezember, an der
  Vergleichsseite mit fünf Varianten entschieden, dann „Ja, zwei Zeilen“): kein Rahmen – über die
  ganze Breite sähe sie aus wie ein Suchfeld, eng um den Text wie ein Knopf –, sondern eine feine
  Linie davor wie hinter „Mottulbox“, immer sichtbar. Name und Satz fließen in gleicher Schrift
  (14 px) über höchstens zwei Zeilen zu 18 px; bei 1366 px steht so meist der ganze erste Satz
  da. Die Zeile liegt `absolute` über dem freien Platz: Der Kopf eines kleinen Fensters ist innen
  nur 24 px hoch, im Fluss wüchse er bei einem langen Satz um 12 px und mit ihm das Fenster.
- **Dezember 2026:** Startbildschirm, neue Kachel und Kategorie-Titel (B26 und B31 zusammen,
  8. Dezember). Kachel: Symbol im Rahmen der Akzentfarbe, oben rechts daran der Punkt (grün,
  rot nur mit einer Ausgabe – `output` in `useToolActivity.ts`), unten rechts das Funk-Zeichen
  der Fernsteuerung; Stern oben rechts in der Kachel. Entschieden am 8. Dezember an der Skizze:
  kein Kurztext unter dem Namen (der Text steht im Tooltip des Punkts und wird mit der
  Beschreibung vorgelesen). Am selben Tag nach dem ersten Stand am Bildschirm mit 1920 × 1080
  („ich bin nicht zufrieden … machens richtig“): Die Kachel ist so hoch wie ihr Inhalt (vorher
  war ein Drittel der mittleren Kachel leer), kleiner (mittel ab 180 px: drei je Kategorie von
  ⅓ Breite statt zwei; klein ab 128), das Symbol größer. Dazu eine zweite **Anordnung** „Symbol
  neben dem Namen“ per Umschalter im Kopf, gemerkt in settings.json (`launcherTileLayout`; „die
  Wahl lassen mit dem Schalter“). In den Favoriten-Kategorien erscheint der Stern erst beim
  Darüberfahren – dort sagte er an jeder Kachel dasselbe. Mit dem Symbol daneben stehen Stern und
  „In neuem Fenster öffnen“ nebeneinander: Übereinander verdeckten die Pfeile zum Verschieben in
  der kleinen Kachel den Fenster-Knopf (der Rauchtest misst es jetzt). Die Namen sind in beiden
  Anordnungen und allen drei Größen ganz zu lesen (war ein Befund in E6). Titel: größer, normale Schreibung, Symbol und Strich je Kategorie und die
  Zahl der Werkzeuge (`launcher/KategorieTitel.tsx`). Auf Wunsch dazu (8. Dezember: „anpassbare
  Farbe natürlich“): Jede eigene Favoriten-Kategorie bekommt an ihrer Überschrift eine Farbe aus
  derselben Reihe, Titel mit Strich und Symbol darin, der ganze Block leicht getönt
  (`farbe` in `FavoriteGroup`, geprüft in `normalizeGroups`). Die Farbreihe (Türkis, Blau,
  Violett, Magenta, Pink, Grau; kein Rot, Grün oder Bernstein) steht in
  `assets/kategorien.css`, nur in der App – die PWA bleibt unverändert. Kontrast auf Seite,
  Karte und im getönten Block sowie der Abstand der Farbtöne prüft `launcher/kategorien.test.ts`.
  Abnahme am Gerät offen (Touch, helles Design).

- **Dezember 2026:** Sicherheit und Technik aus dem Review vom 4. Dezember (R1, 7. Dezember,
  Entscheidung 17): Suchtreffer der Manuals escapt (Marker U+0001/U+0002, `manuals/snippet.ts`);
  Stream fürs Heimnetz hinter dem Herkunfts-Wächter ohne `Access-Control-Allow-Origin: *`, mit
  Abweisung bei `Sec-Fetch-Site: cross-site` (`stream/streamHttp.ts`); OSC-Feedback begrenzt
  (64 Einträge je Paket, Adresse 255, Text 1024 Zeichen, 200 Meldungen je Sekunde –
  `oscCodec.ts`, `osc/feedbackDrossel.ts`); `await stat` statt `statSync` auf Nutzerdateien; `.` und `..` nie
  als Dateiname (`shared/dateiname.ts`), Windows-Gerätenamen beim Upload auch vor dem ersten
  Punkt (`player/uploadName.ts`); `busy_timeout` für SQLite; Dialogtexte und Renderer-Log
  begrenzt; CSP ohne `'unsafe-inline'` für Skripte im Build von App und PWA (`shared/csp.ts`,
  der Build bricht ohne CSP ab, `npm run check:csp` in der CI – war S2); `download-ffmpeg.mjs`
  erkennt abgebrochene Downloads; Prüfsummen `SHA256SUMS.txt` im Release; Zufallstests für
  `parseRange`, `decodeOsc` und `pruefeHerkunft` in deren Tests. cross-spawn 7.1.2 (Override)
  und minimatch 11.0.10 gegen die Meldungen von `npm audit`; die Sourcemaps aus dem Review
  wieder gestrichen (Node wertet sie im main ohne Schalter nicht aus), `@vitest/coverage-v8`
  nicht übernommen (nichts benutzt es). Abnahme am Gerät offen (Manuals-Suche, VLC).

- **Dezember 2026:** Rechner „Betrachtungsabstand & Schrift“ (G1, 6. Dezember, vorgezogen –
  Entscheidung 13): kleines Werkzeug `viewing-distance` nach Muster 2, in App und PWA. Karte
  „Abstand“ (Bild wirkt geschlossen ab = Pixelabstand × 1, 1,5 oder 2 m je mm; keine Pixel ab =
  Pixelabstand ÷ tan(1′); LED-Wand mit den Modulen des Konfigurators oder Leinwand aus Breite
  und Auflösung), Karte „Schrift“ (Versalhöhe aus dem Winkel 10′ · 20′ · 30′, Pixel der Wand,
  Schriftgröße ÷ 0,7, PowerPoint-Punkte bei Folie auf der ganzen Wand). Die Winkel vor dem Bau
  gegen Extron geprüft (20′ ≈ 1 Zoll je 15 Fuß). Am Handy ab Werk 636 px. Rechenkern
  `viewing-distance/math.ts` mit den Beispielwerten des Entwurfs als Tests, Schritt in
  `e2e/layout.mjs`; der Entwurf ist in [WERKZEUGE.md](WERKZEUGE.md) aufgegangen. Abnahme am
  Gerät offen.

- **Dezember 2026:** Handy-Steuerseiten melden einen Verbindungsverlust überall gleich (B16,
  5. Dezember): ein Baustein `mbVerbindung` in `remote/remotePwa.ts`, der mit dem PWA-Kopf
  kommt, für Player, Jingle, OSC, Timer und die Bühnen-Anzeige. Der Punkt im Kopf heißt überall
  „Verbindung zur Mottulbox“ (grün, rot). Nach 2 s ohne Verbindung erscheint das Banner „Keine
  Verbindung zur Mottulbox …“, die Bedienung ist gesperrt – nur „Alle Fernsteuerungen“ und
  Vollbild bleiben frei –, und Hinweise des Werkzeugs („nicht geöffnet“) verschwinden, solange der
  Stand unbekannt ist. Die Seite verbindet sich selbst neu, nach einer Abweisung alle 3 s statt
  „Seite neu laden“, und zeigt den Stand, den der Server bei jeder Verbindung mitschickt; der
  Player lädt dazu seine Bibliothek neu. Wo der Server jede Sekunde sendet (Timer, Anzeige),
  erkennt sie auch einen toten Strom nach 3 s Stille; ohne Server-Sent Events fragt sie jede
  Sekunde nach. Die Lösungen je Seite aus R2 und die eigene Verbindung der Anzeige sind entfallen.
  `e2e/steuerseiten.mjs` prüft Abriss und Rückkehr je Seite, auch unter der Fernsteuer-App. Tote
  Ströme bei Player, Jingle und OSC: seit B21. Am Gerät abgenommen am 6. Dezember 2026 (Android),
  zusammen mit dem Schild PAUSE aus R2.

- **Dezember 2026:** Bedienung aus dem Review vom 4. Dezember (R2, 5. Dezember, Entscheidung 17):
  Der Stage-Timer kennt `pausiert` – nur zwischen „Pause“ einer laufenden Zeit und dem nächsten
  Start; Zurücksetzen, ein anderer Abschnitt, ein Ablauf ohne Abschnitte und „Stopp“ am Ende
  heben es auf. Die Anzeige trägt dann in der Mitte der Kopfzeile ein graues Schild PAUSE
  (Vorschau, Ausgabefenster, NDI, Stream, Anzeige im Browser; am Handy „· PAUSE“). Das Review
  hatte es oben in der Mitte über alles gelegt, dort verdeckte es Redner und Titel ab etwa
  16 Zeichen. Ohne Zustand bleibt die Ausgabe schwarz – den Hinweis „Wartet auf die Uhr …“ des
  Reviews gab es nur wenige Millisekunden lang, er blitzte beim Öffnen auf der Bühne auf. Die
  Steuerseiten von Jingle und OSC melden einen Abriss der Verbindung (seit B16 alle Seiten gleich).
  Am Startbildschirm leeren Esc und ✕ die Suche; Kacheln und Köpfe der Schublade zeigen
  einen Fokus-Ring; der Knopf „Ausgabe schließen“ erwacht auch bei Touch und ist unsichtbar nicht
  per Tab erreichbar; das ✕ der Playlist am Handy ist beschriftet und größer.

- **Dezember 2026:** Netzwerk-Scanner erkennt AV-Geräte (F21, 4. Dezember, Entscheidung 16): ein
  Katalog je Gerätefamilie (`netscan/geraete.ts`) mit den Rundfragen `/xinfo` (Midas M32,
  Behringer X32 und X-Air) und `WING?`, Bonjour mit TXT für rund 30 Diensttypen (ATEM über
  `class=AtemSwitcher`, HyperDeck, Yamaha, Sennheiser, Shure, Dante, NDI …) und den Herstellern
  aus dem IEEE-Register samt den kleinen Blöcken (`scripts/oui-av.mjs`). Typen nach Aufgabe
  (`led`, `switcher`, neu `mixer` und `wireless`; gemerkte Typen ziehen um), je Gerät Modell,
  Name, Firmware und die Quelle der Erkennung. Den ATEM-Handshake bekommen nur noch
  Blackmagic-Geräte ohne Bonjour (vorher jede Adresse des Netzes), „Nur zuhören“ lässt Anklopfen
  und Handshake ganz weg. Getestet ohne Netz: nachgebaute bzw. aufgezeichnete Antworten
  (`netscan/antworten/`), Schein-Pulte auf 127.0.0.1 und ein Test, der jedes erlaubte Paket Byte
  für Byte festhält (`netscan/senden.test.ts`). Anders als geplant: Allen & Heath und Brompton
  stehen nicht unter eigenem Namen im MAC-Register (also erst F22), Port 8001 (NovaStar COEX)
  tastet der Scan nicht ab, weil er allein nichts belegt. Die Abnahme am Gerät steht aus.

- **Dezember 2026:** Bild im Stream nach der Medien-Uhr (ST8, 4. Dezember): Der Spiegel des Players
  schreibt als Kennung, wann die Medien-Uhr beim gezeichneten Bild stand (Wanduhr minus so viel, wie
  `currentTime` schon über das Bild hinaus ist), statt wann er es zeichnete; nach derselben Uhr
  läuft der Ton. Vorher lag jedes Bild um die Verspätung des Spiegels neben dem Ton, und der Sender
  glich nur ihren Median aus (Anteil des Spiegels, entfernt): Blitze lagen bis ±37 ms daneben, am
  Mac kippte die Anzeige auch ohne Hänger zwischen 10 ms nach und 21 ms vor der Uhr. Dass die
  Medien-Uhr bei der Renderzeit des Tons bleibt, zeigten zehn CI-Läufe (je Lauf auf etwa 10 ms
  gleich, auch mit einer Soundkarte 2.500 ppm daneben). Der Weg des Bildes ist nur noch der Versatz
  im Takt; `spiegel.mjs` prüft jede Kennung gegen die Medien-Uhr ihres Bildes, `stream.mjs` zerlegt
  jeden Blitz in Ton-Takt, Kennung gegen die Medien-Uhr und Rest. Dazu rechnet der Spiegel die
  Renderzeit des Tons wie die Kennung über `Date.now()` (vorher `performance.timeOrigin +
  performance.now()` – das läuft über Stunden von der Wanduhr weg, und der Ton wanderte in einer
  langen Show gegen das Bild).
- **Dezember 2026:** Ton im Stream an seiner Renderzeit (Folge von ST6, 4. Dezember): Ein
  macOS-Lauf war nur knapp grün (Ton − Bild bis −57 ms, Grenze 60). Nicht der Spiegel lag daneben
  (meist ±5 ms), sondern der Ton-Takt: Die Ton-Ausgabe des Runners setzte zweimal rund 20 ms aus,
  das Bild kam danach so viel später, der Ton nicht – er führte erst ab 40 ms nach, seither ab
  10 ms. Das E2E zerlegt jeden Blitz in Ton-Takt, Ausgleich des Spiegels und Rest.
- **Dezember 2026:** Kreissegment aus der Sehne (LED-Wall und Curving-Rechner) höchstens ein
  Halbkreis, darüber nur bei einer Stichhöhe über der halben Sehne (F20, 3. Dezember): Vorher
  suchte `calcArc` nur bis 10° über dem Idealkreis – im Raster Sehne 1 bis 12 m × Stichhöhe bis
  zum Halbkreis (3.580 Eingaben) bogen in 73 Fällen die Enden nach innen (Sehne 4 m, Stichhöhe
  2 m: 185° statt 180°), in 96 blieb der Bogen flacher als möglich. Der Test prüft das Raster
  gegen eine Suche bis 180°.
- **Dezember 2026:** Bildzeit aus dem Spiegel (ST6, 3. Dezember, zwei PRs: #289 „Spiegel
  zeichnet selbst“ und #290 „Bildtakt“): Der Spiegel des Players zeichnet jedes Videobild
  selbst und schreibt darunter, wann (Kennung); ffmpeg zählt die Bilder, und der Bildtakt legt
  jedes nach seiner Kennung auf seinen Platz im Strom – vorher stempelte ffmpeg beim Lesen, und
  stockte der main, lag das Bild so viel zu spät im Strom (macOS-Runner: bis −126 ms). Messung,
  Möglichkeiten und Lehren stehen in den Skills `ffmpeg-labor`, `electron-e2e` und
  `review-checkliste`.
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
  direkte Aktualisieren bleibt S3. Am Gerät bestätigt: Die installierte 0.2.2 meldete das Release
  0.2.3 (Matthias, 3. Dezember 2026: „update hat funktioniert“).
  Curving-Rechner (G14, 29. November, gewünscht am 28.; Skizzen
  `docs/bilder/curving-rechner-handy.svg` und `…-fenster.svg`, freigegeben): das Curving des
  LED-Wall-Konfigurators als kleines Werkzeug in App und PWA – Kreissegment aus Bogenlänge oder
  Sehne und Vollkreis, Antwort, Draufsicht in fester Höhe, Winkel je Modul als Gruppen, Liste der
  baubaren Stichhöhen. Derselbe Rechenkern wie im Konfigurator (`led-wall/math.ts`,
  `topdown.ts`, `data.ts` laufen auch in der PWA). Am Handy genau 657 px, im Fenster 880 × 509
  in zwei Spalten. Davor F19 (Kreissegment aus Sehne fand bei tiefen Bögen ein Modul zu wenig)
  und B15 (Draufsicht und PDF mit Komma).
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
