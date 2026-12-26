// Inhalt des unsichtbaren Spiegelfensters für NDI und Stream (#/player-ndi): die Wiedergabe in der
// vom main-Prozess gewählten Fenstergröße. Ohne Ausgabefenster treibt sie die Playlist, sonst zeigt
// sie nur mit (treiber in shared/player.ts). Query-Parameter steuern Darstellung und Ton:
//   fit=fill|contain  (1:1 formatfüllend bzw. in die Auflösung eingebettet)
//   audio=1           (WebAudio-Tap -> PCM an den NDI-Sender im main)
//
// Der Spiegel zeichnet jedes Videobild selbst und schreibt im selben Rückruf in eine Leiste unter
// dem Bild, wann er das getan hat (Kennung, shared/bildkennung.ts) – so weiß der main aus jedem
// paint, zu welcher Zeit genau dieses Bild im Spiegel stand, auch wenn er gestockt hat. Das Fenster
// ist um die Leiste höher als das Bild; NDI und Stream bekommen das Bild ohne sie
// (erfassung/offscreenErfassung.ts).
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { KENNUNG_FELD, KENNUNG_HOEHE, kennungFelder } from '@shared/bildkennung'
import { api } from '@renderer/lib/api'
import { PlaybackEngine } from './PlaybackEngine'

/** Fällt die Tonausgabe so bald nach dem vorigen Ausfall wieder aus, ist keine mehr da */
const GLEICH_WIEDER_MS = 5_000

/** Kennung in die Leiste: Hintergrund schwarz, je Bit ein Feld, weiß für 1 */
function zeichneLeiste(c: HTMLCanvasElement | null, wanduhrMs: number): void {
  if (!c) return
  const dpr = window.devicePixelRatio || 1
  const w = Math.max(1, Math.round(c.clientWidth * dpr))
  const h = Math.max(1, Math.round(KENNUNG_HOEHE * dpr))
  if (c.width !== w || c.height !== h) {
    c.width = w
    c.height = h
  }
  const ctx = c.getContext('2d', { alpha: false })
  if (!ctx) return
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#fff'
  kennungFelder(wanduhrMs).forEach((weiss, k) => {
    if (weiss) ctx.fillRect(k * KENNUNG_FELD * dpr, 0, KENNUNG_FELD * dpr, h)
  })
}

export function PlayerNdiOutput(): JSX.Element {
  const [params] = useSearchParams()
  const fit = params.get('fit') === 'contain' ? 'contain' : 'fill'
  const audio = params.get('audio') === '1'
  const leiste = useRef<HTMLCanvasElement | null>(null)
  const gezeichnet = useCallback((ms: number) => zeichneLeiste(leiste.current, ms), [])
  // Am Mac fiel die Tonausgabe aus (PlaybackEngine). Mit einer neuen Engine geht es weiter: War nur
  // ein Gerät weg (HDMI-Monitor ab), spielt der Mac schon über das nächste. Fällt es gleich wieder aus,
  // ist keins da – dann ohne Tap: Stumm behält das Video sein Tempo.
  const [engine, setEngine] = useState({ nr: 0, mitTon: true, ausfall: -Infinity })
  const tonAusfall = (): void => {
    api.util.log('[player-erfassung] Tonausgabe des Rechners ausgefallen – der Spiegel beginnt neu')
    const jetzt = performance.now()
    setEngine(({ nr, ausfall }) => ({
      nr: nr + 1,
      mitTon: jetzt - ausfall > GLEICH_WIEDER_MS,
      ausfall: jetzt
    }))
  }
  const tonFehlt = audio && !engine.mitTon
  useEffect(() => {
    if (tonFehlt)
      api.player.ndiTapError('Der Rechner hat keine Tonausgabe, NDI und Stream laufen ohne Ton')
  }, [tonFehlt])
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: KENNUNG_HOEHE }}>
        <PlaybackEngine
          key={engine.nr}
          rolle="spiegel"
          objectFit={fit}
          audioTap={audio && engine.mitTon}
          onTonAusfall={tonAusfall}
          onGezeichnet={gezeichnet}
        />
      </div>
      <canvas
        ref={leiste}
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: '100%',
          height: KENNUNG_HOEHE,
          display: 'block'
        }}
      />
    </div>
  )
}
