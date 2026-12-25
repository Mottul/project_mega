// Nur für die Labortests (*.lab.test.ts): ein Programm starten und auf sein Ergebnis warten, mit
// Zeitlimit. Ohne Limit hält ein hängendes ffmpeg alles an: Solange der Test synchron wartet, greift
// auch Vitests eigene Zeitgrenze nicht. Am 25. Dezember 2026 stand die CI am Mac so 44 Minuten, und
// kein Wort sagte, welcher Aufruf es war.

// eslint-disable-next-line no-restricted-imports -- nur in Labortests, nie im main-Prozess
import { execFileSync, type ExecFileSyncOptions } from 'node:child_process'
import { basename } from 'node:path'

/** Ein Lauf im Labor dauert Sekunden, auf den langsamsten CI-Rechnern keine halbe Minute */
const LIMIT_MS = 60_000

export function laborLauf(exe: string, args: string[], opts: ExecFileSyncOptions = {}): Buffer {
  try {
    return execFileSync(exe, args, {
      ...{ maxBuffer: 256 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
      ...{ timeout: LIMIT_MS, killSignal: 'SIGKILL' },
      ...opts,
      encoding: 'buffer'
    }) as Buffer
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ETIMEDOUT') throw err
    const sekunden = Number(opts.timeout ?? LIMIT_MS) / 1000
    throw new Error(`${basename(exe)} hängt (nach ${sekunden} s beendet): ${args.join(' ')}`, {
      cause: err
    })
  }
}
