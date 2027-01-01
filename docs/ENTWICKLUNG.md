# Entwicklung

Alles für die Arbeit am Code: Einrichtung, Skripte, Aufbau, Konventionen, Tests und Paketierung.
Die Installation für Anwender steht in [INSTALL.md](INSTALL.md).

- [Voraussetzungen](#voraussetzungen)
- [Einrichten und starten](#einrichten-und-starten)
- [NPM-Skripte](#npm-skripte)
- [Aufbau](#aufbau)
- [Ein neues Werkzeug](#ein-neues-werkzeug)
- [Konventionen](#konventionen)
- [Tests & CI](#tests--ci)
- [Build & Paketierung](#build--paketierung)

## Voraussetzungen

- **Node.js ≥ 22.13** und npm (Electron 45 verlangt 22.12, `pdfjs-dist` 6 und ESLint 10 22.13).
  `engine-strict=true` in `.npmrc` bricht den Install mit zu altem Node gleich mit klarer Meldung
  ab statt später kryptisch – und prüft dabei jedes Paket, die Untergrenze ist also die höchste
  aller `engines`. Die App selbst läuft auf dem Node in Electron (45: Node 24.22).
- **Kein C++-Compiler nötig.** Die nativen Module (`better-sqlite3` seit Version 13,
  `@julusian/freetype2` aus `atem-connection`) nutzen die stabile N-API: Die fertigen Binaries
  (Windows, macOS, Linux; x64 und arm64) liegen im npm-Paket und laufen unter jeder Electron- und
  Node-Version – kein Rebuild nach einem Electron-Upgrade, und die Unit-Tests können die Datenbank
  direkt öffnen.

## Einrichten und starten

```bash
git clone <repo-url>
cd project_mega
npm ci              # exakt aus dem Lockfile, ohne Install-Skripte (.npmrc)
npm run ff:fetch    # HAP-fähiges ffmpeg (Konverter, Player-Import …); hält sich danach selbst aktuell
npm run dev         # App mit Hot Reload
```

- **ffmpeg:** `npm run ff:fetch` lädt ein HAP-fähiges ffmpeg (mit libsnappy) aus offiziellen
  Quellen – BtbN (Windows, Linux; die Release-Reihe 8.1, nicht master: NVENC von master und 9.x
  verlangt einen NVIDIA-Treiber ab 610, 8.1 einen ab 570 – S10, `FFMPEG_REIHE` in
  `services/ffmpeg/ffmpegUpdatePlan.ts`, dieselbe wie in der App), evermeet.cx (macOS; eine feste
  Fassung, 9.0.2 – der AAC-Encoder von 9.1 rechnet an manchem Ton endlos, B59) – nach
  `resources/ffmpeg/<os>/` (nicht im Git) und prüft jeden Download vor dem Auspacken (BtbN:
  Prüfsumme, evermeet: Größe; siehe [SICHERHEIT.md](SICHERHEIT.md)). Die gängigen
  npm-ffmpeg-Pakete können kein HAP. Vorhandenes
  wird nicht erneut geladen (`--force` erzwingt es, `--platform win|mac|linux` bzw. `--all` für
  andere Systeme). Ohne ffmpeg zeigen die betroffenen Werkzeuge einen Hinweis; im fertigen Paket
  ist es enthalten.
  **Bleibt automatisch aktuell:** Die Quellen liefern täglich neue Builds. `npm run dev`,
  `npm start` und `npm run e2e` laden vorher den neuesten, wenn der vorhandene älter als 7 Tage
  ist (Stand in `resources/ffmpeg/<os>/stand.json`); `npm run package` nimmt einen höchstens einen
  Tag alten; die CI testet jede Woche gegen den neuesten. Kommt der vorhandene aus einer anderen
  Quelle als eingestellt (Feld `quelle` in stand.json), lädt das Skript sofort neu – egal wie
  jung. Am Mac altert nichts: Die Fassung steht fest im Skript, bis sie dort jemand hebt. Offline
  oder bei laufendem ffmpeg geht es mit dem vorhandenen weiter; CI und Installer brechen ab, wenn
  der aus der falschen Quelle stammt (`npm run ff:fetch` nach dem Laden). Sofort aktualisieren: `npm run ff:update`. Die **fertige App**
  hält sich unter Windows und Linux selbst aktuell (`services/ffmpeg/ffmpegUpdate.ts`, Ablage
  `userData/ffmpeg/`; E2E `ffmpeg-update` mit lokalem Schein-Server über
  `MOTTULBOX_FFMPEG_RELEASES_URL`; ebenso meldet die fertige App neue Versionen von sich selbst,
  E2E `app-update` über `MOTTULBOX_UPDATE_URL`). ffmpeg-Pfade immer über `ffmpegBinPath()` – es liefert den
  in der App aktualisierten Build, wenn einer aktiv ist. So fallen
  Verhaltensänderungen beim Entwickeln auf, nicht erst im Installer (Beispiel: Farbort-Wechsel im
  Video-Generator, Oktober 2026).
- **Electron-Binary:** lädt `scripts/fetch-electron-bin.mjs` in reinem Node und prüft sie gegen
  ihre Prüfsumme – als erster Schritt von `dev`, `start` und `e2e` (liegt sie schon da, passiert
  nichts). Einzeln: `npm run electron:bin`. Unter Windows entpacken es und der ffmpeg-Downloader
  mit dem tar von Windows (`System32\tar.exe`). Expand-Archive ist nur noch Ausweg: Unter
  PowerShell 7 gestartet, lud Windows PowerShell deren Archiv-Modul und entpackte seit 7.6.10
  nichts, meldete aber Erfolg.
- **Keine Install-Skripte:** `.npmrc` setzt `ignore-scripts=true` (siehe
  [SICHERHEIT.md](SICHERHEIT.md#installation)). Damit laufen auch keine `pre`-/`post`-Skripte –
  was vor einem Befehl passieren soll, steht direkt in seinem Skript.
- **Eine Mottulbox je Benutzerordner:** `npm run dev` und `npm start` arbeiten im selben
  Benutzerordner wie die installierte App (`%APPDATA%\Mottulbox` usw.). Läuft die schon, beendet
  sich der zweite Start sofort („Mottulbox läuft bereits“ in der Konsole) und holt ihr Fenster
  nach vorn – die installierte App also vorher beenden. Die E2E-Läufe haben je einen eigenen
  Ordner (`--user-data-dir`) und laufen daneben.
- **Kein Programm-Menü:** Die App entfernt Electrons Standardmenü (`appMenuTemplate` in
  `services/windows/windowPolicy.ts`), damit dessen Tastenkürzel keine Ausgabe schließen oder neu
  laden. Strg+R gibt es deshalb auch beim Entwickeln nicht – der Renderer lädt über Vite von
  selbst nach, sonst in den DevTools (F12) neu laden.

## NPM-Skripte

| Skript                              | Zweck                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                       | Entwicklungsmodus (electron-vite, Hot Reload)                            |
| `npm run start`                     | Produktions-Build lokal ansehen (electron-vite preview)                  |
| `npm test` · `npm run test:watch`   | Vitest einmalig bzw. im Watch-Modus                                      |
| `npm run lint` · `lint:fix`         | ESLint (warnungsfrei: `--max-warnings 0`)                                |
| `npm run format` · `format:check`   | Prettier schreiben bzw. prüfen                                           |
| `npm run check:files`               | Dateinamen, die unter Windows/macOS kollidieren (nur Groß-/Kleinschreibung verschieden, reservierte Namen) |
| `npm run check:refs`                | Dateiverweise in CLAUDE.md, README, docs/ und den Projekt-Skills existieren noch (nach Umzügen) |
| `npm run typecheck`                 | TypeScript: main/preload/shared **und** renderer                         |
| `npm run typecheck:test`            | TypeScript: Testdateien                                                  |
| `npm run build`                     | Typecheck + Produktions-Bundles nach `out/`                              |
| `npm run e2e`                       | App bauen und die E2E-Skripte (`e2e/`) über Playwright laufen lassen    |
| `npm run package`                   | Installer fürs aktuelle OS (holt ffmpeg, baut, electron-builder via npx) |
| `npm run package:dir`               | nur die entpackte App, ohne Installer – zum schnellen Testen             |
| `npm run ff:fetch`                  | HAP-fähiges ffmpeg holen (vor `dev`/`start`/`e2e` automatisch erneuert, wenn älter als 7 Tage) |
| `npm run ff:update`                 | ffmpeg sofort auf den neuesten Build bringen                             |
| `npm run electron:bin`              | Electron-Laufzeit-Binary laden                                           |
| `npm run ndi:setup`                 | optionales NDI-Binding einrichten, siehe [NDI.md](NDI.md)                |
| `npm run pwa:dev` · `pwa:build`     | Rechner-PWA im Browser entwickeln bzw. nach `out-pwa/` bauen ([Rechner-PWA](#rechner-pwa)) |
| `npm run pwa:preview`               | gebaute PWA ausliefern, auch im LAN (`--host`) – fürs Handy              |
| `npm run check:csp`                 | nach `build` und `pwa:build`: kein `'unsafe-inline'` im `script-src` der gebauten index.html (auch in der CI) |

Einzelner Test: `npx vitest run src/renderer/src/tools/led-wall/math.test.ts`

## Aufbau

Drei Build-Ziele (electron-vite): **main** (Node: Dienste und IPC-Handler), **preload**
(contextBridge-API) und **renderer** (React-SPA mit HashRouter).

```
src/
├── main/
│   ├── index.ts              # App-Lebenszyklus (Start, Beenden, letztes Fenster), globale Fehler-Handler
│   ├── ipc/                  # IPC-Handler je Bereich (*.handlers.ts), registry.ts, remoteControls.ts
│   └── services/             # lose Dateien nur fürs ganze Programm, sonst je Bereich ein Ordner
│       ├── store.ts · db.ts  # settings.json (Quelle der Wahrheit) · SQLite/FTS5 – je mit Wiederherstellung
│       ├── fileDialogs.ts · broadcast.ts · log.ts · shutdown.ts  # Dialoge (merken den Ordner) · an alle Fenster · Log · Beenden
│       ├── windows/          # appWindows (Fenster mit sicheren Vorgaben), smallToolWindows (kleine
│       │                     #   Werkzeugfenster), windowGuards + windowPolicy (Wächter, Regeln rein), appIcon
│       ├── jobs/             # Warteschlange (Spuren player/converter/download) und Basis aller Auftragslisten
│       ├── convert/          # Konvertierungs-Kern: ffmpeg-Argumente, Encoder (GPU), Runner, Fähigkeiten;
│       │                     #   videoGen*: Rechenlauf, Vorschau rechnen, Zwischenspeicher, Vorschaubilder,
│       │                     #   Quelladressen (Live-Vorschau) des Video-Generators
│       ├── ffmpeg/           # ffmpeg-Pfade, Medien-Info (ffprobe-Analyse, Parser, Cache)
│       ├── remote/           # Fernsteuer-Basis (remoteHttp), Fernsteuer-App (remoteApp*), Web-App (remotePwa)
│       ├── erfassung/        # Offscreen-Erfassung: EIN unsichtbares Fenster je Werkzeug für NDI und Stream;
│       │                     #   beim Player die Kennung je Bild aus der Leiste unter dem Bild lesen
│       │                     #   (shared/bildkennung)
│       ├── ndi/              # Binding laden (ndi), NDI-Sender für Timer und Player (ndiSender), Frames (rein)
│       ├── stream/           # Stream fürs Heimnetz: Sender, ffmpeg-Argumente, Bildtakt (Platz je Bild nach
│       │                     #   der Kennung), Ton-Takt, Verteiler (rein), Wächter fürs Stocken des main
│       ├── player/           # Bibliothek, Import, Wiedergabezustand, Ausgabefenster, Fernsteuerung, NDI, Stream
│       ├── timer/            # Stage-Timer: Zustand, Ausgabefenster, Fernsteuerung, Bühnen-Anzeige, NDI, Stream
│       ├── jingle/ · osc/    # Jingle-Bibliothek · OSC – je mit Fernsteuerung
│       ├── pattern/          # Testbild-Ausgabefenster und Video-Export
│       └── manuals/ · novastar/ · netscan/ · ytdlp/   # Dienste einzelner Werkzeuge
├── preload/                  # contextBridge → window.api, gebaut aus dem IPC-Vertrag
├── shared/                   # IPC-Vertrag, Domain-Typen, Konvertierungs-Plan, Video-Generator-Plan, Medien-Endungen, Marke, Werkzeug-Fenster
└── renderer/src/
    ├── launcher/             # Startbildschirm, Favoriten-Kategorien, ToolHost (Fehlergrenze je Werkzeug)
    ├── components/           # ToolShell, ErrorBoundary, Toaster, QrCode … + ui/ (Button, Select, Progress …)
    ├── lib/                  # api, toast, persistStorage, useDraft, handoff, Theme/Akzent …
    └── tools/                # je Werkzeug ein Ordner mit index.ts; registry.ts trägt sie ein
```

Außerhalb von `src/`: `build/` (Installer-Icons), `assets/brand/` (Logo-Quellen, nicht im Build),
`scripts/` (ffmpeg, Electron-Binary, native Module, NDI), `resources/` (geladenes ffmpeg, nicht im
Git), `vendor/` (optionales NDI-Binding) und `docs/`.

### Grundmuster

- **IPC-Vertrag:** `Channels` in `src/shared/ipc-contracts.ts` ist die einzige Quelle: Kanalname,
  Art (Anfrage, Einweg, Ereignis) und Signatur je Eintrag. Daraus entstehen `ToolboxApi`, der
  Preload (`preload/baueApi.ts`) und die Typen von `handle`/`on` (`main/ipc/kanal.ts`) und
  `broadcast`; `src/shared/types.ts` hält alle Domain-Typen. Neue IPC-Fläche = Eintrag in `Channels`
  + Handler in `src/main/ipc/*.handlers.ts` (registriert in `registry.ts`). Ein Handler, der nicht
  zum Vertrag passt, baut nicht; ein Test meldet Kanäle ohne Gegenstelle im main.
- **Renderer nur über `api`** (`@renderer/lib/api`), nie direkt `ipcRenderer`.
- **Der Hauptprozess ist autoritativ** für alles, was fensterübergreifend laufen muss: Player- und
  Timer-Zustand ticken im main; Ausgabefenster (`#/output`, `#/player-output`, `#/timer-output`,
  `#/osc-monitor`) und Handy-Seiten spiegeln nur. Ein Fenster, das aufgeht, bekommt den Player-Zustand mit
  der Stelle von jetzt (`playerStateJetzt`): Solange es lädt, meldet niemand. Die drei Live-Ausgaben legt
  `services/windows/outputWindow.ts` an (Vollbild oder Fenster, zweimal Esc); Leiste und
  Schließen-Knopf kommen aus `components/OutputControl.tsx`.
- **Kleine Werkzeuge im eigenen Fenster:** `SMALL_TOOLS` in `src/shared/toolWindows.ts` nennt je
  Rechner die Breite (eine Spalte 520 px, zwei Spalten 880 px). Diese Werkzeuge öffnen sich immer
  in einem eigenen Fenster (`openToolWindow` im main: höchstens eines je Werkzeug, Lage und
  Breite in `settings.toolWindowBounds`); `ToolHost` leitet `/tool/<id>` im Hauptfenster dorthin
  um und zeigt im Fenster (`?fenster=1`) eine schlanke Kopfleiste. Fensterlogik in
  `services/windows/smallToolWindows.ts` (auf `createWindow` aus `appWindows.ts`), Kanäle in
  `ipc/window.handlers.ts`. **Die Höhe folgt dem Inhalt:**
  `useFitToolWindow` misst Kopfleiste + Seite und meldet sie (`api.fitToolWindow`), main setzt
  die Höhe (`fitHeight`: Mindestmaß bis Bildschirmhöhe) und zeigt das Fenster erst dann – ohne
  Meldung nach 1,5 s trotzdem, mit Eintrag im Debug-Log. Die erste Messung läuft synchron:
  Im versteckten Fenster sind `requestAnimationFrame` und `ResizeObserver` gedrosselt.
  Schließt das Hauptfenster, gehen sie mit. Was auch verdeckt weiterlaufen muss (RTA misst,
  Testtongenerator spielt), trägt in `SMALL_TOOLS` `background: true`: Sein Fenster wird im
  Hintergrund nicht gedrosselt (`runsInBackground`). Die kleinen Werkzeuge bauen auf
  `tools/_calc/ui` (Karten im auto-fit-Raster – `CalcPage` misst, ob sie nebeneinander stehen;
  zuklappbare Karten per `FoldCard`, eine zweite Frage mit `defaultOpen="nebeneinander"` ist ab
  Werk nur dann offen –, Zeilen per `FieldRow` mit Umbruch unter ~330 px,
  Ergebnis-Kacheln, `hint` = ⓘ, verknüpfte Felder per `useLinkedFields`; Auswahl bis vier kurze
  Möglichkeiten als Knopfgruppe `ChoiceField`, sonst `SelectField`; `RangeField`, `QuickPick`,
  `RunButton` für Start und Stopp). `NumField` umrandet selbst rot und mit `aria-invalid`, was
  `parseNum` nicht liest (dieselbe Lese-Funktion wie `DecimalField`; eigene Schreibweise per
  `parse`, etwa Timecode), `invalid` für Lesbares, das nicht rechenbar ist – das meldet der
  Rechenkern in seinem Ergebnis (`invalid`), statt still einen Ersatzwert zu nehmen –, `signed`
  für negative Werte (Tastatur mit Minus am Handy), `digits` für reine Ziffern (Zifferntastatur);
  rechnet ein Feld leer mit einer Vorgabe, steht sie als `placeholder` darin und es liest mit
  `parseOptional` (unlesbar ergibt kein Ergebnis). Bewertungen als `Readout` mit `tone`,
  Warnungen als `Alert` mit Titel (Farbe und Symbol aus `STATUS`).
- **Testton:** ein Kern in `tools/_tone/` (Engine, Zeitpläne, Hook `useToneEngine`) für den
  Testbildgenerator und den Testtongenerator, in der App wie in der Rechner-PWA – neue Signale
  dort, nicht je Werkzeug. Typen und Vorgabe in `src/shared/testton.ts`. Der Kern kommt ohne
  `api` aus: „Testton läuft“ meldet `useAktivMelden` über einen Melder, den die App in
  `main.tsx` setzt (`setAktivMelder`); in der PWA bleibt er still. Auf demselben Weg beendet „Jetzt
  live“ am Startbildschirm den Ton in dem Fenster, in dem er läuft (`beendeAktiv`).
- **Darstellung in jedem Fenster:** `useAppearanceSync` an der App-Wurzel wendet Design,
  Akzent und Dichte aus `settings.json` an und folgt Änderungen aus anderen Fenstern – auch in
  Fenstern ohne App-Menü (kleine Werkzeuge). Die Vollbild-Ausgaben bleiben außen vor.
- **Speichern – eine Regel, vier Orte** (siehe [Was wohin gehört](#was-wohin-gehört)):
  Einstellungen in `settings.json`, Arbeitsdaten im Werkzeug-Store, Bedien-Kleinigkeiten über
  `usePersistentState`, Dateien des Nutzers als Projektdatei (`.mottul`, Skill `projektdatei`).
  Nie direkt `localStorage` mit eigenem Parser.
- **Eingabefelder mit Puffer:** `useDraft()` (`@renderer/lib/useDraft`) übernimmt den externen
  Wert nur, solange das Feld nicht fokussiert ist.
- **Löschen ohne Rückfrage** (✕, Papierkorb) in einer Liste, die nachrückt: Der zweite Klick eines
  Doppelklicks träfe den nächsten Eintrag. Deshalb `ohneDoppelklick()` um das Löschen
  (`@renderer/lib/doppelklick`, 0,3 s Sperre) oder `useLoeschSperre(folge)`, wenn sich die Liste
  auch ohne diesen Klick ändert (Stand im main, Handy, Aufträge). Jede solche Liste hat eine Zeile
  in `e2e/doppelklick.mjs`. Verschwindet dagegen nur ein Knopf nach dem Klick und sitzt daneben ein
  anderer, bleibt sein Platz frei: `invisible` statt weg („Abbrechen“ im Video-Konverter).
- **Start und Stopp an derselben Stelle** („Vollbild starten“, dann „Vollbild beenden“): Der zweite
  Klick nähme den ersten gleich zurück. Beide Knöpfe rufen über `useWechselSperre(läuft)` aus
  demselben Baustein; `OutputControls` bringt das mit. Ausnahme ist ein Stopp, der auch direkt nach
  dem Start gehen muss und unter dem vorher kein Start lag (Jingle-Player).
- **Fernsteuerungen:** abhängigkeitsfreie HTTP-Server je Werkzeug (`services/remote/remoteHttp.ts`),
  Steuerseiten als HTML-Strings. Die Fernsteuer-App (fester Port 8090) bindet sie unter `/<id>/`
  ein – Steuerseiten sprechen ihre API deshalb **immer relativ** an (`api/…`, nie `/api/…`).
  Start, Stopp, Merken und Autostart laufen über `registerRemoteControl()`
  (`ipc/remoteControls.ts`); im Werkzeug zeigen `RemoteToggle` (Schalter „Handy“) und
  `RemoteSection` (Port, QR-Code) aus `components/RemoteControl.tsx` sie an, `useRemoteControl`
  hält den Zustand. Befehle vom Handy sind fremde Eingaben: Feld für Feld prüfen, nur
  bekannte Befehle durchlassen, Werte begrenzen (Muster: `player/remoteCommand.ts`).
- **Konvertierung:** ein Kern für Video-Konverter und Player-Import; der Video-Generator nutzt
  Analyse, Encoder, Lautheit und Warteschlange (Zeitachse, Filter und Befehle rein in
  `shared/videoGenPlan.ts`), der Testbild-Export nur `runFfmpeg()` und die Farbkennung. Analyse per
  `probeMediaInfo` (mit Cache), alle Entscheidungen in `shared/convertPlan.ts` (rein, getestet,
  auch für die Vorschau im Renderer), Argumente und Runner in
  `main/services/convert/`, Warteschlange und Auftragslisten in `main/services/jobs/`. Neue Korrekturen und Formate gehören dorthin, nicht ins einzelne
  Werkzeug; ffmpeg läuft immer über `runFfmpeg()`. Encoder (GPU bzw. schnelles ProRes) kommen aus
  `convert/encoders.ts`: Kandidaten erst nach Mini-Probelauf nutzen, Auswahl über
  `shared/encoderChoice.ts` (auch für die Anzeige im Konverter), Aufträge über
  `encodeWithFallback()` – scheitert die GPU, läuft er einmal auf der CPU. Lautheit in zwei
  Durchgängen: Der Plan liefert nur das Ziel, `convert/loudness.ts` misst vor dem Lauf
  (`measureLoudness()`), die Argumente setzen die Messwerte (Filter und Auswertung rein in
  `shared/loudness.ts`); ohne Messung wird einstufig angeglichen.
- **Theme:** Dunkel ist Standard, Hell über die Klasse `.light` am `<html>`; die Akzentfarbe kommt
  aus CSS-Variablen (`@renderer/lib/accent`). Farben immer über Tailwind-Tokens (`primary`,
  `border`, …), nie hart kodiert. Statusfarben `success`, `warning` und `danger` (Rot für Schrift,
  Rahmen und Tönung; `destructive` nur für volle Flächen), Hinweise im Inhalt als `Alert`.
  Akzent als Schrift (`text-primary`) nimmt eine eigene Variable, `--primary-text`: Im hellen Design
  dunkelt `schriftAufHell()` in `lib/accent.ts` den Akzent ab, bis er auf seiner eigenen Tönung
  4,5 : 1 erreicht. Auf fest schwarzem Grund (Knöpfe auf dem Videobild) steht deshalb
  `text-[hsl(var(--primary))]`. Kontraste rechnet `lib/kontrast.ts`.

### Was wohin gehört

| Was | Wo | Wie |
| --- | --- | --- |
| **Einstellungen** – alles, was der Hauptprozess führt oder braucht und was ein Neustart nie verlieren darf: Pfade und Zielordner, Ausgabe und Geräte (Monitor, NDI, Ports, Fernsteuerungen), Player- und Timer-Ablauf | `settings.json` (`services/store.ts`) | im Renderer `useSettings(auswahl)` + `updateSettings(teiländerung)` aus `@renderer/lib/settings`; im main `getSettings`/`setSettings` |
| **Arbeitsdaten eines Werkzeugs**, die nur im Renderer leben: OSC-Projekte, Jingle-Bänke, LED-Wand-Planungen, Packlisten, Anleitungen … | zustand-Store je Werkzeug | `persist` mit `debouncedStorage()`, `version` + `migrate`, `syncAcrossWindows(store)` |
| **Bedien-Kleinigkeiten** pro Rechner, deren Verlust nicht weh tut: aufgeklappte Panels, Vorschau an/aus, FPS-Anzeige, die Eingaben der kleinen Rechner | localStorage | `usePersistentState(key, vorgabe, codec)` aus `@renderer/lib/usePersistentState`; für die Eingaben eines Rechners `useCalcFields` (`tools/_calc/useCalcFields.ts`, Schlüssel `calc:<kennung>`, beim Lesen geprüft) |
| **Dateien des Nutzers** – eine Planung zum Weitergeben oder Ablegen (heute LED-Wall und Anleitung des Mini-Manuals) | Projektdatei `.mottul` (ZIP, ein Abschnitt je Werkzeug), ab Werk im Projektordner | `useProjectFile(optionen)` aus `@renderer/lib/projectFile` + `ProjectFileMenu` in der Leiste; im main `services/projects/`. Arbeitsstand bleibt im Store, die Bindung liegt daneben (Skill `projektdatei`) |
| **Fotos** zu Projektdateien (und das Logo des Firmenprofils) | `userData/Projektfotos/<sha256>` im main | `api.fotos.pick()`, Anzeige `fotoUrl(hash)` (`shared/fotos.ts`); im Store und in der Datei nur der Hash |
| **Eigene Bausteine** des Mini-Manuals | `userData/Bausteine/<id>.json` im main (eine Datei je Baustein) | `api.bausteine.list/save/remove`; Inhalt prüft das Werkzeug |

Dazu gilt:

- **Teiländerungen statt Lesen-Ändern-Schreiben.** `setSettings`/`updateSettings` bekommen nur die
  geänderten Felder – auch innerhalb von `player`, `osc` … – und führen sie zusammen; Listen werden
  als Ganzes ersetzt. Die Datei wird atomar geschrieben.
- **Fenster bleiben aktuell.** `useSettings` gleicht sich über `api.onSettingsChanged` ab;
  Werkzeug-Stores über `syncAcrossWindows`. Wer Einstellungen anders im eigenen Zustand hält,
  abonniert `api.onSettingsChanged` selbst – sonst überschreibt das Fenster fremde Änderungen.
- **Textfelder puffern.** Eingaben, die in `settings.json` landen, über `TextField`/`NumberField`
  (übernommen beim Verlassen bzw. mit Enter), nicht bei jedem Tastendruck.
- **Alte Speicherorte einmalig übernehmen.** Zieht ein Wert um, liest
  `migrateLocalStorage(key, …)` den alten Eintrag, speichert ihn am neuen Ort und löscht ihn.
- **Ausnahme Boot-Spiegel:** Theme, Akzentfarbe und Dichte stehen zusätzlich im localStorage,
  damit das Fenster ohne Flackern startet; maßgeblich bleibt `settings.json`.

## Ein neues Werkzeug

1. Ordner `src/renderer/src/tools/<id>/` mit Komponente und `index.ts`, die ein `ToolModule`
   exportiert (`id`, `name`, `description`, `icon`, `category`, `keywords`, lazy `component`) –
   Vorbild: `tools/media-info/index.ts`.
2. In `src/renderer/src/tools/registry.ts` eintragen. Kategorien und ihre Überschriften stehen in
   `tools/types.ts`.
3. Braucht das Werkzeug den Hauptprozess: neue IPC-Fläche wie unter „Grundmuster“ beschrieben.

**Fertig heißt:**

- Layout über `ToolShell` (siehe [WERKZEUGE.md](WERKZEUGE.md#startbildschirm--bedienung)):
  `bar` = `ToolBar` (Ausgabe mit `BarToggle` für NDI/Handy, `active` = live; oder `kind="job"`
  für den Auftrag; „Live“ und „Läuft“ stehen anstelle von `label`, damit das Schild beim Start
  keinen Knopf weiterschiebt), `aside` = Schublade aus `PanelSection`s mit `summary`, Felder als
  `Field` mit `hint` (ⓘ statt Absatz). Aktionen gehören in Leiste oder Arbeitsfläche, nie in die
  Schublade; was die ganze App betrifft, ins App-Menü (`components/app/AppMenu.tsx`). Schmale
  Seiten ohne Einstellungen: `toolPageClass()`;
- Bausteine aus `components/ui` (Select, Progress, Badge, NumberField …) statt eigener Varianten –
  Auswahllisten nur als `<Select>` (Größen `md`, `sm` für Leisten, `xs` für dichte Zeilen);
- Speichern nach [Was wohin gehört](#was-wohin-gehört): Einstellungen in `settings.json`,
  Arbeitsdaten im Store **mit `version`** und `syncAcrossWindows`, Kleinigkeiten per
  `usePersistentState`;
- Fehler werden sichtbar (Toast über `@renderer/lib/toast`) – nichts wird still geschluckt;
- reine Logik in eigenen Modulen mit Unit-Tests (`*.test.ts` daneben);
- UI-Texte und Kommentare auf Deutsch, Kommentare erklären das Warum;
- das Werkzeug steht in [WERKZEUGE.md](WERKZEUGE.md) und im Überblick der [README](../README.md).

Ein neuer **Rechner** (kleines Werkzeug in `SMALL_TOOLS`) gehört auch in die Rechner-PWA
(`src/pwa/tools.ts`, der Test `src/pwa/tools.test.ts` erinnert daran) und darf deshalb weder
`api` noch Einstellungen nutzen. Gerechnet wird in einem reinen Modul neben der Komponente
(`math.ts` mit `math.test.ts`, Vorbild `tools/rigging/math.ts`); die Komponente liest nur Text
und zeigt an. Braucht ein Werkzeug eine Browser-Berechtigung (der RTA das
Mikrofon), bekommt es sie in der App nur über die Allowlist in
`main/services/windows/windowPolicy.ts` – je Route und so eng wie möglich (RTA: nur Ton); im
Browser der PWA fragt das Handy selbst (nur über HTTPS). Meldungen stehen dort als `Alert` in
der Seite – die PWA hat keine Toasts. Was am Handy dazukommt (Ton nur aus einer Bedienung,
Stummschalter, Tastaturen der Felder, Abnahme am Gerät), sammelt der Skill `rechner-pwa`.

## Konventionen

- **Prettier:** kein Semikolon, einfache Anführungszeichen, 100 Zeichen (`.prettierrc.json`).
  Markdown ist davon ausgenommen.
- **ESLint** (Flat Config) muss warnungsfrei sein; `noUnusedLocals`/`noUnusedParameters` sind aktiv.
- **Aliase:** `@shared` → `src/shared`, `@renderer` → `src/renderer/src`.
- Deutsch für UI-Texte und Kommentare.
- Zeilenenden: Prettier steht auf `endOfLine: auto` und lässt LF wie CRLF gelten. Unter Windows
  (`core.autocrlf=true`) liegen die Dateien im Arbeitsordner mit CRLF, im Repository mit LF.

## Tests & CI

- **Vitest** (Umgebung Node, ohne DOM) prüft alles, was sich rein prüfen lässt: Rechenkerne der
  Werkzeuge, Konvertierungs-Plan und ffmpeg-Argumente, Encoder-Erkennung und -Rückfall (mit
  simuliertem ffmpeg), den ffprobe-Parser (Fixtures aus echten
  Ausgaben in `__fixtures__/`), OSC- und NovaStar-Codec, Netzwerk-Erkennung, Timer-Ablauf,
  Fernsteuer-Server und die Favoriten-Kategorien.
- main-Dienste lassen sich mit einem schlanken `vi.mock('electron', …)` ohne natives Modul testen.
- **E2E** (`e2e/`): `playwright-core` startet die **gebaute** App (`out/`) mit frischem userData-Ordner
  pro Lauf, das gebündelte Electron wird verwendet, Browser werden nicht geladen.
  `npm run e2e` baut und führt alle Skripte aus, `npm run e2e -- timer player` nur die genannten,
  `npm run e2e:run` ohne neuen Build. Skripte: `smoke` (Start, Kacheln, Suche, Werkzeug öffnen),
  `testpattern` (2-px-Rasterlinien pixelgenau), `timer` (Startbildschirm-Status, Bühnen-Anzeige im
  Browser samt Verbindungsabbruch, Zeitzone und totem Strom; öffnet kurz das Timer-Ausgabefenster),
  `player` (Playlist-Rückfrage, parallele Importe; braucht `npm run ff:fetch`), `video-generator`
  (Rechenlauf bild- und samplegenau, Zwischenspeicher, Schleife, Abbrechen, Eingabeprüfung,
  Oberfläche; braucht ffmpeg), `rechner-pwa` (die Handy-App in Handygröße, auch mit offener
  Tastatur; baut sie selbst), `paket` (die gepackte App aus `dist/`: Start aus dem `app.asar`,
  ffmpeg aus dem Paket, PDF-Import mit pdfjs und SQLite – nur auf Wunsch, vorher
  `npm run package:dir`). `E2E_DEBUG=1` schreibt Ausgabe und Fenster des main-Prozesses mit,
  `E2E_FENSTER=1024x730` macht das Hauptfenster so klein wie auf den Bildschirmen der CI unter
  Windows und macOS (dort schwebt die Schublade), `E2E_DEV=1` nimmt die Oberfläche aus dem Vite-Server
  wie `npm run dev` (Entwicklungsfassung von React, `out/` braucht es trotzdem für main und Preload).
  `e2e/harness.mjs`
  bringt `launchApp`, `openRoute`, `waitFor`, Dialog-Stubs, `openBrowserWindow` (unsichtbares
  Electron-Fenster als fremder Browser), `findFfmpeg`, `portFree` und `runSteps`. Ein neues Skript
  in `e2e/run.mjs` eintragen. Unter Linux ohne Display mit `xvfb-run` starten (der Harness setzt
  dort `--no-sandbox`). Tricks und Stolpersteine stehen im Projekt-Skill `electron-e2e`.
- **CI** (`.github/workflows/ci.yml`) läuft bei jedem Pull Request und auf `main`:
  - **Prüfungen** auf Linux mit Node 22 und 24: `npm ci`, Format, Lint, Typecheck (App und
    Tests), Tests, Build der App und der Rechner-PWA.
  - **App** auf Linux, Windows und macOS: `npm ci`, gebündeltes ffmpeg (`ff:fetch`, je Woche
    gecacht), Unit-Tests samt Labortest des Video-Generators, Build und alle E2E-Skripte (Linux
    mit `xvfb-run`, dort `playlist-lauf` ein zweites Mal mit `E2E_DEV=1`); danach das Paket (`electron-builder --dir`, ohne Installer und Signatur)
    und `e2e/paket.mjs` gegen die gepackte App. Arbeits-Branches laufen nur über ihren Pull Request; ein neuer Push bricht
    den veralteten Lauf ab.
- **Jobs ohne Rechner** (`.github/workflows/ci-neustart.yml`, `scripts/ci-neustart.mjs`): Endet ein
  Lauf von „CI“ oder „Installer bauen“ rot oder abgebrochen, startet ein eigener Ablauf die Jobs neu,
  die GitHub keinem Rechner zugeteilt hat („The job was not acquired by Runner …“, 0 Schritte) –
  höchstens zweimal, nur im neuesten Lauf eines Branches oder Tags, und er wartet selbst auf das
  Ergebnis (was der `GITHUB_TOKEN` auslöst, startet keine weiteren Abläufe). Echte Fehler bleiben rot.
  Anlass: Macs mit Apple-Chip sind seit dem 10. Dezember 2026 knapp, etwa jeder zweite macOS-Job
  wurde nach 15 Minuten Warten abgebrochen. Was er entschieden hätte, zeigt
  `node scripts/ci-neustart.mjs --repo Mottul/project_mega --run <id> --nur-zeigen`.

## Build & Paketierung

```bash
npm run build      # Typecheck + Bundles nach out/
npm run package    # Installer fürs aktuelle OS: holt ffmpeg, baut, ruft electron-builder via npx
```

Der erste `package`-Lauf lädt electron-builder einmalig in den npx-Cache, nicht nach
`node_modules` (Begründung in [SICHERHEIT.md](SICHERHEIT.md)). Ergebnisse liegen in `dist/`:

| OS      | Ziel           | Datei                            |
| ------- | -------------- | -------------------------------- |
| Windows | NSIS-Installer | `Mottulbox-<Version>-setup.exe`  |
| macOS   | DMG            | `Mottulbox-<Version>.dmg`        |
| Linux   | AppImage       | `Mottulbox-<Version>.AppImage`   |

- Die entpackte App liegt zusätzlich unter `dist/win-unpacked/` bzw. `dist/linux-unpacked/`
  (macOS: `dist/mac*/`) und ist von dort direkt startbar; `npm run package:dir` baut nur diese,
  `npm run e2e -- paket` startet sie über Playwright (so prüft es auch die CI je Betriebssystem).
  Nach Änderungen an `electron-builder.yml` (Dateien, `asarUnpack`, `extraResources`) oder einem
  neuen Modul, das nicht ins asar darf, lokal beides laufen lassen.
- **Auf dem Zielsystem bauen:** ffmpeg ist plattformspezifisch, ein Mac-Paket entsteht nur auf
  einem Mac. Für macOS liefert evermeet ffmpeg nur für Intel (x86_64); auf Apple Silicon läuft es
  über Rosetta (der erste Aufruf dauert dort länger). Die App selbst gibt es je Architektur:
  `--mac --arm64 --x64` baut beide nebeneinander (`Mottulbox-<Version>-arm64.dmg`, `-x64.dmg`).
- **Installer aus der CI:** Der Ablauf „Installer bauen“ (`.github/workflows/installer.yml`)
  baut auf GitHub Windows (`.exe`), macOS (`.dmg` für Apple Silicon und Intel) und Linux
  (`.AppImage`), führt jeden Installer aus, prüft die App daraus (`e2e/paket.mjs`, unter macOS das
  Apple-Silicon-Paket) und legt die Installer als
  Artifacts ab (30 Tage). Start von Hand unter *Actions → Installer bauen → Run workflow*; von
  selbst bei einem Tag `v*` und in Pull Requests, die `electron-builder.yml`, den Ablauf oder
  `e2e/paket.mjs` ändern. Ohne NDI: Das Binding richtet `npm run ndi:setup` nur lokal ein – wer
  NDI braucht, baut Windows weiter selbst.
- **Release veröffentlichen:** Bei einem Tag `v*` hängt der Job „Release“ desselben Ablaufs die
  vier Installer an ein GitHub Release – erst wenn alle drei Systeme gebaut und zur Probe
  gestartet sind, nie ein halbes. Oben im Text stehen die Neuigkeiten der Version aus
  `src/shared/neuigkeiten.json`, darunter die Pull Requests seit dem letzten Tag;
  eine Version mit Bindestrich (`v1.0.0-beta.1`) wird Vorabversion. Läuft der Ablauf zum selben
  Tag noch einmal, ersetzt er nur die Dateien. Ablauf:
  1. Version in `package.json` per Pull Request erhöhen (`npm version 0.2.0 --no-git-tag-version`
     ändert auch `package-lock.json`) und im selben Pull Request oben in
     `src/shared/neuigkeiten.json` die Neuigkeiten der Version eintragen: kurze Sätze mit „du“,
     ohne Paket-Kennungen. Ein Test hält beides gleich. Die App zeigt sie unter „Was ist neu“,
     ältere Versionen lesen sie am neuen Tag vorab – den Pfad deshalb nie ändern.
  2. Nach dem Merge auf dem aktuellen `main`: `git tag v0.2.0` und `git push origin v0.2.0`.
  3. Passt der Tag nicht zur Version in `package.json`, bricht der Ablauf vor dem Bauen ab – dann
     den Tag löschen (`git push origin :refs/tags/v0.2.0`, `git tag -d v0.2.0`) und neu setzen.
- **Keine Code-Signierung** (`win.signAndEditExecutable: false` in `electron-builder.yml`): Sonst
  wollte electron-builder jede `.exe` signieren – auch `ffmpeg.exe`/`ffprobe.exe` – und dafür das
  `winCodeSign`-Paket laden, dessen Entpacken unter Windows an macOS-Symlinks scheitert („Dem
  Client fehlt ein erforderliches Recht“). Für den privaten Gebrauch ist kein Zertifikat
  vorgesehen; Folge sind die Warnungen von SmartScreen und Gatekeeper (siehe
  [INSTALL.md](INSTALL.md)).
- **Symbol in der `.exe`:** Ohne den Schritt oben trug die `.exe` das Symbol und die
  Versionsangaben von Electron – Taskleiste, Startmenü und Desktop zeigten das Electron-Logo (bis
  0.2.0). Der Ablauf „Installer bauen“ schaltet ihn deshalb unter Windows wieder ein
  (`--config.win.signAndEditExecutable=true` in `.github/workflows/installer.yml`): Der Runner darf
  `winCodeSign` entpacken, rcedit schreibt Symbol und Versionsangaben, signiert wird ohne
  Zertifikat nicht. Ein Schritt danach bricht ab, wenn sich die installierte `.exe` nicht als
  „Mottulbox“ meldet. Lokal gebaute Installer behalten das Electron-Symbol. Die App meldet sich
  bei Windows unter der appId (`APP_ID` in `src/shared/brand.ts`, gleich `appId` in
  `electron-builder.yml`, prüft ein Test), wie die Verknüpfungen des Installers – so landen ihre
  Fenster auf dem angehefteten Knopf.
- Ins Paket kommen `out/`, das ffmpeg des Zielsystems, das App-Icon und – falls eingerichtet – die
  Laufzeitdateien des NDI-Bindings ([NDI.md](NDI.md)).

## Rechner-PWA

Die Rechner gibt es zusätzlich als eigenständige Web-App fürs Handy (Bedienung:
[WERKZEUGE.md](WERKZEUGE.md#rechner-fürs-handy-pwa)). Kein zweiter Code: Die PWA bindet dieselben
Werkzeug-Module ein wie die Desktop-App, nur ohne Electron.

- **Aufbau:** `src/pwa/` – `index.html`, `main.tsx`, `App.tsx` (Startseite, Rechner-Seite und
  „Was ist neu“ mit HashRouter), `tools.ts` (die Liste, gleich `SMALL_TOOLS`), `LookMenu.tsx`
  (Design und Akzentfarbe, gemerkt im Boot-Spiegel von `lib/theme` und `lib/accent`; Vollbild
  aus `vollbild.ts`, nur wo `document.fullscreenEnabled` gilt – am iPhone nicht),
  `WasIstNeu.tsx` mit `neuigkeiten.ts` (Version und „Was ist neu“, s. u.), Hooks für Service
  Worker und Installieren, `pwa.css` (Ränder für Statusleiste, Notch und Home-Balken – der
  obere am äußersten Element von `App.tsx`, installiert unter iOS 1rem mehr, weil iOS 26 unter
  der Statusleiste einen Verlauf zeichnet; Handy quer – `(orientation: landscape) and
  (min-width: 500px) and (max-height: 500px)`, dieselbe Grenze wie `quer:` in
  `tailwind.config.js` – ohne Kopfzeile der Rechner-Seite, dafür die Leiste mit dem runden „←“,
  per CSS, damit Drehen nichts neu aufbaut; `--seite-hoehe`, die Höhe der Seite unter der
  Kopfzeile, für eine Zeichnung, die den freien Platz füllt; 16-px-Felder gegen den iOS-Zoom),
  `public/icons/` (aus `build/icon.png` erzeugt, s. u.). Build: `vite.pwa.config.ts` (normales
  Vite, `base: './'` – läuft in jedem Unterordner), Ausgabe `out-pwa/`.
- **Ohne Electron:** `src/pwa/build/plugin.ts` bricht den Build ab, sobald ein Rechner (auch über
  Umwege) `lib/api`, `lib/settings` oder `electron` hereinzieht. Was die App von außen
  einhängt (Melder für „läuft“ in `lib/aktivMelden`, Melder für gescheitertes Speichern in
  `lib/persistStorage`), bleibt in der PWA still.
- **Eigenes CSS:** Tailwind nimmt die Klassen der PWA nur aus ihren Quellen
  (`src/pwa/build/sources.ts`: PWA, Rechner, `_calc`, `_tone`, `components/ui`, `lib` …, ohne Tests),
  nicht aus dem ganzen Renderer – sonst änderte jede neue Klasse in irgendeinem Werkzeug das PWA-CSS, und die
  Handys meldeten eine neue Version. Bindet die PWA eine Renderer-Datei außerhalb der Liste ein,
  bricht der Build mit ihrem Namen ab: dann in `sources.ts` eintragen.
- **Offline:** Der Build erzeugt `manifest.webmanifest` und `sw.js` (`src/pwa/build/serviceWorker.ts`,
  ohne Workbox). Der Worker lädt beim Installieren alle Dateien vor und antwortet danach nur aus
  dem Cache; eine neue Version wartet, bis man „Neu laden“ tippt oder die App schließt.
  Ausnahme: `manifest.webmanifest` und `icons/` (feste Namen ohne Hash) kommen zuerst aus dem
  Netz, offline aus dem Cache – sonst sähe der Browser bei seiner Prüfung auf ein geändertes
  App-Symbol nur die alten Dateien, und Android erneuerte Symbol und Startbildschirm nicht.
  Service Worker gibt es nur über HTTPS oder `localhost` – im LAN per `pwa:preview` läuft die
  Seite, aber nicht offline und nicht installierbar.
- **Version und „Was ist neu“:** Die Kennung einer Version ist der Hash über alle Dateien des
  Builds, derselbe wie im Cache-Namen des Workers (`src/pwa/build/buildHash.ts`, nach Dateinamen
  sortiert; `index.html` bekommt LF-Zeilenenden, bevor Vite sie verarbeitet – unter Windows hat
  sie aus der Arbeitskopie CRLF). So zeigt ein Build unter Windows dieselbe Kennung wie die CI
  und das Handy. `plugin.ts` schreibt ihn als
  `<meta name="mottulbox-version">` in `index.html` (`src/pwa/build/version.ts`), die Startseite
  zeigt unten die ersten sieben Zeichen (`src/pwa/WasIstNeu.tsx`). Bewusst kein Datum und kein
  Commit: Sonst wäre jeder Build eine neue Version, und die Handys meldeten „Neue Version
  bereit“ ohne Änderung. Die Seite „Was ist neu“ liest `src/pwa/neuigkeiten.ts`: Jede sichtbare
  Änderung an der Handy-App bekommt dort im selben Pull Request einen Eintrag (Tag der
  Veröffentlichung, kurze Sätze ohne Paket-Kennungen; die Form prüft der Test daneben).
- **Veröffentlichen:** Workflow `.github/workflows/pwa-pages.yml` testet die Rechner, baut und
  legt `out-pwa/` auf GitHub Pages (https://mottul.github.io/project_mega/). Er läuft
  automatisch bei jedem Push auf `main`, der die PWA betreffen kann (`src/pwa`, `src/renderer/src`,
  `src/shared`, Build-Konfiguration, Pakete), und lässt sich von Hand starten (Actions →
  „Rechner-PWA“ → Run workflow). Ein Lauf, der die PWA nicht betrifft, ist harmlos: Der Build ist
  reproduzierbar – solange sich weder ihre Quellen noch `main.css`, die Tailwind-Konfiguration
  oder Pakete ändern, bleibt `sw.js` gleich, und die Handys melden keine neue Version. CSS nur
  für die App (die Farbreihe des Startbildschirms, der durchlaufende Balken) steht deshalb nicht in
  `main.css`, sondern in eigenen Dateien, die nur `renderer/src/main.tsx` lädt
  (`assets/kategorien.css`, `assets/balken.css`). Einmalig nötig war
  Settings → Pages → Source „GitHub Actions“. Jeder andere statische Webspace mit HTTPS geht
  genauso (Inhalt von `out-pwa/` hochladen).
- **Veröffentlichen gescheitert, Build grün:** Meldet der Schritt „deploy“ „No artifacts named
  github-pages“, hat GitHub das eben hochgeladene Paket noch nicht gefunden (6. Dezember 2026,
  nach G1). Kein Fehler im Code: den Lauf neu starten (`gh run rerun <id> --failed` oder Actions
  → „Re-run failed jobs“) und danach `mottulbox-version` der veröffentlichten Seite mit einem
  lokalen Build von main vergleichen.
- **App-Icon** (`build/icon.png`, 1024 px, und `build/icon.ico`): das Logo in Gold `#ffce2c` auf
  `#17131f`, gezeichnet wie `drawLogo` in `tools/test-patterns/mappingCard.ts` (Canvas, Hörner und
  Fühler am Kopfumriss abgeschnitten). PNG: Eckenradius 18 % (184 px), Logo 70 % breit (717 px),
  mittig. `icon.ico` (Setup, Deinstaller, Taskleiste) enthält 16–256 px als PNG, jede Stufe
  **direkt in ihrer Größe gezeichnet, nicht herunterskaliert** (das verschmiert und gibt dunkle
  Säume): 16/24/32 px ohne die Fühler und größer (Logo 14,25/21,5/28 px breit, 0,5/1/1,5 px
  höher gesetzt, Eckenradius 18/16/18 %), 48/64 px 36,5/47 px breit (Ecken 20/18 %), 128/256 px
  wie das PNG.
- **Icons neu erzeugen** (nach einem neuen App-Icon, ImageMagick):

  ```bash
  D=src/pwa/public/icons; BG='rgb(23,19,31)'
  convert build/icon.png -resize 192x192 $D/icon-192.png
  convert build/icon.png -resize 512x512 $D/icon-512.png
  convert build/icon.png -background "$BG" -flatten -resize 180x180 $D/apple-touch-icon.png
  convert build/icon.png -background "$BG" -flatten -resize 420x420 -gravity center -extent 512x512 $D/maskable-512.png
  ```
