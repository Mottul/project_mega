// Rauchtest der gebauten App: Startbildschirm, Werkzeugsuche, ein Werkzeug öffnen, Rückkehr.
// Start: `npm run e2e` (baut vorher). Weitere Skripte je Werkzeug gleich aufbauen und
// `launchApp` aus harness.mjs verwenden.

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { launchApp, openRoute, runSteps, Skip, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { page } = ctx

/** Höhen aller Kacheln des Startbildschirms (gerundet) */
const kachelHoehen = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('[aria-describedby^="tool-desc-"]')].map((e) =>
      Math.round(e.getBoundingClientRect().height)
    )
  )

/** Kachelgröße über den Umschalter im Kopf wählen und warten, bis sie gilt */
async function kachelgroesse(name) {
  const knopf = page.getByRole('button', { name, exact: true })
  await knopf.click()
  const gilt = await waitFor(
    async () => (await knopf.getAttribute('aria-pressed')) === 'true',
    5_000
  )
  assert.ok(gilt, `${name} nicht gewählt`)
}

/**
 * Kacheln, deren Name abgeschnitten ist: breiter als sein Feld oder mehr als zwei Zeilen.
 * Die Zeilen zählen nur unter Windows und macOS (wie die Höhengrenzen der Rechner in
 * `layout.mjs`): DejaVu Sans auf dem Linux-Runner ist breiter als jede Schrift, mit der die App
 * sonst läuft – „abstand & Schrift“ (Betrachtungsabstand & Schrift, G1) braucht dort gut 122 px
 * von 119, in Segoe UI 110, in Tahoma (≈ SF) 107. Unter Linux bleibt nur die Breite.
 */
const abgeschnitteneNamen = () =>
  page.evaluate(
    (zeilenZaehlen) =>
      [...document.querySelectorAll('[aria-describedby^="tool-desc-"]')].flatMap((kachel) => {
        const h3 = kachel.querySelector('h3')
        const zeilen = Math.round(h3.scrollHeight / parseFloat(getComputedStyle(h3).lineHeight))
        const zuBreit = h3.scrollWidth > h3.clientWidth + 1
        const zuHoch = zeilenZaehlen && (h3.scrollHeight > h3.clientHeight + 1 || zeilen > 2)
        if (!zuBreit && !zuHoch) return []
        return [`${kachel.getAttribute('aria-label')} (${h3.scrollWidth} px, ${zeilen} Zeilen)`]
      }),
    process.platform !== 'linux'
  )

/** Kacheln mit abgeschnittener Beschreibung; `sortierbar`: nur die mit Pfeilen (Favoriten) */
const abgeschnitteneBeschreibungen = (sortierbar = false) =>
  page.evaluate(
    (sortierbar) =>
      [...document.querySelectorAll('[aria-describedby^="tool-desc-"]')]
        .filter((kachel) => !sortierbar || kachel.querySelector('[aria-label$="verschieben"]'))
        .flatMap((kachel) => {
          const p = kachel.querySelector('p[id^="tool-desc-"]')
          return p.scrollHeight > p.clientHeight + 1 ? [kachel.getAttribute('aria-label')] : []
        }),
    sortierbar
  )

try {
  await runSteps('Rauchtest', [
    [
      'Hauptfenster startet mit Titel „Mottulbox“',
      async () => {
        assert.equal(await page.title(), 'Mottulbox')
      }
    ],
    [
      'Startbildschirm zeigt das Suchfeld',
      async () => {
        await page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 15_000 })
      }
    ],
    [
      'Alle Kacheln gleich hoch',
      async () => {
        await page.setViewportSize({ width: 1400, height: 1000 })
        const heights = await kachelHoehen()
        assert.ok(heights.length > 10, 'zu wenige Kacheln: ' + heights.length)
        assert.ok(
          Math.max(...heights) - Math.min(...heights) <= 1,
          [...new Set(heights)].join(', ')
        )
      }
    ],
    [
      'Kacheln: kein Name abgeschnitten (1366 × 768, alle drei Größen)',
      async () => {
        // Mittel ist die Vorgabe; am 14.11.2026 hieß es dort „LED-Wall-Konfigura…“,
        // „Projektionsverhä…“, „Stromlast & Absi…“ (Paket B6). Klein erst seit B26: Der Name
        // steht unter dem Symbol und hat die ganze Breite – vorher blieben ihm rund 60 px.
        await page.setViewportSize({ width: 1366, height: 768 })
        for (const groesse of ['Kleine Kacheln', 'Mittlere Kacheln', 'Große Kacheln']) {
          await kachelgroesse(groesse)
          // ohne Kacheln wären beide Prüfungen leer grün
          const hoehen = await kachelHoehen()
          assert.ok(hoehen.length > 10, `${groesse}: nur ${hoehen.length} Kacheln`)
          assert.deepEqual(await abgeschnitteneNamen(), [], groesse)
          // jede Kachel hält zwei Zeilen für den Namen frei -> gleich hoch, auch über Kategorien
          assert.ok(
            Math.max(...hoehen) - Math.min(...hoehen) <= 1,
            `${groesse}: ${[...new Set(hoehen)].join(', ')}`
          )
        }
        await kachelgroesse('Mittlere Kacheln')
      }
    ],
    [
      'Kachel (B26): Symbol mittig, links der Punkt – rot mit offener Ausgabe –, rechts der Stern',
      async () => {
        await page.setViewportSize({ width: 1366, height: 768 })
        const player = page.getByRole('button', { name: 'Video-Player', exact: true })
        await page.evaluate(() => window.api.player.openOutput('fenster'))
        try {
          const punkt = player.locator('[data-aktivitaet]')
          assert.ok(
            await waitFor(async () => (await punkt.getAttribute('data-aktivitaet')) === 'ausgabe'),
            'kein Punkt „Ausgabe“ an der Kachel des Players'
          )
          assert.equal(await punkt.getAttribute('title'), 'Ausgabe offen')
          // rot = danger (Rot-Regel), nicht grün
          const farben = await punkt.evaluate((el) => {
            const probe = document.createElement('span')
            probe.style.background = 'hsl(var(--danger))'
            document.body.append(probe)
            const soll = getComputedStyle(probe).backgroundColor
            probe.remove()
            return [getComputedStyle(el).backgroundColor, soll]
          })
          assert.equal(farben[0], farben[1], 'Punkt nicht in der Farbe danger')
          for (const groesse of ['Kleine Kacheln', 'Mittlere Kacheln', 'Große Kacheln']) {
            await kachelgroesse(groesse)
            const lage = await player.evaluate((kachel) => {
              const r = (el) => el.getBoundingClientRect()
              const k = r(kachel)
              const symbol = r(kachel.querySelector('[data-kachel-symbol]'))
              const punkt = r(kachel.querySelector('[data-aktivitaet]'))
              const stern = r(kachel.querySelector('[aria-pressed]'))
              return {
                mitte: Math.abs(symbol.left + symbol.width / 2 - (k.left + k.width / 2)),
                punktLinks: punkt.right <= symbol.left,
                sternRechts: stern.left >= symbol.right - 4,
                innen: punkt.left >= k.left && stern.right <= k.right
              }
            })
            assert.ok(lage.mitte <= 1.5, `${groesse}: Symbol ${lage.mitte} px neben der Mitte`)
            assert.ok(lage.punktLinks, `${groesse}: Punkt nicht links vom Symbol`)
            assert.ok(lage.sternRechts, `${groesse}: Stern nicht rechts vom Symbol`)
            assert.ok(lage.innen, `${groesse}: Punkt oder Stern ragen aus der Kachel`)
          }
          await kachelgroesse('Mittlere Kacheln')
          // Der Stern schaltet den Favoriten um und öffnet das Werkzeug nicht
          const stern = player.getByTitle('Zu Favoriten hinzufügen')
          const vorher = page.url()
          await stern.click()
          assert.ok(
            await waitFor(
              async () => (await player.getByTitle('Aus Favoriten entfernen').count()) > 0
            ),
            'Stern schaltet nicht um'
          )
          assert.equal(page.url(), vorher, 'Stern hat das Werkzeug geöffnet')
          await player.getByTitle('Aus Favoriten entfernen').first().click()
          assert.ok(await waitFor(async () => (await stern.count()) > 0, 5_000))
        } finally {
          await page.evaluate(() => window.api.player.closeOutput())
        }
        assert.ok(
          await waitFor(async () => (await player.locator('[data-aktivitaet]').count()) === 0),
          'Punkt bleibt nach dem Schließen der Ausgabe'
        )
      }
    ],
    [
      'Kategorie-Titel (B31): sechs Titel mit Symbol in eigener Farbe und der Zahl der Werkzeuge',
      async () => {
        const titel = await page.evaluate(() =>
          [...document.querySelectorAll('main h2[data-kategorie]')].map((h2) => {
            const svg = h2.querySelector('svg')
            const kacheln = h2.parentElement.querySelectorAll('[aria-describedby^="tool-desc-"]')
            return {
              kategorie: h2.dataset.kategorie,
              symbol: Boolean(svg),
              farbe: svg && getComputedStyle(svg).color,
              text: getComputedStyle(h2).color,
              zahl: h2.lastElementChild.firstChild.textContent,
              kacheln: kacheln.length
            }
          })
        )
        assert.equal(titel.length, 6, JSON.stringify(titel))
        for (const t of titel) {
          assert.ok(t.symbol, `${t.kategorie}: kein Symbol`)
          assert.notEqual(t.farbe, t.text, `${t.kategorie}: Symbol in der Schriftfarbe`)
          assert.equal(t.zahl, String(t.kacheln), `${t.kategorie}: Zahl`)
        }
        assert.equal(new Set(titel.map((t) => t.farbe)).size, 6, 'Farben doppelt')
      }
    ],
    [
      'Favoriten-Kategorie mit eigener Farbe: Strich und Symbol im Titel, Block getönt, gemerkt',
      async () => {
        const jingle = page.getByRole('button', { name: 'Jingle-Player', exact: true })
        await jingle.getByTitle('Zu Favoriten hinzufügen').click()
        const block = page.locator('[data-farbe]').first()
        assert.ok(await waitFor(async () => (await block.count()) > 0, 5_000), 'keine Kategorie')
        assert.equal(await block.getAttribute('data-farbe'), 'ohne', 'ab Werk ohne Farbe')
        const name = await block.locator('h3 > span').first().textContent()
        const grau = await block.evaluate((el) => getComputedStyle(el).backgroundColor)
        const farbeWaehlen = async (farbe) => {
          await block.hover()
          await page.getByRole('button', { name: `Farbe der Kategorie ${name}` }).click()
          await page.getByRole('menuitemradio', { name: farbe }).click()
        }
        await farbeWaehlen('Pink')
        assert.ok(
          await waitFor(async () => (await block.getAttribute('data-farbe')) === 'pink', 5_000),
          'Farbe nicht übernommen'
        )
        const farben = () =>
          block.evaluate((el) => {
            const probe = document.createElement('span')
            probe.style.color = 'hsl(var(--kat-pink))'
            document.body.append(probe)
            const soll = getComputedStyle(probe).color
            probe.remove()
            const h3 = el.querySelector('h3')
            return {
              soll,
              strich: getComputedStyle(h3).borderLeftColor,
              symbol: getComputedStyle(h3.querySelector('svg')).color,
              flaeche: getComputedStyle(el).backgroundColor
            }
          })
        // Der Block blendet seine Farbe über (transition-colors) – auf das Ende warten
        let f = await farben()
        await waitFor(async () => {
          const vorher = f.flaeche
          f = await farben()
          return f.flaeche !== grau && f.flaeche === vorher
        }, 5_000)
        assert.equal(f.strich, f.soll, 'Strich nicht in der Farbe')
        assert.equal(f.symbol, f.soll, 'Symbol nicht in der Farbe')
        assert.notEqual(f.flaeche, grau, 'Block nicht getönt')
        // in settings.json gemerkt (übersteht den Neustart)
        assert.ok(
          await waitFor(async () => {
            const s = await page.evaluate(() => window.api.getSettings())
            return s.favoriteGroups[0]?.farbe === 'pink'
          }, 5_000),
          'Farbe nicht gespeichert'
        )
        // zurück wie im frischen Profil: ohne Farbe, ohne Favoriten
        await farbeWaehlen('Ohne Farbe')
        assert.ok(
          await waitFor(async () => (await block.getAttribute('data-farbe')) === 'ohne', 5_000)
        )
        await jingle.first().getByTitle('Aus Favoriten entfernen').click()
        assert.ok(await waitFor(async () => (await jingle.count()) === 1, 5_000), 'Favorit bleibt')
      }
    ],
    [
      'Kacheln: keine Beschreibung abgeschnitten (1366 × 768, mittel), auch in den Favoriten',
      async () => {
        // Die knappste Beschreibung (Kameraobjektiv) hat in Segoe UI 15 % Luft, in einer Schrift
        // mit den Maßen von DejaVu Sans (Linux) nur 1 % – geprüft wird deshalb unter Windows
        if (process.platform !== 'win32') throw new Skip('nur unter Windows (Schrift Segoe UI)')
        await page.setViewportSize({ width: 1366, height: 768 })
        assert.ok((await kachelHoehen()).length > 10, 'zu wenige Kacheln')
        assert.deepEqual(await abgeschnitteneBeschreibungen(), [])
        // Favoriten zeigen Pfeile zum Sortieren; bis B6 hielt die Beschreibung ihnen den Platz
        // frei und endete mit „…“ (am neuen Text von Kameraobjektiv, LED-Wall, Testtongenerator)
        const namen = ['Kameraobjektiv', 'LED-Wall-Konfigurator', 'Testtongenerator']
        for (const name of namen)
          await page
            .getByRole('button', { name, exact: true })
            .getByTitle('Zu Favoriten hinzufügen')
            .click()
        const sortierbar = page.locator('[aria-describedby^="tool-desc-"]', {
          has: page.locator('[aria-label$="verschieben"]')
        })
        assert.ok(
          await waitFor(async () => (await sortierbar.count()) === namen.length, 5_000),
          'Favoriten erscheinen nicht'
        )
        assert.deepEqual(await abgeschnitteneBeschreibungen(true), [])
        assert.deepEqual(await abgeschnitteneNamen(), [])
        // wieder ohne Favoriten, wie in einem frischen Profil
        for (let i = 0; i < namen.length; i++)
          await page.getByTitle('Aus Favoriten entfernen').first().click()
        assert.ok(await waitFor(async () => (await sortierbar.count()) === 0, 5_000))
      }
    ],
    [
      'Suche „timecode“ findet das Werkzeug',
      async () => {
        await page.getByPlaceholder('Werkzeug suchen…').fill('timecode')
        await page.getByText('Timecode-Rechner').first().waitFor({ timeout: 5_000 })
      }
    ],
    [
      'Esc und ✕ leeren die Suche, danach sind alle Kacheln wieder da',
      async () => {
        const suche = page.getByPlaceholder('Werkzeug suchen…')
        const gefiltert = (await kachelHoehen()).length // noch „timecode“ vom Schritt davor
        await suche.press('Escape')
        assert.ok(await waitFor(async () => (await suche.inputValue()) === '', 3_000), 'Esc')
        assert.ok(
          await waitFor(async () => (await kachelHoehen()).length > Math.max(10, gefiltert), 3_000),
          `nach Esc ${(await kachelHoehen()).length} Kacheln, mit Suche ${gefiltert}`
        )
        const alle = (await kachelHoehen()).length
        await suche.fill('timecode')
        assert.ok(await waitFor(async () => (await kachelHoehen()).length < alle, 3_000))
        await page.getByRole('button', { name: 'Suche leeren' }).click()
        assert.equal(await suche.inputValue(), '')
        assert.ok(
          await waitFor(async () => (await kachelHoehen()).length === alle, 3_000),
          'nach ✕ fehlen Kacheln'
        )
      }
    ],
    [
      'Werkzeug öffnet sich über die Route /tool/media-info',
      async () => {
        await openRoute(page, '/tool/media-info')
        await page
          .getByText('Videodateien oder Ordner hier ablegen')
          .first()
          .waitFor({ timeout: 10_000 })
      }
    ],
    [
      'Zurück zum Startbildschirm',
      async () => {
        await openRoute(page, '/')
        await page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 10_000 })
      }
    ],
    [
      'Programmbrücke (window.api) ist im Renderer vorhanden',
      async () => {
        const has = await page.evaluate(() => typeof window.api?.getSettings === 'function')
        assert.equal(has, true)
      }
    ],
    [
      'Datei-Dialoge starten im zuletzt benutzten Ordner (Electron öffnet sonst „Downloads“)',
      async () => {
        const medien = join(ctx.userData, 'medien')
        const exporte = join(ctx.userData, 'exporte')
        mkdirSync(medien)
        mkdirSync(exporte)
        // Dialoge ersetzen: liefern feste Pfade und merken sich den übergebenen Startpfad
        await ctx.app.evaluate(
          ({ dialog }, { medien, exporte }) => {
            const seen = (globalThis.__dialogStarts = [])
            const opts = (args) => args[args.length - 1]
            dialog.showOpenDialog = async (...args) => {
              seen.push(opts(args).defaultPath ?? null)
              return { canceled: false, filePaths: [medien + '/clip.mp4'] }
            }
            dialog.showSaveDialog = async (...args) => {
              seen.push(opts(args).defaultPath ?? null)
              return { canceled: false, filePath: exporte + '/liste.json' }
            }
          },
          { medien, exporte }
        )
        for (let i = 0; i < 2; i++) {
          await page.evaluate(() => window.api.selectPaths({ title: 'Dateien' }))
          await page.evaluate(() => window.api.util.saveText('{}', 'neu.json'))
        }
        const starts = await ctx.app.evaluate(() => globalThis.__dialogStarts)
        assert.deepEqual(starts, [null, 'neu.json', medien, join(exporte, 'neu.json')])
        const dirs = (await page.evaluate(() => window.api.getSettings())).dialogDirs
        assert.equal(dirs.dateien, medien)
        assert.equal(dirs.speichern, exporte)
      }
    ],
    [
      'keine Konsolenfehler im Hauptfenster',
      async () => {
        assert.deepEqual(ctx.errors, [])
      }
    ]
  ])
} finally {
  await ctx.close()
}
