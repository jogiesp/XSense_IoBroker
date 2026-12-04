/**
 * XSenseIoBroker - Script 1: Data
 * Converts the MQTT data of the X-Sense base station (SBS50, firmware 1.8.7+,
 * Home Assistant format) into readable ioBroker states.
 *
 * Type: JavaScript (not Blockly, not TypeScript)
 * Result: states under BASE (default: 0_userdata.0.xsense)
 */

// ===================== SETTINGS (adjust if needed) =====================

// Name of your MQTT adapter instance (server mode)
const MQTT_INSTANCE = 'mqtt.0';

// MQTT topic prefixes used by the base station
const XSENSE_TOPIC = 'xsense';
const HA_TOPIC = 'homeassistant';

// Where the readable states are created
const BASE = '0_userdata.0.xsense';

// Optional: your own names for devices. The key is the 8-digit device number.
// Example: { '00000002': 'livingroom', '00000004': 'cellar' }
// Use the SAME names in XSenseControl.js.
const NAMES = {};

// =======================================================================

const KINDS = {
    battery:    { id: 'batterie_schwach', on: 'Low' },       // battery low
    lifeend:    { id: 'lebensende',       on: 'EOL' },       // end of life
    muted:      { id: 'stumm',            on: 'Muted' },     // muted
    online:     { id: 'online',            on: 'Online' },   // reachable
    smokealarm: { id: 'rauchalarm',        on: 'Detected' }, // smoke alarm
    smokefault: { id: 'rauchfehler',       on: 'Fault' }     // smoke detector fault
};

const esc = s => s.replace(/\./g, '\\.');
const XS_PREFIX = MQTT_INSTANCE + '.' + XSENSE_TOPIC;
const HA_PREFIX = MQTT_INSTANCE + '.' + HA_TOPIC + '.binary_sensor';

const created = new Set();

async function put(rel, val, type, role, unit) {
    const full = BASE + '.' + rel;
    if (!created.has(full)) {
        if (!existsState(full)) {
            const common = { name: rel, type: type, role: role, read: true, write: false };
            if (unit) common.unit = unit;
            await createStateAsync(full, val, false, common);
        }
        created.add(full);
    }
    setState(full, val, true);
}

function parse(val) {
    if (typeof val !== 'string') return val;
    try { return JSON.parse(val); } catch (e) { return null; }
}

async function handle(id, val) {
    try {
        let m;

        // Base station
        if (/\.sbs50\.[^.]+\.availability$/.test(id)) {
            await put('basis.online', val === 'online', 'boolean', 'indicator.reachable');
        } else if (/\.sbs50\.[^.]+\.network\.state$/.test(id)) {
            const j = parse(val); if (!j) return;
            await put('basis.ip', String(j.ip_address), 'string', 'text');
            await put('basis.wlan_ssid', String(j.wifi_ssid), 'string', 'text');
            await put('basis.wlan_rssi', Number(j.wifi_rssi), 'number', 'value', 'dBm');
        } else if (/\.sbs50\.[^.]+\.security_mode\.state$/.test(id)) {
            await put('basis.sicherheitsmodus', String(val), 'string', 'text');
        } else if (/\.sbs50\.[^.]+\.fire_drill\.state$/.test(id)) {
            const j = parse(val); if (!j) return;
            await put('basis.feueralarm_test', j.state === 'ON', 'boolean', 'indicator');
            await put('basis.feueralarm_ton', String(j.tone), 'string', 'text');
        }

        // Temperature / humidity sensor
        else if ((m = id.match(/\.sbs50\.[^.]+_(\d{8})\.state$/))) {
            const j = parse(val); if (!j) return;
            const n = NAMES[m[1]] || ('thermo_' + m[1]);
            await put(n + '.temperatur', Number(j.temperature), 'number', 'value.temperature', '°C');
            await put(n + '.feuchte', Number(j.humidity), 'number', 'value.humidity', '%');
            await put(n + '.batterie_schwach', !!j.batteryLow, 'boolean', 'indicator.lowbat');
            await put(n + '.online', !!j.online, 'boolean', 'indicator.reachable');
            await put(n + '.alarm_aktiv', !!j.alarmEnabled, 'boolean', 'indicator');
            await put(n + '.temp_min', Number(j.temperatureMin), 'number', 'value', '°C');
            await put(n + '.temp_max', Number(j.temperatureMax), 'number', 'value', '°C');
            await put(n + '.feuchte_min', Number(j.humidityMin), 'number', 'value', '%');
            await put(n + '.feuchte_max', Number(j.humidityMax), 'number', 'value', '%');
        }

        // Smoke detectors
        else if ((m = id.match(/\.binary_sensor\.[^.]+_(\d{8})\.[^.]+_(battery|lifeend|muted|online|smokealarm|smokefault)\.state$/))) {
            const j = parse(val); if (!j) return;
            const n = NAMES[m[1]] || ('melder_' + m[1]);
            const k = KINDS[m[2]];
            await put(n + '.' + k.id, j.status === k.on, 'boolean',
                m[2] === 'smokealarm' ? 'sensor.alarm.fire' : 'indicator');
        }
    } catch (e) {
        log('XSense data error at ' + id + ': ' + e, 'warn');
    }
}

// Live updates
on({ id: new RegExp('^(' + esc(XS_PREFIX) + '|' + esc(HA_PREFIX) + ')\\.'), change: 'any' }, obj => {
    handle(obj.id, obj.state.val);
});

// Read all existing values once at start
$('state[id=' + XS_PREFIX + '.*]').each(id => { const s = getState(id); if (s) handle(id, s.val); });
$('state[id=' + HA_PREFIX + '.*]').each(id => { const s = getState(id); if (s) handle(id, s.val); });
