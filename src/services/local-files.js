/**
 * Local binary storage (IndexedDB) for files too large for localStorage — the optional
 * GLB character model. Everything stays in this browser; nothing is uploaded.
 */
const DB = 'tsa-local-files', STORE = 'files';

function open() {
  return new Promise((res, rej) => {
    if (!('indexedDB' in window)) { rej(new Error('IndexedDB unavailable')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { res(req?.result); db.close(); };
    t.onerror = () => { rej(t.error); db.close(); };
  });
}
export const putFile = (key, blob) => tx('readwrite', (s) => s.put(blob, key));
export const getFile = (key) => tx('readonly', (s) => s.get(key));
export const deleteFile = (key) => tx('readwrite', (s) => s.delete(key));
