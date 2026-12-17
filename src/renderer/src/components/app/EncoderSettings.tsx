// Encoder der ganzen App (Dialog „Programme“, B35 Schritt 3): Automatisch oder Nur CPU – vorher je
// eine Wahl im Player-Import und im Video-Konverter. Darunter, was „Automatisch“ auf diesem Rechner
// für H.264 nimmt; die Prüfung ist dieselbe wie im Player (im main zwischengespeichert, nur der
// erste Aufruf macht kurze Probeläufe je GPU-Encoder). Scheitert eine GPU nur am zu alten Treiber,
// steht es darunter (S10) – sonst wiche die App still auf Quick Sync oder die CPU aus.

import { useEffect, useState } from 'react'
import { Cpu, Zap } from 'lucide-react'
import { Segmented } from '@renderer/components/ui/segmented'
import { STATUS } from '@renderer/components/ui/status'
import { api } from '@renderer/lib/api'
import { updateSettings, useSettings } from '@renderer/lib/settings'
import { cn } from '@renderer/lib/utils'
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

  const Warn = STATUS.warning.icon
  // nur bei Automatisch: Mit „Nur CPU“ spielt die Grafikkarte keine Rolle
  const treiberAlt = modus === 'auto' ? (st?.unusable.filter((u) => u.driverTooOld) ?? []) : []

  return (
    <div className="space-y-2" data-testid="encoder-settings">
      <Segmented
        label="Encoder"
        value={modus}
        onChange={(v) => void updateSettings({ encoder: v })}
        options={MODI}
      />
      <p className="text-xs text-muted-foreground">{genutzt(modus, st)}</p>
      {treiberAlt.map((u) => (
        <p
          key={u.id}
          className={cn('flex gap-1.5 text-xs', STATUS.warning.className)}
          data-testid="encoder-treiber-alt"
        >
          <Warn className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {u.label}: {u.reason}. Grafiktreiber aktualisieren und die App neu starten.
          </span>
        </p>
      ))}
    </div>
  )
}
