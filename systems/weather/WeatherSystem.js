/**
 * JARVIS WeatherSystem — Live weather using Open-Meteo API (free, no key).
 * Depends on: WeatherUtils, WeatherAI, fetchJSON, StateManager, Toast, VoiceEngine
 */
'use strict';

const WeatherSystem = (() => {
  const C = () => window.JARVIS_CONFIG;
  let autoRefreshTimer = null;

  async function init() {
    // Wire buttons idempotently
    const goBtn  = $id('bwgo');
    const cityIn = $id('wcity');
    if (goBtn)  goBtn.onclick    = () => { StateManager.setInit('weather', false); init(); };
    if (cityIn) cityIn.onkeydown = e  => { if (e.key === 'Enter') { StateManager.setInit('weather', false); init(); } };

    if (StateManager.isInit('weather')) return;
    StateManager.setInit('weather');

    const city = (cityIn?.value || '').trim() || C().defaults.city;
    stateLoading('wcont', `LOCATING ${city.toUpperCase()}...`);

    await fetchAndRender(city);

    clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(() => {
      StateManager.setInit('weather', false);
      init();
    }, C().refresh.weather);
  }

  async function fetchAndRender(city) {
    try {
      // Geocode
      const geoData = await fetchJSON(
        `${C().api.geocoding}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
        C().timeouts.geo
      );

      if (!WeatherUtils.isValidGeoResponse(geoData)) {
        stateError('wcont', `City "${city}" not found. Try a different spelling.`);
        StateManager.setInit('weather', false);
        return;
      }

      const loc = geoData.results[0];
      StateManager.set('weather', { city: loc.name, lat: loc.latitude, lon: loc.longitude });

      // Forecast
      const params = new URLSearchParams({
        latitude:        loc.latitude,
        longitude:       loc.longitude,
        current:         ['temperature_2m','apparent_temperature','relative_humidity_2m',
                          'wind_speed_10m','visibility','weather_code','precipitation',
                          'surface_pressure','uv_index'].join(','),
        hourly:          ['temperature_2m','apparent_temperature','precipitation_probability'].join(','),
        daily:           ['weather_code','temperature_2m_max','temperature_2m_min','sunrise','sunset'].join(','),
        timezone:        'auto',
        forecast_days:   '7',
        wind_speed_unit: 'kmh',
      });

      const wData = await fetchJSON(`${C().api.weather}?${params}`, C().timeouts.fetch);

      if (!WeatherUtils.isValidWeatherResponse(wData)) {
        stateError('wcont', 'Invalid weather data received.');
        StateManager.setInit('weather', false);
        return;
      }

      render(wData, loc.name, loc.country_code || '');
      EventBus.emit(EventBus.EVENTS.DATA_WEATHER, { city: loc.name, data: wData });

      // AI briefing — store in persistent memory so context is available to LLM
      const briefing = WeatherAI.generateBriefing(wData, loc.name);
      MemoryEngine.addTurn('assistant', briefing, 'weather');

    } catch (e) {
      console.error('[WeatherSystem]', e);
      stateError('wcont', 'Network error — check your internet connection.');
      StateManager.setInit('weather', false);
    }
  }

  function render(data, city, cc) {
    const c    = data.current;
    const code = c.weather_code;
    const icon = WeatherUtils.getIcon(code);
    const desc = WeatherUtils.getDescription(code);

    // AI trend analysis
    const trend = WeatherAI.analyseHourlyTrend(data.hourly);

    setHTML('wcont',
      `<div class="wmainrow">
        <div class="wtemp">${Math.round(c.temperature_2m)}°</div>
        <div class="winfo">
          <div class="wdesc">${icon} ${esc(desc)}</div>
          <div class="wstat">📍 ${esc(city)}${cc ? ', ' + esc(cc) : ''}</div>
          <div class="wstat">💧 ${c.relative_humidity_2m}% &nbsp;💨 ${Math.round(c.wind_speed_10m)} km/h</div>
          <div class="wstat">🌡 Feels ${Math.round(c.apparent_temperature)}° &nbsp;👁 ${WeatherUtils.metresToKm(c.visibility || 10000)} km</div>
          <div class="wstat">☀️ UV ${c.uv_index ?? '—'} &nbsp;⏱ ${Math.round(c.surface_pressure ?? 0)} hPa</div>
          ${trend ? `<div class="wstat" style="color:var(--ac);font-size:10px">📊 ${esc(trend)}</div>` : ''}
        </div>
      </div>
      <div class="wcwrap"><canvas id="wch"></canvas></div>
      <div id="fcrow"></div>`
    );

    // Render hourly chart after DOM is settled
    setTimeout(() => renderHourlyChart(data.hourly), 0);

    // Render 7-day forecast strip
    WeatherUtils.renderForecastStrip(data.daily, 'fcrow');

    // AI anomaly alerts
    const anomalies = WeatherAI.detectAnomalies(c, data.daily);
    anomalies.forEach(msg => Toast.show(msg, 'warning', 7000));

    // Severe weather voice alert
    if (WeatherUtils.isSevere(code)) {
      Toast.show(`⚠ Severe weather: ${desc} in ${city}`, 'warning', 8000);
      VoiceEngine.speak(`Severe weather alert for ${city}: ${desc}.`);
    }

    // AI outfit advice via chat
    const outfit = WeatherAI.getOutfitAdvice(Math.round(c.temperature_2m), code, Math.round(c.wind_speed_10m));
    window.ChatEngine?.jarvisRespond(`${icon} ${Math.round(c.temperature_2m)}°C in ${city}. ${outfit}`);
  }

  function renderHourlyChart(hourly) {
    const canvas = $id('wch');
    if (!canvas) return;

    const { labels, temps, feels, precip } = WeatherUtils.getNextHours(hourly, 24);

    const datasets = [
      { label:'Temp °C', data: temps, borderColor:'#7fbbf0', backgroundColor:'rgba(127,187,240,0.15)', fill:true,  tension:0.4, borderWidth:2, pointRadius:0 },
      { label:'Feels',   data: feels, borderColor:'rgba(127,187,240,0.4)', backgroundColor:'transparent', fill:false, tension:0.4, borderWidth:1, pointRadius:0, borderDash:[4,4] },
    ];
    if (precip?.length) {
      datasets.push({ label:'Rain %', data: precip, borderColor:'rgba(63,185,80,0.5)', backgroundColor:'rgba(63,185,80,0.08)', fill:true, tension:0.3, borderWidth:1, pointRadius:0, yAxisID:'y1' });
    }

    mkLineChart('wch', labels, datasets, {
      scales: {
        y:  { ticks:{ color:'#445566', font:{ family:'Share Tech Mono', size:9 } }, grid:{ color:'rgba(127,187,240,.04)' } },
        y1: { position:'right', display: !!precip?.length, max:100, grid:{ display:false }, ticks:{ color:'rgba(63,185,80,.5)', font:{ family:'Share Tech Mono', size:8 } } },
      },
    });
  }

  return { init };
})();

window.WeatherSystem = WeatherSystem;
