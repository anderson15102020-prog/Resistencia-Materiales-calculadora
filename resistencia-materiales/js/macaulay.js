/**
 * Funciones de Macaulay / singularidad (Gere & Goodno).
 * ⟨x − a⟩ⁿ = 0 si x < a; (x − a)ⁿ si x ≥ a.
 */

function signedQ(ld) {
  const mag = ld.q ?? ld.qMax ?? 0;
  return mag * (ld.sign === -1 || ld.direction === 'up' ? -1 : 1);
}

function signedP(ld) {
  const mag = Math.abs(ld.P ?? 0);
  return mag * (ld.sign === -1 || ld.direction === 'up' ? -1 : 1);
}

export function macaulay(x, a, n) {
  if (x < a - 1e-12) return 0;
  if (n === 0) return 1;
  if (n < 0) return 0;
  const d = x - a;
  return d <= 0 ? 0 : d ** n;
}

/** Cortante V(x) por cargas (sin reacciones). Convención: V = −P, −∫q. */
export function shearFromLoads(x, loads, L) {
  let V = 0;
  for (const ld of loads) {
    if (ld.type === 'concentrated') {
      const P = signedP(ld);
      V -= P * macaulay(x, ld.a, 0);
    } else if (ld.type === 'inclined') {
      const ar = (ld.angleDeg * Math.PI) / 180;
      const Py = ld.Py ?? ld.P * Math.sin(ar);
      V -= Py * macaulay(x, ld.a, 0);
    } else if (ld.type === 'uniform') {
      const q = signedQ(ld);
      const a1 = ld.a1 ?? 0;
      const a2 = ld.a2 ?? L;
      V -= q * macaulay(x, a1, 1);
      V += q * macaulay(x, a2, 1);
    } else if (ld.type === 'uniformPartial') {
      const q = signedQ(ld);
      const a1 = ld.a1 ?? 0;
      const a2 = ld.a2 ?? L;
      V -= q * macaulay(x, a1, 1);
      V += q * macaulay(x, a2, 1);
    } else if (ld.type === 'triangular') {
      const qMax = signedQ(ld);
      // Usar rango [a1, a2] si está especificado, sino asumir [0, L]
      const a1 = ld.a1 ?? 0;
      const a2 = ld.a2 ?? L;
      const span = a2 - a1;
      if (span <= 0) continue;
      const k = qMax / span;
      V -= k * macaulay(x, a1, 2) / 2;
      V += k * macaulay(x, a2, 2) / 2;
    } else if (ld.type === 'couple') {
      /* par no altera V */
    }
  }
  return V;
}

/** Momento M(x) por cargas (sin reacciones). M₀ y V₀ en x=0. */
export function momentFromLoads(x, loads, L, M0 = 0, V0 = 0) {
  let M = M0 + V0 * x;
  for (const ld of loads) {
    if (ld.type === 'concentrated') {
      const P = signedP(ld);
      M -= P * macaulay(x, ld.a, 1);
    } else if (ld.type === 'inclined') {
      const ar = (ld.angleDeg * Math.PI) / 180;
      const Py = ld.Py ?? ld.P * Math.sin(ar);
      M -= Py * macaulay(x, ld.a, 1);
    } else if (ld.type === 'uniform') {
      const q = signedQ(ld);
      const a1 = ld.a1 ?? 0;
      const a2 = ld.a2 ?? L;
      M -= (q / 2) * macaulay(x, a1, 2);
      M += (q / 2) * macaulay(x, a2, 2);
    } else if (ld.type === 'uniformPartial') {
      const q = signedQ(ld);
      const a1 = ld.a1 ?? 0;
      const a2 = ld.a2 ?? L;
      M -= (q / 2) * macaulay(x, a1, 2);
      M += (q / 2) * macaulay(x, a2, 2);
    } else if (ld.type === 'triangular') {
      const qMax = signedQ(ld);
      // Usar rango [a1, a2] si está especificado, sino asumir [0, L]
      const a1 = ld.a1 ?? 0;
      const a2 = ld.a2 ?? L;
      const span = a2 - a1;
      if (span <= 0) continue;
      const k = qMax / span;
      M -= (k / 6) * macaulay(x, a1, 3);
      M += (k / 6) * macaulay(x, a2, 3);
    } else if (ld.type === 'couple' && x > ld.a) {
      M -= ld.M0;
    }
  }
  return M;
}

/** Reacciones verticales en posiciones xR con magnitudes Ry. */
export function shearFromReactions(x, reactions) {
  let V = 0;
  for (const r of reactions) {
    if (r.Ry != null) V += r.Ry * macaulay(x, r.at, 0);
  }
  return V;
}

export function momentFromReactions(x, reactions) {
  let M = 0;
  for (const r of reactions) {
    if (r.Ry != null) M += r.Ry * macaulay(x, r.at, 1);
    if (r.M != null && r.at <= 1e-9) M += r.M;
  }
  return M;
}

export function buildVMFunctions({ L, loads, reactions, M0 = 0, V0 = 0 }) {
  const V = (x) =>
    shearFromReactions(x, reactions) + shearFromLoads(x, loads, L) + (V0 || 0);
  const M = (x) =>
    momentFromReactions(x, reactions) + momentFromLoads(x, loads, L, M0, V0);
  return { V, M };
}

/** M(x) solo por cargas (para compatibilidad). */
export function momentLoadsOnly(x, loads, L) {
  return momentFromLoads(x, loads, L, 0, 0);
}

/** M(x) por reacción unitaria R_j=1 en x_j. */
export function momentUnitReaction(x, xR) {
  return macaulay(x, xR, 1);
}

/**
 * Deflexión en s por integración de Mohr en viga apoyada [0,L]:
 * δ(s) = ∫₀ᴸ M(x)·m_s(x) / (EI) dx
 * m_s = momento por carga unitaria vertical en s (viga simplemente apoyada).
 */
export function mohrDeflection(L, EI, s, Mfunc, n = 320) {
  if (EI <= 0) return NaN;
  const mAt = (x, pt) => {
    if (x <= pt) return ((L - pt) * x) / L;
    return (pt * (L - x)) / L;
  };
  const dx = L / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const x = i * dx;
    const w = i === 0 || i === n ? 0.5 : 1;
    sum += w * Mfunc(x) * mAt(x, s) * dx;
  }
  return sum / EI;
}

/** Genera puntos para diagramas V y M. */
export function sampleMacaulayDiagram({ L, loads, reactions, M0, V0, n = 500 }) {
  const { V, M } = buildVMFunctions({ L, loads, reactions, M0, V0 });
  const xs = [];
  const Vs = [];
  const Ms = [];
  for (let i = 0; i <= n; i++) {
    const x = (L * i) / n;
    xs.push(x);
    Vs.push(V(x));
    Ms.push(M(x));
  }
  return { xs, Vs, Ms, V, M };
}
