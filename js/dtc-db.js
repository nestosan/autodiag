// Descrizioni in italiano dei codici di errore (generici SAE/ISO + alcuni Ford).
// Per i codici del costruttore non presenti: viene data la categoria.

const T = {
  // --- Aria / carburante ---
  P0010: 'Attuatore fasatura albero a camme "A" (banco 1) – circuito',
  P0011: 'Fasatura albero a camme "A" troppo anticipata (banco 1)',
  P0012: 'Fasatura albero a camme "A" troppo ritardata (banco 1)',
  P0016: 'Correlazione albero motore / albero a camme (banco 1, sensore A)',
  P0030: 'Riscaldatore sonda lambda B1S1 – circuito',
  P0045: 'Elettrovalvola turbo (wastegate/geometria) – circuito',
  P0068: 'Incongruenza pressione collettore / flusso aria e farfalla',
  P0087: 'Pressione rail/sistema carburante troppo bassa',
  P0088: 'Pressione rail/sistema carburante troppo alta',
  P0089: 'Regolatore pressione carburante – prestazioni',
  P0093: 'Perdita nel sistema carburante (grande)',
  P0100: 'Debimetro (MAF) – circuito',
  P0101: 'Debimetro (MAF) – valore fuori range / prestazioni',
  P0102: 'Debimetro (MAF) – segnale basso',
  P0103: 'Debimetro (MAF) – segnale alto',
  P0105: 'Sensore pressione collettore (MAP) – circuito',
  P0106: 'Sensore pressione collettore (MAP) – fuori range',
  P0107: 'Sensore pressione collettore (MAP) – segnale basso',
  P0108: 'Sensore pressione collettore (MAP) – segnale alto',
  P0110: 'Sensore temperatura aria aspirata – circuito',
  P0112: 'Sensore temperatura aria aspirata – segnale basso',
  P0113: 'Sensore temperatura aria aspirata – segnale alto',
  P0115: 'Sensore temperatura liquido raffreddamento – circuito',
  P0116: 'Sensore temperatura liquido raffreddamento – fuori range',
  P0117: 'Sensore temperatura liquido raffreddamento – segnale basso',
  P0118: 'Sensore temperatura liquido raffreddamento – segnale alto',
  P0120: 'Sensore posizione farfalla/pedale "A" – circuito',
  P0121: 'Sensore posizione farfalla/pedale "A" – fuori range',
  P0122: 'Sensore posizione farfalla/pedale "A" – segnale basso',
  P0123: 'Sensore posizione farfalla/pedale "A" – segnale alto',
  P0125: 'Temperatura motore insufficiente per il controllo in anello chiuso',
  P0128: 'Termostato: il motore non raggiunge la temperatura (termostato aperto?)',
  P0170: 'Correzione carburante (banco 1)',
  P0171: 'Miscela troppo magra (banco 1) – possibile presa d\'aria o debimetro',
  P0172: 'Miscela troppo ricca (banco 1)',
  P0174: 'Miscela troppo magra (banco 2)',
  P0175: 'Miscela troppo ricca (banco 2)',
  P0190: 'Sensore pressione rail – circuito',
  P0191: 'Sensore pressione rail – fuori range',
  P0192: 'Sensore pressione rail – segnale basso',
  P0193: 'Sensore pressione rail – segnale alto',
  P0217: 'Motore surriscaldato',
  P0219: 'Motore fuori giri (fuorigiri)',
  P0230: 'Pompa carburante – circuito primario',
  P0234: 'Turbo: sovrapressione',
  P0235: 'Sensore pressione turbo "A" – circuito',
  P0236: 'Sensore pressione turbo "A" – fuori range',
  P0237: 'Sensore pressione turbo "A" – segnale basso',
  P0238: 'Sensore pressione turbo "A" – segnale alto',
  P0299: 'Turbo: pressione insufficiente (sottoalimentazione)',
  // --- Accensione ---
  P0300: 'Mancate accensioni casuali / su più cilindri',
  P0325: 'Sensore di battito (detonazione) – circuito',
  P0335: 'Sensore albero motore (giri) – circuito',
  P0336: 'Sensore albero motore (giri) – fuori range',
  P0340: 'Sensore albero a camme – circuito',
  P0341: 'Sensore albero a camme – fuori range',
  P0380: 'Candelette (diesel) – circuito "A"',
  P0382: 'Candelette (diesel) – circuito "B"',
  // --- Emissioni ---
  P0400: 'Ricircolo gas di scarico (EGR) – flusso',
  P0401: 'EGR – flusso insufficiente',
  P0402: 'EGR – flusso eccessivo',
  P0403: 'EGR – circuito',
  P0404: 'EGR – fuori range / prestazioni',
  P0405: 'Sensore posizione EGR – segnale basso',
  P0406: 'Sensore posizione EGR – segnale alto',
  P0420: 'Efficienza catalizzatore sotto soglia (banco 1)',
  P0430: 'Efficienza catalizzatore sotto soglia (banco 2)',
  P0440: 'Sistema recupero vapori carburante (EVAP)',
  P0441: 'EVAP – flusso di spurgo errato',
  P0442: 'EVAP – piccola perdita (spesso tappo serbatoio)',
  P0455: 'EVAP – grande perdita (spesso tappo serbatoio)',
  P0456: 'EVAP – perdita molto piccola',
  P0470: 'Sensore pressione scarico – circuito',
  P0480: 'Ventola raffreddamento 1 – circuito',
  // --- Velocità, minimo, ingressi ---
  P0500: 'Sensore velocità veicolo',
  P0501: 'Sensore velocità veicolo – fuori range',
  P0505: 'Controllo del minimo',
  P0506: 'Minimo più basso del previsto',
  P0507: 'Minimo più alto del previsto',
  P0520: 'Sensore/interruttore pressione olio – circuito',
  P0524: 'Pressione olio motore troppo bassa',
  P0530: 'Sensore pressione refrigerante A/C – circuito',
  P0560: 'Tensione di sistema (batteria) anomala',
  P0562: 'Tensione di sistema (batteria) bassa',
  P0563: 'Tensione di sistema (batteria) alta',
  P0571: 'Interruttore pedale freno – circuito',
  P0579: 'Comandi cruise control – fuori range',
  // --- Centralina ---
  P0600: 'Comunicazione seriale interna centralina',
  P0601: 'Centralina – errore memoria (checksum)',
  P0602: 'Centralina – errore di programmazione',
  P0603: 'Centralina – memoria KAM (spesso dopo stacco batteria)',
  P0604: 'Centralina – errore RAM',
  P0605: 'Centralina – errore ROM',
  P0606: 'Centralina – processore',
  P0620: 'Alternatore – circuito di controllo',
  P0625: 'Alternatore – campo/eccitazione basso',
  P0626: 'Alternatore – campo/eccitazione alto',
  P0641: 'Tensione di riferimento sensori "A" – circuito aperto',
  P0651: 'Tensione di riferimento sensori "B" – circuito aperto',
  P0670: 'Centralina candelette – circuito',
  P0685: 'Relè alimentazione centralina – circuito',
  P0700: 'Centralina cambio: richiesta spia (leggi i codici del cambio)',
  P0705: 'Sensore posizione leva cambio – circuito',
  P0715: 'Sensore velocità ingresso cambio – circuito',
  P0720: 'Sensore velocità uscita cambio – circuito',
  P0730: 'Rapporto del cambio errato',
  P0740: 'Frizione convertitore di coppia – circuito',
  // --- P2xxx diesel / altro ---
  P2002: 'Filtro antiparticolato (DPF) – efficienza sotto soglia',
  P200A: 'Sistema riduzione NOx',
  P2263: 'Sistema turbo – prestazioni',
  P2279: 'Presa d\'aria in aspirazione',
  P242F: 'Filtro antiparticolato (DPF) – accumulo di ceneri',
  P2452: 'Sensore pressione differenziale DPF – circuito',
  P2453: 'Sensore pressione differenziale DPF – fuori range',
  P2454: 'Sensore pressione differenziale DPF – segnale basso',
  P2455: 'Sensore pressione differenziale DPF – segnale alto',
  P2458: 'Filtro antiparticolato (DPF) – durata rigenerazione',
  P2459: 'Filtro antiparticolato (DPF) – rigenerazioni troppo frequenti',
  P2463: 'Filtro antiparticolato (DPF) – accumulo eccessivo di particolato',
  P2509: 'Alimentazione centralina – perdita intermittente',
  // --- Ford (specifici) ---
  P1000: 'Ford: test di autodiagnosi non ancora completati (NON è un guasto)',
  P1260: 'Ford: antifurto attivo – avviamento disabilitato',
  B1318: 'Ford (modelli più vecchi): tensione batteria bassa',
  B1342: 'Ford (modelli più vecchi): centralina guasta',
  B1676: 'Ford (modelli più vecchi): tensione batteria fuori range',
  B2477: 'Ford: configurazione del modulo non valida',
  U2100: 'Configurazione iniziale del modulo non completata',
  U2101: 'Configurazione del modulo non compatibile',
  U3000: 'Centralina: guasto interno o generico',
  U3003: 'Tensione batteria (alimentazione del modulo) fuori range',
  // --- Rete di comunicazione ---
  U0001: 'Rete CAN alta velocità – guasto',
  U0002: 'Rete CAN alta velocità – prestazioni',
  U0010: 'Rete CAN media velocità – guasto',
  U0028: 'Rete di comunicazione veicolo "A"',
  U0073: 'Rete di comunicazione: modulo "spento" dal bus (bus off)',
  U0100: 'Comunicazione persa con centralina motore',
  U0101: 'Comunicazione persa con centralina cambio',
  U0102: 'Comunicazione persa con riduttore/trazione integrale',
  U0104: 'Comunicazione persa con cruise control',
  U0121: 'Comunicazione persa con ABS',
  U0122: 'Comunicazione persa con controllo stabilità',
  U0126: 'Comunicazione persa con sensore angolo sterzo',
  U0131: 'Comunicazione persa con servosterzo',
  U0140: 'Comunicazione persa con centralina carrozzeria (BCM)',
  U0151: 'Comunicazione persa con centralina airbag',
  U0155: 'Comunicazione persa con quadro strumenti',
  U0159: 'Comunicazione persa con sensori di parcheggio',
  U0164: 'Comunicazione persa con climatizzatore',
  U0184: 'Comunicazione persa con autoradio',
  U0212: 'Comunicazione persa con piantone sterzo',
  U0235: 'Comunicazione persa con radar cruise adattivo',
  U0300: 'Software delle centraline non compatibile',
  U0401: 'Dati non validi ricevuti dalla centralina motore',
  U0402: 'Dati non validi ricevuti dalla centralina cambio',
  U0415: 'Dati non validi ricevuti dall\'ABS',
  U0418: 'Dati non validi ricevuti dall\'impianto freni',
  U0420: 'Dati non validi ricevuti dal servosterzo',
  U0422: 'Dati non validi ricevuti dalla centralina carrozzeria',
  U0423: 'Dati non validi ricevuti dal quadro strumenti',
  U0428: 'Dati non validi ricevuti dal sensore angolo sterzo',
  // --- Telaio (significati comuni) ---
  C0035: 'Sensore velocità ruota anteriore sinistra – circuito',
  C0040: 'Sensore velocità ruota anteriore destra – circuito',
  C0045: 'Sensore velocità ruota posteriore sinistra – circuito',
  C0050: 'Sensore velocità ruota posteriore destra – circuito',
};

// Codici generati per serie (cilindri, sonde lambda)
const O2_FAULTS = ['circuito', 'tensione bassa', 'tensione alta', 'risposta lenta', 'nessuna attività', 'riscaldatore – circuito'];
// le serie usano numeri decimali consecutivi: P0130..P0135, P0136..P0141 ecc.
const O2_BASES = [[130, 'B1S1'], [136, 'B1S2'], [142, 'B1S3'], [150, 'B2S1'], [156, 'B2S2'], [162, 'B2S3']];
const SERIES = [
  [301, 312, 300, n => `Mancata accensione cilindro ${n}`],
  [201, 212, 200, n => `Iniettore cilindro ${n} – circuito`],
  [351, 362, 350, n => `Bobina di accensione cilindro ${n} – circuito`],
  [671, 682, 670, n => `Candeletta cilindro ${n} – circuito`],
];

function generated(code) {
  if (!/^P0\d{3}$/.test(code)) return null;
  const dec = parseInt(code.slice(2), 10);
  for (const [base, pos] of O2_BASES) {
    if (dec >= base && dec < base + 6) return `Sonda lambda ${pos} – ${O2_FAULTS[dec - base]}`;
  }
  for (const [from, to, off, f] of SERIES) {
    if (dec >= from && dec <= to) return f(dec - off);
  }
  return null;
}

function category(code) {
  const t = code[0], d1 = code[1], d2 = code[2];
  if (t === 'P') {
    if (d1 === '1' || d1 === '3') return 'Motore – codice specifico del costruttore';
    const g = { '0': 'Dosaggio aria/carburante', '1': 'Dosaggio aria/carburante', '2': 'Iniettori / dosaggio carburante', '3': 'Accensione o mancate accensioni', '4': 'Controllo emissioni', '5': 'Velocità, minimo, ingressi', '6': 'Centralina e uscite', '7': 'Cambio', '8': 'Cambio', '9': 'Cambio', 'A': 'Sistema ibrido' };
    return 'Motore/cambio (generico) – ' + (g[d2] || 'altro');
  }
  if (t === 'C') return d1 === '0' ? 'Telaio (generico): freni/ABS, sterzo, sospensioni' : 'Telaio – codice specifico del costruttore (freni/ABS, sterzo, sospensioni, pneumatici)';
  if (t === 'B') return d1 === '0' ? 'Carrozzeria (generico): airbag, clima, luci, porte' : 'Carrozzeria – codice specifico del costruttore (luci, porte, clima, comfort, telecamere)';
  if (t === 'U') return d1 === '0' ? 'Rete di comunicazione tra centraline (generico)' : 'Rete/alimentazione centraline – codice specifico del costruttore';
  return '';
}

/** @param {string} code es. "P0420" (senza sottotipo) */
export function describeDTC(code) {
  const c = code.toUpperCase().slice(0, 5);
  return T[c] || generated(c) || category(c);
}

export function isKnownDTC(code) {
  const c = code.toUpperCase().slice(0, 5);
  return !!(T[c] || generated(c));
}

// Tipo di guasto (terzo byte dei codici UDS, es. U3003:16)
const FTB = {
  0x00: 'nessun dettaglio', 0x01: 'guasto elettrico generico', 0x02: 'guasto del segnale', 0x03: 'segnale PWM/frequenza', 0x04: 'guasto interno del sistema',
  0x05: 'programmazione del sistema', 0x06: 'errore di algoritmo', 0x07: 'guasto meccanico', 0x08: 'errore di segnale/messaggio sul bus', 0x09: 'guasto del componente',
  0x11: 'cortocircuito verso massa', 0x12: 'cortocircuito verso positivo', 0x13: 'circuito aperto', 0x14: 'corto a massa o circuito aperto', 0x15: 'corto al positivo o circuito aperto',
  0x16: 'tensione sotto soglia', 0x17: 'tensione sopra soglia', 0x18: 'corrente sotto soglia', 0x19: 'corrente sopra soglia', 0x1a: 'resistenza sotto soglia', 0x1b: 'resistenza sopra soglia',
  0x1c: 'tensione fuori range', 0x1d: 'corrente fuori range', 0x1e: 'resistenza fuori range', 0x1f: 'circuito intermittente',
  0x21: 'segnale troppo basso', 0x22: 'segnale troppo alto', 0x23: 'segnale bloccato basso', 0x24: 'segnale bloccato alto', 0x25: 'forma del segnale errata',
  0x26: 'segnale varia troppo lentamente', 0x27: 'segnale varia troppo velocemente', 0x28: 'offset del segnale errato', 0x29: 'segnale non valido', 0x2a: 'segnale bloccato', 0x2f: 'segnale irregolare',
  0x31: 'nessun segnale', 0x41: 'checksum errato', 0x42: 'memoria guasta', 0x44: 'memoria dati guasta', 0x45: 'memoria programma guasta', 0x46: 'memoria calibrazione guasta',
  0x47: 'watchdog / sicurezza processore', 0x48: 'software di supervisione', 0x49: 'guasto elettronico interno', 0x4a: 'componente montato errato', 0x4b: 'surriscaldamento',
  0x51: 'non programmato', 0x52: 'non attivato', 0x53: 'disattivato', 0x54: 'calibrazione mancante', 0x55: 'non configurato', 0x56: 'configurazione non valida', 0x57: 'configurazione non valida',
  0x61: 'calcolo del segnale fallito', 0x62: 'confronto tra segnali fallito', 0x63: 'tempo di protezione superato', 0x64: 'segnale non plausibile', 0x65: 'segnale con troppe variazioni',
  0x66: 'segnale errato dopo un evento', 0x67: 'segnale errato dopo un evento', 0x68: 'informazione di evento',
  0x71: 'attuatore bloccato', 0x72: 'attuatore bloccato aperto', 0x73: 'attuatore bloccato chiuso', 0x74: 'attuatore slitta', 0x75: 'arresto di emergenza', 0x76: 'posizione di montaggio errata',
  0x77: 'posizione comandata non raggiungibile', 0x78: 'allineamento/regolazione errati (calibrazione)', 0x79: 'collegamento meccanico guasto', 0x7a: 'perdita di fluido', 0x7b: 'livello fluido basso',
  0x81: 'dati non validi ricevuti', 0x82: 'contatore messaggi errato', 0x83: 'checksum messaggio errato', 0x84: 'segnale sotto range', 0x85: 'segnale sopra range',
  0x86: 'segnale non valido', 0x87: 'messaggio mancante', 0x88: 'bus spento (bus off)', 0x8f: 'dati irregolari',
  0x91: 'parametro fuori norma', 0x92: 'prestazioni o risultato errati', 0x93: 'nessuna attività', 0x94: 'funzionamento inatteso', 0x95: 'montaggio errato',
  0x96: 'guasto interno del componente', 0x97: 'componente bloccato o ostruito', 0x98: 'componente surriscaldato',
};
export function describeFTB(b) { return FTB[b] || ''; }

/** Stato codice UDS (byte di stato) → etichette in italiano */
export function describeStatus(st) {
  const out = [];
  if (st & 0x01) out.push('attivo ora');
  if (st & 0x08) out.push('memorizzato');
  if (st & 0x04) out.push('in attesa');
  if (st & 0x80) out.push('accende una spia');
  if (!(st & 0x01) && !(st & 0x08) && !(st & 0x04) && (st & 0x20)) out.push('verificatosi in passato');
  return out;
}

/** 2 = grave (attivo), 1 = da controllare, 0 = informativo */
export function statusLevel(st) {
  if (st & 0x01) return 2;
  if (st & 0x8c) return 1;
  return 0;
}
