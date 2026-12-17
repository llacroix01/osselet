// Point d'entrée : écrans (titre, comment jouer, fin), boucle de partie,
// branchement IA / UI / événements.
import { CONFIG } from './config.js';
import { createGame, rollDie, withDie, placeDie, isOver, winner, scores, validColumns, countInColumn } from './game.js';
import { chooseColumn } from './ai.js';
import { emit } from './events.js';
import * as ui from './ui.js';
import { buildHowto } from './howto.js';
import { initAudio } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const settings = { mode: 'ai', level: 'medium', sound: loadSound() };
let state = null;
let names = [];
let portraits = [];
let gameId = 0; // invalide les tours asynchrones d'une partie abandonnée
let busy = false;

const isAI = (player) => settings.mode === 'ai' && player === 1;

// ---------- Partie ----------

function seatPlayers() {
  const foe = CONFIG.levels[settings.level];
  const ai = settings.mode === 'ai';
  names = ai ? ['Toi', foe.opponent] : ['Joueur 1', 'Joueur 2'];
  portraits = ai ? [CONFIG.portraits[0], foe.portrait] : CONFIG.portraits;
  ui.setPlayers(names, portraits);
}

function startGame() {
  gameId++;
  busy = false;
  seatPlayers();
  state = createGame(Math.random() < 0.5 ? 0 : 1);
  ui.disableInput();
  ui.clearTray(0);
  ui.clearTray(1);
  ui.render(state);
  hideScreens();
  emit('start', { settings, state });
  nextTurn(gameId);
}

async function nextTurn(id) {
  if (id !== gameId) return;
  if (isOver(state)) return endGame();

  const player = state.current;
  const die = rollDie();
  state = withDie(state, die);
  ui.setStatus(`${names[player]} lance…`);
  emit('roll', { player, die });
  await ui.showRoll(player, die);
  if (id !== gameId) return;

  if (isAI(player)) {
    ui.setStatus(`${names[player]} réfléchit…`);
    const [min, max] = CONFIG.aiDelay;
    await wait(min + Math.random() * (max - min));
    if (id !== gameId) return;
    await play(id, chooseColumn(settings.level, state));
  } else {
    ui.setStatus(settings.mode === 'ai' ? 'À toi de poser' : `${names[player]}, à toi de poser`);
    busy = false;
    ui.enableInput(player, validColumns(state, player));
  }
}

async function play(id, col) {
  busy = true;
  ui.disableInput();
  const result = placeDie(state, col);
  const { placed, destroyed } = result;

  ui.clearTray(placed.player);
  ui.render(result.afterPlace, { placed });
  const count = countInColumn(result.afterPlace.boards[placed.player][col], placed.value);
  emit('place', { ...placed, count });

  if (destroyed.count > 0) {
    emit('destroy', destroyed);
    ui.react(destroyed.player, 'hit');
    await ui.shatter(destroyed);
    if (id !== gameId) return;
  }

  state = result.state;
  ui.render(state);
  emit('turn', state);
  nextTurn(id);
}

function endGame() {
  const w = winner(state);
  const [a, b] = scores(state);
  ui.setStatus('Partie terminée');
  const outcome = w === -1 ? 'tie' : w === 1 && settings.mode === 'ai' ? 'lose' : 'win';
  emit('gameOver', { winner: w, scores: [a, b], outcome });

  let title;
  if (w === -1) title = 'Égalité';
  else if (settings.mode === 'ai') title = w === 0 ? 'Victoire' : 'Défaite';
  else title = `${names[w]} l'emporte`;
  $('#end-title').textContent = title;
  // Le vainqueur prend la pose (en cas d'égalité : l'adversaire, qui n'en revient pas)
  $('#end-portrait').src = `art/${portraits[w === 0 ? 0 : 1]}.svg`;
  $('#end-detail').textContent = `${names[0]} ${a} · ${b} ${names[1]}`;
  showScreen('end');
}

// ---------- Écrans ----------

const screens = [...document.querySelectorAll('.screen')];
const howto = buildHowto($('#howto'));

function showScreen(id) {
  screens.forEach((s) => s.classList.toggle('hidden', s.id !== id));
  document.body.classList.toggle('in-menu', id === 'title' || id === 'howto');
  $(`#${id} .menu button:not(.hidden)`)?.focus();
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
  showScreen('title');
}

function openHowto() {
  howto.reset();
  showScreen('howto');
}

// Options du menu titre, modifiables avec ← → ou au clic
const options = { mode: CONFIG.modes, level: CONFIG.levels, sound: CONFIG.sound.modes };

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
  $('#opt-mode').textContent = CONFIG.modes[settings.mode];
  $('#opt-level').textContent = CONFIG.levels[settings.level].label;
  $('#opt-sound').textContent = CONFIG.sound.modes[settings.sound].label;
  const muted = settings.sound === 'off';
  const bell = $('#sound-btn');
  bell.classList.toggle('muted', muted);
  bell.setAttribute('aria-pressed', String(!muted));
  bell.title = muted ? 'Remettre le son (M)' : 'Couper le son (M)';
  $('#level-item').classList.toggle('hidden', settings.mode !== 'ai');
}

const actions = {
  play: startGame,
  replay: startGame,
  howto: openHowto,
  title: openTitle,
  mode: () => cycle('mode', 1),
  level: () => cycle('level', 1),
  sound: () => cycle('sound', 1),
  mute: toggleMute,
};

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action], [data-page]');
  if (!btn) return;
  actions[btn.dataset.action]?.();
  if (btn.dataset.action !== 'play' && btn.dataset.action !== 'replay') emit('select');
  // Sans quoi Entrée, en pleine partie, rappuierait sur la cloche
  if (btn.id === 'sound-btn') {
    btn.blur();
    $('.screen:not(.hidden) .menu button')?.focus();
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

  const items = [...screen.querySelectorAll('.menu button:not(.hidden)')];
  const focused = document.activeElement;
  const i = items.indexOf(focused);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    items[(i + step + items.length) % items.length].focus();
  } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && focused?.classList.contains('option')) {
    e.preventDefault();
    cycle(focused.dataset.action, e.key === 'ArrowLeft' ? -1 : 1);
    emit('select');
  } else if (e.key === 'Escape' && screen.id === 'end') {
    openTitle();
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
updateOptions();
ui.render(createGame());
seatPlayers();
showScreen('title');
