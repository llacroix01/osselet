// Énigmes du mode histoire. Règles pures (aucun accès au DOM).
import { boardScore, isColumnFull, rollDie } from '../jeu/game.js';

// Nuit 1, l'épitaphe : réunir 3, 1 et 5 dans une même colonne, dans n'importe quel ordre
export const RIDDLE = [3, 1, 5];

const fits = (column) => new Set(column).size === column.length && column.every((v) => RIDDLE.includes(v));

// Colonne la plus avancée : les chiffres déjà réunis (colonnes contenant un intrus exclues)
export function progress(board) {
  return board.filter(fits).reduce((best, c) => (c.length > best.length ? c : best), []);
}

export const solved = (board) => progress(board).length === RIDDLE.length;

// Dé légèrement pipé : `help` = probabilité de donner un chiffre qui manque à une colonne entamée
export function luckyRoll(board, help, rng = Math.random) {
  const found = progress(board.filter((c) => !isColumnFull(c)));
  const missing = RIDDLE.filter((v) => !found.includes(v));
  if (found.length && missing.length && rng() < help) return missing[Math.floor(rng() * missing.length)];
  return rollDie(rng);
}

// Nuit 2, les cartes de la Diseuse : chacune annonce un dé, une seule ment (jamais la première,
// le temps d'installer la confiance). dice = ce qui tombera vraiment.
export function dealCards(rng = Math.random) {
  const dice = Array.from({ length: 4 }, () => rollDie(rng));
  const liar = 1 + Math.floor(rng() * 3);
  const cards = dice.map((d, i) => (i === liar ? 1 + ((d + Math.floor(rng() * 5)) % 6) : d));
  return { cards, dice, liar };
}

// Nuit 3, les courants d'air : tours où la bougie vacille. À l'un d'eux (jamais le premier), il ne triche pas.
export const DRAFTS = [2, 4, 5, 7];
export const honestDraft = (rng = Math.random) => DRAFTS[1 + Math.floor(rng() * (DRAFTS.length - 1))];

// La meilleure triche possible : déplacer un de ses dés, ou le monter d'une face.
// → { board, cols: colonnes touchées, without: la grille privée du dé fautif }, ou null
export function cheat(board) {
  let best = null;
  let top = boardScore(board);
  const consider = (option) => {
    const score = boardScore(option.board);
    if (score > top) [best, top] = [option, score];
  };
  board.forEach((column, from) =>
    column.forEach((value, row) => {
      const without = board.map((c, i) => (i === from ? c.filter((_, r) => r !== row) : c));
      board.forEach((target, to) => {
        if (to !== from && !isColumnFull(target)) consider({ board: without.map((c, i) => (i === to ? [...c, value] : c)), without, cols: [from, to] });
      });
      if (value < 6) consider({ board: board.map((c, i) => (i === from ? c.with(row, value + 1) : c)), without, cols: [from] });
    }),
  );
  return best;
}

// Nuit 4 : au bout de LIVES coups, le nom a entièrement disparu
export const LIVES = 6;
export function erasedLetters(length, hits) {
  if (hits >= LIVES) return length;
  if (hits <= 1) return Math.min(hits, length);
  return Math.min(length - 1, Math.max(1, Math.round((length * hits) / LIVES)));
}

// ---------- Ce que coûtent les défaites ----------
// Nuits perdues : la maison a repris l'objet ('claimed'), et une lettre du nom avec
export const defeats = ({ last, seer, eye }) => [last, seer, eye].filter((v) => v === 'claimed').length;

// Nuit 4, la revanche : le Sacristain prend le souvenir le plus précieux qui reste,
// sinon une lettre de plus. null : cette lettre était la dernière, il n'y a plus rien à miser.
export function revengePrice({ last, seer, eye }, hits) {
  if (eye === 'taken') return 'eye';
  if (seer === 'silent') return 'card';
  if (last === 'kept') return 'plate';
  return hits + 1 < LIVES ? 'letter' : null;
}

// La fin qu'appelle le registre : le nom retrouvé, sinon la bougie si au moins deux âmes
// ont été rendues à leur nom, sinon le manteau (on a gardé, ou perdu, presque tout)
export function chooseEnding({ last, seer, eye }, named) {
  if (named) return 'name';
  const freed = [last === 'given', seer === 'told', eye === 'forgiven'].filter(Boolean).length;
  return freed >= 2 ? 'candle' : 'coat';
}
