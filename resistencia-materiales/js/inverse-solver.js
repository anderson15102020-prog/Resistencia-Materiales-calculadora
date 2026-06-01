import { solveTwoSupports } from './supports.js';

/**
 * Cortante en x es lineal en la intensidad q de una carga q parcial desconocida.
 * V(q) = V0 + q·(V1−V0) con q=1 en el tramo desconocido.
 */
export function solveUnknownPartialQ({
  L,
  x1,
  x2,
  type1,
  type2,
  fixedLoads,
  partialTemplate,
  xTarget,
  targetV = 0,
}) {
  const sol0 = solveTwoSupports({
    L,
    x1,
    x2,
    type1,
    type2,
    loads: fixedLoads,
  });
  const sign = partialTemplate.sign ?? (partialTemplate.direction === 'up' ? -1 : 1);
  const unitLoad = {
    type: 'uniformPartial',
    q: 1,
    a1: partialTemplate.a1,
    a2: partialTemplate.a2,
    sign,
    direction: partialTemplate.direction,
  };
  const sol1 = solveTwoSupports({
    L,
    x1,
    x2,
    type1,
    type2,
    loads: [...fixedLoads, unitLoad],
  });

  const xt = Math.max(0, Math.min(L, xTarget));
  const v0 = sol0.V(xt);
  const v1 = sol1.V(xt);
  const slope = v1 - v0;

  if (Math.abs(slope) < 1e-12) {
    throw new Error('El cortante en esa sección no depende de q; revisa posición x o cargas.');
  }

  const q = (targetV - v0) / slope;
  const loads = [
    ...fixedLoads,
    {
      type: 'uniformPartial',
      q,
      a1: partialTemplate.a1,
      a2: partialTemplate.a2,
      sign,
      direction: partialTemplate.direction,
    },
  ];
  const solution = solveTwoSupports({ L, x1, x2, type1, type2, loads });

  return {
    q,
    qDisplay: q,
    xTarget: xt,
    V0: v0,
    V1: v1,
    solution,
    loads,
    steps: [
      {
        title: 'Despeje: V(x) lineal en q',
        lines: [
          `V(${xt}) = V₀ + q·(V₁−V₀)`,
          `V₀ = ${v0} (solo cargas conocidas)`,
          `V₁−V₀ = ${slope} (con q = 1 en el tramo)`,
          `q = (V_objetivo − V₀) / (V₁−V₀)`,
          `q = ${q}`,
        ],
      },
    ],
  };
}
