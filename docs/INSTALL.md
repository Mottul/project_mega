# Installation

Kurzanleitung für Anwender. Wer die Pakete selbst erzeugt, findet den Weg dorthin
in [ENTWICKLUNG.md](ENTWICKLUNG.md#build--paketierung) (`npm run package`, Ergebnis in `dist/`).

**Vorab nichts installieren.** ffmpeg ist im Paket enthalten, yt-dlp lädt die App
beim ersten Start selbst — weder Python noch eine der beiden Anwendungen müssen
von Hand eingerichtet werden.

| System                                        | Datei                           |
| --------------------------------------------- | ------------------------------- |
| Windows 10/11 (64 Bit)                        | `Mottulbox-<Version>-setup.exe` |
| macOS 13 (Ventura) und neuer, Apple Silicon   | `Mottulbox-<Version>-arm64.dmg` |
| macOS 13 (Ventura) und neuer, Intel           | `Mottulbox-<Version>-x64.dmg`   |
| Linux (64 Bit)                                | `Mottulbox-<Version>.AppImage`  |

**Woher:** Auf GitHub unter *Releases* die neueste Version öffnen und unten bei *Assets* das
passende Paket laden (ohne Anmeldung). Einen Zwischenstand seit dem letzten Release gibt es unter
*Actions → Installer bauen*: den neuesten grünen Lauf öffnen, unten bei *Artifacts* laden
(Anmeldung bei GitHub nötig; die Dateien bleiben 30 Tage). Beide enthalten **kein NDI** – siehe
[NDI.md](NDI.md).

**Download prüfen (wer mag):** Jedes Release enthält `SHA256SUMS.txt` mit den Prüfsummen der
Installer. Liegen beide Dateien im selben Ordner, zeigt das, ob der Download vollständig und
unverändert ist (stimmt die Summe nicht: Datei löschen, neu laden):

- Windows (PowerShell): `Get-FileHash .\Mottulbox-<Version>-setup.exe` und den Wert mit der
  Zeile in `SHA256SUMS.txt` vergleichen
- macOS, Linux (Terminal): `sha256sum -c SHA256SUMS.txt --ignore-missing` (macOS ohne
  `sha256sum`: `shasum -a 256 -c SHA256SUMS.txt --ignore-missing`) – „OK“ hinter der Datei

Ältere Systeme (32-Bit-Windows, macOS 12 und älter) unterstützt die zugrunde liegende
Electron-Version 45 nicht mehr.

---

## Windows

1. `Mottulbox-<Version>-setup.exe` ausführen.
2. SmartScreen meldet einen unbekannten Herausgeber → **Weitere Informationen** →
   **Trotzdem ausführen**. Die Pakete sind bewusst nicht signiert (siehe unten).
3. Der Installer läuft ohne Administratorrechte für den angemeldeten Benutzer;
   der Zielordner lässt sich im Assistenten ändern.
4. Start über das Startmenü, Deinstallation über *Einstellungen → Apps → Mottulbox*.

Einstellungen, Bibliotheken und yt-dlp liegen unter `%APPDATA%\Mottulbox`.

Bis Version 0.2.0 zeigten Taskleiste, Startmenü und Desktop das Symbol von Electron (ein Atom)
statt des MottulBox-Logos. Bleibt es nach dem Update auf einer angehefteten Taskleiste stehen:
Windows hält Symbole zwischen – die App von der Taskleiste lösen und neu anheften.

## macOS

1. `Mottulbox-<Version>.dmg` öffnen und **Mottulbox** in den Ordner *Programme* ziehen.
2. Beim **ersten** Start nicht doppelklicken, sondern mit gedrückter ctrl-Taste
   klicken (bzw. Rechtsklick) → **Öffnen** → im Dialog nochmals **Öffnen**.
   Gatekeeper weist einen Doppelklick sonst ab, weil die App nicht signiert und
   notarisiert ist.
   - Alternativ nach dem abgewiesenen Versuch: *Systemeinstellungen → Datenschutz
     und Sicherheit → „Dennoch öffnen"*.
   - Meldet macOS „… ist beschädigt und kann nicht geöffnet werden", liegt das am
     Quarantäne-Merkmal des Downloads:
     `xattr -dr com.apple.quarantine /Applications/Mottulbox.app`
3. Ab dem zweiten Start genügt ein Doppelklick.
4. Beim ersten **Messen** im RTA fragt macOS, ob die Mottulbox das Mikrofon nutzen darf – mit
   „OK“ bestätigen (später: *Systemeinstellungen → Datenschutz und Sicherheit → Mikrofon*).

Einstellungen, Bibliotheken und yt-dlp liegen unter
`~/Library/Application Support/Mottulbox`.

> **Prozessor beachten:** `-arm64.dmg` für Apple Silicon (M1 und neuer), `-x64.dmg` für
> Intel-Macs (*Apple-Menü → Über diesen Mac* zeigt, welcher). Das Intel-Paket liefe auf
> Apple Silicon über Rosetta, umgekehrt gar nicht. ffmpeg im Paket ist ein Intel-Build: Auf
> Apple Silicon fragt macOS beim ersten Mal womöglich, ob Rosetta installiert werden soll – zustimmen.

---

## Linux

Das AppImage ausführbar machen und starten:
`chmod +x Mottulbox-<Version>.AppImage && ./Mottulbox-<Version>.AppImage`.
Einstellungen, Bibliotheken und yt-dlp liegen unter `~/.config/Mottulbox`.

---

## Erster Start des YouTube-Downloaders

- Die App ermittelt im Hintergrund die neueste stabile yt-dlp-Version und lädt sie
  bei Bedarf nach `<Datenordner>/bin` (rund 18 MB unter Windows, 37 MB unter
  macOS). Vor dem Ablegen wird die Prüfsumme des Releases verglichen.
- Ohne Internet startet die App normal; der Fehler steht dann im Werkzeug und ein
  bereits vorhandener Stand bleibt nutzbar.
- Die automatische Prüfung lässt sich im Werkzeug abschalten
  („Beim Programmstart automatisch auf eine neue yt-dlp-Version prüfen"),
  der Knopf **Prüfen** stößt sie jederzeit von Hand an.
- Hinter Firewall oder Proxy müssen `github.com` und
  `objects.githubusercontent.com` erreichbar sein.

## Aktualisieren

Ab Version 0.2.0 meldet die App eine neue Version selbst: Auf dem Startbildschirm steht dann
rechts oben zum Beispiel „0.3.0 ist da“, ein Klick zeigt, was sie bringt, und „Herunterladen“
öffnet die Seite mit den Installern. Was jede Version gebracht hat, steht unter „Was ist neu“
neben dem Namen der App.

Neue Version installieren: unter Windows den neuen Installer ausführen, unter
macOS die App aus dem neuen DMG über die alte in *Programme* kopieren, unter Linux
das neue AppImage verwenden. Einstellungen, Projekte und die geladene yt-dlp-Binary
bleiben erhalten.

## Warum die Sicherheitswarnungen?

Die Pakete tragen keine Code-Signatur — für den privaten Gebrauch ist ein
Zertifikat (jährliche Kosten bei Microsoft bzw. Apple) nicht vorgesehen. Die
Warnungen beider Systeme besagen genau das und nichts über den Inhalt der App.
Hintergrund und die Auswirkungen auf den Build stehen in
[ENTWICKLUNG.md](ENTWICKLUNG.md#build--paketierung).
