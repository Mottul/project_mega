// Erzeugt src/main/services/netscan/ouiAv.ts aus dem öffentlichen MAC-Register des IEEE (Paket F21):
// MA-L (24 Bit), MA-M (28 Bit) und MA-S (36 Bit), gefiltert auf eine feste Liste von AV-Herstellern.
// Kleine Blöcke (28/36 Bit) liegen in Präfixen, die dem IEEE selbst gehören – deshalb braucht die
// Suche alle drei Listen. Die Namen bleiben wie im Register; die Handbuch-Suche kürzt sie.
//
// Aufruf: node scripts/oui-av.mjs                 lädt die drei Listen und schreibt die Datei neu
//         node scripts/oui-av.mjs --dir <Ordner>  liest oui.csv, mam.csv und oui36.csv von dort
// Danach: npx vitest run src/main/services/netscan/oui.test.ts und das Ergebnis einchecken.
// Neuer Hersteller: Eintrag in HERSTELLER, Skript laufen lassen (Skill „netzwerk-scanner“).

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ZIEL = join(dirname(fileURLToPath(import.meta.url)), '../src/main/services/netscan/ouiAv.ts')

const LISTEN = [
  { datei: 'oui.csv', url: 'https://standards-oui.ieee.org/oui/oui.csv', name: 'L' },
  { datei: 'mam.csv', url: 'https://standards-oui.ieee.org/oui28/mam.csv', name: 'M' },
  { datei: 'oui36.csv', url: 'https://standards-oui.ieee.org/oui36/oui36.csv', name: 'S' }
]

/** AV-Hersteller, geprüft gegen den Namen im Register. `ohne` schließt Sparten aus, die mit
 *  Veranstaltungstechnik nichts zu tun haben. Lieber ein Hersteller zu wenig als ein falscher. */
export const HERSTELLER = [
  // LED-Prozessoren und -Wände
  { muster: /novastar/i },
  { muster: /brompton/i },
  { muster: /colorlight/i },
  { muster: /megapixel vr/i },
  { muster: /linsn/i },
  { muster: /\babsen\b/i },
  { muster: /unilumin/i },
  { muster: /leyard/i },
  { muster: /\broe visual/i },
  { muster: /infiled/i },
  { muster: /kystar/i },
  // Video: Mischer, Wandler, Aufzeichnung, Streaming, Medienserver
  { muster: /blackmagic/i },
  { muster: /ross video/i },
  { muster: /grass valley/i },
  { muster: /aja video/i },
  { muster: /datavideo/i },
  { muster: /\broland corp/i },
  { muster: /\bnewtek\b/i, ohne: /electronics|photoelectric/i },
  { muster: /vizrt/i },
  { muster: /magewell/i },
  { muster: /epiphan/i },
  { muster: /teradek/i },
  { muster: /\bliveu\b/i },
  { muster: /matrox/i },
  { muster: /kiloview/i },
  { muster: /atomos/i },
  { muster: /analog way/i },
  { muster: /\bbarco\b/i },
  { muster: /christie digital/i },
  { muster: /lightware/i },
  { muster: /\bextron\b/i },
  { muster: /kramer electronics/i },
  { muster: /atlona/i },
  { muster: /crestron/i },
  { muster: /\bamx\b/i },
  { muster: /evertz/i },
  { muster: /haivision/i },
  { muster: /\bosee\b/i },
  { muster: /\bdisguise\b|d3 technologies/i },
  { muster: /green hippo/i },
  { muster: /av stumpfl/i },
  { muster: /dataton/i },
  { muster: /7thsense/i },
  // Kameras
  { muster: /axis communications/i },
  { muster: /\bsony\b/i, ohne: /interactive|computer entertainment|honda|tektronix/i },
  {
    muster: /panasonic/i,
    ohne: /automotive|appliances|ecology|life solutions|mobile|industrial|electric works|teradiode/i
  },
  { muster: /\bcanon\b/i, ohne: /electron tubes/i },
  { muster: /jvc ?kenwood/i },
  { muster: /ikegami/i },
  { muster: /bosch security/i },
  { muster: /hikvision/i },
  { muster: /zhejiang dahua|dahua technology/i },
  { muster: /ptzoptics/i },
  { muster: /birddog/i },
  { muster: /lumens digital/i },
  { muster: /marshall electronics/i },
  { muster: /vaddio/i },
  { muster: /aver information/i },
  // Projektoren
  { muster: /seiko epson/i },
  { muster: /nec display|sharp nec/i },
  { muster: /\bbenq\b/i },
  { muster: /optoma/i },
  { muster: /digital projection/i },
  { muster: /vivitek/i },
  // Audio: Pulte, Stageboxen, Funk, Intercom, Lautsprecher, Netzwerk-Audio
  { muster: /allen\s*(&|and)\s*heath/i },
  { muster: /music tribe|behringer|klark teknik/i },
  { muster: /yamaha corp/i },
  { muster: /sennheiser/i },
  { muster: /georg neumann/i },
  { muster: /\bshure\b/i },
  { muster: /audio-technica/i },
  { muster: /audinate/i },
  { muster: /\bdigico\b/i },
  { muster: /\bavid technology/i },
  { muster: /solid state logic/i },
  { muster: /calrec/i },
  { muster: /\blawo\b/i },
  { muster: /\bharman\b/i, ohne: /becker|automotive|connected/i },
  { muster: /d&b audiotechnik/i },
  { muster: /l-acoustics/i },
  { muster: /meyer sound/i },
  { muster: /powersoft/i },
  { muster: /lab\.gruppen/i },
  { muster: /\bqsc\b/i },
  { muster: /biamp/i },
  { muster: /symetrix/i },
  { muster: /focusrite/i },
  { muster: /waves audio/i },
  { muster: /directout/i },
  { muster: /\bmerging technologies/i },
  { muster: /optocore/i },
  { muster: /stagetec/i },
  { muster: /wisycom/i },
  { muster: /lectrosonics/i },
  { muster: /zaxcom/i },
  { muster: /clear-com/i },
  { muster: /riedel/i },
  { muster: /coda audio/i },
  { muster: /adamson/i },
  { muster: /\bnexo\b/i, ohne: /communications/i },
  { muster: /k-array/i },
  { muster: /\brcf\b/i },
  { muster: /dynacord/i },
  { muster: /teac corp/i },
  { muster: /presonus/i },
  { muster: /\bloud technologies|\bloud audio/i },
  { muster: /soundcraft/i },
  { muster: /\btc electronic/i },
  { muster: /fohhn/i },
  { muster: /sound devices/i },
  { muster: /zoom corporation/i },
  // Licht
  { muster: /electronic theatre controls/i },
  { muster: /\bma lighting/i },
  { muster: /chamsys/i },
  { muster: /avolites/i },
  { muster: /high end systems/i },
  { muster: /\brobe (show )?lighting/i },
  { muster: /robert juliat/i },
  { muster: /clay ?paky/i },
  { muster: /martin professional/i },
  { muster: /chauvet/i },
  { muster: /elation lighting/i },
  { muster: /ayrton/i },
  { muster: /german light products/i },
  { muster: /\benttec\b/i },
  { muster: /luminex/i },
  { muster: /swisson/i },
  { muster: /pathway connectivity/i },
  { muster: /pharos architectural/i },
  { muster: /madrix|inoage/i },
  { muster: /dmxking/i },
  { muster: /obsidian control/i }
]

/** CSV mit Anführungszeichen (auch "" darin und Zeilenumbrüche im Feld) in Zeilen zerlegen. */
export function parseCsv(text) {
  const zeilen = []
  let zeile = []
  let feld = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        feld += '"'
        i++
      } else if (c === '"') inQuotes = false
      else feld += c
    } else if (c === '"') inQuotes = true
    else if (c === ',') {
      zeile.push(feld)
      feld = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      zeile.push(feld)
      zeilen.push(zeile)
      zeile = []
      feld = ''
    } else feld += c
  }
  if (feld || zeile.length) {
    zeile.push(feld)
    zeilen.push(zeile)
  }
  return zeilen
}

/** Einträge einer Liste, die zu HERSTELLER passen: Präfix (Hex, klein) -> Name. */
export function filtere(text) {
  const out = {}
  for (const [registry, assignment, name] of parseCsv(text).slice(1)) {
    if (!registry || !assignment || !name) continue
    const n = name.replace(/\s+/g, ' ').trim()
    const hex = assignment.trim().toLowerCase()
    if (!/^[0-9a-f]{6,9}$/.test(hex)) continue
    if (HERSTELLER.some((h) => h.muster.test(n) && !(h.ohne && h.ohne.test(n)))) out[hex] = n
  }
  return out
}

async function lies(liste, dir) {
  if (dir) return readFile(join(dir, liste.datei), 'utf8')
  // Allgemeiner Name des Programms: Der Server lehnt Abrufe ohne Kennung manchmal ab.
  const res = await fetch(liste.url, { headers: { 'User-Agent': 'Mozilla/5.0 (oui-av-script)' } })
  if (!res.ok) throw new Error(`${liste.url}: HTTP ${res.status}`)
  return res.text()
}

function tabelle(name, eintraege, kommentar) {
  const zeilen = Object.keys(eintraege)
    .sort()
    .map((k) => `  '${k}': ${JSON.stringify(eintraege[k])},`)
  return `/** ${kommentar} */\nexport const OUI_AV_${name}: Record<string, string> = {\n${zeilen.join('\n')}\n}\n`
}

async function main() {
  const i = process.argv.indexOf('--dir')
  const dir = i > 0 ? process.argv[i + 1] : null
  const teile = {}
  for (const liste of LISTEN) {
    teile[liste.name] = filtere(await lies(liste, dir))
    console.log(`${liste.datei}: ${Object.keys(teile[liste.name]).length} Einträge`)
  }
  const datum = new Date().toISOString().slice(0, 10)
  const quelltext =
    `// Erzeugt von scripts/oui-av.mjs am ${datum} aus dem MAC-Register des IEEE (MA-L, MA-M, MA-S),\n` +
    `// gefiltert auf AV-Hersteller. Nicht von Hand ändern – Skript anpassen und neu erzeugen.\n\n` +
    tabelle('L', teile.L, '24-Bit-Präfixe (MA-L): 6 Hex-Ziffern, klein -> Hersteller') +
    '\n' +
    tabelle('M', teile.M, '28-Bit-Blöcke (MA-M): 7 Hex-Ziffern') +
    '\n' +
    tabelle('S', teile.S, '36-Bit-Blöcke (MA-S): 9 Hex-Ziffern')
  const prettier = await import('prettier')
  const optionen = (await prettier.resolveConfig(ZIEL)) ?? {}
  await writeFile(ZIEL, await prettier.format(quelltext, { ...optionen, filepath: ZIEL }))
  console.log(`geschrieben: ${ZIEL}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
