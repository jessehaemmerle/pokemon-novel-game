import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BattleCore, type SideEnv } from '../src/battle/core';
import { mulberry32, rng } from '../src/core/rng';
import { MOVES } from '../src/data/moves';
import { captureChance, evolve, gainXp, makeMon, maxHp, xpForLevel } from '../src/game/monster';

const env = (tile: SideEnv['tile'], base: SideEnv['base'] = 'grass', nearProp: SideEnv['nearProp'] = null): SideEnv => ({ tile, base, nearProp });
const orig = rng.next;

beforeEach(() => {
  rng.next = mulberry32(12345);
});
afterEach(() => {
  rng.next = orig;
});

describe('Kampflogik', () => {
  it('Schaden: sehr effektive Attacken treffen härter', () => {
    const a = makeMon('zuendel', 20);
    const flora = new BattleCore(a, makeMon('moosel', 20), [env('bare', 'bare'), env('bare', 'bare')]);
    const flut = new BattleCore(a, makeMon('tropfel', 20), [env('bare', 'bare'), env('bare', 'bare')]);
    const eFlora = flora.estimate(0, MOVES.flammenstoss);
    const eFlut = flut.estimate(0, MOVES.flammenstoss);
    expect(eFlora.eff).toBe(2);
    expect(eFlut.eff).toBe(0.5);
    expect(eFlora.dmg).toBeGreaterThan(eFlut.dmg * 2);
  });

  it('Gelände: Glut setzt Wiese in Brand, Feuer schadet und brennt aus', () => {
    const core = new BattleCore(makeMon('zuendel', 20), makeMon('wollwucht', 30), [env('grass'), env('grass')]);
    core.applyField(1, 'ignite', 'glut');
    expect(core.sides[1].tile).toBe('burning');
    const hp0 = core.sides[1].mon.hp;
    const events = core.runTurn({ type: 'pass' }, { type: 'pass' });
    expect(events.some((e) => e.t === 'chip' && e.cause === 'feld')).toBe(true);
    expect(core.sides[1].mon.hp).toBeLessThan(hp0);
    core.runTurn({ type: 'pass' }, { type: 'pass' });
    core.runTurn({ type: 'pass' }, { type: 'pass' });
    expect(core.sides[1].tile).toBe('burnt');
  });

  it('Gelände: Wasser löscht Feuer, Frost macht Glatteis, Licht taut auf', () => {
    const core = new BattleCore(makeMon('tropfel', 20), makeMon('wuschel', 20), [env('grass'), env('burning')]);
    core.applyField(1, 'wet', 'flut');
    expect(core.sides[1].tile).toBe('wet');
    core.applyField(1, 'freeze', 'frost');
    expect(core.sides[1].tile).toBe('frozen');
    core.applyField(1, 'dry', 'licht');
    expect(core.sides[1].tile).toBe('wet');
    core.applyField(1, 'dry', 'licht');
    expect(core.sides[1].tile).toBe('grass');
  });

  it('Gelände: Pfütze leitet Strom, Dickicht verstärkt Feuer', () => {
    const mk = (tile: SideEnv['tile']) => new BattleCore(makeMon('fuenkchen', 20, { talent: { hp: 8, atk: 8, def: 8, mys: 8, spd: 8 } }), makeMon('wuschel', 20, { talent: { hp: 8, atk: 8, def: 8, mys: 8, spd: 8 } }), [env('grass'), env(tile)]);
    const dry = mk('grass').estimate(0, MOVES.zapper);
    const wet = mk('wet').estimate(0, MOVES.zapper);
    expect(wet.dmg / dry.dmg).toBeCloseTo(1.5, 5);
    expect(wet.note).toMatch(/Pfütze/);
    const over = mk('overgrown').estimate(0, MOVES.funkenflug);
    expect(over.fieldMul).toBeCloseTo(1.3, 5);
  });

  it('Gelände: Wind trägt Flammen auf die andere Seite', () => {
    const core = new BattleCore(makeMon('pieplo', 20), makeMon('wuschel', 20), [env('burning'), env('overgrown')]);
    core.applyField(0, 'gust', 'sturm');
    expect(core.sides[1].tile).toBe('burning');
  });

  it('Wucht gegen Baum: Bonus und Baum-Ereignis', () => {
    const core = new BattleCore(makeMon('wollwucht', 30), makeMon('wuschel', 30), [env('grass'), env('grass', 'grass', 'tree')]);
    const ev = core.runTurn({ type: 'move', id: 'wuchtschlag' }, { type: 'pass' });
    const used = ev.some((e) => e.t === 'use');
    expect(used).toBe(true);
    if (ev.some((e) => e.t === 'hit')) expect(ev.some((e) => e.t === 'prop' && e.kind === 'tree')).toBe(true);
  });

  it('Status: Elemente sind gegen ihr eigenes Leiden gefeit', () => {
    const core = new BattleCore(makeMon('zuendel', 20), makeMon('zuendel', 20), [env('bare', 'bare'), env('bare', 'bare')]);
    expect(core.applyStatus(1, 'brand', true)).toBe(false);
    expect(core.applyStatus(1, 'laehmung', true)).toBe(true);
    expect(core.speed(1)).toBeLessThan(core.sides[1].stats.spd);
  });

  it('Überraschungsangriff: Gegner setzt in Runde 1 aus', () => {
    const core = new BattleCore(makeMon('moosel', 5), makeMon('wuschel', 5), [env('grass'), env('grass')]);
    core.surprise = true;
    const ev = core.runTurn({ type: 'move', id: 'rempler' }, { type: 'move', id: 'rempler' });
    expect(ev.filter((e) => e.t === 'use').length).toBe(1);
  });

  it('ein Kampf endet immer (KI gegen KI)', () => {
    const core = new BattleCore(makeMon('brandur', 30), makeMon('wogenar', 30), [env('grass'), env('grass')]);
    let turns = 0;
    while (core.sides[0].mon.hp > 0 && core.sides[1].mon.hp > 0 && turns < 200) {
      const mv = core.sides[0].mon.moves.find((m) => MOVES[m].kind !== 'status')!;
      core.runTurn({ type: 'move', id: mv }, { type: 'move', id: core.chooseEnemyMove() });
      turns++;
    }
    expect(turns).toBeLessThan(200);
  });
});

describe('Runlinge', () => {
  it('Erfahrung führt zu Stufen, Attacken und Entwicklung', () => {
    const m = makeMon('moosel', 5);
    const hp0 = maxHp(m);
    const ev = gainXp(m, xpForLevel(16) - m.xp);
    expect(m.level).toBe(16);
    expect(maxHp(m)).toBeGreaterThan(hp0);
    expect(ev.some((e) => e.type === 'evolve' && e.to === 'farnhorn')).toBe(true);
    expect(m.moves.length).toBeLessThanOrEqual(4);
    evolve(m, 'farnhorn');
    expect(m.species).toBe('farnhorn');
    expect(m.hp).toBeLessThanOrEqual(maxHp(m));
  });

  it('Fangchance: schwach, schlafend und von hinten ist leichter', () => {
    const m = makeMon('kieselkroete', 10);
    const base = captureChance(m, { stone: 1, hit: 1, context: 1 });
    m.hp = 1;
    const weak = captureChance(m, { stone: 1, hit: 1, context: 1 });
    m.status = 'schlaf';
    const asleep = captureChance(m, { stone: 1, hit: 1, context: 1 });
    m.hp = maxHp(m);
    m.status = null;
    const back = captureChance(m, { stone: 1, hit: 1.5, context: 2.3 });
    expect(weak).toBeGreaterThan(base);
    expect(asleep).toBeGreaterThanOrEqual(weak);
    expect(back).toBeGreaterThan(base);
    const legend = captureChance(makeMon('aethyr', 30), { stone: 1, hit: 1, context: 1 });
    expect(legend).toBeLessThan(0.1);
  });
});
