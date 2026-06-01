/**
 * Validador de cargas: detecta voladizos y configuraciones no estándar.
 * Exportar a app.js para validar antes de calcular.
 */

export function validateLoadConfiguration({ L, x1, x2, loads }) {
  const issues = [];
  const span = x2 - x1;
  
  for (let i = 0; i < loads.length; i++) {
    const ld = loads[i];
    
    if (ld.type === 'concentrated' && ld.a != null) {
      if (ld.a < x1 - 1e-6 || ld.a > x2 + 1e-6) {
        issues.push({
          severity: 'warning',
          load: i,
          message: `Carga puntual en a=${ld.a.toFixed(3)} está fuera del rango de apoyos [${x1.toFixed(3)}, ${x2.toFixed(3)}]. Esto es un voladizo.`,
        });
      }
    }
    
    if (ld.type === 'uniformPartial' || ld.type === 'uniform') {
      const a1 = ld.a1 ?? x1;
      const a2 = ld.a2 ?? x2;
      if (a1 < x1 - 1e-6 || a2 > x2 + 1e-6) {
        issues.push({
          severity: 'warning',
          load: i,
          message: `Carga distribuida en [${a1.toFixed(3)}, ${a2.toFixed(3)}] está parcialmente fuera del rango de apoyos [${x1.toFixed(3)}, ${x2.toFixed(3)}]. Esto es un voladizo.`,
        });
      }
    }
  }
  
  return issues;
}

/**
 * Encuentra el cortante mínimo y máximo en la viga.
 * Retorna: { Vmin, Vmax, xVmin, xVmax }
 */
export function findVminVmax(V, L, loads = [], supports = [], n = 300) {
  let Vmin = Infinity;
  let Vmax = -Infinity;
  let xVmin = 0;
  let xVmax = 0;
  const eps = Math.max(L * 1e-9, 1e-6);
  const candidates = new Set([0, L]);

  for (const support of supports || []) {
    if (support?.x != null) {
      candidates.add(support.x);
      candidates.add(Math.max(0, support.x - eps));
      candidates.add(Math.min(L, support.x + eps));
    }
  }

  for (const ld of loads || []) {
    if (ld.type === 'concentrated' || ld.type === 'inclined') {
      if (ld.a != null) {
        candidates.add(ld.a);
        candidates.add(Math.max(0, ld.a - eps));
        candidates.add(Math.min(L, ld.a + eps));
      }
    }
    if (ld.type === 'uniformPartial' || ld.type === 'uniform') {
      if (ld.a1 != null) candidates.add(ld.a1);
      if (ld.a2 != null) candidates.add(ld.a2);
    }
    if (ld.type === 'triangular') {
      if (ld.a1 != null) candidates.add(ld.a1);
      if (ld.a2 != null) candidates.add(ld.a2);
      if (ld.a == null && ld.a1 == null && ld.a2 == null) {
        candidates.add(0);
        candidates.add(L);
      }
    }
  }

  const xs = [...candidates].sort((a, b) => a - b);
  const tol = Math.max(1e-6, Math.abs(L) * 1e-10);
  const evaluateX = (x) => {
    const xi = Math.max(0, Math.min(L, x));
    const v = V(xi);
    if (!Number.isFinite(v)) return;
    if (v < Vmin - tol || (Math.abs(v - Vmin) <= tol && xi < xVmin)) {
      Vmin = v;
      xVmin = xi;
    }
    if (v > Vmax + tol || (Math.abs(v - Vmax) <= tol && xi < xVmax)) {
      Vmax = v;
      xVmax = xi;
    }
  };

  xs.forEach(evaluateX);
  for (let i = 0; i <= n; i++) {
    const x = (L * i) / n;
    if (!xs.includes(x)) evaluateX(x);
  }

  return {
    Vmin: Number.isFinite(Vmin) ? Vmin : NaN,
    xVmin,
    Vmax: Number.isFinite(Vmax) ? Vmax : NaN,
    xVmax,
  };
}

/**
 * Para carga puntual simple: calcula valores key según fórmulas del PDF.
 */
export function solveConcentratedSimple({ L, P, a }) {
  const b = L - a;
  const RA = (P * b) / L;
  const RB = (P * a) / L;
  const Mmax = (P * a * b) / L;
  
  return {
    RA,
    RB,
    Mmax,
    xMaxM: a,
    // Cortante por tramos
    V_before_load: RA,  // V en [0, a)
    V_after_load: RA - P,  // V en (a, L]
    V_at_load: RA,  // V exactamente en x=a (desde la izq.)
  };
}
