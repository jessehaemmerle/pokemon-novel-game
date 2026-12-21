// Zusätzliche Runlinge mit Sprites aus einem CC0-Paket (siehe public/sprites/cc0/LICENSE.md).
// Fehlt eine PNG-Datei, zeichnet der Generator ersatzweise ein eigenes Sprite.
import { mulberry32 } from '../core/rng';
import { GEN_SPECS, type Plan } from '../gfx/creaturegen';
import type { Element, RegionId } from './elements';
import { EL_MOVES, makeStats } from './gen';
import type { SpeciesDef, Temperament } from './species';

type Row = [file: string, name: string, elements: Element[], zone: number, tier: number, temper: Temperament, floats: boolean, evolve: string, plan: Plan];

const ROWS: Row[] = [
  ['adder', 'Wegnatter', ['wild'], 2, 1, 'scheu', false, 'cc_black_mamba:24', 'quad'],
  ['anaconda', 'Sumpfwürger', ['flut', 'wild'], 6, 2, 'aggressiv', false, '', 'quad'],
  ['ball_python', 'Knäuelpython', ['wild'], 3, 1, 'ruhig', false, '', 'quad'],
  ['basilisk', 'Steinblick', ['erde', 'schatten'], 5, 3, 'aggressiv', false, '', 'quad'],
  ['bat', 'Dämmerflatter', ['sturm', 'schatten'], 3, 1, 'scheu', true, '', 'quad'],
  ['black_bear', 'Schwarzpelz', ['wild'], 3, 2, 'aggressiv', false, '', 'quad'],
  ['black_mamba', 'Nachtmamba', ['schatten'], 5, 2, 'aggressiv', false, '', 'quad'],
  ['blink_frog', 'Blinzfrosch', ['licht', 'flut'], 6, 1, 'neugierig', false, '', 'quad'],
  ['boulder_beetle', 'Rollkäfer', ['erde'], 5, 2, 'ruhig', false, '', 'quad'],
  ['butterfly', 'Farbfalter', ['sturm', 'flora'], 2, 1, 'scheu', true, '', 'quad'],
  ['catoblepas', 'Dunsthauer', ['schatten', 'erde'], 5, 3, 'ruhig', false, '', 'quad'],
  ['caustic_shrike', 'Beizschrei', ['sturm', 'schatten'], 7, 3, 'aggressiv', true, '', 'quad'],
  ['death_yak', 'Grabyak', ['schatten', 'wild'], 7, 3, 'aggressiv', false, '', 'quad'],
  ['elephant', 'Graurüssel', ['erde', 'wild'], 5, 2, 'ruhig', false, 'cc_elephant_dire:32', 'quad'],
  ['elephant_dire', 'Urrüssel', ['erde', 'wild'], 5, 3, 'aggressiv', false, '', 'quad'],
  ['emperor_scorpion', 'Kaiserstachel', ['erde', 'schatten'], 5, 3, 'aggressiv', false, '', 'quad'],
  ['fire_bat', 'Glutflatter', ['glut', 'sturm'], 5, 2, 'aggressiv', true, '', 'quad'],
  ['fire_crab', 'Brennschere', ['glut', 'flut'], 5, 2, 'aggressiv', false, '', 'quad'],
  ['ghost_moth', 'Geistermotte', ['schatten', 'sturm'], 8, 3, 'scheu', true, '', 'quad'],
  ['giant_cockroach', 'Panzerschabe', ['erde'], 3, 1, 'scheu', false, '', 'quad'],
  ['giant_frog', 'Quakriese', ['flut'], 6, 1, 'ruhig', false, '', 'quad'],
  ['giant_leech', 'Sumpfegel', ['flut', 'schatten'], 6, 1, 'aggressiv', false, '', 'quad'],
  ['giant_newt', 'Lehmmolch', ['flut', 'erde'], 2, 1, 'ruhig', false, '', 'quad'],
  ['hell_hog', 'Schwefelkeiler', ['glut'], 5, 2, 'aggressiv', false, '', 'quad'],
  ['hell_hound', 'Aschenhund', ['glut', 'schatten'], 5, 3, 'aggressiv', false, '', 'quad'],
  ['hog', 'Suhlschwein', ['wild'], 2, 1, 'ruhig', false, '', 'quad'],
  ['holy_swine', 'Segenseber', ['licht'], 8, 2, 'ruhig', false, '', 'quad'],
  ['hound', 'Fährtenhund', ['wild'], 2, 1, 'neugierig', false, '', 'quad'],
  ['ice_beast', 'Frostungetüm', ['frost'], 7, 2, 'aggressiv', false, '', 'quad'],
  ['iguana', 'Sonnenleguan', ['erde', 'licht'], 5, 1, 'ruhig', false, '', 'quad'],
  ['jackal', 'Dünenschakal', ['wild', 'erde'], 5, 1, 'aggressiv', false, '', 'quad'],
  ['jumping_spider', 'Hüpfspinne', ['wild'], 3, 1, 'neugierig', false, '', 'quad'],
  ['killer_bee', 'Stachelbiene', ['sturm', 'flora'], 2, 1, 'aggressiv', true, '', 'quad'],
  ['mana_viper', 'Manaviper', ['licht', 'schatten'], 8, 2, 'aggressiv', false, '', 'quad'],
  ['moth_of_wrath', 'Zornmotte', ['glut', 'sturm'], 5, 2, 'aggressiv', true, '', 'quad'],
  ['orb_spider', 'Kugelweberin', ['funke', 'schatten'], 3, 2, 'ruhig', false, '', 'quad'],
  ['polar_bear', 'Schollenbär', ['frost'], 7, 3, 'aggressiv', false, '', 'quad'],
  ['queen_ant', 'Ameisenfürstin', ['erde'], 3, 3, 'ruhig', false, '', 'quad'],
  ['queen_bee', 'Schwarmmutter', ['sturm', 'flora'], 2, 2, 'ruhig', true, '', 'quad'],
  ['quokka', 'Grinsbeutler', ['wild'], 2, 1, 'neugierig', false, '', 'quad'],
  ['raiju', 'Blitzbestie', ['funke'], 7, 3, 'aggressiv', false, '', 'quad'],
  ['red_wasp', 'Rotwespe', ['glut', 'sturm'], 5, 2, 'aggressiv', true, '', 'quad'],
  ['redback', 'Rotrücken', ['schatten'], 3, 2, 'aggressiv', false, '', 'quad'],
  ['scorpion', 'Sandstachel', ['erde'], 5, 1, 'aggressiv', false, '', 'quad'],
  ['sea_snake', 'Seeschlange', ['flut'], 6, 2, 'ruhig', false, '', 'quad'],
  ['shock_serpent', 'Zitterschlange', ['funke'], 6, 2, 'aggressiv', false, '', 'quad'],
  ['snapping_turtle', 'Schnappschild', ['flut', 'erde'], 6, 1, 'ruhig', false, 'cc_alligator_snapping_turtle:24', 'quad'],
  ['alligator_snapping_turtle', 'Reißschild', ['flut', 'erde'], 6, 3, 'aggressiv', false, '', 'quad'],
  ['soldier_ant', 'Wachameise', ['erde'], 3, 2, 'aggressiv', false, 'cc_queen_ant:30', 'quad'],
  ['worker_ant', 'Trägerameise', ['erde'], 3, 1, 'ruhig', false, 'cc_soldier_ant:16', 'quad'],
  ['spider', 'Webspinne', ['wild'], 3, 1, 'scheu', false, 'cc_wolf_spider:18', 'quad'],
  ['wolf_spider', 'Wolfsspinne', ['wild', 'schatten'], 3, 2, 'aggressiv', false, '', 'quad'],
  ['tarantella', 'Taumelspinne', ['schatten', 'licht'], 8, 2, 'neugierig', false, '', 'quad'],
  ['trapdoor_spider', 'Falltürspinne', ['erde'], 3, 2, 'aggressiv', false, '', 'quad'],
  ['spiny_frog', 'Stachelfrosch', ['flut', 'flora'], 6, 2, 'ruhig', false, '', 'quad'],
  ['vampire_mosquito', 'Blutmücke', ['schatten', 'sturm'], 6, 2, 'aggressiv', true, '', 'quad'],
  ['water_moccasin', 'Uferotter', ['flut'], 6, 1, 'aggressiv', false, '', 'quad'],
  ['wolf', 'Grauwolf', ['wild'], 3, 2, 'aggressiv', false, '', 'quad'],
  ['worm', 'Erdwurm', ['erde'], 2, 1, 'ruhig', false, '', 'quad'],
  ['yak', 'Zottelyak', ['wild'], 7, 2, 'ruhig', false, '', 'quad'],
  ['yellow_wasp', 'Gelbwespe', ['sturm'], 2, 1, 'aggressiv', true, 'cc_red_wasp:22', 'quad'],
  ['air_elemental', 'Luftgeist', ['sturm'], 7, 3, 'ruhig', true, '', 'golem'],
  ['earth_elemental', 'Erdgeist', ['erde'], 5, 3, 'ruhig', false, '', 'golem'],
  ['fire_elemental', 'Feuergeist', ['glut'], 5, 3, 'aggressiv', true, '', 'golem'],
  ['water_elemental', 'Wassergeist', ['flut'], 6, 3, 'ruhig', false, '', 'golem'],
  ['iron_elemental', 'Eisengeist', ['erde', 'funke'], 5, 3, 'ruhig', false, '', 'golem'],
  ['ball_lightning', 'Kugelblitz', ['funke'], 7, 2, 'aggressiv', true, '', 'golem'],
  ['crystal_guardian', 'Kristallwächter', ['licht', 'erde'], 8, 3, 'ruhig', false, '', 'golem'],
  ['electric_golem', 'Stromgolem', ['funke'], 7, 3, 'aggressiv', true, '', 'golem'],
  ['iron_golem', 'Eisengolem', ['erde'], 5, 3, 'ruhig', false, '', 'golem'],
  ['insubstantial_wisp', 'Flimmerwisch', ['licht'], 8, 1, 'scheu', true, '', 'golem'],
  ['fire_vortex1', 'Glutwirbel', ['glut', 'sturm'], 5, 2, 'aggressiv', true, '', 'golem'],
  ['twister1', 'Windhose', ['sturm'], 7, 2, 'aggressiv', true, '', 'golem'],
  ['maelstrom1', 'Strudelgeist', ['flut', 'sturm'], 6, 2, 'aggressiv', true, '', 'golem'],
  ['spatial_vortex1', 'Risswirbel', ['schatten'], 8, 2, 'aggressiv', true, '', 'golem'],
  ['orb_of_fire', 'Sonnenkugel', ['glut', 'licht'], 8, 3, 'aggressiv', true, '', 'golem'],
  ['wyvern', 'Felswyvern', ['sturm', 'erde'], 5, 2, 'aggressiv', true, '', 'winged'],
  ['swamp_dragon', 'Sumpfdrache', ['flut', 'flora'], 6, 3, 'aggressiv', false, '', 'winged'],
  ['ice_dragon', 'Eisdrache', ['frost'], 7, 3, 'aggressiv', false, '', 'winged'],
  ['storm_dragon', 'Sturmdrache', ['sturm', 'funke'], 7, 3, 'aggressiv', true, '', 'winged'],
  ['shadow_dragon', 'Schattendrache', ['schatten'], 8, 3, 'aggressiv', false, '', 'winged'],
  ['golden_dragon', 'Golddrache', ['licht', 'glut'], 8, 3, 'aggressiv', false, '', 'winged'],
  ['quicksilver_dragon', 'Quecksilberdrache', ['licht', 'funke'], 8, 3, 'scheu', true, '', 'winged'],
  ['hydra3', 'Dreihaupt', ['flut', 'wild'], 6, 3, 'aggressiv', false, '', 'winged'],
  ['wandering_mushroom', 'Wanderpilz', ['flora'], 3, 1, 'ruhig', false, 'cc_deathcap:22', 'plant'],
  ['deathcap', 'Totenkappe', ['flora', 'schatten'], 3, 2, 'ruhig', false, '', 'plant'],
  ['treant', 'Baumhirte', ['flora', 'erde'], 3, 3, 'ruhig', false, '', 'plant'],
  ['thorn_hunter', 'Dornjäger', ['flora'], 3, 2, 'aggressiv', false, '', 'plant'],
  ['briar_patch', 'Dornenhecke', ['flora'], 2, 1, 'ruhig', false, '', 'plant'],
  ['electric_eel', 'Zitteraal', ['flut', 'funke'], 6, 2, 'aggressiv', true, '', 'fish'],
  ['shark', 'Riffhai', ['flut'], 6, 3, 'aggressiv', true, '', 'fish'],
  ['lava_snake', 'Lavaschlange', ['glut'], 5, 2, 'aggressiv', false, '', 'fish'],
  ['swamp_worm', 'Sumpfwurm', ['flut', 'erde'], 6, 1, 'ruhig', false, '', 'fish'],
  ['jelly', 'Glibber', ['flut'], 6, 2, 'ruhig', false, 'cc_azure_jelly:30', 'blob'],
  ['ooze', 'Schleimling', ['wild'], 3, 1, 'ruhig', false, 'cc_jelly:18', 'blob'],
  ['azure_jelly', 'Azurglibber', ['frost', 'flut'], 7, 3, 'ruhig', false, '', 'blob'],
  ['giant_eyeball', 'Starrauge', ['schatten'], 8, 2, 'ruhig', true, '', 'spirit'],
  ['shining_eye', 'Glanzauge', ['licht'], 8, 2, 'ruhig', true, '', 'spirit'],
  ['golden_eye', 'Goldauge', ['licht', 'funke'], 8, 1, 'scheu', true, '', 'spirit'],
  ['griffon', 'Felsgreif', ['sturm', 'wild'], 7, 3, 'aggressiv', false, '', 'quad'],
  ['hippogriff', 'Wiesengreif', ['sturm', 'wild'], 2, 2, 'scheu', false, '', 'quad'],
  ['manticore', 'Stachelschweif', ['wild', 'schatten'], 5, 3, 'aggressiv', false, '', 'quad'],
  ['guardian_serpent', 'Wächterschlange', ['licht', 'flora'], 8, 3, 'ruhig', false, '', 'quad'],
];

const ORIGIN: Record<Element, RegionId> = { wild: 'valmora', flora: 'valmora', glut: 'brennmark', flut: 'mirako', funke: 'mirako', erde: 'azhar', frost: 'skjorn', sturm: 'skjorn', schatten: 'riss', licht: 'azhar' };
const NOTE: Record<Element, string> = {
  wild: 'Es ist zäh und genügsam.', flora: 'Es lebt im Einklang mit Wald und Wiese.', glut: 'Seine Nähe lässt die Luft flimmern.', flut: 'Es ist nie weit vom Wasser entfernt.',
  funke: 'Vor Gewittern wird es unruhig.', erde: 'Es gräbt sich gern in warmen Boden.', frost: 'Kälte macht ihm nichts aus.', sturm: 'Es reist mit dem Wind.',
  schatten: 'Am liebsten zeigt es sich in der Dämmerung.', licht: 'Es schimmert sanft im Dunkeln.',
};

export function cc0Species(): { list: SpeciesDef[]; spawns: Record<number, [string, number][]> } {
  const list: SpeciesDef[] = [];
  const spawns: Record<number, [string, number][]> = {};
  ROWS.forEach(([file, name, elements, zone, tier, temperament, floats, evo, plan], i) => {
    const r = mulberry32(424242 + i * 131);
    const id = 'cc_' + file;
    const el = elements[0];
    const m1 = EL_MOVES[el];
    const m2 = EL_MOVES[elements[1] ?? 'wild'];
    const ls: [number, string][] = [[1, el === 'wild' ? 'rempler' : m1[0]], [1, 'kratzhieb'], [6, m2[0]], [11, m1[3]], [16, m1[1]], [23, m2[1]], [30, m1[2]], [38, m2[2]]];
    const uniq: [number, string][] = [];
    for (const e of ls) if (!uniq.some((u) => u[1] === e[1])) uniq.push(e);
    const [to, lvl] = evo ? evo.split(':') : ['', ''];
    list.push({
      id,
      art: id,
      name,
      elements,
      base: makeStats(r, tier === 1 ? 285 + Math.floor(r() * 30) : tier === 2 ? 395 + Math.floor(r() * 40) : 480 + Math.floor(r() * 45)),
      catchRate: tier === 1 ? 170 : tier === 2 ? 95 : 45,
      xpYield: tier === 1 ? 54 : tier === 2 ? 118 : 172,
      evolve: to ? { to, level: Number(lvl) } : undefined,
      learnset: uniq,
      origin: ORIGIN[el],
      temperament,
      scale: tier === 1 ? 1.05 : tier === 2 ? 1.55 : 1.95,
      floats,
      desc: `${name} wurde nach den ersten Rissen in Valmora gesichtet. ${NOTE[el]}`,
    });
    GEN_SPECS[id] = { seed: 9000 + i, plan, stage: tier - 1, element: el, element2: elements[1] };
    (spawns[zone] ??= []).push([id, tier === 1 ? 5 : tier === 2 ? 3 : 1.2]);
  });
  return { list, spawns };
}
