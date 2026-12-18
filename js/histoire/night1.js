// Première nuit : le Sacristain, Le Mousse, l'épitaphe 3 · 1 · 5.
import { emit } from '../events.js';
import { luckyRoll, progress, solved } from './riddle.js';
import { commun, noms, nuit1 as T } from './textes.js';
import * as ui from '../interface/ui.js';
import { $, save, table, goTo, tell, choose, pause, askName, candle, face, find, offerBones, duel, toggle, showGrave, showRelic, playerName, onDecor, bubble, showKeepsakes, fadeOnGrave } from './stage.js';

const markDigits = (found) =>
  document.querySelectorAll('#epitaph [data-digit]').forEach((d) => d.classList.toggle('lit', found.includes(Number(d.dataset.digit))));

// Une fois l'épitaphe lue, le dé penche un peu vers les chiffres qui manquent (plus à la revanche)
const HELP = [0.35, 0.5];
const DUST = 3; // coups de manche pour lire l'épitaphe
let dust = DUST; // ce qu'il en reste : la revanche garde l'épitaphe telle qu'on l'a laissée
let noticed = false; // le Mousse a vu la date

export const night1 = {
  async intro() {
    goTo('intro', { lost: 0, attempt: 0 });
    candle(0);
    face('sacristain');
    await pause(500);

    if (save.night === 0) {
      await tell(T.accueil);
    } else {
      const retour = { kept: T.retourPlaqueGardee, given: T.retourNomRendu, claimed: T.retourReclame };
      await tell(T.retour(save.name), retour[save.last] ?? T.retourNomRendu);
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

    // L'épitaphe dort sous la poussière, au pied de la stèle. Rien ne le dit.
    if (save.attempt === 0) [dust, noticed] = [DUST, false];
    const epitaph = $('#epitaph');
    epitaph.dataset.dust = dust;
    toggle('epitaph', searching());
    markDigits([]);
    const scrape = onDecor('stone', ({ el }) => {
      if (!searching()) return false;
      if (dust === 0) return bubble(el, T.epitaphe);
      dust--;
      epitaph.dataset.dust = dust;
      emit('select');
      bubble(el, dust ? T.gratte[DUST - 1 - dust] : T.epitaphe);
    });
    if (save.night > 0 || save.attempt > 0) offerBones();

    const findPlate = async (text, run, cracked = false) => {
      save.plate = true;
      save.cracked = cracked;
      if (run && !cracked) run.shield = true;
      toggle('epitaph', false);
      emit('drawer');
      await tell(text);
      find('plaque', cracked);
      await tell(cracked ? [T.plaque[0], ...T.plaqueFendue] : T.plaque);
      find(null);
      showRelic();
    };

    const outcome = await duel({
      foe: 'mousse',
      level: 'easy',
      verdict: T.verdict,
      roll: (state) => (searching() && dust === 0 ? luckyRoll(state.boards[0], HELP[save.attempt]) : null),

      async beforeInput({ turns }) {
        if (dust === 0 && !noticed && searching()) {
          noticed = true;
          await tell(T.dateFroide);
        }
        if (save.attempt > 0) return;
        if (turns === 2) await tell(save.night ? T.monNomRetour : T.monNom);
        if (turns === 3 && save.night === 0) {
          await tell(T.proposeOs);
          offerBones();
        }
      },

      async afterPlay({ placed, destroyed, absorbed, state }, run) {
        if (searching() && dust === 0) markDigits(progress(state.boards[0]));
        if (destroyed.count && !absorbed && !struck) {
          struck = true;
          await tell(destroyed.player === 0 ? T.desDetruits : T.sesDesDetruits, T.regleOubliee);
        }
        if (placed.player === 0 && searching() && solved(state.boards[0])) {
          await findPlate(T.tiroirOuvert, run);
        }
      },
    });
    scrape();

    // Une revanche pour chercher encore, si l'on n'a pas perdu
    if (searching() && save.attempt === 0 && outcome !== 'lose') {
      await tell(T.revanche);
      return goTo('duel', { attempt: 1 });
    }
    // Le filet : le tiroir finit par céder seul, mais la plaque se fend
    if (searching()) await findPlate(T.tiroirCede, null, true);
    goTo(outcome === 'lose' ? 'claimed' : 'choice');
  },

  // Partie perdue : pas de choix, la plaque retourne au Sacristain
  async claimed() {
    face('mousse');
    candle(2);
    await tell(T.reclame);
    save.plate = false;
    save.cracked = false;
    toggle('relic', false);
    face('sacristain');
    await pause(500);
    await tell(T.apresReclame);
    goTo('end', { last: 'claimed', plate: false, cracked: false });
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
      showKeepsakes(['flaque']);
      await tell(T.flaque);
    } else {
      await tell(T.plaqueGardee);
    }
    ui.seat(1, 'arrives');
    face('sacristain');
    await pause(700);
    await tell(answer === 'given' ? T.apresNomRendu : T.apresPlaqueGardee);
    showKeepsakes();
    goTo('end', { last: answer, cracked: answer === 'kept' && save.cracked });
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
    // Nuit perdue : sous la poussière, une lettre s'en va
    if (save.last === 'claimed') {
      await fadeOnGrave(0, 1);
      await tell(commun.lettreReclamee);
    }
    emit('toll');
    await pause(1600);

    const answer = await choose(T.fin);
    if (answer === 'leave') await tell(T.seLever);
    goTo('seerIntro', { night: save.night + 1, bones1: save.lost, lost: 0, attempt: 0 });
    if (answer === 'leave') table.quit();
  },
};
