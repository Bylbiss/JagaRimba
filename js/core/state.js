'use strict';

const state = {
  heatmapEnabled: true,
  windPlumeEnabled: true,
  windFromDeg: 135,
  windSpeedKmh: 18,
  selectedTacticalHotspotId: null,
  reports: [],
  userLocation: null,
  isSimulatedGPS: false,
  geofenceRadius: GEOFENCE_RADIUS_DEFAULT,
  activeFilter: 'all',
  activeFacilityFilter: 'all',
  editingReportId: null,
  pendingDeleteId: null,
  activeRouteLayer: null,
  selectedMediaFile: null,
  activeObjectUrls: [],
  lastOverpassCoords: null,
  visibleCategories: {
    danger: true,
    warning: true,
    hotspot: true,
    water: true,
    post: true,
    resolved: true,
  },
};

const mapRefs = {
  map: null,
  userMarker: null,
  dangerCircle: null,
  warningCircle: null,
  searchMarker: null,
  markerMap: {},
  layerGroups: {},
  tileLayer: null,
  gpsWatchId: null,
  heatLayer: null,
  windPlumeLayerGroup: null,
  tacticalVectorLayerGroup: null,
};