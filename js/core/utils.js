'use strict';

function generateId() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }) + ' WIB';
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function nowISO() {
  return new Date().toISOString();
}

function isExternalSource(report) {
  return Boolean(report && EXTERNAL_SOURCES.includes(report.source));
}

function sourceBadgeHTML(source) {
  const mapSource = {
    nasa_firms:     { cls: 'source-badge-firms',   label: '🛰️ NASA FIRMS' },
    sipongi_backup: { cls: 'source-badge-sipongi', label: '🛰️ SiPongi+' },
    overpass_osm:   { cls: 'source-badge-osm',     label: '🗺️ Overpass OSM' },
  };
  const info = mapSource[source] || { cls: 'source-badge-field', label: '📋 Data BPBD/Lapangan' };
  return `<span class="source-badge ${info.cls}">${info.label}</span>`;
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str ?? '');
  return div.innerHTML;
}

function isOfficerMode() {
  return typeof GHG_Crypto !== 'undefined' && GHG_Crypto.isOfficerLoggedIn();
}

function hasEncryptedPayload(report) {
  return Boolean((report.encryptedDesc && report.encryptedDesc.isEncrypted) || report.mediaMeta);
}

function categoryMeta(cat) {
  const mapCat = {
    danger:   { icon: '🚨', label: 'Titik Bahaya',      badgeCls: 'report-type-danger',  stripCls: 'popup-strip-danger' },
    warning:  { icon: '⚠️', label: 'Titik Waspada',     badgeCls: 'report-type-warning', stripCls: 'popup-strip-warning' },
    hotspot:  { icon: '🔥', label: 'Titik Api',         badgeCls: 'report-type-hotspot', stripCls: 'popup-strip-hotspot' },
    water:    { icon: '💧', label: 'Titik Air',         badgeCls: 'report-type-water',   stripCls: 'popup-strip-water' },
    post:     { icon: '🚒', label: 'Pemadam Kebakaran', badgeCls: 'report-type-post',    stripCls: 'popup-strip-post' },
    resolved: { icon: '✅', label: 'Selesai',           badgeCls: 'badge-resolved',      stripCls: 'popup-strip-resolved' },
  };
  return mapCat[cat] || mapCat.hotspot;
}

function severityLabel(severity) {
  return { low: 'Rendah', medium: 'Sedang', high: 'Tinggi', critical: 'Kritis' }[severity] || severity;
}

function severityIcon(severity) {
  return { low: '🟡', medium: '🟠', high: '🔴', critical: '🚨' }[severity] || '⚪';
}

function formatRouteDist(meters) {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatRouteDuration(seconds) {
  const totalMin = Math.round(seconds / 60);
  if (totalMin < 60) return `${totalMin} menit`;
  const jam = Math.floor(totalMin / 60);
  const mnt = totalMin % 60;
  return mnt > 0 ? `${jam} jam ${mnt} menit` : `${jam} jam`;
}