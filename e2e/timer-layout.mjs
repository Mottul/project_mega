// Stage-Timer als Arbeitsfläche (docs/PLAN.md, Paket W2 – Muster 1 im Leitbild): „Bühne“ (Timer
// oder Uhr, Vorschau, Transport, Nachricht an die Bühne) und „Abschnitte“ als Felder statt einer
// Seite. Acht Abschnitte à 5 min mit kurzem Redner und Titel über den Befehl `setSegments`.
//
// Bei 1024 × 600, 1366 × 768 und 1920 × 1080, Schublade zu und angeheftet, scrollen weder
// `tool-content` noch `tool-main` noch die Arbeitsfläche, kein Feld schneidet ab, die Stufe
// stimmt; Vorschau, Start/Pause und die ersten vier Abschnitte liegen im Fenster und im sichtbaren
// Teil ihrer Liste. Der laufende Abschnitt bleibt sichtbar: `goto` auf den letzten – seine Zeile
// liegt im sichtbaren Teil der Liste, auch nachdem das Fenster niedriger wurde (B25); nicht, solange
// die Maus über der Liste arbeitet (wie die Playlist des Players) oder in einem ihrer Felder getippt
// wird. Im Modus „Uhr“ ein Feld. Bei 700 × 600 eine Spalte, Bühne vor Abschnitten; ein Wechsel der
// Stufe baut Vorschau und Felder der Liste nicht neu auf. Eine geänderte Dauer gilt sofort, solange
// der Abschnitt bereitsteht (B50).
//
// Gemessen am Stand vor dem Umbau (21. Dezember 2026): siehe docs/PLAN.md, W2 unter „Erledigt“.
//
// Still: Kein Schritt öffnet ein Ausgabefenster, startet die Fernsteuerung oder spielt Ton.

import assert from 'node:assert/strict'
import {
  eintraege,
  launchApp,
  openRoute,
  pruefeDoppelklick,
  runSteps,
  sleep,
  waitFor
} from './harness.mjs'

const ctx = await launchApp()
const { page: w } = ctx

const timer = (c) => w.evaluate((x) => window.api.timer.command(x), c)

/** Acht Abschnitte à 5 min, kurze Redner und Titel – wie bei der Messung im Leitbild */
const REDNER = ['Anna', 'Ben', 'Clara', 'David', 'Eva', 'Felix', 'Gina', 'Hans']
const TITEL = ['Begrüßung', 'Keynote', 'Panel', 'Pause', 'Workshop', 'Demo', 'Q&A', 'Abschluss']
const abschnitte = (n = 8) =>
  Array.from({ length: n }, (_, i) => ({
    id: `w2-${i}`,
    speaker: REDNER[i % 8],
    title: n > 8 ? `${TITEL[i % 8]} ${Math.floor(i / 8) + 1}` : TITEL[i],
    durationSec: 300
  }))

/**
 * Unter dieser Fensterbreite schwebt die Schublade immer (wie in e2e/player-layout.mjs): seit B23
 * Schublade (360 px) + Grenze „mittel“ des Stage-Timers (900 px)
 */
const SCHWEBT_UNTER = 360 + 900

/** Schublade öffnen (angeheftet, soweit das Fenster es zulässt) oder schließen – über den Knopf */
async function schublade(offen, breite) {
  const lade = w.getByTestId('settings-drawer')
  const ist = async () => (await lade.count()) > 0
  if ((await ist()) !== offen) {
    await w.getByRole('button', { name: 'Einstellungen', exact: true }).click()
    assert.ok(await waitFor(async () => (await ist()) === offen, 5_000), 'Schublade reagiert nicht')
  }
  if (!offen) return
  const anheftbar = breite >= SCHWEBT_UNTER
  const nadel = lade.getByRole('button', { name: /^Schublade (anheften|lösen)$/ })
  // Die neue Breite kommt per matchMedia ein Bild später an – erst dann zählt die Nadel
  assert.ok(
    await waitFor(
      async () => ((await nadel.getAttribute('aria-disabled')) === 'true') !== anheftbar
    ),
    `Nadel bei ${breite} px ${anheftbar ? 'gesperrt' : 'bedienbar'}`
  )
  if (anheftbar && (await lade.getAttribute('data-pinned')) !== 'true') await nadel.click()
  assert.ok(
    await waitFor(async () => (await lade.getAttribute('data-pinned')) === String(anheftbar)),
    `Schublade bei ${breite} px: data-pinned=${await lade.getAttribute('data-pinned')}`
  )
}

/** Fenstergröße und Schublade einstellen, dann warten, bis das Raster nachgezogen hat */
async function fenster(width, height, offen = false) {
  await w.setViewportSize({ width, height })
  await schublade(offen, width)
  await sleep(600)
}

/**
 * Maße aus der Seite: Scroll-Bereiche, Felder, Vorschau, Start/Pause und die Zeilen der
 * Abschnitte – jede mit dem Bereich, in dem sie scrollt (nächster Vorfahr mit eigenem Scrollen).
 * Das greift am alten Stand (dort ist es `tool-main`) wie am neuen (die Liste im Feld).
 */
const mass = () =>
  w.evaluate(() => {
    const rect = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }
    }
    const scroll = (el) => (el ? { sh: el.scrollHeight, ch: el.clientHeight } : null)
    const q = (sel) => document.querySelector(sel)
    const main = q('[data-testid="tool-main"]')
    const bereichVon = (el) => {
      let b = el?.parentElement ?? null
      while (b && !/(auto|scroll)/.test(getComputedStyle(b).overflowY)) b = b.parentElement
      return b
    }
    // Zeilen: der Knopf mit der Nummer steht in jeder Zeile direkt
    const zeilen = [...document.querySelectorAll('button[title="Zu diesem Abschnitt springen"]')]
      .map((b) => b.parentElement)
      .map((z) => ({ rect: rect(z), bereich: rect(bereichVon(z)) }))
    // Start/Pause: früher mit Text, seit W2 ein Symbol wie im Player – der Name steht im aria-label
    const start =
      [...(main?.querySelectorAll('button') ?? [])].find((b) =>
        /^(Start|Pause)$/.test((b.getAttribute('aria-label') ?? b.textContent ?? '').trim())
      ) ?? null
    return {
      fenster: { w: innerWidth, h: innerHeight },
      inhalt: scroll(q('[data-testid="tool-content"]')),
      main: scroll(main),
      arbeitsflaeche: scroll(q('[data-testid="arbeitsflaeche"]')),
      stufe: q('[data-testid="arbeitsflaeche"]')?.getAttribute('data-stufe') ?? null,
      felder: [...document.querySelectorAll('[data-pane]')].map((el) => ({
        name: el.getAttribute('data-testid'),
        ...scroll(el),
        rect: rect(el)
      })),
      vorschau: rect(q('[data-testid="timer-vorschau"]') ?? main?.querySelector('.aspect-video')),
      start: rect(start),
      zeilen
    }
  })

const innen = (r, f) =>
  !!r &&
  !!f &&
  r.top >= f.top - 1 &&
  r.bottom <= f.bottom + 1 &&
  r.left >= f.left - 1 &&
  r.right <= f.right + 1

/** Um wie viele Pixel ein Bereich höher ist als sichtbar (0 = passt) */
const ueber = (s) => (s ? Math.max(0, s.sh - s.ch) : null)

/** Die Seite scrollt nicht, kein Feld schneidet Inhalt ab */
function keinScrollen(m) {
  for (const [name, s] of [
    ['tool-content', m.inhalt],
    ['tool-main', m.main],
    ['Arbeitsfläche', m.arbeitsflaeche]
  ]) {
    assert.ok(s, `${name} fehlt`)
    assert.ok(
      s.sh <= s.ch + 1,
      `${name} scrollt: Inhalt ${s.sh} px, sichtbar ${s.ch} px (+${s.sh - s.ch})`
    )
  }
  for (const fe of m.felder) {
    assert.ok(
      fe.sh <= fe.ch + 1,
      `${fe.name} schneidet ab: Inhalt ${fe.sh} px, sichtbar ${fe.ch} px`
    )
  }
}

/** Vorschau, Start/Pause und die ersten vier Abschnitte ganz im Fenster, die Zeilen auch in ihrer Liste */
function wichtigesImBild(m) {
  const bild = { top: 0, left: 0, bottom: m.fenster.h, right: m.fenster.w }
  for (const [name, r] of [
    ['Vorschau', m.vorschau],
    ['Start/Pause', m.start]
  ]) {
    assert.ok(r, `${name} fehlt`)
    assert.ok(innen(r, bild), `${name} nicht ganz im Bild: ${JSON.stringify(r)}`)
  }
  assert.ok(m.zeilen.length >= 4, `nur ${m.zeilen.length} Abschnitte`)
  m.zeilen.slice(0, 4).forEach((z, i) => {
    assert.ok(innen(z.rect, bild), `Abschnitt ${i + 1} nicht ganz im Fenster: ${JSON.stringify(z)}`)
    assert.ok(
      innen(z.rect, z.bereich),
      `Abschnitt ${i + 1} nicht im sichtbaren Teil seiner Liste: ${JSON.stringify(z)}`
    )
  })
}

/** Zeile `i` im Fenster und im sichtbaren Teil ihrer Liste */
async function sichtbar(i) {
  const m = await mass()
  const z = m.zeilen[i]
  const bild = { top: 0, left: 0, bottom: m.fenster.h, right: m.fenster.w }
  return !!z && innen(z.rect, bild) && innen(z.rect, z.bereich)
}
const zeile = async (i) => (await mass()).zeilen[i]

const FENSTER = [
  [1024, 600, false, 'mittel'],
  // die Schublade schwebt unter SCHWEBT_UNTER, auch angeheftet: dieselbe Stufe wie ohne
  [1024, 600, true, 'mittel'],
  [1366, 768, false, 'breit'],
  [1366, 768, true, 'mittel'],
  [1920, 1080, false, 'breit'],
  [1920, 1080, true, 'breit']
]

/** ✕ und Name eines Abschnitts (für `pruefeDoppelklick`) */
const LOESCHEN = {
  knopf: '[data-testid="abschnitte-liste"] [aria-label="Abschnitt löschen"]',
  eintrag: '[data-testid="abschnitte-liste"] input[placeholder="Redner"]'
}

/** Messwerte je Fenster (für die Tabelle im Plan): um wie viel `tool-main` zu hoch ist */
const messwerte = []

const schritte = [
  [
    'Vorbereitung: Stage-Timer öffnen, acht Abschnitte à 5 min',
    async () => {
      await w.getByText('Video-Player').first().waitFor({ timeout: 30_000 })
      await w.setViewportSize({ width: 1366, height: 768 })
      await openRoute(w, '/tool/stage-timer')
      await w.getByTestId('tool-bar').waitFor({ timeout: 15_000 })
      await timer({ type: 'setDisplayMode', mode: 'timer' })
      await timer({ type: 'setSegments', segments: abschnitte() })
      await timer({ type: 'goto', index: 0 })
      assert.ok(await waitFor(async () => (await mass()).zeilen.length === 8), 'keine acht Zeilen')
    }
  ],
  ...FENSTER.flatMap(([breite, hoehe, offen, erwartet]) => {
    const name = `${breite} × ${hoehe}, Schublade ${offen ? 'angeheftet' : 'zu'}`
    return [
      [
        `${name}: Seite scrollt nicht, Stufe „${erwartet}“`,
        async () => {
          await w.mouse.move(1, 1)
          await fenster(breite, hoehe, offen)
          const m = await mass()
          assert.equal(m.fenster.w, breite)
          messwerte.push(
            `${name}: tool-main +${ueber(m.main)}, tool-content +${ueber(m.inhalt)}, Stufe ${m.stufe}`
          )
          keinScrollen(m)
          assert.equal(m.stufe, erwartet)
        }
      ],
      [
        `${name}: Vorschau, Start/Pause und die ersten vier Abschnitte im Bild`,
        async () => {
          await fenster(breite, hoehe, offen)
          wichtigesImBild(await mass())
        }
      ]
    ]
  }),
  [
    'Leer: „15 min“ legt einen Abschnitt an, der startbereit steht – der zweite Klick eines Doppelklicks trifft nichts (F3)',
    async () => {
      const stand = () => w.evaluate(() => window.api.timer.getState())
      const schnell = () =>
        w.getByTestId('abschnitte-liste').getByRole('button', { name: /^\d+ min$/ })
      try {
        await timer({ type: 'setSegments', segments: [] })
        await schnell()
          .first()
          .waitFor({ timeout: 5_000 })
          .catch(() => {})
        assert.deepEqual(await schnell().allInnerTexts(), [
          '5 min',
          '10 min',
          '15 min',
          '20 min',
          '30 min'
        ])
        // auch im kleinsten Fenster ohne Scrollen
        await fenster(1024, 600, true)
        const m = await mass()
        keinScrollen(m)
        const liste = await w
          .getByTestId('abschnitte-liste')
          .evaluate((el) => el.scrollHeight - el.clientHeight)
        assert.ok(liste <= 0, `leere Liste um ${liste} px zu hoch`)
        await fenster(1366, 768)
        const r = await schnell().filter({ hasText: '15 min' }).boundingBox()
        const klick = () => w.mouse.click(r.x + r.width / 2, r.y + r.height / 2)
        await klick()
        assert.ok(await waitFor(async () => (await mass()).zeilen.length === 1, 5_000, 50))
        const neu = await stand()
        assert.deepEqual(
          [neu.segments.length, neu.segments[0].durationSec, neu.current, neu.remainingSec],
          [1, 900, 0, 900]
        )
        assert.ok(!neu.running && !neu.pausiert, 'startet von selbst')
        await klick()
        await sleep(300)
        assert.deepEqual((await stand()).segments, neu.segments, 'nach dem zweiten Klick')
        const start = w.getByTestId('feld-buehne').getByRole('button', { name: 'Start' })
        await start.click({ timeout: 5_000 })
        assert.ok(await waitFor(async () => (await stand()).running, 5_000, 50), 'startet nicht')
      } finally {
        await timer({ type: 'resetAll' })
        await timer({ type: 'setSegments', segments: abschnitte() })
        await timer({ type: 'goto', index: 0 })
        await waitFor(async () => (await mass()).zeilen.length === 8)
      }
    }
  ],
  [
    'Bühne: „Stopp“ ist ein gefülltes Quadrat – ein leeres sieht aus wie eine Checkbox (B4)',
    async () => {
      const quadrat = w
        .getByTestId('feld-buehne')
        .getByRole('button', { name: 'Stopp', exact: true })
        .locator('svg rect')
      assert.notEqual(await quadrat.evaluate((r) => getComputedStyle(r).fill), 'none')
    }
  ],
  [
    'Der laufende Abschnitt bleibt sichtbar – „goto“ auf den letzten, dann auf den ersten (1024 × 600, 16 Abschnitte)',
    async () => {
      await fenster(1024, 600)
      // 16 statt 8: Die Liste muss sicher scrollen, sonst prüfte der Schritt nichts
      await timer({ type: 'setSegments', segments: abschnitte(16) })
      assert.ok(await waitFor(async () => (await mass()).zeilen.length === 16), 'keine 16 Zeilen')
      const letzter = 15
      // Die Maus weg von der Liste: Solange sie darüber arbeitet, rückt die Liste nicht nach
      await w.mouse.move(1, 1)
      try {
        await timer({ type: 'goto', index: 0 })
        assert.ok(await waitFor(() => sichtbar(0), 5_000), 'erster Abschnitt nicht sichtbar')
        // Vorbedingung: Der letzte liegt unter dem Rand der Liste
        assert.ok(
          !(await sichtbar(letzter)),
          `Liste scrollt nicht: ${JSON.stringify(await zeile(letzter))}`
        )
        await timer({ type: 'goto', index: letzter })
        assert.ok(
          await waitFor(() => sichtbar(letzter), 5_000),
          `Abschnitt ${letzter + 1} nicht im sichtbaren Teil der Liste: ${JSON.stringify(await zeile(letzter))}`
        )
        // Maus über der Liste: Nichts rückt unter dem Zeiger weg (ein Klick auf den Papierkorb
        // träfe sonst einen anderen Abschnitt); geht sie, holt die Liste es nach
        const z = (await zeile(letzter)).bereich
        const mitte = [z.left + z.w / 2, z.top + z.h / 2]
        await w.mouse.move(mitte[0], mitte[1], { steps: 3 })
        await timer({ type: 'goto', index: 0 })
        await sleep(800)
        assert.ok(!(await sichtbar(0)), 'die Liste ist unter der Maus nachgerückt')
        await w.mouse.move(1, 1, { steps: 3 })
        assert.ok(
          await waitFor(() => sichtbar(0), 5_000),
          `nach dem Verlassen nicht nachgeholt: ${JSON.stringify(await zeile(0))}`
        )
        // Bleibt die Maus still über der Liste liegen, rückt sie nach drei Sekunden trotzdem nach
        await w.mouse.move(mitte[0], mitte[1], { steps: 3 })
        await timer({ type: 'goto', index: letzter })
        await sleep(800)
        assert.ok(!(await sichtbar(letzter)), 'schon nach 0,8 s unter der Maus nachgerückt')
        assert.ok(
          await waitFor(() => sichtbar(letzter), 5_000),
          `mit ruhender Maus nicht nachgerückt: ${JSON.stringify(await zeile(letzter))}`
        )
      } finally {
        await w.mouse.move(1, 1)
        await timer({ type: 'setSegments', segments: abschnitte() })
        await timer({ type: 'goto', index: 0 })
      }
    }
  ],
  [
    'Ein niedrigeres Fenster lässt den laufenden Abschnitt nicht unter dem Rand liegen (1366 × 1000 → 620, 16 Abschnitte, B25)',
    async () => {
      await fenster(1366, 1000)
      await timer({ type: 'setSegments', segments: abschnitte(16) })
      assert.ok(await waitFor(async () => (await mass()).zeilen.length === 16), 'keine 16 Zeilen')
      const gescrollt = () =>
        w.getByTestId('abschnitte-liste').evaluate((l) => Math.round(l.scrollTop))
      await w.mouse.move(1, 1)
      try {
        await timer({ type: 'goto', index: 13 })
        assert.ok(await waitFor(() => sichtbar(13), 5_000), 'Abschnitt 14 nicht sichtbar')
        assert.equal(await gescrollt(), 0, 'Vorbedingung: Abschnitt 14 steht ohne Scrollen da')
        await fenster(1366, 620)
        assert.ok(
          await sichtbar(13),
          `unter dem Rand der Liste: ${JSON.stringify(await zeile(13))}`
        )
        assert.ok((await gescrollt()) > 0, 'die Liste ist nicht niedriger geworden')
      } finally {
        await timer({ type: 'setSegments', segments: abschnitte() })
        await timer({ type: 'goto', index: 0 })
      }
    }
  ],
  [
    'Wer in einer Zeile tippt, dem rückt die Liste nichts weg – erst nach dem Verlassen des Felds (1024 × 600, 16 Abschnitte)',
    async () => {
      await fenster(1024, 600)
      await timer({ type: 'setSegments', segments: abschnitte(16) })
      assert.ok(await waitFor(async () => (await mass()).zeilen.length === 16), 'keine 16 Zeilen')
      const letzter = 15
      const redner = w.getByTestId('feld-abschnitte').locator('input[placeholder="Redner"]').first()
      // Die Maus bleibt weg: Hier hält nur das Feld mit dem Fokus die Liste an
      await w.mouse.move(1, 1)
      try {
        await timer({ type: 'goto', index: 0 })
        assert.ok(await waitFor(() => sichtbar(0), 5_000), 'erster Abschnitt nicht sichtbar')
        await redner.focus()
        // Der Timer schaltet weiter (wie mit „automatisch weiter“): Länger als die 3 s Ruhe der
        // Maus – es ist der Fokus, der hält
        await timer({ type: 'goto', index: letzter })
        await sleep(3_500)
        assert.ok(!(await sichtbar(letzter)), 'die Liste ist unter dem Cursor nachgerückt')
        assert.ok(await sichtbar(0), 'die Zeile, in der getippt wird, ist aus dem Bild gelaufen')
        // Ins nächste Feld derselben Liste: weiter angehalten
        await w.keyboard.press('Tab')
        assert.equal(
          await w.evaluate(() => document.activeElement?.getAttribute('placeholder')),
          'Titel / Beitrag'
        )
        await sleep(300)
        assert.ok(!(await sichtbar(letzter)), 'nach Tab ins nächste Feld nachgerückt')
        // Feld verlassen: Die Liste holt den laufenden Abschnitt nach
        await w.evaluate(() => document.activeElement?.blur())
        assert.ok(
          await waitFor(() => sichtbar(letzter), 5_000),
          `nach dem Verlassen nicht nachgeholt: ${JSON.stringify(await zeile(letzter))}`
        )
      } finally {
        await w.evaluate(() => document.activeElement?.blur())
        await timer({ type: 'setSegments', segments: abschnitte() })
        await timer({ type: 'goto', index: 0 })
      }
    }
  ],
  [
    'Doppelklick auf das ✕ (80 ms) entfernt einen Abschnitt, nicht zwei; ein Klick nach 0,4 s entfernt den nächsten (B43)',
    async () => {
      await fenster(1366, 768)
      await timer({ type: 'setSegments', segments: abschnitte() })
      assert.ok(await waitFor(async () => (await mass()).zeilen.length === 8), 'keine acht Zeilen')
      await sleep(400)
      try {
        await pruefeDoppelklick(w, LOESCHEN)
      } finally {
        await timer({ type: 'setSegments', segments: abschnitte() })
      }
    }
  ],
  [
    'Dauer eintippen, gleich danach ✕ in einer anderen Zeile: Der Klick zählt, die Dauer bleibt (B43)',
    async () => {
      await fenster(1366, 768)
      await timer({ type: 'setSegments', segments: abschnitte() })
      const namen = () => eintraege(w, LOESCHEN.eintrag)
      assert.ok(await waitFor(async () => (await namen()).length === 8), 'keine acht Zeilen')
      await sleep(400)
      try {
        const dauer = w
          .getByTestId('abschnitte-liste')
          .locator('input[inputmode="numeric"]')
          .first()
        await dauer.fill('7:30')
        // Das Feld übernimmt die Dauer beim Verlassen, also beim Drücken; losgelassen wird 80 ms
        // später. Zählte sie zur Reihenfolge, sperrte sie das ✕ für genau diesen Klick
        await w.locator(LOESCHEN.knopf).nth(2).click({ delay: 80, timeout: 5_000 })
        await waitFor(async () => (await namen()).length < 8, 3_000, 50)
        assert.deepEqual(
          await namen(),
          REDNER.filter((r) => r !== 'Clara')
        )
        assert.equal(await dauer.inputValue(), '7:30', 'die eingetippte Dauer ging verloren')
      } finally {
        await timer({ type: 'setSegments', segments: abschnitte() })
      }
    }
  ],
  [
    'Dauer ändern, solange der Abschnitt bereitsteht: Die Vorschau zeigt sie sofort, „Start“ zählt von dort – läuft er, bleibt seine Zeit (B50)',
    async () => {
      await fenster(1366, 768)
      await timer({ type: 'setSegments', segments: abschnitte() })
      await timer({ type: 'goto', index: 0 })
      const stand = () => w.evaluate(() => window.api.timer.getState())
      /** Die große Zeit der Vorschau, dieselbe Anzeige wie auf der Bühne (die Uhr hat Sekunden) */
      const zeit = async () =>
        (await w.getByTestId('timer-vorschau').innerText())
          .split('\n')
          .find((z) => /^\d+:\d\d$/.test(z.trim()))
      const dauer = w.getByTestId('abschnitte-liste').locator('input[inputmode="numeric"]').first()
      try {
        await waitFor(async () => (await zeit()) === '5:00', 5_000, 50)
        assert.equal(await zeit(), '5:00', 'Vorbedingung: der erste Abschnitt steht bereit')
        await dauer.fill('7:30')
        await dauer.press('Enter')
        await waitFor(async () => (await zeit()) === '7:30', 3_000, 50)
        assert.equal(await zeit(), '7:30', 'die Vorschau zeigt nicht die geänderte Dauer')
        await w.getByTestId('feld-buehne').getByRole('button', { name: 'Start' }).click()
        assert.ok(await waitFor(async () => (await stand()).running, 5_000, 50), 'startet nicht')
        // Wie viel schon vergangen ist, entscheidet der Rechner – mehr als eingestellt nie
        const start = (await stand()).remainingSec
        assert.ok(start > 300 && start <= 450, `zählt ab ${start} s statt ab 450 s`)
        await dauer.fill('20:00')
        await dauer.press('Enter')
        assert.ok(
          await waitFor(async () => (await stand()).segments[0].durationSec === 1200, 3_000, 50),
          'die Dauer kam nicht an'
        )
        const s = await stand()
        assert.ok(
          s.running && s.remainingSec <= start,
          `die laufende Zeit sprang: ${s.remainingSec} s`
        )
      } finally {
        await timer({ type: 'resetAll' })
        await timer({ type: 'setSegments', segments: abschnitte() })
        await timer({ type: 'goto', index: 0 })
      }
    }
  ],
  [
    'Modus „Uhr“: ein Feld, nichts scrollt (1024 × 600 und 1366 × 768)',
    async () => {
      try {
        await timer({ type: 'setDisplayMode', mode: 'clock' })
        for (const [breite, hoehe] of [
          [1024, 600],
          [1366, 768]
        ]) {
          await fenster(breite, hoehe)
          const m = await mass()
          keinScrollen(m)
          assert.equal(
            m.felder.length,
            1,
            `${breite} × ${hoehe}: Felder ${m.felder.map((f) => f.name).join(', ')}`
          )
          assert.equal(m.zeilen.length, 0, 'Abschnitte im Modus „Uhr“ sichtbar')
          const bild = { top: 0, left: 0, bottom: m.fenster.h, right: m.fenster.w }
          assert.ok(
            innen(m.vorschau, bild),
            `Vorschau nicht im Bild: ${JSON.stringify(m.vorschau)}`
          )
        }
      } finally {
        await timer({ type: 'setDisplayMode', mode: 'timer' })
        await fenster(1366, 768)
      }
    }
  ],
  [
    '700 × 600: eine Spalte, Bühne vor Abschnitten, nur die Arbeitsfläche scrollt',
    async () => {
      await fenster(700, 600)
      const m = await mass()
      assert.equal(m.stufe, 'schmal')
      const buehne = m.felder.find((f) => f.name === 'feld-buehne')
      const liste = m.felder.find((f) => f.name === 'feld-abschnitte')
      assert.ok(buehne && liste, `Felder: ${m.felder.map((f) => f.name).join(', ')}`)
      assert.ok(
        buehne.rect.bottom <= liste.rect.top,
        `Bühne ${JSON.stringify(buehne.rect)} nicht über Abschnitten ${JSON.stringify(liste.rect)}`
      )
      assert.ok(Math.abs(buehne.rect.left - liste.rect.left) < 1, 'nicht in einer Spalte')
      for (const [name, s] of [
        ['tool-content', m.inhalt],
        ['tool-main', m.main]
      ]) {
        assert.ok(s.sh <= s.ch + 1, `${name} scrollt (+${s.sh - s.ch})`)
      }
    }
  ],
  [
    '700 × 600: Nur die Liste scrollt zum laufenden Abschnitt, die Bühne bleibt stehen',
    async () => {
      await fenster(700, 600)
      const BEREICHE = ['arbeitsflaeche', 'tool-main', 'tool-content']
      const oben = () =>
        w.evaluate(
          (ids) =>
            ids.map((id) => document.querySelector(`[data-testid="${id}"]`)?.scrollTop ?? -1),
          BEREICHE
        )
      await w.mouse.move(1, 1)
      await timer({ type: 'setSegments', segments: abschnitte(16) })
      try {
        await w.evaluate((ids) => {
          for (const id of ids) {
            const el = document.querySelector(`[data-testid="${id}"]`)
            if (el) el.scrollTop = 0
          }
        }, BEREICHE)
        await timer({ type: 'goto', index: 0 })
        // Im sichtbaren Teil der Liste genügt hier – die Liste selbst steht unter der Bühne
        const inListe = async (i) => {
          const z = await zeile(i)
          return !!z && innen(z.rect, z.bereich)
        }
        assert.ok(await waitFor(() => inListe(0), 5_000), 'erster Abschnitt nicht sichtbar')
        assert.ok(!(await inListe(15)), `Liste scrollt nicht: ${JSON.stringify(await zeile(15))}`)
        await timer({ type: 'goto', index: 15 })
        assert.ok(
          await waitFor(() => inListe(15), 5_000),
          `Abschnitt 16 nicht im sichtbaren Teil der Liste: ${JSON.stringify(await zeile(15))}`
        )
        assert.deepEqual(await oben(), [0, 0, 0], 'die Arbeitsfläche ist mitgescrollt')
      } finally {
        await timer({ type: 'setSegments', segments: abschnitte() })
        await timer({ type: 'goto', index: 0 })
      }
    }
  ],
  [
    'Doppelklick auf ✕, das Fenster hängt nach dem ersten Klick 450 ms: ein Abschnitt weg, nicht zwei (B52)',
    async () => {
      await fenster(1366, 768)
      const cdp = await w.context().newCDPSession(w)
      try {
        // Stockt der Rechner zwischen den Klicks, ist es keiner mehr – dann noch einmal
        for (let versuch = 1; ; versuch++) {
          await timer({ type: 'setSegments', segments: abschnitte() })
          assert.ok(
            await waitFor(async () => (await mass()).zeilen.length === 8, 5_000),
            'keine acht Zeilen'
          )
          // länger als die Sperre der App nach jeder neuen Reihenfolge
          await sleep(400)
          const ort = await w.evaluate((x) => {
            window.klicks = []
            const merken = (e) => {
              const knopf = e.target.closest(x)
              window.klicks.push({ x: !!knopf, kam: e.timeStamp, dran: performance.now() })
            }
            window.addEventListener('click', merken, true)
            const knopf = document.querySelector(x)
            const beobachter = new MutationObserver(() => {
              if (document.querySelectorAll(x).length !== 7) return
              beobachter.disconnect()
              const bis = performance.now() + 450
              while (performance.now() < bis);
            })
            beobachter.observe(document.body, { childList: true, subtree: true })
            window.klicksWeg = () => {
              beobachter.disconnect()
              window.removeEventListener('click', merken, true)
            }
            const r = knopf.getBoundingClientRect()
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
          }, LOESCHEN.knopf)
          // Echte Mausklicks: Nur bei ihnen kann zwischen Klick und Verarbeiten Zeit vergehen
          const klick = (nr) =>
            Promise.all(
              ['mousePressed', 'mouseReleased'].map((type) =>
                cdp.send('Input.dispatchMouseEvent', {
                  type,
                  ...ort,
                  button: 'left',
                  clickCount: nr
                })
              )
            )
          const erster = klick(1)
          await sleep(120)
          await Promise.all([erster, klick(2)])
          await sleep(400)
          const [a, b] = await w.evaluate(() => {
            window.klicksWeg()
            return window.klicks
          })
          assert.ok(a?.x && b?.x, `ein Klick traf kein ✕: ${JSON.stringify([a, b])}`)
          const [kam, dran] = [b.kam - a.kam, b.dran - a.dran]
          if ((kam > 250 || dran < 320) && versuch < 4) continue
          assert.ok(
            kam <= 250 && dran >= 320,
            `Vorbedingung: ${Math.round(kam)}, ${Math.round(dran)} ms`
          )
          const uebrig = await w.evaluate(
            (x) => document.querySelectorAll(x).length,
            LOESCHEN.knopf
          )
          assert.equal(
            uebrig,
            7,
            `Klicks ${Math.round(kam)} ms auseinander, verarbeitet ${Math.round(dran)}`
          )
          break
        }
      } finally {
        await cdp.detach()
        await timer({ type: 'setSegments', segments: abschnitte() })
      }
    }
  ],
  [
    'Ein Wechsel der Stufe baut Vorschau und Felder der Liste nicht neu auf (Marke am Element)',
    async () => {
      await fenster(1920, 1080)
      const markiere = () =>
        w.evaluate(() => {
          const v = document.querySelector('[data-testid="timer-vorschau"]')
          const f = document.querySelector('input[placeholder="Redner"]')
          if (!v || !f) return false
          v.__marke = 1
          f.__marke = 1
          return true
        })
      assert.ok(await markiere(), 'Vorschau (timer-vorschau) oder Feld „Redner“ fehlt')
      for (const [breite, hoehe, offen, stufe] of [
        [1366, 768, true, 'mittel'],
        [1024, 600, true, 'mittel'],
        [700, 600, false, 'schmal'],
        [1920, 1080, false, 'breit']
      ]) {
        await fenster(breite, hoehe, offen)
        const m = await mass()
        assert.equal(m.stufe, stufe, `${breite} × ${hoehe}`)
        const marken = await w.evaluate(() => [
          document.querySelector('[data-testid="timer-vorschau"]')?.__marke === 1,
          document.querySelector('input[placeholder="Redner"]')?.__marke === 1
        ])
        assert.deepEqual(marken, [true, true], `bei ${breite} × ${hoehe} (${stufe}) neu aufgebaut`)
      }
      await fenster(1366, 768)
    }
  ]
]

try {
  await runSteps('Stage-Timer: Arbeitsfläche (W2)', schritte)
  console.log('Messwerte (um wie viel die Seite zu hoch ist):')
  for (const z of messwerte) console.log(`  · ${z}`)
} finally {
  await ctx.close()
}
