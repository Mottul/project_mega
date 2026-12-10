import { describe, expect, it } from 'vitest'
import { leseIndizes, leseSchema, werteWindowsAus } from './windowsLesen'

// So am 10. Dezember 2026 auf einem deutschen Windows 11 gelesen (gekürzt)
const DE = `GUID des Energieschemas: 0ca9a07b-e2b7-4afc-8c2c-1c4176243df4  (Höchstleistung)
  GUID der Untergruppe: 238c9fa8-0aad-41ed-83f4-97be242c8f20  (Energie sparen)
    GUID-Alias: SUB_SLEEP
    GUID der Energieeinstellung: 29f6c1db-86da-48c5-9fdb-f2b67b1f44da  (Deaktivierung nach)
      GUID-Alias: STANDBYIDLE
      Minimum der möglichen Einstellung: 0x00000000
      Maximum der möglichen Einstellung: 0xffffffff
      Schrittweise Erhöhung der möglichen Einstellungen: 0x00000001
      Einheiten der möglichen Einstellungen: Sekunden
    Index der aktuellen Wechselstromeinstellung: 0x00000000
    Index der aktuellen Gleichstromeinstellung: 0x00000384
`

const EN = `Power Scheme GUID: a1841308-3541-4fab-bc81-f71556f20b4a  (Power saver)
  Subgroup GUID: 7516b95f-f776-4464-8c53-06167f40cc99  (Display)
    GUID Alias: SUB_VIDEO
    Power Setting GUID: 3c0bc021-c8a8-4e07-a973-6b14cbcb2b7e  (Turn off display after)
      GUID Alias: VIDEOIDLE
      Minimum Possible Setting: 0x00000000
      Maximum Possible Setting: 0xffffffff
      Possible Settings increment: 0x00000001
      Possible Settings units: Seconds
    Current AC Power Setting Index: 0x00000258
    Current DC Power Setting Index: 0x0000012c
`

describe('leseIndizes', () => {
  it('nimmt die letzten beiden Hex-Werte (Netz, Akku) – Deutsch und Englisch', () => {
    expect(leseIndizes(DE)).toEqual([0, 900])
    expect(leseIndizes(EN)).toEqual([600, 300])
    expect(leseIndizes('Fehler: Zugriff verweigert')).toBeNull()
  })
})

describe('leseSchema', () => {
  it('liest GUID und Namen, auch ohne Namen', () => {
    expect(leseSchema(DE)).toEqual({
      guid: '0ca9a07b-e2b7-4afc-8c2c-1c4176243df4',
      name: 'Höchstleistung'
    })
    expect(leseSchema('x: 381B4222-F694-41F0-9685-FF5BB260DF2E')).toEqual({
      guid: '381b4222-f694-41f0-9685-ff5bb260df2e',
      name: null
    })
  })
})

describe('werteWindowsAus', () => {
  it('erkennt den Energiesparmodus an der GUID, nicht am Namen', () => {
    const r = werteWindowsAus({ standby: EN, video: EN, toasts: null })
    expect(r.energie).toMatchObject({ plan: 'Power saver', sparplan: true, bildschirmAkku: 300 })
    expect(werteWindowsAus({ standby: DE, video: DE }).energie?.sparplan).toBe(false)
  })

  it('Benachrichtigungen: Wert fehlt = an, 0 = „Nicht stören“, 1 = an, Unlesbares = null', () => {
    expect(werteWindowsAus({ toasts: null }).benachrichtigungen).toBe(true)
    expect(werteWindowsAus({}).benachrichtigungen).toBe(true)
    expect(werteWindowsAus({ toasts: 0 }).benachrichtigungen).toBe(false)
    expect(werteWindowsAus({ toasts: 1 }).benachrichtigungen).toBe(true)
    expect(werteWindowsAus({ toasts: 'x' }).benachrichtigungen).toBeNull()
  })

  it('ohne lesbare Wartezeiten kein Befund zum Energiesparen', () => {
    expect(werteWindowsAus({ standby: DE, video: 'kaputt' }).energie).toBeNull()
  })
})
