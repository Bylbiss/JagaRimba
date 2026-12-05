"use strict";

function renderFacilityList() {
  const list = document.getElementById("facility-list");
  const filter = state.activeFacilityFilter;

  if (!state.userLocation) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-4">Aktifkan GPS atau Simulasi Peta untuk menghitung rute</li>`;
    return;
  }

  const { lat, lng } = state.userLocation;

  const targets = state.reports
    .filter((r) => !r.resolved)
    .map((r) => ({
      report: r,
      category: classifyPoint(r),
      distance: haversineDistance(lat, lng, r.lat, r.lng),
    }))
    .filter((item) => {
      if (filter === "all") return true;
      return item.category === filter;
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 15);

  if (targets.length === 0) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-4">Tidak ada titik pada kategori ini.</li>`;
    return;
  }

  list.innerHTML = targets
    .map(({ report, category, distance }) =>
      buildFacilityItemHTML(report, category, distance),
    )
    .join("");

  list.querySelectorAll("[data-route-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const report = state.reports.find((r) => r.id === btn.dataset.routeId);
      if (report) drawRouteLine(report);
    });
  });

  list.querySelectorAll("[data-focus-target]").forEach((li) => {
    li.addEventListener("click", () => {
      focusReportOnMap(li.dataset.focusTarget);
    });
  });
}

function buildFacilityItemHTML(report, category, distance) {
  const meta = categoryMeta(category);
  const distLabel =
    distance < 1
      ? `${Math.round(distance * 1000)} m`
      : `${distance.toFixed(2)} km`;
  const btnCls =
    category === "danger" || category === "warning" || category === "hotspot"
      ? "route-btn route-btn-danger"
      : "route-btn";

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

function renderReportList() {
  const list = document.getElementById("report-list");
  const filter = state.activeFilter;

  const filtered = state.reports.filter((r) => {
    const cat = classifyPoint(r);
    if (filter === "all") return true;
    return cat === filter;
  });

  if (filtered.length === 0) {
    list.innerHTML = `<li class="text-xs text-gray-400 text-center py-6">Tidak ada titik untuk filter ini.</li>`;
    return;
  }

  list.innerHTML = filtered.map((r) => buildReportItemHTML(r)).join("");

  list.querySelectorAll("[data-list-route-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rep = state.reports.find((r) => r.id === btn.dataset.listRouteId);
      if (rep) drawRouteLine(rep);
    });
  });
  list.querySelectorAll("[data-decrypt-id]").forEach((btn) => {
    btn.addEventListener("click", () =>
      openEvidenceModal(btn.dataset.decryptId),
    );
  });
  list.querySelectorAll("[data-edit-id]").forEach((btn) => {
    btn.addEventListener("click", () => openEditForm(btn.dataset.editId));
  });
  list.querySelectorAll("[data-resolve-id]").forEach((btn) => {
    btn.addEventListener("click", () => resolveReport(btn.dataset.resolveId));
  });
  list.querySelectorAll("[data-delete-id]").forEach((btn) => {
    btn.addEventListener("click", () => openDeleteModal(btn.dataset.deleteId));
  });
  list.querySelectorAll("[data-focus-id]").forEach((btn) => {
    btn.addEventListener("click", () => focusReportOnMap(btn.dataset.focusId));
  });
}

function buildReportItemHTML(report) {
  const category = classifyPoint(report);
  const meta = categoryMeta(category);
  const officer = isOfficerMode();
  const encrypted = hasEncryptedPayload(report);

  const sevBadgeCls = report.resolved
    ? "badge-resolved"
    : `badge-${report.severity}`;
  const sevBadgeTxt = report.resolved
    ? "✅ Selesai"
    : `${severityIcon(report.severity)} ${severityLabel(report.severity)}`;
  const resolvedOpacity = report.resolved ? "opacity-65" : "";

  let distStr = "";
  if (state.userLocation) {
    const d = haversineDistance(
      state.userLocation.lat,
      state.userLocation.lng,
      report.lat,
      report.lng,
    );
    distStr = `<span>📏 ${d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1) + " km"}</span>`;
  }

  let cryptoPreviewHTML = "";
  if (officer) {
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
  } else if (encrypted) {
    cryptoPreviewHTML = `
      <div class="mt-1 text-[11px] text-gray-500 italic">
        🔒 Keterangan &amp; lampiran bukti dilindungi (khusus petugas)
      </div>`;
  }

  const isExternal = isExternalSource(report);
  const officerActionsHTML =
    officer && !isExternal
      ? `
      ${encrypted ? `<button class="btn-crypto" data-decrypt-id="${report.id}" title="Dekripsi Bukti & Verifikasi SHA-256">🔓 Dekripsi</button>` : ""}
      ${
        !report.resolved
          ? `
        <button class="action-btn btn-edit" data-edit-id="${report.id}" title="Edit">✏️</button>
        <button class="action-btn btn-resolve" data-resolve-id="${report.id}" title="Tandai Selesai">✅</button>
      `
          : ""
      }
      <button class="action-btn btn-delete" data-delete-id="${report.id}" title="Hapus">🗑️</button>
    `
      : encrypted
        ? `<span class="badge badge-encrypted" title="Login petugas untuk mendekripsi">🔒 Terkunci</span>`
        : "";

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
          ${officer && encrypted ? '<span class="badge badge-encrypted">🔐 E2EE</span>' : ""}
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
