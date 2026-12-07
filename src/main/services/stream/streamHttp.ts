// HTTP-Seite des Streams fürs Heimnetz: wer den Strom bekommt. Eigene Datei, damit die Abwehr
// gegen fremde Websites ohne ffmpeg und Erfassung prüfbar ist.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { nurEigeneHerkunft, safeHandler, type RemoteHandler } from '../remote/remoteHttp'

/**
 * Anfrage-Handler des Stream-Servers; `empfaenger` bekommt jede GET-Anfrage auf /live.ts, nachdem
 * die Kopfzeilen (200, MPEG-TS) geschrieben sind.
 *
 * Gleiche Regeln wie die Fernsteuerungen (remoteHttp): Anfragen von fremden Websites werden
 * abgewiesen, bevor etwas ausgeliefert wird. Zusätzlich gilt Sec-Fetch-Site: cross-site =
 * abweisen – eine fremde Website könnte den Stream sonst ohne Origin-Kopf als <video> einbetten.
 * VLC und andere Player schicken beides nicht und bekommen den Strom.
 */
export function streamHandler(
  tag: string,
  empfaenger: (req: IncomingMessage, res: ServerResponse) => void
): RemoteHandler {
  return safeHandler(
    tag,
    nurEigeneHerkunft(tag, (req, res) => {
      if (req.headers['sec-fetch-site'] === 'cross-site') {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' })
        res.end('Abgewiesen: fremde Website (Sec-Fetch-Site: cross-site).')
        return
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405).end()
        return
      }
      const path = (req.url ?? '/').split('?')[0]
      if (path === '/live.ts') {
        res.writeHead(200, { 'Content-Type': 'video/mp2t', 'Cache-Control': 'no-store' })
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        empfaenger(req, res)
        return
      }
      if (path === '/') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Mottulbox-Stream: /live.ts (H.264 in MPEG-TS) – z. B. in VLC öffnen.\n')
        return
      }
      res.writeHead(404).end()
    })
  )
}
