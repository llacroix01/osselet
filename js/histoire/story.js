// « La Nuit du Fossoyeur » : enchaînement des nuits et branchements.
// Les textes sont dans textes.js, les scènes dans night1.js à night4.js, leurs outils communs dans stage.js.
import { on } from '../events.js';
import { decor, rejouer, titre } from './textes.js';
import { night1 } from './night1.js';
import { night2 } from './night2.js';
import { night3 } from './night3.js';
import { night4 } from './night4.js';
import { $, actions, save, load, read, wipe, goTo, choose, candle, face, stop, currentToken, setTable, bubble, ENDINGS } from './stage.js';

// Rejouer la première nuit, une fois l'histoire finie, garde la mémoire des choix :
// le Sacristain s'en sert. « Recommencer », sur l'écran-titre, efface tout (wipe).
const restart = () => goTo('intro', {
  lost: 0, attempt: 0, bones1: 0, bones2: 0, bones3: 0, cheat: false, paid: null,
  plate: save.last === 'kept', cracked: save.last === 'kept' && save.cracked,
});

// En histoire, le décor que l'on touche dit quelque chose : une phrase après l'autre
const said = {};
function remark({ kind, side, el, handled }) {
  if (handled || !save) return;
  const lines = kind === 'face' && side === 0 ? decor.faceToi : decor[kind];
  if (!lines) return;
  said[kind] = ((said[kind] ?? -1) + 1) % lines.length;
  bubble(el, lines[said[kind]]);
}

const scenes = {
  ...night1,
  ...night2,
  ...night3,
  ...night4,

  // L'histoire est finie : on peut reprendre n'importe quelle nuit
  async chapters() {
    const answer = await choose(save.endings.includes('name') ? rejouer.sacristainParti : rejouer.normal);
    if (answer === 'intro') restart();
    else goTo(answer);
  },
};

// Où en est l'histoire, pour l'écran-titre
function progress() {
  const { scene, name, endings } = read(scenes);
  let label = titre.nuits[[night1, night2, night3, night4].findIndex((night) => Object.hasOwn(night, scene))];
  if (scene === 'chapters') label = titre.fini(endings.length, ENDINGS.length);
  else if (scene === 'intro' && !name) label = titre.debut;
  // Commencée : un nom est inscrit, ou l'on est allé plus loin que la chaise
  const started = Boolean(name) || scene !== 'intro';
  return { label, endings, started };
}

async function start({ fresh = false } = {}) {
  stop();
  if (fresh) wipe(scenes);
  else load(scenes);
  const mine = currentToken();
  document.body.classList.add('story');
  candle(0);
  face('sacristain');
  while (mine === currentToken()) await scenes[save.scene]();
}

export function initStory(tableApi) {
  setTable(tableApi);
  on('menu', stop);
  on('poke', remark);

  for (const id of ['sacrifice', 'cheat', 'blank']) {
    $(`#${id}`).addEventListener('click', (e) => {
      e.currentTarget.blur();
      actions[id]?.();
    });
  }
  // Les pouvoirs ont leurs raccourcis ; T et D (accuser une carte, dénoncer) ne sont dits nulle part
  const keys = { r: 'sacrifice', t: 'cards', d: 'denounce', c: 'cheat', b: 'blank' };
  document.addEventListener('keydown', (e) => {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) actions[keys[e.key.toLowerCase()]]?.();
  });
  return { start, progress };
}
