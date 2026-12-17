// Générateur des illustrations « gravure sur bois » (dossier art/).
// Usage : node tools/art.mjs   — inutile pour jouer, seulement pour modifier les dessins.
import { writeFileSync, mkdirSync } from 'node:fs';

// Rangement des dessins : un nouveau dessin doit être ajouté ici
const FOLDERS = {
  personnages: ['borgne', 'diseuse', 'mousse', 'sacristain', 'fossoyeur', 'fossoyeur-1', 'fossoyeur-2', 'fossoyeur-3'],
  decor: ['cimetiere', 'ossuaire', 'stele', 'table', 'tombe', 'niche', 'niche-active'],
  objets: ['de', 'de-double', 'de-triple', 'os', 'cercueil', 'bougie-0', 'bougie-1', 'bougie-2', 'tiroir', 'plaque', 'page', 'piece', 'oeil'],
  menu: ['logo', 'placard', 'cloche', 'cloche-muette'],
};
function folderOf(name) {
  const folder = Object.keys(FOLDERS).find((f) => FOLDERS[f].includes(name));
  if (!folder) throw new Error(`Dossier inconnu pour « ${name} » : l'ajouter dans FOLDERS`);
  return folder;
}

export const C = {
  ink: '#111a24',
  night: '#1f3140',
  slate: '#30495a',
  moss: '#4c8073',
  mossLight: '#7fae98',
  bone: '#ecdfbf',
  boneDim: '#bfae88',
  ochre: '#dd9733',
  rust: '#b9502f',
};

// ---------- Outils de gravure ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const r = (a, b) => a + rnd() * (b - a);
const n = (v) => Math.round(v * 10) / 10;

// Un coup de gouge : trait effilé aux deux bouts, éventuellement courbé.
function gouge(x1, y1, x2, y2, w = 4, bend = 0) {
  const L = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / L;
  const ny = (x2 - x1) / L;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const q = (o) => `${n(mx + nx * (bend + o))} ${n(my + ny * (bend + o))}`;
  return `M${n(x1)} ${n(y1)}Q${q(w)} ${n(x2)} ${n(y2)}Q${q(-w)} ${n(x1)} ${n(y1)}Z`;
}

// Champ de hachures dans un rectangle, à découper avec clip().
function hatch(x, y, w, h, { angle = 0, step = 12, len = 60, width = 3, gap = 14, bend = 0 } = {}) {
  const a = (angle * Math.PI) / 180;
  const R = Math.hypot(w, h) / 2;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const at = (u, v) => [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)];
  let d = '';
  for (let v = -R; v < R; v += step) {
    for (let u = -R - r(0, len); u < R; ) {
      const l = len * r(0.6, 1.3);
      const j = r(-1.5, 1.5);
      const [x1, y1] = at(u, v + j);
      const [x2, y2] = at(u + l, v + j);
      if (Math.max(x1, x2) > x && Math.min(x1, x2) < x + w && Math.max(y1, y2) > y && Math.min(y1, y2) < y + h)
        d += gouge(x1, y1, x2, y2, width * r(0.6, 1.2), bend);
      u += l + gap * r(0.5, 1.5);
    }
  }
  return d;
}

// Rayons autour d'un point (bougie, lanterne, soleil noir…)
function rays(cx, cy, r1, r2, count, w, from = 0, to = 360) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = ((from + ((to - from) * i) / count) * Math.PI) / 180;
    const s = r1 * r(0.95, 1.15);
    const e = r2 * (i % 2 ? r(0.6, 0.75) : r(0.9, 1.1));
    d += gouge(cx + Math.cos(a) * s, cy + Math.sin(a) * s, cx + Math.cos(a) * e, cy + Math.sin(a) * e, w);
  }
  return d;
}

let uid = 0;
const p = (d, fill, sw = 0, stroke = C.ink) =>
  `<path d="${d}" fill="${fill}"${sw ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"` : ''}/>`;
const line = (d, stroke, sw) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
// Forme encrée avec des hachures à l'intérieur
function shape(d, fill, sw, marks = '', markFill = C.ink) {
  if (!marks) return p(d, fill, sw);
  const id = `c${uid++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>${p(d, fill, sw)}<g clip-path="url(#${id})">${p(marks, markFill)}</g>`;
}
const at = (x, y, s, content, rot = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${s})">${content}</g>`;
const ellipse = (cx, cy, rx, ry) => `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;

function svg(name, w, h, body, { rough = 3, stretch = false, bg = null } = {}) {
  // Le filtre tremble légèrement les contours, comme une planche taillée à la main
  const f = rough
    ? `<filter id="r" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${rough}" xChannelSelector="R" yChannelSelector="G"/></filter>`
    : '';
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${stretch ? ' preserveAspectRatio="none"' : ''}>${f}${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}<g${rough ? ' filter="url(#r)"' : ''}>${body}</g></svg>`;
  writeFileSync(new URL(`../art/${folderOf(name)}/${name}.svg`, import.meta.url), out);
  console.log(name.padEnd(14), `${(out.length / 1024).toFixed(1)} Ko`);
}

// ---------- Motifs ----------
function bone(x1, y1, x2, y2, t = 14, fill = C.bone, sw = 8) {
  const L = Math.hypot(x2 - x1, y2 - y1);
  const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const k = t * 0.62;
  const shaft = `M0 ${n(-t / 2)}Q${n(L / 2)} ${n(-t * 0.26)} ${n(L)} ${n(-t / 2)}L${n(L)} ${n(t / 2)}Q${n(L / 2)} ${n(t * 0.26)} 0 ${n(t / 2)}Z`;
  const knobs = [[-k * 0.3, -k * 0.8], [-k * 0.3, k * 0.8], [L + k * 0.3, -k * 0.8], [L + k * 0.3, k * 0.8]]
    .map(([x, y]) => ellipse(n(x), n(y), n(k), n(k))).join('');
  const marks = gouge(L * 0.2, t * 0.2, L * 0.72, t * 0.16, t * 0.16) + gouge(L * 0.8, -t * 0.1, L * 0.95, -t * 0.15, t * 0.12);
  return `<g transform="translate(${n(x1)} ${n(y1)}) rotate(${n(a)})">${sw ? p(shaft + knobs, C.ink, sw) : ''}${p(shaft + knobs, fill)}${p(marks, C.ink)}</g>`;
}

// Crâne de 100 de large environ, centré en 0,0
function skull({ fill = C.bone, sw = 5, patch = false, eyes = C.ink, teeth = true } = {}) {
  const head = 'M-48 -12C-52 -66 52 -66 48 -12C48 8 40 12 35 22L32 42Q0 54 -32 42L-35 22C-40 12 -48 8 -48 -12Z';
  let marks = '';
  for (let i = 0; i < 7; i++) marks += gouge(45 - i * 2.2, -30 + i * 8, 24 - i, -36 + i * 9, 2.6, -3);
  for (let i = 0; i < 4; i++) marks += gouge(-46, -20 + i * 8, -35, -24 + i * 8, 2);
  marks += gouge(-12, -54, -4, -38, 1.8, 3) + gouge(-4, -38, -10, -30, 1.4);
  let o = shape(head, fill, sw, marks);
  o += p('M-34 -6C-34 -22 -8 -20 -9 -4C-10 10 -33 10 -34 -6Z', C.ink);
  o += p('M34 -6C34 -22 8 -20 9 -4C10 10 33 10 34 -6Z', C.ink);
  if (eyes !== C.ink) o += p(ellipse(-20, -5, 4, 4) + (patch ? '' : ellipse(20, -5, 4, 4)), eyes);
  if (patch) o += line('M-46 -34L48 -2', C.ink, 5) + p('M3 -22L38 -14C40 8 14 18 4 2Z', C.ink);
  o += p('M0 4L-7 18L-1 16L1 16L7 18Z', C.ink);
  if (teeth) {
    let t = gouge(-29, 30, 29, 30, 4, 4);
    for (let x = -22; x <= 22; x += 8.8) t += gouge(x, 25, x, 43, 2.2);
    o += p(t, C.ink);
  }
  return o;
}

function candle(x, y, h, w = 22) {
  const wax = `M${x - w / 2} ${y}L${x - w / 2} ${y - h}Q${x} ${y - h - 7} ${x + w / 2} ${y - h}L${x + w / 2} ${y}Z`;
  const fl = y - h - 10;
  return (
    p(rays(x, fl - 14, 30, 88, 22, 4), C.ochre) +
    shape(wax, C.bone, 5, gouge(x + w * 0.3, y - h + 4, x + w * 0.28, y, 5) + gouge(x - w * 0.2, y - h, x - w * 0.2, y - h * 0.5, 3)) +
    line(`M${x} ${y - h - 2}L${x} ${fl}`, C.ink, 4) +
    p(`M${x} ${fl - 36}C${x + 20} ${fl - 12} ${x + 10} ${fl + 4} ${x} ${fl + 4}C${x - 10} ${fl + 4} ${x - 18} ${fl - 10} ${x} ${fl - 36}Z`, C.ochre, 4) +
    p(`M${x} ${fl - 18}C${x + 8} ${fl - 4} ${x + 4} ${fl} ${x} ${fl}C${x - 5} ${fl} ${x - 7} ${fl - 6} ${x} ${fl - 18}Z`, C.bone)
  );
}

function moth(wing = C.ochre) {
  const side = (m) =>
    `<g transform="scale(${m} 1)">` +
    shape('M4 0C30 -46 84 -52 96 -30C92 -2 60 14 40 12C58 24 54 48 36 50C20 46 8 24 4 8Z', wing, 5,
      [0, 1, 2, 3, 4, 5].map((i) => gouge(16 + i * 3, -4 - i * 2, 62 + i * 6, -40 + i * 9, 2.4)).join('') + gouge(16, 18, 38, 46, 3) + gouge(14, 24, 28, 46, 2)) +
    p(ellipse(64, -22, 9, 9), C.bone, 4) + p(ellipse(64, -22, 3, 3), C.ink) + '</g>';
  return side(1) + side(-1) + p('M0 -16C9 -10 8 34 0 46C-8 34 -9 -10 0 -16Z', C.bone, 4) + p([0, 1, 2, 3].map((i) => gouge(-6, 4 + i * 9, 6, 4 + i * 9, 2.4)).join(''), C.ink) + line('M-3 -14Q-12 -30 -24 -32M3 -14Q12 -30 24 -32', C.bone, 3);
}

// ---------- Décor de l'ossuaire ----------
function ossuary() {
  const W = 1600, H = 900;
  let defs = `<defs><g id="k">${skull({ fill: C.slate, sw: 4 })}</g><g id="b">${p(ellipse(-9, 0, 12, 11) + ellipse(9, 0, 12, 11), C.slate, 5)}${p(gouge(-14, 4, -4, 4, 3) + gouge(6, 4, 15, 4, 3), C.ink)}</g></defs>`;
  let o = `<rect width="${W}" height="${H}" fill="${C.ink}"/>`;
  // Rangées d'os longs (vus en bout) et frises de crânes
  for (let y = 60, row = 0; y < H; row++) {
    const isSkull = row % 4 === 1;
    const dx = isSkull ? 78 : 43;
    for (let x = row % 2 ? 0 : dx / 2; x < W + dx; x += dx)
      o += `<use href="#${isSkull ? 'k' : 'b'}" transform="translate(${n(x + r(-3, 3))} ${n(y + r(-3, 3))}) rotate(${n(r(-9, 9))}) scale(${n(isSkull ? 0.72 : 0.95)})"/>`;
    y += isSkull ? 50 : row % 4 === 0 ? 50 : 27;
  }
  // Grandes voûtes en ogive de part et d'autre
  for (const m of [0, 1]) {
    const arch = 'M30 900L30 420C40 250 170 130 290 60C410 130 540 250 550 420L550 900Z';
    const inner = 'M62 900L62 430C74 280 190 165 290 102C390 165 506 280 518 430L518 900Z';
    const T = m ? 'translate(1600 0) scale(-1 1)' : '';
    // Le mur autour de l'arche est plongé dans l'encre, coupé à la gouge
    const wall = `M-10 -10H620V910H-10Z${arch}`;
    const id = `w${m}`;
    o += `<g transform="${T}"><clipPath id="${id}"><path d="${wall}" clip-rule="evenodd"/></clipPath><path d="${wall}" fill="${C.ink}" fill-rule="evenodd"/><g clip-path="url(#${id})">${p(hatch(0, 0, 620, 900, { angle: 4, step: 15, len: 44, width: 3.4, gap: 20 }), C.night)}</g>`;
    // Claveaux de l'arche
    o += `<path d="${arch}${inner}" fill="${C.moss}" fill-rule="evenodd" stroke="${C.ink}" stroke-width="7"/>`;
    let joints = '';
    for (let y = 880; y > 420; y -= 62) joints += gouge(28, y, 66, y, 8) + gouge(514, y, 552, y, 8);
    for (const [a, b, c, d] of [[33, 390, 70, 400], [52, 320, 88, 340], [92, 250, 122, 276], [142, 188, 168, 216], [204, 134, 224, 162]])
      joints += gouge(a, b, c, d, 8) + gouge(580 - a, b, 580 - c, d, 8);
    for (let y = 890; y > 430; y -= 15) joints += gouge(50, y, 63, y - 2, 4) + gouge(502 + 4, y, 519, y - 2, 4);
    o += p(joints, C.ink);
    o += at(290, 74, 0.72, skull({ fill: C.bone }));
    o += candle(118, 420, 62) + candle(150, 420, 36) + candle(462, 420, 48);
    o += p('M62 418H196V436H62Z', C.moss, 6) + p('M424 418H518V436H424Z', C.moss, 6);
    o += '</g>';
  }
  svg('ossuaire', W, H, defs + o, { rough: 5, bg: C.ink });
}

// ---------- Stèle centrale (porte les deux grilles) ----------
function stele() {
  const W = 480, H = 1400; // plus haute que l'écran : les téléphones en voient davantage
  const body = `M22 1410V92Q30 70 60 64Q150 58 240 12Q330 58 420 64Q450 70 458 92V1410Z`;
  let m = hatch(0, 0, W, H, { angle: 2, step: 17, len: 34, width: 2.8, gap: 26 });
  let o = shape(body, C.slate, 10, m, C.night);
  // Colonnettes torsadées
  for (const x of [44, 436]) {
    const col = `M${x - 17} 1410V104H${x + 17}V1410Z`;
    let tw = '';
    for (let y = 100; y < 1410; y += 30) tw += gouge(x - 22, y + 24, x + 22, y, 9, 3) + gouge(x - 4, y + 25, x + 20, y + 10, 3);
    o += shape(col, C.moss, 7, tw);
    o += p(`M${x - 24} 84H${x + 24}V106H${x - 24}Z`, C.mossLight, 6);
  }
  // Crâne ailé, motif traditionnel des vieilles tombes
  for (const s of [1, -1]) {
    let w = '';
    for (let i = 0; i < 5; i++) w += p(`M18 ${-6 + i * 5}Q${70 + (4 - i) * 14} ${-28 + i * 9} ${150 - i * 22} ${-4 + i * 11}Q${80 + (4 - i) * 8} ${14 + i * 7} 18 ${8 + i * 5}Z`, C.bone, 5);
    o += `<g transform="translate(240 62) scale(${s * 0.92} .92)">${w}</g>`;
  }
  o += at(240, 58, 0.72, skull({}));
  svg('stele', W, H, o);
}

// ---------- Niches : éteinte et éclairée ----------
function niche(name, inside, marks, edge) {
  const d = 'M6 97V44C6 16 28 5 50 5C72 5 94 16 94 44V97Z';
  let o = shape(d, inside, 6, marks);
  let v = '';
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    v += gouge(50 + Math.cos(a) * 36, 46 + Math.sin(a) * 33, 50 + Math.cos(a) * 45, 46 + Math.sin(a) * 42, 2.4);
  }
  o += line(d, C.ink, 9) + line(d, edge, 4) + p(v, edge) + p('M1 91H99V99H1Z', edge, 3);
  svg(name, 100, 100, o, { rough: 1.6 });
}

// ---------- Dés taillés dans l'os ----------
function die(name, fill) {
  const d = 'M12 9L86 6Q93 7 94 14L95 85Q94 93 87 94L14 95Q6 94 6 86L5 16Q6 10 12 9Z';
  let m = '';
  for (let i = 0; i < 11; i++) m += gouge(96, 22 + i * 7, 84 - (i % 3) * 3, 25 + i * 7, 3);
  for (let i = 0; i < 10; i++) m += gouge(14 + i * 7.6, 97, 17 + i * 7.6, 87 - (i % 3) * 2, 3);
  m += gouge(12, 22, 20, 14, 2) + gouge(11, 30, 15, 26, 1.5);
  svg(name, 100, 100, shape(d, fill, 6, m), { rough: 2 });
}

// ---------- Cercueil : la boîte à dés ----------
function coffin() {
  const out = 'M8 44L62 8L292 22V98L62 112L8 76Z';
  const inn = 'M24 48L68 22L278 34V86L68 98L24 72Z';
  let o = shape(out, C.boneDim, 6, hatch(0, 0, 300, 120, { angle: 3, step: 8, len: 60, width: 2.4, gap: 16 }));
  o += shape(inn, C.ink, 5, hatch(0, 0, 300, 120, { angle: -3, step: 13, len: 40, width: 2.2, gap: 30 }), C.night);
  o += p([[16, 60], [64, 15], [64, 105], [285, 28], [285, 92]].map(([x, y]) => ellipse(x, y, 3.4, 3.4)).join(''), C.ink);
  svg('cercueil', 300, 120, o, { rough: 2 });
}

// ---------- Table de pierre ----------
function table() {
  const W = 1200, H = 260;
  let o = shape(`M-10 10H${W + 10}V44H-10Z`, C.mossLight, 8, hatch(0, 0, W, 50, { step: 11, len: 80, width: 2.6, gap: 40 }));
  o += shape(`M-10 44H${W + 10}V270H-10Z`, C.night, 8, hatch(0, 44, W, 220, { angle: 1, step: 15, len: 70, width: 3, gap: 34 }), C.ink);
  svg('table', W, H, o);
}

// ---------- Placard imprimé (règles, fin de partie) ----------
function placard() {
  let o = p('M8 10L292 7L294 291L6 294Z', C.bone, 6);
  o += bone(48, 27, 252, 27, 12, C.boneDim, 5) + bone(48, 273, 252, 273, 12, C.boneDim, 5) + bone(27, 48, 27, 252, 12, C.boneDim, 5) + bone(273, 48, 273, 252, 12, C.boneDim, 5);
  for (const [x, y] of [[28, 28], [272, 28], [28, 272], [272, 272]]) o += at(x, y, 0.36, skull({ sw: 9 }));
  svg('placard', 300, 300, o, { rough: 1.5 });
}

// ---------- Pierre tombale du menu ----------
function tomb() {
  const d = 'M22 470V130C22 50 100 14 210 12C320 14 398 50 398 130V470Z';
  let m = '';
  for (let y = 60; y < 470; y += 13) m += gouge(400, y, 372 - r(0, 18), y + 5, 5) + gouge(20, y, 32 + r(0, 6), y + 3, 4);
  let o = shape(d, C.bone, 9, m);
  o += line('M46 452V134C46 72 112 40 210 38C308 40 374 72 374 134V452', C.ink, 4);
  o += at(210, 82, 0.62, skull({ fill: C.boneDim })) + bone(118, 70, 166, 92, 9, C.boneDim, 5) + bone(302, 70, 254, 92, 9, C.boneDim, 5);
  let g = '';
  for (let x = -5; x < 425; x += 6) g += gouge(x, 484, x + r(-14, 14), 484 - r(18, 46), 7);
  o += p(g, C.ink);
  svg('tombe', 420, 480, o);
}

// ---------- Logo : lettres en os, le O est un crâne ----------
function logo() {
  // Les barres verticales sont posées avant les horizontales, pour rester lisibles
  const letters = {
    S: [[4, 12, 5, 58], [59, 72, 58, 118], [60, 4, 8, 8], [8, 65, 56, 65], [56, 124, 2, 126]],
    E: [[6, 8, 6, 122], [12, 5, 60, 3], [12, 65, 48, 65], [12, 126, 62, 124]],
    L: [[6, 2, 6, 122], [12, 126, 60, 124]],
    T: [[34, 12, 34, 128], [0, 5, 70, 3]],
  };
  let o = at(92, 106, 1.5, skull({ sw: 7, eyes: C.ochre }));
  let x = 196;
  for (const ch of 'SSELET') {
    o += at(x, 30, 1.12, letters[ch].map((q) => bone(...q, 14, C.bone, 13)).join(''), r(-2, 2));
    x += ch === 'L' ? 96 : 106;
  }
  svg('logo', 850, 200, o, { rough: 2.5 });
}

// ---------- Cimetière de l'écran titre ----------
function tree(x, y, len, ang, w) {
  if (w < 1.6) return '';
  const a = (ang * Math.PI) / 180;
  const x2 = x + Math.cos(a) * len;
  const y2 = y + Math.sin(a) * len;
  let o = `<path d="M${n(x)} ${n(y)}Q${n((x + x2) / 2 + r(-9, 9))} ${n((y + y2) / 2 + r(-9, 9))} ${n(x2)} ${n(y2)}" stroke-width="${n(w)}"/>`;
  const k = w > 14 ? 3 : 2;
  for (let i = 0; i < k; i++) o += tree(x2, y2, len * r(0.66, 0.86), ang + (i - (k - 1) / 2) * r(38, 58) + r(-8, 8), w * 0.62);
  return o;
}
function grave(type, fill) {
  const t = {
    round: 'M-30 60V-20C-30 -58 30 -58 30 -20V60Z',
    cross: 'M-9 60V-12H-34V-32H-9V-62H9V-32H34V-12H9V60Z',
    slab: 'M-26 60V-44L0 -62L26 -44V60Z',
  }[type];
  let m = '';
  for (let y = -56; y < 60; y += 9) m += gouge(36, y, 12 - r(0, 6), y + 4, 3.4);
  return shape(t, fill, 6, m);
}
function crow() {
  return p('M-30 8C-20 -10 -2 -16 10 -14C14 -26 30 -26 32 -14L44 -8L31 -6C26 12 6 18 -8 14L-44 24Z', C.ink) + p(gouge(-20, 8, 8, -2, 3) + gouge(-14, 12, 10, 5, 3), C.slate) + p(ellipse(25, -15, 2.4, 2.4), C.ochre);
}
function cemetery() {
  const W = 1600, H = 900, mx = 800, my = 300;
  let o = `<rect width="${W}" height="${H}" fill="${C.night}"/>`;
  // Ciel : coups de gouge en cercles autour de la lune
  let near = '', mid = '', far = '';
  for (let R = 292; R < 1120; R += 19) {
    const seg = 78 / R;
    for (let a = r(0, seg); a < Math.PI * 2; a += seg * r(1.15, 1.6)) {
      const e = a + seg * r(0.7, 1);
      const [x1, y1, x2, y2] = [mx + Math.cos(a) * R, my + Math.sin(a) * R, mx + Math.cos(e) * R, my + Math.sin(e) * R];
      if (y1 > 760 || y1 < -20 || x1 < -60 || x1 > 1660) continue;
      const d = gouge(x1, y1, x2, y2, 5.2, -(R * seg * seg) / 9);
      if (R < 400) near += d; else if (R < 620) mid += d; else far += d;
    }
  }
  o += p(far, C.ink) + p(mid, C.slate) + p(near, C.moss);
  // Lune ocre et ses cratères
  let cr = hatch(960, 80, 130, 440, { angle: 62, step: 12, len: 30, width: 3, gap: 16 });
  for (const [x, y, q] of [[690, 190, 34], [900, 420, 44], [770, 450, 22], [640, 330, 20], [910, 170, 18]])
    cr += gouge(x - q, y, x + q, y + q * 0.3, q * 0.22, q * 0.9) + gouge(x - q * 0.5, y, x + q * 0.6, y + q * 0.2, q * 0.12, q * 0.5);
  o += shape(ellipse(mx, my, 262, 262), C.ochre, 10, cr);
  // Colline du fond et chapelle
  const back = 'M-20 700C200 610 420 640 640 690C900 620 1200 600 1620 680V910H-20Z';
  o += shape(back, C.moss, 9, hatch(0, 590, W, 320, { angle: -5, step: 15, len: 60, width: 4, gap: 18 }));
  o += `<g transform="translate(1230 478)">${shape('M0 160V50L52 6L104 50V160Z', C.slate, 7, hatch(0, 0, 110, 170, { angle: 3, step: 12, len: 26, width: 3, gap: 12 }))}${shape('M104 160V-30L132 -110L160 -30V160Z', C.slate, 7, hatch(104, -110, 60, 280, { angle: 80, step: 10, len: 40, width: 3, gap: 14 }))}${line('M132 -150V-108M120 -136H144', C.ink, 6)}${p('M122 10V-8Q132 -24 142 -8V10Z', C.ochre, 4)}${p('M36 160V112Q52 88 68 112V160Z', C.ochre, 5)}</g>`;
  for (const [x, y, t, s, a] of [[250, 650, 'cross', 0.9, -8], [360, 655, 'round', 0.85, 6], [470, 668, 'slab', 0.8, -4], [1090, 640, 'round', 0.8, -7], [1010, 655, 'cross', 0.75, 5], [1480, 645, 'slab', 0.95, 8]]) o += at(x, y, s, grave(t, C.mossLight), a);
  // Premier plan
  o += `<g fill="none" stroke="${C.ink}" stroke-linecap="round">${tree(120, 850, 190, -80, 46)}${tree(1500, 850, 180, -101, 44)}</g>`;
  o += at(250, 420, 1.1, crow()) + at(1375, 452, 1, `<g transform="scale(-1 1)">${crow()}</g>`);
  const front = 'M-20 800C180 740 380 770 560 820C760 850 900 850 1060 815C1260 760 1440 750 1620 800V910H-20Z';
  for (const [x, y, t, s, a] of [[210, 765, 'round', 1.7, -7], [400, 785, 'cross', 1.5, 9], [1200, 775, 'slab', 1.6, -6], [1385, 760, 'cross', 1.8, 5]]) o += at(x, y, s, grave(t, C.bone), a);
  o += p(front, C.ink);
  let g = '', g2 = '';
  for (let x = -10; x < W; x += 8) {
    const y = 806 + Math.sin(x / 230) * 24 + (x > 500 && x < 1100 ? 26 : 0);
    g += gouge(x, y + 26, x + r(-14, 14), y - r(10, 34), 6);
    if (rnd() < 0.6) g2 += gouge(x, y + r(50, 90), x + r(-8, 8), y + r(24, 44), 3);
  }
  o += p(g, C.ink) + p(g2, C.moss);
  svg('cimetiere', W, H, o, { rough: 5, bg: C.night });
}

// ---------- Personnages ----------
const PW = 420, PH = 620;

// lost = nombre d'os arrachés (0 à 3) : le fossoyeur devient peu à peu un squelette
function fossoyeur(lost = 0) {
  let o = '';
  // Pelle sur l'épaule
  o += line('M92 130L176 630', C.ink, 26) + line('M92 130L176 630', C.boneDim, 13);
  o += `<g transform="translate(84 96) rotate(-9)">${shape('M-40 -78Q0 -96 40 -78L38 8Q30 44 0 60Q-30 44 -38 8Z', C.mossLight, 8, hatch(4, -90, 40, 150, { angle: 78, step: 9, len: 34, width: 3, gap: 12 }) + gouge(0, -80, 0, 20, 6))}</g>`;
  // Manteau
  const coat = 'M44 640C46 500 92 420 166 384L262 384C336 420 384 500 388 640Z';
  let f = '';
  for (let i = 0; i < 13; i++) f += gouge(80 + i * 24, 640, 150 + i * 10, 430 + Math.abs(i - 6) * 12, 7, (i - 6) * 2);
  o += shape(coat, C.slate, 9, f);
  o += line('M214 440L218 640', C.ink, 6) + p(ellipse(234, 500, 8, 8) + ellipse(236, 556, 8, 8), C.ochre, 5);
  // Visage creusé
  const face = 'M148 226C146 300 160 330 178 356Q214 400 250 356C270 330 284 300 280 226Z';
  let fm = '';
  for (let i = 0; i < 9; i++) fm += gouge(282, 268 + i * 11, 246 - i * 1.5, 286 + i * 10, 4.4, 3);
  for (let i = 0; i < 5; i++) fm += gouge(148, 290 + i * 12, 172, 298 + i * 11, 3.4);
  if (lost < 3) o += shape(face, C.bone, 8, fm);
  else o += p('M180 330H248V410H180Z', C.ink) + at(214, 300, 1.5, skull({ sw: 5, eyes: C.ochre }));
  if (lost < 3) o += p('M140 220H290V268Q250 282 226 262L204 262Q180 282 142 268Z', C.ink) + p(ellipse(184, 258, 6, 5) + ellipse(246, 258, 6, 5), C.ochre); // ombre du chapeau
  if (lost < 3) o += shape('M208 256C200 290 186 306 196 318Q214 330 232 316C240 304 226 290 224 256Z', C.bone, 6, gouge(232, 320, 222, 270, 6));
  // Moustache tombante
  if (lost === 2) {
    // Mâchoire à nu
    let t = gouge(168, 350, 260, 350, 5, 5);
    for (let x = 176; x <= 254; x += 11) t += gouge(x, 336, x, 366, 3.4);
    o += shape('M152 326Q214 340 276 326C278 360 258 388 214 394C170 388 150 360 152 326Z', C.bone, 8, t);
  }
  if (lost < 2) o += shape('M214 324C190 318 166 330 152 384C176 372 190 356 214 350C238 356 254 372 278 384C264 330 238 318 214 324Z', C.boneDim, 7,
    [0, 1, 2, 3].map((i) => gouge(206 - i * 4, 332 + i * 4, 162 + i * 3, 374 - i * 4, 2.6, 6) + gouge(222 + i * 4, 332 + i * 4, 268 - i * 3, 374 - i * 4, 2.6, -6)).join(''));
  // Écharpe
  const sc = 'M132 382Q214 440 298 380L306 424Q216 486 124 426Z';
  o += shape('M250 430L300 420L322 540L286 530L270 552Z', C.ochre, 8, gouge(276, 440, 296, 530, 6) + gouge(290, 440, 310, 520, 4));
  o += shape(sc, C.ochre, 8, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => gouge(142 + i * 21, 396 + Math.sin((i / 7) * 3.14) * 26, 138 + i * 22, 430 + Math.sin((i / 7) * 3.14) * 28, 5)).join(''));
  // Chapeau
  o += shape('M134 208C138 120 150 74 190 78C210 90 232 66 258 80C286 96 290 140 294 208Z', C.moss, 9, hatch(220, 60, 90, 150, { angle: 80, step: 10, len: 50, width: 4, gap: 12 }));
  o += p('M134 178Q214 204 293 176L294 212Q214 234 132 212Z', C.ochre, 7);
  let br = '';
  for (let i = 0; i < 17; i++) br += gouge(64 + i * 18.5, 248 - Math.sin((i / 16) * 3.14) * 4, 92 + i * 15, 216, 4);
  o += shape('M40 250C86 204 134 198 214 206C294 198 342 204 390 246C330 262 290 240 214 244C138 240 96 268 40 250Z', C.moss, 9, br);
  // Lanterne
  o += p(rays(338, 520, 60, 128, 26, 7), C.ochre);
  o += line('M308 470Q338 408 368 470', C.ink, 9) + line('M308 470Q338 408 368 470', C.boneDim, 3);
  o += p('M300 476L338 450L376 476Z', C.moss, 8) + p('M306 480H370V566H306Z', C.ochre, 8) + p('M338 496C356 524 350 552 338 552C326 552 320 526 338 496Z', C.bone, 4) + line('M322 482V564M354 482V564', C.ink, 5) + p('M298 566H378V586H298Z', C.moss, 8);
  if (lost) o += bone(318, 462, 312, 414, 12, C.bone, 8) + bone(360, 462, 366, 414, 12, C.bone, 8) + p(ellipse(339, 452, 7, 7), C.bone, 6); // il manque un doigt
  else o += shape('M316 428Q338 412 360 428L362 454Q338 464 314 454Z', C.bone, 7, gouge(328, 424, 326, 456, 4) + gouge(340, 422, 340, 458, 4) + gouge(351, 424, 353, 456, 4));
  svg(lost ? `fossoyeur-${lost}` : 'fossoyeur', PW, PH, o, { rough: 4 });
}

function mousse() {
  let o = '';
  // Corps et marinière trempée
  const body = 'M84 640C84 520 104 450 168 424L252 424C316 450 336 520 338 640Z';
  let st = '';
  for (let y = 470; y < 640; y += 34) st += `M70 ${y}Q210 ${y + 26} 350 ${y}V${y + 15}Q210 ${y + 41} 70 ${y + 15}Z`;
  o += shape(body, C.bone, 9, st, C.slate);
  o += p('M190 400H230V440H190Z', C.boneDim, 7) + p(gouge(188, 414, 232, 414, 5) + gouge(188, 426, 232, 426, 5), C.ink);
  // Col de marin
  const collar = 'M146 432L198 420L212 486L226 420L276 432L300 500L214 540L122 500Z';
  o += shape(collar, C.moss, 8, hatch(120, 420, 190, 130, { angle: 25, step: 12, len: 30, width: 3, gap: 14 })) + line('M140 494L212 524L284 494', C.bone, 5);
  o += shape('M212 486L186 560L212 546L236 566Z', C.ochre, 7, gouge(212, 496, 206, 548, 5));
  // Crâne d'enfant, trop grand
  o += at(210, 292, 2.5, skull({ sw: 3.6, eyes: C.mossLight }));
  // Bonnet qui goutte
  const cap = 'M76 238C72 132 128 70 206 66C292 62 356 130 344 238C260 206 160 206 76 238Z';
  let cm = '';
  for (let i = 0; i < 12; i++) cm += gouge(90 + i * 21, 230 - Math.sin((i / 11) * 3.14) * 18, 158 + i * 9, 84 + Math.abs(i - 5.5) * 5, 6, (i - 5.5) * 3);
  o += shape(cap, C.moss, 9, cm);
  o += shape('M62 224C150 184 270 184 358 224L360 264C270 226 150 226 60 264Z', C.mossLight, 9, [...Array(16)].map((_, i) => gouge(74 + i * 18.4, 256 - Math.sin((i / 15) * 3.14) * 36, 74 + i * 18.4, 224 - Math.sin((i / 15) * 3.14) * 30, 6)).join(''));
  o += shape(ellipse(210, 56, 32, 30), C.ochre, 8, rays(210, 56, 6, 32, 16, 4));
  // Étoile de mer et algues
  let star = 'M';
  for (let i = 0; i < 10; i++) { const a = (i * 36 - 80) * Math.PI / 180, q = i % 2 ? 13 : 36; star += `${i ? 'L' : ''}${n(284 + Math.cos(a) * q)} ${n(170 + Math.sin(a) * q)}`; }
  o += p(star + 'Z', C.ochre, 8) + p(rays(284, 170, 5, 26, 10, 3, -80, 280), C.ink);
  for (const [x, y, l, s] of [[92, 250, 190, 1], [112, 260, 140, -1], [334, 250, 170, -1]]) {
    const d = `M${x} ${y}C${x - 30 * s} ${y + l * 0.3} ${x + 34 * s} ${y + l * 0.6} ${x - 6 * s} ${y + l}`;
    o += line(d, C.ink, 22) + line(d, C.moss, 11);
  }
  // Gouttes
  for (const [x, y] of [[66, 330], [356, 452], [80, 470]]) o += p(`M${x} ${y - 18}C${x + 12} ${y} ${x + 8} ${y + 10} ${x} ${y + 10}C${x - 8} ${y + 10} ${x - 12} ${y} ${x} ${y - 18}Z`, C.mossLight, 5);
  svg('mousse', PW, PH, o, { rough: 4 });
}

function diseuse() {
  let o = '';
  // Grand voile
  const veil = 'M210 58C112 74 78 200 70 330C62 460 40 560 34 640H386C380 560 358 460 350 330C342 200 308 74 210 58Z';
  let v = '';
  for (let i = 0; i < 17; i++) v += gouge(46 + i * 20.5, 640, 112 + i * 12, 150 + Math.abs(i - 8) * 14, 7, (i - 8) * 4);
  o += shape(veil, C.slate, 9, v);
  // Ouverture du voile
  o += p('M210 128C142 134 122 212 122 290C122 370 160 432 210 450C260 432 298 370 298 290C298 212 278 134 210 128Z', C.ink, 8);
  // Dentelle : petits festons
  let lace = '';
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; lace += ellipse(n(210 + Math.cos(a) * 94), n(290 + Math.sin(a) * 166), 9, 9); }
  o += p(lace, C.bone, 5);
  o += at(210, 288, 1.62, skull({ sw: 4, eyes: C.ochre }));
  // Larmes noires et collier d'osselets
  o += p(gouge(174, 296, 170, 340, 6) + gouge(246, 296, 250, 340, 6), C.ink);
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.14 + i * 0.12); o += at(210 - Math.cos(a) * 92, 408 + Math.sin(a) * 54, 0.5, p(ellipse(-9, 0, 13, 12) + ellipse(9, 0, 13, 12), C.ochre, 8), 90 - i * 30 + 90); }
  // Papillon de nuit posé sur le front
  o += at(210, 122, 1.32, moth());
  // Cartes et mains d'os
  const card = (x, y, a, inner) => at(x, y, 1, p('M-36 -56L35 -57L37 55L-35 57Z', C.bone, 8) + line('M-27 -46L27 -47L28 46L-27 47Z', C.ink, 3) + inner, a);
  o += card(144, 530, -19, p('M8 -24A26 26 0 1 0 8 24A20 20 0 1 1 8 -24Z', C.moss, 5));
  o += card(276, 530, 19, bone(-14, 22, 14, -22, 12, C.ochre, 6));
  o += card(210, 514, 0, at(0, -2, 0.46, skull({ sw: 7 })));
  for (const s of [1, -1]) {
    let h = '';
    for (let i = 0; i < 4; i++) h += bone(-104 + i * 12, 612, -86 + i * 17, 560 + i * 6, 11, C.bone, 7);
    o += `<g transform="translate(210 0) scale(${s} 1)">${h}${shape('M-128 650L-118 600Q-84 586 -50 606L-44 650Z', C.ochre, 8, gouge(-110, 606, -114, 650, 6) + gouge(-90, 600, -90, 650, 6) + gouge(-68, 604, -64, 650, 6))}</g>`;
  }
  svg('diseuse', PW, PH, o, { rough: 4 });
}

function borgne() {
  let o = '';
  // Manteau à larges revers
  const coat = 'M14 640C18 500 62 432 148 404L272 404C358 432 402 500 406 640Z';
  let c = '';
  for (let i = 0; i < 16; i++) c += gouge(22 + i * 25, 640, 110 + i * 13, 440 + Math.abs(i - 7.5) * 9, 8, (i - 7.5) * 2);
  o += shape(coat, C.night, 9, c);
  for (const s of [1, -1]) {
    o += `<g transform="translate(210 0) scale(${s} 1)">${shape('M58 404L128 430L92 560L44 640H20Z', C.ochre, 8, hatch(20, 400, 120, 240, { angle: 62, step: 13, len: 34, width: 4, gap: 14 }))}${p('M120 452L190 486L184 512L112 474Z', C.ochre, 7) + p([0, 1, 2, 3, 4].map((i) => gouge(124 + i * 14, 480 + i * 7, 120 + i * 14, 512 + i * 7, 7)).join(''), C.ochre)}</g>`;
  }
  // Anneau et crâne
  o += at(210, 282, 2.2, skull({ sw: 4, patch: true, eyes: C.ochre, teeth: false }));
  o += line('M104 318a15 15 0 1 0 2 0', C.ink, 13) + line('M104 318a15 15 0 1 0 2 0', C.ochre, 6);
  // Barbe en cordages tressés
  for (const [x, l, b] of [[134, 130, -26], [286, 130, 26], [160, 180, -16], [260, 180, 16], [186, 226, -6], [234, 226, 6], [210, 250, 0]]) {
    const y0 = 344, x2 = x + b;
    const d = `M${x} ${y0}Q${x + b * 0.2} ${y0 + l / 2} ${x2} ${y0 + l}`;
    let tw = '';
    for (let k = 0.06; k < 1; k += 15 / l) { const cx = x + b * k, cy = y0 + l * k; tw += gouge(cx - 13, cy + 7, cx + 13, cy - 6, 5); }
    o += line(d, C.ink, 35) + line(d, C.boneDim, 23) + p(tw, C.ink);
    o += p(`M${x2 - 13} ${y0 + l - 9}H${x2 + 13}V${y0 + l + 3}H${x2 - 13}Z`, C.moss, 5);
  }
  o += shape('M210 326C176 322 130 340 112 370C150 378 190 372 210 354C230 372 270 378 308 370C290 340 244 322 210 326Z', C.boneDim, 8, [0, 1, 2].map((i) => gouge(200, 336 + i * 7, 126 + i * 8, 364 + i * 2, 3.4, 5) + gouge(220, 336 + i * 7, 294 - i * 8, 364 + i * 2, 3.4, -5)).join(''));
  // Pipe
  o += line('M262 352Q318 366 340 398', C.ink, 17) + line('M262 352Q318 366 340 398', C.ochre, 7) + shape('M318 384L368 378L362 428Q344 440 326 428Z', C.ochre, 8, gouge(356, 384, 350, 430, 6));
  o += line('M344 366C318 336 384 322 358 292C336 266 392 250 376 220', C.ink, 15) + line('M344 366C318 336 384 322 358 292C336 266 392 250 376 220', C.mossLight, 6);
  // Tricorne
  let h = '';
  for (let i = 0; i < 16; i++) h += gouge(50 + i * 21, 212 - Math.sin((i / 15) * 3.14) * 12, 112 + i * 13, 130 - Math.sin((i / 15) * 3.14) * 30, 5);
  o += shape('M112 196C120 112 160 78 210 76C260 78 300 112 308 196Z', C.moss, 9);
  o += shape('M18 170C60 190 110 168 134 130Q210 84 286 130C310 168 360 190 402 170C392 226 330 236 210 220C90 236 28 226 18 170Z', C.moss, 9, h);
  o += line('M20 170C60 190 110 168 134 130Q210 84 286 130C310 168 360 190 400 170', C.ink, 15) + line('M20 170C60 190 110 168 134 130Q210 84 286 130C310 168 360 190 400 170', C.ochre, 6);
  o += bone(184, 148, 236, 178, 10, C.bone, 6) + bone(236, 148, 184, 178, 10, C.bone, 6);
  svg('borgne', PW, PH, o, { rough: 4 });
}

// ---------- Cloche : bouton du son ----------
function bellIcon(name, muted) {
  const d = 'M50 14C30 16 28 36 26 56L16 72H84L74 56C72 36 70 16 50 14Z';
  let o = p(ellipse(50, 78, 10, 10), C.boneDim, 6) + p(ellipse(50, 13, 7, 7), C.boneDim, 5);
  o += shape(d, muted ? C.moss : C.ochre, 6, [0, 1, 2, 3, 4].map((i) => gouge(80 - i * 2, 68 - i * 10, 60 - i * 1.5, 66 - i * 9, 4)).join(''));
  if (muted) o += bone(18, 84, 82, 16, 11, C.bone, 7);
  else o += line('M12 26Q4 40 10 54M88 26Q96 40 90 54', C.ink, 9) + line('M12 26Q4 40 10 54M88 26Q96 40 90 54', C.bone, 4);
  svg(name, 100, 100, o, { rough: 1.5 });
}

for (const folder of Object.keys(FOLDERS)) mkdirSync(new URL(`../art/${folder}/`, import.meta.url), { recursive: true });
ossuary();
stele();
niche('niche', C.ink, hatch(0, 0, 100, 100, { angle: 0, step: 13, len: 22, width: 1.6, gap: 22 }), C.mossLight);
niche('niche-active', C.ochre, rays(50, 58, 26, 64, 26, 3), C.bone);
die('de', C.bone);
die('de-double', C.ochre);
die('de-triple', C.mossLight);
coffin();
table();
placard();
tomb();
logo();
cemetery();
fossoyeur();
mousse();
diseuse();
borgne();
svg('os', 60, 26, bone(13, 13, 47, 13, 11, C.ochre, 5), { rough: 1 });
bellIcon('cloche', false);
bellIcon('cloche-muette', true);

// ---------- Prologue ----------
// (dessinés en dernier : les tirages aléatoires des planches précédentes ne changent pas)

// Le Sacristain : un manteau, des gants, un éteignoir, et rien sous le chapeau
function sacristain() {
  let o = '';
  // Éteignoir à long manche
  o += line('M352 60L330 640', C.ink, 22) + line('M352 60L330 640', C.ochre, 9);
  o += shape('M352 18L396 128Q352 146 308 128Z', C.boneDim, 9, hatch(300, 20, 100, 120, { angle: 76, step: 11, len: 40, width: 4, gap: 10 }));
  // Manteau à haut col
  const coat = 'M36 640C40 470 84 390 150 350L270 350C336 390 380 470 384 640Z';
  let c = '';
  for (let i = 0; i < 15; i++) c += gouge(44 + i * 24, 640, 134 + i * 11, 400 + Math.abs(i - 7) * 8, 8, (i - 7) * 2);
  o += shape(coat, C.slate, 9, c);
  o += p('M118 150H302L292 372H128Z', C.ink, 8);
  for (const m of [1, -1]) {
    let g = '';
    for (let i = 0; i < 8; i++) g += gouge(20 + i * 12, 420, 40 + i * 9, 250 + i * 12, 5);
    o += `<g transform="translate(210 0) scale(${m} 1)">${shape('M0 424L26 372L84 214L118 250L112 396L40 452Z', C.moss, 9, g)}</g>`;
  }
  for (let y = 468; y < 640; y += 44) o += p(ellipse(210, y, 9, 9), C.ochre, 6);
  // Chapeau plat à large bord
  let h = '';
  for (let i = 0; i < 17; i++) h += gouge(44 + i * 20.6, 190, 84 + i * 15.8, 158, 5);
  o += shape('M118 160L128 66Q210 46 292 66L302 160Z', C.night, 9, hatch(210, 50, 100, 120, { angle: 82, step: 11, len: 50, width: 4, gap: 14 }));
  o += p('M119 132Q210 148 301 132L303 166Q210 182 117 166Z', C.boneDim, 7);
  o += shape('M22 176Q210 132 398 176Q400 202 372 204Q210 178 48 204Q20 202 22 176Z', C.night, 9, h);
  // Trousseau de clés
  o += line('M276 506a24 24 0 1 0 2 0', C.ink, 14) + line('M276 506a24 24 0 1 0 2 0', C.ochre, 6);
  for (const [x, a] of [[262, 14], [282, -6], [298, -24]]) o += at(x, 548, 1, p('M-5 0H5V46H18V56H5V62H-5Z', C.ochre, 6), a);
  // Bougie et mains gantées
  o += candle(118, 520, 96, 30);
  const glove = (x, y, m) => {
    let f = '';
    for (let i = 0; i < 4; i++) f += line(`M${-30 + i * 2} ${-24 + i * 17}Q4 ${-32 + i * 17} 26 ${-20 + i * 17}`, C.ink, 22) + line(`M${-30 + i * 2} ${-24 + i * 17}Q4 ${-32 + i * 17} 26 ${-20 + i * 17}`, C.bone, 12);
    return `<g transform="translate(${x} ${y}) scale(${m} 1)">${shape('M-70 70L-58 26L-24 -34L4 -30L6 44L-30 66L-34 90Z', C.bone, 8, gouge(-60, 60, -30, 10, 5) + gouge(-46, 70, -20, 30, 4))}${f}</g>`;
  };
  o += glove(112, 500, 1) + glove(342, 420, -1);
  svg('sacristain', PW, PH, o, { rough: 4 });
}

function vigil(stage) {
  const h = [140, 84, 26][stage];
  let o = candle(100, 270, h, 40);
  for (const [x, l] of [[84, 0.5], [110, 0.75], [118, 0.35]]) o += p(`M${x - 5} ${268 - h}V${268 - h + h * l}a5 5 0 0 0 10 0V${268 - h}Z`, C.bone, 4);
  o += shape('M40 268Q100 252 160 268L148 288Q100 300 52 288Z', C.moss, 7, hatch(40, 258, 130, 40, { step: 8, len: 30, width: 3, gap: 14 }));
  svg(`bougie-${stage}`, 200, 300, o, { rough: 2.5 });
}

function plaque() {
  const d = 'M14 12L246 8Q254 8 254 18L252 104Q252 112 244 112L16 110Q8 110 8 100L6 20Q6 12 14 12Z';
  let m = '';
  for (let i = 0; i < 12; i++) m += gouge(256, 14 + i * 8, 236 - (i % 3) * 6, 18 + i * 8, 3) + gouge(20 + i * 19, 114, 26 + i * 19, 103 - (i % 3) * 2, 3);
  svg('plaque', 260, 120, shape(d, C.ochre, 6, m) + p([[22, 24], [238, 22], [22, 98], [238, 98]].map(([x, y]) => ellipse(x, y, 4, 4)).join(''), C.ink), { rough: 2 });
}

function drawer() {
  let o = shape('M40 20H380L410 170H10Z', C.ink, 8, hatch(0, 0, 420, 180, { step: 14, len: 60, width: 3, gap: 26 }), C.night);
  o += shape('M40 20L10 170V232L24 232L52 28Z', C.boneDim, 7) + shape('M380 20L410 170V232L396 232L368 28Z', C.boneDim, 7);
  o += shape('M6 168H414V250H6Z', C.boneDim, 8, hatch(0, 160, 420, 100, { angle: 2, step: 11, len: 70, width: 3, gap: 22 }));
  o += bone(182, 210, 238, 210, 15, C.bone, 8);
  svg('tiroir', 420, 260, o, { rough: 2.5 });
}

sacristain();
for (const lost of [1, 2, 3]) fossoyeur(lost);
for (const stage of [0, 1, 2]) vigil(stage);
plaque();
drawer();

// Nuit 2 : page arrachée au registre
function page() {
  let d = 'M12 10L248 6L252 190L244 182L232 194L218 184L204 196L188 186L170 197L152 185L136 195L118 186L100 197L82 187L66 196L48 185L32 195L20 186L8 192Z';
  let m = '';
  for (let i = 0; i < 9; i++) m += gouge(252, 16 + i * 18, 232 - (i % 3) * 6, 20 + i * 18, 3);
  svg('page', 260, 200, shape(d, C.bone, 6, m), { rough: 2 });
}
page();

// Nuit 3 : la pièce du Sacristain et l'œil de verre
function piece() {
  let m = '';
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    m += gouge(130 + Math.cos(a) * 118, 130 + Math.sin(a) * 118, 130 + Math.cos(a) * (104 - (i % 2) * 5), 130 + Math.sin(a) * (104 - (i % 2) * 5), 4);
  }
  let o = shape(ellipse(130, 130, 118, 118), C.ochre, 8, m) + shape(ellipse(130, 130, 88, 88), C.ochre, 5);
  o += p('M96 112L100 68Q130 60 160 68L164 112Z', C.ink) + p('M62 118Q130 98 198 118Q198 130 186 130Q130 114 74 130Q62 130 62 118Z', C.ink);
  o += p('M84 190Q88 158 112 146L130 168L148 146Q172 158 176 190Q130 214 84 190Z', C.ink);
  svg('piece', 260, 260, o, { rough: 2 });
}

function oeil() {
  const m = hatch(20, 20, 160, 160, { angle: 60, step: 13, len: 30, width: 3, gap: 34 });
  svg('oeil', 200, 200, shape(ellipse(100, 100, 88, 88), C.bone, 9, m, C.boneDim) + shape(ellipse(100, 100, 58, 58), C.moss, 7) + p(ellipse(100, 100, 42, 42), C.ink), { rough: 2 });
}
piece();
oeil();
