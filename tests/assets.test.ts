import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPECIES_LIST } from '../src/data/species';
import { LOOKS } from '../src/gfx/humans';

const dir = join(__dirname, '..', 'public', 'assets');
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as {
  images: Record<string, string>;
  creatures: { file: string; cell: number; cols: number; index: Record<string, [number, number, number]> };
};

describe('Grafik-Assets (Dateien)', () => {
  it('alle im Manifest genannten Dateien existieren als PNG', () => {
    for (const file of [...Object.values(manifest.images), manifest.creatures.file]) {
      const p = join(dir, file);
      expect(existsSync(p), file).toBe(true);
      expect(readFileSync(p).subarray(1, 4).toString()).toBe('PNG');
    }
  });

  it('der Kreaturen-Atlas enthält jede nicht-CC0-Art genau einmal', () => {
    const ids = new Set(SPECIES_LIST.filter((s) => !s.id.startsWith('cc_')).map((s) => s.art ?? s.id));
    for (const id of ids) expect(manifest.creatures.index[id], id).toBeDefined();
    const cells = new Set(Object.values(manifest.creatures.index).map(([c, r]) => c + ':' + r));
    expect(cells.size).toBe(Object.keys(manifest.creatures.index).length);
    expect(ids.size).toBeGreaterThan(500);
  });

  it('CC0-Arten haben ihre Sprite-Datei', () => {
    const sprites = JSON.parse(readFileSync(join(dir, '..', 'sprites', 'manifest.json'), 'utf8')) as Record<string, { file: string }>;
    for (const s of SPECIES_LIST.filter((x) => x.id.startsWith('cc_'))) {
      expect(sprites[s.id], s.id).toBeDefined();
      expect(existsSync(join(dir, '..', 'sprites', sprites[s.id].file))).toBe(true);
    }
  });

  it('alle Figuren, Objekte und Effekte liegen als Dateien vor', () => {
    for (const look of Object.keys(LOOKS)) expect(manifest.images['humans/' + look], look).toBeDefined();
    for (const key of ['world/tiles', 'world/water', 'world/water_normal', 'world/cliff', 'props/tree0', 'props/tallgrass', 'objects/well0', 'objects/rift1', 'fx/shadow', 'fx/seal_0', 'fx/particle_flame', 'fx/bubble_alert']) {
      expect(manifest.images[key], key).toBeDefined();
    }
  });
});
