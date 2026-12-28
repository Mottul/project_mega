/** Läuft das Fenster auf einem Mac? Nur für Unterschiede des Systems (Tasten, Ton), nie fürs Aussehen. */
export const istMac = navigator.platform.toLowerCase().includes('mac')
