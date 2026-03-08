// =====================================================
// HealthMap Dashboard — Chart.js Configurations
// =====================================================

// ── Global Chart Defaults ──────────────────────────
Chart.defaults.color = '#94A3B8';
Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family = "'Inter', sans-serif";

const C = {
  accent:  '#38BDF8',
  accent2: '#818CF8',
  green:   '#22C55E',
  amber:   '#F59E0B',
  red:     '#EF4444',
  gridLine: 'rgba(255,255,255,0.05)',
};

function statusColor(val, min, max) {
  if (min !== null && val < min) return C.red;
  if (max !== null && val > max) return C.red;
  // borderline: within 10% of edge
  const range = max - min;
  if (max !== null && val > max - range * 0.1) return C.amber;
  if (min !== null && val < min + range * 0.1) return C.amber;
  return C.green;
}

// ── Health Score Gauge ─────────────────────────────
function createGaugeChart(canvasId, score) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  const color = score >= 70 ? C.green : score >= 40 ? C.amber : C.red;
  return new Chart(ctx, {
    type: 'doughnut',
    data: {
      datasets: [{
        data: [score, 100 - score],
        backgroundColor: [color, 'rgba(255,255,255,0.05)'],
        borderWidth: 0,
        borderRadius: 6,
      }]
    },
    options: {
      rotation: -90, circumference: 180,
      cutout: '76%',
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      animation: { animateRotate: true, duration: 1200, easing: 'easeOutQuart' },
    }
  });
}

// ── Trendline Chart ────────────────────────────────
function createTrendChart(canvasId, labels, datasets, refMin, refMax) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  // Build reference band as annotation or via dataset fill
  const refBandMax = {
    label: 'Upper Limit',
    data: labels.map(() => refMax),
    borderColor: 'rgba(34,197,94,0.4)',
    borderWidth: 1.5, borderDash: [6,4],
    pointRadius: 0, fill: false, tension: 0,
  };
  const refBandMin = {
    label: 'Lower Limit',
    data: labels.map(() => refMin),
    borderColor: 'rgba(34,197,94,0.4)',
    borderWidth: 1.5, borderDash: [6,4],
    pointRadius: 0, fill: '+1',
    backgroundColor: 'rgba(34,197,94,0.07)',
    tension: 0,
  };

  const mainDataset = {
    label: datasets[0].label,
    data: datasets[0].data,
    borderColor: C.accent,
    borderWidth: 2.5,
    tension: 0.4,
    pointRadius: 6,
    pointHoverRadius: 9,
    pointBackgroundColor: datasets[0].data.map(v => statusColor(v, refMin, refMax)),
    pointBorderColor: '#060B18',
    pointBorderWidth: 2,
    fill: false,
  };

  return new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [refBandMin, refBandMax, mainDataset] },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(13,22,40,0.95)',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label: ctx => {
              if (ctx.datasetIndex !== 2) return null;
              const v = ctx.parsed.y;
              const s = statusColor(v, refMin, refMax);
              const icon = s === C.green ? '🟢' : s === C.amber ? '🟡' : '🔴';
              return ` ${icon} ${ctx.dataset.label}: ${v}`;
            }
          }
        }
      },
      scales: {
        x: { grid: { color: C.gridLine }, ticks: { font: { size: 12 } } },
        y: { grid: { color: C.gridLine }, ticks: { font: { size: 12 } } }
      },
      animation: { duration: 1000, easing: 'easeOutQuart' }
    }
  });
}

// ── Radar Chart ────────────────────────────────────
function createRadarChart(canvasId, labels, data) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  return new Chart(ctx, {
    type: 'radar',
    data: {
      labels,
      datasets: [{
        label: 'Health Score by Panel',
        data,
        backgroundColor: 'rgba(56,189,248,0.12)',
        borderColor: C.accent,
        borderWidth: 2,
        pointBackgroundColor: data.map(v => v >= 70 ? C.green : v >= 40 ? C.amber : C.red),
        pointRadius: 5,
        pointHoverRadius: 8,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { enabled: true } },
      scales: {
        r: {
          min: 0, max: 100,
          grid: { color: 'rgba(255,255,255,0.07)' },
          angleLines: { color: 'rgba(255,255,255,0.07)' },
          ticks: {
            stepSize: 25, display: false,
            backdropColor: 'transparent',
          },
          pointLabels: { font: { size: 12, weight: '500' }, color: '#94A3B8' }
        }
      },
      animation: { duration: 1000 }
    }
  });
}

// ── Sparkline ──────────────────────────────────────
function createSparkline(canvasId, data) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  const isUp = data[data.length-1] >= data[0];
  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map(() => ''),
      datasets: [{
        data,
        borderColor: isUp ? C.red : C.green,
        borderWidth: 1.8,
        tension: 0.4,
        pointRadius: 0,
        fill: false,
      }]
    },
    options: {
      responsive: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: { x: { display: false }, y: { display: false } },
      animation: { duration: 600 },
    }
  });
}

// ── Bar Comparison Chart ───────────────────────────
function createCompareChart(canvasId, labels, data1, data2, refMins, refMaxs) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  return new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Report A',
          data: data1,
          backgroundColor: 'rgba(56,189,248,0.7)',
          borderRadius: 6,
        },
        {
          label: 'Report B',
          data: data2,
          backgroundColor: 'rgba(129,140,248,0.7)',
          borderRadius: 6,
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: { legend: { labels: { color: '#94A3B8', usePointStyle: true } } },
      scales: {
        x: { grid: { color: C.gridLine }, ticks: { font: { size: 11 } } },
        y: { grid: { display: false }, ticks: { font: { size: 11 } } }
      },
      animation: { duration: 800 }
    }
  });
}
