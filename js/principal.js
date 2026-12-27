// Quem junta tudo: o livro, o relógio e as partes da tela.

import { Livro } from './conta/livro.js';
import { CHAVE, conferir, darSinal, guardar, ler, lerSinal } from './conta/guardado.js';
import { curto, diaDe, hora, MIN, porExtenso, relogio, somarDias } from './conta/tempo.js';
import { exemplo } from './exemplo.js';
import { avisar, avisando, calar } from './tela/aviso.js';
import { montarAgora } from './tela/agora.js';
import { montarAjustes } from './tela/ajustes.js';
import { montarGarrafa } from './tela/garrafa.js';
import { montarHistorico } from './tela/historico.js';
import { montarSemana } from './tela/semana.js';
import { montarTarefas } from './tela/tarefas.js';
import { $, el, grao, lugarDoFoco } from './tela/util.js';

const pedido = new URLSearchParams(location.search);
const deMentira = pedido.has('exemplo');                                   // ?exemplo: uma semana cheia, sem guardar nada
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escuro = matchMedia('(prefers-color-scheme: dark)');
const adianta = deMentira && Date.parse(pedido.get('agora')) - Date.now() || 0;

const app = {
  agora: () => Date.now() + adianta,
  livro: null, dia: '', hoje: '', noite: false,

  /** Primeira visita: ainda não há tarefa, e a garrafa mostra um dia de exemplo. */
  get primeira() { return !this.livro.d.tarefas.length; },
  /** O livro que a garrafa e o histórico mostram. */
  get mostrado() { return this.primeira ? (this.modelo ??= exemplo(this.agora())) : this.livro; },

  /** Toda mudança passa por aqui: muda, guarda, redesenha e, se vier um texto (pronto, ou feito do resultado), oferece desfazer. */
  mudar(f, texto = null) {
    const foto = texto && this.livro.foto(), foco = lugarDoFoco();
    const r = f(this.livro);
    if (avisando()) calar();
    salvar(); desenhar(); foco();
    if (texto) avisar(typeof texto === 'function' ? texto(r) : texto, () => this.desfazer(foto, foco));
    return r;
  },
  /** Como mudar, para o que pode ser recusado: com erro, nada acontece. */
  tentar(f, texto) {
    const foto = this.livro.foto(), foco = lugarDoFoco(), r = f(this.livro);
    if (r.erro) return r;
    salvar(); desenhar(); foco();
    avisar(texto(r), () => this.desfazer(foto, foco));
    return r;
  },
  desfazer(foto, foco) { this.livro.voltar(foto); salvar(); desenhar(); foco(); this.falar('Desfeito.'); },
  comecar(id) {
    this.hojeMesmo();
    this.mudar((l) => l.comecar(id, this.agora()));
    this.falar(`Contando ${this.livro.tarefa(id).nome}.`);
  },
  alternar(id) {
    const p = this.livro.aberto;
    if (p?.tarefa !== id) { this.comecar(id); return; }
    this.mudar((l) => l.parar(this.agora()));
    this.falar(`Parou. ${this.livro.tarefa(id).nome}: ${curto(this.livro.porTarefa(this.hoje, this.agora()).get(id) ?? 0)} hoje.`);
  },
  irPara(dia) {
    if (dia > this.hoje) dia = this.hoje;
    if (dia === this.dia || this.primeira) return;
    const foco = lugarDoFoco();
    this.dia = dia; desenhar(); foco();
  },
  hojeMesmo() { this.irPara(this.hoje); },
  abrirPeriodo(id) { this.historico.abrir(id); },
  focar(alvo) { this.garrafa?.focar(alvo); },
  falar(texto) { $('fala').textContent = texto; },
};
window.tiktimetask = app;

// -------------------------------------------------------------- guardar

let avisouCheio = false;
function salvar() {
  if (deMentira) return;
  if (!guardar(app.livro.d) && !avisouCheio) { avisouCheio = true; avisar('O navegador não está deixando guardar. Se fechar a página, o que mudou agora se perde.', null, 12000); }
}
// aberto em duas abas: a outra mudou, esta acompanha
addEventListener('storage', (e) => {
  if (e.key !== CHAVE || deMentira) return;
  let d = null;
  try { d = conferir(JSON.parse(e.newValue)); } catch { return; }
  if (d) { app.livro.d = d; calar(); desenhar(); }
});

// -------------------------------------------------------------- desenhar

let agoraMesmo, tarefas, semana;
function desenhar() {
  const t = app.livro.d.tema;
  app.noite = t === 'escuro' || (t === 'auto' && escuro.matches);
  document.documentElement.dataset.tema = app.noite ? 'escuro' : 'claro';
  document.querySelector('meta[name=theme-color]').content = app.noite ? '#1b4351' : '#b9e2e5';
  document.body.classList.toggle('primeira', app.primeira);
  const d = porExtenso(app.dia), rotulo = app.dia === app.hoje ? 'Hoje' : app.dia === somarDias(app.hoje, -1) ? 'Ontem' : null;
  $('dia-nome').replaceChildren(el('strong', {}, rotulo ?? d.semana), rotulo ? ` ${d.texto}` : ` ${d.dia} de ${d.mes}${d.ano === +app.hoje.slice(0, 4) ? '' : ` de ${d.ano}`}`);
  $('dia-antes').disabled = app.primeira; $('dia-depois').disabled = app.dia >= app.hoje; $('dia-hoje').hidden = app.dia === app.hoje;
  agoraMesmo.desenhar(); desenharPergunta(); tarefas.desenhar(); app.historico.desenhar(); semana.desenhar(); app.garrafa?.desenhar();
  titulo();
}
function titulo() {
  const p = app.livro.aberto;
  const novo = p ? `${relogio(app.livro.porTarefa(app.hoje, app.agora()).get(p.tarefa) ?? 0)} ${app.livro.tarefa(p.tarefa).nome} | TikTimeTask` : 'TikTimeTask';
  if (document.title !== novo) document.title = novo;
}

// -------------------------------------------------------------- relógio
// O tempo vem sempre da hora em que a tarefa começou. Se o navegador atrasar ou dormir, a próxima volta já mostra o certo.

let minuto = -1;
function volta() {
  const agora = app.agora(), hoje = diaDe(agora), p = app.livro.aberto;
  if (hoje !== app.hoje) { const noDia = app.dia === app.hoje; app.hoje = hoje; if (noDia) app.dia = hoje; desenhar(); }
  if (p) {
    conferirSalto(agora);
    titulo();
    if (!document.hidden) { agoraMesmo.tique(); tarefas.tique(); app.historico.tique(); app.garrafa?.tique(); }
  }
  const m = Math.floor(agora / MIN);
  if (m !== minuto && !document.hidden) { minuto = m; app.garrafa?.luz(); semana.desenhar(); }
  setTimeout(volta, 1000 - ((agora - (p?.ini ?? 0)) % 1000) + 5);
}

// -------------------------------------------------------------- tempo com a página fechada ou o computador dormindo

const FOLGA = matchMedia('(hover: none)').matches ? 180 * MIN : 20 * MIN; // celular dorme à toa; só pergunta se for muito
let sinal = 0, sinalGuardado = 0;
function conferirSalto(agora) {
  let antes = Math.max(sinal, app.livro.aberto.ini);
  if (sinal && agora - antes > FOLGA && !deMentira) antes = Math.max(antes, lerSinal());   // outra aba pode ter ficado acordada
  if (sinal && agora - antes > FOLGA) { app.mudar((l) => l.duvidar(antes, agora)); app.falar($('pergunta').firstElementChild?.textContent ?? ''); }
  sinal = agora;
  if (!deMentira && agora - sinalGuardado > 15000) { sinalGuardado = agora; darSinal(agora); }
}
/** A pergunta fica guardada com os dados: só sai da tela com resposta, ou se a pessoa corrigir o período. */
function desenharPergunta() {
  const caixa = $('pergunta'), d = app.livro.duvida(app.agora()), t = d && app.livro.tarefa(app.livro.periodo(d.periodo).tarefa);
  const marca = d ? [d.periodo, d.de, d.ate, t.nome, app.hoje].join() : '';
  caixa.hidden = !d;
  if (marca === caixa.dataset.marca) return;
  caixa.dataset.marca = marca;
  if (!d) { caixa.replaceChildren(); return; }
  const { de, ate } = d, dia = diaDe(de), desde = dia === app.hoje ? '' : `${dia === somarDias(app.hoje, -1) ? 'ontem' : porExtenso(dia).texto}, `;
  const responder = (valeu, texto) => () => app.mudar((l) => l.responder(l.duvida(app.agora()), valeu, app.agora()), texto);
  caixa.replaceChildren(
    el('p', {}, `${t.nome} seguiu contando ${dia === diaDe(ate) ? `${desde}das ${hora(de)} às ${hora(ate)}` : `desde ${desde}${hora(de)}`}, com a página fechada ou o aparelho dormindo.`),
    el('div', { class: 'botoes' },
      el('button', { type: 'button', onclick: responder(true, () => `${curto(ate - de)} contados em ${t.nome}.`) }, `Contar ${curto(ate - de)}`),
      el('button', { type: 'button', onclick: responder(false, (resto) => `${t.nome} parou às ${hora(de)}${resto ? ` e voltou às ${hora(ate)}` : ''}.`) }, `Parar às ${hora(de)}`)));
}
const despedir = () => { if (app.livro.aberto && !deMentira) darSinal(app.agora()); };
addEventListener('pagehide', despedir);

// -------------------------------------------------------------- teclado

addEventListener('keydown', (e) => {
  const em = e.target, escreve = em.matches?.('input, select, textarea'), dialogo = document.querySelector('dialog[open]');
  if (e.key === 'Escape' && !dialogo) { if (avisando()) calar(); else if (!tarefas.fechar()) app.historico.fechar(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || escreve || dialogo) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); tarefas.focarCampo(); }
  else if (e.key === ' ' && !em.closest?.('button, a, summary')) { e.preventDefault(); const t = app.livro.aberto ? app.livro.aberto.tarefa : app.livro.ultima?.id; if (t) app.alternar(t); }
  else if (/^[1-9]$/.test(e.key)) { const id = tarefas.naPosicao(+e.key - 1); if (id) app.alternar(id); }
  else if (e.key === 'ArrowLeft') app.irPara(somarDias(app.dia, -1));
  else if (e.key === 'ArrowRight') app.irPara(somarDias(app.dia, 1));
});

// -------------------------------------------------------------- começar

app.livro = deMentira ? exemplo(app.agora()) : new Livro(ler() ?? undefined);
app.hoje = app.dia = diaDe(app.agora());
sinal = deMentira ? 0 : lerSinal();
document.documentElement.style.setProperty('--grao', `url(${grao()})`);
agoraMesmo = montarAgora(app); tarefas = montarTarefas(app); app.historico = montarHistorico(app); semana = montarSemana(app); montarAjustes(app);
$('dia-antes').addEventListener('click', () => app.irPara(somarDias(app.dia, -1)));
$('dia-depois').addEventListener('click', () => app.irPara(somarDias(app.dia, 1)));
$('dia-hoje').addEventListener('click', () => app.hojeMesmo());
escuro.addEventListener('change', desenhar);
desenhar();
volta();
await Promise.race([document.fonts.load('800 40px Gabarito').catch(() => {}), new Promise((r) => { setTimeout(r, 1500); })]);
app.garrafa = await montarGarrafa(app, { calmo, forcar3d: pedido.has('3d'), plana: pedido.has('plana') });
app.garrafa.desenhar();
document.body.classList.add('pronta');
// guarda tudo para abrir sem internet, quando publicado (com a pasta v/<código>/ do publicar.sh)
const publicacao = import.meta.url.match(/\/v\/(\w+)\/js\//)?.[1];
if (publicacao && 'serviceWorker' in navigator) navigator.serviceWorker.register(`sw.js?${publicacao}`).catch(() => {});
