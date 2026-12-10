// Auflösung mit Vorgaben, „Vom Monitor“ und „Aus LED-Wall“ – EIN Baustein für Video-Player (Wand),
// Testbildgenerator und Video-Generator (Ausgabe), statt drei eigener Umsetzungen (B35, Schritt
// 2). Was je Werkzeug verschieden ist (Grenzen, gerade Maße, welche Quellen), kommt als Werte
// hinein; woher ein übernommener Wert stammt, steht als Satz darunter, bis man ihn ändert.

import { useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Field } from '@renderer/components/ui/field'
import { NumberField } from '@renderer/components/ui/number-field'
import { AUFLOESUNG_VORGABEN, normMass, type AufloesungVorgabe } from '@renderer/lib/aufloesung'
import { useSettings } from '@renderer/lib/settings'
import { cn } from '@renderer/lib/utils'
import type { DisplayInfo } from '@shared/types'

/** Auflösung des Monitors in echten Pixeln (Windows-Skalierung herausgerechnet) */
function monitorPixel(d: DisplayInfo): [number, number] {
  return [Math.round(d.width * d.scaleFactor), Math.round(d.height * d.scaleFactor)]
}

export function AufloesungFeld({
  label = 'Auflösung',
  hint,
  breite,
  hoehe,
  onChange,
  min = 16,
  max = 16384,
  gerade = false,
  vorgaben = AUFLOESUNG_VORGABEN,
  monitor,
  ledWand = false,
  playerWand = false
}: {
  label?: string
  hint?: string
  breite: number
  hoehe: number
  onChange: (breite: number, hoehe: number) => void
  min?: number
  max?: number
  /** nur gerade Maße (Video-Encoder): auf die nächste gerade Zahl darunter */
  gerade?: boolean
  vorgaben?: AufloesungVorgabe[]
  /** „Vom Monitor“: der gewählte Ausgabe-Monitor (null = gesperrt, weggelassen = kein Knopf) */
  monitor?: DisplayInfo | null
  /** „Aus LED-Wall“: die im LED-Wall-Konfigurator gewählte Wand */
  ledWand?: boolean
  /** „Wie Player-Wand“: die Wand-Auflösung des Video-Players */
  playerWand?: boolean
}): JSX.Element {
  const wandB = useSettings((s) => s.player.wallWidth)
  const wandH = useSettings((s) => s.player.wallHeight)
  // Satz zur Herkunft – gilt nur, solange die übernommenen Maße stehen
  const [herkunft, setHerkunft] = useState<{ text: string; b: number; h: number } | null>(null)

  const norm = (v: number): number => normMass(v, { min, max, gerade })

  function setze(b: number, h: number, text?: string): void {
    const nb = norm(b)
    const nh = norm(h)
    onChange(nb, nh)
    setHerkunft(text ? { text, b: nb, h: nh } : null)
  }

  async function ausLedWand(): Promise<void> {
    // erst beim Klick laden: Store und Rechnung des Konfigurators bleiben sonst außen vor
    const { ledWandAufloesung } = await import('@renderer/tools/led-wall/aufloesung')
    const w = ledWandAufloesung()
    setze(w.breite, w.hoehe, w.text)
  }

  const zeigeHerkunft = herkunft && herkunft.b === breite && herkunft.h === hoehe
  return (
    <Field label={label} hint={hint} group>
      <div className="flex items-center gap-2">
        <NumberField
          value={breite}
          min={min}
          max={max}
          aria-label="Breite"
          onCommit={(v) => setze(v, hoehe)}
        />
        <span className="text-muted-foreground">×</span>
        <NumberField
          value={hoehe}
          min={min}
          max={max}
          aria-label="Höhe"
          onCommit={(v) => setze(breite, v)}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {vorgaben.map((v) => {
          const aktiv = v.breite === breite && v.hoehe === hoehe
          return (
            <Button
              key={v.label}
              variant="outline"
              size="sm"
              aria-pressed={aktiv}
              className={cn(aktiv && 'border-primary text-primary')}
              onClick={() => setze(v.breite, v.hoehe)}
            >
              {v.label}
            </Button>
          )
        })}
        {monitor !== undefined && (
          <Button
            variant="ghost"
            size="sm"
            disabled={!monitor}
            data-info="Übernimmt die Auflösung des gewählten Ausgabe-Monitors."
            onClick={() => {
              if (!monitor) return
              const [b, h] = monitorPixel(monitor)
              setze(b, h, `Vom Monitor „${monitor.label}“: ${b} × ${h} px.`)
            }}
          >
            Vom Monitor
          </Button>
        )}
        {ledWand && (
          <Button
            variant="ghost"
            size="sm"
            data-info="Übernimmt die Auflösung der im LED-Wall-Konfigurator gewählten Wand."
            onClick={() => void ausLedWand()}
          >
            Aus LED-Wall
          </Button>
        )}
        {playerWand && (
          <Button
            variant="ghost"
            size="sm"
            disabled={!wandB || !wandH}
            data-info="Übernimmt die Wand-Auflösung des Video-Players."
            onClick={() => {
              if (wandB && wandH)
                setze(wandB, wandH, `Wie die Player-Wand: ${wandB} × ${wandH} px.`)
            }}
          >
            Wie Player-Wand
          </Button>
        )}
      </div>
      {zeigeHerkunft && <p className="text-xs text-muted-foreground">{herkunft.text}</p>}
    </Field>
  )
}
