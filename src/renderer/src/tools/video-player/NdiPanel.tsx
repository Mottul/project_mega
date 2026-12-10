// NDI-Ausgabe des Video-Players: was nur der Player hat (Auflösung aus der Wand, Ton, frühere
// Werte im localStorage); Zustand und Schubladen-Bereich sind die gemeinsamen aus
// components/NdiAusgabe.tsx, wie beim Stage-Timer. Gesendet wird im main über den gemeinsamen
// Offscreen-Sender (services/ndi/ndiSender.ts).

import { useEffect } from 'react'
import {
  NdiSection as NdiBereich,
  useNdi,
  type NdiAufloesung
} from '@renderer/components/NdiAusgabe'
import { api } from '@renderer/lib/api'
import { migrateLocalStorage, updateSettings, useSettings } from '@renderer/lib/settings'
import {
  DEFAULT_PLAYER_NDI,
  DEFAULT_PLAYER_SETTINGS,
  type PlayerNdiConfig,
  type PlayerNdiMode,
  type PlayerNdiPrefs,
  type PlayerNdiStatus
} from '@shared/types'

type NdiMode = PlayerNdiMode

/** Frühere Versionen merkten sich das NDI-Panel nur im localStorage. */
function legacyNdi(old: Record<string, unknown>): Partial<PlayerNdiPrefs> {
  const out: Partial<PlayerNdiPrefs> = {}
  if (typeof old.name === 'string' && old.name.trim()) out.name = old.name.trim()
  if (old.mode === 'wall' || old.mode === 'half' || old.mode === 'hd1080' || old.mode === 'hd720') {
    out.mode = old.mode
  }
  if (old.fps === 25 || old.fps === 30 || old.fps === 50) out.fps = old.fps
  if (typeof old.audio === 'boolean') out.audio = old.audio
  return out
}

// NDI mag gerade Maße; außerdem Untergrenze für sinnvolle Streams.
function evenDim(n: number): number {
  return Math.max(320, Math.round(n / 2) * 2)
}

function ndiConfigFor(
  mode: NdiMode,
  name: string,
  fps: number,
  audio: boolean,
  wallW: number,
  wallH: number
): PlayerNdiConfig {
  const base = { name: name.trim() || DEFAULT_PLAYER_NDI.name, fps, audio }
  switch (mode) {
    case 'half':
      return { ...base, width: evenDim(wallW / 2), height: evenDim(wallH / 2), fit: 'fill' }
    case 'hd1080':
      return { ...base, width: 1920, height: 1080, fit: 'contain' }
    case 'hd720':
      return { ...base, width: 1280, height: 720, fit: 'contain' }
    default:
      return { ...base, width: evenDim(wallW), height: evenDim(wallH), fit: 'fill' }
  }
}

/** NDI-Zustand des Players: von der Ausgabe-Leiste (Ein/Aus) und der Schublade geteilt. */
export function usePlayerNdi(
  wallW: number,
  wallH: number
): { status: PlayerNdiStatus | null; toggle: () => Promise<void> } {
  const prefs = useSettings((s) => s.player.ndi) ?? DEFAULT_PLAYER_SETTINGS.ndi
  useEffect(() => {
    migrateLocalStorage('player:ndi', (old) => ({ player: { ndi: legacyNdi(old) } }))
  }, [])
  return useNdi(api.player, () =>
    ndiConfigFor(prefs.mode, prefs.name, prefs.fps, prefs.audio, wallW, wallH)
  )
}

/** Auflösungen des Player-NDI: aus der Wand oder fest, dann eingebettet */
function aufloesungen(wallW: number, wallH: number): NdiAufloesung<NdiMode>[] {
  const voll = `${evenDim(wallW)} × ${evenDim(wallH)}`
  const halb = `${evenDim(wallW / 2)} × ${evenDim(wallH / 2)}`
  return [
    { value: 'wall', label: `Wand (${voll})`, kurz: voll },
    { value: 'half', label: `Halbe Wand (${halb})`, kurz: halb },
    { value: 'hd1080', label: '1920 × 1080 (einbetten)', kurz: '1920 × 1080' },
    { value: 'hd720', label: '1280 × 720 (einbetten)', kurz: '1280 × 720' }
  ]
}

/** Schublade „NDI“ des Players: der gemeinsame Bereich mit Wand-Auflösungen und Ton */
export function NdiSection({
  wallW,
  wallH,
  status
}: {
  wallW: number
  wallH: number
  status: PlayerNdiStatus | null
}): JSX.Element {
  // gemerkt in settings.json (player.ndi), in allen Fenstern gleich
  const prefs = useSettings((s) => s.player.ndi) ?? DEFAULT_PLAYER_SETTINGS.ndi
  return (
    <NdiBereich
      status={status}
      name={prefs.name}
      fps={prefs.fps}
      aufloesung={prefs.mode}
      aufloesungen={aufloesungen(wallW, wallH)}
      aufloesungHint="„Wand“ und „Halbe Wand“ senden das Wandbild selbst, in voller oder halber Größe. Die festen Größen betten es ein – mit schwarzen Rändern, wenn das Seitenverhältnis anders ist."
      ton={prefs.audio}
      onChange={(p) => {
        const patch: Partial<PlayerNdiPrefs> = {}
        if (p.name !== undefined) patch.name = p.name
        if (p.fps !== undefined) patch.fps = p.fps
        if (p.aufloesung !== undefined) patch.mode = p.aufloesung
        if (p.ton !== undefined) patch.audio = p.ton
        updateSettings({ player: { ndi: patch } })
      }}
    />
  )
}
