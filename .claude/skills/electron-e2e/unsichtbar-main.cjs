// Vor dem main-Prozess geladen (siehe unsichtbar.mjs): Jedes Fenster der App hat die Deckkraft 0,
// nimmt keinen Fokus, steht nicht in der Taskleiste und lässt die Maus durch; der Ton ist aus.
// Für die App ist es trotzdem offen (`isVisible()`), und Chromium zeichnet es mit voller Rate.

const Module = require('node:module')
const electron = require('electron')

const { app, BrowserWindow } = electron

// Sonst hält Windows ein durchsichtiges Fenster für verdeckt, und Chromium drosselt es
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('mute-audio')

const { showInactive } = BrowserWindow.prototype
BrowserWindow.prototype.show = function () {
  return showInactive.call(this)
}
for (const methode of ['focus', 'moveTop', 'setAlwaysOnTop'])
  BrowserWindow.prototype[methode] = function () {}

class Unsichtbar extends BrowserWindow {
  constructor(optionen = {}) {
    super({ ...optionen, show: false, opacity: 0, skipTaskbar: true })
    this.setOpacity(0)
    this.setIgnoreMouseEvents(true)
    if (optionen.show !== false) showInactive.call(this)
  }
}
// Electron erkennt seine Fenster am Namen der Klasse, sonst fehlen sie in getAllWindows()
Object.defineProperty(Unsichtbar, 'name', { value: 'BrowserWindow' })

const ersatz = new Proxy(electron, {
  get: (ziel, name) => (name === 'BrowserWindow' ? Unsichtbar : ziel[name])
})
const laden = Module._load
Module._load = function (anfrage, ...rest) {
  return anfrage === 'electron' ? ersatz : laden.call(this, anfrage, ...rest)
}
