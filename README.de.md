[English](README.md) | **Deutsch**

# XSenseIoBroker

Wandelt die MQTT-Daten der **X-Sense Basisstation (SBS50, ab Firmware 1.8.7)** in lesbare ioBroker-Datenpunkte um und ermöglicht die Steuerung der Geräte aus ioBroker.

Seit einer neueren Firmware kann die Basisstation MQTT senden, aber nur im **Home-Assistant-Format**: Die meisten Werte kommen als JSON-Text in einem einzigen Datenpunkt an, mit dem ioBroker nichts anfangen kann. Zwei kleine JavaScript-Skripte lösen das:

| Skript | Zweck |
|---|---|
| `scripts/XSenseData.js` | Liest die MQTT-Daten und legt saubere Datenpunkte an (Zahlen, true/false) |
| `scripts/XSenseControl.js` | Sendet Befehle (Stumm, Selbsttest, Alarmgrenzen, Feueralarm-Test) an die Basisstation |
| `scripts/XSenseCmdTypeFix.js` | Optional, nur wenn das Log eine Typ-Warnung für `cmd`-Datenpunkte zeigt |

## Voraussetzungen

- X-Sense Basisstation **SBS50**, Firmware **1.8.7 oder neuer**, MQTT aktiviert (Home-Assistant-Modus)
- ioBroker mit dem **MQTT-Adapter im Server-Modus** (die Basisstation verbindet sich damit)
- ioBroker **JavaScript-Adapter** (getestet mit 8.3.15)

## Installation

1. In der X-Sense-App bei den MQTT-Einstellungen der Basisstation Adresse und Port deines ioBroker-MQTT-Adapters eintragen (und Benutzer/Passwort, falls du sie im Adapter gesetzt hast).
2. In ioBroker bei den Objekten des MQTT-Adapters prüfen, ob `mqtt.0.xsense.*` und `mqtt.0.homeassistant.*` auftauchen.
3. In ioBroker unter **Skripte** ein **neues JavaScript** anlegen (nicht Blockly), den Inhalt von `scripts/XSenseData.js` einfügen und starten.
4. Ein **zweites, getrenntes** JavaScript anlegen, `scripts/XSenseControl.js` einfügen, oben `STATION` (und die Gerätenummern) eintragen und starten.

Die Datenpunkte erscheinen unter `0_userdata.0.xsense` (Daten) und `0_userdata.0.xsense.steuerung` (Steuerung). Falls du sie nicht siehst, lade den Objektbaum neu (F5).

> Füge **nicht** beide Skripte in dasselbe Skript ein. Es müssen zwei getrennte Skripte sein.

## Einstellungen

Alle Einstellungen stehen oben in den Skripten.

| Einstellung | Bedeutung | Standard |
|---|---|---|
| `MQTT_INSTANCE` | Name deiner MQTT-Adapter-Instanz | `mqtt.0` |
| `XSENSE_TOPIC` / `HA_TOPIC` | Topic-Präfixe der Basisstation | `xsense` / `homeassistant` |
| `BASE` | Ziel für die lesbaren Datenpunkte | `0_userdata.0.xsense` |
| `STATION` | Seriennummer deiner Basisstation (nur Steuerungs-Skript, **Pflicht**) | `SBS50XXXXXXXXXX` |
| `SMOKE_IDS` / `THERMO_IDS` | 8-stellige Gerätenummern (nur Steuerungs-Skript) | Beispielwerte |
| `NAMES` | Optional eigene Namen, z. B. `{ '00000002': 'wohnzimmer' }` (in beiden Skripten gleich) | leer |

`STATION` und die Gerätenummern findest du in den MQTT-Objekten: `mqtt.0.xsense.sbs50.<STATION>.device.<Nummer>.cmd`.

## Datenpunkte

**Rauchmelder** (`melder_<Nummer>`):

| Datenpunkt | Bedeutung |
|---|---|
| `rauchalarm` | Rauchalarm aktiv |
| `rauchfehler` | Fehler am Rauchmelder |
| `batterie_schwach` | Batterie schwach |
| `lebensende` | Lebensende erreicht |
| `stumm` | Alarm stummgeschaltet |
| `online` | Gerät erreichbar |

**Temperatur-/Feuchte-Sensor** (`thermo_<Nummer>`):

| Datenpunkt | Bedeutung |
|---|---|
| `temperatur`, `feuchte` | Aktuelle Temperatur (°C) und Luftfeuchte (%) |
| `temp_min`, `temp_max`, `feuchte_min`, `feuchte_max` | Alarmgrenzen |
| `alarm_aktiv` | Grenzwert-Alarm eingeschaltet |
| `batterie_schwach`, `online` | Batterie schwach, Gerät erreichbar |

**Basisstation** (`basis`): `online`, `ip`, `wlan_ssid`, `wlan_rssi`, `sicherheitsmodus`, `feueralarm_test` (Feueralarm-Test läuft), `feueralarm_ton`.

## Steuerung

Unter `0_userdata.0.xsense.steuerung`:

- **Buttons** (`stumm`, `selbsttest`): auf `true` setzen, der Befehl wird gesendet und der Button setzt sich selbst zurück.
- **Thermo-Sensor**: `alarm_aktiv`, `lautstaerke` (Alarmlautstärke 0 bis 100), `temp_min`, `temp_max`, `feuchte_min`, `feuchte_max`. Die Werte folgen den echten Gerätewerten.
- **Basisstation**: `feueralarm` (Feueralarm-Test starten/stoppen), `feueralarm_ton` (`smoke` oder `co`), `feueralarm_dauer` (Dauer in Sekunden).

> **Achtung:** Der Feueralarm-Test ist ein echter, lauter Probealarm auf **allen** Meldern. Warne vorher alle im Haus.

## Fehlersuche

- **Datenpunkte werden nicht aktualisiert / nur manche Werte ändern sich:** Prüfe, dass jedes Skript in einem eigenen Skript liegt. Häufiger Fehler: das Steuerungs-Skript über das Daten-Skript einfügen.
- **Befehle werden doppelt gesendet:** Gleiche Ursache, zwei Skripte mit dem Steuerungs-Code laufen.
- **Warnung „assigning a string to a state which expects a number“ bei `cmd`:** `scripts/XSenseCmdTypeFix.js` einmal ausführen.
- **Nichts passiert:** Skript-Log prüfen. Das Steuerungs-Skript loggt jeden Befehl (`XSense send to ...`).

## Haftungsausschluss

**Bitte vor der Nutzung lesen.**

1. **Keine Gewährleistung.** Diese Software wird unentgeltlich und „wie besehen“ („as is“) bereitgestellt, ohne jegliche ausdrückliche oder stillschweigende Gewährleistung, insbesondere für Richtigkeit, Zuverlässigkeit, Verfügbarkeit oder Eignung für einen bestimmten Zweck.
2. **Keine Haftung.** Der Autor und alle Mitwirkenden übernehmen **keine Haftung** für Schäden jeder Art, die direkt oder indirekt durch Nutzung, Fehlfunktion oder Nichtverfügbarkeit dieser Software entstehen. Dazu zählen insbesondere Sach-, Personen-, Vermögens- und Folgeschäden, Datenverlust, Fehlalarme, ausbleibende oder verspätete Alarme sowie Schäden an Geräten (z. B. Basisstation und Melder). Die Haftung ist ausgeschlossen, soweit dies gesetzlich zulässig ist. Eine Haftung für Vorsatz, für die Verletzung von Leben, Körper oder Gesundheit und in anderen Fällen, in denen das Gesetz eine Haftung zwingend vorschreibt, bleibt unberührt.
3. **Nutzung auf eigenes Risiko.** Du bist selbst dafür verantwortlich, die Skripte zu prüfen und zu testen, bevor du sie einsetzt.
4. **Sicherheitshinweis.** Rauchmelder sind sicherheitsrelevant. Diese Skripte sind **kein Ersatz** für die offizielle X-Sense-App oder -Funktion und **kein Ersatz für zuverlässigen Brandschutz**. Verlasse dich nicht darauf, dass Meldungen oder Befehle über ioBroker zuverlässig ankommen, und prüfe deine Melder regelmäßig von Hand. Nutze die Steuerung nicht, um Alarme dauerhaft zu unterdrücken (Stummschalten, Alarmgrenzen verändern). Der Feueralarm-Test löst echte, laute Alarme aus.
5. **Inoffiziell.** Dies ist ein Community-Projekt und steht **in keiner Verbindung zu X-Sense**. Ein Firmware-Update kann die Funktion jederzeit stören. Prüfe selbst, ob die Nutzung Auswirkungen auf Garantie oder Support deiner Geräte haben kann.
6. **Marken.** „X-Sense“ und andere genannte Namen sind Marken ihrer jeweiligen Inhaber und werden nur zur Beschreibung der Kompatibilität genannt.

Zusätzlich gelten die Haftungs- und Gewährleistungsausschlüsse der MIT-Lizenz (siehe unten).

## Lizenz

MIT, siehe [LICENSE](LICENSE).
