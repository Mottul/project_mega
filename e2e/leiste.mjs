// Leiste unter der Kopfzeile (`ToolBar`): gleich hoch, egal wie lang der Name rechts darin ist (B62).
// Vorher rückte ein langer Name in eine zweite Zeile, und die ganze Arbeitsfläche rutschte 28 px nach
// unten – von selbst bei jedem Wechsel, unter der Maus. Den Video-Player prüft player-layout.mjs.
//
// Je Werkzeug mit einem Namen in der Leiste: erst ein kurzer, dann ein langer, bei fünf Fensterbreiten.
// Die Leiste ist je Breite gleich hoch, die Anzeige ragt nicht heraus, und was kein Name ist (Zeit,
// Zähler, Auflösung), steht ganz da.
//
// Still: Kein Schritt öffnet ein Ausgabefenster oder spielt Ton.

import assert from 'node:assert/strict'
import { launchApp, openRoute, runSteps, sleep, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { app, page: w } = ctx

const BREITEN = [960, 1024, 1100, 1200, 1366]
const LANG = 'Sommerfest der Landesregierung mit Preisverleihung und Konzert im Schlosshof'

/** Höhe der Leiste je Breite; `ganz`: Text der Anzeige, der nie gekürzt sein darf */
async function hoehen(ganz) {
  const h = {}
  for (const b of BREITEN) {
    await w.setViewportSize({ width: b, height: 700 })
    await sleep(150)
    const m = await w.evaluate((ganz) => {
      const leiste = document.querySelector('[data-testid="tool-bar"]')
      const anzeige = leiste.querySelector('[data-testid="tool-bar-status"]')
      const [l, a] = [leiste, anzeige].map((el) => el.getBoundingClientRect())
      const teile = [...anzeige.querySelectorAll('span')].filter((el) => !el.children.length)
      const teil = teile.find((el) => el.textContent.includes(ganz))
      const t = teil?.getBoundingClientRect()
      return {
        hoehe: leiste.offsetHeight,
        text: anzeige.textContent,
        // auch der Inhalt, nicht nur der Kasten der Anzeige: Der gibt nach, bevor etwas herausragt
        drin: teile.every((el) => {
          const r = (el.closest('.truncate') ?? el).getBoundingClientRect()
          return r.left >= a.left - 1 && r.right <= l.right && r.bottom <= l.bottom
        }),
        ganz: !!t && teil.scrollWidth <= teil.clientWidth + 1 && t.width > 0
      }
    }, ganz)
    assert.ok(m.drin, `${b} px: Anzeige ragt heraus („${m.text}“)`)
    assert.ok(m.ganz, `${b} px: „${ganz}“ ist gekürzt oder fehlt („${m.text}“)`)
    h[b] = m.hoehe
  }
  return h
}

const zeigt = async (text) =>
  assert.ok(
    await waitFor(
      async () => (await w.getByTestId('tool-bar-status').textContent()).includes(text),
      5_000
    ),
    `„${text}“ steht nicht in der Leiste`
  )

/** Ein Werkzeug: `nenne(name)` setzt den Namen, der in der Leiste steht */
const werkzeug = ({ name, id, nenne, kurz = 'Gala', lang = LANG, ganz }) => [
  `${name}: Leiste mit kurzem und langem Namen gleich hoch`,
  async () => {
    await w.setViewportSize({ width: 1366, height: 700 })
    await openRoute(w, `/tool/${id}`)
    await w.getByTestId('tool-bar').waitFor({ timeout: 15_000 })
    // Ab Werk ist die Schublade offen, sie kommt einen Moment nach der Leiste
    await sleep(500)
    await nenne(kurz)
    await zeigt(kurz)
    const mitKurz = await hoehen(ganz)
    await w.setViewportSize({ width: 1366, height: 700 })
    await nenne(lang)
    await zeigt(lang)
    assert.deepEqual(await hoehen(ganz), mitKurz)
  }
]

/** Feld in der Schublade ausfüllen, danach ist sie wieder zu */
const inSchublade = async (bereich, feld, wert) => {
  const lade = w.getByTestId('settings-drawer')
  const knopf = w.getByRole('button', { name: 'Einstellungen', exact: true })
  if (!(await lade.count())) await knopf.click()
  const kopf = lade.getByRole('button', { name: new RegExp(`^${bereich}`) }).first()
  await kopf.waitFor({ timeout: 5_000 })
  if ((await kopf.getAttribute('aria-expanded')) === 'false') await kopf.click()
  // Über den Namen des Felds: Bei einer Liste zählte zur Beschriftung jeder Eintrag mit
  const el = lade.locator(`[data-info-name="${feld}"] :is(input, select)`)
  await el.waitFor({ timeout: 5_000 })
  if ((await el.evaluate((e) => e.tagName)) === 'SELECT') await el.selectOption(wert)
  else await el.fill(wert)
  await knopf.click()
  await lade.waitFor({ state: 'detached', timeout: 5_000 })
}

/** Der main meldet, welche Datei der Import gerade liest – ohne echten Import */
const importMeldet = (datei) =>
  app.evaluate(({ BrowserWindow }, file) => {
    const p = { phase: 'indexing', file, fileIndex: 12, fileCount: 48, page: 107, pageCount: 312 }
    for (const f of BrowserWindow.getAllWindows()) f.webContents.send('manuals:importProgress', p)
  }, datei)

try {
  await runSteps('Leiste gleich hoch (B62)', [
    werkzeug({
      name: 'Stage-Timer',
      id: 'stage-timer',
      ganz: 'noch 1:15:00',
      nenne: async (title) => {
        const segments = [{ id: 'b62', speaker: '', title, durationSec: 4500 }]
        await w.evaluate(async (segments) => {
          await window.api.timer.command({ type: 'setDisplayMode', mode: 'timer' })
          await window.api.timer.command({ type: 'setSegments', segments })
          await window.api.timer.command({ type: 'goto', index: 0 })
        }, segments)
      }
    }),
    werkzeug({
      name: 'LED-Wall-Konfigurator',
      id: 'led-wall',
      ganz: '',
      nenne: (n) => inSchublade('Projekt', 'Projektname', n)
    }),
    werkzeug({
      name: 'Packliste',
      id: 'packing-list',
      ganz: 'offen',
      nenne: (n) => inSchublade('Projekt', 'Projektname', n)
    }),
    werkzeug({
      name: 'Testbildgenerator',
      id: 'test-patterns',
      ganz: '1920 × 1080',
      kurz: 'Schachbrett',
      lang: 'Bewegt: Scroll-Balken (Tearing)',
      nenne: (label) => inSchublade('Testbild', 'Testbild', { label })
    }),
    werkzeug({
      name: 'Bedienungsanleitungen',
      id: 'manuals',
      ganz: '(12/48) · Seite 107/312',
      nenne: (n) => importMeldet(`C:\\Handbuecher\\${n}.pdf`)
    })
  ])
} finally {
  await ctx.close()
}
