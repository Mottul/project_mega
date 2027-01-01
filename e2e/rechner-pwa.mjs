// Die Rechner-PWA (kleine Werkzeuge fürs Handy, src/pwa) im Handyformat: frisch gebaut, in einem
// unsichtbaren Fenster ohne Programmbrücke, mit Finger statt Maus. Geprüft wird, was nur dort gilt –
// die Werkzeuge selbst prüft e2e/layout.mjs im Fenster der App. Eine Tastatur lässt sich nicht
// öffnen: Die Schritte stellen die Seite so niedrig, wie Chrome unter Android sie dann macht
// (`interactive-widget` in src/pwa/index.html, Test in src/pwa/tastatur.test.ts).

import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import {
  aufraeumen,
  launchApp,
  mitGrobemZeiger,
  openBrowserWindow,
  root,
  runSteps,
  Skip,
  waitFor
} from './harness.mjs'

// In einen eigenen Ordner gebaut, nie aus out-pwa/: Der könnte von gestern sein
const ordner = mkdtempSync(join(tmpdir(), 'mottulbox-pwa-'))
const vite = {
  configFile: join(root, 'vite.pwa.config.ts'),
  logLevel: 'error',
  build: { outDir: ordner, emptyOutDir: true },
  preview: { host: '127.0.0.1', port: 5291 }
}
await build(vite)
const server = await preview(vite)
const adresse = server.resolvedUrls.local[0]

const ctx = await launchApp()
const fehler = []
const handy = await openBrowserWindow(ctx.app, adresse, { fluessig: true })
handy.on('pageerror', (e) => fehler.push(`pageerror: ${e.message}`))
handy.on('console', (m) => m.type() === 'error' && fehler.push(m.text().slice(0, 200)))

const cdp = await handy.context().newCDPSession(handy)
/** Seite so groß wie am Handy, mit offener Tastatur entsprechend niedriger */
const groesse = (width, height) =>
  cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: true
  })
/** Werkzeuge der Startseite: Kennung und Name */
await handy.locator('main nav a').first().waitFor({ timeout: 10_000 })
const werkzeuge = await handy.evaluate(() =>
  [...document.querySelectorAll('main nav a')].map((a) => [
    a.getAttribute('href').replace('#/', ''),
    a.querySelector('.font-medium').textContent
  ])
)
const oeffne = async (id) => {
  const name = werkzeuge.find(([i]) => i === id)[1]
  await handy.evaluate((h) => (location.hash = h), `#/${id}`)
  // Der Name steht oben, bevor das Werkzeug geladen ist – solange ist der Bereich darunter leer
  const da = await waitFor(
    () =>
      handy.evaluate(
        (n) =>
          document.querySelector('header h1').textContent === n &&
          document.querySelector('main').innerText.trim().length > 40,
        name
      ),
    10_000,
    50
  )
  if (!da) {
    const text = await handy.evaluate(() => document.body.innerText.slice(0, 300))
    throw new Error(`${id} öffnet sich nicht: ${text} · ${fehler.join(' · ')}`)
  }
}
const sichtbar = (sel) =>
  handy.evaluate((s) => getComputedStyle(document.querySelector(s)).display !== 'none', sel)
const knopf = (gruppe, name) =>
  handy.getByRole('group', { name: gruppe, exact: true }).getByRole('button', { name, exact: true })

/** Curving-Rechner: Höhe der Zeichnung, Breite der Wand darin, Lage von „Vorgabe“, Platz der Seite */
const curving = () =>
  handy.evaluate(() => {
    const zeichnung = document.querySelector('[data-testid=curving-draufsicht]')
    const module = [...zeichnung.querySelectorAll('svg path')].map((p) => p.getBoundingClientRect())
    const main = document.querySelector('main')
    return {
      hoehe: Math.round(zeichnung.getBoundingClientRect().height),
      wand: Math.round(
        Math.max(...module.map((r) => r.right)) - Math.min(...module.map((r) => r.left))
      ),
      vorgabe: document.querySelector('[role=group][aria-label=Vorgabe]')?.getBoundingClientRect()
        .top,
      seite: main.scrollHeight,
      platz: main.clientHeight
    }
  })
/** Wartet, bis die Zeichnung zur Größe ihres Rahmens passt (ResizeObserver) und `passt` stimmt */
async function curvingWird(passt, was) {
  let c
  const ok = await waitFor(async () => passt((c = await curving())), 5_000, 50)
  assert.ok(ok, `${was}: ${JSON.stringify(c)}`)
  return c
}
const passtOhneScrollen = (c, was) =>
  assert.ok(c.seite <= c.platz, `${was}: Seite ${c.seite} px hoch, Platz ${c.platz} px`)

await mitGrobemZeiger(handy, () =>
  runSteps('Rechner-PWA', [
    [
      'Alle Rechner öffnen sich im Handyformat, nichts ragt seitlich heraus',
      async () => {
        await groesse(360, 690)
        assert.ok(werkzeuge.length >= 13, `nur ${werkzeuge.length} Werkzeuge: ${werkzeuge}`)
        for (const [id] of werkzeuge) {
          await oeffne(id)
          const breiter = await handy.evaluate(() => {
            const main = document.querySelector('main')
            return main.scrollWidth - main.clientWidth
          })
          assert.ok(breiter <= 0, `${id} ragt um ${breiter} px heraus`)
        }
        assert.deepEqual(fehler, [])
      }
    ],
    [
      'Tastatur offen (B70): Die Kopfzeile bleibt, das letzte Feld ist zu sehen – quer ohne Kopfzeile',
      async () => {
        const ohneFeld = []
        for (const [id] of werkzeuge) {
          await groesse(360, 690)
          await oeffne(id)
          const felder = handy.locator('main input:not([type=range]):not([type=checkbox]):visible')
          if (!(await felder.count())) {
            ohneFeld.push(id)
            continue
          }
          // Chrome im Tab: Mit Tastatur bleiben von 690 px rund 346 – breiter als hoch
          await groesse(360, 346)
          assert.ok(await sichtbar('header'), `${id}: Kopfzeile weg, die Seite gilt als quer`)
          assert.ok(!(await sichtbar('.pwa-quer-leiste')), `${id}: Leiste wie im Querformat`)
          const feld = felder.last()
          await feld.scrollIntoViewIfNeeded()
          const [f, m] = [await feld.boundingBox(), await handy.locator('main').boundingBox()]
          assert.ok(
            f.y >= m.y - 1 && f.y + f.height <= 346 + 1,
            `${id}: letztes Feld bei ${f.y} bis ${f.y + f.height} px, sichtbar ${m.y} bis 346 px`
          )
        }
        // Nur beim RTA stecken alle Felder in zugeklappten Karten
        assert.deepEqual(ohneFeld, ['rta'])
        // gedreht: wie seit K10 ohne Kopfzeile, mit der Leiste links
        await groesse(844, 390)
        assert.ok(!(await sichtbar('header')), 'quer steht die Kopfzeile noch da')
        assert.ok(await sichtbar('.pwa-quer-leiste'), 'quer fehlt die Leiste mit „←“')
      }
    ],
    [
      'Curving-Rechner (B70): Die Zeichnung füllt den freien Platz, flacher Bogen und Halbkreis etwa gleich breit, Kreis groß',
      async () => {
        // Breitere Schrift, mehr Zeilen: Die Zeichnung gibt dann nach (gewollt), die Maße gelten nicht
        if (process.platform === 'linux') throw new Skip('Schrift breiter als an jedem Handy')
        // ein großes Handy mit der installierten App: 393 × 824 px
        await groesse(393, 824)
        await oeffne('curving-calc')
        const flach = await curvingWird((c) => c.hoehe >= 140 && c.wand >= 200, 'ab Werk')
        passtOhneScrollen(flach, 'ab Werk')
        // Halbkreis aus 6 m: am alten Stand 107 px breit neben 236 px
        await handy.getByLabel('Stichhöhe', { exact: true }).fill('1,9')
        await handy.getByText('12 Module · 170°', { exact: true }).waitFor({ timeout: 5_000 })
        const halb = await curvingWird((c) => c.wand >= 200, 'Halbkreis')
        assert.ok(
          halb.wand >= flach.wand * 0.8,
          `Halbkreis ${halb.wand} px, flach ${flach.wand} px`
        )
        assert.equal(halb.vorgabe, flach.vorgabe, '„Vorgabe“ verrutscht mit der Form')
        passtOhneScrollen(halb, 'Halbkreis mit „Zurücksetzen“')
        await knopf('Vorgabe', 'Radius').click()
        assert.equal(
          (await curving()).vorgabe,
          flach.vorgabe,
          '„Vorgabe“ verrutscht beim Umschalten'
        )
        // Vollkreis: am alten Stand 54 bis 72 px groß, jetzt 173 – mit der Schrift von macOS 148
        await knopf('Form', 'Kreis').click()
        const kreis = await curvingWird((c) => c.wand >= 130, 'Kreis')
        passtOhneScrollen(kreis, 'Kreis mit „Zurücksetzen“')
        // mit Tastatur ist die Seite niedrig, die Zeichnung auch – und danach wieder groß
        await knopf('Form', 'Segment').click()
        await knopf('Vorgabe', 'Bogenlänge').click()
        await groesse(393, 471)
        await curvingWird((c) => c.hoehe <= 100, 'mit Tastatur')
        await groesse(393, 824)
        await curvingWird((c) => c.hoehe >= 140, 'ohne Tastatur')
        // das niedrigste Handy, auf dem bisher alles ohne Scrollen passte
        await groesse(393, 710)
        await knopf('Form', 'Kreis').click()
        const niedrig = await curvingWird((c) => c.hoehe < 130 && c.wand >= 85, 'Kreis bei 710 px')
        if (process.platform === 'win32') passtOhneScrollen(niedrig, 'Kreis bei 710 px')
        assert.deepEqual(fehler, [])
      }
    ]
  ])
)

await ctx.close()
server.httpServer.closeAllConnections()
await server.close()
aufraeumen(ordner)
