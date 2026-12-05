'use strict';

function buildMarkerIcon(report, cat) {
  const meta     = categoryMeta(cat);
  const isHigh   = cat === 'hotspot' && (report.severity === 'high' || report.severity === 'critical');
  const styleCls = isHigh ? 'marker-hotspot-high' : `marker-${cat}`;
  const size     = cat === 'danger' ? 36 : cat === 'warning' ? 33 : 30;

  return L.divIcon({
    className: '',
    html: `<div class="custom-marker ${styleCls}" style="width:${size}px;height:${size}px;" title="${escapeHTML(report.title)}">${meta.icon}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function buildPopupHTML(report, cat) {
  const meta        = categoryMeta(cat);
  const hasCrypto   = hasEncryptedPayload(report);
  const officer     = isOfficerMode();
  const isHotspot   = report.type === 'hotspot' && !report.resolved;
  const distText    = state.userLocation
    ? `${haversineDistance(state.userLocation.lat, state.userLocation.lng, report.lat, report.lng).toFixed(2)} km dari GPS`
    : null;

  let descBlock = '';
  if (hasCrypto) {
    descBlock = officer
      ? `
        <div class="p-2 mb-2 rounded bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900">
          🔐 <strong>Catatan Terenkripsi (AES-256-GCM)</strong>
          ${report.mediaMeta ? `<br/>📎 Lampiran: <code>${escapeHTML(report.mediaMeta.encFileName)}</code>` : ''}
        </div>
      `
      : `
        <div class="p-2 mb-2 rounded bg-gray-50 border border-gray-200 text-[11px] text-gray-600">
          🔒 Detail laporan &amp; lampiran bukti terlindungi (hanya dapat diakses petugas).
        </div>
      `;
  } else if (report.desc) {
    descBlock = `<p class="popup-desc">${escapeHTML(report.desc)}</p>`;
  }

  return `
    <div class="popup-inner">
      <div class="popup-header-strip ${meta.stripCls}"></div>
      <div class="p-3">
        <div class="popup-title">${escapeHTML(report.title)}</div>
        <div class="popup-badges">
          <span class="popup-type-pill popup-type-${cat === 'resolved' ? 'water' : cat}">${meta.icon} ${meta.label}</span>
          <span class="badge badge-${report.severity}">${severityIcon(report.severity)} ${severityLabel(report.severity)}</span>
          ${sourceBadgeHTML(report.source)}
        </div>
        ${descBlock}
        <div class="flex flex-wrap gap-1.5 mb-2">
          <button type="button" class="route-btn ${cat === 'danger' ? 'route-btn-danger' : ''}" data-route-id="${report.id}">
            🧭 Rute ke Sini
          </button>
          ${isHotspot ? `
            <button type="button" class="btn-crypto" data-tactical-id="${report.id}">
              🎯 Analisis Taktis
            </button>
          ` : ''}
          ${hasCrypto && officer ? `
            <button type="button" class="btn-crypto" data-decrypt-id="${report.id}">
              🔓 Dekripsi Bukti
            </button>
          ` : ''}
        </div>
        <div class="popup-footer">
          ${distText ? `<span class="text-[11px] font-bold text-army-700">📏 ${distText}</span>` : ''}
          <span class="popup-coords">${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}</span>
          <span class="popup-time">🕒 ${formatDateTime(report.timestamp)}</span>
        </div>
      </div>
    </div>
  `;
}

function updateLegendCounts() {
  const counts = { danger: 0, warning: 0, hotspot: 0, water: 0, post: 0 };
  state.reports.forEach(r => {
    const cat = classifyPoint(r);
    if (Object.prototype.hasOwnProperty.call(counts, cat)) {
      counts[cat]++;
    }
  });

  Object.entries(counts).forEach(([cat, total]) => {
    const el = document.getElementById(`legend-count-${cat}`);
    if (el) el.textContent = total;
  });
}

function renderMarkers() {
  if (!mapRefs.map) return;

  Object.values(mapRefs.layerGroups).forEach(group => group.clearLayers());
  mapRefs.markerMap = {};

  state.reports.forEach(report => {
    const cat    = classifyPoint(report);
    const group  = mapRefs.layerGroups[cat];
    if (!group) return;

    const marker = L.marker([report.lat, report.lng], {
      icon: buildMarkerIcon(report, cat),
    });

    marker.bindPopup(() => buildPopupHTML(report, classifyPoint(report)), {
      maxWidth: 310,
    });

    marker.addTo(group);
    mapRefs.markerMap[report.id] = marker;
  });

  updateLegendCounts();
}

function removeMarker(id) {
  const marker = mapRefs.markerMap[id];
  if (!marker) return;
  Object.values(mapRefs.layerGroups).forEach(group => {
    if (group.hasLayer(marker)) group.removeLayer(marker);
  });
  delete mapRefs.markerMap[id];
  updateLegendCounts();
}

function focusOnReport(id) {
  const report = state.reports.find(r => r.id === id);
  if (!report || !mapRefs.map) return;

  const cat = classifyPoint(report);
  if (!state.visibleCategories[cat] && mapRefs.layerGroups[cat]) {
    state.visibleCategories[cat] = true;
    mapRefs.layerGroups[cat].addTo(mapRefs.map);
    const chip = document.querySelector(`.legend-chip[data-layer-cat="${cat}"]`);
    if (chip) chip.classList.add('active');
  }

  mapRefs.map.flyTo([report.lat, report.lng], Math.max(mapRefs.map.getZoom(), 13), {
    duration: 0.7,
  });

  const marker = mapRefs.markerMap[id];
  if (marker) {
    setTimeout(() => marker.openPopup(), 350);
  }
}