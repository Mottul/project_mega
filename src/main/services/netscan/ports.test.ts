import { describe, expect, it } from 'vitest'
import { allgemeinerTyp, PROBE_PORTS } from './ports'

const base = {
  ports: [] as number[],
  vendor: null as string | null,
  services: [] as { type: string }[]
}

const typ = (d: Partial<typeof base>): string | null =>
  allgemeinerTyp({ ...base, ...d })?.typ ?? null

describe('ports – abgetastete Ports', () => {
  it('NovaStar 5200 und 15200, aber nicht 8001 (allein kein Beleg)', () => {
    expect(PROBE_PORTS).toContain(5200)
    expect(PROBE_PORTS).toContain(15200)
    expect(PROBE_PORTS).not.toContain(8001)
  })

  it('nie ein Port, der nur eine Verbindung zulässt (Allen & Heath 51325)', () => {
    expect(PROBE_PORTS).not.toContain(51325)
  })

  it('jeder Port einmal', () => {
    expect(new Set(PROBE_PORTS).size).toBe(PROBE_PORTS.length)
  })
})

describe('ports – allgemeinerTyp', () => {
  it('Kamera per RTSP, ONVIF oder Kamera-Hersteller mit Web', () => {
    expect(allgemeinerTyp({ ...base, ports: [554] })).toEqual({
      typ: 'camera',
      quelle: 'Port 554 (RTSP)'
    })
    expect(typ({ services: [{ type: '_rtsp._tcp' }] })).toBe('camera')
    expect(typ({ ports: [80, 8000] })).toBe('camera')
    expect(typ({ ports: [80], vendor: 'Axis Communications' })).toBe('camera')
  })

  it('Sony und Canon mit Web-Oberfläche sind keine Kameras (Fernseher, Drucker)', () => {
    expect(typ({ ports: [80], vendor: 'Sony Corporation' })).toBe('web')
    expect(typ({ ports: [80], vendor: 'CANON INC.' })).toBe('web')
  })

  it('Drucker per IPP/PDL-Dienst – vor allen Vermutungen', () => {
    expect(typ({ ports: [80, 8000], services: [{ type: '_ipp._tcp' }] })).toBe('printer')
    expect(typ({ services: [{ type: '_pdl-datastream._tcp' }] })).toBe('printer')
  })

  it('Stream per RTMP', () => {
    expect(typ({ ports: [1935] })).toBe('video')
  })

  it('Computer per RDP, SMB, VNC oder Bonjour', () => {
    expect(typ({ ports: [3389, 445] })).toBe('computer')
    expect(typ({ ports: [5900] })).toBe('computer')
    expect(typ({ services: [{ type: '_workstation._tcp' }] })).toBe('computer')
  })

  it('Web-Oberfläche als Rückfall', () => {
    expect(allgemeinerTyp({ ...base, ports: [80, 443] })).toEqual({
      typ: 'web',
      quelle: 'Web-Oberfläche'
    })
    expect(typ({ services: [{ type: '_http._tcp' }] })).toBe('web')
  })

  it('nichts Passendes: null', () => {
    expect(typ({ ports: [23] })).toBeNull()
    expect(typ({})).toBeNull()
  })
})
