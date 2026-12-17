// Deuxième nuit : La Diseuse, ses quatre cartes et la page du registre.
import { emit } from './events.js';
import { dealCards } from './riddle.js';
import * as ui from './ui.js';
import { $, save, table, goTo, line, lines, choose, pause, askName, candle, face, find, offer, offerBones, duel, tear, toggle } from './stage.js';

const A_DIE = ['', 'un as', 'un deux', 'un trois', 'un quatre', 'un cinq', 'un six'];
const RANK = ['La première', 'La deuxième', 'La troisième', 'La quatrième'];
const NEW_BONES = [
  'Vous avez encore tous vos os. Cela se remarque.',
  'Un os neuf, à ce que je vois. L’ancien, je le garde.',
  'Deux os neufs, à ce que je vois. Les anciens, je les garde.',
  'Trois os neufs, à ce que je vois. Les anciens, je les garde.',
];

const cardEls = [...document.querySelectorAll('#cards b')];

export const night2 = {
  async seerIntro() {
    goTo('seerIntro', { lost: 0, seer: null, caught: false });
    candle(0);
    face('sacristain');
    await pause(500);
    await lines(
      ['sacristain', `Deuxième nuit, ${save.name || 'Personne'}. Vous voyez, on s’y fait.`],
      ['sacristain', NEW_BONES[save.bones1]],
      ['sacristain', save.last === 'kept'
        ? 'Le petit cherche son nom sous les tables. Ce soir, je vous ai trouvé quelqu’un d’autre.'
        : 'La chaise du petit est encore mouillée. J’y ai fait asseoir quelqu’un d’autre.'],
      ['sacristain', 'Elle prétend tout savoir d’avance. Ne la contredisez pas, elle est susceptible.'],
    );
    goTo('seerDuel');
  },

  async seerDuel() {
    face('diseuse');
    ui.seat(1, 'arrives');
    await pause(700);
    await lines(
      ['diseuse', 'Je savais que vous viendriez.'],
      ['diseuse', 'Et je savais que vous ne répondriez rien.'],
    );

    const { cards, dice, liar } = dealCards();
    const ruledOut = new Set(); // cartes accusées à tort
    let found = false;

    cardEls.forEach((el) => {
      el.textContent = '';
      el.className = '';
    });
    $('#cards').classList.remove('ready');
    toggle('cards', true);
    offerBones();

    const reveal = async (i, text) => {
      cardEls[i].textContent = cards[i];
      cardEls[i].className = 'told';
      emit('card');
      await line('diseuse', text);
    };

    // Demande quelle carte a menti ; renvoie son rang, ou null si l'on se tait
    const accuse = async (who, text, extra = {}) => {
      const choices = {};
      cards.forEach((v, i) => {
        if (!ruledOut.has(i)) choices[`card${i}`] = `${RANK[i]} : ${v}`;
      });
      const answer = await choose(who, text, { ...choices, ...extra });
      return answer.startsWith('card') ? Number(answer.slice(4)) : null;
    };

    const openDrawer = async (text) => {
      found = true;
      cardEls[liar].classList.add('liar');
      $('#cards').classList.remove('ready');
      await line('narrator', text);
      emit('drawer');
      await pause(900);
      toggle('cards', false);
      const letters = [...(save.name || 'Personne')];
      $('#page-name').replaceChildren(letters.slice(0, -1).join(''), Object.assign(document.createElement('i'), { textContent: letters.at(-1) }));
      find('page');
      await lines(
        ['narrator', 'Une page arrachée au registre. Ton nom y est. Inscrit le 2 novembre. Mort le 3.'],
        ['narrator', 'Il t’a inscrit la veille.'],
        ['narrator', 'La dernière lettre de ton nom a pâli. Elle était bien noire, pourtant, quand tu l’as donnée.'],
      );
      find(null);
    };

    offer('cards', async () => {
      if (!$('#cards').classList.contains('ready')) {
        await line('narrator', 'Chaque carte annonce ton prochain dé. Regarde bien ce qui tombe.');
        return table.resume();
      }
      const i = await accuse('narrator', '« Trois vérités ouvrent, un mensonge ferme. » Quelle carte a menti ?', { none: 'Ne rien dire' });
      if (i === liar) {
        save.caught = true;
        await line('diseuse', 'Non. Non, je… Je ne me trompe jamais.');
        await openDrawer('Les trois autres cartes s’emboîtent dans le bois. Un second tiroir s’ouvre, sans bruit.');
      } else if (i !== null) {
        ruledOut.add(i);
        await line('diseuse', 'Celle-là disait vrai. Pour l’insulte, vous me devez un os.');
        await tear();
      }
      table.resume();
    });

    let warned = false;
    await duel({
      foe: 'diseuse',
      level: 'medium',
      verdict: {
        win: 'Vous gagnez. Elle l’avait prédit, dira-t-elle.',
        lose: 'Perdu. Elle l’avait prédit. Moi aussi.',
        tie: 'Égalité. Voilà qui n’arrange les cartes de personne.',
      },
      // Les dés des tours 2 à 5 sont ceux que visent les cartes ; un os les relance pour de bon
      roll: (state, run) => (run.rerolling ? null : dice[run.turns - 1]),

      async beforeInput({ turns }) {
        if (turns === 1) await reveal(0, `Je retourne une carte. Je vois ${A_DIE[cards[0]]}. Ce sera votre prochain dé.`);
        if (turns === 2) await reveal(1, `${A_DIE[cards[0]][0].toUpperCase()}${A_DIE[cards[0]].slice(1)}, comme promis. Ensuite, ${A_DIE[cards[1]]}.`);
        if (turns === 3) await reveal(2, `Après cela, ${A_DIE[cards[2]]}. C’est écrit, je ne fais que lire.`);
        if (turns === 4) await reveal(3, `Dernière carte : ${A_DIE[cards[3]]}. Au-delà, je ne vois plus rien. C’est étrange.`);
        if (turns === 5) {
          $('#cards').classList.add('ready');
          await lines(
            ['narrator', 'Quatre cartes. Sous la dernière, une phrase grattée à l’ongle : « Trois vérités ouvrent, un mensonge ferme. »'],
            ['narrator', 'Une annonce ne s’est pas réalisée. Quand tu sauras laquelle, touche les cartes ou appuie sur T.'],
          );
        }
      },

      async afterTear({ turns }) {
        if (warned || turns > 5) return;
        warned = true;
        await line('diseuse', 'Relancez, relancez. Mes cartes parlaient du premier jet.');
      },
    });

    if (!found) {
      const i = await accuse('diseuse', 'Une de mes cartes a menti. Je l’ai senti passer. Vous avez vu laquelle ?');
      if (i === liar) {
        save.caught = true;
        await line('diseuse', 'Oui. Celle-là. J’espérais que vous diriez une autre.');
      } else {
        await line('diseuse', `Non. ${RANK[liar]}. Vous ne regardiez pas. Donnez-moi un os, que je me souvienne de vous.`);
        await tear();
      }
      await openDrawer('Elle retire la carte fausse. Sous les trois autres, le bois s’enfonce, et un second tiroir s’ouvre.');
    }
    toggle('cards', false);
    goTo('seerChoice');
  },

  async seerChoice() {
    face('diseuse');
    candle(2);
    await lines(
      ['diseuse', 'Vous avez lu quelque chose. Cela ne figurait pas dans mes cartes.'],
      ['narrator', 'Au verso de la page : « Odile, diseuse. Morte dans son sommeil, la nuit où elle s’était promis cent ans. »'],
      ['narrator', 'Elle ne voit pas l’avenir. Elle se souvient. Cette partie, elle l’a déjà jouée. Toi aussi.'],
    );
    const answer = await choose('diseuse', 'Alors ? C’est une bonne nouvelle ?', {
      told: 'Lui dire la vérité',
      silent: 'La laisser croire',
    });

    if (answer === 'told') {
      ui.setName(1, 'Odile');
      await lines(
        ['odile', 'Dans mon sommeil.'],
        ['odile', 'Cent ans… Alors la carte fausse, c’était la mienne.'],
        ['odile', 'Merci. C’est reposant, de ne pas savoir ce qui vient.'],
      );
      ui.seat(1, 'leaves');
      emit('farewell');
      await pause(2200);
      await line('narrator', 'Ses cartes sont restées sur la table. Toutes blanches.');
    } else {
      await lines(
        ['diseuse', 'J’en étais sûre. Encore cent ans, au moins.'],
        ['diseuse', 'Tenez, prenez celle-ci. Le jour où un dé vous trahira, montrez-la-lui.'],
        ['narrator', 'Elle te glisse une carte blanche. Elle sourit comme quelqu’un qui a tout son temps.'],
      );
    }
    goTo('seerEnd', { seer: answer });
  },

  async seerEnd() {
    const name = save.name || 'Personne';
    ui.seat(1, 'arrives');
    face('sacristain');
    candle(2);
    await pause(700);
    await line('sacristain', save.seer === 'told'
      ? 'Encore une chaise vide. Vous avez la main lourde, avec la vérité.'
      : 'Vous lui avez menti. Gentiment. C’est ainsi que j’ai commencé.');
    await line('sacristain', 'Il manque une page à mon registre. Ce n’est rien. Reprenons.');

    const typed = await askName('Votre nom, je vous prie.');
    await line('sacristain', typed.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr')
      ? `${typed}. Vous en jureriez ? La pierre, elle, hésite.`
      : 'Ce n’est pas ce que vous disiez la première nuit. Vous voyez. Cela commence.');

    const letters = [...name];
    const last = Object.assign(document.createElement('i'), { textContent: letters.at(-1) });
    $('#grave-name').replaceChildren(letters.slice(0, -1).join(''), last);
    $('#grave').classList.remove('dusted');
    $('#grave').classList.add('clean');
    table.showScreen('grave');
    await pause(1400);
    last.className = 'fading';
    emit('dust');
    await pause(2600);
    emit('toll');
    await pause(1200);
    await lines(
      ['sacristain', 'Une seule lettre. Vous ne remarquerez même pas.'],
      ['sacristain', 'Demain, vous jouerez contre le Borgne. Il dit qu’il vous a déjà porté.'],
    );
    goTo('dawn', { bones2: save.lost, lost: 0 });
    table.quit();
  },
};
