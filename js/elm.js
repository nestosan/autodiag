// Dialogo con l'adattatore ELM327 + protezione "solo lettura".

export const hex2 = n => (n & 0xff).toString(16).toUpperCase().padStart(2, '0');
export const hex3 = n => n.toString(16).toUpperCase().padStart(3, '0');

// Servizi diagnostici permessi: SOLO lettura.
// 01/02/03/06/07/09/0A = OBD-II in lettura (04 = cancella codici: BLOCCATO)
// 19 = UDS lettura codici, 22 = UDS lettura dati, 3E = "sei vivo?"
// 17/18 = KWP2000 lettura codici, 1A = KWP lettura identificativi, 21 = KWP lettura dati
const READ_ONLY = new Set([0x01, 0x02, 0x03, 0x06, 0x07, 0x09, 0x0a, 0x19, 0x22, 0x3e, 0x17, 0x18, 0x1a, 0x21]);
// Comandi dell'adattatore che potrebbero trasmettere dati arbitrari o riprogrammarlo
const BLOCKED_AT = ['WM', 'PP', 'SD', 'MA', 'BI'];

export function checkReadOnly(cmd) {
  const c = cmd.replace(/\s+/g, '').toUpperCase();
  if (c.startsWith('AT')) {
    const rest = c.slice(2);
    if (BLOCKED_AT.some(b => rest.startsWith(b))) throw new Error(`Comando adattatore bloccato: ${cmd}`);
    return c;
  }
  if (!/^[0-9A-F]+$/.test(c) || c.length < 2) throw new Error(`Comando non valido: ${cmd}`);
  const sid = parseInt(c.slice(0, 2), 16);
  if (!READ_ONLY.has(sid)) throw new Error(`Comando bloccato (l'app è in sola lettura): ${cmd}`);
  if (sid === 0x3e && !/^3E(00|80)$/.test(c)) throw new Error(`Comando non permesso: ${cmd}`);
  return c;
}

export class ELM {
  constructor(transport, log) {
    this.t = transport;
    this.log = log || (() => {});
    this.rx = '';
    this.waiter = null;
    this.queue = Promise.resolve();
    transport.onData = s => this._onData(s);
  }

  _onData(s) {
    this.rx += s;
    if (this.waiter && this.rx.includes('>')) {
      const w = this.waiter; this.waiter = null;
      const r = this.rx; this.rx = '';
      clearTimeout(w.timer);
      w.resolve(r);
    }
  }

  /** Invia un comando e restituisce le righe di risposta (senza eco e prompt). */
  send(cmd, timeout = 3000) {
    const c = checkReadOnly(cmd);
    const p = this.queue.then(() => this._send(c, timeout));
    this.queue = p.catch(() => {});
    return p;
  }

  async _send(cmd, timeout) {
    this.rx = '';
    const res = new Promise(resolve => {
      const w = { resolve };
      w.timer = setTimeout(() => {
        if (this.waiter === w) { this.waiter = null; const r = this.rx; this.rx = ''; resolve(r + '\rTIMEOUT'); }
      }, timeout);
      this.waiter = w;
    });
    this.log('>', cmd);
    await this.t.write(cmd + '\r');
    const raw = await res;
    const lines = raw.replace(/>/g, '').split(/[\r\n]+/)
      .map(l => l.trim())
      .filter(l => l && l.replace(/\s/g, '').toUpperCase() !== cmd && !/^SEARCHING/i.test(l) && !/^BUS INIT/i.test(l));
    lines.forEach(l => this.log('<', l));
    return lines;
  }
}

/**
 * Trasforma le righe dell'ELM (intestazioni attive, ATH1) in messaggi completi.
 * Gestisce ISO-TP (risposte su più righe) per le reti CAN.
 * @returns {{hdr:string, data:number[]}[]}
 */
export function parseFrames(lines, proto) {
  const can = proto >= 6;
  const ext = proto === 7 || proto === 9;
  const groups = new Map();
  for (const raw of lines) {
    const line = raw.trim();
    if (!/^[0-9A-F]{2,3}( [0-9A-F]{2})+$/i.test(line)) continue;
    const t = line.split(/\s+/);
    let hdr, bytes;
    if (can && !ext && t[0].length === 3) { hdr = t[0].toUpperCase(); bytes = t.slice(1); }
    else if (can && ext && t.length > 4) { hdr = t.slice(0, 4).join('').toUpperCase(); bytes = t.slice(4); }
    else if (!can && t.length > 4) { hdr = t.slice(0, 3).join('').toUpperCase(); bytes = t.slice(3, -1); }
    else { hdr = 'ECU'; bytes = t; }
    const b = bytes.map(x => parseInt(x, 16));
    if (!groups.has(hdr)) groups.set(hdr, []);
    groups.get(hdr).push(b);
  }
  const msgs = [];
  for (const [hdr, frames] of groups) {
    if (!can || hdr === 'ECU') { frames.forEach(f => msgs.push({ hdr, data: f })); continue; }
    let cur = null, need = 0;
    for (const f of frames) {
      const type = f[0] >> 4;
      if (type === 0) {
        msgs.push({ hdr, data: f.slice(1, 1 + (f[0] & 15)) });
      } else if (type === 1) {
        need = ((f[0] & 15) << 8) | f[1];
        cur = f.slice(2);
      } else if (type === 2 && cur) {
        cur.push(...f.slice(1));
        if (cur.length >= need) { msgs.push({ hdr, data: cur.slice(0, need) }); cur = null; }
      }
    }
    if (cur) msgs.push({ hdr, data: cur, partial: true });
  }
  return msgs;
}
