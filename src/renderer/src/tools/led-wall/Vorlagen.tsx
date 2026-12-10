// Vorlagen des LED-Wall-Konfigurators als Menü in der Leiste (B35, Schritt 3; vorher ein Abschnitt
// der Schublade). Eine Vorlage ist eine Wand: Laden ersetzt die gewählte Wand, andere Wände,
// Projekt und die Bindung an eine Projektdatei bleiben.

import { VorlagenMenu } from '@renderer/components/VorlagenMenu'
import { api } from '@renderer/lib/api'
import { toast } from '@renderer/lib/toast'
import { digest } from '@shared/projectFile'
import { isDefaultPlanning, pickConfig, wallSection } from './config'
import { useLedWall } from './store'

const gespeichert = (t: number): string =>
  new Date(t).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })

export function LedWallVorlagen(): JSX.Element {
  const presets = useLedWall((s) => s.presets)
  const projectName = useLedWall((s) => s.projectName)
  const wallName = useLedWall((s) => s.walls.find((w) => w.id === s.wallId)?.name ?? '')
  const several = useLedWall((s) => s.walls.length > 1)

  // Gefragt wird nur, wenn in der Wand schon etwas steht.
  async function laden(id: string): Promise<void> {
    const st = useLedWall.getState()
    const p = st.presets.find((x) => x.id === id)
    if (!p) return
    const before = digest(wallSection(pickConfig(st)))
    const wall = st.walls.find((w) => w.id === st.wallId)
    if (!isDefaultPlanning({ ...pickConfig(st), projectName: '', customerName: '' })) {
      const ok = await api.confirm({
        message: `Vorlage „${p.name}“ in ${st.walls.length > 1 ? `„${wall?.name}“` : 'die Wand'} laden?`,
        detail: `Die Vorlage ersetzt Maße, Modul und Verkabelung dieser Wand${st.file ? ` – „${st.file.name}“ ist danach ungespeichert` : ''}.`,
        confirmLabel: 'Laden'
      })
      if (!ok) return
      // Rückfragen sperren nur dieses Fenster: Hat ein anderes die Wand inzwischen gewechselt
      // oder geändert, gilt die Zustimmung nicht (review-checkliste, „Zustand nach await“)
      const now = useLedWall.getState()
      if (now.wallId !== st.wallId || digest(wallSection(pickConfig(now))) !== before) {
        toast.warning('Die Wand hat sich inzwischen geändert – bitte noch einmal.')
        return
      }
    }
    useLedWall.getState().loadPreset(id)
  }

  return (
    <VorlagenMenu
      vorlagen={presets.map((p) => ({
        id: p.id,
        name: p.name,
        title: `gespeichert ${gespeichert(p.savedAt)}`
      }))}
      onLaden={(id) => void laden(id)}
      onLoeschen={(id) => useLedWall.getState().deletePreset(id)}
      ladenTitle="ersetzt die gewählte Wand"
      speichern={{
        label: several ? 'Diese Wand speichern' : 'Aktuelle Planung speichern',
        vorschlag:
          [projectName.trim(), several ? wallName : ''].filter(Boolean).join(' – ') ||
          `Vorlage ${presets.length + 1}`,
        onSpeichern: (name) => useLedWall.getState().savePreset(name)
      }}
    />
  )
}
