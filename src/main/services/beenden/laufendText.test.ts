import { describe, expect, it } from 'vitest'
import { laufendesAus, type LaufendStand } from './laufendText'

const ruhig: LaufendStand = {
  player: { ausgabe: false, spielt: false, ndi: false, stream: false },
  uploads: 0,
  timer: { ausgabe: false, laeuft: false, ndi: false, stream: false },
  testbild: false,
  auftraege: 0,
  vorschau: false,
  fernsteuerung: {},
  verbindungen: { atem: null, novastar: false, osc: false },
  renderer: []
}

describe('Was läuft? (Rückfrage beim Beenden)', () => {
  it('nichts läuft – keine Zeile, also keine Rückfrage', () => {
    expect(laufendesAus(ruhig)).toEqual([])
    // ein Fernsteuer-Server ohne verbundenes Gerät zählt nicht
    expect(laufendesAus({ ...ruhig, fernsteuerung: { remote: 0 } })).toEqual([])
  })

  it('nennt jede Ausgabe, Aufträge, verbundene Geräte und Ton im Fenster', () => {
    expect(
      laufendesAus({
        player: { ausgabe: true, spielt: true, ndi: true, stream: false },
        uploads: 2,
        timer: { ausgabe: false, laeuft: true, ndi: false, stream: false },
        testbild: true,
        auftraege: 3,
        vorschau: true,
        fernsteuerung: { remote: 2, 'timer-remote': 1, unbekannt: 1 },
        verbindungen: { atem: 'mischer', novastar: true, osc: true },
        renderer: ['jingle', 'testton']
      })
    ).toEqual([
      'Video-Player: Ausgabe offen, spielt',
      'Video-Player: NDI-Ausgabe',
      'Video-Player: 2 Dateien vom Handy laden noch',
      'Stage-Timer läuft',
      'Testbild-Ausgabe offen',
      '3 Aufträge (Konvertierung, Import, Download oder Video-Generator)',
      'Video-Generator rechnet die Vorschau',
      'Fernsteuerung verbunden: Video-Player (2 Geräte), Stage-Timer (1 Gerät), unbekannt (1 Gerät)',
      'ATEM-Steuerung verbunden',
      'NovaStar-Steuerung verbunden',
      'OSC-Steuerung: Nachrichten in den letzten zehn Minuten',
      'Testton läuft',
      'Jingle-Player spielt'
    ])
  })

  it('Stream des Video-Players (Heimkino schaut zu)', () => {
    expect(
      laufendesAus({
        ...ruhig,
        player: { ausgabe: false, spielt: false, ndi: false, stream: true }
      })
    ).toEqual(['Video-Player: Stream fürs Heimnetz'])
  })

  it('eine Datei lädt noch vom Handy, die Fernsteuerung ist schon aus (B47)', () => {
    expect(laufendesAus({ ...ruhig, uploads: 1 })).toEqual([
      'Video-Player: 1 Datei vom Handy lädt noch'
    ])
  })

  it('Mischer im Probebetrieb und kurz nach einem Abriss (F26)', () => {
    const mit = (atem: LaufendStand['verbindungen']['atem']): string[] =>
      laufendesAus({ ...ruhig, verbindungen: { atem, novastar: false, osc: false } })
    expect(mit('probe')).toEqual(['ATEM-Steuerung verbunden (Probebetrieb)'])
    expect(mit('verloren')).toEqual(['ATEM-Steuerung: Verbindung verloren, wird wieder aufgebaut'])
  })

  it('Einzahl und Ausgabe ohne Wiedergabe', () => {
    expect(
      laufendesAus({
        ...ruhig,
        timer: { ausgabe: true, laeuft: false, ndi: true, stream: true },
        auftraege: 1
      })
    ).toEqual([
      'Stage-Timer: Ausgabe offen',
      'Stage-Timer: NDI-Ausgabe',
      'Stage-Timer: Stream fürs Heimnetz',
      '1 Auftrag (Konvertierung, Import, Download oder Video-Generator)'
    ])
  })
})
