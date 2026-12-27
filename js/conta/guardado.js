// Guardar no navegador, conferir o que volta, e levar para fora (planilha, cópia, área de transferência).

import { QUANTAS_CORES, VERSAO, vazio } from './livro.js';
import { diaDe, hora, relogio } from './tempo.js';
import { escrever, sgp } from './sgp.js';

export const CHAVE = 'tiktimetask';
const SINAL = 'tiktimetask:sinal';
const ESTRAGADO = 'tiktimetask:nao-consegui-ler';

/** Só deixa passar o que faz sentido. Vale para o que estava guardado e para uma cópia que a pessoa abre. */
export function conferir(bruto) {
  if (!bruto || typeof bruto !== 'object' || !Array.isArray(bruto.tarefas) || !Array.isArray(bruto.periodos)) return null;
  if (bruto.versao > VERSAO) return null;
  const d = vazio(), ids = new Set();
  for (const t of bruto.tarefas) {
    const nome = String(t?.nome ?? '').trim().slice(0, 120);
    if (typeof t?.id !== 'string' || !nome || ids.has(t.id)) continue;
    ids.add(t.id);
    d.tarefas.push({ id: t.id, nome, cor: Number.isInteger(t.cor) && t.cor >= 0 && t.cor < QUANTAS_CORES ? t.cor : 0, feita: t.feita === true, criada: +t.criada || 0 });
  }
  const vistos = new Set();
  for (const p of bruto.periodos) {
    if (typeof p?.id !== 'string' || vistos.has(p.id) || !ids.has(p.tarefa) || !Number.isFinite(p.ini)) continue;
    if (p.fim !== null && !(Number.isFinite(p.fim) && p.fim >= p.ini)) continue;
    vistos.add(p.id);
    d.periodos.push({ id: p.id, tarefa: p.tarefa, ini: p.ini, fim: p.fim });
  }
  // só um conta por vez: se vier mais de um aberto, vale o que começou por último
  const abertos = d.periodos.filter((p) => p.fim === null).sort((a, b) => a.ini - b.ini);
  abertos.slice(0, -1).forEach((p, i) => { p.fim = abertos[i + 1].ini; });
  for (const [dia, valores] of Object.entries(bruto.lancadas ?? {})) {
    const bons = Object.entries(valores ?? {}).filter(([id, v]) => ids.has(id) && Number.isFinite(v) && v > 0);
    if (/^\d{4}-\d\d-\d\d$/.test(dia) && bons.length) d.lancadas[dia] = Object.fromEntries(bons);
  }
  for (const { periodo, de, ate } of Array.isArray(bruto.duvidas) ? bruto.duvidas.filter(Boolean) : []) {
    const p = d.periodos.find((x) => x.id === periodo);
    if (p && p.ini <= de && de < ate && (p.fim === null || p.fim >= ate)) d.duvidas.push({ periodo, de, ate });
  }
  if (Number.isFinite(bruto.meta) && bruto.meta >= 1 && bruto.meta <= 16) d.meta = bruto.meta;
  if (['auto', 'claro', 'escuro'].includes(bruto.tema)) d.tema = bruto.tema;
  return d;
}

/** Quanto do arquivo não deu para ler, para ninguém perder tempo marcado sem saber. */
export const perdidos = (bruto, d) => ({ tarefas: bruto.tarefas.length - d.tarefas.length, periodos: bruto.periodos.length - d.periodos.length });

export function ler(caixa = globalThis.localStorage) {
  let texto = null, bruto = null, d = null;
  try { texto = caixa.getItem(CHAVE); } catch { /* navegador sem lugar para guardar */ }
  if (!texto) return null;
  try { bruto = JSON.parse(texto); d = conferir(bruto); } catch { /* estragado */ }
  // o que não deu para ler, tudo ou só um pedaço, fica de lado em vez de ser coberto
  if (!d || Object.values(perdidos(bruto, d)).some(Boolean)) try { caixa.setItem(ESTRAGADO, texto); } catch { /* sem espaço */ }
  return d;
}
/** Devolve falso se o navegador não deixou guardar. */
export function guardar(dados, caixa = globalThis.localStorage) {
  try { caixa.setItem(CHAVE, JSON.stringify(dados)); return true; } catch { return false; }
}

/** O sinal de vida diz até quando a página esteve mesmo aberta. */
export const darSinal = (agora, caixa = globalThis.localStorage) => { try { caixa.setItem(SINAL, String(agora)); } catch { /* sem espaço */ } };
export const lerSinal = (caixa = globalThis.localStorage) => { try { return +caixa.getItem(SINAL) || 0; } catch { return 0; } };

// -------------------------------------------------------------- para fora

/** A cópia diz quando foi feita: se havia uma tarefa contando, é até ali que se tem certeza. */
export const copia = (livro, agora) => JSON.stringify({ ...livro.d, salvaEm: agora }, null, 1);
/** O último instante em que uma cópia sabe o que estava acontecendo. */
export const ultimoInstante = (bruto, d) => (Number.isFinite(bruto.salvaEm) ? bruto.salvaEm : Math.max(0, ...d.periodos.map((p) => p.fim ?? p.ini)));

/** Texto com abas: cola em planilha, em chat e no SGP. */
export function textoDoDia(livro, dia, agora) {
  const linhas = [...livro.porTarefa(dia, agora)].map(([id, ms]) => `${livro.tarefa(id).nome}\t${relogio(ms)}\t${escrever(sgp(ms))}`);
  return ['Tarefa\tTempo\tSGP', ...linhas].join('\n');
}

const celula = (v) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // a planilha não deve ler um nome como fórmula
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const lancada = (livro, dia, id, ms) => { const falta = livro.porLancar(dia, id, ms); return !livro.lancado(dia, id) ? 'não' : !falta ? 'sim' : falta > 0 ? `falta ${escrever(falta)}` : `${escrever(-falta)} a mais`; };
/** Uma linha por tarefa e por dia, no formato que o Excel em português abre direto. */
export function planilha(livro, agora) {
  const dias = new Set();
  for (const p of livro.d.periodos) for (let t = p.ini; ; t += 86400000) { dias.add(diaDe(Math.min(t, p.fim ?? agora))); if (t >= (p.fim ?? agora)) break; }
  const linhas = [['Data', 'Tarefa', 'Tempo', 'SGP', 'Lançada', 'Períodos']];
  for (const dia of [...dias].sort()) {
    const periodos = livro.doDia(dia, agora);
    for (const [id, ms] of livro.porTarefa(dia, agora)) {
      if (ms < 1000) continue;
      const quando = periodos.filter((p) => p.tarefa === id).map((p) => `${hora(p.ini)}-${hora(p.fim)}`).join(', ');
      linhas.push([dia.split('-').reverse().join('/'), livro.tarefa(id).nome, relogio(ms), escrever(sgp(ms)), lancada(livro, dia, id, ms), quando]);
    }
  }
  return `\ufeff${linhas.map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`;
}
