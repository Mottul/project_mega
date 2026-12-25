---
name: konvertierungs-kern
description: Den gemeinsamen Mottulbox-Konvertierungs-Kern erweitern – neue Korrektur, neues Format oder Encoder, Lautheit, ffmpeg-Argumente (Video-Konverter, Player-Import, Testbild-Export, später Video-Generator). Verwenden, bevor an convertPlan.ts, args.ts, encoders.ts oder der Warteschlange gearbeitet wird.
---

# Konvertierungs-Kern erweitern

Ein Kern für alle: Analyse per `probeMediaInfo` (Cache, `main/services/ffmpeg/mediaInfo.ts`, Parser
rein in `mediaInfoParse.ts`), **alle Entscheidungen in `src/shared/convertPlan.ts`**
(`planConversion`, rein, getestet, auch Vorschau im Renderer), Argumente/Runner in
`src/main/services/convert/`, Warteschlange und Auftragslisten in `src/main/services/jobs/`. Neue Korrekturen und Formate **dort** einbauen, nicht je Werkzeug.

| Aufgabe | Ort |
|---|---|
| Was passiert mit einer Quelle (Drehung, Deinterlace, HDR→SDR, Bildrate, Größe, Alpha) | `shared/convertPlan.ts` (`planConversion`, `fitFilters`) + `convertPlan.test.ts` |
| ffmpeg-Argumente je Format | `convert/args.ts` (`buildConvertArgs`), Tests in `convert/convert.test.ts` |
| Encoder (GPU/CPU), Probelauf, Rückfall | `convert/encoders.ts` (`resolveConverterEncoder`, `resolveEncoder(modus)` für Player-Import und Stream – `encoderWahl(modus)` liefert dazu den Grund fürs Protokoll, `encoderGrund` in `shared/encoderChoice.ts` –, `encodeWithFallback`), Wahl in `shared/encoderChoice.ts`. Die Stellung ist EINE für die ganze App: `settings.encoder` (`'auto' \| 'cpu'`, Dialog unter „Programme“) – kein Encoder-Feld je Werkzeug; alte Felder `player.encoder`/`converter.encoder` übernimmt `encoderAusAlterFassung` beim Lesen der Einstellungen |
| Grund eines gescheiterten Probelaufs | rein in `convert/probelaufGrund.ts` (Tests mit echter ffmpeg-Ausgabe): ins Protokoll; `driverTooOld` (zu alter NVIDIA-Treiber, Version per nvidia-smi) zeigen auch der Dialog „Programme“ (`EncoderSettings.tsx`, `PlayerEncoderStatus.unusable`) und der Show-Check – dass eine Karte fehlt, nur das Protokoll |
| Welcher ffmpeg-Build | Release-Reihe `FFMPEG_REIHE` (8.1) von BtbN in `ffmpeg/ffmpegUpdatePlan.ts` – Skript `scripts/download-ffmpeg.mjs` und Aktualisierung in der App gleich (`ffmpegUpdatePlan.test.ts` vergleicht die Adressen); nicht master (S10, unten Punkt 4). Am Mac eine feste Fassung von evermeet (9.0.2; 9.1 hängt beim Kodieren nach AAC, B59) – Neues also auch dort messen, die Mac-CI führt die Labortests aus |
| Fähigkeiten des gebündelten ffmpeg (Filter, Encoder) | `convert/capabilities.ts` |
| Lautheit (EBU R128, zweistufig) | `shared/loudness.ts` (rein) + `convert/loudness.ts` (`measureLoudness`), Ergebnis als `loudness` an `buildConvertArgs` |
| ffmpeg ausführen | **immer** `runFfmpeg()` (Fortschritt aus `-progress`, Abbruch per `AbortSignal`, Fehlertext); Pfade nur über `ffmpegBinPath()` – es liefert den in der App aktualisierten Build (`ffmpeg/ffmpegUpdate.ts`, gilt ab dem nächsten Start), sonst den mitgelieferten |
| Warteschlange | `jobs/queue.ts` (Spuren `player`/`converter`/`download`, Grenze `setLimit`, Ausschluss gleicher Quellen; solange eine Ausgabe läuft, je rechnender Spur nur einer – Rückruf `setEinzeln`, `anstossen` beim Wechsel; senden zwei Werkzeuge, hält sie neue ganz zurück – Rückruf `setHalten`, Grund je Auftrag über `onHalt`, `trotzdem(id)`, Takt `HALTE_TAKT_MS`, solange etwas wartet) |
| Zwei Streams (ST10) | `auftragWartet` in `convert/auftragsPrioritaet.ts`: Player und Stage-Timer senden zugleich (Stream oder NDI; beides in EINEM Werkzeug zählt einmal – eine Erfassung, eine Kopie). `JobList` trägt den Grund in `wartet` (Zeile und Protokoll „wartet: …“/„wartet nicht mehr: …“) und hat `startNow`; IPC `startNow` je Liste (Player: `convertStartNow`), Knopf `components/TrotzdemJetzt.tsx`. Downloads warten nie. Die Lage ändert sich ohne Anstoß (NDI, Stream endet) – darum der Takt der Schlange |
| Aufträge während einer Ausgabe (ST9) | Lage rein in `convert/auftragsPrioritaet.ts` (aus `LaufendStand`: Stream, NDI, Ausgabefenster), angewandt in `runFfmpeg.ts`: niedrige Priorität für alle laufenden (Abgleich im Sekundentakt und bei Start/Stopp eines Streams), `mitWenigThreads` (Decoder je `-i`, Filter einzeln, Encoder vor der Ausgabe) für jeden, der dann beginnt. Verdrahtet in `main/index.ts` per Rückruf – kein Import aus `beenden/` (Kreis). Neue Ausgabe = Eintrag in `LaufendStand`, dann gilt es von selbst |
| Auftragsliste | von `JobList` erben (`jobs/jobList.ts`): `add(job, spec, key?)`, nur `run(job, spec, signal)` schreiben, Fehler an `fail()`, Aufräumen nach Abbruch in `onCanceled`; Muster `convert/converterJobs.ts` |
| Was ein Auftrag gerade tut (B55) | `shared/auftragsSchritt.ts`: `schritt` am Auftrag (prüfen, messen, umrechnen, ton, kopieren, vorschaubild), `progress` gilt **im Schritt**. Das Wort bildet `auftragsZustand`, ob der Balken durchläuft, sagt `fortschrittUnbekannt`, was zu einem Plan gehört, `rechenSchritt(plan)` – gleich in Import-Liste, Video-Konverter und auf der Handy-Seite, nie je Werkzeug. `convert/auftragsSchritte.test.ts` schreibt den Verlauf beider Auftragslisten mit |
| Bild behalten, nur den Ton rechnen (B57) | `ConvertOptions.keepVideo`: `planConversion` übernimmt jedes Bild Bit für Bit (H.264, H.265, VP9, AV1; keine Filter, Maße der Quelle), der Ton wird AAC. Ohne die Option gilt das Übernehmen nur für passendes H.264. Nutzer: Import mit „Unverändert“ (`audioOnlyOptions` in `player/playerPlan.ts`) |
| Labor Player-Import | `convert/player.lab.test.ts` (ffmpeg nur über `laborLauf`: beendet ein hängendes nach 60 s und nennt den Befehl): Quellen per lavfi durch Plan und Argumente des Imports, je Encoder, den der Rechner hat (CPU und GPU); prüft Pixel im Ergebnis (Blur-Rand ohne Grün) und dass ein Video aus dem Konverter (Laptop-Playout) nur umverpackt wird; „nur der Ton“ (B57) mit H.264, H.265, VP9 und AV1: Prüfsumme der Videospur gleich (`-map 0:v:0 -c copy -f md5 -`), Drehung, Seitenverhältnis und fourcc wie vorher, der Ton beginnt und endet auf 10 ms an derselben Stelle |
| Video-Generator | Zeitachse, Ken Burns, Filter, Bildliste (auch Ausschnitte), Ton-Graph, Musik, Absenken rein in `shared/videoGenPlan.ts` (+ Labortest `convert/videoGen.lab.test.ts` mit echtem ffmpeg); gemeinsame Schritte `convert/videoGenRender.ts`, Rechenlauf `convert/videoGenJobs.ts`, „Vorschau rechnen“ `convert/videoGenPreview.ts` |

## Vorgehen

1. **Plan zuerst:** Entscheidung in `planConversion` (mit `steps`/`issues` für die Vorschau im
   Renderer), dazu einen Test in `convertPlan.test.ts`. Testdaten mit der Fabrik
   `renderer/src/tools/media-info/testFactory.ts` (`mediaInfo`, `videoTrack`, `audioTrack`).
2. **Argumente danach:** nur umsetzen, was der Plan beschlossen hat; Test in `convert.test.ts`.
3. **Neue Quelle von Wissen** (z. B. ein ffprobe-Feld) im Parser ergänzen (`mediaInfoParse.ts`)
   und mit echter ffprobe-Ausgabe als Fixture testen (`__fixtures__/`). Beispiel: die
   EXIF-Drehung von Fotos steckt nur in den Frame-Seitendaten (`3x3 displaymatrix`).
   **Was der Player ohne Umrechnen spielt, ist gemessen, nicht nachgeschlagen** (`DIRECT_AUDIO` und
   `directPlayProblem` in `player/playerPlan.ts`, B57, Electron 45): Zu hören sind AAC, MP3, Opus, FLAC,
   Vorbis und das PCM der Kameras, auch mit acht Kanälen und 96 kHz. Stumm bleiben AC-3, E-AC-3, DTS, Apple
   Lossless, MP2, WMA, ADPCM und seltene PCM-Arten – **ohne Fehler, das Bild läuft weiter**. Ein Format
   kommt erst dazu, wenn sein Ton gemessen ist: Datei je Format per lavfi, `<video>` in einem
   unsichtbaren, stummen Fenster, Analysator dahinter; dazu nach einem Sprung und in der Schleife.
4. **GPU-/Schnell-Encoder nur nach Probelauf**; Aufträge über `encodeWithFallback()` (scheitert
   die GPU, einmal CPU). Halbfertige Ausgabedatei bei Fehler löschen. **Pixelformat des Encoders
   (Quick Sync: nv12) erst ganz am Ende**, nach dem geplanten planaren Format: Sonst handeln Filter
   wie `overlay` schon nv12 aus – ffmpegs overlay lässt dabei den Farbanteil rechts leer, der
   Blur-Rand wurde grün (Oktober 2026). Neue Filterketten mit GPU-Encodern im Labor prüfen.
   **Allgemeine Encoder-Optionen immer mit `:v`** (`-global_quality:v`, `-level:v`, `-maxrate:v`,
   `-bufsize:v`, `-g:v`): Ohne gelten sie auch für den Ton – `global_quality` schaltete den
   AAC-Encoder auf Qualitätsstufen, mit Quick Sync kamen 37–79 statt 192 kbit/s heraus. Der
   Unit-Test in `encoders.test.ts` verbietet sie ohne `:v`, der Labortest misst die Ton-Bitrate.
   Auf echter Hardware abgenommen ist bisher nur Quick Sync (Windows-Laptop, 6. Dezember 2026).
   NVENC: Der master-Build von BtbN (und die Reihe 9.x) ist mit den NVENC-Headern 13.1 gebaut und
   verlangt einen Treiber ab 610 – auf demselben Laptop (Quadro P1000, Treiber 582.78; Pascal
   bekommt nach der Reihe 580 keine Treiber mehr) scheiterte jeder Probelauf. Seit S10
   (18. Dezember 2026) kommt ffmpeg aus der Reihe 8.1 (Header 13.0, Treiber ab 570): Dort laufen
   `h264_nvenc` und `hevc_nvenc`, auch der Labortest des Player-Imports. **Eine neuere Reihe erst
   nehmen**, wenn BtbN sie wieder mit 13.0 baut (`scripts.d/50-ffnvcodec.sh`, Bedingung über
   `FFVER`; Mindest-Treiber im README von `nv-codec-headers` am dort genannten Commit) – Ablauf im
   Skill `abhaengigkeiten`. Den Grund eines Fehlschlags schreibt der Probelauf ins Protokoll; von
   Hand: `ffmpeg -v error -f lavfi -i testsrc2 -t 1 -c:v h264_nvenc -f null -`. AMF und
   VideoToolbox kennt nur die CI.
5. **Ändert sich das Ergebnis für schon importierte Medien?** Dann die Variante im
   Bibliotheks-Schlüssel erhöhen (`convVariant` in `player/convertManager.ts`), sonst halten
   Import und „Neu einbacken“ das alte Medium für aktuell.
6. **Wirkt die Änderung auf Player-Import und Konverter?** Beide prüfen (Bibliothek-Dedup-Schlüssel
   `convKeyFor` in `player/mediaLibrary.ts` beachten: Änderungen am Ergebnis brauchen ggf. eine
   neue Variante im Schlüssel).
7. **Parallelität:** Sperren müssen dieselbe Identität nutzen wie die Deduplizierung; Ausschluss
   gleicher Quellen gehört in die Warteschlange, nicht in einen belegten Slot (siehe
   `/review-checkliste`). Ein Auftrag, der neben einer Ausgabe rechnet, weicht NICHT auf einen
   anderen Encoder aus: Gemessen (ST9) bremsten CPU und Speicher, nicht die GPU – Quick Sync oder
   libx264 für den Import machten es schlechter. Neue Argumente vertragen `mitWenigThreads`: das
   letzte Argument ist die Ausgabe, jedes `-i` ein Eingang.
8. Abschluss: `/abschluss-check`; Doku in `docs/WERKZEUGE.md` (Video-Konverter/Player).
