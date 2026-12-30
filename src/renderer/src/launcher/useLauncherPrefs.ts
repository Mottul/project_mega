import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  AppSettings,
  FavoriteGroup,
  LauncherTileLayout,
  LauncherTileSize
} from '@shared/types'
import { api } from '@renderer/lib/api'
import { flatten, normalizeGroups, toggleTool } from './favoriteGroups'

// Einstellungen des Startbildschirms: Favoriten in eigenen Kategorien, Ansicht „Nur
// Favoriten", Kachelgröße und Anordnung der Kachel. Persistiert in settings.json (main, Quelle der Wahrheit)
// statt localStorage; favoriteToolIds wird als flache Liste mitgeschrieben (ältere
// App-Versionen lesen nur diese).
export interface LauncherPrefs {
  groups: FavoriteGroup[]
  isFavorite: (id: string) => boolean
  toggle: (id: string) => void
  /** Kategorien ändern (Funktion bekommt den aktuellen Stand) und speichern */
  updateGroups: (fn: (groups: FavoriteGroup[]) => FavoriteGroup[]) => void
  /** Zuletzt geöffnete Werkzeuge, das neueste vorn (schreibt der main) */
  recent: string[]
  favoritesOnly: boolean
  setFavoritesOnly: (on: boolean) => void
  tileSize: LauncherTileSize
  setTileSize: (size: LauncherTileSize) => void
  tileLayout: LauncherTileLayout
  setTileLayout: (layout: LauncherTileLayout) => void
}

/** Gespeichertes -> Anordnung; Unbekanntes (auch von einer neueren Version) = Vorgabe „oben“ */
export const readTileLayout = (x: unknown): LauncherTileLayout => (x === 'links' ? 'links' : 'oben')

export function useLauncherPrefs(): LauncherPrefs {
  const [groups, setGroups] = useState<FavoriteGroup[]>([])
  const [recent, setRecent] = useState<string[]>([])
  const [favoritesOnly, setOnly] = useState(false)
  const [tileSize, setSize] = useState<LauncherTileSize>('medium')
  const [tileLayout, setLayout] = useState<LauncherTileLayout>('oben')

  useEffect(() => {
    let alive = true
    const apply = (s: AppSettings): void => {
      if (!alive) return
      setGroups(normalizeGroups(s.favoriteGroups, s.favoriteToolIds))
      setRecent(s.recentToolIds ?? [])
      setOnly(s.launcherFavoritesOnly ?? false)
      setSize(s.launcherTileSize ?? 'medium')
      setLayout(readTileLayout(s.launcherTileLayout))
    }
    void api.getSettings().then(apply)
    // Startbildschirm in einem zweiten Fenster geändert -> übernehmen, sonst überschriebe
    // dieses Fenster die Favoriten beim nächsten Ziehen mit seinem alten Stand.
    const off = api.onSettingsChanged(apply)
    return () => {
      alive = false
      off()
    }
  }, [])

  const updateGroups = useCallback((fn: (g: FavoriteGroup[]) => FavoriteGroup[]): void => {
    setGroups((prev) => {
      const next = fn(prev)
      // Persistieren (fire-and-forget); der lokale State ist die Anzeigequelle.
      if (next !== prev) {
        void api.setSettings({ favoriteGroups: next, favoriteToolIds: flatten(next) })
      }
      return next
    })
  }, [])

  const toggle = useCallback(
    (id: string): void => updateGroups((g) => toggleTool(g, id)),
    [updateGroups]
  )

  const favoriteSet = useMemo(() => new Set(flatten(groups)), [groups])
  const isFavorite = useCallback((id: string): boolean => favoriteSet.has(id), [favoriteSet])

  const setFavoritesOnly = useCallback((on: boolean): void => {
    setOnly(on)
    void api.setSettings({ launcherFavoritesOnly: on })
  }, [])

  const setTileSize = useCallback((size: LauncherTileSize): void => {
    setSize(size)
    void api.setSettings({ launcherTileSize: size })
  }, [])

  const setTileLayout = useCallback((layout: LauncherTileLayout): void => {
    setLayout(layout)
    void api.setSettings({ launcherTileLayout: layout })
  }, [])

  return {
    groups,
    isFavorite,
    toggle,
    updateGroups,
    recent,
    favoritesOnly,
    setFavoritesOnly,
    tileSize,
    setTileSize,
    tileLayout,
    setTileLayout
  }
}
