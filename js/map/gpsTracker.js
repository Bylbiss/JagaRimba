'use strict';

function startGPSTracking() {
  if (!('geolocation' in navigator)) {
    setGPSStatus('unavailable');
    showToast('Browser tidak mendukung Geolocation. Gunakan tombol Simulasi Peta.', 'warning');
    return;
  }

  state.isSimulatedGPS = false;
  updateSimulationUI();
  setGPSStatus('locating');

  if (mapRefs.gpsWatchId !== null) {
    navigator.geolocation.clearWatch(mapRefs.gpsWatchId);
  }

  mapRefs.gpsWatchId = navigator.geolocation.watchPosition(
    onGPSSuccess,
    onGPSError,
    {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 15000,
    }
  );
}

function onGPSSuccess(position) {
  if (state.isSimulatedGPS) return;

  const { latitude: lat, longitude: lng, accuracy } = position.coords;
  const firstFix     = !state.userLocation;
  state.userLocation = { lat, lng, accuracy };

  updateCoordDisplay(lat, lng, `±${Math.round(accuracy)} m`);
  setGPSStatus('active');
  updateUserMarkerOnMap(lat, lng, firstFix);
  refreshAllDynamicViews();
  syncNearbyOverpassPOIs(lat, lng);
}

function applySimulatedGPS(lat, lng) {
  state.isSimulatedGPS = true;
  state.userLocation   = { lat, lng, accuracy: 5 };
  updateSimulationUI();

  updateCoordDisplay(lat, lng, 'Simulasi (±5 m)');
  setGPSStatus('active');
  updateUserMarkerOnMap(lat, lng, false);
  refreshAllDynamicViews();
  showToast(`Posisi GPS simulasi diatur ke ${lat.toFixed(4)}, ${lng.toFixed(4)}`, 'success', 2500);
  syncNearbyOverpassPOIs(lat, lng);
}

function updateSimulationUI() {
  const btn = document.getElementById('btn-simulate-gps');
  const tag = document.getElementById('gps-mode-tag');
  if (btn) btn.classList.toggle('sim-active', state.isSimulatedGPS);
  if (tag) {
    tag.textContent = state.isSimulatedGPS ? 'Simulasi' : 'Live';
    tag.className   = state.isSimulatedGPS
      ? 'text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800'
      : 'text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-army-100 text-army-700';
  }
}

function updateCoordDisplay(lat, lng, accText) {
  document.getElementById('coord-lat').textContent  = lat.toFixed(6);
  document.getElementById('coord-lng').textContent  = lng.toFixed(6);
  document.getElementById('coord-acc').textContent  = accText;
  document.getElementById('coord-time').textContent = formatDateTime(nowISO());
}

function onGPSError(err) {
  const messages = {
    1: 'Izin lokasi ditolak. Aktifkan "Simulasi Peta" untuk klik lokasi di peta.',
    2: 'Posisi GPS tidak tersedia.',
    3: 'Permintaan GPS habis waktu.',
  };
  setGPSStatus('error');
  showToast(messages[err.code] || 'Error GPS.', 'warning', 4000);
}

function updateUserMarkerOnMap(lat, lng, centerMap = false) {
  const userIcon = L.divIcon({
    className: '',
    html: `<div class="custom-marker marker-user" style="width:36px;height:36px" title="Posisi Anda">📍</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -20],
  });

  if (!mapRefs.userMarker) {
    mapRefs.userMarker = L.marker([lat, lng], { icon: userIcon, zIndexOffset: 1000 })
      .addTo(mapRefs.map)
      .bindPopup('<div class="popup-inner" style="padding:0.75rem"><p class="popup-title">📍 Posisi Pengguna Saat Ini</p><p class="popup-desc mb-0">Pusat perhitungan radius bahaya, waspada, dan rute jalan.</p></div>');
  } else {
    mapRefs.userMarker.setLatLng([lat, lng]);
  }

  if (centerMap) {
    mapRefs.map.setView([lat, lng], 10);
  }

  updateGeofenceCircles(lat, lng);
}

function updateGeofenceCircles(lat, lng) {
  const dangerMeters  = state.geofenceRadius * 1000;
  const warningMeters = state.geofenceRadius * 1.5 * 1000;

  if (mapRefs.dangerCircle) {
    mapRefs.dangerCircle.setLatLng([lat, lng]);
    mapRefs.dangerCircle.setRadius(dangerMeters);
  } else {
    mapRefs.dangerCircle = L.circle([lat, lng], {
      radius: dangerMeters,
      color: '#dc2626',
      fillColor: '#ef4444',
      fillOpacity: 0.12,
      weight: 2,
    }).addTo(mapRefs.map);
  }

  if (mapRefs.warningCircle) {
    mapRefs.warningCircle.setLatLng([lat, lng]);
    mapRefs.warningCircle.setRadius(warningMeters);
  } else {
    mapRefs.warningCircle = L.circle([lat, lng], {
      radius: warningMeters,
      color: '#ea580c',
      fillColor: '#f97316',
      fillOpacity: 0.05,
      weight: 1.5,
      dashArray: '6,5',
    }).addTo(mapRefs.map);
  }
}

function setGPSStatus(status) {
  const dot   = document.getElementById('gps-dot');
  const pulse = document.getElementById('gps-pulse');
  const label = document.getElementById('gps-label');

  const config = {
    locating:    { color: 'bg-yellow-400', label: 'Mendeteksi GPS...' },
    active:      { color: 'bg-lime-400',   label: state.isSimulatedGPS ? 'GPS Simulasi' : 'GPS Aktif' },
    error:       { color: 'bg-red-500',    label: 'GPS Off (Pakai Simulasi)' },
    unavailable: { color: 'bg-gray-400',   label: 'GPS Tidak Tersedia' },
  };

  const cfg         = config[status] || config.locating;
  dot.className     = `relative inline-flex rounded-full h-2.5 w-2.5 ${cfg.color}`;
  pulse.className   = `animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${cfg.color}`;
  label.textContent = cfg.label;
}