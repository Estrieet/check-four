/**
 * J.A.R.V.I.S StateManager v2 — Reactive global state with time-travel.
 *
 * Subsystems:
 *   1. ReactiveStore  — get/set with deep-path notation
 *   2. Watchers       — per-path change listeners
 *   3. Computed       — derived values that auto-update
 *   4. Snapshots      — save/restore state at any point
 *   5. Transactions   — batch multiple changes atomically
 *   6. Persistence    — auto-sync select keys to localStorage
 */
'use strict';

const StateManager = (() => {

  /* ── Initial state tree ─────────────────────────────────────────────── */
  const state = {
    // Application
    startTime:      Date.now(),
    version:        '6.0.0',
    bootComplete:   false,

    // UI
    voiceEnabled:   true,
    activePanels:   new Set(['chat']),
    modalOpen:      false,
    modalUrl:       null,
    fullscreen:     false,
    sidebarCollapsed: false,

    // Chat
    chatHistory:    [],
    chatDraft:      '',
    isTyping:       false,

    // Voice
    isSpeaking:     false,
    voiceQueue:     [],
    voiceRate:      0.87,
    voicePitch:     0.78,

    // AI / LLM
    llmMode:        'builtin',   // 'builtin' | 'ollama' | 'lmstudio'
    llmReady:       false,
    llmLatency:     0,
    ai: {
      mood:         0.7,
      userName:     null,
      sessionTurns: 0,
      totalTurns:   0,
      personality:  { tone:'formal', humor:0.6, empathy:0.8, verbosity:0.5, formality:0.7 },
      lastIntent:   null,
      lastEmotion:  null,
    },

    // Module init flags
    initialized: {
      weather: false, news: false, markets: false, system: false,
      reminders: false, lab: false, security: false,
      environment: false, compute: false,
    },

    // System monitor
    system: {
      cpu: 0, mem: 0, disk: 0,
      history:    [],
      score:      100,
      alertLevel: 'nominal',
    },

    // Markets
    markets: {
      currentAsset: 'bitcoin',
      priceHistory: {},
      lastUpdate:   null,
      rateLimit:    false,
    },

    // News
    news: {
      category:   'general',
      lastUpdate: null,
      itemCount:  0,
    },

    // Weather
    weather: {
      city: null, lat: null, lon: null,
      temp: null, code: null,
      lastUpdate: null,
    },

    // Security
    security: {
      score:  100,
      events: [],
      encAlgo: 'AES-256-GCM',
      tlsVer:  '1.3',
      lastScan: null,
    },

    // Network
    network: {
      online:    true,
      type:      'unknown',
      downlink:  0,
      latency:   0,
    },

    // NEXUS runtime
    nexus: {
      compiled:  false,
      error:     null,
      modules:   [],
    },
  };

  const watchers   = new Map();   // path → Set<fn>
  const computed   = new Map();   // key → { deps, fn, cached }
  const snapshots  = [];          // [{label, state, ts}]
  const persisted  = new Set();   // paths that auto-sync to localStorage

  let txActive    = false;
  let txDirty     = [];          // paths changed during transaction

  /* ── Path access ─────────────────────────────────────────────────────── */
  function _getByPath(obj, parts) {
    return parts.reduce((o, k) => o?.[k], obj);
  }

  function _setByPath(obj, parts, value) {
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (o[parts[i]] === undefined || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
      o = o[parts[i]];
    }
    o[parts[parts.length - 1]] = value;
  }

  /* ── Get ─────────────────────────────────────────────────────────────── */
  function get(path) {
    return _getByPath(state, path.split('.'));
  }

  /* ── Set ─────────────────────────────────────────────────────────────── */
  function set(path, value) {
    const parts  = path.split('.');
    const oldVal = _getByPath(state, parts);
    _setByPath(state, parts, value);

    if (txActive) {
      txDirty.push({ path, value, old: oldVal });
    } else {
      _notify(path, value, oldVal);
    }

    // Auto-persist
    if (persisted.has(path)) {
      try { localStorage.setItem('jarvis_state_' + path.replace(/\./g, '_'), JSON.stringify(value)); } catch {}
    }

    // Invalidate any computed values depending on this path
    for (const [key, comp] of computed) {
      if (comp.deps.includes(path)) { comp.cached = undefined; }
    }
  }

  function _notify(path, value, old) {
    // Exact path listeners
    watchers.get(path)?.forEach(fn => { try { fn(value, old, path); } catch {} });
    // Parent path listeners: setting 'system.cpu' also fires 'system' listeners
    const parts = path.split('.');
    for (let i = 1; i < parts.length; i++) {
      const parent = parts.slice(0, i).join('.');
      watchers.get(parent)?.forEach(fn => { try { fn(get(parent), null, path); } catch {} });
    }
    // Emit on EventBus for cross-module reactivity
    if (window.EventBus) {
      EventBus.emit('state:' + path.replace(/\./g, ':'), value);
    }
  }

  /* ── Watch ───────────────────────────────────────────────────────────── */
  function watch(path, fn) {
    if (!watchers.has(path)) watchers.set(path, new Set());
    watchers.get(path).add(fn);
    return () => watchers.get(path)?.delete(fn);
  }

  /* ── Computed values ──────────────────────────────────────────────────── */
  function computed_def(key, deps, fn) {
    computed.set(key, { deps, fn, cached: undefined });
  }

  function compute(key) {
    const c = computed.get(key);
    if (!c) return undefined;
    if (c.cached !== undefined) return c.cached;
    c.cached = c.fn();
    return c.cached;
  }

  /* ── Transactions (batch changes) ────────────────────────────────────── */
  function transaction(fn) {
    txActive = true;
    txDirty  = [];
    try {
      fn();
    } finally {
      txActive = false;
      for (const { path, value, old } of txDirty) _notify(path, value, old);
      txDirty = [];
    }
  }

  /* ── Snapshots ────────────────────────────────────────────────────────── */
  function snapshot(label = '') {
    const clone = JSON.parse(JSON.stringify(state, (k, v) => v instanceof Set ? [...v] : v));
    snapshots.push({ label, state: clone, ts: Date.now() });
    if (snapshots.length > 10) snapshots.shift();
    return snapshots.length - 1;
  }

  function restore(indexOrLabel) {
    const snap = typeof indexOrLabel === 'number'
      ? snapshots[indexOrLabel]
      : snapshots.find(s => s.label === indexOrLabel);
    if (!snap) return false;
    Object.assign(state, snap.state);
    return true;
  }

  /* ── Persistence helpers ─────────────────────────────────────────────── */
  function persist(path) { persisted.add(path); }

  function loadPersisted() {
    for (const path of persisted) {
      const key = 'jarvis_state_' + path.replace(/\./g, '_');
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) set(path, JSON.parse(raw));
      } catch {}
    }
  }

  /* ── Module init helpers ─────────────────────────────────────────────── */
  function setInit(module, value = true) { set('initialized.' + module, value); }
  function isInit(module)                { return state.initialized[module] === true; }

  /* ── Debug helpers ───────────────────────────────────────────────────── */
  function dump()    { return JSON.parse(JSON.stringify(state, (k,v) => v instanceof Set ? [...v] : v)); }
  function diff(a, b) {
    const diffs = [];
    const check = (pa, pb, path) => {
      const ka = Object.keys(pa || {}), kb = Object.keys(pb || {});
      const keys = new Set([...ka, ...kb]);
      for (const k of keys) {
        const np = path ? path + '.' + k : k;
        if (typeof pa[k] === 'object' && !Array.isArray(pa[k])) check(pa[k], pb[k], np);
        else if (pa[k] !== pb[k]) diffs.push({ path: np, from: pa[k], to: pb[k] });
      }
    };
    check(a, b, '');
    return diffs;
  }

  // Register commonly-watched paths for persistence
  persist('voiceEnabled');
  persist('llmMode');
  loadPersisted();

  // Register computed values
  computed_def('system.status', ['system.cpu','system.mem','system.disk'],
    () => {
      const cpu = get('system.cpu'), mem = get('system.mem'), disk = get('system.disk');
      if (cpu > 90 || mem > 90)  return 'critical';
      if (cpu > 75 || mem > 75)  return 'warning';
      return 'nominal';
    }
  );

  computed_def('ai.moodLabel', ['ai.mood'], () => {
    const m = get('ai.mood');
    if (m > 0.8) return 'energised';
    if (m > 0.5) return 'balanced';
    if (m > 0.3) return 'subdued';
    return 'withdrawn';
  });

  return {
    get, set, watch, transaction,
    computed_def, compute,
    snapshot, restore,
    persist, loadPersisted,
    setInit, isInit,
    dump, diff,
    _state: state,
  };
})();

window.StateManager = StateManager;
