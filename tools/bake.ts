// Asset-Export (Entwicklerwerkzeug): zeichnet alle Grafiken einmalig und übergibt sie als PNG
// an tools/bake.cjs, das sie nach public/assets/ schreibt. Das Spiel selbst lädt nur die Dateien.
import { SPECIES_LIST } from '../src/data/species';
import { renderCreature } from '../src/gfx/creatures';
import { LOOKS, buildHumanSheet } from '../src/gfx/humans';
import { PC } from '../src/gfx/pixel';
import { makeWaterNormalMap } from '../src/gfx/render';
import * as tx from '../src/gfx/textures';

const images: Record<string, string> = {};
const mk = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
/**
 * Verdoppelt die Auflösung mit weicher Interpolation (kachelbar, wenn wrap) und legt feine
 * Körnung darüber – ergibt die weichen, detailreichen Texturen der 64-Bit-Ära.
 */
function smooth2x(src: HTMLCanvasElement, wrap: boolean, grain: number, seed: number): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = mk(w * 2, h * 2);
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (wrap) {
    const tiled = mk(w * 3, h * 3);
    const tctx = tiled.getContext('2d')!;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) tctx.drawImage(src, i * w, j * h);
    ctx.drawImage(tiled, w - 0.25, h - 0.25, w, h, 0, 0, w * 2, h * 2);
  } else ctx.drawImage(src, 0, 0, w * 2, h * 2);
  if (grain > 0) {
    const d = ctx.getImageData(0, 0, w * 2, h * 2);
    for (let i = 0; i < d.data.length; i += 4) {
      if (d.data[i + 3] === 0) continue;
      const x = (i / 4) % (w * 2);
      const y = Math.floor(i / 4 / (w * 2));
      let n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
      n = (n - Math.floor(n) - 0.5) * 2 * grain;
      d.data[i] += n;
      d.data[i + 1] += n;
      d.data[i + 2] += n;
    }
    ctx.putImageData(d, 0, 0);
  }
  return out;
}
const asCanvas = (src: PC | HTMLCanvasElement) => (src instanceof PC ? src.toCanvas() : src);
const put = (key: string, src: PC | HTMLCanvasElement) => {
  images[key] = asCanvas(src).toDataURL('image/png');
};
/** Umgebungstextur (kachelbar) weich exportieren. */
const putWorld = (key: string, src: PC | HTMLCanvasElement, grain = 5) => put(key, smooth2x(asCanvas(src), true, grain, key.length * 7.1));
/** Vegetation/Felsen weich exportieren. */
const putProp = (key: string, src: PC) => put(key, smooth2x(src.toCanvas(), false, 4, key.length * 3.3));

// Welt
{
  // Bodenatlas: jede Kachel einzeln weich hochrechnen, damit die Ränder nahtlos bleiben
  const src = tx.buildTileAtlas().canvas;
  const tp = tx.TILE_PX;
  const out = mk(src.width * 2, src.height * 2);
  const octx = out.getContext('2d')!;
  for (let y = 0; y < src.height; y += tp) {
    for (let x = 0; x < src.width; x += tp) {
      const tile = mk(tp, tp);
      tile.getContext('2d')!.drawImage(src, x, y, tp, tp, 0, 0, tp, tp);
      octx.drawImage(smooth2x(tile, true, 5, x * 0.37 + y * 0.11), x * 2, y * 2);
    }
  }
  put('world/tiles', out);
}
putWorld('world/cliff', tx.drawCliffTexture('#b0aaa0'), 7);
putWorld('world/water', tx.drawWater(0), 0);
put('world/water_normal', makeWaterNormalMap().image as HTMLCanvasElement);
for (let v = 0; v < 4; v++) {
  const h = tx.buildHouseTextures(v);
  putWorld('world/wall_door_' + v, h.wallDoor.image as HTMLCanvasElement, 4);
  putWorld('world/wall_window_' + v, h.wallWindow.image as HTMLCanvasElement, 4);
  putWorld('world/roof_' + v, h.roof.image as HTMLCanvasElement, 5);
}
// Vegetation & Objekte
putProp('props/tree0', tx.drawTree(0));
putProp('props/tree1', tx.drawTree(1));
putProp('props/pine', tx.drawPine(false));
putProp('props/snowpine', tx.drawPine(true));
putProp('props/deadtree', tx.drawDeadTree());
putProp('props/bush', tx.drawBush());
putProp('props/rock', tx.drawRock(false));
putProp('props/bigrock', tx.drawRock(true));
putProp('props/ashrock', tx.drawRock(false, '#4e464c'));
putProp('props/tallgrass', tx.drawTallGrass());
putProp('props/reed', tx.drawTallGrass('#a8a850'));
putProp('props/flower', tx.drawFlower(0));
putProp('props/crystal', tx.drawCrystal('#8a6af0'));
putProp('props/icecrystal', tx.drawCrystal('#6ac8f0'));
putProp('props/stump', tx.drawStump());
putProp('props/sign', tx.drawSign());
putProp('props/fence', tx.drawFence());
put('objects/well0', tx.drawWell(0));
put('objects/well1', tx.drawWell(1));
put('objects/campfire0', tx.drawCampfire(0));
put('objects/campfire1', tx.drawCampfire(1));
put('objects/rift0', tx.drawRift(0));
put('objects/rift1', tx.drawRift(1));
put('objects/stall', tx.drawMarketStall());
// Effekte & Symbole
put('fx/shadow', tx.drawShadow());
const bubbles: [Parameters<typeof tx.drawBubble>[0], string][] = [['!', 'alert'], ['?', 'ask'], ['z', 'z'], ['heart', 'heart'], ['dots', 'dots'], ['quest', 'quest']];
for (const [sym, name] of bubbles) put('fx/bubble_' + name, tx.drawBubble(sym));
for (let t = 0; t < 3; t++) {
  put('fx/seal_' + t, tx.drawSeal(t, false));
  put('fx/seal_' + t + '_open', tx.drawSeal(t, true));
}
const kinds: tx.ParticleKind[] = ['flame', 'spark', 'smoke', 'leaf', 'drop', 'rock', 'snow', 'shard', 'orb', 'star', 'ring', 'petal', 'dust', 'bolt', 'slash', 'rune'];
for (const k of kinds) put('fx/particle_' + k, tx.drawParticle(k));
// Figuren
for (const [id, look] of Object.entries(LOOKS)) put('humans/' + id, buildHumanSheet(look));

// Kreaturen-Atlas: je Art zwei Frames nebeneinander in 64er-Zellen
const ids = [...new Set(SPECIES_LIST.filter((s) => !s.id.startsWith('cc_')).map((s) => s.art ?? s.id))];
const cell = 64;
const cols = 16;
const rows = Math.ceil(ids.length / cols);
const atlas = new PC(cols * cell * 2, rows * cell);
const index: Record<string, [number, number, number]> = {};
ids.forEach((id, i) => {
  const fr = renderCreature(id);
  const col = i % cols;
  const row = Math.floor(i / cols);
  atlas.blit(fr[0], col * 2 * cell, row * cell);
  atlas.blit(fr[1], (col * 2 + 1) * cell, row * cell);
  index[id] = [col, row, fr[0].w];
});
(window as unknown as Record<string, unknown>).__baked = { images, creatures: { png: atlas.toCanvas().toDataURL('image/png'), cell, cols, index } };
(window as unknown as Record<string, unknown>).__ready = true;
