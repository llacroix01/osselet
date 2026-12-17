// Troisième nuit : Le Vieux Borgne, qui triche quand la bougie vacille, et la pièce du Sacristain.
import { emit } from '../events.js';
import { isOver } from '../jeu/game.js';
import { DRAFTS, cheat, honestDraft } from './riddle.js';
import { noms, nuit3 as T } from './textes.js';
import * as ui from '../interface/ui.js';
import { save, table, goTo, tell, choose, pause, candle, face, find, offer, offerBones, offerCheat, duel, tear, toggle, readableName } from './stage.js';

export const night3 = {
  async eyeIntro() {
    goTo('eyeIntro', { lost: 0, attempt: 0, eye: null, cheat: false, card: save.seer === 'silent' });
    candle(0);
    face('sacristain');
    await pause(500);
    await tell(T.accueil(readableName()), save.seer === 'told' ? T.siVerite : T.siMensonge, T.presentation);
    goTo('eyeDuel');
  },

  async eyeDuel() {
    face('borgne');
    ui.seat(1, 'arrives');
    await pause(700);
    await tell(T.bonsoir);
    if (save.card) await tell(T.rappelCarte);
    offerBones();

    const honest = honestDraft();
    let trick = null; // la triche que l'on peut encore dénoncer
    let caught = 0;
    let taught = false;

    const teach = async (question, run) => {
      taught = true;
      const answer = await choose(question);
      if (answer === 'refuse') return tell(T.leconRefusee);
      save.cheat = true;
      emit('dust');
      offerCheat(run);
      await tell(T.leconApprise);
    };

    await duel({
      foe: 'borgne',
      level: 'medium',
      gifts: true,
      verdict: T.verdict,

      async beforeInput(run) {
        if (run.turns === 3) {
          offer('denounce', async () => {
            const answer = await choose(T.denoncer);
            if (answer !== 'none') {
              if (trick?.cols.includes(Number(answer.at(-1)))) {
                table.setBoard(1, trick.without);
                trick = null;
                caught++;
                emit('shield');
                await tell(caught === 1 ? T.pris : T.prisEncore);
                if (!taught) await teach(T.leconSiPris, run);
              } else {
                await tell(T.accuserFaux);
                await tear();
              }
            }
            table.resume();
          });
          await tell(trick ? T.triche : T.pasDeTriche, T.explication);
          toggle('denounce', true);
        }
        if (run.turns === 5) await tell(T.unSeulOeil);
        if (run.turns === 7 && !taught) await teach(T.leconSiHonnete, run);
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
    await tell(T.aveu);
    emit('select');
    find('piece');
    await tell(T.piece);
    find(null);
    const answer = await choose(T.choix);

    if (answer === 'forgiven') {
      ui.setName(1, noms.gaspard);
      await tell(T.pardon);
      ui.seat(1, 'leaves');
      emit('farewell');
      await pause(2200);
      await tell(T.pieceLaissee);
    } else {
      await tell(T.oeilPris);
    }
    goTo('eyeEnd', { eye: answer });
  },

  async eyeEnd() {
    ui.seat(1, 'arrives');
    face('sacristain');
    candle(2);
    await pause(700);
    await tell(save.eye === 'forgiven' ? T.apresPardon : T.apresOeilPris, T.tropParle);
    const answer = await choose(T.fin);
    if (answer === 'leave') await tell(T.seLever);
    goTo('lastIntro', { bones3: save.lost, lost: 0 });
    if (answer === 'leave') table.quit();
  },
};
