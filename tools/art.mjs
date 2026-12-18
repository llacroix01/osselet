// Générateur des illustrations en pixel art (dossier art/).
// Usage : node tools/art.mjs   — inutile pour jouer, seulement pour modifier les dessins.
//
// Principe : chaque pixel retient une matière (os, mousse, pierre…) et un niveau de lumière de 0 à 5.
// À la fin, les bougies ajoutent leur lumière, une trame de points adoucit les passages,
// et la palette traduit le tout en couleurs. Changer PALETTE recolore tout le jeu.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// Six teintes par matière, de l'ombre à la pleine lumière
const PALETTE = {
  pierre: ['#0b1019', '#131c2a', '#1d2d3f', '#2e4658', '#4a6876', '#7a98a0'],
  mousse: ['#0c1719', '#142b2b', '#214a44', '#377062', '#5c9a84', '#9cccab'],
  os: ['#231a20', '#54413d', '#8c7457', '#c2a67a', '#ecdfbf', '#fff9e4'],
  ocre: ['#2e1413', '#6b3117', '#ad5a26', '#dd9733', '#f6c95a', '#fff2b0'],
  drap: ['#0a101d', '#131d33', '#1f3050', '#30496e', '#4b6b93', '#7f9fbe'],
  rouille: ['#220b10', '#4a151a', '#802a22', '#b9502f', '#e2814f', '#ffc08a'],
  bois: ['#170e12', '#2f1b1a', '#503025', '#7a4c32', '#a6744a', '#d6aa74'],
  encre: Array(6).fill('#070a11'),
};
const MATIERES = Object.keys(PALETTE);
const VIDE = 255;

// ---------- Toile ----------
let W, H, M, L, E; // largeur, hauteur, matières, lumière, pixels qui éclairent d'eux-mêmes

function toile(w, h) {
  [W, H] = [w, h];
  M = new Uint8Array(w * h).fill(VIDE);
  L = new Float32Array(w * h);
  E = new Uint8Array(w * h);
}

function px(x, y, m, l = 3, e = 0) {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  M[i] = m ? MATIERES.indexOf(m) : VIDE;
  L[i] = l;
  E[i] = e;
}

const valeur = (l, ...a) => (typeof l === 'function' ? l(...a) : l);

// Grain fixe : le même dessin à chaque exécution
const grain = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5;
  return s - Math.floor(s);
};

function rect(x, y, w, h, m, l = 3, e = 0) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, m, valeur(l, i, j), e);
}

// Forme quelconque décrite par une fonction « dedans ? », cernée d'un trait d'encre
function forme(x0, y0, x1, y1, dans, m, l, cerne = true) {
  for (let y = Math.floor(y0) - 1; y <= y1 + 1; y++)
    for (let x = Math.floor(x0) - 1; x <= x1 + 1; x++)
      if (dans(x, y)) px(x, y, m, valeur(l, x, y));
      else if (cerne && (dans(x + 1, y) || dans(x - 1, y) || dans(x, y + 1) || dans(x, y - 1))) px(x, y, 'encre');
}

// Ellipse ; relief > 0 : bombée, éclairée par en haut à gauche
function ell(cx, cy, rx, ry, m, l = 3, relief = 1.4, cerne = true) {
  rx += 0.35;
  ry += 0.35;
  forme(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, m,
    (x, y) => valeur(l, x, y) - relief * (((x - cx) / rx) * 0.55 + ((y - cy) / ry) * 0.8), cerne);
}

function poly(p, m, l = 3, cerne = true) {
  const dans = (x, y) => {
    let c = false;
    x += 0.01;
    y += 0.01;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [a, b] = p[i];
      const [d, f] = p[j];
      if (b > y !== f > y && x < ((d - a) * (y - b)) / (f - b) + a) c = !c;
    }
    return c;
  };
  const xs = p.map((a) => a[0]);
  const ys = p.map((a) => a[1]);
  forme(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), dans, m, l, cerne);
}

function ligne(x0, y0, x1, y1, m, l = 3, ep = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++)
    for (let a = 0; a < ep; a++)
      px(Math.round(x0 + ((x1 - x0) * i) / n) + a, Math.round(y0 + ((y1 - y0) * i) / n), m, l - a * 0.7);
}
// Trait bordé d'encre
function tige(x0, y0, x1, y1, m, l, ep) {
  ligne(x0 - 1, y0, x1 - 1, y1, 'encre', 0, ep + 2);
  ligne(x0, y0, x1, y1, m, l, ep);
}

// Petit sprite écrit à la main ; cle = { caractère: [matière, niveau, lumineux] }
const sprite = (s, x, y, cle) =>
  s.forEach((r, j) => [...r].forEach((c, i) => cle[c] && px(x + i, y + j, ...cle[c])));

// ---------- Enregistrement ----------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function bloc(type, data) {
  const b = Buffer.concat([Buffer.from(type), data]);
  let c = 0xffffffff;
  for (const o of b) c = CRC[(c ^ o) & 255] ^ (c >>> 8);
  const out = Buffer.alloc(b.length + 8);
  out.writeUInt32BE(data.length);
  b.copy(out, 4);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, b.length + 4);
  return out;
}

const couleurs = [[0, 0, 0], ...MATIERES.flatMap((m) => PALETTE[m].map(rgb))];

// Dessine et écrit une image. images > 1 : bande d'animation, les vues côte à côte.
// lumieres(f) = [[x, y, rayon, force], …] ; ombre : ce qu'on retire partout avant d'éclairer.
function image(nom, w, h, dessin, { images = 1, lumieres = null, ombre = 0.75, zoom = 1 } = {}) {
  const l = w * images;
  const pts = new Uint8Array(l * h);
  for (let f = 0; f < images; f++) {
    toile(w, h);
    dessin(f);
    const feux = lumieres?.(f) ?? [];
    for (let i = 0; i < w * h; i++) {
      if (M[i] === VIDE) continue;
      const x = i % w;
      const y = (i / w) | 0;
      let n = L[i];
      if (lumieres && !E[i]) {
        n -= ombre;
        for (const [a, b, r, p] of feux) n += p * Math.max(0, 1 - Math.hypot(x - a, y - b) / r);
      }
      n = Math.max(0, Math.min(5, Math.round(n + BAYER[(y & 3) * 4 + (x & 3)] * 0.85)));
      pts[y * l + f * w + x] = 1 + M[i] * 6 + n;
    }
  }
  const brut = Buffer.alloc((l * zoom + 1) * h * zoom);
  for (let y = 0; y < h * zoom; y++)
    for (let x = 0; x < l * zoom; x++) brut[y * (l * zoom + 1) + 1 + x] = pts[((y / zoom) | 0) * l + ((x / zoom) | 0)];
  const tete = Buffer.alloc(13);
  tete.writeUInt32BE(l * zoom, 0);
  tete.writeUInt32BE(h * zoom, 4);
  tete.set([8, 3, 0, 0, 0], 8);
  const out = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloc('IHDR', tete),
    bloc('PLTE', Buffer.from(couleurs.flat())),
    bloc('tRNS', Buffer.from([0])),
    bloc('IDAT', deflateSync(brut, { level: 9 })),
    bloc('IEND', Buffer.alloc(0)),
  ]);
  const url = new URL(`../art/${nom}.png`, import.meta.url);
  mkdirSync(new URL('.', url), { recursive: true });
  writeFileSync(url, out);
  console.log(nom.padEnd(28), `${w}×${h}${images > 1 ? ` ×${images}` : ''}`.padEnd(14), `${(out.length / 1024).toFixed(1)} Ko`);
}

// ---------- Motifs ----------
const CRANE = [
  '..oooooo..', '.oOOOOOOo.', 'oOOOOOOOOo', 'oOOOOOOOso', 'o##OOO##so', 'o###O###so',
  'o##OO##Oso', '.oOO#OOso.', '..oOOOOo..', '..o#o#oo..', '..oOoOos..',
];
const crane = (x, y, l = 3, m = 'os') =>
  sprite(CRANE, x, y, { o: [m, l - 1], O: [m, l], s: [m, l - 1.6], '#': ['encre', 0] });

const FLAMMES = [
  ['.#.', '.#.', '###', '#o#', '.o.'],
  ['#..', '##.', '###', '#o#', '.o.'],
  ['..#', '.##', '###', '#o#', '.o.'],
];
const flamme = (x, y, f) => sprite(FLAMMES[f % 3], x, y, { '#': ['ocre', 4, 1], o: ['ocre', 5, 1] });

function cierge(x, y, h, f, eteint = false) {
  rect(x - 1, y - h, 5, h + 1, 'encre');
  rect(x, y - h + 1, 3, h - 1, 'os', (i, j) => 4 - i * 0.9 - j * 0.08);
  px(x + 3, y - h + 3, 'os', 3);
  px(x + 1, y - h, 'encre');
  if (!eteint) flamme(x, y - h - 5, f);
  else px(x + 1, y - h - 1, 'rouille', 4, 1); // la mèche rougeoie encore
}

// Un os entre deux points, horizontal ou vertical de préférence
function os(x0, y0, x1, y1, l = 4, m = 'os') {
  const v = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  const trait = (c, k, e) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      for (let a = -e; a <= e; a++) px(v ? x + a : x, v ? y : y + a, c, k - (a > 0 ? 1 : 0));
    }
  };
  const bouts = (r, c, k) => {
    for (const [x, y] of [[x0, y0], [x1, y1]])
      for (const s of [-2, 2])
        for (let j = -r; j <= r; j++)
          for (let i = -r; i <= r; i++)
            if (Math.abs(i) + Math.abs(j) < r * 2) px(x + (v ? s : 0) + i, y + (v ? 0 : s) + j, c, k - (i + j > 0 ? 1 : 0));
  };
  bouts(3, 'encre', 0);
  trait('encre', 0, 2);
  bouts(2, m, l);
  trait(m, l, 1);
}
// Le même en miniature : 1 pixel d'épaisseur
function osselet(x0, y0, x1, y1, l = 4) {
  const v = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  for (const [c, k, e] of [['encre', 0, 1], ['os', l, 0]]) {
    for (let a = -e; a <= e; a++) ligne(x0 + (v ? a : 0), y0 + (v ? 0 : a), x1 + (v ? a : 0), y1 + (v ? 0 : a), c, k);
    for (const [x, y] of [[x0, y0], [x1, y1]]) for (const s of [-1, 1]) rect(x + (v ? s : 0) - e, y + (v ? 0 : s) - e, 1 + 2 * e, 1 + 2 * e, c, k);
  }
}

// Main de squelette fermée sur un manche
function main(x, y, s) {
  ell(x, y, 6, 6, 'os', 4, 1.2);
  for (let i = -3; i < 5; i += 3) rect(x - 4, y + i, 9, 1, 'encre');
  rect(x + (s > 0 ? 3 : -5), y - 4, 3, 8, 'os', 3);
}

// ---------- Personnages : 104 × 120, deux vues (la respiration) ----------
const PL = 104;
const PH = 120;
const X = 52; // axe du visage

// Tête de mort détaillée ; b : ligne de base du buste
function teteDeMort(y, { rx = 17, oeil = 'ocre', dents = true, l = 3.6, regard = [true, true] } = {}) {
  ell(X, y, rx, rx + 1, 'os', l, 1.3);
  poly([[X - 11, y + 10], [X + 12, y + 10], [X + 10, y + 25], [X - 9, y + 25]], 'os', (i) => l - 0.2 - (i - X) * 0.04);
  rect(X - 10, y + 10, 22, 4, 'os', (i) => l - 0.2 - i * 0.03);
  [-8, 8].forEach((s, i) => {
    ell(X + s, y + 1, 5.5, 5.5, 'encre', 0, 0, false);
    if (regard[i]) rect(X + s - 1, y, 3, 3, oeil, 4, 1);
  });
  poly([[X, y + 6], [X + 3, y + 12], [X - 3, y + 12]], 'encre', 0, false);
  if (dents) {
    rect(X - 8, y + 18, 18, 1, 'encre');
    for (let i = -8; i < 10; i += 3) rect(X + i, y + 16, 1, 5, 'encre');
  }
  ligne(X + 5, y - 15, X + 3, y - 11, 'os', 1.4);
  ligne(X + 3, y - 11, X + 6, y - 8, 'os', 1.4);
}

// lost : os arrachés (0 à 3). Le visage se décharne, les os restent dans la lanterne.
function fossoyeur(lost) {
  return (f) => {
    const b = PH - f;
    tige(X - 35, b - 76, X - 26, PH, 'bois', 4.2, 3);
    poly([[X - 46, b - 112], [X - 30, b - 115], [X - 27, b - 88], [X - 33, b - 78], [X - 39, b - 78], [X - 44, b - 88]], 'mousse',
      (i, j) => 4.6 - (i - X + 46) * 0.12 - ((i + j) % 7 === 0 ? 1 : 0));
    poly([[X - 40, PH], [X - 34, b - 28], [X - 18, b - 41], [X + 18, b - 41], [X + 34, b - 28], [X + 40, PH]], 'drap',
      (i, j) => 3.5 - Math.abs(i - X + 12) * 0.035 - (Math.floor(((i - X) * (1 - (PH - j) * 0.008)) / 6) % 2 ? 0 : 0.9));
    if (lost >= 3) teteDeMort(b - 64);
    else {
      ell(X, b - 58, 16, 21, 'os', 3.4, 1.3);
      rect(X - 14, b - 76, 29, 15, 'encre');
      for (const s of [-10, 8]) {
        rect(X + s, b - 65, 3, 2, 'ocre', 4, 1);
        px(X + s + 1, b - 65, 'ocre', 5, 1);
      }
      poly([[X - 2, b - 72], [X + 3, b - 72], [X + 6, b - 55], [X + 1, b - 52], [X - 5, b - 55]], 'os', (i) => 4.8 - (i - X + 5) * 0.28);
      if (lost === 2) {
        // La mâchoire est à nu
        poly([[X - 13, b - 51], [X + 14, b - 51], [X + 11, b - 37], [X - 10, b - 37]], 'os', 4.3);
        rect(X - 10, b - 46, 22, 1, 'encre');
        for (let i = -10; i < 12; i += 3) rect(X + i, b - 48, 1, 5, 'encre');
      } else {
        for (const s of [-1, 1])
          poly([[X, b - 54], [X + s * 8, b - 52], [X + s * 16, b - 42], [X + s * 13, b - 41], [X + s * 5, b - 45], [X, b - 46]], 'bois',
            (i, j) => 5 - ((i * s + j * 2) % 4 === 0 ? 1.4 : 0) - (s > 0 ? 0.8 : 0));
        rect(X - 3, b - 43, 7, 2, 'encre');
      }
    }
    ell(X, b - 35, 22, 7, 'ocre', 3.6, 1);
    for (let i = -20; i < 21; i += 4) ligne(X + i, b - 39, X + i + 2, b - 30, 'ocre', 2);
    poly([[X + 8, b - 32], [X + 18, b - 32], [X + 21, b - 10], [X + 12, b - 8]], 'ocre', (i, j) => ((b - j) % 4 === 0 ? 2 : 3.6));
    poly([[X - 16, b - 75], [X - 14, b - 103], [X - 8, b - 107], [X - 1, b - 104], [X + 8, b - 107], [X + 14, b - 102], [X + 17, b - 75]], 'mousse',
      (i, j) => 4.2 - (i - X + 16) * 0.075 - ((i * 3 + j) % 9 === 0 ? 0.8 : 0));
    rect(X - 16, b - 82, 33, 6, 'ocre', (i) => 4.2 - i * 0.06);
    rect(X - 16, b - 83, 33, 1, 'encre');
    ell(X, b - 74, 37, 6, 'mousse', 3.2, 2);
    // Lanterne, qui pèse au bout du bras
    const x = X + 37;
    const y = PH - 8 + f;
    if (lost > 0) {
      osselet(x - 4, y - 36, x - 3, y - 24);
      osselet(x + 5, y - 35, x + 3, y - 24);
    } else {
      rect(x - 3, y - 28, 7, 1, 'encre');
      for (const s of [-4, 4]) rect(x + s, y - 27, 1, 3, 'encre');
    }
    rect(x - 7, y - 24, 15, 4, 'encre');
    rect(x - 6, y - 23, 13, 2, 'mousse', 4);
    rect(x - 6, y - 20, 13, 19, 'encre');
    rect(x - 4, y - 19, 9, 16, 'ocre', (i, j) => (Math.hypot(i - 4, j - 8) < 4.6 + f ? 5 : 3.4), 1);
    rect(x, y - 19, 1, 16, 'encre');
    rect(x - 7, y - 3, 15, 3, 'mousse', 3);
  };
}

function mousse(f) {
  const b = PH - f;
  poly([[X - 36, PH], [X - 32, b - 24], [X - 18, b - 34], [X + 18, b - 34], [X + 32, b - 24], [X + 36, PH]], 'os',
    (i, j) => (Math.floor((j - b + 60) / 5) % 2 ? 3.6 : 0.9) + (i - X) * 0.02 - (Math.abs(i - X) > 28 ? 1 : 0));
  rect(X - 5, b - 40, 11, 9, 'encre');
  rect(X - 3, b - 40, 7, 8, 'os', 2);
  poly([[X - 24, b - 32], [X - 4, b - 36], [X, b - 20], [X - 12, b - 13]], 'drap', 3.6);
  poly([[X + 24, b - 32], [X + 4, b - 36], [X, b - 20], [X + 12, b - 13]], 'drap', 4.2);
  poly([[X - 4, b - 22], [X + 4, b - 22], [X + 6, b - 8], [X, b - 3], [X - 6, b - 8]], 'ocre', 3.5);
  ell(X, b - 64, 25, 22, 'os', 3.1, -1.1);
  poly([[X - 16, b - 50], [X + 17, b - 50], [X + 14, b - 35], [X - 13, b - 35]], 'os', (i) => 2.7 + (i - X) * 0.04, false);
  ligne(X - 17, b - 47, X - 14, b - 35, 'encre');
  ligne(X + 18, b - 47, X + 15, b - 35, 'encre');
  ligne(X - 13, b - 34, X + 14, b - 34, 'encre');
  for (const s of [-11, 11]) {
    ell(X + s, b - 63, 8, 8, 'encre', 0, 0, false);
    ell(X + s, b - 63, 2.4, 2.4, 'mousse', 5, 1, false);
  }
  poly([[X, b - 56], [X + 4, b - 49], [X - 4, b - 49]], 'encre', 0, false);
  rect(X - 12, b - 43, 25, 1, 'encre');
  for (let i = -12; i < 13; i += 4) rect(X + i, b - 45, 1, 6, 'encre');
  ligne(X + 20, b - 58, X + 16, b - 54, 'os', 1.4);
  ligne(X + 16, b - 54, X + 20, b - 50, 'os', 1.4);
  forme(X - 28, b - 104, X + 28, b - 76, (i, j) => ((i - X) / 27) ** 2 + ((j - b + 77) / 27) ** 2 <= 1 && j <= b - 76, 'mousse',
    (i, j) => 2.9 + (i - X) * 0.045 - (j - b + 90) * 0.03 - (Math.abs(Math.round((i - X) / (1 - (b - 76 - j) * 0.012))) % 6 === 0 ? 1.1 : 0));
  rect(X - 30, b - 82, 61, 10, 'encre');
  rect(X - 29, b - 81, 59, 8, 'mousse', (i) => (i % 4 < 2 ? 4 : 2.7));
  ell(X, b - 106, 6, 6, 'ocre', 3.4, 1.5);
  // Étoile de mer
  sprite(['...#...', '...o...', '.#ooo#.', '..ooo..', '.#o.o#.', '.#...#.'], X + 11, b - 94, { '#': ['ocre', 3], o: ['ocre', 4] });
  // Algues et gouttes
  for (const [s, h] of [[-27, 34], [-22, 18], [25, 26]])
    for (let j = 0; j < h; j++) {
      const x = X + s + Math.round(Math.sin(j * 0.3 + f * 1.1 + s) * 1.6);
      rect(x - 1, b - 74 + j, 4, 1, 'encre');
      rect(x, b - 74 + j, 2, 1, 'mousse', 3.6 - j * 0.03);
    }
  rect(X - 26, b - 36 + f * 9, 2, 3, 'drap', 5);
  rect(X + 26, b - 40 + f * 7, 2, 2, 'drap', 5);
}

function diseuse(f) {
  const b = PH - f;
  // Le voile tombe jusqu'à la table
  poly([[X - 40, PH], [X - 34, b - 50], [X - 28, b - 84], [X - 16, b - 104], [X, b - 109], [X + 16, b - 104], [X + 28, b - 84], [X + 34, b - 50], [X + 40, PH]], 'drap',
    (i, j) => 3.2 - Math.abs(i - X) * 0.012 - (Math.abs(Math.round((i - X) / (0.55 + (j - b + 109) * 0.0045))) % 8 < 3 ? 1.2 : 0));
  poly([[X - 24, b - 24], [X - 25, b - 62], [X - 18, b - 86], [X, b - 93], [X + 18, b - 86], [X + 25, b - 62], [X + 24, b - 24]], 'encre', 0);
  teteDeMort(b - 70, { rx: 17, l: 3.9 });
  // Coulures sous les yeux
  for (const s of [-9, 8]) rect(X + s, b - 62, 1, 6, 'drap', 2);
  // Perles autour du visage
  for (let k = 0; k <= 14; k++) {
    const a = Math.PI * (0.02 + (k / 14) * 0.96);
    const x = X + Math.cos(a) * 24;
    const y = b - 64 + Math.sin(a) * 33;
    rect(x - 1, y - 1, 4, 4, 'encre');
    rect(x, y, 2, 2, k % 5 === 2 ? 'ocre' : 'os', 4.4);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) rect(X + s * (22 - k * 0.8) - 1, b - 70 - k * 5, 2, 2, 'os', 4);
  // Papillon de nuit, posé sur le front ; ses ailes bougent
  const o = f * 2;
  for (const s of [-1, 1]) {
    const aile = (p) => p.map(([i, j]) => [X + s * i + (s < 0 ? 1 : 0), b + j]);
    poly(aile([[2, -100], [22 - o, -111 + o], [24 - o, -102 + o], [14, -93], [2, -95]]), 'ocre', (i) => 4 - Math.abs(i - X) * 0.05 - (i % 4 === 0 ? 0.9 : 0));
    poly(aile([[2, -95], [14, -93], [13 - o, -85], [6, -86]]), 'ocre', 2.7);
    ell(X + s * (17 - o), b - 103 + o, 2, 2, 'os', 4.6, 0);
    px(X + s * (17 - o), b - 103 + o, 'encre');
    ligne(X + s * 2, b - 104, X + s * 6, b - 111, 'bois', 4);
  }
  ell(X, b - 96, 2, 8, 'bois', 4, 1);
  // Trois cartes en éventail : lune, crâne, os
  const cartes = [[-17, -2], [0, -6], [17, -2]];
  for (const [dx, dy] of [cartes[0], cartes[2], cartes[1]]) {
    const x = X + dx - 7;
    const y = b - 30 + dy;
    const t = Math.sign(dx);
    poly([[x + t, y], [x + 15 + t, y], [x + 15 - t, y + 21], [x - t, y + 21]], 'os', 4.3);
    if (!dx) sprite(CRANE.slice(0, 11), x + 3, y + 5, { o: ['encre', 0], '#': ['encre', 0], s: ['os', 3] });
    if (dx < 0) forme(x + 3, y + 5, x + 12, y + 15, (i, j) => Math.hypot(i - x - 7, j - y - 10) < 5 && Math.hypot(i - x - 10, j - y - 8) >= 4.5, 'encre', 0, false);
    if (dx > 0) {
      ligne(x + 5, y + 14, x + 10, y + 7, 'ocre', 3, 2);
      for (const [i, j] of [[4, 13], [5, 15], [10, 5], [11, 7]]) rect(x + i, y + j, 2, 2, 'ocre', 3);
    }
  }
  for (const s of [-1, 1]) {
    poly([[X + s * 12, b - 10], [X + s * 26, b - 12], [X + s * 32, PH + 3], [X + s * 14, PH + 3]], 'ocre', (i, j) => ((b - j) % 4 === 0 ? 2 : 3.6));
    for (let k = 0; k < 4; k++) tige(X + s * (14 + k * 4), b - 11, X + s * (11 + k * 4), b - 18 + k, 'os', 4.2, 2);
  }
}

function borgne(f) {
  const b = PH - f;
  poly([[X - 44, PH], [X - 40, b - 26], [X - 20, b - 40], [X + 20, b - 40], [X + 40, b - 26], [X + 44, PH]], 'drap',
    (i) => 2.7 - Math.abs(i - X + 10) * 0.02 - (Math.abs(i - X) % 9 === 0 ? 1 : 0));
  for (const s of [-1, 1]) {
    poly([[X + s * 20, b - 40], [X + s * 41, b - 32], [X + s * 43, b - 23], [X + s * 22, b - 31]], 'ocre', (i) => (i % 3 === 0 ? 2.3 : 4));
    for (let k = 0; k < 8; k++) rect(X + s * (24 + k * 2.4), b - 29 + k * 0.8, 1, 6, 'ocre', 3);
    poly([[X + s * 8, b - 38], [X + s * 17, b - 38], [X + s * 25, PH], [X + s * 15, PH]], 'ocre', (i, j) => (j % 5 === 0 ? 2 : 3.2));
  }
  teteDeMort(b - 72, { rx: 19, dents: false, regard: [true, false] });
  // Bandeau
  ligne(X - 18, b - 82, X + 18, b - 72, 'encre', 0, 2);
  ligne(X - 18, b - 81, X + 18, b - 71, 'encre', 0, 2);
  ell(X + 8, b - 71, 8, 7, 'encre', 0, 0, false);
  ligne(X + 4, b - 75, X + 9, b - 76, 'drap', 3);
  // Anneau à l'oreille
  ell(X - 22, b - 60, 4, 4, 'ocre', 4, 1);
  ell(X - 22, b - 60, 2, 2, 'encre', 0, 0, false);
  // Barbe en tresses
  [[-13, 30], [13, 28], [-7, 38], [7, 36], [0, 44]].forEach(([dx, h], k) => {
    for (let j = 0; j < h; j++) {
      const x = X + dx + Math.round(Math.sin(f * 0.8 + j * 0.06 + k) * (j / h) * 1.5);
      const w = j > h - 5 ? 2 : 3;
      rect(x - w - 1, b - 52 + j, w * 2 + 3, 1, 'encre');
      rect(x - w, b - 52 + j, w * 2 + 1, 1, j === h - 7 || j === h - 8 ? 'mousse' : 'bois', (i) => ((i + j) % 4 === 0 ? 1.8 : 4.4 - i * 0.2));
    }
    rect(X + dx - 2, b - 52 + h, 5, 1, 'encre');
  });
  for (const s of [-1, 1])
    poly([[X, b - 60], [X + s * 9, b - 60], [X + s * 20, b - 52], [X + s * 22, b - 57], [X + s * 23, b - 50], [X + s * 14, b - 47], [X, b - 51]], 'bois',
      (i, j) => 5 - ((i * s + j * 2) % 4 === 0 ? 1.3 : 0) - (s > 0 ? 0.6 : 0));
  // Pipe et fumée
  tige(X + 11, b - 52, X + 25, b - 47, 'ocre', 2.5, 2);
  poly([[X + 22, b - 54], [X + 33, b - 54], [X + 31, b - 42], [X + 25, b - 42]], 'bois', (i) => 4 - (i - X - 22) * 0.2);
  rect(X + 23, b - 54, 9, 2, 'ocre', 4 + f, 1);
  for (let j = 0; j < 40; j++) {
    const x = X + 27 + Math.sin(j * 0.22 + f * 1.6) * (2 + j * 0.08);
    if ((j + f * 2) % 9 < 7) rect(x, b - 57 - j, j > 22 ? 1 : 2, 1, 'mousse', 4 - j * 0.04);
  }
  // Tricorne
  poly([[X - 22, b - 88], [X - 18, b - 102], [X - 8, b - 111], [X + 8, b - 111], [X + 18, b - 102], [X + 22, b - 88]], 'mousse',
    (i, j) => 3.6 - (i - X + 10) * 0.04 - ((i + j * 2) % 8 === 0 ? 0.8 : 0));
  poly([[X - 45, b - 98], [X - 34, b - 95], [X - 18, b - 102], [X, b - 105], [X + 18, b - 102], [X + 34, b - 95], [X + 45, b - 98], [X + 38, b - 84], [X + 22, b - 78], [X, b - 76], [X - 22, b - 78], [X - 38, b - 84]], 'mousse',
    (i, j) => 3.5 - (i - X) * 0.015 - (j - b + 95) * 0.04 - (Math.abs(i - X) % 7 === 0 ? 0.7 : 0));
  const galon = [[-45, -98], [-34, -95], [-18, -102], [0, -105], [18, -102], [34, -95], [45, -98]];
  galon.slice(1).forEach(([x, y], k) => {
    const [a, c] = galon[k];
    ligne(X + a, b + c, X + x, b + y, 'ocre', 4);
    ligne(X + a, b + c + 1, X + x, b + y + 1, 'ocre', 3);
  });
  osselet(X - 7, b - 94, X + 7, b - 84);
  osselet(X + 7, b - 94, X - 7, b - 84);
}

function sacristain(f) {
  const b = PH - f;
  // La bêche qui lui sert de bâton
  tige(X + 30, b - 84, X + 30, PH, 'ocre', 3, 3);
  poly([[X + 31, b - 113], [X + 41, b - 90], [X + 36, b - 84], [X + 27, b - 84], [X + 21, b - 90]], 'bois', (i) => 5 - (i - X - 21) * 0.12 - (i % 5 === 0 ? 0.8 : 0));
  poly([[X - 40, PH], [X - 34, b - 28], [X - 20, b - 42], [X + 20, b - 42], [X + 34, b - 28], [X + 40, PH]], 'drap',
    (i, j) => 2.8 - Math.abs(i - X + 8) * 0.02 - (Math.floor((i - X) * (1 - (PH - j) * 0.006)) % 7 === 0 ? 1.2 : 0));
  // Un grand col, et rien entre les deux pans
  poly([[X - 22, b - 78], [X + 22, b - 78], [X + 18, b - 40], [X, b - 24], [X - 18, b - 40]], 'encre', 0);
  for (const s of [-1, 1])
    poly([[X + s * 20, b - 78], [X + s * 28, b - 68], [X + s * 31, b - 44], [X + s * 14, b - 14], [X + s * 2, b - 26], [X + s * 13, b - 46]], 'mousse',
      (i, j) => 3.6 - (s > 0 ? 0.6 : 0) - ((i * s + j) % 6 === 0 ? 1 : 0));
  for (let j = 0; j < 3; j++) {
    ell(X, b - 18 + j * 8, 2, 2, 'ocre', 4, 1);
  }
  // Trousseau de clefs
  ell(X + 15, b - 12, 6, 6, 'ocre', 4, 1);
  ell(X + 15, b - 12, 3.4, 3.4, 'encre', 0, 0, false);
  for (const [x, h] of [[10, 9], [15, 11], [20, 8]]) {
    tige(X + x, b - 8, X + x, b - 8 + h, 'ocre', 3.6, 1);
    rect(X + x + 1, b - 9 + h, 2, 1, 'ocre', 4);
  }
  // Chapeau
  poly([[X - 20, b - 84], [X - 17, b - 108], [X + 17, b - 108], [X + 20, b - 84]], 'drap', (i, j) => 2.9 - (i - X + 18) * 0.045 - ((i * 2 + j) % 9 === 0 ? 0.7 : 0));
  rect(X - 20, b - 90, 41, 6, 'os', (i) => 3.6 - i * 0.04);
  rect(X - 20, b - 91, 41, 1, 'encre');
  ell(X, b - 81, 42, 6, 'drap', 2.6, 2.2);
  // Mains, cierge
  cierge(X - 36, b - 24, 20, f * 2);
  main(X - 34, b - 22, 1);
  poly([[X - 44, PH], [X - 41, b - 16], [X - 28, b - 16], [X - 22, PH]], 'drap', (i) => 2.4 - (i % 5 === 0 ? 1 : 0));
  main(X + 32, b - 40, -1);
  poly([[X + 26, b - 33], [X + 40, b - 33], [X + 44, b - 12], [X + 28, b - 14]], 'drap', (i) => 2 - (i % 5 === 0 ? 1 : 0));
}

const feuBuste = (f) => [[X - 35, 57, 46, 1.5], [X + 35, 57, 46, 1.5], [X, 60, 95, 0.75], [X + 37, 102, 60, 1.6 + f * 0.25]];
const buste = (nom, dessin, lumieres = feuBuste) => image(`personnages/${nom}`, PL, PH, dessin, { images: 2, lumieres });
buste('fossoyeur', fossoyeur(0));
for (const n of [1, 2, 3]) buste(`fossoyeur-${n}`, fossoyeur(n));
const feuFace = () => [[X - 35, 57, 46, 1.5], [X + 35, 57, 46, 1.5], [X, 60, 95, 0.95], [X, 125, 60, 0.7]];
buste('mousse', mousse, feuFace);
buste('diseuse', diseuse, feuFace);
buste('borgne', borgne, feuFace);
buste('sacristain', sacristain, (f) => [[X - 30, 76, 50, 2 + f * 0.25], [X, 60, 95, 0.9], [X + 35, 57, 46, 1]]);

// ---------- Décors ----------
// Le mur est un motif de 36 × 18 ; l'alcôve a la même trame pour s'y raccorder sans couture
const brique = (x, y, hauteur) => {
  const k = hauteur - 1 - y; // compté depuis le bas
  const q = Math.floor(k / 9) % 2;
  const u = (x + q * 9) % 36;
  return k % 9 === 0 || u % 18 === 0 ? 0.2 : 1.05 + grain(Math.floor(u / 18), q) * 0.5 + (k % 9 === 8 ? 0.4 : 0) - (grain(x % 36, k % 18) > 0.94 ? 0.6 : 0);
};
image('decor/mur', 36, 18, () => rect(0, 0, 36, 18, 'pierre', (x, y) => brique(x, y, 18) - 0.35));

const AL = 180;
const AH = 216;
const CIERGES = [[AL / 2 - 37, 12], [AL / 2 + 35, 14]];
// soufflee : 0 ou 1, la bougie que l'on vient d'éteindre (sa lumière s'en va avec)
const alcove = (soufflee = null) => (f) => {
  const cx = AL / 2;
  const s = AH - 138; // sommet de l'arc
  rect(0, 0, AL, AH, 'pierre', (x, y) => brique(x, y, AH) + 0.4);
  const R = 50;
  const dans = (x, y) => {
    const d = Math.abs(x - cx);
    return d <= R && (y > s + 60 || Math.hypot(d + 22, (y - s - 60) * 1.02) <= R + 22) && y > s + 4;
  };
  for (let y = s; y < AH; y++) for (let x = cx - R; x <= cx + R; x++) if (dans(x, y)) px(x, y, 'encre');
  for (let j = 0, y = s + 7; y < AH; y += 11, j++)
    for (let x = cx - 59 + (j % 2) * 5; x < cx + 50; x += 11)
      if (dans(x + 1, y + 1) && dans(x + 9, y + 1)) crane(x, y, 2.1, 'pierre');
  const bord = (x, y) => dans(x, y) && (!dans(x - 5, y) || !dans(x + 5, y) || !dans(x, y - 5));
  forme(cx - R, s, cx + R, AH, bord, 'mousse', (x, y) =>
    (y > s + 60 ? (AH - y) % 12 === 0 : Math.floor(Math.atan2(y - s - 60, x - cx) * 11) !== Math.floor(Math.atan2(y - s - 60, x + 1 - cx) * 11))
      ? 1 : 3.1 + grain(x, y) * 0.6);
  crane(cx - 5, s - 2, 4);
  CIERGES.forEach(([x, h], k) => {
    rect(x - 5, AH - 63, 13, 4, 'encre');
    rect(x - 4, AH - 62, 11, 2, 'mousse', 4);
    cierge(x, AH - 64, h, f + k, k === soufflee);
  });
};
const feuxAlcove = (soufflee) => (f) =>
  [[AL / 2 - 35, AH - 64, 50 + (f % 2) * 3, 1.7], [AL / 2 + 36, AH - 66, 50 + ((f + 1) % 2) * 3, 1.7], [AL / 2 + 37, AH - 20, 55, 1.1]]
    .map((feu, k) => (k === soufflee ? [feu[0], feu[1], 26, 0.5] : feu));
image('decor/alcove', AL, AH, alcove(), { images: 3, ombre: 0.75, lumieres: feuxAlcove(null) });
// La même, une bougie soufflée : on montre l'une ou l'autre le temps qu'elle se rallume
for (const k of [0, 1]) image(`decor/anime/alcove-${['gauche', 'droite'][k]}`, AL, AH, alcove(k), { images: 3, ombre: 0.75, lumieres: feuxAlcove(k) });

// Le crâne au sommet de l'alcôve claque des dents. Hors de portée des bougies :
// il suffit de le redessiner au même endroit (même trame : x et y calés sur 4).
const MACHOIRE = 2;
image('decor/anime/crane', 12, 14, (f) => {
  const ouvert = [0, MACHOIRE, 1][f];
  crane(1, 0, 4);
  if (!ouvert) return;
  rect(1, 9, 10, 2 + ouvert, null);
  rect(3, 9, 6, ouvert + 1, 'encre');
  sprite(CRANE.slice(9), 1, 9 + ouvert, { o: ['os', 3], O: ['os', 4], s: ['os', 2.4], '#': ['encre', 0] });
}, { images: 3, lumieres: () => [], ombre: 0.75 });

// Fumée d'une bougie soufflée
image('decor/anime/fumee', 8, 14, (f) => {
  for (let k = 0; k < 4; k++) {
    const y = 12 - k * 3 - f;
    const x = 3 + Math.round(Math.sin((k + f) * 1.7) * 1.5);
    if (y > 0 && k <= f + 1) rect(x, y, 2 - (k & 1), 2, 'pierre', 5 - k * 0.5);
  }
}, { images: 4 });

function steleHaut(ailes = 0) {
  rect(0, 0, 90, 320, 'encre');
  rect(9, 12, 72, 308, 'pierre', (x, y) => 2.75 - y * 0.0015 + (grain(x >> 2, y) > 0.82 ? -0.7 : 0) + (grain(x, y) > 0.97 ? 0.8 : 0));
  for (const x of [0, 82]) {
    rect(x, 14, 8, 306, 'mousse', (i, j) => {
      const k = (j + i * 1.2 * (x ? -1 : 1) + 80) % 10;
      return k < 2 ? 0.4 : 4.1 - Math.abs(i - 3) * 0.5 - (k > 8 ? 0.8 : 0);
    });
    rect(x - 2, 9, 12, 5, 'encre');
    rect(x ? x - 1 : 0, 10, 9, 3, 'mousse', 4.4);
  }
  // ailes : 0 au repos, 1 et 2 de plus en plus relevées (le bout monte, la base reste)
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const lever = ailes * (4 - k) * 0.9;
      poly([[45 + s * 5, 4 + k * 2], [45 + s * (36 - k * 6), 2 + k * 3 - lever], [45 + s * (33 - k * 6), 6 + k * 3 - lever], [45 + s * 5, 9 + k * 2]], 'os', 3.9 - k * 0.5);
    }
  crane(40, 1, 4.4);
}
image('decor/stele', 90, 320, () => steleHaut(0));
// Le haut de la stèle, ailes battantes : posé par-dessus le temps d'un frisson
image('decor/anime/stele-ailes', 90, 28, (f) => steleHaut(f + 1), { images: 2 });

image('decor/table', 96, 80, () => {
  rect(0, 0, 96, 1, 'encre');
  rect(0, 1, 96, 4, 'mousse', (x) => 3.8 - (grain(x >> 3, 1) > 0.7 ? 0.8 : 0));
  rect(0, 5, 96, 1, 'encre');
  rect(0, 6, 96, 74, 'bois', (x, y) => (y % 10 === 9 ? 0.2 : 2.1 - y * 0.008 + grain(x >> 4, Math.floor(y / 10)) * 0.5 - (grain(x >> 2, y) > 0.85 ? 0.6 : 0)));
});

const arche = (x, y, w, h, r, dy) => (i, j) => i >= x && i < x + w && j >= y && j < y + h && !(j < y + 4 && Math.hypot(i - x - (w - 1) / 2, j - y - dy) > r);
for (const actif of [false, true])
  image(`decor/niche${actif ? '-active' : ''}`, 20, 19, () => {
    const m = actif ? 'ocre' : 'mousse';
    forme(0, 0, 19, 17, arche(1, 1, 18, 17, 9.6, 8), m, actif ? 4 : 3.3);
    forme(3, 3, 16, 17, arche(3, 3, 14, 15, 7.6, 7), actif ? 'ocre' : 'encre', (x, y) => 0.4 + (y - 3) * 0.12, false);
    rect(0, 17, 20, 2, m, (x, y) => (actif ? 5 : 4.2) - y);
  });

// Tombes : une largeur par usage, car des pixels ne s'étirent pas
function tombe(nom, w, h, gravures) {
  image(`decor/${nom}`, w, h, () => {
    const cx = (w - 1) / 2;
    const r = w / 2 - 2;
    const arc = Math.round(w * 0.28);
    const dans = (x, y) => Math.abs(x - cx) <= r && y >= 1 && (y > arc || ((x - cx) / r) ** 2 + ((y - arc) / (arc - 1)) ** 2 <= 1);
    forme(0, 0, w, h, dans, 'os', (x, y) => 4.1 - ((x - cx) / r) * 0.25 - (grain(x >> 2, y) > 0.94 ? 0.8 : 0) - (dans(x - 3, y) && dans(x + 3, y) && dans(x, y - 3) ? 0 : 0.9));
    const c = Math.floor(cx);
    rect(c - 5, gravures - 1, 12, 13, 'encre');
    crane(c - 4, gravures, 4);
    os(c - 25, gravures + 3, c - 12, gravures + 8, 3.4);
    os(c + 27, gravures + 3, c + 14, gravures + 8, 3.4);
    for (let x = 0; x < w; x += 2) ligne(x, h, x + (grain(x, 3) - 0.5) * 5, h - 2 - grain(x, 9) * 8, 'encre');
  });
}
tombe('tombe', 92, 98, 9);
tombe('tombe-haute', 142, 156, 15);
tombe('tombe-etroite', 84, 122, 13);

function branche(x, y, a, n, e) {
  if (n < 3) return;
  const u = x + Math.cos(a) * n;
  const v = y + Math.sin(a) * n;
  ligne(x, y, u, v, 'encre', 0, e);
  const k = grain(x, y);
  branche(u, v, a - 0.35 - k * 0.3, n * 0.74, Math.max(1, e - 1));
  branche(u, v, a + 0.3 + k * 0.4, n * 0.7, Math.max(1, e - 1));
  if (k > 0.5) branche(u, v, a + 0.02, n * 0.55, 1);
}
image('decor/cimetiere', 640, 320, () => {
  const cx = 320;
  const cy = 206; // centre de la lune
  rect(0, 0, 640, 320, 'drap', (x, y) => Math.max(0.5, 3.2 - Math.hypot(x - cx, (y - cy) * 1.1) * 0.016));
  for (let y = 0; y < 270; y++)
    for (let x = 0; x < 640; x++) if (grain(x, y) > 0.9968 && Math.hypot(x - cx, y - cy) > 70) px(x, y, 'os', grain(y, x) > 0.5 ? 4 : 2);
  const crateres = [[24, 24, 9], [-28, -18, 6], [10, -38, 5], [-19, 30, 7], [-38, 8, 4]];
  for (let y = -58; y <= 58; y++)
    for (let x = -58; x <= 58; x++) {
      const d = Math.hypot(x, y);
      if (d <= 58.3) px(cx + x, cy + y, 'ocre', d > 56.5 ? 4.6 : 3.9 - (x * 0.5 + y * 0.7) * 0.022 - (crateres.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) ? 0.9 : 0));
    }
  const sol = (x) => 266 + Math.sin(x * 0.025) * 6 + Math.sin(x * 0.07) * 2;
  for (let x = 0; x < 640; x++)
    for (let y = Math.floor(sol(x)); y < 320; y++) px(x, y, 'mousse', 2.9 - (y - sol(x)) * 0.04 - Math.abs(x - cx) * 0.003 - (grain(x >> 1, y) > 0.85 ? 0.9 : 0));
  for (const [x, t] of [[40, 0], [88, 1], [140, 1], [176, 0], [252, 0], [386, 1], [463, 0], [508, 1], [560, 0], [606, 1]]) {
    const y = Math.round(sol(x)) + 4;
    if (t) {
      rect(x - 1, y - 11, 5, 18, 'encre');
      rect(x - 5, y - 7, 13, 5, 'encre');
      rect(x, y - 10, 3, 16, 'pierre', 4.2);
      rect(x - 4, y - 6, 11, 3, 'pierre', 3.9);
    } else forme(x - 7, y - 11, x + 7, y + 8, (i, j) => j <= y + 8 && Math.abs(i - x) <= 7 && (j > y - 4 || Math.hypot(i - x, j - y + 4) <= 7), 'pierre', (i) => 4.2 - (i - x) * 0.05);
  }
  branche(166, 290, -1.35, 38, 6);
  branche(472, 290, -1.8, 40, 6);
  branche(30, 292, -1.5, 34, 5);
  branche(600, 292, -1.6, 34, 5);
  for (let x = 0; x < 640; x += 2) ligne(x, 320, x + (grain(x, 3) - 0.5) * 5, 317 - grain(x, 9) * 10, 'encre');
});

// ---------- Objets ----------
const POINTS = { 1: [[5, 5]], 2: [[2, 2], [8, 8]], 3: [[2, 2], [5, 5], [8, 8]], 4: [[2, 2], [8, 2], [2, 8], [8, 8]], 5: [[2, 2], [8, 2], [5, 5], [2, 8], [8, 8]], 6: [[2, 2], [8, 2], [2, 5], [8, 5], [2, 8], [8, 8]] };
for (const [nom, m] of [['de', 'os'], ['de-double', 'ocre'], ['de-triple', 'mousse']])
  image(`objets/${nom}`, 14, 15, () => {
    rect(1, 0, 12, 15, 'encre');
    rect(0, 1, 14, 13, 'encre');
    rect(1, 1, 12, 11, m, (i, j) => (j === 0 || i === 0 ? 5 : j > 9 || i > 10 ? 3 : 4));
    rect(1, 12, 12, 2, m, 2);
    for (const [x, y] of [[1, 1], [12, 1], [1, 13], [12, 13]]) px(x, y, 'encre');
  });
// Le dé qui roule, vu sur la pointe : une vue par face
image('objets/de-biais', 19, 19, (f) => {
  forme(0, 0, 18, 18, (x, y) => Math.abs(x - 9) + Math.abs(y - 9) <= 8, 'os', (x, y) => (x + y < 15 ? 5 : x + y > 23 ? 2.4 : 4));
  for (const [i, j] of POINTS[f + 1]) {
    const a = ((i - 5) / 3) * 2.4;
    const b = ((j - 5) / 3) * 2.4;
    rect(9 + Math.round((a - b) * 0.8), 9 + Math.round((a + b) * 0.8), 2, 2, 'encre');
  }
}, { images: 6 });
// Un dé qui se brise
image('objets/eclats', 32, 32, (f) => {
  for (let k = 0; k < 22; k++) {
    const a = (k * 2.4) % (Math.PI * 2);
    const v = 0.8 + ((k * 7) % 22) / 10;
    const x = 15 + Math.cos(a) * v * (f + 1);
    const y = 15 + Math.sin(a) * v * (f + 1) * 0.8 + f * f * 0.45;
    const t = f < 2 ? 4 : f < 4 ? 2 : 1;
    if (t > 1) rect(x - 1, y - 1, t + 2 - (t > 2 ? 1 : 0), t + 1, 'encre');
    rect(x, y, t - (t > 2 ? 1 : 0), t - 1 || 1, k % 5 === 0 ? 'ocre' : 'os', 5 - f * 0.5);
  }
}, { images: 6 });

const dessineOs = (m, l) => () => os(3, 5, 15, 5, l, m);
image('objets/os', 19, 11, dessineOs('ocre', 4));

image('objets/cercueil', 64, 28, () => {
  const p = [[2, 10], [14, 2], [61, 5], [61, 23], [14, 26], [2, 18]];
  poly(p, 'bois', (x, y) => 4.1 - y * 0.05 - ((x * 2 + y) % 9 === 0 ? 1 : 0));
  poly(p.map(([x, y]) => [31.5 + (x - 31.5) * 0.89, 14 + (y - 14) * 0.74]), 'encre', 0);
  for (const [x, y] of [[15, 4], [59, 7], [59, 21], [15, 24]]) px(x, y, 'ocre', 4);
});

// Trois bougies de plus en plus courtes, trois vues chacune
[22, 13, 5].forEach((h, n) =>
  image(`objets/bougie-${n}`, 26, 36, (f) => {
    ell(12.5, 31, 11, 3, 'mousse', 3.4, 1);
    ell(12.5, 30, 8, 1, 'mousse', 1.5, 0, false);
    rect(9, 30 - h, 8, h + 1, 'encre');
    rect(10, 31 - h, 6, h - 1, 'os', (i, j) => 4.6 - i * 0.45 - j * 0.04);
    if (h > 8) {
      rect(16, 33 - h, 2, 5, 'os', 3);
      rect(8, 32 - h, 2, 8, 'os', 4.4);
    }
    flamme(11, 25 - h, f);
    rect(12, 30 - h, 1, 1, 'encre');
  }, { images: 3 }));

image('objets/tiroir', 92, 58, () => {
  poly([[7, 1], [84, 1], [90, 36], [1, 36]], 'bois', 3.4);
  poly([[11, 3], [80, 3], [85, 36], [6, 36]], 'encre', 0);
  for (let j = 6; j < 34; j += 5) for (let i = 14; i < 76; i += 17) if (grain(i, j) > 0.4) rect(i + grain(j, i) * 8, j, 7, 1, 'bois', 1);
  rect(0, 35, 92, 23, 'encre');
  rect(1, 36, 90, 21, 'bois', (x, y) => (y % 7 === 6 ? 1.6 : 3.8 - y * 0.03 - (grain(x >> 2, y) > 0.8 ? 0.8 : 0)));
  os(37, 46, 54, 46, 4.4);
});

const clou = (x, y) => {
  rect(x, y, 2, 2, 'encre');
  px(x, y, 'ocre', 5);
};
const plaque = (fendue) => () => {
  rect(1, 0, 58, 28, 'encre');
  rect(0, 1, 60, 26, 'encre');
  rect(1, 1, 58, 26, 'ocre', (x, y) => (y < 1 || x < 1 ? 4.6 : y > 23 || x > 56 ? 2.2 : 3.02 - (grain(x >> 2, y) > 0.93 ? 0.7 : 0)));
  for (const [x, y] of [[3, 3], [55, 3], [3, 23], [55, 23]]) clou(x, y);
  if (!fendue) return;
  // Une fêlure d'un bord à l'autre, et un éclat qui manque
  const fel = [[38, 0], [36, 5], [39, 9], [35, 14], [37, 19], [34, 23], [36, 27]];
  for (let i = 1; i < fel.length; i++) ligne(...fel[i - 1], ...fel[i], 'encre', 0);
  for (let i = 1; i < fel.length; i++) ligne(fel[i - 1][0] + 1, fel[i - 1][1], fel[i][0] + 1, fel[i][1], 'ocre', 4.6);
  poly([[52, 27], [59, 19], [59, 28]], null, 0, false);
  ligne(52, 27, 59, 20, 'encre', 0);
};
image('objets/plaque', 60, 28, plaque(false));
image('objets/plaque-fendue', 60, 28, plaque(true));

// Ce que les morts laissent derrière eux : on y lit des lettres, de près
image('objets/flaque', 48, 22, () => {
  const dans = (x, y) => ((x - 23.5) / 22) ** 2 + ((y - 11) / 9) ** 2 + Math.sin(x * 0.7) * 0.06 <= 1;
  forme(1, 1, 46, 20, dans, 'drap', (x, y) => 2.6 + (y < 9 ? 0.6 : 0) - ((x - 23.5) / 22) ** 2);
  forme(6, 4, 40, 17, (x, y) => ((x - 23) / 15) ** 2 + ((y - 10) / 5) ** 2 <= 1, 'drap', (x, y) => 3.3 - (y - 10) * 0.12, false);
  for (const [x, y, w] of [[12, 6, 7], [28, 5, 5], [33, 14, 6]]) rect(x, y, w, 1, 'drap', 5);
  for (const [x, y] of [[9, 12], [22, 9], [36, 8]]) px(x, y, 'mousse', 5);
});
image('objets/cartes-blanches', 44, 34, () => {
  [[-10, 4], [0, 1], [10, 4]].forEach(([dx, dy], k) => {
    const x0 = 13 + dx;
    poly([[x0, dy + 2], [x0 + 17, dy], [x0 + 19, dy + 27], [x0 + 2, dy + 29]], 'os', (x, y) => 4.4 - k * 0.3 - (y > dy + 24 ? 0.8 : 0));
  });
  rect(26, 12, 4, 1, 'os', 2.4);
  rect(25, 16, 6, 1, 'os', 2.4);
});
image('objets/page', 62, 48, () => {
  const bas = (x) => 43 + [0, 1, 2, 3, 2, 1][x % 6];
  forme(0, 0, 61, 47, (x, y) => x > 0 && x < 61 && y > 0 && y < bas(x), 'os', (x, y) => 4 - (x > 57 ? 1 : 0) - (grain(x >> 2, y) > 0.96 ? 0.7 : 0));
});
image('objets/piece', 60, 60, () => {
  ell(29.5, 29.5, 28, 28, 'ocre', 3.2, 1.2);
  for (let k = 0; k < 40; k++) px(29.5 + Math.cos((k / 40) * 6.283) * 26, 29.5 + Math.sin((k / 40) * 6.283) * 26, 'ocre', 1);
  ell(29.5, 29.5, 22, 22, 'ocre', 3.6, -0.9);
  poly([[21, 13], [38, 13], [40, 25], [19, 25]], 'encre', 0, false);
  ell(29.5, 26, 16, 2.5, 'encre', 0, 0, false);
  poly([[29.5, 36], [38, 33], [45, 45], [29.5, 41], [14, 45], [21, 33]], 'encre', 0, false);
});
// Ce qui recouvre la tombe avant la fin du prologue
image('decor/poussiere', 32, 32, () => rect(0, 0, 32, 32, 'os', (x, y) => 2.7 + grain(x >> 1, y >> 1) * 0.7 + (grain(y, x) > 0.95 ? 1 : 0)));
image('objets/oeil', 24, 24, () => {
  ell(11.5, 11.5, 10.5, 10.5, 'os', 4.2, 1.2);
  ell(11.5, 11.5, 7, 7, 'mousse', 3.6, 1);
  ell(11.5, 11.5, 5.2, 5.2, 'encre', 0, 0, false);
  for (const [x, y] of [[3, 8], [4, 15], [19, 7]]) ligne(x, y, x + 2, y + 1, 'rouille', 3);
});

// ---------- Menus ----------
const osVertical = (x, y0, y1) => {
  rect(x - 2, y0, 5, y1 - y0 + 1, 'encre');
  rect(x - 1, y0 - 1, 3, y1 - y0 + 3, 'os', (i) => 4.6 - (i > 1 ? 1 : 0));
};
function logo() {
  ell(19, 15, 15, 14, 'os', 4.1, 1.2);
  poly([[10, 25], [29, 25], [27, 35], [12, 35]], 'os', 4);
  rect(11, 22, 17, 5, 'os', 4);
  for (const x of [13, 25]) {
    ell(x, 17, 5, 5, 'encre', 0, 0, false);
    rect(x - 1, 16, 3, 3, 'ocre', 4, 1);
  }
  poly([[19, 22], [22, 27], [16, 27]], 'encre', 0, false);
  for (let i = 13; i < 28; i += 3) rect(i, 30, 1, 5, 'encre');
  // Les lettres : os couchés [x0, y, x1] puis montants [x, y0, y1]
  const S = [[[0, 0, 11], [0, 13, 11], [0, 26, 11]], [[0, 3, 10], [11, 16, 23]]];
  const E_ = [[[0, 0, 11], [0, 13, 8], [0, 26, 11]], [[0, 3, 10], [0, 16, 23]]];
  const L_ = [[[2, 26, 11]], []];
  [S, S, E_, L_, E_].forEach(([couches, montants], i) => {
    const x = 44 + i * 22;
    for (const [a, y, b] of couches) os(x + a, 5 + y, x + b, 5 + y, 4.6);
    if (couches.length === 1) {
      // L'os couché du L perd sa bosse du haut, qui dépasserait dans l'angle
      rect(x - 1, 26, 8, 3, null);
      rect(x + 2, 29, 5, 1, 'encre');
      rect(x + 2, 30, 4, 1, 'os', 4.6);
      os(x, 3, x, 33, 4.6);
    }
    for (const [a, b, c] of montants) osVertical(x + a, 5 + b, 5 + c);
  });
  const t = 44 + 5 * 22;
  os(t + 6, 8, t + 6, 33, 4.6);
  os(t, 5, t + 12, 5, 4.6);
  osVertical(t + 6, 8, 12);
}
image('menu/logo', 172, 37, logo);
image('menu/logo-readme', 172, 37, logo, { zoom: 5 }); // GitHub lisse les images qu'il agrandit

image('menu/placard', 48, 48, () => {
  rect(0, 0, 48, 48, 'encre');
  rect(1, 1, 46, 46, 'os', 4);
  for (const [v, c] of [[false, 7], [true, 7], [false, 40], [true, 40]]) {
    v ? (rect(c - 2, 8, 5, 32, 'encre'), rect(c - 1, 8, 3, 32, 'os', (i) => 3.6 - i * 0.6)) : (rect(8, c - 2, 32, 5, 'encre'), rect(8, c - 1, 32, 3, 'os', (i, j) => 3.6 - j * 0.6));
  }
  for (const x of [2, 35]) for (const y of [2, 35]) {
    rect(x, y, 11, 12, 'encre');
    crane(x + (x < 9 ? 1 : 0), y + (y < 9 ? 1 : 0), 4.4);
  }
});
// Cadre des dialogues et des boutons, découpé en neuf
image('menu/cadre', 12, 12, () => {
  rect(1, 0, 10, 12, 'encre');
  rect(0, 1, 12, 10, 'encre');
  rect(1, 1, 10, 10, 'os', (x, y) => (x === 0 || y === 0 ? 5 : x === 9 || y === 9 ? 2.6 : 4));
  for (const x of [1, 10]) for (const y of [1, 10]) px(x, y, 'encre');
});

function cloche(m) {
  ell(11.5, 20, 3, 2, 'os', 3);
  forme(2, 2, 21, 18, (x, y) => {
    const d = Math.abs(x - 11.5);
    return y >= 3 && y <= 18 && (y < 8 ? Math.hypot(d, y - 8.5) <= 5.6 : y < 14 ? d <= 5.6 + (y - 8) * 0.25 : d <= 4 + (y - 10) * 0.75);
  }, m, (x) => 4.4 - (x - 5) * 0.14);
  rect(10, 1, 4, 2, 'encre');
}
image('menu/cloche', 24, 24, () => {
  cloche('ocre');
  for (const [x, s] of [[2, 1], [21, -1]]) {
    rect(x, 6, 1, 5, 'os', 4);
    px(x + s, 5, 'os', 4);
    px(x + s, 11, 'os', 4);
  }
});
image('menu/cloche-muette', 24, 24, () => {
  cloche('mousse');
  for (const [e, m, l] of [[5, 'encre', 0], [3, 'os', 4.4]]) ligne(18 - (e >> 1), 4, 5 - (e >> 1), 19, m, l, e);
  for (const [x, y] of [[17, 3], [20, 5], [3, 18], [6, 20]]) {
    rect(x - 2, y - 2, 5, 5, 'encre');
    rect(x - 1, y - 1, 3, 3, 'os', 4.4);
  }
});
image('menu/bouton-menu', 24, 24, () => {
  rect(2, 1, 20, 22, 'encre');
  rect(1, 2, 22, 20, 'encre');
  rect(2, 2, 20, 18, 'os', (x, y) => (x === 0 || y === 0 ? 5 : 4));
  rect(2, 20, 20, 2, 'os', 2);
  for (const y of [6, 10, 14]) rect(6, y, 12, 2, 'encre');
});

// ---------- Trophées : 64 × 68, posés dans une niche ----------
image('trophees/niche', 64, 68, () => {
  forme(0, 0, 63, 66, arche(1, 1, 62, 64, 99, 0), 'mousse', (x, y) => ((x < 5 || x > 58) && y % 9 === 0 ? 1 : 3.2 + grain(x, y) * 0.5));
  rect(5, 5, 54, 60, 'encre');
  rect(5, 5, 54, 60, 'ocre', (x, y) => 1.5 - Math.hypot(x - 27, y - 32) * 0.05);
  rect(0, 62, 64, 6, 'encre');
  rect(1, 63, 62, 4, 'mousse', (x, y) => 4.6 - y * 0.6);
});
// Le manteau du Sacristain, son chapeau, et personne dedans
image('trophees/coat', 64, 68, () => {
  poly([[12, 62], [17, 33], [26, 25], [37, 25], [46, 33], [51, 62]], 'drap', (x, y) => 3.6 - Math.abs(x - 28) * 0.03 - (Math.floor((x - 31) * (1 - (62 - y) * 0.008)) % 5 === 0 ? 1.2 : 0));
  poly([[22, 24], [41, 24], [39, 40], [31.5, 50], [24, 40]], 'encre', 0);
  for (const s of [-1, 1])
    poly([[31.5 + s * 9, 23], [31.5 + s * 15, 29], [31.5 + s * 15, 41], [31.5 + s * 5, 55], [31.5 + s, 49], [31.5 + s * 7, 39]], 'mousse', (x, y) => 4 - (s > 0 ? 0.6 : 0) - ((x * s + y) % 5 === 0 ? 1 : 0));
  for (const y of [54, 59]) rect(31, y, 2, 2, 'ocre', 4);
  poly([[21, 20], [23, 8], [41, 8], [43, 20]], 'drap', (x) => 3.6 - (x - 22) * 0.05);
  rect(22, 16, 21, 3, 'os', (x) => 4 - x * 0.06);
  ell(31.5, 21, 20, 3, 'drap', 3.4, 2);
});
// La bougie, tout juste soufflée
image('trophees/candle', 64, 68, () => {
  ell(31.5, 57, 21, 4.5, 'mousse', 3.6, 1.2);
  ell(31.5, 55, 14, 2, 'mousse', 1.5, 0, false);
  ell(53, 54, 4, 4, 'mousse', 3.6, 1);
  ell(53, 54, 1.6, 1.6, 'encre', 0, 0, false);
  rect(24, 29, 16, 27, 'encre');
  rect(25, 30, 14, 25, 'os', (x, y) => 4.8 - x * 0.2 - y * 0.02);
  rect(22, 31, 4, 11, 'encre');
  rect(23, 32, 3, 9, 'os', 4.6);
  rect(38, 33, 4, 16, 'encre');
  rect(38, 34, 3, 14, 'os', 3);
  rect(31, 25, 2, 5, 'encre');
  px(32, 25, 'rouille', 4);
  for (let j = 0; j < 19; j++) rect(31.5 + Math.sin(j * 0.45) * (1 + j * 0.2), 23 - j, j < 10 ? 2 : 1, 1, 'pierre', 5 - j * 0.06);
});
// Le registre ouvert : tous les noms y sont, l'un d'eux brille
image('trophees/name', 64, 68, () => {
  poly([[8, 33], [31, 37], [55, 33], [57, 59], [32, 62], [6, 59]], 'rouille', 2.6);
  for (const s of [-1, 1]) {
    poly([[31.5, 35], [31.5 + s * 11, 29], [31.5 + s * 21, 31], [31.5 + s * 23, 55], [31.5 + s * 11, 54], [31.5, 59]], 'os', (x) => 4.4 - (s > 0 ? 0 : 0.3) - (Math.abs(x - 31.5) < 3 ? 1.2 : 0));
    for (let k = 0; k < 5; k++) {
      const or = s > 0 && k === 2;
      rect(s > 0 ? 36 : 14, 36 + k * 4, or ? 14 : 10 + Math.floor(grain(k, s) * 4), or ? 2 : 1, or ? 'ocre' : 'os', or ? 3 : 1.6);
    }
  }
  // La plume
  ligne(40, 43, 51, 12, 'encre', 0, 4);
  poly([[44, 31], [46, 16], [54, 6], [56, 14], [50, 28]], 'mousse', (x, y) => 4.6 - ((x + y) % 4 === 0 ? 1.2 : 0));
  ligne(41, 43, 52, 12, 'os', 4.6);
});
// Le crâne de l'alcôve, en grand, qu'un doigt d'os vient piquer : il en claque des dents
image('trophees/curious', 64, 68, () => {
  const z = 3;
  const cle = { o: ['os', 3.4], O: ['os', 4.3], s: ['os', 2.6], '#': ['encre', 0] };
  const gros = (lignes, x, y) => lignes.forEach((r, j) => [...r].forEach((c, i) => cle[c] && rect(x + i * z, y + j * z, z, z, ...cle[c])));
  gros(CRANE.slice(0, 9), 10, 15);
  rect(16, 42, 18, 4, 'encre');
  gros(CRANE.slice(9), 10, 46);
  // Le doigt, trois phalanges, venu de la droite
  for (const [x0, x1, y] of [[56, 49, 37], [48, 43, 35], [42, 39, 33]]) {
    rect(x1 - 1, y - 2, x0 - x1 + 3, 5, 'encre');
    rect(x1, y - 1, x0 - x1 + 1, 3, 'os', (i, j) => 4.6 - j * 0.6);
  }
  for (const [x, y] of [[36, 25], [38, 21], [41, 23]]) px(x, y, 'ocre', 5, 1);
});
