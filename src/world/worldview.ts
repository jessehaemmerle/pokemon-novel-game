// 3D-Darstellung der Kachelwelt: Geländenetz mit Textur-Atlas, Wasser, instanzierte
// Vegetation (gekreuzte Sprite-Flächen), Felswände und Häuser. Kacheln und Objekte
// lassen sich zur Laufzeit ändern (Brand, Pfützen, Eis, Bewuchs …).
import * as THREE from 'three';
import { hash2 } from '../core/rng';
import {
  loadTileAtlas, T, type TileAtlas, softTexture, repeatTexture, houseTextures,
} from '../gfx/assets';
import { addWind, depthMaterialFor } from '../gfx/render';
import { G, P, S, W, H, Z, ZONES, HOUSES, type World } from './world';

interface PropCfg {
  tex: THREE.Texture;
  w: number;
  h: number;
  crossed: boolean;
  jitter: number;
  scaleVar: number;
  spare: number;
  sink?: number;
}

interface PropRec {
  type: number;
  id: number;
  matrix: THREE.Matrix4;
  hidden: boolean;
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class WorldView {
  readonly group = new THREE.Group();
  readonly atlas: TileAtlas;
  private terrain!: THREE.Mesh;
  private uvAttr!: THREE.BufferAttribute;
  private tileVert = new Int32Array(W * H).fill(-1);
  private water!: THREE.Mesh;
  private waterTex: THREE.Texture[] = [];
  private waterNormal!: THREE.Texture;
  private propMeshes = new Map<number, THREE.InstancedMesh>();
  private propCfg = new Map<number, PropCfg>();
  private propCount = new Map<number, number>();
  private propRecs = new Map<number, PropRec>();
  private tempHidden: PropRec[] = [];
  private uvDirty = false;
  private time = 0;

  constructor(readonly world: World) {
    this.atlas = loadTileAtlas();
    this.buildTerrain();
    this.buildWater();
    this.buildCliffs();
    this.buildProps();
    this.buildHouses();
  }

  // ───────────── Gelände ─────────────

  tileIndexFor(x: number, z: number): number {
    const w = this.world;
    const i = w.idx(x, z);
    const st = w.state[i];
    const v = w.variant[i];
    switch (st) {
      case S.BURNT: return T.BURNT;
      case S.BURNING: return T.BURNING;
      case S.WET: return T.WET;
      case S.FROZEN: return T.FROZEN;
      case S.OVERGROWN: return T.OVERGROWN;
      case S.RUBBLE: return T.RUBBLE;
      case S.SNOWED: return T.SNOW;
    }
    switch (w.ground[i]) {
      case G.GRASS: return [T.GRASS_A, T.GRASS_B, T.GRASS_A, T.GRASS_C][v];
      case G.PATH: return v % 2 ? T.PATH_B : T.PATH_A;
      case G.SAND: return T.SAND;
      case G.DIRT: return T.DIRT;
      case G.ROCK: return T.ROCK;
      case G.SNOW: return v % 2 ? T.SNOW_B : T.SNOW;
      case G.ASH: return v === 2 ? T.ASH_B : T.ASH;
      case G.PLAZA: return T.PLAZA;
      case G.WATER: return T.LAKEBED;
      case G.FOREST: return v % 2 ? T.FOREST_B : T.FOREST;
      case G.LAVA: return T.LAVA;
      case G.RUIN: return T.RUIN;
      case G.PLANKS: return T.PLANKS;
      case G.RUNE: return T.RUNE;
      case G.ICE: return T.FROZEN;
    }
    return T.GRASS_A;
  }

  private writeUV(vert: number, x: number, z: number): void {
    const [u0, v0, u1, v1] = this.atlas.uv(this.tileIndexFor(x, z));
    const a = this.uvAttr.array as Float32Array;
    const o = vert * 2;
    // Reihenfolge der 6 Ecken siehe buildTerrain
    a[o] = u0; a[o + 1] = v1;
    a[o + 2] = u0; a[o + 3] = v0;
    a[o + 4] = u1; a[o + 5] = v1;
    a[o + 6] = u1; a[o + 7] = v1;
    a[o + 8] = u0; a[o + 9] = v0;
    a[o + 10] = u1; a[o + 11] = v0;
  }

  private buildTerrain(): void {
    const w = this.world;
    const pos: number[] = [];
    const col: number[] = [];
    const nrm: number[] = [];
    const s = W + 1;
    const hAt = (x: number, z: number) => w.hgt[Math.max(0, Math.min(H, z)) * s + Math.max(0, Math.min(W, x))];
    const shade = (x: number, z: number, depth: number) => {
      const dx = hAt(x - 1, z) - hAt(x + 1, z);
      const dz = hAt(x, z - 1) - hAt(x, z + 1);
      let v = 0.99 + (dx + dz) * 0.0 + (hash2(x, z, 9) - 0.5) * 0.09;
      // Kontaktschatten: Boden am Fuß von Bäumen, Felsen, Wänden und Häusern wird dunkler
      let ao = 0;
      for (const [ox, oz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
        const tx = x + ox;
        const tz = z + oz;
        if (!w.inb(tx, tz)) continue;
        const pr = w.prop[w.idx(tx, tz)];
        if (pr === P.TREE || pr === P.TREE2 || pr === P.PINE || pr === P.SNOWPINE || pr === P.DEADTREE || pr === P.CLIFF || pr === P.HOUSE || pr === P.BIGROCK || pr === P.PILLAR) ao += 1;
        else if (pr === P.ROCK || pr === P.ASHROCK || pr === P.BUSH || pr === P.CRYSTAL || pr === P.ICECRYSTAL) ao += 0.5;
      }
      v *= 1 - Math.min(0.34, ao * 0.1);
      v = Math.max(0.58, Math.min(1.12, v));
      if (depth > 2) v *= Math.max(0.45, 1 - (depth - 2) * 0.1);
      return v;
    };
    let vert = 0;
    const tiles: [number, number][] = [];
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const i = w.idx(x, z);
        if (w.wallDepth[i] > 9) continue;
        this.tileVert[i] = vert;
        tiles.push([x, z]);
        const corners: [number, number][] = [[x, z], [x, z + 1], [x + 1, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]];
        const lava = w.ground[i] === G.LAVA;
        for (const [cx, cz] of corners) {
          pos.push(cx, hAt(cx, cz), cz);
          {
            const nx = hAt(cx - 1, cz) - hAt(cx + 1, cz);
            const nz = hAt(cx, cz - 1) - hAt(cx, cz + 1);
            const nl = Math.hypot(nx, 2, nz);
            nrm.push(nx / nl, 2 / nl, nz / nl);
          }
          const v = lava ? 1.05 : shade(cx, cz, w.wallDepth[i]);
          col.push(v, v, v);
        }
        vert += 6;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    this.uvAttr = new THREE.BufferAttribute(new Float32Array(vert * 2), 2);
    this.uvAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('uv', this.uvAttr);
    for (const [x, z] of tiles) this.writeUV(this.tileVert[w.idx(x, z)], x, z);
    geo.computeBoundingSphere();
    const mat = new THREE.MeshLambertMaterial({ map: this.atlas.texture, vertexColors: true });
    this.terrain = new THREE.Mesh(geo, mat);
    this.terrain.receiveShadow = true;
    this.terrain.matrixAutoUpdate = false;
    this.group.add(this.terrain);
  }

  private buildWater(): void {
    const w = this.world;
    const pos: number[] = [];
    const uv: number[] = [];
    const seen = new Uint8Array(W * H);
    const s = W + 1;
    for (let z0 = 0; z0 < H; z0++) {
      for (let x0 = 0; x0 < W; x0++) {
        const i0 = w.idx(x0, z0);
        if (seen[i0] || w.ground[i0] !== G.WATER) continue;
        // zusammenhängendes Gewässer
        const body: number[] = [];
        const stack = [i0];
        seen[i0] = 1;
        let edgeSum = 0;
        let edgeN = 0;
        while (stack.length) {
          const i = stack.pop()!;
          body.push(i);
          const x = i % W;
          const z = (i / W) | 0;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const nz = z + dz;
            if (!w.inb(nx, nz)) continue;
            const j = w.idx(nx, nz);
            if (w.ground[j] === G.WATER) {
              if (!seen[j]) { seen[j] = 1; stack.push(j); }
            } else {
              // Uferkante: beide gemeinsamen Ecken
              const ex = dx === 1 ? x + 1 : x;
              const ez = dz === 1 ? z + 1 : z;
              edgeSum += w.hgt[ez * s + ex] + w.hgt[(dz ? ez : ez + 1) * s + (dx ? ex : ex + 1)];
              edgeN += 2;
            }
          }
        }
        const level = edgeN ? edgeSum / edgeN - 0.03 : 0;
        for (const i of body) {
          const x = i % W;
          const z = (i / W) | 0;
          pos.push(x, level, z, x, level, z + 1, x + 1, level, z, x + 1, level, z, x, level, z + 1, x + 1, level, z + 1);
          uv.push(x, -z, x, -z - 1, x + 1, -z, x + 1, -z, x, -z - 1, x + 1, -z - 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const wt = repeatTexture('world/water', true);
    wt.wrapS = THREE.RepeatWrapping;
    wt.wrapT = THREE.RepeatWrapping;
    this.waterTex = [wt];
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.waterNormal = repeatTexture('world/water_normal', true, true);
    const mat = new THREE.MeshPhongMaterial({ map: this.waterTex[0], transparent: true, opacity: 0.84, shininess: 140, specular: new THREE.Color('#ffffff'), normalMap: this.waterNormal, normalScale: new THREE.Vector2(0.55, 0.55) });
    this.waterNormal.repeat.set(0.35, 0.35);
    this.water = new THREE.Mesh(geo, mat);
    this.water.renderOrder = 1;
    this.water.receiveShadow = true;
    this.group.add(this.water);
  }

  // ───────────── Felswände & Säulen ─────────────

  private buildCliffs(): void {
    const w = this.world;
    const sidePos: number[] = [];
    const sideUv: number[] = [];
    const sideCol: number[] = [];
    const topPos: number[] = [];
    const topUv: number[] = [];
    const topCol: number[] = [];
    const tints: [number, number, number][] = [[0.86, 0.8, 0.7], [0.5, 0.42, 0.44], [0.8, 0.88, 1.0], [0.82, 0.8, 0.95]];
    const topTile = [T.ROCK, T.ASH, T.SNOW, T.RUIN];
    const s = W + 1;
    const cliffH = new Float32Array(W * H);
    const cliffBase = new Float32Array(W * H);
    const tintOf = new Uint8Array(W * H);
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const i = w.idx(x, z);
        if (w.prop[i] !== P.CLIFF) continue;
        const hs = [w.hgt[z * s + x], w.hgt[z * s + x + 1], w.hgt[(z + 1) * s + x], w.hgt[(z + 1) * s + x + 1]];
        cliffBase[i] = Math.min(...hs) - 0.3;
        const d = w.wallDepth[i];
        cliffH[i] = Math.max(...hs) + 1.3 + d * 0.75 + hash2(x, z, 21) * 0.7 + (hash2(x >> 1, z >> 1, 22) > 0.7 ? 0.8 : 0);
        // Wände südlich begehbarer Flächen niedrig halten, damit sie die Sicht nicht verdecken
        for (let dn = 1; dn <= 7; dn++) {
          if (z - dn < 0) break;
          if (w.zone[w.idx(x, z - dn)]) {
            cliffH[i] = Math.min(cliffH[i], Math.max(...hs) + 0.35 + (dn - 1) * 0.7 + hash2(x, z, 23) * 0.25);
            break;
          }
        }
        // Farbton nach nächster Zone
        let zid = 0;
        for (let r = 1; r <= 9 && !zid; r++) {
          for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]]) {
            if (w.inb(x + dx, z + dz) && w.zone[w.idx(x + dx, z + dz)]) { zid = w.zone[w.idx(x + dx, z + dz)]; break; }
          }
        }
        tintOf[i] = ZONES[zid || Z.TALFURT].cliffTint;
      }
    }
    const quad = (arrP: number[], arrU: number[], arrC: number[], p: number[][], u: number[][], c: [number, number, number], k: number) => {
      for (const idx of [0, 1, 2, 2, 1, 3]) {
        arrP.push(p[idx][0], p[idx][1], p[idx][2]);
        arrU.push(u[idx][0], u[idx][1]);
        arrC.push(c[0] * k, c[1] * k, c[2] * k);
      }
    };
    const addBox = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, tint: number, neighborTop: (dx: number, dz: number) => number, topIndex: number) => {
      const c = tints[tint];
      const sides: [number, number, number[][], number][] = [
        [0, 1, [[x0, y1, z1], [x0, y0, z1], [x1, y1, z1], [x1, y0, z1]], 0.95], // Süd (zur Kamera)
        [0, -1, [[x1, y1, z0], [x1, y0, z0], [x0, y1, z0], [x0, y0, z0]], 0.6],
        [1, 0, [[x1, y1, z1], [x1, y0, z1], [x1, y1, z0], [x1, y0, z0]], 0.75],
        [-1, 0, [[x0, y1, z0], [x0, y0, z0], [x0, y1, z1], [x0, y0, z1]], 0.82],
      ];
      for (const [dx, dz, p, k] of sides) {
        const nTop = neighborTop(dx, dz);
        if (nTop >= y1 - 0.01) continue;
        const yb = Math.max(y0, nTop);
        const pp = p.map((v) => [v[0], v[1] === y0 ? yb : v[1], v[2]]);
        const hh = y1 - yb;
        const ww = Math.abs(dx) ? z1 - z0 : x1 - x0;
        quad(sidePos, sideUv, sideCol, pp, [[0, hh], [0, 0], [ww, hh], [ww, 0]], c, k);
      }
      const [u0, v0, u1, v1] = this.atlas.uv(topIndex);
      quad(topPos, topUv, topCol, [[x0, y1, z0], [x0, y1, z1], [x1, y1, z0], [x1, y1, z1]], [[u0, v1], [u0, v0], [u1, v1], [u1, v0]], [1, 1, 1], tint === 1 ? 0.8 : 1);
    };
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const i = w.idx(x, z);
        if (w.prop[i] === P.CLIFF) {
          addBox(x, z, x + 1, z + 1, cliffBase[i], cliffH[i], tintOf[i], (dx, dz) => {
            const nx = x + dx;
            const nz = z + dz;
            if (!w.inb(nx, nz)) return Infinity;
            const j = w.idx(nx, nz);
            if (w.prop[j] === P.CLIFF) return cliffH[j];
            if (w.wallDepth[j] > 7) return Infinity;
            return -Infinity;
          }, topTile[tintOf[i]]);
        } else if (w.prop[i] === P.PILLAR) {
          const y = w.heightAt(x + 0.5, z + 0.5);
          const hh = 3 + hash2(x, z, 61) * 1.6;
          addBox(x + 0.2, z + 0.2, x + 0.8, z + 0.8, y - 0.2, y + hh, 3, () => -Infinity, T.RUIN);
        }
      }
    }
    const mk = (p: number[], u: number[], c: number[], map: THREE.Texture) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, vertexColors: true }));
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      this.group.add(m);
    };
    const cliffTex = repeatTexture('world/cliff', true);
    cliffTex.wrapS = THREE.RepeatWrapping;
    cliffTex.wrapT = THREE.RepeatWrapping;
    mk(sidePos, sideUv, sideCol, cliffTex);
    mk(topPos, topUv, topCol, this.atlas.texture);
  }

  // ───────────── Vegetation & Objekte ─────────────

  private buildProps(): void {
    const w = this.world;
    const cfg = (type: number, tex: THREE.Texture, wd: number, h: number, o: Partial<PropCfg> = {}) =>
      this.propCfg.set(type, { tex, w: wd, h, crossed: true, jitter: 0.25, scaleVar: 0.2, spare: 0, ...o });
    cfg(P.TREE, softTexture('props/tree0'), 2.7, 3.6, { spare: 20 });
    cfg(P.TREE2, softTexture('props/tree1'), 2.7, 3.6, { spare: 20 });
    cfg(P.PINE, softTexture('props/pine'), 2.2, 3.5);
    cfg(P.SNOWPINE, softTexture('props/snowpine'), 2.2, 3.5);
    cfg(P.DEADTREE, softTexture('props/deadtree'), 2.4, 3.2, { spare: 120 });
    cfg(P.BUSH, softTexture('props/bush'), 1.35, 1.15);
    cfg(P.ROCK, softTexture('props/rock'), 1.25, 1.0);
    cfg(P.BIGROCK, softTexture('props/bigrock'), 2.0, 1.8, { jitter: 0.1 });
    cfg(P.ASHROCK, softTexture('props/ashrock'), 1.3, 1.05);
    cfg(P.TALLGRASS, softTexture('props/tallgrass'), 1.2, 0.8, { spare: 400, jitter: 0.12, scaleVar: 0.25 });
    cfg(P.REED, softTexture('props/reed'), 1.0, 1.15, { jitter: 0.2 });
    cfg(P.FLOWER, softTexture('props/flower'), 0.5, 0.5, { jitter: 0.3 });
    cfg(P.CRYSTAL, softTexture('props/crystal'), 0.95, 1.5, { jitter: 0.05, scaleVar: 0.1 });
    cfg(P.ICECRYSTAL, softTexture('props/icecrystal'), 0.9, 1.4);
    cfg(P.STUMP, softTexture('props/stump'), 0.85, 0.62);
    cfg(P.SIGN, softTexture('props/sign'), 0.8, 0.95, { crossed: false, jitter: 0, scaleVar: 0 });
    cfg(P.FENCE, softTexture('props/fence'), 1.0, 0.65, { crossed: false, jitter: 0, scaleVar: 0 });
    // Extra-Blumenfarben teilen sich die Textur über Instanzfarbe

    const counts = new Map<number, number>();
    for (let i = 0; i < W * H; i++) {
      const p = w.prop[i];
      if (this.propCfg.has(p)) counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    const crossedGeo = (() => {
      const g = new THREE.BufferGeometry();
      const p: number[] = [];
      const u: number[] = [];
      for (const ang of [Math.PI / 4, -Math.PI / 4]) {
        const cx = Math.cos(ang) * 0.5;
        const cz = Math.sin(ang) * 0.5;
        const v = [[-cx, 0, -cz, 0, 0], [cx, 0, cz, 1, 0], [-cx, 1, -cz, 0, 1], [cx, 1, cz, 1, 1]];
        // beide Seiten (Normale zeigt nach oben, damit das Licht gleichmäßig fällt)
        for (const k of [0, 1, 2, 2, 1, 3, 2, 1, 0, 3, 1, 2]) { p.push(v[k][0], v[k][1], v[k][2]); u.push(v[k][3], v[k][4]); }
      }
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      return g;
    })();
    const flatGeo = (() => {
      const g = new THREE.BufferGeometry();
      const v = [[-0.5, 0, 0, 0, 0], [0.5, 0, 0, 1, 0], [-0.5, 1, 0, 0, 1], [0.5, 1, 0, 1, 1]];
      const p: number[] = [];
      const u: number[] = [];
      for (const k of [0, 1, 2, 2, 1, 3, 2, 1, 0, 3, 1, 2]) { p.push(v[k][0], v[k][1], v[k][2]); u.push(v[k][3], v[k][4]); }
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      return g;
    })();
    for (const [type, c] of this.propCfg) {
      const n = (counts.get(type) ?? 0) + c.spare;
      if (n === 0) continue;
      const mat = new THREE.MeshLambertMaterial({ map: c.tex, alphaTest: 0.5 });
      const soft = type === P.TALLGRASS || type === P.REED || type === P.FLOWER;
      const leafy = type === P.TREE || type === P.TREE2 || type === P.PINE || type === P.SNOWPINE || type === P.BUSH;
      if (soft) addWind(mat, 0.16);
      else if (leafy) addWind(mat, 0.035);
      const mesh = new THREE.InstancedMesh(c.crossed ? crossedGeo : flatGeo, mat, n);
      if (!soft) {
        mesh.castShadow = true;
        mesh.customDepthMaterial = depthMaterialFor(c.tex);
      }
      mesh.receiveShadow = soft;
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.propMeshes.set(type, mesh);
      this.propCount.set(type, 0);
      this.group.add(mesh);
    }
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const p = w.prop[w.idx(x, z)];
      if (this.propCfg.has(p)) this.addPropInstance(x, z, p);
    }
    for (const m of this.propMeshes.values()) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  private addPropInstance(x: number, z: number, type: number): void {
    const w = this.world;
    const c = this.propCfg.get(type)!;
    const mesh = this.propMeshes.get(type);
    if (!mesh) return;
    const id = this.propCount.get(type)!;
    if (id >= mesh.instanceMatrix.count) return;
    const i = w.idx(x, z);
    const jx = (hash2(x, z, 41) - 0.5) * 2 * c.jitter;
    const jz = (hash2(x, z, 42) - 0.5) * 2 * c.jitter;
    const sc = 1 + (hash2(x, z, 43) - 0.5) * 2 * c.scaleVar;
    const px = x + 0.5 + jx;
    const pz = z + 0.5 + jz;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.crossed ? (hash2(x, z, 44) - 0.5) * 0.6 : 0);
    m.compose(new THREE.Vector3(px, w.heightAt(px, pz) - 0.04, pz), q, new THREE.Vector3(c.w * sc, c.h * sc, c.w * sc));
    mesh.setMatrixAt(id, m);
    // Farbton: Tiefe im Wall dunkler, Zonenstimmung, Blumenfarben
    const d = w.wallDepth[i];
    let k = d > 1 ? Math.max(0.5, 1 - (d - 1) * 0.09) : 0.94 + hash2(x, z, 45) * 0.1;
    const col = new THREE.Color(k, k, k);
    if (type === P.FLOWER) {
      const pal = [[1, 1, 1], [1, 0.95, 0.5], [0.75, 0.7, 1], [1.0, 0.75, 0.85]][Math.floor(hash2(x, z, 46) * 4)];
      col.setRGB(pal[0], pal[1], pal[2]);
    } else if (w.zone[i] === Z.MOOS || (!w.zone[i] && (type === P.TREE2))) {
      col.multiply(new THREE.Color(0.86, 0.95, 0.9));
    } else if (type === P.TALLGRASS && w.zone[i] === Z.SEE) {
      col.multiply(new THREE.Color(0.9, 1, 1.05));
    }
    mesh.setColorAt(id, col);
    mesh.count = id + 1;
    this.propCount.set(type, id + 1);
    this.propRecs.set(i, { type, id, matrix: m, hidden: false });
  }

  /** Setzt/entfernt ein Objekt auf einer Kachel (auch optisch). */
  setProp(x: number, z: number, type: number): void {
    const w = this.world;
    if (!w.inb(x, z)) return;
    const i = w.idx(x, z);
    const old = this.propRecs.get(i);
    if (old) {
      const mesh = this.propMeshes.get(old.type)!;
      mesh.setMatrixAt(old.id, ZERO);
      mesh.instanceMatrix.needsUpdate = true;
      this.propRecs.delete(i);
    }
    w.prop[i] = type;
    if (this.propCfg.has(type)) {
      this.addPropInstance(x, z, type);
      const mesh = this.propMeshes.get(type)!;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Blendet Objekte temporär aus (z. B. Bäume zwischen Kamera und Kampf). */
  hideProps(pred: (x: number, z: number, type: number) => boolean): void {
    for (const [i, rec] of this.propRecs) {
      if (rec.hidden) continue;
      if (pred((i % W) + 0.5, ((i / W) | 0) + 0.5, rec.type)) {
        rec.hidden = true;
        const mesh = this.propMeshes.get(rec.type)!;
        mesh.setMatrixAt(rec.id, ZERO);
        mesh.instanceMatrix.needsUpdate = true;
        this.tempHidden.push(rec);
      }
    }
  }

  restoreProps(): void {
    for (const rec of this.tempHidden) {
      rec.hidden = false;
      // nur wiederherstellen, wenn das Objekt noch existiert
      let alive = false;
      for (const r of this.propRecs.values()) if (r === rec) { alive = true; break; }
      if (!alive) continue;
      const mesh = this.propMeshes.get(rec.type)!;
      mesh.setMatrixAt(rec.id, rec.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.tempHidden = [];
  }

  /** Ändert den Geländezustand einer Kachel (Textur + Daten). */
  setState(x: number, z: number, st: number): void {
    const w = this.world;
    if (!w.inb(x, z)) return;
    const i = w.idx(x, z);
    const g = w.ground[i];
    if (g === G.WATER || g === G.LAVA || !w.zone[i]) return;
    if (w.state[i] === st) return;
    w.state[i] = st;
    const v = this.tileVert[i];
    if (v >= 0) {
      this.writeUV(v, x, z);
      this.uvDirty = true;
    }
    // Bewuchs reagiert
    const p = w.prop[i];
    if ((st === S.BURNT || st === S.BURNING || st === S.RUBBLE || st === S.FROZEN) && (p === P.TALLGRASS || p === P.FLOWER || p === P.REED)) this.setProp(x, z, P.NONE);
    if (st === S.BURNT && p === P.BUSH) this.setProp(x, z, P.NONE);
    if (st === S.OVERGROWN && p === P.NONE) this.setProp(x, z, P.TALLGRASS);
  }

  /** Zustand in einem Kreis setzen. Liefert die betroffenen Kacheln. */
  setAreaState(cx: number, cz: number, radius: number, st: number): [number, number][] {
    const out: [number, number][] = [];
    for (let z = Math.floor(cz - radius); z <= Math.floor(cz + radius); z++) {
      for (let x = Math.floor(cx - radius); x <= Math.floor(cx + radius); x++) {
        if (!this.world.inb(x, z)) continue;
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d > radius + (hash2(x, z, 71) - 0.5) * 0.7) continue;
        const i = this.world.idx(x, z);
        const g = this.world.ground[i];
        if (g === G.WATER || g === G.LAVA || !this.world.zone[i]) continue;
        this.setState(x, z, st);
        out.push([x, z]);
      }
    }
    return out;
  }

  // ───────────── Häuser ─────────────

  private buildHouses(): void {
    const w = this.world;
    const texCache = new Map<number, ReturnType<typeof houseTextures>>();
    for (const h of HOUSES) {
      let tx = texCache.get(h.variant);
      if (!tx) { tx = houseTextures(h.variant); texCache.set(h.variant, tx); }
      let base = Infinity;
      let top = -Infinity;
      for (let z = h.z; z <= h.z + h.d; z++) for (let x = h.x; x <= h.x + h.w; x++) {
        const y = w.hgt[z * (W + 1) + x];
        base = Math.min(base, y);
        top = Math.max(top, y);
      }
      const y0 = base - 0.2;
      const wallH = (h.h ?? 2.1) + (top - base);
      const y1 = y0 + wallH + 0.2;
      const x0 = h.x + 0.12;
      const x1 = h.x + h.w - 0.12;
      const z0 = h.z + 0.12;
      const z1 = h.z + h.d - 0.12;
      const mkGeo = () => ({ p: [] as number[], u: [] as number[], c: [] as number[] });
      const door = mkGeo();
      const win = mkGeo();
      const roof = mkGeo();
      const quad = (g: ReturnType<typeof mkGeo>, pts: number[][], uvs: number[][], k: number) => {
        for (const idx of [0, 1, 2, 2, 1, 3]) { g.p.push(...pts[idx]); g.u.push(...uvs[idx]); g.c.push(k, k, k); }
      };
      // Südwand in 2er-Segmenten, eines mit Tür
      const segs = Math.ceil((x1 - x0) / 2);
      const doorSeg = Math.floor(segs / 2);
      for (let sgi = 0; sgi < segs; sgi++) {
        const sx0 = x0 + (sgi * (x1 - x0)) / segs;
        const sx1 = x0 + ((sgi + 1) * (x1 - x0)) / segs;
        quad(sgi === doorSeg ? door : win, [[sx0, y1, z1], [sx0, y0, z1], [sx1, y1, z1], [sx1, y0, z1]], [[0, 1], [0, 0], [1, 1], [1, 0]], 1);
      }
      const rep = (len: number) => Math.max(1, Math.round(len / 2));
      quad(win, [[x1, y1, z0], [x1, y0, z0], [x0, y1, z0], [x0, y0, z0]], [[0, 1], [0, 0], [rep(x1 - x0), 1], [rep(x1 - x0), 0]], 0.6);
      quad(win, [[x1, y1, z1], [x1, y0, z1], [x1, y1, z0], [x1, y0, z0]], [[0, 1], [0, 0], [rep(z1 - z0), 1], [rep(z1 - z0), 0]], 0.78);
      quad(win, [[x0, y1, z0], [x0, y0, z0], [x0, y1, z1], [x0, y0, z1]], [[0, 1], [0, 0], [rep(z1 - z0), 1], [rep(z1 - z0), 0]], 0.84);
      // Satteldach (First entlang x)
      const ov = 0.35;
      const zc = (z0 + z1) / 2;
      const ridge = y1 + (z1 - z0) * 0.42;
      const rx0 = x0 - ov;
      const rx1 = x1 + ov;
      const eave = y1 - 0.18;
      const slope = Math.hypot(zc - (z0 - ov), ridge - eave);
      quad(roof, [[rx0, ridge, zc], [rx0, eave, z1 + ov], [rx1, ridge, zc], [rx1, eave, z1 + ov]], [[0, slope], [0, 0], [rx1 - rx0, slope], [rx1 - rx0, 0]], 1);
      quad(roof, [[rx1, ridge, zc], [rx1, eave, z0 - ov], [rx0, ridge, zc], [rx0, eave, z0 - ov]], [[0, slope], [0, 0], [rx1 - rx0, slope], [rx1 - rx0, 0]], 0.62);
      // Giebel
      const gable = mkGeo();
      const tri = (pts: number[][], k: number) => { for (const p of pts) { gable.p.push(...p); gable.u.push(0, 0); gable.c.push(k, k, k); } };
      tri([[x1, y1, z1], [x1, y1, z0], [x1, ridge - 0.08, zc]], 0.8);
      tri([[x0, y1, z0], [x0, y1, z1], [x0, ridge - 0.08, zc]], 0.88);
      const add = (g: ReturnType<typeof mkGeo>, mat: THREE.Material) => {
        if (!g.p.length) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3));
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        this.group.add(m);
      };
      add(door, new THREE.MeshLambertMaterial({ map: tx.wallDoor, vertexColors: true }));
      add(win, new THREE.MeshLambertMaterial({ map: tx.wallWindow, vertexColors: true }));
      add(roof, new THREE.MeshLambertMaterial({ map: tx.roof, vertexColors: true, side: THREE.DoubleSide }));
      add(gable, new THREE.MeshLambertMaterial({ color: ['#e2d6ba', '#d8c6a4', '#ccd0d6', '#e2d6ba'][h.variant % 4], vertexColors: true, side: THREE.DoubleSide }));
    }
  }

  update(dt: number): void {
    this.time += dt;
    if (this.uvDirty) {
      this.uvAttr.needsUpdate = true;
      this.uvDirty = false;
    }
    // Wasser: eine Textur, die langsam treibt und leicht pendelt
    this.waterNormal.offset.set(this.time * 0.02, -this.time * 0.035);
    this.waterTex[0].offset.set(this.time * 0.035 + Math.sin(this.time * 0.9) * 0.03, this.time * 0.02 + Math.cos(this.time * 0.7) * 0.03);
  }
}
