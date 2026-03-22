/**
 * J.A.R.V.I.S ChatEngine — Connects UI to AICore + MemoryEngine.
 *
 * Flow:
 * 1. User types/speaks → sendMessage()
 * 2. Intent detected via AICore.detectIntent()
 * 3. Ethics check via AICore.ethicsCheck()
 * 4. Try LLM (Ollama/LM Studio) for open-ended queries
 * 5. Fall back to AICore.generateResponse() (built-in, always works)
 * 6. Response stored in MemoryEngine, voiced via VoiceEngine
 * 7. Side effects: panels opened, slots applied
 *
 * FIX #2: `text` variable was referenced inside _handleSideEffects() but was
 *         scoped only to sendMessage(). Now _handleSideEffects() receives `text`
 *         as an explicit parameter.
 *
 * FIX #3: MemoryEngine.addTurn() was called twice per user message — once inside
 *         addMsg() and once explicitly in sendMessage(). The call in addMsg() is
 *         now a pure UI + StateManager operation only; intent-aware memory writes
 *         happen once in sendMessage() with the intent attached.
 */
'use strict';

const ChatEngine = (() => {
  let recognition = null;
  let isListening = false;

  /* ── Intents handled purely by built-in rules (no LLM needed) ──── */
  const RULE_BASED_INTENTS = new Set([
    'weather','markets','news','system','security','environment','compute',
    'reminders','lab','open_url','voice_off','voice_on','close_all',
    'close_panel','time','status','set_name','clear_memory','memory_report',
    'predict','goodbye','thanks','joke',
  ]);

  /* ── Init ─────────────────────────────────────────────────────────── */
  function init() {
    const ci    = $id('cinput');
    const bsend = $id('bsend');
    const bmic  = $id('bmic');
    if (!ci || !bsend || !bmic) return;

    ci.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });
    ci.addEventListener('input', () => {
      ci.style.height = 'auto';
      ci.style.height = Math.min(ci.scrollHeight, 100) + 'px';
    });
    bsend.addEventListener('click', sendMessage);
    bmic.addEventListener('click',  toggleMic);

    document.querySelectorAll('.qchip').forEach(c =>
      c.addEventListener('click', () => { ci.value = c.dataset.cmd; sendMessage(); })
    );
  }

  /* ── Message rendering (UI + StateManager only — no MemoryEngine) ─ */
  function addMsg(role, text, emotion) {
    const box = $id('chatmsgs'); if (!box) return;
    const ts  = new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    const d   = mkEl('div', `msg${role === 'user' ? ' usr' : ''}`);

    // Small emotion indicator badge on JARVIS messages
    let badge = '';
    if (role === 'jarvis' && emotion?.primary && emotion.primary !== 'neutral') {
      const icons = { joy:'😊', gratitude:'🙏', curiosity:'🤔', concern:'⚠', anger:'😐' };
      const icon  = icons[emotion.primary];
      if (icon) badge = `<span style="font-size:10px;margin-right:4px;opacity:.65">${icon}</span>`;
    }

    d.innerHTML =
      `<div class="mavt">${role === 'user' ? 'U' : 'J'}</div>` +
      `<div class="mcont">` +
        `<div class="mmeta">${role === 'user' ? 'YOU' : 'J.A.R.V.I.S'} ` +
          `<span style="color:var(--t2)">${ts}</span></div>` +
        `<div class="mbub">${badge}${esc(text)}</div>` +
      `</div>`;

    box.appendChild(d);
    box.scrollTop = box.scrollHeight;

    // StateManager history (for panel refresh compatibility)
    const hist = StateManager.get('chatHistory') || [];
    hist.push({ role, content: text, ts });
    if (hist.length > 100) hist.shift();
    StateManager.set('chatHistory', hist);
  }

  /* ── Typing indicator ─────────────────────────────────────────────── */
  function showTyping() {
    const box = $id('chatmsgs'); if (!box) return;
    const d   = mkEl('div', 'msg'); d.id = 'tyind';
    d.innerHTML =
      '<div class="mavt">J</div>' +
      '<div class="mcont"><div class="mmeta">J.A.R.V.I.S</div>' +
      '<div class="mbub"><span class="tdot"></span><span class="tdot"></span><span class="tdot"></span></div>' +
      '</div>';
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
  }
  function removeTyping() { $id('tyind')?.remove(); }

  /* ── JARVIS respond (called after thinking delay) ─────────────────── */
  function jarvisRespond(text, emotion) {
    if (!text?.trim()) return;
    removeTyping();
    addMsg('jarvis', text, emotion);
    // Write assistant turn to memory (intent not needed for assistant turns)
    MemoryEngine.addTurn('assistant', text);
    VoiceEngine.speak(text, emotion);
    EventBus.emit(EventBus.EVENTS.CHAT_RESPOND, { text });
  }

  /* ── Main send handler ────────────────────────────────────────────── */
  async function sendMessage() {
    const ci   = $id('cinput');
    const text = ci?.value?.trim();
    if (!text) return;

    // Render user bubble immediately (UI only — no MemoryEngine write yet)
    addMsg('user', text);
    ci.value = '';
    ci.style.height = 'auto';
    showTyping();
    EventBus.emit(EventBus.EVENTS.CHAT_MESSAGE, { text });

    // Detect emotion for response modulation
    const emotion = MemoryEngine.detectEmotion(text);

    // Ethics check — blocks harmful requests before any processing
    const ethicsBlock = AICore.ethicsCheck(text);
    if (ethicsBlock) {
      // Write the blocked user turn to memory so context is preserved
      MemoryEngine.addTurn('user', text, 'ethics_blocked');
      return jarvisRespond(ethicsBlock, { primary: 'concern' });
    }

    // Detect intent
    const { intent, slots } = AICore.detectIntent(text);

    // FIX #3: Write user turn to memory ONCE here, with intent attached.
    // addMsg() above only handles UI — MemoryEngine is written only here.
    MemoryEngine.addTurn('user', text, intent);

    // Determine response: try LLM for open-ended intents, else use built-in
    const isRuleBased = RULE_BASED_INTENTS.has(intent);
    let response = null;

    if (!isRuleBased) {
      // Open-ended query: try local LLM first (Ollama / LM Studio)
      const systemPrompt = _buildSystemPrompt();
      const llmReply     = await AICore.queryLLM(text, systemPrompt);
      if (llmReply) {
        // Update LLM mode badge
        const mode = StateManager.get('llmMode') || 'builtin';
        _updateLLMBadge(mode);
        response = llmReply;
      }
    }

    // Always fall back to built-in if LLM unavailable or rule-based
    if (!response) response = AICore.generateResponse(intent, slots, emotion);

    // FIX #2: Pass `text` explicitly to _handleSideEffects — no longer relies
    //          on closure over the outer `text` variable (which is out of scope).
    setTimeout(() => {
      _handleSideEffects(intent, slots, text);
      jarvisRespond(response, emotion);
    }, 380 + Math.random() * 280);
  }

  /* ── LLM badge updater ─────────────────────────────────────────────── */
  function _updateLLMBadge(mode) {
    const labels = { builtin:'AI: BUILT-IN', ollama:'AI: OLLAMA LLM', lmstudio:'AI: LM STUDIO' };
    const label  = labels[mode] || 'AI: BUILT-IN';
    const badge  = $id('llmbadge');
    const status = $id('llmstatus');
    if (badge)  badge.textContent  = label;
    if (status) status.textContent = 'AI MODE: ' + label.replace('AI: ', '');
  }

  /* ── System prompt builder for LLM ────────────────────────────────── */
  function _buildSystemPrompt() {
    const p    = MemoryEngine.getPersonality();
    const name = MemoryEngine.getUserName();
    const ctx  = MemoryEngine.getContext(6);
    const tone = p.formality > 0.6 ? 'formal, precise, and slightly wry' : 'warm and conversational';
    return [
      'You are J.A.R.V.I.S, Tony Stark\'s AI from Iron Man. You are intelligent, witty, and helpful.',
      `Your personality is ${tone}. Humor: ${Math.round(p.humor * 100)}%. Empathy: ${Math.round(p.empathy * 100)}%.`,
      name ? `Address the user as ${name}.` : '',
      ctx ? `Recent conversation:\n${ctx}` : '',
      'Respond in 1–3 sentences. Be concise, in-character, and genuinely helpful.',
    ].filter(Boolean).join('\n');
  }

  /* ── Side effects: open panels, prefill slots ───────────────────────
     FIX #2: `userText` is the user's raw input, passed explicitly as a
     parameter instead of captured from an outer closure.               */
  function _handleSideEffects(intent, slots, userText) {
    switch (intent) {

      case 'weather':
        if (slots.city) {
          const wcity = $id('wcity');
          if (wcity) wcity.value = slots.city;
          StateManager.setInit('weather', false);
        }
        PanelManager.showPanel('weather');
        break;

      case 'markets':
        PanelManager.showPanel('stocks');
        break;

      case 'news':
        if (slots.category) {
          StateManager.set('news.category', slots.category);
          StateManager.setInit('news', false);
        }
        PanelManager.showPanel('news');
        break;

      case 'system':      PanelManager.showPanel('system');      break;
      case 'security':    PanelManager.showPanel('security');    break;
      case 'environment': PanelManager.showPanel('environment'); break;
      case 'compute':     PanelManager.showPanel('compute');     break;

      case 'reminders':
        PanelManager.showPanel('reminders');
        if (slots.task) RemindersSystem?.prefill(slots.task, slots.time || '');
        break;

      case 'lab': {
        // FIX #2: `userText` is now the correct parameter — no ReferenceError
        PanelManager.showPanel('lab');
        const cm = userText?.match(/```[\s\S]+?```|`[^`]+`/);
        if (cm && typeof LabUtils !== 'undefined') {
          const code = LabUtils.stripCodeFence(cm[0]);
          const lang = LabUtils.detectLanguage(code);
          const le   = $id('lablang'); if (le) le.value = lang;
          const ed   = $id('labedit'); if (ed) ed.value = code;
        }
        break;
      }

      case 'open_url':
        if (slots.url) Modal.openExternal(slots.url, 'External Resource');
        break;

      case 'voice_off':
        VoiceEngine.stop();
        StateManager.set('voiceEnabled', false);
        $id('bvoice')?.classList.add('vmuted');
        break;

      case 'voice_on':
        if (!StateManager.get('voiceEnabled')) VoiceEngine.toggle();
        $id('bvoice')?.classList.remove('vmuted');
        break;

      case 'close_all':
        ['weather','news','stocks','system','security','environment','compute','reminders','lab']
          .forEach(id => PanelManager.hidePanel(id));
        break;

      case 'close_panel':
        if (slots.panel) PanelManager.hidePanel(slots.panel);
        break;
    }
  }

  /* ── Voice / microphone input ─────────────────────────────────────── */
  function toggleMic() {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      Toast.show('Voice input not supported in this browser.', 'warning');
      return;
    }
    if (isListening) { recognition?.stop(); return; }

    const SR   = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SR();
    recognition.lang            = 'en-US';
    recognition.interimResults  = false;
    recognition.maxAlternatives = 1;

    recognition.onstart  = () => {
      isListening = true;
      $id('bmic')?.classList.add('lis');
      Toast.show('Listening...', 'info');
    };
    recognition.onresult = e => {
      const t = e.results[0][0].transcript;
      const ci = $id('cinput');
      if (ci) ci.value = t;
      sendMessage();
    };
    recognition.onerror  = e => { Toast.show(`Voice error: ${e.error}`, 'error'); };
    recognition.onend    = () => {
      isListening = false;
      $id('bmic')?.classList.remove('lis');
    };
    recognition.start();
  }

  return { init, addMsg, jarvisRespond, sendMessage };
})();

window.ChatEngine = ChatEngine;
