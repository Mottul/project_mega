// Spiegel des Video-Players für NDI und Stream (ST6): Er zeichnet jedes Videobild selbst in eine
// Leinwand und schreibt im selben Rückruf darunter, wann die Medien-Uhr bei diesem Bild stand
// (Kennung, src/shared/bildkennung.ts; ST8). Geprüft wird: Jede Kennung passt zu ihrem Bild, auch
// unter Last (die Seite gedrosselt), der Stream bekommt das Bild ohne die Leiste, und der Spiegel
// sieht aus wie zuvor – Einpassen mit Rändern, Standbild, Überblendung, Ruhebild.
// Ohne gebündeltes ffmpeg übersprungen (Testmedien; der Stream öffnet den Spiegel). Alle Medien
// sind stumm, kein Fenster wird sichtbar.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { findFfmpeg, launchApp, portFree, runSteps, Skip, sleep, waitFor } from './harness.mjs'

const pexec = promisify(execFile)
const ffmpeg = findFfmpeg()
const ctx = await launchApp()
const { app, page } = ctx
const PORT = 18095
const cfg = { width: 1280, height: 720, fps: 30, port: PORT, bitrateKbps: 3000 }
const WAND = { width: 1280, height: 720 }
const tmp = mkdtempSync(join(tmpdir(), 'mottulbox-spiegel-'))

// Testmedien. A: dunkelblau, oben links die Bildnummer (16 Felder à 16 px, weiß = 1), unten ein
// grüner Streifen (daran sieht man im Stream, ob die Leiste mitkam). B: 4:3 orange (unverändert
// übernommen -> eingepasst mit Rändern). C: gelb (Ziel der Überblendung). Bild: quadratisch magenta.
const NUMMER = [
  'drawbox=x=0:y=0:w=256:h=16:color=black:t=fill',
  ...Array.from(
    { length: 16 },
    (_, k) =>
      `drawbox=x=${16 * k}:y=0:w=16:h=16:color=white:t=fill:enable='mod(floor(n/${2 ** k}),2)'`
  )
].join(',')
const BLAU = [32, 48, 128]
const ORANGE = [255, 128, 0]
const GELB = [255, 255, 0]
const MAGENTA = [255, 0, 255]
const ids = {}
let bereit = false
const needMedien = () => {
  if (!ffmpeg) throw new Skip('kein gebündeltes ffmpeg')
  if (!bereit) throw new Skip('Testmedien nicht im Player')
}

/** Spiegelfenster des Players im main (Offscreen, Route #/player-ndi) */
const SPIEGEL = `(BrowserWindow) =>
  BrowserWindow.getAllWindows().find(
    (w) => !w.isDestroyed() && w.webContents.isOffscreen() && w.webContents.getURL().includes('player-ndi')
  )`

const cmd = (c) => page.evaluate((x) => window.api.player.command(x), c)
const nah = (rgb, ziel, tol = 45) => rgb.every((v, i) => Math.abs(v - ziel[i]) <= tol)
const schwarz = (rgb) => Math.max(...rgb) < 28
const text = (rgb) => `(${rgb.join(', ')})`
/** So stark wird die Seite des Spiegels „unter Last“ gedrosselt (DevTools, Faktor) */
const DROSSEL = 20

/**
 * Kennungen messen, `ms` lang. Im main je paint die Bildnummer des Clips oben links und die
 * Kennung aus der Leiste – gelesen wie in der Erfassung (je Feld die Mitte, Prüfsumme CRC-8). Im
 * Spiegel je Rückruf des Videos die Medien-Uhr, gerechnet wie im Spiegel (kennungNachMedienUhr):
 * wann sie beim Bild stand, das das Video gerade hat (VideoFrame, sonst das des Rückrufs) – dazu
 * die Medienzeit des Rückrufs und der Zeitstempel des Bildes.
 */
async function kennungenMessen(ms) {
  await app.evaluate(({ BrowserWindow }, finde) => {
    const win = eval(finde)(BrowserWindow)
    const d = { paints: [] }
    globalThis.__kennungsProbe = d
    const crc8 = (wert) => {
      let c = 0xff
      for (let i = 0; i < 4; i++) {
        c ^= (wert >>> (8 * i)) & 0xff
        for (let b = 0; b < 8; b++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff
      }
      return c
    }
    d.bei = (_e, _dirty, image) => {
      if (d.paints.length > 3000) return
      const { width, height: ph } = image.getSize()
      if (width < 300) return
      const [cw, ch] = win.getContentSize()
      const leiste = Math.round((8 * ph) / ch)
      const height = ph - leiste
      const skala = width / cw
      const hell = (px, w, x, y) => {
        const i = (y * w + x) * 4
        return (px[i] + px[i + 1] + px[i + 2]) / 3 > 127
      }
      const lw = Math.min(width, Math.ceil(240 * skala) + 2)
      const l = image.crop({ x: 0, y: height, width: lw, height: leiste }).toBitmap()
      const ly = Math.floor(leiste / 2)
      let unten = 0
      let pruef = 0
      for (let k = 0; k < 40; k++) {
        const b = hell(l, lw, Math.floor((k * 6 + 3) * skala), ly)
        if (k < 32) unten += b ? 2 ** k : 0
        else if (b) pruef |= 1 << (k - 32)
      }
      // Bildnummer: Clip 1280 × 720 eingepasst in die Bildfläche, Felder 16 px im Clip
      const s = Math.min(width / 1280, height / 720)
      const vx = Math.floor((width - 1280 * s) / 2)
      const vy = Math.floor((height - 720 * s) / 2)
      const nw = Math.ceil(256 * s)
      const nh = Math.ceil(16 * s)
      const n = image.crop({ x: vx, y: vy, width: nw, height: nh }).toBitmap()
      let nr = 0
      for (let k = 0; k < 16; k++) {
        if (hell(n, nw, Math.floor((16 * k + 8) * s), Math.floor(8 * s))) nr += 2 ** k
      }
      d.paints.push({ nr, kennung: pruef === crc8(unten) ? unten : null })
    }
    win.webContents.on('paint', d.bei)
  }, SPIEGEL)
  // je Messung eigene Rückrufe; die der vorigen Messung hören auf
  await app.evaluate(async ({ BrowserWindow }, finde) => {
    await eval(finde)(BrowserWindow).webContents.executeJavaScript(`(() => {
      window.__bilder = []
      const lauf = (window.__bilderLauf = (window.__bilderLauf || 0) + 1)
      for (const v of document.querySelectorAll('video')) {
        const cb = (now, meta) => {
          if (window.__bilderLauf !== lauf) return
          if (window.__bilder.length < 5000 && !v.paused && !v.seeking && v.playbackRate > 0) {
            let ts = null
            try {
              const f = new VideoFrame(v)
              ts = f.timestamp / 1e6
              f.close()
            } catch {
              // ohne Bild: die Medienzeit des Rückrufs
            }
            if (ts !== null && Math.abs(ts - meta.mediaTime) > 0.25) ts = null
            const m = ts ?? meta.mediaTime
            const uhr = Date.now() - ((v.currentTime - m) * 1000) / v.playbackRate
            window.__bilder.push([uhr, meta.mediaTime, ts])
          }
          v.requestVideoFrameCallback(cb)
        }
        v.requestVideoFrameCallback(cb)
      }
    })()`)
  }, SPIEGEL)
  await sleep(ms)
  return app.evaluate(async ({ BrowserWindow }, finde) => {
    const win = eval(finde)(BrowserWindow)
    const d = globalThis.__kennungsProbe
    win.webContents.off('paint', d.bei)
    const bilder = await win.webContents.executeJavaScript('window.__bilder')
    return { paints: d.paints, bilder }
  }, SPIEGEL)
}

/** Abstand der Bilder im Clip (ms) */
const BILD_MS = 1000 / 30
/** So weit (ms) darf eine Kennung neben der Medien-Uhr ihres Bildes liegen, wie die Probe sie
 *  misst: Spiegel und Probe lesen Wanduhr und currentTime je für sich (Date.now() hat ganze ms, die
 *  Uhr eines Videos mit Ton geht in den Schritten der Soundkarte). Ein Bild daneben wären 33 ms. */
const NEBEN_MAX_MS = 15
/**
 * Unter Last (Seite gedrosselt) gilt eine Kennung erst über so viel (ms) als daneben: so weit legt
 * der Strom ein Bild noch auf den Platz im Takt des vorigen (TOLERANZ 0,75 Plätze in
 * main/services/stream/bildtakt.ts) – eine Kennung bis dahin ändert im Stream nichts. Die Drosselung
 * hält den Thread des Spiegels an beliebigen Stellen an; fällt das zwischen das Lesen der Wanduhr
 * und der Medien-Uhr, liegt eine Kennung um die Pause daneben (macOS-Runner: 1 bis 2 von etwa 270
 * paints, −18 bis −21 ms; CI 47639172534, 47644519174, 47645235761). Der Fehler, den der Test unter
 * Last sucht, ist ein ganzes Bild (33 ms); die Genauigkeit prüft der Test ohne Drosselung mit
 * NEBEN_MAX_MS.
 */
const NEBEN_LAST_MAX_MS = 25
/** Weiter (Bilder) wird von einem Rückruf der Probe nicht hochgerechnet */
const HOCHRECHNEN_MAX = 15

/**
 * Kennung gegen die Medien-Uhr: Jede Kennung soll sagen, wann die Uhr des Videos bei dem Bild
 * stand, das der paint zeigt (ST8). Die Probe misst die Uhr in jedem Rückruf; für die Bildnummer
 * im paint gilt die Messung zu derselben Nummer, sonst zur nächsten, hochgerechnet um 33,3 ms je
 * Bild. Chromium wechselt das Bild des Videos auf einem anderen Thread; ist es beim Zeichnen schon
 * weiter (unter Last oft: CI-Linux 25 von 140), zeichnet der Spiegel dieses als VideoFrame, und die
 * Kennung gilt dessen Zeitstempel (bildDesVideos). Trüge es die Medienzeit des Rückrufs, läge seine
 * Kennung ein Bild oder mehr daneben. „Mitgerückt“ zählt die passenden Bilder, die keinen eigenen
 * Rückruf hatten – die kann der Spiegel nur so gezeichnet haben.
 */
function kennungenAuswerten(paints, bilder, nebenMax = NEBEN_MAX_MS) {
  const ZWEI32 = 2 ** 32
  // Medien-Uhr laut Probe je Bildnummer (Median, falls mehrfach gemessen)
  const gemessen = new Map()
  for (const [uhr, m, ts] of bilder) {
    const nr = Math.round((ts ?? m) * 30)
    gemessen.set(nr, [...(gemessen.get(nr) ?? []), uhr])
  }
  const uhrBei = new Map(
    [...gemessen].map(([nr, l]) => [nr, [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]])
  )
  const eigene = new Set(bilder.map(([, m]) => Math.round(m * 30)))
  const voraus = bilder.filter(
    ([, m, ts]) => ts !== null && Math.round(ts * 30) > Math.round(m * 30)
  )
  const e = {
    mit: 0,
    passt: 0,
    mitgerueckt: 0,
    unbekannt: 0,
    knapp: [],
    daneben: [],
    voraus: voraus.length
  }
  for (const p of paints) {
    if (p.kennung === null) continue
    e.mit++
    let soll = null
    for (let d = 0; d <= HOCHRECHNEN_MAX && soll === null; d++) {
      for (const nr of d ? [p.nr - d, p.nr + d] : [p.nr]) {
        if (soll === null && uhrBei.has(nr)) soll = uhrBei.get(nr) + (p.nr - nr) * BILD_MS
      }
    }
    if (soll === null) {
      e.unbekannt++
      continue
    }
    // in der Leiste stehen nur die unteren 32 Bit der Wanduhr
    const neben = ((((p.kennung - soll) % ZWEI32) + ZWEI32 * 1.5) % ZWEI32) - ZWEI32 / 2
    if (Math.abs(neben) <= nebenMax) {
      e.passt++
      if (!eigene.has(p.nr)) e.mitgerueckt++
      if (Math.abs(neben) > NEBEN_MAX_MS) e.knapp.push(Math.round(neben))
    } else e.daneben.push(Math.round(neben))
  }
  const liste = e.daneben.length ? ` (ms: ${e.daneben.slice(0, 8).join(' ')})` : ''
  const knapp = e.knapp.length
    ? `, ${e.knapp.length} knapp über ${NEBEN_MAX_MS} ms (${e.knapp.slice(0, 8).join(' ')})`
    : ''
  e.zeile =
    `    ${paints.length} paints, ${e.mit} mit Kennung: ${e.passt} passend zur Medien-Uhr ` +
    `(${e.mitgerueckt} davon Bilder ohne eigenen Rückruf, Kennung nach ihrem Zeitstempel${knapp}), ` +
    `${e.daneben.length} daneben${liste}, ${e.unbekannt} ohne Messung dazu; ` +
    `${bilder.length} Rückrufe im Spiegel, bei ${e.voraus} war das Video schon weiter`
  return e
}

/**
 * Nächstes Bild des Spiegels als Vorschau 64 × 36 (RGB je Feld) – nur die Bildfläche, ohne die
 * Leiste darunter (8 CSS-px, mit Bildschirm-Skalierung mehr Zeilen).
 */
async function vorschau() {
  const v = await app.evaluate(async ({ BrowserWindow }, finde) => {
    const win = eval(finde)(BrowserWindow)
    if (!win) return null
    const image = await new Promise((resolve) => {
      const bei = (_e, _d, img) => {
        if (img.getSize().width < 2) return
        win.webContents.off('paint', bei)
        resolve(img)
      }
      win.webContents.on('paint', bei)
      win.webContents.invalidate()
      setTimeout(() => {
        win.webContents.off('paint', bei)
        resolve(null)
      }, 5000)
    })
    if (!image) return null
    const { width, height: ph } = image.getSize()
    const [, ch] = win.getContentSize()
    const height = ph - Math.round((8 * ph) / ch)
    const px = image
      .crop({ x: 0, y: 0, width, height })
      .resize({ width: 64, height: 36, quality: 'good' })
      .toBitmap()
    return { width, height, px: [...px] }
  }, SPIEGEL)
  assert.ok(v, 'kein Bild aus dem Spiegel')
  const feld = (x, y) => {
    const i = (Math.max(0, Math.min(35, y)) * 64 + Math.max(0, Math.min(63, x))) * 4
    return [v.px[i + 2], v.px[i + 1], v.px[i]] // BGRA -> RGB
  }
  return { ...v, feld }
}

/** Clip A noch einmal von vorn. Der Spiegel schaltet selbst weiter (B60), und A dauert 30 s: Misst
 *  ein Schritt dort weiter, wo der vorige aufhörte, steht auf einem langsamen Rechner bald C da. */
async function vonVorn() {
  await cmd({ type: 'goto', index: 0 })
  await sleep(1500)
}

/** Wie breit (in Spalten der Vorschau) die Ränder beim Einpassen eines Bildes mit Seitenverhältnis `sv` */
const randSpalten = (v, sv) => ((v.width - Math.min(v.width, v.height * sv)) / 2 / v.width) * 64

try {
  await runSteps('Spiegel des Players: zeichnet selbst, mit Kennung', [
    [
      'Vorbereitung: Testmedien im Player, der Stream öffnet den Spiegel',
      async () => {
        if (!ffmpeg) throw new Skip('kein gebündeltes ffmpeg')
        const f = (name) => join(tmp, name)
        const video = (datei, quelle) =>
          execFileSync(ffmpeg, [
            ...['-v', 'error', '-y', '-f', 'lavfi', '-i', quelle],
            ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an', datei]
          ])
        video(
          f('A Nummer.mp4'),
          `color=c=0x203080:s=1280x720:r=30:d=30,${NUMMER},` +
            'drawbox=x=0:y=ih-24:w=iw:h=24:color=0x00ff00:t=fill'
        )
        video(f('B Vier zu drei.mp4'), 'color=c=0xff8000:s=960x720:r=30:d=30')
        video(f('C Gelb.mp4'), 'color=c=0xffff00:s=1280x720:r=30:d=30')
        execFileSync(ffmpeg, [
          ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xff00ff:s=640x640'],
          ...['-frames:v', '1', f('D Bild.png')]
        ])
        await page.evaluate(
          (w) => window.api.setSettings({ player: { wallWidth: w.width, wallHeight: w.height } }),
          WAND
        )
        await page.evaluate((a) => window.api.player.import(a), {
          sources: [f('A Nummer.mp4'), f('C Gelb.mp4')],
          fitMode: 'bars',
          wall: WAND
        })
        await page.evaluate((a) => window.api.player.import(a), {
          sources: [f('B Vier zu drei.mp4'), f('D Bild.png')],
          fitMode: 'original',
          wall: WAND
        })
        const liste = () => page.evaluate(() => window.api.player.libraryList())
        assert.ok(await waitFor(async () => (await liste()).length >= 4, 120_000, 500), 'Import')
        for (const m of await liste()) ids[m.title.slice(0, 1)] = m.id
        assert.deepEqual(Object.keys(ids).sort(), ['A', 'B', 'C', 'D'])
        await cmd({ type: 'setTransition', transition: 'cut' })
        await cmd({ type: 'replace', mediaIds: [ids.A, ids.C, ids.B, ids.D] })
        assert.equal(await portFree(PORT), true, `Port ${PORT} ist belegt`)
        const st = await page.evaluate((c) => window.api.player.streamStart(c), cfg)
        assert.equal(st.running, true, st.error ?? '')
        const offen = () =>
          app.evaluate(({ BrowserWindow }, finde) => !!eval(finde)(BrowserWindow), SPIEGEL)
        assert.ok(await waitFor(offen, 10_000), 'Spiegelfenster nicht offen')
        // Fenster um die Leiste (8 px) höher als das Bild
        const groesse = await app.evaluate(
          ({ BrowserWindow }, finde) => eval(finde)(BrowserWindow).getContentSize(),
          SPIEGEL
        )
        assert.deepEqual(groesse, [1280, 728], 'Größe des Spiegelfensters')
        bereit = true
      }
    ],
    [
      'jede Kennung passt zu ihrem Bild (Bildnummer im Clip gegen die Medien-Uhr)',
      async () => {
        needMedien()
        await vonVorn()
        // Der Spiegel zeichnet jedes Bild als VideoFrame – dessen Zeitstempel rückt die Kennung
        // mit, wenn das Video schon weiter ist. Das geht nur mit Medien ohne fremde Herkunft
        // (crossOrigin im Spiegel mit Ton); sonst zeichnete er still wieder das Video selbst, und
        // unter Last trüge ein Bild die Kennung des vorigen.
        const videoFrame = await app.evaluate(async ({ BrowserWindow }, finde) => {
          return eval(finde)(BrowserWindow).webContents.executeJavaScript(`(() => {
            const v = [...document.querySelectorAll('video')].find((x) => x.readyState >= 2)
            if (!v) return 'kein Video mit Bild'
            try {
              new VideoFrame(v).close()
              return 'ok'
            } catch (e) {
              return String(e)
            }
          })()`)
        }, SPIEGEL)
        assert.equal(videoFrame, 'ok', `VideoFrame aus dem Video des Spiegels: ${videoFrame}`)
        const { paints, bilder } = await kennungenMessen(6000)
        const e = kennungenAuswerten(paints, bilder)
        console.log(e.zeile)
        assert.ok(e.mit >= 90, `nur ${e.mit} paints mit Kennung in 6 s`)
        assert.ok(e.mit >= 0.9 * paints.length, `${paints.length - e.mit} paints ohne Kennung`)
        assert.ok(e.unbekannt <= 0.05 * e.mit, `${e.unbekannt} Kennungen ohne Messung dazu`)
        assert.equal(e.daneben.length, 0, 'Kennung liegt neben der Medien-Uhr ihres Bildes')
      }
    ],
    [
      'unter Last (Seite gedrosselt): ist das Video beim Zeichnen schon weiter, rückt die Kennung mit',
      async () => {
        needMedien()
        await vonVorn()
        // Wie auf langsamen Runnern (CI-Linux: 24 Bilder/s, 25 von 140 Bildern waren beim Zeichnen
        // schon die nächsten): die Seite des Spiegels per DevTools gedrosselt. Das Video wechselt
        // seine Bilder auf einem anderen Thread weiter, der Rückruf und das Zeichnen kommen spät.
        await app.evaluate(
          async ({ BrowserWindow }, { finde, rate }) => {
            const wc = eval(finde)(BrowserWindow).webContents
            if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
            await wc.debugger.sendCommand('Emulation.setCPUThrottlingRate', { rate })
          },
          { finde: SPIEGEL, rate: DROSSEL }
        )
        let messung
        try {
          // gedrosselt kommen 4 bis 13 paints je Sekunde, bei etwa jedem zehnten ist das Video weiter
          messung = await kennungenMessen(10_000)
        } finally {
          await app.evaluate(async ({ BrowserWindow }, finde) => {
            const wc = eval(finde)(BrowserWindow).webContents
            await wc.debugger.sendCommand('Emulation.setCPUThrottlingRate', { rate: 1 })
            wc.debugger.detach()
          }, SPIEGEL)
        }
        const e = kennungenAuswerten(messung.paints, messung.bilder, NEBEN_LAST_MAX_MS)
        console.log(e.zeile)
        assert.ok(e.mit >= 20, `nur ${e.mit} paints mit Kennung in 10 s`)
        assert.ok(e.unbekannt <= 0.05 * e.mit, `${e.unbekannt} Kennungen ohne Messung dazu`)
        // Ohne den Zeitstempel des VideoFrame trüge jedes Bild, mit dem das Video schon weiter war,
        // die Medienzeit des Rückrufs – seine Kennung läge ein Bild oder mehr daneben (über
        // NEBEN_LAST_MAX_MS; bis dahin legt der Strom das Bild ohnehin auf seinen Platz)
        assert.equal(e.daneben.length, 0, 'Kennung liegt neben der Medien-Uhr ihres Bildes')
        if (e.mitgerueckt === 0) {
          throw new Skip('das Video war beim Zeichnen nie schon weiter – nichts zu prüfen')
        }
      }
    ],
    [
      'der Stream bekommt das Bild ohne die Leiste (unten der grüne Streifen des Clips)',
      async () => {
        needMedien()
        await vonVorn()
        // ein Bild aus dem Strom, die untersten 6 Zeilen gemittelt
        const { stdout } = await pexec(
          ffmpeg,
          [
            ...['-v', 'error', '-i', `http://127.0.0.1:${PORT}/live.ts`, '-frames:v', '1'],
            ...['-vf', 'crop=iw:6:0:ih-6,scale=1:1:flags=area'],
            ...['-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']
          ],
          { encoding: 'buffer', timeout: 30_000 }
        )
        const rgb = [...stdout.subarray(0, 3)]
        assert.ok(nah(rgb, [0, 255, 0], 70), `unten im Strom ${text(rgb)} statt Grün`)
      }
    ],
    [
      'Einpassen: unverändert übernommenes 4:3-Video mit Rändern links und rechts',
      async () => {
        needMedien()
        await cmd({ type: 'goto', index: 2 })
        await sleep(1500)
        const v = await vorschau()
        const rand = randSpalten(v, 4 / 3)
        assert.ok(nah(v.feld(32, 18), ORANGE), `Mitte ${text(v.feld(32, 18))} statt Orange`)
        if (rand >= 2) {
          const x = Math.floor(rand / 2)
          assert.ok(schwarz(v.feld(x, 18)), `linker Rand ${text(v.feld(x, 18))}`)
          assert.ok(schwarz(v.feld(63 - x, 18)), `rechter Rand ${text(v.feld(63 - x, 18))}`)
          // gleich hinter dem Rand beginnt das Bild
          const innen = Math.ceil(rand) + 1
          assert.ok(nah(v.feld(innen, 18), ORANGE), `am Rand innen ${text(v.feld(innen, 18))}`)
        }
      }
    ],
    [
      'Standbild: quadratisches Bild eingepasst, mit Rändern',
      async () => {
        needMedien()
        await cmd({ type: 'goto', index: 3 })
        await sleep(1500)
        const v = await vorschau()
        const rand = randSpalten(v, 1)
        assert.ok(nah(v.feld(32, 18), MAGENTA), `Mitte ${text(v.feld(32, 18))} statt Magenta`)
        if (rand >= 2) {
          const x = Math.floor(rand / 2)
          assert.ok(schwarz(v.feld(x, 18)), `linker Rand ${text(v.feld(x, 18))}`)
          assert.ok(schwarz(v.feld(63 - x, 18)), `rechter Rand ${text(v.feld(63 - x, 18))}`)
        }
      }
    ],
    [
      'Überblendung: Zwischenbilder aus beiden Videos, am Ende das neue',
      async () => {
        needMedien()
        await cmd({ type: 'goto', index: 0 })
        await sleep(1500)
        assert.ok(nah((await vorschau()).feld(32, 18), BLAU), 'vor der Überblendung nicht Video A')
        await cmd({ type: 'setTransition', transition: 'crossfade', transitionMs: 1000 })
        // Mitte jedes paint über die Blende hinweg
        await app.evaluate(({ BrowserWindow }, finde) => {
          const win = eval(finde)(BrowserWindow)
          const d = { mitten: [] }
          globalThis.__blende = d
          d.bei = (_e, _dirty, image) => {
            const { width, height } = image.getSize()
            if (width < 64 || d.mitten.length > 500) return
            const px = image
              .crop({
                x: Math.floor(width / 2) - 4,
                y: Math.floor(height / 2) - 4,
                width: 8,
                height: 8
              })
              .toBitmap()
            const s = [0, 0, 0]
            for (let i = 0; i < px.length; i += 4) {
              s[0] += px[i + 2]
              s[1] += px[i + 1]
              s[2] += px[i]
            }
            d.mitten.push(s.map((x) => Math.round(x / (px.length / 4))))
          }
          win.webContents.on('paint', d.bei)
        }, SPIEGEL)
        await cmd({ type: 'next' })
        await sleep(2000)
        const mitten = await app.evaluate(({ BrowserWindow }, finde) => {
          const d = globalThis.__blende
          eval(finde)(BrowserWindow).webContents.off('paint', d.bei)
          return d.mitten
        }, SPIEGEL)
        const zwischen = mitten.filter((m) => !nah(m, BLAU, 30) && !nah(m, GELB, 30))
        console.log(
          `    ${mitten.length} paints in 2 s, ${zwischen.length} dazwischen ` +
            `(z. B. ${zwischen
              .filter((_, i) => i % 6 === 0)
              .slice(0, 5)
              .map(text)
              .join(' ')})`
        )
        assert.ok(zwischen.length >= 5, `nur ${zwischen.length} Zwischenbilder in der Blende`)
        // nie schwarz mitten in der Blende (eine Leinwand ohne Bild)
        assert.ok(!mitten.some(schwarz), 'schwarzes Bild in der Überblendung')
        assert.ok(nah(mitten.at(-1), GELB), `am Ende ${text(mitten.at(-1))} statt Gelb`)
        await cmd({ type: 'setTransition', transition: 'cut' })
      }
    ],
    [
      'Ruhebild: ohne Medium das Testbild, mit „aus“ schwarz',
      async () => {
        needMedien()
        await cmd({ type: 'setIdlePattern', pattern: 'bars-smpte' })
        await cmd({ type: 'clear' })
        // Warten statt fester Zeit: Auf dem macOS-Runner stand nach 1 s noch das letzte Bild des
        // Videos im Spiegel (sieben gleich gelbe Proben, PR 306) – das Ruhebild kam später.
        // sieben Farbbalken im oberen Teil: mindestens vier deutlich verschiedene
        let balken = []
        const testbild = async () => {
          const v = await vorschau()
          balken = Array.from({ length: 7 }, (_, i) => v.feld(Math.floor(((i + 0.5) * 64) / 7), 8))
          const verschieden = balken.filter((b, i) =>
            balken.slice(0, i).every((c) => b.some((x, j) => Math.abs(x - c[j]) > 60))
          )
          return verschieden.length >= 4
        }
        assert.ok(
          await waitFor(testbild, 8000, 250),
          `Testbild fehlt: Balken ${balken.map(text).join(' ')}`
        )
        await cmd({ type: 'setIdlePattern', pattern: 'off' })
        const schwarzBild = async () => {
          const aus = await vorschau()
          return schwarz(aus.feld(32, 18)) && schwarz(aus.feld(5, 5))
        }
        assert.ok(await waitFor(schwarzBild, 8000, 250), 'mit „aus“ nicht schwarz')
      }
    ],
    [
      'Stopp: Spiegel weg, Port frei',
      async () => {
        needMedien()
        await page.evaluate(() => window.api.player.streamStop())
        const offen = () =>
          app.evaluate(({ BrowserWindow }, finde) => !!eval(finde)(BrowserWindow), SPIEGEL)
        assert.ok(await waitFor(async () => !(await offen()), 5000), 'Spiegel bleibt offen')
        assert.ok(await waitFor(() => portFree(PORT), 5000), 'Port bleibt belegt')
      }
    ]
  ])
} finally {
  await ctx.close()
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
