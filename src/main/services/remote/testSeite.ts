// Nachbildung eines Browsers für die Steuerseiten: Das Skript einer Seite läuft hier ohne DOM und
// ohne Netz. Elemente zum Antippen, `mbVerbindung` liefert, was der Test meldet, `fetch` schreibt mit,
// die Uhr stellt der Test (auch die Wecker der Seite), und wie weit ein Upload kommt, bestimmt er.

import { createContext, runInContext } from 'node:vm'
import type { MediaItem } from '@shared/types'

/** Ein Medium für Bibliothek und Playlist; Kennung und Titel setzt der Test */
export const MEDIUM = {
  id: 'A',
  kind: 'image',
  title: 'A',
  durationSec: null
} as unknown as MediaItem

type Handler = (e: unknown) => void

export class Element {
  id = ''
  dataset: Record<string, string> = {}
  style: Record<string, string> = {}
  className = ''
  textContent = ''
  value = ''
  disabled = false
  onclick: Handler | null = null
  kinder: Element[] = []
  eltern: Element | null = null
  handler: Record<string, Handler[]> = {}
  attribute: Record<string, string> = {}
  classList = { add: () => {}, remove: () => {} }
  constructor(public tag = 'div') {}
  get innerHTML(): string {
    return ''
  }
  /** Baut die Elemente mit data-Attributen, Klasse, `disabled` und ihrem eigenen Text nach – genug, um
   *  Knöpfe darin zu lesen und anzutippen */
  set innerHTML(html: string) {
    this.kinder = []
    const offen: Element[] = [this] // das innerste zuerst
    const teile = html.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>([^<]*)/g)
    for (const [, zu, tag, attribute, leer, text] of teile) {
      if (zu) offen.shift()
      else {
        const e = new Element(tag)
        for (const [, k, v] of attribute.matchAll(/data-([\w-]+)="([^"]*)"/g)) e.dataset[k] = v
        e.disabled = /\sdisabled(?=\s|$)/.test(attribute)
        e.className = /\sclass="([^"]*)"/.exec(attribute)?.[1] ?? ''
        offen[0].appendChild(e)
        if (!leer) offen.unshift(e)
      }
      offen[0].textContent += text
    }
  }
  addEventListener(art: string, f: Handler): void {
    ;(this.handler[art] ??= []).push(f)
  }
  appendChild(e: Element): void {
    e.eltern = this
    this.kinder.push(e)
  }
  /** Kennt nur, was die Seiten brauchen: 'button' und '[data-…]' */
  closest(sel: string): Element | null {
    const daten = /^\[data-([\w-]+)\]$/.exec(sel)?.[1]
    if (daten ? daten in this.dataset : sel === this.tag) return this
    return this.eltern?.closest(sel) ?? null
  }
  setAttribute(name: string, wert: string): void {
    this.attribute[name] = wert
  }
  getAttribute(name: string): string | null {
    return this.attribute[name] ?? this.dataset[name.replace(/^data-/, '')] ?? null
  }
}

/** Ein Upload, den die Seite begonnen hat. Was davon ankommt, bestimmt der Test. */
export class Upload {
  upload: { onprogress?: (e: { loaded: number }) => void } = {}
  onload?: () => void
  onerror?: () => void
  status = 0
  responseText = ''
  adresse = ''
  kopf: Record<string, string> = {}
  datei = { name: '', size: 0 }
  open(_art: string, adresse: string): void {
    this.adresse = adresse
  }
  setRequestHeader(name: string, wert: string): void {
    this.kopf[name] = wert
  }
  geladen(bytes: number): void {
    this.upload.onprogress?.({ loaded: bytes })
  }
  antwort(status: number, koerper: unknown): void {
    this.status = status
    this.responseText = JSON.stringify(koerper)
    this.onload?.()
  }
  abriss(): void {
    this.onerror?.()
  }
}

export interface Seite {
  /** Der Rechner schickt seinen ganzen Stand */
  zustand: (s: unknown) => void
  /** … oder eine einzelne Meldung */
  meldung: (type: string, payload: unknown) => void
  /** `vor`: So viele ms liegt der Tipp schon zurück, wenn die Seite ihn verarbeitet (sie hing) */
  tippen: (ziel: string | Element, vor?: number) => void
  element: (id: string) => Element
  /** Die Uhr der Seite (`performance.now`) weiterstellen; fällige Wecker laufen dabei ab */
  warten: (ms: number) => void
  /** Dateien auswählen: Name und Größe */
  hochladen: (...dateien: [string, number][]) => void
  /** Was die Seite davon schickt, das neueste zuletzt */
  uploads: Upload[]
  /** Der Rechner meldet eine neue Bibliothek, die Seite holt sie sich */
  bibliothek: (ids: string) => Promise<void>
  gesendet: string[]
  befehle: () => unknown[]
}

/**
 * Öffnet eine Steuerseite; `zustand()` ist der Stand vom Server, `gesendet` die Befehle. Mit
 * demselben `speicher` (localStorage) noch einmal geöffnet, ist sie neu geladen.
 */
export function oeffnen(html: string, speicher = new Map<string, string>()): Seite {
  const skript = (kennzeichen: string): string => {
    const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
      .map((m) => m[1])
      .find((s) => s.includes(kennzeichen))
    if (!js) throw new Error(`Skript der Seite nicht gefunden: ${kennzeichen}`)
    return js
  }

  const ids = new Map<string, Element>()
  const element = (id: string): Element => {
    let e = ids.get(id)
    if (!e) {
      // Tag, Text und data-Attribute wie im HTML der Seite
      const tag = new RegExp(`<(\\w+)[^>]*\\sid="${id}"[^>]*>([^<]*)`).exec(html)
      e = new Element(tag?.[1])
      e.id = id
      e.textContent = tag?.[2] ?? ''
      for (const [, k, v] of (tag?.[0] ?? '').matchAll(/data-([\w-]+)="([^"]*)"/g)) e.dataset[k] = v
      if (tag?.[0].includes('style="display:none"')) e.style.display = 'none'
      ids.set(id, e)
    }
    return e
  }
  const bereiche = new Map<string, Element>()
  const gesendet: string[] = []
  let zustand: (s: unknown) => void = () => {}
  let nachricht: (m: { type: string; payload?: unknown }) => void = () => {}
  let medien: MediaItem[] = []
  let uhr = 1000
  const uploads: Upload[] = []
  const wecker = new Map<number, { um: number; alle: number; f: () => void }>()
  let weckerNr = 0
  const stelle = (f: () => void, ms: number, alle: number): number => {
    wecker.set(++weckerNr, { um: uhr + ms, alle, f })
    return weckerNr
  }
  const fenster: Record<string, unknown> = {
    document: {
      body: new Element('body'),
      getElementById: element,
      createElement: (tag: string) => new Element(tag),
      querySelector: (sel: string) => {
        if (!bereiche.has(sel)) bereiche.set(sel, new Element())
        return bereiche.get(sel)
      }
    },
    mbVerbindung: (o: {
      onState: (s: unknown) => void
      onMessage?: (m: { type: string }) => void
    }) => {
      zustand = o.onState
      if (o.onMessage) nachricht = o.onMessage
    },
    fetch: (url: string, init?: { body: string }) => {
      if (url === 'api/command' && init) gesendet.push(init.body)
      return Promise.resolve({ json: () => (url === 'api/library' ? medien : []) })
    },
    localStorage: {
      getItem: (k: string) => speicher.get(k) ?? null,
      setItem: (k: string, v: string) => void speicher.set(k, v)
    },
    XMLHttpRequest: class extends Upload {
      send(datei: Upload['datei']): void {
        this.datei = datei
        uploads.push(this)
      }
    },
    confirm: () => true,
    performance: { now: () => uhr },
    setInterval: (f: () => void, ms: number) => stelle(f, ms, ms),
    setTimeout: (f: () => void, ms: number) => stelle(f, ms, 0)
  }
  fenster.window = fenster
  createContext(fenster)
  // Die Sperre gegen den zweiten Tipp steht im gemeinsamen Kopf (remotePwa.ts) und läuft echt mit
  for (const k of ['window.mbTipp=', 'mbVerbindung({']) runInContext(skript(k), fenster)
  return {
    zustand: (s) => zustand(s),
    meldung: (type, payload) => nachricht({ type, payload }),
    tippen: (ziel, vor = 0) => {
      const target = typeof ziel === 'string' ? element(ziel) : ziel
      const e = { target, timeStamp: uhr - vor, stopPropagation: () => {} }
      // ein gesperrter Knopf löst im Browser nichts aus
      if (target.disabled) return
      target.onclick?.(e)
      // danach die Bereiche, die für ihre Knöpfe zuhören: die Eltern (Playlist) und, was die
      // Seite per querySelector holt (.transport)
      const hoeren = [...bereiche.values()]
      for (let x: Element | null = target; x; x = x.eltern) hoeren.push(x)
      for (const x of hoeren) x.handler.click?.forEach((f) => f(e))
    },
    element,
    warten: (ms) => {
      const bis = uhr + ms
      const naechster = (): [number, { um: number; alle: number; f: () => void }] | undefined =>
        [...wecker].filter(([, w]) => w.um <= bis).sort(([, a], [, b]) => a.um - b.um)[0]
      for (let n = naechster(); n; n = naechster()) {
        const [id, w] = n
        uhr = w.um
        if (w.alle) w.um += w.alle
        else wecker.delete(id)
        w.f()
      }
      uhr = bis
    },
    hochladen: (...dateien) => {
      const feld = { files: dateien.map(([name, size]) => ({ name, size })), value: '' }
      element('file').handler.change?.forEach((f) => f.call(feld, {}))
    },
    uploads,
    bibliothek: async (ids) => {
      medien = ids.split(' ').flatMap((id) => (id ? [{ ...MEDIUM, id, title: id }] : []))
      nachricht({ type: 'library' })
      await new Promise((r) => setImmediate(r)) // die Antwort auf „fetch“ ist verarbeitet
    },
    gesendet,
    befehle: () => gesendet.map((b) => JSON.parse(b) as unknown)
  }
}
