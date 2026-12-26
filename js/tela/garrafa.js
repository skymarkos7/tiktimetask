// A garrafa do dia na tela: em 3D quando o aparelho aguenta, plana quando não. Também cuida dos fios até o histórico e da mão que a gira.

import { AREIAS } from '../areia/cores.js';
import { empilhar, RAIO } from '../areia/garrafa.js';
import { pintarGarrafa } from '../areia/pintura.js';
import { curto, porExtenso } from '../conta/tempo.js';
import { $, escrita } from './util.js';

/** Placa de vídeo de mentira (desenha no processador) fica melhor com a garrafa plana. */
function semPlaca() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const i = gl.getExtension('WEBGL_debug_renderer_info'), nome = i ? String(gl.getParameter(i.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software|basic render/i.test(nome);
}

export async function montarGarrafa(app, { calmo, forcar3d, plana }) {
  const lugar = $('garrafa'), pega = $('pega'), tela2d = $('plana'), svg = $('fios'), resumo = $('resumo');
  let cena = null, medida = { x: 0, y: 0, s: 100 }, pilha = { camadas: [], nivel: 0.1, hora: 0.3 }, marca = '', diaVisto = '', metaVista = 0;

  const aPlana = () => { cena = null; document.body.classList.remove('em-3d'); tela2d.hidden = false; marca = ''; arrumar(); };
  if (!plana && (forcar3d || !semPlaca())) {
    try {
      const { Cena } = await import('../cena/cena.js');
      cena = new Cena($('cena'), { calmo, aoPerder: aPlana });
      document.body.classList.add('em-3d');
    } catch (e) { console.warn('Sem 3D neste aparelho; seguimos com a garrafa plana.', e); }
  }
  if (!cena) tela2d.hidden = false;

  // ------------------------------------------------------------ tamanho e lugar

  function arrumar() {
    const c = $('cena').getBoundingClientRect(), g = lugar.getBoundingClientRect();
    const estilo = getComputedStyle(lugar), pe = parseFloat(estilo.getPropertyValue('--pe')) || 0, teto = parseFloat(estilo.getPropertyValue('--teto')) || 0;
    const s = Math.min((g.height - pe - teto) / 4.16, (g.width - 12) / (RAIO * 2 + 0.12));
    medida = { x: g.left - c.left + g.width / 2, y: g.top - c.top + g.height - pe, s, dx: c.left, dy: c.top };
    if (cena) cena.tamanho(c.width, c.height, medida);
    else {
      const dpr = Math.min(2, devicePixelRatio || 1);
      tela2d.width = Math.round(g.width * 1.4 * dpr); tela2d.height = Math.round(g.height * dpr);   // mais larga que o lugar, para a sombra caber
      achatar();
    }
    fios();
  }

  function achatar() {
    const g = lugar.getBoundingClientRect(), dpr = tela2d.height / Math.max(1, g.height), x = tela2d.getContext('2d'), u = medida.s * dpr;
    x.clearRect(0, 0, tela2d.width, tela2d.height);
    const p = app.livro.aberto, corre = p && app.dia === app.hoje && !app.primeira, cor = corre ? app.livro.tarefa(p.tarefa).cor : null;
    const cx = tela2d.width / 2, base = (medida.y - (g.top - $('cena').getBoundingClientRect().top)) * dpr;
    x.save(); x.fillStyle = 'rgba(40,30,20,.22)'; x.beginPath(); x.ellipse(cx + 0.24 * u, base, 1.24 * u, 0.12 * u, 0, 0, 7); x.fill(); x.restore();
    if (cor !== null) { x.fillStyle = AREIAS[cor].cor; x.fillRect(cx - 0.018 * u, base - 3 * u, 0.036 * u, (3 - pilha.nivel) * u); }
    pintarGarrafa(x, { cx, base, u, ...pilha, tampa: app.dia === app.hoje || app.primeira ? 'funil' : 'rolha', cor, noite: app.noite });
  }

  // ------------------------------------------------------------ o que mostrar

  function empilha() {
    const l = app.mostrado;
    return empilhar(l.doDia(app.dia, app.agora()), (id) => l.tarefa(id).cor, l.d.meta);
  }

  function desenhar() {
    pilha = empilha();
    const p = app.mostrado.aberto, hoje = app.dia === app.hoje, cor = p && hoje ? app.mostrado.tarefa(p.tarefa).cor : null;
    resumir();
    if (cena) {
      const d = porExtenso(app.dia), chave = `${app.dia}${app.primeira}`;
      const vestir = () => {
        if (metaVista !== app.mostrado.d.meta) { metaVista = app.mostrado.d.meta; cena.marcas(metaVista); }
        cena.destampar(hoje ? 'funil' : 'rolha');
        if (app.primeira) cena.etiquetar(d.dia, 'exemplo'); else cena.etiquetar(d.dia, d.mes.slice(0, 3));
      };
      if (!diaVisto) { vestir(); cena.mostrar(pilha, true); cena.correr(cor); }
      else if (diaVisto !== chave) { cena.correr(null); cena.virar(() => { vestir(); cena.mostrar(pilha, true); cena.correr(app.mostrado.aberto && app.dia === app.hoje ? app.mostrado.tarefa(app.mostrado.aberto.tarefa).cor : null); }); }
      else { vestirSeMudou(vestir); cena.mostrar(pilha); cena.correr(cor); }
      diaVisto = chave;
      luz();
    } else achatar();
    requestAnimationFrame(fios);
  }
  const vestirSeMudou = (f) => { if (metaVista !== app.mostrado.d.meta) f(); };
  function luz() {
    if (!cena) return;
    const d = new Date(app.agora());
    cena.iluminar(Math.round((d.getHours() + d.getMinutes() / 60) * 4) / 4, app.noite);
  }
  function resumir() {
    const l = app.mostrado, ms = l.total(app.dia, app.agora());
    escrita(resumo, ms || app.dia !== app.hoje ? `${curto(ms)} de ${l.d.meta}h` : '');
  }
  let vezes = 0;
  function tique() {
    if (!app.mostrado.aberto || app.dia !== app.hoje) return;
    pilha = empilha();
    resumir();
    if (cena) cena.mostrar(pilha); else if (vezes++ % 20 === 0) achatar();
    if (vezes++ % 10 === 0) fios();
  }

  // ------------------------------------------------------------ fios: de cada camada até a linha dela

  function fios() {
    const lista = $('periodos'), caixa = lista.getBoundingClientRect(), pedacos = [];
    if (getComputedStyle(svg).display !== 'none') {
      const x0 = medida.dx + medida.x + (RAIO - 0.01) * medida.s;
      for (const c of pilha.camadas) {
        const li = app.historico?.linhas.get(c.id)?.li, i = li?.querySelector('i');
        if (!i) continue;
        const r = i.getBoundingClientRect(), y1 = r.top + r.height / 2, y0 = medida.dy + medida.y - ((c.de + c.ate) / 2) * medida.s;
        if (y1 < caixa.top + 2 || y1 > caixa.bottom - 2) continue;
        const x1 = r.left + 1, m = (x1 - x0) * 0.5;
        pedacos.push(`<path data-id="${c.id}" data-tarefa="${c.tarefa}" stroke="${AREIAS[c.cor].cor}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}C${(x0 + m).toFixed(1)} ${y0.toFixed(1)} ${(x1 - m).toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}"/>`);
      }
    }
    const novo = pedacos.join('');
    if (novo !== marca) { marca = novo; svg.innerHTML = novo; }
  }

  // ------------------------------------------------------------ foco e mão

  function focar(alvo) {
    const teste = alvo && ((c) => (alvo.periodo ? c.id === alvo.periodo : c.tarefa === alvo.tarefa));
    const vale = teste && pilha.camadas.some(teste);
    cena?.focar(vale ? teste : null);
    document.body.classList.toggle('com-foco', !!vale);
    for (const e of [...svg.children, ...$('periodos').children]) e.classList.toggle('em-foco', !!vale && (alvo.periodo ? e.dataset.id === alvo.periodo : e.dataset.tarefa === alvo.tarefa));
  }
  const camadaEm = (e) => {
    const h = cena ? cena.alturaEm(e.clientX - medida.dx, e.clientY - medida.dy) : (medida.dy + medida.y - e.clientY) / medida.s;
    return h === null ? null : pilha.camadas.find((c) => h >= c.de && h <= c.ate) ?? null;
  };
  let x0 = null, andou = 0;
  pega.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; andou = 0; pega.setPointerCapture(e.pointerId); cena?.pegar(); });
  pega.addEventListener('pointermove', (e) => {
    if (x0 === null) { if (e.pointerType === 'mouse') { const c = camadaEm(e); app.focar(c && { periodo: c.id }); } return; }
    const d = e.clientX - x0; x0 = e.clientX; andou += Math.abs(d); cena?.girar(d);
  });
  const solta = (e) => {
    if (x0 === null) return;
    x0 = null; cena?.largar();
    if (e.type === 'pointerup' && andou < 5) { const c = camadaEm(e); if (c && !app.primeira) app.abrirPeriodo(c.id); }
  };
  pega.addEventListener('pointerup', solta); pega.addEventListener('pointercancel', solta);
  pega.addEventListener('pointerleave', () => x0 === null && app.focar(null));

  // quem muda de lugar ou de tamanho leva a garrafa junto
  let pedido = 0;
  const logo = () => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(arrumar); };
  const olho = new ResizeObserver(logo);
  olho.observe(document.body); olho.observe(lugar);
  new ResizeObserver(() => requestAnimationFrame(fios)).observe($('periodos'));
  addEventListener('scroll', () => requestAnimationFrame(fios), { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { luz(); cena?.pedir(); } });
  arrumar();
  return { desenhar, tique, fios, focar, arrumar, luz, get cena() { return cena; } };
}
