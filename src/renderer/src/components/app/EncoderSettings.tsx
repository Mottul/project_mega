// Encoder der ganzen App (Dialog „Programme“, B35 Schritt 3): Automatisch oder Nur CPU – vorher je
// eine Wahl im Player-Import und im Video-Konverter. Darunter, was „Automatisch“ auf diesem Rechner
// für H.264 nimmt; die Prüfung ist dieselbe wie im Player (im main zwischengespeichert, nur der
// erste Aufruf macht kurze Probeläufe je GPU-Encoder).

import { useEffect, useState } from 'react'
import { Cpu, Zap } from 'lucide-react'
import { Segmented } from '@renderer/components/ui/segmented'
import { api } from '@renderer/lib/api'
import { updateSettings, useSettings } from '@renderer/lib/settings'
import type { EncoderModus, PlayerEncoderStatus } from '@shared/types'

const MODI: { value: EncoderModus; label: string; Icon: typeof Cpu }[] = [
  { value: 'auto', label: 'Automatisch', Icon: Zap },
  { value: 'cpu', label: 'Nur CPU', Icon: Cpu }
]

function genutzt(modus: EncoderModus, st: PlayerEncoderStatus | null): string {
  if (modus === 'cpu') return 'libx264, libx265 und prores_ks'
  if (!st) return 'Prüfe, welche Encoder hier laufen …'
  if (!st.ffmpegFound) return 'ffmpeg nicht gefunden'
  const enc = st.available.find((e) => e.id === st.recommended)
  return `H.264 hier: ${enc?.label ?? st.recommended}`
}

export function EncoderSettings(): JSX.Element {
  const modus: EncoderModus = useSettings((s) => s.encoder) === 'cpu' ? 'cpu' : 'auto'
  const [st, setSt] = useState<PlayerEncoderStatus | null>(null)

  useEffect(() => {
    let alive = true
    void api.player.encoders().then((s) => {
      if (alive) setSt(s)
    })
    return () => {
      alive = false
    }
  }, [])

  return (
    <div className="space-y-2" data-testid="encoder-settings">
      <Segmented
        label="Encoder"
        value={modus}
        onChange={(v) => void updateSettings({ encoder: v })}
        options={MODI}
      />
      <p className="text-xs text-muted-foreground">{genutzt(modus, st)}</p>
    </div>
  )
}
