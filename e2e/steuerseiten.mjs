// Handy-Steuerseiten bei Verbindungsverlust (Paket B16): Alle vier Seiten zeigen einen Abriss
// gleich – Punkt in der Kopfzeile „getrennt“, nach 2 s das Banner „Keine Verbindung zur
// Mottulbox …“, die Bedienung gesperrt (nur Startseite und Vollbild bleiben frei). Kommt die
// Verbindung zurück, verbindet sich die Seite selbst und zeigt, was sich derweil am Rechner
// geändert hat – ohne neu zu laden. Die Bühnen-Anzeige (derselbe Baustein) prüft timer.mjs.
//
// Dazu die Lücken im Show-Betrieb: Ein doppelter Tipp auf Play, Start oder ein Toggle-Pad dreht
// nichts um, auch wenn der Knopf beim zweiten schon das Gegenteil zeigt (B17, B68), einer auf ✕ in der
// Playlist nimmt nur einen Titel weg (B40), und eine Verbindung, die nach einem WLAN-Aussetzer nur noch
// scheinbar offen ist, erkennen alle vier Seiten (B21; vorher nur der Timer). Die Bibliothek des Players
// lässt sich einklappen (B68). Und „aus“ heißt aus: Was beim Ausschalten noch unterwegs ist,
// endet sofort, nur eine Datei, die gerade hochlädt, kommt noch an (B42). So lange bleibt der Rechner
// wach, und „Wirklich beenden?“ nennt sie (B47). Beendet man die App trotzdem, ist die halbe Datei
// nach dem nächsten Start weg (B44). Löscht man am Rechner ein Medium, verschwindet es auch am Handy,
// gespeicherte Playlists zählen dort weniger (B48), und kam es vom Handy, geht sein Original mit (B49).
// Beim Hochladen zeigt eine Leiste, wie weit es ist und wie schnell es geht (B68), und danach, was der
// Rechner damit macht (B56).
//
// Die Seiten laufen in unsichtbaren Fenstern ohne Preload-Brücke (wie der Browser eines Handys);
// die Ports weichen von den Standardports ab, damit eine laufende Mottulbox nicht stört. Nichts
// spielt Ton (der Jingle des Tests ist eine Datei voller Stille), kein Fenster geht im Vollbild auf.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  utimesSync,
  writeFileSync
} from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  aufraeumen,
  findFfmpeg,
  frierbareWeiterleitung,
  launchApp,
  openBrowserWindow,
  openRoute,
  portFree,
  root,
  runSteps,
  Skip,
  sleep,
  waitFor
} from './harness.mjs'

const PORT = { player: 18201, jingles: 18202, osc: 18203, timer: 18204 }
/** Dieselben Fernsteuerungen über eine Weiterleitung, die ihre Verbindungen einfrieren kann */
const FROST = { player: 18211, jingles: 18212, osc: 18213, timer: 18214 }
const remoteAppFree = await portFree(8090)

const ctx = await launchApp()
const { app, page: w } = ctx

const starte = (ns) => w.evaluate(([n, p]) => window.api[n].remoteStart(p), [ns, PORT[ns]])
const stoppe = (ns) => w.evaluate((n) => window.api[n].remoteStop(), ns)
const timer = (cmd) => w.evaluate((c) => window.api.timer.command(c), cmd)
const titel = (title) =>
  timer({ type: 'setSegments', segments: [{ id: 'a', speaker: 'Anna', title, durationSec: 300 }] })
// Das Werkzeug ist offen (und meldet seinen Stand), sobald sein Knopf „Handy“ in der Leiste steht
const handyKnopf = () => w.getByRole('button', { name: 'Handy', exact: true })
const text = (pg, id) => pg.evaluate((i) => document.getElementById(i)?.textContent ?? '', id)
const sichtbar = (pg, id) =>
  pg.evaluate((i) => {
    const e = document.getElementById(i)
    return !!e && getComputedStyle(e).display !== 'none'
  }, id)

/** Was das Handy von der Verbindung sieht; `bedienung` ist ein Bedienelement der Seite. */
const verbindung = (pg, bedienung) =>
  pg.evaluate((sel) => {
    // pointer-events erbt: Gesperrt ist, was selbst oder über ein Elternteil „none“ hat
    const frei = (e) => !e || getComputedStyle(e).pointerEvents !== 'none'
    const banner = document.getElementById('mb-conn')
    const html = document.documentElement.classList
    return {
      online: html.contains('mb-online'),
      offline: html.contains('mb-offline'),
      punkt: document.querySelector('.mb-dot')?.getAttribute('aria-label') ?? '',
      banner: !!banner && getComputedStyle(banner).display !== 'none',
      bedienung: !!document.querySelector(sel) && frei(document.querySelector(sel)),
      // Hinweise des Werkzeugs („nicht geöffnet“) sind ohne Verbindung unbekannt – also weg
      hinweise: [...document.querySelectorAll('[data-online-only]')].some(
        (e) => getComputedStyle(e).display !== 'none'
      ),
      // Startseite und Vollbild gehören zum Gerät, nicht zur Mottulbox: immer bedienbar
      navigation:
        frei(document.querySelector('[data-home]')) && frei(document.querySelector('[data-fs]'))
    }
  }, bedienung)

/**
 * Seite öffnen, Fernsteuerung aus (Abriss), derweil am Rechner etwas ändern, wieder an.
 * `vorher`/`danach` prüfen die Seite, `derweil` ändert den Stand, solange sie getrennt ist.
 */
async function abrissUndRueckkehr({ ns, url, bedienung, vorher, derweil, danach }) {
  const pg = await openBrowserWindow(app, url ?? `http://127.0.0.1:${PORT[ns]}/`)
  try {
    assert.ok(
      await waitFor(async () => (await verbindung(pg, bedienung)).online),
      'Seite verbindet nicht'
    )
    let v = await verbindung(pg, bedienung)
    assert.equal(v.punkt, 'Verbindung zur Mottulbox: besteht')
    assert.equal(v.banner, false, 'Banner trotz Verbindung')
    assert.equal(v.bedienung, true, 'Bedienung trotz Verbindung gesperrt')
    if (vorher) assert.ok(await waitFor(() => vorher(pg)), 'Ausgangsstand fehlt')

    await stoppe(ns)
    v = await waitFor(async () => {
      const x = await verbindung(pg, bedienung)
      return x.offline && x
    }, 15_000)
    assert.ok(v, 'kein Hinweis ohne Verbindung')
    assert.equal(v.online, false)
    assert.equal(v.punkt, 'Verbindung zur Mottulbox: getrennt')
    assert.equal(v.banner, true, 'Banner fehlt')
    assert.equal(v.bedienung, false, 'Bedienung ohne Verbindung nicht gesperrt')
    assert.equal(v.navigation, true, 'Startseite/Vollbild gesperrt')
    assert.equal(v.hinweise, false, 'Hinweis des Werkzeugs trotz unbekanntem Stand')

    await derweil?.()
    await starte(ns)
    v = await waitFor(async () => {
      const x = await verbindung(pg, bedienung)
      return x.online && !x.banner && x
    }, 15_000)
    assert.ok(v, 'verbindet nicht von selbst neu')
    assert.equal(v.bedienung, true, 'Bedienung nach der Rückkehr gesperrt')
    if (danach) assert.ok(await waitFor(() => danach(pg)), 'zeigt nicht den neuen Stand')
  } finally {
    await pg.close().catch(() => {})
  }
}

/** Zweimal antippen, bevor die Antwort auf den ersten Tipp da sein kann – wie bei trägem WLAN. */
const doppelt = (pg, sel) =>
  pg.evaluate((s) => {
    document.querySelector(s).click()
    document.querySelector(s).click()
  }, sel)

/**
 * Zweimal antippen, und der neue Stand kommt dazwischen an – so ist es im schnellen WLAN (B68). Der
 * zweite Tipp entsteht gleich nach dem ersten, die Seite bekommt ihn, sobald der Knopf sein Gegenteil
 * zeigt: Auf einem langsamen Rechner der CI dauert das länger als die Sperre, und ein Tipp, der erst
 * dann entstünde, zählte zu Recht. Liefert, ob der Knopf umschlug – sonst prüfte der Schritt nichts.
 */
const doppeltNachWechsel = (pg, sel) =>
  pg.evaluate(async (s) => {
    const knopf = () => document.querySelector(s)
    const vorher = knopf().outerHTML
    const umgeschlagen = new Promise((fertig) => {
      new MutationObserver(() => knopf()?.outerHTML !== vorher && fertig(true)).observe(
        document.body,
        { subtree: true, childList: true, attributes: true, characterData: true }
      )
      setTimeout(() => fertig(false), 5000)
    })
    knopf().click()
    const zweiter = new MouseEvent('click', { bubbles: true, cancelable: true })
    const ja = await umgeschlagen
    knopf().dispatchEvent(zweiter)
    return ja
  }, sel)

/** Vier Bilder in die Bibliothek des Players übernehmen (Kennung und Titel) */
async function vierBilder() {
  if (!findFfmpeg()) throw new Skip('ffmpeg fehlt (npm run ffmpeg)')
  const dateien = ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png']
  await w.evaluate(
    (sources) =>
      window.api.player.import({ sources, fitMode: 'bars', wall: { width: 320, height: 180 } }),
    dateien.map((d) => join(root, 'src', 'pwa', 'public', 'icons', d))
  )
  const bilder = await waitFor(async () => {
    const da = await w.evaluate(async (dateien) => {
      const alle = await window.api.player.libraryList()
      return dateien.flatMap((d) => alle.filter((m) => m.originalName === d))
    }, dateien)
    return da.length === 4 && da
  }, 60_000)
  assert.ok(bilder, 'Bilder nicht importiert')
  return bilder
}
/**
 * Player-Seite mit vier Bildern in der Playlist, das erste läuft. `lauf(seite, titel)` beginnt,
 * wenn das Handy sie zeigt und ✕ frei ist; danach ist die Bibliothek wieder leer.
 */
async function mitVierTiteln(lauf) {
  await mitSeite('player', async (pg) => {
    const bilder = await vierBilder()
    const ids = bilder.map((m) => m.id)
    try {
      await w.evaluate(async (mediaIds) => {
        await window.api.player.command({ type: 'replace', mediaIds })
        await window.api.player.command({ type: 'goto', index: 0 })
        await window.api.player.command({ type: 'play' })
      }, ids)
      const zeilen = () => pg.evaluate(() => document.querySelectorAll('#playlist .item').length)
      assert.ok(await waitFor(async () => (await zeilen()) === 4), 'Handy zeigt nicht vier Titel')
      await sleep(400) // nach jeder neuen Reihenfolge nimmt ✕ 0,3 s nichts an
      await lauf(
        pg,
        bilder.map((m) => m.title)
      )
    } finally {
      await w.evaluate(async (weg) => {
        for (const id of weg) await window.api.player.libraryDelete(id)
      }, ids)
    }
  })
}
/** Titel der Playlist am Rechner und der, der läuft (`null` = steht) */
const amRechner = () =>
  w.evaluate(async () => {
    const { playlist, index, playing } = await window.api.player.getState()
    return { titel: playlist.map((m) => m.title), laeuft: playing ? playlist[index]?.title : null }
  })
/** Wartet, bis am Rechner nur noch so viele Titel stehen – und kurz, ob noch einer verschwindet */
async function nachDemEntfernen(anzahl) {
  await waitFor(async () => (await amRechner()).titel.length <= anzahl, 5000)
  await sleep(400)
  return amRechner()
}

/** WAV voller Stille: Der Jingle läuft wirklich, zu hören ist nichts. */
function stille(sekunden) {
  const daten = Buffer.alloc(8000 * 2 * sekunden)
  const kopf = Buffer.alloc(44)
  kopf.write('RIFF', 0)
  kopf.writeUInt32LE(36 + daten.length, 4)
  kopf.write('WAVEfmt ', 8)
  kopf.writeUInt32LE(16, 16)
  kopf.writeUInt16LE(1, 20) // PCM
  kopf.writeUInt16LE(1, 22) // mono
  kopf.writeUInt32LE(8000, 24)
  kopf.writeUInt32LE(16000, 28)
  kopf.writeUInt16LE(2, 32)
  kopf.writeUInt16LE(16, 34)
  kopf.write('data', 36)
  kopf.writeUInt32LE(daten.length, 40)
  const datei = join(ctx.userData, 'stille.wav')
  writeFileSync(datei, Buffer.concat([kopf, daten]))
  return datei
}

/**
 * POST, der erst zur Hälfte geschickt ist. `rest()` schickt die andere Hälfte und liefert die
 * Antwort – „angenommen“ für eine Datei, die der Import genommen hat (mit der Kennung seines
 * Auftrags), „gekappt“, wenn der Rechner die Verbindung inzwischen beendet hat.
 */
function halbGeschickt(url, koerper, headers = {}) {
  const mitte = Math.floor(koerper.length / 2)
  const req = request(url, {
    method: 'POST',
    headers: { ...headers, 'content-length': koerper.length }
  })
  const antwort = new Promise((fertig) => {
    req.on('error', () => fertig('gekappt'))
    req.on('response', (res) => {
      let inhalt = ''
      res.on('data', (d) => (inhalt += d))
      res.on('end', () =>
        fertig(/^{"ok":true,"auftrag":"[0-9a-f-]{36}"}$/.test(inhalt) ? 'angenommen' : inhalt)
      )
    })
  })
  req.write(koerper.subarray(0, mitte))
  return {
    rest: () => {
      req.end(koerper.subarray(mitte))
      return antwort
    }
  }
}

/** Ein kleines Bild zum Hochladen */
const bild = readFileSync(join(root, 'src', 'pwa', 'public', 'icons', 'icon-192.png'))
const HOCHLADEN = `http://127.0.0.1:${PORT.player}/api/upload`

/** Seite einer Fernsteuerung öffnen, verbunden abwarten, `lauf(seite)`, alles wieder zu. */
async function mitSeite(ns, lauf) {
  assert.ok(await portFree(PORT[ns]), `Port ${PORT[ns]} belegt`)
  await starte(ns)
  const pg = await openBrowserWindow(app, `http://127.0.0.1:${PORT[ns]}/`)
  try {
    assert.ok(await waitFor(async () => (await verbindung(pg, 'body')).online), 'nicht verbunden')
    await lauf(pg)
  } finally {
    await pg.close().catch(() => {})
    await stoppe(ns).catch(() => {})
  }
}

try {
  await runSteps('Handy-Steuerseiten: ein doppelter Tipp dreht nichts um', [
    [
      'Stage-Timer: zweimal „Start“ läuft, zweimal „Pause“ steht – auch wenn der Knopf dazwischen umschlägt (B68)',
      () =>
        mitSeite('timer', async (pg) => {
          await titel('Keynote')
          const laeuft = () => w.evaluate(async () => (await window.api.timer.getState()).running)
          const knopf = (t) => waitFor(async () => (await text(pg, 'toggle')) === t)
          assert.ok(await knopf('Start'), 'Knopf zeigt nicht „Start“')
          assert.ok(await doppeltNachWechsel(pg, '#toggle'), 'Knopf schlägt nicht um')
          await sleep(500)
          assert.equal(await laeuft(), true, 'zweiter Tipp hat den Timer wieder angehalten')
          assert.ok(await knopf('Pause'), 'Knopf zeigt nicht „Pause“')
          assert.ok(await doppeltNachWechsel(pg, '#toggle'), 'Knopf schlägt nicht zurück')
          await sleep(500)
          assert.equal(await laeuft(), false, 'zweiter Tipp hat den Timer wieder gestartet')
          assert.ok(await knopf('Start'), 'Knopf zeigt nicht „Start“')
        })
    ],
    [
      'Video-Player: zweimal Play spielt, zweimal Pause hält an – auch wenn der Knopf dazwischen umschlägt (B68)',
      () =>
        mitSeite('player', async (pg) => {
          if (!findFfmpeg()) throw new Skip('ffmpeg fehlt (npm run ffmpeg)')
          await w.evaluate(
            (bild) =>
              window.api.player.import({
                sources: [bild],
                fitMode: 'bars',
                wall: { width: 320, height: 180 }
              }),
            join(root, 'build', 'icon.png')
          )
          const id = await waitFor(
            () => w.evaluate(async () => (await window.api.player.libraryList())[0]?.id),
            60_000
          )
          assert.ok(id, 'Bild nicht importiert')
          await w.evaluate(async (m) => {
            await window.api.player.command({ type: 'replace', mediaIds: [m] })
            await window.api.player.command({ type: 'goto', index: 0 })
            await window.api.player.command({ type: 'pause' })
          }, id)
          const spielt = (soll) =>
            waitFor(
              async () => (await w.evaluate(() => window.api.player.getState())).playing === soll
            )
          // Pause sind zwei Balken (rect), Play ein Dreieck (polygon)
          const knopf = (symbol) =>
            waitFor(() => pg.evaluate((x) => !!document.querySelector('#play ' + x), symbol))
          assert.ok(await spielt(false))
          assert.ok(await knopf('polygon'), 'Knopf steht nicht auf Play')
          const stand = async () => (await w.evaluate(() => window.api.player.getState())).playing
          assert.ok(await doppeltNachWechsel(pg, '#play'), 'Knopf schlägt nicht um')
          await sleep(500)
          assert.equal(await stand(), true, 'zweiter Tipp hat den Player wieder angehalten')
          assert.ok(await knopf('rect'), 'Knopf steht nicht auf Pause')
          assert.ok(await doppeltNachWechsel(pg, '#play'), 'Knopf schlägt nicht zurück')
          await sleep(500)
          assert.equal(await stand(), false, 'zweiter Tipp hat den Player wieder gestartet')
          assert.ok(await knopf('polygon'), 'Knopf steht nicht auf Play')
          await w.evaluate(() => window.api.player.command({ type: 'replace', mediaIds: [] }))
        })
    ],
    [
      'Video-Player, Playlist: zweimal ✕, bevor die neue Liste da ist – nur der angetippte Titel ist weg (B40)',
      () =>
        mitVierTiteln(async (pg, [, b, c, d]) => {
          await doppelt(pg, '#playlist [data-remove="0"]')
          // der laufende Titel war gemeint: Es geht genau einen weiter
          assert.deepEqual(await nachDemEntfernen(3), { titel: [b, c, d], laeuft: b })
        })
    ],
    [
      'Video-Player, Playlist: ✕ noch einmal auf dieselbe Stelle, sobald die Liste nachgerückt ist – der nächste Titel bleibt; nach 0,3 s lässt er sich entfernen (B40)',
      () =>
        mitVierTiteln(async (pg, [, b, c, d]) => {
          // Der kürzeste Abstand, den ein schnelles WLAN erlaubt: gleich nach dem Neuzeichnen
          const getroffen = await pg.evaluate(async () => {
            const liste = document.getElementById('playlist')
            const x = liste.querySelector('[data-remove="0"]')
            x.scrollIntoView({ block: 'center' })
            const r = x.getBoundingClientRect()
            const unterDemFinger = () =>
              document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            const nachgerueckt = new Promise((fertig) => {
              new MutationObserver(() => {
                if (liste.children.length === 3) fertig(true)
              }).observe(liste, { childList: true })
              setTimeout(() => fertig(false), 5000)
            })
            unterDemFinger().click()
            if (!(await nachgerueckt)) return 'nichts, die Liste ist nicht nachgerückt'
            const knopf = unterDemFinger()
            knopf.click()
            const zeile = knopf.closest('[data-remove]')?.closest('.item')
            return zeile?.querySelector('.t').textContent ?? knopf.outerHTML.slice(0, 80)
          })
          // sonst prüfte der Schritt nichts: Dort liegt jetzt das ✕ des nächsten Titels
          assert.equal(getroffen, `1. ${b}`)
          assert.deepEqual(await nachDemEntfernen(3), { titel: [b, c, d], laeuft: b })

          await pg.evaluate(() => document.querySelector('#playlist [data-remove="0"]').click())
          assert.deepEqual(await nachDemEntfernen(2), { titel: [c, d], laeuft: c })
        })
    ],
    [
      'Video-Player, Playlist: Der zweite Tipp auf ✕ kommt gleich, die Seite hängt aber und verarbeitet ihn erst nach 0,5 s – der nächste Titel bleibt (B52)',
      () =>
        mitVierTiteln(async (pg, [, b, c, d]) => {
          const getroffen = await pg.evaluate(async () => {
            const liste = document.getElementById('playlist')
            const erstes = () => liste.querySelector('[data-remove="0"]')
            const nachgerueckt = new Promise((fertig) => {
              new MutationObserver(() => {
                if (liste.children.length === 3) fertig(true)
              }).observe(liste, { childList: true })
              setTimeout(() => fertig(false), 5000)
            })
            erstes().click()
            if (!(await nachgerueckt)) return 'nichts, die Liste ist nicht nachgerückt'
            // Ein Ereignis trägt die Zeit, zu der es entstand
            const tipp = new MouseEvent('click', { bubbles: true, cancelable: true })
            await new Promise((r) => setTimeout(r, 500))
            const zeile = erstes().closest('.item')
            erstes().dispatchEvent(tipp)
            return zeile.querySelector('.t').textContent
          })
          assert.equal(getroffen, `1. ${b}`)
          assert.deepEqual(await nachDemEntfernen(3), { titel: [b, c, d], laeuft: b })
        })
    ],
    [
      'Jingles, Pad im Modus „Toggle“: zweimal tippen startet, noch zweimal stoppt – auch wenn es dazwischen umschlägt (B68)',
      () =>
        mitSeite('jingles', async (pg) => {
          const [datei] = await w.evaluate((pfad) => window.api.jingles.import([pfad]), stille(30))
          assert.ok(datei, 'Datei nicht übernommen')
          // Belegung, wie der Jingle-Player sie speichert; sein Store ist noch nicht geladen
          await w.evaluate(
            (storedName) =>
              localStorage.setItem(
                'jingle-player',
                JSON.stringify({
                  state: {
                    banks: [
                      {
                        id: 'b1',
                        name: 'Gala',
                        pads: [
                          { id: 'p1', storedName, label: 'Tusch', mode: 'toggle', fadeMs: 200 }
                        ]
                      }
                    ],
                    currentBankId: 'b1',
                    columns: 2,
                    outputDeviceId: '',
                    soloMode: false,
                    mode: 'live'
                  },
                  version: 1
                })
              ),
            datei.storedName
          )
          await openRoute(w, '/tool/jingle-player')
          try {
            const pad = (laeuft) =>
              waitFor(() =>
                pg.evaluate((an) => {
                  const b = document.querySelector('.pad:not(.empty)')
                  return !!b && b.classList.contains('playing') === an
                }, laeuft)
              )
            assert.ok(await pad(false), 'Pad erscheint nicht')
            assert.ok(await doppeltNachWechsel(pg, '.pad:not(.empty)'), 'Pad schlägt nicht um')
            assert.ok(await pad(true), 'Jingle läuft nach zwei Tipps nicht')
            await sleep(1000) // länger als die Ausblendung
            assert.equal(
              await pg.evaluate(() => document.querySelectorAll('.pad.playing').length),
              1,
              'zweiter Tipp hat den Jingle wieder gestoppt'
            )
            assert.ok(await doppeltNachWechsel(pg, '.pad:not(.empty)'), 'Pad schlägt nicht zurück')
            assert.ok(await pad(false), 'Jingle stoppt nach zwei Tipps nicht')
            await sleep(1000)
            assert.equal(
              await pg.evaluate(() => document.querySelectorAll('.pad.playing').length),
              0,
              'zweiter Tipp hat den Jingle wieder gestartet'
            )
          } finally {
            await openRoute(w, '/')
          }
        })
    ],
    [
      'Video-Player: Bibliothek einklappen – „+ Hochladen“ bleibt an seinem Platz, ein doppelter Tipp startet keinen Titel, und nach dem Neuladen ist sie noch zu (B68)',
      () =>
        mitVierTiteln(async (pg, [a]) => {
          await pg.setViewportSize({ width: 393, height: 710 })
          const kopfzeile = () =>
            pg.evaluate(() => {
              const da = (s) => getComputedStyle(document.querySelector(s)).display !== 'none'
              const { left, right } = document.querySelector('.uploadbtn').getBoundingClientRect()
              return {
                liste: da('#library'),
                hochladen: da('.uploadbtn') && [left, right].map(Math.round).join('–'),
                zeile: document.querySelector('.libhead').offsetHeight,
                titel: document.getElementById('lib-auf').innerText.split(/\s+/).join(' ')
              }
            })
          const medien = (await w.evaluate(() => window.api.player.libraryList())).length
          const offen = await kopfzeile()
          assert.equal(offen.titel, 'Bibliothek')
          assert.equal(offen.liste, true, 'ab Werk eingeklappt')

          // Eingeklappt ist die Seite kürzer und rutscht nach. Wo dann ein Titel liegt, hängt an der
          // Schrift (unter Linux breiter): erst nachsehen, dann den Knopf genau dorthin rollen
          const tipp = await pg.evaluate(async () => {
            const knopf = document.getElementById('lib-auf')
            const mitte = (e) => {
              const r = e.getBoundingClientRect()
              return [r.left + r.width / 2, r.top + r.height / 2]
            }
            const schildWeg = () => new Promise((f) => setTimeout(f, 500))
            knopf.click()
            scrollTo(0, document.body.scrollHeight)
            const titel = mitte([...document.querySelectorAll('#playlist [data-goto]')].at(-1))[1]
            await schildWeg()
            knopf.click()
            await schildWeg()
            scrollBy(0, mitte(knopf)[1] - titel)
            const finger = mitte(knopf)
            const unterDemFinger = () => document.elementFromPoint(...finger)
            unterDemFinger().click()
            const zweiter = unterDemFinger()
            zweiter.click()
            await schildWeg()
            return [zweiter.id, !!unterDemFinger().closest('#playlist [data-goto]')]
          })
          // „true“: Dort liegt jetzt wirklich ein Titel, sonst prüfte der Schritt nichts
          assert.deepEqual(tipp, ['schild', true])
          assert.equal((await amRechner()).laeuft, a, 'der zweite Tipp hat einen Titel gestartet')

          const zu = { ...offen, liste: false, titel: `Bibliothek ${medien}` }
          assert.deepEqual(await kopfzeile(), zu)
          await pg.reload()
          assert.ok(
            await waitFor(async () => isDeepStrictEqual(await kopfzeile(), zu), 5000),
            `nach dem Neuladen: ${JSON.stringify(await kopfzeile())}`
          )
          const klappen = () => pg.evaluate(() => document.getElementById('lib-auf').click())
          await klappen()
          assert.deepEqual(await kopfzeile(), offen)
          // Schmal bricht die Kopfzeile um – dann in beiden Zuständen
          await pg.setViewportSize({ width: 320, height: 710 })
          const schmal = await kopfzeile()
          await klappen()
          assert.deepEqual(await kopfzeile(), { ...schmal, liste: false, titel: zu.titel })
          // Die Wahl ist gemerkt – wieder auf, damit der nächste Schritt nicht darüber stolpert
          await klappen()
        })
    ]
  ])

  // Alle vier Seiten zugleich, jede über ihre Weiterleitung: erst Ruhe, dann das Netz weg, ohne
  // dass eine Verbindung endet, dann wieder da.
  const seiten = {}
  const frost = {}
  const jeSeite = async (pruefen) => {
    const schlecht = []
    await Promise.all(
      Object.entries(seiten).map(async ([ns, pg]) => {
        if (!(await pruefen(pg, ns))) schlecht.push(ns)
      })
    )
    return schlecht.join(', ')
  }
  const BEDIENUNG = { player: '#play', jingles: '#stop', osc: '#grid', timer: '#toggle' }
  const osc = (connected, setName) =>
    w.evaluate((s) => window.api.osc.publish(s), {
      connected,
      setName,
      columns: 24,
      widgets: [],
      sets: [],
      currentSetId: ''
    })
  const jingles = (connected, bankName) =>
    w.evaluate((s) => window.api.jingles.publish(s), {
      connected,
      bankName,
      columns: 2,
      pads: [],
      playing: []
    })
  const mische = (shuffle) =>
    w.evaluate((s) => window.api.player.command({ type: 'setShuffle', shuffle: s }), shuffle)

  await runSteps('Handy-Steuerseiten: Verbindung nur noch scheinbar offen', [
    [
      'Ruhe: Alle vier Seiten bleiben verbunden, ohne neu aufzubauen',
      async () => {
        await timer({ type: 'resetAll' })
        await titel('Keynote')
        await mische(false)
        for (const ns of Object.keys(PORT)) {
          assert.ok(await portFree(PORT[ns]), `Port ${PORT[ns]} belegt`)
          assert.ok(await portFree(FROST[ns]), `Port ${FROST[ns]} belegt`)
          await starte(ns)
          frost[ns] = frierbareWeiterleitung(FROST[ns], PORT[ns])
          seiten[ns] = await openBrowserWindow(app, `http://127.0.0.1:${FROST[ns]}/`)
        }
        const online = async (pg, ns) => (await verbindung(pg, BEDIENUNG[ns])).online
        assert.equal(
          await jeSeite((pg, ns) => waitFor(() => online(pg, ns))),
          '',
          'verbindet nicht'
        )
        const vorher = Object.values(frost).map((f) => f.stroeme())
        // Nichts ändert sich – nur das Lebenszeichen des Rechners hält die Seiten verbunden
        await sleep(7000)
        assert.equal(await jeSeite(online), '', 'getrennt, obwohl die Verbindung steht')
        assert.deepEqual(
          Object.values(frost).map((f) => f.stroeme()),
          vorher,
          'Strom ohne Anlass neu aufgebaut'
        )
      }
    ],
    [
      'Netz weg, Verbindung bleibt offen: Banner und Sperre auf allen vier Seiten',
      async () => {
        for (const f of Object.values(frost)) f.einfrieren({ auchNeue: true })
        assert.equal(
          await jeSeite((pg, ns) =>
            waitFor(async () => {
              const v = await verbindung(pg, BEDIENUNG[ns])
              return v.offline && v.banner && !v.bedienung && v.navigation && !v.hinweise
            }, 12_000)
          ),
          '',
          'merkt den Abriss nicht'
        )
      }
    ],
    [
      'Netz zurück: Alle vier verbinden sich selbst und zeigen, was sich derweil geändert hat',
      async () => {
        await mische(true)
        await titel('Nach der Pause')
        await jingles(true, 'Zugabe')
        await osc(true, 'Licht')
        for (const f of Object.values(frost)) f.neueDurchlassen()
        // Hängt die erste neue Anfrage noch an einer toten Verbindung, braucht es einen zweiten
        // Anlauf – deshalb großzügig warten
        assert.equal(
          await jeSeite((pg, ns) =>
            waitFor(async () => {
              const v = await verbindung(pg, BEDIENUNG[ns])
              return v.online && !v.banner && v.bedienung
            }, 20_000)
          ),
          '',
          'verbindet nicht von selbst neu'
        )
        const neu = {
          player: (pg) => pg.evaluate(() => document.getElementById('shuffle').className === 'on'),
          jingles: async (pg) => (await text(pg, 'bank')) === 'Zugabe',
          osc: async (pg) => (await text(pg, 'setName')) === 'Licht',
          timer: async (pg) => (await text(pg, 'title')) === 'Nach der Pause'
        }
        assert.equal(
          await jeSeite((pg, ns) => waitFor(() => neu[ns](pg), 5000)),
          '',
          'zeigt nicht den neuen Stand'
        )
      }
    ]
  ])
  for (const pg of Object.values(seiten)) await pg.close().catch(() => {})
  for (const f of Object.values(frost)) f.close()
  await jingles(false, '')
  await osc(false, '')
  for (const ns of Object.keys(PORT)) await stoppe(ns).catch(() => {})

  await runSteps('Handy-Steuerseiten: aus heißt aus', [
    [
      'Player mitten im Hochladen aus: Die Datei kommt noch an, ein halb geschickter Befehl nicht – direkt und unter der Fernsteuer-App (B42)',
      async () => {
        if (!findFfmpeg()) throw new Skip('ffmpeg fehlt (npm run ffmpeg)')
        if (!remoteAppFree) throw new Skip('Port 8090 ist belegt (läuft eine Mottulbox?)')
        const player = () => w.evaluate(() => window.api.player.getState())
        const bibliothek = () => w.evaluate(() => window.api.player.libraryList())
        const namen = ['handy-direkt.png', 'handy-app.png']
        await mische(false)
        await starte('player')
        await starte('timer') // hält die Fernsteuer-App offen, wenn der Player aus ist
        try {
          const wege = [`http://127.0.0.1:${PORT.player}`, 'http://127.0.0.1:8090/player']
          const befehl = Buffer.from('{"type":"setShuffle","shuffle":true}')
          const befehle = wege.map((weg) => halbGeschickt(`${weg}/api/command`, befehl))
          const dateien = wege.map((weg, i) =>
            halbGeschickt(`${weg}/api/upload`, bild, { 'x-filename': namen[i] })
          )
          const ordner = join(ctx.userData, 'player-uploads')
          assert.ok(
            await waitFor(() => existsSync(ordner) && readdirSync(ordner).length === 2),
            'Uploads beginnen nicht'
          )

          await stoppe('player')
          assert.deepEqual(
            await Promise.all([...befehle, ...dateien].map((x) => x.rest())),
            ['gekappt', 'gekappt', 'angenommen', 'angenommen'],
            'Antworten auf Befehl direkt/App, Datei direkt/App'
          )
          assert.equal((await player()).shuffle, false, 'Befehl nach dem Ausschalten ausgeführt')
          assert.ok(
            await waitFor(async () => {
              const da = (await bibliothek()).map((m) => m.originalName)
              return namen.every((n) => da.includes(n))
            }, 60_000),
            'hochgeladene Bilder fehlen in der Bibliothek'
          )
        } finally {
          await stoppe('timer').catch(() => {})
          await stoppe('player').catch(() => {})
          for (const m of await bibliothek()) {
            if (namen.includes(m.originalName))
              await w.evaluate((id) => window.api.player.libraryDelete(id), m.id)
          }
        }
      }
    ]
  ])

  // Die Leiste unten am Rand (B56), wie man sie sieht: Zeilen und Füllung des Balkens (0..1).
  // `mitschreiben` hält jede Änderung fest – zwischen zwei Blicken des Tests liegen sonst Schritte.
  const mitschreiben = (pg) =>
    pg.evaluate(() => {
      window.__leiste = []
      const lies = () => {
        const e = document.getElementById('uprog')
        const b = document.getElementById('upbalken')
        // ausgeblendet liefert innerText trotzdem alles, was darin steht
        const da = getComputedStyle(e).display !== 'none'
        const stand = {
          zeilen: da ? e.innerText.split(/\n+/).filter(Boolean) : [],
          balken: da && b ? b.offsetWidth / b.parentElement.offsetWidth : null
        }
        if (JSON.stringify(window.__leiste.at(-1)) !== JSON.stringify(stand))
          window.__leiste.push(stand)
      }
      new MutationObserver(lies).observe(document.getElementById('uprog'), {
        ...{ subtree: true, childList: true, characterData: true, attributes: true }
      })
      lies()
    })
  const verlauf = (pg) => pg.evaluate(() => window.__leiste)
  const jetzt = async (pg) => (await verlauf(pg)).at(-1).zeilen
  const kurz = (v) => JSON.stringify([...v.slice(0, 4), '…', ...v.slice(-4)])
  /**
   * Player-Seite in Handygröße, die Leitung des Handys gebremst auf `tempo` Bytes je Sekunde (-1 =
   * gar nicht). Über die Seite selbst: `session.enableNetworkEmulation` bremst das Hochladen nicht
   * (gemessen: 14 MB in 0,3 s statt in 7).
   */
  const mitHandy = (tempo, lauf) =>
    mitSeite('player', async (pg) => {
      const { player } = await w.evaluate(() => window.api.getSettings())
      const stelle = (p) => w.evaluate((s) => window.api.setSettings({ player: s }), p)
      await pg.setViewportSize({ width: 393, height: 710 })
      const cdp = await app.context().newCDPSession(pg)
      await cdp.send('Network.emulateNetworkConditions', {
        ...{ offline: false, latency: 0, downloadThroughput: -1 },
        uploadThroughput: tempo
      })
      try {
        await stelle({ loudnormEnabled: true, wallWidth: 320, wallHeight: 180 })
        await mitschreiben(pg)
        await lauf(pg)
      } finally {
        await stelle({
          loudnormEnabled: player.loudnormEnabled ?? false,
          wallWidth: player.wallWidth,
          wallHeight: player.wallHeight
        })
        // Was hier noch rechnet oder zu melden ist, stünde sonst im nächsten Schritt am Handy
        await w.evaluate(async () => {
          for (const j of await window.api.player.convertList())
            await window.api.player.convertCancel(j.id)
          await window.api.player.convertClearFinished()
        })
        await pg.evaluate(() => localStorage.removeItem('av-uploads'))
      }
    })

  await runSteps('Handy-Steuerseiten: Hochladen', [
    [
      'Video-Player: Balken und Prozent steigen, bevor die Datei ganz da ist; danach zeigt dieselbe Leiste, was der Rechner damit macht, auch nach dem Neuladen der Seite (B56)',
      async () => {
        const ffmpeg = findFfmpeg()
        if (!ffmpeg) throw new Skip('ffmpeg fehlt (npm run ffmpeg)')
        // 15 min unkomprimierter Ton: 14 MB zum Hochladen, und die Lautheit zu messen dauert Sekunden
        const name = 'Langer Ton.mov'
        const datei = join(ctx.userData, name)
        execFileSync(ffmpeg, [
          ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=navy:s=64x36:r=1:d=900'],
          ...['-f', 'lavfi', '-i', 'sine=f=440:r=8000:d=900'],
          ...['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'],
          ...['-c:a', 'pcm_s16le', datei]
        ])
        const { size } = statSync(datei)
        const ordner = join(ctx.userData, 'player-uploads')
        await mitHandy(2_000_000, async (pg) => {
          const bibliothekOben = () =>
            pg.evaluate(() => document.getElementById('library').getBoundingClientRect().top)
          const oben = await bibliothekOben()
          await pg.locator('#file').setInputFiles(datei)

          const unterwegs = await waitFor(async () => {
            const prozent = Number(/^(\d+) %$/.exec((await jetzt(pg))[1])?.[1])
            return prozent >= 20 && prozent <= 80 && prozent
          }, 10_000)
          assert.ok(unterwegs, `kein Fortschritt beim Hochladen: ${kurz(await verlauf(pg))}`)
          const [halb] = readdirSync(ordner).filter((d) => d.endsWith('.unfertig'))
          assert.ok(halb, `bei ${unterwegs} % lädt am Rechner nichts`)
          assert.ok(statSync(join(ordner, halb)).size < size, `bei ${unterwegs} % schon ganz da`)
          assert.equal(await bibliothekOben(), oben, 'die Bibliothek verrutscht')

          assert.ok(
            await waitFor(
              async () => (await jetzt(pg))[0] === `Misst die Lautheit · ${name}`,
              30_000
            ),
            `danach steht da: ${kurz(await verlauf(pg))}`
          )
          const alles = await verlauf(pg)
          const laedt = alles.filter((s) => s.zeilen[0] === `Lädt ${name}`)
          const prozente = laedt.map((s) => Number.parseInt(s.zeilen[1], 10))
          assert.ok(new Set(prozente).size >= 10, `springt: ${prozente}`)
          assert.deepEqual(
            prozente,
            [...prozente].sort((a, b) => a - b),
            'geht rückwärts'
          )
          for (const s of laedt)
            assert.ok(
              Math.abs(s.balken - Number.parseInt(s.zeilen[1], 10) / 100) < 0.02,
              `Balken und Zahl passen nicht zusammen: ${JSON.stringify(s)}`
            )
          const tempi = laedt.flatMap((s) => {
            const t =
              /^\d+(?:,\d)? MB von 14 MB · (\d+,\d) MB\/s · (?:noch etwa \d+ s|gleich da)$/.exec(
                s.zeilen[2]
              )
            return t ? [Number(t[1].replace(',', '.'))] : []
          })
          // Gebremst auf 2 000 000 Bytes je Sekunde, das sind 1,9 MB/s (B68)
          assert.ok(
            tempi.length > 0 && tempi.every((t) => t > 1.2 && t < 2.7),
            `Tempo oder Restzeit fehlen oder stimmen nicht: ${laedt.map((s) => s.zeilen[2]).join(' | ')}`
          )
          const anlassen = alles.filter((s) => s.zeilen.at(-1)?.startsWith('Display anlassen'))
          assert.deepEqual(
            anlassen,
            laedt,
            'der Hinweis aufs Display steht nicht genau beim Hochladen'
          )

          await pg.reload()
          await mitschreiben(pg)
          assert.ok(
            await waitFor(async () => (await jetzt(pg))[0] === `Fertig · ${name}`, 90_000),
            `nach dem Neuladen steht da: ${kurz(await verlauf(pg))}`
          )
          const danach = [...new Set((await verlauf(pg)).map((s) => s.zeilen[0]))]
          assert.ok(
            danach.includes(`Rechnet um · ${name}`),
            `nach dem Neuladen kam nur: ${danach.join(' | ')}`
          )
          assert.ok(
            await waitFor(async () => !(await sichtbar(pg, 'uprog')), 10_000),
            'bleibt stehen'
          )
        })
      }
    ],
    [
      'Video-Player: Scheitert der Import, steht der Grund am Handy, bis man ihn wegtippt – ein doppelter Tipp auf ✕ trifft nichts darunter (B56)',
      async () => {
        if (!findFfmpeg()) throw new Skip('ffmpeg fehlt (npm run ffmpeg)')
        const datei = join(ctx.userData, 'Kaputt.mp4')
        writeFileSync(datei, 'kein Video')
        await mitHandy(-1, async (pg) => {
          await pg.locator('#file').setInputFiles(datei)
          const gescheitert = await waitFor(async () => {
            const alle = await w.evaluate(() => window.api.player.convertList())
            return alle.find((j) => j.status === 'error' && j.sourcePath.endsWith('Kaputt.mp4'))
          }, 30_000)
          assert.ok(gescheitert, 'der Import scheitert nicht')
          const erwartet = `Kaputt.mp4 – ${gescheitert.error}`
          assert.ok(
            await waitFor(async () => (await jetzt(pg))[0] === erwartet, 5000),
            `statt „${erwartet}“ steht da: ${kurz(await verlauf(pg))}`
          )
          await sleep(7000) // „Fertig“ ginge nach 6 s von selbst
          assert.equal((await jetzt(pg))[0], erwartet, 'der Grund ist von selbst verschwunden')

          const tipp = await pg.evaluate(async () => {
            const r = document.getElementById('upweg').getBoundingClientRect()
            const unterDemFinger = () =>
              document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            const erster = unterDemFinger()
            erster.click()
            const zweiter = unterDemFinger().id
            await new Promise((f) => setTimeout(f, 500))
            return [erster.id, zweiter, unterDemFinger().id]
          })
          assert.deepEqual(tipp.slice(0, 2), ['upweg', 'schild'])
          assert.notEqual(tipp[2], 'schild', 'die Seite bleibt gesperrt')
          assert.equal(await sichtbar(pg, 'uprog'), false, 'die Meldung steht noch da')
        })
      }
    ]
  ])

  await runSteps('Handy-Steuerseiten: am Rechner gelöscht', [
    [
      'Video-Player: Das Medium verschwindet auch am Handy; gespeicherte Playlists zählen weniger. Ein Tipp zeigt sie nur, erst „Starten“ bringt sie auf die Wand – ohne ein einziges Medium geht das nicht (B48, B64)',
      () =>
        mitVierTiteln(async (pg, [, b, c]) => {
          const [idA, idB, idC, idD] = await w.evaluate(async () =>
            (await window.api.player.getState()).playlist.map((m) => m.id)
          )
          const loesche = (id) => w.evaluate((i) => window.api.player.libraryDelete(i), id)
          const speichere = (savedPlaylists) =>
            w.evaluate(
              (p) => window.api.setSettings({ player: { savedPlaylists: p } }),
              savedPlaylists
            )
          const tippe = (i) =>
            pg.evaluate((n) => document.querySelectorAll('#playlists .chip')[n].click(), i)
          // Reiter („▶ Gala 3“), Medien der Bibliothek, Titel in der Liste und „Starten“
          const erwarte = async (reiter, medien, liste, starten) => {
            const soll = { reiter, medien, liste, starten }
            const ist = () =>
              pg.evaluate(() => {
                const s = document.getElementById('starten')
                const fehlt = !s || getComputedStyle(s).display === 'none'
                return {
                  reiter: [...document.querySelectorAll('#playlists .chip')].map((k) => {
                    const zahl = k.querySelector('.n').textContent
                    const name = k.textContent.slice(0, -zahl.length)
                    return `${k.querySelector('svg') ? '▶ ' : ''}${name} ${zahl}`
                  }),
                  medien: document.querySelectorAll('#library .item').length,
                  liste: document.querySelectorAll('#playlist .item').length,
                  starten: fehlt ? 'fehlt' : s.disabled ? 'gesperrt' : 'frei'
                }
              })
            await waitFor(async () => isDeepStrictEqual(await ist(), soll), 5000)
            assert.deepEqual(await ist(), soll)
          }

          try {
            await speichere([
              { name: 'Gala', mediaIds: [idA, idB, idC] },
              { name: 'Pause', mediaIds: [idD] }
            ])
            // Was gelöscht wird, steht nicht in der Liste: Sonst käme mit ihr auch ein neuer Stand
            await w.evaluate(
              (ids) => window.api.player.command({ type: 'replace', mediaIds: ids }),
              [idB, idC]
            )
            // Aus den Schritten davor liegt vielleicht noch etwas in der Bibliothek
            const n = await w.evaluate(async () => (await window.api.player.libraryList()).length)
            await erwarte(['▶ Ohne Namen 2', 'Gala 3', 'Pause 1'], n, 2, 'fehlt')
            await loesche(idA)
            await erwarte(['▶ Ohne Namen 2', 'Gala 2 von 3', 'Pause 1'], n - 1, 2, 'fehlt')
            await loesche(idD)
            const reiter = ['▶ Ohne Namen 2', 'Gala 2 von 3', 'Pause 0 von 1']
            await erwarte(reiter, n - 2, 2, 'fehlt')

            await w.evaluate(() => window.api.player.command({ type: 'goto', index: 1 }))
            await tippe(2)
            await erwarte(reiter, n - 2, 0, 'gesperrt')
            await tippe(1)
            await erwarte(reiter, n - 2, 2, 'frei')
            const hoehen = () =>
              pg.evaluate(() =>
                [...document.querySelectorAll('#playlist .item')].map((z) =>
                  Math.round(z.getBoundingClientRect().height)
                )
              )
            const angesehen = await hoehen()
            await sleep(400)
            assert.deepEqual(await amRechner(), { titel: [b, c], laeuft: c }, 'nur angesehen')
            // Starten: was noch da ist, von vorn
            await pg.evaluate(() => document.getElementById('starten').click())
            await waitFor(async () => (await amRechner()).laeuft === b, 5000)
            assert.deepEqual(await amRechner(), { titel: [b, c], laeuft: b })
            await erwarte(['▶ Gala 2 von 3', 'Pause 0 von 1'], n - 2, 2, 'fehlt')
            // gleich hoch: Der zweite Tipp eines doppelten träfe sonst einen anderen Titel
            assert.deepEqual(await hoehen(), angesehen)
            // ein Tipp auf einen Titel startet ab dort
            await w.evaluate(() => window.api.player.command({ type: 'clear' }))
            await erwarte(['Ohne Namen 0', 'Gala 2 von 3', 'Pause 0 von 1'], n - 2, 0, 'fehlt')
            await tippe(1)
            await pg.evaluate(() => document.querySelectorAll('#playlist .item')[1].click())
            await waitFor(async () => (await amRechner()).laeuft === c, 5000)
            assert.deepEqual(await amRechner(), { titel: [b, c], laeuft: c })
          } finally {
            await speichere([])
          }
        })
    ],
    [
      'Video-Player: Kam ein Medium vom Handy, geht sein Original mit – das der anderen Datei bleibt (B49)',
      async () => {
        if (!findFfmpeg()) throw new Skip('ffmpeg fehlt (npm run ffmpeg)')
        const bibliothek = () => w.evaluate(() => window.api.player.libraryList())
        const loesche = (m) => w.evaluate((id) => window.api.player.libraryDelete(id), m.id)
        const namen = ['geht.png', 'bleibt.png']
        await starte('player')
        try {
          for (const name of namen) {
            const datei = halbGeschickt(HOCHLADEN, bild, { 'x-filename': name })
            assert.equal(await datei.rest(), 'angenommen')
          }
          const medien = await waitFor(async () => {
            const alle = await bibliothek()
            const da = namen.flatMap((n) => alle.filter((m) => m.originalName === n))
            return da.length === 2 && da
          }, 60_000)
          assert.ok(medien, 'hochgeladene Bilder fehlen in der Bibliothek')
          const [geht, bleibt] = medien
          for (const m of medien)
            assert.ok(existsSync(m.sourcePath), `kein Original: ${m.sourcePath}`)
          await loesche(geht)
          assert.ok(
            await waitFor(() => !existsSync(dirname(geht.sourcePath)), 10_000),
            'Original liegt noch da'
          )
          assert.ok(existsSync(bleibt.sourcePath), 'das Original der anderen Datei ist mit weg')
        } finally {
          for (const m of await bibliothek()) if (namen.includes(m.originalName)) await loesche(m)
          await stoppe('player').catch(() => {})
        }
      }
    ]
  ])

  await runSteps('Handy-Steuerseiten: Verbindung weg und zurück', [
    [
      'Video-Player: Banner und Sperre, danach „Zufall“ wie am Rechner umgestellt',
      async () => {
        assert.ok(await portFree(PORT.player), `Port ${PORT.player} belegt`)
        await starte('player')
        await w.evaluate(() => window.api.player.command({ type: 'setShuffle', shuffle: false }))
        try {
          await abrissUndRueckkehr({
            ns: 'player',
            bedienung: '#play',
            vorher: async (pg) =>
              (await pg.evaluate(() => document.getElementById('shuffle').className)) === '',
            derweil: () =>
              w.evaluate(() => window.api.player.command({ type: 'setShuffle', shuffle: true })),
            danach: async (pg) =>
              (await pg.evaluate(() => document.getElementById('shuffle').className)) === 'on'
          })
        } finally {
          await stoppe('player').catch(() => {})
        }
      }
    ],
    [
      'Jingles: Banner und Sperre, danach Jingle-Player geöffnet und die Bank zu sehen',
      async () => {
        assert.ok(await portFree(PORT.jingles), `Port ${PORT.jingles} belegt`)
        await starte('jingles')
        try {
          await abrissUndRueckkehr({
            ns: 'jingles',
            bedienung: '#stop',
            // Werkzeug zu: Hinweis „nicht geöffnet“ (ohne Verbindung verschwindet er)
            vorher: (pg) => sichtbar(pg, 'warn'),
            derweil: async () => {
              await openRoute(w, '/tool/jingle-player')
              await handyKnopf().waitFor({ timeout: 15_000 })
            },
            danach: async (pg) => !(await sichtbar(pg, 'warn')) && (await text(pg, 'bank')) !== ''
          })
        } finally {
          await openRoute(w, '/')
          await stoppe('jingles').catch(() => {})
        }
      }
    ],
    [
      'OSC: Banner und Sperre, danach OSC-Steuerung geöffnet und das Set zu sehen',
      async () => {
        assert.ok(await portFree(PORT.osc), `Port ${PORT.osc} belegt`)
        await starte('osc')
        try {
          await abrissUndRueckkehr({
            ns: 'osc',
            bedienung: '#grid',
            vorher: (pg) => sichtbar(pg, 'warn'),
            derweil: async () => {
              await openRoute(w, '/tool/osc-control')
              await handyKnopf().waitFor({ timeout: 15_000 })
            },
            danach: async (pg) =>
              !(await sichtbar(pg, 'warn')) && (await text(pg, 'setName')) !== ''
          })
        } finally {
          await openRoute(w, '/')
          await stoppe('osc').catch(() => {})
        }
      }
    ],
    [
      'Stage-Timer: Banner und Sperre, danach der neue Abschnitt',
      async () => {
        assert.ok(await portFree(PORT.timer), `Port ${PORT.timer} belegt`)
        await titel('Keynote')
        await starte('timer')
        try {
          await abrissUndRueckkehr({
            ns: 'timer',
            bedienung: '#toggle',
            vorher: async (pg) => (await text(pg, 'title')) === 'Keynote',
            derweil: () => titel('Nach der Pause'),
            danach: async (pg) => (await text(pg, 'title')) === 'Nach der Pause'
          })
        } finally {
          await stoppe('timer').catch(() => {})
        }
      }
    ],
    [
      'Unter der Fernsteuer-App (:8090/timer/): Werkzeug aus und wieder an, verbindet sich selbst',
      async () => {
        if (!remoteAppFree) throw new Skip('Port 8090 ist belegt (läuft eine Mottulbox?)')
        // Der Player hält die Fernsteuer-App offen, während die Timer-Fernsteuerung aus ist –
        // so wie am Handy, wenn am Rechner nur ein Werkzeug abgeschaltet wird
        await starte('player')
        await starte('timer')
        try {
          const up = await waitFor(() =>
            fetch('http://127.0.0.1:8090/', { signal: AbortSignal.timeout(3000) }).then(
              (r) => r.ok,
              () => false
            )
          )
          if (!up) throw new Skip('Fernsteuer-App läuft nicht')
          await titel('Keynote')
          await abrissUndRueckkehr({
            ns: 'timer',
            url: 'http://127.0.0.1:8090/timer/',
            bedienung: '#toggle',
            vorher: async (pg) => (await text(pg, 'title')) === 'Keynote',
            derweil: () => titel('Nach der Pause'),
            danach: async (pg) => (await text(pg, 'title')) === 'Nach der Pause'
          })
        } finally {
          await stoppe('timer').catch(() => {})
          await stoppe('player').catch(() => {})
        }
      }
    ]
  ])
} finally {
  await ctx.close()
}

// Eine eigene App: Fragt sie beim Beenden nicht nach, ist sie danach zu.
const laedt = await launchApp()
try {
  const proc = laedt.app.process()
  let datei = null
  // Die letzte Zeile des Wachhaltens, nicht irgendeine (Muster e2e/haertung.mjs)
  const wachZeile = () =>
    readFileSync(join(laedt.userData, 'avtoolbox-debug.log'), 'utf8')
      .split(/\r?\n/)
      .filter((z) => z.includes('[wach]'))
      .pop() ?? ''

  await runSteps('Handy-Steuerseiten: Fernsteuerung aus, eine Datei lädt noch', [
    [
      'Der Rechner bleibt wach (B47)',
      async () => {
        const ordner = join(laedt.userData, 'player-uploads')
        await laedt.page.evaluate((p) => window.api.player.remoteStart(p), PORT.player)
        datei = halbGeschickt(HOCHLADEN, bild, { 'x-filename': 'unterwegs.png' })
        assert.ok(
          await waitFor(() => existsSync(ordner) && readdirSync(ordner).length === 1),
          'Upload beginnt nicht'
        )
        await laedt.page.evaluate(() => window.api.player.remoteStop())
        assert.ok(
          await waitFor(
            () =>
              /Rechner bleibt wach: Video-Player: 1 Datei vom Handy lädt noch$/.test(wachZeile()),
            15_000
          ),
          `im Protokoll steht: „${wachZeile()}“`
        )
      }
    ],
    [
      '„Wirklich beenden?“ nennt die Datei; nach „Abbrechen“ kommt sie an, dann darf der Rechner wieder schlafen (B47)',
      async () => {
        await laedt.app.evaluate(({ app, dialog }) => {
          globalThis.__rueckfragen = []
          dialog.showMessageBox = async (...args) => {
            const o = args.length > 1 ? args[1] : args[0]
            globalThis.__rueckfragen.push(o.detail)
            return { response: 1, checkboxChecked: false } // Abbrechen
          }
          setTimeout(() => app.quit(), 0)
        })
        const beendet = () => proc.exitCode !== null || proc.signalCode !== null
        const fragen = await waitFor(async () => {
          const f = await laedt.app.evaluate(() => globalThis.__rueckfragen).catch(() => [])
          return f.length ? f : null
        }, 5000)
        assert.ok(fragen, `keine Rückfrage beim Beenden${beendet() ? ', die App ist zu' : ''}`)
        // Sonst läuft nichts: Ohne den Upload fragte die App nicht
        assert.equal(fragen[0].split('\n\n')[0], '• Video-Player: 1 Datei vom Handy lädt noch')
        await sleep(500)
        assert.ok(!beendet(), 'App trotz „Abbrechen“ beendet')
        assert.equal(await datei.rest(), 'angenommen')
        assert.ok(
          await waitFor(() => /Energiesparen wieder frei/.test(wachZeile()), 60_000),
          `nach dem Hochladen steht im Protokoll: „${wachZeile()}“`
        )
      }
    ]
  ])
} finally {
  await laedt.close()
}

// Noch eine eigene: Sie wird mittendrin beendet und startet im selben Benutzerordner noch einmal.
await runSteps('Handy-Steuerseiten: App beim Hochladen beendet', [
  [
    'Nach dem nächsten Start ist die halbe Datei weg, die ganze liegt noch da (B44); ein über 30 Tage altes Original, das kein Medium nennt, geht mit (B49)',
    async () => {
      const userData = mkdtempSync(join(tmpdir(), 'mottulbox-e2e-hochladen-'))
      writeFileSync(join(userData, 'settings.json'), JSON.stringify({ ytdlpAutoUpdate: false }))
      const ordner = join(userData, 'player-uploads')
      try {
        const vorher = await launchApp({ userData })
        try {
          await vorher.page.evaluate((p) => window.api.player.remoteStart(p), PORT.player)
          const ganz = halbGeschickt(HOCHLADEN, bild, { 'x-filename': 'ganz.png' })
          assert.equal(await ganz.rest(), 'angenommen')
          halbGeschickt(HOCHLADEN, bild, { 'x-filename': 'halb.png' })
          assert.ok(await waitFor(() => readdirSync(ordner).length === 2), 'Upload beginnt nicht')
        } finally {
          await vorher.close()
        }
        assert.equal(readdirSync(ordner).length, 2, 'es blieb nichts Halbes liegen')
        // Von früher: Das Medium ist längst gelöscht, sein Original blieb
        const alt = join(ordner, randomUUID())
        const lange = new Date(Date.now() - 40 * 86_400_000)
        mkdirSync(alt)
        writeFileSync(join(alt, 'alt.png'), bild)
        utimesSync(alt, lange, lange)

        const danach = await launchApp({ userData })
        try {
          assert.ok(
            await waitFor(() => !existsSync(alt), 10_000),
            'das alte Original liegt noch da'
          )
        } finally {
          await danach.close()
        }
        const dateien = readdirSync(ordner, { recursive: true, withFileTypes: true })
          .filter((d) => d.isFile())
          .map((d) => join(d.parentPath, d.name))
        assert.equal(readdirSync(ordner).length, 1, `liegt noch da: ${dateien.join(', ')}`)
        assert.ok(dateien[0].endsWith('ganz.png'), dateien[0])
        assert.ok(readFileSync(dateien[0]).equals(bild), 'das Original hat sich verändert')
      } finally {
        aufraeumen(userData)
      }
    }
  ]
])
