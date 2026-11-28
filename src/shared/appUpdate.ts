// Neue Version der Mottulbox erkennen und „Was ist neu“ (Paket S5) – rein, im main-Prozess und im
// Renderer genutzt, getestet in appUpdate.test.ts.
//
// Die neueste Version steht in der Weiterleitung von github.com/<Repository>/releases/latest (die
// Seite selbst wird nicht geladen) – wie bei yt-dlp, denn die GitHub-API ist ohne Anmeldung auf 60
// Abfragen je Stunde und IP begrenzt, hinter einem Firmen-NAT schnell erreicht. Was eine Version
// bringt, steht in neuigkeiten.json: Jede Version liefert ihre Datei mit („Was ist neu“), und die
// Datei am Tag einer neueren Version sagt vorab, was diese bringt (raw.githubusercontent.com).
// Alles aus dem Netz ist fremde Eingabe: Der Tag wird streng geprüft, Adressen baut die App
// selbst, Texte sind begrenzt und werden nur als Text gezeigt.

/** Repository der App auf GitHub – dort liegen die Releases mit den Installern */
export const APP_REPO = 'Mottul/project_mega'
export const GITHUB_BASE = `https://github.com/${APP_REPO}`
export const RAW_BASE = `https://raw.githubusercontent.com/${APP_REPO}`
/**
 * Pfad der Neuigkeiten im Repository. NIE verschieben oder umbenennen: Jede ausgelieferte Version
 * liest am Tag jeder neueren genau diesen Pfad – verschoben sähen alle älteren nur noch „0.3.0 ist
 * da“ ohne die Punkte.
 */
export const NEUIGKEITEN_PFAD = 'src/shared/neuigkeiten.json'

export interface AppNeuigkeit {
  /** Version ohne „v“, z. B. „0.2.0“ */
  version: string
  /** Tag des Release, JJJJ-MM-TT */
  datum: string
  /** Was neu ist, je ein kurzer Satz mit „du“ */
  punkte: string[]
}

interface Version {
  teile: [number, number, number]
  /** „beta.1“ bei 1.0.0-beta.1, sonst null */
  vorab: string | null
}

const VERSION = /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:-([0-9A-Za-z.-]{1,40}))?$/

/** „0.2.0“, „v0.2.0“ oder „1.0.0-beta.1“ lesen; sonst null */
export function parseVersion(text: string): Version | null {
  const m = VERSION.exec(text.trim())
  if (!m) return null
  return { teile: [Number(m[1]), Number(m[2]), Number(m[3])], vorab: m[4] ?? null }
}

/**
 * Ist `latest` neuer als `current`? Verglichen wird Zahl für Zahl (0.10.0 ist neuer als 0.9.9);
 * eine Vorabversion ist älter als dieselbe ohne (1.0.0-beta.1 vor 1.0.0). Unlesbares ist nie neuer
 * – lieber kein Hinweis als ein falscher.
 */
export function isNewer(latest: string, current: string): boolean {
  const a = parseVersion(latest)
  const b = parseVersion(current)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) {
    if (a.teile[i] !== b.teile[i]) return a.teile[i] > b.teile[i]
  }
  if (a.vorab === b.vorab) return false
  if (a.vorab === null) return true
  if (b.vorab === null) return false
  return a.vorab.localeCompare(b.vorab, 'en', { numeric: true }) > 0
}

export const latestUrl = (base = GITHUB_BASE): string => `${base}/releases/latest`
export const releasePageUrl = (tag: string, base = GITHUB_BASE): string =>
  `${base}/releases/tag/${tag}`
export const neuigkeitenUrl = (tag: string, base = RAW_BASE): string =>
  `${base}/${tag}/${NEUIGKEITEN_PFAD}`

/**
 * Tag aus der Weiterleitung von …/releases/latest: nur …/releases/tag/vX.Y.Z dieses Repositorys,
 * ohne Vorabversion (die nennt /releases/latest ohnehin nicht), ohne Anhang. Eine umgebogene
 * Weiterleitung darf nie bestimmen, welche Seite die App öffnet oder was sie lädt.
 */
export function tagFromLatestUrl(url: string, base = GITHUB_BASE): string | null {
  const prefix = `${base}/releases/tag/`
  if (!url.startsWith(prefix)) return null
  const tag = url.slice(prefix.length)
  return /^v\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(tag) ? tag : null
}

const MAX_EINTRAEGE = 200
const MAX_PUNKTE = 12
const MAX_TEXT = 300

/**
 * Neuigkeiten aus dem JSON lesen – aus dem Netz wie aus der eigenen Datei: Was nicht passt, fällt
 * weg (Einträge ohne gültige Version, Tag oder Punkte), Texte sind gekürzt.
 */
export function readNeuigkeiten(json: unknown): AppNeuigkeit[] {
  if (!Array.isArray(json)) return []
  const out: AppNeuigkeit[] = []
  for (const e of json.slice(0, MAX_EINTRAEGE)) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) continue
    const { version, datum, punkte } = e as Record<string, unknown>
    if (typeof version !== 'string' || version.startsWith('v') || !parseVersion(version)) continue
    if (typeof datum !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datum)) continue
    if (!Array.isArray(punkte)) continue
    const p = punkte
      .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
      .slice(0, MAX_PUNKTE)
      .map((x) => x.trim().slice(0, MAX_TEXT))
    if (p.length) out.push({ version, datum, punkte: p })
  }
  return out
}

export function neuigkeitFuer(liste: AppNeuigkeit[], version: string): AppNeuigkeit | null {
  return liste.find((n) => n.version === version) ?? null
}

/** Eine Version, wie die App sie sich merkt („0.2.0“, ohne „v“) – sonst false */
export function isVersionText(raw: string): boolean {
  return !raw.startsWith('v') && parseVersion(raw) !== null
}

/**
 * Gibt es Neues seit dem letzten Blick? Wie in der Handy-App: Beim allerersten Start merkt sich
 * die App die laufende Version als gesehen, der Punkt kommt erst mit einer neueren.
 */
export function hatNeues(gesehen: string, liste: AppNeuigkeit[]): boolean {
  return gesehen !== '' && liste.length > 0 && isNewer(liste[0].version, gesehen)
}

const MONATE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember'
]

/** „2026-11-28“ -> „28. November 2026“ (ohne Zeitzone gelesen) */
export function datumLang(iso: string): string {
  const [j, m, t] = iso.split('-').map(Number)
  return `${t}. ${MONATE[m - 1] ?? ''} ${j}`
}
