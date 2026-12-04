'use strict';

function initMap() {
  mapRefs.map = L.map('map', {
    center: MAP_DEFAULT_CENTER,
    zoom: MAP_DEFAULT_ZOOM,
    zoomControl: true,
    attributionControl: true,
  });

  mapRefs.tileLayer = L.tileLayer(TILE_STREET, {
    attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(mapRefs.map);

  ['danger', 'warning', 'hotspot', 'water', 'post', 'resolved'].forEach(cat => {
    mapRefs.layerGroups[cat] = L.layerGroup().addTo(mapRefs.map);
  });

  mapRefs.windPlumeLayerGroup      = L.layerGroup().addTo(mapRefs.map);
  mapRefs.tacticalVectorLayerGroup = L.layerGroup().addTo(mapRefs.map);

  mapRefs.map.on('click', onMapClick);

  mapRefs.map.on('popupopen', (e) => {
    const popupEl = e.popup.getElement();
    if (!popupEl) return;

    popupEl.querySelectorAll('[data-popup-route-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rep = state.reports.find(r => r.id === btn.dataset.popupRouteId);
        if (rep) drawRouteLine(rep);
      });
    });

    popupEl.querySelectorAll('[data-popup-tactical-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        runTacticalHotspotAnalysis(btn.dataset.popupTacticalId, true);
      });
    });

    popupEl.querySelectorAll('[data-popup-decrypt-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        openEvidenceModal(btn.dataset.popupDecryptId);
      });
    });

    popupEl.querySelectorAll('[data-search-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lat   = parseFloat(btn.dataset.lat);
        const lng   = parseFloat(btn.dataset.lng);
        const title = btn.dataset.title || 'Lokasi Pencarian';
        drawRouteLine({ id: 'search-dest', title, lat, lng, type: 'search' });
      });
    });

    popupEl.querySelectorAll('[data-search-sim-gps]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lat = parseFloat(btn.dataset.lat);
        const lng = parseFloat(btn.dataset.lng);
        applySimulatedGPS(lat, lng);
      });
    });
  });
}

function onMapClick(e) {
  const { lat, lng } = e.latlng;
  if (state.isSimulatedGPS) {
    applySimulatedGPS(lat, lng);
    return;
  }
  setFormCoords(lat, lng);
  showToast(`Koordinat form diisi: ${lat.toFixed(5)}, ${lng.toFixed(5)}`, 'info', 2500);
}

function switchMapLayer(mode) {
  if (!mapRefs.map) return;
  mapRefs.tileLayer.remove();

  if (mode === 'satellite') {
    mapRefs.tileLayer = L.tileLayer(TILE_SATELLITE, {
      attribution: 'Tiles © Esri',
      maxZoom: 19,
    }).addTo(mapRefs.map);
  } else {
    mapRefs.tileLayer = L.tileLayer(TILE_STREET, {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(mapRefs.map);
  }

  document.getElementById('btn-layer-street').classList.toggle('active', mode === 'street');
  document.getElementById('btn-layer-satellite').classList.toggle('active', mode === 'satellite');
}

function focusReportOnMap(reportId) {
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  const cat = classifyPoint(report);
  if (!state.visibleCategories[cat]) {
    state.visibleCategories[cat] = true;
    mapRefs.layerGroups[cat]?.addTo(mapRefs.map);
    document.querySelector(`[data-layer-cat="${cat}"]`)?.classList.add('active');
  }

  mapRefs.map.setView([report.lat, report.lng], 13, { animate: true });
  mapRefs.markerMap[reportId]?.marker.openPopup();
}

async function handleMapSearch() {
  const input     = document.getElementById('map-search-input');
  const resultsEl = document.getElementById('map-search-results');
  const query     = input.value.trim();

  if (!query) {
    resultsEl.classList.add('hidden');
    return;
  }

  resultsEl.innerHTML = `<li class="px-3 py-2 text-xs text-gray-500">Mencari "${escapeHTML(query)}"...</li>`;
  resultsEl.classList.remove('hidden');

  const qLower       = query.toLowerCase();
  const localMatches = state.reports
    .filter(r => r.title.toLowerCase().includes(qLower) || (r.desc && r.desc.toLowerCase().includes(qLower)))
    .slice(0, 5);

  let osmMatches = [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&countrycodes=id&limit=5`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'id' },
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      osmMatches = await res.json();
    }
  } catch (e) {
    console.warn('[GHG] Pencarian Nominatim gagal:', e.message);
  }

  if (localMatches.length === 0 && osmMatches.length === 0) {
    resultsEl.innerHTML = `<li class="px-3 py-2.5 text-xs text-gray-500">Tidak ada lokasi atau titik yang cocok dengan "${escapeHTML(query)}".</li>`;
    return;
  }

  let html = '';

  localMatches.forEach(r => {
    const cat  = classifyPoint(r);
    const meta = categoryMeta(cat);
    html += `
      <li class="px-3 py-2 hover:bg-army-50 cursor-pointer flex items-center justify-between gap-2" data-local-hit="${r.id}">
        <div class="min-w-0">
          <p class="text-xs font-bold text-gray-800 truncate">${meta.icon} ${escapeHTML(r.title)}</p>
          <p class="text-[11px] text-gray-500">${meta.label} &bull; ${r.lat.toFixed(4)}, ${r.lng.toFixed(4)}</p>
        </div>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-army-100 text-army-800 shrink-0">Titik Data</span>
      </li>`;
  });

  osmMatches.forEach((place, idx) => {
    const shortName = place.display_name.split(',')[0];
    html += `
      <li class="px-3 py-2 hover:bg-army-50 cursor-pointer flex items-center justify-between gap-2"
          data-osm-idx="${idx}"
          data-osm-lat="${place.lat}"
          data-osm-lng="${place.lon}"
          data-osm-name="${escapeHTML(place.display_name)}">
        <div class="min-w-0">
          <p class="text-xs font-bold text-gray-800 truncate">📍 ${escapeHTML(shortName)}</p>
          <p class="text-[11px] text-gray-500 truncate">${escapeHTML(place.display_name)}</p>
        </div>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">Peta OSM</span>
      </li>`;
  });

  resultsEl.innerHTML = html;

  resultsEl.querySelectorAll('[data-local-hit]').forEach(item => {
    item.addEventListener('click', () => {
      const id = item.dataset.localHit;
      focusReportOnMap(id);
      resultsEl.classList.add('hidden');
    });
  });

  resultsEl.querySelectorAll('[data-osm-idx]').forEach(item => {
    item.addEventListener('click', () => {
      const lat      = parseFloat(item.dataset.osmLat);
      const lng      = parseFloat(item.dataset.osmLng);
      const fullName = item.dataset.osmName;
      pinSearchedLocation(lat, lng, fullName);
      resultsEl.classList.add('hidden');
    });
  });
}

function pinSearchedLocation(lat, lng, fullName) {
  if (mapRefs.searchMarker) {
    mapRefs.searchMarker.remove();
  }

  const shortTitle = fullName.split(',')[0];
  const icon       = L.divIcon({
    className: '',
    html: `<div class="custom-marker marker-search" style="width:34px;height:34px" title="Lokasi Dicari">🔎</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
  });

  const popupHTML = `
    <div class="popup-inner">
      <div class="popup-header-strip" style="background:#10b981"></div>
      <div style="padding:0.75rem 0.875rem">
        <p class="popup-title">🔎 ${escapeHTML(shortTitle)}</p>
        <p class="popup-desc">${escapeHTML(fullName)}</p>
        <div class="popup-footer">
          <span class="popup-coords">📍 ${lat.toFixed(5)}, ${lng.toFixed(5)}</span>
        </div>
        <div class="flex flex-col gap-1.5 mt-2">
          <button type="button" class="route-btn w-full py-1.5 text-xs"
                  data-search-route="1" data-lat="${lat}" data-lng="${lng}" data-title="${escapeHTML(shortTitle)}">
            🧭 Rute ke Lokasi Ini
          </button>
          <button type="button" class="btn-secondary w-full py-1 text-xs"
                  data-search-sim-gps="1" data-lat="${lat}" data-lng="${lng}">
            📍 Jadikan Posisi GPS Simulasi
          </button>
        </div>
      </div>
    </div>`;

  mapRefs.searchMarker = L.marker([lat, lng], { icon })
    .addTo(mapRefs.map)
    .bindPopup(popupHTML, { maxWidth: 290 });

  mapRefs.map.setView([lat, lng], 13, { animate: true });
  mapRefs.searchMarker.openPopup();
}