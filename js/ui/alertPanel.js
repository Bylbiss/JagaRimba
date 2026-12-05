'use strict';

function runGeofenceCheck() {
  const dangerCountEl  = document.getElementById('zone-danger-count');
  const warningCountEl = document.getElementById('zone-warning-count');

  if (!state.userLocation) {
    if (dangerCountEl) dangerCountEl.textContent = '0';
    if (warningCountEl) warningCountEl.textContent = '0';
    return;
  }

  const { lat, lng }   = state.userLocation;
  const activeHotspots = state.reports.filter(r => r.type === 'hotspot' && !r.resolved);

  if (activeHotspots.length === 0) {
    if (dangerCountEl) dangerCountEl.textContent = '0';
    if (warningCountEl) warningCountEl.textContent = '0';
    setGeofenceStatus('safe', null, null);
    return;
  }

  const distances = activeHotspots
    .map(r => ({
      report: r,
      distance: haversineDistance(lat, lng, r.lat, r.lng),
    }))
    .sort((a, b) => a.distance - b.distance);

  const radius      = state.geofenceRadius;
  const dangerCount = distances.filter(d => d.distance < radius).length;
  const warnCount   = distances.filter(d => d.distance >= radius && d.distance < radius * 1.5).length;

  if (dangerCountEl) dangerCountEl.textContent = String(dangerCount);
  if (warningCountEl) warningCountEl.textContent = String(warnCount);

  const nearest = distances[0];
  const dist    = nearest.distance;

  if (dist < radius) {
    setGeofenceStatus('danger', nearest.report, dist);
    showAlertBanner(`🚨 TITIK BAHAYA! ${nearest.report.title} berjarak ${dist.toFixed(2)} km (dalam radius ${radius} km)!`, 'danger');
    updateAlertBadge(dangerCount);
  } else if (dist < radius * 1.5) {
    setGeofenceStatus('warning', nearest.report, dist);
    showAlertBanner(`⚠️ TITIK WASPADA: ${nearest.report.title} berjarak ${dist.toFixed(2)} km dari lokasi Anda.`, 'warning');
    updateAlertBadge(warnCount);
  } else {
    setGeofenceStatus('safe', nearest.report, dist);
    hideAlertBanner();
    updateAlertBadge(0);
  }
}

function setGeofenceStatus(status, nearestReport, distance) {
  const box       = document.getElementById('geofence-status-box');
  const iconText  = document.getElementById('geofence-icon-text');
  const statusTxt = document.getElementById('geofence-status-text');
  const nearTxt   = document.getElementById('geofence-nearest-text');

  const config = {
    safe:    { cls: 'geofence-safe',    icon: '✅', label: 'Aman — Di Luar Zona Bahaya & Waspada' },
    warning: { cls: 'geofence-warning', icon: '⚠️', label: 'Waspada — Memasuki Zona Penyangga' },
    danger:  { cls: 'geofence-danger',  icon: '🚨', label: 'BAHAYA — Di Dalam Radius Titik Api!' },
  };

  const cfg             = config[status];
  box.className         = `${cfg.cls} rounded-lg p-3 text-center transition-all`;
  iconText.textContent  = cfg.icon;
  statusTxt.textContent = cfg.label;

  if (nearestReport && distance !== null) {
    nearTxt.textContent = `Titik api terdekat: ${nearestReport.title} (${distance.toFixed(2)} km)`;
  } else {
    nearTxt.textContent = 'Titik api terdekat: —';
  }
}

function showAlertBanner(message, level) {
  const banner = document.getElementById('alert-banner');
  document.getElementById('alert-message').textContent = message;
  banner.classList.remove('hidden', 'warning-orange');
  if (level === 'warning') banner.classList.add('warning-orange');
}

function hideAlertBanner() {
  document.getElementById('alert-banner').classList.add('hidden');
}

function updateAlertBadge(count) {
  const badge = document.getElementById('alert-badge');
  if (count > 0) {
    badge.textContent = count;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function showToast(message, type = 'info', duration = 3200) {
  const container = document.getElementById('toast-container');
  const iconMap   = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${iconMap[type] || 'ℹ️'}</span><span>${escapeHTML(message)}</span>`;
  toast.setAttribute('role', 'status');

  container.appendChild(toast);

  const remove = () => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  };

  setTimeout(remove, duration);
  toast.addEventListener('click', remove);
}