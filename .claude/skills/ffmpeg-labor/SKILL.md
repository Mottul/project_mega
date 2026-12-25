---
name: ffmpeg-labor
description: ffmpeg-Verfahren vor dem Einbau messen statt raten – Testmedien per lavfi, Bild- und Samplezahl, Stückgrenzen, Ruckeln, Zeit und Spitzenspeicher. Verwenden bei neuen Filterketten, Übergängen, Ken Burns, Montage oder Audio-Verarbeitung (Video-Generator, Konvertierungs-Kern).
---

# ffmpeg-Labor

Die Pläne in `docs/PLAN-VIDEO-GENERATOR.md` stammen aus Messungen am gebündelten ffmpeg
(`resources/ffmpeg/<os>/`, `npm run ff:fetch`) – dort stehen die geprüften Befehle, Messwerte
und **Stolpersteine** (u. a. `xfade`/`acrossfade` mit Dauer 0, Ton-Drift über den concat-Demuxer,
kein `-filter_complex_script` mehr, `xfade` verlangt identische Größe/Rate/Zeitbasis/Pixelformat).
Dort zuerst nachlesen. Neue Verfahren so prüfen, bevor sie in den Code wandern:

1. **Erst die Fähigkeiten:** `ffmpeg -hide_banner -filters` / `-encoders` – das gebündelte
   ffmpeg ist ein bestimmter Build, nicht das aus dem PATH. **Gegen den aktuellen Build messen**
   (`npm run ff:fetch -- --force`): Installer und CI nehmen den neuesten der Release-Reihe 8.1
   (seit S10, 18. Dezember 2026 – davor master, dessen NVENC einen Treiber ab 610 verlangt), und
   Verhalten ändert sich zwischen Builds (Farbort-Umrechnung im Herbst 2026, `-vsync` entfernt →
   `-fps_mode`). Messwerte von vor S10 stammen aus master-Builds; wo eine Messung am Verhalten
   einer Version hängt, gegen 8.1 wiederholen.
   Bild-Eigenschaften je Stück prüfen:
   `ffprobe -read_intervals "%+#1" -show_entries frame=color_range,color_space,chroma_location`.
2. **Testmedien per lavfi**, nie echte Kundendateien: `testsrc2` (Bild, Bewegung), `sine` (Ton),
   Fotos als Einzelbild; absichtlich unbequeme Fälle (Hochkant, 29,97/59,94 fps, Mono 44,1 kHz,
   anamorph, ohne Ton, EXIF-gedreht).
3. **Zählen statt schauen:** Bildzahl (`ffprobe -count_frames`), Samplezahl und Dauer
   (`ffprobe -show_entries stream=duration,nb_read_frames`), Soll = Ist auf das Bild/Sample genau.
   Positionen aus der aufsummierten Zeitachse in ganzen Bildern runden, nicht je Stück.
4. **Stückgrenzen vergleichen:** Bild an der Naht gegen die Nachbarbilder (PSNR), sie müssen
   zusammenpassen; ohne Sprung bei Schleife und Übergang.
5. **Ruckeln messen:** einen Marker (kleiner heller Punkt) über die Bahn verfolgen und die
   Unruhe je Bild sowie Rückwärtssprünge zählen – so wurde `perspective` gegenüber `zoompan`
   entschieden.
6. **Zeit und Speicher je Lauf:** Wanduhr und Spitzen-Arbeitsspeicher. Unter Windows
   (PowerShell) den Prozess mit `Start-Process -PassThru` starten und
   `$p.Refresh(); $p.PeakWorkingSet64` in kurzen Abständen lesen; unter Linux `/usr/bin/time -v`.
   Wächst der Speicher mit der Elementzahl, ist die Kette zu groß – in Stücken rechnen.
7. **Lange Filtergraphen** als Datei (`-/filter_complex datei.txt`), die Windows-Kommandozeile
   ist auf 32.767 Zeichen begrenzt.
8. **Ergebnis festhalten:** Befehl, Messwerte und Stolperstein in den Plan bzw. die Doku
   schreiben und das Verfahren als Test in `convertPlan`/`videoGenPlan` oder `e2e/` verankern –
   Laborskripte im Arbeitsordner gehen sonst verloren.

**Live über eine Pipe (Stream fürs Heimnetz, gemessen November 2026):** Rohe Bilder über stdin
mit `-framerate` allein bekommen ihre Zeit aus der Bildzahl – fehlen Bilder, läuft die Zeit im
Strom dauerhaft hinter der Uhr (Labor: fünf Hänger zu 0,8 s = 4,01 s Rückstand). Mit
`-use_wallclock_as_timestamps 1` vor dem Eingang und `fps=<Rate>` am Ende der Filterkette
blieben 0,03 s, der nötige Puffer ist ein Hänger (0,83 s). Messen wie im Labor: Bilder im Takt
schreiben, mit Warteschleifen unterbrechen, den TS-Ausgang mit `e2e/tsMitschnitt.mjs` zerlegen
(`tsParser`, `zeitachse`). Dazu `-copyts`: Ohne fängt jeder Eingang bei 0 an, und ein neu
gestartetes ffmpeg dreht die Zeit für den Empfänger zurück; mit bleibt sie die absolute Wanduhr
(im TS modulo 2³³, rund 26,5 Stunden – Empfänger kennen den Überlauf). Die Wanduhr beim Lesen
hatte aber eine Grenze: Gestaute Bilder nach einem Hänger des main lagen auf einem Haufen, der Ton
nicht. Seit ST6 (Dezember 2026) zählt ffmpeg die Bilder wieder – ab einem Rasterpunkt seit 1970,
und der Sender schreibt jeden Platz genau einmal (unten, „Gezählte Bilder“).

**Ton dazu über einen zweiten Eingang (Stufe 2, gemessen November 2026)** – Blitz und Piep alle
2 s, Versatz Ton − Bild im Ausgang (`blitzUndPiep` in `e2e/tsMitschnitt.mjs`):

- Roh-PCM (`-f f32le -sample_rate 48000 -ch_layout stereo`) liest ffmpeg in Paketen zu **4096
  Samples (85 ms)**; mit `-use_wallclock_as_timestamps` kommt der Stempel erst am Paketende –
  der Ton lag 55 bis 162 ms zu spät. Mit `-itsoffset -0.0853` ±20 ms, nach Hängern blieben bis
  44 ms stehen: ffmpeg unterscheidet einen Schub verspäteter Blöcke nicht von einer Lücke.
- `-isync 0` am Ton: ab dem zweiten Paket gar kein Zeitstempel mehr (`pts N/A`).
- **`-itsoffset` greift bei Roh-PCM nicht** – ihre Pakete haben keinen Zeitstempel, ffmpeg zählt
  erst später ab 0.
- Was trägt: Ton OHNE Wanduhr, Sample für Sample in der richtigen Reihenfolge (der Sender legt
  die Blöcke nach ihrer Sample-Nummer, `stream/tontakt.ts`), `-af asetpts=N/SR/TB+<Start>/TB`
  mit der Startzeit in Sekunden und `-copyts`: −36 … −2 ms (das Raster eines Bildes), auch über
  vier Hänger zu 0,8 s. Mit `-avoid_negative_ts make_zero` dazu waren es −9 ms konstant, der
  Strom begann bei 0 – aber dann beginnt auch jeder Neustart von ffmpeg wieder bei 0, die Zeit
  springt für den Empfänger zurück. Deshalb ohne.

**Wo ein Bild im Strom landet, mit Wanduhr (gemessen 22.11.2026, bis ST6):** Mit
`-use_wallclock_as_timestamps 1`, `-copyts` und `fps=30` lag das Raster absolut auf Vielfachen von
1/30 s seit 1970, nicht ab dem ersten Bild: Ein Bild erschien zuerst auf
`round(Ende des Schreibens / 33,3 ms) · 33,3 ms` (193 von 199 Bildern genau, 6 ein Raster später,
wenn ffmpeg spät las) – je Bild bis zu ±16,7 ms daneben, je Start fest.
Messen: Bilder mit Nummer als **Streifenmuster** schreiben (ein Bit je Streifen, schwarz/weiß)
und mit `scale=8:1:flags=area,format=gray` zurücklesen. Nicht über die Helligkeit: x264 rundet
flache Flächen um mehrere Stufen, und `format=gray` liefert den begrenzten Bereich (16–235) –
beides ergab ein Sägezahn-Muster von ±5 Bildern, das wie ein schwankendes Raster aussah.

**Gezählte Bilder (gemessen 3.12.2026, ST6):** `setpts=(N+k0)/(<Rate>*TB)` am Anfang der
Filterkette, k0 = Bilder seit 1970 (`ceil(jetzt · Rate)`), mit `-copyts` und ohne Wanduhr am
Eingang: Bild n steht genau bei (k0 + n) / Rate (bei 30 Bildern/s je 3000 Ticks zu 90 kHz, ohne
Ausnahme). Der Ton bekommt denselben Startpunkt: `asetpts=(N/SR+k0/<Rate>)/TB` – als Bruch, nicht
als auf ms gerundete Sekunden. Liegt der Start nicht auf dem Raster, rutschen die Bilder darauf,
der Ton nicht (bis 33 ms Versatz) – darum startet der Sender am nächsten Rasterpunkt
(`rasterStart` in `stream/bildtakt.ts`). Kein `fps`-Filter: Er gibt ein Bild erst aus, wenn das
nächste da ist, und jeden Platz schreibt ohnehin der Bildtakt genau einmal. Im MPEG-TS schiebt
der Muxer Bild und Ton gleich um 1,4 s; AAC beginnt um sein Priming früher (−1920 Ticks =
−21,3 ms): Das erste Paket trägt die Anlaufstille des Encoders, der Ton selbst beginnt am
Startpunkt.

**Bild und Ton aus dem Spiegel des Players (Stufe 2, seit ST6; Kennung seit ST8):** Der Ton folgt
seiner Renderzeit (AudioWorklet), das Bild seiner Kennung – der Wanduhr, zu der die Medien-Uhr beim
gezeichneten Bild stand (Leiste unter dem Bild, `shared/bildkennung.ts`; gerechnet in
`video-player/kennungNachMedienUhr.ts`: Wanduhr beim Zeichnen minus so viel, wie `currentTime` schon
über die Medienzeit des Bildes hinaus ist – die Medienzeit aus dem `VideoFrame`, sonst `mediaTime`
des Rückrufs). Der Bildtakt legt es danach auf seinen Platz, wann immer der paint im main ankommt;
der Weg zum paint (Windows 9 ms, Linux 4, macOS-Runner 19, unter Last bis über 200) zählt nicht.
Dazwischen liegt nur, um wie viel der Bildtakt die Bilder neben ihre Kennung legt (Phase des
Rasters, höchstens ein halbes Bild, `versatzMs`); um so viel legt der Sender den Ton später
(Protokollzeile „Weg des Bildes“, `stream/streamSender.ts`). Diagnose je Teilstrecke im E2E:
`e2e/avDiagnose.mjs`. Kennung und Renderzeit rechnet der Spiegel über `Date.now()` auf die Wanduhr
um, wie der main misst (`performance.timeOrigin + performance.now()` läuft über Stunden davon weg).
Ein Bild Genauigkeit ist mit 30 Bildern/s je Blitz nicht garantiert (Bilder liegen auf ganzen
Plätzen), die Grenze im E2E ist 60 ms.
Bis ST8 war die Kennung die Wanduhr des Zeichnens, und der Sender glich zusätzlich aus, wie spät
der Spiegel nach der Medien-Uhr zeichnet (`currentTime` gegen `mediaTime`, je Start
−15 … +13 ms; Median der letzten 90 Proben, spiegelAnteil.ts). Das traf nur den Median:
Nach einem Hänger zeigte der Spiegel ein Bild später und nach dem nächsten wieder pünktlich (CI,
Linux-Runner ohne GPU, Lauf 44970466157), der Median zog erst nach 2–3 s nach – Blitze in dieser
Zeit lagen ein Bild daneben (−38, +29 ms); am Mac kippte die Verspätung auch ohne Hänger von Bild
zu Bild zwischen 10 ms nach und 21 ms vor der Uhr (CI 47281705487, Versuch 2), einzelne Blitze
lagen bis ±37 ms neben dem Ton. Erwogen und verworfen, bevor ST8 kam: nur aus eng liegenden
Proben nachführen – das hätte die Sprünge verzögert und auf Rechnern mit breiter Streuung den
Ausgleich eingefroren.
Das Risiko von ST8: Läuft `currentTime` anders als die Renderzeit des Tons, wandert das Bild gegen
den Ton. Zehn CI-Läufe (4. Dezember 2026) zeigten Renderzeit des Pieps gegen die Medien-Uhr des
Blitzbildes je Lauf auf etwa 10 ms gleich, auch wo die Soundkarte 2.500 ppm falsch ging – die
Medien-Uhr bleibt bei der Renderzeit, nicht bei der Zählung der Samples (im E2E die Spalte „Rest“
in „je Blitz zerlegt“). Der Spiegel zeichnet ein Bild oft, bevor die Uhr es erreicht (CI bis
44 ms) – die Kennung liegt dann nach der Ankunft des paints; der Bildtakt glaubt Kennungen bis
100 ms nach der Ankunft (`VORAUS_MS`).

**Unter Last (main f810d49, macOS-Runner: −126 ms am ersten Blitz):** Holt der Ton-Thread des
Spiegels nach einem Stocken auf, steht `ctx.currentTime` schon weiter, und der Spiegel meldet die
Renderzeit der Blöcke des Schubs zu früh. Der Ton-Takt richtete sich nach dem pünktlichsten Block
(richtig für Ankunftszeiten, die nur zu spät sein können) und machte so einen Block zum Anker –
der ganze Ton lag bis zu 1,5 s um dessen Fehler zu früh. Seit #249 zählt mit Renderzeit der
Median der Blöcke (`stream/tontakt.ts`), ein neuer Weg rückt den Anker um genau die Änderung,
statt am gerade ankommenden Block neu anzusetzen, und der Sender rückt erst ab 10 ms Änderung
(unter Last wanderte der Weg um ±15 ms: 14 Wechsel in 25 s). Im Protokoll: „Renderzeit zu
früh“, „Ton nachgeführt“; die E2E-Diagnose zählt die Blöcke mit zu früher Renderzeit.
**Ton-Ausgabe setzt aus (macOS-Runner, Lauf 47225191053, nach ST6):** Die Zeit des Audio-Kontexts
stand zweimal rund 20 ms still, die Wanduhr lief weiter; die Medien-Uhr stand mit, das Bild
(seine Kennung rückte mit) kam danach um so viel später in den Strom. Der Ton-Takt zählt die Samples
vom Anker und folgte der Renderzeit erst ab 40 ms Abweichung im Median (Toleranz aus der Zeit, als
nur Ankunftszeiten da waren): Der Ton lag 22, nach dem zweiten Aussetzer 40 ms zu früh, Ton − Bild
bis −57 ms – obwohl der Ausgleich des Spiegels meist auf ±5 ms stimmte. Seit dem Fix führt er mit
Renderzeit schon ab 10 ms nach (`toleranzMs`; der Median wackelt nur um wenige ms, nur
Ankunftszeiten behalten 40). Erkennen: „Piep nach der Renderzeit“ minus den Weg des Bildes, der da
galt – das E2E gibt es als „Ton-Takt neben der Renderzeit“ aus.
Zweiter Weg zu so einem Ausreißer, von der Bildseite: Unter macOS und Linux geht ein Bild in
64-KB-Stücken durch die Pipe zu ffmpeg (3,7 MB bei 720p), jedes Stück eine Runde im Event-Loop
des main-Prozesses, und ffmpeg stempelt erst, wenn es ganz da ist. Ist der main beschäftigt,
liegt das Bild so viel zu spät im Strom – im roten Lauf stieg das Raster genau um den ersten
Blitz von 14 auf 19 ms (über 300 Bilder gemittelt: die 20 Bilder dazwischen im Schnitt 44 ms
später). Das E2E zerlegt jeden Blitz seither in Bild und Piep (PTS − 1,4 s gegen die Wanduhr;
heute „Bild nach der Kennung“ und „Piep nach der Renderzeit“) – ein Ausreißer zeigt sich nur auf
einer Seite. Im nächsten macOS-Lauf genau so: erster Blitz −42 ms, davon das Bild 34 ms nach dem
paint (sonst 0), der Piep normal. Grund: stdin eines Kindprozesses ist unter macOS ein
Unix-Socket-Paar mit 8 KB Puffer je Seite – 3,7 MB brauchen Hunderte Runden. Seit #249 gehen die
Bilder über TCP auf 127.0.0.1 (128 KB je Seite, wächst).
Drittens wanderte dort der Anteil des Spiegels (bis ST8): Er maß gegen `currentTime`, und die Zeiten
der gezeigten Bilder gingen anders als die Zählung der Samples (−439 gegen −1542 ppm) – 27 ms in
25 s, während Ton und Bild im Spiegel zusammenblieben; der Sender wanderte mit und legte den Ton
14 ms zu früh (damals folgte der Ton noch der Zählung, Renderzeit erst ab 40 ms). Von #249 bis ST8
galten nach dem ersten Wert nur Sprünge (mehr als 10 ms in 3 s); seit ST8 gibt es den Anteil nicht
mehr. Ein Stocken des main zählt der Sender seit #253 (jeder Takt, der mehr als 50 ms zu spät kommt:
`stream/stockWaechter.ts`, Zeile „main-Prozess stockte“). Bis ST6 lagen die Bilder aus so einem
Moment im Strom so viel zu spät, der Ton nicht; seither legt der Bildtakt sie nach ihrer Kennung auf
ihre Plätze. Nur was länger als die Geduld (200 ms) ausblieb und erst nach seinem Platz kam, fällt
weg – dort steht das vorige Bild noch einmal (Zeile „Bild zu spät für seinen Platz“). Ohne Kennung
(Stage-Timer) gilt die Ankunft.

**Am Gerät (6. Dezember 2026, Windows-Laptop, Empfänger Android):** Der Stream des Players kommt
lippensynchron mit etwa 3 s Verspätung an (Puffer von Muxer und Empfänger). Ein Import ließ ihn
stocken: Laut Protokoll kam der Encoder des Streams nicht nach (über 3 s Rückstand, Neustart) –
Stream und Import rechneten beide mit Quick Sync auf derselben Intel-Grafik (NVENC ging dort mit
dem master-Build nicht; seit S10 läuft es – zwei Encoder für Import und Stream). Danach lag er 9 s
zurück, bis der Empfänger neu lud; ein Empfänger holt Verspätung nicht von selbst auf. Wer am
Bild- oder Tontakt arbeitet, misst einen Import während des Mitschnitts mit (Schritt „Import
während des Streams“ in `e2e/stream.mjs`). Das Protokoll des Nutzers (`avtoolbox-debug.log` im Benutzerordner) ist die erste
Quelle für solche Befunde – der Stream schreibt Hänger, Rückstand und Nachführen mit Uhrzeit.

**Stream und Import (ST9, gemessen 18. Dezember 2026 auf diesem Laptop: i7-8750H, 6 Kerne/12
Threads, Quadro P1000, Electron rendert auf der Intel-Grafik):**

- **Maß:** „hinter der Uhr“ = Ankunft minus PTS, bezogen auf den Median vor dem Import
  (`hinterDerUhr` in `e2e/tsMitschnitt.mjs`). Ein Empfänger ohne Aufholen liegt um das Maximum
  über alle Bilder von (Ankunft − k/fps) zurück – das ist die Verspätung, die bleibt.
- **Nachstellen ohne Electron täuscht:** Ein Node-Skript, das Bilder im Takt über TCP an ffmpeg
  schickt, zeigte nur CPU-Zeit als Engpass (niedrige Priorität: 13,5 s → 0,07 s). In der App
  half die Priorität kaum (5,3 s → 2,0 s); dort kopiert der main jedes Bild (8 MB bei 1080p) aus
  der Erfassung, und das wird langsam, wenn ein Decoder alle Kerne belegt (CPU-Profil des main
  während eines 4K-Imports: `getBitmap` 1,3 s und `writev` 1,1 s je 6 s statt 0,4 und 0,02 s). Erst
  wenige Threads halfen: `-threads 2` vor dem `-i`, `-filter_threads 1` → 0,09 s; 4 Threads
  0,4 s. Messen darum immer in der echten App (Harness aus `e2e/harness.mjs`, Profil des main
  über `process.getBuiltinModule('node:inspector')` in `app.evaluate`).
- **Encoder des Imports wechseln hilft nicht:** Quick Sync 25,7 s, libx264 18 s, NVENC 13,5 s
  (ohne Electron, normale Priorität); NVENC war zu 30 % ausgelastet. Dekodieren auf der GPU
  (`-hwaccel cuda`: 4K-HEVC 4× weniger CPU) half bei zwei Streams auch nicht.
- **Rückstand verwerfen allein hilft nicht:** Neustart schon ab 0,5 s statt 3 s ergab 41
  Neustarts und mehr Verspätung. Beim Neustart muss das alte ffmpeg sofort weg und seine Ausgabe
  verworfen werden – sonst mischt sein Rest Bilder mit Zeitsprüngen (−3,3 s) in den Strom.
- **Grenze:** zwei Streams (Player und Stage-Timer) und ein Import – bis 4,5 s, egal wie. Seit
  ST10 wartet ein neuer Auftrag dann; den Umbau der Erfassung (ST11) erst messen: Was kostet die
  Kopie im main, was das Senden über TCP, was der Encoder?

**Audio-Testsignale (gemessen, Oktober 2026):** `aevalsrc=0.1*sin(2*PI*1000*t)` trifft den
Pegel exakt (Spitze −20,0 dBFS; `sine` hat dagegen 1/8 Amplitude). `anoisesrc=color=pink` ist in
Terzen von 63 Hz bis 4 kHz flach (±0,3 dB), darüber fällt es (−1 dB bei 8 kHz, −2,3 dB bei
12,5 kHz). Nachgemessen je Terz mit zwei `bandpass=width_type=q:w=4.32` hintereinander und
`astats` (RMS); `astats` nennt 20·log10(RMS) – Sinus nach AES17 also +3,01 dB.

**Labortests starten ffmpeg nur über `laborLauf`** (`convert/laborLauf.ts`): Nach 60 s ist Schluss, und
der Fehler nennt den Befehl. `execFileSync` ohne Zeitlimit hält auch Vitests eigene Grenze an – die
Mac-CI stand so am 25. Dezember 2026 44 Minuten ohne ein Wort (B59).

**Der Mac hat ein anderes ffmpeg** (evermeet, ein Intel-Programm, auf Apple-Rechnern über Rosetta; feste
Fassung im Skript): kein `libsvtav1` – AV1-Quellen dort mit `libaom-av1 -usage realtime -cpu-used 8`.
Encoder für Testquellen vorher abfragen, nicht annehmen.

**Hängt oder scheitert etwas nur auf einem System der CI** (so gefunden: B59), nicht die ganze CI
wiederholen:

- Kurzlebiger Branch mit eigenem Ablauf (`on: push` nur auf ihm; ffmpeg per `actions/cache/restore` aus
  dem Cache der CI; kein E2E). Antwort in drei bis fünf Minuten statt 45. `macos-15-intel` bekam sofort
  einen Rechner, `macos-latest` und `macos-15` warteten teils lange. Danach den Branch löschen.
- Ein Skript, das jeden Aufruf mit Zeitlimit startet und je Zeile „ok“, „hängt“ oder den Fehler druckt:
  erst die Quellen, dann nur lesen, dann der Befehl der App, dann je eine Option anders. Vorher unter
  Windows erproben – die eigenen Fehler fallen dort in Sekunden auf.
- **`sample <pid> 1`** (macOS) zeigt je Thread, wo er steht. Beim Hänger warteten alle, nur
  `enc0:1:aac` rechnete: also der Encoder. Geraten war der Decoder (Apple Lossless hat mehrere
  Threads), und `-threads 1` half prompt nicht.
- Zuletzt die Signale durchgehen (`aevalsrc`, `sine`, `anoisesrc`; mono und stereo; mehrere Raten):
  Erst das sagte, wen es trifft. Ein reiner Ton neben völliger Stille ist für einen Encoder der
  Grenzfall – als Testquelle behalten.

Aufräumen: große Zwischendateien (Intra-Material etwa 320 MB je Minute 1080p) nach dem Lauf
löschen, Messungen im Scratchpad ablegen, nicht im Repository.

**Nicht neben den E2E messen:** `e2e/shutdown.mjs` zählt nach dem Beenden jedes `ffmpeg` aus
`resources/ffmpeg` als „läuft weiter“ – auch die eines Laborskripts (21.11.2026 so rot geworden,
allein wiederholt grün).
