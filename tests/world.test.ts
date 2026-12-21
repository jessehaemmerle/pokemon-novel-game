import { describe, expect, it } from 'vitest';
import { GATES, HOUSES, POI, World, Z, ZONES } from '../src/world/world';

const world = new World();
const start: [number, number] = [Math.floor(POI.playerStart[0]), Math.floor(POI.playerStart[1])];

function nearReachable(reach: Uint8Array, x: number, z: number, r = 2): boolean {
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const tx = Math.floor(x) + dx;
    const tz = Math.floor(z) + dz;
    if (world.inb(tx, tz) && reach[world.idx(tx, tz)]) return true;
  }
  return false;
}

describe('Welt Valmora', () => {
  it('ist deterministisch', () => {
    const b = new World();
    expect(Array.from(b.ground)).toEqual(Array.from(world.ground));
    expect(Array.from(b.prop)).toEqual(Array.from(world.prop));
  });

  it('alle wichtigen Orte sind vom Start erreichbar (Tore offen)', () => {
    const reach = world.reach;
    const pts: [number, number][] = [...POI.wells, ...POI.campfires, ...POI.rifts, ...POI.stalls, ...POI.signs.map((s) => [s[0], s[1]] as [number, number])];
    for (const [x, z] of pts) expect(nearReachable(reach, x, z), `Ort ${x},${z}`).toBe(true);
    for (const h of HOUSES) expect(nearReachable(reach, h.x + h.w / 2, h.z + h.d + 0.5), `Haus ${h.x},${h.z}`).toBe(true);
  });

  it('jede Zone hat reichlich begehbare, erreichbare Fläche', () => {
    for (const zd of ZONES) {
      if (!zd.id) continue;
      let n = 0;
      for (let i = 0; i < world.zone.length; i++) if (world.zone[i] === zd.id && world.reach[i]) n++;
      expect(n, zd.name).toBeGreaterThan(120);
    }
  });

  it('Tore sperren den Fortschritt, bis ihre Flagge gesetzt ist', () => {
    const zoneReached = (reach: Uint8Array, zid: number) => {
      for (let i = 0; i < reach.length; i++) if (reach[i] && world.zone[i] === zid) return true;
      return false;
    };
    world.gateOpen = {};
    let r = world.reachable(start[0], start[1], false);
    expect(zoneReached(r, Z.ERLENHAIN)).toBe(true);
    for (const zid of [Z.MOOS, Z.TALFURT, Z.GLUT, Z.SEE, Z.FROST, Z.STERNWARTE]) expect(zoneReached(r, zid), ZONES[zid].name).toBe(false);
    // Wiesen sind nur der Korridor vor Tor A
    world.gateOpen = { gate_a: true };
    r = world.reachable(start[0], start[1], false);
    expect(zoneReached(r, Z.MOOS)).toBe(false);
    world.gateOpen = { gate_a: true, gate_b: true };
    r = world.reachable(start[0], start[1], false);
    expect(zoneReached(r, Z.MOOS)).toBe(true);
    expect(zoneReached(r, Z.TALFURT)).toBe(true);
    expect(zoneReached(r, Z.FROST)).toBe(false);
    world.gateOpen = {};
    expect(GATES.length).toBe(5);
  });

  it('Höhen sind endlich und Wasser liegt tiefer als das Ufer', () => {
    for (const h of world.hgt) expect(Number.isFinite(h)).toBe(true);
    expect(world.heightAt(20, 47.5)).toBeLessThan(world.heightAt(31, 47.5));
  });
});
