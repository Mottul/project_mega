import type { ReactNode } from 'react'
import { Alert } from '@renderer/components/ui/alert'
import { InfoTip } from '@renderer/components/ui/info-tip'
import { Segmented } from '@renderer/components/ui/segmented'
import { STATUS } from '@renderer/components/ui/status'
import {
  CalcPage,
  ChoiceField,
  FieldBlock,
  FoldCard,
  NumField,
  Readout,
  ReadoutGrid,
  fmt,
  parseNum,
  trimNum
} from '../_calc/ui'
import { useCalcFields, type CalcSpec } from '../_calc/useCalcFields'
import { MODULES } from '../led-wall/data'
import {
  EIGENES,
  FAUSTREGELN,
  MIN_PIXEL,
  abstand,
  modulZu,
  schrift,
  type Flaeche,
  type Lesbar
} from './math'

// Betrachtungsabstand & Schrift (G1): ab welchem Abstand eine LED-Wand oder Leinwand geschlossen
// wirkt und wie groß Schrift für den hintersten Platz sein muss. Die Formeln stehen in math.ts.
// Aufbau nach Muster 2 (Vorbild Stromlast): zwei zuklappbare Karten, die Antwort als Kurzfassung
// und als erste Zeile der Karte – wer am Handy tippt, sieht sie über der Tastatur. Am Handy ist ab
// Werk nur „Abstand“ offen, „Schrift“ zeigt zugeklappt Millimeter und Punkte; im breiten Fenster
// stehen beide offen nebeneinander.

const FLAECHEN: { value: Flaeche; label: string }[] = [
  { value: 'led', label: 'LED-Wand' },
  { value: 'leinwand', label: 'Leinwand' }
]
const MODUL_WAHL = [
  ...Object.entries(MODULES).map(([value, m]) => ({ value, label: m.name })),
  { value: EIGENES, label: 'eigenes' }
]
const AUFLOESUNGEN = [
  ...['1280', '1920', '3840'].map((v) => ({ value: v, label: v })),
  { value: EIGENES, label: 'eigene' }
]
const REGELN = FAUSTREGELN.map((k) => ({ value: String(k), label: `${trimNum(k)} m` }))
const LESBAR_WAHL: { value: Lesbar; label: string }[] = [
  { value: 'knapp', label: 'knapp' },
  { value: 'gut', label: 'gut' },
  { value: 'entspannt', label: 'entspannt' }
]

/** Gemerkt (K4): alle Eingaben; jede Wahl nur als einer ihrer Knöpfe */
const FELDER = {
  flaeche: { vorgabe: 'led', erlaubt: FLAECHEN.map((o) => o.value) },
  modul: { vorgabe: 'uS2+', erlaubt: MODUL_WAHL.map((o) => o.value) },
  pitch: '2,6',
  aufloesungWahl: { vorgabe: '1920', erlaubt: AUFLOESUNGEN.map((o) => o.value) },
  aufloesung: '1920',
  breite: '6',
  faustregel: { vorgabe: '1', erlaubt: REGELN.map((o) => o.value) },
  abstand: '20',
  lesbar: { vorgabe: 'gut', erlaubt: LESBAR_WAHL.map((o) => o.value) }
} satisfies CalcSpec<string>

const ABSTAND_HINT =
  'Bild wirkt geschlossen ab: Faustregel der LED-Branche, 1 m Abstand je Millimeter Pixelabstand – mit 1,5 oder 2 m strenger.\nKeine Pixel mehr zu sehen ab: Ab hier trennt auch ein scharfes Auge (Sehschärfe 1,0, eine Bogenminute) zwei Pixel nicht mehr – Pixelabstand ÷ tan(1′), etwa × 3,44.\nBeides sind übliche Werte, keine Norm.'
const LEINWAND_HINT =
  '\nEin Beamer zeigt weichere Kanten als eine LED-Wand – „keine Pixel mehr“ ist bei der Leinwand eher zu streng.'
const REGEL_HINT =
  'Meter Abstand je Millimeter Pixelabstand. 1 m ist die Faustregel der LED-Branche; ein Pixel erscheint dort unter etwa 3,4 Bogenminuten, bei 1,5 m unter 2,3′, bei 2 m unter 1,7′.'
const LESBAR_HINT =
  'Winkel, unter dem ein Großbuchstabe am hintersten Platz erscheint:\nknapp 10′ – einzelne Wörter, wer genau hinschaut (Untergrenze bei Extron für Videowände),\ngut 20′ – Folien, Bauchbinden (Extron: 1 Zoll je 15 Fuß),\nentspannt 30′ – lange Texte, ältere Gäste, schräge Plätze.\nÜbliche Werte aus der Beschilderung, keine Norm.'
const SCHRIFT_HINT =
  'Versalhöhe h = 2 · Abstand · tan(Winkel ÷ 2) – je Meter Abstand 2,9 mm (knapp), 5,8 mm (gut), 8,7 mm (entspannt). Kontrast und Helligkeit der Wand rechnet der Rechner nicht.'
const PT_HINT =
  'Gilt, wenn die Folie (16:9, 960 pt breit) die ganze Breite der Wand füllt: pt = Schriftgröße in px × 960 ÷ Pixel in der Breite. Läuft sie mit Rand oder auf einer Wand mit anderem Seitenverhältnis, stimmt die Zahl nicht.'
const GROESSE_HINT =
  'Großbuchstaben sind bei Arial und Helvetica etwa 0,7 der Schriftgröße. Schmale oder dünne Schriften brauchen mehr.'

/**
 * Die Antwort einer Karte: hervorgehoben wie ein `Readout` mit `big` und `accent`, darunter klein
 * ein zweites Maß – beide Maße gehören untereinander, `Readout` kann nur eine Zeile.
 */
function Antwort({
  label,
  hint,
  value,
  unit,
  unter,
  testId
}: {
  label: string
  hint?: string
  value: string
  unit: string
  unter?: ReactNode
  testId: string
}): JSX.Element {
  return (
    <div
      data-testid={testId}
      className="space-y-0.5 rounded-md border border-primary/35 bg-primary/[0.09] px-3 py-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          {label}
          {hint && <InfoTip text={hint} label={`Erklärung zu „${label}“`} />}
        </span>
        <span className="text-2xl font-bold tabular-nums tracking-tight text-primary">
          {value || '–'}
          {value && <span className="ml-1 text-xs font-normal text-primary/70">{unit}</span>}
        </span>
      </div>
      {unter && <div className="text-xs text-muted-foreground">{unter}</div>}
    </div>
  )
}

/** Meter für Abstände: eine Stelle reicht, Gäste sitzen nicht auf zehn Zentimeter genau */
const meter = (m: number | null): string => fmt(m, 1)

export function ViewingDistance(): JSX.Element {
  const f = useCalcFields('viewing-distance', FELDER)
  // die gemerkte Wahl ist geprüft (nur Werte aus den Knopfgruppen)
  const flaeche = f.v.flaeche as Flaeche
  const lesbar = f.v.lesbar as Lesbar
  const leinwand = flaeche === 'leinwand'
  const eigenesModul = !leinwand && f.v.modul === EIGENES
  const eigeneAufloesung = leinwand && f.v.aufloesungWahl === EIGENES

  const a = abstand({
    flaeche,
    modul: f.v.modul,
    pitch: parseNum(f.v.pitch),
    aufloesung: parseNum(eigeneAufloesung ? f.v.aufloesung : f.v.aufloesungWahl),
    breite: parseNum(f.v.breite),
    faustregel: Number(f.v.faustregel)
  })
  const s = schrift({
    abstand: parseNum(f.v.abstand),
    lesbar,
    pitch: a.pitch,
    pixelBreite: a.pixelBreite
  })

  // „eigenes“ beginnt mit dem Pixelabstand des Moduls, das gerade gewählt war – so springt die
  // Antwort nicht, und man ändert nur, was anders ist
  function waehleModul(modul: string): void {
    const vorher = modulZu(f.v.modul)
    f.patch(
      modul === EIGENES && vorher ? { modul, pitch: trimNum(vorher.pitch) } : { modul: modul }
    )
  }

  const pitchText = a.pitch != null ? `${fmt(a.pitch, 3)} mm` : '–'
  const wand = leinwand ? 'des Bildes' : 'der Wand'
  const abstandSumme = a.geschlossen != null ? `ab ${meter(a.geschlossen)} m` : '–'
  const schriftSumme =
    s.versal == null ? '–' : `${fmt(s.versal, 0)} mm${s.pt != null ? ` · ${fmt(s.pt, 0)} pt` : ''}`

  return (
    <CalcPage onReset={f.changed ? f.reset : undefined}>
      <FoldCard
        id="viewing-distance:abstand"
        title="Abstand"
        summary={abstandSumme}
        desc="Ab wann wirkt das Bild geschlossen?"
        defaultOpen
      >
        <Antwort
          testId="vd-abstand"
          label="Bild wirkt geschlossen ab"
          hint={leinwand ? ABSTAND_HINT + LEINWAND_HINT : ABSTAND_HINT}
          value={meter(a.geschlossen)}
          unit="m"
          unter={a.keinePixel != null && `keine Pixel mehr zu sehen ab ${meter(a.keinePixel)} m`}
        />
        <ChoiceField
          label="Fläche"
          value={flaeche}
          options={FLAECHEN}
          onChange={(v) => f.set('flaeche', v)}
        />
        {leinwand ? (
          <FieldBlock
            label="Auflösung"
            hint="Pixel in der Breite des Bildes. Daraus und aus der Breite folgt der Pixelabstand."
            value={pitchText}
          >
            <Segmented
              label="Auflösung"
              value={f.v.aufloesungWahl}
              options={AUFLOESUNGEN}
              onChange={(v) => f.set('aufloesungWahl', v)}
            />
          </FieldBlock>
        ) : (
          <FieldBlock
            label="Modul"
            hint="Pixelabstand und Maße aus dem LED-Wall-Konfigurator. „eigenes“: Pixelabstand von Hand."
            value={eigenesModul ? undefined : pitchText}
          >
            <Segmented
              label="Modul"
              value={f.v.modul}
              options={MODUL_WAHL}
              onChange={waehleModul}
            />
          </FieldBlock>
        )}
        {eigenesModul && (
          <NumField
            label="Pixelabstand"
            unit="mm"
            invalid={a.invalid.includes('pitch')}
            value={f.v.pitch}
            onChange={(v) => f.set('pitch', v)}
          />
        )}
        {eigeneAufloesung && (
          <NumField
            label="Eigene Auflösung"
            unit="px"
            digits
            invalid={a.invalid.includes('aufloesung')}
            value={f.v.aufloesung}
            onChange={(v) => f.set('aufloesung', v)}
          />
        )}
        <NumField
          label={`Breite ${wand}`}
          unit="m"
          invalid={a.invalid.includes('breite')}
          value={f.v.breite}
          onChange={(v) => f.set('breite', v)}
        />
        {/* in ganzer Breite: neben der Beschriftung brach „1,5 m“ am Handy um */}
        <FieldBlock
          label="Faustregel"
          hint={REGEL_HINT}
          value={<span className="font-normal text-muted-foreground">je mm Pixelabstand</span>}
        >
          <Segmented
            label="Faustregel"
            value={f.v.faustregel}
            options={REGELN}
            onChange={(v) => f.set('faustregel', v)}
          />
        </FieldBlock>
        <ReadoutGrid min="8rem">
          <Readout label="Pixel in der Breite" value={fmt(a.pixelBreite, 0)} unit="px" />
          {!leinwand && !eigenesModul && <Readout label="Module" value={fmt(a.module, 1)} />}
        </ReadoutGrid>
      </FoldCard>

      <FoldCard
        id="viewing-distance:schrift"
        title="Schrift"
        summary={schriftSumme}
        desc="Wie groß für den hintersten Platz?"
        hint={SCHRIFT_HINT}
        defaultOpen="nebeneinander"
      >
        {/* die Antwort zuerst, darunter die Felder, darunter die Nebenwerte */}
        <Antwort
          testId="vd-schrift"
          label="Großbuchstaben mindestens"
          value={fmt(s.versal, 0)}
          unit="mm"
          unter={
            s.pixel != null && (
              <>
                {fmt(s.pixel, 0)} Pixel {wand}
                {s.pt != null && (
                  <>
                    {' '}
                    · Folie auf {leinwand ? 'dem ganzen Bild' : 'der ganzen Wand'}:{' '}
                    {/* das ⓘ bleibt an der Zahl, auch wenn die Zeile umbricht */}
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      {fmt(s.pt, 0)} pt
                      <InfoTip text={PT_HINT} label="Erklärung zu PowerPoint" />
                    </span>
                  </>
                )}
              </>
            )
          }
        />
        <NumField
          label="Hinterster Platz"
          unit="m"
          invalid={s.invalid.includes('abstand')}
          value={f.v.abstand}
          onChange={(v) => f.set('abstand', v)}
        />
        <ChoiceField
          label="Lesbar"
          hint={LESBAR_HINT}
          value={lesbar}
          options={LESBAR_WAHL}
          onChange={(v) => f.set('lesbar', v)}
        />
        <Readout
          label={`Schriftgröße auf ${leinwand ? 'dem Bild' : 'der Wand'}`}
          hint={GROESSE_HINT}
          value={fmt(s.schriftPx, 0)}
          unit="px"
        />
        {s.zuWenigPixel && (
          <Alert tone="warning" title="Zu wenige Pixel" icon={STATUS.warning.icon}>
            Ein Großbuchstabe hat hier nur {fmt(s.pixel, 0)} Pixel, sauber wird er ab etwa{' '}
            {MIN_PIXEL}. Größer schreiben oder ein feineres Modul nehmen.
          </Alert>
        )}
      </FoldCard>
    </CalcPage>
  )
}
