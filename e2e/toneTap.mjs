// Ton messen statt hören – für e2e/testton.mjs (Testbildgenerator) und e2e/tone-generator.mjs:
// Vor jeden Ausgang (AudioDestinationNode) der Seite hängt je ein Analysator für links, rechts
// und die Summe (Mono-Abmischung: halbe Summe beider Kanäle, gegenphasig also still). Gelesen
// wird in der Seite; Zeitstempel sind Date.now() der Seite und die Zeit des Audio-Kontexts.
//
// Abstände im Takt (Metronom) in der Zeit des Audio-Kontexts messen (`timeCol: AUDIO_MS`): Nach
// ihr plant der Ton-Kern. Stockt die Audioausgabe des Rechners, steht sie still, die Wanduhr
// läuft weiter – dort hieße das einen falschen Abstand (macOS-Runner, 16.11.2026: 497, 620, 505
// – danach lag jeder Schlag 120 ms später). Ein Neubeginn oder ein gedrosselter Planungstakt
// zeigt sich auch in der Kontextzeit.
//
// Kurze Ereignisse (Metronom-Klicks, 30 ms) mit einem Fenster von 2048 Samples aufnehmen: Der
// Ton wird in Blöcken von etwa 10 ms gerechnet, ein Fenster von 256 Samples (5 ms) sieht nur
// einen Teil jedes Blocks – manche Klicks erwischte es erst abgeklungen (gemessen am 13.11.2026:
// jeder zweite Schlag 0,026 statt 0,071, „nur jeder zweite Klick“ war ein Messfehler).

/** Analysatoren einbauen – vor dem ersten Start eines Tons in dieser Seite aufrufen */
export async function installToneTap(page) {
  await page.evaluate(() => {
    if (window.__tone) return
    const taps = []
    window.__tone = taps
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...rest) {
      const result = connect.call(this, dest, ...rest)
      if (dest instanceof AudioDestinationNode) {
        const c = this.context
        const split = c.createChannelSplitter(2)
        const l = c.createAnalyser()
        const r = c.createAnalyser()
        const m = c.createAnalyser()
        m.channelCount = 1
        m.channelCountMode = 'explicit'
        connect.call(this, split)
        connect.call(split, l, 0)
        connect.call(split, r, 1)
        connect.call(this, m)
        taps.push({ ctx: c, l, r, m })
      }
      return result
    }
    const peakOf = (a, size) => {
      a.fftSize = size
      const buf = new Float32Array(a.fftSize)
      a.getFloatTimeDomainData(buf)
      return buf.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    }
    window.__toneTap = {
      state: () => taps.at(-1)?.ctx.state ?? 'none',
      contexts: () => taps.length,
      peak: (size = 2048) => {
        const t = taps.at(-1)
        return { l: peakOf(t.l, size), r: peakOf(t.r, size), m: peakOf(t.m, size) }
      },
      freq: () => {
        const t = taps.at(-1)
        t.l.fftSize = 16384
        const bins = new Float32Array(t.l.frequencyBinCount)
        t.l.getFloatFrequencyData(bins)
        let best = 0
        for (let i = 1; i < bins.length; i++) if (bins[i] > bins[best]) best = i
        return (best * t.ctx.sampleRate) / t.l.fftSize
      },
      /**
       * Spitzen je Kanal über `ms` Millisekunden, alle `step` ms: [Date.now(), l, r, m, Zeit des
       * Audio-Kontexts in ms]
       */
      record: (ms, step, size) =>
        new Promise((resolve) => {
          const out = []
          const t0 = Date.now()
          const id = setInterval(() => {
            const p = window.__toneTap.peak(size)
            out.push([Date.now(), p.l, p.r, p.m, taps.at(-1).ctx.currentTime * 1000])
            if (Date.now() - t0 >= ms) {
              clearInterval(id)
              resolve(out)
            }
          }, step)
        }),
      /**
       * Die Seite `ms` lang blockieren (wie ein hängendes Fenster) und danach `after` ms lang die
       * größte Spitze messen – was der Planungstakt nach dem Hänger nachholt, klingt dann.
       */
      hang: (ms, after) =>
        new Promise((resolve) => {
          const until = Date.now() + ms
          while (Date.now() < until) {
            /* blockieren */
          }
          let max = 0
          const end = Date.now() + after
          const id = setInterval(() => {
            const p = window.__toneTap.peak(2048)
            max = Math.max(max, p.l, p.r)
            if (Date.now() >= end) {
              clearInterval(id)
              resolve(max)
            }
          }, 2)
        })
    }
  })
}

/** Funktion des Analysators in der Seite aufrufen: state, contexts, peak, freq, record, hang */
export const toneTap = (page, fn, ...args) =>
  page.evaluate(([f, a]) => window.__toneTap[f](...a), [fn, args])

/** Spalte einer Aufnahme (`record`) mit der Zeit des Audio-Kontexts in ms – für `onsets` */
export const AUDIO_MS = 4

/**
 * Unter welchen Umständen eine Aufnahme (`record`) entstand, für die Fehlermeldung: Eine große Lücke
 * heißt, die Seite hing; bleibt die Audiozeit hinter der Dauer zurück, stockte die Ausgabe.
 */
export function aufnahmeLage(rec) {
  const luecke = Math.max(...rec.slice(1).map((row, i) => row[0] - rec[i][0]))
  const dauer = (spalte) => Math.round(rec.at(-1)[spalte] - rec[0][spalte])
  return `${rec.length} Messungen in ${dauer(0)} ms, längste Lücke ${luecke} ms, Audiozeit ${dauer(AUDIO_MS)} ms`
}

/** Läufe von Stille (< 0,01) in einer Folge von Spitzen zählen */
export function silentRuns(samples) {
  let runs = 0
  let quiet = false
  for (const v of samples) {
    if (v < 0.01 && !quiet) runs++
    quiet = v < 0.01
  }
  return runs
}

/**
 * Abstände zwischen Schlägen, die im Takt kommen sollen (Metronom), in ms – gemessen in der Zeit
 * des Audio-Kontexts (`AUDIO_MS`, siehe oben). Jeder Abstand muss einer aus `intervals` sein –
 * oder zwei davon hintereinander: Auf einem langsamen CI-Rechner hängt die Seite gelegentlich
 * kurz (macOS-Runner, 14.11.2026: 594 statt 300 ms). Dann lässt der Ton-Kern den verpassten
 * Schlag mit Absicht aus (`_tone/engine.ts`: nicht nachholen), oder die Aufnahme verpasst ihn –
 * sie liest im selben Fenster. Ein Neubeginn ergäbe dagegen einen Abstand, der zu keinem passt.
 * Liefert `off` (passt zu nichts) und `skipped` (so viele Abstände gelten als ein ausgelassener
 * Schlag). Wie viele erlaubt sind, entscheidet die Prüfung: meist höchstens einer. Auch im
 * minimierten Fenster: Gedrosselt fehlt dort fast jeder zweite Schlag, ein einzelner Aussetzer
 * ist ein Hänger (macOS-Runner, 15.11.2026).
 */
export function checkBeatGaps(gaps, intervals, tol = 45) {
  const near = (g, list) => list.some((v) => Math.abs(g - v) <= tol)
  const doubled = intervals.flatMap((a) => intervals.map((b) => a + b))
  const off = gaps.filter((g) => !near(g, intervals) && !near(g, doubled))
  const skipped = gaps.filter((g) => !near(g, intervals) && near(g, doubled)).length
  return { off, skipped }
}

/**
 * Einsätze (Klicks, Pulse, Piepe) in einer Aufnahme [t, l, …]: Zeitpunkte, an denen die Spitze
 * über `high` steigt, nachdem sie unter `low` lag. Die Hysterese verhindert, dass ein Messfenster,
 * das eine Flanke nur halb erfasst, einen Einsatz verschluckt oder doppelt zählt. `timeCol`: 0 =
 * Wanduhr (Date.now(), etwa für Piepe zur vollen Sekunde), `AUDIO_MS` = Zeit des Audio-Kontexts.
 */
export function onsets(rec, { col = 1, high = 0.05, low = 0.01, timeCol = 0 } = {}) {
  const out = []
  let loud = true // erst nach einer leisen Messung zählen
  for (const row of rec) {
    const v = row[col]
    if (!loud && v > high) {
      out.push(row[timeCol])
      loud = true
    } else if (loud && v < low) loud = false
  }
  return out
}
