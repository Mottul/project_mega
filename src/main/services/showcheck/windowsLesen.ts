// Energieplan und Benachrichtigungen unter Windows lesen – nur lesend, ein Aufruf von PowerShell
// mit Zeitlimit (nie spawnSync: das hielte Fenster und IPC an). Die Ausgabe von powercfg ist in
// der Sprache des Systems; gelesen werden deshalb nur GUIDs und Hex-Werte, nie die Wörter. Den
// Namen des Plans nimmt die Zeile so, wie sie kommt (PowerShell gibt ihn als UTF-8 weiter, direkt
// aus powercfg kämen die Umlaute in der OEM-Codepage).

import { execFile } from 'node:child_process'
import type { EnergieBefund } from '@shared/showCheck'

/** GUID des mitgelieferten Plans „Energiesparmodus“ (Power saver) */
const SPARPLAN = 'a1841308-3541-4fab-bc81-f71556f20b4a'

const ZEITLIMIT_MS = 10_000

const SKRIPT = [
  '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
  "$ErrorActionPreference='SilentlyContinue'",
  "$t = (Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings' -Name NOC_GLOBAL_SETTING_TOASTS_ENABLED).NOC_GLOBAL_SETTING_TOASTS_ENABLED",
  '[pscustomobject]@{',
  '  standby = (powercfg /query SCHEME_CURRENT SUB_SLEEP STANDBYIDLE) -join [char]10',
  '  video = (powercfg /query SCHEME_CURRENT SUB_VIDEO VIDEOIDLE) -join [char]10',
  '  toasts = $t',
  '} | ConvertTo-Json -Compress'
].join('\n')

/** Die beiden letzten Hex-Werte einer Einstellung: Netz (Wechselstrom), dann Akku */
export function leseIndizes(ausgabe: string): [number, number] | null {
  const hex = [...ausgabe.matchAll(/:\s*0x([0-9a-f]+)/gi)].map((m) => parseInt(m[1], 16))
  if (hex.length < 2) return null
  const [netz, akku] = hex.slice(-2)
  return Number.isFinite(netz) && Number.isFinite(akku) ? [netz, akku] : null
}

/** Erste Zeile von powercfg /query: GUID des Schemas und in Klammern sein Name */
export function leseSchema(ausgabe: string): { guid: string; name: string | null } | null {
  const m =
    /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})[ \t]*(?:\(([^)\n]*)\))?/i.exec(
      ausgabe
    )
  if (!m) return null
  const name = m[2]?.trim()
  return { guid: m[1].toLowerCase(), name: name ? name : null }
}

export interface WindowsRoh {
  standby?: unknown
  video?: unknown
  toasts?: unknown
}

/** Aus der JSON-Antwort des Skripts die Befunde; was fehlt oder unlesbar ist, wird null */
export function werteWindowsAus(roh: WindowsRoh): {
  energie: EnergieBefund | null
  benachrichtigungen: boolean | null
} {
  const standby = typeof roh.standby === 'string' ? roh.standby : ''
  const video = typeof roh.video === 'string' ? roh.video : ''
  const s = leseIndizes(standby)
  const v = leseIndizes(video)
  const schema = leseSchema(standby) ?? leseSchema(video)
  const energie: EnergieBefund | null =
    s && v
      ? {
          plan: schema?.name ?? null,
          sparplan: schema?.guid === SPARPLAN,
          standbyNetz: s[0],
          standbyAkku: s[1],
          bildschirmNetz: v[0],
          bildschirmAkku: v[1]
        }
      : null
  // Der Wert fehlt, solange niemand „Nicht stören“ geschaltet hat – dann sind sie an. 0 = aus.
  const benachrichtigungen =
    roh.toasts == null ? true : typeof roh.toasts === 'number' ? roh.toasts !== 0 : null
  return { energie, benachrichtigungen }
}

export function leseWindows(): Promise<{
  energie: EnergieBefund | null
  benachrichtigungen: boolean | null
}> {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', SKRIPT],
      { timeout: ZEITLIMIT_MS, windowsHide: true },
      (err, out) => {
        if (err) return resolve({ energie: null, benachrichtigungen: null })
        try {
          resolve(werteWindowsAus(JSON.parse(String(out)) as WindowsRoh))
        } catch {
          resolve({ energie: null, benachrichtigungen: null })
        }
      }
    )
  })
}
