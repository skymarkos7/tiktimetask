// A forma da garrafa e a medida da areia. A mesma conta serve à garrafa em 3D, à plana e às pequenas da semana.
// Unidades da cena: a parte reta tem 2,4 de altura e corresponde à meta do dia.

import { HORA } from '../conta/tempo.js';

export const FUNDO = 0.1;     // onde a areia começa, acima do vidro da base
export const CHEIA = 2.4;     // altura de areia de um dia na meta
export const TETO = 3.12;     // até onde a areia pode ir, já no gargalo
export const PANO = 3.4;      // altura que a pintura das camadas cobre
export const RAIO = 0.86;
export const BICO = 2.98;     // a ponta do funil, de onde a areia cai
export const LADEIRA = 0.36;  // quanto a areia solta sobe para cada unidade de raio

const bezier = (a, b, c, d, n) => Array.from({ length: n }, (_, i) => {
  const t = (i + 1) / n, u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
});
/** Contorno de fora do vidro, da base à boca: [raio, altura]. */
export const VIDRO = [
  [0, 0.012], [0.7, 0], ...bezier([0.7, 0], [0.8, 0], [RAIO, 0.05], [RAIO, 0.15], 7), [RAIO, 0.9], [RAIO, 1.7], [RAIO, 2.52],
  ...bezier([RAIO, 2.52], [RAIO, 2.86], [0.4, 2.8], [0.325, 3.1], 16),
  ...bezier([0.325, 3.1], [0.31, 3.17], [0.31, 3.26], [0.315, 3.36], 4),
  ...bezier([0.315, 3.36], [0.4, 3.36], [0.41, 3.5], [0.33, 3.52], 8), [0.26, 3.52],
];
/** Raio da areia encostada no vidro, na altura y. */
export function raioEm(y) {
  for (let i = 9; i < VIDRO.length; i++) {
    const [r0, y0] = VIDRO[i - 1], [r1, y1] = VIDRO[i];
    if (y <= y1 && y1 > y0) return r0 + ((r1 - r0) * Math.max(0, y - y0)) / (y1 - y0) - 0.014;
  }
  return 0.3;
}

/**
 * Transforma os períodos do dia em camadas empilhadas, do primeiro (embaixo) ao último.
 * A altura de cada uma é o tempo dela; passou da garrafa, a escala toda encolhe para caber.
 */
export function empilhar(periodos, corDe, meta) {
  const horas = periodos.reduce((s, p) => s + p.fim - p.ini, 0) / HORA;
  const hora = Math.min(CHEIA / meta, (TETO - FUNDO) / Math.max(horas, 1e-9));
  let y = FUNDO;
  const camadas = periodos.map((p) => { const de = y; y += ((p.fim - p.ini) / HORA) * hora; return { id: p.id, tarefa: p.tarefa, cor: corDe(p.tarefa), de, ate: y }; });
  return { camadas, nivel: y, hora };
}

/** No começo do dia a areia é um montinho no meio do fundo; ele cresce até encostar no vidro. */
export function monte(nivel) {
  const h = Math.max(0, nivel - FUNDO), k = Math.min(1, Math.max(0, (h - 0.05) / 0.07));
  return { raio: raioEm(Math.max(nivel, 0.2)) * Math.min(1, Math.cbrt(h / 0.1)), parede: FUNDO + h * k * k * (3 - 2 * k) };
}
