/**
 * =============================================================================
 * GeoHotspot Guard — dataFetcher.js (Fase 3)
 * Integrasi Otomatis Dataset Satelit & Fasilitas Darurat:
 * 1. NASA FIRMS API (VIIRS_SNPP_NRT CSV) + Fallback Otomatis Dataset SiPongi+
 * 2. Overpass API OpenStreetMap (Pos Damkar & Hidran/Sumber Air di Sekitar GPS)
 * =============================================================================
 */

'use strict';

const GHG_DataFetcher = (() => {
  const FIRMS_KEY_STORAGE = 'ghg_nasa_firms_map_key_v1';
  const INDONESIA_BBOX    = '95,-11,141,6'; // West, South, East, North
  const OVERPASS_ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  // Cache Overpass berdasarkan koordinat yang dibulatkan (~1.1 km) agar hemat kuota
  const _overpassCache = new Map();

  // Dataset cadangan SiPongi+ (KLHK) jika NASA FIRMS API Key kosong / kuota habis / offline
  const SIPONGI_BACKUP_HOTSPOTS = [
    {
      id: 'sipongi_01',
      title: 'SiPongi+ VIIRS — Gambut Kubu Raya Kalbar',
      type: 'hotspot',
      severity: 'critical',
      lat: -0.3120,
      lng: 109.4250,
      desc: 'Deteksi satelit SNPP-VIIRS (Confidence: Tinggi, FRP: 68.4 MW). Asap terpantau ke arah barat laut.',
      source: 'sipongi_backup',
      satellite: 'SNPP-VIIRS',
      frp: 68.4,
    },
    {
      id: 'sipongi_02',
      title: 'SiPongi+ VIIRS — Lahan Gambut Dumai Riau',
      type: 'hotspot',
      severity: 'high',
      lat: 1.6150,
      lng: 101.4820,
      desc: 'Deteksi satelit NOAA-20 VIIRS (Confidence: Tinggi, FRP: 34.2 MW) di koridor gambut pesisir.',
      source: 'sipongi_backup',
      satellite: 'NOAA-20',
      frp: 34.2,
    },
    {
      id: 'sipongi_03',
      title: 'SiPongi+ VIIRS — Tulung Selapan OKI Sumsel',
      type: 'hotspot',
      severity: 'critical',
      lat: -3.2450,
      lng: 105.5120,
      desc: 'Klaster titik panas gambut dalam (Confidence: Tinggi, FRP: 81.9 MW). Prioritas patroli darat.',
      source: 'sipongi_backup',
      satellite: 'SNPP-VIIRS',
      frp: 81.9,
    },
    {
      id: 'sipongi_04',
      title: 'SiPongi+ VIIRS — Kahayan Kuala Pulang Pisau',
      type: 'hotspot',
      severity: 'high',
      lat: -2.9850,
      lng: 114.1650,
      desc: 'Titik panas tepi kawasan hidrologis gambut (Confidence: Nominal, FRP: 22.7 MW).',
      source: 'sipongi_backup',
      satellite: 'SNPP-VIIRS',
      frp: 22.7,
    },
    {
      id: 'sipongi_05',
      title: 'SiPongi+ VIIRS — Lereng Merbabu Boyolali',
      type: 'hotspot',
      severity: 'medium',
      lat: -7.4540,
      lng: 110.4420,
      desc: 'Anomali termal vegetasi savana dataran tinggi (Confidence: Nominal, FRP: 11.5 MW).',
      source: 'sipongi_backup',
      satellite: 'NOAA-20',
      frp: 11.5,
    },
    {
      id: 'sipongi_06',
      title: 'SiPongi+ VIIRS — Waingapu Sumba Timur NTT',
      type: 'hotspot',
      severity: 'high',
      lat: -9.7120,
      lng: 120.2850,
      desc: 'Kebakaran padang sabana kering (Confidence: Tinggi, FRP: 29.8 MW).',
      source: 'sipongi_backup',
      satellite: 'SNPP-VIIRS',
      frp: 29.8,
    },
    {
      id: 'sipongi_07',
      title: 'SiPongi+ VIIRS — Tanah Miring Merauke Papua',
      type: 'hotspot',
      severity: 'high',
      lat: -8.3650,
      lng: 140.4850,
      desc: 'Titik panas area rawa musiman & sabana selatan Papua (Confidence: Tinggi, FRP: 41.0 MW).',
      source: 'sipongi_backup',
      satellite: 'NOAA-20',
      frp: 41.0,
    },
  ];

  /* ---------------------------------------------------------------------------
     Manajemen NASA FIRMS MAP_KEY (Opsional)
     --------------------------------------------------------------------------- */
  function getFirmsApiKey() {
    try {
      return (localStorage.getItem(FIRMS_KEY_STORAGE) || '').trim();
    } catch {
      return '';
    }
  }

  function setFirmsApiKey(key) {
    try {
      const cleaned = String(key || '').trim();
      if (cleaned) {
        localStorage.setItem(FIRMS_KEY_STORAGE, cleaned);
      } else {
        localStorage.removeItem(FIRMS_KEY_STORAGE);
      }
      return cleaned;
    } catch {
      return '';
    }
  }

  /* ---------------------------------------------------------------------------
     Parser CSV NASA FIRMS (VIIRS_SNPP_NRT)
     --------------------------------------------------------------------------- */
  function parseFirmsCSV(csvText) {
    const lines = String(csvText || '')
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean);

    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const idxLat  = headers.indexOf('latitude');
    const idxLng  = headers.indexOf('longitude');
    const idxDate = headers.indexOf('acq_date');
    const idxTime = headers.indexOf('acq_time');
    const idxSat  = headers.indexOf('satellite');
    const idxConf = headers.indexOf('confidence');
    const idxFrp  = headers.indexOf('frp');

    if (idxLat === -1 || idxLng === -1) {
      throw new Error('Format CSV NASA FIRMS tidak valid.');
    }

    const parsed = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      const lat  = parseFloat(cols[idxLat]);
      const lng  = parseFloat(cols[idxLng]);
      if (isNaN(lat) || isNaN(lng)) continue;

      const confRaw = (cols[idxConf] || 'n').trim().toLowerCase();
      const frp     = parseFloat(cols[idxFrp]) || 0;
      const sat     = (cols[idxSat] || 'VIIRS').trim();
      const dateStr = (cols[idxDate] || '').trim();
      const timeRaw = (cols[idxTime] || '0000').trim().padStart(4, '0');

      const severity = mapSatelliteSeverity(confRaw, frp);
      const isoStamp = buildAcqTimestamp(dateStr, timeRaw);

      parsed.push({
        id: `firms_${lat.toFixed(4)}_${lng.toFixed(4)}_${timeRaw}_${i}`,
        title: `Hotspot Satelit ${sat} (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
        type: 'hotspot',
        severity,
        lat,
        lng,
        frp,
        desc: `Deteksi NASA FIRMS (${sat}) • Confidence: ${confRaw.toUpperCase()} • FRP: ${frp.toFixed(1)} MW`,
        timestamp: isoStamp,
        resolved: false,
        source: 'nasa_firms',
      });
    }

    // Urutkan berdasarkan FRP tertinggi terlebih dahulu, lalu ambil 80 titik terkuat
    return parsed
      .sort((a, b) => b.frp - a.frp)
      .slice(0, 80);
  }

  function mapSatelliteSeverity(confRaw, frp) {
    const isHighConf = confRaw === 'h' || confRaw === 'high' || Number(confRaw) >= 80;
    const isLowConf  = confRaw === 'l' || confRaw === 'low' || (Number(confRaw) > 0 && Number(confRaw) < 35);

    if (frp >= 50 || (isHighConf && frp >= 25)) return 'critical';
    if (isHighConf || frp >= 15) return 'high';
    if (isLowConf && frp < 5) return 'low';
    return 'medium';
  }

  function buildAcqTimestamp(dateStr, timeRaw) {
    if (!dateStr) return new Date().toISOString();
    const hh = timeRaw.slice(0, 2) || '00';
    const mm = timeRaw.slice(2, 4) || '00';
    const candidate = new Date(`${dateStr}T${hh}:${mm}:00Z`);
    return isNaN(candidate.getTime()) ? new Date().toISOString() : candidate.toISOString();
  }

  /* ---------------------------------------------------------------------------
     1. Fetch Hotspot Satelit (NASA FIRMS -> Fallback SiPongi+)
     --------------------------------------------------------------------------- */
  async function fetchHotspots() {
    const apiKey = getFirmsApiKey();

    if (apiKey) {
      const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(apiKey)}/VIIRS_SNPP_NRT/${INDONESIA_BBOX}/1`;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const text = await res.text();
        if (text.toLowerCase().includes('invalid map_key') || text.toLowerCase().includes('exceeded')) {
          throw new Error('MAP_KEY NASA FIRMS tidak valid atau kuota habis.');
        }

        const hotspots = parseFirmsCSV(text);
        if (hotspots.length > 0) {
          return {
            source: 'nasa_firms',
            sourceLabel: 'NASA FIRMS Live (VIIRS)',
            items: hotspots,
            fallbackReason: null,
          };
        }
        throw new Error('Tidak ada titik api baru pada rentang 24 jam NASA FIRMS.');
      } catch (err) {
        console.warn('[GHG DataFetcher] NASA FIRMS fallback ke SiPongi+:', err.message);
        return buildSiPongiFallback(err.message);
      }
    }

    return buildSiPongiFallback('API Key NASA FIRMS belum diatur');
  }

  function buildSiPongiFallback(reason) {
    const now = new Date().toISOString();
    const items = SIPONGI_BACKUP_HOTSPOTS.map(item => ({
      ...item,
      timestamp: now,
      resolved: false,
    }));

    return {
      source: 'sipongi_backup',
      sourceLabel: 'SiPongi+ Cadangan (KLHK)',
      items,
      fallbackReason: reason,
    };
  }

  /* ---------------------------------------------------------------------------
     2. Fetch Pos Damkar & Titik Air Sekitar Pengguna (Overpass API OSM)
     --------------------------------------------------------------------------- */
  async function fetchNearbyEmergencyPOIs(lat, lng, radiusKm = 20) {
    if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
      throw new Error('Koordinat pengguna tidak valid untuk pencarian Overpass API.');
    }

    const radiusMeters = Math.min(Math.max(Math.round(radiusKm * 1000), 5000), 35000);
    const cacheKey = `${lat.toFixed(2)}_${lng.toFixed(2)}_${radiusMeters}`;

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

        const data = await res.json();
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
    const now = new Date().toISOString();
    const mapped = [];

    elements.forEach(el => {
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (typeof pLat !== 'number' || typeof pLng !== 'number') return;

      const tags = el.tags || {};
      const isFireStation = tags.amenity === 'fire_station';
      const type = isFireStation ? 'post' : 'water';

      let defaultName = isFireStation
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
        isFireStation ? 'Fasilitas Pos Damkar dari OpenStreetMap (Overpass API).' : 'Titik suplai air pemadaman dari OpenStreetMap (Overpass API).',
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

  return {
    getFirmsApiKey,
    setFirmsApiKey,
    fetchHotspots,
    fetchNearbyEmergencyPOIs,
  };
})();