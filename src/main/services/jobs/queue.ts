// Gemeinsame Warteschlange aller Aufträge. Drei Spuren: Der Player-Import hat eine eigene (wartet
// nie auf einen langen Konverter-Stapel – die Show-Vorbereitung geht vor), Video-Konverter und
// Video-Generator teilen sich so viele, wie der Nutzer parallel erlaubt (GPU-Sitzungen), die
// Downloads des YouTube-Downloaders laufen daneben (Netz statt Rechenzeit).
// Aufträge mit gleichem Sperr-Schlüssel laufen nie gleichzeitig: Der wartende bleibt in der
// Schlange (abbrechbar, belegt keinen Platz), andere Aufträge ziehen an ihm vorbei.
// Solange eine Ausgabe läuft (Stream, NDI, Ausgabefenster), rechnet je Spur nur ein Auftrag (ST9):
// Ein Stream und zwei 4K-Importe lagen bis 0,5 s hinter der Uhr, mit einem Import 0,1 s.
// Laufen zwei Streams (Player und Timer), warten neue Aufträge der rechnenden Spuren ganz (ST10):
// Sie bleiben in der Schlange, mit Grund für die Zeile, bis die Lage es erlaubt oder der Nutzer
// „Trotzdem jetzt“ wählt. Laufende Aufträge bleiben.

import type { AuftragHalt } from '../convert/auftragsPrioritaet'

export type Lane = 'player' | 'converter' | 'download'

/** Meldet, ob ein wartender Auftrag zurückgehalten wird (null = nicht mehr) und ob per Hand */
export type HaltMelder = (halt: AuftragHalt | null, trotzdem: boolean) => void

interface Entry {
  id: string
  lane: Lane
  start: () => Promise<void>
  key?: string
  onHalt?: HaltMelder
  /** zuletzt gemeldeter Halt, als Vergleichsschlüssel (Text und Gründe) */
  halt?: string
  /** „Trotzdem jetzt“: hält nicht mehr an, die übrigen Grenzen gelten weiter */
  trotzdem?: boolean
}

/** So oft fragt die Schlange die Lage nach, solange Aufträge warten */
export const HALTE_TAKT_MS = 1000

export class JobQueue {
  private waiting: Entry[] = []
  private running = new Map<string, Lane>()
  private busyKeys = new Set<string>()
  /** laufende start()-Aufrufe samt Aufräumen – für idle() beim Beenden der App */
  private active = new Set<Promise<void>>()
  private limits: Record<Lane, number> = { player: 1, converter: 1, download: 2 }
  /** true = eine Ausgabe läuft: je rechnender Spur nur ein Auftrag (Rückruf aus main/index.ts) */
  private einzeln: () => boolean = () => false
  /** Grund, aus dem neue Aufträge der rechnenden Spuren gerade warten (ST10); null = keiner */
  private halten: (() => AuftragHalt | null) | null = null
  private halteTakt: ReturnType<typeof setInterval> | null = null

  setLimit(lane: Lane, n: number): void {
    this.limits[lane] = Math.max(1, Math.min(8, Math.round(n) || 1))
    this.pump()
  }

  /** Rückruf: Läuft eine Ausgabe? Dann rechnet je Spur nur ein Auftrag (Downloads ausgenommen). */
  setEinzeln(fn: () => boolean): void {
    this.einzeln = fn
    this.pump()
  }

  /**
   * Rückruf: Sollen neue Aufträge warten (zwei Streams, ST10)? Downloads ausgenommen – ffmpeg
   * kopiert dort nur oder kodiert Ton. Die Lage ändert sich, ohne dass jemand anstößt (ein Stream
   * oder NDI beginnt oder endet): Solange Aufträge warten, fragt die Schlange sie im Takt nach –
   * einmal je Durchlauf, nicht je Auftrag.
   */
  setHalten(fn: () => AuftragHalt | null): void {
    this.halten = fn
    this.pump()
  }

  /** Die Lage hat sich geändert (Ausgabe beendet): Wartende dürfen nachrücken */
  anstossen(): void {
    this.pump()
  }

  /**
   * „Trotzdem jetzt“: den wartenden Auftrag nicht mehr zurückhalten. Er rechnet dann mit den
   * Grenzen aus ST9 (niedrige Priorität, wenige Threads, je Spur einer) und startet, sobald seine
   * Spur frei ist – meist sofort. false = läuft schon oder unbekannt.
   */
  trotzdem(id: string): boolean {
    const e = this.waiting.find((w) => w.id === id)
    if (!e) return false
    e.trotzdem = true
    this.pump()
    return true
  }

  /** Plätze einer Spur jetzt – ein Fehler im Rückruf darf die Schlange nicht anhalten */
  private platz(lane: Lane): number {
    if (lane === 'download') return this.limits[lane]
    let einzeln = false
    try {
      einzeln = this.einzeln()
    } catch {
      // Grenze der Spur
    }
    return einzeln ? 1 : this.limits[lane]
  }

  /** Halt jetzt – auch hier hält ein Fehler im Rückruf die Schlange nicht an */
  private haltJetzt(): AuftragHalt | null {
    if (!this.halten) return null
    try {
      return this.halten()
    } catch {
      return null
    }
  }

  /** Halt melden, wenn er sich geändert hat; true = der Auftrag wird zurückgehalten */
  private haltPruefen(e: Entry, jetzt: AuftragHalt | null): boolean {
    const halt = e.lane === 'download' || e.trotzdem ? null : jetzt
    const schluessel = halt ? `${halt.text}|${halt.grund.join('|')}` : undefined
    if (schluessel !== e.halt) {
      const war = e.halt !== undefined
      e.halt = schluessel
      // die erste Meldung „hält nicht“ ist keine: Der Auftrag stand nie zurück
      if (halt || war) {
        try {
          e.onHalt?.(halt, e.trotzdem === true)
        } catch {
          // Anzeige und Protokoll – die Schlange läuft weiter
        }
      }
    }
    return halt !== null
  }

  /** Takt nur, solange Aufträge warten, die die Lage zurückhalten könnte */
  private halteTaktPruefen(): void {
    const haelt =
      this.halten !== null && this.waiting.some((e) => e.lane !== 'download' && !e.trotzdem)
    if (haelt && !this.halteTakt) {
      this.halteTakt = setInterval(() => this.pump(), HALTE_TAKT_MS)
      this.halteTakt.unref?.()
    } else if (!haelt && this.halteTakt) {
      clearInterval(this.halteTakt)
      this.halteTakt = null
    }
  }

  /**
   * Auftrag einreihen; start() läuft, sobald in seiner Spur ein Platz frei ist und kein
   * Auftrag mit demselben `key` läuft.
   */
  add(id: string, lane: Lane, start: () => Promise<void>, key?: string, onHalt?: HaltMelder): void {
    this.waiting.push({ id, lane, start, key, onHalt })
    this.pump()
  }

  /** Noch nicht gestarteten Auftrag entfernen. false = läuft bereits oder unbekannt. */
  remove(id: string): boolean {
    const i = this.waiting.findIndex((e) => e.id === id)
    if (i < 0) return false
    this.waiting.splice(i, 1)
    this.halteTaktPruefen()
    return true
  }

  runningCount(lane: Lane): number {
    let n = 0
    for (const l of this.running.values()) if (l === lane) n++
    return n
  }

  /** Laufende und wartende Aufträge (für „Wirklich beenden?“) – zurückgehaltene zählen mit */
  count(): number {
    return this.running.size + this.waiting.length
  }

  /** Läuft oder wartet noch etwas? */
  busy(): boolean {
    return this.running.size > 0 || this.waiting.length > 0
  }

  /**
   * Wartet, bis kein Auftrag mehr läuft – einschließlich dessen, was ein Auftrag nach dem
   * Abbrechen noch aufräumt (halbe Ausgaben löschen). Nachrückende zählen mit.
   */
  async idle(): Promise<void> {
    while (this.active.size) await Promise.allSettled([...this.active])
  }

  private pump(): void {
    const halt = this.waiting.length ? this.haltJetzt() : null
    for (let i = 0; i < this.waiting.length;) {
      const e = this.waiting[i]
      if (
        this.haltPruefen(e, halt) ||
        this.runningCount(e.lane) >= this.platz(e.lane) ||
        (e.key !== undefined && this.busyKeys.has(e.key))
      ) {
        i++
        continue
      }
      this.waiting.splice(i, 1)
      this.running.set(e.id, e.lane)
      if (e.key !== undefined) this.busyKeys.add(e.key)
      // Fehler behandelt der Auftraggeber selbst; die Schlange darf nie hängen bleiben
      const done: Promise<void> = Promise.resolve()
        .then(e.start)
        .catch(() => {})
        .finally(() => {
          this.active.delete(done)
          this.running.delete(e.id)
          if (e.key !== undefined) this.busyKeys.delete(e.key)
          this.pump()
        })
      this.active.add(done)
    }
    this.halteTaktPruefen()
  }
}

export const jobQueue = new JobQueue()
