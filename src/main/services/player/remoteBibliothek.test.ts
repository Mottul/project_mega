import { describe, expect, it, vi } from 'vitest'
import { oeffnen, type Seite } from '../remote/testSeite'
import { MOBILE_PAGE } from './remotePage'

// Die Bibliothek am Handy lässt sich einklappen (B68). Was von ihr dann noch dasteht, und dass jedes
// Handy es sich selbst merkt. Dass „+ Hochladen“ wirklich an seinem Platz bleibt, sieht erst der
// Browser: e2e/steuerseiten.mjs

vi.mock('electron', () => ({ app: { getPath: () => '/tmp', isPackaged: false } }))

const sichtbar = (s: Seite, id: string): boolean => s.element(id).style.display !== 'none'
/** Was von der Bibliothek zu sehen ist: Liste, Knopf für die Ansicht, Zahl der Medien */
const bibliothek = (s: Seite): Record<string, unknown> => ({
  aufgeklappt: s.element('lib-auf').getAttribute('aria-expanded'),
  liste: sichtbar(s, 'library'),
  // unsichtbar, aber noch da: Fehlte er ganz, verrutschte auf schmalen Handys „+ Hochladen“
  ansicht: sichtbar(s, 'view-toggle') && (s.element('view-toggle').style.visibility || 'da'),
  zahl: s.element('libzahl').textContent
})
const OFFEN = { aufgeklappt: 'true', liste: true, ansicht: 'da', zahl: '' }
const ZU = { aufgeklappt: 'false', liste: false, ansicht: 'hidden' }

describe('Video-Player am Handy: Bibliothek einklappen', () => {
  it('ab Werk offen; ein Tipp klappt sie ein und nennt, wie viele Medien darin sind', async () => {
    const s = oeffnen(MOBILE_PAGE)
    await s.bibliothek('A B C')
    expect(bibliothek(s)).toEqual(OFFEN)
    s.tippen('lib-auf')
    expect(bibliothek(s)).toEqual({ ...ZU, zahl: '3' })
    s.tippen('lib-auf')
    expect(bibliothek(s)).toEqual(OFFEN)
    expect(s.element('library').kinder).toHaveLength(3)
    expect(s.befehle()).toEqual([])
  })

  it('das Handy merkt es sich, auch nach dem Neuladen – ein anderes hat seine eigene Einstellung', async () => {
    const speicher = new Map<string, string>()
    oeffnen(MOBILE_PAGE, speicher).tippen('lib-auf')
    const neu = oeffnen(MOBILE_PAGE, speicher)
    // gleich beim Laden, nicht erst mit den Medien: Sonst stünde sie kurz offen da
    expect(bibliothek(neu)).toEqual({ ...ZU, zahl: '' })
    await neu.bibliothek('A B')
    expect(bibliothek(neu)).toEqual({ ...ZU, zahl: '2' })
    neu.tippen('lib-auf')
    expect(bibliothek(oeffnen(MOBILE_PAGE, speicher))).toEqual(OFFEN)
    expect(bibliothek(oeffnen(MOBILE_PAGE))).toEqual(OFFEN)
  })

  it('eingeklappt zählt sie mit, was dazukommt, und bleibt zu', async () => {
    const s = oeffnen(MOBILE_PAGE)
    await s.bibliothek('A')
    s.tippen('lib-auf')
    s.hochladen(['Neu.jpg', 1000])
    expect(s.uploads).toHaveLength(1)
    await s.bibliothek('A B')
    expect(bibliothek(s)).toEqual({ ...ZU, zahl: '2' })
  })

  // Am Ende der Seite rutscht beim Einklappen alles nach: Unter dem Finger läge ein Titel der Playlist
  it('ein doppelter Tipp trifft nichts, was nachgerückt ist', () => {
    const s = oeffnen(MOBILE_PAGE)
    for (let i = 0; i < 2; i++) {
      expect(sichtbar(s, 'schild')).toBe(false)
      s.tippen('lib-auf')
      s.warten(250)
      expect(sichtbar(s, 'schild')).toBe(true)
      s.warten(100)
    }
    expect(sichtbar(s, 'schild')).toBe(false)
  })
})
