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

/**
 * Põe data nos horários de um formulário. Quem corrige digita só a hora; o dia é o que combina com o resto: o fim é a primeira
 * vez que aquela hora chega depois do começo, e o começo é a última antes do fim. O que não foi mexido fica igual, com os segundos.
 * Passar da meia-noite vale até 12 horas, ou até 24 se já passava. Mais que isso é engano: volta sem ajuste, e o livro recusa.
 *
 * `era` é o que o formulário mostrava ({ ini, fim }, fim nulo = contando); `dia` é o dia na tela; `novo` = ainda não existe.
 */
export function comData(de, ate, era, { dia, agora, novo = false }) {
  const eraFim = era.fim ?? agora, igualDe = de === hora(era.ini), igualAte = era.fim === null || ate === hora(era.fim);
  const maximo = (!novo && diaDe(era.ini) !== diaDe(eraFim - 1) ? 24 : 12) * HORA;
  const depois = (ini) => { const a = naHora(diaDe(ini), ate), b = naHora(somarDias(diaDe(ini), 1), ate); return a <= ini && b - ini <= maximo ? b : a; };
  const antes = (fim) => { const a = naHora(diaDe(fim), de), b = naHora(somarDias(diaDe(fim), -1), de); return a >= fim && fim - b <= maximo ? b : a; };
  if (igualDe) return { ini: era.ini, fim: igualAte ? era.fim : depois(era.ini) };
  if (igualAte) return { ini: antes(eraFim), fim: era.fim };
  // os dois mudaram: vale o dia na tela, a não ser que só o vizinho faça sentido
  const dias = novo ? [dia, somarDias(dia, -1)] : [dia, diaDe(era.ini), diaDe(eraFim)];
  const jeitos = dias.map((d) => { const ini = naHora(d, de); return { ini, fim: depois(ini) }; });
  return jeitos.find((j) => j.fim > j.ini && j.fim <= agora && (novo ? j.fim > inicioDo(dia) : j.ini < eraFim && j.fim > era.ini)) ?? jeitos[0];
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
