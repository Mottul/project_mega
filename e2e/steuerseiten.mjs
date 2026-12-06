// Handy-Steuerseiten bei Verbindungsverlust (Paket B16): Alle vier Seiten zeigen einen Abriss
// gleich – Punkt in der Kopfzeile „getrennt“, nach 2 s das Banner „Keine Verbindung zur
// Mottulbox …“, die Bedienung gesperrt (nur Startseite und Vollbild bleiben frei). Kommt die
// Verbindung zurück, verbindet sich die Seite selbst und zeigt, was sich derweil am Rechner
// geändert hat – ohne neu zu laden. Die Bühnen-Anzeige (derselbe Baustein) prüft timer.mjs.
//
// Die Seiten laufen in unsichtbaren Fenstern ohne Preload-Brücke (wie der Browser eines Handys);
// die Ports weichen von den Standardports ab, damit eine laufende Mottulbox nicht stört. Nichts
// spielt Ton, kein Fenster geht im Vollbild auf.

import assert from 'node:assert/strict'
import {
  launchApp,
  openBrowserWindow,
  openRoute,
  portFree,
  runSteps,
  Skip,
  waitFor
} from './harness.mjs'

const PORT = { player: 18201, jingles: 18202, osc: 18203, timer: 18204 }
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

try {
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
