// Première nuit : le Sacristain, Le Mousse, l'épitaphe 3 · 1 · 5.
import { emit } from './events.js';
import { RIDDLE, luckyRoll, progress, solved } from './riddle.js';
import * as ui from './ui.js';
import { $, save, table, goTo, line, lines, choose, pause, askName, candle, face, find, offer, offerBones, duel, toggle } from './stage.js';

const markDigits = (found) =>
  document.querySelectorAll('#epitaph [data-digit]').forEach((d) => d.classList.toggle('lit', found.includes(Number(d.dataset.digit))));

export const night1 = {
  async intro() {
    goTo('intro', { lost: 0, attempt: 0 });
    candle(0);
    face('sacristain');
    await pause(500);

    if (save.night === 0) {
      await lines(
        ['sacristain', 'Vous êtes en retard. Asseyez-vous.'],
        ['sacristain', 'Enfin… restez assis.'],
      );
    } else {
      await lines(
        ['sacristain', `Encore vous, ${save.name}. Vous tremblez moins, cette nuit.`],
        ['sacristain', save.last === 'kept'
          ? 'Et vous avez gardé la plaque. Il ne manque plus à ce nom que quelqu’un pour le porter.'
          : 'Le petit ? Vous lui aviez rendu son nom, c’est vrai. Il l’a déjà reperdu. Ils perdent tout.'],
      );
    }

    if (!save.name) {
      goTo('intro', { name: (await askName('Je tiens un registre. Votre nom, je vous prie.')) || 'Personne' });
      await lines(
        ['sacristain', `${save.name}. Bien. C’est bien ce que j’avais.`],
        ['narrator', 'Il referme le registre avant que tu puisses lire la page.'],
      );
    }
    if (save.night === 0) {
      await lines(
        ['sacristain', 'Les règles sont simples. Un dé, trois colonnes. Vous posez, on compte.'],
        ['sacristain', 'Deux dés semblables dans une colonne, et ils se multiplient. Trois, encore mieux.'],
        ['sacristain', 'La partie s’achève dès qu’une grille est pleine. Voilà. Je crois n’avoir rien oublié.'],
      );
    }
    goTo('duel');
  },

  async duel() {
    face('mousse');
    ui.seat(1, 'arrives');
    await pause(700);
    if (save.attempt === 0) {
      await line('mousse', save.night ? 'Bonsoir. On s’est déjà vus ? J’ai l’impression d’avoir froid depuis hier.' : 'Bonsoir. Pardon pour la flaque. C’est moi qui goutte.');
    }

    let struck = save.night > 0; // la règle « oubliée » est déjà connue
    const searching = () => !save.plate;
    toggle('epitaph', searching());
    markDigits([]);
    offer('epitaph', async () => {
      await line('narrator', `« …disparu en mer le 31·5. » ${RIDDLE.join(', ')}. Trois dés dans une même colonne, peu importe l’ordre ?`);
      table.resume();
    });
    if (save.night > 0 || save.attempt > 0) offerBones();

    const findPlate = async (text, run) => {
      save.plate = true;
      if (run) run.shield = true;
      toggle('epitaph', false);
      emit('drawer');
      await line('narrator', text);
      find('plaque');
      await lines(
        ['narrator', '« Élie, mousse. Douze ans. » Quelqu’un a gravé son nom, puis l’a caché.'],
        ['narrator', 'Tu glisses la plaque contre ta poitrine. Tant que tu la portes, un coup ricochera dessus.'],
      );
      find(null);
      toggle('relic', true);
    };

    await duel({
      foe: 'mousse',
      level: 'easy',
      verdict: {
        win: 'Vous gagnez. Profitez-en, cela ne change jamais rien.',
        lose: 'Perdu. La maison se sert.',
        tie: 'Égalité. Chacun garde ce qu’il lui reste.',
      },
      roll: (state) => (searching() ? luckyRoll(state.boards[0], save.attempt ? 0.8 : 0.5) : null),

      async beforeInput({ turns }) {
        if (save.attempt > 0) {
          if (turns === 1 && searching()) await line('mousse', 'Trois, un, cinq. Ensemble, dans une de vos colonnes. Peu importe l’ordre. S’il vous plaît.');
          return;
        }
        if (turns === 2) await line('mousse', save.night ? 'Dites… vous connaissez mon nom ?' : 'Dites… vous connaissez mon nom ? Je l’avais encore en montant à bord.');
        if (turns === 3 && save.night === 0) {
          await line('sacristain', 'Ce dé ne vous plaît pas ? Donnez un os, et vous le relancez. Vous en avez tant.');
          offerBones();
        }
        if (turns === 4 && searching()) {
          await lines(
            ['mousse', 'Cette date, au pied de la pierre… Elle me donne froid.'],
            ['narrator', 'Trois. Un. Cinq. Les chiffres attendent d’être réunis dans une de tes colonnes.'],
          );
        }
      },

      async afterPlay({ placed, destroyed, absorbed, state }, run) {
        if (searching()) markDigits(progress(state.boards[0]));
        if (destroyed.count && !absorbed && !struck) {
          struck = true;
          await lines(
            ['mousse', destroyed.player === 0 ? 'Oh. Pardon. On ne vous l’avait pas dit ?' : 'Mes dés… On ne vous avait rien dit non plus ?'],
            ['sacristain', 'Un détail. Un dé posé détruit ses semblables dans la colonne d’en face. Je l’aurai oublié.'],
          );
        }
        if (placed.player === 0 && searching() && solved(state.boards[0])) {
          await findPlate('Sous ton cercueil à dés, quelque chose se déclenche. Un tiroir s’ouvre.', run);
        }
      },
    });

    if (searching() && save.attempt === 0) {
      await line('mousse', 'Encore une ? Les chiffres, sur la pierre… Je crois qu’ils sont à moi.');
      return goTo('duel', { attempt: 1 });
    }
    if (searching()) await findPlate('Un craquement. Le bois pourri du cercueil cède tout seul, et un tiroir tombe ouvert.');
    goTo('choice');
  },

  async choice() {
    save.plate = true;
    face('mousse');
    candle(2);
    await line('mousse', 'Vous tenez quelque chose. Ça brille. C’est… c’est à quelqu’un ?');
    const answer = await choose('narrator', 'La plaque est froide contre tes côtes.', {
      given: 'Lui rendre son nom',
      kept: 'Garder la plaque',
    });
    save.plate = answer === 'kept';

    if (answer === 'given') {
      toggle('relic', false);
      ui.setName(1, 'Élie');
      await lines(
        ['elie', 'Élie.'],
        ['elie', 'Élie ! Ma mère criait ça depuis le quai. Je l’entends encore.'],
        ['elie', 'Merci, monsieur. J’espère que quelqu’un vous rendra le vôtre.'],
      );
      ui.seat(1, 'leaves');
      emit('farewell');
      await pause(2200);
      await line('narrator', 'Il ne reste qu’une flaque d’eau de mer sur la chaise.');
    } else {
      await lines(
        ['mousse', 'Ah. Non, bien sûr. Je me trompe souvent.'],
        ['narrator', 'Il regarde ses mains, comme si la réponse y avait été écrite, puis lavée.'],
      );
    }
    ui.seat(1, 'arrives');
    face('sacristain');
    await pause(700);
    await line('sacristain', answer === 'given'
      ? 'Vous venez de me coûter un joueur. Il faudra bien le remplacer.'
      : 'Vous apprenez vite. Ici, on garde ce qu’on trouve.');
    goTo('end', { last: answer });
  },

  async end() {
    face('sacristain');
    candle(2);
    await lines(
      ['sacristain', 'La bougie baisse. Laissez-moi nettoyer avant que vous partiez.'],
      ['narrator', 'Il passe sa manche sur la pierre, lentement, là où la poussière est la plus épaisse.'],
    );
    $('#grave-name').textContent = save.name;
    const grave = $('#grave');
    grave.classList.remove('dusted', 'clean');
    table.showScreen('grave');
    await pause(900);
    grave.classList.add('dusted');
    emit('dust');
    await pause(2600);
    emit('toll');
    await pause(1600);

    const answer = await choose('sacristain', 'On recommence ?', { again: 'Reprendre place', leave: 'Se lever de table' });
    if (answer === 'leave') await line('sacristain', 'Vous lever ? Avec quelles jambes ?');
    goTo('seerIntro', { night: save.night + 1, bones1: save.lost, lost: 0, attempt: 0 });
    if (answer === 'leave') table.quit();
  },
};
