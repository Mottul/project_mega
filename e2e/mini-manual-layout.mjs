// Mini-Manual: Was bleibt beim Bearbeiten eines langen Kapitels im Bild? (docs/PLAN.md: Messung
// zu W5 – entfallen, weil die Vorschau neben dem Formular klebt –, Abnahme von B38.) Eine
// gefüllte Anleitung (Projekt, zwei Geräte, ein langes Kapitel „Ein- und Ausschalten“ mit neun
// Blöcken und 30 Schritten) kommt über den gespeicherten Stand des Stores (localStorage, beim
// Laden geprüft wie jeder andere Stand).
//
// Bei 1024 × 600, 1366 × 768 und 1920 × 1080, Schublade zu und angeheftet: Wer am Ende des langen
// Kapitels tippt (letzter Schritt im Blick), sieht weiter mindestens 200 px der Vorschau, ihren
// Kopf mit „Kapitel | Seiten“, die Prüflisten und die Leiste der Kapitel (Auswahl mit den
// Pfeilen) – die klebt oben am Rand der Seite, nichts schaut über ihr hervor, nichts verdeckt
// sie. „Sichtbar“ heißt: im Fenster und in jedem Vorfahren, der abschneidet. Dasselbe in der
// Seitenansicht (das Handbuch als PDF) bei 1024 × 600. Bei 700 × 600 steht die Vorschau unter
// dem Formular, die Leiste klebt auch dort. Ausgegeben wird, um wie viel die Seite zu hoch ist –
// das Formular ist ein Dokument und scrollt als Seite.
//
// Still: Kein Schritt öffnet ein Ausgabefenster, druckt oder spielt Ton (die Seitenansicht
// erzeugt ihr PDF in einem versteckten Fenster des main).

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { launchApp, openRoute, runSteps, sleep, waitFor } from './harness.mjs'

const ctx = await launchApp()
const { page: w } = ctx
// Bilder zum Ansehen (ein grüner Messtest zeigt nicht, ob etwas mitten im Feld schwebt):
// MM_SHOTS=<Ordner> node e2e/mini-manual-layout.mjs
const shots = process.env.MM_SHOTS || null
const shot = async (name) => shots && (await w.screenshot({ path: join(shots, `${name}.png`) }))

/** Der letzte Schritt des langen Kapitels – an ihm wird „getippt“ */
const LETZTER = 'Zum Schluss die Kabel aufrollen und die Kisten beschriften.'

/** Ein langes Kapitel „Ein- und Ausschalten“: acht Blöcke, 30 Schritte */
const BLOECKE = [
  [
    'Aufbau prüfen',
    [
      'Sichtprüfung: Alle Module sitzen bündig, keine Lücken in der Fläche.',
      'Stromkabel und Signalkabel liegen getrennt und sind gesichert.',
      'Der Verteiler hängt an der richtigen Phase – siehe Kapitel Verkabelung.',
      'Prozessor {prozessor.name} steht belüftet, nicht in der Sonne.'
    ]
  ],
  [
    'Einschalten',
    [
      'Im Verteiler die Stromkreise der LED-Wand einschalten – nacheinander, nicht alle auf einmal.',
      'Prozessor {prozessor.name} einschalten.',
      'Zuspieler {pc.name} einschalten. Die Software startet von selbst.',
      'Nach etwa einer Minute erscheint das Bild.'
    ]
  ],
  [
    'Bild prüfen',
    [
      'Testbild am Prozessor aufrufen und auf dunkle Module achten.',
      'Helligkeit für drinnen auf 30 Prozent stellen.',
      'Zurück auf den Eingang des Zuspielers schalten.',
      'Ein Video aus der Playlist abspielen und auf Ruckeln achten.'
    ]
  ],
  [
    'Während der Show',
    [
      'Nichts am Prozessor drücken, solange die Show läuft.',
      'Fällt ein Modul aus: weiterspielen, nach der Show tauschen.',
      'Bei Fragen die Nummer auf der Kurzkarte anrufen.'
    ]
  ],
  [
    'Pause',
    [
      'Inhalt auf Schwarz oder auf das Pausenbild schalten.',
      'Die Wand bleibt an – Ein- und Ausschalten kostet Zeit.',
      'Nach der Pause wieder auf den Zuspieler schalten.'
    ]
  ],
  [
    'Nach einem Stromausfall',
    [
      'Warten, bis der Strom wieder da ist.',
      'Schauen, ob der Zuspieler von selbst startet – sonst einschalten.',
      'Kommt kein Bild: Kapitel Fehlersuche.'
    ]
  ],
  [
    'Ausschalten',
    [
      'Inhalt auf Schwarz schalten.',
      'Stromkreise der LED-Wand im Verteiler ausschalten.',
      'Prozessor und Zuspieler dürfen anbleiben – außer es ist anders vereinbart.'
    ]
  ],
  [
    'Abbau',
    [
      'Erst den Strom trennen, dann die Signalkabel.',
      'Module einzeln abnehmen und in die Kisten stellen.',
      'Fehlerhafte Module mit Klebeband markieren.',
      'Prozessor in sein Case packen.',
      LETZTER
    ]
  ]
]

function anleitung() {
  let n = 0
  const id = () => `w5-${++n}`
  const bloecke = BLOECKE.map(([titel, schritte], i) => ({
    id: id(),
    typ: 'schritte',
    stufe: i === 2 ? 2 : 1,
    titel,
    schritte: schritte.map((text) => ({ id: id(), text, stufe: 1, foto: null }))
  }))
  bloecke.splice(2, 0, {
    id: id(),
    typ: 'hinweis',
    stufe: 1,
    art: 'warnung',
    text: 'Nie alle Stromkreise auf einmal einschalten – die Sicherung fliegt.'
  })
  const geraet = (rolle, kurzname, name, modell) => ({
    id: id(),
    rolle,
    kurzname,
    name,
    modell,
    standort: 'Regie',
    ip: '',
    foto: null,
    notiz: '',
    waende: [],
    ausgaenge: []
  })
  return {
    titel: 'So bedienst du deine LED-Wall',
    deckblatt: {
      projekt: 'Messe Test',
      kunde: 'Muster GmbH',
      ort: 'Halle 3',
      zeitraum: '12.–14. März',
      foto: null
    },
    kapitel: [{ id: 'einAus', an: true, stufe: 1, bloecke }],
    geraete: [
      geraet('prozessor', 'prozessor', 'NovaStar VX1000', 'VX1000'),
      geraet('zuspieler', 'pc', 'Show-PC', 'Windows 11')
    ]
  }
}

/** Unter dieser Fensterbreite schwebt die Schublade immer (wie in e2e/player-layout.mjs) */
const SCHWEBT_UNTER = 1100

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
 * Maße aus der Seite: Scroll-Bereiche, Vorschau, Leiste der Kapitel und das Feld mit dem letzten
 * Schritt. `sichtbar` ist das Rechteck, das vom Element übrig bleibt, wenn Fenster und jeder
 * abschneidende Vorfahr (overflow nicht `visible`) es beschneiden – so gilt es heute (die Seite
 * scrollt in `tool-main`) wie nach einem Umbau, in dem Bereiche in sich scrollen.
 */
const mass = () =>
  w.evaluate((letzter) => {
    const rect = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }
    }
    const scroll = (el) => (el ? { sh: el.scrollHeight, ch: el.clientHeight } : null)
    const q = (sel) => document.querySelector(sel)
    const sichtbar = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      let { top, bottom, left, right } = r
      for (let b = el.parentElement; b; b = b.parentElement) {
        const s = getComputedStyle(b)
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
        const c = b.getBoundingClientRect()
        top = Math.max(top, c.top)
        bottom = Math.min(bottom, c.bottom)
        left = Math.max(left, c.left)
        right = Math.min(right, c.right)
      }
      top = Math.max(top, 0)
      left = Math.max(left, 0)
      bottom = Math.min(bottom, innerHeight)
      right = Math.min(right, innerWidth)
      return { top, bottom, h: Math.max(0, bottom - top), w: Math.max(0, right - left) }
    }
    const bereichVon = (el) => {
      let b = el?.parentElement ?? null
      while (b && !/(auto|scroll)/.test(getComputedStyle(b).overflowY)) b = b.parentElement
      return b
    }
    const vorschau = q('[data-testid="mini-manual-vorschau"]')
    const teil = (sel) => {
      const el = q(sel)
      if (!el) return { sel, rect: null, sichtbar: null, oben: false }
      // liegt das Element obenauf? (nicht von etwas verdeckt, das darüber scrollt)
      const r = el.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      const treffer = y >= 0 && y < innerHeight ? document.elementFromPoint(x, y) : null
      return {
        sel,
        rect: rect(el),
        sichtbar: sichtbar(el),
        oben: !!treffer && el.contains(treffer)
      }
    }
    // die Leiste der Kapitel: Auswahl und die beiden Pfeile
    const leiste = [
      'select[aria-label="Kapitel"]',
      'button[aria-label="Voriges Kapitel"]',
      'button[aria-label="Nächstes Kapitel"]'
    ].map(teil)
    // die Zeile, die sie trägt (die Pfeile stehen direkt darin): Klebt sie, dann am oberen Rand
    // von tool-main
    const zeile = q('button[aria-label="Voriges Kapitel"]')?.parentElement ?? null
    const feld = [...document.querySelectorAll('textarea, input')].find((e) => e.value === letzter)
    return {
      fenster: { w: innerWidth, h: innerHeight },
      inhalt: scroll(q('[data-testid="tool-content"]')),
      main: scroll(q('[data-testid="tool-main"]')),
      mainRect: rect(q('[data-testid="tool-main"]')),
      vorschau: { rect: rect(vorschau), sichtbar: sichtbar(vorschau) },
      // Seitenansicht: die Liste der Seiten und das Ganze (Zeile „N Seiten wie im PDF“ darüber)
      seiten: {
        rect: rect(q('[data-testid="mini-manual-seiten"]')),
        sichtbar: sichtbar(q('[data-testid="mini-manual-seiten"]')),
        ganz: sichtbar(q('[data-testid="mini-manual-seiten"]')?.parentElement ?? null),
        // ragt eine Seite seitlich heraus, bekommt die Liste eine waagrechte Scroll-Leiste
        quer: (() => {
          const l = q('[data-testid="mini-manual-seiten"]')
          return l ? l.scrollWidth - l.clientWidth : null
        })()
      },
      kopf: teil('[role="group"][aria-label="Art der Vorschau"]'),
      pruef: teil('[data-testid="prueflisten"]'),
      leiste,
      leisteZeile: rect(zeile),
      leisteHintergrund:
        !!zeile && !/^(transparent|rgba\(.*,\s*0\))$/.test(getComputedStyle(zeile).backgroundColor),
      feld: { rect: rect(feld), sichtbar: sichtbar(feld) },
      // so hoch ist, was um das Feld herum scrollt (am alten Stand die ganze Seite)
      kapitel: scroll(bereichVon(feld))
    }
  }, LETZTER)

/** Um wie viele Pixel ein Bereich höher ist als sichtbar (0 = passt) */
const ueber = (s) => (s ? Math.max(0, s.sh - s.ch) : null)

/** Alle Scroll-Bereiche nach oben, dann zum letzten Schritt – wie wer ihn bearbeiten will */
async function zumLetztenSchritt() {
  const ok = await w.evaluate((letzter) => {
    for (const el of document.querySelectorAll('*')) {
      if (el.scrollTop > 0) el.scrollTop = 0
    }
    const f = [...document.querySelectorAll('textarea, input')].find((e) => e.value === letzter)
    if (!f) return false
    f.focus({ preventScroll: true })
    f.scrollIntoView({ block: 'nearest' })
    return true
  }, LETZTER)
  assert.ok(ok, 'Feld mit dem letzten Schritt fehlt')
  await sleep(200)
}

/** Mindestens so viel der Vorschau muss beim Tippen zu sehen sein */
const VORSCHAU_MIN = 200

/** Ein Teil der Seite ist ganz zu sehen (im Fenster und in jedem abschneidenden Vorfahren) */
const ganz = (t) =>
  !!t?.rect && !!t.sichtbar && t.sichtbar.h >= t.rect.h - 1 && t.sichtbar.w >= t.rect.w - 1

/**
 * Die Leiste der Kapitel klebt (`sticky`-Prüfung aus dem Skill electron-e2e): ganz im Bild, ihre
 * Zeile am oberen Rand von tool-main – nichts schaut darüber hervor –, mit eigenem Hintergrund
 * (sonst schiene das Formular durch) und, wo nichts Schwebendes darüber liegt, obenauf.
 */
function leisteKlebt(m, frei) {
  for (const t of m.leiste) {
    assert.ok(ganz(t), `Leiste der Kapitel nicht ganz im Bild: ${JSON.stringify(t)}`)
    if (frei) assert.ok(t.oben, `Leiste der Kapitel verdeckt: ${JSON.stringify(t)}`)
  }
  assert.ok(
    m.leisteZeile && m.mainRect && Math.abs(m.leisteZeile.top - m.mainRect.top) <= 1,
    `Leiste klebt nicht am oberen Rand: Zeile ${JSON.stringify(m.leisteZeile)}, tool-main ${JSON.stringify(m.mainRect)}`
  )
  assert.ok(m.leisteHintergrund, 'Leiste der Kapitel ohne Hintergrund – das Formular scheint durch')
}

const FENSTER = [
  [1024, 600, false],
  // die Schublade schwebt unter 1100 px Breite, auch angeheftet
  [1024, 600, true],
  [1366, 768, false],
  [1366, 768, true],
  [1920, 1080, false],
  [1920, 1080, true]
]

/** Messwerte je Fenster (für den Plan): Seite, Vorschau und Leiste der Kapitel */
const messwerte = []

/** Alle Scroll-Bereiche nach oben */
const nachOben = () =>
  w.evaluate(() => {
    for (const el of document.querySelectorAll('*')) if (el.scrollTop > 0) el.scrollTop = 0
  })

const schritte = [
  [
    'Vorbereitung: gefüllte Anleitung laden, Kapitel „Ein- und Ausschalten“',
    async () => {
      await w.getByText('Video-Player').first().waitFor({ timeout: 30_000 })
      await w.evaluate(
        (a) =>
          localStorage.setItem(
            'mini-manual',
            JSON.stringify({ state: { anleitung: a, file: null }, version: 8 })
          ),
        anleitung()
      )
      // neu laden: Der Store liest seinen Stand beim Laden (und prüft ihn dabei)
      await w.reload()
      await w.getByText('Video-Player').first().waitFor({ timeout: 30_000 })
      await w.setViewportSize({ width: 1366, height: 768 })
      await openRoute(w, '/tool/mini-manual')
      await w.getByTestId('tool-bar').getByText('Anleitung', { exact: true }).waitFor({
        timeout: 15_000
      })
      await w.getByRole('combobox', { name: 'Kapitel', exact: true }).selectOption('einAus')
      assert.ok(
        await waitFor(async () => (await mass()).feld.rect !== null, 10_000),
        'langes Kapitel nicht geladen'
      )
      await w.mouse.move(1, 1)
    }
  ],
  ...FENSTER.map(([breite, hoehe, offen]) => {
    const name = `${breite} × ${hoehe}, Schublade ${offen ? 'angeheftet' : 'zu'}`
    const bild = `${breite}x${hoehe}-${offen ? 'an' : 'zu'}`
    return [
      `${name}: am Ende des langen Kapitels bleibt die Vorschau im Bild`,
      async () => {
        await fenster(breite, hoehe, offen)
        await nachOben()
        await shot(`${bild}-oben`)
        const oben = await mass()
        assert.equal(oben.fenster.w, breite)
        await zumLetztenSchritt()
        await shot(`${bild}-letzter-schritt`)
        const m = await mass()
        const v = m.vorschau
        const leisteDa = m.leiste.every(
          (t) => !!t.rect && !!t.sichtbar && t.sichtbar.h >= t.rect.h - 1 && t.sichtbar.w > 0
        )
        messwerte.push(
          `${name}: Seite (tool-main) +${ueber(oben.main)} px, tool-content +${ueber(oben.inhalt)}; am letzten Schritt Vorschau ${Math.round(v.sichtbar?.h ?? 0)} von ${Math.round(v.rect?.h ?? 0)} px sichtbar, Leiste der Kapitel ${leisteDa ? 'sichtbar' : 'weg'}`
        )
        // Vorbedingung: Das Feld des letzten Schritts liegt im Bild – sonst prüfte der Schritt nichts
        assert.ok(
          m.feld.sichtbar && m.feld.rect && m.feld.sichtbar.h >= m.feld.rect.h - 1,
          `letzter Schritt nicht im Bild: ${JSON.stringify(m.feld)}`
        )
        // ein langes Kapitel heißt: Ohne Scrollen käme man nicht hin
        assert.ok(
          (m.kapitel?.sh ?? 0) > (m.kapitel?.ch ?? 0) + 200,
          `Kapitel zu kurz für die Messung: ${JSON.stringify(m.kapitel)}`
        )
        assert.ok(v.rect, 'Vorschau fehlt')
        assert.ok(
          (v.sichtbar?.h ?? 0) >= Math.min(VORSCHAU_MIN, v.rect.h - 1),
          `Vorschau nur ${Math.round(v.sichtbar?.h ?? 0)} px sichtbar: ${JSON.stringify(v)}`
        )
      }
    ]
  }),
  ...FENSTER.map(([breite, hoehe, offen]) => {
    const name = `${breite} × ${hoehe}, Schublade ${offen ? 'angeheftet' : 'zu'}`
    return [
      `${name}: am Ende des langen Kapitels bleiben Leiste der Kapitel, Kopf der Vorschau und Prüflisten im Bild (B38)`,
      async () => {
        await fenster(breite, hoehe, offen)
        await zumLetztenSchritt()
        const m = await mass()
        messwerte.push(
          `${name}, am letzten Schritt: Leiste der Kapitel ${m.leiste.every(ganz) ? 'sichtbar' : 'weg'}, Kopf der Vorschau ${ganz(m.kopf) ? 'sichtbar' : 'weg'}, Prüflisten ${ganz(m.pruef) ? 'sichtbar' : 'weg'}`
        )
        // Unter 1100 px schwebt die offene Schublade über den linken 340 px – dort liegt die
        // Leiste darunter, wie alles andere links in der Arbeitsfläche
        leisteKlebt(m, !(offen && breite < SCHWEBT_UNTER))
        for (const [was, t] of [
          ['Kopf der Vorschau (Kapitel | Seiten)', m.kopf],
          ['Prüflisten', m.pruef]
        ]) {
          assert.ok(ganz(t), `${was} nicht ganz im Bild: ${JSON.stringify(t)}`)
          assert.ok(t.oben, `${was} verdeckt: ${JSON.stringify(t)}`)
        }
      }
    ]
  }),
  [
    'Seitenansicht (1024 × 600): Kopf und Prüflisten bleiben, die Seiten scrollen in sich',
    async () => {
      await fenster(1024, 600)
      const art = w.getByRole('group', { name: 'Art der Vorschau' })
      await art.getByRole('button', { name: 'Seiten', exact: true }).click()
      try {
        // gedruckt wird nach einer Pause im main (verstecktes Fenster)
        assert.ok(
          await waitFor(async () => (await w.getByTestId('pdf-seite').count()) >= 1, 30_000),
          'keine Seite erstellt'
        )
        await zumLetztenSchritt()
        await shot('1024x600-zu-seitenansicht')
        const m = await mass()
        messwerte.push(
          `Seitenansicht 1024 × 600 am letzten Schritt: ${Math.round(m.seiten.ganz?.h ?? 0)} px unter dem Kopf, davon Seiten ${Math.round(m.seiten.sichtbar?.h ?? 0)} px, Kopf ${ganz(m.kopf) ? 'sichtbar' : 'weg'}, Prüflisten ${ganz(m.pruef) ? 'sichtbar' : 'weg'}`
        )
        assert.ok(ganz(m.kopf), `Kopf der Vorschau nicht ganz im Bild: ${JSON.stringify(m.kopf)}`)
        assert.ok(ganz(m.pruef), `Prüflisten nicht ganz im Bild: ${JSON.stringify(m.pruef)}`)
        // wie beim Blatt: mindestens 200 px unter dem Kopf (hier mit der Zeile „N Seiten wie im
        // PDF“), der untere Rand der Liste im Bild – sie scrollt in sich, nicht mit der Seite
        assert.ok(
          (m.seiten.ganz?.h ?? 0) >= VORSCHAU_MIN,
          `Seitenansicht nur ${Math.round(m.seiten.ganz?.h ?? 0)} px sichtbar: ${JSON.stringify(m.seiten)}`
        )
        assert.ok(
          m.seiten.rect && m.seiten.sichtbar && m.seiten.sichtbar.h >= m.seiten.rect.h - 1,
          `Liste der Seiten ragt aus dem Bild: ${JSON.stringify(m.seiten)}`
        )
        assert.ok(m.seiten.quer === 0, `Seiten breiter als die Liste: ${JSON.stringify(m.seiten)}`)
      } finally {
        await art.getByRole('button', { name: 'Kapitel', exact: true }).click()
      }
    }
  ],
  [
    '700 × 600: Vorschau unter dem Formular, die Leiste der Kapitel klebt auch hier',
    async () => {
      await fenster(700, 600)
      await zumLetztenSchritt()
      await shot('700x600-letzter-schritt')
      const m = await mass()
      // eine Spalte: Die Vorschau steht unter dem letzten Schritt
      assert.ok(
        m.vorschau.rect && m.feld.rect && m.vorschau.rect.top >= m.feld.rect.bottom,
        `Vorschau nicht unter dem Formular: ${JSON.stringify({ v: m.vorschau.rect, f: m.feld.rect })}`
      )
      leisteKlebt(m, true)
    }
  ]
]

try {
  await runSteps('Mini-Manual: was beim Bearbeiten im Bild bleibt (W5, B38)', schritte)
} finally {
  console.log('Messwerte:')
  for (const z of messwerte) console.log(`  · ${z}`)
  await ctx.close()
}
