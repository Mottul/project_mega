// Info-Zeile in der Kopfzeile (B34) in der echten App: Startbildschirm, Werkzeug, kleines Fenster;
// Maus und Tab, nichts hinter einem modalen Dialog, keine in Ausgaben, Kopfzeile gleich hoch – auch
// wenn ein langer Satz auf zwei Zeilen umbricht (im kleinen Fenster wüchse sonst das Fenster) –,
// und mit der Akku-Warnung: Tönung bleibt, ihr Text weicht nur, solange die Zeile etwas zeigt.
// Woher der Text kommt, prüft lib/infoZeile.test.ts. Still: kein Ausgabefenster, kein Ton
// (MOTTULBOX_TEST_AKKU=1 spielt den Akku, „etwas läuft“ meldet api.setAktiv wie in show-check).

import assert from 'node:assert/strict'
import { launchApp, openRoute, runSteps, waitFor } from './harness.mjs'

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
  ]
])

await ctx.close()
