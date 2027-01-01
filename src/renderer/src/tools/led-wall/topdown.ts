// Draufsicht (von oben) als SVG-Markup-STRING – damit App-Vorschau, PDF-Export und
// Curving-Rechner pixelgenau dieselbe Grafik zeigen. Module als Polygone (gebogen gold, gerade
// türkis), Winkel je Modul oder je Gruppe; optional Sehne und Stichhöhe als Maße.
//
// B29: Gebaut wird in Bildschirm-Pixeln (viewBox in px, Maßstab px je Meter) – Schrift, Abstände
// und Ränder sind so auf jeder Wandgröße gleich groß, und der Rand ergibt sich aus dem, was dort
// steht (nichts wird abgeschnitten, auch nicht bei 20 m Breite). Keine Beschriftung überlappt
// eine andere, ein Modul oder eine Linie: Die Winkel stehen außerhalb der Kurve, die Stichhöhe
// ist eine Maßlinie rechts neben der Wand. Passt es nicht, wird in Stufen vereinfacht (STUFEN).
// Läuft auch in der Handy-PWA (Curving-Rechner): kein `api`, nichts außer ./math und
// ./beschriftung einbinden.

import {
  polygonTrifft,
  streckeTrifft,
  textKasten,
  ueberlappt,
  umschliessend,
  weiter,
  ZEILE_EM,
  type Kasten
} from './beschriftung'
import { computeModuleShapes, measureArc, winkelGruppen, type Pt } from './math'

const GOLD = '#eab308'
const TEAL = '#14b8a6'
const RED = '#ef4444'
const VIOLET = '#8b5cf6'
const GRAU = '#8a8a99'

export interface TopDownOptions {
  showChord?: boolean
  chordHorizontal?: boolean
  chordLabel?: number | null
  /** Stichhöhe als Maßlinie neben der Wand – nur mit waagrechter Sehne */
  sagLabel?: number | null
  maxPx?: number // max. Renderbreite in px (Vorschau ~620, PDF kleiner)
  /** max. Renderhöhe in px – die Arbeitsfläche passt die Draufsicht in Breite UND Höhe ein */
  maxHeightPx?: number
  /** ganze verfügbare Fläche nutzen statt der Faustgröße (110 px je Meter, mind. 280 px) */
  fill?: boolean
  audienceLabel?: boolean
  /** So groß bleibt die Wand mit Winkeln und „Publikum“ mindestens, gemessen an ihrer Größe ganz
   *  ohne (Vorgabe `WAND_MIN`) – mehr, wo die Größe zählt und die Winkel auch daneben stehen */
  wandMin?: number
}

/** Schriftgrößen (px): Winkel und Maße */
const WINKEL_PX = 13
const MASS_PX = 14

/** Abstände (px) */
const ABSTAND = {
  /** Wand → Winkel, entlang der Normalen */
  winkel: 3,
  /** Beschriftung ↔ Beschriftung, Modul, Linie: mindestens so viel Luft */
  luft: 2,
  /** zwischen zwei Winkeln: knapper gesetzt läsen sie sich wie ein Band aus Ziffern („5° 5° 5°“) */
  winkelLuft: 6,
  /** um die ganze Zeichnung (Kantenglättung, Konturen) */
  rand: 2,
  /** Wand bzw. Winkel → Maßlinie */
  mass: 8,
  /** Hilfslinien ragen so weit über die Maßlinie hinaus */
  ueberstand: 3,
  /** Maßlinie → „h: …“ */
  text: 6,
  /** Sehne → ihre Beschriftung */
  sehne: 4,
  /** Zeichnung → „↓ Publikum“ */
  publikum: 6,
  /** Länge einer Pfeilspitze */
  pfeil: 6
}

/**
 * Was die Zeichnung zeigt, vom Vollständigen zum Kargen – die erste Stufe, in der nichts
 * überlappt, gilt. Passen die Winkel nicht einzeln, steht je Gruppe gleicher Winkel eine
 * Beschriftung („12 × 2,5°“); „↓ Publikum“ fällt vor den Winkeln weg, die Winkel zuletzt (sie
 * stehen im Rechner in der Zeile darunter, im Konfigurator und im PDF in der Winkelverteilung).
 * Sehne und Stichhöhe fallen nie weg: Sie stehen neben der Wand im Rand.
 */
const STUFEN: { winkel: 'einzeln' | 'gruppe' | 'keine'; publikum: boolean }[] = [
  { winkel: 'einzeln', publikum: true },
  { winkel: 'gruppe', publikum: true },
  { winkel: 'einzeln', publikum: false },
  { winkel: 'gruppe', publikum: false },
  { winkel: 'keine', publikum: true },
  { winkel: 'keine', publikum: false }
]
type Stufe = (typeof STUFEN)[number]

/** Mehr Winkel prüft die Zeichnung nicht einzeln – auf 620 px passen ohnehin nicht mehr */
const WINKEL_MAX = 160

/** Eine Stufe gilt nur, wenn die Wand darin mindestens halb so groß ist wie ganz ohne
 *  Winkel und „Publikum“ (Vorgabe für `wandMin`) */
const WAND_MIN = 0.5

function esc(n: number): string {
  return (Math.round(n * 100) / 100).toString()
}

/** Zahl für eine Beschriftung, mit Komma wie überall in der App: höchstens `digits` Stellen und
 *  ohne überflüssige Nullen („2,5°“, „5°“), mit `fest` immer alle Stellen („Sehne: 5,893 m“).
 *  Nicht `esc` – das schreibt Koordinaten fürs SVG und braucht den Punkt. */
function zahl(n: number, digits: number, fest = false): string {
  return n.toLocaleString('de-DE', {
    minimumFractionDigits: fest ? digits : 0,
    maximumFractionDigits: digits
  })
}

const grad = (a: number): string => `${zahl(Math.abs(a), 2)}°`

interface Modul {
  frontPts: Pt[]
  backPts: Pt[]
  angle: number
}

/** Ort und Richtung einer Winkel-Beschriftung (in Metern): am Rand des Moduls, der außen liegt */
interface Anker {
  text: string
  p: Pt
  /** nach außen, Länge 1 */
  n: Pt
}

/** Alles, was nicht vom Maßstab abhängt (in Metern, Sehne schon waagrecht gedreht) */
interface Geometrie {
  module: Modul[]
  /** Kasten um alle Module (m) */
  kasten: Kasten
  einzeln: Anker[]
  gruppen: Anker[]
  sehne: { a: Pt; b: Pt; text: string | null } | null
  mass: { scheitel: Pt; y: number; ende: Pt; text: string } | null
  publikum: boolean
}

/**
 * Punkt j der Kante eines gebogenen Moduls, die außen liegt, und die Richtung nach außen (weg
 * vom Krümmungsmittelpunkt). Die Rückseite (Modultiefe) liegt bei positivem Winkel auf der Seite,
 * zu der sich die Wand biegt – außen ist dann die Vorderkante, bei negativem die Rückseite.
 */
function aussen(m: Modul, j: number): { p: Pt; n: Pt } {
  const f = m.frontPts[j]
  const b = m.backPts[j]
  const len = Math.hypot(b.x - f.x, b.y - f.y) || 1
  const u = { x: (b.x - f.x) / len, y: (b.y - f.y) / len }
  return m.angle > 0 ? { p: f, n: { x: -u.x, y: -u.y } } : { p: b, n: u }
}

function geometrie(angles: number[], opts: TopDownOptions): Geometrie {
  const shapes = computeModuleShapes(angles)
  const measured = measureArc(shapes)
  const rot = opts.chordHorizontal ? -measured.chordAngle : 0
  const tx = (p: Pt): Pt => {
    const x = p.x - measured.first.x
    const y = p.y - measured.first.y
    return { x: x * Math.cos(rot) - y * Math.sin(rot), y: x * Math.sin(rot) + y * Math.cos(rot) }
  }
  const module: Modul[] = shapes.map((s) => ({
    frontPts: s.frontPts.map(tx),
    backPts: s.backPts.map(tx),
    angle: s.angle
  }))
  const kasten = umschliessend(module.flatMap((m) => [...m.frontPts, ...m.backPts]))

  // Winkel: einzeln mittig am Modul; je Gruppe mittig an der Gruppe – bei gerader Anzahl an der
  // Fuge zwischen den beiden mittleren Modulen
  const einzeln: Anker[] = []
  module.forEach((m) => {
    if (m.angle !== 0) einzeln.push({ text: grad(m.angle), ...aussen(m, m.frontPts.length >> 1) })
  })
  const gruppen: Anker[] = []
  let start = 0
  for (const g of winkelGruppen(angles)) {
    if (g.winkel !== 0) {
      const text = g.anzahl > 1 ? `${g.anzahl} × ${grad(g.winkel)}` : grad(g.winkel)
      const m = module[start + ((g.anzahl - 1) >> 1)]
      const j = g.anzahl % 2 ? m.frontPts.length >> 1 : m.frontPts.length - 1
      gruppen.push({ text, ...aussen(m, j) })
    }
    start += g.anzahl
  }

  const first = module[0].frontPts[0]
  const lastM = module[module.length - 1]
  const last = lastM.frontPts[lastM.frontPts.length - 1]
  const sehne = opts.showChord
    ? {
        a: first,
        b: last,
        text: opts.chordLabel != null ? `Sehne: ${zahl(opts.chordLabel, 3, true)} m` : null
      }
    : null
  let mass: Geometrie['mass'] = null
  if (opts.showChord && opts.chordHorizontal && opts.sagLabel != null) {
    const y = (first.y + last.y) / 2
    let scheitel = first
    for (const m of module) {
      for (const p of m.frontPts) if (Math.abs(p.y - y) > Math.abs(scheitel.y - y)) scheitel = p
    }
    mass = {
      scheitel,
      y,
      ende: last.x >= first.x ? last : first,
      text: `h: ${zahl(opts.sagLabel, 3, true)} m`
    }
  }
  return {
    module,
    kasten,
    einzeln,
    gruppen,
    sehne,
    mass,
    publikum: opts.audienceLabel !== false && !opts.chordHorizontal
  }
}

interface Text {
  text: string
  x: number
  y: number
  anker: 'start' | 'middle'
  px: number
  farbe: string
  gewicht: number
  kasten: Kasten
}
interface Strich {
  a: Pt
  b: Pt
  farbe: string
  breite: number
  strich?: string
}
/** Die Zeichnung in einem Maßstab (px), ohne die Module */
interface Plan {
  s: number
  texte: Text[]
  striche: Strich[]
  pfeile: Pt[][]
  /** sichtbarer Bereich samt Rand */
  rahmen: Kasten
}

function text(
  t: string,
  x: number,
  y: number,
  px: number,
  farbe: string,
  gewicht: number,
  anker: 'start' | 'middle' = 'middle'
): Text {
  return { text: t, x, y, anker, px, farbe, gewicht, kasten: textKasten(x, y, t, px, anker) }
}

function verschiebe(t: Text, dy: number): void {
  t.y += dy
  t.kasten = { ...t.kasten, y0: t.kasten.y0 + dy, y1: t.kasten.y1 + dy }
}

/** Pfeilspitze bei `spitze`, Richtung `dy` (−1 nach oben, 1 nach unten) */
function pfeil(spitze: Pt, dy: number): Pt[] {
  const y = spitze.y - dy * ABSTAND.pfeil
  return [spitze, { x: spitze.x - 2.5, y }, { x: spitze.x + 2.5, y }]
}

/** Die Zeichnung im Maßstab `s` (px je m) in einer Stufe */
function plane(g: Geometrie, s: number, stufe: Stufe): Plan {
  const P = (p: Pt): Pt => ({ x: p.x * s, y: p.y * s })
  // Kontur der Module ~1,4 px
  const module = weiter(
    { x0: g.kasten.x0 * s, y0: g.kasten.y0 * s, x1: g.kasten.x1 * s, y1: g.kasten.y1 * s },
    1
  )
  const anker = stufe.winkel === 'einzeln' ? g.einzeln : stufe.winkel === 'gruppe' ? g.gruppen : []
  const winkel = anker.map((a) => {
    const k = textKasten(0, 0, a.text, WINKEL_PX)
    // so weit hinaus, dass der Kasten ganz außerhalb der Tangente liegt
    const d =
      ABSTAND.winkel + (Math.abs(a.n.x) * (k.x1 - k.x0) + Math.abs(a.n.y) * (k.y1 - k.y0)) / 2
    return text(a.text, a.p.x * s + a.n.x * d, a.p.y * s + a.n.y * d, WINKEL_PX, GOLD, 700)
  })
  const texte: Text[] = [...winkel]
  const striche: Strich[] = []
  const pfeile: Pt[][] = []

  if (g.sehne) {
    const a = P(g.sehne.a)
    const b = P(g.sehne.b)
    striche.push({ a, b, farbe: RED, breite: 2, strich: '8 5' })
    if (g.sehne.text) {
      const y = Math.max(a.y, b.y) + ABSTAND.sehne + (ZEILE_EM * MASS_PX) / 2
      texte.push(text(g.sehne.text, (a.x + b.x) / 2, y, MASS_PX, RED, 600))
    }
  }

  if (g.mass) {
    // Maßlinie wie in einer technischen Zeichnung: Hilfslinien vom Scheitel und von der Sehne
    // nach rechts über das Ende der Wand hinaus, dazwischen die Maßlinie, daneben „h“
    const sch = P(g.mass.scheitel)
    const yc = g.mass.y * s
    const oben = Math.min(sch.y, yc)
    const unten = Math.max(sch.y, yc)
    // Winkel, die die Hilfslinie am Scheitel kreuzen würden, rücken nach außen darüber – mit so
    // viel Abstand, wie die Prüfung verlangt (Luft und Strichstärke, `ueberlappung`)
    const aufwaerts = sch.y < yc
    const frei = ABSTAND.luft + 1.5
    for (const t of winkel) {
      if (t.kasten.x1 <= sch.x) continue
      if (t.kasten.y1 > sch.y - frei && t.kasten.y0 < sch.y + frei) {
        verschiebe(t, aufwaerts ? sch.y - frei - t.kasten.y1 : sch.y + frei - t.kasten.y0)
      }
    }
    const eng = unten - oben < 2 * ABSTAND.pfeil + 4 // Pfeile dann von außen
    const ueber = eng ? ABSTAND.pfeil + 3 : 0
    const mitte = (oben + unten) / 2
    const hH = ZEILE_EM * MASS_PX
    const band0 = Math.min(oben - ueber, mitte - hH / 2) - ABSTAND.luft
    const band1 = Math.max(unten + ueber, mitte + hH / 2) + ABSTAND.luft
    let rechts = module.x1
    for (const t of winkel) {
      if (t.kasten.y1 > band0 && t.kasten.y0 < band1) rechts = Math.max(rechts, t.kasten.x1)
    }
    const x = rechts + ABSTAND.mass
    const xe = x + ABSTAND.ueberstand
    const ende = P(g.mass.ende)
    striche.push(
      { a: { x: sch.x, y: sch.y }, b: { x: xe, y: sch.y }, farbe: VIOLET, breite: 1 },
      { a: { x: ende.x + 2, y: yc }, b: { x: xe, y: yc }, farbe: VIOLET, breite: 1 },
      { a: { x, y: oben - ueber }, b: { x, y: unten + ueber }, farbe: VIOLET, breite: 1.2 }
    )
    pfeile.push(pfeil({ x, y: oben }, eng ? 1 : -1), pfeil({ x, y: unten }, eng ? -1 : 1))
    texte.push(text(g.mass.text, x + ABSTAND.text, mitte, MASS_PX, VIOLET, 600, 'start'))
  }

  if (g.publikum && stufe.publikum) {
    const y = Math.max(module.y1, ...winkel.map((t) => t.kasten.y1)) + ABSTAND.publikum
    texte.push(
      text(
        '↓ Publikum',
        (module.x0 + module.x1) / 2,
        y + (ZEILE_EM * MASS_PX) / 2,
        MASS_PX,
        GRAU,
        400
      )
    )
  }

  const rahmen = weiter(
    umschliessend(
      [...striche.flatMap((l) => [l.a, l.b]), ...pfeile.flat()],
      [module, ...texte.map((t) => t.kasten)]
    ),
    ABSTAND.rand
  )
  return { s, texte, striche, pfeile, rahmen }
}

const breite = (k: Kasten): number => k.x1 - k.x0
const hoehe = (k: Kasten): number => k.y1 - k.y0

/**
 * Größter Maßstab (px je m), in dem die Zeichnung samt Beschriftung in den Platz passt – mit
 * `fill` die ganze Breite (oder Höhe), sonst die Faustgröße 110 px je Meter, mindestens 280 px
 * breit. Der Rand wächst mit der Schrift, nicht mit der Wand: deshalb gesucht, nicht gerechnet.
 * null: passt in keinem Maßstab.
 */
function massstab(g: Geometrie, stufe: Stufe, opts: TopDownOptions): number | null {
  const maxPx = opts.maxPx ?? 620
  const maxH = opts.maxHeightPx ?? Infinity
  const ziel = opts.fill
    ? maxPx
    : Math.min(maxPx, Math.max(280, breite(plane(g, 110, stufe).rahmen)))
  const passt = (s: number): boolean => {
    const r = plane(g, s, stufe).rahmen
    return breite(r) <= ziel + 1e-6 && hoehe(r) <= maxH + 1e-6
  }
  const wM = breite(g.kasten)
  const hM = hoehe(g.kasten)
  let hi = Math.min(wM > 0 ? ziel / wM : Infinity, hM > 0 ? maxH / hM : Infinity)
  if (!Number.isFinite(hi) || hi <= 0) return null
  if (passt(hi)) return hi
  let lo = hi / 1000
  if (!passt(lo)) return null
  for (let i = 0; i < 40; i++) {
    const mitte = (lo + hi) / 2
    if (passt(mitte)) lo = mitte
    else hi = mitte
  }
  return lo
}

/** Module im Maßstab als geschlossene Polygone (Vorderkante hin, Rückseite zurück) */
function polygone(g: Geometrie, s: number): Pt[][] {
  return g.module.map((m) =>
    [...m.frontPts, ...[...m.backPts].reverse()].map((p) => ({ x: p.x * s, y: p.y * s }))
  )
}

/** Überlappt eine Beschriftung eine andere, ein Modul oder eine Linie? */
function ueberlappung(plan: Plan, module: Pt[][]): boolean {
  const halb = ABSTAND.luft / 2
  const kaesten = plan.texte.map((t) => weiter(t.kasten, halb))
  // Winkel untereinander mit mehr Luft
  const winkel = plan.texte.map((t) =>
    t.farbe === GOLD ? weiter(t.kasten, ABSTAND.winkelLuft / 2) : null
  )
  for (let i = 0; i < kaesten.length; i++) {
    for (let j = i + 1; j < kaesten.length; j++) {
      const a = winkel[i]
      const b = winkel[j]
      if (ueberlappt(a && b ? a : kaesten[i], a && b ? b : kaesten[j])) return true
    }
  }
  const modulKaesten = module.map((poly) => umschliessend(poly))
  for (const k of kaesten) {
    // Kontur der Module und Linien ~1 px
    const k1 = weiter(k, 1)
    for (let i = 0; i < module.length; i++) {
      if (ueberlappt(k1, modulKaesten[i]) && polygonTrifft(module[i], k1)) return true
    }
    if (plan.striche.some((l) => streckeTrifft(l.a, l.b, k1))) return true
    if (plan.pfeile.some((p) => polygonTrifft(p, k1))) return true
  }
  return false
}

function markup(g: Geometrie, plan: Plan, module: Pt[][]): string {
  const parts: string[] = []
  module.forEach((poly, i) => {
    const gebogen = g.module[i].angle !== 0
    const d = `M ${poly.map((p) => `${esc(p.x)} ${esc(p.y)}`).join(' L ')} Z`
    parts.push(
      `<path d="${d}" fill="${gebogen ? 'rgba(234,179,8,0.16)' : 'rgba(20,184,166,0.12)'}" stroke="${gebogen ? GOLD : TEAL}" stroke-width="1.4" stroke-linejoin="round"/>`
    )
  })
  for (const l of plan.striche) {
    parts.push(
      `<line x1="${esc(l.a.x)}" y1="${esc(l.a.y)}" x2="${esc(l.b.x)}" y2="${esc(l.b.y)}" stroke="${l.farbe}" stroke-width="${l.breite}"${l.strich ? ` stroke-dasharray="${l.strich}"` : ''}/>`
    )
  }
  // Pfeile als <polygon>, nicht als <path>: <path> sind nur die Module – das E2E zählt sie
  for (const p of plan.pfeile) {
    parts.push(
      `<polygon points="${p.map((q) => `${esc(q.x)},${esc(q.y)}`).join(' ')}" fill="${VIOLET}"/>`
    )
  }
  for (const t of plan.texte) {
    parts.push(
      `<text x="${esc(t.x)}" y="${esc(t.y)}" text-anchor="${t.anker}" dominant-baseline="central" fill="${t.farbe}" font-size="${t.px}" font-weight="${t.gewicht}" font-family="system-ui">${t.text}</text>`
    )
  }
  const r = plan.rahmen
  return `<svg viewBox="${esc(r.x0)} ${esc(r.y0)} ${esc(breite(r))} ${esc(hoehe(r))}" style="width:100%;max-width:${Math.round(breite(r))}px;display:block" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`
}

export function topDownMarkup(angles: number[], opts: TopDownOptions = {}): string {
  if (!angles.length) return ''
  const g = geometrie(angles, opts)
  const gleich = g.gruppen.length === g.einzeln.length // jede Gruppe nur ein Modul
  const stufen = STUFEN.filter(
    (st) =>
      (g.publikum || !st.publikum) &&
      !(st.winkel === 'gruppe' && gleich) &&
      !(st.winkel === 'einzeln' && g.einzeln.length > WINKEL_MAX) &&
      !(st.winkel === 'gruppe' && g.gruppen.length > WINKEL_MAX) &&
      !(st.winkel !== 'keine' && !g.einzeln.length)
  )
  const karg = stufen[stufen.length - 1]
  const sKarg = massstab(g, karg, opts)
  const wandMin = opts.wandMin ?? WAND_MIN
  for (const stufe of stufen) {
    const s = stufe === karg ? sKarg : massstab(g, stufe, opts)
    // Beschriftungen dürfen die Wand nicht winzig machen (Kreis in 50 px Höhe: 4 px groß samt
    // Winkel und „Publikum“) – dann lieber die nächste Stufe
    if (s == null || (sKarg != null && s < sKarg * wandMin)) continue
    const plan = plane(g, s, stufe)
    const module = polygone(g, s)
    if (!ueberlappung(plan, module)) return markup(g, plan, module)
  }
  // nichts passt ohne Überlappung (winziger Platz): die karge Stufe trotzdem zeichnen – zu
  // breit, verkleinert `width:100%` sie auf den Platz
  const maxPx = opts.maxPx ?? 620
  const s =
    sKarg ??
    Math.min(maxPx, opts.maxHeightPx ?? Infinity) /
      Math.max(breite(g.kasten), hoehe(g.kasten), 0.5) /
      2
  const plan = plane(g, s, karg)
  return markup(g, plan, polygone(g, s))
}
