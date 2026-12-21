import type { Element } from './elements';

export type StatKey = 'atk' | 'def' | 'mys' | 'spd' | 'acc';
export type Status = 'brand' | 'gift' | 'laehmung' | 'schlaf' | 'starre';

export const STATUS_INFO: Record<Status, { name: string; short: string; color: string }> = {
  brand: { name: 'Brand', short: 'BRD', color: '#e8521c' },
  gift: { name: 'Gift', short: 'GFT', color: '#9a4ac0' },
  laehmung: { name: 'Lähmung', short: 'LHM', color: '#d8b010' },
  schlaf: { name: 'Schlaf', short: 'SLF', color: '#7a8296' },
  starre: { name: 'Froststarre', short: 'EIS', color: '#58b8e0' },
};

/** Wie eine Attacke das Gelände verändert. */
export type FieldAction = 'ignite' | 'wet' | 'flood' | 'freeze' | 'grow' | 'rubble' | 'gust' | 'quake' | 'dry';

export type AnimKind =
  | 'lunge' | 'slash' | 'slam' | 'roar' | 'buff' | 'heal'
  | 'leaves' | 'vine' | 'spores' | 'roots'
  | 'embers' | 'flame' | 'firecharge' | 'smoke'
  | 'bubbles' | 'wave' | 'flood'
  | 'spark' | 'lightning' | 'thundercharge'
  | 'rockthrow' | 'spikes' | 'quake' | 'sand'
  | 'iceshards' | 'frostbreath' | 'avalanche'
  | 'gust' | 'airblade' | 'tornado'
  | 'shadowclaw' | 'darkpulse' | 'glare'
  | 'lightarrow' | 'beam' | 'rift';

export interface MoveDef {
  id: string;
  name: string;
  element: Element;
  kind: 'phys' | 'myst' | 'status';
  power: number;
  acc: number;
  prio?: number;
  crit?: number; // zusätzliche Volltrefferstufe
  status?: { s: Status; chance: number };
  stage?: { who: 'self' | 'foe'; stat: StatKey; n: number; chance?: number };
  heal?: number; // Anteil max. KP (Statusattacken)
  drain?: number; // Anteil des Schadens
  cure?: boolean;
  field?: { action: FieldAction; chance?: number; on?: 'foe' | 'self' | 'both' };
  /** Kann das Ziel gegen nahe Bäume/Felsen schleudern (Bonus). */
  knock?: boolean;
  anim: AnimKind;
  desc: string;
}

const list: MoveDef[] = [
  // ── Wild ──
  { id: 'rempler', name: 'Rempler', element: 'wild', kind: 'phys', power: 40, acc: 100, anim: 'lunge', desc: 'Ein einfacher Körperstoß.' },
  { id: 'kratzhieb', name: 'Kratzhieb', element: 'wild', kind: 'phys', power: 45, acc: 100, crit: 1, anim: 'slash', desc: 'Scharfe Krallen. Trifft öfter kritisch.' },
  { id: 'wuchtschlag', name: 'Wuchtschlag', element: 'wild', kind: 'phys', power: 75, acc: 95, knock: true, anim: 'slam', desc: 'Schleudert das Ziel fort – prallt es gegen einen Baum oder Fels, schmerzt es doppelt.' },
  { id: 'bruellen', name: 'Brüller', element: 'wild', kind: 'status', power: 0, acc: 100, stage: { who: 'foe', stat: 'atk', n: -1 }, anim: 'roar', desc: 'Schüchtert ein. Senkt den Angriff des Ziels.' },
  { id: 'einigeln', name: 'Einigeln', element: 'wild', kind: 'status', power: 0, acc: 100, stage: { who: 'self', stat: 'def', n: 1 }, anim: 'buff', desc: 'Rollt sich ein. Erhöht die eigene Abwehr.' },
  { id: 'rast', name: 'Rast', element: 'wild', kind: 'status', power: 0, acc: 100, heal: 0.5, anim: 'heal', desc: 'Ruht kurz und heilt die Hälfte der KP.' },
  { id: 'eilschritt', name: 'Eilschritt', element: 'wild', kind: 'status', power: 0, acc: 100, stage: { who: 'self', stat: 'spd', n: 2 }, anim: 'buff', desc: 'Lockert die Glieder. Erhöht das Tempo stark.' },
  { id: 'schnellhieb', name: 'Schnellhieb', element: 'wild', kind: 'phys', power: 40, acc: 100, prio: 1, anim: 'lunge', desc: 'Blitzschneller Hieb. Greift zuerst an.' },

  // ── Flora ──
  { id: 'blattschnitt', name: 'Blattschnitt', element: 'flora', kind: 'phys', power: 45, acc: 100, crit: 1, anim: 'leaves', desc: 'Messerscharfe Blätter wirbeln zum Ziel.' },
  { id: 'rankenhieb', name: 'Rankenhieb', element: 'flora', kind: 'phys', power: 60, acc: 100, field: { action: 'grow', chance: 0.4 }, anim: 'vine', desc: 'Ranken peitschen aus dem Boden. Kann das Gelände überwuchern.' },
  { id: 'schlafspore', name: 'Schlafspore', element: 'flora', kind: 'status', power: 0, acc: 75, status: { s: 'schlaf', chance: 1 }, anim: 'spores', desc: 'Einschläfernde Sporen. Der Wind kann sie verwehen.' },
  { id: 'saugranke', name: 'Saugranke', element: 'flora', kind: 'myst', power: 50, acc: 100, drain: 0.5, anim: 'vine', desc: 'Entzieht dem Ziel Kraft und heilt den Anwender.' },
  { id: 'wurzelgriff', name: 'Wurzelgriff', element: 'flora', kind: 'myst', power: 80, acc: 95, field: { action: 'grow' }, anim: 'roots', desc: 'Wurzeln brechen hervor. Überwuchert den Boden unter dem Ziel.' },
  { id: 'bluetenkur', name: 'Blütenkur', element: 'flora', kind: 'status', power: 0, acc: 100, heal: 0.4, cure: true, field: { action: 'grow', on: 'self' }, anim: 'heal', desc: 'Heilt KP und Status. Lässt eigenen Boden erblühen.' },

  // ── Glut ──
  { id: 'funkenflug', name: 'Funkenflug', element: 'glut', kind: 'myst', power: 40, acc: 100, status: { s: 'brand', chance: 0.1 }, field: { action: 'ignite', chance: 0.4 }, anim: 'embers', desc: 'Glühende Funken. Kann Gras in Brand setzen.' },
  { id: 'flammenstoss', name: 'Flammenstoß', element: 'glut', kind: 'myst', power: 65, acc: 100, status: { s: 'brand', chance: 0.15 }, field: { action: 'ignite' }, anim: 'flame', desc: 'Ein Flammenstrahl. Entzündet den Boden unter dem Ziel.' },
  { id: 'glutwalze', name: 'Glutwalze', element: 'glut', kind: 'phys', power: 85, acc: 90, status: { s: 'brand', chance: 0.2 }, field: { action: 'ignite', on: 'both' }, anim: 'firecharge', desc: 'Rollt als Feuerrad ins Ziel und hinterlässt eine Brandspur.' },
  { id: 'aschewolke', name: 'Aschewolke', element: 'glut', kind: 'status', power: 0, acc: 100, stage: { who: 'foe', stat: 'acc', n: -1 }, anim: 'smoke', desc: 'Heiße Asche nimmt die Sicht. Senkt die Genauigkeit.' },

  // ── Flut ──
  { id: 'blubberstrahl', name: 'Blubberstrahl', element: 'flut', kind: 'myst', power: 40, acc: 100, field: { action: 'wet', chance: 0.6 }, anim: 'bubbles', desc: 'Ein Schwall Blasen. Hinterlässt oft Pfützen.' },
  { id: 'wogenschlag', name: 'Wogenschlag', element: 'flut', kind: 'phys', power: 65, acc: 100, field: { action: 'wet' }, anim: 'wave', desc: 'Eine Welle bricht über dem Ziel. Durchnässt den Boden.' },
  { id: 'sturzflut', name: 'Sturzflut', element: 'flut', kind: 'myst', power: 90, acc: 85, field: { action: 'flood', on: 'both' }, anim: 'flood', desc: 'Flutet das ganze Kampffeld und löscht jedes Feuer.' },
  { id: 'quellsegen', name: 'Quellsegen', element: 'flut', kind: 'status', power: 0, acc: 100, heal: 0.35, cure: true, field: { action: 'wet', on: 'self' }, anim: 'heal', desc: 'Reines Quellwasser heilt KP und Status.' },

  // ── Funke ──
  { id: 'zapper', name: 'Zapper', element: 'funke', kind: 'myst', power: 40, acc: 100, status: { s: 'laehmung', chance: 0.1 }, anim: 'spark', desc: 'Ein kleiner Stromstoß. Auf nassem Boden stärker.' },
  { id: 'blitzschlag', name: 'Blitzschlag', element: 'funke', kind: 'myst', power: 75, acc: 95, status: { s: 'laehmung', chance: 0.2 }, anim: 'lightning', desc: 'Ein Blitz fährt vom Himmel. Wasser leitet ihn weiter.' },
  { id: 'laehmfunke', name: 'Lähmfunke', element: 'funke', kind: 'status', power: 0, acc: 90, status: { s: 'laehmung', chance: 1 }, anim: 'spark', desc: 'Lähmt das Ziel mit statischer Ladung.' },
  { id: 'donnerhorn', name: 'Donnerhorn', element: 'funke', kind: 'phys', power: 85, acc: 90, knock: true, anim: 'thundercharge', desc: 'Geladener Rammstoß, der das Ziel fortschleudert.' },

  // ── Erde ──
  { id: 'kieselwurf', name: 'Kieselwurf', element: 'erde', kind: 'phys', power: 45, acc: 100, anim: 'rockthrow', desc: 'Schleudert Steine aufs Ziel.' },
  { id: 'felsstachel', name: 'Felsstachel', element: 'erde', kind: 'phys', power: 70, acc: 95, field: { action: 'rubble' }, anim: 'spikes', desc: 'Felsnadeln schießen aus dem Boden und bleiben als Geröll stehen.' },
  { id: 'erdstoss', name: 'Erdstoß', element: 'erde', kind: 'phys', power: 90, acc: 90, field: { action: 'quake', on: 'both' }, anim: 'quake', desc: 'Lässt die Erde beben. Zertrümmert Felsen und erstickt Feuer.' },
  { id: 'sandschleier', name: 'Sandschleier', element: 'erde', kind: 'status', power: 0, acc: 100, stage: { who: 'foe', stat: 'acc', n: -1 }, anim: 'sand', desc: 'Wirbelt Sand auf. Senkt die Genauigkeit.' },

  // ── Frost ──
  { id: 'eissplitter', name: 'Eissplitter', element: 'frost', kind: 'phys', power: 45, acc: 100, prio: 1, anim: 'iceshards', desc: 'Schnelle Eissplitter. Greift zuerst an.' },
  { id: 'frosthauch', name: 'Frosthauch', element: 'frost', kind: 'myst', power: 65, acc: 95, status: { s: 'starre', chance: 0.1 }, field: { action: 'freeze' }, anim: 'frostbreath', desc: 'Eisiger Atem. Gefriert nassen Boden zu Glatteis.' },
  { id: 'lawine', name: 'Lawine', element: 'frost', kind: 'phys', power: 90, acc: 90, field: { action: 'freeze', on: 'both' }, anim: 'avalanche', desc: 'Schnee- und Eismassen begraben das Feld.' },

  // ── Sturm ──
  { id: 'windstoss', name: 'Windstoß', element: 'sturm', kind: 'myst', power: 40, acc: 100, field: { action: 'gust', chance: 0.7 }, anim: 'gust', desc: 'Eine Böe. Facht Feuer an oder bläst es weiter.' },
  { id: 'luftklinge', name: 'Luftklinge', element: 'sturm', kind: 'myst', power: 65, acc: 95, crit: 1, anim: 'airblade', desc: 'Eine Klinge aus Druckluft. Trifft öfter kritisch.' },
  { id: 'wirbelsturm', name: 'Wirbelsturm', element: 'sturm', kind: 'myst', power: 85, acc: 90, knock: true, field: { action: 'gust', on: 'both' }, anim: 'tornado', desc: 'Ein Wirbel reißt alles mit – Geröll, Glut und das Ziel.' },

  // ── Schatten ──
  { id: 'schattenkralle', name: 'Schattenkralle', element: 'schatten', kind: 'phys', power: 55, acc: 100, crit: 1, anim: 'shadowclaw', desc: 'Eine Klaue aus Finsternis.' },
  { id: 'nachtpuls', name: 'Nachtpuls', element: 'schatten', kind: 'myst', power: 75, acc: 95, stage: { who: 'foe', stat: 'def', n: -1, chance: 0.2 }, anim: 'darkpulse', desc: 'Eine Welle dunkler Energie. Kann die Abwehr senken.' },
  { id: 'furchtblick', name: 'Furchtblick', element: 'schatten', kind: 'status', power: 0, acc: 100, stage: { who: 'foe', stat: 'def', n: -2 }, anim: 'glare', desc: 'Ein lähmender Blick. Senkt die Abwehr stark.' },

  // ── Licht ──
  { id: 'lichtpfeil', name: 'Lichtpfeil', element: 'licht', kind: 'myst', power: 50, acc: 100, anim: 'lightarrow', desc: 'Ein Pfeil aus gebündeltem Licht.' },
  { id: 'strahlenlanze', name: 'Strahlenlanze', element: 'licht', kind: 'myst', power: 80, acc: 95, anim: 'beam', field: { action: 'dry' }, desc: 'Ein gleißender Strahl. Schmilzt Eis und trocknet Pfützen.' },
  { id: 'morgenglanz', name: 'Morgenglanz', element: 'licht', kind: 'status', power: 0, acc: 100, heal: 0.5, anim: 'heal', desc: 'Sammelt Licht und heilt die Hälfte der KP.' },

  // ── Legendär ──
  { id: 'rissbrandung', name: 'Rissbrandung', element: 'schatten', kind: 'myst', power: 100, acc: 90, field: { action: 'quake', on: 'both', chance: 0.5 }, anim: 'rift', desc: 'Die Wirklichkeit reißt auf. Urgewalt aus dem Zwischenreich.' },
];

export const MOVES: Record<string, MoveDef> = Object.fromEntries(list.map((m) => [m.id, m]));
export const MOVE_LIST = list;
