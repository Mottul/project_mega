import { Channels } from '@shared/ipc-contracts'
import type { NetScanOptions } from '@shared/types'
import { broadcast } from '../services/broadcast'
import { readInterfaceNames } from '../services/netscan/netNames'
import { listInterfaces } from '../services/netscan/netUtil'
import { setNetscanSinks, startScan, stopScan } from '../services/netscan/netscanService'
import { handle } from './kanal'

let wired = false

export function registerNetscanHandlers(): void {
  if (!wired) {
    wired = true
    setNetscanSinks(
      (p) => broadcast(Channels.netscan.onProgress, p),
      (d) => broadcast(Channels.netscan.onDevice, d)
    )
  }

  handle(Channels.netscan.interfaces, () => listInterfaces())
  handle(Channels.netscan.interfaceNames, () => readInterfaceNames())
  // Nur das eine Feld übernehmen. Jeder wahre Wert heißt „Nur zuhören“: Im Zweifel lieber zu wenig
  // ins Netz senden als zu viel.
  handle(Channels.netscan.start, (_e, address: string, options?: NetScanOptions) =>
    startScan(address, { listenOnly: Boolean(options?.listenOnly) })
  )
  handle(Channels.netscan.stop, () => stopScan())
}
