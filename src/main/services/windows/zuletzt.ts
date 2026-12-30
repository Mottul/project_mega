// Merkt sich, welche Werkzeuge zuletzt geöffnet wurden (Reihe am Startbildschirm, B18).
import { isToolId } from '@shared/toolWindows'
import { mitGeoeffnetem } from '@shared/zuletzt'
import { getSettings, setSettings } from '../store'

export function werkzeugGeoeffnet(id: unknown): void {
  if (!isToolId(id)) return
  const bisher = getSettings().recentToolIds
  const neu = mitGeoeffnetem(bisher, id)
  if (neu !== bisher) setSettings({ recentToolIds: neu })
}
