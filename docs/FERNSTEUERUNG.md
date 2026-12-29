# Fernsteuerung per Handy/Tablet

Video-Player, Jingle-Player, OSC-Steuerung und Stage-Timer lassen sich vom Handy oder Tablet im
selben Netz steuern – im Browser, ohne App-Installation.

## Einschalten

- Im jeweiligen Werkzeug mit **„Handy“** in der Ausgabe-Leiste einschalten. Standardmäßig ist sie
  aus; sie ist im lokalen Netz erreichbar und hat kein Passwort. Den Port stellt der Bereich
  „Handy“ der Einstellungs-Schublade ein (Gruppe „Ausgaben“; beim Stage-Timer „Handy & Browser“).
- Der **QR-Code** im Werkzeug – oder hinter dem Handy-Knopf auf dem Startbildschirm – führt direkt
  zur Fernsteuer-App.
- Eingeschaltete Fernsteuerungen starten beim nächsten App-Start samt Port wieder. Kacheln von
  Werkzeugen mit laufender Fernsteuerung tragen auf dem Startbildschirm den Hinweis
  „Fernsteuerung“.
- **Ausschalten** wirkt sofort: Kein Handy kann mehr etwas steuern, auch keines, das gerade
  verbunden ist. Nur eine Datei, die ein Handy gerade hochlädt, kommt noch ganz an. Weitere Dateien
  aus derselben Auswahl nimmt der Rechner nicht mehr an, die Seite nennt sie als „nicht geladen“.

## Die Fernsteuer-App

**`http://<IP-des-Rechners>:8090`** – eine Startseite mit großen Kacheln für alle
Fernsteuerungen; ausgeschaltete sind ausgegraut, mit Hinweis, wo man sie einschaltet. Die
Adresse antwortet, solange am Rechner mindestens eine Fernsteuerung läuft.

| Werkzeug      | Seite in der App | Eigene Adresse (weiterhin nutzbar) |
| ------------- | ---------------- | ---------------------------------- |
| Video-Player  | `/player/`       | Port 8088                          |
| Jingle-Player | `/jingle/`       | Port 8089                          |
| OSC-Steuerung | `/osc/`          | Port 8091                          |
| Stage-Timer   | `/timer/`        | Port 8092                          |

## Was die Steuerseiten können

- **Video-Player:** Transport, Playlists ansehen und starten, Playlist ordnen (ziehen, entfernen), Medien
  aus der Bibliothek hinzufügen. **Ein Tipp auf eine gespeicherte Playlist zeigt sie nur**, auf der Wand
  läuft alles weiter (▶ steht an der laufenden). Erst „Starten“ oder ein Tipp auf einen Titel darin
  bringt sie auf die Wand. Was du ansiehst, sieht nur dein Handy; der Kopf der Seite zeigt immer, was
  läuft. Ein Medium aus der Bibliothek kommt in die laufende Playlist; neue anlegen und
  andere umbauen geht am Rechner, das Handy zeigt es gleich. Was am Rechner aus der Bibliothek
  gelöscht wird, verschwindet auch am Handy. Gespeicherte Playlists zählen dann weniger („2 von 3“); ist
  von einer nichts mehr da, lässt sie sich nicht starten. **Hochladen** von Dateien sowie Fotos und Videos direkt mit der
  Kamera – sie werden wie beim Import auf die Wand gerechnet. Höchstens 8 GB je Datei, und auf dem
  Rechner müssen danach noch 2 GB frei bleiben; abgewiesene Dateien meldet die Seite mit Grund.
  Eine Leiste unten am Rand zeigt, wie weit die Datei ist („Lädt 1/3“, Prozent, „850 MB von 2,0 GB ·
  noch etwa 40 s“); kommt fünf Sekunden lang nichts durch, steht dort „stockt seit …“. Danach zeigt
  sie, was der Rechner damit macht („Misst die Lautheit“, „Rechnet um“) – dafür braucht er das Handy
  nicht mehr –, und zuletzt „In der Bibliothek“ oder den Grund, warum es nicht ging; der bleibt, bis du
  ✕ antippst. Jedes Handy zeigt nur seine eigenen Dateien, auch wenn du die Seite neu lädst.
  Das Original bleibt am Rechner, bis dort das letzte Medium gelöscht wird, das daraus entstand.
  Wie lange das Hochladen dauert, ist egal. Schließt du die Seite oder kommt eine Minute lang nichts
  mehr an (Handy aus dem WLAN), bricht der Rechner ab und behält nichts von der Datei – dann noch
  einmal hochladen. Lass das Display dabei an: Ein gesperrtes Handy hält das Hochladen womöglich an.
  Der Rechner bleibt so lange von selbst wach, und beim Beenden fragt die Mottulbox vorher nach – auch
  wenn die Fernsteuerung inzwischen aus ist.
  Dazu Übergang (Schnitt oder Überblenden samt Dauer), Bild-Standzeit und Aufbereitung neuer
  Uploads (Letterbox, Blur, Strecken, Unverändert).
- **Jingle-Player:** Pad-Raster der aktuellen Bank mit Live-Status und „Alles stoppen“. Der Ton
  kommt vom Rechner – dort muss der Jingle-Player geöffnet sein.
- **OSC-Steuerung:** dieselbe Oberfläche wie am Rechner, Sets umschaltbar; gesendet wird vom
  Rechner aus, wo die OSC-Steuerung geöffnet sein muss.
- **Verbindung weg:** Alle Steuerseiten zeigen das gleich. Der Punkt im Kopf steht für die
  Verbindung zur Mottulbox – grün verbunden, rot getrennt. Nach zwei Sekunden ohne Verbindung
  erscheint oben „Keine Verbindung zur Mottulbox – es wird automatisch erneut verbunden …“, und
  die Bedienung ist abgeblendet und gesperrt, damit kein Tipp ins Leere geht; „Alle
  Fernsteuerungen“ und Vollbild bleiben bedienbar. Kurze Aussetzer bleiben still. Hinweise wie
  „Jingle-Player ist nicht geöffnet“ verschwinden so lange – der Stand ist dann unbekannt. Die
  Seite verbindet sich von selbst neu, auch wenn die Fernsteuerung am Rechner zwischendurch aus
  war, und zeigt dann den aktuellen Stand; neu laden ist nie nötig (am Handy unter Android
  geprüft, Dezember 2026). Auch eine Verbindung, die nach einem WLAN-Aussetzer nur noch scheinbar
  offen ist, erkennen alle Seiten: Der Rechner meldet sich mindestens jede Sekunde, bleibt das
  drei Sekunden aus, baut die Seite neu auf.
- **Doppelter Tipp:** Ein Knopf schickt, was er zeigt – „Play“ heißt spielen, nicht umschalten.
  Reagiert das WLAN träge und man tippt noch einmal, bleibt es dabei; das gilt für Play/Pause,
  Start/Pause, Schleife, Zufall, Stumm und Jingle-Pads im Modus „Toggle“. Zeigt der Knopf schon
  das Gegenteil, gilt der Tipp dem, was er jetzt zeigt. „Weiter“, „Zurück“ und One-Shot-Pads
  wirken bei jedem Tipp. Das ✕ in der Playlist des Players entfernt nur den Titel, auf den du
  getippt hast: Nach einem Tipp und immer, wenn die Liste nachrückt, nimmt es 0,3 Sekunden nichts
  an – mehrere Titel nacheinander entfernen geht weiter, etwa drei pro Sekunde. Steht am Rechner
  an dem Platz inzwischen ein anderer Titel, bleibt er.
- **Stage-Timer:** große Restzeit in den Farben der Bühnenanzeige, Start/Pause/Stopp, Abschnitte
  vor, zurück, neu starten oder direkt anspringen, ±1 Minute, Timer/Uhr umschalten und Nachrichten
  an die Bühne (mit Schnellnachrichten). Abschnitte und Schwellen werden am Rechner bearbeitet.
  Funktioniert auch bei geschlossenem Werkzeug, weil der Timer im Hauptprozess läuft.

## Bühnen-Anzeige des Stage-Timers im Browser

Für Geräte ohne NDI – Fernseher mit Browser, Tablet als Referentenmonitor, zweiter Rechner:
**`http://<IP-des-Rechners>:8092/anzeige`** (bzw. `…:8090/timer/anzeige`; QR-Code im Stage-Timer
in der Schublade unter „Handy & Browser“, Link „Bühnen-Anzeige“ auf der Startseite der Fernsteuer-App). Sie
läuft, solange die Fernsteuerung des Stage-Timers eingeschaltet ist.

- Reine Anzeige, keine Knöpfe – sieht aus wie das Ausgabefenster: Restzeit in Warnfarbe,
  Redner/Titel, Uhrzeit, Restzeit-Balken, Nachrichten an die Bühne, Uhr-Modus.
- Uhrzeit und Zeitzone kommen vom Rechner, nicht vom Anzeigegerät. Der Rechner meldet sich
  mindestens jede Sekunde; bleibt das aus (auch bei einer scheinbar noch offenen Verbindung nach
  einem WLAN-Aussetzer), baut die Seite neu auf und zeigt nach zwei Sekunden oben einen roten
  Streifen „Keine Verbindung zur Mottulbox …“ – ein stehengebliebenes Bild sieht nie wie die
  echte Restzeit aus.
- Antippen bzw. Klicken schaltet auf Vollbild, der Mauszeiger verschwindet nach drei Sekunden.
- Bewusst schlicht gebaut, damit sie auch in älteren Smart-TV-Browsern läuft (ohne
  Server-Sent Events fragt sie jede Sekunde nach).

Ist ein Werkzeug in mehreren Fenstern offen, gehen Befehle vom Handy nur an das Fenster, dessen
Stand das Handy zeigt – nichts wird doppelt abgespielt.

## Vollbild

- **iPhone:** Vollbild gibt es nur als Web-App vom Home-Bildschirm – in Safari *Teilen → „Zum
  Home-Bildschirm“*. Sie startet ohne Browserleiste und wechselt zwischen allen Steuerseiten, ohne
  sie zu verlassen (deshalb ein gemeinsamer Port für alle).
- **Android/iPad:** zusätzlich ein Vollbild-Knopf. Die Seite merkt sich den Wunsch und holt das
  Vollbild nach einem App-Wechsel beim nächsten Tippen zurück.

## Grenzen

- Über http im lokalen Netz erlauben Browser weder eine echte App-Installation (Android) noch das
  Wachhalten des Displays (Wake Lock). Für die Show am Gerät die automatische Bildschirmsperre
  abschalten – auch am Gerät mit der Bühnen-Anzeige (Bildschirmschoner, Energiesparen).
- Ohne Passwort kann jeder im selben Netz steuern – in fremden Netzen nur bei Bedarf einschalten
  (siehe [SICHERHEIT.md](SICHERHEIT.md)). Die Befehle werden dabei Feld für Feld geprüft;
  Desktop-Einstellungen wie das Idle-Bild lassen sich vom Handy nicht ändern.
- **Websites steuern nicht mit:** Eine fremde Seite, die auf einem Gerät im Netz offen ist, kann
  der Fernsteuerung nichts schicken (Antwort 403). Erreichbar ist die Fernsteuerung über die
  IP-Adresse aus dem QR-Code oder den Namen des Rechners (`regie-pc`, `regie-pc.local`,
  `regie-pc.fritz.box`). Ein anderer Name, der nur auf den Rechner zeigt (eigener DNS-Eintrag,
  Reverse-Proxy), wird abgewiesen – dann die IP-Adresse nehmen.
- **Steuern aus eigenen Programmen** (Companion, Stream Deck, Skripte) geht wie bisher: ein
  POST an `api/command` ohne `Origin`-Kopfzeile. Zum Umschalten mit einer Taste gibt es weiter
  `toggle` (Player, Timer) und `trigger` (Jingle-Pad). `remove` des Players entfernt, was an dem
  Platz `index` steht; mit der Kennung des Mediums dazu (`mediaId`) nur, wenn dort noch dieses
  steht. Wer `api/events` mitliest: Auf einem ruhigen Strom kommt jede Sekunde `{"type":"ping"}`.
- **Der Rechner bleibt wach**, solange ein Gerät verbunden ist – ein Handy als Jingle-Fernbedienung
  soll auch nach einer halben Stunde Pause noch auslösen. Verlässt ein Gerät das WLAN, ohne die
  Seite zu schließen, gilt es noch einige Minuten als verbunden.
