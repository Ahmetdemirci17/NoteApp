// Native IndexedDB local store for offline-first Desktop PWA (zero dependencies)

const DB_NAME = "vela-notes-rails-db";
const DB_VERSION = 1;

let dbPromise = null;

function openVelaDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("notes")) db.createObjectStore("notes", { keyPath: "id" });
      if (!db.objectStoreNames.contains("folders")) db.createObjectStore("folders", { keyPath: "id" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
      if (!db.objectStoreNames.contains("pendingOps")) db.createObjectStore("pendingOps", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function loadAllLocal() {
  const db = await openVelaDB();
  const tx = db.transaction(["notes", "folders", "meta"], "readonly");
  const [notes, folders, lastSyncRow] = await Promise.all([
    reqToPromise(tx.objectStore("notes").getAll()),
    reqToPromise(tx.objectStore("folders").getAll()),
    reqToPromise(tx.objectStore("meta").get("lastSyncAt"))
  ]);
  return {
    notes: notes || [],
    folders: folders || [],
    lastSyncAt: lastSyncRow && typeof lastSyncRow.value === "number" ? lastSyncRow.value : 0
  };
}

export async function saveLocalNote(note, queueSync = true) {
  const db = await openVelaDB();
  const tx = db.transaction(["notes", "pendingOps"], "readwrite");
  tx.objectStore("notes").put(note);
  if (queueSync) {
    tx.objectStore("pendingOps").put({ id: `note:${note.id}`, entity: "note", queuedAt: Date.now() });
  }
  await txDone(tx);
}

export async function saveLocalFolder(folder, queueSync = true) {
  const db = await openVelaDB();
  const tx = db.transaction(["folders", "pendingOps"], "readwrite");
  tx.objectStore("folders").put(folder);
  if (queueSync) {
    tx.objectStore("pendingOps").put({ id: `folder:${folder.id}`, entity: "folder", queuedAt: Date.now() });
  }
  await txDone(tx);
}

export async function getPendingOps() {
  const db = await openVelaDB();
  const tx = db.transaction("pendingOps", "readonly");
  return (await reqToPromise(tx.objectStore("pendingOps").getAll())) || [];
}

export async function clearPendingOps(ids) {
  const db = await openVelaDB();
  const tx = db.transaction("pendingOps", "readwrite");
  for (const id of ids) tx.objectStore("pendingOps").delete(id);
  await txDone(tx);
}

export async function setLastSyncAt(timestamp) {
  const db = await openVelaDB();
  const tx = db.transaction("meta", "readwrite");
  tx.objectStore("meta").put({ key: "lastSyncAt", value: timestamp });
  await txDone(tx);
}

export async function deleteLocalNotePermanently(noteId) {
  const db = await openVelaDB();
  const tx = db.transaction(["notes", "pendingOps"], "readwrite");
  tx.objectStore("notes").delete(noteId);
  tx.objectStore("pendingOps").delete(`note:${noteId}`);
  await txDone(tx);
}

export async function deleteLocalNotesPermanently(noteIds) {
  if (!noteIds || noteIds.length === 0) return;
  const db = await openVelaDB();
  const tx = db.transaction(["notes", "pendingOps"], "readwrite");
  for (const id of noteIds) {
    tx.objectStore("notes").delete(id);
    tx.objectStore("pendingOps").delete(`note:${id}`);
  }
  await txDone(tx);
}

export async function clearAllLocal() {
  const db = await openVelaDB();
  const tx = db.transaction(["notes", "folders", "meta", "pendingOps"], "readwrite");
  tx.objectStore("notes").clear();
  tx.objectStore("folders").clear();
  tx.objectStore("meta").clear();
  tx.objectStore("pendingOps").clear();
  await txDone(tx);
}
