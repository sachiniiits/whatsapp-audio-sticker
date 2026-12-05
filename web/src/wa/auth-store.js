// Baileys auth state persisted in this browser's IndexedDB. The WhatsApp login never leaves
// the device; clearing it (unlink) deletes everything.
import { BufferJSON, initAuthCreds, proto } from 'baileys';
import { clear, createStore, del, get, set, setMany } from 'idb-keyval';

const db = createStore('sound-sticker', 'whatsapp-auth');
const encode = (value) => JSON.stringify(value, BufferJSON.replacer);
const decode = (text) => (text == null ? undefined : JSON.parse(text, BufferJSON.reviver));

export async function hasSavedLogin() {
  const creds = decode(await get('creds', db));
  return Boolean(creds?.registered);
}

export async function loadAuthState() {
  const creds = decode(await get('creds', db)) || initAuthCreds();
  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const out = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = decode(await get(`${type}:${id}`, db));
              if (value && type === 'app-state-sync-key') value = proto.Message.AppStateSyncKeyData.fromObject(value);
              out[id] = value;
            }),
          );
          return out;
        },
        set: async (data) => {
          const writes = [];
          const deletes = [];
          for (const type of Object.keys(data)) {
            for (const id of Object.keys(data[type])) {
              const value = data[type][id];
              if (value) writes.push([`${type}:${id}`, encode(value)]);
              else deletes.push(`${type}:${id}`);
            }
          }
          if (writes.length) await setMany(writes, db);
          await Promise.all(deletes.map((k) => del(k, db)));
        },
      },
    },
    saveCreds: () => set('creds', encode(creds), db),
  };
}

export const clearAuthState = () => clear(db);
