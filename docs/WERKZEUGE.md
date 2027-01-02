# Werkzeuge

Alle 30 Werkzeuge im Detail, gegliedert wie auf dem Startbildschirm. Die Handy-Fernsteuerung hat
eine eigene Seite: [FERNSTEUERUNG.md](FERNSTEUERUNG.md).

- [Startbildschirm & Bedienung](#startbildschirm--bedienung)
- [Wiedergabe & Show](#wiedergabe--show) – Video-Player, Jingle-Player, Stage-Timer & Uhr,
  Testbildgenerator
- [Steuerung](#steuerung) – OSC-Steuerung, NovaStar-Steuerung, ATEM-Steuerung,
  Netzwerk-Scanner, DMX-Dip-Schalter
- [Bild & Projektion](#bild--projektion) – LED-Wall-Konfigurator, Curving-Rechner,
  Betrachtungsabstand & Schrift, Projektionsverhältnis, Kameraobjektiv, Beamer-Lumen
- [Medien & Bibliothek](#medien--bibliothek) – Video-Konverter, Video-Generator, Medien-Info,
  Manuals-Bibliothek, YouTube-Downloader
- [Strom, Rigging & Aufbau](#strom-rigging--aufbau) – Packliste, Mini-Manual, Stromlast &
  Absicherung, Rigging-Last
- [Rechner](#rechner) – Kreisrechner, Audio-Delay & SPL, RTA (Echtzeit-Analysator),
  Testtongenerator, Timecode-Rechner
- [Übergaben zwischen Werkzeugen](#übergaben-zwischen-werkzeugen)
- [Wo die Daten liegen](#wo-die-daten-liegen)

## Startbildschirm & Bedienung

Jedes Werkzeug ist gleich aufgebaut:

- **Kopfleiste:** links das Menü **„Mottulbox ▾“** mit allem, was die ganze App betrifft, dann
  „Start“, das Werkzeug und sein Knopf **„Einstellungen“**; rechts nur Aktionen des Werkzeugs:
  „Eigenes Fenster“, „Kundenansicht“. „Mottulbox ▾“ (auf dem Startbildschirm „App-Einstellungen“)
  öffnet einen Dialog mit fünf Bereichen links und Kästen nebeneinander rechts:
  **Darstellung** (Design, Anzeige, Gruppen in der Schublade, Akzentfarbe), **Ordner und Profil** (Projektordner,
  Online-Ablage, Firmenprofil), **Programme** (ffmpeg, yt-dlp, Encoder, Anmeldung für yt-dlp), **Tastenkürzel** und **Über**. Kein Bereich scrollt,
  auch nicht bei 1024 × 600; Überschriften und der gewählte Bereich tragen die Akzentfarbe. Er
  merkt sich den zuletzt offenen Bereich und schließt mit Esc oder einem Klick daneben; Design,
  Akzent und Anzeige wirken sofort.
- **Tastenkürzel:** alle Tasten auf einen Blick, geordnet nach App und Werkzeug – auch, wie man die
  Kundenansicht verlässt. Am Mac mit den Zeichen des Mac (⌘, ⌃, ⇧).
- **Über:** links Version, neue Version (dann trägt „Über“ einen Punkt), „Was ist neu“ und die
  Prüfung beim Start; rechts **System und Diagnose** – Versionen von Mottulbox, Electron,
  Chromium, Node, ffmpeg und yt-dlp und das Betriebssystem. **„Angaben kopieren“** legt sie als
  Text in die Zwischenablage (für eine Fehlermeldung), **„Protokoll zeigen“** markiert die
  Protokolldatei im Explorer bzw. Finder, **„Datenordner öffnen“** öffnet den Benutzerordner der
  App. **„Diagnosepaket speichern …“** schreibt ein ZIP mit den Angaben, den Einstellungen ohne
  Pfade, Adressen, Geheimnisse und Firmenprofil und den letzten 2 MB des Protokolls, darin der
  Benutzerordner durch „~“ ersetzt – gespeichert, wohin man zeigt, nirgends hingeschickt.
- **Ausgabe-Leiste** direkt darunter, in jedem Werkzeug am selben Platz: Monitor, Vollbild, NDI,
  Handy und rechts, was gerade läuft. Solange etwas live ist, ist sie **rot umrandet**, und vorn
  steht „Live“ statt „Ausgabe“ – Rot ist dafür reserviert (es gibt auch keine rote Akzentfarbe).
  Werkzeuge ohne Live-Ausgabe zeigen dort ihren Auftrag (Video-Konverter: Ziel, Ordner,
  „Konvertieren“; Video-Generator: „Video erzeugen“; Handbücher: Import) – **bernsteinfarben**,
  vorn „Läuft“ statt der Beschriftung, solange er läuft. So schiebt das Schild beim Start keinen
  Knopf weiter. Ein langer Name rechts (Titel, Abschnitt, Projekt, Datei) endet mit „…“, ganz steht er
  im Tooltip – die Leiste bleibt gleich hoch, darunter rutscht nichts.
- **Ein Doppelklick auf einen Start-Knopf der Leiste startet nur einmal** („Vollbild starten“, „Im
  Fenster starten“, „Konvertieren“, „Scannen“, „Laden“): Gleich danach liegt an derselben Stelle
  meist der Knopf, der wieder beendet; er nimmt 0,3 Sekunden lang nichts an. Dasselbe gilt nach dem
  Beenden. „Stopp“ im Jingle-Player hat keine solche Pause, er geht immer sofort.
- **Info-Zeile** im freien Platz der Kopfzeile (Startbildschirm, Werkzeuge, kleine Fenster, nie
  Ausgaben): Fährt die Maus über einen Knopf, ein Feld, eine Anzeige oder eine Kachel, steht dort
  fett der Name und daneben der erste Satz der Erklärung – ohne Warten und ohne Klick, wie die
  Info-Ansicht in MadMapper. Ein langer Satz läuft in gleicher Schrift auf eine zweite Zeile, die
  Kopfzeile wächst dabei nicht; eine feine Linie trennt die Zeile vom Titel davor. Die ganze Erklärung bleibt hinter dem ⓘ. Mit Tab schreibt auch der
  Fokus hinein; auf leerer Fläche und hinter einem offenen Dialog bleibt sie leer. Auf dem
  Startbildschirm zeigt sie die Beschreibung jeder Kachel, auch der kleinen; beim Kopf einer
  zuklappbaren Karte nennt sie deren Titel. In **Video-Player und Stage-Timer** hat jeder Knopf,
  jedes Feld und jede Anzeige einen eigenen Satz: was passiert, bei Schaltern auch, was der nächste
  Klick macht. Das gilt auch für gesperrte Knöpfe, etwa „Erst einen Abschnitt hinzufügen, dann
  startet hier die Zeit.“ In den übrigen Werkzeugen steht oft nur der Name. Abschalten lässt sie
  sich nicht – sie belegt nur Platz, der sonst leer wäre.
- **Ausgaben** (Testbild, Video-Player, Stage-Timer) verhalten sich gleich: In der Auswahl stehen
  die Monitore und **„Als Fenster“** – dann öffnet sich statt des Vollbilds ein normales Fenster
  auf dem Bildschirm der App, halb so groß wie der Monitor (zum Testen an einem Bildschirm oder
  für die Fensteraufnahme in OBS). „Monitor wechseln“ legt eine laufende Ausgabe um. Jedes
  Ausgabefenster steht in der Taskleiste. **Zweimal Esc** (innerhalb einer Sekunde) schließt es –
  ein versehentlicher Tastendruck nimmt das Bild nicht weg. Vom Startbildschirm aus geht es mit
  „Beenden“ in der Leiste **Jetzt live** (unten). Andere Tastenkürzel wirken dort
  nicht: Die App hat kein Programm-Menü (unter macOS nur „Beenden“ und „Bearbeiten“) – Strg+W
  schließt kein Fenster, Strg+R lädt nichts neu, F11 nimmt kein Vollbild weg, Strg+Minus zoomt
  nicht. Der Zoom steht in jedem Fenster fest auf 100 %; kleiner geht über die Anzeige
  „Kompakt“. Der Knopf „✕ Schließen“ und der
  Mauszeiger erscheinen nur, wenn die Maus bewegt wird, und verschwinden nach 3 s wieder – auf
  Bühnenmonitor, LED-Wand und im NDI-Bild steht nichts davon.
- **Drucken / PDF** (LED-Wall, Packliste, Mini-Manual) ist überall derselbe Knopf in der Leiste. Er
  öffnet die Druckvorschau: links die Optionen des Werkzeugs, in der Mitte die echten Seiten – so
  sieht man Umbrüche vorher, jede Option zeichnet sie neu. **Als PDF speichern…** fragt nach dem
  Ort, **Drucken…** öffnet den Druckdialog des Systems und druckt genau diese Seiten (auch mit
  Fußzeile; eine Seite im Querformat kommt gedreht aufs Blatt, ohne dass man im Dialog etwas
  umstellen muss). Solange der Druckdialog offen ist, wartet das Werkzeugfenster; laufende
  Ausgaben und Timer laufen weiter.
- **Schublade links** mit den Einstellungen: Bereiche mit Symbol, Titel und einer Zusammenfassung
  der Werte, einzeln auf- und zuklappbar; längere Erklärungen hinter dem **ⓘ**. Die Bereiche
  stehen in Gruppen, in jedem Werkzeug in derselben Reihenfolge: **Auswahl** (die Eigenschaften
  des gewählten Pads oder Widgets – nur solange etwas gewählt ist, ganz oben), **Inhalt** (was das
  Werkzeug zeigt), **Ablauf** (wie es läuft), **Ausgaben** (Ton, NDI, Stream fürs Heimnetz und
  Handy – so benannt wie die Schalter in der Leiste, zugeklappt; ein und aus nur in der Leiste)
  und **Erweitert** (was man einmal einstellt wie Verbindung, Projekt oder Zielordner,
  zugeklappt). Gruppen ohne Bereich fallen weg. Im Einstellungs-Dialog unter „Darstellung“ wählt
  man, ob die Gruppen eine Überschrift tragen oder nur eine feine Linie sie trennt (spart 25 px je
  Gruppe: Der Stage-Timer passt dann ohne Scrollen). Prüflisten sind keine Einstellungen und
  stehen in der Arbeitsfläche (Mini-Manual), ebenso was man in der Show umschaltet (Modul der
  LED-Wand, Timer oder Uhr). Was in mehreren Werkzeugen vorkommt, ist überall derselbe Baustein: **NDI**
  (Quellenname, Auflösung, Bildrate, im Video-Player dazu Ton; im Kopf Name, Auflösung und
  Bildrate) und die **Auflösung** (Breite × Höhe, Vorgaben von 1280 × 720 bis 3840 × 2160 – die
  gewählte ist markiert –, „Vom Monitor“, „Aus LED-Wall“; darunter steht, woher übernommene Maße
  stammen, bis man sie ändert) in Video-Player, Testbildgenerator und Video-Generator. Mit der **Nadel**
  angeheftet schiebt sie die Arbeitsfläche zur Seite (zum Einrichten), gelöst schwebt sie darüber
  und ist in der Show schnell wieder zu: Ein Klick in die Arbeitsfläche schließt sie (ein
  angefangenes Feld der Schublade gilt dann trotzdem). In schmalen Fenstern schwebt sie immer,
  damit die Arbeitsfläche den Platz behält – die Nadel ist dort ausgegraut, „angeheftet“ bleibt
  gemerkt und gilt wieder, sobald das Fenster breiter ist. Schmal heißt: In Werkzeugen mit
  Feldern (Video-Player, Stage-Timer, Testbildgenerator, Video-Generator) bliebe neben der
  angehefteten Schublade zu wenig Platz für zwei Spalten – unter 1120 px Fensterbreite, im
  Stage-Timer unter 1260 px –, sonst unter 1100 px. Beim Schmalerziehen springt die Arbeitsfläche
  so nie kurz in eine Spalte, bevor die Schublade schwebt. Offen/angeheftet
  merkt sich jedes Werkzeug. In der Schublade stehen nur Einstellungen, keine Aktionen:
  Gespeicherte Stände (Testbildgenerator, LED-Wall-Konfigurator, Packliste) liegen im Menü
  **„Vorlagen ▾“** der Leiste – laden, löschen (mit Rückfrage) und „… speichern …“, das nach dem
  Namen fragt (Vorschlag aus Projekt bzw. Testbild; einen vorhandenen Namen überschreibt es erst
  nach Hinweis im Dialog). Was für die ganze App gilt (Encoder, Anmeldung für yt-dlp), stellt man
  im Dialog ein; eine Schublade zeigt es nur an, **„Ändern …“** öffnet den Dialog im Bereich
  „Programme“.

- **Suche** über Name, Beschreibung und Stichworte; mehrere Begriffe grenzen weiter ein. Die
  Stichworte enthalten auch, was in der kurzen Beschreibung keinen Platz hat (etwa „ProRes“,
  „MadMapper“, „PTZ“). **Esc** im Suchfeld oder das **✕** daneben leert die Suche, dann sind alle
  Kacheln wieder da. Kacheln und die Köpfe der Schublade zeigen beim Wandern mit Tab einen
  Fokus-Ring.
- **Ansicht „Alle“ oder „Favoriten“.** Der Stern an einer Kachel macht ein Werkzeug zum Favoriten.
  In „Alle“ stehen die Werkzeuge nach Kategorien; jeder Titel trägt ein Symbol und einen
  Farbstrich der Kategorie und die Zahl der Werkzeuge (mit Suche: der Treffer).
- **Zuletzt benutzt:** Unter „Alle“ stehen über den Kategorien die sechs Werkzeuge, die zuletzt offen
  waren, das neueste links – auch kleine Werkzeuge, Favoriten und was in einem eigenen Fenster lief. Mit
  Suchtext und in der Ansicht „Favoriten“ ist die Reihe weg. Sie übersteht den Neustart; die Kundenansicht
  zählt nicht.
- **Strg+K (am Mac Cmd+K) wechselt das Werkzeug von überall:** tippen, mit den Pfeiltasten wählen, Enter
  öffnet, Esc schließt. Gesucht wird wie am Startbildschirm, die Favoriten stehen vorn. Große Werkzeuge
  öffnen sich im selben Fenster, kleine in ihrem eigenen. Was gerade läuft, läuft dabei weiter wie nach
  „Start“. Nicht in der Kundenansicht, nicht in den kleinen Fenstern, nicht solange ein Dialog offen ist.
- **Favoriten-Kategorien:** selbst benannt, frei angeordnet und mit eigener Breite (ganze Zeile,
  ¾, ⅔, ½, ⅓, ¼) – so stehen eine bis vier Kategorien nebeneinander. Kacheln und Kategorien
  lassen sich ziehen oder mit den Pfeil-Knöpfen (auch per Tastatur) verschieben, eine Kategorie
  alphabetisch sortieren. Eine Kachel aus „Alle“ in eine Kategorie zu ziehen macht sie zum
  Favoriten. Beim Löschen einer Kategorie wandern ihre Werkzeuge in die Nachbar-Kategorie.
  **Farbe:** An der Überschrift (Symbol Palette) bekommt jede Kategorie eine Farbe – Türkis, Blau,
  Violett, Magenta, Pink oder Grau, dieselben wie an den Titeln in „Alle“. Strich und Symbol des
  Titels stehen dann in ihr, und der ganze Block ist leicht getönt; „Ohne Farbe“ lässt ihn grau.
- **Kacheln:** im Kopf die **Größe** (klein, mittel, groß) und daneben die **Anordnung** – das
  Symbol über dem Namen (Vorgabe, Name und Beschreibung zentriert darunter) oder links daneben;
  beides bleibt gemerkt. Die Kachel ist so hoch wie ihr Inhalt, ohne freigehaltene Zeilen, und
  alle Kacheln eines Rasters sind gleich hoch. Namen sind in beiden Anordnungen und allen drei
  Größen ganz zu lesen: Ein langer Name bricht in eine zweite Zeile um („LED-Wall-“ /
  „Konfigurator“, „Projektions-“ / „verhältnis“), die Beschreibung ist ein kurzer Satz. Kleine
  Kacheln zeigen sie beim Darüberfahren. Bei 1920 × 1080 stehen in einer Favoriten-Kategorie von
  ⅓ Breite mit dem Symbol oben drei mittlere oder vier kleine Kacheln nebeneinander; mit dem
  Symbol daneben zwei, dafür ist die Kachel nur gut halb so hoch.
- **Jetzt live:** Geht etwas hinaus, steht unter der Suche eine rote Leiste mit einem Feld je Ausgabe:
  Testbild, Video-Player und Stage-Timer auf einem Monitor oder als Fenster, NDI, Stream, dazu Testton
  und Jingles, die in einem anderen Fenster laufen. Das Feld nennt das Ziel („Monitor 2“, gezählt wie in
  der Auswahl des Werkzeugs) und was dort läuft: Titel oder Abschnitt mit der Restzeit, Testbild und
  Größe, den Namen der NDI-Quelle, wie viele Geräte dem Stream zuschauen. Ein Klick auf den Namen öffnet
  das Werkzeug; beim Ton holt er das Fenster nach vorn, in dem er läuft. **„Beenden“** fragt einmal nach
  (vorgewählt ist „Abbrechen“) und beendet dann nur diese eine Ausgabe, alles andere bleibt, wie es ist.
  Die Frage sagt auch, was mit dem Ablauf passiert: Der Stage-Timer zählt weiter, der Video-Player hält
  an, wenn er dann nirgends mehr zu sehen ist. Geht nichts mehr hinaus, ist die Leiste weg. Laufende
  Aufträge und verbundene Handys stehen nicht darin.
- **Was gerade läuft**, zeigt oben rechts am Symbol ein pulsierender Punkt – grün, rot bei einer
  offenen Ausgabe; was genau läuft, steht beim Darüberfahren: laufende Konvertierungen,
  Downloads, Timer, offene Ausgaben von Player und Stage-Timer (Fenster oder NDI). Unten rechts am
  Symbol das Funk-Zeichen, wenn die Handy-Fernsteuerung des Werkzeugs aktiv ist. Der **Stern**
  steht oben rechts in der Kachel: unter „Alle“ an jedem Favoriten sichtbar, in den
  Favoriten-Kategorien erst beim Darüberfahren (dort ist jede Kachel Favorit) – zum Entfernen.
  Ebenfalls erst beim Darüberfahren erscheinen „In neuem Fenster öffnen“ (mit dem Symbol oben
  unter dem Stern, mit dem Symbol daneben links neben ihm) und in den Favoriten-Kategorien unten
  rechts die Pfeile zum Verschieben. **Am Touch-Monitor** gibt es kein Darüberfahren: Nach der ersten
  Berührung stehen Stern, Fenster-Knopf und Pfeile halb sichtbar an jeder Kachel, bis sich wieder die
  Maus bewegt – ebenso die Knöpfe neben dem Namen einer Favoriten-Kategorie und im Video-Player die an
  den Kacheln der Bibliothek und über der Vorschau. Der Handy-Knopf oben zeigt den QR-Code der [Fernsteuer-App](FERNSTEUERUNG.md).
- **Eigene Fenster:** Jedes große Werkzeug lässt sich zusätzlich in einem eigenen Fenster öffnen
  („In neuem Fenster öffnen“ an der Kachel, „Eigenes Fenster“ in der Kopfleiste) – etwa Video-Player
  und Jingles gleichzeitig. Ist ein Werkzeug in mehreren Fenstern offen, zeigen alle denselben
  Stand; Änderungen kommen nach spätestens einer halben Sekunde in den anderen Fenstern an.
- **Kleine Werkzeuge** (Kreisrechner, DMX-Dip-Schalter, Projektionsverhältnis, Audio-Delay,
  RTA, Testtongenerator, Beamer-Lumen, Timecode-Rechner, Stromlast, Kameraobjektiv,
  Rigging-Last; an der Kachel ein
  kleines Fenster-Zeichen, mit dem Symbol oben in der Ecke oben links, mit dem Symbol daneben
  hinter dem Namen) öffnen sich **immer in einem eigenen, passend kleinen Fenster**, nie im
  Hauptfenster – das bleibt für die großen Werkzeuge frei. Je Werkzeug gibt es höchstens ein
  Fenster; ein zweiter Klick holt es nach vorn. **Die Höhe folgt dem Inhalt** (auch im
  Kompaktmodus und nach dem Breiterziehen), höchstens bis zur Bildschirmhöhe. Die Breite lässt
  sich bis 320 px verringern – dann stehen die Beschriftungen über den Feldern. Rechner mit zwei
  Bereichen legen sie nebeneinander, sobald das Fenster breit genug ist (etwa 770 px);
  Stromlast, Kameraobjektiv und Rigging-Last öffnen gleich so breit. Breite und Lage merkt sich
  die App (liegt die gemerkte Lage auf einem abgesteckten Bildschirm, erscheint es mittig). Die
  Kopfleiste zeigt nur den Namen; wer das Hauptfenster schließt, schließt die kleinen Fenster
  mit. Formeln, Hintergründe und Beispiele stehen hinter dem **ⓘ** am Bereich oder Feld;
  Zahlen schreiben und zeigen die Rechner mit Komma (ein Punkt geht auch). Ein Feld, mit dessen
  Wert der Rechner nicht rechnet, ist **rot umrandet**, auch während man tippt – ein Tippfehler wie
  „1,2,3“, ein ungültiger Timecode, aber auch ein lesbarer Wert, der nicht passt: eine negative
  Distanz, ein Gain von 0, ein cos φ über 1. Was davon abhängt, zeigt dann „–“; nichts wird still
  durch einen anderen Wert ersetzt. Ein leeres Feld ist kein Fehler; rechnet es leer mit einer
  Vorgabe (Gain 1, cos φ 1, 20 °C, Eigengewicht 0), steht sie grau im Feld. Hervorgehoben ist je
  Bereich nur die Antwort auf seine Frage. **Die Rechner merken sich die Eingaben** – auch die
  Wahl per Knopf und welches verknüpfte Feld man zuletzt getippt hat: Nach dem Schließen des
  Fensters (am Handy auch, wenn das System die Web-App aus dem Speicher wirft) steht da, was man
  zuletzt eingegeben hat. Weicht etwas von den Beispielwerten ab, steht unter den Bereichen
  **„Zurücksetzen“** und holt sie zurück. RTA und Testtongenerator merken sich ihren Stand
  ohnehin selbst.
- **Kundenansicht:** „Kundenansicht“ in der Kopfleiste eines Werkzeugs sperrt es
  sofort und öffnet es auch bei jedem weiteren App-Start direkt, ohne dass der Startbildschirm
  kurz zu sehen ist – ohne „Zurück“ und ohne heikle
  Einstellungen (der Video-Player verbirgt z. B. Wand/Auflösung, Encoder, Lautheit und Idle-Bild,
  Medien-Info und Video-Konverter die Sprünge in andere Werkzeuge, der Video-Konverter auch die
  Encoder-Wahl). **Strg+Umschalt+K** verlässt die Kundenansicht und hebt den Autostart auf. Die
  Entwicklerwerkzeuge (F12) öffnen sich in der Kundenansicht nicht.
- **Darstellung** (Menü „Mottulbox“ bzw. „App-Einstellungen“ am Startbildschirm): Design Dunkel
  (Standard), Hell oder wie das System; 13 Akzentfarben (Gold, Bernstein, Türkis, Blau, Violett,
  Pink, Grün, Limette, Cyan, Indigo, Orchidee, Rosé, Silber); eine kompakte Anzeige setzt die
  ganze Oberfläche etwas kleiner; die Gruppen in der Schublade der Werkzeuge mit Überschrift oder
  feiner Linie. Ergebnisse in den Rechnern stehen in der Akzentfarbe. Im hellen Design ist Schrift
  in der Akzentfarbe dunkler als Knöpfe und Flächen, damit man sie auf Weiß gut lesen kann.
- **Version und „Was ist neu“:** Neben dem Namen auf dem Startbildschirm steht klein die Version
  und **„Was ist neu“** – es öffnet, was jede Version gebracht hat (neueste zuerst; dieselben
  Punkte stehen oben im Release auf GitHub). Bringt die laufende Version Neues seit dem letzten
  Blick, trägt der Link einen Punkt, bis man ihn öffnet; beim allerersten Start nicht.
- **Neue Version:** Eine Minute nach dem Start und danach einmal am Tag fragt die App bei GitHub
  nach der neuesten Version (ohne Daten von dir; ohne Netz bleibt alles still). Gibt es eine
  neuere, steht auf dem Startbildschirm rechts **„0.3.0 ist da“**: Ein Klick zeigt in „Was ist
  neu“ oben, was sie bringt, **„Herunterladen“** öffnet die Seite des Release im Browser (dort
  liegen die Installer), **„Später“** blendet den Hinweis bis zur nächsten Version aus. Geladen
  oder installiert wird nichts von selbst. In der Kopfleiste eines Werkzeugs trägt das Menü
  „Mottulbox“ dann nur einen Punkt – kein Fenster, kein Hinweis mitten in der Arbeit, nichts in
  Ausgabefenstern, kleinen Werkzeugen und der Kundenansicht. Im Menü stehen Version, Stand,
  **„Jetzt prüfen“** und der Schalter für die Prüfung beim Start (ab Werk an).
- **Beenden mit Rückfrage:** Läuft beim Beenden noch etwas, fragt die App „Wirklich beenden?“
  und nennt es – Ausgaben von Video-Player, Stage-Timer und Testbild (auch NDI), laufende oder
  wartende Aufträge, die Vorschau des Video-Generators, verbundene Geräte der Fernsteuerungen
  (auch die Bühnen-Anzeige des Timers), Dateien, die noch vom Handy hochladen (auch wenn die
  Fernsteuerung schon aus ist), Testton und spielende Jingles, dazu die Verbindung zu einem ATEM oder
  NovaStar und OSC, solange in den letzten zehn Minuten Nachrichten hin- oder hergingen (OSC selbst
  kennt keine Verbindung). Gefragt wird beim Schließen des
  letzten Fensters (das Hauptfenster nimmt Ausgaben und kleine Werkzeuge mit) und bei Cmd+Q; beim
  Herunterfahren oder Abmelden des Rechners nie. „Abbrechen“ lässt alles laufen.
- **Kein Energiesparen, solange etwas läuft:** Was die Rückfrage beim Beenden nennen würde, hält
  auch den Rechner wach – laufende Aufträge (eine Konvertierung über Nacht), ein laufender Timer,
  NDI, Ton, verbundene Geräte der Fernsteuerungen, eine Datei, die noch vom Handy hochlädt, ein
  verbundener ATEM oder NovaStar. Zusätzlich an bleibt der Bildschirm (kein Abschalten, kein
  Bildschirmschoner), solange eine Ausgabe von Video-Player, Stage-Timer oder Testbild offen ist –
  auch bei pausiertem Player – und solange ein ATEM verbunden ist: Am Laptop neben dem Mischer sieht
  man dort, was auf Sendung ist. Reißt die Verbindung zum ATEM ab, gilt beides noch zehn Minuten,
  damit die App ihn wieder verbinden kann; ist der Mischer nach der Show aus, schläft der Rechner
  danach wie gewohnt ein. Läuft nichts mehr, gelten nach wenigen Sekunden wieder die
  Energie-Einstellungen des Systems. Den Deckel des Laptops zu schließen oder den Standby von Hand
  zu wählen, hält das nicht auf.
- **Ein Doppelklick auf ✕ oder den Papierkorb entfernt nur einen Eintrag**, auch wo ohne Rückfrage
  gelöscht wird und der nächste Eintrag sofort nachrückt: Playlist und Import-Liste des
  Video-Players, Abschnitte des Stage-Timers, Packliste, Mini-Manual, Video-Konverter, Musik im
  Video-Generator, Medien-Info, Builder im LED-Wall-Konfigurator, OSC-Steuerung, RTA, Kontakte im
  Firmenprofil, auf dem Startbildschirm die Sterne und die Kategorien der Favoriten. Nach einem
  Klick nimmt dort 0,3 Sekunden lang kein ✕ etwas an; mehrere Einträge nacheinander zu entfernen
  geht weiter, etwa drei pro Sekunde. Das gilt auch, wenn das Fenster zwischen den zwei Klicks kurz
  hängt. Auch „Abbrechen“ im YouTube-Downloader trifft nur einen
  Download. Im Video-Konverter bleibt nach „Abbrechen“ der Platz des Knopfs frei, damit ein zweiter
  Klick nicht die Medien-Info daneben öffnet. Ebenso trifft ein Doppelklick auf das Auge im
  Video-Player nichts von dem, was danach unter der Maus liegt.
- **Nur einmal gestartet:** Ein zweiter Start (Doppelklick, während die Mottulbox schon läuft)
  öffnet keine zweite App, sondern holt das Hauptfenster der laufenden nach vorn – auch aus der
  Taskleiste. Zwei Programme auf denselben Einstellungen überschrieben sie sich sonst gegenseitig.
- **Robust in der Show:** Ein abstürzendes Werkzeug bleibt in seinem Bereich (Fehlergrenze), die
  App läuft weiter. Stille Fehler werden als Hinweis sichtbar (z. B. defekte Jingle-Datei,
  verlorenes Audiogerät). `settings.json` wird atomar gespeichert; eine beschädigte
  `settings.json` oder `library.db` wird gesichert und neu angelegt statt still zurückgesetzt.
  Lässt sich der Stand eines Werkzeugs nicht speichern (OSC-Projekte, Packlisten, Anleitungen
  ohne Datei – etwa weil der Speicher voll ist), meldet die App „Speichern fehlgeschlagen“: Die
  Änderungen bleiben dann nur bis zum Schließen erhalten, Wichtiges sollte man als Datei sichern.
  Die App versucht es bei jeder weiteren Änderung erneut.
- **Datei-Dialoge** starten im zuletzt benutzten Ordner – getrennt für Dateien öffnen, Ordner
  wählen und Speichern, auch nach einem Neustart. Ein Speichern-Vorschlag behält dabei seinen
  Dateinamen. Ist der Ordner nicht mehr da (Stick abgezogen), startet der Dialog wie ohne Vorgabe
  (Downloads-Ordner).

## Wiedergabe & Show

### Video-Player

Playlist-Player für LED-Wände und Beamer.

- **Aufbau:** drei Felder – Bibliothek, Playlist und Bühne (Vorschau, Titel, Transport). Bei
  genug Platz stehen sie nebeneinander; mit angehefteter Schublade oder in einem kleineren
  Fenster steht links die Playlist über der Bibliothek, rechts die Bühne; ganz schmal
  untereinander, die Bühne zuerst. Die Bühne ist dabei fest 450 px breit wie im Stage-Timer – auf
  großen Bildschirmen bekommen Playlist und Bibliothek den Platz, nicht die Vorschau; ganz schmal
  ist sie so breit wie das Fenster. Die Listen scrollen in sich, die Seite nicht: Vorschau,
  Transport und die Playlist sind gleichzeitig im Bild (ab 1024 × 600, dort mit fünf Einträgen).
  Die Vorschau hat das Seitenverhältnis der Wand (bei 3840 × 1080 ein breiter Streifen, bei
  1080 × 1920 hochkant), ist so breit wie die Bühne und wird kleiner, wenn die Höhe fehlt.
  Wechselt der Aufbau (Schublade auf, Fenster schmaler), läuft die Vorschau ohne Unterbrechung
  weiter.
- **Playlist:** Im Kopf Anzahl und Gesamtdauer (Bilder mit ihrer Standzeit), rechts
  **„Speichern“** (Name eingeben, Enter; ein gleichnamiger Stand wird ersetzt) und das Menü
  **„⋯“** mit **„Playlist leeren …“** – es fragt nach, die Medien bleiben in der Bibliothek.
  Gespeicherte Playlists stehen als Reiter in einer Zeile darunter, bei vielen waagrecht
  scrollbar (Löschen nur nach Rückfrage). **Ein Klick auf einen Reiter zeigt die Playlist nur:** Auf der
  Wand läuft alles weiter, ▶ steht am Reiter der laufenden. Die Zeile darunter sagt „Nicht auf der Wand.
  Es läuft: Einlass“, und **„Starten“** bringt die angesehene auf die Wand – mit dem ersten Titel und
  ohne dass kurz das Idle-Bild zu sehen ist. Ein Klick auf einen Titel darin startet sie ab dort. Bühne,
  „Danach“ und die Leiste zeigen immer, was läuft; läuft nichts, startet Play die Playlist, die man
  gerade ansieht. Was offen ist, gilt nur in diesem Fenster. Die laufende ohne eigenen Namen hat den
  Reiter „Ohne Namen“.
  **Umbauen gilt der Playlist, die offen ist** – umsortieren, ✕, Medien aus der Bibliothek. Läuft sie
  nicht, ist jede Änderung sofort gespeichert und auf der Wand passiert nichts; im Kopf der Bibliothek
  steht dann „Kommt in „Gala““. Bei der laufenden gilt es sofort auf der Wand, in der gespeicherten steht
  es erst nach „Speichern“ (ihr Name ist schon eingetragen), bis dahin sagt die Zeile „geändert“ – ein
  schnelles ✕ in der Show ändert so nie die Vorlage.
  **„+ Neu“** hinter den Reitern legt eine leere Playlist an und zeigt sie, während die Wand weiterläuft.
  Im Menü „⋯“ stehen **„Umbenennen …“** und „Playlist leeren …“; ein Name, den es schon gibt, geht nicht.
  Benennt man die laufende um oder löscht sie, läuft sie auf der Wand weiter.
  Ein Reiter zählt, was beim Starten in der Liste steht: Sind Medien daraus gelöscht, steht dort „2 von
  3“. Ist keines mehr da, lässt sie sich noch ansehen, aber nicht starten.
  Jede Zeile der Liste zeigt Griff, Nummer (▶ beim laufenden Eintrag), Miniatur, Titel, Dauer
  und ✕. Was als Nächstes kommt, trägt die Marke **„Danach“** – auch bei Zufall, mit Loop „Eines“
  der laufende Eintrag selbst, am Ende ohne Loop keiner. **Der laufende Eintrag bleibt im Bild:**
  Wechselt der Titel oder wird die Liste niedriger (Schublade auf, Vorschau eingeblendet), rückt sie
  nach (nur die Liste, die Bühne bleibt stehen) – nicht, während die Maus über der Liste bewegt oder
  gezogen wird, damit nichts unter dem Zeiger wegrückt; das holt sie nach, sobald die Maus geht oder
  drei Sekunden still liegt (dieselbe Regel wie bei den Abschnitten des Stage-Timers).
  **Umsortieren** am Griff ziehen, auch während es läuft;
  mit der Tastatur über die Pfeil-Knöpfe, die erscheinen, sobald ein Eintrag den Tastaturfokus
  hat. Medien aus der Bibliothek auf eine Zeile ziehen setzt sie davor ein, auf die freie Fläche
  ans Ende. Dasselbe Medium darf mehrmals in der Liste stehen: Beim Umsortieren, Einfügen und
  Entfernen – auch wenn ein Medium aus der Bibliothek verschwindet – bleibt ▶ an dem Eintrag, der
  gerade läuft. Ebenso bleibt „Danach“ bei Zufall an dem gewürfelten Eintrag, den die Ausgabe
  schon vorgeladen hat; fällt er selbst weg oder wird eine gespeicherte Playlist gestartet, wird neu
  gewürfelt. **Ein Doppelklick auf ✕ entfernt nur einen Titel:** Nach einem Klick und immer, wenn
  die Liste nachrückt, nimmt es 0,3 Sekunden nichts an, wie am Handy – mehrere Titel nacheinander
  entfernen geht weiter, etwa drei pro Sekunde. Wird der laufende Eintrag entfernt (✕ oder sein
  Medium aus der Bibliothek gelöscht), geht es mit „Danach“ weiter wie bei ⏭: ohne Zufall mit dem
  Eintrag, der an seinen Platz rückt, am Ende der Liste mit Loop „Alle“ mit dem ersten, mit Loop
  „Aus“ hält der Player an (nichts mehr gewählt, die Ausgabe zeigt das Idle-Bild); bei Zufall mit
  dem gewürfelten, dann wird neu gewürfelt. Mit Loop „Eines“ rückt der folgende nach, am Ende der
  Liste der davor.
- **Bühne:** unter der Vorschau der Titel mit Maßen und Einpass-Art, rechts daneben groß die
  **Restzeit** („−0:48“; bei Bildern die restliche Standzeit, grau, solange pausiert). Darunter
  Suchleiste und Transport: links der Ton – **„Stumm“** steht in Warnfarbe da, solange stumm
  geschaltet ist (der Player startet stumm) –, in der Mitte Zurück, Play/Pause, Weiter, rechts
  Loop (Alle, Eines, Aus) und Zufall als Symbole (an = Akzentfarbe, der Name im Tooltip), das Auge
  für die Vorschau und ein ⓘ mit den Tastenkürzeln. In der 450 px breiten Bühne stehen Ton und Modi
  in einer zweiten Zeile unter dem Transport; ist sie breiter (ohne Vorschau oder im ganz schmalen
  Fenster), steht alles in einer Zeile, sobald der Platz reicht.
  Ganz unten **„Danach: …“** mit dem nächsten Titel – auch bei Zufall (der nächste ist vorab
  gewürfelt), mit Loop „Eines“ derselbe, am Ende ohne Loop „Ende“. FPS-Anzeige und (bei offenem
  Ausgabefenster) Live-Vorschau sind kleine Knöpfe oben links in der Vorschau, sichtbar beim
  Darüberfahren oder mit der Tastatur.
- **Vorschau ausblenden** (das Auge rechts neben Zufall): für alle, die die Wand selbst sehen. Links
  steht dann die Playlist über die volle Höhe – bei 1024 × 600 mit zehn statt fünf Einträgen –, rechts
  Titel, Restzeit, Suchleiste und Transport, darunter die Bibliothek. Ganz schmal fällt nur das Bild
  weg. Die Wiedergabe läuft dabei weiter, ohne Ausgabe auch mit Ton; eingeblendet steht das Bild gleich
  an der richtigen Stelle. Bei offener Ausgabe spart es Rechenleistung, wenn „Live-Vorschau“ an ist: Das
  Video läuft ausgeblendet kein zweites Mal. Die App merkt sich die Wahl, auch über einen Neustart.
- **Auf die Wand eingebacken:** Medien werden beim Import auf die Wand-Auflösung gerechnet –
  Blur-Fill, schwarze Ränder oder Strecken – und als H.264/MP4 abgelegt, das Chromium
  hardwarebeschleunigt abspielt. GPU-Encoder (NVENC, QSV, AMF, VideoToolbox) werden erkannt und
  vor Gebrauch geprüft, sonst übernimmt libx264; scheitert die GPU mitten im Import (Treiber,
  Sitzungslimit), wird er einmal auf der CPU wiederholt. Blur-Medien, die bis Oktober 2026 mit
  Intel Quick Sync gerechnet wurden, haben rechts einen grünen Rand – „Vorhandene neu einbacken“
  (unter Blur-Stärke) rechnet sie neu. Ebenso hatten Videos, deren Bild mit Quick Sync gerechnet
  wurde, bis Oktober 2026 nur 40–80 kbit/s Ton (auch im Video-Konverter und Video-Generator);
  solche Medien gelten jetzt als veraltet und werden beim Neu-Einbacken mit 192 kbit/s gerechnet.
- **Über den gemeinsamen Konvertierungs-Kern** (siehe [Video-Konverter](#video-konverter)):
  Deinterlace, HDR → SDR, konstante Bildrate, Drehung von Handyfotos und -videos (auch EXIF) und
  anamorphe Pixel werden richtig eingerechnet; passendes H.264 wird nur umverpackt. Bilder werden mit frei wählbarer
  Standzeit gebacken, GIFs zu Loop-Videos. Importe haben eine eigene Spur in der Warteschlange und
  warten nie auf einen Konverter-Stapel. **Gleichzeitige Importe** einstellbar (1–4, Standard 2):
  mehr lohnt bei vielen kurzen Clips, Bildern oder mit GPU-Encoder. Dieselbe Datei wird nie doppelt
  gleichzeitig gerechnet – zweimal hineingezogen, landet sie einmal in der Bibliothek.
- **Import während der Show:** Solange etwas hinausgeht (Stream fürs Heimnetz, NDI, Ausgabefenster
  von Player, Stage-Timer oder Testbild), rechnet immer nur ein Import zur Zeit, mit niedriger
  Priorität und 2 Threads (ein Stream zählt auch ohne Empfänger – einer kann jederzeit dazukommen)
  – der Stream bleibt bei der Uhr, der Import dauert dafür länger (ein
  Stream, Import von 4K-HEVC: 0,1 s statt bis 5 s hinter der Uhr, Dezember 2026). Das gilt für jeden
  Auftrag, der dann beginnt (auch Video-Konverter und Video-Generator); ein schon laufender rechnet
  mit niedriger Priorität weiter. Der Encoder bleibt derselbe: Gebremst hatten CPU und Speicher,
  nicht die GPU. Im Protokoll steht je Import, welcher Encoder und warum, und ob er zurücksteht
  („[player] Import „…“: h264_nvenc – der schnellste geprüfte …; niedrige Priorität und 2 Threads,
  solange läuft: Video-Player: Stream fürs Heimnetz“).
- **Zwei Streams:** Senden Video-Player und Stage-Timer zugleich (Stream fürs Heimnetz oder NDI),
  startet ein neuer Auftrag nicht, sondern wartet – in der Zeile steht „Wartet, solange zwei
  Streams laufen“ (grau, kein Fehler), daneben „Trotzdem jetzt“: Das startet ihn sofort, mit
  niedriger Priorität und 2 Threads, die Streams können dann stocken. Endet einer der Streams,
  starten wartende Aufträge nach höchstens einer Sekunde von selbst; ein schon laufender rechnet
  weiter. Gilt für Import, Video-Konverter und Video-Generator, nicht für Downloads. Grund: Mit zwei
  Streams und einem Import lagen beide bis 4,5 s hinter der Uhr, gleich mit welchem Encoder oder wie
  wenigen Threads (ohne Import 0,05 s; ST10, Dezember 2026). Das Protokoll nennt Warten und Ende
  des Wartens („[player] wartet: … laufen zugleich“, „[player] wartet nicht mehr: … – nur noch ein
  Werkzeug sendet“ oder „… – „Trotzdem jetzt“ …“); „Wirklich beenden?“ zählt wartende Aufträge mit.
- **Unverändert** (vierte Einpass-Art neben Blur, Ränder, Strecken): keine Umrechnung – die Datei
  wird 1:1 in die Bibliothek kopiert (spielt weiter, wenn der Stick weg ist) und beim Abspielen mit
  Rändern eingepasst. Nur, was der Player direkt kann: H.264 (8 bit, 4:2:0) und unter Windows/macOS
  H.265 in MP4/MOV, VP9/AV1, WebM mit VP8/VP9/AV1 sowie Bilder und GIFs. ProRes, HAP, MPEG-2,
  DNxHD, AVI und MKV werden beim Import mit Hinweis abgelehnt. Kein Deinterlace, keine
  HDR-Anpassung, keine Lautheit; eine andere Wandgröße backt diese Medien nicht neu ein – nur „Neu
  einbacken“ mit einer anderen Einpass-Art rechnet sie um.
- **Ton bei „Unverändert“:** AAC, MP3, Opus, FLAC und PCM (der Ton vieler Kameras) bleiben, wie sie
  sind. Bei Dolby (AC-3, E-AC-3), DTS, Apple Lossless, MP2 und WMA liefe das Bild, aber ohne Ton und
  ohne Fehlermeldung (gemessen im Dezember 2026). Diesen Ton rechnet der Import nach AAC um, ohne zu
  fragen, und übernimmt das Bild Bit für Bit; das Medium heißt dann „… · Ton umgerechnet“. Nur WebM
  mit anderem Ton als Opus und Vorbis lehnt er ab.
- **Lautheit angleichen** (optional, EBU R128): Ziel −23, −16 oder −14 LUFS, gemessen und
  angewandt wie im [Video-Konverter](#video-konverter). Gilt für neue Importe; „Vorhandene neu
  einbacken“ bringt die Bibliothek auf die aktuelle Einstellung (bereits passende Medien werden
  übersprungen, zwei Fassungen desselben Clips laufen zu einer zusammen).
- **Ausgabe-Leiste:** Ausgabe-Monitor oder „Als Fenster“, Vollbild starten/beenden („Monitor
  wechseln“ legt die laufende Ausgabe um, siehe [Ausgaben](#startbildschirm--bedienung)), NDI und Handy-Fernsteuerung ein/aus, rechts der laufende Titel. Die
  Wand-Auflösung (Eingabe, Vorgabe, „Vom Monitor“ oder „Aus LED-Wall“ – die im Konfigurator
  gewählte Wand, mit Modulen und Pixeln darunter) steht in der Schublade unter „Wand“.
- **Vollbild-Ausgabe** mit doppelt gepuffertem Player: nahtlose Übergänge, wahlweise Schnitt oder
  echtes Überblenden (das alte Video läuft weiter, Ton blendet mit). Shuffle ist lückenlos – das
  nächste Zufallsmedium wird vorab geladen. Übergang, Dauer der Überblendung und Bild-Standzeit
  stehen in der Schublade unter „Wiedergabe“ (auch in der Kundenansicht; am Handy auf der
  Steuerseite).
- **Bedienung:** Play/Pause, Skip, Seek, Loop, Shuffle, Stumm (Playlist siehe oben).
  Tastenkürzel, solange kein Eingabefeld den Fokus hat: Leertaste oder K
  Play/Pause, ←/→ 5 s, J/L 10 s, Pos1 an den Anfang, P/N voriger/nächster Titel, ↑/↓
  Lautstärke, M Stumm.
- **Bibliothek:** Im Kopf die Anzahl, rechts **„Importieren“** („Dateien …“, „Ordner …“) und das
  Menü **„⋯“** mit der Ansicht (große Kacheln, kleine Kacheln, Liste – Häkchen an der gewählten),
  „Alle zur Playlist“, „Medienordner öffnen“ und „Bibliothek leeren …“. Darunter das
  **Suchfeld**: Es zeigt die Medien, in deren Titel jedes Suchwort vorkommt (Groß- und
  Kleinschreibung egal), ohne Treffer „Kein Medium heißt so“; es bleibt stehen, während die
  Medien scrollen. Die Kacheln richten sich nach dem Platz im Feld, nicht nach dem Fenster (große
  mindestens 170 px breit, kleine 110 px) – mit angehefteter Schublade werden es weniger Spalten.
  Dateien aus Explorer oder Finder nimmt das ganze Feld an; der gestrichelte Rahmen steht nur, solange
  sie darüber schweben. Die **Import-Liste** steht unten im Feld, solange etwas importiert wird
  oder ein Fehler dasteht – höchstens drei Aufträge hoch, mehr scrollen in sich. Jeder nennt, was er
  gerade tut: „Warteschlange“, „Prüft die Datei“, „Misst die Lautheit · 45 %“, „Rechnet um · 45 %“,
  „Vorschaubild“; bleibt das Bild, wie es ist, „Rechnet den Ton um“ oder „Kopiert“. Der Balken gilt
  für diesen Schritt; solange es noch keine Zahl gibt, läuft er durch. Zum Messen der Lautheit liest
  der Import die Datei einmal ganz (rund 20 s bei einem Musikvideo, Minuten bei einem langen). Fehler
  bleiben, bis „Erledigte entfernen“ sie räumt. Doppelklick oder Ziehen legt ein Medium in die
  Playlist. Die Knöpfe an der Kachel (zur Playlist, neu einbacken, löschen) erscheinen, sobald die
  Maus darüber steht oder man sie mit Tab erreicht. Löschen fragt nach, ebenso „Bibliothek leeren …“: Die Frage nennt die Zahl
  der Medien und was mitgeht – die Playlist wird leer, was läuft, stoppt, und gespeicherte Playlists
  lassen sich danach nicht mehr starten. **Originale am Rechner bleiben immer, wo sie sind.** Nur was vom Handy
  kam, liegt bei der Mottulbox selbst: Dieses Original geht mit dem letzten Medium, das daraus
  entstand, und die Frage sagt es dazu. Nennt kein Medium es (Reste früherer Versionen,
  gescheiterte Importe), räumt der Start es weg, sobald es älter als 30 Tage ist. Medien in einer
  anderen Wand-Auflösung meldet ein Hinweis über den Medien, „Neu konvertieren“ rechnet sie neu.
- **In-App-Vorschau**, die auch ohne Ausgabefenster abspielt, solange das Werkzeug offen ist – praktisch
  ohne zweiten Bildschirm. Startet man Ausgabe, NDI oder Stream mitten in einem Titel, geht es dort weiter,
  wo er gerade ist.
- **Wenn nichts läuft:** schwarz, ein Testbild oder ein eigenes Bild oder Video als Ausweichbild
  auf der Ausgabe (Schublade, Gruppe „Ablauf“). Den Import (gleichzeitige Importe, Lautheit)
  stellt man einmal ein – er steht zugeklappt unter „Erweitert“; der Encoder steht dort nur zur
  Ansicht, er gilt für die ganze App („Ändern …“).
- **NDI-Ausgabe** (optional, mit Ton): [NDI.md](NDI.md).
- **Stream fürs Heimnetz** („Stream“ in der Ausgabe-Leiste): die Wiedergabe **mit Ton** als
  H.264 und AAC unter `http://<Rechner>:8094/live.ts` – für Geräte ohne NDI (Heimkino-Box, VLC am
  Rechner oder Handy). Eigener Port, damit Stage-Timer und Player gleichzeitig senden können;
  3–10 Mbit/s, läuft also auch über WLAN. Der Ton kommt vor dem Regler (unabhängig von Lautstärke
  und „Stumm“, wie bei NDI), unter Windows und Linux auch von einem Rechner ohne Tonausgabe – ein Mac
  sendet dann ohne Ton und sagt es. Er bleibt lippensynchron, selbst wenn der Rechner kurz hängt: Unter
  jedes Bild schreibt die Mottulbox, wann die Uhr des Videos bei ihm stand – nach derselben Uhr
  läuft der Ton –, und der Stream legt es genau dorthin, auch wenn es nach einem Hänger verspätet
  ankommt; fehlt ein Bild, steht das vorige einen Moment länger. Die Bilder liegen auf festen
  Plätzen (bei 30 Bildern/s alle 33 ms); um so viel, wie sie dabei im Mittel neben ihrer Zeit
  liegen, legt die Mottulbox den Ton später (je Start verschieden, der Wert steht im Protokoll:
  „Weg des Bildes“). Setzt der Ton
  im Rechner kurz aus oder läuft die Soundkarte anders als die Uhr, rückt der Stream den Ton nach,
  sobald er 10 ms neben seiner Zeit liegt – eine kurze Lücke („Ton nachgeführt“). Was trotzdem
  schiefgeht, steht im Protokoll: ein Bild, das erst nach seinem Platz ankam (der Rechner hing
  länger als 0,2 s: „Bild zu spät für seinen Platz“), ein Encoder, der nicht nachkommt („ffmpeg
  kommt nicht nach“ – gemeldet erst ab 3 s nach dem Start, so lange startet der Encoder noch; über
  3 s Rückstand startet er neu und verwirft den Stau: Die Zeit im Strom springt zur Uhr zurück,
  statt dass die Verspätung bleibt), und jeder Hänger ab 50 ms („main-Prozess stockte“). Welchen
  Encoder der Stream nimmt und warum, steht beim Start im Protokoll („ffmpeg läuft: h264_nvenc
  1920x1080 – NVIDIA NVENC (GPU): der schnellste geprüfte …“). Eine Wand in
  anderem Seitenverhältnis steht eingepasst mit schwarzem Rand im Bild. Das Bild kommt in
  voller Auflösung, auch wenn der Bildschirm des Rechners kleiner ist. Auflösung,
  Bildrate, Qualität und Port in der Schublade unter „Stream fürs Heimnetz“; dort stehen auch die
  Adressen, Empfänger und Datenrate. Laufen NDI und Stream gleichzeitig, spielt der Spiegel das
  Video nur einmal ab – NDI bestimmt dann die Größe, der Stream rechnet sie selbst um.
- **Handy-Fernsteuerung** inklusive Upload von Dateien, Fotos und Videos direkt von der Kamera –
  eine Leiste am Handy zeigt, wie weit er ist, wie schnell es gerade geht und was der Rechner danach
  mit der Datei macht; die Bibliothek lässt sich dort einklappen. Ein doppelter Tipp auf Play spielt,
  statt gleich wieder anzuhalten, in trägem wie in schnellem WLAN:
  [FERNSTEUERUNG.md](FERNSTEUERUNG.md).
- **Am Startbildschirm** zeigt die Kachel „Ausgabe“, solange das Ausgabefenster offen ist oder NDI
  oder der Stream läuft.
- **Die Playlist läuft weiter, gleich welches Fenster offen ist:** Solange der Monitor, NDI oder der Stream
  sendet, kann man das Werkzeug schließen, die Mottulbox minimieren oder etwas anderes öffnen. Beendet man
  das Vollbild, laufen NDI und Stream ohne Neustart weiter.
- **Sendet nichts mehr und ist das Werkzeug in keinem Fenster offen,** hält der Player an derselben Stelle
  an – sonst liefe er beim nächsten Öffnen von selbst weiter, mit Ton. Ist das Werkzeug offen, spielt
  seine Vorschau weiter, auch wenn das Fenster minimiert oder verdeckt ist.
- **Die Live-Vorschau zeigt dasselbe wie die Wand:** Ist die Mottulbox minimiert oder verdeckt, ruht sie und
  spart Rechenzeit; zurück im Bild springt sie gleich an die Stelle der Ausgabe.
- **Am Gerät geprüft** (Windows-Laptop, Dezember 2026): Umsortieren mit Maus und Tastatur, alle
  Tastenkürzel, Wechsel der Playlists, Dateien auf Bibliothek, Kopf und Suche. NDI lief zusammen
  mit allen Ausgaben des Stage-Timers und allen Fernsteuerungen gut 10 Stunden stabil, mit sehr
  kurzer Verzögerung. Der Stream rechnet nur, solange ein Empfänger zusieht; am Handy (Android)
  kam er lippensynchron mit etwa 3 s Verspätung an. Ein Import ließ ihn dort stocken (die
  Verspätung wuchs auf 9 s und blieb); seit ST9 steht der Import zurück (siehe „Import während der
  Show“), und die Verspätung blieb bei etwa 3 s, während mehrere Videos importiert wurden (in VLC am
  selben Rechner). Grenze dieses Laptops: Senden Player und Stage-Timer je einen
  Stream und läuft daneben ein Import, liegen die Streams bis 4,5 s hinter der Uhr (ohne Import
  0,05 s) – gleich mit welchem Encoder oder wie wenigen Threads; seit ST10 wartet ein neuer Auftrag
  dann (siehe „Zwei Streams“). Die Ausgabe im Vollbild auf einem zweiten Monitor öffnet ohne Aufblitzen und
  läuft beim Umsortieren ohne Ruckeln weiter; vom Handy kam ein Video mit 2 GB ganz an.

Hervorgegangen aus dem „LED Wall Player V4“ (Python/mpv).

### Jingle-Player

Kurze Audios (Auftrittsmusik, Stinger) auf belegbaren Pads.

- **Edit- und Live-Modus:** Live spielt ein Klick oder Hotkey (1–9, q …) ab; im Edit-Modus wählt
  der Klick ein Pad, seine Einstellungen erscheinen oben in der Schublade (Gruppe „Auswahl“, nur
  solange ein Pad gewählt ist). Darunter der Name des Sets und „Handy“. Audio-Ausgabe, Handy und
  „Stopp (Esc)“ stehen in der Ausgabe-Leiste.
- **Je Pad:** Farbe, Lautstärke, Loop, Modus (One-Shot oder Toggle), Fade-Out und ein Start-/
  Stopp-Ausschnitt.
- **Waveform-Editor:** zoombar, Marker millisekundengenau ziehbar, Vorschau mit Abspielkopf,
  „Stille trimmen“ schneidet Pausen am Anfang und Ende weg.
- **Audio-Ausgabegerät wählbar** (Interface oder Pult statt Laptop-Lautsprecher), Solo-Modus,
  großer Stopp mit Fade für alle (Esc), mehrere Sets/Bänke. Ein Set löscht der Papierkorb neben
  „+“ (nur im Edit-Modus und solange es mehr als eins gibt; die Rückfrage nennt die belegten
  Pads).
- Die Dateien werden in die App-Ablage kopiert; die Belegung bleibt über Neustarts erhalten.
- **Handy-Fernsteuerung:** Pad-Raster der aktuellen Bank mit Live-Status. Antwortet die
  Mottulbox nicht mehr (WLAN weg, App beendet), meldet die Seite das oben, statt still nichts zu
  tun, und verbindet sich neu. Ein Toggle-Pad startet auch bei zwei schnellen Tipps, statt
  gleich wieder zu stoppen.

### Stage-Timer & Uhr

- **Aufbau:** zwei Felder wie beim Video-Player. Links die **Bühne**, fest 450 px breit, damit die
  Vorschau in jedem Fenster gleich groß ist (424 × 239 px; bei 1024 × 600 wird sie kleiner, die
  Knöpfe bleiben darunter): Timer oder Uhr, Vorschau, Transport, „Danach: …“ und die Nachricht an
  die Bühne. Rechts die **Abschnitte** über den Rest der Breite. Die Seite scrollt nicht, nur die
  Liste der Abschnitte (bei 1024 × 600 stehen acht ganz im Bild). Ist die Arbeitsfläche schmaler
  als 900 px, steht die Bühne über den Abschnitten und die Fläche scrollt. Im Modus „Uhr“ bleibt
  nur die Bühne, am selben Platz. Wechselt der Aufbau (Schublade auf, Fenster schmaler), baut
  nichts neu auf – auch ein Feld, in das man gerade tippt, behält den Fokus.
- **Transport** wie in der Bühne des Players: in der Mitte ⏮ · Start/Pause · ⏭ (voriger und
  nächster Abschnitt), links −1 min und +1 min, rechts ↺ (Abschnitt von vorn) und ■ (Stopp:
  zurück zum ersten Abschnitt) – die Namen stehen im Tooltip. Darunter **„Danach: …“** mit dem
  nächsten Abschnitt (Titel · Redner), nach dem letzten „Ende“.
- **Abschnitte:** im Kopf Anzahl und Gesamtdauer („8 · 40:00“) und „Hinzufügen“. Jede Zeile:
  Nummer (▶ beim laufenden Abschnitt; ein Klick springt hin), Redner, Titel, Dauer, Pfeile zum
  Verschieben und ✕. **Schnellstart:** Ist die Liste leer, legen die Knöpfe 5, 10, 15, 20 und 30 min
  gleich einen Abschnitt mit dieser Dauer an, danach genügt „Start“.
  **Der laufende Abschnitt bleibt im Bild:** Schaltet der Timer weiter, auch
  von selbst, oder wird das Fenster niedriger, rückt die Liste nach (nur die Liste) – nicht, während
  die Maus über der Liste bewegt wird oder in einem Feld der Liste getippt wird; das holt sie nach,
  sobald die Maus geht, drei Sekunden still liegt oder das Feld verlassen ist. Ein Doppelklick auf ✕ entfernt nur einen
  Abschnitt, wie in der Playlist des Video-Players. **Eine neue Dauer gilt sofort**, solange der
  Abschnitt noch mit voller Zeit bereitsteht. Läuft oder pausiert er schon, oder ist seine Zeit mit
  −1/+1 min verstellt, ändert sich auf der Bühne nichts: Die neue Dauer gilt dann ab „Abschnitt von
  vorn“.
- **Timer oder Uhr** wählt die Knopfgruppe über der Vorschau; die Schublade stellt nur noch ein
  (Inhalt: Anzeige; Ablauf: Ablauf und Farben, nur als Timer; Ausgaben: NDI, Stream fürs
  Heimnetz und „Handy & Browser“ – Port, Steuerseite und Bühnenanzeige in einem Bereich, ein und
  aus nur in der Leiste).
- **Sprechzeit-Timer** mit mehreren Abschnitten, die nacheinander laufen.
- **Farbwarnung** nach Restzeit (weiß → gelb → rot, Schwellen einstellbar).
- **Am Ende:** stehen bleiben, überziehen oder automatisch zum nächsten Abschnitt. Beim
  Überziehen blinkt das Bild rot – abschaltbar (dann nur rote Ziffern), gilt für Ausgabefenster,
  NDI, Browser-Anzeige und Handy.
- **Live:** ±1 Minute, Nachrichten an die Bühne (auf Wunsch blinkend, mit Schnellnachrichten).
- **Pause sichtbar:** Angehalten trägt die Anzeige in der Mitte der Kopfzeile ein graues Schild
  **PAUSE** – eine stehende Zeit sieht so auf der Bühne nicht wie ein Hänger aus. Es steht in der
  Vorschau, im Ausgabefenster, im NDI-Bild, im Stream und in der Anzeige im Browser; die
  Handy-Fernsteuerung zeigt „· PAUSE“ an der Zeit. Kein Schild, solange ein Abschnitt nur
  bereitsteht: Zurücksetzen, ein anderer Abschnitt oder „Stopp“ am Ende heben die Pause auf.
- **Vollbild-Anzeige** auf wählbarem Monitor (oder als Fenster), synchron zur Vorschau – der Timer läuft im
  Hauptprozess. Alternativ eine große Uhr mit Sekunden.
- **Anzeige im Browser** für Geräte ohne NDI: Fernseher, Tablet oder zweiter Rechner im selben
  Netz öffnen `http://<Rechner>:8092/anzeige` (QR-Code in der Schublade unter „Handy & Browser“,
  Link in der Fernsteuer-App).
  Reine Anzeige wie das Ausgabefenster – Restzeit in Warnfarbe, Redner/Titel, Balken,
  Nachrichten, Uhr-Modus. Antippen schaltet auf Vollbild; die Uhrzeit kommt vom Rechner,
  reißt die Verbindung ab, sagt das ein roter Streifen oben (sie verbindet sich von selbst neu,
  wie die Steuerseiten am Handy). Läuft auch in älteren Smart-TV-Browsern. Details:
  [FERNSTEUERUNG.md](FERNSTEUERUNG.md).
- **Stream fürs Heimnetz** („Stream“ in der Ausgabe-Leiste): die Timer-Anzeige als H.264-Video
  unter `http://<Rechner>:8093/live.ts` – für Geräte ohne NDI und ohne Browser (TV-Box mit VLC,
  VLC am Rechner: „Netzwerkstream öffnen“). 2–8 Mbit/s statt 100+ wie bei NDI, läuft also auch
  über WLAN; beliebig viele Empfänger. Kodiert wird nur, solange jemand zuschaut (GPU-Encoder,
  sonst libx264), eine Sekunde bis zum ersten Bild eines neuen Empfängers. Die Zeit im Strom
  kommt von der Uhr, jedes Bild hat dort seinen festen Platz: Hängt der Rechner kurz, steht das
  Bild beim Empfänger einen Moment und läuft dann mit der Uhr weiter, statt nach einigen Hängern
  sekundenlang zu stocken (jeder Hänger ab 50 ms steht im Protokoll: „main-Prozess stockte“).
  Auflösung, Bildrate,
  Qualität und Port in der Schublade unter „Stream fürs Heimnetz“; dort stehen auch die Adressen,
  Empfänger und Datenrate. Wie die Fernsteuerung ohne Passwort, nur im lokalen Netz. Läuft NDI
  gleichzeitig, malt die App die Anzeige nur einmal; der Stream rechnet das NDI-Bild selbst auf
  seine Größe um.
- **NDI-Ausgabe** (optional): [NDI.md](NDI.md). **Handy-Fernsteuerung**, die auch bei
  geschlossenem Werkzeug funktioniert; ein doppelter Tipp auf Start hält nicht gleich wieder an.
- **Am Startbildschirm** zeigt die Kachel, ob der Timer läuft und ob eine Ausgabe (Fenster, NDI
  oder Stream) aktiv ist.
- **Ablauf bleibt erhalten:** Abschnitte, Schwellen, Ende-Verhalten und Anzeige merkt sich die App
  über Neustarts – auch wenn der Timer nur vom Handy aus bedient wurde.

### Show-Check

Ist der Rechner bereit für die Show? Kleines Werkzeug im eigenen Fenster (nur in der App, nicht in
der Handy-PWA – es liest den Rechner selbst aus). Oben die **Gesamtampel** („Bereit für die
Show“, „2 Hinweise · kein Problem“, „1 Problem“) mit der Zeit der Prüfung und **„Erneut
prüfen“**, darunter sieben Zeilen mit Befund, ⓘ und – wo es hilft – einem Knopf
**„Einstellungen …“**, der die passende Seite der Systemeinstellungen öffnet:

| Zeile | Befund | Gelb | Rot |
| ----- | ------ | ---- | --- |
| Stromversorgung | am Netz oder auf Akku mit Stand | auf Akku | auf Akku unter 20 % |
| Energiesparen | Energieplan, Wartezeit bis Standby und bis „Bildschirm aus“ (Netz und Akku) | eine Wartezeit unter 60 min; Plan „Energiesparmodus“ | – |
| Benachrichtigungen | an, „Nicht stören“ (mit Profil) oder ganz aus | an, ohne „Nicht stören“ | – |
| Monitore | je Monitor echte Pixel, Skalierung, Hz, primär, gemerkte Ausgabe des Players | – | der gemerkte Monitor der Player-Ausgabe fehlt |
| Freier Speicher | Systemlaufwerk und die Zielordner von Konverter, Video-Generator und YouTube-Downloader, je Laufwerk einmal | unter 10 GB | unter 2 GB |
| Ton | Standard-Ausgabe und die gemerkten Geräte von Jingle-Player und Testtongenerator | ein gemerktes Gerät fehlt | – |
| GPU-Encoder | Hardware-Encoder aus dem Probelauf, Version von ffmpeg, ein zu alter Grafiktreiber | ffmpeg fehlt | – |

- **Nur lesend:** Der Show-Check ändert nichts am System. Unter Windows liest er Energieplan und
  Benachrichtigungen über PowerShell mit Zeitlimit (powercfg; Registry: Hauptschalter und das
  Profil von „Nicht stören“, wie Windows 11 es ablegt); scheitert ein Teil, steht die Zeile grau
  auf **„Selbst prüfen“**, die übrigen kommen trotzdem.
- **Am Mac und unter Linux** stehen Energiesparen und Benachrichtigungen grau auf „Selbst prüfen“
  (am Mac mit Knopf zu den Systemeinstellungen); Strom, Monitore, Speicher, Ton und Encoder liest
  er wie unter Windows.
- **Live:** Netzteil, Monitore und Tongeräte führt er nach, während das Fenster offen ist; der
  Rest beim Öffnen und mit „Erneut prüfen“. Kein Encoder ist nur ein Befund („Nur CPU“), keine
  Warnung; die Skalierung auch – Testbild und Player rechnen mit echten Pixeln.
- **Akku-Warnung während der Show:** Läuft etwas (dieselbe Liste wie bei „Wirklich beenden?“:
  Ausgabe, Ton, Fernsteuerung, Auftrag, verbundener Mischer) und der Rechner auf Akku, tönt sich die
  **Kopfzeile jedes Bedienfensters** gelb – Startbildschirm, Werkzeuge, kleine Fenster, nie Ausgaben –
  und zeigt im freien Platz „Läuft auf Akku – 64 %“ mit dem, was läuft; unter 20 % rot „Akku 18 % … Jetzt
  Netzteil anschließen“. Nichts rückt dabei nach unten; keine Systemmeldung (die poppte über einer
  Ausgabe auf). Mit Netzstrom oder wenn nichts mehr läuft, ist die Kopfzeile wieder normal.
  Zeigt die Info-Zeile gerade etwas, bleibt die Tönung und der Text der Warnung weicht – ruht die
  Maus (etwa auf GO), steht nach 3 s wieder die Warnung.

### Testbildgenerator

- **Arbeitsfläche** nach dem Muster des Video-Players: zwei Felder, die **Vorschau** links über
  die ganze Höhe, der **Export** als schmales Feld rechts daneben (PNG speichern, darunter Video
  mit Format, Sekunden, fps und „Video exportieren“). Die Vorschau hält das Seitenverhältnis der
  eingestellten Auflösung und wird so groß, wie ihr Feld es erlaubt (bei 1024 × 600 682 × 384 px,
  bei 1920 × 1080 1498 × 843 px); in ihrem Kopf steht die Auflösung von Ausgabe und Export. Die
  Seite scrollt nicht – bei 1024 × 600, 1366 × 768 (auch mit angehefteter Schublade) und
  1920 × 1080 liegen Vorschau und Export ganz im Fenster. In schmalen Fenstern (unter 760 px
  Breite) steht der Export unter der Vorschau.
- **Muster:** Gitter/Module (2-px-Linien genau auf der Modulgrenze: letztes Pixel des einen,
  erstes des nächsten Moduls – bei Pixelfehlern ist klar, welches Modul betroffen ist), Geometrie, Farbbalken, Graustufen, Siemensstern, Konvergenz.
- **Mapping-Testbild** zum Einrichten von Beamern, Mappings und LED-Wänden. Jedes Element hat
  einen Messzweck und lässt sich einzeln ausblenden:
  - Raster ab Pixel 0,0 mit Zellnamen (A1, B2 …), um Warp-Punkte anzusagen; Linien 2 px breit
    genau auf der Zell- bzw. Cabinet-Grenze: automatisch
    (kürzere Kante ÷ 9, bei 1080p 120 px), mit eigener Zellgröße oder per „Aus
    LED-Wall-Konfigurator“ im Cabinet-Raster samt Wandauflösung. Wahlweise in Akzentfarbe,
    damit beim Überblenden jeder Beamer sein eigenes Raster zeigt.
  - In Akzentfarbe: 1-px-Rahmen auf dem äußersten Pixel (Beschnitt), Ecken 1–4 mit
    Pixelkoordinate, Mittelachsen genau durch die Bildmitte mit kräftigen Mittenmarken an den
    Kanten, ein kräftiger Kreis (Seitenverhältnis) und ein OBEN-Pfeil für gedrehte oder
    gespiegelte Ausgänge.
  - Schwarze Mittelscheibe mit Logo, Titel, Bezeichnung und Kennung; ihr Ring in Akzentfarbe
    füllt sich Sekunde für Sekunde und wird in der nächsten Minute ebenso wieder ausgegraut (kein
    Sprung zum Minutenwechsel) – steht er, hängt die Ausgabe, auch aus der Entfernung zu sehen.
    Sekundenring und Uhrzeit lassen sich einzeln ausblenden (dann voller Ring).
  - Lineal mit Teilstrichen alle 10/50/100 px, Diagonalen.
  - Vier Messfelder, im Raster eingepasst: Farbe 100/75 %, Grau 0–100 % mit Schwarz- und
    Weißgrenze, Schärfe (Linienpaare 1–4 px), Verläufe. Bei 4:3, großen Cabinets oder fast
    quadratischen Formaten frei in den Ecken; bei zu wenig Platz entfallen sie.
  - Kennung: Bezeichnung (z. B. „Beamer links“), Auflösung, Seitenverhältnis und laufende
    Uhrzeit (ausblendbar); ohne Mittelscheibe auf Schildern über und unter der Mitte.
  - Akzent- und Hintergrundfarbe frei wählbar oder per Schnellwahl. Raster, Lineal und Schrift
    passen sich dem Hintergrund an (hell auf dunkel, dunkel auf hell).
- **Bewegte Muster:** Pixelcheck-Loop, Scroll, Timecode, AV-Sync (siehe Testton).
- **Vollbild-Ausgabe** auf wählbarem Monitor, pixelgenau und live (oder als Fenster).
- **Testton** – „Ton“ in der Ausgabe-Leiste, eingestellt im Bereich „Ton“ der Schublade (Gruppe
  „Ausgaben“; Testbild und Auflösung stehen unter „Inhalt“),
  gespielt auf dem gewählten Ausgabegerät. Dieselben Signale (ohne AV-Sync) gibt es als eigenes
  kleines Werkzeug, auch am Handy: [Testtongenerator](#testtongenerator).
  - Sinus mit freier Frequenz (Schnellwahl 50 Hz, 100 Hz, 440 Hz, 1 kHz, 10 kHz), Sweep 20 Hz –
    20 kHz (logarithmisch, Dauer einstellbar), rosa und weißes Rauschen, Metronom (Tempo,
    Schläge je Takt, betonte Eins; ein neues Tempo gilt ab dem nächsten Schlag, ohne neu bei der
    Eins anzufangen), Polaritätspuls für Polaritätsprüfer.
  - Kanal-Kennung: 1 kHz auf beiden Kanälen, links setzt er einmal aus, rechts zweimal je 4 s
    (angelehnt an GLITS der BBC) – vertauschte Kanäle hört man sofort. Alle übrigen Signale
    wahlweise auf beiden Kanälen, nur links, nur rechts, sekündlich abwechselnd oder
    **gegenphasig** (rechts mit gedrehter Polarität: mittig vor einem richtig verkabelten Paar
    klingt es dünn und ortlos – klingt es schon bei „Beide“ so, ist ein Lautsprecher verpolt).
  - Pegel als Spitzenpegel in dBFS, Vorgabe −18 dBFS; gedeckelt bei −6 dBFS. Dauertöne werden
    beim Start über 0,5 s eingeblendet, Metronom und Polaritätspuls beginnen gleich mit dem
    ersten Schlag; ein Signalwechsel wird übergeblendet – schont Ohren und Hochtöner. Rauschen
    hat seine Spitzen begrenzt: der Effektivwert liegt 12 dB unter dem Pegel. Hängt das Fenster
    kurz, holt der Ton verpasste Klicks und Pulse nicht nach (sie klängen sonst übereinander).
  - **AV-Sync:** Das Testbild „AV-Sync“ blitzt zu jeder vollen Sekunde weiß, im selben Moment
    piept der Ton. Ein Messgerät oder ein Zeitlupen-Video vor der Wand zeigt die Verzögerung des
    Bildwegs (LED-Prozessor, Beamer). Die Ausgabelatenz des Rechners ist im Ton schon
    herausgerechnet; mit „Versatz Ton“ an einem direkt angeschlossenen Monitor auf 0 eichen.
    Wählt man eines von beiden, zieht das andere mit; exportieren lässt es sich nicht (nur live).
  - Der Ton endet beim Verlassen des Werkzeugs.
- **Export** als PNG oder Video: H.264 mit festgelegter Rec.-709-Farbmatrix (farbtreu auf
  HD-Playern) oder HAP Q.
- **Vorlagen** (Menü „Vorlagen ▾“ in der Ausgabe-Leiste): Testbild, Auflösung und Anzeige unter
  einem Namen speichern, laden und löschen.

## Steuerung

### OSC-Steuerung

Frei belegbares Steuerpult, das OSC an MadMapper & Co. sendet.

- **Kacheln:** Fader (horizontal/vertikal), Poti (absolut oder Endlos-Encoder), Taster, Schalter,
  Auswahl (1 aus n), Bank (Taster, Schalter oder Poti; Spalten einstellbar), XY-Pad, Farbe
  (H/R/G/B/A, Hex, Pipette), Label und Anzeige. Die Anzeige zeigt eingehende OSC-Zahlen oder -Texte
  oder die Restzeit des Video-Players.
- **NovaStar-Kacheln:** Helligkeit (Fader und Knöpfe), Fade to Black, Freeze, Blackout und
  Preset-Auswahl – über dieselbe Verbindung wie die NovaStar-Steuerung.
- **Anordnen:** feines Raster im Edit-Modus, Kacheln frei verschiebbar (sie überlappen nicht und
  rücken beim Loslassen auf die nächste freie Stelle), per Eckgriff skalierbar mit Mindestgröße je
  Typ. Jede Kachel hat ihre OSC-Adresse; gleiche Typen werden beim Hinzufügen durchnummeriert.
  „Duplizieren“ und „Entfernen“ stehen im Edit-Modus oben rechts an der Kachel, sobald die Maus darüber
  steht, man sie mit Tab erreicht oder mit dem Finger bedient.
- **Geräte-Vorschau** (Handy/Tablet, drehbar) zeigt die Fläche im Geräterahmen.
- **Projekte und Sets:** Ein Projekt bündelt mehrere Sets (je eine Bedienfläche, als Tabs). Der
  Projekt-Titel ist das erste Adresssegment neuer Kacheln (z. B. `/mottl/fader`); ein Projekt
  lässt sich als Vorlage für neue speichern („Default“). Edit-/Live-Umschalter und „Widget“ in der
  Set-Zeile, Ziel (Host:Port), Handy und OSC-Monitor in der Ausgabe-Leiste. In der Schublade oben
  das gewählte Widget (nur solange eines gewählt ist), dann „Handy“, unter „Erweitert“
  zugeklappt Verbindung und NovaStar.
- **Bedienung:** Fader, XY-Pad und Farbregler ziehen relativ (kein Sprung zum Klickpunkt).
- **Senden** per UDP aus dem Hauptprozess mit eigenem OSC-Codec; Host und Ports einstellbar
  (Vorgabe wie MadMapper 6: senden an 8010, empfangen auf 9000).
- **Feedback** (optional): eingehende Werte stellen passende Kacheln nach; dazu ein OSC-Monitor im
  eigenen Fenster (Knopf in der Ausgabe-Leiste; es zeigt beim Öffnen gleich die letzten
  Nachrichten) und ein Learn-Modus (die nächste eingehende Adresse geht ins gewählte Widget).
- **Handy-Fernsteuerung** mit derselben Oberfläche; Sets lassen sich auch dort umschalten.

### NovaStar-Steuerung

Steuert NovaStar-LED-Prozessoren (NovaPro UHD Jr & Co.) über TCP 5200 – Vorabversion. Ein kleines
Werkzeug im eigenen Fenster, das neben der Show steht wie ein Bedienfeld (seit W4, Dezember 2026;
vorher eine Seite im Hauptfenster, bei 1024 × 600 um 96 px zu hoch). Nur in der App, nicht in der
Handy-PWA: Die Verbindung hält der Hauptprozess, sie bleibt bestehen, wenn das Fenster zugeht. Bis du
sie trennst, schläft der Rechner nicht ein.
Verdeckt läuft das Fenster ungedrosselt weiter, damit das Ausblenden nicht stockt.

- **Verbindung** oben: Prozessor-IP und Port (ab Werk 5200) mit „Verbinden“ (auch mit Enter).
  Verbunden schrumpft die Karte auf eine Zeile mit der Adresse und „Trennen“; ein Fehler steht
  als rote Meldung darunter. IP und Port bleiben gemerkt.
- **Bedienung** in einer Karte: Helligkeit als großer Schieber mit dem Wert in Prozent, darunter
  **Blackout**, **Einfrieren** und **Fade to Black** als Knöpfe – rot nur, solange sie auf der
  Wand wirken. Blackout und Einfrieren teilen sich am Gerät einen Anzeigemodus (nur eines
  gleichzeitig); Fade to Black ist eine weiche Rampe und blendet beim zweiten Klick wieder auf.
  Darunter die **Presets** 1 bis 8 als Knopfgruppe (das zuletzt abgerufene ist gedrückt), alle
  bis 26 über die Nummer und „Abrufen“. Ohne Verbindung ist alles gesperrt.
- **Zugeklappt:** „Ausblenden“ (Dauer und Ziel-Helligkeit des Wieder-Aufblendens, leer = der Wert
  davor; zugeklappt steht die Kurzfassung „2 s · zurück auf den letzten Wert“) und „Roh-Befehl“
  (Hex-Feld, Prüfsumme anhängen, „Senden“). Was offen ist, bleibt gemerkt.
- **Platz:** verbunden 520 × 509 px, getrennt 584 px hoch, beide Karten offen 737 px (Fenster
  einschließlich Kopfzeile, gemessen am 20. Dezember 2026) – verbunden passt es auch auf einen
  Laptop mit 552 px Arbeitsfläche.
- Die Anzeige zeigt den zuletzt gesendeten Stand, nicht den des Geräts; nach dem Schließen des
  Fensters beginnt sie wieder bei 100 %.
- Eigener, abhängigkeitsfreier Paket-Codec (Header 0x55AA + Prüfsumme); die Befehlsbytes sind
  gegen das Bitfocus-Companion-Modul abgeglichen, die Prüfsummen per Unit-Test gesichert.
- Roh-Befehl-Sender für andere Modelle.
- Die IP lässt sich im Netzwerk-Scanner übernehmen: Das Fenster öffnet sich (oder kommt nach vorn)
  mit der IP im Feld, der Scanner bleibt offen.
- Auch als Widgets in der OSC-Steuerung nutzbar – und damit am Handy.

### ATEM-Steuerung

Bedient Blackmagic-ATEM-Mischer über das Netzwerk (UDP 9910), mit Rückmeldung vom Mischer. Aufgebaut
wie ein Pult: Die Seiten Mischen, Keyer, Makros, Medien und AUX liegen links auf Reitern, rechts steht
auf jeder Seite die Spalte „Übergang“ mit Stil, Dauer, Cut, Auto, Hebel und Fade to Black. Was der
Mischer nicht kann, fehlt. SuperSource, Multiview und Ton folgen, siehe
[Gesamtplan](PLAN.md#at--atem-steuerung) und den Entwurf [PLAN-ATEM.md](PLAN-ATEM.md).
Der Mischer braucht Ethernet, USB allein genügt nicht.

- **Jede Art Knopf sieht überall gleich aus:** Massiv (hell im dunklen Design) löst sofort aus: Cut,
  Auto, Makros, DSK-Auto. Rot ist auf Sendung, Grün liegt in der Vorschau. Gelb ist gewählt und wirkt
  erst beim nächsten Übergang: Stil, Dauer, „Mit Übergang“. Gelb bleibt Gelb, auch wenn die
  Akzentfarbe der App eine andere ist.
- **Leiste „Mischer“:** Adresse, Verbinden/Trennen, Probebetrieb und Sperre, rechts Modell und
  Status. „Beim Start verbinden“ und das Modell des Probebetriebs stehen in der Schublade unter
  „Erweitert“ (zugeklappt, wie die Tastatur); die Schublade ist hier anfangs zu: Das Bedienfeld
  braucht den Platz.
- **Eine Verbindung im Hintergrund:** Sie läuft weiter, wenn das Werkzeug zugeht, hält Rechner und
  Bildschirm an (auch im Probebetrieb) und belegt immer genau einen Platz am Mischer. Bricht sie ab,
  zeigt das Werkzeug das rot, sperrt die Knöpfe und verbindet sich von selbst neu; bis dahin bleibt
  der letzte Stand ausgegraut stehen.
- **Programm und Vorschau:** Reihen mit allen Quellen, die der Mischer für diese M/E meldet, mit
  seinen Namen. Die Eingänge stehen groß vorn, darunter kleiner Media-Player, SuperSource, Farben,
  Schwarz und Farbbalken. Das Key-Signal der Media-Player fehlt hier, es ist nur Quelle für Keyer.
  Hat der Mischer mehrere M/Es, gibt es eine Auswahl, die für alle Seiten und die Spalte gilt.
- **Die Knöpfe zeigen den Mischer:** Ein Knopf leuchtet erst, wenn der Mischer es gemeldet hat, bis
  dahin pulsiert er. Änderungen am Hardware-Panel oder in ATEM Software Control erscheinen ebenso.
- **Cut, Auto, Hebel:** Der Hebel nimmt in der Spalte den Platz, der übrig ist, und wächst mit dem
  Fenster (mindestens 200 px). Er bleibt wie ein echter Griff nach dem Übergang am Ende stehen und
  fährt beim nächsten von dort zurück, auch wenn Auto oder das Panel geschaltet haben. Am Ende lässt
  er sich ohne Absetzen gleich wieder zurückziehen, das ist dann der nächste Übergang. Beim Ziehen
  gehen rund 30 Werte je Sekunde hinaus, immer der neueste. Reicht die Fensterhöhe nicht, scrollt
  die Spalte, statt Knöpfe zu stauchen.
- **Übergang:** Mix, Dip, Wipe und DVE, Stinger, wenn der Mischer ihn hat. Die Dauer gilt in echten
  Bildern des Videoformats, daneben stehen die Sekunden; Schnellwahl 0,5, 1 und 2 s. Ab 50p zählt der
  Mischer in Schritten von zwei Bildern, dort gibt es nur gerade Zahlen: 50 Bilder bei 50p sind 1
  Sekunde. Beim Stinger bestimmt der Clip die Länge. Die Dauer für Fade to Black steht daneben.
- **Fade to Black** verlangt einen zweiten Klick innerhalb von 3 Sekunden, in beide Richtungen.
- **Keyer-Streifen:** je Keyer eine Spalte (Bild, Key 1…, DSK 1…). „Auf Sendung“ schaltet sofort und
  ist rot, solange an. „Mit Übergang“ wählt in Gelb, was der nächste Übergang mitnimmt, mindestens
  eines bleibt gewählt; bei DSKs ist das die Verknüpfung (Tie). DSKs blenden mit „Auto“ über ihre
  Dauer. Darunter stehen die ersten acht Makros.
- **Seite Keyer:** nur Einrichtung: Fill und Cut je Keyer, Cut nur bei Luma, für DSKs die Dauer für
  Auto. Geschaltet wird im Streifen auf „Mischen“, hier zeigt eine rote Marke, was auf Sendung ist.
  Die Art eines Upstream-Keyers wird angezeigt, geändert wird sie am Mischer.
- **Seite Makros:** alle belegten Plätze mit Name und Beschreibung, Start, Stopp und „Weiter“ für
  Makros, die an einer Pause warten. Angelegt werden sie am Mischer oder in ATEM Software Control.
- **Seite Medien:** Was zeigt jeder Media-Player? Inhalt aus dem Media-Pool, bei Clips Abspielen, Zum
  Anfang und Schleife. Hochgeladen wird in ATEM Software Control.
- **Seite AUX:** Quelle je Ausgang, Namen und Zahl meldet der Mischer. Die Änderung wirkt sofort auf
  das, was dort angeschlossen ist.
- **Sperre:** nimmt auf allen Seiten Knöpfe, Felder, Hebel und Tastatur aus der Bedienung und bleibt
  gemerkt. Seite und M/E lassen sich weiter ansehen, die M/E aber nicht umstellen.
- **Tastatur:** 1–9 Vorschau, Umschalt + 1–9 Programm, Leertaste Cut, Eingabe Auto, auf der Seite
  „Mischen“. Nicht in Textfeldern, eine gehaltene Taste zählt einmal.
- **Probebetrieb:** ATEM Mini, ATEM Mini Extreme oder eine Constellation mit vier M/Es ohne Gerät,
  zum Üben und um die Oberfläche für andere Mischer-Größen zu sehen. Übergänge laufen Bild für Bild.
- **Unbekannte Firmware:** Das Protokoll ist nicht offiziell dokumentiert. Meldet der Mischer eine
  neuere Version, als die eingebaute Bibliothek kennt, warnt das Werkzeug.

### Netzwerk-Scanner

Findet Geräte im lokalen Netz und zeigt IP, Hersteller (aus der MAC-Adresse), Gerätetyp und –
wo das Gerät es meldet – Modell, Namen und Firmware („Midas M32 · FOH · Firmware 4.06“). Adapter,
„Nur zuhören“, „Scannen“/„Stopp“ und der Fortschritt stehen in der Leiste „Scan“ (bernstein,
solange er läuft); Einstellungen braucht der Scanner keine.

- **Adapter:** Die Auswahl nennt das Netz, z. B. „WLAN – FRITZ!Box 7530“, und ohne erkannten
  Netznamen das Gerät dahinter, z. B. „Ethernet 2 – Microsoft Loopbackadapter“. Die Namen kommen
  kurz nach dem Öffnen nach (Windows: Netzprofile und Adapter, macOS: Hardware-Anschlüsse, Linux:
  NetworkManager). Vorgewählt ist der zuletzt gewählte, auch wenn er in einem anderen Netz eine neue
  Adresse hat; beim ersten Mal der erste mit einem Netz, nicht ein Anschluss ohne DHCP
  (169.254.…), den Windows gern zuerst nennt. Der ganze Scan läuft über den gewählten Adapter.
- **Typen nach Aufgabe:** LED-Prozessor, Video-Mischer, Mischpult, Funk, Kamera, Video/Streaming,
  Projektor, Licht, Audio, Drucker, Computer, Handy/Tablet, Router, Web-Gerät. Woran ein Gerät
  erkannt wurde, steht im Titel des Typ-Etiketts („erkannt über: Antwort auf /xinfo“). Was das
  Gerät selbst sagt, schlägt jede Vermutung: die Antwort auf eine Rundfrage vor dem
  ATEM-Handshake, vor Bonjour, vor MAC und Port zusammen, vor der MAC allein, vor dem Port allein.
  Dienste wie NDI und Dante sagen, was ein Gerät kann, nicht was es ist – sie zählen erst nach
  allem anderen außer der Web-Oberfläche.
- **Was der Scan sendet** – nur lesend und nur, was die Hersteller zum Finden vorsehen; einmal je
  Klick auf „Scannen“, nie im Hintergrund:
  - **Anklopfen** an 16 TCP-Ports je Adresse: aufbauen, sofort schließen, kein Byte Inhalt.
    Typische AV-Ports wie NovaStar 5200 und 15200 (VX Pro), RTSP, PJLink, HTTP, SSH, RDP. Nie an
    Ports, die nur eine Verbindung zulassen (Allen & Heath 51325); NovaStar COEX 8001 nicht, weil
    der Port allein nichts belegt (auch Samsung-Displays nutzen ihn).
  - **Rundfragen** an die Broadcast-Adresse des Adapters, je höchstens zweimal (300 ms Abstand):
    `/xinfo` an UDP 10023 (Midas M32, Behringer X32) und 10024 (Behringer X-Air, Midas MR),
    `WING?` an UDP 2222 (Behringer WING). Die Pulte melden Modell, Namen und Firmware – so suchen
    auch ihre eigenen Apps; kein Abo, keine Anmeldung.
  - **Bonjour** (mDNS) mit TXT-Einträgen: Fragen nach rund 30 Diensttypen – ATEM
    (`class=AtemSwitcher`), HyperDeck, Videohub, Yamaha, Sennheiser (SSC, Modell aus TXT), Shure,
    Riedel, Luminex, Epiphan, OSEE, Ember+, Dante, NDI und die allgemeinen (Web, Drucker, Kameras).
    Diensttypen, die ein Gerät aufzählt, fragt er je einmal nach (höchstens 20). Hält das System
    Port 5353, fragt er von einem freien Port – dann antworten die Geräte direkt.
  - **ATEM-Handshake** an UDP 9910 nur noch als Rückfall: an Geräte mit Blackmagic-MAC, die sich
    nicht per Bonjour gemeldet haben. Er wird nie bestätigt – ohne bestätigte Sitzung nimmt ein
    ATEM keine Befehle an.
  - Zusammen bekommt jedes Gerät höchstens 16 Verbindungsversuche (ein ATEM ohne Bonjour dazu
    einen Handshake); ins ganze Netz gehen sechs kleine Rundfragen und gut 30 Bonjour-Fragen.
    Nichts davon ändert eine Einstellung, schaltet eine Quelle oder bleibt verbunden. Ein Test
    hält jedes erlaubte Paket Byte für Byte fest.
- **Nur zuhören** (Schalter in der Leiste, gemerkt) – für Netze mit Geräten im Einsatz: kein
  Anklopfen, kein Handshake, kein Nachfassen einzelner Adressen, nur Bonjour, die Rundfragen und
  die ARP-Tabelle des Rechners; nach etwa 2,5 s fertig. Findet weniger: keinen Projektor, einen
  NovaStar nur, wenn der Rechner ihn schon kennt.
- **Hersteller** aus dem MAC-Register des IEEE, gefiltert auf AV-Hersteller, auch die kleinen
  Blöcke mit 28 und 36 Bit (`node scripts/oui-av.mjs` erzeugt die Tabelle neu). Die MAC allein
  setzt den Typ nur bei Herstellern, deren Geräte fast immer einer Art sind: NovaStar,
  Colorlight, Megapixel (LED-Prozessor), Sennheiser und Shure (Funk). Eine Blackmagic-MAC heißt
  nur „Video“, bis Bonjour oder der Handshake mehr sagt. Allen & Heath und Brompton stehen
  (Dezember 2026) nicht unter eigenem Namen im Register – sie erkennt der Scanner noch nicht.
- **Große Netze:** Über 1024 Adressen tastet der Sweep nur das /24 um die eigene Adresse ab. Das
  betrifft auch Geräte ohne DHCP: Sie geben sich selbst eine Adresse irgendwo in 169.254.x.x (/16).
  Was die ARP-Tabelle des Adapters, Bonjour oder eine Rundfrage im selben Netz kennt, wird
  trotzdem gefunden und gezielt abgetastet, auch ein ATEM am direkten Kabel.
- Gerätetyp und Symbol lassen sich überschreiben (an der MAC gemerkt; früher gemerkte Typen
  „NovaStar“ und „ATEM“ heißen jetzt „LED-Prozessor“ und „Video-Mischer“), eigene Bezeichnungen
  vergeben.
- Web-Oberfläche eines Geräts öffnen, seine IP an die NovaStar-Steuerung bzw. die
  NovaStar-Kacheln der OSC-Steuerung übergeben oder **Handbücher** in der Manuals-Bibliothek
  suchen: nach dem gemeldeten Modell, sonst nach dem Hersteller (aus „Xi'an NovaStar Tech Co.,
  Ltd.“ wird die Suche „NovaStar“).

### DMX-Dip-Schalter

DMX-Startadresse in Dip-Schalter umrechnen und zurück (binär, 9 Schalter, 1–511). Wie an den
Geräten ist die Adresse die Summe der eingeschalteten Werte: Schalter 1 an = Adresse 1, alle neun
an = 511; alle aus ist keine Adresse, das Feld bleibt dann leer. Adresse 512 geht nur mit einem
zehnten Schalter (Wert 512), wenn das Gerät ihn für die Adresse nutzt. Die Adresse steht im Feld,
darunter die Schalter und die Binärzahl. Jeder Schalter sagt Vorlesewerkzeugen, welcher er ist und
ob er an ist („Schalter 3, Wert 4“).

## Bild & Projektion

### LED-Wall-Konfigurator

Aufgebaut wie die anderen Werkzeuge: Die **Leiste „Projekt“** hat das Menü **„Datei“** für
[Projektdateien](#projektdateien-und-projektordner), die **Wand-Wahl**, **Drucken / PDF** für die
Doku (Hoch oder Quer stellt man in der Druckvorschau ein) und übergibt das Material an die [Packliste](#packliste); rechts stehen Projekt
und Kunde. Die **Schublade** hält alles, was die Wand festlegt, die **Arbeitsfläche** zeigt, was
daraus folgt – auf dem Laptop (ab etwa 1366 × 768) ohne Scrollen.

- **Mehrere Wände** in einer Planung (bis 20, z. B. ein Laptop bespielt zwei kleine Wände): Das
  Menü „Wand“ in der Leiste wählt eine Wand, legt eine neue an, dupliziert oder entfernt die
  gewählte. Jede Wand hat eigenen Namen, Modul, Maße, Aufbau, Curving und Verkabelung; Projekt
  und Kunde gelten für alle. PDF-Doku und Vorlagen gelten für die gewählte Wand, die Packliste
  und die Projektdatei für alle.
- **Vorlagen** (Menü „Vorlagen ▾“ in der Leiste): eine Wand unter dem Projektnamen speichern;
  laden ersetzt die gewählte Wand, die übrigen Wände und die Verbindung zur Datei bleiben.
- **Modul** als drei große Knöpfe oben in der Arbeitsfläche, je genau über zwei Kennzahlen
  (Bestand: 496-2,0 / uS2+ / rX3ioBF): oben der Name groß und fett, darunter Pixelabstand und Art
  („PP 2,06 mm · Indoor Fine-Pitch“), beim uS2+ dazu „Curving“. Das gewählte Modul ist in der
  Akzentfarbe gefüllt, vor jedem Namen ein Auswahlkreis; mit der Maus darüber färben sich Rahmen
  und Fläche, der Tooltip nennt Typ, Pixelabstand, Auflösung und Maß. Ab fünf Modulen eine
  ebenso hohe Auswahlliste an derselben Stelle. Die Knöpfe zeigen das Modul der gewählten Wand
  (Skizze: [led-wall-modul-knoepfe.svg](bilder/led-wall-modul-knoepfe.svg), B28).
- **Schublade:** Wand (Name, Breite, Höhe – gerundet auf ganze Module –, Ground-Stack oder
  fliegend), beim uS2+ die Curving-Form, Prozessor und **Strom** (Netzspannung, Absicherung je
  Kreis); unter „Erweitert“ zugeklappt Projekt und Kunde. Ab Werk scrollt sie bei 1366 × 768
  nicht (582 px, mit Linien 533; vorher 820).
- **Kennzahlen:** Auflösung mit Seitenverhältnis, Module (Spalten × Reihen), Größe (mit Fläche
  bzw. abgewickeltem Bogen), Gewicht, maximale Leistung (Strom bei der eingestellten
  Netzspannung, ab Werk 230 V), Ballast bzw. Last an der Traverse.
- **Zeichenfläche** mit Reitern, so groß wie das Fenster:
  - **Ansicht:** Vorderansicht mit Modulraster, 16:9-Nutzfläche und den schwarzen Rändern (in
    Pixeln), Maßketten in Metern und Pixeln; Ground-Stack auf seinen Standfüßen mit einer Person
    (1,80 m) zum Größenvergleich, fliegend an der Traverse.
  - **Draufsicht** (nur uS2+): die Curving-Form in voller Größe mit Radius, Modulen je Reihe,
    Bogen, belegter Grundfläche B × T, Gewicht je Reihe und Winkelverteilung. In der Zeichnung
    überlappt keine Beschriftung eine andere, ein Modul oder eine Linie – dieselbe Zeichnung im
    PDF und im Curving-Rechner: Die Winkel stehen außerhalb der Kurve (hinter der Wand),
    waagrecht lesbar; passen sie nicht einzeln nebeneinander, steht je Gruppe gleicher Winkel
    eine Beschriftung („40 × 1°“, „5 × 2,5°“). Beim Kreissegment ist die Stichhöhe eine
    Maßlinie rechts neben der Wand wie in einer technischen Zeichnung (Hilfslinien vom Scheitel
    und von der Sehne, Pfeile, daneben „h: 0,509 m“), „Sehne: … m“ steht unter der Sehne. Der
    Rand wächst mit der Schrift, nicht mit der Wand – auch bei 20 m Breite wird nichts
    abgeschnitten. Wird es eng, fällt zuerst „↓ Publikum“ weg, dann die Winkel (sie stehen in der
    Winkelverteilung darunter); die Wand bleibt mindestens halb so groß wie ohne sie.
  - **Signal** und **Strom:** zeichenbare Pläne mit farbcodierten Ketten – Modul anklicken weist
    es der gewählten Kette zu, Spalten- und Zeilenköpfe ganze Linien; die Ketten-Knöpfe zählen
    ihre Module, die Zellen wachsen mit dem Platz.
  - **Kabelverlauf** je Kette, nur von Hand: **Startecke** ihres Bereichs plus **waagrecht oder
    senkrecht** (Schlange wie in NovaLCT) – oder **Zeichnen** und mit gedrückter Maustaste über
    die Module ziehen (am letzten Modul ansetzen verlängert). Pfeile in Kettenfarbe zeigen den
    Weg, der Punkt den Start, gestrichelt eine lange Brücke zwischen nicht benachbarten Modulen.
    Ohne Startecke und Zeichnung hat eine Kette keinen Verlauf („S2 ohne Verlauf“); kommen nach
    dem Zeichnen Module dazu, stehen sie hinten an („nachzeichnen“).
  - **Prozessor und Ports:** Schublade „Prozessor“ – ab Werk der Prozessor des Bestands für das
    Modul (496-2,0 und rX3ioBF: NovaPro UHD Jr, uS2+: Tessera S8), wählbar VX4S oder ein
    eigener mit eigenen Werten; Farbtiefe und Bildrate; „Backup-Leitung für neue Ketten“. Bei
    mehreren Wänden desselben Moduls „Prozessor teilen mit“ – dann laufen die Ports fortlaufend
    und die Kapazität zählt gemeinsam. Je Signalkette in der Verlauf-Leiste **Port** (ab Werk
    fortlaufend) und **Backup** mit eigenem Port (beim Tessera als Portpaar 1 → 2, 3 → 4); im
    Plan steht dann ein „B“ am letzten Modul. **Backup bei allen an/aus** (ebenfalls in der
    Verlauf-Leiste) schaltet alle Signalketten der Wand auf einmal und setzt die Vorgabe für neue
    Ketten mit; fest gewählte Backup-Ports bleiben. Bei NovaStar wählt die Schublade, wohin die
    Backup-Leitungen gehen: **Paare** (Haupt 1 → Backup 2, 3 → 4 …, wie bisher) oder **Hälften**
    (Haupt auf der ersten Hälfte der Ports, Backup auf demselben Platz der zweiten: beim UHD Jr
    1 → 9, 2 → 10; ist der Platz fest vergeben, der nächste freie der zweiten Hälfte). Die Karte **Signal** neben dem Plan zeigt Ports,
    Grenze je Port (kleinerer Wert aus Prozessor und Empfangskarte, Werte aus den Handbüchern),
    Last je Kette und warnt – über der Grenze je Port, zu viele Ports, zu viele Pixel gesamt,
    zu breit oder hoch für den Prozessor, Backup nicht am Partner-Port, doppelter Port.
  - **Glasfaser-Strecke (CVT10):** in der Schublade „Prozessor“ (nur NovaPro UHD Jr) – Variante
    S (Singlemode, bis 10 km) oder M (Multimode, bis 300 m), Länge der Faser und die Redundanz
    der Strecke: keine, **Faser redundant** (zweite Faser von OPT3/OPT4 in dieselbe Box) oder
    **Hot-Backup** (zweite CVT10, die die Kettenenden vom selben Port speist – dann braucht keine
    Kette einen Backup-Port am Prozessor, ab Werk hat jede eine Backup-Leitung). Ports 1–8 gehen
    an eine Box (OPT1), 9–16 an eine zweite (OPT2). Unter der Länge steht, welche Stücke aus dem
    Lager dafür gehen (Singlemode LC-LC 1, 3, 20, 50, 100 m). Die Karte **Signal** nennt Boxen
    und Fasern, die Liste „B 3 (2. CVT10)“; warnt bei Multimode über 300 m. Bei geteiltem Prozessor gilt
    die Strecke der Wand, die ihn hat.
  - **Stromkreise und Phasen:** Je Stromkette in der Verlauf-Leiste **Kreis** (frei, z. B. „F3“)
    und **Phase** L1–L3. Ohne Phase verteilt die Rechnung die Kreise als Vorschlag auf die
    jeweils schwächste Phase (in Klammern, gespeichert wird er nicht); Ketten am selben Kreis
    zählen zusammen und liegen auf einer Phase. Die Karte **Strom** zeigt je Kette Module,
    Strom bei Maximalleistung, Kreis und Phase, darunter die Last je Phase, und warnt: Kette oder
    Kreis über der Absicherung (mit „höchstens n Module je Kreis“), ein Kreis auf zwei Phasen,
    Phasen deutlich ungleicher belastet als nötig; Kreise nah an der Absicherung bekommen den
    Hinweis, nacheinander einzuschalten (Einschaltstrom).
  - **Signal + Strom** nebeneinander (untereinander, wenn das Fenster dafür zu schmal ist) und
    **Vorne/Hinten**: Von hinten sind die Pläne gespiegelt und groß beschriftet, Spalten- und
    Kettennummern bleiben am Modul. Die PDF-Doku druckt die Pläne mit Pfeilen in der gewählten
    Blickrichtung, dazu Prozessor, Ports und Last je Signalkette (mit Glasfaser-Strecke) sowie
    Netz, Kreis, Phase und Strom je Stromkette.
- **Daneben:** Signal, Strom (typisch und maximal in W und A, Ketten, Phasen), Aufbau (LSU-Füße,
  Ballast je Fuß und gesamt bzw. Gewicht an der Traverse) und die Daten des Moduls (mit IMs je
  Modul). Ist die Arbeitsfläche schmal,
  stehen Zeichnung und Daten untereinander.
- **Curving-Planung** für uS2+: Vollkreise mit gleichem Winkel je Modul zur Auswahl, Kreissegment
  (auch als Start für den Builder), freier Segment-Builder und Squircle. Die Form bestimmt
  Modulzahl und Breite der Wand mit.
  - **Kreissegment:** Die **Vorgabe** sagt, was die Breite der Wand meint. **Sehne** (gerade
    gemessen): gesucht wird der größte Bogen – die meisten Module, dann der größte Winkel –, der
    in Breite × Stichhöhe passt, gemessen an der gebauten Form; höchstens ein Halbkreis, damit
    die Enden nicht nach innen biegen (Sehne 4 m, Stichhöhe 2 m: 12 Module mit 180°). Mehr als
    ein Halbkreis nur, wenn die Stichhöhe größer ist als die halbe Sehne. **Bogenlänge**: die
    LED-Fläche entlang der Kurve, auf ganze Module gerundet (6 m sind 12 Module) – so lassen sich
    bei fester Breite Stichhöhen ausprobieren, die Modulzahl bleibt. Weil die Winkel im
    2,5°-Raster liegen, gibt es dazu nur bestimmte Stichhöhen: Gebaut wird die baubare, die der
    eingegebenen am nächsten liegt („baubar: 0,509 m · 35°“). Darunter die **Liste aller baubaren
    Stichhöhen** bis zum Halbkreis mit Sehne, Radius und Gesamtwinkel (bei 12 Modulen 72 Zeilen),
    gemessen an der gebauten Form, nicht am Idealkreis; die gewählte ist markiert und steht beim
    Öffnen in der Mitte, ein Tipp übernimmt eine Zeile. Ist die Stichhöhe tiefer als die tiefste
    oder flacher als die flachste Form, sagt es ein Hinweis, gebaut wird die Form am Rand der
    Liste. Umschalten lässt die Zahlen stehen, nur ihre Bedeutung wechselt. **Radius**:
    Bogenlänge (wie oben) und Radius des Kreises, auf dem die Wand stehen soll – für Vorgaben wie
    „5 m Radius“. Genau baubar ist ein Kreis nur mit gleichem Winkel je Modul (2,865 m: 12 × 10°);
    sonst wird unter allen Formen der Bogenlänge die gebaut, deren Vorderkante am wenigsten neben
    dem Kreis liegt – die Wandmitte auf dem Kreis, gemessen an der gebauten Form (6 m und 5 m:
    65°, 5 × 5° · 2 × 7,5° · 5 × 5°, „baubar: ± 2,6 cm · 65°“; die Zeile mit dem nächsten
    mittleren Radius, 70°, läge 9,8 cm daneben). Keine Liste, der Radius legt die Form fest.
    Grenzen mit Hinweis: unter 0,637 m (45° je Modul) keine Form; mehr als ein Halbkreis wird der
    Halbkreis („Mit 1,5 m Radius sind 6 m mehr als ein Halbkreis (229°) – gebaut wird der
    Halbkreis. Bis dahin passen 9 Module.“); flacher als 2,5° in Summe die flachste Form. Ohne
    Eingabe gelten 5 m. Draufsicht und PDF zeigen alle drei Vorgaben gleich; die Kennzahl „Radius“
    zeigt beim Radius den vorgegebenen und die Abweichung („5 m · ± 2,6 cm“), das PDF ebenso in der
    Zeile unter „Curving“.
- **PDF-Projektdoku** inklusive Draufsicht, Winkeln und Verkabelungsplänen. Die Draufsicht ist
  dort höchstens 280 px (quer) bzw. 420 px (hoch) hoch: Ein Vollkreis steht mit der
  Winkelverteilung auf der ersten Seite, die Verkabelung beginnt auf der zweiten.

### Curving-Rechner (uS2+)

Das Curving des LED-Wall-Konfigurators als kleines Werkzeug – zum schnellen Rechnen vor Ort, in
der App im eigenen Fenster und am Handy (PWA). Gerechnet wird mit demselben Kern wie im
Konfigurator, die Formen sind gleich; Builder und Squircle gibt es nur dort, eine Übergabe in den
Konfigurator noch nicht.

- **Eine Karte „Curving · uS2+“**, im Kopf rechts die **Form** (Segment | Kreis) als kleine
  Knopfgruppe: oben fest die Antwort – Module und Gesamtwinkel groß, rechts
  der Radius, darunter Sehne, Stichhöhe und Fläche B × T der gebauten Form (mit Modultiefe); beim
  Vollkreis Winkel je Modul, Durchmesser und Umfang. Der Radius ist der des Kreises mit gleicher
  Bogenlänge und gleichem Gesamtwinkel; bei flachen Bögen stehen außen gerade Module, dort ist
  die Form kein Kreisbogen – das sagt das ⓘ am Radius. Bei der Vorgabe Radius steht dort der
  vorgegebene Radius und darunter, wie weit die Form höchstens danebenliegt („± 2,6 cm“ oder
  „genau“) – in einer eigenen Zeile, damit die Antwort beim Tippen nicht umbricht.
- **Draufsicht** wie im Konfigurator mit Sehne und Stichhöhe. Am Handy füllt sie den Platz, der auf
  der Seite frei ist: mindestens 96 px hoch, ein Segment bis 144 px, ein Kreis bis 240 px. Auf einem
  Handy üblicher Größe sind ein flacher Bogen und ein Halbkreis damit gleich breit, ein Kreis ist etwa
  dreimal so groß wie früher. Die Höhe hängt nur am Handy und an „Segment | Kreis“, nicht an der
  gebauten Form – beim Tippen verrutscht darunter nichts. Keine Beschriftung überlappt (wie im
  Konfigurator): Winkel außerhalb der Kurve, bei 12 Modulen am Handy und im Fenster je Gruppe
  („5 × 2,5°“ · „2 × 5°“ · „5 × 2,5°“), die Stichhöhe als Maßlinie rechts neben der Wand. Ist dafür
  kein Platz oder würde die Wand in der niedrigen Zeichnung am Handy dadurch deutlich kleiner (tiefer
  Bogen), fallen die Winkel weg. Sie stehen ohnehin in der Zeile
  **Winkel je Modul**, von links nach rechts in Gruppen („5 × 2,5° · 2 × 5° · 5 × 2,5°“).
- **Eingaben unter dem Strich:** die Vorgabe (Sehne | Bogenlänge | Radius, ab Werk Bogenlänge)
  als Knopfgruppe, darunter Bogenlänge bzw. Sehne und Stichhöhe nebeneinander. Über
  der Stichhöhe steht, was gebaut wird („→ 0,509 m“) – auch beim Tippen sichtbar, wenn die
  Tastatur die Antwort verdeckt. Bei Bogenlänge darunter die **Liste aller baubaren Stichhöhen**
  wie im Konfigurator (scrollt in sich, die markierte Zeile mittig, ein Tipp übernimmt sie); ist
  die Stichhöhe zu flach oder zu tief, wird die Form am Rand der Liste gebaut („→ 1,910 m ·
  tiefste“). Bei Sehne: größter Bogen in Sehne × Stichhöhe, höchstens ein Halbkreis (außer die
  Stichhöhe ist größer als die halbe Sehne), ohne Liste. Bei **Radius**: Bogenlänge und Radius,
  gebaut wird die Form mit der kleinsten Abweichung vom Kreis wie im Konfigurator; über dem
  Radius „→ ± 2,6 cm“, keine Liste, an ihrer Stelle die Hinweise der Grenzfälle (Halbkreis gelb,
  unter 0,637 m rot ohne Ergebnis). Beim Kreis statt der Felder die acht Vollkreise, alle ohne
  Scrollen.
- Ab Werk 6 m Bogenlänge und 0,5 m Stichhöhe: 12 Module, 35°, gebaut 0,509 m, Sehne 5,893 m,
  R 9,822 m, Fläche 5,89 × 0,58 m.
- Fehleingaben rot; ohne gültige Stichhöhe „–“ und keine Draufsicht, die Liste bleibt zum
  Wählen. Breiten über 500 m (das größte Raster des Konfigurators) rechnet er nicht.
- Am Handy (393 × 710) füllt die Karte die Höhe genau und scrollt nicht, nur die Liste (gut
  drei Zeilen); ist das Handy höher, wächst die Draufsicht, und auch „Zurücksetzen“ passt darunter.
  Mit „Kreis“ passt es schon bei 710 px (die Form weicht dann vom Beispielwert ab). Im Fenster der App 880 px breit dieselbe Karte in zwei Spalten: links Antwort,
  Draufsicht über die übrige Höhe und Winkel, rechts Eingaben und Liste mit acht Zeilen (rund
  510 px hoch); schmaler als 768 px eine Spalte wie am Handy. Gemerkt werden Form, Vorgabe,
  Breite, Stichhöhe, Radius und der Vollkreis.

### Betrachtungsabstand & Schrift

Zwei Fragen vor jeder Show mit LED-Wand oder Beamer: Ab welchem Abstand wirkt das Bild
geschlossen – und wie groß muss Schrift sein, damit man sie in der letzten Reihe liest? Kleines
Werkzeug im eigenen Fenster und am Handy (PWA). Pixelabstand und Modulmaße kommen aus den Daten
des LED-Wall-Konfigurators (496-2,0, uS2+, rX3ioBF); eine Übergabe aus dem Konfigurator gibt es
noch nicht.

- **Karte „Abstand“:** oben die Antwort **„Bild wirkt geschlossen ab“** – Pixelabstand ×
  Faustregel (1, 1,5 oder 2 m je Millimeter; ab Werk 1 m, die Faustregel der LED-Branche) –,
  darunter klein **„keine Pixel mehr zu sehen ab“**: Pixelabstand ÷ tan(1′), etwa × 3,44 – ab dort
  trennt auch ein scharfes Auge (Sehschärfe 1,0) zwei Pixel nicht mehr. Fläche LED-Wand |
  Leinwand: bei der LED-Wand das Modul als Knopfgruppe, sein Pixelabstand rechts daneben, oder
  „eigenes“ mit eigenem Pixelabstand (vorbelegt mit dem des zuvor gewählten Moduls); bei der
  Leinwand die Auflösung (1280 · 1920 · 3840 · eigene), der Pixelabstand ist dann Bildbreite ÷
  Auflösung (4 m bei 1920 px: 2,08 mm). Dazu die Breite der Wand bzw. des Bildes. Darunter
  **Pixel in der Breite** und bei einem bekannten Modul die **Module** – ganze Module × Pixel je
  Modul (6 m uS2+: 12 × 192 = 2.304 px, nicht 6 m ÷ 2,6 mm).
- **Karte „Schrift“:** oben **„Großbuchstaben mindestens … mm“** für den hintersten Platz,
  darunter klein die Pixel der Wand und die Punkte in PowerPoint, wenn die Folie (16:9, 960 pt
  breit) die ganze Breite der Wand füllt. Felder: „Hinterster Platz“ (m) und „Lesbar“ knapp | gut |
  entspannt – der Winkel, unter dem ein Großbuchstabe erscheint: 10′, 20′ (ab Werk), 30′.
  Versalhöhe = 2 · Abstand · tan(Winkel ÷ 2), je Meter Abstand 2,9 · 5,8 · 8,7 mm; „gut“ entspricht
  der Faustregel von Extron (1 Zoll je 15 Fuß), „knapp“ ihrer Untergrenze für Videowände. Darunter
  **Schriftgröße auf der Wand** in px: Versalhöhe ÷ 0,7 (Arial, Helvetica – schmale Schriften
  brauchen mehr); Punkte = px × 960 ÷ Pixel in der Breite, ohne Breite keine Punkte. Hat ein
  Großbuchstabe weniger als 10 Pixel der Wand, sagt es der Hinweis „Zu wenige Pixel“.
- Ab Werk uS2+, Wand 6 m, hinterster Platz 20 m, „gut“: geschlossen ab 2,6 m, keine Pixel ab
  8,9 m; Großbuchstaben 116 mm = 45 Pixel der Wand, Schrift 64 px, in PowerPoint 27 pt.
- Grenzen (außerhalb rot, kein Ergebnis): Pixelabstand 0,5 bis 40 mm, Breite 0,1 bis 100 m,
  Auflösung 320 bis 16 384 px (ganze Zahl), Abstand 0,5 bis 300 m. Faustregeln und Winkel sind
  übliche Werte, keine Norm – das ⓘ sagt, worauf jede Zahl beruht; bei der Leinwand ist „keine
  Pixel mehr“ eher zu streng (ein Beamer zeigt weichere Kanten). Kontrast und Helligkeit der Wand
  rechnet er nicht.
- Am Handy (393 × 710) ab Werk 636 px hoch, ohne Scrollen: „Abstand“ offen, „Schrift“ zugeklappt
  mit „116 mm · 27 pt“ im Kopf (beide offen 954 px). Im Fenster der App 880 px breit stehen beide
  Karten offen nebeneinander. Gemerkt werden alle Eingaben, „Zurücksetzen“ stellt die
  Beispielwerte her.

### Projektionsverhältnis, Kameraobjektiv, Beamer-Lumen

- **Projektionsverhältnis:** Throw Ratio, Bildmaße und Projektionsabstand – das passende
  Beamer-Objektiv wählen. Das Seitenverhältnis wählt man mit einem Tipp aus sechs Knöpfen (am
  Handy zwei Reihen); dass 2,35 : 1 auch Cinemascope heißt, sagt das ⓘ. Aufbau wie die
  Stromlast: Beide Karten lassen sich zuklappen und zeigen dann ihre Werte – „16 : 9 · 5 ×
  2,81 m“ bzw. „TR 1,6 · 8 m“; „Objektiv & Abstand“ ist ab Werk nur offen, wenn die Karten
  nebeneinander stehen. Am Handy 522 px.
- **Kameraobjektiv:** aus Brennweite, Sensor, Telekonverter und Entfernung der Bildausschnitt –
  wie viel einer Person bei maximalem Zoom ins Bild passt, mit Visualisierung. Aufbau wie die
  Stromlast: „Kamera & Objektiv“ stellt man einmal ein; zugeklappt zeigt die Karte Sensor und
  Brennweite („Vollformat · 200 mm“, mit Telekonverter „· 2×“) und ist am Handy ab Werk zu, im
  breiten Fenster offen. In „Motiv & Bildausschnitt“ steht die Antwort über den Feldern,
  zugeklappt zeigt die Karte sie als „Totale · 100 %“. Den Telekonverter (keiner, 1,4×, 1,7×, 2×)
  wählt man mit einem Tipp, den Sensor weiter aus der Liste. Am Handy ist die Zeichnung kleiner –
  so passt die Seite ohne Scrollen (393 × 710: 610 statt 1071 px).
- **Beamer-Lumen:** Lumen-Bedarf aus Bildgröße und Umgebungslicht – und ob der vorhandene Beamer
  reicht: „ausreichend“ in Grün oder „zu dunkel“ in Rot, mit dem Symbol der Statusstufe. Ein
  leerer Leinwand-Gain rechnet mit 1; ein Gain von 0 oder darunter ergibt keinen Lumen-Bedarf.
  Aufbau wie die Stromlast: Das Umgebungslicht (Dunkel, Gedimmt, Hell, Tageslicht) wählt man mit
  einem Tipp, darunter steht, wofür die gewählte Stufe gedacht ist und welche Helligkeit sie
  anstrebt („Vortragssaal · Ziel 400 lx“). Der Lumen-Bedarf steht über den Feldern. „Vorhandener
  Beamer“ lässt sich zuklappen und zeigt dann Lichtstrom und Bewertung („6.500 lm ·
  ausreichend“); ab Werk ist die Karte nur offen, wenn die Karten nebeneinander stehen, und
  zeigt offen die Bewertung über dem Feld. Am Handy 558 statt 741 px.

## Medien & Bibliothek

### Video-Konverter

Clips passend fürs Zielsystem (früher „HAP-Konverter“).

- **Zielsysteme** wie im Prüfprofil der Medien-Info: Medienserver → HAP Q, USB-/LED-Player →
  H.264 (Level 4.2, Bitraten-Deckel), QLab/macOS → ProRes 422, Laptop/Allgemein → H.264.
- **Formate** frei wählbar: HAP, HAP Q, HAP Alpha, H.264, H.265, ProRes Proxy bis 4444, WAV.
- **Vorschau je Datei** („→ 1920 × 1080 · 50 fps · HAP Q“), parallele Läufe, HAP-Chunks und
  Kompressor einstellbar.
- **GPU für H.264 und H.265:** Encoder „Automatisch“ nutzt NVIDIA NVENC, Intel Quick Sync, AMD
  AMF bzw. Apple VideoToolbox – jeder GPU-Encoder wird vorher per Mini-Probelauf geprüft, ohne
  passende Hardware übernimmt die CPU (libx264/libx265). „Für Player-Boxen und TVs“ läuft nur über
  GPU-Encoder, die Level und Bitraten-Deckel im Probelauf eingehalten haben (VideoToolbox nicht →
  CPU). Scheitert die GPU mitten im Auftrag, wird er einmal auf der CPU wiederholt; die
  Auftragszeile zeigt den genutzten Encoder. Am Gerät geprüft sind Quick Sync (Windows-Laptop,
  Dezember 2026: jede Konvertierung lief) und NVENC (Quadro P1000, 18. Dezember 2026: eine
  H.264-Konvertierung, die Auftragszeile zeigte „NVIDIA NVENC (GPU)“, der Task-Manager die GPU
  bei der Arbeit). NVENC braucht mit dem mitgelieferten ffmpeg (Reihe
  8.1, seit S10) einen NVIDIA-Treiber ab Version 570 – damit läuft es auch auf Karten der
  Pascal-Reihe (Quadro P1000 mit Treiber 582.78, Dezember 2026; der master-Build davor verlangte
  610, den diese Karten nie bekommen). Scheitert ein Probelauf, steht der Grund im Protokoll
  („Probelauf h264_nvenc: nicht nutzbar – Treiber zu alt: braucht 570, da ist …“, sonst etwa
  „kein AMD-Treiber“); die App nimmt dann Quick Sync oder die CPU. AMF und VideoToolbox sind am
  Gerät noch nicht geprüft.
- **ProRes schnell oder normgerecht:** „Schnell“ (Encoder „Automatisch“) nutzt auf dem Mac Apple
  VideoToolbox (Clips mit Transparenz über die CPU), sonst prores_aw – rund 3× so schnell wie prores_ks und meist sogar
  genauer, körniges Material liegt aber deutlich über der ProRes-Datenrate (gemessen bis 3×
  größere Dateien). „Normgerecht“ (prores_ks, Encoder „Nur CPU“) hält Apples Datenraten ein. HAP gibt es nur als
  CPU-Encoder.
- Die Encoder-Wahl ist eine Rechner-Einstellung für die ganze App (Menü „Mottulbox“ → Programme
  → Encoder: „Automatisch“ oder „Nur CPU“; gilt für Video-Konverter, Video-Generator und den Import
  des Video-Players), keine Vorgabe des Zielsystems: „Nur CPU“ bei H.264/H.265 und „Normgerecht“
  bei ProRes sind dieselbe Stellung. Die Schublade zeigt den Encoder unter „Erweitert“ →
  „Verarbeitung“ (zugeklappt, dort auch „gleichzeitig“) nur an, „Ändern …“ öffnet den Dialog.
  Darunter steht im Dialog, welcher H.264-Encoder auf diesem Rechner läuft – und gelb, wenn eine
  Grafikkarte nur am zu alten Treiber scheitert („NVIDIA NVENC (GPU): Treiber zu alt: braucht
  570, da ist …“; die installierte Version liest die App über nvidia-smi). Dass ein Rechner keine
  Karte eines Herstellers hat, steht nur im Protokoll.
- **Lautheit angleichen** (EBU R128, −23/−16/−14 LUFS) für alle Formate mit Ton: erst messen,
  dann gleichmäßig verstärken – die Dynamik bleibt erhalten, nur wo Spitzen sonst über
  −1,5 dBTP gingen, wird begrenzt. Stille Spuren bleiben unverändert, gemessen wird nach dem
  Stereo-Downmix, Mono wie über zwei Lautsprecher. Die Auftragszeile zeigt das Ergebnis
  („Lautheit −32,3 → −23 LUFS, gleichmäßig“).
- **Stand je Auftrag:** Die Marke nennt den Schritt und wie weit er ist („Misst die Lautheit · 45 %“,
  „Rechnet um · 45 %“), mit denselben Wörtern wie beim Import des Video-Players.
- **Sicher:** überschreibt nie (`…_2`), halbfertige Dateien werden entfernt – auch wenn man die
  App mitten im Auftrag beendet (sie bricht dann alle Konvertierungen, Generator-Läufe, Importe
  und Downloads ab, räumt auf und schließt höchstens 3 s später – vorher fragt sie, siehe
  „Beenden mit Rückfrage“); „Ergebnis prüfen“ öffnet die fertige Datei in der Medien-Info,
  „In Player-Bibliothek übernehmen“ gibt sie an den Video-Player.
- **ffmpeg aktuell** (Menü „Mottulbox“ → ffmpeg; gilt für die ganze App): zeigt, welcher Build
  läuft (mitgeliefert oder in der App aktualisiert). Unter Windows und Linux holt die App einmal am
  Tag den neuesten Build der Reihe 8.1, der mindestens 7 Tage alt ist (nicht master: dessen NVENC
  verlangt einen NVIDIA-Treiber ab 610; ein früher geladener master-Build wird so ersetzt), prüft ihn (Prüfsumme, Encoder und
  Filter, Probe-Kodierung) und verwendet ihn **ab dem nächsten Start** – in einer laufenden Show
  wechselt ffmpeg nie. „Jetzt prüfen“ sucht sofort; „Mitgeliefertes verwenden“ geht beim nächsten
  Start zurück, und der abgelehnte Build kommt nicht wieder (erst ein neuerer). Abschaltbar; unter
  macOS kommt ffmpeg mit dem Installer.

**Der gemeinsame Konvertierungs-Kern** – genutzt von Video-Konverter und Player-Import; der
Video-Generator nutzt seine Analyse, Encoder, Lautheit und Warteschlange, der Testbild-Export nur
den ffmpeg-Runner und die Farbkennung – entscheidet je Datei:

- Drehung/Spiegelung und anamorphe Pixel fest einrechnen,
- Deinterlace (25i → 50p), variable → konstante Bildrate,
- **Show-Raster:** 29,97 ↔ 30 und 23,976 ↔ 24 per minimaler Tempo-Anpassung statt Bildsprung,
- HDR → SDR, Alpha automatisch (HAP Alpha/ProRes 4444) bzw. sauber auf Schwarz,
- Größe: Original, höchstens oder genau – mit Letterbox, Füllen, Blur oder Strecken; gerade bzw.
  durch 4 teilbare Maße,
- Farbmatrix und Range, Ton (48 kHz, AAC/PCM, Stereo, Lautheit in zwei Durchgängen),
- passendes H.264 nur umverpacken.

Die Warteschlange hat eine eigene Spur für den Player (gleichzeitige Importe einstellbar). Solange
eine Ausgabe läuft, rechnet je Spur nur ein Auftrag, und jeder, der dann beginnt, mit niedriger
Priorität und 2 Threads (ST9, Messwerte in `convert/auftragsPrioritaet.ts`); senden Player und
Stage-Timer zugleich, warten neue Aufträge ganz, bis einer endet oder „Trotzdem jetzt“ (ST10,
`auftragWartet`, die Schlange fragt die Lage im Takt nach). Geprüft mit über 60 echten
Konvertierungen (Kontrolle per ffprobe).

### Video-Generator

Bilder und Videos zu **einem** Video – Foto-Diashow (Gala, Hochzeit) oder Sponsor-Loop für die
LED-Wand.

- **Arbeitsfläche** nach dem Muster des Video-Players: links das **Storyboard**, rechts die
  **Vorschau**, darunter die **Aufträge**, solange es welche gibt. Die Seite scrollt nicht – auch
  mit vielen Elementen nicht bei 1024 × 600, 1366 × 768 (auch mit angehefteter Schublade) und
  1920 × 1080. Das Storyboard scrollt in sich, das gewählte Element bleibt darin sichtbar, auch
  wenn die Schublade aufgeht oder es über das Zeitlineal gewählt wird. Im Kopf des Storyboards
  Anzahl und Gesamtdauer („12 · 48 s“), „Hinzufügen“ (Bilder & Videos, Ordner), Kacheln oder
  Liste und „⋯“ (für die Auswahl „Nach vorn“, „Nach hinten“, „Entfernen“; Sortieren, Mischen,
  „Alle entfernen …“ mit Rückfrage); im Fuß das Zeitlineal und
  die Hinweise, die beim Scrollen stehen bleiben. Dateien lassen sich ins ganze Feld ziehen
  (gestrichelter Rahmen), über einer Kachel losgelassen an diese Stelle. In schmalen Fenstern
  (unter 760 px Breite) stehen Vorschau, Storyboard und Aufträge untereinander.
- **Elemente:** Fotos (JPG, PNG, WebP, BMP, TIFF), Videos und GIFs (als Schleife über die
  Standzeit) per Ziehen – auch an eine bestimmte Stelle –, Dialog oder Ordner. Fotos werden mit
  ihrer EXIF-Drehung gelesen. Fehlt eine Datei, ist das Element rot und „Video erzeugen“ gesperrt.
  Im leeren Projekt sagt die Ablagefläche, was zu tun ist – ohne roten Hinweis; „Video erzeugen“
  bleibt gesperrt, bis etwas darin liegt.
- **Storyboard** in Abspielreihenfolge mit Vorschaubildern, Übergang zwischen den Kacheln und
  Zeitlineal; bei vielen Fotos als Liste. Reihenfolge per Ziehen (auch mehrere zugleich), Pfeilen
  oder Alt+←/→; sortieren nach Name (natürlich: „2“ vor „10“), Aufnahmedatum oder Typ; „Mischen“
  würfelt die Liste einmal sichtbar um – gerendert wird genau, was man sieht.
- **Je Element** (oben in der Schublade unter „Auswahl“, solange etwas gewählt ist; auch für
  mehrere zugleich, leer = Vorgabe): Standzeit, bei Videos **Start und
  Ende** (ein Ausschnitt; soll ein Clip zweimal vorkommen, einfach zweimal hinzufügen), Originalton,
  Einpassen (Füllen, Ränder in Hintergrundfarbe, Blur-Rand), Ken Burns und der Übergang danach.
- **Übergänge:** Schnitt, Überblenden, über Schwarz/Weiß, Auflösen, Wischen, Schieben, Kreis,
  weiches Wischen, Zoom; zu lange werden auf die Hälfte des kürzeren Nachbarn gekürzt (Hinweis).
- **Ken Burns** (Fotos): automatisch (wechselnd, Hochkantfotos schwenken senkrecht), Zoom
  rein/raus oder Schwenk in vier Richtungen, sanft/mittel/stark – oder ein **eigener Rahmen**:
  Start- und Endausschnitt direkt auf dem Bild ziehen (Ecke zoomt, Pfeiltasten und +/− gehen auch;
  „Tauschen“ dreht die Fahrt um). Der Rahmen bleibt immer auf dem Bild, höchstens 4× vergrößert.
  Gerechnet über `perspective` mit Subpixel-Genauigkeit – auch langsame Schwenks ruckeln auf der
  LED-Wand nicht.
- **Nahtlose Schleife:** Das Ende blendet in den Anfang – vom letzten zum ersten Bild der Datei
  gibt es keinen Sprung; Musik blendet dann ebenfalls vom Ende in den Anfang.
- **Ausgabe:** Größe (Vorgaben 1280 × 720 bis 3840 × 2160 und 1080 × 1920 hochkant, eigene,
  „Wie Player-Wand“, „Aus LED-Wall“; immer gerade Maße),
  Bildrate (auch 23,976/29,97/59,94), Format wie im Video-Konverter (H.264, H.265, ProRes, HAP,
  HAP Q) mit GPU-Encoder und CPU-Rückfall.
- **Ton:** Originalton der Videos (in Übergängen verblendet) und **Musik aus mehreren Titeln**:
  nacheinander mit Überblendung (einstellbar), reicht die Liste nicht, beginnt sie von vorn;
  Ein-/Ausblenden, Pegel und **Absenken unter Originalton** (−6 bis −30 dB, mit weichen Rampen von
  0,5 s, dicht aufeinanderfolgende Clips am Stück). Lautheit nach EBU R128 am fertigen Mix.
  **„Standzeit an Musik anpassen“** wählt die Standzeit der Bilder so, dass das Video genau so lang
  wird wie die Musik (Bilder mit eigener Standzeit und Videos bleiben, bei Schleife läuft die Musik
  genau einmal je Durchlauf).
- **Vorschau** (Feld rechts; im Kopf die Art – Live, Rahmen, Gerechnet, in schmaleren Fenstern
  nur als Symbol – und „Vorschau rechnen“; fehlt die Höhe, wird das Bild kleiner, Transport und
  Ausschnitt bleiben ganz sichtbar):
  - **Live** spielt das ganze Projekt in der App ab, ohne zu rechnen – Zeitachse, Ken-Burns-Fahrt,
    Einpassen und Musik (Titelfolge, Blenden, Absenken) wie in der Datei; die Übergänge sind in CSS
    nachgebaut (am gebündelten ffmpeg vermessen). Wählt man ein Element, springt der Abspielkopf
    dorthin. Videos laufen direkt aus der Quelle; was Chromium nicht abspielt (ProRes, HAP …),
    zeigt das Standbild.
  - **Ausschnitt eines Videos** an einem Bereichsregler unter der Vorschau: Start und Ende ziehen,
    die Bühne zeigt dabei das Bild an der Griffstelle (auch per Tastatur, ±0,1 s/±1 s).
  - **Rahmen:** der Ken-Burns-Editor für das gewählte Foto.
  - **„Vorschau rechnen“:** rechnet den Bereich um das gewählte Element (eine Sekunde davor und
    danach, bei Schleife über die Naht) klein (längere Seite 640 px) mit denselben Stücken und
    Befehlen wie das Ergebnis – Bild für Bild und Sample für Sample gleich, nur ohne
    Lautheitsangleichung. Gerechnet werden nur die Stücke im Ausschnitt; gleicher Stand kommt aus
    dem Zwischenspeicher. Ändert man danach etwas, steht „veraltet“ dabei.
- **Rechnen in Stücken:** Jedes Element und jeder Übergang wird einzeln gerechnet und
  zwischengespeichert; danach setzt ein Endlauf alles zusammen. Ändert man ein Element, werden nur
  dieses und seine Übergänge neu gerechnet. Bild und Ton liegen auf das Bild bzw. Sample genau
  (auch bei 29,97 fps), der Speicherbedarf bleibt unabhängig von der Länge. Vorher wird der
  Platz für die Zwischendateien geprüft (etwa 320 MB je Minute 1080p); der Zwischenspeicher hat
  eine Obergrenze und lässt sich leeren.
- **Aufträge** (Feld unter der Vorschau) – eine Zeile je Auftrag: Name, Stufe (Analyse,
  Elemente, Übergänge, Ton, Kodieren) mit Fortschritt bzw. „Fertig“ oder der Fehler selbst;
  Format, Größe, Bildrate, Stücke und Warnungen stehen im Tooltip. Höchstens drei Zeilen hoch,
  mehr scrollen in sich; „Fertige entfernen“ im Kopf. Abbrechen jederzeit (eine halbe Datei
  bleibt nie liegen); danach „In Player-Bibliothek übernehmen“, „In Medien-Info prüfen“, „Im
  Ordner zeigen“. Der Startbildschirm zeigt „rechnet · x %“.
- Das Projekt wird gemerkt. Aufträge teilen sich die Warteschlange (und GPU-Sitzungen) mit dem
  Video-Konverter.

### Medien-Info

Video- und Audio-Eckdaten per ffprobe: Auflösung, Bildrate, Codec, Bitrate, Ton, Timecode …

- **Analyse** im Hauptprozess mit Timeout, lesbaren Fehlermeldungen und Cache; Ordner werden
  rekursiv eingelesen (ohne `._`- und Systemdateien).
- **Tiefenanalyse** (optional): Keyframe-Abstand/GOP, VFR-Nachweis, Scan-Typ, HDR10-Metadaten,
  EXIF-Drehung von Fotos (steckt nur in den Seitendaten des ersten Bildes, nicht im Stream).
- **Show-Check:** Ampel-Hinweise je Prüfprofil (Zielsystem, Show-Raster, Datenträger).
- **Playlist-Vergleich** mit hervorgehobenen Abweichungen.
- **Kopieren & Export ▾** neben „Ordner …“: Steckbrief oder Kurzzeile der gewählten Datei
  kopieren, alle Dateien als Tabelle (für Excel) kopieren oder als CSV bzw. JSON speichern.
- **„Konvertieren“** übergibt die Dateien samt Zielsystem und Show-Raster an den Video-Konverter,
  **„Zu einem Video zusammenfügen …“** Bilder und Videos an den Video-Generator.

Der Parser ist an rund 140 echten Testdateien geprüft; 29 typische ffprobe-Ausgaben sind als
Fixture-Tests hinterlegt.

### Manuals-Bibliothek

Geräte-Handbücher (PDF) offline durchsuchen.

- Import mit Duplikat-Erkennung (SHA-256), Volltextsuche (SQLite FTS5) mit aufklappbaren
  Trefferboxen, Kategorien als Filter.
- PDF-Viewer in der App: Scrollen, Zoom/Pinch, Seitensprung, Suche im PDF.

### YouTube-Downloader

Wrapper um yt-dlp. Adresse und „Laden“ stehen in der Leiste „Download“ (bernstein, solange
Downloads laufen oder warten), Format und Zielordner (unter „Erweitert“, zugeklappt) in der Schublade, die Anmeldung im Menü
„Mottulbox“ unter Programme.

- Video (MP4) oder Audio (MP3/M4A) mit Auflösungsdeckel; Warteschlange mit Fortschritt, Tempo und
  Restzeit (die neuesten oben, zwei Downloads parallel, „Alle abbrechen“); Muxing über das
  gebündelte ffmpeg. Ein fertiges Video geht mit „In Player-Bibliothek übernehmen“ direkt an den
  Video-Player.
- **Playlists werden erkannt:** Jede Adresse wird vor dem Laden geprüft. Ein Video startet sofort,
  eine Playlist zeigt ihre Einträge mit Dauer zur Auswahl – „Alle/Keine“, Umschalt-Klick für
  Bereiche; private oder gelöschte Einträge sind gesperrt, Unter-Playlists (z. B. Kanal-Reiter)
  lassen sich einzeln öffnen. Jeder gewählte Eintrag wird ein eigener Download, in
  Playlist-Reihenfolge; auf Wunsch in einem Unterordner mit dem Playlist-Namen und mit
  vorangestellter Nummer („03 - Titel“). Sehr lange Playlists: die ersten 500 Einträge.
- **Video in einer Playlist** (`watch?v=…&list=…`): nur dieses Video ist vorgewählt, „Nur dieses
  Video laden“ startet es direkt.
- **Dateinamen:** Titel, dazu ein zweiter Titel, wenn die Seite einen nennt (Arte: „Tracks -
  Fcukers - gepflegte Lässigkeit aus New York“ statt nur der Sendung). Eine vorhandene Datei wird
  nie überschrieben. Gibt es den Namen schon, entscheidet die Länge: Stimmt sie überein (±2 s), ist
  es dasselbe Video, es wird nichts geladen und der Auftrag zeigt „Schon vorhanden“. Weicht sie ab
  oder nennt die Seite keine, kommt der Download als „Titel [Kennung]“. Endet yt-dlp ohne Datei
  (z. B. leere Playlist), steht dort ein Fehler statt „Fertig“.
- **Anmeldung** für altersbeschränkte oder nur angemeldet sichtbare Videos („Sign in to confirm
  your age“): Menü „Mottulbox“ → Programme → **Anmeldung** – Cookies aus Firefox, Chrome, Edge, Brave, Opera, Vivaldi,
  Chromium, Safari (Mac) oder aus einer exportierten cookies.txt (Netscape-Format). yt-dlp liest
  sie bei jedem Abruf selbst; dort bei YouTube angemeldet sein. Unter Windows sperren Chrome und
  Edge ihre Cookies für andere Programme – dort Firefox oder eine cookies.txt nutzen, den Browser
  beim Laden am besten schließen. Meldet ein Abruf, dass eine Anmeldung fehlt, führt **„Anmeldung
  einstellen …“** unter der Meldung direkt dorthin.
- **JavaScript-Laufzeit für YouTube:** YouTube stellt Prüfaufgaben, die yt-dlp nur in JavaScript
  löst; ohne Laufzeit scheiterten altersbeschränkte Videos trotz Cookies („age-restricted“). Die App
  gibt yt-dlp ihr eingebautes Node mit (nichts zu installieren; erst ab yt-dlp 2025.11.12, ein
  älteres vom System bekommt es nicht). Verlangt YouTube trotzdem eine Altersbestätigung, im
  Google-Konto das Alter bestätigen.
- **Seiten, die Programme aussperren** (Cloudflare-Schutz, HTTP 403): Prüfen und Laden werden
  automatisch ein zweites Mal als Browser versucht (Browser-Nachahmung von yt-dlp). Gegen eine
  echte Rätselseite hilft auch das nicht – dann im Browser laden.
- **Fehler verständlich:** Anmeldung nötig, altersbeschränkt, Prüfaufgabe gescheitert, Cookies
  gesperrt oder verschlüsselt, kein Profil gefunden, Seite blockt – jeweils mit dem nächsten Schritt
  statt der englischen yt-dlp-Zeile.
- yt-dlp lädt die App selbst als eigenständiges Programm (Prüfsumme wird verglichen) und prüft
  beim Start auf neue Versionen. Version, diese Prüfung und **Jetzt prüfen** stehen wie bei ffmpeg
  im Menü „Mottulbox“; fehlt yt-dlp, bietet der Downloader das Herunterladen direkt an.
- Nur freigegebene oder eigene Inhalte laden.

## Strom, Rigging & Aufbau

### Packliste

Material-Checkliste mit Mengen, Einheiten und Notizen – abhakbar, nach Kategorie gruppiert,
als Vorlagen speicherbar. Aus der LED-Wall-Konfiguration befüllbar (Module, Standfüße, Ballast,
Kabelmengen aus den gezeichneten Ketten); Drucken, PDF oder JSON. Drucken / PDF, JSON und „Aus
LED-Wall übernehmen“ stehen in der Leiste „Projekt“, davor das Menü „Vorlagen ▾“ (laden ersetzt
die aktuelle Liste, löschen fragt nach, „Aktuelle Liste speichern …“) – wie im
LED-Wall-Konfigurator; der Projektname steht in der Schublade.

- **Blöcke** (Kategorien): Der Titel nutzt die ganze Breite der Kopfzeile. Jeder Block kann eine
  **Farbe** bekommen (Tupfen links vom Titel: acht Farben oder keine) – sie färbt den Rand und den
  Kopf des Blocks und im PDF die Linie unter dem Titel. Kommen mehrere Wände aus dem
  LED-Wall-Konfigurator, bekommt jede Wand gleich beim Übernehmen eine eigene Farbe; eine
  gewählte Farbe bleibt beim nächsten Übernehmen. Farben ziehen beim Umbenennen mit und gehen in
  Vorlagen und die JSON-Datei mit.
- **Drucken / PDF:** Blöcke in der Reihenfolge der Liste. **Blöcke nicht über Seiten teilen**:
  Ein Block, der nicht mehr ganz auf die Seite passt, beginnt auf der nächsten (ein Block länger
  als eine Seite bricht trotzdem um, die Kopfzeile der Tabelle wiederholt sich). Aus: alles
  fortlaufend, nur der Titel bleibt bei seiner Tabelle und keine Zeile wird geteilt.

### Mini-Manual

Kurz-Anleitungen für die Leute vor Ort („So bedienst du deine LED-Wall“): wie man die Wand
einschaltet und bedient, was wo steht – und im Fehlerfall Schritt für Schritt, was man prüfen und
selbst beheben darf, bevor man anruft. **Drucken / PDF** gibt das **Handbuch** aus (A4, Fußzeile
mit Seiten) oder die **Kurzkarte** (A5, genau eine Seite – passt sie nicht, wird sie bis 62 % verkleinert,
sonst kommt ein Hinweis), dazu die **Handy-Fassung** (eine HTML-Datei).

- **Handy-Fassung** (Leiste → Handy): eine einzige HTML-Datei, die nichts nachlädt – Fotos und
  Logo stecken darin. Inhaltsverzeichnis, unten eine Leiste „Anrufen“ mit dem ersten Kontakt; die
  Fehlersuche läuft mit **Schritt für Schritt** (eine Frage, Ja/Nein, Zurück, Von vorn), ohne
  Skript bleibt alles lesbar und „weiter bei 3“ ist ein Link. **Als Datei speichern** zum
  Verschicken (WhatsApp, Mail) – mit der Stufe aus der Leiste wie das PDF.
- **Online stellen:** schreibt dieselbe Seite in die **Online-Ablage** (App-Menü), je Anleitung
  in einen eigenen Ordner mit nicht erratbarem Namen („messe-dornbirn-k7f3q2x9/index.html“);
  beim Aktualisieren bleibt die Adresse gleich, „Unter neuer Adresse“ legt einen neuen Ordner an.
  Online **nie Zugangsdaten** und höchstens Stufe Betreuung. Die Adresse steht in der Schublade
  unter „Handy“ (Link), „Adresse kopieren“ im Menü, und die **Kurzkarte** druckt sie als
  QR-Code („Am Handy: die ganze Anleitung“).

- **Stufen:** In der Leiste wählst du, für wen die Ausgabe ist – **Bedienung** (Kunde,
  Moderation), **Betreuung** (Haustechnik, Stagehand), **Technik** (Techniker, Lehrlinge) oder
  die **Lernausgabe** (alles, jeder Teil mit Stufen-Kennzeichen). Kapitel, Blöcke, Schritte und
  Fehlerfälle tragen eine Mindeststufe; die Stufe steuert nur, *was* erscheint. Ein Sprung in der
  Fehlersuche zu einem Schritt über der Stufe wird zu „Ab hier bitte anrufen“.
- **Reihenfolge** von Kapiteln, Blöcken, Schritten, Fehlerfällen, Geräten, Zugängen und
  Kontakten: am Griff (⋮⋮) ziehen – eine Linie zeigt, wo die Zeile landet – oder mit den
  Pfeil-Knöpfen (Tastatur).
- **Kapitel** (Schublade: an/ab, Reihenfolge, Stufe): Auf einen Blick, Systemübersicht (Grafik
  aus der Geräteliste), Geräte und Standorte, Zugangsdaten, Ein- und Ausschalten, Software,
  Bedienfeld, Inhalte tauschen, LED-Wall, Verkabelung, Fehlersuche, Pflege und Verbote, Ersatzteile,
  Kontakt und Support (mit QR-Code zum Anrufen), Dokumentstand. Dazu das Deckblatt.
- **Geräteliste mit Signalwegen:** Rolle (Zuspieler, Verteiler wie ein HDMI-Splitter, Prozessor,
  Bedienfeld, Netzwerk, Strom, Sonstiges), Name, Modell, Standort, IP, Hinweis, Foto. Ein
  **Prozessor** sagt, welche Wände er bespielt; ein **Zuspieler** hat Ausgänge („HDMI 1“ mit
  Bildgröße), je Ausgang optional über einen Verteiler an einen oder mehrere Prozessoren – liefert
  ein Ausgang ein Gesamtbild für mehrere Wände, steht je Wand der Ausschnitt dabei. Eindeutige
  Fälle brauchen keine Angabe (eine Wand, ein Prozessor). Aus der LED-Wall-Kopie legt ein Klick
  die Prozessoren der Planung an, „bespielt“ schon gesetzt. Die **Systemübersicht** zeichnet daraus
  die Pfeile (Name des Ausgangs am Pfeil) und listet die Signalwege je Wand; die Prüfung vor dem
  Export meldet Wände ohne Prozessor, Prozessoren ohne Wand, Zuspieler ohne Ziel und Ausschnitte,
  die über das Bild ragen oder skaliert werden.
- **Texte** mit kleiner Auszeichnung (Leerzeile = Absatz, „- “ Liste, „1. “ nummeriert, „> “
  Hinweis bis zur nächsten Leerzeile – Listen darin erlaubt –, `**fett**`) und **Platzhaltern**
  wie `{prozessor.name}`, `{pc.ip}`, `{wand.aufloesung}`, `{kontakt.mobil}` – die Kurznamen der Geräte sind die Quelle. Eingesetzte
  Werte stehen **fett** im Text, damit man Namen und Adressen beim Lesen sofort findet. Leere
  Platzhalter zeigt die Vorschau rot gestrichelt, im PDF wird daraus eine Linie zum Ausfüllen.
- **Bausteine:** mitgelieferte (Ein-/Ausschalten, Stromausfall, MadMapper, Mottulbox-Player,
  OBS, Stream Deck, Inhalte, Pflege, Ersatzteile, Status-LEDs) und **eigene** – ein Kapitel als
  Baustein speichern, eine Datei je Baustein im Benutzerordner unter `Bausteine/`. Eingefügt wird
  eine Kopie; die Anleitung ändert sich nicht von selbst, wenn sich die Bibliothek ändert. Gibt es
  den Namen im selben Kapitel schon, fragt das Speichern: **Ersetzen** (gleicher Baustein,
  Version + 1), **Beide behalten** (der neue heißt „… (2)“) oder Abbrechen.
- **Neuere Fassung:** Ist ein eingefügter Baustein oder Fehlerfall inzwischen neuer – in der
  mitgelieferten Bibliothek (mit einer neuen App-Version) oder als eigener Baustein (ersetzt oder
  vom Kollegen importiert) –, steht im Kapitel bzw. am Fall „Neuere Fassung von „…“: Version
  1 → 2“ mit **Aktualisieren**. Nach einer Rückfrage ersetzt die neue Fassung die Kopie an ihrer
  Stelle (eigene Änderungen daran gehen verloren); ein Fall behält seine Kennung, Verweise anderer
  Fälle bleiben. „Vor dem Export“ über der Vorschau nennt neuere Fassungen der Bibliothek als Hinweis.
- **Vorschläge nach Stichworten:** Jeder mitgelieferte Baustein trägt Stichworte (Software, Gerät,
  Prozessor, Modul). Was das Projekt nennt – Name, Modell und Notiz der Geräte, die LED-Wand mit
  Modul und Prozessor-Hersteller –, ergibt die Vorschläge: Der Knopf „Baustein einfügen …“ zeigt,
  wie viele noch fehlende Bausteine des Kapitels passen („2 passen“), in der Auswahl stehen sie
  oben mit „passt zum Projekt“. Nur ganze Wörter zählen („PC“ trifft „Medien-PC“, nicht „PCIe“).
- **Bausteine verwalten** (Leiste → Bausteine): alle eigenen nach Kapitel, mit Version, Autor
  und Datum; umbenennen, löschen, einzeln, als Auswahl oder alle **exportieren** (eine
  JSON-Datei zum Weitergeben per Mail oder Stick). **Importieren** nimmt eine oder mehrere solcher
  Dateien: Neues kommt dazu, eine höhere Version ersetzt die eigene, gleiche oder ältere wird
  übersprungen, ein anderer Baustein mit gleichem Namen heißt „… (2)“ – überschrieben wird nie
  stillschweigend. Danach steht die Zusammenfassung da („2 neu, 1 schon vorhanden“).
- **Fehlersuche** als Liste: je Schritt Stufe, Frage, Ja- und Nein-Ziel (anderer Schritt,
  Lösung, Gelöst, Anrufen, anderer Fall), Hinweis, Foto, „vorher kurz anrufen“, Stufe aus dem
  Modul (IM-Tausch: 496-2,0/rX3ioBF werkzeuglos mit Rücksprache, uS2+ nur Technik). Die Prüfung
  meldet fehlende Ziele, nie erreichte Schritte, Schleifen und Fälle ohne „Anrufen“. 15 Fälle
  aus Praxis und Herstellerhilfen liegen bei; eine neue Anleitung enthält die wichtigsten.
  **Antwort aus der Planung:** Eine Frage wie „Läuft das Signal über Glasfaser?“ entfällt in der
  Ausgabe, wenn alle Wände der LED-Wall-Kopie Glasfaser haben (bzw. keine) – es geht gleich mit
  Ja bzw. Nein weiter, die Box-Schritte erscheinen also nur mit Glasfaser.
- **LED-Wall:** Kennzahlen als Kopie aus der LED-Wall-Planung **derselben Projektdatei**
  (oder aus dem aktuellen Konfigurator) – bei mehreren Wänden jede mit Namen, im Kapitel je Wand
  eine Tabelle, Platzhalter `{wand.…}` für die erste und `{wand2.…}` usw. für die weiteren.
  Speichert jemand die Planung neu, zeigt die Anleitung „Planung geändert (Stand 7 → 9)“ mit den
  Unterschieden (auch neue, entfernte und umbenannte Wände) und übernimmt erst auf Klick. Haben
  die Wände verschiedene Module, gilt beim IM-Tausch die strengere Regel.
- **Bedienfeld:** ein oder mehrere Tastenfelder, je mit Gerät (Stream Deck Mini, MK.2, XL, +,
  Neo, + XL, Studio mit festem Raster; Companion und „frei“ mit wählbarem Raster bis 16 × 12),
  Name, Notiz (Drehregler, Touchleiste, Profil) und Stufe. Seiten anlegen, benennen, sortieren;
  eine Taste anklicken und Aufschrift (mehrzeilig wie am Gerät), „Was die Taste tut“, Notiz,
  Schrift- und Tastenfarbe, Bild und Stufe eintragen. **Navigation:** nächste Seite, vorige Seite
  oder „Öffnet …“ eine bestimmte Seite (Ordner) – ohne Aufschrift steht das Ziel auf der Taste.
  Tasten per Ziehen tauschen. Ein kleineres Raster (anderes Gerät) fragt nach, wenn dabei Tasten
  wegfallen. Im Handbuch und am Handy erscheint je Seite das Raster wie am Gerät (Nummer und
  Aufschrift) und darunter die Liste „Nummer – was die Taste tut“; Tasten über der Stufe bleiben
  ein leerer Platz, leere Seiten fallen weg. Die Prüfung meldet Tasten ohne Aufschrift. Text und
  Bausteine (z. B. „Stream Deck“) stehen über den Tastenfeldern. Importe aus Stream Deck,
  Companion und OBS füllen später dasselbe Modell.
- **Aus Mottulbox übernehmen** (immer als Kopie, danach von Hand ergänzbar):
  - **Jingle-Player** (Kapitel Bedienfeld): jede Bank eine Seite, jedes belegte Pad eine Taste
    mit Name, Farbe, „Spielt …“ bzw. „Startet bzw. stoppt …“ (Schleife) und dem Tastaturkürzel
    als Notiz; die Notiz des Felds sagt, dass erst „Live“ gewählt sein muss (und ob immer nur ein
    Jingle spielt).
  - **OSC-Steuerung** (Kapitel Bedienfeld): je Set ein Bedienfeld auf dem Raster der Steuerung –
    Kacheln mit Lage und Größe, Beschriftung und Farbe, „was sie tut“ in Worten (Regler, Taster,
    Schalter, Auswahl mit ihren Einträgen, Befehle an den LED-Prozessor), ohne OSC-Adressen. Bei
    mehreren Projekten erst das Projekt wählen. Kacheln werden der Reihe nach nummeriert; Lage
    und Größe bleiben wie in der Steuerung (kein Ziehen). Das **Verhältnis** folgt der Vorschau,
    die im Set eingestellt ist – Handy oder Tablet (hochkant oder quer) bzw. Desktop: Ein
    Handy-Layout steht schmal mit hohen Kacheln im Handbuch, ein Desktop-Layout breit; der Kopf
    des Felds nennt die Ansicht („Handy hochkant“).
  - **Video-Player** (Kapitel Software): ein Text zum Player (Ausgabe-Bildschirm, Überblendung,
    was die Wand zeigt, wenn nichts läuft) und je gespeicherter Playlist eine nummerierte Liste
    mit Titel und Dauer (ohne gespeicherte die gerade geladene).
  - Noch einmal übernehmen ersetzt die frühere Übernahme an ihrer Stelle – nach einer
    Rückfrage, denn Ergänzungen daran gehen verloren.
- **Verkabelung:** je Wand der Kopie Signal- und Stromplan mit Kabelverlauf (dieselbe Zeichnung
  wie die PDF-Doku des Konfigurators), Ports und Backup je Signalkette, Kreis, Phase und Strom je
  Stromkette, Prozessor und Glasfaser-Strecke – die Tabelle jeweils direkt unter ihrem Plan, klein
  und fein gesetzt. Blickrichtung im Kapitel: **von hinten** (ab Werk – dort wird gesteckt;
  gespiegelt, groß beschriftet) oder von vorne.
- **Kontakte** kommen aus dem **Firmenprofil** (App-Menü: Name, Logo, Akzentfarbe für Linien
  und Überschriften, Kontakte, Fernwartung) – als Kopie, damit die Datei beim Kollegen
  vollständig ist.
- **Zugangsdaten** stehen im Klartext in der Projektdatei; im PDF ab Werk „wird separat
  übergeben“, wahlweise geschwärzt oder gedruckt (Einstellung in der Druckvorschau). Die Stufe Bedienung zeigt sie nie.
- **Vor dem Export** (über der Vorschau, zugeklappt mit der Zahl im Kopf; die Zahl auch in der
  Leiste; bei Fehlern fragt auch das Drucken nach): leere Platzhalter, fehlender Kontakt,
  gedruckte Passwörter, fehlende oder veraltete LED-Wall-Planung, Probleme der Fehlerfälle,
  leere Kapitel, Fehler der Verkabelung laut Planung (Port oder Kreis überlastet, zu viele Ports). Bei Fehlern fragt der Export nach.
- **Fotos** stehen zentriert, die Bildunterschrift mittig darunter; mehrere Foto-Blöcke
  hintereinander stehen nebeneinander (zwei bzw. vier in zwei Spalten, sonst drei).
- **Wichtiges zuerst:** Sichtbar ist, was man fast immer braucht – im Fehlerfall Frage und
  Ja-/Nein-Ziel, beim Gerät Rolle, Kurzname, Name, Modell und Standort. Seltenes steht unter
  **Mehr** (Fall: Bereich und Stufe; Schritt: Foto, Hinweis, „vorher anrufen“, Antwort aus der
  Planung, Stufe aus dem Modul; Gerät: IP, Hinweis, Signalweg). Was dort gesetzt ist, zeigt
  zugeklappt eine kleine Marke („Hinweis“, „bespielt 2 Wände“). Die Stufe je Schritt und Block
  ist ein kleiner Knopf mit drei Balken – ein Klick schaltet Bedienung → Betreuung → Technik.
- **Schritte ganz zu lesen:** Das Feld eines Schritts und das der Frage im Fehlerfall wachsen mit dem
  Text, bei wenig Platz rücken die Knöpfe darunter. Ein Schritt bleibt ein Satz ohne Umbruch: Enter
  übernimmt ihn, eingefügte Umbrüche werden zu Leerzeichen.
- **Was fehlt noch** (über der Vorschau, zugeklappt mit „x von y erledigt“ im Kopf; die Liste
  scrollt in sich, damit die Vorschau im Bild bleibt): Fortschritt über wenige Meilensteine – Projekt,
  LED-Wall, Geräte, Ein-/Ausschalten, Fehlerfälle, Kontakt, leere Platzhalter, Fehler der
  Prüfung; abgewählte Kapitel zählen nicht. Ein offener Punkt führt mit einem Klick an seine Stelle.
- **Geführter Einstieg:** Solange die Anleitung frisch ist (kein Projekt, kein Kunde, keine Geräte,
  keine LED-Wand), bietet ein Hinweis oben **Einrichten** an. Vier Schritte: Projekt (Projekt,
  Kunde, Ort, Zeitraum, Titel) → LED-Wall (aus dieser Projektdatei, aus dem Konfigurator oder
  ohne Wand) → Geräte (Rolle und Name; Prozessoren aus der Planung mit einem Klick) → Kapitel. Die
  Kapitel sind vorgeschlagen: ohne Wand fallen LED-Wall und Verkabelung weg, mit einem Bedienfeld
  kommt das Kapitel dazu, mit einem Zuspieler „Software“. Jeder Schritt wirkt sofort – **Später**
  schließt, ohne etwas zu verlieren; **Fertig** führt ins Kapitel „Ein- und Ausschalten“.
- **Vorschau** neben dem Formular (ab 1000 px Breite des Werkzeugs, also auch bei 1024 × 600 und
  mit angehefteter Schublade; darunter unter dem Formular): Das Formular scrollt als Seite. Die
  Leiste der Kapitel (Auswahl und Pfeile) klebt oben, daneben klebt die Spalte mit Prüflisten,
  Kopf und Vorschau – höchstens so hoch wie das Fenster: Prüflisten und Kopf stehen, nur das Blatt
  scrollt in sich (sehr lange Prüflisten auch, damit mindestens 200 px Blatt bleiben). So bleibt
  beim Bearbeiten auch eines langen Kapitels alles im Bild, was man dabei braucht (geprüft in
  `e2e/mini-manual-layout.mjs`). Sie zeigt dieselbe Seite wie im PDF, Kapitel für Kapitel. Umschaltbar
  auf **Seiten**: das echte Handbuch-PDF der gewählten Stufe (derselbe Druck wie beim Export,
  mit Fußzeile) Seite für Seite – so sieht man, wo umbrochen wird; die Ansicht springt zur Seite,
  auf der das gewählte Kapitel beginnt. Erstellt wird es nach einer kurzen Pause im Tippen.
- Gespeichert wird als Teil „Anleitung“ der [Projektdatei](#projektdateien-und-projektordner),
  mit Fotos.

### Stromlast & Absicherung

Leistung ↔ Strom (1∼/3∼, mit Leistungsfaktor cos φ und Scheinleistung) und wie viele gleiche
Geräte auf einen 10- bis 63-A-Stromkreis passen – wahlweise mit 80 % Auslastung für den
Dauerbetrieb. cos φ zählt über 0 bis 1; ein Wert außerhalb ergibt kein Ergebnis (früher wurde er
still auf 0,01 bis 1 begrenzt), ein leeres Feld rechnet mit 1.

**Aufbau** (Pilot für die übrigen Rechner): zwei Karten, „Last“ und „Geräte pro Stromkreis“, die
sich zuklappen lassen. Zugeklappt zeigt jede ihre Antwort als Kurzfassung – „3.680 W · 16 A“
(dreiphasig mit „3∼“ davor, der Strom gilt dann je Leiter) bzw. „7 Geräte je Kreis“. Ab Werk ist
am Handy und im schmalen Fenster nur „Last“ offen, im breiten Fenster, in dem beide Karten
nebeneinander stehen, beide; was man selbst auf- und zuklappt, bleibt gemerkt. Passen Titel und
Kurzfassung nicht in eine Zeile (am Handy, im schmalen Fenster), steht die Kurzfassung unter dem
Titel. Am Handy passt die Seite so ohne Scrollen (393 × 710: 508 statt 929 px). In „Geräte pro Stromkreis“ steht die Antwort
„Max. Geräte“ über den Feldern – wer am Handy tippt, sieht sie über der Tastatur –, darunter Strom
je Gerät und die Summen. Anschluss (1∼ 230 V, 3∼ 400 V), Absicherung (10, 16, 32, 63 A) und
Auslastung (100 %, 80 % Dauer) wählt man mit einem Tipp; dass 16 A die Schuko-Steckdose und 32
und 63 A den CEE-Anschluss meinen, sagt das ⓘ.

**Am Drehstrom** zählt „Geräte pro Stromkreis“ je Außenleiter: Jedes Gerät hängt an einem Leiter
(U ÷ √3, an 400 V rund 230 V), die Absicherung gilt je Leiter – Max. Geräte = 3 × Geräte je
Leiter. „Strom je Gerät“ und „Summe Strom“ sind der Strom auf einem Außenleiter, „Summe Leistung“
die aller Geräte. Beispiel 500 W an 32 A: 3 × 14 = 42 Geräte, 30,31 A je Leiter. Für
Drehstromgeräte, die ihre Last selbst auf die drei Leiter verteilen, sind es so höchstens zwei zu
wenig, nie zu viele. Das ⓘ der Karte sagt es, sobald dreiphasig gewählt ist.

### Rigging-Last

Auflagerkräfte einer Traverse auf zwei Punkten und Strangkräfte im Bridle nach Anschlagwinkel,
mit Warnstufen: ab 45° zur Senkrechten der Hinweis „Flacher Winkel“, ab 60° „So nicht
anschlagen“. Ein leeres Eigengewicht zählt als 0, ein negatives ergibt kein Ergebnis. Richtwerte –
ersetzt keinen Sachkundigen.

**Aufbau** wie die Stromlast: „Traverse auf zwei Punkten“ und „Bridle (2 Stränge)“ lassen sich
zuklappen und zeigen dann ihre Antwort – „A 115 kg · B 85 kg“ bzw. „141 kg je Strang · 45°“. Am
Handy ist ab Werk nur die Traverse offen, im breiten Fenster beide nebeneinander; was man selbst
klappt, bleibt gemerkt. In jeder Karte steht die Antwort über den Feldern, die Winkel-Warnung
direkt darunter. Am Handy passt die Seite so ohne Scrollen (393 × 710: 631 statt 1281 px).

## Rechner

- **Kreisrechner:** Durchmesser, Radius, Umfang und Fläche – einen Wert eingeben, den Rest
  berechnen.
- **Audio-Delay & SPL:** Lautsprecher-Laufzeit aus der Distanz und Pegelabfall über die
  Entfernung. Die Temperatur darf negativ sein – am Handy öffnet ihr Feld deshalb die volle
  Tastatur (der Dezimaltastatur des iPhones fehlt das Minus); leer rechnet sie mit 20 °C. Aufbau
  wie die Stromlast: Beide Karten lassen sich zuklappen und zeigen dann ihre Werte („10 m ·
  29,1 ms“ bzw. „80 dB in 10 m“); „Pegel über Distanz“ ist ab Werk nur offen, wenn die Karten
  nebeneinander stehen, und zeigt offen den Pegel über den Feldern. Am Handy 476 statt 695 px.
- **Timecode-Rechner:** SMPTE-Timecode ↔ Frames ↔ Echtzeit, inklusive Drop-Frame (29,97/59,94),
  und Dauer zwischen In und Out. Timecodes lassen sich auch nur aus Ziffern tippen, paarweise von
  rechts gelesen: „1020312“ ist 01:02:03:12, ein oder zwei Ziffern sind Frames. Am Handy öffnen
  die Felder dafür die Zifferntastatur (sie hat keinen Doppelpunkt). „Frames (gesamt)“ zählt nur
  ganze Frames: „1,5“ ist rot und ergibt nichts (früher rechnete es still mit Frame 2); die
  Echtzeit in Sekunden rundet auf das nächste Bild. Die Framerate wählt man mit
  einem Tipp aus zehn Knöpfen (23,976 bis 60, „DF“ heißt Drop-Frame; was die Liste früher
  dazusagte, steht hinter dem ⓘ). Aufbau wie die Stromlast: Beide Karten lassen sich zuklappen;
  „Dauer zwischen zwei Timecodes“ ist ab Werk nur offen, wenn die Karten nebeneinander stehen,
  und zeigt zugeklappt die Dauer („00:05:30:00“), „Timecode ↔ Frames ↔ Echtzeit“ den Timecode
  mit seiner Framerate. Offen steht die Dauer über den Feldern. Am Handy 569 statt 749 px.

### RTA (Echtzeit-Analysator)

Spektrum des Mikrofons in Echtzeit – am Rechner mit jedem Eingang (Audio-Interface mit
Messmikrofon), am Handy in der Web-App.

- **Aufbau:** oben **Messen** und der Hauptpegel, darunter Leq, Max und Spitze, das Spektrum und
  direkt darunter Ansicht, Bewertung, Auflösung, Einfrieren und Zurücksetzen. Die Einstellungen
  (Feedback-Finder, Referenzen, Eingang & Kalibrierung, Anzeige) stehen in Karten darunter, die
  zugeklappt nur eine Zeile mit dem Stand zeigen – beim ersten Öffnen ist alles zu; welche offen
  sind, bleibt gemerkt. In den Karten wählt man mit einem Tipp: Empfindlichkeit, Kanal,
  Kalibrator, Mittelung, Spitzen, Pegelmesser, Skala, Farbe und Spektrogramm sind Knopfgruppen in
  ganzer Breite (am schmalen Handy brechen vier Knöpfe in zwei Reihen um); nur der Eingang bleibt
  eine Liste, weil es beliebig viele Geräte mit langen Namen gibt.
- **Quer** (Handy quer, oder das Fenster breiter als hoch und höchstens 500 px hoch – dieselbe
  Grenze wie die Kopfzeile der Web-App): links Spektrum und Wasserfall in voller Höhe, der
  Wasserfall auf derselben Frequenzachse unter dem Spektrum (Fadenkreuz und Ablesung wie
  hochkant), unter beiden Leq, Max, Spitze und die Statuszeile. Rechts eine schmale Spalte,
  immer in derselben Reihenfolge: Messen bzw. Stopp, Pegel, Ansicht, Bewertung mit Einfrieren und
  Zurücksetzen, Auflösung und **Einstellungen** – sie schiebt die Karten als Schublade über das
  Spektrum (scrollt in sich; ✕ oder ein Tipp daneben schließt sie), die Spalte bleibt bedienbar.
  Ohne Spektrogramm nimmt das Spektrum die ganze Höhe; Meldungen wie „Übersteuert“ stehen über
  dem Spektrum. Nichts scrollt, und Drehen baut nichts neu auf – die Messung zeichnet weiter.
  Im Fenster der App bestimmt quer das Fenster die Höhe (man zieht es niedrig), hochkant wie
  bisher der Inhalt. Skizzen: [Handy](bilder/rta-quer-handy.svg),
  [Fenster](bilder/rta-quer-fenster.svg).
- **Messen** startet das Mikrofon ohne die Sprachfilter der Geräte (Echo- und Rauschunterdrückung,
  automatischer Pegel); filtert ein Gerät trotzdem, steht das in der Statuszeile.
- **Spektrum** als Bänder (1/1, 1/3, 1/6 oder 1/12 Oktave nach IEC 61260) und als feine Kurve
  (1/24 Oktave), beides zusammen oder einzeln. Gemessen wird mit fünf FFT-Fenstern zugleich
  (Multi-Time-Window): tiefe Frequenzen fein aufgelöst, hohe mit schneller Antwort. Bewertung
  **Z, A oder C** (IEC 61672). Spitzen je Band gehalten oder langsam fallend.
- **Mittelung** aus, schnell (125 ms), langsam (1 s) oder unendlich – für rosa Rauschen am
  ruhigsten. **Einfrieren** hält die Anzeige an, **Zurücksetzen** beginnt Mittelung, Spitzen,
  Leq und Max neu.
- **Pegel:** LAF/LAS (bzw. C/Z), **Leq** seit dem Start, **Max** und die **Spitze**
  (größter Abtastwert, mit Warnung bei Übersteuerung).
- **Ablesen:** Zeiger bzw. Finger aufs Spektrum zeigt Frequenz, nächste Note mit Cent, Band- und
  Kurvenpegel.
- **Farbe** (Anzeige → Farbe): Akzent wie die App oder **neutral** – Pegel, Spektrum und
  Wasserfall in Weiß (im hellen Design Schwarz), z. B. für ein ruhiges Bild am Messplatz.
- **Spektrogramm** unter dem Spektrum (Anzeige → Spektrogramm), Farbe = Pegel, eine Zeile je
  0,1 s (gut 15 s Verlauf): **Wasserfall** – Frequenz waagrecht auf derselben Achse wie das
  Spektrum, eine Linie steht also genau unter ihrer Spitze, die Zeit läuft nach unten; oder
  **Zeitachse** – Zeit waagrecht nach links, Frequenz senkrecht. Beide mit Oktav-Gitter und
  Beschriftung; Zeiger bzw. Finger zeigt Frequenz, Note, Pegel und wie lange es her ist, das
  Fadenkreuz des Spektrums läuft durch den Wasserfall weiter.
- **Referenzen:** die aktuelle Kurve merken (bis zu sechs, benennbar, ein-/ausblendbar) und
  vergleichen; **Differenz** zeigt die laufende Messung minus der Referenz (0 dB = gleich), die
  Statuszeile nennt die Referenz.
  Gespeichert wird unbewertet in 1/24 Oktave – eine Referenz passt so zu jeder Auflösung und
  Bewertung.
- **Kalibrierung:** ohne zeigt der RTA dBFS (relativ zur Vollaussteuerung). Mit einem
  Kalibrator (94 oder 114 dB) auf dem Mikrofon setzt **Kalibrieren** den Offset, danach dB SPL;
  der Offset lässt sich auch eintippen. **Korrekturdatei** eines Messmikrofons (miniDSP UMIK,
  Dayton, REW – „Frequenz dB“ je Zeile) bereinigt dessen Frequenzgang.
- **Feedback-Finder:** meldet schmale, stehende Spitzen (deutlich über der Umgebung ±1/6
  Oktave und an derselben Frequenz) mit Frequenz, Note, Pegel und einem Filter-Vorschlag
  (Glocke 1/10 Oktave, Absenkung nach Prominenz); Empfindlichkeit niedrig/mittel/hoch; eine
  Liste behält die gefundenen Frequenzen fürs Einpegeln. Ein- und ausschalten in seiner Karte;
  zugeklappt zeigt sie die stärkste Spitze rot, im Spektrum ist sie markiert.
- **Grenzen:** Handymikrofone messen unter ~100 Hz und ganz oben zu wenig – für Vergleiche und
  Feedback reicht das, für Messungen ein Messmikrofon nehmen. Am Handy bleibt der Bildschirm
  während der Messung an.

### Testtongenerator

Testsignale fürs Einmessen, Kanäle prüfen und Proben – im eigenen kleinen Fenster und am Handy
(dieselben Signale wie der Testton des Testbildgenerators, ohne AV-Sync).

- **Eine Karte, oben die Ausgabe:** großer Knopf **Ton starten** (läuft der Ton: rote Fläche
  „Stopp“) und daneben, was gespielt wird; darunter Pegel, Kanäle und – am Rechner – das
  Ausgabegerät. Was man im Betrieb greift, steht damit immer an derselben Stelle; unter dem
  Strich das Signal, dessen Felder wechseln. Jedes Feld in ganzer Breite mit der Beschriftung
  darüber – am Handy (ab etwa 390 × 710 Pixel im Browser) passt jedes Signal ohne Scrollen.
- **Pegel** als Spitzenpegel in dBFS, Schieber von −60 bis −6 dBFS (gedeckelt) und Schnellwahl
  −20 (SMPTE RP 155), −18 (EBU R 68) und −12 dBFS. Dauertöne werden beim Start eingeblendet.
- **Kanäle:** beide, links, rechts, im Wechsel (sekündlich) oder **gegenphasig** – zum Finden
  verpolter Lautsprecher; die Kanal-Kennung nutzt immer beide.
- **Signal** per Knopf, auch während der Ton läuft (übergeblendet): **Sinus** mit Feld,
  logarithmischem Schieber (20 Hz bis 20 kHz) und Schnellwahl 50 Hz, 100 Hz, 440 Hz, 1 kHz,
  10 kHz; **Sweep** (Dauer je Durchlauf); **rosa** und **weißes Rauschen**; **Metronom**;
  **Kennung** (vertauschte Kanäle); **Polarität** (Puls für Polaritätsprüfer). Was ein Signal
  kann, steht hinter dem ⓘ bei „Signal“ – bei Signalen ohne eigene Felder gleich darunter.
- **Metronom:** Tempo 30 bis 300 BPM mit „−“/„+“ oder **Tippen** (Mittel der letzten Tipps,
  nach 2 s Pause neu), Schläge je Takt, betonte Eins. Ein neues Tempo gilt ab dem nächsten
  Schlag, ohne neu bei der Eins anzufangen. Punkte neben „Takt“ zeigen den klingenden Schlag,
  die Eins ist größer – genau zum Ton, nicht zum Bild.
- **Leertaste** startet und stoppt (nicht beim Schreiben in einem Feld).
- **Läuft weiter, auch verdeckt:** Das Fenster wird im Hintergrund nicht gedrosselt, das
  Metronom bleibt im Takt. „Wirklich beenden?“ nennt den laufenden Ton, und der Rechner schläft
  dabei nicht ein. Fenster schließen beendet den Ton; Signal, Pegel und Einstellungen bleiben
  gemerkt – gestartet wird nie von selbst.
- **Ausgabegerät weg:** Fällt es während des Tons aus (Interface abgezogen), endet der Ton, und
  ein Hinweis sagt es. Findet der Rechner schon beim Start keins, läuft der Ton mit dem Hinweis
  „Kein Ausgabegerät bereit“ – zu hören ist dann nichts.
- **Am Handy:** Der Ton kommt aus dem, was das Handy gerade nutzt (Lautsprecher, Kopfhörer,
  USB-Adapter ins Pult, Bluetooth); ein Ausgabegerät lässt sich dort nicht wählen. Das iPhone
  spielt auch im Stumm-Modus (ab iOS 17). Solange der Ton läuft, bleibt der Bildschirm an.
  Unter Android (Chrome) spielt der Ton weiter, wenn man die App wechselt oder den Bildschirm
  sperrt – das Metronom bleibt dabei im Takt. Hält das Handy den Ton an (am iPhone beim
  App-Wechsel, beim Sperren oder bei einem Anruf), springt der Knopf auf „Ton starten“ zurück,
  und ein Hinweis sagt es.

### Rechner fürs Handy (PWA)

Alle dreizehn kleinen Werkzeuge – Kreis, Projektionsverhältnis, Kameraobjektiv, Beamer-Lumen,
DMX-Dip-Schalter, Stromlast, Audio-Delay, RTA, Testtongenerator, Rigging-Last, Timecode,
Curving-Rechner und Betrachtungsabstand – gibt es zusätzlich (nicht den Show-Check, der den Rechner
selbst ausliest, und nicht die NovaStar-Steuerung, die per TCP mit dem Prozessor spricht) als
eigenständige Web-App „MottulBox“ ohne die übrige Mottulbox: https://mottul.github.io/project_mega/ im
Browser öffnen, über „Installieren“ bzw.
„Zum Home-Bildschirm“ als App ablegen, danach läuft sie **offline**. Dieselben Rechner wie am
Desktop (gleicher Code). Mit dem **Stern** heftet man Werkzeuge als **Favoriten** oben an; „Ordnen“
stellt ihre Reihenfolge mit Pfeilen ein, die übrigen folgen darunter als „Weitere Werkzeuge“ wie
in der App (das Handy merkt sich beides, neue Werkzeuge erscheinen von selbst unten). Der Knopf **„Darstellung“** oben rechts stellt wie das App-Menü der
Mottulbox Design (Dunkel, Hell, wie das Gerät) und Akzentfarbe ein; das Handy merkt sich beides.
Wo der Browser es anbietet (Android, Chrome), schaltet er dort auch **Vollbild** ein und aus: Status-
und Navigationsleiste verschwinden. Verlässt das Handy das Vollbild selbst (etwa mit „Zurück“),
zeigt das Menü wieder „Aus“. Am iPhone gibt es kein Vollbild für Web-Apps (Apple zeigt die
Statusleiste immer), dort fehlt der Eintrag. **Quer gehalten** (Handy, höchstens 500 px hoch)
fällt auf einer Rechner-Seite die Kopfzeile weg – sie kostete 53 von rund 390 px; links bleibt
eine schmale Leiste mit einem runden Knopf „←“ zur Übersicht, der nicht mitscrollt. Die Ränder
sparen Notch und Home-Balken aus. Startseite und „Was ist neu“ behalten ihre Kopfzeile, hochkant
und auf dem Tablet bleibt alles wie gehabt; Drehen baut die Seite nicht neu auf.
**Mit offener Tastatur** wird die Seite unter Android niedriger, statt als Ganzes nach oben zu
rutschen: Die Kopfzeile bleibt stehen, und das Feld, in das man tippt, ist zu sehen.
Eine neue Version meldet sich mit „Neu laden“, sonst greift sie beim nächsten Start – das kommt nur
vor, wenn sich an den Rechnern selbst, an gemeinsamen Bedienelementen oder an den Farben etwas
geändert hat, nicht bei Änderungen an anderen Werkzeugen. Ganz unten auf der Startseite steht
klein die **Version** (eine Kennung aus sieben Zeichen) mit dem Stand der Neuigkeiten – nach
„Neu laden“ sieht man dort, dass die neue Version läuft. Ein Tipp darauf öffnet **„Was ist
neu“**: was sich an der Handy-App geändert hat, neuester Tag zuerst; ein Punkt an „Was ist neu?“
zeigt, dass seit dem letzten Blick etwas dazugekommen ist. **Name, Symbol und Startbildschirm** der
installierten App legt das Handy beim Installieren fest: Android erneuert sie nach einer
Änderung von selbst, sobald Chrome sie bemerkt (beim Start, höchstens einmal am Tag, unter
Umständen mit Rückfrage); iOS nie – dort die App vom Home-Bildschirm entfernen und neu hinzufügen.
Wer nicht warten will: auch unter Android entfernen und neu installieren. Bauen und
Veröffentlichen: [ENTWICKLUNG.md](ENTWICKLUNG.md#rechner-pwa).

**Am Gerät geprüft** unter Android (Chrome, Dezember 2026): Die Rechner und der Testtongenerator
passen hochkant ohne Scrollen, der RTA quer; Eingaben und aufgeklappte Karten stehen nach dem
Schließen der Web-App noch da; Knopfgruppen passen ohne Querscrollen; die Timecode-Felder öffnen
die Zifferntastatur, die Temperatur nimmt ein Minus; Testton und Metronom laufen bei gesperrtem
Bildschirm weiter, solange sie laufen, bleibt der Bildschirm an, und nach einem App-Wechsel misst
der RTA wieder; die Blase eines ⓘ bleibt beim Wischen offen. Am iPhone
ist bisher nur die Kopfzeile unter der Statusleiste geprüft.

## Übergaben zwischen Werkzeugen

- **Medien-Info → Video-Konverter:** „Konvertieren“ übergibt die Dateien samt Zielsystem und
  Show-Raster. Zurück geht es mit „Quelle“, „Details“ oder „Ergebnis in Medien-Info prüfen“.
- **Video-Konverter / Medien-Info → Video-Generator:** „Zu einem Video zusammenfügen …“ übergibt
  die Dateien (Ordner werden dort aufgelöst). Das Ergebnis geht mit „In Player-Bibliothek
  übernehmen“ an den Video-Player (Wand-Auflösung und Einpassen wie dort eingestellt) und mit
  „In Medien-Info prüfen“ zur Kontrolle.
- **LED-Wall-Konfigurator → Packliste:** übernimmt Module, Standfüße, Ballast und Kabel und
  öffnet die Packliste im eigenen Fenster. Bei mehreren Wänden je Wand eine Kategorie
  („LED-Wall · Bar“); gleiche Module nennen die Summe über alle Wände. Dazu der Prozessor
  (geteilte einmal), die Backup-Leitungen der Signalketten und die Glasfaser-Strecke: CVT10-Boxen,
  Fasern, je Box ein PowerCON-Kabel; die Einspeisung heißt dann „CVT10 → erste Kachel“. Die
  Fasern kommen **aus dem Lager** (Singlemode LC-LC 20, 50, 100 m, Patch 1 und 3 m): je Faser das
  kürzeste Stück, das reicht, über 100 m die kleinste Kombination aus 100-m-Stücken plus Rest
  (150 m = 100 + 50 m, dazu LC-LC-Kupplungen für die Stöße). Multimode und Fasern ohne Länge
  stehen als Zeile zum Ausfüllen da.
- **Netzwerk-Scanner → NovaStar:** IP eines Geräts in die NovaStar-Steuerung (öffnet ihr kleines
  Fenster, der Scanner bleibt offen) bzw. die NovaStar-Kacheln der OSC-Steuerung übernehmen.
- **Netzwerk-Scanner → Manuals-Bibliothek:** das gemeldete Modell eines Geräts, sonst seinen
  Hersteller als Handbuch-Suche.
- **Video-Konverter / YouTube-Downloader → Video-Player:** „In Player-Bibliothek übernehmen“ an
  fertigen Konvertierungen und Video-Downloads (wie beim Video-Generator).
- **LED-Wall-Konfigurator → Video-Player:** „Aus LED-Wall“ übernimmt die Wand-Auflösung.
- **Jingle-Player, OSC-Steuerung, Video-Player → Mini-Manual:** Bänke und Kacheln als Bedienfeld,
  Playlists als Text im Kapitel Software (siehe Mini-Manual, „Aus Mottulbox übernehmen“).
- **Video-Player → OSC-Steuerung:** Die Anzeige-Kachel kann die Restzeit des laufenden Clips
  zeigen.

In der Kundenansicht sind die Sprünge in andere Werkzeuge ausgeblendet.

Weitere Übergaben sind geplant: [Gesamtplan](PLAN.md#verzahnung).

## Projektdateien und Projektordner

Eine **Projektdatei** (`.mottul`) hält die Planung eines Werkzeugs als Datei – zum Weitergeben an
Kollegen, zum Ablegen beim Kunden. Eine Datei kann mehrere Teile haben (heute die LED-Wall-Planung
und die Anleitung des Mini-Manuals, geplant die Packliste); **jedes Werkzeug liest und schreibt
nur seinen eigenen Teil**,
die anderen bleiben beim Speichern unverändert.

- **Ohne Datei** arbeitet ein Werkzeug wie immer – die schnelle Planung „nur für mich“ braucht
  keine Datei, der Stand bleibt trotzdem über einen Neustart erhalten.
- **Menü „Datei“** in der Leiste: Neu, Öffnen … (Strg+O), Speichern (Strg+S), Speichern unter …
  (Strg+Umschalt+S), Im Ordner zeigen und die zuletzt geöffneten Dateien. Daneben steht, woran man
  arbeitet: der Dateiname (mit Punkt, solange etwas ungespeichert ist) oder „ohne Datei“; derselbe
  Name steht im Fenstertitel. Gespeichert wird nur ausdrücklich, nie still.
- **Rückfragen:** „Neu“ und „Öffnen“ fragen, wenn ungespeicherte Änderungen verloren gingen. Hat
  jemand anderes die Datei inzwischen gespeichert (Netzlaufwerk), überschreibt Speichern sie nicht
  still: „Überschreiben / Speichern unter … / Abbrechen“. Enthält eine Datei beim Öffnen noch
  keine Planung dieses Werkzeugs, lässt sich die aktuelle hinzufügen oder eine leere anlegen
  (die aktuelle bleibt, bis das Speichern geklappt hat). Ist die Planung im zweiten Fenster offen
  und ändert sich dort etwas, während eine Rückfrage wartet, bricht die Aktion ab, statt das
  Falsche zu speichern. Eine **Vorlage** im LED-Wall-Konfigurator ersetzt nur die gewählte Wand;
  die Verbindung zur Datei bleibt, die Datei gilt danach als ungespeichert.
- **Sicherungen:** Vor jedem Überschreiben legt die App die bisherige Datei im Benutzerordner unter
  `Sicherungen/` ab (die letzten 10 je Datei; gleichnamige Dateien in anderen Ordnern haben
  eigene Sicherungen).
- **Online-Ablage** (App-Menü, für die Handy-Fassung des Mini-Manuals): ein Ordner, den ein
  Cloud-Dienst im Netz veröffentlicht – z. B. der **pCloud Public Folder** über pCloud Drive –, und
  seine Adresse (`https://filedn.eu/…/`). Die Mottulbox schreibt nur hinein, hochladen tut der
  Dienst; ein Zugang zu ihm steht nie in der App.
- **Projektordner:** im App-Menü; ab Werk `Dokumente/Mottulbox-Projekte` (wird beim ersten
  Speichern angelegt), änderbar, auch auf ein Netzlaufwerk. Eine neue Datei beginnt immer dort,
  „Öffnen“ im zuletzt benutzten Projektordner.
- Dateien aus einer neueren Mottulbox öffnet die App nicht; Teile, die sie nicht kennt, bleiben
  beim Speichern erhalten.
- **Fotos** (Mini-Manual) stecken in der Datei selbst. Beim Einfügen (JPG, PNG)
  verkleinert die App sie auf höchstens 2000 Pixel, dreht hochkant aufgenommene Handyfotos
  richtig und entfernt Metadaten wie den Aufnahmeort. Bis zum Speichern liegen sie im
  Benutzerordner unter `Projektfotos/`.

## Wo die Daten liegen

Alles liegt im Benutzerordner der App: Windows `%APPDATA%\Mottulbox`, macOS
`~/Library/Application Support/Mottulbox`, Linux `~/.config/Mottulbox`.

| Pfad                    | Inhalt                                                                   |
| ----------------------- | ------------------------------------------------------------------------ |
| `settings.json`         | App-Einstellungen inkl. Zielordner, NDI, Timer-Ablauf und Fensterlage der Rechner |
| `library.db`            | Bibliothek von Manuals und Video-Player (SQLite)                         |
| `player-media/`         | konvertierte Player-Medien und Thumbnails                                |
| `player-uploads/`       | vom Handy hochgeladene Originale; jedes geht mit dem letzten Medium, das daraus entstand (`….unfertig` lädt noch; Reste räumt der nächste Start weg) |
| `vgen-cache/`           | Video-Generator: Zwischenstücke (begrenzt, älteste zuerst gelöscht), Vorschaubilder, gerechnete Vorschauen (die neuesten 20) |
| `jingles/`              | Audiodateien des Jingle-Players                                          |
| `manuals/`              | importierte Handbücher                                                   |
| `bin/`                  | yt-dlp                                                                   |
| `ffmpeg/`               | in der App aktualisierte ffmpeg-Builds (Windows, Linux)                  |
| `Local Storage/`        | Werkzeug-Zustände (OSC-Projekte, LED-Wall-Planungen, Packlisten, Anleitungen …) |
| `Sicherungen/`          | frühere Stände von Projektdateien (die letzten 10 je Datei)              |
| `Projektfotos/`         | Fotos der Projektdateien und das Logo des Firmenprofils, benannt nach ihrem Inhalt (sha256) |
| `Bausteine/`            | eigene Bausteine des Mini-Manuals (eine Datei je Baustein)               |
| `avtoolbox-debug.log`   | Debug-Log – erste Anlaufstelle bei Problemen im gepackten Build          |

Projektdateien (`.mottul`) liegen dort, wo man sie speichert – ab Werk im Projektordner
`Dokumente/Mottulbox-Projekte`.
