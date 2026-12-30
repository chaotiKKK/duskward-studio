// Local-only storage for photo models and imported GLB files (IndexedDB).
// Records stay on this device. Nothing here is sent to any server.

const DB_NAME = 'duskward-photos';
const STORE = 'models';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Local storage is not available in this browser.')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open local storage.'));
  });
}

async function tx(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const store = t.objectStore(STORE);
      let result;
      try { result = fn(store); } catch (err) { reject(err); return; }
      t.oncomplete = () => resolve(result && result.__req ? result.__req.result : result);
      t.onerror = () => reject(t.error || new Error('Local storage error.'));
      t.onabort = () => reject(t.error || new Error('Local storage cancelled.'));
    });
  } finally { try { db.close(); } catch (_) { /* ignore */ } }
}

export function putPhotoRecord(record) {
  return tx('readwrite', (store) => { store.put(record); });
}

export function getPhotoRecord(id) {
  return tx('readonly', (store) => ({ __req: store.get(id) }));
}

export function deletePhotoRecord(id) {
  return tx('readwrite', (store) => { store.delete(id); });
}

export function listPhotoRecords() {
  return tx('readonly', (store) => ({ __req: store.getAll() }));
}
