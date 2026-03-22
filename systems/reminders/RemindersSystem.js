/**
 * JARVIS RemindersSystem — Task management with AI-powered scheduling.
 * Depends on: RemindersUtils, RemindersAI, StateManager, VoiceEngine, Toast
 */
'use strict';

const RemindersSystem = (() => {
  const C = () => window.JARVIS_CONFIG;
  let checkTimer = null;

  function init() {
    if (StateManager.isInit('reminders')) return;
    StateManager.setInit('reminders');

    $id('badrem').onclick   = addReminder;
    $id('remtxt').onkeydown = e => { if (e.key === 'Enter') addReminder(); };

    render();
    clearInterval(checkTimer);
    checkTimer = setInterval(checkDue, C().refresh.reminders);
    checkDue();
  }

  function addReminder() {
    const rawText  = ($id('remtxt')?.value || '').trim();
    if (!rawText) { Toast.show('Please enter reminder text.', 'warning'); return; }

    // AI-powered extraction: infer priority, parse natural time from full text
    const extracted = RemindersAI.extractTask(rawText);
    const manualTime = $id('remdtm')?.value || null;
    const time     = manualTime || extracted.time;
    const priority = ($id('rempri')?.value) || extracted.priority;

    const reminder = RemindersUtils.createReminder(extracted.text || rawText, time, priority);
    if (!reminder) { Toast.show('Could not create reminder.', 'error'); return; }

    const all = RemindersUtils.loadAll();
    all.push(reminder);
    RemindersUtils.saveAll(all);

    // Clear form
    const rt = $id('remtxt'); if (rt) rt.value = '';
    const rd = $id('remdtm'); if (rd) rd.value = '';

    render();

    // AI acknowledgement
    const ack = RemindersAI.generateAck(reminder, true);
    Toast.show('Reminder added.', 'success');
    VoiceEngine.speak(ack);

    // Productivity insight after every 5th reminder
    const stats = RemindersUtils.getStats(RemindersUtils.loadAll());
    if (stats.total > 0 && stats.total % 5 === 0) {
      const insight = RemindersAI.analyseProductivity(RemindersUtils.loadAll());
      setTimeout(() => window.ChatEngine?.jarvisRespond(insight), 1500);
    }

    EventBus.emit(EventBus.EVENTS.REM_ADDED, { count: all.length });
  }

  function render() {
    const list = $id('remlist'); if (!list) return;
    const rems = RemindersUtils.sortReminders(RemindersUtils.loadAll());

    if (!rems.length) {
      list.innerHTML =
        '<div style="color:var(--t2);font-family:var(--fmo);font-size:11px;text-align:center;padding:24px 0">NO ACTIVE REMINDERS</div>';
      return;
    }

    const frag = document.createDocumentFragment();
    rems.forEach(r => {
      const overdue  = RemindersUtils.isOverdue(r);
      const dueSoon  = RemindersUtils.isDueSoon(r, 5 * 60 * 1000);
      const timeStr  = RemindersUtils.formatDueTime(r.time);
      const priClass = RemindersUtils.priorityClass(r.priority);

      const item = mkEl('div', `ritem ${priClass}${r.done ? ' done' : ''}`);
      item.innerHTML =
        `<div class="rchk" title="Mark done">✓</div>` +
        `<div class="rbody">` +
          `<div class="rtxt">${esc(r.text)}</div>` +
          `<div class="rtme"${overdue ? ' style="color:var(--re)"' : dueSoon ? ' style="color:var(--ye)"' : ''}>` +
            `${esc(timeStr)}` +
            `${overdue ? ' ⚠ OVERDUE' : dueSoon ? ' ⏰ DUE SOON' : ''}` +
          `</div>` +
        `</div>` +
        `<button class="rdel" title="Delete">✕</button>`;

      item.querySelector('.rchk').addEventListener('click', () => {
        const all = RemindersUtils.loadAll();
        const rem = all.find(x => x.id === r.id);
        if (rem) { rem.done = !rem.done; RemindersUtils.saveAll(all); render(); }
      });
      item.querySelector('.rdel').addEventListener('click', () => {
        const all = RemindersUtils.loadAll().filter(x => x.id !== r.id);
        RemindersUtils.saveAll(all);
        render();
        Toast.show('Reminder removed.', 'info');
      });

      frag.appendChild(item);
    });

    list.innerHTML = '';
    list.appendChild(frag);
  }

  function checkDue() {
    const rems    = RemindersUtils.loadAll();
    let changed   = false;

    rems.forEach(r => {
      if (RemindersUtils.isDueSoon(r, 60000)) {
        const alertText = RemindersAI.dueAlertText(r);
        Toast.show(`🔔 ${alertText}`, 'warning', 8000);
        VoiceEngine.speak(alertText);
        r.done  = true;
        changed = true;
        EventBus.emit(EventBus.EVENTS.REM_DUE, { reminder: r });
      }
    });

    if (changed) { RemindersUtils.saveAll(rems); render(); }
  }

  // Public API: pre-fill form from AI chat extraction
  function prefill(text, datetime) {
    const rt = $id('remtxt'); if (rt && text) rt.value = text;
    const rd = $id('remdtm'); if (rd && datetime) rd.value = datetime;
  }

  return { init, render, prefill };
})();

window.RemindersSystem = RemindersSystem;
