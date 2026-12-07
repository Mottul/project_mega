// Drossel für OSC-Feedback: Ein Gerät im LAN, das den Eingangsport flutet, darf die Fenster nicht
// mit Meldungen einfrieren. Reale Feedback-Quellen (Faderbewegungen) melden deutlich weniger.
// Eigene Klasse mit Uhr und Protokoll von außen, damit sie ohne Warten prüfbar ist.

export const MAX_FEEDBACK_PRO_SEKUNDE = 200

export class FeedbackDrossel {
  private fensterStart = Number.NEGATIVE_INFINITY
  private rest = 0
  /** Verworfene der laufenden Flutwelle; 0 = keine Welle */
  private verworfen = 0
  private verwarfImFenster = false

  constructor(
    private readonly log: (text: string) => void,
    private readonly jetzt: () => number = Date.now,
    private readonly max = MAX_FEEDBACK_PRO_SEKUNDE
  ) {}

  /** true = `anzahl` Meldungen passen noch ins Budget der laufenden Sekunde; false = verwerfen. */
  einraeumen(anzahl: number): boolean {
    const t = this.jetzt()
    if (t - this.fensterStart >= 1000) {
      // Eine ganze Sekunde ohne Verwurf beendet die Welle: eine Zeile mit der Summe. Ruhig war
      // auch eine Lücke von über einer Sekunde nach dem letzten Fenster.
      const ruhig = !this.verwarfImFenster || t - this.fensterStart >= 2000
      if (ruhig && this.verworfen > 0) {
        this.log(`[osc] Flut vorbei – ${this.verworfen} Meldungen verworfen`)
        this.verworfen = 0
      }
      this.fensterStart = t
      this.rest = this.max
      this.verwarfImFenster = false
    }
    if (anzahl > this.rest) {
      // Erster Verwurf einer Welle: genau eine Zeile, nicht eine je Paket
      if (this.verworfen === 0) {
        this.log(`[osc] Feedback gedrosselt (über ${this.max}/s) – verwerfe, bis es ruhiger wird`)
      }
      this.verworfen += anzahl
      this.verwarfImFenster = true
      return false
    }
    this.rest -= anzahl
    return true
  }
}
