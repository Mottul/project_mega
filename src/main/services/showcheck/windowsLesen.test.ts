import { describe, expect, it } from 'vitest'
import { leseIndizes, leseNichtStoeren, leseSchema, werteWindowsAus } from './windowsLesen'

// Datenblock von „Nicht stören“, am 10. Dezember 2026 an Windows 11 gelesen (CloudStore,
// default$windows.data.donotdisturb.quiethourssettings). Der Name des Profils beginnt auf einer
// ungeraden Position.
const KOPF =
  '43 42 01 00 0a 02 01 00 2a 06 d5 b2 e9 d8 06 2a 2b 0e 5e 43 42 01 00 c2 0a 01 d2 14 28'
const FUSS = 'ca 28 00 00 00 00 00'
const block = (profil: string, versatz = ''): string =>
  Buffer.concat([
    Buffer.from((KOPF + versatz).replace(/ /g, ''), 'hex'),
    Buffer.from(`Microsoft.QuietHoursProfile.${profil}`, 'utf16le'),
    Buffer.from(FUSS.replace(/ /g, ''), 'hex')
  ]).toString('base64')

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

  it('Hauptschalter: Wert fehlt = an, 0 = aus, 1 = an, Unlesbares = null', () => {
    const b = (toasts: unknown): unknown => werteWindowsAus({ toasts }).benachrichtigungen
    expect(b(null)).toEqual({ an: true, nichtStoeren: null })
    expect(werteWindowsAus({}).benachrichtigungen).toEqual({ an: true, nichtStoeren: null })
    expect(b(0)).toEqual({ an: false, nichtStoeren: null })
    expect(b(1)).toEqual({ an: true, nichtStoeren: null })
    expect(b('x')).toBeNull()
  })

  it('„Nicht stören“ aus dem Datenblock; mit Hauptschalter aus zählt er nicht', () => {
    const b = (toasts: unknown, ruhe: unknown): unknown =>
      werteWindowsAus({ toasts, ruhe }).benachrichtigungen
    expect(b(1, block('Unrestricted'))).toEqual({ an: true, nichtStoeren: null })
    expect(b(1, block('PriorityOnly'))).toEqual({ an: true, nichtStoeren: 'prioritaet' })
    expect(b(1, block('AlarmsOnly'))).toEqual({ an: true, nichtStoeren: 'wecker' })
    expect(b(0, block('PriorityOnly'))).toEqual({ an: false, nichtStoeren: null })
    // Block da, aber ohne Profil: nicht raten
    expect(b(1, Buffer.from('kaputt').toString('base64'))).toBeNull()
    expect(b(1, 42)).toBeNull()
  })
})

describe('leseNichtStoeren', () => {
  it('findet das Profil auf ungerader und gerader Position', () => {
    expect(leseNichtStoeren(block('PriorityOnly'))).toBe('prioritaet')
    expect(leseNichtStoeren(block('PriorityOnly', ' 00'))).toBe('prioritaet')
    expect(leseNichtStoeren(block('Unrestricted', ' 00'))).toBeNull()
    expect(leseNichtStoeren('')).toBeUndefined()
  })

  it('ohne lesbare Wartezeiten kein Befund zum Energiesparen', () => {
    expect(werteWindowsAus({ standby: DE, video: 'kaputt' }).energie).toBeNull()
  })
})
