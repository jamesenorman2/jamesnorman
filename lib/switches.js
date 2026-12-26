// The on/off switches for the agent processes, set on the admin page and kept with the other Stick men settings
// (jn_site_settings, key "stickmen", field "switches"). A switch is only ever off when it has been set to false.
import { db } from './db.js';

export async function switchedOff(key) {
  try {
    const [row] = await db('jn_site_settings?key=eq.stickmen&select=value', undefined, 6000);
    return !!(row && row.value && row.value.switches && row.value.switches[key] === false);
  } catch (e) { return false; }                     // if the switches can't be read, carry on as normal
}
