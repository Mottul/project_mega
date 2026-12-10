// „Über“ im Einstellungs-Dialog (B9) – dünne Hülle um services/ueber
import { BrowserWindow } from 'electron'
import { Channels } from '@shared/ipc-contracts'
import {
  datenordnerOeffnen,
  diagnosepaketSpeichern,
  protokollZeigen,
  sammleAngaben
} from '../services/ueber/ueber'
import { handle } from './kanal'

export function registerUeberHandlers(): void {
  handle(Channels.ueber.angaben, () => sammleAngaben())
  handle(Channels.ueber.protokollZeigen, () => protokollZeigen())
  handle(Channels.ueber.datenordnerOeffnen, () => datenordnerOeffnen())
  handle(Channels.ueber.diagnosepaket, (e) =>
    diagnosepaketSpeichern(BrowserWindow.fromWebContents(e.sender))
  )
}
