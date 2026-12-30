// Schnell zum nächsten Werkzeug: „Zuletzt benutzt“ am Startbildschirm (B18) und die Suche mit Strg+K
// aus jedem Fenster mit Kopfleiste (B2). Die Reihe zeigt die letzten sechs, das neueste vorn, auch
// Favoriten und kleine Werkzeuge, nur unter „Alle“ und ohne Suchtext, auch nach einem Neustart.
// Strg+K: tippen, Pfeile, Enter öffnet (kleine im eigenen Fenster), Esc schließt; nichts davon
// erreicht das Werkzeug darunter. Nicht in der Kundenansicht, nicht in kleinen Fenstern, nicht über
// einem Dialog.

import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  aufraeumen,
  katalogKachel,
  launchApp,
  openRoute,
  runSteps,
  sleep,
  waitFor
} from './harness.mjs'

const STRG = process.platform === 'darwin' ? 'Meta' : 'Control'
// eigener Benutzerordner: Der letzte Schritt startet die App damit noch einmal
const userData = mkdtempSync(join(tmpdir(), 'mottulbox-e2e-schnellzugriff-'))
writeFileSync(join(userData, 'settings.json'), JSON.stringify({ ytdlpAutoUpdate: false }))
let ctx = await launchApp({ userData })
let { app, page } = ctx

const kachel = (name) => katalogKachel(page, name)
const reihe = () =>
  page
    .getByTestId('zuletzt')
    .locator('[aria-describedby^="tool-desc-"]')
    .evaluateAll((k) => k.map((e) => e.getAttribute('aria-label')))
const dialog = (w = page) => w.getByRole('dialog', { name: 'Werkzeug wechseln' })
const feld = () => dialog().getByRole('combobox')
const treffer = () => dialog().getByRole('option')
const gewaehlt = () => dialog().locator('[aria-selected="true"]').getAttribute('id')
const route = (w = page) => w.evaluate(() => location.hash)
/** Die Kacheln stehen sofort da, die Reihe erst mit den Einstellungen, die der Startbildschirm lädt */
const reiheDa = () => page.getByTestId('zuletzt').waitFor()
const zumStart = async () => {
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await reiheDa()
}
/** Fenster eines kleinen Werkzeugs, sobald es seinen Inhalt zeigt */
const fensterVon = async (id) => {
  const w = await waitFor(() => app.windows().find((f) => f.url().includes(`/tool/${id}?`)))
  assert.ok(w, `kein Fenster für ${id}`)
  await w.getByTestId('tool-content').waitFor()
  return w
}
/** Drückt Strg+K und wartet kurz: Es öffnet sich nichts */
const oeffnetNichts = async (w, wo) => {
  await w.keyboard.press(`${STRG}+k`)
  await sleep(300)
  assert.equal(await dialog(w).count(), 0, `Suche öffnet sich ${wo}`)
}

try {
  await runSteps('Schnellzugriff', [
    [
      'Zuletzt benutzt: frisch keine Reihe; nach drei Werkzeugen stehen sie in umgekehrter Reihenfolge über den Kategorien (B18)',
      async () => {
        await kachel('Video-Konverter').waitFor()
        assert.equal(
          await page.getByTestId('zuletzt').count(),
          0,
          'Reihe ohne ein geöffnetes Werkzeug'
        )
        await kachel('Video-Konverter').click()
        await page.getByTestId('tool-content').waitFor()
        await zumStart()
        await kachel('Packliste').click()
        await page.getByTestId('tool-content').waitFor()
        await zumStart()
        // ein kleines, im eigenen Fenster
        await kachel('Timecode-Rechner').click()
        await fensterVon('timecode')
        const soll = ['Timecode-Rechner', 'Packliste', 'Video-Konverter']
        await waitFor(async () => (await reihe()).length === 3, 5_000)
        assert.deepEqual(await reihe(), soll)
        const [oben, kategorie] = await page.evaluate(() => [
          document.querySelector('[data-testid="zuletzt"]').getBoundingClientRect().bottom,
          document.querySelector('main [data-kategorie]').getBoundingClientRect().top
        ])
        assert.ok(oben <= kategorie, 'steht nicht über den Kategorien')
      }
    ],
    [
      'Zuletzt benutzt: ein Klick öffnet; das schon offene kleine Fenster rückt wieder nach vorn (B18)',
      async () => {
        await page
          .getByTestId('zuletzt')
          .getByRole('button', { name: 'Video-Konverter', exact: true })
          .click()
        await page.getByTestId('tool-content').waitFor()
        assert.equal(await route(), '#/tool/hap-converter')
        await zumStart()
        assert.equal((await reihe())[0], 'Video-Konverter')
        await kachel('Timecode-Rechner').click()
        assert.ok(await waitFor(async () => (await reihe())[0] === 'Timecode-Rechner', 5_000))
        assert.equal((await reihe()).length, 3, 'doppelt in der Reihe')
      }
    ],
    [
      'Zuletzt benutzt: nur unter „Alle“ und ohne Suchtext; ein Favorit bleibt in der Reihe (B18)',
      async () => {
        const suche = page.getByPlaceholder('Werkzeug suchen…')
        await suche.fill('pack')
        assert.equal(await page.getByTestId('zuletzt').count(), 0, 'mit Suchtext')
        await suche.fill('')
        await page.getByTestId('zuletzt').waitFor()
        await kachel('Packliste').hover()
        await kachel('Packliste').getByTitle('Zu Favoriten hinzufügen').click()
        await page.locator('[data-farbe]').first().waitFor()
        assert.ok((await reihe()).includes('Packliste'), 'Favorit fehlt')
        const ansicht = page.getByRole('group', { name: 'Ansicht' })
        await ansicht.getByRole('button', { name: 'Favoriten' }).click()
        assert.equal(await page.getByTestId('zuletzt').count(), 0, 'unter „Favoriten“')
        await ansicht.getByRole('button', { name: 'Alle' }).click()
        await page.getByTestId('zuletzt').waitFor()
      }
    ],
    [
      'Strg+K im Video-Konverter: „timer“, Enter öffnet den Stage-Timer (B2)',
      async () => {
        await openRoute(page, '/tool/hap-converter')
        await page.getByTestId('tool-content').waitFor()
        await page.keyboard.press(`${STRG}+k`)
        await feld().waitFor()
        assert.ok(await feld().evaluate((e) => e === document.activeElement), 'Feld ohne Fokus')
        await page.keyboard.type('timer')
        assert.match(await treffer().first().textContent(), /Stage-Timer/)
        await page.keyboard.press('Enter')
        assert.ok(await waitFor(async () => (await route()) === '#/tool/stage-timer', 5_000))
        assert.equal(await dialog().count(), 0, 'Suche bleibt offen')
      }
    ],
    [
      'Strg+K: Favoriten zuerst, Pfeile wählen im Kreis, Esc schließt und gibt den Fokus zurück – das Werkzeug darunter merkt davon nichts (B2)',
      async () => {
        const vorher = page.getByRole('button', { name: 'Kundenansicht' })
        await vorher.focus()
        await page.evaluate(() => {
          window.__tasten = []
          window.addEventListener('keydown', (e) => window.__tasten.push(e.key))
        })
        await page.keyboard.press(`${STRG}+k`)
        await feld().waitFor()
        assert.equal(await gewaehlt(), 'schnellsuche-packing-list', 'Favorit nicht vorn')
        await page.keyboard.press('ArrowUp')
        const letzter = await treffer().last().getAttribute('id')
        assert.equal(await gewaehlt(), letzter, 'Pfeil hoch springt nicht ans Ende')
        assert.ok(
          await dialog()
            .locator('[aria-selected="true"]')
            .evaluate((e) => {
              const [z, l] = [e, e.parentElement].map((x) => x.getBoundingClientRect())
              return z.top >= l.top - 1 && z.bottom <= l.bottom + 1
            }),
          'gewählte Zeile nicht im Bild'
        )
        await page.keyboard.press('ArrowDown')
        assert.equal(
          await gewaehlt(),
          'schnellsuche-packing-list',
          'Pfeil runter springt nicht an den Anfang'
        )
        await page.keyboard.type('gibtesnicht ')
        await dialog().getByText('Kein Werkzeug gefunden.').waitFor()
        await page.keyboard.press('Enter')
        await page.keyboard.press('Escape')
        assert.equal(await dialog().count(), 0, 'Esc schließt nicht')
        assert.equal(await route(), '#/tool/stage-timer')
        assert.ok(await vorher.evaluate((e) => e === document.activeElement), 'Fokus nicht zurück')
        const tasten = await page.evaluate(() => window.__tasten)
        assert.deepEqual(
          tasten.filter((t) => t !== 'Control' && t !== 'Meta'),
          [],
          'Tasten kamen beim Werkzeug an'
        )
      }
    ],
    [
      'Strg+K: ein kleines Werkzeug öffnet sein eigenes Fenster, das Hauptfenster bleibt, wo es ist; darin gibt es keine Suche (B2)',
      async () => {
        await page.keyboard.press(`${STRG}+k`)
        await feld().fill('dmx-dip')
        await treffer().first().click()
        const klein = await fensterVon('dmx-address')
        assert.equal(await route(), '#/tool/stage-timer')
        await oeffnetNichts(klein, 'im kleinen Fenster')
      }
    ],
    [
      'Strg+K: nicht über einem offenen Dialog und nicht in der Kundenansicht (B2)',
      async () => {
        await page.getByRole('button', { name: 'Mottulbox', exact: true }).click()
        await page.locator('[role="dialog"][aria-modal="true"]').waitFor()
        await oeffnetNichts(page, 'über den Einstellungen')
        await page.keyboard.press('Escape')
        await page.locator('[role="dialog"]').waitFor({ state: 'detached' })
        await page.getByRole('button', { name: 'Kundenansicht' }).click()
        await page.getByText('Strg+Shift+K zum Verlassen').waitFor()
        await oeffnetNichts(page, 'in der Kundenansicht')
        await page.keyboard.press('Control+Shift+K')
        await kachel('Video-Konverter').waitFor()
        // hier wieder, auch ohne ein Werkzeug darunter
        await page.keyboard.press(`${STRG}+k`)
        await feld().waitFor()
        await page.keyboard.press('Escape')
      }
    ],
    [
      'Zuletzt benutzt: nach einem Neustart der App noch da (B18)',
      async () => {
        await reiheDa()
        const vorher = await reihe()
        assert.deepEqual(vorher.slice(0, 2), ['DMX-Dip-Schalter', 'Stage-Timer & Uhr'])
        await ctx.close()
        ctx = await launchApp({ userData })
        ;({ app, page } = ctx)
        await reiheDa()
        assert.deepEqual(await reihe(), vorher)
      }
    ]
  ])
} finally {
  await ctx.close()
  aufraeumen(userData)
}
