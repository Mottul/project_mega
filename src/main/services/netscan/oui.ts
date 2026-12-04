// MAC-Präfix -> Hersteller. Zwei Quellen: die kleine Tabelle hier (gut belegte Präfixe auch
// außerhalb der AV-Welt, etwa Raspberry Pi) und die AV-Hersteller aus dem IEEE-Register
// (ouiAv.ts, erzeugt von scripts/oui-av.mjs – mit den kleinen Blöcken von 28 und 36 Bit).
// Lieber „unbekannt" als falsch: Unbekannte Präfixe zeigt die Oberfläche als Rohwert (erste drei
// Oktette) an, damit man sie selbst nachschlagen kann.

import { OUI_AV_L, OUI_AV_M, OUI_AV_S } from './ouiAv'

const OUI: Record<string, string> = {
  // Blackmagic Design (ATEM, Videohub, …)
  '7c:2e:0d': 'Blackmagic Design',
  // Raspberry Pi (häufig als Player/Controller im Einsatz)
  'b8:27:eb': 'Raspberry Pi',
  'dc:a6:32': 'Raspberry Pi',
  'e4:5f:01': 'Raspberry Pi',
  '28:cd:c1': 'Raspberry Pi',
  // Axis Communications (Netzwerkkameras)
  '00:40:8c': 'Axis Communications',
  'ac:cc:8e': 'Axis Communications',
  // Ubiquiti (Netzwerk/APs)
  '24:a4:3c': 'Ubiquiti',
  '78:8a:20': 'Ubiquiti',
  'fc:ec:da': 'Ubiquiti',
  // Dell
  '00:14:22': 'Dell',
  'b8:ca:3a': 'Dell',
  // TP-Link
  '50:c7:bf': 'TP-Link',
  '14:cc:20': 'TP-Link',
  // AVM (FRITZ!Box)
  '3c:a6:2f': 'AVM',
  '38:10:d5': 'AVM'
}

/** Hersteller zur MAC (best effort, `mac` normalisiert „aa:bb:cc:dd:ee:ff“). Die eigene Tabelle
 *  zuerst, dann der genaueste Block des Registers: 36, 28, dann 24 Bit. Unbekannt -> null. */
export function vendorFor(mac: string | null): string | null {
  if (!mac) return null
  const hex = mac.replace(/:/g, '')
  return (
    OUI[mac.slice(0, 8)] ??
    OUI_AV_S[hex.slice(0, 9)] ??
    OUI_AV_M[hex.slice(0, 7)] ??
    OUI_AV_L[hex.slice(0, 6)] ??
    null
  )
}
