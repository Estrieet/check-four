/**
 * JARVIS — systems/reminders/reminders.utils.js
 * Reminder utilities: storage wrappers, parsing, sorting, validation.
 */
'use strict';

const RemindersUtils = (() => {

  function storageKey() {
    return window.JARVIS_CONFIG?.storage?.reminders || 'jarvis_rems_v6';
  }

  /* ── Storage ────────────────────────────────────────────────────── */
  function loadAll() {
    try {
      const data = localStorage.getItem(storageKey());
      const arr  = JSON.parse(data || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }

  function saveAll(rems) {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(rems));
      return true;
    } catch (e) {
      console.error('[RemindersUtils] saveAll failed:', e);
      return false;
    }
  }

  /* ── Creation ───────────────────────────────────────────────────── */
  function createReminder(text, datetime, priority = 'medium') {
    if (!text?.trim()) return null;
    return {
      id:       Date.now() + Math.random(), // unique even for rapid creation
      text:     text.trim(),
      time:     datetime || null,
      priority: ['low','medium','high'].includes(priority) ? priority : 'medium',
      done:     false,
      created:  new Date().toISOString(),
    };
  }

  /* ── Sorting ────────────────────────────────────────────────────── */
  function sortReminders(rems) {
    const PRIO = { high: 0, medium: 1, low: 2 };
    return [...rems].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      // Sort by due time, then priority
      const at = a.time ? new Date(a.time).getTime() : Infinity;
      const bt = b.time ? new Date(b.time).getTime() : Infinity;
      if (at !== bt) return at - bt;
      return (PRIO[a.priority] || 1) - (PRIO[b.priority] || 1);
    });
  }

  /* ── Status checks ──────────────────────────────────────────────── */
  function isOverdue(rem) {
    return !rem.done && rem.time && new Date(rem.time) < new Date();
  }

  function isDueSoon(rem, windowMs = 60000) {
    if (rem.done || !rem.time) return false;
    const diff = new Date(rem.time) - new Date();
    return diff >= 0 && diff <= windowMs;
  }

  /* ── Display helpers ─────────────────────────────────────────────── */
  function formatDueTime(timeStr) {
    if (!timeStr) return 'No due date';
    return new Date(timeStr).toLocaleString([], {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  }

  function priorityClass(priority) {
    const map = { high:'ph', medium:'pm', low:'pl' };
    return map[priority] || 'pm';
  }

  /* ── Natural-language time parser ────────────────────────────────── */
  function parseNaturalTime(text) {
    const now = new Date();

    // "at 3pm", "at 15:30", "at 9 am"
    const explicit = text.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (explicit) {
      let h   = parseInt(explicit[1]);
      const m = parseInt(explicit[2] || '0');
      const mer = (explicit[3] || '').toLowerCase();
      if (mer === 'pm' && h < 12) h += 12;
      else if (mer === 'am' && h === 12) h = 0;
      const dt = new Date(now);
      dt.setHours(h, m, 0, 0);
      // If time has already passed today, schedule for tomorrow
      if (dt <= now) dt.setDate(dt.getDate() + 1);
      return dt.toISOString().slice(0, 16);
    }

    // "in 30 minutes", "in 2 hours"
    const relative = text.match(/\bin\s+(\d+)\s+(minute|hour|day)s?\b/i);
    if (relative) {
      const n    = parseInt(relative[1]);
      const unit = relative[2].toLowerCase();
      const dt   = new Date(now);
      if (unit === 'minute') dt.setMinutes(dt.getMinutes() + n);
      if (unit === 'hour')   dt.setHours(dt.getHours() + n);
      if (unit === 'day')    dt.setDate(dt.getDate() + n);
      return dt.toISOString().slice(0, 16);
    }

    // "tomorrow at 9am"
    if (/tomorrow/i.test(text)) {
      const tomorrowMatch = text.match(/tomorrow\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
      if (tomorrowMatch) {
        let h = parseInt(tomorrowMatch[1]);
        const m = parseInt(tomorrowMatch[2] || '0');
        const mer = (tomorrowMatch[3] || '').toLowerCase();
        if (mer === 'pm' && h < 12) h += 12;
        else if (mer === 'am' && h === 12) h = 0;
        const dt = new Date(now);
        dt.setDate(dt.getDate() + 1);
        dt.setHours(h, m, 0, 0);
        return dt.toISOString().slice(0, 16);
      }
    }

    return null;
  }

  /* ── Stats ───────────────────────────────────────────────────────── */
  function getStats(rems) {
    const total    = rems.length;
    const done     = rems.filter(r => r.done).length;
    const overdue  = rems.filter(isOverdue).length;
    const high     = rems.filter(r => r.priority === 'high' && !r.done).length;
    return { total, done, pending: total - done, overdue, high };
  }

  return {
    loadAll, saveAll,
    createReminder,
    sortReminders,
    isOverdue, isDueSoon,
    formatDueTime, priorityClass,
    parseNaturalTime,
    getStats,
  };
})();

window.RemindersUtils = RemindersUtils;
