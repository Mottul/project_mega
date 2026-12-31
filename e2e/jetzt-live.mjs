// Leiste „Jetzt live“ auf dem Startbildschirm (F25) in der echten App: Sie ist nur da, solange etwas
// hinausgeht, nennt Werkzeug, Ziel und was läuft (die Restzeit zählt mit), und „Beenden“ fragt
// einmal nach und beendet genau diese Ausgabe – auch Ton, der in einem anderen Fenster entsteht.
// Welche Wege es gibt und was der main dabei prüft: services/live/jetztLive.test.ts; die Texte:
// launcher/liveText.test.ts.
//
// Die Ausgaben gehen nur als Fenster auf, nie im Vollbild, Clip und Jingle sind stumm. Nur der
// Testton ist kurz zu hören (unsichtbar gestartet nicht, Skill electron-e2e).

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  findFfmpeg,
  launchApp,
  openRoute,
  resolveConfirm,
  runSteps,
  Skip,
  sleep,
  stubConfirm,
  waitFor
} from './harness.mjs'

const ctx = await launchApp()
const { app, page } = ctx

const leiste = () => page.getByTestId('jetzt-live')
const feld = (i = 0) => page.getByTestId('live-feld').nth(i)
/** „Beenden“ im Feld mit diesem Namen, z. B. „Stage-Timer · Fenster“ */
const beenden = (name) => page.getByRole('button', { name: `Beenden: ${name}`, exact: true })

/** Je Feld eine Zeile, wie es dasteht: „Stage-Timer · Fenster | Begrüßung · noch 29:59“ */
const felder = () =>
  page
    .getByTestId('live-feld')
    .evaluateAll((alle) =>
      alle.map((f) =>
        [...f.querySelector('button > span').children].map((zeile) => zeile.textContent).join(' | ')
      )
    )

/** Wartet, bis die Leiste genau diese Felder zeigt (Text oder Muster je Feld); ohne Angabe: weg */
async function zeigt(...soll) {
  let ist = []
  const passt = await waitFor(
    async () => {
      ist = await felder()
      return (
        ist.length === soll.length &&
        soll.every((s, i) => (s instanceof RegExp ? s.test(ist[i]) : s === ist[i]))
      )
    },
    5_000,
    50
  )
  assert.ok(passt, `die Leiste zeigt ${JSON.stringify(ist)}, erwartet: ${soll.join(' // ')}`)
  assert.equal(await leiste().count(), soll.length > 0 ? 1 : 0)
}

/** Offene Ausgabefenster, z. B. ['/output', '/timer-output'] */
const ausgaben = () =>
  app
    .windows()
    .map((w) => w.url().split('#')[1] ?? '')
    .filter((route) => route.endsWith('output'))
    .sort()
async function ausgabenWerden(soll) {
  await waitFor(() => ausgaben().join() === soll.join(), 5_000, 50)
  assert.deepEqual(ausgaben(), soll)
}

/** Rückfragen mitschreiben und offen halten, bis `resolveConfirm` sie beantwortet */
const fragenHalten = () =>
  app.evaluate(({ dialog }) => {
    globalThis.__fragen = []
    dialog.showMessageBox = (...args) => {
      const { message, detail, buttons, defaultId, cancelId } = args.at(-1)
      globalThis.__fragen.push({ text: `${message} ${detail}`, buttons, defaultId, cancelId })
      return new Promise((resolve) => {
        globalThis.__answer = resolve
      })
    }
  })
const fragen = () => app.evaluate(() => globalThis.__fragen)
async function fragenWerden(...soll) {
  await waitFor(async () => (await fragen()).length >= soll.length, 5_000, 50)
  assert.deepEqual(
    (await fragen()).map((f) => f.text),
    soll
  )
}

/** Meldung an alle Fenster, als käme sie aus dem main */
const melde = (kanal, nutzlast) =>
  app.evaluate(
    ({ BrowserWindow }, meldung) => {
      for (const w of BrowserWindow.getAllWindows()) w.webContents.send(...meldung)
    },
    [kanal, nutzlast]
  )

const testbildAuf = (pattern) =>
  page.evaluate((p) => {
    const bild = { pattern: p, width: 1920, height: 1080, solid: 'white', gridSpacing: 64 }
    return window.api.patterns.open(bild, 'fenster')
  }, pattern)
const timer = (cmd) => page.evaluate((c) => window.api.timer.command(c), cmd)
const TESTBILD = 'Testbild · Fenster | Gitter / Kreuzraster · 1920 × 1080'
const TIMER = /^Stage-Timer · Fenster \| Begrüßung · noch 2\d:\d\d$/

/** Werkzeug in seinem eigenen Fenster öffnen, der Startbildschirm bleibt stehen */
async function eigenesFenster(id) {
  const geoeffnet = app.waitForEvent('window')
  await page.evaluate((t) => window.api.openToolWindow(t), id)
  const w = await geoeffnet
  await w.waitForLoadState()
  return w
}

/** Farbe eines Elements gegen ein Probe-Element mit dieser Klasse */
const farbeIst = (locator, eigenschaft, klasse) =>
  locator.evaluate(
    (el, [eigenschaft, klasse]) => {
      const probe = document.createElement('div')
      probe.className = klasse
      document.body.append(probe)
      const soll = getComputedStyle(probe)[eigenschaft]
      probe.remove()
      return getComputedStyle(el)[eigenschaft] === soll
    },
    [eigenschaft, klasse]
  )

try {
  await page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 15_000 })

  await runSteps('Jetzt live', [
    [
      'nur da, solange etwas hinausgeht; rot, unter der Suche, das Testbild mit Name und Größe',
      async () => {
        await zeigt()
        const obenAus = await page.evaluate(() => document.querySelector('main').offsetTop)
        await testbildAuf('grid')
        await zeigt(TESTBILD)
        assert.ok(await farbeIst(leiste(), 'backgroundColor', 'bg-danger/10'), 'nicht rot getönt')
        assert.ok(
          await farbeIst(beenden('Testbild · Fenster'), 'backgroundColor', 'bg-destructive'),
          '„Beenden“ ist nicht rot'
        )
        const { kopf, oben, unten, kacheln } = await page.evaluate(() => {
          const l = document.querySelector('[data-testid="jetzt-live"]').getBoundingClientRect()
          return {
            kopf: document.querySelector('header').getBoundingClientRect().bottom,
            oben: l.top,
            unten: l.bottom,
            kacheln: document.querySelector('main').offsetTop
          }
        })
        assert.equal(oben, kopf, 'nicht direkt unter der Suche')
        assert.ok(Math.abs(kacheln - unten) <= 1 && obenAus < kacheln, 'liegt über den Kacheln')
        await page.evaluate((p) => window.api.patterns.update(p), {
          pattern: 'mapping',
          width: 3840,
          height: 1080
        })
        await zeigt('Testbild · Fenster | Mapping-Testbild · 3840 × 1080')
        await testbildAuf('grid')
        await zeigt(TESTBILD)
      }
    ],
    [
      'Stage-Timer: Abschnitt, und die Restzeit zählt mit; angehalten sagt sie es',
      async () => {
        await timer({
          type: 'setSegments',
          segments: [{ id: 'a', speaker: '', title: 'Begrüßung', durationSec: 1800 }]
        })
        await page.evaluate(() => window.api.timer.openOutput('fenster'))
        await zeigt(/^Stage-Timer · Fenster \| Begrüßung · angehalten bei 30:00$/, TESTBILD)
        await timer({ type: 'start' })
        await zeigt(TIMER, TESTBILD)
        const erst = (await felder())[0]
        assert.ok(
          await waitFor(async () => (await felder())[0] !== erst, 4_000, 50),
          `die Restzeit steht: ${erst}`
        )
      }
    ],
    [
      '„Beenden“ fragt einmal, auch beim Doppelklick; „Abbrechen“ lässt alles, wie es ist',
      async () => {
        await fragenHalten()
        await beenden('Stage-Timer · Fenster').dblclick()
        await fragenWerden(
          'Stage-Timer im Fenster beenden? Das Ausgabefenster schließt sich. ' +
            'Der Timer läuft weiter.'
        )
        const [{ buttons, defaultId, cancelId }] = await fragen()
        assert.deepEqual([buttons[defaultId], buttons[cancelId]], ['Abbrechen', 'Abbrechen'])
        await ausgabenWerden(['/output', '/timer-output'])
        await resolveConfirm(app, false)
        await sleep(300)
        assert.equal((await fragen()).length, 1, 'der zweite Klick fragt noch einmal')
        await zeigt(TIMER, TESTBILD)
      }
    ],
    [
      'mit „Beenden“ geht nur diese Ausgabe zu, und der Timer läuft weiter',
      async () => {
        await fragenHalten()
        await beenden('Stage-Timer · Fenster').click()
        await waitFor(async () => (await fragen()).length === 1, 5_000, 50)
        await resolveConfirm(app, true)
        await zeigt(TESTBILD)
        await ausgabenWerden(['/output'])
        assert.equal((await page.evaluate(() => window.api.timer.getState())).running, true)
      }
    ],
    [
      'zugegangen, während die Frage offen war: Die Antwort trifft nichts anderes',
      async () => {
        await page.evaluate(() => window.api.timer.openOutput('fenster'))
        await zeigt(TIMER, TESTBILD)
        await fragenHalten()
        await beenden('Testbild · Fenster').click()
        await fragenWerden('Testbild im Fenster beenden? Das Ausgabefenster schließt sich.')
        await page.evaluate(() => window.api.patterns.close())
        await zeigt(TIMER)
        await resolveConfirm(app, true)
        await sleep(300)
        assert.equal((await fragen()).length, 1)
        await zeigt(TIMER)
      }
    ],
    [
      'ein Klick auf den Namen öffnet das Werkzeug, die Ausgabe läuft weiter',
      async () => {
        await feld()
          .getByRole('button', { name: /^Stage-Timer · Fenster/ })
          .click()
        await page.getByRole('heading', { level: 1, name: 'Stage-Timer & Uhr' }).waitFor()
        const live = () => page.getByTestId('tool-bar').getAttribute('data-active')
        assert.ok(await waitFor(async () => (await live()) === 'true', 5_000), 'nicht mehr live')
        await openRoute(page, '/')
        await zeigt(TIMER)
      }
    ],
    [
      'Info-Zeile: ein Satz zum Namen und einer zu „Beenden“',
      async () => {
        const satz = () =>
          page.evaluate(() => {
            const z = document.querySelector('[data-testid="info-zeile"]')
            return z ? `${z.dataset.name} | ${z.dataset.text}` : ''
          })
        for (const [knopf, soll] of [
          [
            feld().getByRole('button').first(),
            'Stage-Timer · Fenster | Öffnet das Werkzeug, die Ausgabe läuft weiter.'
          ],
          [
            beenden('Stage-Timer · Fenster'),
            'Beenden: Stage-Timer · Fenster | ' +
              'Fragt kurz nach und beendet dann nur das – alles andere läuft weiter.'
          ]
        ]) {
          await knopf.hover()
          await waitFor(async () => (await satz()) === soll, 3_000, 50)
          assert.equal(await satz(), soll)
        }
        await page.mouse.move(1, 1)
      }
    ],
    [
      'fünf auf einmal: jeder Knopf im Bild, die Restzeit nie abgeschnitten, nichts scrollt quer',
      async () => {
        const [spieler, uhr] = await page.evaluate(() =>
          Promise.all([window.api.player.getState(), window.api.timer.getState()])
        )
        const eintrag = (id, werkzeug, name, wohin, was = null) => ({
          ...{ id, werkzeug, name, wohin, was },
          danach: null
        })
        await melde('live:onStand', [
          eintrag('player:ausgabe', 'video-player', 'Video-Player', 'Monitor 2'),
          eintrag('player:stream', 'video-player', 'Video-Player', 'Stream', '2 Geräte schauen zu'),
          eintrag('timer:ausgabe', 'stage-timer', 'Stage-Timer', 'Monitor 3'),
          eintrag('timer:ndi', 'stage-timer', 'Stage-Timer', 'NDI', 'sendet als „Mottulbox Timer“'),
          eintrag('testton:ton', 'tone-generator', 'Testton', 'Ton', 'läuft')
        ])
        await waitFor(async () => (await felder()).length === 5, 5_000, 50)
        const lang = 'Pausenloop mit einem sehr langen Dateinamen zum Testen.mp4'
        await melde('player:state', {
          ...spieler,
          playlist: [{ id: 'm1', title: lang, kind: 'video' }],
          index: 0,
          playing: true,
          positionSec: 18,
          durationSec: 60
        })
        await melde('timer:state', {
          ...uhr,
          running: false,
          segments: [{ ...uhr.segments[0], title: 'Podiumsgespräch mit allen Beteiligten' }]
        })
        await waitFor(async () => (await felder())[0].endsWith(`${lang} · noch 0:42`), 5_000, 50)
        assert.equal((await felder())[0], `Video-Player · Monitor 2 | ${lang} · noch 0:42`)

        for (const [breite, hoehe, hoechstens] of [
          [1920, 1080, 1],
          [1366, 768, 2],
          [1024, 600, 2]
        ]) {
          await page.setViewportSize({ width: breite, height: hoehe })
          const mass = await page.evaluate(() => {
            const kasten = (e) => e.getBoundingClientRect()
            const l = document.querySelector('[data-testid="jetzt-live"]')
            const alle = [...l.querySelectorAll('[data-testid="live-feld"]')]
            const drin = (innen, aussen) =>
              innen.left >= aussen.left - 0.5 && innen.right <= aussen.right + 0.5
            return {
              reihen: new Set(alle.map((f) => Math.round(kasten(f).top))).size,
              hoehe: Math.round(kasten(l).height),
              kacheln: Math.round(kasten(document.querySelector('main')).height),
              quer: document.documentElement.scrollWidth - innerWidth,
              verdeckt: alle.flatMap((f) => {
                const knopf = f.lastElementChild
                const r = kasten(knopf)
                const da = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
                return knopf.contains(da) && r.right <= innerWidth
                  ? []
                  : [knopf.getAttribute('aria-label')]
              }),
              zeitAb: alle.flatMap((f) => {
                const zeit = f.querySelector('.whitespace-pre')
                const ganz =
                  !zeit ||
                  (zeit.scrollWidth <= zeit.clientWidth + 1 &&
                    drin(kasten(zeit), kasten(f.firstElementChild)))
                return ganz ? [] : [zeit.textContent]
              })
            }
          })
          const wo = `${breite} × ${hoehe}: ${JSON.stringify(mass)}`
          console.log(`    ${wo}`)
          assert.deepEqual([mass.verdeckt, mass.zeitAb, Math.max(0, mass.quer)], [[], [], 0], wo)
          assert.ok(mass.kacheln >= 200, `zu wenig Platz für die Kacheln – ${wo}`)
          // Schriften sind je System verschieden breit (Skill electron-e2e)
          if (process.platform === 'win32') assert.ok(mass.reihen <= hoechstens, wo)
        }
        await page.setViewportSize({ width: 1366, height: 768 })
        // zurück zum wirklichen Stand
        await page.evaluate(() => window.api.timer.closeOutput())
        await zeigt()
      }
    ],
    [
      'Video-Player: Titel und Restzeit; im offenen Werkzeug spielt er weiter, sonst hält „Beenden“ ihn an',
      async () => {
        const ffmpeg = findFfmpeg()
        if (!ffmpeg) throw new Skip('ffmpeg fehlt')
        const clip = join(ctx.userData, 'Opener.mp4')
        execFileSync(ffmpeg, [
          ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=navy:s=320x180:r=25:d=90'],
          ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', clip]
        ])
        await page.evaluate(
          (sources) =>
            window.api.player.import({
              sources,
              fitMode: 'bars',
              wall: { width: 640, height: 360 }
            }),
          [clip]
        )
        const [medium] = await waitFor(
          async () => {
            const alle = await page.evaluate(() => window.api.player.libraryList())
            return alle.length > 0 && alle
          },
          60_000,
          250
        )
        await page.evaluate(() => window.api.player.openOutput('fenster'))
        await zeigt('Video-Player · Fenster | Playlist leer')
        const befehl = (cmd) => page.evaluate((c) => window.api.player.command(c), cmd)
        await befehl({ type: 'replace', mediaIds: [medium.id] })
        await befehl({ type: 'goto', index: 0 })
        const laeuft = async () => {
          const [text = ''] = await felder()
          const zeit = /^Video-Player · Fenster \| (.*) · noch 1:(\d\d)$/.exec(text)
          return zeit?.[1] === medium.title && Number(zeit[2])
        }
        const erst = await waitFor(laeuft, 10_000, 50)
        assert.ok(erst, `Titel und Restzeit fehlen: ${JSON.stringify(await felder())}`)
        assert.ok(await waitFor(async () => (await laeuft()) < erst, 5_000, 50), 'die Zeit steht')
        await befehl({ type: 'pause' })
        await zeigt(`Video-Player · Fenster | ${medium.title} · angehalten`)
        await befehl({ type: 'play' })

        // Die Stelle, die jemand meldet: getState() rechnet dazwischen weiter (B67), auch wenn gar
        // nichts mehr spielt
        await page.evaluate(() => {
          window.__stelle = 0
          window.api.player.onTick((t) => (window.__stelle = t.positionSec))
        })
        const spieler = () =>
          page.evaluate(async () => {
            const { playing } = await window.api.player.getState()
            return { playing, positionSec: window.__stelle }
          })
        /** Läuft er, und zwar über diese Stelle hinaus? */
        const ueber = (stelle) =>
          waitFor(
            async () => {
              const s = await spieler()
              return s.playing && s.positionSec > stelle && s
            },
            10_000,
            50
          )
        // Das Werkzeug ist offen, die Ausgabe geht von außen zu (Alt+F4): Die Vorschau übernimmt
        await feld().getByRole('button').first().click()
        await page.getByTestId('vorschau').waitFor()
        await app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()
            .find((w) => w.webContents.getURL().endsWith('#/player-output'))
            .close()
        )
        await ausgabenWerden([])
        const zu = await spieler()
        assert.ok(await ueber(zu.positionSec + 0.5), 'die Vorschau im Werkzeug übernimmt nicht')

        // Vom Startbildschirm aus ist das Werkzeug zu, nichts zeigt den Player mehr: Er hält an –
        // schon beim Verlassen des Werkzeugs (B60) und wieder, wenn die letzte Ausgabe endet
        await openRoute(page, '/')
        const steht = await waitFor(async () => !(await spieler()).playing, 3_000, 50)
        assert.ok(steht, 'er spielt weiter, obwohl ihn nichts zeigt')
        await page.evaluate(() => window.api.player.openOutput('fenster'))
        await befehl({ type: 'play' })
        const weiter = await ueber((await spieler()).positionSec + 0.5)
        assert.ok(weiter, 'die Ausgabe spielt nicht')
        await fragenHalten()
        await beenden('Video-Player · Fenster').click()
        await fragenWerden(
          'Video-Player im Fenster beenden? Das Ausgabefenster schließt sich. Der Player hält an.'
        )
        await resolveConfirm(app, true)
        await zeigt()
        const beendet = await spieler()
        assert.equal(beendet.playing, false, 'der Player steht noch auf „spielt“')
        assert.ok(beendet.positionSec >= weiter.positionSec, 'die Stelle im Clip ist verloren')
        // … und das Öffnen des Werkzeugs startet ihn nicht von selbst
        await openRoute(page, '/tool/video-player')
        const vorschau = page.getByTestId('vorschau').locator('video')
        await waitFor(() => vorschau.evaluateAll((v) => v.some((x) => x.readyState >= 2)), 10_000)
        await sleep(500)
        assert.ok(await vorschau.evaluateAll((v) => v.length > 0 && v.every((x) => x.paused)))
        assert.deepEqual(await spieler(), beendet)
        await openRoute(page, '/')
      }
    ],
    [
      'Jingle im eigenen Fenster: Der Name holt es hervor, „Beenden“ stoppt ihn dort',
      async () => {
        const proben = 8000 * 60
        const wav = Buffer.alloc(44 + proben * 2)
        wav.write('RIFF', 0)
        wav.writeUInt32LE(36 + proben * 2, 4)
        wav.write('WAVEfmt ', 8)
        wav.writeUInt32LE(16, 16)
        wav.writeUInt16LE(1, 20)
        wav.writeUInt16LE(1, 22)
        wav.writeUInt32LE(8000, 24)
        wav.writeUInt32LE(16000, 28)
        wav.writeUInt16LE(2, 32)
        wav.writeUInt16LE(16, 34)
        wav.write('data', 36)
        wav.writeUInt32LE(proben * 2, 40)
        const datei = join(ctx.userData, 'tusch.wav')
        writeFileSync(datei, wav)
        // Belegung, wie der Jingle-Player sie speichert; sein Store ist noch nicht geladen
        await page.evaluate(async (pfad) => {
          const [{ storedName }] = await window.api.jingles.import([pfad])
          const pads = [{ id: 'p1', storedName, label: 'Tusch', mode: 'toggle', fadeMs: 50 }]
          const state = { banks: [{ id: 'b1', name: 'Gala', pads }], currentBankId: 'b1' }
          const rest = { columns: 2, outputDeviceId: '', soloMode: false, mode: 'live' }
          localStorage.setItem(
            'jingle-player',
            JSON.stringify({ state: { ...state, ...rest }, version: 1 })
          )
        }, datei)
        const w = await eigenesFenster('jingle-player')
        const fenster = (methode, ...werte) =>
          app.evaluate(
            ({ BrowserWindow }, [m, werte]) =>
              BrowserWindow.getAllWindows()
                .find((f) => f.webContents.getURL().includes('#/tool/jingle-player'))
                [m](...werte),
            [methode, werte]
          )
        // Überall so schmal wie auf den Bildschirmen der CI unter Windows und macOS: Dort schwebt
        // die offene Schublade über den Pads und finge den Klick ab
        await fenster('setContentSize', 1024, 700)
        await w.getByRole('button', { name: 'Einstellungen', exact: true }).click()
        await w.getByTestId('settings-drawer').waitFor({ state: 'detached', timeout: 5_000 })
        await w.getByRole('button', { name: /Tusch/ }).first().click()
        await zeigt('Jingle-Player · Ton | spielt')

        // Linux ohne Fenstermanager (CI) minimiert nicht: Dort ist das Fenster stattdessen versteckt
        const linux = process.platform === 'linux'
        const weg = async () =>
          linux ? !(await fenster('isVisible')) : await fenster('isMinimized')
        await fenster(linux ? 'hide' : 'minimize')
        assert.ok(await waitFor(weg, 5_000), 'das Fenster ist noch da')
        await feld().getByRole('button').first().click()
        assert.ok(await waitFor(async () => !(await weg()), 5_000), 'kommt nicht wieder hervor')
        await zeigt('Jingle-Player · Ton | spielt')

        await fragenHalten()
        await beenden('Jingle-Player · Ton').click()
        await fragenWerden('Laufende Jingles beenden? Sie blenden aus.')
        await resolveConfirm(app, true)
        await zeigt()
        assert.equal(await w.getByTestId('tool-bar').getAttribute('data-active'), 'false')
        await fenster('close')
      }
    ],
    [
      'Testton im kleinen Fenster: „Beenden“ stoppt ihn, das Fenster bleibt offen',
      async () => {
        const w = await eigenesFenster('tone-generator')
        await w.getByRole('button', { name: 'Ton starten' }).click()
        await zeigt('Testton · Ton | läuft')
        await stubConfirm(app, true)
        await beenden('Testton · Ton').click()
        await zeigt()
        await w.getByRole('button', { name: 'Ton starten' }).waitFor({ timeout: 5_000 })
      }
    ],
    [
      'jeder Wechsel steht sofort da, nicht erst mit dem Takt des Wachhaltens (3 s)',
      async () => {
        await page.evaluate(() => window.api.timer.closeOutput())
        await zeigt()
        const wege = {
          Testbild: [
            () => testbildAuf('grid'),
            () => page.evaluate(() => window.api.patterns.close())
          ],
          'Video-Player': [
            () => page.evaluate(() => window.api.player.openOutput('fenster')),
            () => page.evaluate(() => window.api.player.closeOutput())
          ],
          'Stage-Timer': [
            () => page.evaluate(() => window.api.timer.openOutput('fenster')),
            () => page.evaluate(() => window.api.timer.closeOutput())
          ],
          'Jingle-Player': [
            () => page.evaluate(() => window.api.setAktiv('jingle', true)),
            () => page.evaluate(() => window.api.setAktiv('jingle', false))
          ]
        }
        // Zweimal auf und zu: Einmal träfe man den Takt leicht zufällig
        const spaet = []
        for (const [name, [auf, zu]] of [...Object.entries(wege), ...Object.entries(wege)])
          for (const [was, tu, soll] of [
            ['auf', auf, 1],
            ['zu', zu, 0]
          ]) {
            await tu()
            const seit = Date.now()
            await waitFor(async () => (await felder()).length === soll, 5_000, 20)
            const ms = Date.now() - seit
            if (ms > 1_500) spaet.push(`${name} ${was}: ${ms} ms`)
          }
        assert.deepEqual(spaet, [])
      }
    ],
    [
      'inzwischen auf einem anderen Monitor: bleibt offen, und die Frage kommt neu',
      async () => {
        await page.evaluate(() => window.api.timer.openOutput('fenster'))
        await zeigt(TIMER)
        // Ein zweiter Monitor fehlt in der CI: main antwortet, als läge die Ausgabe jetzt dort.
        // Der Ersatz bleibt bis zum Ende – deshalb der letzte Schritt.
        await app.evaluate(({ ipcMain }) => {
          globalThis.__beendet = []
          ipcMain.removeHandler('live:beenden')
          ipcMain.handle('live:beenden', (_e, id, wohin) => {
            globalThis.__beendet.push(`${id} ${wohin}`)
            if (wohin === 'Monitor 2') return null
            return {
              id,
              werkzeug: 'stage-timer',
              name: 'Stage-Timer',
              wohin: 'Monitor 2',
              was: null,
              danach: 'Der Timer läuft weiter.'
            }
          })
        })
        await fragenHalten()
        await beenden('Stage-Timer · Fenster').click()
        await waitFor(async () => (await fragen()).length === 1, 5_000, 50)
        await resolveConfirm(app, true)
        await fragenWerden(
          'Stage-Timer im Fenster beenden? Das Ausgabefenster schließt sich. ' +
            'Der Timer läuft weiter.',
          'Stage-Timer auf Monitor 2 beenden? Dort ist dann wieder der Desktop zu sehen. ' +
            'Der Timer läuft weiter.'
        )
        await resolveConfirm(app, true)
        await waitFor(() => app.evaluate(() => globalThis.__beendet.length === 2), 5_000, 50)
        assert.deepEqual(await app.evaluate(() => globalThis.__beendet), [
          'timer:ausgabe Fenster',
          'timer:ausgabe Monitor 2'
        ])
      }
    ],
    ['keine Konsolenfehler', async () => assert.deepEqual(ctx.errors, [])]
  ])
} finally {
  await ctx.close()
}
