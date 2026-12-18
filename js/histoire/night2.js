// Deuxième nuit : La Diseuse, ses quatre cartes et la page du registre.
import { emit } from '../events.js';
import { dealCards } from './riddle.js';
import { noms, nuit2 as T } from './textes.js';
import * as ui from '../interface/ui.js';
import { $, save, table, goTo, tell, choose, pause, askName, candle, face, find, offer, offerBones, duel, tear, toggle, fadedName, playerName, bubble, showKeepsakes, fadeOnGrave, act } from './stage.js';

const cardEls = [...document.querySelectorAll('#cards button')];

export const night2 = {
  async seerIntro() {
    goTo('seerIntro', { lost: 0, attempt: 0, seer: null, caught: false, card: false });
    candle(0);
    face('sacristain');
    await pause(500);
    const souvenir = { kept: T.siPlaqueGardee, given: T.siNomRendu, claimed: T.siReclame };
    await tell(
      T.accueil(playerName()),
      T.osNeufs[save.bones1],
      souvenir[save.last] ?? T.siNomRendu,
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
    toggle('cards', true);
    offerBones();

    const reveal = async (i) => {
      cardEls[i].textContent = cards[i];
      cardEls[i].className = 'told';
      emit('card');
      await tell(T.annonces[i](cards));
    };

    const openDrawer = async (text, torn = false) => {
      found = true;
      cardEls[liar].classList.add('liar');
      await tell(text);
      emit('drawer');
      await pause(900);
      toggle('cards', false);
      $('#page-name').replaceChildren(...fadedName(1));
      find('page', torn);
      await tell(torn ? T.pageDechiree : T.page);
      find(null);
    };

    // Accuser une carte : la bonne ouvre le tiroir, une autre coûte un os
    const accuse = async (i) => {
      if (i === liar) {
        save.caught = true;
        await tell(T.accuserJuste);
        await openDrawer(T.tiroirTrouve);
      } else {
        ruledOut.add(i);
        cardEls[i].classList.add('cleared');
        await tell(T.accuserFaux);
        await tear();
      }
    };

    // Toucher une carte : le dos se lit ; une face retournée s'accuse, à son tour de jouer
    cardEls.forEach((el, i) => {
      el.onclick = () => {
        el.blur();
        if (found) return;
        if (!el.classList.contains('told')) return bubble(el, i === cards.length - 1 ? T.dosDerniere : T.dos);
        if (ruledOut.has(i)) return bubble(el, T.carteSure);
        act(async () => {
          if ((await choose(T.accuserCarte(i, cards[i]))) === 'yes') await accuse(i);
          table.resume();
        });
      };
    });

    // Au clavier (T, jamais annoncée) : la même accusation, par une question
    const menu = async (question) => {
      const choices = {};
      cards.forEach((v, i) => {
        if (!ruledOut.has(i) && cardEls[i].classList.contains('told')) choices[`card${i}`] = T.carteReponse(i, v);
      });
      const answer = await choose({ ...question, reponses: { ...choices, ...question.reponses } });
      return answer.startsWith('card') ? Number(answer.slice(4)) : null;
    };
    offer('cards', async () => {
      const i = found ? null : await menu(T.accuser);
      if (i !== null) await accuse(i);
      table.resume();
    });

    let warned = false;
    const outcome = await duel({
      foe: 'diseuse',
      level: 'medium',
      verdict: T.verdict,
      // Les dés des tours 2 à 5 sont ceux que visent les cartes ; un os les relance pour de bon
      roll: (state, run) => (run.rerolling ? null : dice[run.turns - 1]),

      async beforeInput({ turns }) {
        if (turns <= cards.length) await reveal(turns - 1);
      },

      async afterTear({ turns }) {
        if (warned || turns > 5) return;
        warned = true;
        await tell(T.relance);
      },
    });

    // Le filet : elle demande elle-même ; se tromper coûte un os, et un coin de la page
    if (!found) {
      const i = await menu(T.derniereChance);
      if (i === liar) {
        save.caught = true;
        await tell(T.chanceJuste);
        await openDrawer(T.tiroirDonne);
      } else {
        await tell(T.chanceFausse(liar));
        await tear();
        await openDrawer(T.tiroirDonne, true);
        await tell(T.remarquePage);
      }
    }
    cardEls.forEach((el) => { el.onclick = null; });
    toggle('cards', false);
    goTo(outcome === 'lose' ? 'seerClaimed' : 'seerChoice');
  },

  // Partie perdue : on apprend la vérité, mais on n'a plus le droit de la dire
  async seerClaimed() {
    face('diseuse');
    candle(2);
    await tell(T.avantChoix, T.reclame);
    goTo('seerEnd', { seer: 'claimed', card: false });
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
      showKeepsakes(['cartes']);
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
    const apres = { told: T.apresVerite, silent: T.apresMensonge, claimed: T.apresReclame };
    await tell(apres[save.seer] ?? T.apresMensonge);
    showKeepsakes();
    await tell(T.pageManquante);

    const typed = await askName(T.demandeNom);
    await tell(typed.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr') ? T.memeNom(typed) : T.autreNom);

    // Une lettre pour la page ; une de plus si la nuit est perdue
    const before = save.last === 'claimed' ? 1 : 0;
    const lost = save.seer === 'claimed';
    await fadeOnGrave(before, before + 1 + (lost ? 1 : 0));
    emit('toll');
    await pause(1200);
    await tell(lost ? T.lettresReclamees : T.uneLettre);
    const answer = await choose(T.fin);
    if (answer === 'leave') await tell(T.seLever);
    goTo('eyeIntro', { bones2: save.lost, lost: 0 });
    if (answer === 'leave') table.quit();
  },
};
