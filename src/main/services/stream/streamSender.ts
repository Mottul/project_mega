// Stream fürs Heimnetz: Bilder (und beim Video-Player der Ton) kommen aus der Offscreen-Erfassung
// des Werkzeugs (erfassung/offscreenErfassung.ts) – derselben, aus der auch NDI sendet. ffmpeg
// kodiert sie zu H.264 (+ AAC) in MPEG-TS, ein kleiner HTTP-Server verteilt den Strom unter
// /live.ts an alle Empfänger (Heimkino-Box, VLC …).
//
// - ffmpeg läuft nur, solange jemand zuschaut: Start beim ersten Empfänger, Ende kurz nach dem
//   letzten. Der Server läuft, solange „Stream“ an ist.
// - ffmpeg zählt die Bilder: Bild n liegt bei (k0 + n) / fps, ab einem Rasterpunkt seit 1970
//   (streamArgs). Welches Bild auf welchen Platz kommt, entscheidet der Bildtakt (bildtakt.ts):
//   beim Video-Player nach der Kennung aus dem Spiegel (wann er das Bild gezeichnet hat) – auch
//   wenn der main stockte und die paints gestaut ankommen –, ohne Kennung (Stage-Timer) nach der
//   Ankunft. Fehlt ein Bild (Standbild, Hänger), steht das vorige noch einmal da. Wie oft der main
//   stockt, steht im Protokoll (stockWaechter.ts). Die Bilder gehen über einen lokalen TCP-Port,
//   nicht über stdin (dort unter macOS nur 8 KB Puffer).
// - Ton: ffmpeg verbindet sich mit einem lokalen TCP-Port und liest Stereo-Float ohne
//   Zeitstempel; wohin jedes Sample gehört, entscheidet der Ton-Takt (tontakt.ts) nach der
//   Sample-Nummer der Blöcke – auch wenn sie nach einem Hänger als Schub kommen. Der Ton folgt der
//   Medien-Uhr, das Bild seiner Kennung: Um so viel, wie der Spiegel ein Bild nach der Medien-Uhr
//   zeichnet (er meldet es je Bild) und der Bildtakt es neben seine Zeit legt, liegt der Ton
//   später; vom Spiegel gelten nur Sprünge (spiegelAnteil.ts).
// - Im main-Prozess so wenig Arbeit wie möglich: Bilder nur, solange ffmpeg läuft, nie skalieren
//   (das macht ffmpeg), nicht dauernd neu zeichnen lassen.
// - Scheitert ein GPU-Encoder, einmal mit libx264 weiter (wie encodeWithFallback beim Konverter).

import { spawn, type ChildProcessByStdio } from 'node:child_process'
import { createServer, type Server } from 'node:http'
import net from 'node:net'
import type { Readable } from 'node:stream'
import type { StreamConfig, StreamStatus } from '@shared/types'
import { CPU_ENCODERS } from '@shared/encoderChoice'
import { resolveEncoder } from '../convert/encoders'
import type {
  ErfassungsAusgang,
  ErfassungsBild,
  ErfassungsTon,
  ErfassungsWunsch,
  OffscreenErfassung,
  Uebergabe
} from '../erfassung/offscreenErfassung'
import { ffmpegBinPath } from '../ffmpeg/ffmpegPath'
import { logLine } from '../log'
import { lanUrls } from '../remote/remoteHttp'
import {
  Bildtakt,
  rasterStart,
  rueckstandOhneAnlauf,
  rueckstau,
  RUECKSTAU_ANLAUF_MS,
  RUECKSTAU_NEUSTART_S,
  RUECKSTAU_WIEDERHOLEN_S,
  uhrGesprungen
} from './bildtakt'
import { buildStreamArgs, STREAM_TON_RATE, type StreamInput } from './streamArgs'
import { SpiegelAnteil } from './spiegelAnteil'
import { StockWaechter, STOCKEN_MS } from './stockWaechter'
import { stille, verschraenkt } from './tonFormat'
import { Tontakt, type TonPlatz } from './tontakt'
import { TsVerteiler } from './tsVerteiler'

/** So lange läuft ffmpeg nach dem letzten Empfänger weiter (Box schaltet kurz um, VLC lädt neu). */
const NACHLAUF_MS = 10_000
/** Takt, in dem fehlender Ton als Stille nachgeschoben wird */
const TON_TICK_MS = 20
/** So lange (ms) wartet ein Platz im Strom auf ein neues Bild, bevor das vorige wiederholt wird –
 *  so lange darf ein paint unterwegs sein (wie die Geduld des Ton-Takts) */
const BILD_GEDULD_MS = 200
/** Ist der Weg des Bildes so lange nach dem Start nicht gemessen, steht im Protokoll, warum */
const BILDWEG_GEDULD_MS = 5000
/** Verspätung des Spiegels gegen die Medien-Uhr: Median über so viele Bilder (drei Sekunden),
 *  frühestens ab so vielen (eine Sekunde Video) */
const SPIEGEL_PROBEN_MAX = 90
const SPIEGEL_PROBEN_MIN = 30
/** Weiter verschiebt der Sender den Ton nie (ms) – zeigt der Spiegel früh, auch nach vorn */
const BILDWEG_MIN_MS = -100
const BILDWEG_MAX_MS = 300
/** Erst ab so viel Änderung (ms) rückt der Sender den Ton – jedes Mal eine kurze Lücke oder ein
 *  paar ms weniger. Auf einem ruhigen Rechner wackelt die Messung um ±2–4 ms, unter Last wandert
 *  sie um ±15 ms (macOS-Runner, main f810d49: mit 5 ms 14 Wechsel in 25 s; an denselben Werten
 *  nachgerechnet mit 10 ms vier) */
const BILDWEG_SPRUNG_MS = 10
/** Blöcke mit zu früher Renderzeit und späte Bilder stehen höchstens so oft im Protokoll */
const AUSREISSER_MELDEN_MS = 5000

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err))

const median = (werte: number[]): number => {
  const s = [...werte].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

export interface StreamSenderOptions {
  /** Ton aus dem Spiegel mitsenden (Video-Player) */
  ton?: boolean
}

/** ffmpeg ohne stdin (die Bilder kommen über TCP), stdout = Strom, stderr = Meldungen */
type Ffmpeg = ChildProcessByStdio<null, Readable, Readable>

/** Bild-Weg zu einem laufenden ffmpeg: lokaler TCP-Port, EINE Verbindung */
interface BildWeg {
  server: net.Server
  socket: net.Socket | null
}

/** Ton-Weg zu einem laufenden ffmpeg */
interface TonWeg {
  server: net.Server
  socket: net.Socket | null
  takt: Tontakt
  tick: ReturnType<typeof setInterval> | null
  /** Sample-Nummer, falls ein Block keine mitbringt (zusammenhängend angenommen) */
  naechsterFrame: number
  /** Wanduhr beim Öffnen (ms): ab wann ein fehlender Weg des Bildes gemeldet wird */
  seit: number
  /** Blöcke mit zu früher Renderzeit seit der letzten Meldung: Zahl, größter Abstand, wann */
  ausreisser: { n: number; maxMs: number; gemeldet: number }
  /** so oft hat der Ton-Takt angesetzt (das erste Mal beim Start) */
  angesetzt: number
}

export class StreamSender implements ErfassungsAusgang {
  private server: Server | null = null
  private ffmpeg: Ffmpeg | null = null
  private readonly verteiler = new TsVerteiler((n) => this.onClients(n))
  private config: StreamConfig | null = null
  private mitTon = false
  private tonWeg: TonWeg | null = null
  private bildWeg: BildWeg | null = null
  /** Eingangsgröße des laufenden ffmpeg */
  private inputSize: StreamInput | null = null
  /** welches Bild auf welchen Platz im Strom (je Start von ffmpeg neu) */
  private takt: Bildtakt<Buffer> | null = null
  /** Wanduhr (ms) am Rasterpunkt des Starts: Platz 0 der Bilder, Sample 0 des Tons */
  private startMs = 0
  /** zuletzt an ffmpeg geschriebenes Bild – kommt ffmpeg nicht nach, geht es noch einmal */
  private zuletzt: Buffer | null = null
  /** Bytes an ffmpeg seit seinem Start, davon so viele im Anlauf (rueckstandOhneAnlauf) */
  private gesendet = 0
  private anlaufBis = 0
  /** Wanduhr (ms), als sich ffmpeg verband – Wiederholungen kurz danach meldet es nicht */
  private verbunden = 0
  /** Bild, das kam, bevor sich ffmpeg verbunden hat: geht hinaus, sobald die Verbindung steht */
  private wartend: ErfassungsBild | null = null
  /** Takt, der Plätze ohne neues Bild füllt (Standbild) und die Uhr prüft */
  private pump: ReturnType<typeof setInterval> | null = null
  /** fürs Protokoll gesammelt: zu spät für den Platz (Stand des Zählers), Wiederholungen wegen
   *  Rückstau, wann zuletzt gemeldet */
  private meldung = { verworfen: 0, rueckstau: 0, gemeldet: 0 }
  private nachlauf: ReturnType<typeof setTimeout> | null = null
  /** GPU-Encoder ist gescheitert: bis zum Stopp mit libx264 */
  private cpuOnly = false
  private encoder: string | null = null
  /** zählt jeden Start und Stopp: was nach einem await nicht mehr aktuell ist, bricht ab */
  private generation = 0
  private problem: string | null = null
  private falscheRateGemeldet = false
  /** Weg des Bildes, um den der Ton später liegt (ms); null, solange nicht gemessen */
  private bildweg: number | null = null
  /** „nicht messbar“ steht schon im Protokoll */
  private bildwegFehlt = false
  /** wie spät der Spiegel die letzten Bilder nach der Medien-Uhr gezeichnet hat (ms) */
  private spaeten: number[] = []
  /** so viele Übergaben meldete der Spiegel seit dem Start (fürs Protokoll) */
  private uebergaben = 0
  /** welcher Anteil des Spiegels am Weg des Bildes gilt (nur Sprünge, kein Wandern) */
  private spiegel = new SpiegelAnteil()
  /** wie oft der main stockt, solange ffmpeg läuft – gestaute paints mit Kennung kommen trotzdem
   *  auf ihren Platz, Bilder ohne (Stage-Timer) liegen so viel zu spät */
  private readonly stock = new StockWaechter((s) =>
    logLine(
      this.tag,
      'main-Prozess stockte:',
      `${s.n}-mal über ${STOCKEN_MS} ms, längstens ${s.maxMs} ms – Bilder ohne Kennung aus dieser ` +
        'Zeit liegen im Strom bis so viel zu spät'
    )
  )
  /** gemessene Datenrate: Bytes und Zeit beim letzten Statusabruf */
  private rate = { bytes: 0, at: 0, kbps: 0 }

  constructor(
    /** Präfix der Logzeilen, z. B. '[timer-stream]' */
    private readonly tag: string,
    /** Zustand geändert -> Status an die Fenster */
    private readonly emit: () => void,
    /** Offscreen-Erfassung des Werkzeugs (geteilt mit NDI) */
    private readonly erfassung: OffscreenErfassung
  ) {}

  get running(): boolean {
    return this.server != null
  }

  status(fallback: StreamConfig): StreamStatus {
    const cfg = this.config ?? fallback
    const now = Date.now()
    if (now - this.rate.at >= 1000) {
      const bytes = this.verteiler.bytes
      this.rate.kbps = this.rate.at
        ? Math.round(((bytes - this.rate.bytes) * 8) / (now - this.rate.at))
        : 0
      this.rate.bytes = bytes
      this.rate.at = now
    }
    return {
      running: this.running,
      config: cfg,
      clients: this.verteiler.count,
      kbps: this.ffmpeg ? this.rate.kbps : 0,
      encoder: this.ffmpeg ? this.encoder : null,
      urls: this.running ? lanUrls(cfg.port).map((u) => `${u}/live.ts`) : [],
      error: this.problem
    }
  }

  async start(cfg: StreamConfig, opts: StreamSenderOptions = {}): Promise<void> {
    this.stop(false)
    const gen = this.generation
    this.problem = null
    this.config = cfg
    this.mitTon = opts.ton === true
    this.cpuOnly = false
    this.bildweg = null
    this.bildwegFehlt = false
    this.spaeten = []
    this.uebergaben = 0
    this.spiegel = new SpiegelAnteil()
    this.falscheRateGemeldet = false

    const server = createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405).end()
        return
      }
      const path = (req.url ?? '/').split('?')[0]
      if (path === '/live.ts') {
        res.writeHead(200, {
          'Content-Type': 'video/mp2t',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*'
        })
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        res.socket?.setNoDelay(true)
        this.verteiler.add(res)
        logLine(this.tag, 'Empfänger verbunden:', req.socket.remoteAddress ?? '?')
        return
      }
      if (path === '/') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Mottulbox-Stream: /live.ts (H.264 in MPEG-TS) – z. B. in VLC öffnen.\n')
        return
      }
      res.writeHead(404).end()
    })
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(cfg.port, () => {
          server.off('error', reject)
          resolve()
        })
      })
    } catch (err) {
      server.close()
      if (gen !== this.generation) return
      const code = (err as NodeJS.ErrnoException).code
      this.report(
        code === 'EADDRINUSE'
          ? `Port ${cfg.port} ist schon belegt – in den Einstellungen einen anderen wählen.`
          : `Stream-Server startet nicht: ${message(err)}`
      )
      return
    }
    if (gen !== this.generation) {
      server.close()
      return
    }
    this.server = server
    // Encoder-Probeläufe jetzt anstoßen (einmal je Sitzung, gecacht): Liefen sie erst beim ersten
    // Empfänger, wartete die Box Sekunden länger auf das erste Bild.
    void resolveEncoder('auto').catch(() => {})
    // Ein Empfänger kann nach dem Stopp noch hängen; close() wartet sonst auf ihn.
    server.on('error', (err) => this.report(`Stream-Server: ${message(err)}`))
    // Bilder (und Ton) kommen ab jetzt aus der Erfassung – sie öffnet ihr Fenster bei Bedarf.
    this.erfassung.verbinde(this)

    logLine(
      this.tag,
      'gestartet:',
      `${cfg.width}x${cfg.height}@${cfg.fps}`,
      `Port ${cfg.port}`,
      this.mitTon ? 'mit Ton' : 'ohne Ton'
    )
    this.emit()
  }

  stop(emit = true): void {
    this.generation++
    this.stopEncoder()
    this.erfassung.trenne(this)
    this.verteiler.closeAll()
    if (this.server) {
      this.server.close()
      this.server.closeAllConnections?.()
      this.server = null
    }
    if (emit) {
      logLine(this.tag, 'gestoppt')
      this.emit()
    }
  }

  // --- Ausgang der Erfassung ---

  wunsch(): ErfassungsWunsch {
    const cfg = this.config
    return {
      width: cfg?.width ?? 1920,
      height: cfg?.height ?? 1080,
      fps: cfg?.fps ?? 30,
      // ffmpeg skaliert und passt ein – das Fenster darf eine andere Größe haben (NDI parallel)
      festeGroesse: false,
      takt: false,
      ton: this.mitTon,
      // allein: in die Auflösung einbetten, ein anderes Seitenverhältnis der Wand nicht verzerren
      fit: 'contain'
    }
  }

  willBilder(): boolean {
    return this.ffmpeg != null
  }

  bild(b: ErfassungsBild): void {
    const proc = this.ffmpeg
    const input = this.inputSize
    if (!proc || !input) return
    if (b.width !== input.width || b.height !== input.height) {
      // Größe geändert (Bildschirm-Skalierung umgestellt, NDI dazu oder weg): ffmpeg neu
      // starten, die Empfänger bleiben verbunden.
      logLine(this.tag, 'Bildgröße geändert:', `${b.width}x${b.height}`)
      this.neuStarten()
      return
    }
    // ffmpeg noch nicht verbunden: Das neueste Bild wartet. Der Takt beginnt erst mit der
    // Verbindung – was er vorher schriebe, fehlte im Strom, und jedes Bild danach läge zu früh.
    if (!this.bildWeg?.socket) {
      this.wartend = b
      return
    }
    const takt = this.takt
    if (!takt || this.uhrVerstellt(takt)) return
    const anlauf = takt.position === 0
    this.schreibe(proc, takt.bild(b.data, b.zeit, b.kennung ?? null), anlauf)
  }

  /**
   * Bilder des Takts an ffmpeg, der Reihe nach – jedes ist ein Platz im Strom. Kommt ffmpeg nicht
   * nach, geht statt eines neuen Bildes das zuletzt geschriebene noch einmal (ein Verweis auf
   * denselben Puffer, der Speicher wächst nicht); liegt es über 3 s zurück, startet es neu. Der
   * Anlauf – das erste Schreiben, alle Plätze seit dem Start – geht ungeprüft hinaus und zählt
   * danach nicht als Rückstand (bildtakt.ts).
   */
  private schreibe(proc: Ffmpeg, bilder: Buffer[], anlauf = false): void {
    const socket = this.bildWeg?.socket
    if (!socket || this.ffmpeg !== proc || !bilder.length) return
    if (anlauf) {
      for (const data of bilder) {
        socket.write(data)
        this.gesendet += data.length
      }
      this.zuletzt = bilder[bilder.length - 1]
      this.anlaufBis = this.gesendet
      return
    }
    const fps = this.config?.fps ?? 30
    for (const data of bilder) {
      const wartend = rueckstandOhneAnlauf(socket.writableLength, this.gesendet, this.anlaufBis)
      const lage = rueckstau(wartend, data.length, fps)
      if (lage === 'neustart') {
        logLine(
          this.tag,
          'ffmpeg kommt nicht nach:',
          `über ${RUECKSTAU_NEUSTART_S} s Rückstand – ffmpeg startet neu`
        )
        this.neuStarten()
        return
      }
      const raus = lage === 'wiederholen' && this.zuletzt ? this.zuletzt : data
      // kurz nach der Verbindung liest ffmpeg oft noch nicht (Encoder startet) – kein Fehler
      if (raus !== data && Date.now() - this.verbunden > RUECKSTAU_ANLAUF_MS) {
        this.meldung.rueckstau++
      }
      socket.write(raus)
      this.gesendet += raus.length
      this.zuletzt = raus
    }
    this.bilderImProtokoll()
  }

  /**
   * Was den Takt stört, steht gesammelt höchstens alle 5 s im Protokoll: Bilder, die erst nach
   * ihrem Platz kamen (dort steht das vorige noch einmal), und Wiederholungen, weil ffmpeg nicht
   * nachkam. Überzählige (mehr Bilder als Plätze) und Standbilder sind kein Fehler.
   */
  private bilderImProtokoll(): void {
    const takt = this.takt
    const m = this.meldung
    if (!takt) return
    const verworfen = takt.zaehler.verworfen - m.verworfen
    if (verworfen === 0 && m.rueckstau === 0) return
    const jetzt = Date.now()
    if (jetzt - m.gemeldet < AUSREISSER_MELDEN_MS) return
    if (verworfen > 0) {
      logLine(
        this.tag,
        'Bild zu spät für seinen Platz:',
        `${verworfen} Bilder kamen erst danach (main-Prozess über ${BILD_GEDULD_MS} ms ` +
          'beschäftigt) – dort steht im Strom das vorige noch einmal'
      )
    }
    if (m.rueckstau > 0) {
      logLine(
        this.tag,
        'ffmpeg kommt nicht nach:',
        `${m.rueckstau}-mal das vorige Bild statt eines neuen (über ${RUECKSTAU_WIEDERHOLEN_S} s ` +
          'Rückstand)'
      )
    }
    this.meldung = { verworfen: takt.zaehler.verworfen, rueckstau: 0, gemeldet: jetzt }
  }

  /**
   * Uhr verstellt? Die Plätze rechnen mit der Wanduhr – dann ffmpeg mit neuem Startpunkt neu
   * starten (wie bei einer anderen Bildgröße). Liefert true, wenn neu gestartet wird.
   */
  private uhrVerstellt(takt: Bildtakt<Buffer>): boolean {
    const fps = this.config?.fps ?? 30
    const jetzt = Date.now()
    if (!uhrGesprungen(takt.position, this.startMs, jetzt, fps)) return false
    const neben = (jetzt - this.startMs) / 1000 - takt.position / fps
    logLine(
      this.tag,
      'Uhr gesprungen:',
      `der Strom liegt ${neben.toFixed(1)} s neben ihr – ffmpeg startet neu`
    )
    this.neuStarten()
    return true
  }

  /** ffmpeg neu starten; die Empfänger bleiben verbunden, der Strom macht an der Uhr weiter */
  private neuStarten(): void {
    this.stopEncoder()
    void this.startEncoder()
  }

  ton(t: ErfassungsTon): void {
    if (t.uebergaben?.length) this.uebergabenMerken(t.uebergaben)
    const weg = this.tonWeg
    if (!weg?.socket) return // ffmpeg hat sich noch nicht verbunden: Der Block läge davor
    if (t.sampleRate !== STREAM_TON_RATE) {
      if (!this.falscheRateGemeldet) {
        this.falscheRateGemeldet = true
        this.report(`Ton mit ${t.sampleRate} Hz statt ${STREAM_TON_RATE} Hz – bleibt stumm.`)
      }
      return
    }
    const laenge = t.channels[0].length
    const frame = typeof t.frame === 'number' ? t.frame : weg.naechsterFrame
    weg.naechsterFrame = frame + laenge
    const platz = weg.takt.block(Date.now(), frame, laenge, t.gerendert, this.bildwegFuerTon(weg))
    if (platz.stille > 0) weg.socket.write(stille(platz.stille))
    if (platz.anzahl > 0) weg.socket.write(verschraenkt(t.channels, platz.von, platz.anzahl))
    this.tonImProtokoll(weg, platz)
  }

  /**
   * Was der Ton-Takt tut, steht im Protokoll – nur, was nicht ohnehin dasteht (den Weg des Bildes
   * meldet bildwegFuerTon): Nachführen, neues Ansetzen nach dem Start, Blöcke mit zu früher
   * Renderzeit (gesammelt, höchstens alle 5 s eine Zeile).
   */
  private tonImProtokoll(weg: TonWeg, platz: TonPlatz): void {
    const e = platz.ereignis
    if (e?.art === 'nachgefuehrt') {
      logLine(
        this.tag,
        'Ton nachgeführt:',
        `um ${Math.round(e.umMs)} ms – die Tonblöcke lagen so weit neben ihrer Renderzeit ` +
          '(Einschwingen, Gang der Soundkarte oder ein Aussetzer des Tons im Spiegel)'
      )
    } else if (e?.art === 'angesetzt' && weg.angesetzt++ > 0) {
      // das erste Ansetzen je Start von ffmpeg ist der Anfang, jedes weitere ein Neuladen
      logLine(this.tag, 'Ton neu angesetzt: Die Sample-Nummer lief zurück (Spiegel neu geladen)')
    }
    const a = weg.ausreisser
    if (platz.ausreisserMs !== undefined) {
      a.n++
      a.maxMs = Math.max(a.maxMs, platz.ausreisserMs)
    }
    const jetzt = Date.now()
    if (a.n > 0 && jetzt - a.gemeldet >= AUSREISSER_MELDEN_MS) {
      logLine(
        this.tag,
        'Renderzeit zu früh:',
        `${a.n} Tonblöcke bis ${a.maxMs} ms vor den anderen – nicht übernommen (der Ton-Thread ` +
          'des Spiegels holte auf)'
      )
      weg.ausreisser = { n: 0, maxMs: 0, gemeldet: jetzt }
    }
  }

  /** Wie spät der Spiegel seine Bilder nach der Medien-Uhr gezeichnet hat – die letzten drei Sekunden */
  private uebergabenMerken(liste: readonly Uebergabe[]): void {
    this.uebergaben += liste.length
    for (const [, spaet] of liste) this.spaeten.push(spaet)
    if (this.spaeten.length > SPIEGEL_PROBEN_MAX) {
      this.spaeten.splice(0, this.spaeten.length - SPIEGEL_PROBEN_MAX)
    }
  }

  /**
   * Der Ton folgt der Medien-Uhr, das Bild seiner Kennung: Der Spiegel zeichnet ein Bild etwas nach
   * (oder vor) der Medien-Uhr, der Bildtakt legt es etwas neben seine Kennung (versatzMs). Um die
   * Summe den Ton später einordnen. Gesetzt wird erst mit beiden Teilen – jeder Wechsel setzt den
   * Ton neu an (eine kurze Lücke), und ein Teil allein bliebe danach stehen, solange der andere
   * weniger als BILDWEG_SPRUNG_MS ausmacht. Fehlt einer nach BILDWEG_GEDULD_MS, gilt der andere
   * allein, und im Protokoll steht, warum. Wackelt die Summe um wenige ms, bleibt der Wert.
   */
  private bildwegFuerTon(weg: TonWeg): number {
    const gemessen =
      this.spaeten.length >= SPIEGEL_PROBEN_MIN ? Math.round(median(this.spaeten)) : null
    const spiegelMs = gemessen === null ? this.spiegel.ms : this.spiegelAnteil(gemessen)
    const versatz = this.takt?.versatzMs
    const imTakt = versatz == null ? null : Math.round(versatz)
    const geduldig = Date.now() - weg.seit <= BILDWEG_GEDULD_MS
    if (spiegelMs === null && !geduldig && !this.bildwegFehlt) {
      this.bildwegFehlt = true
      logLine(
        this.tag,
        'Weg des Bildes nicht messbar:',
        `${this.uebergaben} Übergaben aus dem Spiegel (gebraucht: ${SPIEGEL_PROBEN_MIN}) – im ` +
          'Ausgleich fehlt der Anteil des Spiegels'
      )
    }
    const bereit =
      (spiegelMs !== null || imTakt !== null) &&
      ((spiegelMs !== null && imTakt !== null) || !geduldig)
    if (bereit) {
      const summe = (spiegelMs ?? 0) + (imTakt ?? 0)
      if (this.bildweg === null || Math.abs(summe - this.bildweg) > BILDWEG_SPRUNG_MS) {
        this.bildweg = Math.max(BILDWEG_MIN_MS, Math.min(BILDWEG_MAX_MS, summe))
        const spiegel =
          spiegelMs === null
            ? 'Spiegel nicht gemessen'
            : gemessen !== null && gemessen !== spiegelMs
              ? `Spiegel ${spiegelMs} ms nach der Medien-Uhr (gemessen ${gemessen}, langsam gewandert)`
              : `Spiegel ${spiegelMs} ms nach der Medien-Uhr`
        const takt =
          imTakt === null ? ', im Takt nicht gemessen' : `, im Takt ${imTakt} ms neben der Kennung`
        logLine(
          this.tag,
          'Weg des Bildes:',
          `${summe} ms (${spiegel}${takt}) – der Ton liegt so viel später`
        )
      }
    }
    return this.bildweg ?? 0
  }

  /** Anteil des Spiegels (spiegelAnteil.ts); langsames Wandern steht einmal im Protokoll */
  private spiegelAnteil(median: number): number {
    const schritt = this.spiegel.neu(median, Date.now())
    if (schritt.wandert) {
      const [gilt, gemessen] = schritt.wandert
      logLine(
        this.tag,
        'Spiegel wandert langsam:',
        `${gilt} → ${gemessen} ms ohne Sprung – gilt als Gang der Medien-Uhr, es bleibt bei ${gilt} ms`
      )
    }
    return schritt.ms
  }

  tonFehler(text: string): void {
    this.report(`Ton: ${text}`)
  }

  /** Erfassungsfenster von außen geschlossen (z. B. App-Ende) -> sauber stoppen */
  beendet(): void {
    this.stop()
  }

  private report(text: string): void {
    this.problem = text
    logLine(this.tag, text)
    this.emit()
  }

  private onClients(n: number): void {
    if (n > 0) {
      if (this.nachlauf) clearTimeout(this.nachlauf)
      this.nachlauf = null
      if (!this.ffmpeg && this.running) void this.startEncoder()
    } else if (this.ffmpeg && !this.nachlauf) {
      this.nachlauf = setTimeout(() => {
        this.nachlauf = null
        if (this.verteiler.count === 0) this.stopEncoder()
        this.emit()
      }, NACHLAUF_MS)
    }
    this.emit()
  }

  private async startEncoder(): Promise<void> {
    const cfg = this.config
    if (!cfg) return
    const gen = this.generation
    const enc = this.cpuOnly ? CPU_ENCODERS.h264 : await resolveEncoder('auto')
    if (gen !== this.generation || this.ffmpeg || this.verteiler.count === 0) return
    // Bild- und Ton-Weg vor ffmpeg: Es verbindet sich beim Start mit diesen Ports.
    const bilder = await this.oeffneBildWeg()
    const weg = bilder && this.mitTon ? await this.oeffneTonWeg() : null
    if (!bilder || gen !== this.generation || this.ffmpeg || this.verteiler.count === 0) {
      bilder?.server.close()
      weg?.server.close()
      return
    }

    // Eingang in der Größe, in der die Erfassung malt; vor dem ersten Bild die eingestellte.
    const input = this.erfassung.bildGroesse ?? { width: cfg.width, height: cfg.height }
    // Start auf dem Raster der gezählten Bilder: Bild 0 und Sample 0 liegen genau dort – auch nach
    // einem Neustart von ffmpeg geht die Zeit im Strom an der Uhr weiter, nie zurück
    const { startMs, k0 } = rasterStart(Date.now(), cfg.fps)
    let proc: Ffmpeg
    try {
      const ton = weg ? { port: (weg.server.address() as net.AddressInfo).port } : undefined
      const eingang = { ...input, port: (bilder.server.address() as net.AddressInfo).port, k0 }
      proc = spawn(ffmpegBinPath('ffmpeg'), buildStreamArgs(enc.id, cfg, eingang, ton), {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      })
    } catch (err) {
      bilder.server.close()
      weg?.server.close()
      this.report(`ffmpeg startet nicht: ${message(err)}`)
      this.verteiler.closeAll()
      return
    }
    this.ffmpeg = proc
    this.bildWeg = bilder
    this.inputSize = input
    this.startMs = startMs
    this.takt = new Bildtakt<Buffer>(startMs, { fps: cfg.fps, geduldMs: BILD_GEDULD_MS })
    this.zuletzt = null
    this.gesendet = 0
    this.anlaufBis = 0
    this.wartend = null
    this.meldung = { verworfen: 0, rueckstau: 0, gemeldet: 0 }
    this.encoder = enc.label
    this.problem = null
    if (weg) {
      weg.takt = new Tontakt(startMs)
      this.tonWeg = weg
    }
    let stderr = ''
    let sentBytes = false
    proc.stdout.on('data', (chunk: Buffer) => {
      sentBytes = true
      this.verteiler.push(chunk)
    })
    proc.stderr.on('data', (d: Buffer) => {
      stderr = (stderr + d.toString()).slice(-2000)
    })
    proc.on('error', (err) => {
      if (this.ffmpeg !== proc) return
      this.ffmpeg = null
      this.stopPump()
      this.schliesseBildWeg()
      this.schliesseTonWeg()
      this.report(`ffmpeg startet nicht (${message(err)}) – ist ffmpeg installiert?`)
      this.verteiler.closeAll()
    })
    proc.on('exit', (code) => {
      if (this.ffmpeg !== proc) return // selbst beendet
      this.ffmpeg = null
      this.stopPump()
      this.schliesseBildWeg()
      this.schliesseTonWeg()
      const grund = stderr.trim().split('\n').pop() || `Code ${code}`
      logLine(this.tag, `ffmpeg (${enc.id}) beendet:`, grund)
      // GPU-Encoder gescheitert (Treiber, Sitzungslimit) -> einmal mit der CPU weiter.
      if (enc.hardware && !sentBytes && gen === this.generation && this.verteiler.count > 0) {
        this.cpuOnly = true
        void this.startEncoder()
        return
      }
      this.report(`Kodieren abgebrochen: ${grund}`)
      this.verteiler.closeAll()
    })

    logLine(this.tag, 'ffmpeg läuft:', enc.id, `${input.width}x${input.height}`)
    // Gleich ein frisches Bild holen (bis eben wurde nichts umgewandelt); danach bringt jedes
    // paint das nächste.
    this.erfassung.neuZeichnen()
    // Standbild: Chromium malt nicht neu, ffmpeg zählt trotzdem jeden Platz – kommt kein neues
    // Bild, füllt der Takt die Plätze mit dem letzten (nach der Geduld, bildtakt.ts).
    const intervall = Math.round(1000 / cfg.fps)
    this.pump = setInterval(() => {
      const takt = this.takt
      if (!takt || !this.bildWeg?.socket || this.uhrVerstellt(takt)) return
      const anlauf = takt.position === 0
      this.schreibe(proc, takt.tick(Date.now(), intervall), anlauf)
    }, intervall)
    this.stock.start()
    this.emit()
  }

  /**
   * Lokaler TCP-Port für die Bilder: nur 127.0.0.1, nur EINE Verbindung (ffmpeg). Nicht über
   * stdin – dort hätte ein Bild unter macOS nur 8 KB Puffer je Seite (streamArgs.ts). Sobald ffmpeg
   * verbunden ist, kommt das neueste Bild in den Takt; bis dahin wartet es.
   */
  private async oeffneBildWeg(): Promise<BildWeg | null> {
    const server = net.createServer()
    const weg: BildWeg = { server, socket: null }
    server.on('connection', (socket) => {
      const lokal = /^(::ffff:)?127\.0\.0\.1$|^::1$/.test(socket.remoteAddress ?? '')
      if (weg.socket || !lokal || this.bildWeg !== weg) {
        socket.destroy()
        return
      }
      weg.socket = socket
      server.close() // keine zweite Verbindung
      socket.setNoDelay(true)
      // EPIPE/ECONNRESET beim Beenden von ffmpeg ist erwartet
      socket.on('error', () => {})
      this.verbunden = Date.now()
      const wartend = this.wartend
      this.wartend = null
      if (wartend) this.bild(wartend)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => {
          server.off('error', reject)
          resolve()
        })
      })
      return weg
    } catch (err) {
      server.close()
      this.report(`Bild-Weg zu ffmpeg nicht geöffnet: ${message(err)}`)
      this.verteiler.closeAll()
      return null
    }
  }

  /** `beenden`: ffmpeg das Ende melden (es schreibt den Strom zu Ende), sonst hart trennen */
  private schliesseBildWeg(beenden = false): void {
    const weg = this.bildWeg
    if (!weg) return
    this.bildWeg = null
    weg.server.close()
    if (beenden) weg.socket?.end()
    else weg.socket?.destroy()
  }

  /**
   * Lokaler TCP-Port für den Ton: nur 127.0.0.1, nur EINE Verbindung (ffmpeg), danach nimmt der
   * Server keine weitere an. Was vor der Verbindung an Blöcken kommt, läge ohnehin davor.
   */
  private async oeffneTonWeg(): Promise<TonWeg | null> {
    const server = net.createServer()
    const weg: TonWeg = {
      server,
      socket: null,
      takt: new Tontakt(Date.now()),
      tick: null,
      naechsterFrame: 0,
      seit: Date.now(),
      ausreisser: { n: 0, maxMs: 0, gemeldet: 0 },
      angesetzt: 0
    }
    server.on('connection', (socket) => {
      const lokal = /^(::ffff:)?127\.0\.0\.1$|^::1$/.test(socket.remoteAddress ?? '')
      if (weg.socket || !lokal || this.tonWeg !== weg) {
        socket.destroy()
        return
      }
      weg.socket = socket
      server.close() // keine zweite Verbindung
      socket.setNoDelay(true)
      // EPIPE/ECONNRESET beim Beenden von ffmpeg ist erwartet
      socket.on('error', () => {})
      // Zeit seit dem Start (ffmpeg las zuerst das Bild) als Stille, dann der Takt
      socket.write(stille(weg.takt.beginn(Date.now())))
      weg.tick = setInterval(() => {
        const n = weg.takt.tick(Date.now(), TON_TICK_MS)
        if (n > 0 && weg.socket) weg.socket.write(stille(n))
      }, TON_TICK_MS)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => {
          server.off('error', reject)
          resolve()
        })
      })
      return weg
    } catch (err) {
      server.close()
      this.report(`Ton-Weg zu ffmpeg nicht geöffnet: ${message(err)} – der Stream läuft ohne Ton.`)
      return null
    }
  }

  private schliesseTonWeg(): void {
    const weg = this.tonWeg
    if (!weg) return
    this.tonWeg = null
    if (weg.tick) clearInterval(weg.tick)
    weg.server.close()
    weg.socket?.destroy()
  }

  /** Takt und Wächter laufen genau so lange wie ffmpeg (Stopp, Fehler, Ende) */
  private stopPump(): void {
    if (this.pump) clearInterval(this.pump)
    this.pump = null
    this.stock.stop()
    // der nächste Start von ffmpeg bekommt einen neuen Takt; ein altes Bild hielte nur Speicher
    this.takt = null
    this.zuletzt = null
    this.wartend = null
  }

  private stopEncoder(): void {
    if (this.nachlauf) clearTimeout(this.nachlauf)
    this.nachlauf = null
    this.stopPump()
    this.schliesseTonWeg()
    const proc = this.ffmpeg
    this.schliesseBildWeg(true)
    if (!proc) return
    this.ffmpeg = null
    this.encoder = null
    // ffmpeg schließt nach dem Ende der Bilder selbst; hängt es (GPU-Treiber), hart beenden.
    setTimeout(() => {
      if (proc.exitCode === null) proc.kill()
    }, 2000)
    logLine(this.tag, 'ffmpeg beendet')
  }
}
