import { rng } from '../core/rng';
import { MOVES, type Status } from '../data/moves';
import { SPECIES, type Stats } from '../data/species';

export interface Mon {
  uid: number;
  species: string;
  level: number;
  xp: number;
  hp: number;
  /** Individuelle Anlagen 0..15 je Wert. */
  talent: Stats;
  moves: string[];
  status: Status | null;
  /** Rest-Runden für Schlaf/Starre. */
  statusTurns: number;
  /** Alpha: besonders großes, starkes Exemplar. */
  alpha?: boolean;
  /** Fremdes Exemplar (Trainer) – nicht fangbar. */
  owned?: boolean;
}

let uidCounter = 1;
export function setUidCounter(n: number): void {
  uidCounter = Math.max(uidCounter, n);
}

export const MAX_LEVEL = 60;

export function xpForLevel(level: number): number {
  return Math.floor(0.9 * level * level * level);
}

export function calcStats(mon: Mon): Stats {
  const sp = SPECIES[mon.species];
  const L = mon.level;
  const am = mon.alpha ? 1.15 : 1;
  const f = (base: number, t: number) => Math.floor(((2 * base + t) * L) / 100) + 5;
  return {
    hp: Math.floor((Math.floor(((2 * sp.base.hp + mon.talent.hp) * L) / 100) + L + 10) * (mon.alpha ? 1.4 : 1)),
    atk: Math.floor(f(sp.base.atk, mon.talent.atk) * am),
    def: Math.floor(f(sp.base.def, mon.talent.def) * am),
    mys: Math.floor(f(sp.base.mys, mon.talent.mys) * am),
    spd: f(sp.base.spd, mon.talent.spd),
  };
}

export function maxHp(mon: Mon): number {
  return calcStats(mon).hp;
}

/** Die (bis zu 4) zuletzt gelernten Attacken für ein Level. */
export function movesAtLevel(species: string, level: number): string[] {
  const ls = SPECIES[species].learnset.filter(([l]) => l <= level).map(([, m]) => m);
  const uniq: string[] = [];
  for (const m of ls) if (!uniq.includes(m)) uniq.push(m);
  return uniq.slice(-4);
}

export function makeMon(species: string, level: number, opts: Partial<Mon> = {}): Mon {
  if (!SPECIES[species]) throw new Error('Unbekannte Art: ' + species);
  const mon: Mon = {
    uid: uidCounter++,
    species,
    level,
    xp: xpForLevel(level),
    hp: 1,
    talent: { hp: rng.int(0, 15), atk: rng.int(0, 15), def: rng.int(0, 15), mys: rng.int(0, 15), spd: rng.int(0, 15) },
    moves: movesAtLevel(species, level),
    status: null,
    statusTurns: 0,
    ...opts,
  };
  mon.hp = maxHp(mon);
  return mon;
}

export function monName(mon: Mon): string {
  return SPECIES[mon.species].name;
}

export function healFull(mon: Mon): void {
  mon.hp = maxHp(mon);
  mon.status = null;
  mon.statusTurns = 0;
}

export interface XpEvent {
  type: 'level' | 'move' | 'movefull' | 'evolve';
  level?: number;
  move?: string;
  to?: string;
}

/** Vergibt Erfahrung. Liefert Ereignisse (Levelaufstieg, neue Attacken, mögliche Entwicklung). */
export function gainXp(mon: Mon, amount: number): XpEvent[] {
  const events: XpEvent[] = [];
  if (mon.level >= MAX_LEVEL) return events;
  mon.xp += amount;
  while (mon.level < MAX_LEVEL && mon.xp >= xpForLevel(mon.level + 1)) {
    const before = maxHp(mon);
    mon.level++;
    const after = maxHp(mon);
    if (mon.hp > 0) mon.hp += after - before;
    events.push({ type: 'level', level: mon.level });
    for (const [l, m] of SPECIES[mon.species].learnset) {
      if (l === mon.level && !mon.moves.includes(m)) {
        if (mon.moves.length < 4) {
          mon.moves.push(m);
          events.push({ type: 'move', move: m });
        } else {
          events.push({ type: 'movefull', move: m });
        }
      }
    }
  }
  const evo = SPECIES[mon.species].evolve;
  if (evo && mon.level >= evo.level) events.push({ type: 'evolve', to: evo.to });
  return events;
}

export function evolve(mon: Mon, to: string): void {
  const ratio = mon.hp / maxHp(mon);
  mon.species = to;
  mon.hp = Math.max(mon.hp > 0 ? 1 : 0, Math.round(maxHp(mon) * ratio));
}

export function xpReward(defeated: Mon, trainer: boolean): number {
  const sp = SPECIES[defeated.species];
  return Math.max(1, Math.floor(((sp.xpYield * defeated.level) / 3.4) * (trainer ? 1.4 : 1) * (defeated.alpha ? 2 : 1)));
}

export function validMoves(mon: Mon): string[] {
  return mon.moves.filter((m) => MOVES[m]);
}

export interface CaptureCtx {
  /** Fangbonus des Steins. */
  stone: number;
  /** Treffqualität: 1 normal, 1.5 Volltreffer. */
  hit: number;
  /** Kontext: 2.2 von hinten/unbemerkt, 1 normal, 0.6 alarmiert. */
  context: number;
}

export function captureChance(mon: Mon, ctx: CaptureCtx): number {
  const sp = SPECIES[mon.species];
  const hpFrac = mon.hp / maxHp(mon);
  const hpFactor = 1 - 0.68 * hpFrac;
  const status = mon.status === 'schlaf' || mon.status === 'starre' ? 2 : mon.status ? 1.5 : 1;
  const lvl = Math.max(0.55, 1.15 - mon.level / 80);
  const alpha = mon.alpha ? 0.6 : 1;
  const p = (sp.catchRate / 255) * hpFactor * status * ctx.stone * ctx.hit * ctx.context * lvl * alpha * 1.35;
  return Math.max(0.01, Math.min(1, p));
}

export function attemptCapture(mon: Mon, ctx: CaptureCtx): { success: boolean; wobbles: number; chance: number } {
  const chance = captureChance(mon, ctx);
  const success = rng.next() < chance;
  let wobbles = 3;
  if (!success) {
    const r = rng.next();
    wobbles = r < chance + 0.15 ? 2 : r < chance + 0.5 ? 1 : 0;
  }
  return { success, wobbles, chance };
}
