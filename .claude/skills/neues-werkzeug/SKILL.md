---
name: neues-werkzeug
description: Neues Werkzeug (Tool) in Mottulbox anlegen – Ordner, ToolModule, Registrierung, Speichern, Doku. Verwenden, wenn ein neues Werkzeug auf dem Startbildschirm erscheinen soll (z. B. der geplante Video-Generator).
---

# Neues Werkzeug anlegen

Ein Werkzeug ist ein Ordner unter `src/renderer/src/tools/<id>/` plus **eine** Zeile in der
Registry. Vorbild für ein kleines Werkzeug: `tools/timecode/`; für eines mit Speicher und Seitenpanel:
`tools/media-info/` und `tools/hap-converter/`.

**Vorher Paket und Skizze:** Neue Werkzeuge aus Teil G des Gesamtplans sind Wünsche, keine
Aufträge – erst als Paket ausarbeiten (Heute, So, Abnahme, Größe, Braucht; Vorbild G14) und die
Skizze von Matthias freigeben lassen. Skizze als SVG in `docs/bilder/` mit eigenen Farben für den
Dunkelmodus (`@media (prefers-color-scheme: dark)`; Vorbilder curving-rechner-handy.svg und
rta-quer-handy.svg). Zahlen und Grafiken echt: Ein Wegwerf-Skript im Scratchpad bündelt den
Rechenkern per esbuild (aus `node_modules/vite/node_modules/esbuild`, `alias` auf den Ordner des
Werkzeugs) und setzt das SVG aus Bausteinen (Feld, Knopfgruppe, Liste) und der echten Grafik
zusammen (beim Curving `topDownMarkup`). Höhen aus den Klassen rechnen, nicht schätzen (Maße im
Skill `rechner-pwa`). Prüfbild still mit Electron: `show: false`, `paintWhenInitiallyHidden: true`,
`capturePage()`, hell und dunkel über `nativeTheme.themeSource`, je Datei und Thema ein Prozess mit
Zeitlimit (`app.exit`). Am 28. November 2026 scheiterte ein zweites `loadFile` im selben Prozess
(ERR_FAILED), `offscreen: true` mit „UnknownVizError“ – der kam auch sonst vereinzelt, dann neu
starten. Ist die Skizze höher als der Bildschirm, kürzt Electron das unsichtbare Fenster (auch mit
`enableLargerThanScreen`, am 18. Dezember 2026 auf 993 px): dann die SVG als
`data:image/svg+xml` in ein `Image` laden, auf eine Leinwand in voller Größe zeichnen und
`toDataURL('image/png')` speichern – `prefers-color-scheme` der SVG folgt dabei
`nativeTheme.themeSource`, Systemschriften gehen. Am 19. Dezember 2026 (F30) scheiterte
`capturePage` auch bei einer Skizze unter Bildschirmhöhe wieder mit „UnknownVizError“: gleich den
Weg über die Leinwand nehmen, er braucht kein Bild des Fensters und lief jedes Mal.
Prüfbild einer **Matrix** aus Fällen (B29: acht Formen × fünf Größen der Curving-Zeichnung): Das
Skript setzt EINE SVG aus verschachtelten `<svg>` zusammen – je Zelle die echte Grafik, ihr
`style` ersetzt durch `x`, `y`, `width` und `height` in der Größe, die der Browser ihr gäbe
(Breite = min(Kasten, `max-width`), Höhe aus der `viewBox`), dazu Rahmen und Beschriftung der
Zeilen; 2700 × 2400 px liefen über die Leinwand in einem Prozess. Ausschnitte zum Nachsehen
vergrößert `nativeImage.createFromPath(...).crop(...).resize(...)`. Vorher und nachher mit
demselben Skript – das Vorher-Bild zeigt den Befund, bevor gefragt und gebaut wird. Der echte
PDF-Weg lässt sich ebenso still prüfen: `printHtml.ts` bündeln (esbuild mit `alias` für
`@shared` und `@renderer`, `jsx: 'automatic'`), das HTML in ein verstecktes Fenster laden,
`printToPDF` speichern und die Seiten mit dem Read-Werkzeug ansehen (`capturePage` scheiterte
dabei wieder einmal von dreien mit „UnknownVizError“, `printToPDF` nie). Optionen wie
`services/pdf/htmlToPdf.ts` (A4, Ränder 0,4 Zoll). Ob etwas noch auf Seite 1 passt, misst das
Skript ohne Hinsehen (B36): Fenster so breit wie die Seite ohne Ränder (A4 quer 1046 px, hoch
717; `useContentSize`, Scrollbalken per `overflow: hidden` aus – er nahm sonst 15 px Breite),
Unterkante des letzten Elements per `getBoundingClientRect` gegen die Seitenhöhe (quer 717,
hoch 1046 px), dazu die Seitenzahl aus dem PDF (`/Type /Page` zählen). So zeigte sich, dass die
geschätzten 320 px für den Vollkreis quer nicht reichten (280). Auch hier je Datei ein Prozess:
Das zweite `loadFile` im selben Prozess lief am 21. Dezember 2026 wieder ins Leere.

Umbau einer Oberfläche, die es schon gibt (Schubladen in B35): Statt zu zeichnen, den Vorschlag im
Fenster der gebauten App nachstellen – ein Wegwerf-Skript mit `launchApp` stellt im DOM um
(Abschnitte umhängen, umbenennen, Überschriften mit den Klassen der App einfügen; Klicks vorher,
solange React noch zuständig ist) und nimmt per `page.screenshot({ clip })` auf, hell und dunkel
über die Klasse `light` am `<html>`. Höhen sind dann gemessen, nicht geschätzt; eine hohe
Schublade ganz aufnehmen mit `setViewportSize` höher als ihr Inhalt (die Inhaltshöhe aus der
Unterkante des letzten Abschnitts – `scrollHeight` ist dann so hoch wie das Fenster).
Neue Bausteine (B28, Modul-Knöpfe): Tailwind-Klassen, die der Code noch nicht nutzt, fehlen im
gebauten CSS – den Vorschlag deshalb mit einem eigenen `<style>` einsetzen (Maße der geplanten
Klassen in rem, Farben als `hsl(var(--primary))` usw.), Höhen messen und die SVG der Skizze aus
den gemessenen Rechtecken und Texten erzeugen: Maße und Zahlen sind dann die der App.

1. **id und Kategorie:** id in kebab-case; Kategorie aus `ToolCategoryId` (`playback`, `control`,
   `visual`, `media`, `rigging`, `calc` – Beschriftung in `tools/types.ts`).
2. **`index.ts`** mit `ToolModule`: `id`, `name`, `description`, `icon` (lucide-react), `category`,
   `keywords` (reichlich Synonyme und deutsche/englische Suchwörter), `component` per
   `lazy(() => import('./X').then((m) => ({ default: m.X })))`. **`description` höchstens 50
   Zeichen**, das Wichtigste zuerst (Muster „Testbilder und Testton für Beamer und LED“): Die
   mittlere Kachel zeigt zwei Zeilen zu gut 30 Zeichen, sonst endet der Satz mit „…“
   (`tools/registry.test.ts` prüft es). Alles Weitere – Formate, Gerätenamen, Funktionen – in die
   `keywords`, die Suche liest beides. Ein Wort im `name` mit 12 und mehr Buchstaben braucht
   seinen Wortteil in `TAILS` (`launcher/text.ts`), sonst trennt die Kachel es nicht sauber.
   Seit B26 gibt es zwei Anordnungen (Symbol über dem Namen oder links daneben, umschaltbar im
   Kopf des Startbildschirms). Eine Zeile des Namens hat bei 1366 × 768 mit dem Symbol oben in
   der kleinen Kachel 111 px (13 px Schrift), in der mittleren 179, in der großen 215; mit dem
   Symbol daneben 157, 208 und 295 (dort hält der Name dem Stern 24 px frei). In schmaleren
   Fenstern stehen die Kacheln bei ihrer Mindestbreite (`TILE_MIN` in `launcher/ToolCard.tsx`)
   und haben weniger. Zwei Zeilen sind erlaubt, mehr enden mit „…“ – der Rauchtest prüft beide
   Anordnungen und alle drei Größen. Am 8. Dezember 2026 brachen mit dem Symbol oben in der
   kleinen Kachel neun von 29 Namen um, in mittel und groß nur einer.
3. **Eintragen** in `src/renderer/src/tools/registry.ts` (Import + Array `tools`) – die einzige
   Stelle, kein weiterer Menüpunkt nötig.
4. **Oberfläche nach dem Werkzeug-Muster** (`components/ToolShell.tsx`, Vorbild `tools/stage-timer/`).
   Vorher das Leitbild im Gesamtplan lesen (`docs/PLAN.md`: sieben Regeln für jede Oberfläche,
   Muster 1 „Arbeitsfläche“ für große, Muster 2 „Kleines Werkzeug“ für kleine Werkzeuge):
   - `ToolShell` mit `main`, `bar` und `aside`. **`bar`** = `ToolBar`: hat das Werkzeug eine
     Ausgabe (Monitor, NDI, Handy …), `label="Ausgabe"`, `active` = gerade live (rot, „Live“ steht
     dann anstelle des Labels), Schalter als `BarToggle`, rechts `status` (was läuft). Sonst
     `kind="job"` mit dem Auftrag (Ziel, Start; bernstein mit „Läuft“, solange er läuft). Weder
     noch: `bar` weglassen. Vor den Start-Knopf nichts setzen, was erst beim Start auftaucht (B46).
   - **`main` mit mehreren Bereichen, die in der Show gleichzeitig zu sehen sein müssen**
     (Liste, Vorschau, Transport): `WorkArea` mit `Pane`s aus `components/WorkArea.tsx`, Vorbild
     Video-Player. Je Stufe (`breit`, `mittel`, `schmal` – aus dem gemessenen Platz, nicht aus
     dem Fenster) ein Raster wie `PLAYER_RASTER` in `video-player/layout.ts`. Die Felder stehen
     in jeder Stufe in derselben Reihenfolge, nur ihre Bereiche wechseln – sonst baut React beim
     Öffnen der Schublade alles neu auf. Listen scrollen im Feld (`Pane`, `scroll`), die Seite
     nie; ein Feld, das so hoch wie sein Inhalt sein soll, bekommt `kappen={false}`. Im Kopf
     eines Felds (`actions`) höchstens zwei niedrige Knöpfe (`h-6`, sonst wächst der Kopf über
     40 px) und das Menü „⋯“ aus `components/ui/menu.tsx`; eine Knopfgruppe im Kopf als
     `Segmented` mit `size="sm"` (so hoch wie `h-6`; Knöpfe mit `KOPF_KNOPF` aus
     `components/WorkArea.tsx`). Vorbild für ein Feld mit Liste
     (Griff, Pfeil-Knöpfe, laufender Eintrag bleibt sichtbar): `video-player/Playlist.tsx`, mit
     Eingabefeldern in den Zeilen `stage-timer/Abschnitte.tsx` – die laufende Zeile hält
     `lib/useNachruecken.ts` im Bild (nicht nachbauen); eine Bühne mit fester Breite
     (`BUEHNE_BREITE` aus `components/workAreaRaster.ts`, 450 px wie in Player und Stage-Timer –
     keine eigene Zahl) und eigenen Grenzen der Stufen (`grenzen` an `WorkArea`):
     `stage-timer/layout.ts` (Player: `video-player/layout.ts`), ihre Knöpfe wie im
     Player (Symbole, Name im `aria-label`): `stage-timer/Buehne.tsx`; für
     ein Feld mit Kacheln nach Platz (`repeat(auto-fill, minmax(…, 1fr))`), Suche, die beim
     Scrollen stehen bleibt, Dateien ins ganze Feld ziehen (`Pane` mit `ablage` aus
     `lib/useDateiAblage.ts`; ein Ziel im Feld, das selbst annimmt, ruft `preventDefault()` und
     lässt das Ereignis weiterlaufen) und einer Auftragsliste als Fuß (`footer`, nur solange es
     Aufträge gibt): `video-player/Library.tsx`. Ein ganzes Feld, das nur manchmal da ist (die
     Aufträge des Video-Generators): als letztes Kind der `WorkArea` und ein Raster ohne seinen
     Bereich, solange es fehlt (`vgenRaster` in `video-generator/layout.ts`); ein Bild über
     Bedienelementen in einem Rahmen, der nur schrumpft (`video-generator/Rahmen.tsx`, wie die
     Bühne des Players); ein Feld, das nur eine Vorschau zeigt und mit ihr die ganze Höhe füllt
     (Testbild): `Pane` mit `scroll={false}`, darin ein Rahmen `flex-1 min-h-0` mit
     `container-type: size` und die Zeichenfläche per Container-Einheiten – in der Stufe
     `schmal` bekommt der Rahmen das Seitenverhältnis als Höhe (`useStufe`), sonst wäre er 0 hoch
     (`test-patterns/PatternPreview.tsx`). Abnahme nach `e2e/player-layout.mjs`,
     `e2e/video-generator-layout.mjs`, `e2e/testpattern.mjs` bzw. `e2e/timer-layout.mjs` (kein Scrollen bei 1024 × 600 –
     dort schwebt die Schublade, auch offen –, 1366 × 768 auch mit angehefteter Schublade,
     1920 × 1080; Wichtiges im Bild; schmal eine Spalte). Werkzeuge, die man wie ein Dokument
     liest (Listen, Formulare), scrollen weiter als Seite. Braucht ein solches Formular eine
     Vorschau, die beim Bearbeiten im Bild bleibt: zwei Spalten, die Spalte der Vorschau klebt
     (Muster `mini-manual/MiniManual.tsx`; deshalb entfiel W5). Vor einem Umbau auf `WorkArea`
     erst messen, ob das nicht schon genügt (`e2e/mini-manual-layout.mjs`). Eine klebende Spalte
     höchstens so hoch wie der sichtbare Bereich machen (`maxHeight` aus der gemessenen Höhe von
     `tool-main`, `useElementSize` – nicht aus `100vh`: die Leiste bricht bei 1024 × 600 um),
     Kopf und Umschalter `shrink-0`, nur das Blatt scrollt in sich; sonst sieht man mitten im
     Formular nur ihren Anfang, am Ende nur ihr Ende (B38). Eine Leiste über dem Formular
     (Auswahl des Kapitels) klebt mit `sticky top-0 z-10 -mx-4 bg-background` darüber – über
     die ganze Breite, mit Hintergrund, unter der schwebenden Schublade (z-30); die Spalte
     daneben klebt dann mit `top` = Höhe der Leiste.
   - **Bild-Ausgabe auf einen Monitor** (wie Testbild, Player, Timer): in der Leiste
     `useOutputTarget()` + `OutputControls` (`components/OutputControl.tsx`: Monitore und „Als
     Fenster“, Starten/Beenden, „Monitor wechseln“), im main `createOutputWindow()`
     (`services/windows/outputWindow.ts`: Vollbild oder Fenster, Taskleiste, keine Drosselung,
     zweimal Esc), auf der Ausgabe-Route `OutputCloseButton` – kein eigenes Fenster, kein eigener
     Esc-Handler im Renderer, kein dauerhaft sichtbarer Knopf. Das Ziel per `ausgabeZiel()`
     (`shared/ausgabe.ts`) im Handler prüfen.
   - **`aside`** = Schublade links: `PanelSection`s mit Symbol und `summary` (die wichtigsten Werte,
     auch zugeklappt sichtbar), in `PanelGroup`s in fester Reihenfolge (B35, Vorbild Video-Player
     und Stage-Timer; Liste `SCHUBLADEN_GRUPPEN`): `Auswahl` (Eigenschaften des gewählten Pads,
     Widgets oder Elements – nur solange etwas gewählt ist, ganz oben, offen; die Bedingung an
     den Aufruf schreiben, `{gewählt && <PanelSection …/>}`: Eine Komponente, die `null` gibt,
     zählt für `PanelGroup` als Kind, die Gruppe bliebe als leere Überschrift; Muster
     `JinglePlayer.tsx`, `OscControl.tsx`, `VideoGenerator.tsx`; Aktionen an der Auswahl wie
     Verschieben oder Entfernen ins „⋯“ des Felds) · `Inhalt` (was es zeigt, offen) · `Ablauf` (wie es läuft, offen) ·
     `Ausgaben` (`NdiSection` aus `components/NdiAusgabe.tsx`, `StreamSection`, `RemoteSection` –
     Namen wie die Schalter der Leiste, zugeklappt; Zustand für Leiste und Schublade per `useNdi`
     bzw. `useStream`, was je Werkzeug anders ist – Auflösungen, Ton – als Werte hinein) ·
     `Erweitert` (was man einmal einstellt, zugeklappt). Eine Auflösung (Breite × Höhe mit
     Vorgaben, „Vom Monitor“, „Aus LED-Wall“) immer als `AufloesungFeld`
     (`components/AufloesungFeld.tsx`; Grenzen, `gerade`, eigene Vorgaben als Werte), nie eigens
     gebaut. Leere Gruppen fallen weg;
     ob Überschrift oder Linie, wählt der Nutzer im Dialog – nie im Werkzeug nachbauen (eine
     Überschrift kostet 25 px). Die
     Grundwahl eines Werkzeugs (Timer oder Uhr, Modul der LED-Wand) gehört als Knopfgruppe
     (`Segmented` mit `label`, ab fünf Möglichkeiten `Select` an derselben Stelle) oben in die
     Arbeitsfläche, über die Kennzahlen bzw. die Vorschau – Muster „Timer oder Uhr“ im Stage-Timer.
     Braucht jede Möglichkeit mehr als ihren Namen (Modul: Pixelabstand und Art), große Knöpfe
     über zwei Zeilen im Raster der Kennzahlen (je Knopf genau über zweien), das gewählte in der
     Akzentfarbe gefüllt, vor dem Namen ein Auswahlkreis – ohne ihn sehen die übrigen Knöpfe aus
     wie Kennzahlen, die man nicht anklicken kann (Frage von Matthias bei B28) –, Einzelheiten im
     Tooltip: Muster `ModulWahl` in `led-wall/LedWall.tsx`. Prüflisten („Was fehlt noch“) sind keine Einstellungen: zuklappbare
     `PanelSection`s in der Arbeitsfläche, ab Werk zu, die Liste mit `max-h` in sich scrollend
     (`mini-manual/ui/Prueflisten.tsx`). Felder als `Field`/`Checkbox` mit `hint` – Erklärungen hinter
     dem ⓘ (`InfoTip`), keine Absätze unter jeder Option. Beschriftung und erster Satz des `hint`
     zeigt die Info-Zeile der Kopfzeile von selbst (B34, `lib/infoZeile.ts`); der erste Satz
     sagt also schon das Wichtigste und passt mit dem Namen in zwei Zeilen (bei 1366 px Breite
     rund 120 Zeichen, mehr endet mit „…“). **Jedes andere Bedienelement und jede Anzeige bekommt
     auch einen Satz** (Muster Video-Player und Stage-Timer): Knöpfe und Anzeigen als `data-info`
     (Name aus `aria-label`, sichtbarem Text oder `data-info-name`), `PanelSection`, `Menu`,
     `MenuItem`, `InfoTip` und die Möglichkeiten von `Segmented` als `info`, die Anzeige rechts in der
     `ToolBar` als `statusName`/`statusInfo` (steht darin ein Name, dazu `statusKuerzt`: Er endet mit „…“,
     statt die Leiste umzubrechen, B62); ein eigener Baustein mit `label`/`hint` legt beides als
     `data-info-name`/`data-info` an seine Hülle (Muster `components/ui/field.tsx`). Der Satz sagt,
     was passiert, bei einem Schalter auch, was der nächste Klick macht, an einem gesperrten Knopf,
     was vorher fehlt. Zwei Fallen: Was an einer Hülle steht, erbt alles darin, und zwar Name und Satz
     getrennt – ein Knopf darin braucht beides selbst. Und `data-info` an einer Komponente, die ihre
     Props nicht weiterreicht, verschwindet still (TypeScript meldet Attribute mit Bindestrich nicht).
     Beides findet ein Schritt in `e2e/info-zeile.mjs` mit `ohneSatz()`; `E2E_SAETZE=1` druckt alle
     Sätze zum Durchlesen. **Keine Aktionen** in die Schublade
     (Start, Import, Export, Ein/Aus) – die gehören in Leiste oder Arbeitsfläche. `ToolShell`
     regelt die Schublade für alle gleich: In schmalen Fenstern schwebt sie über der
     Arbeitsfläche, auch wenn sie angeheftet ist (Nadel ausgegraut), und ein Klick in die
     Arbeitsfläche schließt sie. Schmal heißt ohne `WorkArea` unter 1100 px; mit `WorkArea`
     meldet diese ihre Grenze `mittel` an `ToolShell` (`MittelMelden`), und die Schublade schwebt,
     sobald die Arbeitsfläche neben ihr darunter fiele (`schwebtUnter`, B23: Schublade + Grenze,
     bei 360 + 760 also unter 1120 px). Das Raster eines Werkzeugs rechnet angeheftet also nie
     mit weniger als `mittel` – eine Stufe `schmal` neben der angehefteten Schublade gibt es
     nicht. Nichts davon im Werkzeug nachbauen, auch die Grenze nicht weiterreichen.
   - Reihenfolge der Abschnitte in der Schublade: Gruppen per `PanelGroup` (B35, Entwurf
     `docs/PLAN-EINSTELLUNGEN.md`) – Auswahl, Inhalt, Ablauf, Ausgaben, Erweitert; die Ausgaben
     mit den gemeinsamen Bausteinen (`NdiAusgabe`, `AufloesungFeld`) und dem Namen des Schalters
     in der Leiste (der Ton des Testbilds heißt „Ton“ wie sein Schalter). Kein Abschnitt steht
     außerhalb einer Gruppe. Neues Werkzeug mit Schublade: Eintrag in `SCHUBLADEN` von
     `e2e/schublade-gruppen.mjs` (Gruppen und Abschnitte ab Werk) und seinen Namen in `NAMEN`.
     Eine Verbindung (IP, Port) gehört nach „Erweitert“, zugeklappt. Bedient ein Werkzeug nur ein
     Gerät und kann ohne Verbindung nichts, wird es besser ein kleines Werkzeug mit der Verbindung
     oben (NovaStar seit W4, siehe unten bei `nurApp`).
   - **Gespeicherte Stände** (Vorlagen, Presets, Jobs) nie als Abschnitt mit Knöpfen in der
     Schublade, sondern als Menü „Vorlagen ▾“ in der Leiste: `VorlagenMenu` aus
     `components/VorlagenMenu.tsx` mit `vorlagen` (`id`, `name`, `info`, `title`), `onLaden`,
     `onLoeschen` (fragt selbst nach) und `speichern` (`label`, `vorschlag` für den Namensdialog,
     `disabled`, `onSpeichern(name)` – ein vorhandener Name wird überschrieben, der Dialog warnt
     vorher). Laden mit Rückfrage, wenn etwas verloren ginge (Muster `led-wall/Vorlagen.tsx`).
     Löschen einzelner Einträge in einem Menü: `MenuItem` mit `aktion` (`components/ui/menu.tsx`).
   - Was die ganze App betrifft, gehört ins App-Menü (`components/app/AppMenu.tsx`, Dialog
     `EinstellungenDialog.tsx`), nie ins Werkzeug. Braucht das Werkzeug den Wert zum Verständnis
     (Encoder im Konverter), zeigt es ihn nur an: `EinstellungenVerweis` aus
     `components/app/EinstellungenVerweis.tsx` (Wert und „Ändern …“); von anderer Stelle öffnet
     `oeffneEinstellungen(reiter)` (`components/app/einstellungenOeffnen.ts`) den Dialog im
     richtigen Bereich. Die Kopfleiste (`ToolHost`) baut das Werkzeug nicht selbst.
   - **Kleines Werkzeug** (Rechner ohne Ausgabe und Schublade): in `SMALL_TOOLS`
     (`src/shared/toolWindows.ts`) eintragen – es öffnet sich dann immer im eigenen Fenster, die
     Höhe folgt dem Inhalt. Breite `ONE_COLUMN`; zwei Bereiche, die einspaltig höher als ~800 px
     wären, `TWO_COLUMNS` (stehen dann nebeneinander). Bausteine aus `tools/_calc/ui`:
     `CalcPage` (`note` nur für Sicherheitshinweise), `SectionCard` mit EINER kurzen `desc`-Zeile
     (zwei Fragen: zuklappbare `FoldCard`s wie in der Stromlast, dem Pilot des neuen Aufbaus –
     Antwort als `summary` und als erste Zeile der Karte, die zweite `defaultOpen="nebeneinander"`),
     Formeln/Hintergrund/Beispiel als `hint` (ⓘ) an Karte, Feld oder Ergebnis – keine Absätze;
     Zeilen aus `FieldRow` (Beschriftung links, beliebiges Element rechts; ein Zahlenfeld unter
     einer Beschriftung mit Wert daneben: `NumInput`, Muster `ZahlBlock` im Curving-Rechner): `NumField` (umrandet
     selbst rot und mit `aria-invalid`, was `parseNum` nicht liest – leer ist nie ein Fehler;
     dazu `invalid` für Werte, die lesbar, aber nicht rechenbar sind, z. B. Gain 0 – das sagt der
     Rechenkern; `signed` für Felder mit negativen Werten, sonst fehlt am iPhone das Minus;
     `digits` für Eingaben nur aus Ziffern (Zifferntastatur); `parse` für eine eigene
     Schreibweise wie den Timecode, sonst wäre jeder gültige Wert rot; rechnet ein Feld leer mit
     einer Vorgabe, steht sie als `placeholder` darin und das Feld liest mit `parseOptional`),
     `SelectField`, `ChoiceField` (Knopfgruppe – bis vier kurze Möglichkeiten immer so statt
     einer Liste; `wrap` für mehr, die man im Betrieb oft umschaltet), `RangeField` (Schieber mit
     Wert, darunter z. B. `QuickPick` als Schnellwahl); Ergebnisse als `Readout` (mehrere in
     `ReadoutGrid` = Kacheln, zweite Einheit per `sub`; eine Bewertung wie „ausreichend“ mit
     `tone` – `success`, `warning` oder `danger`: Farbe und Symbol aus `STATUS`, nie ✓, ✗ oder ⚠
     im Text), Warnungen als `Alert` mit `title` und Symbol aus `STATUS`; hervorgehoben (`accent`)
     ist je Karte nur die Antwort auf ihre Frage, `big` nur mit `accent`; Felder, die sich
     gegenseitig berechnen, über `useLinkedFields` (nie eigene bind-Funktionen). **Gerechnet wird
     im Rechenkern** `math.ts` neben der Komponente, mit `math.test.ts` (Vorbild
     `tools/rigging/math.ts`): Zahlen hinein, Zahlen oder `null` heraus, Entscheidungen wie
     Warnstufen inklusive – auch `invalid`, die Eingaben, mit denen er nicht rechnet (nie still
     einen Ersatzwert nehmen); die Komponente liest nur Text (`parseNum`), reicht `invalid` an die
     Felder weiter und zeigt an (`fmt`, `trimNum`) – keine Formel in der `.tsx`. Ein Feld, das an
     einen Store gebunden ist, als `NumberField` in einem `FieldRow` (übernimmt erst bei Enter oder
     Verlassen; `NumField` begrenzte schon beim Tippen). Läuft das Werkzeug (misst, spielt):
     `RunButton` für Start und Stopp, `useWakeLock(läuft)` hält den Handy-Bildschirm an, und in
     `SMALL_TOOLS` `background: true` (Fenster ohne Hintergrund-Drosselung). Zahlen mit Komma
     (`trimNum` in Felder, `fmt` in Ergebnisse – `fmt` setzt Tausenderpunkte, die `parseNum`
     nicht zurückliest: ein berechnetes Feld damit wäre rot), keine hart kodierten Farben (auch
     nicht im SVG: `fill-primary`). Die id in `SMALL` (und ggf. `TWO_COLUMNS`) in
     `e2e/layout.mjs` aufnehmen – geprüft werden Höhe, 320 px ohne Querscrollen, Kompaktmodus
     und dass ab Werk kein Feld als Fehleingabe markiert ist. Es läuft auch in der Handy-PWA:
     Skill `rechner-pwa` (kein `api`, keine Einstellungen, keine Toasts; Ton und Tastaturen am
     Handy). Braucht es den main (liest den Rechner aus, steuert ein Gerät), bekommt es
     `nurApp: true` in `SMALL_TOOLS` und fehlt in der PWA – Vorbild `tools/show-check/` (lädt
     beim Öffnen über `api`, die Zeilen kommen später: im E2E vor `assertFits` auf sie warten wie
     `openSmall` in `e2e/layout.mjs`). **Steuert es ein Gerät**, Vorbild `tools/novastar/` (W4):
     Die Verbindung lebt im main und überdauert das Fenster; `background: true`, damit eine Rampe
     verdeckt nicht stockt. Oben eine Karte „Verbindung“ (Felder und „Verbinden“, auch per Enter;
     verbunden eine Zeile mit Adresse und „Trennen“, so hoch wie eine zugeklappte Karte),
     darunter die Bedienung, ohne Verbindung gesperrt (`Slider` und `QuickPick` haben
     `disabled`). Zustandsknöpfe mit `aria-pressed`, `destructive` nur, solange es auf dem Gerät
     wirkt. Adresse und Einstellungen in einem eigenen Store (`tools/novastar/store.ts` mit
     Prüfung beim Laden). Eine Übergabe aus einem anderen Werkzeug (Netzwerk-Scanner → IP) geht
     NICHT über `lib/handoff.ts` – der gilt nur im selben Fenster –, sondern: in den Store
     schreiben, `flushStore(store)`, `api.openToolWindow(id)`; ein schon offenes Fenster
     übernimmt per `syncAcrossWindows`, das Feld per `useDraft` erst, wenn es nicht fokussiert
     ist. Im E2E ein Schein-Gerät auf 127.0.0.1 (`scheinProzessor` in `e2e/layout.mjs`) und die
     Bytes je Befehl prüfen. Höhe messen, nicht schätzen: Auf einem Laptop mit 552 px
     Arbeitsfläche bleiben dem Inhalt 513 px – NovaStar passt verbunden (509 mit Kopfzeile)
     erst, nachdem Abstände, Knopfhöhe und eine Linie gefallen waren.
   - Bausteine aus `components/ui`, Eingabefelder mit Puffer (`useDraft`, `TextField`,
     `NumberField`; für Inhalte, die leer sein dürfen und eine Vorschau live mitziehen sollen,
     `TextArea`/`LiveInput` aus `components/ui/textarea`), Auswahllisten nur als `<Select>` (Größe `sm` in Leisten, `xs` in dichten
     Zeilen – nie ein rohes `<select>` mit eigenen Klassen), Farben nur über Tailwind-Tokens
     (`primary`, `border` …; Rot ist „live“). Ein leeres Werkzeug ist kein Fehler: Der
     Leerzustand sagt, was zu tun ist, und ist nie rot; was ohne Inhalt nichts tun kann, ist
     gesperrt (Video-Generator: Der Hinweis `empty` des Plans sperrt „Video erzeugen“, angezeigt
     wird er nicht – B5).
     Seiten oder Ansichten eines Werkzeugs: `Reiter` aus `components/ui/reiter`.
     Tastenkürzel für das ganze Werkzeug: rein prüfen (Muster `atem-control/tastatur.ts`), nie in
     Textfeldern, den Fokus nach Mausklicks abgeben (Skill `review-checkliste`, Fenster). Die App
     hat kein Programm-Menü (Electrons Standardmenü ist entfernt, seine Kürzel schlossen
     Ausgaben) – Kürzel also immer selbst auswerten, nie über Menü-Rollen. Jedes steht in
     `lib/kuerzel.ts` (Bereich „Tastenkürzel“ im Einstellungs-Dialog); ⓘ, Menüs (`tastenText`) und
     Schublade (`KuerzelListe`) lesen dort. `kuerzel.test.ts` ist rot, wenn ein Werkzeug auf Tasten hört
     und dort fehlt. Der Bereich ist bei 1024 × 600 fast voll (`e2e/layout.mjs`): kurz fassen.
     Läuft etwas nur im Fenster (Ton wie Testton und Jingle), mit `useAktivMelden(key, an, stopp)`
     (`@renderer/lib/aktivMelden`; `stopp` per `useCallback`, „Jetzt live“ am Startbildschirm ruft es)
     melden – sonst nennt die Rückfrage beim Beenden es nicht, und
     der Rechner schläft dabei ein (das Wachhalten liest dieselbe Liste, `energie/wachBedarf.ts`);
     neue Kennung in `RENDERER_AKTIV` (`main/services/beenden/laufendText.ts`) und im Typ
     `AktivKennung`. Der Hook braucht kein `api`: Den Weg nach main setzt `main.tsx`
     (`setAktivMelder`), in der PWA bleibt er still. Ton erzeugen nur über den Kern in
     `tools/_tone` (`useToneEngine`), nie eine zweite Engine. Was main kennt
     (Ausgabefenster, Aufträge, Fernsteuerung, Uploads vom Handy), sammelt `laufend.ts` selbst –
     ein neuer Dienst im main, der läuft, bekommt dort ein Feld in `LaufendStand`, eine Verbindung zu
     einem Gerät eines unter `verbindungen` (meldet sie kein Ende, nur befristet: `ebenNoch`).
     Geht etwas hinaus (Bild auf einem Monitor, NDI, Stream, Ton), bekommt es dazu eine Kennung in
     `LIVE_KENNUNGEN` (`shared/live.ts`) und einen Eintrag in `WEGE` (`main/services/live/jetztLive.ts`:
     Name, Ziel, was läuft, Beenden – der Compiler verlangt ihn); wer den Wechsel meldet, ruft
     `liveAbgleich()`.
     Fertige Dateien an den Player: `inDenPlayer(path)` aus `@renderer/lib/inDenPlayer`.
     Listen mit Reihenfolge: `useSortable` + `Griff` aus `components/ui/sortable` (Ziehen nur
     am Griff, damit Text in den Feldern markierbar bleibt), umsortiert über Kennungen
     (`zieheNach`); die Pfeil-Knöpfe bleiben für die Tastatur. Eine Liste in einer Liste bekommt
     ihre eigene Instanz.
     ✕ oder Papierkorb ohne Rückfrage, und der nächste Eintrag rückt nach:
     `onClick={() => ohneDoppelklick(() => …)}` aus `@renderer/lib/doppelklick` – kommt die
     Reihenfolge auch aus main oder vom Handy, `useLoeschSperre(folge)`. Dazu eine Zeile `liste(…)`
     in `e2e/doppelklick.mjs` (B43). Verschwindet nur ein Knopf („Abbrechen“) und sitzt daneben ein
     anderer: `invisible` statt weg, sonst trifft der zweite Klick den Nachbarn (B45).
     Start und Stopp an derselben Stelle: `const sperre = useWechselSperre(läuft)` und beide als
     `onClick={() => sperre(start)}`, sonst nimmt der Doppelklick den Start zurück (B46);
     `OutputControls` bringt das mit. Dazu ein Schritt „Leiste, …“ in `e2e/doppelklick.mjs`.
     Texte deutsch.
5. **Speichern – vier Orte, nie ein eigener localStorage-Parser:**
   - Einstellungen, die main braucht (Pfade, Geräte): `settings.json` über `useSettings(sel)` und
     `updateSettings(patch)`; neues Feld in `AppSettings` und `DEFAULT_SETTINGS` (`shared/types.ts`),
     immer nur geänderte Felder patchen.
   - Arbeitsdaten des Werkzeugs: zustand-Store mit `persist`, `storage: debouncedStorage()`,
     `version`, `migrate`, `partialize` und `syncAcrossWindows(store)` (Muster
     `tools/media-info/store.ts`). Keine Vorschaubilder oder abgeleiteten Daten speichern.
   - Bedien-Kleinigkeiten: `usePersistentState(key, vorgabe, codec)`.
   - Dateien des Nutzers (Planung zum Weitergeben/Ablegen): Abschnitt in der Projektdatei
     `.mottul` mit Datei-Menü in der Leiste → Skill `projektdatei`.
6. **Braucht das Werkzeug main?** → Skill `ipc-kanal`.
   - **Browser-Berechtigung** (Mikrofon, …): Die App verweigert sie allen Seiten
     (`main/services/windows/windowPolicy.ts`). Freigabe nur je Route und so eng wie möglich –
     der RTA bekommt nur Ton, nur auf `#/tool/rta` (`MIC_ROUTES`); Unit-Test dazu und ein Schritt
     im E2E `security` (hier erlaubt, anderswo weiter gesperrt). Doku: `docs/SICHERHEIT.md`,
     macOS-Hinweistext in `electron-builder.yml` (`extendInfo`). Im Browser (PWA) fragt das
     Gerät selbst, nur über HTTPS.
   - **Drucken und PDF:** HTML-String rein bauen (alles escapen), in der Leiste `PrintButton`, bei
     Klick `PrintDialog` (`components/PrintDialog.tsx`) mit `auftrag={{ html, name, page }}` und den
     Optionen des Werkzeugs als `optionen` – kein eigener Export-Knopf, keine PDF-Optionen in Leiste
     oder Schublade. `page` = `{ pageSize: 'A4' | 'A5', landscape, footer, onePage }`. Das PDF
     entsteht im main über eine temporäre Datei in einer gesperrten Partition (`services/pdf/htmlToPdf.ts`): keine externen Schriften, Bilder
     oder Stylesheets, sie werden nicht geladen. Bilder als `data:` einbetten oder als Foto der
     Projektdatei (`fotoUrl(hash)` aus `shared/fotos.ts`, der main setzt es ein). Fotos einfügen
     über `api.fotos.pick()`, nie als Bytes in einen Store (Skill `projektdatei`). Eine
     **Vorschau** derselben Seite im Werkzeug: Shadow DOM statt iframe (eigene Styles, die
     App-CSP gilt weiter), verkleinert per `zoom` auf die Breite – Muster
     `tools/mini-manual/ui/Vorschau.tsx`. Seitenbauer rein halten (Vorbild
     `tools/mini-manual/seiten.ts`, getestet ohne Electron).
   - **Zeichnen auf Canvas:** Farben aus den Design-Tokens lesen, nie fest (Muster `readTheme`
     in `tools/rta/draw.ts`: CSS-Variablen „H S% L%“ -> `hsl(…)`, neu bei Änderungen an
     `class`/`style` von `<html>`). Farbskalen über Akzent und Schrift, nicht über
     Warnung/Gefahr – die sind wie viele Akzentfarben gelb bzw. rot (das Spektrogramm war
     sonst einfarbig). Messen per Timer, Zeichnen per `requestAnimationFrame` (über Refs, React
     nur ~5× je Sekunde): Verdeckte und minimierte Fenster bekommen keine Bilder, im Bildtakt
     stünde die Messung dann still. Ein Werkzeug, das laufend misst oder spielt, bekommt in
     `SMALL_TOOLS` `background: true` (Fenster ohne Hintergrund-Drosselung).
7. **Optional:** Aktivitätsanzeige auf dem Startbildschirm in `launcher/useToolActivity.ts`;
   Kundenansicht über `useKiosk()` (`launcher/kiosk.tsx`), wenn Teile ausgeblendet werden müssen.
8. **Doku:** Abschnitt in `docs/WERKZEUGE.md` (passende Kategorie), Eintrag im README-Überblick,
   erledigten Punkt aus dem Gesamtplan `docs/PLAN.md` streichen (Teil G oder sein Paket);
   Fernsteuerung → `docs/FERNSTEUERUNG.md`. Gibt es einen Entwurf `docs/PLAN-*.md` dazu, nach der
   Umsetzung nach WERKZEUGE überführen und löschen.
9. **Abschluss:** `/abschluss-check`; für das neue Werkzeug ein E2E-Skript `e2e/<id>.mjs` nach dem Vorbild von `e2e/smoke.mjs` anlegen (`launchApp` aus `e2e/harness.mjs`). Rechenkern vorher mit Labortests auf synthetischen Signalen absichern (Vorbild `tools/rta/*.test.ts` mit `testSignals.ts`: nachgebauter Web-Audio-Analysator).
