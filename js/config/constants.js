'use strict';

const EARTH_RADIUS_KM    = 6371;
const MAP_DEFAULT_CENTER = [-2.5, 118.0];
const MAP_DEFAULT_ZOOM   = 5;

const TILE_STREET    = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_SATELLITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

const GEOFENCE_RADIUS_DEFAULT = 2;
const MAX_MEDIA_BYTES         = 50 * 1024 * 1024; // 50 MB

const DATA_VERSION     = '2026-karhutla-fase2-v1';
const EXTERNAL_SOURCES = ['nasa_firms', 'sipongi_backup', 'overpass_osm'];

// Konfigurasi Integrasi Satelit & Overpass OSM
const FIRMS_KEY_STORAGE  = 'ghg_nasa_firms_map_key_v1';
const INDONESIA_BBOX     = '95,-11,141,6'; // West, South, East, North
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// Konfigurasi IndexedDB Vault (.enc Multimedia)
const VAULT_DB_NAME    = 'GeoHotspotVaultDB';
const VAULT_DB_VERSION = 1;
const VAULT_STORE_NAME = 'encrypted_media';

// Konfigurasi Kriptografi Web Crypto API & Akun Petugas Purwarupa
const CRYPTO_VAULT_META_KEY   = 'ghg_bpbd_crypto_vault_v2';
const CRYPTO_SESSION_AUTH_KEY = 'ghg_officer_session_v2';
const PBKDF2_ITERATIONS       = 100000;
const RSA_MODULUS_LENGTH      = 2048;

const OFFICER_ACCOUNTS = [
  {
    username: 'admin_bpbd',
    password: 'bpbd2026',
    fullName: 'Komandan Posko BPBD',
    unit: 'Pusdalops BPBD Karhutla',
    role: 'admin',
  },
  {
    username: 'petugas_agni',
    password: 'agni2026',
    fullName: 'Regu Manggala Agni',
    unit: 'Daops Manggala Agni KLHK',
    role: 'officer',
  },
];