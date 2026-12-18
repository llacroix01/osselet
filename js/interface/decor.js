// Le décor que l'on touche : crânes, bougies, cercueils, stèle… Tout réagit au clic,
// en partie rapide comme en histoire. Ne connaît rien du scénario : l'histoire peut
// remplacer une réaction le temps d'une scène (when) et parler par une bulle (bubble).
import { emit } from '../events.js';

// Un objet du décor. at = [x, y, largeur, hauteur], en pixels du dessin de son hôte :
//   .info  : l'alcôve (art/decor/alcove.png, 180 × 216), une par personnage
//   .stele : le haut de la stèle (90 de large) ;   .figure : le buste (104 × 120)
// Sans `host`, l'objet est un élément qui existe déjà (`el`).
export const SPOTS = [
  { kind: 'skull', host: '.info', at: [84, 76, 12, 14], label: 'Crâne' },
  { kind: 'candle', host: '.info', at: [50, 124, 8, 30], label: 'Bougie', data: { k: 0 } },
  { kind: 'candle', host: '.info', at: [122, 122, 8, 32], label: 'Bougie', data: { k: 1 } },
  { kind: 'face', host: '.figure', at: [28, 6, 48, 54], label: 'Visage' },
  { kind: 'tray', el: '.tray', label: 'Cercueil' },
  { kind: 'crest', host: '.stele', at: [26, 0, 38, 16], label: 'Crâne ailé' },
  { kind: 'stone', host: '.table', label: 'Pierre' },
];
// Toucher la grille de l'autre (ou la sienne, hors de son tour) compte aussi
export const KINDS = [...new Set([...SPOTS.map((s) => s.kind), 'grid'])];

const $ = (sel, root = document) => root.querySelector(sel);
const sideOf = (el) => Number(el.closest('.side')?.id.slice(-1) ?? -1);

// ---------- Réactions par défaut ----------
// Chacune pose une classe le temps de son animation (voir css/style.css, « Décor qu'on touche »)
const flash = (el, cls, ms) => {
  el.classList.remove(cls);
  void el.offsetWidth; // relance l'animation si l'on clique pendant qu'elle joue
  el.classList.add(cls);
  clearTimeout(el[`_${cls}`]);
  el[`_${cls}`] = setTimeout(() => el.classList.remove(cls), ms);
};

export const REACTIONS = {
  skull: ({ el }) => flash(el, 'chatter', 700),
  candle: ({ el }) => {
    const info = el.closest('.info');
    flash(info, `snuff-${el.dataset.k}`, 1500);
    flash(el, 'smoke', 1100);
  },
  face: ({ el }) => flash(el.closest('.figure'), 'flinch', 400),
  tray: ({ el }) => flash(el, 'knock', 400),
  crest: () => flash($('.stele'), 'flap', 600),
  stone: ({ el }) => flash(el, 'smoke', 1100),
  grid: ({ el }) => flash(el, 'nudge', 350),
};

// ---------- Remplacements, le temps d'une scène ----------
// handler({ kind, side, col, el }) ; renvoyer false laisse jouer la réaction habituelle
const overrides = new Map();

export function when(kind, handler) {
  overrides.set(kind, handler);
  return () => {
    if (overrides.get(kind) === handler) overrides.delete(kind);
  };
}
export const reset = () => overrides.clear();

// ---------- Mémoire : ce que l'on a déjà touché (pour le trophée « Fouineur ») ----------
const KEY = 'osselet-decor';
const seen = new Set(read());
function read() {
  try {
    const kinds = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(kinds) ? kinds.filter((k) => KINDS.includes(k)) : [];
  } catch { return []; /* stockage bloqué ou abîmé */ }
}
function remember(kind) {
  if (seen.has(kind)) return;
  seen.add(kind);
  try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { /* stockage bloqué */ }
}

function poke(kind, el, col = null) {
  const ctx = { kind, el, col, side: sideOf(el) };
  remember(kind);
  const override = overrides.get(kind);
  const handled = Boolean(override) && override(ctx) !== false;
  if (!handled) REACTIONS[kind](ctx);
  emit('poke', { ...ctx, handled, seen: seen.size, total: KINDS.length });
}

// ---------- Bulle : une phrase près de l'objet, qui ne bloque rien ----------
let bubbleTimer = null;

export function bubble(el, text, ms = 2600) {
  const bubbleEl = $('#bubble');
  const r = el.getBoundingClientRect();
  bubbleEl.textContent = text;
  bubbleEl.classList.remove('hidden', 'below');
  const b = bubbleEl.getBoundingClientRect();
  const margin = 6;
  const x = Math.min(innerWidth - b.width - margin, Math.max(margin, r.left + r.width / 2 - b.width / 2));
  let y = r.top - b.height - margin;
  if (y < margin) {
    y = r.bottom + margin;
    bubbleEl.classList.add('below');
  }
  bubbleEl.style.left = `${Math.round(x)}px`;
  bubbleEl.style.top = `${Math.round(y)}px`;
  bubbleEl.style.animation = 'none';
  void bubbleEl.offsetWidth;
  bubbleEl.style.animation = '';
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, ms);
}
export function hideBubble() {
  clearTimeout(bubbleTimer);
  $('#bubble').classList.add('hidden');
}

// ---------- Mise en place ----------
function makeSpot({ kind, label, at, data = {} }, host) {
  const b = document.createElement('button');
  b.className = 'spot';
  b.type = 'button';
  b.dataset.spot = kind;
  Object.assign(b.dataset, data);
  b.setAttribute('aria-label', label);
  if (at) at.forEach((v, i) => b.style.setProperty(['--x', '--y', '--w', '--h'][i], v));
  host.appendChild(b);
  return b;
}

export function initDecor() {
  for (const spot of SPOTS) {
    if (spot.el) {
      document.querySelectorAll(spot.el).forEach((el) => {
        el.dataset.spot = spot.kind;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', spot.label);
        el.tabIndex = 0;
      });
    } else document.querySelectorAll(spot.host).forEach((host) => makeSpot(spot, host));
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-spot]');
    if (el) {
      el.blur(); // sinon Entrée, en pleine partie, toucherait encore l'objet
      return poke(el.dataset.spot, el);
    }
    // Une colonne où l'on ne peut pas poser
    const col = e.target.closest('.board .column:not(.playable)');
    if (col) poke('grid', col, Number(col.dataset.col));
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-spot]:not(button)')) {
      e.preventDefault();
      e.stopPropagation();
      e.target.click();
    }
  }, true);
}
