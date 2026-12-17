// Constantes du jeu : modifier ici pour changer la taille de la grille, les délais, etc.
export const CONFIG = {
  columns: 3,
  rows: 3,
  faces: 6,

  // Délais (ms)
  rollDuration: 550,
  destroyDuration: 450,
  throwDuration: 320, // du cercueil à la niche
  throwFrames: 8,
  aiDelay: [600, 900],

  // Volumes (0 à 1) et réglages proposés dans le menu
  sound: {
    music: 0.55,
    sfx: 0.8,
    modes: {
      all: { label: 'Tout', music: true, sfx: true },
      sfx: { label: 'Effets', music: false, sfx: true },
      music: { label: 'Musique', music: true, sfx: false },
      off: { label: 'Muet', music: false, sfx: false },
    },
  },

  // Portrait des joueurs humains (fichiers art/personnages/<nom>.png)
  portraits: ['fossoyeur', 'diseuse'],

  // Niveaux d'IA : la clé doit exister dans AI (js/jeu/ai.js)
  levels: {
    easy: { label: 'Facile', opponent: 'Le Mousse', portrait: 'mousse' },
    medium: { label: 'Moyen', opponent: 'La Diseuse', portrait: 'diseuse' },
    hard: { label: 'Difficile', opponent: 'Le Vieux Borgne', portrait: 'borgne' },
  },
};
