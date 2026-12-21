import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/data/moves';
import { GEN_SPAWNS, HANDMADE_COUNT, SPECIES, SPECIES_LIST } from '../src/data/species';
import { renderCreature } from '../src/gfx/creatures';

describe('500+ Runlinge', () => {
  it('es gibt mehr als 500 Arten mit eindeutigen IDs und Namen', () => {
    expect(SPECIES_LIST.length).toBeGreaterThan(500);
    expect(new Set(SPECIES_LIST.map((s) => s.id)).size).toBe(SPECIES_LIST.length);
    const gen = SPECIES_LIST.slice(HANDMADE_COUNT);
    expect(new Set(gen.map((s) => s.name)).size).toBe(gen.length);
    const handNames = new Set(SPECIES_LIST.slice(0, HANDMADE_COUNT).map((s) => s.name));
    for (const s of gen) expect(handNames.has(s.name), s.name).toBe(false);
  });

  it('generierte Arten haben gültige Attacken, Entwicklungen und Werte', () => {
    for (const sp of SPECIES_LIST.slice(HANDMADE_COUNT)) {
      for (const [, m] of sp.learnset) expect(MOVES[m], `${sp.id} → ${m}`).toBeDefined();
      expect(sp.learnset.some(([l, m]) => l === 1 && MOVES[m].kind !== 'status'), sp.id).toBe(true);
      if (sp.evolve) {
        expect(SPECIES[sp.evolve.to]).toBeDefined();
        expect(SPECIES[sp.evolve.to].scale).toBeGreaterThan(sp.scale);
      }
      for (const v of Object.values(sp.base)) expect(v).toBeGreaterThan(20);
    }
  });

  it('jede Art ist in der Welt zu finden oder durch Entwicklung erreichbar', () => {
    const spawned = new Set<string>();
    for (const list of Object.values(GEN_SPAWNS)) for (const [id, w] of list) {
      expect(SPECIES[id]).toBeDefined();
      expect(w).toBeGreaterThan(0);
      spawned.add(id);
    }
    const reachable = new Set(spawned);
    let grew = true;
    while (grew) {
      grew = false;
      for (const id of [...reachable]) {
        const to = SPECIES[id].evolve?.to;
        if (to && !reachable.has(to)) {
          reachable.add(to);
          grew = true;
        }
      }
    }
    for (const sp of SPECIES_LIST.slice(HANDMADE_COUNT)) expect(reachable.has(sp.id), sp.name).toBe(true);
  });

  it('alle Sprites sind verschieden (Pixelvergleich)', () => {
    const seen = new Map<string, string>();
    for (const sp of SPECIES_LIST) {
      const pc = renderCreature(sp.art ?? sp.id)[0];
      let h = 2166136261;
      let filled = 0;
      for (let i = 0; i < pc.data.length; i++) {
        h = Math.imul(h ^ pc.data[i], 16777619) >>> 0;
        if (i % 4 === 3 && pc.data[i]) filled++;
      }
      expect(filled, `${sp.name} ist kaum sichtbar`).toBeGreaterThan(pc.w * pc.h * 0.06);
      const key = pc.w + ':' + h;
      expect(seen.has(key), `${sp.name} gleicht ${seen.get(key)}`).toBe(false);
      seen.set(key, sp.name);
    }
    expect(seen.size).toBeGreaterThan(500);
  });
});
