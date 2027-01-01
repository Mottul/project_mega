// Curving-Rechner (uS2+): Kreissegment und Vollkreis vor Ort rechnen und ansehen – ein kleines
// Werkzeug nach Muster 2 (docs/PLAN.md), in der App im eigenen Fenster und in der Handy-PWA.
// Eine Karte: im Kopf die Form, oben fest die Antwort, die Draufsicht (am Handy so hoch, wie Platz
// ist) und die Winkel je Modul, darunter die Eingaben und die Liste der baubaren Stichhöhen – wer
// am Handy tippt, sieht über dem Feld, was gebaut wird („→ 0,509 m“, beim Radius „→ ± 2,6 cm“).
// Ab 768 px Breite dieselbe Karte in zwei Spalten. Gerechnet wird in math.ts mit dem Kern des
// LED-Wall-Konfigurators (dieselben Formen), gezeichnet in zeichnung.ts.

import { useId, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import { Alert } from '@renderer/components/ui/alert'
import { Card } from '@renderer/components/ui/card'
import { InfoTip } from '@renderer/components/ui/info-tip'
import { Segmented } from '@renderer/components/ui/segmented'
import { useElementSize } from '@renderer/lib/useElementSize'
import { cn } from '@renderer/lib/utils'
import { CIRCLE_TABLE } from '../led-wall/data'
import { abweichungText, sagInputFor, type ArcFit, type WinkelGruppe } from '../led-wall/math'
import { CalcPage, FieldBlock, NumInput, fmt, parseNum } from '../_calc/ui'
import { useCalcFields, type CalcSpec } from '../_calc/useCalcFields'
import { curving, type CurvingAntwort, type CurvingErgebnis, type Form, type Vorgabe } from './math'
import { zeichnung } from './zeichnung'

const FORMEN: { value: Form; label: string }[] = [
  { value: 'segment', label: 'Segment' },
  { value: 'kreis', label: 'Kreis' }
]
const VORGABEN: { value: Vorgabe; label: string }[] = [
  { value: 'sehne', label: 'Sehne' },
  { value: 'bogen', label: 'Bogenlänge' },
  { value: 'radius', label: 'Radius' }
]

/** Gemerkt (K4): Form, Vorgabe, Breite (Bogenlänge bzw. Sehne), Stichhöhe, Radius, Vollkreis */
const FELDER = {
  form: { vorgabe: 'segment', erlaubt: FORMEN.map((f) => f.value) },
  vorgabe: { vorgabe: 'bogen', erlaubt: VORGABEN.map((v) => v.value) },
  breite: '6',
  stich: '0,5',
  radius: '5',
  // 30° je Modul: zwölf Module wie die 6 m ab Werk
  kreis: { vorgabe: '2', erlaubt: CIRCLE_TABLE.map((_, i) => String(i)) }
} satisfies CalcSpec<string>

const FORM_HINT =
  'Segment: ein Bogen aus Breite und Stichhöhe oder Radius. Kreis: Vollkreis mit gleichem Winkel je Modul.'
// die Form steht ohne eigenes ⓘ im Kopf – ihre Erklärung hier
const CARD_HINT = `Curving für das uS2+: 0,5 m je Modul, Winkel im 2,5°-Raster, höchstens 45° je Modul. Gerechnet wie im LED-Wall-Konfigurator – dieselben Formen; Builder und Squircle gibt es dort. ${FORM_HINT}`
const VORGABE_HINT =
  'Was vorgegeben ist. Sehne: die Breite gerade gemessen – gesucht wird der größte Bogen, der in Sehne × Stichhöhe passt. Bogenlänge: die LED-Fläche entlang der Kurve, also eine feste Zahl von Modulen – zur Stichhöhe gibt es dann nur bestimmte baubare Werte. Radius: Bogenlänge und Radius – gebaut wird die Form, die am wenigsten neben dem Kreis liegt.'
const RADIUS_HINT =
  'Radius des Kreises mit gleicher Bogenlänge und gleichem Gesamtwinkel. Die Winkel liegen im 2,5°-Raster, die größeren mittig: Bei flachen Bögen stehen außen gerade Module (6 m bei 0,25 m Stichhöhe: 3 × 0° · 5 × 2,5° · 4 × 0°) – dort ist die Form kein Kreisbogen und der Radius nur ein Anhalt.'
const KREIS_RADIUS_HINT = 'Radius des Vollkreises: Umfang (Zahl der Module × 0,5 m) ÷ 2π.'
const VORGABE_RADIUS_HINT =
  'Der vorgegebene Radius; daneben, wie weit die Vorderkante der gebauten Form höchstens neben dem Kreis liegt – die Wandmitte auf dem Kreis, die Enden laufen auseinander. „genau“: gleicher Winkel je Modul, ein echter Kreisbogen.'
const RADIUS_FELD_HINT =
  'Radius des Kreises, auf dem die Wand stehen soll. Genau baubar ist er nur mit gleichem Winkel je Modul (2,865 m: 10° je Modul); sonst wird die Form gebaut, die am wenigsten danebenliegt – „→“ zeigt, wie weit. Kleinster Radius 0,637 m (45° je Modul), höchstens ein Halbkreis.'

/**
 * Spalte aus Antwort, Draufsicht und Winkeln: Am Handy füllt die Draufsicht den freien Platz
 * (B70). `--seite-hoehe` (pwa.css) ist die Höhe der Seite unter der Kopfzeile, abgezogen ist
 * alles außerhalb dieser Spalte samt „Zurücksetzen“ (gemessen: 478,5 und 425 px) – so passt
 * weiter alles ohne Scrollen, und auf einem niedrigen Handy bleibt die Zeichnung 96 px hoch.
 * Höchstens 144 px für ein Segment: Dann füllt auch ein Halbkreis die Breite. Ein Kreis bekommt
 * bis 240 px. Die Höhe steht an der Spalte, nicht an der Zeichnung: Bricht die Antwort um, gibt
 * die Zeichnung nach, und die Felder darunter verrutschen nicht. Im Fenster der App gibt es
 * `--seite-hoehe` nicht.
 */
const SPALTE: Record<Form, string> = {
  segment: 'min-h-[min(var(--seite-hoehe,0px)_-_478.5px,274.5px)]',
  kreis: 'min-h-[min(var(--seite-hoehe,0px)_-_425px,370.5px)]'
}

/** Maß mit drei festen Stellen – so stehen die Zahlen der Liste sauber untereinander */
const m3 = (n: number): string =>
  n.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
const m2 = (n: number): string =>
  n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const grad = (n: number): string => `${fmt(n, 1)}°`

function gruppenText(gruppen: WinkelGruppe[]): string {
  return gruppen.map((g) => `${g.anzahl} × ${grad(g.winkel)}`).join(' · ')
}

export function CurvingCalc(): JSX.Element {
  const f = useCalcFields('curving-calc', FELDER)
  // gemerkte Wahl ist geprüft (nur Werte aus FORMEN/VORGABEN)
  const form = f.v.form as Form
  const vorgabe = f.v.vorgabe as Vorgabe
  const radius = parseNum(f.v.radius)
  const r = curving({
    form,
    vorgabe,
    breite: parseNum(f.v.breite),
    stich: parseNum(f.v.stich),
    radius,
    kreis: Number(f.v.kreis)
  })
  const a = r.antwort
  const bogen = vorgabe !== 'sehne'
  const kreisFit = r.kreisFit

  return (
    <CalcPage className="max-w-5xl" onReset={f.changed ? f.reset : undefined}>
      {/* Kopf wie bei SectionCard, nur „uS2+“ in seiner Schreibweise – nicht in Großbuchstaben */}
      <Card className="p-4 sm:p-5">
        {/* Die Form klein im Kopf (F30): So passt „Vorgabe“ mit drei Knöpfen in eine Zeile */}
        <div className="flex items-center gap-2">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Curving · <span className="normal-case">uS2+</span>
          </h2>
          <InfoTip text={CARD_HINT} label="Erklärung zu „Curving · uS2+“" />
          <div className="ml-auto" data-info-name="Form" data-info={FORM_HINT}>
            <Segmented
              label="Form"
              size="sm"
              value={form}
              options={FORMEN}
              onChange={(v) => f.set('form', v)}
            />
          </div>
        </div>
        <div className="mt-4 grid gap-x-6 gap-y-3 md:grid-cols-2">
          {/* Antwort, Draufsicht und Winkel: oben, fest – darunter verrutscht nichts */}
          <div className={cn('flex min-w-0 flex-col gap-3', SPALTE[form])}>
            <Antwort
              a={a}
              vorgabe={
                form === 'segment' && vorgabe === 'radius'
                  ? { radius, abweichung: kreisFit?.abweichung ?? null }
                  : null
              }
            />
            <Draufsicht a={a} />
            <div className="flex min-h-5 flex-wrap items-baseline gap-x-3 text-sm">
              <span className="text-muted-foreground">Winkel je Modul</span>
              <span
                data-testid="curving-winkel"
                className="whitespace-nowrap font-semibold tabular-nums text-primary"
              >
                {a ? gruppenText(a.gruppen) : '–'}
              </span>
            </div>
          </div>

          {/* Unter dem Strich die Eingaben */}
          <div className="min-w-0 space-y-3 border-t border-border pt-3 md:border-t-0 md:pt-0">
            {form === 'segment' ? (
              <>
                <FieldBlock label="Vorgabe" hint={VORGABE_HINT}>
                  <Segmented
                    label="Vorgabe"
                    value={vorgabe}
                    options={VORGABEN}
                    onChange={(v) => f.set('vorgabe', v)}
                  />
                </FieldBlock>
                {/* Die Stichhöhe etwas breiter: Über ihr steht „→ 0,509 m“ neben der Beschriftung,
                    schon mit der Schrift des iPhones zu eng für eine halbe Breite. Die Bogenlänge
                    nie schmaler als ihre Beschriftung (320 px). */}
                <div className="grid grid-cols-[minmax(min-content,2fr)_minmax(0,3fr)] items-end gap-3">
                  <ZahlBlock
                    label={bogen ? 'Bogenlänge' : 'Sehne'}
                    hint={
                      bogen
                        ? 'Breite der LED-Fläche entlang der Kurve, auf ganze Module gerundet (0,5 m je Modul: 6 m sind 12 Module).'
                        : 'Breite gerade gemessen – von einem Ende des Bogens zum anderen.'
                    }
                    value={f.v.breite}
                    onChange={(v) => f.set('breite', v)}
                    invalid={r.invalid.includes('breite')}
                  />
                  {vorgabe === 'radius' ? (
                    <ZahlBlock
                      label="Radius"
                      hint={RADIUS_FELD_HINT}
                      wert={kreisFit ? `→ ${abweichungText(kreisFit.abweichung)}` : undefined}
                      value={f.v.radius}
                      onChange={(v) => f.set('radius', v)}
                      invalid={r.invalid.includes('radius')}
                    />
                  ) : (
                    <ZahlBlock
                      label={bogen ? 'Stichhöhe' : 'Stichhöhe max.'}
                      hint={
                        bogen
                          ? 'Wie tief der Bogen werden soll – von der Sehne zur Bogenmitte. Gebaut wird die baubare Stichhöhe, die am nächsten liegt („→“).'
                          : 'Wie tief der Bogen höchstens werden darf – von der Sehne zur Bogenmitte. Gesucht wird der größte Bogen: die meisten Module, dann der größte Winkel.'
                      }
                      wert={bogen ? gebaut(r) : undefined}
                      value={f.v.stich}
                      onChange={(v) => f.set('stich', v)}
                      invalid={r.invalid.includes('stich')}
                    />
                  )}
                </div>
                {/* Beim Radius keine Liste – er legt die Form fest; hier steht der Grenzfall */}
                {r.hinweis && (
                  // rot, wenn nichts gebaut wird (Radius zu klein), sonst gelb: gebaut wird der Rand
                  <Alert tone={a ? 'warning' : 'danger'} className="[text-wrap:pretty]">
                    {r.hinweis}
                  </Alert>
                )}
                {r.liste && (
                  <StichListe
                    fit={r.liste}
                    onPick={(i) => r.liste && f.set('stich', sagInputFor(r.liste.options, i))}
                  />
                )}
              </>
            ) : (
              <KreisListe gewaehlt={Number(f.v.kreis)} onPick={(i) => f.set('kreis', String(i))} />
            )}
          </div>
        </div>
      </Card>
    </CalcPage>
  )
}

/** „→ 0,509 m“ über der Stichhöhe: was gebaut wird; am Rand der Liste mit „tiefste“/„flachste“ */
function gebaut(r: CurvingErgebnis): string | undefined {
  const a = r.antwort
  if (a?.form !== 'segment') return undefined
  return `→ ${m3(a.stich)} m${r.rand ? ` · ${r.rand}` : ''}`
}

/**
 * Die Antwort: Module und Gesamtwinkel groß, rechts der Radius; darunter drei Werte. Bei der
 * Vorgabe Radius steht dort der vorgegebene Radius und darunter, wie weit die Form danebenliegt –
 * in einer eigenen Zeile: Neben dem Radius bräche „12 Module · 180°  R 1,5 m ± 45,3 cm“ am Handy
 * um, und die Felder darunter rutschten beim Tippen.
 */
function Antwort({
  a,
  vorgabe
}: {
  a: CurvingAntwort | null
  vorgabe: { radius: number | null; abweichung: number | null } | null
}): JSX.Element {
  const flaeche = a ? `${m2(a.flaecheB)} × ${m2(a.flaecheT)} m` : '–'
  const werte: [string, string][] =
    a?.form === 'kreis'
      ? [
          ['Durchmesser', `${m3(a.durchmesser)} m`],
          ['Umfang', `${fmt(a.umfang, 1)} m`],
          ['Fläche B × T', flaeche]
        ]
      : [
          ['Sehne', a ? `${m3(a.sehne)} m` : '–'],
          ['Stichhöhe', a ? `${m3(a.stich)} m` : '–'],
          ['Fläche B × T', flaeche]
        ]
  const kopf = !a
    ? '–'
    : a.form === 'kreis'
      ? `${a.mods} Module · je ${grad(a.jeModul)}`
      : `${a.mods} Module · ${grad(a.totalDeg)}`
  return (
    <div
      data-testid="curving-antwort"
      className="rounded-md border border-primary/35 bg-primary/[0.09] px-3 py-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span
          data-testid="curving-module"
          className="text-xl font-bold tabular-nums tracking-tight text-primary"
        >
          {kopf}
        </span>
        <span className="inline-flex items-center gap-1.5 text-primary">
          <span className="flex flex-col items-end">
            <span data-testid="curving-radius" className="text-xl font-bold tabular-nums">
              R {a ? (vorgabe?.radius != null ? fmt(vorgabe.radius, 3) : m3(a.r)) : '–'}
              {a && <span className="ml-1 text-xs font-normal text-primary/70">m</span>}
            </span>
            {vorgabe && (
              <span
                data-testid="curving-abweichung"
                className="whitespace-nowrap text-xs font-semibold tabular-nums"
              >
                {a && vorgabe.abweichung != null ? abweichungText(vorgabe.abweichung) : '–'}
              </span>
            )}
          </span>
          <InfoTip
            text={
              a?.form === 'kreis' ? KREIS_RADIUS_HINT : vorgabe ? VORGABE_RADIUS_HINT : RADIUS_HINT
            }
            label="Erklärung zum Radius"
          />
        </span>
      </div>
      {/* nebeneinander, so breit wie ihr Text – in gleichen Dritteln brach „5,89 × 0,58 m“ mit
          etwas breiterer Schrift (macOS, iPhone) um; erst bei 320 px rückt ein Wert in die
          nächste Zeile */}
      <dl className="mt-1 flex flex-wrap justify-between gap-x-3 gap-y-1">
        {werte.map(([label, wert]) => (
          <div key={label}>
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="whitespace-nowrap text-sm font-semibold tabular-nums" data-wert={label}>
              {wert}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * Draufsicht wie im Konfigurator (Sehne und Stichhöhe): mindestens 96 px hoch, sonst die übrige
 * Höhe der Spalte – nie nach der Form, darunter verrutscht nichts. Die Zeichnung liegt absolut im
 * Rahmen: Sie bestimmt seine Höhe nicht mit (sonst schaukelten Rahmen und Zeichnung sich hoch).
 * Passen die Winkel nicht einzeln, stehen sie je Gruppe da oder gar nicht – sie stehen ohnehin in
 * der Zeile darunter (B29).
 */
function Draufsicht({ a }: { a: CurvingAntwort | null }): JSX.Element {
  const [ref, size] = useElementSize<HTMLDivElement>()
  const svg = a && size.width > 0 && size.height > 0 ? zeichnung(a, size.width, size.height) : ''
  return (
    <div ref={ref} data-testid="curving-draufsicht" className="relative min-h-24 flex-1">
      <div
        className="absolute inset-0 flex items-center justify-center"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  )
}

/**
 * Zahlenfeld unter seiner Beschriftung, rechts daneben ein Wert („→ 0,509 m“) – wie `FieldBlock`,
 * nur darf der Wert in eine eigene Zeile rücken: „→ 1,910 m · tiefste“ passt am Handy nicht
 * neben „Stichhöhe“ und läge sonst über der Beschriftung.
 */
function ZahlBlock({
  label,
  hint,
  wert,
  value,
  onChange,
  invalid
}: {
  label: string
  hint: string
  wert?: string
  value: string
  onChange: (v: string) => void
  invalid: boolean
}): JSX.Element {
  const id = useId()
  return (
    <div className="space-y-1">
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-2">
        <span className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
          <label htmlFor={id}>{label}</label>
          <InfoTip text={hint} label={`Erklärung zu „${label}“`} />
        </span>
        {wert && (
          <span
            data-testid="curving-gebaut"
            className="ml-auto whitespace-nowrap text-xs font-medium tabular-nums text-primary"
          >
            {wert}
          </span>
        )}
      </div>
      <div className="relative">
        <NumInput id={id} unit="m" value={value} onChange={onChange} invalid={invalid} />
      </div>
    </div>
  )
}

/** Zeile einer Liste: höher für den Finger */
const ZEILE = 'py-1 [@media(pointer:coarse)]:py-1.5'
/**
 * Zeile der Vollkreise: 1 px niedriger für den Finger (27 statt 28 px). Mit „Kreis“ weicht die
 * Form vom Beispielwert ab, unter der Karte steht dann „Zurücksetzen“ – am Handy war die Seite
 * damit 660 px hoch, Platz sind 657 (B36). Acht Zeilen geben 8 px, sichtbar ist der eine nicht.
 */
const KREIS_ZEILE = 'py-1 [@media(pointer:coarse)]:py-[5.5px]'
const STICH_RASTER = 'grid grid-cols-[0.5rem_1fr_1fr_1fr_2.75rem] items-center gap-x-2 px-2'

/** Punkt einer Zeile: gefüllt, wenn gewählt */
function Punkt({ an }: { an: boolean }): JSX.Element {
  return <span className={cn('size-2 rounded-full', an ? 'bg-primary' : 'ring-1 ring-border')} />
}

/** Rahmen einer Liste, die in sich scrollt – die Seite nicht */
function ListBox({
  boxRef,
  className,
  children
}: {
  boxRef?: Ref<HTMLDivElement>
  className?: string
  children: ReactNode
}): JSX.Element {
  return (
    <div
      ref={boxRef}
      className={cn(
        'relative overflow-y-auto rounded-md border border-border bg-background',
        className
      )}
    >
      {children}
    </div>
  )
}

/**
 * Alle baubaren Stichhöhen der Bogenlänge, flachste zuerst (wie im Konfigurator); die gewählte
 * ist markiert, ein Tipp übernimmt eine Zeile. Beim Öffnen steht die markierte Zeile in der
 * Mitte, und sie rückt ins Bild, wenn eine Eingabe eine Zeile außerhalb wählt – sonst bleibt
 * die Liste, wo man sie hingescrollt hat. Gut drei Zeilen am Handy, acht im breiten Fenster.
 */
function StichListe({
  fit,
  onPick
}: {
  fit: ArcFit
  onPick: (index: number) => void
}): JSX.Element {
  const listRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const rowsRef = useRef<HTMLDivElement>(null)
  const centered = useRef(false)
  const mods = fit.options[0].mods
  useLayoutEffect(() => {
    const list = listRef.current
    const row = fit.index >= 0 ? rowsRef.current?.children[fit.index] : undefined
    if (!list || !(row instanceof HTMLElement) || !list.clientHeight) return
    const head = headRef.current?.offsetHeight ?? 0
    const visible =
      row.offsetTop >= list.scrollTop + head &&
      row.offsetTop + row.offsetHeight <= list.scrollTop + list.clientHeight
    if (!centered.current || !visible) {
      list.scrollTop = row.offsetTop - head - (list.clientHeight - head - row.offsetHeight) / 2
    }
    centered.current = true
  }, [fit.index, mods])
  return (
    <FieldBlock
      label="Baubare Stichhöhen"
      hint={`Alle Stichhöhen, die ${mods} Module im 2,5°-Raster bauen (höchstens 45° je Modul, bis zum Halbkreis) – gemessen an der gebauten Form, nicht am Idealkreis. Ein Tipp auf eine Zeile übernimmt ihre Stichhöhe.`}
      value={
        <span className="text-xs font-normal text-muted-foreground">
          {mods} Module · {fit.options.length} Formen
        </span>
      }
    >
      {/* 11,5 px niedriger, seit die Form im Kopf steht (F30): Der Kopf wuchs am Handy um so viel */}
      <ListBox boxRef={listRef} className="h-[7.34375rem] md:h-[13.5rem]">
        <div
          ref={headRef}
          aria-hidden
          className={cn(
            STICH_RASTER,
            'sticky top-0 z-10 bg-muted py-1 text-right text-[11px] text-muted-foreground'
          )}
        >
          <span />
          <span>Stichhöhe</span>
          <span>Sehne</span>
          <span>Radius</span>
          <span>Winkel</span>
        </div>
        <div ref={rowsRef} role="radiogroup" aria-label="Baubare Stichhöhen">
          {fit.options.map((o, i) => {
            const on = i === fit.index
            return (
              <button
                key={o.totalDeg}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`Stichhöhe ${m3(o.sa)} m, Sehne ${m3(o.ca)} m, Radius ${m3(o.r)} m, ${grad(o.totalDeg)}`}
                onClick={() => onPick(i)}
                className={cn(
                  STICH_RASTER,
                  ZEILE,
                  'w-full text-right text-xs tabular-nums transition-colors',
                  on ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted/50'
                )}
              >
                <Punkt an={on} />
                <span>{m3(o.sa)} m</span>
                <span>{m3(o.ca)} m</span>
                <span>{m3(o.r)} m</span>
                <span>{grad(o.totalDeg)}</span>
              </button>
            )
          })}
        </div>
      </ListBox>
    </FieldBlock>
  )
}

/** Die acht Vollkreise statt der Felder, alle ohne Scrollen */
function KreisListe({
  gewaehlt,
  onPick
}: {
  gewaehlt: number
  onPick: (index: number) => void
}): JSX.Element {
  const sel = Math.max(0, Math.min(gewaehlt, CIRCLE_TABLE.length - 1))
  return (
    <FieldBlock
      label="Vollkreis"
      hint="Vollkreise mit gleichem Winkel je Modul (0,5 m Modulbreite)."
      value={
        <span className="text-xs font-normal text-muted-foreground">
          {CIRCLE_TABLE.length} Größen
        </span>
      }
    >
      {/* ohne eigene Höhe: Seit die Form im Kopf steht, passen alle acht am Handy */}
      <ListBox>
        <div role="radiogroup" aria-label="Vollkreis">
          {CIRCLE_TABLE.map((c, i) => {
            const on = i === sel
            return (
              <button
                key={c.angle}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onPick(i)}
                className={cn(
                  'grid w-full grid-cols-[0.5rem_1fr_1fr_auto] items-center gap-x-3 px-2 text-left text-xs tabular-nums transition-colors',
                  KREIS_ZEILE,
                  on ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted/50'
                )}
              >
                <Punkt an={on} />
                <span>{grad(c.angle)} je Modul</span>
                <span className="text-muted-foreground">{c.mods} Module</span>
                <span className="text-right">R {m3(c.r)} m</span>
              </button>
            )
          })}
        </div>
      </ListBox>
    </FieldBlock>
  )
}
