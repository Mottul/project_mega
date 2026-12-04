// Kein Skript: Diagnose für den Ton im Player-Stream (stream.mjs). Misst jede Teilstrecke für
// sich, damit ein Versatz Ton − Bild im Strom eine Ursache bekommt:
// - Spiegel: wann zeichnet das Offscreen-Fenster den Blitz (requestVideoFrameCallback: der Frame,
//   in dem er gezeichnet wird) und wo steht dabei die Medien-Uhr – daraus seine Kennung (ST8:
//   wann die Uhr beim Bild stand) und wie spät nach der Uhr er gezeichnet wird
// - Bild: wann kommt dieses Bild als paint im main an, und welche Kennung trägt es (die Leiste
//   unter dem Bild, src/shared/bildkennung.ts) – nach ihr legt der Bildtakt es in den Strom
// - Ton: wann kommt der Block mit dem Piep im main an, und wie laufen die Sample-Nummern gegen
//   die Uhr (die Uhr der Soundkarte ist nicht die des Rechners)
// Alles nur im Test eingehängt (app.evaluate, executeJavaScript) – der Produktcode bleibt frei.

const SR = 48000
/** Testclip (stream.mjs): 30 Bilder/s, ein Blitz ab Medienzeit 1, 3, 5 … s für drei Bilder */
const BILD_MS = 1000 / 30
const imBlitz = (m) => (m - 1) % 2 >= -0.001 && (m - 1) % 2 < 0.09
/** So weit (ms) liegt die Kennung eines Bildes neben der Medien-Uhr, wie die Diagnose sie misst
 *  (Spiegel und Diagnose lesen die Uhr je für sich) – ein Bild daneben wären 33 ms */
const NEBEN_MAX_MS = 15

/**
 * Wann die Medien-Uhr bei dem Bild eines Rückrufs stand (Wanduhr in ms) – so rechnet auch der
 * Spiegel seine Kennung (kennungNachMedienUhr): Wanduhr beim Lesen der Uhr minus so viel, wie sie
 * schon über das Bild hinaus war.
 */
const medienUhr = (r) => r.frame + r.nachFrame - ((r.uhr - r.m) * 1000) / (r.rate > 0 ? r.rate : 1)

/** Spiegelfenster des Players im main finden (Offscreen, Route #/player-ndi) */
const SPIEGEL = `(BrowserWindow) =>
  BrowserWindow.getAllWindows().find(
    (w) => !w.isDestroyed() && w.webContents.isOffscreen() && w.webContents.getURL().includes('player-ndi')
  )`

/** Messung einhängen. Muss laufen, während der Player spielt und der Spiegel offen ist. */
export async function starteDiagnose(app) {
  const ok = await app.evaluate(({ BrowserWindow, ipcMain }, finde) => {
    const win = eval(finde)(BrowserWindow)
    if (!win) return false
    const d = { paints: [], ton: [] }
    globalThis.__avDiag = d
    // Kennung wie in der Erfassung (shared/bildkennung.ts): 40 Felder zu 6 CSS-px, je Feld die
    // Mitte, 32 Bit Wanduhr und CRC-8
    const crc8 = (wert) => {
      let c = 0xff
      for (let i = 0; i < 4; i++) {
        c ^= (wert >>> (8 * i)) & 0xff
        for (let b = 0; b < 8; b++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff
      }
      return c
    }
    const ZWEI32 = 2 ** 32
    const volleZeit = (unten, t) => {
      const basis = t - (((t % ZWEI32) + ZWEI32) % ZWEI32)
      let beste = basis + unten
      for (const k of [basis - ZWEI32 + unten, basis + ZWEI32 + unten]) {
        if (Math.abs(k - t) < Math.abs(beste - t)) beste = k
      }
      return beste
    }
    win.webContents.on('paint', (_e, _dirty, image) => {
      if (d.paints.length > 5000) return
      const t = Date.now()
      // Bildfläche ohne die Leiste darunter (8 CSS-px, mit Bildschirm-Skalierung mehr Zeilen)
      const { width, height: paintHoehe } = image.getSize()
      const [cw, ch] = win.getContentSize()
      const leiste = ch > 8 ? Math.round((8 * paintHoehe) / ch) : 0
      const height = paintHoehe - leiste
      const px = image
        .crop({
          x: Math.floor(width / 2) - 2,
          y: Math.floor(height / 2) - 2,
          width: 4,
          height: 4
        })
        .toBitmap()
      let summe = 0
      for (let i = 0; i < px.length; i += 4) summe += (px[i] + px[i + 1] + px[i + 2]) / 3
      let kennung = null
      if (leiste > 0 && cw > 0) {
        const skala = width / cw
        const lw = Math.min(width, Math.ceil(240 * skala) + 2)
        const l = image.crop({ x: 0, y: height, width: lw, height: leiste }).toBitmap()
        const ly = Math.floor(leiste / 2)
        let unten = 0
        let pruef = 0
        for (let k = 0; k < 40; k++) {
          const i = (ly * lw + Math.floor((k * 6 + 3) * skala)) * 4
          const hell = (l[i] + l[i + 1] + l[i + 2]) / 3 > 127
          if (k < 32) unten += hell ? 2 ** k : 0
          else if (hell) pruef |= 1 << (k - 32)
        }
        if (pruef === crc8(unten)) kennung = volleZeit(unten, t)
      }
      d.paints.push({ t, hell: summe / (px.length / 4), kennung })
    })
    ipcMain.on('player:ndiAudio', (_e, chunk) => {
      if (d.ton.length > 5000 || !chunk?.channels?.[0]) return
      const ch = chunk.channels[0]
      let onset = -1
      for (let i = 0; i < ch.length; i++) {
        if (Math.abs(ch[i]) > 0.05) {
          onset = i
          break
        }
      }
      d.ton.push({
        t: Date.now(),
        gerendert: chunk.gerendert,
        frame: chunk.frame ?? -1,
        len: ch.length,
        onset
      })
    })
    return true
  }, SPIEGEL)
  if (!ok) return false
  // Im Spiegel: jedes gezeichnete Bild mit Medienzeit, Wanduhr des Frames (wie die Kennung) und
  // Medien-Uhr beim Rückruf – daraus, wie spät es nach der Uhr gezeichnet wurde
  await app.evaluate(async ({ BrowserWindow }, finde) => {
    const win = eval(finde)(BrowserWindow)
    await win.webContents.executeJavaScript(`(() => {
      window.__rvfc = []
      for (const v of document.querySelectorAll('video')) {
        const cb = (now, meta) => {
          if (window.__rvfc.length < 5000 && !v.paused) {
            const jetzt = performance.now()
            window.__rvfc.push({
              m: meta.mediaTime,
              // wie im Spiegel über Date.now() umgerechnet
              frame: Date.now() - (jetzt - now),
              // Medien-Uhr beim Rückruf, so lange nach dem Frame
              uhr: v.currentTime,
              nachFrame: jetzt - now,
              rate: v.playbackRate
            })
          }
          v.requestVideoFrameCallback(cb)
        }
        v.requestVideoFrameCallback(cb)
      }
    })()`)
  }, SPIEGEL)
  return true
}

/**
 * Nur fürs Labor: die Seite des Spiegels drosseln (DevTools wie in spiegel.mjs) – er lässt dann
 * Bilder aus wie der Linux-Runner ohne GPU; wie viele, hängt vom Rechner ab. `rate` 1 hebt es auf.
 */
export async function spiegelDrosseln(app, rate) {
  await app.evaluate(
    async ({ BrowserWindow }, { finde, rate }) => {
      const wc = eval(finde)(BrowserWindow)?.webContents
      if (!wc) return
      if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
      await wc.debugger.sendCommand('Emulation.setCPUThrottlingRate', { rate })
      if (rate === 1) wc.debugger.detach()
    },
    { finde: SPIEGEL, rate }
  )
}

/** Messwerte einsammeln */
export async function holeDiagnose(app) {
  return app.evaluate(async ({ BrowserWindow }, finde) => {
    const win = eval(finde)(BrowserWindow)
    const rvfc = win ? await win.webContents.executeJavaScript('window.__rvfc || []') : []
    return { ...(globalThis.__avDiag ?? { paints: [], ton: [] }), rvfc }
  }, SPIEGEL)
}

/** Steigung einer Ausgleichsgeraden y über x */
function steigung(xs, ys) {
  const n = xs.length
  if (n < 2) return NaN
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    den += (xs[i] - mx) ** 2
  }
  return num / den
}

const median = (a) => {
  if (!a.length) return NaN
  const s = [...a].sort((x, y) => x - y)
  return s[Math.floor(s.length / 2)]
}

/**
 * Auswertung: je Blitz die Kennung seines Bildes (wann die Medien-Uhr beim Blitz stand, ST8) als
 * Bezug. Bild = paint im main − Kennung (der Weg zum paint – der Bildtakt legt das Bild trotzdem
 * nach der Kennung); Ton = Platz des Piep-Samples, eingeordnet wie im Ton-Takt (Anker am
 * pünktlichsten Block der ersten 2 s, danach nach Sample-Nummer, dazu der Weg des Bildes laut
 * Sender) − Kennung. Passt der Ausgleich, liegt der Ton um den Versatz im Takt neben der Kennung
 * (Protokollzeile „Weg des Bildes“). Dazu die Gänge der Uhren gegen die Wanduhr in ppm: die
 * Medien-Uhr nach currentTime (die Zeiten der gezeigten Bilder springen, wenn der Spiegel ein Bild
 * früher oder später zeichnet), die Ton-Uhr nach den Sample-Nummern.
 */
export function werteDiagnoseAus(d, { bildwegMs = 0 } = {}) {
  // Medien-Uhr des Spiegels (Sekunden Medienzeit je Sekunde Wanduhr, nach currentTime)
  const rv = d.rvfc.filter((x) => Number.isFinite(x.m) && Number.isFinite(x.frame))
  const mitUhr = rv.filter((x) => Number.isFinite(medienUhr(x)))
  const medienPpm =
    (steigung(
      mitUhr.map((x) => medienUhr(x) / 1000),
      mitUhr.map((x) => x.m)
    ) -
      1) *
    1e6
  // Wie spät gezeichnet gegen die Medien-Uhr: Uhr beim Rückruf − Medienzeit des Bildes, abzüglich
  // der Zeit seit dem Frame (so misst es auch der Spiegel, PlaybackEngine.tsx)
  const verzug = rv
    .filter((x) => Number.isFinite(x.uhr) && x.rate > 0)
    .map((x) => ((x.uhr - x.m) * 1000) / x.rate - x.nachFrame)
  const verzugMs = median(verzug)
  const verzugSpanne = verzug.length
    ? [Math.round(Math.min(...verzug)), Math.round(Math.max(...verzug))]
    : []
  // Ton-Uhr über die pünktlichsten Blöcke je Sekunde (Schübe nach Hängern zählen so nicht):
  // Verspätung = Ankunft − Zeit des Blockendes nach Sample-Nummer
  const ton = d.ton.filter((x) => x.frame >= 0)
  // wie der Ton-Takt: Zeit des Blockendes = Renderzeit aus dem Spiegel, sonst die Ankunft
  const zeit = (x) => (Number.isFinite(x.gerendert) ? x.gerendert : x.t)
  const spaet = (x) => zeit(x) - ((x.frame + x.len) * 1000) / SR
  // Verzug bis zur Ankunft im main (Median), nur zur Auskunft
  const ankunftNachRender = median(
    ton.filter((x) => Number.isFinite(x.gerendert)).map((x) => x.t - x.gerendert)
  )
  // Renderzeit gegen die Sample-Nummer: Blöcke, die der Spiegel deutlich zu früh meldet (Schub
  // des Ton-Threads nach einem Stocken), gemessen am Median der Blöcke ringsum
  const versatz = ton
    .filter((x) => Number.isFinite(x.gerendert))
    .map((x) => x.gerendert - ((x.frame + x.len) * 1000) / SR)
  const zuFrueh = versatz
    .map((w, i) => median(versatz.slice(Math.max(0, i - 22), i + 23)) - w)
    .filter((vorMedian) => vorMedian >= 25)
  const puenktlich = []
  for (const x of ton) {
    const s = Math.floor(x.t / 1000)
    const p = puenktlich.at(-1)
    if (!p || p.s !== s) puenktlich.push({ s, x })
    else if (spaet(x) < spaet(p.x)) p.x = x
  }
  const tonPpm =
    (steigung(
      puenktlich.map((p) => p.x.t / 1000),
      puenktlich.map((p) => (p.x.frame + p.x.len) / SR)
    ) -
      1) *
    1e6
  // wie der Ton-Takt: Anker am pünktlichsten Block der ersten 2 s
  const anker = ton.length ? Math.min(...ton.filter((x) => x.t < ton[0].t + 2000).map(spaet)) : 0
  // dazu der Weg des Bildes, um den der Sender den Ton später legt
  const platz = (f) => (f * 1000) / SR + anker + bildwegMs
  // genaue Zeichenrate: Zahl der paints über die ganze Zeit (der Median rundet auf ganze ms)
  const paintHz =
    d.paints.length > 1 ? ((d.paints.length - 1) * 1000) / (d.paints.at(-1).t - d.paints[0].t) : NaN
  const spiegelHz = rv.length > 1 ? ((rv.length - 1) * 1000) / (rv.at(-1).frame - rv[0].frame) : NaN
  const tonAbstand = median(ton.slice(1).map((x, i) => x.t - ton[i].t))
  // Weg zum paint: Ankunft gegen die Kennung, die er trägt (jede Kennung einmal, der erste paint)
  const gesehen = new Set()
  const wege = []
  for (const p of d.paints) {
    if (p.kennung === null || gesehen.has(p.kennung)) continue
    gesehen.add(p.kennung)
    wege.push(p.t - p.kennung)
  }
  const ohneKennung = d.paints.filter((p) => p.kennung === null).length

  // Blitze im Spiegel: erstes Bild mit Medienzeit 1, 3, 5 … s
  const blitze = rv.filter((x, i) => imBlitz(x.m) && !(i > 0 && imBlitz(rv[i - 1].m)))
  // Pieps: erstes lautes Sample nach mindestens 0,5 s Ruhe, eingeordnet wie im Ton-Takt
  const pieps = []
  let letzterPiep = -Infinity
  for (const b of ton) {
    if (b.onset < 0) continue
    const f = b.frame + b.onset
    if (f - letzterPiep < SR / 2) continue
    letzterPiep = f
    pieps.push({ t: platz(f) })
  }
  const paare = []
  for (const b of blitze) {
    // der erste paint mit der Kennung dieses Blitzes (bis NEBEN_MAX_MS: Spiegel und Diagnose
    // lesen die Medien-Uhr je für sich, Date.now() hat ganze ms)
    const uhr = medienUhr(b)
    const p = d.paints.find((x) => x.kennung !== null && Math.abs(x.kennung - uhr) <= NEBEN_MAX_MS)
    const bezug = p ? p.kennung : uhr
    const s = pieps.find((x) => Math.abs(x.t - bezug) < 500)
    paare.push({
      bildMs: p ? Math.round(p.t - bezug) : null,
      tonMs: s ? Math.round(s.t - bezug) : null
    })
  }
  const r = (v) => (Number.isFinite(v) ? Math.round(v) : null)
  return {
    medienPpm: r(medienPpm),
    tonPpm: r(tonPpm),
    ankunftNachRenderMs: r(ankunftNachRender),
    renderZuFrueh: zuFrueh.length,
    renderZuFruehMaxMs: zuFrueh.length ? Math.round(Math.max(...zuFrueh)) : 0,
    verzugMs: r(verzugMs),
    verzugSpanne,
    wegZumPaintMs: r(median(wege)),
    wegZumPaintMaxMs: wege.length ? Math.round(Math.max(...wege)) : null,
    ohneKennung,
    paintHz: Math.round(paintHz * 1000) / 1000,
    spiegelHz: Math.round(spiegelHz * 1000) / 1000,
    tonAbstandMs: tonAbstand,
    bilder: rv.length,
    paints: d.paints.length,
    bloecke: ton.length,
    paare
  }
}

/** Zeitstempel im Strom (PTS in s) -> Wanduhr (ms): ffmpeg zählt die Bilder ab einem Rasterpunkt
 *  seit 1970 (in 90 kHz, alle 2^33 Ticks von vorn), der MPEG-TS-Muxer schiebt Bild und Ton um
 *  1,4 s (Skill ffmpeg-labor) */
const UMLAUF_S = 2 ** 33 / 90000
const MUX_S = 1.4
function wanduhrAusPts(pts) {
  const roh = pts - MUX_S
  return (roh + Math.round((Date.now() / 1000 - roh) / UMLAUF_S) * UMLAUF_S) * 1000
}

/**
 * Je Paar aus dem Strom (`blitzUndPiep`): wie weit neben seiner Kennung das Blitzbild im Strom
 * liegt, und wie lange nach seiner Renderzeit der Piep. Daran steht, auf welcher Seite ein
 * Ausreißer entsteht: Bild nicht auf seinem Platz (Bildtakt, main beschäftigt) oder Ton falsch
 * eingeordnet (Ton-Takt). Ruhig erwartet: Bild um den Versatz im Takt neben der Kennung (höchstens
 * ein halbes Bild), Ton um den Weg des Bildes, den der Sender ausgleicht (eben diesen Versatz).
 *
 * Dazu `ausgelassen`: wie viele Bilder vom Anfang des Blitzes kein paint zeigte (0 bis 2). Schafft
 * der Spiegel keine 30 Bilder/s (Linux-Runner ohne GPU: 21 bis 24), fehlt mal das erste Bild eines
 * Blitzes, mal auch das zweite – im Strom beginnt der Blitz dann ein oder zwei Bilder später, obwohl
 * jedes Bild an seinem Platz liegt. Gezählt an der Medienzeit des ersten hellen paints, nicht an
 * Wanduhren: Lag ein gezeichnetes Bild neben seinem Platz, zählt das nicht hierzu (`bildMs` zeigt
 * es), ebenso wenig ein Spiegel, der zu spät zeichnet.
 *
 * Und `piepAnkunft`: Wanduhr, zu der der Block mit dem Piep im main ankam – mit dem Weg des Bildes,
 * der da galt, zeigt `tonMs`, wie weit der Ton-Takt neben der Renderzeit lag (stream.mjs). Dazu
 * `nebenMs`: wie weit die Kennung des Blitzbildes neben der Medien-Uhr dieses Bildes liegt, wie
 * die Diagnose sie im Spiegel misst – seit ST8 nur das Zittern beim Lesen der Uhr (vorher die
 * Verspätung des Spiegels, bis ±37 ms).
 */
export function streamZuordnung(d, paare) {
  const hell = d.paints.filter((p, i) => p.hell > 128 && (i === 0 || d.paints[i - 1].hell <= 128))
  const rv = d.rvfc.filter((x) => Number.isFinite(x.m) && Number.isFinite(x.frame))
  const pieps = []
  let letzter = -Infinity
  for (const b of d.ton) {
    if (b.onset < 0 || b.frame < 0 || !Number.isFinite(b.gerendert)) continue
    const f = b.frame + b.onset
    if (f - letzter < SR / 2) continue
    letzter = f
    pieps.push({ t: b.gerendert - ((b.len - b.onset) * 1000) / SR, ankunft: b.t })
  }
  return paare.map((p) => {
    const bild = wanduhrAusPts(p.blitz)
    const ton = wanduhrAusPts(p.blitz + p.versatzMs / 1000)
    // der helle paint, dessen Kennung dem Platz des Blitzbildes am nächsten liegt
    const kandidaten = hell.filter((x) => x.kennung !== null && Math.abs(x.kennung - bild) < 500)
    const paint = kandidaten.sort(
      (a, b) => Math.abs(a.kennung - bild) - Math.abs(b.kennung - bild)
    )[0]
    const piep = pieps.find((x) => Math.abs(x.t - ton) < 300)
    const quelle = paint ? bildDesPaints(rv, paint) : null
    const m = quelle?.m ?? null
    return {
      bildMs: paint ? Math.round(bild - paint.kennung) : null,
      tonMs: piep === undefined ? null : Math.round(ton - piep.t),
      piepAnkunft: piep?.ankunft ?? null,
      nebenMs: quelle?.nebenMs ?? null,
      ausgelassen: m !== null && imBlitz(m) ? Math.round((((m - 1) % 2) * 1000) / BILD_MS) : 0
    }
  })
}

/**
 * Medienzeit des Bildes, das ein paint zeigt, und wie weit seine Kennung neben der Medien-Uhr
 * dieses Bildes liegt. Die Kennung sagt, wann die Uhr beim Bild stand (ST8) – vom Rückruf, dessen
 * Uhr ihr am nächsten liegt, sind es j Bilder zu je 33,3 ms. Ohne Rückruf bis eine halbe Sekunde
 * daneben null (dann wird nichts abgezogen).
 */
function bildDesPaints(rv, paint) {
  let beste = null
  for (const r of rv) {
    const uhr = medienUhr(r)
    if (!Number.isFinite(uhr)) continue
    if (!beste || Math.abs(paint.kennung - uhr) < Math.abs(paint.kennung - beste.uhr)) {
      beste = { r, uhr }
    }
  }
  if (!beste || Math.abs(paint.kennung - beste.uhr) > 500) return null
  const { r, uhr } = beste
  const rate = r.rate > 0 ? r.rate : 1
  const j = Math.round(((paint.kennung - uhr) * rate) / BILD_MS)
  return {
    m: r.m + (j * BILD_MS) / 1000,
    nebenMs: Math.round(paint.kennung - uhr - (j * BILD_MS) / rate)
  }
}

/** Eine Zeile für das Protokoll des Tests */
export function diagnoseZeile(a) {
  const p = a.paare.map((x) => `${x.bildMs ?? '?'}/${x.tonMs ?? '?'}`).join(' ')
  return (
    `Uhren gegen die Wanduhr: Medien-Uhr ${a.medienPpm} ppm, Ton ${a.tonPpm} ppm; ` +
    `paint ${a.paintHz} Hz (Bilder im Spiegel ${a.spiegelHz} Hz), Tonblock alle ${a.tonAbstandMs} ms ` +
    `(Ankunft ${a.ankunftNachRenderMs ?? '?'} ms nach dem Rendern; Renderzeit ` +
    `${a.renderZuFrueh} Blöcke ≥ 25 ms zu früh, bis ${a.renderZuFruehMaxMs} ms); ` +
    `gezeichnet ${a.verzugMs} ms nach der Medien-Uhr (${a.verzugSpanne.join(' … ')}); ` +
    `paint ${a.wegZumPaintMs ?? '?'} ms nach der Kennung (größter ${a.wegZumPaintMaxMs ?? '?'}, ` +
    `${a.ohneKennung} paints ohne) ` +
    `(${a.bilder} Bilder im Spiegel, ${a.paints} paints, ${a.bloecke} Blöcke); ` +
    `je Blitz paint/Ton nach der Kennung (ms): ${p}`
  )
}
