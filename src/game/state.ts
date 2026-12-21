// Spielstand: Team, Lager, Beutel, Fortschritt. Speichert in localStorage (falls verfügbar).
import { SPECIES } from '../data/species';
import { healFull, setUidCounter, type Mon } from './monster';

export interface GameState {
  version: number;
  x: number;
  z: number;
  respawn: [number, number];
  party: Mon[];
  box: Mon[];
  items: Record<string, number>;
  money: number;
  flags: Record<string, boolean | number | string>;
  /** Quest → aktueller Schritt (Zahl) oder 'done'. */
  quests: Record<string, number | 'done'>;
  seen: string[];
  caught: string[];
  defeatedTrainers: string[];
  /** Aktives Wurfobjekt: Siegelstein-Sorte oder 'partner'. */
  throwable: string;
  playtime: number;
}

const KEY = 'runlinge-valmora-save-v1';

export function newState(): GameState {
  return {
    version: 1,
    x: 17.5,
    z: 82.5,
    respawn: [20.5, 79.2],
    party: [],
    box: [],
    items: { kraeutertrank: 3 },
    money: 300,
    flags: {},
    quests: {},
    seen: [],
    caught: [],
    defeatedTrainers: [],
    throwable: 'siegelstein',
    playtime: 0,
  };
}

function storage(): Storage | null {
  try {
    const s = window.localStorage;
    s.getItem(KEY);
    return s;
  } catch {
    return null;
  }
}

export function hasSave(): boolean {
  try {
    return !!storage()?.getItem(KEY);
  } catch {
    return false;
  }
}

export function saveState(st: GameState): boolean {
  try {
    const s = storage();
    if (!s) return false;
    s.setItem(KEY, JSON.stringify(st));
    return true;
  } catch {
    return false;
  }
}

export function loadState(): GameState | null {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return null;
    const st = JSON.parse(raw) as GameState;
    if (!st || st.version !== 1 || !Array.isArray(st.party)) return null;
    let maxUid = 0;
    for (const m of [...st.party, ...st.box]) {
      if (!SPECIES[m.species]) return null;
      maxUid = Math.max(maxUid, m.uid);
    }
    setUidCounter(maxUid + 1);
    return st;
  } catch {
    return null;
  }
}

export function deleteSave(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    /* egal */
  }
}

export function addItem(st: GameState, id: string, n = 1): void {
  st.items[id] = (st.items[id] ?? 0) + n;
  if (st.items[id] <= 0) delete st.items[id];
}

export function itemCount(st: GameState, id: string): number {
  return st.items[id] ?? 0;
}

export function markSeen(st: GameState, species: string): void {
  if (!st.seen.includes(species)) st.seen.push(species);
}

export function markCaught(st: GameState, species: string): void {
  markSeen(st, species);
  if (!st.caught.includes(species)) st.caught.push(species);
}

export function firstAlive(st: GameState): Mon | null {
  return st.party.find((m) => m.hp > 0) ?? null;
}

export function healParty(st: GameState): void {
  for (const m of st.party) healFull(m);
}

/** Fügt einen gefangenen Runling hinzu. Liefert true, wenn er ins Lager kam. */
export function addMon(st: GameState, mon: Mon): boolean {
  mon.owned = true;
  markCaught(st, mon.species);
  if (st.party.length < 6) {
    st.party.push(mon);
    return false;
  }
  healFull(mon);
  st.box.push(mon);
  return true;
}

export function flag(st: GameState, name: string): boolean {
  return !!st.flags[name];
}
