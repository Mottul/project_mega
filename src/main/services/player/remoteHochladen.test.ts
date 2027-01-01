import { describe, expect, it, vi } from 'vitest'
import { oeffnen, type Seite } from '../remote/testSeite'
import type { HandyImport } from './handyImporte'
import { MOBILE_PAGE } from './remotePage'

// Hochladen vom Handy (B56): Was zeigt die Leiste unten am Rand, während eine Datei unterwegs ist, und
// was danach, solange der Rechner sie verarbeitet? Bis dahin stand dort nur „Lade 1/1: Name“ – bei
// 2 GB über eine Minute lang, ohne ein Zeichen, ob es weitergeht. Im langsamen WLAN bewegten sich auch
// Balken und Restzeit kaum; seit B68 steht daneben, wie schnell es gerade geht.

vi.mock('electron', () => ({ app: { getPath: () => '/tmp', isPackaged: false } }))

const MB = 1024 ** 2
const GB = 1024 ** 3
const KB = 1024
const GRUND = 'Ton im Format PCM spielt der Player nicht'
const WACH = 'Display anlassen, bis alles hochgeladen ist'

const oeffne = (speicher?: Map<string, string>): Seite => oeffnen(MOBILE_PAGE, speicher)

/** Was unten am Rand steht; null = nichts */
function leiste(s: Seite): Record<string, unknown> | null {
  const e = s.element
  if (e('uprog').style.display === 'none') return null
  const balken = e('upbalken')
  return {
    ...(e('upstand').style.display !== 'none' && {
      was: e('upwas').textContent,
      zahl: e('upzahl').textContent,
      klein: e('upklein').textContent,
      balken: balken.className === 'laeuft' ? 'läuft durch' : balken.style.width,
      ...(e('upwach').style.display !== 'none' && { wach: e('upwach').textContent })
    }),
    ...(e('upfehler').style.display !== 'none' && {
      fehler: e('upgrund').kinder.map((d) => d.kinder[0].textContent + d.textContent)
    })
  }
}
const klein = (s: Seite): string => s.element('upklein').textContent
/** Nur das Tempo daraus, '' = steht nicht da */
const tempo = (s: Seite): string => /[\d,]+ [KM]B\/s/.exec(klein(s))?.[0] ?? ''

/** Der Rechner meldet den Stand der Importe vom Handy */
const importe = (s: Seite, ...liste: HandyImport[]): void => s.meldung('importe', liste)

/** Eine Datei ganz hochladen: Der Rechner nimmt sie an und nennt die Kennung ihres Imports */
function ganz(s: Seite, auftrag: string): void {
  const u = s.uploads[s.uploads.length - 1]
  u.geladen(u.datei.size)
  u.antwort(200, { ok: true, auftrag })
}

describe('Unterwegs zum Rechner', () => {
  it('Balken und Prozent wachsen mit, daneben Größe, Tempo und Restzeit', () => {
    const s = oeffne()
    expect(leiste(s)).toBeNull()
    s.hochladen(['Aufnahme.mp4', 2 * GB])
    expect(s.uploads[0].adresse).toBe('api/upload') // relativ: auch unter der Fernsteuer-App
    expect(leiste(s)).toEqual({
      was: 'Lädt Aufnahme.mp4',
      zahl: '0 %',
      klein: '0,0 MB von 2,0 GB',
      balken: '0.0%',
      wach: WACH
    })
    for (let i = 1; i <= 10; i++) {
      s.warten(1000)
      s.uploads[0].geladen(i * 40 * MB)
      // Erst nach ein paar Sekunden steht fest, wie schnell es geht
      if (i < 5) expect(klein(s)).toBe(`${i * 40} MB von 2,0 GB`)
    }
    expect(leiste(s)).toEqual({
      was: 'Lädt Aufnahme.mp4',
      zahl: '19 %',
      klein: '400 MB von 2,0 GB · 40 MB/s · noch etwa 40 s',
      balken: '19.5%',
      wach: WACH
    })
  })

  it.each([
    [0.5, 'noch etwa 34 min'],
    [8, 'noch etwa 2 min'],
    [100, 'gleich da']
  ])('Restzeit bei %f MB je Sekunde: %s', (tempo, text) => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 1 * GB])
    for (let i = 1; i <= 9; i++) {
      s.warten(1000)
      s.uploads[0].geladen(i * tempo * MB)
    }
    expect(klein(s)).toContain(` · ${text}`)
  })

  it('was am Anfang nur den Puffer des Handys füllt, zählt nicht als Tempo', () => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 1 * GB])
    s.warten(100)
    s.uploads[0].geladen(200 * MB)
    for (let i = 1; i <= 5; i++) {
      s.warten(1000)
      s.uploads[0].geladen((200 + i) * MB)
    }
    expect(klein(s)).toBe('205 MB von 1,0 GB · 1,0 MB/s · noch etwa 14 min')
  })

  it.each([
    [37 * KB, '37 KB/s'],
    [314 * KB, '310 KB/s'],
    [3.4 * MB, '3,4 MB/s'],
    [48.7 * MB, '49 MB/s']
  ])('Tempo bei %f Bytes je Sekunde: %s', (je, text) => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 1 * GB])
    for (let i = 1; i <= 9; i++) {
      s.warten(1000)
      s.uploads[0].geladen(i * je)
    }
    expect(tempo(s)).toBe(text)
  })

  // Der Grund für die Zahl: Bei 2 GB und 300 KB/s steht der Balken eine Minute auf demselben Prozent
  it('im langsamen WLAN folgt das Tempo dem, was gerade durchkommt', () => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 2 * GB])
    let da = 0
    const laufen = (je: number, sekunden: number): void => {
      for (let i = 0; i < sekunden; i++) {
        s.warten(1000)
        s.uploads[0].geladen((da += je))
      }
    }
    laufen(300 * KB, 10)
    expect(tempo(s)).toBe('300 KB/s')
    laufen(800 * KB, 4)
    expect(Number.parseInt(tempo(s), 10)).toBeGreaterThan(500) // nach 4 s ist es deutlich zu sehen …
    laufen(800 * KB, 3)
    expect(tempo(s)).toBe('800 KB/s') // … nach 7 s stimmt es
  })

  it('kommt nichts mehr an, sinkt das Tempo jede Sekunde, bis dort „stockt“ steht', () => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 1 * GB])
    for (let i = 1; i <= 10; i++) {
      s.warten(1000)
      s.uploads[0].geladen(i * 5 * MB)
    }
    const verlauf = [tempo(s)]
    for (let i = 0; i < 5; i++) {
      s.warten(1000)
      verlauf.push(tempo(s))
    }
    // bis zu 2 s ohne neues Stück sind auf langsamer Leitung normal
    expect(verlauf).toEqual(['5,0', '5,0', '5,0', '4,0', '3,0', '2,0'].map((x) => `${x} MB/s`))
    s.warten(1000)
    expect(klein(s)).toBe('50 MB von 1,0 GB · stockt seit 6 s')
  })

  it('die Zahl zappelt nicht: höchstens eine neue je Sekunde, auch wenn es ruckweise geht', () => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 1 * GB])
    let da = 0
    let wechsel = 0
    let vorher = ''
    for (let i = 0; i < 300; i++) {
      s.warten(50)
      // Stücke, wie sie im WLAN ankommen: mal nichts, mal viel
      s.uploads[0].geladen((da += i % 7 === 0 ? 1.4 * MB : 0))
      if (tempo(s) !== vorher) wechsel++
      vorher = tempo(s)
    }
    expect(vorher).toMatch(/^[34],\d MB\/s$/)
    expect(wechsel).toBeLessThanOrEqual(12) // 15 s, die ersten vier ohne Tempo
  })

  it('kommt nichts mehr an, sagt sie es – und nimmt es zurück, wenn es weitergeht', () => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 100 * MB])
    s.warten(1000)
    s.uploads[0].geladen(30 * MB)
    s.warten(5000)
    expect(klein(s)).toBe('30 MB von 100 MB')
    s.warten(7000)
    expect(klein(s)).toBe('30 MB von 100 MB · stockt seit 12 s')
    expect(s.element('upklein').className).toBe('stockt')
    s.uploads[0].geladen(31 * MB)
    expect(klein(s)).not.toContain('stockt')
    expect(s.element('upklein').className).toBe('')
  })

  it('ganz geschickt, aber noch ohne Antwort, ist kein Stocken', () => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 100 * MB])
    s.uploads[0].geladen(100 * MB)
    s.warten(20_000)
    expect(leiste(s)).toMatchObject({ zahl: '100 %', klein: 'Ganz da – der Rechner legt sie ab' })
  })

  it('beginnt der Browser nach einem Abriss von vorn, tut es der Balken auch', () => {
    const s = oeffne()
    s.hochladen(['Aufnahme.mp4', 100 * MB])
    for (let i = 1; i <= 8; i++) {
      s.warten(1000)
      s.uploads[0].geladen(i * 5 * MB)
    }
    expect(klein(s)).toContain('5,0 MB/s · noch etwa 10 s')
    s.uploads[0].geladen(2 * MB)
    expect(leiste(s)).toMatchObject({ zahl: '2 %', klein: '2,0 MB von 100 MB' })
  })

  it('mehrere Dateien nacheinander; was unterwegs dazukommt, reiht sich ein', () => {
    const s = oeffne()
    s.hochladen(['A.mp4', 10 * MB], ['B.mp4', 10 * MB])
    expect(leiste(s)).toMatchObject({ was: 'Lädt 1/2 · A.mp4' })
    s.hochladen(['C.mp4', 10 * MB])
    expect(s.uploads).toHaveLength(1) // nie zwei zugleich
    expect(leiste(s)).toMatchObject({ was: 'Lädt 1/3 · A.mp4' })
    ganz(s, 'a')
    expect(leiste(s)).toMatchObject({ was: 'Lädt 2/3 · B.mp4', zahl: '0 %' })
    ganz(s, 'b')
    ganz(s, 'c')
    expect(s.uploads.map((u) => u.datei.name)).toEqual(['A.mp4', 'B.mp4', 'C.mp4'])
  })

  it('eine abgewiesene Datei hält die anderen nicht auf, ihr Grund bleibt stehen', () => {
    const s = oeffne()
    s.zustand({ playlist: [], index: -1, maxUploadBytes: 8 * GB })
    s.hochladen(['Riese.mov', 9 * GB], ['Zettel.txt', 1], ['Weg.mp4', MB], ['Gut.mp4', MB])
    s.uploads[0].antwort(415, { ok: false, error: 'Dateityp nicht unterstützt' })
    s.uploads[1].abriss()
    ganz(s, 'gut')
    importe(s, { id: 'gut', fertig: true })
    const fehler = [
      'Riese.mov – zu groß (höchstens 8 GB)',
      'Zettel.txt – Dateityp nicht unterstützt',
      'Weg.mp4 – Verbindung abgebrochen'
    ]
    expect(leiste(s)).toMatchObject({ was: 'Fertig · 1 von 4 Dateien', fehler })
    s.warten(600_000)
    expect(leiste(s)).toMatchObject({ fehler })
  })

  it('derselbe Grund steht nur einmal da', () => {
    const s = oeffne()
    s.hochladen(...Array.from({ length: 5 }, (_, i): [string, number] => [`${i}.jpg`, MB]))
    for (let i = 0; i < 5; i++) s.uploads[i].antwort(507, { error: 'Zu wenig freier Speicher' })
    expect(leiste(s)).toEqual({ fehler: ['0.jpg, 1.jpg und 3 weitere – Zu wenig freier Speicher'] })
  })
})

describe('Danach: was der Rechner damit macht', () => {
  const hochgeladen = (s: Seite, name = 'Clip.mov', auftrag = 'x'): void => {
    s.hochladen([name, 10 * MB])
    ganz(s, auftrag)
  }

  it('das Display muss nur an bleiben, solange noch etwas unterwegs ist', () => {
    const s = oeffne()
    s.hochladen(['A.mov', MB], ['B.mov', MB])
    expect(leiste(s)).toMatchObject({ was: 'Lädt 1/2 · A.mov', wach: WACH })
    ganz(s, 'a')
    expect(leiste(s)).toMatchObject({ was: 'Lädt 2/2 · B.mov', wach: WACH })
    ganz(s, 'b')
    expect(leiste(s)).toMatchObject({ klein: 'Noch 2 Dateien – das macht der Rechner allein' })
    expect(leiste(s)).not.toHaveProperty('wach')
  })

  it('dieselben Schritte wie am Rechner, bis das Medium in der Bibliothek ist', () => {
    const s = oeffne()
    hochgeladen(s)
    const rest = 'Hochgeladen – den Rest macht der Rechner allein'
    // Die erste Meldung ist noch unterwegs
    expect(leiste(s)).toEqual({
      ...{ was: 'Hochgeladen · Clip.mov', zahl: '', klein: rest },
      balken: 'läuft durch'
    })
    const schritte: [HandyImport, string, string, string][] = [
      [{ id: 'x', text: 'Warteschlange', progress: 0 }, 'Warteschlange', '', '0.0%'],
      [{ id: 'x', text: 'Prüft die Datei', progress: null }, 'Prüft die Datei', '', 'läuft durch'],
      [{ id: 'x', text: 'Rechnet um', progress: 0.454 }, 'Rechnet um', '45 %', '45.4%'],
      [{ id: 'x', text: 'Vorschaubild', progress: 1 }, 'Vorschaubild', '', '100.0%']
    ]
    for (const [stand, wort, zahl, balken] of schritte) {
      importe(s, stand)
      expect(leiste(s)).toEqual({ was: `${wort} · Clip.mov`, zahl, klein: rest, balken })
    }
    importe(s, { id: 'x', fertig: true })
    const fertig = { was: 'Fertig · Clip.mov', zahl: '', klein: 'In der Bibliothek' }
    expect(leiste(s)).toEqual({ ...fertig, balken: '100.0%' })
    s.warten(5000)
    expect(leiste(s)).not.toBeNull()
    s.warten(3000)
    expect(leiste(s)).toBeNull()
  })

  it('zeigt die Datei, an der gearbeitet wird, und wie viele es noch sind', () => {
    const s = oeffne()
    s.hochladen(['A.mov', MB], ['B.mov', MB], ['C.mov', MB])
    for (const id of ['a', 'b', 'c']) ganz(s, id)
    const wartet = (id: string): HandyImport => ({ id, text: 'Warteschlange', progress: 0 })
    importe(
      s,
      { id: 'a', fertig: true },
      wartet('b'),
      { id: 'c', text: 'Kopiert', progress: 0.5 },
      wartet('fremd') // von einem anderen Handy
    )
    expect(leiste(s)).toMatchObject({
      was: 'Kopiert · C.mov',
      klein: 'Noch 2 Dateien – das macht der Rechner allein'
    })
    importe(s, ...['a', 'b', 'c'].map((id): HandyImport => ({ id, fertig: true })))
    expect(leiste(s)).toMatchObject({ was: 'Fertig · 3 Dateien' })
  })

  it('scheitert der Import, steht der Grund am Handy, bis ihn jemand wegtippt', () => {
    const s = oeffne()
    hochgeladen(s)
    importe(s, { id: 'x', fehler: GRUND })
    expect(leiste(s)).toEqual({ fehler: [`Clip.mov – ${GRUND}`] })
    s.warten(600_000)
    importe(s, { id: 'x', fehler: GRUND }) // steht am Rechner weiter in der Liste: kein zweites Mal
    expect(leiste(s)).toEqual({ fehler: [`Clip.mov – ${GRUND}`] })
    s.tippen('upweg')
    expect(leiste(s)).toBeNull()
  })

  it('ein doppelter Tipp auf ✕ trifft nicht, was darunter liegt', () => {
    const s = oeffne()
    hochgeladen(s)
    importe(s, { id: 'x', fehler: GRUND })
    const schild = (): boolean => s.element('schild').style.display !== 'none'
    expect(schild()).toBe(false)
    s.tippen('upweg')
    s.warten(250)
    expect(schild()).toBe(true)
    s.warten(100)
    expect(schild()).toBe(false)
  })

  it('neue Dateien räumen die alten Meldungen weg', () => {
    const s = oeffne()
    hochgeladen(s)
    importe(s, { id: 'x', fehler: GRUND })
    s.hochladen(['Neu.mp4', MB])
    expect(leiste(s)).toMatchObject({ was: 'Lädt Neu.mp4' })
    expect(leiste(s)).not.toHaveProperty('fehler')
  })

  it('ein Name mit spitzen Klammern bleibt Text', () => {
    const s = oeffne()
    hochgeladen(s, '<img src=x onerror=alert(1)>.mov')
    importe(s, { id: 'x', fehler: '<script>' })
    expect(leiste(s)).toEqual({
      fehler: ['&lt;img src=x onerror=alert(1)&gt;.mov – &lt;script&gt;']
    })
  })

  it('der Rechner ist schneller als seine Antwort: Der Ausgang geht nicht verloren', () => {
    const s = oeffne()
    s.hochladen(['Foto.jpg', MB])
    importe(s, { id: 'x', fertig: true }) // die Seite weiß noch nicht, dass es ihre ist
    ganz(s, 'x')
    expect(leiste(s)).toMatchObject({ was: 'Fertig · Foto.jpg' })
  })

  it('eine ältere Meldung ohne die neue Datei lässt sie nicht verschwinden', () => {
    const s = oeffne()
    importe(s)
    hochgeladen(s)
    importe(s)
    expect(leiste(s)).toMatchObject({ was: 'Hochgeladen · Clip.mov' })
  })
})

describe('Seite neu geladen oder Verbindung weg', () => {
  const NAME = 'Überblick Bühne.mov'
  /** Hochgeladen, dann neu geladen; `danach` meldet der Rechner beim Verbinden */
  const neuGeladen = (...danach: HandyImport[]): Seite => {
    const speicher = new Map<string, string>()
    const vorher = oeffne(speicher)
    vorher.hochladen([NAME, MB])
    ganz(vorher, 'x')
    const s = oeffne(speicher)
    expect(leiste(s)).toBeNull() // noch nicht verbunden
    s.zustand({ playlist: [], index: -1, importe: danach })
    return s
  }

  it('zeigt weiter, was der Rechner macht – mit dem Namen vom Handy', () => {
    const s = neuGeladen({ id: 'x', text: 'Misst die Lautheit', progress: 0.2 })
    expect(leiste(s)).toMatchObject({ was: `Misst die Lautheit · ${NAME}`, zahl: '20 %' })
  })

  it('erfährt, wie es ausging', () => {
    expect(leiste(neuGeladen({ id: 'x', fertig: true }))).toMatchObject({ was: `Fertig · ${NAME}` })
    expect(leiste(neuGeladen({ id: 'x', fehler: GRUND }))).toEqual({
      fehler: [`${NAME} – ${GRUND}`]
    })
  })

  it('meldet es nur einmal', () => {
    const speicher = new Map<string, string>()
    const eins = oeffne(speicher)
    eins.hochladen([NAME, MB])
    ganz(eins, 'x')
    importe(eins, { id: 'x', fehler: GRUND })
    const zwei = oeffne(speicher)
    zwei.zustand({ playlist: [], index: -1, importe: [{ id: 'x', fehler: GRUND }] })
    expect(leiste(zwei)).toBeNull()
  })

  it('kennt der Rechner sie nicht mehr (App neu gestartet), bleibt nichts stehen', () => {
    expect(leiste(neuGeladen())).toBeNull()
  })

  // Im schlechten WLAN geht das Hochladen gerade noch durch, die Meldungen hängen
  it('hängt danach die Verbindung, wartet sie auf den nächsten Stand', () => {
    const s = oeffne()
    s.zustand({ playlist: [], index: -1, importe: [] })
    s.hochladen(['Clip.mov', MB])
    ganz(s, 'a')
    s.warten(20_000)
    expect(leiste(s)).toMatchObject({ was: 'Hochgeladen · Clip.mov', balken: 'läuft durch' })
    s.zustand({ playlist: [], index: -1, importe: [{ id: 'a', fehler: GRUND }] })
    expect(leiste(s)).toEqual({ fehler: [`Clip.mov – ${GRUND}`] })
  })

  it('startet die App in dieser Zeit neu, bleibt nichts stehen', () => {
    const s = oeffne()
    s.zustand({ playlist: [], index: -1, importe: [] })
    s.hochladen(['Clip.mov', MB])
    ganz(s, 'a')
    s.warten(20_000)
    s.zustand({ playlist: [], index: -1, importe: [] })
    expect(leiste(s)).toBeNull()
  })

  it('was andere hochladen, zeigt dieses Handy nicht', () => {
    const s = oeffne()
    s.zustand({
      ...{ playlist: [], index: -1 },
      importe: [
        { id: 'fremd', text: 'Rechnet um', progress: 0.5 },
        { id: 'alt', fehler: GRUND }
      ]
    })
    expect(leiste(s)).toBeNull()
  })
})
