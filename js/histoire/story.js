// « La Nuit du Fossoyeur » : enchaînement des nuits et branchements.
// Les textes sont dans textes.js, les scènes dans night1.js à night4.js, leurs outils communs dans stage.js.
import { on } from '../events.js';
import { rejouer, reprise, titre } from './textes.js';
import { night1 } from './night1.js';
import { night2 } from './night2.js';
import { night3 } from './night3.js';
import { night4 } from './night4.js';
import { $, actions, save, load, read, goTo, choose, candle, face, stop, currentToken, setTable, ENDINGS } from './stage.js';

// Recommencer garde la mémoire des choix et des fins : le Sacristain s'en sert
const restart = () => goTo('intro', { lost: 0, attempt: 0, bones1: 0, bones2: 0, bones3: 0, cheat: false, plate: save.last === 'kept' });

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
  return { label, endings };
}

async function start() {
  stop();
  load(scenes);
  const mine = currentToken();
  document.body.classList.add('story');
  candle(0);
  face('sacristain');
  if (save.scene !== 'intro' && save.scene !== 'chapters') {
    const answer = await choose(reprise);
    if (answer === 'restart') restart();
  }
  while (mine === currentToken()) await scenes[save.scene]();
}

export function initStory(tableApi) {
  setTable(tableApi);
  on('menu', stop);

  for (const id of ['sacrifice', 'denounce', 'cheat', 'blank', 'epitaph', 'cards']) {
    $(`#${id}`).addEventListener('click', (e) => {
      e.currentTarget.blur();
      actions[id]?.();
    });
  }
  const keys = { r: 'sacrifice', t: 'cards', d: 'denounce', c: 'cheat', b: 'blank' };
  document.addEventListener('keydown', (e) => {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) actions[keys[e.key.toLowerCase()]]?.();
  });
  return { start, progress };
}
