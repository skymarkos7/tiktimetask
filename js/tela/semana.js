// A semana na areia: uma garrafinha por dia, na mesma escala. Tocar numa abre aquele dia.

import { AREIAS } from '../areia/cores.js';
import { empilhar } from '../areia/garrafa.js';
import { pintarGarrafa, pintarIcone } from '../areia/pintura.js';
import { curto, porExtenso, semanaDe, somarDias } from '../conta/tempo.js';
import { $, el, escrita } from './util.js';

const L = 52, A = 88;

export function montarSemana(app) {
  const caixa = $('semana'), dpr = Math.min(3, Math.max(2, devicePixelRatio || 1));
  const seta = (n, rotulo, d) => { const b = el('button', { type: 'button', class: 'seta', 'aria-label': rotulo, onclick: () => app.irPara(somarDias(app.dia, n)) }); b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; return b; };
  const antes = seta(-7, 'Semana anterior', 'M14.5 5.5 8 12l6.5 6.5'), depois = seta(7, 'Semana seguinte', 'M9.5 5.5 16 12l-6.5 6.5');
  const dias = Array.from({ length: 7 }, () => {
    const tela = el('canvas', { width: L * dpr, height: A * dpr, 'aria-hidden': 'true' }), nome = el('span'), total = el('span', { class: 'total' });
    const botao = el('button', { type: 'button', class: 'garrafinha', onclick: () => app.irPara(botao.dataset.dia) }, tela, nome, total);
    return { botao, tela, nome, total, marca: '' };
  });
  caixa.append(antes, ...dias.map((d) => d.botao), depois);

  function desenhar() {
    const { mostrado: livro, hoje, dia } = app, agora = app.agora(), noite = app.noite, semana = semanaDe(dia);
    semana.forEach((d, i) => {
      const g = dias[i], periodos = livro.doDia(d, agora), ms = periodos.reduce((s, p) => s + p.fim - p.ini, 0), e = porExtenso(d);
      g.botao.dataset.dia = d;
      g.botao.disabled = d > hoje || app.primeira;
      if (d === dia) g.botao.setAttribute('aria-current', 'date'); else g.botao.removeAttribute('aria-current');
      g.botao.classList.toggle('hoje', d === hoje);
      escrita(g.nome, e.semana.slice(0, 3)); escrita(g.total, ms >= 60000 ? curto(ms) : '');
      g.botao.setAttribute('aria-label', `${e.texto}: ${ms ? curto(ms) : 'nada marcado'}`);
      const marca = `${noite}|${livro.d.meta}|${periodos.map((p) => `${livro.tarefa(p.tarefa).cor}:${Math.round((p.fim - p.ini) / 60000)}`).join()}`;
      if (marca === g.marca) return;
      g.marca = marca;
      const x = g.tela.getContext('2d'), u = (A * dpr - 4) / 3.95;
      x.clearRect(0, 0, g.tela.width, g.tela.height);
      pintarGarrafa(x, { cx: g.tela.width / 2, base: g.tela.height - 2, u, ...empilhar(periodos, (id) => livro.tarefa(id).cor, livro.d.meta), tampa: ms ? (d === hoje ? 'nada' : 'rolha') : 'nada', noite });
      if (d === hoje) icone(livro, periodos);
    });
    depois.disabled = semana[6] >= hoje; antes.disabled = app.primeira;
  }

  /** O ícone da aba é a garrafinha de hoje. */
  function icone(livro, periodos) {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    if (!periodos.length || app.primeira) return;
    pintarIcone(c.getContext('2d'), 64, periodos.map((p) => ({ cor: AREIAS[livro.tarefa(p.tarefa).cor].cor, parte: (p.fim - p.ini) / 3600000 / livro.d.meta })));
    const i = $('icone'); i.type = 'image/png'; i.href = c.toDataURL();
  }
  return { desenhar };
}
