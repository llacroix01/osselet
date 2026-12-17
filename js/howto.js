// Écran « Comment jouer » : pages illustrées avec de vrais dés.
import { createDie } from './ui.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// Petite colonne de 3 cases. `fillFromBottom` pour une colonne adverse.
function miniColumn(values, { threat = null, ghost = null, fillFromBottom = false, cursor = false } = {}) {
  const col = el('div', 'mini-col' + (fillFromBottom ? ' reverse' : '') + (cursor ? ' cursor' : ''));
  for (let i = 0; i < 3; i++) {
    const cell = el('div', 'mini-cell');
    const v = values[i];
    if (v != null) {
      const n = values.filter((x) => x === v).length;
      const cls = [n === 2 ? 'x2' : '', n >= 3 ? 'x3' : '', threat === v ? 'threat' : ''];
      cell.appendChild(createDie(v, cls.join(' ')));
    } else if (ghost != null && i === values.length) {
      cell.appendChild(createDie(ghost, 'ghost'));
    }
    col.appendChild(cell);
  }
  return col;
}

function figure(content, caption) {
  const f = el('figure', 'fig');
  f.append(...[content].flat());
  if (caption) f.appendChild(el('figcaption', null, caption));
  return f;
}

const demos = {
  place() {
    const tray = el('div', 'mini-tray');
    tray.appendChild(createDie(4));
    const grid = el('div', 'mini-grid');
    grid.append(miniColumn([2]), miniColumn([], { ghost: 4, cursor: true }), miniColumn([5, 1]));
    return [figure(tray, 'Ton dé'), el('span', 'arrow', '→'), figure(grid, 'Choisis une colonne')];
  },
  combo() {
    return [
      figure(miniColumn([3, 1]), '3 + 1 = 4'),
      figure(miniColumn([4, 4, 2]), '(4+4)×2 + 2 = 18'),
      figure(miniColumn([5, 5, 5]), '(5+5+5)×3 = 45'),
    ];
  },
  destroy() {
    const before = el('div', 'versus');
    before.append(miniColumn([6, 2, 6], { threat: 6, fillFromBottom: true }), miniColumn([], { ghost: 6 }));
    const after = el('div', 'versus');
    after.append(miniColumn([2], { fillFromBottom: true }), miniColumn([6]));
    return [figure(before, 'Tu poses un 6 en face…'), el('span', 'arrow', '→'), figure(after, '…ses deux 6 sont détruits')];
  },
};

export function buildHowto(root) {
  const pages = [...root.querySelectorAll('.page')];
  const dots = root.querySelector('.dots');
  let index = 0;

  for (const page of pages) {
    const demo = page.querySelector('[data-demo]');
    if (demo) demo.append(...demos[demo.dataset.demo]());
    const dot = el('span', 'dot');
    dots.appendChild(dot);
  }

  function show(i) {
    index = (i + pages.length) % pages.length;
    pages.forEach((p, k) => p.classList.toggle('hidden', k !== index));
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === index));
  }

  root.querySelector('[data-page="prev"]').addEventListener('click', () => show(index - 1));
  root.querySelector('[data-page="next"]').addEventListener('click', () => show(index + 1));
  show(0);

  return {
    prev: () => show(index - 1),
    next: () => show(index + 1),
    reset: () => show(0),
  };
}
