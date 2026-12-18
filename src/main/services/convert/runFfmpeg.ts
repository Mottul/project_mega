// ffmpeg ausführen – gemeinsam für Video-Konverter und Player-Import: Fortschritt aus
// -progress, verständlicher Fehlertext aus dem stderr-Ende, Abbrechen per AbortSignal.
//
// Läuft eine Ausgabe (Stream fürs Heimnetz, NDI, Ausgabefenster), rechnet ffmpeg mit niedriger
// Priorität und wenigen Threads (ST9/E5): Ein Import nahm sonst dem Stream Rechenzeit und Speicher –
// sein ffmpeg kam nicht nach, und die Verspätung am Empfänger wuchs und blieb (Abnahme 6. Dezember
// 2026). Die Messwerte stehen in auftragsPrioritaet.ts. Ob eine Ausgabe läuft, sagt ein Rückruf
// (setFfmpegLage) – ein Import aus beenden/laufend.ts ergäbe einen Kreis.

import { spawn, type ChildProcess } from 'node:child_process'
import { readdirSync } from 'node:fs'
import os from 'node:os'
import { ffmpegBinPath } from '../ffmpeg/ffmpegPath'
import { logLine } from '../log'
import { AUFTRAG_THREADS_LIVE, mitWenigThreads } from './auftragsPrioritaet'

/**
 * Laufende Prozesse: Beim Beenden der App räumt killAllFfmpeg() alles ab, was kein Auftrag
 * selbst abbricht (Vorschaubilder, Messläufe) – unter Windows sterben Kindprozesse nicht mit
 * dem Elternprozess, ffmpeg schriebe sonst weiter.
 */
const running = new Set<ChildProcess>()

export function runningFfmpegCount(): number {
  return running.size
}

/* ------------------------- Priorität, solange eine Ausgabe läuft ------------------------- */

/** Wie ffmpeg rechnen soll – aus dem Stand der Dienste (convert/auftragsPrioritaet.ts) */
export interface FfmpegLage {
  niedrig: boolean
  /** was gerade hinausgeht, z. B. „Video-Player: Stream fürs Heimnetz“ – leer bei normal */
  grund: string[]
}

const NORMAL: FfmpegLage = { niedrig: false, grund: [] }
/** So oft wird nachgesehen, solange ffmpeg läuft: Eine Ausgabe kann mitten im Auftrag starten */
const LAGE_TAKT_MS = 1000

let quelle: () => FfmpegLage = () => NORMAL
/** Stufe, die zuletzt auf alle laufenden Prozesse angewandt wurde */
let angewandt = false
let lageTakt: ReturnType<typeof setInterval> | null = null
const wechselHoerer = new Set<(lage: FfmpegLage) => void>()

/** Rückruf für die Lage setzen (main/index.ts: aus laufendStand) */
export function setFfmpegLage(fn: () => FfmpegLage): void {
  quelle = fn
}

/** Bei jedem Wechsel der Stufe (die Warteschlange lässt Wartende nachrücken, wenn die Ausgabe endet) */
export function onFfmpegLageWechsel(fn: (lage: FfmpegLage) => void): void {
  wechselHoerer.add(fn)
}

/** Die Lage jetzt – ein Fehler im Rückruf darf keinen Auftrag aufhalten */
export function ffmpegLage(): FfmpegLage {
  try {
    return quelle()
  } catch {
    return NORMAL
  }
}

/**
 * Priorität eines Prozesses. Unter Windows gilt die Prioritätsklasse für den ganzen Prozess; unter
 * Linux wirkt setpriority je Thread – ffmpeg hat seine Decoder-Threads womöglich schon, darum
 * jeder einzeln. Zurück auf normal dürfen macOS und Linux ohne Rechte nicht: Der Prozess bleibt
 * dann niedrig (kostet nur Zeit, wenn die CPU knapp ist). false = nicht gesetzt.
 */
function setzePrioritaet(pid: number, niedrig: boolean): boolean {
  const wert = niedrig
    ? os.constants.priority.PRIORITY_BELOW_NORMAL
    : os.constants.priority.PRIORITY_NORMAL
  try {
    if (process.platform === 'linux') {
      for (const tid of readdirSync(`/proc/${pid}/task`)) os.setPriority(Number(tid), wert)
    } else {
      os.setPriority(pid, wert)
    }
    return true
  } catch {
    return false // schon beendet, oder zurück ohne Recht
  }
}

/**
 * Lage neu lesen und, wenn sie sich geändert hat, auf alle laufenden Prozesse anwenden (mit einer
 * Zeile im Protokoll). Läuft im Takt, solange ffmpeg rechnet; der Stream-Sender ruft es beim Start
 * und Stopp, damit ein Auftrag sofort zurücksteht.
 */
export function ffmpegLageAbgleichen(): void {
  const lage = ffmpegLage()
  if (lage.niedrig === angewandt) return
  angewandt = lage.niedrig
  let umgestellt = 0
  for (const p of running) if (p.pid && setzePrioritaet(p.pid, lage.niedrig)) umgestellt++
  const anzahl = running.size ? ` (${umgestellt} von ${running.size} laufenden umgestellt)` : ''
  logLine(
    '[ffmpeg]',
    lage.niedrig
      ? `Aufträge mit niedriger Priorität, neue mit ${AUFTRAG_THREADS_LIVE} Threads, solange läuft: ${lage.grund.join(', ')}${anzahl}`
      : `Aufträge wieder mit normaler Priorität${anzahl}`
  )
  for (const fn of wechselHoerer) fn(lage)
}

function lageTaktPruefen(): void {
  if (running.size > 0 && !lageTakt) {
    lageTakt = setInterval(ffmpegLageAbgleichen, LAGE_TAKT_MS)
    lageTakt.unref?.()
  } else if (running.size === 0 && lageTakt) {
    clearInterval(lageTakt)
    lageTakt = null
  }
}

/** Alle laufenden ffmpeg-Prozesse sofort beenden; Rückgabe: wie viele. */
export function killAllFfmpeg(): number {
  for (const p of running) p.kill('SIGKILL')
  return running.size
}

export class FfmpegCanceledError extends Error {
  constructor() {
    super('Abgebrochen')
    this.name = 'FfmpegCanceledError'
  }
}

export interface RunFfmpegOptions {
  /** erwartete Ausgabedauer -> Fortschritt 0..1 (ohne Dauer kein Fortschritt) */
  durationSec?: number | null
  onProgress?: (p: number) => void
  signal?: AbortSignal
  /** nach erfolgreichem Lauf: Ende der ffmpeg-Ausgabe (stderr), z. B. Messwerte von Filtern */
  onStderr?: (tail: string) => void
}

/** Letzte aussagekräftige stderr-Zeile („Conversion failed!" ist keine Ursache). */
export function ffmpegErrorText(code: number | null, stderr: string): string {
  const lines = stderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^(Conversion failed!?|Exiting normally.*)$/i.test(l))
  // „[libx264 @ 0x55…] " vorne ist für Nutzer nur Rauschen
  const cause = lines.pop()?.replace(/^\[[^\]]+\]\s*/, '')
  return `ffmpeg beendet mit Code ${code ?? '?'}${cause ? ` – ${cause}` : ''}`
}

export function runFfmpeg(args: string[], opts: RunFfmpegOptions = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) {
      reject(new FfmpegCanceledError())
      return
    }
    // Threads gibt es nur beim Start: Ein Auftrag, der während einer Ausgabe beginnt, rechnet mit
    // wenigen (auftragsPrioritaet.ts); einer, der schon lief, nur mit niedriger Priorität.
    const lage = ffmpegLage()
    const proc = spawn(ffmpegBinPath('ffmpeg'), lage.niedrig ? mitWenigThreads(args) : args, {
      windowsHide: true
    })
    running.add(proc)
    // gleich beim Start: Ein Import, der während einer Ausgabe beginnt, steht von Anfang an zurück.
    // Bei einem Wechsel der Lage stellt der Abgleich alle laufenden um, diesen eingeschlossen.
    const vorher = angewandt
    ffmpegLageAbgleichen()
    if (angewandt && vorher && proc.pid) setzePrioritaet(proc.pid, true)
    lageTaktPruefen()
    const onAbort = (): void => {
      proc.kill('SIGKILL')
    }
    opts.signal?.addEventListener('abort', onAbort, { once: true })
    let buf = ''
    let tail = ''
    let last = 0
    proc.stdout.on('data', (chunk: Buffer) => {
      buf += chunk.toString()
      const lines = buf.split('\n')
      buf = lines.pop() ?? ''
      for (const line of lines) {
        const eq = line.indexOf('=')
        if (eq < 0 || line.slice(0, eq) !== 'out_time_us') continue
        const us = Number(line.slice(eq + 1))
        const dur = opts.durationSec
        if (!dur || dur <= 0 || !Number.isFinite(us) || us < 0) continue
        const p = Math.min(0.999, us / 1e6 / dur)
        // gedrosselt: jede Meldung geht per IPC an alle Fenster
        if (p - last >= 0.005) {
          last = p
          opts.onProgress?.(p)
        }
      }
    })
    proc.stderr.on('data', (chunk: Buffer) => {
      tail = (tail + chunk.toString()).slice(-16000)
    })
    proc.on('error', (err: NodeJS.ErrnoException) => {
      running.delete(proc)
      lageTaktPruefen()
      opts.signal?.removeEventListener('abort', onAbort)
      reject(err.code === 'ENOENT' ? new Error('ffmpeg nicht gefunden') : err)
    })
    proc.on('close', (code) => {
      running.delete(proc)
      lageTaktPruefen()
      opts.signal?.removeEventListener('abort', onAbort)
      if (opts.signal?.aborted) reject(new FfmpegCanceledError())
      else if (code === 0) {
        opts.onStderr?.(tail)
        resolve()
      } else reject(new Error(ffmpegErrorText(code, tail)))
    })
  })
}
