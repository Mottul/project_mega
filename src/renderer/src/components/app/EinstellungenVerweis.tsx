// Eine Einstellung der ganzen App, die ein Werkzeug betrifft, in seiner Schublade nur angezeigt
// (B35, Schritt 3): Der Encoder gilt seit dem für Player-Import, Video-Konverter und
// Video-Generator gemeinsam und wird im Dialog „Programme“ gewählt. Hier steht, was gilt, und
// „Ändern …“ führt hin – sonst suchte man ihn dort, wo er früher war.

import { Button } from '@renderer/components/ui/button'
import { Field } from '@renderer/components/ui/field'
import { oeffneEinstellungen, type EinstellungenReiter } from './einstellungenOeffnen'

export function EinstellungenVerweis({
  label,
  hint,
  wert,
  reiter = 'programme'
}: {
  label: string
  hint: string
  /** was gerade gilt, z. B. „h264_nvenc (GPU)“ */
  wert: string
  reiter?: EinstellungenReiter
}): JSX.Element {
  return (
    <Field group label={label} hint={hint}>
      <div className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground" title={wert}>
          {wert}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 px-2"
          title="In den Einstellungen der ganzen App ändern (Mottulbox ▾ › Programme)"
          onClick={() => oeffneEinstellungen(reiter)}
        >
          Ändern …
        </Button>
      </div>
    </Field>
  )
}
