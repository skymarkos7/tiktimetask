// Os dois diálogos: a tabela do SGP e os ajustes (meta, tema, dados).

import { conferir, copia, perdidos, planilha, ultimoInstante } from '../conta/guardado.js';
import { Livro } from '../conta/livro.js';
import { escrever, TABELA } from '../conta/sgp.js';
import { curto, diaDe, MIN, porExtenso } from '../conta/tempo.js';
import { avisar, calar } from './aviso.js';
import { $, baixar, el } from './util.js';

export function montarAjustes(app) {
  const ajustes = $('ajustes'), tabela = $('tabela'), troca = $('troca');
  for (const d of [ajustes, tabela, troca]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

  tabela.querySelector('tbody').append(...TABELA.map(({ minutos, valor }) => el('tr', {}, el('td', {}, minutos === 60 ? '1h' : `${minutos} min`), el('td', {}, escrever(valor)))));
  $('abrir-tabela').addEventListener('click', () => tabela.showModal());

  $('meta').append(...Array.from({ length: 11 }, (_, i) => el('option', { value: i + 2 }, `${i + 2} horas`)));
  $('abrir-ajustes').addEventListener('click', () => {
    $('meta').value = app.livro.d.meta;
    ajustes.querySelector(`[name=tema][value=${app.livro.d.tema}]`).checked = true;
    const vazio = !app.livro.d.periodos.length;
    $('baixar-planilha').disabled = vazio; $('baixar-copia').disabled = !app.livro.d.tarefas.length;
    ajustes.showModal();
  });
  $('meta').addEventListener('change', (e) => app.mudar((l) => { l.d.meta = +e.target.value; }));
  $('tema').addEventListener('change', (e) => app.mudar((l) => { l.d.tema = e.target.value; }));

  $('baixar-planilha').addEventListener('click', () => baixar(`tiktimetask-${app.hoje}.csv`, planilha(app.livro, app.agora()), 'text/csv;charset=utf-8'));
  $('baixar-copia').addEventListener('click', () => baixar(`tiktimetask-${app.hoje}.json`, copia(app.livro, app.agora()), 'application/json'));
  $('abrir-copia').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    let bruto = null, d = null;
    try { bruto = JSON.parse(await f.text()); d = conferir(bruto); } catch { /* não é uma cópia */ }
    ajustes.close();
    if (!d || (bruto.tarefas.length && !d.tarefas.length)) { avisar('Esse arquivo não é uma cópia do TikTimeTask.'); return; }
    const { tarefas, periodos } = perdidos(bruto, d), fora = [tarefas && plural(tarefas, 'tarefa'), periodos && plural(periodos, 'período')].filter(Boolean).join(' e ');
    const abrir = () => app.mudar((l) => {
      l.d = d;
      // a cópia parou no tempo com uma tarefa contando: do instante dela até agora, quem sabe é a pessoa
      const de = l.aberto && Math.max(l.aberto.ini, ultimoInstante(bruto, d));
      if (l.aberto && app.agora() - de > 20 * MIN) l.duvidar(de, app.agora());
    }, `Cópia aberta: ${contagem(new Livro(d))}.${fora ? ` Ficaram de fora ${fora} que não deu para ler.` : ''}`);
    if (!app.livro.d.tarefas.length && !fora) { abrir(); return; }
    $('troca-texto').replaceChildren(
      el('p', {}, `Na cópia: ${contagem(new Livro(d))}.`), el('p', {}, app.livro.d.tarefas.length ? `Aqui: ${contagem(app.livro)}. Isso sai, e a cópia entra no lugar.` : ''),
      fora && el('p', { class: 'erro' }, `O arquivo está com defeito: ${fora} não deu para ler e ${tarefas + periodos === 1 ? 'fica' : 'ficam'} de fora.`));
    $('trocar').onclick = () => { troca.close(); abrir(); };
    calar(); troca.showModal();
  });

  const plural = (n, nome) => `${n} ${nome}${n === 1 ? '' : 's'}`;
  /** '12 tarefas e 84h30, de 2 de novembro a 24 de dezembro'. */
  function contagem(l) {
    const p = l.d.periodos, agora = app.agora(), ms = p.reduce((s, x) => s + Math.max(0, (x.fim ?? agora) - x.ini), 0);
    const data = (t) => { const e = porExtenso(diaDe(t)); return `${e.dia} de ${e.mes}`; };
    const de = p.length && data(Math.min(...p.map((x) => x.ini))), ate = p.length && data(Math.max(...p.map((x) => x.fim ?? agora)));
    return `${plural(l.d.tarefas.length, 'tarefa')}${p.length ? ` e ${curto(ms)}, ${de === ate ? `em ${de}` : `de ${de} a ${ate}`}` : ', sem tempo marcado'}`;
  }
}
