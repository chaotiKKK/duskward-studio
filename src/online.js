import { firebaseEnabled, auth, db } from './firebase.js';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc, getDocs, query, where, limit, serverTimestamp, deleteDoc, updateDoc, doc } from 'firebase/firestore';

export function isOnlineEnabled() {
  return firebaseEnabled && !!auth && !!db && typeof navigator !== 'undefined' && navigator.onLine;
}

let currentUser = null;
export function getCurrentUser() { return currentUser; }

export async function ensureSignedIn() {
  if (!firebaseEnabled || !auth) return null;
  if (currentUser) return currentUser;
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      unsub();
      if (u) { currentUser = u; resolve(u); return; }
      try { const cred = await signInAnonymously(auth); currentUser = cred.user; resolve(cred.user); }
      catch (_) { resolve(null); }
    });
  });
}

export async function saveCreatureOnline(cfg, { isPublic = true } = {}) {
  if (!isOnlineEnabled()) return null;
  const user = await ensureSignedIn();
  if (!user) return null;
  const ref = await addDoc(collection(db, 'creatures'), {
    ownerId: user.uid,
    ownerName: (cfg && cfg.ownerName) || 'Anonymous',
    name: (cfg && cfg.name) || 'Creature',
    prompt: (cfg && cfg.prompt) || '',
    config: cfg || {},
    isPublic,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function fetchPublicCreatures(max = 40) {
  if (!isOnlineEnabled()) return [];
  const q = query(collection(db, 'creatures'), where('isPublic', '==', true), limit(max));
  const snap = await getDocs(q);
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  rows.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  return rows;
}

export async function deleteCreatureOnline(id) {
  if (!isOnlineEnabled() || !id) return false;
  const user = await ensureSignedIn();
  if (!user) return false;
  try { await deleteDoc(doc(db, 'creatures', id)); return true; }
  catch (_) { return false; }
}

export async function updateCreatureOnline(id, cfg) {
  if (!isOnlineEnabled() || !id) return false;
  const user = await ensureSignedIn();
  if (!user) return false;
  try {
    await updateDoc(doc(db, 'creatures', id), {
      name: (cfg && cfg.name) || 'Creature',
      prompt: (cfg && cfg.prompt) || '',
      config: cfg || {},
      isPublic: true,
    });
    return true;
  } catch (_) { return false; }
}

export async function syncLocalCreatures(list) {
  if (!isOnlineEnabled()) return 0;
  let n = 0;
  for (const c of (list || [])) {
    if (c._synced) continue;
    const id = await saveCreatureOnline(c, { isPublic: !!c.shared });
    if (id) { c._synced = true; c._remoteId = id; n++; }
  }
  return n;
}