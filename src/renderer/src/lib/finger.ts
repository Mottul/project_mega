// Wird gerade mit dem Finger bedient? Dann trägt <html> `data-finger`, und die Tailwind-Variante
// `finger:` greift (tailwind.config.js): Knöpfe, die mit der Maus erst beim Darüberfahren
// erscheinen, sieht man dann ohne das – ein Finger fährt nicht darüber (B19).
//
// Entscheidend ist die letzte Bedienung, nicht das Gerät: `pointer: coarse` trifft keinen Rechner
// mit Touch-Monitor, an dem auch eine Maus hängt, `any-pointer: coarse` dagegen jedes Notebook mit
// Touchscreen – auch wenn niemand ihn berührt. Nur für den Anfang, vor der ersten Bedienung, zählt
// das Gerät.

export function beobachteFinger(): void {
  const setze = (finger: boolean): void => {
    document.documentElement.toggleAttribute('data-finger', finger)
  }
  setze(window.matchMedia('(pointer: coarse)').matches)
  const nurLauschen = { capture: true, passive: true }
  window.addEventListener('pointerdown', (e) => setze(e.pointerType === 'touch'), nurLauschen)
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'touch') setze(false)
    },
    nurLauschen
  )
}
