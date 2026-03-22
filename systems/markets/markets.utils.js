/**
 * JARVIS — systems/markets/markets.utils.js
 * Markets-specific utilities: asset registry, price formatting,
 * chart sampling, and mock-data fallback generation.
 */
'use strict';

const MarketsUtils = (() => {

  /* ── Asset registry ─────────────────────────────────────────────── */
  const ASSETS = [
    { id:'bitcoin',   sym:'BTC',  name:'Bitcoin',   color:'rgba(247,147,26,.9)',  glow:'rgba(247,147,26,.15)' },
    { id:'ethereum',  sym:'ETH',  name:'Ethereum',  color:'rgba(98,126,234,.9)',  glow:'rgba(98,126,234,.15)' },
    { id:'solana',    sym:'SOL',  name:'Solana',    color:'rgba(20,241,149,.9)',  glow:'rgba(20,241,149,.15)' },
    { id:'cardano',   sym:'ADA',  name:'Cardano',   color:'rgba(0,51,173,.9)',    glow:'rgba(0,51,173,.15)'   },
    { id:'dogecoin',  sym:'DOGE', name:'Dogecoin',  color:'rgba(195,158,27,.9)',  glow:'rgba(195,158,27,.15)' },
    { id:'chainlink', sym:'LINK', name:'Chainlink', color:'rgba(55,91,210,.9)',   glow:'rgba(55,91,210,.15)'  },
  ];

  /* ── Reference prices (fallback when API rate-limited) ──────────── */
  const REFERENCE_PRICES = {
    bitcoin:67240, ethereum:3520, solana:175,
    cardano:0.52,  dogecoin:0.14, chainlink:18.4,
  };

  function getAssets()        { return ASSETS; }
  function getAsset(id)       { return ASSETS.find(a => a.id === id) || null; }
  function getAllIds()         { return ASSETS.map(a => a.id).join(','); }
  function getRefPrice(id)    { return REFERENCE_PRICES[id] || 1; }

  /* ── Price formatting ───────────────────────────────────────────── */
  function formatPrice(price) {
    if (price == null || isNaN(price)) return '—';
    const decimals = price >= 1000 ? 0 : price >= 1 ? 2 : 4;
    return '$' + Number(price).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function formatChange(pct) {
    if (pct == null || isNaN(pct)) return '—';
    const sign = pct >= 0 ? '+' : '';
    return sign + Number(pct).toFixed(2) + '%';
  }

  function formatMarketCap(val) {
    if (!val) return '—';
    if (val >= 1e12) return '$' + (val/1e12).toFixed(2) + 'T';
    if (val >= 1e9)  return '$' + (val/1e9).toFixed(1)  + 'B';
    if (val >= 1e6)  return '$' + (val/1e6).toFixed(0)  + 'M';
    return '$' + val.toLocaleString();
  }

  /* ── Mock data generator (used when CoinGecko rate-limits) ──────── */
  function generateMockPrices() {
    const data = {};
    ASSETS.forEach(a => {
      const base = REFERENCE_PRICES[a.id] || 1;
      const drift = (Math.random() - 0.5) * 0.04;
      data[a.id] = {
        usd:            base * (1 + drift),
        usd_24h_change: (Math.random() - 0.4) * 8,
        usd_market_cap: base * 1e9,
      };
    });
    return data;
  }

  function generateMockHistory(assetId, days = 7) {
    const base  = REFERENCE_PRICES[assetId] || 100;
    const count = days * 24;
    const prices = [];
    let price   = base;
    for (let i = 0; i < count; i++) {
      price += (Math.random() - 0.48) * base * 0.008;
      price  = Math.max(base * 0.7, Math.min(base * 1.4, price));
      prices.push(price);
    }
    return prices;
  }

  /* ── Chart data preparation ─────────────────────────────────────── */
  function sampleHistory(prices, targetPoints = 50) {
    if (!prices?.length) return { sampled: [], labels: [] };
    const step    = Math.max(1, Math.floor(prices.length / targetPoints));
    const sampled = prices.filter((_, i) => i % step === 0);
    const labels  = sampled.map((_, i) => {
      const d = Math.round((sampled.length - i) * 7 / sampled.length);
      return d === 0 ? 'Now' : `-${d}d`;
    });
    return { sampled, labels };
  }

  function getTrendColor(prices, opacity = 0.9) {
    if (!prices?.length) return `rgba(127,187,240,${opacity})`;
    const isUp = prices[prices.length-1] >= prices[0];
    return isUp
      ? `rgba(63,185,80,${opacity})`
      : `rgba(248,81,73,${opacity})`;
  }

  /* ── Data validation ─────────────────────────────────────────────── */
  function isValidPriceData(data) {
    return data && typeof data === 'object' &&
           ASSETS.some(a => data[a.id]?.usd > 0);
  }

  function isValidHistoryData(data) {
    return data?.prices?.length >= 10;
  }

  return {
    ASSETS, REFERENCE_PRICES,
    getAssets, getAsset, getAllIds, getRefPrice,
    formatPrice, formatChange, formatMarketCap,
    generateMockPrices, generateMockHistory,
    sampleHistory, getTrendColor,
    isValidPriceData, isValidHistoryData,
  };
})();

window.MarketsUtils = MarketsUtils;
