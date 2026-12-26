// Datas e horas. Tudo em milissegundos do relógio do aparelho; um dia é sempre 'AAAA-MM-DD' no fuso de quem usa.

export const SEG = 1000;
export const MIN = 60 * SEG;
export const HORA = 60 * MIN;

export const dois = (n) => String(n).padStart(2, '0');
const partes = (dia) => dia.split('-').map(Number);

export function diaDe(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
export function inicioDo(dia) {
  const [a, m, d] = partes(dia);
  return new Date(a, m - 1, d).getTime();
}
export function somarDias(dia, n) {
  const [a, m, d] = partes(dia);
  return diaDe(new Date(a, m - 1, d + n, 12).getTime());
}
export const fimDo = (dia) => inicioDo(somarDias(dia, 1));

/** Os sete dias da semana de `dia`, de segunda a domingo. */
export function semanaDe(dia) {
  const [a, m, d] = partes(dia);
  const desdeSegunda = (new Date(a, m - 1, d, 12).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => somarDias(dia, i - desdeSegunda));
}

/** 'HH:MM' do relógio. */
export function hora(ms) {
  const d = new Date(ms);
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
/** Junta um dia com um 'HH:MM' digitado. Devolve NaN se o horário não existir. */
export function naHora(dia, texto) {
  const p = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(texto ?? '');
  if (!p || +p[1] > 23 || +p[2] > 59) return NaN;
  const [a, m, d] = partes(dia);
  return new Date(a, m - 1, d, +p[1], +p[2]).getTime();
}

/** Cronômetro: '00:48:12'. */
export function relogio(ms) {
  const s = Math.max(0, Math.floor(ms / SEG));
  return `${dois(Math.floor(s / 3600))}:${dois(Math.floor(s / 60) % 60)}:${dois(s % 60)}`;
}
/** Duração para ler de relance: '35 s', '48 min', '1h07', '2h'. */
export function curto(ms) {
  const s = Math.max(0, Math.floor(ms / SEG));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)}h${dois(m % 60)}` : `${m / 60}h`;
}

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function porExtenso(dia) {
  const [a, m, d] = partes(dia);
  const semana = SEMANA[new Date(a, m - 1, d, 12).getDay()];
  return { semana, dia: d, mes: MESES[m - 1], ano: a, texto: `${semana}, ${d} de ${MESES[m - 1]}` };
}
