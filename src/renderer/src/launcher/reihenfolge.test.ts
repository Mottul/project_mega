import { describe, expect, it } from 'vitest'
import { CATEGORY_LABELS } from '@renderer/tools/types'
import { tools } from '@renderer/tools/registry'
import { CATEGORY_ORDER, inAnzeigeFolge } from './reihenfolge'
import { matches } from './suche'

const ids = (favoriten: string[]): string[] => inAnzeigeFolge(tools, favoriten).map((t) => t.id)

describe('Reihenfolge wie am Startbildschirm (B2)', () => {
  it('kennt jede Kategorie, kein Werkzeug fehlt', () => {
    expect([...CATEGORY_ORDER].sort()).toEqual(Object.keys(CATEGORY_LABELS).sort())
    expect(ids([]).sort()).toEqual(tools.map((t) => t.id).sort())
  })

  it('Favoriten zuerst, in ihrer Reihenfolge und nur einmal', () => {
    const folge = ids(['rta', 'gibt-es-nicht', 'stage-timer'])
    expect(folge.slice(0, 2)).toEqual(['rta', 'stage-timer'])
    expect(folge).toHaveLength(tools.length)
  })

  it('danach die Kategorien von oben nach unten', () => {
    const raenge = inAnzeigeFolge(tools, []).map((t) => CATEGORY_ORDER.indexOf(t.category))
    expect(raenge).toEqual([...raenge].sort((a, b) => a - b))
  })

  it('„timer“ trifft zuerst den Stage-Timer', () => {
    const treffer = inAnzeigeFolge(tools, []).filter((t) => matches(t, 'timer'))
    expect(treffer[0].id).toBe('stage-timer')
  })
})
