import { World, W, H, G, P, POI, GATES, HOUSES } from '../src/world/world';
const world = new World();
const s = 8;
const cv = document.createElement('canvas');
cv.width = W * s; cv.height = H * s;
document.body.appendChild(cv);
const ctx = cv.getContext('2d')!;
const gc: Record<number, string> = { [G.GRASS]: '#5e9e48', [G.PATH]: '#c2a070', [G.SAND]: '#dcc584', [G.DIRT]: '#8e6a48', [G.ROCK]: '#8a8478', [G.SNOW]: '#e6eef6', [G.ASH]: '#5c5458', [G.PLAZA]: '#a69c8c', [G.WATER]: '#3a82c4', [G.FOREST]: '#44803e', [G.LAVA]: '#e8621c', [G.RUIN]: '#8c88a0', [G.PLANKS]: '#a67848', [G.RUNE]: '#9a7af0', [G.ICE]: '#a8dcf0' };
const pc: Record<number, string> = { [P.TREE]: '#2f6a30', [P.TREE2]: '#24552c', [P.PINE]: '#1f4e3a', [P.SNOWPINE]: '#9ab8c8', [P.DEADTREE]: '#2a2420', [P.BUSH]: '#3a8a3a', [P.ROCK]: '#666', [P.BIGROCK]: '#555', [P.TALLGRASS]: '#8ad060', [P.FLOWER]: '#f0a0c0', [P.CRYSTAL]: '#b060ff', [P.STUMP]: '#6a4a2a', [P.CLIFF]: '#3a3632', [P.FENCE]: '#a67a4a', [P.SIGN]: '#fff', [P.HOUSE]: '#b5503c', [P.BLOCK]: '#ff0', [P.ASHROCK]: '#2a2628', [P.PILLAR]: '#ddd', [P.ICECRYSTAL]: '#60d0ff', [P.REED]: '#a0c070' };
const reach = world.reachable(Math.floor(POI.playerStart[0]), Math.floor(POI.playerStart[1]), true);
let unreachable = 0;
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const i = world.idx(x, z);
  ctx.fillStyle = world.zone[i] ? gc[world.ground[i]] : '#1a2a1a';
  ctx.fillRect(x * s, z * s, s, s);
  const p = world.prop[i];
  if (p) { ctx.fillStyle = pc[p] ?? '#f0f'; ctx.fillRect(x * s + 2, z * s + 2, s - 4, s - 4); }
  if (!world.tileBlocked(x, z, true) && !reach[i]) { unreachable++; ctx.fillStyle = 'rgba(255,0,0,0.6)'; ctx.fillRect(x * s, z * s, s, s); }
}
ctx.fillStyle = '#f00';
for (const g of GATES) for (const [x, z] of g.tiles) ctx.fillRect(x * s + 1, z * s + 1, s - 2, s - 2);
ctx.fillStyle = '#fff'; ctx.font = '10px monospace';
ctx.fillText('unreachable walkable tiles: ' + unreachable, 4, 12);
(window as any).__unreachable = unreachable;
(window as any).__ready = true;
