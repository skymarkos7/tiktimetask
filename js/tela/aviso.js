// O aviso de baixo: diz o que acabou de acontecer e, quando dá, desfaz.

import { $, el } from './util.js';

let relogio = 0;

export function avisar(texto, desfazer = null, ms = desfazer ? 10000 : 4500) {
  const caixa = $('aviso');
  clearTimeout(relogio);
  caixa.replaceChildren(el('div', {
    onpointerenter: () => clearTimeout(relogio), onpointerleave: () => { relogio = setTimeout(calar, 2500); },
    onfocusin: () => clearTimeout(relogio), onfocusout: () => { relogio = setTimeout(calar, 2500); },
  }, el('span', {}, texto), desfazer && el('button', { type: 'button', onclick: () => { calar(); desfazer(); } }, 'Desfazer')));
  relogio = setTimeout(calar, ms);
}
export function calar() { clearTimeout(relogio); $('aviso').replaceChildren(); }
export const avisando = () => $('aviso').childElementCount > 0;
