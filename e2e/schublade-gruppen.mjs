// Schublade in Gruppen (B35) in der echten App: Video-Player und Stage-Timer ordnen ihre
// Abschnitte in Inhalt, Ablauf, Ausgaben und Erweitert – in fester Reihenfolge, die Ausgaben so
// benannt wie die Schalter der Leiste. Im Dialog unter „Darstellung“ „Linien“ statt Überschriften:
// keine Überschrift, eine Linie zwischen den Gruppen, die Schublade wird um die Überschriften
// kürzer. Timer oder Uhr steht als Knopfgruppe über der Vorschau; als Uhr fällt „Ablauf“ weg.
// Still: kein Ausgabefenster, kein Ton.

import assert from 'node:assert/strict'
import { launchApp, openRoute, runSteps, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { page } = ctx
const schublade = () => page.getByTestId('settings-drawer')
const leiste = () => page.getByTestId('tool-bar')

/** Werkzeug bei 1366 × 768 öffnen, Schublade auf (angeheftet ab Werk) */
async function oeffnen(route) {
  await page.setViewportSize({ width: 1366, height: 768 })
  await openRoute(page, route)
  await page.getByTestId('tool-main').waitFor()
  if (
    !(await schublade()
      .isVisible()
      .catch(() => false))
  )
    await page.locator('header').getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await schublade().waitFor()
}

/** Gruppen mit Überschrift (oder null), Abschnitten (Titel, auf/zu) und der Linie davor */
const gruppen = () =>
  schublade().evaluate((el) =>
    [...el.querySelectorAll('[data-gruppe]')].map((g) => {
      const linie = getComputedStyle(g, '::before')
      return {
        name: g.dataset.gruppe,
        ueberschrift: g.querySelector(':scope > [aria-hidden]')?.textContent ?? null,
        linie: linie.display !== 'none' && linie.height === '1px',
        abschnitte: [...g.querySelectorAll(':scope > section > button[data-info-name]')].map(
          (b) => ({ titel: b.dataset.infoName, offen: b.getAttribute('aria-expanded') === 'true' })
        )
      }
    })
  )
const titel = (g) => g.abschnitte.map((a) => a.titel)

/** Höhe des Inhalts der Schublade: von der ersten bis zur letzten Gruppe */
const inhalt = () =>
  schublade().evaluate((el) => {
    const g = [...el.querySelectorAll('[data-gruppe]')]
    return Math.round(g.at(-1).getBoundingClientRect().bottom - g[0].getBoundingClientRect().top)
  })

/** Einstellungs-Dialog: Gruppen in der Schublade umschalten, bis settings.json es hat */
async function gruppenArt(label, wert) {
  await page.getByRole('button', { name: 'Mottulbox', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Einstellungen der ganzen App' })
  await dlg.waitFor()
  await dlg.getByRole('tab', { name: 'Darstellung' }).click()
  await dlg
    .getByRole('group', { name: 'Gruppen in der Schublade' })
    .getByRole('button', { name: label, exact: true })
    .click()
  assert.ok(
    await waitFor(
      async () => (await page.evaluate(() => window.api.getSettings())).schubladeGruppen === wert,
      5_000
    ),
    `Einstellung „${label}“ nicht gespeichert`
  )
  await page.keyboard.press('Escape')
  await dlg.waitFor({ state: 'detached' })
}

let timerMitUeberschriften = 0

await runSteps('Schublade in Gruppen (B35)', [
  [
    'Video-Player: Inhalt, Ablauf, Ausgaben, Erweitert – Ausgaben wie die Leiste, Import zu',
    async () => {
      await oeffnen('/tool/video-player')
      const g = await gruppen()
      assert.deepEqual(
        g.map((x) => x.name),
        ['Inhalt', 'Ablauf', 'Ausgaben', 'Erweitert']
      )
      assert.deepEqual(
        g.map((x) => x.ueberschrift),
        ['Inhalt', 'Ablauf', 'Ausgaben', 'Erweitert'],
        'Überschriften ab Werk'
      )
      assert.deepEqual(titel(g[0]), ['Wand', 'Bild einpassen'])
      assert.deepEqual(titel(g[1]), ['Wiedergabe', 'Wenn nichts läuft'])
      assert.deepEqual(titel(g[2]), ['NDI', 'Stream fürs Heimnetz', 'Handy'])
      assert.deepEqual(titel(g[3]), ['Import'])
      assert.ok(
        g[2].abschnitte.every((a) => !a.offen),
        'Ausgaben ab Werk zugeklappt'
      )
      assert.equal(g[3].abschnitte[0].offen, false, 'Import ab Werk zugeklappt')
      // derselbe Name wie der Schalter in der Leiste
      await leiste().getByRole('button', { name: 'Handy', exact: true }).waitFor()
    }
  ],
  [
    'Stage-Timer: Timer oder Uhr über der Vorschau, Ausgaben mit „Handy & Browser“, ohne Knopf',
    async () => {
      await oeffnen('/tool/stage-timer')
      const wahl = page.getByTestId('tool-main').getByRole('group', { name: 'Timer oder Uhr' })
      await wahl.waitFor()
      const vorschau = page.getByTestId('tool-main').locator('.aspect-video').first()
      const [w, v] = [await wahl.boundingBox(), await vorschau.boundingBox()]
      assert.ok(w.y + w.height <= v.y, 'Knopfgruppe über der Vorschau')
      assert.ok(Math.abs(w.width - v.width) <= 2, 'so breit wie die Vorschau')
      assert.equal(
        await wahl.getByRole('button', { name: 'Timer', exact: true }).getAttribute('aria-pressed'),
        'true'
      )
      // die Wahl steht nicht mehr in der Schublade
      assert.equal(await schublade().locator('option[value="clock"]').count(), 0)

      const g = await gruppen()
      assert.deepEqual(
        g.map((x) => x.name),
        ['Inhalt', 'Ablauf', 'Ausgaben']
      )
      assert.deepEqual(titel(g[0]), ['Anzeige'])
      assert.deepEqual(titel(g[1]), ['Ablauf und Farben'])
      assert.deepEqual(titel(g[2]), ['NDI', 'Stream fürs Heimnetz', 'Handy & Browser'])
      await leiste().getByRole('button', { name: 'Handy & Browser', exact: true }).waitFor()
      timerMitUeberschriften = await inhalt()

      // Steuerseite und Bühnenanzeige in einem Abschnitt; Ein und Aus nur in der Leiste
      const handy = schublade().getByRole('button', { name: /^Handy & Browser/ })
      await handy.click()
      await schublade()
        .getByText(/Bühnenanzeige im Browser/)
        .waitFor()
      assert.equal(
        await schublade()
          .getByRole('button', { name: /Aktivieren/ })
          .count(),
        0
      )
      await handy.click()

      // als Uhr: kein „Ablauf“
      await wahl.getByRole('button', { name: 'Uhr', exact: true }).click()
      assert.ok(
        await waitFor(async () => (await gruppen()).length === 2, 5_000),
        'Ablauf bleibt als Uhr'
      )
      assert.deepEqual(
        (await gruppen()).map((x) => x.name),
        ['Inhalt', 'Ausgaben']
      )
      await wahl.getByRole('button', { name: 'Timer', exact: true }).click()
      assert.ok(await waitFor(async () => (await gruppen()).length === 3, 5_000), 'zurück')
    }
  ],
  [
    'Linien statt Überschriften: keine Überschrift, Linie ab der zweiten Gruppe, kürzer',
    async () => {
      await gruppenArt('Linien', 'linien')
      await oeffnen('/tool/stage-timer')
      assert.ok(await waitFor(async () => (await gruppen())[0].ueberschrift === null, 5_000))
      const g = await gruppen()
      assert.deepEqual(
        g.map((x) => x.linie),
        [false, true, true],
        'Linie nur zwischen den Gruppen'
      )
      // drei Überschriften zu 25 px fallen weg, die Linien kosten nichts
      const kuerzer = timerMitUeberschriften - (await inhalt())
      assert.ok(kuerzer >= 70, `nur ${kuerzer} px kürzer`)
      await gruppenArt('Überschriften', 'ueberschriften')
      assert.ok(await waitFor(async () => (await gruppen())[0].ueberschrift === 'Inhalt', 5_000))
    }
  ]
])

await ctx.close()
