import { Channels } from '@shared/ipc-contracts'
import {
  appUpdateStatus,
  checkAppUpdate,
  openAppDownload,
  setAppUpdateSink
} from '../services/appUpdate/appUpdate'
import { broadcast } from '../services/broadcast'
import { handle } from './kanal'

/** Neue Version der App melden (S5) – keine Eingaben, die Adresse zum Release baut main selbst */
export function registerAppUpdateHandlers(): void {
  setAppUpdateSink((s) => broadcast(Channels.appUpdate.onStatus, s))
  handle(Channels.appUpdate.status, () => appUpdateStatus())
  handle(Channels.appUpdate.check, () => checkAppUpdate())
  handle(Channels.appUpdate.openDownload, () => openAppDownload())
}
