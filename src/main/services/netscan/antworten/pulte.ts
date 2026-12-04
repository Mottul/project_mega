// Antworten von Mischpulten auf die Rundfragen des Netzwerk-Scanners – für die Tests, nicht für die
// App. Je Antwort steht, woher sie stammt: aufgezeichnet (von einem echten Gerät) oder nachgebaut
// (Aufbau nach der genannten Beschreibung, Werte erfunden). Eine Aufzeichnung vom eigenen Pult
// kommt dazu, statt eine nachgebaute zu ersetzen: Der Scanner muss beide lesen.
//
// OSC-Zeichenketten enden mit NUL und sind auf 4 Byte aufgefüllt. Die Füllbytes stehen hier
// ausgeschrieben, damit jede Antwort Byte für Byte so dasteht, wie sie übers Netz käme.

const bytes = (s: string): Buffer => Buffer.from(s, 'latin1')

/** Midas M32 auf `/xinfo` (Port 10023): `/xinfo ,ssss` mit IP, Netzwerkname, Modell, Firmware.
 *  Nachgebaut nach dem inoffiziellen X32/M32-Protokoll (P.-G. Maillot). */
export const M32_XINFO = bytes(
  '/xinfo\0\0' + ',ssss\0\0\0' + '192.168.1.62\0\0\0\0' + 'FOH\0' + 'M32\0' + '4.06\0\0\0\0'
)

/** Behringer X32 mit dem Netzwerknamen ab Werk (Modell und Ende der MAC). Nachgebaut wie oben. */
export const X32_XINFO = bytes(
  '/xinfo\0\0' +
    ',ssss\0\0\0' +
    '192.168.0.64\0\0\0\0' +
    'X32-02-4A-53\0\0\0\0' +
    'X32\0' +
    '4.06\0\0\0\0'
)

/** Behringer XR18 (X-Air) auf `/xinfo` (Port 10024). Nachgebaut nach dem X AIR Remote Control
 *  Protocol (Music Tribe). */
export const XR18_XINFO = bytes(
  '/xinfo\0\0' +
    ',ssss\0\0\0' +
    '192.168.1.1\0' +
    'XR18-5E-91-5A\0\0\0' +
    'XR18\0\0\0\0' +
    '1.17\0\0\0\0'
)

/** Antwort des X32 auf `/info` – eine andere Frage mit derselben Typliste: zählt nicht als Antwort
 *  auf `/xinfo`. Nachgebaut nach dem inoffiziellen X32/M32-Protokoll. */
export const X32_INFO = bytes(
  '/info\0\0\0' + ',ssss\0\0\0' + 'V2.07\0\0\0' + 'osc-server\0\0' + 'X32\0' + '4.06\0\0\0\0'
)

/** Behringer WING Compact auf `WING?` (Port 2222). Aufgezeichnet und vom Autor anonymisiert:
 *  libwing, Discovery.md. */
export const WING_COMPACT = bytes(
  'WING,192.168.1.19,WING-PP-93892216,wing-compact,01XXXUX06X3AEX,3.0.5-0-g0c2b9d4a:release'
)

/** Großes WING mit NUL am Ende (das schneidet wing-routing-monitor ab). Kennung `ngc-full` laut
 *  WING Remote Protocols; nachgebaut. */
export const WING_FULL = bytes('WING,10.0.0.71,PGM,ngc-full,S1234567,3.1.0-0-gabcdef12:release\0')
