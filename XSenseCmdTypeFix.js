/**
 * XSenseIoBroker - Optional: cmd type fix
 * Only needed if the log shows warnings like:
 *   "You are assigning a string to the state ...cmd which expects a number"
 * Sets the type of the cmd states of the base station to "string".
 * Run it once, afterwards it can stay disabled.
 */

const MQTT_INSTANCE = 'mqtt.0';
const XSENSE_TOPIC = 'xsense';

$('state[id=' + MQTT_INSTANCE + '.' + XSENSE_TOPIC + '.sbs50.*.cmd]').each(id => {
    extendObject(id, { common: { type: 'string' } }, err => {
        if (err) log('XSense cmd type fix error at ' + id + ': ' + err, 'warn');
    });
});
