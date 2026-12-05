'use strict';

const GHG_Vault = (() => {
  let _dbPromise = null;

  function openDB() {
    if (_dbPromise) return _dbPromise;

    _dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        _dbPromise = null;
        reject(new Error('Browser tidak mendukung IndexedDB.'));
        return;
      }

      const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);

      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
          const store = db.createObjectStore(VAULT_STORE_NAME, { keyPath: 'mediaId' });
          store.createIndex('reportId', 'reportId', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        _dbPromise = null;
        reject(req.error || new Error('Gagal membuka IndexedDB.'));
      };
    });

    return _dbPromise;
  }

  async function saveEncryptedMedia(record) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx    = db.transaction(VAULT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const req   = store.put(record);

      req.onsuccess = () => resolve(record.mediaId);
      req.onerror   = () => reject(req.error || new Error('Gagal menyimpan berkas .enc ke IndexedDB.'));
    });
  }

  async function getEncryptedMedia(mediaId) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx    = db.transaction(VAULT_STORE_NAME, 'readonly');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const req   = store.get(mediaId);

      req.onsuccess = () => resolve(req.result || null);
      req.onerror   = () => reject(req.error || new Error('Gagal membaca berkas .enc dari IndexedDB.'));
    });
  }

  async function deleteEncryptedMedia(mediaId) {
    if (!mediaId) return;
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx    = db.transaction(VAULT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const req   = store.delete(mediaId);

      req.onsuccess = () => resolve(true);
      req.onerror   = () => reject(req.error || new Error('Gagal menghapus berkas .enc dari IndexedDB.'));
    });
  }

  async function getVaultStats() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx    = db.transaction(VAULT_STORE_NAME, 'readonly');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const req   = store.getAll();

      req.onsuccess = () => {
        const items      = req.result || [];
        const totalBytes = items.reduce((sum, item) => sum + (item.encryptedSize || 0), 0);
        resolve({
          count: items.length,
          totalBytes,
        });
      };
      req.onerror = () => reject(req.error);
    });
  }

  return {
    saveEncryptedMedia,
    getEncryptedMedia,
    deleteEncryptedMedia,
    getVaultStats,
  };
})();