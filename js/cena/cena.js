// A garrafa em 3D. Quem manda é a tela: diz quais camadas existem, que cor está caindo e que horas são; aqui só se desenha.
// O céu e as dunas são calculados uma vez e guardados. Com a areia caindo, só o miolo da garrafa é redesenhado.

import { AREIAS, linear } from '../areia/cores.js';
import { BICO, CHEIA, FUNDO, LADEIRA, monte, PANO, RAIO, raioEm, TETO, VIDRO } from '../areia/garrafa.js';
import { pintarParede } from '../areia/pintura.js';
import { malha, programa, textura, torno } from './gl.js';
import * as S from './sombreadores.js';

const LONGE = 14, OLHO = 2.4;            // onde está a câmera
const GRAOS = 46;
const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mistura = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const unitario = (v) => { const m = Math.hypot(...v); return v.map((x) => x / m); };

/** A luz de cada hora: o sol anda da esquerda para a direita, e a sombra da garrafa anda com ele. */
export function luzDe(hora, noite) {
  if (noite) return {
    uSol: unitario([-0.7, 0.5, 0.16]), uSolCor: [0.16, 0.24, 0.33], uCeuAlto: [0.008, 0.036, 0.058], uCeuBaixo: [0.036, 0.112, 0.142],
    uRebate: [0.035, 0.05, 0.06], uLampada: [-2.7, 2.9, 4.4], uLampadaCor: [1.75, 1.2, 0.74],
  };
  const t = limita((hora - 6) / 12), lado = (t - 0.5) * 2.5, alto = 0.3 + 0.72 * Math.sin(Math.PI * t), k = Math.abs(2 * t - 1) ** 2;
  return {
    uSol: [Math.sin(lado) * Math.cos(alto), Math.sin(alto), Math.cos(lado) * Math.cos(alto)],
    uSolCor: mistura([0.86, 0.82, 0.74], [1.02, 0.74, 0.5], k * 0.8),
    uCeuAlto: mistura([0.4, 0.75, 0.8], [0.38, 0.64, 0.74], k * 0.6), uCeuBaixo: mistura([0.78, 0.9, 0.86], [0.96, 0.8, 0.63], k * 0.7),
    uRebate: mistura([0.36, 0.29, 0.2], [0.42, 0.28, 0.18], k), uLampada: [0, 0, 60], uLampadaCor: [0, 0, 0],
  };
}

const anel = (r, y, g) => Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI * 2; return [r + Math.cos(a) * g, y + Math.sin(a) * g]; });

export class Cena {
  constructor(canvas, { calmo = false, aoPerder } = {}) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('sem WebGL 2');
    Object.assign(this, { canvas, gl, calmo });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fim = true; aoPerder?.(); }, { once: true });

    this.p = Object.fromEntries(Object.entries({ fundo: S.FUNDO, copia: S.COPIA, areia: S.AREIA, vidro: S.VIDRO, solido: S.SOLIDO, etiqueta: S.ETIQUETA, fio: S.FIO, graos: S.GRAOS }).map(([n, [v, f]]) => [n, programa(gl, v, f)]));
    // a etiqueta: do gargalo (em cima) ao ombro esquerdo (embaixo), só um tiquinho torta
    const canto = (u, v) => { const x = (u - 0.5) * 0.56, y = (v - 0.5) * 0.84, t = 0.05; return [-0.325 + x * Math.cos(t) + y * Math.sin(t) * 0.7, 2.885 + (y * Math.cos(t) - x * Math.sin(t)) * 0.74, 0.55 - (y * Math.cos(t) - x * Math.sin(t)) * 0.76, 0, 0.7, 0.714, u, v]; };
    this.m = {
      tela: malha(gl, [-1, -1, 0, 0, 0, 1, 0, 0, 3, -1, 0, 0, 0, 1, 2, 0, -1, 3, 0, 0, 0, 1, 0, 2], [0, 1, 2]),
      fita: malha(gl, [-1, -1, 0, 0, 0, 1, 0, 0, 1, -1, 0, 0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, -1, 1, 0, 0, 0, 1, 0, 1], [0, 1, 2, 0, 2, 3]),
      vidro: torno(gl, VIDRO, 128),
      areia: torno(gl, [...Array(58)].map((_, i) => { const y = FUNDO - 0.02 + (i / 57) * (TETO + 0.06 - FUNDO); return [i ? raioEm(Math.max(y, 0.16)) - Math.max(0, 0.16 - y) * 0.5 : 0.6, y]; }), 128),
      monte: torno(gl, [[1, 0], [0.8, 0.205], [0.55, 0.455], [0.3, 0.7], [0.16, 0.825], [0.07, 0.885], [0, 0.9]], 72),
      funil: torno(gl, [[0.046, BICO], [0.055, BICO], [0.062, 3.2], [0.082, 3.33], [0.11, 3.375], [0.585, 3.84], [0.605, 3.852], [0.622, 3.868], [0.624, 3.885], [0.61, 3.9], [0.592, 3.893], [0.57, 3.862], [0.1, 3.4], [0.05, 3.32]], 80),
      rolha: torno(gl, [[0.2, 3.26], [0.228, 3.27], [0.272, 3.71], [0.266, 3.745], [0.245, 3.765], [0, 3.775]], 56),
      barbante: torno(gl, [...anel(0.33, 3.2, 0.014), ...anel(0.332, 3.226, 0.013)], 56),
      etiqueta: malha(gl, [...canto(0, 1), ...canto(1, 1), ...canto(1, 0), ...canto(0, 0)], [0, 2, 1, 0, 3, 2]),
    };
    this.t = { parede: textura(gl, true), marcas: textura(gl), papel: textura(gl), fundo: textura(gl), foco: textura(gl) };
    this.quadroFundo = gl.createFramebuffer();
    this.parede = document.createElement('canvas');
    this.camadas = []; this.nivel = FUNDO; this.hora = 0.3; this.pintado = '';
    this.v = { nivel: FUNDO, giro: 0, cheio: 0, foco: 0 };
    this.vel = 0; this.arrastando = false; this.volta = null;
    this.focoAlvo = 0; this.focoTopo = 1;
    this.fio = null; this.restos = []; this.corFunil = [1, 1, 1];
    this.tampa = 'funil';
    this.luz = luzDe(10, false); this.noite = false;
    this.ultimo = 0; this.toque = performance.now();
    this.quadro = this.quadro.bind(this);
    this.marcas(8);
    this.etiquetar('', '');
  }

  // -------------------------------------------------------------- o que a tela manda

  /** Tamanho do desenho e lugar da garrafa: `x`,`y` é o pé dela e `s` são pixels por unidade, tudo em pixels de CSS. */
  tamanho(L, A, { x, y, s }, dpr = Math.min(2, devicePixelRatio || 1)) {
    const W = Math.round(L * dpr), H = Math.round(A * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    Object.assign(this, { dpr, W, H, lugar: { x, y, s } });
    this.camera = { uTela: [W, H], uEixo: [x * dpr, (y - s * OLHO) * dpr], uF: s * LONGE * dpr, uOlho: [0, OLHO, LONGE] };
    const grande = s * dpr > 210;
    if (this.parede.width !== (grande ? 2048 : 1024)) { this.parede.width = grande ? 2048 : 1024; this.parede.height = grande ? 1280 : 640; this.pintado = ''; this.#vestir(); }
    this.fundoVelho = true;
    this.pedir();
  }
  iluminar(hora, noite) {
    const nova = luzDe(hora, noite);
    if (JSON.stringify(nova) === JSON.stringify(this.luz) && this.noite === noite) return;
    this.luz = nova; this.noite = noite; this.fundoVelho = true; this.pedir();
  }
  /** As camadas do dia. O nível sobe devagar até onde elas chegam. */
  mostrar({ camadas, nivel, hora }, jaPronto = false) {
    Object.assign(this, { camadas, nivel, hora });
    if (jaPronto || this.calmo) this.v.nivel = nivel;
    this.#vestir();
    this.pedir();
  }
  /** Começa a cair a areia de uma cor, ou para (nulo). */
  correr(cor) {
    if ((this.fio?.cor ?? null) === cor) return;
    const t = this.#agora();
    if (this.fio) { this.fio.ate = t; this.restos.push(this.fio); this.restos = this.restos.slice(-2); }
    this.fio = cor === null ? null : { cor, luz: linear(AREIAS[cor].cor), de: t + (this.v.cheio > 0.2 ? 0.02 : 0.3), ate: Infinity };
    if (this.fio) this.corFunil = this.fio.luz;
    this.toque = performance.now();
    this.pedir();
  }
  /** Desbota tudo menos as camadas que passam no teste; sem teste, volta ao normal. */
  focar(teste) {
    if (teste) {
      const n = 1024, d = new Uint8Array(n * 4), { gl } = this;
      for (const c of this.camadas) if (teste(c)) d.fill(255, 4 * Math.floor((c.de / PANO) * n), 4 * Math.min(n, Math.ceil((c.ate / PANO) * n) + 1));
      gl.bindTexture(gl.TEXTURE_2D, this.t.foco); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      this.focoTopo = this.camadas.length && teste(this.camadas.at(-1)) ? 1 : 0;
    }
    this.focoAlvo = teste ? 1 : 0; this.pedir();
  }
  /** Dá uma volta na garrafa e, de costas, troca o que ela mostra. */
  virar(troca) {
    if (this.calmo || this.fim) { troca(); return; }
    this.volta?.troca?.();
    this.volta = { t0: performance.now(), troca };
    this.pedir();
  }
  marcas(meta) {
    const alt = 1536, u = alt / PANO, c = Object.assign(document.createElement('canvas'), { width: 256, height: alt }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = `600 ${Math.round(0.115 * u)}px Gabarito, sans-serif`;
    const cada = meta > 10 ? 2 : 1;
    for (let k = 0.5; k <= meta; k += 0.5) {
      const y = alt - (FUNDO + (k / meta) * CHEIA) * u;
      const cheia = Number.isInteger(k), fim = k === meta;
      x.fillRect(0, y - 1.5, cheia ? 0.17 * u : 0.08 * u, fim ? 5 : 3);
      if (cheia && k % cada === 0) x.fillText(`${k}h`, 0.215 * u, y + 1);
    }
    this.#subir('marcas', c); this.pedir();
  }
  /** A etiqueta de papel pendurada no gargalo. */
  etiquetar(grande, pequeno) {
    const c = Object.assign(document.createElement('canvas'), { width: 324, height: 486 }), x = c.getContext('2d');
    x.strokeStyle = '#b08f62'; x.lineWidth = 6; x.beginPath(); x.moveTo(214, 0); x.lineTo(162, 142); x.lineTo(268, 0); x.stroke();
    x.fillStyle = '#fbf3df'; x.beginPath(); x.moveTo(84, 106); x.lineTo(240, 106); x.lineTo(306, 172); x.lineTo(306, 474); x.lineTo(18, 474); x.lineTo(18, 172); x.closePath(); x.fill();
    x.fillStyle = '#c9a877'; x.beginPath(); x.arc(162, 146, 19, 0, 7); x.fill();
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(162, 146, 11, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over';
    x.beginPath(); x.moveTo(162, 142); x.lineTo(166, 122); x.stroke();
    x.fillStyle = '#12404f'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = '800 182px Gabarito, sans-serif'; x.fillText(grande, 162, 342);
    x.font = `700 ${pequeno.length > 4 ? 64 : 92}px Gabarito, sans-serif`; x.fillText(pequeno, 162, 440);
    this.#subir('papel', c, true); this.pedir();
  }
  destampar(tampa) { if (tampa !== this.tampa) { this.tampa = tampa; this.fundoVelho = true; this.pedir(); } }

  // -------------------------------------------------------------- mão na garrafa

  pegar() { this.arrastando = true; this.toque = performance.now(); }
  girar(px) { const a = px / (this.lugar.s * RAIO); this.v.giro += a; this.vel = this.vel * 0.6 + a * 0.4 * 60; this.toque = performance.now(); this.pedir(); }
  largar() { this.arrastando = false; this.pedir(); }
  /** Altura da areia sob um ponto da tela, ou nulo se ali não é garrafa. */
  alturaEm(x, y) {
    const { x: bx, y: by, s } = this.lugar, f = s * LONGE, dx = (x - bx) / f, dy = (by - s * OLHO - y) / f;
    const a = dx * dx + 1, b = LONGE, q = b * b - a * (LONGE * LONGE - RAIO * RAIO);
    if (q < 0) return null;
    return OLHO + dy * ((b - Math.sqrt(q)) / a);
  }

  // -------------------------------------------------------------- desenho

  #agora() { return performance.now() / 1000; }
  #subir(nome, imagem, premultiplica = false) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.t[nome]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplica);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imagem);
  }
  /** Repinta a parede só quando a mudança chega a aparecer. */
  #vestir() {
    if (!this.parede.width || !this.lugar) return;
    const marca = this.camadas.map((c, i) => `${c.id}${c.cor}${c.de.toFixed(3)}${i === this.camadas.length - 1 ? Math.round(c.ate / 0.005) : ''}`).join() + this.hora.toFixed(4);
    if (marca === this.pintado) return;
    this.pintado = marca;
    pintarParede(this.parede, this.camadas, this.hora);
    this.#subir('parede', this.parede);
  }

  pedir() {
    this.inteiro = true;
    if (this.pedido || this.fim || document.hidden || !this.W) return;
    clearTimeout(this.espera);
    this.pedido = requestAnimationFrame(this.quadro);
  }

  quadro(agora) {
    this.pedido = 0;
    if (this.fim) return;
    const dt = Math.min(0.05, (agora - this.ultimo) / 1000 || 0.016), { v } = this;
    this.ultimo = agora;
    let mexe = false;
    const ir = (n, alvo, forca, fino) => { const d = alvo - v[n]; if (Math.abs(d) < fino) { if (d) { v[n] = alvo; mexe = true; } return; } v[n] += d * (1 - Math.exp(-dt * forca)); mexe = true; };
    ir('nivel', this.nivel, 5, 0.0004);
    ir('cheio', this.fio ? 1 : 0, this.fio ? 9 : 4, 0.004);
    ir('foco', this.focoAlvo, 12, 0.01);
    if (this.volta) {
      const t = limita((agora - this.volta.t0) / 950), e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      v.giro = e * Math.PI * 2;
      if (e > 0.5 && this.volta.troca) { const f = this.volta.troca; this.volta.troca = null; f(); }
      if (t >= 1) { this.volta = null; v.giro = 0; }
      mexe = true;
    } else if (!this.arrastando && (v.giro || this.vel)) {
      const alvo = Math.round(v.giro / (Math.PI * 2)) * Math.PI * 2;
      this.vel += ((alvo - v.giro) * 26 - this.vel * 5.5) * dt; v.giro += this.vel * dt;
      if (Math.abs(this.vel) < 0.01 && Math.abs(alvo - v.giro) < 0.002) { v.giro = 0; this.vel = 0; }
      mexe = true;
    }
    if (this.fundoVelho) this.#pintarFundo();
    const t = this.#agora(), cai = 0.75;
    this.restos = this.restos.filter((f) => t - f.ate < cai + 0.7);
    const correndo = !!this.fio || this.restos.length > 0;
    this.#desenhar(!(mexe || this.inteiro));
    this.inteiro = false;
    if (document.hidden) return;
    if (mexe) this.pedido = requestAnimationFrame(this.quadro);
    else if (correndo && !(this.calmo && this.fio && t - this.fio.de > cai)) {
      // o dia inteiro caindo: depois de um minuto sem ninguém mexer, vai mais devagar
      const ms = agora - this.toque > 60000 ? 85 : 33;
      this.espera = setTimeout(() => { if (!this.pedido) this.pedido = requestAnimationFrame(this.quadro); }, ms - 8);
    }
  }

  #pintarFundo() {
    const { gl } = this;
    this.fundoVelho = false;
    gl.bindTexture(gl.TEXTURE_2D, this.t.fundo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.quadroFundo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.t.fundo, 0);
    gl.viewport(0, 0, this.W, this.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    this.p.fundo.usar({ ...this.camera, ...this.luz, uNivel: this.nivel, uFunil: this.tampa === 'funil' ? 1 : 0, uNoite: this.noite ? 1 : 0, uPx: this.dpr });
    this.m.tela.desenhar();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.nivelFundo = this.nivel;
  }

  #desenhar(soMiolo) {
    const { gl, m, p, v, dpr, lugar } = this, comum = { ...this.camera, ...this.luz, uGiro: v.giro, uPos: [0, 0, 0], uEscala: [1, 1, 1], uPano: PANO };
    const monteDe = monte(v.nivel), raio = monteDe.raio, topo = monteDe.parede + raio * LADEIRA * 0.9, corTopo = linear(AREIAS[this.camadas.at(-1)?.cor ?? 0].cor);
    gl.viewport(0, 0, this.W, this.H);
    if (soMiolo) {
      const larg = 0.5 * lugar.s, cima = lugar.y - BICO * lugar.s - 6, baixo = lugar.y - (topo - raio * LADEIRA) * lugar.s + 0.17 * lugar.s;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.round((lugar.x - larg) * dpr), Math.round(this.H - baixo * dpr), Math.round(larg * 2 * dpr), Math.round((baixo - cima) * dpr));
    } else gl.disable(gl.SCISSOR_TEST);
    [this.t.parede, this.t.marcas, this.t.papel, this.t.fundo, this.t.foco].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.activeTexture(gl.TEXTURE0);

    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    p.copia.usar({ uImagem: 3 }); m.tela.desenhar();

    // o que é opaco: areia, monte, funil ou rolha
    gl.enable(gl.DEPTH_TEST);
    if (this.camadas.length && v.nivel > FUNDO + 0.0005) {
      const areia = { ...comum, uParede: 0, uNivel: monteDe.parede, uFoco: 4, uFocoQ: v.foco, uFocoTopo: this.focoTopo, uCor: corTopo, uRaio: raio };
      if (monteDe.parede > FUNDO + 0.002) { p.areia.usar({ ...areia, uSolta: 0 }); m.areia.desenhar(); }
      p.areia.usar({ ...areia, uSolta: 1, uPos: [0, monteDe.parede - 0.004, 0], uEscala: [raio, raio * LADEIRA, raio] }); m.monte.desenhar();
    }
    if (this.tampa === 'funil') {
      p.solido.usar({ ...comum, uTipo: 0, uCor: linear('#ee8a1c'), uCor2: linear('#1f6585') }); m.funil.desenhar();
      if (v.cheio > 0.01) { p.areia.usar({ ...comum, uParede: 0, uNivel: 9, uFoco: 4, uFocoQ: 0, uSolta: 1, uCor: this.corFunil, uRaio: 0.55, uPos: [0, 3.865 - 0.1 * (1 - v.cheio), 0], uEscala: [0.55, 0.05 + 0.24 * v.cheio, 0.55] }); m.monte.desenhar(); }
    } else { p.solido.usar({ ...comum, uTipo: 1, uCor: linear('#c99a68') }); m.rolha.desenhar(); }

    // o que é transparente, de trás para a frente
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.CULL_FACE);
    const vidro = { ...comum, uNivel: monteDe.parede + raio * 0.1, uMarcas: 1, uMarcaLado: [0.045, 0.105] };
    gl.cullFace(gl.FRONT); p.vidro.usar({ ...vidro, uCostas: 1 }); m.vidro.desenhar();
    gl.disable(gl.CULL_FACE);
    const t = this.#agora();
    for (const f of this.fio ? [...this.restos, this.fio] : this.restos) {
      // o relógio de cada fio dá a volta a cada minuto, para o desenho não perder precisão em horas de queda
      const passou = t - f.de, uT = passou < 60 ? passou : 60 + (passou % 60);
      const fio = { ...comum, uQueda: [BICO, topo], uT, uDe: 0, uAte: f.ate === Infinity ? 1e6 : uT - (t - f.ate), uCor: f.luz, uPx: dpr, uRaio: raio };
      p.fio.usar(fio); m.fita.desenhar();
      if (!this.calmo) { p.graos.usar(fio); gl.bindVertexArray(null); gl.drawArrays(gl.POINTS, 0, GRAOS); }
    }
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); p.vidro.usar({ ...vidro, uCostas: 0 }); m.vidro.desenhar();
    gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND);
    p.solido.usar({ ...comum, uTipo: 2, uCor: linear('#b98f5c') }); m.barbante.desenhar();
    gl.enable(gl.BLEND); p.etiqueta.usar({ ...comum, uPapel: 2 }); m.etiqueta.desenhar();
  }
}
