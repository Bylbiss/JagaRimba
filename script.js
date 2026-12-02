/**
 * =============================================================================
 * GeoHotspot Guard — script.js
 * Sistem Pemantauan Titik Panas & Kebencanaan Real-Time
 *
 * Fitur:
 *   1. Live Tracking & Interactive Map (Leaflet.js + GPS Geolocation API)
 *   2. Geofence Early Warning Alert (radius configurable 1–10 km)
 *   3. Nearest Facility Finder & Routing (Haversine Formula)
 *   4. Crowdsourced Geotagged Fire Reporting (CRUD + filter dinamis)
 *
 * Teknologi: Vanilla JS ES6+, Leaflet.js, Tailwind CSS
 * =============================================================================
 */

'use strict';

/* =============================================================================
   SECTION 1 — CONSTANTS & INITIAL DATA
   ============================================================================= */

/**
 * Titik tengah Indonesia sejati (antara Kalimantan & Sulawesi) pada zoom 5
 * agar seluruh nusantara dari Sabang (Aceh, 95°BT) sampai Merauke (Papua, 141°BT)
 * dan dari Sabang (6°LU) sampai Rote (11°LS) terlihat penuh dalam satu frame.
 */
const MAP_DEFAULT_CENTER = [-2.5, 118.0];
const MAP_DEFAULT_ZOOM   = 5;

/** Warna tile layer peta */
const TILE_STREET    = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_SATELLITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/** Ambang batas geofence default (km) */
const GEOFENCE_RADIUS_DEFAULT = 2;

/**
 * Dataset Karhutla Indonesia 2025 (Jan–Des) — sebaran Nusantara lengkap:
 * Sumatra, Jawa, Kalimantan, Sulawesi, Nusa Tenggara, Maluku, Papua.
 * Koordinat merujuk SIPONGI/LAPAN Hotspot Monitor 2025.
 * Mencakup: Hotspot 🔥 · Sumber Air 💧 · Posko Damkar BPBD 🏠
 */
const INITIAL_REPORTS = [

  /* ════════════════════════════════════════════════════════════
     SUMATRA
     ════════════════════════════════════════════════════════════ */

  /* ── Aceh ─────────────────────────────────────────────────── */
  {
    id: 'hs001',
    title: 'Karhutla Aceh Tengah — Lut Tawar',
    type: 'hotspot',
    severity: 'high',
    lat: 4.6280,
    lng: 96.9290,
    desc: 'Hutan pinus dan semak di sekitar Danau Lut Tawar terbakar ±320 ha akibat kemarau panjang.',
    timestamp: '2025-08-15T07:30:00',
    resolved: false,
  },
  {
    id: 'hs002',
    title: 'Karhutla Aceh Barat — Sungai Mas',
    type: 'hotspot',
    severity: 'medium',
    lat: 4.0700,
    lng: 96.3500,
    desc: 'Lahan perladangan berpindah terbakar, asap tipis menyebar ke pesisir barat Aceh.',
    timestamp: '2025-09-02T09:00:00',
    resolved: false,
  },

  /* ── Riau ─────────────────────────────────────────────────── */
  {
    id: 'hs003',
    title: 'Karhutla Gambut Siak — Blok C7',
    type: 'hotspot',
    severity: 'critical',
    lat: 0.8650,
    lng: 102.1050,
    desc: 'Lahan gambut dalam terbakar, ISPU kategori Berbahaya >300 µg/m³. Luasan ±2.400 ha, angin membawa asap ke Kota Siak.',
    timestamp: '2025-09-14T06:30:00',
    resolved: false,
  },
  {
    id: 'hs004',
    title: 'Karhutla Rokan Hilir — Kubu',
    type: 'hotspot',
    severity: 'critical',
    lat: 1.9500,
    lng: 100.9800,
    desc: 'Hotspot meluas di kawasan konsesi, 3 desa terancam. Tim gabungan TNI-BPBD dikirim.',
    timestamp: '2025-09-21T08:15:00',
    resolved: false,
  },
  {
    id: 'hs005',
    title: 'Karhutla Pelalawan — Kerumutan',
    type: 'hotspot',
    severity: 'high',
    lat: 0.1860,
    lng: 102.3200,
    desc: 'Gambut Kerumutan terbakar ±680 ha, Suaka Margasatwa terancam, jalan desa tertutup asap.',
    timestamp: '2025-08-30T10:45:00',
    resolved: false,
  },

  /* ── Jambi ─────────────────────────────────────────────────── */
  {
    id: 'hs006',
    title: 'Karhutla Tanjung Jabung Timur',
    type: 'hotspot',
    severity: 'critical',
    lat: -1.4100,
    lng: 103.9600,
    desc: 'Gambut pesisir terbakar ±3.800 ha, asap lintas batas ke Sumsel. BNPB kerahkan helikopter.',
    timestamp: '2025-09-05T06:45:00',
    resolved: false,
  },
  {
    id: 'hs007',
    title: 'Karhutla Muaro Jambi — Candi',
    type: 'hotspot',
    severity: 'high',
    lat: -1.6400,
    lng: 103.6500,
    desc: 'Titik api aktif di sekitar Candi Muaro Jambi, patroli darurat diaktifkan. Luas ±210 ha.',
    timestamp: '2025-09-18T08:30:00',
    resolved: false,
  },

  /* ── Sumatera Selatan ─────────────────────────────────────── */
  {
    id: 'hs008',
    title: 'Karhutla OKI — Pangkalan Lampam',
    type: 'hotspot',
    severity: 'critical',
    lat: -3.5800,
    lng: 105.1500,
    desc: 'Episentrum karhutla nasional, gambut terbakar 2–4 m dalam. Water bombing aktif 24 jam.',
    timestamp: '2025-09-17T07:20:00',
    resolved: false,
  },
  {
    id: 'hs009',
    title: 'Karhutla Musi Banyuasin — Bayung Lincir',
    type: 'hotspot',
    severity: 'high',
    lat: -2.8200,
    lng: 103.7500,
    desc: 'Semak dan gambut terbakar ±1.200 ha, asap tebal mengganggu penerbangan Palembang.',
    timestamp: '2025-09-22T08:00:00',
    resolved: false,
  },

  /* ── Sumatera Barat ─────────────────────────────────────────── */
  {
    id: 'hs010',
    title: 'Karhutla Pasaman — Talamau',
    type: 'hotspot',
    severity: 'medium',
    lat: 0.2100,
    lng: 99.8200,
    desc: 'Hutan sekunder lereng Gunung Talamau terbakar ±180 ha, penduduk dievakuasi.',
    timestamp: '2025-09-05T11:00:00',
    resolved: false,
  },

  /* ── Lampung ──────────────────────────────────────────────── */
  {
    id: 'hs011',
    title: 'Karhutla Way Kanan — Bukit Kemuning',
    type: 'hotspot',
    severity: 'high',
    lat: -4.5600,
    lng: 104.2300,
    desc: 'Kebakaran hutan tanaman industri dan kawasan konservasi, luas ±420 ha.',
    timestamp: '2025-10-08T10:00:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     JAWA & BALI
     ════════════════════════════════════════════════════════════ */

  {
    id: 'hj001',
    title: 'Karhutla Gunung Ciremai — Kuningan',
    type: 'hotspot',
    severity: 'high',
    lat: -6.8920,
    lng: 108.4090,
    desc: 'Savana dan semak terbakar di ketinggian 1.800–2.400 mdpl, luas ±200 ha. Jalur pendakian ditutup.',
    timestamp: '2025-09-28T12:30:00',
    resolved: false,
  },
  {
    id: 'hj002',
    title: 'Karhutla Gunung Sumbing — Magelang',
    type: 'hotspot',
    severity: 'high',
    lat: -7.3840,
    lng: 110.0670,
    desc: 'Vegetasi lereng selatan Gunung Sumbing terbakar ±150 ha akibat kekeringan ekstrem.',
    timestamp: '2025-09-30T13:00:00',
    resolved: false,
  },
  {
    id: 'hj003',
    title: 'Karhutla Gunung Lawu — Karanganyar',
    type: 'hotspot',
    severity: 'medium',
    lat: -7.6290,
    lng: 111.1910,
    desc: 'Rumput alang-alang lereng selatan Lawu terbakar, sudah terkendali sebagian oleh Manggala Agni.',
    timestamp: '2025-10-15T14:45:00',
    resolved: false,
  },
  {
    id: 'hj004',
    title: 'Karhutla TN Bromo Tengger Semeru',
    type: 'hotspot',
    severity: 'critical',
    lat: -7.9425,
    lng: 112.9500,
    desc: 'Savana Bromo terbakar ±4.500 ha, asap tebal, akses wisata ditutup total. Status Darurat.',
    timestamp: '2025-09-05T09:00:00',
    resolved: false,
  },
  {
    id: 'hj005',
    title: 'Karhutla Gunung Arjuno — Pasuruan',
    type: 'hotspot',
    severity: 'high',
    lat: -7.7290,
    lng: 112.5940,
    desc: 'Berhasil dipadamkan oleh Manggala Agni + modifikasi cuaca BRIN. Area masuk fase recovery.',
    timestamp: '2025-08-12T08:00:00',
    resolved: true,
  },
  {
    id: 'hj006',
    title: 'Karhutla Gunung Agung — Karangasem Bali',
    type: 'hotspot',
    severity: 'medium',
    lat: -8.3428,
    lng: 115.5076,
    desc: 'Semak kering lereng Gunung Agung terbakar ±80 ha, dekat kawasan keramat, 2 desa waspada.',
    timestamp: '2025-10-20T14:00:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     KALIMANTAN
     ════════════════════════════════════════════════════════════ */

  /* ── Kalimantan Barat ─────────────────────────────────────── */
  {
    id: 'hk001',
    title: 'Karhutla Ketapang — Matan Hilir',
    type: 'hotspot',
    severity: 'critical',
    lat: -1.8600,
    lng: 110.0000,
    desc: 'Gambut pesisir terbakar, ISPU PM2.5 > 500 µg/m³. Sekolah dan bandara diliburkan.',
    timestamp: '2025-09-10T06:10:00',
    resolved: false,
  },
  {
    id: 'hk002',
    title: 'Karhutla Kubu Raya — Sungai Kakap',
    type: 'hotspot',
    severity: 'high',
    lat: -0.2200,
    lng: 109.5100,
    desc: 'Gambut pinggiran Pontianak terbakar, asap masuk perkotaan. Jarak dari RS < 3 km.',
    timestamp: '2025-09-25T10:00:00',
    resolved: false,
  },

  /* ── Kalimantan Tengah ────────────────────────────────────── */
  {
    id: 'hk003',
    title: 'Karhutla Pulang Pisau — Sebangau',
    type: 'hotspot',
    severity: 'critical',
    lat: -2.3400,
    lng: 114.0200,
    desc: 'TN Sebangau terbakar ±5.100 ha gambut dalam. BNPB siaga darurat nasional, 5 helikopter aktif.',
    timestamp: '2025-09-08T05:50:00',
    resolved: false,
  },
  {
    id: 'hk004',
    title: 'Karhutla Kapuas — Mantangai',
    type: 'hotspot',
    severity: 'critical',
    lat: -2.5500,
    lng: 114.7800,
    desc: 'Ribuan hotspot MODIS/VIIRS, asap lintas batas Malaysia. Status: Darurat Provinsi Kalteng.',
    timestamp: '2025-09-12T06:00:00',
    resolved: false,
  },
  {
    id: 'hk005',
    title: 'Karhutla Barito Selatan — Jenamas',
    type: 'hotspot',
    severity: 'high',
    lat: -1.8200,
    lng: 114.8300,
    desc: 'Hutan sekunder 320 ha terbakar, jarak 8 km dari permukiman, evakuasi warga lansia.',
    timestamp: '2025-10-01T11:00:00',
    resolved: false,
  },

  /* ── Kalimantan Selatan ───────────────────────────────────── */
  {
    id: 'hk006',
    title: 'Karhutla Hulu Sungai Selatan — Loksado',
    type: 'hotspot',
    severity: 'high',
    lat: -2.5800,
    lng: 115.6400,
    desc: 'Hutan pegunungan Meratus terbakar ±260 ha, kawasan penyedia air bersih Kalsel.',
    timestamp: '2025-09-19T10:30:00',
    resolved: false,
  },

  /* ── Kalimantan Timur ─────────────────────────────────────── */
  {
    id: 'hk007',
    title: 'Karhutla Kutai Kartanegara — Kembang Janggut',
    type: 'hotspot',
    severity: 'high',
    lat: -0.5100,
    lng: 116.6900,
    desc: 'Hutan sekunder dan semak terbakar ±500 ha, dekat kawasan IKN Nusantara.',
    timestamp: '2025-09-27T08:00:00',
    resolved: false,
  },
  {
    id: 'hk008',
    title: 'Karhutla Berau — Kelay',
    type: 'hotspot',
    severity: 'medium',
    lat: 1.9900,
    lng: 116.8000,
    desc: 'Lahan pertanian dan semak terbakar ±130 ha, angin kencang dari timur.',
    timestamp: '2025-10-12T09:30:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     SULAWESI
     ════════════════════════════════════════════════════════════ */

  {
    id: 'hsl001',
    title: 'Karhutla Donggala — Kulawi Sulteng',
    type: 'hotspot',
    severity: 'high',
    lat: -1.3300,
    lng: 119.9000,
    desc: 'Hutan tropis pegunungan terbakar ±350 ha, dekat kawasan TN Lore Lindu.',
    timestamp: '2025-09-14T11:00:00',
    resolved: false,
  },
  {
    id: 'hsl002',
    title: 'Karhutla Banggai — Luwuk',
    type: 'hotspot',
    severity: 'medium',
    lat: -1.5570,
    lng: 122.8460,
    desc: 'Lahan savana dan kebun campuran terbakar ±190 ha. Sudah terkendali.',
    timestamp: '2025-07-22T10:00:00',
    resolved: true,
  },
  {
    id: 'hsl003',
    title: 'Karhutla Kolaka Utara — Sultra',
    type: 'hotspot',
    severity: 'medium',
    lat: -3.2800,
    lng: 121.6100,
    desc: 'Kebun sawit dan hutan sekunder terbakar ±170 ha di wilayah perbatasan Sulsel-Sultra.',
    timestamp: '2025-10-05T08:30:00',
    resolved: false,
  },
  {
    id: 'hsl004',
    title: 'Karhutla Mamuju — Sulbar',
    type: 'hotspot',
    severity: 'high',
    lat: -2.6800,
    lng: 119.0600,
    desc: 'Hutan tanaman industri akasia terbakar ±280 ha, angin kencang musim timur.',
    timestamp: '2025-08-20T10:00:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     NUSA TENGGARA
     ════════════════════════════════════════════════════════════ */

  {
    id: 'hnt001',
    title: 'Karhutla TN Tambora — Dompu NTB',
    type: 'hotspot',
    severity: 'critical',
    lat: -8.2490,
    lng: 117.9880,
    desc: 'Savana lereng Gunung Tambora terbakar ±2.700 ha. Musim kemarau terpanjang 10 tahun.',
    timestamp: '2025-09-25T07:00:00',
    resolved: false,
  },
  {
    id: 'hnt002',
    title: 'Karhutla Flores Timur — Ile Api NTT',
    type: 'hotspot',
    severity: 'high',
    lat: -8.2900,
    lng: 123.0100,
    desc: 'Savana dan kebun lontar terbakar ±390 ha di lereng Gunung Ile Api.',
    timestamp: '2025-10-01T08:00:00',
    resolved: false,
  },
  {
    id: 'hnt003',
    title: 'Karhutla Sumba Timur — Nggongi NTT',
    type: 'hotspot',
    severity: 'high',
    lat: -9.8800,
    lng: 120.2100,
    desc: 'Savana padang penggembalaan terbakar ±550 ha, ternak diungsikan. Kekeringan parah.',
    timestamp: '2025-09-18T09:30:00',
    resolved: false,
  },
  {
    id: 'hnt004',
    title: 'Karhutla TN Komodo — Labuan Bajo',
    type: 'hotspot',
    severity: 'medium',
    lat: -8.5800,
    lng: 119.8900,
    desc: 'Savana pulau kecil di sekitar Komodo terbakar ±95 ha. Patroli ranger dikerahkan.',
    timestamp: '2025-08-28T14:00:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     MALUKU & MALUKU UTARA
     ════════════════════════════════════════════════════════════ */

  {
    id: 'hm001',
    title: 'Karhutla Seram — Maluku Tengah',
    type: 'hotspot',
    severity: 'high',
    lat: -3.1600,
    lng: 129.4600,
    desc: 'Hutan primer Pulau Seram terbakar ±600 ha, kawasan Wallacea sangat rentan.',
    timestamp: '2025-09-16T07:30:00',
    resolved: false,
  },
  {
    id: 'hm002',
    title: 'Karhutla Halmahera Barat — Malut',
    type: 'hotspot',
    severity: 'medium',
    lat: 1.1400,
    lng: 127.5200,
    desc: 'Lahan pertanian dan hutan sekunder terbakar ±210 ha di Halmahera bagian barat.',
    timestamp: '2025-09-10T11:00:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     PAPUA & PAPUA BARAT
     ════════════════════════════════════════════════════════════ */

  {
    id: 'hp001',
    title: 'Karhutla Merauke — Savana Wasur',
    type: 'hotspot',
    severity: 'critical',
    lat: -7.4900,
    lng: 140.4000,
    desc: 'TN Wasur terbakar ±8.200 ha — terluas 2025. Savana dan rawa gambut, keanekaragaman hayati terancam.',
    timestamp: '2025-09-20T06:00:00',
    resolved: false,
  },
  {
    id: 'hp002',
    title: 'Karhutla Boven Digoel — Jair',
    type: 'hotspot',
    severity: 'high',
    lat: -6.5000,
    lng: 139.5000,
    desc: 'Hutan dataran rendah terbakar ±1.100 ha, kawasan konservasi orangutan Papua.',
    timestamp: '2025-09-22T07:00:00',
    resolved: false,
  },
  {
    id: 'hp003',
    title: 'Karhutla Sorong Selatan — Teminabuan',
    type: 'hotspot',
    severity: 'medium',
    lat: -1.4400,
    lng: 132.0100,
    desc: 'Hutan sekunder dan kebun sagu terbakar ±230 ha. Asap mengganggu penerbangan.',
    timestamp: '2025-10-03T10:00:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     SUMBER AIR — sebaran nasional
     ════════════════════════════════════════════════════════════ */

  {
    id: 'w001',
    title: 'Danau Laut Tawar — Aceh Tengah',
    type: 'water',
    severity: 'low',
    lat: 4.6090,
    lng: 96.9580,
    desc: 'Danau kaldera alami, kapasitas besar. Titik pengisian water bomber Aceh.',
    timestamp: '2025-01-08T07:00:00',
    resolved: false,
  },
  {
    id: 'w002',
    title: 'Sumber Air Danau Bawah — Siak Riau',
    type: 'water',
    severity: 'low',
    lat: 0.9500,
    lng: 101.9800,
    desc: 'Pompa 800 L/menit, akses helikopter tersedia. Koordinasi BPBD Siak.',
    timestamp: '2025-01-10T08:00:00',
    resolved: false,
  },
  {
    id: 'w003',
    title: 'Sungai Batanghari — Titik Pompa Jambi',
    type: 'water',
    severity: 'low',
    lat: -1.5600,
    lng: 103.5200,
    desc: 'Debit stabil, pompa mobile 1.200 L/menit. Operasional 24 jam musim karhutla.',
    timestamp: '2025-01-12T08:00:00',
    resolved: false,
  },
  {
    id: 'w004',
    title: 'Sungai Musi — Titik Pompa OKI',
    type: 'water',
    severity: 'low',
    lat: -3.3200,
    lng: 105.2500,
    desc: 'Pompa besar kapasitas 3.000 L/menit, akses water bombing dari Sungai Musi.',
    timestamp: '2025-01-14T08:00:00',
    resolved: false,
  },
  {
    id: 'w005',
    title: 'Sungai Kapuas — Titik Pompa Pontianak',
    type: 'water',
    severity: 'low',
    lat: -0.0200,
    lng: 109.3300,
    desc: 'Sungai terpanjang Indonesia, debit memadai. Pompa permanen 2.000 L/menit.',
    timestamp: '2025-01-15T07:00:00',
    resolved: false,
  },
  {
    id: 'w006',
    title: 'Danau Sembuluh — Kotim Kalteng',
    type: 'water',
    severity: 'low',
    lat: -2.9400,
    lng: 112.7300,
    desc: 'Danau gambut alami, titik pengisian water bomber utama Kalteng.',
    timestamp: '2025-01-16T09:00:00',
    resolved: false,
  },
  {
    id: 'w007',
    title: 'Embung BPBD Pulang Pisau',
    type: 'water',
    severity: 'low',
    lat: -2.1900,
    lng: 114.0800,
    desc: 'Embung 1.500 m³ dekat base camp Sebangau, pompa portable 5 unit.',
    timestamp: '2025-01-17T09:00:00',
    resolved: false,
  },
  {
    id: 'w008',
    title: 'Waduk Cirata — Jawa Barat',
    type: 'water',
    severity: 'low',
    lat: -6.7230,
    lng: 107.3680,
    desc: 'Cadangan air pemadaman wilayah Jawa Barat. Kapasitas 2,2 miliar m³.',
    timestamp: '2025-01-18T10:00:00',
    resolved: false,
  },
  {
    id: 'w009',
    title: 'Sungai Brantas — Titik Pompa Malang',
    type: 'water',
    severity: 'low',
    lat: -7.9800,
    lng: 112.6300,
    desc: 'Titik pompa darurat Sungai Brantas untuk operasi karhutla Bromo-Semeru.',
    timestamp: '2025-01-19T08:00:00',
    resolved: false,
  },
  {
    id: 'w010',
    title: 'Danau Matano — Sulawesi Selatan',
    type: 'water',
    severity: 'low',
    lat: -2.5200,
    lng: 121.3500,
    desc: 'Danau terdalam di Indonesia, sumber air pemadaman Sulawesi bagian tengah.',
    timestamp: '2025-01-20T10:00:00',
    resolved: false,
  },
  {
    id: 'w011',
    title: 'Danau Sentani — Papua',
    type: 'water',
    severity: 'low',
    lat: -2.5800,
    lng: 140.5200,
    desc: 'Danau terbesar Papua, titik suplai air darurat karhutla wilayah timur.',
    timestamp: '2025-01-21T08:00:00',
    resolved: false,
  },
  {
    id: 'w012',
    title: 'Danau Rawa Pening — Semarang',
    type: 'water',
    severity: 'low',
    lat: -7.2600,
    lng: 110.4900,
    desc: 'Waduk alami, kapasitas 65 juta m³. Cadangan air karhutla Jawa Tengah.',
    timestamp: '2025-01-22T09:00:00',
    resolved: false,
  },

  /* ════════════════════════════════════════════════════════════
     POSKO DAMKAR BPBD — sebaran nasional
     ════════════════════════════════════════════════════════════ */

  {
    id: 'p001',
    title: 'Posko BPBD Aceh — Banda Aceh',
    type: 'post',
    severity: 'low',
    lat: 5.5483,
    lng: 95.3238,
    desc: 'Markas utama BPBD Aceh. 4 unit Damkar, 60 personel, 1 helikopter siaga.',
    timestamp: '2025-01-03T07:00:00',
    resolved: false,
  },
  {
    id: 'p002',
    title: 'Posko BPBD Riau — Pekanbaru',
    type: 'post',
    severity: 'low',
    lat: 0.5071,
    lng: 101.4478,
    desc: 'Markas komando karhutla Riau. 6 unit Damkar, 80 personel, helipad aktif.',
    timestamp: '2025-01-04T07:00:00',
    resolved: false,
  },
  {
    id: 'p003',
    title: 'Posko BPBD Jambi — Kota Jambi',
    type: 'post',
    severity: 'low',
    lat: -1.6101,
    lng: 103.6131,
    desc: 'Posko Provinsi Jambi. 4 unit, 50 personel, stok busa AFFF dan selang.',
    timestamp: '2025-01-05T07:00:00',
    resolved: false,
  },
  {
    id: 'p004',
    title: 'Posko BPBD Sumsel — Palembang',
    type: 'post',
    severity: 'low',
    lat: -2.9761,
    lng: 104.7754,
    desc: 'Koordinasi lintas OPD Sumsel. 4 unit besar, 60 personel siaga penuh.',
    timestamp: '2025-01-05T07:00:00',
    resolved: false,
  },
  {
    id: 'p005',
    title: 'Posko Manggala Agni — OKI Sumsel',
    type: 'post',
    severity: 'low',
    lat: -3.5200,
    lng: 105.4000,
    desc: 'Regu MPA dan Manggala Agni KLHK. 40 personel, 2 unit, base camp permanen.',
    timestamp: '2025-01-06T07:00:00',
    resolved: false,
  },
  {
    id: 'p006',
    title: 'Posko BPBD Kalbar — Pontianak',
    type: 'post',
    severity: 'low',
    lat: -0.0263,
    lng: 109.3425,
    desc: 'Pusat komando Kalbar. Drone pemantau, water cannon, 70 personel.',
    timestamp: '2025-01-06T07:00:00',
    resolved: false,
  },
  {
    id: 'p007',
    title: 'Posko Damkar BPBD Ketapang',
    type: 'post',
    severity: 'low',
    lat: -1.8365,
    lng: 109.9797,
    desc: '3 unit pemadam, 30 personel. Titik operasi gambut pesisir Ketapang.',
    timestamp: '2025-01-07T07:00:00',
    resolved: false,
  },
  {
    id: 'p008',
    title: 'Posko BPBD Kalteng — Palangkaraya',
    type: 'post',
    severity: 'low',
    lat: -2.2135,
    lng: 113.9108,
    desc: 'Markas Kalteng. 5 helikopter water bombing, 120 personel Manggala Agni.',
    timestamp: '2025-01-07T07:00:00',
    resolved: false,
  },
  {
    id: 'p009',
    title: 'Posko BPBD Kalsel — Banjarmasin',
    type: 'post',
    severity: 'low',
    lat: -3.3186,
    lng: 114.5944,
    desc: '4 unit Damkar, 55 personel. Koordinasi karhutla Meratus dan Loksado.',
    timestamp: '2025-01-08T07:00:00',
    resolved: false,
  },
  {
    id: 'p010',
    title: 'Posko BPBD Kaltim — Samarinda',
    type: 'post',
    severity: 'low',
    lat: -0.5022,
    lng: 117.1536,
    desc: '5 unit Damkar, 65 personel. Siaga area IKN dan pesisir timur Kalimantan.',
    timestamp: '2025-01-08T07:00:00',
    resolved: false,
  },
  {
    id: 'p011',
    title: 'Posko Damkar Magelang — Jateng',
    type: 'post',
    severity: 'low',
    lat: -7.4797,
    lng: 110.2177,
    desc: '2 unit pemadam. Koordinasi karhutla lereng gunung Jawa Tengah.',
    timestamp: '2025-01-09T07:00:00',
    resolved: false,
  },
  {
    id: 'p012',
    title: 'Posko BPBD Jatim — Surabaya',
    type: 'post',
    severity: 'low',
    lat: -7.2504,
    lng: 112.7688,
    desc: '6 unit Damkar, 90 personel. Koordinasi utama karhutla Jawa Timur dan Bromo.',
    timestamp: '2025-01-09T07:00:00',
    resolved: false,
  },
  {
    id: 'p013',
    title: 'Posko BPBD Sulteng — Palu',
    type: 'post',
    severity: 'low',
    lat: -0.8917,
    lng: 119.8707,
    desc: '3 unit Damkar, 40 personel. Operasi karhutla TN Lore Lindu dan sekitar.',
    timestamp: '2025-01-10T07:00:00',
    resolved: false,
  },
  {
    id: 'p014',
    title: 'Posko BPBD NTB — Mataram',
    type: 'post',
    severity: 'low',
    lat: -8.5833,
    lng: 116.1167,
    desc: '3 unit Damkar, 45 personel. Koordinasi karhutla Tambora dan Rinjani.',
    timestamp: '2025-01-10T07:00:00',
    resolved: false,
  },
  {
    id: 'p015',
    title: 'Posko BPBD NTT — Kupang',
    type: 'post',
    severity: 'low',
    lat: -10.1772,
    lng: 123.6070,
    desc: '3 unit Damkar, 40 personel. Siaga karhutla savana NTT musim kering.',
    timestamp: '2025-01-11T07:00:00',
    resolved: false,
  },
  {
    id: 'p016',
    title: 'Posko BPBD Maluku — Ambon',
    type: 'post',
    severity: 'low',
    lat: -3.6954,
    lng: 128.1814,
    desc: '2 unit Damkar, 30 personel. Koordinasi karhutla kepulauan Maluku.',
    timestamp: '2025-01-11T07:00:00',
    resolved: false,
  },
  {
    id: 'p017',
    title: 'Posko BPBD Papua — Jayapura',
    type: 'post',
    severity: 'low',
    lat: -2.5916,
    lng: 140.6690,
    desc: '4 unit Damkar, 50 personel. Markas koordinasi karhutla Wasur dan Papua Selatan.',
    timestamp: '2025-01-12T07:00:00',
    resolved: false,
  },
];

/* =============================================================================
   SECTION 2 — STATE
   ============================================================================= */

/** State aplikasi — satu-satunya sumber kebenaran */
const state = {
  /** Array laporan (diinisialisasi dari localStorage atau data dummy) */
  reports: [],

  /** Koordinat GPS pengguna saat ini */
  userLocation: null,

  /** Radius geofence aktif dalam kilometer */
  geofenceRadius: GEOFENCE_RADIUS_DEFAULT,

  /** Filter aktif untuk daftar laporan */
  activeFilter: 'all',

  /** Filter aktif untuk fasilitas */
  activeFacilityFilter: 'all',

  /** ID laporan yang sedang diedit (null = mode tambah baru) */
  editingReportId: null,

  /** ID laporan yang akan dihapus (untuk modal konfirmasi) */
  pendingDeleteId: null,

  /** Polyline rute aktif di peta */
  activeRouteLayer: null,
};

/* =============================================================================
   SECTION 3 — MAP VARIABLES
   ============================================================================= */

let map           = null;   // Instance Leaflet Map
let userMarker    = null;   // Marker posisi pengguna
let geofenceCircle = null;  // Lingkaran geofence di peta
let markerMap     = {};     // { reportId: LeafletMarker } — peta marker
let tileLayer     = null;   // Layer tile aktif

/* =============================================================================
   SECTION 4 — UTILITY FUNCTIONS
   ============================================================================= */

/**
 * Menghasilkan ID unik sederhana berbasis timestamp + random.
 * @returns {string}
 */
function generateId() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * Format tanggal-waktu ISO ke string lokal Indonesia dengan presisi penuh.
 * Output: "31 Okt 2026, 18:45:12 WIB"
 * @param {string} isoString
 * @returns {string}
 */
function formatDateTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  const formatted = d.toLocaleString('id-ID', {
    day:    '2-digit',
    month:  'short',
    year:   'numeric',
    hour:   '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return formatted + ' WIB';
}

/**
 * Mengambil stempel waktu ISO saat ini.
 * @returns {string}
 */
function nowISO() {
  return new Date().toISOString();
}

/** Versi dataset — naikkan untuk memaksa reset localStorage ke dataset baru */
const DATA_VERSION = '2025-karhutla-v3-nusantara';

/**
 * Memuat laporan dari localStorage (versi cocok); fallback ke dataset 2025.
 * Jika versi berbeda (dataset baru), hapus cache lama otomatis.
 * @returns {Array}
 */
function loadReports() {
  try {
    const storedVersion = localStorage.getItem('ghg_data_version');
    const stored        = localStorage.getItem('ghg_reports');

    // Jika versi berbeda atau tidak ada — pakai dataset baru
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

/**
 * Menyimpan laporan ke localStorage.
 */
function saveReports() {
  try {
    localStorage.setItem('ghg_reports', JSON.stringify(state.reports));
  } catch (e) {
    console.warn('[GHG] Gagal menyimpan ke localStorage:', e);
  }
}

/* =============================================================================
   SECTION 5 — HAVERSINE FORMULA
   Menghitung jarak antara dua koordinat geografis di permukaan bumi.
   ============================================================================= */

/**
 * Menghitung jarak antara dua titik koordinat menggunakan Haversine Formula.
 *
 * Formula:
 *   a = sin²(Δlat/2) + cos(lat1) × cos(lat2) × sin²(Δlng/2)
 *   c = 2 × atan2(√a, √(1−a))
 *   d = R × c
 *
 * @param {number} lat1 - Lintang titik pertama (derajat)
 * @param {number} lng1 - Bujur titik pertama (derajat)
 * @param {number} lat2 - Lintang titik kedua (derajat)
 * @param {number} lng2 - Bujur titik kedua (derajat)
 * @returns {number} Jarak dalam kilometer
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R    = 6371;                               // Radius bumi dalam km
  const dLat = toRad(lat2 - lat1);                 // Selisih lintang dalam radian
  const dLng = toRad(lng2 - lng1);                 // Selisih bujur dalam radian

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;                                    // Hasil dalam km
}

/**
 * Mengkonversi derajat ke radian.
 * @param {number} deg
 * @returns {number}
 */
function toRad(deg) {
  return deg * (Math.PI / 180);
}

/* =============================================================================
   SECTION 6 — MAP INITIALIZATION
   ============================================================================= */

/**
 * Menginisialisasi peta Leaflet dan layer-layer awal.
 */
function initMap() {
  map = L.map('map', {
    center:           MAP_DEFAULT_CENTER,
    zoom:             MAP_DEFAULT_ZOOM,
    zoomControl:      true,
    attributionControl: true,
  });

  // Layer tile awal: OpenStreetMap (mode Jalan)
  tileLayer = L.tileLayer(TILE_STREET, {
    attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(map);

  // Event: klik peta mengisi form koordinat
  map.on('click', onMapClick);
}

/**
 * Handler klik di atas peta — mengisi lat/lng ke form laporan.
 * @param {L.LeafletMouseEvent} e
 */
function onMapClick(e) {
  const { lat, lng } = e.latlng;
  setFormCoords(lat, lng);
  showToast(`Koordinat dipilih: ${lat.toFixed(5)}, ${lng.toFixed(5)}`, 'info');
}

/* =============================================================================
   SECTION 7 — MARKER MANAGEMENT
   ============================================================================= */

/**
 * Ikon marker kustom berbasis emoji + div HTML.
 * @param {string} type  - 'hotspot' | 'water' | 'post' | 'user'
 * @param {string} severity - 'low' | 'medium' | 'high' | 'critical'
 * @param {boolean} resolved
 * @returns {L.DivIcon}
 */
function createMarkerIcon(type, severity = 'medium', resolved = false) {
  /**
   * Sistem ikon multi-tier:
   * - Hotspot critical → ungu terang (marker-critical) ukuran besar
   * - Hotspot high     → merah terang (marker-hotspot-high)
   * - Hotspot medium   → merah-oranye (marker-hotspot)
   * - Hotspot resolved → hijau redup (marker-resolved)
   * - Water            → biru terang (marker-water)
   * - Post             → oranye terang (marker-post)
   * - User             → hijau army (marker-user)
   */
  const ICONS = {
    hotspot: resolved ? '✅' : (severity === 'critical' ? '🔥' : severity === 'high' ? '🔥' : '🔥'),
    water:   '💧',
    post:    '🏠',
    user:    '📍',
  };

  let cssClass;
  if (type === 'hotspot') {
    if (resolved)               cssClass = 'marker-resolved';
    else if (severity === 'critical') cssClass = 'marker-critical';
    else if (severity === 'high')     cssClass = 'marker-hotspot-high';
    else                              cssClass = 'marker-hotspot';
  } else if (type === 'water') {
    cssClass = 'marker-water';
  } else if (type === 'post') {
    cssClass = 'marker-post';
  } else {
    cssClass = 'marker-user';
  }

  const emoji = ICONS[type] || '📌';
  // Ukuran lebih besar untuk critical/high agar kontras di zoom-out
  const size  = (type === 'hotspot' && severity === 'critical') ? 40
              : (type === 'hotspot' && severity === 'high')     ? 36
              : (type === 'user')                               ? 36
              : 30;

  return L.divIcon({
    className: '',
    html: `<div class="custom-marker ${cssClass}" style="width:${size}px;height:${size}px" title="${type}">${emoji}</div>`,
    iconSize:   [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor:[0, -(size / 2) - 4],
  });
}

/**
 * Membuat konten HTML popup Leaflet untuk sebuah laporan.
 * @param {Object} report
 * @returns {string} HTML string
 */
function buildPopupHTML(report) {
  const typeIcon  = { hotspot: '🔥', water: '💧', post: '🏠' }[report.type] || '📌';
  const typePill  = `<span class="popup-type-pill popup-type-${report.type}">${typeIcon} ${typeLabel(report.type)}</span>`;

  const sevBadge  = report.resolved
    ? `<span class="badge badge-resolved">✅ Selesai</span>`
    : `<span class="badge badge-${report.severity}">${severityIcon(report.severity)} ${severityLabel(report.severity)}</span>`;

  return `
    <div class="popup-inner">
      <div class="popup-header-strip popup-strip-${report.type}${report.resolved ? ' popup-strip-resolved' : ''}"></div>
      <div style="padding:0.75rem 0.875rem 0.875rem">
        <p class="popup-title">${escapeHTML(report.title)}</p>
        <div class="popup-badges">
          ${typePill}
          ${sevBadge}
        </div>
        ${report.desc ? `<p class="popup-desc">${escapeHTML(report.desc)}</p>` : ''}
        <div class="popup-footer">
          <span class="popup-coords">📍 ${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}</span>
          <span class="popup-time">🕐 ${formatDateTime(report.timestamp)}</span>
        </div>
      </div>
    </div>`;
}

/**
 * Menambahkan atau memperbarui marker laporan di peta.
 * @param {Object} report
 */
function upsertMarker(report) {
  // Hapus marker lama jika ada
  if (markerMap[report.id]) {
    markerMap[report.id].remove();
    delete markerMap[report.id];
  }

  const icon   = createMarkerIcon(report.type, report.severity, report.resolved);
  const marker = L.marker([report.lat, report.lng], { icon })
    .addTo(map)
    .bindPopup(buildPopupHTML(report), { maxWidth: 280 });

  markerMap[report.id] = marker;
}

/**
 * Menghapus marker dari peta berdasarkan ID laporan.
 * @param {string} reportId
 */
function removeMarker(reportId) {
  if (markerMap[reportId]) {
    markerMap[reportId].remove();
    delete markerMap[reportId];
  }
}

/**
 * Menggambar ulang semua marker berdasarkan data state.reports.
 */
function renderAllMarkers() {
  // Hapus semua marker laporan yang ada
  Object.keys(markerMap).forEach(id => {
    if (id !== 'user') removeMarker(id);
  });
  // Tambahkan ulang
  state.reports.forEach(r => upsertMarker(r));
}

/* =============================================================================
   SECTION 8 — USER LOCATION & GPS TRACKING
   ============================================================================= */

/**
 * Meminta izin & mulai melacak GPS pengguna secara real-time.
 */
function startGPSTracking() {
  if (!('geolocation' in navigator)) {
    setGPSStatus('unavailable');
    showToast('Browser tidak mendukung Geolocation.', 'error');
    return;
  }

  setGPSStatus('locating');

  navigator.geolocation.watchPosition(
    onGPSSuccess,
    onGPSError,
    {
      enableHighAccuracy: true,
      maximumAge:         10000,  // Cache posisi maks 10 detik
      timeout:            15000,  // Timeout 15 detik
    }
  );
}

/**
 * Callback sukses GPS — memperbarui marker & state.
 * @param {GeolocationPosition} position
 */
function onGPSSuccess(position) {
  const { latitude: lat, longitude: lng, accuracy } = position.coords;

  state.userLocation = { lat, lng, accuracy };

  // Perbarui tampilan koordinat (stempel waktu presisi: Tgl Bln Thn, HH:MM:SS WIB)
  document.getElementById('coord-lat').textContent  = lat.toFixed(6);
  document.getElementById('coord-lng').textContent  = lng.toFixed(6);
  document.getElementById('coord-acc').textContent  = `±${Math.round(accuracy)} m`;
  document.getElementById('coord-time').textContent = formatDateTime(new Date().toISOString());

  setGPSStatus('active');
  updateUserMarkerOnMap(lat, lng, accuracy);

  // Perbarui geofence & fasilitas terdekat
  runGeofenceCheck();
  renderFacilityList();
}

/**
 * Callback error GPS.
 * @param {GeolocationPositionError} err
 */
function onGPSError(err) {
  const messages = {
    1: 'Izin lokasi ditolak oleh pengguna.',
    2: 'Posisi tidak tersedia.',
    3: 'Permintaan lokasi habis waktu.',
  };
  setGPSStatus('error');
  showToast(messages[err.code] || 'Error GPS tidak diketahui.', 'error');
}

/**
 * Memperbarui marker posisi pengguna di peta.
 * @param {number} lat
 * @param {number} lng
 * @param {number} accuracy - Akurasi dalam meter
 */
function updateUserMarkerOnMap(lat, lng, accuracy) {
  // Marker posisi pengguna
  if (!userMarker) {
    userMarker = L.marker([lat, lng], { icon: createMarkerIcon('user'), zIndexOffset: 1000 })
      .addTo(map)
      .bindPopup('<div class="popup-inner"><p class="popup-title">📍 Posisi Anda</p></div>');
    // Panah kamera ke lokasi pengguna saat pertama kali
    map.setView([lat, lng], MAP_DEFAULT_ZOOM);
  } else {
    userMarker.setLatLng([lat, lng]);
  }

  // Lingkaran geofence
  if (geofenceCircle) {
    geofenceCircle.setLatLng([lat, lng]);
    geofenceCircle.setRadius(state.geofenceRadius * 1000); // km → meter
  } else {
    geofenceCircle = L.circle([lat, lng], {
      radius:      state.geofenceRadius * 1000,
      color:       '#4a6226',
      fillColor:   '#7d9b4c',
      fillOpacity: 0.08,
      weight:      2,
      dashArray:   '6,4',
    }).addTo(map);
  }
}

/**
 * Memperbarui visual indikator status GPS di header.
 * @param {'locating'|'active'|'error'|'unavailable'} status
 */
function setGPSStatus(status) {
  const dot    = document.getElementById('gps-dot');
  const pulse  = document.getElementById('gps-pulse');
  const label  = document.getElementById('gps-label');

  const config = {
    locating:    { color: 'bg-yellow-400', label: 'Mendeteksi GPS...' },
    active:      { color: 'bg-green-400',  label: 'GPS Aktif' },
    error:       { color: 'bg-red-500',    label: 'GPS Error' },
    unavailable: { color: 'bg-gray-400',   label: 'GPS Tidak Tersedia' },
  };

  const cfg = config[status] || config.locating;

  // Reset classes
  dot.className   = `relative inline-flex rounded-full h-2.5 w-2.5 ${cfg.color}`;
  pulse.className = `animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${cfg.color}`;
  label.textContent = cfg.label;
}

/* =============================================================================
   SECTION 9 — GEOFENCE EARLY WARNING
   Menghitung jarak pengguna ke setiap hotspot aktif dan memicu peringatan
   jika ada yang masuk dalam radius bahaya yang dikonfigurasi.
   ============================================================================= */

/**
 * Menjalankan pemeriksaan geofence — dipanggil setiap kali lokasi diperbarui
 * atau radius diubah.
 */
function runGeofenceCheck() {
  if (!state.userLocation) return;

  const { lat, lng } = state.userLocation;

  // Hanya periksa hotspot yang BELUM selesai
  const activeHotspots = state.reports.filter(r => r.type === 'hotspot' && !r.resolved);
  if (activeHotspots.length === 0) {
    setGeofenceStatus('safe', null, null);
    return;
  }

  // Hitung jarak ke setiap hotspot menggunakan Haversine
  const distances = activeHotspots.map(r => ({
    report: r,
    // Haversine: jarak dalam km antara posisi pengguna dan titik hotspot
    distance: haversineDistance(lat, lng, r.lat, r.lng),
  }));

  // Urutkan dari yang terdekat
  distances.sort((a, b) => a.distance - b.distance);
  const nearest = distances[0];

  /**
   * Logika geofence bertingkat:
   * - Bahaya (danger)  : jarak < radius
   * - Peringatan (warn): jarak < radius × 1.5
   * - Aman (safe)      : jarak ≥ radius × 1.5
   */
  const radius      = state.geofenceRadius;
  const dist        = nearest.distance;

  if (dist < radius) {
    setGeofenceStatus('danger', nearest.report, dist);
    showAlertBanner(`⚠️ BAHAYA! ${nearest.report.title} hanya ${dist.toFixed(2)} km dari lokasi Anda!`, 'danger');
    updateAlertBadge(distances.filter(d => d.distance < radius).length);
  } else if (dist < radius * 1.5) {
    setGeofenceStatus('warning', nearest.report, dist);
    showAlertBanner(`⚠️ Waspada: ${nearest.report.title} terdeteksi ${dist.toFixed(2)} km dari Anda.`, 'warning');
    updateAlertBadge(1);
  } else {
    setGeofenceStatus('safe', nearest.report, dist);
    hideAlertBanner();
    updateAlertBadge(0);
  }
}

/**
 * Memperbarui tampilan kotak status geofence.
 * @param {'safe'|'warning'|'danger'} status
 * @param {Object|null} nearestReport
 * @param {number|null} distance - km
 */
function setGeofenceStatus(status, nearestReport, distance) {
  const box       = document.getElementById('geofence-status-box');
  const iconText  = document.getElementById('geofence-icon-text');
  const statusTxt = document.getElementById('geofence-status-text');
  const nearTxt   = document.getElementById('geofence-nearest-text');

  const config = {
    safe:    { cls: 'geofence-safe',    icon: '✅', label: 'Aman — Tidak Ada Ancaman' },
    warning: { cls: 'geofence-warning', icon: '⚠️', label: 'Waspada — Hotspot Mendekat' },
    danger:  { cls: 'geofence-danger',  icon: '🚨', label: 'BAHAYA — Dalam Radius Ancaman!' },
  };

  const cfg = config[status];
  box.className  = `${cfg.cls} rounded-lg p-3 text-center transition-all`;
  iconText.textContent  = cfg.icon;
  statusTxt.textContent = cfg.label;

  if (nearestReport && distance !== null) {
    nearTxt.textContent = `Terdekat: ${nearestReport.title} — ${distance.toFixed(2)} km`;
  } else {
    nearTxt.textContent = 'Hotspot terdekat: —';
  }
}

/**
 * Menampilkan banner peringatan di bagian atas halaman.
 * @param {string} message
 * @param {'warning'|'danger'} level
 */
function showAlertBanner(message, level) {
  const banner = document.getElementById('alert-banner');
  document.getElementById('alert-message').textContent = message;
  banner.classList.remove('hidden', 'warning-orange');
  if (level === 'warning') banner.classList.add('warning-orange');
}

/**
 * Menyembunyikan banner peringatan.
 */
function hideAlertBanner() {
  document.getElementById('alert-banner').classList.add('hidden');
}

/**
 * Memperbarui angka badge di ikon lonceng.
 * @param {number} count
 */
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
   SECTION 10 — NEAREST FACILITY FINDER
   Menggunakan Haversine Formula untuk mengurutkan fasilitas berdasarkan jarak.
   ============================================================================= */

/**
 * Merender daftar fasilitas terdekat (air + posko) yang diurutkan berdasarkan
 * jarak dari posisi pengguna menggunakan Haversine Formula.
 */
function renderFacilityList() {
  const list = document.getElementById('facility-list');
  const filter = state.activeFacilityFilter;

  if (!state.userLocation) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-4">Aktifkan GPS untuk melihat fasilitas terdekat</li>`;
    return;
  }

  const { lat, lng } = state.userLocation;

  // Filter berdasarkan tipe: semua / air / posko
  const facilities = state.reports
    .filter(r => !r.resolved)
    .filter(r => {
      if (filter === 'water') return r.type === 'water';
      if (filter === 'post')  return r.type === 'post';
      return r.type === 'water' || r.type === 'post'; // 'all'
    });

  if (facilities.length === 0) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-4">Tidak ada fasilitas ditemukan.</li>`;
    return;
  }

  // Hitung jarak dengan Haversine, lalu urutkan dari terdekat
  const sorted = facilities
    .map(r => ({
      report: r,
      distance: haversineDistance(lat, lng, r.lat, r.lng),
    }))
    .sort((a, b) => a.distance - b.distance);

  list.innerHTML = sorted
    .map(({ report, distance }) => buildFacilityItemHTML(report, distance))
    .join('');

  // Pasang event listener tombol rute
  list.querySelectorAll('[data-route-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const report = state.reports.find(r => r.id === btn.dataset.routeId);
      if (report) drawRouteLine(report);
    });
  });
}

/**
 * Membangun HTML item fasilitas terdekat.
 * @param {Object} report
 * @param {number} distance - km
 * @returns {string}
 */
function buildFacilityItemHTML(report, distance) {
  const icon      = report.type === 'water' ? '💧' : '🏠';
  const distLabel = distance < 1
    ? `${Math.round(distance * 1000)} m`
    : `${distance.toFixed(2)} km`;

  return `
    <li class="facility-item" data-report-id="${report.id}">
      <span style="font-size:1.2rem">${icon}</span>
      <div class="facility-item-info">
        <p class="facility-item-name">${escapeHTML(report.title)}</p>
        <p class="facility-item-dist">📏 ${distLabel} (Haversine)</p>
      </div>
      <button class="route-btn" data-route-id="${report.id}"
              title="Tampilkan rute jalan nyata ke ${escapeHTML(report.title)}">
        🗺️ Rute
      </button>
    </li>`;
}

/**
 * OSRM Real-Road Routing
 * ─────────────────────────────────────────────────────────────────────────────
 * Menggambar rute jalan nyata dari posisi pengguna ke fasilitas tujuan dengan
 * memanggil OSRM Public API (https://router.project-osrm.org).
 *
 * Alur kerja:
 *  1. Kirim request ke OSRM /route/v1/driving dengan koordinat asal & tujuan.
 *  2. OSRM mengembalikan geometry berencoded Polyline6 (precision=6).
 *  3. Decode geometry → array [lat, lng] menggunakan decodePolyline6().
 *  4. Gambar L.polyline mengikuti titik-titik jalan asli.
 *  5. Tampilkan panel info rute (jarak jalan asli + estimasi waktu tempuh).
 *
 * Fallback: jika OSRM gagal (offline / timeout), gambar garis lurus Haversine
 * dan beri notifikasi.
 *
 * @param {Object} report - Laporan fasilitas tujuan
 */
async function drawRouteLine(report) {
  if (!state.userLocation) {
    showToast('Aktifkan GPS terlebih dahulu.', 'warning');
    return;
  }

  // Hapus rute sebelumnya dari peta
  clearActiveRoute();

  const { lat: oLat, lng: oLng } = state.userLocation;
  const dLat = report.lat;
  const dLng = report.lng;

  // Tampilkan indikator loading di tombol rute yang diklik
  const routeBtn = document.querySelector(`[data-route-id="${report.id}"]`);
  if (routeBtn) {
    routeBtn.textContent   = '⏳';
    routeBtn.disabled      = true;
  }

  /**
   * Endpoint OSRM public — format koordinat: lng,lat (longitude dulu!)
   * overview=full  → kirim seluruh titik geometri (bukan simplified)
   * geometries=polyline6 → gunakan encoding Polyline precision=6
   * steps=false    → cukup geometri, tidak perlu instruksi belok per segmen
   */
  const osrmURL =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${oLng},${oLat};${dLng},${dLat}` +
    `?overview=full&geometries=polyline6&steps=false`;

  try {
    const response = await fetch(osrmURL, { signal: AbortSignal.timeout(10000) });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();

    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      throw new Error('OSRM: tidak ada rute ditemukan.');
    }

    const route    = data.routes[0];
    const distM    = route.distance;               // meter
    const durasiS  = route.duration;              // detik
    const geometry = route.geometry;              // encoded Polyline6 string

    /**
     * Decode Polyline6 (Google Encoded Polyline Algorithm, precision=6)
     * Setiap koordinat dikodekan sebagai delta integer × 1e-6.
     */
    const latlngs = decodePolyline6(geometry);

    // ── Gambar polyline rute jalan nyata ──────────────────────────────────
    const routePolyline = L.polyline(latlngs, {
      color:   '#3a4e1e',   // Hijau army gelap
      weight:  5,
      opacity: 0.88,
      lineJoin: 'round',
      lineCap:  'round',
    }).addTo(map);

    // ── Garis luar (outline) agar terlihat jelas di semua tile ──────────
    const routeOutline = L.polyline(latlngs, {
      color:   '#ffffff',
      weight:  8,
      opacity: 0.35,
      lineJoin: 'round',
      lineCap:  'round',
    }).addTo(map);

    // Pastikan outline di bawah polyline utama
    routeOutline.bringToBack();

    // ── Label info rute (floating panel di peta) ─────────────────────────
    const distLabel = formatRouteDist(distM);
    const timeLabel = formatRouteDuration(durasiS);

    // Titik tengah polyline untuk menempatkan label
    const midIdx  = Math.floor(latlngs.length / 2);
    const midLL   = latlngs[midIdx] || [(oLat + dLat) / 2, (oLng + dLng) / 2];

    const infoMarker = L.marker(midLL, {
      icon: L.divIcon({
        className: '',
        html: `
          <div class="route-info-panel">
            <div class="route-info-dist">🛣️ ${distLabel}</div>
            <div class="route-info-time">⏱️ ${timeLabel}</div>
          </div>`,
        iconAnchor: [64, 14],
      }),
      interactive: false,
      zIndexOffset: 500,
    }).addTo(map);

    // ── Simpan semua layer sebagai grup ───────────────────────────────────
    state.activeRouteLayer = L.layerGroup([routeOutline, routePolyline, infoMarker]);
    state.activeRouteLayer.addTo(map);

    // ── Sesuaikan viewport peta ke batas rute ─────────────────────────────
    map.fitBounds(routePolyline.getBounds(), { padding: [50, 50] });

    // ── Buka popup marker tujuan ──────────────────────────────────────────
    markerMap[report.id]?.openPopup();

    showToast(`✅ Rute ke ${report.title} — ${distLabel} (${timeLabel})`, 'success');
    setRouteButtonVisible(true);

  } catch (err) {
    console.warn('[GHG] OSRM routing gagal, fallback ke garis lurus:', err.message);

    // ── FALLBACK: garis lurus Haversine ──────────────────────────────────
    const hDist      = haversineDistance(oLat, oLng, dLat, dLng);
    const distLabel  = hDist < 1 ? `${Math.round(hDist * 1000)} m` : `${hDist.toFixed(2)} km`;
    const midLat     = (oLat + dLat) / 2;
    const midLng     = (oLng + dLng) / 2;

    const fallbackLine = L.polyline(
      [[oLat, oLng], [dLat, dLng]],
      { color: '#f97316', weight: 4, dashArray: '10,6', opacity: 0.8 }
    ).addTo(map);

    const fallbackLabel = L.marker([midLat, midLng], {
      icon: L.divIcon({
        className: '',
        html: `<div class="route-info-panel route-info-fallback">
                 <div class="route-info-dist">📏 ${distLabel} (garis lurus)</div>
                 <div class="route-info-time">⚠️ Routing offline</div>
               </div>`,
        iconAnchor: [72, 14],
      }),
      interactive: false,
    }).addTo(map);

    state.activeRouteLayer = L.layerGroup([fallbackLine, fallbackLabel]);
    state.activeRouteLayer.addTo(map);

    map.fitBounds(
      L.latLngBounds([oLat, oLng], [dLat, dLng]),
      { padding: [40, 40] }
    );
    markerMap[report.id]?.openPopup();
    showToast(`Rute offline — ${distLabel} (garis lurus). Cek koneksi internet.`, 'warning');
    setRouteButtonVisible(true);
  } finally {
    // Kembalikan tombol rute ke kondisi normal
    if (routeBtn) {
      routeBtn.textContent = '🗺️ Rute';
      routeBtn.disabled    = false;
    }
  }
}

/**
 * Menghapus layer rute aktif dari peta.
 */
function clearActiveRoute() {
  if (state.activeRouteLayer) {
    state.activeRouteLayer.remove();
    state.activeRouteLayer = null;
  }
}

/**
 * Decode Google Encoded Polyline Algorithm (precision = 6 → OSRM polyline6).
 *
 * Algoritma:
 *  - Baca karakter ASCII satu per satu.
 *  - Setiap karakter dikurangi 63, kemudian proses bit-shifts untuk
 *    merekonstruksi nilai integer bertanda (two's complement).
 *  - Setiap dua integer berurutan = delta latitude & delta longitude × 1e-6.
 *
 * @param {string} encoded - String geometri terenkode dari OSRM (polyline6)
 * @returns {Array<[number, number]>} Array pasangan [lat, lng]
 */
function decodePolyline6(encoded) {
  const latlngs = [];
  let index = 0;
  let lat   = 0;
  let lng   = 0;
  const PRECISION = 1e6;  // polyline6 pakai presisi 10^-6 (bukan 10^-5 standar)

  while (index < encoded.length) {
    // ── Decode satu komponen (lat atau lng) ──────────────────────────────
    let result = 0;
    let shift  = 0;
    let byte;

    do {
      byte    = encoded.charCodeAt(index++) - 63;  // kurangi 63 (ASCII offset)
      result |= (byte & 0x1f) << shift;             // ambil 5 bit bawah, geser
      shift  += 5;
    } while (byte >= 0x20);                          // bit-6 = 1 artinya ada lanjutan

    // Bila LSB = 1, nilai negatif (zigzag decode)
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

/**
 * Format jarak dari meter ke string tampilan.
 * @param {number} meters
 * @returns {string}
 */
function formatRouteDist(meters) {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Format durasi dari detik ke string tampilan (menit / jam menit).
 * @param {number} seconds
 * @returns {string}
 */
function formatRouteDuration(seconds) {
  const totalMin = Math.round(seconds / 60);
  if (totalMin < 60) return `${totalMin} menit`;
  const jam  = Math.floor(totalMin / 60);
  const mnt  = totalMin % 60;
  return mnt > 0 ? `${jam} jam ${mnt} menit` : `${jam} jam`;
}

/* =============================================================================
   SECTION 11 — REPORT CRUD
   ============================================================================= */

/**
 * Menambah laporan baru ke state dan peta.
 * @param {Object} reportData - Data laporan tanpa id & timestamp
 */
function addReport(reportData) {
  const report = {
    id:        generateId(),
    timestamp: nowISO(),
    resolved:  false,
    ...reportData,
  };
  state.reports.unshift(report); // Tambah di depan (terbaru lebih dulu)
  saveReports();
  upsertMarker(report);
  renderReportList();
  renderFacilityList();
  updateStats();
  runGeofenceCheck();
  showToast(`Laporan "${report.title}" berhasil ditambahkan.`, 'success');
}

/**
 * Memperbarui laporan yang ada di state dan peta.
 * @param {string} id
 * @param {Object} updates - Properti yang diubah
 */
function updateReport(id, updates) {
  const idx = state.reports.findIndex(r => r.id === id);
  if (idx === -1) return;

  state.reports[idx] = { ...state.reports[idx], ...updates };
  saveReports();
  upsertMarker(state.reports[idx]);
  renderReportList();
  renderFacilityList();
  updateStats();
  runGeofenceCheck();
  showToast(`Laporan berhasil diperbarui.`, 'success');
}

/**
 * Menghapus laporan dari state dan peta.
 * @param {string} id
 */
function deleteReport(id) {
  const report = state.reports.find(r => r.id === id);
  state.reports = state.reports.filter(r => r.id !== id);
  saveReports();
  removeMarker(id);
  renderReportList();
  renderFacilityList();
  updateStats();
  runGeofenceCheck();
  showToast(`Laporan "${report?.title || ''}" dihapus.`, 'info');
}

/**
 * Menandai laporan sebagai selesai/resolved.
 * @param {string} id
 */
function resolveReport(id) {
  updateReport(id, { resolved: true });
  showToast('Laporan ditandai selesai ✅', 'success');
}

/* =============================================================================
   SECTION 12 — REPORT LIST RENDERING
   ============================================================================= */

/**
 * Merender daftar laporan sesuai filter aktif.
 */
function renderReportList() {
  const list   = document.getElementById('report-list');
  const filter = state.activeFilter;

  // Terapkan filter
  const filtered = state.reports.filter(r => {
    if (filter === 'all')      return true;
    if (filter === 'resolved') return r.resolved;
    return r.type === filter && !r.resolved;
  });

  if (filtered.length === 0) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-6">Tidak ada laporan untuk filter ini.</li>`;
    return;
  }

  list.innerHTML = filtered.map(r => buildReportItemHTML(r)).join('');

  // Pasang event listeners CRUD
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

/**
 * Membangun HTML item laporan dalam daftar.
 * @param {Object} report
 * @returns {string}
 */
function buildReportItemHTML(report) {
  const icon           = { hotspot: '🔥', water: '💧', post: '🏠' }[report.type] || '📌';
  const typeBadgeCls   = `report-type-badge report-type-${report.type}`;
  const sevBadgeCls    = report.resolved ? 'badge-resolved' : `badge-${report.severity}`;
  const sevBadgeTxt    = report.resolved
    ? '✅ Selesai'
    : `${severityIcon(report.severity)} ${severityLabel(report.severity)}`;
  const resolvedOpacity = report.resolved ? 'opacity-60' : '';

  return `
    <li class="report-item ${resolvedOpacity}">
      <span class="report-item-icon">${icon}</span>
      <div class="report-item-body">
        <p class="report-item-title" data-focus-id="${report.id}" style="cursor:pointer" title="Fokus ke peta">
          ${escapeHTML(report.title)}
        </p>
        <div class="report-item-meta">
          <span class="${typeBadgeCls}">${typeLabel(report.type)}</span>
          <span class="badge ${sevBadgeCls}">${sevBadgeTxt}</span>
        </div>
        <div class="report-item-meta" style="margin-top:2px">
          <span>🕐 ${formatDateTime(report.timestamp)}</span>
          <span>📍 ${report.lat.toFixed(4)}, ${report.lng.toFixed(4)}</span>
        </div>
      </div>
      <div class="report-item-actions">
        ${!report.resolved ? `
          <button class="action-btn btn-edit" data-edit-id="${report.id}" title="Edit laporan">
            ✏️
          </button>
          <button class="action-btn btn-resolve" data-resolve-id="${report.id}" title="Tandai selesai">
            ✅
          </button>
        ` : ''}
        <button class="action-btn btn-delete" data-delete-id="${report.id}" title="Hapus laporan">
          🗑️
        </button>
      </div>
    </li>`;
}

/**
 * Memfokuskan peta ke koordinat laporan dan membuka popupnya.
 * @param {string} reportId
 */
function focusReportOnMap(reportId) {
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;
  map.setView([report.lat, report.lng], 15, { animate: true });
  markerMap[reportId]?.openPopup();
}

/* =============================================================================
   SECTION 13 — REPORT FORM (Create / Edit)
   ============================================================================= */

/**
 * Membuka form dalam mode edit untuk laporan yang ada.
 * @param {string} reportId
 */
function openEditForm(reportId) {
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  // Pindah ke tab form
  switchPanel('report');

  // Isi field form
  document.getElementById('edit-report-id').value = report.id;
  document.getElementById('input-title').value    = report.title;
  document.getElementById('input-type').value     = report.type;
  document.getElementById('input-severity').value = report.severity;
  document.getElementById('input-lat').value      = report.lat;
  document.getElementById('input-lng').value      = report.lng;
  document.getElementById('input-desc').value     = report.desc || '';
  document.getElementById('form-timestamp').textContent = formatDateTime(report.timestamp);
  document.getElementById('btn-submit-label').textContent = 'Simpan Perubahan';

  state.editingReportId = reportId;

  // Scroll ke form
  document.getElementById('report-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Mengisi field lat/lng pada form dari koordinat yang diberikan.
 * @param {number} lat
 * @param {number} lng
 */
function setFormCoords(lat, lng) {
  document.getElementById('input-lat').value = lat.toFixed(6);
  document.getElementById('input-lng').value = lng.toFixed(6);
  document.getElementById('form-timestamp').textContent = formatDateTime(nowISO());
}

/**
 * Mereset form ke kondisi awal (mode tambah).
 */
function resetForm() {
  document.getElementById('report-form').reset();
  document.getElementById('edit-report-id').value = '';
  document.getElementById('btn-submit-label').textContent = 'Kirim Laporan';
  document.getElementById('form-timestamp').textContent = '—';
  state.editingReportId = null;

  // Hapus kelas error
  document.querySelectorAll('.form-input.error').forEach(el => el.classList.remove('error'));
}

/**
 * Handler submit form laporan (Create & Update).
 * @param {Event} e
 */
function onFormSubmit(e) {
  e.preventDefault();

  const title    = document.getElementById('input-title').value.trim();
  const type     = document.getElementById('input-type').value;
  const severity = document.getElementById('input-severity').value;
  const lat      = parseFloat(document.getElementById('input-lat').value);
  const lng      = parseFloat(document.getElementById('input-lng').value);
  const desc     = document.getElementById('input-desc').value.trim();
  const editId   = document.getElementById('edit-report-id').value;

  // Validasi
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
    showToast('Harap lengkapi semua kolom yang wajib diisi.', 'error');
    return;
  }

  const reportData = { title, type, severity, lat, lng, desc };

  if (editId) {
    // Mode EDIT
    updateReport(editId, reportData);
  } else {
    // Mode TAMBAH BARU
    addReport(reportData);
  }

  resetForm();
  // Beralih ke tab daftar laporan setelah submit
  switchPanel('list');
}

/* =============================================================================
   SECTION 14 — STATISTICS
   ============================================================================= */

/**
 * Memperbarui statistik pada panel Stats.
 */
function updateStats() {
  const counts = { hotspot: 0, water: 0, post: 0, resolved: 0 };
  const severityCounts = { low: 0, medium: 0, high: 0, critical: 0 };

  state.reports.forEach(r => {
    if (r.resolved) {
      counts.resolved++;
    } else {
      counts[r.type] = (counts[r.type] || 0) + 1;
    }
    severityCounts[r.severity] = (severityCounts[r.severity] || 0) + 1;
  });

  document.getElementById('stat-hotspot').textContent  = counts.hotspot;
  document.getElementById('stat-water').textContent    = counts.water;
  document.getElementById('stat-post').textContent     = counts.post;
  document.getElementById('stat-resolved').textContent = counts.resolved;

  renderSeverityBars(severityCounts);
}

/**
 * Merender bar chart keparahan sederhana (SVG-free, pure CSS width).
 * @param {Object} counts - { low, medium, high, critical }
 */
function renderSeverityBars(counts) {
  const container = document.getElementById('severity-bars');
  const total     = Object.values(counts).reduce((s, v) => s + v, 0) || 1;

  const config = [
    { key: 'critical', label: 'Kritis',  color: 'bg-purple-500' },
    { key: 'high',     label: 'Tinggi',  color: 'bg-red-500' },
    { key: 'medium',   label: 'Sedang',  color: 'bg-orange-400' },
    { key: 'low',      label: 'Rendah',  color: 'bg-yellow-400' },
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
   SECTION 15 — UI PANEL & TAB SWITCHING
   ============================================================================= */

/**
 * Beralih antar panel (report / list / stats).
 * @param {'report'|'list'|'stats'} panelId
 */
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

/* =============================================================================
   SECTION 16 — TOAST NOTIFICATION SYSTEM
   ============================================================================= */

/**
 * Menampilkan notifikasi toast.
 * @param {string} message
 * @param {'success'|'error'|'info'|'warning'} type
 * @param {number} duration - ms (default 3500)
 */
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');

  const iconMap = {
    success: '✅',
    error:   '❌',
    info:    'ℹ️',
    warning: '⚠️',
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${iconMap[type] || 'ℹ️'}</span><span>${escapeHTML(message)}</span>`;
  toast.setAttribute('role', 'status');

  container.appendChild(toast);

  // Auto-remove setelah durasi
  const remove = () => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  };

  setTimeout(remove, duration);
  toast.addEventListener('click', remove);
}

/* =============================================================================
   SECTION 17 — DELETE MODAL
   ============================================================================= */

/**
 * Membuka modal konfirmasi hapus.
 * @param {string} reportId
 */
function openDeleteModal(reportId) {
  const report = state.reports.find(r => r.id === reportId);
  if (!report) return;

  state.pendingDeleteId = reportId;
  document.getElementById('modal-report-name').textContent = report.title;
  document.getElementById('modal-delete').classList.remove('hidden');
}

/** Menutup modal konfirmasi hapus. */
function closeDeleteModal() {
  state.pendingDeleteId = null;
  document.getElementById('modal-delete').classList.add('hidden');
}

/* =============================================================================
   SECTION 18 — MAP LAYER SWITCH
   ============================================================================= */

/**
 * Mengganti tile layer peta antara mode Jalan dan Satelit.
 * @param {'street'|'satellite'} mode
 */
function switchMapLayer(mode) {
  if (!map) return;

  tileLayer.remove();

  if (mode === 'satellite') {
    tileLayer = L.tileLayer(TILE_SATELLITE, {
      attribution: 'Tiles © Esri — Esri, DeLorme, NAVTEQ',
      maxZoom: 19,
    }).addTo(map);
  } else {
    tileLayer = L.tileLayer(TILE_STREET, {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
  }

  document.getElementById('btn-layer-street').classList.toggle('active',    mode === 'street');
  document.getElementById('btn-layer-satellite').classList.toggle('active', mode === 'satellite');
}

/* =============================================================================
   SECTION 19 — HELPER FUNCTIONS
   ============================================================================= */

/**
 * Mengescape karakter HTML untuk mencegah XSS.
 * @param {string} str
 * @returns {string}
 */
function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

/**
 * Label tampilan untuk tipe laporan.
 * @param {string} type
 * @returns {string}
 */
function typeLabel(type) {
  return { hotspot: 'Titik Api', water: 'Sumber Air', post: 'Posko Pemadam' }[type] || type;
}

/**
 * Label tampilan untuk tingkat keparahan.
 * @param {string} severity
 * @returns {string}
 */
function severityLabel(severity) {
  return { low: 'Rendah', medium: 'Sedang', high: 'Tinggi', critical: 'Kritis' }[severity] || severity;
}

/**
 * Ikon emoji untuk tingkat keparahan — digunakan di popup dan daftar laporan.
 * @param {string} severity
 * @returns {string}
 */
function severityIcon(severity) {
  return { low: '🟡', medium: '🟠', high: '🔴', critical: '⚠️' }[severity] || '⚪';
}

/* =============================================================================
   SECTION 20 — EVENT LISTENERS & BOOTSTRAP
   ============================================================================= */

/**
 * Inisialisasi utama — dipanggil setelah DOM siap.
 */
function init() {
  // 1. Muat data laporan
  state.reports = loadReports();

  // 2. Inisialisasi peta
  initMap();

  // 3. Render semua marker awal
  renderAllMarkers();

  // 4. Render daftar & statistik awal
  renderReportList();
  updateStats();

  // 5. Mulai GPS tracking
  startGPSTracking();

  // ---- EVENT LISTENERS ----

  // Tombol perbarui lokasi
  document.getElementById('btn-locate-me').addEventListener('click', () => {
    setGPSStatus('locating');
    startGPSTracking();
    showToast('Memperbarui lokasi GPS...', 'info', 2000);
  });

  // Tombol tangkap GPS ke form
  document.getElementById('btn-capture-gps').addEventListener('click', () => {
    if (state.userLocation) {
      setFormCoords(state.userLocation.lat, state.userLocation.lng);
      showToast('Koordinat GPS berhasil ditangkap.', 'success', 2000);
    } else {
      showToast('GPS belum aktif. Aktifkan lokasi terlebih dahulu.', 'warning');
    }
  });

  // Submit form laporan
  document.getElementById('report-form').addEventListener('submit', onFormSubmit);

  // Tab panel
  document.querySelectorAll('.panel-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const panel = btn.dataset.panel;
      switchPanel(panel);
      if (panel === 'list')  renderReportList();
      if (panel === 'stats') updateStats();
    });
  });

  // Filter chip daftar laporan
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => {
        c.classList.remove('active');
        c.setAttribute('aria-selected', 'false');
      });
      chip.classList.add('active');
      chip.setAttribute('aria-selected', 'true');
      state.activeFilter = chip.dataset.filter;
      renderReportList();
    });
  });

  // Filter fasilitas
  document.querySelectorAll('.facility-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.facility-tab').forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      state.activeFacilityFilter = tab.dataset.facility;
      renderFacilityList();
    });
  });

  // Slider radius geofence
  const radiusSlider = document.getElementById('geofence-radius');
  radiusSlider.addEventListener('input', () => {
    const val = parseFloat(radiusSlider.value);
    state.geofenceRadius = val;
    document.getElementById('radius-value-label').textContent = `${val} km`;
    // Perbarui radius lingkaran geofence di peta
    if (geofenceCircle) {
      geofenceCircle.setRadius(val * 1000);
    }
    runGeofenceCheck();
  });

  // Tutup banner alert
  document.getElementById('btn-close-alert').addEventListener('click', hideAlertBanner);

  // Lonceng alert — fokus ke hotspot terdekat
  document.getElementById('btn-alert-bell').addEventListener('click', () => {
    if (!state.userLocation) {
      showToast('GPS belum aktif.', 'warning');
      return;
    }
    const nearest = state.reports
      .filter(r => r.type === 'hotspot' && !r.resolved)
      .map(r => ({ report: r, dist: haversineDistance(state.userLocation.lat, state.userLocation.lng, r.lat, r.lng) }))
      .sort((a, b) => a.dist - b.dist)[0];

    if (nearest) {
      focusReportOnMap(nearest.report.id);
      showToast(`Hotspot terdekat: ${nearest.report.title}`, 'warning');
    } else {
      showToast('Tidak ada hotspot aktif.', 'info');
    }
  });

  // Layer switch peta
  document.getElementById('btn-layer-street').addEventListener('click', () => switchMapLayer('street'));
  document.getElementById('btn-layer-satellite').addEventListener('click', () => switchMapLayer('satellite'));

  // Tombol hapus rute aktif dari peta
  document.getElementById('btn-clear-route').addEventListener('click', () => {
    clearActiveRoute();
    setRouteButtonVisible(false);
    showToast('Rute dihapus dari peta.', 'info', 2000);
  });

  // Modal hapus — konfirmasi
  document.getElementById('modal-confirm-delete').addEventListener('click', () => {
    if (state.pendingDeleteId) {
      deleteReport(state.pendingDeleteId);
    }
    closeDeleteModal();
  });

  // Modal hapus — batal
  document.getElementById('modal-cancel').addEventListener('click', closeDeleteModal);

  // Klik overlay modal
  document.getElementById('modal-delete').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal-delete')) closeDeleteModal();
  });

  // Update timestamp form saat mulai mengetik
  document.getElementById('input-title').addEventListener('input', () => {
    if (document.getElementById('form-timestamp').textContent === '—') {
      document.getElementById('form-timestamp').textContent = formatDateTime(nowISO());
    }
  });

  console.info('[GeoHotspot Guard] Aplikasi berhasil dimuat. Menunggu izin GPS...');
}

/**
 * Tampilkan atau sembunyikan tombol "Hapus Rute" di header kartu fasilitas.
 * Dipanggil setelah rute berhasil digambar atau setelah dihapus.
 * @param {boolean} visible
 */
function setRouteButtonVisible(visible) {
  const btn = document.getElementById('btn-clear-route');
  if (btn) btn.classList.toggle('hidden', !visible);
}

/* =============================================================================
   ENTRY POINT
   ============================================================================= */

// Tunggu hingga DOM sepenuhnya siap sebelum menjalankan init()
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
