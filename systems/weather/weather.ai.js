/**
 * JARVIS — systems/weather/weather.ai.js
 * Weather-specific AI: interprets conditions, generates contextual
 * natural-language advisories, detects anomalies, and provides
 * outfit / activity recommendations based on live data.
 */
'use strict';

const WeatherAI = (() => {

  /* ── Condition classifier ────────────────────────────────────────── */
  function classifyCondition(weatherCode, tempC, windKmh) {
    let severity = 'normal';
    const severe = [65, 75, 82, 95, 96, 99];
    const moderate = [63, 61, 55, 73, 80, 81];

    if (severe.includes(weatherCode)) severity = 'severe';
    else if (moderate.includes(weatherCode)) severity = 'moderate';
    else if (tempC > 38)   severity = 'extreme_heat';
    else if (tempC < -10)  severity = 'extreme_cold';
    else if (windKmh > 80) severity = 'high_wind';

    return severity;
  }

  /* ── Outfit recommendation ───────────────────────────────────────── */
  function getOutfitAdvice(tempC, weatherCode, windKmh) {
    const desc   = WeatherUtils.getDescription(weatherCode);
    const isWet  = [51,53,55,61,63,65,80,81,82,95,96,99].includes(weatherCode);
    const isSnow = [71,73,75,77,85,86].includes(weatherCode);

    let advice = [];

    if (tempC < 0)       advice.push('Heavy coat, hat, and gloves essential');
    else if (tempC < 8)  advice.push('Warm jacket recommended');
    else if (tempC < 15) advice.push('Light jacket or layer up');
    else if (tempC < 22) advice.push('Comfortable casual wear');
    else if (tempC < 30) advice.push('Light clothing, sun protection');
    else                 advice.push('Very light clothing, stay hydrated');

    if (isWet)  advice.push('bring an umbrella');
    if (isSnow) advice.push('waterproof boots recommended');
    if (windKmh > 40) advice.push('hold on to your hat — strong winds');

    return advice.join(', ') + '.';
  }

  /* ── Activity recommendation ─────────────────────────────────────── */
  function getActivityAdvice(tempC, weatherCode, uvIndex) {
    const isGood    = [0,1,2].includes(weatherCode) && tempC > 12 && tempC < 32;
    const isDangerous = [65,82,95,96,99].includes(weatherCode);

    if (isDangerous)   return 'Stay indoors — severe weather conditions active.';
    if (isGood && uvIndex > 7) return 'Great day outdoors but UV is high — apply sunscreen.';
    if (isGood)        return 'Good conditions for outdoor activities.';
    if (tempC < 0)     return 'Very cold — limit outdoor exposure if possible.';
    if (tempC > 35)    return 'Extreme heat — avoid midday sun, stay hydrated.';
    return 'Moderate conditions — outdoor activities are manageable.';
  }

  /* ── Anomaly detection ───────────────────────────────────────────── */
  function detectAnomalies(current, daily) {
    const alerts = [];
    const today  = daily.temperature_2m_max[0];
    const avg7   = daily.temperature_2m_max.reduce((a,b) => a+b, 0) / daily.temperature_2m_max.length;

    if (current.temperature_2m > avg7 + 8) {
      alerts.push(`Temperature is ${Math.round(current.temperature_2m - avg7)}° above the weekly average.`);
    }
    if (current.temperature_2m < avg7 - 8) {
      alerts.push(`Temperature is ${Math.round(avg7 - current.temperature_2m)}° below the weekly average.`);
    }
    if (current.uv_index > 8) {
      alerts.push(`UV index is very high (${current.uv_index}) — sun protection essential.`);
    }
    if (current.wind_speed_10m > 60) {
      alerts.push(`Strong winds detected: ${Math.round(current.wind_speed_10m)} km/h.`);
    }
    if (WeatherUtils.isSevere(current.weather_code)) {
      alerts.push(`Severe weather: ${WeatherUtils.getDescription(current.weather_code)}.`);
    }
    return alerts;
  }

  /* ── Full AI briefing generator ─────────────────────────────────── */
  function generateBriefing(data, city) {
    if (!data?.current || !data?.daily) return 'Weather data not available.';

    const c         = data.current;
    const temp      = Math.round(c.temperature_2m);
    const feel      = Math.round(c.apparent_temperature);
    const wind      = Math.round(c.wind_speed_10m);
    const severity  = classifyCondition(c.weather_code, temp, wind);
    const outfit    = getOutfitAdvice(temp, c.weather_code, wind);
    const activity  = getActivityAdvice(temp, c.weather_code, c.uv_index || 0);
    const anomalies = detectAnomalies(c, data.daily);
    const icon      = WeatherUtils.getIcon(c.weather_code);
    const desc      = WeatherUtils.getDescription(c.weather_code);

    const parts = [
      `${city}: ${icon} ${desc}, ${temp}°C (feels ${feel}°C).`,
      `Advisory: ${outfit}`,
      activity,
    ];

    if (anomalies.length) {
      parts.push('⚠ ' + anomalies.join(' '));
    }

    // 3-day outlook narrative
    const daily  = data.daily;
    const d1Icon = WeatherUtils.getIcon(daily.weather_code[1] || 0);
    const d1Hi   = Math.round(daily.temperature_2m_max[1] || temp);
    const d1Lo   = Math.round(daily.temperature_2m_min[1] || temp - 5);
    parts.push(`Tomorrow: ${d1Icon} ${d1Hi}° / ${d1Lo}°.`);

    return parts.join('\n');
  }

  /* ── Trend analysis ──────────────────────────────────────────────── */
  function analyseHourlyTrend(hourly) {
    const now  = new Date().getHours();
    const next = hourly.temperature_2m?.slice(now, now + 6) || [];
    if (next.length < 2) return null;

    const first = next[0], last = next[next.length - 1];
    const delta = last - first;

    if (delta > 3)  return `Temperatures rising by ~${Math.round(delta)}° in the next 6 hours.`;
    if (delta < -3) return `Temperatures dropping by ~${Math.round(Math.abs(delta))}° in the next 6 hours.`;
    return `Temperatures remain stable over the next 6 hours.`;
  }

  return {
    classifyCondition,
    getOutfitAdvice,
    getActivityAdvice,
    detectAnomalies,
    generateBriefing,
    analyseHourlyTrend,
  };
})();

window.WeatherAI = WeatherAI;
