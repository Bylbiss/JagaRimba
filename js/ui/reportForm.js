'use strict';

function handleMediaFileSelection(e) {
  const file        = e.target.files && e.target.files[0];
  const previewBox  = document.getElementById('media-preview-box');
  const previewName = document.getElementById('media-preview-name');
  const previewMeta = document.getElementById('media-preview-meta');

  if (!file) {
    clearSelectedMedia();
    return;
  }

  if (file.size > MAX_MEDIA_BYTES) {
    showToast('Ukuran berkas melebihi batas maksimum 50 MB.', 'error');
    clearSelectedMedia();
    return;
  }

  state.selectedMediaFile = file;
  previewName.textContent = `📎 ${file.name}`;
  previewMeta.textContent = `${file.type || 'Berkas multimedia'} • ${formatFileSize(file.size)} • Siap dilampirkan`;
  previewBox.classList.remove('hidden');
}

function clearSelectedMedia() {
  state.selectedMediaFile = null;
  const input = document.getElementById('input-media');
  if (input) input.value = '';
  const box = document.getElementById('media-preview-box');
  if (box) box.classList.add('hidden');
}

async function openEditForm(reportId) {
  if (!isOfficerMode()) {
    showToast('Login petugas diperlukan untuk mengedit laporan.', 'warning');
    return;
  }

  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  const workspaceHeader = document.querySelector('[data-accordion-toggle="body-workspace"]');
  const workspaceBody   = document.getElementById('body-workspace');
  if (workspaceHeader && workspaceBody) {
    workspaceHeader.setAttribute('aria-expanded', 'true');
    workspaceBody.classList.remove('hidden');
  }

  switchPanel('report');
  clearSelectedMedia();

  document.getElementById('edit-report-id').value = report.id;
  document.getElementById('input-title').value    = report.title;
  document.getElementById('input-type').value     = report.type;
  document.getElementById('input-severity').value = report.severity;
  document.getElementById('input-lat').value      = report.lat;
  document.getElementById('input-lng').value      = report.lng;

  if (report.encryptedDesc && report.encryptedDesc.isEncrypted) {
    try {
      const dec = await GHG_Crypto.decryptTextEnvelope(report.encryptedDesc);
      document.getElementById('input-desc').value = dec.plainText;
    } catch {
      document.getElementById('input-desc').value = '';
    }
  } else {
    document.getElementById('input-desc').value = report.desc || '';
  }

  document.getElementById('form-timestamp').textContent   = formatDateTime(report.timestamp);
  document.getElementById('btn-submit-label').textContent = 'Enkripsi & Simpan Perubahan';

  state.editingReportId = reportId;
  document.getElementById('report-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setFormCoords(lat, lng) {
  document.getElementById('input-lat').value            = lat.toFixed(6);
  document.getElementById('input-lng').value            = lng.toFixed(6);
  document.getElementById('form-timestamp').textContent = formatDateTime(nowISO());
}

function resetForm() {
  document.getElementById('report-form').reset();
  clearSelectedMedia();
  document.getElementById('edit-report-id').value         = '';
  document.getElementById('btn-submit-label').textContent = 'Kirim Laporan';
  document.getElementById('form-timestamp').textContent   = '—';
  state.editingReportId = null;
  document.querySelectorAll('.form-input.error').forEach(el => el.classList.remove('error'));
}

async function onFormSubmit(e) {
  e.preventDefault();

  const title    = document.getElementById('input-title').value.trim();
  const type     = document.getElementById('input-type').value;
  const severity = document.getElementById('input-severity').value;
  const lat      = parseFloat(document.getElementById('input-lat').value);
  const lng      = parseFloat(document.getElementById('input-lng').value);
  const desc     = document.getElementById('input-desc').value.trim();
  const editId   = document.getElementById('edit-report-id').value;

  let valid = true;
  const setError = (id, isError) => {
    const el = document.getElementById(id);
    el.classList.toggle('error', isError);
    if (isError) valid = false;
  };

  setError('input-title', !title);
  setError('input-type',  !type);
  setError('input-lat',   isNaN(lat) || lat < -90  || lat > 90);
  setError('input-lng',   isNaN(lng) || lng < -180 || lng > 180);

  if (!valid) {
    showToast('Harap lengkapi judul, jenis titik, dan koordinat yang valid.', 'error');
    return;
  }

  const submitBtn   = document.getElementById('btn-submit-report');
  const submitLabel = document.getElementById('btn-submit-label');
  const prevLabel   = submitLabel.textContent;

  submitBtn.disabled      = true;
  submitLabel.textContent = isOfficerMode() ? 'Mengenkripsi Data...' : 'Mengirim Laporan...';

  try {
    const reportData = { title, type, severity, lat, lng };
    if (editId) {
      await updateReport(editId, reportData, desc, state.selectedMediaFile);
    } else {
      await addReport(reportData, desc, state.selectedMediaFile);
    }

    resetForm();
    switchPanel('list');
  } catch (err) {
    console.error('[GHG Crypto Submit Error]', err);
    showToast(`Gagal mengenkripsi laporan: ${err.message}`, 'error', 4500);
  } finally {
    submitBtn.disabled      = false;
    submitLabel.textContent = prevLabel;
  }
}