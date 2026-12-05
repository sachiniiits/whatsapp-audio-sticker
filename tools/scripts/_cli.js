// Shared helpers for the command-line tools.
import path from 'node:path';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { TOOLS_ROOT } from '../src/config.js';
import { makeFileAuthState } from '../src/whatsapp/auth-state.js';
import { WhatsAppConnection } from '../src/whatsapp/connection.js';

export function parseArgs(argv = process.argv.slice(2)) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith('--')) flags[k] = argv[++i];
      else flags[k] = true;
    } else positional.push(a);
  }
  return { positional, flags };
}

export const cliLogger = (level = process.env.LOG_LEVEL || 'warn') => pino({ level });

/**
 * Connect with a login saved under tools/.auth/<name>. Shows a QR in the terminal the
 * first time. Resolves once WhatsApp is connected.
 */
export async function connectCli({ authName = 'cli', logger = cliLogger(), onConnection } = {}) {
  const folder = path.join(TOOLS_ROOT, '.auth', authName);
  const conn = new WhatsAppConnection({ createAuth: () => makeFileAuthState(folder), logger, browserName: 'WhatsApp Audio Stickers CLI' });
  onConnection?.(conn);
  await new Promise((resolve, reject) => {
    conn.on('qr', (qr) => {
      if (!qr) return;
      console.log('\nScan this with WhatsApp → Linked devices → Link a device:\n');
      qrcode.generate(qr, { small: true });
    });
    conn.on('status', (s) => {
      console.log(`[whatsapp] ${s.state}: ${s.message}`);
      if (s.state === 'connected') resolve();
      if (s.state === 'error' || (s.state === 'disconnected' && /expired|logged out/i.test(s.message))) reject(new Error(s.message));
    });
    conn.connect().catch(reject);
  });
  return conn;
}
