// Info-Zeile in der Kopfzeile (B34) in der echten App: Startbildschirm, Werkzeug, kleines Fenster;
// Maus und Tab, nichts hinter einem modalen Dialog, keine in Ausgaben, Kopfzeile gleich hoch – auch
// wenn ein langer Satz auf zwei Zeilen umbricht (im kleinen Fenster wüchse sonst das Fenster) –,
// und mit der Akku-Warnung: Tönung bleibt, ihr Text weicht nur, solange die Zeile etwas zeigt.
// Dazu im Video-Player und im Stage-Timer jedes Bedienelement mit der Maus angefahren: Die Zeile
// zeigt einen Satz, und er passt in ihre zwei Zeilen (`ohneSatz`).
// Woher der Text kommt, prüft lib/infoZeile.test.ts. Kein Ton, keine Fernsteuerung; die Ausgabe des
// Timers geht im letzten Schritt kurz als Fenster auf, nie im Vollbild (MOTTULBOX_TEST_AKKU=1
// spielt den Akku, „etwas läuft“ meldet api.setAktiv wie in show-check).

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  aufraeumen,
  findFfmpeg,
  launchApp,
  openRoute,
  runSteps,
  Skip,
  waitFor
} from './harness.mjs'

const ctx = await launchApp({ env: { MOTTULBOX_TEST_AKKU: '1' } })
const { app, page } = ctx
let klein = null

const zeile = (p) => p.getByTestId('info-zeile')
/** Name und Text der Zeile – sie stehen nur als CSS-Inhalt im Bild, nicht als Text im DOM */
const inhalt = (p) => zeile(p).evaluate((el) => `${el.dataset.name} ${el.dataset.text}`.trim())
/** Zeilen der Info-Zeile (je 18 px hoch) */
const zeilen = (p) => zeile(p).evaluate((el) => Math.round(el.getBoundingClientRect().height / 18))
const kopfHoehe = (p) =>
  p.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height))
/** Maus auf den freien Platz der Kopfzeile: dort gibt es nichts zu beschreiben */
async function wegfahren(p) {
  const frei = p.locator('header [data-info-aus]')
  const b = await frei.boundingBox()
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await zeile(p).waitFor({ state: 'detached', timeout: 5_000 })
}

/** Bedienelemente der Kopfzeile, der Leiste, der Schublade und der Arbeitsfläche */
const BEDIENBAR = ['header', ...['tool-bar', 'settings-drawer', 'tool-main'].map(testId)]
  .flatMap((wo) =>
    ['button', 'input', 'select', 'textarea', 'a[href]'].map((was) => `${wo} ${was}`)
  )
  .join()
function testId(id) {
  return `[data-testid="${id}"]`
}

/**
 * Fährt alle sichtbaren Elemente zu `auswahl` mit der Maus an und liefert die, zu denen die Zeile
 * keinen Satz zeigt oder einen, der nicht in ihre zwei Zeilen passt (Schriften sind je System
 * verschieden breit: nur unter Windows). Was die Maus nicht trifft (die Pfeile der Playlist, erst
 * mit der Tastatur sichtbar), bekommt den Fokus. Das ⓘ prüft ein eigener Schritt.
 */
async function ohneSatz(p, auswahl) {
  const n = await p.evaluate((sel) => {
    document.querySelectorAll('[data-e2e-nr]').forEach((el) => el.removeAttribute('data-e2e-nr'))
    const alle = [...document.querySelectorAll(sel)].filter(
      (el) => el.checkVisibility() && !('infotip' in el.dataset)
    )
    alle.forEach((el, i) => (el.dataset.e2eNr = String(i)))
    return alle.length
  }, auswahl)
  assert.ok(n > 0, `nichts zu „${auswahl}“`)
  const fehlt = []
  let vorher = ''
  await p.keyboard.press('Tab') // Fokus aus dem Skript zählt danach als Tastaturfokus
  for (let i = 0; i < n; i++) {
    const ort = await p.evaluate((nr) => {
      const el = document.querySelector(`[data-e2e-nr="${nr}"]`)
      if (!el) return null // inzwischen weg (Auftrag fertig)
      const gesperrt = el.matches(':disabled')
      // gesperrt und erst mit der Tastatur sichtbar (Pfeile am Rand der Playlist): Dorthin kommen
      // weder Maus noch Fokus
      if (gesperrt && el.parentElement.getBoundingClientRect().width <= 1) return null
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      const r = el.getBoundingClientRect()
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2]
      const da = document.elementFromPoint(x, y)
      const maus = gesperrt || el.contains(da)
      if (!maus) el.focus({ preventScroll: true })
      const name =
        el.getAttribute('aria-label') ||
        (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)
          ? el.closest('[data-info-name]')?.dataset.infoName
          : el.textContent.trim())
      return { x, y, maus, name: name || el.title || el.tagName, gesperrt }
    }, i)
    if (!ort) continue
    if (ort.maus) await p.mouse.move(ort.x, ort.y)
    const lies = () =>
      p.evaluate(() => {
        const z = document.querySelector('[data-testid="info-zeile"]')
        return z
          ? {
              name: z.dataset.name,
              text: z.dataset.text,
              passt: z.scrollHeight <= z.clientHeight + 1
            }
          : { name: '', text: '', passt: true }
      })
    await p.waitForTimeout(25)
    let da = await lies()
    // dasselbe wie eben: Steht es noch vom Element davor da (Nachlauf 400 ms)?
    if (`${da.name}|${da.text}` === vorher) {
      await p.waitForTimeout(450)
      da = await lies()
    }
    vorher = `${da.name}|${da.text}`
    const wie = ort.gesperrt ? ' (gesperrt)' : ''
    if (!da.text) fehlt.push(`${ort.name}${wie}`)
    else if (!da.passt && process.platform === 'win32')
      fehlt.push(`${ort.name}: zu lang – ${da.text}`)
    if (process.env.E2E_SAETZE) console.log(`    ${ort.name}${wie} → ${da.name} | ${da.text}`)
  }
  return fehlt
}

/** Wie `ohneSatz` für Anzeigen: Jede Auswahl muss auch etwas treffen */
async function anzeigenOhneSatz(p, auswahlen) {
  const fehlt = []
  for (const a of auswahlen) {
    if ((await p.locator(a).count()) === 0) fehlt.push(`nichts zu „${a}“`)
    else fehlt.push(...(await ohneSatz(p, a)))
  }
  return fehlt
}
/** was gerade läuft, rechts in der Leiste – und Anzahl und Dauer im Kopf eines Felds */
const IN_LEISTE = `${testId('tool-bar')} > [data-info-name]`
const imKopf = (feld) => `${testId(feld)} [data-pane-kopf] > span [data-info-name]`

/** Schublade auf, alle Bereiche darin aufgeklappt */
async function allesAuf(p) {
  const knopf = p.getByRole('button', { name: 'Einstellungen', exact: true })
  if ((await knopf.getAttribute('aria-expanded')) !== 'true') await knopf.click()
  const zu = p.locator(`${testId('settings-drawer')} section > button[aria-expanded="false"]`)
  while ((await zu.count()) > 0) await zu.first().click()
}

/** Menü öffnen, seine Einträge anfahren, mit Esc schließen */
async function menue(p, knopf) {
  await p.getByRole('button', { name: knopf, exact: true }).click()
  await p.getByRole('menu').waitFor()
  const fehlt = await ohneSatz(p, '[role="menu"] [role^="menuitem"]')
  await p.keyboard.press('Escape')
  await p.getByRole('menu').waitFor({ state: 'detached' })
  return fehlt.map((f) => `Menü „${knopf}“ › ${f}`)
}

const probe = mkdtempSync(join(tmpdir(), 'mottulbox-e2e-info-'))

await runSteps('Info-Zeile (B34)', [
  [
    'Startbildschirm: Kachel nennt Namen und Beschreibung, Kopfzeile bleibt gleich hoch',
    async () => {
      await openRoute(page, '/')
      const vorher = await kopfHoehe(page)
      await wegfahren(page)
      await page.getByRole('button', { name: 'Medien-Info', exact: true }).hover()
      await zeile(page).waitFor({ timeout: 5_000 })
      const text = await inhalt(page)
      assert.match(text, /^Medien-Info\s+\S/, text)
      assert.equal(await kopfHoehe(page), vorher, 'Kopfzeile wächst')
      // Stern in der Kachel: eigenes Bedienelement, eigener Name
      await page
        .getByRole('button', { name: 'Medien-Info', exact: true })
        .locator('[aria-pressed]')
        .hover()
      assert.ok(await waitFor(async () => /Favoriten/.test(await inhalt(page)), 5_000), 'Stern')
      await wegfahren(page)
    }
  ],
  [
    'Werkzeug: Checkbox mit ⓘ zeigt Beschriftung und ersten Satz, das ⓘ selbst ebenso',
    async () => {
      await openRoute(page, '/tool/media-info')
      const feld = page.locator('[data-info-name="Tiefenanalyse"]')
      await feld.waitFor()
      const vorher = await kopfHoehe(page)
      await feld.getByText('Tiefenanalyse').hover()
      await zeile(page).waitFor({ timeout: 5_000 })
      const text = await inhalt(page)
      assert.match(text, /^Tiefenanalyse\s+Liest die ersten Bilder/, text)
      assert.ok(!/Netzlaufwerken/.test(text), 'mehr als der erste Satz')
      assert.ok((await zeilen(page)) <= 2, 'mehr als zwei Zeilen')
      // nur im Bild, nicht als Text: Suchen nach Text finden den Namen weiter nur einmal
      assert.equal(await zeile(page).evaluate((el) => el.textContent), '')
      await feld.getByRole('button', { name: /Erklärung zu „Tiefenanalyse“/ }).hover()
      assert.match(await inhalt(page), /^Tiefenanalyse\s+Liest/)
      assert.equal(await kopfHoehe(page), vorher, 'Kopfzeile wächst')
      await page.keyboard.press('Escape') // Blase des ⓘ zu
      await wegfahren(page)
    }
  ],
  [
    'Tab: der Fokus schreibt in die Zeile, ohne Maus',
    async () => {
      await page.keyboard.press('Tab')
      await zeile(page).waitFor({ timeout: 5_000 })
      const name = await page.evaluate(() => {
        const el = document.activeElement
        return (el.getAttribute('aria-label') || el.textContent || '').trim()
      })
      const text = await inhalt(page)
      assert.ok(name && text.startsWith(name.slice(0, 12)), `${text} ≠ ${name}`)
    }
  ],
  [
    'Modaler Dialog: hinter ihm ändert sich die Zeile nicht',
    async () => {
      await wegfahren(page)
      await page.getByRole('button', { name: 'Mottulbox', exact: true }).click()
      const dlg = page.getByRole('dialog', { name: 'Einstellungen der ganzen App' })
      await dlg.waitFor()
      await dlg.getByRole('tab', { name: 'Programme' }).hover()
      await page.waitForTimeout(600)
      assert.equal(await zeile(page).count(), 0, 'Zeile hinter dem Dialog')
      await page.keyboard.press('Escape')
      await dlg.waitFor({ state: 'detached' })
    }
  ],
  [
    'Kleines Fenster: Zeile eines Rechners, Fensterhöhe bleibt',
    async () => {
      const ev = app.waitForEvent('window')
      await page.evaluate(() => window.api.openToolWindow('power-load'))
      klein = await ev
      await klein.waitForLoadState()
      const feld = klein.locator('[data-info-name="Spannung U"]')
      await feld.waitFor({ timeout: 10_000 })
      // main passt die Höhe nach dem Laden dem Inhalt an – erst messen, wenn sie steht
      let hoch = -1
      assert.ok(
        await waitFor(
          async () => {
            const h = await klein.evaluate(() => window.innerHeight)
            const fest = h === hoch
            hoch = h
            return fest
          },
          10_000,
          400
        ),
        'Fensterhöhe kommt nicht zur Ruhe'
      )
      const kopf = await kopfHoehe(klein)
      await feld.locator('input').hover()
      await zeile(klein).waitFor({ timeout: 5_000 })
      assert.match(await inhalt(klein), /^Spannung U/)
      await klein.waitForTimeout(300)
      assert.equal(await kopfHoehe(klein), kopf, 'Kopfzeile wächst')
      assert.equal(await klein.evaluate(() => window.innerHeight), hoch, 'Fenster wächst')
      // Ein Satz, der umbricht: Der Kopf des kleinen Fensters ist niedriger als zwei Zeilen – die
      // Zeile liegt darüber, Kopf und Fenster bleiben gleich hoch
      await feld.evaluate((el) => {
        el.dataset.info =
          'Ein langer Satz, der im kleinen Fenster sicher auf zwei Zeilen umbricht, weil er viel länger ist als der freie Platz in der Kopfzeile.'
      })
      await wegfahren(klein)
      await feld.locator('input').hover()
      assert.ok(await waitFor(async () => /langer Satz/.test(await inhalt(klein)), 5_000), 'Satz')
      assert.equal(await zeilen(klein), 2, 'zwei Zeilen')
      await klein.waitForTimeout(300)
      assert.equal(await kopfHoehe(klein), kopf, 'Kopfzeile wächst mit zwei Zeilen')
      assert.equal(await klein.evaluate(() => window.innerHeight), hoch, 'Fenster wächst')
    }
  ],
  [
    'Ausgabe: keine Kopfzeile, keine Info-Zeile',
    async () => {
      // die Ausgabe des Stage-Timers als Seite im Hauptfenster – still, ohne eigenes Fenster
      await openRoute(page, '/timer-output')
      await page.mouse.move(400, 300)
      await page.mouse.move(420, 320)
      await page.waitForTimeout(500)
      assert.equal(await page.locator('header').count(), 0, 'Kopfzeile in der Ausgabe')
      assert.equal(await zeile(page).count(), 0, 'Info-Zeile in der Ausgabe')
    }
  ],
  [
    'Akku-Warnung: Tönung bleibt, ihr Text weicht der Zeile – bei ruhender Maus nur 3 s',
    async () => {
      await openRoute(page, '/tool/media-info')
      // die ruhende Maus liegt nach dem Wechsel womöglich über einem Element
      await page.locator('[data-info-name="Tiefenanalyse"]').waitFor()
      await wegfahren(page)
      await page.evaluate(() => window.api.setAktiv('jingle', true))
      try {
        const akku = page.getByTestId('akku-hinweis')
        await akku.waitFor({ timeout: 10_000 })
        const ton = () => page.evaluate(() => document.querySelector('header').className)
        assert.match(await ton(), /bg-(warning|danger)\/15/)
        await page.locator('[data-info-name="Tiefenanalyse"]').getByText('Tiefenanalyse').hover()
        await zeile(page).waitFor({ timeout: 5_000 })
        assert.equal(await akku.count(), 0, 'Akku-Text neben der Zeile')
        assert.match(await ton(), /bg-(warning|danger)\/15/, 'Tönung weg')
        // ruht die Maus (in der Show oft auf GO), steht nach 3 s wieder die Warnung
        await akku.waitFor({ timeout: 6_000 })
        assert.equal(await zeile(page).count(), 0, 'Zeile verdeckt die Warnung')
        // eine Bewegung bringt die Zeile zurück
        await page
          .locator('[data-info-name="Tiefenanalyse"]')
          .getByText('Tiefenanalyse')
          .hover({
            position: { x: 3, y: 3 }
          })
        await zeile(page).waitFor({ timeout: 5_000 })
        await wegfahren(page)
        await akku.waitFor({ timeout: 5_000 })
      } finally {
        await page.evaluate(() => window.api.setAktiv('jingle', false))
      }
    }
  ],
  [
    'Stage-Timer: zu jedem Bedienelement ein Satz – leer, mit Abschnitten und als Uhr',
    async () => {
      await page.setViewportSize({ width: 1366, height: 768 })
      const befehl = (c) => page.evaluate((x) => window.api.timer.command(x), c)
      await openRoute(page, '/tool/stage-timer')
      await page.getByTestId('feld-abschnitte').waitFor()
      const fehlt = [
        ...(await ohneSatz(page, BEDIENBAR)),
        ...(await anzeigenOhneSatz(page, [IN_LEISTE]))
      ].map((f) => `ohne Abschnitte: ${f}`)
      await befehl({
        type: 'setSegments',
        segments: ['Begrüßung', 'Vortrag', 'Fragen'].map((title, i) => ({
          ...{ id: `s${i}`, speaker: `Redner ${i + 1}`, title, durationSec: 300 }
        }))
      })
      await befehl({ type: 'goto', index: 1 })
      await befehl({ type: 'message', text: 'Bitte zum Ende kommen', flash: false })
      await page.getByTestId('danach').waitFor()
      await allesAuf(page)
      fehlt.push(...(await ohneSatz(page, BEDIENBAR)))
      const anzeigen = [IN_LEISTE, imKopf('feld-abschnitte')]
      anzeigen.push(...['timer-vorschau', 'danach'].map(testId))
      fehlt.push(...(await anzeigenOhneSatz(page, anzeigen)))
      await page
        .getByRole('group', { name: 'Timer oder Uhr' })
        .getByRole('button', { name: 'Uhr' })
        .click()
      await page.getByTestId('feld-abschnitte').waitFor({ state: 'detached' })
      await allesAuf(page)
      fehlt.push(...(await ohneSatz(page, BEDIENBAR)).map((f) => `als Uhr: ${f}`))
      assert.deepEqual([...new Set(fehlt)], [])
    }
  ],
  [
    'Video-Player: zu jedem Bedienelement ein Satz – Bibliothek, Playlist, Bühne, Schublade, Menüs',
    async () => {
      const ffmpeg = findFfmpeg()
      if (!ffmpeg) throw new Skip('ffmpeg fehlt (npm run ff:fetch)')
      const [clip, foto, kaputt] = ['Clip.mp4', 'Foto.png', 'Kaputt.mp4'].map((f) => join(probe, f))
      const bild = ['-f', 'lavfi', '-i', 'color=c=teal:s=320x180:r=25:d=30']
      // Ton ist Stille – der Player startet ohnehin stumm
      const ton = ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest']
      const h264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac']
      execFileSync(ffmpeg, ['-v', 'error', '-y', ...bild, ...ton, ...h264, clip])
      execFileSync(ffmpeg, ['-v', 'error', '-y', ...bild, '-frames:v', '1', foto])
      writeFileSync(kaputt, 'kein Video') // bleibt als Fehler in der Import-Liste stehen
      const medien = () => page.evaluate(() => window.api.player.libraryList())
      await page.evaluate(
        (sources) =>
          window.api.player.import({ sources, fitMode: 'blur', wall: { width: 320, height: 180 } }),
        [clip, foto, kaputt]
      )
      assert.ok(await waitFor(async () => (await medien()).length === 2, 60_000), 'Import')
      await page.evaluate(async () => {
        const mediaIds = (await window.api.player.libraryList()).map((m) => m.id)
        const player = {
          savedPlaylists: [{ name: 'Abend', mediaIds }],
          loudnormEnabled: true
        }
        await window.api.setSettings({ player })
        const { command } = window.api.player
        await command({ type: 'add', mediaIds })
        await command({ type: 'pause' })
        await command({ type: 'setTransition', transition: 'crossfade', transitionMs: 1000 })
        await command({ type: 'setIdleMedia', url: 'media://fehlt', kind: 'image' })
      })
      await openRoute(page, '/tool/video-player')
      await page.getByTestId('danach').waitFor()
      await allesAuf(page)
      const fehlt = await ohneSatz(page, BEDIENBAR)
      const anzeigen = [IN_LEISTE, imKopf('feld-playlist'), imKopf('feld-bibliothek')]
      anzeigen.push(...['vorschau', 'restzeit', 'ton', 'danach'].map(testId))
      fehlt.push(...(await anzeigenOhneSatz(page, anzeigen)))
      for (const knopf of ['Mehr zur Playlist', 'Importieren', 'Mehr zur Bibliothek'])
        fehlt.push(...(await menue(page, knopf)))
      // die Bibliothek als Liste hat eigene Knöpfe je Medium
      await page.getByRole('button', { name: 'Mehr zur Bibliothek', exact: true }).click()
      await page.getByRole('menuitemradio', { name: 'Liste' }).click()
      const liste = await ohneSatz(page, `${testId('feld-bibliothek')} button`)
      fehlt.push(...liste.map((f) => `Bibliothek als Liste: ${f}`))
      // ausgeblendet sagt der Knopf der Vorschau, wie sie wiederkommt
      await page.getByRole('button', { name: 'Vorschau ausblenden' }).click()
      await page.getByTestId('schild').waitFor({ state: 'detached' })
      const streifen = await ohneSatz(page, `${testId('feld-buehne')} button`)
      fehlt.push(...streifen.map((f) => `ohne Vorschau: ${f}`))
      assert.deepEqual([...new Set(fehlt)], [])
    }
  ],
  [
    'Offene Ausgabe: auch „Fenster schließen“ und „Monitor wechseln“ sagen, was sie tun',
    async () => {
      await openRoute(page, '/tool/stage-timer')
      await page.getByTestId('feld-buehne').waitFor()
      const auf = app.waitForEvent('window')
      await page.evaluate(() => window.api.timer.openOutput('fenster'))
      await auf
      try {
        await page
          .getByTestId('tool-bar')
          .getByRole('button', { name: /wechseln$/ })
          .waitFor()
        assert.deepEqual(await ohneSatz(page, `${testId('tool-bar')} button`), [])
      } finally {
        await page.evaluate(() => window.api.timer.closeOutput())
      }
    }
  ]
])

await ctx.close()
aufraeumen(probe)
