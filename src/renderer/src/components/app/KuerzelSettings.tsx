// Bereich „Tastenkürzel“ im Einstellungs-Dialog (B20): alle Kürzel, geordnet nach App und Werkzeug.
// In Spalten statt im Raster der übrigen Bereiche: Die Gruppen sind verschieden lang, im Raster
// blieben Löcher, und bei 1024 × 600 müsste man scrollen.

import { KuerzelListe } from '@renderer/components/KuerzelListe'
import { KUERZEL } from '@renderer/lib/kuerzel'
import { findTool } from '@renderer/tools/registry'

const TITEL: Record<string, string> = { app: 'Überall', projektdatei: 'Projektdateien' }

export function KuerzelSettings(): JSX.Element {
  return (
    <div className="columns-1 gap-6 md:col-span-2 md:columns-2">
      {KUERZEL.map((g) => (
        <section key={g.id} className="break-inside-avoid pb-2">
          <h3 className="mb-1 flex items-baseline gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
            {TITEL[g.id] ?? findTool(g.id)?.name}
            {g.wo && (
              <span className="min-w-0 truncate font-normal normal-case tracking-normal text-muted-foreground">
                {g.wo}
              </span>
            )}
          </h3>
          {/* überall gleich breit: Die Wirkungen stehen so in einer Flucht */}
          <KuerzelListe eintraege={g.eintraege} className="grid-cols-[7rem_1fr] gap-y-0.5" />
        </section>
      ))}
    </div>
  )
}
