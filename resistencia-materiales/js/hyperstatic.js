/**
 * Vigas con 3+ apoyos verticales (hiperestáticas, EI constante).
 * Compatibilidad: δ(x_j) = 0 en cada apoyo (Mohr) + equilibrio ΣF, ΣM.
 */
import {
  loadMomentAbout,
  totalVerticalLoad,
  totalHorizontalLoad,
} from './supports.js';
import { mohrDeflection, momentLoadsOnly, momentUnitReaction, buildVMFunctions } from './macaulay.js';
import { findMmax } from './supports.js';

const DEFAULT_EI = 1;

/** Resuelve Ax = b por eliminación gaussiana. */
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col];
    if (Math.abs(div) < 1e-14) throw new Error('Sistema de apoyos singular: revisa posiciones duplicadas.');
    for (let j = col; j <= n; j++) M[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let j = col; j <= n; j++) M[r][j] -= f * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

/**
 * n apoyos verticales (pin/roller) en posiciones x_j.
 * EI constante (relativo); magnitudes absolutas escalan con EI pero R no depende de EI en compatibilidad lineal.
 */
export function solveMultipleSupports({ L, supports, loads, EI = DEFAULT_EI }) {
  const sorted = [...supports].sort((a, b) => a.x - b.x);
  const n = sorted.length;
  if (n < 3) throw new Error('Usar solveTwoSupports para 2 apoyos.');

  for (const s of sorted) {
    if (s.type === 'fixed') {
      throw new Error('Varios empotramientos: combina pasador/rodillo o usa modo voladizo.');
    }
  }

  const xs = sorted.map((s) => s.x);
  const W = totalVerticalLoad(loads);
  const Mload0 = loadMomentAbout(0, loads, L);
  const HA = totalHorizontalLoad(loads);

  const wPart = xs.map((xi) => mohrDeflection(L, EI, xi, (x) => momentLoadsOnly(x, loads, L)));

  const flex = xs.map((xi) =>
    xs.map((xj) => mohrDeflection(L, EI, xi, (x) => momentUnitReaction(x, xj)))
  );

  const eqA = [];
  const eqB = [];

  eqA.push(Array(n).fill(1));
  eqB.push(W);

  eqA.push(xs);
  eqB.push(-Mload0);

  for (let i = 0; i < n - 2; i++) {
    const row = xs.map((_, j) => flex[i + 1][j]);
    eqA.push(row);
    eqB.push(-wPart[i + 1]);
  }

  const R = solveLinear(eqA, eqB);

  const reactions = sorted.map((s, i) => ({
    at: s.x,
    type: s.type,
    Ry: R[i],
    Rx: i === 0 && sorted[0].type === 'pin' ? HA : 0,
    M: 0,
  }));

  if (sorted[0].type === 'pin') reactions[0].Rx = HA;

  const RA = reactions[0].Ry;
  const RB = reactions.length > 1 ? reactions[1].Ry : 0;

  const { V, M } = buildVMFunctions({ L, loads, reactions });
  const { Mmax, xMaxM } = findMmax(M, L, loads, V);

  return {
    type: 'hyperstatic',
    L,
    RA,
    RB,
    HA,
    MA: 0,
    reactions,
    Ry: R,
    supportXs: xs,
    V,
    M,
    Mmax,
    xMaxM,
    x1: xs[0],
    x2: xs[1],
    supportType: 'custom',
    steps: [
      {
        title: 'Viga hiperestática (3+ apoyos)',
        lines: [
          `${n} apoyos: equilibrio + compatibilidad δ=0 (Mohr, EI constante).`,
          `Reacciones: ${R.map((r, i) => `R${i + 1}=${r.toFixed(2)}`).join(', ')}`,
        ],
      },
    ],
    diagramMeta: { kind: 'hyperstatic' },
  };
}
