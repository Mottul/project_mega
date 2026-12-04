---
name: netzwerk-scanner
description: Am Netzwerk-Scanner arbeiten – neue Gerätefamilie aufnehmen (Bonjour mit TXT, Rundfrage, MAC-Hersteller, Port), Erkennung abwägen, Herstellertabelle aus dem IEEE-Register neu erzeugen, „Nur zuhören“, Tests mit aufgezeichneten Antworten und der Test der gesendeten Pakete. Verwenden, bevor an src/main/services/netscan/, scripts/oui-av.mjs oder tools/netscan/ gearbeitet wird.
---

# Netzwerk-Scanner

Benutzersicht: `docs/WERKZEUGE.md` („Netzwerk-Scanner“, dort auch „Was der Scan sendet“). Was
ansteht – F22 (PJLink-Suche, Art-Net, Allen & Heath, Brompton), Punkte, die erst ein Mitschnitt
belegt, Abnahme am Gerät – steht im Gesamtplan `docs/PLAN.md`; dort auch Entscheidung 16.

## Regeln (Entscheidung 16, 4. Dezember 2026)

Der Scanner läuft auch in Netzen, in denen Mischer, LED-Prozessoren und Funk gerade eine Show
fahren. Ein Scan darf nichts Unvorhergesehenes auslösen – keinen Quellenwechsel, keine geänderte
Einstellung, keine abreißende Verbindung. Deshalb:

1. **Nur lesen, und nur, was der Hersteller zum Finden vorsieht:** Bonjour-Fragen, `/xinfo`,
   `WING?`, den ATEM-Handshake als Rückfall. Nie anmelden, abonnieren (`/xremote` am X32,
   SSC-Abos bei Sennheiser, `Push` der EW G4), schreiben, Register über eine Steuerverbindung
   lesen (NovaStar) oder an Ports anklopfen, die nur eine Verbindung zulassen (Allen & Heath 51325).
2. **Einmal je Scan, nur im gewählten Netz:** Rundfragen an die Broadcast-Adresse des Adapters,
   höchstens zweimal (300 ms Abstand) – nie im Hintergrund, nie in Schleife. Alles über den
   gewählten Adapter: `localAddress` (TCP), `bind(0, adresse)` (UDP), `addMembership(gruppe,
   adresse)` und `setMulticastInterface` (mDNS).
3. **Was das Gerät sagt, schlägt jede Vermutung** (Stärken in `geraete.ts`): Antwort auf eine
   Rundfrage 100, ATEM-Handshake 90, Bonjour 80, MAC und Port derselben Familie 60, MAC 50,
   Port 40, allgemeine Art 30, „schwacher“ Bonjour-Dienst (NDI, Dante, Ember+ – sagt, was ein
   Gerät kann, nicht was es ist) 20, Web-Oberfläche 10. Den Typ setzt der stärkste Hinweis;
   Modell, Name und Firmware kommen je vom stärksten, der sie kennt; `evidence` nennt die Quelle.
4. **Typen nach Aufgabe** (`led`, `switcher`, `mixer`, `wireless` …), nie nach Hersteller. Ein
   umbenannter Typ braucht eine Migration im Store (`migrateNetLabels` in `tools/netscan/store.ts`).
5. **Die MAC ist ein schwacher Hinweis:** nur im selben Segment, und eingebaute Module bringen
   ihren Hersteller mit (eine Dante-Karte meldet Audinate). Den Typ setzt sie allein nur bei
   Herstellern, deren Geräte fast immer einer Art sind.
6. **„Nur zuhören“** (`listenOnly`): nur Bonjour, Rundfragen und die ARP-Tabelle. Alles, was
   einzelne Adressen anspricht (Anklopfen, Handshake, Nachfassen), gehört hinter `!listenOnly`.
7. **Getestet ohne Netz:** Kein Test schickt etwas ins echte Netz – UDP und TCP als Attrappe
   (`vi.mock('node:dgram')`, `vi.mock('node:net')`) oder Schein-Geräte auf 127.0.0.1 mit eigenen
   Ports (`RundfrageOptionen.ports`). Den Scanner in einem Netz mit Geräten im Einsatz nur laufen
   lassen, wenn der Nutzer es ausdrücklich erlaubt; IPs von Geräten erfragen, nicht suchen.

## Aufbau

```text
netscanService.ts   Ablauf: TCP-Sweep, Bonjour und Rundfragen nebeneinander -> ARP -> Nachfassen
                    -> ATEM-Rückfall; Upsert je IP an den Renderer, Abbruch über einen Token
geraete.ts          Katalog: RUNDFRAGEN (Paket, Port, Leser), BONJOUR (Regeln mit TXT),
                    ATEM_HELLO, MAC_TYP, PORT_TYP, erkenne()
rundfrage.ts        Rundfragen per UDP-Broadcast; Antwort über den Absender-Port zugeordnet
mdns.ts             Bonjour: PTR, SRV, TXT, A; Nachfragen gedeckelt; Ersatzweg ohne Port 5353
atem.ts             ATEM-Handshake an UDP 9910 (nur Rückfall, nie bestätigt)
ports.ts            PROBE_PORTS, allgemeinerTyp() (Kamera, Drucker, Computer, Web)
oui.ts, ouiAv.ts    Hersteller: eigene Tabelle, dann IEEE mit 36, 28, 24 Bit (ouiAv.ts erzeugt)
antworten/          aufgezeichnete bzw. nachgebaute Antworten mit Quelle (nur für Tests)
```

Renderer: `tools/netscan/NetScan.tsx` (Leiste mit „Nur zuhören“, Karten, `TYPE_META` je Typ),
`anzeige.ts` (Zeile „Modell · Name · Firmware“, Handbuch-Suche), `tools/netscan/store.ts`
(eigene Bezeichnungen und Typen, Version 2). IPC: `netscan.start(adresse, { listenOnly })`; der
Handler übernimmt nur dieses Feld.

## Neue Gerätefamilie aufnehmen

1. **Quelle suchen:** veröffentlichtes Protokoll des Herstellers, sonst die Manifeste der
   Companion-Module (`gh search code "bonjourQueries" --owner bitfocus`, das Manifest liegt im
   Repository des Moduls unter companion/manifest.json) oder Quelltexte von Werkzeugen, die das
   Gerät finden. Nur Fakten übernehmen (Port, Diensttyp, Format), keinen Code (OpenMix: GPL-3.0).
2. **Prüfen, dass es nur liest:** Was antwortet das Gerät, was ändert sich an ihm? Sitzung, Abo,
   Anmeldung oder eine Verbindung, die anderen den Platz nimmt: nicht einbauen, sondern als
   Stolperstein in den Plan.
3. **Eintrag im Katalog** (`geraete.ts`): Bonjour-Regel (die mit TXT-Bedingung vor die allgemeine
   desselben Dienstes), Rundfrage mit Paket, Port und Leser, MAC- oder Port-Regel – mit Quelle.
   Antworten sind fremde Eingaben: Länge und Format prüfen, Steuerzeichen weg und kürzen
   (`sauber()`), TXT ist in `mdns.ts` gedeckelt.
4. **Antwort ablegen** in `antworten/` als Bytes, mit Kopfkommentar: aufgezeichnet (von wem,
   anonymisiert) oder nachgebaut (nach welcher Beschreibung, Werte erfunden). Aufzeichnungen kommen
   dazu, statt Nachbauten zu ersetzen.
5. **Tests:** `geraete.test.ts` (Leser, Typ, Modell, Abwägen gegen andere Hinweise); eine
   Rundfrage bekommt ein Schein-Gerät in `rundfrage.test.ts`. Ein neues Paket kommt in
   `senden.test.ts` auf die Liste – Bytes, Ziel, Port, Anzahl, und ob es auch bei „Nur zuhören“
   rausgeht. Sonst scheitert der Test, wie er soll.
6. **Oberfläche:** neuer Typ in `NetDeviceType` (`shared/types.ts`), `TYPE_META` und `TYPE_ORDER`
   in `NetScan.tsx`, Stichwörter in `tools/netscan/index.ts`.
7. **Doku:** `docs/WERKZEUGE.md` (auch „Was der Scan sendet“), Erledigtes in `docs/PLAN.md`
   streichen.

## Herstellertabelle neu erzeugen

`node scripts/oui-av.mjs` lädt die drei Listen des IEEE (MA-L, MA-M, MA-S) und schreibt
`src/main/services/netscan/ouiAv.ts`; ohne Netz: `node scripts/oui-av.mjs --dir <Ordner>` mit
`oui.csv`, `mam.csv` und `oui36.csv` darin. Die Hersteller stehen als Muster in `HERSTELLER` im
Skript, mit `ohne` gegen Fehltreffer (Sony ohne „Interactive“, Canon ohne „Electron Tubes“).
Danach den Diff lesen: Jeder neue Name muss ein AV-Hersteller sein; `oui.test.ts` prüft die Form
der Schlüssel und bekannte Fehltreffer.

## Stolpersteine

- **ATEM:** Der Handshake eröffnet am Mischer eine Sitzung, die erst nach einer Wartezeit verfällt,
  und ein ATEM nimmt nur begrenzt viele Verbindungen an. Deshalb Bonjour zuerst, der Handshake nur
  an Blackmagic-MACs ohne Bonjour und nie bestätigt (ohne Bestätigung nimmt er keine Befehle an).
- **Antwort über den Absender-Port:** X32/M32, X-Air und WING antworten an den Port des
  Fragenden. Geräte mit festem Antwort-Port (PJLink 4352, Art-Net 6454) brauchen diesen Port –
  hält ihn eine andere Software, bleibt die Antwort aus.
- **mDNS:** Hält das System Port 5353 (Bonjour-Dienst unter Windows, macOS), fragt `browseMdns`
  von einem freien Port; die Geräte antworten dann direkt (RFC 6762, 6.7). Nie beides, sonst geht
  jede Frage doppelt raus. Switches filtern mDNS oft, über VLAN-Grenzen geht es nie – je Familie
  möglichst einen zweiten Weg (Rundfrage, MAC, Port).
- **Unterstriche in Diensttypen:** Blackmagic nutzt `_switcher_ctrl._udp`, obwohl RFC 6335 keine
  Unterstriche vorsieht – Prüfungen von Diensttypen müssen sie zulassen.
- **IEEE-Register:** Allen & Heath und Brompton stehen (Dezember 2026) nicht unter eigenem Namen
  darin. Hersteller haben auch kleine Blöcke (Colorlight: 28 Bit ab `F0:40:AF:0`) – die Suche fragt
  erst 36, dann 28, dann 24 Bit.
- **Kamera-Hersteller:** Seit die Hersteller aus dem Register kommen, machte „Sony mit
  Web-Oberfläche“ jeden Fernseher zur Kamera und „Canon“ jeden Drucker. In `CAMERA_VENDOR` nur
  Hersteller, die fast nur Kameras bauen; Drucker erkennt Bonjour vor allen Vermutungen.
- **WING-Firmware:** Die Suche `WING?` kam erst mit einem Update; ältere Stände antworten nicht.
