/**
 * Apoyos a distancia arbitraria en la viga (2D, cargas verticales + momento).
 */

import { buildVMFunctions } from './macaulay.js';
export const SUPPORT_TYPES = {
  pin: { id: 'pin', label: 'Fijo — pasador (R_V, R_H)', hasRx: true, hasRy: true, hasM: false },
  roller: { id: 'roller', label: 'Móvil — rodillo (R_V)', hasRx: false, hasRy: true, hasM: false },
  fixed: { id: 'fixed', label: 'Empotrado (R_V, R_H, M)', hasRx: true, hasRy: true, hasM: true },
};

/** q con signo: + = hacia abajo, − = hacia arriba */
export function loadQ(ld) {
  const mag = ld.q ?? ld.qMax ?? 0;
  const s = ld.sign === -1 || ld.direction === 'up' ? -1 : 1;
  return mag * s;
}

/** P vertical: + abajo, − arriba */
export function loadP(ld) {
  const mag = Math.abs(ld.P ?? 0);
  const s = ld.sign === -1 || ld.direction === 'up' ? -1 : 1;
  return mag * s;
}

/**
 * Momento de q parcial [a1,a2] respecto al corte x (convención Gere: restar en M acumulado).
 * x ≤ a1 → 0; a1 < x ≤ a2 → q(x−a1)²/2; x > a2 → W·(x − x̄).
 */
export function momentPartialUniform(q, a1, a2, x) {
  if (x <= a1) return 0;
  const len = a2 - a1;
  if (len <= 0) return 0;
  if (x <= a2) {
    const d = x - a1;
    return (q * d * d) / 2;
  }
  return q * len * (x - a1 - len / 2);
}

/** Triangular 0 en a1 → qMax en a2; momento a la izquierda del corte x. */
export function momentTriangularIncreasing(qMax, a1, a2, x) {
  const span = a2 - a1;
  if (span <= 0 || x <= a1) return 0;
  if (x <= a2) {
    const d = x - a1;
    return (qMax * d * d * d) / (6 * span);
  }
  const W = (qMax * span) / 2;
  const xc = a1 + (2 * span) / 3;
  return W * (x - xc);
}

/** q uniforme en [0, Lbeam]; momento a la izquierda del corte x. */
export function momentFullUniform(q, Lbeam, x) {
  if (x <= 0) return 0;
  if (x <= Lbeam) return (q * x * x) / 2;
  return q * Lbeam * (x - Lbeam / 2);
}

function momentDistributedRight(q, a1, a2, x0) {
  const start = Math.max(a1, x0);
  if (a2 <= start) return 0;
  const len = a2 - start;
  const xc = start + len / 2;
  return q * len * (xc - x0);
}

function momentDistributedLeft(q, a1, a2, x0) {
  if (a1 >= x0) return 0;
  const end = Math.min(a2, x0);
  const len = end - a1;
  if (len <= 0) return 0;
  const xc = a1 + len / 2;
  return q * len * (x0 - xc);
}

/** Triangular lineal 0 en a1 → qMax en a2 */
function momentTriangularRight(qMax, a1, a2, x0) {
  const span = a2 - a1;
  if (span <= 1e-12) return 0;
  const start = Math.max(a1, x0);
  if (a2 <= start) return 0;
  const k = qMax / span;
  const n = 64;
  const dx = (a2 - start) / n;
  let M = 0;
  for (let i = 0; i < n; i++) {
    const x = start + (i + 0.5) * dx;
    M += k * (x - a1) * (x - x0) * dx;
  }
  return M;
}

function momentTriangularLeft(qMax, a1, a2, x0) {
  const span = a2 - a1;
  if (span <= 1e-12) return 0;
  const end = Math.min(a2, x0);
  if (end <= a1) return 0;
  const k = qMax / span;
  const n = 64;
  const dx = (end - a1) / n;
  let M = 0;
  for (let i = 0; i < n; i++) {
    const x = a1 + (i + 0.5) * dx;
    M += k * (x - a1) * (x0 - x) * dx;
  }
  return M;
}

/** Momento de cargas a la derecha de x0 (para equilibrio en apoyo izquierdo). */
export function loadMomentAbout(x0, loads, L) {
  let M0 = 0;
  for (const ld of loads) {
    if (ld.type === 'concentrated' || ld.type === 'inclined') {
      const Py = ld.type === 'concentrated' ? loadP(ld) : (ld.Py ?? ld.P);
      const a = ld.a;
      if (a > x0) M0 += Py * (a - x0);
    } else if (ld.type === 'uniform') {
      M0 += momentDistributedRight(loadQ(ld), 0, L, x0);
    } else if (ld.type === 'uniformPartial') {
      const q = loadQ(ld);
      const { a1, a2 } = ld;
      if (a2 <= x0) {
        /* nada a la derecha del apoyo */
      } else {
        const start = Math.max(a1, x0);
        const len = a2 - start;
        if (len > 0) {
          const xc = start + len / 2;
          M0 += q * len * (xc - x0);
        }
      }
    } else if (ld.type === 'triangular') {
      M0 += momentTriangularRight(loadQ(ld), 0, L, x0);
    } else if (ld.type === 'couple') {
      if (ld.a > x0) M0 += ld.M0;
    }
  }
  return M0;
}

/** Momento de cargas a la izquierda de x0 (para equilibrio en apoyo derecho). */
export function loadMomentAboutLeft(x0, loads, L) {
  let M0 = 0;
  for (const ld of loads) {
    if (ld.type === 'concentrated' || ld.type === 'inclined') {
      const Py = ld.type === 'concentrated' ? loadP(ld) : (ld.Py ?? ld.P);
      const a = ld.a;
      if (a < x0) M0 += Py * (x0 - a);
    } else if (ld.type === 'uniform') {
      M0 += momentDistributedLeft(loadQ(ld), 0, L, x0);
    } else if (ld.type === 'uniformPartial') {
      const q = loadQ(ld);
      const { a1, a2 } = ld;
      if (a1 >= x0) {
        /* nada a la izquierda del apoyo */
      } else {
        const end = Math.min(a2, x0);
        const len = end - a1;
        if (len > 0) {
          const xc = a1 + len / 2;
          M0 += q * len * (x0 - xc);
        }
      }
    } else if (ld.type === 'triangular') {
      M0 += momentTriangularLeft(loadQ(ld), 0, L, x0);
    } else if (ld.type === 'couple') {
      if (ld.a < x0) M0 -= ld.M0;
    }
  }
  return M0;
}

export function totalVerticalLoad(loads) {
  let W = 0;
  for (const ld of loads) {
    if (ld.type === 'concentrated') W += loadP(ld);
    else if (ld.type === 'inclined') W += ld.Py ?? ld.P * Math.sin((ld.angleDeg * Math.PI) / 180);
    else if (ld.type === 'uniform') W += loadQ(ld) * (ld.span ?? ld.Lref);
    else if (ld.type === 'uniformPartial') W += loadQ(ld) * (ld.a2 - ld.a1);
    else if (ld.type === 'triangular') W += (loadQ({ qMax: ld.qMax, sign: ld.sign }) * (ld.span ?? ld.Lref)) / 2;
  }
  return W;
}

export function totalHorizontalLoad(loads) {
  let H = 0;
  for (const ld of loads) {
    if (ld.type === 'inclined') {
      const ar = (ld.angleDeg * Math.PI) / 180;
      H += ld.P * Math.cos(ar);
    }
  }
  return H;
}

/**
 * Dos apoyos verticales en x1 < x2 (pasador + rodillo típico).
 * type1/type2: pin | roller | fixed
 * 
 * CORRECCIÓN: Si una carga 'uniform' (sin rango) se proporciona,
 * se interpreta como uniforme en TODO el vano [x1, x2], no en [0, L].
 */
export function solveTwoSupports({ L, x1, x2, type1, type2, loads }) {
  if (x2 <= x1) throw new Error('El segundo apoyo debe estar a la derecha del primero.');
  const span = x2 - x1;
  
  // CORRECCIÓN: Normalizar cargas uniformes simples a parciales con rango [x1, x2]
  const normalizedLoads = loads.map((ld) => {
    if (ld.type === 'uniform' && ld.a1 == null && ld.a2 == null) {
      // Carga uniforme simple → convertir a parcial en el rango de la viga
      return { ...ld, type: 'uniformPartial', a1: x1, a2: x2 };
    }
    if (ld.type === 'triangular' && ld.a1 == null && ld.a2 == null) {
      // Carga triangular simple → convertir a parcial en el rango
      return { ...ld, a1: x1, a2: x2 };
    }
    return ld;
  });

  if (typeof window !== 'undefined') {
    console.log('%c[DEBUG solveTwoSupports loads]', 'color:purple; font-weight:bold', {
      rawLoads: loads,
      normalizedLoads,
      x1,
      x2,
      L,
    });
  }

  const W = totalVerticalLoad(normalizedLoads.map((ld) => ({ ...ld, Lref: L, span: L })));
  const Mabout1 = loadMomentAbout(x1, normalizedLoads, L);

  const reactions = [];

  if (type1 === 'fixed' && type2 === 'roller') {
    const RB = Mabout1 / span;
    const RA = W - RB;
    const MA = -loadMomentAbout(0, normalizedLoads, L) + RA * x1 + RB * (x2 - x1);
    reactions.push({ at: x1, type: type1, Ry: RA, Rx: totalHorizontalLoad(normalizedLoads), M: type1 === 'fixed' ? -Mabout1 + RA * x1 : 0 });
    reactions.push({ at: x2, type: type2, Ry: RB, Rx: 0, M: 0 });
    return buildSolution({ L, x1, x2, reactions, loads: normalizedLoads, RA, RB: RB, HA: totalHorizontalLoad(normalizedLoads), MA: reactions[0].M });
  }

  if (type1 === 'pin' && (type2 === 'roller' || type2 === 'pin')) {
    const R2 = Mabout1 / span;
    const R1 = W - R2;
    const HA = totalHorizontalLoad(normalizedLoads);
    reactions.push({ at: x1, type: type1, Ry: R1, Rx: HA, M: 0 });
    reactions.push({ at: x2, type: type2, Ry: R2, Rx: 0, M: 0 });
    // DEBUG
    if (typeof window !== 'undefined') {
      console.log('%c[DEBUG solveTwoSupports]', 'color:blue; font-weight:bold', {
        L, x1, x2, span, 'loads.count': normalizedLoads.length,
        'total.load.W': W, Mabout1, R1, R2,
        'R1+R2': R1 + R2, 'verify': `${Math.abs((R1+R2) - W) < 1e-6 ? '✓' : '✗'}`,
      });
    }
    return buildSolution({ L, x1, x2, reactions, loads: normalizedLoads, RA: R1, RB: R2, HA, MA: 0 });
  }

  if (type1 === 'roller' && type2 === 'pin') {
    const Mabout2 = loadMomentAboutLeft(x2, normalizedLoads, L);
    const R1 = Mabout2 / span;
    const R2 = W - R1;
    const HA = totalHorizontalLoad(normalizedLoads);
    reactions.push({ at: x1, type: type1, Ry: R1, Rx: 0, M: 0 });
    reactions.push({ at: x2, type: type2, Ry: R2, Rx: HA, M: 0 });
    return buildSolution({ L, x1, x2, reactions, loads: normalizedLoads, RA: R1, RB: R2, HA, MA: 0 });
  }

  if (type1 === 'fixed' && type2 === 'fixed') {
    throw new Error('Dos empotramientos: viga hiperestática (no implementado).');
  }

  throw new Error('Combinación de apoyos no soportada aún. Usa pasador + rodillo.');
}

function verticalBefore(x, loads, L) {
  let w = 0;
  for (const ld of loads) {
    if (ld.type === 'concentrated' || ld.type === 'inclined') {
      const Py = ld.type === 'concentrated' ? loadP(ld) : (ld.Py ?? ld.P);
      if (ld.a < x) w += Py;
    } else if (ld.type === 'uniform') w += loadQ(ld) * x;
    else if (ld.type === 'uniformPartial' && x > ld.a1) {
      w += loadQ(ld) * (Math.min(x, ld.a2) - ld.a1);
    } else if (ld.type === 'triangular') {
      const len = Math.min(x, L);
      w += (loadQ({ qMax: ld.qMax, sign: ld.sign }) * len * len) / (2 * L);
    }
  }
  return w;
}

function buildSolution({ L, x1, x2, reactions, loads, RA, RB, HA, MA }) {
  const M0 = MA && x1 <= 1e-9 ? MA : 0;
  const { V, M } = buildVMFunctions({ L, loads, reactions, M0, V0: 0 });
  const { Mmax, xMaxM } = findMmax(M, L, loads, V);

  return {
    type: 'customSupports',
    L,
    RA,
    RB,
    HA: HA ?? 0,
    MA: MA ?? 0,
    reactions,
    supportType: 'custom',
    x1,
    x2,
    V,
    M,
    Mmax,
    xMaxM,
    steps: [{ title: 'Reacciones en apoyos', lines: reactions.map((r) => `En x=${r.at}: R_y=${r.Ry}`) }],
    diagramMeta: { kind: 'customSupports' },
  };
}

/** Ceros de V(x) por bisección (donde suele estar M_max en vigas apoyadas). */
export function findVzeroCrossings(V, L, n = 500) {
  const roots = [];
  const eps = Math.max(L * 1e-9, 1e-9);
  for (let i = 0; i < n; i++) {
    const x0 = (L * i) / n;
    const x1 = (L * (i + 1)) / n;
    const v0 = V(x0 + eps);
    const v1 = V(x1 - eps);
    if (!Number.isFinite(v0) || !Number.isFinite(v1)) continue;
    if (Math.abs(v0) < 1e-9) roots.push(x0 + eps);
    if (v0 * v1 > 0) continue;
    let lo = x0;
    let hi = x1;
    for (let k = 0; k < 50; k++) {
      const mid = (lo + hi) / 2;
      const vm = V(mid);
      if (!Number.isFinite(vm)) break;
      if (Math.abs(vm) < 1e-9) {
        roots.push(mid);
        break;
      }
      if (vm * v0 <= 0) hi = mid;
      else lo = mid;
    }
    roots.push((lo + hi) / 2);
  }
  return roots;
}

export function findMmax(M, L, loads, V) {
  let Mmax = NaN;
  let xMaxM = 0;
  const tryX = (x) => {
    const xi = Math.max(0, Math.min(L, x));
    const m = M(xi);
    if (!Number.isFinite(m)) return;
    if (!Number.isFinite(Mmax) || Math.abs(m) > Math.abs(Mmax)) {
      Mmax = m;
      xMaxM = xi;
    }
  };
  for (let i = 0; i <= 1200; i++) tryX((L * i) / 1200);
  if (typeof V === 'function') {
    for (const xr of findVzeroCrossings(V, L)) tryX(xr);
  }
  for (const ld of loads || []) {
    if (ld.a != null) {
      tryX(ld.a);
      const d = Math.max(L * 1e-6, 1e-6);
      tryX(ld.a - d);
      tryX(ld.a + d);
    }
    if (ld.a1 != null) {
      tryX(ld.a1);
      tryX(ld.a2);
    }
  }
  tryX(0);
  tryX(L);
  return { Mmax: Number.isFinite(Mmax) ? Math.abs(Mmax) : NaN, xMaxM };
}

/** Superposición: una solución por carga + suma (Gere, efectos independientes). */
export function solveTwoSupportsSuperposed({ L, x1, x2, type1, type2, loads }) {
  const combined = solveTwoSupports({ L, x1, x2, type1, type2, loads });
  const contributors = loads.map((ld, i) => {
    const sub = solveTwoSupports({ L, x1, x2, type1, type2, loads: [ld] });
    return {
      label: `Carga ${i + 1}`,
      sub,
      load: ld,
    };
  });
  return { ...combined, contributors };
}
