---
name: abhaengigkeiten
description: Abhängigkeiten von Mottulbox aktualisieren – Dependabot-PRs prüfen, Pakete mit 7 Tagen Abstand einspielen, eine neue Electron-Hauptversion übernehmen (Breaking Changes, native Module, Doku). Verwenden bei Paket-Updates, npm-audit-Befunden oder einem Electron-Upgrade.
---

# Abhängigkeiten aktualisieren

Regel aus `docs/SICHERHEIT.md` („Updates einspielen“): **nur Versionen, die schon 7 Tage draußen
sind.** Dependabot (`.github/dependabot.yml`, `cooldown` 7 Tage) öffnet montags PRs; gemergt wird
vom Nutzer nach grüner CI.

## Von Hand einspielen

```bash
npm view <paket> time --json          # Veröffentlichungsdaten (Ausgabe kann ein Array sein)
npm install <paket>@<version> --before <Datum vor 7 Tagen>
npm audit fix --before <Datum vor 7 Tagen>
npm audit --omit=dev                  # Laufzeit: muss ohne Befund bleiben
```

- **Electron fehlt in `--omit=dev`** (devDependency), ist aber die Laufzeit der App – immer auch
  `npm audit` ansehen. Electron ist exakt festgelegt, deshalb schlägt `npm audit` nur die neueste
  Version vor (`--force`). Die Meldung selbst nennt die korrigierte Version je Linie
  (`gh api advisories/<GHSA-…> --jq .vulnerabilities`, ohne führenden Schrägstrich unter Git Bash) –
  oft eine ältere Patch-Version, die die 7 Tage schon erfüllt (eMudhra-Zertifikate, Oktober 2026:
  `npm audit` nannte 44.10.0 von vor 2 Tagen, behoben war es seit 44.9.1).
  `npm install -D electron@<version> --save-exact --before <Datum>`.
- **electron-vite:** main und preload lassen Abhängigkeiten ab Werk ungebündelt
  (`build.externalizeDeps`, das `externalizeDepsPlugin` ist veraltet). Bei einem Update der
  Bauwerkzeuge die gebauten Dateien von main und preload (index.js unter out/) vorher und nachher
  vergleichen (`cmp`) – gleich = kein Risiko für die App.

- Install-Skripte laufen nie (`.npmrc`: `ignore-scripts=true`). Nach einem Electron-Update fehlt
  deshalb die Binary, bis `npm run dev`/`e2e` (oder `npm run electron:bin`) sie holt.
- **Neues natives Paket mit Binaries je System** (`@julusian/freetype2`, Oktober 2026): Es landet samt
  aller Systeme und C-Quellen im Paket. In `electron-builder.yml` wie bei better-sqlite3 nur das
  Binary der Zielplattform mitnehmen (`${platform}-${arch}`), in `asarUnpack` eintragen, danach
  `e2e/paket.mjs` mit einer Gegenprobe (Ordner in `app.asar.unpacked` weg, Lauf wird rot). Es zählt
  der Weg der App, nicht das Laden im Test: Die App lädt `atem-connection` per `import()`.
- **Override statt Warten** (`overrides` in `package.json`): cross-spawn 7.1.2 seit R1
  (7. Dezember 2026) – drei kritische Lücken unter Windows, gezogen nur von eslint (Entwicklung
  und CI). Ein Override gilt für den ganzen Baum und bleibt, bis man ihn streicht: bei jedem
  Update-PR mit `npm ls cross-spawn` prüfen, ob die Abhängigen selbst eine korrigierte Version
  ziehen – dann den Override entfernen. Eine einzelne veraltete Unterabhängigkeit (minimatch
  11.0.10) lieber gezielt mit `npm update <paket>` heben: Die Sperrdatei ändert dann nur sie.
- **`npm install` nennt die Lücken des ganzen Baums.** Erst `npm audit --omit=dev` ansehen, bevor man
  sie dem neuen Paket zuschreibt.
- **Neues Paket mit Install-Skript?** Prüfen, ob es ohne läuft (`npm ci` hat es nie ausgeführt).
  Pakete mit `binding.gyp` lösen bei `npm ci` einen node-gyp-Bau aus, auch mit
  `"gypfile": false` – deshalb die Einstellung (CI-Fehler mit better-sqlite3 13 unter Windows).
- Große Umstiege (React, Tailwind, Vite, TypeScript, vitest) sind eigene Vorhaben in
  `docs/PLAN.md` (Teil U „Upgrades“) und in `dependabot.yml` als Hauptversion ausgenommen.

## ffmpeg-Reihe wechseln

ffmpeg ist kein npm-Paket: Skript (`scripts/download-ffmpeg.mjs`) und Aktualisierung in der App
laden die Release-Reihe `FFMPEG_REIHE` von BtbN (heute 8.1, S10) – nicht master, weil BtbN master
und die Reihe 9.x mit den NVENC-Headern 13.1 baut (NVIDIA-Treiber ab 610; Pascal-Karten wie die
Quadro P1000 bekommen den nie). Innerhalb der Reihe hält sich alles selbst aktuell. Vor einem
Wechsel der Reihe:

1. Header-Stand je Reihe bei BtbN:
   `gh api repos/BtbN/FFmpeg-Builds/contents/scripts.d/50-ffnvcodec.sh --jq .content | base64 -d`
   – welche Kopie (`ffnvcodec`, `ffnvcodec2` …) für welches `FFVER` gilt (8.1 = 801;
   `util/vars.sh`, `ffbuild_ffver`). Mindest-Treiber im README von `FFmpeg/nv-codec-headers` am
   genannten Commit (`gh api "repos/FFmpeg/nv-codec-headers/contents/README?ref=<commit>"`).
2. Wird die neue Reihe mit neueren Headern gebaut, verlieren ältere Karten NVENC – nur bewusst
   (Entscheidung in `docs/PLAN.md`). Am Gerät nachstellen:
   `ffmpeg -v error -f lavfi -i color=c=black:s=256x256 -frames:v 1 -c:v h264_nvenc -f null -`
   („Required: 13.1 Found: 13.0“ = Treiber zu alt).
3. Umstellen: `FFMPEG_REIHE` in `src/main/services/ffmpeg/ffmpegUpdatePlan.ts`, die zwei
   Adressen in `scripts/download-ffmpeg.mjs` (der Test verlangt beide gleich), die Namen der
   Schein-Builds in `e2e/ffmpeg-update.mjs`. Vorhandene Builds aus der alten Quelle lädt das
   Skript dann von selbst neu (Feld `quelle` in stand.json), auch im Cache der CI.
4. Baut BtbN die Reihe nicht mehr, meldet die App „Kein Build von ffmpeg 8.1 gefunden“ und das
   Skript HTTP 404 (mit `--max-age` geht es mit dem vorhandenen weiter) – dann ist der Wechsel
   fällig.

**Am Mac steht eine feste Fassung von evermeet im Skript** (9.0.2, B59): „release“ wurde am
20. November 2026 still zu 9.1, und deren AAC-Encoder rechnet an manchem Ton endlos. Der Grund für
8.1 (NVENC) gilt dort nicht. Heben, sobald es eine korrigierte Fassung gibt (E6 im Gesamtplan):

- Was evermeet hat: `https://evermeet.cx/ffmpeg/info/ffmpeg/<version>` – fehlt sie, steht der Fehler
  im JSON, der HTTP-Status ist trotzdem 200.
- Was sie behebt: Lücken je Fassung auf https://ffmpeg.org/security.html; ob am Encoder etwas
  geschah: `gh api "repos/FFmpeg/FFmpeg/commits?path=libavcodec/aaccoder.c&since=<Datum>"`.
- Beide Adressen im Skript ändern (ffmpeg und ffprobe, der Test verlangt dieselbe Fassung). Die
  Mac-CI lädt sie von selbst; `player.lab.test.ts` muss dort grün sein – der Fall mit Apple
  Lossless ist der, an dem 9.1 hing.

## Neue Electron-Hauptversion

Electron pflegt nur die drei neuesten Hauptversionen (etwa alle 8 Wochen eine neue). Dependabot
schickt sie als eigenen PR. Grüne CI allein reicht dafür nicht (45.0.0 kam so ohne diese
Prüfung auf `main`): erst die Schritte hier, dann mergen.

1. **Breaking Changes lesen** – für jede übersprungene Version:
   `gh api "repos/electron/electron/contents/docs/breaking-changes.md?ref=v<version>" --jq .content | base64 -d`.
   Jede Änderung gegen den Code prüfen (`Grep`). Beispiele aus 42 → 44: Datei-Dialoge starten
   ohne Startpfad in „Downloads“ (→ `services/fileDialogs.ts`), `NativeImage.toBitmap()` rechnet
   nach sRGB um (NDI-Sender; gemessen 4,1–4,6 statt 3,8 ms je 1080p-Bild), `clipboard` im Renderer
   entfernt, macOS ab 13, kein 32-Bit-Windows mehr, Ausgabefenster sind `fullscreen` (abgerundete
   Ecken unter Linux egal). Aus 44 → 45: Der Preload in der Sandbox hat kein `Buffer`,
   `setImmediate` und `require('events'|'url'|'timers')` mehr – im gebauten Preload (index.js unter
   out/preload) darf nur `require("electron")` stehen; Bildschirmaufnahme fragt als `display-capture` (die
   Allowlist in `windowPolicy.ts` lehnt sie ab); Datei-Deskriptoren aus dem `app.asar` taugen nur
   noch für `fs` (die App öffnet per `open()` nur Nutzerdateien).
2. **Sicherheits-Backports vergleichen:** Release-Notes der Zielversion und der bisherigen
   Patch-Linie (`gh api repos/electron/electron/releases/tags/v<version>`) – die gewählte Version
   darf keine Korrektur verlieren, die die alte Linie schon hat. Die neue Hauptversion listet
   weniger Cherry-Picks, weil ihr Chromium vieles schon enthält (44.9.3: 67, 45.0.0: 29). Je Hash
   aus dem Backport-PR der alten Linie prüfen:
   - Patch-Datei im Tag: `gh api "repos/electron/electron/contents/patches/<chromium|v8|angle|pdfium>?ref=v<version>" --jq '.[].name'`
     (Name `cherry-pick-<hash>.patch`);
   - sonst im Chromium-Meilenstein: `Cr-Commit-Position` des Commits
     (`https://chromium.googlesource.com/chromium/src/+/<hash>?format=JSON`, erste 4 Zeichen
     abschneiden) unter der Abzweig-Position (`https://chromiumdash.appspot.com/fetch_milestones?mstone=<N>`,
     `chromium_main_branch_position`), oder der Titel im Log des Zweigs (`+log/refs/tags/<version>`,
     ANGLE/PDFium `refs/heads/chromium/<branch>`, V8 `refs/branch-heads/<v8_branch>`).

   Was übrig bleibt, gegen die App bewerten und in `docs/SICHERHEIT.md` festhalten (45.0.0: vier,
   alle ohne Bezug zur App).
3. **Native Module und Node:** better-sqlite3 und `@julusian/freetype2` nutzen die N-API (Binaries
   im Paket, kein Rebuild). Das optionale NDI-Binding (`vendor/grandiose`) ebenso: Ein Build für
   44.5.1 lud unter 45.0.0; `npm run ndi:setup` baut nach einem Upgrade trotzdem neu (merkt sich
   die Version, braucht C++-Werkzeuge, `docs/NDI.md`). Laden lässt sich alles ohne App im
   Electron-Prozess: `ELECTRON_RUN_AS_NODE=1 node_modules/electron/dist/electron.exe <skript>.cjs`
   (Skript im Scratchpad: `new (require('better-sqlite3'))(':memory:')`, `require('@julusian/freetype2')`,
   `require('<pfad>/grandiose.node').version()`; `process.versions` nennt Node und ABI).
   Node-Vorgabe: `engine-strict` prüft jedes Paket im Baum, die Untergrenze in `engines` ist also
   die höchste aller Pakete, nicht die von Electron (45: Electron 22.12, `pdfjs-dist`/ESLint 22.13).
   **Die App ist yt-dlps JavaScript-Laufzeit** (`--js-runtimes node:<App>`, `ELECTRON_RUN_AS_NODE=1`
   nur im Kindprozess, `spawnYtDlp`): yt-dlp startet sie mit `--permission`. Nach dem Upgrade
   `ELECTRON_RUN_AS_NODE=1 node_modules/electron/dist/electron.exe --permission -e "console.log(process.version)"`
   prüfen. Die Fuse `RunAsNode` nie abschalten (`@electron/fuses`, `electronFuses` in
   `electron-builder.yml`) – sonst scheitern altersbeschränkte YouTube-Videos wieder („age-restricted“).
4. **Prüfen:** `/abschluss-check` inkl. `npm run e2e` (alle Skripte). Zusätzlich das fertige Paket:
   `npm_config_before=<Datum> npx --yes electron-builder@26 --dir`, dann
   `dist/<os>-unpacked` mit eigenem `--user-data-dir` starten und Datenbank-Aufrufe testen
   (z. B. `api.manuals.list('')`, `api.player.libraryList()`) – nie mit den echten App-Daten.
   Für alle drei Systeme danach auf GitHub *Actions → Installer bauen → Run workflow* (baut die
   echten Installer und startet jede gepackte App einmal, `e2e/paket.mjs`).
5. **Doku:** Version in `README.md` (Technik) und `docs/ENTWICKLUNG.md` (Node-Vorgabe),
   Systemvoraussetzungen in `docs/INSTALL.md`, „Stand der bekannten Lücken“ in
   `docs/SICHERHEIT.md`, `docs/PLAN.md` („Erledigt – nicht neu planen“, Zeile Technik). Ändert
   sich die Node-Vorgabe:
   `engines` in `package.json` und `package-lock.json`, README (Entwicklung) und der Kommentar zu
   `@types/node` in `.github/dependabot.yml`.
6. **Ausliefern:** Ohne `electron-updater` erreicht ein Electron-Upgrade (Sicherheits-Patches in
   Chromium) die Anwender erst mit einem neuen Release – nach dem Merge dem Nutzer eins vorschlagen
   (Skill `release`). Das gilt auch für Patch-Versionen mit Sicherheitskorrekturen: 45.3.2 kam
   mit dem ersten Release `v0.1.0`.
