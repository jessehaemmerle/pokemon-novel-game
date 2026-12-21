// Prozedurale Texturen: Bodenkacheln (Atlas), Vegetation, Felsen, Gebäude, Partikel, Icons.
import * as THREE from 'three';
import { hash2 } from '../core/rng';
import { PC, ramp, type Ramp } from './pixel';

export const TILE_PX = 32;
export const ATLAS_COLS = 8;

/** Kachel-Indizes im Bodenatlas. */
export const T = {
  GRASS_A: 0, GRASS_B: 1, GRASS_C: 2, PATH_A: 3, PATH_B: 4, SAND: 5, DIRT: 6, ROCK: 7,
  SNOW: 8, ASH: 9, PLAZA: 10, BURNT: 11, WET: 12, FROZEN: 13, OVERGROWN: 14, RUBBLE: 15,
  LAKEBED: 16, FOREST: 17, LAVA: 18, RUIN: 19, PLANKS: 20, SNOW_B: 21, ASH_B: 22, FOREST_B: 23,
  RUNE: 24, BURNING: 25,
} as const;

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}
/** Kachelbares Rauschen (Periode in Gitterzellen). */
function pnoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const m = (v: number) => ((v % period) + period) % period;
  const a = hash2(m(xi), m(yi), seed);
  const b = hash2(m(xi + 1), m(yi), seed);
  const c = hash2(m(xi), m(yi + 1), seed);
  const d = hash2(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
function pfbm(x: number, y: number, seed: number): number {
  return pnoise(x / 8, y / 8, 4, seed) * 0.55 + pnoise(x / 4, y / 4, 8, seed + 7) * 0.3 + pnoise(x / 2, y / 2, 16, seed + 13) * 0.15;
}

function noiseTile(r: Ramp, seed: number, contrast = 1, detail?: (c: PC, rnd: (i: number) => number) => void): PC {
  const c = new PC(TILE_PX, TILE_PX);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      let v = (pfbm(x, y, seed) - 0.5) * contrast + 0.5;
      v += (hash2(x, y, seed + 99) - 0.5) * 0.18;
      const k = Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)));
      c.set(x, y, r[k]);
    }
  }
  if (detail) detail(c, (i) => hash2(i, seed, 4242));
  return c;
}

function wrapSet(c: PC, x: number, y: number, hex: string): void {
  c.set(((x % TILE_PX) + TILE_PX) % TILE_PX, ((y % TILE_PX) + TILE_PX) % TILE_PX, hex);
}

function grassBlades(col: Ramp, n: number, seedOff = 0) {
  return (c: PC, rnd: (i: number) => number) => {
    for (let i = 0; i < n; i++) {
      const x = Math.floor(rnd(i * 3 + seedOff) * TILE_PX);
      const y = Math.floor(rnd(i * 3 + 1 + seedOff) * TILE_PX);
      const light = rnd(i * 3 + 2 + seedOff) > 0.5;
      wrapSet(c, x, y, light ? col[4] : col[0]);
      wrapSet(c, x, y - 1, light ? col[4] : col[1]);
      wrapSet(c, x + 1, y - 2, light ? col[3] : col[0]);
    }
  };
}

function pebbles(col: Ramp, n: number) {
  return (c: PC, rnd: (i: number) => number) => {
    for (let i = 0; i < n; i++) {
      const x = Math.floor(rnd(i * 2) * TILE_PX);
      const y = Math.floor(rnd(i * 2 + 1) * TILE_PX);
      wrapSet(c, x, y, col[4]);
      wrapSet(c, x + 1, y, col[3]);
      wrapSet(c, x, y + 1, col[0]);
      wrapSet(c, x + 1, y + 1, col[0]);
    }
  };
}

function cobble(c: PC, r: Ramp, seed: number, cell = 8): void {
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const row = Math.floor(y / cell);
      const off = row % 2 ? cell / 2 : 0;
      const cx = Math.floor((x + off) / cell);
      const lx = (x + off) % cell;
      const ly = y % cell;
      const edge = lx === 0 || ly === 0;
      const v = hash2(cx % (TILE_PX / cell), row, seed);
      let k = 1 + Math.floor(v * 3);
      if (lx === 1 || ly === 1) k = Math.min(4, k + 1);
      if (lx === cell - 1 || ly === cell - 1) k = Math.max(1, k - 1);
      c.set(x, y, edge ? r[0] : r[k]);
    }
  }
}

export interface TileAtlas {
  canvas: HTMLCanvasElement;
  texture: THREE.Texture;
  /** uv-Rechteck einer Kachel: [u0, v0, u1, v1] */
  uv(index: number): [number, number, number, number];
}

function tex(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
export { tex as textureFromCanvas };

export function pcTexture(pc: PC): THREE.CanvasTexture {
  return tex(pc.toCanvas());
}

export function buildTileAtlas(): TileAtlas {
  const grass = ramp('#5e9e48', 5, 0.22, 0.05);
  const grass2 = ramp('#68a84e', 5, 0.22, 0.05);
  const forest = ramp('#44803e', 5, 0.22, 0.05);
  const path = ramp('#c2a070', 5, 0.2);
  const sand = ramp('#dcc584', 5, 0.18);
  const dirt = ramp('#8e6a48', 5, 0.22);
  const rock = ramp('#8a8478', 5, 0.26);
  const snow = ramp('#e6eef6', 5, 0.14, 0.12);
  const ash = ramp('#5c5458', 5, 0.2);
  const plaza = ramp('#a69c8c', 5, 0.3);
  const burnt = ramp('#3a302c', 5, 0.18);
  const ice = ramp('#a8dcf0', 5, 0.24);
  const lush = ramp('#3f8c3a', 5, 0.3, 0.05);
  const bed = ramp('#6a8c8a', 5, 0.18);
  const ruin = ramp('#8c88a0', 5, 0.3);
  const wood = ramp('#a67848', 5, 0.3);

  const tiles: PC[] = [];
  tiles[T.GRASS_A] = noiseTile(grass, 11, 1, grassBlades(grass, 26));
  tiles[T.GRASS_B] = noiseTile(grass2, 12, 1, grassBlades(grass2, 34, 50));
  tiles[T.GRASS_C] = noiseTile(grass, 13, 1, (c, rnd) => {
    grassBlades(grass, 22, 80)(c, rnd);
    const cols = ['#f4f0e0', '#f2d24a', '#f0a0b8'];
    for (let i = 0; i < 5; i++) {
      const x = 2 + Math.floor(rnd(i + 200) * 28);
      const y = 2 + Math.floor(rnd(i + 300) * 28);
      const col = cols[i % 3];
      c.set(x, y, '#f2d24a');
      c.set(x - 1, y, col);
      c.set(x + 1, y, col);
      c.set(x, y - 1, col);
      c.set(x, y + 1, col);
    }
  });
  tiles[T.PATH_A] = noiseTile(path, 21, 0.9, pebbles(path, 7));
  tiles[T.PATH_B] = noiseTile(path, 22, 1.1, pebbles(path, 12));
  tiles[T.SAND] = noiseTile(sand, 31, 0.8, (c, rnd) => {
    for (let i = 0; i < 6; i++) {
      const y = Math.floor(rnd(i) * TILE_PX);
      const x0 = Math.floor(rnd(i + 20) * TILE_PX);
      for (let x = 0; x < 9; x++) wrapSet(c, x0 + x, y + (x > 4 ? 1 : 0), sand[1]);
    }
  });
  tiles[T.DIRT] = noiseTile(dirt, 41, 1.1, pebbles(dirt, 6));
  tiles[T.ROCK] = noiseTile(rock, 51, 1.3, (c, rnd) => {
    for (let i = 0; i < 4; i++) {
      let x = Math.floor(rnd(i) * TILE_PX);
      let y = Math.floor(rnd(i + 9) * TILE_PX);
      for (let k = 0; k < 9; k++) {
        wrapSet(c, x, y, rock[0]);
        x += rnd(i * 31 + k) > 0.5 ? 1 : 0;
        y += rnd(i * 17 + k) > 0.4 ? 1 : -1;
      }
    }
  });
  tiles[T.SNOW] = noiseTile(snow, 61, 0.9, (c, rnd) => {
    for (let i = 0; i < 9; i++) wrapSet(c, Math.floor(rnd(i) * 32), Math.floor(rnd(i + 40) * 32), '#ffffff');
  });
  tiles[T.SNOW_B] = noiseTile(snow, 62, 1.2, (c, rnd) => {
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(rnd(i) * 32);
      const y = Math.floor(rnd(i + 40) * 32);
      wrapSet(c, x, y, snow[0]);
      wrapSet(c, x + 1, y, snow[0]);
      wrapSet(c, x + 1, y + 1, snow[1]);
    }
  });
  tiles[T.ASH] = noiseTile(ash, 71, 1.1, pebbles(ash, 8));
  tiles[T.ASH_B] = noiseTile(ash, 72, 1.3, (c, rnd) => {
    pebbles(ash, 5)(c, rnd);
    for (let i = 0; i < 3; i++) {
      let x = Math.floor(rnd(i + 5) * 32);
      let y = Math.floor(rnd(i + 15) * 32);
      for (let k = 0; k < 7; k++) {
        wrapSet(c, x, y, k % 3 === 0 ? '#f79a1e' : '#c8421c');
        x += 1;
        y += rnd(i * 13 + k) > 0.5 ? 1 : 0;
      }
    }
  });
  tiles[T.PLAZA] = (() => {
    const c = new PC(TILE_PX, TILE_PX);
    cobble(c, plaza, 81);
    return c;
  })();
  tiles[T.BURNT] = noiseTile(burnt, 91, 1.2, (c, rnd) => {
    for (let i = 0; i < 10; i++) wrapSet(c, Math.floor(rnd(i) * 32), Math.floor(rnd(i + 40) * 32), i % 3 ? '#1c1614' : '#8a8078');
  });
  tiles[T.BURNING] = noiseTile(burnt, 92, 1.2, (c, rnd) => {
    for (let i = 0; i < 26; i++) wrapSet(c, Math.floor(rnd(i) * 32), Math.floor(rnd(i + 40) * 32), i % 3 === 0 ? '#ffd84a' : i % 3 === 1 ? '#f79a1e' : '#e8521c');
  });
  tiles[T.WET] = (() => {
    const c = noiseTile(grass, 101, 0.8);
    const water = ['#3a78b8', '#4a90cc', '#62a8dc', '#8cc8ec', '#d8f0fc'];
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const dx = (x - 15.5) / 14;
        const dy = (y - 15.5) / 12;
        const d = dx * dx + dy * dy + (pnoise(x / 4, y / 4, 8, 5) - 0.5) * 0.5;
        if (d < 0.8) c.set(x, y, d > 0.66 ? water[0] : water[1 + Math.floor(pnoise(x / 3, y / 5, 8, 8) * 2.6)]);
      }
    }
    c.rect(9, 10, 5, 1, water[4]).rect(18, 20, 4, 1, water[4]).rect(12, 12, 2, 1, water[3]);
    return c;
  })();
  tiles[T.FROZEN] = noiseTile(ice, 111, 1.0, (c, rnd) => {
    for (let i = 0; i < 5; i++) {
      let x = Math.floor(rnd(i) * 32);
      let y = Math.floor(rnd(i + 30) * 32);
      for (let k = 0; k < 8; k++) {
        wrapSet(c, x, y, '#ffffff');
        x += 1;
        y += rnd(i * 7 + k) > 0.6 ? -1 : 0;
      }
    }
  });
  tiles[T.OVERGROWN] = noiseTile(lush, 121, 1.4, (c, rnd) => {
    grassBlades(lush, 46)(c, rnd);
    for (let i = 0; i < 4; i++) {
      const x = 3 + Math.floor(rnd(i + 70) * 26);
      const y = 3 + Math.floor(rnd(i + 90) * 26);
      c.set(x, y, '#f0a0b8');
      c.set(x + 1, y, '#f8d0dc');
    }
  });
  tiles[T.RUBBLE] = noiseTile(dirt, 131, 1.2, (c, rnd) => {
    for (let i = 0; i < 9; i++) {
      const x = 2 + Math.floor(rnd(i) * 27);
      const y = 2 + Math.floor(rnd(i + 20) * 27);
      const s = 2 + Math.floor(rnd(i + 60) * 3);
      c.rect(x, y, s, s, rock[2]);
      c.rect(x, y, s, 1, rock[4]);
      c.rect(x, y + s - 1, s, 1, rock[0]);
    }
  });
  tiles[T.LAKEBED] = noiseTile(bed, 141, 1.0, pebbles(bed, 5));
  tiles[T.FOREST] = noiseTile(forest, 151, 1.1, grassBlades(forest, 20));
  tiles[T.FOREST_B] = noiseTile(forest, 152, 1.3, (c, rnd) => {
    grassBlades(forest, 16)(c, rnd);
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rnd(i + 300) * 32);
      const y = Math.floor(rnd(i + 330) * 32);
      wrapSet(c, x, y, '#a07840');
      wrapSet(c, x + 1, y, '#c09850');
    }
  });
  tiles[T.LAVA] = (() => {
    const lava = ['#8a1c12', '#c8321a', '#e8621c', '#f79a1e', '#ffd84a'];
    const c = new PC(TILE_PX, TILE_PX);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) c.set(x, y, lava[Math.min(4, Math.floor(pfbm(x, y, 161) * 6.5 - 0.8 < 0 ? 0 : pfbm(x, y, 161) * 6.5 - 0.8))]);
    return c;
  })();
  tiles[T.RUIN] = (() => {
    const c = new PC(TILE_PX, TILE_PX);
    cobble(c, ruin, 171, 16);
    return c;
  })();
  tiles[T.PLANKS] = (() => {
    const c = new PC(TILE_PX, TILE_PX);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) c.set(x, y, x % 8 === 0 ? wood[0] : wood[1 + Math.floor(hash2(Math.floor(x / 8), Math.floor(y / 3), 5) * 3)]);
    return c;
  })();
  tiles[T.RUNE] = (() => {
    const c = new PC(TILE_PX, TILE_PX);
    cobble(c, ruin, 181, 16);
    const g = ['#6a4ac0', '#9a7af0', '#d8c8ff'];
    for (let a = 0; a < 64; a++) {
      const an = (a / 64) * Math.PI * 2;
      c.set(16 + Math.cos(an) * 11, 16 + Math.sin(an) * 11, g[a % 3 === 0 ? 2 : 1]);
      if (a % 8 === 0) c.set(16 + Math.cos(an) * 7, 16 + Math.sin(an) * 7, g[2]);
    }
    c.rect(15, 9, 2, 14, g[1]).rect(11, 13, 10, 2, g[1]).rect(15, 15, 2, 2, g[2]);
    return c;
  })();

  const rows = Math.ceil(tiles.length / ATLAS_COLS);
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_PX;
  canvas.height = rows * TILE_PX;
  const ctx = canvas.getContext('2d')!;
  tiles.forEach((t, i) => {
    if (!t) return;
    ctx.drawImage(t.toCanvas(), (i % ATLAS_COLS) * TILE_PX, Math.floor(i / ATLAS_COLS) * TILE_PX);
  });
  const texture = tex(canvas);
  const inset = 0.5;
  return {
    canvas,
    texture,
    uv(index: number) {
      const cx = index % ATLAS_COLS;
      const cy = Math.floor(index / ATLAS_COLS);
      const u0 = (cx * TILE_PX + inset) / canvas.width;
      const u1 = ((cx + 1) * TILE_PX - inset) / canvas.width;
      // Canvas-Texturen sind in three.js vertikal gespiegelt (flipY)
      const v1 = 1 - (cy * TILE_PX + inset) / canvas.height;
      const v0 = 1 - ((cy + 1) * TILE_PX - inset) / canvas.height;
      return [u0, v0, u1, v1];
    },
  };
}

// ─────────────────────────── Vegetation & Objekte ───────────────────────────

const leaf = ramp('#4c9a44', 5, 0.46);
const leafDark = ramp('#357a40', 5, 0.42);
const trunk = ramp('#7a5234', 5, 0.4);
const pine = ramp('#2f6e4e', 5, 0.42);
const stone = ramp('#8e897e', 5, 0.42);
const snowR = ramp('#e8f0f8', 5, 0.2, 0.12);

export function drawTree(variant = 0): PC {
  const c = new PC(48, 64);
  c.limb(24, 62, 24, 38, 8, trunk, { w1: 5 });
  c.limb(24, 46, 15, 38, 3, trunk);
  c.limb(24, 44, 33, 36, 3, trunk);
  c.ellipse(19, 62, 5, 2, trunk).ellipse(29, 62, 5, 2, trunk);
  const L = variant === 1 ? leafDark : leaf;
  const blobs = variant === 1
    ? [[24, 30, 17, 13], [13, 26, 10, 9], [35, 27, 10, 9], [24, 16, 13, 11], [17, 19, 9, 8], [31, 18, 9, 8]]
    : [[24, 31, 18, 12], [12, 27, 10, 9], [36, 28, 10, 9], [20, 18, 12, 11], [31, 17, 11, 10], [25, 9, 9, 7]];
  for (const [x, y, rx, ry] of blobs) c.ellipse(x, y, rx, ry, L, { dither: 0.7 });
  // Blattlichter
  for (let i = 0; i < 22; i++) {
    const x = 8 + Math.floor(hash2(i, variant, 5) * 32);
    const y = 6 + Math.floor(hash2(i, variant, 6) * 30);
    if (c.alpha(x, y)) {
      c.set(x, y, L[4]);
      c.set(x + 1, y, L[4]);
    }
  }
  return c.outline();
}

export function drawPine(snowy = false): PC {
  const c = new PC(40, 64);
  c.limb(20, 62, 20, 48, 6, trunk, { w1: 4 });
  for (let i = 0; i < 4; i++) {
    const y0 = 52 - i * 12;
    const w = 17 - i * 3;
    c.poly([[20 - w, y0], [20, y0 - 20], [20 + w, y0]], pine, { dither: 0.6 });
    if (snowy) c.poly([[20 - w * 0.55, y0 - 8], [20, y0 - 20], [20 + w * 0.55, y0 - 8], [20 + w * 0.2, y0 - 6], [20 - w * 0.25, y0 - 5]], snowR, { noSep: true });
  }
  return c.outline();
}

export function drawDeadTree(): PC {
  const c = new PC(48, 64);
  const ch = ramp('#3c3430', 5, 0.3);
  c.limb(24, 62, 24, 26, 7, ch, { w1: 3 });
  c.limb(24, 44, 12, 32, 3, ch, { w1: 1 });
  c.limb(24, 38, 36, 24, 3, ch, { w1: 1 });
  c.limb(24, 30, 18, 16, 2, ch, { w1: 1 });
  c.limb(30, 31, 40, 30, 2, ch, { w1: 1 });
  c.ellipse(19, 62, 5, 2, ch).ellipse(29, 62, 5, 2, ch);
  c.px(23, 50, '#e8521c').px(25, 41, '#f79a1e').px(22, 34, '#e8521c');
  return c.outline();
}

export function drawBush(): PC {
  const c = new PC(32, 28);
  c.ellipse(16, 18, 13, 8, leafDark, { dither: 0.7 });
  c.ellipse(9, 15, 7, 6, leaf, { dither: 0.6 });
  c.ellipse(22, 14, 8, 7, leaf, { dither: 0.6 });
  c.ellipse(15, 10, 6, 5, leaf, { dither: 0.6 });
  c.px(8, 13, '#e84a5a').px(9, 13, '#e84a5a').px(21, 17, '#e84a5a').px(22, 17, '#e84a5a').px(15, 20, '#e84a5a');
  return c.outline();
}

export function drawRock(big = false, tint = '#8e897e'): PC {
  const st = tint === '#8e897e' ? stone : ramp(tint, 5, 0.42);
  if (big) {
    const c = new PC(48, 44);
    c.ellipse(24, 28, 20, 13, st, { dither: 0.5 });
    c.ellipse(16, 22, 11, 11, st, { dither: 0.5 });
    c.ellipse(30, 18, 12, 12, st, { dither: 0.5 });
    c.px(20, 26, st[0]).px(21, 27, st[0]).px(22, 28, st[0]).px(30, 24, st[0]).px(31, 25, st[0]);
    return c.outline();
  }
  const c = new PC(32, 26);
  c.ellipse(16, 16, 13, 8, st, { dither: 0.5 });
  c.ellipse(12, 12, 8, 7, st, { dither: 0.5 });
  c.ellipse(21, 13, 7, 6, st, { dither: 0.5 });
  return c.outline();
}

export function drawTallGrass(col = '#4c9a44'): PC {
  const c = new PC(32, 22);
  const g = ramp(col, 5, 0.5);
  for (let i = 0; i < 9; i++) {
    const x = 3 + i * 3.2;
    const h = 10 + hash2(i, 3, 9) * 9;
    const lean = (hash2(i, 4, 9) - 0.5) * 6;
    c.poly([[x - 1.6, 21], [x + lean, 21 - h], [x + 1.8, 21]], i % 2 ? g.slice(1) : g, { noSep: i % 3 === 0 });
  }
  return c.outline(0.4);
}

export function drawFlower(variant: number): PC {
  const c = new PC(16, 16);
  const cols = [['#e84a5a', '#f8a0a8'], ['#f2d24a', '#fff0a0'], ['#a078e8', '#d0b8ff'], ['#f4f4f0', '#ffffff']][variant % 4];
  c.limb(8, 15, 8, 8, 1.4, leafDark);
  c.ellipse(5, 12, 2.5, 1.2, leaf, { rot: 30 });
  c.ellipse(8, 6, 3.6, 3.6, [cols[0], cols[0], cols[1]], { noSep: true });
  c.px(8, 6, '#f2d24a').px(7, 6, '#f2d24a');
  return c.outline(0.35);
}

export function drawCrystal(col = '#8a6af0'): PC {
  const c = new PC(28, 44);
  const r = ramp(col, 5, 0.6);
  c.poly([[14, 2], [21, 16], [18, 42], [9, 42], [7, 16]], r);
  c.poly([[14, 2], [14, 42], [9, 42], [7, 16]], r.slice(2), { noSep: true });
  c.poly([[22, 22], [26, 30], [23, 42], [18, 42]], r);
  c.poly([[5, 26], [9, 34], [8, 42], [2, 42]], r);
  c.px(12, 10, '#ffffff').px(12, 11, '#ffffff').px(11, 14, '#ffffff');
  return c.outline();
}

export function drawStump(): PC {
  const c = new PC(24, 18);
  c.limb(12, 16, 12, 9, 12, trunk);
  c.ellipse(12, 7, 7, 3.5, ramp('#d0a870', 5, 0.3));
  c.px(12, 7, '#8a6030').px(10, 7, '#a87840').px(14, 8, '#a87840');
  return c.outline();
}

export function drawSign(): PC {
  const c = new PC(24, 28);
  const w = ramp('#b08450', 5, 0.35);
  c.limb(12, 27, 12, 14, 3, trunk);
  c.poly([[2, 4], [22, 4], [22, 16], [2, 16]], w);
  c.rect(5, 7, 13, 1, '#5a3c20').rect(5, 10, 10, 1, '#5a3c20').rect(5, 13, 12, 1, '#5a3c20');
  return c.outline();
}

export function drawFence(): PC {
  const c = new PC(32, 20);
  const w = ramp('#a67a4a', 5, 0.35);
  c.rect(0, 7, 32, 3, w[2]).rect(0, 7, 32, 1, w[4]).rect(0, 13, 32, 3, w[2]).rect(0, 13, 32, 1, w[4]);
  c.limb(6, 19, 6, 3, 4, w);
  c.limb(25, 19, 25, 3, 4, w);
  return c.outline();
}

/** Runenbrunnen (Heilpunkt). 2 Frames (Glühen). */
export function drawWell(f: number): PC {
  const c = new PC(48, 56);
  const st = ramp('#9a94a4', 5, 0.4);
  const roof = ramp('#b0483c', 5, 0.4);
  c.limb(10, 44, 10, 16, 4, trunk);
  c.limb(38, 44, 38, 16, 4, trunk);
  c.poly([[2, 18], [24, 3], [46, 18]], roof);
  c.rect(4, 17, 40, 2, roof[0]);
  c.ellipse(24, 44, 20, 9, st);
  c.ellipse(24, 40, 17, 6, ['#2c5aa8', '#3f8fd6', '#8cd0f0']);
  const g = f ? '#d8c8ff' : '#9a7af0';
  c.px(12, 47, g).px(13, 48, g).px(24, 50, g).px(25, 50, g).px(35, 47, g).px(34, 48, g).px(18, 49, g).px(30, 49, g);
  c.ellipse(24, 39, 4 + f, 1.6, ['#8cd0f0', '#d8f0fc', '#ffffff'], { glow: true, noSep: true });
  return c.outline();
}

/** Rastfeuer. 2 Frames. */
export function drawCampfire(f: number): PC {
  const c = new PC(32, 36);
  c.limb(6, 32, 24, 27, 4, trunk);
  c.limb(26, 32, 8, 27, 4, trunk);
  for (let i = 0; i < 6; i++) c.ellipse(5 + i * 4.4, 33, 2.4, 1.8, stone);
  const fl = ['#b3261e', '#e8521c', '#f79a1e', '#ffd84a', '#fff6c2'];
  c.ellipse(16, 20 - f, 7, 10 + f, fl, { glow: true });
  c.ellipse(12 + f * 2, 14, 3, 6, fl, { glow: true, noSep: true });
  c.ellipse(20 - f * 2, 16, 3, 5, fl, { glow: true, noSep: true });
  return c.outline(0.35);
}

/** Riss: leuchtender Spalt in der Wirklichkeit. 2 Frames. */
export function drawRift(f: number): PC {
  const c = new PC(48, 72);
  const outer = ['#2a1850', '#4a2a90', '#7a4ad8', '#b890ff', '#f0e0ff'];
  const pts: number[][] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = Math.sin(t * Math.PI) * (13 + (f ? 2 : 0)) + (hash2(i, f, 77) - 0.5) * 5;
    pts.push([24 + w, 4 + t * 64]);
  }
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    const w = Math.sin(t * Math.PI) * (13 + (f ? 2 : 0)) + (hash2(i, f + 5, 78) - 0.5) * 5;
    pts.push([24 - w, 4 + t * 64]);
  }
  c.poly(pts, outer, { glow: true });
  c.ellipse(24, 36, 5 + f, 26, ['#f6d860', '#fff0a0', '#ffffff'], { glow: true, noSep: true });
  for (let i = 0; i < 8; i++) c.set(8 + hash2(i, f, 3) * 32, 6 + hash2(i, f, 4) * 60, '#f0e0ff');
  return c.outline(0.5);
}

export function drawMarketStall(): PC {
  const c = new PC(56, 48);
  const cloth = ramp('#c8483c', 5, 0.4);
  const cloth2 = ramp('#f0e8d8', 5, 0.3);
  const w = ramp('#a67a4a', 5, 0.35);
  c.limb(6, 46, 6, 14, 3, trunk);
  c.limb(50, 46, 50, 14, 3, trunk);
  for (let i = 0; i < 6; i++) c.poly([[2 + i * 9, 6], [11 + i * 9, 6], [11 + i * 9, 18], [6.5 + i * 9, 21], [2 + i * 9, 18]], i % 2 ? cloth : cloth2);
  c.poly([[3, 30], [53, 30], [53, 46], [3, 46]], w);
  c.rect(3, 30, 50, 2, w[4]);
  c.ellipse(14, 27, 4, 3, ramp('#e84a5a', 4)).ellipse(24, 27, 4, 3, ramp('#f2cf3a', 4)).ellipse(36, 26, 3, 4, ramp('#6a8af0', 4)).ellipse(44, 27, 3, 3, ramp('#6cc24a', 4));
  return c.outline();
}

// ─────────────────────────── Gebäude ───────────────────────────

export interface HouseTextures {
  wallDoor: THREE.Texture;
  wallWindow: THREE.Texture;
  roof: THREE.Texture;
}

function drawWall(door: boolean, plaster: string, beams: string): PC {
  const c = new PC(64, 40);
  const p = ramp(plaster, 5, 0.22);
  const b = ramp(beams, 5, 0.3);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 64; x++) c.set(x, y, p[2 + (hash2(x >> 1, y >> 1, 3) > 0.8 ? 1 : 0) - (hash2(x >> 2, y >> 2, 4) > 0.85 ? 1 : 0)]);
  // Fachwerk
  c.rect(0, 0, 64, 3, b[2]).rect(0, 37, 64, 3, b[1]).rect(0, 0, 3, 40, b[2]).rect(61, 0, 3, 40, b[1]).rect(30, 0, 3, 40, b[2]);
  c.rect(0, 18, 64, 2, b[2]);
  for (let i = 0; i < 15; i++) {
    c.rect(4 + i, 4 + i, 2, 1, b[2]);
    c.rect(59 - i, 4 + i, 2, 1, b[2]);
  }
  // Steinsockel
  for (let x = 0; x < 64; x++) for (let y = 33; y < 40; y++) c.set(x, y, stone[1 + ((x >> 3) + (y >> 2)) % 3]);
  if (door) {
    const d = ramp('#7a4a28', 5, 0.35);
    c.rect(38, 16, 16, 24, d[0]).rect(39, 17, 14, 23, d[2]).rect(39, 17, 14, 1, d[4]).rect(45, 17, 1, 23, d[1]);
    c.px(51, 29, '#f2cf3a').px(51, 30, '#c8a020');
    winDraw(c, 10, 8);
  } else {
    winDraw(c, 10, 8);
    winDraw(c, 40, 8);
  }
  return c;
}
function winDraw(c: PC, x: number, y: number): void {
  c.rect(x, y, 14, 12, '#4a3020').rect(x + 1, y + 1, 12, 10, '#6ab0d8').rect(x + 1, y + 1, 12, 3, '#a8dcf0');
  c.rect(x + 6, y + 1, 2, 10, '#4a3020').rect(x + 1, y + 5, 12, 1, '#4a3020');
  c.rect(x - 1, y + 12, 16, 2, '#8a5a36');
}
function drawRoof(col: string): PC {
  const c = new PC(32, 32);
  const r = ramp(col, 5, 0.34);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const row = y >> 3;
      const ox = row % 2 ? 4 : 0;
      const lx = (x + ox) % 8;
      const ly = y % 8;
      let k = 2 + (hash2((x + ox) >> 3, row, 7) > 0.6 ? 1 : 0);
      if (ly === 7) k = 0;
      else if (lx === 0) k = 1;
      else if (ly === 0) k = 4;
      c.set(x, y, r[k]);
    }
  }
  return c;
}

export function buildHouseTextures(variant: number): HouseTextures {
  const plaster = ['#eadfc4', '#e4d2b0', '#d8dce0'][variant % 3];
  const beams = ['#6a4628', '#5a3a24', '#4a4048'][variant % 3];
  const roofs = ['#b5503c', '#4a78a8', '#6a8a48', '#8a5a9a'];
  const mk = (pc: PC) => {
    const t = tex(pc.toCanvas());
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  return { wallDoor: mk(drawWall(true, plaster, beams)), wallWindow: mk(drawWall(false, plaster, beams)), roof: mk(drawRoof(roofs[variant % roofs.length])) };
}

export function drawCliffTexture(tint: string): PC {
  const r = ramp(tint, 5, 0.3);
  const c = new PC(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = pnoise(x / 6, y / 3, 6, 31) * 0.6 + pnoise(x / 2, y / 2, 16, 37) * 0.25 + hash2(x, y, 5) * 0.15;
      c.set(x, y, r[Math.max(0, Math.min(4, Math.floor(v * 5.4)))]);
    }
  }
  // Schichtfugen
  for (let i = 0; i < 4; i++) {
    const y = 4 + i * 8;
    for (let x = 0; x < 32; x++) if (hash2(x >> 2, i, 9) > 0.35) c.set(x, y + (hash2(x >> 3, i, 2) > 0.5 ? 1 : 0), r[0]);
  }
  return c;
}

export function drawWater(f: number): PC {
  const c = new PC(32, 32);
  const w = ['#2f6fb0', '#3a82c4', '#4a96d4', '#6ab2e4', '#b8e4f8'];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = pnoise((x + f * 4) / 8, y / 4, 4, 77) * 0.6 + pnoise(x / 4, (y + f * 2) / 2, 8, 79) * 0.4;
      c.set(x, y, w[Math.max(0, Math.min(3, Math.floor(v * 4.4)))]);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(hash2(i, f, 1) * 32);
    const y = Math.floor(hash2(i, f, 2) * 32);
    for (let k = 0; k < 4; k++) wrapSet(c, x + k, y, w[4]);
  }
  return c;
}

// ─────────────────────────── Partikel & Icons ───────────────────────────

export type ParticleKind = 'flame' | 'spark' | 'smoke' | 'leaf' | 'drop' | 'rock' | 'snow' | 'shard' | 'orb' | 'star' | 'ring' | 'petal' | 'dust' | 'bolt' | 'slash' | 'rune';

export function drawParticle(kind: ParticleKind): PC {
  const c = new PC(16, 16);
  const W = '#ffffff';
  switch (kind) {
    case 'flame':
      c.ellipse(8, 10, 5, 5.5, ['#b0b0b0', '#d8d8d8', '#f4f4f4', W], { glow: true });
      c.poly([[4, 9], [8, 0], [12, 9]], ['#c0c0c0', '#e0e0e0', W], { glow: true, noSep: true });
      break;
    case 'spark':
      c.rect(7, 2, 2, 12, W).rect(2, 7, 12, 2, W).rect(5, 5, 6, 6, W);
      break;
    case 'star':
      c.poly([[8, 0], [10, 6], [16, 8], [10, 10], [8, 16], [6, 10], [0, 8], [6, 6]], [W, W]);
      break;
    case 'smoke':
      c.ellipse(8, 8, 6.5, 6, ['#9a9a9a', '#c0c0c0', '#e6e6e6', W], { dither: 0.8 });
      c.ellipse(5, 6, 3, 3, ['#d0d0d0', W], { noSep: true });
      break;
    case 'dust':
      c.ellipse(8, 8, 5, 4, ['#b0b0b0', '#d8d8d8', W], { dither: 0.9 });
      break;
    case 'leaf':
      c.ellipse(8, 8, 6, 3, ['#a0a0a0', '#d0d0d0', W], { rot: -30 });
      c.limb(3, 12, 13, 4, 1, ['#808080'], { noSep: true });
      break;
    case 'petal':
      c.ellipse(8, 8, 4, 2.5, ['#c8c8c8', W], { rot: 30 });
      break;
    case 'drop':
      c.ellipse(8, 10, 4, 4, ['#a8a8a8', '#d8d8d8', W]);
      c.poly([[5, 9], [8, 2], [11, 9]], ['#d0d0d0', W], { noSep: true });
      c.px(6, 9, W);
      break;
    case 'rock':
      c.poly([[3, 6], [8, 2], [13, 5], [14, 11], [9, 14], [3, 12]], ['#606060', '#909090', '#c0c0c0', '#e8e8e8']);
      break;
    case 'snow':
      c.rect(7, 3, 2, 10, W).rect(3, 7, 10, 2, W).px(5, 5, W).px(10, 5, W).px(5, 10, W).px(10, 10, W);
      break;
    case 'shard':
      c.poly([[8, 0], [11, 8], [8, 16], [5, 8]], ['#b0b0b0', '#e0e0e0', W]);
      break;
    case 'orb':
      c.ellipse(8, 8, 6, 6, ['#707070', '#a0a0a0', '#d0d0d0', W, W], { glow: true });
      break;
    case 'ring':
      for (let a = 0; a < 48; a++) {
        const an = (a / 48) * Math.PI * 2;
        c.set(8 + Math.cos(an) * 6.4, 8 + Math.sin(an) * 6.4, W);
        c.set(7.5 + Math.cos(an) * 5.6, 7.5 + Math.sin(an) * 5.6, '#d0d0d0');
      }
      break;
    case 'bolt':
      c.poly([[9, 0], [4, 8], [8, 8], [5, 16], [12, 6], [8, 6], [11, 0]], [W, W]);
      break;
    case 'slash':
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const w = Math.sin(t * Math.PI) * 2.4;
        for (let k = -w; k <= w; k++) c.set(1 + i, 14 - i + k, W);
      }
      break;
    case 'rune':
      c.rect(7, 2, 2, 12, W).rect(4, 5, 8, 2, W).px(5, 11, W).px(10, 11, W).px(4, 12, W).px(11, 12, W);
      break;
  }
  return c;
}

/** Siegelstein: sechseckiger Runenstein. tier 0 normal, 1 Großsiegel, 2 Sternsiegel. */
export function drawSeal(tier = 0, open = false): PC {
  const c = new PC(16, 16);
  const body = [ramp('#7c8aa8', 5, 0.45), ramp('#4a9a8a', 5, 0.45), ramp('#8a5ad0', 5, 0.45)][tier];
  const glow = ['#9ad8ff', '#ffe27a', '#ffd0ff'][tier];
  c.poly([[8, 1], [14, 4.5], [14, 11.5], [8, 15], [2, 11.5], [2, 4.5]], body);
  c.rect(7, 4, 2, 8, glow).rect(5, 6, 6, 1, glow).px(5, 10, glow).px(10, 10, glow);
  if (open) c.ellipse(8, 8, 4, 4, [glow, '#ffffff'], { glow: true, noSep: true });
  c.px(4, 4, '#ffffff');
  return c.outline();
}

export function drawShadow(): PC {
  const c = new PC(32, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = (x - 15.5) / 15;
      const dy = (y - 7.5) / 7;
      const d = dx * dx + dy * dy;
      if (d < 1) c.set(x, y, '#101820', d < 0.55 ? 120 : (hash2(x, y, 1) > 0.5 ? 120 : 0));
    }
  }
  return c;
}

/** Sprechblasen-Symbole über Köpfen: '!' '?' 'z' '♥' '…' */
export function drawBubble(sym: '!' | '?' | 'z' | 'heart' | 'dots' | 'quest'): PC {
  const c = new PC(16, 18);
  c.ellipse(8, 7, 7, 6.5, ['#d8d8e0', '#f4f4f8', '#ffffff'], { dither: 0 });
  c.poly([[5, 12], [8, 17], [10, 12]], ['#f4f4f8', '#ffffff'], { noSep: true });
  const d = '#d83838';
  if (sym === '!') c.rect(7, 2, 2, 6, d).rect(7, 10, 2, 2, d);
  else if (sym === 'quest') c.rect(7, 2, 2, 6, '#e0a010').rect(7, 10, 2, 2, '#e0a010');
  else if (sym === '?') c.rect(5, 2, 5, 2, '#3858c8').rect(9, 3, 2, 3, '#3858c8').rect(7, 6, 2, 2, '#3858c8').rect(7, 10, 2, 2, '#3858c8');
  else if (sym === 'z') c.rect(5, 3, 6, 1, '#4868a8').rect(5, 10, 6, 1, '#4868a8').px(9, 4, '#4868a8').px(8, 5, '#4868a8').px(8, 6, '#4868a8').px(7, 7, '#4868a8').px(6, 8, '#4868a8').px(6, 9, '#4868a8');
  else if (sym === 'heart') c.rect(4, 4, 3, 3, d).rect(9, 4, 3, 3, d).rect(5, 6, 6, 3, d).rect(6, 9, 4, 1, d).rect(7, 10, 2, 1, d);
  else c.rect(4, 7, 2, 2, '#505060').rect(7, 7, 2, 2, '#505060').rect(10, 7, 2, 2, '#505060');
  return c.outline(0.25);
}
