import { Channels } from '@shared/ipc-contracts'
import { createWindow } from '../services/windows/appWindows'
import { fitToolWindow, openToolWindow } from '../services/windows/smallToolWindows'
import { werkzeugGeoeffnet } from '../services/windows/zuletzt'
import { handle } from './kanal'

/** Werkzeug in eigenem Fenster, zuletzt benutzte Werkzeuge, Höhe kleiner Werkzeugfenster, OSC-Monitor. */
export function registerWindowHandlers(): void {
  handle(Channels.openToolWindow, (_e, id: unknown) => openToolWindow(id))
  handle(Channels.toolOpened, (_e, id: unknown) => werkzeugGeoeffnet(id))
  handle(Channels.fitToolWindow, (e, height: unknown) => fitToolWindow(e.sender, height))
  handle(Channels.osc.openMonitor, () => {
    createWindow({ hash: '/osc-monitor' })
  })
}
