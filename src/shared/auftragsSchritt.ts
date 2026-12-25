// Was ein laufender Auftrag gerade tut (B55) – ein Wortschatz für die Import-Liste des Video-Players,
// den Video-Konverter und die Handy-Seite. Der Status sagt, ob ein Auftrag wartet, läuft oder fertig
// ist; der Schritt sagt, woran er arbeitet. Hinter dem früheren „Analyse“ steckte fast immer die
// Messung der Lautheit, und die liest die ganze Datei: Bei einem langen Video stand minutenlang
// dasselbe Wort neben einem stehenden Balken.

import type { ConvertPlan } from './convertPlan'
import type { AuftragsSchritt, ConvertStatus, JobStatus } from './types'

const WORT: Record<AuftragsSchritt, string> = {
  pruefen: 'Prüft die Datei',
  messen: 'Misst die Lautheit',
  umrechnen: 'Rechnet um',
  ton: 'Rechnet den Ton um',
  kopieren: 'Kopiert',
  vorschaubild: 'Vorschaubild'
}

interface Stand {
  status: ConvertStatus | JobStatus
  schritt: AuftragsSchritt | null
  /** 0..1 im laufenden Schritt; 0 = noch keine Zahl */
  progress: number
}

/** Zustand eines Auftrags in Worten: „Warteschlange“, „Misst die Lautheit · 45 %“, „Fertig“ */
export function auftragsZustand({ status, schritt, progress }: Stand): string {
  switch (status) {
    case 'queued':
      return 'Warteschlange'
    case 'done':
      return 'Fertig'
    case 'error':
      return 'Fehler'
    case 'canceled':
      return 'Abgebrochen'
  }
  const wort = WORT[schritt ?? 'pruefen']
  // Beim Vorschaubild ist alles gerechnet: Der Balken bleibt voll, „100 %“ sähe aus wie fertig
  return schritt === 'vorschaubild' || progress <= 0
    ? wort
    : `${wort} · ${Math.round(progress * 100)} %`
}

/** Wird gearbeitet, ohne dass schon feststeht, wie weit? Dann läuft der Balken durch. */
export function fortschrittUnbekannt({ schritt, progress }: Omit<Stand, 'status'>): boolean {
  return schritt !== null && progress <= 0
}

/** Was ffmpeg mit diesem Plan tut. Wird nur der Ton gerechnet, wäre „Kopiert“ zu wenig gesagt. */
export function rechenSchritt(plan: Pick<ConvertPlan, 'video' | 'audio'>): AuftragsSchritt {
  if (plan.video && !plan.video.copy) return 'umrechnen'
  return plan.audio && plan.audio.codec !== 'copy' ? 'ton' : 'kopieren'
}
