/**
 * JARVIS Modal System — Pop-out windows and detail views.
 */
'use strict';

const Modal = (() => {
  let currentUrl = null;

  function open(title, html, url = null) {
    setTxt('modtit', title.toUpperCase());
    setHTML('modbody', html || '');
    currentUrl = url;

    const tabBtn = $id('bmodt');
    if (tabBtn) tabBtn.style.display = url ? 'inline-flex' : 'none';

    showEl('modover');
    StateManager.set('modalOpen', true);
    StateManager.set('modalUrl',  url);
    EventBus.emit(EventBus.EVENTS.MODAL_OPEN, { title, url });
  }

  function openPanel(panelId) {
    const panel  = $id('panel-' + panelId);
    const title  = panel?.querySelector('.ptit')?.textContent || panelId;
    const body   = $id(panelId + '-body') || panel?.querySelector('.pbody');
    if (!body) return;

    // Clone panel body content into modal
    const clone = body.cloneNode(true);
    // Re-inject into a scrollable container
    open(title, `<div style="padding:8px">${clone.innerHTML}</div>`);
  }

  function openExternal(url, title = 'External Resource') {
    if (!url || url === '#') { Toast.show('No URL available.', 'warning'); return; }

    let safeUrl;
    try {
      const u = new URL(url.startsWith('http') ? url : 'https://' + url);
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
      safeUrl = u.href;
    } catch {
      Toast.show('Invalid URL.', 'error');
      return;
    }

    open(
      title.slice(0, 50),
      `<div style="display:flex;flex-direction:column;height:100%;gap:8px;padding:10px">
        <div style="font-family:var(--fmo);font-size:10px;color:var(--t2);word-break:break-all">${esc(safeUrl)}</div>
        <iframe
          src="${esc(safeUrl)}"
          style="flex:1;border:1px solid var(--b0);border-radius:4px;background:#fff;min-height:400px"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          loading="lazy"
          referrerpolicy="no-referrer">
        </iframe>
      </div>`,
      safeUrl
    );
    $id('modbody').style.cssText =
      'display:flex;flex-direction:column;height:calc(100% - 44px);padding:0;overflow:hidden';
  }

  function close() {
    hideEl('modover');
    setHTML('modbody', '');
    StateManager.set('modalOpen', false);
    EventBus.emit(EventBus.EVENTS.MODAL_CLOSE, {});
  }

  function init() {
    $id('bmodc')?.addEventListener('click', close);
    $id('bmodt')?.addEventListener('click', () => {
      if (currentUrl) window.open(currentUrl, '_blank');
      else close();
    });
    $id('modover')?.addEventListener('click', e => {
      if (e.target === $id('modover')) close();
    });
  }

  return { open, openPanel, openExternal, close, init };
})();

window.Modal = Modal;
