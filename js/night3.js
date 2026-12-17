// Troisième nuit : Le Vieux Borgne, qui triche quand la bougie vacille, et la pièce du Sacristain.
import { emit } from './events.js';
import { isOver } from './game.js';
import { DRAFTS, cheat, honestDraft } from './riddle.js';
import * as ui from './ui.js';
import { save, table, goTo, line, lines, choose, pause, candle, face, find, offer, offerBones, offerCheat, duel, tear, toggle, readableName } from './stage.js';

export const night3 = {
  async eyeIntro() {
    goTo('eyeIntro', { lost: 0, attempt: 0, eye: null, cheat: false, card: save.seer === 'silent' });
    candle(0);
    face('sacristain');
    await pause(500);
    await lines(
      ['sacristain', `Troisième nuit, ${readableName()}. C’est bien ainsi que cela s’écrit, maintenant ?`],
      ['sacristain', save.seer === 'told'
        ? 'La Diseuse ne reviendra pas. Elle dort, paraît-il. Pour de bon.'
        : 'La Diseuse vous salue. Elle se voit un avenir radieux.'],
      ['sacristain', 'Voici le Borgne. Surveillez sa grille, pas ses mains. Je ne vous ai rien dit.'],
    );
    goTo('eyeDuel');
  },

  async eyeDuel() {
    face('borgne');
    ui.seat(1, 'arrives');
    await pause(700);
    await lines(
      ['borgne', 'Tiens. Vous avez meilleure mine que la dernière fois.'],
      ['borgne', 'Il faut dire que la dernière fois, vous étiez dans une boîte.'],
    );
    if (save.card) await line('narrator', 'La carte blanche est dans ta manche. Touche B pour la montrer à un dé. Une seule fois.');
    offerBones();

    const honest = honestDraft();
    let trick = null; // la triche que l'on peut encore dénoncer
    let caught = 0;
    let taught = false;

    const teach = async (text, run) => {
      taught = true;
      const answer = await choose('borgne', text, { learn: 'Apprendre à tricher', refuse: 'Garder toutes ses lettres' });
      if (answer === 'refuse') return line('borgne', 'Honnête, en plus. Ça ne vous a pas réussi.');
      save.cheat = true;
      emit('dust');
      offerCheat(run);
      await lines(
        ['borgne', 'Un coup d’ongle, et le dé monte d’une face. Le six redevient un as. Deux fois par partie, sinon ça se voit.'],
        ['narrator', 'Touche C pour pousser ton dé. Quelque part, sur une pierre, une lettre de plus vient de pâlir.'],
      );
    };

    await duel({
      foe: 'borgne',
      level: 'medium',
      gifts: true,
      verdict: {
        win: 'Vous battez un tricheur. Je me demande ce que cela fait de vous.',
        lose: 'Perdu. Je vous avais dit de surveiller sa grille. Ou peut-être pas.',
        tie: 'Égalité. Avec ses méthodes, c’est presque une victoire.',
      },

      async beforeInput(run) {
        if (run.turns === 3) {
          offer('denounce', async () => {
            const answer = await choose('narrator', 'Sur la grille du Borgne, quelle colonne a changé dans le noir ?', {
              col0: 'La gauche',
              col1: 'Le milieu',
              col2: 'La droite',
              none: 'Ne rien dire',
            });
            if (answer !== 'none') {
              if (trick?.cols.includes(Number(answer.at(-1)))) {
                table.setBoard(1, trick.without);
                trick = null;
                caught++;
                emit('shield');
                await line('borgne', caught === 1 ? 'Ah. Vous avez encore l’œil, vous. Bon. Je retire ce dé.' : 'Encore ? On ne peut plus mourir tranquille.');
                if (!taught) await teach('Personne ne me voit faire, d’habitude. Je vous montre le geste ? Il vous en coûtera une lettre.', run);
              } else {
                await line('borgne', 'Moi, tricher ? À mon âge ? Ça vous fera un os, pour la réputation.');
                await tear();
              }
            }
            table.resume();
          });
          await lines(
            ['narrator', trick ? 'La bougie a vacillé. Sur la grille du Borgne, un dé n’est plus tout à fait le même.' : 'La bougie a vacillé. Le Borgne retire sa main de la grille, l’air déçu.'],
            ['narrator', 'Touche D pour le dénoncer, avant de poser ton dé. Mais tous les courants d’air ne sont pas coupables.'],
          );
          toggle('denounce', true);
        }
        if (run.turns === 5) await line('borgne', 'Avec un seul œil, on apprend à regarder quand les autres clignent.');
        if (run.turns === 7 && !taught) await teach('Vous jouez franc jeu. C’est triste à voir. Je vous montre comment on fait ? Il vous en coûtera une lettre.', run);
      },

      async afterPlay({ placed, state }, run) {
        trick = null; // on ne dénonce que dans la foulée
        if (placed.player !== 1 || !DRAFTS.includes(run.turns) || isOver(state)) return;
        const found = run.turns === honest ? null : cheat(state.boards[1]);
        emit('gust');
        toggle('blackout', true);
        await pause(380);
        if (found) table.setBoard(1, found.board);
        await pause(220);
        toggle('blackout', false);
        trick = found;
        await pause(500);
      },
    });
    goTo('eyeChoice');
  },

  async eyeChoice() {
    face('borgne');
    candle(2);
    await lines(
      ['borgne', 'C’est moi qui vous ai porté. Le Mousse, la Diseuse, vous. Je porte, je ne pose pas de questions.'],
      ['borgne', 'Le trou, c’est vous qui l’aviez creusé. La veille. On vous avait dit que c’était pour un autre.'],
    );
    emit('select');
    find('piece');
    await lines(
      ['narrator', 'Il pose une pièce sur la table. D’un côté, un chapeau plat, et rien dessous.'],
      ['borgne', 'Payé d’avance, et par lui. Avant vous, le fossoyeur, c’était le Sacristain.'],
      ['borgne', 'Il ne peut se lever que si un autre prend sa chaise. Et pour rester assis là, il faut avoir oublié son nom.'],
      ['borgne', 'Le sien, il le cherche encore. C’est pour ça qu’il ramasse ceux des autres.'],
    );
    find(null);
    const answer = await choose('borgne', 'Voilà. Vous savez tout. Qu’est-ce que vous faites de moi ?', {
      forgiven: 'Lui pardonner',
      taken: 'Lui prendre son œil de verre',
    });

    if (answer === 'forgiven') {
      ui.setName(1, 'Gaspard');
      await lines(
        ['gaspard', 'Ah.'],
        ['gaspard', 'Gaspard. C’est ce que ma femme criait, quand je rentrais tard. Je l’avais rangé quelque part.'],
        ['gaspard', 'Je vais rentrer. Je suis très en retard.'],
      );
      ui.seat(1, 'leaves');
      emit('farewell');
      await pause(2200);
      await line('narrator', 'Il a laissé la pièce. Au revers, trois lettres grattées au couteau : T, I, N.');
    } else {
      await lines(
        ['borgne', 'Prenez. Je n’ai jamais aimé ce qu’il montrait.'],
        ['narrator', 'L’œil de verre roule dans ta main. Au fond, un dé tourne lentement : le prochain.'],
        ['narrator', 'Le Borgne te cherche du visage, un peu trop à gauche.'],
      );
    }
    goTo('eyeEnd', { eye: answer });
  },

  async eyeEnd() {
    ui.seat(1, 'arrives');
    face('sacristain');
    candle(2);
    await pause(700);
    await lines(
      ['sacristain', save.eye === 'forgiven'
        ? 'Vous pardonnez à celui qui vous a porté. Et à celui qui a creusé, vous pardonnez aussi ?'
        : 'Un œil. Vous commencez à vous équiper. C’est bon signe.'],
      ['sacristain', 'Il a trop parlé, je suppose. Tant mieux. Cela m’évite d’expliquer.'],
    );
    const answer = await choose('sacristain', 'Je n’ai plus personne à vous présenter. Demain, c’est moi qui jouerai.', {
      again: 'L’attendre ici',
      leave: 'Se lever de table',
    });
    if (answer === 'leave') await line('sacristain', 'Nous sommes deux à essayer.');
    goTo('lastIntro', { bones3: save.lost, lost: 0 });
    if (answer === 'leave') table.quit();
  },
};
