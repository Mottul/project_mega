# Entwurf: Einstellungen der Werkzeuge (B35)

**Entwurf zu Paket B35** – Bestandsaufnahme aller Schubladen, Befunde, eine feste Ordnung und die
Skizzen an Video-Player, Stage-Timer und LED-Wall-Konfigurator. **Was offen ist und wann es drankommt, steht im
[Gesamtplan](PLAN.md#b35--einstellungen-der-werkzeuge-aufräumen)**; die Fragen sind beantwortet
(„Entschieden“ unten), umgebaut wird je Werkzeug in der Reihenfolge am Ende. Stand: 10. Dezember
2026.

**Anlass** (Matthias, 10. Dezember 2026): Die globalen Einstellungen sind seit B7 und B9 ein Dialog
mit vier Bereichen. Die Einstellungen der Werkzeuge stehen weiter in ihrer Schublade
(`PanelSection`s in `ToolShell`), jedes Werkzeug mit eigener Auswahl, Reihenfolge und eigenen
Namen.

- [Messwerte](#messwerte)
- [Bestand je Werkzeug](#bestand-je-werkzeug)
- [Befunde über alle Werkzeuge](#befunde-über-alle-werkzeuge)
- [Vorschlag: eine Ordnung für alle Schubladen](#vorschlag-eine-ordnung-für-alle-schubladen)
- [Skizze: Video-Player und Stage-Timer](#skizze-video-player-und-stage-timer)
- [Skizze: LED-Wall-Konfigurator](#skizze-led-wall-konfigurator)
- [Entschieden](#entschieden)
- [Reihenfolge der Umsetzung](#reihenfolge-der-umsetzung)

## Messwerte

Gemessen am 10. Dezember 2026 in der gebauten App, frischer Benutzerordner (alle Abschnitte im
Zustand ab Werk), Fenster 1366 × 768, Schublade angeheftet. „Inhalt“ ist die Höhe des Inhalts der
Schublade, sichtbar sind 613 px (bei Werkzeugen mit Ausgabe-Leiste; ohne Leiste 666 px). Ein
zugeklappter Abschnitt ist 58 px hoch (mit Abstand 66 px).

| Werkzeug | Abschnitte | offen ab Werk | Inhalt | scrollt |
|---|---|---|---|---|
| Video-Player | 8 | 4 | 1290 px | 2,1-fach |
| Mini-Manual | 5 | 4 | 1950 px | 3,2-fach |
| Video-Generator | 4 | 4 | 1404 px | 2,3-fach |
| LED-Wall-Konfigurator | 6 (7 mit Vorlagen) | 2 | 914 px | 1,5-fach |
| Video-Konverter | 3 | 3 | 891 px | 1,5-fach |
| Stage-Timer | 6 | 2 | 744 px | 1,2-fach |
| Medien-Info | 2 | 2 | 732 px | 1,1-fach |
| Testbildgenerator | 4 | 2 | 722 px | 1,2-fach |
| OSC-Steuerung | 5 | 2 | 692 px | 1,1-fach |
| Jingle-Player, YouTube-Downloader, ATEM, NovaStar, Packliste | 2–3 | 1–2 | ≤ 666 px | nein |

Video-Player je Abschnitt: Wand 227, Bild einpassen 253, Import 251, Wiedergabe 219, die vier
zugeklappten je 58 px. Import zugeklappt: 1097 px. Stage-Timer: Anzeige 177, Ablauf und Farben 251,
die vier zugeklappten je 58 px. LED-Wall-Konfigurator: Modul 275, Wand 323; mit einem biegbaren
Modul (uS2+) kommt „Curving“ offen dazu (423 px), die Schublade hat dann 1349 px.

## Bestand je Werkzeug

Reihenfolge wie in der Schublade; „(zu)“ = ab Werk zugeklappt. Die drei gemeinsamen Bausteine
stehen in `components/`: **Fernsteuerung** (`RemoteSection`, Port und Adressen; Player, Jingle, OSC,
Timer), **Stream fürs Heimnetz** (`StreamSection`; Player, Timer) und NDI (bei der
Bestandsaufnahme im Player eine eigene `NdiSection`, im Timer ein zweites Panel; seit Schritt 2
`components/NdiAusgabe.tsx` für beide).

| Werkzeug | Abschnitte heute | Befund |
|---|---|---|
| Video-Player | Wand · Bild einpassen · Import · Wiedergabe · Idle-Bild (zu) · NDI (zu) · Stream fürs Heimnetz (zu) · Fernsteuerung (zu) | „Import“ (Encoder, gleichzeitige Importe, Lautheit) wird einmal eingestellt, steht aber offen an 3. Stelle; Encoder und „gleichzeitig“ gibt es auch im Video-Konverter; „Idle-Bild“ englisch, das Feld darin heißt „Wenn nichts läuft“; „Fernsteuerung“ heißt in der Leiste „Handy“. |
| Stage-Timer | Anzeige · Ablauf und Farben (nur als Timer) · Anzeige im Browser (zu) · NDI (zu) · Stream fürs Heimnetz (zu) · Fernsteuerung (zu) | Timer oder Uhr ist eine Liste mit zwei Möglichkeiten (Regel: bis vier als Knopfgruppe) und eigentlich der Modus der Show; „Anzeige im Browser“ hat einen Knopf „Starten“ (Aktion) und ist derselbe Server wie „Fernsteuerung“ (Schalter „Handy & Browser“ in der Leiste). |
| Testbildgenerator | Presets (zu) · Testbild · Auflösung & Anzeige · Testton (zu) | „Presets“ mit Speichern und Löschen (Aktionen; im LED-Wall-Konfigurator heißt das „Vorlagen“); Testbild und Auflösung mit eigenen Beschriftungen statt `Field` (kein ⓘ, kein Name in der Info-Zeile); Auflösung mit Vorgaben und „Vom Monitor“ eigens gebaut (wie Player und Video-Generator). |
| Jingle-Player | Pad · Set (zu) · Fernsteuerung (zu) | „Pad“ sind die Eigenschaften des gewählten Pads (Name, Farbe, Lautstärke, Modus) mit eigenen Beschriftungen statt `Field`; „Set“ verwaltet Bänke mit Löschen (Aktion). |
| OSC-Steuerung | Widget · Verbindung · NovaStar (LED) (zu) · OSC-Monitor (zu) · Fernsteuerung (zu) | „Widget“ sind die Eigenschaften des gewählten Widgets; „OSC-Monitor“ ist nur der Knopf „Öffnen“ eines Ausgabefensters (gehört in die Ausgabe-Leiste); „Verbindung“ (Host, Ports) wird einmal eingestellt. |
| Video-Generator | Ausgabe · Vorgaben · Ton & Musik · Auswahl (nur mit Auswahl) | „Auswahl“ sind Eigenschaften der gewählten Clips mit Aktionen (Nach vorn, Nach hinten, Entfernen); „Ton & Musik“ bearbeitet die Musikliste (Hinzufügen, Reihenfolge) – Inhalt, keine Einstellung; Ausgabe-Auflösung eigens gebaut. |
| Video-Konverter | Format & Qualität · Bild & Ton · Verarbeitung | Reihenfolge passt; „Verarbeitung“ (Encoder, gleichzeitige Konvertierungen) wie „Import“ im Player. |
| LED-Wall-Konfigurator | Vorlagen (zu) · Projekt (zu) · Modul · Wand · Curving (nur biegbare Module) · Prozessor (zu) · Strom (zu) | „Vorlagen“ mit Laden und Löschen (Aktionen); „Projekt“ (Name, Kunde) gehört zur Projektdatei; sonst eine gute Ordnung vom Modul zur Wand. |
| Medien-Info | Prüfprofil · Kopieren & Export | „Kopieren & Export“ besteht nur aus Aktionen (Steckbrief, Kurzzeile, JSON und CSV). |
| Mini-Manual | Projekt · Kapitel · Ausgabe (zu) · Was fehlt noch · Vor dem Export | „Was fehlt noch“ und „Vor dem Export“ sind Prüflisten, keine Einstellungen – zusammen 3,2-fach scrollende Schublade. |
| YouTube-Downloader | Format · Zielordner · Anmeldung (zu) | „Anmeldung“ (Cookies aus dem Browser, cookies.txt) gilt für yt-dlp überhaupt. |
| Packliste | Projekt · Gespeicherte Jobs | „Gespeicherte Jobs“ mit Speichern, Laden, Löschen – Dateiverwaltung, die mit der Projektdatei überflüssig wird. |
| ATEM-Steuerung | Verbindung · Tastatur (zu) | passt. |
| NovaStar-Steuerung | Verbindung · Ausblenden | passt. |

Kleine Werkzeuge (Rechner, RTA, Testtongenerator, Show-Check) haben keine Schublade.

## Befunde über alle Werkzeuge

1. **Aktionen in der Schublade** (Regel aus CLAUDE.md: nie): Medien-Info „Kopieren & Export“,
   Stage-Timer „Anzeige im Browser“ (Starten), OSC „OSC-Monitor“ (Öffnen), Testbild „Presets“,
   LED-Wall „Vorlagen“, Packliste „Gespeicherte Jobs“, Jingle „Set“ (Bank löschen), Video-Generator
   „Auswahl“ (Nach vorn/hinten, Entfernen).
2. **Eigenschaften der Auswahl als Abschnitt:** Jingle „Pad“, OSC „Widget“, Video-Generator
   „Auswahl“ – keine Einstellungen des Werkzeugs, sondern des gewählten Elements.
3. **Doppelt:** Stage-Timer „Anzeige im Browser“ und „Fernsteuerung“ (ein Server); Encoder und
   „gleichzeitig“ in Player und Video-Konverter (eine Warteschlange, ein Konvertierungs-Kern);
   Auflösung mit Vorgaben in Player, Testbild und Video-Generator – drei eigene Umsetzungen; NDI in
   Player und Timer verschieden eingebaut.
4. **Eigene Beschriftungen statt `Field`:** Testbild, Jingle „Pad“, Teile des Video-Generators
   (nur `aria-label`). Dort fehlen ⓘ und der Name in der Info-Zeile (B34).
5. **Namen:** „Idle-Bild“, „Presets“, „Widget“, „Pad“, „Set“ englisch; der Abschnitt
   „Fernsteuerung“ heißt in der Leiste „Handy“ bzw. „Handy & Browser“; dasselbe heißt einmal
   „Vorlagen“, einmal „Presets“.
6. **Reihenfolge ohne Muster:** Ausgaben (NDI, Stream, Handy) stehen im Player hinten, in der OSC-
   Steuerung „Verbindung“ an 2. Stelle vor dem Selteneren; was man einmal einstellt (Import,
   Verbindung, Anmeldung), steht offen zwischen dem, was man oft braucht.
7. **App-weit statt im Werkzeug?** Encoder (Player, Video-Konverter) und die Anmeldung von yt-dlp
   betreffen ein Programm der ganzen App – der Dialog hat dafür den Bereich „Programme“.

## Vorschlag: eine Ordnung für alle Schubladen

Vier Gruppen in fester Reihenfolge, in jedem Werkzeug gleich – leere Gruppen fallen weg:

1. **Inhalt** – was das Werkzeug zeigt oder bearbeitet (Wand, Testbild, Format, Anzeige). Offen.
2. **Ablauf** – wie es läuft (Wiedergabe, Ablauf und Farben, Ausblenden). Offen.
3. **Ausgaben** – immer NDI, Stream fürs Heimnetz, Handy (beim Timer „Handy & Browser“), mit den
   gemeinsamen Bausteinen, zugeklappt, der Name wie der Schalter in der Leiste. Ein und Aus nur in
   der Leiste, die Schublade stellt nur ein.
4. **Erweitert** – was man einmal einstellt (Import, Verbindung, Anmeldung). Zugeklappt.

Dazu: Aktionen in Leiste oder Arbeitsfläche (Befund 1); Verwaltung von Vorlagen, Presets, Jobs und
Sets in ein Menü „Vorlagen ▾“ in der Leiste wie das Datei-Menü der Projektdatei; Eigenschaften der
Auswahl (Befund 2) als eigene Gruppe „Auswahl“ ganz oben, solange etwas gewählt ist; eigene
Beschriftungen auf `Field`/`Checkbox` umstellen (Befund 4); deutsche Namen (Befund 5); ein
Baustein für Auflösung mit Vorgaben, „Vom Monitor“ und „Aus LED-Wall“.

Scrollen bleibt bei großen Werkzeugen: Der Video-Player hat offen ab Werk 699 px nur in Wand, Bild
einpassen und Wiedergabe. Die Ordnung soll das Finden leichter machen, nicht die Schublade kürzer.

## Skizze: Video-Player und Stage-Timer

![Schubladen von Video-Player und Stage-Timer, heute und Vorschlag](bilder/schublade-player-timer.svg)

- **Video-Player:** Inhalt (Wand, Bild einpassen) · Ablauf (Wiedergabe, „Wenn nichts läuft“) ·
  Ausgaben (NDI, Stream fürs Heimnetz, Handy) · Erweitert (Import, zugeklappt). Die Felder bleiben,
  nur Reihenfolge und zwei Namen ändern sich. Ohne Gruppen-Überschriften 1097 px statt 1290 px,
  mit Überschriften 1195 px.
- **Stage-Timer:** Timer oder Uhr als Knopfgruppe in der Arbeitsfläche; Inhalt (Anzeige: Uhrzeit
  klein, als Uhr Sekunden und Datum) · Ablauf (Ablauf und Farben) · Ausgaben (NDI, Stream fürs
  Heimnetz, „Handy & Browser“ – Steuerseite und Bühnenanzeige mit Adressen und QR-Code in einem
  Abschnitt, ohne Start-Knopf). Ohne Gruppen-Überschriften rund 608 px – die Schublade scrollt
  dann nicht mehr (613 px sichtbar); mit Überschriften 686 px.

Gegengemessen am 10. Dezember 2026: Der Vorschlag ist im Fenster der gebauten App nachgestellt
(Abschnitte umgestellt und umbenannt, Überschriften eingefügt, Import zugeklappt) – die Höhen oben
sind gemessen, eine Überschrift kostet 25 px (17 px Schrift, 12 px Abstand davor, 4 px weniger
danach).

## Skizze: LED-Wall-Konfigurator

![Schublade des LED-Wall-Konfigurators, heute und Vorschlag](bilder/schublade-led-wall.svg)

- **Vorlagen** (Speichern, Laden, Löschen) wird das Menü „Vorlagen ▾“ in der Leiste neben dem
  Datei-Menü (Frage 4). **Projekt** (Name und Kunde für die PDF-Doku) stellt man einmal je Projekt
  ein und rückt nach unten unter „Erweitert“ (Frage 9).
- **Modul** wird eine Knopfgruppe oben in der Arbeitsfläche, über den Kennzahlen – wie „Timer oder
  Uhr“ im Stage-Timer (Wunsch von Matthias bei der Freigabe). Daneben in einer Zeile, was heute
  unter jedem Modul steht (Typ, Pixel, Maß). Das Modul gilt je Wand, die Knöpfe zeigen das der
  gewählten Wand. Bei mehr als vier Modulen wird an derselben Stelle eine Auswahlliste daraus. Die
  Leiste hinter „Wand 1“ wäre die Alternative, sie ist aber für Aktionen am Projekt da.
- Der Konfigurator plant nur: Ablauf und Ausgaben fallen weg, die Reihenfolge der Planung bleibt
  (Wand, Curving, Prozessor, Strom). Gemessen im nachgestellten Fenster: 606 px statt 914 – die
  Schublade scrollt bei 1366 × 768 nicht mehr; mit uS2+ (Curving offen) 1041 statt 1349.

## Entschieden

Am 10. Dezember 2026 an einer Vergleichsseite mit echten Aufnahmen beantwortet: alle Vorschläge
angenommen („wie vorgeschlagen“), mit zwei Zusätzen von Matthias – zu Frage 1 ein Schalter für
Linien statt Überschriften, zur Freigabe der Skizzen das Modul des LED-Wall-Konfigurators als
Knopfgruppe in der Arbeitsfläche (oben, Skizze). Die Fragen bleiben stehen, damit nichts neu
gefragt wird:

1. **Gruppen-Überschriften** („INHALT“, „ABLAUF“ … klein in der Akzentfarbe wie im
   Einstellungs-Dialog) sichtbar oder nur als Reihenfolge? Eine Überschrift kostet 25 px – beim
   Stage-Timer entscheidet das, ob die Schublade scrollt. Vorschlag: sichtbar; wo jeder Pixel
   zählt, eine dünne Linie statt Text. **Entschieden:** sichtbar, dazu ein Schalter im
   Einstellungs-Dialog unter „Darstellung“ – „Gruppen in der Schublade: Überschriften | Linien“,
   für alle Werkzeuge gleich. Mit Linien fällt die erste Überschrift weg, die übrigen werden eine
   feine Linie im normalen Abstand (gemessen: Stage-Timer 614 statt 686 px – den einen Pixel über
   den 613 sichtbaren beim Bau wegnehmen –, Video-Player 1100 statt 1195, LED-Wall 558 statt 606).
2. **Encoder einmal für die ganze App?** Im Dialog unter „Programme“ bei ffmpeg statt in Player und
   Video-Konverter; „gleichzeitig“ bliebe je Werkzeug in „Erweitert“. Vorschlag: ja.
3. **Eigenschaften der Auswahl** (Pad, Widget, Clips): als Gruppe „Auswahl“ ganz oben in der
   Schublade, solange etwas gewählt ist – oder als eigenes Feld der Arbeitsfläche? Vorschlag:
   Schublade, ganz oben.
4. **Menü „Vorlagen ▾“** in der Leiste für Vorlagen, Presets, Jobs und Sets (Speichern, Laden,
   Löschen) statt Abschnitten mit Knöpfen. Vorschlag: ja.
5. **Timer oder Uhr** als Knopfgruppe in der Arbeitsfläche des Stage-Timers statt als Liste in der
   Schublade. Vorschlag: ja.
6. **Prüflisten des Mini-Manuals** („Was fehlt noch“, „Vor dem Export“) in die Arbeitsfläche neben
   die Vorschau? Vorschlag: ja, als Feld, das man zuklappen kann.
7. **Anmeldung von yt-dlp** (Cookies) in den Dialog unter „Programme“ bei yt-dlp? Vorschlag: ja.
8. **Reiter in der Schublade** (wie im Dialog) statt aufklappbarer Abschnitte? Vorschlag: nein – ein
   Reiter versteckt die anderen, in der Show braucht man aber Wand und Wiedergabe oder Anzeige und
   Ablauf zugleich; die Gruppen mit zugeklappten Ausgaben und „Erweitert“ reichen.
9. **Projekt im LED-Wall-Konfigurator** (Name und Kunde; stehen auf der PDF-Doku und benennen die
   Vorlage): ganz unten unter „Erweitert“, zugeklappt – oder ins Datei-Menü der Projektdatei?
   Vorschlag: Schublade unten; im Datei-Menü sucht man Dateien, keine Angaben.

Fragen 2 bis 9: wie vorgeschlagen. Timer oder Uhr steht über der Vorschau in der ersten Spalte,
so breit wie sie.

## Reihenfolge der Umsetzung

Nach den Antworten, je Schritt ein PR:

1. ~~Baustein für die Gruppen mit dem Schalter Überschriften oder Linien (Frage 1), Reihenfolge und
   Namen in Video-Player und Stage-Timer nach der Skizze; Timer oder Uhr in die Arbeitsfläche;
   „Handy & Browser“ in einem.~~ Erledigt am 10. Dezember 2026 (`PanelGroup`,
   `e2e/schublade-gruppen.mjs`; Stage-Timer 674 px mit Überschriften, 600 mit Linien, Video-Player
   1195 bzw. 1097).
2. ~~Gemeinsame Bausteine: Ausgaben (NDI in Player und Timer gleich eingebaut), Auflösung (Player,
   Testbild, Video-Generator).~~ Erledigt am 10. Dezember 2026 (`components/NdiAusgabe.tsx`,
   `components/AufloesungFeld.tsx`; jeder Abschnitt gleich hoch oder bis 12 px kürzer).
3. ~~Aktionen aus den Schubladen (Medien-Info, OSC-Monitor, Menü „Vorlagen ▾“) und App-weites in den
   Dialog (Fragen 2 und 7).~~ Erledigt am 10. Dezember 2026 (`components/VorlagenMenu.tsx`,
   Encoder und Anmeldung im Dialog; Medien-Info 708 → 373 px, Packliste 272 → 145, die übrigen
   bis 70 px kürzer).
4. ~~Die übrigen Werkzeuge in die Ordnung – im LED-Wall-Konfigurator mit dem Modul als Knopfgruppe
   in der Arbeitsfläche –, eigene Beschriftungen auf `Field`, Prüflisten des Mini-Manuals
   (Frage 6).~~ Erledigt am 10. Dezember 2026 (Gruppe „Auswahl“ ganz oben, nur mit Auswahl;
   LED-Wall 820 → 582 px, scrollt nicht mehr – im Vorschlag 606; Mini-Manual 1926 → 1133, OSC
   602 → 243; Werkzeuge ohne Gruppen vorher werden mit Überschriften 25 px je Gruppe länger,
   mit Linien gleich). Offen: Abnahme am Gerät, danach diesen Entwurf nach WERKZEUGE überführen
   und löschen.

**Abnahme je Schritt:** ein E2E-Schritt prüft in jedem Werkzeug die Gruppen in fester Reihenfolge
und die drei Ausgaben mit denselben Namen; Messwerte wie oben vorher und nachher; Abnahme am Gerät
bei Matthias.
