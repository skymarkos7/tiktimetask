// O histórico do dia: um período por linha, o mais novo em cima, na mesma ordem das camadas da garrafa.

import { AREIAS } from '../areia/cores.js';
import { comData, curto, diaDe, hora, porExtenso, somarDias } from '../conta/tempo.js';
import { $, beiradas, el, escrita } from './util.js';

const ERROS = {
  horario: () => 'Preencha os dois horários.',
  ordem: () => 'O fim precisa ser depois do começo.',
  futuro: () => 'Esse horário ainda não chegou.',
  tarefa: () => 'Escolha uma tarefa.',
  cobre: (l, p) => `Isso passa por cima de ${l.tarefa(p.tarefa).nome}, das ${hora(p.ini)}${p.fim ? ` às ${hora(p.fim)}` : ' em diante'}. Mude ou apague esse período antes.`,
};

export function montarHistorico(app) {
  const lista = $('periodos'), mais = $('acrescentar'), linhas = new Map();
  const esmaecer = beiradas(lista);
  let aberto = null, noDia = ''; // id do período aberto, ou 'novo', e o dia em que foi aberto

  mais.addEventListener('click', () => abrir(aberto === 'novo' ? null : 'novo'));
  lista.addEventListener('scroll', () => app.garrafa?.fios(), { passive: true });

  function criar(id) {
    const nome = el('span', { class: 'nome' }), quando = el('span', { class: 'quando' }), dura = el('span', { class: 'dura' });
    const botao = el('button', { type: 'button', class: 'periodo', 'aria-expanded': 'false', onclick: () => !app.primeira && abrir(aberto === id ? null : id) }, el('i'), nome, dura, quando);
    const li = el('li', { dados: { id }, onpointerenter: (e) => e.pointerType === 'mouse' && app.focar({ periodo: id }), onpointerleave: () => app.focar(null), onfocusin: () => app.focar({ periodo: id }), onfocusout: () => app.focar(null) }, botao);
    return { li, botao, nome, quando, dura, forma: null };
  }

  function abrir(id) {
    for (const l of linhas.values()) if (l.forma) { l.forma.remove(); l.forma = null; }
    lista.querySelector('li.novo')?.remove();
    aberto = id; noDia = app.dia;
    if (id === 'novo') {
      const v = app.livro.vaoLivre(app.dia, app.agora()), u = app.livro.ultima ?? app.livro.d.tarefas[0];
      const li = el('li', { class: 'novo aberta' }, forma({ id: null, tarefa: u.id, ini: v.ini, fim: v.fim }));
      lista.prepend(li);
    } else if (id && linhas.has(id)) { const l = linhas.get(id); l.forma = forma(app.livro.periodo(id)); l.li.append(l.forma); }
    desenhar();
    const f = lista.querySelector('form');
    if (f) { f.scrollIntoView({ block: 'nearest' }); f.querySelector('input').focus(); }
    app.garrafa?.fios();
  }

  const qualDia = (ms) => { const d = diaDe(ms), e = porExtenso(d); return d === app.hoje ? 'hoje' : d === somarDias(app.hoje, -1) ? 'ontem' : `${e.semana}, dia ${e.dia}`; };
  /** 'De ontem, 23:30, até hoje, 00:40: 1h10.' */
  function porInteiro(ini, fim, conta) {
    const de = qualDia(ini), ate = qualDia(fim), horas = conta ? 'até agora' : de === ate ? '' : `até ${ate}, ${hora(fim)}`;
    return horas ? `De ${de}, ${hora(ini)}, ${horas}: ${curto(fim - ini)}.` : `${de[0].toUpperCase()}${de.slice(1)}, das ${hora(ini)} às ${hora(fim)}: ${curto(fim - ini)}.`;
  }

  function forma(p) {
    const era = { ini: p.ini, fim: p.fim }, conta = p.fim === null;
    const de = el('input', { type: 'time', value: hora(p.ini), required: true }), ate = el('input', { type: 'time', value: conta ? '' : hora(p.fim), required: !conta, disabled: conta });
    const qual = el('select', {}, app.livro.d.tarefas.map((t) => el('option', { value: t.id, selected: t.id === p.tarefa }, t.nome)));
    const erro = el('p', { class: 'erro', role: 'alert' }), datas = el('p', { class: 'datas', 'aria-live': 'polite' });
    const nomeDe = (id) => app.livro.tarefa(id).nome;
    const digitado = () => comData(de.value, ate.value, era, { dia: app.dia, agora: app.agora(), novo: !p.id });
    // quando o período não cabe no dia da tela, a data aparece por extenso antes de salvar
    const datar = () => {
      const { ini, fim } = digitado(), f = fim ?? app.agora();
      escrita(erro, '');
      escrita(datas, f > ini && f <= app.agora() && (diaDe(ini) !== app.dia || diaDe(f - 1) !== app.dia) ? porInteiro(ini, f, conta) : '');
    };
    const f = el('form', { class: 'gaveta', novalidate: true, oninput: datar, onsubmit: (e) => {
      e.preventDefault();
      const r = app.tentar((l) => l.encaixar({ id: p.id, tarefa: qual.value, ...digitado() }, app.agora()), (r) => {
        const m = r.mexidos[0], nome = nomeDe(qual.value);
        if (!m) return p.id ? `${nome}: período corrigido.` : `${nome}: período acrescentado.`;
        return m.como === 'dividiu' ? `${nomeDe(m.tarefa)} foi dividida em duas para caber ${nome}.` : `${nomeDe(m.tarefa)} agora ${m.como === 'fim' ? 'vai até' : 'começa às'} ${hora(m.em)}.`;
      });
      if (r.erro) { escrita(erro, ERROS[r.erro](app.livro, r.periodo)); return; }
      const volta = r.periodo.id; abrir(null); (linhas.get(volta)?.botao ?? mais).focus();
    } },
    el('div', { class: 'horas' }, el('label', {}, 'Das ', de), el('label', {}, 'às ', conta ? el('span', {}, 'agora') : ate)), datas,
    app.livro.d.tarefas.length > 1 || !p.id ? el('label', { class: 'da-tarefa' }, 'Tarefa ', qual) : qual,
    erro,
    el('div', { class: 'botoes' }, el('button', { type: 'submit', class: 'forte' }, p.id ? 'Salvar' : 'Acrescentar'), el('button', { type: 'button', onclick: () => fechar() }, 'Cancelar'),
      p.id && el('button', { type: 'button', class: 'perigo', onclick: () => { aberto = null; app.mudar((l) => l.apagarPeriodo(p.id), `Período de ${nomeDe(p.tarefa)} apagado.`); } }, 'Apagar')));
    qual.hidden = app.livro.d.tarefas.length <= 1 && !!p.id;
    datar();
    f.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } });
    return f;
  }
  function trocarForma(l, p) {
    const velha = l.forma, foco = velha.contains(document.activeElement);
    l.forma = forma(p); velha.replaceWith(l.forma);
    const [de] = velha.querySelectorAll('input'), [novoDe] = l.forma.querySelectorAll('input');
    if (de.value !== de.defaultValue) { novoDe.value = de.value; l.forma.dispatchEvent(new Event('input')); }
    if (foco) novoDe.focus();
  }
  function fechar() {
    if (!aberto) return false;
    const era = aberto; abrir(null);
    (era === 'novo' ? mais : linhas.get(era)?.botao)?.focus();
    return true;
  }

  function desenhar() {
    const livro = app.mostrado, agora = app.agora(), periodos = livro.doDia(app.dia, agora).reverse(), vivos = new Set(periodos.map((p) => p.id));
    if (aberto && (noDia !== app.dia || (aberto !== 'novo' && !vivos.has(aberto)))) aberto = null; // o formulário é do dia em que foi aberto
    if (aberto !== 'novo') lista.querySelector('li.novo')?.remove();
    mais.setAttribute('aria-expanded', String(aberto === 'novo'));
    for (const [id, l] of linhas) if (!vivos.has(id)) { l.li.remove(); linhas.delete(id); }
    const desvio = lista.querySelector('li.novo') ? 1 : 0;
    periodos.forEach((p, i) => {
      if (!linhas.has(p.id)) linhas.set(p.id, criar(p.id));
      const l = linhas.get(p.id), t = livro.tarefa(p.tarefa);
      if (lista.children[i + desvio] !== l.li) lista.insertBefore(l.li, lista.children[i + desvio] ?? null);
      l.li.style.setProperty('--cor', AREIAS[t.cor].cor);
      l.li.classList.toggle('contando', p.aberto); l.li.classList.toggle('aberta', aberto === p.id);
      l.li.dataset.tarefa = t.id;
      l.botao.setAttribute('aria-expanded', String(aberto === p.id));
      if (l.forma && aberto !== p.id) { l.forma.remove(); l.forma = null; }
      const inteiro = livro.periodo(p.id), conta = inteiro.fim === null;
      if (l.forma && l.contava !== conta) trocarForma(l, inteiro); // parou ou voltou a contar com o formulário aberto
      l.contava = conta;
      escrita(l.nome, t.nome); escrita(l.quando, `${hora(p.ini)} às ${p.aberto ? 'agora' : hora(p.fim)}`); escrita(l.dura, curto(p.fim - p.ini));
    });
    escrita($('t-historico'), app.primeira ? 'Um dia de exemplo' : app.dia === app.hoje ? 'Histórico do dia' : 'Histórico');
    mais.hidden = app.primeira || !app.livro.d.tarefas.length;
    $('historico').classList.toggle('vazio', !periodos.length && aberto !== 'novo');
    lista.dataset.vazio = app.dia === app.hoje ? 'Nada marcado hoje ainda.' : 'Nada marcado neste dia.';
    esmaecer();
  }
  function tique() {
    const p = app.livro.aberto, l = p && linhas.get(p.id);
    if (l && app.dia === app.hoje) escrita(l.dura, curto(app.agora() - Math.max(p.ini, new Date(app.agora()).setHours(0, 0, 0, 0))));
  }
  return { desenhar, tique, abrir, fechar, linhas };
}
