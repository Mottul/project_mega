// Nodes Zeitgrenzen im Test: Millisekunden statt Minuten. `vi.mock` muss im Test selbst stehen:
//
//   const { kurz, mitKurzenGrenzen } = await vi.hoisted(() => import('./testGrenzen'))
//   vi.mock('node:http', async (original) => mitKurzenGrenzen(await original()))
//
// Eine eigene Datei, nicht testLeitung.ts: Die lädt selbst node:http, das hier gerade ersetzt wird.

type Http = typeof import('node:http')

/** So viele Millisekunden höchstens – `Infinity` lässt Nodes Vorgaben stehen */
export const kurz = { ms: Infinity }

export function mitKurzenGrenzen(http: Http): Http {
  const createServer = (
    ...a: Parameters<Http['createServer']>
  ): ReturnType<Http['createServer']> => {
    const s = http.createServer(...a)
    // Nur kürzer, nie wieder an: Eine Grenze, die der Server abgeschaltet hat (0), bleibt aus.
    // Immer beide: Ist die für die Kopfzeilen die größere, vertauscht Node sie, und der Upload
    // hätte doch wieder eine Minute.
    s.requestTimeout = Math.min(s.requestTimeout, kurz.ms)
    s.headersTimeout = Math.min(s.headersTimeout, kurz.ms)
    // Node sieht sonst nur alle 30 s nach (die Typen kennen das Feld nicht)
    return Object.assign(s, { connectionsCheckingInterval: 20 })
  }
  return { ...http, createServer: createServer as Http['createServer'] }
}
