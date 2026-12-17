import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EncoderInfo } from '@shared/types'

vi.mock('electron', () => ({
  app: { getPath: () => '/tmp', isPackaged: false, getAppPath: () => '/x' }
}))

// ffmpeg simulieren: welche Encoder der Build kennt und welche auf „dieser Hardware“ laufen –
// so lassen sich Erkennung und Rückfall ohne GPU im Testrechner prüfen.
const sim = vi.hoisted(() => ({
  listing: '' as string | null, // null = ffmpeg fehlt
  works: new Set<string>(),
  compatWorks: new Set<string>(),
  probes: [] as string[],
  /** Fehlerausgabe eines gescheiterten Probelaufs je Encoder */
  stderr: new Map<string, string>(),
  /** Ausgabe von nvidia-smi; null = fehlt */
  treiber: null as string | null,
  log: [] as string[]
}))

vi.mock('../log', () => ({
  logFilePath: () => '/tmp/test.log',
  logLine: (...parts: unknown[]) => sim.log.push(parts.join(' '))
}))

vi.mock('node:child_process', async () => {
  const { EventEmitter } = await import('node:events')
  return {
    execFile: (
      _bin: string,
      args: string[],
      _opts: unknown,
      cb: (err: Error | null, res?: { stdout: string; stderr: string }) => void
    ) => {
      if (args.includes('--query-gpu=driver_version')) {
        // binaryVersion ruft execFile direkt (ohne promisify): stdout als Text
        const out = sim.treiber
        return out === null
          ? cb(new Error('spawn nvidia-smi ENOENT'))
          : (cb as unknown as (e: null, o: string) => void)(null, out)
      }
      if (sim.listing === null) return cb(new Error('spawn ffmpeg ENOENT'))
      const stdout = args.includes('-version') ? 'ffmpeg version test\n' : sim.listing
      cb(null, { stdout, stderr: '' })
    },
    spawn: (_bin: string, args: string[]) => {
      const proc = Object.assign(new EventEmitter(), { stderr: new EventEmitter() })
      const enc = args[args.indexOf('-c:v') + 1]
      const compat = args.includes('-maxrate:v')
      sim.probes.push(compat ? `${enc}+compat` : enc)
      const ok = compat ? sim.compatWorks.has(enc) : sim.works.has(enc)
      setImmediate(() => {
        const err = sim.stderr.get(enc)
        if (!ok && err) proc.stderr.emit('data', Buffer.from(err))
        proc.emit('close', ok ? 0 : 1)
      })
      return proc
    }
  }
})

const {
  CPU_ENCODERS,
  PRORES_FAST,
  detectConverterEncoders,
  detectEncoders,
  encodeWithFallback,
  encoderPixFmt,
  hardwareCandidates,
  hardwareEncoderArgs,
  resolveEncoder
} = await import('./encoders')
const { FfmpegCanceledError } = await import('./runFfmpeg')

const COMPAT = { level: '4.2', maxrate: '60M', bufsize: '120M' }
const after = (args: string[], flag: string): string | undefined => args[args.indexOf(flag) + 1]

describe('GPU-Encoder: Kandidaten und Argumente', () => {
  it('Kandidaten je Plattform (bester zuerst), ProRes in Hardware nur auf dem Mac', () => {
    const ids = (f: 'h264' | 'hevc' | 'prores', p: NodeJS.Platform): string[] =>
      hardwareCandidates(f, p).map((e) => e.id)
    expect(ids('h264', 'win32')).toEqual(['h264_nvenc', 'h264_amf', 'h264_qsv'])
    expect(ids('hevc', 'linux')).toEqual(['hevc_nvenc', 'hevc_qsv'])
    expect(ids('h264', 'darwin')).toEqual(['h264_videotoolbox'])
    expect(ids('prores', 'darwin')).toEqual(['prores_videotoolbox'])
    expect(ids('prores', 'win32')).toEqual([])
    expect(hardwareCandidates('hevc', 'win32').every((e) => e.hardware)).toBe(true)
  })

  it('Standard-Qualität = die bewährten Werte des Player-Imports', () => {
    expect(hardwareEncoderArgs('h264_nvenc')).toEqual([
      '-c:v',
      'h264_nvenc',
      '-preset',
      'p5',
      '-rc',
      'vbr',
      '-cq',
      '23',
      '-b:v',
      '0'
    ])
    expect(hardwareEncoderArgs('h264_qsv')).toEqual(['-c:v', 'h264_qsv', '-global_quality:v', '23'])
    expect(after(hardwareEncoderArgs('h264_amf'), '-qp_i')).toBe('22')
    expect(after(hardwareEncoderArgs('h264_amf'), '-qp_p')).toBe('22')
    expect(hardwareEncoderArgs('h264_videotoolbox')).toEqual([
      '-c:v',
      'h264_videotoolbox',
      '-q:v',
      '55'
    ])
  })

  it('Qualitätsstufen; H.265 wie bei x265 zwei Stufen höher', () => {
    expect(after(hardwareEncoderArgs('h264_nvenc', 'high'), '-cq')).toBe('19')
    expect(after(hardwareEncoderArgs('hevc_nvenc', 'standard'), '-cq')).toBe('25')
    expect(after(hardwareEncoderArgs('hevc_qsv', 'small'), '-global_quality:v')).toBe('30')
    // VideoToolbox: größer = besser
    expect(after(hardwareEncoderArgs('hevc_videotoolbox', 'high'), '-q:v')).toBe('65')
    expect(hardwareEncoderArgs('prores_videotoolbox')).toEqual(['-c:v', 'prores_videotoolbox'])
  })

  it('Bild-Optionen nie ohne :v – sonst wirken sie auch auf den Ton (AAC: 45–79 statt 192 kbit/s)', () => {
    // allgemeine Optionen von AVCodecContext; ohne Stream-Angabe gelten sie für jeden Encoder
    const general = [
      '-global_quality',
      '-level',
      '-maxrate',
      '-bufsize',
      '-g',
      '-b',
      '-q',
      '-profile'
    ]
    const encoders = ['h264_nvenc', 'hevc_nvenc', 'h264_qsv', 'hevc_qsv', 'h264_amf', 'hevc_amf']
    for (const enc of [...encoders, 'h264_videotoolbox', 'hevc_videotoolbox']) {
      for (const compat of [undefined, enc.startsWith('h264_') ? COMPAT : undefined]) {
        const args = hardwareEncoderArgs(enc, 'standard', compat)
        expect(
          args.filter((a) => general.includes(a)),
          `${enc}${compat ? ' compat' : ''}`
        ).toEqual([])
      }
    }
  })

  it('Player-Boxen: Level und Bitraten-Deckel je Encoder in dessen Schreibweise', () => {
    const nv = hardwareEncoderArgs('h264_nvenc', 'standard', COMPAT)
    expect(after(nv, '-maxrate:v')).toBe('60M')
    expect(after(nv, '-bufsize:v')).toBe('120M')
    expect(after(nv, '-level:v')).toBe('4.2')
    const qsv = hardwareEncoderArgs('h264_qsv', 'standard', COMPAT)
    expect(after(qsv, '-level:v')).toBe('42')
    expect(after(qsv, '-b:v')).toBe('30M')
    expect(qsv).not.toContain('-global_quality:v')
    const amf = hardwareEncoderArgs('h264_amf', 'standard', COMPAT)
    expect(after(amf, '-rc')).toBe('vbr_peak')
    expect(after(amf, '-level:v')).toBe('4.2')
    expect(amf).not.toContain('-qp_i')
    // VideoToolbox kennt keinen Deckel -> Player-Boxen bekommen dort die CPU (compat=false)
    expect(hardwareEncoderArgs('h264_videotoolbox', 'standard', COMPAT)).not.toContain('-maxrate')
  })

  it('Quick Sync rechnet intern in nv12, alle anderen im geplanten Format', () => {
    expect(encoderPixFmt('h264_qsv', 'yuv420p')).toBe('nv12')
    expect(encoderPixFmt('hevc_qsv', 'yuv420p')).toBe('nv12')
    expect(encoderPixFmt('h264_nvenc', 'yuv420p')).toBe('yuv420p')
    expect(encoderPixFmt('prores_aw', 'yuva444p10le')).toBe('yuva444p10le')
  })
})

describe('Rückfall auf die CPU', () => {
  const gpu: EncoderInfo = { id: 'h264_nvenc', label: 'NVENC', hardware: true }

  it('GPU scheitert mitten im Auftrag -> genau ein Versuch auf der CPU', async () => {
    const used: string[] = []
    const onFallback = vi.fn()
    const res = await encodeWithFallback(
      gpu,
      CPU_ENCODERS.h264,
      async (e) => {
        used.push(e.id)
        if (e.hardware) throw new Error('OpenEncodeSessionEx failed: out of memory')
      },
      onFallback
    )
    expect(res).toBe(CPU_ENCODERS.h264)
    expect(used).toEqual(['h264_nvenc', 'libx264'])
    expect(onFallback).toHaveBeenCalledOnce()
    // GPU klappt -> kein zweiter Lauf
    used.length = 0
    expect(
      await encodeWithFallback(gpu, CPU_ENCODERS.h264, async (e) => void used.push(e.id))
    ).toBe(gpu)
    expect(used).toEqual(['h264_nvenc'])
  })

  it('Abbruch, CPU-Fehler und doppeltes Scheitern werden nicht verschluckt', async () => {
    const used: string[] = []
    await expect(
      encodeWithFallback(gpu, CPU_ENCODERS.h264, async (e) => {
        used.push(e.id)
        throw new FfmpegCanceledError()
      })
    ).rejects.toBeInstanceOf(FfmpegCanceledError)
    expect(used).toEqual(['h264_nvenc'])
    // kein Hardware-Encoder (z. B. kaputte Quelle mit libx264): nicht sinnlos wiederholen
    used.length = 0
    await expect(
      encodeWithFallback(PRORES_FAST, CPU_ENCODERS.prores, async (e) => {
        used.push(e.id)
        throw new Error('kaputt')
      })
    ).rejects.toThrow('kaputt')
    expect(used).toEqual(['prores_aw'])
    // beide scheitern: der Fehler des CPU-Laufs zählt
    await expect(
      encodeWithFallback(gpu, CPU_ENCODERS.h264, async (e) => {
        throw new Error(`Fehler ${e.id}`)
      })
    ).rejects.toThrow('Fehler libx264')
  })
})

describe('Erkennung mit Probelauf (simuliertes ffmpeg)', () => {
  const families = ['h264', 'hevc', 'prores'] as const
  const allCandidates = families.flatMap((f) => hardwareCandidates(f).map((e) => e.id))
  const listing = (ids: string[]): string =>
    ['Encoders:', ...ids.map((id) => ` V....D ${id.padEnd(20)} Test`)].join('\n')

  beforeEach(() => {
    sim.listing = listing([...allCandidates, 'libx264', 'libx265', 'prores_aw', 'prores_ks'])
    sim.works.clear()
    sim.compatWorks.clear()
    sim.probes.length = 0
    sim.stderr.clear()
    sim.treiber = null
    sim.log.length = 0
  })

  it('im Build, aber ohne passende Hardware -> CPU; ProRes schnell vor kompakt', async () => {
    const s = await detectConverterEncoders(true)
    expect(s.h264).toEqual([CPU_ENCODERS.h264])
    expect(s.hevc).toEqual([CPU_ENCODERS.hevc])
    expect(s.prores).toEqual([PRORES_FAST, CPU_ENCODERS.prores])
    // jeder Kandidat genau einmal probiert, kein Player-Box-Lauf nach gescheitertem Probelauf
    expect([...sim.probes].sort()).toEqual([...allCandidates].sort())
  })

  it('laufende GPU zuerst; Player-Box-Tauglichkeit eigens geprüft und gecacht', async () => {
    const [first] = hardwareCandidates('h264')
    const vt = first.id.endsWith('_videotoolbox')
    sim.works.add(first.id)
    let s = await detectConverterEncoders(true)
    expect(s.h264).toEqual([{ ...first, compat: false }, CPU_ENCODERS.h264])
    expect(sim.probes.includes(`${first.id}+compat`)).toBe(!vt)

    sim.compatWorks.add(first.id)
    s = await detectConverterEncoders(true)
    expect(s.h264[0]).toEqual({ ...first, compat: !vt })
    // ohne force: keine neuen Probeläufe
    const n = sim.probes.length
    await detectConverterEncoders()
    expect(sim.probes.length).toBe(n)
  })

  it('nicht im Build enthaltene Encoder werden gar nicht erst probiert', async () => {
    sim.listing = listing(['libx264', 'libx265', 'prores_ks', 'prores_aw'])
    await detectConverterEncoders(true)
    expect(sim.probes).toEqual([])
  })

  it('Encoder-Wahl der App -> geprüfter H.264-Encoder; fehlendes ffmpeg wird später erneut gesucht', async () => {
    const [first] = hardwareCandidates('h264')
    sim.works.add(first.id)
    const st = await detectEncoders(true)
    expect(st.recommended).toBe(first.id)
    expect((await resolveEncoder('cpu')).id).toBe('libx264')
    expect((await resolveEncoder('auto')).id).toBe(first.id)

    sim.listing = null
    const missing = await detectEncoders(true)
    expect(missing.ffmpegFound).toBe(false)
    expect(missing.recommended).toBe('libx264')
    sim.listing = listing(['libx264'])
    const found = await detectEncoders()
    expect(found.ffmpegFound).toBe(true)
    expect(found.version).toBe('ffmpeg version test')
  })

  // Ausgabe des master-Builds auf der Quadro P1000 mit Treiber 582.78 (Abnahme 6.12.2026)
  const NVENC_ZU_NEU =
    '[h264_nvenc @ 000002d0bc7449c0] Driver does not support the required nvenc API version. Required: 13.1 Found: 13.0\n' +
    '[h264_nvenc @ 000002d0bc7449c0] The minimum required Nvidia driver for nvenc is 610.00 or newer\n' +
    '[vost#0:0/h264_nvenc @ 0] [enc:h264_nvenc @ 0] Error while opening encoder\n'

  it.skipIf(process.platform === 'darwin')(
    'gescheiterter Probelauf: Grund im Protokoll und im Status, Treiber aus nvidia-smi (S10)',
    async () => {
      sim.stderr.set('h264_nvenc', NVENC_ZU_NEU)
      sim.stderr.set(
        'h264_qsv',
        '[h264_qsv @ 02] Error initializing an internal MFX session: unsupported (-3)'
      )
      sim.treiber = '582.78\n'
      const st = await detectEncoders(true)
      expect(st.recommended).toBe('libx264')
      expect(st.unusable.find((u) => u.id === 'h264_nvenc')).toEqual({
        id: 'h264_nvenc',
        label: 'NVIDIA NVENC (GPU)',
        reason: 'Treiber zu alt: braucht 610, da ist 582.78',
        driverTooOld: true
      })
      expect(st.unusable.find((u) => u.id === 'h264_qsv')).toEqual({
        id: 'h264_qsv',
        label: 'Intel Quick Sync (GPU)',
        reason: 'Error initializing an internal MFX session: unsupported (-3)',
        driverTooOld: false
      })
      // ohne Fehlerausgabe (AMF unter Windows hier): kein Grund, nur „nicht nutzbar“
      for (const u of st.unusable.filter((x) => !['h264_nvenc', 'h264_qsv'].includes(x.id))) {
        expect(u).toMatchObject({ reason: null, driverTooOld: false })
      }
      expect(sim.log).toContain(
        '[encoder] Probelauf h264_nvenc: nicht nutzbar – Treiber zu alt: braucht 610, da ist 582.78'
      )
      // nach gescheitertem Probelauf kein zweiter mit USB-/LED-Grenzen
      expect(sim.probes).not.toContain('h264_nvenc+compat')
    }
  )

  it('laufender Encoder steht nicht unter „nicht nutzbar“', async () => {
    const [first] = hardwareCandidates('h264')
    sim.works.add(first.id)
    const st = await detectEncoders(true)
    expect(st.unusable.map((u) => u.id)).not.toContain(first.id)
    expect(st.unusable).toHaveLength(hardwareCandidates('h264').length - 1)
  })
})
