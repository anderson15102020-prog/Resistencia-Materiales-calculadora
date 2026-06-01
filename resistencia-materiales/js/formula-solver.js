import { frac, eq, renderMath } from './math-format.js';

/**
 * Fórmulas de vigas estáticamente determinadas (viga apoyada L, carga hacia abajo +).
 * Coherentes con equilibrio ΣF_y = 0 y ΣM = 0.
 */
export const FORMULA_TEMPLATES = {
  RA_concentrated: {
    id: 'RA_concentrated',
    label: 'R_A — carga P a distancia a',
    unknown: 'RA',
    known: ['P', 'L', 'a'],
    compute: ({ P, L, a }) => (P * (L - a)) / L,
    math: () => renderMath(eq('R_A', frac('P(L − a)', 'L')) + '<p class="math-note">b = L − a</p>'),
  },
  RB_concentrated: {
    id: 'RB_concentrated',
    label: 'R_B — carga P a distancia a',
    unknown: 'RB',
    known: ['P', 'L', 'a'],
    compute: ({ P, L, a }) => (P * a) / L,
    math: () => renderMath(eq('R_B', frac('P · a', 'L'))),
  },
  Mmax_concentrated: {
    id: 'Mmax_concentrated',
    label: 'M_max bajo carga P (en x = a)',
    unknown: 'Mmax',
    known: ['P', 'L', 'a'],
    compute: ({ P, L, a }) => (P * a * (L - a)) / L,
    math: () => renderMath(eq('M_max', frac('P · a · b', 'L')) + '<p class="math-note">b = L − a</p>'),
  },
  a_from_RB: {
    id: 'a_from_RB',
    label: 'Distancia a (desde R_B y P)',
    unknown: 'a',
    known: ['P', 'L', 'RB'],
    compute: ({ P, L, RB }) => (RB * L) / P,
    math: () => renderMath(eq('a', frac('R_B · L', 'P'))),
  },
  RA_uniform: {
    id: 'RA_uniform',
    label: 'R_A — q uniforme en todo L',
    unknown: 'RA',
    known: ['q', 'L'],
    compute: ({ q, L }) => (q * L) / 2,
    math: () => renderMath(eq('R_A', frac('q · L', '2'))),
  },
  RB_uniform: {
    id: 'RB_uniform',
    label: 'R_B — q uniforme en todo L',
    unknown: 'RB',
    known: ['q', 'L'],
    compute: ({ q, L }) => (q * L) / 2,
    math: () => renderMath(eq('R_B', frac('q · L', '2'))),
  },
  Mmax_uniform: {
    id: 'Mmax_uniform',
    label: 'M_max — q uniforme (en x = L/2)',
    unknown: 'Mmax',
    known: ['q', 'L'],
    compute: ({ q, L }) => (q * L * L) / 8,
    math: () => renderMath(eq('M_max', frac('q · L²', '8'))),
  },
  L_from_RA_uniform: {
    id: 'L_from_RA_uniform',
    label: 'L — desde R_A con q uniforme',
    unknown: 'L',
    known: ['q', 'RA'],
    compute: ({ q, RA }) => (2 * RA) / q,
    math: () => renderMath(eq('L', frac('2 · R_A', 'q'))),
  },
  V_at_x_uniform: {
    id: 'V_at_x_uniform',
    label: 'V(x) — q uniforme desde A',
    unknown: 'V',
    known: ['RA', 'q', 'x'],
    compute: ({ RA, q, x }) => RA - q * x,
    math: () => renderMath(eq('V(x)', 'R_A − q · x')),
  },
  M_at_x_uniform: {
    id: 'M_at_x_uniform',
    label: 'M(x) — q uniforme desde A',
    unknown: 'M',
    known: ['RA', 'q', 'x'],
    compute: ({ RA, q, x }) => RA * x - (q * x * x) / 2,
    math: () => renderMath(eq('M(x)', 'R_A · x − q · x²/2')),
  },
  V_at_x_partial_uniform: {
    id: 'V_at_x_partial_uniform',
    label: 'V(x) — q parcial desde x1 por longitud ℓ',
    unknown: 'V',
    known: ['RA', 'q', 'x', 'x1', 'ell'],
    compute: ({ RA, q, x, x1, ell }) => {
      const a1 = x1;
      const a2 = x1 + ell;
      if (x <= a1) return RA;
      if (x > a1 && x <= a2) return RA - q * (x - a1);
      return RA - q * ell;
    },
    math: () =>
      renderMath(
        eq('V(x)', 'R_A − q·(x − x₁)  (si x₁ < x < x₁+ℓ)') +
          '<p class="math-note">Si x ≤ x₁ → V = R_A; si x ≥ x₁+ℓ → V = R_A − q·ℓ</p>'
      ),
  },
  M_at_x_partial_uniform: {
    id: 'M_at_x_partial_uniform',
    label: 'M(x) — q parcial desde x1 por longitud ℓ',
    unknown: 'M',
    known: ['RA', 'q', 'x', 'x1', 'ell'],
    compute: ({ RA, q, x, x1, ell }) => {
      const a1 = x1;
      const a2 = x1 + ell;
      if (x <= a1) return RA * x;
      if (x > a1 && x <= a2) {
        const d = x - a1;
        return RA * x - (q * d * d) / 2;
      }
      // x > a2: effect of full partial load
      const d = x - a1;
      // contribution: RA*x - q*(ℓ*(x - x1 - ℓ/2))
      return RA * x - q * ell * (x - a1 - ell / 2);
    },
    math: () =>
      renderMath(
        eq('M(x)', 'R_A·x − q·(x − x₁)²/2  (si x₁ < x < x₁+ℓ)') +
          '<p class="math-note">Si x ≤ x₁ → M = R_A·x; si x ≥ x₁+ℓ → M = R_A·x − q·ℓ·(x − x₁ − ℓ/2)</p>'
      ),
  },
  RA_triangular: {
    id: 'RA_triangular',
    label: 'R_A — q triangular 0 en A, q_max en B',
    unknown: 'RA',
    known: ['qmax', 'L'],
    compute: ({ qmax, L }) => (qmax * L) / 6,
    math: () =>
      renderMath(
        eq('R_A', frac('q_max · L', '6')) +
          '<p class="math-note">W = q_max·L/2, x̄ = 2L/3 desde A</p>'
      ),
  },
  RB_triangular: {
    id: 'RB_triangular',
    label: 'R_B — q triangular 0 en A, q_max en B',
    unknown: 'RB',
    known: ['qmax', 'L'],
    compute: ({ qmax, L }) => (qmax * L) / 3,
    math: () => renderMath(eq('R_B', frac('q_max · L', '3'))),
  },
  RA_partial_uniform: {
    id: 'RA_partial_uniform',
    label: 'R_A — q parcial (tramo ℓ desde x₁)',
    unknown: 'RA',
    known: ['q', 'L', 'x1', 'ell'],
    compute: ({ q, L, x1, ell }) => {
      const W = q * ell;
      const xc = x1 + ell / 2;
      return (W * (L - xc)) / L;
    },
    math: () =>
      renderMath(eq('R_A', frac('W(L − x̄)', 'L')) + '<p class="math-note">W = q·ℓ, x̄ = x₁ + ℓ/2</p>'),
  },
  RB_partial_uniform: {
    id: 'RB_partial_uniform',
    label: 'R_B — q parcial (tramo ℓ desde x₁)',
    unknown: 'RB',
    known: ['q', 'L', 'x1', 'ell'],
    compute: ({ q, L, x1, ell }) => {
      const W = q * ell;
      const xc = x1 + ell / 2;
      return (W * xc) / L;
    },
    math: () => renderMath(eq('R_B', frac('W · x̄', 'L'))),
  },
  RA_couple: {
    id: 'RA_couple',
    label: 'R_A — momento M₀ en x = a',
    unknown: 'RA',
    known: ['M0', 'L'],
    compute: ({ M0, L }) => -M0 / L,
    math: () => renderMath(eq('R_A', frac('−M₀', 'L'))),
  },
  RB_couple: {
    id: 'RB_couple',
    label: 'R_B — momento M₀ en x = a',
    unknown: 'RB',
    known: ['M0', 'L'],
    compute: ({ M0, L }) => M0 / L,
    math: () => renderMath(eq('R_B', frac('M₀', 'L'))),
  },
  RA_cantilever_uniform: {
    id: 'RA_cantilever_uniform',
    label: 'R_A — voladizo, q uniforme en L',
    unknown: 'RA',
    known: ['q', 'L'],
    compute: ({ q, L }) => q * L,
    math: () => renderMath(eq('R_A', 'q · L')),
  },
  MA_cantilever_uniform: {
    id: 'MA_cantilever_uniform',
    label: 'M_A — voladizo, q uniforme en L',
    unknown: 'MA',
    known: ['q', 'L'],
    compute: ({ q, L }) => (q * L * L) / 2,
    math: () => renderMath(eq('M_A', frac('q · L²', '2'))),
  },
  RA_cantilever_point: {
    id: 'RA_cantilever_point',
    label: 'R_A — voladizo, P en x = a',
    unknown: 'RA',
    known: ['P'],
    compute: ({ P }) => P,
    math: () => renderMath(eq('R_A', 'P')),
  },
  MA_cantilever_point: {
    id: 'MA_cantilever_point',
    label: 'M_A — voladizo, P en x = a',
    unknown: 'MA',
    known: ['P', 'a'],
    compute: ({ P, a }) => P * a,
    math: () => renderMath(eq('M_A', 'P · a')),
  },
  ell_from_L_x1: {
    id: 'ell_from_L_x1',
    label: 'ℓ — tramo hasta el extremo C',
    unknown: 'ell',
    known: ['L', 'x1'],
    compute: ({ L, x1 }) => L - x1,
    math: () => renderMath(eq('ℓ', 'L − x₁')),
  },
  L_from_x1_ell: {
    id: 'L_from_x1_ell',
    label: 'L — desde x₁ y ℓ',
    unknown: 'L',
    known: ['x1', 'ell'],
    compute: ({ x1, ell }) => x1 + ell,
    math: () => renderMath(eq('L', 'x₁ + ℓ')),
  },
  L_from_x1_x2: {
    id: 'L_from_x1_x2',
    label: 'L — x₂ = fin del tramo',
    unknown: 'L',
    known: ['x2'],
    compute: ({ x2 }) => x2,
    math: () => renderMath(eq('L', 'x₂')),
  },
  x_Vzero_uniform: {
    id: 'x_Vzero_uniform',
    label: 'x donde V = 0 (solo q uniforme desde A)',
    unknown: 'x',
    known: ['RA', 'q'],
    compute: ({ RA, q }) => (q ? RA / q : NaN),
    math: () => renderMath(eq('x', frac('R_A', 'q'))),
  },
};

const FORMULA_FIELD_KIND = {
  L: 'length',
  a: 'length',
  x: 'length',
  x1: 'length',
  x2: 'length',
  ell: 'length',
  q: 'distributed',
  qmax: 'distributed',
  M0: 'moment',
  Mmax: 'moment',
  MA: 'moment',
  RA: 'force',
  RB: 'force',
  P: 'force',
  V: 'force',
  M: 'moment',
};

export function formulaFieldKind(key) {
  return FORMULA_FIELD_KIND[key] || 'force';
}

export function solveFormula(templateId, values) {
  const t = FORMULA_TEMPLATES[templateId];
  if (!t) throw new Error('Fórmula no encontrada.');
  const missing = t.known.filter((k) => !Number.isFinite(values[k]));
  if (missing.length) throw new Error(`Faltan: ${missing.join(', ')}`);
  return t.compute(values);
}
