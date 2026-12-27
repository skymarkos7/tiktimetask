// O livro do dia: tarefas e períodos trabalhados. Aqui não tem tela; tudo que muda passa por aqui e é testado.
//
// tarefa:  { id, nome, cor, feita, criada }          a ordem da lista é a ordem do vetor
// período: { id, tarefa, ini, fim }                  fim nulo = está contando agora; só um por vez
// lançada: { [dia]: { [tarefa]: valor } }            quanto daquela tarefa já foi para o SGP naquele dia
// dúvida:  { periodo, de, ate }                      trecho em que o aparelho dormiu contando; fica até ter resposta

import { sgp } from './sgp.js';
import { diaDe, fimDo, HORA, inicioDo, MIN } from './tempo.js';

export const VERSAO = 1;
export const QUANTAS_CORES = 10;
export const vazio = () => ({ versao: VERSAO, tarefas: [], periodos: [], lancadas: {}, duvidas: [], meta: 8, tema: 'auto' });

let serie = 0;
const novoId = () => Date.now().toString(36) + (serie++).toString(36) + Math.random().toString(36).slice(2, 6);

export class Livro {
  constructor(dados = vazio()) { this.d = dados; }

  // ------------------------------------------------------------ consultar

  tarefa(id) { return this.d.tarefas.find((t) => t.id === id) ?? null; }
  periodo(id) { return this.d.periodos.find((p) => p.id === id) ?? null; }
  /** O período que está contando, ou nulo. */
  get aberto() { return this.d.periodos.find((p) => p.fim === null) ?? null; }
  /** A última tarefa em que se trabalhou, contando ou não. */
  get ultima() {
    let u = null;
    for (const p of this.d.periodos) if (!u || p.ini > u.ini) u = p;
    return u && this.tarefa(u.tarefa);
  }

  /** Os períodos de um dia, do mais cedo ao mais tarde, cortados na meia-noite. */
  doDia(dia, agora) {
    const a = inicioDo(dia), b = fimDo(dia);
    return this.d.periodos
      .filter((p) => p.ini < b && (p.fim === null ? agora >= a && Math.max(agora, p.ini) >= a : p.fim > a))
      .map((p) => ({ id: p.id, tarefa: p.tarefa, ini: Math.max(p.ini, a), fim: Math.min(Math.max(p.fim ?? agora, p.ini), b), aberto: p.fim === null && agora < b }))
      .sort((x, y) => x.ini - y.ini);
  }
  /** Quanto cada tarefa somou no dia: Map de id para milissegundos. */
  porTarefa(dia, agora) {
    const m = new Map();
    for (const p of this.doDia(dia, agora)) m.set(p.tarefa, (m.get(p.tarefa) ?? 0) + p.fim - p.ini);
    return m;
  }
  total(dia, agora) { return this.doDia(dia, agora).reduce((s, p) => s + p.fim - p.ini, 0); }
  /** Quanto da tarefa já foi lançado no SGP naquele dia. */
  lancado(dia, id) { return this.d.lancadas[dia]?.[id] ?? 0; }
  /** O que falta lançar de `ms` trabalhados. Negativo quando o tempo foi corrigido para menos depois do lançamento. */
  porLancar(dia, id, ms) { return Math.round((sgp(ms) - this.lancado(dia, id)) * 100) / 100; }

  // ------------------------------------------------------------ tarefas

  /** A tarefa nova entra no topo, com a cor menos usada entre as que estão abertas. */
  adicionar(nome, agora) {
    const limpo = String(nome).trim().replace(/\s+/g, ' ').slice(0, 120);
    if (!limpo) return null;
    const usos = Array(QUANTAS_CORES).fill(0);
    for (const t of this.d.tarefas) if (!t.feita) usos[t.cor]++;
    const t = { id: novoId(), nome: limpo, cor: usos.indexOf(Math.min(...usos)), feita: false, criada: agora };
    this.d.tarefas.unshift(t);
    return t;
  }
  renomear(id, nome) {
    const limpo = String(nome).trim().replace(/\s+/g, ' ').slice(0, 120);
    const t = this.tarefa(id);
    if (!t || !limpo || limpo === t.nome) return false;
    t.nome = limpo;
    return true;
  }
  pintar(id, cor) { this.tarefa(id).cor = cor; }
  /** Concluir para a contagem dela; reabrir devolve ao topo. */
  concluir(id, feita, agora) {
    const t = this.tarefa(id);
    if (feita && this.aberto?.tarefa === id) this.parar(agora);
    t.feita = feita;
    if (!feita) this.mover(id, 0);
  }
  /** Leva a tarefa para a posição `para` entre as que têm o mesmo estado (abertas ou concluídas). */
  mover(id, para) {
    const t = this.tarefa(id);
    const grupo = this.d.tarefas.filter((x) => x.feita === t.feita && x !== t);
    const resto = this.d.tarefas.filter((x) => x !== t);
    const vizinha = grupo[Math.max(0, para)];
    resto.splice(vizinha ? resto.indexOf(vizinha) : resto.length, 0, t);
    this.d.tarefas = resto;
  }
  /** Apaga a tarefa e todo o tempo dela. */
  apagarTarefa(id) {
    this.d.tarefas = this.d.tarefas.filter((t) => t.id !== id);
    this.d.periodos = this.d.periodos.filter((p) => p.tarefa !== id);
    for (const dia of Object.keys(this.d.lancadas)) this.lancar(dia, id, 0);
  }

  // ------------------------------------------------------------ contar

  /** Começa a contar uma tarefa. A que estava contando para no mesmo instante. */
  comecar(id, agora) {
    if (!this.tarefa(id) || this.aberto?.tarefa === id) return false;
    this.parar(agora);
    const t = this.tarefa(id);
    if (t.feita) this.concluir(id, false, agora);
    this.d.periodos.push({ id: novoId(), tarefa: id, ini: agora, fim: null });
    return true;
  }
  /** Para a contagem. Menos de um segundo foi toque sem querer: não deixa rastro. */
  parar(agora) {
    const p = this.aberto;
    if (!p) return null;
    p.fim = Math.max(agora, p.ini);
    if (p.fim - p.ini < 1000) this.d.periodos = this.d.periodos.filter((x) => x !== p);
    return p;
  }

  // ------------------------------------------------------------ o aparelho dormiu contando

  duvidar(de, ate) { this.d.duvidas.push({ periodo: this.aberto.id, de, ate }); }
  /** A pergunta da vez. Se a pessoa já corrigiu o período e o trecho saiu dele, não há o que perguntar. */
  duvida(agora) {
    return this.d.duvidas.find(({ periodo, de, ate }) => { const p = this.periodo(periodo); return p && p.ini <= de && (p.fim ?? agora) >= ate; }) ?? null;
  }
  /**
   * Se valeu, fica como está. Se não, o período para onde o trecho começa. O que foi contado depois vira outro, que é devolvido;
   * menos de 5 minutos é só o tempo de voltar e responder.
   */
  responder(duvida, valeu, agora) {
    this.d.duvidas = this.d.duvidas.filter((d) => d !== duvida);
    if (valeu) return null;
    const p = this.periodo(duvida.periodo), resto = (p.fim ?? agora) - duvida.ate < 5 * MIN ? null : { id: novoId(), tarefa: p.tarefa, ini: duvida.ate, fim: p.fim };
    p.fim = duvida.de;
    if (resto) this.d.periodos.push(resto);
    if (p.fim - p.ini < 1000) this.apagarPeriodo(p.id);
    for (const d of this.d.duvidas) if (d.periodo === p.id && resto) d.periodo = resto.id;
    return resto;
  }

  // ------------------------------------------------------------ corrigir

  apagarPeriodo(id) { this.d.periodos = this.d.periodos.filter((p) => p.id !== id); }

  /**
   * Põe um período no lugar, sem deixar dois ao mesmo tempo: encosta os vizinhos, e se cair no meio de um, divide esse em dois.
   * `id` corrige um período que existe; sem `id`, acrescenta. `fim` nulo só vale para o que está contando.
   * Devolve { erro } sem mudar nada, ou { periodo, mexidos } com os vizinhos que mudaram.
   */
  encaixar({ id = null, tarefa, ini, fim }, agora) {
    const era = id && this.periodo(id);
    const ate = fim ?? agora;
    if (!Number.isFinite(ini) || !Number.isFinite(ate)) return { erro: 'horario' };
    if (ini > agora || ate > agora) return { erro: 'futuro' };
    if (ate <= ini) return { erro: 'ordem' };
    if (!this.tarefa(tarefa)) return { erro: 'tarefa' };
    const outros = this.d.periodos.filter((p) => p !== era && p.ini < ate && (p.fim ?? agora) > ini);
    const coberto = outros.find((p) => p.ini >= ini && (p.fim ?? agora) <= ate);
    if (coberto) return { erro: 'cobre', periodo: coberto };

    const mexidos = [];
    for (const p of outros) {
      const eraFim = p.fim;
      if (p.ini < ini && (p.fim ?? agora) > ate) {
        p.fim = ini;
        this.d.periodos.push({ id: novoId(), tarefa: p.tarefa, ini: ate, fim: eraFim });
        mexidos.push({ tarefa: p.tarefa, como: 'dividiu', em: ini });
      } else if (p.ini < ini) { p.fim = ini; mexidos.push({ tarefa: p.tarefa, como: 'fim', em: ini }); }
      else { p.ini = ate; mexidos.push({ tarefa: p.tarefa, como: 'ini', em: ate }); }
    }
    const periodo = era ?? { id: novoId() };
    Object.assign(periodo, { tarefa, ini, fim });
    if (!era) this.d.periodos.push(periodo);
    return { periodo, mexidos };
  }

  /** O maior vão livre recente do dia, para sugerir ao acrescentar um período esquecido. */
  vaoLivre(dia, agora) {
    const feitos = this.doDia(dia, agora);
    const fim = Math.min(agora, fimDo(dia));
    if (!feitos.length && dia !== diaDe(agora)) return { ini: inicioDo(dia) + 9 * HORA, fim: inicioDo(dia) + 10 * HORA };
    if (!feitos.length) return { ini: Math.max(inicioDo(dia), fim - 30 * MIN), fim };
    const vaos = feitos.slice(1).map((p, i) => ({ ini: feitos[i].fim, fim: p.ini }));
    if (!feitos.at(-1).aberto && dia === diaDe(agora)) vaos.push({ ini: feitos.at(-1).fim, fim });
    const bom = vaos.filter((v) => v.fim - v.ini >= 60000).at(-1);
    return bom ?? { ini: feitos.at(-1).fim, fim: Math.min(fim, feitos.at(-1).fim + 30 * 60000) };
  }

  // ------------------------------------------------------------ SGP e ajustes

  /** Anota quanto da tarefa foi lançado no dia. Zero desmarca. */
  lancar(dia, id, valor) {
    const { [id]: _, ...resto } = this.d.lancadas[dia] ?? {}, novo = valor ? { ...resto, [id]: valor } : resto;
    if (Object.keys(novo).length) this.d.lancadas[dia] = novo; else delete this.d.lancadas[dia];
  }

  /** Cópia do livro inteiro, para desfazer. */
  foto() { return JSON.stringify(this.d); }
  voltar(foto) { this.d = JSON.parse(foto); }
}
