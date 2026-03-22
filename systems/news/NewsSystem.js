/**
 * J.A.R.V.I.S NewsSystem — Live RSS with 6-proxy cascade.
 * Handles ALL its own logic: feed registry, proxying, parsing, rendering.
 * Connects to main via: StateManager, EventBus, Modal, AICore
 */
'use strict';

const NewsSystem = (() => {
  const C = () => window.JARVIS_CONFIG;
  let autoTimer = null;

  const FEEDS = {
    general: [
      {name:'BBC News',    url:'https://feeds.bbci.co.uk/news/rss.xml'},
      {name:'Reuters',     url:'https://feeds.reuters.com/reuters/topNews'},
      {name:'The Guardian',url:'https://www.theguardian.com/world/rss'},
      {name:'Al Jazeera', url:'https://www.aljazeera.com/xml/rss/all.xml'},
    ],
    technology: [
      {name:'TechCrunch',  url:'https://techcrunch.com/feed/'},
      {name:'The Verge',   url:'https://www.theverge.com/rss/index.xml'},
      {name:'Ars Technica',url:'https://feeds.arstechnica.com/arstechnica/index'},
      {name:'Hacker News', url:'https://hnrss.org/frontpage'},
    ],
    science: [
      {name:'NASA',         url:'https://www.nasa.gov/rss/dyn/breaking_news.rss'},
      {name:'Science Daily',url:'https://www.sciencedaily.com/rss/all.xml'},
      {name:'Phys.org',     url:'https://phys.org/rss-feed/'},
      {name:'New Scientist',url:'https://www.newscientist.com/feed/home/'},
    ],
    business: [
      {name:'CNBC',        url:'https://www.cnbc.com/id/100003114/device/rss/rss.html'},
      {name:'MarketWatch', url:'https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines'},
    ],
  };

  const PROXY_FNS = [
    u => ({ url:`https://api.allorigins.win/get?url=${encodeURIComponent(u)}`,      json:true,  key:'contents' }),
    u => ({ url:`https://corsproxy.io/?${encodeURIComponent(u)}`,                  json:false }),
    u => ({ url:`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,json:false }),
    u => ({ url:`https://thingproxy.freeboard.io/fetch/${u}`,                       json:false }),
    u => ({ url:`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(u)}&count=10`, json:true, rss2json:true }),
    u => ({ url:`https://rss-to-json-serverless-api.vercel.app/api?feedURL=${encodeURIComponent(u)}`, json:true, vercel:true }),
  ];

  function cl(s) {
    return String(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]+>/g,' ')
      .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ')
      .replace(/\s{2,}/g,' ').trim();
  }

  function parseXMLItem(el, src) {
    const g = (...ss) => { for(const s of ss){const e=el.querySelector(s);if(e){const t=cl(e.textContent||e.getAttribute('href')||'');if(t)return t;}}return ''; };
    return { title:g('title')||'Untitled', desc:(g('description','summary','content')||'').slice(0,220), link:g('link','origLink')||'#', pubDate:g('pubDate','published','updated')||new Date().toISOString(), source:src };
  }

  async function fetchOneFeed(feed) {
    for (const pFn of PROXY_FNS) {
      try {
        const { url, json, key, rss2json, vercel } = pFn(feed.url);
        const ctrl = new AbortController(); const t = setTimeout(()=>ctrl.abort(), 9000);
        const res  = await fetch(url, {signal:ctrl.signal}); clearTimeout(t);
        if (!res.ok) continue;
        const text = await res.text();

        if (rss2json || vercel) {
          const data = JSON.parse(text);
          const items = (data.items || data.feed?.entries || []).slice(0, 10);
          if (!items.length) continue;
          return items.map(i => ({title:cl(i.title), desc:cl(i.description||i.content||i.summary||'').slice(0,220), link:i.link||i.url||'#', pubDate:i.pubDate||i.isoDate||i.published||new Date().toISOString(), source:feed.name}));
        }

        let body = text;
        if (json && key) { try { const j=JSON.parse(text); body=j[key]||text; } catch{} }

        if (!body.trim()) continue;
        const xml = new DOMParser().parseFromString(body, 'text/xml');
        if (xml.querySelector('parsererror')) continue;
        const els = Array.from(xml.querySelectorAll('item,entry'));
        if (!els.length) continue;
        return els.slice(0,10).map(e => parseXMLItem(e, feed.name));
      } catch { continue; }
    }
    return null;
  }

  async function init() {
    if (StateManager.isInit('news')) return;
    StateManager.setInit('news');
    wireCats();
    const cat = StateManager.get('news.category') || 'general';
    syncCats(cat);
    stateLoading('nlist', 'INTERCEPTING FEEDS...');
    await loadFeeds(cat);
    clearInterval(autoTimer);
    autoTimer = setInterval(() => { StateManager.setInit('news',false); init(); }, C().refresh.news);
  }

  function wireCats() {
    document.querySelectorAll('.ncat').forEach(btn => {
      btn.onclick = () => {
        const cat = btn.dataset.cat;
        if (StateManager.get('news.category') === cat) return;
        StateManager.set('news.category', cat);
        StateManager.setInit('news', false);
        syncCats(cat);
        stateLoading('nlist', 'SWITCHING...');
        loadFeeds(cat);
      };
    });
  }

  function syncCats(cat) {
    document.querySelectorAll('.ncat').forEach(b => b.classList.toggle('on', b.dataset.cat === cat));
  }

  async function loadFeeds(cat) {
    const feeds   = FEEDS[cat] || FEEDS.general;
    const results = await Promise.allSettled(feeds.map(f => fetchOneFeed(f)));
    let items = [];
    results.forEach(r => { if (r.status==='fulfilled' && r.value?.length) items.push(...r.value); });

    const seen = new Set();
    items = items.filter(i => {
      const k = i.title.toLowerCase().replace(/\W+/g,'').slice(0,40);
      if (seen.has(k)) return false; seen.add(k); return true;
    });
    items.sort((a,b) => new Date(b.pubDate)-new Date(a.pubDate));

    if (!items.length) {
      items = [{ title:'Live feeds loading — check internet connection', desc:'JARVIS attempted 6 proxy servers. Ensure internet access and try the refresh button.', link:'#', pubDate:new Date().toISOString(), source:'JARVIS' }];
    }

    renderNews(items.slice(0, 30));
    EventBus.emit(EventBus.EVENTS.DATA_NEWS, { category:cat, count:items.length });
  }

  function age(d) {
    const s = (Date.now()-new Date(d).getTime())/1000;
    if (isNaN(s)||s<0) return 'now';
    if (s<60)    return 'just now';
    if (s<3600)  return Math.floor(s/60)+'m ago';
    if (s<86400) return Math.floor(s/3600)+'h ago';
    return Math.floor(s/86400)+'d ago';
  }

  function renderNews(items) {
    const list = $id('nlist'); if (!list) return;
    list.innerHTML = '';
    const frag = document.createDocumentFragment();
    items.forEach(item => {
      const d = mkEl('div','nitem');
      d.innerHTML =
        `<div class="nsrc">${esc(item.source)}<span class="nage"> · ${esc(age(item.pubDate))}</span></div>` +
        `<div class="nhed">${esc(item.title.slice(0,140))}</div>` +
        `<div class="ndesc">${esc(item.desc.slice(0,110))}</div>`;
      if (item.link && item.link !== '#') {
        d.classList.add('clickable');
        d.addEventListener('click', () => Modal.openExternal(item.link, item.title));
      }
      frag.appendChild(d);
    });
    list.appendChild(frag);
  }

  return { init };
})();

window.NewsSystem = NewsSystem;
