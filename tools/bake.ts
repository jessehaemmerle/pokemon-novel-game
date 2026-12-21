// Asset-Export (Entwicklerwerkzeug): zeichnet alle Grafiken einmalig und übergibt sie als PNG
// an tools/bake.cjs, das sie nach public/assets/ schreibt. Das Spiel selbst lädt nur die Dateien.
import { SPECIES_LIST } from '../src/data/species';
import { renderCreature } from '../src/gfx/creatures';
import { LOOKS, buildHumanSheet } from '../src/gfx/humans';
import { PC } from '../src/gfx/pixel';
import { makeWaterNormalMap } from '../src/gfx/render';
import * as tx from '../src/gfx/textures';

const images: Record<string, string> = {};
const put = (key: string, src: PC | HTMLCanvasElement) => {
  images[key] = (src instanceof PC ? src.toCanvas() : src).toDataURL('image/png');
};

// Welt
put('world/tiles', tx.buildTileAtlas().canvas);
put('world/cliff', tx.drawCliffTexture('#b0aaa0'));
put('world/water', tx.drawWater(0));
put('world/water_normal', makeWaterNormalMap().image as HTMLCanvasElement);
for (let v = 0; v < 4; v++) {
  const h = tx.buildHouseTextures(v);
  put('world/wall_door_' + v, h.wallDoor.image as HTMLCanvasElement);
  put('world/wall_window_' + v, h.wallWindow.image as HTMLCanvasElement);
  put('world/roof_' + v, h.roof.image as HTMLCanvasElement);
}
// Vegetation & Objekte
put('props/tree0', tx.drawTree(0));
put('props/tree1', tx.drawTree(1));
put('props/pine', tx.drawPine(false));
put('props/snowpine', tx.drawPine(true));
put('props/deadtree', tx.drawDeadTree());
put('props/bush', tx.drawBush());
put('props/rock', tx.drawRock(false));
put('props/bigrock', tx.drawRock(true));
put('props/ashrock', tx.drawRock(false, '#4e464c'));
put('props/tallgrass', tx.drawTallGrass());
put('props/reed', tx.drawTallGrass('#a8a850'));
put('props/flower', tx.drawFlower(0));
put('props/crystal', tx.drawCrystal('#8a6af0'));
put('props/icecrystal', tx.drawCrystal('#6ac8f0'));
put('props/stump', tx.drawStump());
put('props/sign', tx.drawSign());
put('props/fence', tx.drawFence());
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
