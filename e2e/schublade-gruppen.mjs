// Schublade in Gruppen (B35) in der echten App: Video-Player und Stage-Timer ordnen ihre
// Abschnitte in Inhalt, Ablauf, Ausgaben und Erweitert – in fester Reihenfolge, die Ausgaben so
// benannt wie die Schalter der Leiste. Im Dialog unter „Darstellung“ „Linien“ statt Überschriften:
// keine Überschrift, eine Linie zwischen den Gruppen, die Schublade wird um die Überschriften
// kürzer. Timer oder Uhr steht als Knopfgruppe über der Vorschau; als Uhr fällt „Ablauf“ weg.
// Gemeinsame Bausteine (Schritt 2): NDI in Player und Timer derselbe Abschnitt, die Auflösung in
// Player, Testbild und Video-Generator derselbe Baustein mit Vorgaben und „Aus LED-Wall“.
// Still: kein Ausgabefenster, kein Ton.

import assert from 'node:assert/strict'
import { launchApp, openRoute, runSteps, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { page } = ctx
const schublade = () => page.getByTestId('settings-drawer')
const leiste = () => page.getByTestId('tool-bar')

/** Namen im Kopf: Erst wenn er dasteht, ist das neue Werkzeug geladen */
const NAMEN = {
  '/tool/video-player': 'Video-Player',
  '/tool/stage-timer': 'Stage-Timer & Uhr',
  '/tool/test-patterns': 'Testbildgenerator',
  '/tool/video-generator': 'Video-Generator'
}

/** Werkzeug bei 1366 × 768 öffnen, Schublade auf (angeheftet ab Werk) */
async function oeffnen(route) {
  await page.setViewportSize({ width: 1366, height: 768 })
  await openRoute(page, route)
  // openRoute setzt nur die Adresse: Bis der Kopf das neue Werkzeug nennt, stehen „tool-main“ und
  // Schublade des vorigen noch da. Danach den Zustand am Knopf lesen, nicht an der Schublade – in
  // der macOS-CI kam sie nach dem Nachsehen, der Klick schloss sie wieder (PR 318).
  await page
    .locator('header')
    .getByRole('heading', { level: 1, name: NAMEN[route], exact: true })
    .waitFor()
  const knopf = page.locator('header').getByRole('button', { name: 'Einstellungen', exact: true })
  await knopf.waitFor()
  if ((await knopf.getAttribute('aria-expanded')) !== 'true') await knopf.click()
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
  ],
  [
    'NDI: derselbe Abschnitt in Player und Timer – Kopf mit Name, Auflösung und Bildrate',
    async () => {
      for (const route of ['/tool/video-player', '/tool/stage-timer']) {
        await oeffnen(route)
        const kopf = schublade().locator('section > button[data-info-name="NDI"]')
        assert.match(
          await kopf.locator('span.text-xs.truncate').innerText(),
          /^„.+“ · \d+ × \d+ · (25|30|50) fps$/,
          route
        )
        await kopf.click()
        // mit Binding die Felder, ohne (CI) der Hinweis – in beiden Werkzeugen gleich
        const bereich = kopf.locator('xpath=..')
        const ndi = await page.evaluate(() => window.api.timer.ndiStatus())
        if (ndi.available) {
          for (const name of ['Quellenname im Netz', 'Auflösung', 'Bildrate'])
            await bereich.locator(`[data-info-name="${name}"]`).waitFor()
          assert.equal(
            await bereich.locator('[data-info-name="Ton mitsenden"]').count(),
            route.includes('player') ? 1 : 0,
            `Ton nur im Player (${route})`
          )
        } else await bereich.getByText(/NDI-Modul nicht verfügbar/).waitFor()
        await kopf.click()
      }
    }
  ],
  [
    'Auflösung: derselbe Baustein in Player, Testbild und Video-Generator, „Aus LED-Wall“',
    async () => {
      const vorgaben = ['1280 × 720', '1920 × 1080', '2560 × 1440', '3840 × 2160']
      for (const [route, name] of [
        ['/tool/video-player', 'Wand-Auflösung'],
        ['/tool/test-patterns', 'Auflösung'],
        ['/tool/video-generator', 'Größe']
      ]) {
        await oeffnen(route)
        const feld = schublade().locator(`[data-info-name="${name}"]`).first()
        await feld.waitFor()
        const breite = feld.getByRole('textbox', { name: 'Breite', exact: true })
        const hoehe = feld.getByRole('textbox', { name: 'Höhe', exact: true })
        for (const v of vorgaben) await feld.getByRole('button', { name: v, exact: true }).waitFor()

        // Vorgabe: Maße übernommen, die Vorgabe als gewählt markiert
        const hd = feld.getByRole('button', { name: '1280 × 720', exact: true })
        await hd.click()
        assert.ok(
          await waitFor(async () => (await breite.inputValue()) === '1280', 5_000),
          `${route}: Breite nach „1280 × 720“`
        )
        assert.equal(await hoehe.inputValue(), '720')
        assert.equal(await hd.getAttribute('aria-pressed'), 'true')

        // frischer Konfigurator: 496-2,0, 4 × 2,5 m = 8 × 5 Module à 240 px; Herkunft darunter
        await feld.getByRole('button', { name: 'Aus LED-Wall', exact: true }).click()
        assert.ok(
          await waitFor(async () => (await breite.inputValue()) === '1920', 5_000),
          `${route}: Breite aus der LED-Wand`
        )
        assert.equal(await hoehe.inputValue(), '1200')
        await feld.getByText(/^Aus dem LED-Wall-Konfigurator/).waitFor()
        assert.equal(await hd.getAttribute('aria-pressed'), 'false')
      }
    }
  ]
])

await ctx.close()
