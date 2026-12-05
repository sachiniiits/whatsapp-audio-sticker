// Browser stand-in for the `ws` package, exposing the small EventEmitter surface Baileys uses.
// The browser sets the Origin header itself (WhatsApp accepts any origin for the handshake).
import { EventEmitter } from 'events';
import { Buffer } from 'buffer';

export default class WebSocket extends EventEmitter {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  constructor(url) {
    super();
    this.ws = new globalThis.WebSocket(url);
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => this.emit('open');
    this.ws.onmessage = (ev) => this.emit('message', typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data));
    this.ws.onerror = () => this.emit('error', new Error('WebSocket error'));
    this.ws.onclose = (ev) => this.emit('close', ev.code, Buffer.from(ev.reason || ''));
  }

  get readyState() {
    return this.ws.readyState;
  }

  send(data, cb) {
    try {
      this.ws.send(data);
      cb?.();
    } catch (err) {
      cb?.(err);
    }
  }

  close() {
    this.ws.close();
  }

  terminate() {
    this.ws.close();
  }
}
