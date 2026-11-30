// Auto simulata (DATI FINTI) per provare l'app senza adattatore.
// Si comporta come un ELM327 collegato a un'auto diesel con rete CAN 11 bit.
import { hex2 } from './elm.js';

const asc = s => [...s].map(c => c.charCodeAt(0));
const t0 = Date.now();
const noise = (v, n) => v + (Math.random() * 2 - 1) * n;

function bitmask(pids, base) {
  const b = [0, 0, 0, 0];
  for (const p of pids) if (p > base && p <= base + 32) { const i = p - base - 1; b[i >> 3] |= 0x80 >> (i & 7); }
  if (pids.some(p => p > base + 32)) b[3] |= 1;
  return b;
}

function engineVal(pid) {
  const up = Math.floor((Date.now() - t0) / 1000) + 600;
  const rpm = Math.round(noise(820, 15) * 4);
  const maf = Math.round(noise(9.5, 0.4) * 100);
  const v = Math.round(noise(14.2, 0.05) * 1000);
  const map = {
    0x04: [56], 0x05: [Math.round(noise(128, 1))], 0x0b: [105], 0x0c: [rpm >> 8, rpm & 255], 0x0d: [0], 0x0f: [58],
    0x10: [maf >> 8, maf & 255], 0x11: [30], 0x1c: [6], 0x1f: [up >> 8, up & 255], 0x21: [0, 0], 0x23: [11, 184],
    0x2c: [40], 0x2d: [128], 0x2f: [117], 0x30: [12], 0x31: [0x02, 0x1c], 0x33: [101], 0x42: [v >> 8, v & 255],
    0x45: [0], 0x46: [52], 0x49: [38], 0x4a: [19], 0x4d: [0, 0], 0x4e: [0x01, 0x2c], 0x51: [4], 0x5c: [Math.round(noise(122, 1))],
    0x01: [0x01, 0x0f, 0xe9, 0x40],
  };
  return map[pid];
}

const ECUS = {
  0x7e0: {
    pids: [0x01, 0x04, 0x05, 0x0b, 0x0c, 0x0d, 0x0f, 0x10, 0x11, 0x1c, 0x1f, 0x21, 0x23, 0x2c, 0x2d, 0x2f, 0x30, 0x31, 0x33, 0x42, 0x45, 0x46, 0x49, 0x4a, 0x4d, 0x4e, 0x51, 0x5c],
    ffPids: [0x04, 0x05, 0x0b, 0x0c, 0x0d, 0x0f, 0x10, 0x42],
    val: engineVal, d03: [0x24, 0x63], d07: [0x04, 0x01], d0a: [], ff: [0x24, 0x63],
    vin: 'SIMULAZIONE000001', name: 'ECM-EngineControl',
    uds: { dids: { F113: 'DEMO-12A650-AA', F188: 'DEMO-14C204-AB' }, dtcs: [[0x24, 0x63, 0x00, 0x2f], [0x04, 0x01, 0x00, 0x24]] },
  },
  0x7e1: {
    pids: [0x01, 0x0d], val: p => ({ 0x0d: [0], 0x01: [0, 0, 0, 0] })[p], d03: [], d07: [], d0a: [], name: 'TCM-TransmissionCtl',
    uds: { dids: { F113: 'DEMO-7J104-AA' }, dtcs: [] },
  },
  // U3003:16 (tensione batteria bassa) – solo in passato
  0x760: { uds: { dids: { F113: 'DEMO-2C405-AC', F188: 'DEMO-14C036-AA' }, dtcs: [[0xf0, 0x03, 0x16, 0x28]] } },
  // U3000:49 (guasto interno) – attivo ora
  0x706: { uds: { dids: { F113: 'DEMO-19H406-AE' }, dtcs: [[0xf0, 0x00, 0x49, 0x09]] } },
  0x726: { uds: { dids: { F113: 'DEMO-14A073-AD' }, dtcs: [] } },
  0x720: { uds: { dids: { F113: 'DEMO-10849-AA' }, dtcs: [] } },
  0x737: { uds: { dids: { F113: 'DEMO-14B321-AB' }, dtcs: [] } },
  0x730: { uds: { dids: { F113: 'DEMO-14D003-AA' }, dtcs: [] } },
  0x716: { uds: { dids: { F113: 'DEMO-14F642-AA' }, dtcs: [] } },
  0x7d0: { uds: { dids: { F113: 'DEMO-14G371-AB' }, dtcs: [] } },
};
function isotp(rx, d) {
  const h = rx.toString(16).toUpperCase();
  const f = b => h + ' ' + b.concat(Array(8).fill(0xaa)).slice(0, 8).map(hex2).join(' ');
  if (d.length <= 7) return [f([d.length, ...d])];
  const out = [f([0x10 | (d.length >> 8), d.length & 255, ...d.slice(0, 6)])];
  let sn = 1;
  for (let i = 6; i < d.length; i += 7) out.push(f([0x20 | (sn++ & 15), ...d.slice(i, i + 7)]));
  return out;
}

function respond(ecu, d, broadcast) {
  const sid = d[0];
  if (sid === 0x01 && ecu.pids) {
    const pid = d[1];
    if (pid % 0x20 === 0) return [0x41, pid, ...bitmask(ecu.pids, pid)];
    const v = ecu.pids.includes(pid) && ecu.val(pid);
    return v ? [0x41, pid, ...v] : null;
  }
  if (sid === 0x02 && ecu.ffPids) {
    const pid = d[1];
    if (pid % 0x20 === 0) return [0x42, pid, 0, ...bitmask(ecu.ffPids, pid)];
    if (pid === 0x02) return [0x42, 2, 0, ...ecu.ff];
    return ecu.ffPids.includes(pid) ? [0x42, pid, 0, ...ecu.val(pid)] : null;
  }
  if (sid === 0x03 && ecu.d03) return [0x43, ecu.d03.length / 2, ...ecu.d03];
  if (sid === 0x07 && ecu.d07) return [0x47, ecu.d07.length / 2, ...ecu.d07];
  if (sid === 0x0a && ecu.d0a) return [0x4a, ecu.d0a.length / 2, ...ecu.d0a];
  if (sid === 0x09) {
    if (d[1] === 0x02 && ecu.vin) return [0x49, 2, 1, ...asc(ecu.vin)];
    if (d[1] === 0x0a && ecu.name) return [0x49, 0x0a, 1, ...asc(ecu.name.padEnd(20, '\0'))];
    if (d[1] === 0x04 && ecu.name) return [0x49, 0x04, 1, ...asc(('CAL-' + ecu.name.slice(0, 8)).padEnd(16, '\0'))];
    return null;
  }
  if (broadcast || !ecu.uds) return null;
  if (sid === 0x3e) return [0x7e, 0x00];
  if (sid === 0x22) {
    const did = hex2(d[1]) + hex2(d[2]);
    const v = ecu.uds.dids[did];
    return v ? [0x62, d[1], d[2], ...asc(v)] : [0x7f, 0x22, 0x31];
  }
  if (sid === 0x19 && d[1] === 0x02) return [0x59, 0x02, 0xff, ...ecu.uds.dtcs.flat()];
  return [0x7f, sid, 0x11];
}

export class SimTransport {
  constructor() {
    this.name = 'Auto demo (dati finti)';
    this.onData = null;
    this.hdr = '7DF'; this.cra = null; this.proto = 0; this.auto = true;
    this.cranking = 0;
  }
  async connect() { await new Promise(r => setTimeout(r, 300)); }
  async disconnect() {}

  async write(text) {
    for (const cmd of text.split('\r').filter(Boolean)) {
      const out = this.handle(cmd.trim());
      setTimeout(() => this.onData && this.onData(out + '\r\r>'), 25 + Math.random() * 35);
    }
  }

  handle(cmd) {
    const c = cmd.toUpperCase().replace(/\s+/g, '');
    if (c.startsWith('AT')) return this.at(c.slice(2));
    if (this.proto === 0) this.proto = 6;
    if (this.proto !== 6) return 'NO DATA';
    const d = c.match(/../g).map(x => parseInt(x, 16));
    const broadcast = this.hdr === '7DF';
    const targets = broadcast ? [0x7e0, 0x7e1] : [parseInt(this.hdr, 16)];
    const lines = [];
    for (const t of targets) {
      const ecu = ECUS[t];
      if (!ecu) continue;
      if (this.cra && parseInt(this.cra, 16) !== t + 8) continue;
      const r = respond(ecu, d, broadcast);
      if (r) lines.push(...isotp(t + 8, r));
    }
    return lines.length ? lines.join('\r') : 'NO DATA';
  }

  at(a) {
    if (a === 'Z') { this.hdr = '7DF'; this.cra = null; this.proto = 0; this.auto = true; return 'ELM327 v1.5 (demo)'; }
    if (a === 'I') return 'ELM327 v1.5 (demo)';
    if (a === 'RV') {
      // ogni tanto simula un avviamento (calo di tensione)
      const v = this.cranking > 0 ? noise(10.4, 0.4) : noise(14.2, 0.05);
      if (this.cranking > 0) this.cranking--;
      else if (Math.random() < 0.03) this.cranking = 6;
      return v.toFixed(1) + 'V';
    }
    if (a === 'DPN') return this.proto === 0 ? '0' : (this.auto ? 'A' : '') + this.proto.toString(16).toUpperCase();
    if (a === 'DP') return this.proto === 6 ? 'AUTO, ISO 15765-4 (CAN 11/500)' : this.proto === 7 ? 'ISO 15765-4 (CAN 29/500)' : 'AUTO';
    if (a.startsWith('SP')) { const p = a.slice(2); this.auto = p === '0' || p.startsWith('A'); this.proto = p === '0' ? 0 : parseInt(p.replace(/^A/, ''), 16); return 'OK'; }
    if (a.startsWith('SH')) { this.hdr = a.slice(2); return 'OK'; }
    if (a.startsWith('CRA')) { this.cra = a.slice(3) || null; return 'OK'; }
    if (a === 'AR') { this.cra = null; return 'OK'; }
    return 'OK';
  }
}
