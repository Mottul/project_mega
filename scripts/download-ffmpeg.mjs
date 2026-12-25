// Laedt HAP-faehige ffmpeg/ffprobe-Builds pro Plattform nach resources/ffmpeg/<os>/.
// HAP braucht --enable-libsnappy zur Compile-Zeit -> diese Quellen liefern das:
//   win   : BtbN "win64-gpl-8.1"   (GPL, .zip mit libsnappy/HAP)
//   linux : BtbN "linux64-gpl-8.1"
//   mac   : evermeet.cx 9.0.2      (einzelne Binaries, feste Fassung)
// BtbN: die Release-Reihe 8.1, nicht master (S10) – master und 9.x verlangen für NVENC einen
// NVIDIA-Treiber ab 610, den ältere Karten (Pascal, z. B. Quadro P1000) nie bekommen; 8.1 ist mit
// den NVENC-Headern 13.0 gebaut (Treiber ab 570). Dieselbe Reihe lädt die Aktualisierung in der
// App: FFMPEG_REIHE in src/main/services/ffmpeg/ffmpegUpdatePlan.ts – ffmpegUpdatePlan.test.ts
// prüft, dass die Adressen hier dazu passen.
// Aufruf: node scripts/download-ffmpeg.mjs [--platform win|mac|linux] [--all] [--force]
//         [--max-age <tage>]
// (ohne Argumente: aktuelle Plattform, nur laden, wenn noch keins da ist)
//
// --max-age: aktuell halten – neu laden, wenn der vorhandene Build älter ist (Stand in
// stand.json neben den Binaries). Läuft vor `dev`/`start`/`e2e` und beim Paketieren; schlägt
// das Laden fehl (offline, ffmpeg gerade in Benutzung), geht es mit dem vorhandenen weiter.
//
// Geprüft wird jeder Download, bevor er ausgepackt wird: BtbN gegen die checksums.sha256
// DESSELBEN Releases (wie die Aktualisierung in der App, services/ffmpeg/ffmpegUpdate.ts),
// evermeet gegen die veröffentlichte Größe der versionierten Datei (evermeet signiert nur per GPG).

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import https from 'node:https'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const SOURCES = {
  win: {
    type: 'zip',
    url: 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n8.1-latest-win64-gpl-8.1.zip',
    bins: ['ffmpeg.exe', 'ffprobe.exe']
  },
  linux: {
    type: 'tar.xz',
    url: 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n8.1-latest-linux64-gpl-8.1.tar.xz',
    bins: ['ffmpeg', 'ffprobe']
  },
  mac: {
    type: 'evermeet',
    // Eine feste Fassung, nie „release“: Das wurde am 20. November 2026 still die 9.1, und deren
    // neuer AAC-Encoder rechnet an manchem Ton endlos (mono, ein reiner Ton neben völliger Stille,
    // 192 kbit/s) – Import und Konverter standen für immer. 9.0.2 ist die neueste davor; die Reihe
    // 8.1 braucht der Mac nicht (NVENC), dort hat evermeet nur Älteres. Vor einem Wechsel läuft
    // player.lab.test.ts am Mac: Sein Fall mit Apple Lossless hing.
    // Die Angaben nennen je Binary Name, Version, Größe und Adresse der versionierten zip.
    fest: true, // altert nicht: einmal geladen, gibt es nichts Neueres (--max-age zählt hier nicht)
    infos: {
      ffmpeg: 'https://evermeet.cx/ffmpeg/info/ffmpeg/9.0.2',
      ffprobe: 'https://evermeet.cx/ffmpeg/info/ffprobe/9.0.2'
    },
    bins: ['ffmpeg', 'ffprobe']
  }
}

function osKey(platform = process.platform) {
  if (platform === 'win32' || platform === 'win') return 'win'
  if (platform === 'darwin' || platform === 'mac') return 'mac'
  return 'linux'
}

// 429/503: evermeet liefert über einen Spiegel aus, der kurz hintereinander folgende Downloads
// je Adresse abweist (ffprobe direkt nach ffmpeg) – CI-Runner teilen sich Adressen. Warten und
// von vorn versuchen, statt den Lauf abzubrechen.
const RETRY_STATUS = new Set([429, 503])
const RETRY_DELAYS = [10, 30, 60] // Sekunden, falls der Server kein Retry-After schickt

/** Retry-After (Sekunden oder HTTP-Datum) -> Sekunden, auf 1–120 begrenzt. */
function retryAfterSeconds(header, fallback) {
  const secs = header ? Number(header) : NaN
  const untilDate = header ? (Date.parse(header) - Date.now()) / 1000 : NaN
  const s = Number.isFinite(secs) ? secs : Number.isFinite(untilDate) ? untilDate : fallback
  return Math.min(120, Math.max(1, Math.ceil(s)))
}

async function download(url, dest) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await downloadOnce(url, dest)
    } catch (e) {
      if (!RETRY_STATUS.has(e.status) || attempt >= RETRY_DELAYS.length) throw e
      const wait = retryAfterSeconds(e.retryAfter, RETRY_DELAYS[attempt])
      console.log(`  … HTTP ${e.status}, neuer Versuch in ${wait} s`)
      await new Promise((r) => setTimeout(r, wait * 1000))
    }
  }
}

function downloadOnce(url, dest, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('Zu viele Redirects'))
    https
      .get(url, { headers: { 'User-Agent': 'av-toolbox-build' } }, (res) => {
        const status = res.statusCode ?? 0
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume()
          resolve(downloadOnce(res.headers.location, dest, redirects + 1))
          return
        }
        if (status !== 200) {
          res.resume()
          const err = new Error(`HTTP ${status} bei ${url}`)
          reject(Object.assign(err, { status, retryAfter: res.headers['retry-after'] }))
          return
        }
        // WICHTIG (wie in fetch-electron-bin.mjs): Abbrüche des Response-Streams
        // explizit behandeln. Ohne diese Handler löst der Promise bei einem
        // Verbindungsabriss NIE auf – der Event-Loop leert sich und Node beendet
        // sich still mit Exit 0 ("hing bei 99 %"), oder schlimmer: die Datei war
        // unvollständig. Deshalb auch die Vollständigkeit hart prüfen.
        const total = Number(res.headers['content-length'] || 0)
        let got = 0
        res.on('data', (c) => {
          got += c.length
        })
        res.on('aborted', () =>
          reject(new Error('Verbindung abgebrochen (Download unvollständig)'))
        )
        res.on('error', (err) => reject(new Error(`Download-Fehler: ${err.message}`)))
        const out = createWriteStream(dest)
        res.pipe(out)
        out.on('finish', () => {
          out.close(() => {
            if (total && got !== total) {
              reject(new Error(`Download unvollständig (${got} von ${total} Bytes)`))
            } else resolve()
          })
        })
        out.on('error', reject)
      })
      .on('error', reject)
  })
}

/** Kleine Textantwort (Prüfsummen, Infos) laden – über dieselben Umleitungen wie download(). */
async function fetchText(url) {
  const tmp = join(tmpdir(), `ff-text-${process.pid}-${Date.now()}`)
  try {
    await download(url, tmp)
    return readFileSync(tmp, 'utf8')
  } finally {
    rmSync(tmp, { force: true })
  }
}

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

/** Prüfsummen-Datei: je Zeile „<sha256>  <dateiname>“ (wie checksumFor in ffmpegUpdatePlan.ts). */
function checksumFor(text, name) {
  for (const line of text.split('\n')) {
    const m = /^([0-9a-f]{64})\s+\*?(\S+)$/i.exec(line.trim())
    if (m && m[2] === name) return m[1].toLowerCase()
  }
  return null
}

/** BtbN: Archiv gegen die checksums.sha256 desselben Releases prüfen. */
async function verifyBtbN(url, archive) {
  const name = url.slice(url.lastIndexOf('/') + 1)
  const sums = await fetchText(url.slice(0, url.lastIndexOf('/') + 1) + 'checksums.sha256')
  const expected = checksumFor(sums, name)
  if (!expected) throw new Error(`keine Prüfsumme für ${name} veröffentlicht`)
  const actual = sha256(archive)
  // „latest“ kann zwischen beiden Downloads wechseln – dann einfach später noch einmal
  if (actual !== expected) throw new Error(`Prüfsumme von ${name} stimmt nicht – nicht übernommen`)
  console.log(`  ✓ Prüfsumme stimmt (${actual.slice(0, 12)}…)`)
}

function run(cmd, args) {
  // Timeout: Ein hängender Entpacker würde sonst den Lauf (und damit dev/package) blockieren.
  const r = spawnSync(cmd, args, { stdio: 'inherit', timeout: 10 * 60_000 })
  if (r.error) throw new Error(`${cmd} nicht ausführbar: ${r.error.message}`)
  if (r.status !== 0 || r.signal) {
    throw new Error(`${cmd} fehlgeschlagen (Code ${r.status ?? r.signal ?? '?'})`)
  }
}

/** Das tar von Windows (bsdtar): kann ZIP, ein tar aus Git für Windows im PATH könnte es nicht.
 *  Nicht Expand-Archive: Unter PowerShell 7 gestartet (CI, Windows Terminal), erbt Windows
 *  PowerShell deren Modulpfad und scheitert seit 7.6.10 daran – meldet aber trotzdem Erfolg. */
const SYSTEM_TAR = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')

function findFile(dir, name) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const fp = join(dir, e.name)
    if (e.isDirectory()) {
      const found = findFile(fp, name)
      if (found) return found
    } else if (e.name.toLowerCase() === name.toLowerCase()) {
      return fp
    }
  }
  return null
}

function extract(file, destDir, type) {
  if (type === 'tar.xz') {
    run('tar', ['-xJf', file, '-C', destDir])
  } else if (process.platform === 'win32') {
    run(SYSTEM_TAR, ['-xf', file, '-C', destDir])
  } else {
    run('unzip', ['-o', file, '-d', destDir])
  }
}

const outDirOf = (targetOs) => join(ROOT, 'resources', 'ffmpeg', targetOs)
const hasBins = (targetOs) =>
  SOURCES[targetOs].bins.every((b) => existsSync(join(outDirOf(targetOs), b)))

/** Alter des vorhandenen Builds in Tagen (aus stand.json); null = unbekannt. */
function ageDays(outDir) {
  try {
    const { geladen } = JSON.parse(readFileSync(join(outDir, 'stand.json'), 'utf8'))
    const t = Date.parse(geladen)
    return Number.isFinite(t) ? (Date.now() - t) / 86_400_000 : null
  } catch {
    return null
  }
}

/**
 * Kommt der vorhandene Build aus einer anderen Quelle als heute eingestellt (Quelle in stand.json)?
 * Dann ist er falsch, egal wie jung: Nach dem Wechsel von master auf die Reihe 8.1 (S10) hätten
 * `--max-age` und der CI-Cache (restore-keys) sonst einen frischen master-Build behalten – und
 * `npm run package` ihn in den Installer gepackt.
 */
function sourceChanged(outDir, src) {
  try {
    const { quelle } = JSON.parse(readFileSync(join(outDir, 'stand.json'), 'utf8'))
    return quelle !== undefined && JSON.stringify(quelle) !== JSON.stringify(src.url ?? src.infos)
  } catch {
    return false // Stand unbekannt: entscheidet das Alter
  }
}

async function build(targetOs) {
  const src = SOURCES[targetOs]
  const outDir = outDirOf(targetOs)
  mkdirSync(outDir, { recursive: true })

  // Schon vorhanden? -> nicht erneut laden (spart ~220 MB pro Lauf); mit --max-age nur, solange
  // der Build jung genug ist; mit --force oder aus einer anderen Quelle immer neu
  if (!FORCE && hasBins(targetOs) && sourceChanged(outDir, src)) {
    console.log('  ↻ aus einer anderen Quelle geladen – lade den Build der eingestellten')
  } else if (!FORCE && hasBins(targetOs)) {
    const age = ageDays(outDir)
    if (MAX_AGE === null) {
      console.log(`  ✓ bereits vorhanden in ${outDir} (mit --force neu laden)`)
      return
    }
    if (age !== null && src.fest) {
      console.log('  ✓ feste Fassung, schon geladen')
      return
    }
    if (age !== null && age < MAX_AGE) {
      console.log(`  ✓ aktuell (vor ${age.toFixed(1).replace('.', ',')} Tagen geladen)`)
      return
    }
    console.log(
      age === null
        ? '  ↻ Stand unbekannt – lade den neuesten Build'
        : `  ↻ ${Math.floor(age)} Tage alt – lade den neuesten Build`
    )
  }
  const tmp = join(tmpdir(), `ff-${targetOs}-${Date.now()}`)
  mkdirSync(tmp, { recursive: true })

  try {
    if (src.type === 'evermeet') {
      for (const bin of src.bins) {
        const info = JSON.parse(await fetchText(src.infos[bin]))
        const zipInfo = info?.download?.zip
        if (!zipInfo?.url || !Number.isFinite(zipInfo.size)) {
          throw new Error(`evermeet: keine Download-Angaben für ${bin}`)
        }
        const zip = join(tmp, `${bin}.zip`)
        console.log(`  ↓ ${zipInfo.url}`)
        await download(zipInfo.url, zip)
        const size = statSync(zip).size
        if (size !== zipInfo.size) {
          throw new Error(`${bin}: ${size} statt ${zipInfo.size} Bytes – nicht übernommen`)
        }
        console.log(`  ✓ Größe stimmt (${bin} ${info.version})`)
        extract(zip, tmp, 'zip')
      }
    } else {
      const archive = join(tmp, src.type === 'zip' ? 'ffmpeg.zip' : 'ffmpeg.tar.xz')
      console.log(`  ↓ ${src.url}`)
      await download(src.url, archive)
      await verifyBtbN(src.url, archive)
      extract(archive, tmp, src.type)
    }

    // erst alle neben das Ziel kopieren, dann austauschen: ein abgebrochener Lauf hinterlässt
    // nie eine halbe Binary (läuft ffmpeg gerade, scheitert unter Windows das Umbenennen)
    const fresh = src.bins.map((bin) => {
      const found = findFile(tmp, bin)
      if (!found) throw new Error(`${bin} im Archiv nicht gefunden`)
      const next = join(outDir, `${bin}.neu`)
      copyFileSync(found, next)
      if (targetOs !== 'win') chmodSync(next, 0o755)
      return { next, target: join(outDir, bin) }
    })
    try {
      for (const f of fresh) renameSync(f.next, f.target)
    } finally {
      for (const f of fresh) rmSync(f.next, { force: true })
    }

    // Verifikation nur moeglich, wenn das Ziel der aktuellen Plattform entspricht
    let version = null
    if (targetOs === osKey()) {
      const ffmpegBin = join(outDir, targetOs === 'win' ? 'ffmpeg.exe' : 'ffmpeg')
      const r = spawnSync(ffmpegBin, ['-hide_banner', '-encoders'], { encoding: 'utf-8' })
      const hasHap = (r.stdout ?? '').split('\n').some((l) => /^\s*[A-Z.]{6}\s+hap\b/i.test(l))
      console.log(hasHap ? '  ✓ HAP-Encoder vorhanden' : '  ⚠ HAP-Encoder NICHT gefunden!')
      const v = spawnSync(ffmpegBin, ['-version'], { encoding: 'utf-8' })
      version = (v.stdout ?? '').split('\n')[0].trim() || null
      if (version) console.log(`  ✓ ${version}`)
    }
    writeFileSync(
      join(outDir, 'stand.json'),
      JSON.stringify(
        { geladen: new Date().toISOString(), quelle: src.url ?? src.infos, version },
        null,
        2
      ) + '\n'
    )
    console.log(`  ✓ abgelegt in ${outDir}`)
  } finally {
    try {
      rmSync(tmp, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
  }
}

const argv = process.argv.slice(2)
const FORCE = argv.includes('--force')
const MAX_AGE = argv.includes('--max-age') ? Number(argv[argv.indexOf('--max-age') + 1]) : null
if (MAX_AGE !== null && !(MAX_AGE >= 0)) throw new Error('--max-age braucht eine Zahl (Tage)')
let targets = [osKey()]
if (argv.includes('--all')) targets = ['win', 'mac', 'linux']
else if (argv.includes('--platform')) targets = [osKey(argv[argv.indexOf('--platform') + 1])]

for (const t of targets) {
  console.log(`\n=== ffmpeg fuer ${t} ===`)
  try {
    await build(t)
  } catch (err) {
    // Aktuell-Halten darf den Start nie blockieren: offline oder ffmpeg in Benutzung -> weiter
    if (MAX_AGE === null) throw err
    console.warn(
      hasBins(t)
        ? `  ⚠ Aktualisieren fehlgeschlagen (${err.message}) – weiter mit dem vorhandenen ffmpeg`
        : `  ⚠ ffmpeg nicht geladen (${err.message}) – die Werkzeuge zeigen einen Hinweis`
    )
  }
}
