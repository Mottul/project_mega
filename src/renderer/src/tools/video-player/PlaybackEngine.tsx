import { useEffect, useRef, useState } from 'react'
import { api } from '@renderer/lib/api'
import { istMac } from '@renderer/lib/istMac'
import {
  currentItem,
  EMPTY_PLAYER_STATE,
  nextIndex,
  treiber,
  type PlayerRolle
} from '@shared/player'
import type { MediaItem, PatternId, PlayerState } from '@shared/types'
import { nachziehen, type Meldung } from './gleichlauf'
import { IdlePattern } from './IdlePattern'
import { kennungNachMedienUhr } from './kennungNachMedienUhr'
import { NDI_AUDIO_WORKLET_SRC } from './ndiAudioWorkletSource'

interface EngineProps {
  /** Wo diese Engine läuft. Nur eine treibt: Sie zählt die Zeit und meldet das Ende eines Titels
   *  (treiber in shared/player.ts). Geht deren Fenster auf oder zu, übernimmt die nächste, ohne
   *  neu zu laden – im Stream sähe man das. */
  rolle: PlayerRolle
  /** 'fill' für die Wand (1:1 eingebacken), 'contain' für die kleine Vorschau. */
  objectFit?: 'fill' | 'contain'
  debug?: boolean
  /** Kleine FPS-Anzeige (tatsächlich dargestellte Videobilder/s) oben rechts. */
  showFps?: boolean
  /** NDI-Audio-Tap: Wiedergabe-Ton per WebAudio abgreifen und als PCM an den
   *  main-Prozess melden (api.player.ndiAudio). MediaElementSource koppelt die
   *  Elemente dabei von den Lautsprechern ab -> kein doppelter Ton. */
  audioTap?: boolean
  /** Am Mac: Der Rechner hat keine Tonausgabe (mehr), der Tap hielte jedes Video mit Tonspur an. Ihn
   *  loswerden kann nur eine neue Engine – ein <video> hängt für immer an seinem Ton-Kontext. */
  onTonAusfall?: () => void
  /** Spiegel für NDI und Stream (ST6): Videobilder selbst in eine Leinwand zeichnen, im Rückruf
   *  jedes Bildes, und dabei melden, wann die Medien-Uhr das Bild zeigte (Wanduhr in ms, ST8). Was
   *  im Rückruf gezeichnet wird, landet im selben paint – auch die Kennung, die der Spiegel damit
   *  unter das Bild schreibt (shared/bildkennung.ts). Ein <video>, das der Compositor selbst
   *  zeigt, landete je nach System im selben paint oder eines später. */
  onGezeichnet?: (wanduhrMs: number) => void
}

/** Ohne Ausgabegerät rechnen kann nur Chromium, in lib.dom steht es noch nicht */
type StillerKontext = AudioContext & { setSinkId?: (ziel: { type: 'none' }) => Promise<void> }

/** Weiter (ms) liegt das Bild des Videos nur nach einer Schleife oder einem Sprung neben dem des
 *  Rückrufs – dann gilt die Medienzeit des Rückrufs */
const BILD_VERSATZ_MAX_MS = 250

/**
 * Das Bild, das das Video gerade hat, zum Zeichnen – mit seiner Medienzeit (s; ohne Rückruf keine)
 * und um wie viel Wanduhr es nach dem Bild des Rückrufs kommt. Chromium wechselt das Bild eines
 * Videos auf einem anderen Thread; unter Last hat das Video bis zum Zeichnen oft schon das nächste
 * (CI-Linux: 25 von 140). Ein VideoFrame hält das Bild fest und trägt seinen Zeitstempel: Die
 * Kennung gilt dann diesem Bild, und es liegt im Strom an seinem eigenen Platz statt einen zu früh.
 * Ohne CORS (Spiegel ohne Ton) oder ohne Bild wirft der Konstruktor – dann das Video wie bisher,
 * mit der Medienzeit des Rückrufs.
 */
function bildDesVideos(
  v: HTMLVideoElement,
  medienzeit: number | undefined
): { quelle: CanvasImageSource; frame: VideoFrame | null; medienzeit?: number; versatzMs: number } {
  if (medienzeit === undefined || typeof VideoFrame !== 'function') {
    return { quelle: v, frame: null, medienzeit, versatzMs: 0 }
  }
  let frame: VideoFrame
  try {
    frame = new VideoFrame(v)
  } catch {
    return { quelle: v, frame: null, medienzeit, versatzMs: 0 }
  }
  const versatz = (frame.timestamp / 1000 - medienzeit * 1000) / (v.playbackRate || 1)
  if (!Number.isFinite(versatz) || Math.abs(versatz) > BILD_VERSATZ_MAX_MS) {
    return { quelle: frame, frame, medienzeit, versatzMs: 0 }
  }
  return { quelle: frame, frame, medienzeit: frame.timestamp / 1e6, versatzMs: versatz }
}

// Gemeinsame Wiedergabe-Engine. Zwei Ebenen (0/1), jede hält ein <video> ODER
// <img>. Das aktuelle Medium läuft aktiv, das nächste wird in der inaktiven Ebene
// vorgeladen -> nahtloser Wechsel. Übergänge per Opazität (cut = 0ms, crossfade),
// Audio wird zur Vermeidung von Knacksern weich ein-/ausgeblendet.
//
// Crossfade ist ein ECHTER Overlap: kurz vor dem natürlichen Ende (Restzeit =
// Überblenddauer) meldet die Engine 'ended' vor -> das nächste Medium startet,
// während das alte WEITERLÄUFT und erst nach Abschluss der Blende pausiert wird
// (kein eingefrorenes Schlussbild). Das Vorladen des übernächsten Mediums erfolgt
// erst NACH der Überblendung (sonst blitzt es kurz auf).
//
// Der main-Prozess bleibt autoritativ; die Engine, die treibt, meldet nur Position/Ende.
export function PlaybackEngine({
  rolle,
  objectFit = 'fill',
  debug = false,
  showFps = false,
  audioTap = false,
  onTonAusfall,
  onGezeichnet
}: EngineProps): JSX.Element {
  const [state, setState] = useState<PlayerState>(EMPTY_PLAYER_STATE)
  const [active, setActive] = useState(0)
  const [fps, setFps] = useState<number | null>(null)

  const stateRef = useRef<PlayerState>(EMPTY_PLAYER_STATE)
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([null, null])
  const imgRefs = useRef<(HTMLImageElement | null)[]>([null, null])
  // Selbst zeichnen (Spiegel für NDI und Stream): je Ebene eine Leinwand, das <video> bleibt
  // verborgen (display:none – es dekodiert, spielt und ruft zurück wie sichtbar)
  const selbst = onGezeichnet != null
  const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([null, null])
  const slotFits = useRef<('fill' | 'contain')[]>([objectFit, objectFit])
  const gezeichnetRef = useRef(onGezeichnet)
  gezeichnetRef.current = onGezeichnet
  const tonAusfallRef = useRef(onTonAusfall)
  tonAusfallRef.current = onTonAusfall
  const slotItems = useRef<(MediaItem | null)[]>([null, null])
  const activeRef = useRef(0)
  // bis wann (performance.now()) die Ebene, aus der ausgeblendet wird, noch zu sehen ist
  const sichtbarBis = useRef([0, 0])
  // seekSeq des Titels, den diese Engine gerade zeigt – jede Meldung nennt sie. Nicht die aus
  // stateRef: Die ist beim Wechsel schon neu, während noch der alte Titel läuft, und sein Ende
  // gälte dann dem neuen.
  const lastSeek = useRef(-1)
  /** Hat diese Engine beim vorigen Zustand getrieben? */
  const warTreiber = useRef(false)
  const engaged = useRef<{ id: string | null; playing: boolean }>({ id: null, playing: false })

  const rampTimers = useRef<(ReturnType<typeof setInterval> | null)[]>([null, null])
  const pauseTimers = useRef<(ReturnType<typeof setTimeout> | null)[]>([null, null])
  const preloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const imageTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  /** So lange (s) steht das Bild schon */
  const imageElapsed = useRef(0)
  // seekSeq, fuer den bereits ein vorgezogenes 'ended' gemeldet wurde (Overlap);
  // jeder Titelwechsel/Seek erhoeht seekSeq -> Guard re-armiert sich automatisch.
  const earlyEndedAt = useRef(-1)

  useEffect(() => {
    let gemeldet = false
    const uebernimm = (s: PlayerState): void => {
      stateRef.current = s
      setState(s)
    }
    // Kam inzwischen eine Meldung, ist die Antwort der ältere Stand: Mit seinem Titel bliebe die
    // Engine stehen, denn dessen Ende gilt nicht mehr
    void api.player.getState().then((s) => {
      if (!gemeldet) uebernimm(s)
    })
    return api.player.onState((s) => {
      gemeldet = true
      uebernimm(s)
    })
  }, [])

  const treibt = treiber(state) === rolle

  function setActiveSlot(s: number): void {
    activeRef.current = s
    setActive(s)
  }

  // ---- Audio-Fade (verhindert Knackser bei Play/Pause/Übergang) ----
  function fadeAudio(slot: number, target: number, ms: number, onDone?: () => void): void {
    const v = videoRefs.current[slot]
    if (rampTimers.current[slot]) {
      clearInterval(rampTimers.current[slot]!)
      rampTimers.current[slot] = null
    }
    if (!v) return
    if (v.muted || ms <= 0) {
      v.volume = Math.max(0, Math.min(1, target))
      onDone?.()
      return
    }
    const steps = Math.max(1, Math.round(ms / 25))
    const from = v.volume
    let i = 0
    rampTimers.current[slot] = setInterval(() => {
      i++
      const t = Math.min(1, i / steps)
      v.volume = Math.max(0, Math.min(1, from + (target - from) * t))
      if (i >= steps) {
        clearInterval(rampTimers.current[slot]!)
        rampTimers.current[slot] = null
        onDone?.()
      }
    }, 25)
  }

  function clearImageTimer(): void {
    if (imageTimer.current) {
      clearInterval(imageTimer.current)
      imageTimer.current = null
    }
  }

  function clearPauseTimer(slot: number): void {
    if (pauseTimers.current[slot]) {
      clearTimeout(pauseTimers.current[slot]!)
      pauseTimers.current[slot] = null
    }
  }

  function assignSlot(slot: number, item: MediaItem | null): void {
    clearPauseTimer(slot)
    const v = videoRefs.current[slot]
    const img = imgRefs.current[slot]
    // nur beim Selbstzeichnen da: zeigt das Video statt des <video>
    const c = canvasRefs.current[slot]
    slotItems.current[slot] = item
    if (!v || !img) return
    // Unverändert übernommene Medien haben nicht die Wandgröße: ganz zeigen, mit Rändern
    const fit = item?.fitMode === 'original' ? 'contain' : objectFit
    v.style.objectFit = fit
    img.style.objectFit = fit
    slotFits.current[slot] = fit
    if (!item) {
      v.pause()
      v.removeAttribute('src')
      v.load()
      v.style.display = 'none'
      img.removeAttribute('src')
      img.style.display = 'none'
      if (c) c.style.display = 'none'
      return
    }
    if (item.kind === 'image') {
      img.src = item.url
      img.style.display = 'block'
      v.pause()
      v.removeAttribute('src')
      v.load()
      v.style.display = 'none'
      if (c) c.style.display = 'none'
    } else {
      if (v.getAttribute('src') !== item.url) {
        v.src = item.url
        v.load()
        // bis sein erstes Bild da ist schwarz wie ein <video> – nicht das vorige Medium
        if (c) leeren(c)
      }
      if (c) c.style.display = 'block'
      else v.style.display = 'block'
      img.removeAttribute('src')
      img.style.display = 'none'
    }
  }

  // Leinwand undurchsichtig (anfangs schwarz); getContext immer mit denselben Optionen
  const leinwand = (c: HTMLCanvasElement): CanvasRenderingContext2D | null =>
    c.getContext('2d', { alpha: false })

  function leeren(c: HTMLCanvasElement): void {
    const ctx = leinwand(c)
    if (!ctx) return
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, c.width, c.height)
  }

  /** Aktuelles Bild der Ebene in ihre Leinwand – so, wie object-fit es zeigen würde. Mit der
   *  `medienzeit` des Rückrufs das Bild, das das Video wirklich hat, und die Kennung dazu nach der
   *  Medien-Uhr (bildDesVideos, kennungNachMedienUhr); läuft die Uhr nicht, die Wanduhr des Frames,
   *  in dem das Bild erscheint (`wanduhrMs`). */
  function zeichne(slot: number, wanduhrMs: number, medienzeit?: number): void {
    const v = videoRefs.current[slot]
    const c = canvasRefs.current[slot]
    if (!v || !c || !v.videoWidth || !v.videoHeight) return
    // in Gerätepixeln der Fläche (Bildschirm-Skalierung) – sonst skalierte der Compositor die
    // Leinwand noch einmal, und das Bild würde weicher als bisher
    const dpr = window.devicePixelRatio || 1
    const w = Math.max(1, Math.round(c.clientWidth * dpr))
    const h = Math.max(1, Math.round(c.clientHeight * dpr))
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
    }
    const ctx = leinwand(c)
    if (!ctx) return
    const bild = bildDesVideos(v, medienzeit)
    try {
      if (slotFits.current[slot] === 'contain') {
        const s = Math.min(w / v.videoWidth, h / v.videoHeight)
        const dw = v.videoWidth * s
        const dh = v.videoHeight * s
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(bild.quelle, (w - dw) / 2, (h - dh) / 2, dw, dh)
      } else {
        ctx.drawImage(bild.quelle, 0, 0, w, h)
      }
    } finally {
      // sonst hält der Frame einen Puffer des Decoders, bis aufgeräumt wird
      bild.frame?.close()
    }
    // Die Kennung gilt dem Bild, das man sieht. Zeichnet die verborgene Ebene (das nächste Medium
    // vorgeladen, Fenstergröße geändert), bleibt die Leiste: Sonst trüge das stehende Bild eine
    // neue Zeit, und im Stream nähme es dem nächsten echten Bild den Platz (stream/bildtakt.ts).
    if (slot === activeRef.current || performance.now() < sichtbarBis.current[slot]) {
      const nachUhr =
        bild.medienzeit === undefined ? null : kennungNachMedienUhr(v, bild.medienzeit)
      gezeichnetRef.current?.(nachUhr ?? wanduhrMs + bild.versatzMs)
    }
  }

  /** Standzeit eines Bildes zählen, melden und danach das Ende. `imageElapsed` steht schon. */
  function startImageTimer(playing: boolean, durationSec: number): void {
    clearImageTimer()
    if (!treibt) return // zeigt nur mit
    const seekSeq = lastSeek.current
    const melden = (): void =>
      void api.player.report(Math.min(imageElapsed.current, durationSec), durationSec, seekSeq)
    melden()
    if (!playing) return
    imageTimer.current = setInterval(() => {
      imageElapsed.current += 0.25
      melden()
      if (imageElapsed.current >= durationSec) {
        clearImageTimer()
        void api.player.command({ type: 'ended', seekSeq })
      }
    }, 250)
  }

  function syncPlayback(slot: number, item: MediaItem, swapped: boolean, xMs: number): void {
    const isNew = engaged.current.id !== item.id
    if (item.kind === 'image') {
      startImageTimer(state.playing, state.imageDurationSec)
      engaged.current = { id: item.id, playing: state.playing }
      return
    }
    clearImageTimer()
    const v = videoRefs.current[slot]
    if (!v) return
    v.loop = state.loop === 'one' || (state.playlist.length === 1 && state.loop === 'all')
    // Zu hören ist das Ausgabefenster, ohne es die Vorschau – auch neben einem Stream, den der
    // Spiegel treibt. Der Spiegel selbst nie: Mit Audio-Tap koppelt MediaElementSource ihn von den
    // Lautsprechern ab, der Ton fließt ausschließlich in den Tap (Crossfades bleiben erhalten),
    // PRE-FADER: unabhängig von lokaler Lautstärke/Stumm.
    const hoerbar = rolle === 'ausgabe' || (rolle === 'vorschau' && !state.outputOpen)
    const vol = audioTap ? 1 : state.volume
    v.muted = audioTap ? false : !hoerbar || state.muted
    if (state.playing) {
      // Am Ende hält ein <video> von selbst an, und ein Sprung zurück lässt es stehen: derselbe
      // Titel noch einmal, oder zurückgesprungen, während diese Engine schon am Ende wartete
      const steht = v.paused && !v.ended
      const start = swapped || isNew || !engaged.current.playing || steht
      if (start) {
        v.volume = v.muted ? vol : 0
        void v.play().catch(() => {})
        fadeAudio(slot, vol, swapped ? xMs : 120)
      } else if (!rampTimers.current[slot]) {
        v.volume = vol
      }
    } else if (engaged.current.playing || !v.paused) {
      fadeAudio(slot, 0, 100, () => v.pause())
    } else {
      v.pause()
    }
    engaged.current = { id: item.id, playing: state.playing }
  }

  function schedulePreload(curr: MediaItem, delayMs: number): void {
    if (preloadTimer.current) {
      clearTimeout(preloadTimer.current)
      preloadTimer.current = null
    }
    const run = (): void => {
      const s = stateRef.current
      const ni = nextIndex(s)
      const nxt = ni >= 0 ? s.playlist[ni] : null
      const inactive = activeRef.current ^ 1
      if (nxt && nxt.id !== curr.id && slotItems.current[inactive]?.id !== nxt.id) {
        assignSlot(inactive, nxt)
      }
    }
    if (delayMs > 0) preloadTimer.current = setTimeout(run, delayMs)
    else run()
  }

  // Steuer-Controller: reagiert auf strukturelle Zustandsänderungen.
  useEffect(() => {
    const uebernimmt = treibt && !warTreiber.current
    warTreiber.current = treibt
    const curr = currentItem(state)
    if (!curr) {
      ;[0, 1].forEach((s) => assignSlot(s, null))
      engaged.current = { id: null, playing: false }
      clearImageTimer()
      return
    }

    const a = activeRef.current
    const other = a ^ 1
    let targetSlot: number
    if (slotItems.current[a]?.id === curr.id) targetSlot = a
    else if (slotItems.current[other]?.id === curr.id) targetSlot = other
    else {
      assignSlot(other, curr)
      targetSlot = other
    }

    const swapped = targetSlot !== a
    const xMs = state.transition === 'crossfade' ? state.transitionMs : 0

    if (swapped) {
      // Alte Ebene: Audio über die volle Blende ausfaden. Pausiert wird erst NACH
      // Abschluss der Blende und unabhängig vom Audio (läuft auch muted weiter)
      // -> echter Overlap statt eingefrorenem Schlussbild.
      const old = a
      sichtbarBis.current[old] = performance.now() + xMs
      clearPauseTimer(old)
      fadeAudio(old, 0, xMs || 80)
      pauseTimers.current[old] = setTimeout(
        () => {
          pauseTimers.current[old] = null
          if (old === activeRef.current) return // inzwischen wieder aktiv -> nicht anfassen
          const vi = videoRefs.current[old]
          if (vi && slotItems.current[old]?.kind !== 'image') vi.pause()
        },
        (xMs || 80) + 30
      )
      clearPauseTimer(targetSlot)
      setActiveSlot(targetSlot)
    }

    const v = videoRefs.current[targetSlot]
    const neueStelle = state.seekSeq !== lastSeek.current
    lastSeek.current = state.seekSeq
    if (curr.kind === 'image') {
      // Wer übernimmt, zählt dort weiter, wo der andere war – selbst hat er nicht gezählt
      if (neueStelle || uebernimmt) imageElapsed.current = state.positionSec
    } else if (v && (neueStelle || (uebernimmt && !state.playing))) {
      // angehalten auch beim Übernehmen: Läuft er wieder, geht es dort weiter, wo die andere stand
      try {
        v.currentTime = state.positionSec
      } catch {
        /* noch nicht ladbar */
      }
    }

    syncPlayback(targetSlot, curr, swapped, xMs)
    // Beim Übernehmen schon am Ende (die andere hing hinterher): Sein 'ended' kam, als es noch
    // nicht zählte, und käme nicht noch einmal
    if (uebernimmt && state.playing) onVideoEnded(targetSlot)
    schedulePreload(curr, swapped ? (xMs || 80) + 60 : 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  useEffect(() => {
    // stabile Array-/Element-Referenzen einfangen (Einträge werden mutiert,
    // die Arrays selbst nie ersetzt) -> Cleanup sieht die aktuellen Timer
    const videos = videoRefs.current
    const ramps = rampTimers.current
    const pauses = pauseTimers.current
    return () => {
      ramps.forEach((t) => t && clearInterval(t))
      pauses.forEach((t) => t && clearTimeout(t))
      if (preloadTimer.current) clearTimeout(preloadTimer.current)
      clearImageTimer()
      // Videos beim Unmount aktiv stoppen (z.B. Vorschau weicht dem Vollbild)
      videos.forEach((v) => {
        if (v) {
          v.pause()
          v.removeAttribute('src')
        }
      })
    }
  }, [])

  function onVideoEnded(slot: number): void {
    if (!treibt) return // zeigt nur mit
    if (slot !== activeRef.current) return
    const v = videoRefs.current[slot]
    // `ended` noch einmal lesen: Das Ereignis kann vom vorigen Durchlauf sein, wenn derselbe Titel
    // zweimal hintereinander kommt und schon wieder von vorn läuft
    if (!v?.ended) return
    void api.player.command({ type: 'ended', seekSeq: lastSeek.current })
  }

  function onVideoTime(slot: number): void {
    if (!treibt) return // meldet keine Position/kein Ende
    if (slot !== activeRef.current) return
    const v = videoRefs.current[slot]
    if (!v || !Number.isFinite(v.duration)) return
    const seekSeq = lastSeek.current
    void api.player.report(v.currentTime, v.duration || 0, seekSeq)

    // Overlap-Crossfade: Restzeit = Überblenddauer -> 'ended' VORZIEHEN, damit das
    // nächste Medium startet, während dieses noch läuft. Pro seekSeq nur einmal
    // (jeder Titelwechsel/Seek erhöht seekSeq und re-armiert den Guard).
    const s = stateRef.current
    if (s.transition !== 'crossfade' || !s.playing || v.loop || v.paused) return
    const xSec = s.transitionMs / 1000
    if (v.duration <= xSec + 1) return // zu kurz -> normaler Wechsel am echten Ende
    if (v.duration - v.currentTime > xSec) return
    if (earlyEndedAt.current === seekSeq) return
    const ni = nextIndex(s)
    const nxt = ni >= 0 ? s.playlist[ni] : null
    // Ohne (anderes) Folge-Medium kein Overlap möglich -> natürliches Ende abwarten.
    if (!nxt || nxt.id === slotItems.current[slot]?.id) return
    earlyEndedAt.current = seekSeq
    void api.player.command({ type: 'ended', seekSeq })
  }

  // Zeigt die Vorschau nur mit, bleibt sie bei der Engine, die treibt (gleichlauf.ts). Nicht der
  // Spiegel: Er läuft nie gedrosselt, und im Stream sähe man den Sprung.
  useEffect(() => {
    if (rolle !== 'vorschau') return
    let meldung: Meldung | null = null
    let gesprungen = -Infinity
    const abgleichen = (): void => {
      const s = stateRef.current
      const jetzt = performance.now()
      // Zeigt sie den Titel noch nicht, setzt ihn gleich der Controller; nach einem Sprung braucht
      // das Video einen Moment, bis es wieder läuft
      if (document.hidden || treiber(s) === rolle || lastSeek.current !== s.seekSeq) return
      const slot = activeRef.current
      const v = videoRefs.current[slot]
      const item = slotItems.current[slot]
      if (!v || !item || item.kind === 'image' || v.ended || v.seeking) return
      if (jetzt - gesprungen < 1000) return
      const ziel = nachziehen(v, meldung, s, jetzt)
      if (ziel === null) return
      gesprungen = jetzt
      v.currentTime = ziel
    }
    const abmelden = api.player.onTick(({ positionSec }) => {
      meldung = { positionSec, ms: performance.now(), seekSeq: stateRef.current.seekSeq }
      abgleichen()
    })
    document.addEventListener('visibilitychange', abgleichen)
    return () => {
      abmelden()
      document.removeEventListener('visibilitychange', abgleichen)
    }
  }, [rolle])

  // FPS-Anzeige: tatsächlich dargestellte Videobilder/s des aktiven <video>
  // (per getVideoPlaybackQuality gepollt). 0 = pausiert/Bild/kein Video.
  useEffect(() => {
    if (!showFps) {
      setFps(null)
      return
    }
    let prev = -1
    const id = setInterval(() => {
      const v = videoRefs.current[activeRef.current]
      if (!v || v.paused || v.ended || typeof v.getVideoPlaybackQuality !== 'function') {
        setFps(0)
        prev = -1
        return
      }
      const q = v.getVideoPlaybackQuality()
      const shown = q.totalVideoFrames - q.droppedVideoFrames
      if (prev >= 0) setFps(Math.max(0, shown - prev))
      prev = shown
    }, 1000)
    return () => clearInterval(id)
  }, [showFps])

  // CORS-Modus des Audio-Taps mit Sicherheitsnetz: scheitert der CORS-Load der
  // Medien (z.B. Scheme ohne corsEnabled -> schwarzes Bild), wird SOFORT ohne
  // CORS neu geladen -- Video hat Vorrang, der Ton meldet sich sichtbar ab. Ob es an CORS lag,
  // sagt der Browser nicht; die Meldung nennt daher seinen Fehler, statt zu vermuten (B65).
  const [tapCors, setTapCors] = useState(audioTap)
  function onTapVideoError(fehler: MediaError | null): void {
    if (!audioTap || !tapCors) return
    setTapCors(false)
    api.player.ndiTapError(
      `Ein Video ließ sich nicht mit Ton laden (${fehler?.message || `Fehler ${fehler?.code ?? '?'}`}). ` +
        'NDI und Stream laufen ohne Ton weiter.'
    )
  }
  useEffect(() => {
    if (!audioTap || tapCors) return
    // Nach dem Umschalten laden die Elemente ihre Quelle neu (Attribut wirkt
    // erst beim nächsten Resource-Load); Position/Playback wiederherstellen.
    for (const v of videoRefs.current) {
      if (!v || !v.getAttribute('src')) continue
      const pos = stateRef.current.positionSec
      const playing = stateRef.current.playing
      v.load()
      v.addEventListener(
        'loadedmetadata',
        () => {
          try {
            v.currentTime = pos
          } catch {
            /* Position nicht setzbar -> Sync kommt mit dem nächsten Seek */
          }
          if (playing) void v.play().catch(() => {})
        },
        { once: true }
      )
    }
  }, [tapCors, audioTap])

  // Selbst zeichnen: jedes Bild im Rückruf seines Videos, die Kennung nach der Medien-Uhr (ohne
  // laufende Uhr die Wanduhr des Frames, in dem es erscheint: `now`); hat das Video schon das
  // nächste Bild, gilt die Kennung diesem (bildDesVideos). Umgerechnet je Bild über Date.now():
  // performance.now() und die Wanduhr laufen über Stunden auseinander, der main misst mit der
  // Wanduhr.
  useEffect(() => {
    if (!selbst) return
    let aktiv = true
    const offen = new Map<HTMLVideoElement, number>()
    const abmelden: (() => void)[] = []
    videoRefs.current.forEach((v, slot) => {
      if (!v) return
      if (typeof v.requestVideoFrameCallback === 'function') {
        const cb: VideoFrameRequestCallback = (now, meta) => {
          if (!aktiv) return
          offen.set(v, v.requestVideoFrameCallback(cb))
          zeichne(slot, Date.now() - (performance.now() - now), meta.mediaTime)
        }
        offen.set(v, v.requestVideoFrameCallback(cb))
      }
      // Bild ohne Wiedergabe (vorgeladen für die Überblendung, im Stand gesprungen): dafür ruft
      // das verborgene Video nicht sicher zurück
      const jetzt = (): void => zeichne(slot, Date.now())
      const leer = (): void => {
        const c = canvasRefs.current[slot]
        if (c) leeren(c)
      }
      v.addEventListener('loadeddata', jetzt)
      v.addEventListener('seeked', jetzt)
      v.addEventListener('emptied', leer)
      abmelden.push(() => {
        v.removeEventListener('loadeddata', jetzt)
        v.removeEventListener('seeked', jetzt)
        v.removeEventListener('emptied', leer)
      })
    })
    // andere Fenstergröße: neu zeichnen – sonst zeigte ein stehendes Video die alte Leinwand gestreckt
    const groesse = (): void => [0, 1].forEach((s) => zeichne(s, Date.now()))
    window.addEventListener('resize', groesse)
    return () => {
      aktiv = false
      for (const [v, id] of offen) v.cancelVideoFrameCallback(id)
      abmelden.forEach((f) => f())
      window.removeEventListener('resize', groesse)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selbst])

  // NDI-Audio-Tap: beide Video-Ebenen in einen AudioWorklet leiten (planare
  // Float32-Blöcke -> IPC -> NDI-Audioframes). Crossfades mischen sich dadurch
  // automatisch korrekt. Der Graph endet in Gain(0) -> lokal bleibt es stumm.
  // Fehler beim Aufbau werden an den main-Prozess gemeldet (sichtbar im Panel).
  //
  // Der Ton-Kontext gibt den Videos den Takt, und seiner kommt von der Tonausgabe des Rechners. Fehlt
  // sie oder war 30 s lang nichts zu hören – hier ist es immer still –, nimmt Chromium stattdessen
  // einen Zeitgeber alle 10 ms und lässt aus, was zu spät kommt. Unter Windows und Linux stimmt er. Der
  // Mac weckt ihn zu selten: Auf den Macs der CI liefen Videos mit Tonspur dann zu langsam, teils mit
  // einem Viertel ihres Tempos, und die Playlist mit ihnen. Dort nehmen wir ihn deshalb nie.
  useEffect(() => {
    if (!audioTap) return
    let cancelled = false
    let ctx: StillerKontext | null = null
    // Hat der Rechner keine Tonausgabe oder fällt sie aus (HDMI-Monitor ab), hält Chromium den
    // Kontext an. Der Ton gibt den Videos aber den Takt: Jedes mit Tonspur stand dann, im Bild
    // für NDI und Stream und mit ihm die Playlist (B60). resume() allein scheitert am selben Gerät;
    // zu hören ist hier ohnehin nichts, also ohne Gerät weiter.
    const ohneGeraet = async (): Promise<void> => {
      if (cancelled || ctx?.state !== 'suspended') return
      api.util.log('[player-erfassung] Tonausgabe des Rechners fehlt – der Spiegel läuft ohne sie')
      await ctx.setSinkId?.({ type: 'none' })
      await ctx.resume()
    }
    const gescheitert = (err: unknown): void => {
      if (!cancelled) api.player.ndiTapError(err instanceof Error ? err.message : String(err))
    }
    const setup = async (): Promise<void> => {
      // Bei `npm run dev` startet React jeden Effekt erst zur Probe und verwirft ihn gleich wieder
      // (StrictMode). Ein <video> hängt aber für immer an dem Ton-Kontext, der es zuerst bekommt: Bekäme
      // es der verworfene, stünde jedes Video mit Tonspur still und mit ihm die Playlist (B66). Einen
      // Schritt später steht fest, welcher bleibt; ein Titel kommt frühestens danach.
      await Promise.resolve()
      if (cancelled) return
      ctx = new AudioContext({ sampleRate: 48000 })
      // `error` kommt auch, wenn der Kontext noch gar nicht lief – der Wechsel des Zustands dann nicht
      const ausfall = (): void => {
        if (!cancelled) tonAusfallRef.current?.()
      }
      if (istMac) ctx.addEventListener('error', ausfall, { once: true })
      else ctx.addEventListener('statechange', () => void ohneGeraet().catch(gescheitert))
      // Die Videos gleich in den Kontext nehmen, nicht erst, wenn das Worklet geladen ist (B65): Ein
      // Video, das vorher startet, spielt über die Tonausgabe des Rechners, und ohne eine scheitert
      // es. Bis der Tap da ist – und falls er nie kommt –, hängen sie am stummen Ausgang: Eine Quelle,
      // die nirgends hängt, holt keinen Ton, und das Video steht.
      const stumm = ctx.createGain()
      stumm.gain.value = 0
      stumm.connect(ctx.destination)
      const quellen: MediaElementAudioSourceNode[] = []
      for (const v of videoRefs.current) {
        if (!v) continue
        const quelle = ctx.createMediaElementSource(v)
        quelle.connect(stumm)
        quellen.push(quelle)
      }
      // Worklet als Blob-URL laden: funktioniert in dev UND paketiert (asar)
      // identisch; CSP erlaubt blob: für script/worker.
      const blobUrl = URL.createObjectURL(
        new Blob([NDI_AUDIO_WORKLET_SRC], { type: 'text/javascript' })
      )
      try {
        await ctx.audioWorklet.addModule(blobUrl)
      } finally {
        URL.revokeObjectURL(blobUrl)
      }
      if (cancelled || !ctx) return
      const tap = new AudioWorkletNode(ctx, 'ndi-audio-tap', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2]
      })
      // Am Mac hängt der Tap nicht am Ausgang: Einen losen Knoten rechnet Chromium trotzdem mit, und
      // solange es einen gibt, bleibt es beim Takt der Tonausgabe, auch nach 30 s Stille
      if (istMac) stumm.disconnect()
      else tap.connect(stumm)
      tap.port.onmessage = (ev: MessageEvent<{ channels: Float32Array[]; frame: number }>) => {
        if (!ctx) return
        // Wann wurde das letzte Sample gerendert? ctx.currentTime steht am Anfang des nächsten
        // Quantums – so weit ist der Ton-Kontext jetzt; was seit dem Blockende gerendert wurde,
        // geht von der Uhr ab. Kam die Nachricht spät an (Seite oder main beschäftigt), steckt
        // der Verzug damit nicht in der Zeit, nach der der Stream den Ton einordnet. Wanduhr über
        // Date.now() wie die Kennung der Bilder: performance.timeOrigin + performance.now() läuft
        // über Stunden von der Wanduhr weg, und der main legt Bild und Ton nach der Wanduhr.
        const ende = ev.data.frame + ev.data.channels[0].length
        const seitEnde = (ctx.currentTime * ctx.sampleRate - ende) / ctx.sampleRate
        api.player.ndiAudio({
          sampleRate: ctx.sampleRate,
          channels: ev.data.channels,
          frame: ev.data.frame,
          gerendert: Date.now() - Math.max(0, seitEnde) * 1000
        })
      }
      for (const quelle of quellen) {
        quelle.connect(tap)
        quelle.disconnect(stumm)
      }
      await ctx.resume()
    }
    setup().catch(gescheitert)
    return () => {
      cancelled = true
      void ctx?.close()
      ctx = null
    }
  }, [audioTap])

  const curr = currentItem(state)
  const xDur = state.transition === 'crossfade' ? state.transitionMs : 0

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000', overflow: 'hidden' }}>
      {[0, 1].map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: i === active ? 1 : 0,
            transition: `opacity ${xDur}ms linear`,
            zIndex: i === active ? 2 : 1
          }}
        >
          <video
            ref={(el) => (videoRefs.current[i] = el)}
            playsInline
            preload="auto"
            // CORS-Modus nur im NDI-Spiegel: media:// ist cross-origin, und ohne
            // crossOrigin+ACAO-Header liefert MediaElementSource nur Stille.
            crossOrigin={tapCors ? 'anonymous' : undefined}
            onError={(e) => onTapVideoError(e.currentTarget.error)}
            onEnded={() => onVideoEnded(i)}
            onTimeUpdate={() => onVideoTime(i)}
            style={{
              width: '100%',
              height: '100%',
              objectFit,
              display: 'none',
              background: '#000'
            }}
          />
          <img
            ref={(el) => (imgRefs.current[i] = el)}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit,
              display: 'none',
              background: '#000'
            }}
          />
          {selbst && (
            <canvas
              ref={(el) => (canvasRefs.current[i] = el)}
              style={{ width: '100%', height: '100%', display: 'none' }}
            />
          )}
        </div>
      ))}

      {!curr && state.idlePattern === 'custom' && state.idleMediaUrl && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 3, background: '#000' }}>
          {state.idleMediaKind === 'video' ? (
            <video
              key={state.idleMediaUrl}
              src={state.idleMediaUrl}
              autoPlay
              loop
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: objectFit === 'contain' ? 'contain' : 'cover'
              }}
            />
          ) : (
            <img
              key={state.idleMediaUrl}
              src={state.idleMediaUrl}
              alt=""
              style={{
                width: '100%',
                height: '100%',
                objectFit: objectFit === 'contain' ? 'contain' : 'cover'
              }}
            />
          )}
        </div>
      )}
      {!curr && state.idlePattern !== 'off' && state.idlePattern !== 'custom' && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 3 }}>
          <IdlePattern pattern={state.idlePattern as PatternId} />
        </div>
      )}
      {/* idlePattern 'off' -> bewusst nichts: reines Schwarz auf der Ausgabe (kein Text). */}

      {showFps && fps != null && (
        <div
          style={{
            position: 'absolute',
            top: 6,
            right: 6,
            zIndex: 10,
            background: 'rgba(0,0,0,0.55)',
            color: '#fff',
            font: '600 11px ui-monospace, monospace',
            padding: '2px 6px',
            borderRadius: 4,
            pointerEvents: 'none'
          }}
        >
          {fps} fps
        </div>
      )}

      {debug && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            zIndex: 10,
            background: 'rgba(0,0,0,0.6)',
            color: '#fff',
            font: '12px monospace',
            padding: '8px 10px',
            borderRadius: 6,
            whiteSpace: 'pre'
          }}
        >
          {`aktiv: Ebene ${active}\n` +
            `aktuell: ${curr?.title ?? '—'} (${curr?.kind ?? '-'})\n` +
            `index: ${state.index}/${state.playlist.length}  loop:${state.loop}  übergang:${state.transition}\n` +
            `pos: ${state.positionSec.toFixed(1)} / ${state.durationSec.toFixed(1)}s  ${state.playing ? '▶' : '⏸'}`}
        </div>
      )}
    </div>
  )
}
