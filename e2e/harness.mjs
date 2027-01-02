// E2E-Harness: startet die GEBAUTE App (out/, `npm run e2e` baut vorher) über Playwright
// und räumt danach auf. Bewusst nur playwright-core (Electron-Treiber) – es werden keine
// Browser heruntergeladen.
//
// Jeder Lauf bekommt ein frisches userData-Verzeichnis: so landen weder Einstellungen noch
// Werkzeug-Stände des Entwicklers im Test, und die laufende eigene App bleibt unberührt.

import { _electron as electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const require = createRequire(import.meta.url)

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Temp-Ordner eines Laufs löschen. Unter Windows halten gerade beendete Prozesse oder der
 * Virenscanner Dateien kurz fest (EPERM/EBUSY) – mehrmals versuchen, und klappt es nicht, den
 * Ordner liegen lassen: Aufräumen darf nie einen grünen Lauf rot machen.
 */
export function aufraeumen(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  } catch (err) {
    console.log(`[e2e] Temp-Ordner bleibt liegen (${err.code ?? err}): ${dir}`)
  }
}

/**
 * E2E_DEV=1: die Oberfläche wie bei `npm run dev`, aus dem Vite-Server statt aus out/ – mit der
 * Entwicklungsfassung von React, die jeden Effekt erst zur Probe startet (StrictMode). Was sich nur
 * einmal anbinden lässt, bricht nur dort: Ein <video> hing am verworfenen Ton-Kontext, NDI und Stream
 * standen still, und jeder Lauf mit der gebauten App war grün (B66). main und Preload kommen aus out/.
 */
let devServer = null
async function devAdresse() {
  devServer ??= (async () => {
    const { resolveConfig } = await import('electron-vite')
    const { createServer, mergeConfig } = await import('vite')
    const { config } = await resolveConfig({ root }, 'serve', 'development')
    const server = await createServer(
      mergeConfig(config.renderer, {
        // eigener Zwischenspeicher und Port: Nebenher darf `npm run dev` laufen
        cacheDir: join(root, 'node_modules', '.vite-e2e'),
        logLevel: 'error',
        server: { port: 5290, hmr: false, watch: null }
      })
    )
    await server.listen()
    server.httpServer.unref() // sonst endete der Lauf nicht
    return server.resolvedUrls.local[0]
  })()
  return devServer
}

/**
 * Startet die App. `env` ergänzt die Umgebung, `args` kommt vor dem Projektordner.
 * `userData`: vorhandenen Ordner weiterverwenden (Neustart nachstellen) – der Aufrufer räumt ihn
 * dann selbst auf. `settings` ergänzt die Start-Einstellungen eines frischen Ordners.
 * `executablePath`: die gepackte App (`e2e/paket.mjs`) statt Electron mit dem Projektordner.
 * Liefert { app, page, userData, close } – `page` ist das Hauptfenster.
 */
/** So lange darf das Beenden einer App am Ende eines Skripts dauern */
const CLOSE_TIMEOUT_MS = 20_000

export async function launchApp({
  env = {},
  args = [],
  userData: given,
  settings = {},
  executablePath
} = {}) {
  let userData = given
  if (!userData) {
    userData = mkdtempSync(join(tmpdir(), 'mottulbox-e2e-'))
    // Ohne die yt-dlp-Prüfung beim Start: Sie lädt yt-dlp aus dem Netz und startet es. Schloss
    // ein kurzes Skript die App mittendrin, blieb yt-dlp.exe unter Windows gesperrt, und das
    // Aufräumen brach den ganzen E2E-Lauf ab (CI rot, Oktober 2026). youtube.mjs macht es selbst.
    writeFileSync(
      join(userData, 'settings.json'),
      JSON.stringify({ ytdlpAutoUpdate: false, ...settings })
    )
  }
  const full = { ...process.env, ...env }
  // Die gepackte App lädt nur ihre eigene Oberfläche (devServerUrl in windows/windowPolicy.ts)
  if (process.env.E2E_DEV && !executablePath) full.ELECTRON_RENDERER_URL = await devAdresse()
  // Von einer Electron-Umgebung (z. B. der Claude-Desktop-App) geerbt, würde die Binary als
  // reines Node starten statt als App.
  delete full.ELECTRON_RUN_AS_NODE
  // Linux (Container/CI): ohne Chromium-Sandbox und mit virtuellem Display (xvfb-run).
  const sandbox = process.platform === 'linux' ? ['--no-sandbox'] : []
  const app = await electron.launch({
    // Die gepackte App lädt ihr app.asar selbst – ohne Projektordner als Argument
    executablePath: executablePath ?? require('electron'),
    args: [...sandbox, `--user-data-dir=${userData}`, ...args, ...(executablePath ? [] : [root])],
    env: full
  })
  // gleich hier holen: Hat sich die App schon selbst beendet (Hauptfenster zu, shutdown.mjs),
  // wirft app.process() in Playwright („reading '_object'“ – CI rot unter Windows und macOS)
  const proc = app.process()
  // E2E_DEBUG=1: Ausgabe und Ende des main-Prozesses mitschreiben (Abstürze, Fehler im main)
  if (process.env.E2E_DEBUG) {
    proc.stdout?.on('data', (d) => process.stdout.write(`[main] ${d}`))
    proc.stderr?.on('data', (d) => process.stdout.write(`[main!] ${d}`))
    proc.on('exit', (code, signal) => console.log(`[main] beendet: Code ${code}, Signal ${signal}`))
  }
  const page = await app.firstWindow()
  if (process.env.E2E_DEBUG) {
    page.on('close', () => console.log('[e2e] Hauptfenster geschlossen'))
    page.on('crash', () => console.log('[e2e] Hauptfenster abgestürzt'))
    app.on('window', (p) => console.log(`[e2e] neues Fenster ${p.url()}`))
  }
  // Fehler des Hauptfensters sammeln (pageerror und console.error) – siehe smoke.mjs
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)))
  await page.waitForLoadState('domcontentloaded')
  // Das Hauptfenster erscheint erst bei 'ready-to-show' – manchmal nach dem ersten Inhalt.
  // Ohne zu warten öffnete und schloss timer.mjs die Vollbild-Ausgabe, bevor das Hauptfenster
  // als gezeigt galt, und die App beendete sich („letztes Fenster geschlossen“).
  // Fehlversuche nur wiederholen: Kurz nach dem Start meldet Playwright gelegentlich „Resulting
  // promise was garbage collected“ (CI unter Linux)
  const shown = await waitFor(
    () =>
      app
        .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.isVisible()))
        .catch(() => false),
    30_000,
    100
  )
  if (!shown) {
    // Was war los? Zweimal am 22.10.2026 in der Linux-CI ohne jeden Hinweis rot
    const fenster = await app
      .evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().map((w) => ({
          sichtbar: w.isVisible(),
          laedt: w.webContents.isLoading(),
          url: w.webContents.getURL()
        }))
      )
      .catch((e) => String(e))
    throw new Error(
      `Hauptfenster wird nicht angezeigt – Fenster: ${JSON.stringify(fenster)}; Fehler: ${JSON.stringify(errors)}`
    )
  }
  // E2E_FENSTER=1024x730: Hauptfenster so klein wie auf den Bildschirmen der CI unter Windows und
  // macOS (etwa 1024 × 768). Dort schwebt die Schublade (unter 1100 px Breite), lokal auf einem
  // großen Bildschirm nicht – so zeigt sich vor dem Push, was in der CI rot würde.
  const klein = /^(\d+)x(\d+)$/.exec(process.env.E2E_FENSTER ?? '')
  if (klein) {
    await app.evaluate(
      ({ BrowserWindow }, [w, h]) => {
        BrowserWindow.getAllWindows()
          .find((x) => x.isVisible())
          ?.setContentSize(w, h)
      },
      [Number(klein[1]), Number(klein[2])]
    )
  }
  return {
    app,
    page,
    errors,
    userData,
    async close() {
      // Beenden mit Zeitlimit: In der macOS-CI hing app.close() nach player.mjs – alle Schritte
      // grün, dann 42 Minuten nichts, bis der Lauf nach 45 abgebrochen wurde (PR #169,
      // 18.10.2026). Die App räumt laufende Arbeit selbst in höchstens 3 s ab; was danach noch
      // steht, wird hart beendet, damit die übrigen Skripte laufen.
      // Läuft noch etwas, fragt die App „Wirklich beenden?“ – hier immer „Beenden“ (Knopf 0)
      if (proc.exitCode === null && proc.signalCode === null)
        await app
          .evaluate(({ dialog }) => {
            dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false })
          })
          .catch(() => {})
      let frist
      const zu = await Promise.race([
        app.close().then(
          () => true,
          () => true
        ),
        new Promise((r) => {
          frist = setTimeout(() => r(false), CLOSE_TIMEOUT_MS)
        })
      ])
      clearTimeout(frist) // sonst hielte sie den Lauf 20 s lang offen, obwohl die App zu ist
      if (!zu && proc.exitCode === null && proc.signalCode === null) {
        console.log(
          `  [e2e] App nach ${CLOSE_TIMEOUT_MS / 1000} s nicht beendet – Prozess wird beendet`
        )
        try {
          proc.kill('SIGKILL')
        } catch {
          // schon weg
        }
        await sleep(500)
      }
      if (!given) aufraeumen(userData)
    }
  }
}

/** Route im HashRouter öffnen, z. B. openRoute(page, '/tool/media-info'). */
export async function openRoute(page, route) {
  await page.evaluate((r) => {
    window.location.hash = r
  }, route)
}

/**
 * Kachel eines Werkzeugs in seiner Kategorie am Startbildschirm. Nicht über den Namen allein: Als
 * Favorit und unter „Zuletzt benutzt“ steht dasselbe Werkzeug noch einmal darüber (B18).
 */
export const katalogKachel = (page, name) =>
  page.locator('section:has(> [data-kategorie])').getByRole('button', { name, exact: true })

/**
 * Die native Ja/Nein-Rückfrage (`api.confirm` -> dialog.showMessageBox im main) durch eine
 * feste Antwort ersetzen; sonst blockiert der Dialog den Test.
 */
export async function stubConfirm(app, accept) {
  await app.evaluate(({ dialog }, ok) => {
    dialog.showMessageBox = async () => ({ response: ok ? 0 : 1, checkboxChecked: false })
  }, accept)
}

/**
 * Dialog mit einer Antwortfolge ersetzen, z. B. [1, 0] = erst Abbrechen, dann Bestätigen.
 * Ist die Folge leer, antwortet er mit Abbrechen.
 */
export async function stubConfirmSequence(app, answers) {
  await app.evaluate(({ dialog }, seq) => {
    globalThis.__answers = [...seq]
    dialog.showMessageBox = async () => ({
      response: globalThis.__answers.shift() ?? 1,
      checkboxChecked: false
    })
  }, answers)
}

/**
 * Dialog offen halten, bis `resolveConfirm` ihn beantwortet – damit sich zwischen Frage und
 * Antwort etwas anderes tun lässt (z. B. „ein anderes Fenster speichert“).
 */
export async function holdConfirm(app) {
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () =>
      new Promise((resolve) => {
        globalThis.__answer = resolve
      })
  })
}

export async function resolveConfirm(app, accept) {
  await app.evaluate((_electron, ok) => {
    globalThis.__answer({ response: ok ? 0 : 1, checkboxChecked: false })
  }, accept)
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Beenden anstoßen und „Wirklich beenden?“ mit „Abbrechen“ beantworten: liefert, was die App als
 * laufend nennt. Fragt sie nicht, beendet sie sich – dann `null`.
 */
export async function beendenNennt(app) {
  await app.evaluate(({ app: a, dialog }) => {
    globalThis.__rueckfrage = null
    dialog.showMessageBox = async (...args) => {
      globalThis.__rueckfrage ??= args.at(-1).detail
      return { response: 1, checkboxChecked: false }
    }
    setTimeout(() => a.quit(), 0)
  })
  const detail = await waitFor(
    () => app.evaluate(() => globalThis.__rueckfrage).catch(() => null),
    5000
  )
  return detail && [...detail.matchAll(/^• (.*)$/gm)].map((zeile) => zeile[1])
}

/** Wartet, bis `fn` etwas Wahres liefert; gibt es zurück, nach Ablauf `null`. */
export async function waitFor(fn, ms = 20_000, step = 200) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    const v = await fn()
    if (v) return v
    await sleep(step)
  }
  return null
}

/** Beschriftungen einer Liste, wie sie dastehen: Wert eines Felds, sonst der Text (CSS `eintrag`) */
export const eintraege = (page, eintrag) =>
  page.evaluate(
    (sel) => [...document.querySelectorAll(sel)].map((el) => el.value ?? el.textContent.trim()),
    eintrag
  )

/** `fn` mit grobem Zeiger wie am Handy (`pointer: coarse`): Zeilen und Knopfgruppen der Rechner
 *  sind dann höher als mit der Maus. Per CDP wie die Geräte-Emulation der DevTools, danach
 *  wieder die Maus (B36). */
export async function mitGrobemZeiger(w, fn) {
  const cdp = await w.context().newCDPSession(w)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  try {
    assert.ok(await w.evaluate(() => matchMedia('(pointer: coarse)').matches), 'Zeiger nicht grob')
    return await fn()
  } finally {
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await cdp.detach()
  }
}
/** `fn` mit einem Finger auf der Seite: `tipp(x, y)` und `wische(x, y, dy)` wie am Handy. Rohe
 *  Berührungen, aus denen Chromium selbst Klick oder Scrollen macht – die fertigen Gesten des
 *  Protokolls (`Input.synthesizeTapGesture`, `synthesizeScrollGesture`) lösten beides nicht aus
 *  (gemessen mit Electron 45, B22). */
export async function mitFinger(w, fn) {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms))
  return mitGrobemZeiger(w, async () => {
    const cdp = await w.context().newCDPSession(w)
    const beruehre = (type, ...punkte) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte })
    const wische = async (x, y, dy) => {
      await beruehre('touchStart', { x, y })
      for (let i = 1; i <= 12; i++) {
        await beruehre('touchMove', { x, y: y + (dy * i) / 12 })
        await pause(16)
      }
      await beruehre('touchEnd')
    }
    const tipp = async (x, y) => {
      await beruehre('touchStart', { x, y })
      await pause(50)
      await beruehre('touchEnd')
    }
    try {
      return await fn({ tipp, wische })
    } finally {
      await cdp.detach()
    }
  })
}
/**
 * Wie deutlich man die Knöpfe (CSS `knoepfe`) sieht: ihre Deckkraft mal die ihrer Leiste bis zur
 * Kachel, die sie beim Darüberfahren zeigt (`group`) – je Wert einmal
 */
export const deckkraft = (page, knoepfe) =>
  page.evaluate(
    (sel) => [
      ...new Set(
        [...document.querySelectorAll(sel)].map((el) => {
          let o = 1
          for (let e = el; !e.matches('.group, .group\\/panel'); e = e.parentElement)
            o *= Number(getComputedStyle(e).opacity)
          return Math.round(o * 100) / 100
        })
      )
    ],
    knoepfe
  )

/**
 * `fn` in der Seite ausführen, während deren Uhr steht: `performance.now()` und die Zeit der Klicks
 * (`timeStamp`, danach rechnet die Sperre seit B52) gehen nur weiter, wenn `fn` `window.uhrVor(ms)` ruft. Für zwei Klicks kurz nacheinander: Die Sperre der App dagegen
 * (`lib/doppelklick.ts`, 0,3 s) liest diese Uhr. Stockt der Rechner zwischen den Klicks länger, wäre
 * sie sonst zu Recht vorbei und der Schritt rot (macOS in der CI, 344 ms, Lauf 51483886550).
 */
export async function mitStehenderUhr(page, fn, arg) {
  await page.evaluate(() => {
    let jetzt = performance.now()
    performance.now = () => jetzt
    window.uhrVor = (ms) => (jetzt += ms)
    window.echteZeit = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp')
    Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get: () => jetzt })
  })
  try {
    return await page.evaluate(fn, arg)
  } finally {
    // Die eigene Funktion lag nur über der des Browsers – ohne sie gilt wieder diese
    await page.evaluate(() => {
      delete performance.now
      delete window.uhrVor
      Object.defineProperty(Event.prototype, 'timeStamp', window.echteZeit)
      delete window.echteZeit
    })
  }
}

/**
 * Doppelklick auf das erste ✕ (CSS `knopf`) einer Liste, die nach dem ersten Klick nachrückt: zwei
 * Klicks auf dieselbe Stelle, nach der Uhr der Seite `abstand` ms auseinander – der zweite, sobald
 * die Liste (CSS `eintrag`, wie bei `eintraege`) neu dasteht. Alles in der Seite: Über Playwright
 * hätte jeder Klick seine eigene Laufzeit. Liefert, das wievielte ✕ der zweite Klick traf (-1 =
 * keines – dann prüft der Schritt nichts).
 */
export const doppelklick = (page, { knopf, eintrag, abstand = 80 }) =>
  mitStehenderUhr(
    page,
    async ([knopf, eintrag, abstand]) => {
      const texte = () =>
        [...document.querySelectorAll(eintrag)].map((el) => el.value ?? el.textContent).join('|')
      const erster = document.querySelector(knopf)
      erster.scrollIntoView({ block: 'nearest' })
      const r = erster.getBoundingClientRect()
      const klick = () => {
        const treffer = document
          .elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          ?.closest(knopf)
        const platz = [...document.querySelectorAll(knopf)].indexOf(treffer)
        treffer?.click()
        return platz
      }
      const vorher = texte()
      const neu = new Promise((fertig) => {
        const beobachter = new MutationObserver(() => {
          if (texte() === vorher) return
          beobachter.disconnect()
          fertig(true)
        })
        beobachter.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true
        })
        setTimeout(() => fertig(false), 5_000)
      })
      const erstes = klick()
      if (!(await neu)) return { erstes, zweites: null }
      window.uhrVor(abstand)
      return { erstes, zweites: klick() }
    },
    [knopf, eintrag, abstand]
  )

/**
 * Wartet, bis die Liste genau so dasteht wie `soll` – auf den Inhalt, nicht auf die Anzahl: Haben
 * die Zeilen den Index als Schlüssel (Builder der LED-Wall, OSC), ist nach dem Löschen die Zeile
 * schon weg, während im Feld noch die alte Zahl steht (`useDraft` übernimmt den neuen Wert erst im
 * nächsten Durchgang). Gemessen: 2 bis 7 ms, mit gebremster Seite bis 69 ms. Auf einem CI-Rechner
 * las der Test genau dann und hielt den richtigen Abschnitt für den falschen (CI 51178108970).
 */
async function listeWird(page, eintrag, soll, meldung) {
  await waitFor(async () => isDeepStrictEqual(await eintraege(page, eintrag), soll), 5_000, 50)
  assert.deepEqual(await eintraege(page, eintrag), soll, meldung)
}

/**
 * Prüft eine Liste, in der ein Klick auf ✕ ohne Rückfrage löscht (B43): Ein Doppelklick auf das
 * erste ✕ entfernt genau einen Eintrag, ein Klick 0,4 s danach den nächsten. Braucht mindestens
 * drei Einträge; `knopf` und `eintrag` wie bei `doppelklick`.
 */
export async function pruefeDoppelklick(page, { knopf, eintrag }) {
  const alt = await eintraege(page, eintrag)
  assert.ok(alt.length >= 3, `zu wenige Einträge für die Prüfung: ${JSON.stringify(alt)}`)
  const k = await doppelklick(page, { knopf, eintrag })
  assert.equal(k.erstes, 0, 'der erste Klick traf kein ✕')
  // sonst prüfte der Schritt nichts: Dort liegt jetzt das ✕ des nächsten Eintrags
  assert.equal(k.zweites, 0, `der zweite Klick traf nicht das nächste ✕: ${JSON.stringify(k)}`)
  // Zählte der zweite Klick doch, fehlt nach 0,4 s einer mehr – und das ✕ nimmt wieder etwas an
  await sleep(400)
  await listeWird(page, eintrag, alt.slice(1), 'nach dem Doppelklick')
  await page.locator(knopf).first().click({ timeout: 5_000 })
  await listeWird(page, eintrag, alt.slice(2), 'ein Klick nach 0,4 s')
}

/**
 * Öffnet eine Adresse in einem unsichtbaren Electron-Fenster – als „fremder Browser“ für die
 * Seiten der Fernsteuerungen (ohne Preload-Brücke). `timezoneId` stellt die Zeitzone des
 * Anzeigegeräts ein (z. B. 'America/New_York'). `fluessig`: zeichnet mit voller Rate (offscreen) –
 * ein nur verstecktes Fenster zeichnet etwa einmal je Sekunde, und darauf wartet Playwright bei
 * jedem Klick und jeder neuen Größe (B70: 13 Seiten in 26 statt 2 s).
 */
export async function openBrowserWindow(app, url, { timezoneId, fluessig = false } = {}) {
  const opened = app.waitForEvent('window')
  await app.evaluate(
    ({ BrowserWindow }, [u, offscreen]) => {
      const win = new BrowserWindow({
        show: false,
        width: 1280,
        height: 720,
        webPreferences: { backgroundThrottling: false, offscreen }
      })
      void win.loadURL(u)
    },
    [url, fluessig]
  )
  const page = await opened
  if (timezoneId) {
    const cdp = await app.context().newCDPSession(page)
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId })
    await page.reload()
  }
  await page.waitForLoadState('domcontentloaded')
  return page
}

/** Pfad des gebündelten ffmpeg (für Testmedien per lavfi) oder null. */
export function findFfmpeg() {
  const dir = { win32: 'win', darwin: 'mac' }[process.platform] ?? 'linux'
  const exe = join(
    root,
    'resources',
    'ffmpeg',
    dir,
    process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
  )
  return existsSync(exe) ? exe : null
}

/** true, wenn auf 127.0.0.1:port niemand lauscht. */
export function portFree(port) {
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1')
    s.once('connect', () => (s.destroy(), resolve(false)))
    s.once('error', () => resolve(true))
  })
}

/**
 * TCP-Weiterleitung `port` → `ziel`, die Verbindungen „einfrieren“ kann: Sie bleiben offen, es kommt
 * nur nichts mehr durch – wie ein halboffener Socket nach einem WLAN-Aussetzer. `einfrieren()`
 * trifft die bestehenden Verbindungen, mit `{ auchNeue: true }` auch alle weiteren (Netz ganz weg)
 * bis `neueDurchlassen()`; eine eingefrorene taut nie wieder auf. `stroeme()` zählt die bisher
 * geöffneten Live-Ströme (`api/events`) – steigt die Zahl, hat eine Seite neu aufgebaut.
 */
export function frierbareWeiterleitung(port, ziel) {
  const paare = []
  let neueEingefroren = false
  let stroeme = 0
  const server = net
    .createServer((c) => {
      const u = net.connect(ziel, '127.0.0.1')
      const p = { eingefroren: neueEingefroren }
      c.on('data', (d) => {
        if (d.includes('/api/events ')) stroeme++
        if (!p.eingefroren) u.write(d)
      })
      u.on('data', (d) => !p.eingefroren && c.write(d))
      c.on('error', () => {})
      u.on('error', () => {})
      c.on('close', () => u.destroy())
      u.on('close', () => c.destroy())
      paare.push(p)
    })
    .listen(port, '127.0.0.1')
  return {
    einfrieren({ auchNeue = false } = {}) {
      neueEingefroren = auchNeue
      for (const p of paare) p.eingefroren = true
    },
    neueDurchlassen() {
      neueEingefroren = false
    },
    stroeme: () => stroeme,
    close: () => server.close()
  }
}

/** Wirft den Marker für „Schritt übersprungen“ (wird von runSteps als – gezählt). */
export class Skip extends Error {}

/**
 * Kleiner Testlauf: führt Schritte der Reihe nach aus und meldet ✓/✗/–. Ein Schritt ist
 * `[Name, async () => …]`; er besteht, wenn er nicht wirft, und gilt als übersprungen, wenn
 * er `Skip` wirft. Schlägt einer fehl, wird der Exit-Code 1 (nie zurück auf 0 gesetzt, damit
 * mehrere Läufe in einem Prozess zusammenzählen).
 */
export async function runSteps(title, alle) {
  // Beim Schreiben eines Schritts: E2E_NUR="B55|Balken" nimmt nur, was passt, und die Vorbereitung.
  // Vor dem Pull Request immer ohne – ein neuer Schritt stört gern die danach.
  const nur = process.env.E2E_NUR ? new RegExp(process.env.E2E_NUR) : null
  const steps = nur
    ? alle.filter(([name]) => name.startsWith('Vorbereitung') || nur.test(name))
    : alle
  console.log(nur ? `${title} (nur ${steps.length} von ${alle.length} Schritten)` : title)
  let failed = 0
  for (const [name, fn] of steps) {
    try {
      await fn()
      console.log(`  ✓ ${name}`)
    } catch (e) {
      if (e instanceof Skip) {
        console.log(`  – ${name} (übersprungen: ${e.message})`)
        continue
      }
      failed++
      console.log(`  ✗ ${name}\n    ${e instanceof Error ? e.message : e}`)
    }
  }
  console.log(failed ? `${failed} von ${steps.length} Schritten fehlgeschlagen` : 'alles grün')
  if (failed) process.exitCode = 1
}
