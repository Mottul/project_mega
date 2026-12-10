// Welcher Encoder für H.264, H.265 und ProRes? Rein und gemeinsam genutzt: der main-Prozess
// wählt damit je Auftrag, der Konverter zeigt damit vorab an, was „Automatisch“ hier nutzt.

import type { EncoderInfo, EncoderModus } from './types'

export type EncoderFamily = 'h264' | 'hevc' | 'prores'

/** Klassische CPU-Encoder („Nur CPU“ bzw. ProRes „normgerecht“). */
export const CPU_ENCODERS: Record<EncoderFamily, EncoderInfo> = {
  h264: { id: 'libx264', label: 'libx264 (CPU)', hardware: false, compat: true },
  hevc: { id: 'libx265', label: 'libx265 (CPU)', hardware: false },
  prores: { id: 'prores_ks', label: 'prores_ks (CPU, normgerecht)', hardware: false }
}

/**
 * ProRes ohne GPU, rund 3× so schnell wie prores_ks und meist sogar genauer – hält aber die
 * ProRes-Datenrate nicht ein: körniges Material wird deutlich größer (gemessen bis 3×),
 * saubere Grafik eher kleiner. prores_ks trifft Apples Datenraten.
 */
export const PRORES_FAST: EncoderInfo = {
  id: 'prores_aw',
  label: 'prores_aw (CPU, schnell)',
  hardware: false
}

/**
 * Encoder für einen Auftrag aus der geprüften Liste (schnellster zuerst). 'auto' = schnellster
 * passender, 'cpu' = klassischer CPU-Encoder. ProRes mit Alpha nur über die CPU-Encoder (Alpha
 * über VideoToolbox ist nicht gesichert); H.264 für USB-/LED-Player nur über Encoder, deren
 * Probelauf mit Level und Bitraten-Deckel bestanden hat.
 */
export function pickEncoder(
  available: EncoderInfo[],
  family: EncoderFamily,
  mode: 'auto' | 'cpu',
  need: { alpha?: boolean; compat?: boolean } = {}
): EncoderInfo {
  if (mode === 'cpu') return CPU_ENCODERS[family]
  return (
    available.find(
      (e) =>
        !(family === 'prores' && need.alpha && e.hardware) &&
        !(family === 'h264' && need.compat && !e.compat)
    ) ?? CPU_ENCODERS[family]
  )
}

const istObjekt = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Umzug aus der Zeit vor B35 (Dezember 2026): Damals hatten Player (`player.encoder`: 'auto',
 * 'cpu' oder ein bestimmter Encoder) und Video-Konverter (`converter.encoder`) je eine Wahl, jetzt
 * gilt eine für die ganze App. Wer irgendwo „Nur CPU“ gewählt hatte, hatte meist Ärger mit der
 * Grafikkarte – darum gewinnt 'cpu'; ein bestimmter Encoder wird „Automatisch“ (der schnellste
 * geprüfte, meist derselbe). null = nichts umzuziehen (schon neu oder nie gesetzt).
 */
export function encoderAusAlterFassung(raw: unknown): EncoderModus | null {
  if (!istObjekt(raw) || 'encoder' in raw) return null
  const konverter = istObjekt(raw.converter) ? raw.converter.encoder : undefined
  const player = istObjekt(raw.player) ? raw.player.encoder : undefined
  if (konverter === undefined && player === undefined) return null
  return konverter === 'cpu' || player === 'cpu' ? 'cpu' : 'auto'
}
