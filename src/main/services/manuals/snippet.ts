// Suchtreffer der Manuals als HTML. Rein (ohne Datenbank), damit die Abwehr gegen HTML im
// PDF-Text ohne SQLite prüfbar ist.
import { esc } from '@shared/html'

/** Suchtreffer-Marker als Steuerzeichen: In PDF-Text können sie nie vorkommen
 *  (pdfText.ts entfernt beim Einlesen alle Steuerzeichen), deshalb sind sie im
 *  FTS5-Snippet eindeutig und werden erst beim Ausliefern zu <mark> gemacht. */
export const MARK_AUF = '\u0001'
export const MARK_ZU = '\u0002'

/** FTS5-Snippet zu sicherem HTML: Der Rohtext stammt aus fremden PDFs und wird
 *  escapt; erst danach entstehen aus den eigenen Markern echte <mark>-Elemente.
 *  Vorher landete der Text ungefiltert als HTML in der Oberfläche (XSS mit Zugriff
 *  auf die ganze api). */
export function snippetAlsHtml(snippet: string): string {
  return esc(snippet).replaceAll(MARK_AUF, '<mark>').replaceAll(MARK_ZU, '</mark>')
}
