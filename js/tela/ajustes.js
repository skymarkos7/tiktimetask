// Os dois diálogos: a tabela do SGP e os ajustes (meta, tema, dados).

import { conferir, planilha } from '../conta/guardado.js';
import { escrever, TABELA } from '../conta/sgp.js';
import { avisar } from './aviso.js';
import { $, baixar, el } from './util.js';

export function montarAjustes(app) {
  const ajustes = $('ajustes'), tabela = $('tabela');
  for (const d of [ajustes, tabela]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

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
  $('baixar-copia').addEventListener('click', () => baixar(`tiktimetask-${app.hoje}.json`, JSON.stringify(app.livro.d, null, 1), 'application/json'));
  $('abrir-copia').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    let d = null;
    try { d = conferir(JSON.parse(await f.text())); } catch { /* não é uma cópia */ }
    ajustes.close();
    if (!d) { avisar('Esse arquivo não é uma cópia do TikTimeTask.'); return; }
    app.mudar((l) => { l.d = d; }, `Cópia aberta, com ${d.tarefas.length} ${d.tarefas.length === 1 ? 'tarefa' : 'tarefas'}. Ela entrou no lugar do que estava aqui.`);
  });
}
