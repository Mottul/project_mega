// Gemeinsame Bausteine der eingebetteten Fernsteuer-Server (OSC, Jingle, Video-
// Player). Alle drei sind bewusst dependency-frei (nur node:http) und binden ans
// LAN (0.0.0.0) OHNE Authentifizierung – als bewusst einschaltbare Komfort-
// funktion fürs lokale Netz, standardmäßig AUS.
//
// Zwei Ebenen:
//   * createRemoteHost – Primitive + Lebenszyklus: LAN-URL-Ermittlung, SSE,
//     Client-Verwaltung, Start/Stopp, broadcast. Der Video-Player nutzt nur das
//     (er hat Sonderrouten für Medien/Upload und liest seinen Zustand selbst).
//   * createSnapshotServer – das Snapshot-Push-Muster: ein Renderer-Tab
//     veröffentlicht einen Zustand (publish), der per SSE an alle Clients gepusht
//     wird; ein /api/command-Endpunkt nimmt geprüfte Befehle entgegen. Genutzt
//     von OSC- und Jingle-Fernsteuerung.
//
// Jeder Server beantwortet zusätzlich Manifest/Icons (remotePwa). Die Steuerseiten
// sprechen ihre API RELATIV an (api/…), damit dieselbe Seite auch unter der
// Fernsteuer-App (/<id>/…, remoteApp) funktioniert.
//
// „Im lokalen Netz“ heißt: Geräte dort, nicht Websites, die auf ihnen offen sind. Jede Anfrage
// läuft deshalb zuerst durch nurEigeneHerkunft() (Regeln in remoteHerkunft.ts).

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { hostname, networkInterfaces } from 'node:os'
import type { RemoteStatus } from '@shared/types'
import { logLine } from '../log'
import { pruefeHerkunft, type Herkunft } from './remoteHerkunft'
import { servePwaAsset } from './remotePwa'

/** 169.254.x.x = automatische Link-Local-Adresse (APIPA): wird vergeben, wenn
 *  eine (oft virtuelle oder getrennte) Schnittstelle keine DHCP-Adresse bekommt.
 *  Vom WLAN aus nicht erreichbar -> in den Remote-URLs nicht anzeigen. */
function isLinkLocal(addr: string): boolean {
  return addr.startsWith('169.254.')
}

/** Erreichbare IPv4-LAN-Adressen als http://host:port (Fallback localhost).
 *  Link-Local-/APIPA-Adressen (169.254.x.x) werden übersprungen – sie tauchen an
 *  getrennten/virtuellen Adaptern auf und sind vom Handy nicht erreichbar. */
export function lanUrls(port: number): string[] {
  const out: string[] = []
  const ifaces = networkInterfaces()
  for (const name of Object.keys(ifaces)) {
    for (const ni of ifaces[name] ?? []) {
      if (ni.family === 'IPv4' && !ni.internal && !isLinkLocal(ni.address)) {
        out.push(`http://${ni.address}:${port}`)
      }
    }
  }
  if (out.length === 0) out.push(`http://localhost:${port}`)
  return out
}

/** JSON-Antwort aus einem Wert (wird hier serialisiert). */
export function sendJson(res: ServerResponse, value: unknown): void {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(value))
}

/** JSON-Antwort aus einem bereits fertigen JSON-String (z. B. nach einer
 *  String-Ersetzung) – vermeidet doppeltes Kodieren. */
export function sendJsonRaw(res: ServerResponse, json: string): void {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(json)
}

/** Request-Body als String einlesen (mit harter Obergrenze gegen Überlauf). */
export function readBody(req: IncomingMessage, maxBytes = 100_000): Promise<string> {
  return new Promise((resolve) => {
    let data = ''
    // Als UTF-8 lesen lassen, nicht jeden Block einzeln in Text wandeln: Ein Umlaut besteht aus
    // zwei Bytes, und lagen sie in zwei Blöcken, wurden aus dem „ü“ in „Bühne“ zwei
    // Ersatzzeichen (im Test nachgestellt). So setzt Node geteilte Zeichen selbst zusammen.
    req.setEncoding('utf8')
    req.on('data', (c: string) => {
      data += c
      if (data.length > maxBytes) data = data.slice(0, maxBytes)
    })
    req.on('end', () => resolve(data))
    req.on('error', () => resolve(''))
  })
}

/** Request-Handler eines Fernsteuer-Servers (auch von der Fernsteuer-App genutzt). */
export type RemoteHandler = (req: IncomingMessage, res: ServerResponse) => void

/**
 * Handler absichern: Wirft er (etwa decodeURIComponent bei kaputter %-Kodierung in der Adresse,
 * die ein Gerät im WLAN schickt), bekäme die Anfrage sonst nie eine Antwort, und der Fehler
 * landete nur als uncaughtException im Log. So antwortet der Server mit 500 und läuft weiter.
 */
export function safeHandler(logTag: string, handle: RemoteHandler): RemoteHandler {
  return (req, res) => {
    try {
      handle(req, res)
    } catch (err) {
      logLine(
        `[${logTag}] Anfrage fehlgeschlagen:`,
        err instanceof Error ? err.message : String(err)
      )
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  }
}

const ABWEISUNG: Record<Exclude<Herkunft, 'ok'>, string> = {
  'fremde-seite': 'Abgewiesen: Die Anfrage kommt von einer fremden Website.',
  'fremder-name':
    'Unter diesem Namen ist die Fernsteuerung der Mottulbox nicht erreichbar. ' +
    'Bitte die Adresse aus dem QR-Code (IP-Adresse) oder den Namen des Rechners verwenden.'
}
/** Schon gemeldete Abweisungen: je Herkunft eine Zeile im Protokoll, nicht je Anfrage */
const abgewiesen = new Set<string>()

/**
 * Lässt nur Anfragen durch, die aus dem eigenen Netz stammen: nicht von einer fremden Website
 * (`Origin`) und nicht über einen fremden Namen (`Host`) – Regeln und Begründung in
 * remoteHerkunft.ts. Alles andere bekommt 403, bevor ein Befehl gelesen oder ein Upload
 * angenommen wird. Gilt für jeden Fernsteuer-Server (createRemoteHost) und damit auch für die
 * Fernsteuer-App, die deren Handler einbindet.
 */
export function nurEigeneHerkunft(logTag: string, handle: RemoteHandler): RemoteHandler {
  return (req, res) => {
    const { host, origin } = req.headers
    const urteil = pruefeHerkunft({ host, origin }, hostname())
    if (urteil === 'ok') return handle(req, res)
    // Kopfzeilen sind fremde Eingaben: gekürzt ins Protokoll, und nur die ersten paar Herkünfte
    const von = `${urteil}: Origin ${String(origin).slice(0, 80)}, Host ${String(host).slice(0, 80)}`
    if (!abgewiesen.has(von) && abgewiesen.size < 20) {
      abgewiesen.add(von)
      logLine(`[${logTag}] Anfrage abgewiesen –`, von)
    }
    // Verbindung schließen: Der Rest der Anfrage (ein Upload) wird nicht mehr gelesen.
    res.writeHead(403, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'close'
    })
    res.end(ABWEISUNG[urteil])
  }
}

/** Anfragen, die fertig werden dürfen, solange noch etwas ankommt (zuEndeLassen) */
const zuEnde = new WeakSet<IncomingMessage>()

/**
 * Für einen Upload: Er darf dauern, solange etwas ankommt – über die Grenze für eine Anfrage hinaus
 * (start) und auch, wenn man die Fernsteuerung ausschaltet. Ein Video, das jemand direkt auf der
 * Handy-Seite aufnimmt, hebt sie nicht auf; mit der Verbindung wäre es womöglich verloren.
 *
 * Dafür endet er, wenn `stilleMs` lang nichts mehr kommt: Ein Handy, das aus dem WLAN geht, meldet
 * sich nicht ab, und der Rechner wartete darauf bis zum Beenden der App. `beiStille` räumt dann auf.
 */
export function zuEndeLassen(req: IncomingMessage, stilleMs: number, beiStille: () => void): void {
  zuEnde.add(req)
  // Diese Uhr stellt Node mit jedem Stück zurück, das ankommt. Ein eigener 'data'-Listener ließe die
  // Daten schon laufen, bevor der Aufrufer sie abnimmt.
  req.setTimeout(stilleMs, beiStille)
  // Alles da: Was der Rechner jetzt noch damit tut, ist keine Stille des Handys
  req.once('end', () => req.setTimeout(0))
}

/**
 * Beendet eine laufende Anfrage, außer sie darf fertig werden – beim Ausschalten und wenn sie zu
 * lange braucht (start). Ohne Antwort, denn eine EventSource verbindet nur nach Netzwerk-Fehlern von
 * selbst neu.
 */
export function kappen(req: IncomingMessage): void {
  if (!zuEnde.has(req)) req.socket.destroy()
}

export interface RemoteHost {
  readonly clients: Set<ServerResponse>
  isRunning(): boolean
  status(): RemoteStatus
  /** SSE öffnen und sofort einen 'state'-Event mit initial() senden. */
  openSse(req: IncomingMessage, res: ServerResponse, initial: () => unknown): void
  /** Event an alle verbundenen Clients pushen (no-op ohne Clients). */
  broadcast(type: string, payload: unknown): void
  start(port: number, handle: RemoteHandler): Promise<RemoteStatus>
  stop(): void
}

/** Alle Fernsteuer-Server mit ihren offenen Verbindungen – für „Wirklich beenden?“ */
const hosts: { tag: string; clients: Set<ServerResponse> }[] = []

/** Verbundene Geräte je Fernsteuerung (Log-Kennung → offene Verbindungen), nur > 0 */
export function verbundeneGeraete(): Record<string, number> {
  const out: Record<string, number> = {}
  for (const h of hosts) if (h.clients.size) out[h.tag] = (out[h.tag] ?? 0) + h.clients.size
  return out
}

/** So lange schweigt kein Strom: Danach schickt der Server ein Lebenszeichen. Die Seiten halten
 *  einen Strom nach 3 s Stille für tot (`staleMs`, remotePwa.ts) – zwei dürfen also ausfallen. */
const LEBENSZEICHEN_MS = 1000
/** Eine echte Meldung (`data:`): Kommentarzeilen (`: ping`) sieht `onmessage` der Seite nicht. */
const LEBENSZEICHEN = `data: ${JSON.stringify({ type: 'ping' })}\n\n`

/** Lebenszyklus + Client-Verwaltung eines Fernsteuer-Servers. `logTag` erscheint
 *  im Log, `defaultPort` ist der gemeldete Port, solange nicht gestartet wurde. */
export function createRemoteHost(logTag: string, defaultPort = 0): RemoteHost {
  let server: Server | null = null
  let currentPort = defaultPort
  const clients = new Set<ServerResponse>()
  // Je Strom eine Uhr für das Lebenszeichen; jede Meldung stellt sie zurück (sende)
  const uhren = new Map<ServerResponse, ReturnType<typeof setInterval>>()
  // Anfragen, die noch nicht fertig sind – stop() kappt sie
  const laufend = new Set<IncomingMessage>()
  hosts.push({ tag: logTag, clients })

  function status(): RemoteStatus {
    return { running: server !== null, port: currentPort, urls: server ? lanUrls(currentPort) : [] }
  }

  function sende(res: ServerResponse, data: string): void {
    try {
      res.write(data)
      uhren.get(res)?.refresh()
    } catch {
      // tote Verbindung -> beim nächsten close entfernt
    }
  }

  function entfernen(res: ServerResponse): void {
    clients.delete(res)
    clearInterval(uhren.get(res))
    uhren.delete(res)
  }

  function broadcast(type: string, payload: unknown): void {
    if (clients.size === 0) return
    const data = `data: ${JSON.stringify({ type, payload })}\n\n`
    for (const res of clients) sende(res, data)
  }

  function openSse(req: IncomingMessage, res: ServerResponse, initial: () => unknown): void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    })
    res.write('retry: 2000\n\n')
    res.write(`data: ${JSON.stringify({ type: 'state', payload: initial() })}\n\n`)
    clients.add(res)
    // Nach einem WLAN-Aussetzer hält der Browser eine tote Verbindung oft weiter für offen. Bleibt
    // das Lebenszeichen aus, merkt es die Seite trotzdem – ein stiller Strom sähe sonst genauso
    // aus wie ein toter. Ein belebter (laufender Timer) braucht keins.
    //
    // Es räumt auch hier auf: Ein Handy, das ohne Abmelden aus dem WLAN geht, bliebe sonst als
    // „verbunden“ stehen, bis wieder etwas zu senden ist – es stünde weiter in „Wirklich beenden?“
    // und hielte den Rechner wach (energie/wachBedarf.ts). Bleibt das Lebenszeichen unbestätigt,
    // gibt das System die Verbindung auf (wie schnell, entscheidet das System). TCP-Keepalive
    // stand früher hier; es greift nur auf ruhigen Verbindungen, und die gibt es nicht mehr.
    uhren.set(
      res,
      setInterval(() => sende(res, LEBENSZEICHEN), LEBENSZEICHEN_MS)
    )
    req.on('close', () => entfernen(res))
  }

  function start(port: number, handle: RemoteHandler): Promise<RemoteStatus> {
    return new Promise((resolve, reject) => {
      stop()
      currentPort = Math.max(1, Math.min(65535, Math.round(port)))
      const s = createServer(
        safeHandler(
          logTag,
          nurEigeneHerkunft(logTag, (req, res) => {
            // Ausgeschaltet, nur die Verbindung gibt es noch (in Reserve, nach einem Upload)
            if (!server) return void req.socket.destroy()
            laufend.add(req)
            // Ganz da ist sie, sobald ihr Körper da ist: Ein offener Live-Strom oder ein langer
            // Download zählt nicht, dort dauert nur die Antwort.
            const uhr = setTimeout(() => {
              if (!req.complete) kappen(req)
            }, grenze)
            req.once('close', () => {
              clearTimeout(uhr)
              laufend.delete(req)
            })
            if (!servePwaAsset(req, res)) handle(req, res)
          })
        )
      )
      // Node bricht jede Anfrage ab, die nach fünf Minuten nicht ganz da ist (408) – auch einen Upload,
      // der noch läuft: Bei 40 MBit/s endete er nach 1,5 GB (B44). Ausnehmen lässt er sich dort nicht,
      // deshalb zählt der Server oben je Anfrage selbst, mit demselben Wert. Für alle anderen muss die
      // Grenze bleiben, sonst sammelten sich halb geschickte Anfragen bis zum Beenden der App an.
      // Erst nach dem Anlegen auf 0: Als Option übergeben fiele auch die Grenze für die Kopfzeilen weg
      // (60 s), Node nimmt dort den kleineren der beiden Werte.
      const grenze = s.requestTimeout || 300_000
      s.requestTimeout = 0
      s.on('error', (err) => {
        server = null
        logLine(`[${logTag}] Serverfehler:`, err.message)
        reject(err)
      })
      s.listen(currentPort, '0.0.0.0', () => {
        server = s
        logLine(`[${logTag}] läuft auf`, lanUrls(currentPort).join(', '))
        resolve(status())
      })
    })
  }

  function stop(): void {
    for (const res of [...clients]) {
      entfernen(res)
      try {
        res.end()
      } catch {
        // ignorieren
      }
    }
    if (server) {
      // close() lässt Verbindungen stehen, auf denen gerade etwas läuft oder die der Browser in
      // Reserve hält. Darüber steuerte ein Handy weiter, während die App „aus“ zeigte. Ohne Passwort
      // ist „aus“ aber der einzige Riegel: Was läuft, endet hier, neue Anfragen weist start() ab.
      server.close()
      for (const req of laufend) kappen(req)
      server = null
      logLine(`[${logTag}] gestoppt`)
    }
  }

  return { clients, isRunning: () => server !== null, status, openSse, broadcast, start, stop }
}

/* ----------------------- Snapshot-Push-Server -------------------------- */

export interface SnapshotServer<Snap, Cmd> {
  getStatus(): RemoteStatus
  isRunning(): boolean
  /** Request-Handler (für die Einbindung in die Fernsteuer-App). */
  handle: RemoteHandler
  /** Zustand eines Fensters (source = webContents-id) veröffentlichen. */
  publish(snap: Snap, source?: number): void
  /** Fenster ist weg (geschlossen/abgestürzt) -> dessen Stand vergessen. */
  forget(source: number): void
  start(port: number): Promise<RemoteStatus>
  stop(): void
  /** Befehle vom Handy; `source` = Fenster, das den gezeigten Stand liefert. */
  setCommandSink(sink: (cmd: Cmd, source: number | null) => void): void
}

/** Server für das verbreitete Muster: ein Renderer-Tab veröffentlicht einen
 *  Zustand (publish), der per SSE an alle Clients gepusht wird; eingehende
 *  Befehle (/api/command) werden geprüft (parseCommand) und an den Command-Sink
 *  gereicht. Liefert außerdem die mobile Steuerseite unter '/'.
 *
 *  Der Stand wird JE FENSTER gemerkt: Ist dasselbe Werkzeug in mehreren Fenstern
 *  offen (oder wechselt ein Fenster weg, während ein anderes es noch zeigt),
 *  darf das „getrennt" des einen nicht das verbundene andere überschreiben.
 *  Gezeigt wird der zuletzt veröffentlichte VERBUNDENE Stand. */
export function createSnapshotServer<Snap extends { connected: boolean }, Cmd>(opts: {
  logTag: string
  page: string
  empty: Snap
  defaultPort: number
  parseCommand: (body: string) => Cmd | null
}): SnapshotServer<Snap, Cmd> {
  const host = createRemoteHost(opts.logTag, opts.defaultPort)
  // Map behält die Einfügereihenfolge -> neu veröffentlichte Quellen ans Ende.
  const bySource = new Map<number, Snap>()
  let commandSink: (cmd: Cmd, source: number | null) => void = () => {}

  function active(): { snap: Snap; source: number | null } {
    let found: { snap: Snap; source: number | null } | null = null
    for (const [source, snap] of bySource) if (snap.connected) found = { snap, source }
    return found ?? { snap: opts.empty, source: null }
  }
  const snapshot = (): Snap => active().snap

  function handle(req: IncomingMessage, res: ServerResponse): void {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname
    if (path === '/' || path === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(opts.page)
      return
    }
    if (path === '/api/state') return sendJson(res, snapshot())
    if (path === '/api/events') return host.openSse(req, res, snapshot)
    if (path === '/api/command' && req.method === 'POST') {
      void readBody(req).then((body) => {
        const cmd = opts.parseCommand(body)
        if (cmd) commandSink(cmd, active().source)
        sendJson(res, { ok: true })
      })
      return
    }
    res.writeHead(404)
    res.end('not found')
  }

  return {
    getStatus: host.status,
    isRunning: host.isRunning,
    handle,
    start: (port) => host.start(port, handle),
    stop: host.stop,
    setCommandSink: (sink) => {
      commandSink = sink
    },
    publish: (snap, source = 0) => {
      bySource.delete(source)
      bySource.set(source, snap)
      host.broadcast('state', snapshot())
    },
    forget: (source) => {
      if (bySource.delete(source)) host.broadcast('state', snapshot())
    }
  }
}
