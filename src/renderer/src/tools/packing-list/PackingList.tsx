// Packliste: editierbare Positionen (Menge/Einheit/Notiz/Kategorie), abhakbar,
// gruppiert nach frei anlegbaren Kategorien. Befüllbar aus der LED-Wall-
// Konfiguration, Drucken und PDF. Werkzeug-Muster:
//   Leiste „Projekt“   Vorlagen (gespeicherte Listen), Drucken / PDF, JSON sichern/laden, aus der
//                      LED-Wall übernehmen
//   Schublade          Projektname
//   Arbeitsfläche      die Kategorien mit ihren Positionen

import { useMemo, useState } from 'react'
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FolderPlus,
  LayoutGrid,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X
} from 'lucide-react'
import {
  BarDivider,
  PanelGroup,
  PanelSection,
  ToolBar,
  ToolShell
} from '@renderer/components/ToolShell'
import { VorlagenMenu } from '@renderer/components/VorlagenMenu'
import { Button } from '@renderer/components/ui/button'
import { Card } from '@renderer/components/ui/card'
import { PrintButton, PrintDialog } from '@renderer/components/PrintDialog'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Field } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'
import { Select } from '@renderer/components/ui/select'
import { api } from '@renderer/lib/api'
import { ohneDoppelklick } from '@renderer/lib/doppelklick'
import { cn } from '@renderer/lib/utils'
import { deriveFromLedWall } from './derive'
import { parse, serialize } from './io'
import { packingDateiname, packingHtml } from './printHtml'
import { BLOCK_FARBEN, usePacking, type PackItem } from './store'
import { toolPageClass } from '@renderer/lib/toolPage'
import { useDraft } from '@renderer/lib/useDraft'
import { flag, usePersistentState } from '@renderer/lib/usePersistentState'

/** Dateiname-tauglicher Slug aus dem Projektnamen. */
const slug = (s: string): string =>
  s
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'packliste'

export function PackingList(): JSX.Element {
  const s = usePacking()
  // Druck-Vorliebe, keine Listendaten: gilt für jede Packliste auf diesem Rechner
  const [zusammen, setZusammen] = usePersistentState('packing:bloeckeZusammen', false, flag)
  const [druck, setDruck] = useState(false)

  // Gruppen in Kategorie-Reihenfolge; unbekannte Kategorien (Altdaten) hinten anhängen.
  const groups = useMemo(() => {
    const byCat = new Map<string, PackItem[]>()
    for (const it of s.items) {
      const arr = byCat.get(it.category) ?? []
      arr.push(it)
      byCat.set(it.category, arr)
    }
    const order = [...s.categories]
    for (const c of byCat.keys()) if (!order.includes(c)) order.push(c)
    return order.map((cat) => [cat, byCat.get(cat) ?? []] as const)
  }, [s.items, s.categories])

  const openCount = s.items.filter((i) => !i.checked).length

  // Rückfrage, bevor die aktuelle Liste durch Laden/Import überschrieben wird.
  async function confirmReplace(): Promise<boolean> {
    if (s.items.length === 0) return true
    return api.confirm({
      message: 'Aktuelle Liste ersetzen?',
      detail:
        'Die angezeigte Packliste wird überschrieben. Nicht gespeicherte Änderungen gehen verloren.',
      confirmLabel: 'Ersetzen',
      danger: true
    })
  }
  // Gespeicherte Listen heißen im Store weiter „Jobs“ (saved), in der Oberfläche Vorlagen
  async function loadJob(id: string): Promise<void> {
    if (await confirmReplace()) usePacking.getState().loadJob(id)
  }
  async function exportJson(): Promise<void> {
    const text = serialize({
      projectName: s.projectName,
      categories: s.categories,
      items: s.items,
      colors: s.colors
    })
    await api.util.saveText(text, `${slug(s.projectName)}.json`)
  }
  async function importJson(): Promise<void> {
    const text = await api.util.openText()
    if (text == null) return
    const snap = parse(text)
    if (!snap) {
      await api.notify({
        message: 'Import fehlgeschlagen',
        detail: 'Die Datei ist keine gültige Packlisten-JSON.',
        kind: 'error'
      })
      return
    }
    if (await confirmReplace()) s.replaceAll(snap)
  }

  const name = s.projectName.trim()

  return (
    <ToolShell
      id="packing-list"
      bar={
        <ToolBar
          label="Projekt"
          kind="job"
          statusKuerzt
          status={
            // Gekürzt wird nur der Name, nie die Zahl der offenen Positionen
            <span className="flex min-w-0">
              {name ? (
                <span className="truncate font-medium" title={name}>
                  {name}
                </span>
              ) : (
                <span className="truncate text-muted-foreground">ohne Projektnamen</span>
              )}
              <span className="shrink-0 whitespace-pre text-muted-foreground">
                {` · ${openCount} von ${s.items.length} offen`}
              </span>
            </span>
          }
        >
          <VorlagenMenu
            vorlagen={s.saved.map((j) => ({
              id: j.id,
              name: j.name,
              info: `${j.items.length} Pos.`,
              title: `gespeichert ${new Date(j.savedAt).toLocaleString('de-AT', {
                dateStyle: 'short',
                timeStyle: 'short'
              })}`
            }))}
            onLaden={(id) => void loadJob(id)}
            onLoeschen={(id) => usePacking.getState().deleteJob(id)}
            ladenTitle="ersetzt die aktuelle Packliste"
            speichern={{
              label: 'Aktuelle Liste speichern',
              vorschlag: name || 'Packliste',
              disabled: s.items.length === 0,
              onSpeichern: (n) => usePacking.getState().saveJob(n)
            }}
          />
          <BarDivider />
          <PrintButton disabled={s.items.length === 0} onClick={() => setDruck(true)} />
          {druck && (
            <PrintDialog
              titel="Packliste drucken"
              auftrag={{
                html: packingHtml(s.projectName, s.items, {
                  categories: s.categories,
                  colors: s.colors,
                  bloeckeZusammen: zusammen,
                  datum: new Date().toLocaleDateString('de-AT')
                }),
                name: packingDateiname(s.projectName)
              }}
              onClose={() => setDruck(false)}
              optionen={
                <Checkbox
                  checked={zusammen}
                  onChange={setZusammen}
                  label="Blöcke nicht über Seiten teilen"
                  hint="Ein Block, der nicht mehr ganz auf die Seite passt, beginnt auf der nächsten. Ein Block, der länger als eine Seite ist, bricht trotzdem um. Aus: alles fortlaufend – nur der Titel bleibt bei seiner Tabelle."
                />
              }
            />
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={s.items.length === 0}
            onClick={() => void exportJson()}
            title="Als JSON-Datei sichern oder weitergeben"
          >
            <Download className="size-4" /> JSON
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void importJson()}
            title="Packliste aus einer JSON-Datei laden (ersetzt die aktuelle)"
          >
            <Upload className="size-4" /> Import
          </Button>
          <BarDivider />
          <Button
            variant="outline"
            size="sm"
            onClick={() => s.mergeItems(deriveFromLedWall())}
            title="Module, Standfüße, Ballast und Kabel aus dem LED-Wall-Konfigurator ergänzen"
          >
            <LayoutGrid className="size-4" /> Aus LED-Wall übernehmen
          </Button>
        </ToolBar>
      }
      aside={
        <>
          <PanelGroup name="Inhalt">
            <PanelSection
              id="project"
              title="Projekt"
              icon={Briefcase}
              summary={name || 'ohne Namen'}
            >
              <Field
                label="Projektname"
                hint="Steht auf der PDF und ist der Vorschlag für den Namen einer Vorlage."
              >
                <Input
                  placeholder="Projektname"
                  value={s.projectName}
                  onChange={(e) => s.set({ projectName: e.target.value })}
                />
              </Field>
            </PanelSection>
          </PanelGroup>
        </>
      }
      main={
        <div className={toolPageClass('full')}>
          {/* Masonry (CSS-Spalten): Kategorien fließen und füllen die Höhe aus, statt
              dass die kürzere Spalte Platz bis zur nächsten Reihe verschenkt. */}
          <div className="gap-4 xl:columns-2 2xl:columns-3">
            {groups.map(([cat, items]) => {
              const catIndex = s.categories.indexOf(cat)
              const farbe = s.colors[cat]
              return (
                <Card
                  key={cat}
                  className="mb-4 break-inside-avoid overflow-hidden"
                  // Farbe des Blocks ist Nutzer-Wahl (Daten), kein Theme-Token
                  style={farbe ? { borderLeft: `4px solid ${farbe}` } : undefined}
                  data-testid="pack-block"
                >
                  <div
                    className="flex items-center gap-1.5 border-b border-border bg-muted/30 px-3 py-2"
                    style={farbe ? { backgroundColor: `${farbe}1f` } : undefined}
                  >
                    <ReorderCtl
                      canUp={catIndex > 0}
                      canDown={catIndex >= 0 && catIndex < s.categories.length - 1}
                      onUp={() => s.moveCategory(cat, -1)}
                      onDown={() => s.moveCategory(cat, 1)}
                      title="Kategorie verschieben"
                    />
                    <FarbWahl farbe={farbe} name={cat} onChange={(f) => s.setColor(cat, f)} />
                    {/* nimmt den freien Platz – ein langer Titel wird erst knapp vor den Knöpfen gekürzt */}
                    <CategoryName
                      value={cat}
                      onCommit={(v) => s.renameCategory(cat, v)}
                      className="h-7 min-w-0 flex-1 text-xs font-bold uppercase tracking-wide text-primary"
                    />
                    <span className="text-xs text-muted-foreground">{items.length}</span>
                    <Button variant="ghost" size="sm" onClick={() => s.addItem(cat)}>
                      <Plus className="size-4" /> Position
                    </Button>
                    {s.categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => ohneDoppelklick(() => s.removeCategory(cat))}
                        className="shrink-0 text-muted-foreground hover:text-danger"
                        title="Kategorie löschen (Positionen wandern in die erste Kategorie)"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-border">
                    {items.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-muted-foreground">Keine Positionen.</p>
                    ) : (
                      items.map((it, idx) => (
                        <Row
                          key={it.id}
                          item={it}
                          categories={s.categories}
                          canUp={idx > 0}
                          canDown={idx < items.length - 1}
                        />
                      ))
                    )}
                  </div>
                </Card>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => s.addItem()}>
              <Plus className="size-4" /> Position
            </Button>
            <Button variant="outline" size="sm" onClick={() => s.addCategory()}>
              <FolderPlus className="size-4" /> Kategorie
            </Button>
            <div className="flex-1" />
            <Button
              variant="ghost"
              size="sm"
              disabled={s.items.every((i) => !i.checked)}
              onClick={() => s.clearChecked()}
            >
              <Check className="size-4" /> Abgehakte entfernen
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={s.items.length === 0}
              onClick={() => s.reset()}
            >
              <RotateCcw className="size-4" /> Leeren
            </Button>
          </div>
        </div>
      }
    />
  )
}

/** Kompaktes Hoch/Runter zum Verschieben (Kategorie bzw. Position). */
function ReorderCtl({
  canUp,
  canDown,
  onUp,
  onDown,
  title
}: {
  canUp: boolean
  canDown: boolean
  onUp: () => void
  onDown: () => void
  title: string
}): JSX.Element {
  const btn =
    'flex h-3.5 w-4 items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:opacity-25 disabled:hover:text-muted-foreground'
  return (
    <div className="flex shrink-0 flex-col" title={title}>
      <button type="button" onClick={onUp} disabled={!canUp} className={btn} aria-label="nach oben">
        <ChevronUp className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={onDown}
        disabled={!canDown}
        className={btn}
        aria-label="nach unten"
      >
        <ChevronDown className="size-3.5" />
      </button>
    </div>
  )
}

/** Kategoriename mit lokalem Puffer – Umbenennen erst beim Verlassen/Enter
 *  (sonst würde der Gruppen-Key bei jedem Tastendruck wechseln). */
/** Farbe eines Blocks: Tupfen zeigt die Farbe, Klick öffnet die Auswahl (oder „keine“) */
function FarbWahl({
  farbe,
  name,
  onChange
}: {
  farbe: string | undefined
  name: string
  onChange: (f: string) => void
}): JSX.Element {
  const [offen, setOffen] = useState(false)
  const waehle = (f: string): void => {
    onChange(f)
    setOffen(false)
  }
  return (
    <span className="relative shrink-0">
      <button
        type="button"
        aria-label={`Farbe für „${name}“`}
        aria-expanded={offen}
        title="Farbe des Blocks"
        onClick={() => setOffen((v) => !v)}
        className={cn(
          'block size-4 rounded-full border',
          farbe ? 'border-transparent' : 'border-dashed border-muted-foreground'
        )}
        style={farbe ? { backgroundColor: farbe } : undefined}
      />
      {offen && (
        <>
          {/* Klick daneben schließt */}
          <button
            type="button"
            aria-label="Farbauswahl schließen"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOffen(false)}
          />
          <span
            role="listbox"
            aria-label="Farben"
            className="absolute left-0 top-6 z-20 flex gap-1 rounded-md border border-border bg-card p-1.5 shadow-lg"
          >
            {BLOCK_FARBEN.map((f) => (
              <button
                key={f}
                type="button"
                role="option"
                aria-selected={f === farbe}
                aria-label={`Farbe ${f}`}
                onClick={() => waehle(f)}
                className={cn(
                  'size-5 rounded-full',
                  f === farbe && 'ring-2 ring-foreground ring-offset-1 ring-offset-card'
                )}
                style={{ backgroundColor: f }}
              />
            ))}
            <button
              type="button"
              role="option"
              aria-selected={!farbe}
              onClick={() => waehle('')}
              className="ml-1 rounded px-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              keine
            </button>
          </span>
        </>
      )}
    </span>
  )
}

function CategoryName({
  value,
  onCommit,
  className
}: {
  value: string
  onCommit: (v: string) => void
  className?: string
}): JSX.Element {
  const { ref, text, setText } = useDraft(value)
  const commit = (): void => {
    if (text.trim() && text.trim() !== value) onCommit(text.trim())
    else setText(value)
  }
  return (
    <Input
      ref={ref}
      value={text}
      aria-label="Name des Blocks"
      title={text}
      className={className}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
    />
  )
}

function Row({
  item,
  categories,
  canUp,
  canDown
}: {
  item: PackItem
  categories: string[]
  canUp: boolean
  canDown: boolean
}): JSX.Element {
  const s = usePacking()
  const up = (patch: Partial<PackItem>): void => s.updateItem(item.id, patch)
  return (
    <div className={`px-3 py-2 ${item.checked ? 'opacity-50' : ''}`}>
      {/* Zeile 1: Verschieben · Haken · Position (groß) · Menge · Einheit · Entfernen */}
      <div className="flex items-center gap-2">
        <ReorderCtl
          canUp={canUp}
          canDown={canDown}
          onUp={() => s.moveItem(item.id, -1)}
          onDown={() => s.moveItem(item.id, 1)}
          title="Position verschieben"
        />
        <input
          type="checkbox"
          checked={item.checked}
          onChange={(e) => up({ checked: e.target.checked })}
          className="size-4 shrink-0 accent-primary"
        />
        <Input
          value={item.name}
          placeholder="Position"
          onChange={(e) => up({ name: e.target.value })}
          className={`h-8 min-w-0 flex-1 ${item.checked ? 'line-through' : ''}`}
        />
        <Input
          type="number"
          value={item.qty}
          min={0}
          onChange={(e) => up({ qty: Math.max(0, Number(e.target.value) || 0) })}
          className="h-8 w-16 shrink-0 text-right"
          title="Menge"
        />
        <Input
          value={item.unit}
          onChange={(e) => up({ unit: e.target.value })}
          className="h-8 w-16 shrink-0"
          title="Einheit"
        />
        <button
          type="button"
          onClick={() => ohneDoppelklick(() => s.removeItem(item.id))}
          className="shrink-0 text-muted-foreground hover:text-danger"
          title="Entfernen"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      {/* Zeile 2: Kategorie (kompakt) · Notiz – Einzug unter das Namensfeld */}
      <div className="mt-1.5 flex items-center gap-2 pl-12">
        <Select
          size="xs"
          value={item.category}
          onChange={(e) => up({ category: e.target.value })}
          className="w-40 shrink-0"
          title="Kategorie wechseln"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
          {!categories.includes(item.category) && (
            <option value={item.category}>{item.category}</option>
          )}
        </Select>
        <Input
          value={item.note}
          placeholder="Notiz"
          onChange={(e) => up({ note: e.target.value })}
          className="h-7 min-w-0 flex-1 text-xs"
        />
      </div>
    </div>
  )
}
