/**
 * J.A.R.V.I.S SecuritySystem — Threat monitoring and encryption display.
 * Self-contained: manages its own state, renders its own panel.
 * Connects to main via: StateManager, EventBus, Toast
 */
'use strict';

const SecuritySystem = (() => {
  const C = () => window.JARVIS_CONFIG;
  let timer = null;

  const THREAT_SCENARIOS = [
    { level:'low',  label:'Port Scan Detected',         detail:'Inbound probe on port 8080 — blocked by firewall. Source logged.' },
    { level:'low',  label:'TLS Handshake Completed',    detail:'New session established. TLS 1.3 with ECDHE key exchange. All clear.' },
    { level:'med',  label:'Unusual Request Pattern',    detail:'Rapid sequential requests detected — rate limiting engaged automatically.' },
    { level:'low',  label:'Certificate Integrity Check',detail:'SSL certificate verified. Valid for 341 days. No anomalies.' },
    { level:'low',  label:'Session Keys Rotated',       detail:'AES-256-GCM session keys refreshed. Forward secrecy maintained.' },
    { level:'low',  label:'Firewall Rules Updated',     detail:'47 active rules. All inbound channels nominal.' },
    { level:'med',  label:'External Probe Attempt',     detail:'3 connection attempts blocked from external IP. Logged and reported.' },
    { level:'low',  label:'Entropy Check Passed',       detail:'Random number generator entropy pool: sufficient.' },
    { level:'low',  label:'Memory Scan Complete',       detail:'No suspicious processes detected in active memory space.' },
  ];

  const ENCRYPT_LABELS = ['AES-256-GCM ✓','TLS 1.3 ✓','ECDHE ✓','SHA-3-512 ✓','Forward Secrecy ✓'];
  let encIdx = 0;

  function init() {
    if (StateManager.isInit('security')) return;
    StateManager.setInit('security');
    renderScore();
    renderEvents();
    startEncryptionRotation();
    clearInterval(timer);
    timer = setInterval(addRandomEvent, 15000 + Math.random() * 10000);
  }

  function computeScore() {
    const events = StateManager.get('security.events') || [];
    const highs  = events.filter(e => e.level==='high').length;
    const meds   = events.filter(e => e.level==='med').length;
    return Math.max(18, 100 - highs*20 - meds*6);
  }

  function renderScore() {
    const score = computeScore();
    StateManager.set('security.score', score);
    const el = $id('threatscore');
    const st = $id('secstatus');
    if (el) {
      el.textContent = `${score}/100`;
      el.style.color = score>80?'var(--gr)':score>50?'var(--ye)':'var(--re)';
    }
    if (st) {
      st.textContent = score>80?'ALL SYSTEMS SECURE — NO ACTIVE THREATS'
                      :score>50?'MINOR ANOMALIES — MONITORING ACTIVE'
                      :'ACTIVE THREATS DETECTED — REVIEW REQUIRED';
    }
  }

  function renderEvents() {
    const list   = $id('threatlist'); if (!list) return;
    const events = StateManager.get('security.events') || [];
    list.innerHTML = '';

    const display = events.length
      ? [...events].reverse().slice(0, 12)
      : [{ level:'low', label:'System Nominal', detail:'No threats detected. All security layers active and monitoring.', ts:Date.now() }];

    const frag = document.createDocumentFragment();
    display.forEach(e => {
      const d  = mkEl('div', `threat-item ${e.level}`);
      const ts = new Date(e.ts||Date.now()).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
      d.innerHTML =
        `<span class="thr-badge ${e.level}">${e.level.toUpperCase()}</span>` +
        `<div class="thr-head">${esc(e.label)}</div>` +
        `<div class="thr-detail">${esc(e.detail)} <span style="color:var(--t2)">[${ts}]</span></div>`;
      frag.appendChild(d);
    });
    list.appendChild(frag);
  }

  function addRandomEvent() {
    const t      = THREAT_SCENARIOS[Math.floor(Math.random()*THREAT_SCENARIOS.length)];
    const events = StateManager.get('security.events') || [];
    events.push({ ...t, ts: Date.now() });
    if (events.length > 20) events.shift();
    StateManager.set('security.events', events);
    renderScore(); renderEvents();
    if (t.level === 'med') Toast.show(`⚠ Security: ${t.label}`, 'warning', 5000);
  }

  function startEncryptionRotation() {
    const el = $id('encline'); if (!el) return;
    setInterval(() => { el.textContent = ENCRYPT_LABELS[encIdx % ENCRYPT_LABELS.length]; encIdx++; }, 2800);
  }

  return { init };
})();

window.SecuritySystem = SecuritySystem;
