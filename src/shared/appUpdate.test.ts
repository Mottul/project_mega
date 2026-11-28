import { describe, expect, it } from 'vitest'
import pkg from '../../package.json'
import {
  datumLang,
  GITHUB_BASE,
  hatNeues,
  isNewer,
  isVersionText,
  latestUrl,
  neuigkeitenUrl,
  neuigkeitFuer,
  parseVersion,
  readNeuigkeiten,
  releasePageUrl,
  tagFromLatestUrl,
  type AppNeuigkeit
} from './appUpdate'
import NEUIGKEITEN_JSON from './neuigkeiten.json'

/** Gibt es den Tag im Kalender (kein 31.11.)? */
function echterTag(datum: string): boolean {
  const [j, m, t] = datum.split('-').map(Number)
  const d = new Date(Date.UTC(j, m - 1, t))
  return d.getUTCFullYear() === j && d.getUTCMonth() === m - 1 && d.getUTCDate() === t
}

describe('Versionen vergleichen', () => {
  it('liest Versionen mit und ohne „v“, Vorabversionen, sonst nichts', () => {
    expect(parseVersion('0.2.0')).toEqual({ teile: [0, 2, 0], vorab: null })
    expect(parseVersion('v1.10.3')).toEqual({ teile: [1, 10, 3], vorab: null })
    expect(parseVersion('1.0.0-beta.1')).toEqual({ teile: [1, 0, 0], vorab: 'beta.1' })
    for (const bad of ['', '1.0', '1.0.0.0', 'v', 'latest', '1.0.0+abc', '01x.2.3', '1.2.3 4']) {
      expect(parseVersion(bad), bad).toBeNull()
    }
  })

  it('vergleicht Zahl für Zahl; eine Vorabversion ist älter als dieselbe ohne', () => {
    expect(isNewer('0.2.0', '0.1.0')).toBe(true)
    expect(isNewer('v0.2.0', '0.1.0')).toBe(true)
    expect(isNewer('0.10.0', '0.9.9')).toBe(true)
    expect(isNewer('1.0.0', '0.99.99')).toBe(true)
    expect(isNewer('0.1.0', '0.1.0')).toBe(false)
    expect(isNewer('0.1.0', '0.2.0')).toBe(false)
    expect(isNewer('1.0.0', '1.0.0-beta.1')).toBe(true)
    expect(isNewer('1.0.0-beta.1', '1.0.0')).toBe(false)
    expect(isNewer('1.0.0-beta.10', '1.0.0-beta.9')).toBe(true)
  })

  it('Unlesbares ist nie neuer – lieber kein Hinweis als ein falscher', () => {
    expect(isNewer('neu', '0.1.0')).toBe(false)
    expect(isNewer('0.2.0', '')).toBe(false)
  })
})

describe('Weiterleitung und Adressen', () => {
  it('nimmt nur …/releases/tag/vX.Y.Z dieses Repositorys', () => {
    expect(tagFromLatestUrl(`${GITHUB_BASE}/releases/tag/v0.3.0`)).toBe('v0.3.0')
    for (const bad of [
      'https://github.com/andere/app/releases/tag/v0.3.0',
      `${GITHUB_BASE}/releases/tag/v0.3.0-beta.1`,
      `${GITHUB_BASE}/releases/tag/0.3.0`,
      `${GITHUB_BASE}/releases/tag/v0.3.0/`,
      `${GITHUB_BASE}/releases/tag/v0.3.0?x=1`,
      `${GITHUB_BASE}/releases/tag/v0.3.0/../../evil`,
      `${GITHUB_BASE}/releases`,
      `http://github.com/Mottul/project_mega/releases/tag/v0.3.0`,
      `${GITHUB_BASE}.evil.example/releases/tag/v0.3.0`
    ]) {
      expect(tagFromLatestUrl(bad), bad).toBeNull()
    }
  })

  it('baut die Adressen selbst – auch gegen den Schein-Server im E2E', () => {
    expect(latestUrl()).toBe('https://github.com/Mottul/project_mega/releases/latest')
    expect(releasePageUrl('v0.3.0')).toBe(
      'https://github.com/Mottul/project_mega/releases/tag/v0.3.0'
    )
    expect(neuigkeitenUrl('v0.3.0')).toBe(
      'https://raw.githubusercontent.com/Mottul/project_mega/v0.3.0/src/shared/neuigkeiten.json'
    )
    const test = 'http://127.0.0.1:18096'
    expect(tagFromLatestUrl(`${test}/releases/tag/v9.9.0`, test)).toBe('v9.9.0')
    expect(neuigkeitenUrl('v9.9.0', `${test}/raw`)).toBe(
      `${test}/raw/v9.9.0/src/shared/neuigkeiten.json`
    )
  })
})

describe('Neuigkeiten lesen (fremde Eingabe)', () => {
  it('behält gültige Einträge, kürzt Texte, verwirft den Rest', () => {
    const lang = 'x'.repeat(500)
    const liste = readNeuigkeiten([
      { version: '0.3.0', datum: '2026-12-05', punkte: ['  Neu. ', 7, '', lang] },
      { version: 'v0.2.5', datum: '2026-12-01', punkte: ['mit v'] },
      { version: '0.2.4', datum: '1. Dezember', punkte: ['falscher Tag'] },
      { version: '0.2.3', datum: '2026-11-30', punkte: [] },
      { version: '0.2.2', datum: '2026-11-29', punkte: 'kein Feld' },
      null,
      ['liste'],
      { version: '0.2.0', datum: '2026-11-28', punkte: Array(20).fill('Punkt.') }
    ])
    expect(liste.map((n) => n.version)).toEqual(['0.3.0', '0.2.0'])
    expect(liste[0].punkte).toEqual(['Neu.', 'x'.repeat(300)])
    expect(liste[1].punkte).toHaveLength(12)
    expect(readNeuigkeiten({ version: '0.3.0' })).toEqual([])
    expect(readNeuigkeiten('[]')).toEqual([])
    expect(neuigkeitFuer(liste, '0.2.0')?.datum).toBe('2026-11-28')
    expect(neuigkeitFuer(liste, '0.9.0')).toBeNull()
  })

  it('zeigt den Punkt nur bei Neuem seit dem letzten Blick, nie beim ersten Start', () => {
    const liste: AppNeuigkeit[] = [
      { version: '0.3.0', datum: '2026-12-05', punkte: ['B.'] },
      { version: '0.2.0', datum: '2026-11-28', punkte: ['A.'] }
    ]
    expect(hatNeues('', liste)).toBe(false)
    expect(hatNeues('0.2.0', liste)).toBe(true)
    expect(hatNeues('0.3.0', liste)).toBe(false)
    expect(hatNeues('0.2.0', [])).toBe(false)
    expect(isVersionText('0.2.0')).toBe(true)
    expect(isVersionText('v0.2.0')).toBe(false)
    expect(isVersionText('2026-11-28')).toBe(false)
  })

  it('schreibt den Tag deutsch, ohne Zeitzone', () => {
    expect(datumLang('2026-11-28')).toBe('28. November 2026')
    expect(datumLang('2027-03-01')).toBe('1. März 2027')
  })
})

describe('mitgelieferte Neuigkeiten (src/shared/neuigkeiten.json)', () => {
  const liste = readNeuigkeiten(NEUIGKEITEN_JSON)

  it('jeder Eintrag ist gültig – nichts fällt beim Lesen weg', () => {
    expect(liste.length).toBeGreaterThan(0)
    expect(liste).toHaveLength((NEUIGKEITEN_JSON as unknown[]).length)
  })

  it('der neueste Eintrag ist die Version aus package.json – jedes Release hat seine Punkte', () => {
    // Der Versions-PR eines Release erhöht package.json und trägt hier die Neuigkeiten ein
    // (Skill release); fehlt der Eintrag, zeigt „Was ist neu“ die neue Version nicht.
    expect(liste[0].version).toBe(pkg.version)
  })

  it('neueste zuerst, jede Version und jeder Tag echt und nur einmal', () => {
    for (const n of liste) expect(echterTag(n.datum), n.datum).toBe(true)
    for (let i = 1; i < liste.length; i++) {
      expect(isNewer(liste[i - 1].version, liste[i].version), liste[i].version).toBe(true)
      expect(liste[i].datum <= liste[i - 1].datum, liste[i].datum).toBe(true)
    }
  })

  it('kurze Sätze für Anwender: ohne Paket-Kennungen, Dateinamen und Code', () => {
    for (const n of liste) {
      for (const p of n.punkte) {
        expect(p.length, p).toBeLessThanOrEqual(160)
        expect(p, p).toMatch(/[.!?]$/)
        // S5, F18, K10 … sagen nur dem Plan etwas
        expect(p, p).not.toMatch(/\b[A-Z]{1,2}\d{1,2}\b/)
        expect(p, p).not.toMatch(/`|\.(tsx?|css|md|json)\b/)
      }
    }
  })
})
