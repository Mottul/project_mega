---
name: release
description: Ein Release der Mottulbox veröffentlichen – Version wählen, Tag auf main setzen, Ablauf „Installer bauen“ mit den vier Installern, Text des Release, was danach zu prüfen ist und was bei einem Fehlschlag. Verwenden nach einem Electron-Update mit Sicherheitskorrekturen, wenn Anwender eine Korrektur oder Funktion brauchen oder wenn der Nutzer ein Release möchte.
---

# Release veröffentlichen

Grundablauf in `docs/ENTWICKLUNG.md` („Release veröffentlichen“), der Ablauf selbst in
`.github/workflows/installer.yml`. Ohne `electron-updater` (Paket S3 im Gesamtplan) kommen
Korrekturen nur mit einem neuen Installer bei den Anwendern an – vor allem die Chromium-Patches
eines Electron-Updates (Skill `abhaengigkeiten`, Schritt „Ausliefern“). Ab 0.2.0 meldet die App
eine neue Version selbst (S5: Startbildschirm „0.3.0 ist da“, `services/appUpdate/`), wer 0.1.0
hat, erfährt es nur so. Das erste Release war `v0.1.0` am 24.11.2026, `v0.2.0` folgte am
28.11.2026 – das erste mit Neuigkeiten und Meldung in der App.

## Vorher

- **Nur nach einem ausdrücklichen Ja des Nutzers.** Das Repository ist öffentlich: Installer und
  Text lädt jeder ohne Anmeldung. Erst Versionsnummer und Inhalt vorschlagen, dann warten.
- **Version:** Die Version in `package.json` darf noch keinen Tag haben
  (`git ls-remote --tags origin`). Sonst zuerst per Pull Request erhöhen:
  `npm version 0.2.0 --no-git-tag-version` (ändert auch `package-lock.json`). Eine Version mit
  Bindestrich (`v1.0.0-beta.1`) wird Vorabversion.
- **Neuigkeiten im selben Pull Request:** oben in `src/shared/neuigkeiten.json` ein Eintrag
  `{ version, datum, punkte }` – Datum = geplanter Tag des Release, aus den Pull Requests seit
  dem letzten Tag (`gh pr list --state merged --search "merged:>…"`) die sichtbaren Änderungen in
  kurzen Sätzen mit „du“, ohne Paket-Kennungen und Dateinamen, das Wichtigste zuerst, höchstens
  zwölf Punkte, jeder höchstens 160 Zeichen und mit Satzzeichen am Ende (bei 0.2.4 waren zwei
  Punkte zu lang; `npx vitest run src/shared/appUpdate.test.ts` sagt es sofort). Der Test in
  `shared/appUpdate.test.ts` verlangt außerdem, dass der neueste Eintrag die
  Version aus `package.json` ist; fehlt er, bricht „Installer bauen“ vor dem Bauen ab. Die Punkte
  stehen in „Was ist neu“, oben im Text des Release – und ältere Versionen lesen sie am neuen
  Tag vorab (deshalb den Pfad der Datei nie ändern). Mit Version und Punkten fragen, dann warten.
- **Auch der Mac-Job zählt.** Vor 0.3.0 hing er, und es sah nach einem trägen Test aus – dahinter
  steckte ein ffmpeg, das im Mac-Installer gelandet wäre und Importe nie beendet hätte (B59).
- **main grün:** Der letzte CI-Lauf auf main muss genau den Commit geprüft haben, der den Tag
  bekommt (`gh run list --workflow ci.yml --branch main --limit 1`, `headSha` vergleichen).
  Läuft er noch, weil der Versions-PR gerade gemergt ist: Hat der Commit denselben Baum wie der
  Stand, den die CI des PR grün geprüft hat (`git rev-parse <sha>^{tree}` gegen den Kopf des PR),
  ist genau dieser Code geprüft – `ci.yml` kennt für main keine eigenen Jobs. Dann nicht warten
  (und den Lauf nicht im Takt abfragen); so bei `v0.2.0`. Wurde main seit dem PR-Lauf anders,
  gilt wieder nur der Lauf auf main.

## Taggen

Im gemeinsamen Ordner nicht auf main wechseln, sondern den Commit ausdrücklich nennen – der lokale
Branch steht oft woanders:

```bash
git fetch origin
git tag v0.2.0 <sha von origin/main>
git push origin v0.2.0
```

Der Tag startet „Installer bauen“: zuerst der Vergleich von Tag, `package.json` und Neuigkeiten
(bricht vor dem Bauen ab), dann je System bauen, den Installer ausführen und die App daraus starten
(`e2e/paket.mjs`), zuletzt der Job „Release“ – nur wenn alle drei bestanden haben. Dauer bei
`v0.1.0`: Linux 2, macOS und Windows je 4 Minuten, der Release-Job unter 1 Minute; bei `v0.2.0`
Windows 5½ Minuten, alles zusammen 7. Den Lauf nicht im Takt abfragen: einmal nach dem Taggen
nachsehen, ob er läuft, und den Release prüfen, wenn der Nutzer sich meldet.

## Danach prüfen

- **Prüfsummen:** Unter den Dateien liegt `SHA256SUMS.txt` mit vier Zeilen, und der Text endet mit
  „Integrität: Prüfsummen in SHA256SUMS.txt (`sha256sum -c SHA256SUMS.txt`)“ – mit dem Befehl in
  der Klammer. Eine leere Klammer hieße: bash hat die Backticks in der `echo`-Zeile wieder als
  Befehl ausgeführt (zuerst so gebaut im Dezember 2026, vor dem ersten Release damit behoben).
  Nur beim ersten Release mit Prüfsummen ausdrücklich prüfen, danach genügt der Blick auf die Datei.

- `gh release view v0.2.0 --json isDraft,isPrerelease,assets`: vier Dateien im Zustand
  `uploaded` – `Mottulbox-<Version>-setup.exe`, `-arm64.dmg`, `-x64.dmg` und `.AppImage`
  (bei `v0.1.0` 190 bis 285 MB je Datei, bei `v0.2.0` 192 bis 285 MB).
- **Was die App liest:** `curl -s -o /dev/null -w "%{redirect_url}"
  https://github.com/Mottul/project_mega/releases/latest` zeigt auf den neuen Tag, und
  `https://raw.githubusercontent.com/Mottul/project_mega/<tag>/src/shared/neuigkeiten.json`
  antwortet mit 200 – sonst sähen ältere Versionen „ist da“ ohne Punkte.
- **Text:** oben „Neu in 0.2.0“ mit den Punkten aus `src/shared/neuigkeiten.json`, eine Zeile zu
  Signatur, NDI und `docs/INSTALL.md`, darunter die Pull Requests seit dem letzten Tag, von GitHub
  erzeugt und mit den Dependabot-PRs. Das erste Release listete alle 252 bis dahin. Kürzen geht
  danach auf GitHub.
- **Windows-Symbol:** Seit 0.2.1 trägt die `.exe` Symbol und Versionsangaben der Mottulbox
  (`--config.win.signAndEditExecutable=true` nur im Ablauf, Schritt „Symbol und Versionsangaben der
  exe“ prüft es). Bis 0.2.0 zeigten Taskleiste, Startmenü und Desktop das Electron-Logo; eine
  alte Anheftung behält es, bis man sie löst und neu anheftet (`docs/INSTALL.md`).
- **Die Meldung in der App:** Eine installierte ältere Version (ab 0.2.0) zeigt nach spätestens
  einem Tag oder beim nächsten Start „0.3.0 ist da“ mit den neuen Punkten (App-Menü → „Jetzt
  prüfen“ sofort). `/releases/latest` nennt nur Releases ohne Bindestrich – eine Vorabversion
  meldet die App nie.
- Dem Nutzer den Link nennen. Am Gerät installieren lohnt sich, wenn ohnehin eine Abnahme ansteht:
  SmartScreen und Gatekeeper warnen, weil nichts signiert ist (`docs/INSTALL.md`); das Protokoll
  `avtoolbox-debug.log` im Benutzerordner schreibt auch die gepackte App.

## Wenn es scheitert

- Scheitert ein System, entsteht kein Release, nie ein halbes – nur der Tag bleibt stehen.
  Protokoll lesen, per Pull Request beheben, dann den Tag löschen und auf den neuen Stand von main
  setzen: `git push origin :refs/tags/v0.2.0` und `git tag -d v0.2.0`, danach wie oben.
- Ein zweiter Lauf zum selben Tag (Re-run) ersetzt nur die Dateien; Text und Status bleiben.
- **macOS ohne Rechner:** Bricht der macOS-Job nach etwa 15 Minuten mit 0 Schritten ab („The job
  was not acquired by Runner“), hatte GitHub keinen Mac frei – kein Fehler im Paket (so am 25. Dezember
  2026 bei `v0.3.0`). Seit dem Tag danach startet `ci-neustart.yml` ihn bis zu zweimal selbst neu, und
  der Job „Release“ folgt; bis dahin sieht der Lauf abgebrochen aus. Bleibt er danach rot: „Re-run
  failed jobs“ von Hand, der Tag bleibt stehen.
- Die echten Installer entstehen sonst nur, wenn jemand „Installer bauen“ von Hand startet oder
  ein Pull Request die Paketierung ändert (`electron-builder.yml`, den Ablauf, `e2e/paket.mjs`).
  Vor `v0.1.0` lag der letzte Lauf über drei Wochen zurück, Electron 45 kam erst danach. Ein
  Fehlschlag nach langer Pause ist also möglich. Eine Probe von Hand vorab ist trotzdem nicht
  nötig: Der Lauf zum Tag veröffentlicht ohnehin nur, was bestanden hat.
