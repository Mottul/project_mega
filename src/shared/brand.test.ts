import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { APP_ID } from './brand'

describe('Marken-Angaben', () => {
  it('die Kennung bei Windows gleicht der appId des Installers', () => {
    // Weichen sie ab, landen die Fenster der App nicht auf dem angehefteten Knopf der Taskleiste
    const yml = readFileSync(
      fileURLToPath(new URL('../../electron-builder.yml', import.meta.url)),
      'utf8'
    )
    expect(yml.match(/^appId:\s*(\S+)\s*$/m)?.[1]).toBe(APP_ID)
  })
})
