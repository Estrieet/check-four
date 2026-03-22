/**
 * J.A.R.V.I.S EnvironmentSystem — Facility sensor map.
 * Self-contained: renders animated sensor nodes and network.
 * Connects to main via: StateManager
 */
'use strict';

const EnvironmentSystem = (() => {
  let pulseTimer = null;
  const NODES = [
    { id:'mainframe', label:'MAINFRAME', x:50,  y:50,  status:'active' },
    { id:'sensorA',   label:'SENSOR A',  x:18,  y:20,  status:'active' },
    { id:'sensorB',   label:'SENSOR B',  x:82,  y:20,  status:'active' },
    { id:'sensorC',   label:'SENSOR C',  x:18,  y:80,  status:'active' },
    { id:'sensorD',   label:'SENSOR D',  x:82,  y:80,  status:'active' },
    { id:'perimeter', label:'PERIMETER', x:50,  y:12,  status:'active' },
    { id:'gateway',   label:'GATEWAY',   x:50,  y:88,  status:'active' },
    { id:'power',     label:'POWER',     x:12,  y:50,  status:'active' },
    { id:'comms',     label:'COMMS',     x:88,  y:50,  status:'active' },
  ];

  function init() {
    if (StateManager.isInit('environment')) return;
    StateManager.setInit('environment');
    renderMap();
    startPulse();
  }

  function renderMap() {
    const map = $id('envmap'); if (!map) return;
    map.innerHTML =
      '<div class="envmap-grid"></div>' +
      '<div class="env-ring r1"></div>' +
      '<div class="env-ring r2"></div>' +
      '<div class="env-ring r3"></div>';

    // Draw connection lines via SVG
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    NODES.slice(1).forEach(n => {
      const line = document.createElementNS('http://www.w3.org/2000/svg','line');
      line.setAttribute('x1','50%'); line.setAttribute('y1','50%');
      line.setAttribute('x2', n.x+'%'); line.setAttribute('y2', n.y+'%');
      line.setAttribute('stroke','rgba(0,212,255,.12)');
      line.setAttribute('stroke-width','1');
      line.setAttribute('stroke-dasharray','4 4');
      svg.appendChild(line);
    });
    map.appendChild(svg);

    NODES.forEach(node => {
      const el = document.createElement('div');
      el.className  = `env-node ${node.status}`;
      el.id         = 'node-' + node.id;
      el.style.left = node.x + '%';
      el.style.top  = node.y + '%';
      el.style.transform = 'translate(-50%,-50%)';
      el.style.animationDelay = (Math.random() * 2) + 's';
      el.title = node.label;

      const lbl = document.createElement('div');
      lbl.className      = 'env-label';
      lbl.textContent    = node.label;
      lbl.style.left     = node.x + '%';
      lbl.style.top      = node.y + '%';
      lbl.style.position = 'absolute';
      lbl.style.transform = 'translate(-50%, 8px)';

      map.appendChild(el);
      map.appendChild(lbl);
    });

    const statusEl = $id('envstatus');
    if (statusEl) {
      const active = NODES.filter(n => n.status==='active').length;
      statusEl.textContent = `${active}/${NODES.length} NODES ACTIVE — ALL SENSORS NOMINAL`;
    }
  }

  function startPulse() {
    clearInterval(pulseTimer);
    pulseTimer = setInterval(() => {
      document.querySelectorAll('.env-node').forEach(n => {
        n.style.animationDelay = (Math.random()*2) + 's';
      });
    }, 6000);
  }

  return { init };
})();

window.EnvironmentSystem = EnvironmentSystem;
