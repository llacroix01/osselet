// Ce que toutes les nuits partagent : personnages, sauvegarde, récit, duel, sacrifice.
// Chaque nuit (night1.js, night2.js…) est un ensemble de scènes écrites avec ces outils.
import { emit } from './events.js';
import { say, ask, askText, close } from './dialogue.js';
import * as ui from './ui.js';

export const $ = (sel) => document.querySelector(sel);

// ---------- Personnages ----------
const CAST = {
  sacristain: { name: 'Le Sacristain', portrait: 'sacristain', voice: 'sacristain' },
  mousse: { name: 'Le Mousse', portrait: 'mousse', voice: 'mousse' },
  elie: { name: 'Élie', portrait: 'mousse', voice: 'mousse' },
  diseuse: { name: 'La Diseuse', portrait: 'diseuse', voice: 'diseuse' },
  odile: { name: 'Odile', portrait: 'diseuse', voice: 'diseuse' },
  narrator: {},
};
export const MAX_BONES = 3; // os que l'on peut s'arracher par nuit ; chacun a son portrait
const gravedigger = () => (save.lost ? `fossoyeur-${save.lost}` : 'fossoyeur');

const SACRIFICE = [
  'Ton doigt vient sans effort, comme une racine dans la terre molle. Pas une goutte de sang.',
  'La peau de ta mâchoire s’en va avec l’os. Tu ne sens rien. Personne ne fait de remarque.',
  'Tu passes la main sur ton visage. Il n’y a plus de visage.',
];

// ---------- Sauvegarde ----------
const KEY = 'osselet-prologue';
const FRESH = {
  v: 2,
  scene: 'intro',
  name: '',
  lost: 0, // os arrachés cette nuit
  attempt: 0,
  night: 0, // fois où la première nuit a été terminée
  last: null, // nuit 1 : 'given' ou 'kept'
  plate: false, // plaque d'Élie en poche
  bones1: 0, // os laissés au Sacristain, par nuit
  bones2: 0,
  seer: null, // nuit 2 : 'told' ou 'silent'
  caught: false, // nuit 2 : mensonge repéré
};

export let save = null;
export let table = null; // la table de jeu, fournie par main.js

export function load(scenes) {
  save = { ...FRESH };
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data && typeof data === 'object' && Object.hasOwn(scenes, data.scene)) {
      Object.assign(save, data, { v: FRESH.v, name: String(data.name ?? '').slice(0, 14) });
      for (const k of ['lost', 'bones1', 'bones2']) save[k] = Math.min(MAX_BONES, Math.max(0, Math.trunc(Number(save[k])) || 0));
      // Avant la nuit 2, finir le prologue ramenait à son début
      if (!data.v && data.scene === 'intro' && data.night > 0) save.scene = 'seerIntro';
    }
  } catch { /* sauvegarde absente, abîmée ou stockage bloqué */ }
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
export const line = (who, text) => step(say({ ...CAST[who], text }));
export const choose = (who, text, choices) => step(ask({ ...CAST[who], text }, choices));
export const pause = (ms) => step(new Promise((r) => setTimeout(r, ms)));
export const askName = (text) =>
  step(askText({ ...CAST.sacristain, text }, { label: 'Ton nom', placeholder: 'Ton nom', maxLength: 14 }));
export async function lines(...list) {
  for (const [who, text] of list) await line(who, text);
}

// ---------- Décor ----------
const PROPS = ['sacrifice', 'epitaph', 'cards', 'find', 'relic'];
export const actions = {}; // ce que font les boutons et touches du récit

export const toggle = (id, visible) => $(`#${id}`).classList.toggle('hidden', !visible);
export const candle = (stage) => { $('#vigil').src = `art/bougie-${stage}.svg`; };

// Assoit quelqu'un en face, devant une table vide
export function face(who) {
  table.show(['Toi', CAST[who].name], [gravedigger(), CAST[who].portrait]);
  ui.spotlight(1);
  toggle('relic', save.plate);
  $('#relic').classList.remove('spent');
}

// Montre une trouvaille dans son tiroir : 'plaque' ou 'page'
export function find(item) {
  toggle('find', Boolean(item));
  if (item) $('#find').dataset.item = item;
}

// Bouton utilisable seulement quand c'est au joueur de poser.
// L'action se termine par table.resume() ou table.reroll().
export function offer(id, action) {
  actions[id] = () => {
    if ($(`#${id}`).classList.contains('hidden') || !table.canAct()) return;
    table.pause();
    action();
  };
}

function resetProps() {
  for (const id of PROPS) {
    delete actions[id];
    toggle(id, false);
  }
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
  const text = SACRIFICE[save.lost];
  save.lost++;
  countBones();
  emit('sacrifice');
  ui.setPortrait(0, gravedigger());
  ui.react(0, 'hit');
  await pause(600);
  await line('narrator', text);
}

// Duel d'une nuit. `verdict` : réplique du Sacristain selon l'issue.
// Les apartés reçoivent `run` : { turns, shield, rerolling }.
export async function duel({ foe, level, verdict, roll, beforeInput, afterPlay, afterTear }) {
  const run = { turns: 0, shield: save.plate, rerolling: false };

  offer('sacrifice', async () => {
    await tear();
    await afterTear?.(run);
    run.rerolling = true;
    await step(table.reroll());
    run.rerolling = false;
  });

  const { outcome } = await step(
    table.duel({
      names: ['Toi', CAST[foe].name],
      portraits: [gravedigger(), CAST[foe].portrait],
      level,
      first: 0,
      roll: (state) => (state.current === 0 ? roll?.(state, run) ?? null : null),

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
        if (event.absorbed) await line('narrator', 'Le coup ricoche sur la plaque. Tes dés tiennent bon.');
        await afterPlay?.(event, run);
      },
    }),
  );

  toggle('sacrifice', false);
  await pause(900);
  ui.spotlight(1);
  await line('sacristain', verdict[outcome]);
  if (outcome === 'lose') await tear();
}
