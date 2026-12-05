'use strict';

// 1. Manajemen NASA FIRMS MAP_KEY 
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

// 2. Parser CSV NASA FIRMS (VIIRS_SNPP_NRT)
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

// 3. Fetch & Sinkronisasi Hotspot Satelit (NASA FIRMS -> Fallback SiPongi+)
let _satelliteAbortCtrl = null;
async function fetchHotspots() {
  if (_satelliteAbortCtrl) {
    _satelliteAbortCtrl.abort();
  }
  _satelliteAbortCtrl = new AbortController();
  const signal = AbortSignal.any
    ? AbortSignal.any([_satelliteAbortCtrl.signal, AbortSignal.timeout(10000)])
    : _satelliteAbortCtrl.signal;

  const apiKey = getFirmsApiKey();

  if (apiKey) {
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(apiKey)}/VIIRS_SNPP_NRT/${INDONESIA_BBOX}/1`;
    try {
      const res = await fetch(url, { signal });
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
  const now   = new Date().toISOString();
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

async function syncSatelliteHotspots(notifyUser = false) {
  const badgeEl = document.getElementById('satellite-source-badge');
  if (badgeEl) {
    badgeEl.className   = 'source-badge source-badge-sipongi';
    badgeEl.textContent = '🛰️ Menyinkronkan Satelit...';
  }

  try {
    const result = await fetchHotspots();

    // Hapus titik satelit lama agar tidak menumpuk, lalu masukkan dataset terbaru
    state.reports = state.reports.filter(
      r => r.source !== 'nasa_firms' && r.source !== 'sipongi_backup'
    );
    state.reports.push(...result.items);

    if (badgeEl) {
      const isLive = result.source === 'nasa_firms';
      badgeEl.className   = `source-badge ${isLive ? 'source-badge-firms' : 'source-badge-sipongi'}`;
      badgeEl.textContent = `🛰️ ${result.sourceLabel} (${result.items.length} titik)`;
    }

    refreshAllDynamicViews();

    if (notifyUser) {
      const msg = result.fallbackReason
        ? `Menggunakan ${result.sourceLabel} (${result.items.length} titik) — ${result.fallbackReason}.`
        : `Berhasil menarik ${result.items.length} titik api live dari NASA FIRMS.`;
      showToast(msg, result.fallbackReason ? 'warning' : 'success', 3800);
    }
  } catch (err) {
    console.error('[GHG Satellite Sync]', err);
    if (badgeEl) badgeEl.textContent = '🛰️ Gagal Muat Satelit';
    if (notifyUser) showToast(`Gagal menyinkronkan satelit: ${err.message}`, 'error');
  }
}