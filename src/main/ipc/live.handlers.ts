// „Jetzt live“ auf dem Startbildschirm (F25). Kennung und Ziel aus dem Fenster prüft der Dienst.

import { Channels } from '@shared/ipc-contracts'
import { setRendererAktivSink } from '../services/beenden/laufend'
import { broadcast } from '../services/broadcast'
import {
  jetztLive,
  liveAbgleich,
  liveBeenden,
  liveZeigen,
  setLiveSink
} from '../services/live/jetztLive'
import { handle } from './kanal'

export function registerLiveHandlers(): void {
  setLiveSink((stand) => broadcast(Channels.live.onStand, stand))
  setRendererAktivSink(() => liveAbgleich())
  handle(Channels.live.stand, () => jetztLive())
  handle(Channels.live.beenden, (_e, id: unknown, wohin: unknown) => liveBeenden(id, wohin))
  handle(Channels.live.zeigen, (_e, id: unknown) => liveZeigen(id))
}
