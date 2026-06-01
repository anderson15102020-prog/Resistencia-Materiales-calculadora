import { frac, eq, renderMath } from './math-format.js';
import { findMmax, loadQ, loadP, momentPartialUniform, momentTriangularIncreasing, momentFullUniform } from './supports.js';
import { buildCantileverEquilibriumSteps } from './equilibrium.js';

export function findMmaxFromM(M, L, loads = [], V) {
  return findMmax(M, L, loads, V);
}

/**
 * Viga simplemente apoyada: reacciones, cortante y momento.
 */

export const BEAM_TYPES = {
  uniform: {
    id: 'uniform',
    label: 'Carga uniforme (q en todo L)',
    short: 'Carga uniforme',
  },
  concentrated: {
    id: 'concentrated',
    label: 'Fuerza concentrada (P en a)',
    short: 'Fuerza concentrada',
  },
  mixed: {
    id: 'mixed',
    label: 'Sistema mixto (superposición)',
    short: 'Mixto',
  },
};

/** Carga uniforme solo entre a1 y a2 */
export function solveUniformPartial({ L, q, a1, a2 }) {
  const len = a2 - a1;
  const W = q * len;
  const xc = a1 + len / 2;
  const RA = (W * (L - xc)) / L;
  const RB = (W * xc) / L;

  const V = (x) => {
    let v = RA;
    if (x > a1) v -= q * (Math.min(x, a2) - a1);
    return v;
  };

  const M = (x) => {
    let m = RA * x;
    if (x > a1) m -= momentPartialUniform(q, a1, a2, x);
    return m;
  };

  let Mmax = -Infinity;
  let xMaxM = a1;
  for (let i = 0; i <= 200; i++) {
    const x = (L * i) / 200;
    const m = M(x);
    if (m > Mmax) {
      Mmax = m;
      xMaxM = x;
    }
  }

  return {
    type: 'uniformPartial',
    L,
    RA,
    RB,
    xMaxM,
    Mmax,
    V,
    M,
    steps: [],
    diagramMeta: { kind: 'uniformPartial', a1, a2 },
  };
}

/** Reacciones y ecuaciones — carga uniforme en todo el vano */
export function solveUniform({ L, q }) {
  const RA = (q * L) / 2;
  const RB = RA;
  const xMaxM = L / 2;
  const Mmax = (q * L * L) / 8;

  const steps = [
    {
      title: '1. Datos del problema',
      lines: [
        'Viga simplemente apoyada de longitud L con carga uniforme q (hacia abajo).',
        `L = ${symbol('L')},  q = ${symbol('q')}`,
      ],
    },
    {
      title: '2. Equilibrio — fuerzas verticales',
      latex: '\\sum F_y = 0 \\Rightarrow R_A + R_B = qL',
      lines: [`R_A + R_B = q · L = ${fmtExpr('qL', q * L)}`],
    },
    {
      title: '3. Equilibrio — momentos en A',
      latex: '\\sum M_A = 0 \\Rightarrow R_B L - qL\\frac{L}{2} = 0',
      lines: [
        `R_B · L = q · L · (L/2)`,
        `R_B = ${fmtFrac('qL', 2)}`,
        `R_A = R_B = ${fmtFrac('qL', 2)}`,
      ],
      results: { RA, RB },
    },
    {
      title: '4. Corte a distancia x (0 ≤ x ≤ L)',
      latex: 'V = R_A - qx = \\frac{qL}{2} - qx',
      lines: [
        'Corte desde el apoyo izquierdo hasta x.',
        `V(x) = R_A - q·x = (qL)/2 - q·x`,
      ],
    },
    {
      title: '5. Momento a distancia x',
      latex: 'M = R_A x - \\frac{qx^2}{2} = \\frac{qLx}{2} - \\frac{qx^2}{2}',
      lines: [`M(x) = R_A·x - q·x²/2`],
    },
    {
      title: '6. Momento máximo',
      latex: 'V=0 \\Rightarrow x = L/2,\\quad M_{max} = \\frac{qL^2}{8}',
      lines: [
        'El cortante se anula en el centro del vano.',
        `M_max = q·L²/8 en x = L/2`,
      ],
      results: { xMaxM, Mmax },
    },
  ];

  return {
    type: 'uniform',
    L,
    RA,
    RB,
    xMaxM,
    Mmax,
    steps,
    V: (x) => RA - q * x,
    M: (x) => RA * x - (q * x * x) / 2,
    diagramMeta: {
      kind: 'uniform',
      Vleft: RA,
      Vright: -RA,
      zeroX: L / 2,
      Mmax,
      MmaxX: L / 2,
    },
  };
}

/** Fuerza concentrada P a distancia a desde A; b = L - a */
export function solveConcentrated({ L, P, a }) {
  const b = L - a;
  const RA = (P * b) / L;
  const RB = (P * a) / L;
  const Mmax = (P * a * b) / L;

  const steps = [
    {
      title: '1. Datos del problema',
      lines: [
        'Carga concentrada P a distancia a desde el apoyo A.',
        `L = ${symbol('L')},  P = ${symbol('P')},  a = ${symbol('a')},  b = L - a = ${symbol('b')}`,
      ],
    },
    {
      title: '2. Reacción en B (ΣM_A = 0)',
      latex: 'R_B L = P \\cdot a \\Rightarrow R_B = \\frac{Pa}{L}',
      lines: [`R_B = P·a / L = ${fmtExpr('Pa/L', RB)}`],
    },
    {
      title: '3. Reacción en A (ΣM_B = 0)',
      latex: 'R_A L = P \\cdot b \\Rightarrow R_A = \\frac{Pb}{L}',
      lines: [`R_A = P·b / L = ${fmtExpr('Pb/L', RA)}`],
    },
    {
      title: '4. Tramo 1: 0 ≤ x < a',
      latex: 'V = R_A,\\quad M = R_A x',
      lines: ['Antes de la carga: cortante constante, momento lineal.'],
    },
    {
      title: '5. Tramo 2: a < x ≤ L',
      latex: 'V = R_A - P = -\\frac{Pa}{L},\\quad M = \\frac{Pa}{L}(L-x)',
      lines: ['Después de la carga: salto en cortante, momento decreciente.'],
    },
    {
      title: '6. Momento máximo (bajo la carga)',
      latex: 'M_{max} = \\frac{Pab}{L} \\text{ en } x = a',
      lines: [`M_max = P·a·b / L en x = a`],
      results: { Mmax, xMaxM: a },
    },
  ];

  return {
    type: 'concentrated',
    L,
    P,
    a,
    b,
    RA,
    RB,
    xMaxM: a,
    Mmax,
    steps,
    V: (x) => {
      if (x < a) return RA;
      if (x > a) return RA - P;
      return RA;
    },
    M: (x) => {
      if (x <= a) return RA * x;
      return RB * (L - x);
    },
    diagramMeta: {
      kind: 'concentrated',
      a,
      V1: RA,
      V2: RA - P,
      Mmax,
      MmaxX: a,
    },
  };
}

/**
 * Superposición: varias cargas en la misma viga simplemente apoyada.
 * loads: { type: 'uniform'|'point'|'uniformPartial', ... }
 */
export function solveMixed({ L, loads }) {
  let RA = 0;
  let RB = 0;
  let HA = 0;
  const contributors = [];

  for (const load of loads) {
    if (load.type === 'uniform') {
       const sub = solveUniform({ L, q: load.q });
       RA += sub.RA;
       RB += sub.RB;
       contributors.push({ label: 'Carga uniforme en todo L', sub });
     } else if (load.type === 'concentrated') {
       const sub = solveConcentrated({ L, P: load.P, a: load.a });
       RA += sub.RA;
       RB += sub.RB;
       contributors.push({ label: 'Fuerza concentrada', sub });
     } else if (load.type === 'uniformPartial') {
       const sub = solveUniformPartial({ L, ...load });
       RA += sub.RA;
       RB += sub.RB;
       contributors.push({ label: 'Carga uniforme parcial', sub });
     } else if (load.type === 'triangular') {
       const sub = solveTriangularIncreasing({ L, qMax: load.qMax });
       RA += sub.RA;
       RB += sub.RB;
       contributors.push({ label: 'Carga triangular', sub });
     } else if (load.type === 'couple') {
       const sub = solveCoupleSimplySupported({ L, M0: load.M0, a: load.a });
       RA += sub.RA;
       RB += sub.RB;
       contributors.push({ label: 'Par M₀', sub });
     } else if (load.type === 'inclined') {
       const sub = solveInclined({ L, P: load.P, a: load.a, angleDeg: load.angleDeg });
      HA += sub.HA ?? sub.Px ?? 0;
      contributors.push({ label: 'P inclinada', sub });
    }
  }

  const V = (x) => contributors.reduce((s, c) => s + c.sub.V(x), 0);
  const M = (x) => contributors.reduce((s, c) => s + c.sub.M(x), 0);

  const { Mmax, xMaxM } = findMmaxFromM(M, L, loads, V);

  const steps = [
    {
      title: '1. Principio de superposición',
      lines: [
        'Viga simplemente apoyada con varias cargas.',
        'Se calcula cada caso por separado y se suman reacciones, V y M.',
      ],
    },
    {
      title: '2. Reacciones totales',
      lines: [
        `R_A total = ${contributors.map((_, i) => `R_A${i + 1}`).join(' + ') || '0'}`,
        `R_B total = ${contributors.map((_, i) => `R_B${i + 1}`).join(' + ') || '0'}`,
        `R_A = ${RA}`,
        `R_B = ${RB}`,
      ],
      results: { RA, RB },
    },
    ...contributors.map((c, i) => ({
      title: `3.${i + 1} Contribución: ${c.label}`,
      lines: [
        `R_A${i + 1} = ${c.sub.RA}`,
        `R_B${i + 1} = ${c.sub.RB}`,
      ],
    })),
    {
      title: '4. Resultado combinado',
      lines: [
        'V(x) y M(x) son la suma de cada contribución en la misma abscisa x.',
        `M_max ≈ ${Mmax} en x ≈ ${xMaxM} (barrido numérico)`,
      ],
      results: { Mmax, xMaxM },
    },
  ];

  return {
    type: 'mixed',
    L,
    RA,
    RB,
    HA,
    xMaxM,
    Mmax,
    steps,
    contributors,
    V,
    M,
    supportType: 'simply',
    diagramMeta: { kind: 'mixed', contributors, L },
  };
}

function symbol() {
  return '·';
}

function fmtExpr(label, val) {
  return `${label} → ${val}`;
}

function fmtFrac(num, den) {
  return `(${num})/${den}`;
}

export function evaluateAt(solution, x, L) {
  const clamped = Math.max(0, Math.min(L, x));
  return {
    x: clamped,
    V: solution.V(clamped),
    M: solution.M(clamped),
  };
}

export function sampleDiagram(solution, L, n = 120) {
  const xs = [];
  const Vs = [];
  const Ms = [];
  for (let i = 0; i <= n; i++) {
    const x = (L * i) / n;
    xs.push(x);
    Vs.push(solution.V(x));
    Ms.push(solution.M(x));
  }
  return { xs, Vs, Ms };
}

/** q lineal 0 en A hasta qMax en B (viga apoyada) */
export function solveTriangularIncreasing({ L, qMax }) {
  const W = (qMax * L) / 2;
  const xR = (2 * L) / 3;
  const RA = (W * (L - xR)) / L;
  const RB = (W * xR) / L;

  const qAt = (x) => (qMax * x) / L;
  const V = (x) => {
    let integral = 0;
    const steps = 80;
    const dx = x / steps;
    for (let i = 1; i <= steps; i++) integral += qAt((i * x) / steps) * dx;
    return RA - integral;
  };
  const M = (x) => {
    let m = 0;
    const steps = 100;
    const dx = x / steps;
    for (let i = 1; i <= steps; i++) {
      const xi = (i * x) / steps;
      m += V(xi) * dx;
    }
    return m;
  };

  let Mmax = -Infinity;
  let xMaxM = 0;
  for (let i = 0; i <= 200; i++) {
    const x = (L * i) / 200;
    const m = M(x);
    if (m > Mmax) {
      Mmax = m;
      xMaxM = x;
    }
  }

  return {
    type: 'triangular',
    L,
    RA,
    RB,
    xMaxM,
    Mmax,
    V,
    M,
    supportType: 'simply',
    steps: [
      {
        title: 'Datos',
        lines: ['Carga triangular: intensidad 0 en A, q_max en B.'],
        math: renderMath(eq('W', frac('q<sub>max</sub> · L', '2'))),
      },
      {
        title: 'Centroide de la resultante',
        math: renderMath(
          eq('x̄', frac('2L', '3')) + '<p class="math-note">medido desde el apoyo A</p>'
        ),
      },
      {
        title: 'Reacciones (equilibrio)',
        math:
          renderMath(eq('R_A', frac('W (L − x̄)', 'L'))) +
          renderMath(eq('R_B', frac('W · x̄', 'L'))),
      },
    ],
    diagramMeta: { kind: 'triangular' },
  };
}

/** P inclinada: ángulo α desde la horizontal (grados) o componentes */
export function solveInclined({ L, P, a, angleDeg }) {
  const ar = (angleDeg * Math.PI) / 180;
  const Py = P * Math.sin(ar);
  const Px = P * Math.cos(ar);
  const sub = solveConcentrated({ L, P: Py, a });
  return {
    ...sub,
    type: 'inclined',
    P,
    Py,
    Px,
    angleDeg,
    HA: Px,
    steps: [
      {
        title: 'Descomposición de P',
        math:
          renderMath(eq('P_y', 'P sen α')) +
          renderMath(eq('P_x', 'P cos α')) +
          `<p class="math-note">α = ${angleDeg}° desde la horizontal</p>`,
      },
      {
        title: 'Equilibrio vertical (usa P_y)',
        math: renderMath(eq('R_B', frac('P_y · a', 'L')) + eq('R_A', frac('P_y (L − a)', 'L'))),
      },
      {
        title: 'Equilibrio horizontal',
        math: renderMath(eq('H_A', 'P_x')),
        lines: ['En A (pasador) aparece reacción horizontal H_A.'],
      },
    ],
    diagramMeta: { kind: 'concentrated', a, inclined: true },
  };
}

/** Voladizo empotrado en A, carga uniforme en todo L */
export function solveCantileverUniform({ L, q }) {
  const RA = q * L;
  const MA = (q * L * L) / 2;
  const V = (x) => RA - q * x;
  const M = (x) => RA * x - (q * x * x) / 2;
  return {
    type: 'cantileverUniform',
    L,
    RA,
    RB: 0,
    MA,
    HA: 0,
    xMaxM: 0,
    Mmax: MA,
    V,
    M,
    supportType: 'fixed',
    steps: [
      { title: 'Voladizo — q uniforme', lines: ['Empotrada en A, libre en B.'] },
      { title: 'Reacciones en A', lines: ['R_A = qL', 'M_A = qL²/2'] },
    ],
    diagramMeta: { kind: 'cantileverUniform' },
  };
}

/**
 * Voladizo empotrado en A: carga triangular 0 en A → q_max en B (Gere, carga lineal).
 */
export function solveCantileverTriangular({ L, qMax }) {
  const W = (qMax * L) / 2;
  const RA = W;
  const MA = (W * (2 * L)) / 3;
  const qAt = (x) => (qMax * x) / L;
  const V = (x) => {
    let integral = 0;
    const steps = 80;
    const dx = x / steps;
    for (let i = 1; i <= steps; i++) integral += qAt((i * x) / steps) * dx;
    return RA - integral;
  };
  const M = (x) => {
    let m = 0;
    const steps = 100;
    const dx = x / steps;
    for (let i = 1; i <= steps; i++) {
      const xi = (i * x) / steps;
      m += V(xi) * dx;
    }
    return m;
  };
  const { Mmax, xMaxM } = findMmaxFromM(M, L, [{ type: 'triangular', qMax }], V);
  return {
    type: 'cantileverTriangular',
    L,
    RA,
    RB: 0,
    MA,
    HA: 0,
    xMaxM,
    Mmax,
    V,
    M,
    supportType: 'fixed',
    steps: [
      {
        title: 'Voladizo — carga triangular',
        lines: ['Intensidad 0 en A, q_max en el extremo libre B.', `R_A = q_max·L/2`, `M_A = q_max·L²/3`],
      },
    ],
    diagramMeta: { kind: 'cantileverTriangular' },
  };
}

/** Superposición en voladizo (empotramiento en A). */
export function solveCantileverMixed({ L, loads }) {
  let RA = 0;
  let MA = 0;
  const contributors = [];

  for (const load of loads) {
    let sub;
    if (load.type === 'uniform') sub = solveCantileverUniform({ L, q: loadQ(load) });
    else if (load.type === 'concentrated') sub = solveCantileverPoint({ L, P: loadP(load), a: load.a });
    else if (load.type === 'triangular') sub = solveCantileverTriangular({ L, qMax: loadQ(load) });
    else if (load.type === 'uniformPartial') {
      sub = solveCantileverUniformPartial({ L, ...load });
    } else if (load.type === 'couple') {
      sub = solveCantileverCouple({ L, M0: load.M0, a: load.a });
    } else if (load.type === 'inclined') {
      const ar = (load.angleDeg * Math.PI) / 180;
      sub = solveCantileverPoint({ L, P: load.P * Math.sin(ar), a: load.a });
    } else continue;
    RA += sub.RA;
    MA += sub.MA;
    contributors.push({ label: load.type, sub });
  }

  const V = (x) => contributors.reduce((s, c) => s + c.sub.V(x), 0);
  const M = (x) => contributors.reduce((s, c) => s + c.sub.M(x), 0);
  const { Mmax, xMaxM } = findMmaxFromM(M, L, loads, V);

  return {
    type: 'mixed',
    L,
    RA,
    RB: 0,
    MA,
    HA: 0,
    xMaxM,
    Mmax,
    V,
    M,
    supportType: 'fixed',
    contributors,
    steps: buildCantileverEquilibriumSteps({ loads, L, RA, MA }),
    diagramMeta: { kind: 'mixed' },
  };
}

/** q parcial en voladizo (desde a1 hasta a2) */
export function solveCantileverUniformPartial({ L, q, a1, a2, direction, sign }) {
  const mag = q ?? 0;
  const s = sign === -1 || direction === 'up' ? -1 : 1;
  const qw = mag * s;
  const len = a2 - a1;
  const W = qw * len;
  const xc = a1 + len / 2;
  const RA = W;
  const MA = W * xc;
  const V = (x) => {
    let v = RA;
    if (x > a1) v -= qw * (Math.min(x, a2) - a1);
    return v;
  };
  const M = (x) => {
    let m = RA * x;
    if (x > a1) m -= momentPartialUniform(qw, a1, a2, x);
    return m;
  };
  return {
    type: 'uniformPartial',
    L,
    RA,
    RB: 0,
    MA,
    HA: 0,
    V,
    M,
    supportType: 'fixed',
    diagramMeta: { kind: 'uniformPartial', a1, a2 },
  };
}

/** Voladizo: par M₀ en x = a (V = 0; salto de M en a) */
export function solveCantileverCouple({ L, M0, a }) {
  const V = () => 0;
  const M = (x) => (x > a ? M0 : 0);
  const MA = a <= 1e-9 ? M0 : 0;
  let Mmax = M0;
  let xMaxM = Math.max(a, 0);
  for (let i = 0; i <= 200; i++) {
    const x = (L * i) / 200;
    const m = M(x);
    if (Math.abs(m) > Math.abs(Mmax)) {
      Mmax = m;
      xMaxM = x;
    }
  }
  return {
    type: 'couple',
    L,
    RA: 0,
    RB: 0,
    MA,
    HA: 0,
    xMaxM,
    Mmax,
    V,
    M,
    supportType: 'fixed',
    steps: [{ title: 'Voladizo — par M₀', lines: ['V = 0 en toda la viga.', `Salto de M en x = ${a}`] }],
    diagramMeta: { kind: 'couple', a },
  };
}

/** Voladizo: P vertical en x = a (desde A) */
export function solveCantileverPoint({ L, P, a }) {
  const RA = P;
  const MA = P * a;
  const V = (x) => (x < a ? RA : RA - P);
  const M = (x) => {
    if (x <= a) return RA * x;
    return RA * x - P * (x - a);
  };
  let Mmax = MA;
  let xMaxM = 0;
  for (let i = 0; i <= 200; i++) {
    const x = (L * i) / 200;
    const m = M(x);
    if (Math.abs(m) > Math.abs(Mmax)) {
      Mmax = m;
      xMaxM = x;
    }
  }
  return {
    type: 'cantileverPoint',
    L,
    RA,
    MA,
    RB: 0,
    xMaxM,
    Mmax,
    V,
    M,
    supportType: 'fixed',
    steps: [
      { title: 'Voladizo — P en a', lines: ['R_A = P', 'M_A = P·a'] },
    ],
    diagramMeta: { kind: 'cantileverPoint', a },
  };
}

/** Momento concentrado M0 en x = a (viga apoyada); sentido horario positivo en convención del par */
export function solveCoupleSimplySupported({ L, M0, a }) {
  const RA = -M0 / L;
  const RB = M0 / L;
  const V = () => RA;
  const M = (x) => {
    let m = RA * x;
    if (x > a) m -= M0;
    return m;
  };
  const Mleft = RA * a;
  const Mright = RA * a - M0;
  return {
    type: 'couple',
    L,
    RA,
    RB,
    xMaxM: a,
    Mmax: Math.max(Math.abs(Mleft), Math.abs(Mright)),
    V,
    M,
    supportType: 'simply',
    coupleAt: a,
    M0,
    steps: [
      { title: 'Par M0 en a', lines: ['V constante; M con rampa y salto en el par.'] },
    ],
    diagramMeta: { kind: 'couple', a, M0 },
  };
}
