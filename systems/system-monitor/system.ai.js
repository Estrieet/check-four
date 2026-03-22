/**
 * JARVIS — systems/system-monitor/system.ai.js
 * System AI: health scoring, anomaly detection, performance prediction,
 * bottleneck diagnosis, and natural-language system reports.
 */
'use strict';

const SystemAI = (() => {

  /* ── Health score (0-100) ─────────────────────────────────────────── */
  function healthScore(cpu, mem, disk) {
    // Weighted: CPU 40%, MEM 40%, DISK 20%
    const cpuScore  = Math.max(0, 100 - cpu  * 1.2);
    const memScore  = Math.max(0, 100 - mem  * 1.2);
    const diskScore = Math.max(0, 100 - disk * 1.0);
    return Math.round(cpuScore * 0.4 + memScore * 0.4 + diskScore * 0.2);
  }

  function healthLabel(score) {
    if (score >= 85) return { label: 'Excellent',  color: 'var(--gr)' };
    if (score >= 70) return { label: 'Good',        color: 'var(--gr)' };
    if (score >= 50) return { label: 'Fair',        color: 'var(--ye)' };
    if (score >= 30) return { label: 'Degraded',    color: 'var(--ye)' };
    return             { label: 'Critical',    color: 'var(--re)' };
  }

  /* ── Anomaly detection ────────────────────────────────────────────── */
  function detectAnomalies(history, current) {
    const alerts = [];
    if (!history.length) return alerts;

    const cpuStats = SystemUtils.calcStats(history, 'cpu');
    const memStats = SystemUtils.calcStats(history, 'mem');

    // CPU spike detection
    if (current.cpu > cpuStats.avg + 25) {
      alerts.push({ severity:'warning', message:`CPU spike: ${current.cpu}% (avg ${cpuStats.avg}%)` });
    }
    if (current.cpu > 88) {
      alerts.push({ severity:'critical', message:`CPU critical: ${current.cpu}%` });
    }

    // Memory pressure
    if (current.mem > 85) {
      alerts.push({ severity:'warning', message:`High memory usage: ${current.mem}%` });
    }
    if (current.mem > memStats.avg + 20) {
      alerts.push({ severity:'info', message:`Memory increased ${current.mem - memStats.avg}% above average` });
    }

    // Disk near full
    if (current.disk > 90) {
      alerts.push({ severity:'critical', message:`Disk near capacity: ${current.disk}%` });
    }

    return alerts;
  }

  /* ── Bottleneck identifier ──────────────────────────────────────── */
  function identifyBottleneck(cpu, mem, disk) {
    const issues = [];
    if (cpu  > 80) issues.push({ resource: 'CPU',  value: cpu,  severity: cpu > 90 ? 'critical' : 'warning' });
    if (mem  > 80) issues.push({ resource: 'RAM',  value: mem,  severity: mem > 90 ? 'critical' : 'warning' });
    if (disk > 85) issues.push({ resource: 'Disk', value: disk, severity: disk > 95 ? 'critical' : 'warning' });
    if (!issues.length) return null;
    return issues.sort((a,b) => b.value - a.value)[0];
  }

  /* ── Performance trend ──────────────────────────────────────────── */
  function predictTrend(history, key) {
    if (history.length < 10) return 'stable';
    const recent = history.slice(-10).map(h => h[key]);
    const early  = recent.slice(0, 5).reduce((a,b) => a+b, 0) / 5;
    const late   = recent.slice(5).reduce((a,b) => a+b, 0)  / 5;
    const delta  = late - early;
    if (delta >  8) return 'rising';
    if (delta < -8) return 'falling';
    return 'stable';
  }

  /* ── Natural-language report ─────────────────────────────────────── */
  function generateReport(current, history, startTime) {
    const { cpu, mem, disk } = current;
    const score     = healthScore(cpu, mem, disk);
    const health    = healthLabel(score);
    const uptime    = SystemUtils.formatUptime(startTime);
    const anomalies = detectAnomalies(history, current);
    const bottleneck = identifyBottleneck(cpu, mem, disk);
    const cpuTrend   = predictTrend(history, 'cpu');
    const memTrend   = predictTrend(history, 'mem');
    const netInfo    = SystemUtils.collectNetworkInfo();

    const lines = [
      `System Health: ${health.label} (${score}/100)`,
      `Uptime: ${uptime}`,
      `CPU: ${cpu}% (${cpuTrend}) | RAM: ${mem}% (${memTrend}) | Disk: ${disk}%`,
    ];

    if (netInfo) {
      lines.push(`Network: ${netInfo.type.toUpperCase()} — ${netInfo.downlink}, RTT ${netInfo.rtt}`);
    }

    if (bottleneck) {
      lines.push(`⚠ Bottleneck: ${bottleneck.resource} at ${bottleneck.value}%`);
    }

    anomalies.forEach(a => {
      const icon = a.severity === 'critical' ? '🔴' : a.severity === 'warning' ? '⚠' : 'ℹ';
      lines.push(`${icon} ${a.message}`);
    });

    if (!bottleneck && !anomalies.length) {
      lines.push('✓ All metrics within normal range.');
    }

    return lines.join('\n');
  }

  /* ── Voice-friendly summary ──────────────────────────────────────── */
  function voiceSummary(current, history) {
    const { cpu, mem, disk } = current;
    const score   = healthScore(cpu, mem, disk);
    const health  = healthLabel(score);
    const bneck   = identifyBottleneck(cpu, mem, disk);
    const trend   = predictTrend(history, 'cpu');

    let speech = `System health is ${health.label}. CPU at ${cpu} percent, RAM at ${mem} percent.`;

    if (bneck) {
      speech += ` Warning: ${bneck.resource} is under pressure at ${bneck.value} percent.`;
    } else {
      speech += ` All metrics nominal.`;
    }

    if (trend === 'rising') speech += ' CPU usage is trending upward.';

    return speech;
  }

  return {
    healthScore,
    healthLabel,
    detectAnomalies,
    identifyBottleneck,
    predictTrend,
    generateReport,
    voiceSummary,
  };
})();

window.SystemAI = SystemAI;
