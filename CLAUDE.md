# CLAUDE.md

Mottulbox (Repo `project_mega`, früher „MegaToolBox“): plattformübergreifende AV-Werkzeug-App
(Electron + React + TypeScript).
UI-Sprache und Code-Kommentare sind Deutsch.

## Kommandos

```bash
npm run dev             # Entwicklung (Hot Reload)
npm run lint            # ESLint (Flat Config, --max-warnings 0)
npm run format:check    # Prettier-Prüfung (format = schreiben)
npm run check:files     # Dateinamen, die unter Windows/macOS kollidieren (auch in der CI)
npm run check:refs      # Dateiverweise in CLAUDE.md, docs/ und Skills existieren (auch in der CI)
npm run check:csp       # nach build/pwa:build: CSP der gebauten index.html ohne Inline-Skripte (CI)
npm run typecheck       # tsc: node- + web-Projekt
npm run typecheck:test  # tsc: Testdateien
npm test                # Vitest (einmalig; test:watch für Watch)
npm run e2e             # App bauen + E2E-Skripte (Playwright, e2e/; `-- timer` wählt aus)
npm run build           # typecheck + electron-vite build -> out/
npm run package         # Installer via electron-builder (holt ffmpeg)
npm run pwa:build       # Rechner-PWA (Browser, ohne Electron) -> out-pwa/; pwa:dev, pwa:preview
```

Ein einzelner Test: `npx vitest run src/renderer/src/tools/led-wall/math.test.ts`

## Architektur

Drei Build-Targets (electron-vite, CJS für main/preload): `src/main` (Node,
Services + IPC-Handler), `src/preload` (contextBridge-API), `src/renderer`
(React SPA mit HashRouter). Aliase: `@shared`, `@renderer`. Dienste im main je Bereich in
`src/main/services/<bereich>/` (`windows`, `remote`, `ndi`, `player`, `timer`, `convert`, `projects`, `atem` …); lose
Dateien dort nur fürs ganze Programm (`store`, `db`, `log`, `broadcast`, `fileDialogs`, `fsAtomic`,
`shutdown`, `binaryVersion`, `reachableDir`, `serveFile`).
Im main nie synchron auf einen Prozess warten (`spawnSync`/`execSync`, ESLint sperrt es): Das hält
Fenster und IPC an – Versionen von Hilfsprogrammen über `services/binaryVersion.ts`; ebenso kein
`statSync` auf Nutzerordner (Netzlaufwerk), sondern `isDirReachable()` mit Zeitlimit.

- **IPC-Vertrag:** `Channels` in `src/shared/ipc-contracts.ts` ist die einzige Quelle (Kanalname,
  Art, Signatur), `ToolboxApi` und der Preload (`preload/baueApi.ts`) entstehen daraus;
  `src/shared/types.ts` alle Domain-Typen. Neue IPC-Fläche = Eintrag in `Channels` + Handler in
  `src/main/ipc/*.handlers.ts` mit `handle`/`on` aus `ipc/kanal.ts` (Registrierung: `registry.ts`).
- **Renderer-Zugriff nur über `api`** (`@renderer/lib/api`), nie direkt ipcRenderer.
- **Datei-Dialoge** im main nur über `services/fileDialogs.ts` (merkt den Ordner je Art; Electron
  startet sie seit Version 43 sonst immer in „Downloads“).
- **PDF und Fotos:** Drucken und PDF eines Werkzeugs nur über `PrintButton`/`PrintDialog`
  (`components/PrintDialog.tsx`: Optionen, echte Seiten, Speichern, Drucken; `lib/pdfDruck.ts` druckt
  die Seiten als Bilder), darunter `api.util.exportPdf`/`renderPdf` (`services/pdf/htmlToPdf.ts`:
  temporäre Datei, gesperrte Partition – Externes lädt nicht); Fotos der Projektdateien nur als Hash
  (`shared/fotos.ts`, Protokoll `foto:`, Ablage und Einfügen in `services/fotos/`).
- **Werkzeug-Layout** (für alle gleich): `ToolShell` mit `bar` (`ToolBar`: Ausgabe, rot solange
  live – oder `kind="job"` für den Auftrag) und `aside` (Schublade links aus `PanelSection`s mit
  `summary` in `PanelGroup`s: Auswahl – nur mit Auswahl –, Inhalt, Ablauf, Ausgaben, Erweitert;
  Felder per `Field`/`Checkbox` mit `hint` = ⓘ – Beschriftung und erster Satz des `hint`
  erscheinen auch in der Info-Zeile der Kopfzeile, `lib/infoZeile.ts`). Was keinen `hint` hat,
  bekommt seinen Satz dafür als `data-info`, an `PanelSection`, `Menu`, `MenuItem` und den
  Möglichkeiten von `Segmented` als `info`, an der `ToolBar` als `statusName`/`statusInfo`.
  Aktionen nie in die Schublade (gespeicherte Stände: `components/VorlagenMenu.tsx`);
  App-weites (Design, Akzent, ffmpeg, yt-dlp, Encoder) ins App-Menü `components/app/AppMenu.tsx` (Dialog mit
  Reitern: `EinstellungenDialog.tsx`).
  Mehrere Bereiche, die in der Show gleichzeitig sichtbar sein müssen: `main` als `WorkArea` aus
  `Pane`s (`components/WorkArea.tsx`, Vorbild Video-Player mit Raster in `video-player/layout.ts`)
  – die Seite scrollt dann nie, nur Felder; die Felder in jeder Stufe in derselben Reihenfolge.
  Kleine Werkzeuge (Rechner) öffnen sich immer im eigenen, kleinen Fenster: Eintrag mit Breite in
  `SMALL_TOOLS` (`shared/toolWindows.ts`; läuft es auch verdeckt weiter, `background: true`), die
  Höhe folgt dem Inhalt; Bausteine aus `tools/_calc/ui` (Erklärungen per `hint` hinter das ⓘ,
  Zahlen mit Komma, verknüpfte Felder per `useLinkedFields`, die Eingaben gemerkt per
  `useCalcFields`, Auswahl bis vier kurze Möglichkeiten als Knopfgruppe `ChoiceField`,
  Start/Stopp per `RunButton`). Fenster:
  `main/services/windows/appWindows.ts` (`createWindow`), `smallToolWindows.ts` (kleine
  Werkzeuge), Hauptfenster in `main/index.ts`.
- **Rechner-PWA** (`src/pwa/`, `vite.pwa.config.ts`): die kleinen Werkzeuge zusätzlich als
  Web-App fürs Handy, gleiche Module ohne Electron (Liste `src/pwa/tools.ts` = `SMALL_TOOLS`
  ohne `nurApp`, `pwaToolIds`). Rechner dürfen daher weder `api` noch Einstellungen noch Toasts
  nutzen – der PWA-Build bricht sonst ab; ein kleines Werkzeug, das den main braucht (Show-Check, NovaStar),
  trägt `nurApp: true` und fehlt in der PWA; Meldungen als `Alert` in der Seite. Ihr CSS nimmt Tailwind-Klassen nur aus
  `src/pwa/build/sources.ts` (neue Abhängigkeit dort eintragen, der Build meldet sie). Was man
  am Handy sieht, bekommt einen Eintrag in „Was ist neu“ (`src/pwa/neuigkeiten.ts`). Handy
  (Ton, Tastaturen, Abnahme am Gerät): Skill `rechner-pwa`.
- **Testton:** EIN Kern in `tools/_tone/` (Engine, Zeitpläne, `useToneEngine`) für
  Testbildgenerator und Testtongenerator, in App und PWA – neue Signale dort, nicht je Werkzeug;
  Typen in `shared/testton.ts`. Ton läuft nur im Fenster: `useAktivMelden` meldet ihn (Rückfrage
  beim Beenden, Wachhalten, „Jetzt live“) samt seinem Stopp über einen Melder, den `main.tsx` setzt –
  ohne `api`.
- **Tools** liegen unter `src/renderer/src/tools/<id>/` und registrieren sich
  über `index.ts` (`ToolModule`) in `tools/registry.ts`; Kategorien/Labels in
  `tools/types.ts`. Lazy geladen über den Launcher (`/tool/:id`).
- **Zustand:** zustand-Stores je Tool; persistierte Stores (OSC, Jingle, LED-Wall, Packliste,
  Mini-Manual, Netzwerk-Scanner, Medien-Info, Video-Konverter, RTA, Testtongenerator, NovaStar) nutzen `debouncedStorage()` aus
  `@renderer/lib/persistStorage` (NIE die synchrone Default-Storage – Tipp-Lag), tragen
  eine `version` (migrierbar) und rufen `syncAcrossWindows(store)` (Fenster-Abgleich).
- **Tastenkürzel** stehen alle in `@renderer/lib/kuerzel` (Übersicht im Einstellungs-Dialog, ⓘ, Menüs);
  ein neues dort eintragen, nie abschreiben.
- **Eingabefelder mit Puffer:** immer `useDraft()` aus `@renderer/lib/useDraft`
  verwenden (externer Wert wird nur unfokussiert übernommen).
- **Löschen ohne Rückfrage** (✕, Papierkorb) in einer Liste, die nachrückt: immer über
  `ohneDoppelklick()` bzw. `useLoeschSperre()` aus `@renderer/lib/doppelklick` – der zweite Klick
  eines Doppelklicks träfe sonst den nächsten Eintrag. Start und Stopp an derselben Stelle: beide
  über `useWechselSperre()` – sonst nimmt der zweite Klick den Start zurück. Ordnet ein Knopf alles um
  (Vorschau des Players), hält `useSchild()` den zweiten Klick von dem fern, was danach dort liegt.
- **Ausgabefenster** (Testbild, Player, Timer, OSC-Monitor) sind eigene
  BrowserWindows auf Renderer-Routen (`#/output`, `#/player-output`,
  `#/timer-output`, `#/osc-monitor`); der main-Prozess bleibt autoritativ
  (Player-/Timer-Zustand tickt im main, Renderer spiegeln). Testbild, Player und Timer nur über
  `createOutputWindow()` (`services/windows/outputWindow.ts`: Monitor im Vollbild oder
  `'fenster'`, Taskleiste, keine Drosselung, zweimal Esc – Esc nie zusätzlich im Renderer) und im
  Renderer `OutputControls`/`OutputCloseButton` (`components/OutputControl.tsx`). Die Playlist
  treibt genau eine Engine (`treiber` in `shared/player.ts`: Ausgabefenster, sonst der Spiegel von NDI
  und Stream, sonst die Vorschau); zeigt den Player nichts mehr, hält er an (`player/playerState.ts`).
  Welche gespeicherte Playlist läuft, weiß der main (`playlistName`); welche jemand nur ansieht, weiß
  allein dessen Fenster oder Handy – Ansehen schickt nie einen Befehl. Gespeicherte ändert nur
  `api.player.playlistAendern` (`player/playlists.ts`), nie ein `setSettings` mit der ganzen Liste.
  Ob ein Fenster eine Route zeigt, sagt im main `zeigtRoute()` (`windows/appWindows.ts`).
  Minimiert oder verdeckt hält Chromium stumme Videos an und drosselt Takte: Was dann weiterlaufen muss,
  hält `haltWach()` wach (ebenda); was nur mitzeigt, darf ruhen und zieht danach nach (`gleichlauf.ts`).
- **Show-Schutz im main:** kein Programm-Menü (Electrons Standardmenü ist entfernt, seine Kürzel
  schlossen und zoomten Ausgaben – `appMenuTemplate` in `windows/windowPolicy.ts`; Kürzel immer
  selbst auswerten), Zoom fest auf 100 % (`loadRoute`), eine Instanz je Benutzerordner
  (`main/index.ts`). „Was läuft“ hat EINE Quelle: `LaufendStand` in `services/beenden/` – daraus
  entstehen die Rückfrage beim Beenden, das Wachhalten (`services/energie/`: Rechner wach, mit
  Ausgabe oder ATEM auch der Bildschirm), die Leiste „Jetzt live“ am Startbildschirm
  (`services/live/jetztLive.ts`: je Weg nach draußen Name, Ziel, Beenden) und, dass ffmpeg-Aufträge
  neben einer Ausgabe zurückstehen (`convert/auftragsPrioritaet.ts`: niedrige Priorität, 2 Threads, je
  Spur einer). Neues, das läuft, dort eintragen; geht es hinaus (Bild, Ton), auch in
  `LIVE_KENNUNGEN` (`shared/live.ts`).
- **Handy-Fernsteuerungen** (Player/Jingle/OSC/Timer): dependency-freie HTTP-Server je Tool
  (`services/remote/remoteHttp.ts`), Steuerseiten als HTML-Strings. Die Fernsteuer-App
  (`remoteApp*.ts`, fester Port 8090) bindet laufende Fernsteuerungen unter `/<id>/` ein ->
  Steuerseiten sprechen ihre API IMMER relativ an (`api/…`, nie `/api/…`); PWA-Kopf,
  Client-Skript und die Verbindung (`mbVerbindung`: Punkt, Banner, Neuverbindung – nie ein
  eigenes `EventSource`) kommen aus `remotePwa.ts`; ein Knopf schickt den Zielzustand, den er zeigt
  (`play`/`pause`), nie `toggle`. Start/Stopp/Merken/Autostart je Fernsteuerung
  über `registerRemoteControl()` (`ipc/remoteControls.ts`); im Werkzeug `useRemoteControl`,
  `RemoteToggle` und `RemoteSection` aus `components/RemoteControl.tsx`. Befehle vom Handy sind fremde
  Eingaben: feldweise prüfen (Allowlist, Werte begrenzen – Muster `player/remoteCommand.ts`).
  Server nur über `createRemoteHost` (weist fremde Websites ab: `Origin`/`Host`,
  `remote/remoteHerkunft.ts`), Zustand ändern nur per POST. Dateien ausliefern – auch über die
  eigenen Protokolle `media:`/`jingle:` – nur über `services/serveFile.ts` (Bereich per
  `shared/range.ts`, schließt die Datei, wenn der Empfänger abbricht).
- **Konvertierung:** EIN Kern für Video-Konverter (Tool-id `hap-converter`) und Player-Import;
  der Video-Generator nutzt ihn mit (Zeitachse/Filter rein in `shared/videoGenPlan.ts`), der
  Testbild-Export nur `runFfmpeg()` und die Farbkennung. Analyse per `probeMediaInfo` (Cache), alle Entscheidungen in
  `shared/convertPlan.ts` (rein, getestet, auch Vorschau im Renderer), Argumente/Runner in
  `main/services/convert/`. Neue Korrekturen
  und Formate dort einbauen, nicht je Tool; ffmpeg immer über `runFfmpeg()`, Pfade nur über
  `ffmpegBinPath()` (liefert ggf. den in der App aktualisierten Build). Der Build kommt aus der
  Release-Reihe `FFMPEG_REIHE` von BtbN (`ffmpeg/ffmpegUpdatePlan.ts`, Skript und App gleich), nie
  aus master: dessen NVENC verlangt einen NVIDIA-Treiber ab 610 (S10); am Mac eine feste Fassung von
  evermeet im Skript, nie „release“ (B59). GPU-/Schnell-Encoder
  nur nach Probelauf (`convert/encoders.ts`, Wahl in `shared/encoderChoice.ts`), Aufträge über
  `encodeWithFallback()` (GPU scheitert -> einmal CPU). Lautheit zweistufig: vor dem Lauf
  `measureLoudness()`, Ergebnis als `loudness` an `buildConvertArgs` (`shared/loudness.ts`).
- **Aufträge** (Konverter, Player-Import, Video-Generator, YouTube-Downloader): eine Warteschlange
  mit Spuren `player`/`converter`/`download` (`services/jobs/queue.ts`), jede Auftragsliste erbt
  von `JobList` (`services/jobs/jobList.ts`: melden, abbrechen, Fertige entfernen, Fehler vs.
  Abbruch) und schreibt nur ihr `run()`. Woran ein Auftrag arbeitet („Misst die Lautheit · 45 %“),
  heißt überall gleich: `schritt` und `shared/auftragsSchritt.ts`.
- **ATEM-Steuerung** (Tool-id `atem-control`, Skill `atem-steuerung`): eine Verbindung im main
  (`services/atem/`), Fenster spiegeln nur eine verdichtete `AtemView`. Ein Knopf zeigt, was der Mischer
  meldet, nie, was gedrückt wurde; Befehle laufen durch `atemCommand` (`shared/atem.ts`). Echte
  Verbindung und Probebetrieb erfüllen dieselbe Schnittstelle (`atemVerbindung.ts`).
- **Netzwerk-Scanner** (Skill `netzwerk-scanner`): läuft auch in Netzen mit Geräten im Einsatz –
  nur lesend, und nur, was der Katalog `services/netscan/geraete.ts` nennt; jedes gesendete Paket
  hält `netscan/senden.test.ts` Byte für Byte fest, „Nur zuhören“ lässt alles weg, was einzelne
  Adressen anspricht. Kein Test sendet ins echte Netz (Attrappe oder Schein-Gerät auf 127.0.0.1).
- **Native/optionale Module:** better-sqlite3 (ab 13 über N-API: die Binaries liegen im Paket und
  laufen unter jeder Electron- und Node-Version, kein Rebuild, KEIN node-gyp im Baum); NDI-Binding
  `grandiose` ist optional + lazy (rollup-external, siehe `docs/NDI.md`). Offscreen-Ausgaben (NDI,
  Stream fürs Heimnetz) nur über die gemeinsame Erfassung `services/erfassung/offscreenErfassung.ts`
  (EIN Fenster je Werkzeug) mit den Sendern `ndi/ndiSender.ts` und `stream/streamSender.ts` (Timer
  und Player sind dünne Hüllen). ffmpeg zählt im Stream Bilder und Samples: Den Platz jedes
  Bildes legt `stream/bildtakt.ts` fest (beim Player nach der Kennung, die sein Spiegel unter
  jedes Bild schreibt, `shared/bildkennung.ts`), den des Tons `stream/tontakt.ts`; die Bilder
  gehen über TCP an ffmpeg (nie stdin: unter macOS 8 KB Puffer).

## Konventionen

- Prettier: kein Semikolon, einfache Quotes, 100 Zeichen (`.prettierrc.json`);
  ESLint muss warnungsfrei sein; `noUnusedLocals/Parameters` sind aktiv.
- Deutsch für UI-Texte und Kommentare; Kommentare erklären das WARUM.
- Theme: Dunkel ist Standard, Hell über `.light` am `<html>`; Akzentfarbe über
  CSS-Variablen (`@renderer/lib/accent`). Farben immer über Tailwind-Tokens
  (`primary`, `border`, Status `success`/`warning`/`danger` …), nie hart kodieren. `text-primary` ist
  im hellen Design dunkler als `bg-primary` (`--primary-text`), auf festem Schwarz daher
  `text-[hsl(var(--primary))]`. Rot: `danger`
  für Schrift, Rahmen und Tönung, `destructive` nur für volle Flächen (Knöpfe, „Live“); Hinweise
  im Inhalt als `Alert` (`components/ui/alert`); Symbol und Farbe je Statusstufe aus `STATUS`
  (`components/ui/status`).
- Knöpfe, die erst beim Darüberfahren erscheinen (`opacity-0 group-hover:opacity-100`), brauchen dazu
  `has-[:focus-visible]:opacity-100` (Tastatur) und `finger:opacity-50` (Touch-Monitor, `lib/finger.ts`).
- **Speichern – vier Orte, nie eigener localStorage-Parser** (Tabelle in docs/ENTWICKLUNG.md):
  Einstellungen (Pfade, Geräte/Ausgaben, Player/Timer, alles, was main braucht) in
  settings.json – Renderer: `useSettings(sel)` + `updateSettings(patch)` aus
  `@renderer/lib/settings`; Arbeitsdaten eines Werkzeugs im zustand-Store (s. o.);
  Bedien-Kleinigkeiten per `usePersistentState(key, vorgabe, codec)`; Dateien des Nutzers als
  Projektdatei `.mottul` (ein Abschnitt je Werkzeug, `useProjectFile` + `ProjectFileMenu`, Skill
  `projektdatei`). localStorage sonst nur als
  Boot-Spiegel (Theme/Akzent/Dichte). `setSettings`/`updateSettings` nur mit geänderten Feldern
  (feldweise gemergt, Listen ersetzt) – nie `{ ...getSettings().player, … }`; Textfelder für
  Einstellungen puffern (`TextField`/`NumberField`); Umzüge per `migrateLocalStorage`.

## Doku

README = kurzer Einstieg; Details in `docs/`: WERKZEUGE (Funktionen je Tool), FERNSTEUERUNG,
NDI, ENTWICKLUNG (Setup, Aufbau, Paketierung), SICHERHEIT, PLAN (Gesamtplan), INSTALL (Anwender).
Was ansteht, steht NUR im Gesamtplan `docs/PLAN.md`: Leitbild (sieben Regeln und zwei Muster für
die Bedienung – Arbeitsfläche nach dem Video-Player, kleines Werkzeug nach Testtongenerator und
RTA – mit Messwerten je Werkzeug), Pakete mit Kennung (B2, F3, S1 …), Reihenfolge, Abnahmen am
Gerät, Entscheidungen. Ein Auftrag lautet „Setze Paket B30 aus docs/PLAN.md um“; der Ablauf steht
dort, Erledigtes wird dort gestrichen. Große Vorhaben haben zusätzlich einen Entwurf
`docs/PLAN-*.md` (Messwerte, Festlegungen, Stolpersteine – heute ATEM, Mini-Manual,
Video-Generator, Einstellungen der Werkzeuge; Stand und Reihenfolge stehen auch für sie im Gesamtplan) – vor der Umsetzung
lesen, offene Fragen klären, nach der Umsetzung in WERKZEUGE überführen und löschen.
Wiederkehrende Abläufe als Projekt-Skills in `.claude/skills/` (`ipc-kanal`, `neues-werkzeug`,
`abschluss-check`, `electron-e2e`, `fernsteuerung-seite`, `konvertierungs-kern`, `ffmpeg-labor`,
`review-checkliste`, `abhaengigkeiten`, `aufraeumen`, `projektdatei`, `anleitung-inhalte`,
`kabelverlauf`, `atem-steuerung`, `rechner-pwa`, `release`, `netzwerk-scanner`).
Neue oder geänderte Funktionen in `docs/WERKZEUGE.md` (neue Tools auch im README-Überblick)
nachtragen, Erledigtes aus `docs/PLAN.md` streichen. Markdown ist von Prettier ausgenommen.
