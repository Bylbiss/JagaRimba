/**
 * =============================================================================
 * GeoHotspot Guard — cryptoModule.js (Fase 2)
 * Modul Kriptografi Web Crypto API:
 * 1. Role-Based Access Control (PBKDF2 + RSA-OAEP Private Key Vault)
 * 2. Enkripsi Teks/Catatan (AES-256-GCM + RSA-OAEP Envelope)
 * 3. Hybrid Envelope Encryption Multimedia Foto/Audio/Video (AES-256-GCM + RSA-OAEP)
 * 4. Verifikasi Integritas File & Teks (SHA-256 Digest)
 * =============================================================================
 */

'use strict';

const GHG_Crypto = (() => {
  const VAULT_META_KEY   = 'ghg_bpbd_crypto_vault_v2';
  const SESSION_AUTH_KEY = 'ghg_officer_session_v2';

  // Akun petugas resmi untuk purwarupa (password diverifikasi lewat derivasi PBKDF2)
  const OFFICER_ACCOUNTS = [
    {
      username: 'admin_bpbd',
      password: 'bpbd2026',
      fullName: 'Komandan Posko BPBD',
      unit: 'Pusdalops BPBD Karhutla',
      role: 'admin',
    },
    {
      username: 'petugas_agni',
      password: 'agni2026',
      fullName: 'Regu Manggala Agni',
      unit: 'Daops Manggala Agni KLHK',
      role: 'officer',
    },
  ];

  // Kunci privat hanya hidup di memori selama sesi login petugas aktif
  let _bpbdPublicKey      = null;
  let _bpbdPublicJwk      = null;
  let _unlockedPrivateKey = null;
  let _currentOfficer     = null;

  /* ---------------------------------------------------------------------------
     Utilitas Konversi Biner <-> Base64 / Hex (Aman untuk ArrayBuffer Besar)
     --------------------------------------------------------------------------- */
  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
  }

  function base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function arrayBufferToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async function computeSHA256(arrayBuffer) {
    const digest = await window.crypto.subtle.digest('SHA-256', arrayBuffer);
    return arrayBufferToHex(digest);
  }

  function ensureSecureCrypto() {
    if (!window.isSecureContext || !window.crypto || !window.crypto.subtle) {
      throw new Error(
        'Web Crypto API membutuhkan Secure Context (http://localhost atau HTTPS). Jalankan lewat Live Server.'
      );
    }
  }

  /* ---------------------------------------------------------------------------
     Derivasi Kunci PBKDF2 untuk Mengunci / Membuka Private Key RSA-OAEP Petugas
     --------------------------------------------------------------------------- */
  async function deriveOfficerWrappingKey(password, saltBuffer) {
    const enc = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    return window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['wrapKey', 'unwrapKey']
    );
  }

  /* ---------------------------------------------------------------------------
     Inisialisasi Brankas Kunci BPBD (RSA-OAEP 2048-bit)
     --------------------------------------------------------------------------- */
  async function initVault() {
    ensureSecureCrypto();

    let vault = null;
    try {
      const raw = localStorage.getItem(VAULT_META_KEY);
      if (raw) vault = JSON.parse(raw);
    } catch (e) {
      console.warn('[GHG Crypto] Reset brankas kunci:', e);
    }

    if (!vault || !vault.publicJwk || !vault.keystores) {
      // Bangkitkan pasangan kunci utama BPBD (RSA-OAEP 2048-bit)
      const rsaPair = await window.crypto.subtle.generateKey(
        {
          name: 'RSA-OAEP',
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256',
        },
        true,
        ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']
      );

      const publicJwk = await window.crypto.subtle.exportKey('jwk', rsaPair.publicKey);
      const publicSpki = await window.crypto.subtle.exportKey('spki', rsaPair.publicKey);
      const publicFingerprint = await computeSHA256(publicSpki);

      // Bungkus Private Key BPBD secara terpisah untuk setiap akun petugas resmi via PBKDF2
      const keystores = {};
      for (const acc of OFFICER_ACCOUNTS) {
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const wrapIv = window.crypto.getRandomValues(new Uint8Array(12));
        const pbkdf2Key = await deriveOfficerWrappingKey(acc.password, salt.buffer);

        const wrappedPriv = await window.crypto.subtle.wrapKey(
          'pkcs8',
          rsaPair.privateKey,
          pbkdf2Key,
          { name: 'AES-GCM', iv: wrapIv }
        );

        keystores[acc.username] = {
          fullName: acc.fullName,
          unit: acc.unit,
          role: acc.role,
          salt: arrayBufferToBase64(salt.buffer),
          wrapIv: arrayBufferToBase64(wrapIv.buffer),
          wrappedPrivateKey: arrayBufferToBase64(wrappedPriv),
        };
      }

      vault = {
        createdAt: new Date().toISOString(),
        algorithm: 'RSA-OAEP-2048 (SHA-256)',
        publicJwk,
        publicFingerprint,
        keystores,
      };

      localStorage.setItem(VAULT_META_KEY, JSON.stringify(vault));
    }

    _bpbdPublicJwk = vault.publicJwk;
    _bpbdPublicKey = await window.crypto.subtle.importKey(
      'jwk',
      vault.publicJwk,
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      true,
      ['encrypt', 'wrapKey']
    );

    // Pulihkan sesi petugas dalam tab yang sama jika ada
    await restoreSessionIfExists();
  }

  async function restoreSessionIfExists() {
    try {
      const savedSession = sessionStorage.getItem(SESSION_AUTH_KEY);
      if (!savedSession) return;
      const parsed = JSON.parse(savedSession);
      if (parsed && parsed.username && parsed.sessionPass) {
        await loginOfficer(parsed.username, parsed.sessionPass, true);
      }
    } catch {
      sessionStorage.removeItem(SESSION_AUTH_KEY);
    }
  }

  /* ---------------------------------------------------------------------------
     Autentikasi Petugas / Admin (Membuka Private Key RSA-OAEP dari PBKDF2)
     --------------------------------------------------------------------------- */
  async function loginOfficer(username, password, silent = false) {
    ensureSecureCrypto();
    const rawVault = localStorage.getItem(VAULT_META_KEY);
    if (!rawVault) await initVault();

    const vault = JSON.parse(localStorage.getItem(VAULT_META_KEY));
    const entry = vault.keystores[username.trim()];

    if (!entry) {
      throw new Error('Username petugas tidak terdaftar.');
    }

    try {
      const saltBuf = base64ToArrayBuffer(entry.salt);
      const ivBuf = base64ToArrayBuffer(entry.wrapIv);
      const wrappedPrivBuf = base64ToArrayBuffer(entry.wrappedPrivateKey);

      const pbkdf2Key = await deriveOfficerWrappingKey(password, saltBuf);

      // Jika password salah, unwrapKey otomatis gagal secara kriptografis
      const privateKey = await window.crypto.subtle.unwrapKey(
        'pkcs8',
        wrappedPrivBuf,
        pbkdf2Key,
        { name: 'AES-GCM', iv: new Uint8Array(ivBuf) },
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        false, // Non-extractable di memori!
        ['decrypt', 'unwrapKey']
      );

      _unlockedPrivateKey = privateKey;
      _currentOfficer = {
        username: username.trim(),
        fullName: entry.fullName,
        unit: entry.unit,
        role: entry.role,
        loginAt: new Date().toISOString(),
      };

      if (!silent) {
        sessionStorage.setItem(
          SESSION_AUTH_KEY,
          JSON.stringify({ username: username.trim(), sessionPass: password })
        );
      }

      return _currentOfficer;
    } catch {
      throw new Error('Kata sandi salah atau gagal membuka kunci privat RSA-OAEP.');
    }
  }

  function logoutOfficer() {
    _unlockedPrivateKey = null;
    _currentOfficer = null;
    sessionStorage.removeItem(SESSION_AUTH_KEY);
  }

  function isOfficerLoggedIn() {
    return Boolean(_unlockedPrivateKey && _currentOfficer);
  }

  function getCurrentOfficer() {
    return _currentOfficer;
  }

  function getPublicKeyInfo() {
    const rawVault = localStorage.getItem(VAULT_META_KEY);
    if (!rawVault) return null;
    const vault = JSON.parse(rawVault);
    return {
      algorithm: vault.algorithm,
      fingerprint: vault.publicFingerprint,
      createdAt: vault.createdAt,
      jwkModulusPreview: vault.publicJwk?.n ? `${vault.publicJwk.n.slice(0, 44)}...` : '—',
      isPrivateKeyUnlocked: isOfficerLoggedIn(),
    };
  }

  /* ---------------------------------------------------------------------------
     Enkripsi & Dekripsi Teks/Catatan (AES-256-GCM + RSA-OAEP Session Key)
     --------------------------------------------------------------------------- */
  async function encryptTextEnvelope(plainText) {
    ensureSecureCrypto();
    if (!_bpbdPublicKey) await initVault();

    const text = String(plainText ?? '').trim();
    if (!text) return null;

    const enc = new TextEncoder();
    const plainBytes = enc.encode(text);
    const sha256Original = await computeSHA256(plainBytes.buffer);

    // 1. Generate kunci sesi AES-256-GCM acak & IV 96-bit
    const sessionAesKey = await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    // 2. Enkripsi teks dengan AES-256-GCM
    const cipherBuffer = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      sessionAesKey,
      plainBytes
    );

    // 3. Bungkus kunci sesi AES dengan Public Key RSA-OAEP BPBD
    const wrappedKeyBuffer = await window.crypto.subtle.wrapKey(
      'raw',
      sessionAesKey,
      _bpbdPublicKey,
      { name: 'RSA-OAEP' }
    );

    return {
      isEncrypted: true,
      algorithm: 'AES-256-GCM + RSA-OAEP-2048',
      iv: arrayBufferToBase64(iv.buffer),
      ciphertext: arrayBufferToBase64(cipherBuffer),
      wrappedKey: arrayBufferToBase64(wrappedKeyBuffer),
      sha256: sha256Original,
    };
  }

  async function decryptTextEnvelope(envelope) {
    ensureSecureCrypto();
    if (!envelope || !envelope.isEncrypted) {
      return { plainText: '', integrityValid: true };
    }
    if (!isOfficerLoggedIn()) {
      throw new Error('Akses ditolak: Login petugas diperlukan untuk mendekripsi catatan.');
    }

    const ivBuf = new Uint8Array(base64ToArrayBuffer(envelope.iv));
    const cipherBuf = base64ToArrayBuffer(envelope.ciphertext);
    const wrappedKeyBuf = base64ToArrayBuffer(envelope.wrappedKey);

    // 1. Buka kunci sesi AES-256 menggunakan Private Key RSA-OAEP
    const sessionAesKey = await window.crypto.subtle.unwrapKey(
      'raw',
      wrappedKeyBuf,
      _unlockedPrivateKey,
      { name: 'RSA-OAEP' },
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    // 2. Dekripsi ciphertext AES-256-GCM
    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBuf },
      sessionAesKey,
      cipherBuf
    );

    // 3. Verifikasi integritas SHA-256
    const sha256Verified = await computeSHA256(plainBuffer);
    const integrityValid = sha256Verified === envelope.sha256;

    const dec = new TextDecoder();
    return {
      plainText: dec.decode(plainBuffer),
      integrityValid,
      sha256Verified,
    };
  }

  /* ---------------------------------------------------------------------------
     Hybrid Envelope Encryption Multimedia (Foto, Audio, Video -> .enc)
     --------------------------------------------------------------------------- */
  async function encryptMediaEnvelope(file) {
    ensureSecureCrypto();
    if (!_bpbdPublicKey) await initVault();

    // 1. Konversi berkas media menjadi ArrayBuffer & hitung SHA-256 asli
    const rawBuffer = await file.arrayBuffer();
    const sha256Original = await computeSHA256(rawBuffer);

    // 2. Generate kunci sesi AES-256-GCM acak & IV 12-byte
    const sessionAesKey = await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    // 3. Enkripsi ArrayBuffer media dengan AES-256-GCM
    const encryptedBuffer = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      sessionAesKey,
      rawBuffer
    );
    const sha256Encrypted = await computeSHA256(encryptedBuffer);

    // 4. Kunci sesi AES dibungkus dengan RSA-OAEP Public Key BPBD
    const wrappedKeyBuffer = await window.crypto.subtle.wrapKey(
      'raw',
      sessionAesKey,
      _bpbdPublicKey,
      { name: 'RSA-OAEP' }
    );

    // Tentukan kategori media (image / audio / video)
    let mediaKind = 'file';
    if (file.type.startsWith('image/')) mediaKind = 'image';
    else if (file.type.startsWith('audio/')) mediaKind = 'audio';
    else if (file.type.startsWith('video/')) mediaKind = 'video';

    return {
      fileName: file.name,
      encFileName: `${file.name}.enc`,
      mimeType: file.type || 'application/octet-stream',
      mediaKind,
      originalSize: file.size,
      encryptedSize: encryptedBuffer.byteLength,
      algorithm: 'Hybrid AES-256-GCM + RSA-OAEP-2048',
      iv: arrayBufferToBase64(iv.buffer),
      wrappedKey: arrayBufferToBase64(wrappedKeyBuffer),
      sha256Original,
      sha256Encrypted,
      encryptedBuffer, // ArrayBuffer biner murni untuk disimpan ke IndexedDB
      createdAt: new Date().toISOString(),
    };
  }

  async function decryptMediaEnvelope(vaultRecord) {
    ensureSecureCrypto();
    if (!isOfficerLoggedIn()) {
      throw new Error('Akses ditolak: Login petugas diperlukan untuk mendekripsi bukti multimedia.');
    }
    if (!vaultRecord || !vaultRecord.encryptedBuffer) {
      throw new Error('Berkas terenkripsi (.enc) tidak ditemukan di IndexedDB.');
    }

    const ivBuf = new Uint8Array(base64ToArrayBuffer(vaultRecord.iv));
    const wrappedKeyBuf = base64ToArrayBuffer(vaultRecord.wrappedKey);

    // 1. Unwrap kunci sesi AES-256 menggunakan Private Key RSA-OAEP petugas
    const sessionAesKey = await window.crypto.subtle.unwrapKey(
      'raw',
      wrappedKeyBuf,
      _unlockedPrivateKey,
      { name: 'RSA-OAEP' },
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    // 2. Dekripsi ArrayBuffer .enc menjadi media asli
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBuf },
      sessionAesKey,
      vaultRecord.encryptedBuffer
    );

    // 3. Verifikasi ulang SHA-256 Hash untuk membuktikan tidak ada manipulasi file
    const sha256Verified = await computeSHA256(decryptedBuffer);
    const integrityValid = sha256Verified === vaultRecord.sha256Original;

    const blob = new Blob([decryptedBuffer], { type: vaultRecord.mimeType });
    const objectUrl = URL.createObjectURL(blob);

    return {
      objectUrl,
      blob,
      integrityValid,
      sha256Original: vaultRecord.sha256Original,
      sha256Verified,
      fileName: vaultRecord.fileName,
      mimeType: vaultRecord.mimeType,
      mediaKind: vaultRecord.mediaKind,
      originalSize: vaultRecord.originalSize,
    };
  }

  /**
   * Membangun paket berkas .enc siap unduh (Header JSON Amplop + Ciphertext Biner)
   */
  function buildDownloadableEncBlob(vaultRecord) {
    const headerObj = {
      format: 'GHG-HYBRID-ENVELOPE-V1',
      algorithm: vaultRecord.algorithm,
      fileName: vaultRecord.fileName,
      mimeType: vaultRecord.mimeType,
      iv: vaultRecord.iv,
      wrappedKey: vaultRecord.wrappedKey,
      sha256Original: vaultRecord.sha256Original,
      sha256Encrypted: vaultRecord.sha256Encrypted,
      createdAt: vaultRecord.createdAt,
    };
    const headerBytes = new TextEncoder().encode(JSON.stringify(headerObj) + '\n---BINARY_CIPHERTEXT---\n');
    return new Blob([headerBytes, vaultRecord.encryptedBuffer], {
      type: 'application/octet-stream',
    });
  }

  return {
    initVault,
    loginOfficer,
    logoutOfficer,
    isOfficerLoggedIn,
    getCurrentOfficer,
    getPublicKeyInfo,
    encryptTextEnvelope,
    decryptTextEnvelope,
    encryptMediaEnvelope,
    decryptMediaEnvelope,
    buildDownloadableEncBlob,
  };
})();