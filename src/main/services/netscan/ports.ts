// TCP-Ports, die abgetastet werden, plus die allgemeinen Gerätearten (Kamera, Drucker, Computer,
// Web), die sich aus offenen Ports und allgemeinen Bonjour-Diensten raten lassen. Gerätefamilien
// (LED-Prozessor, Video-Mischer, Mischpult, Funk, Projektor) erkennt der Katalog in geraete.ts –
// das hier ist sein Rückfall.

import type { NetDeviceType, NetService } from '@shared/types'

// Abgetastete TCP-Ports. Bewusst kompakt (typische AV-/Netzwerkdienste), damit der Scan zügig und
// schonend bleibt: aufbauen, sofort schließen, kein Byte Inhalt. Nie Ports, die nur eine
// Verbindung zulassen (Allen & Heath 51325). ATEM (UDP 9910) prüft ein eigener Handshake.
export const PROBE_PORTS = [
  22, // SSH
  23, // Telnet
  80, // HTTP
  443, // HTTPS
  445, // SMB
  554, // RTSP (Kameras/Streams)
  1935, // RTMP
  3389, // RDP
  4352, // PJLink (Projektoren)
  5200, // NovaStar (LED-Prozessoren)
  5900, // VNC
  7000, // AirPlay
  8000, // ONVIF/HTTP-alt (Kameras)
  8080, // HTTP-alt
  8443, // HTTPS-alt
  15200 // NovaStar VX Pro
]

// Nur Hersteller, die (fast) nur Kameras bauen: Seit die Hersteller aus dem IEEE-Register kommen,
// machte „Sony mit Web-Oberfläche“ sonst jeden Sony-Fernseher zur Kamera, „Canon“ jeden Drucker.
// Deren PTZ-Kameras erkennt RTSP (Port 554).
const CAMERA_VENDOR = /axis|hikvision|dahua|ptzoptics|birddog|lumens|marshall|vaddio/

/** Allgemeine Geräteart aus Ports und Diensten, mit der Quelle; nichts Passendes -> null.
 *  Reihenfolge = Spezifität. */
export function allgemeinerTyp(d: {
  ports: number[]
  vendor: string | null
  services: Pick<NetService, 'type'>[]
}): { typ: NetDeviceType; quelle: string } | null {
  const has = (p: number): boolean => d.ports.includes(p)
  const v = (d.vendor ?? '').toLowerCase()
  const svc = d.services.map((s) => s.type).join(' ')

  if (has(554)) return { typ: 'camera', quelle: 'Port 554 (RTSP)' }
  if (svc.includes('_rtsp')) return { typ: 'camera', quelle: 'Bonjour _rtsp._tcp' }
  // Ein Drucker meldet sich als solcher – vor den Vermutungen aus Ports und Hersteller.
  if (svc.includes('_ipp') || svc.includes('_printer') || svc.includes('_pdl-datastream')) {
    return { typ: 'printer', quelle: 'Bonjour (Drucker)' }
  }
  if (has(8000) && has(80)) return { typ: 'camera', quelle: 'Ports 80 und 8000 (ONVIF)' }
  if (CAMERA_VENDOR.test(v) && has(80)) {
    return { typ: 'camera', quelle: 'Kamera-Hersteller mit Web-Oberfläche' }
  }
  if (has(1935)) return { typ: 'video', quelle: 'Port 1935 (RTMP)' }
  if (has(3389) || has(445) || has(5900) || svc.includes('_smb') || svc.includes('_workstation')) {
    return { typ: 'computer', quelle: 'Dienste eines Rechners (RDP, SMB, VNC)' }
  }
  if (has(80) || has(443) || has(8080) || has(8443) || svc.includes('_http')) {
    return { typ: 'web', quelle: 'Web-Oberfläche' }
  }
  return null
}
