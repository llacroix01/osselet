// Les trophées : lesquels existent, comment on les gagne, lesquels sont gagnés. Aucun DOM ici.
// Pour en ajouter un : une ligne dans TROPHIES, ses textes dans `trophees` (js/histoire/textes.js)
// et son dessin dans tools/art.mjs (art/trophees/<id>.png).
import { on, emit } from './events.js';

// Gagné quand `event` survient (voir js/events.js) et que `when` accepte ce qu'il transporte
export const TROPHIES = [
  { id: 'coat', event: 'ending', when: (ending) => ending === 'coat' },
  { id: 'candle', event: 'ending', when: (ending) => ending === 'candle' },
  { id: 'name', event: 'ending', when: (ending) => ending === 'name' },
  // Avoir touché chaque sorte d'objet du décor, au moins une fois (voir js/interface/decor.js)
  { id: 'curious', event: 'poke', when: ({ seen, total }) => seen >= total },
];

const KEY = 'osselet-trophees';
const earned = new Set(read());

function read() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(ids) ? ids.filter((id) => TROPHIES.some((t) => t.id === id)) : [];
  } catch { return []; /* stockage bloqué ou abîmé */ }
}

function earn({ id }, silent) {
  if (earned.has(id)) return;
  earned.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...earned])); } catch { /* stockage bloqué */ }
  if (!silent) emit('trophy', id);
}

function check(event, payload, silent = false) {
  for (const t of TROPHIES) if (t.event === event && t.when(payload)) earn(t, silent);
}

for (const event of new Set(TROPHIES.map((t) => t.event))) on(event, (payload) => check(event, payload));

export const has = (id) => earned.has(id);
export const count = () => earned.size;

// Ce qui a été accompli avant que les trophées existent : accordé sans annonce
export const catchUp = (event, payloads) => payloads.forEach((p) => check(event, p, true));
