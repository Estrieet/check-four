/**
 * JARVIS LabSystem — Sandboxed JS + Python (Pyodide WASM) code execution.
 * Depends on: LabUtils, LabAI, StateManager, VoiceEngine, Toast
 */
'use strict';

const LabSystem = (() => {
  let pyodide         = null;
  let pyLoading       = false;
  let _pyodideReady   = false;   // exposed for LabAI.preRunMessage
  let sandboxFrame    = null;
  let sandboxListener = null;
  let execStart       = 0;

  function init() {
    if (StateManager.isInit('lab')) return;
    StateManager.setInit('lab');

    $id('blrun').onclick    = runCode;
    $id('blclr').onclick    = clearOutput;
    $id('bltpl').onclick    = loadTemplate;
    $id('lablang').onchange = e => {
      const lang = e.target.value;
      $id('labedit').value = LabUtils.getTemplate(lang);
      if (lang === 'python') loadPyodide(); // pre-warm
    };

    $id('labedit').addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runCode(); }
      if (e.key === 'Tab') {
        e.preventDefault();
        const ta = e.target, s = ta.selectionStart;
        ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + 2;
      }
    });

    $id('labedit').value = LabUtils.getTemplate('js');
    createSandbox();
  }

  function loadTemplate() {
    const lang  = $id('lablang')?.value || 'js';
    const keys  = LabUtils.getTemplateKeys(lang);
    const editor = $id('labedit');
    if (!editor) return;
    // Cycle through templates
    const current = editor.value;
    const curKey  = keys.find(k => LabUtils.getTemplate(lang, k) === current) || keys[0];
    const nextKey = keys[(keys.indexOf(curKey) + 1) % keys.length];
    editor.value  = LabUtils.getTemplate(lang, nextKey);
    Toast.show(`Template: ${nextKey}`, 'info', 2000);
  }

  function clearOutput() { setHTML('lablines', ''); }

  function outLine(type, text) {
    const out = $id('lablines'); if (!out) return;
    const d   = mkEl('div', `oline ${type}`);
    d.textContent = LabUtils.outputPrefix(type) + String(text);
    out.appendChild(d);
    out.parentElement.scrollTop = out.parentElement.scrollHeight;
  }

  // Bug-free sandbox: remove old listener before creating new frame
  function createSandbox() {
    if (sandboxListener) {
      window.removeEventListener('message', sandboxListener);
      sandboxListener = null;
    }
    if (sandboxFrame) { sandboxFrame.remove(); sandboxFrame = null; }

    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups');
    document.body.appendChild(frame);
    sandboxFrame = frame;

    sandboxListener = function onSandboxMsg(e) {
      if (!sandboxFrame || e.source !== sandboxFrame.contentWindow) return;
      const { type, data } = e.data || {};
      if (!type) return;
      if (type === 'clear') { clearOutput(); return; }
      const lineType = type === 'error' ? 'e' : type === 'warn' ? 'w' : 'i';
      outLine(lineType, String(data));

      // AI error explanation
      if (type === 'error') {
        const explanation = LabAI.explainError(String(data));
        if (explanation) {
          outLine('i', '💡 ' + explanation);
        }
      }

      // AI execution commentary when execution ends
      if (type === 'done') {
        const ms      = Date.now() - execStart;
        const code    = $id('labedit')?.value || '';
        const lang    = $id('lablang')?.value || 'js';
        const analysis = LabAI.analyseCode(code, lang);
        const hints    = LabAI.generateHints(code, lang, analysis);
        hints.forEach(h => outLine('i', '📎 ' + h));
      }
    };

    window.addEventListener('message', sandboxListener);
  }

  function runCode() {
    const lang   = $id('lablang')?.value || 'js';
    const code   = $id('labedit')?.value || '';
    if (!code.trim()) { Toast.show('Write some code first.', 'warning'); return; }

    clearOutput();
    execStart = Date.now();

    // AI pre-run message
    const preMsg = LabAI.preRunMessage(code, lang);
    outLine('i', preMsg);

    if (lang === 'js') runJS(code);
    else runPython(code);
  }

  function runJS(code) {
    if (!sandboxFrame) createSandbox();

    // NOTE: Template literals inside the injected code must use escaped backticks.
    // We pass code directly — the sandbox wraps it in an IIFE.
    const SANDBOX = `<!DOCTYPE html><html><body><script>
(function() {
  'use strict';
  var _t0 = Date.now();
  var _send = function(type, args) {
    var str = args.map(function(a) {
      try { return typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a); }
      catch(e2) { return '[unserializable]'; }
    }).join(' ');
    parent.postMessage({ type: type, data: str }, '*');
  };
  console.log   = function() { _send('info',  Array.prototype.slice.call(arguments)); };
  console.error = function() { _send('error', Array.prototype.slice.call(arguments)); };
  console.warn  = function() { _send('warn',  Array.prototype.slice.call(arguments)); };
  console.info  = function() { _send('info',  Array.prototype.slice.call(arguments)); };
  window.onerror = function(msg, src, line) {
    parent.postMessage({ type: 'error', data: msg + (line ? ' (line ' + line + ')' : '') }, '*');
    return true;
  };
  window.addEventListener('unhandledrejection', function(ev) {
    var msg = ev.reason && ev.reason.message ? ev.reason.message : String(ev.reason);
    parent.postMessage({ type: 'error', data: 'Unhandled promise rejection: ' + msg }, '*');
  });
  try {
    var _result = (function() { ${code} })();
    if (_result instanceof Promise) {
      _result.then(function() {
        parent.postMessage({ type: 'done', data: String(Date.now() - _t0) }, '*');
      }).catch(function(e) {
        parent.postMessage({ type: 'error', data: e.message }, '*');
      });
    } else {
      parent.postMessage({ type: 'done', data: String(Date.now() - _t0) }, '*');
    }
  } catch(e) {
    parent.postMessage({ type: 'error', data: e.message + (e.stack ? ' | ' + e.stack.split('\\n')[1] : '') }, '*');
  }
})();
<\/script></body></html>`;

    const blob = new Blob([SANDBOX], { type: 'text/html' });
    const url  = URL.createObjectURL(blob);
    sandboxFrame.src = url;
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 30000);
  }

  async function runPython(code) {
    await loadPyodide();
    if (!pyodide) { outLine('e', 'Pyodide not loaded. Check internet connection.'); return; }

    try {
      pyodide.runPython(
        'import sys, io\n' +
        '_jarvis_out = io.StringIO()\n' +
        'sys.stdout = _jarvis_out\n' +
        'sys.stderr = _jarvis_out'
      );
      pyodide.runPython(code);
      const output = pyodide.runPython(
        'sys.stdout = sys.__stdout__\n' +
        'sys.stderr = sys.__stderr__\n' +
        '_jarvis_out.getvalue()'
      );
      const lines = (output || '(no output)').split('\n').filter(l => l.trim());
      lines.forEach(l => outLine('i', l));

      // AI commentary
      const ms       = Date.now() - execStart;
      const analysis = LabAI.analyseCode(code, 'python');
      const hints    = LabAI.generateHints(code, 'python', analysis);
      outLine('i', LabUtils.formatExecTime(ms));
      hints.forEach(h => outLine('i', '📎 ' + h));

    } catch (e) {
      try {
        pyodide.runPython('sys.stdout = sys.__stdout__\nsys.stderr = sys.__stderr__');
      } catch {}
      outLine('e', e.message || String(e));
      const explanation = LabAI.explainError(e.message || '');
      if (explanation) outLine('i', '💡 ' + explanation);
    }
  }

  async function loadPyodide() {
    if (pyodide || pyLoading) return;
    pyLoading = true;
    outLine('i', 'Loading Python 3.11 runtime (Pyodide WASM) — first load ~5s...');

    try {
      if (!window.loadPyodide) {
        await new Promise((resolve, reject) => {
          const s   = document.createElement('script');
          s.src     = 'https://cdn.jsdelivr.net/pyodide/v0.25.1/full/pyodide.js';
          s.onload  = resolve;
          s.onerror = () => reject(new Error('Failed to load Pyodide CDN — check internet'));
          document.head.appendChild(s);
        });
      }
      pyodide        = await window.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.1/full/' });
      _pyodideReady  = true;
      outLine('i', '✓ Python 3.11 (Pyodide WASM) ready');
    } catch (e) {
      outLine('e', 'Failed to load Pyodide: ' + e.message);
      pyodide = null;
    }
    pyLoading = false;
  }

  return { init, clearOutput, outLine, _pyodideReady };
})();

window.LabSystem = LabSystem;
