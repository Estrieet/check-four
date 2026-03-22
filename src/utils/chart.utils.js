/**
 * JARVIS — src/utils/chart.utils.js
 * Safe Chart.js wrappers. Destroys + clones canvas before recreating
 * to prevent memory leaks and stale GL/2D state.
 * Requires: Chart.js (CDN, loaded before this file).
 */
'use strict';

const ChartRegistry = new Map(); // canvasId → Chart instance

/** Destroy an existing chart and clone its canvas node to reset state. */
function destroyChart(canvasId) {
  if (ChartRegistry.has(canvasId)) {
    try { ChartRegistry.get(canvasId).destroy(); } catch {}
    ChartRegistry.delete(canvasId);
  }
  const c = document.getElementById(canvasId);
  if (c?.parentNode) {
    const fresh = c.cloneNode(false);
    c.parentNode.replaceChild(fresh, c);
  }
}

/**
 * Create a line chart, destroying any existing instance first.
 * @param {string}   canvasId
 * @param {string[]} labels
 * @param {Object[]} datasets  Chart.js dataset configs
 * @param {Object}   [extra]   Merged into options
 * @returns {Chart|null}
 */
function mkLineChart(canvasId, labels, datasets, extra = {}) {
  destroyChart(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  const chart = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: { labels, datasets },
    options: _deepMerge({
      responsive:          true,
      maintainAspectRatio: false,
      animation:           { duration: 300 },
      interaction:         { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(10,14,20,.95)',
          titleColor:      '#7fbbf0',
          bodyColor:       '#8ba3bf',
          borderColor:     'rgba(127,187,240,.2)',
          borderWidth:      1,
          padding:          8,
        },
      },
      scales: {
        x: {
          display:    true,
          grid:       { color: 'rgba(127,187,240,.04)' },
          ticks:      { color: '#445566', font: { family: 'Share Tech Mono', size: 9 }, maxTicksLimit: 8 },
        },
        y: {
          display:    true,
          grid:       { color: 'rgba(127,187,240,.04)' },
          ticks:      { color: '#445566', font: { family: 'Share Tech Mono', size: 9 } },
        },
      },
    }, extra),
  });
  ChartRegistry.set(canvasId, chart);
  return chart;
}

/**
 * Create a doughnut ring chart (0–100 value).
 * @param {string} canvasId
 * @param {number} value   0–100
 * @param {string} color   CSS colour string
 * @returns {Chart|null}
 */
function mkRingChart(canvasId, value, color) {
  destroyChart(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  const chart = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      datasets: [{
        data:            [value, 100 - value],
        backgroundColor: [color, 'rgba(127,187,240,.05)'],
        borderWidth:      0,
        hoverBackgroundColor: [color, 'rgba(127,187,240,.05)'],
      }],
    },
    options: {
      responsive:          false,
      animation:           { duration: 300 },
      cutout:              '73%',
      plugins:             { legend: { display: false }, tooltip: { enabled: false } },
    },
  });
  ChartRegistry.set(canvasId, chart);
  return chart;
}

/**
 * Update ring value without full recreate.
 * @param {string} canvasId
 * @param {number} value   0–100
 */
function updateRing(canvasId, value) {
  const chart = ChartRegistry.get(canvasId);
  if (!chart) return;
  chart.data.datasets[0].data = [value, 100 - value];
  chart.update('none');
}

/** Deep-merge two plain objects (arrays are replaced, not merged). */
function _deepMerge(target, source) {
  const result = Object.assign({}, target);
  for (const key of Object.keys(source || {})) {
    if (
      source[key] !== null &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key])
    ) {
      result[key] = _deepMerge(target[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

window.ChartRegistry = ChartRegistry;
window.destroyChart  = destroyChart;
window.mkLineChart   = mkLineChart;
window.mkRingChart   = mkRingChart;
window.updateRing    = updateRing;
