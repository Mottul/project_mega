// Show-Check (G3) in der echten App: das eigene Fenster mit sieben Zeilen und Gesamtampel,
// „Erneut prüfen“, und die Akku-Warnung in den Kopfzeilen. Der Rechner der CI hat keinen Akku –
// MOTTULBOX_TEST_AKKU=1 lässt den main so tun, als liefe er auf Akku. „Etwas läuft“ meldet das
// Fenster wie der Jingle-Player (api.setAktiv) – still, ohne Ausgabefenster und ohne Ton.
// Fenster, Höhe und 320 px Breite prüft e2e/layout.mjs (SMALL). Die Knöpfe „Einstellungen …“
// werden nicht geklickt: Sie öffneten die echten Systemeinstellungen.

import assert from 'node:assert/strict'
import { launchApp, runSteps, waitFor } from './harness.mjs'

const ctx = await launchApp({ env: { MOTTULBOX_TEST_AKKU: '1' } })
const { app, page } = ctx

const IDS = ['strom', 'energie', 'benachrichtigungen', 'monitore', 'speicher', 'ton', 'encoder']
const STUFEN = ['ok', 'info', 'hinweis', 'problem', 'selbst']
let w = null

const zeile = (id) => w.getByTestId(`check-${id}`)
const kopfHoehe = (p) =>
  p.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height))

await runSteps('Show-Check', [
  [
    'eigenes Fenster: sieben Zeilen mit Stufe, Gesamtampel',
    async () => {
      const ev = app.waitForEvent('window')
      await page.evaluate(() => window.api.openToolWindow('show-check'))
      w = await ev
      await w.waitForLoadState()
      assert.match(w.url(), /#\/tool\/show-check\?fenster=1/)
      // der erste Probelauf der Encoder dauert einige Sekunden
      await zeile('encoder').waitFor({ timeout: 45_000 })
      const ids = await w
        .locator('[data-testid^="check-"]')
        .evaluateAll((els) => els.map((e) => e.dataset.testid.replace('check-', '')))
      assert.deepEqual(ids, IDS)
      for (const id of IDS) {
        const s = await zeile(id).getAttribute('data-stufe')
        assert.ok(STUFEN.includes(s), `${id}: Stufe ${s}`)
      }
      // auf (gespieltem) Akku: Hinweis oder – mit echtem Akku unter 20 % – Problem
      assert.ok(['hinweis', 'problem'].includes(await zeile('strom').getAttribute('data-stufe')))
      assert.match(await zeile('strom').textContent(), /Auf Akku/)
      const gesamt = await w.getByTestId('show-check-gesamt').textContent()
      assert.match(gesamt, /Hinweis|Problem/, gesamt)
      // Monitore: mindestens einer, mit Auflösung und Skalierung
      assert.match(await zeile('monitore').textContent(), /\d+ × \d+ · \d+ %/)
      if (process.platform !== 'win32') {
        assert.equal(await zeile('energie').getAttribute('data-stufe'), 'selbst')
      }
    }
  ],
  [
    'Erneut prüfen: läuft durch, danach wieder sieben Zeilen',
    async () => {
      const knopf = w.getByRole('button', { name: 'Erneut prüfen' })
      await knopf.click()
      assert.ok(await waitFor(() => knopf.isEnabled(), 30_000), 'Prüfung endet nicht')
      assert.equal(await w.locator('[data-testid^="check-"]').count(), IDS.length)
      assert.match(await w.getByText(/Geprüft um \d\d:\d\d/).textContent(), /Geprüft um/)
    }
  ],
  [
    'Akku-Warnung: erst wenn etwas läuft, in Hauptfenster und kleinem Fenster, Kopfzeile gleich hoch',
    async () => {
      assert.equal(await page.getByTestId('akku-hinweis').count(), 0, 'warnt ohne laufende Show')
      const vorher = { haupt: await kopfHoehe(page), klein: await kopfHoehe(w) }
      await page.evaluate(() => window.api.setAktiv('jingle', true))
      for (const p of [page, w]) {
        const h = p.getByTestId('akku-hinweis')
        await h.waitFor({ timeout: 10_000 })
        assert.match(await h.textContent(), /Akku/)
        assert.match(await h.textContent(), /Jingle-Player spielt/)
      }
      assert.equal(await kopfHoehe(w), vorher.klein, 'Kopfzeile des kleinen Fensters wächst')
      assert.equal(await kopfHoehe(page), vorher.haupt, 'Kopfzeile des Startbildschirms wächst')
    }
  ],
  [
    'Akku-Warnung geht, sobald nichts mehr läuft',
    async () => {
      await page.evaluate(() => window.api.setAktiv('jingle', false))
      for (const p of [page, w]) {
        await p.getByTestId('akku-hinweis').waitFor({ state: 'detached', timeout: 10_000 })
      }
    }
  ]
])

await ctx.close()
