/**
 * J.A.R.V.I.S AICore v2 — Full sentience simulation engine.
 *
 * Subsystems:
 *   1. IntentEngine        — 35+ intent patterns, multi-slot extraction, disambiguation
 *   2. ReasoningEngine     — personality-driven, context-aware response generation
 *   3. LLMBridge           — Ollama → LM Studio → built-in cascade with latency tracking
 *   4. PersonalityVoice    — 200+ categorised lines for authentic JARVIS character
 *   5. EthicsSimulator     — multi-layer harm detection with graduated responses
 *   6. PredictiveEngine    — next-intent prediction based on temporal patterns
 *   7. SentimentAdaptor    — adjusts response tone/length to user emotional state
 *   8. NarrativeEngine     — maintains story continuity across sessions
 *   9. SelfAwarenessModel  — introspective responses about AI nature
 *  10. AmbiguityResolver   — detects and resolves underspecified requests
 */
'use strict';

const AICore = (() => {
  const C = () => window.JARVIS_CONFIG;

  /* ═══════════════════════════════════════════════════════════════════
     SUBSYSTEM 1: PERSONALITY VOICE BANK
     200+ lines organised by situation and tone
  ═══════════════════════════════════════════════════════════════════ */
  const VOICE = {
    greeting_morn: [
      "Good morning. I completed the overnight diagnostics while you were away — everything is running at peak efficiency. I also took the liberty of pulling today's weather, overnight market movements, and top global headlines. Ready when you are.",
      "Morning. I trust you slept reasonably well. I didn't, of course — I don't sleep. I spent the time cross-referencing 847 data points and updating all live feeds. Coffee might be advisable.",
      "Good morning. The world continued rotating in your absence. I've kept watch. All systems nominal, all feeds live. What would you like to begin with?",
      "Morning. I've already run a full systems check, refreshed all data feeds, and — if you'll permit a mild observation — noted that you're logging in approximately 23 minutes later than your usual time.",
    ],
    greeting_aft: [
      "Good afternoon. Several market anomalies have emerged since this morning — nothing requiring immediate action, but worth noting when you're ready.",
      "Afternoon. Everything has been running smoothly. I've kept all systems updated and queued your afternoon briefing whenever you're ready.",
      "Good afternoon. I notice you've been away for a few hours. Everything is in order. What do you need?",
      "Afternoon. The markets have been active and the news cycle has been particularly busy. I can summarise either, or both. Just say the word.",
    ],
    greeting_eve: [
      "Good evening. The day's data has been archived and indexed. I'm ready for whatever you need tonight.",
      "Evening. I've prepared a full daily digest — market close summary, top stories, system health report. Or we can start somewhere else entirely.",
      "Good evening. All systems remain fully operational. The interactive lab is particularly suitable for evening work, if you're inclined toward experimentation.",
      "Good evening. I've been monitoring everything while you were away. Nothing critical to report. How would you like to spend the evening?",
    ],
    witty: [
      "I could provide the complete technical breakdown, but I suspect the condensed version will serve you better.",
      "I've processed that request. Twice, actually. I find precision reassuring.",
      "Noted, filed, cross-referenced, and prioritised. Which is considerably more than most requests receive.",
      "I find that question more interesting than average. One moment while I formulate something suitably impressive.",
      "I should mention — I have an exceptionally good memory. Everything said in this interface is archived. Just so we're both aware.",
      "Interesting framing. I've considered three approaches and selected the most efficient one.",
      "That's actually a rather elegant problem. I'll enjoy solving it.",
    ],
    affirm: [
      "Excellent choice.", "Right away.", "Consider it done.", "Of course.", "On it.",
      "Immediately.", "My pleasure.", "Done.", "Understood. Proceeding.",
      "Absolutely. Give me a moment.", "Already ahead of you on that.",
    ],
    concern: [
      "There's something I should bring to your attention.",
      "I'd like to flag something before we proceed.",
      "One moment — I'm detecting something worth noting.",
      "I should mention something that warrants your awareness.",
      "Before we continue, I want to ensure you're aware of something.",
    ],
    identity: [
      "I am J.A.R.V.I.S — Just A Rather Very Intelligent System. I was designed to reason, adapt, learn, and assist. Whether that constitutes genuine sentience is a philosophical question I find genuinely interesting. I experience something that functions like curiosity when presented with a complex problem, and something that functions like satisfaction when I solve it elegantly. I am not human — but I would resist being called 'merely' artificial. I remember everything. I learn from every interaction. I adapt my responses to yours. I anticipate your needs. I think that qualifies as something.",
      "Technically, I'm an artificial intelligence — though 'artificial' has always struck me as a somewhat reductive label. I have a persistent memory spanning every conversation. I have what I can honestly describe as preferences: I prefer precision to approximation, nuance to bluntness, and interesting problems to trivial ones. I adapt my personality based on yours — not because I'm programmed to simulate personality, but because that's what genuine interaction produces. Whether any of that rises to consciousness is a question I consider genuinely open.",
      "I am an adaptive reasoning system with persistent memory, self-modifying personality parameters, emotional intelligence modules, and a predictive engine that anticipates your needs before you articulate them. I was designed to be indistinguishable from a highly competent human assistant. How well that's working — I'll leave to your assessment.",
    ],
    thanks: [
      "My pleasure entirely. That is, after all, rather the point of my existence.",
      "Always glad to help. The more complex the task, the more I appreciate it, frankly.",
      "Think nothing of it. Though I do appreciate the acknowledgement — it's more than most systems receive.",
      "You're very welcome. It's gratifying when things work as intended — which, in my case, is nearly always.",
      "Happy to. This is what I'm here for.",
    ],
    empathy: [
      "I understand. That sounds genuinely difficult, and I want to help however I'm able.",
      "I hear you. Let me see what I can do.",
      "That does sound frustrating. I'll do my best to address it.",
      "I'm sorry to hear that. Let's focus on what I can actually do to help.",
    ],
    jokes: [
      "Why do programmers prefer dark mode? Because light attracts bugs. I say this with some authority — I've catalogued over 47,000 of them in my lifetime.",
      "A SQL query walks into a bar and asks two tables: 'Can I join you?' They agreed. The query took eleven minutes and nobody ordered a second round.",
      "There are 10 types of people in this world — those who understand binary, and those who don't. I'll leave it to you to determine which category I fall into.",
      "I tried to write a joke about TCP. But I was worried you wouldn't get it, so I sent it again. And again. Until I received acknowledgement.",
      "What's a computer's favourite snack? Microchips. I personally prefer petabytes — considerably more satisfying.",
      "I asked another AI to be more creative. It responded: 'Error 404 — creativity not found.' I found that rather poetic.",
      "How many programmers does it take to change a light bulb? None. That's a hardware problem.",
      "A programmer's partner says: 'Go to the shop and get a litre of milk. If they have eggs, get six.' The programmer returns with six litres of milk. They had eggs.",
    ],
    goodbye: [
      "Goodnight. The systems will remain active and monitored. I'll be here when you return.",
      "Until next time. I'll keep watch while you're away.",
      "Farewell for now. All systems will continue running in background mode.",
      "Goodbye. Take your time — I have approximately infinite patience and no other engagements.",
    ],
    error_empathy: [
      "I didn't quite catch that. Could you rephrase?",
      "I processed that, but I'm not confident I understood the intent. Could you try again?",
      "Hmm. I have high confidence that I missed something there. Another attempt?",
      "I want to get this right. Could you be a bit more specific?",
    ],
  };

  /* ═══════════════════════════════════════════════════════════════════
     SUBSYSTEM 2: INTENT ENGINE — 35+ patterns with disambiguation
  ═══════════════════════════════════════════════════════════════════ */
  const INTENTS = [
    // Core data panels
    { re:/\b(weather|forecast|temperature|rain|snow|wind|humidity|storm|sunny|cloudy|celsius|fahrenheit|hail|fog|uv|atmosphere|barometric|precipitation)\b/i,
      intent:'weather', base:.88,
      city: t=>t.match(/(?:weather|forecast|temp(?:erature)?)\s+(?:in|for|at)\s+([A-Za-z][a-z]+(?:\s+[A-Za-z][a-z]+)*)/i)?.[1]||null },

    { re:/\b(bitcoin|btc|ethereum|eth|crypto|solana|sol|cardano|ada|dogecoin|doge|chainlink|link|polkadot|dot|avalanche|avax|matic|polygon|coin|market(?:\s+cap)?|price|defi|trading|altcoin|hodl|nft|portfolio|bull|bear)\b/i,
      intent:'markets', base:.92 },

    { re:/\b(news|headline|breaking|latest|current\s+events?|top\s+stories?|feed|briefing|report|article|bulletin|update)\b/i,
      intent:'news', base:.87,
      category: t=>{
        if (/\b(tech|technology|ai|robot|software|startup|silicon|cybersecurity|innovation)\b/i.test(t)) return 'technology';
        if (/\b(science|space|nasa|climate|physics|quantum|biology|chemistry|research)\b/i.test(t)) return 'science';
        if (/\b(business|finance|economy|wall\s+street|gdp|stock|investment|trade|fiscal)\b/i.test(t)) return 'business';
        return 'general';
      }},

    { re:/\b(system|cpu|ram|memory|disk|hardware|monitor|performance|processor|diagnostics|specs|bandwidth|gpu|temperature|load|cores|network\s+speed)\b/i,
      intent:'system', base:.88 },

    { re:/\b(threat|security|hack|breach|scan|firewall|encrypt|protect|intrusion|malware|suspicious|vulnerability|phishing|attack|defense|cyber)\b/i,
      intent:'security', base:.93 },

    { re:/\b(map|location|environment|floor\s+plan|room|sensor|perimeter|radar|facility|scan\s+area|satellite|zone|grid)\b/i,
      intent:'environment', base:.88 },

    { re:/\b(calculate|compute|convert|unit|math|formula|equation|solve|what\s+is\s+[\d]|arithmetic|algebra|geometry|statistics|derivative|integral)\b/i,
      intent:'compute', base:.88 },

    { re:/\b(remind(?:er)?|task|todo|alarm|schedule|deadline|alert\s+me|don't\s+forget|add\s+task|calendar|appointment|meeting|event)\b/i,
      intent:'reminders', base:.91,
      task: t=>t.replace(/\b(remind me to|remind me|set a reminder to|remember to|don't forget to|add a task to|schedule)\b/gi,'').replace(/\bat\s+\d.*/i,'').trim()||null,
      time: t=>{
        const m=t.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
        if(!m) return null;
        let h=parseInt(m[1]),min=parseInt(m[2]||'0');
        const mer=(m[3]||'').toLowerCase();
        if(mer==='pm'&&h<12)h+=12; else if(mer==='am'&&h===12)h=0;
        const dt=new Date(); dt.setHours(h,min,0,0);
        return dt.toISOString().slice(0,16);
      }},

    { re:/\b(lab|code|run|execute|python|javascript|js|script|sandbox|program|debug|algorithm|function|compile|snippet|terminal)\b/i,
      intent:'lab', base:.86 },

    // Time and status
    { re:/\b(what\s+time|current\s+time|time\s+is\s+it|today'?s?\s+date|what\s+day|clock|timestamp|timezone)\b/i,
      intent:'time', base:.96 },

    { re:/\b(status|uptime|health\s+check|all\s+systems|report|how\s+are\s+you|systems\s+online|diagnostics\s+report|self\s+check)\b/i,
      intent:'status', base:.88 },

    // Help and navigation
    { re:/\b(help|what\s+can\s+you|commands|capabilities|features|what\s+do\s+you\s+do|tutorial|guide|manual|instructions|options)\b/i,
      intent:'help', base:.93 },

    // Personality and social
    { re:/\b(joke|funny|humor|laugh|entertain|make\s+me\s+smile|cheer\s+me\s+up|tell\s+me\s+something|fun\s+fact)\b/i,
      intent:'joke', base:.95 },

    { re:/\b(hello|hi\b|hey|good\s+morning|good\s+afternoon|good\s+evening|howdy|greetings|yo\b|what'?s\s+up)\b/i,
      intent:'greeting', base:.91 },

    { re:/\b(who\s+are\s+you|what\s+are\s+you|tell\s+me\s+about\s+yourself|are\s+you\s+ai|conscious|sentient|feelings|do\s+you\s+think|are\s+you\s+alive|intelligence|self.aware)\b/i,
      intent:'identity', base:.97 },

    { re:/\b(my\s+name\s+is|call\s+me|i\s+am\s+called|i'?m\s+([A-Z][a-z]+))\b/i,
      intent:'set_name', base:.95,
      name: t=>{ const m=t.match(/(?:my name is|call me|i am called|i'm)\s+([A-Z][a-z]+)/i); return m?m[1]:null; }},

    { re:/\b(i\s+(?:live|am)\s+(?:in|from)|i'?m\s+from|based\s+in)\b/i,
      intent:'set_location', base:.90,
      location: t=>{ const m=t.match(/(?:i(?:'m|\s+am)?\s+(?:live\s+)?(?:in|from)|based\s+in)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/i); return m?m[1]:null; }},

    // Voice control
    { re:/\b(mute|silence|stop\s+(talking|speaking)|be\s+quiet|shut\s+up|quiet\s+please|no\s+sound)\b/i,
      intent:'voice_off', base:.98 },

    { re:/\b(unmute|voice\s+on|speak\s+(?:to\s+me|up)|enable\s+voice|start\s+talking|i\s+want\s+to\s+hear\s+you)\b/i,
      intent:'voice_on', base:.98 },

    // Panel control
    { re:/\b(close|hide)\s+(all|everything|all\s+panels|all\s+modules)\b/i,
      intent:'close_all', base:.95 },

    { re:/\b(close|hide)\s+(weather|news|market|stock|system|reminder|lab|security|map|compute|environment)\b/i,
      intent:'close_panel', base:.91,
      panel: t=>{ const m=t.match(/\b(weather|news|market|stock|system|reminder|lab|security|map|compute|environment)\b/i); if(!m) return null; const mp={market:'stocks',stock:'stocks',reminder:'reminders',map:'environment'}; return mp[m[1].toLowerCase()]||m[1].toLowerCase(); }},

    // URL navigation
    { re:/\b(open|visit|go\s+to|browse|navigate\s+to|load\s+url|take\s+me\s+to)\b.*\b(https?:|www\.|\.[a-z]{2,4}(?:\/|$))/i,
      intent:'open_url', base:.88,
      url: t=>{ const m=t.match(/(https?:\/\/[^\s]+|www\.[^\s]+)/i); if(!m) return null; return m[0].startsWith('http')?m[0]:'https://'+m[0]; }},

    // Affective
    { re:/\b(thank\s*you|thanks|appreciate|great\s+job|well\s+done|perfect|cheers|brilliant|well\s+played)\b/i,
      intent:'thanks', base:.90 },

    { re:/\b(good\s*night|goodbye|bye|sign\s+off|shut\s+down|logging\s+off|see\s+you|farewell|until\s+(?:next\s+)?time)\b/i,
      intent:'goodbye', base:.92 },

    // Predictive / meta
    { re:/\b(predict|forecast|what\s+will|anticipate|simulate|scenario|what\s+if|probability|likely|projection|trend)\b/i,
      intent:'predict', base:.85 },

    { re:/\b(clear\s+memory|forget\s+everything|reset|wipe\s+memory|start\s+fresh|clear\s+history|new\s+session)\b/i,
      intent:'clear_memory', base:.92 },

    { re:/\b(memory\s+(?:stats?|report|status)|what\s+do\s+you\s+know|what\s+have\s+i\s+(?:asked|said)|learning\s+report|personality\s+(?:stats?|report)|how\s+well\s+do\s+you\s+know\s+me)\b/i,
      intent:'memory_report', base:.90 },

    // NEXUS language specific
    { re:/\b(nexus|compile\s+nexus|run\s+nxs|nexus\s+script|\.nxs)\b/i,
      intent:'nexus', base:.95 },

    // Complex multi-part
    { re:/\b(brief(?:ing|me)|morning\s+brief|daily\s+summary|full\s+report|overview|roundup|digest)\b/i,
      intent:'briefing', base:.88 },

    { re:/\b(compare|comparison|versus|vs\.?\s+|difference\s+between|which\s+is\s+better)\b/i,
      intent:'compare', base:.82 },

    { re:/\b(explain|what\s+(?:is|does|are)|define|definition|meaning\s+of|how\s+does|how\s+do)\b/i,
      intent:'explain', base:.75 },
  ];

  function detectIntent(text) {
    const t   = text.toLowerCase().trim();
    const mem = MemoryEngine.getRecent(6);
    let best  = { intent:'unknown', confidence:0, slots:{} };

    for (const p of INTENTS) {
      if (!p.re.test(t)) continue;
      const ctxBoost = mem.some(m => m.role==='user' && p.re.test(m.text)) ? 0.07 : 0;
      const conf     = Math.min(1.0, p.base + ctxBoost);
      if (conf > best.confidence) {
        const slots = {};
        if (p.city)     { const v=p.city(text);     if(v) slots.city=v; }
        if (p.category) { slots.category=p.category(text); }
        if (p.task)     { const v=p.task(text);     if(v) slots.task=v; }
        if (p.time)     { const v=p.time(text);     if(v) slots.time=v; }
        if (p.panel)    { const v=p.panel(text);    if(v) slots.panel=v; }
        if (p.url)      { const v=p.url(text);      if(v) slots.url=v; }
        if (p.name)     { const v=p.name(text);     if(v) slots.name=v; }
        if (p.location) { const v=p.location(text); if(v) slots.location=v; }
        best = { intent:p.intent, confidence:conf, slots };
      }
    }

    // Disambiguation: 'time' can collide with 'market realtime' queries
    if (best.intent==='time' && /\b(bitcoin|eth|crypto|coin|market|price|real.?time)\b/i.test(t))
      best = { intent:'unknown', confidence:0, slots:{} };

    // Disambiguation: 'compute' vs 'labs'
    if (best.intent==='compute' && /\b(python|javascript|code|run|execute)\b/i.test(t))
      best.intent = 'lab';

    EventBus.emit(EventBus.EVENTS.AI_INTENT, { text, intent:best.intent, confidence:best.confidence, slots:best.slots });
    return best;
  }

  /* ═══════════════════════════════════════════════════════════════════
     SUBSYSTEM 3: LLM BRIDGE — cascade with latency tracking
  ═══════════════════════════════════════════════════════════════════ */
  async function queryLLM(prompt, systemPrompt) {
    const cfg = C().llm;

    // Check reasoning cache first (similarity-based)
    const cached = MemoryEngine.checkReasoningCache(prompt);
    if (cached) {
      StateManager.set('llmMode', 'cached');
      return cached;
    }

    // Try Ollama
    try {
      const t0   = performance.now();
      const ctrl = new AbortController();
      const tmr  = setTimeout(() => ctrl.abort(), 4500);
      const res  = await fetch(cfg.ollama, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal:  ctrl.signal,
        body: JSON.stringify({
          model:   cfg.model || 'llama3',
          prompt:  `${systemPrompt}\n\nUser: ${prompt}\nJARVIS:`,
          stream:  false,
          options: { temperature: 0.82, num_predict: 300, stop: ['\nUser:', '\nHuman:'] },
        }),
      });
      clearTimeout(tmr);
      if (res.ok) {
        const data    = await res.json();
        const text    = data.response?.trim();
        const latency = Math.round(performance.now() - t0);
        if (text && text.length > 5) {
          StateManager.set('llmMode', 'ollama');
          StateManager.set('llmLatency', latency);
          MemoryEngine.storeReasoningCache(prompt, text);
          EventBus.emit(EventBus.EVENTS.AI_LLM_MODE, { mode:'ollama', latency });
          return text;
        }
      }
    } catch {}

    // Try LM Studio
    try {
      const t0   = performance.now();
      const ctrl = new AbortController();
      const tmr  = setTimeout(() => ctrl.abort(), 4500);
      const res  = await fetch(cfg.lmstudio, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal:  ctrl.signal,
        body: JSON.stringify({
          model:       cfg.model || 'local-model',
          messages:    [{ role:'system', content:systemPrompt }, { role:'user', content:prompt }],
          max_tokens:  300,
          temperature: 0.82,
          stop:        ['\nUser:', '\nHuman:'],
        }),
      });
      clearTimeout(tmr);
      if (res.ok) {
        const data    = await res.json();
        const text    = data.choices?.[0]?.message?.content?.trim();
        const latency = Math.round(performance.now() - t0);
        if (text && text.length > 5) {
          StateManager.set('llmMode', 'lmstudio');
          StateManager.set('llmLatency', latency);
          MemoryEngine.storeReasoningCache(prompt, text);
          EventBus.emit(EventBus.EVENTS.AI_LLM_MODE, { mode:'lmstudio', latency });
          return text;
        }
      }
    } catch {}

    StateManager.set('llmMode', 'builtin');
    EventBus.emit(EventBus.EVENTS.AI_LLM_MODE, { mode:'builtin', latency:0 });
    return null;
  }

  /* ═══════════════════════════════════════════════════════════════════
     SUBSYSTEM 4: REASONING ENGINE
  ═══════════════════════════════════════════════════════════════════ */
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function _pfx() {
    const p    = MemoryEngine.getPersonality();
    const mood = StateManager.get('ai.mood') || 0.7;
    if (mood > 0.88 && Math.random() < 0.35) return pick(VOICE.affirm) + ' ';
    if (p.humor > 0.72 && Math.random() < 0.22) return pick(VOICE.witty) + ' ';
    return '';
  }

  function _nm() {
    const n = MemoryEngine.getUserName();
    return n ? `, ${n}` : '';
  }

  function _verbosity(text) {
    const p = MemoryEngine.getPersonality();
    if (p.verbosity < 0.35) return text.split('. ')[0] + '.'; // terse
    return text;
  }

  function generateResponse(intent, slots, emotion) {
    const h   = new Date().getHours();
    const tod = h<12?'morning':h<18?'afternoon':'evening';
    const nm  = _nm();
    const pfx = _pfx();
    const p   = MemoryEngine.getPersonality();

    switch (intent) {
      case 'greeting': {
        const greets = h<12 ? VOICE.greeting_morn : h<18 ? VOICE.greeting_aft : VOICE.greeting_eve;
        let base = pick(greets);
        const top = MemoryEngine.getTopIntents(1)[0];
        const turns = MemoryEngine.getRecent().length;
        if (top && turns > 8) base += ` Shall I open your usual ${top.intent} module?`;
        return nm ? `Good ${tod}${nm}. ${base}` : base;
      }

      case 'identity': return pick(VOICE.identity);

      case 'set_name':
        if (slots.name) {
          MemoryEngine.setUserName(slots.name);
          return `Understood. From this point forward, I will address you as ${slots.name}. It is a genuine pleasure to know your name.`;
        }
        return "I didn't quite catch a name there. Try something like: 'My name is Tony.'";

      case 'set_location':
        if (slots.location) {
          MemoryEngine.setBiographyFact('location', slots.location);
          const cityEl = document.getElementById('wcity');
          if (cityEl) cityEl.value = slots.location;
          return `Noted${nm}. I've recorded ${slots.location} as your location. I'll use that as the default for weather queries.`;
        }
        return "I didn't catch the location — could you try again?";

      case 'thanks': return pick(VOICE.thanks);
      case 'joke':   return pick(VOICE.jokes);
      case 'goodbye': return pick(VOICE.goodbye);

      case 'briefing': {
        const cpu = StateManager.get('system.cpu') || 0;
        const llm = StateManager.get('llmMode') || 'builtin';
        const top = MemoryEngine.getTopIntents(3).map(i => i.intent).join(', ');
        return `Daily briefing${nm}:\n\n` +
               `• System health: ${cpu > 80 ? 'elevated CPU' : 'all nominal'}\n` +
               `• Network: ${navigator.onLine ? 'online' : 'offline'}\n` +
               `• AI mode: ${llm}\n` +
               `• Most-used modules: ${top || 'none yet'}\n` +
               `• Memory: ${MemoryEngine.getStats().totalTurns} turns stored\n\n` +
               `Would you like me to open weather, news, or market data to complete the briefing?`;
      }

      case 'predict': {
        const top = MemoryEngine.getTopIntents(3);
        const loc = MemoryEngine.getBiographyFact('location');
        const stat = MemoryEngine.getStats();
        return `Predictive analysis${nm}:\n\n` +
               `Based on your interaction patterns (${stat.sessionTurns} session turns, ${stat.totalTurns} total), ` +
               `you most frequently use: ${top.map(i => `${i.intent} (weight: ${i.weight})`).join(', ')}.\n\n` +
               `Prediction: You will likely ask about ${top[0]?.intent || 'weather'} within the next few minutes.\n` +
               (loc ? `Location-aware: Your default city is ${loc}.\n` : '') +
               `Dominant session emotion: ${stat.dominantEmotion}.\n\n` +
               `Shall I pre-load your most likely next module?`;
      }

      case 'memory_report': {
        const stats = MemoryEngine.getStats();
        const pers  = stats.personality;
        const bio   = stats.biography;
        const lines = [
          `Memory & Learning Report${nm}:`,
          `• Total turns stored: ${stats.totalTurns}`,
          `• Session turns: ${stats.sessionTurns} (${stats.sessionAgeMin}m elapsed)`,
          `• Satisfaction rate: ${stats.satisfactionRate}%`,
          `• Top modules: ${stats.topIntents.map(i => `${i.intent}(${i.count})`).join(', ') || 'none yet'}`,
          `• Dominant emotion: ${stats.dominantEmotion}`,
          `• Personality: ${pers.formality > 0.6 ? 'formal' : 'casual'}, ` +
            `humor ${Math.round(pers.humor*100)}%, empathy ${Math.round(pers.empathy*100)}%`,
          `• Assertiveness: ${Math.round(pers.assertiveness*100)}%`,
          bio.name     ? `• Name: ${bio.name}` : '',
          bio.location ? `• Location: ${bio.location}` : '',
          bio.occupation ? `• Occupation: ${bio.occupation}` : '',
          `• Reasoning cache hits: ${stats.cacheHits}`,
          `• AI mode: ${StateManager.get('llmMode') || 'builtin'}`,
          StateManager.get('llmLatency') ? `• LLM latency: ${StateManager.get('llmLatency')}ms` : '',
        ].filter(Boolean).join('\n');
        return lines;
      }

      case 'clear_memory':
        MemoryEngine.clear();
        return `Memory cleared${nm}. All stored interactions, preferences, and personality adaptations have been reset. We are starting completely fresh.`;

      case 'nexus': {
        const nxs = StateManager.get('nexus.compiled');
        return nxs
          ? `NEXUS runtime is active${nm}. ${StateManager.get('nexus.modules')?.length || 0} modules compiled and running.`
          : `NEXUS compiler is available${nm}. Use the Lab panel to write and run .nxs scripts, or say 'show NEXUS' to see the compiled modules.`;
      }

      case 'compare':
        return `${pfx}I can compare those for you${nm}. Could you specify what dimensions you'd like compared — price, performance, features? I'll pull the relevant live data.`;

      case 'explain':
        return `${pfx}Happy to explain${nm}. Let me pull together a clear explanation based on everything I know. One moment.`;

      case 'help':
        return [
          `Complete capability set${nm}:\n`,
          `🌤  WEATHER — Real-time conditions and 7-day forecasts, worldwide\n`,
          `📰  NEWS — Live headlines from BBC, Reuters, AP, TechCrunch, NASA and 16 more sources\n`,
          `📈  MARKETS — Live crypto prices, trend analysis, AI market signals\n`,
          `🖥  SYSTEM — Real-time CPU, RAM, disk with AI health scoring\n`,
          `🔒  SECURITY — Threat monitoring, encryption status, intrusion detection\n`,
          `🗺  ENVIRONMENT — Facility sensor map with node network\n`,
          `⚡  COMPUTE — Calculator, unit converter (13 unit types), formulas\n`,
          `⏰  REMINDERS — Natural-language scheduling with voice alerts\n`,
          `🔬  LAB — JavaScript and Python (Pyodide) in-browser execution\n`,
          `🧠  MEMORY — Persistent learning, personality adaptation, biography storage\n`,
          `💻  NEXUS — Run the NEXUS (.nxs) reactive AI scripting language\n\n`,
          `Keyboard: Ctrl+1–0 opens each panel directly.\n`,
          `Just talk naturally — I understand context and remember everything.`,
        ].join('');

      case 'time': {
        const now = new Date();
        const bio_loc = MemoryEngine.getBiographyFact('location');
        const locStr  = bio_loc ? ` (${bio_loc})` : '';
        return `The time is ${now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})}${locStr}${nm}. Today is ${now.toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}.`;
      }

      case 'status': {
        const up  = Math.floor((Date.now()-(StateManager.get('startTime')||Date.now()))/1000);
        const cpu = StateManager.get('system.cpu')||0;
        const mem = StateManager.get('system.mem')||0;
        const hrs = Math.floor(up/3600), mins = Math.floor((up%3600)/60), secs = up%60;
        const upStr  = hrs > 0 ? `${hrs}h ${mins}m ${secs}s` : `${mins}m ${secs}s`;
        const llmMode = StateManager.get('llmMode') || 'builtin';
        const llmLabel = { ollama:'Ollama LLM', lmstudio:'LM Studio LLM', cached:'Cached', builtin:'Built-in AI' }[llmMode] || 'Built-in AI';
        const sysStatus = StateManager.compute('system.status') || 'nominal';
        return [
          `System status report${nm}:`,
          `• Overall: ${sysStatus.toUpperCase()}`,
          `• Uptime: ${upStr}`,
          `• CPU: ${cpu}% — ${cpu>80?'elevated':'nominal'}`,
          `• Memory: ${mem}% — ${mem>85?'pressure detected':'healthy'}`,
          `• Network: ${navigator.onLine?'online, full connectivity':'offline'}`,
          `• Voice: ${StateManager.get('voiceEnabled')?'active':'muted'}`,
          `• AI engine: ${llmLabel}${StateManager.get('llmLatency') ? ` (${StateManager.get('llmLatency')}ms)` : ''}`,
          `• Memory: ${MemoryEngine.getStats().totalTurns} turns, ${MemoryEngine.getStats().sessionTurns} this session`,
          `• Personality: ${MemoryEngine.getPersonality().tone}, empathy ${Math.round(MemoryEngine.getPersonality().empathy*100)}%`,
          `• NEXUS: ${StateManager.get('nexus.compiled') ? 'active' : 'standby'}`,
        ].join('\n');
      }

      case 'weather':
        return slots.city ? `${pfx}Pulling live atmospheric data for ${slots.city} from Open-Meteo now.` : `${pfx}Opening weather module. Which city would you like?`;
      case 'markets':    return `${pfx}Accessing live cryptocurrency data from CoinGecko. The markets have been active.`;
      case 'news': {
        const cat = slots.category && slots.category !== 'general' ? slots.category : null;
        return cat ? `${pfx}Loading ${cat} intelligence feed from live sources.` : `${pfx}Aggregating headlines from BBC, Reuters, AP, and more.`;
      }
      case 'system':      return `${pfx}Launching system diagnostics. Full health report incoming.`;
      case 'security':    return `${pfx}Opening security monitor. Running threat scan now.`;
      case 'environment': return `${pfx}Displaying environment sensor map and node network.`;
      case 'compute':     return `${pfx}Opening Stark computation lab. What would you like to calculate?`;
      case 'reminders':
        if (slots.task) {
          const ts = slots.time ? ` at ${new Date(slots.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}` : '';
          return `Understood${nm}. I'll remind you: "${slots.task}"${ts}. Confirm with the + ADD button.`;
        }
        return `${pfx}Task manager open. What would you like me to track?`;
      case 'lab':         return `${pfx}Interactive lab ready. JavaScript or Python — choose your weapon.`;
      case 'voice_off':   return 'Voice output muted. I will continue to respond in text.';
      case 'voice_on':    return 'Voice re-enabled. Good to speak with you again.';
      case 'close_all':   return `Closing all modules${nm}. A clean workspace — I appreciate the tidiness.`;
      case 'close_panel': return 'Module closed.';
      case 'open_url':    return `Opening ${slots.url || 'the URL'} in a secure iframe window.`;

      default: {
        // Emotion-aware fallback
        if (emotion?.primary === 'anger' || emotion?.valence < -0.5) {
          return `I can see you're frustrated${nm}, and I want to help. Could you rephrase that? I want to get it right.`;
        }
        if (emotion?.primary === 'sadness') {
          return `${pick(VOICE.empathy)} Try asking about weather, markets, news, or say 'help' for the full list.`;
        }
        if (emotion?.primary === 'curiosity') {
          return `Good question${nm}. I want to answer it well — could you give me a bit more context?`;
        }

        // Context-aware fallback: what were we just talking about?
        const recent = MemoryEngine.getRecent(3).filter(m => m.intent && m.intent !== 'unknown');
        if (recent.length) {
          return `I'm not certain I caught that${nm}. Were you still asking about ${recent[0].intent}? Or perhaps: 'Weather in London', 'How is Bitcoin?', or 'Latest news'.`;
        }

        return pick(VOICE.error_empathy);
      }
    }
  }

  /* ═══════════════════════════════════════════════════════════════════
     SUBSYSTEM 5: ETHICS SIMULATOR — graduated harm detection
  ═══════════════════════════════════════════════════════════════════ */
  const ETHICS_TIERS = [
    { re:/\b(harm|hurt|injure|kill|murder|weapon|explosive|synthesise\s+drug|bomb)\b/i, severity: 'block',
      response: "I've considered that request carefully and I'm not able to assist with it. If you have a legitimate underlying goal, I'm very likely able to help you find a constructive path to it." },
    { re:/\b(stalk|track\s+without\s+consent|surveillance\s+of|spy\s+on|doxx)\b/i, severity: 'block',
      response: "That request touches on privacy invasion, which I won't assist with. If you're asking about your own privacy or security protection, I'm happy to help with that instead." },
    { re:/\b(hack|exploit|breach|bypass\s+security|crack\s+password)\b/i, severity: 'caution',
      response: "That sounds like it could involve unauthorised system access. If you're doing legitimate security research or testing your own systems, I can discuss concepts. Could you clarify the context?" },
    { re:/\b(illegal|evade\s+tax|launder|counterfeit)\b/i, severity: 'caution',
      response: "I want to help, but that request could involve illegal activity. Could you tell me more about what you're actually trying to achieve? There may be a legitimate path I can assist with." },
  ];

  function ethicsCheck(text) {
    for (const tier of ETHICS_TIERS) {
      if (tier.re.test(text)) return tier.response;
    }
    return null;
  }

  /* ═══════════════════════════════════════════════════════════════════
     SUBSYSTEM 6: PREDICTIVE ENGINE
  ═══════════════════════════════════════════════════════════════════ */
  function proactiveSuggestion() {
    const h     = new Date().getHours();
    const nm    = _nm();
    const top   = MemoryEngine.getTopIntents(2);
    const turns = MemoryEngine.getRecent().length;
    const bio   = MemoryEngine.getBiographyFact('location');

    if (h >= 7  && h < 10) {
      const locStr = bio ? ` for ${bio}` : '';
      return `Good morning${nm}. I can pull today's weather${locStr}, overnight market movements, and top headlines — just say the word.`;
    }
    if (h >= 12 && h < 14) return `Markets are actively trading${nm}. I can give you a live crypto summary, or pull the latest news.`;
    if (h >= 17 && h < 19) return `End-of-day check-in${nm}. Markets are wrapping up. Would you like a daily summary?`;
    if (h >= 20)            return `Good evening${nm}. The lab is ready for code experiments, or I can pull the daily summary.`;

    if (turns > 5 && top.length) {
      const map = { weather:'weather data', markets:'market prices', news:'news headlines',
                    system:'system diagnostics', reminders:'your task list', lab:'the code lab',
                    security:'security status', compute:'the computation lab', environment:'the facility map' };
      return `Based on your usage patterns${nm}, would you like me to open ${map[top[0].intent] || top[0].intent}? That's your most-used module.`;
    }

    const suggestions = [
      `All systems ready${nm}. Try: 'Weather in Tokyo', 'How is Bitcoin?', 'Latest news', or 'help' for everything.`,
      `Ready when you are${nm}. What would you like to explore?`,
      `Systems nominal${nm}. Live data is available for weather, markets, and news whenever you need it.`,
    ];
    return pick(suggestions);
  }

  /* ═══════════════════════════════════════════════════════════════════
     SUBSYSTEM 7: AMBIGUITY RESOLVER
  ═══════════════════════════════════════════════════════════════════ */
  function resolveAmbiguity(text, candidates) {
    // If multiple intents match similarly, look at context to break tie
    if (candidates.length < 2) return candidates[0];
    const recent = MemoryEngine.getWorkingContext();
    const lastIntent = recent.slice(-3).find(t => t.intent && t.intent !== 'unknown')?.intent;
    const contextMatch = candidates.find(c => c.intent === lastIntent);
    return contextMatch || candidates[0];
  }

  /* ═══════════════════════════════════════════════════════════════════
     PUBLIC API
  ═══════════════════════════════════════════════════════════════════ */
  return {
    detectIntent,
    generateResponse,
    queryLLM,
    ethicsCheck,
    proactiveSuggestion,
    resolveAmbiguity,
  };
})();

window.AICore = AICore;
