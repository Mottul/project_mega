import { describe, expect, it } from 'vitest'
import { JINGLE_MOBILE_PAGE } from '../jingle/jingleRemotePage'
import { OSC_MOBILE_PAGE } from '../osc/oscRemotePage'
import { MOBILE_PAGE } from '../player/remotePage'
import { REMOTE_APP_PAGE } from './remoteAppPage'
import { CONN_BANNER, CONN_DOT, CONN_SCRIPT, HOME_BUTTON, pwaHead, pwaManifest } from './remotePwa'
import { TIMER_DISPLAY_PAGE } from '../timer/timerDisplayPage'
import { TIMER_MOBILE_PAGE } from '../timer/timerRemotePage'

const PAGES = {
  jingle: JINGLE_MOBILE_PAGE,
  osc: OSC_MOBILE_PAGE,
  player: MOBILE_PAGE,
  timer: TIMER_MOBILE_PAGE,
  app: REMOTE_APP_PAGE
}

function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])
}

describe('Steuerseiten als Web-App', () => {
  for (const [name, html] of Object.entries(PAGES)) {
    describe(name, () => {
      it('bindet Manifest, Home-Bildschirm-Icon und Vollbild-Start ein', () => {
        expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest">')
        expect(html).toContain('<link rel="apple-touch-icon" href="/icon-180.png">')
        expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes">')
        expect(html).toContain('data-fs=')
      })

      it('spricht die API relativ an (läuft so auch unter /<id>/)', () => {
        expect(html).not.toMatch(/['"]\/api\//)
        expect(html).not.toMatch(/['"]\/media\//)
      })

      it('enthält nur syntaktisch gültige Skripte', () => {
        // Template-Literale verschlucken Backslashes still – hier fiele das auf.
        const scripts = inlineScripts(html)
        expect(scripts.length).toBeGreaterThanOrEqual(2)
        for (const js of scripts) expect(() => new Function(js)).not.toThrow()
      })
    })
  }

  it('Steuerseiten bieten den Weg zurück zur Startseite', () => {
    for (const html of [JINGLE_MOBILE_PAGE, OSC_MOBILE_PAGE, MOBILE_PAGE, TIMER_MOBILE_PAGE]) {
      expect(html).toContain(HOME_BUTTON)
    }
  })

  it('Manifest startet die gemeinsame Startseite im Vollbild', () => {
    const m = JSON.parse(pwaManifest()) as Record<string, unknown>
    expect(m).toMatchObject({ start_url: '/', scope: '/', display: 'fullscreen' })
    expect(m.icons).toEqual([
      expect.objectContaining({ src: '/icon-192.png', sizes: '192x192' }),
      expect.objectContaining({ src: '/icon-512.png', sizes: '512x512' })
    ])
  })
})

// Paket B16: Jede Seite meldet einen Abriss gleich – über den Baustein in remotePwa.ts, nicht
// mit eigenem EventSource oder eigenem Abruf von api/state.
describe('Verbindung zur Mottulbox', () => {
  const STEUERSEITEN = {
    jingle: JINGLE_MOBILE_PAGE,
    osc: OSC_MOBILE_PAGE,
    player: MOBILE_PAGE,
    timer: TIMER_MOBILE_PAGE
  }
  /** Seite ohne die gemeinsamen Kopf-Tags (die den Baustein selbst enthalten) */
  const ohneKopf = (html: string): string =>
    html.replace(pwaHead(), '').replace(pwaHead('#09090b'), '')

  for (const [name, html] of Object.entries(STEUERSEITEN)) {
    it(`${name}: Punkt und Banner aus dem Baustein in der Kopfzeile, keine eigene Verbindung`, () => {
      const kopf = /<header[^>]*>([\s\S]*?)<\/header>/.exec(html)?.[1] ?? ''
      expect(kopf).toContain(CONN_DOT)
      expect(kopf).toContain(CONN_BANNER)
      expect(html).toContain('mbVerbindung({')
      expect(ohneKopf(html)).not.toMatch(/EventSource\s*\(/)
      expect(ohneKopf(html)).not.toMatch(/fetch\(\s*['"]api\/state/)
      // der alte Punkt (je Seite eine andere Bedeutung) ist weg
      expect(html).not.toContain('id="dot"')
    })

    // Paket B21: Der Server meldet sich auf jedem Strom mindestens jede Sekunde (remoteHttp.ts)
    it(`${name}: 3 s Stille heißt getrennt, auch wenn der Browser den Strom für offen hält`, () => {
      expect(html).toMatch(/mbVerbindung\(\{[^}]*staleMs:3000/)
    })
  }

  it('Hinweise des Werkzeugs verschwinden ohne Verbindung (unbekannt)', () => {
    for (const html of [JINGLE_MOBILE_PAGE, OSC_MOBILE_PAGE, TIMER_MOBILE_PAGE]) {
      expect(html).toMatch(/<div id="warn" data-online-only>/)
    }
  })

  it('Bühnen-Anzeige: derselbe Baustein, mit Lebenszeichen-Prüfung', () => {
    expect(TIMER_DISPLAY_PAGE).toContain(CONN_SCRIPT)
    expect(TIMER_DISPLAY_PAGE).toContain(CONN_BANNER)
    expect(TIMER_DISPLAY_PAGE).toMatch(/mbVerbindung\(\{[^}]*staleMs:3000/)
    expect(TIMER_DISPLAY_PAGE.replace(CONN_SCRIPT, '')).not.toMatch(/EventSource\s*\(/)
    expect(TIMER_DISPLAY_PAGE).not.toContain('id="conn"')
  })
})

describe('Kopf-Tags', () => {
  it('bringen den Verbindungs-Baustein mit (Skript und Stil)', () => {
    expect(pwaHead()).toContain(CONN_SCRIPT)
    expect(pwaHead()).toContain('html.mb-offline #mb-conn{display:block}')
  })
})
