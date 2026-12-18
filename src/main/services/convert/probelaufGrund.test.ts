import { describe, expect, it } from 'vitest'
import { nvencApiFehler, probelaufGrund, treiberVersion } from './probelaufGrund'

// Echte Ausgabe des master-Builds N-130109 (17. Dezember 2026) auf der Quadro P1000 mit Treiber
// 582.78 – `ffmpeg -v error … -c:v h264_nvenc -f null -`
const MASTER_P1000 = `[h264_nvenc @ 000002d0bc7449c0] Driver does not support the required nvenc API version. Required: 13.1 Found: 13.0
[h264_nvenc @ 000002d0bc7449c0] The minimum required Nvidia driver for nvenc is 610.00 or newer
[vost#0:0/h264_nvenc @ 000002d0bc740d40] [enc:h264_nvenc @ 000002d0bc6a3340] Error while opening encoder - maybe incorrect parameters such as bit_rate, rate, width or height.
[vf#0:0 @ 000002d0bc75fa00] Error sending frames to consumers: Function not implemented
[out#0/null @ 000002d0bc742640] Nothing was written into output file, because at least one of its streams received no packets.
`

describe('Probelauf: Grund aus der Fehlerausgabe von ffmpeg (S10)', () => {
  it('NVENC-Schnittstelle zu neu für den Treiber', () => {
    expect(nvencApiFehler(MASTER_P1000)).toEqual({
      braucht: '13.1',
      kann: '13.0',
      treiberAb: '610'
    })
    expect(probelaufGrund('h264_nvenc', MASTER_P1000, '582.78')).toEqual({
      text: 'Treiber zu alt: braucht 610, da ist 582.78',
      treiberZuAlt: true
    })
    // nvidia-smi fehlt: dann wenigstens, was der Treiber kann
    expect(probelaufGrund('h264_nvenc', MASTER_P1000)?.text).toBe(
      'Treiber zu alt: braucht 610, da ist einer mit NVENC 13.0'
    )
    // ältere ffmpeg ohne die Zeile mit dem Mindest-Treiber
    const ohne = MASTER_P1000.split('\n')[0]
    expect(probelaufGrund('hevc_nvenc', ohne, '560.94')?.text).toBe(
      'Treiber zu alt: braucht NVENC 13.1, da ist 560.94'
    )
    expect(
      nvencApiFehler(
        '[h264_nvenc @ 0] The minimum required Nvidia driver for nvenc is 570.0 or newer'
      )
    ).toBeNull()
  })

  it('Treiber oder Karte fehlt: Normalfall, nur fürs Protokoll', () => {
    const ohneKarte =
      '[h264_nvenc @ 0000] Cannot load nvcuda.dll\n[vost#0:0/h264_nvenc @ 0] Error while opening encoder'
    expect(probelaufGrund('h264_nvenc', ohneKarte)).toEqual({
      text: 'kein NVIDIA-Treiber',
      treiberZuAlt: false
    })
    expect(probelaufGrund('h264_nvenc', '[h264_nvenc @ 0x55] Cannot load libcuda.so.1')?.text).toBe(
      'kein NVIDIA-Treiber'
    )
    expect(probelaufGrund('h264_nvenc', '[h264_nvenc @ 0] No capable devices found')?.text).toBe(
      'keine NVIDIA-Grafikkarte mit NVENC'
    )
    expect(
      probelaufGrund('h264_amf', '[AVHWDeviceContext @ 0] DLL amfrt64.dll failed to open')?.text
    ).toBe('kein AMD-Treiber')
  })

  it('sonst die erste eigene Meldung des Encoders, ohne Kennungen, gekürzt', () => {
    const qsv =
      '[AVHWDeviceContext @ 01] Error creating a MFX session: -9.\n[h264_qsv @ 02] Error initializing an internal MFX session: unsupported (-3)\n'
    expect(probelaufGrund('h264_qsv', qsv)).toEqual({
      text: 'Error initializing an internal MFX session: unsupported (-3)',
      treiberZuAlt: false
    })
    // keine eigene Zeile: die erste
    expect(
      probelaufGrund('h264_qsv', '[AVHWDeviceContext @ 01] Error creating a MFX session: -9.')?.text
    ).toBe('Error creating a MFX session: -9.')
    const lang = `[h264_qsv @ 02] ${'x'.repeat(400)}`
    expect(probelaufGrund('h264_qsv', lang)?.text).toHaveLength(160)
    expect(probelaufGrund('h264_qsv', '')).toBeNull()
    expect(probelaufGrund('h264_qsv', '\n  \n[h264_qsv @ 1]  \n')).toBeNull()
  })

  it('Treiber-Version aus nvidia-smi', () => {
    expect(treiberVersion('582.78')).toBe('582.78')
    expect(treiberVersion('582.78\n582.78\n')).toBe('582.78') // zwei Karten
    expect(treiberVersion('NVIDIA-SMI has failed because it couldn’t communicate')).toBeNull()
    expect(treiberVersion(null)).toBeNull()
  })
})
