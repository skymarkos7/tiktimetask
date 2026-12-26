// O que está contando agora: a tarefa, o cronômetro grande e o botão de pausar.

import { AREIAS } from '../areia/cores.js';
import { curto, diaDe, hora, relogio } from '../conta/tempo.js';
import { $, el, escrita, icone } from './util.js';

export function montarAgora(app) {
  const caixa = $('agora');
  const botao = el('button', { type: 'button', class: 'areia grande', onclick: () => app.alternar(botao.dataset.id) }, icone('comecar'), icone('pausar'));
  const nome = el('p', { class: 'nome' }), desde = el('p', { class: 'desde' });
  const tempo = el('p', { class: 'cronometro', role: 'timer', 'aria-live': 'off' });
  let modo = '';

  function desenhar() {
    const { livro } = app, p = livro.aberto, t = p ? livro.tarefa(p.tarefa) : livro.ultima ?? livro.d.tarefas.find((x) => !x.feita);
    const novo = app.primeira ? 'primeira' : t ? 'tarefa' : 'nada';
    if (novo !== modo) {
      modo = novo; caixa.className = novo;
      caixa.replaceChildren(...(novo === 'tarefa' ? [el('div', { class: 'quem' }, botao, el('div', {}, nome, desde)), tempo]
        : [el('p', { class: 'convite' }, novo === 'primeira' ? 'Cada tarefa é uma cor de areia. Enquanto você trabalha, ela cai na garrafa.' : 'Nenhuma tarefa na lista.')]));
    }
    if (novo !== 'tarefa') return;
    const a = AREIAS[t.cor];
    botao.dataset.id = t.id; botao.style.setProperty('--cor', a.cor); botao.style.setProperty('--tinta-cor', a.tinta);
    botao.classList.toggle('contando', !!p);
    botao.setAttribute('aria-label', `${p ? 'Pausar' : livro.ultima ? 'Continuar' : 'Começar'} ${t.nome}`);
    caixa.classList.toggle('parado', !p);
    escrita(nome, t.nome);
    tique();
  }

  function tique() {
    if (modo !== 'tarefa') return;
    const { livro } = app, agora = app.agora(), p = livro.aberto, hoje = diaDe(agora);
    const id = botao.dataset.id;
    escrita(tempo, relogio(livro.porTarefa(hoje, agora).get(id) ?? 0));
    if (p) {
      const vez = agora - p.ini, ontem = diaDe(p.ini) !== hoje;
      escrita(desde, `desde ${ontem ? 'ontem, ' : ''}${hora(p.ini)}${livro.doDia(hoje, agora).filter((x) => x.tarefa === id).length > 1 ? `, há ${curto(vez)}` : ''}`);
    } else {
      const u = livro.d.periodos.filter((x) => x.tarefa === id).reduce((m, x) => Math.max(m, x.fim), 0);
      escrita(desde, !u ? 'ainda não começou' : diaDe(u) === hoje ? `parada desde ${hora(u)}` : 'parada');
    }
  }
  return { desenhar, tique };
}
