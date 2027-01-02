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
  von einer nichts mehr da, lässt sie sich nicht starten. Ein Tipp auf „Bibliothek“ **klappt sie ein**: Dann
  steht daneben, wie viele Medien darin sind, und Kamera und „+ Hochladen“ bleiben erreichbar. Das Handy
  merkt es sich. **Hochladen** von Dateien sowie Fotos und Videos direkt mit der
  Kamera – sie werden wie beim Import auf die Wand gerechnet. Höchstens 8 GB je Datei, und auf dem
  Rechner müssen danach noch 2 GB frei bleiben; abgewiesene Dateien meldet die Seite mit Grund.
  Eine Leiste unten am Rand zeigt, wie weit die Datei ist und wie schnell es gerade geht („Lädt 1/3“,
  Prozent, „850 MB von 2,0 GB · 30 MB/s · noch etwa 40 s“) – so sieht man auch bei langsamem WLAN, dass
  etwas läuft; kommt fünf Sekunden lang nichts durch, steht dort „stockt seit …“. Danach zeigt
  sie, was der Rechner damit macht („Misst die Lautheit“, „Rechnet um“) – dafür braucht er das Handy
  nicht mehr –, und zuletzt „In der Bibliothek“ oder den Grund, warum es nicht ging; der bleibt, bis du
  ✕ antippst. Jedes Handy zeigt nur seine eigenen Dateien, auch wenn du die Seite neu lädst.
  Das Original bleibt am Rechner, bis dort das letzte Medium gelöscht wird, das daraus entstand.
  Wie lange das Hochladen dauert, ist egal. Schließt du die Seite oder kommt eine Minute lang nichts
  mehr an (Handy aus dem WLAN), bricht der Rechner ab und behält nichts von der Datei – dann noch
  einmal hochladen. Lass das Display dabei an, die Leiste erinnert daran: Ein gesperrtes Handy hält das
  Hochladen womöglich an.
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
  Start/Pause, Schleife, Zufall, Stumm und Jingle-Pads im Modus „Toggle“. Im schnellen WLAN zeigt der
  Knopf beim zweiten Tipp schon das Gegenteil. Play/Pause, Start/Pause und Toggle-Pads nehmen deshalb
  nach einem Tipp 0,3 Sekunden nichts an: Zweimal schnell auf „Play“ spielt. Danach gilt ein Tipp dem,
  was der Knopf jetzt zeigt. „Weiter“, „Zurück“ und One-Shot-Pads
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

## Steuern aus eigenen Programmen

Was die Steuerseiten am Handy können, geht auch aus Companion, einem Stream-Deck-Plugin oder einem
eigenen Skript: ein HTTP-`POST` mit einem Befehl als JSON.

- **Adresse:** `http://<IP-des-Rechners>:<Port>/api/command`, der Port steht unten je Werkzeug.
  Dieselben Befehle nimmt die Fernsteuer-App unter Port 8090 an, z. B. `…:8090/player/api/command`.
  Es gelten die Ports ab Werk, im Werkzeug lassen sie sich ändern.
- **Voraussetzung:** „Handy“ ist im Werkzeug eingeschaltet. Video-Player und Stage-Timer müssen dafür nicht
  offen sein, Jingle-Player und OSC-Steuerung schon.
- **Kein Passwort, keine besonderen Kopfzeilen.** Wer eine `Origin`-Kopfzeile mitschickt, bekommt
  meist 403: So weist die App fremde Websites ab.
- **Nur `POST`.** Ein einfacher Aufruf der Adresse (`GET`) löst nichts aus.
- **Antwort:** `{"ok":true}` heißt „angekommen“. Einen Befehl mit unbekanntem Namen oder falschem Feld
  verwirft die App; nur der Video-Player sagt das mit `{"ok":false}`. Ob etwas geschah, zeigt der Stand.
- **Stand lesen:** `GET …/api/state` liefert ihn als JSON, `GET …/api/events` schickt jede Änderung von
  selbst (Server-Sent Events; auf einem ruhigen Strom jede Sekunde `{"type":"ping"}`).

**Companion:** eine Verbindung „Generic HTTP“, Aktion „POST“, die Adresse von oben und als Body einen
Befehl aus den Tabellen. Zum Ausprobieren in der Eingabeaufforderung oder im Terminal:

```
curl -d "{\"type\":\"play\"}" http://192.168.1.20:8088/api/command
```

In der PowerShell:

```
Invoke-RestMethod -Method Post http://192.168.1.20:8088/api/command -Body '{"type":"play"}'
```

Lieber den Zielzustand schicken (`play`, `pause`) als umschalten (`toggle`): Kommt ein Befehl doppelt an,
bleibt es dabei. Plätze zählen überall ab 0, der erste Titel hat `"index":0`.

### Video-Player (Port 8088)

| Befehl | Wirkung | Werte |
| ------ | ------- | ----- |
| `{"type":"play"}` | spielen | |
| `{"type":"pause"}` | anhalten | |
| `{"type":"toggle"}` | umschalten | |
| `{"type":"next"}` | nächster Titel | |
| `{"type":"prev"}` | voriger Titel | |
| `{"type":"goto","index":2}` | Titel der laufenden Playlist starten | Platz ab 0 |
| `{"type":"seek","positionSec":30}` | an eine Stelle im Titel springen | Sekunden, 0 bis 86400 |
| `{"type":"replace","mediaIds":["…"],"name":"Pause","index":0}` | andere Playlist starten | bis 1000 Medien; `name` (▶ am Reiter) und `index` (Titel, mit dem sie beginnt) dürfen fehlen |
| `{"type":"add","mediaIds":["…"],"at":1}` | Medien in die laufende Playlist | bis 1000; ohne `at` ans Ende |
| `{"type":"remove","index":2,"mediaId":"…"}` | Titel aus der laufenden Playlist nehmen | mit `mediaId` nur, wenn dort noch dieses Medium steht; ohne zählt nur der Platz |
| `{"type":"move","from":3,"to":0}` | Titel verschieben | Plätze ab 0 |
| `{"type":"setVolume","volume":0.8}` | Lautstärke | 0 bis 1 |
| `{"type":"setMuted","muted":true}` | stumm | `true`, `false` |
| `{"type":"setLoop","loop":"all"}` | wiederholen | `none`, `one` (Titel), `all` (Playlist) |
| `{"type":"setShuffle","shuffle":true}` | Zufall | `true`, `false` |
| `{"type":"setTransition","transition":"crossfade","transitionMs":800}` | Übergang | `cut`, `crossfade`; Dauer 100 bis 5000 ms, darf fehlen |
| `{"type":"setImageDuration","seconds":10}` | Standzeit der Bilder | 1 bis 3600 s |
| `{"type":"setDefaultFit","fit":"blur"}` | Aufbereitung neuer Uploads | `blur`, `bars` (Letterbox), `stretch`, `original` |

Die Kennungen der Medien (`id`) nennt `GET …/api/library`. Gespeicherte Playlists stehen im Stand unter
`savedPlaylists`, mit `name` und `mediaIds`: beides so an `replace` geben, und sie läuft.

### Jingle-Player (Port 8089)

| Befehl | Wirkung | Werte |
| ------ | ------- | ----- |
| `{"type":"trigger","padId":"…"}` | wie ein Klick auf das Pad | ein Pad im Modus „Toggle“ schaltet um |
| `{"type":"setPlaying","padId":"…","playing":true}` | Pad starten oder stoppen | läuft es schon (nicht), geschieht nichts |
| `{"type":"stopAll"}` | alles stoppen | |

Die Kennungen der Pads stehen im Stand unter `pads` (`id`, `label`), aber nur die der Bank, die am Rechner
offen ist. `playing` nennt, was läuft.

### OSC-Steuerung (Port 8091)

Hier heißt das erste Feld `kind`. `id` ist die Kachel; die Kennungen stehen im Stand unter `widgets`, mit
`type`, `label`, `min` und `max`. Gesendet wird die OSC-Adresse der Kachel.

| Befehl | Wirkung | Werte |
| ------ | ------- | ----- |
| `{"kind":"fader","id":"…","value":0.5}` | Fader stellen | `min` bis `max` der Kachel, die App begrenzt nicht |
| `{"kind":"toggle","id":"…","on":true}` | Schalter | `true`, `false` |
| `{"kind":"button","id":"…","down":true}` | Taster drücken, mit `false` loslassen | beide schicken, sonst bleibt er gedrückt |
| `{"kind":"xy","id":"…","x":0.5,"y":0.5}` | XY-Feld | wie beim Fader |
| `{"kind":"color","id":"…","r":1,"g":0.5,"b":0,"a":1}` | Farbe | je 0 bis 1; `a` darf fehlen (1) |
| `{"kind":"select","id":"…","index":1}` | Auswahl | Platz ab 0 |
| `{"kind":"bank","id":"…","index":1,"value":1}` | Feld einer Bank | Schalter und Taster: 1 an, 0 aus; Potis: ihr Wert |
| `{"kind":"knob","id":"…","value":0.5}` | Poti | wie beim Fader |
| `{"kind":"knobStep","id":"…","delta":1}` | Endlos-Poti, ein Schritt | 1 oder −1 |
| `{"kind":"selectSet","id":"…"}` | Set wechseln | Kennung aus `sets` im Stand |

Wer nur OSC senden will, schickt es besser direkt an MadMapper oder das Pult. Diese Befehle lohnen sich,
wenn die Oberfläche am Rechner mitgehen soll.

### Stage-Timer (Port 8092)

| Befehl | Wirkung | Werte |
| ------ | ------- | ----- |
| `{"type":"start"}` | starten, nach einer Pause weiter | |
| `{"type":"pause"}` | anhalten | |
| `{"type":"toggle"}` | umschalten | |
| `{"type":"reset"}` | Abschnitt auf volle Zeit | läuft er, läuft er weiter |
| `{"type":"resetAll"}` | stopp, zurück zum ersten Abschnitt | |
| `{"type":"next"}` | nächster Abschnitt | läuft der Timer, läuft er weiter |
| `{"type":"prev"}` | voriger Abschnitt | ebenso |
| `{"type":"goto","index":2}` | Abschnitt anspringen | Platz ab 0 |
| `{"type":"adjust","deltaSec":60}` | Restzeit ändern | Sekunden, −3600 bis 3600 je Befehl |
| `{"type":"message","text":"Bitte zum Ende kommen","flash":true}` | Nachricht an die Bühne | bis 200 Zeichen; `flash` blinkt, darf fehlen |
| `{"type":"clearMessage"}` | Nachricht wegnehmen | |
| `{"type":"setDisplayMode","mode":"clock"}` | Bühne zeigt Timer oder Uhr | `timer`, `clock` |

Im Stand: `remainingSec` (Restzeit, beim Überziehen negativ), `running`, `current` (Abschnitt ab 0) und
`segments`.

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
- **Der Rechner bleibt wach**, solange ein Gerät verbunden ist – ein Handy als Jingle-Fernbedienung
  soll auch nach einer halben Stunde Pause noch auslösen. Verlässt ein Gerät das WLAN, ohne die
  Seite zu schließen, gilt es noch einige Minuten als verbunden.
