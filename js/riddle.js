// Énigmes du mode histoire. Règles pures (aucun accès au DOM).
import { isColumnFull, rollDie } from './game.js';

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
