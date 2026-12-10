// Energieplan und Benachrichtigungen unter Windows lesen – nur lesend, ein Aufruf von PowerShell
// mit Zeitlimit (nie spawnSync: das hielte Fenster und IPC an). Die Ausgabe von powercfg ist in
// der Sprache des Systems; gelesen werden deshalb nur GUIDs und Hex-Werte, nie die Wörter. Den
// Namen des Plans nimmt die Zeile so, wie sie kommt (PowerShell gibt ihn als UTF-8 weiter, direkt
// aus powercfg kämen die Umlaute in der OEM-Codepage).
//
// Benachrichtigungen (am 10. Dezember 2026 an Windows 11 in allen Stellungen nachgemessen):
// Der Hauptschalter steht in `PushNotifications\ToastEnabled` (0 = aus, fehlt = an). „Nicht
// stören“ steht nur im CloudStore als Datenblock, darin lesbar der Name des Profils –
// „Unrestricted“ = aus, „PriorityOnly“/„AlarmsOnly“ = an. Der Block unter `default$…` ist der
// gültige; die Kopien unter einer Konto-GUID zogen beim Umschalten nicht mit. Der frühere Wert
// `NOC_GLOBAL_SETTING_TOASTS_ENABLED` setzt Windows 11 nicht mehr (die Zeile stand deshalb
// immer auf „An“), und `SHQueryUserNotificationState` meldete in jeder Stellung dasselbe.

import { execFile } from 'node:child_process'
import type { BenachrichtigungBefund, EnergieBefund } from '@shared/showCheck'

/** GUID des mitgelieferten Plans „Energiesparmodus“ (Power saver) */
const SPARPLAN = 'a1841308-3541-4fab-bc81-f71556f20b4a'

const ZEITLIMIT_MS = 10_000

const SKRIPT = [
  '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
  "$ErrorActionPreference='SilentlyContinue'",
  "$t = (Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications' -Name ToastEnabled).ToastEnabled",
  "$cs = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CloudStore\\Store\\DefaultAccount\\Current'",
  "$k = Get-ChildItem $cs | Where-Object { $_.PSChildName -like '*$windows.data.donotdisturb.quiethourssettings' } | Sort-Object { -not $_.PSChildName.StartsWith('default$') } | Select-Object -First 1",
  "$q = $null; if ($k) { $d = (Get-ItemProperty (Join-Path $k.PSPath 'windows.data.donotdisturb.quiethourssettings')).Data; if ($d) { $q = [Convert]::ToBase64String([byte[]]$d) } }",
  '[pscustomobject]@{',
  '  standby = (powercfg /query SCHEME_CURRENT SUB_SLEEP STANDBYIDLE) -join [char]10',
  '  video = (powercfg /query SCHEME_CURRENT SUB_VIDEO VIDEOIDLE) -join [char]10',
  '  toasts = $t',
  '  ruhe = $q',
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
  /** ToastEnabled: Hauptschalter der Benachrichtigungen */
  toasts?: unknown
  /** Datenblock von „Nicht stören“ als Base64 */
  ruhe?: unknown
}

/**
 * Profil von „Nicht stören“ aus dem Datenblock des CloudStore. Der Name steht als UTF-16 darin,
 * aber nicht immer auf gerader Position – deshalb beide Ausrichtungen. undefined = kein Profil
 * gefunden (dann wissen wir es nicht).
 */
export function leseNichtStoeren(
  base64: string
): BenachrichtigungBefund['nichtStoeren'] | undefined {
  const b = Buffer.from(base64, 'base64')
  const text = b.toString('utf16le') + '|' + b.subarray(1).toString('utf16le')
  const m = /Microsoft\.QuietHoursProfile\.([A-Za-z]+)/.exec(text)
  if (!m) return undefined
  if (m[1] === 'Unrestricted') return null
  return m[1] === 'AlarmsOnly' ? 'wecker' : 'prioritaet'
}

/** Aus der JSON-Antwort des Skripts die Befunde; was fehlt oder unlesbar ist, wird null */
export function werteWindowsAus(roh: WindowsRoh): {
  energie: EnergieBefund | null
  benachrichtigungen: BenachrichtigungBefund | null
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
  return { energie, benachrichtigungen: werteBenachrichtigungen(roh) }
}

function werteBenachrichtigungen(roh: WindowsRoh): BenachrichtigungBefund | null {
  // ToastEnabled fehlt, solange niemand den Hauptschalter angefasst hat – dann sind sie an
  const an = roh.toasts == null ? true : typeof roh.toasts === 'number' ? roh.toasts !== 0 : null
  if (an === null) return null
  // Mit Hauptschalter aus poppt nichts auf – „Nicht stören“ spielt dann keine Rolle
  if (!an || roh.ruhe == null) return { an, nichtStoeren: null }
  const ns = typeof roh.ruhe === 'string' ? leseNichtStoeren(roh.ruhe) : undefined
  // Block da, aber unlesbar: lieber „Selbst prüfen“ als ein falsches „An“
  return ns === undefined ? null : { an, nichtStoeren: ns }
}

export function leseWindows(): Promise<{
  energie: EnergieBefund | null
  benachrichtigungen: BenachrichtigungBefund | null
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
