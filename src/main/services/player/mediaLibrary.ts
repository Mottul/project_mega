// Verwaltete Player-Bibliothek: konvertierte Medien liegen als Dateien in
// userData/player-media, die Metadaten in SQLite (media_items). Der renderer lädt
// die Dateien ausschließlich über das media://-Protocol (kein file://-Zugriff).

import { app } from 'electron'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { MEDIA_PROTOCOL } from '@shared/ipc-contracts'
import type { FitMode, MediaItem, MediaKind } from '@shared/types'
import { getDb } from '../db'
import { istGespeicherterName } from '@shared/dateiname'

interface MediaRow {
  id: string
  kind: MediaKind
  title: string
  original_name: string
  stored_name: string
  thumb_name: string | null
  width: number
  height: number
  duration_sec: number | null
  fit_mode: FitMode
  has_audio: number
  conv_key: string
  size_bytes: number
  source_path: string | null
  added_at: number
}

export function mediaDir(): string {
  const dir = join(app.getPath('userData'), 'player-media')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

export function mediaFilePath(storedName: string): string {
  return join(mediaDir(), storedName)
}

/** Löst einen relativen media://-Pfad sicher in einen absoluten Dateipfad auf. */
export function resolveMediaFile(relative: string): string | null {
  const name = basename(decodeURIComponent(relative))
  if (!istGespeicherterName(name)) return null
  const abs = join(mediaDir(), name)
  return existsSync(abs) ? abs : null
}

function rowToItem(r: MediaRow): MediaItem {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    originalName: r.original_name,
    // ?v=<size> = Cache-Buster: nach Neu-Konvertierung ändert sich die Größe -> der
    // Player/Browser lädt Datei UND Thumbnail neu (Query wird serverseitig ignoriert).
    url: `${MEDIA_PROTOCOL}://library/${r.stored_name}?v=${r.size_bytes}`,
    thumbUrl: r.thumb_name ? `${MEDIA_PROTOCOL}://library/${r.thumb_name}?v=${r.size_bytes}` : null,
    width: r.width,
    height: r.height,
    durationSec: r.duration_sec,
    fitMode: r.fit_mode,
    hasAudio: r.has_audio === 1,
    sizeBytes: r.size_bytes,
    sourcePath: r.source_path,
    addedAt: r.added_at
  }
}

/**
 * Günstige Quell-Signatur ohne die (u.U. mehrere GB große) Datei zu lesen:
 * Größe + mtime + Name. Zusammen mit Fit-Modus und Zielauflösung ergibt das den
 * Dedup-Schlüssel -- dieselbe Quelle gleich konvertiert wird nicht doppelt abgelegt.
 */
export async function convKeyFor(
  sourcePath: string,
  fit: FitMode,
  width: number,
  height: number,
  /** zusätzliche Variante (z.B. Blur-Stärke/Abdunkelung) -> getrennte Datei pro Look. */
  variant?: string
): Promise<string> {
  let sig = basename(sourcePath)
  try {
    // await statt statSync: Die Quelle darf auf einem (toten) Netzlaufwerk liegen –
    // ein hängender statSync blockierte hier den Main-Loop der ganzen App.
    const st = await stat(sourcePath)
    sig = `${st.size}-${Math.round(st.mtimeMs)}-${basename(sourcePath)}`
  } catch {
    // Quelle nicht lesbar -> nur der Name, Konvertierung schlägt ohnehin sauber fehl
  }
  return `${sig}__${fit}__${width}x${height}${variant ? `__${variant}` : ''}`
}

export function findByConvKey(convKey: string): MediaItem | null {
  const row = getDb().prepare('SELECT * FROM media_items WHERE conv_key = ?').get(convKey) as
    MediaRow | undefined
  return row ? rowToItem(row) : null
}

export interface NewMediaRecord {
  id: string
  kind: MediaKind
  title: string
  originalName: string
  storedName: string
  thumbName: string | null
  width: number
  height: number
  durationSec: number | null
  fitMode: FitMode
  hasAudio: boolean
  convKey: string
  sizeBytes: number
  sourcePath: string | null
}

export function insertMedia(rec: NewMediaRecord): MediaItem {
  getDb()
    .prepare(
      `INSERT INTO media_items
         (id, kind, title, original_name, stored_name, thumb_name, width, height,
          duration_sec, fit_mode, has_audio, conv_key, size_bytes, source_path, added_at)
       VALUES
         (@id, @kind, @title, @original_name, @stored_name, @thumb_name, @width, @height,
          @duration_sec, @fit_mode, @has_audio, @conv_key, @size_bytes, @source_path, @added_at)`
    )
    .run({
      id: rec.id,
      kind: rec.kind,
      title: rec.title,
      original_name: rec.originalName,
      stored_name: rec.storedName,
      thumb_name: rec.thumbName,
      width: rec.width,
      height: rec.height,
      duration_sec: rec.durationSec,
      fit_mode: rec.fitMode,
      has_audio: rec.hasAudio ? 1 : 0,
      conv_key: rec.convKey,
      size_bytes: rec.sizeBytes,
      source_path: rec.sourcePath,
      added_at: Date.now()
    })
  return getMedia(rec.id)!
}

/** Aktualisiert einen Eintrag nach Neu-Konvertierung (gleiche id, neue Auflösung/Fit). */
export function updateMediaConversion(
  id: string,
  patch: {
    width: number
    height: number
    durationSec: number | null
    fitMode: FitMode
    hasAudio: boolean
    convKey: string
    sizeBytes: number
    thumbName: string | null
    title?: string // optional: Fit-Hinweis im Namen mitziehen
    /** neue Datei, wenn die Endung wechselt (unverändert .mov <-> gebacken .mp4) */
    storedName?: string
  }
): MediaItem | null {
  const titleSet =
    (patch.title !== undefined ? ', title=@title' : '') +
    (patch.storedName !== undefined ? ', stored_name=@stored_name' : '')
  getDb()
    .prepare(
      `UPDATE media_items SET width=@width, height=@height, duration_sec=@duration_sec,
         fit_mode=@fit_mode, has_audio=@has_audio, conv_key=@conv_key, size_bytes=@size_bytes,
         thumb_name=@thumb_name${titleSet} WHERE id=@id`
    )
    .run({
      id,
      width: patch.width,
      height: patch.height,
      duration_sec: patch.durationSec,
      fit_mode: patch.fitMode,
      has_audio: patch.hasAudio ? 1 : 0,
      conv_key: patch.convKey,
      size_bytes: patch.sizeBytes,
      thumb_name: patch.thumbName,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.storedName !== undefined ? { stored_name: patch.storedName } : {})
    })
  return getMedia(id)
}

/** Dateiname der gespeicherten Datei (null = unbekannt) */
export function storedNameOf(id: string): string | null {
  const row = getDb().prepare('SELECT stored_name FROM media_items WHERE id = ?').get(id) as
    { stored_name: string } | undefined
  return row?.stored_name ?? null
}

export function listMedia(): MediaItem[] {
  const rows = getDb()
    .prepare('SELECT * FROM media_items ORDER BY added_at DESC')
    .all() as MediaRow[]
  return rows.map(rowToItem)
}

export function getMedia(id: string): MediaItem | null {
  const row = getDb().prepare('SELECT * FROM media_items WHERE id = ?').get(id) as
    MediaRow | undefined
  return row ? rowToItem(row) : null
}

export function deleteMedia(id: string): void {
  const row = getDb()
    .prepare('SELECT stored_name, thumb_name FROM media_items WHERE id = ?')
    .get(id) as { stored_name: string; thumb_name: string | null } | undefined
  if (!row) return
  getDb().prepare('DELETE FROM media_items WHERE id = ?').run(id)
  for (const name of [row.stored_name, row.thumb_name]) {
    if (!name) continue
    try {
      const abs = mediaFilePath(name)
      if (existsSync(abs)) rmSync(abs)
    } catch {
      // Datei-Cleanup ist best effort
    }
  }
}

/** Löscht die komplette Bibliothek (DB-Einträge + Dateien). */
export function clearLibrary(): void {
  const rows = getDb().prepare('SELECT stored_name, thumb_name FROM media_items').all() as {
    stored_name: string
    thumb_name: string | null
  }[]
  getDb().prepare('DELETE FROM media_items').run()
  for (const r of rows) {
    for (const name of [r.stored_name, r.thumb_name]) {
      if (!name) continue
      try {
        const abs = mediaFilePath(name)
        if (existsSync(abs)) rmSync(abs)
      } catch {
        // best effort
      }
    }
  }
}

/** Endung der konvertierten Datei je Medienart (Bild -> jpg, sonst mp4). */
export function storedExtFor(kind: MediaKind): string {
  return kind === 'image' ? '.jpg' : '.mp4'
}

export function isImageExt(path: string): boolean {
  return ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff'].includes(
    extname(path).toLowerCase()
  )
}

export function isGifExt(path: string): boolean {
  return extname(path).toLowerCase() === '.gif'
}
