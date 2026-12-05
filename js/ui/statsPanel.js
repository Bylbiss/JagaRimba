'use strict';

function updateStats() {
  const counts         = { danger: 0, warning: 0, hotspot: 0, water: 0, post: 0, resolved: 0 };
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

function switchPanel(panelId) {
  ['report', 'list', 'stats'].forEach(id => {
    const panel    = document.getElementById(`panel-${id}`);
    const btn      = document.getElementById(`tab-btn-${id}`);
    const isActive = id === panelId;
    panel.classList.toggle('hidden', !isActive);
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
}