/* Sesión de frase maestra: cifra la frase en sessionStorage con una clave
   AES-GCM no extraíble guardada en IndexedDB. No almacena texto en claro.
   La sesión se ata al UID, vive en la pestaña actual y se destruye al cerrar
   sesión, cambiar de cuenta, bloquear o cambiar la frase maestra. */
(() => {
  "use strict";
  const DB_NAME = "sd_phrase_vault";
  const STORE = "keys";
  const KEY_ID = "session";
  const SS_KEY = "sd.phrase.vault";
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error("IndexedDB no disponible")); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("IndexedDB no disponible"));
    });
    return dbPromise;
  }
  function readKey(db) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(KEY_ID);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error("No se pudo leer la clave"));
    });
  }
  function writeKey(db, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(key, KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("No se pudo guardar la clave"));
    });
  }
  function deleteKey(db) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("No se pudo borrar la clave"));
    });
  }
  async function getKey(create) {
    const db = await openDB();
    let key = await readKey(db);
    if (!key && create) {
      key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      await writeKey(db, key);
    }
    return key || null;
  }
  function b64(buffer) {
    const bytes = new Uint8Array(buffer);
    let out = "";
    for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return btoa(out);
  }
  function unb64(text) {
    const raw = atob(text);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function clearStorage() {
    try { sessionStorage.removeItem(SS_KEY); } catch (e) {}
  }
  async function clearAll() {
    clearStorage();
    try { const db = await openDB(); await deleteKey(db); } catch (e) {}
  }
  async function save(phrase, uid) {
    if (!phrase || !uid) return false;
    try {
      if (!window.crypto || !crypto.subtle) return false;
      const key = await getKey(true);
      if (!key) return false;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(String(phrase)));
      sessionStorage.setItem(SS_KEY, JSON.stringify({ v: 1, u: String(uid), iv: b64(iv), c: b64(cipher) }));
      return true;
    } catch (e) { return false; }
  }
  async function load(uid) {
    if (!uid) { await clearAll(); return ""; }
    try {
      const raw = sessionStorage.getItem(SS_KEY);
      if (!raw) return "";
      if (!window.crypto || !crypto.subtle) return "";
      const data = JSON.parse(raw);
      if (!data || data.v !== 1 || data.u !== String(uid) || !data.iv || !data.c) { await clearAll(); return ""; }
      const key = await getKey(false);
      if (!key) { await clearAll(); return ""; }
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(data.iv) }, key, unb64(data.c));
      return new TextDecoder().decode(plain);
    } catch (e) { await clearAll(); return ""; }
  }
  window.PhraseVault = { save, load, clear: clearAll, clearAll };
})();
