import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildRang,
  checksumFor,
  FFMPEG_REIHE,
  isBuildName,
  LATEST_URL,
  missingFeatures,
  pickCandidate,
  REQUIRED_ENCODERS,
  REQUIRED_FILTERS,
  type ReleaseInfo
} from './ffmpegUpdatePlan'

const BASE = 'https://github.com/BtbN/FFmpeg-Builds/releases/download/'
const DAY = 86_400_000
const NOW = Date.parse('2026-12-17T14:00:00Z')

/**
 * Release wie bei BtbN (Namen vom 17. Dezember 2026): master („N-…“), die Reihen 8.1 und 9.1,
 * dazu shared-Builds und ein lgpl-Build der Reihe.
 */
function release(
  tag: string,
  daysAgo: number,
  n81: string,
  master = 'N-130109-g56e11dfd4e'
): ReleaseInfo {
  const url = (name: string): string => `${BASE}${tag}/${name}`
  const names = [
    `ffmpeg-${master}-win64-gpl.zip`,
    `ffmpeg-${master}-linux64-gpl.tar.xz`,
    `ffmpeg-${n81}-win64-gpl-8.1.zip`,
    `ffmpeg-${n81}-linux64-gpl-8.1.tar.xz`,
    `ffmpeg-${n81}-win64-gpl-shared-8.1.zip`,
    `ffmpeg-${n81}-win64-lgpl-8.1.zip`,
    'ffmpeg-n9.1-54-gc04ebf51dc-win64-gpl-9.1.zip',
    'ffmpeg-n9.1-54-gc04ebf51dc-linux64-gpl-9.1.tar.xz'
  ]
  return {
    tag_name: tag,
    published_at: new Date(NOW - daysAgo * DAY).toISOString(),
    assets: [
      { name: 'checksums.sha256', browser_download_url: url('checksums.sha256'), size: 5000 },
      ...names.map((name) => ({ name, browser_download_url: url(name), size: 197_000_000 }))
    ]
  }
}

describe('ffmpeg in der fertigen App – Build auswählen', () => {
  const releases = [
    { ...release('autobuild-2026-12-17-12-44', 0, 'n8.1.4-42-g989534991c'), tag_name: 'latest' },
    release('autobuild-2026-12-17-12-44', 0, 'n8.1.4-42-g989534991c'),
    release('autobuild-2026-12-11-13-02', 6, 'n8.1.4-38-gaaaaaaaaaa'),
    release('autobuild-2026-12-09-12-58', 8, 'n8.1.4-35-gbbbbbbbbbb', 'N-130000-gcccccccccc'),
    release('autobuild-2026-12-08-13-10', 9, 'n8.1.4-35-gbbbbbbbbbb'),
    release('autobuild-2026-11-30-13-01', 17, 'n8.1.3-60-gdddddddddd')
  ]

  it('Reihe 8.1, neuester Build, der mindestens 7 Tage alt ist; master, 9.1, shared und lgpl nie', () => {
    expect(FFMPEG_REIHE).toBe('8.1')
    const c = pickCandidate(releases, 'win', NOW, 7, BASE)
    expect(c).toMatchObject({
      tag: 'autobuild-2026-12-09-12-58',
      build: 'n8.1.4-35-gbbbbbbbbbb',
      asset: 'ffmpeg-n8.1.4-35-gbbbbbbbbbb-win64-gpl-8.1.zip'
    })
    expect(c?.checksumsUrl).toBe(`${BASE}autobuild-2026-12-09-12-58/checksums.sha256`)
    expect(pickCandidate(releases, 'linux', NOW, 7, BASE)?.asset).toBe(
      'ffmpeg-n8.1.4-35-gbbbbbbbbbb-linux64-gpl-8.1.tar.xz'
    )
    expect(pickCandidate(releases, 'win', NOW, 0, BASE)?.build).toBe('n8.1.4-42-g989534991c')
    expect(pickCandidate(releases, 'win', NOW, 30, BASE)).toBeNull()
  })

  it('ein neuerer Patch-Stand schlägt mehr Commits auf dem alten', () => {
    const r = [
      release('autobuild-2026-12-01-13-00', 10, 'n8.1.3-900-geeeeeeeeee'),
      release('autobuild-2026-12-02-13-00', 9, 'n8.1.4-1-gffffffffff')
    ]
    expect(pickCandidate(r, 'win', NOW, 7, BASE)?.build).toBe('n8.1.4-1-gffffffffff')
  })

  it('ohne Build der Reihe kein Kandidat (etwa wenn BtbN die Reihe nicht mehr baut)', () => {
    const r = release('autobuild-2026-12-08-13-10', 9, 'n8.1.4-35-gbbbbbbbbbb')
    r.assets = r.assets.filter((a) => !a.name.includes('8.1'))
    expect(pickCandidate([r], 'win', NOW, 7, BASE)).toBeNull()
  })

  it('Downloads nur von der erlaubten Adresse', () => {
    const foreign = releases.map((r) => ({
      ...r,
      assets: r.assets.map((a) => ({
        ...a,
        browser_download_url: a.browser_download_url.replace('github.com', 'example.org')
      }))
    }))
    expect(pickCandidate(foreign, 'win', NOW, 7, BASE)).toBeNull()
  })

  it('ohne Prüfsummen-Datei kein Kandidat', () => {
    const r = release('autobuild-2026-12-08-13-10', 9, 'n8.1.4-35-gbbbbbbbbbb')
    r.assets = r.assets.filter((a) => a.name !== 'checksums.sha256')
    expect(pickCandidate([r], 'win', NOW, 7, BASE)).toBeNull()
  })

  it('Rang aus Version und Build-Name; master und andere Reihen haben keinen', () => {
    const v = 'ffmpeg version n8.1.4-42-g989534991c-20261217 Copyright (c) 2000-2026'
    expect(buildRang(v)).toBe(4_000_042)
    expect(buildRang('n8.1.4-42-g989534991c')).toBe(4_000_042)
    expect(buildRang('ffmpeg version n8.1.4-20261217 Copyright')).toBe(4_000_000) // genau der Tag
    expect(buildRang('n8.1-54-gc04ebf51dc')).toBe(54) // vor dem ersten Patch-Stand
    expect(buildRang('ffmpeg version N-130109-g56e11dfd4e-20261217 Copyright')).toBeNull()
    expect(buildRang('ffmpeg version n9.1-54-gc04ebf51dc-20261217')).toBeNull()
    expect(buildRang('ffmpeg version n8.10.1-3-gabcdef0123')).toBeNull()
    expect(buildRang('ffmpeg version 8.1.4 Copyright')).toBeNull() // fremder Build ohne „n“
    expect(buildRang(null)).toBeNull()
  })

  it('Ordnernamen: Reihe und alte master-Builds, sonst nichts (sie werden zum Pfad)', () => {
    expect(isBuildName('n8.1.4-42-g989534991c')).toBe(true)
    expect(isBuildName('n8.1.4')).toBe(true)
    expect(isBuildName('N-130109-g56e11dfd4e')).toBe(true)
    expect(isBuildName('../n8.1.4')).toBe(false)
    expect(isBuildName('n8.1.4-42-g989534991c/..')).toBe(false)
    expect(isBuildName('tmp-1234')).toBe(false)
    expect(isBuildName(42)).toBe(false)
  })

  it('Prüfsumme je Datei', () => {
    const name = 'ffmpeg-n8.1.4-42-g989534991c-win64-gpl-8.1.zip'
    const sums = `${'a'.repeat(64)}  ${name}\n${'B'.repeat(64)} *other.zip\n`
    expect(checksumFor(sums, name)).toBe('a'.repeat(64))
    expect(checksumFor(sums, 'other.zip')).toBe('b'.repeat(64))
    expect(checksumFor(sums, 'fehlt.zip')).toBeNull()
  })

  it('Selbsttest: was der Mottulbox fehlen würde', () => {
    const enc = new Set(REQUIRED_ENCODERS)
    const fil = new Set(REQUIRED_FILTERS)
    expect(missingFeatures(enc, fil)).toEqual([])
    enc.delete('hap')
    fil.delete('xfade')
    expect(missingFeatures(enc, fil)).toEqual(['hap', 'xfade'])
  })
})

describe('Skript und App laden dieselbe Reihe (S10, passt zu S7)', () => {
  const script = readFileSync(join(process.cwd(), 'scripts', 'download-ffmpeg.mjs'), 'utf8')

  it('download-ffmpeg.mjs holt genau die Adressen aus LATEST_URL', () => {
    expect(LATEST_URL.win).toBe(`${BASE}latest/ffmpeg-n8.1-latest-win64-gpl-8.1.zip`)
    expect(LATEST_URL.linux).toBe(`${BASE}latest/ffmpeg-n8.1-latest-linux64-gpl-8.1.tar.xz`)
    const btbn = [...script.matchAll(/https:\/\/github\.com\/BtbN\/[^'"\s]+/g)].map((m) => m[0])
    expect(btbn.sort()).toEqual([LATEST_URL.linux, LATEST_URL.win].sort())
  })

  it('am Mac eine feste Fassung, ffmpeg und ffprobe dieselbe – nie „release“ (B59)', () => {
    const mac = [...script.matchAll(/https:\/\/evermeet\.cx\/ffmpeg\/info\/(\w+)\/([^'"\s]+)/g)]
    expect(mac.map((m) => m[1]).sort()).toEqual(['ffmpeg', 'ffprobe'])
    expect(mac[0][2]).toMatch(/^\d+\.\d+(\.\d+)?$/)
    expect(mac[1][2]).toBe(mac[0][2])
  })
})
