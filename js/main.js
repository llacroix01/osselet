// Point d'entrée : écrans (titre, comment jouer, fin), boucle de partie,
// branchement IA / UI / événements.
import { CONFIG } from './config.js';
import { createGame, rollDie, withDie, placeDie, isOver, winner, scores, validColumns, countInColumn } from './jeu/game.js';
import { chooseColumn } from './jeu/ai.js';
import { emit } from './events.js';
import './interface/pixels.js';
import * as ui from './interface/ui.js';
import { buildHowto } from './interface/howto.js';
import { showTrophies, tally } from './interface/vitrine.js';
import { catchUp } from './trophees.js';
import { initAudio } from './interface/audio.js';
import { initDecor } from './interface/decor.js';
import { initStory } from './histoire/story.js';

const $ = (sel) => document.querySelector(sel);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const settings = { mode: 'ai', level: 'medium', sound: loadSound() };

// Partie en cours : { names, portraits, level } (level absent = deux humains).
// Le mode histoire y ajoute : first, roll, beforeInput, absorbs, afterPlay, forfeit, onEnd.
let match = null;
let state = null;
let gameId = 0; // invalide les tours asynchrones d'une partie abandonnée
let busy = false;

const isAI = (player) => Boolean(match.level) && player === 1;

// ---------- Partie ----------

function quickMatch() {
  if (settings.mode !== 'ai') return { names: ['Joueur 1', 'Joueur 2'], portraits: CONFIG.portraits };
  const foe = CONFIG.levels[settings.level];
  return { names: ['Toi', foe.opponent], portraits: [CONFIG.portraits[0], foe.portrait], level: settings.level };
}

// Installe les joueurs devant une table vide
function seat(newMatch) {
  gameId++;
  busy = true;
  match = newMatch;
  state = createGame(match.first ?? (Math.random() < 0.5 ? 0 : 1));
  ui.setPlayers(match.names, match.portraits);
  ui.disableInput();
  ui.clearTray(0);
  ui.clearTray(1);
  ui.setStatus('');
  ui.render(state);
}

function startGame(newMatch = quickMatch()) {
  seat(newMatch);
  hideScreens();
  emit('start', { settings, state });
  nextTurn(gameId);
}

async function nextTurn(id) {
  if (id !== gameId) return;
  if (isOver(state) || match.forfeit?.()) return endGame();

  const player = state.current;
  const die = match.roll?.(state) ?? rollDie();
  await throwDie(id, die);
  if (id !== gameId) return;

  if (isAI(player)) {
    ui.setStatus(`${match.names[player]} réfléchit…`);
    const [min, max] = CONFIG.aiDelay;
    await wait(min + Math.random() * (max - min));
    if (id !== gameId) return;
    await play(id, chooseColumn(match.level, state));
  } else {
    await match.beforeInput?.();
    if (id === gameId) acceptInput();
  }
}

async function throwDie(id, die) {
  const player = state.current;
  state = withDie(state, die);
  ui.setStatus(`${match.names[player]} lance…`);
  emit('roll', { player, die });
  await ui.showRoll(player, die);
}

function acceptInput() {
  const player = state.current;
  ui.setStatus(match.level ? 'À toi de poser' : `${match.names[player]}, à toi de poser`);
  busy = false;
  ui.enableInput(player, validColumns(state, player));
}

async function play(id, col) {
  busy = true;
  ui.disableInput();
  const result = placeDie(state, col);
  const { placed, destroyed } = result;

  ui.clearTray(placed.player);
  ui.render(result.afterPlace, { placed });
  await ui.land(placed.player);
  if (id !== gameId) return;
  const count = countInColumn(result.afterPlace.boards[placed.player][col], placed.value);
  emit('place', { ...placed, count });

  const absorbed = destroyed.count > 0 && Boolean(match.absorbs?.(destroyed));
  if (destroyed.count > 0 && !absorbed) {
    emit('destroy', destroyed);
    ui.react(destroyed.player, 'hit');
    await ui.shatter(destroyed);
    if (id !== gameId) return;
  }

  state = absorbed ? { ...result.state, boards: result.afterPlace.boards } : result.state;
  ui.render(state);
  emit('turn', state);
  await match.afterPlay?.({ placed, destroyed, absorbed, state });
  nextTurn(id);
}

function endGame() {
  const w = winner(state);
  const [a, b] = scores(state);
  const { names, portraits } = match;
  ui.setStatus('Partie terminée');
  const outcome = match.forfeit?.() ? 'lose' : w === -1 ? 'tie' : w === 1 && match.level ? 'lose' : 'win';
  emit('gameOver', { winner: w, scores: [a, b], outcome });
  if (match.onEnd) return match.onEnd({ outcome, scores: [a, b] });

  let title;
  if (w === -1) title = 'Égalité';
  else if (match.level) title = w === 0 ? 'Victoire' : 'Défaite';
  else title = `${names[w]} l'emporte`;
  $('#end-title').textContent = title;
  // Le vainqueur prend la pose (en cas d'égalité : l'adversaire, qui n'en revient pas)
  $('#end-portrait').src = `art/personnages/${portraits[w === 0 ? 0 : 1]}.png`;
  $('#end-detail').textContent = `${names[0]} ${a} · ${b} ${names[1]}`;
  showScreen('end');
}

// Ce que le mode histoire peut faire de la table
const table = {
  show(names, portraits) {
    seat({ names, portraits, first: 0 });
    hideScreens();
  },
  duel: (options) => new Promise((onEnd) => startGame({ ...options, onEnd })),
  canAct: () => !busy && !currentScreen() && !isAI(state.current),
  pause() {
    busy = true;
    ui.disableInput();
  },
  resume: acceptInput,
  // Relance le dé en main : la nouvelle face est toujours différente
  reroll() {
    let die = match.roll?.(state) ?? rollDie();
    while (die === state.die) die = rollDie();
    return table.setDie(die);
  },
  die: () => state.die,
  async setDie(die) {
    const id = gameId;
    await throwDie(id, die);
    if (id === gameId) acceptInput();
  },
  setBoard(player, board) {
    state = { ...state, boards: state.boards.map((b, p) => (p === player ? board : b)) };
    ui.render(state);
  },
  showScreen,
  quit: openTitle,
};

// ---------- Écrans ----------

const screens = [...document.querySelectorAll('.screen')];
const howto = buildHowto($('#howto'));

// Boutons utilisables d'un écran (l'écran-titre a deux menus, dont un seul visible)
const menuItems = (screen) => [...screen.querySelectorAll('.menu:not(.hidden) button:not(.hidden)')];

function showScreen(id) {
  screens.forEach((s) => s.classList.toggle('hidden', s.id !== id));
  document.body.classList.toggle('in-menu', id !== 'end');
  menuItems($(`#${id}`))[0]?.focus();
}

function hideScreens() {
  screens.forEach((s) => s.classList.add('hidden'));
  document.body.classList.remove('in-menu');
  document.activeElement?.blur();
}

const currentScreen = () => screens.find((s) => !s.classList.contains('hidden')) || null;

function openTitle() {
  emit('menu');
  gameId++;
  ui.disableInput();
  updateTitle();
  showMenu('main');
  showScreen('title');
}

// « Partie rapide » et « Recommencer ? » : des sous-menus gravés sur la même tombe
const MENUS = { main: null, quick: '[data-action=ai]', wipe: '#wipe-menu [data-action=back]' };
let openMenu = 'main';
function showMenu(name) {
  const from = openMenu;
  openMenu = name;
  for (const m of Object.keys(MENUS)) $(`#${m}-menu`).classList.toggle('hidden', m !== name);
  const back = { quick: '[data-action=quick]', wipe: '#wipe' }[from];
  $(MENUS[name] ?? back ?? '[data-action=story]').focus();
}

function startQuick(mode) {
  settings.mode = mode;
  startGame();
}

function openHowto() {
  howto.reset();
  showScreen('howto');
}

function openTrophies() {
  showTrophies();
  showScreen('trophies');
}

// Options du menu titre, modifiables avec ← → ou au clic
const options = { level: CONFIG.levels, sound: CONFIG.sound.modes };

function cycle(key, step) {
  const keys = Object.keys(options[key]);
  const value = keys[(keys.indexOf(settings[key]) + step + keys.length) % keys.length];
  if (key === 'sound') return setSound(value);
  settings[key] = value;
  updateOptions();
}

// ---------- Réglage du son, retenu d'une visite à l'autre ----------

function loadSound() {
  let saved = null;
  try { saved = localStorage.getItem('osselet-son'); } catch { /* stockage bloqué */ }
  return Object.hasOwn(CONFIG.sound.modes, saved ?? '') ? saved : 'all';
}

let soundBeforeMute = 'all';

function setSound(value) {
  if (value === 'off' && settings.sound !== 'off') soundBeforeMute = settings.sound;
  settings.sound = value;
  try { localStorage.setItem('osselet-son', value); } catch { /* stockage bloqué */ }
  updateOptions();
  emit('sound');
}

const toggleMute = () => setSound(settings.sound === 'off' ? soundBeforeMute : 'off');

function updateOptions() {
  $('#opt-level').textContent = CONFIG.levels[settings.level].label;
  $('#opt-sound').textContent = CONFIG.sound.modes[settings.sound].label;
  const muted = settings.sound === 'off';
  const bell = $('#sound-btn');
  bell.classList.toggle('muted', muted);
  bell.setAttribute('aria-pressed', String(!muted));
  bell.title = muted ? 'Remettre le son (M)' : 'Couper le son (M)';
}

// L'écran-titre suit l'histoire : qui s'est levé de table n'y attend plus
function updateTitle() {
  const { label, endings, started } = story.progress();
  catchUp('ending', endings);
  $('#story-label').textContent = started ? 'Continuer' : 'La Nuit du Fossoyeur';
  $('#story-progress').textContent = label;
  $('#wipe').classList.toggle('hidden', !started);
  $('#trophy-tally').textContent = tally();
  $('#rival-you').classList.toggle('hidden', endings.includes('candle'));
  $('#rival-host').classList.toggle('hidden', endings.includes('name'));
}

const actions = {
  story: () => story.start(),
  wipe: () => showMenu('wipe'),
  'confirm-wipe': () => story.start({ fresh: true }),
  quick: () => showMenu('quick'),
  ai: () => startQuick('ai'),
  duo: () => startQuick('2p'),
  back: () => showMenu('main'),
  replay: () => startGame(),
  trophies: openTrophies,
  howto: openHowto,
  title: openTitle,
  level: () => cycle('level', 1),
  sound: () => cycle('sound', 1),
  mute: toggleMute,
};

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action], [data-page]');
  if (!btn) return;
  actions[btn.dataset.action]?.();
  if (!['ai', 'duo', 'replay', 'story', 'confirm-wipe'].includes(btn.dataset.action)) emit('select');
  // Sans quoi Entrée, en pleine partie, rappuierait sur la cloche
  if (btn.id === 'sound-btn') {
    btn.blur();
    if (currentScreen()) menuItems(currentScreen())[0]?.focus();
  }
});

// Le survol déplace le focus : un seul élément en surbrillance, souris ou clavier
document.addEventListener('mouseover', (e) => {
  const btn = e.target.closest('.menu button');
  if (btn && btn !== document.activeElement) btn.focus({ preventScroll: true });
});

document.addEventListener('focusin', (e) => {
  if (e.target.matches('.menu button')) emit('move');
});

document.addEventListener('keydown', (e) => {
  if (e.target.matches?.('input') && e.key !== 'Escape') return;
  if (e.key.toLowerCase() === 'm' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) return toggleMute();

  const screen = currentScreen();
  if (!screen) {
    if (e.key === 'Escape') openTitle();
    return;
  }

  if (screen.id === 'howto') {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.key === 'ArrowLeft' ? howto.prev() : howto.next();
      emit('select');
    } else if (e.key === 'Escape' || e.key === 'Backspace') showScreen('title');
    return;
  }

  const items = menuItems(screen);
  const focused = document.activeElement;
  const i = items.indexOf(focused);
  if (items.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    items[(i + step + items.length) % items.length].focus();
  } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && focused?.classList.contains('option')) {
    e.preventDefault();
    cycle(focused.dataset.action, e.key === 'ArrowLeft' ? -1 : 1);
    emit('select');
  } else if (e.key === 'Escape') {
    if (screen.id !== 'title') openTitle();
    else if (openMenu !== 'main') {
      showMenu('main');
      emit('select');
    }
  }
});

// ---------- Démarrage ----------

ui.init({
  onColumn: (player, col) => {
    if (busy || !state || player !== state.current || isAI(player)) return;
    play(gameId, col);
  },
});

initAudio(() => settings.sound);
initDecor();
const story = initStory(table);
updateOptions();
seat(quickMatch());
updateTitle();
showScreen('title');
