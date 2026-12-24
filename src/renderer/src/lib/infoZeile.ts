// Info-Zeile in der Kopfzeile (B34): Name und kurze Erklärung des Elements unter der Maus oder im
// Fokus – wie die Info-Ansicht in MadMapper oder Ableton. Eine Quelle für den Text, nichts doppelt
// gepflegt: Vom Element aus aufwärts gewinnt das nächste mit Beschreibung. Die Bausteine
// (Field, Checkbox, FieldRow, Readout …) legen Beschriftung und ⓘ-Text als `data-info-name` und
// `data-info` an ihre Hülle; sonst zählen `title`, `aria-label` und der sichtbare Text.
//
// Rein und ohne DOM-Typen, damit der Test ohne Browser läuft – der Hook reicht echte Elemente
// durch, die diese Schnittstelle von selbst erfüllen.

export interface InfoKnoten {
  tagName: string
  getAttribute(name: string): string | null
  parentElement: InfoKnoten | null
  textContent: string | null
}

export interface Info {
  name: string
  text: string | null
}

const INTERAKTIV_TAG = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY'])
const INTERAKTIV_ROLLE = new Set([
  'button',
  'tab',
  'switch',
  'checkbox',
  'radio',
  'slider',
  'option',
  'menuitem',
  'menuitemradio',
  'menuitemcheckbox',
  'link',
  'combobox',
  'spinbutton'
])

/** Wie weit über dem Bedienelement noch eine Erklärung gesucht wird (Hülle eines Felds) */
const SUCHE_NACH_OBEN = 6
const MAX_TIEFE = 16
const MAX_NAME = 60
const MAX_TEXT = 160

function interaktiv(k: InfoKnoten): boolean {
  if (INTERAKTIV_TAG.has(k.tagName)) return true
  if (k.tagName === 'A' && k.getAttribute('href') != null) return true
  const rolle = k.getAttribute('role')
  return rolle != null && INTERAKTIV_ROLLE.has(rolle)
}

function sauber(s: string | null | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim()
}

function kuerzen(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s
}

/** Kurzformen mit Punkt, die einen Satz nicht beenden (kürzere als vier Buchstaben ohnehin nicht) */
const ABKUERZUNGEN = new Set(['inkl', 'evtl', 'bspw', 'zzgl', 'insb', 'bezügl', 'Abschn'])

/**
 * Der erste Satz einer Erklärung. Ein Punkt beendet ihn nur nach einem Wort mit mindestens vier
 * Buchstaben, einer Abkürzung aus Großbuchstaben („NAS.“), einer Ziffer oder einem
 * Anführungszeichen – sonst schnitte „z. B.“, „ca.“ oder „3 s.“ mitten hinein. Lange Sätze werden
 * gekürzt: Die ganze Erklärung steht weiter hinter dem ⓘ.
 */
export function ersterSatz(text: string): string {
  const t = sauber(text)
  for (const m of t.matchAll(/([\p{L}\d“”"')]+)([.!?])(?=\s|$)/gu)) {
    const wort = m[1]
    const ende = (m.index ?? 0) + m[0].length
    const satzende =
      m[2] !== '.' ||
      /[\d“”"')]$/u.test(wort) ||
      /^\p{Lu}{2,}$/u.test(wort) ||
      (/\p{L}{4,}$/u.test(wort) && !ABKUERZUNGEN.has(wort))
    if (satzende) return kuerzen(t.slice(0, ende), MAX_TEXT)
  }
  return kuerzen(t, MAX_TEXT)
}

/** Ein Bedienelement, das nur „Erklärung zu „X““ heißt (das ⓘ selbst), nennt X als Namen */
function ohneErklaerungZu(name: string): string {
  const m = /^Erklärung zu „(.+)“$/.exec(name)
  return m ? m[1] : name
}

/**
 * Name und Erklärung für das Element `start` (unter der Maus oder im Fokus); null, wenn es
 * nichts zu sagen gibt – leerer Platz, reiner Text oder ein Bereich mit `data-info-aus`.
 */
export function beschreibe(start: InfoKnoten | null): Info | null {
  let ziel: InfoKnoten | null = null
  let name: string | null = null
  let text: string | null = null
  let ueberZiel = 0
  let amKnopf = false
  for (let k = start, tiefe = 0; k && tiefe < MAX_TIEFE; k = k.parentElement, tiefe++) {
    // modale Dialoge decken die Kopfzeile ab: Die Zeile änderte sich unsichtbar dahinter
    if (k.getAttribute('data-info-aus') != null || k.getAttribute('aria-modal') === 'true') {
      return null
    }
    const di = k.getAttribute('data-info')
    const dn = k.getAttribute('data-info-name')
    if (!ziel) {
      if (interaktiv(k) || di || dn || k.getAttribute('title')) ziel = k
      else continue
    } else {
      ueberZiel++
      if (ueberZiel > SUCHE_NACH_OBEN) break
      if (interaktiv(k)) {
        // nicht in ein anderes Bedienelement weitersuchen (Knopf in einer klickbaren Zeile) – ein
        // bloßer `title` gehört aber zu dem Knopf um ihn herum (Titel in einer Zeile der Playlist)
        if (interaktiv(ziel)) break
        amKnopf = true
      }
    }
    if (di && !text) text = ersterSatz(di)
    if (dn && !name) name = sauber(dn)
    if ((name && text) || amKnopf) break
  }
  if (!ziel) return null
  if (!name) {
    const aria = sauber(ziel.getAttribute('aria-label'))
    const sichtbar = sauber(ziel.textContent)
    const titel = sauber(ziel.getAttribute('title'))
    name = aria || (sichtbar && sichtbar.length <= MAX_NAME ? sichtbar : '') || titel || null
  }
  if (!name) return null
  name = kuerzen(ohneErklaerungZu(name), MAX_NAME)
  if (!text) {
    const titel = sauber(ziel.getAttribute('title'))
    if (titel && titel !== name) text = ersterSatz(titel)
  }
  return { name, text: text && text !== name ? text : null }
}

/** Gleiche Anzeige – dann kein neuer Zustand (die Maus bewegt sich ständig) */
export function gleicheInfo(a: Info | null, b: Info | null): boolean {
  return a === b || (!!a && !!b && a.name === b.name && a.text === b.text)
}
