// Führt die E2E-Skripte nacheinander aus (je Skript eine frische App). Ohne Argument alle,
// sonst nur die genannten: `npm run e2e -- timer player` (Namen ohne .mjs). `paket` (die gepackte
// App aus dist/) läuft nur auf Wunsch – es braucht vorher `npm run package:dir`.
// Der Exit-Code ist 1, sobald irgendein Schritt fehlschlägt.

const all = [
  'smoke',
  'schnellzugriff',
  'jetzt-live',
  'layout',
  'security',
  'haertung',
  'testpattern',
  'testton',
  'tone-generator',
  'show-check',
  'info-zeile',
  'leiste',
  'schublade-gruppen',
  'doppelklick',
  'timer',
  'timer-layout',
  'player',
  'player-layout',
  'playlist-lauf',
  'osc',
  'steuerseiten',
  'atem',
  'rta',
  'rechner-pwa',
  'video-generator',
  'video-generator-layout',
  'projektdatei',
  'kabelverlauf',
  'pdf',
  'fotos',
  'mini-manual',
  'mini-manual-layout',
  'shutdown',
  'ndi',
  'stream',
  'spiegel',
  'youtube',
  'ffmpeg-update',
  'app-update'
]
const nurAufWunsch = ['paket']
const wanted = process.argv.slice(2)
const unknown = wanted.filter((n) => !all.includes(n) && !nurAufWunsch.includes(n))
if (unknown.length) {
  console.error(`Unbekannt: ${unknown.join(', ')} (vorhanden: ${all.join(', ')})`)
  process.exit(2)
}

for (const name of wanted.length ? wanted : all) {
  console.log(`\n=== ${name} ===`)
  await import(`./${name}.mjs`)
}
