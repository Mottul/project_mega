import { useEffect, useRef, useState } from 'react'
import { api } from '@renderer/lib/api'
import { currentItem, EMPTY_PLAYER_STATE, nextIndex } from '@shared/player'
import type { MediaItem, PatternId, PlayerState } from '@shared/types'
import { IdlePattern } from './IdlePattern'
import { NDI_AUDIO_WORKLET_SRC } from './ndiAudioWorkletSource'

interface EngineProps {
  /** 'fill' für die Wand (1:1 eingebacken), 'contain' für die kleine Vorschau. */
  objectFit?: 'fill' | 'contain'
  debug?: boolean
  /** Passiver Spiegel: zeigt nur, treibt NICHT (keine Positions-/Ende-Meldung,
   *  immer stumm). Für eine bewegte Vorschau NEBEN dem autoritativen
   *  Ausgabefenster – sonst gäbe es doppelte „ended"-Sprünge und doppelten Ton. */
  passive?: boolean
  /** Kleine FPS-Anzeige (tatsächlich dargestellte Videobilder/s) oben rechts. */
  showFps?: boolean
  /** NDI-Audio-Tap: Wiedergabe-Ton per WebAudio abgreifen und als PCM an den
   *  main-Prozess melden (api.player.ndiAudio). MediaElementSource koppelt die
   *  Elemente dabei von den Lautsprechern ab -> kein doppelter Ton. */
  audioTap?: boolean
  /** Spiegel für NDI und Stream (ST6): Videobilder selbst in eine Leinwand zeichnen, im Rückruf
   *  jedes Bildes, und dabei melden, zu welcher Wanduhr (ms) das Bild steht. Was im Rückruf
   *  gezeichnet wird, landet im selben paint – auch die Kennung, die der Spiegel damit unter das
   *  Bild schreibt (shared/bildkennung.ts). Ein <video>, das der Compositor selbst zeigt, landete
   *  je nach System im selben paint oder eines später. */
  onGezeichnet?: (wanduhrMs: number) => void
}

/** Weiter (ms) liegt das Bild des Videos nur nach einer Schleife oder einem Sprung neben dem des
 *  Rückrufs – dann bleibt die Kennung beim Rückruf */
const BILD_VERSATZ_MAX_MS = 250

/**
 * Das Bild, das das Video gerade hat, zum Zeichnen – und um wie viel (Wanduhr-ms) es nach dem Bild
 * des Rückrufs kommt (`medienzeit` in s). Chromium wechselt das Bild eines Videos auf einem anderen
 * Thread; unter Last hat das Video bis zum Zeichnen oft schon das nächste (CI-Linux: 25 von 140).
 * Ein VideoFrame hält das Bild fest und trägt seinen Zeitstempel: Die Kennung rückt um den
 * Unterschied weiter, und das Bild liegt im Strom an seinem eigenen Platz statt einen zu früh.
 * Ohne CORS (Spiegel ohne Ton) oder ohne Bild wirft der Konstruktor – dann das Video wie bisher.
 */
function bildDesVideos(
  v: HTMLVideoElement,
  medienzeit: number | undefined
): { quelle: CanvasImageSource; frame: VideoFrame | null; versatzMs: number } {
  if (medienzeit === undefined || typeof VideoFrame !== 'function') {
    return { quelle: v, frame: null, versatzMs: 0 }
  }
  let frame: VideoFrame
  try {
    frame = new VideoFrame(v)
  } catch {
    return { quelle: v, frame: null, versatzMs: 0 }
  }
  const versatz = (frame.timestamp / 1000 - medienzeit * 1000) / (v.playbackRate || 1)
  const gilt = Number.isFinite(versatz) && Math.abs(versatz) <= BILD_VERSATZ_MAX_MS
  return { quelle: frame, frame, versatzMs: gilt ? versatz : 0 }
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
// Der main-Prozess bleibt autoritativ; diese Engine meldet nur Position/Ende.
export function PlaybackEngine({
  objectFit = 'fill',
  debug = false,
  passive = false,
  showFps = false,
  audioTap = false,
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
  const slotItems = useRef<(MediaItem | null)[]>([null, null])
  const activeRef = useRef(0)
  // bis wann (performance.now()) die Ebene, aus der ausgeblendet wird, noch zu sehen ist
  const sichtbarBis = useRef([0, 0])
  const lastSeek = useRef(-1)
  const engaged = useRef<{ id: string | null; playing: boolean }>({ id: null, playing: false })

  const rampTimers = useRef<(ReturnType<typeof setInterval> | null)[]>([null, null])
  const pauseTimers = useRef<(ReturnType<typeof setTimeout> | null)[]>([null, null])
  const preloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const imageTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const imageElapsed = useRef(0)
  const imageItemId = useRef<string | null>(null)
  // seekSeq, fuer den bereits ein vorgezogenes 'ended' gemeldet wurde (Overlap);
  // jeder Titelwechsel/Seek erhoeht seekSeq -> Guard re-armiert sich automatisch.
  const earlyEndedAt = useRef(-1)

  useEffect(() => {
    void api.player.getState().then((s) => {
      stateRef.current = s
      setState(s)
    })
    return api.player.onState((s) => {
      stateRef.current = s
      setState(s)
    })
  }, [])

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
   *  `medienzeit` des Rückrufs das Bild, das das Video wirklich hat, und die Kennung dazu
   *  (bildDesVideos). */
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
      gezeichnetRef.current?.(wanduhrMs + bild.versatzMs)
    }
  }

  function startImageTimer(
    item: MediaItem,
    playing: boolean,
    durationSec: number,
    fresh: boolean
  ): void {
    if (fresh) {
      imageItemId.current = item.id
      imageElapsed.current = 0
    }
    clearImageTimer()
    if (passive) return // Spiegel: Bild nur anzeigen, nicht weiterschalten
    void api.player.report(Math.min(imageElapsed.current, durationSec), durationSec)
    if (!playing) return
    imageTimer.current = setInterval(() => {
      imageElapsed.current += 0.25
      void api.player.report(Math.min(imageElapsed.current, durationSec), durationSec)
      if (imageElapsed.current >= durationSec) {
        clearImageTimer()
        void api.player.command({ type: 'ended' })
      }
    }, 250)
  }

  function syncPlayback(slot: number, item: MediaItem, swapped: boolean, xMs: number): void {
    const isNew = engaged.current.id !== item.id
    if (item.kind === 'image') {
      startImageTimer(item, state.playing, state.imageDurationSec, isNew || swapped)
      engaged.current = { id: item.id, playing: state.playing }
      return
    }
    clearImageTimer()
    imageItemId.current = null
    const v = videoRefs.current[slot]
    if (!v) return
    v.loop = state.loop === 'one' || (state.playlist.length === 1 && state.loop === 'all')
    // Spiegel normalerweise stumm (Ton kommt vom Ausgabefenster). Mit Audio-Tap
    // ist der NDI-Ton PRE-FADER: unabhängig von lokaler Lautstärke/Stumm --
    // MediaElementSource koppelt den Spiegel ohnehin von den Lautsprechern ab,
    // der Ton fließt ausschließlich in den NDI-Tap (Crossfades bleiben erhalten).
    const vol = audioTap ? 1 : state.volume
    v.muted = audioTap ? false : passive || state.muted
    if (state.playing) {
      const start = swapped || isNew || !engaged.current.playing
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

    if (state.seekSeq !== lastSeek.current) {
      lastSeek.current = state.seekSeq
      const v = videoRefs.current[targetSlot]
      if (curr.kind !== 'image' && v) {
        try {
          v.currentTime = state.positionSec
        } catch {
          /* noch nicht ladbar */
        }
      } else if (curr.kind === 'image') {
        imageElapsed.current = state.positionSec
      }
    }

    syncPlayback(targetSlot, curr, swapped, xMs)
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
    if (passive) return // Spiegel schaltet nicht weiter – das macht das Ausgabefenster
    if (slot !== activeRef.current) return
    const item = slotItems.current[slot]
    if (item && (item.kind === 'image' || videoRefs.current[slot]?.loop)) return
    void api.player.command({ type: 'ended' })
  }

  function onVideoTime(slot: number): void {
    if (passive) return // Spiegel meldet keine Position/kein Ende
    if (slot !== activeRef.current) return
    const v = videoRefs.current[slot]
    if (!v || !Number.isFinite(v.duration)) return
    void api.player.report(v.currentTime, v.duration || 0)

    // Overlap-Crossfade: Restzeit = Überblenddauer -> 'ended' VORZIEHEN, damit das
    // nächste Medium startet, während dieses noch läuft. Pro seekSeq nur einmal
    // (jeder Titelwechsel/Seek erhöht seekSeq und re-armiert den Guard).
    const s = stateRef.current
    if (s.transition !== 'crossfade' || !s.playing || v.loop || v.paused) return
    const xSec = s.transitionMs / 1000
    if (v.duration <= xSec + 1) return // zu kurz -> normaler Wechsel am echten Ende
    if (v.duration - v.currentTime > xSec) return
    if (earlyEndedAt.current === s.seekSeq) return
    const ni = nextIndex(s)
    const nxt = ni >= 0 ? s.playlist[ni] : null
    // Ohne (anderes) Folge-Medium kein Overlap möglich -> natürliches Ende abwarten.
    if (!nxt || nxt.id === slotItems.current[slot]?.id) return
    earlyEndedAt.current = s.seekSeq
    void api.player.command({ type: 'ended' })
  }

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
  // CORS neu geladen -- Video hat Vorrang, der Ton meldet sich sichtbar ab.
  const [tapCors, setTapCors] = useState(audioTap)
  function onTapVideoError(): void {
    if (!audioTap || !tapCors) return
    setTapCors(false)
    api.player.ndiTapError(
      'CORS-Load der Medien fehlgeschlagen -- Spiegel lädt ohne CORS neu ' +
        '(Video läuft, Ton bleibt stumm). media://-corsEnabled/ACAO prüfen.'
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

  // Selbst zeichnen: jedes Bild im Rückruf seines Videos, mit der Wanduhr des Frames, in dem es
  // erscheint (`now`); hat das Video schon das nächste Bild, rückt die Kennung mit (bildDesVideos).
  // Umgerechnet je Bild über Date.now(): performance.now() und die Wanduhr laufen über Stunden
  // auseinander, der main misst mit der Wanduhr.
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

  // Wie spät zeichnet der Spiegel ein Videobild gegenüber der Medien-Uhr, nach der auch der Ton
  // läuft? Gesammelt und mit dem nächsten Tonblock an den main: Das Bild liegt im Stream bei seiner
  // Kennung (wann es gezeichnet wurde), der Ton nach der Medien-Uhr – um den Unterschied legt der
  // Stream den Ton später (stream/streamSender.ts). Die Phase der Anzeige: je Start anders, bis zu
  // einem Bild. Zeichnet der Spiegel schon das nächste Bild, rückt dessen Kennung um den Abstand
  // der beiden Bilder weiter – der Unterschied zur Medien-Uhr bleibt derselbe.
  const uebergaben = useRef<[number, number][]>([])
  useEffect(() => {
    if (!audioTap) return
    let aktiv = true
    const offen = new Map<HTMLVideoElement, number>()
    for (const v of videoRefs.current) {
      if (!v || typeof v.requestVideoFrameCallback !== 'function') continue
      const cb: VideoFrameRequestCallback = (now, meta) => {
        if (!aktiv) return
        offen.set(v, v.requestVideoFrameCallback(cb))
        if (v.paused || v.seeking || !(v.playbackRate > 0)) return
        // So weit ist die Medien-Uhr schon über das Bild hinaus (in Wanduhr-ms), abzüglich der
        // Zeit seit dem Frame, in dem es gezeichnet wird (`now`, daraus die Kennung): um so viel
        // kam es nach der Uhr. currentTime gilt für jetzt – Chromium liest die Uhr beim ersten
        // Zugriff seit dem letzten Microtask neu.
        const jetzt = performance.now()
        const ueber = ((v.currentTime - meta.mediaTime) * 1000) / v.playbackRate
        const spaet = ueber - (jetzt - now)
        if (!Number.isFinite(spaet) || Math.abs(spaet) > 1000) return // Schleife, Sprung
        const liste = uebergaben.current
        // Wanduhr wie die Kennung (über Date.now() umgerechnet, nicht über timeOrigin)
        liste.push([Date.now() - (jetzt - now), spaet])
        if (liste.length > 64) liste.splice(0, liste.length - 64)
      }
      offen.set(v, v.requestVideoFrameCallback(cb))
    }
    return () => {
      aktiv = false
      for (const [v, id] of offen) v.cancelVideoFrameCallback(id)
      uebergaben.current = []
    }
  }, [audioTap])

  // NDI-Audio-Tap: beide Video-Ebenen in einen AudioWorklet leiten (planare
  // Float32-Blöcke -> IPC -> NDI-Audioframes). Crossfades mischen sich dadurch
  // automatisch korrekt. Der Graph endet in Gain(0) -> lokal bleibt es stumm.
  // Fehler beim Aufbau werden an den main-Prozess gemeldet (sichtbar im Panel).
  useEffect(() => {
    if (!audioTap) return
    let cancelled = false
    let ctx: AudioContext | null = null
    const setup = async (): Promise<void> => {
      ctx = new AudioContext({ sampleRate: 48000 })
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
      const silent = ctx.createGain()
      silent.gain.value = 0
      tap.connect(silent)
      silent.connect(ctx.destination)
      tap.port.onmessage = (ev: MessageEvent<{ channels: Float32Array[]; frame: number }>) => {
        if (!ctx) return
        // Wann wurde das letzte Sample gerendert? ctx.currentTime steht am Anfang des nächsten
        // Quantums – so weit ist der Ton-Kontext jetzt; was seit dem Blockende gerendert wurde,
        // geht von der Uhr ab. Kam die Nachricht spät an (Seite oder main beschäftigt), steckt
        // der Verzug damit nicht in der Zeit, nach der der Stream den Ton einordnet.
        const ende = ev.data.frame + ev.data.channels[0].length
        const seitEnde = (ctx.currentTime * ctx.sampleRate - ende) / ctx.sampleRate
        api.player.ndiAudio({
          sampleRate: ctx.sampleRate,
          channels: ev.data.channels,
          frame: ev.data.frame,
          gerendert: performance.timeOrigin + performance.now() - Math.max(0, seitEnde) * 1000,
          uebergaben: uebergaben.current.splice(0)
        })
      }
      for (const v of videoRefs.current) {
        if (v) ctx.createMediaElementSource(v).connect(tap)
      }
      await ctx.resume()
    }
    setup().catch((err) => {
      api.player.ndiTapError(err instanceof Error ? err.message : String(err))
    })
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
            onError={onTapVideoError}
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
