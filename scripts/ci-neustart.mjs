// Startet Jobs eines Laufs neu, die GitHub keinem Rechner zugeteilt hat – höchstens zweimal.
// Aufgerufen vom Ablauf „Nicht zugeteilte Jobs neu starten“ (.github/workflows/ci-neustart.yml),
// sobald ein Lauf von „CI“ oder „Installer bauen“ rot oder abgebrochen endet.
//
// Warum: Seit dem 10. Dezember 2026 hat GitHub zu wenige Macs mit Apple-Chip („Due to capacity
// constraints, jobs targeting macOS arm64 runners may experience longer queue times“). Etwa jeder
// zweite macOS-Job wartete 15 Minuten und wurde dann ohne einen Schritt abgebrochen („The job was
// not acquired by Runner of type hosted even after multiple attempts“); ein zweiter Versuch klappte
// meist. Neu gestartet wird NUR, was genau diese Meldung trägt – echte Fehler bleiben rot.
//
// Der Neustart wartet hier selbst auf das Ergebnis, statt sich vom nächsten „completed“ erneut
// starten zu lassen: Was der GITHUB_TOKEN auslöst, startet keine weiteren Abläufe.
//
//   node scripts/ci-neustart.mjs --repo Mottul/project_mega --run 123 [--nur-zeigen]
//
// Braucht `gh` (im Runner vorhanden, Anmeldung über GH_TOKEN mit actions: write und checks: read). `--nur-zeigen` entscheidet nur und
// startet nichts – zum Prüfen gegen echte Läufe.

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const MELDUNG = 'was not acquired by Runner'
/** erster Lauf und zwei Neustarts */
const MAX_VERSUCHE = 3
/** so lange auf einen neu gestarteten Lauf warten (er braucht samt Warteschlange bis 45 min) */
const WARTEN_MS = 70 * 60_000

const exec = promisify(execFile)

function argument(name) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}
const repo = argument('--repo')
const runId = argument('--run')
const nurZeigen = process.argv.includes('--nur-zeigen')
if (!repo || !/^\d+$/.test(runId ?? '')) {
  console.error(
    'Aufruf: node scripts/ci-neustart.mjs --repo <owner/name> --run <id> [--nur-zeigen]'
  )
  process.exit(2)
}

async function gh(...args) {
  const { stdout } = await exec('gh', args, { maxBuffer: 16 * 1024 * 1024 })
  return stdout.trim() ? JSON.parse(stdout) : null
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Was zu tun ist. Rein: der Lauf, der neueste Lauf desselben Branches, die Jobs des letzten
 * Versuchs und je Job die Meldungen seiner Anmerkungen.
 */
function entscheide({ lauf, neuesterId, jobs, meldungen }) {
  if (lauf.status !== 'completed') return { aktion: 'nichts', grund: 'Lauf läuft noch' }
  // Ein älterer Lauf neu gestartet bräche über `concurrency` (ci.yml) den neueren ab
  if (neuesterId !== lauf.id) return { aktion: 'nichts', grund: `neuerer Lauf ${neuesterId}` }
  const rot = jobs.filter((j) => j.conclusion === 'failure' || j.conclusion === 'cancelled')
  const ohneRechner = rot.filter((j) =>
    (meldungen.get(j.id) ?? []).some((m) => m.includes(MELDUNG))
  )
  if (ohneRechner.length === 0) return { aktion: 'nichts', grund: 'kein Job ohne Rechner' }
  if (lauf.run_attempt >= MAX_VERSUCHE)
    return { aktion: 'aufgeben', grund: `nach ${lauf.run_attempt} Versuchen`, jobs: ohneRechner }
  // Nur Jobs ohne Rechner rot: alle auf einmal. Sonst nur einen von ihnen – „alle roten“ starteten
  // auch echte Fehler neu, und je Lauf geht nur ein Job-Neustart gleichzeitig.
  if (ohneRechner.length === rot.length)
    return { aktion: 'lauf', grund: 'nur Jobs ohne Rechner rot', jobs: ohneRechner }
  return { aktion: 'job', grund: 'daneben echte Fehler', jobs: [ohneRechner[0]] }
}

async function lage() {
  const lauf = await gh('api', `repos/${repo}/actions/runs/${runId}`)
  const neuester = await gh(
    'api',
    '-X',
    'GET',
    `repos/${repo}/actions/workflows/${lauf.workflow_id}/runs`,
    '-f',
    `branch=${lauf.head_branch}`,
    '-f',
    `event=${lauf.event}`,
    '-F',
    'per_page=1'
  )
  const { jobs } = await gh(
    'api',
    `repos/${repo}/actions/runs/${runId}/attempts/${lauf.run_attempt}/jobs?per_page=100`
  )
  const meldungen = new Map()
  for (const j of jobs) {
    if (j.conclusion !== 'failure' && j.conclusion !== 'cancelled') continue
    const anm = await gh('api', `repos/${repo}/check-runs/${j.id}/annotations`)
    meldungen.set(
      j.id,
      (anm ?? []).map((a) => a.message ?? '')
    )
  }
  return { lauf, neuesterId: neuester.workflow_runs[0]?.id, jobs, meldungen }
}

/** Bis der neu gestartete Lauf begonnen hat und wieder fertig ist */
async function abwarten() {
  const ende = Date.now() + WARTEN_MS
  let begonnen = false
  while (Date.now() < ende) {
    await pause(begonnen ? 60_000 : 10_000)
    const { status } = await gh('api', `repos/${repo}/actions/runs/${runId}`)
    if (status !== 'completed') begonnen = true
    else if (begonnen) return true
  }
  return false
}

const namen = (jobs) => jobs.map((j) => `„${j.name}“`).join(', ')

for (;;) {
  const l = await lage()
  const e = entscheide(l)
  console.log(`Lauf ${runId}, Versuch ${l.lauf.run_attempt}: ${e.aktion} – ${e.grund}`)
  if (e.aktion === 'nichts') break
  if (e.aktion === 'aufgeben') {
    console.log(
      `::warning::${namen(e.jobs)} bekam auch nach ${MAX_VERSUCHE} Versuchen keinen Rechner`
    )
    break
  }
  console.log(`Neu starten: ${namen(e.jobs)}`)
  if (nurZeigen) break
  // über die Schnittstelle, mit den Kennungen aus der Jobs-Liste
  if (e.aktion === 'lauf')
    await gh('api', '-X', 'POST', `repos/${repo}/actions/runs/${runId}/rerun-failed-jobs`)
  else await gh('api', '-X', 'POST', `repos/${repo}/actions/jobs/${e.jobs[0].id}/rerun`)
  if (!(await abwarten())) {
    console.log('::warning::Der neu gestartete Lauf wurde nicht rechtzeitig fertig')
    break
  }
}
