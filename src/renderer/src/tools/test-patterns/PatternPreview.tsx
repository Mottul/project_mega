import { useEffect, useRef } from 'react'
import { useStufe } from '@renderer/components/WorkArea'
import { cn } from '@renderer/lib/utils'
import type { PatternConfig } from '@shared/types'
import { drawPattern, frameKey, isAnimated, moduleCells } from './patterns'

const MAX_PREVIEW = 1600 // groesse Kante des Vorschau-Canvas begrenzen

// Massstabsgetreue Vorschau. Die Vorschau-Maße sind ein exaktes Vielfaches des
// reduzierten Seitenverhaeltnisses -> die Modul-Zellzahl (Gitter/Geometrie) ist
// identisch zur Ausgabe. gridSpacing (Schachbrett) wird mitskaliert.
//
// Im Feld „Vorschau“ der Arbeitsfläche (W3): Der Rahmen füllt das Feld, die Zeichenfläche darin
// ist so groß, wie Breite und Höhe des Rahmens im Seitenverhältnis der Ausgabe erlauben
// (container-type: size, wie die Bühne des Video-Players) – ohne Messung, ohne Höhen in Pixeln.
// Freie Fläche bleibt rund um die Zeichenfläche leer statt schwarz: Schwarz sähe aus, als gehöre
// es zum Bild. In der Stufe schmal hat das Feld keine eigene Höhe (die Arbeitsfläche scrollt):
// Dort gibt das Seitenverhältnis dem Rahmen seine Höhe, höchstens 60 % des Fensters – sonst
// hätte er mit container-type: size die Höhe 0 (Skill review-checkliste, „Raster und SVG“).
export function PatternPreview({ config }: { config: PatternConfig }): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const mc = moduleCells(config.width, config.height)
    const k = Math.max(1, Math.floor(Math.min(MAX_PREVIEW / mc.x, MAX_PREVIEW / mc.y)))
    const pw = mc.x * k
    const ph = mc.y * k
    const s = pw / config.width
    canvas.width = pw
    canvas.height = ph
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const previewCfg = {
      ...config,
      width: pw,
      height: ph,
      gridSpacing: Math.max(2, config.gridSpacing * s)
    }
    // Verkleinert gezeichnet, Texte nennen aber die Zielauflösung.
    const nominal = { width: config.width, height: config.height }
    let raf = 0
    if (isAnimated(config.pattern)) {
      // Gemeinsame Wanduhr (Date.now()) -> Vorschau und Vollbild-Ausgabe laufen synchron.
      let lastKey = NaN
      const loop = (): void => {
        const now = Date.now()
        const key = frameKey(config.pattern, now)
        if (key !== lastKey) {
          lastKey = key
          drawPattern(ctx, previewCfg, now, nominal)
        }
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    } else {
      drawPattern(ctx, previewCfg, 0, nominal)
    }
    return () => cancelAnimationFrame(raf)
  }, [config])

  const verhaeltnis = config.width > 0 && config.height > 0 ? config.width / config.height : 16 / 9
  // Gleicher Baum in jeder Stufe, nur Klassen und Stil wechseln: Die Zeichenfläche bleibt dieselbe
  const schmal = useStufe() === 'schmal'
  return (
    <div
      data-testid="testbild-rahmen"
      className={cn(
        'flex w-full items-center justify-center [container-type:size]',
        schmal ? 'max-h-[60vh]' : 'min-h-0 flex-1'
      )}
      style={schmal ? { aspectRatio: verhaeltnis } : undefined}
    >
      {/* ring statt border: Ein Rand zählte zur Größe und verschöbe das Seitenverhältnis */}
      <canvas
        ref={canvasRef}
        className="block rounded-sm bg-black ring-1 ring-border"
        style={{
          aspectRatio: verhaeltnis,
          width: `min(100cqw, calc(100cqh * ${verhaeltnis}))`
        }}
      />
    </div>
  )
}
