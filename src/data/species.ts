import type { Element, RegionId } from './elements';
import { cc0Species } from './cc0';
import { generateSpecies } from './gen';

export interface Stats {
  hp: number;
  atk: number;
  def: number;
  mys: number;
  spd: number;
}

export type Temperament = 'scheu' | 'ruhig' | 'neugierig' | 'aggressiv';

export interface SpeciesDef {
  id: string;
  name: string;
  /** Sprite-ID (Standard = id). */
  art?: string;
  elements: Element[];
  base: Stats;
  catchRate: number; // 20 (schwer) … 220 (leicht)
  xpYield: number;
  evolve?: { to: string; level: number };
  learnset: [number, string][];
  origin: RegionId;
  temperament: Temperament;
  /** Welt-Größe in Einheiten (Sprite-Höhe). */
  scale: number;
  floats?: boolean;
  desc: string;
  /** Regionalform von … */
  formOf?: string;
  formName?: string;
  legendary?: boolean;
}

const S = (hp: number, atk: number, def: number, mys: number, spd: number): Stats => ({ hp, atk, def, mys, spd });

const list: SpeciesDef[] = [
  // ── Starter ──
  {
    id: 'moosel', name: 'Moosel', elements: ['flora'], base: S(50, 48, 60, 55, 42), catchRate: 60, xpYield: 62,
    evolve: { to: 'farnhorn', level: 16 }, origin: 'valmora', temperament: 'ruhig', scale: 1.15,
    learnset: [[1, 'rempler'], [1, 'einigeln'], [6, 'blattschnitt'], [10, 'saugranke'], [14, 'rankenhieb'], [19, 'schlafspore'], [24, 'bluetenkur'], [30, 'wurzelgriff'], [36, 'wuchtschlag']],
    desc: 'Eine wandelnde Mooskugel. Wo Moosel schläft, wächst am nächsten Morgen frisches Grün.',
  },
  {
    id: 'farnhorn', name: 'Farnhorn', elements: ['flora'], base: S(82, 76, 92, 86, 64), catchRate: 30, xpYield: 150,
    origin: 'valmora', temperament: 'ruhig', scale: 1.9,
    learnset: [[1, 'rempler'], [1, 'einigeln'], [6, 'blattschnitt'], [10, 'saugranke'], [14, 'rankenhieb'], [19, 'schlafspore'], [24, 'bluetenkur'], [30, 'wurzelgriff'], [36, 'wuchtschlag']],
    desc: 'Sein Geweih aus Farnwedeln rollt sich bei Regen auf. Hüter lesen daraus das Wetter.',
  },
  {
    id: 'zuendel', name: 'Zündel', elements: ['glut'], base: S(44, 60, 42, 58, 60), catchRate: 60, xpYield: 62,
    evolve: { to: 'brandur', level: 16 }, origin: 'valmora', temperament: 'neugierig', scale: 1.15,
    learnset: [[1, 'kratzhieb'], [1, 'bruellen'], [6, 'funkenflug'], [10, 'schnellhieb'], [14, 'flammenstoss'], [19, 'aschewolke'], [24, 'wuchtschlag'], [30, 'glutwalze'], [36, 'eilschritt']],
    desc: 'Kohlschwarzes Fell, darunter Glut. Zündel wärmt im Winter ganze Scheunen – oder zündet sie an.',
  },
  {
    id: 'brandur', name: 'Brandur', elements: ['glut'], base: S(72, 96, 66, 88, 84), catchRate: 30, xpYield: 150,
    origin: 'valmora', temperament: 'aggressiv', scale: 1.9,
    learnset: [[1, 'kratzhieb'], [1, 'bruellen'], [6, 'funkenflug'], [10, 'schnellhieb'], [14, 'flammenstoss'], [19, 'aschewolke'], [24, 'wuchtschlag'], [30, 'glutwalze'], [36, 'eilschritt']],
    desc: 'Die Glutmähne auf seinem Rücken lodert auf, wenn es Gefahr für seinen Hüter wittert.',
  },
  {
    id: 'tropfel', name: 'Tropfel', elements: ['flut'], base: S(52, 46, 52, 60, 48), catchRate: 60, xpYield: 62,
    evolve: { to: 'wogenar', level: 16 }, origin: 'valmora', temperament: 'neugierig', scale: 1.15,
    learnset: [[1, 'rempler'], [1, 'bruellen'], [6, 'blubberstrahl'], [10, 'einigeln'], [14, 'wogenschlag'], [19, 'quellsegen'], [24, 'eissplitter'], [30, 'sturzflut'], [36, 'wuchtschlag']],
    desc: 'Besteht fast nur aus Quellwasser. Wenn es sich freut, hinterlässt es kleine Pfützen.',
  },
  {
    id: 'wogenar', name: 'Wogenar', elements: ['flut'], base: S(86, 70, 78, 94, 70), catchRate: 30, xpYield: 150,
    origin: 'valmora', temperament: 'ruhig', scale: 1.9,
    learnset: [[1, 'rempler'], [1, 'bruellen'], [6, 'blubberstrahl'], [10, 'einigeln'], [14, 'wogenschlag'], [19, 'quellsegen'], [24, 'eissplitter'], [30, 'sturzflut'], [36, 'wuchtschlag']],
    desc: 'Die Kämme auf seinem Rücken bewegen sich wie Wellen. Es kann Bäche umlenken.',
  },

  // ── Heimische Wildlinge ──
  {
    id: 'wuschel', name: 'Wuschel', elements: ['wild'], base: S(56, 42, 50, 36, 40), catchRate: 200, xpYield: 48,
    evolve: { to: 'wollwucht', level: 18 }, origin: 'valmora', temperament: 'ruhig', scale: 1.05,
    learnset: [[1, 'rempler'], [4, 'einigeln'], [8, 'bruellen'], [13, 'rast'], [18, 'wuchtschlag'], [26, 'eilschritt']],
    desc: 'Eine gutmütige Wollkugel. Die Bauern von Erlenhain scheren es jedes Frühjahr.',
  },
  {
    id: 'wollwucht', name: 'Wollwucht', elements: ['wild'], base: S(92, 78, 86, 50, 56), catchRate: 80, xpYield: 140,
    origin: 'valmora', temperament: 'ruhig', scale: 1.85,
    learnset: [[1, 'rempler'], [4, 'einigeln'], [8, 'bruellen'], [13, 'rast'], [18, 'wuchtschlag'], [26, 'eilschritt'], [32, 'erdstoss']],
    desc: 'Seine Spiralhörner brechen Zaunpfähle wie Zweige. Trotzdem schläft es am liebsten.',
  },
  {
    id: 'pieplo', name: 'Pieplo', elements: ['sturm'], base: S(38, 45, 35, 42, 66), catchRate: 190, xpYield: 50,
    evolve: { to: 'boeenschwinge', level: 17 }, origin: 'valmora', temperament: 'scheu', scale: 1.0,
    learnset: [[1, 'kratzhieb'], [5, 'windstoss'], [9, 'schnellhieb'], [14, 'eilschritt'], [17, 'luftklinge'], [28, 'wirbelsturm']],
    desc: 'Sein Federschopf dreht sich mit dem Wind. Flattert davon, sobald es Schritte hört.',
  },
  {
    id: 'boeenschwinge', name: 'Böenschwinge', elements: ['sturm'], base: S(66, 80, 56, 68, 106), catchRate: 70, xpYield: 145,
    origin: 'valmora', temperament: 'scheu', scale: 1.9, floats: true,
    learnset: [[1, 'kratzhieb'], [5, 'windstoss'], [9, 'schnellhieb'], [14, 'eilschritt'], [17, 'luftklinge'], [28, 'wirbelsturm']],
    desc: 'Reitet auf Aufwinden über dem ganzen Tal. Ein Flügelschlag knickt junge Bäume.',
  },
  {
    id: 'krabbelik', name: 'Krabbelik', elements: ['flora'], base: S(40, 44, 56, 30, 36), catchRate: 210, xpYield: 44,
    evolve: { to: 'dornspinner', level: 15 }, origin: 'valmora', temperament: 'ruhig', scale: 0.95,
    learnset: [[1, 'rempler'], [4, 'einigeln'], [8, 'blattschnitt'], [12, 'schlafspore'], [15, 'rankenhieb'], [24, 'wuchtschlag']],
    desc: 'Trägt ein Blatt als Schild auf dem Rücken und hält sich für unsichtbar.',
  },
  {
    id: 'dornspinner', name: 'Dornspinner', elements: ['flora', 'erde'], base: S(66, 88, 96, 46, 50), catchRate: 90, xpYield: 138,
    origin: 'valmora', temperament: 'aggressiv', scale: 1.8,
    learnset: [[1, 'rempler'], [4, 'einigeln'], [8, 'blattschnitt'], [12, 'schlafspore'], [15, 'rankenhieb'], [20, 'kieselwurf'], [24, 'wuchtschlag'], [30, 'felsstachel']],
    desc: 'Sein Panzer ist mit Rosendornen besetzt. Verteidigt sein Dickicht gegen jeden.',
  },
  {
    id: 'kieselkroete', name: 'Kieselkröte', elements: ['erde'], base: S(56, 56, 70, 30, 22), catchRate: 170, xpYield: 54,
    evolve: { to: 'geroellpanzer', level: 22 }, origin: 'valmora', temperament: 'ruhig', scale: 1.0,
    learnset: [[1, 'rempler'], [5, 'kieselwurf'], [9, 'einigeln'], [14, 'sandschleier'], [19, 'felsstachel'], [27, 'wuchtschlag'], [33, 'erdstoss']],
    desc: 'Sammelt Kiesel auf dem Rücken, bis es sich kaum noch bewegen kann.',
  },
  {
    id: 'geroellpanzer', name: 'Geröllpanzer', elements: ['erde'], base: S(92, 86, 122, 46, 30), catchRate: 60, xpYield: 152,
    origin: 'valmora', temperament: 'ruhig', scale: 1.9,
    learnset: [[1, 'rempler'], [5, 'kieselwurf'], [9, 'einigeln'], [14, 'sandschleier'], [19, 'felsstachel'], [27, 'wuchtschlag'], [33, 'erdstoss']],
    desc: 'Wanderer halten es für einen Felsen – bis der Felsen gähnt.',
  },

  // ── Zugewanderte (durch die Risse) ──
  {
    id: 'fuenkchen', name: 'Fünkchen', elements: ['funke'], base: S(36, 30, 36, 62, 62), catchRate: 160, xpYield: 56,
    evolve: { to: 'glimmfalter', level: 20 }, origin: 'mirako', temperament: 'neugierig', scale: 0.95,
    learnset: [[1, 'rempler'], [4, 'zapper'], [9, 'laehmfunke'], [13, 'schnellhieb'], [20, 'blitzschlag'], [27, 'lichtpfeil'], [32, 'eilschritt']],
    desc: 'Auf den Mirako-Inseln weisen Schwärme von Fünkchen Fischern nachts den Weg.',
  },
  {
    id: 'glimmfalter', name: 'Glimmfalter', elements: ['funke', 'sturm'], base: S(62, 46, 56, 102, 98), catchRate: 70, xpYield: 148,
    origin: 'mirako', temperament: 'scheu', scale: 1.8, floats: true,
    learnset: [[1, 'rempler'], [4, 'zapper'], [9, 'laehmfunke'], [13, 'windstoss'], [20, 'blitzschlag'], [27, 'luftklinge'], [32, 'eilschritt']],
    desc: 'Die Muster seiner Flügel leuchten im Takt ferner Gewitter.',
  },
  {
    id: 'floeckel', name: 'Flöckel', elements: ['frost'], base: S(50, 52, 46, 48, 50), catchRate: 150, xpYield: 58,
    evolve: { to: 'firnpranke', level: 24 }, origin: 'skjorn', temperament: 'neugierig', scale: 1.05,
    learnset: [[1, 'kratzhieb'], [5, 'eissplitter'], [10, 'bruellen'], [15, 'frosthauch'], [21, 'wuchtschlag'], [29, 'lawine']],
    desc: 'Ein Schneejunges aus Skjorn. Der Kristall auf seiner Stirn schmilzt nie.',
  },
  {
    id: 'firnpranke', name: 'Firnpranke', elements: ['frost'], base: S(96, 102, 76, 66, 60), catchRate: 50, xpYield: 158,
    origin: 'skjorn', temperament: 'aggressiv', scale: 2.0,
    learnset: [[1, 'kratzhieb'], [5, 'eissplitter'], [10, 'bruellen'], [15, 'frosthauch'], [21, 'wuchtschlag'], [29, 'lawine']],
    desc: 'Seine Eisklauen schneiden Gletscherspalten. In Skjorn gilt es als Berggeist.',
  },
  {
    id: 'sandrill', name: 'Sandrill', elements: ['erde'], base: S(46, 58, 50, 30, 46), catchRate: 160, xpYield: 55,
    evolve: { to: 'duenenwurm', level: 23 }, origin: 'azhar', temperament: 'aggressiv', scale: 0.95,
    learnset: [[1, 'rempler'], [5, 'sandschleier'], [9, 'kieselwurf'], [15, 'kratzhieb'], [20, 'felsstachel'], [28, 'erdstoss']],
    desc: 'Bohrt sich in Azhar durch Dünen. In Valmoras Lehmboden kommt es kaum voran – und ist gereizt.',
  },
  {
    id: 'duenenwurm', name: 'Dünenwurm', elements: ['erde'], base: S(86, 102, 86, 46, 66), catchRate: 55, xpYield: 155,
    origin: 'azhar', temperament: 'aggressiv', scale: 2.0,
    learnset: [[1, 'rempler'], [5, 'sandschleier'], [9, 'kieselwurf'], [15, 'kratzhieb'], [20, 'felsstachel'], [28, 'erdstoss']],
    desc: 'Karawanen in Azhar umgehen seine Reviere weiträumig.',
  },
  {
    id: 'aschling', name: 'Aschling', elements: ['glut', 'erde'], base: S(60, 72, 86, 50, 36), catchRate: 120, xpYield: 98,
    origin: 'brennmark', temperament: 'aggressiv', scale: 1.1,
    learnset: [[1, 'kratzhieb'], [1, 'einigeln'], [8, 'funkenflug'], [14, 'kieselwurf'], [20, 'aschewolke'], [25, 'flammenstoss'], [31, 'felsstachel'], [38, 'glutwalze']],
    desc: 'Eine Krabbe aus erkalteter Lava. Durch die Risse in ihrem Panzer sieht man das Feuer.',
  },
  {
    id: 'quellux', name: 'Quellux', elements: ['flut', 'licht'], base: S(66, 36, 56, 82, 56), catchRate: 120, xpYield: 96,
    origin: 'mirako', temperament: 'ruhig', scale: 1.15, floats: true,
    learnset: [[1, 'blubberstrahl'], [7, 'lichtpfeil'], [13, 'quellsegen'], [19, 'wogenschlag'], [26, 'strahlenlanze'], [34, 'sturzflut']],
    desc: 'Schwebt über stillen Wassern. Sein Leuchtkern pulsiert wie ein langsames Herz.',
  },
  {
    id: 'schemel', name: 'Schemel', elements: ['schatten'], base: S(40, 36, 38, 66, 60), catchRate: 130, xpYield: 60,
    evolve: { to: 'nachtalb', level: 24 }, origin: 'riss', temperament: 'aggressiv', scale: 1.0, floats: true,
    learnset: [[1, 'schattenkralle'], [6, 'furchtblick'], [12, 'schnellhieb'], [18, 'nachtpuls'], [26, 'aschewolke']],
    desc: 'Ein Schatten, der sich von seinem Besitzer gelöst hat. Niemand weiß, wem er gehörte.',
  },
  {
    id: 'nachtalb', name: 'Nachtalb', elements: ['schatten'], base: S(66, 56, 60, 106, 92), catchRate: 45, xpYield: 160,
    origin: 'riss', temperament: 'aggressiv', scale: 1.95, floats: true,
    learnset: [[1, 'schattenkralle'], [6, 'furchtblick'], [12, 'schnellhieb'], [18, 'nachtpuls'], [26, 'aschewolke'], [34, 'luftklinge']],
    desc: 'Wo sein Umhang den Boden streift, verblassen die Farben für eine Weile.',
  },
  {
    id: 'lichtel', name: 'Lichtel', elements: ['licht'], base: S(42, 38, 42, 64, 58), catchRate: 130, xpYield: 60,
    evolve: { to: 'auralis', level: 24 }, origin: 'azhar', temperament: 'scheu', scale: 1.0,
    learnset: [[1, 'kratzhieb'], [5, 'lichtpfeil'], [11, 'eilschritt'], [17, 'morgenglanz'], [24, 'strahlenlanze'], [30, 'flammenstoss']],
    desc: 'Speichert das Sonnenlicht Azhars in seinem Laternenschweif. Scheu, aber treu.',
  },
  {
    id: 'auralis', name: 'Auralis', elements: ['licht'], base: S(74, 60, 70, 104, 90), catchRate: 45, xpYield: 160,
    origin: 'azhar', temperament: 'scheu', scale: 1.95,
    learnset: [[1, 'kratzhieb'], [5, 'lichtpfeil'], [11, 'eilschritt'], [17, 'morgenglanz'], [24, 'strahlenlanze'], [30, 'flammenstoss']],
    desc: 'Sein Lichtring vertreibt Nebel und Albträume. In Azhar ziert es Tempeltore.',
  },
  {
    id: 'gewittrich', name: 'Gewittrich', elements: ['sturm', 'funke'], base: S(76, 86, 66, 92, 86), catchRate: 40, xpYield: 170,
    origin: 'skjorn', temperament: 'aggressiv', scale: 1.9,
    learnset: [[1, 'rempler'], [1, 'windstoss'], [1, 'zapper'], [18, 'laehmfunke'], [22, 'luftklinge'], [26, 'blitzschlag'], [32, 'donnerhorn'], [38, 'wirbelsturm']],
    desc: 'Ein Widder aus Gewitterwolken. Zieht mit den Stürmen von Skjorn nach Süden.',
  },

  // ── Regionalformen ──
  {
    id: 'wuschel_skjorn', name: 'Wuschel', art: 'wuschel_skjorn', formOf: 'wuschel', formName: 'Skjorn-Form', elements: ['frost'],
    base: S(56, 40, 48, 44, 38), catchRate: 160, xpYield: 54, evolve: { to: 'wollwucht_skjorn', level: 18 }, origin: 'skjorn', temperament: 'ruhig', scale: 1.05,
    learnset: [[1, 'rempler'], [4, 'einigeln'], [8, 'eissplitter'], [13, 'rast'], [18, 'frosthauch'], [26, 'wuchtschlag']],
    desc: 'In Skjorns Kälte wurde seine Wolle zu Raureif. Es fühlt sich an wie frischer Schnee.',
  },
  {
    id: 'wollwucht_skjorn', name: 'Wollwucht', art: 'wollwucht_skjorn', formOf: 'wollwucht', formName: 'Skjorn-Form', elements: ['frost', 'wild'],
    base: S(92, 74, 84, 62, 52), catchRate: 70, xpYield: 146, origin: 'skjorn', temperament: 'ruhig', scale: 1.85,
    learnset: [[1, 'rempler'], [4, 'einigeln'], [8, 'eissplitter'], [13, 'rast'], [18, 'frosthauch'], [26, 'wuchtschlag'], [32, 'lawine']],
    desc: 'Eiszapfen hängen in seinem Fell und klirren bei jedem Schritt wie Glocken.',
  },
  {
    id: 'kieselkroete_glut', name: 'Kieselkröte', art: 'kieselkroete_glut', formOf: 'kieselkroete', formName: 'Brennmark-Form', elements: ['glut', 'erde'],
    base: S(54, 58, 64, 40, 24), catchRate: 150, xpYield: 60, evolve: { to: 'geroellpanzer_glut', level: 22 }, origin: 'brennmark', temperament: 'ruhig', scale: 1.0,
    learnset: [[1, 'rempler'], [5, 'funkenflug'], [9, 'einigeln'], [14, 'kieselwurf'], [19, 'flammenstoss'], [27, 'felsstachel'], [33, 'glutwalze']],
    desc: 'Statt Kieseln trägt diese Form glühende Schlacke. Sie badet in heißen Quellen.',
  },
  {
    id: 'geroellpanzer_glut', name: 'Geröllpanzer', art: 'geroellpanzer_glut', formOf: 'geroellpanzer', formName: 'Brennmark-Form', elements: ['glut', 'erde'],
    base: S(90, 88, 112, 60, 30), catchRate: 55, xpYield: 156, origin: 'brennmark', temperament: 'ruhig', scale: 1.9,
    learnset: [[1, 'rempler'], [5, 'funkenflug'], [9, 'einigeln'], [14, 'kieselwurf'], [19, 'flammenstoss'], [27, 'felsstachel'], [33, 'glutwalze']],
    desc: 'Ein wandelnder Vulkan im Kleinen. Aus seiner Panzerspitze steigt stets ein Rauchfaden.',
  },

  // ── Legendär ──
  {
    id: 'aethyr', name: 'Aethyr', elements: ['licht', 'schatten'], base: S(106, 96, 96, 122, 100), catchRate: 22, xpYield: 300,
    origin: 'riss', temperament: 'ruhig', scale: 2.6, floats: true, legendary: true,
    learnset: [[1, 'lichtpfeil'], [1, 'schattenkralle'], [1, 'furchtblick'], [30, 'nachtpuls'], [34, 'strahlenlanze'], [38, 'morgenglanz'], [40, 'rissbrandung']],
    desc: 'Der Wächter der Risse. Halb Tag, halb Nacht – er hält die Welten auseinander und doch verbunden.',
  },
];

/** Anzahl handgezeichneter Arten (Rest wird generiert). */
export const HANDMADE_COUNT = list.length;
const generated = generateSpecies(new Set(list.map((s) => s.name)));
list.push(...generated.list);
const cc0 = cc0Species();
list.push(...cc0.list);
/** Zusätzliche Lebensräume der generierten und CC0-Arten je Zone. */
export const GEN_SPAWNS: Record<number, [string, number][]> = generated.spawns;
for (const [zone, entries] of Object.entries(cc0.spawns)) (GEN_SPAWNS[Number(zone)] ??= []).push(...entries);

export const SPECIES: Record<string, SpeciesDef> = Object.fromEntries(list.map((s) => [s.id, s]));
export const SPECIES_LIST = list;

/** Nummer im Bestiarium (Reihenfolge der Liste). */
export function dexNo(id: string): number {
  return list.findIndex((s) => s.id === id) + 1;
}

export function artId(id: string): string {
  return SPECIES[id]?.art ?? id;
}
