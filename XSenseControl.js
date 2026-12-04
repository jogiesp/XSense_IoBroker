/**
 * XSenseIoBroker - Script 2: Control
 * Sends commands to the X-Sense base station (SBS50, firmware 1.8.7+)
 * by writing JSON to the "cmd" topics via the ioBroker MQTT adapter.
 *
 * Type: JavaScript (not Blockly, not TypeScript)
 * Result: control states under CONTROL (default: 0_userdata.0.xsense.steuerung)
 *
 * IMPORTANT: This must be a SEPARATE script from XSenseData.js.
 */

// ===================== SETTINGS (you MUST adjust STATION) =====================

// Name of your MQTT adapter instance (server mode)
const MQTT_INSTANCE = 'mqtt.0';

// MQTT topic prefix used by the base station
const XSENSE_TOPIC = 'xsense';

// Serial of your base station, as it appears in the MQTT objects:
// mqtt.0.xsense.sbs50.<STATION>.device.<id>.cmd
const STATION = 'SBS50XXXXXXXXXX';

// 8-digit device numbers of your devices (see mqtt.0.xsense.sbs50.<STATION>.device.*)
const SMOKE_IDS = ['00000002', '00000003', '00000005'];   // smoke detectors
const THERMO_IDS = ['00000004'];                           // temperature/humidity sensors

// Where the control states are created
const CONTROL = '0_userdata.0.xsense.steuerung';

// Optional: own names, same as in XSenseData.js
const NAMES = {};

// ==============================================================================

if (/X{4,}/.test(STATION)) {
    log('XSense control: please set STATION at the top of the script first.', 'error');
} else {
    main();
}

function main() {
    const CMD_BASE = MQTT_INSTANCE + '.' + XSENSE_TOPIC + '.sbs50.' + STATION;

    function send(topicId, cmd, params) {
        const payload = JSON.stringify({ requestId: 'iob-' + Date.now(), cmd: cmd, params: params });
        log('XSense send to ' + topicId + ': ' + payload);
        setState(topicId, payload, false);
    }

    const defs = [];
    function add(rel, common, init, fn) {
        defs.push({
            rel: rel,
            init: init,
            fn: fn,
            common: Object.assign({ name: rel, read: true, write: true }, common)
        });
    }

    // Smoke detectors: mute + self test
    SMOKE_IDS.forEach(id => {
        const n = NAMES[id] || ('melder_' + id);
        const cmd = CMD_BASE + '.device.' + id + '.cmd';
        add(n + '.stumm', { type: 'boolean', role: 'button' }, false, () => send(cmd, 'mute', {}));
        add(n + '.selbsttest', { type: 'boolean', role: 'button' }, false, () => send(cmd, 'self_test', {}));
    });

    // Temperature / humidity sensors
    const thermoNames = {};
    THERMO_IDS.forEach(id => {
        const n = NAMES[id] || ('thermo_' + id);
        thermoNames[id] = n;
        const tcmd = CMD_BASE + '.device.' + id + '.cmd';
        add(n + '.selbsttest', { type: 'boolean', role: 'button' }, false, () => send(tcmd, 'self_test', {}));
        add(n + '.alarm_aktiv', { type: 'boolean', role: 'switch' }, false,
            v => send(tcmd, 'set_temp_alarm', { enabled: !!v }));
        add(n + '.lautstaerke', {
            type: 'number', role: 'level',
            states: { '0': '0', '5': '5', '25': '25', '50': '50', '75': '75', '100': '100' }
        }, 50, v => send(tcmd, 'set_temp_alarm_volume', { volume: String(v) }));
        add(n + '.temp_min', { type: 'number', role: 'value', unit: '°C' }, 0,
            v => send(tcmd, 'set_temp_config', { field: 'temperatureMin', value: Number(v) }));
        add(n + '.temp_max', { type: 'number', role: 'value', unit: '°C' }, 0,
            v => send(tcmd, 'set_temp_config', { field: 'temperatureMax', value: Number(v) }));
        add(n + '.feuchte_min', { type: 'number', role: 'value', unit: '%' }, 0,
            v => send(tcmd, 'set_temp_config', { field: 'humidityMin', value: Number(v) }));
        add(n + '.feuchte_max', { type: 'number', role: 'value', unit: '%' }, 0,
            v => send(tcmd, 'set_temp_config', { field: 'humidityMax', value: Number(v) }));
    });

    // Base station: fire drill (LOUD, sounds on all detectors!)
    const scmd = CMD_BASE + '.station.cmd';
    add('basis.feueralarm_ton', { type: 'string', role: 'text', states: { smoke: 'smoke', co: 'co' } }, 'smoke', () => {});
    add('basis.feueralarm_dauer', {
        type: 'number', role: 'level',
        states: { '30': '30 sec', '60': '60 sec', '90': '90 sec', '120': '2 min', '300': '5 min' }
    }, 30, v => send(scmd, 'fire_drill_duration', { durationS: Number(v) }));
    add('basis.feueralarm', { type: 'boolean', role: 'switch' }, false, v => {
        if (v) {
            const ton = getState(CONTROL + '.basis.feueralarm_ton').val || 'smoke';
            send(scmd, 'fire_drill', { action: 'start', alarmType: ton });
        } else {
            send(scmd, 'fire_drill', { action: 'stop' });
        }
    });

    const byRel = {};
    defs.forEach(d => { byRel[d.rel] = d; });

    function parse(val) {
        if (typeof val !== 'string') return val;
        try { return JSON.parse(val); } catch (e) { return null; }
    }

    function mirror(rel, val) {
        const id = CONTROL + '.' + rel;
        if (existsState(id) && val !== undefined && val !== null) setState(id, val, true);
    }

    function mirrorThermo(n, val) {
        const j = parse(val); if (!j) return;
        mirror(n + '.alarm_aktiv', !!j.alarmEnabled);
        mirror(n + '.lautstaerke', Number(j.alarmVolume));
        mirror(n + '.temp_min', Number(j.temperatureMin));
        mirror(n + '.temp_max', Number(j.temperatureMax));
        mirror(n + '.feuchte_min', Number(j.humidityMin));
        mirror(n + '.feuchte_max', Number(j.humidityMax));
    }

    function mirrorFireDrill(val) {
        const j = parse(val); if (!j) return;
        mirror('basis.feueralarm', j.state === 'ON');
        if (j.tone) mirror('basis.feueralarm_ton', String(j.tone));
    }

    const DUR = { '30 sec': 30, '60 sec': 60, '90 sec': 90, '2 min': 120, '5 min': 300 };

    (async () => {
        // Create control states
        for (const d of defs) {
            const full = CONTROL + '.' + d.rel;
            if (!existsState(full)) await createStateAsync(full, d.init, false, d.common);
        }

        // Execute a command when you change a control state
        const re = new RegExp('^' + CONTROL.replace(/\./g, '\\.') + '\\.');
        on({ id: re, ack: false, change: 'any' }, obj => {
            const rel = obj.id.substring(CONTROL.length + 1);
            const d = byRel[rel];
            if (!d) return;
            try {
                if (d.common.role === 'button') {
                    if (!obj.state.val) return;
                    d.fn(true);
                    setState(obj.id, false, true);
                } else {
                    d.fn(obj.state.val);
                    setState(obj.id, obj.state.val, true);
                }
            } catch (e) {
                log('XSense control error at ' + rel + ': ' + e, 'warn');
            }
        });

        // Keep the control states in sync with the real device values
        THERMO_IDS.forEach(id => {
            const n = thermoNames[id];
            const thermoId = CMD_BASE + '_' + id + '.state';
            on({ id: thermoId, change: 'any' }, obj => mirrorThermo(n, obj.state.val));
            const s = getState(thermoId); if (s) mirrorThermo(n, s.val);
        });
        on({ id: CMD_BASE + '.fire_drill.state', change: 'any' }, obj => mirrorFireDrill(obj.state.val));
        on({ id: CMD_BASE + '.fire_drill.duration.state', change: 'any' }, obj => {
            mirror('basis.feueralarm_dauer', DUR[obj.state.val]);
        });
        const s2 = getState(CMD_BASE + '.fire_drill.state'); if (s2) mirrorFireDrill(s2.val);
        const s3 = getState(CMD_BASE + '.fire_drill.duration.state'); if (s3) mirror('basis.feueralarm_dauer', DUR[s3.val]);

        log('XSense control ready: ' + CONTROL);
    })();
}
