/**
 * J.A.R.V.I.S v6 — Central Configuration
 * Single source of truth. Zero API keys. All services free.
 * Each system file reads this config — never hardcoded values.
 */
'use strict';

window.JARVIS_CONFIG = Object.freeze({
  version: '6.0.0',
  name:    'J.A.R.V.I.S',
  build:   'CINEMATIC-ENTERPRISE',

  api: {
    weather:   'https://api.open-meteo.com/v1/forecast',
    geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
    crypto:    'https://api.coingecko.com/api/v3',
    rssProxies: [
      'allorigins',
      'corsproxy',
      'codetabs',
      'thingproxy',
      'rss2json',
      'rssvercel',
    ],
    rss2json:   'https://api.rss2json.com/v1/api.json',
  },

  llm: {
    ollama:   'http://localhost:11434/api/generate',
    lmstudio: 'http://localhost:1234/v1/chat/completions',
    builtIn:  true,
    model:    'llama3',
    timeout:  30000,
  },

  refresh: {
    weather:   15 * 60 * 1000,
    news:      10 * 60 * 1000,
    markets:    2 * 60 * 1000,
    system:         2 * 1000,
    reminders:     30 * 1000,
    security:      10 * 1000,
  },

  timeouts: { fetch: 10000, rss: 9000, geo: 8000, llm: 30000 },

  defaults: { city: 'New York', lat: 40.7128, lon: -74.0060, country: 'US' },

  storage: {
    reminders:   'jarvis_rems_v6',
    prefs:       'jarvis_prefs_v6',
    memory:      'jarvis_memory_v6',
    userName:    'jarvis_username_v6',
    personality: 'jarvis_personality_v6',
    sessions:    'jarvis_sessions_v6',
  },

  voice: {
    rate: 0.87, pitch: 0.78, volume: 0.98,
    preferred: [
      'Google UK English Male',
      'Microsoft Ryan Online (Natural) - English (United Kingdom)',
      'Microsoft Guy Online (Natural) - English (United States)',
      'Microsoft Aria Online (Natural) - English (United States)',
      'Google US English', 'Daniel', 'Alex',
    ],
  },

  security: {
    algorithm: 'AES-256-GCM',
    tls: '1.3',
    hashAlgorithm: 'SHA-3-512',
  },

  learning: {
    memoryLimit:    200,
    adaptationRate: 0.15,
    emotionDecay:   0.05,
  },
});
