// Sons et musique, entièrement synthétisés (Web Audio) : aucun fichier à charger.
// Ce module écoute le bus d'événements ; le reste du jeu ignore son existence.
import { CONFIG } from '../config.js';
import { on } from '../events.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ---------- Partition : valse originale en ré mineur ----------
// Une mesure = 3 temps = 6 croches. Notes MIDI, 0 = silence.
const BEAT = 0.74;
const BAR = BEAT * 3;

const CHORDS = {
  Dm: [38, 62, 65],
  Gm: [43, 62, 67],
  A: [45, 61, 64],
  Bb: [46, 62, 65],
  F: [41, 60, 65],
  Eb: [39, 63, 67],
};

const VERSE = [
  ['Dm', [74, 0, 69, 0, 77, 76]],
  ['Dm', [74, 0, 0, 0, 73, 74]],
  ['Gm', [79, 0, 77, 0, 74, 0]],
  ['A', [73, 0, 0, 76, 0, 0]],
  ['Dm', [77, 0, 74, 0, 81, 0]],
  ['Eb', [79, 0, 75, 0, 70, 0]],
  ['A', [73, 0, 76, 0, 73, 0]],
  ['Dm', [74, 0, 0, 0, 0, 0]],
];
const BRIDGE = [
  ['Bb', [82, 0, 0, 77, 0, 74]],
  ['F', [81, 0, 0, 0, 77, 0]],
  ['Gm', [79, 0, 82, 0, 79, 0]],
  ['Dm', [77, 0, 74, 0, 0, 0]],
  ['Eb', [75, 0, 0, 79, 0, 75]],
  ['Gm', [74, 0, 70, 0, 67, 0]],
  ['A', [69, 0, 73, 0, 76, 0]],
  ['A', [79, 0, 76, 0, 73, 0]],
];
const REST = ['Dm', 'Eb', 'Dm', 'A'].map((c) => [c, []]); // respiration sans mélodie
const SONG = [
  ...VERSE.map((b) => [...b, 'box']),
  ...REST.map((b) => [...b, 'box']),
  ...BRIDGE.map((b) => [...b, 'bones']),
  ...VERSE.map((b) => [...b, 'duo']),
  ...REST.map((b) => [...b, 'box']),
];

// ---------- Moteur : instruments, bruitages, musique ----------
// Accepte aussi un OfflineAudioContext, pratique pour contrôler le rendu.
export function createEngine(ctx) {
  const node = (type, props = {}) => {
    const x = ctx[`create${type}`]();
    for (const [k, v] of Object.entries(props)) x[k] instanceof AudioParam ? (x[k].value = v) : (x[k] = v);
    return x;
  };

  // Sortie : musique + effets, réverbération de crypte, puis limiteur
  const limiter = node('DynamicsCompressor', { threshold: -10, knee: 6, ratio: 12, attack: 0.003, release: 0.2 });
  limiter.connect(ctx.destination);
  const buses = { music: node('Gain', { gain: 0 }), sfx: node('Gain', { gain: 0 }) };
  const sends = {};
  const crypt = node('Convolver', { buffer: impulse(2.6) });
  crypt.connect(limiter);
  for (const [name, amount] of [['music', 0.5], ['sfx', 0.3]]) {
    sends[name] = node('Gain', { gain: amount });
    buses[name].connect(limiter);
    buses[name].connect(sends[name]).connect(crypt);
  }
  // Baisse passagère de la musique, indépendante du volume réglé
  const duck = node('Gain');
  duck.connect(buses.music);

  function impulse(seconds) {
    const len = Math.floor(seconds * ctx.sampleRate);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let low = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // La pierre absorbe les aigus : le son s'assombrit en s'éteignant
        low += (Math.random() * 2 - 1 - low) * (0.55 - 0.45 * t);
        data[i] = low * (1 - t) ** 3;
      }
    }
    return buffer;
  }

  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  {
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  // Une note : attaque, puis extinction. `slide` = fréquence d'arrivée.
  function tone(out, t, { f, gain = 0.2, dur = 0.5, attack = 0.002, type = 'sine', slide }) {
    const osc = node('Oscillator', { type, frequency: f });
    if (slide) osc.frequency.setValueAtTime(f, t).exponentialRampToValueAtTime(slide, t + dur);
    const g = node('Gain', { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + attack + dur + 0.02);
  }

  // Un souffle de bruit filtré
  function burst(out, t, { f, q = 1, gain = 0.3, dur = 0.1, type = 'bandpass', slide }) {
    const src = node('BufferSource', { buffer: noise });
    const filter = node('BiquadFilter', { type, frequency: f, Q: q });
    if (slide) filter.frequency.setValueAtTime(f, t).exponentialRampToValueAtTime(slide, t + dur);
    const g = node('Gain', { gain: 0 });
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(out);
    src.start(t, rand(0, 3));
    src.stop(t + dur + 0.02);
  }

  // Les instruments
  const musicBox = (out, t, m, v = 1) => {
    const f = hz(m) * rand(0.998, 1.002); // un peu désaccordée
    tone(out, t, { f, gain: 0.16 * v, dur: 1.5 });
    tone(out, t, { f: f * 3.01, gain: 0.045 * v, dur: 0.5 });
    tone(out, t, { f: f * 6.2, gain: 0.02 * v, dur: 0.12 });
  };
  const boneKey = (out, t, m, v = 1) => {
    const f = hz(m);
    tone(out, t, { f, gain: 0.24 * v, dur: 0.26 });
    tone(out, t, { f: f * 2.98, gain: 0.1 * v, dur: 0.09 });
    burst(out, t, { f: 2600, q: 2, gain: 0.1 * v, dur: 0.02 });
  };
  const pizz = (out, t, m, v = 1) => {
    tone(out, t, { f: hz(m), gain: 0.2 * v, dur: 0.42, type: 'triangle' });
    tone(out, t, { f: hz(m) * 2, gain: 0.06 * v, dur: 0.16 });
  };
  const bell = (out, t, m, v = 1) => {
    for (const [ratio, g, d] of [[0.5, 0.5, 4], [1, 1, 3], [1.19, 0.6, 2.4], [1.5, 0.35, 1.8], [2, 0.5, 1.5], [2.67, 0.25, 0.8]])
      tone(out, t, { f: hz(m) * ratio, gain: 0.11 * g * v, dur: d });
  };
  const click = (out, t, v = 1, f = rand(1500, 3200)) => {
    burst(out, t, { f, q: 5, gain: 0.6 * v, dur: 0.035 });
    tone(out, t, { f: f * 0.42, gain: 0.13 * v, dur: 0.04 });
  };
  const thud = (out, t, v = 1) => {
    tone(out, t, { f: 150, slide: 55, gain: 0.5 * v, dur: 0.16 });
    burst(out, t, { f: 420, gain: 0.35 * v, dur: 0.07 });
  };

  // ---------- Bruitages ----------
  const S = buses.sfx;
  const sfx = {
    move: (t) => click(S, t, 0.28, 1700),
    select: (t) => { click(S, t, 0.6, 1300); thud(S, t, 0.3); },
    start: (t) => bell(S, t, 50, 1.3),
    // Le dé s'entrechoque dans le cercueil, de moins en moins vite, puis se pose
    roll(t) {
      const end = CONFIG.rollDuration / 1000;
      for (let x = 0, gap = 0.035; x < end - 0.07; x += gap, gap *= 1.2) click(S, t + x, rand(0.4, 0.85));
      thud(S, t + end - 0.05, 0.45);
      click(S, t + end - 0.05, 0.6, 1400);
    },
    // Dé posé ; un double ou un triple sonne comme un accord qui monte
    place(t, count = 1) {
      thud(S, t, 0.85);
      click(S, t, 0.5, 1100);
      if (count >= 2) [62, 69].forEach((m, i) => boneKey(S, t + 0.08 + i * 0.09, m, 1.1));
      if (count >= 3) [74, 77, 81].forEach((m, i) => boneKey(S, t + 0.26 + i * 0.08, m, 1.2));
    },
    // L'os craque, puis les éclats retombent sur la pierre
    destroy(t, count = 1) {
      for (let i = 0; i < count; i++) {
        const x = t + i * 0.07;
        burst(S, x, { f: 3400, slide: 500, q: 0.7, gain: 0.75, dur: 0.16 });
        click(S, x, 1, 900);
      }
      tone(S, t, { f: 110, slide: 38, gain: 0.55, dur: 0.35 });
      for (let i = 0; i < 5 + count * 3; i++) click(S, t + 0.14 + rand(0, 0.45), rand(0.12, 0.4));
    },
    // Histoire
    voice(t, who) {
      const f = { sacristain: 520, mousse: 1900, diseuse: 1250, borgne: 330 }[who];
      if (f) click(S, t, 0.22, f * rand(0.9, 1.12));
      else click(S, t, 0.08, 3600);
    },
    gust(t) {
      burst(S, t, { f: 260, slide: 900, q: 0.8, gain: 0.5, dur: 0.5 });
      burst(S, t + 0.3, { f: 900, slide: 220, q: 0.8, gain: 0.35, dur: 0.7 });
    },
    card(t) {
      burst(S, t, { f: 1800, slide: 4200, q: 0.8, gain: 0.35, dur: 0.12 });
      click(S, t + 0.1, 0.5, 1500);
    },
    sacrifice(t) {
      for (let i = 0; i < 4; i++) click(S, t + i * 0.05, 0.4 + i * 0.15, 700 + i * 120);
      burst(S, t + 0.22, { f: 2600, slide: 350, q: 0.7, gain: 0.8, dur: 0.2 });
      thud(S, t + 0.24, 0.7);
      tone(S, t + 0.3, { f: hz(50), gain: 0.16, dur: 1.6, type: 'triangle' });
    },
    drawer(t) {
      click(S, t, 0.9, 800);
      for (let x = 0.15; x < 0.75; x += 0.045) burst(S, t + x, { f: rand(260, 480), q: 3, gain: 0.3, dur: 0.06 });
      thud(S, t + 0.8, 0.8);
      [69, 73, 76].forEach((m, i) => musicBox(S, t + 1 + i * 0.16, m, 1));
    },
    shield(t) {
      thud(S, t, 0.5);
      for (const r of [1, 2.76, 5.4]) tone(S, t, { f: 880 * r, gain: 0.16 / r, dur: 1.1 });
    },
    farewell(t) {
      [74, 77, 81, 86].forEach((m, i) => musicBox(S, t + i * 0.32, m, 0.9));
      burst(S, t, { f: 300, slide: 1400, q: 0.8, gain: 0.16, dur: 2 });
    },
    dust(t) {
      for (let i = 0; i < 3; i++) burst(S, t + i * 0.75, { f: 1500, slide: 3200, q: 0.6, gain: 0.2, dur: 0.6 });
    },
    toll: (t) => { bell(S, t, 38, 1.8); bell(S, t + 0.02, 39, 0.7); },
    // Le décor qu'on touche : un petit bruit par sorte d'objet
    poke(t, kind) {
      if (kind === 'skull') for (let i = 0; i < 4; i++) click(S, t + i * 0.09, 0.5, 1500 + (i % 2) * 400);
      else if (kind === 'candle') burst(S, t, { f: 900, slide: 300, q: 0.5, gain: 0.35, dur: 0.35 });
      else if (kind === 'tray') { thud(S, t, 0.6); click(S, t + 0.12, 0.5, 500); thud(S, t + 0.13, 0.4); }
      else if (kind === 'crest') for (let i = 0; i < 2; i++) burst(S, t + i * 0.22, { f: 500, slide: 1200, q: 0.8, gain: 0.25, dur: 0.18 });
      else if (kind === 'stone') burst(S, t, { f: 1500, slide: 3200, q: 0.6, gain: 0.18, dur: 0.5 });
      else if (kind === 'grid') for (let i = 0; i < 3; i++) click(S, t + i * 0.05, 0.35, 2200 + i * 200);
      else tone(S, t, { f: hz(57), slide: hz(62), gain: 0.12, dur: 0.18, type: 'triangle' });
    },
    win(t) {
      [62, 65, 69, 74, 77, 81].forEach((m, i) => boneKey(S, t + i * 0.11, m, 1.1));
      [62, 66, 69, 74].forEach((m) => musicBox(S, t + 0.75, m + 12, 0.9)); // tierce majeure finale
      bell(S, t + 0.75, 62, 0.8);
    },
    lose(t) {
      [74, 73, 70, 67, 63].forEach((m, i) => boneKey(S, t + i * 0.2, m, 1));
      bell(S, t + 1.05, 38, 1.7);
      thud(S, t + 1.05, 0.9);
    },
    tie(t) {
      [69, 70, 69, 70].forEach((m, i) => boneKey(S, t + i * 0.17, m, 1));
      bell(S, t + 0.75, 57, 1);
    },
  };

  // ---------- Musique ----------
  // intensité : 0 = menus, 1 = partie, 2 = une grille est presque pleine
  function playBar(index, t, intensity) {
    const [chord, melody, voice] = SONG[index % SONG.length];
    const [bass, ...upper] = CHORDS[chord];

    // Nappe grave, continue d'une mesure à l'autre
    for (const detune of [-5, 5]) {
      const osc = node('Oscillator', { type: 'sawtooth', frequency: hz(bass), detune });
      const filter = node('BiquadFilter', { type: 'lowpass', frequency: 260 + intensity * 90 });
      const g = node('Gain', { gain: 0 });
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.07, t + BAR * 0.35);
      g.gain.setValueAtTime(0.07, t + BAR * 0.8);
      g.gain.linearRampToValueAtTime(0, t + BAR * 1.3);
      osc.connect(filter).connect(g).connect(duck);
      osc.start(t);
      osc.stop(t + BAR * 1.35);
    }

    melody.forEach((m, i) => {
      if (!m) return;
      const x = t + (i * BEAT) / 2 + rand(0, 0.012);
      const v = (i === 0 ? 1 : 0.8) * (intensity ? 0.8 : 1);
      if (voice !== 'bones') musicBox(duck, x, m, v);
      if (voice !== 'box') boneKey(duck, x, m - 12, v * 0.75);
    });

    if (intensity >= 1) {
      pizz(duck, t, bass, 1.2);
      for (const beat of [1, 2]) upper.forEach((m) => pizz(duck, t + beat * BEAT, m, 0.42));
    }
    if (intensity >= 2) {
      for (const beat of [0, 0.5]) tone(duck, t + beat * BEAT, { f: 82, slide: 40, gain: beat ? 0.22 : 0.34, dur: 0.24 }); // battement de cœur
      for (const beat of [1.5, 2, 2.5]) click(duck, t + beat * BEAT, 0.16, 2300);
    }
    if (index % 8 === 0) bell(duck, t, 38, 0.6);
    if (Math.random() < 0.5) click(duck, t + rand(0, BAR), 0.07, rand(3000, 5000)); // une bougie crépite
  }

  // Vent dans les galeries
  function startWind() {
    const src = node('BufferSource', { buffer: noise, loop: true });
    const filter = node('BiquadFilter', { type: 'bandpass', frequency: 380, Q: 2.5 });
    const g = node('Gain', { gain: 0.035 });
    for (const [rate, depth, param] of [[0.07, 170, filter.frequency], [0.11, 0.02, g.gain]]) {
      const lfo = node('Oscillator', { frequency: rate });
      lfo.connect(node('Gain', { gain: depth })).connect(param);
      lfo.start();
    }
    src.connect(filter).connect(g).connect(duck);
    src.start();
  }

  return {
    sfx,
    playBar,
    startWind,
    setVolume(name, value, t = ctx.currentTime) {
      buses[name].gain.setTargetAtTime(value, t, 0.08);
    },
    duckFor(seconds, t = ctx.currentTime) {
      duck.gain.cancelScheduledValues(t);
      duck.gain.setTargetAtTime(0.15, t, 0.1);
      duck.gain.setTargetAtTime(1, t + seconds, 0.8);
    },
  };
}

export const BAR_SECONDS = BAR;
export const SONG_BARS = SONG.length;

// ---------- Lecture en direct ----------
const AHEAD = 0.4; // on programme la musique 0,4 s à l'avance

export function initAudio(getMode) {
  let ctx = null;
  let engine = null;
  let bar = 0;
  let nextBar = 0;
  let intensity = 0;

  const enabled = () => CONFIG.sound.modes[getMode()];
  const silent = () => !enabled().music && !enabled().sfx;

  function schedule() {
    if (ctx.state !== 'running') return;
    if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.1;
    while (nextBar < ctx.currentTime + AHEAD) {
      if (enabled().music) engine.playBar(bar, nextBar, intensity);
      bar++;
      nextBar += BAR;
    }
  }

  function refresh() {
    if (!ctx) return;
    for (const name of ['music', 'sfx']) engine.setVolume(name, enabled()[name] ? CONFIG.sound[name] : 0);
    // Rien à entendre, ou onglet caché : on libère le processeur
    if (silent() || document.hidden) ctx.suspend();
    else ctx.resume();
  }

  // Les navigateurs n'autorisent le son qu'après un premier geste du joueur
  function unlock() {
    if (!ctx && !silent()) {
      ctx = new AudioContext();
      engine = createEngine(ctx);
      engine.startWind();
      setInterval(schedule, 100);
    }
    if (ctx && ctx.state !== 'running') refresh();
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(type, unlock, true);
  document.addEventListener('visibilitychange', refresh);

  const play = (name, ...args) => {
    if (ctx && enabled().sfx && !document.hidden) engine.sfx[name](ctx.currentTime + 0.01, ...args);
  };

  on('move', () => play('move'));
  on('select', () => play('select'));
  on('start', () => { intensity = 1; play('start'); });
  on('menu', () => { intensity = 0; });
  on('roll', () => play('roll'));
  on('place', ({ count }) => play('place', count));
  on('destroy', ({ count }) => play('destroy', count));
  on('turn', ({ boards }) => {
    const fullest = Math.max(...boards.map((b) => b.flat().length));
    intensity = fullest >= CONFIG.columns * CONFIG.rows - 2 ? 2 : 1;
  });
  on('gameOver', ({ outcome }) => {
    intensity = 0;
    engine?.duckFor(3);
    play(outcome);
  });
  on('trophy', () => play('win'));
  on('voice', (who) => play('voice', who));
  on('poke', ({ kind, handled }) => { if (!handled) play('poke', kind); });
  for (const name of ['sacrifice', 'card', 'gust', 'drawer', 'shield', 'farewell', 'dust', 'toll']) on(name, () => play(name));
  on('sound', () => { unlock(); refresh(); });

  // Pour les vérifications depuis la console
  return { status: () => ({ state: ctx?.state ?? 'attente', bar, intensity }) };
}
