// Rauchtest der gebauten App: Startbildschirm, Werkzeugsuche, ein Werkzeug öffnen, Rückkehr.
// Start: `npm run e2e` (baut vorher). Weitere Skripte je Werkzeug gleich aufbauen und
// `launchApp` aus harness.mjs verwenden.

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { launchApp, openRoute, root, runSteps, Skip, sleep, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { page } = ctx

/**
 * Zweite App mit gesetzter Kundenansicht starten; `was` bekommt sie samt der Mitschrift ab dem
 * ersten Moment: `geladen()` = jede Adresse des Hauptfensters, `startbildschirm()` = stand sein
 * Suchfeld je im Dokument?
 */
async function mitKundenansicht(kioskToolId, was) {
  const kunde = await launchApp({
    args: ['-r', join(root, 'e2e', 'startMitschrift.cjs')],
    settings: { kioskToolId }
  })
  try {
    await was({
      page: kunde.page,
      geladen: () => kunde.app.evaluate(() => globalThis.__geladen),
      startbildschirm: () =>
        kunde.page.evaluate(() => document.documentElement.dataset.startbildschirm === 'ja')
    })
  } finally {
    await kunde.close()
  }
}

/** Höhen aller Kacheln des Startbildschirms (gerundet) */
const kachelHoehen = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('[aria-describedby^="tool-desc-"]')].map((e) =>
      Math.round(e.getBoundingClientRect().height)
    )
  )

/**
 * Raster, deren Kacheln nicht gleich hoch sind. Seit dem 8. Dezember 2026 hält die Kachel keine
 * Zeilen mehr frei (bei 1920 × 1080 war ein Drittel der mittleren Kachel leer): gleich hoch sind
 * die Kacheln eines Rasters (gridAutoRows 1fr), nicht mehr über Kategorien hinweg.
 */
const ungleicheRaster = () =>
  page.evaluate(() => {
    const raster = new Map()
    for (const kachel of document.querySelectorAll('[aria-describedby^="tool-desc-"]')) {
      const r = kachel.closest('[style*="grid-template-columns"]')
      const h = Math.round(kachel.getBoundingClientRect().height)
      raster.set(r, [...(raster.get(r) ?? []), h])
    }
    return [...raster.values()]
      .filter((h) => Math.max(...h) - Math.min(...h) > 1)
      .map((h) => [...new Set(h)].join('/'))
  })

const ANORDNUNGEN = ['Symbol über dem Namen', 'Symbol neben dem Namen']

/** Kachelgröße oder Anordnung über den Umschalter im Kopf wählen und warten, bis sie gilt */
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
 * Stern einer Kachel anklicken. Danach nimmt 0,3 s lang keiner etwas an (lib/doppelklick.ts, B43):
 * Von Hand ist man so schnell nicht bei der nächsten Kachel, Playwright schon.
 */
async function sternKlicken(stern) {
  await stern.click()
  await sleep(350)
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
      'Kacheln eines Rasters gleich hoch, in beiden Anordnungen; die Anordnung bleibt gemerkt',
      async () => {
        await page.setViewportSize({ width: 1400, height: 1000 })
        for (const anordnung of ANORDNUNGEN) {
          await kachelgroesse(anordnung)
          const heights = await kachelHoehen()
          assert.ok(heights.length > 10, 'zu wenige Kacheln: ' + heights.length)
          assert.deepEqual(await ungleicheRaster(), [], anordnung)
        }
        // in settings.json gemerkt, wie die Kachelgröße
        assert.ok(
          await waitFor(async () => {
            const s = await page.evaluate(() => window.api.getSettings())
            return s.launcherTileLayout === 'links'
          }, 5_000),
          'Anordnung nicht gespeichert'
        )
        await kachelgroesse(ANORDNUNGEN[0])
      }
    ],
    [
      'Kacheln: kein Name abgeschnitten (1366 × 768, beide Anordnungen, alle drei Größen)',
      async () => {
        // Mittel ist die Vorgabe; am 14.11.2026 hieß es dort „LED-Wall-Konfigura…“,
        // „Projektionsverhä…“, „Stromlast & Absi…“ (Paket B6). Klein erst seit B26: Der Name
        // steht unter dem Symbol und hat die ganze Breite – vorher blieben ihm rund 60 px.
        await page.setViewportSize({ width: 1366, height: 768 })
        for (const anordnung of ANORDNUNGEN) {
          await kachelgroesse(anordnung)
          for (const groesse of ['Kleine Kacheln', 'Mittlere Kacheln', 'Große Kacheln']) {
            await kachelgroesse(groesse)
            // ohne Kacheln wären beide Prüfungen leer grün
            const hoehen = await kachelHoehen()
            const fall = `${anordnung}, ${groesse}`
            assert.ok(hoehen.length > 10, `${fall}: nur ${hoehen.length} Kacheln`)
            assert.deepEqual(await abgeschnitteneNamen(), [], fall)
            assert.deepEqual(await ungleicheRaster(), [], fall)
          }
        }
        await kachelgroesse(ANORDNUNGEN[0])
        await kachelgroesse('Mittlere Kacheln')
      }
    ],
    [
      'Kachel: Punkt oben am Symbol – rot mit offener Ausgabe –, Stern rechts (beide Anordnungen)',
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
          for (const anordnung of ANORDNUNGEN) {
            await kachelgroesse(anordnung)
            const oben = anordnung === ANORDNUNGEN[0]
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
                  links: symbol.left - k.left,
                  // Abzeichen an der Ecke oben rechts des Symbols
                  punktAmSymbol:
                    punkt.left >= symbol.left + symbol.width / 2 &&
                    punkt.right <= symbol.right + 6 &&
                    punkt.top >= symbol.top - 6 &&
                    punkt.bottom <= symbol.top + symbol.height / 2,
                  sternRechts: stern.left >= symbol.right - 4 && k.right - stern.right <= 16,
                  innen: stern.top >= k.top && stern.right <= k.right
                }
              })
              const fall = `${anordnung}, ${groesse}`
              if (oben)
                assert.ok(lage.mitte <= 1.5, `${fall}: Symbol ${lage.mitte} px neben der Mitte`)
              else assert.ok(lage.links <= 20, `${fall}: Symbol ${lage.links} px vom linken Rand`)
              assert.ok(lage.punktAmSymbol, `${fall}: Punkt nicht oben rechts am Symbol`)
              assert.ok(lage.sternRechts, `${fall}: Stern nicht rechts in der Kachel`)
              assert.ok(lage.innen, `${fall}: Stern ragt aus der Kachel`)
            }
          }
          await kachelgroesse(ANORDNUNGEN[0])
          await kachelgroesse('Mittlere Kacheln')
          // Der Stern schaltet den Favoriten um und öffnet das Werkzeug nicht
          const stern = player.getByTitle('Zu Favoriten hinzufügen')
          const vorher = page.url()
          await sternKlicken(stern)
          assert.ok(
            await waitFor(
              async () => (await player.getByTitle('Aus Favoriten entfernen').count()) > 0
            ),
            'Stern schaltet nicht um'
          )
          assert.equal(page.url(), vorher, 'Stern hat das Werkzeug geöffnet')
          await sternKlicken(player.getByTitle('Aus Favoriten entfernen').first())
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
      'Kachel des Players: Auch NDI allein ist eine Ausgabe – roter Punkt, „Ausgabe offen“ (E6)',
      async () => {
        const punkt = page
          .getByRole('button', { name: 'Video-Player', exact: true })
          .locator('[data-aktivitaet]')
        const stand = await page.evaluate(() => window.api.player.getState())
        // Das NDI-Modul fehlt in der CI: den Stand schicken, den der main beim Senden meldet
        const melde = (ndiActive) =>
          ctx.app.evaluate(
            ({ BrowserWindow }, s) => {
              for (const w of BrowserWindow.getAllWindows()) w.webContents.send('player:state', s)
            },
            { ...stand, ndiActive }
          )
        await melde(true)
        try {
          assert.ok(
            await waitFor(async () => (await punkt.count()) === 1, 3_000, 50),
            'kein Punkt an der Kachel'
          )
          assert.equal(await punkt.getAttribute('data-aktivitaet'), 'ausgabe')
          assert.equal(await punkt.getAttribute('title'), 'Ausgabe offen')
        } finally {
          await melde(false)
        }
        assert.ok(await waitFor(async () => (await punkt.count()) === 0, 3_000, 50), 'Punkt bleibt')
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
        await sternKlicken(jingle.getByTitle('Zu Favoriten hinzufügen'))
        const block = page.locator('[data-farbe]').first()
        assert.ok(await waitFor(async () => (await block.count()) > 0, 5_000), 'keine Kategorie')
        assert.equal(await block.getAttribute('data-farbe'), 'ohne', 'ab Werk ohne Farbe')
        // In den Favoriten ist jede Kachel Favorit: Dort erscheint der Stern nur beim
        // Darüberfahren, unter „Alle“ bleibt er an der Kachel sichtbar
        await page.mouse.move(0, 0)
        const sterne = () =>
          page.evaluate(() =>
            [
              ...document.querySelectorAll('[aria-label="Jingle-Player"] [aria-pressed="true"]')
            ].map((b) => [Boolean(b.closest('[data-farbe]')), getComputedStyle(b).opacity])
          )
        assert.ok(
          await waitFor(async () => {
            const st = await sterne()
            return st.length === 2 && st.every(([inFav, o]) => o === (inFav ? '0' : '1'))
          }, 5_000),
          `Sterne (in Favoriten, Deckkraft): ${JSON.stringify(await sterne())}`
        )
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
        await sternKlicken(jingle.first().getByTitle('Aus Favoriten entfernen'))
        assert.ok(await waitFor(async () => (await jingle.count()) === 1, 5_000), 'Favorit bleibt')
      }
    ],
    [
      'Kacheln: keine Beschreibung abgeschnitten (1366 × 768, mittel, beide Anordnungen), auch in den Favoriten',
      async () => {
        // Die knappste Beschreibung (Kameraobjektiv) hat in Segoe UI 15 % Luft, in einer Schrift
        // mit den Maßen von DejaVu Sans (Linux) nur 1 % – geprüft wird deshalb unter Windows
        if (process.platform !== 'win32') throw new Skip('nur unter Windows (Schrift Segoe UI)')
        await page.setViewportSize({ width: 1366, height: 768 })
        assert.ok((await kachelHoehen()).length > 10, 'zu wenige Kacheln')
        for (const anordnung of ANORDNUNGEN) {
          await kachelgroesse(anordnung)
          assert.deepEqual(await abgeschnitteneBeschreibungen(), [], anordnung)
        }
        // Favoriten zeigen Pfeile zum Sortieren; bis B6 hielt die Beschreibung ihnen den Platz
        // frei und endete mit „…“ (am neuen Text von Kameraobjektiv, LED-Wall, Testtongenerator)
        const namen = ['Kameraobjektiv', 'LED-Wall-Konfigurator', 'Testtongenerator']
        for (const name of namen)
          await sternKlicken(
            page.getByRole('button', { name, exact: true }).getByTitle('Zu Favoriten hinzufügen')
          )
        const sortierbar = page.locator('[aria-describedby^="tool-desc-"]', {
          has: page.locator('[aria-label$="verschieben"]')
        })
        assert.ok(
          await waitFor(async () => (await sortierbar.count()) === namen.length, 5_000),
          'Favoriten erscheinen nicht'
        )
        for (const anordnung of [...ANORDNUNGEN].reverse()) {
          await kachelgroesse(anordnung)
          assert.deepEqual(await abgeschnitteneBeschreibungen(true), [], anordnung)
          assert.deepEqual(await abgeschnitteneNamen(), [], anordnung)
        }
        // wieder ohne Favoriten, wie in einem frischen Profil
        for (let i = 0; i < namen.length; i++)
          await sternKlicken(page.getByTitle('Aus Favoriten entfernen').first())
        assert.ok(await waitFor(async () => (await sortierbar.count()) === 0, 5_000))
      }
    ],
    [
      'Favoriten: Stern, „In neuem Fenster öffnen“ und Pfeile überdecken sich nicht (beide Anordnungen, alle Größen)',
      async () => {
        // Bei „Symbol neben dem Namen“ standen Stern und Fenster-Knopf übereinander und reichten
        // in der kleinen Kachel bis dahin, wo die Pfeile zum Verschieben erscheinen (8. Dezember
        // 2026). Gemessen wird auch, was erst beim Darüberfahren sichtbar wird.
        const namen = ['LED-Wall-Konfigurator', 'Jingle-Player', 'Kameraobjektiv']
        for (const name of namen)
          await sternKlicken(
            page.getByRole('button', { name, exact: true }).getByTitle('Zu Favoriten hinzufügen')
          )
        const sortierbar = page.locator('[aria-describedby^="tool-desc-"]', {
          has: page.locator('[aria-label$="verschieben"]')
        })
        assert.ok(
          await waitFor(async () => (await sortierbar.count()) === namen.length, 5_000),
          'Favoriten erscheinen nicht'
        )
        try {
          for (const [breite, hoehe] of [
            [1366, 768],
            [1920, 1009]
          ]) {
            await page.setViewportSize({ width: breite, height: hoehe })
            for (const anordnung of ANORDNUNGEN) {
              await kachelgroesse(anordnung)
              for (const groesse of ['Kleine Kacheln', 'Mittlere Kacheln', 'Große Kacheln']) {
                await kachelgroesse(groesse)
                const fall = `${breite} px, ${anordnung}, ${groesse}`
                const { kacheln, mitFenster, ueberdeckt } = await page.evaluate(() => {
                  const liste = [
                    ...document.querySelectorAll('[aria-describedby^="tool-desc-"]')
                  ].filter((k) => k.querySelector('[aria-label$="verschieben"]'))
                  const schneiden = (a, b) =>
                    a.left < b.right - 0.5 &&
                    b.left < a.right - 0.5 &&
                    a.top < b.bottom - 0.5 &&
                    b.top < a.bottom - 0.5
                  // Fenster-Knopf und Pfeile liegen beim Darüberfahren mit Fläche über dem Ende
                  // des Namens – das ist gewollt; der Stern hält dem Namen Platz frei
                  const paare = [
                    ['Stern', 'Fenster'],
                    ['Stern', 'Pfeile'],
                    ['Fenster', 'Pfeile'],
                    ['Stern', 'Name']
                  ]
                  const ueberdeckt = liste.flatMap((kachel) => {
                    const teile = {
                      Stern: kachel.querySelector('[aria-pressed]'),
                      Fenster: kachel.querySelector('[title="In neuem Fenster öffnen"]'),
                      Pfeile: kachel.querySelector('[aria-label$="verschieben"]').parentElement,
                      Name: kachel.querySelector('h3')
                    }
                    const r = {}
                    for (const [n, el] of Object.entries(teile))
                      if (el) r[n] = el.getBoundingClientRect()
                    return paare
                      .filter(([a, b]) => r[a] && r[b] && schneiden(r[a], r[b]))
                      .map(([a, b]) => `${kachel.getAttribute('aria-label')}: ${a} über ${b}`)
                  })
                  return {
                    kacheln: liste.length,
                    mitFenster: liste.filter((k) =>
                      k.querySelector('[title="In neuem Fenster öffnen"]')
                    ).length,
                    ueberdeckt
                  }
                })
                // ohne Kacheln oder ohne Fenster-Knopf wäre die Prüfung leer grün
                assert.equal(kacheln, namen.length, `${fall}: Kacheln`)
                assert.equal(mitFenster, 2, `${fall}: Kacheln mit Fenster-Knopf`)
                assert.deepEqual(ueberdeckt, [], fall)
              }
            }
          }
        } finally {
          await page.setViewportSize({ width: 1366, height: 768 })
          await kachelgroesse(ANORDNUNGEN[0])
          await kachelgroesse('Mittlere Kacheln')
          // wieder ohne Favoriten, wie in einem frischen Profil
          for (let i = 0; i < namen.length; i++)
            await sternKlicken(page.getByTitle('Aus Favoriten entfernen').first())
        }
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
      'Kundenansicht: Das Hauptfenster lädt gleich das Werkzeug, der Startbildschirm war nie da (B11)',
      () =>
        mitKundenansicht('media-info', async (kunde) => {
          await kunde.page
            .getByText('Kundenansicht · Strg+Shift+K zum Verlassen')
            .waitFor({ timeout: 15_000 })
          const geladen = await kunde.geladen()
          assert.match(geladen[0].url, /#\/tool\/media-info\?kiosk=1$/, JSON.stringify(geladen))
          assert.equal(await kunde.startbildschirm(), false, 'Startbildschirm war im Dokument')
          // Strg+Shift+K verlässt sie wie bisher
          await kunde.page.keyboard.press('Control+Shift+K')
          await kunde.page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 5_000 })
        })
    ],
    [
      'Kundenansicht mit einem Werkzeug, das es nicht (mehr) gibt: Startbildschirm statt Fehlerseite (B11)',
      () =>
        mitKundenansicht('gibt-es-nicht', async (kunde) => {
          await kunde.page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 15_000 })
          // zugleich die Gegenprobe: Die Mitschrift sieht den Startbildschirm, wenn er da ist
          assert.ok(await waitFor(kunde.startbildschirm, 5_000), 'Mitschrift sieht ihn nicht')
        })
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
