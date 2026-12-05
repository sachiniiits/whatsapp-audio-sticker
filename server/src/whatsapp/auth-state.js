import fs from 'node:fs/promises';
import { initAuthCreds, proto, useMultiFileAuthState } from 'baileys';

/**
 * Baileys auth state kept only in memory. Lost on unlink, idle timeout or restart,
 * which matches the reference site's privacy promise ("not saved to disk").
 */
export function makeMemoryAuthState() {
  const creds = initAuthCreds();
  const store = new Map();
  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          for (const id of ids) {
            let value = store.get(`${type}:${id}`);
            if (value && type === 'app-state-sync-key') {
              value = proto.Message.AppStateSyncKeyData.fromObject(value);
            }
            data[id] = value;
          }
          return data;
        },
        set: async (data) => {
          for (const type of Object.keys(data)) {
            for (const id of Object.keys(data[type])) {
              const value = data[type][id];
              if (value) store.set(`${type}:${id}`, value);
              else store.delete(`${type}:${id}`);
            }
          }
        },
      },
    },
    saveCreds: async () => {},
    clear: async () => store.clear(),
  };
}

/** File-backed auth state (used by the CLI tools and when PERSIST_LOGINS=true). */
export async function makeFileAuthState(folder) {
  const { state, saveCreds } = await useMultiFileAuthState(folder);
  return {
    state,
    saveCreds,
    clear: async () => fs.rm(folder, { recursive: true, force: true }),
  };
}
