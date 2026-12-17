// Deuxième nuit : La Diseuse, ses quatre cartes et la page du registre.
import { emit } from '../events.js';
import { dealCards } from './riddle.js';
import { noms, nuit2 as T } from './textes.js';
import * as ui from '../interface/ui.js';
import { $, save, table, goTo, tell, choose, pause, askName, candle, face, find, offer, offerBones, duel, tear, toggle, showGrave, fadedName, playerName } from './stage.js';

const cardEls = [...document.querySelectorAll('#cards b')];

export const night2 = {
  async seerIntro() {
    goTo('seerIntro', { lost: 0, attempt: 0, seer: null, caught: false, card: false });
    candle(0);
    face('sacristain');
    await pause(500);
    await tell(
      T.accueil(playerName()),
      T.osNeufs[save.bones1],
      save.last === 'kept' ? T.siPlaqueGardee : T.siNomRendu,
      T.presentation,
    );
    goTo('seerDuel');
  },

  async seerDuel() {
    face('diseuse');
    ui.seat(1, 'arrives');
    await pause(700);
    await tell(T.bonsoir);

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

    const reveal = async (i) => {
      cardEls[i].textContent = cards[i];
      cardEls[i].className = 'told';
      emit('card');
      await tell(T.annonces[i](cards));
    };

    // Demande quelle carte a menti ; renvoie son rang, ou null si l'on se tait
    const accuse = async (question) => {
      const choices = {};
      cards.forEach((v, i) => {
        if (!ruledOut.has(i)) choices[`card${i}`] = T.carteReponse(i, v);
      });
      const answer = await choose({ ...question, reponses: { ...choices, ...question.reponses } });
      return answer.startsWith('card') ? Number(answer.slice(4)) : null;
    };

    const openDrawer = async (text) => {
      found = true;
      cardEls[liar].classList.add('liar');
      $('#cards').classList.remove('ready');
      await tell(text);
      emit('drawer');
      await pause(900);
      toggle('cards', false);
      $('#page-name').replaceChildren(...fadedName(1));
      find('page');
      await tell(T.page);
      find(null);
    };

    offer('cards', async () => {
      if (!$('#cards').classList.contains('ready')) {
        await tell(T.tropTot);
        return table.resume();
      }
      const i = await accuse(T.accuser);
      if (i === liar) {
        save.caught = true;
        await tell(T.accuserJuste);
        await openDrawer(T.tiroirTrouve);
      } else if (i !== null) {
        ruledOut.add(i);
        await tell(T.accuserFaux);
        await tear();
      }
      table.resume();
    });

    let warned = false;
    await duel({
      foe: 'diseuse',
      level: 'medium',
      verdict: T.verdict,
      // Les dés des tours 2 à 5 sont ceux que visent les cartes ; un os les relance pour de bon
      roll: (state, run) => (run.rerolling ? null : dice[run.turns - 1]),

      async beforeInput({ turns }) {
        if (turns <= cards.length) await reveal(turns - 1);
        if (turns === 5) {
          $('#cards').classList.add('ready');
          await tell(T.enigme);
        }
      },

      async afterTear({ turns }) {
        if (warned || turns > 5) return;
        warned = true;
        await tell(T.relance);
      },
    });

    if (!found) {
      const i = await accuse(T.derniereChance);
      if (i === liar) {
        save.caught = true;
        await tell(T.chanceJuste);
      } else {
        await tell(T.chanceFausse(liar));
        await tear();
      }
      await openDrawer(T.tiroirDonne);
    }
    toggle('cards', false);
    goTo('seerChoice');
  },

  async seerChoice() {
    face('diseuse');
    candle(2);
    await tell(T.avantChoix);
    const answer = await choose(T.choix);

    if (answer === 'told') {
      ui.setName(1, noms.odile);
      await tell(T.verite);
      ui.seat(1, 'leaves');
      emit('farewell');
      await pause(2200);
      await tell(T.cartesBlanches);
    } else {
      await tell(T.mensonge);
    }
    goTo('seerEnd', { seer: answer, card: answer === 'silent' });
  },

  async seerEnd() {
    const name = playerName();
    ui.seat(1, 'arrives');
    face('sacristain');
    candle(2);
    await pause(700);
    await tell(save.seer === 'told' ? T.apresVerite : T.apresMensonge);
    await tell(T.pageManquante);

    const typed = await askName(T.demandeNom);
    await tell(typed.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr') ? T.memeNom(typed) : T.autreNom);

    const letters = fadedName(0);
    showGrave(letters);
    await pause(1400);
    letters.at(-1).className = 'gone';
    emit('dust');
    await pause(2600);
    emit('toll');
    await pause(1200);
    await tell(T.uneLettre);
    const answer = await choose(T.fin);
    if (answer === 'leave') await tell(T.seLever);
    goTo('eyeIntro', { bones2: save.lost, lost: 0 });
    if (answer === 'leave') table.quit();
  },
};
