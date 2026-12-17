// Règles pures (aucun accès au DOM). L'état est immuable : chaque action renvoie un nouvel état.
//
// state = {
//   boards: [board0, board1],  // board = tableau de colonnes, colonne = tableau de valeurs (ordre de pose)
//   current: 0 | 1,            // joueur dont c'est le tour
//   die: number | null,        // dé lancé en attente de placement
//   turn: number,
// }
import { CONFIG } from '../config.js';

const emptyBoard = () => Array.from({ length: CONFIG.columns }, () => []);

export const opponent = (player) => 1 - player;

export function createGame(first = 0) {
  return { boards: [emptyBoard(), emptyBoard()], current: first, die: null, turn: 0 };
}

export function rollDie(rng = Math.random) {
  return 1 + Math.floor(rng() * CONFIG.faces);
}

export function withDie(state, die) {
  return { ...state, die };
}

export const isColumnFull = (column) => column.length >= CONFIG.rows;
export const isBoardFull = (board) => board.every(isColumnFull);
export const isOver = (state) => state.boards.some(isBoardFull);

export function validColumns(state, player = state.current) {
  const cols = [];
  state.boards[player].forEach((c, i) => {
    if (!isColumnFull(c)) cols.push(i);
  });
  return cols;
}

function setColumn(state, player, colIdx, column) {
  const boards = state.boards.map((board, p) =>
    p !== player ? board : board.map((c, i) => (i === colIdx ? column : c)),
  );
  return { ...state, boards };
}

export function addDie(state, player, col, value) {
  const column = state.boards[player][col];
  if (isColumnFull(column)) throw new Error(`Colonne ${col} pleine`);
  return setColumn(state, player, col, [...column, value]);
}

export function removeValue(state, player, col, value) {
  const column = state.boards[player][col];
  const kept = column.filter((v) => v !== value);
  return { state: setColumn(state, player, col, kept), count: column.length - kept.length };
}

// Pose le dé courant dans la colonne `col` du joueur courant, détruit les dés
// identiques en face, puis passe la main. Renvoie aussi l'état intermédiaire
// (dé posé, rien détruit) pour permettre à l'UI d'animer dans l'ordre.
export function placeDie(state, col) {
  const player = state.current;
  const value = state.die;
  if (value == null) throw new Error('Aucun dé lancé');
  if (!validColumns(state, player).includes(col)) throw new Error(`Colonne invalide : ${col}`);

  const afterPlace = addDie(state, player, col, value);
  const row = afterPlace.boards[player][col].length - 1;
  const opp = opponent(player);
  const { state: afterDestroy, count } = removeValue(afterPlace, opp, col, value);

  const next = {
    ...afterDestroy,
    die: null,
    turn: state.turn + 1,
    current: isOver(afterDestroy) ? player : opp,
  };

  return {
    state: next,
    afterPlace: { ...afterPlace, die: null },
    placed: { player, col, row, value },
    destroyed: { player: opp, col, value, count },
  };
}

export const countInColumn = (column, value) => column.filter((v) => v === value).length;

// Chaque valeur compte valeur × n × n (n = nombre d'occurrences dans la colonne).
export function columnScore(column) {
  const counts = {};
  for (const v of column) counts[v] = (counts[v] || 0) + 1;
  let total = 0;
  for (const [v, n] of Object.entries(counts)) total += Number(v) * n * n;
  return total;
}

export const boardScore = (board) => board.reduce((s, c) => s + columnScore(c), 0);
export const scores = (state) => state.boards.map(boardScore);

// 0 ou 1 = gagnant, -1 = égalité, null = partie en cours.
export function winner(state) {
  if (!isOver(state)) return null;
  const [a, b] = scores(state);
  if (a === b) return -1;
  return a > b ? 0 : 1;
}
