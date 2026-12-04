**English** | [Deutsch](README.de.md)

# XSenseIoBroker

Convert the MQTT data of the **X-Sense base station (SBS50, firmware 1.8.7+)** into readable ioBroker states and control your devices from ioBroker.

Since a recent firmware the base station can send MQTT, but only in **Home Assistant format**: most values arrive as JSON text inside a single state, which ioBroker cannot use directly. Two small JavaScript scripts solve this:

| Script | Purpose |
|---|---|
| `scripts/XSenseData.js` | Reads the MQTT data and creates clean states (numbers, true/false) |
| `scripts/XSenseControl.js` | Sends commands (mute, self test, alarm limits, fire drill) to the base station |
| `scripts/XSenseCmdTypeFix.js` | Optional, only if the log shows a type warning for `cmd` states |

## Requirements

- X-Sense base station **SBS50**, firmware **1.8.7 or newer**, with MQTT enabled (Home Assistant mode)
- ioBroker with the **MQTT adapter in server mode** (the base station connects to it)
- ioBroker **JavaScript adapter** (tested with 8.3.15)

## Installation

1. In the X-Sense app, enter the address and port of your ioBroker MQTT adapter in the MQTT settings of the base station (plus user/password if you set them in the adapter).
2. In ioBroker, open the MQTT adapter objects and check that `mqtt.0.xsense.*` and `mqtt.0.homeassistant.*` appear.
3. In ioBroker go to **Scripts** and create a **new JavaScript** script (not Blockly), paste the content of `scripts/XSenseData.js` and start it.
4. Create a **second, separate** JavaScript script, paste `scripts/XSenseControl.js`, set `STATION` (and the device numbers) at the top and start it.

The states appear under `0_userdata.0.xsense` (data) and `0_userdata.0.xsense.steuerung` (control). If you do not see them, reload the object tree (F5).

> Do **not** paste both scripts into the same script. They must be two separate scripts.

## Settings

All settings are at the top of each script.

| Setting | Meaning | Default |
|---|---|---|
| `MQTT_INSTANCE` | Name of your MQTT adapter instance | `mqtt.0` |
| `XSENSE_TOPIC` / `HA_TOPIC` | Topic prefixes of the base station | `xsense` / `homeassistant` |
| `BASE` | Target for the readable states | `0_userdata.0.xsense` |
| `STATION` | Serial of your base station (control script only, **required**) | `SBS50XXXXXXXXXX` |
| `SMOKE_IDS` / `THERMO_IDS` | 8-digit device numbers (control script only) | example values |
| `NAMES` | Optional own names, e.g. `{ '00000002': 'livingroom' }` (same in both scripts) | empty |

You find `STATION` and the device numbers in the MQTT objects: `mqtt.0.xsense.sbs50.<STATION>.device.<number>.cmd`.

## States

The state names are German (historical reasons), the meaning is listed here.

**Smoke detectors** (`melder_<number>`):

| State | Meaning |
|---|---|
| `rauchalarm` | Smoke alarm active |
| `rauchfehler` | Smoke detector fault |
| `batterie_schwach` | Battery low |
| `lebensende` | End of life reached |
| `stumm` | Alarm muted |
| `online` | Device reachable |

**Temperature / humidity sensor** (`thermo_<number>`):

| State | Meaning |
|---|---|
| `temperatur`, `feuchte` | Current temperature (°C) and humidity (%) |
| `temp_min`, `temp_max`, `feuchte_min`, `feuchte_max` | Alarm limits |
| `alarm_aktiv` | Limit alarm enabled |
| `batterie_schwach`, `online` | Battery low, device reachable |

**Base station** (`basis`): `online`, `ip`, `wlan_ssid`, `wlan_rssi`, `sicherheitsmodus` (security mode), `feueralarm_test` (fire drill running), `feueralarm_ton`.

## Control

Under `0_userdata.0.xsense.steuerung`:

- **Buttons** (`stumm`, `selbsttest`): set to `true`, the command is sent and the button resets itself.
- **Thermo sensor**: `alarm_aktiv`, `lautstaerke` (alarm volume 0 to 100), `temp_min`, `temp_max`, `feuchte_min`, `feuchte_max`. The values follow the real device values.
- **Base station**: `feueralarm` (start/stop fire drill), `feueralarm_ton` (`smoke` or `co`), `feueralarm_dauer` (duration in seconds).

> **Warning:** The fire drill is a real, loud test alarm on **all** detectors. Warn everyone in the house first.

## Troubleshooting

- **States do not update / only some values change:** Make sure each script is in its own script. Pasting the control script over the data script is a common mistake.
- **Commands are sent twice:** Same cause, two scripts with the control code are running.
- **Warning "assigning a string to a state which expects a number" for `cmd`:** Run `scripts/XSenseCmdTypeFix.js` once.
- **Nothing happens:** Check the script log. The control script logs every command (`XSense send to ...`).

## Disclaimer

**Please read before use.**

1. **No warranty.** This software is provided free of charge and "as is", without warranty of any kind, express or implied, including but not limited to accuracy, reliability, availability or fitness for a particular purpose.
2. **No liability.** The author and all contributors accept **no liability** for any damage of any kind arising directly or indirectly from the use, malfunction or unavailability of this software. This includes in particular damage to property, persons or finances, consequential damage, data loss, false alarms, missed or delayed alarms, and damage to devices (e.g. base station and detectors). Liability is excluded to the extent permitted by law. Liability for intent, for injury to life, body or health, and in all other cases where liability cannot be excluded by law remains unaffected.
3. **Use at your own risk.** You are responsible for reviewing and testing the scripts before you rely on them.
4. **Safety notice.** Smoke detectors are safety-critical. These scripts are **not a replacement** for the official X-Sense app or functions and **not a replacement for reliable fire protection**. Do not rely on messages or commands arriving reliably through ioBroker, and test your detectors by hand regularly. Do not use the control features to permanently suppress alarms (muting, changing alarm limits). The fire drill triggers real, loud alarms.
5. **Unofficial.** This is a community project and is **not affiliated with or endorsed by X-Sense**. A firmware update can break it at any time. Check for yourself whether using it may affect the warranty or support of your devices.
6. **Trademarks.** "X-Sense" and other names mentioned are trademarks of their respective owners and are used for describing compatibility only.

The warranty and liability disclaimers of the MIT license (see below) apply in addition.

## License

MIT, see [LICENSE](LICENSE).
