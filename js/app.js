import { BleTransport } from './transport.js';
import { SimTransport } from './sim.js';
import { ELM, hex2, hex3, parseFrames } from './elm.js';
import { Car, PIDS, FORD_MODULES, sweep11, sweep29, sleep } from './obd.js';
import { describeDTC, describeFTB, describeStatus, statusLevel } from './dtc-db.js';

const $ = s => document.querySelector(s);
const it = v => v.toFixed(2).replace('.', ',');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage non disponibile */ } },
};

const PROFILES = [
  { id: 'mondeo', name: 'Ford Mondeo 2015', brand: 'ford' },
  { id: 'smax', name: 'Ford S-Max 2009', brand: 'ford' },
  { id: 'delta', name: 'Lancia Delta', brand: 'fiat' },
  { id: 'altra', name: 'Altra auto', brand: 'generic' },
];

let transport = null, elm = null, car = null, busy = false, profile = null;
let lastReport = null;
const logLines = [];

// ---------------- UI di base ----------------
function setStatus(t, on = false) { const s = $('#status'); s.textContent = t; s.classList.toggle('on', on); }
function setVolt(v) {
  const el = $('#volt');
  if (v == null) { el.classList.add('hide'); return; }
  el.textContent = '🔋 ' + v.toFixed(1).replace('.', ',') + ' V';
  el.classList.remove('hide');
}
function log(dir, text) {
  logLines.push(`${dir} ${text}`);
  if (logLines.length > 600) logLines.splice(0, logLines.length - 600);
  const el = $('#log');
  if (el && el.parentElement.open) el.textContent = logLines.slice(-200).join('\n');
}
function setBusy(b) {
  busy = b;
  document.querySelectorAll('#appView button:not([data-tab]):not(#btnLive):not(#btnBatLive)').forEach(x => { x.disabled = b; });
}

for (const p of PROFILES) $('#profile').insertAdjacentHTML('beforeend', `<option value="${p.id}">${esc(p.name)}</option>`);
$('#profile').value = store.get('autodiag.profile', 'mondeo');
$('#profile').onchange = () => store.set('autodiag.profile', $('#profile').value);
document.querySelector('#log').parentElement.addEventListener('toggle', () => { $('#log').textContent = logLines.slice(-200).join('\n'); });

if (!navigator.bluetooth) {
  const w = $('#bleWarn');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  w.innerHTML = ios
    ? 'Su iPhone Safari non può usare il Bluetooth. Installa l\'app gratuita <b>Bluefy – Web BLE Browser</b> dall\'App Store e apri questa stessa pagina da lì. Intanto puoi provare la demo.'
    : 'Questo browser non supporta il Bluetooth. Su Android usa <b>Chrome</b>; su computer Chrome o Edge. Intanto puoi provare la demo.';
  w.classList.remove('hide');
}

// tabs
$('#tabs').onclick = e => {
  const t = e.target.dataset.tab;
  if (!t) return;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('act', b.dataset.tab === t));
  for (const id of ['check', 'live', 'battery', 'console', 'history']) $('#tab-' + id).classList.toggle('hide', id !== t);
  if (t === 'history') renderHistory();
};

// ---------------- Collegamento ----------------
async function connect(sim) {
  $('#connErr').textContent = '';
  profile = PROFILES.find(p => p.id === $('#profile').value) || PROFILES[0];
  try {
    setStatus('Collegamento…');
    transport = sim ? new SimTransport() : new BleTransport();
    await transport.connect();
    transport.onDisconnect = () => { setStatus('Scollegato'); stopLoops(); showConnect(); };
    elm = new ELM(transport, log);
    car = new Car(elm);
    await car.init(t => setStatus(t));
    setStatus('Collegato: ' + transport.name, true);
    $('#profileLine').textContent = `${profile.name} · ${car.protoName || 'protocollo ' + car.proto} · ${car.version}`;
    $('#optSweep').checked = profile.brand === 'fiat';
    $('#connectView').classList.add('hide');
    $('#appView').classList.remove('hide');
    setVolt(await car.voltage());
  } catch (e) {
    setStatus('Non collegato');
    $('#connErr').textContent = e.name === 'NotFoundError' ? 'Nessun dispositivo scelto.' : e.message;
    try { await transport?.disconnect(); } catch (x) { /* ignora */ }
  }
}
$('#btnConnect').onclick = () => connect(false);
$('#btnDemo').onclick = () => connect(true);
$('#btnDisc').onclick = async () => { stopLoops(); await transport?.disconnect(); showConnect(); setStatus('Non collegato'); setVolt(null); };
function showConnect() { $('#appView').classList.add('hide'); $('#connectView').classList.remove('hide'); }

// ---------------- Controllo completo ----------------
function progress(text, frac) {
  $('#checkProg').classList.remove('hide');
  $('#progText').textContent = text;
  if (frac != null) $('#progBar').style.width = Math.round(frac * 100) + '%';
}

async function fullCheck() {
  if (busy) return;
  stopLoops();
  setBusy(true);
  const r = {
    date: new Date().toISOString(), profile: profile.name, brand: profile.brand, demo: transport instanceof SimTransport,
    adapter: car.version, protocol: car.protoName, errors: [],
  };
  const step = async (label, frac, fn) => {
    progress(label, frac);
    try { await fn(); } catch (e) { r.errors.push(`${label}: ${e.message}`); }
  };
  try {
    await step('Tensione batteria…', 0.02, async () => { r.voltage = await car.voltage(); setVolt(r.voltage); });
    await step('Identificazione auto (telaio, centraline)…', 0.05, async () => { r.info = await car.info(); });
    await step('Spia motore e test di autodiagnosi…', 0.10, async () => { r.readiness = await car.readiness(); });
    await step('Codici di errore memorizzati…', 0.14, async () => { r.stored = await car.dtcs('03'); });
    await step('Codici in attesa…', 0.17, async () => { r.pending = await car.dtcs('07'); });
    await step('Codici permanenti…', 0.20, async () => { r.permanent = await car.dtcs('0A'); });
    if (r.stored && r.stored.length) await step('Fermo immagine del guasto…', 0.23, async () => { r.freeze = await car.freezeFrame(); });
    await step('Valori del motore…', 0.27, async () => {
      const set = car.engineSet(await car.supported('01'));
      r.supported = [...set];
      r.snapshot = await car.snapshot(set, (i, n) => progress(`Valori del motore… ${i + 1}/${n}`, 0.27 + 0.13 * i / n));
    });
    if ($('#optModules').checked) {
      const full = $('#optSweep').checked;
      const ext = profile.brand === 'fiat' || car.ext;
      const targets = ext ? sweep29(!full)
        : profile.brand === 'ford' && !full ? FORD_MODULES : sweep11(profile.brand);
      await step('Centraline…', 0.40, async () => {
        r.modules = await car.scanModules(targets, ext, (t, f) => progress(t, 0.40 + f * 0.58));
        r.moduleScan = ext ? 'CAN 29 bit' : 'CAN 11 bit';
        // Fiat/Lancia con OBD a 11 bit: se a 29 bit non risponde nessuno, prova anche 11 bit
        if (ext && !car.ext && !r.modules.length) {
          r.modules = await car.scanModules(sweep11(profile.brand), false, (t, f) => progress(t, 0.40 + f * 0.58));
          r.moduleScan = 'CAN 11 bit';
        }
      });
    }
    progress('Fatto ✔', 1);
  } finally {
    setBusy(false);
  }
  r.text = reportText(r);
  lastReport = r;
  saveHistory(r);
  renderResults(r);
  setTimeout(() => $('#checkProg').classList.add('hide'), 1500);
}
$('#btnCheck').onclick = fullCheck;

// ---------------- Valutazione ----------------
function moduleLevel(m) { return Math.max(0, ...(m.dtcs || []).map(d => d.kwp ? 1 : statusLevel(d.status))); }

function overall(r) {
  let lvl = 0;
  const why = [];
  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  if (r.readiness?.mil) { lvl = 2; why.push('spia motore accesa'); }
  if (r.stored?.length) { lvl = Math.max(lvl, 1); why.push(n(r.stored.length, 'codice motore memorizzato', 'codici motore memorizzati')); }
  if (r.pending?.length) { lvl = Math.max(lvl, 1); why.push(n(r.pending.length, 'codice motore in attesa', 'codici motore in attesa')); }
  if (r.permanent?.length) { lvl = Math.max(lvl, 1); why.push(n(r.permanent.length, 'codice permanente', 'codici permanenti')); }
  for (const m of r.modules || []) {
    const l = moduleLevel(m);
    if (l) { lvl = Math.max(lvl, l); why.push(`${m.code !== '?' ? m.code : 'modulo ' + addr(m)}: ${n(m.dtcs.length, 'codice', 'codici')}${l === 2 ? ' (attivo ora)' : ''}`); }
  }
  return { lvl, why };
}

function batteryVerdict(v, running) {
  if (v == null) return '';
  if (v >= 13.3) return 'motore acceso: l\'alternatore sta caricando ✔';
  if (running) return 'motore acceso ma tensione bassa: possibile problema di ricarica';
  if (v >= 12.6) return 'batteria carica (se il motore è spento da un po\')';
  if (v >= 12.4) return 'batteria carica circa al 75%';
  if (v >= 12.2) return 'batteria a metà carica';
  if (v >= 12.0) return 'batteria quasi scarica';
  if (v < 11) return 'tensione molto bassa (normale solo per un attimo mentre il motorino avvia il motore)';
  return 'batteria scarica o da sostituire';
}

const addr = m => (m.ext ? '18DA' + hex2(m.addr) + 'F1' : hex3(m.addr));
const lvlClass = l => ['g', 'y', 'r'][l];

function dtcLine(code, desc, tags = []) {
  return `<div class="dtc"><span class="code">${esc(code)}</span> ${tags.join('')}<div>${esc(desc)}</div></div>`;
}
function moduleDtcHtml(d) {
  const base = d.code.slice(0, 5);
  const full = d.ftb != null ? `${base}:${hex2(d.ftb)}` : base;
  const ftb = d.ftb != null ? describeFTB(d.ftb) : '';
  const st = d.kwp ? [`stato 0x${hex2(d.status)}`] : describeStatus(d.status);
  const lv = d.kwp ? 1 : statusLevel(d.status);
  const tags = st.map(s => `<span class="tag ${s === 'attivo ora' ? 'r' : lvlClass(Math.min(lv, 1))}">${esc(s)}</span>`);
  return dtcLine(full, describeDTC(base) + (ftb ? ` — ${ftb}` : ''), tags);
}

function fordHints(r) {
  if (r.brand !== 'ford') return '';
  const mods = r.modules || [];
  const has = a => mods.find(m => !m.ext && m.addr === a);
  const out = [];
  if (r.modules) {
    const rtm = has(0x751), abs = has(0x760);
    out.push('<h3>Spia pressione pneumatici</h3>');
    if (rtm) {
      out.push(`<p>Trovato il ricevitore TPMS (RTM): l'auto ha i <b>sensori dentro le valvole</b>. Se la spia resta accesa con le pressioni giuste, di solito è la batteria di un sensore scarica o un sensore non riconosciuto. Guarda i codici del modulo RTM qui sotto.</p>`);
    } else {
      out.push(`<p>Nessun ricevitore TPMS (RTM) trovato: probabilmente il sistema è <b>indiretto</b>. L'ABS confronta la velocità delle 4 ruote e accende la spia se una gira diversamente (pressione, usura diversa, gomme di misure o marche diverse).</p>
      <p>Da provare: gonfia le gomme <b>a freddo</b> alla pressione della targhetta sulla porta, poi fai il <b>reset</b> dal menu del quadro (di solito Impostazioni › Veicolo › Monitoraggio pneumatici, tieni premuto OK). Dopo il reset il sistema impara di nuovo guidando per qualche decina di km.</p>
      <p>Se all'avvio la spia <b>lampeggia per circa un minuto</b> e poi resta fissa, di solito indica un guasto del sistema e non la pressione: guarda i codici dell'ABS${abs ? '' : ' (ABS non trovato nella scansione)'}.</p>`);
    }
    const ipma = has(0x706);
    out.push('<h3>Abbaglianti automatici e lettura segnali</h3>');
    out.push(`<p>Usano la stessa <b>telecamera dietro lo specchietto</b> (modulo IPMA). Se smettono insieme, le cause più comuni sono: vetro sporco o appannato davanti alla telecamera, parabrezza sostituito senza ricalibrare la telecamera, funzioni disattivate nel menu del quadro, oppure un guasto del modulo.</p>`);
    if (ipma) {
      out.push(ipma.dtcs?.length ? '<p>La telecamera IPMA ha codici di errore: guardali qui sotto, sono la pista principale.</p>' : '<p>La telecamera IPMA risponde e non ha codici di errore memorizzati.</p>');
    } else {
      out.push('<p>La telecamera IPMA <b>non ha risposto</b>. Può stare su una rete che gli adattatori base non vedono (serve un adattatore con commutazione "MS-CAN", es. vLinker), oppure il modulo è senza alimentazione (fusibile).</p>');
    }
  }
  return out.length ? `<div class="card"><h2>Note per Ford</h2>${out.join('')}</div>` : '';
}

function renderResults(r) {
  const o = overall(r);
  const h = [];
  const sem = o.lvl === 0 ? 'Nessun problema trovato' : o.lvl === 1 ? 'Ci sono cose da controllare' : 'Ci sono guasti attivi';
  h.push(`<div class="card"><div class="sem"><div class="dot ${lvlClass(o.lvl)}"></div><div><h2 style="margin:0">${sem}</h2>
    <p class="mut">${esc(o.why.join(' · ') || 'Nessun codice di errore nelle centraline lette.')}</p>
    ${r.voltage != null ? `<p>🔋 Batteria: <b>${r.voltage.toFixed(1).replace('.', ',')} V</b> — ${esc(batteryVerdict(r.voltage, (r.snapshot || []).some(v => v.pid === 0x0c && v.value > 300)))}</p>` : ''}
    ${r.demo ? '<p class="note">⚠️ Questi sono DATI FINTI della demo, non della tua auto.</p>' : ''}
    </div></div>
    <div class="row" style="margin-top:12px"><button id="btnCopy">Copia report</button><button id="btnShare" class="sec">Condividi</button><button id="btnSave" class="sec">Scarica .txt</button></div>
    <p class="mut" id="copyMsg"></p></div>`);

  h.push(fordHints(r));

  // Codici motore
  const eng = [];
  for (const [list, lab, cls] of [[r.stored, 'memorizzato', 'y'], [r.pending, 'in attesa', 'y'], [r.permanent, 'permanente', 'y']]) {
    for (const d of list || []) eng.push(dtcLine(d.code, describeDTC(d.code), [`<span class="tag ${cls}">${lab}</span>`, `<span class="tag">${esc(d.ecu)}</span>`]));
  }
  h.push(`<div class="card"><h2>Codici motore (OBD)</h2>
    ${r.readiness ? `<p>Spia motore: <b>${r.readiness.mil ? '🔴 ACCESA' : 'spenta'}</b></p>` : ''}
    ${eng.length ? eng.join('') : '<p class="mut">Nessun codice di errore del motore.</p>'}</div>`);

  // Centraline
  if (r.modules) {
    const ms = r.modules.map(m => {
      const l = moduleLevel(m);
      const id = Object.entries(m.ident || {}).map(([k, v]) => `${esc(k)}: <span class="code" style="font-weight:500">${esc(v)}</span>`).join('<br>');
      return `<details ${l ? 'open' : ''}><summary><span class="dot ${lvlClass(l)}" style="display:inline-block;width:10px;height:10px;margin:0 6px 0 0;vertical-align:middle"></span>${esc(m.code !== '?' ? m.code + ' – ' : '')}${esc(m.name)} <span class="mut">(${addr(m)})</span></summary>
        <div class="mut" style="margin:6px 0">${id || 'identificativi non disponibili'}${m.proto ? ` · protocollo ${esc(m.proto)}` : ''}${m.note ? `<br>${esc(m.note)}` : ''}</div>
        ${(m.dtcs || []).length ? m.dtcs.map(moduleDtcHtml).join('') : '<p class="mut">Nessun codice di errore.</p>'}</details>`;
    });
    h.push(`<div class="card"><h2>Centraline trovate: ${r.modules.length}</h2>
      ${ms.join('') || '<p class="mut">Nessuna centralina ha risposto alla scansione.</p>'}
      <p class="mut">Le centraline che non compaiono possono stare su reti che l'adattatore non raggiunge.</p></div>`);
  }

  // Prontezza
  if (r.readiness) {
    const rows = r.readiness.mons.filter(m => m.av).map(m => `<tr><td>${esc(m.n)}</td><td>${m.ok ? '<span class="tag g">completato</span>' : '<span class="tag y">non completato</span>'}</td></tr>`);
    h.push(`<div class="card"><h2>Test di autodiagnosi del motore</h2>
      <p class="mut">"Non completato" non è un guasto: il test parte solo in certe condizioni di guida. Dopo una cancellazione codici o uno stacco batteria servono alcuni giorni di guida normale.</p>
      <table>${rows.join('')}</table></div>`);
  }

  if (r.freeze) {
    h.push(`<div class="card"><h2>Fermo immagine (${esc(r.freeze.code)})</h2><p class="mut">Condizioni del motore nel momento in cui è stato registrato il guasto.</p>
      <table>${r.freeze.values.map(v => `<tr><td>${esc(v.n)}</td><td>${esc(v.text)} ${esc(v.u)}</td></tr>`).join('')}</table></div>`);
  }

  if (r.snapshot?.length) {
    h.push(`<div class="card"><h2>Valori del motore</h2><table>${r.snapshot.map(v => `<tr><td>${esc(v.n)}</td><td>${esc(v.text)} ${esc(v.u)}</td></tr>`).join('')}</table></div>`);
  }

  if (r.info) {
    h.push(`<div class="card"><h2>Informazioni</h2><table>
      ${r.info.vin ? `<tr><td>Telaio (VIN)</td><td class="code">${esc(r.info.vin)}</td></tr>` : ''}
      ${r.info.ecus.map(e => `<tr><td>Nome ${esc(e.ecu)}</td><td>${esc(e.name)}</td></tr>`).join('')}
      ${r.info.cal.map(e => `<tr><td>Calibrazione ${esc(e.ecu)}</td><td class="code">${esc(e.id)}</td></tr>`).join('')}
      <tr><td>Protocollo</td><td>${esc(r.protocol)}</td></tr><tr><td>Adattatore</td><td>${esc(r.adapter)}</td></tr></table></div>`);
  }
  if (r.errors.length) h.push(`<div class="card"><h2>Passaggi non riusciti</h2>${r.errors.map(e => `<p class="err">${esc(e)}</p>`).join('')}</div>`);

  $('#results').innerHTML = h.join('');
  $('#btnCopy').onclick = () => copyText(r.text, '#copyMsg');
  $('#btnShare').onclick = () => shareText(r);
  $('#btnSave').onclick = () => downloadText(r);
}

// ---------------- Report testuale (da incollare a Claude) ----------------
function reportText(r) {
  const L = [];
  const d = new Date(r.date);
  L.push('AUTODIAG – REPORT' + (r.demo ? ' (DEMO, DATI FINTI)' : ''));
  L.push(`Auto: ${r.profile}   Data: ${d.toLocaleString('it-IT')}`);
  L.push(`Adattatore: ${r.adapter}   Protocollo: ${r.protocol}`);
  if (r.info?.vin) L.push(`Telaio (VIN): ${r.info.vin}`);
  if (r.voltage != null) L.push(`Tensione batteria (ATRV): ${r.voltage.toFixed(2)} V`);
  L.push('');
  if (r.readiness) L.push(`SPIA MOTORE: ${r.readiness.mil ? 'ACCESA' : 'spenta'}  (codici segnalati dalla centralina: ${r.readiness.count}, motore ${r.readiness.diesel ? 'diesel' : 'benzina'})`);
  L.push('CODICI MOTORE (OBD):');
  let any = false;
  for (const [list, lab] of [[r.stored, 'memorizzato'], [r.pending, 'in attesa'], [r.permanent, 'permanente']]) {
    for (const x of list || []) { any = true; L.push(`  ${x.code} [${lab}] ${x.ecu} – ${describeDTC(x.code)}`); }
  }
  if (!any) L.push('  nessuno');
  if (r.freeze) {
    L.push(`FERMO IMMAGINE (${r.freeze.code}):`);
    r.freeze.values.forEach(v => L.push(`  ${v.n}: ${v.text} ${v.u}`));
  }
  if (r.modules) {
    L.push('');
    L.push(`CENTRALINE TROVATE (${r.moduleScan}): ${r.modules.length}`);
    for (const m of r.modules) {
      const id = Object.entries(m.ident || {}).map(([k, v]) => `${k} ${v}`).join(' | ');
      L.push(`  [${addr(m)}] ${m.code !== '?' ? m.code + ' – ' : ''}${m.name}${m.proto ? ' (' + m.proto + ')' : ''}${id ? ' — ' + id : ''}`);
      if (m.note) L.push(`     nota: ${m.note}`);
      if (!(m.dtcs || []).length) L.push('     nessun codice');
      for (const x of m.dtcs || []) {
        const base = x.code.slice(0, 5);
        const full = x.ftb != null ? `${base}:${hex2(x.ftb)}` : base;
        const st = x.kwp ? `stato 0x${hex2(x.status)}` : `${describeStatus(x.status).join(', ')} (stato 0x${hex2(x.status)})`;
        L.push(`     ${full} – ${describeDTC(base)}${x.ftb != null && describeFTB(x.ftb) ? ' – ' + describeFTB(x.ftb) : ''} [${st}]`);
      }
    }
  }
  if (r.readiness) {
    L.push('');
    L.push('TEST DI AUTODIAGNOSI:');
    r.readiness.mons.filter(m => m.av).forEach(m => L.push(`  ${m.n}: ${m.ok ? 'completato' : 'NON completato'}`));
  }
  if (r.snapshot?.length) {
    L.push('');
    L.push('VALORI MOTORE:');
    r.snapshot.forEach(v => L.push(`  ${v.n}: ${v.text} ${v.u}${PIDS[v.pid] ? '' : ''}`));
  }
  if (r.info) {
    r.info.ecus.forEach(e => L.push(`Nome ${e.ecu}: ${e.name}`));
    r.info.cal.forEach(e => L.push(`Calibrazione ${e.ecu}: ${e.id}`));
  }
  if (r.errors.length) { L.push(''); L.push('PASSAGGI NON RIUSCITI:'); r.errors.forEach(e => L.push('  ' + e)); }
  L.push('');
  L.push('--- registro tecnico (ultime righe) ---');
  L.push(...logLines.slice(-120));
  return L.join('\n');
}

async function copyText(text, msgSel) {
  try { await navigator.clipboard.writeText(text); $(msgSel).textContent = 'Copiato ✔ Ora incollalo nella chat con Claude.'; }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); $(msgSel).textContent = 'Copiato ✔'; } catch (x) { $(msgSel).textContent = 'Copia non riuscita: usa "Scarica .txt".'; }
    ta.remove();
  }
}
async function shareText(r) {
  if (navigator.share) { try { await navigator.share({ title: 'Report AutoDiag', text: r.text }); return; } catch (e) { return; } }
  copyText(r.text, '#copyMsg');
}
function downloadText(r) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([r.text], { type: 'text/plain' }));
  a.download = `autodiag-${r.profile.replace(/\W+/g, '-')}-${r.date.slice(0, 10)}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------- Storico ----------------
function saveHistory(r) {
  const h = store.get('autodiag.history', []);
  const o = overall(r);
  h.unshift({ date: r.date, profile: r.profile, demo: r.demo, lvl: o.lvl, why: o.why.join(' · '), text: r.text });
  store.set('autodiag.history', h.slice(0, 30));
}
function renderHistory() {
  const h = store.get('autodiag.history', []);
  const el = $('#histList');
  if (!h.length) { el.textContent = 'Nessun report.'; return; }
  el.innerHTML = h.map((x, i) => `<details><summary><span class="dot ${lvlClass(x.lvl)}" style="display:inline-block;width:10px;height:10px;margin-right:6px"></span>${esc(new Date(x.date).toLocaleString('it-IT'))} – ${esc(x.profile)}${x.demo ? ' (demo)' : ''}</summary>
    <p class="mut">${esc(x.why || 'nessun problema')}</p>
    <div class="row"><button class="sec" data-copy="${i}">Copia</button><button class="sec" data-del="${i}">Elimina</button></div><p class="mut" id="hmsg${i}"></p></details>`).join('');
  el.onclick = e => {
    const c = e.target.dataset.copy, d = e.target.dataset.del;
    if (c != null) copyText(h[c].text, '#hmsg' + c);
    if (d != null) { h.splice(d, 1); store.set('autodiag.history', h); renderHistory(); }
  };
}

// ---------------- Dati dal vivo ----------------
let liveOn = false, batOn = false;
const DEFAULT_LIVE = [0x0c, 0x05, 0x42, 0x04, 0x10, 0x0d, 0x5c, 0x06, 0x07, 0x0b, 0x23];
function stopLoops() {
  liveOn = false; batOn = false;
  $('#btnLive').textContent = 'Avvia';
  $('#btnBatLive').textContent = 'Misura continua';
}

$('#btnLiveLoad').onclick = async () => {
  if (busy) return;
  setBusy(true);
  try {
    const set = car.engineSet(await car.supported('01'));
    const avail = [...set].filter(p => PIDS[p] && ![0x1c, 0x51, 0x03].includes(p)).sort((a, b) => a - b);
    const saved = store.get('autodiag.live', DEFAULT_LIVE);
    $('#livePick').innerHTML = avail.map(p => `<label class="chk"><input type="checkbox" value="${p}" ${saved.includes(p) ? 'checked' : ''}> ${esc(PIDS[p].n)}</label>`).join('') || 'Nessun valore disponibile.';
  } catch (e) { $('#livePick').textContent = 'Errore: ' + e.message; }
  setBusy(false);
};

$('#btnLive').onclick = async () => {
  if (liveOn) { stopLoops(); return; }
  if (busy) return;
  const pids = [...document.querySelectorAll('#livePick input:checked')].map(i => +i.value);
  if (!pids.length) { $('#livePick').insertAdjacentHTML('afterbegin', '<p class="err">Prima carica e scegli dei valori.</p>'); return; }
  store.set('autodiag.live', pids);
  stopLoops();
  liveOn = true;
  $('#btnLive').textContent = 'Ferma';
  const stats = {};
  $('#liveTiles').innerHTML = pids.map(p => `<div class="tile"><div class="n">${esc(PIDS[p].n)}</div><div class="v" id="lv${p}">–</div><div class="mm" id="lm${p}"></div></div>`).join('');
  while (liveOn) {
    for (const p of pids) {
      if (!liveOn) break;
      try {
        const v = await car.readPid(p);
        if (!v) continue;
        $('#lv' + p).textContent = `${v.text} ${v.u}`;
        if (v.value != null) {
          const s = stats[p] || (stats[p] = { min: v.value, max: v.value });
          s.min = Math.min(s.min, v.value); s.max = Math.max(s.max, v.value);
          const f = x => (Math.round(x * 10 ** PIDS[p].dig) / 10 ** PIDS[p].dig).toLocaleString('it-IT');
          $('#lm' + p).textContent = `min ${f(s.min)} · max ${f(s.max)}`;
        }
      } catch (e) { liveOn = false; }
    }
  }
};

// ---------------- Batteria ----------------
const samples = [];
function drawBattery() {
  const c = $('#batChart'), g = c.getContext('2d');
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  const cs = getComputedStyle(document.documentElement);
  const lo = 8, hi = 15.5, y = v => H - (v - lo) / (hi - lo) * H;
  g.strokeStyle = cs.getPropertyValue('--line'); g.fillStyle = cs.getPropertyValue('--mut'); g.font = '28px sans-serif';
  for (const v of [9.6, 12, 12.6, 14.4]) { g.beginPath(); g.moveTo(0, y(v)); g.lineTo(W, y(v)); g.stroke(); g.fillText(String(v).replace('.', ','), 4, y(v) - 4); }
  const pts = samples.slice(-150);
  if (pts.length < 2) return;
  g.strokeStyle = cs.getPropertyValue('--acc'); g.lineWidth = 3; g.beginPath();
  pts.forEach((v, i) => { const x = i / (pts.length - 1) * W; i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); });
  g.stroke();
}
function showBat(v) {
  if (v == null) return;
  samples.push(v);
  $('#batV').textContent = v.toFixed(1).replace('.', ',') + ' V';
  $('#batVerdict').textContent = batteryVerdict(v, false);
  setVolt(v);
  drawBattery();
}
$('#btnBatLive').onclick = async () => {
  if (batOn) { stopLoops(); return; }
  if (busy) return;
  stopLoops();
  batOn = true;
  $('#btnBatLive').textContent = 'Ferma';
  while (batOn) { try { showBat(await car.voltage()); } catch (e) { batOn = false; } await sleep(250); }
};
$('#btnCrank').onclick = async () => {
  if (busy) return;
  stopLoops();
  setBusy(true);
  const res = $('#crankRes');
  const vals = [];
  const end = Date.now() + 15000;
  res.innerHTML = '<b>Avvia il motore adesso!</b>';
  while (Date.now() < end) {
    try { const v = await car.voltage(); if (v != null) { vals.push(v); showBat(v); } } catch (e) { break; }
    res.innerHTML = `<b>Avvia il motore adesso!</b> <span class="mut">(${Math.ceil((end - Date.now()) / 1000)} s)</span>`;
  }
  setBusy(false);
  if (!vals.length) { res.textContent = 'Nessuna misura.'; return; }
  const before = vals.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, vals.length);
  const min = Math.min(...vals), after = vals[vals.length - 1];
  let verdict;
  if (before - min < 0.8) verdict = 'Non ho visto l\'avviamento (nessun calo). Riprova avviando il motore durante il test.';
  else if (min >= 10) verdict = '✅ Batteria buona: regge bene l\'avviamento.';
  else if (min >= 9.6) verdict = '🟡 Batteria accettabile, ma comincia a faticare.';
  else verdict = '🔴 Batteria debole: durante l\'avviamento scende troppo. Probabilmente da sostituire (o da ricaricare e ritestare).';
  const charge = after >= 13.3 ? 'Dopo l\'avvio l\'alternatore carica ✔' : (before - min >= 0.8 ? 'Dopo l\'avvio la tensione è bassa: controlla alternatore/ricarica.' : '');
  res.innerHTML = `${esc(verdict)}<br><span class="mut">Prima: ${it(before)} V · minimo durante l'avviamento: ${it(min)} V · dopo: ${it(after)} V. ${esc(charge)}</span>
    <br><span class="mut">L'adattatore misura circa 5–10 volte al secondo: il vero minimo può essere un po' più basso.</span>`;
  logLines.push(`# test avviamento: prima ${before.toFixed(2)} V, minimo ${min.toFixed(2)} V, dopo ${after.toFixed(2)} V`);
};

// ---------------- Console ----------------
$('#btnCon').onclick = async () => {
  if (busy) return;
  const out = $('#conOut');
  const hdr = $('#conHdr').value.replace(/\s+/g, '').toUpperCase();
  const cmd = $('#conCmd').value.replace(/\s+/g, '').toUpperCase();
  if (!cmd) return;
  setBusy(true);
  const write = s => { out.textContent += s + '\n'; out.scrollTop = out.scrollHeight; };
  try {
    if (hdr) {
      if (/^[0-9A-F]{3}$/.test(hdr)) { await elm.send('ATSH' + hdr); await elm.send('ATCRA' + hex3(parseInt(hdr, 16) + 8)); }
      else if (/^DA[0-9A-F]{2}F1$/.test(hdr)) { await elm.send('ATCP18'); await elm.send('ATSH' + hdr); await elm.send('ATCRA18DAF1' + hdr.slice(2, 4)); }
      else throw new Error('Centralina non valida: usa 3 cifre (es. 726) oppure DAxxF1.');
    }
    const lines = await elm.send(cmd, 5000);
    write(`> ${hdr ? '[' + hdr + '] ' : ''}${cmd}`);
    lines.forEach(l => write('  ' + l));
    if (!cmd.startsWith('AT')) {
      for (const m of parseFrames(lines, car.proto)) write(`  = ${m.hdr}: ${m.data.map(hex2).join(' ')}`);
    }
  } catch (e) {
    write('! ' + e.message);
  } finally {
    if (hdr) {
      try {
        await elm.send('ATCRA');
        if (car.ext) { await elm.send('ATCP18'); await elm.send('ATSHDB33F1'); } else await elm.send('ATSH7DF');
      } catch (e) { /* ignora */ }
    }
    setBusy(false);
  }
};
$('#btnConCopy').onclick = () => navigator.clipboard?.writeText($('#conOut').textContent).catch(() => {});

// ---------------- Offline ----------------
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
