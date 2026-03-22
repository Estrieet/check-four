/**
 * JARVIS — systems/system-monitor/system.utils.js
 * System-monitor utilities: browser API wrappers, metric collection,
 * history management, and display helpers.
 */
'use strict';

const SystemUtils = (() => {

  /* ── Browser info ───────────────────────────────────────────────── */
  function detectBrowser() {
    const ua = navigator.userAgent;
    if (ua.includes('Edg'))                            return 'Edge '    + (ua.match(/Edg\/([\d.]+)/)?.[1]     || '');
    if (ua.includes('Chrome') && !ua.includes('Edg')) return 'Chrome '  + (ua.match(/Chrome\/([\d.]+)/)?.[1]  || '');
    if (ua.includes('Firefox'))                       return 'Firefox ' + (ua.match(/Firefox\/([\d.]+)/)?.[1] || '');
    if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari';
    return 'Unknown';
  }

  function getStaticInfo() {
    return {
      platform:   navigator.platform        || '—',
      browser:    detectBrowser(),
      resolution: `${screen.width}×${screen.height}`,
      cores:      String(navigator.hardwareConcurrency || '—'),
      ram:        navigator.deviceMemory ? navigator.deviceMemory + ' GB (est.)' : '—',
    };
  }

  /* ── Live metric collection ─────────────────────────────────────── */
  function collectMemory() {
    // Chrome exposes real heap data via performance.memory
    if (performance?.memory) {
      const used  = performance.memory.usedJSHeapSize;
      const limit = performance.memory.jsHeapSizeLimit;
      return Math.max(10, Math.min(99, Math.round((used / limit) * 100)));
    }
    // Firefox/Safari: simulate realistic value
    return null; // caller will simulate
  }

  function collectNetworkInfo() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return null;
    return {
      type:       conn.effectiveType || 'unknown',
      downlink:   conn.downlink  ? conn.downlink + ' Mbps'  : '—',
      rtt:        conn.rtt       ? conn.rtt      + ' ms'    : '—',
      saveData:   conn.saveData  || false,
    };
  }

  /* ── Ring chart colours ─────────────────────────────────────────── */
  const RING_COLORS = {
    cpu:  { normal:'rgba(127,187,240,.85)', warn:'rgba(210,149,34,.85)', crit:'rgba(248,81,73,.85)' },
    mem:  { normal:'rgba(63,185,80,.85)',   warn:'rgba(210,149,34,.85)', crit:'rgba(248,81,73,.85)' },
    disk: { normal:'rgba(210,149,34,.85)',  warn:'rgba(248,81,73,.85)',  crit:'rgba(248,81,73,.9)'  },
  };

  function getRingColor(metric, value) {
    const c = RING_COLORS[metric] || RING_COLORS.cpu;
    if (value > 88) return c.crit;
    if (value > 70) return c.warn;
    return c.normal;
  }

  /* ── History management ─────────────────────────────────────────── */
  function pushHistory(history, point, maxLen = 40) {
    history.push(point);
    if (history.length > maxLen) history.shift();
    return history;
  }

  function calcStats(history, key) {
    if (!history.length) return { avg: 0, max: 0, min: 0 };
    const vals = history.map(h => h[key]).filter(v => v != null);
    return {
      avg: Math.round(vals.reduce((a,b) => a+b, 0) / vals.length),
      max: Math.round(Math.max(...vals)),
      min: Math.round(Math.min(...vals)),
    };
  }

  /* ── Uptime formatter ───────────────────────────────────────────── */
  function formatUptime(startTime) {
    const s   = Math.floor((Date.now() - startTime) / 1000);
    const h   = Math.floor(s / 3600);
    const m   = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${m}m ${String(sec).padStart(2,'0')}s`;
    if (m > 0) return `${m}m ${String(sec).padStart(2,'0')}s`;
    return `${sec}s`;
  }

  /* ── Alert thresholds ───────────────────────────────────────────── */
  const THRESHOLDS = { cpu: 88, mem: 90, disk: 95 };

  function checkThreshold(metric, value) {
    return value >= (THRESHOLDS[metric] || 90);
  }

  return {
    detectBrowser,
    getStaticInfo,
    collectMemory,
    collectNetworkInfo,
    RING_COLORS,
    getRingColor,
    pushHistory,
    calcStats,
    formatUptime,
    THRESHOLDS,
    checkThreshold,
  };
})();

window.SystemUtils = SystemUtils;
