'use strict';

function loadReports() {
  try {
    const storedVersion = localStorage.getItem('ghg_data_version');
    const stored        = localStorage.getItem('ghg_reports');

    if (storedVersion !== DATA_VERSION) {
      localStorage.removeItem('ghg_reports');
      localStorage.setItem('ghg_data_version', DATA_VERSION);
      return INITIAL_REPORTS.map(r => ({ ...r }));
    }

    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('[GHG] Gagal membaca localStorage:', e);
  }
  return INITIAL_REPORTS.map(r => ({ ...r }));
}

function saveReports() {
  try {
    const persistentReports = state.reports.filter(r => !isExternalSource(r));
    localStorage.setItem('ghg_reports', JSON.stringify(persistentReports));
  } catch (e) {
    console.warn('[GHG] Gagal menyimpan ke localStorage:', e);
    showToast('Gagal menyimpan metadata laporan ke localStorage.', 'error');
  }
}

async function addReport(reportData, rawDesc, mediaFile) {
  const reportId = generateId();

  let encryptedDesc = null;
  if (rawDesc) {
    encryptedDesc = await GHG_Crypto.encryptTextEnvelope(rawDesc);
  }

  let mediaMeta = null;
  if (mediaFile) {
    const mediaEnvelope = await GHG_Crypto.encryptMediaEnvelope(mediaFile);
    const mediaId       = 'med_' + generateId();

    await GHG_Vault.saveEncryptedMedia({
      mediaId,
      reportId,
      ...mediaEnvelope,
    });

    mediaMeta = {
      mediaId,
      fileName: mediaEnvelope.fileName,
      encFileName: mediaEnvelope.encFileName,
      mimeType: mediaEnvelope.mimeType,
      mediaKind: mediaEnvelope.mediaKind,
      originalSize: mediaEnvelope.originalSize,
      encryptedSize: mediaEnvelope.encryptedSize,
      sha256Original: mediaEnvelope.sha256Original,
      algorithm: mediaEnvelope.algorithm,
    };
  }

  const report = {
    id: reportId,
    timestamp: nowISO(),
    resolved: false,
    ...reportData,
    desc: '', // Tidak pernah menyimpan plaintext laporan masyarakat di localStorage
    encryptedDesc,
    mediaMeta,
  };

  state.reports.unshift(report);
  saveReports();
  refreshAllDynamicViews();

  const cryptoSummary = [
    encryptedDesc ? 'catatan AES-256-GCM' : null,
    mediaMeta ? `berkas ${mediaMeta.encFileName}` : null,
  ].filter(Boolean).join(' & ');

  showToast(
    cryptoSummary
      ? `Laporan "${report.title}" terkirim & terenkripsi (${cryptoSummary}).`
      : `Laporan "${report.title}" berhasil ditambahkan.`,
    'success',
    3800
  );
}

async function updateReport(id, updates, rawDesc, mediaFile) {
  const idx = state.reports.findIndex(r => r.id === id);
  if (idx === -1) return;

  const existing      = state.reports[idx];
  let encryptedDesc   = existing.encryptedDesc || null;
  let plainDesc       = existing.desc || '';

  if (rawDesc) {
    encryptedDesc = await GHG_Crypto.encryptTextEnvelope(rawDesc);
    plainDesc     = '';
  } else if (existing.encryptedDesc) {
    encryptedDesc = existing.encryptedDesc;;
    plainDesc     = '';
  }

  let mediaMeta = existing.mediaMeta || null;
  if (mediaFile) {
    if (existing.mediaMeta && existing.mediaMeta.mediaId) {
      await GHG_Vault.deleteEncryptedMedia(existing.mediaMeta.mediaId);
    }
    const mediaEnvelope = await GHG_Crypto.encryptMediaEnvelope(mediaFile);
    const mediaId       = 'med_' + generateId();

    await GHG_Vault.saveEncryptedMedia({
      mediaId,
      reportId: id,
      ...mediaEnvelope,
    });

    mediaMeta = {
      mediaId,
      fileName: mediaEnvelope.fileName,
      encFileName: mediaEnvelope.encFileName,
      mimeType: mediaEnvelope.mimeType,
      mediaKind: mediaEnvelope.mediaKind,
      originalSize: mediaEnvelope.originalSize,
      encryptedSize: mediaEnvelope.encryptedSize,
      sha256Original: mediaEnvelope.sha256Original,
      algorithm: mediaEnvelope.algorithm,
    };
  }

  state.reports[idx] = {
    ...existing,
    ...updates,
    desc: plainDesc,
    encryptedDesc,
    mediaMeta,
  };

  saveReports();
  refreshAllDynamicViews();
  showToast('Data laporan & enkripsi berhasil diperbarui.', 'success');
}

async function deleteReport(id) {
  const report = state.reports.find(r => r.id === id);
  if (report && report.mediaMeta && report.mediaMeta.mediaId) {
    await GHG_Vault.deleteEncryptedMedia(report.mediaMeta.mediaId);
  }

  state.reports = state.reports.filter(r => r.id !== id);
  saveReports();
  removeMarker(id);
  refreshAllDynamicViews();
  showToast(`Laporan "${report?.title || ''}" beserta berkas .enc dihapus.`, 'info');
}

function resolveReport(id) {
  if (!isOfficerMode()) {
    showToast('Hanya petugas terautentikasi yang dapat mengubah status menjadi Selesai.', 'warning');
    return;
  }
  const idx = state.reports.findIndex(r => r.id === id);
  if (idx === -1) return;

  state.reports[idx] = { ...state.reports[idx], resolved: true };
  saveReports();
  refreshAllDynamicViews();
  showToast('Titik ditandai Selesai ✅', 'success');
}