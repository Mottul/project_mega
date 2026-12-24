// Kein Skript: `launchApp({ args: ['-r', <diese Datei>] })` lädt es in Electrons main, bevor die App
// ihr erstes Fenster öffnet. Playwright sieht ein Fenster erst, wenn es schon geladen ist – was in
// den ersten Millisekunden im Bild war (der Startbildschirm vor der Kundenansicht, B11), ist dann
// vorbei, und weil die App die Adresse ersetzt, steht es auch nicht im Verlauf.
//
// - main: schreibt jede Navigation mit (`globalThis.__geladen`: Adresse, neu geladen oder nur eine
//   andere Route derselben Seite).
// - Seite: dieselbe Datei als zusätzlicher Preload; ein MutationObserver merkt sich ab dem ersten
//   Knoten, ob das Suchfeld des Startbildschirms je im Dokument stand
//   (`<html data-startbildschirm="ja">`).

if (process.type === 'browser') {
  const { app, session } = require('electron')
  globalThis.__geladen = []
  app.on('web-contents-created', (_e, wc) => {
    wc.on('did-start-navigation', (d) => {
      if (d.isMainFrame) globalThis.__geladen.push({ url: d.url, inDerSeite: d.isSameDocument })
    })
  })
  // vor dem whenReady der App eingehängt, läuft also vor ihrem ersten Fenster
  app.whenReady().then(() => {
    session.defaultSession.registerPreloadScript({ type: 'frame', filePath: __filename })
  })
} else {
  const nachsehen = () => {
    if (!document.querySelector('input[placeholder^="Werkzeug suchen"]')) return
    document.documentElement.dataset.startbildschirm = 'ja'
    beobachter.disconnect()
  }
  const beobachter = new MutationObserver(nachsehen)
  beobachter.observe(document, { childList: true, subtree: true })
}
