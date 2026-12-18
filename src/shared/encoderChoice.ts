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

/**
 * Warum dieser Encoder – eine Zeile fürs Protokoll (Player-Import, Stream fürs Heimnetz).
 * `verfuegbar`: die geprüfte Liste (schnellster zuerst, CPU zuletzt). Auf einen anderen Encoder
 * weicht der Import neben einem Stream bewusst nicht aus: Gemessen hat dort nicht die GPU gebremst,
 * sondern CPU und Speicher (ST9, Dezember 2026) – auch Quick Sync oder die CPU brachten nichts; er
 * rechnet statt dessen mit niedriger Priorität und wenigen Threads.
 */
export function encoderGrund(
  gewaehlt: EncoderInfo,
  verfuegbar: EncoderInfo[],
  lage: { modus: EncoderModus; gpuGescheitert?: boolean }
): string {
  if (lage.gpuGescheitert) return 'der GPU-Encoder scheiterte beim Start – weiter auf der CPU'
  if (lage.modus === 'cpu') return '„Nur CPU“ ist eingestellt'
  if (!gewaehlt.hardware) return 'kein GPU-Encoder hat den Probelauf bestanden'
  const andere = verfuegbar.filter((e) => e.hardware && e.id !== gewaehlt.id).map((e) => e.label)
  return `der schnellste geprüfte${andere.length ? ` (auch geprüft: ${andere.join(', ')})` : ''}`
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
