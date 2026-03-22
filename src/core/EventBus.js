/**
 * J.A.R.V.I.S EventBus v2 — Advanced decoupled messaging system.
 *
 * Subsystems:
 *   1. PubSub    — standard on/once/off/emit
 *   2. Pipeline  — ordered middleware chains per event
 *   3. History   — event log with replay capability
 *   4. Metrics   — per-event call counts and timing
 *   5. Namespaces— wildcard matching (data:*, ui:*, etc.)
 *   6. Circuit breaker — auto-disable broken handlers
 */
'use strict';

const EventBus = (() => {

  /* ── Storage ──────────────────────────────────────────────────────── */
  const listeners   = new Map();   // event → Set<{fn, once, id}>
  const middlewares = new Map();   // event → Array<fn>
  const history     = [];          // [{event, payload, ts}]
  const metrics     = new Map();   // event → {calls, totalMs, errors}
  const circuitBreakers = new Map(); // handlerId → {errors, tripped}

  let   handlerIdSeq = 0;
  const MAX_HISTORY  = 200;
  const CIRCUIT_THRESHOLD = 5; // errors before tripping

  /* ── Core PubSub ───────────────────────────────────────────────────── */
  function on(event, fn, options = {}) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    const id = ++handlerIdSeq;
    const entry = { fn, id, once: options.once || false, priority: options.priority || 0 };
    listeners.get(event).add(entry);
    circuitBreakers.set(id, { errors: 0, tripped: false });
    return () => _removeById(event, id);
  }

  function once(event, fn, options = {}) {
    return on(event, fn, { ...options, once: true });
  }

  function off(event, fn) {
    const entries = listeners.get(event);
    if (!entries) return;
    for (const e of entries) { if (e.fn === fn) { entries.delete(e); break; } }
  }

  function _removeById(event, id) {
    const entries = listeners.get(event);
    if (!entries) return;
    for (const e of entries) { if (e.id === id) { entries.delete(e); break; } }
  }

  /* ── Middleware chains ─────────────────────────────────────────────── */
  function use(event, middlewareFn) {
    if (!middlewares.has(event)) middlewares.set(event, []);
    middlewares.get(event).push(middlewareFn);
  }

  function _runMiddleware(event, payload) {
    const chain = middlewares.get(event) || [];
    let result  = payload;
    for (const mw of chain) {
      try { result = mw(result, event) ?? result; } catch {}
    }
    return result;
  }

  /* ── Emit ──────────────────────────────────────────────────────────── */
  function emit(event, payload) {
    // Run middleware pipeline first
    const processedPayload = _runMiddleware(event, payload);

    // Record in history
    history.push({ event, payload: processedPayload, ts: Date.now() });
    if (history.length > MAX_HISTORY) history.shift();

    // Track metrics
    if (!metrics.has(event)) metrics.set(event, { calls:0, totalMs:0, errors:0, last:0 });
    const m = metrics.get(event);
    m.calls++;
    m.last = Date.now();

    const entries = [...(listeners.get(event) || [])];

    // Sort by priority (higher first)
    entries.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    const toRemove = [];
    for (const entry of entries) {
      const cb = circuitBreakers.get(entry.id);
      if (cb?.tripped) continue; // circuit open — skip broken handler

      const t0 = performance.now();
      try {
        entry.fn(processedPayload);
      } catch (err) {
        m.errors++;
        if (cb) {
          cb.errors++;
          if (cb.errors >= CIRCUIT_THRESHOLD) {
            cb.tripped = true;
            console.warn(`[EventBus] Circuit tripped for handler #${entry.id} on "${event}" after ${CIRCUIT_THRESHOLD} errors.`);
          }
        }
        console.error(`[EventBus] Handler error on "${event}":`, err);
      }
      m.totalMs += performance.now() - t0;

      if (entry.once) toRemove.push(entry);
    }

    toRemove.forEach(e => listeners.get(event)?.delete(e));

    // Wildcard listeners ('*')
    const wildcards = [...(listeners.get('*') || [])];
    for (const entry of wildcards) {
      try { entry.fn(event, processedPayload); } catch {}
    }

    // Namespace wildcards: 'data:*' catches 'data:weather', 'data:news', etc.
    const ns = event.split(':')[0];
    if (ns && ns !== event) {
      const nsWild = [...(listeners.get(ns + ':*') || [])];
      for (const entry of nsWild) {
        try { entry.fn(event, processedPayload); } catch {}
      }
    }
  }

  /* ── Batch emit ────────────────────────────────────────────────────── */
  function emitBatch(events) {
    for (const { event, payload } of events) emit(event, payload);
  }

  /* ── Promise-based: wait for event once ────────────────────────────── */
  function waitFor(event, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off(event, handler);
        reject(new Error(`EventBus.waitFor("${event}") timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      function handler(payload) { clearTimeout(timer); resolve(payload); }
      once(event, handler);
    });
  }

  /* ── Reset a tripped circuit ────────────────────────────────────────── */
  function resetCircuit(handlerId) {
    const cb = circuitBreakers.get(handlerId);
    if (cb) { cb.errors = 0; cb.tripped = false; }
  }

  /* ── History replay ─────────────────────────────────────────────────── */
  function replay(event, since = 0) {
    return history
      .filter(h => h.event === event && h.ts >= since)
      .map(h => h.payload);
  }

  function getHistory(n = 20) { return history.slice(-n); }

  /* ── Metrics ─────────────────────────────────────────────────────────── */
  function getMetrics(event) {
    if (event) return metrics.get(event) || { calls:0, totalMs:0, errors:0, last:0 };
    const result = {};
    for (const [k, v] of metrics) result[k] = { ...v, avgMs: v.calls ? v.totalMs/v.calls : 0 };
    return result;
  }

  function clear(event) {
    if (event) { listeners.delete(event); middlewares.delete(event); }
    else       { listeners.clear();       middlewares.clear(); }
  }

  /* ── Standard JARVIS event catalogue ────────────────────────────────── */
  const EVENTS = Object.freeze({
    // Panel lifecycle
    PANEL_SHOW:        'panel:show',
    PANEL_HIDE:        'panel:hide',
    PANEL_REFRESH:     'panel:refresh',
    PANEL_EXPAND:      'panel:expand',
    // Chat
    CHAT_MESSAGE:      'chat:message',
    CHAT_RESPOND:      'chat:respond',
    CHAT_TYPING:       'chat:typing',
    CHAT_CLEAR:        'chat:clear',
    // Voice
    VOICE_SPEAK:       'voice:speak',
    VOICE_STOP:        'voice:stop',
    VOICE_TOGGLE:      'voice:toggle',
    VOICE_START:       'voice:start',
    VOICE_END:         'voice:end',
    // UI
    TOAST:             'ui:toast',
    MODAL_OPEN:        'modal:open',
    MODAL_CLOSE:       'modal:close',
    THEME_CHANGE:      'ui:theme',
    // System
    SYSTEM_TICK:       'system:tick',
    SYSTEM_ALERT:      'system:alert',
    SYSTEM_HEALTH:     'system:health',
    // Data streams
    DATA_WEATHER:      'data:weather',
    DATA_NEWS:         'data:news',
    DATA_MARKETS:      'data:markets',
    DATA_SECURITY:     'data:security',
    DATA_ENV:          'data:environment',
    // AI / Memory
    AI_INTENT:         'ai:intent',
    AI_RESPONSE:       'ai:response',
    AI_MEMORY_UPDATE:  'ai:memory',
    AI_MOOD_CHANGE:    'ai:mood',
    AI_PERSONALITY:    'ai:personality',
    AI_LLM_MODE:       'ai:llmmode',
    // Reminders
    REM_ADDED:         'reminder:added',
    REM_DONE:          'reminder:done',
    REM_DUE:           'reminder:due',
    REM_DELETE:        'reminder:delete',
    // Network
    NET_ONLINE:        'net:online',
    NET_OFFLINE:       'net:offline',
    NET_SLOW:          'net:slow',
    // NEXUS runtime
    NEXUS_COMPILED:    'nexus:compiled',
    NEXUS_ERROR:       'nexus:error',
    // Security
    SEC_THREAT:        'security:threat',
    SEC_SCAN:          'security:scan',
    SEC_CLEAR:         'security:clear',
  });

  return {
    on, once, off, emit, emitBatch, waitFor,
    use, replay, getHistory,
    resetCircuit, getMetrics, clear,
    EVENTS,
  };
})();

window.EventBus = EventBus;
