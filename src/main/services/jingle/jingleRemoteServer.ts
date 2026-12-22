// Eingebetteter Fernsteuer-Server für den Jingle-Player (Handy/Tablet). Nutzt das
// gemeinsame Snapshot-Push-Muster (siehe remoteHttp): die Audio-Wiedergabe läuft
// im RENDERER – der Jingle-Tab veröffentlicht einen Schnappschuss
// (publishSnapshot), hereinkommende Trigger werden über den Command-Sink an den
// Renderer gereicht (der spielt das Audio).

import type { JingleRemoteCommand, JingleRemoteSnapshot } from '@shared/types'
import { createSnapshotServer } from '../remote/remoteHttp'
import { JINGLE_MOBILE_PAGE } from './jingleRemotePage'

const EMPTY: JingleRemoteSnapshot = {
  connected: false,
  bankName: '',
  columns: 4,
  pads: [],
  playing: []
}

/** Pad-Kennung: eine kurze ID (UUID), nie beliebiger Text */
const padKennung = (v: unknown): string | null =>
  typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : null

/**
 * Eingehende Befehle feldweise prüfen (fremde Eingaben aus dem LAN, ohne Passwort): nur
 * Trigger, Pad an/aus und Stopp-Alle, nur die erwarteten Felder. Alles andere wird
 * verworfen, statt ungeprüft an den Renderer zu gehen.
 */
export function parseJingleCommand(body: string): JingleRemoteCommand | null {
  let raw: unknown
  try {
    raw = JSON.parse(body)
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const c = raw as Record<string, unknown>
  switch (c.type) {
    case 'trigger': {
      const padId = padKennung(c.padId)
      return padId ? { type: 'trigger', padId } : null
    }
    case 'setPlaying': {
      const padId = padKennung(c.padId)
      return padId && typeof c.playing === 'boolean'
        ? { type: 'setPlaying', padId, playing: c.playing }
        : null
    }
    case 'stopAll':
      return { type: 'stopAll' }
    default:
      return null
  }
}

const srv = createSnapshotServer<JingleRemoteSnapshot, JingleRemoteCommand>({
  logTag: 'jingle-remote',
  page: JINGLE_MOBILE_PAGE,
  empty: EMPTY,
  defaultPort: 8089,
  parseCommand: parseJingleCommand
})

export const setJingleCommandSink = srv.setCommandSink
export const getJingleRemoteStatus = srv.getStatus
export const publishSnapshot = srv.publish
export const forgetJingleSnapshot = srv.forget
export const startJingleRemote = srv.start
export const stopJingleRemote = srv.stop
export const isJingleRemoteRunning = srv.isRunning
export const handleJingleRemote = srv.handle
