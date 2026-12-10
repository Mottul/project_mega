// Neue Version melden und „Was ist neu“ (S5) – gegen einen lokalen Schein-Server
// (MOTTULBOX_UPDATE_URL): Er leitet …/releases/latest auf einen erfundenen Tag weiter und liefert
// dessen neuigkeiten.json. Geprüft: Version und „Was ist neu“ auf dem Startbildschirm, der Hinweis
// „9.9.0 ist da“, der Dialog (neue Version oben, mitgelieferte darunter), nur ein Punkt in der
// Kopfleiste eines Werkzeugs, der Abschnitt im App-Menü, „Später“ bis zur nächsten Version, der
// Punkt an „Was ist neu“, eine umgebogene Weiterleitung und: ohne Testadresse und ohne Prüfung
// beim Start fragt die App nirgends nach. Ein Browser öffnet sich nie (im Test liefert
// „Herunterladen“ nur die Adresse).

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import { join } from 'node:path'
import { launchApp, openRoute, root, runSteps, sleep, waitFor } from './harness.mjs'

const PORT = 18096
const BASE = `http://127.0.0.1:${PORT}`
const env = { MOTTULBOX_UPDATE_URL: BASE }
const VERSION = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version

let tag = 'v9.9.0'
let umgebogen = false
let abfragen = 0
const server = http.createServer((req, res) => {
  if (req.url === '/releases/latest') {
    abfragen++
    const ziel = umgebogen
      ? 'https://example.invalid/andere/app/releases/tag/v9.9.9'
      : `${BASE}/releases/tag/${tag}`
    res.writeHead(302, { Location: ziel })
    res.end()
  } else if (req.url === `/raw/${tag}/src/shared/neuigkeiten.json`) {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify([
        {
          version: tag.slice(1),
          datum: '2026-12-24',
          punkte: ['Ein Punkt aus dem Schein-Release.', 'Noch einer.']
        },
        { version: VERSION, datum: '2026-11-28', punkte: ['Alt.'] }
      ])
    )
  } else {
    res.writeHead(404)
    res.end()
  }
})

const status = (ctx) => ctx.page.evaluate(() => window.api.appUpdate.status())
const hinweis = (page, v) => page.getByRole('button', { name: `${v} ist da`, exact: true })
const dialog = (page) => page.getByRole('dialog', { name: 'Was ist neu' })
const punktAnNeues = (page) => page.getByText('(Neues seit deinem letzten Blick)')

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))
let ctx = null
try {
  await runSteps('Neue Version melden und „Was ist neu“', [
    [
      'Startbildschirm: Version und „Was ist neu“, Hinweis „9.9.0 ist da“',
      async () => {
        ctx = await launchApp({ env })
        const { page } = ctx
        await page.getByRole('heading', { name: 'Mottulbox', exact: true }).waitFor()
        await page.getByText(VERSION, { exact: true }).waitFor()
        await page.getByRole('button', { name: 'Was ist neu', exact: true }).waitFor()
        await hinweis(page, '9.9.0').waitFor({ timeout: 20_000 })
        // beim allerersten Start kein Punkt an „Was ist neu“ (wie in der Handy-App)
        assert.equal(await punktAnNeues(page).count(), 0)
        const s = await status(ctx)
        assert.equal(s.current, VERSION)
        assert.equal(s.latest?.version, '9.9.0')
        assert.deepEqual(s.latest?.punkte, ['Ein Punkt aus dem Schein-Release.', 'Noch einer.'])
        assert.equal(s.lastError, null)
      }
    ],
    [
      'Dialog: neue Version mit ihren Punkten oben, die mitgelieferten darunter',
      async () => {
        const { page } = ctx
        await hinweis(page, '9.9.0').click()
        const d = dialog(page)
        await d.waitFor()
        const text = await d.innerText()
        assert.match(text, /Mottulbox 9\.9\.0 ist da/)
        assert.match(text, new RegExp(`du hast ${VERSION.replace(/\./g, '\\.')}`))
        assert.match(text, /Veröffentlicht am 24\. Dezember 2026/)
        assert.match(text, /Ein Punkt aus dem Schein-Release\./)
        assert.match(text, /Erstes Release mit Installern/)
        await d.getByRole('button', { name: 'Herunterladen' }).waitFor()
        // im Test öffnet sich kein Browser – main liefert nur die selbst gebaute Adresse
        const url = await page.evaluate(() => window.api.appUpdate.openDownload())
        assert.equal(url, `${BASE}/releases/tag/v9.9.0`)
        await page.keyboard.press('Escape')
        await d.waitFor({ state: 'detached' })
      }
    ],
    [
      'Kopfleiste eines Werkzeugs: nur ein Punkt am Menü „Mottulbox“, kein Hinweis',
      async () => {
        const { page } = ctx
        await openRoute(page, '/tool/media-info')
        await page.getByTestId('app-update-punkt').waitFor()
        assert.equal(await hinweis(page, '9.9.0').count(), 0)
        await openRoute(page, '/')
        await hinweis(page, '9.9.0').waitFor()
      }
    ],
    [
      'App-Menü: Abschnitt „Mottulbox“ mit Version, Hinweis und „Jetzt prüfen“',
      async () => {
        const { page } = ctx
        await page.getByRole('button', { name: /App-Einstellungen/ }).click()
        // Version und Prüfung stehen seit B9 unter „Über“ (der Dialog merkt sich den Bereich);
        // eine neue Version markiert den Eintrag mit einem Punkt
        await page.getByRole('tab', { name: 'Über (neu)' }).click()
        const teil = page.getByTestId('app-update-settings')
        await teil.waitFor()
        assert.match(await teil.innerText(), new RegExp(`Version ${VERSION.replace(/\./g, '\\.')}`))
        assert.match(await teil.innerText(), /9\.9\.0 ist da/)
        assert.equal(
          await teil.getByRole('checkbox', { name: /Beim Start nach neuen Versionen/ }).isChecked(),
          true
        )
        const vorher = abfragen
        await teil.getByRole('button', { name: 'Jetzt prüfen' }).click()
        assert.ok(await waitFor(() => abfragen > vorher), 'keine Abfrage')
        await teil.getByRole('button', { name: 'Was ist neu' }).click()
        await dialog(page).waitFor()
        await page.keyboard.press('Escape')
      }
    ],
    [
      'Über (B9): Versionen, „Angaben kopieren“, Diagnosepaket als ZIP',
      async () => {
        const { page, app } = ctx
        await page.getByRole('button', { name: /App-Einstellungen/ }).click()
        await page.getByRole('tab', { name: /^Über/ }).click()
        const angaben = page.getByTestId('ueber-angaben')
        await angaben.getByText('Electron').waitFor({ timeout: 20_000 })
        const text = await angaben.innerText()
        assert.match(text, new RegExp(`Mottulbox\\s+${VERSION.replace(/\./g, '\\.')}`))
        await page.getByRole('button', { name: 'Angaben kopieren' }).click()
        await page.getByRole('button', { name: 'Kopiert' }).waitFor()
        const kopiert = await app.evaluate(({ clipboard }) => clipboard.readText())
        assert.match(kopiert, /^Mottulbox – Angaben vom /)
        assert.match(kopiert, /Electron\s+\d+\./)
        // Diagnosepaket: Speichern-Dialog umgebogen, die Datei muss ein ZIP mit drei Teilen sein
        const ziel = join(ctx.userData, 'diagnose-test.zip')
        await app.evaluate(({ dialog }, p) => {
          dialog.showSaveDialog = async () => ({ canceled: false, filePath: p })
        }, ziel)
        await page.getByRole('button', { name: /Diagnosepaket/ }).click()
        await page.getByRole('status').getByText('Gespeichert: diagnose-test.zip').waitFor({
          timeout: 20_000
        })
        assert.ok(existsSync(ziel), 'kein Paket')
        const zip = readFileSync(ziel)
        assert.equal(zip.subarray(0, 2).toString('latin1'), 'PK')
        for (const name of ['angaben.txt', 'einstellungen.json', 'protokoll.log']) {
          assert.ok(zip.includes(Buffer.from(name)), name)
        }
        await page.keyboard.press('Escape')
      }
    ],
    [
      '„Später“ blendet den Hinweis aus – bis zur nächsten Version',
      async () => {
        const { page } = ctx
        await hinweis(page, '9.9.0').click()
        await dialog(page).getByRole('button', { name: 'Später' }).click()
        await hinweis(page, '9.9.0').waitFor({ state: 'detached' })
        await openRoute(page, '/tool/media-info')
        await page
          .getByRole('button', { name: /Mottulbox/ })
          .first()
          .waitFor()
        assert.equal(await page.getByTestId('app-update-punkt').count(), 0)
        await openRoute(page, '/')
        // gemerkt, nicht nur im Speicher des Fensters: nach dem Neuladen bleibt der Hinweis weg
        await page.reload()
        await page.getByRole('button', { name: 'Was ist neu', exact: true }).waitFor()
        await page.getByText(VERSION, { exact: true }).waitFor()
        await sleep(500)
        assert.equal(await hinweis(page, '9.9.0').count(), 0)
        tag = 'v9.9.1'
        await page.evaluate(() => window.api.appUpdate.check())
        await hinweis(page, '9.9.1').waitFor()
        const url = await page.evaluate(() => window.api.appUpdate.openDownload())
        assert.equal(url, `${BASE}/releases/tag/v9.9.1`)
      }
    ],
    [
      'Punkt an „Was ist neu“, bis man es öffnet',
      async () => {
        const { page } = ctx
        await page.evaluate(() => localStorage.setItem('app:neuigkeiten-gesehen', '0.0.1'))
        await page.reload()
        await punktAnNeues(page).waitFor()
        await page.getByRole('button', { name: /^Was ist neu/ }).click()
        await dialog(page).waitFor()
        await page.keyboard.press('Escape')
        await dialog(page).waitFor({ state: 'detached' })
        assert.equal(await punktAnNeues(page).count(), 0)
      }
    ],
    [
      'Umgebogene Weiterleitung: Fehler im Menü, keine fremde Adresse',
      async () => {
        umgebogen = true
        const s = await ctx.page.evaluate(() => window.api.appUpdate.check())
        umgebogen = false
        assert.match(s.lastError ?? '', /unerwartete Adresse/)
        // die früher gefundene Version bleibt gemeldet, ihre Adresse baut main weiter selbst
        assert.equal(s.latest?.version, '9.9.1')
        const url = await ctx.page.evaluate(() => window.api.appUpdate.openDownload())
        assert.equal(url, `${BASE}/releases/tag/v9.9.1`)
        await ctx.close()
        ctx = null
      }
    ],
    [
      'Ohne Prüfung beim Start und ohne Testadresse fragt die App nirgends nach',
      async () => {
        const vorher = abfragen
        ctx = await launchApp({ env, settings: { appUpdateCheck: false } })
        await sleep(2_000)
        let s = await status(ctx)
        assert.equal(s.lastCheck, null)
        assert.equal(abfragen, vorher)
        await ctx.close()
        ctx = await launchApp()
        s = await status(ctx)
        assert.equal(s.supported, false)
        assert.match(s.unsupportedReason ?? '', /Entwicklung/)
        await ctx.page.getByRole('button', { name: /App-Einstellungen/ }).click()
        await ctx.page.getByRole('tab', { name: /^Über/ }).click()
        assert.match(
          await ctx.page.getByTestId('app-update-settings').innerText(),
          /In der Entwicklung/
        )
        await sleep(1_000)
        assert.equal(abfragen, vorher)
        await ctx.close()
        ctx = null
      }
    ]
  ])
} finally {
  if (ctx) await ctx.close()
  server.close()
}
