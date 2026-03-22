/**
 * JARVIS — systems/markets/markets.ai.js
 * Markets AI: trend analysis, volatility scoring, portfolio signals,
 * price momentum detection, and natural-language market summaries.
 */
'use strict';

const MarketsAI = (() => {

  /* ── Trend classification ─────────────────────────────────────────── */
  function classifyTrend(prices) {
    if (!prices?.length) return 'unknown';
    const first = prices[0], last = prices[prices.length - 1];
    const pct   = ((last - first) / first) * 100;

    if (pct >  10) return 'strong_bull';
    if (pct >   3) return 'bull';
    if (pct >  -3) return 'sideways';
    if (pct > -10) return 'bear';
    return 'strong_bear';
  }

  function trendLabel(trend) {
    const map = {
      strong_bull: '🚀 Strong Uptrend',
      bull:        '📈 Uptrend',
      sideways:    '➡ Sideways',
      bear:        '📉 Downtrend',
      strong_bear: '⬇ Strong Downtrend',
      unknown:     '— No Data',
    };
    return map[trend] || '—';
  }

  /* ── Volatility ──────────────────────────────────────────────────── */
  function calcVolatility(prices) {
    if (!prices || prices.length < 5) return 0;
    const returns = [];
    for (let i = 1; i < prices.length; i++) {
      returns.push((prices[i] - prices[i-1]) / prices[i-1]);
    }
    const mean = returns.reduce((a,b) => a+b, 0) / returns.length;
    const variance = returns.reduce((a,b) => a + Math.pow(b - mean, 2), 0) / returns.length;
    return Math.sqrt(variance) * 100; // expressed as %
  }

  function volatilityLabel(vol) {
    if (vol < 1)  return 'low';
    if (vol < 3)  return 'moderate';
    if (vol < 6)  return 'high';
    return 'extreme';
  }

  /* ── Momentum ─────────────────────────────────────────────────────── */
  function calcMomentum(prices, window = 14) {
    if (!prices || prices.length < window + 1) return 0;
    const recent = prices.slice(-window);
    const start  = prices[prices.length - window - 1];
    const end    = recent[recent.length - 1];
    return ((end - start) / start) * 100;
  }

  /* ── Support / resistance detection ──────────────────────────────── */
  function findKeyLevels(prices) {
    if (!prices?.length) return { support: null, resistance: null };
    const max  = Math.max(...prices);
    const min  = Math.min(...prices);
    const last = prices[prices.length - 1];
    return {
      support:    parseFloat(min.toFixed(2)),
      resistance: parseFloat(max.toFixed(2)),
      position:   ((last - min) / (max - min) * 100).toFixed(0) + '% of range',
    };
  }

  /* ── Market signal generator ─────────────────────────────────────── */
  function generateSignal(priceData, history) {
    if (!priceData || !history?.length) return { signal: 'hold', reason: 'insufficient data' };

    const trend    = classifyTrend(history);
    const vol      = calcVolatility(history);
    const momentum = calcMomentum(history);
    const change24 = priceData.usd_24h_change || 0;

    let signal = 'hold';
    const reasons = [];

    if (trend === 'strong_bull' && momentum > 5 && change24 > 3) {
      signal = 'bullish_momentum';
      reasons.push('strong upward momentum');
    } else if (trend === 'strong_bear' && momentum < -5 && change24 < -3) {
      signal = 'bearish_momentum';
      reasons.push('strong downward pressure');
    } else if (vol > 5) {
      signal = 'volatile';
      reasons.push('extreme volatility detected');
    } else {
      reasons.push('consolidating');
    }

    return { signal, reason: reasons.join(', '), trend, volatility: volatilityLabel(vol), momentum: momentum.toFixed(1) };
  }

  /* ── Natural-language market summary ─────────────────────────────── */
  function generateSummary(allData, historyMap) {
    const assets = MarketsUtils.getAssets();
    const lines  = ['Market Overview:'];

    assets.forEach(asset => {
      const d = allData[asset.id];
      if (!d) return;
      const chg     = d.usd_24h_change || 0;
      const history = historyMap?.[asset.id] || [];
      const trend   = classifyTrend(history);
      const dir     = chg >= 0 ? 'up' : 'down';
      const price   = MarketsUtils.formatPrice(d.usd);
      lines.push(`${asset.sym}: ${price} ${dir} ${Math.abs(chg).toFixed(1)}% — ${trendLabel(trend)}`);
    });

    // Market-wide sentiment
    const changes = assets
      .map(a => allData[a.id]?.usd_24h_change || 0)
      .filter(Boolean);
    if (changes.length) {
      const avgChange = changes.reduce((a,b) => a+b, 0) / changes.length;
      const sentiment = avgChange > 2 ? 'broadly bullish' : avgChange < -2 ? 'broadly bearish' : 'mixed';
      lines.push(`\nOverall sentiment: ${sentiment} (avg ${avgChange >= 0 ? '+' : ''}${avgChange.toFixed(1)}% / 24h).`);
    }

    return lines.join('\n');
  }

  /* ── Voice-friendly single-asset briefing ────────────────────────── */
  function voiceBriefing(asset, priceData, history) {
    if (!priceData) return `No data available for ${asset.name}.`;
    const chg   = priceData.usd_24h_change || 0;
    const dir   = chg >= 0 ? 'up' : 'down';
    const price = Math.round(priceData.usd).toLocaleString();
    const trend = history?.length ? classifyTrend(history) : 'unknown';
    const vol   = history?.length ? volatilityLabel(calcVolatility(history)) : '';

    return `${asset.name} is at ${price} dollars, ${dir} ${Math.abs(chg).toFixed(1)} percent. ` +
           `7-day trend: ${trendLabel(trend)}.` +
           (vol ? ` Volatility is ${vol}.` : '');
  }

  return {
    classifyTrend,
    trendLabel,
    calcVolatility,
    volatilityLabel,
    calcMomentum,
    findKeyLevels,
    generateSignal,
    generateSummary,
    voiceBriefing,
  };
})();

window.MarketsAI = MarketsAI;
