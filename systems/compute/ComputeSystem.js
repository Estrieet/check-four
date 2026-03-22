/**
 * J.A.R.V.I.S ComputeSystem — Stark computation lab.
 * Handles: expression calculator, unit converter.
 * Self-contained. Connects to main via: StateManager
 */
'use strict';

const ComputeSystem = (() => {
  const CONVERSIONS = {
    'km-mi':1/1.60934, 'mi-km':1.60934, 'kg-lb':2.20462, 'lb-kg':1/2.20462,
    'c-f':null,'f-c':null,'c-k':null,'k-c':null,'m-ft':3.28084,'ft-m':1/3.28084,
    'l-gal':0.264172,'gal-l':3.78541,'mps-kmh':3.6,'kmh-mps':1/3.6,
    'in-cm':2.54,'cm-in':1/2.54,'oz-g':28.3495,'g-oz':1/28.3495,
  };

  function convert(val, from, to) {
    const key = `${from}-${to}`.toLowerCase();
    if (key === 'c-f') return val*9/5 + 32;
    if (key === 'f-c') return (val-32)*5/9;
    if (key === 'c-k') return val + 273.15;
    if (key === 'k-c') return val - 273.15;
    if (from === to)   return val;
    const factor = CONVERSIONS[key];
    return factor != null ? val * factor : null;
  }

  function init() {
    if (StateManager.isInit('compute')) return;
    StateManager.setInit('compute');
    wireCalc();
    wireConverter();
  }

  function wireCalc() {
    const inp = $id('calcinput');
    const btn = $id('calcbtn');
    const out = $id('calcout');
    if (!inp || !btn || !out) return;

    const run = () => {
      const expr = inp.value.trim();
      if (!expr) return;
      try {
        const safe = expr.replace(/[^0-9+\-*/().%\s√^πe]/g,'')
          .replace(/π/g, Math.PI.toString())
          .replace(/e/g,  Math.E.toString())
          .replace(/√(\d+)/g, (_,n) => `Math.sqrt(${n})`)
          .replace(/(\d+)\^(\d+)/g, (_,a,b) => `Math.pow(${a},${b})`);
        const result = Function('"use strict"; return (' + safe + ')')();
        out.textContent = `${expr} = ${parseFloat(result.toFixed(10))}`;
      } catch { out.textContent = 'Invalid expression'; }
    };

    inp.addEventListener('keydown', e => { if (e.key==='Enter') run(); });
    btn.addEventListener('click', run);
  }

  function wireConverter() {
    const fromUnit = $id('fromunit');
    const toUnit   = $id('tounit');
    const fromVal  = $id('fromval');
    const out      = $id('convout');
    if (!fromUnit || !toUnit || !fromVal || !out) return;

    const run = () => {
      const val = parseFloat(fromVal.value);
      if (isNaN(val)) { out.textContent = ''; return; }
      const result = convert(val, fromUnit.value, toUnit.value);
      out.textContent = result !== null
        ? `${val} ${fromUnit.value} = ${parseFloat(result.toFixed(6))} ${toUnit.value}`
        : 'Conversion not available';
    };

    [fromUnit, toUnit, fromVal].forEach(el => el.addEventListener('input', run));
    [fromUnit, toUnit].forEach(el => el.addEventListener('change', run));
  }

  return { init };
})();

window.ComputeSystem = ComputeSystem;
