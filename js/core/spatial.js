'use strict';

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad) {
  return (rad * 180) / Math.PI;
}

// 1. Jarak Haversine & Klasifikasi Dinamis 5 Kategori Titik
function haversineDistance(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

function classifyPoint(report) {
  if (report.resolved) return 'resolved';
  if (report.type === 'water') return 'water';
  if (report.type === 'post') return 'post';

  if (report.type === 'hotspot' && state.userLocation) {
    const dist = haversineDistance(
      state.userLocation.lat,
      state.userLocation.lng,
      report.lat,
      report.lng
    );
    if (dist < state.geofenceRadius) return 'danger';
    if (dist < state.geofenceRadius * 1.5) return 'warning';
  }
  return 'hotspot';
}

function decodePolyline6(encoded) {
  const latlngs = [];
  let index = 0;
  let lat   = 0;
  let lng   = 0;
  const PRECISION = 1e6;

  while (index < encoded.length) {
    let result = 0;
    let shift  = 0;
    let byte;

    do {
      byte    = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift  += 5;
    } while (byte >= 0x20);

    const dLat = (result & 1) ? ~(result >> 1) : (result >> 1);
    lat += dLat;

    result = 0;
    shift  = 0;

    do {
      byte    = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift  += 5;
    } while (byte >= 0x20);

    const dLng = (result & 1) ? ~(result >> 1) : (result >> 1);
    lng += dLng;

    latlngs.push([lat / PRECISION, lng / PRECISION]);
  }

  return latlngs;
}

// 2. Perhitungan Geodesik Maju (Titik Awal + Bearing + Jarak -> Koordinat Baru)
function destinationPoint(lat, lng, bearingDeg, distanceKm) {
  const angularDist = distanceKm / EARTH_RADIUS_KM;
  const bearing     = toRad(bearingDeg);
  const lat1        = toRad(lat);
  const lng1        = toRad(lng);

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDist) +
    Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearing)
  );

  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDist) * Math.cos(lat1),
      Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2)
    );

  return [toDeg(lat2), ((toDeg(lng2) + 540) % 360) - 180];
}

// 3. Perhitungan Azimuth Kompas (Bearing 0° - 360°) & Arah Mata Angin
function calculateBearing(lat1, lng1, lat2, lng2) {
  const phi1    = toRad(lat1);
  const phi2    = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

  const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
  return {
    degrees: Math.round(bearing),
    cardinal: bearingToCardinal(bearing),
  };
}

function bearingToCardinal(deg) {
  const dirs = [
    'Utara (U)',
    'Timur Laut (TL)',
    'Timur (T)',
    'Tenggara (TG)',
    'Selatan (S)',
    'Barat Daya (BD)',
    'Barat (B)',
    'Barat Laut (BL)',
  ];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return dirs[idx];
}

// 4. Pemodelan Sektor Kerucut Penjalaran Asap/Api Searah Angin
function getSpreadLengthKm(windSpeedKmh, severity) {
  const baseKm      = severity === 'critical' ? 3.5 : severity === 'high' ? 2.5 : 1.8;
  const speedFactor = Math.max(0, Number(windSpeedKmh) || 0) * 0.18;
  return Number((baseKm + speedFactor).toFixed(2));
}

function buildWindConePolygon(lat, lng, windFromDeg, windSpeedKmh, severity = 'medium') {
  const downwindDeg = (Number(windFromDeg) + 180) % 360;
  const halfAngle   = 22.5; // Total bukaan sektor 45 derajat
  const lengthKm    = getSpreadLengthKm(windSpeedKmh, severity);

  const arcPoints = [];
  const steps     = 7;
  for (let i = 0; i <= steps; i++) {
    const angle = downwindDeg - halfAngle + (i * (halfAngle * 2)) / steps;
    arcPoints.push(destinationPoint(lat, lng, angle, lengthKm));
  }

  return {
    polygon: [[lat, lng], ...arcPoints],
    downwindDeg,
    downwindCardinal: bearingToCardinal(downwindDeg),
    lengthKm,
  };
}

// 5. Evaluasi Paparan Hilir Angin (Downwind Hazard Check) pada Posisi GPS
function evaluateDownwindExposure(
  userLoc,
  reports,
  windFromDeg,
  windSpeedKmh,
  haversineFn = haversineDistance
) {
  if (!userLoc) return { exposedCount: 0, nearestExposed: null };

  const downwindDeg = (Number(windFromDeg) + 180) % 360;
  const halfAngle   = 22.5;
  const exposedList = [];

  reports
    .filter(r => r.type === 'hotspot' && !r.resolved)
    .forEach(r => {
      const distKm     = haversineFn(r.lat, r.lng, userLoc.lat, userLoc.lng);
      const maxRangeKm = getSpreadLengthKm(windSpeedKmh, r.severity);

      if (distKm <= maxRangeKm) {
        const bearingToUser = calculateBearing(r.lat, r.lng, userLoc.lat, userLoc.lng).degrees;
        let angleDiff = Math.abs(bearingToUser - downwindDeg);
        if (angleDiff > 180) angleDiff = 360 - angleDiff;

        if (angleDiff <= halfAngle) {
          exposedList.push({
            report: r,
            distanceKm: distKm,
            maxRangeKm,
            angleDiff: Math.round(angleDiff),
          });
        }
      }
    });

  exposedList.sort((a, b) => a.distanceKm - b.distanceKm);
  return {
    exposedCount: exposedList.length,
    nearestExposed: exposedList[0] || null,
  };
}

// 6. Analisis Taktis GEOINT: Sumber Air & Posko Terdekat dari Suatu Hotspot
function analyzeHotspotTactical(hotspot, allReports, haversineFn = haversineDistance) {
  if (!hotspot) return null;

  const activeWaters = allReports.filter(r => r.type === 'water' && !r.resolved);
  const activePosts  = allReports.filter(r => r.type === 'post' && !r.resolved);

  const findNearest = (list) => {
    if (list.length === 0) return null;
    return list
      .map(item => ({
        item,
        distanceKm: haversineFn(hotspot.lat, hotspot.lng, item.lat, item.lng),
        bearing: calculateBearing(hotspot.lat, hotspot.lng, item.lat, item.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)[0];
  };

  const nearestWater = findNearest(activeWaters);
  const nearestPost  = findNearest(activePosts);

  let tacticalAdvice = 'Siapkan regu pemantauan perimeter dan verifikasi akses jalan darat.';
  if (nearestWater && nearestWater.distanceKm <= 2.5) {
    tacticalAdvice = `Sumber air sangat dekat (${nearestWater.distanceKm.toFixed(2)} km). Ideal untuk pemompaan langsung / estafet selang.`;
  } else if (nearestWater && nearestWater.distanceKm <= 15) {
    tacticalAdvice = `Jarak sumber air ${nearestWater.distanceKm.toFixed(2)} km. Disarankan dukungan tangki suplai atau heli water bombing.`;
  } else if (nearestWater) {
    tacticalAdvice = `Sumber air jauh (${nearestWater.distanceKm.toFixed(1)} km). Prioritaskan sekat bakar (firebreak) dan tangki air kapasitas besar.`;
  }

  return {
    hotspot,
    nearestWater,
    nearestPost,
    tacticalAdvice,
  };
}