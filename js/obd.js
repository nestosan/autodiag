// Logica di diagnosi: OBD-II generico + scansione delle centraline (UDS / KWP2000).
import { parseFrames, hex2, hex3 } from './elm.js';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function dtc2(a, b) {
  return 'PCBU'[a >> 6] + ((a >> 4) & 3) + (a & 15).toString(16).toUpperCase() + hex2(b);
}

const ascii = bytes => bytes.filter(b => b >= 0x20 && b < 0x7f).map(b => String.fromCharCode(b)).join('').trim();

// ---------------- PID modalità 01 ----------------
const pct = a => a * 100 / 255;
const trim = a => (a - 128) * 100 / 128;
const w = (a, b) => a * 256 + b;
const FUEL = { 1: 'benzina', 2: 'metanolo', 3: 'etanolo', 4: 'diesel', 5: 'GPL', 6: 'metano', 7: 'propano', 8: 'elettrico', 9: 'bifuel benzina', 12: 'bifuel GPL', 13: 'bifuel metano', 17: 'ibrido benzina', 19: 'ibrido diesel', 20: 'ibrido elettrico' };
const OBDSTD = { 1: 'OBD-II (USA)', 2: 'OBD (USA)', 3: 'OBD e OBD-II', 4: 'OBD-I', 5: 'nessuno', 6: 'EOBD (Europa)', 7: 'EOBD e OBD-II', 8: 'EOBD e OBD', 9: 'EOBD, OBD e OBD-II', 10: 'JOBD', 13: 'JOBD ed EOBD' };
const FUELSYS = { 1: 'anello aperto (motore freddo)', 2: 'anello chiuso (normale)', 4: 'anello aperto (carico o rilascio)', 8: 'anello aperto (guasto)', 16: 'anello chiuso, sonda guasta' };

// [pid, nome, unità, funzione, decimali]
const DEF = [
  [0x03, 'Stato sistema carburante', '', a => FUELSYS[a] || ('0x' + hex2(a))],
  [0x04, 'Carico motore', '%', pct],
  [0x05, 'Temperatura liquido raffreddamento', '°C', a => a - 40],
  [0x06, 'Correzione breve carburante B1', '%', trim, 1],
  [0x07, 'Correzione lunga carburante B1', '%', trim, 1],
  [0x08, 'Correzione breve carburante B2', '%', trim, 1],
  [0x09, 'Correzione lunga carburante B2', '%', trim, 1],
  [0x0a, 'Pressione carburante', 'kPa', a => a * 3],
  [0x0b, 'Pressione collettore aspirazione', 'kPa', a => a],
  [0x0c, 'Giri motore', 'giri/min', (a, b) => w(a, b) / 4],
  [0x0d, 'Velocità', 'km/h', a => a],
  [0x0e, 'Anticipo accensione', '°', a => a / 2 - 64, 1],
  [0x0f, 'Temperatura aria aspirata', '°C', a => a - 40],
  [0x10, 'Flusso aria (debimetro)', 'g/s', (a, b) => w(a, b) / 100, 1],
  [0x11, 'Posizione farfalla', '%', pct],
  [0x14, 'Sonda lambda B1S1', 'V', a => a / 200, 2],
  [0x15, 'Sonda lambda B1S2', 'V', a => a / 200, 2],
  [0x16, 'Sonda lambda B1S3', 'V', a => a / 200, 2],
  [0x17, 'Sonda lambda B1S4', 'V', a => a / 200, 2],
  [0x18, 'Sonda lambda B2S1', 'V', a => a / 200, 2],
  [0x19, 'Sonda lambda B2S2', 'V', a => a / 200, 2],
  [0x1c, 'Standard OBD', '', a => OBDSTD[a] || a],
  [0x1f, 'Tempo dall\'avviamento', 's', w],
  [0x21, 'Km percorsi con spia motore accesa', 'km', w],
  [0x22, 'Pressione rail (relativa)', 'kPa', (a, b) => w(a, b) * 0.079, 0],
  [0x23, 'Pressione rail gasolio/benzina', 'bar', (a, b) => w(a, b) / 10],
  [0x2c, 'EGR comandata', '%', pct],
  [0x2d, 'Errore EGR', '%', trim, 1],
  [0x2e, 'Spurgo vapori comandato', '%', pct],
  [0x2f, 'Livello carburante', '%', pct],
  [0x30, 'Avviamenti a caldo dalla cancellazione codici', '', a => a],
  [0x31, 'Km dalla cancellazione codici', 'km', w],
  [0x33, 'Pressione atmosferica', 'kPa', a => a],
  [0x3c, 'Temperatura catalizzatore B1S1', '°C', (a, b) => w(a, b) / 10 - 40],
  [0x3d, 'Temperatura catalizzatore B2S1', '°C', (a, b) => w(a, b) / 10 - 40],
  [0x3e, 'Temperatura catalizzatore B1S2', '°C', (a, b) => w(a, b) / 10 - 40],
  [0x42, 'Tensione centralina (batteria)', 'V', (a, b) => w(a, b) / 1000, 2],
  [0x43, 'Carico assoluto', '%', (a, b) => w(a, b) * 100 / 255],
  [0x44, 'Lambda comandata', '', (a, b) => w(a, b) * 2 / 65536, 3],
  [0x45, 'Farfalla relativa', '%', pct],
  [0x46, 'Temperatura esterna', '°C', a => a - 40],
  [0x47, 'Farfalla assoluta B', '%', pct],
  [0x49, 'Pedale acceleratore D', '%', pct],
  [0x4a, 'Pedale acceleratore E', '%', pct],
  [0x4c, 'Attuatore farfalla comandato', '%', pct],
  [0x4d, 'Minuti con spia motore accesa', 'min', w],
  [0x4e, 'Minuti dalla cancellazione codici', 'min', w],
  [0x51, 'Tipo di carburante', '', a => FUEL[a] || a],
  [0x52, 'Percentuale etanolo', '%', pct],
  [0x59, 'Pressione rail (assoluta)', 'kPa', (a, b) => w(a, b) * 10],
  [0x5a, 'Pedale acceleratore relativo', '%', pct],
  [0x5b, 'Batteria ibrida', '%', pct],
  [0x5c, 'Temperatura olio motore', '°C', a => a - 40],
  [0x5e, 'Consumo carburante', 'L/h', (a, b) => w(a, b) / 20, 1],
  [0x61, 'Coppia richiesta dal guidatore', '%', a => a - 125],
  [0x62, 'Coppia effettiva', '%', a => a - 125],
  [0x63, 'Coppia di riferimento', 'Nm', w],
  [0xa6, 'Contachilometri', 'km', (a, b, c, d) => (((a << 24) >>> 0) + (b << 16) + (c << 8) + d) / 10],
];
export const PIDS = {};
for (const [pid, n, u, f, dig] of DEF) PIDS[pid] = { n, u, f, dig: dig || 0 };

// PID che non sono valori (maschere/stati gestiti a parte)
const SKIP = new Set([0x00, 0x20, 0x40, 0x60, 0x80, 0xa0, 0xc0, 0xe0, 0x01, 0x02, 0x12, 0x13, 0x1d, 0x1e, 0x41]);

export function decodePid(pid, d) {
  const def = PIDS[pid];
  const raw = d.map(hex2).join(' ');
  if (!def) return { pid, n: `PID ${hex2(pid)} (non decodificato)`, u: '', value: null, text: raw, raw };
  let v;
  try { v = def.f(d[0], d[1], d[2], d[3], d); } catch (e) { v = null; }
  const text = typeof v === 'number' ? (Math.round(v * 10 ** def.dig) / 10 ** def.dig).toLocaleString('it-IT') : String(v);
  return { pid, n: def.n, u: def.u, value: typeof v === 'number' ? v : null, text, raw };
}

export function decodeReadiness(d) {
  const [A, B, C, D] = d;
  const diesel = !!(B & 8);
  const mons = [];
  [['Mancate accensioni', 0], ['Sistema carburante', 1], ['Componenti', 2]]
    .forEach(([n, i]) => mons.push({ n, av: !!(B & (1 << i)), ok: !(B & (1 << (i + 4))) }));
  const names = diesel
    ? ['Catalizzatore NMHC', 'Catalizzatore NOx / SCR', null, 'Pressione turbo', null, 'Sensore gas di scarico', 'Filtro antiparticolato (DPF)', 'EGR / fasatura variabile']
    : ['Catalizzatore', 'Catalizzatore riscaldato', 'Sistema vapori carburante (EVAP)', 'Aria secondaria', null, 'Sonda lambda', 'Riscaldatore sonda lambda', 'EGR / fasatura variabile'];
  names.forEach((n, i) => { if (n) mons.push({ n, av: !!(C & (1 << i)), ok: !(D & (1 << i)) }); });
  return { mil: !!(A & 0x80), count: A & 0x7f, diesel, mons };
}

// ---------------- Centraline per marca ----------------
export const FORD_MODULES = [
  [0x7e0, 'PCM', 'Centralina motore'],
  [0x7e1, 'TCM', 'Cambio'],
  [0x760, 'ABS', 'ABS / controllo stabilità (spesso anche monitoraggio pneumatici indiretto)'],
  [0x737, 'RCM', 'Airbag'],
  [0x726, 'BCM', 'Centralina carrozzeria (luci, chiusure, gestione batteria)'],
  [0x720, 'IPC', 'Quadro strumenti'],
  [0x730, 'PSCM', 'Servosterzo'],
  [0x706, 'IPMA', 'Telecamera parabrezza (abbaglianti automatici, segnali, corsia)'],
  [0x716, 'GWM', 'Gateway (smista i messaggi tra le reti)'],
  [0x7d0, 'APIM', 'SYNC / infotainment'],
  [0x727, 'ACM', 'Autoradio'],
  [0x733, 'HVAC', 'Climatizzatore'],
  [0x740, 'DDM', 'Porta guidatore'],
  [0x741, 'PDM', 'Porta passeggero'],
  [0x751, 'RTM', 'Ricevitore pressione pneumatici (sensori nelle valvole)'],
  [0x764, 'CCM', 'Radar cruise control adattivo'],
  [0x736, 'PAM', 'Sensori di parcheggio'],
  [0x724, 'SCCM', 'Piantone sterzo e comandi al volante'],
  [0x765, 'OCSM', 'Sensore occupante sedile'],
  [0x734, 'HCM', 'Fari (livellamento / adattivi)'],
  [0x744, 'DSM', 'Memoria sedile'],
].map(([addr, code, name]) => ({ addr, code, name }));

export const GENERIC_29 = { 0x10: ['ENG', 'Centralina motore'], 0x18: ['TCM', 'Cambio'] };

/** Tutti gli indirizzi CAN 11 bit 0x700–0x7E7 (nomi Ford solo se l'auto è Ford) */
export function sweep11(brand) {
  const known = new Map((brand === 'ford' ? FORD_MODULES : FORD_MODULES.filter(m => m.addr >= 0x7e0)).map(m => [m.addr, m]));
  const out = [];
  for (let a = 0x700; a <= 0x7e7; a++) {
    if (a === 0x7df) continue;
    out.push(known.get(a) || { addr: a, code: '?', name: 'Modulo sconosciuto' });
  }
  return out;
}
export function sweep29(onlyCommon) {
  const list = onlyCommon ? [0x10, 0x11, 0x17, 0x18, 0x28, 0x29, 0x30, 0x40, 0x48, 0x58, 0x60, 0x68, 0x70, 0x80, 0xa0, 0xa1, 0xb0, 0xc0]
    : Array.from({ length: 256 }, (_, i) => i).filter(i => i !== 0xf1 && i !== 0x33);
  return list.map(a => ({ addr: a, code: (GENERIC_29[a] || ['?'])[0], name: (GENERIC_29[a] || [null, 'Modulo'])[1] }));
}

const NRC = { 0x10: 'rifiuto generico', 0x11: 'servizio non supportato', 0x12: 'funzione non supportata', 0x13: 'lunghezza errata', 0x22: 'condizioni non corrette', 0x31: 'richiesta fuori range', 0x33: 'accesso negato', 0x78: 'risposta in ritardo', 0x7e: 'non supportato in questa sessione', 0x7f: 'non supportato in questa sessione' };
export const nrcText = c => NRC[c] || ('codice 0x' + hex2(c));

// ---------------- Auto ----------------
export class Car {
  constructor(elm) {
    this.elm = elm;
    this.proto = 0;
    this.version = '';
    this.protoName = '';
  }
  get isCAN() { return this.proto >= 6; }
  get ext() { return this.proto === 7 || this.proto === 9; }

  async q(cmd, timeout) {
    const lines = await this.elm.send(cmd, timeout);
    return parseFrames(lines, this.proto);
  }

  /** Messaggi ordinati con prima la centralina motore */
  sortEngineFirst(msgs) {
    const rank = h => (/^(7E8|18DAF110|486B10)$/.test(h) ? 0 : 1);
    return msgs.slice().sort((a, b) => rank(a.hdr) - rank(b.hdr));
  }

  ecuName(hdr) {
    const m = { '7E8': 'Motore', '7E9': 'Cambio', '18DAF110': 'Motore', '18DAF118': 'Cambio', '486B10': 'Motore', '486B18': 'Cambio' };
    return m[hdr] || ('centralina ' + hdr);
  }

  async init(onStep = () => {}) {
    onStep('Reset adattatore…');
    await this.elm.send('ATZ', 5000);
    for (const c of ['ATE0', 'ATL0', 'ATS1', 'ATH1', 'ATAT1', 'ATSP0']) await this.elm.send(c);
    this.version = (await this.elm.send('ATI')).join(' ');
    onStep('Ricerca del protocollo dell\'auto (fino a 20 secondi)…');
    const r = await this.elm.send('0100', 20000);
    const dpn = (await this.elm.send('ATDPN')).join('').trim().toUpperCase();
    this.proto = parseInt(dpn.replace(/^A/, ''), 16) || 0;
    this.protoName = (await this.elm.send('ATDP')).join(' ').replace(/^AUTO,\s*/i, '');
    if (!parseFrames(r, this.proto).length) {
      throw new Error("L'auto non risponde. Gira la chiave su ON (quadro acceso) o accendi il motore, poi riprova.");
    }
  }

  async voltage() {
    const l = (await this.elm.send('ATRV')).join(' ');
    const m = l.match(/(\d+(?:\.\d+)?)\s*V/i);
    return m ? parseFloat(m[1]) : null;
  }

  async supported(mode = '01') {
    const sid = 0x40 + parseInt(mode, 16);
    const off = mode === '02' ? 3 : 2;
    const byEcu = new Map();
    for (let base = 0; base <= 0xe0; base += 0x20) {
      const msgs = await this.q(mode + hex2(base) + (mode === '02' ? '00' : ''));
      let cont = false;
      for (const m of msgs) {
        if (m.data[0] !== sid || m.data[1] !== base) continue;
        const bits = m.data.slice(off, off + 4);
        if (bits.length < 4) continue;
        if (!byEcu.has(m.hdr)) byEcu.set(m.hdr, new Set());
        const set = byEcu.get(m.hdr);
        for (let i = 0; i < 32; i++) if (bits[i >> 3] & (0x80 >> (i & 7))) set.add(base + i + 1);
        if (bits[3] & 1) cont = true;
      }
      if (!cont) break;
    }
    return byEcu;
  }

  engineSet(byEcu) {
    let best = null;
    for (const [hdr, set] of byEcu) {
      if (/^(7E8|18DAF110|486B10)$/.test(hdr)) return set;
      if (!best || set.size > best.size) best = set;
    }
    return best || new Set();
  }

  async readPid(pid) {
    const msgs = this.sortEngineFirst(await this.q('01' + hex2(pid)));
    const m = msgs.find(x => x.data[0] === 0x41 && x.data[1] === pid);
    return m ? decodePid(pid, m.data.slice(2)) : null;
  }

  async readiness() {
    const msgs = this.sortEngineFirst(await this.q('0101'));
    const m = msgs.find(x => x.data[0] === 0x41 && x.data[1] === 0x01 && x.data.length >= 6);
    return m ? decodeReadiness(m.data.slice(2, 6)) : null;
  }

  async dtcs(mode) {
    const sid = 0x40 + parseInt(mode, 16);
    const msgs = await this.q(mode, 6000);
    const out = [];
    for (const m of msgs) {
      if (m.data[0] !== sid) continue;
      let d = m.data.slice(1);
      if (this.isCAN && m.hdr !== 'ECU') d = d.slice(1); // primo byte = numero di codici
      for (let i = 0; i + 1 < d.length; i += 2) {
        if (d[i] === 0 && d[i + 1] === 0) continue;
        const code = dtc2(d[i], d[i + 1]);
        if (!out.some(x => x.code === code && x.hdr === m.hdr)) out.push({ code, hdr: m.hdr, ecu: this.ecuName(m.hdr) });
      }
    }
    return out;
  }

  async freezeFrame() {
    const msgs = this.sortEngineFirst(await this.q('020200'));
    const m = msgs.find(x => x.data[0] === 0x42 && x.data[1] === 0x02 && x.data.length >= 5);
    if (!m) return null;
    const code = dtc2(m.data[3], m.data[4]);
    if (code === 'P0000') return null;
    const set = this.engineSet(await this.supported('02'));
    const values = [];
    for (const pid of [...set].sort((a, b) => a - b)) {
      if (SKIP.has(pid) || !PIDS[pid]) continue;
      const r = this.sortEngineFirst(await this.q('02' + hex2(pid) + '00'));
      const x = r.find(y => y.data[0] === 0x42 && y.data[1] === pid);
      if (x) values.push(decodePid(pid, x.data.slice(3)));
    }
    return { code, values };
  }

  async info() {
    const res = { vin: '', ecus: [], cal: [] };
    const v = this.sortEngineFirst(await this.q('0902', 5000)).filter(x => x.data[0] === 0x49 && x.data[1] === 0x02);
    if (v.length) {
      const bytes = v[0].hdr === 'ECU' || !this.isCAN ? v.flatMap(x => x.data.slice(3)) : v[0].data.slice(3);
      res.vin = ascii(bytes).slice(-17);
    }
    for (const x of (await this.q('090A', 5000)).filter(y => y.data[0] === 0x49 && y.data[1] === 0x0a)) {
      res.ecus.push({ ecu: this.ecuName(x.hdr), name: ascii(x.data.slice(3)).replace(/\0/g, '') });
    }
    for (const x of (await this.q('0904', 5000)).filter(y => y.data[0] === 0x49 && y.data[1] === 0x04)) {
      res.cal.push({ ecu: this.ecuName(x.hdr), id: ascii(x.data.slice(3)) });
    }
    return res;
  }

  /** Legge tutti i PID supportati dalla centralina motore */
  async snapshot(set, onProgress = () => {}) {
    const pids = [...set].filter(p => !SKIP.has(p)).sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i < pids.length; i++) {
      onProgress(i, pids.length);
      const v = await this.readPid(pids[i]);
      if (v) out.push(v);
    }
    return out;
  }

  // ---------- Scansione centraline (UDS / KWP2000 su CAN) ----------
  async _target(t, ext) {
    if (ext) {
      await this.elm.send('ATSHDA' + hex2(t.addr) + 'F1');
      await this.elm.send('ATCRA18DAF1' + hex2(t.addr));
    } else {
      await this.elm.send('ATSH' + hex3(t.addr));
      await this.elm.send('ATCRA' + hex3(t.addr + 8));
    }
  }

  async scanModules(targets, ext, onProgress = () => {}) {
    if (!this.isCAN) throw new Error('La scansione delle centraline funziona solo sulle auto con rete CAN (circa dal 2008 in poi).');
    const orig = this.proto;
    let switched = false;
    if (ext !== this.ext) {
      const p = ext ? (this.proto === 8 ? 9 : 7) : (this.proto === 9 ? 8 : 6);
      await this.elm.send('ATSP' + p.toString(16).toUpperCase());
      this.proto = p; switched = true;
    }
    const found = [];
    try {
      if (ext) await this.elm.send('ATCP18');
      await this.elm.send('ATST19'); // attesa breve: ~100 ms per modulo assente
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        onProgress(`Cerco centraline… ${i + 1}/${targets.length}`, i / targets.length * 0.6);
        await this._target(t, ext);
        const r = await this.q('3E00');
        if (r.length) found.push({ ...t, ext, ident: {}, dtcs: [], note: '' });
      }
      await this.elm.send('ATST64');
      for (let i = 0; i < found.length; i++) {
        const m = found[i];
        onProgress(`Leggo ${m.code !== '?' ? m.code : 'modulo'} ${ext ? hex2(m.addr) : hex3(m.addr)} (${i + 1}/${found.length})…`, 0.6 + i / found.length * 0.4);
        await this._target(m, ext);
        try { m.ident = await this._ident(); } catch (e) { m.note += 'identificativi non letti; '; }
        try {
          const res = await this._moduleDTC();
          m.proto = res.proto; m.dtcs = res.dtcs;
          if (res.note) m.note += res.note;
        } catch (e) { m.note += 'codici non letti: ' + e.message; }
      }
    } finally {
      await this.elm.send('ATCRA');
      await this.elm.send('ATST32');
      if (switched) { await this.elm.send('ATSP' + orig.toString(16).toUpperCase()); this.proto = orig; }
      if (this.ext) { await this.elm.send('ATCP18'); await this.elm.send('ATSHDB33F1'); } else { await this.elm.send('ATSH7DF'); }
    }
    return found;
  }

  _pos(msgs, sid) { return msgs.find(m => m.data[0] === sid); }
  _neg(msgs, sid) { const m = msgs.find(x => x.data[0] === 0x7f && x.data[1] === sid); return m ? m.data[2] : null; }

  async _ident() {
    const out = {};
    const dids = [['F113', 'Codice parte'], ['F187', 'Codice ricambio'], ['F188', 'Software'], ['F191', 'Hardware']];
    let udsOk = false;
    for (const [did, label] of dids) {
      const r = await this.q('22' + did);
      const p = this._pos(r, 0x62);
      if (p) { udsOk = true; const s = ascii(p.data.slice(3)); out[label] = s || p.data.slice(3).map(hex2).join(' '); }
      else if (this._neg(r, 0x22) === 0x11) break; // UDS non supportato → KWP
      if (Object.keys(out).length >= 3) break;
    }
    if (!udsOk) {
      for (const [id, label] of [['87', 'Codice ricambio'], ['92', 'Hardware'], ['94', 'Software'], ['90', 'Telaio']]) {
        const p = this._pos(await this.q('1A' + id), 0x5a);
        if (p) out[label] = ascii(p.data.slice(2)) || p.data.slice(2).map(hex2).join(' ');
      }
    }
    return out;
  }

  async _moduleDTC() {
    // UDS: 19 02 FF = tutti i codici con il loro stato
    let r = await this.q('1902FF');
    if (this._neg(r, 0x19) === 0x78 && !this._pos(r, 0x59)) {
      await this.elm.send('ATSTFF');
      r = await this.q('1902FF', 5000);
      await this.elm.send('ATST64');
    }
    let p = this._pos(r, 0x59);
    if (p) {
      const d = p.data, list = [];
      for (let i = 3; i + 3 < d.length; i += 4) {
        if (!d[i] && !d[i + 1] && !d[i + 2]) continue;
        list.push({ code: dtc2(d[i], d[i + 1]), ftb: d[i + 2], status: d[i + 3] });
      }
      return { proto: 'UDS', dtcs: list };
    }
    // KWP2000: 18 = lettura codici per stato
    for (const cmd of ['1802FF00', '1800FF00']) {
      r = await this.q(cmd);
      p = this._pos(r, 0x58);
      if (p) {
        const d = p.data, list = [];
        for (let i = 2; i + 2 < d.length; i += 3) {
          if (!d[i] && !d[i + 1]) continue;
          list.push({ code: dtc2(d[i], d[i + 1]), ftb: null, status: d[i + 2], kwp: true });
        }
        return { proto: 'KWP2000', dtcs: list };
      }
    }
    const n = this._neg(r, 0x18);
    return { proto: '?', dtcs: [], note: n != null ? `lettura codici rifiutata (${nrcText(n)})` : 'nessuna risposta alla lettura codici' };
  }
}
