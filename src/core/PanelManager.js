/**
 * J.A.R.V.I.S PanelManager — Handles all panel show/hide/refresh.
 * Uses event delegation. Maps panel IDs to system modules.
 * All new panels (security, environment, compute) registered here.
 */
'use strict';

const PanelManager = (() => {
  const MODULE_MAP = {
    weather:     'WeatherSystem',
    news:        'NewsSystem',
    stocks:      'MarketsSystem',
    system:      'SystemMonitor',
    reminders:   'RemindersSystem',
    lab:         'LabSystem',
    security:    'SecuritySystem',
    environment: 'EnvironmentSystem',
    compute:     'ComputeSystem',
  };

  const STATE_KEY_MAP = {
    weather:     'weather',
    news:        'news',
    stocks:      'markets',
    system:      'system',
    reminders:   'reminders',
    lab:         'lab',
    security:    'security',
    environment: 'environment',
    compute:     'compute',
  };

  function callModuleInit(panelId) {
    const stateKey = STATE_KEY_MAP[panelId];
    const modName  = MODULE_MAP[panelId];
    if (!modName) return;
    if (stateKey && StateManager.isInit(stateKey)) return;
    const mod = window[modName];
    if (mod?.init) mod.init();
  }

  function showPanel(panelId) {
    const panel = $id('panel-' + panelId);
    if (!panel) return;
    panel.classList.remove('hidden');
    panel.classList.add('focused');
    $qa('.sbtn').forEach(b => b.classList.remove('on'));
    $q(`.sbtn[data-panel="${panelId}"]`)?.classList.add('on');
    callModuleInit(panelId);
    StateManager.get('activePanels').add(panelId);
    EventBus.emit(EventBus.EVENTS.PANEL_SHOW, { id: panelId });
  }

  function hidePanel(panelId) {
    const panel = $id('panel-' + panelId);
    if (!panel) return;
    panel.classList.add('hidden');
    panel.classList.remove('focused', 'expanded');
    $q(`.sbtn[data-panel="${panelId}"]`)?.classList.remove('on');
    StateManager.get('activePanels').delete(panelId);
    EventBus.emit(EventBus.EVENTS.PANEL_HIDE, { id: panelId });
  }

  function togglePanel(panelId) {
    const panel = $id('panel-' + panelId);
    if (!panel) return;
    panel.classList.contains('hidden') ? showPanel(panelId) : hidePanel(panelId);
  }

  function refreshPanel(panelId) {
    const stateKey = STATE_KEY_MAP[panelId];
    if (stateKey) StateManager.setInit(stateKey, false);
    callModuleInit(panelId);
    EventBus.emit(EventBus.EVENTS.PANEL_REFRESH, { id: panelId });
    Toast.show(panelId.charAt(0).toUpperCase() + panelId.slice(1) + ' refreshed.', 'info');
  }

  function initControls() {
    const grid = $id('pgrid');
    if (!grid) return;

    grid.addEventListener('click', e => {
      const ctrl = e.target.closest('.pctrl');
      if (!ctrl) return;
      e.stopPropagation();
      const panel   = ctrl.closest('.panel');
      const action  = ctrl.dataset.action;
      if (!panel || !action) return;
      const panelId = panel.dataset.panel;
      switch (action) {
        case 'expand':   panel.classList.toggle('expanded'); break;
        case 'minimize': hidePanel(panelId);                 break;
        case 'refresh':  refreshPanel(panelId);              break;
        case 'popout':   Modal.openPanel(panelId);           break;
      }
    });

    grid.addEventListener('mousedown', e => {
      const panel = e.target.closest('.panel');
      if (!panel) return;
      $qa('.panel').forEach(p => p.classList.remove('focused'));
      panel.classList.add('focused');
    });

    $qa('.sbtn[data-panel]').forEach(btn => {
      btn.addEventListener('click', () => togglePanel(btn.dataset.panel));
    });
  }

  return { showPanel, hidePanel, togglePanel, refreshPanel, initControls };
})();

window.PanelManager = PanelManager;
