import { describe, expect, it } from 'vitest'
import { computeWall } from './compute'
import { sanitizeLedWallConfig } from './config'
import { analyzePower } from './power'
import { ledWallPrintHtml, type PrintData } from './printHtml'
import { analyzeProcessors } from './processors'

function daten(p: Partial<PrintData> = {}): PrintData {
  const d = computeWall(sanitizeLedWallConfig({ widthM: '2', heightM: '1' })) // 4 × 2 Module
  return {
    ...d,
    projectName: 'Messe <A>',
    customerName: '',
    buildMode: 'stacked',
    sig: [
      [0, 0, 1, 1],
      [0, 0, 1, 1]
    ],
    pwr: [
      [0, 0, 0, 0],
      [-1, -1, -1, -1]
    ],
    sigMeta: { '0': { start: 'bl', axis: 'row' } },
    pwrMeta: {},
    rear: false,
    landscape: true,
    curve: null,
    ...p
  }
}

describe('PDF-Doku der LED-Wall', () => {
  it('Pfeile nur für Ketten mit Verlauf; Marker je Plan eindeutig', () => {
    const { html, fileName } = ledWallPrintHtml(daten())
    expect(html).toContain('<marker id="pdf-S-0"')
    expect(html).not.toContain('pdf-S-1') // S2 ohne Verlauf
    expect(html).not.toContain('pdf-P-') // Strom ohne Verlauf
    expect(html).toContain('Messe &lt;A&gt;')
    expect(fileName).toBe('LEDWall-Messe A.pdf')
  })

  it('Signal: Prozessor, Ports, „B“ bei Backup und Warnung über der Grenze', () => {
    const d = daten({ sigMeta: { '0': { start: 'bl', axis: 'row', backup: {} } } })
    const c = sanitizeLedWallConfig({ widthM: '2', heightM: '1', sig: d.sig, sigMeta: d.sigMeta })
    const [g] = analyzeProcessors([{ id: 'a', name: 'Wand 1', config: c }])
    const { html } = ledWallPrintHtml({ ...d, wallId: 'a', signal: g })
    expect(html).toContain('<h2>Signal: Prozessor und Ports</h2>')
    expect(html).toContain('NovaPro UHD Jr · 8 bit · 60 Hz · Ports 3 von 16')
    expect(html).toContain('<td>1 · B 2</td>')
    expect(html).toContain('<g data-backup="0">')
    // ohne Analyse keine Tabelle (z. B. ohne Ketten)
    expect(ledWallPrintHtml(daten()).html).not.toContain('Prozessor und Ports')
  })

  it('Glasfaser: Boxen an OPT1, Hot-Backup speist vom selben Port der zweiten Box', () => {
    const d = daten()
    const c = sanitizeLedWallConfig({
      widthM: '2',
      heightM: '1',
      sig: d.sig,
      fiber: { box: 'cvt10', variant: 'M', redundancy: 'hot-backup', lengthM: 80 }
    })
    const [g] = analyzeProcessors([{ id: 'a', name: 'Wand 1', config: c }])
    const { html } = ledWallPrintHtml({ ...d, wallId: 'a', signal: g })
    expect(html).toContain(
      'Glasfaser: CVT10-M · 2 Boxen · 2 Fasern à 80 m · Hot-Backup (zweite CVT10) – Box A an OPT1 (Ports 1, 2), Box A′ an OPT3'
    )
    expect(html).toContain('<td>1 · B 1 (2. CVT10)</td>')
  })

  it('Strom: Netz, Kreis und Phase je Kette (Vorschlag in Klammern), IMs je Modul', () => {
    const d = daten()
    const ohne = ledWallPrintHtml(d).html
    expect(ohne).not.toContain('Strom: Kreise und Phasen')
    expect(ohne).toContain('<th>IMs je Modul</th><td>4 (2 × 2)</td>')
    const power = analyzePower({
      moduleKey: '496-2,0',
      pwr: d.pwr,
      pwrMeta: { '0': { circuit: 'F<3>' } },
      mains: { voltage: 230, breakerA: 16 }
    })
    const { html } = ledWallPrintHtml({ ...d, power })
    expect(html).toContain('Strom: Kreise und Phasen')
    expect(html).toContain('Netz 230 V · Absicherung 16 A je Kreis · höchstens 20 Module je Kreis')
    expect(html).toContain('<td>P1</td><td>4</td><td>3,1 A</td><td>F&lt;3&gt; · (L1)</td>')
    expect(html).toContain('Phase in Klammern: Vorschlag')
  })

  it('Ansicht von hinten: Hinweis und gespiegelte Pläne mit Spaltennummern', () => {
    const vorne = ledWallPrintHtml(daten()).html
    const hinten = ledWallPrintHtml(daten({ rear: true })).html
    expect(vorne).not.toContain('Ansicht von hinten')
    expect(hinten).toContain('Ansicht von hinten – Publikum auf der anderen Seite')
    // Start von S1 unten links (vorne) liegt von hinten rechts: anderer Kreis-Mittelpunkt
    const start = (h: string): string | undefined => /<circle cx="([\d.]+)"/.exec(h)?.[1]
    expect(start(vorne)).not.toBe(start(hinten))
  })

  it('Vorgabe Radius (F30): Radius und Abweichung in der Zeile unter „Curving“', () => {
    const curve = {
      modeLabel: 'Kreissegment',
      mods: 12,
      angles: [5, 5, 5, 5, 5, 7.5, 7.5, 5, 5, 5, 5, 5],
      footprintW: 5.66,
      footprintD: 0.95,
      radius: { wert: 5, abweichung: 0.0262 },
      svg: ''
    }
    const { html } = ledWallPrintHtml(daten({ curve }))
    expect(html).toContain('12 Module/Reihe · Radius 5 m (± 2,6 cm) · belegte Fläche 5,66 × 0,95 m')
    const genau = { ...curve, radius: { wert: 2.865, abweichung: 0.0001 } }
    expect(ledWallPrintHtml(daten({ curve: genau })).html).toContain('Radius 2,865 m (genau)')
  })

  it('Zahlen mit Komma: Pixelabstand, Wandgröße, Gewicht, Ampere, Fläche, Winkel-Pillen (B15)', () => {
    const curve = {
      modeLabel: 'Kreissegment',
      mods: 4,
      angles: [2.5, 5, 5, 2.5],
      footprintW: 1.98,
      footprintD: 0.6,
      svg: ''
    }
    const { html } = ledWallPrintHtml(daten({ buildMode: 'flying', curve }))
    expect(html).toContain('<span class="ap" style="color:#b8860b;background:#fdf6dd">2,5°</span>')
    expect(html).toContain('<span class="ap" style="color:#b8860b;background:#fdf6dd">5°</span>')
    expect(html).toContain('belegte Fläche 1,98 × 0,60 m')
    expect(html).not.toContain('Radius')
    expect(html).toContain('(PP 2,06 mm, IP40)')
    expect(html).toContain('<td>1,984 × 0,992 m</td>')
    // Nirgends eine Zahl mit Punkt vor einer Einheit (das Datum und „6.000:1“ sind keine).
    const text = html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '\n')
    expect(text.match(/\d\.\d+\s?(?:m|mm|kg|A|W|°)(?![\wäöü])/g)).toBeNull()
  })
})
