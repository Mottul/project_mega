// Show-Check: Ist der Rechner bereit für die Show? Rein und getestet (showCheck.test.ts) – der
// main liest den Rechner aus (services/showcheck/), das Fenster ergänzt, was nur der Renderer
// weiß (Akkustand, Tongeräte), und hier wird daraus die Ampel: je Prüfung eine Zeile und die
// Gesamtstufe. Alles lesend; kein Befund ändert etwas am System.
//
// Ein Teil, der nicht gelesen werden konnte (Zeitlimit, anderes System), kommt als null und wird
// „Selbst prüfen“ – nie still „in Ordnung“.

/** Stufen einer Zeile; „info“ ist ein Befund ohne Handlungsbedarf (kein Hinweis) */
export type CheckStufe = 'ok' | 'info' | 'hinweis' | 'problem' | 'selbst'

export type CheckId =
  'strom' | 'energie' | 'benachrichtigungen' | 'monitore' | 'speicher' | 'ton' | 'encoder'

/** Systemseiten, die der Show-Check öffnen darf (feste Liste im main, nie eine Adresse) */
export type SystemSeite = 'energie' | 'benachrichtigungen' | 'anzeige' | 'ton'
export const SYSTEM_SEITEN: readonly SystemSeite[] = [
  'energie',
  'benachrichtigungen',
  'anzeige',
  'ton'
]

export type Plattform = 'win32' | 'darwin' | 'linux'

/** Wartezeiten in Sekunden, 0 = nie */
export interface EnergieBefund {
  /** Name des Energieplans (wie Windows ihn nennt), null = unbekannt */
  plan: string | null
  /** Der mitgelieferte Plan „Energiesparmodus“ (an seiner GUID erkannt, nicht am Namen) */
  sparplan: boolean
  standbyNetz: number
  standbyAkku: number
  bildschirmNetz: number
  bildschirmAkku: number
}

export interface MonitorBefund {
  nr: number
  breite: number
  hoehe: number
  /** Skalierung in Prozent (150 = 150 %) */
  skalierung: number
  /** Bildwiederholrate, 0 = unbekannt */
  hz: number
  primaer: boolean
  /** Die gemerkte Ausgabe des Players liegt auf diesem Monitor */
  playerAusgabe: boolean
}

export interface MonitoreBefund {
  monitore: MonitorBefund[]
  /** Der Player hat einen Monitor gemerkt, der nicht angeschlossen ist */
  playerZielFehlt: boolean
}

export interface SpeicherOrt {
  /** Laufwerk bzw. Datenträger, z. B. „C:“ – je Laufwerk eine Angabe */
  laufwerk: string
  /** wofür die App dort schreibt, z. B. „System“, „Player-Bibliothek“ */
  zwecke: string[]
  freiBytes: number
}

export interface EncoderBefund {
  ffmpeg: boolean
  version: string | null
  /** geprüfte Hardware-Encoder als Familie, z. B. „NVENC“, „Quick Sync“ */
  gpu: string[]
  /** Hardware da, aber der Treiber zu alt (S10), z. B. „NVENC – Treiber zu alt: braucht 610, da
   *  ist 582.78“ */
  treiberZuAlt?: string[]
}

/**
 * Benachrichtigungen unter Windows: der Hauptschalter (Einstellungen → System →
 * Benachrichtigungen) und „Nicht stören“ mit seinem Profil. Windows 11 lässt bei „Nur Priorität“
 * Anrufe, Wecker und ausgewählte Apps weiter durch.
 */
export interface BenachrichtigungBefund {
  /** Hauptschalter: false = keine Benachrichtigungen */
  an: boolean
  /** „Nicht stören“: null = aus */
  nichtStoeren: null | 'prioritaet' | 'wecker'
}

/** Was der main liest (api.showCheck.pruefen) */
export interface ShowCheckSystem {
  plattform: Plattform
  aufAkku: boolean
  energie: EnergieBefund | null
  benachrichtigungen: BenachrichtigungBefund | null
  monitore: MonitoreBefund | null
  speicher: SpeicherOrt[] | null
  encoder: EncoderBefund | null
}

export interface TonBefund {
  /** Name der Standard-Ausgabe, null = unbekannt */
  standard: string | null
  /** gemerkte Geräte der Werkzeuge; name null = nicht angeschlossen */
  gemerkt: { werkzeug: string; name: string | null; fehlt: boolean }[]
}

/** „Standard - Lautsprecher (Realtek)“ -> „Lautsprecher (Realtek)“ (Chromium setzt das davor) */
export function ohneStandard(label: string): string {
  return label.replace(/^(Standard|Default|Kommunikation|Communications)\s*[-–]\s*/i, '').trim()
}

/**
 * Tongeräte aus enumerateDevices (nur Ausgaben) und den gemerkten Kennungen der Werkzeuge. Leer
 * oder „default“ heißt: das Werkzeug spielt über die Standard-Ausgabe. Ohne Namen (keine
 * Berechtigung, kein Gerät) bleibt der Standard unbekannt.
 */
export function tonBefund(
  ausgaben: { deviceId: string; label: string }[],
  gemerkt: { werkzeug: string; deviceId: string }[]
): TonBefund {
  const std = ausgaben.find((d) => d.deviceId === 'default') ?? ausgaben[0]
  return {
    standard: std?.label ? ohneStandard(std.label) : null,
    gemerkt: gemerkt.map(({ werkzeug, deviceId }) => {
      if (!deviceId || deviceId === 'default') return { werkzeug, name: null, fehlt: false }
      const d = ausgaben.find((x) => x.deviceId === deviceId)
      return d
        ? { werkzeug, name: d.label ? ohneStandard(d.label) : null, fehlt: false }
        : { werkzeug, name: null, fehlt: true }
    })
  }
}

/** Was nur das Fenster weiß */
export interface ShowCheckFenster {
  /** Akkustand 0…1, null = unbekannt */
  akkuStand: number | null
  ton: TonBefund | null
}

export interface CheckZeile {
  id: CheckId
  titel: string
  stufe: CheckStufe
  /** der Befund in einer Zeile (Monitore: eine je Monitor) */
  zeilen: string[]
  /** kurzer Zusatz, grau hinter dem Befund */
  zusatz?: string
  /** Knopf „Einstellungen …“ */
  seite?: SystemSeite
  /** Wie und warum – hinter dem ⓘ */
  hint: string
}

export const GB = 1024 ** 3
export const SPEICHER_HINWEIS = 10 * GB
export const SPEICHER_PROBLEM = 2 * GB
export const AKKU_PROBLEM = 0.2
/** Wartezeiten darunter sind ein Hinweis (die App hält erst wach, wenn etwas läuft) */
export const WARTEZEIT_HINWEIS = 60 * 60

const pct = (stand: number): string => `${Math.round(stand * 100)} %`

const dauer = (sek: number): string => {
  if (sek <= 0) return 'nie'
  if (sek < 60) return `${sek} s`
  const min = Math.round(sek / 60)
  return min < 60 ? `${min} min` : `${trimZahl(min / 60)} h`
}

const trimZahl = (n: number): string =>
  (Math.round(n * 10) / 10).toLocaleString('de-DE', { maximumFractionDigits: 1 })

/** Bytes lesbar, ab 1000 GB in TB (wie die Laufwerksanzeige des Systems) */
export function freiText(bytes: number): string {
  const gb = bytes / GB
  if (gb >= 1000) return `${trimZahl(gb / 1024)} TB`
  if (gb >= 10) return `${Math.round(gb)} GB`
  return `${trimZahl(gb)} GB`
}

const selbst = (
  id: CheckId,
  titel: string,
  text: string,
  hint: string,
  seite?: SystemSeite
): CheckZeile => ({
  id,
  titel,
  stufe: 'selbst',
  zeilen: ['Selbst prüfen'],
  zusatz: text,
  hint,
  seite
})

function strom(sys: ShowCheckSystem, stand: number | null): CheckZeile {
  const hint =
    'Netzteil oder Akku. Läuft während der Show etwas (Ausgabe, Ton, Fernsteuerung, Auftrag) ' +
    'und zieht jemand das Netzteil, färbt sich die Kopfzeile jedes Fensters.'
  const base = { id: 'strom' as const, titel: 'Stromversorgung', hint, seite: 'energie' as const }
  if (!sys.aufAkku) {
    // Am Netz: Rechner ohne Akku melden „voll“ – den Stand nur nennen, wenn er etwas sagt
    const zusatz = stand != null && stand < 1 ? `Akku ${pct(stand)}, lädt` : undefined
    return { ...base, stufe: 'ok', zeilen: ['Am Netz'], zusatz }
  }
  if (stand != null && stand < AKKU_PROBLEM) {
    return {
      ...base,
      stufe: 'problem',
      zeilen: [`Auf Akku – ${pct(stand)}`],
      zusatz: 'Jetzt Netzteil anschließen.'
    }
  }
  return {
    ...base,
    stufe: 'hinweis',
    zeilen: [stand != null ? `Auf Akku – ${pct(stand)}` : 'Auf Akku'],
    zusatz: 'Netzteil anschließen.'
  }
}

function energie(sys: ShowCheckSystem): CheckZeile {
  const titel = 'Energiesparen'
  const hint =
    'Wartezeiten, nach denen das System den Bildschirm abschaltet oder in den Standby geht. ' +
    'Solange eine Ausgabe, Ton oder ein Auftrag läuft, hält die Mottulbox Rechner und ' +
    'Bildschirm selbst wach – beim Aufbau, bevor etwas läuft, aber nicht.'
  if (sys.plattform !== 'win32') {
    return selbst(
      'energie',
      titel,
      'Ruhezustand und Bildschirm aus auf „nie“ stellen',
      hint,
      seiteFuer(sys, 'energie')
    )
  }
  const e = sys.energie
  if (!e) return selbst('energie', titel, 'konnte nicht gelesen werden', hint, 'energie')
  const kurz = [e.standbyNetz, e.standbyAkku, e.bildschirmNetz, e.bildschirmAkku].some(
    (s) => s > 0 && s < WARTEZEIT_HINWEIS
  )
  const gleich = e.standbyNetz === e.standbyAkku && e.bildschirmNetz === e.bildschirmAkku
  const teile = gleich
    ? [`Standby ${dauer(e.standbyNetz)}`, `Bildschirm aus ${dauer(e.bildschirmNetz)}`]
    : [
        `Standby ${dauer(e.standbyNetz)} (Akku ${dauer(e.standbyAkku)})`,
        `Bildschirm aus ${dauer(e.bildschirmNetz)} (Akku ${dauer(e.bildschirmAkku)})`
      ]
  const zeile = [e.plan, ...teile].filter(Boolean).join(' · ')
  const stufe: CheckStufe = kurz || e.sparplan ? 'hinweis' : 'ok'
  const zusatz = e.sparplan
    ? 'Energiesparmodus drosselt den Rechner – Höchstleistung oder Ausbalanciert wählen.'
    : kurz
      ? 'Schaltet beim Aufbau ab, bevor etwas läuft – auf „nie“ stellen.'
      : gleich
        ? 'am Netz und auf Akku'
        : undefined
  return { id: 'energie', titel, stufe, zeilen: [zeile], zusatz, seite: 'energie', hint }
}

function benachrichtigungen(sys: ShowCheckSystem): CheckZeile {
  const titel = 'Benachrichtigungen'
  const hint =
    'Meldungen des Systems und anderer Programme erscheinen auch über einer Ausgabe im ' +
    'Vollbild. „Nicht stören“ unterdrückt sie für die Dauer der Show.'
  if (sys.plattform !== 'win32') {
    return selbst(
      'benachrichtigungen',
      titel,
      sys.plattform === 'darwin'
        ? 'Fokus „Nicht stören“ einschalten'
        : '„Nicht stören“ einschalten',
      hint,
      seiteFuer(sys, 'benachrichtigungen')
    )
  }
  if (sys.benachrichtigungen == null) {
    return selbst(
      'benachrichtigungen',
      titel,
      'konnte nicht gelesen werden',
      hint,
      'benachrichtigungen'
    )
  }
  const b = sys.benachrichtigungen
  if (!b.an) {
    return {
      id: 'benachrichtigungen',
      titel,
      stufe: 'ok',
      zeilen: ['Aus'],
      seite: 'benachrichtigungen',
      hint
    }
  }
  if (b.nichtStoeren) {
    return {
      id: 'benachrichtigungen',
      titel,
      stufe: 'ok',
      zeilen: ['„Nicht stören“ ist an'],
      zusatz:
        b.nichtStoeren === 'wecker'
          ? 'nur Wecker kommen durch'
          : 'Anrufe, Wecker und ausgewählte Apps kommen weiter durch',
      seite: 'benachrichtigungen',
      hint
    }
  }
  return {
    id: 'benachrichtigungen',
    titel,
    stufe: 'hinweis',
    zeilen: ['An'],
    zusatz: 'können über einer Ausgabe aufpoppen – „Nicht stören“ einschalten',
    seite: 'benachrichtigungen',
    hint
  }
}

/** Unter Linux gibt es keine feste Systemseite – dort kein Knopf */
function seiteFuer(sys: ShowCheckSystem, seite: SystemSeite): SystemSeite | undefined {
  return sys.plattform === 'linux' ? undefined : seite
}

export function monitorZeile(m: MonitorBefund): string {
  const teile = [
    `${m.nr} – ${m.breite} × ${m.hoehe}`,
    `${m.skalierung} %`,
    ...(m.hz > 0 ? [`${m.hz} Hz`] : [])
  ]
  const zus = [m.primaer ? 'primär' : '', m.playerAusgabe ? 'Ausgabe des Players' : '']
    .filter(Boolean)
    .join(', ')
  return teile.join(' · ') + (zus ? ` (${zus})` : '')
}

function monitore(sys: ShowCheckSystem): CheckZeile {
  const titel = 'Monitore'
  const hint =
    'Auflösung in echten Pixeln, Skalierung und Bildwiederholrate je Monitor. Testbild und ' +
    'Player rechnen mit echten Pixeln – die Skalierung ändert dort nichts. Rot, wenn der ' +
    'Monitor fehlt, den sich der Player für seine Ausgabe gemerkt hat.'
  const m = sys.monitore
  if (!m || m.monitore.length === 0) {
    return selbst('monitore', titel, 'konnte nicht gelesen werden', hint, seiteFuer(sys, 'anzeige'))
  }
  return {
    id: 'monitore',
    titel,
    stufe: m.playerZielFehlt ? 'problem' : 'ok',
    zeilen: m.monitore.map(monitorZeile),
    zusatz: m.playerZielFehlt
      ? 'Der gemerkte Monitor der Player-Ausgabe ist nicht angeschlossen.'
      : undefined,
    seite: seiteFuer(sys, 'anzeige'),
    hint
  }
}

/** Eine Messung je Ordner (main, services/showcheck/speicher.ts) */
export interface SpeicherMessung {
  zweck: string
  /** Anzeige, z. B. „C:“; leer, wo es keine Laufwerksbuchstaben gibt */
  laufwerk: string
  /** gleiches Laufwerk = gleicher Schlüssel */
  schluessel: string
  freiBytes: number
}

/** Je Laufwerk eine Angabe, die Zwecke in der Reihenfolge ihres ersten Auftretens */
export function gruppiereSpeicher(messungen: SpeicherMessung[]): SpeicherOrt[] {
  const orte = new Map<string, SpeicherOrt>()
  for (const m of messungen) {
    const ort = orte.get(m.schluessel)
    if (!ort) {
      orte.set(m.schluessel, { laufwerk: m.laufwerk, zwecke: [m.zweck], freiBytes: m.freiBytes })
    } else if (!ort.zwecke.includes(m.zweck)) ort.zwecke.push(m.zweck)
  }
  return [...orte.values()]
}

/** Ablagen der App selbst – genannt werden nur die Zielordner, die der Nutzer gewählt hat */
export const SPEICHER_INTERN = ['System', 'Player-Bibliothek', 'Video-Generator-Cache']

/** „C: 212 GB frei“, „Konverter-Ziel D: 1,1 TB frei“; ohne Laufwerksbuchstaben „System …“ */
export function speicherText(o: SpeicherOrt): string {
  const ziele = o.zwecke.filter((z) => !SPEICHER_INTERN.includes(z))
  const name = ziele.length > 0 ? ziele.join(' und ') : o.laufwerk ? '' : 'System'
  return [name, o.laufwerk, `${freiText(o.freiBytes)} frei`].filter(Boolean).join(' ')
}

function speicher(sys: ShowCheckSystem): CheckZeile {
  const titel = 'Freier Speicher'
  const hint =
    'Freier Platz auf den Laufwerken, auf die die Mottulbox schreibt: System, ' +
    'Player-Bibliothek, Zielordner von Konverter, Video-Generator und YouTube-Downloader. ' +
    `Gelb unter ${freiText(SPEICHER_HINWEIS)}, rot unter ${freiText(SPEICHER_PROBLEM)}.`
  const orte = sys.speicher
  if (!orte || orte.length === 0) {
    return selbst('speicher', titel, 'konnte nicht gelesen werden', hint)
  }
  const min = Math.min(...orte.map((o) => o.freiBytes))
  const stufe: CheckStufe =
    min < SPEICHER_PROBLEM ? 'problem' : min < SPEICHER_HINWEIS ? 'hinweis' : 'ok'
  const text = orte.map(speicherText).join(' · ')
  return {
    id: 'speicher',
    titel,
    stufe,
    zeilen: [text],
    zusatz: stufe === 'ok' ? undefined : 'Platz schaffen, bevor importiert oder konvertiert wird.',
    hint
  }
}

function ton(sys: ShowCheckSystem, t: TonBefund | null): CheckZeile {
  const titel = 'Ton'
  const hint =
    'Die Standard-Ausgabe des Systems und die Geräte, die Jingle-Player und ' +
    'Testtongenerator sich gemerkt haben. Fehlt ein gemerktes Gerät, spielt das Werkzeug über ' +
    'die Standard-Ausgabe.'
  if (!t) return selbst('ton', titel, 'konnte nicht gelesen werden', hint, seiteFuer(sys, 'ton'))
  const teile = [
    `Standard: ${t.standard ?? 'unbekannt'}`,
    ...t.gemerkt.map((g) => `${g.werkzeug}: ${g.fehlt ? 'fehlt' : (g.name ?? 'Standard')}`)
  ]
  const fehlt = t.gemerkt.filter((g) => g.fehlt)
  return {
    id: 'ton',
    titel,
    stufe: fehlt.length > 0 ? 'hinweis' : 'ok',
    zeilen: [teile.join(' · ')],
    zusatz:
      fehlt.length > 0
        ? `${fehlt.map((g) => g.werkzeug).join(' und ')} spielt über die Standard-Ausgabe.`
        : undefined,
    seite: seiteFuer(sys, 'ton'),
    hint
  }
}

/**
 * Kurzform der ersten Zeile von `ffmpeg -version`: „8.0“ bleibt, ein Release-Build von BtbN
 * („n8.1.4-42-g989534991c-20261217“, seit S10) wird „ffmpeg 8.1.4 vom 17.12.2026“, ein
 * Nightly-Build („N-129635-g8f9c584491-20261207“) „Build vom 07.12.2026“.
 */
export function ffmpegKurz(version: string | null): string | null {
  if (!version) return null
  const v = /version\s+(\S+)/i.exec(version)?.[1] ?? version.trim().split(/\s+/)[0]
  if (!v) return null
  const release = /^n(\d+\.\d+(?:\.\d+)?)(?:-\d+-g[0-9a-f]+)?-(\d{4})(\d{2})(\d{2})$/.exec(v)
  if (release) return `ffmpeg ${release[1]} vom ${release[4]}.${release[3]}.${release[2]}`
  const nightly = /^N-\d+-g[0-9a-f]+-(\d{4})(\d{2})(\d{2})$/i.exec(v)
  return nightly ? `ffmpeg-Build vom ${nightly[3]}.${nightly[2]}.${nightly[1]}` : `ffmpeg ${v}`
}

function encoder(sys: ShowCheckSystem): CheckZeile {
  const titel = 'GPU-Encoder'
  const hint =
    'Hardware-Encoder der Grafikkarte, die der Probelauf mit ffmpeg gefunden hat. Mit ihnen ' +
    'laufen Player-Import und Video-Konverter schneller; ohne rechnet der Prozessor.'
  const e = sys.encoder
  if (!e) return selbst('encoder', titel, 'konnte nicht gelesen werden', hint)
  const version = ffmpegKurz(e.version) ?? undefined
  // ein zu alter Treiber steht dabei, sonst wiche die App still auf andere Encoder aus (S10)
  const treiber = e.treiberZuAlt?.join(' · ')
  if (!e.ffmpeg) {
    return {
      id: 'encoder',
      titel,
      stufe: 'hinweis',
      zeilen: ['ffmpeg fehlt'],
      zusatz: 'Import und Konvertierung gehen nicht – im App-Menü unter „ffmpeg“ laden.',
      hint
    }
  }
  if (e.gpu.length === 0) {
    return {
      id: 'encoder',
      titel,
      stufe: 'info',
      zeilen: ['Nur CPU'],
      zusatz: ['Importe dauern länger', treiber, version].filter(Boolean).join(' · '),
      hint
    }
  }
  return {
    id: 'encoder',
    titel,
    stufe: 'ok',
    zeilen: [`${e.gpu.join(', ')} bereit`],
    zusatz: ['Importe laufen auf der Grafikkarte', treiber, version].filter(Boolean).join(' · '),
    hint
  }
}

/** Die sieben Zeilen in fester Reihenfolge */
export function bewerte(sys: ShowCheckSystem, fenster: ShowCheckFenster): CheckZeile[] {
  return [
    strom(sys, fenster.akkuStand),
    energie(sys),
    benachrichtigungen(sys),
    monitore(sys),
    speicher(sys),
    ton(sys, fenster.ton),
    encoder(sys)
  ]
}

export interface Gesamt {
  stufe: 'ok' | 'hinweis' | 'problem'
  titel: string
}

/** Gesamtampel: ein Problem schlägt jeden Hinweis; „Selbst prüfen“ und Befunde zählen nicht */
export function gesamt(zeilen: CheckZeile[]): Gesamt {
  const probleme = zeilen.filter((z) => z.stufe === 'problem').length
  const hinweise = zeilen.filter((z) => z.stufe === 'hinweis').length
  const h = hinweise === 1 ? '1 Hinweis' : `${hinweise} Hinweise`
  if (probleme > 0) {
    const p = probleme === 1 ? '1 Problem' : `${probleme} Probleme`
    return { stufe: 'problem', titel: hinweise > 0 ? `${p} · ${h}` : p }
  }
  if (hinweise > 0) return { stufe: 'hinweis', titel: `${h} · kein Problem` }
  return { stufe: 'ok', titel: 'Bereit für die Show' }
}

/* ------------------------------ Akku-Warnung ------------------------------ */

/** Meldung des main an alle Fenster: auf Akku, während etwas läuft */
export interface AkkuWarnung {
  warnen: boolean
  /** was läuft, wie in der Rückfrage beim Beenden */
  laufend: string[]
}

export const KEINE_AKKU_WARNUNG: AkkuWarnung = { warnen: false, laufend: [] }

/** Soll gewarnt werden? Dieselbe Liste wie Wachhalten und Rückfrage (laufendesAus) */
export function akkuWarnung(aufAkku: boolean, laufend: string[]): AkkuWarnung {
  return aufAkku && laufend.length > 0 ? { warnen: true, laufend } : KEINE_AKKU_WARNUNG
}

export function gleicheWarnung(a: AkkuWarnung, b: AkkuWarnung): boolean {
  return (
    a.warnen === b.warnen &&
    a.laufend.length === b.laufend.length &&
    a.laufend.every((x, i) => x === b.laufend[i])
  )
}

/** Text der Kopfzeile: Stand und Stufe kommen aus dem Fenster (navigator.getBattery) */
export function akkuKopfzeile(
  w: AkkuWarnung,
  stand: number | null
): { stufe: 'hinweis' | 'problem'; kurz: string; text: string } | null {
  if (!w.warnen) return null
  const was = w.laufend.join(' · ')
  if (stand != null && stand < AKKU_PROBLEM) {
    return {
      stufe: 'problem',
      kurz: `Akku ${pct(stand)}`,
      text: `${was} · Jetzt Netzteil anschließen`
    }
  }
  return {
    stufe: 'hinweis',
    kurz: stand != null ? `Läuft auf Akku – ${pct(stand)}` : 'Läuft auf Akku',
    text: `${was} · Netzteil anschließen`
  }
}
