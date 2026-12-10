// „Über“ im Einstellungs-Dialog (B9): Versionen sammeln, Protokoll und Datenordner zeigen, das
// Diagnosepaket schreiben. Pfade kennt nur der main – der Renderer fragt nach der Aktion, nie nach
// einem Pfad, den er dann selbst öffnen ließe.

import { app, shell, type BrowserWindow } from 'electron'
import { open, stat } from 'node:fs/promises'
import { homedir, version as osVersion } from 'node:os'
import { basename } from 'node:path'
import {
  abErsterZeile,
  angabenText,
  ohneBenutzerordner,
  schwaerzeEinstellungen,
  type DiagnoseErgebnis,
  type UeberAngaben
} from '@shared/ueber'
import { ffmpegToolStatus } from '../ffmpeg/ffmpegUpdate'
import { writeFileAtomicAsync } from '../fsAtomic'
import { logFilePath, logLine } from '../log'
import { writeZip } from '../projects/zip'
import { showSaveDialog } from '../fileDialogs'
import { getSettings } from '../store'
import { getStatus as ytStatus } from '../ytdlp/ytDlp'

/** So viel vom Ende des Protokolls kommt ins Paket – es wächst ohne Grenze */
const PROTOKOLL_BYTES = 2 * 1024 * 1024

function systemText(): string {
  // os.version() nennt unter Windows die Ausgabe („Windows 11 Pro“), unter macOS nur den Kernel
  const name =
    process.platform === 'win32' ? osVersion() : process.platform === 'darwin' ? 'macOS' : 'Linux'
  return `${name} ${process.getSystemVersion()} (${process.arch})`
}

export async function sammleAngaben(): Promise<UeberAngaben> {
  const [ff, yt] = await Promise.all([
    ffmpegToolStatus().catch(() => null),
    ytStatus().catch(() => null)
  ])
  const ffVersion = ff?.active.version
  const ffKurz = ffVersion ? (/version\s+(\S+)/i.exec(ffVersion)?.[1] ?? ffVersion) : null
  return {
    app: app.getVersion(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    node: process.versions.node,
    system: systemText(),
    ffmpeg: ffKurz && ff ? `${ffKurz} · ${ff.active.source}` : null,
    ytdlp: yt?.available ? (yt.version ?? 'unbekannte Version') : null
  }
}

/** Das Protokoll im Explorer bzw. Finder markieren; fehlt es noch, den Datenordner öffnen */
export async function protokollZeigen(): Promise<void> {
  const log = logFilePath()
  const da = await stat(log).then(
    () => true,
    () => false
  )
  if (da) shell.showItemInFolder(log)
  else await datenordnerOeffnen()
}

export async function datenordnerOeffnen(): Promise<void> {
  const fehler = await shell.openPath(app.getPath('userData'))
  if (fehler) logLine('[ueber] Datenordner ließ sich nicht öffnen:', fehler)
}

async function protokollEnde(): Promise<string> {
  try {
    const fh = await open(logFilePath(), 'r')
    try {
      const { size } = await fh.stat()
      const start = Math.max(0, size - PROTOKOLL_BYTES)
      const buf = Buffer.alloc(size - start)
      await fh.read(buf, 0, buf.length, start)
      return abErsterZeile(buf.toString('utf8'), start > 0)
    } finally {
      await fh.close()
    }
  } catch {
    return '(kein Protokoll)\n'
  }
}

/**
 * Diagnosepaket für Rückfragen nach einer Show: Angaben, Einstellungen ohne Pfade und Adressen und
 * das Ende des Protokolls, ohne den Benutzerordner. Gespeichert wird nur, wohin der Nutzer im
 * Dialog zeigt; nichts verlässt den Rechner von selbst.
 */
export async function diagnosepaketSpeichern(
  parent: BrowserWindow | null
): Promise<DiagnoseErgebnis> {
  const heute = new Date().toISOString().slice(0, 10)
  const res = await showSaveDialog(parent, {
    title: 'Diagnosepaket speichern',
    defaultPath: `Mottulbox-Diagnose-${heute}.zip`,
    filters: [{ name: 'ZIP-Archiv', extensions: ['zip'] }]
  })
  if (res.canceled || !res.filePath) return { ok: false, abgebrochen: true }
  try {
    const home = homedir()
    const [angaben, protokoll] = await Promise.all([sammleAngaben(), protokollEnde()])
    const einstellungen = JSON.stringify(schwaerzeEinstellungen(getSettings()), null, 2)
    const text = (s: string): Uint8Array => Buffer.from(ohneBenutzerordner(s, home), 'utf8')
    const zip = writeZip([
      { name: 'angaben.txt', data: text(angabenText(angaben) + '\n'), compress: true },
      { name: 'einstellungen.json', data: text(einstellungen + '\n'), compress: true },
      { name: 'protokoll.log', data: text(protokoll), compress: true }
    ])
    await writeFileAtomicAsync(res.filePath, zip)
    logLine('[ueber] Diagnosepaket gespeichert', basename(res.filePath))
    return { ok: true, name: basename(res.filePath) }
  } catch (err) {
    logLine('[ueber] Diagnosepaket fehlgeschlagen:', String(err))
    return { ok: false, abgebrochen: false, fehler: String((err as Error)?.message ?? err) }
  }
}
