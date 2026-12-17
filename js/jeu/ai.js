// Stratégies d'IA. Chaque niveau est une fonction (state) => index de colonne.
// Pour ajouter un niveau : ajouter une entrée ici et dans CONFIG.levels.
import { CONFIG } from '../config.js';
import { validColumns, placeDie, scores, isOver, winner, withDie, opponent } from './game.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Choisit la colonne au meilleur score (égalités départagées au hasard).
function bestBy(cols, scoreFn) {
  let best = -Infinity;
  let candidates = [];
  for (const c of cols) {
    const s = scoreFn(c);
    if (s > best + 1e-9) {
      best = s;
      candidates = [c];
    } else if (Math.abs(s - best) <= 1e-9) {
      candidates.push(c);
    }
  }
  return pick(candidates);
}

// Évaluation du point de vue de `me` : écart de score, ou gros bonus/malus si la partie est finie.
function evaluate(state, me) {
  const s = scores(state);
  const diff = s[me] - s[opponent(me)];
  if (isOver(state)) {
    const w = winner(state);
    if (w === me) return 1000 + diff;
    if (w === -1) return 0;
    return -1000 + diff;
  }
  return diff;
}

function easy(state) {
  return pick(validColumns(state));
}

// Glouton : maximise (points gagnés + points détruits chez l'adversaire) sur ce coup.
function medium(state) {
  const me = state.current;
  return bestBy(validColumns(state), (c) => evaluate(placeDie(state, c).state, me));
}

// Expectimax : alterne les coups (max pour moi, min pour l'adversaire) et la moyenne
// sur les dés possibles. `depth` = nombre de coups simulés, le coup courant compris.
function expectimax(state, me, depth) {
  if (depth === 0 || isOver(state)) return evaluate(state, me);
  let total = 0;
  for (let d = 1; d <= CONFIG.faces; d++) total += bestMove(withDie(state, d), me, depth);
  return total / CONFIG.faces;
}

function bestMove(state, me, depth) {
  const maximize = state.current === me;
  let value = maximize ? -Infinity : Infinity;
  for (const c of validColumns(state)) {
    const v = expectimax(placeDie(state, c).state, me, depth - 1);
    value = maximize ? Math.max(value, v) : Math.min(value, v);
  }
  return value;
}

const searchLevel = (depth) => (state) => {
  const me = state.current;
  return bestBy(validColumns(state), (c) => expectimax(placeDie(state, c).state, me, depth - 1));
};

const hard = searchLevel(3);

export const AI = { easy, medium, hard };

export function chooseColumn(level, state) {
  const strategy = AI[level] || AI.medium;
  return strategy(state);
}
