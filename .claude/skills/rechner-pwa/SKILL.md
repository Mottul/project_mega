---
name: rechner-pwa
description: Kleine Werkzeuge der Mottulbox für die Handy-PWA bauen oder ändern (Rechner, RTA, Testtongenerator) – was dort nicht geht (api, Einstellungen, Toasts), Tailwind-Quellen, Service Worker, Ton und Mikrofon am Handy, Tastaturen der Felder, Querformat und Vollbild, Prüfen im Handyformat und am Gerät. Verwenden, bevor ein kleines Werkzeug, src/pwa/ oder tools/_calc, tools/_tone angefasst wird.
---

# Rechner-PWA – kleine Werkzeuge am Handy

Jedes kleine Werkzeug (`SMALL_TOOLS` in `src/shared/toolWindows.ts`) läuft zweimal: im eigenen
kleinen Fenster der App und als Web-App fürs Handy (`src/pwa/`, veröffentlicht unter
https://mottul.github.io/project_mega/). Derselbe Code – was in der PWA fehlt, darf das Werkzeug
nicht brauchen. Aufbau und Veröffentlichen: `docs/ENTWICKLUNG.md`, Abschnitt „Rechner-PWA“.
Wie ein kleines Werkzeug aufgebaut ist (Vorbild Testtongenerator und RTA), was je Werkzeug bei
393 × 710 gemessen wurde und welche Pakete offen sind: Gesamtplan `docs/PLAN.md`, „Muster 2“ im
Leitbild und Teil K.

## Was ein kleines Werkzeug nicht darf

- **Kein `api`, keine Einstellungen** (`lib/api`, `lib/settings`, `electron`): Der PWA-Build bricht
  ab (`src/pwa/build/plugin.ts`). Ausnahme: Ein kleines Werkzeug mit `nurApp: true` in
  `SMALL_TOOLS` (Show-Check, NovaStar-Steuerung) läuft nur im Fenster der App und fehlt in der PWA
  (`pwaToolIds`, Test `src/pwa/tools.test.ts`) – es darf `api` nutzen, wird aber nicht in
  `src/pwa/tools.ts` und nicht in `src/pwa/build/sources.ts` eingetragen. Die Eingaben eines Rechners merkt `useCalcFields` (siehe
  „Rechnen“); einen größeren Stand ein eigener zustand-Store (`debouncedStorage`, `version`,
  `syncAcrossWindows`; Muster `tools/tone-generator/store.ts`) – beides beim Laden prüfen wie
  fremde Eingabe.
- **Keine Toasts:** Die PWA zeigt keine. Meldungen als `Alert` in der Seite.
- **Was die App von außen einhängt, bleibt in der PWA still:** „läuft“ (`useAktivMelden`, Melder
  aus `main.tsx`; der dritte Parameter ist das Stopp, das nur die App ruft) und gescheitertes Speichern (`setStorageErrorHandler`). Neues dieser Art
  genauso bauen: Melder setzen, nicht importieren.
- **Tailwind-Klassen nur aus `src/pwa/build/sources.ts`:** Bindet das Werkzeug einen neuen Ordner
  ein (wie `tools/_tone`), dort eintragen – der Build meldet sonst die Datei. Grund: Jede
  Klasse irgendwo in der App ergäbe sonst eine neue PWA-Version. Aus demselben Grund stehen
  CSS-Variablen, die nur die App braucht, nicht in `main.css`, sondern in einer eigenen Datei,
  die nur `renderer/src/main.tsx` lädt (Vorbild `assets/kategorien.css`, die Farbreihe des
  Startbildschirms, B31; ebenso Animationen: `assets/balken.css`, der durchlaufende Balken, B55). Neue Farben dafür in `tailwind.config.js` ändern die PWA nicht, solange
  keine Datei aus `sources.ts` sie benutzt – vor dem PR die Prüfsumme von `sw.js` aus
  `npm run pwa:build` gegen main vergleichen (gleich = keine neue Version; B26 am 8. Dezember 2026).
  Umgekehrt gilt in der PWA, was App und PWA gemeinsam nutzen: Seit B13 nimmt `text-primary` die
  Variable `--primary-text` (`main.css`, `lib/accent.ts`, `textColor` in `tailwind.config.js`), im
  hellen Design ist Akzentschrift also auch am Handy dunkler – mit Eintrag in „Was ist neu“.
- Neues Werkzeug: in `SMALL_TOOLS`, `tools/registry.ts` **und** `src/pwa/tools.ts`
  (`src/pwa/tools.test.ts` vergleicht); Beschreibung im Manifest (`src/pwa/build/plugin.ts`)
  und in `src/pwa/index.html` nachziehen. Jede Änderung, die die PWA erreicht, meldet sich am
  Handy als „Neue Version bereit“; was man dort sieht, gehört auch in „Was ist neu“ (siehe
  „Version und ‚Was ist neu‘“).
- **Rechenkern eines großen Werkzeugs mitnehmen** (Curving-Rechner, G14): Er nimmt `math.ts`,
  `topdown.ts`, `beschriftung.ts` (seit B29) und `data.ts` aus `tools/led-wall/` statt eines
  zweiten Kerns – die Dateien stehen einzeln in `src/pwa/build/sources.ts` (nie der ganze Ordner, der Konfigurator braucht
  `api`), oben in jeder ein Satz, dass sie auch in der PWA laufen. Was der Rechner selbst
  entscheidet (Antwort je Form, Gruppen der Winkel, `invalid`), steht in seinem eigenen `math.ts`.
  Eine Änderung am gemeinsamen Kern wirkt in Konfigurator und Rechner zugleich (F20: `calcArc`
  höchstens bis zum Halbkreis) – Test im Kern (`led-wall/math.test.ts`), Eintrag in „Was ist neu“
  der PWA, beide Abschnitte in `docs/WERKZEUGE.md`. Der Betrachtungsabstand (G1) nimmt nur
  `data.ts` (Pixelabstand, Modulbreite, Pixel je Modul) und holt ein Modul nur über `modulZu()`
  mit `hasOwnProperty` – ein gemerkter Name wie „toString“ träfe sonst den Prototyp.

## Rechnen

- **Eingaben merken** (K4, `tools/_calc/useCalcFields.ts`): je Rechner eine Konstante `FELDER`
  außerhalb der Komponente – Feld → Vorgabe als Text, bei einer Auswahl und der Quelle
  verknüpfter Felder `{ vorgabe, erlaubt }` (`erlaubt` aus der Liste der Knöpfe ableiten, z. B.
  `TC_RATES.map((r) => r.key)`). `const f = useCalcFields('<id>', FELDER)` liefert `f.v` (Text
  je Feld), `f.set`, `f.patch` (eine Wahl, die ein Feld mit umstellt: Anschluss → Spannung,
  Sensor → Maße), `f.bind(feld)` für ein `NumField`, `f.linked(quelle, text)` als drittes
  Argument von `useLinkedFields` und `<CalcPage onReset={f.changed ? f.reset : undefined}>` für
  „Zurücksetzen“. Gespeichert unter `calc:<id>` (localStorage, auch in der PWA); gelesen wird
  geprüft – nur bekannte Felder, Text bis 40 Zeichen, eine Auswahl nur mit ihren Werten, sonst
  die Vorgabe (`readCalcFields`, getestet). Ein neues Feld braucht nur einen Eintrag in `FELDER`;
  ein alter Stand ohne es nimmt die Vorgabe.

- **Rechenkern je Rechner:** `math.ts` neben der Komponente, mit `math.test.ts` (Vorbild
  `tools/rigging/math.ts`; beim Kameraobjektiv `optics.ts` mit `lensView`, beim Timecode `tc.ts`
  mit `framesFrom`). Zahlen hinein, Zahlen oder `null` heraus – auch Entscheidungen (Warnstufe
  des Bridle, „reicht der Beamer“, Last außerhalb der Spannweite) und **welche Eingaben nicht
  rechenbar sind:** Jedes Ergebnis trägt `invalid`, die Eingaben mit lesbarem, aber unbrauchbarem
  Wert (negativ, nicht über 0, cos φ außerhalb von 0 bis 1, Lastposition hinter B, eine
  gebrochene Framezahl). Die
  Komponente liest nur Text (`parseNum`), reicht `invalid` an die Felder weiter
  (`invalid={r.invalid.includes('gain')}`) und zeigt an (`fmt`, `trimNum`); die Anzeige-Rundung
  bleibt dort. So prüft Vitest ohne DOM, was am Handy steht.
- **Fehleingaben sind nie stumm, nichts wird still ersetzt:** Was `parseNum` nicht liest,
  umrandet `NumField` selbst rot (`aria-invalid`) – `parseNum` reicht nur `parseDecimal` weiter,
  eine Lese-Funktion für alle Felder; was der Kern in `invalid` nennt, ebenso. Was davon abhängt,
  ist `null` („–“), nie mit einem Ersatzwert gerechnet. Leer ist nie rot. Eine eigene
  Schreibweise liest das Feld per `parse` (Timecode: `parseTc`). Berechnete Felder bekommen
  `trimNum` (auch ab 10²¹ ohne Exponent), nie `fmt` (Tausenderpunkte liest `parseNum` nicht).
- **Felder mit Vorgabe** (leer rechnet der Kern mit einem festen Wert: Gain 1, cos φ 1, 20 °C,
  Eigengewicht 0): die Vorgabe als Konstante im Kern (`DEFAULT_GAIN` …), im Feld als
  `placeholder={trimNum(DEFAULT_GAIN)}`, gelesen mit `parseOptional` – leer `null` (Vorgabe),
  unlesbar `NaN` (kein Ergebnis, `invalid`). Mit `parseNum` rechnete ein Tippfehler still mit
  der Vorgabe.
- Eine Änderung an Formel, Grenze oder Ersetzung beginnt mit dem Test: den Test, der das alte
  Verhalten festhält, zuerst umschreiben und rot sehen, dann rechnen (so K7, K3 und K6 – Gain ≤ 0
  rechnete still mit 1, cos φ wurde auf 0,01 bis 1 begrenzt, ein negatives Eigengewicht senkte
  die Kräfte, „1,5“ Frames rechneten still mit Frame 2). Ob still ersetzt oder rot wird,
  entscheidet Matthias (Befund 18: „Ja, rot markieren“) – erst fragen, dann bauen.
- Neben den Vorgabewerten eine Eigenschaft prüfen, die immer gelten muss – in einer Schleife über
  viele Eingaben (Stromlast: kein Leiter über Absicherung × Auslastung, ein Gerät mehr je Leiter
  passte nicht).
- **Stromlast am Drehstrom:** „Geräte pro Stromkreis“ zählt je Außenleiter (U ÷ √3; Max. Geräte
  = 3 × Geräte je Leiter); „Strom je Gerät“ und „Summe Strom“ sind der Strom auf einem Leiter.
  Die Karte „Last“ rechnet weiter mit √3 · U · I · cos φ.

## Bedienen mit dem Finger

- Bausteine aus `tools/_calc/ui` – sie sind fürs Handy gebaut: `ChoiceField`/`Segmented` (bei
  grobem Zeiger höher; `wrap` füllt die Reihen gleichmäßig), `QuickPick` (`fill`: eine Reihe wie
  eine Knopfgruppe), `RunButton big` für die Hauptaktion, `RangeField`. Auswahl bis vier kurze
  Möglichkeiten als Knopfgruppe, nicht als Liste. Eine Bewertung als `Readout` mit `tone`
  (Symbol und Farbe aus `STATUS` wie überall in der App, kein ✓ oder ✗ im Text: Beamer-Lumen),
  eine Warnung als `Alert` mit `title` und `icon={STATUS.warning.icon}` (Rigging: „Flacher
  Winkel“, „So nicht anschlagen“), nie ⚠ im Text. Hervorgehoben (`accent`) ist je Karte nur die
  Antwort auf ihre Frage, `big` nur zusammen mit `accent`; verknüpfte Felder sind selbst die
  Antwort (dann kein `accent` an einem `Readout` darunter).
- **Bedienfelder in ganzer Breite** (Knopfgruppen, Schieber, Zahl mit −/+): `FieldBlock` –
  Beschriftung darüber, Wert rechts daneben. Neben einer Beschriftung links (`FieldRow`, 10rem)
  bleiben am Handy kaum 150 px: Gruppen stehen einspaltig, Knöpfe ragen heraus.
- **Selten Gebrauchtes zuklappen** (`FoldCard`, Kurzfassung im Kopf, Zustand gemerkt): Der RTA
  zeigt zuerst nur Messen, Pegel und Spektrum – alles offen erschlug am Handy. In seinen Karten
  sind die Einstellungen seit K6 Knopfgruppen in ganzer Breite (`ChoiceBlock` in
  `rta/RtaCards.tsx`: `FieldBlock` mit `Segmented`, ab drei Möglichkeiten `wrap={4.75}` – bei
  393 px eine Reihe, bei 320 px brechen vier in zwei um); nur „Eingang“ bleibt eine Liste, weil
  es beliebig viele Geräte mit langen Namen gibt.
- **Rechner mit zwei Fragen** (Pilot Stromlast, K5 – Vorbild `tools/power-load/PowerLoad.tsx`):
  beide Karten `FoldCard`, `summary` = die Antwort der Karte („7 Geräte je Kreis“, „–“ ohne
  Ergebnis; ändert eine Wahl ihre Bedeutung, sagt die Kurzfassung es: „3∼ · 11.085 W · 16 A“).
  Die erste `defaultOpen`, die zweite `defaultOpen="nebeneinander"`: offen nur, solange die Karten
  nebeneinander stehen – `CalcPage` misst die Spalten seines Rasters (`spaltenZahl`, vor dem
  Zeichnen) statt die Fensterbreite zu schätzen. Gemerkt wird erst, was man selbst klappt
  (`panel:<id>`); bis dahin folgt die Karte den Spalten, auch beim Ziehen am Fenster. In der Karte
  steht die Antwort (`Readout` mit `big` und `accent`) als erste Zeile, darunter die Felder,
  darunter die Nebenwerte – wer am Handy tippt, sieht sie über der Tastatur. Am Handy (393 × 710)
  ist die Stromlast so ab Werk 508 px hoch statt 929; beide Karten offen 982. Seit K6 ebenso
  Rigging 631 statt 1281 (offen 1315), Kameraobjektiv 610 statt 1071 (offen 1064), Timecode
  569 statt 749 (offen 927), Beamer-Lumen 558 statt 741 (offen 758) und Audio-Delay 476 statt
  695 (offen 718). Das Projektionsverhältnis ebenso (entschieden am 26. November 2026, „Ja,
  zuklappbar“ – zuerst hatte es nur die Knopfgruppe und blieb offen): 522 statt 556 (offen 654);
  die Knopfgruppe fürs Seitenverhältnis (sechs Werte, `wrap={4}`) steht bei 393 und 320 px in
  zwei Reihen zu je drei. Beide Karten bestehen aus verknüpften Feldern, die Kurzfassung nennt
  ihre Werte („TR 1,6 · 8 m“). Neu gebaut der Betrachtungsabstand (G1, 6. Dezember 2026): 636
  (Abstand 538 offen, Schrift 50 zugeklappt; beide offen 954).
  - **Eine Antwort mit zweitem Maß** (Betrachtungsabstand: „Bild wirkt geschlossen ab 2,6 m“,
    darunter klein „keine Pixel mehr zu sehen ab 8,9 m“): `Readout` hat nur eine Zeile, der
    Rechner baut die Box mit denselben Klassen selbst (`Antwort` in
    `viewing-distance/ViewingDistance.tsx`, mit `data-testid` fürs E2E). Ein ⓘ am Ende der
    kleinen Zeile steht mit dem letzten Wort in einem `whitespace-nowrap`-Rahmen („27 pt ⓘ“) –
    sonst brach es bei 320 px allein in die nächste Zeile.
  - **Ein Zusatz zu einem Wert der Antwort** (Curving-Rechner, Vorgabe Radius: „R 5 m“ und
    „± 2,6 cm“, F30) steht in einer eigenen Zeile darunter, nicht daneben: Daneben brach
    „12 Module · 180°  R 1,5 m ± 45,3 cm“ bei 393 px um, und die Felder unter der Antwort
    rutschten beim Tippen. Die Zeile steht in dieser Vorgabe immer da (ohne Ergebnis „–“), damit
    die Box nicht springt.
  - **Eine Knopfgruppe im Kopf der Karte** (Curving-Rechner: „Segment | Kreis“ als
    `Segmented size="sm"` rechts neben dem Titel, F30): So hatte „Vorgabe“ mit drei Knöpfen eine
    Zeile für sich. Der Kopf wird dadurch höher – mit dem Finger 28 statt 16,5 px, mit der Maus 24
    –, die Liste darunter um so viel niedriger. Ihre Erklärung geht ins ⓘ der Karte (`data-info`
    am Rahmen für die Info-Zeile).
  - **Grenzfall statt Liste:** Wo eine Eingabe die Form ganz festlegt (Radius), steht an der Stelle
    der Liste nur ein `Alert` – rot (`danger`), wenn nichts gebaut wird, gelb, wenn die Form am
    Rand liegt. Den Text liefert der Rechenkern (`radiusHinweis`, `RADIUS_ZU_KLEIN`), damit App und
    PWA dasselbe sagen.
  - **Drei Knöpfe mit Einheit** („1 m · 1,5 m · 2 m“) brachen als `ChoiceField` am Handy um
    („1,5 m“ zweizeilig): als `FieldBlock` mit `Segmented` in ganzer Breite, die Einheit („je mm
    Pixelabstand“) als Wert rechts neben der Beschriftung.
  - **Stufen mit Erklärung** (Umgebungslicht im Beamer-Lumen): kurze Namen auf den Knöpfen
    („Gedimmt“), die Erklärung der gewählten Stufe als Zeile darunter („Vortragssaal · Ziel
    400 lx“) – wie die Signale ohne eigene Felder im Testtongenerator. Name und Erklärung stehen
    getrennt in den Daten des Kerns (`name`, `where`), nicht aus einer Beschriftung geschnitten.
  - **Ist die erste Karte nur Einstellung** (Kameraobjektiv: „Kamera & Objektiv“), ist sie die
    zugeklappte: `defaultOpen="nebeneinander"` an ihr, die Frage dahinter `defaultOpen`; die
    Kurzfassung nennt dann die Einstellung („Vollformat · 200 mm · 2×“), nicht eine Antwort.
  - **Titel und Kurzfassung passen am Handy oft nicht in eine Zeile** („Traverse auf zwei
    Punkten“ mit „A 115 kg · B 85 kg“): `FoldCard` rückt die Kurzfassung dann unter den Titel –
    abgeschnitten („7 Geräte je Kr…“, die Stromlast bei 320 px) sagte sie die Antwort nicht mehr.
    Jeder solche Kopf kostet 11 px Höhe; bei 393 und 320 px ansehen.
  - **Eine große Zeichnung** (Bildausschnitt des Kameraobjektivs) ist am Handy kleiner
    (`h-44 sm:h-64`): Mit voller Höhe war die Seite 726 px hoch, 69 zu viel.
  - **Eine Zeichnung, die den freien Platz füllt** (Curving-Rechner, B70): Die Handy-Seite sagt
    ihren Rechnern als `--seite-hoehe`, wie hoch sie unter der Kopfzeile ist (`pwa.css`, über
    `cqh`). Im Fenster der App fehlt die Angabe mit Absicht: Es folgt der Höhe des Inhalts, beides
    schaukelte sich hoch. Die Mindesthöhe trägt die Spalte aus Antwort, Zeichnung und Winkeln
    (`SPALTE`), nicht die Zeichnung – bricht die Antwort um, gibt die Zeichnung nach, und die Felder
    darunter verrutschen nicht. Abgezogen ist alles außerhalb der Spalte samt „Zurücksetzen“ (478,5
    und 425 px, gemessen): Wer dort eine Zeile ergänzt, misst neu, sonst scrollt die Seite. Nie nach
    der gerechneten Form richten, sonst springt es beim Tippen.
  - **Klein wird eine Zeichnung oft durch ihre Beschriftung, nicht durch den Platz.** Der Halbkreis
    war halb so breit wie ein flacher Bogen, weil links und rechts von ihm Winkel standen. Was
    ohnehin als Zeile darunter steht, darf weichen (`wandMin` in `led-wall/topdown.ts`, Grenze in
    `curving-calc/zeichnung.ts`). Erst über viele Formen messen, dann die Höhe ändern.
  - **Viele Möglichkeiten als Knopfgruppe** (Bildrate, zehn): `Segmented` mit `wrap={4.5}` –
    bei 393 px drei Reihen, bei 320 px vier, alle Beschriftungen lesbar. Kurz und aus den Daten
    gebildet („29,97 DF“ aus `exact` und `drop`), was die Liste dazusagte, hinter dem ⓘ.
- Ein `ChoiceField` mit zwei Knöpfen wie „1∼ 230 V“ oder „80 % Dauer“ passt am Handy nicht neben
  die Beschriftung (10rem): Es rückt darunter, in ganzer Breite – wie ein `FieldBlock`. Im
  breiten Fenster bleibt es eine Zeile.
- Höhe prüfen, nicht schätzen: Handy im Browser ≈ 393 × 710 (Kopf- und Fußleiste des Browsers
  abgezogen), Inhalt per `getBoundingClientRect` messen (Testtongenerator: passt ohne Scrollen).
  Schnell im eingebauten Browser: `pwa:dev` über eine launch.json im Ordner .claude (nicht
  committen) starten, Fenster auf 393 × 710, dann `scrollHeight` gegen `clientHeight` des
  Scrollbereichs (`.pwa-safe-bottom.overflow-y-auto`) je Zustand vergleichen – Knöpfe per
  `click()` aus JavaScript, Felder mit dem nativen `value`-Setter (siehe „Prüfen“). Dort ist der
  Zeiger grob: das ist der Fall am Handy, das E2E misst mit der Maus (niedriger). Soll das E2E
  eine Höhe wie am Handy prüfen, schaltet es den groben Zeiger per CDP ein (`mitGrobemZeiger` in
  `e2e/harness.mjs`: `Emulation.setTouchEmulationEnabled` macht `pointer: coarse` und
  `hover: none` wahr, still in einem versteckten Electron-Fenster nachgeprüft) – mit der Maus lag
  der Curving-Rechner mit „Kreis“ auch am alten Stand unter 657 px. Ob ein Teil die
  Höhe mitbestimmt (etwas absolut Gelegtes wie die Draufsicht ragt sonst unbemerkt in
  `scrollHeight`), zeigt ein Gegenversuch: das Element per `style.display = 'none'` ausblenden
  und `scrollHeight` vergleichen. Am 20. Dezember 2026 (B29) war der Curving-Rechner mit „Kreis“
  660 statt 657 px hoch – mit und ohne Zeichnung, also nicht die Zeichnung. Die Ursache (B36)
  zeigten die Höhen aller Kinder der Seite: **„Zurücksetzen“** (32 px + 16 Abstand) erscheint,
  sobald eine Eingabe vom Beispielwert abweicht – auch eine Knopfgruppe wie die Form. Also auch
  mit geänderten Eingaben messen, nicht nur ab Werk. `scrollHeight` ist nie kleiner als
  `clientHeight`: Wie viel Luft bleibt, zeigt die Höhe der Seite selbst
  (`getBoundingClientRect` des Elements mit `mx-auto`). Vorsicht mit dem **Scrollbalken** im
  Browser-Bereich (10 px, `main.css`): Scrollt die Seite, wird sie schmaler, ein Kopf, der knapp
  passte, bricht um und macht sie noch höher – bei „16 Module · je 22,5°“ sah das wie ein eigener
  Fehler aus. Am Handy liegt der Balken über dem Inhalt; Breiten deshalb erst messen, wenn die
  Seite nicht scrollt. Ändert eine Datei nichts im Browser-Bereich (alte Klasse am Element),
  `location.reload()` – das HMR kam dort einmal nicht an. Während einer
  Größenänderung misst `useElementSize` kurz den alten Platz: nach dem Umstellen kurz warten.
- **Höhe vorab rechnen** (für eine Skizze, G14): Unter der Kopfzeile (53 px) bleiben 657 px, in
  der Breite 327 px für den Inhalt einer Karte. Es kosten: `CalcPage` oben und unten je 16, eine
  `SectionCard` ohne Inhalt 66,5 (Rand, `p-4`, Titel 16,5, `mt-4`), ein `FoldCard`-Kopf 50, eine
  Knopfgruppe mit grobem Zeiger 46 (fein 38), ein `NumField` 36, eine Beschriftung darüber
  (`FieldBlock`) 20 + 4, der Abstand zwischen Zeilen 12, „Zurücksetzen“ 48. So nachgerechnet trifft
  die Stromlast ihre gemessenen 508 px auf wenige Pixel. Zwei Knopfgruppen nebeneinander passen,
  wenn ihre natürlichen Breiten (Text plus 20 px je Knopf, 6 px je Gruppe) samt 12 px Abstand in
  327 px gehen („Segment | Kreis“ und „Sehne | Bogenlänge“: 303 px) – in zwei gleich breiten
  Hälften (je 157 px) nicht, „Sehne | Bogenlänge“ allein braucht 160. Gebaut traf der
  Curving-Rechner die vorab gerechneten 657 px erst nach zwei Korrekturen (gemessen 674): Die
  Antwortbox mit `py-2.5` war 92,5 statt 86 px, der Strich mit `gap-y-4` und `pt-4` 33 statt 24
  px. Darum immer im Browser-Bereich nachmessen und die Liste (die in sich scrollt) zuletzt auf
  die Pixel einstellen – dort 129 px, knapp vier Zeilen.
- **Ein Wert neben einer Beschriftung über einem halb breiten Feld** („→ 0,509 m“ über der
  Stichhöhe): `FieldBlock` lässt ihn nicht umbrechen – „→ 1,910 m · tiefste“ lag am Handy 30 px
  über „Stichhöhe ⓘ“. Der Curving-Rechner baut den Kopf deshalb mit `flex-wrap` selbst (Wert mit
  `ml-auto` und `whitespace-nowrap`) und darunter `NumInput` – das Feld von `NumField` ohne
  Beschriftung, in einem Rahmen mit `relative`; die beiden Felder stehen mit `items-end` auf
  einer Höhe, auch wenn ein Kopf zweizeilig wird. Breiten mit `getBoundingClientRect` prüfen:
  Überlappung sieht man im verkleinerten Bildschirmfoto kaum.
- **Die Schrift entscheidet mit:** Gemessen wird unter Windows (Segoe UI), das iPhone schreibt
  mit SF – etwas breiter. Der Curving-Rechner passte unter Windows genau in 657 px, in der CI
  unter macOS war er 685 px hoch, unter Linux 787 (dort ist die Standardschrift breiter als jede
  Handy-Schrift). Ursache: Zeilen, die nur knapp passten, brachen um („5,89 × 0,58 m“ in
  gleichen Dritteln, „→ 0,509 m“ neben „Stichhöhe ⓘ“ in halber Breite). Vor dem Abschluss im
  Browser-Bereich mit breiterer Schrift nachmessen (eingefügter Stil `*{font-family:Tahoma
  !important}` ≈ macOS, `Verdana` ≈ Linux-Runner) und knappe Zeilen so bauen, dass sie mit Tahoma
  noch passen: Werte so breit wie ihr Text statt in gleichen Spalten, das Feld mit dem längeren
  Kopf breiter. Eine Höhengrenze im E2E gilt nur unter Windows und macOS. Ausnahme bisher: der
  Curving-Rechner mit „Kreis“ nur unter Windows – mit Tahoma braucht der Kopf der Antwort
  („12 Module · je 30°“ und „R 0,955 m“) 302 bis 320 px von 301 und bricht um (B37, am 21.
  Dezember 2026 offen, erst am iPhone nachsehen).
- **Tastaturen:** `inputMode="decimal"` hat am iPhone kein Minus (WebKit-Fehler 193825) – Felder
  mit negativen Werten bekommen `signed` (`NumField` öffnet dann die volle Tastatur,
  `inputMode="text"`; Audio-Delay: Temperatur). Eingaben nur aus Ziffern bekommen `digits`
  (`inputMode="numeric"`, ohne Komma und Doppelpunkt) – die Timecode-Felder, `parseTc` liest
  reine Ziffern paarweise von rechts („1020312“ = 01:02:03:12). Unter Android zeigt `digits` die
  Zifferntastatur, und Timecodes ohne Doppelpunkt tippen sich flüssig (Abnahme am 6. Dezember
  2026). Das Minus (`signed`) geht dort auch. Offen im Gesamtplan:
  beide Tastaturen am iPhone (Ausweg für das Minus wäre ein Knopf „±“). Felder sind auf
  Touch-Geräten 16 px groß (`pwa.css`), sonst zoomt iOS hinein.
- **Rot muss beim Tippen sichtbar sein:** Wer tippt, hat das Feld im Fokus, und der Fokusring in
  der Akzentfarbe verdeckte einen roten Rahmen – `NumField` färbt bei einer Fehleingabe auch den
  Ring rot.
- **ⓘ:** schließt beim Tippen daneben (auf dem Handy kommt dabei oft kein `blur`), hat eine
  unsichtbar größere Tippfläche; Darüberfahren zählt nur mit der Maus. Beim Scrollen und Wischen
  rückt die Blase nach. **Jedes Wischen beginnt mit `pointerdown`:** Wer am Handy etwas beim Tippen
  daneben schließt, wartet auf `pointerup` nahe am Aufsetzen (unter 10 px) und lässt es bei
  `pointercancel` offen – das kommt, sobald der Browser den Finger zum Scrollen nimmt (B22; vorher
  ging die Blase zu, bevor etwas scrollte). Nachstellen im E2E: `mitFinger()` in `e2e/harness.mjs`; unter
  Android am Gerät bestätigt (25. Dezember 2026).
  Ändert eine Wahl, was ein Ergebnis bedeutet, sagt es das ⓘ der Karte nur bei
  dieser Wahl (Stromlast dreiphasig) – keine Zeile mehr in der Karte. Die Blase klappt nicht nach
  oben: Einen langen Text am Handy prüfen.
- Was sich beim Umschalten ändert, nach unten: Was man im Betrieb greift, steht oben immer an
  derselben Stelle (Testtongenerator: Start, Pegel, Kanäle oben, die Felder des Signals unten).

## Ränder: Statusleiste, Notch, Home-Balken

- Installiert läuft die App randlos (`viewport-fit=cover`, Statusleiste `black-translucent`):
  Die Ränder kommen aus `env(safe-area-inset-*)` über die Klassen in `src/pwa/pwa.css`.
- **Den oberen Rand trägt das äußerste Element** (`App.tsx`: `pwa-safe-top` am Rahmen um Streifen
  und Kopfzeile), nie die Kopfzeile: Was darüber eingeblendet wird, läge sonst unter der
  Statusleiste, und dort nimmt das iPhone keine Tipps an (K8: „Neu laden“ ging nicht).
- **iOS 26:** Installiert legte iOS unter die Statusleiste einen Verlauf, der über den sicheren
  Bereich hinausreicht (ein Drittel der Kopfzeile verdeckt), und seit 26.1 meldet
  `env(safe-area-inset-top)` dort teils 0. Deshalb installiert unter iOS 1rem mehr
  (`@media (display-mode: standalone)` mit `@supports (-webkit-touch-callout: none)` – das kennt
  nur Safari auf iOS und iPadOS). Im Browser-Tab und unter Android bleibt der Rand wie vorher.
- `env()` lässt sich im Browser-Bereich nicht setzen: zum Ansehen den Rand per eingefügtem Stil
  nachstellen (`.pwa-safe-top { padding-top: calc(59px + 1rem) !important }` – 59 px ist die
  Statusleiste eines iPhones mit Dynamic Island). Ob der Verlauf wirklich frei lässt, zeigt nur
  das Gerät: Am 27. November 2026 passte es auf dem iPhone eines Kollegen (Bildschirmfoto, Kopfzeile
  ganz unter der Statusleiste) – die 1rem bleiben.

## Handy quer und Vollbild

- **Quer ohne Kopfzeile** (entschieden am 27. November 2026: von selbst, ohne Schalter):
  `(orientation: landscape) and (min-width: 500px) and (max-height: 500px)` in `src/pwa/pwa.css`
  (die Mindestbreite wegen der Tastatur, siehe unten). Die Kopfzeile der
  Rechner-Seite (`pwa-quer-ohne`) fällt weg, links steht die Leiste `pwa-quer-leiste` mit dem
  runden „←“ (`BackLink rund` in `App.tsx`), rechts spart `pwa-quer-rechts` die Notch aus.
  Startseite und „Was ist neu“ behalten ihre Kopfzeile. Die Höhe entscheidet, nicht die Breite:
  Ein Tablet quer behält sie.
- **Per CSS, nicht per `matchMedia` in React:** Kopfzeile und Leiste stehen immer im Baum, CSS
  wählt. So baut Drehen den Rechner nicht neu auf – ein laufender Ton oder eine Messung bliebe
  sonst stehen. Prüfen mit einer Marke an `main.firstElementChild`: drehen, dasselbe Element.
- **Die Rechner-Seite trägt kein `pwa-safe-x`:** `CalcPage` hat seinen eigenen Rand (`p-4
  sm:p-6`, auch im Fenster der App), hochkant gibt es links und rechts keine Notch. Quer sparen
  Leiste und `pwa-quer-rechts` sie aus. `pwa-safe-x` am Inhalt hätte hochkant jede Rechner-Seite
  um 12 px je Seite schmaler gemacht.
- **Was die Leiste kostet** (27. November 2026, 844 × 390 im Browser-Bereich, mit Scrollbalken):
  sichtbar 390 statt 337 px, dafür 48 px Breite. Bei Stromlast und Kameraobjektiv rücken dadurch
  Knopfgruppen unter ihre Beschriftung (Seite 6 bzw. 36 px höher); mehr sichtbar bleibt trotzdem
  überall. Mit nachgestellter Notch (59 px je Seite) steht die Stromlast einspaltig.
- **Ein Werkzeug mit eigener Queranordnung** (RTA, K10 – Skizzen `docs/bilder/rta-quer-handy.svg`
  und `…-fenster.svg`): Variante `quer:` aus `tailwind.config.js` (`theme.extend.screens`, dieselbe
  Grenze wie oben – als Bildschirm, damit sie im CSS hinter `sm:` steht und gewinnt). Gilt in
  der PWA und im Fenster der App. Derselbe Baum, nur anders angeordnet: hochkant sind die Gruppen
  `contents` (Reihenfolge per `order`, Abstände per `gap`), quer ein Raster aus zwei Spalten und
  zwei Reihen – links Spektrum und Wasserfall über beide Reihen (`quer:flex-[3]`/`[2]`,
  Zeichenflächen `quer:h-full`), rechts oben Start und Pegel, darunter die Bedienung (14rem); die
  Karten als Schublade (`rasterClassName` an `CalcPage`, Knopf „Einstellungen“; ihr Kopf ist
  bewusst kein `h2` – `e2e/layout.mjs` zählt die `h2` der Karten, und ein hochkant versteckter
  Kopf davor galt als erste Karte, „Karten nicht nebeneinander“ in der CI). Im Baum steht
  jedes Element vor bzw. nach den Zeichenflächen wie vorher – sonst glättet Chromium die Schrift
  anders (Subpixel statt Graustufen), und hochkant ist der RTA nicht mehr pixelgleich. **Höhe der Spalte nachrechnen:** quer am Handy 390 px, am iPhone geht unten
  der Home-Balken ab (`pwa-safe-bottom`, rund 21 px), im Fenster der App 844 × 390 die Kopfleiste
  (45 px); Knopfgruppen sind mit grobem Zeiger 46 px hoch. Drei Pegelkacheln (64 px) passten
  nicht mehr – sie stehen quer als Zeile unter dem Wasserfall (`PegelZeile`). Im Fenster der App
  füllt die Seite quer das Fenster: `data-fuellt-quer` am Werkzeug, die Messhülle in `ToolHost`
  wird dann `h-full` – sonst spränge das Fenster auf die Höhe des Inhalts zurück.
- **Vollbild** (`src/pwa/vollbild.ts`, Menü „Darstellung“): nur wo `document.fullscreenEnabled
  === true` – am iPhone fehlt die Eigenschaft, obwohl die DOM-Typen sie versprechen. Eingeschaltet
  wird aus dem Tipp heraus (`requestFullscreen({ navigationUI: 'hide' })`), der Zustand kommt nur
  aus `fullscreenchange`: Er folgt auch „Zurück“, und lehnt der Browser ab, bleibt „Aus“ gewählt.
  Nicht gemerkt – ohne Tipp lässt der Browser es beim Start ohnehin nicht zu.
- **Prüfen quer** im Browser-Bereich: `resize_window` 844 × 390 (keine Kopfzeile auf einer
  Rechner-Seite, „←“ führt zur Übersicht), 568 × 320 (kein Querscrollen), 1024 × 768
  (Kopfzeile bleibt), hochkant 393 × 710 wie vorher. Die Notch per eingefügtem Stil nachstellen
  (`.pwa-quer-leiste { padding-left: 59px !important }`, `.pwa-quer-rechts { padding-right:
  59px !important }`). **Vollbild dort nicht echt einschalten:** Es übernähme das Fenster der
  Claude-App. `requestFullscreen`, `exitFullscreen` und `fullscreenElement` per JavaScript
  ersetzen (der Ersatz löst `fullscreenchange` aus) und die Wahl im Menü lesen; ohne
  `fullscreenEnabled` (am Prototyp auf `undefined` setzen, Seite wechseln) fehlt der Eintrag.
  Eine Queranordnung wie beim RTA zusätzlich unsichtbar aufnehmen (Skill `aufraeumen`, „Ohne
  sichtbare Fenster“: 844 × 390 mit Touch-Emulation) – und hochkant vorher/nachher vergleichen.

## Offene Tastatur (B70, 1. Januar 2027)

- **Chrome unter Android macht seit Version 108 nur den sichtbaren Ausschnitt kleiner, nicht die
  Seite.** Hier scrollt nur `main`, die Seite ist genau so hoch wie der Bildschirm – also schob
  Chrome sie als Ganzes hoch, notfalls bis an ihr leeres Ende: Kopfzeile weg, über der Tastatur bis
  zu 473 px leer. Am schlimmsten war es bei kurzen Seiten (Kreisrechner), „Betrachtungsabstand“
  fiel nicht auf. Abhilfe im Viewport von `src/pwa/index.html`: `interactive-widget=resizes-content`,
  dann wird die Seite selbst niedriger. Safari wertet das nicht aus.
- **Danach ist ein Handy auch hochkant breiter als hoch** (360 × 346). Jede Regel mit
  `orientation: landscape` gilt dann beim Tippen: Ohne Mindestbreite verschwand die Kopfzeile, und
  der RTA sprang in zwei Spalten. `pwa.css` und `quer:` in `tailwind.config.js` tragen dieselbe
  Grenze; `src/pwa/tastatur.test.ts` vergleicht sie.
- **Am Rechner nachstellen:** Den kleineren Ausschnitt allein kann kein Browser am Rechner zeigen.
  Die alte Lage aus dem Bildschirmfoto vom Gerät ausmessen und nachrechnen (Seite um die Höhe der
  Tastatur hochgeschoben – es passte auf den Pixel). Die neue ist einfach eine niedrigere Seite:
  Feld antippen, die Höhe auf den sichtbaren Rest stellen (393 × 824 → 471, 360 × 690 → 346, quer
  844 × 390 → 170), das Feld ins Bild scrollen. Jedes Feld muss danach ganz zu sehen sein, auch in
  zugeklappten Karten und in der Schublade des RTA.

## Version und „Was ist neu“

- **Die Kennung einer Version ist der Hash über den Build** (`src/pwa/build/buildHash.ts`,
  derselbe wie im Cache-Namen des Workers). Der Build schreibt ihn als
  `<meta name="mottulbox-version">` in `index.html` (`src/pwa/build/version.ts`), die Startseite
  zeigt unten die ersten sieben Zeichen. **Nie Datum, Uhrzeit oder Commit in den Build
  schreiben:** Dann wäre jeder Build eine neue Version, und die Handys meldeten „Neue Version
  bereit“, obwohl sich nichts geändert hat.
- **Ein lokaler Build von main zeigt dieselbe Kennung wie das Handy** – so lässt sich prüfen,
  welche Fassung dort läuft (veröffentlicht: `mottulbox-version` in
  https://mottul.github.io/project_mega/ lesen). Seit 27. November 2026 Byte für Byte geprüft
  (`index.html` und `sw.js` gleich). Dafür sind zwei Dinge nötig: Der Hash läuft nach
  Dateinamen sortiert (`buildHash.ts`; die Reihenfolge von Bundle und Ordnerliste hängt vom
  System ab), und `index.html` bekommt LF-Zeilenenden, bevor Vite sie verarbeitet (`lineEnds` in
  `plugin.ts`). Unter Windows hat sie aus der Arbeitskopie CRLF, und Vite lässt beim Herausnehmen
  des `<script>` aus dem `<body>` ein einzelnes CR stehen – erst danach umgestellt, blieb ein
  Byte Unterschied.
- **CR sieht man in Git Bash nicht:** `grep $'\r'` und `diff` übersahen die CRLF-Zeilenenden
  (1536 gegen 1507 Bytes, „gleich“ laut `diff`). Dateien aus verschiedenen Systemen mit `cmp`
  oder `od -c` vergleichen, nicht mit `grep` oder `diff`.
- **Jede sichtbare Änderung an der Handy-App bekommt im selben Pull Request einen Eintrag** in
  `src/pwa/neuigkeiten.ts` (Seite „Was ist neu“): neuester Tag zuerst, Datum = Tag der
  Veröffentlichung (Merge auf main; am selben Tag in den vorhandenen Eintrag), ein bis drei
  kurze Sätze mit „du“, ohne Paket-Kennungen und Dateinamen – das liest ein Kollege am Handy.
  `src/pwa/neuigkeiten.test.ts` prüft die Form. Was die PWA nur unsichtbar ändert (Umbau,
  Bausteine für die App), braucht keinen Eintrag; die Version ändert sich trotzdem.
- Ist seit dem letzten Blick ein neuerer Tag dazugekommen, trägt „Was ist neu?“ einen Punkt
  (`pwa:neuigkeiten-gesehen`, beim ersten Start ohne Punkt).

## Ton und Mikrofon am Handy

- **Ton nur aus einer Bedienung:** Den `AudioContext` im Klick selbst erzeugen und `resume()`
  aufrufen, vor dem ersten `await` – danach gilt der Tipp nicht mehr. Nie von selbst starten.
  Nur über den Kern in `tools/_tone` (`useToneEngine`).
- **iPhone-Stummschalter:** Web Audio schweigt dort, außer die Seite meldet Wiedergabe
  (`navigator.audioSession.type = 'playback'`, ab iOS 17, nur Safari). Danach zurück auf
  `'auto'`, sonst bekommt der RTA kein Mikrofon. Erledigt der Kern.
- **App gewechselt, gesperrt, Anruf:** iOS hält den Kontext an. Nie still „läuft“ zeigen – der
  Kern meldet `onEnded`, das Werkzeug zeigt einen Hinweis und den Startknopf. Android (Chrome)
  spielt weiter, nach einem App-Wechsel wie bei gesperrtem Bildschirm, und das Metronom bleibt im
  Takt; der Bildschirm bleibt dabei an, und der RTA misst nach dem Wechsel wieder (Abnahme am
  6. Dezember 2026).
- **`error` am Kontext:** Gleich nach dem Start heißt er „kein Ausgabegerät“ (Chromium rechnet
  dann auf einem Ersatzgerät; der Kern wirft ihn wieder an und meldet `onWarning`), im Betrieb
  „Gerät weg“ (`onEnded`, Ton aus). Erledigt der Kern (`deviceError`).
- **Bildschirm wach:** `useWakeLock(läuft)` (nur HTTPS; im installierten iPhone-Webapp erst ab
  iOS 18.4 zuverlässig).
- **Mikrofon** nur über HTTPS; ohne HTTPS (PWA im LAN per `pwa:preview`) gibt es weder
  `navigator.mediaDevices` noch Service Worker – Code muss das aushalten (`?.`).
- Ausgabegerät wählen (`setSinkId`) geht am Handy nicht: Zeile ausblenden
  (`canChooseOutputDevice()` und Geräte mit Namen).

## Prüfen

1. `npm run pwa:build` (Wächter, Quellen) und `npx vitest run src/pwa src/renderer/src/tools`.
2. **Handyformat im eingebauten Browser:** `npm run pwa:build`, dann `npm run pwa:preview`
   (Port 5181) im Hintergrund, im Browser-Bereich öffnen, `resize_window` mit `preset: 'mobile'`
   (375 × 812; zum Messen wie im Gesamtplan 393 × 710 setzen) und neu laden; Ton per Analysator
   messen wie im E2E (Skill `electron-e2e`, `toneTap.mjs` als Vorlage). Danach
   `preset: 'desktop'`.
   - **Alte Fassung im Browser-Bereich:** Er behält den Service Worker früherer Prüfungen und
     zeigt still den alten Stand (K7: die Stromlast zählte dort noch 44 statt 42 Geräte). Die
     Zeile unten auf der Startseite muss dieselbe Kennung zeigen wie das `mottulbox-version` im
     frisch gebauten index.html (Ordner out-pwa); sonst, oder mit den geladenen Dateien
     (`performance.getEntriesByType('resource')`) gegen den frischen Build geprüft: Worker
     abmelden, Caches leeren, neu laden.
   - **Worker ließ sich nicht anmelden** (27. November 2026): Im Browser-Bereich scheiterte
     `register` mit „An unknown error occurred when fetching the script“, obwohl `sw.js` mit 200
     kam. Den Ablauf „Neue Version bereit“ → „Neu laden“ dann am Gerät prüfen; dass ein
     geänderter Build eine neue Kennung zeigt, geht auch ohne Worker (bauen, neu laden, Zeile
     lesen; mit dem alten Stand kommt die alte Kennung zurück).
   - **Vorschau beenden:** Unter Windows überlebt `vite preview` das Stoppen der
     Hintergrund-Aufgabe. Danach Port 5181 prüfen und den Prozess beenden – sonst weicht die
     nächste Vorschau still auf 5182 aus, und unter 5181 antwortet weiter die alte.
   - **`localhost` abgewiesen** (K3): `preview_start` und `navigate` auf `http://localhost:5181`
     scheiterten, `http://127.0.0.1:5181` ging – ein eigener Ursprung mit eigenem Service Worker
     und eigenen gemerkten Werten (Favoriten danach wieder entfernen).
   - **Versteckter Browser-Bereich:** Screenshots zeigten dort teils den Stand vor der letzten
     Eingabe. Werte und `aria-invalid` per JavaScript lesen, für ein Bild kurz warten und neu
     aufnehmen. Eingaben per JavaScript brauchen den nativen `value`-Setter und ein
     `input`-Ereignis, sonst merkt React nichts.
   - **Auslieferungszustand messen:** Aufgeklappte Karten merkt sich der Browser-Bereich
     (`localStorage`, Schlüssel `panel:<id>`, z. B. `panel:power-load:geraete`), seit K4 auch die
     Eingaben (`calc:<id>`) – beides vor der Messung entfernen und neu laden. Die Breite 393
     schaltet dort auch den groben Zeiger ein (`pointer: coarse`): Knopfgruppen sind dann höher
     als im Fenster der App.
   - **Vorher/nachher ohne Fenster** (Umbau ohne sichtbare Änderung, z. B. E1 am RTA): den
     PWA-Build in Offscreen-Fenstern von Electron aufnehmen und pixelgenau vergleichen – nichts
     erscheint auf dem Bildschirm, kein Ton; Stolpersteine im Skill `aufraeumen` („Ohne sichtbare
     Fenster“).
   - **Ansehen ohne Build:** `npm run pwa:dev` (Port 5180) registriert keinen Service Worker und
     zeigt Änderungen sofort – gut, um einen Baustein, den noch kein Rechner nutzt, vorübergehend
     in einen einzusetzen und anzusehen (K2: `tone` an der Bewertung im Beamer-Lumen; danach
     zurücknehmen). Abnahme bleibt der gebaute Stand.
   - **Im E2E:** `npm run e2e:run -- rechner-pwa` baut die Handy-App selbst und öffnet sie in
     Handygröße – alle Werkzeuge, mit offener Tastatur, quer und die Maße der Zeichnung im
     Curving-Rechner (B70, rund 10 s). Was nur die Handy-App betrifft, gehört dorthin.
3. In der App: `e2e/layout.mjs` (kleines Fenster, 320 px ohne Querscrollen, ab Werk kein Feld als
   Fehleingabe markiert; lesbar, aber nicht rechenbar – Gain 0, Eigengewicht −10 – ist rot und
   ergibt „–“; Tastaturen von Timecode und Temperatur; Schalter des DMX-Dip-Schalters; Stromlast
   als Vorbild für den neuen Aufbau: bei 880 px beide Karten offen nebeneinander, bei 393 px die
   zweite zu mit Kurzfassung, aufgeklappt nach Schließen und Öffnen noch offen, Antwort über dem
   ersten Feld, keine `select`; ebenso je ein Schritt für die Rechner aus K6) und das E2E des
   Werkzeugs. Ein Ergebnis liest dort `readout(fenster, 'Lumen-Bedarf')`, den Kopf einer
   zuklappbaren Karte `kartenKopf(fenster, 'Titel')` (der Name endet mit der Kurzfassung), einen
   Knopf einer Knopfgruppe `knopf(fenster, 'Gruppe', 'Knopf')`; dazu `antwortZuerst`,
   `keineKurzeListe` und `mitBreite` (Breite setzen, schließen, wieder öffnen). Ein schmales
   Fenster (Timecode, 520 px) zieht der Schritt für „breit offen“ live auf 880 px – die Karte
   folgt den Spalten. Wer die Breite eines Fensters verstellt, stellt sie vor dem Schließen
   zurück – sie bleibt gemerkt, und der Schritt „alle kleinen Werkzeuge“ erwartet die
   zweispaltigen Rechner in voller Breite. Ein Feld in einer Karte, die im 520-px-Fenster ab
   Werk zu ist („Timecode A“), findet ein Schritt nicht: ein Feld der offenen Karte nehmen oder
   die Karte aufklappen – sie bleibt dann für spätere Schritte offen. **Seit K4 bleiben auch die
   Eingaben:** Wer in einem Schritt Werte eines Rechners verstellt, endet mit
   `zuruecksetzen(fenster)` (klickt „Zurücksetzen“ und wartet, bis der Knopf weg ist) – sonst
   sähe ein späterer Schritt den eigenen Stand statt der Beispielwerte (eine Fehleingabe wäre in
   „alle kleinen Werkzeuge“ rot). Dieser Schritt prüft deshalb auch, dass kein Rechner
   „Zurücksetzen“ zeigt – nur die aus `MERKEN`: Der RTA hat einen eigenen Knopf dieses Namens
   (Mittelung und Spitzen neu beginnen).
   - **Baustein ändert sein Aussehen nach dem Inhalt** (`NumField` rot): alle kleinen Werkzeuge
     im Auslieferungszustand vorher und nachher als HTML vergleichen (Skill `aufraeumen`). In K2
     fand das die Timecode-Felder – sie führen hh:mm:ss:ff in einem `NumField` und wären ab Werk
     rot gewesen (Abhilfe `parse`).
4. **Am Gerät** (kann kein Test): iPhone als installierte App (Stummschalter, App wechseln und
   zurück, Bildschirm bleibt an, danach misst der RTA noch; Kopfzeile ganz unter der
   Statusleiste, „Neu laden“ antippbar), Android (Chrome), Tastaturen der Felder, ⓘ antippen,
   daneben tippen und wischen (läuft die Blase mit?); quer: keine Kopfzeile, „←“ neben der Notch,
   unter Android Vollbild an und aus. Ergebnis in die Doku, nicht nur „sollte gehen“.
5. **Nach dem Merge:** Der Ablauf „Rechner-PWA“ (`pwa-pages.yml`) muss grün sein. Scheitert nur
   „deploy“ mit „No artifacts named github-pages“, fand GitHub das hochgeladene Paket noch nicht
   (6. Dezember 2026, nach G1) – `gh run rerun <id> --failed`, kein Eingriff im Code. Danach
   prüfen, dass die Seite die neue Kennung zeigt (siehe „Version und ‚Was ist neu‘“).
