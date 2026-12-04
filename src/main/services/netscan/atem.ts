// Rückfall-Erkennung eines Blackmagic ATEM (Video-Mischer), wenn er sich nicht per Bonjour meldet:
// ATEM spricht UDP 9910, nicht TCP – der TCP-Sweep sieht es nicht. Wir senden den bekannten
// „Hello"-Handshake und werten JEDE Antwort vom Ziel als „ist ein ATEM". Der Scan schickt ihn nur
// noch an Adressen mit Blackmagic-MAC ohne Bonjour (Entscheidung 16.2) und bestätigt nie – ohne
// bestätigte Sitzung nimmt ein ATEM keine Befehle an.

import { createSocket } from 'node:dgram'
import { ATEM_HELLO } from './geraete'

const ATEM_PORT = 9910

/** Antwortet unter `ip` ein ATEM auf UDP 9910? Gefragt wird über den Adapter `localAddress`. */
export function probeAtem(ip: string, localAddress: string, timeoutMs = 700): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false
    const sock = createSocket('udp4')
    const finish = (v: boolean): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      try {
        sock.close()
      } catch {
        /* egal */
      }
      resolve(v)
    }
    const timer = setTimeout(() => finish(false), timeoutMs)
    sock.on('message', (_msg, rinfo) => {
      if (rinfo.address === ip) finish(true)
    })
    sock.on('error', () => finish(false))
    const send = (): void => {
      try {
        sock.send(ATEM_HELLO, ATEM_PORT, ip)
      } catch {
        finish(false)
      }
    }
    try {
      sock.bind(0, localAddress, send)
    } catch {
      finish(false)
    }
  })
}
