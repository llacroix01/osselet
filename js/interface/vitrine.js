// La vitrine des trophées, et l'annonce quand on en gagne un.
import { on } from '../events.js';
import { trophees as textes } from '../histoire/textes.js';
import { TROPHIES, has, count } from '../trophees.js';

const $ = (sel) => document.querySelector(sel);

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function niche(id) {
  const box = el('div', 'trophy-niche');
  box.append(Object.assign(el('img'), { src: `art/trophees/${id}.png`, alt: '' }));
  return box;
}

export const tally = () => `${count()}/${TROPHIES.length}`;

export function showTrophies() {
  $('#trophy-count').textContent = textes.compte(count(), TROPHIES.length);
  $('#trophy-list').replaceChildren(
    ...TROPHIES.map(({ id }) => {
      const won = has(id);
      const { titre, texte, indice } = textes[id];
      const item = el('li', won ? 'trophy' : 'trophy locked');
      const words = el('div');
      words.append(el('h3', '', won ? titre : textes.inconnu), el('p', '', won ? texte : indice));
      item.append(niche(id), words);
      return item;
    }),
  );
}

let timer = null;
on('trophy', (id) => {
  const toast = $('#toast');
  const words = el('div');
  words.append(el('span', '', textes.gagne), el('b', '', textes[id].titre));
  toast.replaceChildren(niche(id), words);
  toast.classList.remove('hidden');
  clearTimeout(timer);
  timer = setTimeout(() => toast.classList.add('hidden'), 5000);
});
