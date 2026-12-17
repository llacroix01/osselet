// Première nuit : le Sacristain, Le Mousse, l'épitaphe 3 · 1 · 5.
import { emit } from '../events.js';
import { RIDDLE, luckyRoll, progress, solved } from './riddle.js';
import { noms, nuit1 as T } from './textes.js';
import * as ui from '../interface/ui.js';
import { $, save, table, goTo, tell, choose, pause, askName, candle, face, find, offer, offerBones, duel, toggle, showGrave, playerName } from './stage.js';

const markDigits = (found) =>
  document.querySelectorAll('#epitaph [data-digit]').forEach((d) => d.classList.toggle('lit', found.includes(Number(d.dataset.digit))));

export const night1 = {
  async intro() {
    goTo('intro', { lost: 0, attempt: 0 });
    candle(0);
    face('sacristain');
    await pause(500);

    if (save.night === 0) {
      await tell(T.accueil);
    } else {
      await tell(T.retour(save.name), save.last === 'kept' ? T.retourPlaqueGardee : T.retourNomRendu);
    }

    if (!save.name) {
      goTo('intro', { name: (await askName(T.demandeNom)) || noms.inconnu });
      await tell(T.nomInscrit(save.name));
    }
    if (save.night === 0) {
      await tell(T.regles);
    }
    goTo('duel');
  },

  async duel() {
    face('mousse');
    ui.seat(1, 'arrives');
    await pause(700);
    if (save.attempt === 0) {
      await tell(save.night ? T.bonsoirRetour : T.bonsoir);
    }

    let struck = save.night > 0; // la règle « oubliée » est déjà connue
    const searching = () => !save.plate;
    toggle('epitaph', searching());
    markDigits([]);
    offer('epitaph', async () => {
      await tell(T.epitaphe(RIDDLE.join(', ')));
      table.resume();
    });
    if (save.night > 0 || save.attempt > 0) offerBones();

    const findPlate = async (text, run) => {
      save.plate = true;
      if (run) run.shield = true;
      toggle('epitaph', false);
      emit('drawer');
      await tell(text);
      find('plaque');
      await tell(T.plaque);
      find(null);
      toggle('relic', true);
    };

    await duel({
      foe: 'mousse',
      level: 'easy',
      verdict: T.verdict,
      roll: (state) => (searching() ? luckyRoll(state.boards[0], save.attempt ? 0.8 : 0.5) : null),

      async beforeInput({ turns }) {
        if (save.attempt > 0) {
          if (turns === 1 && searching()) await tell(T.indiceRevanche);
          return;
        }
        if (turns === 2) await tell(save.night ? T.monNomRetour : T.monNom);
        if (turns === 3 && save.night === 0) {
          await tell(T.proposeOs);
          offerBones();
        }
        if (turns === 4 && searching()) {
          await tell(T.indice);
        }
      },

      async afterPlay({ placed, destroyed, absorbed, state }, run) {
        if (searching()) markDigits(progress(state.boards[0]));
        if (destroyed.count && !absorbed && !struck) {
          struck = true;
          await tell(destroyed.player === 0 ? T.desDetruits : T.sesDesDetruits, T.regleOubliee);
        }
        if (placed.player === 0 && searching() && solved(state.boards[0])) {
          await findPlate(T.tiroirOuvert, run);
        }
      },
    });

    if (searching() && save.attempt === 0) {
      await tell(T.revanche);
      return goTo('duel', { attempt: 1 });
    }
    if (searching()) await findPlate(T.tiroirCede);
    goTo('choice');
  },

  async choice() {
    save.plate = true;
    face('mousse');
    candle(2);
    await tell(T.avantChoix);
    const answer = await choose(T.choix);
    save.plate = answer === 'kept';

    if (answer === 'given') {
      toggle('relic', false);
      ui.setName(1, noms.elie);
      await tell(T.nomRendu);
      ui.seat(1, 'leaves');
      emit('farewell');
      await pause(2200);
      await tell(T.flaque);
    } else {
      await tell(T.plaqueGardee);
    }
    ui.seat(1, 'arrives');
    face('sacristain');
    await pause(700);
    await tell(answer === 'given' ? T.apresNomRendu : T.apresPlaqueGardee);
    goTo('end', { last: answer });
  },

  async end() {
    face('sacristain');
    candle(2);
    await tell(T.nettoyage);
    showGrave([playerName()], { dusty: true });
    await pause(900);
    $('#grave').classList.add('dusted');
    emit('dust');
    await pause(2600);
    emit('toll');
    await pause(1600);

    const answer = await choose(T.fin);
    if (answer === 'leave') await tell(T.seLever);
    goTo('seerIntro', { night: save.night + 1, bones1: save.lost, lost: 0, attempt: 0 });
    if (answer === 'leave') table.quit();
  },
};
