/**
 * Unidades por escalar — base interna SI: m, N, N/m, N·m
 * Todo cálculo estático usa SI; la UI convierte entrada/salida con toBase/fromBase.
 */
export const LENGTH_UNITS = {
  m: { label: 'm', toBase: (v) => v },
  cm: { label: 'cm', toBase: (v) => v / 100 },
  mm: { label: 'mm', toBase: (v) => v / 1000 },
  ft: { label: 'ft', toBase: (v) => v * 0.3048 },
  in: { label: 'in', toBase: (v) => v * 0.0254 },
};

export const FORCE_UNITS = {
  N: { label: 'N', toBase: (v) => v },
  kN: { label: 'kN', toBase: (v) => v * 1000 },
  lb: { label: 'lb', toBase: (v) => v * 4.4482216153 },
  kip: { label: 'kip', toBase: (v) => v * 4448.2216153 },
};

export const DISTRIBUTED_UNITS = {
  'N/m': { label: 'N/m', toBase: (v) => v },
  'kN/m': { label: 'kN/m', toBase: (v) => v * 1000 },
  'lb/ft': { label: 'lb/ft', toBase: (v) => (v * 4.4482216153) / 0.3048 },
  plf: { label: 'plf (lb/ft)', toBase: (v) => (v * 4.4482216153) / 0.3048 },
  'lb/in': { label: 'lb/in', toBase: (v) => (v * 4.4482216153) / 0.0254 },
  'kip/in': { label: 'kip/in', toBase: (v) => (v * 4448.2216153) / 0.0254 },
};

export const MOMENT_UNITS = {
  'N·m': { label: 'N·m', toBase: (v) => v },
  'kN·m': { label: 'kN·m', toBase: (v) => v * 1000 },
  'lb·ft': { label: 'lb·ft', toBase: (v) => v * 4.4482216153 * 0.3048 },
  'lb·in': { label: 'lb·in', toBase: (v) => v * 4.4482216153 * 0.0254 },
};

export const DISPLAY_PRESETS = {
  metric: { force: 'kN', length: 'm', distributed: 'kN/m', moment: 'kN·m' },
  si: { force: 'N', length: 'm', distributed: 'N/m', moment: 'N·m' },
  imperial: { force: 'lb', length: 'ft', distributed: 'lb/ft', moment: 'lb·ft' },
  'imperial-in': { force: 'lb', length: 'in', distributed: 'lb/in', moment: 'lb·in' },
};

/** 'exact' = todos los decimales · 'fixed' = 4 decimales */
const decimalMode = { mode: 'fixed', places: 4 };

export function setDecimalMode(mode) {
  decimalMode.mode = mode === 'exact' ? 'exact' : 'fixed';
}

export function getDecimalMode() {
  return decimalMode.mode;
}

export function toBase(value, unitKey, kind) {
  if (!Number.isFinite(value)) return NaN;
  const map = { length: LENGTH_UNITS, force: FORCE_UNITS, distributed: DISTRIBUTED_UNITS, moment: MOMENT_UNITS }[kind];
  const u = map?.[unitKey];
  return u ? u.toBase(value) : NaN;
}

export function fromBase(valueBase, unitKey, kind) {
  const map = { length: LENGTH_UNITS, force: FORCE_UNITS, distributed: DISTRIBUTED_UNITS, moment: MOMENT_UNITS }[kind];
  const u = map?.[unitKey];
  if (!u || !Number.isFinite(valueBase)) return NaN;
  const basePerUnit = u.toBase(1);
  return valueBase / basePerUnit;
}

export function unitOptions(kind) {
  const map = { length: LENGTH_UNITS, force: FORCE_UNITS, distributed: DISTRIBUTED_UNITS, moment: MOMENT_UNITS }[kind];
  return Object.entries(map).map(([id, u]) => ({ id, label: u.label }));
}

export function fmt(value) {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';

  if (decimalMode.mode === 'exact') {
    if (abs >= 1e9 || (abs > 0 && abs < 1e-8)) return value.toPrecision(10).replace(/\.?0+e/, 'e');
    const s = value.toPrecision(12);
    return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  }

  if (abs >= 1e6 || (abs > 0 && abs < 1e-4)) return value.toExponential(4);
  return Number(value.toFixed(decimalMode.places)).toString();
}

export function parseNum(raw) {
  if (raw === '' || raw === null || raw === undefined) return NaN;
  const n = Number(String(raw).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

export function formatWithUnit(valueBase, unitKey, kind) {
  const v = fromBase(valueBase, unitKey, kind);
  const label = { length: LENGTH_UNITS, force: FORCE_UNITS, distributed: DISTRIBUTED_UNITS, moment: MOMENT_UNITS }[kind]?.[unitKey]?.label ?? unitKey;
  return `${fmt(v)} ${label}`;
}

/** Unidades por defecto en campos según preset de salida */
export function defaultFieldUnits(preset) {
  const p = DISPLAY_PRESETS[preset] || DISPLAY_PRESETS.metric;
  return {
    length: p.length,
    force: p.force,
    distributed: p.distributed,
    moment: p.moment,
  };
}

export class DisplayUnits {
  constructor(preset = 'metric') {
    this.setPreset(preset);
  }

  setPreset(preset) {
    const p = DISPLAY_PRESETS[preset] || DISPLAY_PRESETS.metric;
    this.force = p.force;
    this.length = p.length;
    this.distributed = p.distributed;
    this.moment = p.moment;
    this.preset = preset;
  }

  showForce(v) { return formatWithUnit(v, this.force, 'force'); }
  showLength(v) { return formatWithUnit(v, this.length, 'length'); }
  showDistributed(v) { return formatWithUnit(v, this.distributed, 'distributed'); }
  showMoment(v) { return formatWithUnit(v, this.moment, 'moment'); }

  /** M en unidad principal + equivalente en lb·in si se muestra en lb·ft */
  showMomentFull(v) {
    const main = this.showMoment(v);
    if (this.moment === 'lb·ft') {
      const lbIn = formatWithUnit(v, 'lb·in', 'moment');
      return `${main} <span class="unit-alt">(= ${lbIn})</span>`;
    }
    if (this.moment === 'lb·in') {
      const lbFt = formatWithUnit(v, 'lb·ft', 'moment');
      return `${main} <span class="unit-alt">(= ${lbFt})</span>`;
    }
    return main;
  }
}
