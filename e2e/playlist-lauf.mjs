// Die Playlist des Video-Players läuft weiter, gleich welches Fenster offen ist (B60): Es schaltet
// immer genau einer weiter – das Ausgabefenster, sonst der Spiegel von NDI und Stream, sonst die
// Vorschau im Werkzeug (treiber in src/shared/player.ts). Jeder Titel kommt genau einmal, auch wenn
// Fenster auf- und zugehen; zeigt den Player nichts mehr, hält er an. Auch ausgeblendet treibt die
// Vorschau weiter (B25), und nach einem Neustart der App bleibt sie ausgeblendet.
//
// Still, auch lokal: Die Videos haben eine Tonspur voller Stille (mit ihr hängt der Spiegel an der
// Tonausgabe des Rechners), die Ausgabe geht nur als Fenster auf. Dem Stream sieht niemand zu, ffmpeg
// kodiert also nichts; er steht hier für beide, NDI nutzt denselben Spiegel. Braucht das gebündelte
// ffmpeg für die Testmedien.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  aufraeumen,
  findFfmpeg,
  launchApp,
  openRoute,
  portFree,
  runSteps,
  Skip,
  sleep,
  waitFor
} from './harness.mjs'

const ffmpeg = findFfmpeg()
// Eigener Benutzerordner: Der letzte Schritt startet die App darin noch einmal
const userData = mkdtempSync(join(tmpdir(), 'mottulbox-playlist-'))
writeFileSync(join(userData, 'settings.json'), JSON.stringify({ ytdlpAutoUpdate: false }))
let ctx = await launchApp({ userData })
let { app, page } = ctx
const PORT = 18096
const WERKZEUG = '/tool/video-player'

const medien = {}
const brauchtMedien = () => {
  if (!ffmpeg) throw new Skip('kein gebündeltes ffmpeg')
  assert.equal(Object.keys(medien).length, 7, 'Testmedien nicht im Player')
}

const cmd = (c) => page.evaluate((x) => window.api.player.command(x), c)
const zustand = () => page.evaluate(() => window.api.player.getState())
const vorschau = (p = page) => p.getByTestId('vorschau')

async function werkzeugAuf() {
  await openRoute(page, WERKZEUG)
  await vorschau().waitFor({ state: 'attached' }) // auch ausgeblendet
}
const vorschauKnopf = (was) => page.getByRole('button', { name: `Vorschau ${was}` })
async function vorschauZeigen(an) {
  await vorschauKnopf(an ? 'einblenden' : 'ausblenden').click()
  await vorschau().waitFor({ state: an ? 'visible' : 'hidden' })
}
const werkzeugZu = () => openRoute(page, '/')

/** Seite eines Fensters, das nicht das Hauptfenster ist: '/player-ndi' (Spiegel), '/player-output' */
const seite = (route) => app.windows().find((w) => w.url().split('#')[1]?.startsWith(route))
/** Wartet, bis das aktuelle Video dort läuft bzw. zu Ende ist. Die Stelle allein sagt es nicht:
 *  `currentTime` nennt schon vor dem Laden, wo es beginnen soll */
const video = (route, zustand) =>
  waitFor(
    () =>
      seite(route)
        ?.evaluate(
          (wie) =>
            [...document.querySelectorAll('video')].some((v) =>
              wie === 'zu Ende' ? v.ended : !v.paused && v.readyState > 2 && v.currentTime > 0
            ),
          zustand
        )
        .catch(() => false),
    10_000,
    50
  )

async function streamAn() {
  if ((await zustand()).streamActive) return
  const st = await page.evaluate(async (port) => {
    const { player } = await window.api.getSettings()
    return window.api.player.streamStart({ ...player.stream, port, width: 640, height: 360 })
  }, PORT)
  assert.equal(st.running, true, st.error ?? '')
}
async function streamAus() {
  await page.evaluate(() => window.api.player.streamStop())
  assert.equal((await zustand()).streamActive, false)
}
async function ausgabe(auf) {
  await page.evaluate(
    (a) => (a ? window.api.player.openOutput('fenster') : window.api.player.closeOutput()),
    auf
  )
}

/**
 * Playlist von vorn starten und mitschreiben, was der main allen meldet: jeden Titelwechsel, und
 * wo die Position mitten in einem Titel zurückfällt (dann begann er neu).
 */
async function spiele(ids, bildSek = 1) {
  await cmd({ type: 'setImageDuration', seconds: bildSek })
  await page.evaluate(() => {
    const lauf = (window.__lauf ??= {})
    lauf.titel = []
    lauf.zurueck = []
    lauf.stelle = 0
    if (lauf.an) return
    lauf.an = true
    let marke = null
    window.api.player.onState((s) => {
      if (s.seekSeq === marke) return
      marke = s.seekSeq
      lauf.stelle = s.positionSec
      lauf.titel.push({ platz: s.index, ms: performance.now() })
    })
    window.api.player.onTick(({ positionSec }) => {
      if (positionSec < lauf.stelle - 0.4)
        lauf.zurueck.push(`${lauf.stelle.toFixed(1)} → ${positionSec.toFixed(1)} s`)
      lauf.stelle = positionSec
    })
  })
  await cmd({ type: 'replace', mediaIds: ids })
}
const titel = () => page.evaluate(() => window.__lauf.titel)
/** Die zuletzt gemeldete Stelle. `zustand()` rechnet zwischen zwei Meldungen weiter (B67), auch wenn
 *  gar nichts mehr spielt – dass etwas läuft, beweisen nur die Meldungen */
const gemeldet = () => page.evaluate(() => window.__lauf.stelle)

/**
 * Die Playlist läuft `n` Titel weiter als jetzt, und zwar der Reihe nach: Bisher kam jeder genau
 * einmal, keiner war nur kurz da und keiner begann von vorn. `kurz`: kürzester Titel in Sekunden.
 */
async function laeuftWeiter(n, was, kurz = 1) {
  const soll = (await titel()).length + n
  await waitFor(async () => (await titel()).length >= soll, n * 6_000, 50)
  const t = await titel()
  const verlauf = t.map((x, i) =>
    i === 0 ? x.platz : `${x.platz} (nach ${((x.ms - t[i - 1].ms) / 1000).toFixed(1)} s)`
  )
  const bild = `${was}: ${verlauf.join(', ')}`
  assert.ok(t.length >= soll, `${bild} – bleibt stehen`)
  const { playlist } = await zustand()
  for (let i = 1; i < t.length; i++) {
    assert.equal(t[i].platz, (t[i - 1].platz + 1) % playlist.length, `${bild} – falsche Folge`)
    assert.ok(t[i].ms - t[i - 1].ms > kurz * 800, `${bild} – ein Titel fiel aus`)
  }
  const zurueck = await page.evaluate(() => window.__lauf.zurueck)
  assert.deepEqual(zurueck, [], `${bild} – ein Titel begann neu`)
}

/** Um so viele Sekunden liegt das lange Video in `p` vor (+) oder hinter (−) dem in `gegen` */
async function versatz(p, gegen) {
  // Stelle minus Uhrzeit: So zählt nicht mit, dass nacheinander gelesen wird
  const stelle = (x) =>
    x.evaluate(() => {
      const v = [...document.querySelectorAll('video')].find((v) => v.duration > 40)
      return v ? v.currentTime + (Date.now() % 1e8) / -1000 : NaN
    })
  return (await stelle(p)) - (await stelle(gegen))
}

/** Tempo des Videos im Spiegel, gemessen über `sek` Sekunden: 1 = so schnell wie die Uhr */
async function tempoImSpiegel(sek) {
  const stand = () =>
    seite('/player-ndi').evaluate(() => {
      const v = [...document.querySelectorAll('video')].find((v) => !v.paused)
      return { video: v?.currentTime ?? 0, uhr: performance.now() / 1000 }
    })
  const vorher = await stand()
  await sleep(sek * 1000)
  const nachher = await stand()
  return (nachher.video - vorher.video) / (nachher.uhr - vorher.uhr)
}

/** Letzte Zeile des Wachhaltens im Protokoll (der Abgleich im main läuft alle drei Sekunden) */
const wachZeile = () =>
  readFileSync(join(userData, 'avtoolbox-debug.log'), 'utf8')
    .split(/\r?\n/)
    .filter((z) => z.includes('[wach]'))
    .pop() ?? ''

try {
  await page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 15_000 })

  await runSteps('Video-Player: Die Playlist läuft weiter', [
    [
      'Vorbereitung: drei Bilder und vier Videos mit stiller Tonspur, das letzte 50 s lang',
      async () => {
        if (!ffmpeg) throw new Skip('kein gebündeltes ffmpeg')
        assert.equal(await portFree(PORT), true, `Port ${PORT} ist belegt`)
        const lavfi = ['-v', 'error', '-y', '-f', 'lavfi', '-i']
        const bild = (nr, farbe) => {
          const datei = join(userData, `Bild ${nr}.png`)
          execFileSync(ffmpeg, [
            ...lavfi,
            `color=c=${farbe}:s=640x360`,
            ...['-frames:v', '1', datei]
          ])
          return datei
        }
        const film = (nr, sek) => {
          const datei = join(userData, `Film ${nr}.mp4`)
          execFileSync(ffmpeg, [
            ...[...lavfi, `testsrc2=s=640x360:r=30:d=${sek}`],
            ...['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest', '-c:a', 'aac'],
            ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', datei]
          ])
          return datei
        }
        const quellen = [
          ...['red', 'green', 'blue'].map((farbe, i) => bild(i + 1, farbe)),
          ...[2, 2, 2, 50].map((sek, i) => film(i + 1, sek))
        ]
        await page.evaluate(
          (sources) =>
            window.api.player.import({
              sources,
              fitMode: 'original',
              wall: { width: 640, height: 360 }
            }),
          quellen
        )
        const liste = () => page.evaluate(() => window.api.player.libraryList())
        await waitFor(async () => (await liste()).length === 7, 60_000)
        for (const m of await liste()) medien[m.title.slice(0, 6)] = m.id
        await cmd({ type: 'setTransition', transition: 'cut' })
        brauchtMedien()
      }
    ],
    [
      'nur der Stream, Werkzeug zu: Die Bilder laufen durch, auch wenn es auf- und zugeht',
      async () => {
        brauchtMedien()
        await werkzeugZu()
        await streamAn()
        await spiele([medien['Bild 1'], medien['Bild 2'], medien['Bild 3']])
        await laeuftWeiter(3, 'Werkzeug zu')
        await werkzeugAuf()
        await laeuftWeiter(2, 'Werkzeug geöffnet')
        await werkzeugZu()
        await laeuftWeiter(3, 'Werkzeug geschlossen')
      }
    ],
    [
      // Ein minimiertes oder verdecktes Fenster hält Chromium an: seine Videos stehen, seine Takte
      // laufen viermal langsamer. Playwright hält jede Seite sichtbar – hier steht die Vorschau
      // deshalb von Hand. Vorher blieb der Stream mit ihr stehen.
      'nur der Stream, das Fenster mit dem Werkzeug minimiert: Die Videos laufen durch',
      async () => {
        brauchtMedien()
        await streamAn()
        await werkzeugAuf()
        await page.evaluate(() => {
          window.__halt = setInterval(() => {
            for (const v of document.querySelectorAll('[data-testid="vorschau"] video')) v.pause()
          }, 20)
        })
        try {
          await spiele([medien['Film 1'], medien['Film 2'], medien['Film 3']])
          await laeuftWeiter(3, 'Vorschau steht', 2)
        } finally {
          await page.evaluate(() => clearInterval(window.__halt))
        }
      }
    ],
    [
      'Ausgabefenster auf und wieder zu, der Stream läuft weiter: Kein Bild beginnt neu',
      async () => {
        brauchtMedien()
        await werkzeugZu()
        await streamAn()
        await spiele([medien['Bild 1'], medien['Bild 2'], medien['Bild 3']], 4)
        const bei = (sek) => waitFor(async () => (await gemeldet()) >= sek && sek, 10_000, 50)
        assert.ok(await bei(1), 'die Standzeit zählt nicht')
        await ausgabe(true)
        assert.ok(await waitFor(() => seite('/player-output'), 10_000, 50))
        assert.ok(await bei(2), 'im Ausgabefenster zählt sie nicht weiter')
        await ausgabe(false)
        await laeuftWeiter(1, 'Ausgabe wieder zu', 4)
        assert.equal((await titel()).at(-1).platz, 1)
      }
    ],
    [
      // Solange das Fenster lädt, meldet niemand, wo der Titel ist. Vorher begann die Ausgabe an der
      // Stelle vom Klick, und die Uhr fiel mit ihr zurück (B67). Das Laden dauert hier 3 s länger.
      'das Ausgabefenster lädt langsam, der Stream läuft: Es beginnt dort, wo der Stream ist',
      async () => {
        brauchtMedien()
        await werkzeugZu()
        await streamAn()
        await spiele([medien['Film 4'], medien['Bild 1']])
        assert.ok(await video('/player-ndi', 'läuft'), 'der Spiegel spielt nicht')
        assert.ok(await waitFor(async () => (await gemeldet()) > 1, 10_000, 50))
        const langsam = (an) =>
          app.evaluate(({ BrowserWindow }, an) => {
            const { prototype } = BrowserWindow
            if (!an) return globalThis.__laden.forEach(([art, fn]) => (prototype[art] = fn))
            globalThis.__laden = ['loadFile', 'loadURL'].map((art) => [art, prototype[art]])
            for (const [art, fn] of globalThis.__laden)
              prototype[art] = async function (...was) {
                await new Promise((r) => setTimeout(r, 3_000))
                return fn.apply(this, was)
              }
          }, an)
        await langsam(true)
        try {
          await ausgabe(true)
          assert.ok(await video('/player-output', 'läuft'), 'Ausgabe spielt nicht')
          const daneben = await versatz(seite('/player-output'), seite('/player-ndi'))
          console.log(`    Ausgabe gegen Stream: ${daneben.toFixed(2)} s`)
          assert.ok(Math.abs(daneben) < 1.5, `${daneben.toFixed(1)} s neben dem Stream`)
        } finally {
          await langsam(false)
          await ausgabe(false)
        }
      }
    ],
    [
      'das Ausgabefenster geht zu, und das Video im Spiegel ist schon zu Ende: Es geht weiter',
      async () => {
        brauchtMedien()
        await werkzeugZu()
        await streamAn()
        await ausgabe(true)
        await spiele([medien['Film 1'], medien['Film 2'], medien['Film 3']])
        assert.ok(await video('/player-output', 'läuft'), 'Ausgabe spielt nicht')
        // Das Ausgabefenster hängt hinterher – der Spiegel ist vor ihm fertig
        await seite('/player-output').evaluate(() => {
          for (const v of document.querySelectorAll('video')) v.pause()
        })
        assert.ok(await video('/player-ndi', 'zu Ende'), 'der Spiegel spielt nicht bis zum Ende')
        assert.equal((await zustand()).index, 0, 'weitergeschaltet hat, wer nur mitzeigt')
        await ausgabe(false)
        await laeuftWeiter(3, 'Ausgabe zu', 2)
      }
    ],
    [
      'das Werkzeug in zwei Fenstern: Kein Titel fällt aus',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugAuf()
        const geoeffnet = app.waitForEvent('window')
        await page.evaluate(() => window.api.openToolWindow('video-player'))
        const zweites = await geoeffnet
        await vorschau(zweites).waitFor()
        await spiele([medien['Film 1'], medien['Film 2'], medien['Film 3']])
        await laeuftWeiter(4, 'zwei Fenster', 2)
        await werkzeugZu()
        await laeuftWeiter(1, 'im Hauptfenster geschlossen', 2)
        // erst mit dem letzten Fenster hält er an
        await zweites.close()
        const steht = await waitFor(async () => !(await zustand()).playing, 3_000, 50)
        assert.ok(steht, 'das letzte Fenster ist zu, und er spielt weiter')
      }
    ],
    [
      'derselbe Titel zweimal hintereinander läuft zweimal',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugAuf()
        await spiele([medien['Film 1'], medien['Film 1'], medien['Film 2']])
        await laeuftWeiter(4, 'doppelter Titel', 2)
      }
    ],
    [
      'nichts sendet, die Vorschau ausgeblendet: Bilder und Videos laufen durch, auch beim Aus- und Einblenden',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugAuf()
        await spiele([medien['Film 1'], medien['Bild 1'], medien['Film 2'], medien['Bild 2']])
        await vorschauZeigen(false)
        try {
          await laeuftWeiter(5, 'ausgeblendet')
        } finally {
          await vorschauZeigen(true)
        }
        await laeuftWeiter(2, 'wieder eingeblendet')
      }
    ],
    [
      'Ausgabe offen, die Live-Vorschau ausgeblendet: Das Ausgabefenster spielt weiter, die Vorschau dekodiert nichts mehr',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugAuf()
        await ausgabe(true)
        try {
          assert.ok(await waitFor(() => seite('/player-output'), 10_000, 50))
          await spiele([medien['Film 1'], medien['Film 2'], medien['Film 3']])
          assert.ok(await video('/player-output', 'läuft'), 'Ausgabe spielt nicht')
          const videos = () => vorschau().locator('video').count()
          await vorschau().getByRole('button', { name: 'Live-Vorschau' }).click()
          assert.ok(await waitFor(async () => (await videos()) > 0, 5_000, 50), 'nicht live')
          await vorschauZeigen(false)
          assert.equal(await videos(), 0, 'das Video läuft unsichtbar ein zweites Mal')
          await laeuftWeiter(2, 'Ausgabe mit ausgeblendeter Vorschau', 2)
          await vorschauZeigen(true)
          assert.ok(await videos(), 'eingeblendet nicht mehr live')
          await laeuftWeiter(1, 'wieder eingeblendet', 2)
        } finally {
          await ausgabe(false)
        }
      }
    ],
    [
      // Zeigt die Vorschau nur stumm mit, hält Chromium sie im minimierten Fenster an. Vorher lief sie
      // danach um diese Zeit versetzt weiter, mit jedem Mal mehr. Angehalten wird hier von Hand.
      'Ausgabe offen, das Fenster mit der Live-Vorschau war minimiert: Sie zeigt gleich wieder, was auf der Wand läuft',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugAuf()
        await ausgabe(true)
        try {
          assert.ok(await waitFor(() => seite('/player-output'), 10_000, 50))
          await spiele([medien['Film 4'], medien['Bild 1']])
          assert.ok(await video('/player-output', 'läuft'), 'Ausgabe spielt nicht')
          // seit dem Schritt davor ist sie live
          const daneben = () => versatz(page, seite('/player-output'))
          assert.ok(await waitFor(async () => Math.abs(await daneben()) < 0.5, 5_000, 100))
          for (const mal of [1, 2]) {
            await vorschau().evaluate(async (e) => {
              const v = [...e.querySelectorAll('video')].find((v) => v.duration > 40)
              // stehen bleiben und verdeckt sein, bis sie wieder gezeigt wird
              Object.defineProperty(document, 'hidden', { value: true, configurable: true })
              const halt = setInterval(() => v.pause(), 20)
              await new Promise((r) => setTimeout(r, 2_500))
              clearInterval(halt)
              delete document.hidden
              await v.play()
              document.dispatchEvent(new Event('visibilitychange'))
            })
            const gleich = await waitFor(async () => Math.abs(await daneben()) < 0.5, 1_500, 50)
            assert.ok(
              gleich,
              `beim ${mal}. Mal ${(await daneben()).toFixed(1)} s neben der Ausgabe`
            )
          }
        } finally {
          await ausgabe(false)
        }
      }
    ],
    [
      // Was ein minimiertes Fenster wirklich tut, sieht man unter Playwright nicht (es hält jede Seite
      // sichtbar) – geprüft wird, was der main dem Fenster erlaubt.
      'das Fenster mit dem Werkzeug läuft auch minimiert weiter, solange die Vorschau treibt – sonst darf es ruhen',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugAuf()
        const darfRuhen = () =>
          app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows()
              .find((w) => /#\/(tool\/video-player)?$/.test(w.webContents.getURL()))
              .webContents.getBackgroundThrottling()
          )
        const wird = (soll, wann) =>
          waitFor(async () => (await darfRuhen()) === soll, 3_000, 50).then((ok) =>
            assert.ok(ok, `${wann}: ${soll ? 'wird wachgehalten' : 'darf ruhen'}`)
          )
        await spiele([medien['Film 4'], medien['Bild 1']])
        await wird(false, 'nichts sendet, sie spielt')
        await cmd({ type: 'pause' })
        await wird(true, 'angehalten')
        await cmd({ type: 'play' })
        await wird(false, 'spielt wieder')
        await streamAn()
        await wird(true, 'der Stream treibt, sie ist stumm')
        await streamAus()
        await wird(false, 'der Stream ist aus')
        await werkzeugZu()
        await wird(true, 'Werkzeug zu')
      }
    ],
    [
      'Werkzeug zu, nichts sendet: angehalten an derselben Stelle, der Rechner darf schlafen',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugAuf()
        await spiele([medien['Bild 1'], medien['Bild 2']], 60)
        assert.ok(await waitFor(() => wachZeile().includes('bleibt wach'), 8_000), wachZeile())
        assert.ok(await waitFor(async () => (await gemeldet()) > 1, 5_000, 50))
        await werkzeugZu()
        assert.ok(await waitFor(async () => !(await zustand()).playing, 3_000, 50), 'spielt weiter')
        const { positionSec } = await zustand()
        assert.ok(positionSec > 1, `die Stelle ist weg: ${positionSec}`)
        assert.ok(await waitFor(() => wachZeile().includes('wieder frei'), 8_000), wachZeile())
        // Wieder geöffnet: Er steht noch dort und läuft erst auf Knopfdruck weiter
        await werkzeugAuf()
        assert.deepEqual(
          (({ playing, positionSec }) => ({ playing, positionSec }))(await zustand()),
          { playing: false, positionSec }
        )
        await cmd({ type: 'play' })
        const weiter = await waitFor(async () => (await gemeldet()) > positionSec + 0.4, 3_000, 50)
        assert.ok(weiter, 'auf „Play“ geht es nicht weiter')
        assert.deepEqual(await page.evaluate(() => window.__lauf.zurueck), [], 'begann von vorn')
      }
    ],
    [
      // Der Spiegel ist immer still. Nach 30 s Stille nimmt Chromium statt der Tonausgabe einen
      // Zeitgeber, und am Mac ging der nach – ein Video mit Tonspur lief dann zu langsam.
      'nur der Stream, ein langes Video: Nach 30 s läuft es noch in seinem Tempo',
      async () => {
        brauchtMedien()
        await streamAus()
        await werkzeugZu()
        await streamAn()
        const beginn = performance.now()
        await spiele([medien['Film 4']])
        assert.ok(await video('/player-ndi', 'läuft'), 'der Spiegel spielt nicht')
        const vorher = await tempoImSpiegel(6)
        await sleep(Math.max(0, 33_000 - (performance.now() - beginn)))
        const nachher = await tempoImSpiegel(6)
        console.log(
          `    Tempo des Videos: anfangs ${vorher.toFixed(2)}, nach 33 s ${nachher.toFixed(2)}`
        )
        // Unter Linux und Windows immer 1,00. Die Macs der CI stocken zuweilen, auch schon am Anfang:
        // 0,85 bis 1,00 auf 23 Rechnern, mit dem Fehler 0,44 und 0,63 (CI 51993736094)
        const mindestens = process.platform === 'darwin' ? 0.75 : 0.9
        assert.ok(
          nachher > mindestens && nachher < 1.1,
          `nach 33 s Tempo ${nachher.toFixed(2)} statt 1`
        )
      }
    ],
    [
      // Neu gestartet mit Chromiums Schalter, der jede Tonausgabe scheitern lässt. Der Ton-Abgriff
      // stand dann, und mit ihm jedes Video mit Tonspur: Der Stream zeigte sein erstes Bild. Am Mac
      // geht es stumm weiter (PlayerNdiOutput), und der Stream sagt das.
      'ein Rechner ohne Tonausgabe: Der Stream und mit ihm die Playlist laufen trotzdem; die Vorschau bleibt nach dem Neustart ausgeblendet',
      async () => {
        brauchtMedien()
        await werkzeugAuf()
        await vorschauZeigen(false)
        await ctx.close()
        ctx = await launchApp({ userData, args: ['--fail-audio-stream-creation'] })
        ;({ app, page } = ctx)
        await page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 15_000 })
        await werkzeugAuf()
        await vorschauKnopf('einblenden').waitFor()
        assert.equal(await vorschau().isVisible(), false, 'wieder eingeblendet')
        await streamAn()
        await spiele([medien['Film 1'], medien['Film 2'], medien['Film 3']])
        await laeuftWeiter(3, 'ohne Tonausgabe', 2)
        const { error } = await page.evaluate(() => window.api.player.streamStatus())
        if (process.platform === 'darwin') assert.match(error ?? '', /ohne Ton/)
        else assert.equal(error, null)
      }
    ],
    [
      // Der Spiegel lädt erst sein AudioWorklet. Startete das erste Video vorher, spielte es über die
      // Tonausgabe des Rechners – ohne eine scheiterte es (AUDIO_RENDERER_ERROR), der Stream blieb
      // stumm, und die Playlist stand. Auf einem langsamen Rechner kam das von selbst vor.
      'ohne Tonausgabe, und der Ton-Abgriff braucht lange (B65): Das Video wartet nicht auf ihn und scheitert nicht',
      async () => {
        brauchtMedien()
        await streamAus()
        await app.context().addInitScript(() => {
          const laden = AudioWorklet.prototype.addModule
          AudioWorklet.prototype.addModule = async function (...x) {
            await new Promise((r) => setTimeout(r, 1500))
            return laden.apply(this, x)
          }
          window.__videoFehler = []
          document.addEventListener(
            'error',
            (e) => {
              if (e.target instanceof HTMLVideoElement)
                window.__videoFehler.push(e.target.error?.message)
            },
            true
          )
        })
        await streamAn()
        await spiele([medien['Film 1'], medien['Film 2'], medien['Film 3']])
        await laeuftWeiter(3, 'mit langsamem Ton-Abgriff', 2)
        assert.deepEqual(await seite('/player-ndi').evaluate(() => window.__videoFehler), [])
        const { error } = await page.evaluate(() => window.api.player.streamStatus())
        if (process.platform === 'darwin') assert.match(error ?? '', /ohne Ton/)
        else assert.equal(error, null)
      }
    ]
  ])
} finally {
  await ctx.close()
  aufraeumen(userData)
}
