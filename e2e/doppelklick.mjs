// Doppelklick auf ✕ oder Papierkorb (docs/PLAN.md, B43): In diesen Listen löscht ein Klick ohne
// Rückfrage, und die Liste rückt sofort nach – der zweite Klick eines Doppelklicks trifft dann das
// ✕ des nächsten Eintrags. Je Liste: zwei Klicks auf dieselbe Stelle, 80 ms auseinander – genau
// ein Eintrag ist weg; ein dritter nach 0,4 s entfernt den nächsten. Im Video-Konverter bleibt der
// Eintrag stehen, dort rückte in der Zeile der Nachbarknopf nach (B45).
//
// Eigene Skripte haben die Playlist des Players (e2e/player-layout.mjs, B41) und die Abschnitte
// des Stage-Timers (e2e/timer-layout.mjs): Ihr Stand lebt im main-Prozess.
//
// Still: Kein Schritt öffnet ein Ausgabefenster, startet eine Fernsteuerung, misst oder spielt Ton.

import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  doppelklick,
  eintraege,
  launchApp,
  openRoute,
  pruefeDoppelklick,
  runSteps,
  sleep,
  waitFor
} from './harness.mjs'

const kontakt = (name) => ({
  id: `b43-${name}`,
  name,
  funktion: 'Technik',
  mobil: '',
  buero: '',
  mail: '',
  erreichbarkeit: '',
  whatsapp: false
})
const favoriten = (name, toolIds) => ({ id: `b43-${name}`, name, span: 12, toolIds })
const FAVORITEN = [
  favoriten('Show', ['video-player', 'stage-timer', 'jingle-player']),
  favoriten('Aufbau', ['led-wall']),
  favoriten('Büro', ['packing-list'])
]

const ctx = await launchApp({
  settings: {
    firmenprofil: { kontakte: ['Anna', 'Ben', 'Clara'].map(kontakt) },
    favoriteGroups: FAVORITEN,
    favoriteToolIds: FAVORITEN.flatMap((g) => g.toolIds)
  }
})
const { app, page: w } = ctx

/* ---- Stände der Werkzeuge (localStorage) ---- */

const packliste = {
  projectName: 'Doppelklick',
  categories: ['Strom', 'Signal', 'Rigging'],
  items: ['Verteiler', 'CEE-Kabel', 'Schuko', 'DVI-Kabel'].map((name, i) => ({
    id: `b43-${i}`,
    category: i < 3 ? 'Strom' : 'Signal',
    name,
    qty: 1,
    unit: 'Stk',
    checked: false,
    note: ''
  })),
  colors: {},
  saved: []
}

const geraet = (name, rolle, mehr = {}) => ({
  id: `b43-g-${name}`,
  rolle,
  kurzname: name,
  name,
  modell: '',
  standort: '',
  ip: '',
  foto: null,
  notiz: '',
  waende: [],
  ausgaenge: [],
  ...mehr
})
const schritt = (id, text) => ({ id: `b43-${id}`, text, stufe: 1, foto: null })
const anleitung = {
  titel: 'So bedienst du deine LED-Wall',
  deckblatt: { projekt: 'Doppelklick', kunde: '', ort: '', zeitraum: '', foto: null },
  kapitel: [
    {
      id: 'einAus',
      an: true,
      stufe: 1,
      bloecke: [
        {
          id: 'b43-b0',
          typ: 'schritte',
          stufe: 1,
          titel: 'Einschalten',
          schritte: ['Strom an', 'Prozessor an', 'Laptop an', 'Bild prüfen'].map((t, i) =>
            schritt(`s${i}`, t)
          )
        },
        ...['Pause', 'Ausschalten', 'Abbau'].map((text, i) => ({
          id: `b43-b${i + 1}`,
          typ: 'text',
          stufe: 1,
          text
        }))
      ]
    }
  ],
  geraete: [
    geraet('laptop', 'zuspieler', {
      ausgaenge: ['HDMI 1', 'HDMI 2', 'DP'].map((name) => ({
        id: `b43-a-${name.replace(' ', '')}`,
        name,
        breite: 1920,
        hoehe: 1080,
        ueber: null,
        an: [],
        ausschnitte: []
      }))
    }),
    geraet('prozessor', 'prozessor'),
    geraet('switch', 'netzwerk'),
    geraet('verteiler', 'strom')
  ],
  zugaenge: ['Laptop', 'WLAN', 'Prozessor'].map((wofuer) => ({
    id: `b43-z-${wofuer}`,
    wofuer,
    benutzer: '',
    passwort: '',
    notiz: '',
    stufe: 2
  })),
  kontakte: ['Anna', 'Ben', 'Clara'].map(kontakt),
  bedienfelder: [
    {
      id: 'b43-feld',
      name: 'Regie',
      geraet: 'sd',
      spalten: 5,
      zeilen: 3,
      stufe: 1,
      notiz: '',
      flaeche: null,
      quelle: '',
      // ohne belegte Tasten: Nur dann geht eine Seite ohne Rückfrage
      seiten: ['Start', 'Pause', 'Ende'].map((name) => ({ id: `b43-p-${name}`, name, tasten: [] }))
    }
  ],
  fehlerfaelle: [
    {
      id: 'b43-fall',
      titel: 'Kein Bild',
      symptom: '',
      bereich: 'signal',
      stufe: 1,
      schritte: ['Leuchtet die LED?', 'Steckt das Kabel?', 'Läuft der Laptop?'].map((text, i) => ({
        id: `b43-f${i}`,
        stufe: 1,
        text,
        hinweis: '',
        foto: null,
        ruecksprache: false,
        stufeAus: null,
        antwortAus: null,
        ja: { art: 'geloest' },
        // verkettet: Die Prüfung über der Liste meldete sonst Schritte, zu denen nichts führt, und
        // ihre Zeilen kommen und gehen mit den Schritten
        nein: i < 2 ? { art: 'schritt', id: `b43-f${i + 1}` } : { art: 'anrufen' }
      }))
    }
  ]
}

const kachel = (id, type, mehr) => ({ id: `b43-${id}`, type, label: id, ...mehr })
const werte = (labels) => labels.map((label, i) => ({ label, address: '', value: i }))
const osc = {
  projects: [
    {
      id: 'b43-projekt',
      name: 'Doppelklick',
      currentSetId: 'b43-set',
      sets: [
        {
          id: 'b43-set',
          name: 'Set 1',
          columns: 24,
          device: 'off',
          landscape: false,
          widgets: [
            kachel('Auswahl', 'select', { items: werte(['A', 'B', 'C']) }),
            kachel('Anzeige', 'meter', { source: 'text', items: werte(['Normal', 'Add', 'Luma']) })
          ]
        }
      ]
    }
  ],
  currentProjectId: 'b43-projekt',
  defaultProjectId: null,
  mode: 'edit'
}

const rta = {
  references: ['Leer', 'Mit Publikum', 'Nach EQ'].map((name, i) => ({
    id: `b43-r${i}`,
    name,
    color: i,
    visible: true,
    curve: [],
    at: 0
  }))
}

const STAENDE = {
  'packing-list': { state: packliste, version: 2 },
  'mini-manual': { state: { anleitung, file: null }, version: 8 },
  'osc-control': { state: osc, version: 4 },
  rta: { state: rta, version: 2 }
}

/* ---- Bedienung ---- */

const schublade = () => w.getByTestId('settings-drawer')

/**
 * Startbildschirm mit den gefüllten Ständen: Die Stores lesen ihren Stand beim Laden der Seite.
 * Geschrieben wird er erst beim Verlassen – dort sichern sie noch, was die vorige Liste geändert
 * hat (`debouncedStorage`), und überschrieben ihn sonst.
 */
async function neuLaden() {
  await openRoute(w, '/')
  await w.getByText('Video-Player').first().waitFor({ timeout: 30_000 })
  await w.evaluate((staende) => {
    window.addEventListener('pagehide', () => {
      for (const [k, v] of Object.entries(staende)) localStorage.setItem(k, JSON.stringify(v))
    })
  }, STAENDE)
  await w.reload()
  await w.getByText('Video-Player').first().waitFor({ timeout: 30_000 })
}

/** Werkzeug öffnen, Schublade auf (bei 1366 px ab Werk angeheftet) */
async function oeffnen(route, name) {
  await openRoute(w, route)
  // openRoute setzt nur die Adresse: Bis der Kopf das neue Werkzeug nennt, steht das vorige da
  await w.locator('header').getByRole('heading', { level: 1, name, exact: true }).waitFor()
  const knopf = w.locator('header').getByRole('button', { name: 'Einstellungen', exact: true })
  await knopf.waitFor()
  if ((await knopf.getAttribute('aria-expanded')) !== 'true') await knopf.click()
  await schublade().waitFor()
}

/** Abschnitt der Schublade aufklappen */
async function aufklappen(titel) {
  const kopf = schublade().locator(`button[data-info-name="${titel}"]`)
  await kopf.waitFor()
  if ((await kopf.getAttribute('aria-expanded')) !== 'true') await kopf.click()
}

const kapitel = async (id) => {
  await oeffnen('/tool/mini-manual', 'Mini-Manual')
  await w.getByRole('combobox', { name: 'Kapitel', exact: true }).selectOption(id)
}

/** Kurze, stille WAV-Dateien, die der nächste Datei-Dialog liefert – die Listen lesen ihre Eckdaten */
const dialogLiefert = (namen) =>
  app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files })
  }, namen.map(wavDatei))
function wavDatei(name) {
  const proben = 800
  const wav = Buffer.alloc(44 + proben * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + proben * 2, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(8000, 24)
  wav.writeUInt32LE(16000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(proben * 2, 40)
  const datei = join(ctx.userData, `${name}.wav`)
  writeFileSync(datei, wav)
  return datei
}

/**
 * Wartende Aufträge, ohne ffmpeg und yt-dlp: main antwortet auf `kanaele.liste` mit ihnen, und
 * „Abbrechen“ meldet sie als abgebrochen – wie die echte Warteschlange.
 */
const scheinAuftraege = (kanaele, auftraege) =>
  app.evaluate(
    ({ ipcMain, BrowserWindow }, [{ liste, abbrechen, meldung }, auftraege]) => {
      for (const kanal of [liste, abbrechen]) ipcMain.removeHandler(kanal)
      ipcMain.handle(liste, () => auftraege)
      ipcMain.handle(abbrechen, (_e, id) => {
        const job = auftraege.find((a) => a.id === id)
        job.status = 'canceled'
        for (const f of BrowserWindow.getAllWindows()) f.webContents.send(meldung, { ...job })
      })
    },
    [
      kanaele,
      auftraege.map((a, i) => ({
        id: `b43-${i}`,
        status: 'queued',
        progress: 0,
        createdAt: i,
        ...a
      }))
    ]
  )

const scheinImporte = (titel) =>
  scheinAuftraege(
    {
      liste: 'player:convertList',
      abbrechen: 'player:convertCancel',
      meldung: 'player:convertUpdate'
    },
    titel.map((title) => ({
      sourcePath: `${title}.mp4`,
      title,
      fitMode: 'bars',
      targetWidth: 1920,
      targetHeight: 1080,
      kind: 'video',
      mediaId: null,
      encoder: null
    }))
  )

const scheinDownloads = (titel) =>
  scheinAuftraege(
    { liste: 'yt:list', abbrechen: 'yt:cancel', meldung: 'yt:jobUpdate' },
    titel.map((title) => ({
      url: `https://example.org/${title}`,
      title,
      format: 'video',
      speed: null,
      eta: null,
      outputDir: 'C:/Downloads',
      outputFile: null
    }))
  )

const scheinKonvertierungen = (namen) =>
  scheinAuftraege(
    { liste: 'converter:list', abbrechen: 'converter:cancel', meldung: 'converter:update' },
    namen.map((name) => ({
      inputPath: `C:/Clips/${name}.mov`,
      outputPath: null,
      format: 'h264',
      formatLabel: 'H.264',
      width: 1920,
      height: 1080,
      fps: 25,
      chunks: null,
      encoder: null,
      steps: [],
      durationSec: 10
    }))
  )

const anzahl = (eintrag, n) =>
  waitFor(async () => (await eintraege(w, eintrag)).length === n, 15_000, 50)

/* ---- Schritte ---- */

/**
 * Eine Liste: `vorbereiten` öffnet sie, `knopf` ist ihr ✕, `eintrag` das Element mit dem Namen
 * eines Eintrags (CSS), `n` die Zahl der Einträge am Anfang.
 */
const liste = ({ name, vorbereiten, knopf, eintrag, n = 3 }) => [
  `${name}: Ein Doppelklick entfernt einen Eintrag, nicht zwei`,
  async () => {
    await vorbereiten()
    assert.ok(await anzahl(eintrag, n), `${n} Einträge: ${await eintraege(w, eintrag)}`)
    // Eine frisch geöffnete Liste gilt als neue Reihenfolge – auch dann nimmt ✕ kurz nichts an
    await sleep(400)
    await pruefeDoppelklick(w, { knopf, eintrag })
  }
]

const BLOCK = '[data-testid="pack-block"]'
const POSITION = 'button[title="Entfernen"]'
const KATEGORIE = 'button[title^="Kategorie löschen"]'
/** „Entfernen“ im Detail der Medien-Info – „Liste leeren“ trägt dasselbe Symbol */
const MEDIUM = 'button:has(svg.lucide-refresh-cw) ~ button:has(svg.lucide-trash-2)'

const schritte = [
  [
    'Vorbereitung: gefüllte Stände laden',
    async () => {
      await neuLaden()
      await w.setViewportSize({ width: 1366, height: 768 })
      await dialogLiefert(['eins', 'zwei', 'drei'])
    }
  ],
  liste({
    name: 'Packliste, Positionen',
    vorbereiten: () => oeffnen('/tool/packing-list', 'Packliste'),
    knopf: `${BLOCK} ${POSITION}`,
    eintrag: `${BLOCK} input[placeholder="Position"]`,
    n: 4
  }),
  liste({
    name: 'Packliste, Kategorien',
    // eine Spalte: Der nächste Block rückt genau dorthin, wo der gelöschte stand
    vorbereiten: async () => {
      await w.setViewportSize({ width: 1024, height: 768 })
      await oeffnen('/tool/packing-list', 'Packliste')
    },
    knopf: KATEGORIE,
    eintrag: `${BLOCK} input[aria-label="Name des Blocks"]`
  }),
  liste({
    name: 'Video-Generator, Musik',
    vorbereiten: async () => {
      await w.setViewportSize({ width: 1366, height: 768 })
      await oeffnen('/tool/video-generator', 'Video-Generator')
      await aufklappen('Ton & Musik')
      await w.getByRole('button', { name: /Musik wählen/ }).click()
    },
    knopf: '[aria-label="Titel entfernen"]',
    eintrag: 'ol[aria-label="Musiktitel"] li span.truncate'
  }),
  liste({
    name: 'Video-Konverter, Dateien',
    vorbereiten: async () => {
      await oeffnen('/tool/hap-converter', 'Video-Konverter')
      await w.getByRole('button', { name: 'Dateien hinzufügen' }).click()
    },
    knopf: 'button[aria-label="Entfernen"]',
    eintrag: '[data-testid="tool-main"] p.truncate[title$=".wav"]'
  }),
  liste({
    name: 'Mini-Manual, Geräte',
    vorbereiten: () => kapitel('geraete'),
    knopf: '[aria-label="Gerät entfernen"]',
    eintrag: '[data-testid="geraet"] input[aria-label="Name"]',
    n: 4
  }),
  liste({
    name: 'Mini-Manual, Ausgänge eines Zuspielers',
    vorbereiten: async () => {
      // die Liste davor ist kürzer geworden: Stand neu laden
      await neuLaden()
      await kapitel('geraete')
      await w.getByRole('button', { name: 'Mehr zu laptop' }).click()
    },
    knopf: '[aria-label="Ausgang entfernen"]',
    eintrag: '[data-testid="ausgang"] input[aria-label="Ausgang"]'
  }),
  liste({
    name: 'Mini-Manual, Zugänge',
    vorbereiten: () => kapitel('zugang'),
    knopf: '[aria-label="Zugang entfernen"]',
    eintrag: 'input[aria-label="Wofür"]'
  }),
  liste({
    name: 'Mini-Manual, Kontakte',
    vorbereiten: () => kapitel('kontakt'),
    knopf: '[aria-label="Kontakt entfernen"]',
    eintrag: '[data-testid="kontakt"] b'
  }),
  liste({
    name: 'Mini-Manual, Schritte',
    vorbereiten: () => kapitel('einAus'),
    knopf: '[aria-label="Schritt entfernen"]',
    eintrag: '[data-testid="block"] input[aria-label^="Schritt "]',
    n: 4
  }),
  liste({
    name: 'Mini-Manual, Blöcke',
    vorbereiten: () => kapitel('einAus'),
    knopf: '[aria-label="Block entfernen"]',
    eintrag:
      '[data-testid="block"] :is(input[aria-label="Überschrift der Schritte"], textarea[aria-label="Text"])',
    n: 4
  }),
  liste({
    name: 'Mini-Manual, leere Seiten eines Bedienfelds',
    vorbereiten: () => kapitel('bedienfeld'),
    knopf: '[aria-label="Seite entfernen"]',
    eintrag: '[data-testid="bedienfeld"] [role="tab"]'
  }),
  liste({
    name: 'Mini-Manual, Schritte eines Fehlerfalls',
    vorbereiten: () => kapitel('fehlersuche'),
    knopf: '[data-testid="fall-schritt"] [aria-label="Schritt entfernen"]',
    eintrag: '[data-testid="fall-schritt"] input[aria-label$="Frage oder Anweisung"]'
  }),
  liste({
    name: 'LED-Wall, Abschnitte des Builders',
    vorbereiten: async () => {
      await oeffnen('/tool/led-wall', 'LED-Wall-Konfigurator')
      const modul = w.getByTestId('modul-wahl').getByRole('button', { name: 'uS2+', exact: true })
      await modul.click()
      await aufklappen('Curving')
      await schublade().getByRole('button', { name: 'Builder', exact: true }).click()
    },
    knopf: 'button[aria-label^="Abschnitt "][aria-label$=" entfernen"]',
    eintrag: 'input[aria-label^="Module in Abschnitt "]'
  }),
  liste({
    name: 'OSC, Einträge einer Auswahl',
    vorbereiten: async () => {
      await oeffnen('/tool/osc-control', 'OSC-Steuerung')
      await w.locator('span[title="Auswahl"]').click()
    },
    knopf: 'button[title="Eintrag entfernen"]',
    eintrag: '[data-testid="settings-drawer"] input[placeholder="Label"]'
  }),
  liste({
    name: 'OSC, Zuordnungen einer Text-Anzeige',
    vorbereiten: () => w.locator('span[title="Anzeige"]').click(),
    knopf: 'button[title="Zuordnung entfernen"]',
    eintrag: '[data-testid="settings-drawer"] input[placeholder="Text"]'
  }),
  liste({
    name: 'Medien-Info, „Entfernen“ an der gewählten Datei',
    // Vierzehn: Der Knopf steht unter der Liste und bleibt erst liegen, wenn sie in sich scrollt
    vorbereiten: async () => {
      await dialogLiefert(Array.from({ length: 14 }, (_, i) => `Clip ${10 + i}`))
      await oeffnen('/tool/media-info', 'Medien-Info')
      await w.getByRole('button', { name: 'Dateien auswählen …' }).click({ timeout: 5_000 })
      // fertig gelesen: Bis dahin steht statt der Knöpfe „Analysiere …“ da
      await w.getByRole('button', { name: 'Entfernen', exact: true }).waitFor({ timeout: 15_000 })
    },
    knopf: MEDIUM,
    eintrag: '[data-testid="tool-main"] tbody td.font-medium',
    n: 14
  }),
  liste({
    name: 'Video-Player, „Abbrechen“ in der Import-Liste',
    // Sechs: Die Liste hängt unten am Feld und zeigt höchstens drei. Erst wenn sie scrollt, rückt
    // der nächste Auftrag nach oben (bei bis zu dreien rutschen die darüber nach unten)
    vorbereiten: async () => {
      await scheinImporte(['Intro', 'Loop', 'Trailer', 'Sponsoren', 'Pause', 'Abspann'])
      await oeffnen('/tool/video-player', 'Video-Player')
    },
    knopf: '[data-testid="import-auftraege"] [title="Abbrechen"]',
    eintrag: '[data-testid="import-auftraege"] li > span:first-child',
    n: 6
  }),
  [
    'YouTube-Downloader: Ein Doppelklick auf „Abbrechen“ gleich nach dem Öffnen bricht nur einen Download ab',
    async () => {
      // main liefert die Downloads, wie sie angelegt wurden, gezeigt werden die neuesten oben.
      // Ordnet das Fenster sie erst mit der ersten Meldung – hier: dem Abbruch –, liegt danach ein
      // anderer unter dem Zeiger. Steht die Reihenfolge von Anfang an, trifft der zweite Klick nichts
      await scheinDownloads(['Montag', 'Dienstag', 'Mittwoch'])
      await oeffnen('/tool/youtube-dl', 'YouTube-Downloader')
      const knopf = '[data-testid="tool-main"] button[title="Abbrechen"]'
      const eintrag = '[data-testid="tool-main"] div:has(> button[title="Abbrechen"]) > span[title]'
      assert.ok(await anzahl(eintrag, 3), `3 Downloads: ${await eintraege(w, eintrag)}`)
      const alt = await eintraege(w, eintrag)
      const k = await doppelklick(w, { knopf, eintrag })
      assert.equal(k.erstes, 0, 'der erste Klick traf kein ✕')
      await sleep(400)
      assert.deepEqual(await eintraege(w, eintrag), alt.slice(1), `Klicks: ${JSON.stringify(k)}`)
    }
  ],
  [
    'Video-Konverter: Ein Doppelklick auf „Abbrechen“ bricht einen Auftrag ab und öffnet nicht die Medien-Info',
    async () => {
      // Der Auftrag bleibt stehen, nur „Abbrechen“ verschwindet – daneben sitzt die Lupe „Quelle in
      // Medien-Info“. Echte Mausklicks: `doppelklick` klickt nur, was wieder ein „Abbrechen“ ist
      await scheinKonvertierungen(['Montag', 'Dienstag', 'Mittwoch'])
      await oeffnen('/tool/hap-converter', 'Video-Konverter')
      const zeile = (name) =>
        w.locator(`[data-testid="tool-main"] div:has(> div > p[title$="/${name}.mov"])`)
      const abbrechen = zeile('Montag').getByRole('button', { name: 'Abbrechen', exact: true })
      const lupe = zeile('Montag').getByRole('button', { name: 'Quelle in Medien-Info' })
      // Die Seite merkt sich, wo der erste Klick ankommt: `click()` wartet, bis der Knopf steht. Eine
      // vorher gemessene Stelle stimmte nicht mehr, wenn darüber noch etwas erscheint
      await w.evaluate(() => {
        const merken = (e) => (window.klickstelle = [e.clientX, e.clientY])
        window.addEventListener('click', merken, { capture: true, once: true })
      })
      const lupeVorher = (await lupe.boundingBox()).x
      await abbrechen.click({ timeout: 5_000 })
      // Der zweite Klick zählt erst, wenn die Zeile umgebaut ist – vorher träfe er noch „Abbrechen“
      await zeile('Montag').getByText('Abgebrochen', { exact: true }).waitFor({ timeout: 5_000 })
      await w.mouse.click(...(await w.evaluate(() => window.klickstelle)))
      await sleep(400)
      const wo = await w.evaluate(() => location.hash)
      assert.equal(wo, '#/tool/hap-converter', 'der zweite Klick hat das Werkzeug verlassen')
      for (const name of ['Dienstag', 'Mittwoch'])
        assert.equal(await zeile(name).getByText('Warteschlange', { exact: true }).count(), 1, name)
      assert.equal((await lupe.boundingBox()).x, lupeVorher, 'die Lupe ist nachgerückt')
      assert.equal(await abbrechen.count(), 0, '„Abbrechen“ ist an einem abgebrochenen Auftrag da')
    }
  ],
  liste({
    name: 'Firmenprofil, Kontakte',
    vorbereiten: async () => {
      await w
        .getByRole('button', { name: /Mottulbox/ })
        .first()
        .click()
      await w.getByRole('tab', { name: 'Ordner und Profil' }).click()
      await w.getByRole('button', { name: /Bearbeiten/ }).click()
    },
    knopf: '[data-testid="profil-kontakt"] button:has(svg.lucide-trash-2)',
    eintrag: '[data-testid="profil-kontakt"] input[aria-label="Name"]'
  }),
  liste({
    name: 'Startbildschirm, Stern in den Favoriten',
    vorbereiten: neuLaden,
    knopf: '[data-farbe] button[title="Aus Favoriten entfernen"]',
    eintrag: '[data-farbe] [role="button"] h3',
    n: 5
  }),
  liste({
    name: 'Startbildschirm, Kategorien der Favoriten',
    vorbereiten: neuLaden,
    knopf: 'button[aria-label^="Kategorie "][aria-label$=" löschen"]',
    eintrag: '[data-farbe] h3 > span.truncate'
  }),
  liste({
    name: 'Startbildschirm, Stern unter „Alle“',
    // 820 px: drei Kacheln je Reihe. Mit dem vierten Favoriten fällt oben eine ganze Reihe weg,
    // und darunter liegt statt des Testbildgenerators der Stage-Timer unter dem Zeiger
    vorbereiten: async () => {
      const gruppe = favoriten('Show', ['test-patterns', 'stage-timer', 'led-wall', 'packing-list'])
      await w.evaluate(
        (g) => window.api.setSettings({ favoriteGroups: [g], favoriteToolIds: g.toolIds }),
        gruppe
      )
      await w.setViewportSize({ width: 820, height: 900 })
      await neuLaden()
    },
    knopf: 'button[title="Aus Favoriten entfernen"]:not([data-farbe] *)',
    eintrag: '[data-farbe] [role="button"] h3',
    n: 4
  }),
  [
    'RTA, Referenzen: Ein Doppelklick entfernt einen Eintrag, nicht zwei',
    async () => {
      const auf = app.waitForEvent('window')
      await w.evaluate(() => window.api.openToolWindow('rta'))
      const rtaFenster = await auf
      await rtaFenster.waitForLoadState()
      const karte = rtaFenster.locator('button[data-info-name="Referenzen"]')
      await karte.waitFor({ timeout: 15_000 })
      if ((await karte.getAttribute('aria-expanded')) !== 'true') await karte.click()
      await rtaFenster.locator('input[aria-label="Name der Referenz"]').first().waitFor()
      await sleep(400)
      await pruefeDoppelklick(rtaFenster, {
        knopf: 'button[title="Löschen"]',
        eintrag: 'input[aria-label="Name der Referenz"]'
      })
    }
  ]
]

try {
  await runSteps('Doppelklick auf ✕', schritte)
} finally {
  await ctx.close()
}
