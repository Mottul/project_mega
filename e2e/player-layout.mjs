// Video-Player ohne Scrollen (docs/PLAN.md, „Muster 1: Arbeitsfläche“): Bibliothek, Playlist und
// Bühne nebeneinander bzw. übereinander, die Listen scrollen in sich, die Seite nicht. Gemessen
// mit 14 Medien in Bibliothek und Playlist und drei gespeicherten Playlists, bei den Fenstern
// aus dem Plan. Gegen den Stand vor dem Umbau war die Seite bei 1366 × 768 doppelt so hoch wie
// das Fenster (1323 statt 666 px).
//
// Seit P3 auch die Bühne: Restzeit, „Danach“, „Stumm“, Tastenkürzel hinter dem ⓘ, Knopf „FPS“
// über dem Video, Übergang und Bild-Standzeit in der Schublade, Vorschau im Seitenverhältnis der
// Wand.
// Seit P4 die Playlist: Der laufende Eintrag bleibt im sichtbaren Teil der Liste (in der Stufe
// schmal scrollt dabei nur die Liste, die Bühne bleibt stehen), Zeilen mit Griff und Miniatur,
// Marke „Danach“, Umsortieren am Griff und mit den Pfeil-Knöpfen bei laufender Wiedergabe, Ziehen
// aus der Bibliothek, „Speichern“ im Kopf, „Playlist leeren …“ im Menü „⋯“ mit Rückfrage.
// Seit P5 die Bibliothek: Kopf in einer Zeile mit „Importieren“ und „⋯“ (Ansicht, „Alle zur
// Playlist“, „Medienordner öffnen“, „Bibliothek leeren …“), Listen am <body>, Kacheln nach Platz
// im Feld, Suche, gestrichelter Rahmen nur beim Hineinziehen von Dateien, Import-Liste unten
// angeheftet, Papierkorb mit Rückfrage.
// Seit die Schublade in Fenstern unter 1100 px schwebt: bei 1024 × 600 mit offener Schublade die
// Stufe „mittel“ wie ohne (vorher „schmal“), der Wechsel zum Schweben baut nichts neu auf.
// Seit B24 ist die Bühne in breit und mittel fest 450 px breit (bei 1280 und 1920 px gemessen,
// die Vorschau lädt dabei nicht neu); Ton, Transport und Modi stehen ganz darin. Seit B23 schwebt
// die angeheftete Schublade, sobald die Arbeitsfläche neben ihr unter „mittel“ fiele (unter
// 1120 px): Von 1200 auf 1000 px in 10-px-Schritten nie „schmal“. Seit B39 überdeckt sich auch in
// der Stufe schmal nichts, wo der Platz für eine Zeile knapp wird (588 und 540 px). Seit B41
// entfernt ein Doppelklick auf das ✕ einer Zeile nur einen Titel: Die Liste rückt nach wenigen
// Millisekunden nach, der zweite Klick träfe das ✕ des nächsten. Seit B48 zählen die Reiter
// gespeicherter Playlists nur, was noch in der Bibliothek ist, und eine ohne ein einziges Medium
// leert nicht mehr, was gerade läuft. Seit B25 lässt sich die Vorschau ausblenden: Die Playlist hat
// dann die volle Höhe, die Bibliothek rückt unter die Knöpfe. Das Video lädt dabei nicht neu, und der
// zweite Klick eines Doppelklicks trifft nichts von dem, was danach unter dem Zeiger liegt. Wird die
// Playlist niedriger (Schublade auf, Vorschau wieder da), bleibt der laufende Eintrag sichtbar.
// Braucht das gebündelte ffmpeg (Import); ohne wird übersprungen.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  deckkraft,
  findFfmpeg,
  launchApp,
  mitFinger,
  mitStehenderUhr,
  openRoute,
  resolveConfirm,
  runSteps,
  Skip,
  sleep,
  stubConfirm,
  waitFor
} from './harness.mjs'

const ctx = await launchApp()
const { app, page } = ctx
const ffmpeg = findFfmpeg()
const clipsDir = mkdtempSync(join(tmpdir(), 'mottulbox-e2e-player-layout-'))
const WAND = { width: 1280, height: 720 }

/** Zehn kurze Clips und vier Bilder, Titel unterschiedlich lang */
function testmedien() {
  if (!ffmpeg) throw new Skip('ffmpeg fehlt (npm run ff:fetch)')
  const farben = [
    'red',
    'green',
    'blue',
    'orange',
    'purple',
    'teal',
    'gray',
    'brown',
    'navy',
    'olive'
  ]
  const namen = [
    'Intro Opener',
    'Sponsor Bank',
    'Keynote Vorspann',
    'Pausenloop lang mit einem sehr langen Dateinamen zum Testen',
    'Award Stinger',
    'Logo Loop',
    'Countdown 5 min',
    'Outro',
    'Sponsor Auto',
    'Einspieler Interview'
  ]
  const quellen = []
  namen.forEach((name, i) => {
    const datei = join(clipsDir, `${name}.mp4`)
    execFileSync(ffmpeg, [
      ...[
        '-v',
        'error',
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=${farben[i]}:s=320x180:r=25:d=${3 + i}`
      ],
      ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', datei]
    ])
    quellen.push(datei)
  })
  for (let i = 0; i < 4; i++) {
    const datei = join(clipsDir, `Foto ${i + 1}.png`)
    execFileSync(ffmpeg, [
      ...['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${farben[9 - i]}:s=400x300`],
      ...['-frames:v', '1', datei]
    ])
    quellen.push(datei)
  }
  return quellen
}

/** Werkzeug frisch zeigen (erst Start, dann zurück) – liest die Einstellungen neu */
async function playerNeu() {
  await openRoute(page, '/')
  await page.getByPlaceholder('Werkzeug suchen…').waitFor({ timeout: 10_000 })
  await openRoute(page, '/tool/video-player')
  await page.getByTestId('tool-bar').waitFor({ timeout: 10_000 })
}

/**
 * Unter dieser Fensterbreite schwebt die Schublade immer, auch wenn „angeheftet“ gemerkt ist:
 * Seit B23 hängt die Grenze an der Arbeitsfläche – Schublade (360 px) + Grenze „mittel“ (760 px).
 * Darunter bliebe neben ihr zu wenig für zwei Spalten.
 */
const SCHWEBT_UNTER = 360 + 760

/** Breite der Bühne in den Stufen breit und mittel (B24, wie im Stage-Timer) */
const BUEHNE_BREITE = 450

/**
 * Schublade öffnen (angeheftet) oder schließen – wie ein Nutzer über den Knopf in der Kopfleiste.
 * In schmalen Fenstern schwebt sie, die Nadel ist dort gesperrt: Dann bleibt „angeheftet“ nur
 * gemerkt und gilt wieder, sobald das Fenster breiter ist.
 */
async function schublade(offen, breite) {
  const lade = page.getByTestId('settings-drawer')
  const ist = async () => (await lade.count()) > 0
  if ((await ist()) !== offen) {
    await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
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
  await page.setViewportSize({ width, height })
  await schublade(offen, width)
  await sleep(700)
}

/** Maße aus der Seite: Scroll-Bereiche, Felder, Vorschau, Play/Pause, Zeilen der Playlist */
const mass = () =>
  page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }
    }
    const scroll = (el) => (el ? { sh: el.scrollHeight, ch: el.clientHeight } : null)
    const q = (sel) => document.querySelector(sel)
    const liste = q('[data-testid="playlist-liste"]')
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
      vorschau: rect(q('[data-testid="vorschau"]')),
      play: rect(q('button[aria-label="Play"], button[aria-label="Pause"]')),
      liste: liste ? { ...scroll(liste), rect: rect(liste) } : null,
      zeilen: liste ? [...liste.querySelectorAll(':scope > div')].slice(0, 5).map(rect) : [],
      bibliothek: scroll(q('[data-testid="feld-bibliothek"] [data-pane-inhalt]'))
    }
  })

const innen = (r, f) =>
  r &&
  r.top >= f.top - 1 &&
  r.bottom <= f.bottom + 1 &&
  r.left >= f.left - 1 &&
  r.right <= f.right + 1

/** Prüfung 1: Die Seite scrollt nicht, kein Feld schneidet Inhalt ab */
function keinScrollen(m) {
  for (const [name, s] of [
    ['tool-content', m.inhalt],
    ['Arbeitsfläche von ToolShell', m.main],
    ['Arbeitsfläche des Players', m.arbeitsflaeche]
  ]) {
    assert.ok(s, `${name} fehlt`)
    assert.ok(s.sh <= s.ch + 1, `${name} scrollt: Inhalt ${s.sh} px, sichtbar ${s.ch} px`)
  }
  assert.equal(m.felder.length, 3, `Felder: ${JSON.stringify(m.felder.map((f) => f.name))}`)
  for (const f of m.felder) {
    assert.ok(f.sh <= f.ch + 1, `${f.name} schneidet ab: Inhalt ${f.sh} px, sichtbar ${f.ch} px`)
  }
}

/**
 * Prüfung 2: Vorschau (außer, sie ist ausgeblendet), Play/Pause und die ersten fünf Zeilen der
 * Playlist ganz im Bild
 */
function allesImBild(m, vorschau = true) {
  const bild = { top: 0, left: 0, bottom: m.fenster.h, right: m.fenster.w }
  if (vorschau)
    assert.ok(innen(m.vorschau, bild), `Vorschau nicht ganz im Bild: ${JSON.stringify(m.vorschau)}`)
  else assert.equal(m.vorschau.height, 0, 'Vorschau ist noch zu sehen')
  assert.ok(innen(m.play, bild), `Play/Pause nicht ganz im Bild: ${JSON.stringify(m.play)}`)
  assert.ok(m.liste, 'Liste der Playlist fehlt')
  assert.equal(m.zeilen.length, 5, `nur ${m.zeilen.length} Zeilen`)
  m.zeilen.forEach((z, i) => {
    assert.ok(
      innen(z, bild) && innen(z, m.liste.rect),
      `Zeile ${i + 1} nicht sichtbar: ${JSON.stringify(z)}, Liste ${JSON.stringify(m.liste.rect)}`
    )
  })
}

/** Breite eines Felds aus `mass()` – `null`, wenn es fehlt */
const feldBreite = (m, name) => {
  const f = m.felder.find((x) => x.name === name)
  return f ? Math.round(f.rect.right - f.rect.left) : null
}

/**
 * Neu aufgebaut oder nicht? Eine Marke ans `<video>` der Vorschau hängen und später nachsehen, ob
 * sie noch da ist – ein neu aufgebautes Element lüde das laufende Video neu (Skill electron-e2e).
 */
const markieren = () =>
  page.evaluate(() => {
    const v = document.querySelector('[data-testid="vorschau"] video')
    if (!v) return false
    v.__marke = 1
    return true
  })
const nochDa = () =>
  page.evaluate(() => document.querySelector('[data-testid="vorschau"] video')?.__marke === 1)

/** Vorschau aus- oder einblenden, mit dem Knopf in der Bühne */
async function vorschauZeigen(an) {
  const knopf = page.getByTestId('feld-buehne').getByRole('button', { name: /^Vorschau / })
  const will = an ? 'Vorschau ausblenden' : 'Vorschau einblenden'
  if ((await knopf.getAttribute('aria-label')) !== will) await knopf.click()
  assert.ok(await waitFor(async () => (await knopf.getAttribute('aria-label')) === will, 5_000))
  // so lange nimmt die Fläche darüber jeden Klick an (siehe „Doppelklick“)
  await page.getByTestId('schild').waitFor({ state: 'detached', timeout: 5_000 })
}

/**
 * `fn` ausführen, während diese Fläche liegen bleibt (`useSchild`, 0,3 s): Stockt der Rechner zwischen
 * zwei Klicks länger, wäre sie sonst zu Recht weg und der Schritt rot (macOS in der CI, siehe
 * `mitStehenderUhr` im Harness).
 */
async function schildBleibt(fn) {
  await page.evaluate(() => {
    const echt = window.setTimeout
    const wartet = []
    window.setTimeout = (f, ms, ...rest) => {
      if (ms !== 300) return echt.call(window, f, ms, ...rest)
      wartet.push(f)
      return 0
    }
    window.schildWeiter = () => {
      window.setTimeout = echt
      wartet.forEach((f) => f())
    }
  })
  try {
    await fn()
  } finally {
    await page.evaluate(() => window.schildWeiter())
  }
}

/**
 * Elemente der Bühne: Restzeit, „Danach“ und Suchleiste, Ton (Stumm, Lautstärke, Anzeige), Transport
 * (Zurück, Play/Pause, Weiter), Modi (Loop, Zufall, Vorschau, ⓘ) – Rechteck je Element und das der
 * Bühne
 */
const bedienung = () =>
  page.evaluate(() => {
    const feld = document.querySelector('[data-testid="feld-buehne"]')
    const r = (el) => {
      const b = el.getBoundingClientRect()
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }
    }
    const per = (sel) => feld.querySelector(sel)
    const knoepfe = {
      restzeit: per('[data-testid="restzeit"]'),
      danach: per('[data-testid="danach"]'),
      position: per('input[aria-label="Position"]'),
      stumm: per('button[aria-label="Stummschalten"], button[aria-label="Ton einschalten"]'),
      lautstaerke: per('input[aria-label="Lautstärke"]'),
      ton: per('[data-testid="ton"]'),
      zurueck: per('button[aria-label="Zurück"]'),
      play: per('button[aria-label="Play"], button[aria-label="Pause"]'),
      weiter: per('button[aria-label="Weiter"]'),
      loop: per('button[aria-label^="Loop"]'),
      zufall: per('button[aria-label="Zufall"]'),
      vorschau: per('button[aria-label^="Vorschau "]'),
      kuerzel: per('button[aria-label="Tastenkürzel"]')
    }
    return {
      feld: r(feld),
      elemente: Object.fromEntries(
        Object.entries(knoepfe).map(([name, el]) => [name, el ? r(el) : null])
      )
    }
  })

/** Jedes Element liegt ganz in der Bühne, und keine zwei überdecken sich */
async function nichtsUeberdeckt(name) {
  const { feld, elemente } = await bedienung()
  const liste = Object.entries(elemente)
  for (const [was, r] of liste) {
    assert.ok(r, `${name}: ${was} fehlt`)
    assert.ok(
      innen(r, feld) && r.right - r.left > 0,
      `${name}: ${was} nicht ganz in der Bühne: ${JSON.stringify(r)}`
    )
  }
  // je zwei Elemente: kein gemeinsames Rechteck (1 px Spiel für Kanten)
  for (let i = 0; i < liste.length; i++)
    for (let j = i + 1; j < liste.length; j++) {
      const [na, a] = liste[i]
      const [nb, b] = liste[j]
      const ueber =
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
      assert.ok(!ueber, `${name}: ${na} und ${nb} überdecken sich`)
    }
}

/** Text eines Elements der Bühne (leer, wenn es fehlt) */
const buehne = (testId) =>
  page.evaluate(
    (id) =>
      document.querySelector(`[data-testid="feld-buehne"] [data-testid="${id}"]`)?.textContent ??
      '',
    testId
  )
/** Titel der Playlist im main (Reihenfolge wie angezeigt) */
const titel = () =>
  page.evaluate(async () => (await window.api.player.getState()).playlist.map((m) => m.title))
const befehl = (cmd) => page.evaluate((c) => window.api.player.command(c), cmd)
const stand = () => page.evaluate(() => window.api.player.getState())

/** Zeilen der Playlist: die direkten Kinder der Liste (der Leerzustand ist ein <p>) */
const ZEILEN = '[data-testid="playlist-liste"] > div'
const zeilen = () => page.locator(ZEILEN)
/** Kopf des Felds „Playlist“: Titel, Anzahl, „Speichern“, Menü „⋯“ */
const kopf = () => page.locator('[data-testid="feld-playlist"] [data-pane-kopf]')
/** Griff der Zeile i (macht sie erst beim Drücken ziehbar) */
const griff = (i) =>
  page
    .getByTestId('feld-playlist')
    .getByRole('img', { name: 'Eintrag ziehen zum Verschieben' })
    .nth(i)

/** Liegt Zeile i ganz im sichtbaren Teil der Liste? Mit den Maßen für die Fehlermeldung */
const zeileInListe = (i) =>
  page.evaluate(
    ([sel, i]) => {
      const liste = document.querySelector('[data-testid="playlist-liste"]')
      const zeile = document.querySelectorAll(sel)[i]
      if (!liste || !zeile) return null
      const l = liste.getBoundingClientRect()
      const z = zeile.getBoundingClientRect()
      return {
        sichtbar: z.top >= l.top - 1 && z.bottom <= l.bottom + 1,
        zeile: [Math.round(z.top), Math.round(z.bottom)],
        liste: [Math.round(l.top), Math.round(l.bottom)],
        scrollTop: Math.round(liste.scrollTop)
      }
    },
    [ZEILEN, i]
  )
const sichtbar = async (i) => (await zeileInListe(i))?.sichtbar === true

/** Plätze der Zeilen, die die Marke „Danach“ tragen */
const danachZeilen = () =>
  page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)]
        .map((z, i) => (z.querySelector('[data-testid="playlist-danach"]') ? i : -1))
        .filter((i) => i >= 0),
    ZEILEN
  )

/**
 * Das ✕ der ersten Zeile anklicken, sobald die Liste neu gezeichnet ist und `rows` Zeilen hat.
 * Was sie ändert: ohne `cmd` ein erster Klick auf dieselbe Stelle (Doppelklick, der zweite nach
 * der Uhr der Seite `abstand` ms danach), sonst der Befehl – so kommt eine Änderung vom Handy an.
 * Alles in der Seite: Über Playwright hätte jeder Klick seine eigene Laufzeit. Liefert den Titel,
 * dessen ✕ der Klick traf.
 */
const klickSobaldNeu = ({ cmd, rows, abstand = 0 }) =>
  mitStehenderUhr(
    page,
    async ([sel, cmd, rows, abstand]) => {
      const x = '[aria-label="Entfernen"]'
      const r = document.querySelector(`${sel} ${x}`).getBoundingClientRect()
      const klick = () => {
        const knopf = document
          .elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          ?.closest(x)
        const zeile = knopf?.closest(sel)
        const getroffen = zeile?.querySelector('.truncate').textContent ?? 'kein ✕'
        knopf?.click()
        return getroffen
      }
      const liste = document.querySelector('[data-testid="playlist-liste"]')
      const neu = new Promise((fertig) => {
        new MutationObserver(() => {
          if (liste.children.length === rows) fertig(true)
        }).observe(liste, { childList: true, subtree: true })
        setTimeout(() => fertig(false), 5_000)
      })
      if (cmd) void window.api.player.command(cmd)
      else klick()
      if (!(await neu)) return 'nichts, die Liste hat sich nicht geändert'
      window.uhrVor(abstand)
      return klick()
    },
    [ZEILEN, cmd ?? null, rows, abstand]
  )
/**
 * Playlist und laufender Titel, sobald höchstens `rows` Einträge übrig sind, gelesen 0,4 s
 * später: Zählte ein zweiter Klick doch, fehlt dann einer mehr – und das ✕ nimmt wieder etwas an.
 */
async function nachDemEntfernen(rows) {
  const weg = await waitFor(async () => (await titel()).length <= rows, 5_000, 50)
  assert.ok(weg, `es sind noch ${(await titel()).length} Einträge, erwartet ${rows}`)
  await sleep(400)
  const s = await stand()
  return {
    titel: s.playlist.map((m) => m.title),
    laeuft: s.playlist[s.index]?.title,
    seekSeq: s.seekSeq
  }
}

/**
 * Von Hand ziehen, in Schritten (Skill electron-e2e: nicht `dragTo`): drücken, ein Stück bewegen
 * (das Ziehen startet), dann zum Punkt `x`/`y` und dort loslassen.
 */
async function zieheZu(von, x, y) {
  await von.hover({ timeout: 5_000 })
  const v = await von.boundingBox()
  await page.mouse.down()
  await page.mouse.move(v.x + v.width / 2 + 6, v.y + v.height / 2 + 6, { steps: 4 })
  await page.mouse.move(x, y, { steps: 6 })
  await page.mouse.move(x + 2, y + 1, { steps: 2 })
  await page.mouse.up()
}
/** Auf eine Zeile ziehen – `oben` = ihre obere Hälfte, also „davor“ */
async function ziehe(von, ziel, oben = true) {
  await ziel.scrollIntoViewIfNeeded({ timeout: 5_000 })
  const z = await ziel.boundingBox()
  await zieheZu(von, z.x + 60, oben ? z.y + 5 : z.y + z.height - 7)
}

/** Läuft das Medium in der Vorschau? Zeit und Zustand des `<video>`, das es gerade zeigt */
const vorschauVideo = (id) =>
  page.evaluate((mid) => {
    const v = [...document.querySelectorAll('[data-testid="vorschau"] video')].find(
      (e) => e.style.display === 'block' && (e.getAttribute('src') ?? '').includes(mid)
    )
    return v ? { zeit: v.currentTime, pausiert: v.paused } : null
  }, id)

/** Feld „Bibliothek“ und sein Kopf (Titel, Anzahl, „Importieren“, Menü „⋯“) */
const bib = () => page.getByTestId('feld-bibliothek')
const bibKopf = () => page.locator('[data-testid="feld-bibliothek"] [data-pane-kopf]')
/** Medien im Feld: Kacheln bzw. Zeilen der Liste – ziehbar, damit sie in die Playlist gehen */
const medien = () => bib().locator('[draggable="true"]')
const bibliothek = () => page.evaluate(() => window.api.player.libraryList())

/**
 * Gestrichelte Rahmen im Feld „Bibliothek“ (sichtbare Elemente mit `border-style: dashed`) – der
 * Rahmen fürs Hineinziehen von Dateien
 */
const gestrichelt = () =>
  page.evaluate(
    () =>
      [...document.querySelectorAll('[data-testid="feld-bibliothek"] *')].filter((el) => {
        const r = el.getBoundingClientRect()
        return getComputedStyle(el).borderTopStyle === 'dashed' && r.width > 0 && r.height > 0
      }).length
  )

/**
 * Ziehen über der Bibliothek nachstellen: die Ereignisse `arten` mit einer Probe-Datei (wie aus
 * dem Explorer: Typ „Files“) oder einem Medium aus der Bibliothek (`text/x-media-id`) an das
 * Element `sel` im Feld schicken. Echte Dateien kann Playwright nicht ziehen.
 */
const ziehUeber = (sel, arten, was) =>
  page.evaluate(
    ([sel, arten, was]) => {
      const ziel = document.querySelector(`[data-testid="feld-bibliothek"] ${sel}`)
      const dt = new DataTransfer()
      if (was === 'datei') dt.items.add(new File(['x'], 'Probe.mp4', { type: 'video/mp4' }))
      else dt.setData('text/x-media-id', 'probe')
      for (const art of arten)
        ziel.dispatchEvent(
          new DragEvent(art, { bubbles: true, cancelable: true, dataTransfer: dt })
        )
    },
    [sel, arten, was]
  )

/** Was in der Import-Liste stehen kann: Status, Schritt, Fortschritt – und was die Zeile zeigt */
const IMPORT_STAENDE = [
  ['queued', null, 0, 'Warteschlange', '0%'],
  ['probing', 'pruefen', 0, 'Prüft die Datei', 'läuft durch'],
  ['probing', 'messen', 0.45, 'Misst die Lautheit · 45 %', '45%'],
  ['converting', 'umrechnen', 0.45, 'Rechnet um · 45 %', '45%'],
  ['converting', 'ton', 0.45, 'Rechnet den Ton um · 45 %', '45%'],
  ['converting', 'kopieren', 0.45, 'Kopiert · 45 %', '45%'],
  ['thumbnail', 'vorschaubild', 1, 'Vorschaubild', '100%']
]

/**
 * Import-Liste mit je einem Schein-Auftrag für jeden Zustand, der darin steht: Der main meldet sie
 * wie die echte Warteschlange, ffmpeg läuft keines. Mit `'canceled'` verschwinden alle wieder.
 */
async function scheinImporte(alle) {
  await app.evaluate(
    ({ BrowserWindow }, jobs) => {
      for (const f of BrowserWindow.getAllWindows())
        for (const job of jobs) f.webContents.send('player:convertUpdate', job)
    },
    IMPORT_STAENDE.map(([status, schritt, progress], i) => ({
      id: `schein-${i}`,
      sourcePath: `C:/Show/Einspieler ${i + 1}.mp4`,
      title: `Einspieler ${i + 1}`,
      status: alle ?? status,
      schritt,
      progress,
      fitMode: 'bars',
      targetWidth: WAND.width,
      targetHeight: WAND.height,
      kind: 'video',
      mediaId: null,
      encoder: null,
      createdAt: i
    }))
  )
  await page
    .getByTestId('import-liste')
    .waitFor({ state: alle ? 'detached' : 'visible', timeout: 5_000 })
}

/** Reiter einer gespeicherten Playlist – er selbst, nicht das ✕ daneben („Playlist „Pause“ löschen“) */
const reiter = (name) =>
  page
    .getByTestId('feld-playlist')
    .getByRole('button', { name: new RegExp(`^(Auf der Wand )?${name}`) })
/** Text der Zeile „Auf der Wand: …“ */
const wandZeile = () => page.getByTestId('wand-zeile').innerText({ timeout: 5_000 })
/** Wartet auf den Text: Was der main schon weiß, zeichnet das Fenster erst danach */
const zeigtZeile = async (soll) => {
  await waitFor(async () => (await wandZeile()) === soll, 5_000)
  assert.equal(await wandZeile(), soll)
}
const startKnopf = () =>
  page.getByTestId('feld-playlist').getByRole('button', { name: 'Starten', exact: true })
/** Titel, wie sie in der Liste stehen – bei einer angesehenen Playlist nicht die laufenden */
const gezeigt = () =>
  page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)].map((z) => z.querySelector('.truncate').textContent),
    ZEILEN
  )
const zeigtListe = async (soll, wann) => {
  await waitFor(async () => isDeepStrictEqual(await gezeigt(), soll), 5_000)
  assert.deepEqual(await gezeigt(), soll, wann)
}

/** Titel einer gespeicherten Playlist, wie sie in settings.json steht */
const gespeicherteTitel = async (name) => {
  const lib = new Map((await bibliothek()).map((m) => [m.id, m.title]))
  const { savedPlaylists } = (await page.evaluate(() => window.api.getSettings())).player
  return savedPlaylists.find((p) => p.name === name)?.mediaIds.map((id) => lib.get(id))
}

/**
 * Zwei gespeicherte Playlists, „Einlass“ (vier Bilder) läuft ab dem zweiten: `lauf({ einlass, gala,
 * wand })` mit ihren Titeln; `wand()` ist, was am Player zu sehen ist. Bilder stehen solange zehn
 * Minuten, damit nichts von selbst weiterschaltet. Danach ist alles wie vorher.
 */
async function mitZweiPlaylists(lauf) {
  const speichere = (savedPlaylists) =>
    page.evaluate((p) => window.api.setSettings({ player: { savedPlaylists: p } }), savedPlaylists)
  const vorher = (await page.evaluate(() => window.api.getSettings())).player
  const lib = await bibliothek()
  const bilder = lib.filter((m) => m.kind === 'image').slice(0, 4)
  const videos = lib.filter((m) => m.kind !== 'image').slice(0, 3)
  const ids = (medien) => medien.map((m) => m.id)
  try {
    await befehl({ type: 'setImageDuration', seconds: 600 })
    await speichere([
      { name: 'Einlass', mediaIds: ids(bilder) },
      { name: 'Gala', mediaIds: ids(videos) }
    ])
    await fenster(1366, 768)
    await playerNeu()
    await befehl({ type: 'replace', mediaIds: ids(bilder), name: 'Einlass', index: 1 })
    await zeigtListe(
      bilder.map((m) => m.title),
      'Vorbereitung'
    )
    await lauf({
      einlass: bilder.map((m) => m.title),
      gala: videos.map((m) => m.title),
      wand: async () => {
        const s = await stand()
        return {
          titel: s.playlist.map((m) => m.title),
          name: s.playlistName,
          platz: s.index,
          spielt: s.playing,
          sprung: s.seekSeq
        }
      }
    })
  } finally {
    await befehl({ type: 'setImageDuration', seconds: vorher.imageDurationSec })
    await speichere(vorher.savedPlaylists)
    await playerNeu()
    await playlistWieVorher()
  }
}

/** Playlist wie nach der Vorbereitung: alle Medien der Bibliothek, Eintrag 3 läuft */
async function playlistWieVorher() {
  const ids = await page.evaluate(async () =>
    (await window.api.player.libraryList()).map((m) => m.id)
  )
  await befehl({ type: 'replace', mediaIds: ids })
  await befehl({ type: 'goto', index: 2 })
  assert.ok(await waitFor(async () => (await zeilen().count()) === ids.length, 5_000))
}

const FENSTER = [
  [1024, 600, false, 'mittel'],
  [1366, 768, false, 'breit'],
  [1366, 768, true, 'mittel'],
  [1920, 1080, false, 'breit']
]

try {
  await runSteps('Video-Player ohne Scrollen', [
    [
      'Vorbereitung: 14 Medien in Bibliothek und Playlist, drei gespeicherte Playlists',
      async () => {
        const quellen = testmedien()
        await page.evaluate(
          (w) => window.api.setSettings({ player: { wallWidth: w.width, wallHeight: w.height } }),
          WAND
        )
        await playerNeu()
        await page.evaluate(
          ([sources, wall]) => window.api.player.import({ sources, fitMode: 'bars', wall }),
          [quellen, WAND]
        )
        const fertig = await waitFor(
          async () => (await page.evaluate(() => window.api.player.libraryList())).length >= 14,
          180_000,
          1_000
        )
        assert.ok(fertig, 'Import nicht fertig')
        await page.evaluate(() => window.api.player.convertClearFinished())
        const ids = await page.evaluate(async () =>
          (await window.api.player.libraryList()).map((m) => m.id)
        )
        await page.evaluate(
          (ids) => window.api.player.command({ type: 'replace', mediaIds: ids }),
          ids
        )
        await page.evaluate(
          (ids) =>
            window.api.setSettings({
              player: {
                savedPlaylists: [
                  { name: 'Gala Abend', mediaIds: ids },
                  { name: 'Pause', mediaIds: ids.slice(0, 3) },
                  { name: 'Sponsoren', mediaIds: ids.slice(3, 7) }
                ]
              }
            }),
          ids
        )
        await playerNeu()
        await page.evaluate(() => window.api.player.command({ type: 'goto', index: 2 }))
        await sleep(500)
      }
    ],
    ...FENSTER.flatMap(([w, h, offen, erwartet]) => {
      const name = `${w} × ${h}, Schublade ${offen ? 'angeheftet' : 'zu'}`
      return [
        [
          `${name}: Seite scrollt nicht, Stufe „${erwartet}“`,
          async () => {
            await fenster(w, h, offen)
            const m = await mass()
            assert.equal(m.fenster.w, w)
            keinScrollen(m)
            assert.equal(m.stufe, erwartet)
          }
        ],
        [
          `${name}: Vorschau, Play/Pause und fünf Zeilen der Playlist im Bild`,
          async () => {
            await fenster(w, h, offen)
            allesImBild(await mass())
          }
        ]
      ]
    }),
    [
      'Finger: Nach einer Berührung sieht man die Knöpfe an den Kacheln der Bibliothek und über der Vorschau halb, mit der Maus wieder nur beim Darüberfahren (B53)',
      async () => {
        await fenster(1366, 768, false)
        const KNOEPFE = [
          '[data-testid="feld-bibliothek"] [title="Zur Playlist hinzufügen"]',
          '[data-testid="feld-bibliothek"] [title="Aus der Bibliothek löschen"]',
          '[data-testid="feld-buehne"] [title^="FPS-Anzeige"]'
        ]
        const zeigt = async (soll, wann) => {
          for (const k of KNOEPFE) {
            await waitFor(
              async () => isDeepStrictEqual(await deckkraft(page, k), [soll]),
              2_000,
              50
            )
            assert.deepEqual(await deckkraft(page, k), [soll], `${wann}: ${k}`)
          }
        }
        /** Eine echte Bewegung der Maus, an eine Stelle ohne Kachel */
        const maus = async () => {
          await page.mouse.move(1, 1)
          await page.mouse.move(4, 4)
        }
        await maus()
        await zeigt(0, 'mit der Maus')
        await mitFinger(page, async ({ tipp }) => {
          // Auf eine Überschrift: Am Rand sucht sich Chromium den nächsten Knopf, hier das App-Menü
          const r = await page
            .getByTestId('feld-bibliothek')
            .getByText('Bibliothek', { exact: true })
            .boundingBox()
          await tipp(r.x + r.width / 2, r.y + r.height / 2)
          await zeigt(0.5, 'nach einem Tipp')
        })
        assert.equal(await page.locator('[role="dialog"]').count(), 0, 'der Tipp öffnet nichts')
        await maus()
        await zeigt(0, 'wieder mit der Maus')
      }
    ],
    [
      'Leiste gleich hoch, egal wie lang der laufende Titel ist: Die Arbeitsfläche springt nicht (B62)',
      async () => {
        // Der main meldet denselben Stand, nur mit anderem Namen – angehalten, damit kein echter dazwischenkommt
        await befehl({ type: 'pause' })
        const s = await stand()
        const lage = async (titel) => {
          const playlist = s.playlist.map((m, i) =>
            i === s.index ? { ...m, title: titel, kind: 'video' } : m
          )
          await app.evaluate(
            ({ BrowserWindow }, neu) => {
              for (const w of BrowserWindow.getAllWindows()) w.webContents.send('player:state', neu)
            },
            { ...s, playlist }
          )
          const status = page.getByTestId('tool-bar-status')
          await status.getByText(titel, { exact: true }).waitFor({ timeout: 5_000 })
          return page.evaluate(() => {
            const r = (id) =>
              document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect()
            const [leiste, anzeige] = [r('tool-bar'), r('tool-bar-status')]
            return {
              oben: r('arbeitsflaeche').top,
              imBild: anzeige.right <= leiste.right && anzeige.bottom <= leiste.bottom
            }
          })
        }
        try {
          for (const w of [960, 1024, 1100, 1200, 1366]) {
            await fenster(w, 600, false)
            const kurz = await lage('Logo')
            const lang = await lage(
              'Begrüßung durch die Geschäftsführung, Fassung 3 mit Untertiteln'
            )
            assert.deepEqual(lang, kurz, `${w} px`)
            assert.ok(lang.imBild, `${w} px: Anzeige ragt aus der Leiste`)
            // Ab 1024 steht sie neben den Knöpfen: Kopf und eine Zeile
            if (w >= 1024)
              assert.ok(lang.oben < 125, `${w} px: Leiste bricht um, oben ${lang.oben}`)
          }
        } finally {
          await befehl({ type: 'play' })
        }
      }
    ],
    [
      '1024 × 600, Schublade offen und angeheftet gemerkt: Sie schwebt, Stufe „mittel“ wie ohne Schublade',
      async () => {
        // Vor dem Schweben nahm sie 360 px: Arbeitsfläche 664 px breit, Stufe „schmal“
        await fenster(1024, 600, true)
        const m = await mass()
        assert.equal(m.fenster.w, 1024)
        assert.equal(await page.getByTestId('settings-drawer').getAttribute('data-pinned'), 'false')
        keinScrollen(m)
        assert.equal(m.stufe, 'mittel')
        // die Arbeitsfläche hat die ganze Breite, die Schublade liegt darüber
        const breite = await page
          .getByTestId('arbeitsflaeche')
          .evaluate((el) => el.getBoundingClientRect().width)
        assert.ok(breite >= 1023, `Arbeitsfläche nur ${breite} px breit`)
        await fenster(1024, 600)
      }
    ],
    [
      'Wechsel der Stufe baut die laufende Wiedergabe nicht neu auf (breit → mittel → schmal → breit)',
      async () => {
        await fenster(1366, 768)
        assert.ok(await markieren(), 'kein <video> in der Vorschau')
        for (const [w, h, offen] of [
          [1366, 768, true],
          // die Schublade wechselt von angeheftet zu schwebend, die Arbeitsfläche wird breiter
          [1024, 600, true],
          [700, 600, false],
          [1366, 768, false]
        ]) {
          await fenster(w, h, offen)
          assert.ok(await nochDa(), `nach ${w} × ${h} ist die Engine neu aufgebaut`)
        }
      }
    ],
    [
      `Bühne fest ${BUEHNE_BREITE} px breit bei 1280 und 1920 px (B24), die Vorschau lädt dabei nicht neu`,
      async () => {
        await fenster(1280, 800)
        assert.ok(await markieren(), 'kein <video> in der Vorschau')
        const falsch = []
        for (const [w, h, offen, erwartet] of [
          [1280, 800, false, 'breit'],
          [1920, 1080, false, 'breit'],
          [1920, 1080, true, 'breit'],
          [1366, 768, true, 'mittel'],
          [1024, 600, false, 'mittel'],
          [1280, 800, false, 'breit']
        ]) {
          await fenster(w, h, offen)
          const m = await mass()
          const b = feldBreite(m, 'feld-buehne')
          if (m.stufe !== erwartet || Math.abs(b - BUEHNE_BREITE) > 1)
            falsch.push(`${w} × ${h}${offen ? ' angeheftet' : ''}: Stufe ${m.stufe}, Bühne ${b} px`)
          assert.ok(await nochDa(), `nach ${w} × ${h} ist die Vorschau neu geladen`)
        }
        await fenster(1366, 768)
        assert.deepEqual(falsch, [], `Bühne nicht ${BUEHNE_BREITE} px breit`)
      }
    ],
    [
      'Bühne: Ton, Transport und Modi ganz im Feld, nichts überdeckt sich (1280, 1024 × 600, schmal bei 700, 588 und 540 px)',
      async () => {
        for (const [w, h] of [
          [1280, 800],
          [1024, 600],
          [700, 600],
          // B39: 588 px ist das schmalste Fenster, in dem eine Zeile passt (528 px innen) – wird
          // eine Gruppe breiter, fällt es hier auf. Bei 540 px lag der Ton über „Zurück“.
          [588, 600],
          [540, 600]
        ]) {
          await fenster(w, h)
          await nichtsUeberdeckt(`${w} × ${h}`)
        }
        await fenster(1366, 768)
      }
    ],
    [
      `Schmalerziehen mit angehefteter Schublade, 1200 → 1000 px in 10-px-Schritten: nie „schmal“, unter ${SCHWEBT_UNTER} px schwebt sie (B23)`,
      async () => {
        await fenster(1200, 768, true)
        const lade = page.getByTestId('settings-drawer')
        const falsch = []
        try {
          for (let w = 1200; w >= 1000; w -= 10) {
            await page.setViewportSize({ width: w, height: 768 })
            const angeheftet = String(w >= SCHWEBT_UNTER)
            // matchMedia und ResizeObserver ziehen ein Bild später nach
            await waitFor(
              async () => (await lade.getAttribute('data-pinned')) === angeheftet,
              2_000
            )
            await sleep(150)
            const m = await mass()
            const pinned = await lade.getAttribute('data-pinned')
            const breite = await page
              .getByTestId('arbeitsflaeche')
              .evaluate((el) => Math.round(el.getBoundingClientRect().width))
            if (m.stufe === 'schmal' || pinned !== angeheftet)
              falsch.push(
                `${w} px: Stufe ${m.stufe}, angeheftet ${pinned}, Arbeitsfläche ${breite} px`
              )
          }
        } finally {
          await fenster(1366, 768)
        }
        assert.deepEqual(falsch, [], 'beim Schmalerziehen')
      }
    ],
    [
      'Bühne: Restzeit groß, Tastenkürzel hinter dem ⓘ statt als Zeile',
      async () => {
        await fenster(1366, 768)
        assert.match(await buehne('restzeit'), /^−\d+:\d\d$/, 'Restzeit fehlt oder falsch')
        const tip = page.getByTestId('feld-buehne').getByRole('button', { name: 'Tastenkürzel' })
        assert.equal(await tip.count(), 1, 'kein ⓘ für die Tastenkürzel')
        const zeile = await page
          .getByTestId('feld-buehne')
          .getByText('Leertaste Play/Pause')
          .count()
        assert.equal(zeile, 0, 'Tastenkürzel stehen noch als Zeile in der Bühne')
      }
    ],
    [
      'Bühne: „Danach“ nennt den nächsten Titel, mit Loop „Eines“ den laufenden, am Ende „Ende“',
      async () => {
        const t = await titel()
        try {
          await befehl({ type: 'goto', index: 2 })
          assert.ok(
            await waitFor(async () => (await buehne('danach')) === `Danach: ${t[3]}`, 5_000),
            `Danach: „${await buehne('danach')}“, erwartet „${t[3]}“`
          )
          await befehl({ type: 'setLoop', loop: 'one' })
          assert.ok(
            await waitFor(async () => (await buehne('danach')) === `Danach: ${t[2]}`, 5_000),
            `Loop Eines: „${await buehne('danach')}“`
          )
          await befehl({ type: 'setLoop', loop: 'none' })
          await befehl({ type: 'goto', index: t.length - 1 })
          assert.ok(
            await waitFor(async () => (await buehne('danach')) === 'Danach: Ende', 5_000),
            `am Ende: „${await buehne('danach')}“`
          )
        } finally {
          await befehl({ type: 'setLoop', loop: 'all' })
          await befehl({ type: 'goto', index: 2 })
        }
      }
    ],
    [
      'Bühne: „Stumm“ steht da, solange stumm geschaltet ist (frisches Profil)',
      async () => {
        assert.equal(await buehne('ton'), 'Stumm')
        await page
          .getByTestId('feld-buehne')
          .getByRole('button', { name: 'Ton einschalten' })
          .click()
        assert.ok(
          await waitFor(async () => (await buehne('ton')) !== 'Stumm', 5_000),
          'bleibt Stumm'
        )
        await page.getByTestId('feld-buehne').getByRole('button', { name: 'Stummschalten' }).click()
        assert.ok(await waitFor(async () => (await buehne('ton')) === 'Stumm', 5_000))
      }
    ],
    [
      'Vorschau: Knopf „FPS“ in der Vorschau, erst beim Darüberfahren sichtbar, über dem Video',
      async () => {
        await fenster(1366, 768)
        const vorschau = page.getByTestId('vorschau')
        const knopf = vorschau.getByRole('button', { name: 'FPS' })
        const deckkraft = () =>
          knopf.evaluate((el) => getComputedStyle(el.parentElement).opacity, undefined, {
            timeout: 5_000
          })
        await page.mouse.move(5, 5)
        assert.ok(
          await waitFor(async () => (await deckkraft()) === '0', 2_000),
          'ohne Maus sichtbar'
        )
        await vorschau.hover()
        assert.ok(await waitFor(async () => (await deckkraft()) === '1', 2_000), 'erscheint nicht')
        // Die Video-Ebenen der Engine tragen z-index bis 10 – ein Knopf darunter wäre unsichtbar
        // und nicht klickbar; click() scheitert dann („intercepts pointer events“).
        await knopf.click({ timeout: 5_000 })
        assert.equal(await knopf.getAttribute('aria-pressed'), 'true')
        await knopf.click({ timeout: 5_000 })
        assert.equal(await knopf.getAttribute('aria-pressed'), 'false')
      }
    ],
    [
      'Übergang und Bild-Standzeit stehen in der Schublade („Wiedergabe“), nicht mehr in der Bühne',
      async () => {
        const feld = page.getByTestId('feld-buehne')
        assert.equal(
          await feld.getByText('Bild-Standzeit').count(),
          0,
          'Standzeit noch in der Bühne'
        )
        assert.equal(await feld.locator('select').count(), 0, 'Übergang noch in der Bühne')
        await fenster(1366, 768, true)
        const lade = page.getByTestId('settings-drawer')
        try {
          const bereich = lade.getByRole('button', { name: /^Wiedergabe/ })
          assert.equal(await bereich.count(), 1, 'kein Bereich „Wiedergabe“')
          assert.match((await bereich.textContent()) ?? '', /Schnitt · Bilder 10 s/)
          await lade.getByRole('combobox', { name: 'Übergang' }).selectOption('crossfade')
          assert.ok(
            await waitFor(
              async () =>
                (await page.evaluate(() => window.api.player.getState())).transition ===
                'crossfade',
              5_000
            ),
            'Übergang kommt nicht im main an'
          )
          assert.match((await bereich.textContent()) ?? '', /Überblenden 0,5 s · Bilder 10 s/)
        } finally {
          await befehl({ type: 'setTransition', transition: 'cut' })
          await fenster(1366, 768)
        }
      }
    ],
    [
      'Vorschau im Seitenverhältnis der Wand: 3840 × 1080 über die Schublade gestellt',
      async () => {
        await fenster(1366, 768, true)
        const lade = page.getByTestId('settings-drawer')
        const setze = async (name, wert) => {
          const f = lade.getByRole('textbox', { name, exact: true })
          await f.fill(String(wert))
          await f.press('Tab')
        }
        try {
          await setze('Breite', 3840)
          await setze('Höhe', 1080)
          await fenster(1366, 768)
          const verh = async () => {
            const v = (await mass()).vorschau
            return v ? v.right - v.left : 0
          }
          assert.ok(
            await waitFor(async () => {
              const m = await mass()
              const breite = m.vorschau.right - m.vorschau.left
              return breite / m.vorschau.height > 3.4 && breite / m.vorschau.height < 3.7
            }, 5_000),
            `Vorschau ${JSON.stringify((await mass()).vorschau)} (Breite ${await verh()})`
          )
          keinScrollen(await mass())
        } finally {
          await page.evaluate(
            (w) => window.api.setSettings({ player: { wallWidth: w.width, wallHeight: w.height } }),
            WAND
          )
          await playerNeu()
          await fenster(1366, 768)
        }
      }
    ],
    [
      '1024 × 600: Playlist und Bibliothek scrollen in sich',
      async () => {
        await fenster(1024, 600)
        const m = await mass()
        assert.ok(m.liste && m.liste.sh > m.liste.ch, `Playlist: ${JSON.stringify(m.liste)}`)
        assert.ok(
          m.bibliothek && m.bibliothek.sh > m.bibliothek.ch,
          `Bibliothek: ${JSON.stringify(m.bibliothek)}`
        )
      }
    ],
    [
      '1920 × 1080: Die Vorschau nimmt höchstens 60 % der Höhe',
      async () => {
        await fenster(1920, 1080)
        const m = await mass()
        assert.ok(m.vorschau && m.main, 'Vorschau oder Arbeitsfläche fehlt')
        assert.ok(
          m.vorschau.height <= 0.6 * m.main.ch,
          `Vorschau ${m.vorschau.height} px von ${m.main.ch} px`
        )
      }
    ],
    [
      '700 × 600: eine Spalte, die Arbeitsfläche scrollt, Bühne vor Playlist vor Bibliothek',
      async () => {
        await fenster(700, 600)
        const m = await mass()
        assert.equal(m.stufe, 'schmal')
        const scrollt = [m.arbeitsflaeche, m.main].some((s) => s && s.sh > s.ch + 1)
        assert.ok(scrollt, `nichts scrollt: ${JSON.stringify({ a: m.arbeitsflaeche, m: m.main })}`)
        const top = (name) => m.felder.find((f) => f.name === name)?.rect.top
        assert.ok(top('feld-buehne') < top('feld-playlist'), 'Bühne steht nicht vor der Playlist')
        assert.ok(
          top('feld-playlist') < top('feld-bibliothek'),
          'Playlist steht nicht vor der Bibliothek'
        )
      }
    ],
    [
      'Vorschau ausgeblendet: links die Playlist über die volle Höhe, rechts die Knöpfe über der Bibliothek – in keinem Fenster ist die Playlist niedriger als mit der Vorschau, nichts scrollt, nichts überdeckt sich (B25)',
      async () => {
        const hoehe = (m, id) => m.felder.find((f) => f.name === id).rect.height
        const mit = []
        for (const [w, h, offen] of FENSTER) {
          await fenster(w, h, offen)
          mit.push(await mass())
        }
        await vorschauZeigen(false)
        try {
          for (const [i, [w, h, offen, erwartet]] of FENSTER.entries()) {
            const name = `${w} × ${h}${offen ? ' angeheftet' : ''}`
            await fenster(w, h, offen)
            const m = await mass()
            keinScrollen(m)
            allesImBild(m, false)
            await nichtsUeberdeckt(name)
            assert.equal(m.stufe, erwartet, name)
            const [buehne, bib, liste] = ['feld-buehne', 'feld-bibliothek', 'feld-playlist'].map(
              (id) => m.felder.find((f) => f.name === id).rect
            )
            const lage = `${name}: ${JSON.stringify({ buehne, bib, liste })}`
            const gleich = (x, y) => Math.abs(x - y) <= 1
            assert.ok(liste.right < buehne.left && buehne.bottom < bib.top, lage)
            assert.ok(gleich(liste.top, buehne.top) && gleich(liste.bottom, bib.bottom), lage)
            assert.ok(gleich(buehne.left, bib.left) && gleich(buehne.right, bib.right), lage)
            assert.ok(feldBreite(m, 'feld-buehne') >= BUEHNE_BREITE, lage)
            // die Listen gegen denselben Platz mit Vorschau: In mittel gewinnen beide
            for (const [id, faktor] of [
              ['feld-playlist', 1.3],
              ['feld-bibliothek', 1]
            ]) {
              const [vorher, nachher] = [hoehe(mit[i], id), hoehe(m, id)]
              const text = `${name}, ${id}: ${vorher} → ${nachher} px`
              if (erwartet === 'mittel') assert.ok(nachher > vorher * faktor, text)
              else if (id === 'feld-playlist') assert.ok(gleich(vorher, nachher), text)
            }
          }
          // schmaler, bis in die eine Spalte; angeheftet bei 1120 px ist „mittel“ am schmalsten. 700
          // hoch: Bei 600 bräche mit einer breiteren Schrift eine Leiste um, und die Stufe wechselte
          for (const [w, offen] of [[SCHWEBT_UNTER, true], [860], [700], [588], [540]]) {
            await fenster(w, 700, offen)
            assert.equal((await mass()).stufe, w >= 760 ? 'mittel' : 'schmal')
            await nichtsUeberdeckt(`${w} × 700`)
          }
        } finally {
          await fenster(1366, 768)
          await vorschauZeigen(true)
        }
      }
    ],
    [
      'Vorschau aus- und einblenden: Das Video lädt nicht neu, der laufende Eintrag bleibt in der Liste zu sehen; ausgeblendet bleibt sie auch beim nächsten Öffnen (B25)',
      async () => {
        // Angeheftet: Ohne die Vorschau passen alle Einträge in die Liste, mit ihr rund neun. Nicht
        // bei 1024 px – dort bricht die Leiste oben mit einem langen Titel um, und die Liste wird
        // mitten im Schritt eine Zeile niedriger
        await fenster(1366, 768, true)
        const unten = (await titel()).length - 1
        try {
          await vorschauZeigen(false)
          await page.mouse.move(1, 1)
          // Gewechselt wird ausgeblendet – war der Titel vorher schon dran, holt Chromium die alte
          // Scroll-Lage selbst zurück, und der Schritt prüfte nichts
          await befehl({ type: 'goto', index: 0 })
          assert.ok(await waitFor(() => sichtbar(0), 5_000), 'Vorbedingung: Liste oben')
          await befehl({ type: 'goto', index: unten })
          await befehl({ type: 'pause' })
          assert.ok(await waitFor(() => sichtbar(unten), 5_000), 'Vorbedingung: Zeile im Bild')
          assert.equal((await zeileInListe(unten)).scrollTop, 0, 'Vorbedingung: Liste oben')
          assert.ok(await waitFor(markieren, 5_000), 'kein <video> in der Vorschau')
          await vorschauZeigen(true)
          assert.ok(await nochDa(), 'beim Einblenden neu geladen')
          assert.ok(
            await waitFor(() => sichtbar(unten), 5_000),
            `unter dem Rand: ${JSON.stringify(await zeileInListe(unten))}`
          )
          await vorschauZeigen(false)
          assert.ok(await nochDa(), 'beim Ausblenden neu geladen')
          await playerNeu()
          assert.equal((await mass()).vorschau.height, 0, 'wieder eingeblendet')
        } finally {
          await schublade(false, 1366)
          await vorschauZeigen(true)
          await befehl({ type: 'goto', index: 2 })
          await befehl({ type: 'play' })
        }
      }
    ],
    [
      'Vorschau ausblenden mit einem Doppelklick: Unter dem Zeiger liegt danach ein Medium der Bibliothek, der zweite Klick nimmt es nicht in die Playlist (B25)',
      async () => {
        await fenster(1366, 768)
        const vorher = await titel()
        const knopf = await page.getByRole('button', { name: 'Vorschau ausblenden' }).boundingBox()
        const stelle = [knopf.x + knopf.width / 2, knopf.y + knopf.height / 2]
        try {
          await schildBleibt(() => page.mouse.dblclick(...stelle, { delay: 30 }))
          await page.getByRole('button', { name: 'Vorschau einblenden' }).waitFor()
          await page.getByTestId('schild').waitFor({ state: 'detached' })
          const feld = await page.evaluate(
            ([x, y]) =>
              document.elementFromPoint(x, y).closest('[draggable="true"], [data-pane]').draggable,
            stelle
          )
          assert.ok(feld, 'Vorbedingung: Dort liegt kein Medium')
          await sleep(300)
          assert.deepEqual(await titel(), vorher)
        } finally {
          await vorschauZeigen(true)
        }
      }
    ],
    [
      'Ruhebild bei leerer Playlist: mit ausgeblendeter Vorschau geöffnet, dann eingeblendet, ist es gezeichnet, und mit einer anderen Wand nicht verzerrt (B25)',
      async () => {
        await fenster(1366, 768)
        // Farben quer durch die Balken; Seitenverhältnis der Zeichenfläche gegen das auf dem Schirm
        const ruhebild = () =>
          page.evaluate(() => {
            const c = document.querySelector('[data-testid="vorschau"] canvas')
            if (!c?.clientWidth) return null
            const zeile = c
              .getContext('2d')
              .getImageData(0, Math.floor(c.height / 4), c.width, 1).data
            const farben = new Set()
            for (let i = 0; i < zeile.length; i += 4) farben.add(zeile.slice(i, i + 3).join())
            const [gemalt, gezeigt] = [c.width / c.height, c.clientWidth / c.clientHeight]
            return { farben: farben.size, gemalt, gezeigt }
          })
        const steht = async (was, breiter = 0) => {
          const gut = async () => {
            const r = await ruhebild()
            return (
              !!r &&
              r.farben >= 7 &&
              r.gezeigt > breiter &&
              Math.abs(r.gemalt / r.gezeigt - 1) < 0.02
            )
          }
          assert.ok(await waitFor(gut, 5_000), `${was}: ${JSON.stringify(await ruhebild())}`)
        }
        try {
          await befehl({ type: 'setIdlePattern', pattern: 'bars-smpte' })
          await befehl({ type: 'clear' })
          await steht('Vorbedingung')
          await vorschauZeigen(false)
          await playerNeu()
          await vorschauZeigen(true)
          await steht('eingeblendet')
          await fenster(1366, 768, true)
          const lade = page.getByTestId('settings-drawer')
          await lade.getByRole('textbox', { name: 'Breite', exact: true }).fill('3840')
          await page.keyboard.press('Tab')
          await steht('Wand 3840 breit', 2.5)
        } finally {
          await befehl({ type: 'setIdlePattern', pattern: 'off' })
          await page.evaluate(
            (w) => window.api.setSettings({ player: { wallWidth: w.width, wallHeight: w.height } }),
            WAND
          )
          await playerNeu()
          await vorschauZeigen(true)
          await playlistWieVorher()
          await fenster(1366, 768)
        }
      }
    ],
    [
      'Playlist: Der laufende Eintrag bleibt sichtbar – „goto“ auf den letzten, dann auf den ersten',
      async () => {
        await fenster(1024, 600)
        const letzter = (await titel()).length - 1
        // Die Maus weg von der Liste: Solange sie darüber ist, rückt die Liste nicht nach
        await page.mouse.move(1, 1)
        try {
          await befehl({ type: 'goto', index: 0 })
          assert.ok(
            await waitFor(() => sichtbar(0), 5_000),
            `erster Eintrag nicht sichtbar: ${JSON.stringify(await zeileInListe(0))}`
          )
          // Vorbedingung: Der letzte liegt unter dem Rand der Liste – sonst prüfte der Schritt nichts
          const vorher = await zeileInListe(letzter)
          assert.ok(vorher && !vorher.sichtbar, `Liste scrollt nicht: ${JSON.stringify(vorher)}`)
          await befehl({ type: 'goto', index: letzter })
          assert.ok(
            await waitFor(() => sichtbar(letzter), 5_000),
            `Zeile ${letzter + 1} liegt nicht im sichtbaren Teil der Liste: ${JSON.stringify(await zeileInListe(letzter))}`
          )
          // Maus über der Liste: Nichts rückt unter dem Zeiger weg (ein Klick auf ✕ träfe sonst
          // einen anderen Eintrag); geht sie, holt die Liste es nach
          const l = await page.getByTestId('playlist-liste').boundingBox()
          const mitte = [l.x + l.width / 2, l.y + l.height / 2]
          await page.mouse.move(mitte[0], mitte[1], { steps: 3 })
          await befehl({ type: 'goto', index: 0 })
          await sleep(800)
          assert.ok(
            !(await sichtbar(0)),
            `die Liste ist unter der Maus nachgerückt: ${JSON.stringify(await zeileInListe(0))}`
          )
          await page.mouse.move(1, 1, { steps: 3 })
          assert.ok(
            await waitFor(() => sichtbar(0), 5_000),
            `nach dem Verlassen nicht nachgeholt: ${JSON.stringify(await zeileInListe(0))}`
          )
          // Bleibt die Maus still über der Liste liegen (in der Show üblich), rückt sie nach drei
          // Sekunden trotzdem nach – sonst folgte sie nie mehr
          await page.mouse.move(mitte[0], mitte[1], { steps: 3 })
          await befehl({ type: 'goto', index: letzter })
          // angehalten: Der letzte Clip ist 3 s lang – endete er, folgte die Liste zu Recht dem
          // nächsten Eintrag
          await befehl({ type: 'pause' })
          await sleep(800)
          assert.ok(!(await sichtbar(letzter)), 'schon nach 0,8 s unter der Maus nachgerückt')
          assert.ok(
            await waitFor(() => sichtbar(letzter), 5_000),
            `mit ruhender Maus nicht nachgerückt: ${JSON.stringify(await zeileInListe(letzter))}`
          )
        } finally {
          await page.mouse.move(1, 1)
          await befehl({ type: 'goto', index: 2 })
        }
      }
    ],
    [
      'Playlist: Geht die Schublade auf, wird die Liste niedriger – der laufende Eintrag bleibt sichtbar (1366 × 768, B25)',
      async () => {
        await fenster(1366, 768)
        const letzter = (await titel()).length - 1
        const gescrollt = () =>
          page.getByTestId('playlist-liste').evaluate((l) => Math.round(l.scrollTop))
        await page.mouse.move(1, 1)
        try {
          await befehl({ type: 'goto', index: letzter })
          await befehl({ type: 'pause' }) // endete der kurze Clip, liefe der nächste
          assert.ok(await waitFor(() => sichtbar(letzter), 5_000), 'letzter Eintrag nicht sichtbar')
          assert.equal(await gescrollt(), 0, 'Vorbedingung: Alle Einträge passen in die Liste')
          await fenster(1366, 768, true)
          assert.ok(
            await sichtbar(letzter),
            `unter dem Rand der Liste: ${JSON.stringify(await zeileInListe(letzter))}`
          )
          assert.ok((await gescrollt()) > 0, 'die Liste ist nicht niedriger geworden')
        } finally {
          await schublade(false, 1366)
          await befehl({ type: 'goto', index: 2 })
        }
      }
    ],
    [
      'Playlist, Stufe „schmal“: Nur die Liste scrollt zum laufenden Eintrag, die Bühne bleibt stehen',
      async () => {
        await fenster(700, 600)
        const letzter = (await titel()).length - 1
        const BEREICHE = ['arbeitsflaeche', 'tool-main', 'tool-content']
        const oben = () =>
          page.evaluate(
            (ids) =>
              ids.map((id) => document.querySelector(`[data-testid="${id}"]`)?.scrollTop ?? -1),
            BEREICHE
          )
        await page.mouse.move(1, 1)
        try {
          await page.evaluate((ids) => {
            for (const id of ids) document.querySelector(`[data-testid="${id}"]`).scrollTop = 0
          }, BEREICHE)
          await befehl({ type: 'goto', index: 0 })
          assert.ok(await waitFor(() => sichtbar(0), 5_000), 'erster Eintrag nicht sichtbar')
          const vorher = await zeileInListe(letzter)
          assert.ok(vorher && !vorher.sichtbar, `Liste scrollt nicht: ${JSON.stringify(vorher)}`)
          await befehl({ type: 'goto', index: letzter })
          assert.ok(
            await waitFor(() => sichtbar(letzter), 5_000),
            `Zeile ${letzter + 1} liegt nicht im sichtbaren Teil der Liste: ${JSON.stringify(await zeileInListe(letzter))}`
          )
          // scrollIntoView rückte auch die Arbeitsfläche nach – Vorschau und Transport wanderten
          // bei jedem Titelwechsel aus dem Bild
          assert.deepEqual(await oben(), [0, 0, 0], 'die Arbeitsfläche ist mitgescrollt')
        } finally {
          await befehl({ type: 'goto', index: 2 })
        }
      }
    ],
    [
      'Playlist: jede Zeile mit Griff und Miniatur 40 × 22 px, ohne Griff nicht ziehbar, der laufende Eintrag markiert',
      async () => {
        await fenster(1366, 768)
        await befehl({ type: 'goto', index: 2 })
        const liste = (await stand()).playlist
        assert.ok(liste[0].thumbUrl, 'Vorbedingung: das erste Medium hat eine Miniatur')
        assert.ok(
          await waitFor(async () => (await griff(0).count()) === 1, 5_000),
          'kein Griff an der ersten Zeile'
        )
        assert.equal(await griff(liste.length - 1).count(), 1, 'nicht jede Zeile hat einen Griff')
        const bild = await zeilen().first().locator('img').boundingBox({ timeout: 5_000 })
        assert.ok(
          bild && Math.abs(bild.width - 40) <= 0.5 && Math.abs(bild.height - 22) <= 0.5,
          `Miniatur ${JSON.stringify(bild)}`
        )
        assert.notEqual(
          await zeilen().first().getAttribute('draggable'),
          'true',
          'Zeile ist ohne Griff ziehbar'
        )
        assert.ok(
          await waitFor(
            async () => (await zeilen().nth(2).getAttribute('aria-current')) === 'true',
            5_000
          ),
          'laufender Eintrag nicht markiert'
        )
        assert.equal(await page.locator(`${ZEILEN}[aria-current="true"]`).count(), 1)
      }
    ],
    [
      'Playlist: „Danach“ steht am nächsten Eintrag – bei Zufall am gewürfelten, mit Loop „Eines“ am laufenden, am Ende an keinem',
      async () => {
        const n = (await titel()).length
        const marke = async (soll, wann) => {
          const passt = async () => JSON.stringify(await danachZeilen()) === JSON.stringify(soll)
          assert.ok(
            await waitFor(passt, 5_000),
            `${wann}: Marke an ${JSON.stringify(await danachZeilen())}, erwartet ${JSON.stringify(soll)}`
          )
        }
        try {
          // angehalten: Ein kurzer Clip rückte sonst mitten im Schritt weiter
          await befehl({ type: 'goto', index: 2 })
          await befehl({ type: 'pause' })
          await marke([3], 'Eintrag 3 läuft')
          await befehl({ type: 'setShuffle', shuffle: true })
          const wurf = (await stand()).shuffleNext
          assert.ok(wurf >= 0 && wurf !== 2, `shuffleNext ${wurf}`)
          await marke([wurf], 'Zufall')
          await befehl({ type: 'setShuffle', shuffle: false })
          await befehl({ type: 'setLoop', loop: 'one' })
          await marke([2], 'Loop Eines')
          await befehl({ type: 'setLoop', loop: 'none' })
          await befehl({ type: 'goto', index: n - 1 })
          await befehl({ type: 'pause' })
          await marke([], 'am Ende ohne Loop')
        } finally {
          await befehl({ type: 'setShuffle', shuffle: false })
          await befehl({ type: 'setLoop', loop: 'all' })
          await befehl({ type: 'goto', index: 2 })
        }
      }
    ],
    [
      'Playlist umsortieren, während es läuft: am Griff ziehen, dann mit den Pfeil-Knöpfen – die Wiedergabe läuft durch',
      async () => {
        await fenster(1366, 768)
        const ids = async () => (await stand()).playlist.map((m) => m.id)
        const reihenfolge = async (soll, wann) =>
          assert.ok(
            await waitFor(async () => JSON.stringify(await ids()) === JSON.stringify(soll), 5_000),
            `${wann}: ${JSON.stringify(await titel())}`
          )
        /** Der längste Clip läuft (12 s – genug Zeit zum Ziehen); liefert, woran „läuft durch“ hängt */
        const starte = async () => {
          const liste = (await stand()).playlist
          const lang = liste.reduce(
            (b, m, i) => ((m.durationSec ?? 0) > (liste[b].durationSec ?? 0) ? i : b),
            0
          )
          await befehl({ type: 'goto', index: lang })
          const id = liste[lang].id
          assert.ok(
            await waitFor(async () => {
              const v = await vorschauVideo(id)
              return v && !v.pausiert && v.zeit > 0.2
            }, 10_000),
            `Clip läuft nicht an: ${JSON.stringify(await vorschauVideo(id))}`
          )
          return { id, seekSeq: (await stand()).seekSeq, zeit: (await vorschauVideo(id)).zeit }
        }
        /** Dasselbe Medium läuft weiter: nicht neu geladen (seekSeq), nicht angehalten, Zeit läuft */
        const laeuftDurch = async (vor, wann) => {
          const s = await stand()
          assert.equal(s.playlist[s.index]?.id, vor.id, `${wann}: ein anderes Medium läuft`)
          assert.equal(s.playing, true, `${wann}: angehalten`)
          assert.equal(s.seekSeq, vor.seekSeq, `${wann}: Medium neu gestartet`)
          const v = await vorschauVideo(vor.id)
          assert.ok(v && !v.pausiert && v.zeit > vor.zeit, `${wann}: ${JSON.stringify(v)}`)
        }
        try {
          // 1. Ziehen: den letzten Eintrag am Griff vor den ersten
          let vor = await starte()
          let alt = await ids()
          const n = alt.length
          await ziehe(griff(n - 1), zeilen().first())
          await reihenfolge([alt[n - 1], ...alt.slice(0, n - 1)], 'nach dem Ziehen')
          await laeuftDurch(vor, 'nach dem Ziehen')
          assert.notEqual(
            await zeilen().first().getAttribute('draggable'),
            'true',
            'Zeile bleibt nach dem Ziehen ziehbar'
          )

          // 2. Tastatur: „nach unten“ zweimal mit Enter – der Fokus bleibt am Knopf der Zeile
          vor = await starte()
          alt = await ids()
          const runter = (i) => zeilen().nth(i).getByRole('button', { name: 'Eintrag nach unten' })
          // Breite der beiden Pfeile (unsichtbar ist ihr Rahmen 1 px breit, sr-only)
          const pfeile = (i) =>
            runter(i).evaluate((el) => el.parentElement.getBoundingClientRect().width, undefined, {
              timeout: 5_000
            })
          assert.ok(
            (await pfeile(0)) <= 1,
            `Pfeile ohne Tastaturfokus sichtbar: ${await pfeile(0)}`
          )
          await runter(0).focus({ timeout: 5_000 })
          await page.keyboard.press('Enter')
          await reihenfolge([alt[1], alt[0], ...alt.slice(2)], 'einmal nach unten')
          assert.ok(
            await waitFor(() => runter(1).evaluate((el) => el === document.activeElement), 5_000),
            'der Fokus ist nach dem Verschieben nicht mehr am Knopf'
          )
          // mit der Tastatur erreicht, sind die Pfeile zu sehen
          assert.ok((await pfeile(1)) > 30, `Pfeile mit Tastaturfokus ${await pfeile(1)} px breit`)
          await page.keyboard.press('Enter')
          await reihenfolge([alt[1], alt[2], alt[0], ...alt.slice(3)], 'zweimal nach unten')
          await laeuftDurch(vor, 'nach den Pfeil-Knöpfen')
        } finally {
          await playlistWieVorher()
        }
      }
    ],
    [
      'Playlist: Doppelklick auf das ✕ (80 ms) entfernt einen Titel, nicht zwei – es geht genau einen weiter; ein Klick nach 0,4 s entfernt den nächsten',
      async () => {
        await fenster(1366, 768)
        try {
          // Der laufende Titel wird entfernt: Zählte der zweite Klick, spränge die Ausgabe gleich
          // noch einmal weiter. Angehalten, sonst rückte ein kurzer Clip von selbst weiter
          await befehl({ type: 'goto', index: 0 })
          await befehl({ type: 'pause' })
          await sleep(400)
          const alt = await titel()
          const { seekSeq } = await stand()
          const nach = (weg) => ({
            titel: alt.slice(weg),
            laeuft: alt[weg],
            seekSeq: seekSeq + weg
          })

          const zweiter = await klickSobaldNeu({ rows: alt.length - 1, abstand: 80 })
          // sonst prüfte der Schritt nichts: Dort liegt jetzt das ✕ des nächsten Titels
          assert.equal(zweiter, alt[1])
          assert.deepEqual(await nachDemEntfernen(alt.length - 1), nach(1), 'nach dem Doppelklick')

          await zeilen()
            .first()
            .getByRole('button', { name: 'Entfernen' })
            .click({ timeout: 5_000 })
          assert.deepEqual(await nachDemEntfernen(alt.length - 2), nach(2))
        } finally {
          await playlistWieVorher()
        }
      }
    ],
    [
      'Playlist: Rückt die Liste von selbst nach (am Handy entfernt), nimmt das ✕ kurz nichts an, auch bei zweimal demselben Titel; ein neuer Stand mit derselben Liste sperrt es nicht',
      async () => {
        await fenster(1366, 768)
        const [a, b, c] = (await stand()).playlist.map((m) => m.id)
        try {
          // Zweimal derselbe Titel vorn: Die erste Zeile sieht nach dem Entfernen aus wie vorher
          await befehl({ type: 'replace', mediaIds: [a, a, b, c] })
          await befehl({ type: 'goto', index: 3 })
          await befehl({ type: 'pause' })
          assert.ok(await waitFor(async () => (await zeilen().count()) === 4, 5_000))
          await sleep(400)
          const alt = await titel()

          const gesperrt = await klickSobaldNeu({ cmd: { type: 'remove', index: 0 }, rows: 3 })
          assert.equal(gesperrt, alt[1])
          assert.deepEqual((await nachDemEntfernen(3)).titel, alt.slice(1))

          // Loop „Eines“ setzt die Marke „Danach“ um und lässt die Reihenfolge, wie sie ist
          const frei = await klickSobaldNeu({ cmd: { type: 'setLoop', loop: 'one' }, rows: 3 })
          assert.equal(frei, alt[1])
          assert.deepEqual((await nachDemEntfernen(2)).titel, alt.slice(2))
        } finally {
          await befehl({ type: 'setLoop', loop: 'all' })
          await playlistWieVorher()
        }
      }
    ],
    [
      'Playlist: Medium aus der Bibliothek auf eine Zeile ziehen fügt es einmal ein, davor; auf die freie Fläche ans Ende; in die leere Liste',
      async () => {
        await fenster(1366, 768)
        const kachel = (i) =>
          page.getByTestId('feld-bibliothek').locator('[draggable="true"]').nth(i)
        const lib = (await page.evaluate(() => window.api.player.libraryList())).map((m) => m.id)
        const ids = async () => (await stand()).playlist.map((m) => m.id)
        const reihenfolge = async (soll, wann) =>
          assert.ok(
            await waitFor(async () => JSON.stringify(await ids()) === JSON.stringify(soll), 5_000),
            `${wann}: ${(await ids()).length} Einträge, erwartet ${soll.length} – ${JSON.stringify(await titel())}`
          )
        const freieFlaeche = async () => {
          const l = await page.getByTestId('playlist-liste').boundingBox()
          return [l.x + l.width / 2, l.y + l.height - 24]
        }
        try {
          const alt = await ids()
          await ziehe(kachel(0), zeilen().nth(1))
          await reihenfolge([alt[0], lib[0], ...alt.slice(1)], 'auf die zweite Zeile')

          await befehl({ type: 'replace', mediaIds: [lib[0], lib[1]] })
          assert.ok(await waitFor(async () => (await zeilen().count()) === 2, 5_000))
          await zieheZu(kachel(2), ...(await freieFlaeche()))
          await reihenfolge([lib[0], lib[1], lib[2]], 'auf die freie Fläche')

          await befehl({ type: 'clear' })
          assert.ok(await waitFor(async () => (await zeilen().count()) === 0, 5_000))
          await zieheZu(kachel(3), ...(await freieFlaeche()))
          await reihenfolge([lib[3]], 'in die leere Liste')
        } finally {
          await playlistWieVorher()
        }
      }
    ],
    [
      'Playlist: „Speichern“ steht im Kopf – Name und Enter speichern, Esc verwirft',
      async () => {
        await fenster(1366, 768)
        const gespeichert = async () =>
          (await page.evaluate(() => window.api.getSettings())).player.savedPlaylists
        const feld = page.getByTestId('feld-playlist')
        const speichern = kopf().getByRole('button', { name: 'Speichern', exact: true })
        const name = kopf().getByRole('textbox', { name: 'Name der Playlist' })
        const n = (await titel()).length
        try {
          await speichern.click({ timeout: 5_000 })
          await name.fill('P4 Probe')
          await name.press('Enter')
          assert.ok(
            await waitFor(
              async () =>
                (await gespeichert()).some((p) => p.name === 'P4 Probe' && p.mediaIds.length === n),
              5_000
            ),
            JSON.stringify((await gespeichert()).map((p) => [p.name, p.mediaIds.length]))
          )
          await feld
            .getByRole('button', { name: 'Playlist „P4 Probe“ löschen' })
            .waitFor({ timeout: 5_000 })
          await speichern.click({ timeout: 5_000 })
          await name.fill('Verworfen')
          await name.press('Escape')
          await speichern.waitFor({ timeout: 5_000 })
          assert.ok(!(await gespeichert()).some((p) => p.name === 'Verworfen'), 'Esc speichert')
        } finally {
          await stubConfirm(app, true)
          const weg = feld.getByRole('button', { name: 'Playlist „P4 Probe“ löschen' })
          if (await weg.count()) await weg.click()
          await waitFor(
            async () => !(await gespeichert()).some((p) => p.name === 'P4 Probe'),
            5_000
          )
        }
      }
    ],
    [
      'Gespeicherte Playlists: Ein Klick auf den Reiter zeigt sie nur – auf der Wand läuft alles ohne Sprung weiter, auch aus der Pause startet nichts (B64)',
      () =>
        mitZweiPlaylists(async ({ einlass, gala, wand }) => {
          await zeigtListe(einlass, 'anfangs')
          await zeigtZeile('Auf der Wand: Einlass')
          for (const [spielt, zeile] of [
            [true, 'Nicht auf der Wand. Es läuft: Einlass'],
            [false, 'Nicht auf der Wand. Angehalten: Einlass']
          ]) {
            await befehl({ type: spielt ? 'play' : 'pause' })
            const vorher = await wand()
            assert.deepEqual([vorher.name, vorher.platz, vorher.spielt], ['Einlass', 1, spielt])
            await reiter('Gala').click({ timeout: 5_000 })
            await zeigtListe(gala, 'Gala angesehen')
            await zeigtZeile(zeile)
            assert.equal(await reiter('Gala').getAttribute('aria-pressed'), 'true')
            // ▶ bleibt am laufenden, in der angesehenen ist nichts markiert
            assert.equal(await reiter('Einlass').getByLabel('Auf der Wand').count(), 1)
            assert.equal(await reiter('Gala').getByLabel('Auf der Wand').count(), 0)
            assert.equal(await page.locator(`${ZEILEN}[aria-current="true"]`).count(), 0)
            await sleep(400)
            assert.deepEqual(await wand(), vorher, 'auf der Wand hat sich etwas geändert')
            await reiter('Einlass').click({ timeout: 5_000 })
            await zeigtListe(einlass, 'zurück')
            assert.deepEqual(await wand(), vorher)
          }
        })
    ],
    [
      'Gespeicherte Playlists: „Starten“ bringt die angesehene auf die Wand, auch mit einem Doppelklick nur einmal; ein Klick auf einen Titel startet ab dort (B64)',
      () =>
        mitZweiPlaylists(async ({ einlass, gala, wand }) => {
          const laeuft = async (name, platz) => {
            await waitFor(async () => (await wand()).name === name, 5_000)
            await sleep(400)
            const w = await wand()
            assert.deepEqual([w.name, w.platz, w.spielt], [name, platz, true])
            return w
          }
          const vorher = await wand()
          await reiter('Gala').click({ timeout: 5_000 })
          await startKnopf().dblclick({ timeout: 5_000 })
          const danach = await laeuft('Gala', 0)
          assert.equal(danach.sprung, vorher.sprung + 1, 'mehr als ein Start')
          assert.deepEqual(danach.titel, gala)
          await zeigtZeile('Auf der Wand: Gala')
          assert.equal(await startKnopf().count(), 0)

          await reiter('Einlass').click({ timeout: 5_000 })
          await zeigtListe(einlass)
          await zeilen().nth(2).getByText(einlass[2]).click({ timeout: 5_000 })
          await laeuft('Einlass', 2)

          // Von hier an folgt das Feld der Wand: Startet das Handy eine andere, zeigt es sie
          const ids = (await bibliothek()).filter((m) => gala.includes(m.title)).map((m) => m.id)
          await befehl({ type: 'replace', mediaIds: ids, name: 'Gala' })
          await zeigtListe(gala, 'vom Handy gestartet')
        })
    ],
    [
      'Gespeicherte Playlists: Läuft nichts, startet Play die angesehene; ist die laufende offen, kommt ein Medium aus der Bibliothek auf die Wand (B64)',
      () =>
        mitZweiPlaylists(async ({ gala, wand }) => {
          await befehl({ type: 'clear' })
          await reiter('Gala').click({ timeout: 5_000 })
          await zeigtListe(gala)
          await zeigtZeile('Nicht auf der Wand. Es läuft nichts')
          await page
            .getByTestId('feld-buehne')
            .getByRole('button', { name: 'Play', exact: true })
            .click({ timeout: 5_000 })
          await waitFor(async () => (await wand()).name === 'Gala', 5_000)
          assert.deepEqual((await wand()).titel, gala)

          // Das Fenster zeichnet den Stand des main erst danach: Bis dahin gilt die Bibliothek der Gala
          await page.getByTestId('bibliothek-ziel').waitFor({ state: 'detached', timeout: 5_000 })
          const neu = (await bibliothek())[0].title
          await medien().first().dblclick({ timeout: 5_000 })
          await zeigtListe([...gala, neu], 'nach dem Doppelklick in der Bibliothek')
          assert.deepEqual((await wand()).titel, [...gala, neu])
          await zeigtZeile('Auf der Wand: Gala · geändert')
        })
    ],
    [
      'Gespeicherte Playlists: Eine, die nicht läuft, umbauen – sortieren, ✕, Doppelklick und Ziehen aus der Bibliothek: sofort gespeichert, die Wand läuft ohne Sprung weiter, danach startet sie so (B64)',
      () =>
        mitZweiPlaylists(async ({ einlass, gala, wand }) => {
          const [a, b, c] = gala
          const lib = (await bibliothek()).map((m) => m.title)
          const vorher = await wand()
          await reiter('Gala').click({ timeout: 5_000 })
          await zeigtListe(gala)
          assert.equal(await page.getByTestId('bibliothek-ziel').innerText(), 'Kommt in „Gala“')
          const steht = async (soll, wann) => {
            await zeigtListe(soll, wann)
            assert.deepEqual(await gespeicherteTitel('Gala'), soll, `${wann}: nicht gespeichert`)
            assert.deepEqual(await wand(), vorher, `${wann}: auf der Wand hat sich etwas geändert`)
          }
          await zeilen().first().getByRole('button', { name: 'Nach unten' }).focus()
          await page.keyboard.press('Enter')
          await steht([b, a, c], 'umsortiert')
          await sleep(400) // so lange nimmt ✕ nach einer neuen Reihenfolge nichts an
          await zeilen().nth(1).getByRole('button', { name: 'Entfernen' }).dblclick()
          await steht([b, c], 'entfernt, auch mit einem Doppelklick nur eines')
          await medien().first().dblclick({ timeout: 5_000 })
          await steht([b, c, lib[0]], 'Doppelklick in der Bibliothek')
          await medien().nth(1).dragTo(zeilen().nth(1), { timeout: 5_000 })
          await steht([b, lib[1], c, lib[0]], 'hineingezogen')

          await reiter('Einlass').click({ timeout: 5_000 })
          await zeigtListe(einlass, 'die laufende')
          assert.equal(await page.getByTestId('bibliothek-ziel').count(), 0)
          await reiter('Gala').click({ timeout: 5_000 })
          await startKnopf().click({ timeout: 5_000 })
          await waitFor(async () => (await wand()).name === 'Gala', 5_000)
          assert.deepEqual((await wand()).titel, [b, lib[1], c, lib[0]])
          await zeigtZeile('Auf der Wand: Gala')
        })
    ],
    [
      'Gespeicherte Playlists: „+ Neu“ legt eine leere an und zeigt sie, umbenennen und leeren gehen im Menü – die Wand läuft weiter, vergebene Namen gehen nicht (B64)',
      () =>
        mitZweiPlaylists(async ({ einlass, wand }) => {
          const vorher = await wand()
          const feld = page.getByTestId('feld-playlist')
          const name = feld.getByRole('textbox', { name: 'Name der Playlist' })
          const menue = async (eintrag) => {
            await feld.getByRole('button', { name: 'Mehr zur Playlist' }).click()
            await page.getByRole('menuitem', { name: eintrag }).click({ timeout: 5_000 })
          }
          await feld.getByRole('button', { name: 'Neue Playlist', exact: true }).click()
          assert.equal(await name.inputValue(), 'Neue Playlist')
          await name.fill('Gala')
          await name.press('Enter')
          assert.equal(await feld.getByRole('alert').innerText(), 'Gibt es schon')
          await name.fill('Umbau')
          await name.press('Enter')
          await reiter('Umbau').waitFor({ timeout: 5_000 })
          assert.equal(await reiter('Umbau').getAttribute('aria-pressed'), 'true')
          assert.equal(await startKnopf().isDisabled(), true)
          await feld.getByText('Diese Playlist ist leer').waitFor({ timeout: 5_000 })
          const erstes = (await bibliothek())[0].title
          await medien().first().dblclick({ timeout: 5_000 })
          await zeigtListe([erstes])

          // Nur angesehen: Sie bleibt offen, obwohl ihr Reiter jetzt anders heißt
          await menue('Umbenennen …')
          assert.equal(await name.inputValue(), 'Umbau')
          await name.fill('Abbau')
          await name.press('Enter')
          await reiter('Abbau').waitFor({ timeout: 5_000 })
          assert.equal(await reiter('Abbau').getAttribute('aria-pressed'), 'true')
          assert.equal(await reiter('Umbau').count(), 0)
          await zeigtListe([erstes], 'umbenannt')

          await stubConfirm(app, true)
          await menue('Playlist leeren …')
          await zeigtListe([], 'geleert')
          assert.deepEqual(await gespeicherteTitel('Abbau'), [])
          assert.deepEqual(await wand(), vorher)

          // Viele Playlists, und die neue käme ganz hinten: Ihr Reiter ist zu sehen, „+ Neu“ auch
          await page.evaluate(async () => {
            for (let i = 0; i < 12; i++)
              await window.api.player.playlistAendern({ type: 'neu', name: `Reihe ${i}` })
          })
          await playerNeu()
          await befehl({ type: 'play' }) // ohne Ausgabe hält der Player beim Verlassen des Werkzeugs an
          await feld.getByRole('button', { name: 'Neue Playlist', exact: true }).click()
          await name.fill('Zugabe')
          await name.press('Enter')
          await reiter('Zugabe').waitFor({ timeout: 5_000 })
          await sleep(200)
          const lage = await feld.evaluate((f) => {
            const rand = (el) => el.getBoundingClientRect()
            const zeile = rand(f.querySelector('[data-testid="playlist-reiter"]'))
            const offen = rand(f.querySelector('[aria-pressed="true"]').parentElement)
            const plus = rand(f.querySelector('[aria-label="Neue Playlist"]'))
            return [
              offen.left >= zeile.left - 1,
              offen.right <= zeile.right + 1,
              plus.right <= rand(f).right
            ]
          })
          assert.deepEqual(lage, [true, true, true], 'Reiter links, Reiter rechts, „+ Neu“')
          await reiter('Abbau').click({ timeout: 5_000 })
          await zeigtListe([])

          // Ein Namensfeld gehört zu seiner Playlist: beim Wechsel ist es weg
          await menue('Umbenennen …')
          await reiter('Einlass').click({ timeout: 5_000 })
          await zeigtListe(einlass)
          assert.equal(await name.count(), 0)
          // Die laufende: ▶ und Zeile ziehen mit
          await menue('Umbenennen …')
          await name.fill('Foyer')
          await name.press('Enter')
          await zeigtZeile('Auf der Wand: Foyer')
          assert.equal(await reiter('Foyer').getByLabel('Auf der Wand').count(), 1)
          assert.deepEqual(await wand(), { ...vorher, name: 'Foyer' })
        })
    ],
    [
      'Gespeicherte Playlists: Die laufende umbauen ändert die gespeicherte erst mit „Speichern“ (ihr Name steht schon da); gelöscht läuft sie auf der Wand weiter (B64)',
      () =>
        mitZweiPlaylists(async ({ einlass, wand }) => {
          const anzahl = async () =>
            (await page.evaluate(() => window.api.getSettings())).player.savedPlaylists.find(
              (p) => p.name === 'Einlass'
            )?.mediaIds.length
          await sleep(400) // so lange nimmt ✕ nach einer neuen Reihenfolge nichts an
          await zeilen().nth(3).getByRole('button', { name: 'Entfernen' }).click({ timeout: 5_000 })
          await zeigtListe(einlass.slice(0, 3))
          await zeigtZeile('Auf der Wand: Einlass · geändert')
          assert.equal(await anzahl(), 4, 'schon gespeichert')

          await kopf().getByRole('button', { name: 'Speichern', exact: true }).click()
          const name = kopf().getByRole('textbox', { name: 'Name der Playlist' })
          assert.equal(await name.inputValue(), 'Einlass')
          await name.press('Enter')
          assert.ok(await waitFor(async () => (await anzahl()) === 3, 5_000), 'nicht gespeichert')
          await zeigtZeile('Auf der Wand: Einlass')

          const vorher = await wand()
          await stubConfirm(app, true)
          await page.getByRole('button', { name: 'Playlist „Einlass“ löschen' }).click()
          await reiter('Ohne Namen').waitFor({ timeout: 5_000 })
          await waitFor(async () => (await wand()).name === null, 5_000)
          assert.deepEqual(await wand(), { ...vorher, name: null })
          await zeigtZeile('Auf der Wand: Ohne Namen')
        })
    ],
    [
      'Playlist leeren … steht im Menü „⋯“ und fragt nach: Abbrechen lässt die Liste, Bestätigen leert sie',
      async () => {
        await fenster(1366, 768)
        const n = (await titel()).length
        assert.ok(n > 0, 'Vorbedingung: die Playlist hat Einträge')
        const mehr = kopf().getByRole('button', { name: 'Mehr zur Playlist' })
        const eintrag = page.getByRole('menuitem', { name: 'Playlist leeren …' })
        try {
          // das Menü: Esc und ein Klick daneben schließen es
          await mehr.click({ timeout: 5_000 })
          await eintrag.waitFor({ timeout: 5_000 })
          await page.keyboard.press('Escape')
          await eintrag.waitFor({ state: 'detached', timeout: 5_000 })
          await mehr.click()
          await eintrag.waitFor({ timeout: 5_000 })
          await page.getByTestId('feld-playlist').getByRole('heading', { name: 'Playlist' }).click()
          await eintrag.waitFor({ state: 'detached', timeout: 5_000 })

          await stubConfirm(app, false)
          await mehr.click()
          await eintrag.click({ timeout: 5_000 })
          await eintrag.waitFor({ state: 'detached', timeout: 5_000 })
          await sleep(600)
          assert.equal(
            (await titel()).length,
            n,
            'nach „Abbrechen“ hat die Playlist weniger Einträge'
          )
          assert.equal(await zeilen().count(), n)

          await stubConfirm(app, true)
          await mehr.click()
          await eintrag.click({ timeout: 5_000 })
          assert.ok(
            await waitFor(async () => (await titel()).length === 0, 5_000),
            'nach „Leeren“ ist die Playlist nicht leer'
          )
          assert.ok(await waitFor(async () => (await zeilen().count()) === 0, 5_000))
          // leer: nichts zu speichern, nichts zu leeren
          assert.equal(
            await kopf().getByRole('button', { name: 'Speichern', exact: true }).isDisabled(),
            true
          )
          await mehr.click()
          assert.equal(await eintrag.isDisabled(), true, '„Playlist leeren …“ bei leerer Playlist')
          await page.keyboard.press('Escape')
          await eintrag.waitFor({ state: 'detached', timeout: 5_000 })
        } finally {
          await playlistWieVorher()
        }
      }
    ],
    [
      'Bibliothek: Kopf in einer Zeile – „Importieren“ und „⋯“ statt Ansicht, „Dateien“ und zweimal „Ordner“',
      async () => {
        for (const [w, h, offen] of [
          [1366, 768, false],
          [1366, 768, true],
          [1024, 600, false]
        ]) {
          await fenster(w, h, offen)
          const k = await bibKopf().boundingBox({ timeout: 5_000 })
          assert.ok(
            k && k.height <= 41,
            `${w} × ${h}${offen ? ', Schublade angeheftet' : ''}: Kopf der Bibliothek ${k && Math.round(k.height)} px hoch, eine Zeile sind 40 px`
          )
        }
        await fenster(1366, 768)
        for (const name of ['Importieren', 'Mehr zur Bibliothek']) {
          const n = await bibKopf().getByRole('button', { name, exact: true }).count()
          assert.equal(n, 1, `Knopf „${name}“ im Kopf: ${n}`)
        }
        // Ansicht, „Dateien“ und „Ordner“ (oben Import, in der Fußzeile der Medienordner)
        for (const name of ['Große Kacheln', 'Liste', 'Dateien', 'Ordner']) {
          const n = await bib().getByRole('button', { name, exact: true }).count()
          assert.equal(n, 0, `Knopf „${name}“ steht noch ${n}× im Feld`)
        }
      }
    ],
    [
      'Bibliothek: „Importieren“ – „Dateien …“ fragt nach mehreren Dateien, „Ordner …“ nach einem Ordner',
      async () => {
        await fenster(1366, 768)
        // Datei-Dialog ersetzen: merken, wonach gefragt wird, nichts wählen
        await app.evaluate(({ dialog }) => {
          globalThis.__dialoge = []
          globalThis.__showOpenDialog ??= dialog.showOpenDialog
          dialog.showOpenDialog = async (...args) => {
            globalThis.__dialoge.push(args.at(-1).properties)
            return { canceled: true, filePaths: [] }
          }
        })
        const dialoge = () => app.evaluate(() => globalThis.__dialoge)
        const knopf = bibKopf().getByRole('button', { name: 'Importieren', exact: true })
        try {
          for (const [i, eintrag] of ['Dateien …', 'Ordner …'].entries()) {
            await knopf.click({ timeout: 5_000 })
            await page.getByRole('menuitem', { name: eintrag }).click({ timeout: 5_000 })
            assert.ok(
              await waitFor(async () => (await dialoge()).length === i + 1, 5_000),
              `„${eintrag}“ öffnet keinen Dialog`
            )
          }
          assert.deepEqual(await dialoge(), [['openFile', 'multiSelections'], ['openDirectory']])
        } finally {
          await app.evaluate(({ dialog }) => {
            if (globalThis.__showOpenDialog) dialog.showOpenDialog = globalThis.__showOpenDialog
          })
        }
      }
    ],
    [
      'Bibliothek, 1024 × 600: Die Listen von „Importieren“ und „⋯“ hängen am <body> und liegen ganz im Fenster, obwohl das Feld niedrig ist',
      async () => {
        await fenster(1024, 600)
        for (const [name, letzter] of [
          ['Importieren', 'Ordner …'],
          ['Mehr zur Bibliothek', 'Bibliothek leeren …']
        ]) {
          await bibKopf().getByRole('button', { name, exact: true }).click({ timeout: 5_000 })
          const liste = page.getByRole('menu')
          await liste.waitFor({ timeout: 5_000 })
          const lage = await liste.evaluate((el) => {
            const r = el.getBoundingClientRect()
            return {
              amBody: el.parentElement === document.body,
              oben: r.top,
              unten: r.bottom,
              links: r.left,
              rechts: r.right,
              fenster: [innerWidth, innerHeight]
            }
          })
          assert.ok(lage.amBody, `${name}: Die Liste hängt nicht am <body>`)
          assert.ok(
            lage.oben >= 0 &&
              lage.links >= 0 &&
              lage.unten <= lage.fenster[1] &&
              lage.rechts <= lage.fenster[0],
            `${name}: Liste ragt aus dem Fenster – ${JSON.stringify(lage)}`
          )
          // der letzte Eintrag ist zu sehen und klickbar (Probeklick, löst nichts aus)
          await page.getByRole('menuitem', { name: letzter }).click({ trial: true, timeout: 5_000 })
          await page.keyboard.press('Escape')
          await liste.waitFor({ state: 'detached', timeout: 5_000 })
        }
      }
    ],
    [
      'Bibliothek: Kacheln nach dem Platz im Feld (groß ab 170 px, klein ab 110 px), Ansicht im Menü „⋯“ mit Häkchen',
      async () => {
        const mehr = bibKopf().getByRole('button', { name: 'Mehr zur Bibliothek' })
        const ansicht = async (name) => {
          await mehr.click({ timeout: 5_000 })
          await page.getByRole('menuitemradio', { name }).click({ timeout: 5_000 })
          await page.getByRole('menu').waitFor({ state: 'detached', timeout: 5_000 })
        }
        const gewaehlt = async () => {
          await mehr.click({ timeout: 5_000 })
          await page.getByRole('menu').waitFor({ timeout: 5_000 })
          const an = await page.getByRole('menuitemradio', { checked: true }).allTextContents()
          await page.keyboard.press('Escape')
          await page.getByRole('menu').waitFor({ state: 'detached', timeout: 5_000 })
          return an
        }
        const breiten = () =>
          medien().evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))
        // auto-fill: jede Kachel mindestens so breit wie die Vorgabe; passte noch eine daneben
        // (2 × Vorgabe + Abstand 8 px), wäre es eine Spalte mehr
        const passt = async (min, wo) => {
          const b = await breiten()
          assert.ok(
            b.length > 0 && b.every((x) => x >= min && x < 2 * min + 8),
            `${wo}: Breiten ${JSON.stringify(b)}`
          )
        }
        try {
          // Vorgabe beim Öffnen: große Kacheln
          await fenster(1366, 768)
          await passt(170, '1366 × 768, beim Öffnen')
          // gleiches Fenster, verschieden breites Feld (Schublade) – und ein großes Fenster
          for (const [w, h, offen] of [
            [1366, 768, false],
            [1366, 768, true],
            [1920, 1080, false]
          ]) {
            await fenster(w, h, offen)
            for (const [name, min] of [
              ['Große Kacheln', 170],
              ['Kleine Kacheln', 110]
            ]) {
              await ansicht(name)
              assert.deepEqual(await gewaehlt(), [name], 'Häkchen an der falschen Ansicht')
              await passt(min, `${w} × ${h}${offen ? ' angeheftet' : ''}, ${name}`)
            }
          }
          await fenster(1366, 768)
          await ansicht('Liste')
          assert.deepEqual(await gewaehlt(), ['Liste'])
          const zeilen = await medien().evaluateAll((els) =>
            els.map((e) => Math.round(e.getBoundingClientRect().left))
          )
          assert.equal(new Set(zeilen).size, 1, `Liste in mehreren Spalten: ${zeilen}`)
        } finally {
          if (await mehr.count()) await ansicht('Große Kacheln')
        }
      }
    ],
    [
      'Bibliothek: Suche nach einem Titel zeigt genau dieses Medium, ohne Treffer „Kein Medium heißt so“',
      async () => {
        await fenster(1366, 768)
        const lib = await bibliothek()
        const suche = bib().getByRole('searchbox', { name: 'Bibliothek durchsuchen' })
        assert.equal(await suche.count(), 1, 'kein Suchfeld in der Bibliothek')
        const treffer = async (soll, wann) =>
          assert.ok(
            await waitFor(async () => (await medien().count()) === soll, 5_000),
            `${wann}: ${await medien().count()} Medien, erwartet ${soll}`
          )
        // Das Suchfeld bleibt oben stehen: ungescrollt deckt es keine Kachel ab, gescrollt klebt es
        // am oberen Rand des Inhalts – darüber schaut nichts hervor
        const scrolle = (y) =>
          page.evaluate((y) => {
            const el = document.querySelector('[data-testid="feld-bibliothek"] [data-pane-inhalt]')
            el.scrollTop = y
          }, y)
        const lage = () =>
          page.evaluate(() => {
            const inhalt = document.querySelector(
              '[data-testid="feld-bibliothek"] [data-pane-inhalt]'
            )
            const block = document.querySelector('[data-testid="bibliothek-suche"]')
            const b = block?.getBoundingClientRect()
            return {
              inhalt: inhalt.getBoundingClientRect().top,
              block: b ? [b.top, b.bottom] : null,
              kachel: inhalt.querySelector('[draggable="true"]').getBoundingClientRect().top,
              scrollTop: inhalt.scrollTop
            }
          })
        await scrolle(0)
        let l = await lage()
        assert.ok(l.block && l.kachel >= l.block[1] - 0.5, `deckt Kacheln ab: ${JSON.stringify(l)}`)
        await scrolle(150)
        await sleep(100)
        l = await lage()
        assert.ok(
          l.scrollTop > 0 && Math.abs(l.block[0] - l.inhalt) <= 0.5,
          `gescrollt nicht am oberen Rand: ${JSON.stringify(l)}`
        )
        await scrolle(0)
        try {
          const award = lib.find((m) => m.title.startsWith('Award Stinger'))
          assert.ok(award, 'Vorbedingung: „Award Stinger“ in der Bibliothek')
          await suche.fill(award.title)
          await treffer(1, `Suche „${award.title}“`)
          assert.match((await medien().first().textContent()) ?? '', /Award Stinger/)
          // klein geschrieben, ein Teil des Titels
          await suche.fill('sponsor')
          await treffer(2, 'Suche „sponsor“')
          await suche.fill('Gibt es nicht')
          await treffer(0, 'Suche ohne Treffer')
          assert.equal(await bib().getByText('Kein Medium heißt so').count(), 1)
        } finally {
          if (await suche.count()) await suche.fill('')
        }
        await treffer(lib.length, 'Suche geleert')
      }
    ],
    [
      'Bibliothek: Dateien darüber ziehen – gestrichelter Rahmen nur, solange sie schweben, auch über dem Kopf; gezogene Medien zeigen ihn nicht',
      async () => {
        await fenster(1366, 768)
        const rahmen = async (soll, wann) =>
          assert.ok(
            await waitFor(async () => (await gestrichelt()) === soll, 2_000),
            `${wann}: ${await gestrichelt()} gestrichelte Rahmen, erwartet ${soll}`
          )
        await rahmen(0, 'ohne Ziehen')
        await ziehUeber('[data-pane-inhalt]', ['dragenter', 'dragover'], 'datei')
        await rahmen(1, 'Dateien über dem Inhalt')
        // vom Inhalt auf den Kopf: erst Betreten, dann Verlassen – der Rahmen bleibt
        await ziehUeber('[data-pane-kopf]', ['dragenter', 'dragover'], 'datei')
        await ziehUeber('[data-pane-inhalt]', ['dragleave'], 'datei')
        await rahmen(1, 'Dateien über dem Kopf')
        await ziehUeber('[data-pane-kopf]', ['dragleave'], 'datei')
        await rahmen(0, 'nach dem Verlassen')
        // Fehlt ein Verlassen (Element unter dem Zeiger neu gebaut), endet das Ziehen, wenn eine
        // Sekunde lang kein dragover kommt. Kommt es wieder, steht der Rahmen – und bleibt beim
        // Wechsel zwischen zwei Kindern stehen
        await ziehUeber('[data-pane-inhalt]', ['dragenter', 'dragover'], 'datei')
        await rahmen(1, 'Dateien über dem Inhalt')
        await sleep(1_300)
        await rahmen(0, 'eine Sekunde ohne dragover')
        await ziehUeber('[data-pane-inhalt]', ['dragover'], 'datei')
        await rahmen(1, 'wieder dragover')
        await ziehUeber('[data-pane-kopf]', ['dragenter', 'dragover'], 'datei')
        await ziehUeber('[data-pane-inhalt]', ['dragleave'], 'datei')
        await rahmen(1, 'danach vom Inhalt auf den Kopf')
        await ziehUeber('[data-pane-kopf]', ['dragleave'], 'datei')
        await rahmen(0, 'danach verlassen')
        await ziehUeber('[data-pane-inhalt]', ['dragenter', 'dragover'], 'medium')
        await sleep(300)
        await rahmen(0, 'ein Medium aus der Bibliothek darüber gezogen')
        await ziehUeber('[data-pane-inhalt]', ['dragleave'], 'medium')
        // echt gezogen, am Vorschaubild gepackt: Chromium gäbe ein gezogenes <img> als Datei mit
        const von = await medien().nth(0).boundingBox({ timeout: 5_000 })
        const nach = await medien().nth(1).boundingBox({ timeout: 5_000 })
        await page.mouse.move(von.x + von.width / 2, von.y + von.height / 3)
        await page.mouse.down()
        await page.mouse.move(von.x + von.width / 2 + 6, von.y + von.height / 3 + 6, { steps: 4 })
        await page.mouse.move(nach.x + nach.width / 2, nach.y + nach.height / 3, { steps: 6 })
        const waehrend = await gestrichelt()
        await page.mouse.up()
        assert.equal(waehrend, 0, 'Rahmen, während eine Kachel über die Bibliothek gezogen wird')
        // Loslassen: Rahmen weg; die Probe liegt nicht auf der Platte, es entsteht kein Auftrag
        await ziehUeber('[data-pane-inhalt]', ['dragenter', 'dragover', 'drop'], 'datei')
        await rahmen(0, 'nach dem Loslassen')
        await sleep(300)
        assert.deepEqual(await page.evaluate(() => window.api.player.convertList()), [])
      }
    ],
    [
      'Bibliothek: Import-Liste unten im Feld angeheftet, höchstens drei Aufträge hoch, scrollt in sich; „Erledigte entfernen“ räumt sie weg',
      async () => {
        await fenster(1366, 768)
        // vier Dateien, die keine Medien sind: Ihre Aufträge enden mit Fehler und bleiben stehen
        const kaputt = [1, 2, 3, 4].map((i) => {
          const datei = join(clipsDir, `Kaputt ${i}.mp4`)
          writeFileSync(datei, 'kein Video')
          return datei
        })
        const vorher = (await bibliothek()).length
        const auftraege = () => page.evaluate(() => window.api.player.convertList())
        await page.evaluate(
          ([sources, wall]) => window.api.player.import({ sources, fitMode: 'bars', wall }),
          [kaputt, WAND]
        )
        try {
          assert.ok(
            await waitFor(async () => {
              const l = await auftraege()
              return l.length === 4 && l.every((j) => j.status === 'error')
            }, 60_000),
            `Aufträge: ${JSON.stringify((await auftraege()).map((j) => j.status))}`
          )
          const entfernen = bib().getByRole('button', { name: 'Erledigte entfernen' })
          await entfernen.waitFor({ timeout: 5_000 })
          // angeheftet: unten im Feld, auch wenn der Inhalt darüber ganz nach unten scrollt
          for (const wohin of ['unten', 'oben']) {
            await page.evaluate((wohin) => {
              const el = document.querySelector(
                '[data-testid="feld-bibliothek"] [data-pane-inhalt]'
              )
              el.scrollTop = wohin === 'unten' ? el.scrollHeight : 0
            }, wohin)
            await sleep(200)
            const lage = await page.evaluate(() => {
              const feld = document.querySelector('[data-testid="feld-bibliothek"]')
              const knopf = [...feld.querySelectorAll('button')].find(
                (b) => b.textContent === 'Erledigte entfernen'
              )
              const f = feld.getBoundingClientRect()
              const k = knopf.getBoundingClientRect()
              return { feld: [f.top, f.bottom], knopf: [k.top, k.bottom] }
            })
            const mitte = (lage.feld[0] + lage.feld[1]) / 2
            assert.ok(
              lage.knopf[0] >= mitte && lage.knopf[1] <= lage.feld[1],
              `Inhalt ${wohin} gescrollt: Import-Liste nicht unten im Feld – ${JSON.stringify(lage)}`
            )
          }
          const liste = await page.getByTestId('import-auftraege').evaluate((el) => {
            const l = el.getBoundingClientRect()
            const zeilen = [...el.children].map((z) => z.getBoundingClientRect())
            return {
              sh: el.scrollHeight,
              ch: el.clientHeight,
              zeilen: zeilen.length,
              ganz: zeilen.filter((r) => r.top >= l.top - 1 && r.bottom <= l.bottom + 1).length
            }
          })
          assert.equal(liste.zeilen, 4, `Zeilen: ${JSON.stringify(liste)}`)
          assert.equal(liste.ganz, 3, `ganz sichtbare Aufträge: ${JSON.stringify(liste)}`)
          assert.ok(liste.sh > liste.ch, `scrollt nicht in sich: ${JSON.stringify(liste)}`)
          // auch im kleinsten Fenster schneidet kein Feld ab, die Seite scrollt nicht
          await fenster(1024, 600)
          keinScrollen(await mass())
          await fenster(1366, 768)
          await entfernen.click({ timeout: 5_000 })
          assert.ok(
            await waitFor(
              async () => (await page.getByTestId('import-liste').count()) === 0,
              5_000
            ),
            'Import-Liste bleibt nach „Erledigte entfernen“ stehen'
          )
          assert.equal((await bibliothek()).length, vorher, 'Defekte Dateien in der Bibliothek')
        } finally {
          await page.evaluate(() => window.api.player.convertClearFinished())
        }
      }
    ],
    [
      'Bibliothek: Import-Liste nennt jeden Zustand auf Deutsch, der Titel bleibt daneben lesbar (B14)',
      async () => {
        const zeilen = () =>
          page.getByTestId('import-auftraege').evaluate((ul) =>
            [...ul.children].map((li) => {
              const [titel, zustand] = [...li.querySelectorAll(':scope > span')]
              const balken = li.querySelector('.bg-primary')
              return {
                zustand: zustand.textContent,
                balken: balken.style.width || 'läuft durch',
                hoehe: li.scrollHeight,
                titel: titel.clientWidth,
                ganz: titel.scrollWidth <= titel.clientWidth + 1
              }
            })
          )
        try {
          await scheinImporte()
          for (const [breite, hoehe, offen] of [
            [1366, 768, true],
            [1024, 600, false]
          ]) {
            await fenster(breite, hoehe, offen)
            const z = await zeilen()
            assert.deepEqual(
              z.map((x) => [x.zustand, x.balken]),
              IMPORT_STAENDE.map(([, , , wort, balken]) => [wort, balken])
            )
            assert.ok(
              z.every((x) => x.ganz),
              `${breite} × ${hoehe}: Titel abgeschnitten – ${JSON.stringify(z)}`
            )
            // Zeile bleibt Zeile (24 px), auch mit dem längsten Schritt
            assert.ok(
              z.every((x) => x.hoehe <= 24),
              `${breite} × ${hoehe}: Zeile bricht um – ${JSON.stringify(z)}`
            )
            keinScrollen(await mass())
          }
        } finally {
          await scheinImporte('canceled')
        }
      }
    ],
    [
      'Ein Balken ohne Zahl läuft durch, statt bei einem Drittel zu stehen (B55)',
      async () => {
        // Lage und Breite des Stücks, gemessen am Balken (0 = links, 1 = rechts)
        const stueck = () =>
          page
            .getByTestId('import-auftraege')
            .locator('li')
            .nth(IMPORT_STAENDE.findIndex(([, , , , balken]) => balken === 'läuft durch'))
            .locator('.bg-primary')
            .evaluate((el) => {
              const b = el.parentElement.getBoundingClientRect()
              const s = el.getBoundingClientRect()
              return { von: (s.left - b.left) / b.width, breit: s.width / b.width }
            })
        await fenster(1366, 768)
        try {
          await page.emulateMedia({ reducedMotion: 'no-preference' })
          await scheinImporte()
          const lagen = []
          for (let i = 0; i < 20; i++) {
            lagen.push((await stueck()).von)
            await sleep(100)
          }
          assert.ok(
            Math.max(...lagen) - Math.min(...lagen) > 1,
            `steht: ${lagen.map((l) => l.toFixed(2)).join(' ')}`
          )
          // Windows ohne Animationseffekte: blass über die ganze Breite, kein stehendes Drittel
          await page.emulateMedia({ reducedMotion: 'reduce' })
          const { von, breit } = await stueck()
          assert.deepEqual([von, breit].map(Math.round), [0, 1], `von ${von}, breit ${breit}`)
        } finally {
          await page.emulateMedia({ reducedMotion: null })
          await scheinImporte('canceled')
        }
      }
    ],
    [
      'Ein Import mit langer Tonspur nennt den Schritt, und der Balken steigt schon beim Messen (B55)',
      async () => {
        // 15 min Ton: Die Lautheit zu messen dauert ein paar Sekunden. Kleine Bilder und 8 kHz halten
        // alles andere kurz
        const lang = join(clipsDir, 'Langer Ton.mov')
        execFileSync(ffmpeg, [
          ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=navy:s=64x36:r=1:d=900'],
          ...['-f', 'lavfi', '-i', 'sine=f=440:r=8000:d=900'],
          ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'],
          ...['-c:a', 'pcm_s16le', lang]
        ])
        const { loudnormEnabled } = await page.evaluate(
          async () => (await window.api.getSettings()).player
        )
        const auftrag = () =>
          page.evaluate(async () =>
            (await window.api.player.convertList()).find((j) => j.title.startsWith('Langer Ton'))
          )
        // Jede Änderung der Zeile mitschreiben: Text und Breite des Balkens
        await page.evaluate(() => {
          window.__zeilen = []
          window.__waechter = new MutationObserver(() => {
            const li = document.querySelector('[data-testid="import-auftraege"] > li')
            const text = li?.querySelectorAll(':scope > span')[1]?.textContent
            if (!text) return
            const balken = li.querySelector('.bg-primary')?.style.width || 'läuft durch'
            if (window.__zeilen.at(-1)?.join() !== [text, balken].join())
              window.__zeilen.push([text, balken])
          })
          window.__waechter.observe(document.body, {
            ...{ subtree: true, childList: true, characterData: true },
            ...{ attributes: true, attributeFilter: ['style', 'class'] }
          })
        })
        try {
          await page.evaluate(
            async ([sources, wall]) => {
              await window.api.setSettings({ player: { loudnormEnabled: true } })
              await window.api.player.import({ sources, fitMode: 'bars', wall })
            },
            [[lang], WAND]
          )
          const zeilen = () => page.evaluate(() => window.__zeilen)
          await waitFor(
            async () =>
              (await zeilen()).some(([text]) => text.startsWith('Rechnet um')) ||
              ['done', 'error'].includes((await auftrag())?.status),
            90_000
          )
          const z = await zeilen()
          const messen = z.filter(([text]) => /^Misst die Lautheit · \d+ %$/.test(text))
          const prozent = messen.map(([text]) => Number(/(\d+) %/.exec(text)[1]))
          assert.ok(new Set(prozent).size >= 3, `Balken steht beim Messen: ${JSON.stringify(z)}`)
          assert.deepEqual(
            prozent,
            [...prozent].sort((a, b) => a - b)
          )
          assert.deepEqual(
            messen.map(([, balken]) => balken),
            prozent.map((p) => `${p}%`)
          )
          assert.ok(
            z.some(([text]) => text.startsWith('Rechnet um')),
            `nach dem Messen fehlt „Rechnet um“: ${JSON.stringify(z.slice(-3))}`
          )
        } finally {
          await page.evaluate(
            async ([an, id]) => {
              window.__waechter.disconnect()
              await window.api.setSettings({ player: { loudnormEnabled: an } })
              if (id) await window.api.player.convertCancel(id)
              await window.api.player.convertClearFinished()
            },
            [loudnormEnabled ?? false, (await auftrag())?.id]
          )
        }
      }
    ],
    [
      'Bibliothek: Die Knöpfe einer Kachel erscheinen auch mit der Tastatur; nach einem Mausklick bleiben sie nicht stehen (B14)',
      async () => {
        await fenster(1366, 768)
        await page.mouse.move(1, 1)
        // Deckkraft der Knopfleiste je Kachel – 0 = nicht zu sehen
        const deckkraft = () =>
          medien().evaluateAll((els) =>
            els.map((k) => getComputedStyle(k.querySelector('button').parentElement).opacity)
          )
        const zuSehen = async (kacheln, wann) => {
          const soll = (await deckkraft()).map((_, i) => (kacheln.includes(i) ? '1' : '0'))
          await waitFor(async () => isDeepStrictEqual(await deckkraft(), soll), 3_000, 50)
          assert.deepEqual(await deckkraft(), soll, wann)
        }
        const kachel = medien().first()
        const plus = kachel.getByRole('button', { name: 'Zur Playlist hinzufügen' })
        const n = (await titel()).length
        await bib().getByRole('searchbox').focus()
        await page.keyboard.press('Tab')
        assert.ok(
          await plus.evaluate((b) => b === document.activeElement),
          'Tab aus dem Suchfeld trifft nicht den ersten Knopf der ersten Kachel'
        )
        await zuSehen([0], 'mit der Tastatur auf der ersten Kachel')
        await page.keyboard.press('Shift+Tab')
        await zuSehen([], 'der Fokus steht wieder im Suchfeld')
        // Nach einem Mausklick behält der Knopf den Fokus – zu sehen ist er dann nicht mehr
        try {
          await kachel.hover()
          await zuSehen([0], 'die Maus steht über der ersten Kachel')
          await plus.click()
          assert.ok(await waitFor(async () => (await titel()).length === n + 1, 5_000))
          await page.mouse.move(1, 1)
          await zuSehen([], 'nach dem Klick, die Maus ist weg')
        } finally {
          if ((await titel()).length > n) await befehl({ type: 'remove', index: n })
        }
      }
    ],
    [
      'Bibliothek: Mit der Tastatur liegt kein Knopf einer Kachel unter dem Suchfeld, auch neben der Import-Liste (B14)',
      async () => {
        // Die Import-Liste macht das Feld niedrig: Der Browser rollte jeden Knopf an den oberen
        // Rand, und dort klebt das Suchfeld – die Deckkraft allein nützte nichts
        await fenster(1366, 768, true)
        const knoepfe = medien().getByRole('button')
        const n = await knoepfe.count()
        try {
          await scheinImporte()
          await knoepfe.last().focus()
          const verdeckt = []
          for (let i = n - 1; i > 0; i--) {
            await page.keyboard.press('Shift+Tab')
            const frei = await page.evaluate(() => {
              const r = document.activeElement.getBoundingClientRect()
              const oben = document.elementFromPoint(r.x + r.width / 2, r.y + 2)
              return document.activeElement.contains(oben)
            })
            if (!frei) verdeckt.push(i)
          }
          assert.ok(
            await knoepfe.first().evaluate((b) => b === document.activeElement),
            'zurück bis zur ersten Kachel ist nicht ihr erster Knopf dran'
          )
          assert.deepEqual(verdeckt, [], `von ${n} Knöpfen unter dem Suchfeld (der wievielte)`)
        } finally {
          await scheinImporte('canceled')
        }
      }
    ],
    [
      'Bibliothek: Papierkorb an einem Medium fragt nach – Abbrechen behält es, Löschen entfernt es',
      async () => {
        await fenster(1366, 768)
        const lib = await bibliothek()
        const opfer = lib.find((m) => m.title.startsWith('Foto 4'))
        assert.ok(opfer, 'Vorbedingung: „Foto 4“ in der Bibliothek')
        const kachel = medien().filter({ hasText: opfer.title })
        const papierkorb = kachel.getByRole('button', { name: /löschen/ })
        const anzahl = async (soll, wann) => {
          assert.ok(
            await waitFor(async () => (await bibliothek()).length === soll, 5_000),
            `${wann}: ${(await bibliothek()).length} Medien in der Bibliothek, erwartet ${soll}`
          )
          assert.ok(
            await waitFor(async () => (await medien().count()) === soll, 5_000),
            `${wann}: ${await medien().count()} Medien im Feld, erwartet ${soll}`
          )
        }
        await stubConfirm(app, false)
        await kachel.hover({ timeout: 5_000 })
        await papierkorb.click({ timeout: 5_000 })
        await sleep(600)
        await anzahl(lib.length, 'nach „Abbrechen“')

        // Bestätigen – die Frage nennt das Medium
        await app.evaluate(({ dialog }) => {
          globalThis.__fragen = []
          dialog.showMessageBox = async (...args) => {
            globalThis.__fragen.push(args.at(-1))
            return { response: 0, checkboxChecked: false }
          }
        })
        await kachel.hover({ timeout: 5_000 })
        await papierkorb.click({ timeout: 5_000 })
        await anzahl(lib.length - 1, 'nach „Löschen“')
        assert.ok(!(await bibliothek()).some((m) => m.id === opfer.id), 'falsches Medium gelöscht')
        const [frage] = await app.evaluate(() => globalThis.__fragen)
        assert.ok(frage?.message.includes(opfer.title), `Frage: ${JSON.stringify(frage)}`)
        assert.equal(frage.type, 'warning', 'Rückfrage nicht als Warnung (danger)')
        await stubConfirm(app, true)
      }
    ],
    [
      'Gespeicherte Playlists: Gelöschtes zählt im Reiter nicht mehr mit („2 von 3“); ohne ein einziges Medium lässt sie sich nicht starten und sagt warum – was läuft, läuft weiter (B48)',
      async () => {
        await fenster(1366, 768)
        const gespeichert = (await page.evaluate(() => window.api.getSettings())).player
          .savedPlaylists
        const inhalt = (name) => gespeichert.find((p) => p.name === name).mediaIds
        const vorhandene = async (name) => {
          const da = new Set((await bibliothek()).map((m) => m.id))
          return inhalt(name).filter((id) => da.has(id))
        }
        const zeigt = async (name, zahl) => {
          const ist = () => reiter(name).locator('span').innerText({ timeout: 5_000 })
          await waitFor(async () => (await ist()) === zahl, 5_000)
          assert.equal(await ist(), zahl, `Reiter „${name}“`)
        }
        const loesche = (id) => page.evaluate((i) => window.api.player.libraryDelete(i), id)
        const laeuft = async () => {
          const s = await stand()
          return { liste: s.playlist.map((m) => m.title), platz: s.index, spielt: s.playing }
        }

        await befehl({ type: 'replace', mediaIds: inhalt('Sponsoren') })
        await befehl({ type: 'goto', index: 1 })
        await befehl({ type: 'play' })
        const vorher = await laeuft()
        assert.equal(vorher.liste.length, 4, 'Vorbedingung: „Sponsoren“ läuft')
        // Der Papierkorb im Schritt davor hat schon eines der drei aus „Pause“ gelöscht
        const [erstes, ...rest] = await vorhandene('Pause')
        assert.equal(rest.length, 1, 'Vorbedingung: zwei Medien aus „Pause“ sind noch da')
        await zeigt('Pause', '2 von 3')
        await loesche(erstes)
        await zeigt('Pause', '1 von 3')
        await zeigt('Sponsoren', '4')
        await loesche(rest[0])
        await zeigt('Pause', '0 von 3')

        // Ansehen geht, starten nicht
        await reiter('Pause').click({ timeout: 5_000 })
        assert.equal(await startKnopf().isDisabled(), true, '„Starten“ nicht gesperrt')
        assert.match(await page.getByTestId('playlist-liste').innerText(), /gelöscht/)
        // Auf ihren Satz warten, nicht auf die Zeile: Sie steht oft noch vom Schritt davor da
        const satz = () =>
          page.getByTestId('info-zeile').evaluateAll((z) => z.map((el) => el.dataset.text).join())
        assert.ok(
          await waitFor(async () => /gelöscht/.test(await satz()), 5_000),
          `Info-Zeile: „${await satz()}“`
        )
        // Auch von woanders nicht (ein Handy mit altem Stand, Companion)
        await befehl({ type: 'replace', mediaIds: inhalt('Pause') })
        await sleep(400)
        assert.deepEqual(await laeuft(), vorher)

        // Ein Teil fehlt: Gestartet wird, was noch da ist
        const uebrig = (await vorhandene('Gala Abend')).length
        await zeigt('Gala Abend', `${uebrig} von ${inhalt('Gala Abend').length}`)
        await reiter('Gala Abend').click({ timeout: 5_000 })
        await startKnopf().click({ timeout: 5_000 })
        await waitFor(async () => (await titel()).length === uebrig, 5_000)
        assert.equal((await titel()).length, uebrig, '„Gala Abend“ gestartet')
      }
    ],
    [
      'Bibliothek: „⋯“ – „Alle zur Playlist“, „Medienordner öffnen“, „Bibliothek leeren …“ fragt; leer steht der Hinweis in der Mitte',
      async () => {
        await fenster(1366, 768)
        const mehr = bibKopf().getByRole('button', { name: 'Mehr zur Bibliothek' })
        const waehle = async (name) => {
          await mehr.click({ timeout: 5_000 })
          await page.getByRole('menuitem', { name }).click({ timeout: 5_000 })
          await page.getByRole('menu').waitFor({ state: 'detached', timeout: 5_000 })
        }
        const lib = await bibliothek()
        await befehl({ type: 'clear' })
        await waehle('Alle zur Playlist')
        assert.ok(
          await waitFor(async () => (await titel()).length === lib.length, 5_000),
          `Playlist: ${(await titel()).length} Einträge, erwartet ${lib.length}`
        )

        await app.evaluate(({ shell }) => {
          globalThis.__ordner = []
          shell.openPath = async (p) => {
            globalThis.__ordner.push(p)
            return ''
          }
        })
        await waehle('Medienordner öffnen')
        assert.ok(
          await waitFor(async () => (await app.evaluate(() => globalThis.__ordner)).length === 1),
          'kein Ordner geöffnet'
        )
        const [ordner] = await app.evaluate(() => globalThis.__ordner)
        assert.ok(ordner.endsWith('player-media'), `geöffnet: ${ordner}`)

        // Rückfragen mitschreiben und offen lassen, bis resolveConfirm sie beantwortet
        await app.evaluate(({ dialog }) => {
          globalThis.__fragen = []
          dialog.showMessageBox = (...args) =>
            new Promise((resolve) => {
              const { type, message, detail } = args.at(-1)
              globalThis.__fragen.push({ type, message, detail })
              globalThis.__answer = resolve
            })
        })
        const frage = async (nr) => {
          const f = await waitFor(
            () => app.evaluate((_e, i) => globalThis.__fragen[i], nr - 1),
            5_000
          )
          assert.ok(f, `Rückfrage ${nr} kommt nicht`)
          return f
        }
        // Die Frage nennt, was mitgeht: die Zahl der Medien, die Playlist, was läuft – und dass
        // gespeicherte Playlists danach nichts mehr laden (B14; die Vorbereitung hat drei gespeichert)
        await waehle('Bibliothek leeren …')
        const f = await frage(1)
        assert.equal(f.message, `Bibliothek leeren (${lib.length} Medien)?`)
        assert.equal(f.type, 'warning', 'Rückfrage nicht als Warnung (danger)')
        for (const wort of [/Playlist wird mit geleert/, /stoppt/, /Gespeicherte Playlists/])
          assert.match(f.detail, wort)
        // Ändert sich die Bibliothek, während die Frage offen ist (Handy, anderes Fenster), gilt die
        // Antwort nicht für die neue: noch einmal fragen, mit der neuen Zahl
        await page.evaluate((id) => window.api.player.libraryDelete(id), lib[0].id)
        await resolveConfirm(app, true)
        assert.equal((await frage(2)).message, `Bibliothek leeren (${lib.length - 1} Medien)?`)
        assert.equal((await bibliothek()).length, lib.length - 1, 'ohne neue Antwort geleert')
        await resolveConfirm(app, false)
        await sleep(600)
        assert.equal((await bibliothek()).length, lib.length - 1, 'nach „Abbrechen“ geleert')
        await waehle('Bibliothek leeren …')
        await frage(3)
        await resolveConfirm(app, true)
        assert.ok(
          await waitFor(async () => (await bibliothek()).length === 0, 10_000),
          'nach „Leeren“ nicht leer'
        )
        assert.deepEqual(await titel(), [], 'die Playlist ist nicht mit geleert')
        await stubConfirm(app, true)
        assert.ok(await waitFor(async () => (await medien().count()) === 0, 5_000))

        // leer: kein Suchfeld, der Hinweis mitten im Inhalt, nichts zu leeren
        assert.equal(
          await bib().getByRole('searchbox').count(),
          0,
          'Suchfeld bei leerer Bibliothek'
        )
        const hinweis = bib().getByText('Medien hierher ziehen', { exact: false })
        const h = await hinweis.boundingBox({ timeout: 5_000 })
        const inhalt = await page
          .locator('[data-testid="feld-bibliothek"] [data-pane-inhalt]')
          .boundingBox()
        const abweichung = Math.abs(h.y + h.height / 2 - (inhalt.y + inhalt.height / 2))
        assert.ok(abweichung <= 24, `Hinweis ${abweichung} px neben der Mitte`)
        await mehr.click({ timeout: 5_000 })
        for (const name of ['Alle zur Playlist', 'Bibliothek leeren …']) {
          assert.equal(await page.getByRole('menuitem', { name }).isDisabled(), true, name)
        }
        await page.keyboard.press('Escape')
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
  rmSync(clipsDir, { recursive: true, force: true })
}
