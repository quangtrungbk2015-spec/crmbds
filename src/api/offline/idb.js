// IndexedDB storage for the offline cache: one database per account on this device.
const PREFIX = 'so-tay-offline-';
const dbName = userId => `${PREFIX}${userId}`;

function request(req) {
  return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
}
function open(userId) {
  const req = indexedDB.open(dbName(userId), 1);
  req.onupgradeneeded = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('rows')) db.createObjectStore('rows');
    if (!db.objectStoreNames.contains('state')) db.createObjectStore('state');
  };
  return request(req);
}

export function idbPersist(userId) {
  const db = open(userId);
  let queue = Promise.resolve();
  return {
    async read() {
      const conn = await db;
      const tx = conn.transaction(['rows', 'state'], 'readonly');
      const [keys, values, outbox, meta] = await Promise.all([
        request(tx.objectStore('rows').getAllKeys()), request(tx.objectStore('rows').getAll()),
        request(tx.objectStore('state').get('outbox')), request(tx.objectStore('state').get('meta')),
      ]);
      const rows = {};
      keys.forEach((k, i) => { const name = String(k).slice(0, String(k).indexOf(':')); (rows[name] ||= []).push(values[i]); });
      return { rows, outbox: outbox || [], meta: meta || {} };
    },
    // Writes are queued so they land in the order they were made.
    write({ rows, outbox, meta }) {
      const outboxCopy = structuredClone(outbox), metaCopy = structuredClone(meta);
      queue = queue.then(async () => {
        const conn = await db;
        const tx = conn.transaction(['rows', 'state'], 'readwrite');
        const store = tx.objectStore('rows');
        for (const [k, row] of rows) { if (row) store.put(row, k); else store.delete(k); }
        tx.objectStore('state').put(outboxCopy, 'outbox');
        tx.objectStore('state').put(metaCopy, 'meta');
        await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
      }).catch(() => { /* A later write carries the full outbox again. */ });
      return queue;
    },
    async close() { (await db).close(); },
  };
}

// Removes the cache of one account, or of every account except `keepUserId`.
export async function deleteOfflineData(userId = '', keepUserId = '') {
  const names = userId ? [dbName(userId)]
    : typeof indexedDB.databases === 'function' ? (await indexedDB.databases()).map(d => d.name || '').filter(n => n.startsWith(PREFIX) && n !== dbName(keepUserId)) : [];
  await Promise.all(names.map(name => new Promise(resolve => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = req.onerror = req.onblocked = () => resolve(undefined);
  })));
}
