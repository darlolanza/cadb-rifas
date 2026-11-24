/** Regla de cálculo propuesta para 300 billetes.
 * Requiere aprobación expresa en bases y condiciones del sorteo.
 * Se consideran las 20 posiciones oficiales, ordenadas del 1 al 20.
 * Una terminación de tres cifras entre 900 y 999 se salta;
 * 000-899 contiene exactamente 3 representantes de cada billete 1-300.
 */
export const DRAW_RULE_300_CODE = "lotba300_v1";
export const DRAW_RULE_300_TEXT = "Quiniela de la Ciudad (LOTBA), modalidad Nocturna. Se examinan en orden las posiciones 1 a 20 del extracto oficial. Se toman las últimas tres cifras de cada posición; si son 900 a 999, se pasa a la siguiente posición. Con la primera terminación entre 000 y 899, el número asignado es (terminación módulo 300) + 1, entre 001 y 300. Si ninguna posición sirve, se requerirá un nuevo sorteo oficial según las bases aprobadas. Un número no vendido NO genera automáticamente un nuevo ganador: se procederá según las bases autorizadas y el IPRA.";
export function calculateDraw300(input) {
  const positions = Array.isArray(input)
    ? input
    : String(input ?? "").trim().split(/[\s,;]+/).filter(Boolean);
  if (positions.length !== 20 || positions.some(n => typeof n !== "string" || !/^\d{4}$/.test(n))) {
    throw new Error("Ingresá exactamente las 20 posiciones del extracto oficial, cada una con cuatro cifras.");
  }
  for (let index = 0; index < positions.length; index++) {
    const last3 = Number(positions[index].slice(-3));
    if (last3 >= 900) continue;
    return {
      position: index + 1,
      lotteryNumber: positions[index],
      winningTicket: (last3 % 300) + 1,
      positions
    };
  }
  throw new Error("Las 20 posiciones terminan entre 900 y 999. No hay resultado: consultá las bases aprobadas para un nuevo sorteo oficial.");
}
