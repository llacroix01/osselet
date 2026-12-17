// Dernière nuit : le Sacristain joue lui-même, puis trois fins.
import { emit } from './events.js';
import { LIVES, erasedLetters } from './riddle.js';
import * as ui from './ui.js';
import { $, ENDINGS, save, table, goTo, line, lines, choose, pause, askName, candle, face, offerBones, duel, toggle, showGrave, fadedName, playerName, readableName, oldHits } from './stage.js';

const LEVELS = ['easy', 'medium', 'hard'];
const HIS_NAME = 'augustin';
const TITLES = { coat: 'Le manteau', candle: 'La bougie', name: 'Le nom' };

const bonesGiven = () => save.bones1 + save.bones2 + save.bones3;
const keepsakes = () => [
  save.last === 'kept' && 'la plaque du petit',
  save.seer === 'silent' && 'la carte de la Diseuse',
  save.eye === 'taken' && 'l’œil du Borgne',
].filter(Boolean);
// Ceux à qui l'on a rendu leur nom, et ce qu'ils disent en revenant
const freed = () => [
  save.last === 'given' && ['elie', 'Il m’a rendu mon nom. Je peux bien lui rendre le sien.'],
  save.seer === 'told' && ['odile', 'Je n’ai pas eu besoin des cartes. Celui-là, je m’en souviens.'],
  save.eye === 'forgiven' && ['gaspard', 'Je l’ai lu sur la boîte, en la portant. On n’oublie pas ce qu’on porte.'],
].filter(Boolean);

const plain = (text) => text.normalize('NFD').replace(/[^\p{L}]/gu, '').toLowerCase();

function showName(erased) {
  $('#letters').style.setProperty('--n', [...playerName()].length);
  $('#letters').replaceChildren(...fadedName(erased));
  toggle('letters', true);
}

async function finish(id) {
  emit('toll');
  await pause(1800);
  const endings = ENDINGS.filter((e) => e === id || save.endings.includes(e));
  const left = ENDINGS.length - endings.length;
  goTo('chapters', { endings, lost: 0, attempt: 0, accepted: false });
  await choose('narrator', `Fin : ${TITLES[id]}. ${left ? `Il en reste ${left} à découvrir.` : 'Tu les as toutes vues.'}${
    endings.includes('name') ? '' : ' Quelque part, un nom attend encore qu’on le prononce.'}`, { quit: 'Quitter la table' });
  table.quit();
}

export const night4 = {
  async lastIntro() {
    goTo('lastIntro', { lost: 0, attempt: 0, accepted: false });
    candle(0);
    face('sacristain');
    await pause(500);
    const n = bonesGiven();
    await lines(
      ['sacristain', `Dernière nuit, ${readableName()}. Personne d’autre ne viendra.`],
      ['narrator', n === 0
        ? 'Il cherche des os dans ses manches. Il n’en trouve aucun. Tu ne lui en as jamais laissé.'
        : n === 1
          ? 'Il pose un os sur la table. C’est le tien. Il jouera avec.'
          : `Il pose ${n} os sur la table, un par un. Ce sont les tiens. Il jouera avec.`],
      ['sacristain', 'Les règles n’ont pas changé. À un détail près, que je n’oublierai pas, cette fois.'],
      ['sacristain', 'Quand je détruis vos dés, une lettre s’en va. Quand il n’y en a plus, la chaise est à vous.'],
    );
    goTo('lastDuel');
  },

  async lastDuel() {
    face('sacristain');
    let hits = oldHits();
    const letters = () => showName(erasedLetters([...playerName()].length, hits));
    letters();
    offerBones();
    await pause(500);

    // Plus on lui a laissé d'os, mieux il joue ; il se lasse à chaque revanche
    const strength = bonesGiven() < 3 ? 0 : bonesGiven() < 6 ? 1 : 2;
    let struck = false;
    const outcome = await duel({
      foe: 'sacristain',
      level: LEVELS[Math.max(0, strength - save.attempt)],
      gifts: true,
      stakes: false,
      forfeit: () => hits >= LIVES,
      verdict: {
        win: 'Vous gagnez. Je ne sais pas quoi dire. Cela n’est jamais arrivé.',
        lose: 'C’est fini. Vous voyez, cela ne fait pas mal.',
        tie: 'Égalité. Alors nous sommes deux, sur cette chaise.',
      },

      async beforeInput({ turns }) {
        if (save.attempt > 0) return;
        if (turns === 2) await line('sacristain', 'J’ai creusé ici trente ans, avant vous. On ne remarque pas le fossoyeur. C’est une sorte d’entraînement.');
        if (turns === 4) await line('sacristain', 'Puis on m’a fait asseoir. J’ai attendu qu’on m’appelle. Personne ne savait plus comment.');
        if (turns === 6) await line('sacristain', 'Mon nom ? J’ai fouillé chaque page du registre. Les morts en ont peut-être gardé des morceaux. Ils ne me disent rien, à moi.');
      },

      async afterPlay({ destroyed, absorbed }) {
        if (destroyed.player !== 0 || !destroyed.count || absorbed) return;
        hits++;
        emit('dust');
        letters();
        await pause(700);
        if (!struck && hits < LIVES) {
          struck = true;
          await line('sacristain', 'Une de moins. Vous sentez comme c’est plus léger ?');
        }
      },
    });
    toggle('letters', false);

    if (outcome !== 'lose') return goTo('lastName');
    const answer = await choose('sacristain', 'Le manteau est à votre taille. Ou bien nous rejouons. J’ai le temps.', {
      retry: 'Rejouer',
      accept: 'Prendre le manteau',
    });
    if (answer === 'retry') goTo('lastDuel', { attempt: Math.min(9, save.attempt + 1), lost: 0 });
    else goTo('endCoat', { accepted: true });
  },

  async lastName() {
    face('sacristain');
    candle(2);
    await lines(
      ['narrator', 'Il ouvre le registre à la dernière page. Elle est blanche. Il te tend la plume.'],
      ['sacristain', 'Une formalité. Cette page ferme le livre, et je ne sais pas qui y inscrire.'],
    );
    const typed = await askName('Un nom, je vous prie.');
    if (plain(typed) === HIS_NAME) return goTo('endName');
    await line('sacristain', typed ? `« ${typed} ». Non. Cela ne me dit rien. Et à vous ?` : 'Rien ? C’est ce que j’aurais écrit aussi.');
    goTo(keepsakes().length >= 2 ? 'endCoat' : 'endCandle');
  },

  // Fin 1 : on a tout gardé, ou accepté la défaite
  async endCoat() {
    face('sacristain');
    candle(2);
    const kept = keepsakes();
    await lines(
      ['sacristain', save.accepted || !kept.length
        ? 'Bien. Levez les bras. Voilà.'
        : `Vous avez gardé ${kept.slice(0, -1).join(', ')}${kept.length > 1 ? ' et ' : ''}${kept.at(-1)}. Il ne vous manquait que le manteau.`],
      ['narrator', 'Il pose le manteau sur tes épaules. Il ne pèse rien. Dessous, le Sacristain n’est déjà plus là.'],
    );
    ui.seat(1, 'leaves');
    emit('farewell');
    await pause(2200);
    ui.seat(1, 'arrives');
    table.show(['Toi', '…'], ['sacristain', 'fossoyeur']);
    candle(0);
    ui.spotlight(1);
    emit('start');
    await pause(1200);
    await line('narrator', 'Une bougie neuve. Quelqu’un s’assied en face, de la terre plein les bottes. Il a l’air perdu.');
    await choose('narrator', 'Il attend que tu parles. Les mots viennent tout seuls.', { late: '« Vous êtes en retard. Asseyez-vous. »' });
    await choose('narrator', 'Il regarde sa chaise. Il est déjà dessus.', { sit: '« Enfin… restez assis. »' });
    showGrave(fadedName([...playerName()].length), { verse: 'Il tient le registre.\nIl ne manque personne.' });
    await finish('coat');
  },

  // Fin 2 : ceux que l'on a libérés reviennent
  async endCandle() {
    face('sacristain');
    candle(2);
    const all = [...playerName()].length;
    showName(all);
    await line('narrator', 'Ton nom n’est plus qu’une trace. Puis quelqu’un tire une chaise.');
    const friends = freed();
    for (const [i, [who, text]] of friends.entries()) {
      ui.seat(1, 'arrives');
      face(who);
      emit('card');
      await pause(700);
      await line(who, text);
      showName(Math.floor((all * (friends.length - 1 - i)) / friends.length));
      emit('farewell');
      await pause(900);
    }
    await line(friends.at(-1)[0], `${playerName()}.`);
    ui.seat(1, 'arrives');
    face('sacristain');
    await pause(700);
    await lines(
      ['sacristain', 'On vous a appelé. Alors c’est ainsi que l’on fait.'],
      ['sacristain', 'Soufflez la bougie en partant. Moi, je garde la chaise au chaud.'],
    );
    await choose('narrator', 'La flamme tremble. Tu sens tes jambes.', { blow: 'Souffler la bougie' });
    emit('gust');
    toggle('letters', false);
    toggle('blackout', true);
    await pause(1800);
    showGrave([playerName()], { verse: 'On l’a appelé.\nIl s’est levé.' });
    toggle('blackout', false);
    await finish('candle');
  },

  // Fin 3 : on lui rend son nom
  async endName() {
    face('sacristain');
    candle(2);
    await lines(
      ['narrator', 'La plume gratte. Il lit. Pour la première fois, ses mains tremblent.'],
      ['sacristain', 'Où avez-vous trouvé cela ?'],
    );
    ui.setName(1, 'Augustin');
    await lines(
      ['augustin', 'Augustin.'],
      ['augustin', 'On m’appelait ainsi pour le dîner. Il faisait encore jour.'],
      ['augustin', 'Je vous ai volé une nuit, et vous me rendez ça. Pardon. Je crois que je vais me lever, maintenant.'],
    );
    ui.seat(1, 'leaves');
    emit('farewell');
    await pause(2200);
    await lines(
      ['narrator', 'Sa chaise est vide. Il a laissé les clés, le registre ouvert, et tous les noms dedans. Le tien est entier.'],
      ['narrator', 'Il n’y a plus personne pour te dire de rester assis.'],
    );
    showGrave(['Augustin'], { verse: 'Il attendait\nqu’on l’appelle.' });
    await finish('name');
  },
};
