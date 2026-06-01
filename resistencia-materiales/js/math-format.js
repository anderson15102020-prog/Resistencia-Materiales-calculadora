/** Fracciones y fórmulas estilo “a mano” (barra horizontal) */
export function frac(num, den) {
  return `<span class="math-frac"><span class="math-num">${num}</span><span class="math-bar"></span><span class="math-den">${den}</span></span>`;
}

export function eq(left, right) {
  return `<div class="math-eq"><span class="math-lhs">${left}</span><span class="math-eqsign">=</span><span class="math-rhs">${right}</span></div>`;
}

export function renderMath(html) {
  return `<div class="math-block">${html}</div>`;
}

export function stepFormula(lines) {
  return lines.map((l) => (typeof l === 'string' ? `<p class="math-line">${l}</p>` : l)).join('');
}
