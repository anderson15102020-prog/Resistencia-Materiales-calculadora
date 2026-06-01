/** Ejercicio de muestra (viga 32 ft, apoyo B en 20 ft, dos q parciales) */
export const SAMPLE_EXERCISE = {
  preset: 'imperial',
  model: 'overhang',
  loadType: 'mixed',
  L: 32,
  lengthUnit: 'ft',
  supports: [
    { type: 'pin', x: 0, unit: 'ft' },
    { type: 'roller', x: 20, unit: 'ft' },
  ],
  sectionX: 18,
  loads: [
    {
      type: 'uniformPartial',
      q: 400,
      qUnit: 'lb/ft',
      direction: 'down',
      a1: 0,
      a2: 10,
      lenUnit: 'ft',
    },
    {
      type: 'uniformPartial',
      q: 300,
      qUnit: 'lb/ft',
      direction: 'up',
      a1: 26,
      a2: 6,
      lenUnit: 'ft',
    },
  ],
};

function setUnitSelect(sel, unitId) {
  if (!sel) return;
  if ([...sel.options].some((o) => o.value === unitId)) sel.value = unitId;
}

function fillMixedRow(row, cfg, defaultUnits) {
  const typeSel = row.querySelector('.mx-type');
  if (typeSel) {
    typeSel.value = cfg.type;
    typeSel.dispatchEvent(new Event('change'));
  }
  setUnitSelect(row.querySelector('.mx-q-unit'), cfg.qUnit || defaultUnits.distributed);
  setUnitSelect(row.querySelector('.mx-len-u'), cfg.lenUnit || defaultUnits.length);
  setUnitSelect(row.querySelector('.mx-len2-u'), cfg.lenUnit || defaultUnits.length);
  const qIn = row.querySelector('input.mx-q');
  if (qIn) qIn.value = cfg.q ?? '';
  const dirSel = row.querySelector('select[name="mx-dir"]');
  if (dirSel && cfg.direction) dirSel.value = cfg.direction;
  const a1 = row.querySelector('input.mx-a1');
  if (a1) a1.value = cfg.a1 ?? '';
  const a2 = row.querySelector('input.mx-a2');
  if (a2) a2.value = cfg.a2 ?? '';
  row.querySelectorAll('input[type="number"]').forEach((inp) => {
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export function applySampleExercise(hooks) {
  const ex = SAMPLE_EXERCISE;
  hooks.setDisplayPreset(ex.preset);
  hooks.ensureLoadType(ex.loadType);
  hooks.setModel(ex.model);
  const radio = document.querySelector(`#lt-${ex.loadType}`);
  if (radio) radio.checked = true;

  const Lel = document.querySelector('#input-L');
  if (Lel) Lel.value = ex.L;
  setUnitSelect(document.querySelector('#input-L-unit'), ex.lengthUnit);

  const xel = document.querySelector('#input-x');
  if (xel) xel.value = ex.sectionX;
  setUnitSelect(document.querySelector('#input-x-unit'), ex.lengthUnit);

  document.querySelectorAll('#supports-list .support-item').forEach((row, i) => {
    const sp = ex.supports[i];
    if (!sp) return;
    const typeSel = row.querySelector('.sp-type');
    if (typeSel) typeSel.value = sp.type;
    const xIn = row.querySelector('.sp-x');
    if (xIn && !xIn.readOnly) xIn.value = sp.x;
    setUnitSelect(row.querySelector('.sp-x-unit'), sp.unit);
  });

  const list = document.querySelector('#mixed-loads-list');
  if (list) {
    while (list.children.length < ex.loads.length) hooks.addMixedRow();
    while (list.children.length > ex.loads.length) {
      list.lastElementChild?.querySelector('.mx-rm')?.click();
    }
    const du = hooks.getDefaultUnits();
    [...list.children].forEach((row, i) => fillMixedRow(row, ex.loads[i], du));
  }

  hooks.refreshInverseLoadOptions?.();
  hooks.refreshPreview?.();
}
