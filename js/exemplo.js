// Dados de mentira, para mostrar a garrafa cheia a quem chega pela primeira vez e em ?exemplo. Nada disso é guardado.

import { Livro } from './conta/livro.js';
import { sgp } from './conta/sgp.js';
import { diaDe, inicioDo, MIN, semanaDe } from './conta/tempo.js';

const TAREFAS = ['Daily', 'Corrigir o login', 'Revisar o código do time', 'Reunião com o cliente', 'Responder e-mails', 'Relatório da semana', 'Estudar'];
// [tarefa, minutos trabalhados, minutos de folga antes]
const DIAS = [
  [[4, 22, 0], [1, 95, 4], [0, 15, 0], [1, 48, 2], [3, 60, 70], [2, 74, 5], [1, 66, 8], [4, 18, 3]],
  [[0, 15, 0], [2, 42, 3], [1, 120, 5], [5, 35, 64], [3, 50, 5], [1, 72, 10]],
  [[4, 30, 0], [0, 15, 5], [1, 64, 0], [6, 45, 5], [1, 58, 62], [2, 88, 6], [3, 40, 5], [5, 52, 4], [4, 12, 2]],
  [[0, 18, 0], [3, 75, 2], [1, 82, 5], [2, 36, 60], [1, 104, 5], [6, 40, 10]],
  [[4, 25, 0], [1, 70, 3], [0, 15, 2], [2, 55, 0], [3, 30, 66], [1, 47, 5], [5, 64, 4], [6, 28, 6]],
  [[6, 70, 0], [1, 45, 15]],
  [[6, 50, 0]],
];

/** Uma semana inteira até `agora`; a tarefa de agora fica contando. */
export function exemplo(agora) {
  const l = new Livro(), hoje = diaDe(agora), ids = TAREFAS.map((n) => l.adicionar(n, agora).id);
  const lancar = (dia, id) => l.lancar(dia, id, sgp(l.porTarefa(dia, agora).get(id) ?? 0));
  l.d.tarefas.reverse();
  semanaDe(hoje).forEach((dia, i) => {
    if (dia > hoje) return;
    const de = dia === hoje ? 4 : i;                       // hoje é sempre um dia cheio, mesmo que caia num domingo
    let t = inicioDo(dia) + 8 * 60 * MIN + 7 * MIN;
    if (dia === hoje) { const dura = DIAS[de].reduce((s, [, m, f]) => s + m + f, 0) * MIN; t = Math.max(inicioDo(dia), Math.min(t, agora - dura)); }
    for (const [k, m, f] of DIAS[de]) {
      t += f * MIN;
      const fim = Math.min(t + m * MIN, agora);
      if (fim - t >= MIN) l.d.periodos.push({ id: `${dia}-${l.d.periodos.length}`, tarefa: ids[k], ini: t, fim });
      t = fim;
    }
    if (dia < hoje) ids.slice(0, 5).forEach((id) => lancar(dia, id));
  });
  l.comecar(ids[1], agora - 12 * MIN < l.d.periodos.at(-1).fim ? agora - 1000 : agora - 12 * MIN - 34000);
  lancar(hoje, ids[0]); lancar(hoje, ids[4]);
  return l;
}
