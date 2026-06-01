/**
 * Concordancia L ↔ cargas parciales (x₁, ℓ, x₂ fin).
 * Campo «ℓ o x₂»:
 *   - valor > x₁  → posición final x₂ (desde A), ℓ = x₂ − x₁
 *   - valor ≤ x₁  → longitud ℓ del tramo, fin = x₁ + ℓ
 * Regla: L es la mayor distancia; todo x₁, x₂, apoyos ≤ L.
 */

export function lengthTol(L) {
  return Math.max((Number.isFinite(L) ? L : 1) * 1e-6, 1e-6);
}

/**
 * @param {(n: number) => string} [fmtLen]
 */
export function resolvePartialSpan(a1, rawSecond, L, { allowInferEnd = true, fmtLen = (n) => String(n) } = {}) {
  const tol = lengthTol(L);
  if (!Number.isFinite(a1) || a1 < -tol) {
    return { ok: false, reason: 'x₁ inválido o negativo (debe ser ≥ 0).' };
  }
  a1 = Math.max(0, a1);

  if (!Number.isFinite(rawSecond)) {
    if (allowInferEnd && Number.isFinite(L) && L > a1 + tol) {
      const ell = L - a1;
      return {
        ok: true,
        a1,
        a2: L,
        ell,
        mode: 'inferred-end',
        inferred: `ℓ = L − x₁ = ${fmtLen(ell)} (hasta C)`,
      };
    }
    return { ok: false, reason: 'falta ℓ o x₂ (fin del tramo).' };
  }

  if (rawSecond <= tol) {
    return { ok: false, reason: 'ℓ o x₂ debe ser mayor que cero.' };
  }

  let a2;
  let ell;
  let mode;

  if (rawSecond > a1 + tol) {
    a2 = rawSecond;
    ell = a2 - a1;
    mode = 'end';
  } else {
    ell = rawSecond;
    a2 = a1 + ell;
    mode = 'length';
  }

  if (ell <= tol) {
    return { ok: false, reason: 'ℓ = x₂ − x₁ debe ser mayor que cero (revisa x₁ y el segundo campo).' };
  }

  if (Number.isFinite(L)) {
    if (a1 > L + tol) {
      return {
        ok: false,
        reason: `x₁ = ${fmtLen(a1)} > L = ${fmtLen(L)}. L debe ser la distancia mayor.`,
      };
    }
    if (a2 > L + tol) {
      return {
        ok: false,
        reason:
          mode === 'end'
            ? `x₂ = ${fmtLen(a2)} > L = ${fmtLen(L)}. Aumenta L o reduce x₂.`
            : `x₁ + ℓ = ${fmtLen(a2)} > L = ${fmtLen(L)}. Aumenta L o acorta ℓ/x₂.`,
      };
    }
  }

  return { ok: true, a1, a2, ell, mode };
}

/** L mínima = máximo de extremos (cargas y apoyos). */
export function suggestBeamLength({ loadEnds = [], supportXs = [] } = {}) {
  const ends = [...loadEnds, ...supportXs].filter((x) => Number.isFinite(x) && x >= 0);
  if (!ends.length) return { ok: false, reason: 'No hay posiciones para inferir L.' };
  const L = Math.max(...ends);
  return { ok: true, L, reason: 'L = valor máximo entre apoyos y fines de carga.' };
}

/** L debe ser ≥ todos los x del problema. */
export function validateLIsMaximum(L, extents, display) {
  const tol = lengthTol(L);
  const fmt = (x) => display?.showLength?.(x) ?? `${x}`;
  const issues = [];
  if (!Number.isFinite(L) || L <= 0) return issues;

  const Ls = fmt(L);
  if (extents.max > L + tol) {
    issues.push(
      `L = ${Ls} es menor que la distancia máxima del enunciado (${fmt(extents.max)}). Aumenta L.`
    );
  }

  for (const s of extents.supports || []) {
    if (s.x > L + tol) {
      issues.push(`${s.label}: x = ${fmt(s.x)} > L = ${Ls}.`);
    }
  }

  for (const p of extents.partials || []) {
    if (p.a1 > L + tol) {
      issues.push(`Carga ${p.row}: x₁ = ${fmt(p.a1)} > L = ${Ls}.`);
    }
    if (p.a2 > L + tol) {
      issues.push(`Carga ${p.row}: fin = ${fmt(p.a2)} > L = ${Ls}.`);
    }
    if (p.a2 <= p.a1 + tol) {
      issues.push(`Carga ${p.row}: fin ≤ x₁ (ℓ debe ser > 0).`);
    }
  }

  for (const p of extents.points || []) {
    if (p.a > L + tol) {
      issues.push(`Carga ${p.row}: a = ${fmt(p.a)} > L = ${Ls}.`);
    }
  }

  return issues;
}

export function checkGeometryConcordance(loads, L, display) {
  const tol = lengthTol(L);
  const issues = [];
  const Lshow = display?.showLength?.(L) ?? L;

  for (let i = 0; i < loads.length; i++) {
    const ld = loads[i];
    if (ld.type === 'uniformPartial') {
      if (ld.a1 < -tol) issues.push(`Carga ${i + 1}: x₁ < 0.`);
      if (ld.a2 <= ld.a1 + tol) issues.push(`Carga ${i + 1}: x₂ ≤ x₁ (ℓ debe ser > 0).`);
      if (ld.a2 > L + tol) {
        issues.push(`Carga ${i + 1}: fin ${display?.showLength?.(ld.a2) ?? ld.a2} > L (${Lshow}).`);
      }
    } else if (ld.a != null && (ld.a < -tol || ld.a > L + tol)) {
      issues.push(`Carga ${i + 1}: posición ${display?.showLength?.(ld.a) ?? ld.a} fuera de [0, L].`);
    }
  }

  return issues;
}
