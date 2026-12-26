// A tabela oficial de conversão para o SGP: de minutos para a fração de hora que se lança.
// Ela não é uma divisão por 60 (20 minutos valem 0,4), por isso é seguida ao pé da letra.

export const TABELA = [
  { minutos: 10, valor: 0.1 },
  { minutos: 15, valor: 0.25 },
  { minutos: 20, valor: 0.4 },
  { minutos: 30, valor: 0.5 },
  { minutos: 45, valor: 0.75 },
  { minutos: 60, valor: 1 },
];
const DEGRAUS = [{ minutos: 0, valor: 0 }, ...TABELA];

/** Horas cheias contam 1 cada; o que sobra vai para a linha mais próxima da tabela (no empate, a de cima). */
export function sgp(ms) {
  const minutos = Math.max(0, ms) / 60000;
  const horas = Math.floor(minutos / 60);
  const sobra = minutos - horas * 60;
  let melhor = DEGRAUS[0];
  for (const d of DEGRAUS) if (Math.abs(d.minutos - sobra) <= Math.abs(melhor.minutos - sobra)) melhor = d;
  return Math.round((horas + melhor.valor) * 100) / 100;
}

/** '0,25', '1', '6,4'. */
export const escrever = (valor) => String(Math.round(valor * 100) / 100).replace('.', ',');
