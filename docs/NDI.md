# NDI-Ausgabe (optional, experimentell)

Video-Player und Stage-Timer können ihr Bild als **NDI-Quelle** ins Netz senden – etwa in einen
Bildmischer, nach OBS oder vMix. Das dafür nötige native Binding ist **keine reguläre
Abhängigkeit**: Ohne das Modul läuft die App unverändert, das Panel zeigt dann „NDI-Modul nicht
verfügbar“.

## Bedienung

Ein- und ausschalten mit **„NDI“** in der Ausgabe-Leiste des Werkzeugs (sie ist rot umrandet,
solange etwas live ist); eingestellt wird im Bereich **„NDI“** der Einstellungs-Schublade (Gruppe
„Ausgaben“; in beiden Werkzeugen derselbe Baustein `components/NdiAusgabe.tsx`, der Kopf nennt Name,
Auflösung und Bildrate):

| Werkzeug     | Einstellungen                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| Video-Player | Quellenname, Auflösung (Wand, Halbe Wand, eingebettet in 1920 × 1080 oder 1280 × 720), 25/30/50 fps, Ton mitsenden |
| Stage-Timer  | Quellenname, 1920 × 1080 oder 1280 × 720, 25/30/50 fps                                                             |

- Gerendert wird in einem eigenen, unsichtbaren Fenster – ein Vollbild-Ausgabefenster braucht es
  dafür nicht. Es hat immer die volle Größe der Ausgabe, auch wenn der Bildschirm kleiner ist (eine
  Wand mit 3840 × 1080 an einem 1080p-Laptop).
- Der Ton des Video-Players geht **Pre-Fader** raus (unabhängig von lokaler Lautstärke/Stumm).
- Volle Auflösung braucht Gigabit-LAN (rund 100–150 Mbit/s bei 1080p30).

## Einrichtung (einmalig)

Voraussetzungen: Internet, git, **Python 3** (python.org, „Add to PATH“ anhaken – node-gyp
braucht es) und C++-Build-Werkzeuge (Windows: Visual Studio „Desktop development with C++“,
macOS: Xcode Command Line Tools, Linux: build-essential).

```bash
npm run ndi:setup               # Neu-Bau erzwingen: npm run ndi:setup -- --force
```

Das Skript arbeitet die Schritte ausdrücklich und kontrolliert ab:

1. klont den sende-fähigen Fork `rse/grandiose` nach `vendor/grandiose`,
2. installiert dessen Laufzeit-Abhängigkeiten ohne Install-Skripte,
3. lädt das NDI-SDK und prüft das Ergebnis (der Upstream-Downloader meldet Fehler sonst nicht),
4. kompiliert gegen die Electron-Header der App.

Danach die App neu starten. Nach einem Electron-Upgrade baut ein erneuter Lauf neu (das Skript
merkt sich die Electron-Version). Zwingend ist das nicht: grandiose nutzt die stabile N-API, ein
älteres Kompilat lädt weiter (unter Windows geprüft: Build für 44.5.1 unter Electron 45.0.0).

**Paketierung:** `npm run package` nimmt nur die Laufzeitdateien mit (Binary, NDI-Runtime-DLL,
`index.js`/`package.json`, Lizenz) – nicht SDK, `.git` oder Build-Reste. Die DLL liegt neben dem
Binary, der Zielrechner braucht also keine eigene NDI-Installation. Die Installer aus der CI
(„Installer bauen“, GitHub Releases) enthalten NDI **nicht** – dort läuft kein `ndi:setup`.

**Weitergabe:** Das NDI-SDK ist lizenzgebührenfrei, und die Runtime darf mit der App ausgeliefert
werden – aber nur mit Auflagen, die die App noch nicht erfüllt (laut
[NDI-Doku](https://docs.ndi.video/docs/sdk/licensing), Stand Oktober 2026; verbindlich ist der
Lizenzvertrag im Hauptordner des SDK):

- „NDI® is a registered trademark of Vizrt NDI AB“ im Info-Bereich der App und in der Doku,
- ein Link zu ndi.video nahe jeder Stelle, an der NDI gewählt wird, dazu in Doku und Website,
- die Lizenzbedingungen der App decken die Vorgaben des NDI-Lizenzvertrags ab,
- die Hinweisdatei zu den Fremdbibliotheken des SDK reist mit den NDI-Binärdateien mit (das Setup
  übernimmt bisher nur `include/` und `lib/`),
- die mitgelieferte Runtime wird aktuell gehalten.

Für Installer mit NDI müsste die CI außerdem das Binding je System und Architektur selbst bauen
(Fork klonen, SDK laden, gegen Electron kompilieren) – für macOS also arm64 und x64 getrennt.

> **Warum kein `npm install github:rse/grandiose`?** Neuere npm-Versionen blockieren
> Install-Skripte fremder Pakete (allow-scripts). Das Paket landet dann ohne NDI-SDK und
> unkompiliert in `node_modules`, und electron-builder packt undeklarierte Module nicht mit.

## Aufbau (Entwicklung)

| Datei                            | Aufgabe                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `main/services/ndi/ndi.ts`           | Binding laden (paketiert → `vendor/` → `node_modules`), Konstanten normalisieren, NDI einmal initialisieren        |
| `main/services/erfassung/offscreenErfassung.ts` | **ein** unsichtbares Fenster je Werkzeug auf einer App-Route, geteilt von NDI und dem Stream fürs Heimnetz: paint-Bilder (einmal umgewandelt für alle), Ton aus dem Spiegel, Größe/Bildrate/Route nach den Ausgängen |
| `main/services/ndi/ndiSender.ts`     | NDI-Sender für beide Werkzeuge: Bilder und Ton aus der Erfassung → NDI, Start/Stopp/Abbau des nativen Senders |
| `main/services/ndi/ndiFrames.ts`     | Eingaben begrenzen, Video- und Audioframes bauen (rein, getestet)                                                  |
| `timer/timerNdi.ts` · `player/playerNdi.ts` | dünne Hüllen: Konfiguration, Status; die Erfassung des Werkzeugs liegt daneben (`timer/timerErfassung.ts`, `player/playerErfassung.ts` – dort nimmt der Player die Tonblöcke seines Spiegelfensters an) |

Was der Sender absichert (jeweils schon einmal schiefgegangen): Der native Sender wird erst
zerstört, wenn kein Send mehr läuft (sonst Absturz beim Stoppen), und vor dem nächsten Erstellen
abgewartet. Ein Stopp oder zweiter Start mitten im Start baut den gerade erstellten Sender wieder
ab, statt sich an die Erfassung zu hängen und unbemerkt weiterzusenden. Tonblöcke aus dem Spiegel
werden geprüft (gleich lange Float32-Kanäle), bevor das Binding sie liest.

Der Spiegel des Players zeichnet jedes Videobild selbst in eine Leinwand und schreibt im selben
Rückruf in eine 8 px hohe Leiste unter dem Bild, wann (Kennung, `shared/bildkennung.ts`) – so weiß
der main aus jedem paint, wann genau dieses Bild im Spiegel stand. Das Fenster ist um die Leiste
höher; die Erfassung liest die Kennung und schneidet die Leiste ab, NDI und Stream bekommen das
Bild ohne sie. Der Stream legt jedes Bild nach seiner Kennung auf seinen Platz (Bildtakt,
`stream/bildtakt.ts`) – auch wenn der main stockte und die paints gestaut ankommen. NDI sendet
das Bild, wie es kommt. Der Stage-Timer hat keine Leiste; sein Stream legt die Bilder nach der
Ankunft.

Ohne Ausgabefenster treibt der Spiegel des Players auch die Playlist (`treiber` in `shared/player.ts`):
Er zählt die Zeit und meldet das Ende eines Titels, gleich ob das Werkzeug offen, minimiert oder zu ist.
Sein Ton-Abgriff gibt den Videos den Takt und bekommt ihn selbst von der Tonausgabe des Rechners. Fehlt
sie oder fällt sie aus, hält Chromium ihn an, und jedes Video mit Ton stünde. Unter Windows und Linux
rechnet er dann ohne Gerät weiter (`setSinkId({ type: 'none' })`), der Ton kommt mit. Am Mac geht der
Zeitgeber nach, den Chromium dafür nimmt, und die Videos liefen zu langsam: Dort spielt der Spiegel stumm
weiter, NDI und Stream melden es. Auf denselben Zeitgeber wechselt Chromium auch mit Lautsprechern, sobald
30 s nichts zu hören war, und der Spiegel ist immer still. Am Mac hängt der Abgriff deshalb nicht am
Ausgang, das verhindert den Wechsel (`PlaybackEngine.tsx`, `PlayerNdiOutput.tsx`). Bis das Worklet geladen
ist, hängen die Videos am stummen Ausgang: Ein Video, das vor dem Abgriff startet, spielte sonst über die
Tonausgabe des Rechners und scheiterte ohne eine.

Was die Erfassung absichert: `closed` zählt nur vom aktuellen Fenster; ein Bild wird nur
umgewandelt, wenn ein Ausgang es gerade braucht (NDI nicht, solange ein Bild im Flug ist); im Takt
neu gezeichnet wird nur, solange NDI sendet. Läuft der Stream fürs Heimnetz parallel, bestimmt NDI
die Größe des Fensters – der Stream rechnet das Bild selbst auf seine Größe um.

Prüfen: `npx vitest run src/main/services/ndi src/main/services/erfassung` (Sender und Erfassung mit
nachgebautem Fenster und Binding) und `npm run e2e -- ndi stream` mit dem echten Binding – ohne
`vendor/grandiose` (so in der CI) überspringen die Skripte ihre NDI-Schritte.

NDI ist eine Marke von Vizrt/NewTek; die Lizenzbedingungen des SDK beachten.
