/**
 * JARVIS — systems/weather/weather.utils.js
 * Weather-specific utility functions: WMO code maps, formatters,
 * geocoding helpers, unit converters. Zero dependencies except dom.utils.
 */
'use strict';

const WeatherUtils = (() => {

  /* ── WMO Weather Code tables ─────────────────────────────────────── */
  const ICONS = {
    0:'☀️',1:'🌤️',2:'⛅',3:'☁️',
    45:'🌫️',48:'🌫️',
    51:'🌦️',53:'🌦️',55:'🌧️',
    61:'🌧️',63:'🌧️',65:'🌧️',
    71:'🌨️',73:'🌨️',75:'❄️',77:'❄️',
    80:'🌦️',81:'🌧️',82:'⛈️',
    85:'🌨️',86:'❄️',
    95:'⛈️',96:'⛈️',99:'⛈️',
  };

  const DESCRIPTIONS = {
    0:'Clear Sky',1:'Mainly Clear',2:'Partly Cloudy',3:'Overcast',
    45:'Foggy',48:'Icy Fog',
    51:'Light Drizzle',53:'Moderate Drizzle',55:'Heavy Drizzle',
    61:'Light Rain',63:'Moderate Rain',65:'Heavy Rain',
    71:'Light Snowfall',73:'Moderate Snowfall',75:'Heavy Snowfall',77:'Snow Grains',
    80:'Light Showers',81:'Moderate Showers',82:'Violent Showers',
    85:'Light Snow Showers',86:'Heavy Snow Showers',
    95:'Thunderstorm',96:'Thunderstorm + Hail',99:'Severe Thunderstorm',
  };

  const SEVERE_CODES = new Set([65, 75, 82, 95, 96, 99]);
  const DAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT'];

  /* ── Accessors ───────────────────────────────────────────────────── */
  function getIcon(code)        { return ICONS[code]        || '🌡️'; }
  function getDescription(code) { return DESCRIPTIONS[code] || 'Unknown'; }
  function isSevere(code)       { return SEVERE_CODES.has(code); }
  function dayLabel(dateStr, idx) {
    if (idx === 0) return 'TODAY';
    return DAYS[new Date(dateStr).getDay()];
  }

  /* ── Unit converters ────────────────────────────────────────────── */
  function celsiusToFahrenheit(c) { return Math.round(c * 9/5 + 32); }
  function kmhToMph(kmh)          { return Math.round(kmh * 0.621371); }
  function metresToKm(m)          { return (m / 1000).toFixed(1); }

  /* ── Data validation ─────────────────────────────────────────────── */
  function isValidWeatherResponse(data) {
    return (
      data &&
      data.current &&
      typeof data.current.temperature_2m === 'number' &&
      data.daily?.time?.length > 0 &&
      data.hourly?.temperature_2m?.length > 0
    );
  }

  function isValidGeoResponse(data) {
    return data?.results?.length > 0 &&
           typeof data.results[0].latitude  === 'number' &&
           typeof data.results[0].longitude === 'number';
  }

  /* ── Forecast helpers ─────────────────────────────────────────────── */
  function getNextHours(hourly, count = 24) {
    const nowH = new Date().getHours();
    return {
      labels: hourly.time.slice(nowH, nowH + count).map(t =>
        new Date(t).getHours() + 'h'
      ),
      temps:  hourly.temperature_2m.slice(nowH, nowH + count),
      feels:  hourly.apparent_temperature?.slice(nowH, nowH + count),
      precip: hourly.precipitation_probability?.slice(nowH, nowH + count),
    };
  }

  /* ── AI-readable weather summary ────────────────────────────────── */
  function buildAISummary(data, city) {
    if (!isValidWeatherResponse(data)) return 'Weather data unavailable.';
    const c    = data.current;
    const desc = getDescription(c.weather_code);
    const temp = Math.round(c.temperature_2m);
    const feel = Math.round(c.apparent_temperature);
    const wind = Math.round(c.wind_speed_10m);
    const hum  = c.relative_humidity_2m;
    const uv   = c.uv_index ?? '—';

    const lines = [
      `${city}: ${temp}°C (feels ${feel}°C)`,
      `${desc} | Wind: ${wind} km/h | Humidity: ${hum}%`,
      `UV Index: ${uv} | Pressure: ${Math.round(c.surface_pressure ?? 0)} hPa`,
    ];

    // 3-day outlook
    const daily = data.daily;
    for (let i = 0; i < Math.min(3, daily.time.length); i++) {
      const date  = new Date(daily.time[i]);
      const dname = i === 0 ? 'Today' : DAYS[date.getDay()];
      const hi    = Math.round(daily.temperature_2m_max[i]);
      const lo    = Math.round(daily.temperature_2m_min[i]);
      const dIcon = getIcon(daily.weather_code[i]);
      lines.push(`${dname}: ${dIcon} ${hi}° / ${lo}°`);
    }

    if (isSevere(c.weather_code)) {
      lines.push(`⚠ SEVERE WEATHER: ${desc}`);
    }

    return lines.join('\n');
  }

  /* ── Render forecast strip ────────────────────────────────────────── */
  function renderForecastStrip(daily, containerId) {
    const fc = $id(containerId);
    if (!fc) return;
    fc.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < Math.min(7, daily.time.length); i++) {
      const date  = new Date(daily.time[i]);
      const dname = i === 0 ? 'TODAY' : DAYS[date.getDay()];
      const fi    = getIcon(daily.weather_code[i]);
      const hi    = Math.round(daily.temperature_2m_max[i]);
      const lo    = Math.round(daily.temperature_2m_min[i]);
      const d     = mkEl('div', 'fcd');
      d.innerHTML =
        `<div>${dname}</div>` +
        `<div class="fi">${fi}</div>` +
        `<div class="fh">${hi}°</div>` +
        `<div>${lo}°</div>`;
      frag.appendChild(d);
    }
    fc.appendChild(frag);
  }

  return {
    getIcon, getDescription, isSevere, dayLabel,
    celsiusToFahrenheit, kmhToMph, metresToKm,
    isValidWeatherResponse, isValidGeoResponse,
    getNextHours, buildAISummary, renderForecastStrip,
    DAYS,
  };
})();

window.WeatherUtils = WeatherUtils;
