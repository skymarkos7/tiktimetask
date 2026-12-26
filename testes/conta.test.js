import test from 'node:test';
import assert from 'node:assert/strict';
import { curto, diaDe, inicioDo, naHora, relogio, semanaDe, somarDias } from '../js/conta/tempo.js';
import { escrever, sgp, TABELA } from '../js/conta/sgp.js';
import { Livro, vazio } from '../js/conta/livro.js';
import { conferir, guardar, ler, planilha, textoDoDia } from '../js/conta/guardado.js';

const DIA = '2026-12-22';
const as = (h, dia = DIA) => naHora(dia, h);
const min = (n) => n * 60000;
const caixa = (inicio = {}) => { const m = new Map(Object.entries(inicio)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

test('tempo: formatos e dias', () => {
  assert.equal(relogio(min(48) + 12_900), '00:48:12');
  assert.equal(relogio(100 * 3600e3), '100:00:00');
  assert.deepEqual([35e3, min(48), min(67), min(120)].map(curto), ['35 s', '48 min', '1h07', '2h']);
  assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(diaDe(inicioDo(DIA)), DIA);
  assert.deepEqual(semanaDe('2026-12-27').map((d) => d.slice(8)), ['21', '22', '23', '24', '25', '26', '27']);
  assert.ok(Number.isNaN(naHora(DIA, '25:00')) && Number.isNaN(naHora(DIA, '')));
});

test('SGP: segue a tabela oficial, inclusive 20 minutos = 0,4', () => {
  for (const { minutos, valor } of TABELA) assert.equal(sgp(min(minutos)), valor, `${minutos} min`);
  assert.equal(sgp(min(3)), 0);
  assert.equal(sgp(min(5)), 0.1);
  assert.equal(sgp(min(17)), 0.25);
  assert.equal(sgp(min(18)), 0.4);
  assert.equal(sgp(min(80)), 1.4);
  assert.equal(sgp(min(119)), 2);
  assert.equal(escrever(sgp(min(195))), '3,25');
});

test('contar: um por vez, pelo relógio, e toque sem querer não deixa rastro', () => {
  const l = new Livro();
  const a = l.adicionar('  Daily  ', 0), b = l.adicionar('Reunião', 0);
  assert.equal(l.d.tarefas[0], b, 'a nova entra no topo');
  assert.notEqual(a.cor, b.cor);
  assert.equal(l.adicionar('   ', 0), null);
  l.comecar(a.id, as('09:00'));
  assert.equal(l.comecar(a.id, as('09:01')), false);
  l.comecar(b.id, as('09:15'));
  assert.equal(l.d.periodos.filter((p) => p.fim === null).length, 1);
  assert.equal(l.porTarefa(DIA, as('10:00')).get(a.id), min(15));
  assert.equal(l.porTarefa(DIA, as('10:00')).get(b.id), min(45), 'conta mesmo sem ninguém somar segundo a segundo');
  l.parar(as('10:00'));
  l.comecar(a.id, as('11:00')); l.parar(as('11:00') + 400);
  assert.equal(l.d.periodos.length, 2);
  assert.equal(l.ultima, b);
});

test('meia-noite: cada dia fica com a sua parte', () => {
  const l = new Livro(), t = l.adicionar('Plantão', 0);
  l.comecar(t.id, as('23:30')); const agora = as('01:00', '2026-12-23');
  assert.equal(l.total(DIA, agora), min(30));
  assert.equal(l.total('2026-12-23', agora), min(60));
  assert.equal(l.doDia(DIA, agora)[0].aberto, false);
  assert.equal(l.total('2026-12-24', agora), 0);
});

test('corrigir: encosta o vizinho, divide o que estava por baixo e recusa o que cobriria outro', () => {
  const l = new Livro(), a = l.adicionar('A', 0), b = l.adicionar('B', 0), agora = as('18:00');
  l.comecar(a.id, as('09:00')); l.comecar(b.id, as('10:00')); l.parar(as('11:00'));
  const [pa, pb] = l.d.periodos;
  const r = l.encaixar({ id: pa.id, tarefa: a.id, ini: pa.ini, fim: as('10:15') }, agora);
  assert.deepEqual(r.mexidos, [{ tarefa: b.id, como: 'ini', em: as('10:15') }]);
  assert.equal(pb.ini, as('10:15'));
  assert.equal(l.total(DIA, agora), min(120), 'o total do dia não muda');

  const meio = l.encaixar({ tarefa: b.id, ini: as('09:20'), fim: as('09:40') }, agora);
  assert.equal(meio.mexidos[0].como, 'dividiu');
  assert.deepEqual(l.doDia(DIA, agora).map((p) => p.fim - p.ini), [20, 20, 35, 45].map(min));

  const antes = l.foto();
  assert.equal(l.encaixar({ tarefa: a.id, ini: as('08:00'), fim: as('12:00') }, agora).erro, 'cobre');
  assert.equal(l.encaixar({ tarefa: a.id, ini: as('12:00'), fim: as('12:00') }, agora).erro, 'ordem');
  assert.equal(l.encaixar({ tarefa: a.id, ini: as('17:00'), fim: as('19:00') }, agora).erro, 'futuro');
  assert.equal(l.encaixar({ tarefa: a.id, ini: NaN, fim: as('12:00') }, agora).erro, 'horario');
  assert.equal(l.foto(), antes, 'erro não muda nada');
});

test('corrigir: esqueci de trocar, no meio do que ainda está contando', () => {
  const l = new Livro(), a = l.adicionar('A', 0), b = l.adicionar('B', 0), agora = as('12:00');
  l.comecar(a.id, as('09:00'));
  l.encaixar({ tarefa: b.id, ini: as('10:00'), fim: as('10:30') }, agora);
  assert.equal(l.aberto.tarefa, a.id);
  assert.equal(l.aberto.ini, as('10:30'));
  assert.equal(l.porTarefa(DIA, agora).get(a.id), min(150));
  const r = l.encaixar({ id: l.aberto.id, tarefa: a.id, ini: as('10:20'), fim: null }, agora);
  assert.equal(r.mexidos[0].como, 'fim');
  assert.equal(l.aberto.ini, as('10:20'));
});

test('lista: mover, concluir, apagar e desfazer', () => {
  const l = new Livro(), nomes = () => l.d.tarefas.map((t) => t.nome).join('');
  const [a, b, c] = ['A', 'B', 'C'].map((n) => l.adicionar(n, 0));
  assert.equal(nomes(), 'CBA');
  l.mover(a.id, 0); assert.equal(nomes(), 'ACB');
  l.mover(a.id, 2); assert.equal(nomes(), 'CBA');
  l.comecar(b.id, as('09:00')); l.concluir(b.id, true, as('09:30'));
  assert.equal(l.aberto, null);
  l.mover(c.id, 1); assert.deepEqual(l.d.tarefas.filter((t) => !t.feita).map((t) => t.nome), ['A', 'C']);
  l.marcarLancada(DIA, b.id, true); assert.ok(l.lancada(DIA, b.id));
  const foto = l.foto();
  l.apagarTarefa(b.id);
  assert.equal(l.total(DIA, as('10:00')), 0); assert.deepEqual(l.d.lancadas, {});
  l.voltar(foto); assert.equal(l.total(DIA, as('10:00')), min(30));
  l.comecar(b.id, as('10:00')); assert.equal(l.tarefa(b.id).feita, false, 'começar reabre');
});

test('vão livre: sugere o buraco mais recente', () => {
  const l = new Livro(), a = l.adicionar('A', 0);
  l.comecar(a.id, as('09:00')); l.parar(as('10:00')); l.comecar(a.id, as('11:00'));
  assert.deepEqual(l.vaoLivre(DIA, as('12:00')), { ini: as('10:00'), fim: as('11:00') });
  l.parar(as('12:00'));
  assert.deepEqual(l.vaoLivre(DIA, as('12:40')), { ini: as('12:00'), fim: as('12:40') });
});

test('guardar: volta igual, e o que não dá para ler fica de lado em vez de sumir', () => {
  const l = new Livro(), a = l.adicionar('A', 0); l.comecar(a.id, as('09:00'));
  const c = caixa(); assert.ok(guardar(l.d, c)); assert.deepEqual(ler(c), l.d);
  const ruim = caixa({ tiktimetask: '{quebrado' });
  assert.equal(ler(ruim), null); assert.equal(ruim.m.get('tiktimetask:nao-consegui-ler'), '{quebrado');
  assert.equal(guardar(l.d, { setItem() { throw new Error('cheio'); } }), false);
  assert.equal(conferir({ versao: 99, tarefas: [], periodos: [] }), null);
  const sujo = conferir({ ...vazio(), tarefas: [{ id: 'x', nome: 'X', cor: 77 }, { id: 'x', nome: 'repetida' }, { nome: 'sem id' }],
    periodos: [{ id: '1', tarefa: 'x', ini: 10, fim: null }, { id: '2', tarefa: 'x', ini: 20, fim: null }, { id: '3', tarefa: 'nenhuma', ini: 1, fim: 2 }, { id: '4', tarefa: 'x', ini: 9, fim: 3 }] });
  assert.deepEqual([sujo.tarefas.length, sujo.tarefas[0].cor, sujo.periodos.map((p) => p.fim)], [1, 0, [20, null]]);
});

test('para fora: texto com abas e planilha que não vira fórmula', () => {
  const l = new Livro(), a = l.adicionar('=SOMA(1;2)', 0), b = l.adicionar('Daily', 0);
  l.comecar(a.id, as('09:00')); l.comecar(b.id, as('09:20')); l.parar(as('09:35'));
  l.marcarLancada(DIA, b.id, true);
  assert.equal(textoDoDia(l, DIA, as('18:00')), 'Tarefa\tTempo\tSGP\n=SOMA(1;2)\t00:20:00\t0,4\nDaily\t00:15:00\t0,25');
  assert.equal(planilha(l, as('18:00')), '\ufeffData;Tarefa;Tempo;SGP;Lançada;Períodos\r\n22/12/2026;"\'=SOMA(1;2)";00:20:00;0,4;não;09:00-09:20\r\n22/12/2026;Daily;00:15:00;0,25;sim;09:20-09:35\r\n');
});
