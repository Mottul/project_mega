// Show-Check im main: den Rechner auslesen – nur lesend, jeder Teil mit eigenem Zeitlimit. Scheitert
// ein Teil, kommt er als null (im Fenster „Selbst prüfen“), die anderen kommen trotzdem. Bewertet
// wird rein in shared/showCheck.ts.

import { screen, shell } from 'electron'
import type {
  EncoderBefund,
  MonitoreBefund,
  Plattform,
  ShowCheckSystem,
  SystemSeite
} from '@shared/showCheck'
import { detectEncoders } from '../convert/encoders'
import { logLine } from '../log'
import { getSettings } from '../store'
import { aufAkku } from './akku'
import { leseSpeicher } from './speicher'
import { leseWindows } from './windowsLesen'

const plattform = (): Plattform =>
  process.platform === 'win32' || process.platform === 'darwin' ? process.platform : 'linux'

/** Ein Teil darf hängen, ohne die übrigen aufzuhalten */
function mitZeitlimit<T>(p: Promise<T>, ms: number, teil: string): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      logLine('[show-check]', `${teil}: Zeitlimit`)
      resolve(null)
    }, ms)
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (err) => {
        clearTimeout(t)
        logLine('[show-check]', `${teil}:`, String(err))
        resolve(null)
      }
    )
  })
}

export function leseMonitore(): MonitoreBefund {
  const primaer = screen.getPrimaryDisplay().id
  const ziel = getSettings().player.outputDisplayId
  const alle = screen.getAllDisplays()
  return {
    monitore: alle.map((d, i) => ({
      nr: i + 1,
      // echte Pixel – so rechnen Testbild und Player (scaleFactor)
      breite: Math.round(d.size.width * d.scaleFactor),
      hoehe: Math.round(d.size.height * d.scaleFactor),
      skalierung: Math.round(d.scaleFactor * 100),
      hz: Math.round(d.displayFrequency || 0),
      primaer: d.id === primaer,
      playerAusgabe: typeof ziel === 'number' && d.id === ziel
    })),
    playerZielFehlt: typeof ziel === 'number' && !alle.some((d) => d.id === ziel)
  }
}

/** Familie eines Hardware-Encoders aus seinem ffmpeg-Namen */
export function encoderFamilie(id: string): string | null {
  if (id.endsWith('_nvenc')) return 'NVENC'
  if (id.endsWith('_qsv')) return 'Quick Sync'
  if (id.endsWith('_amf')) return 'AMD AMF'
  if (id.endsWith('_videotoolbox')) return 'VideoToolbox'
  if (id.endsWith('_vaapi')) return 'VA-API'
  if (id.endsWith('_mf')) return 'Media Foundation'
  return null
}

async function leseEncoder(): Promise<EncoderBefund> {
  const s = await detectEncoders()
  const gpu = [
    ...new Set(
      s.available
        .filter((e) => e.hardware)
        .map((e) => encoderFamilie(e.id))
        .filter((f): f is string => f !== null)
    )
  ]
  const treiberZuAlt = s.unusable
    .filter((u) => u.driverTooOld && u.reason)
    .map((u) => `${encoderFamilie(u.id) ?? u.id} – ${u.reason}`)
  return { ffmpeg: s.ffmpegFound, version: s.version, gpu, treiberZuAlt }
}

export async function pruefeSystem(): Promise<ShowCheckSystem> {
  const p = plattform()
  const [windows, speicher, encoder] = await Promise.all([
    p === 'win32' ? mitZeitlimit(leseWindows(), 12_000, 'Windows') : Promise.resolve(null),
    mitZeitlimit(leseSpeicher(), 8_000, 'Speicher'),
    // der erste Probelauf der Encoder dauert einige Sekunden, danach liegt er im Cache
    mitZeitlimit(leseEncoder(), 30_000, 'Encoder')
  ])
  let monitore: MonitoreBefund | null = null
  try {
    monitore = leseMonitore()
  } catch (err) {
    logLine('[show-check]', 'Monitore:', String(err))
  }
  return {
    plattform: p,
    aufAkku: aufAkku(),
    energie: windows?.energie ?? null,
    benachrichtigungen: windows?.benachrichtigungen ?? null,
    monitore,
    speicher,
    encoder
  }
}

/** Feste Ziele je System – der Renderer nennt nur die Seite, nie eine Adresse */
const SEITEN: Partial<Record<Plattform, Record<SystemSeite, string>>> = {
  win32: {
    energie: 'ms-settings:powersleep',
    benachrichtigungen: 'ms-settings:notifications',
    anzeige: 'ms-settings:display',
    ton: 'ms-settings:sound'
  },
  darwin: {
    energie: 'x-apple.systempreferences:com.apple.Battery-Settings.extension',
    benachrichtigungen: 'x-apple.systempreferences:com.apple.Focus-Settings.extension',
    anzeige: 'x-apple.systempreferences:com.apple.Displays-Settings.extension',
    ton: 'x-apple.systempreferences:com.apple.Sound-Settings.extension'
  }
}

export async function oeffneSystemSeite(seite: SystemSeite): Promise<void> {
  const url = SEITEN[plattform()]?.[seite]
  if (url) await shell.openExternal(url)
}
