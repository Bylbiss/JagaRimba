'use strict';

function refreshAllDynamicViews() {
    renderMarkers();
    runGeofenceCheck();
    renderFacilityList();
    renderReportList();
    updateStats();
    updateGeointLayers();
}

async function init() {
    state.reports = loadReports();
    initMap();
    initCardAccordions();

    // Inisialisasi Brankas Kunci RSA-OAEP & Sesi Petugas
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
        firmsKeyInput.value = getFirmsApiKey();
    }

    document.getElementById('btn-save-firms-key')?.addEventListener('click', () => {
        const val = document.getElementById('input-firms-key')?.value || '';
        const saved = setFirmsApiKey(val);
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
            if (panel === 'list') renderReportList();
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
                mapRefs.layerGroups[cat]?.addTo(mapRefs.map);
            } else {
                mapRefs.layerGroups[cat]?.remove();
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
    const searchInput = document.getElementById('map-search-input');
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
        if (mapRefs.searchMarker) {
            mapRefs.searchMarker.remove();
            mapRefs.searchMarker = null;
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
        mapRefs.map.setView(MAP_DEFAULT_CENTER, MAP_DEFAULT_ZOOM, { animate: true });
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

    document.addEventListener('click', (e) => {
    const popupRouteBtn = e.target.closest('[data-route-id]');
    if (popupRouteBtn) {
      mapRefs.map?.closePopup();
      const target = state.reports.find(r => r.id === popupRouteBtn.dataset.routeId);
      if (target) drawRouteLine(target);
      return;
    }

    const tacticalBtn = e.target.closest('[data-tactical-id]');
    if (tacticalBtn) {
      mapRefs.map?.closePopup();
      runTacticalHotspotAnalysis(tacticalBtn.dataset.tacticalId, true);
      return;
    }

    const decryptBtn = e.target.closest('[data-decrypt-id]');
    if (decryptBtn) {
      mapRefs.map?.closePopup();
      openEvidenceModal(decryptBtn.dataset.decryptId);
      return;
    }
  });
}

function initCardAccordions() {
    document.querySelectorAll('[data-accordion-toggle]').forEach(header => {
        header.addEventListener('click', (e) => {
            // Jangan lipat/buka panel jika pengguna mengklik tombol aksi di dalam header (misal "✕ Hapus Rute")
            if (e.target.closest('#btn-clear-route')) return;

            const targetId = header.getAttribute('data-accordion-toggle');
            const bodyEl   = document.getElementById(targetId);
            if (!bodyEl) return;

            const isExpanded = header.getAttribute('aria-expanded') === 'true';
            const nextState  = !isExpanded;

            header.setAttribute('aria-expanded', String(nextState));
            bodyEl.classList.toggle('hidden', !nextState);
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}