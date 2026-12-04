/**
 * =============================================================================
 * GeoHotspot Guard — script.js (Fase 1 + Fase 2 Terintegrasi)
 * Sistem Pemantauan Titik Api, Klasifikasi Zona Radius, Rute Multi-Target,
 * Role-Based Auth, Enkripsi AES-256-GCM & Hybrid RSA-OAEP Multimedia (.enc)
 * =============================================================================
 */

'use strict';

/* =============================================================================
   SECTION 1 — CONSTANTS & INITIAL DATASET
   ============================================================================= */

const MAP_DEFAULT_CENTER = [-2.5, 118.0];
const MAP_DEFAULT_ZOOM   = 5;

const TILE_STREET    = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_SATELLITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

const GEOFENCE_RADIUS_DEFAULT = 2;
const MAX_MEDIA_BYTES         = 50 * 1024 * 1024; // 50 MB

const INITIAL_REPORTS = [
  /* ── SUMATRA ─────────────────────────────────────────────────── */
  { id: 'hs001', title: 'Karhutla Aceh Tengah — Lut Tawar', type: 'hotspot', severity: 'high', lat: 4.6280, lng: 96.9290, desc: 'Hutan pinus dan semak di sekitar Danau Lut Tawar terbakar ±320 ha.', timestamp: '2025-08-15T07:30:00', resolved: false },
  { id: 'hs002', title: 'Karhutla Aceh Barat — Sungai Mas', type: 'hotspot', severity: 'medium', lat: 4.0700, lng: 96.3500, desc: 'Lahan perladangan berpindah terbakar, asap tipis menyebar ke pesisir barat Aceh.', timestamp: '2025-09-02T09:00:00', resolved: false },
  { id: 'hs003', title: 'Karhutla Gambut Siak — Blok C7', type: 'hotspot', severity: 'critical', lat: 0.8650, lng: 102.1050, desc: 'Lahan gambut dalam terbakar, ISPU kategori Berbahaya >300 µg/m³. Luasan ±2.400 ha.', timestamp: '2025-09-14T06:30:00', resolved: false },
  { id: 'hs004', title: 'Karhutla Rokan Hilir — Kubu', type: 'hotspot', severity: 'critical', lat: 1.9500, lng: 100.9800, desc: 'Hotspot meluas di kawasan konsesi, 3 desa terancam. Tim gabungan TNI-BPBD dikirim.', timestamp: '2025-09-21T08:15:00', resolved: false },
  { id: 'hs005', title: 'Karhutla Pelalawan — Kerumutan', type: 'hotspot', severity: 'high', lat: 0.1860, lng: 102.3200, desc: 'Gambut Kerumutan terbakar ±680 ha, Suaka Margasatwa terancam.', timestamp: '2025-08-30T10:45:00', resolved: false },
  { id: 'hs006', title: 'Karhutla Tanjung Jabung Timur', type: 'hotspot', severity: 'critical', lat: -1.4100, lng: 103.9600, desc: 'Gambut pesisir terbakar ±3.800 ha, BNPB kerahkan helikopter water bombing.', timestamp: '2025-09-05T06:45:00', resolved: false },
  { id: 'hs007', title: 'Karhutla Muaro Jambi — Candi', type: 'hotspot', severity: 'high', lat: -1.6400, lng: 103.6500, desc: 'Titik api aktif di sekitar Candi Muaro Jambi, luas ±210 ha.', timestamp: '2025-09-18T08:30:00', resolved: false },
  { id: 'hs008', title: 'Karhutla OKI — Pangkalan Lampam', type: 'hotspot', severity: 'critical', lat: -3.5800, lng: 105.1500, desc: 'Episentrum karhutla nasional, gambut terbakar 2–4 m dalam.', timestamp: '2025-09-17T07:20:00', resolved: false },
  { id: 'hs009', title: 'Karhutla Musi Banyuasin — Bayung Lincir', type: 'hotspot', severity: 'high', lat: -2.8200, lng: 103.7500, desc: 'Semak dan gambut terbakar ±1.200 ha, asap tebal mengganggu jarak pandang.', timestamp: '2025-09-22T08:00:00', resolved: false },
  { id: 'hs010', title: 'Karhutla Pasaman — Talamau', type: 'hotspot', severity: 'medium', lat: 0.2100, lng: 99.8200, desc: 'Hutan sekunder lereng Gunung Talamau terbakar ±180 ha.', timestamp: '2025-09-05T11:00:00', resolved: false },
  { id: 'hs011', title: 'Karhutla Way Kanan — Bukit Kemuning', type: 'hotspot', severity: 'high', lat: -4.5600, lng: 104.2300, desc: 'Kebakaran hutan tanaman industri dan kawasan konservasi ±420 ha.', timestamp: '2025-10-08T10:00:00', resolved: false },

  /* ── JAWA & BALI ─────────────────────────────────────────────── */
  { id: 'hj001', title: 'Karhutla Gunung Ciremai — Kuningan', type: 'hotspot', severity: 'high', lat: -6.8920, lng: 108.4090, desc: 'Savana dan semak terbakar di ketinggian 1.800–2.400 mdpl, luas ±200 ha.', timestamp: '2025-09-28T12:30:00', resolved: false },
  { id: 'hj002', title: 'Karhutla Gunung Sumbing — Magelang', type: 'hotspot', severity: 'high', lat: -7.3840, lng: 110.0670, desc: 'Vegetasi lereng selatan Gunung Sumbing terbakar ±150 ha.', timestamp: '2025-09-30T13:00:00', resolved: false },
  { id: 'hj003', title: 'Karhutla Gunung Lawu — Karanganyar', type: 'hotspot', severity: 'medium', lat: -7.6290, lng: 111.1910, desc: 'Rumput alang-alang lereng selatan Lawu terbakar, patroli Manggala Agni aktif.', timestamp: '2025-10-15T14:45:00', resolved: false },
  { id: 'hj004', title: 'Karhutla TN Bromo Tengger Semeru', type: 'hotspot', severity: 'critical', lat: -7.9425, lng: 112.9500, desc: 'Savana Bromo terbakar ±4.500 ha, asap tebal, akses wisata ditutup total.', timestamp: '2025-09-05T09:00:00', resolved: false },
  { id: 'hj005', title: 'Karhutla Gunung Arjuno — Pasuruan', type: 'hotspot', severity: 'high', lat: -7.7290, lng: 112.5940, desc: 'Berhasil dipadamkan oleh Manggala Agni + modifikasi cuaca BRIN.', timestamp: '2025-08-12T08:00:00', resolved: true },
  { id: 'hj006', title: 'Karhutla Gunung Agung — Karangasem Bali', type: 'hotspot', severity: 'medium', lat: -8.3428, lng: 115.5076, desc: 'Semak kering lereng Gunung Agung terbakar ±80 ha.', timestamp: '2025-10-20T14:00:00', resolved: false },

  /* ── KALIMANTAN ──────────────────────────────────────────────── */
  { id: 'hk001', title: 'Karhutla Ketapang — Matan Hilir', type: 'hotspot', severity: 'critical', lat: -1.8600, lng: 110.0000, desc: 'Gambut pesisir terbakar, ISPU PM2.5 > 500 µg/m³.', timestamp: '2025-09-10T06:10:00', resolved: false },
  { id: 'hk002', title: 'Karhutla Kubu Raya — Sungai Kakap', type: 'hotspot', severity: 'high', lat: -0.2200, lng: 109.5100, desc: 'Gambut pinggiran Pontianak terbakar, jarak dari fasilitas publik < 3 km.', timestamp: '2025-09-25T10:00:00', resolved: false },
  { id: 'hk003', title: 'Karhutla Pulang Pisau — Sebangau', type: 'hotspot', severity: 'critical', lat: -2.3400, lng: 114.0200, desc: 'TN Sebangau terbakar ±5.100 ha gambut dalam. 5 helikopter aktif.', timestamp: '2025-09-08T05:50:00', resolved: false },
  { id: 'hk004', title: 'Karhutla Kapuas — Mantangai', type: 'hotspot', severity: 'critical', lat: -2.5500, lng: 114.7800, desc: 'Ribuan hotspot MODIS/VIIRS terdeteksi, status siaga darurat Kalteng.', timestamp: '2025-09-12T06:00:00', resolved: false },
  { id: 'hk005', title: 'Karhutla Barito Selatan — Jenamas', type: 'hotspot', severity: 'high', lat: -1.8200, lng: 114.8300, desc: 'Hutan sekunder 320 ha terbakar, jarak 8 km dari permukiman.', timestamp: '2025-10-01T11:00:00', resolved: false },
  { id: 'hk006', title: 'Karhutla Hulu Sungai Selatan — Loksado', type: 'hotspot', severity: 'high', lat: -2.5800, lng: 115.6400, desc: 'Hutan pegunungan Meratus terbakar ±260 ha.', timestamp: '2025-09-19T10:30:00', resolved: false },
  { id: 'hk007', title: 'Karhutla Kutai Kartanegara — Kembang Janggut', type: 'hotspot', severity: 'high', lat: -0.5100, lng: 116.6900, desc: 'Hutan sekunder dan semak terbakar ±500 ha dekat kawasan IKN.', timestamp: '2025-09-27T08:00:00', resolved: false },
  { id: 'hk008', title: 'Karhutla Berau — Kelay', type: 'hotspot', severity: 'medium', lat: 1.9900, lng: 116.8000, desc: 'Lahan pertanian dan semak terbakar ±130 ha.', timestamp: '2025-10-12T09:30:00', resolved: false },

  /* ── SULAWESI, NUSA TENGGARA, MALUKU, PAPUA ──────────────────── */
  { id: 'hsl001', title: 'Karhutla Donggala — Kulawi Sulteng', type: 'hotspot', severity: 'high', lat: -1.3300, lng: 119.9000, desc: 'Hutan tropis pegunungan terbakar ±350 ha dekat TN Lore Lindu.', timestamp: '2025-09-14T11:00:00', resolved: false },
  { id: 'hsl002', title: 'Karhutla Banggai — Luwuk', type: 'hotspot', severity: 'medium', lat: -1.5570, lng: 122.8460, desc: 'Lahan savana terbakar ±190 ha, api sudah terkendali.', timestamp: '2025-07-22T10:00:00', resolved: true },
  { id: 'hsl003', title: 'Karhutla Kolaka Utara — Sultra', type: 'hotspot', severity: 'medium', lat: -3.2800, lng: 121.6100, desc: 'Kebun dan hutan sekunder terbakar ±170 ha.', timestamp: '2025-10-05T08:30:00', resolved: false },
  { id: 'hsl004', title: 'Karhutla Mamuju — Sulbar', type: 'hotspot', severity: 'high', lat: -2.6800, lng: 119.0600, desc: 'Hutan tanaman industri akasia terbakar ±280 ha.', timestamp: '2025-08-20T10:00:00', resolved: false },
  { id: 'hnt001', title: 'Karhutla TN Tambora — Dompu NTB', type: 'hotspot', severity: 'critical', lat: -8.2490, lng: 117.9880, desc: 'Savana lereng Gunung Tambora terbakar ±2.700 ha.', timestamp: '2025-09-25T07:00:00', resolved: false },
  { id: 'hnt002', title: 'Karhutla Flores Timur — Ile Api NTT', type: 'hotspot', severity: 'high', lat: -8.2900, lng: 123.0100, desc: 'Savana terbakar ±390 ha di lereng Gunung Ile Api.', timestamp: '2025-10-01T08:00:00', resolved: false },
  { id: 'hnt003', title: 'Karhutla Sumba Timur — Nggongi NTT', type: 'hotspot', severity: 'high', lat: -9.8800, lng: 120.2100, desc: 'Savana padang penggembalaan terbakar ±550 ha.', timestamp: '2025-09-18T09:30:00', resolved: false },
  { id: 'hnt004', title: 'Karhutla TN Komodo — Labuan Bajo', type: 'hotspot', severity: 'medium', lat: -8.5800, lng: 119.8900, desc: 'Savana pulau kecil sekitar Komodo terbakar ±95 ha.', timestamp: '2025-08-28T14:00:00', resolved: false },
  { id: 'hm001', title: 'Karhutla Seram — Maluku Tengah', type: 'hotspot', severity: 'high', lat: -3.1600, lng: 129.4600, desc: 'Hutan primer Pulau Seram terbakar ±600 ha.', timestamp: '2025-09-16T07:30:00', resolved: false },
  { id: 'hm002', title: 'Karhutla Halmahera Barat — Malut', type: 'hotspot', severity: 'medium', lat: 1.1400, lng: 127.5200, desc: 'Lahan pertanian dan hutan sekunder terbakar ±210 ha.', timestamp: '2025-09-10T11:00:00', resolved: false },
  { id: 'hp001', title: 'Karhutla Merauke — Savana Wasur', type: 'hotspot', severity: 'critical', lat: -7.4900, lng: 140.4000, desc: 'TN Wasur terbakar ±8.200 ha — savana dan rawa gambut terancam.', timestamp: '2025-09-20T06:00:00', resolved: false },
  { id: 'hp002', title: 'Karhutla Boven Digoel — Jair', type: 'hotspot', severity: 'high', lat: -6.5000, lng: 139.5000, desc: 'Hutan dataran rendah terbakar ±1.100 ha.', timestamp: '2025-09-22T07:00:00', resolved: false },
  { id: 'hp003', title: 'Karhutla Sorong Selatan — Teminabuan', type: 'hotspot', severity: 'medium', lat: -1.4400, lng: 132.0100, desc: 'Hutan sekunder dan kebun sagu terbakar ±230 ha.', timestamp: '2025-10-03T10:00:00', resolved: false },

  /* ── TITIK SUMBER AIR ────────────────────────────────────────── */
  { id: 'w001', title: 'Danau Laut Tawar — Aceh Tengah', type: 'water', severity: 'low', lat: 4.6090, lng: 96.9580, desc: 'Danau kaldera alami, kapasitas besar untuk pengisian water bomber.', timestamp: '2025-01-08T07:00:00', resolved: false },
  { id: 'w002', title: 'Sumber Air Danau Bawah — Siak Riau', type: 'water', severity: 'low', lat: 0.9500, lng: 101.9800, desc: 'Pompa 800 L/menit, akses helikopter tersedia.', timestamp: '2025-01-10T08:00:00', resolved: false },
  { id: 'w003', title: 'Sungai Batanghari — Titik Pompa Jambi', type: 'water', severity: 'low', lat: -1.5600, lng: 103.5200, desc: 'Debit stabil, pompa mobile 1.200 L/menit.', timestamp: '2025-01-12T08:00:00', resolved: false },
  { id: 'w004', title: 'Sungai Musi — Titik Pompa OKI', type: 'water', severity: 'low', lat: -3.3200, lng: 105.2500, desc: 'Pompa besar kapasitas 3.000 L/menit untuk akses water bombing.', timestamp: '2025-01-14T08:00:00', resolved: false },
  { id: 'w005', title: 'Sungai Kapuas — Titik Pompa Pontianak', type: 'water', severity: 'low', lat: -0.0200, lng: 109.3300, desc: 'Debit air tinggi sepanjang tahun, pompa permanen 2.000 L/menit.', timestamp: '2025-01-15T07:00:00', resolved: false },
  { id: 'w006', title: 'Danau Sembuluh — Kotim Kalteng', type: 'water', severity: 'low', lat: -2.9400, lng: 112.7300, desc: 'Danau gambut alami, titik suplai pemadaman Kalteng.', timestamp: '2025-01-16T09:00:00', resolved: false },
  { id: 'w007', title: 'Embung BPBD Pulang Pisau', type: 'water', severity: 'low', lat: -2.1900, lng: 114.0800, desc: 'Embung 1.500 m³ dekat base camp Sebangau, pompa portable 5 unit.', timestamp: '2025-01-17T09:00:00', resolved: false },
  { id: 'w008', title: 'Waduk Cirata — Jawa Barat', type: 'water', severity: 'low', lat: -6.7230, lng: 107.3680, desc: 'Cadangan air pemadaman wilayah Jawa Barat.', timestamp: '2025-01-18T10:00:00', resolved: false },
  { id: 'w009', title: 'Sungai Brantas — Titik Pompa Malang', type: 'water', severity: 'low', lat: -7.9800, lng: 112.6300, desc: 'Titik pompa darurat Sungai Brantas untuk operasi Bromo-Semeru.', timestamp: '2025-01-19T08:00:00', resolved: false },
  { id: 'w010', title: 'Danau Matano — Sulawesi Selatan', type: 'water', severity: 'low', lat: -2.5200, lng: 121.3500, desc: 'Sumber air pemadaman Sulawesi bagian tengah.', timestamp: '2025-01-20T10:00:00', resolved: false },
  { id: 'w011', title: 'Danau Sentani — Papua', type: 'water', severity: 'low', lat: -2.5800, lng: 140.5200, desc: 'Titik suplai air darurat karhutla wilayah timur.', timestamp: '2025-01-21T08:00:00', resolved: false },
  { id: 'w012', title: 'Danau Rawa Pening — Semarang', type: 'water', severity: 'low', lat: -7.2600, lng: 110.4900, desc: 'Waduk alami kapasitas 65 juta m³ cadangan air Jawa Tengah.', timestamp: '2025-01-22T09:00:00', resolved: false },

  /* ── TITIK PEMADAM KEBAKARAN (POSKO DAMKAR / BPBD) ────────────── */
  { id: 'p001', title: 'Posko Damkar BPBD Aceh — Banda Aceh', type: 'post', severity: 'low', lat: 5.5483, lng: 95.3238, desc: '4 unit Damkar, 60 personel, 1 helikopter siaga.', timestamp: '2025-01-03T07:00:00', resolved: false },
  { id: 'p002', title: 'Posko Damkar BPBD Riau — Pekanbaru', type: 'post', severity: 'low', lat: 0.5071, lng: 101.4478, desc: 'Markas komando karhutla Riau. 6 unit Damkar, 80 personel.', timestamp: '2025-01-04T07:00:00', resolved: false },
  { id: 'p003', title: 'Posko Damkar BPBD Jambi — Kota Jambi', type: 'post', severity: 'low', lat: -1.6101, lng: 103.6131, desc: '4 unit Damkar, 50 personel, stok busa AFFF dan selang.', timestamp: '2025-01-05T07:00:00', resolved: false },
  { id: 'p004', title: 'Posko Damkar BPBD Sumsel — Palembang', type: 'post', severity: 'low', lat: -2.9761, lng: 104.7754, desc: '4 unit besar, 60 personel siaga penuh.', timestamp: '2025-01-05T07:00:00', resolved: false },
  { id: 'p005', title: 'Posko Damkar Manggala Agni — OKI Sumsel', type: 'post', severity: 'low', lat: -3.5200, lng: 105.4000, desc: 'Regu MPA dan Manggala Agni KLHK, 40 personel, 2 unit tangki.', timestamp: '2025-01-06T07:00:00', resolved: false },
  { id: 'p006', title: 'Posko Damkar BPBD Kalbar — Pontianak', type: 'post', severity: 'low', lat: -0.0263, lng: 109.3425, desc: 'Drone pemantau, water cannon, 70 personel.', timestamp: '2025-01-06T07:00:00', resolved: false },
  { id: 'p007', title: 'Posko Damkar BPBD Ketapang', type: 'post', severity: 'low', lat: -1.8365, lng: 109.9797, desc: '3 unit pemadam, 30 personel operasi gambut pesisir.', timestamp: '2025-01-07T07:00:00', resolved: false },
  { id: 'p008', title: 'Posko Damkar BPBD Kalteng — Palangkaraya', type: 'post', severity: 'low', lat: -2.2135, lng: 113.9108, desc: '5 helikopter water bombing, 120 personel Manggala Agni.', timestamp: '2025-01-07T07:00:00', resolved: false },
  { id: 'p009', title: 'Posko Damkar BPBD Kalsel — Banjarmasin', type: 'post', severity: 'low', lat: -3.3186, lng: 114.5944, desc: '4 unit Damkar, 55 personel koordinasi Meratus.', timestamp: '2025-01-08T07:00:00', resolved: false },
  { id: 'p010', title: 'Posko Damkar BPBD Kaltim — Samarinda', type: 'post', severity: 'low', lat: -0.5022, lng: 117.1536, desc: '5 unit Damkar, 65 personel siaga area IKN.', timestamp: '2025-01-08T07:00:00', resolved: false },
  { id: 'p011', title: 'Posko Damkar Magelang — Jateng', type: 'post', severity: 'low', lat: -7.4797, lng: 110.2177, desc: '2 unit pemadam operasi lereng gunung Jawa Tengah.', timestamp: '2025-01-09T07:00:00', resolved: false },
  { id: 'p012', title: 'Posko Damkar BPBD Jatim — Surabaya', type: 'post', severity: 'low', lat: -7.2504, lng: 112.7688, desc: '6 unit Damkar, 90 personel koordinasi Jawa Timur & Bromo.', timestamp: '2025-01-09T07:00:00', resolved: false },
  { id: 'p013', title: 'Posko Damkar BPBD Sulteng — Palu', type: 'post', severity: 'low', lat: -0.8917, lng: 119.8707, desc: '3 unit Damkar, 40 personel operasi TN Lore Lindu.', timestamp: '2025-01-10T07:00:00', resolved: false },
  { id: 'p014', title: 'Posko Damkar BPBD NTB — Mataram', type: 'post', severity: 'low', lat: -8.5833, lng: 116.1167, desc: '3 unit Damkar, 45 personel koordinasi Tambora & Rinjani.', timestamp: '2025-01-10T07:00:00', resolved: false },
  { id: 'p015', title: 'Posko Damkar BPBD NTT — Kupang', type: 'post', severity: 'low', lat: -10.1772, lng: 123.6070, desc: '3 unit Damkar, 40 personel siaga savana NTT.', timestamp: '2025-01-11T07:00:00', resolved: false },
  { id: 'p016', title: 'Posko Damkar BPBD Maluku — Ambon', type: 'post', severity: 'low', lat: -3.6954, lng: 128.1814, desc: '2 unit Damkar, 30 personel kepulauan Maluku.', timestamp: '2025-01-11T07:00:00', resolved: false },
  { id: 'p017', title: 'Posko Damkar BPBD Papua — Jayapura', type: 'post', severity: 'low', lat: -2.5916, lng: 140.6690, desc: '4 unit Damkar, 50 personel markas koordinasi Papua.', timestamp: '2025-01-12T07:00:00', resolved: false },
];

/* =============================================================================
   SECTION 2 — STATE & MAP VARIABLES
   ============================================================================= */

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

let map           = null;
let userMarker    = null;
let dangerCircle  = null;
let warningCircle = null;
let searchMarker  = null;
let markerMap     = {};
let layerGroups   = {};
let tileLayer     = null;
let gpsWatchId    = null;
let heatLayer                = null;
let windPlumeLayerGroup      = null;
let tacticalVectorLayerGroup = null;

/* =============================================================================
   SECTION 3 — UTILITIES & STORAGE
   ============================================================================= */

function generateId() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }) + ' WIB';
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function nowISO() {
  return new Date().toISOString();
}

const DATA_VERSION = '2026-karhutla-fase2-v1';

function loadReports() {
  try {
    const storedVersion = localStorage.getItem('ghg_data_version');
    const stored        = localStorage.getItem('ghg_reports');

    if (storedVersion !== DATA_VERSION) {
      localStorage.removeItem('ghg_reports');
      localStorage.setItem('ghg_data_version', DATA_VERSION);
      return INITIAL_REPORTS.map(r => ({ ...r }));
    }

    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('[GHG] Gagal membaca localStorage:', e);
  }
  return INITIAL_REPORTS.map(r => ({ ...r }));
}

const EXTERNAL_SOURCES = ['nasa_firms', 'sipongi_backup', 'overpass_osm'];

function isExternalSource(report) {
  return Boolean(report && EXTERNAL_SOURCES.includes(report.source));
}

function saveReports() {
  try {
    const persistentReports = state.reports.filter(r => !isExternalSource(r));
    localStorage.setItem('ghg_reports', JSON.stringify(persistentReports));
  } catch (e) {
    console.warn('[GHG] Gagal menyimpan ke localStorage:', e);
    showToast('Gagal menyimpan metadata laporan ke localStorage.', 'error');
  }
}

function sourceBadgeHTML(source) {
  const mapSource = {
    nasa_firms:     { cls: 'source-badge-firms',   label: '🛰️ NASA FIRMS' },
    sipongi_backup: { cls: 'source-badge-sipongi', label: '🛰️ SiPongi+' },
    overpass_osm:   { cls: 'source-badge-osm',     label: '🗺️ Overpass OSM' },
  };
  const info = mapSource[source] || { cls: 'source-badge-field', label: '📋 Data BPBD/Lapangan' };
  return `<span class="source-badge ${info.cls}">${info.label}</span>`;
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str ?? '');
  return div.innerHTML;
}

function isOfficerMode() {
  return typeof GHG_Crypto !== 'undefined' && GHG_Crypto.isOfficerLoggedIn();
}

function hasEncryptedPayload(report) {
  return Boolean((report.encryptedDesc && report.encryptedDesc.isEncrypted) || report.mediaMeta);
}

/* =============================================================================
   SECTION 4 — HAVERSINE & DYNAMIC 5-CATEGORY CLASSIFICATION
   ============================================================================= */

function toRad(deg) {
  return deg * (Math.PI / 180);
}

function haversineDistance(lat1, lng1, lat2, lng2) {
  const R    = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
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

function categoryMeta(cat) {
  const mapCat = {
    danger:   { icon: '🚨', label: 'Titik Bahaya',       badgeCls: 'report-type-danger',  stripCls: 'popup-strip-danger' },
    warning:  { icon: '⚠️', label: 'Titik Waspada',      badgeCls: 'report-type-warning', stripCls: 'popup-strip-warning' },
    hotspot:  { icon: '🔥', label: 'Titik Api',          badgeCls: 'report-type-hotspot', stripCls: 'popup-strip-hotspot' },
    water:    { icon: '💧', label: 'Titik Air',          badgeCls: 'report-type-water',   stripCls: 'popup-strip-water' },
    post:     { icon: '🚒', label: 'Pemadam Kebakaran',  badgeCls: 'report-type-post',    stripCls: 'popup-strip-post' },
    resolved: { icon: '✅', label: 'Selesai',            badgeCls: 'badge-resolved',      stripCls: 'popup-strip-resolved' },
  };
  return mapCat[cat] || mapCat.hotspot;
}

function severityLabel(severity) {
  return { low: 'Rendah', medium: 'Sedang', high: 'Tinggi', critical: 'Kritis' }[severity] || severity;
}

function severityIcon(severity) {
  return { low: '🟡', medium: '🟠', high: '🔴', critical: '🚨' }[severity] || '⚪';
}

/* =============================================================================
   SECTION 5 — MAP INITIALIZATION & LAYER GROUPS
   ============================================================================= */

function initMap() {
  map = L.map('map', {
    center: MAP_DEFAULT_CENTER,
    zoom: MAP_DEFAULT_ZOOM,
    zoomControl: true,
    attributionControl: true,
  });

  tileLayer = L.tileLayer(TILE_STREET, {
    attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(map);

  ['danger', 'warning', 'hotspot', 'water', 'post', 'resolved'].forEach(cat => {
    layerGroups[cat] = L.layerGroup().addTo(map);
  });

  windPlumeLayerGroup      = L.layerGroup().addTo(map);
  tacticalVectorLayerGroup = L.layerGroup().addTo(map);

  map.on('click', onMapClick);

  map.on('popupopen', (e) => {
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
        const lat = parseFloat(btn.dataset.lat);
        const lng = parseFloat(btn.dataset.lng);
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

/* =============================================================================
   SECTION 6 — MARKER RENDERING & POPUP (WITH CRYPTO PROTECTION)
   ============================================================================= */

function createMarkerIcon(category, severity = 'medium') {
  const meta = categoryMeta(category);
  let cssClass = `marker-${category}`;

  if (category === 'hotspot' && (severity === 'high' || severity === 'critical')) {
    cssClass = 'marker-hotspot-high';
  }

  const size = category === 'danger' ? 40
             : category === 'warning' ? 36
             : category === 'user' ? 36
             : 31;

  return L.divIcon({
    className: '',
    html: `<div class="custom-marker ${cssClass}" style="width:${size}px;height:${size}px" title="${meta.label}">${meta.icon}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2) - 4],
  });
}

function buildPopupHTML(report, category) {
  const meta = categoryMeta(category);
  const officer = isOfficerMode();
  const encrypted = hasEncryptedPayload(report);

  const typePill = `<span class="popup-type-pill ${meta.badgeCls}">${meta.icon} ${meta.label}</span>`;
  const sevBadge = report.resolved
    ? `<span class="badge badge-resolved">✅ Selesai</span>`
    : `<span class="badge badge-${report.severity}">${severityIcon(report.severity)} ${severityLabel(report.severity)}</span>`;
  const cryptoBadge = encrypted
    ? `<span class="badge badge-encrypted">🔐 Terenkripsi</span>`
    : '';

  let descSection = '';
  if (report.encryptedDesc && report.encryptedDesc.isEncrypted) {
    const snippet = escapeHTML(report.encryptedDesc.ciphertext.slice(0, 34)) + '...';
    descSection = `
      <div class="cipher-preview-box mb-2">
        <span class="font-bold text-indigo-800">🔒 Catatan AES-256-GCM:</span><br/>
        <span>${snippet}</span>
      </div>`;
  } else if (report.desc) {
    descSection = `<p class="popup-desc">${escapeHTML(report.desc)}</p>`;
  }

  let mediaNotice = '';
  if (report.mediaMeta) {
    mediaNotice = `
      <div class="text-[11px] bg-indigo-50 border border-indigo-200 text-indigo-900 rounded px-2 py-1 mb-2">
        🛡️ Bukti <strong>${escapeHTML(report.mediaMeta.encFileName)}</strong> (${formatFileSize(report.mediaMeta.encryptedSize)}) tersimpan di IndexedDB.
      </div>`;
  }

  let distInfo = '';
  if (state.userLocation) {
    const d = haversineDistance(state.userLocation.lat, state.userLocation.lng, report.lat, report.lng);
    const dStr = d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(2)} km`;
    distInfo = `<span class="popup-time">📏 Jarak dari GPS Anda: <strong>${dStr}</strong></span>`;
  }

  const routeBtnClass = (category === 'danger' || category === 'warning' || category === 'hotspot')
    ? 'route-btn route-btn-danger w-full mt-2 py-1.5 text-xs'
    : 'route-btn w-full mt-2 py-1.5 text-xs';

  const decryptBtnHTML = (encrypted && officer)
    ? `<button type="button" class="btn-crypto w-full mt-1.5 py-1.5 text-xs" data-popup-decrypt-id="${report.id}">
         🔓 Dekripsi Bukti &amp; Cek SHA-256
       </button>`
    : '';

  const tacticalBtnHTML = report.type === 'hotspot'
    ? `<button type="button" class="btn-secondary w-full mt-1.5 py-1.5 text-xs" data-popup-tactical-id="${report.id}">
         🎯 Analisis Taktis GEOINT (Air &amp; Posko)
       </button>`
    : '';

  return `
    <div class="popup-inner">
      <div class="popup-header-strip ${meta.stripCls}"></div>
      <div style="padding:0.75rem 0.875rem 0.875rem">
        <p class="popup-title">${escapeHTML(report.title)}</p>
        <div class="popup-badges">
          ${typePill}
          ${sevBadge}
          ${sourceBadgeHTML(report.source)}
          ${cryptoBadge}
        </div>
        ${descSection}
        ${mediaNotice}
        <div class="popup-footer">
          <span class="popup-coords">📍 ${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}</span>
          ${distInfo}
          <span class="popup-time">🕐 ${formatDateTime(report.timestamp)}</span>
        </div>
        <button type="button" class="${routeBtnClass}" data-popup-route-id="${report.id}">
          🧭 Rute Jalan Nyata ke Titik Ini
        </button>
        ${decryptBtnHTML}
        ${tacticalBtnHTML}
      </div>
    </div>`;
}

function upsertMarker(report) {
  removeMarker(report.id);

  const category = classifyPoint(report);
  const icon     = createMarkerIcon(category, report.severity);
  const marker   = L.marker([report.lat, report.lng], { icon })
    .bindPopup(buildPopupHTML(report, category), { maxWidth: 300 });

  layerGroups[category]?.addLayer(marker);
  markerMap[report.id] = { marker, category };
}

function removeMarker(reportId) {
  const existing = markerMap[reportId];
  if (existing) {
    layerGroups[existing.category]?.removeLayer(existing.marker);
    existing.marker.remove();
    delete markerMap[reportId];
  }
}

function renderAllMarkers() {
  Object.keys(markerMap).forEach(id => removeMarker(id));
  state.reports.forEach(r => upsertMarker(r));
  updateLegendCounts();
}

function updateLegendCounts() {
  const counts = { danger: 0, warning: 0, hotspot: 0, water: 0, post: 0 };
  state.reports.forEach(r => {
    const cat = classifyPoint(r);
    if (counts[cat] !== undefined) counts[cat]++;
  });

  Object.keys(counts).forEach(cat => {
    const el = document.getElementById(`legend-count-${cat}`);
    if (el) el.textContent = counts[cat];
  });

  const dangerEl  = document.getElementById('zone-danger-count');
  const warningEl = document.getElementById('zone-warning-count');
  if (dangerEl)  dangerEl.textContent  = counts.danger;
  if (warningEl) warningEl.textContent = counts.warning;
}

/* =============================================================================
   SECTION 7 — GPS TRACKING & SIMULATION MODE
   ============================================================================= */

function startGPSTracking() {
  if (!('geolocation' in navigator)) {
    setGPSStatus('unavailable');
    showToast('Browser tidak mendukung Geolocation. Gunakan tombol Simulasi Peta.', 'warning');
    return;
  }

  state.isSimulatedGPS = false;
  updateSimulationUI();
  setGPSStatus('locating');

  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
  }

  gpsWatchId = navigator.geolocation.watchPosition(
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
  const firstFix = !state.userLocation;
  state.userLocation = { lat, lng, accuracy };

  updateCoordDisplay(lat, lng, `±${Math.round(accuracy)} m`);
  setGPSStatus('active');
  updateUserMarkerOnMap(lat, lng, firstFix);
  refreshAllDynamicViews();
  syncNearbyOverpassPOIs(lat, lng);
}

function applySimulatedGPS(lat, lng) {
  state.isSimulatedGPS = true;
  state.userLocation = { lat, lng, accuracy: 5 };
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
    tag.className = state.isSimulatedGPS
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

  if (!userMarker) {
    userMarker = L.marker([lat, lng], { icon: userIcon, zIndexOffset: 1000 })
      .addTo(map)
      .bindPopup('<div class="popup-inner" style="padding:0.75rem"><p class="popup-title">📍 Posisi Pengguna Saat Ini</p><p class="popup-desc mb-0">Pusat perhitungan radius bahaya, waspada, dan rute jalan.</p></div>');
  } else {
    userMarker.setLatLng([lat, lng]);
  }

  if (centerMap) {
    map.setView([lat, lng], 10);
  }

  updateGeofenceCircles(lat, lng);
}

function updateGeofenceCircles(lat, lng) {
  const dangerMeters  = state.geofenceRadius * 1000;
  const warningMeters = state.geofenceRadius * 1.5 * 1000;

  if (dangerCircle) {
    dangerCircle.setLatLng([lat, lng]);
    dangerCircle.setRadius(dangerMeters);
  } else {
    dangerCircle = L.circle([lat, lng], {
      radius: dangerMeters,
      color: '#dc2626',
      fillColor: '#ef4444',
      fillOpacity: 0.12,
      weight: 2,
    }).addTo(map);
  }

  if (warningCircle) {
    warningCircle.setLatLng([lat, lng]);
    warningCircle.setRadius(warningMeters);
  } else {
    warningCircle = L.circle([lat, lng], {
      radius: warningMeters,
      color: '#ea580c',
      fillColor: '#f97316',
      fillOpacity: 0.05,
      weight: 1.5,
      dashArray: '6,5',
    }).addTo(map);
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

  const cfg = config[status] || config.locating;
  dot.className     = `relative inline-flex rounded-full h-2.5 w-2.5 ${cfg.color}`;
  pulse.className   = `animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${cfg.color}`;
  label.textContent = cfg.label;
}

/* =============================================================================
   SECTION 8 — GEOFENCE EARLY WARNING & DYNAMIC VIEW REFRESH
   ============================================================================= */

function refreshAllDynamicViews() {
  renderAllMarkers();
  runGeofenceCheck();
  renderFacilityList();
  renderReportList();
  updateStats();
  updateGeointLayers();
}

function runGeofenceCheck() {
  if (!state.userLocation) return;

  const { lat, lng } = state.userLocation;
  const activeHotspots = state.reports.filter(r => r.type === 'hotspot' && !r.resolved);

  if (activeHotspots.length === 0) {
    setGeofenceStatus('safe', null, null);
    return;
  }

  const distances = activeHotspots
    .map(r => ({
      report: r,
      distance: haversineDistance(lat, lng, r.lat, r.lng),
    }))
    .sort((a, b) => a.distance - b.distance);

  const nearest = distances[0];
  const radius  = state.geofenceRadius;
  const dist    = nearest.distance;

  if (dist < radius) {
    const dangerCount = distances.filter(d => d.distance < radius).length;
    setGeofenceStatus('danger', nearest.report, dist);
    showAlertBanner(`🚨 TITIK BAHAYA! ${nearest.report.title} berjarak ${dist.toFixed(2)} km (dalam radius ${radius} km)!`, 'danger');
    updateAlertBadge(dangerCount);
  } else if (dist < radius * 1.5) {
    const warnCount = distances.filter(d => d.distance < radius * 1.5).length;
    setGeofenceStatus('warning', nearest.report, dist);
    showAlertBanner(`⚠️ TITIK WASPADA: ${nearest.report.title} berjarak ${dist.toFixed(2)} km dari lokasi Anda.`, 'warning');
    updateAlertBadge(warnCount);
  } else {
    setGeofenceStatus('safe', nearest.report, dist);
    hideAlertBanner();
    updateAlertBadge(0);
  }
}

function setGeofenceStatus(status, nearestReport, distance) {
  const box       = document.getElementById('geofence-status-box');
  const iconText  = document.getElementById('geofence-icon-text');
  const statusTxt = document.getElementById('geofence-status-text');
  const nearTxt   = document.getElementById('geofence-nearest-text');

  const config = {
    safe:    { cls: 'geofence-safe',    icon: '✅', label: 'Aman — Di Luar Zona Bahaya & Waspada' },
    warning: { cls: 'geofence-warning', icon: '⚠️', label: 'Waspada — Memasuki Zona Penyangga' },
    danger:  { cls: 'geofence-danger',  icon: '🚨', label: 'BAHAYA — Di Dalam Radius Titik Api!' },
  };

  const cfg = config[status];
  box.className         = `${cfg.cls} rounded-lg p-3 text-center transition-all`;
  iconText.textContent  = cfg.icon;
  statusTxt.textContent = cfg.label;

  if (nearestReport && distance !== null) {
    nearTxt.textContent = `Titik api terdekat: ${nearestReport.title} (${distance.toFixed(2)} km)`;
  } else {
    nearTxt.textContent = 'Titik api terdekat: —';
  }
}

function showAlertBanner(message, level) {
  const banner = document.getElementById('alert-banner');
  document.getElementById('alert-message').textContent = message;
  banner.classList.remove('hidden', 'warning-orange');
  if (level === 'warning') banner.classList.add('warning-orange');
}

function hideAlertBanner() {
  document.getElementById('alert-banner').classList.add('hidden');
}

function updateAlertBadge(count) {
  const badge = document.getElementById('alert-badge');
  if (count > 0) {
    badge.textContent = count;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

/* =============================================================================
   SECTION 9 — NEAREST TARGETS & MULTI-TARGET OSRM ROUTING (steps=true)
   ============================================================================= */

function renderFacilityList() {
  const list   = document.getElementById('facility-list');
  const filter = state.activeFacilityFilter;

  if (!state.userLocation) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-4">Aktifkan GPS atau Simulasi Peta untuk menghitung rute</li>`;
    return;
  }

  const { lat, lng } = state.userLocation;

  const targets = state.reports
    .filter(r => !r.resolved)
    .map(r => ({
      report: r,
      category: classifyPoint(r),
      distance: haversineDistance(lat, lng, r.lat, r.lng),
    }))
    .filter(item => {
      if (filter === 'all') return true;
      return item.category === filter;
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 15);

  if (targets.length === 0) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-4">Tidak ada titik pada kategori ini.</li>`;
    return;
  }

  list.innerHTML = targets
    .map(({ report, category, distance }) => buildFacilityItemHTML(report, category, distance))
    .join('');

  list.querySelectorAll('[data-route-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const report = state.reports.find(r => r.id === btn.dataset.routeId);
      if (report) drawRouteLine(report);
    });
  });

  list.querySelectorAll('[data-focus-target]').forEach(li => {
    li.addEventListener('click', () => {
      focusReportOnMap(li.dataset.focusTarget);
    });
  });
}

function buildFacilityItemHTML(report, category, distance) {
  const meta      = categoryMeta(category);
  const distLabel = distance < 1
    ? `${Math.round(distance * 1000)} m`
    : `${distance.toFixed(2)} km`;
  const btnCls    = (category === 'danger' || category === 'warning' || category === 'hotspot')
    ? 'route-btn route-btn-danger'
    : 'route-btn';

  return `
    <li class="facility-item" data-focus-target="${report.id}">
      <span style="font-size:1.15rem">${meta.icon}</span>
      <div class="facility-item-info">
        <p class="facility-item-name">${escapeHTML(report.title)}</p>
        <p class="facility-item-dist">
          <span class="font-semibold">${meta.label}</span> &bull; 📏 ${distLabel} ${sourceBadgeHTML(report.source)}
        </p>
      </div>
      <button type="button" class="${btnCls}" data-route-id="${report.id}"
              title="Tampilkan rute jalan nyata ke ${escapeHTML(report.title)}">
        🧭 Rute
      </button>
    </li>`;
}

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

    const route    = data.routes[0];
    const distM    = route.distance;
    const durasiS  = route.duration;
    const latlngs  = decodePolyline6(route.geometry);

    const routeOutline = L.polyline(latlngs, {
      color: '#ffffff',
      weight: 8,
      opacity: 0.45,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(map);

    const routePolyline = L.polyline(latlngs, {
      color: routeColor,
      weight: 5,
      opacity: 0.9,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(map);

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
    }).addTo(map);

    state.activeRouteLayer = L.layerGroup([routeOutline, routePolyline, infoMarker]).addTo(map);
    map.fitBounds(routePolyline.getBounds(), { padding: [50, 50] });

    if (markerMap[target.id]) {
      markerMap[target.id].marker.openPopup();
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
    ).addTo(map);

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
    }).addTo(map);

    state.activeRouteLayer = L.layerGroup([fallbackLine, fallbackLabel]).addTo(map);
    map.fitBounds(L.latLngBounds([oLat, oLng], [dLat, dLng]), { padding: [45, 45] });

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

function formatRouteDist(meters) {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatRouteDuration(seconds) {
  const totalMin = Math.round(seconds / 60);
  if (totalMin < 60) return `${totalMin} menit`;
  const jam = Math.floor(totalMin / 60);
  const mnt = totalMin % 60;
  return mnt > 0 ? `${jam} jam ${mnt} menit` : `${jam} jam`;
}

function setRouteButtonVisible(visible) {
  const btn = document.getElementById('btn-clear-route');
  if (btn) btn.classList.toggle('hidden', !visible);
}

/* =============================================================================
   SECTION 10 — SEARCH LOCATION (LOCAL DATASET + NOMINATIM OPENSTREETMAP)
   ============================================================================= */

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

  const qLower = query.toLowerCase();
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
    const cat = classifyPoint(r);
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
      const lat = parseFloat(item.dataset.osmLat);
      const lng = parseFloat(item.dataset.osmLng);
      const fullName = item.dataset.osmName;
      pinSearchedLocation(lat, lng, fullName);
      resultsEl.classList.add('hidden');
    });
  });
}

function pinSearchedLocation(lat, lng, fullName) {
  if (searchMarker) {
    searchMarker.remove();
  }

  const shortTitle = fullName.split(',')[0];
  const icon = L.divIcon({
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

  searchMarker = L.marker([lat, lng], { icon })
    .addTo(map)
    .bindPopup(popupHTML, { maxWidth: 290 });

  map.setView([lat, lng], 13, { animate: true });
  searchMarker.openPopup();
}

/* =============================================================================
   SECTION 10B — SINKRONISASI SATELIT (FIRMS/SiPongi+) & OVERPASS OSM (FASE 3)
   ============================================================================= */

async function syncSatelliteHotspots(notifyUser = false) {
  const badgeEl = document.getElementById('satellite-source-badge');
  if (badgeEl) {
    badgeEl.className = 'source-badge source-badge-sipongi';
    badgeEl.textContent = '🛰️ Menyinkronkan Satelit...';
  }

  try {
    const result = await GHG_DataFetcher.fetchHotspots();

    // Hapus titik satelit lama agar tidak menumpuk, lalu masukkan dataset terbaru
    state.reports = state.reports.filter(
      r => r.source !== 'nasa_firms' && r.source !== 'sipongi_backup'
    );
    state.reports.push(...result.items);

    if (badgeEl) {
      const isLive = result.source === 'nasa_firms';
      badgeEl.className = `source-badge ${isLive ? 'source-badge-firms' : 'source-badge-sipongi'}`;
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
    const { items, fromCache } = await GHG_DataFetcher.fetchNearbyEmergencyPOIs(lat, lng, 20);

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

/* =============================================================================
   SECTION 10C — GEOSPATIAL INTELLIGENCE / GEOINT (FASE 4)
   ============================================================================= */

function updateGeointLayers() {
  if (!map || typeof GHG_Geoint === 'undefined') return;

  // 1. Heatmap Intensitas FRP
  if (heatLayer) {
    map.removeLayer(heatLayer);
    heatLayer = null;
  }

  if (state.heatmapEnabled && typeof L.heatLayer === 'function') {
    const heatPoints = GHG_Geoint.buildHeatmapPoints(state.reports);
    if (heatPoints.length > 0) {
      heatLayer = L.heatLayer(heatPoints, {
        radius: 28,
        blur: 20,
        maxZoom: 11,
        gradient: {
          0.25: '#fde047',
          0.55: '#f97316',
          0.80: '#dc2626',
          1.00: '#7e22ce',
        },
      }).addTo(map);
    }
  }

  // 2. Sektor Kerucut Arah Angin (Downwind Smoke/Fire Spread Cone)
  if (windPlumeLayerGroup) {
    windPlumeLayerGroup.clearLayers();
    if (state.windPlumeEnabled) {
      state.reports
        .filter(r => r.type === 'hotspot' && !r.resolved)
        .forEach(r => {
          const cone = GHG_Geoint.buildWindConePolygon(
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
          }).addTo(windPlumeLayerGroup);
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
      const exposure = GHG_Geoint.evaluateDownwindExposure(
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
  if (!hotspot || typeof GHG_Geoint === 'undefined') return;

  state.selectedTacticalHotspotId = hotspotId;
  const result = GHG_Geoint.analyzeHotspotTactical(hotspot, state.reports, haversineDistance);
  if (!result) return;

  if (tacticalVectorLayerGroup) {
    tacticalVectorLayerGroup.clearLayers();

    if (result.nearestWater) {
      const w = result.nearestWater.item;
      L.polyline([[hotspot.lat, hotspot.lng], [w.lat, w.lng]], {
        color: '#0284c7',
        weight: 3,
        dashArray: '7,6',
        opacity: 0.9,
      }).addTo(tacticalVectorLayerGroup);
    }

    if (result.nearestPost) {
      const p = result.nearestPost.item;
      L.polyline([[hotspot.lat, hotspot.lng], [p.lat, p.lng]], {
        color: '#d97706',
        weight: 3,
        dashArray: '7,6',
        opacity: 0.9,
      }).addTo(tacticalVectorLayerGroup);
    }
  }

  const card       = document.getElementById('geoint-tactical-card');
  const titleEl    = document.getElementById('geoint-target-title');
  const subEl      = document.getElementById('geoint-target-subtitle');
  const waterName  = document.getElementById('geoint-water-name');
  const waterMeta  = document.getElementById('geoint-water-meta');
  const postName   = document.getElementById('geoint-post-name');
  const postMeta   = document.getElementById('geoint-post-meta');
  const adviceEl   = document.getElementById('geoint-tactical-advice');

  const coneInfo = GHG_Geoint.buildWindConePolygon(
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

  if (centerMap) {
    const boundsPoints = [[hotspot.lat, hotspot.lng]];
    if (result.nearestWater) boundsPoints.push([result.nearestWater.item.lat, result.nearestWater.item.lng]);
    if (result.nearestPost) boundsPoints.push([result.nearestPost.item.lat, result.nearestPost.item.lng]);
    map.fitBounds(L.latLngBounds(boundsPoints), { padding: [50, 50] });
  }
}

function clearTacticalHotspotAnalysis() {
  state.selectedTacticalHotspotId = null;
  if (tacticalVectorLayerGroup) tacticalVectorLayerGroup.clearLayers();
  const card = document.getElementById('geoint-tactical-card');
  if (card) card.classList.add('hidden');
}

/* =============================================================================
   SECTION 11 — ROLE-BASED ACCESS CONTROL & OFFICER AUTH UI (FASE 2)
   ============================================================================= */

function syncRoleUI() {
  const officer     = isOfficerMode();
  const officerInfo = GHG_Crypto.getCurrentOfficer();

  const roleBadge  = document.getElementById('role-badge');
  const authBtn    = document.getElementById('btn-auth-toggle');
  const listNotice = document.getElementById('role-list-notice');

  if (officer && officerInfo) {
    roleBadge.className = 'role-badge role-officer';
    roleBadge.innerHTML = `🛡️ ${escapeHTML(officerInfo.fullName)}`;

    authBtn.textContent = '🚪 Logout Petugas';
    authBtn.className   = 'px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow transition-colors';

    if (listNotice) {
      listNotice.className = 'mb-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between gap-2';
      listNotice.innerHTML = `<span>🔓 <strong>Mode Petugas (${escapeHTML(officerInfo.unit)}):</strong> Private Key RSA-OAEP aktif. Anda dapat mendekripsi catatan &amp; bukti media, memverifikasi SHA-256, serta menandai laporan Selesai.</span>`;
    }
  } else {
    roleBadge.className = 'role-badge role-public';
    roleBadge.innerHTML = '👤 Mode Publik';

    authBtn.textContent = '🛡️ Login Petugas';
    authBtn.className   = 'px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-gray-950 text-xs font-bold shadow transition-colors';

    if (listNotice) {
      listNotice.className = 'mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2';
      listNotice.innerHTML = `<span>🔒 <strong>Mode Masyarakat Umum:</strong> Catatan terenkripsi &amp; lampiran media terkunci. Login sebagai petugas untuk mendekripsi bukti dan memverifikasi laporan.</span>`;
    }
  }

  refreshAllDynamicViews();
}

function openLoginModal() {
  document.getElementById('login-error').classList.add('hidden');
  document.getElementById('login-form').reset();
  document.getElementById('modal-login').classList.remove('hidden');
  document.getElementById('login-username').focus();
}

function closeLoginModal() {
  document.getElementById('modal-login').classList.add('hidden');
}

async function handleOfficerLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');

  errEl.classList.add('hidden');

  try {
    const officer = await GHG_Crypto.loginOfficer(username, password);
    closeLoginModal();
    syncRoleUI();
    showToast(`Selamat bertugas, ${officer.fullName}! Kunci privat RSA-OAEP terbuka.`, 'success', 3500);
  } catch (err) {
    errEl.textContent = `❌ ${err.message}`;
    errEl.classList.remove('hidden');
  }
}

/* =============================================================================
   SECTION 12 — EVIDENCE DECRYPTION & CRYPTO VAULT INSPECTOR MODAL (FASE 2)
   ============================================================================= */

function cleanupActiveObjectUrls() {
  state.activeObjectUrls.forEach(url => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Abaikan jika sudah di-revoke
    }
  });
  state.activeObjectUrls = [];
}

function closeEvidenceModal() {
  cleanupActiveObjectUrls();
  document.getElementById('modal-evidence').classList.add('hidden');
  document.getElementById('evidence-body').innerHTML = '';
}

async function openEvidenceModal(reportId) {
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  if (!isOfficerMode()) {
    showToast('Login sebagai Petugas/Admin terlebih dahulu untuk mendekripsi bukti.', 'warning');
    openLoginModal();
    return;
  }

  cleanupActiveObjectUrls();

  const modal    = document.getElementById('modal-evidence');
  const titleEl  = document.getElementById('evidence-modal-title');
  const subEl    = document.getElementById('evidence-modal-subtitle');
  const bodyEl   = document.getElementById('evidence-body');

  titleEl.textContent = `🔓 Dekripsi Bukti: ${report.title}`;
  subEl.textContent   = `Koordinat ${report.lat.toFixed(5)}, ${report.lng.toFixed(5)} • ${formatDateTime(report.timestamp)}`;
  bodyEl.innerHTML    = `<p class="text-gray-500 py-4 text-center">Membuka kunci sesi AES-256 dengan RSA-OAEP &amp; memverifikasi hash SHA-256...</p>`;
  modal.classList.remove('hidden');

  try {
    let sectionsHTML = '';

    // 1. Dekripsi Catatan / Deskripsi AES-256-GCM
    if (report.encryptedDesc && report.encryptedDesc.isEncrypted) {
      const decText = await GHG_Crypto.decryptTextEnvelope(report.encryptedDesc);
      const badgeIntegrity = decText.integrityValid
        ? `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">✅ SHA-256 Valid (Utuh)</span>`
        : `<span class="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">⚠️ Hash Tidak Cocok!</span>`;

      sectionsHTML += `
        <div class="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-emerald-950">📝 Catatan Lapangan Terdekripsi (AES-256-GCM)</span>
            ${badgeIntegrity}
          </div>
          <p class="p-2.5 rounded bg-white border border-emerald-200 text-gray-900 text-sm whitespace-pre-wrap">${escapeHTML(decText.plainText)}</p>
          <div class="text-[11px] text-gray-600 space-y-0.5 font-mono">
            <div><strong>Algoritma:</strong> ${escapeHTML(report.encryptedDesc.algorithm)}</div>
            <div><strong>IV (Base64):</strong> ${escapeHTML(report.encryptedDesc.iv)}</div>
            <div><strong>SHA-256:</strong> ${escapeHTML(decText.sha256Verified)}</div>
          </div>
        </div>`;
    } else if (report.desc) {
      sectionsHTML += `
        <div class="p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-1">
          <span class="font-bold text-gray-800">📝 Deskripsi Publik (Dataset Awal)</span>
          <p class="text-gray-700">${escapeHTML(report.desc)}</p>
        </div>`;
    }

    // 2. Dekripsi Berkas Multimedia (.enc) dari IndexedDB
    if (report.mediaMeta && report.mediaMeta.mediaId) {
      const vaultRecord = await GHG_Vault.getEncryptedMedia(report.mediaMeta.mediaId);

      if (!vaultRecord) {
        sectionsHTML += `
          <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800">
            ⚠️ Berkas <strong>${escapeHTML(report.mediaMeta.encFileName)}</strong> tidak ditemukan di IndexedDB browser ini.
          </div>`;
      } else {
        const decMedia = await GHG_Crypto.decryptMediaEnvelope(vaultRecord);
        state.activeObjectUrls.push(decMedia.objectUrl);

        let playerHTML = '';
        if (decMedia.mediaKind === 'image') {
          playerHTML = `<img src="${decMedia.objectUrl}" alt="${escapeHTML(decMedia.fileName)}" class="w-full max-h-72 object-contain rounded-lg border border-gray-300 bg-black/5" />`;
        } else if (decMedia.mediaKind === 'audio') {
          playerHTML = `<audio controls src="${decMedia.objectUrl}" class="w-full mt-1"></audio>`;
        } else if (decMedia.mediaKind === 'video') {
          playerHTML = `<video controls src="${decMedia.objectUrl}" class="w-full max-h-72 rounded-lg border border-gray-300 bg-black"></video>`;
        } else {
          playerHTML = `<a href="${decMedia.objectUrl}" download="${escapeHTML(decMedia.fileName)}" class="btn-primary inline-block">⬇️ Unduh Berkas Asli (${escapeHTML(decMedia.fileName)})</a>`;
        }

        const mediaIntegrityBadge = decMedia.integrityValid
          ? `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">✅ Integritas SHA-256 Terverifikasi</span>`
          : `<span class="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">❌ File Terindikasi Dimanipulasi!</span>`;

        sectionsHTML += `
          <div class="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-indigo-950">🎞️ Bukti Multimedia Terdekripsi (${escapeHTML(decMedia.fileName)})</span>
              ${mediaIntegrityBadge}
            </div>
            <div>${playerHTML}</div>
            <div class="text-[11px] text-gray-700 space-y-0.5 font-mono bg-white p-2 rounded border border-indigo-100">
              <div><strong>Berkas Vault:</strong> ${escapeHTML(vaultRecord.encFileName)} (${formatFileSize(vaultRecord.encryptedSize)})</div>
              <div><strong>Ukuran Asli:</strong> ${formatFileSize(decMedia.originalSize)} (${escapeHTML(decMedia.mimeType)})</div>
              <div><strong>Skema:</strong> ${escapeHTML(vaultRecord.algorithm)}</div>
              <div><strong>SHA-256 Asli:</strong> ${escapeHTML(decMedia.sha256Original)}</div>
              <div><strong>SHA-256 Hasil Dekripsi:</strong> ${escapeHTML(decMedia.sha256Verified)}</div>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">
              <button type="button" id="btn-download-enc-file" class="btn-secondary text-xs">
                📦 Unduh Paket Terenkripsi (.enc)
              </button>
              <a href="${decMedia.objectUrl}" download="${escapeHTML(decMedia.fileName)}" class="btn-primary text-xs">
                ⬇️ Unduh Media Terdekripsi
              </a>
            </div>
          </div>`;

        bodyEl.innerHTML = sectionsHTML;

        const dlEncBtn = document.getElementById('btn-download-enc-file');
        if (dlEncBtn) {
          dlEncBtn.addEventListener('click', () => {
            const encBlob = GHG_Crypto.buildDownloadableEncBlob(vaultRecord);
            const url = URL.createObjectURL(encBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = vaultRecord.encFileName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            showToast(`Berkas ${vaultRecord.encFileName} diunduh.`, 'info');
          });
        }
        return;
      }
    }

    bodyEl.innerHTML = sectionsHTML || `<p class="text-gray-500">Tidak ada muatan terenkripsi pada laporan ini.</p>`;
  } catch (err) {
    bodyEl.innerHTML = `
      <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 font-semibold">
        ❌ Gagal mendekripsi bukti: ${escapeHTML(err.message)}
      </div>`;
  }
}

async function openVaultInspectorModal() {
  cleanupActiveObjectUrls();

  const modal   = document.getElementById('modal-evidence');
  const titleEl = document.getElementById('evidence-modal-title');
  const subEl   = document.getElementById('evidence-modal-subtitle');
  const bodyEl  = document.getElementById('evidence-body');

  const pubInfo   = GHG_Crypto.getPublicKeyInfo();
  const vaultStat = await GHG_Vault.getVaultStats();
  const officer   = GHG_Crypto.getCurrentOfficer();

  const encryptedReportsCount = state.reports.filter(r => hasEncryptedPayload(r)).length;

  titleEl.textContent = '🔐 Inspektur Brankas Kriptografi & IndexedDB';
  subEl.textContent   = 'Status Kunci Publik BPBD (RSA-OAEP) & Penyimpanan Berkas .enc';

  bodyEl.innerHTML = `
    <div class="grid grid-cols-2 gap-2.5">
      <div class="p-2.5 rounded-lg bg-army-50 border border-army-200">
        <span class="block text-[10px] font-bold uppercase text-army-700">Status Private Key RSA</span>
        <span class="text-xs font-extrabold ${pubInfo?.isPrivateKeyUnlocked ? 'text-emerald-700' : 'text-amber-700'}">
          ${pubInfo?.isPrivateKeyUnlocked ? `🔓 Terbuka (${escapeHTML(officer?.username)})` : '🔒 Terkunci (PBKDF2)'}
        </span>
      </div>
      <div class="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200">
        <span class="block text-[10px] font-bold uppercase text-indigo-700">Vault IndexedDB (.enc)</span>
        <span class="text-xs font-extrabold text-indigo-900">
          ${vaultStat.count} Berkas (${formatFileSize(vaultStat.totalBytes)})
        </span>
      </div>
    </div>

    <div class="p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-1.5">
      <p class="font-bold text-gray-800">🔑 Informasi Kunci Publik BPBD</p>
      <p><strong>Algoritma:</strong> ${escapeHTML(pubInfo?.algorithm || 'RSA-OAEP-2048 (SHA-256)')}</p>
      <p><strong>Dibuat Pada:</strong> ${formatDateTime(pubInfo?.createdAt)}</p>
      <p><strong>Laporan Terenkripsi Aktif:</strong> ${encryptedReportsCount} laporan</p>
      <div>
        <span class="font-semibold text-gray-700">SHA-256 Public Key Fingerprint:</span>
        <div class="crypto-code-block mt-1">${escapeHTML(pubInfo?.fingerprint || '—')}</div>
      </div>
      <div>
        <span class="font-semibold text-gray-700">Modulus JWK (n) Preview:</span>
        <div class="crypto-code-block mt-1">${escapeHTML(pubInfo?.jwkModulusPreview || '—')}</div>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
}

/* =============================================================================
   SECTION 13 — MEDIA INPUT PREVIEW & REPORT CRUD (ENCRYPTED)
   ============================================================================= */

function handleMediaFileSelection(e) {
  const file = e.target.files && e.target.files[0];
  const previewBox  = document.getElementById('media-preview-box');
  const previewName = document.getElementById('media-preview-name');
  const previewMeta = document.getElementById('media-preview-meta');

  if (!file) {
    clearSelectedMedia();
    return;
  }

  if (file.size > MAX_MEDIA_BYTES) {
    showToast('Ukuran berkas melebihi batas maksimum 50 MB.', 'error');
    clearSelectedMedia();
    return;
  }

  state.selectedMediaFile = file;
  previewName.textContent = `📎 ${file.name}`;
  previewMeta.textContent = `${file.type || 'application/octet-stream'} • ${formatFileSize(file.size)} → akan dienkripsi menjadi ${file.name}.enc`;
  previewBox.classList.remove('hidden');
}

function clearSelectedMedia() {
  state.selectedMediaFile = null;
  const input = document.getElementById('input-media');
  if (input) input.value = '';
  const box = document.getElementById('media-preview-box');
  if (box) box.classList.add('hidden');
}

async function addReport(reportData, rawDesc, mediaFile) {
  const reportId = generateId();

  let encryptedDesc = null;
  if (rawDesc) {
    encryptedDesc = await GHG_Crypto.encryptTextEnvelope(rawDesc);
  }

  let mediaMeta = null;
  if (mediaFile) {
    const mediaEnvelope = await GHG_Crypto.encryptMediaEnvelope(mediaFile);
    const mediaId = 'med_' + generateId();

    await GHG_Vault.saveEncryptedMedia({
      mediaId,
      reportId,
      ...mediaEnvelope,
    });

    mediaMeta = {
      mediaId,
      fileName: mediaEnvelope.fileName,
      encFileName: mediaEnvelope.encFileName,
      mimeType: mediaEnvelope.mimeType,
      mediaKind: mediaEnvelope.mediaKind,
      originalSize: mediaEnvelope.originalSize,
      encryptedSize: mediaEnvelope.encryptedSize,
      sha256Original: mediaEnvelope.sha256Original,
      algorithm: mediaEnvelope.algorithm,
    };
  }

  const report = {
    id: reportId,
    timestamp: nowISO(),
    resolved: false,
    ...reportData,
    desc: '', // Tidak pernah menyimpan plaintext laporan masyarakat di localStorage
    encryptedDesc,
    mediaMeta,
  };

  state.reports.unshift(report);
  saveReports();
  refreshAllDynamicViews();

  const cryptoSummary = [
    encryptedDesc ? 'catatan AES-256-GCM' : null,
    mediaMeta ? `berkas ${mediaMeta.encFileName}` : null,
  ].filter(Boolean).join(' & ');

  showToast(
    cryptoSummary
      ? `Laporan "${report.title}" terkirim & terenkripsi (${cryptoSummary}).`
      : `Laporan "${report.title}" berhasil ditambahkan.`,
    'success',
    3800
  );
}

async function updateReport(id, updates, rawDesc, mediaFile) {
  const idx = state.reports.findIndex(r => r.id === id);
  if (idx === -1) return;

  const existing = state.reports[idx];
  let encryptedDesc = existing.encryptedDesc || null;
  let plainDesc     = existing.desc || '';

  if (rawDesc) {
    encryptedDesc = await GHG_Crypto.encryptTextEnvelope(rawDesc);
    plainDesc     = '';
  } else {
    encryptedDesc = null;
    plainDesc     = '';
  }

  let mediaMeta = existing.mediaMeta || null;
  if (mediaFile) {
    if (existing.mediaMeta && existing.mediaMeta.mediaId) {
      await GHG_Vault.deleteEncryptedMedia(existing.mediaMeta.mediaId);
    }
    const mediaEnvelope = await GHG_Crypto.encryptMediaEnvelope(mediaFile);
    const mediaId = 'med_' + generateId();

    await GHG_Vault.saveEncryptedMedia({
      mediaId,
      reportId: id,
      ...mediaEnvelope,
    });

    mediaMeta = {
      mediaId,
      fileName: mediaEnvelope.fileName,
      encFileName: mediaEnvelope.encFileName,
      mimeType: mediaEnvelope.mimeType,
      mediaKind: mediaEnvelope.mediaKind,
      originalSize: mediaEnvelope.originalSize,
      encryptedSize: mediaEnvelope.encryptedSize,
      sha256Original: mediaEnvelope.sha256Original,
      algorithm: mediaEnvelope.algorithm,
    };
  }

  state.reports[idx] = {
    ...existing,
    ...updates,
    desc: plainDesc,
    encryptedDesc,
    mediaMeta,
  };

  saveReports();
  refreshAllDynamicViews();
  showToast('Data laporan & enkripsi berhasil diperbarui.', 'success');
}

async function deleteReport(id) {
  const report = state.reports.find(r => r.id === id);
  if (report && report.mediaMeta && report.mediaMeta.mediaId) {
    await GHG_Vault.deleteEncryptedMedia(report.mediaMeta.mediaId);
  }

  state.reports = state.reports.filter(r => r.id !== id);
  saveReports();
  removeMarker(id);
  refreshAllDynamicViews();
  showToast(`Laporan "${report?.title || ''}" beserta berkas .enc dihapus.`, 'info');
}

function resolveReport(id) {
  if (!isOfficerMode()) {
    showToast('Hanya petugas terautentikasi yang dapat mengubah status menjadi Selesai.', 'warning');
    return;
  }
  const idx = state.reports.findIndex(r => r.id === id);
  if (idx === -1) return;

  state.reports[idx] = { ...state.reports[idx], resolved: true };
  saveReports();
  refreshAllDynamicViews();
  showToast('Titik ditandai Selesai ✅', 'success');
}

function renderReportList() {
  const list   = document.getElementById('report-list');
  const filter = state.activeFilter;

  const filtered = state.reports.filter(r => {
    const cat = classifyPoint(r);
    if (filter === 'all') return true;
    return cat === filter;
  });

  if (filtered.length === 0) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-6">Tidak ada titik untuk filter ini.</li>`;
    return;
  }

  list.innerHTML = filtered.map(r => buildReportItemHTML(r)).join('');

  list.querySelectorAll('[data-list-route-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const rep = state.reports.find(r => r.id === btn.dataset.listRouteId);
      if (rep) drawRouteLine(rep);
    });
  });
  list.querySelectorAll('[data-decrypt-id]').forEach(btn => {
    btn.addEventListener('click', () => openEvidenceModal(btn.dataset.decryptId));
  });
  list.querySelectorAll('[data-edit-id]').forEach(btn => {
    btn.addEventListener('click', () => openEditForm(btn.dataset.editId));
  });
  list.querySelectorAll('[data-resolve-id]').forEach(btn => {
    btn.addEventListener('click', () => resolveReport(btn.dataset.resolveId));
  });
  list.querySelectorAll('[data-delete-id]').forEach(btn => {
    btn.addEventListener('click', () => openDeleteModal(btn.dataset.deleteId));
  });
  list.querySelectorAll('[data-focus-id]').forEach(btn => {
    btn.addEventListener('click', () => focusReportOnMap(btn.dataset.focusId));
  });
}

function buildReportItemHTML(report) {
  const category = classifyPoint(report);
  const meta     = categoryMeta(category);
  const officer  = isOfficerMode();
  const encrypted = hasEncryptedPayload(report);

  const sevBadgeCls = report.resolved ? 'badge-resolved' : `badge-${report.severity}`;
  const sevBadgeTxt = report.resolved
    ? '✅ Selesai'
    : `${severityIcon(report.severity)} ${severityLabel(report.severity)}`;
  const resolvedOpacity = report.resolved ? 'opacity-65' : '';

  let distStr = '';
  if (state.userLocation) {
    const d = haversineDistance(state.userLocation.lat, state.userLocation.lng, report.lat, report.lng);
    distStr = `<span>📏 ${d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km'}</span>`;
  }

  let cryptoPreviewHTML = '';
  if (report.encryptedDesc && report.encryptedDesc.isEncrypted) {
    cryptoPreviewHTML += `
      <div class="cipher-preview-box">
        🔒 <strong>AES-256-GCM:</strong> ${escapeHTML(report.encryptedDesc.ciphertext.slice(0, 42))}...
      </div>`;
  }
  if (report.mediaMeta) {
    cryptoPreviewHTML += `
      <div class="mt-1 text-[11px] text-indigo-800 font-semibold">
        🛡️ Lampiran .enc: ${escapeHTML(report.mediaMeta.encFileName)} (${formatFileSize(report.mediaMeta.encryptedSize)})
      </div>`;
  }

  const isExternal = isExternalSource(report);
  const officerActionsHTML = (officer && !isExternal)
    ? `
      ${encrypted ? `<button class="btn-crypto" data-decrypt-id="${report.id}" title="Dekripsi Bukti & Verifikasi SHA-256">🔓 Dekripsi</button>` : ''}
      ${!report.resolved ? `
        <button class="action-btn btn-edit" data-edit-id="${report.id}" title="Edit">✏️</button>
        <button class="action-btn btn-resolve" data-resolve-id="${report.id}" title="Tandai Selesai">✅</button>
      ` : ''}
      <button class="action-btn btn-delete" data-delete-id="${report.id}" title="Hapus">🗑️</button>
    `
    : (encrypted ? `<span class="badge badge-encrypted" title="Login petugas untuk mendekripsi">🔒 Terkunci</span>` : '');

  return `
    <li class="report-item ${resolvedOpacity}">
      <span class="report-item-icon">${meta.icon}</span>
      <div class="report-item-body">
        <p class="report-item-title" data-focus-id="${report.id}" style="cursor:pointer" title="Klik untuk fokus ke peta">
          ${escapeHTML(report.title)}
        </p>
        <div class="report-item-meta">
          <span class="report-type-badge ${meta.badgeCls}">${meta.label}</span>
          <span class="badge ${sevBadgeCls}">${sevBadgeTxt}</span>
          ${sourceBadgeHTML(report.source)}
          ${encrypted ? '<span class="badge badge-encrypted">🔐 E2EE</span>' : ''}
          ${distStr}
        </div>
        ${cryptoPreviewHTML}
        <div class="report-item-meta" style="margin-top:3px">
          <span>📍 ${report.lat.toFixed(4)}, ${report.lng.toFixed(4)}</span>
          <span>🕐 ${formatDateTime(report.timestamp)}</span>
        </div>
      </div>
      <div class="report-item-actions">
        <button class="route-btn" data-list-route-id="${report.id}" title="Rute ke titik ini">🧭 Rute</button>
        ${officerActionsHTML}
      </div>
    </li>`;
}

function focusReportOnMap(reportId) {
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  const cat = classifyPoint(report);
  if (!state.visibleCategories[cat]) {
    state.visibleCategories[cat] = true;
    layerGroups[cat]?.addTo(map);
    document.querySelector(`[data-layer-cat="${cat}"]`)?.classList.add('active');
  }

  map.setView([report.lat, report.lng], 13, { animate: true });
  markerMap[reportId]?.marker.openPopup();
}

async function openEditForm(reportId) {
  if (!isOfficerMode()) {
    showToast('Login petugas diperlukan untuk mengedit laporan.', 'warning');
    return;
  }

  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  switchPanel('report');
  clearSelectedMedia();

  document.getElementById('edit-report-id').value = report.id;
  document.getElementById('input-title').value    = report.title;
  document.getElementById('input-type').value     = report.type;
  document.getElementById('input-severity').value = report.severity;
  document.getElementById('input-lat').value      = report.lat;
  document.getElementById('input-lng').value      = report.lng;

  if (report.encryptedDesc && report.encryptedDesc.isEncrypted) {
    try {
      const dec = await GHG_Crypto.decryptTextEnvelope(report.encryptedDesc);
      document.getElementById('input-desc').value = dec.plainText;
    } catch {
      document.getElementById('input-desc').value = '';
    }
  } else {
    document.getElementById('input-desc').value = report.desc || '';
  }

  document.getElementById('form-timestamp').textContent = formatDateTime(report.timestamp);
  document.getElementById('btn-submit-label').textContent = 'Enkripsi & Simpan Perubahan';

  state.editingReportId = reportId;
  document.getElementById('report-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setFormCoords(lat, lng) {
  document.getElementById('input-lat').value = lat.toFixed(6);
  document.getElementById('input-lng').value = lng.toFixed(6);
  document.getElementById('form-timestamp').textContent = formatDateTime(nowISO());
}

function resetForm() {
  document.getElementById('report-form').reset();
  clearSelectedMedia();
  document.getElementById('edit-report-id').value = '';
  document.getElementById('btn-submit-label').textContent = 'Enkripsi & Kirim Laporan';
  document.getElementById('form-timestamp').textContent = '—';
  state.editingReportId = null;
  document.querySelectorAll('.form-input.error').forEach(el => el.classList.remove('error'));
}

async function onFormSubmit(e) {
  e.preventDefault();

  const title    = document.getElementById('input-title').value.trim();
  const type     = document.getElementById('input-type').value;
  const severity = document.getElementById('input-severity').value;
  const lat      = parseFloat(document.getElementById('input-lat').value);
  const lng      = parseFloat(document.getElementById('input-lng').value);
  const desc     = document.getElementById('input-desc').value.trim();
  const editId   = document.getElementById('edit-report-id').value;

  let valid = true;
  const setError = (id, isError) => {
    const el = document.getElementById(id);
    el.classList.toggle('error', isError);
    if (isError) valid = false;
  };

  setError('input-title', !title);
  setError('input-type',  !type);
  setError('input-lat',   isNaN(lat) || lat < -90  || lat > 90);
  setError('input-lng',   isNaN(lng) || lng < -180 || lng > 180);

  if (!valid) {
    showToast('Harap lengkapi judul, jenis titik, dan koordinat yang valid.', 'error');
    return;
  }

  const submitBtn   = document.getElementById('btn-submit-report');
  const submitLabel = document.getElementById('btn-submit-label');
  const prevLabel   = submitLabel.textContent;

  submitBtn.disabled      = true;
  submitLabel.textContent = 'Mengenkripsi Data...';

  try {
    const reportData = { title, type, severity, lat, lng };
    if (editId) {
      await updateReport(editId, reportData, desc, state.selectedMediaFile);
    } else {
      await addReport(reportData, desc, state.selectedMediaFile);
    }

    resetForm();
    switchPanel('list');
  } catch (err) {
    console.error('[GHG Crypto Submit Error]', err);
    showToast(`Gagal mengenkripsi laporan: ${err.message}`, 'error', 4500);
  } finally {
    submitBtn.disabled      = false;
    submitLabel.textContent = prevLabel;
  }
}

function updateStats() {
  const counts = { danger: 0, warning: 0, hotspot: 0, water: 0, post: 0, resolved: 0 };
  const severityCounts = { low: 0, medium: 0, high: 0, critical: 0 };

  state.reports.forEach(r => {
    const cat = classifyPoint(r);
    counts[cat] = (counts[cat] || 0) + 1;
    severityCounts[r.severity] = (severityCounts[r.severity] || 0) + 1;
  });

  document.getElementById('stat-danger').textContent   = counts.danger;
  document.getElementById('stat-warning').textContent  = counts.warning;
  document.getElementById('stat-hotspot').textContent  = counts.hotspot;
  document.getElementById('stat-water').textContent    = counts.water;
  document.getElementById('stat-post').textContent     = counts.post;
  document.getElementById('stat-resolved').textContent = counts.resolved;

  renderSeverityBars(severityCounts);
}

function renderSeverityBars(counts) {
  const container = document.getElementById('severity-bars');
  const total     = Object.values(counts).reduce((s, v) => s + v, 0) || 1;

  const config = [
    { key: 'critical', label: 'Kritis', color: 'bg-purple-500' },
    { key: 'high',     label: 'Tinggi', color: 'bg-red-500' },
    { key: 'medium',   label: 'Sedang', color: 'bg-orange-400' },
    { key: 'low',      label: 'Rendah', color: 'bg-yellow-400' },
  ];

  container.innerHTML = config.map(({ key, label, color }) => {
    const pct = Math.round((counts[key] / total) * 100);
    return `
      <div class="flex items-center gap-2">
        <span class="text-xs text-gray-500 w-14 shrink-0">${label}</span>
        <div class="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
          <div class="${color} h-full rounded-full transition-all duration-500" style="width:${pct}%"></div>
        </div>
        <span class="text-xs font-bold text-gray-600 w-8 text-right">${counts[key]}</span>
      </div>`;
  }).join('');
}

/* =============================================================================
   SECTION 14 — UI CONTROLS, TOAST, MODAL & INIT
   ============================================================================= */

function switchPanel(panelId) {
  ['report', 'list', 'stats'].forEach(id => {
    const panel = document.getElementById(`panel-${id}`);
    const btn   = document.getElementById(`tab-btn-${id}`);
    const isActive = id === panelId;
    panel.classList.toggle('hidden', !isActive);
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
}

function showToast(message, type = 'info', duration = 3200) {
  const container = document.getElementById('toast-container');
  const iconMap   = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${iconMap[type] || 'ℹ️'}</span><span>${escapeHTML(message)}</span>`;
  toast.setAttribute('role', 'status');

  container.appendChild(toast);

  const remove = () => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  };

  setTimeout(remove, duration);
  toast.addEventListener('click', remove);
}

function openDeleteModal(reportId) {
  if (!isOfficerMode()) {
    showToast('Login petugas diperlukan untuk menghapus laporan.', 'warning');
    return;
  }
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  state.pendingDeleteId = reportId;
  document.getElementById('modal-report-name').textContent = report.title;
  document.getElementById('modal-delete').classList.remove('hidden');
}

function closeDeleteModal() {
  state.pendingDeleteId = null;
  document.getElementById('modal-delete').classList.add('hidden');
}

function switchMapLayer(mode) {
  if (!map) return;
  tileLayer.remove();

  if (mode === 'satellite') {
    tileLayer = L.tileLayer(TILE_SATELLITE, {
      attribution: 'Tiles © Esri',
      maxZoom: 19,
    }).addTo(map);
  } else {
    tileLayer = L.tileLayer(TILE_STREET, {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
  }

  document.getElementById('btn-layer-street').classList.toggle('active', mode === 'street');
  document.getElementById('btn-layer-satellite').classList.toggle('active', mode === 'satellite');
}

async function init() {
  state.reports = loadReports();
  initMap();

  // Inisialisasi Brankas Kunci RSA-OAEP & Sesi Petugas (Fase 2)
  try {
    await GHG_Crypto.initVault();
  } catch (err) {
    console.error('[GHG Crypto Init]', err);
    showToast(err.message, 'error', 5000);
  }

  syncRoleUI();
  startGPSTracking();

  const firmsKeyInput = document.getElementById('input-firms-key');
  if (firmsKeyInput) {
    firmsKeyInput.value = GHG_DataFetcher.getFirmsApiKey();
  }

  document.getElementById('btn-save-firms-key')?.addEventListener('click', () => {
    const val = document.getElementById('input-firms-key')?.value || '';
    const saved = GHG_DataFetcher.setFirmsApiKey(val);
    showToast(
      saved ? 'NASA FIRMS MAP_KEY disimpan. Menarik data satelit...' : 'MAP_KEY dihapus. Beralih ke SiPongi+.',
      'info',
      2500
    );
    syncSatelliteHotspots(true);
  });

  document.getElementById('btn-sync-firms')?.addEventListener('click', () => {
    syncSatelliteHotspots(true);
  });

  // Tarik dataset satelit saat aplikasi pertama kali dibuka
  syncSatelliteHotspots(false);

  // Auth Petugas & Crypto Vault Inspector
  document.getElementById('btn-auth-toggle').addEventListener('click', () => {
    if (isOfficerMode()) {
      GHG_Crypto.logoutOfficer();
      syncRoleUI();
      showToast('Logout berhasil. Kunci privat RSA-OAEP kembali dikunci.', 'info');
    } else {
      openLoginModal();
    }
  });

  document.getElementById('btn-close-login').addEventListener('click', closeLoginModal);
  document.getElementById('modal-login').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal-login')) closeLoginModal();
  });

  document.getElementById('btn-fill-admin').addEventListener('click', () => {
    document.getElementById('login-username').value = 'admin_bpbd';
    document.getElementById('login-password').value = 'bpbd2026';
  });

  document.getElementById('btn-fill-petugas').addEventListener('click', () => {
    document.getElementById('login-username').value = 'petugas_agni';
    document.getElementById('login-password').value = 'agni2026';
  });

  document.getElementById('login-form').addEventListener('submit', handleOfficerLoginSubmit);

  document.getElementById('btn-crypto-inspector').addEventListener('click', openVaultInspectorModal);
  document.getElementById('btn-close-evidence').addEventListener('click', closeEvidenceModal);
  document.getElementById('modal-evidence').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal-evidence')) closeEvidenceModal();
  });

  // Media Attachment Preview & Clear
  document.getElementById('input-media').addEventListener('change', handleMediaFileSelection);
  document.getElementById('btn-remove-media').addEventListener('click', clearSelectedMedia);

  // Tombol GPS Asli
  document.getElementById('btn-locate-me').addEventListener('click', () => {
    startGPSTracking();
    showToast('Mengaktifkan pelacakan GPS perangkat...', 'info', 2000);
  });

  // Tombol Simulasi GPS via Klik Peta
  document.getElementById('btn-simulate-gps').addEventListener('click', () => {
    state.isSimulatedGPS = !state.isSimulatedGPS;
    updateSimulationUI();
    if (state.isSimulatedGPS) {
      showToast('Mode Simulasi aktif: klik titik mana saja di peta sebagai lokasi Anda.', 'info', 3500);
    } else {
      showToast('Mode Simulasi dimatikan. Klik peta kembali mengisi koordinat form.', 'info', 2500);
    }
  });

  // Tangkap GPS ke Form
  document.getElementById('btn-capture-gps').addEventListener('click', () => {
    if (state.userLocation) {
      setFormCoords(state.userLocation.lat, state.userLocation.lng);
      showToast('Koordinat GPS ditangkap ke form.', 'success', 2000);
    } else {
      showToast('Lokasi GPS belum aktif.', 'warning');
    }
  });

  // Submit Form Terenkripsi
  document.getElementById('report-form').addEventListener('submit', onFormSubmit);

  // Tab Panel
  document.querySelectorAll('.panel-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const panel = btn.dataset.panel;
      switchPanel(panel);
      if (panel === 'list')  renderReportList();
      if (panel === 'stats') updateStats();
    });
  });

  // Filter Daftar Laporan
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.activeFilter = chip.dataset.filter;
      renderReportList();
    });
  });

  // Filter Navigasi Titik Terdekat
  document.querySelectorAll('.facility-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.facility-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.activeFacilityFilter = tab.dataset.facility;
      renderFacilityList();
    });
  });

  // Toggle Layer Legenda Interaktif
  document.querySelectorAll('.legend-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const cat = chip.dataset.layerCat;
      const nowVisible = !state.visibleCategories[cat];
      state.visibleCategories[cat] = nowVisible;
      chip.classList.toggle('active', nowVisible);

      if (nowVisible) {
        layerGroups[cat]?.addTo(map);
      } else {
        layerGroups[cat]?.remove();
      }
    });
  });

  // Slider Radius Geofence
  const radiusSlider = document.getElementById('geofence-radius');
  radiusSlider.addEventListener('input', () => {
    const val = parseFloat(radiusSlider.value);
    state.geofenceRadius = val;
    document.getElementById('radius-value-label').textContent = `${val} km / ${(val * 1.5).toFixed(1)} km`;

    if (state.userLocation) {
      updateGeofenceCircles(state.userLocation.lat, state.userLocation.lng);
    }
    refreshAllDynamicViews();
  });

  // Pencarian Peta
  const searchInput    = document.getElementById('map-search-input');
  const clearSearchBtn = document.getElementById('btn-clear-search');

  searchInput.addEventListener('input', () => {
    clearSearchBtn.classList.toggle('hidden', !searchInput.value.trim());
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleMapSearch();
    }
  });
  document.getElementById('btn-map-search').addEventListener('click', handleMapSearch);
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    document.getElementById('map-search-results').classList.add('hidden');
    if (searchMarker) {
      searchMarker.remove();
      searchMarker = null;
    }
  });

  // Alert Banner & Bell
  document.getElementById('btn-close-alert').addEventListener('click', hideAlertBanner);
  document.getElementById('btn-alert-bell').addEventListener('click', () => {
    if (!state.userLocation) {
      showToast('Aktifkan GPS atau Simulasi Peta terlebih dahulu.', 'warning');
      return;
    }
    const nearest = state.reports
      .filter(r => r.type === 'hotspot' && !r.resolved)
      .map(r => ({ report: r, dist: haversineDistance(state.userLocation.lat, state.userLocation.lng, r.lat, r.lng) }))
      .sort((a, b) => a.dist - b.dist)[0];

    if (nearest) {
      focusReportOnMap(nearest.report.id);
    } else {
      showToast('Tidak ada titik api aktif.', 'info');
    }
  });

  // Layer Switch & Fit Nusantara
  document.getElementById('btn-fit-all').addEventListener('click', () => {
    map.setView(MAP_DEFAULT_CENTER, MAP_DEFAULT_ZOOM, { animate: true });
  });
  document.getElementById('btn-layer-street').addEventListener('click', () => switchMapLayer('street'));
  document.getElementById('btn-layer-satellite').addEventListener('click', () => switchMapLayer('satellite'));

  // Hapus Rute & Tutup Panel Turn-by-Turn
  document.getElementById('btn-clear-route').addEventListener('click', () => {
    clearActiveRoute();
    setRouteButtonVisible(false);
    showToast('Rute dihapus dari peta.', 'info', 2000);
  });
  document.getElementById('btn-close-directions').addEventListener('click', () => {
    clearActiveRoute();
    setRouteButtonVisible(false);
  });

  // Modal Delete
  document.getElementById('modal-confirm-delete').addEventListener('click', async () => {
    if (state.pendingDeleteId) await deleteReport(state.pendingDeleteId);
    closeDeleteModal();
  });
  document.getElementById('modal-cancel').addEventListener('click', closeDeleteModal);
  document.getElementById('modal-delete').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal-delete')) closeDeleteModal();
  });

  document.getElementById('input-title').addEventListener('input', () => {
    if (document.getElementById('form-timestamp').textContent === '—') {
      document.getElementById('form-timestamp').textContent = formatDateTime(nowISO());
    }
  });

  document.getElementById('btn-toggle-heatmap')?.addEventListener('click', (e) => {
    state.heatmapEnabled = !state.heatmapEnabled;
    e.currentTarget.classList.toggle('active', state.heatmapEnabled);
    updateGeointLayers();
  });

  document.getElementById('btn-toggle-wind')?.addEventListener('click', (e) => {
    state.windPlumeEnabled = !state.windPlumeEnabled;
    e.currentTarget.classList.toggle('active', state.windPlumeEnabled);
    updateGeointLayers();
  });

  document.getElementById('select-wind-dir')?.addEventListener('change', (e) => {
    state.windFromDeg = parseFloat(e.target.value) || 0;
    updateGeointLayers();
  });

  document.getElementById('input-wind-speed')?.addEventListener('input', (e) => {
    state.windSpeedKmh = Math.max(0, Math.min(120, parseFloat(e.target.value) || 0));
    updateGeointLayers();
  });

  document.getElementById('btn-close-geoint')?.addEventListener('click', clearTacticalHotspotAnalysis);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
