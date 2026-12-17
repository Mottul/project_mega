import { describe, expect, it } from 'vitest'
import {
  akkuKopfzeile,
  akkuWarnung,
  bewerte,
  ffmpegKurz,
  freiText,
  GB,
  gesamt,
  gleicheWarnung,
  gruppiereSpeicher,
  KEINE_AKKU_WARNUNG,
  speicherText,
  tonBefund,
  type CheckZeile,
  type SpeicherMessung,
  type ShowCheckFenster,
  type ShowCheckSystem
} from './showCheck'

/** Ein Windows-Rechner, an dem alles stimmt */
const gut = (): ShowCheckSystem => ({
  plattform: 'win32',
  aufAkku: false,
  energie: {
    plan: 'Höchstleistung',
    sparplan: false,
    standbyNetz: 0,
    standbyAkku: 0,
    bildschirmNetz: 0,
    bildschirmAkku: 0
  },
  benachrichtigungen: { an: true, nichtStoeren: 'prioritaet' },
  monitore: {
    monitore: [
      {
        nr: 1,
        breite: 2560,
        hoehe: 1600,
        skalierung: 150,
        hz: 120,
        primaer: true,
        playerAusgabe: false
      },
      {
        nr: 2,
        breite: 1920,
        hoehe: 1080,
        skalierung: 100,
        hz: 60,
        primaer: false,
        playerAusgabe: true
      }
    ],
    playerZielFehlt: false
  },
  speicher: [{ laufwerk: 'C:', zwecke: ['System', 'Player-Bibliothek'], freiBytes: 212 * GB }],
  encoder: { ffmpeg: true, version: '8.0', gpu: ['NVENC'] }
})

const fenster = (f: Partial<ShowCheckFenster> = {}): ShowCheckFenster => ({
  akkuStand: 1,
  ton: { standard: 'Lautsprecher (Realtek)', gemerkt: [] },
  ...f
})

const zeile = (zeilen: CheckZeile[], id: CheckZeile['id']): CheckZeile => {
  const z = zeilen.find((x) => x.id === id)
  if (!z) throw new Error(id)
  return z
}

describe('bewerte', () => {
  it('liefert sieben Zeilen in fester Reihenfolge, am guten Rechner alle grün', () => {
    const z = bewerte(gut(), fenster())
    expect(z.map((x) => x.id)).toEqual([
      'strom',
      'energie',
      'benachrichtigungen',
      'monitore',
      'speicher',
      'ton',
      'encoder'
    ])
    expect(z.every((x) => x.stufe === 'ok')).toBe(true)
    expect(gesamt(z)).toEqual({ stufe: 'ok', titel: 'Bereit für die Show' })
  })

  it('Strom: am Netz grün, auf Akku gelb, unter 20 % rot', () => {
    expect(zeile(bewerte(gut(), fenster()), 'strom').zeilen).toEqual(['Am Netz'])
    expect(zeile(bewerte(gut(), fenster({ akkuStand: 0.72 })), 'strom').zusatz).toBe(
      'Akku 72 %, lädt'
    )
    const akku = { ...gut(), aufAkku: true }
    const gelb = zeile(bewerte(akku, fenster({ akkuStand: 0.72 })), 'strom')
    expect(gelb.stufe).toBe('hinweis')
    expect(gelb.zeilen).toEqual(['Auf Akku – 72 %'])
    const rot = zeile(bewerte(akku, fenster({ akkuStand: 0.18 })), 'strom')
    expect(rot.stufe).toBe('problem')
    expect(zeile(bewerte(akku, fenster({ akkuStand: null })), 'strom').zeilen).toEqual(['Auf Akku'])
  })

  it('Energiesparen: kurze Wartezeit oder Sparplan gelb, „nie“ grün', () => {
    const z = zeile(bewerte(gut(), fenster()), 'energie')
    expect(z.zeilen).toEqual(['Höchstleistung · Standby nie · Bildschirm aus nie'])
    expect(z.zusatz).toBe('am Netz und auf Akku')
    const kurz = gut()
    kurz.energie = { ...kurz.energie!, bildschirmAkku: 300, standbyAkku: 900 }
    const k = zeile(bewerte(kurz, fenster()), 'energie')
    expect(k.stufe).toBe('hinweis')
    expect(k.zeilen[0]).toBe(
      'Höchstleistung · Standby nie (Akku 15 min) · Bildschirm aus nie (Akku 5 min)'
    )
    const lang = gut()
    lang.energie = { ...lang.energie!, standbyNetz: 2 * 3600, standbyAkku: 2 * 3600 }
    expect(zeile(bewerte(lang, fenster()), 'energie').stufe).toBe('ok')
    const spar = gut()
    spar.energie = { ...spar.energie!, plan: 'Energiesparmodus', sparplan: true }
    expect(zeile(bewerte(spar, fenster()), 'energie').stufe).toBe('hinweis')
  })

  it('Benachrichtigungen: an gelb, „Nicht stören“ oder Hauptschalter aus grün', () => {
    const b = (benachrichtigungen: ShowCheckSystem['benachrichtigungen']): CheckZeile =>
      zeile(bewerte({ ...gut(), benachrichtigungen }, fenster()), 'benachrichtigungen')
    expect(b({ an: true, nichtStoeren: null })).toMatchObject({
      stufe: 'hinweis',
      zeilen: ['An'],
      seite: 'benachrichtigungen'
    })
    expect(b({ an: true, nichtStoeren: 'prioritaet' })).toMatchObject({
      stufe: 'ok',
      zeilen: ['„Nicht stören“ ist an'],
      zusatz: 'Anrufe, Wecker und ausgewählte Apps kommen weiter durch'
    })
    expect(b({ an: true, nichtStoeren: 'wecker' }).zusatz).toBe('nur Wecker kommen durch')
    // Hauptschalter aus: nichts poppt auf, egal was „Nicht stören“ sagt
    expect(b({ an: false, nichtStoeren: null })).toMatchObject({ stufe: 'ok', zeilen: ['Aus'] })
  })

  it('am Mac und unter Linux: Energiesparen und Benachrichtigungen „Selbst prüfen“', () => {
    const mac = bewerte(
      { ...gut(), plattform: 'darwin', energie: null, benachrichtigungen: null },
      fenster()
    )
    expect(zeile(mac, 'energie')).toMatchObject({ stufe: 'selbst', seite: 'energie' })
    expect(zeile(mac, 'benachrichtigungen').zusatz).toContain('Fokus')
    const linux = bewerte({ ...gut(), plattform: 'linux' }, fenster())
    expect(zeile(linux, 'energie').stufe).toBe('selbst')
    expect(zeile(linux, 'energie').seite).toBeUndefined()
    expect(zeile(linux, 'monitore').seite).toBeUndefined()
  })

  it('ein Teil, der nicht gelesen werden konnte, wird „Selbst prüfen“ – nie grün', () => {
    const leer: ShowCheckSystem = {
      plattform: 'win32',
      aufAkku: false,
      energie: null,
      benachrichtigungen: null,
      monitore: null,
      speicher: null,
      encoder: null
    }
    const z = bewerte(leer, fenster({ ton: null }))
    expect(z.filter((x) => x.stufe === 'selbst').map((x) => x.id)).toEqual([
      'energie',
      'benachrichtigungen',
      'monitore',
      'speicher',
      'ton',
      'encoder'
    ])
    // „Selbst prüfen“ zählt nicht als Hinweis
    expect(gesamt(z).stufe).toBe('ok')
  })

  it('Monitore: je Monitor eine Zeile, rot wenn der gemerkte Monitor des Players fehlt', () => {
    const z = zeile(bewerte(gut(), fenster()), 'monitore')
    expect(z.zeilen).toEqual([
      '1 – 2560 × 1600 · 150 % · 120 Hz (primär)',
      '2 – 1920 × 1080 · 100 % · 60 Hz (Ausgabe des Players)'
    ])
    const fehlt = gut()
    fehlt.monitore = { ...fehlt.monitore!, playerZielFehlt: true }
    expect(zeile(bewerte(fehlt, fenster()), 'monitore').stufe).toBe('problem')
  })

  it('Speicher: gelb unter 10 GB, rot unter 2 GB, je Laufwerk eine Angabe', () => {
    const s = gut()
    s.speicher = [
      { laufwerk: 'C:', zwecke: ['System'], freiBytes: 212 * GB },
      { laufwerk: 'D:', zwecke: ['Konverter-Ziel', 'YouTube-Ziel'], freiBytes: 1126 * GB }
    ]
    expect(zeile(bewerte(s, fenster()), 'speicher').zeilen).toEqual([
      'C: 212 GB frei · Konverter-Ziel und YouTube-Ziel D: 1,1 TB frei'
    ])
    // Ablagen der App werden nicht genannt; ohne Laufwerksbuchstaben (Mac) heißt es „System“
    expect(
      speicherText({ laufwerk: 'C:', zwecke: ['System', 'Player-Bibliothek'], freiBytes: GB * 50 })
    ).toBe('C: 50 GB frei')
    expect(speicherText({ laufwerk: '', zwecke: ['System'], freiBytes: GB * 50 })).toBe(
      'System 50 GB frei'
    )
    expect(speicherText({ laufwerk: '', zwecke: ['Konverter-Ziel'], freiBytes: GB * 50 })).toBe(
      'Konverter-Ziel 50 GB frei'
    )
    s.speicher[0].freiBytes = 8 * GB
    expect(zeile(bewerte(s, fenster()), 'speicher').stufe).toBe('hinweis')
    s.speicher[0].freiBytes = 1.5 * GB
    expect(zeile(bewerte(s, fenster()), 'speicher').stufe).toBe('problem')
  })

  it('Ton: fehlendes gemerktes Gerät gelb', () => {
    const t = fenster({
      ton: {
        standard: 'Lautsprecher',
        gemerkt: [
          { werkzeug: 'Jingle-Player', name: 'Focusrite USB', fehlt: false },
          { werkzeug: 'Testton', name: null, fehlt: true }
        ]
      }
    })
    const z = zeile(bewerte(gut(), t), 'ton')
    expect(z.stufe).toBe('hinweis')
    expect(z.zeilen).toEqual([
      'Standard: Lautsprecher · Jingle-Player: Focusrite USB · Testton: fehlt'
    ])
  })

  it('Encoder: ohne GPU nur Befund, ohne ffmpeg gelb', () => {
    const cpu = gut()
    cpu.encoder = { ffmpeg: true, version: '8.0', gpu: [] }
    expect(zeile(bewerte(cpu, fenster()), 'encoder').stufe).toBe('info')
    cpu.encoder = { ffmpeg: false, version: null, gpu: [] }
    expect(zeile(bewerte(cpu, fenster()), 'encoder').stufe).toBe('hinweis')
  })

  it('Encoder: ein zu alter NVIDIA-Treiber steht dabei (S10)', () => {
    const s = gut()
    const alt = 'NVENC – Treiber zu alt: braucht 610, da ist 582.78'
    s.encoder = { ffmpeg: true, version: '8.1', gpu: [], treiberZuAlt: [alt] }
    const z = zeile(bewerte(s, fenster()), 'encoder')
    expect(z.stufe).toBe('info')
    expect(z.zusatz).toBe(`Importe dauern länger · ${alt} · ffmpeg 8.1`)
    s.encoder = { ffmpeg: true, version: null, gpu: ['Quick Sync'], treiberZuAlt: [alt] }
    expect(zeile(bewerte(s, fenster()), 'encoder').zusatz).toBe(
      `Importe laufen auf der Grafikkarte · ${alt}`
    )
  })
})

describe('gesamt', () => {
  it('ein Problem schlägt jeden Hinweis', () => {
    const s: ShowCheckSystem = {
      ...gut(),
      aufAkku: true,
      benachrichtigungen: { an: true, nichtStoeren: null }
    }
    expect(gesamt(bewerte(s, fenster({ akkuStand: 0.5 })))).toEqual({
      stufe: 'hinweis',
      titel: '2 Hinweise · kein Problem'
    })
    expect(gesamt(bewerte(s, fenster({ akkuStand: 0.1 })))).toEqual({
      stufe: 'problem',
      titel: '1 Problem · 1 Hinweis'
    })
  })
})

describe('tonBefund', () => {
  const ausgaben = [
    { deviceId: 'default', label: 'Standard - Lautsprecher (Realtek Audio)' },
    { deviceId: 'abc', label: 'Focusrite USB' }
  ]
  it('nennt den Standard ohne Vorsilbe, gemerkte Geräte mit Namen oder „fehlt“', () => {
    expect(
      tonBefund(ausgaben, [
        { werkzeug: 'Jingle-Player', deviceId: 'abc' },
        { werkzeug: 'Testton', deviceId: '' },
        { werkzeug: 'Alt', deviceId: 'weg' }
      ])
    ).toEqual({
      standard: 'Lautsprecher (Realtek Audio)',
      gemerkt: [
        { werkzeug: 'Jingle-Player', name: 'Focusrite USB', fehlt: false },
        { werkzeug: 'Testton', name: null, fehlt: false },
        { werkzeug: 'Alt', name: null, fehlt: true }
      ]
    })
  })
  it('ohne Namen bleibt der Standard unbekannt', () => {
    expect(tonBefund([{ deviceId: 'default', label: '' }], []).standard).toBeNull()
    expect(tonBefund([], []).standard).toBeNull()
  })
})

describe('gruppiereSpeicher', () => {
  it('je Laufwerk eine Angabe, Zwecke einmal und in Reihenfolge', () => {
    const m = (zweck: string, schluessel: string, frei = 5): SpeicherMessung => ({
      zweck,
      laufwerk: schluessel.replace('\\', ''),
      schluessel,
      freiBytes: frei * GB
    })
    expect(
      gruppiereSpeicher([
        m('System', 'C:\\', 200),
        m('Player-Bibliothek', 'C:\\', 200),
        m('Konverter-Ziel', 'D:\\', 900),
        m('YouTube-Ziel', 'D:\\', 900),
        m('Konverter-Ziel', 'D:\\', 900)
      ])
    ).toEqual([
      { laufwerk: 'C:', zwecke: ['System', 'Player-Bibliothek'], freiBytes: 200 * GB },
      { laufwerk: 'D:', zwecke: ['Konverter-Ziel', 'YouTube-Ziel'], freiBytes: 900 * GB }
    ])
  })
})

describe('freiText', () => {
  it('GB ganzzahlig ab 10, darunter mit Komma, ab 1000 GB in TB', () => {
    expect(freiText(212 * GB)).toBe('212 GB')
    expect(freiText(8.46 * GB)).toBe('8,5 GB')
    expect(freiText(1126 * GB)).toBe('1,1 TB')
  })
})

describe('Akku-Warnung', () => {
  it('nur auf Akku und wenn etwas läuft', () => {
    expect(akkuWarnung(false, ['Testbild-Ausgabe offen'])).toBe(KEINE_AKKU_WARNUNG)
    expect(akkuWarnung(true, [])).toBe(KEINE_AKKU_WARNUNG)
    expect(akkuWarnung(true, ['Testbild-Ausgabe offen'])).toEqual({
      warnen: true,
      laufend: ['Testbild-Ausgabe offen']
    })
  })

  it('erkennt gleiche Meldungen (gemeldet wird nur ein Wechsel)', () => {
    const a = akkuWarnung(true, ['A', 'B'])
    expect(gleicheWarnung(a, akkuWarnung(true, ['A', 'B']))).toBe(true)
    expect(gleicheWarnung(a, akkuWarnung(true, ['A']))).toBe(false)
    expect(gleicheWarnung(KEINE_AKKU_WARNUNG, akkuWarnung(false, ['A']))).toBe(true)
  })

  it('Kopfzeile: gelb mit Stand, unter 20 % rot, ohne Warnung nichts', () => {
    const w = akkuWarnung(true, ['Stage-Timer: Ausgabe offen, läuft'])
    expect(akkuKopfzeile(w, 0.64)).toEqual({
      stufe: 'hinweis',
      kurz: 'Läuft auf Akku – 64 %',
      text: 'Stage-Timer: Ausgabe offen, läuft · Netzteil anschließen'
    })
    expect(akkuKopfzeile(w, 0.18)?.stufe).toBe('problem')
    expect(akkuKopfzeile(w, 0.18)?.kurz).toBe('Akku 18 %')
    expect(akkuKopfzeile(w, null)?.kurz).toBe('Läuft auf Akku')
    expect(akkuKopfzeile(KEINE_AKKU_WARNUNG, 0.1)).toBeNull()
  })
})

describe('ffmpegKurz', () => {
  it('Version aus der ersten Zeile, Nightly als Datum', () => {
    expect(ffmpegKurz('8.0')).toBe('ffmpeg 8.0')
    expect(ffmpegKurz('ffmpeg version 7.1.1-essentials_build Copyright (c) 2000-2025')).toBe(
      'ffmpeg 7.1.1-essentials_build'
    )
    expect(
      ffmpegKurz(
        'ffmpeg version N-129635-g8f9c584491-20261207 Copyright (c) 2000-2026 the FFmpeg developers'
      )
    ).toBe('ffmpeg-Build vom 07.12.2026')
    // Release-Build von BtbN (S10)
    expect(
      ffmpegKurz('ffmpeg version n8.1.4-42-g989534991c-20261217 Copyright (c) 2000-2026')
    ).toBe('ffmpeg 8.1.4 vom 17.12.2026')
    expect(ffmpegKurz('ffmpeg version n8.1-54-gc04ebf51dc-20261217 Copyright')).toBe(
      'ffmpeg 8.1 vom 17.12.2026'
    )
    expect(ffmpegKurz(null)).toBeNull()
  })
})
