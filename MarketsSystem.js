/**
 * JARVIS MarketsSystem — Live crypto via CoinGecko (free, no key).
 * Depends on: MarketsUtils, MarketsAI, fetchJSON, StateManager, EventBus, Toast
 */
'use strict';

const MarketsSystem = (() => {
  const C = () => window.JARVIS_CONFIG;
  let autoTimer = null;

  async function init() {
    if (StateManager.isInit('markets')) return;
    StateManager.setInit('markets');

    stateLoading('tbar', 'FETCHING PRICES...');
    setHTML('scards', '');
    await loadPrices();

    clearInterval(autoTimer);
    autoTimer = setInterval(() => {
      StateManager.setInit('markets', false);
      init();
    }, C().refresh.markets);
  }

  async function loadPrices() {
    const ids = MarketsUtils.getAllIds();
    let data;

    try {
      const raw = await fetchJSON(
        `${C().api.crypto}/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true&include_market_cap=true`,
        C().timeouts.fetch
      );
      if (!MarketsUtils.isValidPriceData(raw)) throw new Error('Invalid price data shape');
      data = raw;
    } catch {
      data = MarketsUtils.generateMockPrices();
      Toast.show('CoinGecko rate limited — showing estimated prices.', 'warning', 6000);
    }

    renderTicker(data);
    renderCards(data);

    const curAsset = StateManager.get('markets.currentAsset') || 'bitcoin';
    await loadChart(curAsset);

    // AI summary — store in persistent memory so context is available to LLM
    const historyMap = StateManager.get('markets.priceHistory') || {};
    const summary    = MarketsAI.generateSummary(data, historyMap);
    MemoryEngine.addTurn('assistant', summary, 'markets');

    EventBus.emit(EventBus.EVENTS.DATA_MARKETS, { data });
  }

  function renderTicker(data) {
    const bar = $id('tbar');
    if (!bar) return;
    bar.innerHTML = '';
    const frag = document.createDocumentFragment();
    const cur  = StateManager.get('markets.currentAsset');

    MarketsUtils.getAssets().forEach(asset => {
      const d = data[asset.id]; if (!d) return;
      const chg = d.usd_24h_change || 0;
      const up  = chg >= 0;

      const chip = mkEl('div', `tchip${asset.id === cur ? ' sel' : ''}`);
      chip.innerHTML =
        `<span class="tsym">${asset.sym}</span>` +
        `<span class="tprc">${MarketsUtils.formatPrice(d.usd)}</span>` +
        `<span class="tchg ${up ? 'up' : 'dn'}">${MarketsUtils.formatChange(chg)}</span>`;

      chip.addEventListener('click', () => {
        StateManager.set('markets.currentAsset', asset.id);
        document.querySelectorAll('.tchip').forEach(c => c.classList.remove('sel'));
        chip.classList.add('sel');
        loadChart(asset.id);
      });
      frag.appendChild(chip);
    });
    bar.appendChild(frag);
  }

  function renderCards(data) {
    const grid = $id('scards'); if (!grid) return;
    grid.innerHTML = '';
    const frag = document.createDocumentFragment();

    MarketsUtils.getAssets().forEach(asset => {
      const d = data[asset.id]; if (!d) return;
      const chg = d.usd_24h_change || 0;
      const up  = chg >= 0;

      // Get AI signal if history available
      const hist   = (StateManager.get('markets.priceHistory') || {})[asset.id] || [];
      const signal = MarketsAI.generateSignal(d, hist);

      const card = mkEl('div', 'scard');
      card.innerHTML =
        `<div class="csym" style="color:${asset.color}">${asset.sym}</div>` +
        `<div class="cnam">${asset.name}</div>` +
        `<div class="cprc">${MarketsUtils.formatPrice(d.usd)}</div>` +
        `<div class="cchg ${up ? 'up' : 'dn'}">${up ? '▲' : '▼'} ${MarketsUtils.formatChange(Math.abs(chg))}</div>` +
        `<div style="font-family:var(--fmo);font-size:9px;color:var(--t2);margin-top:2px">${esc(MarketsAI.trendLabel(signal.trend))}</div>`;

      card.addEventListener('click', () => {
        StateManager.set('markets.currentAsset', asset.id);
        document.querySelectorAll('.tchip').forEach(c =>
          c.classList.toggle('sel', c.querySelector('.tsym')?.textContent === asset.sym)
        );
        loadChart(asset.id);

        // AI voice briefing for clicked asset
        const briefing = MarketsAI.voiceBriefing(asset, d, hist);
        VoiceEngine.speak(briefing);
      });
      frag.appendChild(card);
    });
    grid.appendChild(frag);
  }

  async function loadChart(assetId) {
    let prices;
    try {
      const raw = await fetchJSON(
        `${C().api.crypto}/coins/${assetId}/market_chart?vs_currency=usd&days=7`,
        C().timeouts.fetch
      );
      if (!MarketsUtils.isValidHistoryData(raw)) throw new Error('Invalid chart data');
      prices = raw.prices.map(([, p]) => p);
    } catch {
      prices = MarketsUtils.generateMockHistory(assetId, 7);
    }

    // Store in state
    const ph = StateManager.get('markets.priceHistory') || {};
    ph[assetId] = prices;

    const asset    = MarketsUtils.getAsset(assetId);
    const { sampled, labels } = MarketsUtils.sampleHistory(prices, 50);
    const col      = MarketsUtils.getTrendColor(prices, 0.9);
    const fillCol  = MarketsUtils.getTrendColor(prices, 0.08);

    // AI annotations
    const signal = MarketsAI.generateSignal(null, prices);
    const levels = MarketsAI.findKeyLevels(prices);

    mkLineChart('sch', labels, [{
      label:            asset?.name || assetId,
      data:             sampled,
      borderColor:      col,
      backgroundColor:  fillCol,
      fill:             true,
      tension:          0.3,
      borderWidth:      2,
      pointRadius:      0,
    }]);

    // Annotate panel title with trend info
    const titleEl = document.querySelector('#panel-stocks .ptit');
    if (titleEl && asset) {
      titleEl.textContent = `MARKET INTELLIGENCE — ${asset.name.toUpperCase()} · ${MarketsAI.trendLabel(signal.trend)}`;
    }
  }

  return { init };
})();

window.MarketsSystem = MarketsSystem;
