/**
 * Equilibrio estático (Gere & Goodno): ΣF_x, ΣF_y, ΣM.
 * Misma convención que supports.js — carga ↓ +, reacción ↑ +.
 */
import {
  loadQ,
  loadP,
  loadMomentAbout,
  loadMomentAboutLeft,
  totalVerticalLoad,
  totalHorizontalLoad,
} from './supports.js';

/** Descripción de una carga para el desglose (W y momento sobre x₀). */
export function describeLoad(ld, L, x0) {
  const lines = [];
  let W = 0;
  let Mabout = 0;

  if (ld.type === 'concentrated') {
    const P = loadP(ld);
    const dir = P >= 0 ? '↓' : '↑';
    W = P;
    if (ld.a > x0) Mabout = P * (ld.a - x0);
    lines.push(
      `P = ${Math.abs(P)} ${dir} en x = ${ld.a}`,
      `Momento sobre apoyo: P·(a − x₀) = ${Math.abs(P)}·(${ld.a} − ${x0}) = ${fmtNum(Mabout)}`
    );
  } else if (ld.type === 'inclined') {
    const ar = (ld.angleDeg * Math.PI) / 180;
    const Py = ld.P * Math.sin(ar);
    const Px = ld.P * Math.cos(ar);
    W = Py;
    if (ld.a > x0) Mabout = Py * (ld.a - x0);
    lines.push(
      `P inclinada: P_y = P·sin α = ${fmtNum(Py)}, P_x = ${fmtNum(Px)}`,
      `Momento por P_y: ${fmtNum(Mabout)}`
    );
  } else if (ld.type === 'uniform') {
    const q = loadQ(ld);
    const a1 = 0;
    const a2 = L;
    const len = a2 - Math.max(a1, x0);
    const start = Math.max(a1, x0);
    W = q * (a2 - a1);
    if (a2 > x0) {
      const xc = start + len / 2;
      Mabout = q * len * (xc - x0);
    }
    lines.push(
      `q uniforme en [0, L]: W = q·L = ${fmtNum(W)}`,
      `x̄ desde apoyo = ${fmtNum(start + len / 2)} → M = W·(x̄ − x₀) = ${fmtNum(Mabout)}`
    );
  } else if (ld.type === 'uniformPartial') {
    const q = loadQ(ld);
    const { a1, a2 } = ld;
    const len = a2 - a1;
    W = q * len;
    const start = Math.max(a1, x0);
    const segLen = Math.max(0, a2 - start);
    const xc = segLen > 0 ? start + segLen / 2 : a1;
    Mabout = segLen > 0 ? q * segLen * (xc - x0) : 0;
    const dir = q >= 0 ? '↓' : '↑';
    lines.push(
      `q parcial |q| = ${Math.abs(ld.q ?? 0)} ${dir}, tramo [${a1}, ${a2}], ℓ = ${len}`,
      `W = q·ℓ = ${fmtNum(W)}`,
      `Momento sobre apoyo (tramo a la derecha de x₀): M = q·ℓ·(x̄ − x₀) = ${fmtNum(Mabout)}`
    );
  } else if (ld.type === 'triangular') {
    const qMax = loadQ(ld);
    W = (qMax * L) / 2;
    Mabout = loadMomentAbout(x0, [ld], L);
    lines.push(
      `q triangular 0 → q_max en B: W = q_max·L/2 = ${fmtNum(W)}`,
      `x̄ = 2L/3 desde A → M = ${fmtNum(Mabout)}`
    );
  } else if (ld.type === 'couple') {
    W = 0;
    if (ld.a > x0) Mabout = ld.M0;
    lines.push(`Par M₀ = ${fmtNum(ld.M0)} en x = ${ld.a}`, `Momento sobre apoyo: ${fmtNum(Mabout)}`);
  }

  return { lines, W, Mabout, label: ld.type };
}

function fmtNum(n) {
  if (!Number.isFinite(n)) return '—';
  const r = Math.round(n * 100) / 100;
  return Math.abs(r - Math.round(r)) < 1e-6 ? String(Math.round(r)) : r.toFixed(2);
}

/** Cargas verticales a la izquierda de x (para V(x)). */
export function verticalLoadLeft(x, loads, L) {
  const parts = [];
  let sum = 0;
  for (const ld of loads) {
    if (ld.type === 'concentrated' || ld.type === 'inclined') {
      const Py = ld.type === 'concentrated' ? loadP(ld) : (ld.Py ?? ld.P);
      if (ld.a < x) {
        parts.push({ text: `P = ${fmtNum(Py)} en a = ${ld.a}`, value: Py });
        sum += Py;
      }
    } else if (ld.type === 'uniformPartial' && x > ld.a1) {
      const q = loadQ(ld);
      const loaded = Math.min(x, ld.a2) - ld.a1;
      const v = q * loaded;
      parts.push({ text: `q·ℓ_izq = ${fmtNum(q)}·${fmtNum(loaded)}`, value: v });
      sum += v;
    } else if (ld.type === 'uniform') {
      const q = loadQ(ld);
      const v = q * x;
      parts.push({ text: `q·x = ${fmtNum(q)}·${fmtNum(x)}`, value: v });
      sum += v;
    } else if (ld.type === 'triangular') {
      const qMax = loadQ(ld);
      const len = Math.min(x, L);
      const v = (qMax * len * len) / (2 * L);
      parts.push({ text: `q_tri(x) integrada`, value: v });
      sum += v;
    }
  }
  return { parts, sum };
}

/** Traza numérica del equilibrio (dos apoyos verticales). */
export function traceTwoSupports({ L, x1, x2, type1, type2, loads, RA, RB, HA }) {
  const span = x2 - x1;
  const W = totalVerticalLoad(loads);
  const loadTerms = loads.map((ld) => describeLoad(ld, L, x1));
  const MaboutA = loadTerms.reduce((s, t) => s + t.Mabout, 0);
  const H = HA ?? totalHorizontalLoad(loads);

  let momentEq;
  let RB_formula;
  if (type1 === 'pin' && (type2 === 'roller' || type2 === 'pin')) {
    momentEq = `R_B · (${fmtNum(span)}) = Σ M_cargas (sobre A)`;
    RB_formula = `R_B = ${fmtNum(MaboutA)} / ${fmtNum(span)} = ${fmtNum(RB)}`;
  } else if (type1 === 'roller' && type2 === 'pin') {
    const MaboutB = loadMomentAboutLeft(x2, loads, L);
    momentEq = `R_A · (${fmtNum(span)}) = Σ M_cargas (sobre B)`;
    RB_formula = `R_A = ${fmtNum(MaboutB)} / ${fmtNum(span)} (luego R_B = W − R_A)`;
  } else {
    momentEq = `ΣM en apoyo izquierdo`;
    RB_formula = `R_B = ${fmtNum(RB)}`;
  }

  return {
    x1,
    x2,
    span,
    W,
    MaboutA,
    H,
    RA,
    RB,
    loadTerms,
    momentEq,
    RB_formula,
    type1,
    type2,
  };
}

/** Pasos legibles para la UI. */
export function buildEquilibriumSteps(trace) {
  const loadLines = trace.loadTerms.flatMap((t, i) => [
    `Carga ${i + 1}: ${t.lines[0]}`,
    ...t.lines.slice(1).map((l) => `   ${l}`),
  ]);
  const sumM = trace.loadTerms.map((t) => fmtNum(t.Mabout)).join(' + ');
  const steps = [
    {
      title: 'Paso 1 — Resultante vertical de cada carga',
      lines: [
        ...loadLines,
        `ΣW (hacia abajo +) = ${fmtNum(trace.W)}`,
      ],
    },
    {
      title: 'Paso 2 — Momento sobre apoyo en A (ΣM_A = 0)',
      math: `<div class="math-block"><span class="math-eq">${trace.momentEq}</span></div>`,
      lines: [
        `Suma de momentos de cargas: ${sumM} = ${fmtNum(trace.MaboutA)}`,
        trace.RB_formula,
      ],
      resultBox: `R_B = ${fmtNum(trace.RB)}`,
    },
    {
      title: 'Paso 3 — Equilibrio vertical (ΣF_y = 0)',
      math: '<div class="math-block"><span class="math-eq">R_A + R_B = W</span></div>',
      lines: [
        `R_A = W − R_B = ${fmtNum(trace.W)} − (${fmtNum(trace.RB)}) = ${fmtNum(trace.RA)}`,
      ],
      resultBox: `R_A = ${fmtNum(trace.RA)}`,
    },
  ];

  if (trace.type1 === 'pin' || trace.type2 === 'pin') {
    steps.push({
      title: 'Paso 4 — Equilibrio horizontal (ΣF_x = 0)',
      math: '<div class="math-block"><span class="math-eq">H_A = Σ P_x</span></div>',
      lines: [`H_A (R_x en A) = ${fmtNum(trace.H)}`],
      resultBox: `H_A = ${fmtNum(trace.H)}`,
    });
  }

  return steps;
}

/** Desglose de V(x) y M(x) en la sección x. */
export function traceSectionAt(x, { L, x1, x2, RA, RB, loads, V, M }) {
  const reactions = [];
  if (x > x1) reactions.push({ name: 'R_A', value: RA, at: x1 });
  if (x > x2 && RB != null) reactions.push({ name: 'R_B', value: RB, at: x2 });
  const { parts, sum: loadSum } = verticalLoadLeft(x, loads, L);
  const vSumReactions = reactions.reduce((s, r) => s + r.value, 0);
  const vCalc = vSumReactions - loadSum;
  return {
    x,
    reactions,
    loadParts: parts,
    loadSum,
    vCalc,
    V: V(x),
    M: M(x),
    x1,
    x2,
  };
}

export function buildSectionSteps(trace, display) {
  const d = display;
  const xShow = d.showLength(trace.x);
  const reactLines = trace.reactions.map(
    (r) => `${r.name} = ${d.showForce(r.value)} (incluida porque x > ${d.showLength(r.at)})`
  );
  if (!reactLines.length) reactLines.push('Ninguna reacción a la izquierda del corte (corte antes del apoyo).');
  const loadLines = trace.loadParts.map((p) => p.text + ` = ${d.showForce(p.value)}`);
  if (!loadLines.length) loadLines.push('Sin carga vertical a la izquierda del corte.');

  return [
    {
      title: `Cortante V(x) en x = ${xShow}`,
      math: '<div class="math-block"><span class="math-eq">V(x) = Σ reacciones arriba − Σ cargas abajo (tramo izquierdo)</span></div>',
      lines: [
        ...reactLines,
        `Cargas a la izquierda: ${loadLines.join('; ')}`,
        `V(x) = ${trace.reactions.map((r) => d.showForce(r.value)).join(' + ') || '0'} − ${d.showForce(trace.loadSum)} = ${d.showForce(trace.vCalc)}`,
      ],
      resultBox: `V(x) = ${d.showForce(trace.V)}`,
    },
    {
      title: `Momento M(x) en x = ${xShow}`,
      math: '<div class="math-block"><span class="math-eq">M(x) desde ecuaciones de tramo (véase diagrama M)</span></div>',
      lines: ['M se obtiene integrando V o sumando momentos respecto al corte.'],
      resultBox: `M(x) = ${d.showMomentFull(trace.M)}`,
    },
  ];
}

/** Voladizo empotrado en A. */
export function buildCantileverEquilibriumSteps({ loads, L, RA, MA }) {
  const loadTerms = loads.map((ld) => describeLoad(ld, L, 0));
  const W = totalVerticalLoad(loads);
  const Mloads = loadTerms.reduce((s, t) => s + t.Mabout, 0);
  return [
    {
      title: 'Voladizo — ΣF_y = 0',
      lines: [`R_A = W = ${fmtNum(W)}`],
      resultBox: `R_A = ${fmtNum(RA)}`,
    },
    {
      title: 'Voladizo — ΣM_A = 0 (empotramiento)',
      lines: [
        `Momento de cargas sobre A: ${fmtNum(Mloads)}`,
        `M_A = ${fmtNum(MA)} (reacción en empotramiento)`,
      ],
      resultBox: `M_A = ${fmtNum(MA)}`,
    },
  ];
}
