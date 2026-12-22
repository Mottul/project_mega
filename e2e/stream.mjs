// Stream fürs Heimnetz von Stage-Timer und Video-Player: echter Server, echtes ffmpeg, ein
// Empfänger wie die Heimkino-Box (ffprobe bzw. tsMitschnitt.mjs liest den Strom über HTTP).
// Ohne gebündeltes ffmpeg übersprungen, die Schritte mit NDI ohne Binding.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import net from 'node:net'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import {
  findFfmpeg,
  launchApp,
  openRoute,
  portFree,
  runSteps,
  Skip,
  sleep,
  waitFor
} from './harness.mjs'
import { blitzUndPiep, hinterDerUhr, mitschneiden, zeitachse } from './tsMitschnitt.mjs'
import {
  diagnoseZeile,
  holeDiagnose,
  spiegelDrosseln,
  starteDiagnose,
  streamZuordnung,
  werteDiagnoseAus
} from './avDiagnose.mjs'

const pexec = promisify(execFile)
const ffmpeg = findFfmpeg()
const ffprobe = ffmpeg?.replace(/ffmpeg(\.exe)?$/, 'ffprobe$1') ?? null

const ctx = await launchApp()
const { app, page } = ctx

const status = () => page.evaluate(() => window.api.timer.streamStatus())
const offscreenWindows = () =>
  app.evaluate(
    ({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed() && w.webContents.isOffscreen())
        .length
  )
const PORT = 18093
const cfg = { width: 640, height: 360, fps: 15, port: PORT, bitrateKbps: 1000 }
const url = `http://127.0.0.1:${PORT}/live.ts`
/** Wie oft ffmpeg für den Timer-Stream gestartet ist (Zeilen im Protokoll der App) */
const ffmpegStarts = () =>
  readFileSync(join(ctx.userData, 'avtoolbox-debug.log'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('[timer-stream] ffmpeg läuft')).length

/** Liest ein paar Sekunden vom Strom und meldet, was darin steckt (wie ein Empfänger). */
async function probeAlle(u = url) {
  const { stdout } = await pexec(
    ffprobe,
    [
      '-v',
      'error',
      '-read_intervals',
      '%+3',
      '-show_entries',
      'stream=codec_type,codec_name,width,height,profile,sample_rate,channels',
      '-count_frames',
      '-of',
      'json',
      u
    ],
    { timeout: 30_000 }
  )
  return JSON.parse(stdout).streams
}
const probe = async () => (await probeAlle())[0]

const needFfmpeg = () => {
  if (!ffmpeg) throw new Skip('kein gebündeltes ffmpeg (resources/ffmpeg)')
}

// Stufe 2: Player mit Ton. Testclip: alle 2 s ein weißes Bild und ein Piep, 100 ms lang.
const PLAYER_PORT = 18094
const playerUrl = `http://127.0.0.1:${PLAYER_PORT}/live.ts`
const playerCfg = { width: 1280, height: 720, fps: 30, port: PLAYER_PORT, bitrateKbps: 3000 }
const WAND = { width: 1280, height: 720 }
/**
 * Schwarz mit einem bewegten Testbild unten (320 × 180, 13 px je Bild): Jedes Bild ist anders wie in
 * einem echten Video – jedes ein neuer paint, der Encoder hat zu tun. Weg von der Bildmitte, wo die
 * Diagnose die Helligkeit misst; dunkle Bilder bleiben unter YAVG 23.
 */
const BEWEGUNG =
  'testsrc2=s=320x180:r=30:d=60[mv];color=c=black:s=1280x720:r=30:d=60[bg];' +
  "[bg][mv]overlay=x='mod(n*13,960)':y=480"
const BLITZ = "drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='lt(mod(t-1,2),0.1)'"
const PIEP = '0.5*sin(2*PI*1000*t)*lt(mod(t-1,2),0.1)'
/** Abstand zweier Bilder im Testclip (30 Bilder/s) */
const BILD_MS = 1000 / 30
/**
 * Erlaubter Versatz Ton − Bild. Gemessen ±12 ms (ein Bild Raster bei 30 fps); 60 ms ist die
 * EBU-Grenze für Ton nach dem Bild und lässt langsameren Rechnern Luft (dort dauert das Zeichnen
 * im Offscreen-Fenster länger). Jeder Fehler aus dem Labor läge darüber: 85 ms Paketversatz der
 * Roh-PCM-Stempel, bis 162 ms nach Hängern.
 */
const LIPPENSYNCHRON_MS = 60
const tmp = mkdtempSync(join(tmpdir(), 'mottulbox-stream-'))
let geladen = false
const needClip = () => {
  needFfmpeg()
  if (!geladen) throw new Skip('Testclip nicht im Player')
}
/**
 * Womit der Stream hier kodiert und wie weit er während eines Imports hinter der Uhr liegen darf –
 * eine Regel für ST9 und ST10. Erst aufrufen, wenn der Player-Stream einmal lief (Zeile im Protokoll).
 *
 * Zittern ja, ein Rückstand, den ein Empfänger behielte, nein: 0,3 s. Auf knappen Rechnern (libx264
 * und weniger als 4 Kerne – der macOS-Runner: 3 Kerne, kein VideoToolbox) zittert es mehr. Bei
 * gleichem Stand lag er in ST9 einmal 0,13, einmal 0,30 und einmal 0,73 s zurück (CI 18.12.2026, je
 * 2 s zwischen 0,1 und 0,7, immer wieder aufgeholt; main stockte bis 260 ms), in ST10 meist 0,03 bis
 * 0,25 s, dreimal aber 0,38, 0,40 und 0,77 s, obwohl der Import wartete – ein Stocken des Runners,
 * nach 2 bis 6 s aufgeholt (CI 18. bis 22.12.2026). Dort gilt 1 s.
 */
const streamRechner = () => {
  const cpu = /\[player-stream\] ffmpeg läuft: libx264 /.test(
    readFileSync(join(ctx.userData, 'avtoolbox-debug.log'), 'utf8')
  )
  const knapp = cpu && availableParallelism() < 4
  return { cpu, knapp, grenzeS: knapp ? 1 : 0.3 }
}
const ndiVerfuegbar = async () =>
  (await page.evaluate(() => window.api.timer.ndiStatus())).available

try {
  await runSteps('Stream fürs Heimnetz (Stage-Timer)', [
    [
      'aus beim Start',
      async () => {
        const st = await status()
        assert.equal(st.running, false)
        assert.deepEqual(st.urls, [])
      }
    ],
    [
      'Start: Server lauscht, ein Offscreen-Fenster, der Startbildschirm weiß davon',
      async () => {
        assert.equal(await portFree(PORT), true, `Port ${PORT} ist belegt`)
        const st = await page.evaluate((c) => window.api.timer.streamStart(c), cfg)
        assert.equal(st.running, true, st.error ?? '')
        assert.equal(st.clients, 0)
        assert.ok(
          st.urls.every((u) => u.endsWith(`:${PORT}/live.ts`)),
          st.urls.join(' ')
        )
        assert.equal(await offscreenWindows(), 1)
        assert.equal(await portFree(PORT), false)
        assert.equal((await page.evaluate(() => window.api.timer.getState())).streamActive, true)
      }
    ],
    [
      'ein Empfänger bekommt H.264 in der eingestellten Größe',
      async () => {
        needFfmpeg()
        const s = await probe()
        assert.equal(s.codec_name, 'h264')
        assert.equal(s.width, 640)
        assert.equal(s.height, 360)
        assert.equal(s.profile, 'High')
      }
    ],
    [
      'zwei Empfänger gleichzeitig; Status zählt sie und misst die Datenrate',
      async () => {
        needFfmpeg()
        const beide = Promise.all([probe(), probe()])
        const st = await waitFor(async () => {
          const s = await status()
          return s.clients === 2 && s.kbps > 0 && s.encoder ? s : null
        }, 15_000)
        assert.ok(st, 'Status meldet nicht 2 Empfänger mit Datenrate')
        const [a, b] = await beide
        assert.equal(a.codec_name, 'h264')
        assert.equal(b.codec_name, 'h264')
      }
    ],
    [
      'Empfänger weg -> Zähler 0 (ffmpeg läuft noch kurz nach)',
      async () => {
        needFfmpeg()
        assert.ok(await waitFor(async () => (await status()).clients === 0, 10_000))
      }
    ],
    [
      'Zeit im Strom läuft mit der Uhr, auch wenn der main-Prozess hängt',
      async () => {
        needFfmpeg()
        // Hänger nachstellen: Der main-Prozess rechnet fünfmal 0,8 s am Stück (wie ein großer
        // GC-Lauf oder ein Bild, das lange umgerechnet wird). Stufe 1 ließ danach Bilder aus –
        // die Zeit im Strom blieb jedes Mal dauerhaft zurück, bis der Puffer des Empfängers leer
        // war und er sekundenlang stockte (gemeldet am 21.11.2026 aus VLC am PC und am Handy).
        const logDatei = join(ctx.userData, 'avtoolbox-debug.log')
        const logVorher = readFileSync(logDatei, 'utf8').length
        const st = await page.evaluate((c) => window.api.timer.streamStart(c), {
          ...cfg,
          width: 1280,
          height: 720,
          fps: 30,
          bitrateKbps: 2000
        })
        assert.equal(st.running, true, st.error ?? '')
        const haenger = async () => {
          await sleep(4000)
          for (let i = 0; i < 5; i++) {
            await app.evaluate(() => {
              const ende = Date.now() + 800
              while (Date.now() < ende) {
                // blockiert absichtlich
              }
            })
            await sleep(2500)
          }
        }
        const m = await mitschneiden(url, 24_000, { waehrend: haenger })
        const z = zeitachse(m.video)
        assert.ok(z, 'kein Bild empfangen')
        const skala = await app.evaluate(({ screen }) => screen.getPrimaryDisplay().scaleFactor)
        console.log(
          `    ${m.video.length} Bilder über ${z.dauer.toFixed(1)} s Strom-Zeit ` +
            `(${z.bilderJeSekunde.toFixed(1)}/s), Rückstand am Ende ${z.rueckstand.toFixed(2)} s, ` +
            `größter Versatz ${z.puffer.toFixed(2)} s, Bildschirm-Skalierung ${skala}, ` +
            `Abstand ${z.schrittMs.toFixed(1)} ms` +
            (z.spruenge.length
              ? `, Sprünge: ${z.spruenge.map((s) => `${s.umS.toFixed(2)} s bei ${s.beiS.toFixed(1)} s`).join(', ')}`
              : '')
        )
        const ok = z.rueckstand < 0.3 && Math.abs(z.bilderJeSekunde - 30) < 1.5
        if (!ok) {
          // Was der Sender dabei protokolliert hat (Encoder, Neustarts, Abbrüche)
          const log = readFileSync(join(ctx.userData, 'avtoolbox-debug.log'), 'utf8')
          const zeilen = log.split(/\r?\n/).filter((l) => l.includes('[timer-stream]'))
          console.log(
            zeilen
              .slice(-25)
              .map((l) => `      ${l}`)
              .join('\n')
          )
        }
        // Fünf Hänger zu 0,8 s: Stufe 1 verlor dabei gemessen 3,98 s. Erlaubt ist Zittern, kein
        // Verlust – nach jedem Hänger muss die Zeit im Strom wieder mit der Uhr laufen.
        assert.ok(z.rueckstand < 0.3, `Strom-Zeit bleibt ${z.rueckstand.toFixed(2)} s zurück`)
        assert.ok(Math.abs(z.bilderJeSekunde - 30) < 1.5, `${z.bilderJeSekunde} Bilder/s`)
        // Der Sender zählt die Hänger fürs Protokoll (stockWaechter.ts) – daran sieht man am Gerät,
        // ob der main stockt. Gesammelte Hänger meldet er bis zu 5 s nach dem ersten.
        const stockt = () => {
          const neu = readFileSync(logDatei, 'utf8').slice(logVorher)
          const treffer = [
            ...neu.matchAll(
              /\[timer-stream\] main-Prozess stockte: (\d+)-mal über \d+ ms, längstens (\d+) ms/g
            )
          ]
          return {
            n: treffer.reduce((summe, m) => summe + Number(m[1]), 0),
            maxMs: Math.max(0, ...treffer.map((m) => Number(m[2])))
          }
        }
        await waitFor(() => stockt().n >= 5, 8000)
        const gemeldet = stockt()
        console.log(
          `    Sender meldet: main-Prozess stockte ${gemeldet.n}-mal, längstens ${gemeldet.maxMs} ms`
        )
        assert.ok(gemeldet.n >= 5, `${gemeldet.n} Stockungen gemeldet – nachgestellt: fünf Hänger`)
        assert.ok(
          gemeldet.maxMs >= 700,
          `längste Stockung ${gemeldet.maxMs} ms – nachgestellt: 800`
        )
      }
    ],
    [
      'Bildgröße ändert sich mitten im Strom: ffmpeg startet neu, die Zeit läuft weiter',
      async () => {
        needFfmpeg()
        // Einmal auf dem macOS-Runner gesehen: Mitten im Strom fing die Zeit wieder vorn an
        // (11,5 s zurück, die Bilder kamen weiter im Takt) – das Bild eines neu gestarteten
        // ffmpeg. Neu starten muss der Sender, wenn sich die Bildgröße ändert (Skalierung
        // umgestellt, später NDI an oder aus). Für den Empfänger darf das nur eine kurze Lücke
        // sein, kein Sprung zurück. Nachgestellt: Das Offscreen-Fenster wird größer.
        const st = await page.evaluate((c) => window.api.timer.streamStart(c), {
          ...cfg,
          fps: 30
        })
        assert.equal(st.running, true, st.error ?? '')
        const vorher = ffmpegStarts()
        const groesser = async () => {
          await sleep(4000)
          await app.evaluate(({ BrowserWindow }) => {
            const w = BrowserWindow.getAllWindows().find(
              (x) => !x.isDestroyed() && x.webContents.isOffscreen()
            )
            w?.setContentSize(800, 450)
          })
        }
        const m = await mitschneiden(url, 10_000, { waehrend: groesser })
        const z = zeitachse(m.video)
        assert.ok(z, 'kein Bild empfangen')
        const neu = ffmpegStarts() - vorher
        console.log(
          `    ffmpeg ${neu}-mal gestartet, Rückstand am Ende ${z.rueckstand.toFixed(2)} s, ` +
            `größter Versatz ${z.puffer.toFixed(2)} s` +
            (z.spruenge.length
              ? `, Sprünge: ${z.spruenge.map((s) => `${s.umS.toFixed(2)} s bei ${s.beiS.toFixed(1)} s`).join(', ')}`
              : '')
        )
        assert.ok(neu >= 2, 'ffmpeg ist nicht neu gestartet – kam die neue Größe nicht an?')
        // Die Lücke des Neustarts darf sein, ein dauerhafter Rückstand nicht.
        assert.ok(z.rueckstand < 0.6, `Strom-Zeit bleibt ${z.rueckstand.toFixed(2)} s zurück`)
        assert.ok(
          z.spruenge.every((s) => s.umS > 0),
          'Zeit springt zurück'
        )
      }
    ],
    [
      'größer als der Bildschirm (2560 × 1440): das Offscreen-Fenster malt in voller Größe',
      async () => {
        // Electron legt ein neues Fenster höchstens so groß an wie die Arbeitsfläche des
        // Bildschirms – auf einem 1080p-Bildschirm mit Taskleiste malte sogar die Vorgabe des
        // Streams (1920 × 1080) nur 1920 × 1032, eine breite Wand für NDI nur Bildschirmgröße (ST7).
        // 2560 × 1440 ist größer als die Bildschirme aller CI-Runner.
        const st = await page.evaluate((c) => window.api.timer.streamStart(c), {
          ...cfg,
          width: 2560,
          height: 1440
        })
        assert.equal(st.running, true, st.error ?? '')
        try {
          await waitFor(async () => (await offscreenWindows()) === 1)
          const groesse = await app.evaluate(async ({ BrowserWindow }) => {
            const win = BrowserWindow.getAllWindows().find(
              (w) => !w.isDestroyed() && w.webContents.isOffscreen()
            )
            if (!win) return null
            // erstes paint mit Inhalt (ein leeres kann vorausgehen)
            const paint = await new Promise((resolve) => {
              const bei = (_e, _d, image) => {
                const g = image.getSize()
                if (g.width < 2) return
                win.webContents.off('paint', bei)
                resolve(g)
              }
              win.webContents.on('paint', bei)
              win.webContents.invalidate()
              setTimeout(() => resolve(null), 5000)
            })
            return { inhalt: win.getContentSize(), paint }
          })
          assert.ok(groesse, 'kein Offscreen-Fenster')
          assert.deepEqual(groesse.inhalt, [2560, 1440], 'Größe des Fensters')
          assert.deepEqual(groesse.paint, { width: 2560, height: 1440 }, 'Größe des Bildes')
        } finally {
          await page.evaluate(() => window.api.timer.streamStop())
        }
      }
    ],
    [
      'Werte aus dem Renderer begrenzt',
      async () => {
        const st = await page.evaluate(
          (p) =>
            window.api.timer.streamStart({
              width: 641,
              height: 99999,
              fps: 500,
              port: p,
              bitrateKbps: 1
            }),
          PORT
        )
        assert.deepEqual(
          [st.config.width, st.config.height, st.config.fps, st.config.bitrateKbps],
          [640, 2160, 60, 500]
        )
        assert.equal(st.running, true)
        await waitFor(async () => (await offscreenWindows()) === 1)
        assert.equal(await offscreenWindows(), 1)
      }
    ],
    [
      'Stopp: Fenster weg, Port frei, Startbildschirm zurück',
      async () => {
        const st = await page.evaluate(() => window.api.timer.streamStop())
        assert.equal(st.running, false)
        assert.ok(await waitFor(async () => (await offscreenWindows()) === 0, 5000))
        assert.ok(await waitFor(() => portFree(PORT), 5000), 'Port bleibt belegt')
        assert.equal((await page.evaluate(() => window.api.timer.getState())).streamActive, false)
      }
    ],
    [
      'belegter Port: verständliche Meldung statt Absturz',
      async () => {
        const blocker = net.createServer()
        await new Promise((r) => blocker.listen(PORT, r))
        try {
          const st = await page.evaluate((c) => window.api.timer.streamStart(c), cfg)
          assert.equal(st.running, false)
          assert.match(st.error ?? '', /belegt/)
          assert.equal(await offscreenWindows(), 0)
        } finally {
          blocker.close()
        }
      }
    ]
  ])

  await runSteps('Stufe 2: eine Erfassung für NDI und Stream, Video-Player mit Ton', [
    [
      'Timer: NDI und Stream aus EINEM Offscreen-Fenster; NDI geht, der Stream läuft weiter',
      async () => {
        needFfmpeg()
        if (!(await ndiVerfuegbar())) throw new Skip('kein NDI-Binding (npm run ndi:setup)')
        const ndi = await page.evaluate(() =>
          window.api.timer.ndiStart({
            name: 'Mottulbox E2E Stream',
            width: 1280,
            height: 720,
            fps: 15
          })
        )
        assert.equal(ndi.running, true, ndi.error ?? '')
        const st = await page.evaluate((c) => window.api.timer.streamStart(c), cfg)
        assert.equal(st.running, true, st.error ?? '')
        assert.equal(await offscreenWindows(), 1)
        // Das Fenster malt in der Größe der NDI-Ausgabe, der Stream skaliert selbst
        const s = await probe()
        assert.deepEqual([s.codec_name, s.width, s.height], ['h264', 640, 360])
        const vorher = (await page.evaluate(() => window.api.timer.ndiStatus())).framesSent
        assert.ok(
          await waitFor(
            async () =>
              (await page.evaluate(() => window.api.timer.ndiStatus())).framesSent > vorher + 10,
            10_000
          ),
          'NDI sendet nicht weiter, während der Stream läuft'
        )
        await page.evaluate(() => window.api.timer.ndiStop())
        assert.equal(await offscreenWindows(), 1)
        assert.equal((await probe()).codec_name, 'h264')
        await page.evaluate(() => window.api.timer.streamStop())
        assert.ok(await waitFor(async () => (await offscreenWindows()) === 0, 5000))
      }
    ],
    [
      'Vorbereitung: Testclip mit Blitz und Piep alle 2 s spielt im Player',
      async () => {
        needFfmpeg()
        const clip = join(tmp, 'Blitz und Piep.mp4')
        execFileSync(ffmpeg, [
          ...['-v', 'error', '-y'],
          // 60 s: Während der Messung springt das Video nicht an den Anfang zurück – ein Loop
          // wäre eine Störung mehr, die mit dem Stream nichts zu tun hat.
          ...['-f', 'lavfi', '-i', `${BEWEGUNG},${BLITZ}`],
          ...['-f', 'lavfi', '-i', `aevalsrc='${PIEP}':s=48000:d=60`],
          ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'],
          ...['-c:a', 'aac', '-ac', '2', '-shortest', clip]
        ])
        await page.evaluate(
          (w) => window.api.setSettings({ player: { wallWidth: w.width, wallHeight: w.height } }),
          WAND
        )
        await page.evaluate(
          ([sources, wall]) => window.api.player.import({ sources, fitMode: 'bars', wall }),
          [[clip], WAND]
        )
        const fertig = await waitFor(
          async () => (await page.evaluate(() => window.api.player.libraryList())).length >= 1,
          120_000,
          500
        )
        assert.ok(fertig, 'Import nicht fertig')
        const ids = await page.evaluate(async () =>
          (await window.api.player.libraryList()).map((m) => m.id)
        )
        await page.evaluate(
          (ids) => window.api.player.command({ type: 'replace', mediaIds: ids }),
          ids
        )
        assert.equal((await page.evaluate(() => window.api.player.getState())).playing, true)
        geladen = true
      }
    ],
    [
      'Player-Stream: H.264 und AAC aus EINEM Fenster, der Startbildschirm weiß davon',
      async () => {
        needClip()
        assert.equal(await portFree(PLAYER_PORT), true, `Port ${PLAYER_PORT} ist belegt`)
        const st = await page.evaluate((c) => window.api.player.streamStart(c), playerCfg)
        assert.equal(st.running, true, st.error ?? '')
        assert.equal(await offscreenWindows(), 1)
        assert.equal((await page.evaluate(() => window.api.player.getState())).streamActive, true)
        const streams = await probeAlle(playerUrl)
        const v = streams.find((x) => x.codec_type === 'video')
        const a = streams.find((x) => x.codec_type === 'audio')
        assert.deepEqual([v?.codec_name, v?.width, v?.height], ['h264', 1280, 720])
        assert.deepEqual([a?.codec_name, Number(a?.sample_rate), a?.channels], ['aac', 48000, 2])
      }
    ],
    [
      'Ton lippensynchron – vor und nach zwei Hängern des main-Prozesses',
      async () => {
        needClip()
        // Kommt Ton aus dem Spiegel? Ohne laufende Audioausgabe bleibt der Abgriff stumm.
        const log = () => readFileSync(join(ctx.userData, 'avtoolbox-debug.log'), 'utf8')
        if (!(await waitFor(() => log().includes('erster PCM-Block empfangen'), 8000))) {
          throw new Skip('kein Ton aus dem Spiegel – keine laufende Audioausgabe?')
        }
        // Die Blöcke tragen ihre Sample-Nummer (currentFrame im AudioWorklet) – ohne sie legte der
        // Sender sie nur der Reihe nach, und ein Schub nach einem Hänger wäre nicht zu erkennen.
        assert.match(log(), /erster PCM-Block empfangen:.*Sample-Nummer \d+/)
        const datei = join(tmp, 'mitschnitt.ts')
        const t0 = performance.now()
        const t0Wand = Date.now()
        const haengerBei = []
        const haenger = async () => {
          await sleep(6000)
          for (let i = 0; i < 2; i++) {
            haengerBei.push(performance.now() - t0)
            await app.evaluate(() => {
              const ende = Date.now() + 800
              while (Date.now() < ende) {
                // blockiert absichtlich
              }
            })
            await sleep(4500)
          }
        }
        // Diagnose je Teilstrecke (avDiagnose.mjs): Anzeige im Spiegel, paint im main, Tonblock
        const diagnose = await starteDiagnose(app).catch((e) => {
          console.log(`    Diagnose nicht eingehängt: ${e.message}`)
          return false
        })
        // Nur fürs Labor (MOTTULBOX_E2E_LAST=1): der main-Prozess stockt immer wieder 40 bis
        // 200 ms – so wie der macOS-Runner von sich aus. In der CI nicht gesetzt.
        const lastBis = performance.now() + 20_000
        const stockungen = []
        const last = async () => {
          while (process.env.MOTTULBOX_E2E_LAST === '1' && performance.now() < lastBis) {
            await sleep(400 + Math.random() * 500)
            const ms = Math.round(40 + Math.random() * 160)
            const t = performance.now()
            // erster Parameter ist das Electron-Modul, das Argument kommt als zweiter
            await app.evaluate((_electron, dauer) => {
              const ende = Date.now() + dauer
              while (Date.now() < ende) {
                // blockiert absichtlich
              }
            }, ms)
            stockungen.push([ms, Math.round(performance.now() - t)])
          }
        }
        // Nur fürs Labor (MOTTULBOX_E2E_DROSSEL=16): die Seite des Spiegels gedrosselt, er lässt
        // dann Bilder aus wie auf dem Linux-Runner (Windows-PC: 8-fach noch 29 Bilder/s, 16-fach
        // nur 15 mit unruhigen Zeiten – mehr Last als dort). In der CI nicht gesetzt.
        const drossel = Number(process.env.MOTTULBOX_E2E_DROSSEL) || 1
        if (drossel > 1) await spiegelDrosseln(app, drossel)
        const [m] = await Promise.all([
          mitschneiden(playerUrl, 20_000, { waehrend: haenger, datei }),
          last()
        ]).finally(() => (drossel > 1 ? spiegelDrosseln(app, 1) : undefined))
        if (drossel > 1) console.log(`    Spiegel gedrosselt (Labor): ${drossel}-fach`)
        if (stockungen.length) {
          const summe = stockungen.reduce((s, [ms]) => s + ms, 0)
          console.log(
            `    Last (Labor): ${stockungen.length} Stockungen des main, zusammen ${summe} ms ` +
              `(je Aufruf bestellt/gedauert: ${stockungen
                .slice(0, 6)
                .map(([a, b]) => `${a}/${b}`)
                .join(' ')} …)`
          )
        }
        // Weg des Bildes, den der Sender gemeldet hat (der Ton liegt so viel später); jeder
        // Wechsel steht im Protokoll, gewertet wird der letzte. Alle Zeiten seit dem Start von
        // ffmpeg (er läuft oft schon seit dem Schritt davor) – so lassen sich Wechsel, Hänger und
        // Blitze zuordnen. Jeder Wechsel setzt den Ton neu an, es sollen wenige sein.
        const text = log()
        const wege = []
        // was der Sender meldet: Ton nachgeführt, neu angesetzt, Blöcke mit zu früher Renderzeit,
        // Bilder zu spät für ihren Platz, ffmpeg kommt nicht nach, Uhr gesprungen, Stocken des
        // main (hier mindestens die zwei Hänger)
        const meldungen = []
        let start = null
        for (const z of text.split(/\r?\n/)) {
          const zeit = Date.parse(z.slice(1, z.indexOf(']')))
          if (/\[player-stream\] ffmpeg läuft/.test(z)) start = zeit
          const nach = start === null ? '?' : ((zeit - start) / 1000).toFixed(1)
          const w = z.match(/\[player-stream\] Weg des Bildes: (-?\d+(?:\.\d+)?) ms/)
          if (w) wege.push({ ms: Number(w[1]), zeit, nach })
          const t = z.match(
            /\[player-stream\] (Ton nachgeführt: .*?|Ton neu angesetzt.*?|Renderzeit zu früh: .*?|Bild zu spät für seinen Platz: .*?|ffmpeg kommt nicht nach: .*?|Uhr gesprungen: .*?|main-Prozess stockte: .*?)( – .*)?$/
          )
          if (t) meldungen.push(`${nach} s: ${t[1]}`)
        }
        let diagDaten = null
        const seitStart = (wand) =>
          start === null || wand === null ? '?' : ((wand - start) / 1000).toFixed(1)
        if (diagnose) {
          try {
            const fehlt = text.match(/\[player-stream\] Weg des Bildes nicht messbar: ([^\r\n]*)/)
            const bildwegMs = wege.length ? wege.at(-1).ms : 0
            console.log(
              '    Weg des Bildes laut Sender: ' +
                (wege.length
                  ? `${wege.length}× gesetzt`
                  : fehlt
                    ? `nicht messbar (${fehlt[1]})`
                    : 'nicht gemessen')
            )
            for (const w of wege) console.log(`      ${w.ms} ms nach ${w.nach} s`)
            console.log(
              '    Sender meldet: ' +
                (meldungen.length
                  ? `${meldungen.length}×`
                  : 'nichts nachgeführt, keine Ausreißer, kein spätes Bild')
            )
            for (const z of meldungen) console.log(`      ${z}`)
            if (!wege.length && !fehlt) {
              // weder Wert noch Grund: die letzten Zeilen des Senders zeigen, wo er steht
              const zeilen = text.split(/\r?\n/).filter((z) => /\[player-(stream|ndi)/.test(z))
              for (const z of zeilen.slice(-12)) console.log(`      ${z}`)
            }
            diagDaten = await holeDiagnose(app)
            const auswertung = werteDiagnoseAus(diagDaten, { bildwegMs })
            console.log(`    ${diagnoseZeile(auswertung)}`)
          } catch (e) {
            console.log(`    Diagnose nicht auswertbar: ${e.message}`)
          }
        }
        const r = blitzUndPiep(datei, ffmpeg)
        // Zeit des Stroms zu jedem Hänger: PTS des Bildes, das damals ankam
        const haengerPts = haengerBei.map((ms) => {
          const e = m.video.find((x) => x.ankunft >= ms) ?? m.video.at(-1)
          return e.pts
        })
        // Ein Blitz IN einem Hänger hat kein Bild (der main-Prozess nimmt keins an) – gewertet
        // wird, was davor und danach kommt: Danach muss der Ton wieder genau passen. Ebenso
        // nicht der Blitz in der letzten halben Sekunde: silencedetect meldet am Ende der Tonspur
        // ein letztes silence_end, und ein Blitz kurz davor paarte sich damit (gesehen: −112 und
        // −122 ms, je 30 ms vor dem Ende des Mitschnitts – kein Versatz, ein Schein-Piep). Und
        // nicht der Blitz im ersten Bild: Das Video beginnt erst am ersten Schlüsselbild, sein
        // Anfang kann davor liegen, der Piep schon im Ton (macOS, CI 47270363608: −103 ms – im
        // Mitschnitt nur noch das letzte helle Bild, gut drei Plätze nach der Kennung des ersten).
        const gewertet = r.paare.filter(
          (p) =>
            !haengerPts.some((h) => p.blitz > h - 0.3 && p.blitz < h + 1.5) &&
            p.blitz > r.anfang &&
            p.blitz < r.ende - 0.5
        )
        console.log(
          `    ${r.blitze.length} Blitze, ${r.pieps.length} Pieps; Ton − Bild (ms): ` +
            r.paare.map((p) => `${p.versatzMs}${gewertet.includes(p) ? '' : '*'}`).join(' ') +
            ' (* im Hänger, im ersten Bild oder am Ende, nicht gewertet)'
        )
        // Auf welcher Seite entsteht ein Ausreißer? Bild im Strom gegen seine Kennung, Piep im
        // Strom gegen seine Renderzeit (ein Ausreißer zeigt sich nur auf einer Seite)
        const z = diagDaten ? streamZuordnung(diagDaten, r.paare) : null
        if (z) {
          console.log(
            '    je Blitz im Strom: Bild nach der Kennung / Piep nach der Renderzeit (ms): ' +
              z.map((x) => `${x.bildMs ?? '?'}/${x.tonMs ?? '?'}`).join(' ')
          )
        }
        // Zeigte kein paint den Anfang eines Blitzes (der Spiegel schafft auf dem Linux-Runner nur
        // 21 bis 24 Bilder/s), beginnt er im Strom ein oder zwei Bilder später, obwohl jedes Bild
        // an seinem Platz liegt – kein Versatz (gesehen: −70 ms bei sonst −3). Gewertet wird ohne
        // diese Bilder; ein Bild neben seinem Platz bleibt drin. Ohne Diagnose wird nichts abgezogen.
        const ausgelassen = (p) => z?.[r.paare.indexOf(p)]?.ausgelassen ?? 0
        const versatz = (p) => Math.round(p.versatzMs + ausgelassen(p) * BILD_MS)
        if (r.paare.some((p) => ausgelassen(p) > 0)) {
          console.log(
            '    ohne die Bilder vom Anfang des Blitzes, die kein paint zeigte (je Blitz ' +
              r.paare.map(ausgelassen).join(' ') +
              '): Ton − Bild (ms) ' +
              r.paare.map((p) => `${versatz(p)}${gewertet.includes(p) ? '' : '*'}`).join(' ')
          )
        }
        // Ton − Bild zerlegt, je Blitz in drei Teile (Summe = Ton − Bild ohne ausgelassene Bilder):
        // 1. Ton-Takt: Er legt jeden Block an seine Renderzeit plus den Weg des Bildes, der gerade
        //    gilt – „Piep nach der Renderzeit“ minus dieser Weg. Setzt der Ton im Spiegel aus,
        //    liegt er bis zum Nachführen so viel daneben (macOS-Runner, Lauf 47225191053: −22, dann
        //    −40 ms, solange erst ab 40 ms nachgeführt wurde).
        // 2. Kennung: wie weit die Kennung des Blitzbildes vor der Medien-Uhr dieses Bildes liegt,
        //    wie die Diagnose sie im Spiegel misst. Seit ST8 schreibt der Spiegel genau diese Uhr
        //    als Kennung – nur das Zittern beim Lesen bleibt (vorher die Verspätung des Spiegels
        //    gegen ihren Median, bis ±37 ms).
        // 3. Rest: was bleibt – Renderzeit des Pieps gegen die Medien-Uhr des Blitzbildes und das
        //    Bild neben seinem Platz im Takt (der Weg gleicht nur den Mittelwert aus) – klein und
        //    je Lauf gleich.
        if (z) {
          const wegBei = (wand) => wege.filter((w) => w.zeit <= wand).at(-1)
          const zerlegt = r.paare.map((p, i) => {
            const x = z[i]
            if (x.tonMs === null || x.piepAnkunft === null) return '?/?/?'
            const takt = x.tonMs - (wegBei(x.piepAnkunft)?.ms ?? 0)
            const kennung = x.nebenMs === null ? null : -x.nebenMs
            const rest = kennung === null ? '?' : versatz(p) - takt - kennung
            return `${takt}/${kennung ?? '?'}/${rest}${gewertet.includes(p) ? '' : '*'}`
          })
          console.log(
            '    je Blitz zerlegt: Ton-Takt neben der Renderzeit / Kennung vor der Medien-Uhr / ' +
              `Rest (ms): ${zerlegt.join(' ')}`
          )
        }
        // Wanduhr eines Bildes im Strom: wann es beim Empfänger ankam (wenige 100 ms nach dem paint)
        const angekommen = (pts) => {
          const e = m.video.find((x) => x.pts >= pts - 0.001)
          return e ? m.start + e.ankunft : null
        }
        console.log(
          '    s seit dem Start von ffmpeg: Blitze ' +
            r.paare.map((p) => seitStart(angekommen(p.blitz))).join(' ') +
            ' (Ankunft beim Empfänger), Hänger ' +
            haengerBei.map((ms) => seitStart(t0Wand + ms)).join(' ')
        )
        for (const p of r.paare) {
          if (Math.abs(versatz(p)) > LIPPENSYNCHRON_MS) {
            console.log(
              `    Ausreißer bei ${p.blitz.toFixed(2)} s (Ende ${r.ende.toFixed(2)} s), ` +
                `Helligkeit um den Blitz: ${p.hell.join(' ')}`
            )
          }
        }
        assert.ok(gewertet.length >= 5, `nur ${gewertet.length} gewertete Paare`)
        const nachHaenger = gewertet.filter((p) => p.blitz > haengerPts.at(-1))
        assert.ok(nachHaenger.length >= 1, 'kein Paar nach den Hängern')
        for (const p of gewertet) {
          const v = versatz(p)
          assert.ok(
            Math.abs(v) <= LIPPENSYNCHRON_MS,
            `Versatz ${v} ms` + (ausgelassen(p) ? ` (gemessen ${p.versatzMs} ms)` : '')
          )
        }
      }
    ],
    [
      'Import während des Streams: die Zeit im Strom bleibt bei der Uhr (ST9)',
      async () => {
        needClip()
        // Abnahme am 6. Dezember 2026: Während eines Imports kam der Encoder des Streams nicht nach,
        // die Verspätung am Empfänger wuchs von 3 auf 9 s und blieb. Gebremst haben CPU und
        // Speicher (lokal mit einem 4K-Import bis 5,3 s hinter der Uhr) – seit ST9 rechnet, solange
        // eine Ausgabe läuft, je Spur nur ein Auftrag, mit niedriger Priorität und 2 Threads. Hier:
        // zwei Importe auf einmal (Vorgabe der Einstellungen: zwei gleichzeitig), hochkant mit
        // Blur-Rand und Rauschen – ohne ST9 Dekodieren, Filter und Kodieren auf allen Kernen.
        const quellen = []
        for (const name of ['Hochkant A', 'Hochkant B']) {
          const q = join(tmp, `${name}.mp4`)
          execFileSync(ffmpeg, [
            ...['-v', 'error', '-y'],
            ...['-f', 'lavfi', '-i', 'testsrc2=s=1080x1920:r=30:d=20,noise=alls=12:allf=t'],
            ...['-f', 'lavfi', '-i', 'sine=frequency=440:duration=20:sample_rate=48000'],
            ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'],
            ...['-c:a', 'aac', '-ac', '2', '-shortest', q]
          ])
          quellen.push(q)
        }
        // in voller Größe wie bei der Abnahme: Mit 1280 × 720 kopiert der main pro Bild nicht einmal
        // die Hälfte, und der Stand vor ST9 blieb hier bei 0,07 s – mit 1920 × 1080 und der Wand in
        // dieser Größe lag er lokal 4,8 s hinter der Uhr (seit ST9: 0,09 s; CI unter Linux und
        // Windows mit libx264 0,11 bzw. 0,09 s). Ausnahme: ohne GPU-Encoder und mit weniger als
        // 4 Kernen. Der macOS-Runner (3 Kerne, kein VideoToolbox, malt nur 20 Bilder/s) kam mit
        // libx264 in 1920 × 1080 schon VOR dem Import nicht nach (CI 18.12.2026) – das misst den
        // Runner, nicht den Import. Dort 1280 × 720.
        const logDatei = join(ctx.userData, 'avtoolbox-debug.log')
        const { knapp, grenzeS } = streamRechner()
        const VOLL = knapp ? WAND : { width: 1920, height: 1080 }
        console.log(
          `    Stream und Wand ${VOLL.width} × ${VOLL.height}` +
            (knapp ? ` (libx264 und ${availableParallelism()} Kerne)` : '')
        )
        const streamNeu = async (cfg) => {
          await page.evaluate(() => window.api.player.streamStop())
          assert.ok(await waitFor(() => portFree(PLAYER_PORT), 5000), 'Port bleibt belegt')
          const st = await page.evaluate((c) => window.api.player.streamStart(c), cfg)
          assert.equal(st.running, true, st.error ?? '')
        }
        await streamNeu({ ...playerCfg, ...VOLL, bitrateKbps: knapp ? 3000 : 6000 })
        let jobIds = []
        try {
          const logVorher = readFileSync(logDatei, 'utf8').length
          const vorher = (await page.evaluate(() => window.api.player.libraryList())).length
          const t0 = performance.now()
          let ab = null
          let bis = null
          let ohneLuft = false
          const importieren = async () => {
            await sleep(6000)
            // Voraussetzung: Der Stream hält allein mit. Kam er schon vorher nicht nach, gäbe es
            // nichts zu messen – der Schritt wird dann übersprungen, statt den Rechner zu prüfen.
            const bisher = readFileSync(logDatei, 'utf8').slice(logVorher)
            if (/\[player-stream\] ffmpeg kommt nicht nach/.test(bisher)) {
              ohneLuft = true
              return
            }
            ab = (performance.now() - t0) / 1000
            const r = await page.evaluate(
              ([sources, wall]) => window.api.player.import({ sources, fitMode: 'blur', wall }),
              [quellen, VOLL]
            )
            jobIds = r.jobIds
            const fertig = await waitFor(
              async () =>
                (await page.evaluate(() => window.api.player.libraryList())).length >= vorher + 2,
              24_000,
              500
            )
            if (fertig) bis = (performance.now() - t0) / 1000
          }
          const m = await mitschneiden(playerUrl, 30_000, { waehrend: importieren })
          if (ohneLuft) {
            throw new Skip(
              `der Stream kam in ${VOLL.width} × ${VOLL.height} schon ohne Import nicht nach`
            )
          }
          const h = hinterDerUhr(m.video, ab, bis ?? Infinity)
          assert.ok(h, 'kein Bild vor dem Import empfangen')
          const neu = readFileSync(logDatei, 'utf8').slice(logVorher)
          const zeilen = neu
            .split(/\r?\n/)
            .filter((l) =>
              /\[ffmpeg\]|\[player\] Import|\[player-stream\] (ffmpeg|main-Prozess)/.test(l)
            )
          console.log(
            `    Import ${ab.toFixed(1)} → ${bis ? `${bis.toFixed(1)} s` : 'nicht fertig'}; ` +
              `Zeit im Strom bis ${h.max.toFixed(2)} s hinter der Uhr\n` +
              `    je 2 s: ${h.verlauf.map((x) => (x === null ? '–' : x.toFixed(1))).join(' ')}\n` +
              zeilen.map((l) => `      ${l}`).join('\n')
          )
          // Grenze samt Begründung in streamRechner(). Vor ST9 lag der Stream lokal 4,8 s dahinter,
          // bei der Abnahme wuchs die Verspätung von 3 auf 9 s.
          assert.ok(h.max <= grenzeS, `während des Imports ${h.max.toFixed(2)} s hinter der Uhr`)
          assert.match(
            neu,
            /\[player\] Import „Hochkant A[^“]*“: \S+ – .*; niedrige Priorität und \d+ Threads, solange läuft: Video-Player: Stream fürs Heimnetz/
          )
          // fertig rechnen lassen, bevor NDI dazukommt (sonst misst der nächste Schritt den Import mit);
          // nacheinander und mit 2 Threads dauert das auf einem Runner ohne GPU eine Weile
          assert.ok(
            await waitFor(
              async () =>
                (await page.evaluate(() => window.api.player.libraryList())).length >= vorher + 2,
              240_000,
              500
            ),
            'Importe nicht fertig'
          )
        } finally {
          // Scheitert der Schritt vor dem Warten, rechnen die Importe sonst weiter und belegen die
          // Spur – die ST10-Schritte danach scheiterten so auf dem macOS-Runner (CI 18.12.2026).
          // Abbrechen tut einem fertigen Auftrag nichts.
          for (const id of jobIds)
            await page.evaluate((i) => window.api.player.convertCancel(i), id)
          // die folgenden Schritte erwarten den Stream wie vorher
          await streamNeu(playerCfg)
        }
      }
    ],
    [
      'Zwei Streams: ein neuer Import wartet, beide Streams bleiben bei der Uhr (ST10)',
      async () => {
        needClip()
        // Gemessen für ST10 (Dezember 2026): Player- und Timer-Stream je 1920 × 1080 mit einem
        // Import lagen bis 4,5 s hinter der Uhr, auch mit den Grenzen aus ST9; ohne Import 0,05 s.
        // Seither warten neue Aufträge, solange beide senden. Ohne GPU-Encoder 1280 × 720 – zwei
        // Streams mit libx264 in voller Größe prüften sonst den Runner.
        const logDatei = join(ctx.userData, 'avtoolbox-debug.log')
        const { cpu, grenzeS } = streamRechner()
        const G = cpu ? WAND : { width: 1920, height: 1080 }
        const q = join(tmp, 'Wartet A.mp4')
        execFileSync(ffmpeg, [
          ...['-v', 'error', '-y'],
          ...['-f', 'lavfi', '-i', 'testsrc2=s=1080x1920:r=30:d=20,noise=alls=12:allf=t'],
          ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', q]
        ])
        const timerUrl = url
        let jobId = null
        try {
          await page.evaluate(() => window.api.player.streamStop())
          assert.ok(await waitFor(() => portFree(PLAYER_PORT), 5000), 'Port bleibt belegt')
          const sp = await page.evaluate((c) => window.api.player.streamStart(c), {
            ...playerCfg,
            ...G,
            bitrateKbps: cpu ? 3000 : 6000
          })
          assert.equal(sp.running, true, sp.error ?? '')
          const st = await page.evaluate((c) => window.api.timer.streamStart(c), {
            ...cfg,
            ...G,
            fps: 30,
            bitrateKbps: cpu ? 2000 : 4000
          })
          assert.equal(st.running, true, st.error ?? '')
          console.log(`    beide Streams ${G.width} × ${G.height}, Grenze ${grenzeS} s`)
          const logVorher = readFileSync(logDatei, 'utf8').length
          const t0 = performance.now()
          let ab = null
          let ohneLuft = false
          let gesehen = null
          // Basis erst ab 6 s: Beide Encoder starten mit dem Mitschnitt und holen ihren Anlauf auf
          const BASIS_AB = 6
          const importieren = async () => {
            await sleep(12_000)
            // Voraussetzung: Die beiden Streams halten allein mit (sonst misst das den Rechner)
            const bisher = readFileSync(logDatei, 'utf8').slice(logVorher)
            if (/stream\] ffmpeg kommt nicht nach/.test(bisher)) {
              ohneLuft = true
              return
            }
            ab = (performance.now() - t0) / 1000
            const r = await page.evaluate(
              ([sources, wall]) => window.api.player.import({ sources, fitMode: 'blur', wall }),
              [[q], G]
            )
            jobId = r.jobIds[0]
            await waitFor(async () => {
              const j = (await page.evaluate(() => window.api.player.convertList())).find(
                (x) => x.id === jobId
              )
              gesehen = j?.wartet ?? null
              return gesehen !== null
            }, 5000)
          }
          const [mp, mt] = await Promise.all([
            mitschneiden(playerUrl, 26_000, { waehrend: importieren }),
            mitschneiden(timerUrl, 26_000)
          ])
          if (ohneLuft) {
            throw new Skip(
              `zwei Streams in ${G.width} × ${G.height} kamen schon ohne Import nicht nach`
            )
          }
          const hp = hinterDerUhr(mp.video, ab, Infinity, BASIS_AB)
          const ht = hinterDerUhr(mt.video, ab, Infinity, BASIS_AB)
          assert.ok(hp && ht, 'kein Bild vor dem Import empfangen')
          const job = (await page.evaluate(() => window.api.player.convertList())).find(
            (x) => x.id === jobId
          )
          const neu = readFileSync(logDatei, 'utf8').slice(logVorher)
          console.log(
            `    Import ab ${ab.toFixed(1)} s: ${job?.status}${job?.wartet ? ` – ${job.wartet}` : ''}; ` +
              `hinter der Uhr: Player bis ${hp.max.toFixed(2)} s, Timer bis ${ht.max.toFixed(2)} s\n` +
              `    je 2 s Player: ${hp.verlauf.map((x) => (x === null ? '–' : x.toFixed(1))).join(' ')}\n` +
              `    je 2 s Timer: ${ht.verlauf.map((x) => (x === null ? '–' : x.toFixed(1))).join(' ')}\n` +
              neu
                .split(/\r?\n/)
                .filter((l) => /\[player\] (wartet|Import)|stream\] ffmpeg (kommt|läuft)/.test(l))
                .map((l) => `      ${l}`)
                .join('\n')
          )
          // zuerst die Sache selbst – am Stand ohne Warten scheitert der Schritt lokal hier (2,4 s).
          // Auf dem macOS-Runner lagen die Ströme ohne Warten nur 0,51 und 1,06 s zurück (CI
          // 51019775713), kaum mehr als sein Stocken: Dort halten ihn die zwei Prüfungen auf das
          // Warten darunter verlässlich rot, nicht die Zeit.
          assert.ok(hp.max <= grenzeS, `Player-Stream ${hp.max.toFixed(2)} s hinter der Uhr`)
          assert.ok(ht.max <= grenzeS, `Timer-Stream ${ht.max.toFixed(2)} s hinter der Uhr`)
          assert.equal(gesehen, 'Wartet, solange zwei Streams laufen')
          assert.equal(job?.status, 'queued', 'der Import hat nicht gewartet')
          assert.match(
            neu,
            /\[player\] wartet: \S.* – Video-Player: Stream fürs Heimnetz, Stage-Timer: Stream fürs Heimnetz laufen zugleich/
          )
        } finally {
          // erst den Auftrag weg, sonst startet er, sobald der Timer-Stream endet
          if (jobId) await page.evaluate((id) => window.api.player.convertCancel(id), jobId)
          await page.evaluate(() => window.api.timer.streamStop())
          await page.evaluate(() => window.api.player.streamStop())
          assert.ok(await waitFor(() => portFree(PLAYER_PORT), 5000), 'Port bleibt belegt')
          const sp = await page.evaluate((c) => window.api.player.streamStart(c), playerCfg)
          assert.equal(sp.running, true, sp.error ?? '')
        }
      }
    ],
    [
      'Zwei Streams: endet einer, startet der wartende Import; „Trotzdem jetzt“ startet ihn sofort (ST10)',
      async () => {
        needClip()
        const logDatei = join(ctx.userData, 'avtoolbox-debug.log')
        // kleine, kurze Clips: Hier geht es um die Schlange, nicht um Last
        const clip = (name) => {
          const q = join(tmp, `${name}.mp4`)
          execFileSync(ffmpeg, [
            ...['-v', 'error', '-y'],
            ...['-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=3'],
            ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', q]
          ])
          return q
        }
        const auftrag = async (id) =>
          (await page.evaluate(() => window.api.player.convertList())).find((x) => x.id === id)
        const importiere = async (q) =>
          (
            await page.evaluate(
              ([sources, wall]) => window.api.player.import({ sources, fitMode: 'bars', wall }),
              [[q], WAND]
            )
          ).jobIds[0]
        const logVorher = readFileSync(logDatei, 'utf8').length
        const ids = []
        try {
          // der Player-Stream läuft (playerCfg), der Timer kommt dazu
          const st = await page.evaluate((c) => window.api.timer.streamStart(c), cfg)
          assert.equal(st.running, true, st.error ?? '')
          ids.push(await importiere(clip('Wartet B')))
          assert.ok(
            await waitFor(async () => (await auftrag(ids[0]))?.wartet !== undefined, 5000),
            'Import B wartet nicht'
          )
          // ein Stream endet: Der Auftrag startet von selbst (die Schlange fragt im Takt nach)
          await page.evaluate(() => window.api.timer.streamStop())
          assert.ok(
            await waitFor(async () => (await auftrag(ids[0]))?.status !== 'queued', 5000),
            'Import B startet nicht, nachdem der Timer-Stream endete'
          )
          assert.equal((await auftrag(ids[0])).wartet, undefined)
          // fertig rechnen lassen: Solange ein Stream läuft, rechnet je Spur einer (ST9)
          assert.ok(
            await waitFor(async () => (await auftrag(ids[0]))?.status === 'done', 60_000, 500),
            'Import B nicht fertig'
          )
          // wieder zwei Streams: Import C wartet, bis „Trotzdem jetzt“ – geklickt in der Bibliothek
          const st2 = await page.evaluate((c) => window.api.timer.streamStart(c), cfg)
          assert.equal(st2.running, true, st2.error ?? '')
          ids.push(await importiere(clip('Wartet C')))
          await openRoute(page, '/tool/video-player')
          const zeile = page.getByTestId('import-wartet').first()
          await zeile.waitFor({ timeout: 10_000 })
          assert.equal(await zeile.textContent(), 'Wartet, solange zwei Streams laufen')
          await page.getByRole('button', { name: /Wartet C.*trotzdem jetzt starten/ }).click()
          assert.ok(
            await waitFor(async () => (await auftrag(ids[1]))?.status !== 'queued', 3000),
            '„Trotzdem jetzt“ startet Import C nicht'
          )
          assert.ok(
            await waitFor(
              async () => (await Promise.all(ids.map(auftrag))).every((j) => j?.status === 'done'),
              60_000,
              500
            ),
            'Importe B und C nicht fertig'
          )
          const neu = readFileSync(logDatei, 'utf8').slice(logVorher)
          console.log(
            neu
              .split(/\r?\n/)
              .filter((l) => /\[player\] (wartet|Import)/.test(l))
              .map((l) => `      ${l}`)
              .join('\n')
          )
          assert.match(
            neu,
            /\[player\] wartet nicht mehr: \S.*Wartet B.* – nur noch ein Werkzeug sendet/
          )
          assert.match(neu, /\[player\] wartet nicht mehr: \S.*Wartet C.* – „Trotzdem jetzt“/)
        } finally {
          for (const id of ids) await page.evaluate((i) => window.api.player.convertCancel(i), id)
          await page.evaluate(() => window.api.timer.streamStop())
          await openRoute(page, '/')
        }
      }
    ],
    [
      'Player: NDI mit Ton läuft parallel aus demselben Fenster, der Stream weiter',
      async () => {
        needClip()
        if (!(await ndiVerfuegbar())) throw new Skip('kein NDI-Binding (npm run ndi:setup)')
        const ndiStatus = () => page.evaluate(() => window.api.player.ndiStatus())
        const st = await page.evaluate(() =>
          window.api.player.ndiStart({
            name: 'Mottulbox E2E Player',
            width: 1280,
            height: 720,
            fps: 30,
            fit: 'fill',
            audio: true
          })
        )
        assert.equal(st.running, true, st.error ?? '')
        assert.equal(await offscreenWindows(), 1)
        assert.ok(
          await waitFor(async () => {
            const s = await ndiStatus()
            return s.framesSent > 10 && s.audioChunks > 10
          }, 15_000),
          'NDI bekommt weder Bild noch Ton aus der gemeinsamen Erfassung'
        )
        const streams = await probeAlle(playerUrl)
        assert.deepEqual(streams.map((x) => x.codec_name).sort(), ['aac', 'h264'])
      }
    ],
    [
      'Stopp: NDI geht, das Fenster bleibt für den Stream; danach Fenster weg, Port frei',
      async () => {
        needClip()
        await page.evaluate(() => window.api.player.ndiStop())
        assert.equal(await offscreenWindows(), 1)
        const st = await page.evaluate(() => window.api.player.streamStop())
        assert.equal(st.running, false)
        assert.ok(await waitFor(async () => (await offscreenWindows()) === 0, 5000))
        assert.ok(await waitFor(() => portFree(PLAYER_PORT), 5000), 'Port bleibt belegt')
        assert.equal((await page.evaluate(() => window.api.player.getState())).streamActive, false)
      }
    ]
  ])
} finally {
  await ctx.close()
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}

// Bildschirm-Skalierung 150 %: Das Offscreen-Fenster malt dann nicht genau in der eingestellten
// Größe (gemessen 641 × 362 statt 640 × 360). Stufe 1 skalierte deshalb JEDES Bild im
// main-Prozess zurück – bei jeder Skalierung über 100 % (Verdacht für die Hänger). Jetzt bekommt
// ffmpeg das Bild, wie es kommt, und skaliert selbst.
const hidpi = await launchApp({ args: ['--force-device-scale-factor=1.5'] })
try {
  await runSteps('Stream bei Bildschirm-Skalierung 150 %', [
    [
      'ffmpeg bekommt das Bild ungeändert, der Empfänger die eingestellte Größe',
      async () => {
        needFfmpeg()
        const st = await hidpi.page.evaluate((c) => window.api.timer.streamStart(c), cfg)
        assert.equal(st.running, true, st.error ?? '')
        const s = await probe()
        assert.equal(s.codec_name, 'h264')
        assert.deepEqual([s.width, s.height], [640, 360])
        await hidpi.page.evaluate(() => window.api.timer.streamStop())
        // Die letzte Startzeile nennt die Eingangsgröße. Kam der Empfänger vor dem ersten Bild,
        // startete ffmpeg zuerst in der eingestellten Größe und danach neu – auch das ist recht.
        const log = readFileSync(join(hidpi.userData, 'avtoolbox-debug.log'), 'utf8')
        const starts = [...log.matchAll(/\[timer-stream\] ffmpeg läuft: \S+ (\d+)x(\d+)/g)]
        assert.ok(starts.length, 'keine Logzeile „ffmpeg läuft“')
        const [, w, h] = starts.at(-1)
        if (w === '640' && h === '360') throw new Skip('Electron malt genau 640 × 360')
        console.log(`    paint-Bild ${w} × ${h}, ffmpeg skaliert auf 640 × 360`)
      }
    ]
  ])
} finally {
  await hidpi.close()
}
