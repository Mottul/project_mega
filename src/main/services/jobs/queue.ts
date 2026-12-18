// Gemeinsame Warteschlange aller Aufträge. Drei Spuren: Der Player-Import hat eine eigene (wartet
// nie auf einen langen Konverter-Stapel – die Show-Vorbereitung geht vor), Video-Konverter und
// Video-Generator teilen sich so viele, wie der Nutzer parallel erlaubt (GPU-Sitzungen), die
// Downloads des YouTube-Downloaders laufen daneben (Netz statt Rechenzeit).
// Aufträge mit gleichem Sperr-Schlüssel laufen nie gleichzeitig: Der wartende bleibt in der
// Schlange (abbrechbar, belegt keinen Platz), andere Aufträge ziehen an ihm vorbei.
// Solange eine Ausgabe läuft (Stream, NDI, Ausgabefenster), rechnet je Spur nur ein Auftrag (ST9):
// Ein Stream und zwei 4K-Importe lagen bis 0,5 s hinter der Uhr, mit einem Import 0,1 s.

export type Lane = 'player' | 'converter' | 'download'

interface Entry {
  id: string
  lane: Lane
  start: () => Promise<void>
  key?: string
}

export class JobQueue {
  private waiting: Entry[] = []
  private running = new Map<string, Lane>()
  private busyKeys = new Set<string>()
  /** laufende start()-Aufrufe samt Aufräumen – für idle() beim Beenden der App */
  private active = new Set<Promise<void>>()
  private limits: Record<Lane, number> = { player: 1, converter: 1, download: 2 }
  /** true = eine Ausgabe läuft: je rechnender Spur nur ein Auftrag (Rückruf aus main/index.ts) */
  private einzeln: () => boolean = () => false

  setLimit(lane: Lane, n: number): void {
    this.limits[lane] = Math.max(1, Math.min(8, Math.round(n) || 1))
    this.pump()
  }

  /** Rückruf: Läuft eine Ausgabe? Dann rechnet je Spur nur ein Auftrag (Downloads ausgenommen). */
  setEinzeln(fn: () => boolean): void {
    this.einzeln = fn
    this.pump()
  }

  /** Die Lage hat sich geändert (Ausgabe beendet): Wartende dürfen nachrücken */
  anstossen(): void {
    this.pump()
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

  /**
   * Auftrag einreihen; start() läuft, sobald in seiner Spur ein Platz frei ist und kein
   * Auftrag mit demselben `key` läuft.
   */
  add(id: string, lane: Lane, start: () => Promise<void>, key?: string): void {
    this.waiting.push({ id, lane, start, key })
    this.pump()
  }

  /** Noch nicht gestarteten Auftrag entfernen. false = läuft bereits oder unbekannt. */
  remove(id: string): boolean {
    const i = this.waiting.findIndex((e) => e.id === id)
    if (i < 0) return false
    this.waiting.splice(i, 1)
    return true
  }

  runningCount(lane: Lane): number {
    let n = 0
    for (const l of this.running.values()) if (l === lane) n++
    return n
  }

  /** Laufende und wartende Aufträge (für „Wirklich beenden?“) */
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
    for (let i = 0; i < this.waiting.length;) {
      const e = this.waiting[i]
      if (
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
  }
}

export const jobQueue = new JobQueue()
