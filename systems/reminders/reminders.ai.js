/**
 * JARVIS — systems/reminders/reminders.ai.js
 * Reminders AI: natural-language task extraction, smart scheduling,
 * priority inference, due-time suggestions, and productivity insights.
 */
'use strict';

const RemindersAI = (() => {

  /* ── Priority inference from text ─────────────────────────────────── */
  const HIGH_PRIORITY_WORDS   = new Set(['urgent','asap','immediately','critical','emergency','deadline','important','must','now','today']);
  const LOW_PRIORITY_WORDS    = new Set(['maybe','eventually','sometime','whenever','optional','low priority','if i can','casual']);

  function inferPriority(text) {
    const t = text.toLowerCase();
    if ([...HIGH_PRIORITY_WORDS].some(w => t.includes(w))) return 'high';
    if ([...LOW_PRIORITY_WORDS].some(w => t.includes(w)))  return 'low';
    return 'medium';
  }

  /* ── Task text cleaner ───────────────────────────────────────────── */
  function cleanTaskText(raw) {
    return raw
      .replace(/\b(remind me to|remind me|set a reminder to|remember to|add a reminder|i need to|don't forget to)\b/gi, '')
      .replace(RemindersUtils.parseNaturalTime(raw) ? /\b(at|in|by|before|tomorrow)\s+[\w\s:]+/i : /(?:)/g, '') // Remove time clauses after parsing
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /* ── Full task extraction from natural language ──────────────────── */
  function extractTask(userText) {
    const time     = RemindersUtils.parseNaturalTime(userText);
    const task     = cleanTaskText(userText);
    const priority = inferPriority(userText);

    return {
      text:     task || userText.trim(),
      time,
      priority,
      confidence: task.length > 3 ? 0.9 : 0.6,
    };
  }

  /* ── Smart scheduling suggestions ───────────────────────────────── */
  function suggestSchedule(taskText) {
    const t    = taskText.toLowerCase();
    const now  = new Date();
    const suggestions = [];

    if (/\b(meeting|call|standup|sync)\b/.test(t)) {
      // Suggest next hour boundary
      const dt = new Date(now);
      dt.setMinutes(0, 0, 0);
      dt.setHours(dt.getHours() + 1);
      suggestions.push({ label: 'Next hour',   value: dt.toISOString().slice(0,16) });
    }

    if (/\b(email|message|reply|respond)\b/.test(t)) {
      const dt = new Date(now);
      dt.setMinutes(dt.getMinutes() + 30);
      suggestions.push({ label: 'In 30 mins',  value: dt.toISOString().slice(0,16) });
    }

    // Tomorrow morning default
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    suggestions.push({ label: 'Tomorrow 9am', value: tomorrow.toISOString().slice(0,16) });

    return suggestions;
  }

  /* ── Productivity analysis ───────────────────────────────────────── */
  function analyseProductivity(rems) {
    if (!rems.length) return 'No reminders yet. Start adding tasks to track productivity.';

    const stats    = RemindersUtils.getStats(rems);
    const rate     = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
    const lines    = [];

    lines.push(`Completion rate: ${rate}% (${stats.done}/${stats.total} tasks done)`);

    if (stats.overdue > 0) {
      lines.push(`⚠ ${stats.overdue} overdue task${stats.overdue > 1 ? 's' : ''} need attention.`);
    }
    if (stats.high > 0) {
      lines.push(`🔴 ${stats.high} high-priority task${stats.high > 1 ? 's' : ''} pending.`);
    }

    if (rate >= 80) lines.push('Excellent productivity! You are on top of things.');
    else if (rate >= 50) lines.push('Good progress. Keep focusing on high-priority items first.');
    else if (stats.total > 0) lines.push('Consider tackling a few quick wins to build momentum.');

    return lines.join('\n');
  }

  /* ── Context-aware acknowledgement ──────────────────────────────── */
  function generateAck(reminder, isNew = true) {
    if (!isNew) {
      return RemindersUtils.isOverdue(reminder)
        ? `⚠ "${reminder.text}" is overdue. Want to reschedule?`
        : `Reminder "${reminder.text}" is still pending.`;
    }

    const timeStr = reminder.time
      ? ` at ${RemindersUtils.formatDueTime(reminder.time)}`
      : '';
    const priStr  = reminder.priority === 'high' ? ' (marked HIGH priority)' : '';

    return `Got it — "${reminder.text}"${timeStr}${priStr}. Press + ADD to confirm.`;
  }

  /* ── Due-reminder voice notification ─────────────────────────────── */
  function dueAlertText(reminder) {
    const pref = reminder.priority === 'high' ? 'Urgent reminder: ' : 'Reminder: ';
    return pref + reminder.text + '.';
  }

  return {
    inferPriority,
    cleanTaskText,
    extractTask,
    suggestSchedule,
    analyseProductivity,
    generateAck,
    dueAlertText,
  };
})();

window.RemindersAI = RemindersAI;
