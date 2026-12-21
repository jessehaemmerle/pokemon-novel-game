// Erzeugt deterministisch hunderte zusätzliche Runling-Arten (Linien mit 1–3 Stufen):
// Bauplan, Element, Herkunft, Namen, Werte, Attacken und Lebensraum.
import { mulberry32 } from '../core/rng';
import { GEN_SPECS, type Plan } from '../gfx/creaturegen';
import type { Element, RegionId } from './elements';
import type { SpeciesDef, Stats, Temperament } from './species';

const ELS: Element[] = ['wild', 'flora', 'glut', 'flut', 'funke', 'erde', 'frost', 'sturm', 'schatten', 'licht'];

// Zonen-IDs (siehe world.ts): 2 Wiesen, 3 Moos, 5 Glut, 6 See, 7 Frost, 8 Sternwarte
const HABITAT: Record<Element, number[]> = {
  wild: [2, 2, 3, 6],
  flora: [2, 3, 3, 6],
  glut: [5, 5, 3],
  flut: [6, 6, 7, 2],
  funke: [2, 3, 5, 7],
  erde: [3, 5, 5, 7],
  frost: [7, 7, 8, 6],
  sturm: [2, 6, 7, 5],
  schatten: [3, 5, 7, 8],
  licht: [2, 6, 8, 5],
};
const ZONE_MIN: Record<number, number> = { 2: 2, 3: 6, 6: 10, 5: 15, 7: 20, 8: 24 };

const PLAN_WEIGHT: Record<Element, Partial<Record<Plan, number>>> = {
  wild: { quad: 4, biped: 3, blob: 2, bird: 1, shell: 1, bug: 1 },
  flora: { plant: 4, bug: 3, quad: 2, blob: 2, biped: 1, serpent: 1 },
  glut: { quad: 3, biped: 2, serpent: 2, golem: 2, shell: 1, winged: 2, blob: 1 },
  flut: { fish: 4, serpent: 2, shell: 3, blob: 2, biped: 1, quad: 1 },
  funke: { bug: 2, biped: 2, quad: 2, bird: 2, spirit: 2, blob: 1 },
  erde: { golem: 4, shell: 3, quad: 2, serpent: 2, bug: 1, blob: 1 },
  frost: { quad: 3, biped: 2, bird: 2, spirit: 2, golem: 2, fish: 1 },
  sturm: { bird: 4, winged: 3, spirit: 2, blob: 1, quad: 1 },
  schatten: { spirit: 4, winged: 3, serpent: 2, quad: 1, bug: 1, biped: 1 },
  licht: { spirit: 3, bird: 2, quad: 2, plant: 2, fish: 1, biped: 2, winged: 1 },
};

const PREFIX: Record<Element, string[]> = {
  wild: ['Stroh', 'Borst', 'Flaus', 'Zottel', 'Streif', 'Sprenkel', 'Hasel', 'Stoppel', 'Raun', 'Wisch', 'Tapp', 'Krumm', 'Filz', 'Scheck', 'Dachs', 'Kiek', 'Mumm', 'Ruppel'],
  flora: ['Moos', 'Farn', 'Dorn', 'Blüt', 'Klee', 'Rank', 'Knosp', 'Halm', 'Laub', 'Sprieß', 'Minz', 'Heide', 'Pilz', 'Borke', 'Ried', 'Samt', 'Nessel', 'Efeu'],
  glut: ['Glim', 'Asch', 'Loh', 'Schwel', 'Zunder', 'Ruß', 'Magm', 'Brenn', 'Fackel', 'Sinter', 'Glos', 'Koks', 'Schlack', 'Lodr', 'Esse', 'Fumar', 'Seng', 'Qualm'],
  flut: ['Gischt', 'Quell', 'Tau', 'Riff', 'Tümpel', 'Strudel', 'Woge', 'Perl', 'Schlick', 'Tang', 'Furt', 'Bach', 'Niesel', 'Gezeit', 'Laich', 'Tröpf', 'Sog', 'Priel'],
  funke: ['Zisch', 'Knister', 'Volt', 'Blitz', 'Zuck', 'Funk', 'Surr', 'Spul', 'Knall', 'Flirr', 'Britz', 'Ampel', 'Zapp', 'Summ', 'Glüh', 'Dyn', 'Kribbel', 'Strahl'],
  erde: ['Lehm', 'Schotter', 'Kies', 'Ton', 'Grus', 'Erz', 'Quarz', 'Gneis', 'Kluft', 'Schiefer', 'Mergel', 'Brocken', 'Sand', 'Löss', 'Tuff', 'Basalt', 'Krume', 'Stollen'],
  frost: ['Firn', 'Reif', 'Flock', 'Harsch', 'Gletsch', 'Schnee', 'Eis', 'Frost', 'Klirr', 'Zapf', 'Rauh', 'Bibber', 'Grieß', 'Polar', 'Kristall', 'Wächt', 'Schlot', 'Graupel'],
  sturm: ['Böen', 'Wirbel', 'Brise', 'Föhn', 'Zephyr', 'Wolk', 'Sturm', 'Luft', 'Schwall', 'Sause', 'Fauch', 'Wehe', 'Dunst', 'Nebel', 'Hauch', 'Zirr', 'Orkan', 'Flatter'],
  schatten: ['Dämmer', 'Nacht', 'Gruft', 'Schemen', 'Dunkel', 'Mohr', 'Raben', 'Trug', 'Spuk', 'Düster', 'Flüster', 'Neumond', 'Grusel', 'Schwarz', 'Alb', 'Rauch', 'Tiefen', 'Zwie'],
  licht: ['Schimmer', 'Glanz', 'Sonn', 'Strahl', 'Aur', 'Morgen', 'Funkel', 'Lumen', 'Hell', 'Gleiß', 'Opal', 'Prism', 'Halo', 'Sternen', 'Gold', 'Lichter', 'Kerzen', 'Mittags'],
};

// Wortstämme je Bauplan: [Jungform], [Mittelform], [Endform]
const ROOTS: Record<Plan, [string[], string[], string[]]> = {
  quad: [['welp', 'kitz', 'pfötchen', 'frischling', 'lamm', 'fohlen'], ['luchs', 'bock', 'keiler', 'dachs', 'marder', 'hirsch', 'wolf'], ['löwe', 'hüter', 'koloss', 'fürst', 'hauer', 'reißer']],
  biped: [['wicht', 'knirps', 'zwerg', 'bengel', 'hüpfer', 'stöpsel'], ['kobold', 'läufer', 'ringer', 'tänzer', 'boxer', 'gaukler'], ['recke', 'meister', 'hüne', 'kämpe', 'ritter', 'wächter']],
  blob: [['klecks', 'tupf', 'knödel', 'bällchen', 'klops', 'tropf'], ['kugel', 'ballen', 'klumpen', 'batzen', 'knäuel', 'wanst'], ['wucht', 'brocken', 'berg', 'wal', 'riese', 'schwall']],
  serpent: [['würmchen', 'aal', 'schlängel', 'ringel', 'made', 'egel'], ['natter', 'schlange', 'otter', 'molch', 'viper', 'winder'], ['drache', 'wurm', 'lindwurm', 'würger', 'schlinger', 'leviathan']],
  bird: [['küken', 'piep', 'spatz', 'fink', 'meise', 'zeisig'], ['kauz', 'häher', 'reiher', 'falke', 'rabe', 'kranich'], ['adler', 'greif', 'schwinge', 'phönix', 'geier', 'kondor']],
  fish: [['quappe', 'elritze', 'guppy', 'stint', 'grundel', 'flösschen'], ['barsch', 'hecht', 'rochen', 'karpfen', 'wels', 'zander'], ['hai', 'orka', 'stör', 'marlin', 'schwertfisch', 'tiefseher']],
  bug: [['larve', 'käferchen', 'milbe', 'floh', 'raupe', 'grille'], ['käfer', 'schrecke', 'wanze', 'hornisse', 'zikade', 'spinner'], ['skarabäus', 'mantis', 'panzerkäfer', 'königin', 'stecher', 'zange']],
  spirit: [['irrlicht', 'wisp', 'hauch', 'flämmchen', 'schemchen', 'geistlein'], ['geist', 'spuk', 'phantom', 'schemen', 'wiedergänger', 'nebler'], ['dschinn', 'erscheinung', 'gebieter', 'orakel', 'seher', 'wesenheit']],
  plant: [['keim', 'spross', 'knolle', 'setzling', 'samen', 'trieb'], ['strauch', 'staude', 'rübe', 'distel', 'ranke', 'busch'], ['baum', 'eiche', 'blüte', 'krone', 'hain', 'wurzelalter']],
  golem: [['klotz', 'kloben', 'stumpen', 'brösel', 'klötzchen', 'pflock'], ['golem', 'wuchter', 'hauer', 'stemmer', 'block', 'ramme'], ['titan', 'bollwerk', 'gigant', 'festung', 'monolith', 'turm']],
  shell: [['muschel', 'schneck', 'krebschen', 'napf', 'assel', 'kröte'], ['krabbe', 'kröt', 'panzer', 'hummer', 'schildling', 'languste'], ['schildkröte', 'festkrebs', 'schalenfürst', 'bastion', 'trutzpanzer', 'wall']],
  winged: [['flatterling', 'flügelchen', 'fledel', 'gleiter', 'segler', 'flirr'], ['fledermaus', 'drachling', 'schwärmer', 'flügler', 'jäger', 'späher'], ['wyvern', 'schwingenfürst', 'himmelsdrache', 'sturzflieger', 'nachtschwinge', 'gebieter']],
};

const ORIGIN: Record<Element, RegionId[]> = {
  wild: ['valmora', 'valmora', 'valmora', 'azhar'],
  flora: ['valmora', 'valmora', 'mirako', 'valmora'],
  glut: ['brennmark', 'brennmark', 'valmora', 'azhar'],
  flut: ['valmora', 'mirako', 'mirako', 'skjorn'],
  funke: ['mirako', 'valmora', 'skjorn', 'mirako'],
  erde: ['valmora', 'azhar', 'azhar', 'brennmark'],
  frost: ['skjorn', 'skjorn', 'skjorn', 'valmora'],
  sturm: ['valmora', 'skjorn', 'mirako', 'azhar'],
  schatten: ['riss', 'riss', 'valmora', 'brennmark'],
  licht: ['azhar', 'riss', 'valmora', 'mirako'],
};

// Attacken je Element, nach Stärke geordnet: [schwach, mittel, stark, Status]
export const EL_MOVES: Record<Element, [string, string, string, string]> = {
  wild: ['rempler', 'kratzhieb', 'wuchtschlag', 'bruellen'],
  flora: ['blattschnitt', 'rankenhieb', 'wurzelgriff', 'schlafspore'],
  glut: ['funkenflug', 'flammenstoss', 'glutwalze', 'aschewolke'],
  flut: ['blubberstrahl', 'wogenschlag', 'sturzflut', 'quellsegen'],
  funke: ['zapper', 'blitzschlag', 'donnerhorn', 'laehmfunke'],
  erde: ['kieselwurf', 'felsstachel', 'erdstoss', 'sandschleier'],
  frost: ['eissplitter', 'frosthauch', 'lawine', 'einigeln'],
  sturm: ['windstoss', 'luftklinge', 'wirbelsturm', 'eilschritt'],
  schatten: ['schattenkralle', 'nachtpuls', 'nachtpuls', 'furchtblick'],
  licht: ['lichtpfeil', 'strahlenlanze', 'strahlenlanze', 'morgenglanz'],
};

const PLAN_TEXT: Record<Plan, string[]> = {
  quad: ['streift in kleinen Rudeln umher', 'markiert sein Revier mit Kratzspuren', 'folgt seinem Hüter auf Schritt und Tritt'],
  biped: ['übt jeden Morgen dieselben Bewegungen', 'ahmt gern Menschen nach', 'ist neugierig und kaum zu bändigen'],
  blob: ['rollt lieber, als zu laufen', 'schläft den halben Tag', 'federt wie ein Ball, wenn es sich freut'],
  serpent: ['gleitet lautlos durchs Unterholz', 'rollt sich zum Schlafen zu einem Knoten', 'häutet sich bei jedem Neumond'],
  bird: ['baut Nester an den unmöglichsten Orten', 'singt bei Wetterumschwung', 'kreist stundenlang über seinem Revier'],
  fish: ['schwebt dicht über dem Boden wie im Wasser', 'zieht in Schwärmen durch den Morgennebel', 'folgt Regenwolken'],
  bug: ['sammelt alles, was glänzt', 'zirpt in lauen Nächten', 'gräbt verzweigte Gänge'],
  spirit: ['erscheint nur, wenn niemand hinsieht', 'folgt Wanderern ein Stück des Weges', 'verändert die Farbe mit seiner Laune'],
  plant: ['wendet sich stets dem Licht zu', 'wurzelt nachts an Ort und Stelle', 'duftet, wenn es zufrieden ist'],
  golem: ['steht tagelang reglos da', 'räumt Wege frei, ohne gebeten zu werden', 'ist langsam, aber unaufhaltsam'],
  shell: ['zieht sich bei Gefahr ganz in seinen Panzer zurück', 'poliert seinen Panzer mit Sand', 'trägt Moos und Kiesel mit sich herum'],
  winged: ['hängt kopfüber, wenn es schläft', 'jagt in der Dämmerung', 'liebt Aufwinde und Gewitterluft'],
};
const EL_TEXT: Record<Element, string[]> = {
  wild: ['Es frisst so gut wie alles.', 'Sein Fell wechselt mit den Jahreszeiten.'],
  flora: ['Wo es rastet, sprießt frisches Grün.', 'Es lebt fast nur von Sonnenlicht und Tau.'],
  glut: ['Seine Körperwärme schmilzt Schnee im Umkreis.', 'Regen lässt es dampfen und fauchen.'],
  flut: ['Es findet Wasser selbst unter trockenem Fels.', 'Nach Regen ist es doppelt so munter.'],
  funke: ['Bei Gewitter stellt sich sein Fell auf.', 'Berührt man es, knistert es leise.'],
  erde: ['Es kennt jede Höhle der Gegend.', 'Mit dem Alter wird seine Haut zu Stein.'],
  frost: ['Sein Atem lässt Pfützen gefrieren.', 'In warmen Nächten vergräbt es sich im Schatten.'],
  sturm: ['Es spürt Wetterwechsel Tage im Voraus.', 'Ohne Wind wird es unruhig.'],
  schatten: ['Bei Tag hält es sich in Schatten verborgen.', 'Niemand weiß, wovon es sich ernährt.'],
  licht: ['Im Dunkeln leuchtet es sanft.', 'Es vertreibt Nebel und schlechte Träume.'],
};

function pickW<T extends string>(r: () => number, w: Partial<Record<T, number>>): T {
  const keys = Object.keys(w) as T[];
  let total = 0;
  for (const k of keys) total += w[k] ?? 0;
  let x = r() * total;
  for (const k of keys) {
    x -= w[k] ?? 0;
    if (x <= 0) return k;
  }
  return keys[keys.length - 1];
}
const pick = <T>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)];

export function makeStats(r: () => number, total: number): Stats {
  const w = [0.7 + r(), 0.6 + r(), 0.6 + r(), 0.6 + r(), 0.5 + r()];
  const sum = w.reduce((a, b) => a + b, 0);
  const v = w.map((x) => Math.max(28, Math.round((x / sum) * total)));
  return { hp: v[0], atk: v[1], def: v[2], mys: v[3], spd: v[4] };
}

export const GEN_COUNT_TARGET = 480;

/** Baut die generierten Arten. `taken` = bereits vergebene Namen (handgezeichnete Arten). */
export function generateSpecies(taken: Set<string>): { list: SpeciesDef[]; spawns: Record<number, [string, number][]> } {
  const list: SpeciesDef[] = [];
  const spawns: Record<number, [string, number][]> = { 2: [], 3: [], 5: [], 6: [], 7: [], 8: [] };
  const names = new Set(taken);
  let line = 0;
  while (list.length < GEN_COUNT_TARGET) {
    const r = mulberry32(90001 + line * 7717);
    const el = ELS[line % ELS.length];
    const el2Roll = r();
    const plan = pickW<Plan>(r, PLAN_WEIGHT[el]);
    const sizeRoll = r();
    const stages = sizeRoll < 0.42 ? 3 : sizeRoll < 0.86 ? 2 : 1;
    const zone = pick(r, HABITAT[el]);
    const origin = pick(r, ORIGIN[el]);
    let el2: Element | undefined;
    if (el2Roll < 0.34) {
      el2 = pick(r, ELS);
      if (el2 === el) el2 = undefined;
    }
    // Namen: gleicher Vorsatz für die ganze Linie
    let prefix = pick(r, PREFIX[el]);
    const tiers = stages === 3 ? [0, 1, 2] : stages === 2 ? (r() < 0.5 ? [0, 1] : [1, 2]) : [r() < 0.5 ? 1 : 2];
    let lineNames: string[] = [];
    for (let attempt = 0; attempt < 40; attempt++) {
      lineNames = tiers.map((t) => prefix + pick(r, ROOTS[plan][t]));
      if (lineNames.every((n) => !names.has(n)) && new Set(lineNames).size === lineNames.length) break;
      if (attempt > 6) prefix = pick(r, PREFIX[attempt % 2 && el2 ? el2 : el]);
      if (attempt === 39) lineNames = tiers.map((t, i) => `${prefix}${ROOTS[plan][t][(line + i) % 6]}${line}`);
    }
    for (const n of lineNames) names.add(n);
    const zmin = ZONE_MIN[zone];
    const evo1 = Math.min(34, zmin + 9 + Math.floor(r() * 5));
    const evo2 = Math.min(46, evo1 + 12 + Math.floor(r() * 5));
    const temps: Temperament[] = ['scheu', 'ruhig', 'neugierig', 'aggressiv'];
    const baseTemp = pick(r, temps);
    const floats = plan === 'fish' || plan === 'spirit' || (plan === 'winged' && r() < 0.7);
    const moves = EL_MOVES[el];
    const moves2 = el2 ? EL_MOVES[el2] : EL_MOVES.wild;
    const text1 = pick(r, PLAN_TEXT[plan]);
    const text2 = pick(r, EL_TEXT[el]);
    for (let i = 0; i < stages; i++) {
      const tier = tiers[i];
      const id = `g${line}_${i}`;
      const last = i === stages - 1;
      const total = tier === 0 ? 262 + Math.floor(r() * 46) : tier === 1 ? (last && stages < 3 ? 400 : 365) + Math.floor(r() * 50) : 455 + Math.floor(r() * 60);
      // Attacken
      const ls: [number, string][] = [[1, el === 'wild' ? 'rempler' : moves[0]], [1, pick(r, ['rempler', 'kratzhieb', 'einigeln', 'bruellen'])]];
      ls.push([5 + Math.floor(r() * 3), el === 'wild' ? 'kratzhieb' : moves2[0]]);
      ls.push([10 + Math.floor(r() * 4), moves[3]]);
      ls.push([15 + Math.floor(r() * 4), moves[1]]);
      ls.push([22 + Math.floor(r() * 4), moves2[1]]);
      ls.push([29 + Math.floor(r() * 5), moves[2]]);
      if (r() < 0.6) ls.push([37 + Math.floor(r() * 4), pick(r, ['wuchtschlag', 'eilschritt', 'rast', moves2[2]])]);
      const uniq: [number, string][] = [];
      for (const e of ls) if (!uniq.some((u) => u[1] === e[1])) uniq.push(e);
      const sp: SpeciesDef = {
        id,
        name: lineNames[i],
        elements: el2 && (tier > 0 || r() < 0.5) ? [el, el2] : [el],
        base: makeStats(r, total),
        catchRate: tier === 0 ? 150 + Math.floor(r() * 60) : tier === 1 ? 80 + Math.floor(r() * 45) : 38 + Math.floor(r() * 22),
        xpYield: tier === 0 ? 46 + Math.floor(r() * 16) : tier === 1 ? 105 + Math.floor(r() * 35) : 158 + Math.floor(r() * 30),
        evolve: last ? undefined : { to: `g${line}_${i + 1}`, level: i === 0 ? evo1 : evo2 },
        learnset: uniq,
        origin,
        temperament: tier === 2 && r() < 0.5 ? 'aggressiv' : baseTemp,
        scale: tier === 0 ? 0.95 + r() * 0.2 : tier === 1 ? 1.45 + r() * 0.25 : 1.85 + r() * 0.25,
        floats,
        desc: `${lineNames[i]} ${text1}. ${text2}`,
      };
      list.push(sp);
      GEN_SPECS[id] = { seed: 5000 + line, plan, stage: tier, element: el, element2: el2 };
      // Lebensraum: Grundform im Heimatgebiet; höhere Stufen selten in späteren Gebieten
      if (i === 0) spawns[zone].push([id, tier === 0 ? 7 : tier === 1 ? 4 : 1.5]);
      else {
        const later = HABITAT[el].filter((z) => ZONE_MIN[z] >= Math.min(20, (i === 1 ? evo1 : evo2) - 6));
        if (later.length) spawns[pick(r, later)].push([id, i === 1 ? 2 : 0.7]);
      }
    }
    line++;
  }
  return { list, spawns };
}
