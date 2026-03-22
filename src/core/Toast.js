/**
 * JARVIS Toast Notification System
 */
'use strict';

const Toast = (() => {
  const ICONS = { success:'✓', error:'✕', warning:'⚠', info:'ⓘ' };

  function show(msg, type = 'info', duration = 4500) {
    const area = $id('toasts');
    if (!area) return;

    const t = mkEl('div', `tst tst-${type}`);
    t.innerHTML =
      `<span class="tst-icon">${ICONS[type] || ICONS.info}</span>` +
      `<span class="tst-msg">${esc(msg)}</span>` +
      `<span class="tst-x" role="button" aria-label="Dismiss">✕</span>`;

    t.querySelector('.tst-x').addEventListener('click', () => dismiss(t));
    area.appendChild(t);

    // Animate in
    requestAnimationFrame(() => t.classList.add('tst-visible'));

    setTimeout(() => dismiss(t), duration);
  }

  function dismiss(el) {
    el.classList.remove('tst-visible');
    el.classList.add('tst-leaving');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 500); // Fallback
  }

  // Listen on EventBus
  EventBus?.on(EventBus.EVENTS.TOAST, ({ msg, type, duration }) =>
    show(msg, type, duration)
  );

  return { show, dismiss };
})();

window.Toast = Toast;
