/**
 * JARVIS — src/utils/fetch.utils.js
 * Network layer: safe fetch with timeout, JSON cache, RSS multi-proxy.
 * Requires: JARVIS_CONFIG (loaded before this file).
 *
 * FIX: cfg.api.rssProxy was removed from config (replaced by rssProxies array
 *      used by NewsSystem). fetchRSS now uses the allorigins URL directly and
 *      cascades through 4 proxies before returning a placeholder.
 */
'use strict';

/* ── In-memory JSON cache (url → { ts, data }) ──────────────────────
   Stores parsed objects, not Response bodies, so re-reads always work. */
const _fetchCache = new Map();

/**
 * Fetch with manual AbortController timeout (works in all browsers).
 */
async function safeFetch(url, timeoutMs = 10000) {
  const ctrl  = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    return res;
  } catch (e) {
    clearTimeout(timer);
    throw (e.name === 'AbortError')
      ? new Error(`Timeout after ${timeoutMs}ms: ${url}`)
      : e;
  }
}

/**
 * Fetch JSON with optional TTL cache.
 * Caches the parsed object (NOT the Response) so repeated reads work.
 */
async function fetchJSON(url, timeoutMs = 10000, cacheMs = 0) {
  if (cacheMs > 0) {
    const cached = _fetchCache.get(url);
    if (cached && Date.now() - cached.ts < cacheMs) return cached.data;
  }
  const res  = await safeFetch(url, timeoutMs);
  const data = await res.json();
  if (cacheMs > 0) _fetchCache.set(url, { ts: Date.now(), data });
  return data;
}

/**
 * Fetch an RSS feed through a cascade of 4 free proxies.
 * Never throws — always returns an array (may be a placeholder item).
 *
 * FIX #1: Previously used cfg.api.rssProxy which no longer exists in config.
 *         Now uses hardcoded proxy URLs (same free services, no API keys).
 */
async function fetchRSS(feed) {
  const cfg     = window.JARVIS_CONFIG;
  const timeout = cfg?.timeouts?.rss || 9000;
  const cache   = 5 * 60 * 1000; // 5-min cache per proxy result

  /* ── Proxy cascade ──────────────────────────────────────────────────
     Try each proxy in order. First success wins.                       */
  const PROXIES = [
    {
      buildUrl: u => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`,
      parse:    async (text) => {
        const j = JSON.parse(text);
        if (!j.contents) throw new Error('allorigins: empty contents');
        return _parseXML(j.contents, feed.name);
      },
    },
    {
      buildUrl: u => `https://corsproxy.io/?${encodeURIComponent(u)}`,
      parse:    async (text) => _parseXML(text, feed.name),
    },
    {
      buildUrl: u => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
      parse:    async (text) => _parseXML(text, feed.name),
    },
    {
      buildUrl: u => `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(u)}&count=8`,
      parse:    async (text) => {
        const d = JSON.parse(text);
        if (d.status !== 'ok' || !d.items?.length) throw new Error('rss2json: bad response');
        return d.items.map(item => ({
          title:   (item.title   || '').trim()                              || 'Untitled',
          link:    item.link                                                 || '#',
          pubDate: item.pubDate  || new Date().toISOString(),
          desc:    (item.description || item.content || '')
                     .replace(/<[^>]+>/g, '').slice(0, 200),
          source:  feed.name,
        }));
      },
    },
  ];

  for (const proxy of PROXIES) {
    try {
      const url   = proxy.buildUrl(feed.url);
      const ctrl  = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      const res   = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const text   = await res.text();
      const items  = await proxy.parse(text);
      if (items?.length) return items;
    } catch { continue; }
  }

  // All proxies failed — return informative placeholder
  return [{
    title:   `${feed.name} — feed temporarily unavailable`,
    link:    '#',
    pubDate: new Date().toISOString(),
    desc:    'Check internet connection and refresh the panel.',
    source:  feed.name,
  }];
}

/** Parse raw XML string into item array. */
function _parseXML(xmlStr, sourceName) {
  const xml = new DOMParser().parseFromString(xmlStr, 'text/xml');
  if (xml.querySelector('parsererror')) throw new Error('XML parse error');
  const entries = Array.from(xml.querySelectorAll('item, entry'));
  if (!entries.length) throw new Error('No entries in XML');
  return entries.slice(0, 8).map(el => _parseRSSItem(el, sourceName));
}

/** Parse one RSS <item> or Atom <entry> element. */
function _parseRSSItem(el, sourceName) {
  const txt = (...sels) => {
    for (const s of sels) {
      const node = el.querySelector(s);
      if (!node) continue;
      const raw = (node.textContent || node.getAttribute('href') || '')
        .replace(/<!\[CDATA\[|\]\]>/g, '').trim();
      if (raw) return raw;
    }
    return '';
  };
  return {
    title:   txt('title')                                                    || 'Untitled',
    link:    txt('link', 'origLink')                                          || '#',
    pubDate: txt('pubDate', 'published', 'updated')                           || new Date().toISOString(),
    desc:    (txt('description', 'summary', 'content:encoded', 'content') || '')
               .replace(/<[^>]+>/g, '').slice(0, 200),
    source:  sourceName,
  };
}

function clearFetchCache() { _fetchCache.clear(); }

window.safeFetch       = safeFetch;
window.fetchJSON       = fetchJSON;
window.fetchRSS        = fetchRSS;
window.clearFetchCache = clearFetchCache;
