// Rendu des plateaux, animations des dés et entrées en partie.
// N'utilise que l'API publique de game.js.
import { CONFIG } from '../config.js';
import { emit } from '../events.js';
import { columnScore, boardScore, countInColumn, opponent } from '../jeu/game.js';

const PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const $ = (sel, root = document) => root.querySelector(sel);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const sides = [$('#side-0'), $('#side-1')];
const statusEl = $('#status');

let currentDie = null;
let activePlayer = null;
let playable = [];
let cursor = null;
let onColumnCb = () => {};

export function createDie(value, extraClass = '') {
  const die = document.createElement('div');
  die.className = `die ${extraClass}`.trim();
  die.dataset.value = value;
  for (let i = 0; i < 9; i++) {
    const pip = document.createElement('span');
    pip.className = PIPS[value].includes(i) ? 'pip on' : 'pip';
    die.appendChild(pip);
  }
  return die;
}

function setDieFace(die, value) {
  die.dataset.value = value;
  [...die.children].forEach((pip, i) => pip.classList.toggle('on', PIPS[value].includes(i)));
}

// ---------- Entrées ----------
// Souris : survol + clic. Clavier : ← → pour choisir, Entrée/Espace pour poser, 1-3 en direct.

export function init({ onColumn }) {
  onColumnCb = onColumn;

  sides.forEach((side, player) => {
    const board = $('.board', side);
    board.addEventListener('click', (e) => {
      const col = e.target.closest('.column.playable');
      if (col && activePlayer === player) choose(Number(col.dataset.col));
    });
    board.addEventListener('mouseover', (e) => {
      const col = e.target.closest('.column.playable');
      if (col && activePlayer === player && Number(col.dataset.col) !== cursor) {
        setCursor(Number(col.dataset.col));
        emit('move');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (activePlayer === null) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      moveCursor(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (cursor !== null) choose(cursor);
    } else {
      const n = Number(e.key);
      if (Number.isInteger(n) && playable.includes(n - 1)) {
        e.preventDefault();
        choose(n - 1);
      }
    }
  });
}

function choose(col) {
  if (activePlayer === null || !playable.includes(col)) return;
  onColumnCb(activePlayer, col);
}

function moveCursor(step) {
  if (!playable.length) return;
  const i = playable.indexOf(cursor);
  setCursor(playable[(i + step + playable.length) % playable.length]);
  emit('move');
}

// Met en évidence la colonne visée, y affiche le dé « fantôme » et signale
// les dés adverses qui seraient détruits.
function setCursor(col) {
  cursor = col;
  const side = sides[activePlayer];
  side.querySelectorAll('.ghost').forEach((g) => g.remove());
  side.querySelectorAll('.column').forEach((c) => c.classList.toggle('cursor', Number(c.dataset.col) === col));
  const empty = [...side.querySelectorAll(`.column[data-col="${col}"] .cell`)].find((c) => !c.firstChild);
  if (empty && currentDie !== null) empty.appendChild(createDie(currentDie, 'ghost'));
  showThreat(activePlayer, col);
}

export function enableInput(player, cols) {
  activePlayer = player;
  playable = cols;
  sides[player].classList.add('active');
  cols.forEach((c) => $(`.column[data-col="${c}"]`, sides[player])?.classList.add('playable'));
  setCursor(cols.includes(cursor) ? cursor : cols[Math.floor(cols.length / 2)]);
}

export function disableInput() {
  if (activePlayer !== null) showThreat(activePlayer, null);
  activePlayer = null;
  playable = [];
  sides.forEach((s) => {
    s.classList.remove('active');
    s.querySelectorAll('.ghost').forEach((g) => g.remove());
    s.querySelectorAll('.playable, .cursor').forEach((c) => c.classList.remove('playable', 'cursor'));
  });
}

function showThreat(player, col) {
  const oppSide = sides[opponent(player)];
  oppSide.querySelectorAll('.threat').forEach((d) => d.classList.remove('threat'));
  if (col === null || currentDie === null) return;
  oppSide
    .querySelectorAll(`.column[data-col="${col}"] .die[data-value="${currentDie}"]`)
    .forEach((d) => d.classList.add('threat'));
}

// ---------- Plateaux ----------

export function setPlayers(names, portraits) {
  sides.forEach((side, p) => {
    $('.name', side).textContent = names[p];
    $('.portrait', side).src = `art/personnages/${portraits[p]}.png`;
  });
}

export function setPortrait(player, portrait) {
  $('.portrait', sides[player]).src = `art/personnages/${portrait}.png`;
}

export function setName(player, name) {
  $('.name', sides[player]).textContent = name;
}

// Met un personnage en lumière hors de son tour
export function spotlight(player) {
  sides.forEach((side, p) => side.classList.toggle('turn', p === player));
}

// Mise en scène du siège : 'arrives', 'leaves' ou '' (assis)
export function seat(player, cls) {
  const side = sides[player];
  side.classList.remove('arrives', 'leaves');
  if (cls) side.classList.add(cls);
}

// Réaction passagère d'un personnage ('hit' : on vient de détruire ses dés)
export function react(player, cls) {
  const side = sides[player];
  side.classList.add(cls);
  setTimeout(() => side.classList.remove(cls), 600);
}

export function render(state, { placed } = {}) {
  sides.forEach((side, player) => {
    const board = $('.board', side);
    board.replaceChildren();
    state.boards[player].forEach((column, colIdx) => {
      const colEl = document.createElement('div');
      colEl.className = 'column';
      colEl.dataset.col = colIdx;

      const cells = document.createElement('div');
      cells.className = 'cells';
      for (let row = 0; row < CONFIG.rows; row++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        const value = column[row];
        if (value != null) {
          const n = countInColumn(column, value);
          const cls = [n === 2 ? 'x2' : '', n >= 3 ? 'x3' : ''];
          if (placed && placed.player === player && placed.col === colIdx && placed.row === row) cls.push('drop');
          cell.appendChild(createDie(value, cls.join(' ')));
        }
        cells.appendChild(cell);
      }

      const score = document.createElement('div');
      score.className = 'col-score';
      score.textContent = columnScore(column);

      colEl.append(cells, score);
      board.appendChild(colEl);
    });
    $('.total', side).textContent = boardScore(state.boards[player]);
    side.classList.toggle('turn', state.current === player);
  });
}

// ---------- Dé lancé ----------

export async function showRoll(player, value) {
  currentDie = value;
  sides.forEach((s) => $('.tray', s).replaceChildren());
  const die = createDie(value, 'rolling');
  $('.tray', sides[player]).appendChild(die);

  // Le dé bascule d'une face à l'autre, une fois à plat, une fois sur la pointe
  const start = performance.now();
  while (performance.now() - start < CONFIG.rollDuration - 80) {
    setDieFace(die, 1 + Math.floor(Math.random() * CONFIG.faces));
    die.classList.toggle('tilt');
    await wait(70);
  }
  die.classList.remove('tilt');
  setDieFace(die, value);
  await wait(80);
  die.classList.remove('rolling');
}

export function clearTray(player) {
  $('.tray', sides[player]).replaceChildren();
  currentDie = null;
}

// ---------- Animations ----------

// Le dé qu'on vient de poser quitte le cercueil et tombe dans sa niche.
// Il avance image par image, calé sur la grille de pixels.
export async function land(player) {
  const die = $('.die.drop', sides[player]);
  if (!die || calm.matches) return;
  const centre = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [x0, y0] = centre($('.tray', sides[player]));
  const [x1, y1] = centre(die);
  const px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--px')) || 4;
  const snap = (v) => Math.round(v / px) * px;
  const frames = CONFIG.throwFrames;
  for (let i = 0; i < frames; i++) {
    const k = i / frames;
    const hop = Math.sin(k * Math.PI) * 30 * px;
    die.style.transform = `translate(${snap((x0 - x1) * (1 - k))}px, ${snap((y0 - y1) * (1 - k) - hop)}px)`;
    die.classList.toggle('tilt', i % 2 === 1);
    await wait(CONFIG.throwDuration / frames);
  }
  die.style.transform = '';
  die.classList.remove('tilt');
}

export async function shatter({ player, col, value }) {
  sides[player]
    .querySelectorAll(`.column[data-col="${col}"] .die[data-value="${value}"]`)
    .forEach((d) => {
      d.classList.remove('threat');
      d.classList.add('shatter');
    });
  await wait(CONFIG.destroyDuration);
}

export function setStatus(text) {
  statusEl.textContent = text;
}
