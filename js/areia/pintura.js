// Pinta areia em 2D: a parede da garrafa desenrolada (que o 3D veste) e a garrafa plana (semana, ícone, aparelho sem 3D).

import { AREIA_BRANCA, AREIAS, tom } from './cores.js';
import { BICO, FUNDO, monte, PANO, RAIO, VIDRO } from './garrafa.js';

/** Traça a beirada desenhada de uma camada, da esquerda para a direita. */
function beirada(ctx, areia, x0, x1, y, amplitude, voltas, passo) {
  for (let x = x0; ; x = Math.min(x1, x + passo)) {
    const t = ((x - x0) / (x1 - x0)) * voltas;
    ctx.lineTo(x, y - areia.desenho(t - Math.floor(t)) * amplitude);
    if (x >= x1) break;
  }
}

/**
 * Pinta as camadas num retângulo: x0..x1 é a largura (ou a volta inteira), `py(h)` leva altura para pixel, `u` é pixels por unidade.
 * Entre dois períodos passa um fio de areia branca; dentro do mesmo, um fio mais claro marca cada meia hora.
 */
function pintar(ctx, camadas, x0, x1, py, u, meiaHora, volta = 1) {
  const passo = Math.max(1, u * 0.012);
  for (let k = camadas.length - 1; k >= 0; k--) {
    const c = camadas[k], acima = camadas[k + 1], areia = AREIAS[c.cor], grossa = c.ate - c.de;
    const amp = acima ? Math.min(0.042, 0.36 * Math.min(grossa, acima.ate - acima.de)) * u : 0;
    const voltas = Math.max(2, Math.round(areia.voltas * volta));
    ctx.beginPath(); ctx.moveTo(x0, py(0) + 2);
    beirada(ctx, areia, x0, x1, py(c.ate), amp, voltas, passo);
    ctx.lineTo(x1, py(0) + 2); ctx.closePath();
    ctx.fillStyle = areia.cor; ctx.fill();
    if (acima) {
      ctx.beginPath(); beirada(ctx, areia, x0, x1, py(c.ate), amp, voltas, passo);
      ctx.strokeStyle = AREIA_BRANCA; ctx.lineWidth = Math.max(1, Math.min(0.014, 0.3 * grossa) * u); ctx.stroke();
    }
    c.fios = [];
    if (meiaHora * u > 7) for (let y = c.de + meiaHora; y < c.ate - meiaHora * 0.35; y += meiaHora) c.fios.push(y);
  }
  // os fios de dentro vão por último: a camada de baixo já não cobre nada
  for (const c of camadas) for (const y of c.fios) {
    const areia = AREIAS[c.cor];
    ctx.beginPath(); beirada(ctx, areia, x0, x1, py(y), Math.min(0.03, meiaHora * 0.24) * u, Math.max(2, Math.round(areia.voltas * volta)), passo);
    ctx.strokeStyle = tom(areia.cor, 0.34); ctx.lineWidth = Math.max(1, 0.012 * u); ctx.stroke();
  }
}

/** A parede desenrolada, para o 3D: a largura do canvas é a volta inteira, a altura cobre PANO. */
export function pintarParede(canvas, camadas, hora) {
  const ctx = canvas.getContext('2d'), { width: L, height: A } = canvas, u = A / PANO;
  ctx.fillStyle = camadas.length ? AREIAS[camadas.at(-1).cor].cor : AREIA_BRANCA; ctx.fillRect(0, 0, L, A);
  pintar(ctx, camadas, 0, L, (h) => A - h * u, u, hora / 2);
}

const contorno = (ctx, cx, py, u, folga = 0) => {
  ctx.beginPath();
  VIDRO.forEach(([r, y], i) => { ctx[i ? 'lineTo' : 'moveTo'](cx + (r - folga) * u, py(y)); });
  [...VIDRO].reverse().forEach(([r, y]) => ctx.lineTo(cx - (r - folga) * u, py(y)));
  ctx.closePath();
};

/**
 * A garrafa plana, de frente. `base` é o pixel do chão, `u` os pixels por unidade.
 * tampa: 'rolha', 'funil' ou nada. `cor` é a areia que está no funil (ou nulo).
 */
export function pintarGarrafa(ctx, { cx, base, u, camadas, nivel, hora, tampa = 'rolha', cor = null, noite = false }) {
  const py = (h) => base - h * u, miuda = u < 60;
  ctx.save();
  // vidro vazio
  contorno(ctx, cx, py, u); ctx.fillStyle = noite ? 'rgba(170,215,225,.13)' : 'rgba(255,255,255,.42)'; ctx.fill();
  // areia
  if (camadas.length) {
    const m = monte(nivel), topo = AREIAS[camadas.at(-1).cor];
    ctx.save();
    contorno(ctx, cx, py, u, 0.03); ctx.clip();
    if (m.parede > FUNDO + 0.004) {
      ctx.save(); ctx.beginPath(); ctx.rect(cx - RAIO * u, py(m.parede), RAIO * 2 * u, (m.parede - FUNDO) * u); ctx.clip();
      pintar(ctx, camadas, cx - RAIO * u, cx + RAIO * u, py, u, hora / 2, 0.42); ctx.restore();
    }
    const r = m.raio * u, chao = py(m.parede);
    ctx.beginPath(); ctx.moveTo(cx - r, chao + 1); ctx.quadraticCurveTo(cx - r * 0.35, chao - r * 0.24, cx, chao - r * 0.36); ctx.quadraticCurveTo(cx + r * 0.35, chao - r * 0.24, cx + r, chao + 1); ctx.closePath();
    ctx.fillStyle = tom(topo.cor, 0.12); ctx.fill();
    // volume: a areia escurece para os lados
    const lado = ctx.createLinearGradient(cx - RAIO * u, 0, cx + RAIO * u, 0);
    lado.addColorStop(0, 'rgba(10,30,40,.34)'); lado.addColorStop(0.2, 'rgba(10,30,40,0)'); lado.addColorStop(0.68, 'rgba(10,30,40,.04)'); lado.addColorStop(1, 'rgba(10,30,40,.42)');
    ctx.fillStyle = lado; ctx.fillRect(cx - RAIO * u, py(m.parede), RAIO * 2 * u, (m.parede - 0.03) * u);
    ctx.restore();
  }
  // tampa
  if (tampa === 'rolha') {
    ctx.beginPath(); ctx.moveTo(cx - 0.235 * u, py(3.3)); ctx.lineTo(cx - 0.27 * u, py(3.74)); ctx.quadraticCurveTo(cx, py(3.8), cx + 0.27 * u, py(3.74)); ctx.lineTo(cx + 0.235 * u, py(3.3)); ctx.closePath();
    ctx.fillStyle = noite ? '#a9825a' : '#c89a68'; ctx.fill();
  } else if (tampa === 'funil') {
    if (cor !== null) { ctx.beginPath(); ctx.moveTo(cx - 0.54 * u, py(3.86)); ctx.quadraticCurveTo(cx, py(4.18), cx + 0.54 * u, py(3.86)); ctx.closePath(); ctx.fillStyle = AREIAS[cor].cor; ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(cx - 0.6 * u, py(3.87)); ctx.lineTo(cx + 0.6 * u, py(3.87)); ctx.lineTo(cx + 0.09 * u, py(3.36)); ctx.lineTo(cx + 0.05 * u, py(BICO)); ctx.lineTo(cx - 0.05 * u, py(BICO)); ctx.lineTo(cx - 0.09 * u, py(3.36)); ctx.closePath();
    const f = ctx.createLinearGradient(cx - 0.6 * u, 0, cx + 0.6 * u, 0); f.addColorStop(0, '#b9620f'); f.addColorStop(0.3, '#f7a544'); f.addColorStop(1, '#b45d0c');
    ctx.fillStyle = f; ctx.fill();
    ctx.fillStyle = '#1f5f7d'; ctx.fillRect(cx - 0.62 * u, py(3.9), 1.24 * u, 0.055 * u);
  }
  // brilho e contorno do vidro
  contorno(ctx, cx, py, u); ctx.strokeStyle = noite ? 'rgba(190,230,238,.5)' : 'rgba(18,60,74,.42)'; ctx.lineWidth = Math.max(1, 0.022 * u); ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${noite ? 0.3 : 0.5})`;
  ctx.beginPath(); ctx.roundRect(cx - 0.62 * u, py(2.5), Math.max(1.5, 0.13 * u), 2.1 * u, 0.065 * u); ctx.fill();
  if (!miuda) { ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.roundRect(cx + 0.6 * u, py(2.42), 0.045 * u, 1.9 * u, 0.02 * u); ctx.fill(); }
  ctx.restore();
}

/** Ícone quadrado: um potinho com as camadas do dia. `parte` é quanto do dia cheio cada uma ocupa. */
export function pintarIcone(ctx, T, camadas) {
  const k = T / 64, topo = 18, alto = 40, soma = Math.max(1, camadas.reduce((s, c) => s + c.parte, 0));
  ctx.save(); ctx.scale(k, k);
  ctx.fillStyle = '#c99a68'; ctx.beginPath(); ctx.roundRect(21, 3, 22, 13, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(8, 13, 48, 48, 12); ctx.fillStyle = '#d9f0ef'; ctx.fill();
  ctx.save(); ctx.clip();
  let y = topo + alto + 4;
  camadas.forEach((c, i) => { const h = (c.parte / soma) * (alto + 1); ctx.fillStyle = c.cor; ctx.fillRect(8, y - h, 48, h + (i ? 0.4 : 0)); y -= h; });
  ctx.restore();
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#0f2f3a'; ctx.stroke();
  ctx.restore();
}
