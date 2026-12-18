// Dernière nuit : le Sacristain joue lui-même, puis trois fins.
import { emit } from '../events.js';
import { LIVES, erasedLetters, revengePrice, chooseEnding } from './riddle.js';
import { fins, noms, nuit4 as T } from './textes.js';
import * as ui from '../interface/ui.js';
import { $, ENDINGS, save, table, goTo, tell, choose, pause, askName, candle, face, offerBones, duel, toggle, showGrave, fadedName, playerName, readableName, oldHits, showKeepsakes } from './stage.js';

const LEVELS = ['easy', 'medium', 'hard'];

const bonesGiven = () => save.bones1 + save.bones2 + save.bones3;
// Ce que l'on a gardé, moins ce que la revanche a coûté
const keepsakes = () => [
  save.last === 'kept' && save.paid !== 'plate' && fins.manteau.objets.plaque,
  save.seer === 'silent' && save.paid !== 'card' && fins.manteau.objets.carte,
  save.eye === 'taken' && save.paid !== 'eye' && fins.manteau.objets.oeil,
].filter(Boolean);
// Ce que les morts ont laissé, et où se lisent les lettres du nom à trouver
const relics = () => [save.last === 'given' && 'flaque', save.seer === 'told' && 'cartes', save.eye === 'forgiven' && 'piece'].filter(Boolean);
// Ceux à qui l'on a rendu leur nom, et ce qu'ils disent en revenant
const freed = () => [
  save.last === 'given' && fins.bougie.elie,
  save.seer === 'told' && fins.bougie.odile,
  save.eye === 'forgiven' && fins.bougie.gaspard,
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
  emit('ending', id);
  await choose(fins.bilan(fins.titres[id], left, endings.includes('name')));
  table.quit();
}

export const night4 = {
  async lastIntro() {
    goTo('lastIntro', { lost: 0, attempt: 0, accepted: false, paid: null });
    candle(0);
    face('sacristain');
    await pause(500);
    await tell(T.accueil(readableName()), T.osDonnes(bonesGiven()), T.regles);
    goTo('lastDuel');
  },

  async lastDuel() {
    face('sacristain');
    let hits = oldHits();
    const letters = () => showName(erasedLetters([...playerName()].length, hits));
    letters();
    offerBones();
    await pause(500);

    // Plus on lui a laissé d'os, mieux il joue ; la revanche ne l'attendrit pas
    const strength = bonesGiven() < 3 ? 0 : bonesGiven() < 6 ? 1 : 2;
    let struck = false;
    const outcome = await duel({
      foe: 'sacristain',
      level: LEVELS[strength],
      gifts: true,
      forfeit: () => hits >= LIVES,
      verdict: T.verdict,

      async beforeInput({ turns }) {
        if (save.attempt > 0) return;
        if (turns === 2) await tell(T.confidence1);
        if (turns === 4) await tell(T.confidence2);
        if (turns === 6) await tell(T.confidence3);
      },

      async afterPlay({ destroyed, absorbed }) {
        if (destroyed.player !== 0 || !destroyed.count || absorbed) return;
        hits++;
        emit('dust');
        letters();
        await pause(700);
        if (!struck && hits < LIVES) {
          struck = true;
          await tell(T.lettrePerdue);
        }
      },
    });
    toggle('letters', false);

    if (outcome !== 'lose') return goTo('lastName');
    // Une seule revanche, et il garde quelque chose en gage
    const price = save.attempt === 0 ? revengePrice(save, oldHits()) : null;
    if (!price) {
      await tell(save.attempt === 0 ? T.plusRien : T.secondeDefaite);
      return goTo('endCoat', { accepted: true });
    }
    if ((await choose(T.defaite(price))) !== 'retry') return goTo('endCoat', { accepted: true });
    await tell(T.gage[price]);
    if (price === 'plate') save.plate = false;
    if (price === 'card') save.card = false;
    goTo('lastDuel', { attempt: 1, lost: 0, paid: price });
  },

  async lastName() {
    face('sacristain');
    candle(2);
    // Ce que les morts ont laissé est là, près du registre : on peut encore y lire
    showKeepsakes(relics());
    await tell(T.registre);
    const typed = await askName(T.demandeNom);
    showKeepsakes();
    const ending = chooseEnding(save, plain(typed) === plain(noms.augustin));
    if (ending === 'name') return goTo('endName');
    await tell(typed ? T.nomInconnu(typed) : T.aucunNom);
    goTo(ending === 'candle' ? 'endCandle' : 'endCoat');
  },

  // Fin 1 : on a tout gardé, ou accepté la défaite
  async endCoat() {
    face('sacristain');
    candle(2);
    const kept = keepsakes();
    await tell(save.accepted || kept.length < 2 ? fins.manteau.accepte : fins.manteau.toutGarde(kept), fins.manteau.enfile);
    ui.seat(1, 'leaves');
    emit('farewell');
    await pause(2200);
    ui.seat(1, 'arrives');
    table.show([noms.toi, '…'], ['sacristain', 'fossoyeur']);
    candle(0);
    ui.spotlight(1);
    emit('start');
    await pause(1200);
    await tell(fins.manteau.quelquun);
    await choose(fins.manteau.parler);
    await choose(fins.manteau.reparler);
    showGrave(fadedName([...playerName()].length), { verse: fins.manteau.tombe });
    await finish('coat');
  },

  // Fin 2 : ceux que l'on a libérés reviennent
  async endCandle() {
    face('sacristain');
    candle(2);
    const all = [...playerName()].length;
    showName(all);
    await tell(fins.bougie.trace);
    const friends = freed();
    for (const [i, friend] of friends.entries()) {
      ui.seat(1, 'arrives');
      face(friend[0]);
      emit('card');
      await pause(700);
      await tell(friend);
      showName(Math.floor((all * (friends.length - 1 - i)) / friends.length));
      emit('farewell');
      await pause(900);
    }
    await tell([friends.at(-1)[0], fins.bougie.appel(playerName())]);
    ui.seat(1, 'arrives');
    face('sacristain');
    await pause(700);
    await tell(fins.bougie.adieu);
    await choose(fins.bougie.souffler);
    emit('gust');
    toggle('letters', false);
    toggle('blackout', true);
    await pause(1800);
    showGrave([playerName()], { verse: fins.bougie.tombe });
    toggle('blackout', false);
    await finish('candle');
  },

  // Fin 3 : on lui rend son nom
  async endName() {
    face('sacristain');
    candle(2);
    await tell(fins.nom.lecture);
    ui.setName(1, noms.augustin);
    await tell(fins.nom.souvenir);
    ui.seat(1, 'leaves');
    emit('farewell');
    await pause(2200);
    await tell(fins.nom.depart);
    showGrave([noms.augustin], { verse: fins.nom.tombe });
    await finish('name');
  },
};
