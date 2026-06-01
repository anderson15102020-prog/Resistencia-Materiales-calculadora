/**
 * Test del método de Macaulay y reacciones.
 * 
 * Caso del usuario:
 * - Carga puntual simple: P = 1000 lb en a = 3 ft, L = 10 ft
 * - Esperado: V en sección x = cortante correcto
 * - Problema: sistema mixto da V erróneo (ej. -1266.67 vs 333.34)
 * 
 * Validación:
 * 1. Reacciones en apoyos
 * 2. V(x) por equil. de fuerzas
 * 3. M(x) por integración de V
 */

// Función de Macaulay: ⟨x - a⟩ⁿ
function macaulay(x, a, n) {
  if (x < a - 1e-12) return 0;
  if (n === 0) return 1;
  if (n < 0) return 0;
  const d = x - a;
  return d <= 0 ? 0 : Math.pow(d, n);
}

/**
 * CASO 1: Carga puntual simple
 * L = 10 ft, P = 1000 lb en a = 3 ft
 * Apoyos: A en x = 0 (pasador), B en x = 10 (rodillo)
 */
console.log("=== CASO 1: Carga Puntual Simple ===");
const L1 = 10;      // ft
const P1 = 1000;    // lb
const a1 = 3;       // ft
const b1 = L1 - a1; // = 7

// Reacciones (Gere & Goodno):
const RA1 = (P1 * b1) / L1;  // = 1000 * 7 / 10 = 700 lb
const RB1 = (P1 * a1) / L1;  // = 1000 * 3 / 10 = 300 lb

console.log(`L = ${L1} ft, P = ${P1} lb, a = ${a1} ft`);
console.log(`R_A = ${RA1} lb (esperado 700)`);
console.log(`R_B = ${RB1} lb (esperado 300)`);
console.log(`Verificación: R_A + R_B = ${RA1 + RB1} (debe ser ${P1})`);

// V(x) por Macaulay
const testX1 = [1, 2, 3, 5, 8, 10];
console.log("\nCortante V(x):");
for (const x of testX1) {
  const V = RA1 * macaulay(x, 0, 0) - P1 * macaulay(x, a1, 0);
  console.log(`  x = ${x} ft: V = ${V} lb`);
}

// M(x) por Macaulay
console.log("\nMomento M(x):");
for (const x of testX1) {
  const M = RA1 * macaulay(x, 0, 1) - P1 * macaulay(x, a1, 1);
  console.log(`  x = ${x} ft: M = ${M} lb⋅ft`);
}

/**
 * CASO 2: Carga mixta (el problema reportado)
 * Según usuario: V debe ser 333.34, pero sale -1266.67
 * Posible interpretación: 
 * - Dos cargas puntuales o una con q parcial
 * - Apoyos no en x=0 y x=L
 */
console.log("\n=== CASO 2: Sistema Mixto (Hipótesis) ===");
// Si el usuario dice V esperado = 333.34 ≈ 1000/3
// Y V erróneo = -1266.67 ≈ -(3800/3)
// Sugerencia: hay 2 cargas y una está siendo restada dos veces

// Hipótesis: P1 = 1000 lb @ a=3, P2 = 2000 lb @ a=7
const L2 = 10;
const P2a = 1000;  // lb
const a2a = 3;     // ft
const P2b = 2000;  // lb
const a2b = 7;     // ft

const RA2 = ((P2a * (L2 - a2a)) + (P2b * (L2 - a2b))) / L2;
const RB2 = ((P2a * a2a) + (P2b * a2b)) / L2;
console.log(`\nHipótesis: P1=${P2a} lb @ a=${a2a} ft, P2=${P2b} lb @ a=${a2b} ft`);
console.log(`R_A = ${RA2} lb`);
console.log(`R_B = ${RB2} lb`);
console.log(`Total carga = ${P2a + P2b} lb, RA + RB = ${RA2 + RB2}`);

// V(x) en x=5 (entre cargas):
const x_test = 5;
const V2_x5 = RA2 * macaulay(x_test, 0, 0) 
            - P2a * macaulay(x_test, a2a, 0)
            - P2b * macaulay(x_test, a2b, 0);
console.log(`\nV(x=${x_test}) = ${V2_x5} lb`);
console.log(`  = R_A - P1 - P2 (si x > a1 y x > a2)`);
console.log(`  = ${RA2} - ${P2a} - ${P2b}`);

/**
 * CASO 3: Carga distribuida parcial
 * q = 600 lb/ft desde x1=2 hasta x2=6, L=10
 * Apoyos en A y B.
 */
console.log("\n=== CASO 3: Carga Distribuida Parcial ===");
const L3 = 10;     // ft
const q3 = 600;    // lb/ft
const x1_3 = 2;    // ft (inicio de q)
const x2_3 = 6;    // ft (fin de q)
const W3 = q3 * (x2_3 - x1_3);  // resultante = 2400 lb
const xc3 = x1_3 + (x2_3 - x1_3) / 2;  // centroide = 4 ft

const RA3 = (W3 * (L3 - xc3)) / L3;
const RB3 = (W3 * xc3) / L3;
console.log(`q = ${q3} lb/ft, x1 = ${x1_3} ft, x2 = ${x2_3} ft`);
console.log(`W = q*(x2-x1) = ${W3} lb`);
console.log(`x̄ = ${xc3} ft (centroide)`);
console.log(`R_A = ${RA3} lb`);
console.log(`R_B = ${RB3} lb`);

// V(x) por Macaulay
console.log("\nCortante V(x):");
for (const x of [1, 2, 4, 6, 8, 10]) {
  const V = RA3 * macaulay(x, 0, 0) 
          - q3 * macaulay(x, x1_3, 1)
          + q3 * macaulay(x, x2_3, 1);
  console.log(`  x = ${x} ft: V = ${V} lb`);
}

console.log("\n=== FIN DE TEST ===");
