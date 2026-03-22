/**
 * JARVIS — systems/lab/lab.utils.js
 * Lab utilities: code templates, syntax highlighter prep,
 * sandbox management helpers, output formatting.
 */
'use strict';

const LabUtils = (() => {

  /* ── Code templates ──────────────────────────────────────────────── */
  const TEMPLATES = {
    js: {
      default:
`// JARVIS Lab — JavaScript (ES6+)
// Ctrl+Enter to run | async/await and fetch fully supported

async function main() {
  // Fibonacci
  const fib = n => n <= 1 ? n : fib(n-1) + fib(n-2);
  console.log('Fibonacci 0-9:', Array.from({length:10}, (_,i) => fib(i)));

  // Live API call (internet required)
  try {
    const res  = await fetch('https://api.open-meteo.com/v1/forecast?latitude=37.97&longitude=23.73&current=temperature_2m,weather_code');
    const data = await res.json();
    console.log('Athens temp:', data.current.temperature_2m + '°C');
  } catch(e) {
    console.error('Fetch failed:', e.message);
  }
}

main();`,

      algorithms:
`// Classic algorithm showcase

// Bubble sort
function bubbleSort(arr) {
  const a = [...arr];
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < a.length - i - 1; j++)
      if (a[j] > a[j+1]) [a[j], a[j+1]] = [a[j+1], a[j]];
  return a;
}

// Binary search
function binarySearch(arr, target) {
  let lo = 0, hi = arr.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (arr[mid] === target) return mid;
    arr[mid] < target ? lo = mid + 1 : hi = mid - 1;
  }
  return -1;
}

const data = [64, 34, 25, 12, 22, 11, 90];
const sorted = bubbleSort(data);
console.log('Original:', data);
console.log('Sorted:  ', sorted);
console.log('Search 25 at index:', binarySearch(sorted, 25));`,

      network:
`// Live endpoint connectivity test
const endpoints = [
  'https://api.open-meteo.com/v1/forecast?latitude=0&longitude=0&current=temperature_2m',
  'https://api.coingecko.com/api/v3/ping',
  'https://api.allorigins.win/get?url=https://feeds.bbci.co.uk/news/rss.xml',
];

async function testEndpoints() {
  for (const url of endpoints) {
    const t0  = performance.now();
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : new AbortController().signal });
      const ms  = Math.round(performance.now() - t0);
      console.log(\`OK   \${new URL(url).hostname} — \${ms}ms (HTTP \${res.status})\`);
    } catch(e) {
      const ms = Math.round(performance.now() - t0);
      console.error(\`FAIL \${new URL(url).hostname} — \${ms}ms: \${e.message}\`);
    }
  }
}

testEndpoints();`,
    },

    python: {
      default:
`# JARVIS Lab — Python 3.11 (Pyodide/WASM)
# Internet required on first load (~5s), instant after that

import math, json, statistics, random

def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

data = list(fibonacci(12))
print("Fibonacci:", data)
print("Mean:     ", round(statistics.mean(data[1:]), 2))
print("Std dev:  ", round(statistics.stdev(data[1:]), 2))
print("Pi:       ", round(math.pi, 10))
print("JSON:", json.dumps({"jarvis": "online", "version": "5.0"}, indent=2))`,

      data_analysis:
`# Data analysis example (no external packages needed)
import statistics, math

# Simulated dataset
data = [23, 45, 12, 67, 34, 89, 56, 78, 90, 42,
        15, 73, 61, 38, 52, 84, 29, 47, 63, 71]

print(f"Count:   {len(data)}")
print(f"Mean:    {statistics.mean(data):.2f}")
print(f"Median:  {statistics.median(data):.2f}")
print(f"Std Dev: {statistics.stdev(data):.2f}")
print(f"Min:     {min(data)}")
print(f"Max:     {max(data)}")

# Normalise
norm = [(x - min(data)) / (max(data) - min(data)) for x in data]
print(f"Normalised sample: {[round(n, 2) for n in norm[:5]]}...")`,
    },
  };

  function getTemplate(lang, variant = 'default') {
    return TEMPLATES[lang]?.[variant] || TEMPLATES[lang]?.default || '// No template';
  }

  function getTemplateKeys(lang) {
    return Object.keys(TEMPLATES[lang] || {});
  }

  /* ── Output formatting ───────────────────────────────────────────── */
  function formatOutput(type, text) {
    return {
      type,
      text: String(text),
      ts:   Date.now(),
    };
  }

  function outputPrefix(type) {
    if (type === 'e' || type === 'error') return '✕ ';
    if (type === 'w' || type === 'warn')  return '⚠ ';
    return '› ';
  }

  /* ── Language detection ──────────────────────────────────────────── */
  function detectLanguage(code) {
    if (/^\s*(def |import |from |print\(|#)/m.test(code)) return 'python';
    if (/^\s*(function |const |let |var |\/\/)/m.test(code)) return 'js';
    return 'js'; // default
  }

  /* ── Code cleanup ────────────────────────────────────────────────── */
  function stripCodeFence(raw) {
    return raw
      .replace(/^```[\w]*\n?/, '')
      .replace(/```$/, '')
      .replace(/^`|`$/g, '')
      .trim();
  }

  /* ── Execution time formatting ───────────────────────────────────── */
  function formatExecTime(ms) {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms/1000).toFixed(2)}s`;
  }

  return {
    TEMPLATES,
    getTemplate,
    getTemplateKeys,
    formatOutput,
    outputPrefix,
    detectLanguage,
    stripCodeFence,
    formatExecTime,
  };
})();

window.LabUtils = LabUtils;
