// Warum ein GPU-Encoder im Probelauf scheitert – aus der Fehlerausgabe von ffmpeg (`-v error`),
// rein und getestet (S10). Bis dahin stand im Protokoll nur „nicht nutzbar“, und die App wich
// still auf Quick Sync oder die CPU aus: Dass NVENC am zu alten NVIDIA-Treiber scheiterte (Abnahme
// am 6. Dezember 2026, Quadro P1000 mit Treiber 582.78 gegen den master-Build, der 610 verlangt),
// sah nur, wer ffmpeg von Hand aufrief.

export interface NvencApiFehler {
  /** NVENC-Schnittstelle, mit der ffmpeg gebaut ist, z. B. „13.1“ */
  braucht: string
  /** höchste, die der installierte Treiber kann, z. B. „13.0“ */
  kann: string
  /** kleinster passender Treiber laut ffmpeg, z. B. „610“; null = nennt ffmpeg nicht */
  treiberAb: string | null
}

/** „610.00“ -> „610“, „551.76“ bleibt. */
const kurz = (v: string): string => v.replace(/\.0+$/, '')

/**
 * Der Treiber kann die NVENC-Schnittstelle des Builds nicht. ffmpeg meldet es so:
 * „Driver does not support the required nvenc API version. Required: 13.1 Found: 13.0“ und
 * „The minimum required Nvidia driver for nvenc is 610.00 or newer“.
 */
export function nvencApiFehler(stderr: string): NvencApiFehler | null {
  const m =
    /Driver does not support the required nvenc API version\.\s*Required:\s*(\d+\.\d+)\s+Found:\s*(\d+\.\d+)/i.exec(
      stderr
    )
  if (!m) return null
  const t = /minimum required Nvidia driver for nvenc is\s+(\d+(?:\.\d+)?)/i.exec(stderr)
  return { braucht: m[1], kann: m[2], treiberAb: t ? kurz(t[1]) : null }
}

/** Erste Zeile von `nvidia-smi --query-gpu=driver_version --format=csv,noheader` -> „582.78“. */
export function treiberVersion(ausgabe: string | null): string | null {
  const v = ausgabe?.split('\n')[0]?.trim() ?? ''
  return /^\d+(?:\.\d+)*$/.test(v) ? v : null
}

export interface ProbelaufGrund {
  /** für Protokoll und Anzeige, z. B. „Treiber zu alt: braucht 610, da ist 582.78“ */
  text: string
  /** Die Hardware ist da, nur der Treiber zu alt: Das sagt auch die Anzeige in der App – alles
   *  andere (keine solche Grafikkarte, Treiber fehlt) ist auf den meisten Rechnern normal und
   *  steht nur im Protokoll. */
  treiberZuAlt: boolean
}

// Bibliothek des Treibers fehlt oder keine passende Karte: der Normalfall für die Encoder
// anderer Hersteller (ein BtbN-Build enthält NVENC, AMF und Quick Sync)
const FEHLT: [RegExp, string][] = [
  [/Cannot load (?:nvcuda\.dll|libcuda\.so|nvEncodeAPI|libnvidia-encode)/i, 'kein NVIDIA-Treiber'],
  [/No (?:NVENC )?capable devices found/i, 'keine NVIDIA-Grafikkarte mit NVENC'],
  [/amfrt(?:32|64)\.dll|libamfrt64\.so/i, 'kein AMD-Treiber']
]

const MAX_ZEICHEN = 160

/**
 * Grund eines gescheiterten Probelaufs; null, wenn ffmpeg nichts Brauchbares schreibt.
 * `treiber`: installierte Version des NVIDIA-Treibers (nvidia-smi), falls bekannt.
 */
export function probelaufGrund(
  encoder: string,
  stderr: string,
  treiber: string | null = null
): ProbelaufGrund | null {
  const api = nvencApiFehler(stderr)
  if (api) {
    const braucht = api.treiberAb ?? `NVENC ${api.braucht}`
    const da = treiber ?? `einer mit NVENC ${api.kann}`
    return { text: `Treiber zu alt: braucht ${braucht}, da ist ${da}`, treiberZuAlt: true }
  }
  for (const [re, text] of FEHLT) if (re.test(stderr)) return { text, treiberZuAlt: false }
  // sonst die erste Meldung des Encoders selbst, ohne die Kennungen „[h264_qsv @ 0000…] “
  const zeilen = stderr
    .split(/\r?\n/)
    .map((z) => z.trim())
    .filter(Boolean)
  const eigene = zeilen.find((z) => z.includes(`[${encoder} @`)) ?? zeilen[0]
  if (!eigene) return null
  const text = eigene.replace(/^(?:\[[^\]]*\]\s*)+/, '').trim()
  if (!text) return null
  return {
    text: text.length > MAX_ZEICHEN ? `${text.slice(0, MAX_ZEICHEN - 1)}…` : text,
    treiberZuAlt: false
  }
}
