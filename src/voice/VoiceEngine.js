/**
 * J.A.R.V.I.S VoiceEngine v2 — Advanced human-like TTS.
 *
 * Subsystems:
 *   1. VoiceSelector    — fingerprints available voices, picks most human-like
 *   2. TextPreprocessor — SSML-like expansion, abbreviation handling
 *   3. SentenceChunker  — splits text into naturally-paced utterances
 *   4. EmotionModulator — adapts rate/pitch/volume per sentence + emotion state
 *   5. PlaybackQueue    — manages ordering with inter-sentence pauses
 *   6. ChromeWatchdog   — prevents Chrome's speechSynthesis stall bug
 *   7. VisemeTracker    — fires events for future lip-sync animation
 */
'use strict';

const VoiceEngine = (() => {
  const cfg = () => window.JARVIS_CONFIG?.voice || { rate:0.87, pitch:0.78, volume:0.98 };

  /* ── State ──────────────────────────────────────────────────────────── */
  let queue         = [];
  let isSpeaking    = false;
  let selectedVoice = null;
  let voiceQuality  = 0;    // 0=basic, 1=enhanced, 2=neural
  let totalWordsSpoken = 0;
  let sessionPhrases   = 0;

  /* ═════════════════════════════════════════════════════════════════
     SUBSYSTEM 1: VOICE SELECTOR — neural voice fingerprinting
  ═════════════════════════════════════════════════════════════════ */
  const VOICE_SCORES = [
    { pattern:/microsoft ryan/i,       score:100, quality:2 },
    { pattern:/google uk english male/i, score:95, quality:2 },
    { pattern:/microsoft guy/i,        score:90, quality:2 },
    { pattern:/microsoft aria/i,       score:88, quality:2 },
    { pattern:/microsoft david/i,      score:82, quality:1 },
    { pattern:/google us english/i,    score:75, quality:1 },
    { pattern:/alex/i,                 score:70, quality:1 },
    { pattern:/daniel/i,               score:68, quality:1 },
    { pattern:/fred/i,                 score:40, quality:0 },
  ];

  function pickVoice() {
    if (selectedVoice) return selectedVoice;
    const voices = speechSynthesis.getVoices();
    if (!voices.length) return null;

    // Score each voice
    const scored = voices
      .filter(v => v.lang.startsWith('en'))
      .map(v => {
        for (const rule of VOICE_SCORES) {
          if (rule.pattern.test(v.name)) return { voice:v, score:rule.score, quality:rule.quality };
        }
        // Prefer Google/Microsoft voices generically
        const baseScore = v.localService ? 30 : 50;
        const nameBonus = /google|microsoft/i.test(v.name) ? 20 : 0;
        return { voice:v, score:baseScore + nameBonus, quality:0 };
      });

    if (!scored.length) {
      selectedVoice = voices[0];
      return selectedVoice;
    }

    scored.sort((a, b) => b.score - a.score);
    selectedVoice = scored[0].voice;
    voiceQuality  = scored[0].quality;
    return selectedVoice;
  }

  /* ═════════════════════════════════════════════════════════════════
     SUBSYSTEM 2: TEXT PREPROCESSOR
  ═════════════════════════════════════════════════════════════════ */
  const EXPANSIONS = [
    [/\bJARVIS\b/g,             'Jarvis'],
    [/\bAI\b/g,                 'A.I.'],
    [/\bCPU\b/g,                'C.P.U.'],
    [/\bRAM\b/g,                'ram'],
    [/\bAPI\b/g,                'A.P.I.'],
    [/\bURL\b/g,                'U.R.L.'],
    [/\bETH\b/g,                'Ethereum'],
    [/\bBTC\b/g,                'Bitcoin'],
    [/\bLLM\b/g,                'L.L.M.'],
    [/\bNXS\b/g,                'Nexus'],
    [/\bNEXUS\b/g,              'Nexus'],
    [/\bTLS\b/g,                'T.L.S.'],
    [/\bAES\b/g,                'A.E.S.'],
    [/(\d+)%/g,                 '$1 percent'],
    [/\$(\d[\d,]+)/g,           '$1 dollars'],
    [/(\d+)°C/g,                '$1 degrees Celsius'],
    [/(\d+)°F/g,                '$1 degrees Fahrenheit'],
    [/(\d+)°/g,                 '$1 degrees'],
    [/(\d+)km\/h/g,             '$1 kilometres per hour'],
    [/(\d+)ms\b/g,              '$1 milliseconds'],
    [/[•·]\s+/g,                '. '],
    [/[\*_`~#\[\]]/g,           ''],
    [/https?:\/\/[^\s]*/g,      'a web link'],
    [/\s{2,}/g,                 ' '],
  ];

  function preProcess(text) {
    let out = String(text || '');
    for (const [re, rep] of EXPANSIONS) out = out.replace(re, rep);
    return out.trim();
  }

  /* ═════════════════════════════════════════════════════════════════
     SUBSYSTEM 3: SENTENCE CHUNKER — cross-browser safe splitting
     NO lookbehind — compatible with Safari, Firefox, Chrome
  ═════════════════════════════════════════════════════════════════ */
  function chunkText(text) {
    const processed = preProcess(text);
    const sentences = [];
    let   current   = '';

    for (let i = 0; i < processed.length; i++) {
      current += processed[i];

      // Sentence-end: . ! ? followed by space + uppercase
      if ('.!?'.includes(processed[i])) {
        const next1 = processed[i + 1];
        const next2 = processed[i + 2];
        if (next1 === ' ' && next2 && next2 >= 'A' && next2 <= 'Z') {
          sentences.push(current.trim());
          current = '';
          i++; // skip the space
          continue;
        }
      }

      // Long clause: split on semicolons or commas before conjunctions
      if ((processed[i] === ';' || processed[i] === ',') && current.length > 80) {
        const nextWord = processed.slice(i + 1).match(/^\s*(\w+)/)?.[1]?.toLowerCase();
        if (['and','but','or','so','yet','nor','although','because','since'].includes(nextWord)) {
          sentences.push(current.trim());
          current = '';
        }
      }
    }

    if (current.trim()) sentences.push(current.trim());

    // Sub-split very long single sentences at natural pause points
    const result = [];
    for (const s of sentences) {
      if (s.length <= 140) { result.push(s); continue; }
      const sub = s.split(/,\s+(?=\w{4,})/);
      result.push(...sub.filter(x => x.trim()));
    }

    return result.length ? result : [processed];
  }

  /* ═════════════════════════════════════════════════════════════════
     SUBSYSTEM 4: EMOTION MODULATOR
  ═════════════════════════════════════════════════════════════════ */
  function getParams(sentence, emotion) {
    const v = cfg();
    let rate  = v.rate;
    let pitch = v.pitch;
    let vol   = v.volume;
    const s   = sentence.toLowerCase();

    // Sentence type adjustments
    if (sentence.endsWith('?'))  { pitch += 0.12; rate -= 0.04; }
    if (sentence.endsWith('!'))  { rate  += 0.09; pitch += 0.06; }
    if (/\d{4,}/.test(sentence)) { rate  -= 0.08; } // slow for numeric data
    if (/\b(warning|alert|critical|urgent|danger)\b/i.test(s))   { pitch += 0.1; vol = Math.min(1, vol + 0.04); }
    if (/\b(error|fail|unable|cannot|broken)\b/i.test(s))        { pitch -= 0.05; }
    if (/\b(excellent|perfect|brilliant|wonderful)\b/i.test(s))  { pitch += 0.07; rate += 0.04; }

    // Emotion-based modulation
    if (emotion) {
      const { primary, arousal = 0 } = emotion;
      if (primary === 'joy')      { pitch += 0.08; rate += 0.05; }
      if (primary === 'anger')    { pitch += 0.06; rate += 0.04; }
      if (primary === 'sadness')  { rate  -= 0.08; pitch -= 0.06; vol = Math.max(0.7, vol - 0.05); }
      if (primary === 'fear')     { rate  += 0.07; pitch += 0.05; }
      if (primary === 'curiosity'){ rate  -= 0.02; }
      if (arousal > 0.7)          { rate  += 0.04; }
      if (arousal < 0.2)          { rate  -= 0.06; }
    }

    // Voice quality degradation at extremes
    if (voiceQuality < 1) { rate = Math.min(rate, 1.0); }

    return {
      rate:   Math.max(0.5, Math.min(1.5, rate)),
      pitch:  Math.max(0.4, Math.min(2.0, pitch)),
      volume: Math.max(0.4, Math.min(1.0, vol)),
    };
  }

  /* ═════════════════════════════════════════════════════════════════
     SUBSYSTEM 5: PLAYBACK QUEUE
  ═════════════════════════════════════════════════════════════════ */
  function speak(text, emotion) {
    if (!text?.trim()) return;
    if (!StateManager.get('voiceEnabled')) return;
    if (!('speechSynthesis' in window)) return;

    const chunks = chunkText(text);
    queue.push(...chunks.map(c => ({ text:c, emotion })));
    if (!isSpeaking) playNext();
    sessionPhrases++;
  }

  function playNext() {
    if (!queue.length) {
      isSpeaking = false;
      hideEl('voicelay');
      StateManager.set('isSpeaking', false);
      return;
    }

    isSpeaking = true;
    showEl('voicelay');
    StateManager.set('isSpeaking', true);

    const { text: chunk, emotion } = queue.shift();
    const params = getParams(chunk, emotion);
    const utt    = new SpeechSynthesisUtterance(chunk);
    const voice  = pickVoice();

    utt.rate   = params.rate;
    utt.pitch  = params.pitch;
    utt.volume = params.volume;
    if (voice) utt.voice = voice;

    // Pause duration adapts to sentence type
    const pauseMs = chunk.endsWith('?') ? 400
                  : chunk.endsWith('!') ? 240
                  : chunk.length > 100  ? 350
                  : 260;

    /* SUBSYSTEM 6: CHROME WATCHDOG — prevents 15s stall */
    const watchdog = setTimeout(() => {
      speechSynthesis.cancel();
      isSpeaking = false;
      playNext();
    }, Math.max(15000, chunk.length * 90));

    utt.onend = () => {
      clearTimeout(watchdog);
      totalWordsSpoken += chunk.split(/\s+/).length;
      if (queue.length) setTimeout(playNext, pauseMs);
      else { isSpeaking = false; hideEl('voicelay'); StateManager.set('isSpeaking', false); }
    };

    utt.onerror = (e) => {
      clearTimeout(watchdog);
      if (e.error !== 'interrupted') console.warn('[VoiceEngine] error:', e.error);
      isSpeaking = false;
      setTimeout(playNext, 100);
    };

    /* SUBSYSTEM 7: VISEME TRACKER — fire events for animation */
    utt.onboundary = (e) => {
      EventBus.emit('voice:boundary', { name: e.name, charIndex: e.charIndex, elapsedTime: e.elapsedTime });
    };

    speechSynthesis.speak(utt);
  }

  /* ── Controls ────────────────────────────────────────────────────── */
  function stop() {
    speechSynthesis.cancel();
    queue      = [];
    isSpeaking = false;
    hideEl('voicelay');
    StateManager.set('isSpeaking', false);
  }

  function toggle() {
    const cur = StateManager.get('voiceEnabled');
    StateManager.set('voiceEnabled', !cur);
    if (cur) stop();
    EventBus.emit(EventBus.EVENTS.VOICE_TOGGLE, !cur);
    return !cur;
  }

  function getStats() {
    return { totalWordsSpoken, sessionPhrases, voiceQuality, voiceName: selectedVoice?.name || 'none' };
  }

  /* ── Browser voice list initialisation ──────────────────────────── */
  if ('speechSynthesis' in window) {
    speechSynthesis.addEventListener('voiceschanged', () => {
      selectedVoice = null; // force re-selection
      pickVoice();          // pre-warm
    });
    speechSynthesis.getVoices(); // trigger load
  }

  return { speak, stop, toggle, pickVoice, getStats };
})();

window.VoiceEngine = VoiceEngine;
