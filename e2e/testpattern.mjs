// Testbildgenerator, zwei Teile:
//
// 1. Arbeitsfläche (docs/PLAN.md, Paket W3 – Muster 1 im Leitbild): Vorschau und Export als
//    Felder statt einer Seite. Bei 1024 × 600, 1366 × 768 und 1920 × 1080, Schublade zu und
//    angeheftet, scrollen weder `tool-content` noch `tool-main` noch die Arbeitsfläche, kein Feld
//    schneidet ab, die Stufe stimmt; Vorschau, „PNG speichern“ und „Video exportieren“ liegen
//    ganz im Fenster. Die Vorschau hält das Seitenverhältnis der Ausgabe (16 : 9 und 32 : 9) und
//    füllt ihr Feld in einer Richtung ganz aus. Bei 700 × 600 eine Spalte, Vorschau vor Export;
//    ein Wechsel der Stufe baut die Zeichenfläche nicht neu auf.
//    Gemessen am Stand vor dem Umbau (20. Dezember 2026, Vorgabe 1920 × 1080, Raster): `tool-main`
//    war um 124 · 124 px (1024 × 600, Schublade zu · an) und 57 · 57 px (1366 × 768) zu hoch,
//    „Export“ lag unter dem Rand; 1920 × 1080 passte.
// 2. Rasterlinien sind genau 2 px breit und liegen auf der Modulgrenze (letztes Pixel des
//    einen + erstes Pixel des nächsten Moduls), im Raster-Muster wie im Mapping-Testbild.
//    Das Ausgabebild liest seine Konfiguration nur beim Öffnen: für jede Variante `/` und dann
//    `/output` neu öffnen. Geprüft wird per getImageData auf der Zeichenfläche.
//
// Still: Kein Schritt öffnet ein Ausgabefenster oder schaltet den Ton ein – `/output` läuft im
// Hauptfenster.

import assert from 'node:assert/strict'
import { launchApp, openRoute, runSteps, sleep, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { page: w } = ctx

/**
 * Unter dieser Fensterbreite schwebt die Schublade immer (wie in e2e/player-layout.mjs): seit B23
 * Schublade (360 px) + Grenze „mittel“ (760 px)
 */
const SCHWEBT_UNTER = 360 + 760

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

/** Maße aus der Seite: Scroll-Bereiche, Felder, Vorschau mit ihrem Rahmen, Export-Knöpfe */
const mass = () =>
  w.evaluate(() => {
    const rect = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }
    }
    const scroll = (el) => (el ? { sh: el.scrollHeight, ch: el.clientHeight } : null)
    const q = (sel) => document.querySelector(sel)
    const knopf = (text) =>
      [...document.querySelectorAll('[data-testid="tool-main"] button')].find((b) =>
        b.textContent?.includes(text)
      ) ?? null
    const canvas = q('[data-testid="tool-main"] canvas')
    return {
      fenster: { w: innerWidth, h: innerHeight },
      inhalt: scroll(q('[data-testid="tool-content"]')),
      main: scroll(q('[data-testid="tool-main"]')),
      arbeitsflaeche: scroll(q('[data-testid="arbeitsflaeche"]')),
      stufe: q('[data-testid="arbeitsflaeche"]')?.getAttribute('data-stufe') ?? null,
      felder: [...document.querySelectorAll('[data-pane]')].map((el) => ({
        name: el.getAttribute('data-testid'),
        ...scroll(el),
        rect: rect(el)
      })),
      vorschau: rect(canvas),
      // Der Rahmen, in den sich die Vorschau einpasst (Container-Einheiten)
      rahmen: rect(q('[data-testid="testbild-rahmen"]')),
      png: rect(knopf('PNG speichern')),
      video: rect(knopf('exportieren'))
    }
  })

const innen = (r, f) =>
  r &&
  r.top >= f.top - 1 &&
  r.bottom <= f.bottom + 1 &&
  r.left >= f.left - 1 &&
  r.right <= f.right + 1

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

/** Vorschau und beide Export-Knöpfe ganz im Fenster */
function allesImBild(m) {
  const bild = { top: 0, left: 0, bottom: m.fenster.h, right: m.fenster.w }
  for (const [name, r] of [
    ['Vorschau', m.vorschau],
    ['PNG speichern', m.png],
    ['Video exportieren', m.video]
  ]) {
    assert.ok(r, `${name} fehlt`)
    assert.ok(innen(r, bild), `${name} nicht ganz im Bild: ${JSON.stringify(r)}`)
  }
}

/**
 * Seitenverhältnis der Vorschau gleich dem der Ausgabe (1 % Spiel für Rundung), und sie füllt
 * ihren Rahmen in einer Richtung ganz: so breit oder so hoch wie er.
 */
function verhaeltnis(m, soll) {
  assert.ok(m.vorschau && m.rahmen, `Vorschau ${!!m.vorschau}, Rahmen ${!!m.rahmen}`)
  const ist = m.vorschau.w / m.vorschau.h
  assert.ok(
    Math.abs(ist / soll - 1) < 0.01,
    `Vorschau ${m.vorschau.w.toFixed(1)} × ${m.vorschau.h.toFixed(1)} = ${ist.toFixed(3)}, soll ${soll.toFixed(3)}`
  )
  const breitGleich = Math.abs(m.vorschau.w - m.rahmen.w) <= 2
  const hochGleich = Math.abs(m.vorschau.h - m.rahmen.h) <= 2
  assert.ok(
    breitGleich || hochGleich,
    `Vorschau ${m.vorschau.w.toFixed(1)} × ${m.vorschau.h.toFixed(1)} füllt den Rahmen ${m.rahmen.w.toFixed(1)} × ${m.rahmen.h.toFixed(1)} nicht`
  )
  assert.ok(innen(m.vorschau, m.rahmen), 'Vorschau ragt aus ihrem Rahmen')
}

/** Auflösung über die Felder „Breite“ und „Höhe“ der Schublade setzen */
async function aufloesung(breite, hoehe) {
  const lade = w.getByTestId('settings-drawer')
  const setze = async (name, wert) => {
    const f = lade.getByRole('textbox', { name, exact: true })
    await f.fill(String(wert))
    await f.press('Tab')
  }
  await setze('Breite', breite)
  await setze('Höhe', hoehe)
}

const FENSTER = [
  [1024, 600, false, 'mittel'],
  // die Schublade schwebt unter SCHWEBT_UNTER, auch angeheftet: dieselbe Stufe wie ohne
  [1024, 600, true, 'mittel'],
  [1366, 768, false, 'breit'],
  [1366, 768, true, 'mittel'],
  [1920, 1080, false, 'breit'],
  [1920, 1080, true, 'breit']
]

/** Schritte der Arbeitsfläche (Teil 1) */
const arbeitsflaeche = [
  [
    'Vorbereitung: Testbildgenerator öffnen',
    async () => {
      await w.getByText('Video-Player').first().waitFor({ timeout: 30_000 })
      await w.setViewportSize({ width: 1366, height: 768 })
      await openRoute(w, '/tool/test-patterns')
      await w.getByRole('button', { name: /PNG speichern/ }).waitFor({ timeout: 15_000 })
    }
  ],
  ...FENSTER.flatMap(([breite, hoehe, offen, erwartet]) => {
    const name = `${breite} × ${hoehe}, Schublade ${offen ? 'angeheftet' : 'zu'}`
    return [
      [
        `${name}: Seite scrollt nicht, Stufe „${erwartet}“`,
        async () => {
          await fenster(breite, hoehe, offen)
          const m = await mass()
          assert.equal(m.fenster.w, breite)
          keinScrollen(m)
          assert.equal(m.stufe, erwartet)
        }
      ],
      [
        `${name}: Vorschau, „PNG speichern“ und „Video exportieren“ ganz im Bild, Vorschau 16 : 9`,
        async () => {
          await fenster(breite, hoehe, offen)
          const m = await mass()
          allesImBild(m)
          verhaeltnis(m, 16 / 9)
        }
      ]
    ]
  }),
  [
    'Seitenverhältnis der Ausgabe: 3840 × 1080 (32 : 9) über die Schublade, dann zurück',
    async () => {
      try {
        for (const [breite, hoehe, offen] of [
          [1366, 768, true],
          [1024, 600, true]
        ]) {
          await fenster(breite, hoehe, offen)
          await aufloesung(3840, 1080)
          await fenster(breite, hoehe, offen)
          assert.ok(
            await waitFor(async () => {
              const v = (await mass()).vorschau
              return v && Math.abs(v.w / v.h / (32 / 9) - 1) < 0.01
            }, 5_000),
            `${breite} × ${hoehe}: Vorschau ${JSON.stringify((await mass()).vorschau)}`
          )
          const m = await mass()
          verhaeltnis(m, 32 / 9)
          keinScrollen(m)
          allesImBild(m)
          await aufloesung(1920, 1080)
        }
      } finally {
        await fenster(1366, 768, true)
        await aufloesung(1920, 1080)
        await fenster(1366, 768)
      }
    }
  ],
  [
    '700 × 600: eine Spalte, Vorschau vor Export, nur die Arbeitsfläche scrollt',
    async () => {
      await fenster(700, 600)
      const m = await mass()
      assert.equal(m.stufe, 'schmal')
      const vorschau = m.felder.find((f) => f.name === 'feld-vorschau')
      const exp = m.felder.find((f) => f.name === 'feld-export')
      assert.ok(vorschau && exp, `Felder: ${m.felder.map((f) => f.name).join(', ')}`)
      assert.ok(
        vorschau.rect.bottom <= exp.rect.top,
        `Vorschau ${JSON.stringify(vorschau.rect)} nicht über Export ${JSON.stringify(exp.rect)}`
      )
      assert.ok(Math.abs(vorschau.rect.left - exp.rect.left) < 1, 'nicht in einer Spalte')
      for (const [name, s] of [
        ['tool-content', m.inhalt],
        ['tool-main', m.main]
      ]) {
        assert.ok(s.sh <= s.ch + 1, `${name} scrollt (+${s.sh - s.ch})`)
      }
      verhaeltnis(m, 16 / 9)
    }
  ],
  [
    'Ein Wechsel der Stufe baut die Vorschau nicht neu auf (Marke an der Zeichenfläche)',
    async () => {
      await fenster(1920, 1080)
      await w.evaluate(() => {
        document.querySelector('[data-testid="tool-main"] canvas').__marke = 1
      })
      for (const [breite, hoehe, offen, stufe] of [
        [1366, 768, true, 'mittel'],
        [1024, 600, true, 'mittel'],
        [700, 600, false, 'schmal'],
        [1920, 1080, false, 'breit']
      ]) {
        await fenster(breite, hoehe, offen)
        const m = await mass()
        assert.equal(m.stufe, stufe, `${breite} × ${hoehe}`)
        assert.ok(
          await w.evaluate(
            () => document.querySelector('[data-testid="tool-main"] canvas')?.__marke === 1
          ),
          `Zeichenfläche bei ${breite} × ${hoehe} (${stufe}) neu aufgebaut`
        )
      }
      await fenster(1366, 768)
    }
  ]
]

/** Konfiguration setzen, Ausgabe neu öffnen und die RGB-Werte an den Punkten lesen. */
async function pixels(config, points) {
  await w.evaluate((c) => window.api.patterns.update(c), config)
  await openRoute(w, '/')
  await sleep(300)
  await openRoute(w, '/output')
  await sleep(900)
  return w.evaluate((pts) => {
    const g = document.querySelector('canvas').getContext('2d')
    return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)])
  }, points)
}

const white = (p) => p.every((v) => v > 240)
const black = (p) => p.every((v) => v < 15)
const base = {
  solid: 'white',
  gridSpacing: 64,
  gridScale: 1,
  cycleColors: ['#fff'],
  cycleSeconds: 2,
  scrollSpeed: 1,
  label: '',
  showInfo: false,
  width: 1920,
  height: 1080
}

try {
  await runSteps('Testbild: Arbeitsfläche (W3)', arbeitsflaeche)
  // Die Zeichenfläche der Ausgabe hat die Größe des Fensters: erst darauf stellen, sonst
  // liegen die Linien an anderen Pixeln.
  await w.setViewportSize({ width: 1920, height: 1080 })
  await runSteps('Testbild: 2-px-Rasterlinien', [
    [
      'Raster-Muster: senkrechte und waagerechte Linie genau Pixel 119 + 120',
      async () => {
        const g = await pixels({ ...base, pattern: 'grid' }, [
          ...[118, 119, 120, 121].map((x) => [x, 300]),
          ...[118, 119, 120, 121].map((y) => [300, y])
        ])
        for (const [a, b, c, d] of [g.slice(0, 4), g.slice(4)]) {
          assert.ok(black(a) && white(b) && white(c) && black(d), JSON.stringify(g))
        }
      }
    ],
    [
      'Mapping-Testbild: Linie genau Pixel 119 + 120',
      async () => {
        const m = await pixels(
          { ...base, pattern: 'mapping', mappingHidden: ['diagonals', 'labels'] },
          [
            [118, 400],
            [119, 400],
            [120, 400],
            [121, 400]
          ]
        )
        const bg = m[0].join()
        assert.ok(m[1].join() !== bg && m[2].join() !== bg && m[3].join() === bg, JSON.stringify(m))
      }
    ]
  ])
} finally {
  await ctx.close()
}
