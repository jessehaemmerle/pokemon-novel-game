import { describe, expect, it } from 'vitest';
import { ELEMENTS, effectiveness } from '../src/data/elements';
import { ITEMS } from '../src/data/items';
import { MOVES, MOVE_LIST } from '../src/data/moves';
import { SPECIES, SPECIES_LIST } from '../src/data/species';
import { ART, FORM_RECOLOR } from '../src/gfx/creatures';
import { GEN_SPECS } from '../src/gfx/creaturegen';
import { ZONES } from '../src/world/world';

describe('Daten-Konsistenz', () => {
  it('jede Art hat gültige Attacken, Entwicklungen und ein Sprite', () => {
    for (const sp of SPECIES_LIST) {
      expect(sp.learnset.length, sp.id).toBeGreaterThan(0);
      expect(sp.learnset.some(([l]) => l === 1), `${sp.id} braucht eine Startattacke`).toBe(true);
      for (const [, m] of sp.learnset) expect(MOVES[m], `${sp.id} → ${m}`).toBeDefined();
      if (sp.evolve) expect(SPECIES[sp.evolve.to], `${sp.id} → ${sp.evolve.to}`).toBeDefined();
      if (sp.formOf) expect(SPECIES[sp.formOf]).toBeDefined();
      const art = sp.art ?? sp.id;
      expect(ART[art] ?? FORM_RECOLOR[art] ?? GEN_SPECS[art], `Sprite für ${sp.id}`).toBeDefined();
      for (const e of sp.elements) expect(ELEMENTS).toContain(e);
    }
  });

  it('jede Art kann mindestens eine Schadensattacke lernen', () => {
    for (const sp of SPECIES_LIST) {
      expect(sp.learnset.some(([, m]) => MOVES[m].kind !== 'status'), sp.id).toBe(true);
    }
  });

  it('Attacken sind plausibel', () => {
    for (const m of MOVE_LIST) {
      expect(m.acc).toBeGreaterThan(0);
      expect(m.acc).toBeLessThanOrEqual(100);
      if (m.kind === 'status') expect(m.power).toBe(0);
      else expect(m.power).toBeGreaterThan(0);
    }
    expect(new Set(MOVE_LIST.map((m) => m.id)).size).toBe(MOVE_LIST.length);
  });

  it('Zonen spawnen nur existierende Arten', () => {
    for (const z of ZONES) for (const [sp, w] of z.spawns) {
      expect(SPECIES[sp], `${z.name} → ${sp}`).toBeDefined();
      expect(w).toBeGreaterThan(0);
    }
  });

  it('jedes Element hat Stärken oder ist neutral, nichts wirkt 0-fach', () => {
    for (const a of ELEMENTS) for (const d of ELEMENTS) {
      const e = effectiveness(a, [d]);
      expect([0.5, 1, 2]).toContain(e);
    }
    expect(effectiveness('glut', ['flora'])).toBe(2);
    expect(effectiveness('flut', ['glut', 'erde'])).toBe(4);
    expect(effectiveness('funke', ['erde'])).toBe(0.5);
  });

  it('Kreaturen stammen aus mehreren Regionen und es gibt Regionalformen', () => {
    const origins = new Set(SPECIES_LIST.map((s) => s.origin));
    expect(origins.size).toBeGreaterThanOrEqual(5);
    expect(SPECIES_LIST.filter((s) => s.formOf).length).toBeGreaterThanOrEqual(2);
  });

  it('Fangsteine und Heilmittel existieren', () => {
    expect(ITEMS.siegelstein.kind).toBe('capture');
    expect(ITEMS.grosssiegel.value).toBeGreaterThan(ITEMS.siegelstein.value);
  });
});
