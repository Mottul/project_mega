// Schublade in Gruppen (B35) in der echten App: Video-Player und Stage-Timer ordnen ihre
// Abschnitte in Inhalt, Ablauf, Ausgaben und Erweitert – in fester Reihenfolge, die Ausgaben so
// benannt wie die Schalter der Leiste. Im Dialog unter „Darstellung“ „Linien“ statt Überschriften:
// keine Überschrift, eine Linie zwischen den Gruppen, die Schublade wird um die Überschriften
// kürzer. Timer oder Uhr steht als Knopfgruppe über der Vorschau; als Uhr fällt „Ablauf“ weg.
// Gemeinsame Bausteine (Schritt 2): NDI in Player und Timer derselbe Abschnitt, die Auflösung in
// Player, Testbild und Video-Generator derselbe Baustein mit Vorgaben und „Aus LED-Wall“.
// Aktionen raus aus der Schublade (Schritt 3): Vorlagen als Menü „Vorlagen ▾“ in der Leiste,
// Export der Medien-Info und „Set löschen“ im Jingle-Player in der Arbeitsfläche; Encoder und die
// Anmeldung von yt-dlp im Dialog unter „Programme“, in der Schublade nur angezeigt.
// Die übrigen Werkzeuge in der Ordnung (Schritt 4): jede Schublade in Gruppen fester Reihenfolge,
// „Auswahl“ nur mit Auswahl, Ausgaben so benannt wie ein Knopf der Leiste, Erweitert zugeklappt;
// das Modul der LED-Wand als Knopfgruppe über den Kennzahlen, die Prüflisten des Mini-Manuals
// über der Vorschau.
// Still: kein Ausgabefenster, kein Ton.

import assert from 'node:assert/strict'
import { launchApp, openRoute, runSteps, stubConfirm, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { page } = ctx
const schublade = () => page.getByTestId('settings-drawer')
const leiste = () => page.getByTestId('tool-bar')

/** Namen im Kopf: Erst wenn er dasteht, ist das neue Werkzeug geladen */
const NAMEN = {
  '/tool/video-player': 'Video-Player',
  '/tool/stage-timer': 'Stage-Timer & Uhr',
  '/tool/test-patterns': 'Testbildgenerator',
  '/tool/video-generator': 'Video-Generator',
  '/tool/led-wall': 'LED-Wall-Konfigurator',
  '/tool/packing-list': 'Packliste',
  '/tool/media-info': 'Medien-Info',
  '/tool/osc-control': 'OSC-Steuerung',
  '/tool/jingle-player': 'Jingle-Player',
  '/tool/youtube-dl': 'YouTube-Downloader',
  '/tool/hap-converter': 'Video-Konverter',
  '/tool/mini-manual': 'Mini-Manual',
  '/tool/atem-control': 'ATEM-Steuerung',
  '/tool/novastar': 'NovaStar-Steuerung'
}

/** Reihenfolge der Gruppen in jeder Schublade (SCHUBLADEN_GRUPPEN in components/ToolShell.tsx) */
const ORDNUNG = ['Auswahl', 'Inhalt', 'Ablauf', 'Ausgaben', 'Erweitert']

/** Schritt 4: Gruppen und Abschnitte ab Werk (ohne Auswahl) je Werkzeug */
const SCHUBLADEN = {
  '/tool/test-patterns': {
    Inhalt: ['Testbild', 'Auflösung & Anzeige'],
    Ausgaben: ['Ton']
  },
  '/tool/led-wall': { Inhalt: ['Wand', 'Prozessor', 'Strom'], Erweitert: ['Projekt'] },
  '/tool/jingle-player': { Inhalt: ['Set'], Ausgaben: ['Handy'] },
  '/tool/osc-control': { Ausgaben: ['Handy'], Erweitert: ['Verbindung', 'NovaStar (LED)'] },
  '/tool/video-generator': { Inhalt: ['Ausgabe', 'Vorgaben', 'Ton & Musik'] },
  '/tool/hap-converter': {
    Inhalt: ['Format & Qualität', 'Bild & Ton'],
    Erweitert: ['Verarbeitung']
  },
  '/tool/media-info': { Inhalt: ['Prüfprofil'] },
  '/tool/mini-manual': { Inhalt: ['Projekt', 'Kapitel'], Ausgaben: ['Handy'] },
  '/tool/youtube-dl': { Inhalt: ['Format'], Erweitert: ['Zielordner'] },
  '/tool/packing-list': { Inhalt: ['Projekt'] },
  '/tool/atem-control': { Erweitert: ['Verbindung', 'Tastatur'] },
  '/tool/novastar': { Ablauf: ['Ausblenden'], Erweitert: ['Verbindung'] }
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

/** Abschnitt der Schublade mit diesem Titel (auch zugeklappt) */
const abschnitt = (titel) => schublade().locator(`section > button[data-info-name="${titel}"]`)

const einstellungen = () => page.evaluate(() => window.api.getSettings())

/** Menü „Vorlagen ▾“ der Leiste */
const vorlagen = () => page.getByRole('menu', { name: 'Vorlagen' })
async function vorlagenAuf() {
  await leiste().getByRole('button', { name: 'Vorlagen', exact: true }).click()
  await vorlagen().waitFor()
}
async function vorlageSpeichern(name) {
  await vorlagenAuf()
  await vorlagen()
    .getByRole('menuitem', { name: / speichern …$/ })
    .click()
  const dlg = page.getByRole('dialog', { name: 'Vorlage speichern' })
  await dlg.waitFor()
  await dlg.getByRole('textbox', { name: 'Name', exact: true }).fill(name)
  await dlg.getByRole('button', { name: 'Speichern', exact: true }).click()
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
  ],
  [
    'Vorlagen ▾ in der Leiste: Testbild, LED-Wall, Packliste – speichern, laden, löschen',
    async () => {
      await stubConfirm(ctx.app, true)
      for (const [route, frueher] of [
        ['/tool/test-patterns', 'Presets'],
        ['/tool/led-wall', 'Vorlagen'],
        ['/tool/packing-list', 'Gespeicherte Jobs']
      ]) {
        await oeffnen(route)
        assert.equal(await abschnitt(frueher).count(), 0, `${route}: „${frueher}“ in der Schublade`)
        // eine leere Packliste lässt sich nicht speichern – erst etwas hineinholen
        if (route.endsWith('packing-list')) {
          await leiste().getByRole('button', { name: 'Aus LED-Wall übernehmen' }).click()
        }
        const feld = schublade().locator('[data-info-name="Auflösung"]').first()
        if (route.endsWith('test-patterns')) {
          await feld.getByRole('button', { name: '1280 × 720', exact: true }).click()
        }
        await vorlageSpeichern('E2E-Vorlage')
        await vorlagenAuf()
        const eintrag = vorlagen().getByRole('menuitem', { name: /^E2E-Vorlage/ })
        await eintrag.waitFor()

        // Laden übernimmt den gespeicherten Stand (am Testbild an der Auflösung zu sehen)
        if (route.endsWith('test-patterns')) {
          await page.keyboard.press('Escape')
          await feld.getByRole('button', { name: '1920 × 1080', exact: true }).click()
          const breite = feld.getByRole('textbox', { name: 'Breite', exact: true })
          assert.ok(await waitFor(async () => (await breite.inputValue()) === '1920', 5_000))
          await vorlagenAuf()
          await eintrag.click()
          assert.ok(
            await waitFor(async () => (await breite.inputValue()) === '1280', 5_000),
            'Vorlage nicht geladen'
          )
          await vorlagenAuf()
        }

        // Löschen fragt (hier mit Ja beantwortet) und nimmt den Eintrag weg
        await vorlagen()
          .getByRole('menuitem', { name: 'Vorlage „E2E-Vorlage“ löschen', exact: true })
          .click()
        await vorlagen().waitFor({ state: 'detached' })
        assert.ok(
          await waitFor(async () => {
            await vorlagenAuf()
            const leer = (await vorlagen().getByText('Noch keine gespeichert.').count()) === 1
            await page.keyboard.press('Escape')
            await vorlagen().waitFor({ state: 'detached' })
            return leer
          }, 5_000),
          `${route}: Vorlage nicht gelöscht`
        )
      }
    }
  ],
  [
    'Aktionen raus aus der Schublade: Medien-Info, OSC-Monitor, Jingle-Set, Anmeldung',
    async () => {
      await oeffnen('/tool/media-info')
      assert.equal(await abschnitt('Kopieren & Export').count(), 0)
      // in der Knopfreihe der Arbeitsfläche – sichtbar, sobald Dateien in der Liste stehen
      assert.equal(
        await page
          .getByTestId('tool-main')
          .locator('button[aria-haspopup="menu"]', { hasText: 'Kopieren & Export' })
          .count(),
        1
      )

      await oeffnen('/tool/osc-control')
      assert.equal(await abschnitt('OSC-Monitor').count(), 0)
      await leiste().getByRole('button', { name: 'OSC-Monitor', exact: true }).waitFor()

      await oeffnen('/tool/youtube-dl')
      assert.equal(await abschnitt('Anmeldung').count(), 0)

      // Jingle: Löschen neben den Sets, mit Rückfrage (hier mit Ja beantwortet)
      await oeffnen('/tool/jingle-player')
      const main = page.getByTestId('tool-main')
      const loeschen = main.getByRole('button', { name: /^Set „.+“ löschen$/ })
      assert.equal(await loeschen.count(), 0, 'nur ein Set: nichts zu löschen')
      await main.getByRole('button', { name: 'Set hinzufügen', exact: true }).click()
      await main.getByRole('button', { name: 'Set „Set 2“ löschen', exact: true }).click()
      assert.ok(
        await waitFor(
          async () => (await main.getByRole('button', { name: 'Set 2' }).count()) === 0,
          5_000
        ),
        'Set 2 nicht gelöscht'
      )
      await abschnitt('Set').click()
      assert.equal(
        await schublade()
          .getByRole('button', { name: /Set löschen/ })
          .count(),
        0
      )
      await abschnitt('Set').click()
    }
  ],
  [
    'Encoder und Anmeldung im Dialog unter „Programme“, im Player nur angezeigt',
    async () => {
      await oeffnen('/tool/video-player')
      await abschnitt('Import').click()
      const enc = schublade().locator('[data-info-name="Encoder"]')
      await enc.waitFor()
      assert.equal(await enc.locator('select').count(), 0, 'keine eigene Auswahl mehr')
      await enc.getByRole('button', { name: 'Ändern …', exact: true }).click()
      const dlg = page.getByRole('dialog', { name: 'Einstellungen der ganzen App' })
      await dlg.waitFor()
      assert.equal(
        await dlg.getByRole('tab', { name: 'Programme' }).getAttribute('aria-selected'),
        'true',
        '„Ändern …“ öffnet den Bereich Programme'
      )
      const modus = dlg.getByRole('group', { name: 'Encoder' })
      await modus.getByRole('button', { name: 'Nur CPU', exact: true }).click()
      assert.ok(await waitFor(async () => (await einstellungen()).encoder === 'cpu', 5_000))
      const cookies = dlg.getByRole('combobox', { name: 'Cookies aus' })
      await cookies.selectOption('firefox')
      assert.ok(
        await waitFor(async () => (await einstellungen()).youtube.cookies === 'firefox', 5_000)
      )
      await cookies.selectOption('none')
      await modus.getByRole('button', { name: 'Automatisch', exact: true }).click()
      assert.ok(await waitFor(async () => (await einstellungen()).encoder === 'auto', 5_000))
      await page.keyboard.press('Escape')
      await dlg.waitFor({ state: 'detached' })
      await abschnitt('Import').click()
    }
  ],
  [
    'Alle Werkzeuge: Gruppen in fester Reihenfolge, Ausgaben wie die Leiste, Erweitert zu',
    async () => {
      for (const [route, soll] of Object.entries(SCHUBLADEN)) {
        await oeffnen(route)
        const g = await gruppen()
        const namen = g.map((x) => x.name)
        assert.deepEqual(
          namen,
          ORDNUNG.filter((n) => namen.includes(n)),
          `${route}: Reihenfolge`
        )
        assert.deepEqual(
          Object.fromEntries(g.map((x) => [x.name, titel(x)])),
          soll,
          `${route}: Gruppen und Abschnitte`
        )
        // jeder Abschnitt steht in einer Gruppe – nichts mehr lose in der Schublade
        const lose = await schublade().evaluate(
          (el) =>
            [...el.querySelectorAll('section')].filter(
              (sec) =>
                sec.querySelector(':scope > button[data-info-name]') &&
                !sec.closest('[data-gruppe]')
            ).length
        )
        assert.equal(lose, 0, `${route}: Abschnitt ohne Gruppe`)
        for (const x of g) {
          if (x.name === 'Ausgaben') {
            for (const t of titel(x)) {
              assert.ok(
                (await leiste().getByRole('button', { name: t, exact: true }).count()) >= 1,
                `${route}: Ausgabe „${t}“ ohne Knopf gleichen Namens in der Leiste`
              )
            }
          }
          // Erweitert ab Werk zu – nur die NovaStar-Verbindung bleibt offen (ohne IP geht nichts)
          if (x.name === 'Erweitert' && !route.endsWith('novastar')) {
            assert.ok(
              x.abschnitte.every((a) => !a.offen),
              `${route}: Erweitert ab Werk offen`
            )
          }
        }
      }
    }
  ],
  [
    'Auswahl: erst mit gewähltem Widget, ganz oben; ohne Auswahl keine Gruppe',
    async () => {
      await oeffnen('/tool/osc-control')
      assert.ok(!(await gruppen()).some((x) => x.name === 'Auswahl'), 'Auswahl ohne Auswahl')
      // ein neues Widget ist gewählt
      await page.getByRole('button', { name: 'Widget', exact: true }).click()
      const picker = page.getByText('Widget einfügen').locator('..')
      await picker.getByRole('button', { name: 'Fader', exact: true }).click()
      assert.ok(
        await waitFor(async () => (await gruppen())[0]?.name === 'Auswahl', 5_000),
        'Gruppe „Auswahl“ fehlt oder steht nicht oben'
      )
      assert.deepEqual(titel((await gruppen())[0]), ['Widget'])
    }
  ],
  [
    'LED-Wall: Modul als Knopfgruppe über den Kennzahlen, Curving nur mit uS2+',
    async () => {
      await oeffnen('/tool/led-wall')
      const wahl = page.getByTestId('tool-main').getByRole('group', { name: 'Modul' })
      await wahl.waitFor()
      const kennzahlen = page.getByRole('region', { name: 'Kennzahlen' })
      const [w, k] = [await wahl.boundingBox(), await kennzahlen.boundingBox()]
      assert.ok(w.y + w.height <= k.y, 'Modul über den Kennzahlen')
      const flach = wahl.getByRole('button', { name: '496-2,0', exact: true })
      assert.equal(await flach.getAttribute('aria-pressed'), 'true')
      assert.equal(await schublade().getByRole('radiogroup', { name: 'Modultyp' }).count(), 0)
      // ab Werk scrollt die Schublade bei 1366 × 768 nicht mehr (vorher 914 px)
      const [hoch, sichtbar] = await schublade().evaluate((el) => {
        // der Teil der Schublade, der scrollt
        let s = el.querySelector('[data-gruppe]')
        while (s && s !== el && !/(auto|scroll)/.test(getComputedStyle(s).overflowY)) {
          s = s.parentElement
        }
        return [s.scrollHeight, s.clientHeight]
      })
      assert.ok(hoch <= sichtbar + 1, `Schublade scrollt: ${hoch} > ${sichtbar}`)

      await wahl.getByRole('button', { name: 'uS2+', exact: true }).click()
      assert.ok(
        await waitFor(async () => titel((await gruppen())[0]).includes('Curving'), 5_000),
        'Curving fehlt mit uS2+'
      )
      await page
        .getByTestId('modul-wahl')
        .getByText(/Indoor Curved/)
        .waitFor()
      await flach.click()
      assert.ok(
        await waitFor(async () => !titel((await gruppen())[0]).includes('Curving'), 5_000),
        'Curving bleibt beim flachen Modul'
      )
    }
  ],
  [
    'LED-Wall: Modul-Knöpfe groß – je über zwei Kennzahlen, zwei Zeilen, das gewählte gefüllt (B28)',
    async () => {
      await oeffnen('/tool/led-wall')
      const main = page.getByTestId('tool-main')
      const wahl = main.getByRole('group', { name: 'Modul' })
      await wahl.waitFor()
      const kanten = (loc) =>
        loc.evaluateAll((els) =>
          els.map((e) => {
            const r = e.getBoundingClientRect()
            return { links: r.left, rechts: r.right, hoch: r.height }
          })
        )
      const knoepfe = await kanten(wahl.getByRole('button'))
      const kacheln = await kanten(
        page.getByRole('region', { name: 'Kennzahlen' }).locator(':scope > *')
      )
      assert.equal(knoepfe.length, 3, 'drei Module')
      assert.equal(kacheln.length, 6, 'sechs Kennzahlen in einer Reihe')
      for (const [i, k] of knoepfe.entries()) {
        assert.ok(
          Math.abs(k.links - kacheln[2 * i].links) <= 1 &&
            Math.abs(k.rechts - kacheln[2 * i + 1].rechts) <= 1,
          `Knopf ${i + 1} steht nicht über den Kennzahlen ${2 * i + 1} und ${2 * i + 2}`
        )
        // zwei Zeilen: Name groß (24 px), darunter die Moduldaten (16 px) – heute 32 px
        assert.ok(k.hoch >= 56, `Knopf ${i + 1} nur ${k.hoch} px hoch`)
      }
      // gewählt: Fläche in der Akzentfarbe; alle mit Auswahlkreis und Hand als Mauszeiger. Erst
      // nach dem Ende von transition-colors lesen: Der Schritt davor hat eben umgeschaltet.
      const soll = [
        ['true', true, 'pointer', 1],
        ['false', false, 'pointer', 1],
        ['false', false, 'pointer', 1]
      ]
      const art = () =>
        wahl.getByRole('button').evaluateAll((bs) => {
          const probe = document.createElement('div')
          probe.style.backgroundColor = 'hsl(var(--primary))'
          document.body.append(probe)
          const akzent = getComputedStyle(probe).backgroundColor
          probe.remove()
          return bs.map((b) => [
            b.getAttribute('aria-pressed'),
            getComputedStyle(b).backgroundColor === akzent,
            getComputedStyle(b).cursor,
            b.querySelectorAll('[data-auswahlkreis]').length,
            getComputedStyle(b).backgroundColor,
            akzent
          ])
        })
      assert.ok(
        await waitFor(
          async () =>
            JSON.stringify((await art()).map((a) => a.slice(0, 4))) === JSON.stringify(soll),
          3_000
        ),
        `Fläche, Mauszeiger oder Auswahlkreis: ${JSON.stringify(await art())}`
      )
      // im Knopf Pixelabstand und Art, der Rest im Tooltip; die Zeile daneben ist weg
      const us2 = wahl.getByRole('button', { name: 'uS2+', exact: true })
      await us2.getByText('PP 2,6 mm · Indoor Curved', { exact: true }).waitFor()
      await us2.getByText('Curving', { exact: true }).waitFor()
      assert.equal(
        await us2.getAttribute('title'),
        'Indoor Curved · PP 2,6 mm · 192 × 192 px · 500 × 500 mm · Curving'
      )
      assert.equal(await page.getByTestId('modul-wahl').locator('p').count(), 0, 'Zeile daneben')

      // Platz: 1366 × 768 (Schublade angeheftet) scrollt nicht; 1024 × 600 nicht mehr als die
      // Mindesthöhe der Arbeitsfläche verlangt (34rem – die Seite scrollte schon vor B28)
      const platz = () =>
        page.evaluate(() => {
          const m = document.querySelector('[data-testid="tool-main"]')
          const ws = document.querySelector('[data-testid="modul-wahl"]').parentElement
          const zf = m.querySelector('[role="tabpanel"]').parentElement
          return {
            zuviel: m.scrollHeight - m.clientHeight,
            flaeche: ws.getBoundingClientRect().height,
            mindest: parseFloat(getComputedStyle(ws).minHeight),
            wahl: document.querySelector('[data-testid="modul-wahl"]').getBoundingClientRect()
              .height,
            zeichnung: zf.getBoundingClientRect().height
          }
        })
      const gross = await platz()
      assert.ok(gross.zuviel <= 1, `1366 × 768: Arbeitsfläche scrollt um ${gross.zuviel} px`)
      await page.setViewportSize({ width: 1024, height: 600 })
      assert.ok(
        await waitFor(async () => (await platz()).flaeche <= (await platz()).mindest + 1, 5_000),
        `1024 × 600: Arbeitsfläche höher als ihre Mindesthöhe: ${JSON.stringify(await platz())}`
      )
      const klein = await platz()
      console.log(
        `    Modul-Wahl ${gross.wahl} px; Zeichenfläche ${gross.zeichnung} px (1366 × 768), ` +
          `${klein.zeichnung} px (1024 × 600, Seite scrollt ${klein.zuviel} px)`
      )
      await page.setViewportSize({ width: 1366, height: 768 })
    }
  ],
  [
    'Mini-Manual: Prüflisten über der Vorschau, zugeklappt mit Stand im Kopf',
    async () => {
      await oeffnen('/tool/mini-manual')
      const listen = page.getByTestId('tool-main').getByTestId('prueflisten')
      const fehlt = listen.getByRole('button', { name: /^Was fehlt noch/ })
      await fehlt.waitFor()
      assert.match((await fehlt.textContent()) ?? '', /\d von \d+ erledigt/)
      assert.equal(await fehlt.getAttribute('aria-expanded'), 'false')
      await listen.getByRole('button', { name: /^Vor dem Export/ }).waitFor()
      for (const t of ['Was fehlt noch', 'Vor dem Export']) {
        assert.equal(
          await schublade().locator(`section > button[data-info-name="${t}"]`).count(),
          0,
          `„${t}“ noch in der Schublade`
        )
      }
    }
  ]
])

await ctx.close()
