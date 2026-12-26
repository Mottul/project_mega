# Sicherheit

Zwei Seiten: die Abhängigkeiten (Supply Chain beim Installieren und Bauen) und die laufende App.
Offene Punkte stehen im [Gesamtplan](PLAN.md#s--sicherheit-und-auslieferung).

## Abhängigkeiten (npm / Supply Chain)

Angesichts der npm-Angriffe der letzten Zeit (selbstreplizierende Würmer über gekaperte
Maintainer-Tokens, bösartige Install-Skripte, Typosquatting) ist das Projekt bewusst defensiv
aufgesetzt:

- **`package-lock.json` ist eingecheckt** – mit sha512-Integrity je Paket.
- **Nur drei Laufzeit-Abhängigkeiten:** `better-sqlite3`, `pdfjs-dist` und `atem-connection` (MIT,
  aus dem Sofie-Projekt des NRK, bringt 24 Unterpakete mit) – alle exakt gepinnt und mit Abstand
  nachgezogen (siehe [Updates einspielen](#updates-einspielen)). Alles andere ist
  Build- bzw. Testwerkzeug, etwa `playwright-core` für die E2E-Läufe: eigene Abhängigkeiten hat es
  keine, Browser lädt es nicht, und die Version (1.63.0) war beim Einspielen über eine Woche alt.
- **`.npmrc`:** `ignore-scripts=true` (keine Install-Skripte, siehe [Installation](#installation)),
  `save-exact=true` (neue Pakete werden exakt gepinnt), `engine-strict=true`.
- **Schlanker Install-Baum:** `electron-builder` ist keine Abhängigkeit, sondern wird beim
  Paketieren per `npx` geholt. So bleibt die `node-gyp`/`tar`/`app-builder`-Kette aus `npm ci`
  heraus. Das native Modul `better-sqlite3` bringt seit Version 13 fertige N-API-Binaries im Paket
  mit – ohne Install-Skript, ohne `prebuild-install`, ohne node-gyp. Ebenso `@julusian/freetype2`
  (kommt mit `atem-connection`): Sein Install-Skript läuft wegen `ignore-scripts` nie und wird nicht
  gebraucht, die Binaries liegen im Paket.
- **Externe Programme aus offiziellen Quellen:** ffmpeg (BtbN, evermeet.cx) und die
  Electron-Binary per HTTPS beim Einrichten; die Electron-Binary wird gegen die SHA-256-Summe aus
  `electron/checksums.json` geprüft (kommt mit dem npm-Paket, also über die Integrity der
  Lock-Datei abgesichert). ffmpeg prüft `scripts/download-ffmpeg.mjs` vor dem Auspacken: BtbN
  gegen die `checksums.sha256` desselben Releases, evermeet.cx nur gegen die veröffentlichte Größe
  der versionierten Datei (es gibt dort nur GPG-Signaturen) – das fängt abgebrochene oder
  vertauschte Downloads, kein verändertes Release. yt-dlp lädt die App selbst und vergleicht dabei
  die Prüfsumme des Releases.
- **Prüfsummen der Installer:** Jedes Release enthält `SHA256SUMS.txt` mit den SHA-256-Summen der
  vier Installer (Ablauf „Installer bauen“). Das sichert die Übertragung und Spiegel ab, nicht
  das Release selbst – die Installer sind nicht signiert. Prüfen: [INSTALL.md](INSTALL.md).
- **ffmpeg in der fertigen App** (Windows, Linux; abschaltbar im Video-Konverter): einmal am Tag
  der neueste Build der Reihe 8.1 von BtbN (S10: wegen NVENC mit älteren Treibern), der
  **mindestens 7 Tage alt** ist (dieselbe Regel wie für npm-Pakete;
  bis dahin hat ihn auch die CI getestet). Download nur von
  `github.com/BtbN/FFmpeg-Builds/releases/download/…` – eine veränderte API-Antwort kann keine
  andere Quelle unterschieben –, Prüfung gegen die `checksums.sha256` desselben Releases (sichert
  die Übertragung, nicht das Release selbst), Selbsttest (Encoder, Filter, Probe-Kodierung) und
  Aktivierung erst beim nächsten Start; „Mitgeliefertes verwenden“ sperrt den Build. macOS
  aktualisiert nicht in der App: evermeet.cx liefert nur GPG-Signaturen, keine Prüfsummen. Dort ist
  die Fassung fest (9.0.2 vom September 2026, weil 9.1 beim Umrechnen hängen kann, B59) – spätere
  Korrekturen von FFmpeg kommen am Mac erst, wenn jemand sie im Skript hebt (E6 im Gesamtplan).
- **Neue Version der App** (abschaltbar im App-Menü, ab Werk an): eine Minute nach dem Start und
  danach einmal am Tag eine Anfrage an `github.com/Mottul/project_mega/releases/latest`, ohne
  Daten des Nutzers. Gelesen wird nur die Weiterleitung, und nur ein Tag `vX.Y.Z` dieses
  Repositorys gilt; ist er neuer, dazu höchstens 256 KB Neuigkeiten von `raw.githubusercontent.com`
  (geprüft gelesen, nur als Text gezeigt). Geladen oder ausgeführt wird nichts: „Herunterladen“
  öffnet die Seite des Release im Browser, die Adresse baut der main-Prozess aus dem geprüften
  Tag – weder die Antwort noch der Renderer können eine andere unterschieben
  (`services/appUpdate/appUpdate.ts`, Kern `shared/appUpdate.ts`).

### Installation

```bash
npm ci                  # exakt aus dem Lockfile, prüft die Integrity-Hashes
npm audit signatures    # optional: Registry-Signaturen prüfen
```

**Kein Paket-Skript läuft automatisch** (`.npmrc`: `ignore-scripts=true`). Das blockiert den
häufigsten Angriffsweg, Install-Skripte beliebiger transitiver Abhängigkeiten – und keines unserer
Pakete braucht eines:

- `better-sqlite3` bringt fertige Binaries mit. Sein `binding.gyp` würde bei `npm ci` trotz
  `"gypfile": false` einen node-gyp-Bau auslösen (npm speichert das Feld nicht in der
  Lock-Datei) – ohne C++-Compiler bricht der Install dann ab.
- Die Electron-Binary lädt `scripts/fetch-electron-bin.mjs` in reinem Node und prüft ihre
  Prüfsumme; `npm run dev`, `start` und `e2e` rufen es als ersten Schritt auf (einzeln:
  `npm run electron:bin`). Es umgeht bewusst electrons eigenes `install.js`.
- `esbuild` prüft in seinem Install-Skript nur das Binary; es läuft auch ohne.

Folge: npm führt auch keine `pre`-/`post`-Skripte aus. Was vor einem Befehl passieren soll,
steht deshalb direkt in dessen Skript (`package.json`).

### Updates einspielen

Mit Abstand: nur Versionen, die schon rund eine Woche draußen sind – kompromittierte Releases
fallen meist in den ersten Tagen auf.

```bash
npm install <paket>@<version> --before <Datum vor 7 Tagen>   # direkte Abhängigkeiten
npm audit fix --before <Datum vor 7 Tagen>                    # Unterabhängigkeiten
npm ci                                                        # frisch installieren wie die CI
```

Danach alle Prüfungen (`format:check`, `lint`, `typecheck`, `typecheck:test`, `test`, `build`)
und ein kurzer App-Start. `save-exact` pinnt dabei auf die genaue Version.

**Automatisch:** Dependabot (`.github/dependabot.yml`) öffnet jeden Montag Pull Requests – nach
derselben Regel (`cooldown`: 7 Tage). Patch- und Minor-Updates kommen gesammelt in einem PR,
Hauptversionen einzeln; die großen Umstiege aus dem [Gesamtplan](PLAN.md#u--upgrades) (React, Tailwind,
Vite, TypeScript …) bleiben eigene Vorhaben und kommen nicht als PR. Auch die GitHub Actions der
CI hält Dependabot aktuell. Gemergt wird erst nach grüner CI, von Hand.

**Neustart von Jobs ohne Rechner** (`.github/workflows/ci-neustart.yml`): der einzige Ablauf mit
Schreibrecht an Actions (`actions: write`, dazu `checks: read`). Er läuft über `workflow_run`
immer in der Fassung von `main`, holt nur `scripts/ci-neustart.mjs` von dort und führt keinen
Code aus dem Pull Request aus; er startet nur Jobs neu, deren Meldung „not acquired by Runner“
lautet, in den Abläufen „CI“ und „Installer bauen“. Beim Lauf zu einem Tag folgt danach der Job
„Release“ desselben Laufs, wie bei „Re-run failed jobs“ von Hand – einen Tag setzt er nie.

**Electron-Hauptversionen:** Electron pflegt nur die drei neuesten (etwa alle 8 Wochen eine neue).
Vor dem Umstieg die [Breaking Changes](https://www.electronjs.org/docs/latest/breaking-changes)
durchgehen – beim Schritt 42 → 44 z. B. starten Datei-Dialoge ohne Startpfad im Downloads-Ordner
(deshalb `services/fileDialogs.ts`), und macOS braucht ab 44 mindestens Version 13; ab 45 hat
der Preload in der Sandbox kein `Buffer` und `setImmediate` mehr (unserer braucht beides nicht).
Ein Dependabot-PR für eine Hauptversion wird deshalb erst nach dieser Prüfung gemergt, nicht schon
nach grüner CI (Ablauf im Skill `abhaengigkeiten`).

> **npm 10 und vitest:** Updates von vitest brechen mit „Cannot read properties of null (reading
> 'edgesOut')“ ab – ein npm-Fehler beim Auflösen von vitests optionalen Peer-Abhängigkeiten.
> Abhilfe: `--legacy-peer-deps` anhängen. Die Lock-Datei bleibt gleichwertig, weil im Baum keine
> automatisch installierten Peers stecken; `npm ci` danach prüft das.

### Stand der bekannten Lücken

Prüfen mit `npm audit` (alles) bzw. `npm audit --omit=dev` (nur Laufzeit-Abhängigkeiten – Electron
selbst zählt dort nicht mit, obwohl es die Laufzeit der App ist).

**Stand 25. Dezember 2026** – vor 0.3.0: Electron 45.8.2 (Chromium 156.0.8078.159, Node 24.24.0),
`pdfjs-dist` 6.5.438, `react-router-dom` 7.18.7 und ESLint 10.17.0:

- `npm audit` und `npm audit --omit=dev`: **keine Lücken**. Zuletzt behoben: `semver`
  ([GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)) und
  `postcss-selector-parser`
  ([GHSA-67xj-gfww-g738](https://github.com/advisories/GHSA-67xj-gfww-g738)), beides nur Bauwerkzeuge;
  die gebaute App blieb dabei Datei für Datei gleich.
- Meldet `npm ci` am Ende wieder welche: nie `npm audit fix --force` – das stufte im November ESLint
  auf 9.39.5 zurück. Ohne `--force` und mit Abstand geht es so:
  `npm audit fix --before <Datum vor 7 Tagen>`.
- Electron 45.8.0 holt Korrekturen aus Chromium, V8, ANGLE, Dawn, PDFium und Skia nach, 45.8.1 und
  45.8.2 heben nur Chromium an.
- Electron 45 enthält die Sperre der kompromittierten eMudhra-Zwischenzertifikate
  ([GHSA-jr5w-w6x2-84p9](https://github.com/advisories/GHSA-jr5w-w6x2-84p9), ab 45.0.0-beta.6
  bzw. 44.9.1) – vorher hätte ein Angreifer im selben Netz mit einem solchen Zertifikat einen
  HTTPS-Server der App vortäuschen können (ffmpeg-/yt-dlp-Aktualisierung).
- Von den Chromium-/V8-Korrekturen, die 44.9.3 nachgerüstet hatte, stecken 63 von 67 in 45.0.0
  (als eigener Patch oder schon in Chromium 156). Vier sind in keiner 45er-Version nachweisbar
  (geprüft bis 45.2.1): Service Worker, iframes (Top-Layer), `content-visibility` und
  PDFium-Formulare. Die App nutzt nichts davon – ihre Fenster zeigen nur die eigene Seite, ohne
  Service Worker und iframes, PDFs liest sie mit pdfjs statt dem PDF-Plugin von Chromium.

## Die App

- **Abgeschottete Fenster:** `sandbox`, `contextIsolation`, `nodeIntegration: false` und keine
  Webviews in allen Fenstern mit App-Seite (Haupt-, Werkzeug-, Ausgabe- und NDI-Fenster, eine
  Quelle: `secureWebPreferences` in `services/windows/appWindows.ts`). Der Preload gibt nur die
  Methoden des IPC-Vertrags frei, nie rohes `ipcRenderer` oder einen allgemeinen Kanal-Aufruf. Das unsichtbare Fenster für den PDF-Export
  (`services/pdf/htmlToPdf.ts`) hat keinen Preload und kein JavaScript und eine eigene, flüchtige
  Partition, die nur Dateien aus dem eigenen Temp-Ordner lädt: Bilder von Servern oder
  UNC-Freigaben (`file://server/…`, unter Windows mit Anmeldeversuch) aus einer fremden
  Projektdatei werden nie angefragt (`e2e/pdf.mjs`). Die fertige App lädt nie eine Seite aus
  `ELECTRON_RENDERER_URL`, beim Entwickeln nur einen lokalen Vite-Server.
- **Fenster-Wächter für alle Fenster** (`services/windows/windowGuards.ts`, über `web-contents-created`,
  auch für künftige): keine neuen Fenster (`window.open` gesperrt), keine Navigation weg von der
  App-Seite – so bekommt nie eine fremde Seite die App-API –, keine Webviews. Externe Links gehen
  an den Standardbrowser, und zwar nur http(s). Browser-Berechtigungen nur für die App-Seite und
  nur Vollbild, Schreiben in die Zwischenablage und die Wahl des Audio-Ausgabegeräts. Das
  Mikrofon nur der RTA: nur auf seiner Route (`#/tool/rta`), nur Ton – jede andere Seite und
  jedes andere Fenster bekommt es nie, auch nicht als Abfrage (sonst sähe sie die Namen aller
  Mikrofone). Kamera, Standort, Benachrichtigungen usw. nie. Regeln rein und getestet in
  `windowPolicy.ts`, in der echten App per E2E `security` und `rta` (dieser ohne
  `--use-fake-ui-for-media-stream`, das die Regel umginge). Die Regeln werfen nie: Vor Oktober
  2026 warf `isAppPage` bei kaputter %-Kodierung (`file:///C:/x%E0.html`), und der Wächter ließ die
  Navigation samt App-API durch – jetzt per Unit- und E2E-Test abgedeckt.
- **ATEM-Steuerung:** Ein Mischer prüft keine Anmeldung, wer ihn im Netz erreicht, kann schalten.
  Die App ändert daran nichts, sie öffnet dafür aber keinen Dienst: Sie baut nur eine ausgehende
  UDP-Verbindung auf, im eigenen Thread. Adresse und Befehle prüft der Hauptprozess, auch die aus dem
  eigenen Fenster: Durch kommen nur bekannte Befehle mit vorhandener M/E, vorhandener Quelle und
  Werten in den Grenzen des Geräts (`atemCommand`, `src/shared/atem.ts`). Eine Fernsteuerung vom
  Handy gibt es erst nach dem PIN aus dem [Gesamtplan](PLAN.md#s--sicherheit-und-auslieferung)
  (Paket S1).
- **Shell-Aufrufe:** „Ordner öffnen“ (`shell.openPath` startet Dateien mit ihrem Programm) nur
  für vorhandene lokale Ordner; „Im Ordner zeigen“ nur mit absolutem Pfad (Netzwerkpfade erlaubt,
  es startet nichts). Der Show-Check öffnet Systemeinstellungen nur aus einer festen Liste
  (`ms-settings:` bzw. `x-apple.systempreferences:` in `services/showcheck/pruefen.ts`); der
  Renderer nennt nur den Namen der Seite, nie eine Adresse. Gelesen wird über PowerShell mit
  festem Skript und Zeitlimit, ohne Eingaben aus dem Renderer. „Über“ (Einstellungs-Dialog) zeigt
  Protokoll und Datenordner über eigene Kanäle ohne Pfad vom Renderer (`api.ueber`).
- **Diagnosepaket** (`services/ueber/ueber.ts`): nur auf Knopfdruck, gespeichert über den
  Speichern-Dialog, nie gesendet. Darin die Einstellungen ohne Pfade, Adressen, Mail, IP,
  Geheimnisse (Schlüssel mit pin/pass/token/key), Firmenprofil und Online-Ablage
  (`schwaerzeEinstellungen` in `shared/ueber.ts`, getestet) und die letzten 2 MB des Protokolls
  mit „~“ statt Benutzerordner – Pfade außerhalb davon (Netzlaufwerke, andere Laufwerke) können im
  Protokoll stehen bleiben.
- **Eigene Protokolle** für Handbücher, Player-Medien, Jingles und Fotos der Projektdateien
  (`manual:`, `media:`, `jingle:`, `foto:`) liefern nur Dateien aus den App-Ablagen – der
  Renderer braucht keinen `file://`-Zugriff. `foto://bild/<hash>` nimmt nur 64 Hex-Zeichen und
  liest nur aus `userData/Projektfotos`.
  `media://vgen/…` liefert nur Vorschaubilder (`vgen-cache/thumbs`, nur `.jpg`) und gerechnete
  Vorschauen (`vgen-cache/previews`, nur `p_<hex>.mp4`) des Video-Generators, jeweils mit sicheren
  Namen. Quelldateien für dessen Live-Vorschau (Videos, GIFs, Musik) gibt es nur über
  `media://vgen/src/<zeichen>/…`: Der main-Prozess vergibt je Datei ein zufälliges 128-bit-Zeichen,
  das nur bis zum Beenden gilt – nur für absolute Pfade ohne Protokolle mit Medien-Endung, die es
  gibt; ein erfundenes Zeichen liefert nichts. Projekte des Video-Generators prüft der main-Prozess Feld für
  Feld, bevor sie an ffmpeg gehen: erlaubte Werte, Grenzen, nur absolute Pfade ohne Protokolle
  (ffmpeg öffnet sonst auch `concat:`, `http:` …), die Zieldatei darf keine Quelle sein.
- **Projektdateien** (`.mottul`) kommen von Kollegen oder per Mail und gelten als fremde Eingabe.
  Gelesen wird nur in den Speicher, nie auf die Platte entpackt: eigener ZIP-Leser mit harten
  Grenzen (Methode nur Speichern/Deflate, keine Verschlüsselung, Namen ohne `..`/absolute Pfade,
  Größe je Eintrag und gesamt, Zahl der Einträge, CRC-Prüfung – gegen ZIP-Bomben und Zip-Slip),
  der Inhalt Feld für Feld geprüft (`sanitize…` je Werkzeug). Ein kaputter Teil macht die ganze
  Datei ungültig, statt beim Speichern still verloren zu gehen. **Geschrieben** wird nur in
  `.mottul`-Pfade aus einem Dialog oder einer in dieser Sitzung geöffneten Datei; aus „Zuletzt
  geöffnet“ (nach einem Neustart) nur, wenn dort schon eine gültige Projektdatei liegt – der
  Renderer kann so keinen beliebigen Pfad beschreiben. Atomar (Nachbardatei, dann umbenennen), mit
  Warteschlange je Datei und einer Sicherung des vorigen Stands unter `userData/Sicherungen`; neue
  Dateien nur exklusiv (nie über eine, die inzwischen jemand angelegt hat), und nur, was sich mit
  denselben Grenzen wieder öffnen lässt. Ein Lesefehler (Netzlaufwerk hakt) gilt nie als „Datei
  fehlt“. Schlüssel aus der Datei werden nur als eigene Eigenschaften nachgeschlagen
  (`Object.hasOwn`), nie über den Prototyp. **Fotos** aus einer Datei übernimmt die App beim
  Öffnen nur, wenn ihr Inhalt zu ihrem sha256 passt – eine präparierte Datei kann so kein Foto
  einer anderen Planung ersetzen. Eingefügte Fotos werden neu kodiert; dabei fallen EXIF-Daten
  wie GPS-Koordinaten des Aufbauorts weg, bevor die Datei an Kunden geht. Andere Abschnitte
  derselben Datei liest ein Werkzeug nur über `projects.peek` (nur `.mottul`, ohne Freigabe zum
  Schreiben).
- **Handy-Fassung und Online-Ablage (Mini-Manual):** Die HTML-Datei lädt nichts nach (Fotos als
  `data:`-URLs, die main aus der eigenen Ablage über den geprüften Hash einsetzt) und enthält nur
  unser eigenes kleines Skript; alle Texte sind escaped wie im PDF. **Online nie Zugangsdaten** –
  das Kapitel fällt weg, höchstens Stufe Betreuung –, `noindex` im Kopf. main schreibt nur in den
  Ordner der Online-Ablage (Einstellung, im Ordner-Dialog gewählt, mit Zeitlimit geprüft) und
  dort nur `<Ordner>/index.html` mit einem Namen, den main selbst erzeugt hat (`[a-z0-9-]`, kein
  Weg nach oben); die Adresse nur `https` ohne Abfrage. Der Ordnername ist nicht erratbar
  (40 Bit Zufall) – geheim ist die Seite trotzdem nicht: Wer die Kurzkarte sieht, kann sie öffnen.
- **Anleitungen (Mini-Manual):** Alle Texte aus der Datei werden zuerst escaped, erst dann wird
  das kleine Auszeichnungs-Subset umgesetzt; Links nur `https:`, `tel:`, `mailto:`; die
  Akzentfarbe kommt nur als geprüftes Hex ins CSS. **Zugangsdaten stehen im Klartext** in der
  Projektdatei – wer die Datei hat, kennt sie. Im PDF ab Werk „wird separat übergeben“, die
  Stufe Bedienung zeigt sie nie. **Eigene Bausteine** liegen als JSON unter
  `userData/Bausteine`; der Dateiname ist immer die geprüfte Kennung, nie ein Name vom Renderer,
  und den Inhalt prüft das Werkzeug vor dem Einfügen. Eine **Bausteine-Datei zum Import** ist
  fremde Eingabe: nur über den Öffnen-Dialog des main (höchstens 50 Dateien, je 20 MB), Kopf
  `mottulbox`/`bausteine` mit bekannter Version, höchstens 500 Bausteine, jeder einzeln geprüft
  (Kennung, Art, Längen) und erst dann geschrieben; vorhandene werden nur durch eine höhere
  Version ersetzt.
- **Kein `eval`, keine Inline-Skripte im Renderer:** Die Content-Security-Policy verbietet
  `unsafe-eval`; pdfjs 6 kommt ohne eval aus – präparierte PDFs können darüber keinen Code
  ausführen. `'unsafe-inline'` für Skripte braucht nur der Vite-Dev-Server (React-Refresh); im
  Build von App und Rechner-PWA streichen es die Build-Plugins (`src/shared/csp.ts`, der Build
  bricht ab, wenn die CSP in einer index.html fehlt), und die CI prüft die gebauten Dateien
  (`npm run check:csp`). Eingeschleustes HTML könnte so kein Skript mehr starten.
- **Text aus fremden Dateien, der als HTML erscheint:** Die Suchtreffer der Handbücher kommen aus
  dem Text fremder PDFs und werden als HTML mit Markierung gezeigt. Bis Dezember 2026 lief dieser
  Text ungefiltert in die Oberfläche, mit Zugriff auf die ganze App-API. Heute markiert die
  Volltextsuche mit Steuerzeichen, die im PDF-Text nie vorkommen (`pdfText.ts` entfernt sie beim
  Einlesen), der Treffer wird erst escapt und dann markiert (`manuals/snippet.ts`, Test mit
  `<img onerror>`).
- **Fernsteuerungen** sind standardmäßig aus, im lokalen Netz erreichbar und ohne Passwort – in
  fremden Netzen nur bei Bedarf einschalten. Befehle vom Handy werden Feld für Feld geprüft (nur
  bekannte Befehle, Werte begrenzt; das Idle-Bild bleibt dem Rechner vorbehalten), Nutzertexte in
  den Steuerseiten escaped. Wirft ein Handler (etwa bei kaputter %-Kodierung in einer
  Medien-Adresse), antwortet der Server mit einem Fehler und läuft weiter (`safeHandler` in
  `remoteHttp.ts`), statt die Anfrage hängen zu lassen.
- **Aus heißt aus:** Ohne Passwort ist das Ausschalten der einzige Riegel. Es beendet deshalb auch
  Verbindungen, auf denen gerade etwas läuft oder die der Browser in Reserve hält – bis Dezember
  2026 ließ sich darüber weiter steuern, während die App „aus“ zeigte. Einzige Ausnahme ist eine
  Datei, die ein Handy gerade hochlädt: Sie kommt noch an, danach geht auch über diese Verbindung
  nichts mehr (`stop()` und `zuEndeLassen()` in `remoteHttp.ts`, getestet, auch in der echten App).
- **Fernsteuerung nur für Geräte im Netz, nicht für Websites:** „Wer im selben Netz ist, kann
  steuern“ galt vor November 2026 auch für jede Website, die auf einem Gerät in diesem Netz offen
  war – ihr Browser steht ja im Netz. Jede Anfrage läuft deshalb zuerst durch einen Wächter
  (`nurEigeneHerkunft` in `remoteHttp.ts`, Regeln rein und getestet in `remoteHerkunft.ts`, in
  der echten App per E2E `haertung`), eine Stelle für alle Fernsteuer-Server und die
  Fernsteuer-App:
  - Nennt der Browser als Herkunft (`Origin`) eine andere Adresse als die angesprochene (`Host`),
    kommt die Anfrage von einer fremden Seite: 403, bevor ein Befehl gelesen oder ein Upload
    angenommen wird. Die eigenen Steuerseiten liefert der Server selbst aus, bei ihnen stimmen
    beide überein. Programme ohne Browser (Companion, curl, Skripte) schicken kein `Origin` und
    steuern wie bisher. Zustand ändern dürfen nur POST-Routen – ein GET trägt kein `Origin`.
  - Spricht die Anfrage den Rechner unter einem Namen an, unter dem er im eigenen Netz nicht
    erreichbar ist (DNS-Rebinding: Der Name einer fremden Seite zeigt nach dem Laden auf den
    Rechner), wird auch das Lesen abgewiesen. Durch gehen IP-Adressen (so steht es im QR-Code),
    `localhost`, einfache Namen ohne Punkt, `.local` und der eigene Rechnername mit jeder Endung
    (`regie-pc.fritz.box`). **Grenze:** Wer den Rechnernamen kennt, kann einen passenden Namen
    anlegen – das hält Seiten auf, die blind suchen, keinen gezielten Angriff. Dagegen und gegen
    Fremde im selben Netz hilft erst die PIN aus dem
    [Gesamtplan](PLAN.md#s--sicherheit-und-auslieferung) (Paket S1).
- **Uploads vom Handy** (Video-Player): höchstens 8 GB je Datei, danach müssen 2 GB frei bleiben –
  geprüft vorab und beim Schreiben, denn die Größenangabe kann fehlen oder falsch sein.
  Abgebrochene oder abgewiesene Uploads hinterlassen keine Dateien. Bis alles da ist, trägt die Datei
  einen vorläufigen Namen (`.unfertig`); wird die App mittendrin beendet, räumt der nächste Start sie
  weg. Ein fertiges Original geht mit dem letzten Medium, das daraus entstand
  (`player/mediaLibrary.ts`). Nennt keines es, löscht es der Start, sobald es älter als 30 Tage ist –
  nur Ordner, die wie ein Upload heißen (UUID), und nie, wenn `library.db` hier einmal defekt war: Die
  neue kennt die alten Medien nicht. Originale am Rechner fasst die App nie an.
  Der Dateiname kommt vom Handy: ohne Pfadanteile, ohne Punkte und Leerzeichen am Ende,
  Windows-Gerätenamen (`CON`, `NUL`, `COM1` … auch als
  `con.x.mp4`) bekommen einen Unterstrich davor (`player/uploadName.ts`).
- **Halb geschickte Anfragen enden:** Eine Anfrage an die Fernsteuerung muss nach fünf Minuten ganz
  da sein, ihre Kopfzeilen schon nach ein bis anderthalb, sonst trennt der Rechner die Verbindung. Nur
  ein Upload darf länger dauern, solange etwas ankommt; nach einer Minute Stille endet auch er, selbst
  wenn die Fernsteuerung inzwischen aus ist (`remote/remoteHttp.ts`, getestet).
- **Gespeicherte Namen:** Was über `media:`, `jingle:`, die Fernsteuerung oder den
  Video-Generator auf eine Ablage der App zeigt, muss ein schlichter Name sein, den die App
  vergeben haben kann – `.` und `..` nicht (vorher lieferte `media://..` den Benutzerordner).
  Eine Prüfung für alle: `istGespeicherterName` in `shared/dateiname.ts`.
- **Stream fürs Heimnetz** (Timer, Player): läuft hinter demselben Herkunfts-Wächter wie die
  Fernsteuerungen, ohne `Access-Control-Allow-Origin`, und weist `Sec-Fetch-Site: cross-site` ab –
  eine fremde Seite kann ihn nicht als `<video>` einbetten. VLC und andere Player schicken beides
  nicht und bekommen den Strom (`stream/streamHttp.ts`, getestet).
- **OSC-Rückmeldungen** aus dem Netz sind fremde Eingabe: je Paket höchstens 64 Meldungen, Adresse
  bis 255 und Text bis 1024 Zeichen (`oscCodec.ts`), und höchstens 200 Meldungen je Sekunde an die
  Fenster, eine Logzeile je Flutwelle (`osc/feedbackDrossel.ts`) – ein Gerät, das den Port flutet,
  friert die Oberfläche nicht ein.
- **yt-dlp-Aufrufe** nehmen nur http(s)-Adressen an, und die Adresse steht immer hinter `--`: eine
  Eingabe, die mit „-“ beginnt, wird nie als Option gelesen.
- **Cookies für yt-dlp** (Anmeldung, aus): Die App liest, speichert und überträgt keine Cookies.
  Sie gibt yt-dlp nur den Browsernamen (feste Liste) oder den Pfad einer vom Nutzer gewählten
  cookies.txt (absolut, muss existieren) mit; die Einstellung liest der main bei jedem Aufruf aus
  settings.json, nie aus der Anfrage des Renderers. yt-dlp schreibt eine cookies.txt beim Laden
  aktualisiert zurück.
- **JavaScript-Laufzeit für yt-dlp:** Für YouTubes Prüfaufgaben startet yt-dlp die App selbst als
  Node (`--js-runtimes node:<App>`, Umgebung `ELECTRON_RUN_AS_NODE=1` nur für den yt-dlp-Prozess;
  App-Code und Fenster laufen dabei nicht). yt-dlp startet sie mit `--permission` (Node-Rechtemodell:
  kein Dateisystem, keine Kindprozesse) und gibt das Lösungsskript über stdin; es stammt aus dem
  yt-dlp-Paket selbst, die App lädt keine Skripte nach (kein `--remote-components`). Voraussetzung:
  die Electron-Fuse `RunAsNode` bleibt an.
- **Kundenansicht ab dem ersten Bild:** Das Hauptfenster lädt gleich das gesperrte Werkzeug
  (`kioskRoute` in `src/shared/toolWindows.ts`, die Kennung aus settings.json wird geprüft). Der
  Startbildschirm ist beim Start nicht zu sehen und nicht anklickbar.
- **Kein Programm-Menü, keine DevTools in der Kundenansicht:** Electrons Standardmenü ist
  entfernt (macOS: nur „Beenden“ und „Bearbeiten“). Seine Tastenkürzel galten auch unsichtbar –
  über „View“ kam man in der Kundenansicht an Neuladen und DevTools und damit an jede
  Einstellung. F12 und Strg+Shift+I öffnen die DevTools weiter zur Diagnose, aber nicht, solange
  die Kundenansicht gilt (`opensDevTools` in `windowPolicy.ts`). Die Kundenansicht bleibt eine
  Bediensperre, keine Sicherheitsgrenze: Wer am Rechner sitzt, kann die App beenden.
- **Eine Instanz je Benutzerordner** (`requestSingleInstanceLock` in `main/index.ts`): Ein zweiter
  Start beendet sich, bevor er Einstellungen oder Datenbank anfasst, und holt das Fenster der
  laufenden App nach vorn. Vorher hielten zwei Prozesse `settings.json` je im eigenen
  Zwischenspeicher und überschrieben einander.
- **Robust bei Fehlern:** Fehlergrenze je Werkzeug, globale Fehler-Handler mit Debug-Log und
  Wiederherstellung korrupter `settings.json`/`library.db` (Kopie sichern, neu anlegen, melden).
  Korrupt ist die Datenbank nur, wenn SQLite es so meldet (`SQLITE_CORRUPT`, `SQLITE_NOTADB`): Ist sie
  gerade gesperrt, schreibgeschützt oder die Platte voll, bleibt sie, und der nächste Zugriff versucht
  es wieder (`services/db.ts`, getestet).
