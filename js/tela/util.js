// Pequenas ferramentas de tela.

export const $ = (id) => document.getElementById(id);

export function el(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'dados') Object.assign(e.dataset, v);
    else if (k === 'estilo') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
  return e;
}

const DESENHOS = {
  comecar: '<path class="cheio" d="M8.6 5.3c0-1 1.1-1.6 2-1.1l9 5.9c.8.5.8 1.6 0 2.1l-9 5.9c-.9.5-2-.1-2-1.1z" transform="translate(-1.4 .85)"/>',
  pausar: '<rect class="cheio" x="6.4" y="5" width="4.1" height="14" rx="1.5"/><rect class="cheio" x="13.5" y="5" width="4.1" height="14" rx="1.5"/>',
  certo: '<path d="m5.5 12.5 4.3 4.3 8.7-9.3"/>',
};
export function icone(nome) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = DESENHOS[nome];
  return s;
}

/** Escreve só se mudou: poupa a tela e o leitor de tela. */
export const escrita = (e, texto) => { if (e.textContent !== texto) e.textContent = texto; };

/**
 * Lembra onde está o foco. Depois da mudança, a função que volta daqui leva o foco para o mais perto do que sumiu: a mesma linha,
 * a vizinha, o botão da tarefa de agora. Quem usa só o teclado nunca recomeça do alto da página.
 */
export function lugarDoFoco() {
  const e = document.activeElement;
  if (!e || e === document.body) return () => {};
  const li = e.closest('li[data-id]'), lista = li?.parentElement, i = li ? [...lista.children].indexOf(li) : 0, id = li?.dataset.id;
  const teclado = e.matches(':focus-visible'); // no toque, levar o foco para o campo abriria o teclado do celular
  const botao = (x) => x?.querySelector(':scope > .nome, :scope > .periodo');
  return () => {
    const a = document.activeElement;
    if (a && a !== document.body && a.getClientRects().length) return;
    const outros = lista ? [[...document.querySelectorAll('li[data-id]')].find((x) => x.dataset.id === id), lista.children[Math.min(i, lista.children.length - 1)]].map(botao) : [];
    for (const alvo of [e, ...outros, e.closest('#dia') && $('dia-antes'), document.querySelector('#agora button'), teclado && $('campo')]) {
      if (!alvo) continue;
      alvo.focus({ preventScroll: true });
      if (document.activeElement === alvo) return;
    }
  };
}

/** Um grão de areia para vestir os botões: um ladrilho pequeno, feito uma vez. */
export function grao() {
  const c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }), x = c.getContext('2d'), d = x.createImageData(96, 96);
  let s = 7;
  const acaso = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < d.data.length; i += 4) {
    const r = acaso(), claro = acaso() > 0.5;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = claro ? 255 : 0;
    d.data[i + 3] = r > 0.965 ? 110 : r * (claro ? 46 : 40);
  }
  x.putImageData(d, 0, 0);
  return c.toDataURL();
}

/** Esmaece a beirada de uma lista que ainda tem o que rolar para aquele lado. */
export function beiradas(lista) {
  const ver = () => {
    const resta = lista.scrollHeight - lista.clientHeight - lista.scrollTop;
    lista.style.setProperty('--cima', `${Math.min(20, Math.round(lista.scrollTop))}px`);
    lista.style.setProperty('--baixo', `${Math.min(20, Math.max(0, Math.round(resta)))}px`);
  };
  lista.addEventListener('scroll', ver, { passive: true });
  new ResizeObserver(ver).observe(lista);
  return ver;
}

export function baixar(nome, texto, tipo) {
  const a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: tipo })), download: nome });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
