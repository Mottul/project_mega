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
import { useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { KENNUNG_FELD, KENNUNG_HOEHE, kennungFelder } from '@shared/bildkennung'
import { PlaybackEngine } from './PlaybackEngine'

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
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: KENNUNG_HOEHE }}>
        <PlaybackEngine
          rolle="spiegel"
          objectFit={fit}
          audioTap={audio}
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
