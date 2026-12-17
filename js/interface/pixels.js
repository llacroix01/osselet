// La grille de pixels : un pixel dessiné couvre toujours un nombre entier de pixels d'écran,
// sans quoi certains seraient plus gros que d'autres. La feuille de style s'appuie sur ces variables :
//   --px     un pixel des décors et des personnages
//   --t      un pixel de lettre, plus fin pour rester lisible
//   --read   la police des textes suivis, à la taille nette la plus proche de l'idéal
//   --half, --third, --mid   des tailles intermédiaires pour les petits et moyens objets
const HEIGHT = 180; // l'écran fait 180 pixels de haut en paysage…
const WIDTH = 86; // …et au moins 86 de large en portrait

function fit() {
  const d = window.devicePixelRatio || 1;
  const n = Math.max(1, Math.floor(Math.min(innerHeight / HEIGHT, innerWidth / WIDTH) * d));
  const set = (name, v) => document.documentElement.style.setProperty(name, `${Math.max(1, v) / d}px`);
  set('--px', n);
  set('--t', Math.max(Math.round(n * 0.522), Math.round(1.3 * d)));
  set('--half', Math.floor(n / 2));
  set('--third', Math.round(n / 3));
  set('--mid', Math.floor(n * 0.8));
  set('--btn', Math.ceil((36 * d) / 24));

  // Jersey 10 et Jersey 15 ne sont nettes qu'aux multiples de leur taille
  const ideal = n * (innerWidth > innerHeight ? 6.5 : 5.2);
  const sizes = [10, 15].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ f, size: f * k })));
  const best = sizes.reduce((a, b) => (Math.abs(b.size - ideal) < Math.abs(a.size - ideal) ? b : a));
  document.documentElement.style.setProperty('--read', `${best.size / d}px / 1.2 'Jersey ${best.f}', ui-monospace, monospace`);
}

addEventListener('resize', fit);
fit();
