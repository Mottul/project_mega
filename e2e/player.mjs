// Video-Player: Playlist löschen nur nach Rückfrage (auch mit „anderem Fenster“), parallele
// Importe, dieselbe Quelle zweimal, gleichnamige Kopien aus verschiedenen Ordnern, Import-Art
// „Unverändert“ (Datei 1:1, kein Neu-Einbacken, ProRes abgelehnt, Wiedergabe mit Rändern; PCM-Ton
// bleibt, Dolby-Ton wird umgerechnet und das Bild nicht angefasst – beides ist zu hören, B57).
// Aus den Cloud-Läufen vom 7. Oktober 2026 übernommen. Die Importe brauchen das gebündelte
// ffmpeg (`npm run ff:fetch`); ohne es werden sie übersprungen.
//
// Stolpersteine, die hier schon gelöst sind:
// - Der Einstellungs-Broadcast erreicht das Fenster nicht, das die Änderung selbst auslöst.
//   „Ein anderes Fenster speichert“ heißt deshalb: wirklich ein zweites Fenster öffnen.
// - Dieselbe Route noch einmal zu setzen lädt nichts neu. Für frische Einstellungen erst
//   speichern, dann zu `/` und zurück navigieren.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  findFfmpeg,
  holdConfirm,
  launchApp,
  openRoute,
  resolveConfirm,
  runSteps,
  Skip,
  sleep,
  stubConfirmSequence,
  waitFor
} from './harness.mjs'

const ctx = await launchApp()
const { app, page: w } = ctx
const ffmpeg = findFfmpeg()
const clipsDir = mkdtempSync(join(tmpdir(), 'mottulbox-e2e-clips-'))

const settings = () => w.evaluate(() => window.api.getSettings())
const savedPlaylists = async () => (await settings()).player.savedPlaylists.map((p) => p.name)
const wall = { width: 1280, height: 720 }
const finished = (l) => l.every((j) => ['done', 'error'].includes(j.status))
const convertList = () => w.evaluate(() => window.api.player.convertList())

/** Zeigt den Player frisch (erst `/`, dann zurück), damit er die Einstellungen neu liest. */
async function reopenPlayer() {
  await openRoute(w, '/')
  await sleep(300)
  await openRoute(w, '/tool/video-player')
}

function makeClip(name, seconds = 6, tone = 400) {
  if (!ffmpeg) throw new Skip('ffmpeg fehlt (npm run ff:fetch)')
  const file = join(clipsDir, name)
  execFileSync(ffmpeg, [
    ...['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=1280x720:r=25:d=${seconds}`],
    ...['-f', 'lavfi', '-i', `sine=f=${tone}:d=${seconds}`],
    ...['-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest', file]
  ])
  return file
}

/** Quelle in beliebiger Größe und Art (vcodec + Ton), z.B. für „Unverändert“ */
function makeSource(name, w, h, vcodec = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p'], ton = 'aac') {
  if (!ffmpeg) throw new Skip('ffmpeg fehlt (npm run ff:fetch)')
  const file = join(clipsDir, name)
  execFileSync(ffmpeg, [
    ...['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=${w}x${h}:r=25:d=3`],
    ...['-f', 'lavfi', '-i', 'sine=f=500:d=3'],
    ...vcodec,
    ...['-c:a', ton, '-shortest', file]
  ])
  return file
}
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
/** Prüfsumme der Videospur, gleich in welcher Datei sie steckt */
const bildSumme = (file) =>
  execFileSync(
    ffmpeg,
    ['-v', 'error', '-i', file, '-map', '0:v:0', '-c', 'copy', '-f', 'md5', '-'],
    { encoding: 'utf8' }
  )
/**
 * Spielt das Medium in der Vorschau und wartet auf Ton. Chromium meldet nicht, wenn es ihn nicht kann
 * – das Bild läuft einfach stumm weiter; nur die Zahl der dekodierten Bytes bleibt dann 0.
 */
async function hatTon(id) {
  await reopenPlayer()
  await w.evaluate(async (m) => {
    await window.api.player.command({ type: 'replace', mediaIds: [m] })
    await window.api.player.command({ type: 'play' })
  }, id)
  const bytes = await waitFor(
    () =>
      w.evaluate((m) => {
        const v = [...document.querySelectorAll('video')].find((e) => e.src.includes(m))
        return v?.webkitAudioDecodedByteCount
      }, id),
    10_000
  )
  await w.evaluate(() => window.api.player.command({ type: 'pause' }))
  return Boolean(bytes)
}
const mediaDir = () => join(ctx.userData, 'player-media')
const library = () => w.evaluate(() => window.api.player.libraryList())

/** Importiert und wartet, bis alle Aufträge fertig sind; liefert Liste und höchste Parallelität. */
async function importAndWait(sources, expectedJobs, fitMode = 'bars') {
  await w.evaluate(() => window.api.player.convertClearFinished())
  await w.evaluate((a) => window.api.player.import(a), { sources, fitMode, wall })
  let maxConv = 0
  const list = await waitFor(
    async () => {
      const l = await convertList()
      maxConv = Math.max(
        maxConv,
        l.filter((j) => ['converting', 'probing'].includes(j.status)).length
      )
      return l.length === expectedJobs && finished(l) ? l : null
    },
    120_000,
    100
  )
  assert.ok(list, 'Importe nicht rechtzeitig fertig')
  return { list, maxConv }
}

try {
  await w.getByText('Video-Player').first().waitFor({ timeout: 30_000 })
  // Breites Fenster: Die Schublade bleibt angeheftet, während die Schritte in der Playlist klicken.
  // Unter 1100 px schwebt sie und deckt die Playlist ab (Hauptfenster der CI unter Windows/macOS).
  await w.setViewportSize({ width: 1366, height: 768 })

  await runSteps('Video-Player', [
    [
      'Wand-Auflösung „Aus LED-Wall“: die gewählte Wand des Konfigurators',
      async () => {
        // frischer Konfigurator: 496-2,0, 4 × 2,5 m = 8 × 5 Module à 240 px
        await reopenPlayer()
        const schublade = w.getByRole('button', { name: 'Einstellungen', exact: true })
        if ((await schublade.getAttribute('aria-expanded')) !== 'true') await schublade.click()
        const head = w.getByTestId('settings-drawer').getByRole('button', { name: /^Wand/ })
        if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click()
        await w.getByRole('button', { name: 'Aus LED-Wall' }).click()
        assert.ok(
          await waitFor(async () => {
            const p = (await settings()).player
            return p.wallWidth === 1920 && p.wallHeight === 1200
          }, 5000),
          JSON.stringify((await settings()).player.wallWidth)
        )
      }
    ],
    [
      'Playlist löschen: Abbrechen behält, Bestätigen löscht',
      async () => {
        await w.evaluate(() =>
          window.api.setSettings({ player: { savedPlaylists: [{ name: 'Show A', mediaIds: [] }] } })
        )
        await reopenPlayer()
        await w.getByText('Show A').first().waitFor({ timeout: 15_000 })
        // „Import“ steht seit B35 zugeklappt unter „Erweitert“
        const importBereich = w
          .getByTestId('settings-drawer')
          .locator('section > button[data-info-name="Import"]')
        if ((await importBereich.getAttribute('aria-expanded')) !== 'true')
          await importBereich.click()
        assert.equal(await w.getByText('Gleichzeitige Importe', { exact: true }).count(), 1)
        assert.equal((await settings()).player.importConcurrency, 2, 'Standard: 2 parallel')
        await stubConfirmSequence(app, [1, 0])
        const del = w.getByRole('button', { name: 'Playlist „Show A“ löschen' })
        await del.click()
        await sleep(600)
        assert.deepEqual(await savedPlaylists(), ['Show A'])
        await del.click()
        await sleep(600)
        assert.deepEqual(await savedPlaylists(), [])
      }
    ],
    [
      'Playlist löschen: Stand nach der Rückfrage ist frisch (zweites Fenster speichert währenddessen)',
      async () => {
        await w.evaluate(() =>
          window.api.setSettings({ player: { savedPlaylists: [{ name: 'Akt 1', mediaIds: [] }] } })
        )
        await reopenPlayer()
        await w.getByText('Akt 1').first().waitFor({ timeout: 15_000 })
        await holdConfirm(app)
        await w.getByRole('button', { name: 'Playlist „Akt 1“ löschen' }).click()
        await sleep(400)
        // zweites Fenster, dessen Speichern an das erste gemeldet wird
        const opened = app.waitForEvent('window')
        await w.evaluate(() => window.api.openToolWindow('video-player'))
        const w2 = await opened
        await w2.waitForLoadState('domcontentloaded')
        await w2.evaluate(() =>
          window.api.setSettings({
            player: {
              savedPlaylists: [
                { name: 'Akt 1', mediaIds: [] },
                { name: 'Akt 2', mediaIds: [] }
              ]
            }
          })
        )
        await w.getByText('Akt 2').first().waitFor({ timeout: 15_000 })
        await resolveConfirm(app, true)
        await sleep(600)
        assert.deepEqual(await savedPlaylists(), ['Akt 2'])
        await w2.close()
      }
    ],
    [
      'drei Importe: höchstens zwei gleichzeitig (Vorgabe)',
      async () => {
        const clips = [1, 2, 3].map((i) => makeClip(`p${i}.mp4`, 6, 300 + i * 100))
        await reopenPlayer()
        const { list, maxConv } = await importAndWait(clips, 3)
        assert.ok(
          list.every((j) => j.status === 'done'),
          JSON.stringify(list.map((j) => [j.status, j.error]))
        )
        assert.equal(maxConv, 2)
      }
    ],
    [
      'dieselbe Quelle zweimal: beide fertig, ein Medium, ein Bibliothekseintrag',
      async () => {
        const twin = join(clipsDir, 'twin.mp4')
        copyFileSync(join(clipsDir, 'p1.mp4'), twin)
        await w.evaluate(() => window.api.player.convertClearFinished())
        await w.evaluate(
          (a) => {
            window.api.player.import(a)
            window.api.player.import(a)
          },
          { sources: [twin], fitMode: 'blur', wall }
        )
        const list = await waitFor(async () => {
          const l = await convertList()
          return l.length === 2 && finished(l) ? l : null
        }, 120_000)
        assert.ok(list, 'nicht rechtzeitig fertig')
        assert.ok(
          list.every((j) => j.status === 'done'),
          JSON.stringify(list.map((j) => [j.status, j.error]))
        )
        assert.equal(list[0].mediaId, list[1].mediaId)
        const lib = await w.evaluate(() => window.api.player.libraryList())
        assert.equal(lib.filter((x) => x.sourcePath === twin).length, 1)
      }
    ],
    [
      'gleichnamige Kopien aus zwei Ordnern: keine Fehler, eine Fassung, keine verwaisten Dateien',
      async () => {
        const src = makeClip('dup-src.mp4', 8)
        const when = new Date('2026-01-01T10:00:00Z')
        const copies = ['Tag1', 'Tag2'].map((d) => {
          const dir = join(clipsDir, 'show', d)
          mkdirSync(dir, { recursive: true })
          const f = join(dir, 'Opener.mp4')
          copyFileSync(src, f)
          utimesSync(f, when, when) // Explorer/Finder behalten die Änderungszeit beim Kopieren
          return f
        })
        const other = join(clipsDir, 'show', 'Tag1', 'Anderes.mp4')
        copyFileSync(src, other)
        const { list, maxConv } = await importAndWait([...copies, other], 3)
        assert.ok(
          list.every((j) => j.status === 'done'),
          JSON.stringify(list.map((j) => [j.title, j.status, j.error]))
        )
        assert.equal(maxConv, 2, 'die andere Datei soll an den Kopien vorbeiziehen')
        const lib = await w.evaluate(() => window.api.player.libraryList())
        assert.equal(lib.filter((x) => x.originalName === 'Opener.mp4').length, 1)
        const files = readdirSync(join(ctx.userData, 'player-media')).filter((f) =>
          f.endsWith('.mp4')
        )
        assert.equal(files.length, lib.length, `${files.length} Dateien, ${lib.length} Einträge`)
      }
    ],
    [
      'Unverändert: Datei bitgleich in der Bibliothek, Maße der Quelle, „Unverändert“ im Titel',
      async () => {
        // kleiner als die Wand und als MOV: Endung und Maße bleiben, nichts wird umgerechnet
        const src = makeSource('Roh.mov', 640, 360)
        const { list } = await importAndWait([src], 1, 'original')
        assert.equal(list[0].status, 'done', list[0].error)
        const item = (await library()).find((m) => m.id === list[0].mediaId)
        assert.ok(item, 'kein Bibliothekseintrag')
        assert.equal(item.fitMode, 'original')
        assert.deepEqual([item.width, item.height], [640, 360])
        assert.match(item.title, / · Unverändert$/)
        const stored = join(mediaDir(), `${item.id}.mov`)
        assert.ok(existsSync(stored), 'Kopie fehlt')
        assert.equal(sha(stored), sha(src), 'Kopie ist nicht bitgleich')
        // ein zweiter Import derselben Datei legt nichts Neues an
        await importAndWait([src], 1, 'original')
        assert.equal((await library()).filter((m) => m.originalName === 'Roh.mov').length, 1)
      }
    ],
    [
      'Unverändert: kein Neu-Einbacken bei anderer Wandgröße – nur, wenn ausdrücklich umgestellt',
      async () => {
        const item = (await library()).find((m) => m.originalName === 'Roh.mov')
        const big = { width: 1920, height: 1080 }
        const res = await w.evaluate(
          ([id, wall]) => window.api.player.reconvert([id], wall),
          [item.id, big]
        )
        assert.deepEqual(res, { jobIds: [], skipped: 0 })
        // ausdrücklich auf „Ränder“ umgestellt: gebacken, Endung wechselt .mov -> .mp4
        await w.evaluate(() => window.api.player.convertClearFinished())
        await w.evaluate(
          ([id, wall]) => window.api.player.reconvert([id], wall, 'bars'),
          [item.id, big]
        )
        assert.ok(
          await waitFor(async () => finished(await convertList()), 60_000),
          'Neu-Einbacken nicht fertig'
        )
        const after = (await library()).find((m) => m.id === item.id)
        assert.equal(after.fitMode, 'bars')
        assert.deepEqual([after.width, after.height], [1920, 1080])
        assert.ok(existsSync(join(mediaDir(), `${item.id}.mp4`)), 'gebackene Datei fehlt')
        assert.ok(!existsSync(join(mediaDir(), `${item.id}.mov`)), 'alte Kopie liegt noch da')
        // und zurück auf „unverändert“: wieder die bitgleiche Kopie
        await w.evaluate(() => window.api.player.convertClearFinished())
        await w.evaluate(
          ([id, wall]) => window.api.player.reconvert([id], wall, 'original'),
          [item.id, big]
        )
        assert.ok(await waitFor(async () => finished(await convertList()), 60_000))
        const back = (await library()).find((m) => m.id === item.id)
        assert.equal(back.fitMode, 'original')
        assert.equal(sha(join(mediaDir(), `${item.id}.mov`)), sha(join(clipsDir, 'Roh.mov')))
        assert.ok(!existsSync(join(mediaDir(), `${item.id}.mp4`)))
      }
    ],
    [
      'Unverändert: ProRes wird mit klarer Meldung abgelehnt, ohne Reste',
      async () => {
        const src = makeSource('Kamera.mov', 640, 360, ['-c:v', 'prores_ks', '-profile:v', '0'])
        const { list } = await importAndWait([src], 1, 'original')
        assert.equal(list[0].status, 'error')
        assert.match(list[0].error, /ProRes kann der Player nicht direkt abspielen/)
        const left = readdirSync(mediaDir()).filter((n) => n.startsWith(list[0].id))
        assert.deepEqual(left, [])
      }
    ],
    [
      'Unverändert: Kamera-Video mit PCM-Ton bleibt bitgleich, und der Ton ist zu hören (B57)',
      async () => {
        const src = makeSource('Kamera PCM.mov', 640, 360, undefined, 'pcm_s16be')
        const { list } = await importAndWait([src], 1, 'original')
        assert.equal(list[0].status, 'done', list[0].error)
        const item = (await library()).find((m) => m.id === list[0].mediaId)
        assert.equal(item.title, 'Kamera PCM · Unverändert')
        assert.equal(sha(join(mediaDir(), `${item.id}.mov`)), sha(src), 'nicht bitgleich')
        assert.ok(await hatTon(item.id), 'der Player spielt den Ton nicht')
      }
    ],
    [
      'Unverändert: Dolby-Ton wird umgerechnet, das Bild bleibt Bit für Bit, und der Ton ist zu hören (B57)',
      async () => {
        const src = makeSource('Film Dolby.mov', 640, 360, undefined, 'ac3')
        const { list } = await importAndWait([src], 1, 'original')
        assert.equal(list[0].status, 'done', list[0].error)
        const item = (await library()).find((m) => m.id === list[0].mediaId)
        assert.equal(item.title, 'Film Dolby · Ton umgerechnet')
        assert.equal(item.fitMode, 'original')
        assert.deepEqual([item.width, item.height], [640, 360])
        const stored = join(mediaDir(), `${item.id}.mp4`)
        assert.ok(existsSync(stored), 'Datei fehlt')
        assert.equal(bildSumme(stored), bildSumme(src), 'das Bild ist nicht dasselbe')
        assert.ok(await hatTon(item.id), 'der Player spielt den Ton nicht')
      }
    ],
    [
      'Wiedergabe: unverändertes Medium mit Rändern eingepasst, gebackene füllen die Wand',
      async () => {
        const item = (await library()).find((m) => m.originalName === 'Roh.mov')
        const baked = (await library()).find((m) => m.fitMode !== 'original')
        await w.evaluate(
          (ids) => window.api.player.command({ type: 'replace', mediaIds: ids }),
          [item.id, baked.id]
        )
        const displays = await w.evaluate(() => window.api.screen.list())
        await w.evaluate((id) => window.api.player.openOutput(id), displays[0].id)
        const out = await waitFor(
          async () => app.windows().find((p) => p.url().includes('player-output')) ?? null,
          10_000
        )
        assert.ok(out, 'Ausgabefenster fehlt')
        // Beide Ebenen sind geladen (die zweite hält das nächste Medium vor, sichtbar wird sie
        // per Deckkraft) – geprüft wird das Element, das genau dieses Medium zeigt
        const fitOf = (id) =>
          out.evaluate((mid) => {
            const el = [...document.querySelectorAll('video, img')].find(
              (e) => e.style.display === 'block' && (e.getAttribute('src') ?? '').includes(mid)
            )
            return el ? el.style.objectFit : null
          }, id)
        await w.evaluate(() => window.api.player.command({ type: 'goto', index: 0 }))
        assert.ok(
          await waitFor(async () => (await fitOf(item.id)) === 'contain', 10_000),
          'unverändertes Medium nicht eingepasst'
        )
        assert.ok(
          await waitFor(async () => (await fitOf(baked.id)) === 'fill', 10_000),
          'gebackenes Medium füllt nicht'
        )
        await w.evaluate(() => window.api.player.closeOutput())
      }
    ]
  ])
} finally {
  await ctx.close()
  rmSync(clipsDir, { recursive: true, force: true })
}
