// « La Nuit du Fossoyeur » : enchaînement des nuits et branchements.
// Les scènes sont dans night1.js et night2.js, leurs outils communs dans stage.js.
import { on } from './events.js';
import { night1 } from './night1.js';
import { night2 } from './night2.js';
import { $, actions, save, load, goTo, choose, candle, face, stop, currentToken, setTable } from './stage.js';

const restart = () => goTo('intro', { lost: 0, attempt: 0, bones1: 0, bones2: 0, plate: save.last === 'kept' });

const scenes = {
  ...night1,
  ...night2,

  // Toutes les nuits écrites sont finies : on peut en rejouer une
  async dawn() {
    const answer = await choose('sacristain', 'Le Borgne se fait attendre. Rejouons, voulez-vous ?', {
      seer: 'La nuit de la Diseuse',
      restart: 'Repartir du début',
    });
    if (answer === 'seer') goTo('seerIntro');
    else restart();
  },
};

async function start() {
  stop();
  load(scenes);
  const mine = currentToken();
  document.body.classList.add('story');
  candle(0);
  face('sacristain');
  if (save.scene !== 'intro' && save.scene !== 'dawn') {
    const answer = await choose('sacristain', 'Votre chaise est encore tiède. Façon de parler.', {
      resume: 'Reprendre la nuit',
      restart: 'Repartir du début',
    });
    if (answer === 'restart') restart();
  }
  while (mine === currentToken()) await scenes[save.scene]();
}

export function initStory(tableApi) {
  setTable(tableApi);
  on('menu', stop);

  for (const id of ['sacrifice', 'epitaph', 'cards']) {
    $(`#${id}`).addEventListener('click', (e) => {
      e.currentTarget.blur();
      actions[id]?.();
    });
  }
  const keys = { r: 'sacrifice', t: 'cards' };
  document.addEventListener('keydown', (e) => {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) actions[keys[e.key.toLowerCase()]]?.();
  });
  return { start };
}
