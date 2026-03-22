/**
 * J.A.R.V.I.S MemoryEngine v2 — Advanced persistent cognition system.
 *
 * Subsystems:
 *   1. EpisodicMemory   — chronological conversation turns with embeddings
 *   2. SemanticSearch   — TF-IDF cosine similarity retrieval across all turns
 *   3. WorkingMemory    — short-term context window for active reasoning
 *   4. PersonalityCore  — self-adapting trait vector (6 dimensions)
 *   5. EmotionEngine    — 10-category valence/arousal detection
 *   6. PreferenceModel  — Bayesian-like intent frequency with decay
 *   7. BiographyStore   — persistent facts about the user
 *   8. ReasoningCache   — memoised responses for similar queries
 *   9. SatisfactionTracker — learns what responses the user approves of
 */
'use strict';

const MemoryEngine = (() => {

  const C        = () => window.JARVIS_CONFIG;
  const KEYS     = {
    memory:      () => C()?.storage?.memory      || 'jarvis_memory_v6',
    prefs:       () => C()?.storage?.prefs        || 'jarvis_prefs_v6',
    personality: () => C()?.storage?.personality  || 'jarvis_personality_v6',
    userName:    () => C()?.storage?.userName      || 'jarvis_username_v6',
    biography:   () => 'jarvis_biography_v6',
    reasoning:   () => 'jarvis_reasoning_cache_v6',
  };

  /* ── State ────────────────────────────────────────────────────────────── */
  let episodicMemory  = [];   // full turn history
  let workingMemory   = [];   // last N turns — fast access
  let userPrefs       = {};   // {intent: {count, lastUsed, weight}}
  let biography       = {};   // {name, location, occupation, interests[]}
  let reasoningCache  = [];   // [{queryEmb, response, hits, ts}]
  let userName        = null;
  let sessionStats    = { turns:0, startTime:Date.now(), emotions:[], satisfiedTurns:0 };

  let personality = {
    tone:       'formal',    // formal | casual | technical | playful
    humor:      0.6,         // 0–1: frequency of wit
    empathy:    0.8,         // 0–1: emotional responsiveness
    verbosity:  0.5,         // 0–1: length of responses
    formality:  0.7,         // 0–1: linguistic register
    assertiveness: 0.65,     // 0–1: confidence in statements
  };

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 1: EMOTION ENGINE — 10-category detection
  ══════════════════════════════════════════════════════════════════ */
  const EMOTION_LEXICON = {
    joy:       { words:['happy','great','amazing','love','wonderful','excellent','perfect','fantastic','brilliant','joy','excited','awesome','delighted','thrilled','ecstatic','pleased'],  valence:0.9,  arousal:0.8 },
    gratitude: { words:['thank','thanks','appreciate','grateful','cheers','kind','generous','thankful'],                                                                                    valence:0.85, arousal:0.3 },
    curiosity: { words:['what','how','why','curious','wonder','interesting','fascinating','explain','tell me','describe','elaborate','question'],                                           valence:0.3,  arousal:0.5 },
    surprise:  { words:['wow','whoa','really','seriously','no way','incredible','unbelievable','unexpected','remarkable','astonishing'],                                                    valence:0.4,  arousal:0.8 },
    anger:     { words:['angry','furious','hate','terrible','stupid','awful','broken','useless','idiot','damn','annoying','frustrated','outraged'],                                        valence:-0.9, arousal:0.9 },
    sadness:   { words:['sad','upset','disappointed','sorry','unfortunate','unhappy','depressed','miserable','regret','loss'],                                                              valence:-0.8, arousal:0.2 },
    fear:      { words:['worried','scared','anxious','concerned','nervous','panic','emergency','urgent','danger','critical','threat','warning'],                                            valence:-0.6, arousal:0.9 },
    disgust:   { words:['disgusting','gross','awful','horrible','revolting','repulsive','unacceptable','terrible'],                                                                        valence:-0.7, arousal:0.5 },
    trust:     { words:['trust','reliable','dependable','honest','confident','certain','sure','believe','faith'],                                                                          valence:0.6,  arousal:0.2 },
    neutral:   { words:[],                                                                                                                                                                  valence:0.0,  arousal:0.0 },
  };

  function detectEmotion(text) {
    const t = text.toLowerCase();
    let best = { emotion:'neutral', valence:0, arousal:0, score:0, confidence:0 };

    for (const [emotion, data] of Object.entries(EMOTION_LEXICON)) {
      const matched = data.words.filter(w => t.includes(w));
      const score   = matched.length;
      if (score > best.score) {
        best = {
          emotion, valence: data.valence, arousal: data.arousal,
          score, confidence: Math.min(1, score / 3),
          matched,
        };
      }
    }
    return {
      primary:    best.emotion,
      valence:    best.valence,
      arousal:    best.arousal,
      confidence: best.confidence,
      matched:    best.matched || [],
    };
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 2: SEMANTIC SEARCH — TF-IDF + cosine similarity
  ══════════════════════════════════════════════════════════════════ */
  const STOPWORDS = new Set([
    'the','a','an','is','are','was','were','be','been','have','has','had',
    'do','does','did','will','would','could','should','may','might','can',
    'this','that','these','those','and','but','or','not','with','for','from',
    'to','of','in','on','at','by','as','it','its','you','your','me','my',
    'we','our','they','their','he','she','him','her','i','am','just','very',
    'also','so','then','than','when','where','which','who','what','how','why',
    'if','all','any','some','no','more','about','after','before','during',
  ]);

  function tokenise(text) {
    return text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2 && !STOPWORDS.has(w));
  }

  function makeEmbedding(text) {
    const tokens = tokenise(text);
    const freq   = {};
    tokens.forEach(t => { freq[t] = (freq[t] || 0) + 1; });
    // TF weighting
    const total = tokens.length || 1;
    const tf    = {};
    for (const [t, c] of Object.entries(freq)) tf[t] = c / total;
    return tf;
  }

  function cosineSimilarity(a, b) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    let dot = 0, magA = 0, magB = 0;
    for (const k of keys) {
      const va = a[k] || 0, vb = b[k] || 0;
      dot += va * vb; magA += va * va; magB += vb * vb;
    }
    if (!magA || !magB) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  }

  function search(query, options = {}) {
    const { topK = 5, minScore = 0.05, role = null, intentFilter = null } = options;
    if (!episodicMemory.length) return [];

    const qEmb = makeEmbedding(query);
    return episodicMemory
      .filter(turn => !role || turn.role === role)
      .filter(turn => !intentFilter || turn.intent === intentFilter)
      .map(turn => ({ turn, score: cosineSimilarity(qEmb, turn.embedding || {}) }))
      .filter(x => x.score > minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map(x => x.turn);
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 3: WORKING MEMORY — fast short-term context
  ══════════════════════════════════════════════════════════════════ */
  const WORKING_MEMORY_SIZE = 12;

  function _updateWorkingMemory(turn) {
    workingMemory.push(turn);
    if (workingMemory.length > WORKING_MEMORY_SIZE) workingMemory.shift();
  }

  function getRecent(n = 10) { return episodicMemory.slice(-n); }

  function getWorkingContext() { return [...workingMemory]; }

  function getContext(n = 8) {
    return workingMemory
      .slice(-n)
      .map(t => `${t.role === 'user' ? 'User' : 'JARVIS'}: ${t.text}`)
      .join('\n');
  }

  function getSummaryContext() {
    // Compress older turns into topic labels, keep recent turns verbatim
    const older   = episodicMemory.slice(-30, -8);
    const topics  = [...new Set(older.map(t => t.intent).filter(Boolean))];
    const recent  = episodicMemory.slice(-8).map(t =>
      `${t.role === 'user' ? 'User' : 'JARVIS'}: ${t.text.slice(0, 100)}`
    ).join('\n');
    const topicStr = topics.length ? `Previous topics: ${topics.join(', ')}.\n` : '';
    return topicStr + recent;
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 4: PERSONALITY CORE — 6-dimensional adaptive traits
  ══════════════════════════════════════════════════════════════════ */
  function _adaptPersonality(emotion, intent) {
    const rate     = C()?.learning?.adaptationRate || 0.15;
    const decay    = C()?.learning?.emotionDecay   || 0.05;
    const e        = emotion;

    // Valence-based drift
    if (e.valence > 0.5) {
      personality.humor      = Math.min(1, personality.humor      + rate * 0.15);
      personality.formality  = Math.max(0.2, personality.formality - rate * 0.1);
    } else if (e.valence < -0.5) {
      personality.empathy    = Math.min(1, personality.empathy    + rate * 0.25);
      personality.assertiveness = Math.max(0.3, personality.assertiveness - rate * 0.1);
    }

    // Arousal-based drift
    if (e.arousal > 0.7) {
      personality.verbosity  = Math.max(0.2, personality.verbosity - rate * 0.3);
      personality.assertiveness = Math.min(1, personality.assertiveness + rate * 0.1);
    }

    // Intent-specific
    const intentEffects = {
      joke:      { humor:+0.12, formality:-0.08 },
      greeting:  { formality:-0.05 },
      thanks:    { empathy:+0.08, humor:+0.04 },
      help:      { verbosity:+0.1, assertiveness:-0.05 },
      status:    { formality:+0.05, assertiveness:+0.05 },
      identity:  { verbosity:+0.15 },
      compute:   { tone:'technical', verbosity:+0.1 },
    };
    const effect = intentEffects[intent];
    if (effect) {
      for (const [trait, delta] of Object.entries(effect)) {
        if (typeof delta === 'string') personality[trait] = delta;
        else if (personality[trait] !== undefined)
          personality[trait] = Math.max(0, Math.min(1, personality[trait] + delta));
      }
    }

    // Natural decay toward neutral values
    const NEUTRAL = { humor:0.6, empathy:0.8, verbosity:0.5, formality:0.7, assertiveness:0.65 };
    for (const [trait, neutral] of Object.entries(NEUTRAL)) {
      if (typeof personality[trait] === 'number') {
        personality[trait] += (neutral - personality[trait]) * decay;
      }
    }

    StateManager.set('ai.personality', { ...personality });
    _savePersonality();
    EventBus.emit(EventBus.EVENTS.AI_PERSONALITY, { ...personality });
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 5: PREFERENCE MODEL — weighted intent tracking
  ══════════════════════════════════════════════════════════════════ */
  const RECENCY_WEIGHT = 0.95; // decay factor per day

  function _updatePrefs(intent) {
    if (!intent || intent === 'unknown') return;
    const now = Date.now();
    if (!userPrefs[intent]) userPrefs[intent] = { count:0, lastUsed:now, weight:0 };
    const daysSince = (now - userPrefs[intent].lastUsed) / 86400000;
    const decayed   = userPrefs[intent].weight * Math.pow(RECENCY_WEIGHT, daysSince);
    userPrefs[intent].weight   = decayed + 1;
    userPrefs[intent].count    = (userPrefs[intent].count || 0) + 1;
    userPrefs[intent].lastUsed = now;
    try { localStorage.setItem(KEYS.prefs(), JSON.stringify(userPrefs)); } catch {}
  }

  function getTopIntents(n = 5) {
    return Object.entries(userPrefs)
      .sort((a, b) => b[1].weight - a[1].weight)
      .slice(0, n)
      .map(([intent, data]) => ({ intent, count: data.count, weight: +data.weight.toFixed(2) }));
  }

  function getPreferredPanel() {
    const top = getTopIntents(1)[0];
    if (!top) return null;
    const panelMap = { weather:'weather', markets:'stocks', news:'news', system:'system',
                       security:'security', reminders:'reminders', lab:'lab', compute:'compute', environment:'environment' };
    return panelMap[top.intent] || null;
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 6: BIOGRAPHY STORE — persistent user facts
  ══════════════════════════════════════════════════════════════════ */
  function setBiographyFact(key, value) {
    biography[key] = value;
    try { localStorage.setItem(KEYS.biography(), JSON.stringify(biography)); } catch {}
  }

  function getBiographyFact(key) { return biography[key]; }

  function _extractBiographyFacts(text, intent) {
    // Extract location mentions
    const locMatch = text.match(/\b(?:i(?:'m| am) (?:in|from)|i live in)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/i);
    if (locMatch) setBiographyFact('location', locMatch[1]);

    // Extract occupation
    const jobMatch = text.match(/\b(?:i(?:'m| am) (?:a|an)|i work as a?n?)\s+([a-z][\w\s]{2,20})/i);
    if (jobMatch) setBiographyFact('occupation', jobMatch[1].trim());

    // Extract interest topics from intent history
    if (intent && intent !== 'unknown') {
      if (!biography.interests) biography.interests = [];
      if (!biography.interests.includes(intent)) biography.interests.push(intent);
      if (biography.interests.length > 10) biography.interests.shift();
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 7: REASONING CACHE — memoised responses
  ══════════════════════════════════════════════════════════════════ */
  const CACHE_MAX_AGE  = 5 * 60 * 1000; // 5 minutes
  const CACHE_MIN_SIMILARITY = 0.75;

  function checkReasoningCache(query) {
    const qEmb = makeEmbedding(query);
    const now  = Date.now();
    for (const entry of reasoningCache) {
      if (now - entry.ts > CACHE_MAX_AGE) continue;
      const sim = cosineSimilarity(qEmb, entry.queryEmb);
      if (sim >= CACHE_MIN_SIMILARITY) {
        entry.hits++;
        return entry.response;
      }
    }
    return null;
  }

  function storeReasoningCache(query, response) {
    reasoningCache.push({ queryEmb: makeEmbedding(query), response, ts: Date.now(), hits:0 });
    if (reasoningCache.length > 50) reasoningCache.shift();
    try { localStorage.setItem(KEYS.reasoning(), JSON.stringify(reasoningCache.slice(-20))); } catch {}
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSYSTEM 8: SATISFACTION TRACKER
  ══════════════════════════════════════════════════════════════════ */
  function recordSatisfaction(positive) {
    if (positive) sessionStats.satisfiedTurns++;
    // Adapt personality positively on satisfaction signal
    if (positive) {
      personality.humor     = Math.min(1, personality.humor     + 0.02);
      personality.empathy   = Math.min(1, personality.empathy   + 0.01);
      personality.verbosity = personality.verbosity; // no change
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     CORE MEMORY OPERATIONS
  ══════════════════════════════════════════════════════════════════ */
  function addTurn(role, text, intent) {
    const emotion   = detectEmotion(text);
    const embedding = makeEmbedding(text);
    const turn = { role, text, intent: intent || null, emotion, ts: Date.now(), embedding, id: Date.now() + Math.random() };
    episodicMemory.push(turn);
    _updateWorkingMemory(turn);

    const limit = C()?.learning?.memoryLimit || 200;
    if (episodicMemory.length > limit) episodicMemory.shift();

    if (role === 'user') {
      _adaptPersonality(emotion, intent);
      _updatePrefs(intent);
      _extractBiographyFacts(text, intent);
      sessionStats.turns++;
      sessionStats.emotions.push(emotion.primary);
      if (sessionStats.emotions.length > 50) sessionStats.emotions.shift();
      StateManager.set('ai.sessionTurns', sessionStats.turns);
      StateManager.set('ai.lastEmotion', emotion);
      StateManager.set('ai.lastIntent', intent);
    }

    _saveMemory();
    EventBus.emit(EventBus.EVENTS.AI_MEMORY_UPDATE, { role, intent, emotion });
    return turn;
  }

  function getPersonality() { return { ...personality }; }
  function getUserName()    { return userName; }

  function setUserName(name) {
    userName = name;
    StateManager.set('ai.userName', name);
    setBiographyFact('name', name);
    try { localStorage.setItem(KEYS.userName(), name); } catch {}
  }

  /* ── Persistence ──────────────────────────────────────────────────────── */
  function _saveMemory() {
    try { localStorage.setItem(KEYS.memory(), JSON.stringify(episodicMemory.slice(-60))); } catch {}
  }
  function _savePersonality() {
    try { localStorage.setItem(KEYS.personality(), JSON.stringify(personality)); } catch {}
  }

  function load() {
    try { const d = localStorage.getItem(KEYS.memory());      if (d) episodicMemory = JSON.parse(d); } catch {}
    try { const d = localStorage.getItem(KEYS.prefs());       if (d) userPrefs = JSON.parse(d); } catch {}
    try { const d = localStorage.getItem(KEYS.personality()); if (d) Object.assign(personality, JSON.parse(d)); } catch {}
    try { const d = localStorage.getItem(KEYS.biography());   if (d) biography = JSON.parse(d); } catch {}
    try { const d = localStorage.getItem(KEYS.reasoning());   if (d) reasoningCache = JSON.parse(d); } catch {}
    try { userName = localStorage.getItem(KEYS.userName()) || null; if (userName) StateManager.set('ai.userName', userName); } catch {}
    // Rebuild working memory from last N episodic turns
    workingMemory = episodicMemory.slice(-WORKING_MEMORY_SIZE);
    StateManager.set('ai.personality', { ...personality });
    StateManager.set('ai.totalTurns', episodicMemory.length);
  }

  function clear() {
    episodicMemory = []; workingMemory = []; userPrefs = {}; biography = {};
    reasoningCache = []; userName = null; sessionStats = { turns:0, startTime:Date.now(), emotions:[], satisfiedTurns:0 };
    Object.assign(personality, { tone:'formal', humor:0.6, empathy:0.8, verbosity:0.5, formality:0.7, assertiveness:0.65 });
    try {
      [KEYS.memory(), KEYS.prefs(), KEYS.personality(), KEYS.biography(), KEYS.reasoning(), KEYS.userName()]
        .forEach(k => localStorage.removeItem(k));
    } catch {}
    StateManager.set('ai.personality', { ...personality });
  }

  function getStats() {
    const emotionFreq = {};
    sessionStats.emotions.forEach(e => { emotionFreq[e] = (emotionFreq[e] || 0) + 1; });
    const dominantEmotion = Object.entries(emotionFreq).sort((a,b)=>b[1]-a[1])[0]?.[0] || 'neutral';

    return {
      totalTurns:       episodicMemory.length,
      sessionTurns:     sessionStats.turns,
      satisfactionRate: sessionStats.turns ? Math.round(sessionStats.satisfiedTurns / sessionStats.turns * 100) : 0,
      topIntents:       getTopIntents(5),
      personality:      getPersonality(),
      userName,
      biography,
      dominantEmotion,
      emotionFreq,
      cacheHits:        reasoningCache.reduce((a, c) => a + c.hits, 0),
      sessionAgeMin:    Math.round((Date.now() - sessionStats.startTime) / 60000),
    };
  }

  load();

  return {
    // Core
    addTurn, getRecent, getContext, getSummaryContext,
    getWorkingContext, search,
    // Personality
    getPersonality, getUserName, setUserName,
    // Preferences
    getTopIntents, getPreferredPanel,
    // Biography
    setBiographyFact, getBiographyFact,
    // Reasoning cache
    checkReasoningCache, storeReasoningCache,
    // Satisfaction
    recordSatisfaction,
    // Emotion
    detectEmotion,
    // Stats & lifecycle
    getStats, load, clear,
  };
})();

window.MemoryEngine = MemoryEngine;
