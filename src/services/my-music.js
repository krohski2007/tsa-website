/**
 * An admin's own music: audio files kept in this browser's IndexedDB.
 * Nothing here is uploaded; only the person who added a file can hear it, on this device.
 */
const DB = 'tsa-music';
const STORE = 'tracks';
export const MY_MUSIC_MAX_BYTES = 40 * 1024 * 1024;

let opening;
function open() {
  if (!('indexedDB' in globalThis)) return Promise.reject(new Error('IndexedDB unavailable'));
  opening ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = null; reject(request.error); };
  });
  return opening;
}

async function run(mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const result = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(result.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Every saved track, oldest first: { id, title, type, size, added, blob }. */
export async function myTracks() {
  const list = await run('readonly', (store) => store.getAll());
  return (list || []).sort((a, b) => a.added - b.added);
}

/** Saves one audio file and returns the stored track. */
export async function addMyTrack(file) {
  const track = {
    id: `mine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    title: file.name.replace(/\.[^.]+$/, '').trim() || file.name,
    type: file.type, size: file.size, added: Date.now(), blob: file,
  };
  await run('readwrite', (store) => store.put(track));
  return track;
}

export const deleteMyTrack = (id) => run('readwrite', (store) => store.delete(id));
