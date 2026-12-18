// Ce que toutes les nuits partagent : personnages, sauvegarde, récit, duel, sacrifice.
// Chaque nuit (night1.js, night2.js…) est un ensemble de scènes écrites avec ces outils.
import { emit } from '../events.js';
import { rollDie } from '../jeu/game.js';
import { erasedLetters, defeats } from './riddle.js';
import { say, ask, askText, close } from '../interface/dialogue.js';
import { commun, decor as decorTexts, noms } from './textes.js';
import * as ui from '../interface/ui.js';
import * as decor from '../interface/decor.js';

export const $ = (sel) => document.querySelector(sel);

// ---------- Personnages ----------
// Leurs noms sont dans textes.js
const CAST = {
  sacristain: { portrait: 'sacristain', voice: 'sacristain' },
  mousse: { portrait: 'mousse', voice: 'mousse' },
  elie: { portrait: 'mousse', voice: 'mousse' },
  diseuse: { portrait: 'diseuse', voice: 'diseuse' },
  odile: { portrait: 'diseuse', voice: 'diseuse' },
  borgne: { portrait: 'borgne', voice: 'borgne' },
  gaspard: { portrait: 'borgne', voice: 'borgne' },
  augustin: { portrait: 'sacristain', voice: 'sacristain' },
  narrator: {},
};
const speaker = (who) => ({ ...CAST[who], name: noms[who] });
export const MAX_BONES = 3; // os que l'on peut s'arracher par nuit ; chacun a son portrait
const gravedigger = () => (save.lost ? `fossoyeur-${save.lost}` : 'fossoyeur');

// ---------- Sauvegarde ----------
const KEY = 'osselet-prologue';
export const ENDINGS = ['coat', 'candle', 'name'];
const PRICES = [null, 'eye', 'card', 'plate', 'letter'];
const FRESH = {
  v: 2,
  scene: 'intro',
  name: '',
  lost: 0, // os arrachés cette nuit
  attempt: 0,
  night: 0, // fois où la première nuit a été terminée
  // Pour chaque nuit perdue : 'claimed', la maison a tout repris (pas de choix, une lettre de moins)
  last: null, // nuit 1 : 'given', 'kept' ou 'claimed'
  plate: false, // plaque d'Élie en poche
  cracked: false, // trouvée trop tard : fendue, elle ne protège plus
  bones1: 0, // os laissés au Sacristain, par nuit
  bones2: 0,
  bones3: 0,
  seer: null, // nuit 2 : 'told', 'silent' ou 'claimed'
  caught: false, // nuit 2 : mensonge repéré
  card: false, // carte blanche, pas encore montrée
  eye: null, // nuit 3 : 'forgiven', 'taken' ou 'claimed'
  cheat: false, // nuit 3 : a appris à tricher
  accepted: false, // nuit 4 : a pris le manteau sans gagner
  paid: null, // nuit 4 : prix de la revanche, 'eye', 'card', 'plate' ou 'letter'
  endings: [], // fins découvertes : 'coat', 'candle', 'name'
};

export let save = null;
export let table = null; // la table de jeu, fournie par main.js

// Lit la sauvegarde sans commencer à jouer
export function read(scenes) {
  const save = { ...FRESH };
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data?.scene === 'dawn') data.scene = 'eyeIntro'; // l'histoire s'arrêtait là avant la nuit 3
    if (data && typeof data === 'object' && Object.hasOwn(scenes, data.scene)) {
      Object.assign(save, data, { v: FRESH.v, name: String(data.name ?? '').slice(0, 14) });
      for (const k of ['lost', 'bones1', 'bones2', 'bones3']) save[k] = Math.min(MAX_BONES, Math.max(0, Math.trunc(Number(save[k])) || 0));
      save.endings = ENDINGS.filter((e) => Array.isArray(data.endings) && data.endings.includes(e));
      if (!PRICES.includes(save.paid)) save.paid = null;
      if (data.card === undefined) save.card = data.seer === 'silent';
      // Avant la nuit 2, finir le prologue ramenait à son début
      if (!data.v && data.scene === 'intro' && data.night > 0) save.scene = 'seerIntro';
    }
  } catch { /* sauvegarde absente, abîmée ou stockage bloqué */ }
  return save;
}
export const load = (scenes) => { save = read(scenes); };

// Tout effacer : nom, objets, os, nuits. Seules les fins découvertes restent, comme les trophées.
export function wipe(scenes) {
  save = { ...FRESH, endings: read(scenes).endings };
  goTo('intro');
}

// Enregistre et désigne la scène suivante. Entre deux appels, `save` peut changer
// librement : quitter la partie fait repartir du dernier enregistrement.
export function goTo(scene, changes = {}) {
  Object.assign(save, changes, { scene });
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* stockage bloqué */ }
}

// ---------- Récit ----------
let token = 0; // change quand on quitte : la suite du récit interrompu ne s'exécute jamais
export const currentToken = () => token;

// Une étape du récit : reste en suspens si l'on a quitté entre-temps
export function step(promise) {
  const mine = token;
  return promise.then((v) => (mine === token ? v : new Promise(() => {})));
}
export const pause = (ms) => step(new Promise((r) => setTimeout(r, ms)));

const line = (who, text) => step(say({ ...speaker(who), text }));
// Une réplique, ou plusieurs à la suite (formats décrits dans textes.js)
export async function tell(...entries) {
  for (const entry of entries) {
    if (Array.isArray(entry[0])) await tell(...entry);
    else await line(...entry);
  }
}
// Une question ; renvoie la clé de la réponse
export const choose = ({ qui, texte, reponses }) => step(ask({ ...speaker(qui), text: texte }, reponses));
export const askName = (text) =>
  step(askText({ ...speaker('sacristain'), text }, { label: commun.champNom, placeholder: commun.champNom, maxLength: 14 }));

// ---------- Décor ----------
const TOOLS = ['sacrifice', 'cheat', 'blank'];
const PROPS = [...TOOLS, 'epitaph', 'cards', 'letters', 'find', 'keepsakes', 'relic', 'eye', 'blackout'];
export const actions = {}; // ce que font les boutons et touches du récit
export const { bubble } = decor;

export const toggle = (id, visible) => $(`#${id}`).classList.toggle('hidden', !visible);
export const candle = (stage) => { $('#vigil').src = `art/objets/bougie-${stage}.png`; };

// Assoit quelqu'un en face, devant une table vide
export function face(who) {
  table.show([noms.toi, noms[who]], [gravedigger(), CAST[who].portrait]);
  ui.spotlight(1);
  showRelic();
  $('#relic').classList.remove('spent');
}

// La plaque d'Élie sur la table, si on la porte ; fendue, elle ne sert plus
export function showRelic() {
  toggle('relic', save.plate);
  $('#relic').classList.toggle('spent', save.cracked);
  $('#relic').src = `art/objets/${save.cracked ? 'plaque-fendue' : 'plaque'}.png`;
}

// Le nom du joueur, dont les `erased` dernières lettres ont pâli
export const playerName = () => save.name || noms.inconnu;
export function fadedName(erased, name = playerName()) {
  return [...name].map((letter, i, all) =>
    Object.assign(document.createElement('i'), { textContent: letter, className: i >= all.length - erased ? 'gone' : '' }));
}
// Coups déjà portés au nom avant la nuit 4 : la nuit 2, la leçon de triche,
// chaque nuit perdue, et la lettre qu'a pu coûter la revanche
export const oldHits = () => 1 + (save.cheat ? 1 : 0) + defeats(save) + (save.paid === 'letter' ? 1 : 0);
export function readableName(hits = oldHits()) {
  const letters = [...playerName()];
  return letters.slice(0, letters.length - erasedLetters(letters.length, hits)).join('') || '…';
}

// La tombe. dusty : encore couverte de poussière
export function showGrave(nodes, { dusty = false, verse = commun.tombe } = {}) {
  $('#grave-name').replaceChildren(...nodes);
  $('#grave-verse').textContent = verse;
  $('#grave').classList.remove('dusted');
  $('#grave').classList.toggle('clean', !dusty);
  table.showScreen('grave');
}

// Sur la tombe, le nom pâlit : de `before` à `after` coups portés (voir erasedLetters)
export async function fadeOnGrave(before, after) {
  const length = [...playerName()].length;
  const letters = fadedName(erasedLetters(length, before));
  showGrave(letters);
  await pause(1400);
  const gone = erasedLetters(length, after);
  letters.forEach((l, i) => { l.className = i >= length - gone ? 'gone' : ''; });
  emit('dust');
  await pause(2600);
}

// Montre une trouvaille : 'plaque', 'page' ou 'piece'. damaged : fendue, ou déchirée
export function find(item, damaged = false) {
  toggle('find', Boolean(item));
  if (item) $('#find').dataset.item = item;
  $('#find').classList.toggle('cracked', item === 'plaque' && damaged);
  $('#find').classList.toggle('torn', item === 'page' && damaged);
}

// Ce que les morts ont laissé ('flaque', 'cartes', 'piece') : on y lit des lettres en les touchant
export function showKeepsakes(items = []) {
  toggle('keepsakes', items.length > 0);
  document.querySelectorAll('#keepsakes button').forEach((b) => {
    b.classList.toggle('hidden', !items.includes(b.dataset.k));
    b.onclick = () => {
      b.blur();
      emit('card');
      bubble(b, decorTexts.lettres[b.dataset.k], 3600);
    };
  });
}

// Remplace la réaction d'un objet du décor jusqu'à la fin de la scène (voir decor.js)
export const onDecor = decor.when;
// Le joueur agit sur le décor : seulement quand c'est à lui de poser, comme les boutons
export function act(action) {
  if (!table.canAct()) return false;
  table.pause();
  action();
  return true;
}

// Bouton utilisable seulement quand c'est au joueur de poser.
// L'action se termine par table.resume(), table.reroll() ou table.setDie().
// Sans bouton (touche cachée), l'action vaut tant qu'elle est proposée.
export function offer(id, action) {
  actions[id] = () => {
    if ($(`#${id}`)?.classList.contains('hidden') || !table.canAct()) return;
    table.pause();
    action();
  };
}

function resetProps() {
  for (const id of Object.keys(actions)) delete actions[id];
  for (const id of PROPS) toggle(id, false);
  decor.reset();
  decor.hideBubble();
  document.body.classList.remove('story');
  ui.seat(1, '');
}

export function stop() {
  if (!save) return;
  token++;
  save = null;
  close();
  resetProps();
}

export const setTable = (tableApi) => { table = tableApi; };

// ---------- Sacrifice et duel ----------
function countBones() {
  $('#sacrifice .left').textContent = MAX_BONES - save.lost;
  if (save.lost >= MAX_BONES) toggle('sacrifice', false);
}

export function offerBones() {
  toggle('sacrifice', true);
  countBones();
}

// Perd un os ; sans effet s'il n'en reste plus
export async function tear() {
  if (save.lost >= MAX_BONES) return;
  const text = commun.sacrifices[save.lost];
  save.lost++;
  countBones();
  emit('sacrifice');
  ui.setPortrait(0, gravedigger());
  ui.react(0, 'hit');
  await pause(600);
  await tell(text);
}

const CHEATS = 2; // coups d'ongle par duel

// Le joueur a appris à tricher : `C` monte le dé d'une face
export function offerCheat(run) {
  run.cheats = CHEATS;
  $('#cheat .left').textContent = run.cheats;
  toggle('cheat', true);
  offer('cheat', () => {
    run.cheats--;
    $('#cheat .left').textContent = run.cheats;
    toggle('cheat', run.cheats > 0);
    table.setDie((table.die() % 6) + 1);
  });
}

// La carte blanche de la Diseuse : choisir la face du dé, une seule fois
function offerBlank() {
  toggle('blank', true);
  offer('blank', async () => {
    const answer = await choose(commun.carteBlanche);
    if (answer === 'none') return table.resume();
    save.card = false;
    toggle('blank', false);
    emit('card');
    table.setDie(Number(answer.slice(4)));
  });
}

// Duel d'une nuit. `verdict` : réplique du Sacristain selon l'issue ; renvoie cette issue.
// Ce que coûte une défaite, chaque nuit le décide (la maison reprend ce qui était en jeu).
// gifts : la carte, la triche et l'œil servent.
// Les apartés reçoivent `run` : { turns, shield, rerolling, cheats, next }.
export async function duel({ foe, level, verdict, roll, beforeInput, afterPlay, afterTear, forfeit, gifts = false }) {
  const run = { turns: 0, shield: save.plate && !save.cracked, rerolling: false, cheats: 0, next: null };
  const sight = gifts && save.eye === 'taken' && save.paid !== 'eye';

  offer('sacrifice', async () => {
    await tear();
    await afterTear?.(run);
    run.rerolling = true;
    await step(table.reroll());
    run.rerolling = false;
  });
  if (gifts && save.card) offerBlank();
  if (gifts && save.cheat) offerCheat(run);
  toggle('eye', sight);

  const { outcome } = await step(
    table.duel({
      names: [noms.toi, noms[foe]],
      portraits: [gravedigger(), CAST[foe].portrait],
      level,
      first: 0,
      forfeit,

      roll(state) {
        if (state.current !== 0) return null;
        const forced = roll?.(state, run) ?? null;
        if (forced || !sight || run.rerolling) return forced;
        // L'œil de verre montre le dé d'après
        const die = run.next ?? rollDie();
        run.next = rollDie();
        $('#eye b').textContent = run.next;
        return die;
      },

      async beforeInput() {
        run.turns++;
        candle(run.turns < 4 ? 0 : run.turns < 8 ? 1 : 2);
        await beforeInput?.(run);
      },

      // La plaque encaisse une destruction par duel
      absorbs({ player }) {
        if (player !== 0 || !run.shield) return false;
        run.shield = false;
        $('#relic').classList.add('spent');
        emit('shield');
        return true;
      },

      async afterPlay(event) {
        if (event.absorbed) await tell(commun.plaqueRicoche);
        await afterPlay?.(event, run);
      },
    }),
  );

  for (const id of [...TOOLS, 'eye']) toggle(id, false);
  await pause(900);
  ui.spotlight(1);
  await tell(verdict[outcome]);
  return outcome;
}
