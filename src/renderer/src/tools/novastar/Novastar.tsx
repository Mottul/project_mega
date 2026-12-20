// NovaStar-Prozessor-Steuerung (NovaPro UHD Jr & Co.) über TCP 5200 – ein kleines Werkzeug im
// eigenen Fenster nach Muster 2 (W4, entschieden am 6. Dezember 2026): Es steht neben der Show
// wie ein Bedienfeld. Nur in der App (`nurApp` in SMALL_TOOLS), denn die Verbindung lebt im main.
//   Verbindung   IP und Port mit „Verbinden“; verbunden nur noch eine Zeile mit „Trennen“
//   Bedienung    Helligkeit (großer Schieber mit Wert), Blackout · Einfrieren · Fade to Black –
//                rot nur, solange sie wirken –, unter dem Strich die Presets
//   zugeklappt   Ausblenden (Dauer, Ziel) und der Roh-Befehl
// Das Fenster läuft verdeckt ungedrosselt weiter (`background`), sonst stockte das Ausblenden.
// IP, Port und Ausblenden merkt der Store (store.ts), alles Übrige zeigt den zuletzt gesendeten
// Stand. Paket-Bytes abgeglichen mit dem Bitfocus-Companion-Modul (siehe novastarCodec).

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link2, Send, Unlink } from 'lucide-react'
import type { NovastarStatus } from '@shared/types'
import { Alert } from '@renderer/components/ui/alert'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { DecimalField } from '@renderer/components/ui/decimal-field'
import { Field } from '@renderer/components/ui/field'
import { InfoTip } from '@renderer/components/ui/info-tip'
import { Input } from '@renderer/components/ui/input'
import { NumberField } from '@renderer/components/ui/number-field'
import { STATUS } from '@renderer/components/ui/status'
import { api } from '@renderer/lib/api'
import { useDraft } from '@renderer/lib/useDraft'
import { cn } from '@renderer/lib/utils'
import { CalcPage, FieldBlock, FieldRow, FoldCard, QuickPick, Slider } from '../_calc/ui'
import { FTB_MAX, FTB_MIN, HOST_MAX, useNovastar } from './store'

const VERBINDUNG_HINT =
  'NovaStar-Prozessoren (NovaPro UHD Jr & Co.) nehmen Befehle über TCP-Port 5200 an. Die IP lässt sich auch im Netzwerk-Scanner übernehmen (Gerät mit LED-Prozessor-Symbol). Die Verbindung hält die App, auch wenn dieses Fenster zu ist.'
const HELLIGKEIT_HINT =
  'Helligkeit der ganzen Wand in Prozent. Die Anzeige zeigt den zuletzt gesendeten Stand, nicht den des Geräts.'
const PRESET_HINT =
  'Ruft eine im Prozessor gespeicherte Szene ab: 1 bis 8 mit einem Tipp, alle bis 26 über die Nummer daneben.'
const ROH_HINT =
  'Befehls-Bytes für NovaPro UHD Jr & Co. (TCP 5200), abgeglichen mit dem Bitfocus-Companion-Modul. Bei anderen Modellen den Befehl hier selbst senden.'

const PRESETS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: String(n) }))

/** Sekunden mit Komma, ohne überflüssige Stellen („1,5 s“) */
const sekunden = (s: number): string =>
  `${s.toLocaleString('de-DE', { maximumFractionDigits: 1 })} s`

/** Überschrift einer Karte – wie in `SectionCard` und `FoldCard` */
function KartenTitel({ children, hint }: { children: string; hint?: string }): JSX.Element {
  return (
    <div className="flex items-center gap-2" data-info-name={children} data-info={hint}>
      <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{children}</h2>
      {hint && <InfoTip text={hint} label={`Erklärung zu „${children}“`} />}
    </div>
  )
}

/** Blackout, Einfrieren, Fade to Black: rote Fläche nur, solange es auf der Wand wirkt */
function ModusKnopf({
  on,
  disabled,
  info,
  onClick,
  children
}: {
  on: boolean
  disabled: boolean
  info: string
  onClick: () => void
  children: ReactNode
}): JSX.Element {
  return (
    <Button
      variant={on ? 'destructive' : 'outline'}
      aria-pressed={on}
      disabled={disabled}
      data-info={info}
      onClick={onClick}
      className="h-10 px-2"
    >
      {children}
    </Button>
  )
}

/**
 * Verbinden mit IP – zugeklappt, sobald verbunden: dann nur noch die Adresse und „Trennen“. IP und
 * Port stehen im Store; die IP schreibt jeder Tastendruck mit (der Store speichert verzögert), ein
 * Wert von außen (Übergabe aus dem Netzwerk-Scanner) kommt nur ins Feld, solange man nicht darin
 * tippt (useDraft).
 */
function Verbindung({
  status,
  onStatus
}: {
  status: NovastarStatus | null
  onStatus: (s: NovastarStatus) => void
}): JSX.Element {
  const host = useNovastar((s) => s.host)
  const port = useNovastar((s) => s.port)
  const set = useNovastar((s) => s.set)
  const ip = useDraft(host)
  const [verbindet, setVerbindet] = useState(false)

  async function verbinden(): Promise<void> {
    const h = ip.text.trim()
    if (!h || verbindet) return
    setVerbindet(true)
    try {
      // Port aus dem Store, nicht aus dem Rendern: Das Zahlenfeld übernimmt erst beim Verlassen –
      // also mit genau dem Klick, der hier ankommt
      onStatus(await api.novastar.connect(h, useNovastar.getState().port))
    } finally {
      setVerbindet(false)
    }
  }

  if (status?.connected) {
    const Ok = STATUS.success.icon
    // so hoch wie eine zugeklappte Karte (FoldCard): Verbunden passt das Fenster so auch auf einen
    // Laptop mit 552 px Arbeitsfläche (gemessen am 20. Dezember 2026)
    return (
      <Card
        className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-5"
        data-testid="novastar-verbindung"
      >
        <KartenTitel hint={VERBINDUNG_HINT}>Verbindung</KartenTitel>
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
          <Ok className={cn('size-4 shrink-0', STATUS.success.className)} aria-hidden="true" />
          <span className="text-muted-foreground">verbunden</span>
          <span className="truncate font-mono">{`${status.host}:${status.port}`}</span>
        </span>
        <Button
          size="sm"
          variant="outline"
          data-info="Trennt die Verbindung zum Prozessor; die Wand bleibt, wie sie ist."
          onClick={() => void api.novastar.disconnect().then(onStatus)}
        >
          <Unlink className="size-4" /> Trennen
        </Button>
      </Card>
    )
  }

  return (
    <Card className="space-y-3 p-4 sm:p-5" data-testid="novastar-verbindung">
      <div className="flex items-center justify-between gap-3">
        <KartenTitel hint={VERBINDUNG_HINT}>Verbindung</KartenTitel>
        <span className="text-xs text-muted-foreground">getrennt</span>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Prozessor-IP" className="min-w-[9rem] flex-1">
          <Input
            ref={ip.ref}
            value={ip.text}
            placeholder="z. B. 192.168.0.10"
            maxLength={HOST_MAX}
            spellCheck={false}
            onChange={(e) => {
              ip.setText(e.target.value)
              set({ host: e.target.value })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void verbinden()
            }}
          />
        </Field>
        <Field label="Port" className="w-20">
          <NumberField value={port} min={1} max={65535} onCommit={(p) => set({ port: p })} />
        </Field>
        <Button
          disabled={!ip.text.trim() || verbindet}
          title={!ip.text.trim() ? 'Zuerst die Prozessor-IP eintragen' : undefined}
          data-info="Verbindet mit dem Prozessor; danach wirkt jeder Klick sofort auf der Wand."
          onClick={() => void verbinden()}
        >
          <Link2 className="size-4" /> {verbindet ? 'Verbindet …' : 'Verbinden'}
        </Button>
      </div>
      {status?.lastError && (
        <Alert tone="danger">Verbindung fehlgeschlagen: {status.lastError}</Alert>
      )}
    </Card>
  )
}

export function Novastar(): JSX.Element {
  const ftbSec = useNovastar((s) => s.ftbSec)
  const fadeUpTarget = useNovastar((s) => s.fadeUpTarget)
  const set = useNovastar((s) => s.set)
  const [status, setStatus] = useState<NovastarStatus | null>(null)
  const [bright, setBright] = useState(100)
  const [faded, setFaded] = useState(false)
  const [black, setBlack] = useState(false)
  const [frozen, setFrozen] = useState(false)
  // Nummer im Feld (1–26) und das zuletzt abgerufene Preset (gedrückt in der Knopfgruppe)
  const [preset, setPreset] = useState(1)
  const [abgerufen, setAbgerufen] = useState(0)
  const [rawHex, setRawHex] = useState('')
  const [rawChecksum, setRawChecksum] = useState(true)
  const hellId = useId()

  const rampRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const prevBright = useRef(100)

  useEffect(() => {
    void api.novastar.status().then(setStatus)
    const off = api.novastar.onStatus(setStatus)
    return () => {
      off()
      if (rampRef.current) clearInterval(rampRef.current)
    }
  }, [])

  const connected = status?.connected ?? false

  function applyBright(pct: number): void {
    const v = Math.max(0, Math.min(100, pct))
    setBright(v)
    void api.novastar.brightness(v)
  }
  function stopRamp(): void {
    if (rampRef.current) {
      clearInterval(rampRef.current)
      rampRef.current = null
    }
  }
  function ramp(to: number): void {
    stopRamp()
    const from = bright
    const steps = Math.max(1, Math.round((Math.max(0.1, ftbSec) * 1000) / 50))
    let i = 0
    rampRef.current = setInterval(() => {
      i++
      applyBright(from + (to - from) * (i / steps))
      if (i >= steps) stopRamp()
    }, 50)
  }
  // Umschalter: ausblenden -> Schwarz; erneut -> wieder aufblenden auf den Zielwert
  // (eingestellt, sonst der letzte Wert vor dem Ausblenden).
  function toggleFade(): void {
    if (faded) {
      ramp(fadeUpTarget ?? (prevBright.current || 100))
      setFaded(false)
    } else {
      if (bright > 0) prevBright.current = bright
      ramp(0)
      setFaded(true)
    }
  }
  // Blackout und Freeze sind am Gerät EIN Anzeigemodus (Normal/Freeze/Black) --
  // sie schließen sich gegenseitig aus. Das eine einzuschalten hebt das andere
  // sichtbar auf; das aktive ausschalten schaltet auf Normal zurück.
  function toggleBlackout(): void {
    const next = !black
    setBlack(next)
    if (next) setFrozen(false)
    void api.novastar.blackout(next)
  }
  function toggleFreeze(): void {
    const next = !frozen
    setFrozen(next)
    if (next) setBlack(false)
    void api.novastar.freeze(next)
  }
  function abrufen(n: number): void {
    setAbgerufen(n)
    void api.novastar.preset(n)
  }

  const ziel = fadeUpTarget == null ? 'zurück auf den letzten Wert' : `auf ${fadeUpTarget} %`

  return (
    <CalcPage>
      <Verbindung status={status} onStatus={setStatus} />

      <Card className="space-y-3 p-4 sm:p-5">
        <FieldBlock
          label="Helligkeit"
          hint={HELLIGKEIT_HINT}
          htmlFor={hellId}
          value={
            <span className="text-xl font-bold tabular-nums" data-testid="novastar-wert">
              {Math.round(bright)} %
            </span>
          }
        >
          <Slider
            id={hellId}
            label="Helligkeit"
            value={bright}
            min={0}
            max={100}
            disabled={!connected}
            onChange={(v) => {
              applyBright(v)
              setFaded(false)
            }}
          />
        </FieldBlock>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2">
          <ModusKnopf
            on={black}
            disabled={!connected}
            info="Schaltet die Wand sofort hart auf Schwarz; erneut: zurück auf Normal. Teilt sich am Gerät den Anzeigemodus mit Einfrieren."
            onClick={toggleBlackout}
          >
            Blackout
          </ModusKnopf>
          <ModusKnopf
            on={frozen}
            disabled={!connected}
            info="Friert das Bild auf der Wand ein; erneut: zurück auf Normal. Teilt sich am Gerät den Anzeigemodus mit Blackout."
            onClick={toggleFreeze}
          >
            Einfrieren
          </ModusKnopf>
          <ModusKnopf
            on={faded}
            disabled={!connected}
            info={
              faded
                ? `Blendet wieder auf (${ziel}).`
                : `Blendet die Helligkeit in ${sekunden(ftbSec)} weich auf 0 %; erneut: wieder aufblenden.`
            }
            onClick={toggleFade}
          >
            Fade to Black
          </ModusKnopf>
        </div>
        <FieldBlock
          label="Presets"
          hint={PRESET_HINT}
          value={
            <span className="flex items-center gap-1.5">
              <NumberField
                aria-label="Preset-Nummer"
                value={preset}
                min={1}
                max={26}
                onCommit={setPreset}
                className="h-7 w-12 px-2 text-center"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!connected}
                data-info="Ruft das Preset mit der Nummer im Feld davor ab (1–26)."
                onClick={() => abrufen(preset)}
                className="h-7 px-2"
              >
                Abrufen
              </Button>
            </span>
          }
        >
          <QuickPick
            fill
            label="Presets"
            value={abgerufen}
            options={PRESETS}
            onPick={abrufen}
            disabled={!connected}
          />
        </FieldBlock>
      </Card>

      <FoldCard
        id="novastar:ausblenden"
        title="Ausblenden"
        summary={`${sekunden(ftbSec)} · ${ziel}`}
      >
        <FieldRow label="Dauer" hint="So lange braucht „Fade to Black“ zum Aus- und Aufblenden.">
          <DecimalField
            aria-label="Dauer"
            value={ftbSec}
            min={FTB_MIN}
            max={FTB_MAX}
            decimals={1}
            suffix="s"
            onCommit={(v) => set({ ftbSec: v ?? ftbSec })}
          />
        </FieldRow>
        <FieldRow label="Aufblenden auf" hint="Leer: zurück auf den Wert vor dem Ausblenden.">
          <DecimalField
            aria-label="Aufblenden auf"
            value={fadeUpTarget}
            allowEmpty
            min={0}
            max={100}
            decimals={0}
            suffix="%"
            placeholder="letzter Wert"
            onCommit={(v) => set({ fadeUpTarget: v })}
          />
        </FieldRow>
      </FoldCard>

      <FoldCard
        id="novastar:roh"
        title="Roh-Befehl"
        summary={rawChecksum ? 'Prüfsumme wird angehängt' : 'ohne Prüfsumme'}
        desc="Eigene Befehls-Bytes direkt an den Prozessor."
        hint={ROH_HINT}
      >
        <Input
          value={rawHex}
          spellCheck={false}
          aria-label="Roh-Befehl in Hex"
          placeholder="Hex, z. B. 55 AA 00 ..."
          onChange={(e) => setRawHex(e.target.value)}
          className="font-mono text-xs"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox
            checked={rawChecksum}
            onChange={setRawChecksum}
            label="Prüfsumme automatisch anhängen"
          />
          <Button
            variant="outline"
            size="sm"
            disabled={!connected || !rawHex.trim()}
            data-info="Sendet die Bytes aus dem Feld unverändert an den Prozessor."
            onClick={() => void api.novastar.raw(rawHex, rawChecksum)}
          >
            <Send className="size-4" /> Senden
          </Button>
        </div>
      </FoldCard>
    </CalcPage>
  )
}
