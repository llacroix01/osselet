// Troisième nuit : Le Vieux Borgne, qui triche quand la bougie vacille, et la pièce du Sacristain.
import { emit } from '../events.js';
import { isOver } from '../jeu/game.js';
import { DRAFTS, cheat, honestDraft } from './riddle.js';
import { commun, noms, nuit3 as T } from './textes.js';
import * as ui from '../interface/ui.js';
import { save, table, goTo, tell, choose, pause, candle, face, find, offer, offerBones, offerCheat, duel, tear, toggle, readableName, onDecor, act, showKeepsakes, fadeOnGrave, oldHits } from './stage.js';

export const night3 = {
  async eyeIntro() {
    goTo('eyeIntro', { lost: 0, attempt: 0, eye: null, cheat: false, card: save.seer === 'silent' });
    candle(0);
    face('sacristain');
    await pause(500);
    const souvenir = { told: T.siVerite, silent: T.siMensonge, claimed: T.siReclame };
    await tell(T.accueil(readableName()), souvenir[save.seer] ?? T.siMensonge, T.presentation);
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
      if (!caught) await tear(); // jamais pris : il fait payer le spectacle
      save.cheat = true;
      emit('dust');
      offerCheat(run);
      await tell(T.leconApprise);
    };

    // Dénoncer une colonne : juste après qu'il a joué dans le noir, sinon c'est un os
    let current = null; // `run` du duel, pour la leçon
    const denounce = async (col) => {
      if (trick?.cols.includes(col)) {
        table.setBoard(1, trick.without);
        trick = null;
        caught++;
        emit('shield');
        await tell(caught === 1 ? T.pris : T.prisEncore);
        if (!taught) await teach(T.leconSiPris, current);
      } else {
        await tell(T.accuserFaux);
        await tear();
      }
    };
    // On pose le doigt sur sa grille : rien ne l'annonce
    const touch = onDecor('grid', ({ side, col }) => {
      if (side !== 1) return false;
      return act(async () => {
        if ((await choose(T.accuserColonne)) === 'yes') await denounce(col);
        table.resume();
      });
    });
    // Au clavier (D, jamais annoncée) : la même chose, par une question
    offer('denounce', async () => {
      const answer = await choose(T.denoncer);
      if (answer !== 'none') await denounce(Number(answer.at(-1)));
      table.resume();
    });

    const outcome = await duel({
      foe: 'borgne',
      level: 'medium',
      gifts: true,
      verdict: T.verdict,

      async beforeInput(run) {
        current = run;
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
    touch();
    if (!caught) await tell(T.rienVu);
    goTo(outcome === 'lose' ? 'eyeClaimed' : 'eyeChoice');
  },

  // Partie perdue : il avoue tout de même, mais garde son œil et sa pièce
  async eyeClaimed() {
    face('borgne');
    candle(2);
    await tell(T.aveu);
    emit('select');
    find('piece');
    await tell(T.piece);
    find(null);
    await tell(T.reclame);
    goTo('eyeEnd', { eye: 'claimed' });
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
      showKeepsakes(['piece']);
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
    const apres = { forgiven: T.apresPardon, taken: T.apresOeilPris, claimed: T.apresReclame };
    await tell(apres[save.eye] ?? T.apresOeilPris);
    showKeepsakes();
    await tell(T.tropParle);
    // Nuit perdue : une lettre s'en va
    if (save.eye === 'claimed') {
      await fadeOnGrave(oldHits() - 1, oldHits());
      await tell(commun.lettreReclamee);
    }
    const answer = await choose(T.fin);
    if (answer === 'leave') await tell(T.seLever);
    goTo('lastIntro', { bones3: save.lost, lost: 0 });
    if (answer === 'leave') table.quit();
  },
};
