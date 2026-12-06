# Entwurf: Betrachtungsabstand und Schrift (G1)

**Entwurf zum Rechner „Betrachtungsabstand & Schrift“** – Fragen aus dem Einsatz, Rechnung mit
Beispielwerten, Bedienung, offene Fragen. **Wann er drankommt, steht im
[Gesamtplan](PLAN.md#übersicht-und-reihenfolge)**: Etappe 1, gleich nach R1 (vorgezogen am
6. Dezember 2026, Entscheidung 13). Nach der Umsetzung geht der Inhalt nach
[WERKZEUGE.md](WERKZEUGE.md) über, dieser Entwurf wird gelöscht.

**Status:** Entwurf vom 6. Dezember 2026, Skizze im Chat gezeigt. Vier der fünf
[offenen Fragen](#offene-fragen) sind am selben Tag entschieden, offen ist nur der Name.

- [Wozu](#wozu)
- [Festlegungen](#festlegungen)
- [Rechnung](#rechnung) – [Beispielwerte](#beispielwerte), [Grenzen](#grenzen)
- [Bedienung](#bedienung)
- [Umsetzung im Code](#umsetzung-im-code)
- [Stolpersteine](#stolpersteine)
- [Abnahme](#abnahme)
- [Offene Fragen](#offene-fragen) · [Später möglich](#später-möglich)

## Wozu

Zwei Fragen, die vor und in jeder Show mit LED-Wand oder Beamer kommen:

1. **Ab welchem Abstand sieht man keine Pixel mehr?** Für die Wahl des Moduls (2,06 mm, 2,6 mm,
   3,9 mm) und für die erste Reihe: Wo sitzen die Gäste, ohne dass das Bild „gerastert“ wirkt?
2. **Wie groß muss die Schrift sein?** Für Folien von Referenten, Bauchbinden, Agenda und
   Sponsorenlogos: Ist „Programm 18:30“ in der letzten Reihe lesbar – und wie viele Punkte sind
   das in PowerPoint, wenn die Folie die ganze Wand füllt?

Beides ist am Handy gefragt (Begehung, Telefonat mit dem Kunden) und am Rechner beim Vorbereiten
der Folien. Daher ein kleines Werkzeug nach Muster 2, in App und PWA.

## Festlegungen

Vorschläge, gültig nach Bestätigung (siehe [Offene Fragen](#offene-fragen)):

- **Name** „Betrachtungsabstand & Schrift“, Tool-id `viewing-distance`, Kategorie „Bild &
  Projektion“ (wie Projektionsverhältnis und Curving-Rechner). Beschreibung (höchstens 50
  Zeichen): „Pixel sichtbar ab, Schriftgröße für die Wand“.
- **Kleines Werkzeug** im eigenen Fenster, Eintrag in `SMALL_TOOLS` mit zwei Spalten wie die
  Stromlast (im breiten Fenster beide Karten nebeneinander); in der PWA (Liste `src/pwa/tools.ts`)
  und in „Was ist neu“ (`src/pwa/neuigkeiten.ts`).
- **Zwei Karten** nach dem Vorbild Stromlast: „Abstand“ und „Schrift“, je mit der Antwort oben.
- **Kein neues Wissen über Module:** Pixelabstand und Modulbreite kommen aus den Daten des
  LED-Wall-Konfigurators (`MODULES`, `MODULE_W` in `led-wall/data.ts`) – so macht es der
  Curving-Rechner auch. Keine Übergabe vom Konfigurator, bis V1 den Übergabe-Speicher
  verallgemeinert (wie bei G14 entschieden).

## Rechnung

Alles im Rechenkern `math.ts` im neuen Ordner `tools/viewing-distance/` (mit `math.test.ts`): Zahlen
hinein, Zahlen oder `null` heraus.

**Pixelabstand** p (mm): bei der LED-Wand aus dem Modul oder von Hand; bei der Leinwand aus
Bildbreite B und Auflösung N: p = B ÷ N (4 m bei 1920 px: 2,08 mm).

**Abstand** – zwei Antworten, weil es zwei übliche Maße gibt:

- **Bild wirkt geschlossen ab** d₁ = p × k, mit k = 1, 1,5 oder 2 m/mm (Knopfgruppe, Vorgabe
  1). Die Faustregel der LED-Branche ist „1 m je Millimeter Pixelabstand“; Matthias empfindet
  das als zu knapp (6. Dezember 2026), daher die Wahl. Bei k = 1 erscheint ein Pixel unter etwa
  3,4 Bogenminuten, bei 1,5 unter 2,3′, bei 2 unter 1,7′.
- **Keine Pixel mehr zu sehen ab** d₂ = p ÷ tan(1′) ≈ p × 3,44 m/mm. Ab hier trennt auch ein
  scharfes Auge (Sehschärfe 1,0: eine Bogenminute) zwei Pixel nicht mehr.

**Schrift** – Höhe der Großbuchstaben (Versalhöhe) h für den hintersten Platz im Abstand d, damit
ein Buchstabe unter dem Winkel α erscheint: h = 2 · d · tan(α ÷ 2).

| Lesbar | α | h je Meter Abstand | Gedacht für |
| ------ | - | ------------------ | ----------- |
| knapp | 10′ | 2,9 mm | einzelne Wörter, wer genau hinschaut |
| gut | 20′ | 5,8 mm | Folien, Bauchbinden (Vorgabe) |
| entspannt | 30′ | 8,7 mm | lange Texte, ältere Gäste, schräge Plätze |

Daraus:

- **In Pixeln der Wand:** h ÷ p.
- **Schriftgröße auf der Wand** (px): Versalhöhe ÷ 0,7 – bei Arial und Helvetica sind die
  Großbuchstaben etwa 0,72 der Schriftgröße, bei schmaleren Schriften weniger (Stolperstein).
- **In PowerPoint**, wenn die Folie (16:9) die ganze Breite der Wand füllt: Eine Folie ist
  960 pt breit (13,333 Zoll × 72), also pt = Schriftgröße in px × 960 ÷ Pixel in der Breite der
  Wand. Ohne Breite der Wand keine Punkte, nur Millimeter und Pixel.
- **Pixel in der Breite** (Karte „Abstand“): B ÷ p, gerundet; bei einem bekannten Modul dazu die
  Zahl der Module (B ÷ `MODULE_W`).

### Beispielwerte

Werden die Tests des Rechenkerns:

| Fall | p | Bild geschlossen ab (k = 1 · 1,5 · 2) | Keine Pixel ab |
| ---- | - | ------------------------------------- | -------------- |
| 496-2,0 | 2,06 mm | 2,1 · 3,1 · 4,1 m | 7,1 m |
| uS2+ | 2,6 mm | 2,6 · 3,9 · 5,2 m | 8,9 m |
| rX3ioBF | 3,906 mm | 3,9 · 5,9 · 7,8 m | 13,4 m |
| Leinwand 4 m, 1920 px | 2,08 mm | 2,1 · 3,1 · 4,2 m | 7,2 m |

Schrift, hinterster Platz 20 m, uS2+, Wand 6 m breit (2308 px, 12 Module):

| Lesbar | Versalhöhe | Pixel der Wand | Schriftgröße auf der Wand | PowerPoint (Folie auf der ganzen Wand) |
| ------ | ---------- | -------------- | ------------------------- | -------------------------------------- |
| knapp | 58 mm | 22 px | 32 px | 13 pt |
| gut | 116 mm | 45 px | 64 px | 27 pt |
| entspannt | 175 mm | 67 px | 96 px | 40 pt |

### Grenzen

Was nicht passt, ist rot und ergibt kein Ergebnis (Regel aller Rechner): Pixelabstand 0,5 bis
40 mm, Breite 0,1 bis 100 m, Auflösung 320 bis 16 384 px, Abstand 0,5 bis 300 m. Hat die
Versalhöhe weniger als 10 Pixel der Wand, steht unter der Antwort ein `Alert`: zu wenige Pixel
für saubere Buchstaben – größer schreiben oder ein feineres Modul (ein Großbuchstabe braucht
etwa 7 Pixel, damit er sich überhaupt formt; mit Kantenglättung eher 10).

## Bedienung

Nach Muster 2, Vorbild `tools/power-load/PowerLoad.tsx` (Bausteine aus `tools/_calc/ui.tsx`).

- **Karte „Abstand“** (oben, ab Werk offen): Antwort „Bild wirkt geschlossen ab 2,6 m“, darunter
  klein „keine Pixel mehr zu sehen ab 8,9 m“. Felder: Knopfgruppe LED-Wand | Leinwand,
  Knopfgruppe „Faustregel“ 1 · 1,5 · 2 m je mm; bei
  LED-Wand Knopfgruppe der Module (496-2,0 · uS2+ · rX3ioBF · eigenes) und „Pixelabstand“ (nur bei
  „eigenes“ frei, sonst aus dem Modul); bei Leinwand Knopfgruppe der Auflösung (1280 · 1920 ·
  3840 · eigene) statt des Moduls. Dazu „Breite der Wand“ bzw. „Breite des Bildes“. Ablesung:
  Pixel in der Breite, Module.
- **Karte „Schrift“** (zuklappbar, `defaultOpen="nebeneinander"`: am Handy zu, im breiten
  Fenster offen): Antwort „Großbuchstaben mindestens 116 mm hoch“, darunter klein „45 Pixel der
  Wand · Folie auf der ganzen Wand: 27 pt“. Zugeklappt: „116 mm · 27 pt“. Felder: „Hinterster
  Platz“ (m), Knopfgruppe „Lesbar“ knapp | gut | entspannt. Ablesung: Schriftgröße auf der Wand
  (px).
- **ⓘ:** bei der Antwort „Abstand“ die beiden Maße (Faustregel; eine Bogenminute), bei „Lesbar“
  die drei Winkel und wofür, bei „PowerPoint“ die Annahme (16:9, Folie füllt die Breite).
- **Gemerkt** per `useCalcFields`, mit „Zurücksetzen“ (K4).

Die Skizze vom 6. Dezember 2026 hatte in der Karte „Schrift“ noch „Zeilen übereinander“ – das
braucht die Höhe der Wand, die der Rechner nicht kennt, und fällt weg.

## Umsetzung im Code

Skill `neues-werkzeug` (Ordner, `ToolModule`, Registrierung) und Skill `rechner-pwa` (kein
`api`, keine Einstellungen, kein Toast; Tailwind-Klassen nur aus `src/pwa/build/sources.ts`).

- `math.ts` mit `pixelabstand`, `abstand` (d₁ je Faktor, d₂), `schrift` (h, px, Schriftgröße, pt) und den
  Grenzen; `math.test.ts` mit den [Beispielwerten](#beispielwerte) und den Grenzen.
- Komponente mit `CalcPage`, `FoldCard`, `ChoiceField`, `NumField`, `Readout`; Zahlen mit Komma.
- Eintrag in `SMALL_TOOLS` (`shared/toolWindows.ts`), `src/pwa/tools.ts`, `tools/registry.ts`,
  Stichworte der Suche (betrachtungsabstand, sehabstand, pixelpitch, schriftgröße, lesbarkeit,
  versalhöhe, powerpoint …).
- Doku: Abschnitt in `docs/WERKZEUGE.md` unter „Bild & Projektion“, README-Überblick, Zahl der
  Werkzeuge in README und WERKZEUGE (E6), Eintrag in „Was ist neu“.

## Stolpersteine

- **Die Faustregeln sind Faustregeln.** „1 m je mm“ und die Winkel der Lesbarkeit sind übliche
  Werte, keine Norm; das ⓘ sagt, worauf die Zahl beruht, damit niemand sie für eine Garantie hält.
- **Schriftart:** Der Faktor 0,7 gilt für Arial und Helvetica. Schmale oder dünne Schriften
  brauchen mehr; Kontrast und Helligkeit der Wand rechnet der Rechner nicht.
- **PowerPoint-Punkte** gelten nur, wenn die Folie die ganze Breite füllt. Läuft sie in 1920 ×
  1080 auf eine Wand mit anderem Seitenverhältnis (eingepasst mit Rand), stimmt die Zahl nicht –
  das ⓘ sagt es.
- **PWA:** Der Import aus `led-wall/data.ts` ist erlaubt (der Curving-Rechner tut es), aber nichts,
  was `api` oder Einstellungen zieht – der PWA-Build bricht sonst ab.
- **Leinwand:** Der Pixelabstand einer Projektion ist kein Raster wie bei LED (Beamer zeigen
  weichere Kanten); „keine Pixel mehr zu sehen“ ist dort eher zu streng. Das ⓘ sagt es.

## Abnahme

- `math.test.ts`: alle Beispielwerte, die Grenzen, `null` bei fehlenden Feldern.
- E2E (`e2e/layout.mjs`, wie „Stromlast (Pilot Muster 2)“): in der PWA bei 393 × 710 passt die
  Seite ohne Scrollen, „Schrift“ ist zugeklappt und zeigt „116 mm · 27 pt“; im breiten Fenster
  stehen beide Karten nebeneinander.
- Am Gerät (Abnahmen im Gesamtplan): am Handy die Seite ohne Scrollen, in „Hinterster Platz“
  tippen – bleibt die Antwort über der Tastatur? An einer echten Wand: Stimmt „Bild wirkt
  geschlossen ab“ mit dem Eindruck überein, ist Text in der empfohlenen Größe aus der letzten
  Reihe lesbar?

## Offene Fragen

Entschieden am 6. Dezember 2026:

1. **Winkel der Lesbarkeit** – so lassen: knapp 10′, gut 20′ (Vorgabe), entspannt 30′; vor dem
   Bau gegen eine Quelle aus der Beschilderung prüfen.
2. **„Bild wirkt geschlossen ab“** – nicht fest: Knopfgruppe 1 · 1,5 · 2 m je mm, Vorgabe 1
   („ich empfinde, dass die 1 m je 1 mm nicht ganz stimmen. Vielleicht fix die 1 m mit
   Faktorwahl (1,5 und 2)“).
3. **Leinwand** – ja, mit Knopfgruppe LED-Wand | Leinwand.
4. **Punkte** – nur PowerPoint 16:9; dazu die Schriftgröße in Pixeln der Wand.

Offen:

5. **Name:** „Betrachtungsabstand & Schrift“? (Vorschlag: ja.)

## Später möglich

- Übergabe der gewählten Wand aus dem LED-Wall-Konfigurator (nach V1).
- Höhe der Wand: wie viele Zeilen passen übereinander, Hochkant.
- Sitzplan: erster und letzter Platz zugleich, Winkel von der Seite.
