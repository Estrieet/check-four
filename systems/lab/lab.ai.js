/**
 * JARVIS — systems/lab/lab.ai.js
 * Lab AI: code analysis, error explanation, completion suggestions,
 * performance hints, and educational commentary.
 */
'use strict';

const LabAI = (() => {

  /* ── Code analysis ───────────────────────────────────────────────── */
  function analyseCode(code, lang) {
    const lines    = code.split('\n');
    const nonEmpty = lines.filter(l => l.trim()).length;
    const comments = lines.filter(l => /^\s*(\/\/|#|\/\*)/.test(l)).length;
    const funcs    = (lang === 'js'
      ? (code.match(/\b(function|=>|\basync\b)/g) || []).length
      : (code.match(/\bdef\b/g) || []).length);
    const loops    = (code.match(/\b(for|while)\b/g) || []).length;
    const hasAsync = /\b(async|await|Promise|fetch)\b/.test(code);
    const hasImport = lang === 'python'
      ? /^\s*import\s|^\s*from\s/m.test(code)
      : /\brequire\s*\(|import\s+.*from\b/.test(code);

    return { lines: nonEmpty, comments, functions: funcs, loops, hasAsync, hasImport };
  }

  /* ── Error explainer ─────────────────────────────────────────────── */
  const ERROR_PATTERNS = [
    { re: /ReferenceError:\s*(\w+)\s+is not defined/,
      explain: m => `"${m[1]}" has not been declared. Check spelling or define it with const/let before using it.` },
    { re: /TypeError:\s*Cannot read propert(?:y|ies) of (null|undefined)/,
      explain: m => `Trying to access a property on ${m[1]}. The object is ${m[1]} — check if it exists first.` },
    { re: /SyntaxError:\s*(.*)/,
      explain: m => `Syntax error: ${m[1]}. Check for missing brackets, commas, or quotes near the indicated line.` },
    { re: /TypeError:\s*(\w+(?:\.\w+)*) is not a function/,
      explain: m => `"${m[1]}" is not callable. Verify it is defined as a function and the name is spelled correctly.` },
    { re: /RangeError:\s*(.*)/,
      explain: m => `Range error: ${m[1]}. This often means infinite recursion or an out-of-bounds array access.` },
    { re: /FETCH_ERROR|Failed to fetch|NetworkError/i,
      explain: () => 'Network request failed. Check your internet connection and that the URL is correct and CORS-allowed.' },
    { re: /NameError:\s*name '(\w+)'/,
      explain: m => `Python: "${m[1]}" is not defined. Make sure you imported it or defined it before use.` },
    { re: /IndentationError/,
      explain: () => 'Python: Indentation error. Use consistent spaces (2 or 4 per level) — do not mix tabs and spaces.' },
    { re: /ModuleNotFoundError:\s*No module named '(\w+)'/,
      explain: m => `Python: Module "${m[1]}" not available in Pyodide. Only standard library and pre-loaded packages work.` },
  ];

  function explainError(errorText) {
    for (const p of ERROR_PATTERNS) {
      const m = errorText.match(p.re);
      if (m) return p.explain(m);
    }
    return 'An error occurred. Check the code logic and syntax near the indicated line.';
  }

  /* ── Code hint generator ─────────────────────────────────────────── */
  function generateHints(code, lang, analysis) {
    const hints = [];

    if (analysis.functions === 0 && analysis.lines > 15) {
      hints.push('Consider breaking this code into named functions to improve readability.');
    }
    if (analysis.loops > 3 && lang === 'js') {
      hints.push('Multiple loops detected — consider using array methods like .map(), .filter(), or .reduce() for cleaner code.');
    }
    if (analysis.comments === 0 && analysis.lines > 8) {
      hints.push('Adding comments helps document intent, especially for complex logic.');
    }
    if (analysis.hasAsync && !code.includes('try') && lang === 'js') {
      hints.push('Async code without try/catch — network calls can fail. Wrap in try/catch for robustness.');
    }
    if (lang === 'python' && /print\s*\(/.test(code) && !code.includes('import')) {
      hints.push('No imports — if you need libraries like numpy or pandas, note that only standard library is available in Pyodide.');
    }
    if (analysis.lines > 50) {
      hints.push('Large code block — consider splitting into smaller functions for easier testing and debugging.');
    }

    return hints;
  }

  /* ── Execution result commentary ─────────────────────────────────── */
  function commentOnResult(outputLines, execTimeMs, analysis) {
    const parts = [];

    if (!outputLines.length) {
      parts.push('Code ran but produced no output. Did you forget a console.log() or print()?');
    } else if (outputLines.some(l => l.includes('Error') || l.startsWith('✕'))) {
      parts.push('Execution completed with errors. Check the error messages above.');
    } else {
      if (execTimeMs > 3000) parts.push(`Ran in ${LabUtils.formatExecTime(execTimeMs)} — consider optimising slow sections.`);
      else if (execTimeMs > 500) parts.push(`Completed in ${LabUtils.formatExecTime(execTimeMs)}.`);
      else parts.push(`Executed in ${LabUtils.formatExecTime(execTimeMs)}.`);
    }

    return parts.join(' ');
  }

  /* ── Completion / suggestion ─────────────────────────────────────── */
  function suggestCompletion(partial, lang) {
    if (lang !== 'js') return null;
    const patterns = [
      { re: /fetch\(\s*$/, suggest: "'https://api.example.com/data'" },
      { re: /\.then\(\s*$/, suggest: 'res => res.json()' },
      { re: /console\.$/, suggest: 'log(...)' },
      { re: /Array\.from\(\s*$/, suggest: '{length: 10}, (_, i) => i' },
    ];
    for (const p of patterns) {
      if (p.re.test(partial)) return p.suggest;
    }
    return null;
  }

  /* ── Run button context message ──────────────────────────────────── */
  function preRunMessage(code, lang) {
    const analysis = analyseCode(code, lang);
    const parts    = [`▶ Running ${lang === 'python' ? 'Python 3.11 (Pyodide)' : 'JavaScript ES6+'} ...`];

    if (analysis.hasAsync && lang === 'js') {
      parts.push('(async code detected — results may appear after a short delay)');
    }
    if (lang === 'python' && !window.LabSystem?._pyodideReady) {
      parts.push('Loading Python runtime from CDN — first run takes ~5 seconds...');
    }

    return parts.join(' ');
  }

  return {
    analyseCode,
    explainError,
    generateHints,
    commentOnResult,
    suggestCompletion,
    preRunMessage,
  };
})();

window.LabAI = LabAI;
