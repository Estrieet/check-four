/**
 * JARVIS — src/utils/dom.utils.js
 * Zero-dependency DOM helpers. Exported onto window so every
 * module can call them as plain globals without any import.
 */
'use strict';

// ── Element selectors ────────────────────────────────────────────────
const $id  = id  => document.getElementById(id);
const $q   = sel => document.querySelector(sel);
const $qa  = sel => document.querySelectorAll(sel);

// ── Element factory ──────────────────────────────────────────────────
function mkEl(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls)  e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

// ── Content setters ──────────────────────────────────────────────────
function setHTML(id, html)  { const e = $id(id); if (e) e.innerHTML    = html; }
function setTxt(id, text)   { const e = $id(id); if (e) e.textContent  = text; }

// ── Visibility ───────────────────────────────────────────────────────
function showEl(id)       { $id(id)?.classList.remove('hidden'); }
function hideEl(id)       { $id(id)?.classList.add('hidden');    }
function toggleHidden(id) { $id(id)?.classList.toggle('hidden'); }

// ── Safe HTML escape ─────────────────────────────────────────────────
function esc(s) {
  return String(s ?? '')
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#39;');
}

// ── String helpers ───────────────────────────────────────────────────
function trunc(s, n = 100) {
  const str = String(s ?? '');
  return str.length > n ? str.slice(0, n) + '…' : str;
}

// ── State-box renderers ──────────────────────────────────────────────
function stateLoading(id, msg = 'LOADING...') {
  setHTML(id,
    `<div class="state-box state-load">` +
      `<div class="state-spinner"></div>` +
      `<span>${esc(msg)}</span>` +
    `</div>`
  );
}
function stateError(id, msg) {
  setHTML(id,
    `<div class="state-box state-err">` +
      `<span>⚠</span><span>${esc(msg)}</span>` +
    `</div>`
  );
}

// ── Formatters ───────────────────────────────────────────────────────
function relTime(dateStr) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (isNaN(diff))      return '—';
  if (diff < 60)        return 'just now';
  if (diff < 3600)      return Math.floor(diff / 60)   + 'm ago';
  if (diff < 86400)     return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

function fmtNum(n, d = 2) {
  if (n == null || isNaN(n)) return '—';
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

function fmtPct(n, d = 2) {
  if (n == null || isNaN(n)) return '—';
  return (n >= 0 ? '+' : '') + Number(n).toFixed(d) + '%';
}

function fmtDuration(sec) {
  if (!sec || isNaN(sec)) return '0s';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

// ── Expose all as globals ────────────────────────────────────────────
Object.assign(window, {
  $id, $q, $qa, mkEl, setHTML, setTxt,
  showEl, hideEl, toggleHidden,
  esc, trunc, stateLoading, stateError,
  relTime, fmtNum, fmtPct, fmtDuration,
});
