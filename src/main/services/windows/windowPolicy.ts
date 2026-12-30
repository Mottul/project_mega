// Regeln der Fenster-Wächter und der Shell-Aufrufe – rein (ohne Electron), getestet in
// windowPolicy.test.ts. Angewendet von windowGuards.ts, appWindows.ts und dialog.handlers.ts.

/** Wo die App-Seite liegt: gebaute index.html (file://) bzw. im Entwickeln der Vite-Server. */
export interface AppPages {
  /** file://-Adresse der gebauten index.html */
  indexFile: string
  /** Ursprung des Vite-Servers (http://localhost:5173), sonst null */
  devOrigin: string | null
}

/**
 * Adresse des Vite-Servers – nur beim Entwickeln und nur auf diesem Rechner. Die fertige App
 * folgt `ELECTRON_RENDERER_URL` nie: Sonst lüde sie mit gesetzter Umgebungsvariable eine fremde
 * Seite und gäbe ihr die App-API (Preload).
 */
export function devServerUrl(isPackaged: boolean, env: string | undefined): string | null {
  if (isPackaged || !env) return null
  try {
    const u = new URL(env)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]'
    return (u.protocol === 'http:' || u.protocol === 'https:') && local ? env : null
  } catch {
    return null
  }
}

/** Gehört die Adresse zur App-Seite (beliebige Route im Hash)? */
export function isAppPage(url: string | undefined, pages: AppPages): boolean {
  if (!url) return false
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return false
  }
  if (pages.devOrigin) return u.origin === pages.devOrigin
  if (u.protocol !== 'file:') return false
  const path = filePathKey(u.pathname)
  return path !== null && path === filePathKey(new URL(pages.indexFile).pathname)
}

/**
 * Pfad einer file:-Adresse zum Vergleichen: dekodiert und kleingeschrieben (Laufwerksbuchstabe
 * und Groß-/Kleinschreibung können je nach Quelle abweichen). null bei kaputter %-Kodierung:
 * decodeURIComponent wirft dann – und ein Wächter, der wirft, verhindert nichts. Vorher ging so
 * die Navigation zu `file:///C:/x%E0.html` durch, samt Programmbrücke für die fremde Seite.
 */
function filePathKey(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname).toLowerCase()
  } catch {
    return null
  }
}

/**
 * Browser-Berechtigungen: Die App braucht fast keine. Erlaubt nur für die App-Seite selbst:
 * Vollbild, Text in die Zwischenablage und (als Abfrage) die Wahl des Audio-Ausgabegeräts im
 * Jingle-Player. Kamera, Standort, Benachrichtigungen, MIDI, USB … nie. Das Mikrofon („media“)
 * nur der RTA auf seiner Route und nur Ton – jeder anderen Seite nie, auch nicht als Abfrage:
 * Die Ausgabegeräte behalten ihre Namen auch ohne (gemessen), eine Seite sähe damit aber die
 * Namen aller Mikrofone.
 */
const REQUESTS = new Set(['fullscreen', 'clipboard-sanitized-write'])
const CHECKS = new Set(['fullscreen', 'clipboard-sanitized-write', 'speaker-selection'])
/** Routen, die das Mikrofon bekommen (RTA, Echtzeit-Analysator) */
const MIC_ROUTES = new Set(['/tool/rta'])

/** Route einer App-Seite aus dem Hash: `…/index.html#/tool/rta?fenster=1` -> `/tool/rta` */
export function appRoute(url: string | undefined): string {
  try {
    return new URL(url ?? '').hash.replace(/^#/, '').split('?')[0] || '/'
  } catch {
    return ''
  }
}

/** Zusammenhang einer Berechtigung (aus den Details von Electron) */
export interface PermissionContext {
  /** Adresse der fragenden Seite samt Hash (webContents.getURL) */
  pageUrl?: string
  /** Anfrage: angeforderte Medien (details.mediaTypes) */
  mediaTypes?: string[]
  /** Abfrage: gefragtes Medium (details.mediaType: audio, video, unknown) */
  mediaType?: string
}

export function permissionAllowed(
  kind: 'request' | 'check',
  permission: string,
  fromApp: boolean,
  ctx: PermissionContext = {}
): boolean {
  if (!fromApp) return false
  if (permission === 'media') {
    if (!MIC_ROUTES.has(appRoute(ctx.pageUrl))) return false
    if (kind === 'check') return ctx.mediaType !== 'video'
    const types = ctx.mediaTypes ?? []
    return types.length > 0 && types.every((t) => t === 'audio')
  }
  return (kind === 'request' ? REQUESTS : CHECKS).has(permission)
}

/**
 * Pfad für die Shell (Ordner öffnen, im Ordner zeigen): nur ein absoluter Pfad, kein Protokoll
 * (`file:`, `http:` …), kein Nullbyte. Netzwerkpfade (`\\server\freigabe`) nur mit `network` –
 * Windows meldet sich beim Zugriff dort an, ein fremder Server bekäme so Anmeldedaten zu sehen.
 */
export function shellTarget(target: unknown, opts: { network: boolean }): string | null {
  if (typeof target !== 'string' || !target || target.length > 4096) return null
  if (target.includes('\0')) return null
  const unc = /^[\\/]{2}[^\\/]/.test(target)
  if (unc) return opts.network ? target : null
  const windowsAbs = /^[a-z]:[\\/]/i.test(target)
  const posixAbs = target.startsWith('/') && !target.startsWith('//')
  return windowsAbs || posixAbs ? target : null
}

/** Nur http(s) an den Standardbrowser – nie `file:`, `javascript:` oder eigene Protokolle. */
export function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

/** Rollen, die das Anwendungsmenü haben darf – keine schließt, lädt neu, zoomt oder blendet aus */
type MenuRolle = 'about' | 'quit' | 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll'
export type MenuEintrag = { role: MenuRolle; label: string } | { type: 'separator' }
export interface MenuGruppe {
  label: string
  submenu: MenuEintrag[]
}

/**
 * Anwendungsmenü. Electron hängt ab Werk ein englisches Menü an jedes Fenster (File, Edit, View,
 * Window), dessen Tastenkürzel auch bei ausgeblendeter Menüleiste gelten – gemessen am
 * 10.11.2026: Strg+W schloss ein Ausgabefenster sofort, am „zweimal Esc“ vorbei; Strg+R lud das
 * Fenster neu (Jingles und Testton brachen ab); Strg+Minus zoomte die Ausgabe; F11 nahm ihr das
 * Vollbild. Deshalb unter Windows und Linux gar kein Menü (null): Kopieren und Einfügen in
 * Textfeldern kann Chromium dort selbst, beendet wird über das Fenster.
 * macOS braucht eines – ohne „Bearbeiten“ gäbe es in Textfeldern kein Cmd+C/V, ohne das
 * App-Menü kein Cmd+Q (fragt wie jedes Beenden nach, wenn etwas läuft). Mehr nicht: Auch
 * „Ausblenden“ (Cmd+H) und „Im Dock ablegen“ (Cmd+M) nähmen eine Ausgabe vom Bildschirm.
 */
export function appMenuTemplate(platform: NodeJS.Platform, appName: string): MenuGruppe[] | null {
  if (platform !== 'darwin') return null
  return [
    {
      label: appName,
      submenu: [
        { role: 'about', label: `Über ${appName}` },
        { type: 'separator' },
        { role: 'quit', label: `${appName} beenden` }
      ]
    },
    {
      label: 'Bearbeiten',
      submenu: [
        { role: 'undo', label: 'Widerrufen' },
        { role: 'redo', label: 'Wiederholen' },
        { type: 'separator' },
        { role: 'cut', label: 'Ausschneiden' },
        { role: 'copy', label: 'Kopieren' },
        { role: 'paste', label: 'Einsetzen' },
        { role: 'selectAll', label: 'Alles auswählen' }
      ]
    }
  ]
}

/**
 * Öffnet dieser Tastendruck die DevTools? F12 oder Strg+Shift+I – auch in der fertigen App, zur
 * Diagnose. Nicht in der Kundenansicht: Dort sitzt jemand am Rechner, der nichts verstellen
 * soll; über die DevTools käme er an jede Einstellung und aus der Sperre heraus. Wer sie
 * braucht, verlässt die Kundenansicht vorher (Strg+Umschalt+K).
 */
export function opensDevTools(
  input: { type: string; key: string; control?: boolean; shift?: boolean },
  kundenansicht: boolean
): boolean {
  if (input.type !== 'keyDown' || kundenansicht) return false
  return (
    input.key === 'F12' || (!!input.control && !!input.shift && input.key.toLowerCase() === 'i')
  )
}
