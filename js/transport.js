// Collegamento Bluetooth LE agli adattatori ELM327 (Web Bluetooth).
// iPhone: funziona nel browser gratuito "Bluefy". Android: Chrome.

const SERVICES = [
  0xfff0, 0xffe0, 0x18f0, 0xffe5,
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

export class BleTransport {
  constructor() {
    this.onData = null;
    this.onDisconnect = null;
    this.name = 'Adattatore';
  }

  async connect() {
    if (!navigator.bluetooth) {
      throw new Error("Bluetooth non disponibile in questo browser. Su iPhone apri questa pagina nell'app gratuita Bluefy, su Android usa Chrome.");
    }
    this.device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
    this.name = this.device.name || 'Adattatore OBD';
    this.device.addEventListener('gattserverdisconnected', () => this.onDisconnect && this.onDisconnect());
    const server = await this.device.gatt.connect();

    let services = [];
    try { services = await server.getPrimaryServices(); } catch (e) { /* alcuni browser non lo supportano */ }
    if (!services.length) {
      for (const s of SERVICES) { try { services.push(await server.getPrimaryService(s)); } catch (e) { /* assente */ } }
    }
    for (const svc of services) {
      let chars = [];
      try { chars = await svc.getCharacteristics(); } catch (e) { continue; }
      const rx = chars.find(c => c.properties.notify || c.properties.indicate);
      const tx = chars.find(c => c.properties.write || c.properties.writeWithoutResponse);
      if (rx && tx) { this.rx = rx; this.tx = tx; break; }
    }
    if (!this.tx) throw new Error("Adattatore non riconosciuto: non ho trovato un canale dati compatibile ELM327.");

    this.dec = new TextDecoder();
    this.rx.addEventListener('characteristicvaluechanged', e => {
      const s = this.dec.decode(e.target.value, { stream: true });
      if (this.onData) this.onData(s);
    });
    await this.rx.startNotifications();
  }

  async write(text) {
    const bytes = new TextEncoder().encode(text);
    const noResp = this.tx.properties.writeWithoutResponse && this.tx.writeValueWithoutResponse;
    for (let i = 0; i < bytes.length; i += 20) {
      const chunk = bytes.slice(i, i + 20);
      if (noResp) await this.tx.writeValueWithoutResponse(chunk);
      else if (this.tx.writeValueWithResponse) await this.tx.writeValueWithResponse(chunk);
      else await this.tx.writeValue(chunk);
    }
  }

  async disconnect() {
    try { if (this.device && this.device.gatt.connected) this.device.gatt.disconnect(); } catch (e) { /* già scollegato */ }
  }
}
