// Die Region Valmora als Kachelwelt. Handgesetzte Zonen, Wege und Orte, organisch
// aufgelockert durch deterministisches Rauschen. Reine Daten – keine Grafik.
import { fbm, hash2 } from '../core/rng';

export const W = 112;
export const H = 96;

export const G = { GRASS: 0, PATH: 1, SAND: 2, DIRT: 3, ROCK: 4, SNOW: 5, ASH: 6, PLAZA: 7, WATER: 8, FOREST: 9, LAVA: 10, RUIN: 11, PLANKS: 12, RUNE: 13, ICE: 14 } as const;
export const P = {
  NONE: 0, TREE: 1, TREE2: 2, PINE: 3, SNOWPINE: 4, DEADTREE: 5, BUSH: 6, ROCK: 7, BIGROCK: 8, TALLGRASS: 9, FLOWER: 10,
  CRYSTAL: 11, STUMP: 12, CLIFF: 13, FENCE: 14, SIGN: 15, HOUSE: 16, BLOCK: 17, ASHROCK: 18, PILLAR: 19, ICECRYSTAL: 20, REED: 21,
} as const;
/** Geländezustand einer Kachel (durch Attacken verändert, bleibt in der Welt bestehen). */
export const S = { NONE: 0, BURNT: 1, WET: 2, FROZEN: 3, OVERGROWN: 4, RUBBLE: 5, BURNING: 6, SNOWED: 7 } as const;

export const Z = { NONE: 0, ERLENHAIN: 1, WIESEN: 2, MOOS: 3, TALFURT: 4, GLUT: 5, SEE: 6, FROST: 7, STERNWARTE: 8 } as const;

export interface ZoneDef {
  id: number;
  name: string;
  sub: string;
  rect: [number, number, number, number]; // x0, z0, x1, z1
  elev: number;
  amp: number;
  wall: 'trees' | 'cliff' | 'pines';
  cliffTint: number;
  levels: [number, number];
  spawns: [string, number][];
  population: number;
  music: string;
}

export const ZONES: ZoneDef[] = [
  { id: Z.NONE, name: '', sub: '', rect: [0, 0, 0, 0], elev: 0, amp: 0, wall: 'trees', cliffTint: 0, levels: [1, 1], spawns: [], population: 0, music: 'field' },
  { id: Z.ERLENHAIN, name: 'Erlenhain', sub: 'Dorf am Rand des Tals', rect: [6, 66, 32, 90], elev: 0, amp: 0.2, wall: 'trees', cliffTint: 0, levels: [2, 3], spawns: [], population: 0, music: 'town' },
  {
    id: Z.WIESEN, name: 'Flüsterwiesen', sub: 'Wo das Gras Geschichten erzählt', rect: [36, 62, 70, 90], elev: 0.3, amp: 0.7, wall: 'trees', cliffTint: 0, levels: [2, 5],
    spawns: [['wuschel', 34], ['pieplo', 30], ['krabbelik', 24], ['fuenkchen', 8], ['moosel', 2], ['tropfel', 2]], population: 13, music: 'field',
  },
  {
    id: Z.MOOS, name: 'Moosgrund', sub: 'Der alte Wald', rect: [76, 60, 106, 90], elev: 0.6, amp: 0.6, wall: 'trees', cliffTint: 0, levels: [6, 10],
    spawns: [['krabbelik', 24], ['pieplo', 14], ['fuenkchen', 18], ['schemel', 14], ['sandrill', 14], ['kieselkroete', 10], ['moosel', 3], ['zuendel', 3]], population: 13, music: 'forest',
  },
  { id: Z.TALFURT, name: 'Talfurt', sub: 'Stadt an der Furt', rect: [80, 34, 104, 54], elev: 1.2, amp: 0.15, wall: 'cliff', cliffTint: 0, levels: [10, 12], spawns: [], population: 0, music: 'town' },
  {
    id: Z.GLUT, name: 'Glutkamm', sub: 'Der schwelende Grat', rect: [44, 28, 74, 56], elev: 2.8, amp: 1.0, wall: 'cliff', cliffTint: 1, levels: [15, 20],
    spawns: [['aschling', 24], ['kieselkroete_glut', 24], ['sandrill', 18], ['zuendel', 8], ['schemel', 12], ['lichtel', 10], ['duenenwurm', 4]], population: 12, music: 'ridge',
  },
  {
    id: Z.SEE, name: 'Kristallsee', sub: 'Stilles Wasser, fremdes Licht', rect: [6, 36, 38, 60], elev: 0.2, amp: 0.45, wall: 'trees', cliffTint: 0, levels: [10, 15],
    spawns: [['quellux', 24], ['kieselkroete', 16], ['tropfel', 12], ['wuschel', 12], ['lichtel', 12], ['pieplo', 10], ['boeenschwinge', 5], ['fuenkchen', 9]], population: 11, music: 'field',
  },
  {
    id: Z.FROST, name: 'Frostkuppe', sub: 'Schnee, der aus Skjorn kam', rect: [28, 6, 70, 24], elev: 4.4, amp: 0.8, wall: 'cliff', cliffTint: 2, levels: [20, 25],
    spawns: [['floeckel', 28], ['wuschel_skjorn', 24], ['schemel', 10], ['glimmfalter', 9], ['geroellpanzer', 7], ['nachtalb', 5], ['firnpranke', 4], ['gewittrich', 2]], population: 12, music: 'frost',
  },
  {
    id: Z.STERNWARTE, name: 'Sternwarte', sub: 'Ruine über den Wolken', rect: [6, 6, 24, 22], elev: 5.4, amp: 0.2, wall: 'cliff', cliffTint: 2, levels: [24, 28],
    spawns: [['schemel', 20], ['nachtalb', 10], ['lichtel', 20], ['auralis', 8]], population: 4, music: 'ruin',
  },
];

export interface Gate {
  id: string;
  tiles: [number, number][];
  flag: string;
  /** Kristallbarriere statt Wächter. */
  crystals?: boolean;
}

export const GATES: Gate[] = [
  { id: 'gate_a', tiles: [[33, 77], [33, 78], [33, 79]], flag: 'hasStarter' },
  { id: 'gate_b', tiles: [[72, 75], [72, 76], [72, 77]], flag: 'main1_done' },
  { id: 'gate_e', tiles: [[36, 60], [37, 60], [38, 60]], flag: 'main2_done' },
  { id: 'gate_c', tiles: [[78, 43], [78, 44], [78, 45]], flag: 'has_siegel' },
  { id: 'gate_d', tiles: [[57, 26], [58, 26], [59, 26]], flag: 'main4_done', crystals: true },
];

/** Wichtige Orte (Kachelkoordinaten). */
export const POI = {
  playerStart: [17.5, 82.5],
  wells: [[20, 77], [97, 43]] as [number, number][],
  campfires: [[86, 74], [33, 55], [64, 43], [55, 17], [19, 19]] as [number, number][],
  rifts: [[98, 66], [61, 31], [10, 40], [14, 9]] as [number, number][],
  stalls: [[25, 80], [100, 46]] as [number, number][],
  signs: [
    [30, 77, 'Flüsterwiesen →\nOhne Runling kein Durchgang!'],
    [70, 75, 'Moosgrund →\nAchtung: Fremde Wesen gesichtet.'],
    [93, 58, '↑ Talfurt · Stadt an der Furt'],
    [38, 63, '↑ Kristallsee\nStarke Runlinge! (Stufe 10+)'],
    [76, 43, '← Glutkamm\nNur mit Hütersiegel.'],
    [59, 29, '↑ Frostkuppe · Sternwarte'],
    [26, 13, '← Sternwarte von Valmora'],
  ] as [number, number, string][],
};

export interface HouseDef {
  x: number;
  z: number;
  w: number;
  d: number;
  variant: number;
  h?: number;
}

export const HOUSES: HouseDef[] = [
  // Erlenhain
  { x: 9, z: 69, w: 4, d: 3, variant: 0 },
  { x: 15, z: 68, w: 4, d: 3, variant: 1 },
  { x: 23, z: 69, w: 5, d: 3, variant: 3, h: 2.6 },
  { x: 9, z: 84, w: 4, d: 3, variant: 2 },
  { x: 26, z: 84, w: 4, d: 3, variant: 0 },
  // Talfurt
  { x: 94, z: 35, w: 6, d: 3, variant: 3, h: 3.0 },
  { x: 101, z: 38, w: 3, d: 3, variant: 1 },
  { x: 100, z: 49, w: 4, d: 3, variant: 2 },
  { x: 94, z: 49, w: 4, d: 3, variant: 0 },
  { x: 82, z: 37, w: 4, d: 3, variant: 1 },
  { x: 82, z: 48, w: 4, d: 3, variant: 3 },
  // Einsiedlerhütte
  { x: 89, z: 84, w: 3, d: 3, variant: 2 },
];

const PATHS: { pts: [number, number][]; width: number; ground: number }[] = [
  // Erlenhain
  { pts: [[11, 73], [16, 75], [20, 78], [33, 78]], width: 1.3, ground: G.PATH },
  { pts: [[11, 83], [17, 81], [20, 78]], width: 1.2, ground: G.PATH },
  { pts: [[28, 83], [24, 80], [20, 78]], width: 1.2, ground: G.PATH },
  { pts: [[17, 71], [18, 75], [20, 78]], width: 1.2, ground: G.PATH },
  { pts: [[25, 72], [23, 76], [20, 78]], width: 1.2, ground: G.PATH },
  // Flüsterwiesen
  { pts: [[33, 78], [44, 78], [50, 74], [58, 76], [64, 74], [76, 76]], width: 1.3, ground: G.PATH },
  { pts: [[44, 78], [40, 70], [37, 64], [37, 57]], width: 1.1, ground: G.PATH },
  // Moosgrund
  { pts: [[76, 76], [84, 76], [90, 72], [92, 64], [92, 54]], width: 1.3, ground: G.DIRT },
  { pts: [[84, 76], [82, 83], [88, 87]], width: 1.0, ground: G.DIRT },
  { pts: [[90, 72], [97, 76], [100, 80]], width: 0.9, ground: G.DIRT },
  { pts: [[92, 66], [97, 67]], width: 0.9, ground: G.DIRT },
  // Talfurt
  { pts: [[92, 54], [92, 46], [96, 44], [96, 39]], width: 1.4, ground: G.PLAZA },
  { pts: [[96, 44], [86, 44], [74, 44]], width: 1.4, ground: G.PLAZA },
  { pts: [[96, 44], [102, 44], [102, 47]], width: 1.2, ground: G.PLAZA },
  // Glutkamm
  { pts: [[74, 44], [66, 44], [60, 40], [58, 32], [58, 24]], width: 1.3, ground: G.ROCK },
  { pts: [[60, 40], [50, 44], [38, 46]], width: 1.1, ground: G.ROCK },
  // Kristallsee
  { pts: [[37, 57], [36, 55], [32, 53], [33, 47], [38, 46]], width: 1.1, ground: G.PATH },
  { pts: [[32, 53], [28, 55], [20, 56], [12, 52], [10, 42]], width: 0.9, ground: G.SAND },
  // Frostkuppe
  { pts: [[58, 24], [58, 18], [48, 14], [36, 14], [24, 14]], width: 1.3, ground: G.ROCK },
  // Sternwarte
  { pts: [[24, 14], [19, 14]], width: 1.3, ground: G.RUIN },
];

export class World {
  readonly ground = new Uint8Array(W * H);
  readonly prop = new Uint8Array(W * H);
  readonly state = new Uint8Array(W * H);
  readonly zone = new Uint8Array(W * H);
  /** Tiefe im Wall (0 = begehbar, 1.. = Wandtiefe). */
  readonly wallDepth = new Uint8Array(W * H);
  /** Höhen an den Kachelecken, (W+1)×(H+1). */
  readonly hgt = new Float32Array((W + 1) * (H + 1));
  readonly variant = new Uint8Array(W * H);
  gateOpen: Record<string, boolean> = {};
  /** Vom Startpunkt aus erreichbare Kacheln (alle Tore offen). */
  reach: Uint8Array;

  constructor() {
    this.generate();
    this.reach = this.reachable(Math.floor(POI.playerStart[0]), Math.floor(POI.playerStart[1]), true);
  }

  idx(x: number, z: number): number {
    return z * W + x;
  }
  inb(x: number, z: number): boolean {
    return x >= 0 && z >= 0 && x < W && z < H;
  }

  private generate(): void {
    const { ground, prop, zone } = this;
    ground.fill(G.GRASS);
    // 1) Zonen ausstanzen (organische Ränder)
    for (const zd of ZONES) {
      if (!zd.id) continue;
      const [x0, z0, x1, z1] = zd.rect;
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.min(x - x0, x1 - x, z - z0, z1 - z);
          const n = fbm(x * 0.21, z * 0.21, 17 + zd.id * 3, 3) * 3.2;
          if (d >= n - 0.2) zone[this.idx(x, z)] = zd.id;
        }
      }
    }
    // 2) Korridore
    const corridor = (xa: number, za: number, xb: number, zb: number, zid: number) => {
      const steps = Math.max(Math.abs(xb - xa), Math.abs(zb - za));
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(xa + ((xb - xa) * i) / steps);
        const z = Math.round(za + ((zb - za) * i) / steps);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (this.inb(x + dx, z + dz) && !zone[this.idx(x + dx, z + dz)]) zone[this.idx(x + dx, z + dz)] = zid;
      }
    };
    corridor(30, 78, 38, 78, Z.WIESEN);
    corridor(68, 76, 78, 76, Z.WIESEN);
    corridor(92, 52, 92, 62, Z.MOOS);
    corridor(72, 44, 82, 44, Z.GLUT);
    corridor(58, 22, 58, 30, Z.GLUT);
    corridor(22, 14, 30, 14, Z.FROST);
    corridor(37, 56, 37, 64, Z.SEE);
    corridor(36, 46, 46, 46, Z.SEE);

    // 3) Wandtiefe (BFS von begehbaren Kacheln)
    const depth = this.wallDepth;
    depth.fill(255);
    let frontier: number[] = [];
    for (let i = 0; i < W * H; i++) if (zone[i]) { depth[i] = 0; frontier.push(i); }
    const nearestZone = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) nearestZone[i] = zone[i];
    while (frontier.length) {
      const next: number[] = [];
      for (const i of frontier) {
        const x = i % W;
        const z = (i / W) | 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const nz = z + dz;
          if (!this.inb(nx, nz)) continue;
          const j = this.idx(nx, nz);
          if (depth[j] !== 255) continue;
          depth[j] = Math.min(250, depth[i] + 1);
          nearestZone[j] = nearestZone[i];
          next.push(j);
        }
      }
      frontier = next;
    }

    // 4) Grundboden je Zone
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const i = this.idx(x, z);
        const zid = nearestZone[i];
        this.variant[i] = Math.floor(hash2(x, z, 5) * 4);
        switch (zid) {
          case Z.MOOS: ground[i] = G.FOREST; break;
          case Z.GLUT: ground[i] = fbm(x * 0.3, z * 0.3, 44, 2) > 0.55 ? G.ROCK : G.ASH; break;
          case Z.FROST: ground[i] = G.SNOW; break;
          case Z.STERNWARTE: ground[i] = G.SNOW; break;
          case Z.TALFURT: ground[i] = G.GRASS; break;
          default: ground[i] = G.GRASS;
        }
      }
    }

    // 5) Wasser, Lava, Eis
    const blob = (cx: number, cz: number, rx: number, rz: number, g: number, seed: number, onlyZone = true) => {
      for (let z = Math.floor(cz - rz - 2); z <= cz + rz + 2; z++) {
        for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
          if (!this.inb(x, z)) continue;
          const dx = (x + 0.5 - cx) / rx;
          const dz = (z + 0.5 - cz) / rz;
          const d = dx * dx + dz * dz + (fbm(x * 0.4, z * 0.4, seed, 2) - 0.5) * 0.7;
          if (d < 1 && (!onlyZone || zone[this.idx(x, z)])) ground[this.idx(x, z)] = g;
        }
      }
    };
    blob(20, 47.5, 9.5, 6.2, G.WATER, 201);
    blob(56.5, 85, 3.2, 2.4, G.WATER, 202);
    blob(50, 36, 3, 2.4, G.LAVA, 203);
    blob(68.5, 51, 2.8, 2.2, G.LAVA, 204);
    blob(48, 49.5, 2.2, 1.8, G.LAVA, 205);
    blob(44, 19.5, 3.6, 2.6, G.ICE, 206);
    blob(64, 20, 2.4, 1.8, G.ICE, 207);
    // Fluss durch Talfurt
    for (let z = 30; z <= 56; z++) {
      const rx = 89 + Math.round(Math.sin(z * 0.35) * 0.6);
      for (let x = rx; x <= rx + 1; x++) if (zone[this.idx(x, z)] === Z.TALFURT) ground[this.idx(x, z)] = G.WATER;
    }
    // Sand um Wasser
    for (let z = 1; z < H - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        const i = this.idx(x, z);
        if (ground[i] !== G.GRASS) continue;
        let near = false;
        for (let dz = -2; dz <= 2 && !near; dz++) for (let dx = -2; dx <= 2; dx++) if (this.inb(x + dx, z + dz) && ground[this.idx(x + dx, z + dz)] === G.WATER && Math.abs(dx) + Math.abs(dz) <= 2) { near = true; break; }
        if (near && nearestZone[i] === Z.SEE) ground[i] = G.SAND;
      }
    }

    // 6) Stadtplätze
    const plaza = (cx: number, cz: number, r: number, g: number) => {
      for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (!this.inb(x, z)) continue;
        if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) <= r && ground[this.idx(x, z)] !== G.WATER) ground[this.idx(x, z)] = g;
      }
    };
    plaza(20.5, 77.5, 3.2, G.PATH);
    plaza(96.5, 43.5, 4.2, G.PLAZA);
    plaza(14.5, 14.5, 6.4, G.RUIN);
    plaza(14.5, 14.5, 2.4, G.RUNE);

    // 7) Bewuchs & Streuobjekte
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const i = this.idx(x, z);
        const zid = zone[i];
        const g = ground[i];
        if (!zid) {
          // Wall
          const wz = ZONES[nearestZone[i]];
          const dp = depth[i];
          if (g === G.WATER) continue;
          if (wz.wall === 'cliff') prop[i] = dp <= 7 ? P.CLIFF : P.NONE;
          else if (dp <= 6) prop[i] = nearestZone[i] === Z.MOOS || hash2(x, z, 8) > 0.5 ? P.TREE2 : P.TREE;
          continue;
        }
        if (g === G.WATER || g === G.LAVA || g === G.ICE || g === G.PLAZA || g === G.RUIN || g === G.RUNE || g === G.PATH) continue;
        const r = hash2(x, z, 31);
        const patch = fbm(x * 0.16, z * 0.16, 91, 3);
        switch (zid) {
          case Z.ERLENHAIN:
            if (r < 0.02) prop[i] = P.TREE;
            else if (r < 0.07) prop[i] = P.FLOWER;
            else if (r < 0.085) prop[i] = P.BUSH;
            break;
          case Z.WIESEN:
            if (patch > 0.56) prop[i] = r < 0.9 ? P.TALLGRASS : P.FLOWER;
            else if (r < 0.022) prop[i] = P.TREE;
            else if (r < 0.065) prop[i] = P.FLOWER;
            else if (r < 0.08) prop[i] = P.BUSH;
            else if (r < 0.088) prop[i] = P.ROCK;
            break;
          case Z.MOOS:
            if (r < 0.15) prop[i] = r < 0.08 ? P.TREE2 : P.TREE;
            else if (patch > 0.57) prop[i] = P.TALLGRASS;
            else if (r < 0.19) prop[i] = P.BUSH;
            else if (r < 0.2) prop[i] = P.STUMP;
            else if (r < 0.212) prop[i] = P.ROCK;
            else if (r < 0.24) prop[i] = P.FLOWER;
            break;
          case Z.TALFURT:
            if (r < 0.02) prop[i] = P.TREE;
            else if (r < 0.06) prop[i] = P.FLOWER;
            break;
          case Z.SEE:
            if (g === G.SAND) {
              if (r < 0.16) prop[i] = P.REED;
              else if (r < 0.19) prop[i] = P.ROCK;
            } else if (patch > 0.6) prop[i] = P.TALLGRASS;
            else if (r < 0.035) prop[i] = P.TREE;
            else if (r < 0.08) prop[i] = P.FLOWER;
            else if (r < 0.095) prop[i] = P.ROCK;
            else if (r < 0.11) prop[i] = P.BUSH;
            break;
          case Z.GLUT:
            if (r < 0.05) prop[i] = P.ASHROCK;
            else if (r < 0.07) prop[i] = P.BIGROCK;
            else if (r < 0.095) prop[i] = P.DEADTREE;
            break;
          case Z.FROST:
            if (r < 0.07) prop[i] = P.SNOWPINE;
            else if (r < 0.09) prop[i] = P.ROCK;
            else if (r < 0.102) prop[i] = P.ICECRYSTAL;
            break;
          case Z.STERNWARTE:
            if (r < 0.04) prop[i] = P.ICECRYSTAL;
            else if (r < 0.07) prop[i] = P.CRYSTAL;
            else if (r < 0.09) prop[i] = P.ROCK;
            break;
        }
      }
    }

    // 8) Wege (räumen Objekte)
    for (const p of PATHS) {
      for (let s = 0; s < p.pts.length - 1; s++) {
        const [xa, za] = p.pts[s];
        const [xb, zb] = p.pts[s + 1];
        const len = Math.hypot(xb - xa, zb - za);
        const steps = Math.ceil(len * 3);
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const cx = xa + (xb - xa) * t + 0.5 + (fbm(k * 0.1 + s * 7, 3.3, 55, 2) - 0.5) * 0.8;
          const cz = za + (zb - za) * t + 0.5 + (fbm(4.4, k * 0.1 + s * 7, 56, 2) - 0.5) * 0.8;
          const r = p.width + 1.2;
          for (let z = Math.floor(cz - r); z <= cz + r; z++) {
            for (let x = Math.floor(cx - r); x <= cx + r; x++) {
              if (!this.inb(x, z)) continue;
              const i = this.idx(x, z);
              const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
              if (!zone[i]) continue;
              if (d <= p.width) {
                if (ground[i] === G.WATER) ground[i] = G.PLANKS;
                else if (ground[i] !== G.PLAZA && ground[i] !== G.RUIN && ground[i] !== G.RUNE && ground[i] !== G.PLANKS && ground[i] !== G.LAVA) ground[i] = p.ground;
                prop[i] = P.NONE;
              } else if (d <= p.width + 0.9) {
                const pr = prop[i];
                if (pr !== P.TALLGRASS && pr !== P.FLOWER && pr !== P.REED) prop[i] = P.NONE;
              }
            }
          }
        }
      }
    }

    // 9) Häuser, Brunnen, Feuer, Schilder, Risse: Platz schaffen + blockieren
    const clear = (cx: number, cz: number, r: number) => {
      for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (this.inb(x, z) && zone[this.idx(x, z)]) prop[this.idx(x, z)] = P.NONE;
      }
    };
    for (const h of HOUSES) {
      for (let z = h.z - 1; z <= h.z + h.d; z++) for (let x = h.x - 1; x <= h.x + h.w; x++) {
        if (!this.inb(x, z)) continue;
        const i = this.idx(x, z);
        if (!zone[i]) zone[i] = nearestZone[i];
        prop[i] = P.NONE;
        if (ground[i] === G.WATER) ground[i] = G.GRASS;
      }
      for (let z = h.z; z < h.z + h.d; z++) for (let x = h.x; x < h.x + h.w; x++) prop[this.idx(x, z)] = P.HOUSE;
    }
    for (const [x, z] of POI.wells) { clear(x + 0.5, z + 0.5, 1.5); prop[this.idx(x, z)] = P.BLOCK; }
    for (const [x, z] of POI.campfires) { clear(x + 0.5, z + 0.5, 2); prop[this.idx(x, z)] = P.BLOCK; if (ground[this.idx(x, z)] === G.WATER) ground[this.idx(x, z)] = G.GRASS; }
    for (const [x, z] of POI.rifts) { clear(x + 0.5, z + 0.5, 2.5); prop[this.idx(x, z)] = P.BLOCK; }
    for (const [x, z] of POI.stalls) { clear(x + 0.5, z + 0.5, 1.5); prop[this.idx(x, z)] = P.BLOCK; prop[this.idx(x + 1, z)] = P.BLOCK; }
    for (const [x, z] of POI.signs) { prop[this.idx(x, z)] = P.SIGN; }
    // Weide in Erlenhain
    for (let x = 7; x <= 13; x++) { prop[this.idx(x, 74)] = P.FENCE; prop[this.idx(x, 79)] = P.FENCE; }
    for (let x = 8; x <= 12; x++) for (let z = 75; z <= 78; z++) prop[this.idx(x, z)] = hash2(x, z, 3) > 0.7 ? P.FLOWER : P.NONE;
    // Sternwarte: Säulenring
    for (let a = 0; a < 10; a++) {
      const an = (a / 10) * Math.PI * 2 + 0.3;
      const x = Math.round(14 + Math.cos(an) * 6.5);
      const z = Math.round(14 + Math.sin(an) * 6.5);
      if (Math.abs(z - 14) <= 1 && x > 14) continue; // Eingang im Osten
      if (zone[this.idx(x, z)]) prop[this.idx(x, z)] = P.PILLAR;
    }
    clear(14.5, 12.5, 3.2);
    // Alpha-Lichtung im Moosgrund
    clear(100.5, 80.5, 3.2);
    for (let z = 78; z <= 83; z++) for (let x = 98; x <= 103; x++) if (hash2(x, z, 77) > 0.55) prop[this.idx(x, z)] = P.TALLGRASS;
    // Kristallbarriere
    for (const g of GATES) if (g.crystals) for (const [x, z] of g.tiles) prop[this.idx(x, z)] = P.CRYSTAL;
    // Startpunkt frei
    clear(POI.playerStart[0], POI.playerStart[1], 1.5);

    // 10) Höhen
    const elev = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) elev[i] = ZONES[nearestZone[i]].elev;
    const tmp = new Float32Array(W * H);
    for (let pass = 0; pass < 3; pass++) {
      const R = 3;
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        let s = 0;
        let n = 0;
        for (let dx = -R; dx <= R; dx++) { const xx = x + dx; if (xx >= 0 && xx < W) { s += elev[z * W + xx]; n++; } }
        tmp[z * W + x] = s / n;
      }
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        let s = 0;
        let n = 0;
        for (let dz = -R; dz <= R; dz++) { const zz = z + dz; if (zz >= 0 && zz < H) { s += tmp[zz * W + x]; n++; } }
        elev[z * W + x] = s / n;
      }
    }
    const flat = (x: number, z: number): number => {
      // Ebene Bereiche: Wege, Plätze, Häuser → weniger Relief
      const xi = Math.max(0, Math.min(W - 1, Math.floor(x)));
      const zi = Math.max(0, Math.min(H - 1, Math.floor(z)));
      const g = ground[zi * W + xi];
      const pr = prop[zi * W + xi];
      if (pr === P.HOUSE || g === G.PLAZA || g === G.RUIN || g === G.RUNE || g === G.PLANKS) return 0.1;
      if (g === G.WATER || g === G.SAND || g === G.LAVA || g === G.ICE) return 0.2;
      if (g === G.PATH || g === G.DIRT) return 0.5;
      return 1;
    };
    for (let z = 0; z <= H; z++) {
      for (let x = 0; x <= W; x++) {
        let e = 0;
        let amp = 0;
        let fl = 0;
        let n = 0;
        let water = 0;
        for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
          const xx = x + dx;
          const zz = z + dz;
          if (xx < 0 || zz < 0 || xx >= W || zz >= H) continue;
          const i = zz * W + xx;
          e += elev[i];
          amp += ZONES[nearestZone[i]].amp;
          fl += flat(xx, zz);
          if (ground[i] === G.WATER || ground[i] === G.LAVA) water++;
          n++;
        }
        e /= n;
        amp /= n;
        fl /= n;
        let h = e + (fbm(x * 0.13, z * 0.13, 300, 4) - 0.5) * 3.3 * amp * fl;
        if (water === n) h -= 0.55;
        else if (water > 0) h -= 0.2;
        this.hgt[z * (W + 1) + x] = h;
      }
    }
  }

  /** Bodenhöhe an beliebiger Position (bilinear). */
  heightAt(x: number, z: number): number {
    x = Math.max(0, Math.min(W - 0.001, x));
    z = Math.max(0, Math.min(H - 0.001, z));
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const fx = x - xi;
    const fz = z - zi;
    const s = W + 1;
    const a = this.hgt[zi * s + xi];
    const b = this.hgt[zi * s + xi + 1];
    const c = this.hgt[(zi + 1) * s + xi];
    const d = this.hgt[(zi + 1) * s + xi + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }

  /** Wasserspiegel/Lavaspiegel einer Kachel. */
  liquidLevel(x: number, z: number): number {
    const s = W + 1;
    let m = Infinity;
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) m = Math.min(m, this.hgt[(z + dz) * s + x + dx]);
    return m + 0.42;
  }

  zoneAt(x: number, z: number): number {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    if (!this.inb(xi, zi)) return 0;
    return this.zone[this.idx(xi, zi)];
  }

  private gateBlocked(x: number, z: number): boolean {
    for (const g of GATES) {
      if (this.gateOpen[g.id]) continue;
      for (const [gx, gz] of g.tiles) if (gx === x && gz === z) return true;
    }
    return false;
  }

  tileBlocked(x: number, z: number, ignoreGates = false): boolean {
    if (!this.inb(x, z)) return true;
    const i = this.idx(x, z);
    if (!this.zone[i]) return true;
    const g = this.ground[i];
    if (g === G.WATER || g === G.LAVA) return true;
    const p = this.prop[i];
    if (p !== P.NONE && p !== P.TALLGRASS && p !== P.FLOWER && p !== P.REED) {
      // Kristallbarrieren zählen als Tor
      if (!(ignoreGates && p === P.CRYSTAL && GATES.some((g) => g.crystals && g.tiles.some(([gx, gz]) => gx === x && gz === z)))) return true;
    }
    if (!ignoreGates && this.gateBlocked(x, z)) return true;
    return false;
  }

  /** Kreis-Kollision gegen blockierte Kacheln. */
  canStand(x: number, z: number, r = 0.28): boolean {
    const x0 = Math.floor(x - r);
    const x1 = Math.floor(x + r);
    const z0 = Math.floor(z - r);
    const z1 = Math.floor(z + r);
    for (let tz = z0; tz <= z1; tz++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!this.tileBlocked(tx, tz)) continue;
        const cx = Math.max(tx, Math.min(x, tx + 1));
        const cz = Math.max(tz, Math.min(z, tz + 1));
        if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r) return false;
      }
    }
    return true;
  }

  /** Nächste freie Position (Spirale). */
  findFree(x: number, z: number, maxR = 6): [number, number] {
    if (this.canStand(x, z, 0.35)) return [x, z];
    for (let r = 0.5; r <= maxR; r += 0.5) {
      for (let a = 0; a < 16; a++) {
        const an = (a / 16) * Math.PI * 2;
        const nx = x + Math.cos(an) * r;
        const nz = z + Math.sin(an) * r;
        if (this.canStand(nx, nz, 0.35)) return [nx, nz];
      }
    }
    return [x, z];
  }

  /** Sichtlinie auf Kachelebene (für Trainer-Blickkontakt). */
  lineClear(xa: number, za: number, xb: number, zb: number): boolean {
    const steps = Math.ceil(Math.hypot(xb - xa, zb - za) * 2);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.tileBlocked(Math.floor(xa + (xb - xa) * t), Math.floor(za + (zb - za) * t), true)) return false;
    }
    return true;
  }

  /** Erreichbare Kacheln ab Start (für Tests; Tore optional offen). */
  reachable(sx: number, sz: number, gatesOpen: boolean): Uint8Array {
    const seen = new Uint8Array(W * H);
    const stack = [this.idx(sx, sz)];
    seen[stack[0]] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % W;
      const z = (i / W) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (!this.inb(nx, nz)) continue;
        const j = this.idx(nx, nz);
        if (seen[j] || this.tileBlocked(nx, nz, gatesOpen)) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    return seen;
  }
}
