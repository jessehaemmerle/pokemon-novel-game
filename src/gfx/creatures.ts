// Sprite-Definitionen aller Runlinge. Jede Kreatur ist eine kleine Zeichenroutine
// (blickt nach RECHTS, 2 Idle-Frames). Originale Entwürfe, komplett prozedural gezeichnet.
import { PC, ramp, hueRemap, hueRotate } from './pixel';
import { GEN_SPECS, drawGenerated } from './creaturegen';

export interface CreatureArt {
  size: number;
  draw: (c: PC, f: number) => void;
}

// Gemeinsame Rampen
const R = {
  moss: ramp('#5fa648', 5, 0.5),
  leaf: ramp('#8ccf4e', 5, 0.5),
  darkleaf: ramp('#2f7a4a', 5, 0.45),
  cream: ramp('#f1e3bd', 5, 0.4),
  bark: ramp('#8a5a36', 5, 0.45),
  coal: ramp('#3d3a48', 5, 0.4),
  ember: ramp('#f0802c', 5, 0.55),
  flame: ['#b3261e', '#e8521c', '#f79a1e', '#ffd84a', '#fff6c2'],
  red: ramp('#c8402e', 5, 0.5),
  blue: ramp('#3f8fd6', 5, 0.5),
  deep: ramp('#2c5aa8', 5, 0.5),
  aqua: ramp('#58cfd8', 5, 0.5),
  white: ramp('#e9edf2', 5, 0.35),
  wool: ramp('#f3ead8', 5, 0.36),
  pink: ramp('#f0a0a8', 5, 0.4),
  grey: ramp('#8b8f9c', 5, 0.45),
  stone: ramp('#8f8676', 5, 0.45),
  sand: ramp('#d9b66a', 5, 0.45),
  yellow: ramp('#f2cf3a', 5, 0.5),
  spark: ['#c88a12', '#f2c81e', '#ffe95a', '#fff9b8', '#ffffff'],
  ice: ramp('#a6dcf2', 5, 0.42),
  frost: ramp('#6fb4e0', 5, 0.45),
  shadow: ramp('#4a3a78', 5, 0.42),
  void: ramp('#2a2244', 5, 0.35),
  violet: ramp('#8a5ad0', 5, 0.5),
  gold: ramp('#e8b840', 5, 0.5),
  light: ['#e0a838', '#f6d860', '#fff0a0', '#fffbe0', '#ffffff'],
  brown: ramp('#a06a3c', 5, 0.45),
  tan: ramp('#d0a070', 5, 0.42),
  sky: ramp('#8cc4f0', 5, 0.42),
  teal: ramp('#2f9c8c', 5, 0.48),
  ash: ramp('#75707a', 5, 0.4),
  orange: ramp('#e8782a', 5, 0.5),
  black: ramp('#26242e', 5, 0.3),
  bone: ramp('#e6dcc0', 5, 0.38),
  storm: ramp('#5a6a8c', 5, 0.45),
  dusk: ramp('#4c3e54', 5, 0.34),
  larva: ramp('#c9d27a', 5, 0.42),
  rose: ramp('#d8486a', 5, 0.5),
  plum: ramp('#5c4668', 5, 0.4),
  cloud: ramp('#6a7088', 5, 0.42),
  amber: ramp('#d89a3c', 5, 0.48),
  toad: ramp('#a39a58', 5, 0.45),
  russet: ramp('#8f4a3a', 5, 0.4),
  ant: ramp('#9c5a34', 5, 0.45),
  pebble: ramp('#8a93a8', 5, 0.42),
};

export const ART: Record<string, CreatureArt> = {
  // ───────────────────────── Starter: Flora ─────────────────────────
  moosel: {
    size: 48,
    draw(c, f) {
      const b = f; // Atem-Versatz
      // Füße
      c.ellipse(18, 42, 4, 3, R.bark);
      c.ellipse(29, 42, 4, 3, R.bark);
      // Mooskugel-Körper
      c.ellipse(23, 31 + b, 13, 11 - b * 0.5, R.moss, { dither: 0.6 });
      // Gesicht (helle Rindenmaske)
      c.ellipse(29, 32 + b, 8, 7, R.cream);
      // Moosbüschel
      c.ellipse(13, 27 + b, 4, 3, R.leaf, { dither: 0.5 });
      c.ellipse(17, 37 + b, 3, 2, R.leaf);
      // Blattohren
      c.ellipse(18, 17 + b - f, 3, 7, R.leaf, { rot: -28 });
      c.ellipse(28, 16 + b - f, 3, 7, R.leaf, { rot: 22 });
      c.limb(18, 21 + b, 19, 14 + b - f, 1, R.darkleaf, { noSep: true });
      c.limb(28, 20 + b, 27, 13 + b - f, 1, R.darkleaf, { noSep: true });
      // Knospe
      c.ellipse(23, 19 + b, 2.5, 2.5, R.pink);
      // Gesicht
      c.eye(31, 31 + b, 'big', '#5a3a1c');
      c.px(26, 31 + b, '#14121c').px(26, 30 + b, '#14121c');
      c.px(33, 36 + b, '#9a5a44').px(32, 36 + b, '#9a5a44');
      c.px(27, 35 + b, '#f0a0a8').px(26, 35 + b, '#f0a0a8');
    },
  },
  farnhorn: {
    size: 64,
    draw(c, f) {
      const b = f;
      // Hinterbeine / Vorderbeine (hintere Ebene)
      c.limb(22, 44, 21, 57, 5, R.bark, { w1: 4 });
      c.limb(41, 44, 43, 57, 5, R.bark, { w1: 4 });
      // Körper: bemooster Rumpf
      c.ellipse(30, 38 + b, 17, 11, R.moss, { dither: 0.6 });
      c.ellipse(32, 43 + b, 12, 6, R.cream);
      // vordere Beine
      c.limb(16, 44, 14, 58, 5, R.bark, { w1: 4 });
      c.limb(36, 45, 37, 58, 5, R.bark, { w1: 4 });
      c.rect(12, 58, 5, 2, '#4a3020').rect(35, 58, 5, 2, '#4a3020').rect(19, 57, 5, 2, '#4a3020').rect(41, 57, 5, 2, '#4a3020');
      // Schweif-Farn
      c.ellipse(11, 33 + b, 6, 3, R.leaf, { rot: 35, dither: 0.5 });
      // Hals + Kopf
      c.limb(42, 36 + b, 48, 25 + b, 8, R.moss, { w1: 7 });
      c.ellipse(50, 22 + b, 8, 6.5, R.cream);
      c.ellipse(56, 24 + b, 4, 3.5, R.cream);
      c.px(59, 23 + b, '#3a2418').px(59, 24 + b, '#3a2418');
      // Farnwedel-Geweih
      c.limb(47, 17 + b, 40, 5 + b - f, 2, R.darkleaf);
      c.limb(51, 16 + b, 53, 3 + b - f, 2, R.darkleaf);
      for (let i = 0; i < 4; i++) {
        c.ellipse(45 - i * 1.8, 14 + b - i * 2.6 - f, 3.4 - i * 0.4, 1.6, R.leaf, { rot: 30, noSep: true });
        c.ellipse(42 - i * 1.8, 12 + b - i * 2.4 - f, 3.2 - i * 0.4, 1.5, R.leaf, { rot: -40, noSep: true });
        c.ellipse(54 + i * 0.4, 13 + b - i * 2.8 - f, 3.2 - i * 0.4, 1.5, R.leaf, { rot: -30, noSep: true });
        c.ellipse(50 + i * 0.6, 12 + b - i * 2.8 - f, 3.2 - i * 0.4, 1.5, R.leaf, { rot: 35, noSep: true });
      }
      // Rückenmoos + Blüten
      c.ellipse(24, 29 + b, 9, 4, R.leaf, { dither: 0.6 });
      c.ellipse(20, 27 + b, 2, 2, R.pink).ellipse(29, 26 + b, 2, 2, R.pink);
      // Ohr + Auge
      c.ellipse(44, 19 + b, 2.5, 4, R.leaf, { rot: -50 });
      c.eye(51, 21 + b, 'big', '#5a3a1c');
    },
  },

  // ───────────────────────── Starter: Glut ─────────────────────────
  zuendel: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Schweif mit Kohlekeule
      c.limb(15, 38 + b, 8, 36, 4, R.coal, { w1: 3 });
      c.ellipse(6, 34 - f, 4, 3.5, R.ash);
      c.px(5, 33 - f, '#f79a1e').px(7, 35 - f, '#e8521c');
      // Glutkamm auf dem Rücken
      c.ellipse(15, 28 + b - f, 2.5, 4 + f, R.flame, { glow: true, rot: -25 });
      c.ellipse(13, 33 + b, 2, 3, R.flame, { glow: true, rot: -40 });
      // Füße
      c.ellipse(19, 43, 4, 2.5, R.coal);
      c.ellipse(28, 43, 4, 2.5, R.coal);
      // Körper
      c.ellipse(22, 34 + b, 8, 9, R.coal);
      c.ellipse(25, 36 + b, 5, 6, R.ember);
      // Arme
      c.limb(28, 33 + b, 32, 37 + b, 3, R.coal);
      // Kopf
      c.ellipse(27, 22 + b, 10, 8.5, R.coal);
      c.ellipse(32, 25 + b, 6, 4.5, R.ember);
      // Ohren (spitz, innen glühend)
      c.poly([[18, 18 + b], [15, 6 + b], [23, 14 + b]], R.coal);
      c.poly([[27, 14 + b], [30, 3 + b], [34, 15 + b]], R.coal);
      c.poly([[19, 15 + b], [17, 9 + b], [21, 14 + b]], R.flame, { noSep: true });
      c.poly([[29, 13 + b], [30, 7 + b], [32, 14 + b]], R.flame, { noSep: true });
      // Glutrisse
      c.px(20, 31 + b, '#f79a1e').px(19, 32 + b, '#f79a1e').px(18, 36 + b, '#e8521c').px(22, 19 + b, '#f79a1e');
      // Gesicht
      c.eye(31, 21 + b, 'fierce', '#f79a1e');
      c.px(36, 25 + b, '#14121c');
      c.px(33, 28 + b, '#5a2418').px(34, 28 + b, '#5a2418').px(35, 27 + b, '#5a2418');
      c.px(33, 29 + b, '#fff6e0');
    },
  },
  brandur: {
    size: 64,
    draw(c, f) {
      const b = f;
      // Schweif mit Schlackekeule
      c.limb(18, 44 + b, 8, 42, 7, R.coal, { w1: 5 });
      c.ellipse(6, 39 - f, 6, 5, R.ash);
      c.px(4, 37 - f, '#f79a1e').px(7, 41 - f, '#e8521c').px(8, 37 - f, '#ffd84a');
      // hintere Beine
      c.limb(22, 46, 20, 57, 7, R.coal, { w1: 6 });
      c.limb(40, 46, 42, 57, 6, R.coal, { w1: 5 });
      // Rumpf
      c.ellipse(29, 40 + b, 15, 11, R.coal);
      c.ellipse(32, 45 + b, 10, 5, R.ember);
      // vordere Beine + Krallen
      c.limb(17, 47, 15, 58, 7, R.coal, { w1: 6 });
      c.limb(36, 47, 37, 58, 6, R.coal, { w1: 5 });
      c.rect(12, 59, 7, 2, '#e6dcc0').rect(34, 59, 6, 2, '#e6dcc0').rect(18, 58, 5, 1, '#e6dcc0').rect(40, 58, 5, 1, '#e6dcc0');
      // Glutmähne entlang des Rückens
      for (let i = 0; i < 5; i++) {
        c.ellipse(18 + i * 6, 29 + b - (i % 2) * 2 - f * (i % 2), 3.5, 5.5, R.flame, { glow: true, rot: -15 + i * 6 });
      }
      // Hals + Kopf
      c.limb(41, 37 + b, 47, 27 + b, 10, R.coal, { w1: 9 });
      c.ellipse(49, 23 + b, 9, 8, R.coal);
      c.ellipse(56, 26 + b, 6, 4.5, R.coal);
      c.ellipse(55, 28 + b, 5, 2.5, R.ember);
      // Hörner
      c.limb(45, 17 + b, 39, 8 + b, 4, R.bone, { w1: 1 });
      c.limb(51, 15 + b, 50, 5 + b, 4, R.bone, { w1: 1 });
      // Gesicht
      c.eye(52, 21 + b, 'fierce', '#ffd84a', 1);
      c.px(60, 24 + b, '#f79a1e').px(60, 25 + b, '#14121c');
      c.rect(54, 30 + b, 5, 1, '#3a1a14');
      c.px(55, 31 + b, '#fff6e0').px(58, 31 + b, '#fff6e0');
      // Risse
      c.px(26, 37 + b, '#f79a1e').px(27, 38 + b, '#f79a1e').px(28, 38 + b, '#e8521c').px(21, 41 + b, '#f79a1e').px(22, 42 + b, '#e8521c');
    },
  },

  // ───────────────────────── Starter: Flut ─────────────────────────
  tropfel: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Schwanzflosse
      c.limb(14, 36 + b, 8, 34 - f, 5, R.blue, { w1: 3 });
      c.poly([[9, 34 - f], [2, 27 - f], [4, 35 - f], [2, 41 - f]], R.aqua);
      // Paddelfüße
      c.ellipse(20, 43, 5, 2.5, R.deep);
      c.ellipse(30, 43, 5, 2.5, R.deep);
      // Tropfenkörper
      c.ellipse(24, 32 + b, 12, 11, R.blue);
      c.poly([[17, 25 + b], [24, 9 + b - f], [31, 25 + b]], R.blue, { noSep: true });
      c.ellipse(24, 14 + b - f, 2, 2, R.aqua, { noSep: true });
      // Bauch
      c.ellipse(28, 35 + b, 7, 7, R.white);
      // Seitenflosse
      c.ellipse(16, 32 + b, 4, 2.5, R.aqua, { rot: 30 });
      // Glanzlicht
      c.px(19, 24 + b, '#e4f6ff').px(20, 23 + b, '#e4f6ff').px(20, 24 + b, '#e4f6ff');
      // Gesicht
      c.eye(30, 29 + b, 'big', '#1c3f8a');
      c.px(24, 29 + b, '#14121c').px(24, 28 + b, '#14121c').px(24, 30 + b, '#14121c');
      c.px(31, 35 + b, '#1c3f8a').px(32, 35 + b, '#1c3f8a').px(33, 34 + b, '#1c3f8a');
      c.px(26, 33 + b, '#f0a0a8').px(27, 33 + b, '#f0a0a8');
    },
  },
  wogenar: {
    size: 64,
    draw(c, f) {
      const b = f;
      // langer Schweif mit Wellenflosse
      c.limb(20, 46 + b, 9, 50, 8, R.blue, { w1: 5 });
      c.limb(9, 50, 5, 40 - f, 5, R.blue, { w1: 3 });
      c.poly([[6, 40 - f], [1, 28 - f], [8, 33 - f], [13, 27 - f], [10, 40 - f]], R.aqua);
      // hintere Beine
      c.limb(25, 48, 23, 57, 6, R.deep, { w1: 5 });
      c.limb(41, 48, 43, 57, 6, R.deep, { w1: 5 });
      // Rumpf
      c.ellipse(30, 41 + b, 15, 11, R.blue);
      c.ellipse(33, 46 + b, 11, 6, R.white);
      // Rückenkamm (Wellenkämme)
      for (let i = 0; i < 4; i++) {
        c.poly([[17 + i * 7, 33 + b], [20 + i * 7, 22 + b - f * (i % 2) - (i === 1 || i === 2 ? 2 : 0)], [25 + i * 7, 33 + b]], R.aqua);
      }
      // vordere Beine
      c.limb(19, 49, 17, 58, 6, R.deep, { w1: 5 });
      c.limb(37, 49, 38, 58, 6, R.deep, { w1: 5 });
      c.ellipse(16, 59, 5, 2, R.aqua).ellipse(39, 59, 5, 2, R.aqua);
      // Hals + Kopf
      c.limb(42, 38 + b, 48, 27 + b, 10, R.blue, { w1: 9 });
      c.limb(45, 40 + b, 50, 30 + b, 5, R.white, { noSep: true });
      c.ellipse(50, 23 + b, 9, 8, R.blue);
      c.ellipse(56, 26 + b, 5.5, 4.5, R.blue);
      c.ellipse(55, 28 + b, 5, 2.5, R.white);
      // Kopfflossen
      c.poly([[44, 20 + b], [35, 12 + b - f], [41, 22 + b], [36, 24 + b], [44, 26 + b]], R.aqua);
      c.poly([[48, 16 + b], [47, 6 + b - f], [53, 15 + b]], R.aqua);
      // Gesicht
      c.eye(52, 21 + b, 'big', '#1c3f8a', 1);
      c.px(60, 25 + b, '#14121c');
      c.rect(55, 30 + b, 4, 1, '#1c3f8a');
      c.px(28, 36 + b, '#e4f6ff').px(29, 35 + b, '#e4f6ff').px(27, 37 + b, '#e4f6ff');
    },
  },

  // ───────────────────────── Wild: Wollwesen ─────────────────────────
  wuschel: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Stummelbeine
      c.limb(15, 38, 15, 43, 4, R.russet);
      c.limb(22, 39, 22, 43, 4, R.russet);
      c.limb(29, 39, 29, 43, 4, R.russet);
      c.limb(34, 38, 34, 43, 4, R.russet);
      // Puschelschwanz
      c.ellipse(8, 31 + b, 4, 4, R.wool, { dither: 0.5 });
      // Wollkugel aus Büscheln
      c.ellipse(21, 29 + b, 13, 11.5, R.wool, { dither: 0.5 });
      c.ellipse(12, 23 + b, 5, 4.5, R.wool, { dither: 0.4 });
      c.ellipse(19, 18 + b, 6, 5, R.wool, { dither: 0.4 });
      c.ellipse(27, 18 + b, 5.5, 4.5, R.wool, { dither: 0.4 });
      c.ellipse(12, 35 + b, 5, 4, R.wool, { dither: 0.4 });
      c.ellipse(21, 39 + b, 6, 3.5, R.wool, { dither: 0.4 });
      c.ellipse(29, 38 + b, 5, 3.5, R.wool, { dither: 0.4 });
      // dunkles Gesicht + Ohr
      c.ellipse(34, 30 + b, 7, 7.5, R.russet);
      c.ellipse(28, 28 + b, 3.5, 2, R.russet, { rot: 25 });
      // Stirnwolle
      c.ellipse(32, 22 + b, 5.5, 4, R.wool, { dither: 0.4 });
      // gedrehte Hörnchen
      c.ellipse(26, 15 + b - f, 3, 3, R.amber);
      c.px(26, 15 + b - f, '#7a5230').px(27, 15 + b - f, '#7a5230');
      c.ellipse(36, 17 + b - f, 2.5, 2.5, R.amber);
      c.px(36, 17 + b - f, '#7a5230');
      // Gesicht
      c.eye(35, 29 + b, 'big', '#c88a2c');
      c.px(40, 32 + b, '#f0a0a8').px(40, 33 + b, '#f0a0a8');
      c.px(38, 35 + b, '#14121c').px(39, 35 + b, '#14121c');
    },
  },
  wollwucht: {
    size: 64,
    draw(c, f) {
      const b = f;
      // hintere Beine
      c.limb(17, 46, 16, 57, 6, R.russet, { w1: 5 });
      c.limb(37, 47, 38, 57, 6, R.russet, { w1: 5 });
      // Wollrumpf
      c.ellipse(26, 37 + b, 19, 14, R.wool, { dither: 0.5 });
      c.ellipse(9, 34 + b, 6, 6, R.wool, { dither: 0.4 });
      c.ellipse(13, 26 + b, 6, 5, R.wool, { dither: 0.4 });
      c.ellipse(22, 22 + b, 7, 5.5, R.wool, { dither: 0.4 });
      c.ellipse(32, 23 + b, 6, 5, R.wool, { dither: 0.4 });
      c.ellipse(11, 43 + b, 6, 5, R.wool, { dither: 0.4 });
      c.ellipse(24, 49 + b, 8, 4, R.wool, { dither: 0.4 });
      c.ellipse(35, 48 + b, 6, 4, R.wool, { dither: 0.4 });
      // vordere Beine + Hufe
      c.limb(23, 49, 22, 58, 6, R.russet, { w1: 5 });
      c.limb(43, 48, 44, 58, 6, R.russet, { w1: 5 });
      c.rect(19, 58, 6, 2, '#4a241c').rect(41, 58, 6, 2, '#4a241c').rect(13, 57, 6, 2, '#4a241c').rect(35, 57, 6, 2, '#4a241c');
      // Kopf
      c.ellipse(50, 35 + b, 8, 9, R.russet);
      c.ellipse(55, 40 + b, 5, 4.5, R.russet);
      // Wollkragen
      c.ellipse(42, 38 + b, 5, 7, R.wool, { dither: 0.4 });
      c.ellipse(46, 25 + b, 7, 5, R.wool, { dither: 0.4 });
      // großes Spiralhorn
      c.ellipse(43, 26 + b, 9.5, 9.5, R.amber);
      c.ellipse(43, 27 + b, 6.5, 6.5, R.brown);
      c.ellipse(44, 27 + b, 3.8, 3.8, R.amber);
      c.px(44, 27 + b, '#5a3a1c').px(45, 27 + b, '#5a3a1c').px(44, 28 + b, '#5a3a1c');
      c.limb(50, 33 + b, 55, 29 + b, 3.5, R.amber, { w1: 1.5 });
      // Gesicht
      c.eye(53, 34 + b, 'fierce', '#c88a2c');
      c.px(59, 39 + b, '#f0a0a8').px(59, 40 + b, '#f0a0a8');
      c.rect(55, 43 + b, 4, 1, '#14121c');
    },
  },

  // ───────────────────────── Sturm: Vögel ─────────────────────────
  pieplo: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Schwanzfedern
      c.poly([[14, 32 + b], [5, 28 + b - f], [8, 33 + b], [4, 38 + b - f], [14, 38 + b]], R.frost);
      // Füße
      c.limb(21, 40, 20, 43, 2, R.orange);
      c.limb(28, 40, 29, 43, 2, R.orange);
      c.rect(19, 43, 4, 1, '#c85a1c').rect(28, 43, 4, 1, '#c85a1c');
      // Körper
      c.ellipse(24, 30 + b, 11.5, 11, R.sky);
      c.ellipse(27, 34 + b, 7.5, 7, R.white);
      // Flügelchen
      c.ellipse(17, 31 + b + f, 5, 7, R.frost, { rot: -20 });
      // Windwirbel-Schopf
      c.limb(23, 20 + b, 18, 13 + b - f, 3, R.white, { w1: 2 });
      c.limb(18, 13 + b - f, 23, 8 + b - f, 2, R.white);
      c.limb(23, 8 + b - f, 28, 11 + b - f, 2, R.white, { w1: 1.5 });
      c.limb(28, 11 + b - f, 25, 14 + b - f, 1.5, R.white, { w1: 1 });
      // Schnabel
      c.poly([[34, 28 + b], [41, 31 + b], [34, 33 + b]], R.yellow);
      // Gesicht
      c.eye(30, 27 + b, 'big', '#2c5aa8');
      c.px(31, 33 + b, '#f0a0a8').px(32, 33 + b, '#f0a0a8');
    },
  },
  boeenschwinge: {
    size: 64,
    draw(c, f) {
      const b = f;
      const w = f * 3;
      // hintere Schwinge
      c.poly([[27, 30 + b], [13, 19 - w], [4, 25 - w], [12, 27], [8, 33], [21, 35 + b]], R.frost);
      // Schwanzfedern
      c.poly([[24, 42 + b], [5, 54], [11, 55], [14, 51], [15, 58], [21, 54], [22, 59], [31, 47 + b]], R.sky);
      // Beine
      c.limb(31, 48, 31, 57, 2, R.orange);
      c.limb(37, 47, 39, 57, 2, R.orange);
      c.rect(30, 58, 5, 1, '#c85a1c').rect(38, 58, 5, 1, '#c85a1c');
      // Körper
      c.ellipse(34, 38 + b, 9, 13, R.sky, { rot: 30 });
      c.ellipse(37, 41 + b, 5.5, 9, R.white, { rot: 30 });
      // Hals + Kopf
      c.limb(40, 29 + b, 44, 21 + b, 7, R.sky, { w1: 6 });
      c.ellipse(46, 18 + b, 6.5, 6, R.sky);
      c.ellipse(48, 21 + b, 4, 3, R.white, { noSep: true });
      // Schopf
      c.poly([[43, 14 + b], [32, 9 + b - f], [41, 19 + b]], R.white);
      // Schnabel
      c.poly([[51, 17 + b], [61, 21 + b], [51, 22 + b]], R.yellow);
      // vordere Sichelschwinge
      c.poly([[37, 32 + b], [32, 8 - w], [21, 5 - w], [9, 13 - w], [19, 15 - w], [25, 23 - w * 0.5], [24, 35 + b], [30, 41 + b]], R.sky);
      c.poly([[21, 5 - w], [9, 13 - w], [19, 15 - w], [24, 9 - w]], R.white, { noSep: true });
      c.limb(33, 12 - w, 29, 36 + b, 1, R.frost, { noSep: true });
      // Gesicht
      c.eye(47, 17 + b, 'fierce', '#2c5aa8');
    },
  },

  // ───────────────────────── Flora: Käfer ─────────────────────────
  krabbelik: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Blattsegel (wird aufrecht über dem Rücken getragen)
      c.poly([[13, 30 + b], [9, 16 + b - f], [16, 7 + b - f], [27, 6 + b - f], [31, 13 + b - f], [27, 17 + b - f], [30, 22 + b - f], [25, 30 + b]], R.leaf, { dither: 0.5 });
      c.limb(19, 30 + b, 21, 9 + b - f, 1, R.darkleaf, { noSep: true });
      c.limb(20, 22 + b - f, 14, 17 + b - f, 1, R.darkleaf, { noSep: true });
      c.limb(20, 17 + b - f, 26, 12 + b - f, 1, R.darkleaf, { noSep: true });
      c.limb(20, 25 + b - f, 26, 22 + b - f, 1, R.darkleaf, { noSep: true });
      // Beinchen
      c.limb(13, 40, 10, 44, 2, R.bark);
      c.limb(21, 41, 20, 44, 2, R.bark);
      c.limb(28, 41, 30, 44, 2, R.bark);
      // dreigliedriger Körper
      c.ellipse(12, 36 + b, 6, 5.5, R.ant);
      c.ellipse(21, 37, 5, 4.5, R.ant);
      c.ellipse(28, 36 + b, 4.5, 4.5, R.ant);
      c.px(11, 33 + b, '#f2cf3a').px(13, 38 + b, '#f2cf3a').px(9, 36 + b, '#f2cf3a');
      // Kopf
      c.ellipse(35, 33 + b, 7, 6.5, R.ant);
      // Fühler (halten das Blatt)
      c.limb(34, 27 + b, 29, 21 + b - f, 1, R.bark, { noSep: true });
      c.limb(38, 28 + b, 42, 22 + b - f, 1, R.bark, { noSep: true });
      c.px(43, 21 + b - f, '#8ccf4e');
      // Gesicht + Kiefer
      c.eye(37, 32 + b, 'big', '#3a6a1c');
      c.px(41, 36 + b, '#4a2a18').px(42, 37 + b, '#4a2a18').px(40, 38 + b, '#4a2a18');
    },
  },
  dornspinner: {
    size: 64,
    draw(c, f) {
      const b = f;
      // Beine (zweigliedrig)
      for (const [x, k] of [[19, -6], [30, -1], [40, 4]] as const) {
        c.limb(x, 46, x + k, 51, 4, R.black, { w1: 3 });
        c.limb(x + k, 51, x + k + (k < 0 ? -1 : 1), 58, 3, R.black, { w1: 2 });
      }
      // Unterleib
      c.ellipse(29, 45 + b, 16, 6, R.black);
      // Dornenpanzer
      c.ellipse(27, 35 + b, 18, 13, R.darkleaf, { dither: 0.5 });
      c.limb(11, 40 + b, 43, 31 + b, 1, ['#1c4a30'], { noSep: true });
      // Rosendornen
      const tops = [[12, 29], [19, 24], [27, 22], [35, 23], [41, 27]];
      tops.forEach(([x, y], i) => {
        c.poly([[x - 3, y + 4 + b], [x + (i - 2), y - 8 + b - f * (i % 2)], [x + 3, y + 4 + b]], R.rose);
        c.px(x + (i - 2), y - 7 + b - f * (i % 2), '#fff0e0');
      });
      // Knospen
      c.ellipse(20, 36 + b, 2.5, 2.5, R.pink);
      c.ellipse(32, 33 + b, 2.5, 2.5, R.pink);
      c.ellipse(26, 41 + b, 2, 2, R.pink);
      // Kopf
      c.ellipse(48, 42 + b, 8, 7, R.black);
      // Zangen
      c.limb(52, 38 + b, 59, 33 + b - f, 4, R.rose, { w1: 2 });
      c.limb(59, 33 + b - f, 62, 38 + b - f, 2, R.rose, { w1: 1 });
      c.limb(53, 46 + b, 60, 48 + b + f, 4, R.rose, { w1: 2 });
      c.limb(60, 48 + b + f, 62, 43 + b + f, 2, R.rose, { w1: 1 });
      // Gesicht
      c.eye(49, 40 + b, 'fierce', '#f2cf3a');
    },
  },

  // ───────────────────────── Funke: Leuchtinsekten ─────────────────────────
  fuenkchen: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Leuchtkugel
      c.ellipse(13, 31 + b, 9 + f * 0.6, 9 + f * 0.6, R.spark, { glow: true });
      c.px(9, 26 + b, '#ffffff').px(10, 25 + b, '#ffffff');
      // Beinchen
      c.limb(22, 39, 21, 43, 2, R.black);
      c.limb(27, 40, 27, 43, 2, R.black);
      c.limb(32, 39, 33, 43, 2, R.black);
      // Körper
      c.ellipse(26, 34 + b, 7, 6, R.plum);
      c.rect(23, 31 + b, 1, 6, '#f2c81e').rect(27, 30 + b, 1, 7, '#f2c81e');
      // Flügelstummel
      c.ellipse(23, 26 + b - f, 6, 3, R.ice, { rot: -25 });
      // Kopf
      c.ellipse(34, 30 + b, 7, 6.5, R.plum);
      // Fühler mit Leuchtspitzen
      c.limb(33, 24 + b, 31, 18 + b - f, 1, R.black, { noSep: true });
      c.ellipse(31, 16 + b - f, 2, 2, R.spark, { glow: true });
      c.limb(38, 25 + b, 41, 20 + b - f, 1, R.black, { noSep: true });
      c.ellipse(42, 18 + b - f, 2, 2, R.spark, { glow: true });
      // Gesicht
      c.eye(36, 29 + b, 'big', '#f2c81e');
      c.px(39, 34 + b, '#14121c').px(40, 33 + b, '#14121c');
      c.px(33, 33 + b, '#ffe95a').px(32, 33 + b, '#ffe95a');
    },
  },
  glimmfalter: {
    size: 64,
    draw(c, f) {
      const b = f;
      const w = f * 3;
      // hinterer Flügel
      c.poly([[31, 34 + b], [22, 10 + w], [9, 16 + w], [9, 30], [21, 38 + b]], R.shadow);
      // Unterflügel
      c.poly([[29, 38 + b], [10, 40], [5, 52 - w], [18, 57 - w], [31, 47 + b]], R.violet);
      c.ellipse(13, 48 - w * 0.5, 3, 3, R.spark, { glow: true });
      // Oberflügel
      c.poly([[33, 34 + b], [31, 7 + w], [15, 4 + w], [4, 16 + w], [10, 32], [25, 40 + b]], R.violet);
      // Leuchtmuster
      c.ellipse(17, 16 + w, 5.5, 5.5, R.spark, { glow: true });
      c.ellipse(17, 16 + w, 2, 2, R.void, { noSep: true });
      c.ellipse(11, 26 + w * 0.5, 2.5, 2.5, R.spark, { glow: true });
      c.limb(25, 10 + w, 22, 20 + w * 0.6, 1.5, R.spark, { glow: true });
      c.limb(22, 20 + w * 0.6, 27, 24 + w * 0.4, 1.5, R.spark, { glow: true });
      c.limb(27, 24 + w * 0.4, 25, 33 + b, 1.5, R.spark, { glow: true });
      // Hinterleib
      c.ellipse(33, 47 + b, 5, 9, R.plum, { rot: 20 });
      c.rect(29, 46 + b, 7, 1, '#f2c81e').rect(28, 50 + b, 6, 1, '#f2c81e');
      // Beinchen
      c.limb(39, 42 + b, 45, 47 + b, 1.5, R.black);
      c.limb(41, 39 + b, 48, 42 + b, 1.5, R.black);
      // Pelzkragen
      c.ellipse(37, 36 + b, 7, 7, R.yellow, { dither: 0.6 });
      // Kopf
      c.ellipse(43, 28 + b, 6.5, 6, R.plum);
      // gefiederte Fühler
      c.limb(41, 23 + b, 38, 10 + b - f, 1.5, R.yellow);
      c.limb(46, 23 + b, 53, 11 + b - f, 1.5, R.yellow);
      for (let i = 0; i < 3; i++) {
        c.px(37 + i, 12 + b - f + i * 3, '#ffe95a').px(41 - i, 13 + b - f + i * 3, '#ffe95a');
        c.px(54 - i, 13 + b - f + i * 3, '#ffe95a').px(50 - i, 12 + b - f + i * 3, '#ffe95a');
      }
      // Gesicht
      c.eye(45, 27 + b, 'big', '#f2c81e', 1);
    },
  },

  // ───────────────────────── Erde: Steinträger ─────────────────────────
  kieselkroete: {
    size: 48,
    draw(c, f) {
      const b = f;
      // gefaltetes Hinterbein
      c.ellipse(10, 38, 6, 5.5, R.toad);
      c.ellipse(9, 43, 6, 2, R.toad);
      // Körper
      c.ellipse(21, 34 + b, 14, 9.5, R.toad);
      c.ellipse(25, 39 + b, 9, 4.5, R.cream);
      // Vorderbein
      c.limb(30, 37 + b, 31, 42, 4, R.toad, { w1: 3 });
      c.ellipse(33, 43, 4.5, 2, R.toad);
      // Kopf
      c.ellipse(33, 30 + b, 8.5, 7, R.toad);
      // Kehlsack
      c.ellipse(36, 36 + b, 4 + f, 3 + f * 0.5, R.cream);
      // Augenwulst
      c.ellipse(32, 23 + b, 4.5, 4.5, R.toad);
      // Kiesel auf dem Rücken
      c.ellipse(11, 29 + b, 4.5, 4, R.pebble);
      c.ellipse(19, 24 + b, 5.5, 4.5, R.pebble);
      c.ellipse(26, 26 + b, 3.5, 3, R.pebble);
      c.ellipse(16, 31 + b, 3, 2.5, R.pebble);
      // Warzen
      c.px(22, 33 + b, '#6a6434').px(27, 31 + b, '#6a6434').px(14, 36 + b, '#6a6434');
      // Gesicht
      c.eye(32, 23 + b, 'big', '#c88a2c');
      c.rect(34, 32 + b, 7, 1, '#3a3420');
      c.px(41, 31 + b, '#3a3420').px(39, 28 + b, '#3a3420');
    },
  },
  geroellpanzer: {
    size: 64,
    draw(c, f) {
      const b = f;
      // Schwanz
      c.limb(10, 44 + b, 4, 49, 5, R.toad, { w1: 2 });
      // hintere Beine
      c.limb(16, 46, 15, 57, 8, R.toad, { w1: 7 });
      c.limb(38, 47, 39, 57, 7, R.toad, { w1: 6 });
      // Bauchplatte
      c.ellipse(28, 46 + b, 17, 6, R.cream);
      // Geröllpanzer
      c.ellipse(27, 35 + b, 19, 14, R.pebble, { dither: 0.5 });
      c.ellipse(14, 37 + b, 6, 6, R.stone);
      c.ellipse(24, 29 + b, 7, 6, R.pebble);
      c.ellipse(35, 30 + b, 6.5, 6, R.stone);
      c.ellipse(27, 40 + b, 6, 5, R.stone);
      c.ellipse(39, 40 + b, 4.5, 4.5, R.pebble);
      c.ellipse(18, 44 + b, 5, 3.5, R.pebble);
      // Kristallspitzen
      c.poly([[15, 28 + b], [15, 17 + b - f], [21, 27 + b]], R.teal);
      c.poly([[20, 25 + b], [26, 5 + b - f], [31, 24 + b]], R.aqua);
      c.poly([[29, 25 + b], [35, 13 + b - f], [37, 26 + b]], R.teal);
      c.px(25, 11 + b - f, '#e4fbff').px(25, 12 + b - f, '#e4fbff').px(24, 14 + b - f, '#e4fbff');
      // vordere Beine + Krallen
      c.limb(22, 49, 21, 58, 8, R.toad, { w1: 7 });
      c.limb(43, 48, 44, 58, 7, R.toad, { w1: 6 });
      c.rect(18, 59, 7, 2, '#e6dcc0').rect(41, 59, 7, 2, '#e6dcc0');
      // Hals + Kopf
      c.limb(44, 42 + b, 50, 40 + b, 8, R.toad);
      c.ellipse(52, 39 + b, 7.5, 6.5, R.toad);
      c.poly([[57, 37 + b], [62, 41 + b], [57, 44 + b]], R.toad);
      // Gesicht
      c.eye(53, 37 + b, 'fierce', '#c88a2c');
      c.rect(54, 43 + b, 6, 1, '#3a3420');
    },
  },

  // ───────────────────────── Frost: Schneewesen ─────────────────────────
  floeckel: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Puschelschwanz
      c.ellipse(11, 37 + b, 4.5, 4.5, R.white, { dither: 0.4 });
      // Pfoten
      c.ellipse(19, 43, 4.5, 2.5, R.frost);
      c.ellipse(29, 43, 4.5, 2.5, R.frost);
      // Körper
      c.ellipse(22, 35 + b, 10, 9, R.white, { dither: 0.4 });
      // Kopf
      c.ellipse(28, 24 + b, 10.5, 9, R.white, { dither: 0.4 });
      // Ohren
      c.ellipse(20, 15 + b, 3.5, 4, R.white, { rot: -20 });
      c.ellipse(20, 16 + b, 1.5, 2, R.frost, { noSep: true, rot: -20 });
      c.ellipse(33, 14 + b, 3.5, 4, R.white, { rot: 15 });
      c.ellipse(33, 15 + b, 1.5, 2, R.frost, { noSep: true });
      // Schnauze
      c.ellipse(35, 28 + b, 4.5, 3.5, R.white);
      c.px(38, 27 + b, '#2c5aa8').px(39, 27 + b, '#2c5aa8');
      c.px(37, 30 + b, '#2c5aa8');
      // Eiskristall auf der Stirn
      c.poly([[28, 8 + b - f], [32, 15 + b], [28, 21 + b], [24, 15 + b]], R.ice);
      c.px(27, 13 + b, '#ffffff').px(28, 12 + b, '#ffffff');
      // Ärmchen
      c.limb(27, 35 + b, 31, 39 + b, 3.5, R.white);
      c.px(31, 40 + b, '#6fb4e0').px(32, 39 + b, '#6fb4e0');
      // Gesicht
      c.eye(31, 24 + b, 'big', '#3f8fd6');
      c.px(26, 28 + b, '#a6dcf2').px(27, 28 + b, '#a6dcf2');
    },
  },
  firnpranke: {
    size: 64,
    draw(c, f) {
      const b = f;
      // Kristallkeulen-Schweif
      c.limb(11, 38 + b, 5, 34 - f, 5, R.white, { w1: 3 });
      c.poly([[5, 28 - f], [9, 33 - f], [5, 38 - f], [1, 33 - f]], R.ice);
      // hintere Beine
      c.limb(16, 45, 15, 56, 9, R.white, { w1: 8 });
      c.limb(37, 46, 38, 56, 8, R.white, { w1: 7 });
      c.ellipse(14, 57, 5, 2, R.frost).ellipse(38, 57, 5, 2, R.frost);
      // Rumpf + Schulterbuckel
      c.ellipse(27, 38 + b, 18, 13, R.white, { dither: 0.4 });
      c.ellipse(35, 30 + b, 10, 8, R.white, { dither: 0.4 });
      // Rückeneis
      c.poly([[12, 30 + b], [14, 19 + b - f], [19, 28 + b]], R.ice);
      c.poly([[19, 27 + b], [24, 13 + b - f], [28, 25 + b]], R.ice);
      // Gletscher-Schulterplatte
      c.poly([[27, 26 + b], [38, 21 + b], [44, 30 + b], [39, 38 + b], [29, 36 + b]], R.frost);
      c.limb(31, 28 + b, 39, 25 + b, 1, ['#e4f6ff'], { noSep: true });
      c.limb(32, 33 + b, 38, 34 + b, 1, ['#3f8fd6'], { noSep: true });
      // vordere Beine + Pranken
      c.limb(23, 48, 22, 57, 9, R.white, { w1: 8 });
      c.limb(44, 46, 45, 57, 9, R.white, { w1: 8 });
      c.ellipse(22, 58, 6, 2.5, R.frost).ellipse(46, 58, 6, 2.5, R.frost);
      // Eisklauen
      for (let i = 0; i < 3; i++) {
        c.rect(48 + i * 2, 59, 1, 3, '#d8f2ff');
        c.rect(24 + i * 2, 59, 1, 3, '#d8f2ff');
      }
      // Kopf
      c.ellipse(49, 31 + b, 9, 8, R.white);
      c.ellipse(56, 34 + b, 5.5, 4.5, R.white);
      // Kristallhörner
      c.poly([[43, 26 + b], [41, 14 + b - f], [48, 23 + b]], R.ice);
      c.poly([[49, 23 + b], [52, 13 + b - f], [55, 25 + b]], R.ice);
      // Gesicht
      c.eye(51, 29 + b, 'fierce', '#3f8fd6');
      c.rect(60, 32 + b, 2, 2, '#1c3f8a');
      c.rect(56, 37 + b, 4, 1, '#1c3f8a');
    },
  },

  // ───────────────────────── Schatten: Rissgeborene ─────────────────────────
  schemel: {
    size: 48,
    draw(c, f) {
      const b = -f;
      // Schweifwisch
      c.limb(22, 31 + b, 15, 41 + f, 9, R.shadow, { w1: 3 });
      c.limb(15, 41 + f, 9, 39 + f, 3, R.shadow, { w1: 1 });
      // Flammenkörper
      c.ellipse(25, 25 + b, 11, 10.5, R.shadow);
      c.poly([[16, 21 + b], [12, 9 + b + f], [21, 16 + b]], R.shadow);
      c.poly([[20, 17 + b], [25, 3 + b], [30, 16 + b]], R.shadow);
      c.poly([[29, 17 + b], [35, 9 + b + f], [35, 20 + b]], R.shadow);
      // Ärmchen
      c.ellipse(36, 34 + b, 3.5, 2.5, R.void);
      c.ellipse(19, 36 + b, 3, 2, R.void);
      // Risskern (violetter Splitter in der Brust)
      c.poly([[27, 30 + b], [30, 27 + b], [33, 30 + b], [30, 35 + b]], R.violet);
      c.px(30, 29 + b, '#f0d8ff');
      // Mondsichel-Mal auf der Stirn
      c.px(26, 15 + b, '#e6dcc0').px(25, 16 + b, '#e6dcc0').px(25, 17 + b, '#e6dcc0').px(26, 18 + b, '#e6dcc0');
      // glühende Schlitzaugen
      c.rect(26, 22 + b, 4, 3, '#f0d8ff').rect(32, 22 + b, 4, 3, '#f0d8ff');
      c.rect(27, 23 + b, 3, 2, '#d070ff').rect(33, 23 + b, 3, 2, '#d070ff');
      c.px(26, 22 + b, '#3a2a5c').px(35, 22 + b, '#3a2a5c');
    },
  },
  nachtalb: {
    size: 64,
    draw(c, f) {
      const b = -f;
      // zerfranster Umhang
      c.poly(
        [[31, 13 + b], [45, 20 + b], [50, 42 + b], [47, 57 + f], [42, 49 + b], [37, 59 + f], [32, 50 + b], [26, 58 + f], [22, 48 + b], [15, 54 + f], [16, 36 + b], [21, 21 + b]],
        R.shadow,
      );
      c.limb(21, 22 + b, 16, 36 + b, 1.5, R.violet, { noSep: true });
      c.limb(16, 36 + b, 15, 52 + f, 1.5, R.violet, { noSep: true });
      c.limb(33, 34 + b, 32, 48 + b, 1, R.void, { noSep: true });
      c.limb(41, 36 + b, 42, 47 + b, 1, R.void, { noSep: true });
      // hinterer Arm
      c.limb(26, 36 + b, 22, 44 + b, 4, R.void, { w1: 3 });
      // Kapuze mit dunkler Leere
      c.ellipse(36, 21 + b, 11, 10, R.shadow);
      c.ellipse(40, 23 + b, 7, 7.5, R.void, { bias: -0.2 });
      // glühende Schlitzaugen
      c.rect(38, 22 + b, 3, 2, '#d070ff').rect(43, 22 + b, 3, 2, '#d070ff');
      c.px(38, 22 + b, '#f0d8ff').px(43, 22 + b, '#f0d8ff');
      // Mondsichel-Spange
      c.limb(33, 33 + b, 37, 36 + b, 2, R.bone, { w1: 1.5 });
      c.limb(37, 36 + b, 42, 33 + b, 1.5, R.bone, { w1: 1 });
      c.ellipse(37, 31 + b, 1.6, 1.6, R.violet, { glow: true });
      // Sichelhörner
      c.limb(31, 14 + b, 25, 8 + b, 3.5, R.bone, { w1: 2.5 });
      c.limb(25, 8 + b, 29, 2 + b, 2.5, R.bone, { w1: 1 });
      c.limb(41, 12 + b, 47, 7 + b, 3.5, R.bone, { w1: 2.5 });
      c.limb(47, 7 + b, 44, 2 + b, 2.5, R.bone, { w1: 1 });
      // vorderer Arm + Klauen
      c.limb(43, 37 + b, 53, 40 + b + f, 4, R.void, { w1: 3 });
      c.limb(53, 40 + b + f, 58, 37 + b + f, 1.5, R.bone, { w1: 1 });
      c.limb(54, 41 + b + f, 59, 41 + b + f, 1.5, R.bone, { w1: 1 });
      c.limb(53, 42 + b + f, 57, 45 + b + f, 1.5, R.bone, { w1: 1 });
    },
  },

  // ───────────────────────── Licht: Laternenwesen ─────────────────────────
  lichtel: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Puschelschwanz
      c.ellipse(13, 38 + b, 4, 4, R.wool, { dither: 0.4 });
      // Pfoten
      c.ellipse(20, 43, 4, 2.5, R.gold);
      c.ellipse(29, 43, 4, 2.5, R.gold);
      // Körper
      c.ellipse(23, 35 + b, 8.5, 8.5, R.wool);
      c.poly([[26, 33 + b], [29, 36 + b], [26, 40 + b], [23, 36 + b]], R.gold);
      // Kopf
      c.ellipse(29, 26 + b, 9.5, 8, R.wool);
      // Hängeohr mit Goldspitze
      c.ellipse(21, 29 + b + f, 3, 7, R.wool, { rot: 12 });
      c.ellipse(20, 34 + b + f, 2.6, 2.6, R.gold);
      // Laternenstiel aus der Stirn
      c.limb(29, 19 + b, 32, 9 + b - f, 1.6, R.gold);
      c.limb(32, 9 + b - f, 39, 7 + b - f, 1.6, R.gold);
      c.limb(39, 7 + b - f, 40, 10 + b - f, 1.2, R.gold);
      // Laterne
      c.rect(38, 10 + b - f, 5, 1, '#b07818');
      c.ellipse(40.5, 15 + b - f, 4.5, 4.5, R.light, { glow: true });
      c.rect(39, 20 + b - f, 3, 1, '#b07818');
      // Schnauze
      c.ellipse(36, 29 + b, 3.5, 2.8, R.wool);
      c.px(39, 28 + b, '#3a2418');
      c.px(37, 31 + b, '#3a2418');
      // Gesicht
      c.eye(32, 26 + b, 'big', '#e8a020');
      c.px(28, 30 + b, '#f6d860').px(29, 30 + b, '#f6d860');
    },
  },
  auralis: {
    size: 64,
    draw(c, f) {
      const b = f;
      // Lichtschweif
      c.limb(14, 40 + b, 6, 34 - f, 6, R.light, { glow: true, w1: 3 });
      c.limb(6, 34 - f, 4, 23 - f, 3, R.light, { glow: true, w1: 1.5 });
      // hintere Beine
      c.limb(20, 45, 19, 57, 4, R.cream, { w1: 3 });
      c.limb(39, 45, 41, 57, 4, R.cream, { w1: 3 });
      // Rumpf
      c.ellipse(28, 40 + b, 15, 9, R.white);
      c.ellipse(21, 36 + b, 4, 2.5, R.gold);
      c.ellipse(30, 34 + b, 3, 2, R.gold);
      // vordere Beine + Goldhufe
      c.limb(15, 46, 13, 58, 4, R.cream, { w1: 3 });
      c.limb(35, 46, 36, 58, 4, R.cream, { w1: 3 });
      c.rect(11, 58, 4, 2, '#e8b840').rect(34, 58, 4, 2, '#e8b840').rect(17, 57, 4, 2, '#e8b840').rect(39, 57, 4, 2, '#e8b840');
      // Hals
      c.limb(40, 37 + b, 47, 27 + b, 8, R.white, { w1: 6 });
      // Sonnenmähne
      for (let i = 0; i < 6; i++) {
        const a = ((150 + i * 26) * Math.PI) / 180;
        const cx = 42;
        const cy = 33 + b;
        const len = 15 + (i % 2) * 2 + f * (i % 2);
        const px = -Math.sin(a) * 3;
        const py = Math.cos(a) * 3;
        c.poly(
          [
            [cx + Math.cos(a) * 4 + px, cy + Math.sin(a) * 4 + py],
            [cx + Math.cos(a) * len, cy + Math.sin(a) * len],
            [cx + Math.cos(a) * 4 - px, cy + Math.sin(a) * 4 - py],
          ],
          R.gold,
        );
      }
      c.ellipse(42, 33 + b, 6, 6, R.light, { glow: true });
      // Kopf
      c.ellipse(50, 24 + b, 7, 6, R.white);
      c.ellipse(56, 26 + b, 4.5, 3.5, R.white);
      c.px(59, 25 + b, '#3a2418');
      c.rect(56, 29 + b, 3, 1, '#8a7c5c');
      // Ohr
      c.poly([[46, 20 + b], [44, 11 + b], [50, 18 + b]], R.white);
      // Stirnjuwel
      c.ellipse(53, 19 + b, 1.8, 1.8, R.light, { glow: true });
      // Halo
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        const x = Math.round(50 + Math.cos(a) * 9);
        const y = Math.round(8 + b - f * 2 + Math.sin(a) * 3);
        c.px(x, y, '#fff0a0').px(x, y + 1, '#e8b840');
      }
      // Gesicht
      c.eye(52, 23 + b, 'big', '#e8a020', 1);
    },
  },

  // ───────────────────────── Erde: Wüstenwürmer (Azhar) ─────────────────────────
  sandrill: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Schwanzsegmente
      c.ellipse(9, 41, 4, 3.5, R.sand);
      c.ellipse(15, 39, 5.5, 5, R.sand);
      c.ellipse(22, 36 + b, 6.5, 6.5, R.sand);
      // aufgerichteter Vorderkörper
      c.ellipse(27, 30 + b, 7, 7, R.sand);
      c.ellipse(29, 33 + b, 4, 4, R.cream, { noSep: true });
      // Ringbänder
      c.limb(13, 35, 16, 43, 1, R.brown, { noSep: true });
      c.limb(19, 31 + b, 23, 42 + b, 1, R.brown, { noSep: true });
      // Kopf
      c.ellipse(31, 24 + b, 7.5, 7, R.sand);
      // Bohrkopf
      c.poly([[33, 16 + b], [46, 13 + b - f], [39, 26 + b]], R.amber);
      c.limb(35, 17 + b, 39, 24 + b, 1, R.brown, { noSep: true });
      c.limb(38, 16 + b - f * 0.5, 41, 21 + b, 1, R.brown, { noSep: true });
      c.limb(41, 15 + b - f, 43, 18 + b - f * 0.5, 1, R.brown, { noSep: true });
      c.px(45, 13 + b - f, '#fff6c2');
      // Gesicht
      c.eye(32, 25 + b, 'big', '#7a4a1c');
      c.px(36, 29 + b, '#5a3a1c').px(35, 30 + b, '#5a3a1c');
    },
  },
  duenenwurm: {
    size: 64,
    draw(c, f) {
      // Segmente vom Schwanz zum Kopf (S-Kurve)
      const segs = [
        [7, 55, 4, 3.5],
        [14, 53, 6.5, 5.5],
        [23, 51, 8, 7],
        [32, 47, 9, 8],
        [39, 39, 9.5, 9],
        [43, 29, 10, 9.5],
      ];
      segs.forEach(([x, y, rx, ry], i) => {
        const yy = y + (i > 2 ? f : 0);
        c.ellipse(x, yy, rx, ry, R.sand);
        // Bauchplatte
        c.ellipse(x + rx * 0.3, yy + ry * 0.35, rx * 0.6, ry * 0.5, R.cream, { noSep: true });
        // Rückenpanzer
        c.ellipse(x - rx * 0.25, yy - ry * 0.55, rx * 0.7, ry * 0.4, R.brown, { rot: i > 2 ? -40 : -10 });
        c.px(Math.round(x - rx * 0.3), Math.round(yy - ry * 0.8), '#f2cf3a');
      });
      // Kopf
      const b = f;
      c.ellipse(48, 19 + b, 10, 9, R.sand);
      c.ellipse(44, 13 + b, 7, 4, R.brown, { rot: -15 });
      // Kieferzangen
      c.limb(55, 16 + b, 61, 11 + b - f, 4, R.bone, { w1: 2 });
      c.limb(61, 11 + b - f, 63, 16 + b - f, 2, R.bone, { w1: 1 });
      c.limb(55, 24 + b, 61, 28 + b + f, 4, R.bone, { w1: 2 });
      c.limb(61, 28 + b + f, 63, 23 + b + f, 2, R.bone, { w1: 1 });
      c.rect(55, 19 + b, 3, 3, '#5a2418');
      // Gesicht
      c.eye(50, 17 + b, 'fierce', '#f2cf3a');
      c.px(44, 22 + b, '#a06a3c').px(46, 24 + b, '#a06a3c');
    },
  },

  // ───────────────────────── Glut/Erde: Aschekrabbe (Brennland) ─────────────────────────
  aschling: {
    size: 48,
    draw(c, f) {
      const b = f;
      // Beine
      for (let i = 0; i < 3; i++) {
        c.limb(14 + i * 4, 36 + b, 9 + i * 4, 40, 2.5, R.coal);
        c.limb(9 + i * 4, 40, 8 + i * 4, 44, 2, R.coal, { w1: 1 });
        c.limb(28 + i * 3, 37 + b, 32 + i * 3, 40, 2.5, R.coal);
        c.limb(32 + i * 3, 40, 33 + i * 3, 44, 2, R.coal, { w1: 1 });
      }
      // hintere Schere
      c.limb(13, 30 + b, 7, 24 + b, 4, R.coal, { w1: 3 });
      c.ellipse(7, 21 + b, 4.5, 4, R.ash);
      // Panzer
      c.ellipse(24, 32 + b, 13, 8, R.ash, { dither: 0.5 });
      c.ellipse(24, 36 + b, 9, 3.5, R.coal, { noSep: true });
      // glühender Riss
      c.limb(14, 30 + b, 19, 27 + b, 2, R.flame, { glow: true });
      c.limb(19, 27 + b, 23, 32 + b, 2, R.flame, { glow: true });
      c.limb(23, 32 + b, 28, 27 + b, 2, R.flame, { glow: true });
      c.limb(28, 27 + b, 33, 30 + b, 2, R.flame, { glow: true });
      // Glutfunken
      c.px(18, 20 - f * 2, '#f79a1e').px(27, 18 - f, '#ffd84a').px(22, 15 - f * 2, '#e8521c');
      // große vordere Schere
      c.limb(35, 30 + b, 39, 23 + b - f, 5, R.coal, { w1: 4 });
      c.ellipse(40, 18 + b - f, 6, 5.5, R.ash);
      c.poly([[38, 14 + b - f], [45, 8 + b - f * 2], [44, 16 + b - f]], R.ash);
      c.poly([[43, 19 + b - f], [47, 15 + b], [45, 21 + b - f]], R.coal);
      c.px(42, 17 + b - f, '#f79a1e');
      // Stielaugen
      c.limb(27, 26 + b, 27, 21 + b, 2, R.coal);
      c.limb(32, 27 + b, 33, 22 + b, 2, R.coal);
      c.ellipse(27, 20 + b, 2.5, 2.5, R.bone);
      c.ellipse(33, 21 + b, 2.5, 2.5, R.bone);
      c.px(28, 20 + b, '#14121c').px(34, 21 + b, '#14121c');
    },
  },

  // ───────────────────────── Flut: Quellwesen (Mirako) ─────────────────────────
  quellux: {
    size: 48,
    draw(c, f) {
      const b = -f;
      const s = f * 1.5;
      // Tentakel
      c.limb(15, 27 + b, 12 - s, 36, 2.5, R.teal, { w1: 2 });
      c.limb(12 - s, 36, 14 + s, 44, 2, R.teal, { w1: 1 });
      c.limb(21, 28 + b, 20 + s, 37, 3, R.aqua, { w1: 2 });
      c.limb(20 + s, 37, 21 - s, 45, 2, R.aqua, { w1: 1 });
      c.limb(28, 28 + b, 28 - s, 37, 3, R.aqua, { w1: 2 });
      c.limb(28 - s, 37, 29 + s, 45, 2, R.aqua, { w1: 1 });
      c.limb(34, 27 + b, 36 + s, 36, 2.5, R.teal, { w1: 2 });
      c.limb(36 + s, 36, 34 - s, 43, 2, R.teal, { w1: 1 });
      // Glocke
      c.ellipse(24, 19 + b, 13, 10, R.aqua);
      c.poly([[11, 20 + b], [37, 20 + b], [36, 27 + b], [12, 27 + b]], R.aqua, { noSep: true });
      // Rüschensaum
      for (let i = 0; i < 5; i++) c.ellipse(13.5 + i * 5.2, 27 + b, 3, 2.5, R.teal);
      // Leuchtkern
      c.ellipse(21, 18 + b, 5 + f * 0.5, 4.5 + f * 0.5, R.light, { glow: true });
      // Glanz
      c.px(16, 13 + b, '#e4fbff').px(17, 12 + b, '#e4fbff').px(18, 12 + b, '#e4fbff');
      // Gesicht
      c.eye(31, 21 + b, 'big', '#1c6a7a');
      c.px(26, 21 + b, '#14121c').px(26, 22 + b, '#14121c');
      c.px(29, 24 + b, '#1c6a7a').px(30, 25 + b, '#1c6a7a');
    },
  },

  // ───────────────────────── Sturm/Funke: Gewitterwidder ─────────────────────────
  gewittrich: {
    size: 64,
    draw(c, f) {
      const b = f;
      // Blitzschweif
      c.poly([[12, 38 + b], [3, 34 + b], [7, 40 + b], [1, 46 + b], [11, 43 + b]], R.spark, { glow: true });
      // Regenbeine
      c.limb(18, 46, 17, 57, 5, R.storm, { w1: 3 });
      c.limb(26, 48, 26, 58, 5, R.storm, { w1: 3 });
      c.limb(37, 48, 38, 58, 5, R.storm, { w1: 3 });
      c.limb(44, 46, 46, 57, 5, R.storm, { w1: 3 });
      // Gewitterwolke
      c.ellipse(28, 39 + b, 18, 10, R.cloud, { dither: 0.6 });
      c.ellipse(13, 36 + b, 7, 7, R.cloud, { dither: 0.5 });
      c.ellipse(20, 28 + b, 8, 7.5, R.cloud, { dither: 0.5 });
      c.ellipse(31, 25 + b - f, 9, 8.5, R.cloud, { dither: 0.5 });
      c.ellipse(40, 31 + b, 7, 7, R.cloud, { dither: 0.5 });
      c.poly([[12, 42 + b], [45, 42 + b], [43, 48 + b], [14, 48 + b]], R.storm, { noSep: true });
      // Wetterleuchten im Bauch
      c.poly([[24, 44 + b], [28, 44 + b], [25, 49 + b], [29, 49 + b], [23, 56 + b - f * 2], [25, 50 + b], [22, 50 + b]], R.spark, { glow: true });
      // Kopf
      c.ellipse(50, 36 + b, 8, 8, R.storm);
      c.ellipse(56, 40 + b, 5, 4.5, R.storm);
      // Blitzhörner
      c.poly([[45, 30 + b], [39, 20 + b], [44, 21 + b], [38, 8 + b - f], [50, 23 + b], [45, 22 + b], [50, 30 + b]], R.spark, { glow: true });
      c.poly([[53, 30 + b], [55, 22 + b], [52, 22 + b], [58, 11 + b - f], [58, 24 + b], [61, 24 + b], [57, 32 + b]], R.spark, { glow: true });
      // Gesicht
      c.eye(52, 35 + b, 'fierce', '#ffe95a');
      c.px(60, 39 + b, '#14121c');
      c.rect(56, 43 + b, 4, 1, '#14121c');
    },
  },

  // ───────────────────────── Legende: Risswächter ─────────────────────────
  aethyr: {
    size: 64,
    draw(c, f) {
      // Portalring (hinter dem Körper): oben rechts golden, unten links violett
      for (let k = 0; k < 120; k++) {
        const a = (k / 120) * Math.PI * 2;
        const t = (Math.cos(a - Math.PI * 0.25 + f * 0.3) + 1) / 2; // 1 = golden
        const col = t > 0.62 ? '#ffe98a' : t > 0.45 ? '#e8b840' : t > 0.3 ? '#b888f0' : '#6a48b8';
        for (let r = 20; r <= 22; r++) c.px(Math.round(38 + Math.cos(a) * r), Math.round(31 + Math.sin(a) * r), r === 21 ? col : t > 0.45 ? '#b07818' : '#3a2a6c');
      }
      // Schlangenleib: hinten violett-dunkel, vorne golden
      const segs = [
        [6, 50, 2.4],
        [10, 46, 3],
        [14, 42, 3.6],
        [19, 39, 4.2],
        [25, 39, 4.8],
        [30, 43, 5.2],
        [35, 47, 5.6],
        [41, 48, 6],
        [46, 45, 6.2],
        [49, 40, 6.4],
        [49, 34, 6.4],
        [47, 28, 6.2],
        [47, 22, 6],
      ];
      // Schweifkristall
      c.poly([[5, 46], [9, 52], [4, 57 - f], [1, 51]], R.violet);
      segs.forEach(([x, y, r], i) => {
        const yy = y + Math.round(Math.sin(i * 0.9) * f);
        const gold = i >= 7;
        const mid = i === 6 || i === 7;
        c.ellipse(x, yy, r, r, gold ? R.gold : R.shadow, { dither: mid ? 0.9 : 0.3 });
        // Bauchschuppen
        if (i > 1) c.ellipse(x + r * 0.25, yy + r * 0.4, r * 0.5, r * 0.4, gold ? R.cream : R.violet, { noSep: true });
        // Rückenkamm
        if (i > 1 && i % 2 === 0 && i < 12) {
          const up = i < 9 ? -1 : 0;
          const side = i >= 9 ? -1 : 0;
          c.poly(
            [
              [x - 2 + side * r, yy + up * r + 1],
              [x + side * (r + 5) - (up ? 1 : 0), yy + up * (r + 5) - (side ? 2 : 0) - f],
              [x + 2 + side * r, yy + up * r + (side ? 4 : 1)],
            ],
            gold ? R.light : R.violet,
            { glow: gold },
          );
        }
      });
      const b = f;
      // Kopf
      c.ellipse(50, 16 + b, 7.5, 6.5, R.gold);
      c.ellipse(57, 18 + b, 5, 3.8, R.gold);
      c.ellipse(57, 20 + b, 4, 1.8, R.cream, { noSep: true });
      // Hörner: eines aus Licht, eines aus Schatten
      c.limb(47, 11 + b, 38, 5 + b - f, 3.5, R.light, { w1: 1, glow: true });
      c.limb(51, 10 + b, 46, 1 + b, 3.5, R.shadow, { w1: 1 });
      // Lichtbarteln
      c.limb(59, 20 + b, 63, 25 + b + f, 1.2, R.light, { glow: true });
      c.limb(55, 22 + b, 57, 29 + b + f, 1.2, R.light, { glow: true });
      // Stirnjuwel
      c.poly([[52, 10 + b], [55, 13 + b], [52, 16 + b], [50, 13 + b]], R.violet);
      c.px(52, 12 + b, '#f0d8ff');
      // Auge
      c.rect(53, 15 + b, 4, 3, '#14121c');
      c.rect(54, 16 + b, 3, 2, '#8cf0ff');
      c.px(54, 16 + b, '#ffffff');
      c.px(61, 17 + b, '#5a3a1c');
    },
  },
};

/** Regionalformen: Palettenvarianten bestehender Sprites. */
export const FORM_RECOLOR: Record<string, { base: string; fn: (r: number, g: number, b: number) => [number, number, number] }> = {};

export function registerForm(id: string, base: string, fn: (r: number, g: number, b: number) => [number, number, number]): void {
  FORM_RECOLOR[id] = { base, fn };
}

const cache = new Map<string, PC[]>();

/** Eigene Sprites (PNG) können generierte/handgezeichnete ersetzen – siehe public/sprites/README.md. */
export function setCreatureOverride(id: string, frames: PC[]): void {
  cache.set(id, frames);
}

/**
 * Lädt Sprite-Dateien: sprites/manifest.json = { "<art-id>": "datei.png" | { file, flip } , … }.
 * Ein PNG enthält 1 oder 2 Frames nebeneinander (quadratisch), Blick nach rechts.
 */
export async function loadSpriteOverrides(base = './sprites/'): Promise<number> {
  try {
    const res = await fetch(base + 'manifest.json');
    if (!res.ok) return 0;
    const manifest = (await res.json()) as Record<string, string | { file: string; flip?: boolean }>;
    let n = 0;
    await Promise.all(
      Object.entries(manifest).map(async ([id, entry]) => {
        try {
          const file = typeof entry === 'string' ? entry : entry.file;
          const flip = typeof entry !== 'string' && !!entry.flip;
          const img = new Image();
          img.src = base + file;
          await img.decode();
          const frames = img.width >= img.height * 2 ? 2 : 1;
          const fw = Math.floor(img.width / frames);
          const cv = document.createElement('canvas');
          cv.width = img.width;
          cv.height = img.height;
          const ctx = cv.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          const out: PC[] = [];
          for (let f = 0; f < 2; f++) {
            const pc = new PC(fw, img.height);
            pc.data.set(ctx.getImageData((f % frames) * fw, 0, fw, img.height).data);
            // Sprites, die nach links blicken, werden gespiegelt (das Spiel erwartet Blick nach rechts)
            out.push(flip ? new PC(fw, img.height).blit(pc, 0, 0, true) : pc);
          }
          setCreatureOverride(id, out);
          n++;
        } catch {
          /* einzelnes Sprite fehlt – Standard bleibt */
        }
      }),
    );
    return n;
  } catch {
    return 0;
  }
}

/** Rendert beide Idle-Frames einer Kreatur (mit Außenkontur). */
export function renderCreature(id: string): PC[] {
  let frames = cache.get(id);
  if (frames) return frames;
  const gs = GEN_SPECS[id];
  if (gs) {
    const size = gs.stage === 0 ? 48 : 64;
    frames = [0, 1].map((f) => {
      const c = new PC(size, size);
      drawGenerated(c, f, gs);
      c.outline();
      return c;
    });
    cache.set(id, frames);
    return frames;
  }
  const form = FORM_RECOLOR[id];
  const art = ART[form ? form.base : id] ?? ART.moosel;
  frames = [0, 1].map((f) => {
    const c = new PC(art.size, art.size);
    art.draw(c, f);
    if (form) c.recolor(form.fn);
    c.outline();
    return c;
  });
  cache.set(id, frames);
  return frames;
}

export function creatureSize(id: string): number {
  const cached = cache.get(id);
  if (cached) return cached[0].h;
  const gs = GEN_SPECS[id];
  if (gs) return gs.stage === 0 ? 48 : 64;
  const form = FORM_RECOLOR[id];
  return (ART[form ? form.base : id] ?? ART.moosel).size;
}

registerForm('wuschel_skjorn', 'wuschel', hueRemap(40, 18, 205, 0.85, 0.02));
// Glutkamm-Form: Kiesel glühen wie Schlacke, Haut aschbraun (Glut).
registerForm('kieselkroete_glut', 'kieselkroete', (r, g, b) => {
  const a = hueRemap(218, 22, 14, 4.5, -0.06)(r, g, b);
  return hueRemap(53, 16, 22, 0.7, -0.1)(a[0], a[1], a[2]);
});
registerForm('wollwucht_skjorn', 'wollwucht', hueRemap(40, 18, 205, 0.85, 0.02));
registerForm('geroellpanzer_glut', 'geroellpanzer', (r, g, b) => {
  const a = hueRemap(218, 30, 14, 4.5, -0.06)(r, g, b);
  const b2 = hueRemap(190, 20, 30, 1.2, 0)(a[0], a[1], a[2]);
  return hueRemap(53, 16, 22, 0.7, -0.1)(b2[0], b2[1], b2[2]);
});

export { hueRemap, hueRotate, R as RAMPS };
