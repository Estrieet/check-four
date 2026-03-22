/**
 * JARVIS SystemMonitor — Real-time hardware metrics with AI health scoring.
 * Depends on: SystemUtils, SystemAI, StateManager, EventBus, Toast
 */
'use strict';

const SystemMonitor = (() => {
  const C = () => window.JARVIS_CONFIG;
  let tickTimer            = null;
  let alertCooldowns       = { cpu: 0, mem: 0, disk: 0 };

  async function init() {
    if (StateManager.isInit('system')) return;
    StateManager.setInit('system');

    renderStaticInfo();
    initRings();
    tick();

    clearInterval(tickTimer);
    tickTimer = setInterval(tick, C().refresh.system);
  }

  function renderStaticInfo() {
    const info = SystemUtils.getStaticInfo();
    const net  = SystemUtils.collectNetworkInfo();
    const si   = $id('syinfo');
    if (!si) return;

    const rows = [
      ['Platform',   info.platform],
      ['Browser',    info.browser],
      ['Resolution', info.resolution],
      ['Cores',      info.cores],
      ['Est. RAM',   info.ram],
      ['Network',    net ? `${net.type.toUpperCase()} ${net.downlink}` : 'Unknown'],
      ['Uptime',     '—'],
    ];

    si.innerHTML = rows.map(([k, v]) =>
      `<div class="syrow">` +
        `<span class="k">${k}</span>` +
        `<span class="v" id="sv_${k.replace(/[\s.]/g,'')}">${esc(String(v))}</span>` +
      `</div>`
    ).join('');
  }

  function initRings() {
    mkRingChart('rcpu', 0, SystemUtils.getRingColor('cpu',  0));
    mkRingChart('rmem', 0, SystemUtils.getRingColor('mem',  0));
    mkRingChart('rdsk', 0, SystemUtils.getRingColor('disk', 0));
  }

  function tick() {
    const { cpu, mem, disk } = collectMetrics();

    // Update rings
    updateRing('rcpu', cpu);
    updateRing('rmem', mem);
    updateRing('rdsk', disk);

    // Update labels (single call each)
    setTxt('vcpu',    cpu  + '%');
    setTxt('vmem',    mem  + '%');
    setTxt('vdsk',    disk + '%');
    setTxt('cpumini', cpu  + '%');
    setTxt('memmini', mem  + '%');

    // Colour-code status bar
    const cpuEl = $id('cpumini');
    if (cpuEl) cpuEl.style.color = cpu > 80 ? 'var(--re)' : cpu > 60 ? 'var(--ye)' : '';

    // Uptime
    setTxt('sv_Uptime', SystemUtils.formatUptime(StateManager.get('startTime') || Date.now()));

    // Push to history
    const history = StateManager.get('system.history');
    SystemUtils.pushHistory(history, { cpu, mem, disk, ts: Date.now() }, 40);
    StateManager.set('system.cpu',  cpu);
    StateManager.set('system.mem',  mem);
    StateManager.set('system.disk', disk);

    renderHistoryChart(history);

    // AI anomaly detection + cooldown-gated alerts
    const anomalies = SystemAI.detectAnomalies(history, { cpu, mem, disk });
    const now = Date.now();
    anomalies.forEach(a => {
      const key = a.message.toLowerCase().includes('cpu') ? 'cpu'
                : a.message.toLowerCase().includes('mem') ? 'mem' : 'disk';
      if (now > (alertCooldowns[key] || 0)) {
        Toast.show(a.message, a.severity === 'critical' ? 'error' : 'warning');
        alertCooldowns[key] = now + 30000;
      }
    });

    // AI health score in panel title
    const score   = SystemAI.healthScore(cpu, mem, disk);
    const health  = SystemAI.healthLabel(score);
    const titleEl = document.querySelector('#panel-system .ptit');
    if (titleEl) {
      titleEl.textContent = `SYSTEM DIAGNOSTICS — ${health.label.toUpperCase()} (${score}/100)`;
      titleEl.style.color = health.color;
    }

    EventBus.emit(EventBus.EVENTS.SYSTEM_TICK, { cpu, mem, disk, score });
  }

  function collectMetrics() {
    // CPU — simulate with realistic drift
    let cpu = StateManager.get('system.cpu') || 28;
    cpu += (Math.random() - 0.45) * 9;
    cpu  = Math.max(5, Math.min(97, cpu));

    // Memory — real Chrome heap data when available
    const realMem = SystemUtils.collectMemory();
    let mem;
    if (realMem !== null) {
      mem = realMem;
    } else {
      mem = (StateManager.get('system.mem') || 40) + (Math.random() - 0.5) * 3;
      mem = Math.max(10, Math.min(95, mem));
    }

    // Disk — simulated
    let disk = StateManager.get('system.disk') || 64;
    disk += (Math.random() - 0.5) * 0.6;
    disk  = Math.max(35, Math.min(93, disk));

    return { cpu: Math.round(cpu), mem: Math.round(mem), disk: Math.round(disk) };
  }

  function renderHistoryChart(history) {
    if (history.length < 2) return;
    const labels = history.map((_, i) => i === history.length - 1 ? 'Now' : '');
    mkLineChart('syhist', labels, [
      { label:'CPU', data: history.map(h => h.cpu), borderColor:'rgba(127,187,240,.75)', backgroundColor:'transparent', fill:false, tension:.4, borderWidth:1.5, pointRadius:0 },
      { label:'MEM', data: history.map(h => h.mem), borderColor:'rgba(63,185,80,.6)',   backgroundColor:'transparent', fill:false, tension:.4, borderWidth:1.5, pointRadius:0 },
    ], { animation: { duration: 0 } });
  }

  return { init };
})();

window.SystemMonitor = SystemMonitor;
