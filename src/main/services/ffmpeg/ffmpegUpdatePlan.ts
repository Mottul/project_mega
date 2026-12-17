// Auswahl eines ffmpeg-Builds für die Aktualisierung in der fertigen App – rein und getestet.
// Quelle: die täglichen „autobuild-…“-Releases von BtbN/FFmpeg-Builds, daraus nur die
// Release-Reihe FFMPEG_REIHE (dieselbe, die scripts/download-ffmpeg.mjs als „latest“ holt – der
// Test hält beide gleich). Genommen wird der neueste Build der Reihe, der mindestens `minAgeDays`
// alt ist: Wie bei den npm-Paketen (SICHERHEIT.md) fallen kaputte oder kompromittierte Builds
// meist in den ersten Tagen auf, und die CI hat ihn bis dahin getestet.

/**
 * Release-Reihe von ffmpeg, die Skript und App laden (S10, Dezember 2026) – nicht master: BtbN
 * baut master und die Reihe 9.x mit den NVENC-Headern 13.1, die einen NVIDIA-Treiber ab 610
 * verlangen. Karten der Pascal-Reihe (Quadro P1000) bekommen nach der Reihe 580 keinen Treiber
 * mehr, NVENC wäre dort für immer weg. Die Reihen 8.0 und 8.1 baut BtbN mit den Headern 13.0
 * (Treiber ab 570; `scripts.d/50-ffnvcodec.sh`: `FFVER <= 801`). Eine neuere Reihe erst nehmen,
 * wenn sie dort wieder mit 13.0 gebaut wird – oder ältere Treiber bewusst aufgeben.
 */
export const FFMPEG_REIHE = '8.1'

/** Ausschnitt eines Releases aus der GitHub-API (nur was gebraucht wird). */
export interface ReleaseInfo {
  tag_name: string
  published_at: string
  assets: { name: string; browser_download_url: string; size: number }[]
}

export type UpdatePlatform = 'win' | 'linux'

export interface BuildCandidate {
  tag: string
  /** „n8.1.4-42-g989534991c“ – auch Ordnername des Builds */
  build: string
  /** Rang innerhalb der Reihe (größer = neuer), aus buildRang */
  number: number
  publishedAt: string
  asset: string
  url: string
  size: number
  checksumsUrl: string
}

const DOWNLOAD_BASE = 'https://github.com/BtbN/FFmpeg-Builds/releases/download/'
const REIHE_RE = FFMPEG_REIHE.replace('.', '\\.')
/** Endung der Archive je Plattform, mit der Reihe („-win64-gpl-8.1.zip“). */
const SUFFIX: Record<UpdatePlatform, string> = {
  win: `-win64-gpl-${FFMPEG_REIHE}.zip`,
  linux: `-linux64-gpl-${FFMPEG_REIHE}.tar.xz`
}

/**
 * Was scripts/download-ffmpeg.mjs lädt: der jüngste Build der Reihe unter „latest“ (dort ohne
 * Mindestalter – für Entwicklung, CI und Installer; die App wartet 7 Tage).
 */
export const LATEST_URL: Record<UpdatePlatform, string> = {
  win: `${DOWNLOAD_BASE}latest/ffmpeg-n${FFMPEG_REIHE}-latest${SUFFIX.win}`,
  linux: `${DOWNLOAD_BASE}latest/ffmpeg-n${FFMPEG_REIHE}-latest${SUFFIX.linux}`
}

// Build-Name wie „n8.1.4-42-g989534991c“ (Version, Commits seit dem Tag, Hash); genau auf einem
// Tag fehlt der Teil „-42-g…“
const BUILD = `n${REIHE_RE}(?:\\.\\d+)?(?:-\\d+-g[0-9a-f]{6,40})?`
const ASSET_RE: Record<UpdatePlatform, RegExp> = {
  win: new RegExp(`^ffmpeg-(${BUILD})${SUFFIX.win.replace(/\./g, '\\.')}$`),
  linux: new RegExp(`^ffmpeg-(${BUILD})${SUFFIX.linux.replace(/\./g, '\\.')}$`)
}

/**
 * Rang eines Builds der Reihe aus „ffmpeg version n8.1.4-42-g989534991c-20261217 …“ oder einem
 * Build-Namen: Patch-Stand, dann Commits seit dem Tag (größer = neuer). null für alles andere –
 * auch für master-Builds („N-130109-g…“): Die zählen beim Vergleich nicht, ein Build der Reihe
 * ersetzt sie immer.
 */
export function buildRang(text: string | null | undefined): number | null {
  const m = new RegExp(
    `(?:^|[\\s-])n${REIHE_RE}(?:\\.(\\d+))?(?:-(\\d+)-g[0-9a-f]+)?(?![.\\d])`
  ).exec(text ?? '')
  return m ? Number(m[1] ?? 0) * 1_000_000 + Number(m[2] ?? 0) : null
}

/**
 * Gültiger Ordnername eines Builds (er wird zum Pfad): einer der Reihe oder ein master-Build aus
 * der Zeit vor S10 – der bleibt aktiv, bis ein Build der Reihe bereitliegt.
 */
export function isBuildName(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    /^(?:N-\d+-g[0-9a-f]{6,40}|n\d+\.\d+(?:\.\d+)?(?:-\d+-g[0-9a-f]{6,40})?)$/.test(v)
  )
}

/**
 * Neuester passender Build, der mindestens `minAgeDays` alt ist; null, wenn keiner passt.
 * `allowedUrlPrefix`: Downloads nur von dort – eine veränderte API-Antwort darf nie bestimmen,
 * von wo eine ausführbare Datei geladen wird.
 */
export function pickCandidate(
  releases: ReleaseInfo[],
  platform: UpdatePlatform,
  now: number,
  minAgeDays: number,
  allowedUrlPrefix: string
): BuildCandidate | null {
  let best: BuildCandidate | null = null
  for (const r of releases) {
    if (!/^autobuild-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}$/.test(r.tag_name)) continue
    const published = Date.parse(r.published_at)
    if (!Number.isFinite(published) || now - published < minAgeDays * 86_400_000) continue
    const sums = r.assets.find((a) => a.name === 'checksums.sha256')
    if (!sums || !sums.browser_download_url.startsWith(allowedUrlPrefix)) continue
    for (const a of r.assets) {
      const m = ASSET_RE[platform].exec(a.name)
      if (!m || !a.browser_download_url.startsWith(allowedUrlPrefix)) continue
      const number = buildRang(m[1])
      if (number === null || (best && best.number >= number)) continue
      best = {
        tag: r.tag_name,
        build: m[1],
        number,
        publishedAt: r.published_at,
        asset: a.name,
        url: a.browser_download_url,
        size: a.size,
        checksumsUrl: sums.browser_download_url
      }
    }
  }
  return best
}

/** Prüfsummen-Datei: je Zeile „<sha256>  <dateiname>“ (wie sha256sum). */
export function checksumFor(text: string, file: string): string | null {
  for (const line of text.split('\n')) {
    const m = /^([0-9a-f]{64})\s+\*?(\S+)$/i.exec(line.trim())
    if (m && m[2] === file) return m[1].toLowerCase()
  }
  return null
}

/** Was ein Build für die Mottulbox können muss (Selbsttest vor dem Aktivieren). */
export const REQUIRED_ENCODERS = ['libx264', 'prores_ks', 'hap', 'aac', 'pcm_s16le']
export const REQUIRED_FILTERS = ['scale', 'xfade', 'perspective', 'loudnorm', 'setparams']

/** Fehlendes aus den Listen; leer = Build taugt. */
export function missingFeatures(encoders: Set<string>, filters: Set<string>): string[] {
  return [
    ...REQUIRED_ENCODERS.filter((e) => !encoders.has(e)),
    ...REQUIRED_FILTERS.filter((f) => !filters.has(f))
  ]
}
