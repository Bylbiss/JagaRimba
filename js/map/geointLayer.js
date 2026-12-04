'use strict';

function buildHeatmapPoints(reports) {
  const sevWeight = {
    low: 0.35,
    medium: 0.55,
    high: 0.80,
    critical: 1.0,
  };

  return reports
    .filter(r => r.type === 'hotspot' && !r.resolved)
    .map(r => {
      let weight = sevWeight[r.severity] || 0.6;
      if (typeof r.frp === 'number' && r.frp > 0) {
        // Normalisasi FRP (0 - 80+ MW) ke rentang intensitas 0.45 - 1.0
        weight = Math.min(1.0, Math.max(weight, 0.45 + r.frp / 110));
      }
      return [r.lat, r.lng, Number(weight.toFixed(2))];
    });
}

function updateGeointLayers() {
  if (!mapRefs.map) return;

  // 1. Heatmap Intensitas FRP
  if (mapRefs.heatLayer) {
    mapRefs.map.removeLayer(mapRefs.heatLayer);
    mapRefs.heatLayer = null;
  }

  if (state.heatmapEnabled && typeof L.heatLayer === 'function') {
    const heatPoints = buildHeatmapPoints(state.reports);
    if (heatPoints.length > 0) {
      mapRefs.heatLayer = L.heatLayer(heatPoints, {
        radius: 28,
        blur: 20,
        maxZoom: 11,
        gradient: {
          0.25: '#fde047',
          0.55: '#f97316',
          0.80: '#dc2626',
          1.00: '#7e22ce',
        },
      }).addTo(mapRefs.map);
    }
  }

  // 2. Sektor Kerucut Arah Angin (Downwind Smoke/Fire Spread Cone)
  if (mapRefs.windPlumeLayerGroup) {
    mapRefs.windPlumeLayerGroup.clearLayers();
    if (state.windPlumeEnabled) {
      state.reports
        .filter(r => r.type === 'hotspot' && !r.resolved)
        .forEach(r => {
          const cone = buildWindConePolygon(
            r.lat,
            r.lng,
            state.windFromDeg,
            state.windSpeedKmh,
            r.severity
          );

          L.polygon(cone.polygon, {
            color: '#f97316',
            weight: 1.2,
            dashArray: '4,4',
            fillColor: '#fb923c',
            fillOpacity: 0.16,
            interactive: false,
          }).addTo(mapRefs.windPlumeLayerGroup);
        });
    }
  }

  // 3. Evaluasi Paparan Hilir Angin pada Posisi GPS Pengguna
  const downwindBadge = document.getElementById('geoint-downwind-badge');
  if (downwindBadge) {
    if (!state.userLocation) {
      downwindBadge.className = 'source-badge downwind-safe';
      downwindBadge.textContent = '🌬️ Jalur Angin: Menunggu GPS';
    } else {
      const exposure = evaluateDownwindExposure(
        state.userLocation,
        state.reports,
        state.windFromDeg,
        state.windSpeedKmh,
        haversineDistance
      );

      if (exposure.exposedCount > 0 && exposure.nearestExposed) {
        downwindBadge.className = 'source-badge downwind-alert';
        downwindBadge.textContent = `💨 WASPADA ASAP: Hilir angin dari ${exposure.nearestExposed.report.title} (${exposure.nearestExposed.distanceKm.toFixed(1)} km)`;
      } else {
        downwindBadge.className = 'source-badge downwind-safe';
        downwindBadge.textContent = '🌬️ Jalur Angin: Aman (Upwind)';
      }
    }
  }

  // 4. Perbarui analisis taktis jika sedang terbuka
  if (state.selectedTacticalHotspotId) {
    runTacticalHotspotAnalysis(state.selectedTacticalHotspotId, false);
  }
}

function runTacticalHotspotAnalysis(hotspotId, centerMap = false) {
  const hotspot = state.reports.find(r => r.id === hotspotId && r.type === 'hotspot');
  if (!hotspot) return;

  const cat = classifyPoint(hotspot);
  if (!state.visibleCategories[cat] && mapRefs.layerGroups[cat]) {
    state.visibleCategories[cat] = true;
    mapRefs.layerGroups[cat].addTo(mapRefs.map);
    const chip = document.querySelector(`.legend-chip[data-layer-cat="${cat}"]`);
    if (chip) chip.classList.add('active');
  }

  state.selectedTacticalHotspotId = hotspotId;
  const result = analyzeHotspotTactical(hotspot, state.reports, haversineDistance);
  if (!result) return;

  if (mapRefs.tacticalVectorLayerGroup) {
    mapRefs.tacticalVectorLayerGroup.clearLayers();

    if (result.nearestWater) {
      const w = result.nearestWater.item;
      L.polyline([[hotspot.lat, hotspot.lng], [w.lat, w.lng]], {
        color: '#0284c7',
        weight: 3,
        dashArray: '7,6',
        opacity: 0.9,
      }).addTo(mapRefs.tacticalVectorLayerGroup);
    }

    if (result.nearestPost) {
      const p = result.nearestPost.item;
      L.polyline([[hotspot.lat, hotspot.lng], [p.lat, p.lng]], {
        color: '#d97706',
        weight: 3,
        dashArray: '7,6',
        opacity: 0.9,
      }).addTo(mapRefs.tacticalVectorLayerGroup);
    }
  }

  const card      = document.getElementById('geoint-tactical-card');
  const titleEl   = document.getElementById('geoint-target-title');
  const subEl     = document.getElementById('geoint-target-subtitle');
  const waterName = document.getElementById('geoint-water-name');
  const waterMeta = document.getElementById('geoint-water-meta');
  const postName  = document.getElementById('geoint-post-name');
  const postMeta  = document.getElementById('geoint-post-meta');
  const adviceEl  = document.getElementById('geoint-tactical-advice');

  const coneInfo = buildWindConePolygon(
    hotspot.lat,
    hotspot.lng,
    state.windFromDeg,
    state.windSpeedKmh,
    hotspot.severity
  );

  titleEl.textContent = `🎯 Analisis Taktis: ${hotspot.title}`;
  subEl.textContent   = `Arah Penjalaran Asap/Api: ${coneInfo.downwindCardinal} (${coneInfo.downwindDeg}°) • Jangkauan Sektor ${coneInfo.lengthKm} km`;

  if (result.nearestWater) {
    waterName.textContent = result.nearestWater.item.title;
    waterMeta.textContent = `📏 ${result.nearestWater.distanceKm.toFixed(2)} km • Azimuth ${result.nearestWater.bearing.degrees}° (${result.nearestWater.bearing.cardinal})`;
  } else {
    waterName.textContent = 'Tidak ditemukan';
    waterMeta.textContent = '—';
  }

  if (result.nearestPost) {
    postName.textContent = result.nearestPost.item.title;
    postMeta.textContent = `📏 ${result.nearestPost.distanceKm.toFixed(2)} km • Azimuth ${result.nearestPost.bearing.degrees}° (${result.nearestPost.bearing.cardinal})`;
  } else {
    postName.textContent = 'Tidak ditemukan';
    postMeta.textContent = '—';
  }

  adviceEl.textContent = `🧭 Rekomendasi Taktis: ${result.tacticalAdvice}`;
  card.classList.remove('hidden');

  if (centerMap && mapRefs.map) {
    const boundsPoints = [[hotspot.lat, hotspot.lng]];
    if (result.nearestWater) boundsPoints.push([result.nearestWater.item.lat, result.nearestWater.item.lng]);
    if (result.nearestPost) boundsPoints.push([result.nearestPost.item.lat, result.nearestPost.item.lng]);
    mapRefs.map.fitBounds(L.latLngBounds(boundsPoints), { padding: [50, 50] });
  }
}

function clearTacticalHotspotAnalysis() {
  state.selectedTacticalHotspotId = null;
  if (mapRefs.tacticalVectorLayerGroup) mapRefs.tacticalVectorLayerGroup.clearLayers();
  const card = document.getElementById('geoint-tactical-card');
  if (card) card.classList.add('hidden');
}