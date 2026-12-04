'use strict';

async function drawRouteLine(target) {
  if (!state.userLocation) {
    showToast('Aktifkan GPS atau klik "Simulasi Peta" terlebih dahulu untuk titik awal rute.', 'warning');
    return;
  }

  clearActiveRoute();

  const { lat: oLat, lng: oLng } = state.userLocation;
  const dLat = target.lat;
  const dLng = target.lng;

  const category   = target.type === 'search' ? 'search' : classifyPoint(target);
  const routeColor = (category === 'danger' || category === 'warning' || category === 'hotspot')
    ? '#dc2626'
    : '#3a4e1e';

  const osrmURL =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${oLng},${oLat};${dLng},${dLat}` +
    `?overview=full&geometries=polyline6&steps=true`;

  showToast(`Menghitung rute menuju ${target.title}...`, 'info', 2000);

  try {
    const response = await fetch(osrmURL, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      throw new Error('Rute jalan darat tidak ditemukan.');
    }

    const route   = data.routes[0];
    const distM   = route.distance;
    const durasiS = route.duration;
    const latlngs = decodePolyline6(route.geometry);

    const routeOutline = L.polyline(latlngs, {
      color: '#ffffff',
      weight: 8,
      opacity: 0.45,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(mapRefs.map);

    const routePolyline = L.polyline(latlngs, {
      color: routeColor,
      weight: 5,
      opacity: 0.9,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(mapRefs.map);

    routeOutline.bringToBack();

    const distLabel = formatRouteDist(distM);
    const timeLabel = formatRouteDuration(durasiS);
    const midIdx    = Math.floor(latlngs.length / 2);
    const midLL     = latlngs[midIdx] || [(oLat + dLat) / 2, (oLng + dLng) / 2];

    const infoMarker = L.marker(midLL, {
      icon: L.divIcon({
        className: '',
        html: `
          <div class="route-info-panel">
            <div class="route-info-dist">🛣️ ${distLabel}</div>
            <div class="route-info-time">⏱️ ${timeLabel}</div>
          </div>`,
        iconAnchor: [68, 16],
      }),
      interactive: false,
      zIndexOffset: 500,
    }).addTo(mapRefs.map);

    state.activeRouteLayer = L.layerGroup([routeOutline, routePolyline, infoMarker]).addTo(mapRefs.map);
    mapRefs.map.fitBounds(routePolyline.getBounds(), { padding: [50, 50] });

    if (mapRefs.markerMap[target.id]) {
      mapRefs.markerMap[target.id].marker.openPopup();
    }

    const steps = extractOSRMSteps(route);
    renderTurnByTurnPanel(target.title, `${distLabel} • Estimasi ${timeLabel} (OSRM Jalan Nyata)`, steps);

    setRouteButtonVisible(true);
    showToast(`✅ Rute aktif ke ${target.title} (${distLabel}, ${timeLabel})`, 'success');
  } catch (err) {
    console.warn('[GHG] OSRM fallback ke garis lurus:', err.message);

    const hDist     = haversineDistance(oLat, oLng, dLat, dLng);
    const distLabel = hDist < 1 ? `${Math.round(hDist * 1000)} m` : `${hDist.toFixed(2)} km`;
    const midLat    = (oLat + dLat) / 2;
    const midLng    = (oLng + dLng) / 2;

    const fallbackLine = L.polyline(
      [[oLat, oLng], [dLat, dLng]],
      { color: '#f97316', weight: 4, dashArray: '10,6', opacity: 0.85 }
    ).addTo(mapRefs.map);

    const fallbackLabel = L.marker([midLat, midLng], {
      icon: L.divIcon({
        className: '',
        html: `<div class="route-info-panel route-info-fallback">
                 <div class="route-info-dist">📏 ${distLabel} (Garis Lurus)</div>
                 <div class="route-info-time">⚠️ Jalur darat tidak tersedia / offline</div>
               </div>`,
        iconAnchor: [78, 16],
      }),
      interactive: false,
    }).addTo(mapRefs.map);

    state.activeRouteLayer = L.layerGroup([fallbackLine, fallbackLabel]).addTo(mapRefs.map);
    mapRefs.map.fitBounds(L.latLngBounds([oLat, oLng], [dLat, dLng]), { padding: [45, 45] });

    renderTurnByTurnPanel(
      target.title,
      `${distLabel} (Estimasi Garis Lurus Haversine)`,
      [{ text: `Arah lurus menuju koordinat ${dLat.toFixed(5)}, ${dLng.toFixed(5)} (rute jalan raya OSRM tidak menjangkau titik tengah hutan/laut).`, dist: distLabel }]
    );

    setRouteButtonVisible(true);
    showToast(`Rute garis lurus ditampilkan (${distLabel}).`, 'warning');
  }
}

function extractOSRMSteps(route) {
  const stepsList = [];
  if (!route.legs) return stepsList;

  route.legs.forEach(leg => {
    (leg.steps || []).forEach(step => {
      const text = translateManeuver(step);
      const dist = formatRouteDist(step.distance || 0);
      stepsList.push({ text, dist });
    });
  });

  return stepsList;
}

function translateManeuver(step) {
  const m    = step.maneuver || {};
  const type = m.type || '';
  const mod  = m.modifier || '';
  const road = step.name ? ` ke ${step.name}` : '';

  const modMap = {
    'uturn': 'putar balik',
    'sharp right': 'belok tajam ke kanan',
    'right': 'belok kanan',
    'slight right': 'serong kanan',
    'straight': 'lurus terus',
    'slight left': 'serong kiri',
    'left': 'belok kiri',
    'sharp left': 'belok tajam ke kiri',
  };

  const dir = modMap[mod] || 'lanjutkan perjalanan';

  if (type === 'depart') return `Mulai perjalanan${road}`;
  if (type === 'arrive') return `Tiba di lokasi tujuan${road}`;
  if (type === 'roundabout' || type === 'rotary') {
    const exit = m.exit ? `ambil keluaran ke-${m.exit}` : 'ikuti bundaran';
    return `Masuk bundaran, ${exit}${road}`;
  }
  if (type === 'fork') return `Di persimpangan bercabang, ${dir}${road}`;
  if (type === 'end of road') return `Di ujung jalan, ${dir}${road}`;

  return `${dir.charAt(0).toUpperCase() + dir.slice(1)}${road}`;
}

function renderTurnByTurnPanel(title, metaSummary, steps) {
  const card    = document.getElementById('route-directions-card');
  const titleEl = document.getElementById('route-target-title');
  const metaEl  = document.getElementById('route-summary-meta');
  const listEl  = document.getElementById('route-steps-list');

  titleEl.textContent = `Rute Menuju: ${title}`;
  metaEl.textContent  = metaSummary;

  listEl.innerHTML = steps.map((s, idx) => `
    <li class="route-step-item">
      <span><strong class="text-army-700">${idx + 1}.</strong> ${escapeHTML(s.text)}</span>
      <span class="font-semibold text-gray-500 shrink-0">${escapeHTML(s.dist)}</span>
    </li>
  `).join('');

  card.classList.remove('hidden');
}

function clearActiveRoute() {
  if (state.activeRouteLayer) {
    state.activeRouteLayer.remove();
    state.activeRouteLayer = null;
  }
  const card = document.getElementById('route-directions-card');
  if (card) card.classList.add('hidden');
}

function setRouteButtonVisible(visible) {
  const btn = document.getElementById('btn-clear-route');
  if (btn) btn.classList.toggle('hidden', !visible);
}