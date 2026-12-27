import test from 'node:test';
import assert from 'node:assert/strict';
import { comData, curto, diaDe, inicioDo, naHora, relogio, semanaDe, somarDias } from '../js/conta/tempo.js';
import { escrever, sgp, TABELA } from '../js/conta/sgp.js';
import { Livro, vazio } from '../js/conta/livro.js';
import { conferir, copia, guardar, ler, perdidos, planilha, textoDoDia, ultimoInstante } from '../js/conta/guardado.js';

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
  l.lancar(DIA, b.id, 0.5); assert.equal(l.lancado(DIA, b.id), 0.5);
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

test('horário digitado: a data é a que combina com o resto', () => {
  const ontem = '2026-12-21', amanha = '2026-12-23', manha = as('08:00', amanha);
  const digita = (de, ate, era, extra = {}) => { const r = comData(de, ate, era, { dia: DIA, agora: as('18:00', amanha), ...extra }); return [r.ini, r.fim]; };
  // esqueceu contando das 18:00 de um dia às 08:00 do outro, e corrige olhando qualquer um dos dois dias
  const noite = { ini: as('18:00') + 12_345, fim: manha };
  for (const dia of [DIA, amanha]) {
    assert.deepEqual(digita('18:00', '18:30', noite, { dia }), [noite.ini, as('18:30')], 'o fim volta para a véspera, e o começo fica com os segundos');
    assert.deepEqual(digita('07:00', '08:00', noite, { dia }), [as('07:00', amanha), manha]);
    assert.deepEqual(digita('17:00', '08:00', noite, { dia }), [as('17:00'), manha]);
  }
  assert.deepEqual(digita('17:30', '18:45', noite), [as('17:30'), as('18:45')]);
  assert.deepEqual(digita('17:30', '18:45', noite, { dia: amanha, agora: as('09:00', amanha) }), [as('17:30'), as('18:45')], 'na véspera, porque hoje ainda não chegou lá');
  assert.deepEqual(digita('18:00', '08:00', noite), [noite.ini, manha], 'nada mudou');
  // o que ainda conta não tem fim para corrigir
  assert.deepEqual(digita('19:15', '', { ini: noite.ini, fim: null }, { dia: amanha, agora: manha }), [as('19:15'), null]);
  // atravessar a meia-noite, sem virar um dia inteiro por engano
  const tarde = { ini: as('22:00'), fim: as('23:00') };
  assert.deepEqual(digita('22:00', '00:30', tarde), [as('22:00'), as('00:30', amanha)]);
  assert.deepEqual(digita('22:00', '00:00', tarde), [as('22:00'), as('00:00', amanha)]);
  assert.deepEqual(digita('22:00', '21:00', tarde), [as('22:00'), as('21:00')], 'fim antes do começo é recusado, não vira 23 horas');
  assert.deepEqual(digita('23:30', '23:00', tarde), [as('23:30'), as('23:00')]);
  // um período novo
  const vago = { ini: as('09:00'), fim: as('10:00') }, novo = { novo: true };
  assert.deepEqual(digita('14:00', '15:10', vago, novo), [as('14:00'), as('15:10')]);
  assert.deepEqual(digita('23:00', '00:40', vago, novo), [as('23:00'), as('00:40', amanha)]);
  assert.deepEqual(digita('23:00', '00:40', vago, { ...novo, agora: as('01:00') }), [as('23:00', ontem), as('00:40')], 'de madrugada, começou ontem');
  assert.ok(digita('', '10:00', vago, novo).some(Number.isNaN) && digita('09:00', '', vago, novo).some(Number.isNaN));
});

test('dia passado e vazio: a sugestão é uma hora daquele dia, nunca 25', () => {
  const l = new Livro(), a = l.adicionar('A', 0), agora = as('18:00', '2026-12-24');
  const v = l.vaoLivre(DIA, agora); assert.deepEqual(v, { ini: as('09:00'), fim: as('10:00') });
  l.encaixar({ tarefa: a.id, ...comData('09:00', '10:00', v, { dia: DIA, agora, novo: true }) }, agora);
  assert.equal(l.total(DIA, agora), min(60));
  assert.deepEqual(l.vaoLivre('2026-12-24', agora), { ini: as('17:30', '2026-12-24'), fim: agora });
});

test('o aparelho dormiu contando: a dúvida espera a resposta, e o que veio depois não se perde', () => {
  const comeca = () => { const l = new Livro(), a = l.adicionar('A', 0), b = l.adicionar('B', 0); l.comecar(a.id, as('17:00')); l.duvidar(as('18:00'), as('08:00', '2026-12-23')); return { l, a, b }; };
  const depois = (h) => as(h, '2026-12-23'), feitos = (l) => l.d.periodos.map((p) => [p.ini, p.fim]);
  { const { l } = comeca(), d = l.duvida(depois('08:01')); assert.ok(d);
    assert.equal(l.responder(d, false, depois('08:01')), null, 'respondeu na hora: só para');
    assert.deepEqual(feitos(l), [[as('17:00'), as('18:00')]]); assert.equal(l.duvida(depois('08:02')), null); }
  { const { l, b } = comeca(); l.comecar(b.id, depois('09:00')); const foto = l.foto();
    const d = l.duvida(depois('09:30')); assert.ok(d, 'trocar de tarefa não some com a pergunta');
    const resto = l.responder(d, false, depois('09:30'));
    assert.deepEqual(feitos(l), [[as('17:00'), as('18:00')], [depois('09:00'), null], [depois('08:00'), depois('09:00')]]); assert.equal(resto.ini, depois('08:00'));
    l.voltar(foto); assert.ok(l.duvida(depois('09:30')), 'desfazer traz a pergunta de volta'); }
  { const { l } = comeca(); l.responder(l.duvida(depois('10:00')), true, depois('10:00')); assert.deepEqual(feitos(l), [[as('17:00'), null]]); }
  { const { l } = comeca(); assert.equal(l.responder(l.duvida(depois('10:00')), false, depois('10:00')).fim, null, 'segue contando desde que voltou'); }
  { const { l } = comeca(); l.duvidar(depois('12:00'), depois('14:00')); l.responder(l.duvida(depois('15:00')), false, depois('15:00'));
    l.responder(l.duvida(depois('15:00')), false, depois('15:00'));
    assert.deepEqual(feitos(l), [[as('17:00'), as('18:00')], [depois('08:00'), depois('12:00')], [depois('14:00'), null]], 'dormiu duas vezes, duas perguntas'); }
  { const { l } = comeca(); l.parar(depois('08:30')); const p = l.d.periodos[0]; l.encaixar({ id: p.id, tarefa: p.tarefa, ini: p.ini, fim: as('17:50') }, depois('08:31'));
    assert.equal(l.duvida(depois('08:32')), null, 'corrigiu à mão: não há mais o que perguntar'); }
  const { l } = comeca(); assert.deepEqual(conferir(JSON.parse(l.foto())).duvidas, l.d.duvidas, 'fechar e abrir a página não apaga a pergunta');
});

test('lançada: vale o quanto foi lançado, e trabalhar mais depois volta a pedir', () => {
  const l = new Livro(), a = l.adicionar('A', 0); l.comecar(a.id, as('09:00'));
  assert.equal(l.porLancar(DIA, a.id, min(60)), 1);
  l.lancar(DIA, a.id, sgp(min(60))); assert.equal(l.porLancar(DIA, a.id, min(60)), 0);
  assert.equal(l.porLancar(DIA, a.id, min(75)), 0.25); assert.equal(l.porLancar(DIA, a.id, min(45)), -0.25);
  l.parar(as('10:15')); assert.match(planilha(l, as('18:00')), /;falta 0,25;/);
  l.lancar(DIA, a.id, 1.5); assert.match(planilha(l, as('18:00')), /;0,25 a mais;/);
  l.lancar(DIA, a.id, 0); assert.deepEqual(l.d.lancadas, {});
  assert.deepEqual(conferir({ ...l.d, lancadas: { [DIA]: { [a.id]: 1, outra: 1, [`${a.id}x`]: 'sim' }, ontem: { [a.id]: 1 } } }).lancadas, { [DIA]: { [a.id]: 1 } });
});

test('cópia: diz até quando sabe, e conta o que não deu para ler', () => {
  const l = new Livro(), a = l.adicionar('A', 0); l.comecar(a.id, as('09:00'));
  const bruto = JSON.parse(copia(l, as('11:00'))), d = conferir(bruto);
  assert.deepEqual(d, l.d); assert.equal(ultimoInstante(bruto, d), as('11:00')); assert.deepEqual(perdidos(bruto, d), { tarefas: 0, periodos: 0 });
  delete bruto.salvaEm; assert.equal(ultimoInstante(bruto, d), as('09:00'), 'cópia sem a hora: até onde houver registro');
  bruto.periodos.push({ id: 'ruim', tarefa: a.id, ini: 'ontem', fim: 5 }, null); bruto.tarefas.push({ id: 'z' });
  assert.deepEqual(perdidos(bruto, conferir(bruto)), { tarefas: 1, periodos: 2 });
});

test('guardar: volta igual, e o que não dá para ler fica de lado em vez de sumir', () => {
  const l = new Livro(), a = l.adicionar('A', 0); l.comecar(a.id, as('09:00'));
  const c = caixa(); assert.ok(guardar(l.d, c)); assert.deepEqual(ler(c), l.d);
  const ruim = caixa({ tiktimetask: '{quebrado' });
  assert.equal(ler(ruim), null); assert.equal(ruim.m.get('tiktimetask:nao-consegui-ler'), '{quebrado');
  const furado = caixa({ tiktimetask: JSON.stringify({ ...l.d, periodos: [...l.d.periodos, { id: 'x', tarefa: 'nenhuma', ini: 1, fim: 2 }] }) });
  assert.deepEqual(ler(furado), l.d); assert.ok(furado.m.has('tiktimetask:nao-consegui-ler'), 'um pedaço ilegível também não some');
  assert.equal(guardar(l.d, { setItem() { throw new Error('cheio'); } }), false);
  assert.equal(conferir({ versao: 99, tarefas: [], periodos: [] }), null);
  const sujo = conferir({ ...vazio(), tarefas: [{ id: 'x', nome: 'X', cor: 77 }, { id: 'x', nome: 'repetida' }, { nome: 'sem id' }],
    periodos: [{ id: '1', tarefa: 'x', ini: 10, fim: null }, { id: '2', tarefa: 'x', ini: 20, fim: null }, { id: '3', tarefa: 'nenhuma', ini: 1, fim: 2 }, { id: '4', tarefa: 'x', ini: 9, fim: 3 }] });
  assert.deepEqual([sujo.tarefas.length, sujo.tarefas[0].cor, sujo.periodos.map((p) => p.fim)], [1, 0, [20, null]]);
});

test('para fora: texto com abas e planilha que não vira fórmula', () => {
  const l = new Livro(), a = l.adicionar('=SOMA(1;2)', 0), b = l.adicionar('Daily', 0);
  l.comecar(a.id, as('09:00')); l.comecar(b.id, as('09:20')); l.parar(as('09:35'));
  l.lancar(DIA, b.id, 0.25);
  assert.equal(textoDoDia(l, DIA, as('18:00')), 'Tarefa\tTempo\tSGP\n=SOMA(1;2)\t00:20:00\t0,4\nDaily\t00:15:00\t0,25');
  assert.equal(planilha(l, as('18:00')), '\ufeffData;Tarefa;Tempo;SGP;Lançada;Períodos\r\n22/12/2026;"\'=SOMA(1;2)";00:20:00;0,4;não;09:00-09:20\r\n22/12/2026;Daily;00:15:00;0,25;sim;09:20-09:35\r\n');
});
