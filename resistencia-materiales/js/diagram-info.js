/** Formas de diagramas V y M (Gere & Goodno, cap. vigas) */
export function getDiagramShapes(solution) {
  const k = solution.diagramMeta?.kind ?? solution.type;
  const map = {
    uniform: { v: 'Rampa (lineal)', m: 'Parabólica (cuadrática)', load: 'Distribuida rectangular' },
    concentrated: { v: 'Escalón (constante)', m: 'Rampa (lineal)', load: 'Puntual' },
    uniformPartial: { v: 'Rampa / tramos', m: 'Parabólica / tramos', load: 'Distribuida parcial' },
    triangular: { v: 'Parabólica (cuadrática)', m: 'Cúbica (polinómica)', load: 'Distribuida triangular' },
    mixed: { v: 'Combinación', m: 'Combinación', load: 'Superposición' },
    cantileverUniform: { v: 'Rampa (lineal)', m: 'Parabólica (cuadrática)', load: 'q uniforme en voladizo' },
    cantileverPoint: { v: 'Constante', m: 'Rampa (lineal)', load: 'Puntual en voladizo' },
    cantileverTriangular: { v: 'Parabólica (cuadrática)', m: 'Cúbica', load: 'q triangular en voladizo' },
    customSupports: { v: 'Por tramos', m: 'Por tramos', load: 'Según apoyos y cargas' },
    hyperstatic: { v: 'Macaulay (continuo)', m: 'Macaulay (continuo)', load: 'Multi-apoyo' },
    couple: { v: 'Constante', m: 'Rampa con salto (par)', load: 'Momento concentrado' },
  };
  return map[k] || { v: '—', m: '—', load: '—' };
}

export const SIGN_CONVENTION_HTML = `
<p><strong>Cortante V (+):</strong> en la cara izquierda hacia arriba; en la derecha hacia abajo.</p>
<p><strong>Momento M (+):</strong> antihorario en la izquierda, horario en la derecha (fibra superior en compresión, curvatura cóncava hacia arriba).</p>
<p>En los diagramas: <span class="sign-pos">arriba del eje cero = positivo</span> · <span class="sign-neg">abajo = negativo</span>. El sombreado de M va entre la curva y <strong>M = 0</strong> (línea discontinua).</p>
`;

