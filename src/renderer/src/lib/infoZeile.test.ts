import { describe, expect, it } from 'vitest'
import { beschreibe, ersterSatz, gleicheInfo, type InfoKnoten } from './infoZeile'

/** Kleiner Ersatz für ein DOM-Element: Tag, Attribute, Text, Kinder */
function el(
  tagName: string,
  attrs: Record<string, string> = {},
  kinder: (InfoKnoten | string)[] = []
): InfoKnoten {
  const k: InfoKnoten = {
    tagName,
    getAttribute: (n) => (n in attrs ? attrs[n] : null),
    parentElement: null,
    textContent: kinder.map((c) => (typeof c === 'string' ? c : c.textContent)).join('')
  }
  for (const c of kinder) if (typeof c !== 'string') c.parentElement = k
  return k
}

describe('ersterSatz', () => {
  it('schneidet nach dem ersten Satz, nicht bei „z. B.“ oder „ca.“', () => {
    expect(ersterSatz('Dauer des Übergangs. Null schneidet hart.')).toBe('Dauer des Übergangs.')
    expect(ersterSatz('Ein Ordner, z. B. auf dem NAS. Mehr dazu …')).toBe(
      'Ein Ordner, z. B. auf dem NAS.'
    )
    expect(ersterSatz('Läuft ca. 3 s. Dann aus.')).toBe('Läuft ca. 3 s. Dann aus.')
    expect(ersterSatz('Bis 120 Hz. Darüber nicht.')).toBe('Bis 120 Hz. Darüber nicht.')
    expect(ersterSatz('Ohne Punkt am Ende')).toBe('Ohne Punkt am Ende')
    expect(ersterSatz('Gilt inkl. Ton. Rest.')).toBe('Gilt inkl. Ton. Rest.')
    expect(ersterSatz('Läuft immer! Auch verdeckt.')).toBe('Läuft immer!')
    expect(ersterSatz('Name „Bühne“. Danach mehr.')).toBe('Name „Bühne“.')
  })

  it('kürzt sehr lange Sätze', () => {
    const t = ersterSatz('Wort '.repeat(60))
    expect(t.length).toBeLessThanOrEqual(160)
    expect(t.endsWith('…')).toBe(true)
  })
})

describe('beschreibe', () => {
  it('Knopf mit Text und title: Name aus dem Text, Erklärung aus dem title', () => {
    const icon = el('svg')
    const knopf = el('BUTTON', { title: 'Gesperrt starten, ohne Zurück. Mehr …' }, [
      icon,
      'Kundenansicht'
    ])
    el('HEADER', {}, [knopf])
    expect(beschreibe(icon)).toEqual({
      name: 'Kundenansicht',
      text: 'Gesperrt starten, ohne Zurück.'
    })
  })

  it('Symbol-Knopf: Name aus aria-label, title gleich dem Namen gibt keine Erklärung', () => {
    const knopf = el('BUTTON', { 'aria-label': 'Schließen', title: 'Schließen' })
    expect(beschreibe(knopf)).toEqual({ name: 'Schließen', text: null })
  })

  it('Feld: Beschriftung und erster Satz des ⓘ aus der Hülle', () => {
    const input = el('INPUT', { type: 'number' })
    const huelle = el(
      'DIV',
      { 'data-info-name': 'Überblenden', 'data-info': 'Dauer des Übergangs. 0 schneidet.' },
      [el('LABEL', {}, [el('SPAN', {}, ['Überblenden']), input])]
    )
    el('SECTION', { 'data-info': 'Abschnitt' }, [huelle])
    expect(beschreibe(input)).toEqual({ name: 'Überblenden', text: 'Dauer des Übergangs.' })
  })

  it('Auswahlliste im Feld: Name aus der Hülle, nicht der Text aller Optionen', () => {
    const select = el('SELECT', {}, [el('OPTION', {}, ['Eins']), el('OPTION', {}, ['Zwei'])])
    el('DIV', { 'data-info-name': 'Zielsystem' }, [el('LABEL', {}, [select])])
    expect(beschreibe(select)).toEqual({ name: 'Zielsystem', text: null })
  })

  it('das ⓘ selbst nennt das Feld, zu dem es gehört', () => {
    const tip = el('BUTTON', { 'aria-label': 'Erklärung zu „Pegel“' })
    el('DIV', { 'data-info': 'Höchstens −6 dBFS.' }, [tip])
    expect(beschreibe(tip)).toEqual({ name: 'Pegel', text: 'Höchstens −6 dBFS.' })
  })

  it('leerer Platz in einer Feld-Hülle beschreibt das Feld', () => {
    const luecke = el('SPAN')
    el('DIV', { 'data-info-name': 'Ton', 'data-info': 'Ausgabegerät.' }, [luecke])
    expect(beschreibe(luecke)).toEqual({ name: 'Ton', text: 'Ausgabegerät.' })
  })

  it('sucht nicht über ein anderes Bedienelement hinweg', () => {
    const innen = el('BUTTON', {}, ['Löschen'])
    el('DIV', { role: 'button', 'data-info': 'Ganze Zeile.' }, [innen])
    expect(beschreibe(innen)).toEqual({ name: 'Löschen', text: null })
  })

  it('ein title im Knopf (abgeschnittener Titel einer Zeile) gehört zu diesem Knopf', () => {
    const titel = el('SPAN', { title: 'Intro.mp4' }, ['Intro.mp4'])
    const knopf = el(
      'BUTTON',
      { 'data-info-name': 'Intro.mp4', 'data-info': 'Springt zu diesem Titel. Mehr …' },
      ['1', titel]
    )
    el('LI', { 'data-info': 'Ganze Zeile.' }, [knopf])
    const soll = { name: 'Intro.mp4', text: 'Springt zu diesem Titel.' }
    expect(beschreibe(titel)).toEqual(soll)
    expect(beschreibe(knopf)).toEqual(soll)
    // ohne Erklärung am Knopf sucht er nicht darüber hinaus weiter
    const nackt = el('SPAN', { title: 'Intro.mp4' }, ['Intro.mp4'])
    el('LI', { 'data-info': 'Ganze Zeile.' }, [el('BUTTON', {}, [nackt])])
    expect(beschreibe(nackt)).toEqual({ name: 'Intro.mp4', text: null })
  })

  it('reiner Text und data-info-aus geben nichts', () => {
    const text = el('P', {}, ['Nur ein Absatz'])
    el('MAIN', {}, [text])
    expect(beschreibe(text)).toBeNull()
    const zeile = el('BUTTON', {}, ['X'])
    el('DIV', { 'data-info-aus': '' }, [zeile])
    expect(beschreibe(zeile)).toBeNull()
    expect(beschreibe(null)).toBeNull()
  })

  it('langer sichtbarer Text wird nicht zum Namen, dann zählt der title', () => {
    const lang = el('A', { href: '#', title: 'Handbuch öffnen' }, ['x'.repeat(80)])
    expect(beschreibe(lang)).toEqual({ name: 'Handbuch öffnen', text: null })
  })
})

describe('gleicheInfo', () => {
  it('vergleicht Inhalt', () => {
    expect(gleicheInfo({ name: 'a', text: null }, { name: 'a', text: null })).toBe(true)
    expect(gleicheInfo({ name: 'a', text: null }, { name: 'a', text: 'b' })).toBe(false)
    expect(gleicheInfo(null, null)).toBe(true)
    expect(gleicheInfo(null, { name: 'a', text: null })).toBe(false)
  })
})
