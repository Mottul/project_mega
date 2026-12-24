// Lässt E2E-Skripte laufen, ohne dass am Rechner etwas zu sehen oder zu hören ist – für lokale
// Läufe, während dort jemand arbeitet. Im Projektordner, nach dem Bauen:
//   node --import ./.claude/skills/electron-e2e/unsichtbar.mjs e2e/run.mjs layout timer-layout
// Jede App, die Playwright dabei startet, lädt zuerst unsichtbar-main.cjs.

import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const { _electron } = createRequire(import.meta.url)('playwright-core')
const vorladen = fileURLToPath(new URL('./unsichtbar-main.cjs', import.meta.url))
const start = _electron.launch.bind(_electron)
_electron.launch = (optionen = {}) =>
  start({ ...optionen, args: ['-r', vorladen, ...(optionen.args ?? [])] })
