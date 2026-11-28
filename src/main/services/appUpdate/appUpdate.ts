// Neue Version der Mottulbox melden (Paket S5). Ablauf:
//   1. eine Minute nach dem Start und danach einmal am Tag (Einstellung appUpdateCheck, ab Werk an)
//      die Weiterleitung von github.com/<Repository>/releases/latest lesen – nicht die API: ohne
//      Anmeldung 60 Abfragen je Stunde und IP, hinter einem Firmen-NAT schnell erreicht (wie bei
//      yt-dlp). Der Weiterleitung wird nicht gefolgt, ihre Adresse ist die Antwort.
//   2. Ist der Tag neuer als die laufende Version: ihre neuigkeiten.json lesen (am Tag des
//      Release), damit „Was ist neu“ vorab zeigt, was sie bringt. Scheitert das, bleibt der
//      Hinweis – nur ohne Punkte.
//   3. Melden (alle Fenster). Geladen oder installiert wird nichts: „Herunterladen“ öffnet die Seite
//      des Release im Browser, die Adresse baut main aus dem geprüften Tag (direkt aktualisieren
//      wäre S3). Mitten in der Show ändert sich also nichts.
// Vergleich und Prüfung der Antworten: shared/appUpdate.ts (getestet).
//
// Test (E2E): MOTTULBOX_UPDATE_URL zeigt auf einen lokalen Schein-Server – dann prüft auch die
// ungepackte App, und „Herunterladen“ öffnet keinen Browser, es liefert nur die Adresse.

import { app, net, shell } from 'electron'
import {
  GITHUB_BASE,
  isNewer,
  latestUrl,
  neuigkeitenUrl,
  neuigkeitFuer,
  RAW_BASE,
  readNeuigkeiten,
  releasePageUrl,
  tagFromLatestUrl
} from '@shared/appUpdate'
import type { AppUpdateStatus } from '@shared/types'
import { logLine } from '../log'
import { getSettings } from '../store'

const START_DELAY_MS = 60_000
const CHECK_EVERY_MS = 24 * 3600 * 1000
/** großzügig: Niemand wartet darauf, und hinter Firmen-Proxys dauert schon der Name lange */
const TIMEOUT_MS = 20_000
/** Größer ist keine neuigkeiten.json – mehr wird nicht gelesen */
const MAX_BYTES = 256 * 1024
const USER_AGENT = 'Mottulbox'

const testUrl = (): string | null => process.env.MOTTULBOX_UPDATE_URL || null
const githubBase = (): string => testUrl() ?? GITHUB_BASE
const rawBase = (): string => {
  const t = testUrl()
  return t ? `${t}/raw` : RAW_BASE
}

/** Warum es keine Prüfung gibt; null = es gibt sie */
function unsupportedReason(): string | null {
  return !app.isPackaged && !testUrl()
    ? 'In der Entwicklung sucht die App nicht nach neuen Versionen.'
    : null
}

type Neueste = NonNullable<AppUpdateStatus['latest']> & { tag: string }

const state = {
  latest: null as Neueste | null,
  checking: false,
  lastCheck: null as number | null,
  lastError: null as string | null
}

let sink: (s: AppUpdateStatus) => void = () => {}
export function setAppUpdateSink(s: (status: AppUpdateStatus) => void): void {
  sink = s
}

export function appUpdateStatus(): AppUpdateStatus {
  const reason = unsupportedReason()
  const l = state.latest
  return {
    current: app.getVersion(),
    latest: l ? { version: l.version, datum: l.datum, punkte: l.punkte } : null,
    supported: reason === null,
    unsupportedReason: reason,
    checking: state.checking,
    lastCheck: state.lastCheck,
    lastError: state.lastError
  }
}

const publish = (): void => sink(appUpdateStatus())

/** Fehler in Worten – ohne Netz soll im App-Menü kein „net::ERR_…“ stehen */
function inWorten(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err)
  if (
    /ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|NETWORK_CHANGED|CONNECTION_REFUSED)/.test(text)
  ) {
    return 'keine Verbindung zu GitHub'
  }
  return text
}

/** Adresse der Weiterleitung von …/releases/latest – ihr wird nicht gefolgt */
function fetchRedirect(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = net.request({ url, redirect: 'manual' })
    req.setHeader('User-Agent', USER_AGENT)
    let done = false
    const finish = (fn: () => void): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      fn()
    }
    const timer = setTimeout(() => {
      req.abort()
      finish(() => reject(new Error('Zeitüberschreitung')))
    }, TIMEOUT_MS)
    req.on('redirect', (_status, _method, redirectUrl) => {
      req.abort() // die Seite selbst wird nicht gebraucht
      finish(() => resolve(redirectUrl))
    })
    req.on('response', (res) => {
      res.on('data', () => {})
      res.on('end', () =>
        finish(() => reject(new Error(`keine Weiterleitung erhalten (HTTP ${res.statusCode})`)))
      )
    })
    req.on('error', (err) => finish(() => reject(err)))
    req.end()
  })
}

/** Kleine Textdatei laden, höchstens MAX_BYTES */
function fetchText(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = net.request(url)
    req.setHeader('User-Agent', USER_AGENT)
    let done = false
    const finish = (fn: () => void): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      fn()
    }
    const timer = setTimeout(() => {
      req.abort()
      finish(() => reject(new Error('Zeitüberschreitung')))
    }, TIMEOUT_MS)
    req.on('response', (res) => {
      const chunks: Buffer[] = []
      let size = 0
      res.on('data', (c: Buffer) => {
        size += c.length
        if (size > MAX_BYTES) {
          req.abort()
          finish(() => reject(new Error('Datei zu groß')))
        } else chunks.push(c)
      })
      res.on('end', () =>
        finish(() =>
          res.statusCode === 200
            ? resolve(Buffer.concat(chunks).toString('utf8'))
            : reject(new Error(`HTTP ${res.statusCode}`))
        )
      )
      res.on('error', (err: Error) => finish(() => reject(err)))
    })
    req.on('error', (err) => finish(() => reject(err)))
    req.end()
  })
}

async function pruefen(): Promise<AppUpdateStatus> {
  state.checking = true
  publish()
  try {
    const redirect = await fetchRedirect(latestUrl(githubBase()))
    const tag = tagFromLatestUrl(redirect, githubBase())
    if (!tag) throw new Error(`unerwartete Adresse ${redirect.slice(0, 120)}`)
    const version = tag.slice(1)
    if (!isNewer(version, app.getVersion())) {
      state.latest = null
    } else if (state.latest?.tag !== tag || state.latest.punkte.length === 0) {
      state.latest = { tag, version, datum: null, punkte: [] }
      try {
        const liste = readNeuigkeiten(JSON.parse(await fetchText(neuigkeitenUrl(tag, rawBase()))))
        const neu = neuigkeitFuer(liste, version)
        if (neu) state.latest = { tag, version, datum: neu.datum, punkte: neu.punkte }
      } catch (err) {
        // Der Hinweis bleibt, nur ohne Punkte – „Herunterladen“ führt trotzdem zum Release
        logLine('[update] Neuigkeiten von', tag, 'nicht lesbar:', inWorten(err))
      }
    }
    state.lastError = null
    logLine('[update] neueste Version', tag, '· laufend', app.getVersion())
  } catch (err) {
    // Eine früher gefundene Version bleibt gemeldet: ohne Netz ist sie nicht verschwunden
    state.lastError = `Prüfung fehlgeschlagen: ${inWorten(err)}`
    logLine('[update]', state.lastError)
  } finally {
    state.checking = false
    state.lastCheck = Date.now()
    publish()
  }
  return appUpdateStatus()
}

let laeuft: Promise<AppUpdateStatus> | null = null

/** Jetzt bei GitHub nachsehen; läuft schon eine Prüfung, gilt deren Ergebnis */
export function checkAppUpdate(): Promise<AppUpdateStatus> {
  if (unsupportedReason()) return Promise.resolve(appUpdateStatus())
  laeuft ??= pruefen().finally(() => {
    laeuft = null
  })
  return laeuft
}

/** Seite des neuesten Release im Browser öffnen; liefert die Adresse, null = keine neuere bekannt */
export function openAppDownload(): string | null {
  const l = state.latest
  if (!l) return null
  const url = releasePageUrl(l.tag, githubBase())
  if (!testUrl()) void shell.openExternal(url)
  return url
}

/** Beim Start: erste Prüfung nach einer Minute (im E2E sofort), danach einmal am Tag */
export function initAppUpdates(): void {
  if (unsupportedReason()) return
  const tick = (): void => {
    if (getSettings().appUpdateCheck !== false) void checkAppUpdate()
  }
  setTimeout(tick, testUrl() ? 0 : START_DELAY_MS).unref?.()
  setInterval(tick, CHECK_EVERY_MS).unref?.()
}
