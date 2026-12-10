// Auflösung der im LED-Wall-Konfigurator gewählten Wand – für „Aus LED-Wall“ in anderen
// Werkzeugen (Player, Testbild, Video-Generator über components/AufloesungFeld.tsx). Der Baustein
// lädt diese Datei erst beim Klick: Store und Rechnung des Konfigurators bleiben sonst außen vor.

import { computeWall } from './compute'
import { useLedWall } from './store'

/** Pixel der gewählten Wand und ein Satz, woher sie kommen */
export function ledWandAufloesung(): { breite: number; hoehe: number; text: string } {
  const s = useLedWall.getState()
  const d = computeWall(s)
  const name = s.walls.find((w) => w.id === s.wallId)?.name
  return {
    breite: d.resX,
    hoehe: d.resY,
    text: `Aus dem LED-Wall-Konfigurator${name ? ` („${name}“)` : ''}: ${d.cols} × ${d.rows} Module ${d.mod.name} = ${d.resX} × ${d.resY} px.`
  }
}
