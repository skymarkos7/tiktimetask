// A lista de tarefas: começar, ordenar, mudar, concluir e marcar o que já foi lançado no SGP.

import { AREIAS } from '../areia/cores.js';
import { relogio } from '../conta/tempo.js';
import { escrever, sgp } from '../conta/sgp.js';
import { textoDoDia } from '../conta/guardado.js';
import { avisar } from './aviso.js';
import { $, beiradas, el, escrita, icone } from './util.js';

export function montarTarefas(app) {
  const lista = $('lista'), feitas = $('lista-concluidas'), campo = $('campo'), dica = $('dica'), soma = $('soma');
  const linhas = new Map(), esmaecer = beiradas(lista);
  let aberta = null, recente = null;

  // ------------------------------------------------------------ acrescentar

  $('nova').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = campo.value;
    if (nome.trim()) {
      app.hojeMesmo();
      const t = app.mudar((l) => l.adicionar(nome, app.agora()));
      recente = t.id; campo.value = '';
      linhas.get(t.id)?.li.classList.add('nova');
      lista.scrollTop = 0;
      app.falar(`${t.nome} entrou na lista.`);
    } else if (recente && app.livro.tarefa(recente) && app.livro.aberto?.tarefa !== recente) { app.comecar(recente); recente = null; }
    aconselhar();
  });
  const aconselhar = () => {
    const t = recente && app.livro.tarefa(recente);
    escrita(dica, t && !campo.value && document.activeElement === campo && app.livro.aberto?.tarefa !== recente && matchMedia('(hover: hover)').matches ? `Enter de novo começa a contar “${t.nome}”.` : '');
  };
  for (const ev of ['input', 'focus', 'blur']) campo.addEventListener(ev, aconselhar);

  // ------------------------------------------------------------ uma linha

  function criar(t) {
    const id = t.id, qual = () => app.livro.tarefa(id);
    const botao = el('button', { type: 'button', class: 'areia', onclick: () => app.alternar(id) }, icone('comecar'), icone('pausar'));
    const nome = el('button', { type: 'button', class: 'nome', 'aria-expanded': 'false', onclick: (e) => e.detail < 2 && abrir(aberta === id ? null : id), ondblclick: () => abrir(id, true) });
    const valor = el('span'), tempo = el('span', { class: 'tempo' });
    const lanca = el('button', { type: 'button', class: 'sgp', onclick: () => app.mudar((l) => l.marcarLancada(app.dia, id, !l.lancada(app.dia, id))) }, el('i', {}, icone('certo')), valor);
    const alca = el('span', { class: 'alca', 'aria-hidden': 'true', title: 'Arrastar para mudar a ordem' });
    const li = el('li', { dados: { id }, onpointerenter: (e) => e.pointerType === 'mouse' && app.focar({ tarefa: id }), onpointerleave: () => app.focar(null) }, alca, botao, nome, lanca, tempo);
    alca.addEventListener('pointerdown', (e) => arrastar(e, id));
    nome.addEventListener('keydown', (e) => {
      if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault(); mover(id, e.key === 'ArrowUp' ? -1 : 1); nome.focus();
    });
    return { li, botao, nome, lanca, valor, tempo, qual, gaveta: null };
  }

  function pintarLinha(l, t, ms) {
    const a = AREIAS[t.cor], conta = app.livro.aberto?.tarefa === t.id, v = sgp(ms), lancada = app.livro.lancada(app.dia, t.id);
    l.li.classList.toggle('contando', conta); l.li.classList.toggle('feita', t.feita); l.li.classList.toggle('aberta', aberta === t.id);
    l.li.style.setProperty('--cor', a.cor); l.li.style.setProperty('--tinta-cor', a.tinta);
    l.botao.classList.toggle('contando', conta);
    l.botao.setAttribute('aria-label', `${conta ? 'Pausar' : 'Começar'} ${t.nome}`);
    escrita(l.nome, t.nome); l.nome.setAttribute('aria-expanded', String(aberta === t.id));
    escrita(l.tempo, ms ? relogio(ms) : '');
    l.lanca.hidden = !ms;
    escrita(l.valor, escrever(v));
    l.lanca.setAttribute('aria-pressed', String(lancada));
    l.lanca.setAttribute('aria-label', `${t.nome}: ${escrever(v)} no SGP, ${lancada ? 'lançada' : 'falta lançar'}`);
    l.lanca.title = lancada ? 'Já lançada no SGP' : 'Marcar como lançada no SGP';
  }

  // ------------------------------------------------------------ a gaveta de cada tarefa

  function abrir(id, noNome = false) {
    const antes = aberta && linhas.get(aberta);
    aberta = id;
    if (antes?.gaveta) { antes.gaveta.remove(); antes.gaveta = null; }
    const l = id && linhas.get(id);
    if (l) { l.gaveta = gaveta(id); l.li.append(l.gaveta); }
    desenhar();
    if (l && noNome) { const i = l.gaveta.querySelector('input'); i.focus(); i.select(); }
    // só rola depois do tempo de um clique duplo, para a linha não fugir de baixo do mouse
    if (l) setTimeout(() => l.gaveta?.scrollIntoView({ block: 'nearest' }), noNome ? 0 : 320);
  }

  function gaveta(id) {
    const t = app.livro.tarefa(id);
    const nome = el('input', { type: 'text', maxlength: 120, value: t.nome, 'aria-label': 'Nome da tarefa', autocomplete: 'off' });
    const gravar = () => { if (nome.value.trim() && nome.value.trim() !== app.livro.tarefa(id)?.nome) app.mudar((l) => l.renomear(id, nome.value)); };
    nome.addEventListener('change', gravar);
    nome.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); gravar(); abrir(null); linhas.get(id)?.nome.focus(); }
      if (e.key === 'Escape') { e.stopPropagation(); nome.value = t.nome; abrir(null); linhas.get(id)?.nome.focus(); }
    });
    const cores = el('fieldset', { class: 'cores' }, el('legend', {}, 'Cor da areia'), AREIAS.map((a, i) => el('label', { title: a.nome, estilo: { '--cor': a.cor } },
      el('input', { type: 'radio', name: `cor-${id}`, value: i, checked: i === t.cor, 'aria-label': a.nome, onchange: () => app.mudar((l) => l.pintar(id, i)) }), el('span'))));
    const sair = (f, texto) => () => { const alvo = app.livro.tarefa(id).nome; aberta = null; app.mudar(f, texto(alvo)); };
    const g = el('div', { class: 'gaveta' }, nome, cores, el('div', { class: 'botoes' },
      !t.feita && [el('button', { type: 'button', onclick: () => mover(id, -1) }, 'Subir'), el('button', { type: 'button', onclick: () => mover(id, 1) }, 'Descer')],
      el('button', { type: 'button', onclick: sair((l) => l.concluir(id, !t.feita, app.agora()), (n) => (t.feita ? `${n} voltou para a lista.` : `${n} concluída.`)) }, t.feita ? 'Reabrir' : 'Concluir'),
      el('button', { type: 'button', class: 'perigo', onclick: sair((l) => l.apagarTarefa(id), (n) => `${n} apagada, com todo o tempo dela.`) }, 'Apagar')));
    return g;
  }

  // ------------------------------------------------------------ ordem

  const abertas = () => app.livro.d.tarefas.filter((t) => !t.feita);
  function mover(id, passo) {
    const i = abertas().findIndex((t) => t.id === id), para = i + passo;
    if (para < 0 || para >= abertas().length) return;
    app.mudar((l) => l.mover(id, para));
    app.falar(`${app.livro.tarefa(id).nome}: posição ${para + 1} de ${abertas().length}.`);
  }
  function arrastar(e, id) {
    if (e.button || app.livro.tarefa(id).feita) return;
    e.preventDefault();
    if (aberta) abrir(null);
    const itens = [...lista.children].filter((li) => !li.classList.contains('feita')), eu = linhas.get(id).li, de = itens.indexOf(eu);
    const caixas = itens.map((li) => li.getBoundingClientRect()), vista = lista.getBoundingClientRect(), y0 = e.clientY, rolado = lista.scrollTop;
    let para = de;
    eu.classList.add('na-mao');
    eu.setPointerCapture(e.pointerId);
    const anda = (ev) => {
      if (ev.clientY < vista.top + 24) lista.scrollTop -= 9; else if (ev.clientY > vista.bottom - 24) lista.scrollTop += 9;
      const dy = ev.clientY - y0 + lista.scrollTop - rolado, meio = (c) => c.top + c.height / 2;
      para = de + caixas.filter((c, i) => i > de && meio(c) < caixas[de].bottom + dy).length - caixas.filter((c, i) => i < de && meio(c) > caixas[de].top + dy).length;
      eu.style.transform = `translateY(${dy}px)`;
      itens.forEach((li, i) => { if (i !== de) li.style.transform = i > de && i <= para ? `translateY(${-caixas[de].height}px)` : i < de && i >= para ? `translateY(${caixas[de].height}px)` : ''; });
    };
    const solta = () => {
      eu.removeEventListener('pointermove', anda); eu.removeEventListener('pointerup', solta); eu.removeEventListener('pointercancel', solta);
      eu.classList.remove('na-mao'); itens.forEach((li) => { li.style.transform = ''; });
      if (para !== de) app.mudar((l) => l.mover(id, para));
    };
    eu.addEventListener('pointermove', anda); eu.addEventListener('pointerup', solta); eu.addEventListener('pointercancel', solta);
  }

  // ------------------------------------------------------------ desenhar

  function desenhar() {
    const { livro, dia, hoje } = app, agora = app.agora(), somas = livro.porTarefa(dia, agora);
    const noDia = livro.d.tarefas.filter((t) => (dia === hoje && !t.feita) || somas.has(t.id));
    noDia.sort((a, b) => a.feita - b.feita);
    const guardadas = dia === hoje ? livro.d.tarefas.filter((t) => t.feita && !somas.has(t.id)) : [];
    const vivas = new Set([...noDia, ...guardadas].map((t) => t.id));
    for (const [id, l] of linhas) if (!vivas.has(id)) { l.li.remove(); linhas.delete(id); if (aberta === id) aberta = null; }
    const por = (caixa, tarefas) => tarefas.forEach((t, i) => {
      if (!linhas.has(t.id)) linhas.set(t.id, criar(t));
      const l = linhas.get(t.id);
      if (caixa.children[i] !== l.li) {
        const foco = l.li.contains(document.activeElement) ? document.activeElement : null;
        caixa.insertBefore(l.li, caixa.children[i] ?? null); foco?.focus();
      }
      if (l.gaveta && aberta !== t.id) { l.gaveta.remove(); l.gaveta = null; }
      pintarLinha(l, t, somas.get(t.id) ?? 0);
    });
    por(lista, noDia); por(feitas, guardadas);
    $('concluidas').hidden = !guardadas.length;
    escrita($('concluidas').firstElementChild, `Concluídas (${guardadas.length})`);
    $('cabeca').hidden = !somas.size;
    soma.hidden = !somas.size;
    if (somas.size) {
      const faltam = [...somas.keys()].filter((id) => !livro.lancada(dia, id)).length;
      const pe = [el('button', { type: 'button', onclick: copiar }, 'Copiar o dia'), el('span', { class: 'falta' }, faltam ? `${faltam} para lançar` : 'tudo lançado'), el('strong', { class: 'v-sgp' }), el('strong', { class: 'v-tempo' })];
      const foco = soma.contains(document.activeElement);
      soma.replaceChildren(...pe); if (foco) pe[0].focus();
      somar(somas);
    }
    aconselhar(); esmaecer();
  }
  function somar(somas) {
    let ms = 0, v = 0;
    for (const x of somas.values()) { ms += x; v += sgp(x); }
    escrita(soma.querySelector('.v-sgp'), escrever(v)); escrita(soma.querySelector('.v-tempo'), relogio(ms));
  }
  function tique() {
    const id = app.livro.aberto?.tarefa;
    if (!id || app.dia !== app.hoje) return;
    const somas = app.livro.porTarefa(app.dia, app.agora()), l = linhas.get(id);
    if (l) { const ms = somas.get(id) ?? 0; escrita(l.tempo, relogio(ms)); escrita(l.valor, escrever(sgp(ms))); }
    if (!soma.hidden) somar(somas);
  }
  async function copiar() {
    try { await navigator.clipboard.writeText(textoDoDia(app.livro, app.dia, app.agora())); avisar('Dia copiado: tarefa, tempo e SGP. É só colar.'); } catch { avisar('O navegador não deixou copiar. Baixe a planilha em Ajustes.'); }
  }

  return { desenhar, tique, fechar: () => { if (!aberta) return false; const id = aberta; abrir(null); linhas.get(id)?.nome.focus(); return true; }, naPosicao: (i) => lista.querySelectorAll('li:not(.feita)')[i]?.dataset.id, focarCampo: () => campo.focus() };
}
