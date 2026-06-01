import {
  toBase,
  fromBase,
  fmt,
  parseNum,
  unitOptions,
  DisplayUnits,
  defaultFieldUnits,
} from './units.js';
import { solveTwoSupports, solveTwoSupportsSuperposed, SUPPORT_TYPES, findVzeroCrossings } from './supports.js';
import { solveMultipleSupports } from './hyperstatic.js';
import { solveUnknownPartialQ } from './inverse-solver.js';
import { setDecimalMode } from './units.js';
import { findVminVmax } from './validate-loads.js';
import {
  solveUniform,
  solveConcentrated,
  solveMixed,
  solveTriangularIncreasing,
  solveCantileverUniform,
  solveCantileverPoint,
  solveCantileverTriangular,
  solveCantileverMixed,
  solveCoupleSimplySupported,
  solveInclined,
  evaluateAt,
  sampleDiagram,
} from './systems.js';
import {
  drawBeamSketch,
  drawDiagram,
  drawMiniBeam,
  drawLoadIcon,
  drawCatalogVmPreview,
  drawReactionsFBD,
  drawSectionCut,
} from './diagrams.js';
import { getDiagramShapes, SIGN_CONVENTION_HTML } from './diagram-info.js';
import { CATALOG_ITEMS } from './catalog.js';
import { LOAD_LABELS } from './load-labels.js';
import { FORMULA_TEMPLATES, solveFormula, formulaFieldKind } from './formula-solver.js';
import {
  resolvePartialSpan,
  suggestBeamLength,
  checkGeometryConcordance,
  validateLIsMaximum,
  lengthTol,
} from './geometry.js';
import { applySampleExercise } from './sample-exercise.js';
import { traceTwoSupports, buildEquilibriumSteps, traceSectionAt, buildSectionSteps } from './equilibrium.js';

const $ = (sel) => document.querySelector(sel);

let state = {
  model: 'apoyada',
  loadType: 'mixed',
  display: new DisplayUnits('metric'),
  lastSolution: null,
  lastL: 0,
  lastSketch: null,
  zoomV: 1,
  zoomM: 1,
};

const LOAD_TYPES = {
  apoyada: [
    { id: 'uniform', label: 'q uniforme (rect.)' },
    { id: 'concentrated', label: 'P vertical' },
    { id: 'inclined', label: 'P inclinada (ángulo / trig.)' },
    { id: 'triangular', label: 'q triangular' },
    { id: 'couple', label: 'Momento M₀ (par)' },
    { id: 'mixed', label: 'Sistema mixto' },
  ],
  voladizo: [
    { id: 'mixed', label: 'Sistema mixto (superposición)' },
    { id: 'cantileverUniform', label: 'q uniforme' },
    { id: 'cantileverPoint', label: 'P vertical' },
    { id: 'triangular', label: 'q triangular (0 → q_max)' },
  ],
  couple: [{ id: 'couple', label: 'Par M₀' }],
  overhang: [
    { id: 'mixed', label: 'Sistema mixto (recomendado)' },
    { id: 'uniform', label: 'q uniforme (rect.)' },
    { id: 'concentrated', label: 'P vertical' },
    { id: 'inclined', label: 'P inclinada' },
    { id: 'triangular', label: 'q triangular' },
    { id: 'couple', label: 'Momento M₀' },
  ],
};

const INPUT_SCHEMAS = {
  uniform: [
    { id: 'L', label: 'Longitud L', kind: 'length', defaultUnit: 'm' },
    { id: 'q', label: 'q', kind: 'distributed', defaultUnit: 'kN/m' },
    {
      id: 'x',
      label: 'Sección x → V(x) y M(x)',
      kind: 'length',
      defaultUnit: 'm',
      optional: true,
      hint: 'Distancia desde A para cortante y momento en esa sección',
    },
  ],
  concentrated: [
    { id: 'L', label: 'Longitud L', kind: 'length', defaultUnit: 'm' },
    { id: 'P', label: 'P', kind: 'force', defaultUnit: 'kN' },
    { id: 'a', label: 'a desde A', kind: 'length', defaultUnit: 'm' },
    {
      id: 'x',
      label: 'Sección x → V(x) y M(x)',
      kind: 'length',
      defaultUnit: 'm',
      optional: true,
      hint: 'Opcional: abscisa donde quieres V y M',
    },
  ],
  inclined: [
    { id: 'L', label: 'Longitud L', kind: 'length', defaultUnit: 'm' },
    { id: 'P', label: '|P| magnitud', kind: 'force', defaultUnit: 'kN' },
    { id: 'a', label: 'a desde A', kind: 'length', defaultUnit: 'm' },
    {
      id: 'x',
      label: 'Sección x → V(x) y M(x)',
      kind: 'length',
      defaultUnit: 'm',
      optional: true,
      hint: 'Opcional',
    },
  ],
  triangular: [
    { id: 'L', label: 'Longitud L', kind: 'length', defaultUnit: 'm' },
    { id: 'qMax', label: 'q_max en B', kind: 'distributed', defaultUnit: 'kN/m' },
    {
      id: 'x',
      label: 'Sección x → V(x) y M(x)',
      kind: 'length',
      defaultUnit: 'm',
      optional: true,
      hint: 'Opcional',
    },
  ],
  couple: [
    { id: 'L', label: 'L entre apoyos', kind: 'length', defaultUnit: 'm' },
    { id: 'M0', label: 'M₀', kind: 'moment', defaultUnit: 'kN·m' },
    { id: 'a', label: 'Par en a', kind: 'length', defaultUnit: 'm' },
    {
      id: 'x',
      label: 'Sección x → V(x) y M(x)',
      kind: 'length',
      defaultUnit: 'm',
      optional: true,
      hint: 'Opcional',
    },
  ],
  cantileverUniform: [
    { id: 'L', label: 'L', kind: 'length', defaultUnit: 'm' },
    { id: 'q', label: 'q', kind: 'distributed', defaultUnit: 'kN/m' },
    {
      id: 'x',
      label: 'Sección x → V(x) y M(x)',
      kind: 'length',
      defaultUnit: 'm',
      optional: true,
      hint: 'Opcional',
    },
  ],
  cantileverPoint: [
    { id: 'L', label: 'L', kind: 'length', defaultUnit: 'm' },
    { id: 'P', label: 'P', kind: 'force', defaultUnit: 'kN' },
    { id: 'a', label: 'a', kind: 'length', defaultUnit: 'm' },
    {
      id: 'x',
      label: 'Sección x → V(x) y M(x)',
      kind: 'length',
      defaultUnit: 'm',
      optional: true,
      hint: 'Opcional',
    },
  ],
};

const RESULT_HELP = {
  R_A: {
    title: 'R_A — reacción vertical en A',
    formula: 'ΣM_B = 0 → R_A equilibra las cargas verticales.',
    note: 'Fuerza que ejerce el apoyo sobre la viga (hacia arriba si positiva).',
  },
  R_B: {
    title: 'R_B — reacción en B',
    formula: 'ΣM_A = 0 → R_B = complemento de equilibrio vertical.',
    note: 'En rodillo solo hay componente vertical.',
  },
  'V(x)': {
    title: 'Cortante V(x) en la sección',
    formula: 'V(x) = R_A − (cargas verticales a la izquierda de x)',
    note: 'Constante entre cargas puntuales; lineal bajo q uniforme.',
  },
  'M(x)': {
    title: 'Momento flector M(x) en la sección',
    formula: 'M(x) = ∫ V(x) dx (desde el apoyo A)',
    note: 'Derivada de M respecto a x es el cortante V.',
  },
  H_A: {
    title: 'H_A — reacción horizontal (R_x) en A',
    formula: 'ΣF_x = 0 → H_A equilibra la componente horizontal de las cargas',
    note: 'En pasador; es 0 si todas las cargas son verticales.',
  },
  M_max: {
    title: 'Momento flector máximo M_max',
    formula: 'M(x) según tramos; máximo donde V ≈ 0 o bajo cargas puntuales.',
    note: 'Si usas pulgadas en datos, elige salida «lb, in, lb/in, lb·in» para coincidir con cuaderno.',
  },
  M_A: {
    title: 'M_A — momento en el empotramiento',
    formula: 'ΣM en A (voladizo) o 0 en pasador (viga apoyada).',
    note: 'Solo aplica con empotramiento en A. En apoyada simple no se muestra (sería 0 y confunde).',
  },
};

const MODEL_HINTS = {
  apoyada:
    '<strong>Apoyada (2 apoyos):</strong> pasador en A + rodillo en B. Reacciones R_A, R_B; sin momento en el pasador.',
  overhang:
    '<strong>Apoyada con saliente:</strong> igual que apoyada, pero B no está en C — escribe la x exacta del apoyo B.',
  voladizo:
    '<strong>Voladizo (empotrada):</strong> solo empotramiento en A. Reacciones R_A y M_A; no hay R_B.',
  couple:
    '<strong>Par / momento:</strong> viga apoyada con un par concentrado en a.',
};

function init() {
  $('#btn-comenzar').addEventListener('click', () => showCalc());
  $('#btn-ver-sistemas').addEventListener('click', () => showCatalog());
  $('#btn-volver-portada').addEventListener('click', showPortada);
  $('#btn-volver-portada-cat').addEventListener('click', showPortada);

  document.querySelectorAll('#beam-model-tabs .tab').forEach((btn) => {
    btn.addEventListener('click', () => setModel(btn.dataset.model));
  });

  $('#display-preset').addEventListener('change', (e) => {
    state.display.setPreset(e.target.value);
    syncFieldUnitDefaults();
    buildInputs();
    renderSupportsForModel();
  });
  $('#btn-add-support').addEventListener('click', () => addSupportRow());
  initFormulaSolver();
  initInversePanel();
  $('#display-decimals').addEventListener('change', (e) => {
    setDecimalMode(e.target.value);
  });

  $('#btn-calcular').addEventListener('click', runCalculation);
  $('#ref-signos').innerHTML = SIGN_CONVENTION_HTML;
  $('#ref-signos-catalog').innerHTML = SIGN_CONVENTION_HTML;

  $('#zoom-V').addEventListener('input', (e) => {
    state.zoomV = Number(e.target.value);
    if (state.lastSolution) renderDiagrams(state.lastSolution, state.lastL);
  });
  $('#zoom-M').addEventListener('input', (e) => {
    state.zoomM = Number(e.target.value);
    if (state.lastSolution) renderDiagrams(state.lastSolution, state.lastL);
  });

  setModel('apoyada');
  renderSupportsForModel();

  if (location.hash === '#calculadora') showCalc();
  else if (location.hash === '#sistemas') showCatalog();

  window.addEventListener('hashchange', () => {
    if (location.hash === '#calculadora') showCalc();
    else if (location.hash === '#sistemas') showCatalog();
  });
}

function showPortada() {
  $('#portada').classList.remove('hidden');
  $('#sistemas').classList.add('hidden');
  $('#calculadora').classList.add('hidden');
  window.location.hash = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showCatalog() {
  $('#portada').classList.add('hidden');
  $('#sistemas').classList.remove('hidden');
  $('#calculadora').classList.add('hidden');
  window.location.hash = 'sistemas';
  requestAnimationFrame(() => renderCatalog());
}

function showCalc() {
  $('#portada').classList.add('hidden');
  $('#sistemas').classList.add('hidden');
  $('#calculadora').classList.remove('hidden');
  window.location.hash = 'calculadora';
}

function renderCatalog() {
  const grid = $('#catalog-grid');
  grid.innerHTML = CATALOG_ITEMS.map(
    (item) => `
    <article class="catalog-card">
      <h3>${item.title}</h3>
      <p class="catalog-label">Esquema de la carga en la viga</p>
      <canvas class="catalog-canvas catalog-canvas-beam" width="300" height="130" data-beam="${item.id}"></canvas>
      <p class="catalog-label">Forma típica de diagramas</p>
      <canvas class="catalog-canvas catalog-canvas-vm" width="300" height="72" data-vm="${item.id}"></canvas>
      <p><strong>Carga:</strong> ${item.load}</p>
      <p><strong>Cortante V:</strong> ${item.v}</p>
      <p><strong>Momento M:</strong> ${item.m}</p>
    </article>`
  ).join('');

  CATALOG_ITEMS.forEach((item) => {
    const beam = grid.querySelector(`[data-beam="${item.id}"]`);
    const vm = grid.querySelector(`[data-vm="${item.id}"]`);
    if (beam) {
      drawBeamSketch(beam, { L: 1, loads: item.sketch.loads, supportType: item.sketch.supportType }, {});
    }
    if (vm && item.vmShape) {
      drawCatalogVmPreview(vm, item.vmShape);
    }
  });
}

function setModel(model) {
  state.model = model;
  document.querySelectorAll('#beam-model-tabs .tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.model === model);
  });
  const types = LOAD_TYPES[model];
  if (!types.some((t) => t.id === state.loadType)) state.loadType = 'mixed';
  renderLoadTypePicker(types);
  renderSupportsForModel();
  buildInputs();
  const hint = $('#support-model-hint');
  if (hint) hint.innerHTML = MODEL_HINTS[model] || MODEL_HINTS.apoyada;
}

function fieldDefaultUnit(kind) {
  return defaultFieldUnits($('#display-preset')?.value || state.display.preset)[kind];
}

function syncFieldUnitDefaults() {
  const du = defaultFieldUnits($('#display-preset').value);
  document.querySelectorAll('#dynamic-inputs .unit-select').forEach((sel) => {
    const kind = sel.dataset.kind;
    if (kind && du[kind]) sel.value = du[kind];
  });
  document.querySelectorAll('#supports-list .sp-x-unit').forEach((sel) => {
    sel.value = du.length;
  });
  document.querySelectorAll('#mixed-loads-list .mx-len-u, #mixed-loads-list .mx-len2-u').forEach((sel) => {
    sel.value = du.length;
  });
  document.querySelectorAll('#mixed-loads-list .mx-P-unit').forEach((sel) => {
    sel.value = du.force;
  });
  document.querySelectorAll('#mixed-loads-list .mx-q-unit').forEach((sel) => {
    sel.value = du.distributed;
  });
  document.querySelectorAll('#mixed-loads-list .mx-M0-unit').forEach((sel) => {
    sel.value = du.moment;
  });
}

function renderSupportsForModel() {
  const list = $('#supports-list');
  if (!list) return;
  list.innerHTML = '';
  if (state.model === 'voladizo') {
    addSupportRow('fixed', '0', { lockPosition: true });
    return;
  }
  if (state.model === 'overhang') {
    addSupportRow('pin', '0', { lockPosition: true, supportName: 'A' });
    addSupportRow('roller', '', { supportName: 'B' });
    return;
  }
  if (state.model === 'apoyada' || state.model === 'couple') {
    addSupportRow('pin', '0', { lockPosition: true, supportName: 'A' });
    addSupportRow('roller', '', { endDefault: true, supportName: 'B' });
  }
  const addBtn = $('#btn-add-support');
  if (addBtn) addBtn.classList.toggle('hidden', state.model === 'voladizo');
}

function addSupportRow(type = 'pin', xVal = '', opts = {}) {
  const supportName = opts.supportName || '';
  const du = fieldDefaultUnit('length');
  const typeOpts = Object.values(SUPPORT_TYPES)
    .map((s) => `<option value="${s.id}" ${s.id === type ? 'selected' : ''}>${s.label}</option>`)
    .join('');
  const row = document.createElement('div');
  row.className = 'support-item';
  if (opts.endDefault) row.dataset.endDefault = 'true';
  const posReadonly = opts.lockPosition;
  const posHint = opts.endDefault
    ? 'Vacío = apoyo en el extremo C (x = L). Si hay voladizo, escribe la x exacta del apoyo desde A.'
    : opts.lockPosition
      ? 'Siempre x = 0 (extremo A)'
      : 'Distancia exacta desde A hasta el apoyo (donde actúa sobre la viga)';
  const spPh = opts.endDefault ? 'vacío → x = L' : opts.lockPosition ? '0' : 'tu distancia';
  const nameBadge = supportName ? `<span class="support-badge">Apoyo ${supportName}</span>` : '';
  row.innerHTML = `
    ${nameBadge}
    <label class="field">Tipo<select class="sp-type" name="sp-type">${typeOpts}</select></label>
    <label class="field sp-pos-field">x del apoyo (desde A)
      <div class="input-unit-row">
        <input class="sp-x" name="sp-x" type="number" step="any" value="${xVal}" placeholder="${spPh}" ${posReadonly ? 'readonly' : ''}/>
        <select class="sp-x-unit unit-select" name="sp-x-unit" data-kind="length" ${posReadonly ? 'disabled' : ''}>${unitOptions('length')
          .map((o) => `<option value="${o.id}" ${o.id === du ? 'selected' : ''}>${o.label}</option>`)
          .join('')}</select>
      </div>
      ${posHint ? `<span class="field-hint">${posHint}</span>` : ''}
    </label>
    <button type="button" class="btn-sm danger sp-rm" title="Quitar apoyo">✕</button>`;
  $('#supports-list').appendChild(row);
  row.querySelector('.sp-rm')?.addEventListener('click', () => {
    const count = $('#supports-list').children.length;
    if (count <= 2 && ['apoyada', 'couple', 'overhang'].includes(state.model)) {
      toast('Debe haber al menos 2 apoyos en viga apoyada.');
      return;
    }
    row.remove();
    refreshPreview();
  });
  row.querySelectorAll('input:not([readonly]), select:not([disabled])').forEach((el) => {
    el.addEventListener('input', refreshPreview);
    el.addEventListener('change', refreshPreview);
  });
  row.querySelector('.sp-type')?.addEventListener('change', refreshPreview);
}

function readSupports(L) {
  const supports = [];
  const names = 'ABCDEF';
  document.querySelectorAll('#supports-list .support-item').forEach((row, idx) => {
    const type = row.querySelector('.sp-type').value;
    const raw = String(row.querySelector('.sp-x')?.value ?? '').trim();
    const u = row.querySelector('.sp-x-unit')?.value;
    let x;
    if (row.dataset.endDefault === 'true' && raw === '') x = L;
    else x = readLengthField(raw, u, false);
    if (!Number.isFinite(x)) {
      throw new Error(`Apoyo ${names[idx] || idx + 1}: ingresa x (distancia desde A donde actúa el apoyo).`);
    }
    const name = row.querySelector('.support-badge')?.textContent?.replace('Apoyo ', '').trim() || names[idx] || String(idx + 1);
    supports.push({ type, x, name });
  });
  supports.sort((a, b) => a.x - b.x);
  return supports;
}

function sketchSupportOpts(sketch, L, display) {
  const list = [...(sketch.supports || [])]
    .sort((a, b) => a.at - b.at)
    .map((s) => ({
      at: s.at,
      type: s.type,
      name: s.name,
      label: s.label || display.showLength(s.at),
    }));
  const overhangHint =
    list.length >= 2 && list[1].at < L - 1e-6
      ? `Voladizo ${display.showLength(L - list[1].at)} (C − apoyo B)`
      : '';
  return { ...sketch, L, supports: list, overhangHint };
}

function initInversePanel() {
  const sel = $('#inv-x-unit');
  if (!sel) return;
  sel.innerHTML = unitOptions('length')
    .map((o) => `<option value="${o.id}" ${o.id === fieldDefaultUnit('length') ? 'selected' : ''}>${o.label}</option>`)
    .join('');
  refreshInverseLoadOptions();
}

function refreshInverseLoadOptions() {
  const sel = $('#inv-load-index');
  if (!sel) return;
  const rows = document.querySelectorAll('#mixed-loads-list .load-item');
  if (!rows.length) {
    sel.innerHTML = '<option value="1">1</option>';
    return;
  }
  sel.innerHTML = [...rows]
    .map((_, i) => `<option value="${i + 1}">Carga ${i + 1}</option>`)
    .join('');
}

function setDisplayPreset(preset) {
  const sel = $('#display-preset');
  if (sel) sel.value = preset;
  state.display.setPreset(preset);
  syncFieldUnitDefaults();
}

function setLoadType(lt) {
  state.loadType = lt;
  const types = LOAD_TYPES[state.model] || [];
  renderLoadTypePicker(types);
  const radio = document.querySelector(`#lt-${lt}`);
  if (radio) radio.checked = true;
  buildInputs();
}

function ensureLoadType(lt) {
  state.loadType = lt;
}

function exampleHooks() {
  return {
    setDisplayPreset,
    setModel,
    ensureLoadType,
    addMixedRow,
    getDefaultUnits: () => defaultFieldUnits($('#display-preset')?.value || state.display.preset),
    refreshInverseLoadOptions,
    refreshPreview,
  };
}

function gatherFormExtents() {
  const supports = [];
  document.querySelectorAll('#supports-list .support-item').forEach((row, idx) => {
    const name =
      row.querySelector('.support-badge')?.textContent?.replace('Apoyo ', '').trim() ||
      String.fromCharCode(65 + idx);
    const x = readLengthField(row.querySelector('.sp-x')?.value, row.querySelector('.sp-x-unit')?.value, false);
    if (Number.isFinite(x)) supports.push({ label: `Apoyo ${name}`, x });
  });

  const partials = [];
  const points = [];
  let row = 0;
  document.querySelectorAll('#mixed-loads-list .load-item').forEach((r) => {
    row += 1;
    const t = r.querySelector('.mx-type')?.value;
    const lenU = r.querySelector('.mx-len-u')?.value;
    if (t === 'uniformPartial') {
      const a1 = readLengthField(mxInput(r, 'mx-a1')?.value, lenU, true);
      const a2in = readLengthField(mxInput(r, 'mx-a2')?.value, mxSelect(r, 'mx-len2-u')?.value, false);
      if (Number.isFinite(a2in)) {
        const span = resolvePartialSpan(a1, a2in, NaN, { allowInferEnd: false });
        if (span.ok) partials.push({ row, a1: span.a1, a2: span.a2, ell: span.ell });
      }
    } else if (t === 'concentrated' || t === 'inclined') {
      const a = readLengthField(mxInput(r, 'mx-a1')?.value, lenU, false);
      if (Number.isFinite(a)) points.push({ row, a });
    }
  });

  const allX = [
    ...supports.map((s) => s.x),
    ...partials.map((p) => p.a2),
    ...points.map((p) => p.a),
  ].filter((x) => Number.isFinite(x));

  return {
    supports,
    partials,
    points,
    max: allX.length ? Math.max(...allX) : 0,
  };
}

function isInverseQEnabled() {
  return $('#inv-enable')?.checked === true;
}

function getInverseLoadRowIndex() {
  return parseInt($('#inv-load-index')?.value || '1', 10);
}

function normalizeLoads(loads) {
  return loads.map((ld) => {
    if (ld.type === 'inclined') {
      const ar = (ld.angleDeg * Math.PI) / 180;
      return { ...ld, Py: ld.P * Math.sin(ar) };
    }
    return ld;
  });
}

function validateBeamLength(L, display) {
  const Lshow = display.showLength(L);
  if (display.preset === 'imperial-in' && L > 15) {
    throw new Error(
      `L = ${Lshow} parece demasiado grande para pulgadas. ¿Ingresaste L en metros en lugar de in? (p. ej. 120 in, no 120 m).`
    );
  }
  const lenUnit = document.querySelector('#input-L-unit')?.value;
  if (display.preset === 'imperial-in' && lenUnit === 'm' && L > 3) {
    throw new Error('Con salida en pulgadas, selecciona la unidad «in» en el campo L (no m).');
  }
}

function validateLoadPositions(loads, L, display) {
  const Lshow = display.showLength(L);
  const tol = Math.max(L * 1e-6, 1e-6);
  for (const ld of loads) {
    if (ld.a != null && (ld.a < -tol || ld.a > L + tol)) {
      throw new Error(
        `Una carga está en a fuera del vano (L = ${Lshow}). ¿Misma unidad que en L?`
      );
    }
    if (ld.type === 'uniformPartial') {
      if (ld.a1 < -tol) throw new Error(`q parcial: x₁ no puede ser negativo (L = ${Lshow}).`);
      if (ld.a2 > L + tol) ld.a2 = L;
      if (ld.a1 > L - tol) throw new Error(`q parcial: x₁ está después del fin de la viga (L = ${Lshow}).`);
    }
  }
}

function collectLoadsForType(lt, L) {
  if (lt === 'mixed') {
    const { loads, warnings, unknownPartial } = collectMixedLoads(L);
    if (!loads.length && !unknownPartial) {
      throw new Error(
        warnings.join(' ') ||
          'Sin cargas válidas. Revisa L, q y posiciones. El apoyo B debe tener su x exacta (desde A), no vacía si no está en C.'
      );
    }
    return loads;
  }
  const loads = [];
  if (lt === 'uniform') {
    const q = readField('q', 'distributed');
    if (!Number.isFinite(q)) throw new Error('Ingresa q.');
    loads.push({ type: 'uniform', q });
  } else if (lt === 'concentrated') {
    const P = readField('P', 'force');
    const a = readField('a', 'length');
    if (!Number.isFinite(P) || !Number.isFinite(a)) throw new Error('P y a requeridos.');
    loads.push({ type: 'concentrated', P, a });
  } else if (lt === 'inclined') {
    const P = readField('P', 'force');
    const a = readField('a', 'length');
    const angleDeg = getInclineAngleDeg();
    loads.push({ type: 'inclined', P, a, angleDeg });
  } else if (lt === 'triangular') {
    const qMax = readField('qMax', 'distributed');
    if (!Number.isFinite(qMax)) throw new Error('q_max requerido.');
    loads.push({ type: 'triangular', qMax });
  } else if (lt === 'couple') {
    const M0 = readField('M0', 'moment');
    const a = readField('a', 'length');
    loads.push({ type: 'couple', M0, a });
  } else throw new Error('Tipo de carga no soportado con apoyos personalizados.');
  return loads;
}

function loadLabel(ld) {
  return LOAD_LABELS[ld.type] || ld.type;
}

function solveWithSupports(L, loads, supports) {
  if (supports.length < 2) {
    throw new Error('Coloca al menos 2 apoyos (pasador, rodillo o empotrado).');
  }
  const [s1, s2] = supports;
  const norm = normalizeLoads(loads);

  if (supports.length > 2) {
    const sol = solveMultipleSupports({ L, supports, loads: norm });
    const contributors = (sol.contributors || []).map((c, i) => ({
      desc: loadLabel(c.load || norm[i]),
      sketchLoads: [],
      sub: c.sub,
    }));
    return {
      ...sol,
      type: 'hyperstatic',
      supportType: 'custom',
      contributors,
      diagramMeta: { kind: 'hyperstatic', L },
    };
  }

  const base = {
    L,
    x1: s1.x,
    x2: s2.x,
    type1: s1.type,
    type2: s2.type,
    loads: norm,
  };
  const sol =
    norm.length > 1 ? solveTwoSupportsSuperposed(base) : solveTwoSupports(base);
  const contributors = (sol.contributors || []).map((c, i) => ({
    desc: loadLabel(c.load || norm[i]),
    sketchLoads: [],
    sub: c.sub,
  }));
  const trace = traceTwoSupports({
    L,
    x1: s1.x,
    x2: s2.x,
    type1: s1.type,
    type2: s2.type,
    loads: norm,
    RA: sol.RA,
    RB: sol.RB,
    HA: sol.HA ?? 0,
  });
  return {
    ...sol,
    x1: s1.x,
    x2: s2.x,
    type: norm.length > 1 ? 'mixed' : norm[0]?.type || 'customSupports',
    supportType: 'custom',
    contributors,
    equilibriumTrace: trace,
    steps: buildEquilibriumSteps(trace),
    diagramMeta: { kind: norm.length > 1 ? 'mixed' : sol.diagramMeta?.kind, L },
  };
}

function initFormulaSolver() {
  const sel = $('#formula-template');
  if (!sel) return;
  sel.innerHTML =
    '<option value="">— Ninguno (no despejar) —</option>' +
    Object.values(FORMULA_TEMPLATES)
      .map((t) => `<option value="${t.id}">${t.label}</option>`)
      .join('');
  const renderKnown = () => {
    const wrap = $('#formula-known-fields');
    const btn = $('#btn-solve-formula');
    const box = $('#formula-result');
    if (!sel.value) {
      if (wrap) wrap.innerHTML = '<p class="hint">Sin despeje: solo calcula V y M con el botón Calcular.</p>';
      btn?.classList.add('hidden');
      box?.classList.add('hidden');
      return;
    }
    btn?.classList.remove('hidden');
    const t = FORMULA_TEMPLATES[sel.value];
    if (!t || !wrap) return;
    const du = fieldDefaultUnit;
    wrap.innerHTML = t.known
      .map((k) => {
        const kk = formulaFieldKind(k);
        return `<label class="field">${k}
          <div class="input-unit-row"><input type="number" class="fv-${k}" step="any"/>
          <select class="fv-${k}-unit unit-select" data-kind="${kk}">${unitOptions(kk)
          .map((o) => `<option value="${o.id}" ${o.id === du(kk) ? 'selected' : ''}>${o.label}</option>`)
          .join('')}</select></div></label>`;
      })
      .join('');
  };
  sel.addEventListener('change', renderKnown);
  renderKnown();
  $('#btn-solve-formula')?.classList.add('hidden');
  $('#btn-solve-formula')?.addEventListener('click', () => {
    try {
      const id = $('#formula-template').value;
      if (!id) return;
      const t = FORMULA_TEMPLATES[id];
      const values = {};
      for (const k of t.known) {
        const kind = formulaFieldKind(k);
        values[k] = toBase(parseNum(document.querySelector(`.fv-${k}`)?.value), document.querySelector(`.fv-${k}-unit`)?.value, kind);
      }
      const result = solveFormula(t.id, values);
      const d = state.display;
      const rk = t.unknown;
      const kind = formulaFieldKind(rk);
      let shown;
      if (kind === 'moment') shown = d.showMomentFull(result);
      else if (kind === 'length') shown = d.showLength(result);
      else if (kind === 'distributed') shown = d.showDistributed(result);
      else shown = d.showForce(result);
      const box = $('#formula-result');
      box.classList.remove('hidden');
      box.innerHTML = `${t.math()}<p class="explain-val"><strong>${rk}</strong> = ${shown}</p>`;
    } catch (e) {
      toast(e.message);
    }
  });
}

function renderLoadTypePicker(types) {
  const picker = $('#load-type-picker');
  picker.innerHTML = types
    .map(
      (t) => `
    <div class="system-option">
      <input type="radio" name="loadType" id="lt-${t.id}" value="${t.id}" ${t.id === state.loadType ? 'checked' : ''} />
      <label for="lt-${t.id}">${t.label}</label>
    </div>`
    )
    .join('');
  picker.querySelectorAll('input').forEach((r) => {
    r.addEventListener('change', () => {
      state.loadType = r.value;
      buildInputs();
      refreshPreview();
    });
  });
}

function unitSelectHtml(id, kind, defaultUnit) {
  const def = defaultUnit ?? fieldDefaultUnit(kind);
  return `<select class="unit-select" id="${id}-unit" data-kind="${kind}">${unitOptions(kind)
    .map((o) => `<option value="${o.id}" ${o.id === def ? 'selected' : ''}>${o.label}</option>`)
    .join('')}</select>`;
}

function buildInputs() {
  const wrap = $('#dynamic-inputs');
  const lt = state.loadType;

  if (lt === 'mixed') {
    wrap.innerHTML = `
      <div class="form-row">${fieldRow('L', 'Longitud L (vano completo A→C)', 'length', fieldDefaultUnit('length'), false, 'Distancia total de la viga', '')}</div>
      <p class="hint form-hint-l"><strong>L</strong> = la mayor distancia (A→C). Todo apoyo y carga: x₁, x₂, ℓ ≤ L.</p>
      <div class="mixed-loads" id="mixed-loads-list"></div>
      <div class="mixed-loads-actions">
        <button type="button" class="btn btn-sm btn-add" id="btn-add-load">+ Agregar carga</button>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-load-sample">Cargar ejemplo de muestra</button>
      </div>
      <div class="form-row" style="margin-top:0.75rem">${fieldRow('x', 'Sección x → V(x) y M(x)', 'length', fieldDefaultUnit('length'), true, 'Desde apoyo A', '18')}</div>`;
    $('#btn-add-load').onclick = () => {
      addMixedRow();
      refreshInverseLoadOptions();
    };
    $('#btn-load-sample')?.addEventListener('click', () => {
      applySampleExercise(exampleHooks());
      toast('Ejemplo cargado (L=20 ft). Pulsa Calcular.', 'info');
    });
    if (!$('#mixed-loads-list').children.length) {
      addMixedRow();
      addMixedRow();
    }
    bindPreview();
    return;
  }

  let extra = '';
  if (lt === 'inclined') {
    extra = `
      <div class="tab-row tab-row-sm" id="incl-mode">
        <button type="button" class="tab active" data-mode="angle">Ángulo α</button>
        <button type="button" class="tab" data-mode="trig">Pendiente (run-rise)</button>
      </div>
      <div id="incl-angle-fields">
        <label class="field">α desde horizontal (°)<input type="number" id="input-alpha" value="45" step="any"/></label>
      </div>
      <div id="incl-trig-fields" class="hidden">
        <div class="form-row">
          <label class="field">Horizontal (run)<input type="number" id="input-run" value="3" step="any"/></label>
          <label class="field">Vertical (rise)<input type="number" id="input-rise" value="4" step="any"/></label>
        </div>
      </div>`;
  }

  const schema = INPUT_SCHEMAS[lt] || [];
  wrap.innerHTML =
    extra +
    `<div class="form-row">${schema
      .map((f) => fieldRow(f.id, f.label, f.kind, fieldDefaultUnit(f.kind), f.optional, f.hint))
      .join('')}</div>`;

  if (lt === 'inclined') {
    document.querySelectorAll('#incl-mode .tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#incl-mode .tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const m = btn.dataset.mode;
        $('#incl-angle-fields').classList.toggle('hidden', m !== 'angle');
        $('#incl-trig-fields').classList.toggle('hidden', m !== 'trig');
      });
    });
  }
  bindPreview();
}

function fieldRow(id, label, kind, defaultUnit, optional = false, hint = '', placeholder = '') {
  const def = defaultUnit ?? fieldDefaultUnit(kind);
  const ph = placeholder || (optional ? 'vacío = no calcular' : '');
  return `<label class="field">${label}${optional ? ' <span class="opt">(opcional)</span>' : ''}
    ${hint ? `<span class="field-hint">${hint}</span>` : ''}
    <div class="input-unit-row"><input type="number" id="input-${id}" name="${id}" step="any" placeholder="${ph}"/>
    ${unitSelectHtml(`input-${id}`, kind, def)}</div></label>`;
}

function bindPreview() {
  $('#dynamic-inputs')?.querySelectorAll('input, select').forEach((el) => {
    el.addEventListener('input', refreshPreview);
  });
}

function readField(id, kind) {
  const el = $(`#input-${id}`);
  if (!el) return NaN;
  return toBase(parseNum(el.value), $(`#input-${id}-unit`)?.value, kind);
}

function getInclineAngleDeg() {
  const mode = document.querySelector('#incl-mode .tab.active')?.dataset.mode || 'angle';
  if (mode === 'angle') return parseNum($('#input-alpha')?.value) || 0;
  const run = parseNum($('#input-run')?.value) || 1;
  const rise = parseNum($('#input-rise')?.value) || 0;
  return (Math.atan2(rise, run) * 180) / Math.PI;
}

const MIXED_TYPES = [
  { v: 'concentrated', l: 'P vertical' },
  { v: 'inclined', l: 'P inclinada' },
  { v: 'uniform', l: 'q todo L' },
  { v: 'uniformPartial', l: 'q parcial' },
  { v: 'triangular', l: 'q triangular' },
  { v: 'couple', l: 'Par M₀' },
];

function addMixedRow() {
  const row = document.createElement('div');
  row.className = 'load-item';
  const opts = MIXED_TYPES.map((t) => `<option value="${t.v}">${t.l}</option>`).join('');
  row.innerHTML = `
    <canvas class="load-icon-canvas" width="64" height="40"></canvas>
    <div class="load-item-fields">
      <label class="field">Tipo<select class="mx-type" name="mx-type">${opts}</select></label>
      <label class="field field-wrap-p">P<div class="input-unit-row"><input class="mx-P" name="mx-P" type="number" placeholder="ej. 5"/><select class="mx-P-unit" name="mx-P-unit">${unitOptions('force').map((o) => `<option value="${o.id}" ${o.id === fieldDefaultUnit('force') ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div></label>
      <label class="field field-wrap-q">q<div class="input-unit-row"><input class="mx-q" name="mx-q" type="number" step="any" placeholder="500"/><select class="mx-q-unit" name="mx-q-unit">${unitOptions('distributed').map((o) => `<option value="${o.id}" ${o.id === fieldDefaultUnit('distributed') ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div></label>
      <label class="field mx-dir-wrap hidden">Sentido carga<select class="mx-dir" name="mx-dir"><option value="down">↓ hacia abajo (+)</option><option value="up">↑ hacia arriba (−)</option></select></label>
      <label class="field field-wrap-m">M₀<div class="input-unit-row"><input class="mx-M0" name="mx-M0" type="number" step="any"/><select class="mx-M0-unit" name="mx-M0-unit">${unitOptions('moment').map((o) => `<option value="${o.id}" ${o.id === fieldDefaultUnit('moment') ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div></label>
      <label class="field mx-couple-sense-wrap hidden">Sentido par<select class="mx-couple-sense" name="mx-couple-sense"><option value="cw">⟳ horario (+)</option><option value="ccw">⟲ antihorario (−)</option></select></label>
      <label class="field field-wrap-a">a / x₁<span class="field-hint mx-hint-a1 hidden">vacío = 0 (desde A)</span><div class="input-unit-row"><input class="mx-a1" name="mx-a1" type="number" step="any" placeholder="0"/><select class="mx-len-u" name="mx-len-u">${unitOptions('length').map((o) => `<option value="${o.id}" ${o.id === fieldDefaultUnit('length') ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div></label>
      <label class="field field-wrap-a2 hidden">ℓ o x₂ (fin)<span class="field-hint">Si &gt; x₁ es x₂; si no es ℓ. Siempre x₂ ≤ L</span><div class="input-unit-row"><input class="mx-a2" name="mx-a2" type="number" step="any" placeholder="8"/><select class="mx-len2-u" name="mx-len2-u">${unitOptions('length').map((o) => `<option value="${o.id}" ${o.id === fieldDefaultUnit('length') ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div></label>
      <label class="field mx-ang hidden">α (°)<input class="mx-alpha" type="number" value="45"/></label>
    </div>
    <button type="button" class="btn-sm danger mx-rm">✕</button>`;
  $('#mixed-loads-list').appendChild(row);

  const icon = row.querySelector('.load-icon-canvas');
  const sync = () => {
    const t = row.querySelector('.mx-type').value;
    const fields = row.querySelector('.load-item-fields');
    drawLoadIcon(icon, t === 'inclined' ? 'inclined' : t === 'couple' ? 'couple' : t === 'triangular' ? 'triangular' : t === 'uniform' || t === 'uniformPartial' ? 'uniform' : 'concentrated');
    row.querySelector('.field-wrap-p')?.classList.toggle('hidden', !['concentrated', 'inclined'].includes(t));
    row.querySelector('.field-wrap-q')?.classList.toggle('hidden', !['uniform', 'uniformPartial', 'triangular'].includes(t));
    row.querySelector('.field-wrap-m')?.classList.toggle('hidden', t !== 'couple');
    row.querySelector('.field-wrap-a')?.classList.toggle('hidden', t === 'uniform');
    row.querySelector('.field-wrap-a2')?.classList.toggle('hidden', t !== 'uniformPartial');
    row.querySelector('.mx-hint-a1')?.classList.toggle('hidden', t !== 'uniformPartial');
    row.querySelector('.mx-dir-wrap')?.classList.toggle(
      'hidden',
      !['uniform', 'uniformPartial', 'triangular', 'concentrated'].includes(t)
    );
    row.querySelector('.mx-couple-sense-wrap')?.classList.toggle('hidden', t !== 'couple');
    row.querySelector('.mx-ang').classList.toggle('hidden', t !== 'inclined');
    if (fields && t === 'uniformPartial') {
      const order = ['.mx-type', '.field-wrap-q', '.field-wrap-a', '.field-wrap-a2'];
      order.forEach((sel) => {
        const el = row.querySelector(sel)?.closest?.('.field') || row.querySelector(sel);
        if (el) fields.appendChild(el);
      });
    }
    refreshPreview();
  };
  row.querySelector('.mx-type').addEventListener('change', sync);
  row.querySelector('.mx-rm').addEventListener('click', () => {
    row.remove();
    refreshPreview();
  });
  row.querySelectorAll('input, select').forEach((el) => el.addEventListener('input', refreshPreview));
  row.querySelectorAll('input[type="number"]').forEach((inp) => {
    const mark = () => inp.classList.toggle('has-value', String(inp.value).trim() !== '');
    inp.addEventListener('input', mark);
    mark();
  });
  sync();
  refreshInverseLoadOptions();
}

function writeLengthField(id, valueBase, unit) {
  const el = document.querySelector(`#input-${id}`);
  const uel = document.querySelector(`#input-${id}-unit`);
  if (!el || !Number.isFinite(valueBase)) return;
  const u = unit || uel?.value || fieldDefaultUnit('length');
  if (uel) uel.value = u;
  el.value = String(fromBase(valueBase, u, 'length'));
}

function reconcileMixedGeometry() {
  let L = readField('L', 'length');
  const extents = gatherFormExtents();
  let pack = collectMixedLoads(L, { inferMissing: true });
  const inferredNotes = [...(pack.inferredNotes || [])];

  if (!Number.isFinite(L) || L <= 0) {
    const supportXs = extents.supports.map((s) => s.x);
    const ends = pack.loads
      .filter((ld) => ld.type === 'uniformPartial')
      .map((ld) => ld.a2)
      .concat(supportXs, extents.partials.map((p) => p.a2));
    const sug = suggestBeamLength({ loadEnds: ends, supportXs });
    if (sug.ok) {
      L = sug.L;
      const u = document.querySelector('#input-L-unit')?.value || fieldDefaultUnit('length');
      writeLengthField('L', L, u);
      inferredNotes.push(`L = ${state.display.showLength(L)} (${sug.reason})`);
      pack = collectMixedLoads(L, { inferMissing: true });
      extents.max = Math.max(extents.max, L);
    }
  }

  const lIssues = validateLIsMaximum(L, extents, state.display);
  if (lIssues.length) {
    pack.warnings = [...(pack.warnings || []), ...lIssues];
  }

  return { L, ...pack, inferredNotes, extentIssues: lIssues };
}

function readLengthField(raw, unit, defaultZero = false) {
  const s = String(raw ?? '').trim();
  if (s === '') return defaultZero ? 0 : NaN;
  return toBase(parseNum(s), unit, 'length');
}

function rowHasAnyInput(row, fields) {
  return fields.some((sel) => String(row.querySelector(sel)?.value ?? '').trim() !== '');
}

/** Siempre el <input>, no el <label> que compartía clase (mx-q, mx-a2, …). */
function mxInput(row, cls) {
  return row.querySelector(`input.${cls}`);
}

function mxSelect(row, cls) {
  return row.querySelector(`select.${cls}`);
}

function collectMixedLoads(L = NaN, options = {}) {
  const { inferMissing = false } = options;
  const loads = [];
  const meta = [];
  const warnings = [];
  const inferredNotes = [];
  const fmtLen = (x) => state.display?.showLength?.(x) ?? `${x}`;
  let unknownPartial = null;
  let rowIndex = 0;
  document.querySelectorAll('#mixed-loads-list .load-item').forEach((row) => {
    rowIndex += 1;
    const t = row.querySelector('.mx-type').value;
    const lenU = row.querySelector('.mx-len-u').value;
    const rowTouched = rowHasAnyInput(row, [
      'input.mx-q',
      'input.mx-P',
      'input.mx-a1',
      'input.mx-a2',
      'input.mx-M0',
    ]);

    const direction = row.querySelector('select[name="mx-dir"]')?.value || 'down';
    const sign = direction === 'up' ? -1 : 1;

    if (t === 'uniform') {
      const qRaw = String(mxInput(row, 'mx-q')?.value ?? '').trim();
      if (!qRaw && rowTouched) warnings.push(`Carga ${rowIndex}: falta q (intensidad).`);
      const q = toBase(parseNum(qRaw), mxSelect(row, 'mx-q-unit')?.value, 'distributed');
      if (Number.isFinite(q)) {
        loads.push({ type: 'uniform', q, direction, sign });
        meta.push({
          desc: direction === 'up' ? 'q uniforme ↑' : 'q uniforme ↓',
          sketch: { type: 'uniform', direction },
        });
      } else if (rowTouched || qRaw) warnings.push(`Carga ${rowIndex}: q no válido.`);
    } else if (t === 'triangular') {
      const qRaw = String(mxInput(row, 'mx-q')?.value ?? '').trim();
      if (!qRaw && rowTouched) warnings.push(`Carga ${rowIndex}: falta q_max.`);
      const qMax = toBase(parseNum(qRaw), mxSelect(row, 'mx-q-unit')?.value, 'distributed');
      if (Number.isFinite(qMax)) {
        loads.push({ type: 'triangular', qMax, direction, sign });
        meta.push({
          desc: direction === 'up' ? 'q triangular ↑' : 'q triangular ↓',
          sketch: { type: 'triangular', q0: 0, q1: 1, direction },
        });
      }
    } else if (t === 'concentrated') {
      const pRaw = String(mxInput(row, 'mx-P')?.value ?? '').trim();
      const aRaw = String(mxInput(row, 'mx-a1')?.value ?? '').trim();
      const P = toBase(parseNum(pRaw), mxSelect(row, 'mx-P-unit')?.value, 'force');
      const a = readLengthField(aRaw, lenU, false);
      if (rowTouched) {
        if (!pRaw) warnings.push(`Carga ${rowIndex}: falta P.`);
        if (!aRaw) warnings.push(`Carga ${rowIndex}: falta a (posición desde A).`);
        if (Number.isFinite(L) && Number.isFinite(a) && a > L + lengthTol(L)) {
          warnings.push(`Carga ${rowIndex}: a = ${fmtLen(a)} > L = ${fmtLen(L)}.`);
        }
      }
      if (Number.isFinite(P) && Number.isFinite(a)) {
        loads.push({ type: 'concentrated', P, a, direction, sign });
        meta.push({
          desc: direction === 'up' ? `P ↑ en a` : `P ↓ en a`,
          sketch: { type: 'concentrated', a, direction },
        });
      }
    } else if (t === 'inclined') {
      const pRaw = String(mxInput(row, 'mx-P')?.value ?? '').trim();
      const aRaw = String(mxInput(row, 'mx-a1')?.value ?? '').trim();
      const P = toBase(parseNum(pRaw), mxSelect(row, 'mx-P-unit')?.value, 'force');
      const a = readLengthField(aRaw, lenU, false);
      const angleDeg = parseNum(mxInput(row, 'mx-alpha')?.value) || 0;
      if (rowTouched) {
        if (!pRaw) warnings.push(`Carga ${rowIndex}: falta |P|.`);
        if (!aRaw) warnings.push(`Carga ${rowIndex}: falta a.`);
      }
      if (Number.isFinite(P) && Number.isFinite(a)) {
        loads.push({ type: 'inclined', P, a, angleDeg });
        meta.push({ desc: `P inclinada α=${angleDeg}°`, sketch: { type: 'inclined', a, run: 3, rise: 4 } });
      }
    } else if (t === 'uniformPartial') {
      const qEl = mxInput(row, 'mx-q');
      const qUnitEl = mxSelect(row, 'mx-q-unit');
      const a1El = mxInput(row, 'mx-a1');
      const a2El = mxInput(row, 'mx-a2');
      const isUnknown = isInverseQEnabled() && rowIndex === getInverseLoadRowIndex();
      const qRaw = String(qEl?.value ?? '').trim();
      const q = qRaw === '' ? NaN : toBase(parseNum(qRaw), qUnitEl?.value, 'distributed');
      const a1 = readLengthField(a1El?.value, lenU, true);
      const a2in = readLengthField(a2El?.value, mxSelect(row, 'mx-len2-u')?.value, false);
      const hasQ = isUnknown || (qRaw !== '' && Number.isFinite(q));
      const hasEnd = Number.isFinite(a2in);
      const a1Raw = String(a1El?.value ?? '').trim();
      const a2Raw = String(a2El?.value ?? '').trim();
      const hasAny = hasQ || hasEnd || a1Raw !== '' || a2Raw !== '' || rowTouched;

      if (!hasAny) {
        warnings.push(`Carga ${rowIndex}: fila vacía — escribe q, x₁ y ℓ o x₂, o elimínala (✕).`);
        return;
      }
      if (!isUnknown && !hasQ) {
        warnings.push(`Carga ${rowIndex}: falta q (intensidad de la carga).`);
        return;
      }
      if (!hasEnd && !inferMissing) {
        warnings.push(`Carga ${rowIndex}: falta ℓ o x₂ (longitud del tramo o posición final).`);
        return;
      }
      if (!hasEnd && inferMissing && !Number.isFinite(L)) {
        warnings.push(`Carga ${rowIndex}: falta ℓ o x₂, o define L para usar ℓ = L − x₁.`);
        return;
      }

      const span = resolvePartialSpan(a1, hasEnd ? a2in : NaN, L, {
        allowInferEnd: inferMissing,
        fmtLen,
      });
      if (!span.ok) {
        warnings.push(`Carga ${rowIndex}: ${span.reason}`);
        return;
      }
      const { a2, ell } = span;
      if (span.inferred) {
        inferredNotes.push(`Carga ${rowIndex}: ${span.inferred}`);
        if (inferMissing && a2El && !hasEnd) {
          const u2 = mxSelect(row, 'mx-len2-u')?.value;
          a2El.value = String(fromBase(ell, u2 || lenU, 'length'));
        }
      }
      const sketch = { type: 'uniformPartial', a1, a2, direction };
      if (isUnknown) {
        if (unknownPartial) warnings.push('Solo una carga puede ser q incógnita.');
        else unknownPartial = { a1, a2, direction, sign, unknownQ: true };
        meta.push({ desc: 'q parcial (incógnita)', sketch: { type: 'uniformPartial', a1, a2, direction } });
        return;
      }
      loads.push({ type: 'uniformPartial', q, a1, a2, direction, sign });
      meta.push({
        desc: direction === 'up' ? 'q parcial ↑' : 'q parcial ↓',
        sketch,
      });
    } else if (t === 'couple') {
      const sense = row.querySelector('select[name="mx-couple-sense"]')?.value || 'cw';
      const M0mag = toBase(parseNum(mxInput(row, 'mx-M0')?.value), mxSelect(row, 'mx-M0-unit')?.value, 'moment');
      const a = toBase(parseNum(mxInput(row, 'mx-a1')?.value), lenU, 'length');
      if (Number.isFinite(M0mag) && Number.isFinite(a)) {
        const M0 = sense === 'ccw' ? -M0mag : M0mag;
        loads.push({ type: 'couple', M0, a, sense });
        meta.push({
          desc: sense === 'ccw' ? 'Par ⟲' : 'Par ⟳',
          sketch: { type: 'couple', a, sense },
        });
      }
    }
  });
  if (rowIndex > 0 && !loads.length && !unknownPartial && !warnings.length) {
    warnings.push('No hay ninguna carga lista para calcular. Revisa los avisos de cada fila.');
  }
  return { loads, meta, warnings, unknownPartial, inferredNotes };
}

function readInverseX() {
  const x = readLengthField($('#inv-x')?.value, $('#inv-x-unit')?.value, false);
  if (Number.isFinite(x)) return x;
  return readField('x', 'length');
}

function solveCurrent() {
  const lt = state.loadType;
  let L;
  let loads;
  let meta;
  let warnings;
  let unknownPartial;
  let inferredNotes = [];
  let extentIssues = [];

  if (lt === 'mixed' && ['apoyada', 'couple', 'overhang', 'voladizo'].includes(state.model)) {
    const geo = reconcileMixedGeometry();
    L = geo.L;
    loads = geo.loads;
    meta = geo.meta;
    warnings = geo.warnings;
    unknownPartial = geo.unknownPartial;
    inferredNotes = geo.inferredNotes || [];
    extentIssues = geo.extentIssues || [];
  } else {
    L = readField('L', 'length');
    if (!Number.isFinite(L) || L <= 0) throw new Error('Longitud L inválida o vacía.');
    const pack =
      lt === 'mixed'
        ? collectMixedLoads(L, { inferMissing: true })
        : { loads: collectLoadsForType(lt, L), meta: [], warnings: [], unknownPartial: null };
    loads = pack.loads;
    meta = pack.meta;
    warnings = pack.warnings;
    unknownPartial = pack.unknownPartial;
    inferredNotes = pack.inferredNotes || [];
  }

  if (!Number.isFinite(L) || L <= 0) {
    throw new Error(
      'Longitud L inválida. Escríbela o completa cargas con x₁ y ℓ (o x₂) para calcular L = máximo fin de tramo.'
    );
  }
  if (typeof window !== 'undefined') {
    console.log('%c[DEBUG solveCurrent]', 'color:green; font-weight:bold', {
      model: state.model,
      loadType: lt,
      L,
      xInput: $('#x')?.value,
      xUnit: $('#input-x-unit')?.value,
      loads,
    });
  }
  validateBeamLength(L, state.display);

  let solution;
  let sketch = { L, loads: [], supportType: 'simply' };
  const supports = readSupports(L);

  if (state.model === 'apoyada' || state.model === 'couple' || state.model === 'overhang') {
    if (inferredNotes.length) toast(inferredNotes.join(' · '), 'info');
    const blockers = [...new Set([...extentIssues, ...(warnings || [])])];
    if (blockers.length) throw new Error(blockers.join('\n'));
    if (!loads.length && !unknownPartial) {
      throw new Error('Sin cargas válidas. Completa cada fila o pulsa «Cargar ejemplo de muestra».');
    }
    const geoIssues = checkGeometryConcordance(loads, L, state.display);
    if (geoIssues.length) throw new Error(geoIssues.join(' '));
    validateLoadPositions(loads, L, state.display);
    if (supports.length === 2 && supports[1].x >= L - 1e-6 && L > supports[0].x + 1) {
      const hasOverhangLoads = loads.some((ld) => ld.a2 != null && ld.a2 > supports[1].x + 0.01);
      if (hasOverhangLoads) {
        throw new Error(
          'Hay carga a la derecha del apoyo B pero B está en x=L. Escribe la distancia exacta del apoyo B desde A (donde actúa sobre la viga).'
        );
      }
    }

    if (unknownPartial) {
      const xTarget = readInverseX();
      if (!Number.isFinite(xTarget)) {
        throw new Error('Abre «q incógnita» (panel desplegable), define x, o llena «Sección x» en el formulario.');
      }
      const targetV = toBase(parseNum($('#inv-target-v')?.value), state.display.force, 'force');
      const [sLeft, sRight] = supports;
      const inv = solveUnknownPartialQ({
        L,
        x1: sLeft.x,
        x2: sRight.x,
        type1: sLeft.type,
        type2: sRight.type,
        fixedLoads: loads,
        partialTemplate: unknownPartial,
        xTarget,
        targetV: Number.isFinite(targetV) ? targetV : 0,
      });
      solution = { ...inv.solution, inverseSteps: inv.steps, solvedQ: inv.q };
      state.solvedQ = inv.q;
    } else {
      solution = solveWithSupports(L, loads, supports);
    }
    const normApoyada = normalizeLoads(loads);
    if (!solution.equilibriumTrace) {
      const [sLeft, sRight] = supports;
      const trace = traceTwoSupports({
        L,
        x1: sLeft.x,
        x2: sRight.x,
        type1: sLeft.type,
        type2: sRight.type,
        loads: normApoyada,
        RA: solution.RA,
        RB: solution.RB,
        HA: solution.HA ?? 0,
      });
      solution = {
        ...solution,
        x1: sLeft.x,
        x2: sRight.x,
        equilibriumTrace: trace,
        steps: buildEquilibriumSteps(trace),
      };
    }
    sketch.supports = supports.map((s) => ({
      at: s.x,
      type: s.type,
      name: s.name,
      label: state.display.showLength(s.x),
    }));
    sketch.supportType = 'custom';
    if (lt === 'mixed') {
      const { meta } = collectMixedLoads(L);
      sketch.loads = meta.map((m) => m.sketch);
      if (state.solvedQ != null) {
        const unk = meta.find((m) => m.desc?.includes('incógnita'));
        if (unk?.sketch) unk.sketch.label = `q=${state.display.showDistributed(Math.abs(state.solvedQ))}`;
      }
      if (meta?.length && solution.contributors?.length) {
        solution.contributors = solution.contributors.map((c, i) => ({
          ...c,
          desc: meta[i]?.desc || c.desc,
          sketchLoads: meta[i]?.sketch ? [meta[i].sketch] : c.sketchLoads || [],
        }));
      }
    } else if (lt === 'inclined') {
      const angleDeg = getInclineAngleDeg();
      const run = parseNum($('#input-run')?.value) || 3;
      const rise = parseNum($('#input-rise')?.value) || 4;
      sketch.loads = [{ type: 'inclined', a: loads[0].a, angleRad: (angleDeg * Math.PI) / 180, run, rise }];
    } else if (lt === 'concentrated') sketch.loads = [{ type: 'concentrated', a: loads[0].a }];
    else if (lt === 'couple') sketch.loads = [{ type: 'couple', a: loads[0].a }];
    else if (lt === 'triangular') sketch.loads = [{ type: 'triangular', q0: 0, q1: 1 }];
    else if (lt === 'uniform') sketch.loads = [{ type: 'uniform' }];
    
    // Calculate Vmin and Vmax
    const { Vmin: Vmin1, xVmin: xVmin1, Vmax: Vmax1, xVmax: xVmax1 } = solution.V ? findVminVmax(solution.V, L, normApoyada, supports) : { Vmin: 0, xVmin: 0, Vmax: 0, xVmax: 0 };
    solution.Vmin = Vmin1;
    solution.xVmin = xVmin1;
    solution.Vmax = Vmax1;
    solution.xVmax = xVmax1;
    
    return { solution, L, x: readField('x', 'length'), sketch, supports, loads: normApoyada };
  }

  if (state.model === 'voladizo') {
    if (inferredNotes.length) toast(inferredNotes.join(' · '), 'info');
    const blockers = [...new Set([...extentIssues, ...(warnings || [])])];
    if (blockers.length) throw new Error(blockers.join('\n'));
    const norm = normalizeLoads(loads || []);
    if (!norm.length) {
      throw new Error('Sin cargas válidas. Usa sistema mixto o un tipo de carga simple.');
    }
    checkGeometryConcordance(norm, L, state.display);
    validateLoadPositions(norm, L, state.display);
    solution = solveCantileverMixed({ L, loads: norm });
    sketch.supportType = 'fixed';
    if (lt === 'mixed') {
      sketch.loads = (meta || []).map((m) => m.sketch);
      solution.contributors = (solution.contributors || []).map((c, i) => ({
        desc: meta?.[i]?.desc || loadLabel(norm[i]?.type),
        sketchLoads: meta?.[i]?.sketch ? [meta[i].sketch] : [],
        sub: c.sub,
      }));
    } else if (lt === 'cantileverUniform' || lt === 'uniform') {
      sketch.loads = [{ type: 'uniform' }];
    } else if (lt === 'cantileverPoint' || lt === 'concentrated') {
      sketch.loads = [{ type: 'concentrated', a: norm[0]?.a }];
    } else if (lt === 'triangular') {
      sketch.loads = [{ type: 'triangular', q0: 0, q1: 1 }];
    }
    
    // Calculate Vmin and Vmax
    const { Vmin: Vmin2, xVmin: xVmin2, Vmax: Vmax2, xVmax: xVmax2 } = solution.V ? findVminVmax(solution.V, L, norm, supports) : { Vmin: 0, xVmin: 0, Vmax: 0, xVmax: 0 };
    solution.Vmin = Vmin2;
    solution.xVmin = xVmin2;
    solution.Vmax = Vmax2;
    solution.xVmax = xVmax2;
    
    return { solution, L, x: readField('x', 'length'), sketch, loads: norm };
  }

  if (lt === 'mixed') {
    throw new Error('Sistema mixto: elige un modelo de viga (apoyada, saliente o voladizo).');
  }

  const normSingle = normalizeLoads(loads || []);
  if (!normSingle.length) throw new Error('Sin cargas válidas para calcular.');
  validateLoadPositions(normSingle, L, state.display);
  solution = solveWithSupports(L, normSingle, supports);
  sketch.supports = supports.map((s) => ({
    at: s.x,
    type: s.type,
    name: s.name,
    label: state.display.showLength(s.x),
  }));
  sketch.supportType = 'custom';
  if (lt === 'inclined') {
    const angleDeg = getInclineAngleDeg();
    const run = parseNum($('#input-run')?.value) || 3;
    const rise = parseNum($('#input-rise')?.value) || 4;
    sketch.loads = [{ type: 'inclined', a: normSingle[0].a, angleRad: (angleDeg * Math.PI) / 180, run, rise }];
  } else if (lt === 'concentrated') sketch.loads = [{ type: 'concentrated', a: normSingle[0].a }];
  else if (lt === 'couple') sketch.loads = [{ type: 'couple', a: normSingle[0].a }];
  else if (lt === 'triangular') sketch.loads = [{ type: 'triangular', q0: 0, q1: 1 }];
  else if (lt === 'uniform') sketch.loads = [{ type: 'uniform' }];

  // Calculate Vmin and Vmax
  const { Vmin, xVmin, Vmax, xVmax } = solution.V ? findVminVmax(solution.V, L, normSingle, supports) : { Vmin: 0, xVmin: 0, Vmax: 0, xVmax: 0 };
  solution.Vmin = Vmin;
  solution.xVmin = xVmin;
  solution.Vmax = Vmax;
  solution.xVmax = xVmax;

  return { solution, L, x: readField('x', 'length'), sketch, supports, loads: normSingle };
}

function runCalculation() {
  try {
    setDecimalMode($('#display-decimals').value);
    state.display.setPreset($('#display-preset').value);

    if ($('#mixed-loads-list')?.children.length && state.loadType !== 'mixed') {
      throw new Error('Tienes cargas en el listado: elige «Sistema mixto» en tipo de carga.');
    }
    /* L puede inferirse desde x₁+ℓ de las cargas en reconcileMixedGeometry */

    state.solvedQ = null;
    const { solution, L, x, sketch, supports, loads: solvedLoads } = solveCurrent();
    state.lastSolution = solution;
    state.lastL = L;
    state.lastSketch = sketch;
    state.lastLoads = solvedLoads || [];

    const shapes = getDiagramShapes(solution);
    $('#diagram-shape-tags').innerHTML = `
      <span class="tag">${shapes.load}</span>
      <span class="tag">V: ${shapes.v}</span>
      <span class="tag">M: ${shapes.m}</span>`;

    renderSummary(solution, L, x, supports);
    renderExplains(solution, L, x);
    renderSteps(solution, sketch, L, x, supports);
    renderDiagrams(solution, L);

    const d = state.display;
    drawBeamSketch($('#canvas-beam'), sketchSupportOpts(sketch, L, d), {
      L: d.showLength(L),
      RA: solution.RA != null ? `Rₐ` : '',
      RB: solution.RB != null ? `Rᵦ` : '',
      MA: solution.MA != null ? `Mₐ` : '',
    });

    const HA = solution.HA ?? 0;
    const reactions = solution.reactions?.map((r, i) => ({
      at: r.at,
      Ry: r.Ry,
      Rx: r.Rx,
      labelRy: i === 0 ? `R_A=${d.showForce(r.Ry)}` : `R_B=${d.showForce(r.Ry)}`,
      labelRx: r.Rx ? `H=${d.showForce(r.Rx)}` : '',
    }));
    drawReactionsFBD($('#canvas-reactions'), {
      L,
      loads: sketch.loads,
      supportType: sketch.supportType,
      supports: sketch.supports,
      reactions,
      RA: solution.RA,
      RB: solution.RB,
      HA,
      labels: {
        RA: solution.RA != null ? `R_A=${d.showForce(solution.RA)}` : '',
        RB: solution.RB != null ? `R_B=${d.showForce(solution.RB)}` : '',
        HA: `H_A=${d.showForce(HA)}`,
      },
    });

    const wrapSec = $('#wrap-section-diagram');
    if (Number.isFinite(x) && x >= 0 && x <= L) {
      wrapSec.classList.remove('hidden');
      const { V, M } = evaluateAt(solution, x, L);
      drawSectionCut($('#canvas-section'), {
        L,
        x,
        V,
        M,
        loads: sketch.loads,
        supportType: sketch.supportType,
        supports: sketch.supports,
        labels: {
          xPos: d.showLength(x),
          V: `V(x)=${d.showForce(V)}`,
          M: `M(x)=${d.showMoment(M)}`,
        },
      });
    } else {
      wrapSec.classList.add('hidden');
    }

    $('#results-section').classList.remove('hidden');
    $('#results-section').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    toast(err.message);
  }
}

function renderSummary(sol, L, x, supports) {
  const d = state.display;
  const items = [];
  if (sol.reactions?.length > 2) {
    sol.reactions.forEach((r, i) => {
      items.push({ lbl: `R_${i + 1} (y) @ x=${d.showLength(r.at)}`, val: r.Ry, kind: 'force' });
    });
  } else {
    if (sol.RA != null) items.push({ lbl: 'R_A (eje y)', val: sol.RA, kind: 'force' });
    if (sol.RB != null && sol.supportType !== 'fixed') items.push({ lbl: 'R_B (eje y)', val: sol.RB, kind: 'force' });
  }
  const HA = sol.HA ?? 0;
  if (sol.supportType !== 'fixed') items.push({ lbl: 'H_A (eje x)', val: HA, kind: 'force' });
  if (sol.supportType === 'fixed' && sol.MA != null) {
    items.push({ lbl: 'M_A (empotrada)', val: sol.MA, kind: 'moment', html: true });
  }
  if (sol.solvedQ != null) {
    items.push({
      lbl: 'q incógnita',
      val: Math.abs(sol.solvedQ),
      kind: 'distributed',
      sub: sol.solvedQ < 0 ? '↑' : '↓',
    });
  }
  if (Number.isFinite(x) && x >= 0 && x <= L) {
    const { V, M } = evaluateAt(sol, x, L);
    items.push({ lbl: 'V(x) cortante', val: V, kind: 'force' });
    items.push({ lbl: 'M(x) flexión', val: M, kind: 'moment', html: true });
  }
  items.push({ lbl: 'M_max', val: sol.Mmax, kind: 'moment', html: true });
  items.push({ lbl: 'x de M_max', val: sol.xMaxM, kind: 'length' });
  
  // Add Vmin and Vmax
  if (Number.isFinite(sol.Vmin)) items.push({ lbl: 'V_min cortante', val: sol.Vmin, kind: 'force' });
  if (Number.isFinite(sol.xVmin)) items.push({ lbl: 'x de V_min', val: sol.xVmin, kind: 'length' });
  if (Number.isFinite(sol.Vmax)) items.push({ lbl: 'V_max cortante', val: sol.Vmax, kind: 'force' });
  if (Number.isFinite(sol.xVmax)) items.push({ lbl: 'x de V_max', val: sol.xVmax, kind: 'length' });

  $('#results-summary').innerHTML = items
    .map((it) => {
      let valHtml;
      if (it.kind === 'moment' && it.html) valHtml = d.showMomentFull(it.val);
      else if (it.kind === 'force') valHtml = d.showForce(it.val);
      else if (it.kind === 'moment') valHtml = d.showMoment(it.val);
      else if (it.kind === 'distributed') valHtml = d.showDistributed(it.val);
      else valHtml = d.showLength(it.val);
      const unit =
        it.kind === 'force'
          ? d.force
          : it.kind === 'moment'
            ? d.moment
            : it.kind === 'distributed'
              ? d.distributed
              : d.length;
      return `<div class="stat"><div class="val">${valHtml}</div><div class="lbl">${it.lbl} (${unit})</div></div>`;
    })
    .join('');
}

function renderExplains(sol, L, x) {
  const d = state.display;
  const blocks = [];
  if (sol.RA != null)
    blocks.push(cardExplain('R_A', RESULT_HELP.R_A, d.showForce(sol.RA)));
  if (sol.RB != null)
    blocks.push(cardExplain('R_B', RESULT_HELP.R_B, d.showForce(sol.RB)));
  if (sol.supportType !== 'fixed')
    blocks.push(cardExplain('H_A', RESULT_HELP.H_A, d.showForce(sol.HA ?? 0)));
  if (sol.supportType === 'fixed' && sol.MA != null)
    blocks.push(cardExplain('M_A', RESULT_HELP.M_A, d.showMomentFull(sol.MA)));
  blocks.push(cardExplain('M_max', RESULT_HELP.M_max, d.showMomentFull(sol.Mmax)));
  if (Number.isFinite(x) && x >= 0 && x <= L) {
    const { V, M } = evaluateAt(sol, x, L);
    blocks.push(cardExplain('V(x)', RESULT_HELP['V(x)'], d.showForce(V)));
    blocks.push(cardExplain('M(x)', RESULT_HELP['M(x)'], d.showMomentFull(M)));
  }
  $('#result-explains').innerHTML = blocks.join('');
}

function cardExplain(key, help, value) {
  return `<div class="explain-card"><h4>${help.title}</h4><p class="explain-val">${value}</p><p>${help.formula}</p><p class="hint">${help.note}</p></div>`;
}

function buildAnnotations(sol, L, xs, values, kind) {
  const d = state.display;
  const anns = [];
  const add = (x, value, text) => anns.push({ x: fromBase(x, d.length, 'length'), value: kind === 'force' ? fromBase(value, d.force, 'force') : fromBase(value, d.moment, 'moment'), text });

  if (sol.RA != null && kind === 'force') add(0, sol.RA, `Rₐ`);
  if (sol.RB != null && kind === 'force') add(L, sol.RB, `Rᵦ`);
  if (kind === 'moment') {
    add(fromBase(sol.xMaxM, d.length, 'length'), sol.Mmax, `M_max`);
  }
  return anns;
}

function renderDiagrams(sol, L) {
  const d = state.display;
  const { xs, Vs, Ms } = sampleDiagram(sol, L, 180);
  const xsD = xs.map((x) => fromBase(x, d.length, 'length'));
  const VsD = Vs.map((v) => fromBase(v, d.force, 'force'));
  const MsD = Ms.map((m) => fromBase(m, d.moment, 'moment'));
  const shapes = getDiagramShapes(sol);

  drawDiagram($('#canvas-V'), {
    xs: xsD,
    values: VsD,
    label: 'V',
    color: '#3b82f6',
    unit: d.force,
    fillToZero: true,
    shapeHint: shapes.v,
    annotations: buildAnnotations(sol, L, xs, Vs, 'force'),
    zoom: state.zoomV,
  });
  drawDiagram($('#canvas-M'), {
    xs: xsD,
    values: MsD,
    label: 'M',
    color: '#a855f7',
    unit: d.moment,
    fillToZero: true,
    shapeHint: shapes.m,
    annotations: buildAnnotations(sol, L, xs, Ms, 'moment'),
    zoom: state.zoomM,
  });
}

function renderSteps(sol, sketch, L, x, supports) {
  const d = state.display;
  let steps = sol.inverseSteps?.length ? [...sol.inverseSteps] : [];
  if (sol.steps?.length) steps = steps.concat([...sol.steps]);
  if (sol.solvedQ != null) {
    steps.unshift({
      title: 'Incógnita q',
      resultBox: `q = ${d.showDistributed(Math.abs(sol.solvedQ))} (${sol.solvedQ < 0 ? 'hacia arriba' : 'hacia abajo'})`,
      lines: ['Condición lineal: V(x) = V₀ + q·(V₁−V₀) con q = 1 en el tramo marcado.'],
    });
  }

  const x1 = sol.x1 ?? supports?.[0]?.x ?? 0;
  const x2 = sol.x2 ?? supports?.[1]?.x ?? L;
  if (Number.isFinite(x) && x >= 0 && x <= L && typeof sol.V === 'function') {
    const secTrace = traceSectionAt(x, {
      L,
      x1,
      x2,
      RA: sol.RA,
      RB: sol.RB,
      loads: state.lastLoads,
      V: sol.V,
      M: sol.M,
    });
    steps = steps.concat(buildSectionSteps(secTrace, d));
  }

  if (!steps.length) {
    if (sol.type === 'triangular') steps = enrichTriangularSteps(sol, d);
    else if (sol.type === 'mixed' && !sol.equilibriumTrace) steps = buildMixedSteps(sol, d);
    else if (sol.type === 'uniform') steps = enrichUniformSteps(sol, d);
    else if (sol.type === 'concentrated' || sol.type === 'inclined') steps = enrichConcentratedSteps(sol, d);
    else steps = [{ title: 'Resultado', lines: [] }];
  }

  $('#steps-container').innerHTML = steps
    .map(
      (step, i) => `
    <article class="step-card">
      <div class="step-head"><span class="step-num">${i + 1}</span><h4>${step.title}</h4></div>
      ${step.miniLoads ? `<canvas class="step-mini" data-i="${i}"></canvas>` : ''}
      ${step.math || ''}
      ${step.latex ? `<div class="latex">${step.latex}</div>` : ''}
      <ul class="step-lines">${(step.lines || []).map((l) => `<li>${l}</li>`).join('')}</ul>
      ${step.resultBox ? `<div class="result-box">${step.resultBox}</div>` : ''}
    </article>`
    )
    .join('');

  $('#steps-container').querySelectorAll('.step-mini').forEach((c) => {
    const i = Number(c.dataset.i);
    const step = steps[i];
    if (step?.miniLoads) drawMiniBeam(c, { L: sketch.L, loads: step.miniLoads, supportType: sketch.supportType });
  });
}

function enrichTriangularSteps(sol, d) {
  return [
    { title: 'Datos', lines: ['Triangular: 0 en A, q_max en B.'], math: sol.steps[0]?.math },
    {
      title: 'Resultante W',
      math: sol.steps[1]?.math,
      lines: [`R_A = ${d.showForce(sol.RA)}`, `R_B = ${d.showForce(sol.RB)}`],
    },
    { title: 'Reacciones', math: sol.steps[2]?.math, resultBox: `R_A = ${d.showForce(sol.RA)}<br>R_B = ${d.showForce(sol.RB)}` },
  ];
}

function enrichUniformSteps(sol, d) {
  return [
    { title: 'Equilibrio vertical', math: '<div class="math-block"><span class="math-eq"><span>R_A + R_B = q · L</span></span></div>' },
    { title: 'Simetría', lines: [`R_A = R_B = ${d.showForce(sol.RA)}`], resultBox: `M_max = ${d.showMoment(sol.Mmax)} en x = L/2` },
  ];
}

function enrichConcentratedSteps(sol, d) {
  const lines = [`R_A = ${d.showForce(sol.RA)}`, `R_B = ${d.showForce(sol.RB)}`];
  if (sol.HA != null) lines.push(`H_A = ${d.showForce(sol.HA)}`);
  return [
    { title: 'Reacciones', math: sol.steps?.find((s) => s.math)?.math || '', lines, resultBox: lines.join('<br>') },
    { title: 'V y M', lines: ['V: escalón · M: rampa bajo la carga.'] },
  ];
}

function buildMixedSteps(sol, d) {
  return [
    { title: 'Superposición', lines: ['Suma de efectos de cada carga.'] },
    {
      title: 'Totales',
      resultBox: `R_A = ${d.showForce(sol.RA)}<br>R_B = ${d.showForce(sol.RB)}`,
      lines: [`M_max ≈ ${d.showMoment(sol.Mmax)}`],
    },
    ...sol.contributors.map((c, i) => ({
      title: `Carga ${i + 1}`,
      lines: [c.desc, `R_A = ${d.showForce(c.sub.RA)}`, `R_B = ${d.showForce(c.sub.RB)}`],
      miniLoads: c.sketchLoads,
    })),
  ];
}

function refreshPreview() {
  try {
    const { sketch, L } = solveCurrent();
    drawBeamSketch($('#canvas-beam'), sketchSupportOpts(sketch, L, state.display), {
      L: state.display.showLength(L),
    });
  } catch {
    /* */
  }
}

function toast(msg, kind = 'error') {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = kind === 'info' ? 'toast toast-info' : 'toast';
  t.style.whiteSpace = 'pre-line';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 7000);
}

init();
