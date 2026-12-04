'use strict';

// Cache Overpass berdasarkan koordinat yang dibulatkan (~1.1 km) agar hemat kuota
const _overpassCache = new Map();

async function fetchNearbyEmergencyPOIs(lat, lng, radiusKm = 20) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
    throw new Error('Koordinat pengguna tidak valid untuk pencarian Overpass API.');
  }

  const radiusMeters = Math.min(Math.max(Math.round(radiusKm * 1000), 5000), 35000);
  const cacheKey     = `${lat.toFixed(2)}_${lng.toFixed(2)}_${radiusMeters}`;

  if (_overpassCache.has(cacheKey)) {
    return {
      fromCache: true,
      items: _overpassCache.get(cacheKey),
    };
  }

  const query = `
    [out:json][timeout:12];
    (
      node["amenity"="fire_station"](around:${radiusMeters},${lat},${lng});
      way["amenity"="fire_station"](around:${radiusMeters},${lat},${lng});
      node["emergency"="fire_hydrant"](around:${radiusMeters},${lat},${lng});
      node["emergency"="water_tank"](around:${radiusMeters},${lat},${lng});
      node["natural"="water"]["water"~"reservoir|lake"](around:${radiusMeters},${lat},${lng});
      way["natural"="water"]["water"~"reservoir|lake"](around:${radiusMeters},${lat},${lng});
    );
    out center 35;
  `;

  let lastErr = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(12000),
      });

      if (!res.ok) {
        throw new Error(`Overpass HTTP ${res.status}`);
      }

      const data  = await res.json();
      const items = mapOverpassElements(data.elements || []);
      _overpassCache.set(cacheKey, items);

      return {
        fromCache: false,
        items,
      };
    } catch (err) {
      lastErr = err;
      console.warn(`[GHG DataFetcher] Gagal pada ${endpoint}:`, err.message);
    }
  }

  throw new Error(lastErr?.message || 'Gagal menghubungi server Overpass API.');
}

function mapOverpassElements(elements) {
  const now    = new Date().toISOString();
  const mapped = [];

  elements.forEach(el => {
    const pLat = el.lat ?? el.center?.lat;
    const pLng = el.lon ?? el.center?.lon;
    if (typeof pLat !== 'number' || typeof pLng !== 'number') return;

    const tags          = el.tags || {};
    const isFireStation = tags.amenity === 'fire_station';
    const type          = isFireStation ? 'post' : 'water';

    const defaultName = isFireStation
      ? 'Pos Pemadam Kebakaran (OSM)'
      : tags.emergency === 'fire_hydrant'
        ? 'Hidran Pemadam Kebakaran (OSM)'
        : tags.emergency === 'water_tank'
          ? 'Tangki Air Darurat (OSM)'
          : 'Sumber Air / Waduk (OSM)';

    const name = tags.name || tags['name:id'] || tags.operator || defaultName;
    const addr = [tags['addr:street'], tags['addr:district'], tags['addr:city']]
      .filter(Boolean)
      .join(', ');

    const descParts = [
      isFireStation
        ? 'Fasilitas Pos Damkar dari OpenStreetMap (Overpass API).'
        : 'Titik suplai air pemadaman dari OpenStreetMap (Overpass API).',
      addr ? `Alamat: ${addr}.` : null,
      tags.phone ? `Telp: ${tags.phone}.` : null,
    ].filter(Boolean);

    mapped.push({
      id: `osm_${el.type}_${el.id}`,
      title: name,
      type,
      severity: 'low',
      lat: pLat,
      lng: pLng,
      desc: descParts.join(' '),
      timestamp: now,
      resolved: false,
      source: 'overpass_osm',
    });
  });

  return mapped;
}

async function syncNearbyOverpassPOIs(lat, lng, force = false) {
  if (!force && state.lastOverpassCoords) {
    const movedKm = haversineDistance(
      state.lastOverpassCoords.lat,
      state.lastOverpassCoords.lng,
      lat,
      lng
    );
    if (movedKm < 2) return;
  }

  state.lastOverpassCoords = { lat, lng };
  const badgeEl = document.getElementById('overpass-status-badge');
  if (badgeEl) badgeEl.textContent = '🚒 Memindai Damkar & Air (20 km)...';

  try {
    const { items, fromCache } = await fetchNearbyEmergencyPOIs(lat, lng, 20);

    // Ganti data Overpass lama dengan hasil radius GPS terbaru
    state.reports = state.reports.filter(r => r.source !== 'overpass_osm');
    state.reports.push(...items);

    const postCount  = items.filter(i => i.type === 'post').length;
    const waterCount = items.filter(i => i.type === 'water').length;

    if (badgeEl) {
      badgeEl.textContent = `🚒 OSM (20 km): ${postCount} Damkar, ${waterCount} Air${fromCache ? ' (Cache)' : ''}`;
    }

    refreshAllDynamicViews();
  } catch (err) {
    console.warn('[GHG Overpass Sync]', err.message);
    if (badgeEl) badgeEl.textContent = '🚒 OSM: Offline / Sibuk';
  }
}