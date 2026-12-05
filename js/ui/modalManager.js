'use strict';

function syncRoleUI() {
  const officer     = isOfficerMode();
  const officerInfo = GHG_Crypto.getCurrentOfficer();

  const roleBadge  = document.getElementById('role-badge');
  const authBtn    = document.getElementById('btn-auth-toggle');
  const vaultBtn   = document.getElementById('btn-crypto-inspector');
  const listNotice = document.getElementById('role-list-notice');

  if (officer && officerInfo) {
    roleBadge.className = 'role-badge role-officer';
    roleBadge.innerHTML = `🛡️ ${escapeHTML(officerInfo.fullName)}`;

    authBtn.textContent = '🚪 Logout Petugas';
    authBtn.className   = 'px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow transition-colors';

    if (vaultBtn) vaultBtn.classList.remove('hidden');

    if (listNotice) {
      listNotice.className = 'mb-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between gap-2';
      listNotice.innerHTML = `<span>🔓 <strong>Mode Petugas (${escapeHTML(officerInfo.unit)}):</strong> Private Key RSA-OAEP aktif. Anda dapat mendekripsi catatan &amp; bukti media, memverifikasi SHA-256, serta menandai laporan Selesai.</span>`;
    }
  } else {
    roleBadge.className = 'role-badge role-public';
    roleBadge.innerHTML = '👤 Mode Publik';

    authBtn.textContent = '🛡️ Login Petugas';
    authBtn.className   = 'px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-gray-950 text-xs font-bold shadow transition-colors';

    if (vaultBtn) vaultBtn.classList.add('hidden');

    if (listNotice) {
      listNotice.className = 'mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2';
      listNotice.innerHTML = `<span>🔒 <strong>Mode Masyarakat Umum:</strong> Detail keterangan &amp; lampiran bukti pelapor bersifat rahasia dan hanya dapat dibuka oleh petugas berwenang.</span>`;
    }
  }

  refreshAllDynamicViews();
}

function openLoginModal() {
  document.getElementById('login-error').classList.add('hidden');
  document.getElementById('login-form').reset();
  document.getElementById('modal-login').classList.remove('hidden');
  document.getElementById('login-username').focus();
}

function closeLoginModal() {
  document.getElementById('modal-login').classList.add('hidden');
}

async function handleOfficerLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');

  errEl.classList.add('hidden');

  try {
    const officer = await GHG_Crypto.loginOfficer(username, password);
    closeLoginModal();
    syncRoleUI();
    showToast(`Selamat bertugas, ${officer.fullName}! Kunci privat RSA-OAEP terbuka.`, 'success', 3500);
  } catch (err) {
    errEl.textContent = `❌ ${err.message}`;
    errEl.classList.remove('hidden');
  }
}

function cleanupActiveObjectUrls() {
  state.activeObjectUrls.forEach(url => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Abaikan jika sudah di-revoke
    }
  });
  state.activeObjectUrls = [];
}

function closeEvidenceModal() {
  cleanupActiveObjectUrls();
  document.getElementById('modal-evidence').classList.add('hidden');
  document.getElementById('evidence-body').innerHTML = '';
}

async function openEvidenceModal(reportId) {
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  if (!isOfficerMode()) {
    showToast('Login sebagai Petugas/Admin terlebih dahulu untuk mendekripsi bukti.', 'warning');
    openLoginModal();
    return;
  }

  cleanupActiveObjectUrls();

  const modal   = document.getElementById('modal-evidence');
  const titleEl = document.getElementById('evidence-modal-title');
  const subEl   = document.getElementById('evidence-modal-subtitle');
  const bodyEl  = document.getElementById('evidence-body');

  titleEl.textContent = `🔓 Dekripsi Bukti: ${report.title}`;
  subEl.textContent   = `Koordinat ${report.lat.toFixed(5)}, ${report.lng.toFixed(5)} • ${formatDateTime(report.timestamp)}`;
  bodyEl.innerHTML    = `<p class="text-gray-500 py-4 text-center">Membuka kunci sesi AES-256 dengan RSA-OAEP &amp; memverifikasi hash SHA-256...</p>`;
  modal.classList.remove('hidden');

  try {
    let sectionsHTML = '';

    // 1. Dekripsi Catatan / Deskripsi AES-256-GCM
    if (report.encryptedDesc && report.encryptedDesc.isEncrypted) {
      const decText        = await GHG_Crypto.decryptTextEnvelope(report.encryptedDesc);
      const badgeIntegrity = decText.integrityValid
        ? `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">✅ SHA-256 Valid (Utuh)</span>`
        : `<span class="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">⚠️ Hash Tidak Cocok!</span>`;

      sectionsHTML += `
        <div class="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-emerald-950">📝 Catatan Lapangan Terdekripsi (AES-256-GCM)</span>
            ${badgeIntegrity}
          </div>
          <p class="p-2.5 rounded bg-white border border-emerald-200 text-gray-900 text-sm whitespace-pre-wrap">${escapeHTML(decText.plainText)}</p>
          <div class="text-[11px] text-gray-600 space-y-0.5 font-mono">
            <div><strong>Algoritma:</strong> ${escapeHTML(report.encryptedDesc.algorithm)}</div>
            <div><strong>IV (Base64):</strong> ${escapeHTML(report.encryptedDesc.iv)}</div>
            <div><strong>SHA-256:</strong> ${escapeHTML(decText.sha256Verified)}</div>
          </div>
        </div>`;
    } else if (report.desc) {
      sectionsHTML += `
        <div class="p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-1">
          <span class="font-bold text-gray-800">📝 Deskripsi Publik (Dataset Awal)</span>
          <p class="text-gray-700">${escapeHTML(report.desc)}</p>
        </div>`;
    }

    // 2. Dekripsi Berkas Multimedia (.enc) dari IndexedDB
    if (report.mediaMeta && report.mediaMeta.mediaId) {
      const vaultRecord = await GHG_Vault.getEncryptedMedia(report.mediaMeta.mediaId);

      if (!vaultRecord) {
        sectionsHTML += `
          <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800">
            ⚠️ Berkas <strong>${escapeHTML(report.mediaMeta.encFileName)}</strong> tidak ditemukan di IndexedDB browser ini.
          </div>`;
      } else {
        const decMedia = await GHG_Crypto.decryptMediaEnvelope(vaultRecord);
        state.activeObjectUrls.push(decMedia.objectUrl);

        let playerHTML = '';
        if (decMedia.mediaKind === 'image') {
          playerHTML = `<img src="${decMedia.objectUrl}" alt="${escapeHTML(decMedia.fileName)}" class="w-full max-h-72 object-contain rounded-lg border border-gray-300 bg-black/5" />`;
        } else if (decMedia.mediaKind === 'audio') {
          playerHTML = `<audio controls src="${decMedia.objectUrl}" class="w-full mt-1"></audio>`;
        } else if (decMedia.mediaKind === 'video') {
          playerHTML = `<video controls src="${decMedia.objectUrl}" class="w-full max-h-72 rounded-lg border border-gray-300 bg-black"></video>`;
        } else {
          playerHTML = `<a href="${decMedia.objectUrl}" download="${escapeHTML(decMedia.fileName)}" class="btn-primary inline-block">⬇️ Unduh Berkas Asli (${escapeHTML(decMedia.fileName)})</a>`;
        }

        const mediaIntegrityBadge = decMedia.integrityValid
          ? `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">✅ Integritas SHA-256 Terverifikasi</span>`
          : `<span class="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">❌ File Terindikasi Dimanipulasi!</span>`;

        sectionsHTML += `
          <div class="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-indigo-950">🎞️ Bukti Multimedia Terdekripsi (${escapeHTML(decMedia.fileName)})</span>
              ${mediaIntegrityBadge}
            </div>
            <div>${playerHTML}</div>
            <div class="text-[11px] text-gray-700 space-y-0.5 font-mono bg-white p-2 rounded border border-indigo-100">
              <div><strong>Berkas Vault:</strong> ${escapeHTML(vaultRecord.encFileName)} (${formatFileSize(vaultRecord.encryptedSize)})</div>
              <div><strong>Ukuran Asli:</strong> ${formatFileSize(decMedia.originalSize)} (${escapeHTML(decMedia.mimeType)})</div>
              <div><strong>Skema:</strong> ${escapeHTML(vaultRecord.algorithm)}</div>
              <div><strong>SHA-256 Asli:</strong> ${escapeHTML(decMedia.sha256Original)}</div>
              <div><strong>SHA-256 Hasil Dekripsi:</strong> ${escapeHTML(decMedia.sha256Verified)}</div>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">
              <button type="button" id="btn-download-enc-file" class="btn-secondary text-xs">
                📦 Unduh Paket Terenkripsi (.enc)
              </button>
              <a href="${decMedia.objectUrl}" download="${escapeHTML(decMedia.fileName)}" class="btn-primary text-xs">
                ⬇️ Unduh Media Terdekripsi
              </a>
            </div>
          </div>`;

        bodyEl.innerHTML = sectionsHTML;

        const dlEncBtn = document.getElementById('btn-download-enc-file');
        if (dlEncBtn) {
          dlEncBtn.addEventListener('click', () => {
            const encBlob = GHG_Crypto.buildDownloadableEncBlob(vaultRecord);
            const url     = URL.createObjectURL(encBlob);
            const a       = document.createElement('a');
            a.href        = url;
            a.download    = vaultRecord.encFileName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            showToast(`Berkas ${vaultRecord.encFileName} diunduh.`, 'info');
          });
        }
        return;
      }
    }

    bodyEl.innerHTML = sectionsHTML || `<p class="text-gray-500">Tidak ada muatan terenkripsi pada laporan ini.</p>`;
  } catch (err) {
    bodyEl.innerHTML = `
      <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 font-semibold">
        ❌ Gagal mendekripsi bukti: ${escapeHTML(err.message)}
      </div>`;
  }
}

async function openVaultInspectorModal() {
  cleanupActiveObjectUrls();

  const modal   = document.getElementById('modal-evidence');
  const titleEl = document.getElementById('evidence-modal-title');
  const subEl   = document.getElementById('evidence-modal-subtitle');
  const bodyEl  = document.getElementById('evidence-body');

  const pubInfo   = GHG_Crypto.getPublicKeyInfo();
  const vaultStat = await GHG_Vault.getVaultStats();
  const officer   = GHG_Crypto.getCurrentOfficer();

  const encryptedReportsCount = state.reports.filter(r => hasEncryptedPayload(r)).length;

  titleEl.textContent = '🔐 Inspektur Brankas Kriptografi & IndexedDB';
  subEl.textContent   = 'Status Kunci Publik BPBD (RSA-OAEP) & Penyimpanan Berkas .enc';

  bodyEl.innerHTML = `
    <div class="grid grid-cols-2 gap-2.5">
      <div class="p-2.5 rounded-lg bg-army-50 border border-army-200">
        <span class="block text-[10px] font-bold uppercase text-army-700">Status Private Key RSA</span>
        <span class="text-xs font-extrabold ${pubInfo?.isPrivateKeyUnlocked ? 'text-emerald-700' : 'text-amber-700'}">
          ${pubInfo?.isPrivateKeyUnlocked ? `🔓 Terbuka (${escapeHTML(officer?.username)})` : '🔒 Terkunci (PBKDF2)'}
        </span>
      </div>
      <div class="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200">
        <span class="block text-[10px] font-bold uppercase text-indigo-700">Vault IndexedDB (.enc)</span>
        <span class="text-xs font-extrabold text-indigo-900">
          ${vaultStat.count} Berkas (${formatFileSize(vaultStat.totalBytes)})
        </span>
      </div>
    </div>

    <div class="p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-1.5">
      <p class="font-bold text-gray-800">🔑 Informasi Kunci Publik BPBD</p>
      <p><strong>Algoritma:</strong> ${escapeHTML(pubInfo?.algorithm || 'RSA-OAEP-2048 (SHA-256)')}</p>
      <p><strong>Dibuat Pada:</strong> ${formatDateTime(pubInfo?.createdAt)}</p>
      <p><strong>Laporan Terenkripsi Aktif:</strong> ${encryptedReportsCount} laporan</p>
      <div>
        <span class="font-semibold text-gray-700">SHA-256 Public Key Fingerprint:</span>
        <div class="crypto-code-block mt-1">${escapeHTML(pubInfo?.fingerprint || '—')}</div>
      </div>
      <div>
        <span class="font-semibold text-gray-700">Modulus JWK (n) Preview:</span>
        <div class="crypto-code-block mt-1">${escapeHTML(pubInfo?.jwkModulusPreview || '—')}</div>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
}

function openDeleteModal(reportId) {
  if (!isOfficerMode()) {
    showToast('Login petugas diperlukan untuk menghapus laporan.', 'warning');
    return;
  }
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  state.pendingDeleteId = reportId;
  document.getElementById('modal-report-name').textContent = report.title;
  document.getElementById('modal-delete').classList.remove('hidden');
}

function closeDeleteModal() {
  state.pendingDeleteId = null;
  document.getElementById('modal-delete').classList.add('hidden');
}