// A real bicycle as the controller: smart trainers and power meters over Bluetooth (Chrome and Edge, on phones and computers).
// The rider's own watts drive the cow, and a smart trainer gets harder uphill. Nothing leaves the device.
const FTMS = 0x1826, BIKE_DATA = 0x2AD2, CONTROL = 0x2AD9, POWER = 0x1818, POWER_DATA = 0x2A63, HEART = 0x180D, HEART_DATA = 0x2A37;
/** Indoor Bike Data: which numbers are there is told by the flags in front */
export function readBike(d) { const f = d.getUint16(0, true); let o = 2; const out = {}; if (!(f & 1)) { out.speed = d.getUint16(o, true) / 100; o += 2; } if (f & 2) o += 2; if (f & 4) { out.cadence = d.getUint16(o, true) / 2; o += 2; } if (f & 8) o += 2; if (f & 16) o += 3; if (f & 32) o += 2; if (f & 64) { out.watts = d.getInt16(o, true); o += 2; } if (f & 128) o += 2; if (f & 256) o += 5; if (f & 512) { out.heart = d.getUint8(o); } return out; }
export const readPower = d => ({ watts: d.getInt16(2, true) });
export const readHeart = d => ({ heart: d.getUint8(0) & 1 ? d.getUint16(1, true) : d.getUint8(1) });
/** Set Indoor Bike Simulation: no wind, the slope in hundredths of a percent, rolling and air drag */
export function slopeMessage(slope) { const b = new DataView(new ArrayBuffer(7)); b.setUint8(0, 0x11); b.setInt16(1, 0, true); b.setInt16(3, Math.round(Math.max(-.12, Math.min(.18, slope)) * 10000), true); b.setUint8(5, 50); b.setUint8(6, 51); return b.buffer; }

export class Trainer {
  static able = () => typeof navigator !== 'undefined' && !!navigator.bluetooth;
  constructor(told) { this.told = told; this.on = false; this.watts = 0; this.cadence = null; this.heart = null; this.at = -1e9; this.sent = 0; this.last = 0; }
  take(o) { if (o.watts !== undefined) { this.watts = Math.max(0, o.watts); this.at = performance.now(); } if (o.cadence !== undefined) this.cadence = o.cadence; if (o.heart) this.heart = o.heart; }
  async listen(server, service, char, read) { try { const c = await (await server.getPrimaryService(service)).getCharacteristic(char); c.addEventListener('characteristicvaluechanged', e => this.take(read(e.target.value))); await c.startNotifications(); return true; } catch { return false; } }
  async connect() {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [FTMS] }, { services: [POWER] }], optionalServices: [FTMS, POWER, HEART] }); this.dev = dev; this.name = dev.name || 'Trainer'; dev.addEventListener('gattserverdisconnected', () => { this.on = false; this.control = null; this.told?.('lost'); }); const g = await dev.gatt.connect();
    const a = await this.listen(g, FTMS, BIKE_DATA, readBike), b = a || await this.listen(g, POWER, POWER_DATA, readPower); if (!b) { dev.gatt.disconnect(); throw Error('no power data'); } await this.listen(g, HEART, HEART_DATA, readHeart);
    if (a) try { const c = await (await g.getPrimaryService(FTMS)).getCharacteristic(CONTROL); await c.startNotifications(); await c.writeValue(new Uint8Array([0])); await c.writeValue(new Uint8Array([7])); this.control = c; } catch { this.control = null; } this.on = true; this.told?.('on'); return this;
  }
  drop() { this.on = false; try { this.dev?.gatt.disconnect(); } catch { /* gone already */ } }
  /** watts now; a trainer that has gone quiet counts as not pedalling */
  get power() { return this.on && performance.now() - this.at < 4000 ? this.watts : 0; }
  /** tell a smart trainer how steep it is, at most once a second and one message at a time */
  slope(x) { const n = performance.now(); if (!this.control || this.busy || n - this.sent < 1000 || Math.abs(x - this.last) < .002) return; this.sent = n; this.last = x; this.busy = true; this.control.writeValue(slopeMessage(x)).catch(() => { }).finally(() => this.busy = false); }
}
/** a game controller, if one is plugged in: stick, triggers, buttons */
let was = 0; export function pad() { const g = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.connected && p.axes.length > 1); if (!g) return null; const b = i => g.buttons[i]?.value || 0, x = Math.abs(g.axes[0]) > .12 ? g.axes[0] : 0, press = (b(0) > .5 ? 1 : 0) | (b(3) > .5 ? 2 : 0) | (b(4) > .5 ? 4 : 0) | (b(5) > .5 ? 8 : 0) | (b(9) > .5 ? 16 : 0), hit = press & ~was; was = press; return { steer: -x, pedal: b(7), brake: b(6), bell: hit & 1, auto: hit & 2, down: hit & 4, up: hit & 8, menu: hit & 16 }; }
