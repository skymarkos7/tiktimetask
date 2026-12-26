// As dez areias. Cada uma tem cor, desenho próprio na beirada (para não depender só da cor) e a tinta que se lê em cima dela.

const onda = (t) => Math.sin(t * Math.PI * 2);
const ziguezague = (t) => 1 - 4 * Math.abs(t - 0.5);
const escamas = (t) => 2 * Math.sqrt(1 - (2 * t - 1) ** 2) - 1;
const furos = (t) => { const d = Math.abs(2 * t - 1); return d < 0.42 ? (2 * d) / 0.42 - 1 : 1; };
const dunas = (t) => (t < 0.74 ? 2 * (t / 0.74) ** 1.4 - 1 : 1 - (2 * (t - 0.74)) / 0.26);
const degraus = (t) => Math.max(-1, Math.min(1, ziguezague(t) * 2.4));
const dupla = (t) => Math.sin(t * Math.PI * 2) * 0.62 + Math.sin(t * Math.PI * 6) * 0.38;
const bicos = (t) => -escamas(t);
const picos = (t) => 2 * (1 - Math.abs(2 * t - 1)) ** 2.6 - 1;

// A ordem importa: vizinhas na lista continuam diferentes para quem não distingue vermelho e verde ou azul e amarelo.
export const AREIAS = [
  { nome: 'laranja', cor: '#e88a1f', tinta: '#0f2f3a', desenho: onda, voltas: 24 },
  { nome: 'azul', cor: '#1f7aa6', tinta: '#ffffff', desenho: ziguezague, voltas: 30 },
  { nome: 'amarela', cor: '#f2c230', tinta: '#0f2f3a', desenho: dunas, voltas: 19 },
  { nome: 'coral', cor: '#e2504f', tinta: '#0f2f3a', desenho: escamas, voltas: 25 },
  { nome: 'turquesa', cor: '#33bcc0', tinta: '#0f2f3a', desenho: dupla, voltas: 14 },
  { nome: 'roxa', cor: '#7b4fa3', tinta: '#ffffff', desenho: degraus, voltas: 22 },
  { nome: 'verde', cor: '#2f9e6e', tinta: '#0f2f3a', desenho: furos, voltas: 20 },
  { nome: 'grafite', cor: '#33424f', tinta: '#ffffff', desenho: ziguezague, voltas: 16 },
  { nome: 'rosa', cor: '#ee8fb8', tinta: '#0f2f3a', desenho: bicos, voltas: 25 },
  { nome: 'marrom', cor: '#7d4a2c', tinta: '#ffffff', desenho: picos, voltas: 24 },
];
export const AREIA_BRANCA = '#f6ead0';

/** Clareia (q > 0) ou escurece (q < 0) uma cor '#rrggbb'. */
export function tom(cor, q) {
  const alvo = q > 0 ? 255 : 0, f = Math.abs(q);
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(cor.slice(i, i + 2), 16) * (1 - f) + alvo * f).toString(16).padStart(2, '0')).join('')}`;
}
/** De '#rrggbb' para luz linear, como o 3D precisa. */
export const linear = (cor) => [1, 3, 5].map((i) => { const v = parseInt(cor.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
