// Netzwerk-Scanner: findet Geräte im lokalen Subnetz (LED-Prozessoren, Video-Mischer, Mischpulte,
// Funk, PTZ-Kameras, Projektoren, Rechner …) über einen aktiven TCP-Sweep, Rundfragen an
// Mischpulte, ARP (Hersteller aus der MAC) und Bonjour mit TXT. Der Scan läuft im main-Prozess
// (Katalog der Gerätefamilien: main/services/netscan/geraete.ts); hier werden Fortschritt und
// Geräte live gespiegelt.
// Werkzeug-Muster: Leiste „Scan“ (Adapter, „Nur zuhören“, Scannen/Stopp, Fortschritt – bernstein,
// solange er läuft), darunter die Geräteliste. Einstellungen hat der Scanner keine (keine
// Schublade); „Nur zuhören“ und den gewählten Adapter merkt sich der Rechner als
// Bedien-Kleinigkeit (welcher ohne eigene Wahl vorgewählt ist: adapter.ts).

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode
} from 'react'
import {
  Ban,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  HelpCircle,
  Lightbulb,
  Mic,
  Monitor as MonitorIcon,
  MonitorCog,
  MonitorPlay,
  Printer,
  Projector,
  Radio,
  Router,
  Search,
  SlidersHorizontal,
  Smartphone,
  Video,
  Volume2,
  Wand2
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import type {
  NetDevice,
  NetDeviceType,
  NetInterface,
  NetInterfaceName,
  NetInterfaceNames,
  NetScanProgress
} from '@shared/types'
import { Badge, type BadgeTone } from '@renderer/components/ui/badge'
import { Button } from '@renderer/components/ui/button'
import { BarToggle, ToolBar, ToolShell } from '@renderer/components/ToolShell'
import { Card } from '@renderer/components/ui/card'
import { InfoTip } from '@renderer/components/ui/info-tip'
import { Input } from '@renderer/components/ui/input'
import { Progress } from '@renderer/components/ui/progress'
import { Select } from '@renderer/components/ui/select'
import { api } from '@renderer/lib/api'
import { useWechselSperre } from '@renderer/lib/doppelklick'
import { cn } from '@renderer/lib/utils'
import { adapterCodec, adapterVorwahl } from './adapter'
import { geraeteZeile, handbuchSuche } from './anzeige'
import { toast } from '@renderer/lib/toast'
import { toolPageClass } from '@renderer/lib/toolPage'
import { useHandoff } from '@renderer/lib/handoff'
import { flushStore } from '@renderer/lib/persistStorage'
import { flag, usePersistentState } from '@renderer/lib/usePersistentState'
import { useNovastar } from '../novastar/store'
import { deviceKey, useNetLabels } from './store'

// Anzeige-Namen für bekannte Ports (Spiegel der main-Seite, nur zur Darstellung).
const PORT_LABEL: Record<number, string> = {
  22: 'SSH',
  23: 'Telnet',
  80: 'HTTP',
  443: 'HTTPS',
  445: 'SMB',
  554: 'RTSP',
  1935: 'RTMP',
  3389: 'RDP',
  4352: 'PJLink',
  5200: 'NovaStar',
  5900: 'VNC',
  7000: 'AirPlay',
  8000: 'ONVIF',
  8080: 'HTTP',
  8443: 'HTTPS',
  15200: 'NovaStar'
}
const WEB_PORTS = [80, 443, 8080, 8443, 8000]

const TYPE_META: Record<NetDeviceType, { label: string; tone: BadgeTone; icon: LucideIcon }> = {
  led: { label: 'LED-Prozessor', tone: 'info', icon: MonitorCog },
  switcher: { label: 'Video-Mischer', tone: 'info', icon: Video },
  mixer: { label: 'Mischpult', tone: 'info', icon: SlidersHorizontal },
  wireless: { label: 'Funk', tone: 'info', icon: Mic },
  camera: { label: 'Kamera', tone: 'info', icon: Camera },
  video: { label: 'Video/Streaming', tone: 'info', icon: MonitorPlay },
  projector: { label: 'Projektor', tone: 'info', icon: Projector },
  lighting: { label: 'Licht', tone: 'info', icon: Lightbulb },
  audio: { label: 'Audio', tone: 'info', icon: Volume2 },
  printer: { label: 'Drucker', tone: 'neutral', icon: Printer },
  computer: { label: 'Computer', tone: 'neutral', icon: MonitorIcon },
  mobile: { label: 'Handy/Tablet', tone: 'neutral', icon: Smartphone },
  router: { label: 'Router', tone: 'neutral', icon: Router },
  web: { label: 'Web-Gerät', tone: 'neutral', icon: Globe },
  unknown: { label: 'Unbekannt', tone: 'neutral', icon: HelpCircle }
}

// Reihenfolge der Typen im Auswahlmenü.
const TYPE_ORDER: NetDeviceType[] = [
  'led',
  'switcher',
  'mixer',
  'wireless',
  'camera',
  'video',
  'projector',
  'lighting',
  'audio',
  'printer',
  'computer',
  'mobile',
  'router',
  'web',
  'unknown'
]

const ipToSortKey = (ip: string): number =>
  ip.split('.').reduce((n, o) => n * 256 + (Number(o) || 0), 0)

/** „WLAN – FRITZ!Box 7530“: das Netz, ohne erkannten Netznamen das Gerät dahinter. */
function ifaceName(i: NetInterface, name: NetInterfaceName | undefined): string {
  const detail = name?.network ?? name?.adapter
  return detail ? `${i.label} – ${detail}` : i.label
}

const PHASE_LABEL: Record<NetScanProgress['phase'], string> = {
  idle: 'bereit',
  listen: 'höre zu …',
  sweep: 'suche Geräte …',
  resolve: 'ermittle Hersteller …',
  done: 'fertig'
}

export function NetScan(): JSX.Element {
  const navigate = useNavigate()
  const labels = useNetLabels((s) => s.labels)
  const setLabel = useNetLabels((s) => s.setLabel)
  const typeOverrides = useNetLabels((s) => s.types)
  const setType = useNetLabels((s) => s.setType)
  // Offenes Typ-Menü: an welchem Gerät + Bildschirmposition.
  const [typeMenu, setTypeMenu] = useState<{
    key: string
    detected: NetDeviceType
    x: number
    y: number
  } | null>(null)

  const [interfaces, setInterfaces] = useState<NetInterface[]>([])
  const [names, setNames] = useState<NetInterfaceNames>({})
  const [zuletzt, setZuletzt] = usePersistentState('netscan:adapter', null, adapterCodec)
  const iface = adapterVorwahl(interfaces, zuletzt)
  const [progress, setProgress] = useState<NetScanProgress>({
    running: false,
    phase: 'idle',
    scanned: 0,
    total: 0,
    found: 0
  })
  const [devices, setDevices] = useState<NetDevice[]>([])
  const [copied, setCopied] = useState<string | null>(null)
  // Für Netze mit Geräten im Einsatz: kein Anklopfen, kein Handshake (Entscheidung 16.3).
  const [nurZuhoeren, setNurZuhoeren] = usePersistentState('netscan:nurZuhoeren', false, flag)
  // Geräte nach IP sammeln (Upserts vom main-Prozess), Liste daraus ableiten.
  const mapRef = useRef<Map<string, NetDevice>>(new Map())
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    void api.netscan.interfaces().then(setInterfaces)
    void api.netscan.interfaceNames().then(setNames)
    const offProgress = api.netscan.onProgress(setProgress)
    const offDevice = api.netscan.onDevice((d) => {
      mapRef.current.set(d.ip, d)
      setDevices([...mapRef.current.values()].sort((a, b) => ipToSortKey(a.ip) - ipToSortKey(b.ip)))
    })
    return () => {
      offProgress()
      offDevice()
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
    }
  }, [])

  const selected = interfaces.find((i) => i.address === iface) ?? null

  const sperre = useWechselSperre(progress.running)
  async function startOrStop(): Promise<void> {
    if (progress.running) {
      setProgress(await api.netscan.stop())
      return
    }
    mapRef.current = new Map()
    setDevices([])
    setProgress(await api.netscan.start(iface, { listenOnly: nurZuhoeren }))
  }

  function copyIp(ip: string): void {
    // „kopiert!" erst bei tatsächlichem Erfolg zeigen (nicht optimistisch). Fehlt
    // die Zwischenablage-API ganz, wäre Promise.resolve(undefined) sonst „Erfolg".
    const cb = navigator.clipboard
    if (!cb) {
      toast.error('Zwischenablage nicht verfügbar')
      return
    }
    cb.writeText(ip)
      .then(() => {
        setCopied(ip)
        if (copiedTimer.current) clearTimeout(copiedTimer.current)
        copiedTimer.current = setTimeout(() => setCopied(null), 1200)
      })
      .catch(() => toast.error('In die Zwischenablage kopieren fehlgeschlagen'))
  }
  function openWeb(d: NetDevice): void {
    const https = d.ports.includes(443) || d.ports.includes(8443)
    const port = d.ports.includes(80)
      ? ''
      : d.ports.includes(8080)
        ? ':8080'
        : d.ports.includes(8000)
          ? ':8000'
          : d.ports.includes(8443)
            ? ':8443'
            : ''
    window.open(`${https && !d.ports.includes(80) ? 'https' : 'http'}://${d.ip}${port}`, '_blank')
  }
  // Die NovaStar-Steuerung läuft im eigenen kleinen Fenster (W4): Der Übergabe-Speicher gilt nur
  // je Fenster, deshalb geht die IP über ihren Store – sofort gespeichert, damit das neue Fenster
  // sie beim Öffnen liest (ein offenes übernimmt sie über syncAcrossWindows). Der Scanner bleibt
  // dabei offen.
  function openInNovastar(ip: string): void {
    useNovastar.getState().set({ host: ip })
    flushStore(useNovastar)
    void api.openToolWindow('novastar')
  }
  function openInOsc(ip: string): void {
    useHandoff.getState().setNovastarHost(ip)
    navigate('/tool/osc-control')
  }
  /** Handbücher des Herstellers in der Manuals-Bibliothek suchen */
  function openInManuals(q: string): void {
    useHandoff.getState().giveManualsQuery(q)
    navigate('/tool/manuals')
  }

  const pct = progress.total > 0 ? progress.scanned / progress.total : 0
  // „Nur zuhören“ zählt keine Adressen ab: dort nur die gefundenen Geräte.
  const gezaehlt = progress.total > 0

  return (
    <ToolShell
      id="netscan"
      bar={
        <ToolBar
          label="Scan"
          kind="job"
          active={progress.running}
          status={
            progress.running || progress.phase === 'done' ? (
              <>
                <span className="text-muted-foreground">{PHASE_LABEL[progress.phase]}</span>
                <span className="w-24">
                  <Progress
                    value={gezaehlt ? pct : progress.running ? 0 : 1}
                    indeterminate={
                      progress.running &&
                      (progress.phase === 'resolve' || progress.phase === 'listen')
                    }
                  />
                </span>
                <span>
                  {gezaehlt && `${progress.scanned}/${progress.total} · `}
                  {progress.found} gefunden
                </span>
              </>
            ) : selected ? (
              <span className="text-muted-foreground">
                {selected.address} / {selected.netmask} · {selected.hosts} Hosts
              </span>
            ) : null
          }
        >
          <Select
            size="sm"
            value={iface}
            aria-label="Netzwerk-Adapter"
            title="Netzwerk-Adapter – gescannt wird sein Subnetz"
            onChange={(e) =>
              setZuletzt(interfaces.find((i) => i.address === e.target.value) ?? null)
            }
            disabled={progress.running || interfaces.length === 0}
            className="max-w-[34rem]"
          >
            {interfaces.length === 0 && <option value="">kein Adapter gefunden</option>}
            {interfaces.map((i) => (
              <option key={i.address} value={i.address}>
                {ifaceName(i, names[i.label])} · {i.address}
              </option>
            ))}
          </Select>
          <BarToggle
            on={nurZuhoeren}
            onClick={() => setNurZuhoeren(!nurZuhoeren)}
            disabled={progress.running}
            title="Für Netze mit Geräten im Einsatz: kein Anklopfen an Ports, kein ATEM-Handshake – nur Bonjour, die Rundfragen an Mischpulte und die Adresstabelle des Rechners. Findet weniger."
          >
            Nur zuhören
          </BarToggle>
          <Button
            size="sm"
            onClick={() => sperre(() => void startOrStop())}
            disabled={!iface}
            variant={progress.running ? 'outline' : 'default'}
          >
            {progress.running ? (
              <>
                <Ban className="size-4" /> Stopp
              </>
            ) : (
              <>
                <Search className="size-4" /> Scannen
              </>
            )}
          </Button>
          <InfoTip
            label="Erklärung zum Scan"
            text="Sucht Geräte im lokalen Netz: klopft an typischen AV-Ports an (aufbauen, sofort schließen), fragt einmal, wer ein Mischpult ist (Midas/Behringer), liest Bonjour mit Modell und Namen und erkennt den Hersteller an der MAC-Adresse. Den ATEM-Handshake bekommen nur Blackmagic-Geräte, die sich nicht per Bonjour melden. Nichts davon schaltet oder ändert etwas am Gerät. „Nur zuhören“ lässt Anklopfen und Handshake weg. Große Netze – auch 169.254.x.x ohne DHCP – tastet er nur rund um die eigene Adresse ab; Geräte außerhalb findet er über die ARP-Tabelle, Bonjour und die Rundfragen. Nur im eigenen Netzwerk verwenden."
          />
        </ToolBar>
      }
      main={
        <div className={toolPageClass('5xl')}>
          {/* Ergebnisse */}
          {devices.length === 0 ? (
            <Card className="flex h-32 items-center justify-center p-6 text-center text-sm text-muted-foreground">
              {progress.running ? 'Suche läuft …' : 'Noch keine Geräte – oben „Scannen“ starten.'}
            </Card>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                  {devices.length === 1 ? '1 Gerät' : `${devices.length} Geräte`}
                </h2>
                <InfoTip
                  label="Erklärung zur Geräteliste"
                  text="Symbol oder Typ-Etikett anklicken, um den Gerätetyp – und damit das Symbol – selbst festzulegen (bleibt gespeichert). Woran der Typ erkannt wurde, zeigt der Hinweis am Etikett. Modell, Name und Firmware stehen da, wo das Gerät sie meldet. Rechts: IP kopieren, Web-Oberfläche öffnen, Handbuch suchen, IP an die NovaStar- bzw. OSC-Steuerung übergeben."
                />
              </div>
              {devices.map((d) => {
                const key = deviceKey(d.mac, d.ip)
                const override = typeOverrides[key]
                const effType = override ?? d.type
                // Ein gemerkter Typ, den diese Version nicht kennt, darf die Liste nicht sprengen.
                const meta = TYPE_META[effType] ?? TYPE_META.unknown
                const hasWeb = d.ports.some((p) => WEB_PORTS.includes(p))
                const oui = d.mac ? d.mac.slice(0, 8) : null
                const zeile = geraeteZeile(d)
                const suche = handbuchSuche(d)
                const erkannt = d.evidence ? ` – erkannt über: ${d.evidence}` : ''
                // Klick öffnet das Menü – erneuter Klick auf denselben Auslöser schließt es
                // wieder (der Außenklick-Handler ignoriert Auslöser per data-Attribut).
                const openTypeMenu = (e: ReactMouseEvent<HTMLElement>): void => {
                  const r = e.currentTarget.getBoundingClientRect()
                  setTypeMenu((cur) =>
                    cur && cur.key === key
                      ? null
                      : { key, detected: d.type, x: r.left, y: r.bottom + 4 }
                  )
                }
                return (
                  <Card key={d.ip} className="flex items-center gap-3 p-3">
                    {/* Typ-Symbol = Auswahlknopf; manuell gesetzt -> kleiner Marker. */}
                    <button
                      type="button"
                      data-typemenu-trigger
                      onClick={openTypeMenu}
                      title={`Typ: ${meta.label}${override ? ' (manuell)' : erkannt} – ändern`}
                      className="relative flex size-8 shrink-0 items-center justify-center rounded-md border border-border text-primary transition-colors hover:border-primary/50 hover:bg-muted/40"
                    >
                      <meta.icon className="size-5" />
                      {override && (
                        <span
                          className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-primary ring-2 ring-card"
                          title="manuell festgelegt"
                        />
                      )}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          value={labels[key] ?? ''}
                          placeholder={d.hostname || 'Bezeichnung …'}
                          onChange={(e) => setLabel(key, e.target.value)}
                          className="h-7 w-44 text-sm"
                        />
                        <button
                          type="button"
                          data-typemenu-trigger
                          onClick={openTypeMenu}
                          title={
                            override ? 'Typ ändern (manuell festgelegt)' : `Typ ändern${erkannt}`
                          }
                          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                        >
                          <Badge tone={meta.tone} className="cursor-pointer hover:opacity-80">
                            {meta.label}
                            <ChevronDown className="size-3 opacity-70" />
                          </Badge>
                        </button>
                        {d.ports.map((p) => (
                          <Badge key={p} tone="neutral" title={`Port ${p}`}>
                            {PORT_LABEL[p] ?? p}
                          </Badge>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="font-mono text-foreground">{d.ip}</span>
                        {zeile && <span className="font-medium text-foreground">{zeile}</span>}
                        {d.vendor ? (
                          <span>{d.vendor}</span>
                        ) : (
                          oui && <span className="font-mono">OUI {oui}</span>
                        )}
                        {d.hostname && <span className="truncate">{d.hostname}</span>}
                        {d.rttMs != null && <span className="tabular-nums">{d.rttMs} ms</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <IconBtn
                        title={copied === d.ip ? 'kopiert!' : 'IP kopieren'}
                        onClick={() => copyIp(d.ip)}
                        active={copied === d.ip}
                      >
                        <Copy className="size-4" />
                      </IconBtn>
                      <IconBtn
                        title="Web-Oberfläche öffnen"
                        onClick={() => openWeb(d)}
                        disabled={!hasWeb}
                      >
                        <ExternalLink className="size-4" />
                      </IconBtn>
                      <IconBtn
                        title={suche ? `Handbuch suchen: ${suche}` : 'Hersteller unbekannt'}
                        onClick={() => suche && openInManuals(suche)}
                        disabled={!suche}
                      >
                        <BookOpen className="size-4" />
                      </IconBtn>
                      <IconBtn
                        title="IP im NovaStar-Tool verwenden"
                        onClick={() => openInNovastar(d.ip)}
                      >
                        <MonitorCog className="size-4" />
                      </IconBtn>
                      <IconBtn
                        title="IP in der OSC-Steuerung verwenden"
                        onClick={() => openInOsc(d.ip)}
                      >
                        <Radio className="size-4" />
                      </IconBtn>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}

          {typeMenu && (
            <TypeMenu
              x={typeMenu.x}
              y={typeMenu.y}
              detected={typeMenu.detected}
              current={typeOverrides[typeMenu.key] ?? null}
              onPick={(t) => {
                setType(typeMenu.key, t)
                setTypeMenu(null)
              }}
              onClose={() => setTypeMenu(null)}
            />
          )}
        </div>
      }
    />
  )
}

/** Popover zur manuellen Wahl des Gerätetyps (setzt zugleich das Symbol).
 *  „Automatisch" verwirft die manuelle Wahl und nutzt wieder die Erkennung. */
function TypeMenu({
  x,
  y,
  detected,
  current,
  onPick,
  onClose
}: {
  x: number
  y: number
  detected: NetDeviceType
  current: NetDeviceType | null
  onPick: (t: NetDeviceType | null) => void
  onClose: () => void
}): JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    // Außenklick schließt – Klicks auf einen Auslöser (Symbol/Etikett) NICHT, damit
    // deren onClick das Menü sauber umschalten kann statt schließen-und-neu-öffnen.
    const onDown = (e: MouseEvent): void => {
      const t = e.target as HTMLElement
      if (ref.current && !ref.current.contains(t) && !t.closest('[data-typemenu-trigger]'))
        onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onDown)
    }
  }, [onClose])
  // Nach oben schieben, falls unten kein Platz ist; Höhe hart auf den verfügbaren
  // Raum deckeln, damit alle Einträge scrollbar erreichbar bleiben (~470px hoch).
  const left = Math.max(8, Math.min(x, window.innerWidth - 236))
  const top = Math.max(8, Math.min(y, window.innerHeight - 8 - 472))
  const maxHeight = window.innerHeight - top - 8
  return (
    <div
      ref={ref}
      style={{ position: 'fixed', left, top, maxHeight, zIndex: 50 }}
      className="w-56 select-none overflow-auto rounded-lg border border-border bg-card p-1.5 shadow-xl"
    >
      <button
        type="button"
        onClick={() => onPick(null)}
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60',
          current === null && 'bg-primary/10 text-primary'
        )}
      >
        <Wand2 className="size-4 shrink-0" />
        <span className="flex-1">Automatisch</span>
        <span className="text-xs text-muted-foreground">{TYPE_META[detected].label}</span>
        {current === null && <Check className="size-3.5 shrink-0" />}
      </button>
      <div className="my-1 h-px bg-border" />
      {TYPE_ORDER.map((t) => {
        const m = TYPE_META[t]
        const sel = current === t
        return (
          <button
            key={t}
            type="button"
            onClick={() => onPick(t)}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60',
              sel && 'bg-primary/10 text-primary'
            )}
          >
            <m.icon className="size-4 shrink-0" />
            <span className="flex-1">{m.label}</span>
            {sel && <Check className="size-3.5 shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}

/** Kompakter Icon-Knopf für die Geräteaktionen. */
function IconBtn({
  title,
  onClick,
  disabled,
  active,
  children
}: {
  title: string
  onClick: () => void
  disabled?: boolean
  active?: boolean
  children: ReactNode
}): JSX.Element {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-30 disabled:hover:border-border disabled:hover:text-muted-foreground',
        active && 'border-success text-success'
      )}
    >
      {children}
    </button>
  )
}
