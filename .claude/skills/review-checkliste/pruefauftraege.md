# Prüfaufträge für ein großes Review

Vier Aufträge für Prüfer, die parallel und **nur lesend** arbeiten (Subagenten). Sie stammen aus
dem Review vom 4. Dezember 2026; was es gefunden hat, steht als Teil R und als Pakete in
`docs/PLAN.md`. Für ein neues großes Review die Aufträge so übergeben, dazu jedem Prüfer
mitgeben:

- CLAUDE.md und diese Checkliste (`SKILL.md`) lesen – deren Regeln sind der Maßstab.
- Was schon bewusst so ist, **nicht** als Fund melden (Negativliste unten).
- Je Fund: Schwere, Datei:Zeile, wie es ausgenutzt wird oder schiefgeht, konkrete Abhilfe.
  Positives ausdrücklich nennen, damit es nicht „verbessert“ wird.
- Nichts ändern. Die Funde prüft danach die Hauptsitzung am Code, bevor etwas in den Plan kommt
  (im Dezember waren einzelne Befunde nicht haltbar oder hätten mehr kaputt gemacht als geholfen,
  etwa die Fuse `runAsNode`: Der YouTube-Downloader braucht sie).

## Negativliste – geprüft und richtig so

- Fenster: `sandbox`, `contextIsolation`, kein `nodeIntegration`, kein `webviewTag`, Wächter für
  Navigation und neue Fenster (`appWindows.ts`, `windowGuards.ts`).
- Herkunfts-Wächter der Fernsteuerungen (`remoteHerkunft.ts`) mit seiner dokumentierten Grenze
  (Namen wie `regie-pc.fremd.example` – dagegen hilft erst die PIN, Paket S1).
- Preload = genau die Vertragstabelle, kein allgemeines `invoke`; alle Ereignis-Abos räumen ab.
- `resolveMediaFile`: Dateiname plus Allowlist plus Existenz.
- App-Aktualisierung meldet nur, lädt und installiert nichts selbst.
- Warteschlange: Parallelität begrenzt, kein Stau nach Fehlern; `runFfmpeg` mit Abbruch und
  gekapptem stderr.
- SQLite mit WAL, FTS5 mit externem Inhalt und Triggern, Indizes.
- Alle HTML-Bausteine escapen über `shared/html.ts`.
- pdfjs in eigenen Chunks, nur im Pfad der Manuals und des Drucks.

## 1. Sicherheit main

```text
Sicherheits-Review des Electron-main-Prozesses (nur lesen, nichts ändern). Prüfe:
1. services/remote/ (remoteHttp, remoteHerkunft, alle Fernsteuerungen, Fernsteuer-App):
   Origin/Host, DNS-Rebinding, Pfade, Range, Kopfzeilen, Grenzen, SSRF.
2. services/serveFile.ts und shared/range.ts.
3. ipc/ (alle *.handlers.ts, kanal.ts, registry.ts): Prüfung der Eingaben, Absender, Kanäle
   mit Pfaden, Adressen oder Befehlen.
4. index.ts und services/windows/: webPreferences, loadURL/loadFile, Wächter, Protokolle
   (manual:, media:, jingle:, foto:), PDF-Partition (services/pdf/htmlToPdf.ts).
5. Downloads und Updates: scripts/download-ffmpeg.mjs, fetch-electron-bin.mjs,
   services/appUpdate/, services/ytdlp/, binaryVersion.ts – HTTPS, Prüfsummen, TOCTOU.
6. services/netscan/: bösartige Antworten, exec-Muster.
7. db.ts, store.ts, fsAtomic.ts: SQL, atomares Schreiben, JSON aus fremden Quellen.
8. convert/, ffmpeg/, player/: Argumente aus Dateinamen, spawn mit shell?
9. ATEM, NDI, OSC, NovaStar: Werden Protokolldaten ungeprüft übernommen?
Dazu: die Regeln aus CLAUDE.md (kein spawnSync/statSync im main, Dialoge nur über
fileDialogs.ts, Server nur über createRemoteHost) und eine Liste aller Server mit ihrer
Adresse (0.0.0.0 oder localhost).
```

## 2. Sicherheit und Qualität in Preload, Renderer und PWA

```text
Review von src/preload, src/renderer, src/pwa (nur lesen).
1. Preload: Gibt er mehr frei als die Vertragstabelle? Jedes Ereignis mit Abmelden?
2. XSS: alle dangerouslySetInnerHTML, innerHTML und HTML-Strings (Manuals, Mini-Manual,
   Packliste, Druck der LED-Wall, Steuerseiten im main) gegen esc() aus shared/html.ts;
   Text aus fremden Dateien (PDF, Projektdatei, Import) besonders; target=_blank mit rel?
   eval oder new Function?
3. zustand: persistierte Stores mit debouncedStorage, version, migrate, syncAcrossWindows?
   useDraft für gepufferte Felder?
4. Leistung: große Komponenten ohne memo, Selektoren, Startbildschirm bei Auftragsfortschritt,
   statische Importe in App.tsx.
5. Aufräumen: addEventListener, setInterval, requestAnimationFrame, AudioContext.
6. PWA: kein api, keine Einstellungen, kein Toast in Rechnern; sources.ts vollständig; CSP im
   gebauten index.html.
7. Wettläufe: erster Abruf gegen Ereignisse (Aufträge, useToolActivity), Antworten der
   Einstellungen.
```

## 3. Build, Abhängigkeiten, CI, Leistung

```text
Review von Build, Abhängigkeiten, Skripten, CI und Leistung (nur lesen).
1. package.json und Lockfile: veraltete Pakete, overrides, feste und lose Versionen, audit –
   und die 7-Tage-Regel aus docs/SICHERHEIT.md.
2. electron-builder.yml: asar, Fuses, Signatur, was in den Installer kommt.
3. scripts/*.mjs: Prüfsummen, Abbrüche, Zeitlimits, Proxy, Windows-Pfade.
4. .github/workflows: Schritte, Cache, Doppeltes, audit, Prüfsummen im Release.
5. Build-Konfiguration: Sourcemaps (wirken sie im main überhaupt?), Chunks, tsconfig.
6. Start (main/index.ts), SQLite (WAL, busy_timeout, Indizes), Grenzen der Warteschlange.
7. Bündel: erster Chunk, lazy geladene Werkzeuge, pdfjs-Worker, größte Dateien im Repo.
Wirkung vor Stil.
```

## 4. Bedienung im Show-Betrieb

```text
Review der Bedienung (nur lesen), bewertet nur im Show-Betrieb: Stress, Abstand zur Ausgabe,
Touch, WLAN-Aussetzer. Prüfe am Code: Startbildschirm (Suche, Kategorien, Favoriten),
ToolShell, Field, PanelSection, RunButton (Tastatur, Fokus, zerstörende Aktionen, gesperrte
Knöpfe mit Grund), Ausgabefenster (Touch, zweimal Esc, Kennzeichnung „live“),
Handy-Steuerseiten (Größe der Ziele, Kontrast, Hochformat, gedrückt-Zustand, Verbindung,
doppelter Tipp), Toasts, Fehler und Fortschritt, App-Menü, PWA-Rechner (Tastatur der Felder,
Komma, Kontrast), Tastenkürzel, aria-Beschriftungen, Du-Form. Liefere: Reibungspunkte mit
Datei:Zeile, sortiert nach Nutzen je Aufwand, und die fünf wichtigsten für die Show. Die beiden
Muster und die sieben Regeln aus dem Leitbild in docs/PLAN.md sind der Maßstab.
```
