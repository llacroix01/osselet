// Boîte de dialogue : texte qui s'écrit, choix et saisie. Ne connaît rien du scénario.
import { emit } from '../events.js';

const $ = (sel) => document.querySelector(sel);
const box = $('#dialogue');
const [shown, rest] = [$('#dialogue .shown'), $('#dialogue .rest')];
const extra = $('#dialogue .extra');

let advance = null; // action d'Entrée, d'Espace ou d'un clic
let timer = null;

function type(text, voice, done) {
  let i = 0;
  const show = (n) => {
    // Le texte entier est toujours présent : la mise en page ne bouge pas pendant l'écriture
    shown.textContent = text.slice(0, n);
    rest.textContent = text.slice(n);
  };
  const finish = () => {
    clearInterval(timer);
    show(text.length);
    done();
  };
  show(0);
  clearInterval(timer);
  timer = setInterval(() => {
    i++;
    show(i);
    if (i % 3 === 1 && /\S/.test(text[i - 1])) emit('voice', voice);
    if (i >= text.length) finish();
  }, 24);
  advance = finish;
}

function open({ name = '', portrait = null, text, voice = 'narrator' }, whenTyped) {
  box.classList.remove('hidden');
  box.classList.toggle('narration', !name);
  box.classList.remove('ready');
  $('#dialogue .speaker').textContent = name;
  $('#dialogue .face').classList.toggle('hidden', !portrait);
  if (portrait) $('#dialogue .face img').src = `art/personnages/${portrait}.png`;
  extra.replaceChildren();
  type(text, voice, whenTyped);
}

export function close() {
  clearInterval(timer);
  advance = null;
  extra.replaceChildren();
  box.classList.add('hidden');
}

// Une réplique ; la promesse se résout quand le joueur passe à la suite
export const say = (line) =>
  new Promise((resolve) => {
    open(line, () => {
      box.classList.add('ready');
      advance = () => {
        close();
        resolve();
      };
    });
  });

// choices = { clé: libellé } ; renvoie la clé choisie
export const ask = (line, choices) =>
  new Promise((resolve) => {
    open(line, () => {
      advance = null;
      const shownAt = performance.now();
      const nav = document.createElement('nav');
      nav.className = 'menu';
      for (const [key, label] of Object.entries(choices)) {
        const b = document.createElement('button');
        b.textContent = label;
        b.dataset.choice = key;
        b.addEventListener('click', () => {
          // Qui martèle Entrée pour passer le texte ne doit pas choisir sans avoir lu
          if (performance.now() - shownAt < 400) return;
          emit('select');
          close();
          resolve(key);
        });
        nav.appendChild(b);
      }
      extra.replaceChildren(nav);
      nav.firstChild.focus();
    });
  });

export const askText = (line, { label, placeholder, maxLength }) =>
  new Promise((resolve) => {
    open(line, () => {
      advance = null;
      const form = document.createElement('form');
      const input = Object.assign(document.createElement('input'), { type: 'text', maxLength, placeholder, autocomplete: 'off', spellcheck: false });
      input.setAttribute('aria-label', label);
      const ok = Object.assign(document.createElement('button'), { textContent: 'Signer' });
      form.append(input, ok);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const value = input.value.trim();
        emit('select');
        close();
        resolve(value);
      });
      extra.replaceChildren(form);
      input.focus();
    });
  });

box.addEventListener('click', () => advance?.());

// En capture : tant qu'on parle, les touches n'atteignent pas le duel
document.addEventListener(
  'keydown',
  (e) => {
    if (box.classList.contains('hidden') || e.key === 'Escape') return;
    if (e.target.matches('input')) return e.stopPropagation();
    if (e.key.toLowerCase() === 'm') return;
    e.stopPropagation();
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault();
    const buttons = [...extra.querySelectorAll('.menu button')];
    if (buttons.length) {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return; // Entrée et Espace activent le bouton d'eux-mêmes
      e.preventDefault();
      const i = buttons.indexOf(document.activeElement);
      buttons[(i + step + buttons.length) % buttons.length].focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      advance?.();
    }
  },
  true,
);
