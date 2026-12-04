// Bildtakt des Streams (Paket ST6; rein, getestet): legt jedes Bild auf seinen Platz im Strom.
// ffmpeg zählt die Bilder (setpts=N+k0, wie asetpts den Ton) – Bild Nummer n steht im Strom zur
// Zeit (k0 + n) / fps. Darum wird jeder Platz genau einmal geschrieben: Fehlt ein Bild, steht dort
// das vorige noch einmal (Wiederholung); kommen zwei auf denselben Platz, fällt das spätere weg.
// Vorher nahm ffmpeg die Wanduhr bei der Ankunft (-use_wallclock_as_timestamps): Stockte der main,
// kamen die gestauten paints gesammelt an und lagen im Strom auf einem Haufen, der Ton nicht
// (macOS-Runner bis −126 ms; Skill ffmpeg-labor).
//
// Wohin ein Bild gehört, sagt seine Kennung (shared/bildkennung.ts): die Wanduhr, zu der die
// Medien-Uhr des Spiegels bei ihm stand (ST8; nach ihr läuft auch der Ton) – auch nach einem
// Stocken. Ohne Kennung (Stage-Timer, Leiste nicht lesbar, Zeit unglaubwürdig) gilt die Ankunft.
// Trägt ein paint dieselbe Kennung wie zuvor, hat sich nur das Bild drumherum geändert (Video
// steht, Überblendung zu einem Standbild): Es gilt ab seiner Ankunft, ein neues Videobild hat aber
// Vorrang – sonst verdrängten die Zwischenbilder einer Überblendung die Videobilder. paints kommen
// in der Reihenfolge, in der sie entstanden: Was später ankommt, ist das jüngere Bild.
//
// Die Kennungen liegen im Raster des Videos (seine Bilder auf der Medien-Uhr; ohne Kennung im
// Raster des Fensters), das nie genau auf dem Raster des Stroms liegt. Läge es um einen halben
// Platz daneben, kippte jedes Zittern das Runden mal auf den einen, mal auf den anderen Platz –
// Bilder fielen weg, andere stünden doppelt. Darum kommt ein Bild im Takt des vorigen auf den
// Platz nach ihm, solange es dort nicht zu weit neben seiner Zeit liegt; erst dann zählt wieder
// der nächste Platz zu seiner Zeit, gerundet um die gemessene Lage des Rasters (Phase). Um wie
// viel die Bilder so neben ihrer Zeit liegen, sagt versatzMs – um so viel muss der Ton mit.
//
// Wiederholt wird erst nach der Geduld (wie im Tontakt): So lange darf ein paint unterwegs sein.
// Ein Takt nach einem Stocken des main kommt zu spät und füllt nichts – erst landen die gestauten
// paints auf ihren Plätzen.

export interface BildtaktOptionen {
  /** Bilder je Sekunde des Stroms */
  fps: number
  /** So lange (ms) wartet ein Platz auf sein Bild, bevor das vorige wiederholt wird */
  geduldMs: number
}

export const BILDTAKT_VORGABE: BildtaktOptionen = { fps: 30, geduldMs: 200 }

/** Kennung bis so weit (ms) nach der Ankunft gilt noch: Der Spiegel zeichnet ein Bild oft, bevor
 *  die Medien-Uhr es erreicht (CI: bis 44 ms; der paint kommt kaum später an), und die Uhren der
 *  Prozesse gehen nie ganz gleich */
const VORAUS_MS = 100
/** Ältere Kennung (ms) gilt nicht – die Leiste steht seit Sekunden, oder etwas stimmt nicht */
const ALT_MS = 2000
/** Ein Takt, der um mehr als so viele Abstände zu spät kommt, füllt nichts (main stockte) */
const SPAET_FAKTOR = 3
/** Ein Bild im Takt des vorigen kommt mindestens so viele Plätze nach ihm (60 Bilder/s im
 *  30er-Strom: ein halber – dann fällt jedes zweite zu Recht weg) */
const TAKT_ABSTAND = 0.75
/** So weit (Plätze) darf ein Bild im Takt neben seiner Zeit liegen, sonst zählt seine Zeit */
const TOLERANZ = 0.75
/** Phase des Rasters der Kennungen aus so vielen Bildern mit Kennung, frühestens ab so vielen */
const PHASE_FENSTER = 15
const PHASE_MIN = 5
/** So gebündelt (mittlere Länge der Zeiger) müssen die Reste liegen, sonst bleibt die Phase –
 *  bei 25 oder 60 Bildern/s im 30er-Strom verteilen sie sich, ein gemeinsames Raster gibt es nicht */
const PHASE_BUENDIG = 0.7
/** Darüber springt die Phase um einen Platz (sie wandert langsam, wenn die Medien-Uhr anders geht
 *  als die Wanduhr) */
const PHASE_GRENZE = 0.75
/** Versatz aus so vielen geschriebenen Bildern mit Kennung, frühestens ab so vielen */
const VERSATZ_FENSTER = 60
const VERSATZ_MIN = 3
/** So viele Wechsel warten höchstens auf ihren Platz */
const WECHSEL_MAX = 64

/**
 * Start des Stroms auf dem Raster von ffmpeg: Gezählte Bilder (Zeitbasis 1/fps) liegen auf
 * Vielfachen von 1/fps seit 1970 – ein Start dazwischen rutschte bei den Bildern auf das Raster,
 * beim Ton nicht (Labor: bis 33 ms Versatz). Also gleich auf dem nächsten Rasterpunkt starten.
 */
export function rasterStart(jetztMs: number, fps: number): { startMs: number; k0: number } {
  const k0 = Math.ceil((jetztMs * fps) / 1000)
  return { startMs: (k0 * 1000) / fps, k0 }
}

/** Bis zu so viel Rückstand (s) bei ffmpeg geht jedes Bild hinaus – auch ein Schub nach einem
 *  Hänger, mit den echten Bildern statt Wiederholungen */
export const RUECKSTAU_WIEDERHOLEN_S = 1
/** Darüber kommt ffmpeg dauerhaft nicht nach: neu starten, statt den Speicher zu füllen */
export const RUECKSTAU_NEUSTART_S = 3
/** So lange (ms) nach der Verbindung liest ffmpeg oft noch keine Bilder: Es öffnet den Ton-Eingang
 *  und startet den Encoder (Quick Sync lokal über 1 s). Wiederholt wird auch dann (Speicher), als
 *  „kommt nicht nach“ gemeldet erst danach – sonst stünde es nach manchem Start im Protokoll. */
export const RUECKSTAU_ANLAUF_MS = 3000

/**
 * Was mit dem nächsten Bild geschieht, je nachdem, wie viel ffmpeg noch nicht gelesen hat
 * (`wartendBytes`). Jeder Platz muss trotzdem genau einmal hinaus – ffmpeg zählt die Bilder. Kommt
 * ffmpeg nicht nach, geht darum statt des neuen Bildes das zuletzt geschriebene noch einmal: derselbe
 * Puffer, die Verbindung hält nur einen Verweis, der Speicher wächst nicht.
 */
export function rueckstau(
  wartendBytes: number,
  bildBytes: number,
  fps: number
): 'schreiben' | 'wiederholen' | 'neustart' {
  const sekunden = wartendBytes / bildBytes / fps
  if (sekunden > RUECKSTAU_NEUSTART_S) return 'neustart'
  if (sekunden > RUECKSTAU_WIEDERHOLEN_S) return 'wiederholen'
  return 'schreiben'
}

/**
 * Rückstand ohne den Rest des Anlaufs. Beim ersten Schreiben nach dem Start gehen alle Plätze
 * seit dem Startpunkt auf einmal hinaus – so lange brauchte ffmpeg, bis es sich verband, und alle
 * zeigen das erste Bild (ein Puffer). Das ist kein „kommt nicht nach“: ffmpeg liest ihn als
 * Erstes und holt ihn auf. Zählte er mit, hieße jeder Start über 1 s „kommt nicht nach“, und
 * echte Bilder fielen weg; über 3 s (Kaltstart, Virenscanner) startete ffmpeg immer wieder neu.
 * `wartend`: noch nicht an ffmpeg gegangen, `gesendet`: alle je geschriebenen Bytes, `anlaufBis`:
 * so viele davon gehörten zum Anlauf.
 */
export function rueckstandOhneAnlauf(wartend: number, gesendet: number, anlaufBis: number): number {
  const hinaus = gesendet - wartend
  return Math.max(0, wartend - Math.max(0, anlaufBis - hinaus))
}

/** Weiter (s) liegt der Strom nur neben der Uhr, wenn sie verstellt wurde */
export const UHR_SPRUNG_S = 10

/**
 * Wurde die Uhr verstellt? Die Plätze rechnen mit der Wanduhr: Vorgestellt, stünden Stunden an
 * Wiederholungen auf einmal an; zurückgestellt, lägen alle Bilder hinter dem Strom und fielen weg.
 * Dann startet der Sender ffmpeg neu (neuer Startpunkt). Vor dem ersten Bild nie – das Fenster
 * des Spiegels kann noch laden.
 */
export function uhrGesprungen(
  position: number,
  startMs: number,
  jetztMs: number,
  fps: number
): boolean {
  if (position === 0) return false
  const soll = ((jetztMs - startMs) * fps) / 1000
  return Math.abs(soll - position) > UHR_SPRUNG_S * fps
}

export class Bildtakt<T> {
  /**
   * verworfen: kam zu spät (sein Platz war schon mit einer Wiederholung belegt); überzählig: sein
   * Platz hatte schon ein neues Bild (mehr Bilder als Plätze, 60 in 30) – fällt zu Recht weg;
   * wiederholt: Platz ohne neues Bild
   */
  readonly zaehler = { verworfen: 0, ueberzaehlig: 0, wiederholt: 0, ohneKennung: 0 }
  /** Plätze 0 … geschrieben − 1 sind an ffmpeg gegangen */
  private geschrieben = 0
  /** Platz des letzten neuen Bildes (keine Wiederholung) */
  private letzterNeuerPlatz = -1
  /** Ankunft des letzten neuen Bildes (ms): Solange paints kommen, wiederholt der Takt nichts */
  private letzteNeue = -Infinity
  /** Was ein leerer Platz zeigt: das jüngste Bild */
  private inhalt: { wert: T } | null = null
  /** paints mit alter Kennung seit dem letzten neuen Bild, je ab dem Platz ihrer Ankunft */
  private readonly wechsel: { wert: T; ab: number }[] = []
  private letzteKennung = -Infinity
  /** Lage des Rasters der Kennungen in Plätzen: Ein Bild bei x gehört auf round(x − phase) */
  private phase: number | null = null
  private readonly reste: number[] = []
  private letztesSicheres: { x: number; k: number } | null = null
  private readonly versaetze: number[] = []
  private letzterTick: number | null = null

  constructor(
    private readonly startMs: number,
    private readonly o: BildtaktOptionen
  ) {}

  /** So viele Plätze sind geschrieben */
  get position(): number {
    return this.geschrieben
  }

  /** Um so viele ms liegen die Bilder mit Kennung im Strom hinter ihrer Zeit (Mittel) */
  get versatzMs(): number | null {
    if (this.versaetze.length < VERSATZ_MIN) return null
    return this.versaetze.reduce((a, b) => a + b, 0) / this.versaetze.length
  }

  /** Platz (mit Bruchteil) einer Wanduhrzeit */
  private platz(ms: number): number {
    return ((ms - this.startMs) * this.o.fps) / 1000
  }

  /**
   * Ein paint ist da: was jetzt an ffmpeg geht (oft nur das Bild, nach einer Lücke davor die
   * Wiederholungen des vorigen, zu spät gar nichts). `kennungMs`: volle Wanduhr aus der Leiste.
   */
  bild(wert: T, ankunftMs: number, kennungMs: number | null = null): T[] {
    const kennung =
      kennungMs !== null && kennungMs <= ankunftMs + VORAUS_MS && kennungMs >= ankunftMs - ALT_MS
        ? kennungMs
        : null
    if (kennung !== null && kennung <= this.letzteKennung) {
      this.wechselMerken(wert, Math.round(this.platz(ankunftMs)))
      return []
    }
    this.letzteNeue = ankunftMs
    let k: number
    let x: number | null = null
    if (kennung !== null) {
      this.letzteKennung = kennung
      x = this.platz(kennung)
      k = this.sichererPlatz(x)
    } else {
      this.zaehler.ohneKennung++
      k = Math.round(this.platz(ankunftMs))
    }
    // Das erste Bild steht auch auf den Plätzen vor sich: Der Strom beginnt mit dem Start
    if (!this.inhalt) this.inhalt = { wert }
    if (k < this.geschrieben) {
      // Platz schon mit einem neueren Bild belegt: überzählig; mit einer Wiederholung: zu spät.
      // Vor dem Start ist nichts verloren.
      if (k <= this.letzterNeuerPlatz) this.zaehler.ueberzaehlig++
      else if (this.geschrieben > 0) this.zaehler.verworfen++
      // zu spät für seinen Platz, aber das jüngste Bild: Es zeigen die nächsten leeren Plätze,
      // und was noch wechseln wollte, ist älter
      this.inhalt = { wert }
      this.wechsel.length = 0
      return []
    }
    const aus: T[] = []
    this.fuellen(k, aus)
    this.wechsel.length = 0
    aus.push(wert)
    this.geschrieben = k + 1
    this.letzterNeuerPlatz = k
    this.inhalt = { wert }
    if (x !== null) {
      this.versaetze.push(((k - x) * 1000) / this.o.fps)
      if (this.versaetze.length > VERSATZ_FENSTER) this.versaetze.shift()
    }
    return aus
  }

  /**
   * Takt des Senders: Kam länger als die Geduld kein neues Bild (Standbild, Spiegel stockt),
   * bekommen die Plätze bis kurz vor die Uhr das letzte – wie der Ton-Takt Stille. Solange paints
   * kommen, füllt jedes selbst die Lücke vor sich. Kommt der Takt selbst zu spät, stockte der main
   * – dann warten die gestauten paints in der Schlange und kommen zuerst dran; arbeitet der main
   * sie ab, sind sie neu, und der Takt füllt ihre Plätze nicht vor.
   */
  tick(jetztMs: number, intervallMs: number): T[] {
    const spaet =
      this.letzterTick !== null && jetztMs - this.letzterTick > SPAET_FAKTOR * intervallMs
    this.letzterTick = jetztMs
    if (spaet || !this.inhalt || jetztMs - this.letzteNeue < this.o.geduldMs) return []
    const aus: T[] = []
    this.fuellen(Math.floor(this.platz(jetztMs - this.o.geduldMs)) + 1, aus)
    return aus
  }

  /** Plätze bis `bis` (ausschließlich) mit dem, was dort gilt */
  private fuellen(bis: number, aus: T[]): void {
    while (this.geschrieben < bis) {
      let neu = false
      while (this.wechsel.length && this.wechsel[0].ab <= this.geschrieben) {
        this.inhalt = { wert: this.wechsel.shift()!.wert }
        neu = true
      }
      if (!neu) this.zaehler.wiederholt++
      aus.push(this.inhalt!.wert)
      this.geschrieben++
    }
  }

  /** paint mit alter Kennung: gilt ab dem Platz seiner Ankunft, bis ein neues Bild kommt */
  private wechselMerken(wert: T, ab: number): void {
    if (ab < this.geschrieben) {
      // Platz schon geschrieben: zeigt ab dem nächsten freien
      this.inhalt = { wert }
      this.wechsel.length = 0
      return
    }
    const letzter = this.wechsel.at(-1)
    if (letzter && letzter.ab === ab) letzter.wert = wert
    else this.wechsel.push({ wert, ab })
    if (this.wechsel.length > WECHSEL_MAX) this.inhalt = { wert: this.wechsel.shift()!.wert }
  }

  /**
   * Platz eines Bildes mit Kennung. Im Takt des vorigen (gut ein Platz später) der Platz nach ihm,
   * solange das höchstens TOLERANZ neben seiner Zeit liegt: Ein einzelnes spät gezeichnetes Bild
   * nähme sonst den Platz des nächsten (Lücke und Wegfall), Zittern an der Rundungsgrenze ebenso.
   * Sonst – erstes Bild, Lücke, anderer Takt (25 oder 60 Bilder/s) – der Platz zu seiner Zeit.
   */
  private sichererPlatz(x: number): number {
    if (this.phase === null) this.phase = x - Math.round(x)
    const soll = x - this.phase
    let k = Math.round(soll)
    const v = this.letztesSicheres
    if (v && x - v.x >= TAKT_ABSTAND && Math.abs(v.k + 1 - soll) <= TOLERANZ) k = v.k + 1
    this.letztesSicheres = { x, k }
    this.phaseSchaetzen(x - Math.round(x), x - k)
    return k
  }

  /**
   * Phase als Mittel der Reste auf dem Kreis (−0,5 und +0,5 sind dieselbe Lage). `bezug`: so weit
   * liegt das letzte Bild hinter seinem Platz – von den gleichwertigen Lagen gilt die nächste
   * dazu, damit die Bilder im Takt auf ihren Plätzen bleiben (und nichts zwischen +0,5 und −0,5
   * pendelt).
   */
  private phaseSchaetzen(rest: number, bezug: number): void {
    this.reste.push(rest)
    if (this.reste.length > PHASE_FENSTER) this.reste.shift()
    if (this.reste.length < PHASE_MIN) return
    let c = 0
    let s = 0
    for (const r of this.reste) {
      c += Math.cos(2 * Math.PI * r)
      s += Math.sin(2 * Math.PI * r)
    }
    if (Math.hypot(c, s) < PHASE_BUENDIG * this.reste.length) return
    let p = Math.atan2(s, c) / (2 * Math.PI)
    // erst über der Grenze ein Platz weiter: Die Uhr der Bilder wandert langsam gegen die Wanduhr
    p += Math.round(bezug - p)
    if (p > PHASE_GRENZE) p -= 1
    else if (p < -PHASE_GRENZE) p += 1
    this.phase = p
  }
}
