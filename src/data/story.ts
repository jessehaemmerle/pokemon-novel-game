// Geschichte von Valmora: Figuren, Dialoge, Haupt- und Nebenquests, Hüterkämpfe, Ereignisse.
import { audio } from '../core/audio';
import { runBattle } from '../battle/scene';
import { game } from '../game/game';
import { makeMon, type Mon } from '../game/monster';
import { addMon, flag, healParty, itemCount, addItem, markSeen, type GameState } from '../game/state';
import { creditsScreen, shopScreen, starterChoice } from '../ui/screens';
import { ui } from '../ui/ui';
import { makeCreatureActor } from '../world/actors';
import { overworld, type Npc } from '../world/overworld';
import { Z } from '../world/world';
import { SPECIES } from './species';

export const SOUTH = Math.PI / 2;
export const NORTH = -Math.PI / 2;
export const EAST = 0;
export const WEST = Math.PI;

export interface TrainerDef {
  id: string;
  team: [string, number][];
  intro: string[];
  lose: string[];
  after: string[];
  reward: number;
  sight?: number;
  music?: string;
}

export interface NpcDef {
  id: string;
  name: string;
  look: string;
  /** Position je nach Spielstand; null = nicht anwesend. */
  pos: (st: GameState) => [number, number] | null;
  face?: number;
  talk?: (npc: Npc) => Promise<void>;
  trainer?: TrainerDef;
  marker?: (st: GameState) => '' | 'quest' | '!' | '?';
}

export interface QuestDef {
  id: string;
  title: string;
  main: boolean;
  steps: { text: (st: GameState) => string; target?: (st: GameState) => [number, number] | null }[];
}

export interface Trigger {
  id: string;
  rect: [number, number, number, number];
  when: (st: GameState) => boolean;
  run: () => Promise<void>;
}

// ───────────────────────── Quests ─────────────────────────

const st = () => game.state;
const F = (name: string) => flag(game.state, name);
const setFlag = (name: string, v: boolean | number | string = true) => {
  game.state.flags[name] = v;
  game.syncGates();
  overworld.refreshNpcs();
};
const num = (name: string) => Number(game.state.flags[name] ?? 0);

export const QUESTS: QuestDef[] = [
  {
    id: 'q1', title: 'Der erste Bund', main: true,
    steps: [
      { text: () => 'Sprich mit Hüterin Maren am Runenbrunnen von Erlenhain.', target: () => [22.5, 77] },
      { text: () => 'Geh nach Osten in die Flüsterwiesen und binde einen wilden Runling: [F] zielen, [Leertaste] halten und loslassen.', target: () => [42, 78] },
      { text: () => 'Kehre zu Hüterin Maren zurück.', target: () => [22.5, 77] },
    ],
  },
  {
    id: 'q2', title: 'Fremde im Moos', main: true,
    steps: [
      { text: () => 'Durchquere die Flüsterwiesen nach Osten bis in den Moosgrund.', target: () => [78, 76] },
      { text: () => 'Folge dem Waldweg nach Norden – der Risskompass schlägt dort aus.', target: () => [92, 63] },
      { text: () => 'Geh weiter nach Talfurt und sprich mit Probenmeisterin Ilva.', target: () => [96.5, 40] },
    ],
  },
  {
    id: 'q3', title: 'Die Probe von Talfurt', main: true,
    steps: [{ text: (s) => `Stelle ein Team aus mindestens drei Runlingen zusammen (${Math.min(3, s.party.length)}/3) und fordere Ilva heraus.`, target: () => [96.5, 40] }],
  },
  {
    id: 'q4', title: 'Glut und Asche', main: true,
    steps: [
      { text: () => 'Zeige der Wache am Westtor von Talfurt dein Hütersiegel und steige zum Glutkamm auf.', target: () => [76, 44] },
      { text: () => 'Finde den Riss am Grat im Norden des Glutkamms.', target: () => [58, 32] },
    ],
  },
  {
    id: 'q5', title: 'Das Auge des Stroms', main: true,
    steps: [
      { text: () => 'Die Barriere ist gefallen. Überquere die Frostkuppe nach Westen zur Sternwarte.', target: () => [27, 14] },
      { text: () => 'Stelle Archon Selvar in der Sternwarte.', target: () => [14.5, 13.5] },
      { text: () => 'Bestehe die Prüfung des Risswächters.', target: () => [14.5, 11] },
    ],
  },
  {
    id: 'sq_herde', title: 'Die verlorene Herde', main: false,
    steps: [
      { text: () => `Finde Hinnerks entlaufene Wuschel in den Flüsterwiesen (${num('herdFound')}/3). Sie tragen ein Glöckchen.`, target: () => (!F('herd0') ? [40.5, 86.5] : !F('herd1') ? [62.5, 66.5] : !F('herd2') ? [66.5, 86.5] : null) },
      { text: () => 'Berichte Bauer Hinnerk in Erlenhain.', target: () => [15.5, 77.5] },
    ],
  },
  {
    id: 'sq_kodex', title: 'Das Bestiarium füllen', main: false,
    steps: [
      { text: (s) => `Binde 6 verschiedene Runlinge (${Math.min(6, s.caught.length)}/6) und berichte Gelehrtem Alrik in Talfurt.`, target: () => [101.5, 42.5] },
      { text: (s) => `Binde 12 verschiedene Runlinge (${Math.min(12, s.caught.length)}/12) und berichte Alrik.`, target: () => [101.5, 42.5] },
    ],
  },
  {
    id: 'sq_paket', title: 'Kräuter für den Einsiedler', main: false,
    steps: [{ text: () => 'Bringe das Kräuterpaket zu Einsiedler Bero – seine Hütte liegt im Süden des Moosgrunds.', target: () => [90.5, 87.5] }],
  },
  {
    id: 'sq_alpha', title: 'Der Schrecken vom Moosgrund', main: false,
    steps: [
      { text: () => 'Besiege oder binde den Alpha-Dornspinner auf der Lichtung im Osten des Moosgrunds.', target: () => [100.5, 80.5] },
      { text: () => 'Berichte Förster Wim am Waldeingang.', target: () => [79.5, 74.5] },
    ],
  },
  {
    id: 'sq_see', title: 'Das Licht im Kristallsee', main: false,
    steps: [{ text: () => 'Binde ein Quellux am Kristallsee und zeige es Fischerin Maike.', target: () => [27.5, 54.5] }],
  },
];

export const QUEST_BY_ID: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

export function questStep(id: string): number | 'done' | undefined {
  return game.state.quests[id];
}
export function questActive(id: string, step?: number): boolean {
  const s = game.state.quests[id];
  return s !== undefined && s !== 'done' && (step === undefined || s === step);
}
function startQuest(id: string): void {
  if (game.state.quests[id] !== undefined) return;
  game.state.quests[id] = 0;
  audio.sfx('item');
  ui.toast(`${QUEST_BY_ID[id].main ? 'Neue Aufgabe' : 'Nebenaufgabe'}: ${QUEST_BY_ID[id].title}`, 3);
}
function setStep(id: string, n: number): void {
  if (game.state.quests[id] === 'done') return;
  game.state.quests[id] = n;
}
function completeQuest(id: string): void {
  game.state.quests[id] = 'done';
  audio.sfx('levelup');
  ui.toast(`Abgeschlossen: ${QUEST_BY_ID[id].title}`, 3);
}

/** Aktuelles Ziel der Hauptgeschichte (für HUD/Minikarte). */
export function mainObjective(s: GameState): { title: string; text: string; target: [number, number] | null } | null {
  for (const q of QUESTS) {
    if (!q.main) continue;
    const step = s.quests[q.id];
    if (step === undefined || step === 'done') continue;
    const sd = q.steps[step];
    return { title: q.title, text: sd.text(s), target: sd.target?.(s) ?? null };
  }
  if (!s.flags.hasStarter) return { title: 'Der erste Bund', text: QUESTS[0].steps[0].text(s), target: [22.5, 77] };
  if (s.flags.game_complete) return { title: 'Valmora ist frei', text: 'Erkunde das Tal, fülle das Bestiarium und schließe offene Aufgaben ab.', target: null };
  return null;
}

/** Automatische Fortschritte (nach Fängen, Kämpfen, Zonenwechseln). */
export function refreshQuests(): void {
  const s = game.state;
  if (questActive('q1', 1) && s.caught.length >= 2) {
    setStep('q1', 2);
    ui.toast('Aufgabe aktualisiert: Kehre zu Maren zurück.', 3);
  }
  if (questActive('q2', 0) && game.zone === Z.MOOS) setStep('q2', 1);
  if (questActive('q4', 0) && game.zone === Z.GLUT) setStep('q4', 1);
  if (questActive('sq_herde', 0) && num('herdFound') >= 3) setStep('sq_herde', 1);
  if (questActive('sq_alpha', 0) && F('alpha_moos_done')) setStep('sq_alpha', 1);
}

// ───────────────────────── Helfer ─────────────────────────

const team = (list: [string, number][]): Mon[] => list.map(([sp, lv]) => makeMon(sp, lv));

async function fadeTo(v: number, sec = 0.4): Promise<void> {
  const from = v ? 0 : 1;
  await game.tween(sec, (t) => ui.setFade(from + (v - from) * t));
}

async function trainerFight(name: string, foePos: [number, number], list: [string, number][], reward: number, music = 'battle'): Promise<boolean> {
  const r = await runBattle({ kind: 'trainer', enemies: team(list), foePos, trainerName: name, canFlee: false, canCatch: false, music, reward });
  return r === 'win';
}

const RIVAL: Record<string, string> = { moosel: 'zuendel', zuendel: 'tropfel', tropfel: 'moosel' };
const rivalStarter = () => String(game.state.flags.rivalStarter ?? 'zuendel');

// ───────────────────────── Figuren ─────────────────────────

const at = (x: number, z: number) => (): [number, number] => [x, z];

export const NPCS: NpcDef[] = [
  // ── Erlenhain ──
  {
    id: 'maren', name: 'Hüterin Maren', look: 'maren', pos: at(22.5, 77.6), face: SOUTH,
    marker: (s) => (!s.flags.hasStarter || s.quests.q1 === 2 ? 'quest' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Hüterin Maren', ...l);
      if (!F('hasStarter')) {
        await say(
          'Da bist du ja. Setz dich einen Moment an den Brunnen – was ich dir sage, ist wichtig.',
          'Seit dem letzten Neumond reißt über Valmora der Himmel auf. Wir nennen es die Risse.',
          'Durch sie kommen Runlinge zu uns, die hier nie gelebt haben: Schneewesen aus Skjorn, Sandbohrer aus Azhar, Leuchtkäfer von den Mirako-Inseln …',
          'Sie sind verängstigt, und unsere heimischen Runlinge sind es auch. Jemand muss nachsehen, was dort draußen geschieht.',
          'Ich bin zu alt für die Wege. Aber du hast das Herz einer Hüterin, eines Hüters. Wähle deinen ersten Gefährten.',
        );
        const pick = await starterChoice();
        const mon = makeMon(pick, 5);
        addMon(game.state, mon);
        game.state.flags.starter = pick;
        game.state.flags.rivalStarter = RIVAL[pick];
        markSeen(game.state, RIVAL[pick]);
        audio.sfx('catch');
        await ui.say(`${SPECIES[pick].name} schließt den Bund mit dir!`);
        game.giveItem('siegelstein', 6, true);
        await say(
          `${SPECIES[pick].name} also. Eine gute Wahl – es hat dich schon die ganze Zeit angesehen.`,
          'Hier, sechs Siegelsteine. Mit ihnen bindest du wilde Runlinge an dich.',
          'Drücke [F], um zu zielen: Du blickst über deine Schulter. Halte [Leertaste], um Kraft zu sammeln, und lass los zum Werfen.',
          'Schleiche mit [Umschalt] und triff ein Wesen unbemerkt von hinten – dann gelingt der Bund am leichtesten.',
          'Mit [R] wechselst du zwischen Siegelstein und deinem Gefährten. Wirfst du deinen Gefährten, beginnt ein Kampf.',
        );
        await ui.talk('Juna', `Dann nehme ich ${SPECIES[RIVAL[pick]].name}! Wer zuerst einen Runling bindet, hat gewonnen!`);
        setFlag('hasStarter');
        game.state.quests.q1 = 1;
        await say('Geh in die Flüsterwiesen im Osten und binde einen wilden Runling. Dann komm zurück zu mir.');
        game.save();
        return;
      }
      if (questActive('q1', 1)) {
        await say('Die Flüsterwiesen liegen gleich östlich des Dorfes. [F] zielen, [Leertaste] halten und loslassen.', 'Geschwächte oder überraschte Runlinge lassen sich leichter binden.');
        return;
      }
      if (questActive('q1', 2)) {
        await say(
          'Du hast es geschafft! Ich sehe es an deinem Blick – so sieht nur aus, wer einen Bund geschlossen hat.',
          'Nun hör zu. Im Moosgrund, dem alten Wald im Osten, wurde ein Riss gesehen. Und Fremde in grauen Kapuzen.',
          'Nimm diesen Risskompass. Seine Nadel zittert, wenn ein Riss nahe ist.',
        );
        game.giveItem('risskompass', 1, true);
        game.giveItem('siegelstein', 5, true);
        game.giveItem('kraeutertrank', 3, true);
        audio.sfx('item');
        await ui.say('Du erhältst den Risskompass, 5 Siegelsteine und 3 Kräutertränke.');
        completeQuest('q1');
        setFlag('main1_done');
        startQuest('q2');
        await say('Finde heraus, was dort vor sich geht. Und wenn du nach Talfurt kommst: Probenmeisterin Ilva ist eine alte Freundin. Sie wird dir helfen.');
        game.save();
        return;
      }
      if (F('game_complete')) {
        await say('Die Risse sind ruhig geworden. Die fremden Runlinge dürfen bleiben – Valmora ist groß genug für alle.', 'Ich bin stolz auf dich. Der Brunnen heilt dein Team jederzeit.');
      } else if (F('main4_done')) await say('Die Sternwarte … dort oben hat alles begonnen, lange vor meiner Zeit. Sei vorsichtig.');
      else if (F('has_siegel')) await say('Das Hütersiegel! Ilva vergibt es nicht leichtfertig. Der Glutkamm liegt westlich von Talfurt.');
      else await say('Der Moosgrund liegt östlich der Flüsterwiesen. Raste am Brunnen, wann immer du magst – er heilt dein Team.');
    },
  },
  {
    id: 'juna', name: 'Juna', look: 'juna', face: SOUTH,
    pos: (s) => {
      if (!s.flags.hasStarter) return [19.5, 80.6];
      if (!s.flags.main1_done) return [72.5, 76.5];
      if (!s.flags.grunt1_done) return [71.5, 74.6];
      if (!s.flags.main4_done) return [95.5, 46.2];
      if (!s.flags.game_complete) return [56.5, 19.2];
      return [19.5, 80.6];
    },
    marker: (s) => (s.flags.main1_done && !s.flags.juna1 && !s.flags.grunt1_done ? '!' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Juna', ...l);
      if (!F('hasStarter')) return say('Na los, Maren wartet am Brunnen auf dich! Ich will endlich meinen Runling aussuchen.');
      if (!F('main1_done')) return say('Halt! Maren hat gesagt, keiner geht in den Moosgrund, bevor er einen Runling gebunden und ihr Bericht erstattet hat.', 'Ich übrigens auch nicht. Deshalb stehe ich hier. Und passe auf. Auf dich.');
      if (!F('grunt1_done')) {
        if (!F('juna1')) {
          const c = await ui.choose(['Na klar!', 'Später.'], { prompt: 'Du willst in den Wald? Dann zeig mir erst, was dein Runling kann!', speaker: 'Juna' });
          if (c !== 0) return;
          const starter = rivalStarter();
          const won = await trainerFight('Juna', [game.player.x + 4.5, game.player.z], [['pieplo', 5], [starter, 6]], 120);
          if (won) {
            setFlag('juna1');
            await say('Uff. Du bist gut! Hier, die habe ich übrig.');
            game.giveItem('kraeutertrank', 2);
          }
          return;
        }
        return say('Ich trainiere noch ein bisschen. Wir sehen uns im Wald!');
      }
      if (!F('main4_done')) {
        if (!F('has_siegel')) return say('Talfurt ist riesig! Ilva hat mich schon geprüft – und abgeschmettert. Mach du es besser.', 'Tipp: Ihre Runlinge mögen weder Wasser noch Pflanzen.');
        return say('Der Glutkamm! Ich komme nach, sobald ich mein Siegel habe. Pass auf den heißen Boden auf.');
      }
      if (!F('game_complete')) {
        healParty(game.state);
        audio.sfx('heal');
        return say('Da bist du! Ich habe ein Feuer gemacht. Setz dich, ich habe eure Runlinge versorgt.', 'Die Sternwarte liegt im Westen. Die Grauen sind schon dort. Ich halte dir hier den Rücken frei.');
      }
      return say('Wir haben es geschafft, was? Na gut – du hast es geschafft. Ich habe das Feuer gehütet.', 'Lust auf einen Kampf? … Nein, heute nicht. Heute wird gefeiert.');
    },
  },
  {
    id: 'gate_a', name: 'Wachmann Gerd', look: 'guard', face: WEST,
    pos: (s) => (s.flags.hasStarter ? [32.5, 76.4] : [33.5, 78.5]),
    talk: async () => {
      if (!F('hasStarter')) await ui.talk('Wachmann Gerd', 'Halt. Ohne eigenen Runling lasse ich niemanden in die Wiesen.', 'Sprich mit Hüterin Maren am Brunnen.');
      else await ui.talk('Wachmann Gerd', 'In den Wiesen siehst du die Runlinge frei herumlaufen. Manche fliehen, manche greifen an.', 'Im hohen Gras bemerken sie dich später.');
    },
  },
  {
    id: 'hinnerk', name: 'Bauer Hinnerk', look: 'farmer', pos: at(15.5, 77.5), face: SOUTH,
    marker: (s) => (s.flags.hasStarter && s.quests.sq_herde === undefined ? '!' : s.quests.sq_herde === 1 ? 'quest' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Bauer Hinnerk', ...l);
      if (!F('hasStarter')) return say('Meine Wuschel sind unruhig, seit der Himmel flackert. Die armen Dinger.');
      const q = questStep('sq_herde');
      if (q === undefined) {
        await say('Du bist doch jetzt Hüter, oder? Drei meiner Wuschel sind ausgebüxt, als der Riss aufleuchtete.', 'Sie tragen Glöckchen und laufen irgendwo in den Flüsterwiesen herum. Schick sie heim, ja?');
        startQuest('sq_herde');
        overworld.refreshSpecials();
        return;
      }
      if (q === 0) return say(`Schon ${num('herdFound')} von dreien? Sie hören auf gutes Zureden. Geh einfach hin und sprich sie an.`);
      if (q === 1) {
        await say('Alle drei wieder da! Hör nur, wie zufrieden sie blöken.', 'Das hier ist für dich. Und frische Wolle gibt es obendrauf – ach nein, die behalte ich.');
        game.state.money += 250;
        game.giveItem('heiltrank', 3, true);
        audio.sfx('coin');
        await ui.say('Du erhältst 250 Taler und 3 Heiltränke.');
        completeQuest('sq_herde');
        return;
      }
      return say('Die Wuschel bleiben jetzt brav auf der Weide. Meistens.');
    },
  },
  {
    id: 'tilda', name: 'Oma Tilda', look: 'villagerB', pos: at(13.5, 73.6), face: SOUTH,
    talk: async () => {
      await ui.talk('Oma Tilda', 'Früher hieß es: Hinter jedem Runling steht eine Rune, und hinter jeder Rune ein Ort.', 'Wenn nun Wesen aus Skjorn und Azhar hier auftauchen … dann sind die Orte durcheinandergeraten, Kind.');
    },
  },
  {
    id: 'bengt', name: 'Bengt', look: 'kid', pos: at(27.5, 77.5), face: WEST,
    talk: async () => {
      await ui.talk('Bengt', 'Ich hab den Trick raus! Mit [Umschalt] schleichen und den Siegelstein von HINTEN werfen.', 'Wenn sie dich nicht sehen, klappt der Bund fast immer. Und wer genau die Mitte trifft, landet einen Volltreffer!');
    },
  },
  { id: 'fips', name: 'Händler Fips', look: 'merchant', pos: at(26, 79.3), face: SOUTH },

  // ── Flüsterwiesen ──
  {
    id: 't_mia', name: 'Hüterschülerin Mia', look: 'villagerA', pos: at(47.5, 75.4), face: SOUTH,
    trainer: { id: 't_mia', team: [['wuschel', 3], ['pieplo', 4]], reward: 80, sight: 4.5, intro: ['Oh! Ein neues Gesicht! Lass uns üben!'], lose: ['Wow, schon vorbei?'], after: ['Achte auf den Boden im Kampf: Feuer brennt Wiesen nieder, und Pfützen leiten Strom.'] },
  },
  {
    id: 't_tomte', name: 'Hirte Tomte', look: 'farmer', pos: at(60.5, 72.4), face: SOUTH,
    trainer: { id: 't_tomte', team: [['wuschel', 5], ['krabbelik', 5]], reward: 100, sight: 4.5, intro: ['Meine Herde und ich, wir stehen wie ein Fels!'], lose: ['Und der Fels … bröckelt.'], after: ['Im hohen Gras sehen dich die wilden Runlinge erst spät. Nutze das.'] },
  },
  {
    id: 'gate_e', name: 'Wanderer Jost', look: 'ranger', face: SOUTH,
    pos: (s) => (s.flags.main2_done ? [38.6, 61.4] : [37.5, 60.5]),
    talk: async () => {
      if (!F('main2_done')) await ui.talk('Wanderer Jost', 'Der Pfad zum Kristallsee ist gesperrt. Dort oben tauchen Wesen auf, die keiner kennt.', 'Solange die Hüter in Talfurt nichts wissen, lasse ich niemanden durch.');
      else await ui.talk('Wanderer Jost', 'Ilva weiß Bescheid? Dann geh nur. Aber die Runlinge am See sind stark – Stufe 10 und mehr.');
    },
  },

  // ── Moosgrund ──
  {
    id: 'wim', name: 'Förster Wim', look: 'ranger', pos: at(79.5, 74.4), face: SOUTH,
    marker: (s) => (s.quests.sq_alpha === undefined ? '!' : s.quests.sq_alpha === 1 ? 'quest' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Förster Wim', ...l);
      const q = questStep('sq_alpha');
      if (q === undefined) {
        await say('Vorsicht im Moosgrund. Auf der Lichtung im Osten haust ein Dornspinner, groß wie ein Heuwagen.', 'Ein Alpha. Rote Augen, doppelt so stark wie seine Artgenossen. Wer ihn besiegt oder bindet, dem bin ich etwas schuldig.');
        startQuest('sq_alpha');
        return;
      }
      if (q === 0) return say('Der Alpha-Dornspinner sitzt auf der Lichtung im Osten. Feuer mag er gar nicht – aber pass auf, dass nicht der halbe Wald brennt.');
      if (q === 1) {
        await say('Der Wald atmet auf! Ich habe es an den Vögeln gehört.', 'Hier, wie versprochen.');
        game.state.money += 400;
        game.giveItem('beleber', 2, true);
        audio.sfx('coin');
        await ui.say('Du erhältst 400 Taler und 2 Weckwurz.');
        completeQuest('sq_alpha');
        return;
      }
      return say('Am Rastfeuer weiter hinten kannst du dein Team heilen und speichern.');
    },
  },
  {
    id: 't_ole', name: 'Sammler Ole', look: 'villagerC', pos: at(83.5, 80.5), face: WEST,
    trainer: { id: 't_ole', team: [['krabbelik', 7], ['fuenkchen', 8]], reward: 140, sight: 4, intro: ['Pssst! Du verscheuchst mir die Käfer! Dafür wird gekämpft!'], lose: ['Meine schönen Käfer …'], after: ['Fünkchen kommen von den Mirako-Inseln. Seit den Rissen findet man sie auch hier.'] },
  },
  {
    id: 't_spaeher1', name: 'Zirkel-Späher', look: 'grunt', pos: (s) => (s.flags.main2_done ? [96.5, 69.5] : null), face: WEST,
    trainer: { id: 't_spaeher1', team: [['schemel', 9], ['sandrill', 9]], reward: 180, sight: 4.5, intro: ['Der Riss gehört dem Grauen Zirkel. Verschwinde!'], lose: ['Der Archon wird davon hören …'], after: ['Wir sammeln die Fremden nur ein. Jemand muss ja Ordnung schaffen.'] },
  },
  {
    id: 'bero', name: 'Einsiedler Bero', look: 'hermit', pos: at(90.5, 87.6), face: SOUTH,
    marker: (s) => (s.quests.sq_paket === 0 ? 'quest' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Einsiedler Bero', ...l);
      if (questActive('sq_paket', 0)) {
        await say('Sannes Kräuter! Endlich. Mein Rücken dankt es dir.', 'Nimm das. Selbst graviert, in vierzig Wintern Übung.');
        addItem(game.state, 'paket', -1);
        game.giveItem('grosssiegel', 3, true);
        game.giveItem('glimmbeere', 5, true);
        audio.sfx('item');
        await ui.say('Du erhältst 3 Großsiegel und 5 Glimmbeeren.');
        completeQuest('sq_paket');
        return;
      }
      await say('Der Wald erzählt viel, wenn man ihm zuhört. Zurzeit erzählt er von Angst.', 'Schüttelt ein Kampf einen Baum durch, fallen manchmal Glimmbeeren herab. Heb sie auf.');
    },
  },
  { id: 'grunt1', name: 'Zirkel-Handlanger', look: 'grunt', pos: (s) => (s.flags.main1_done && !s.flags.grunt1_done ? [92.5, 61.6] : null), face: SOUTH },

  // ── Talfurt ──
  {
    id: 'ilva', name: 'Probenmeisterin Ilva', look: 'ilva', pos: at(96.5, 39.6), face: SOUTH,
    marker: (s) => (s.quests.q2 === 2 || s.quests.q3 === 0 ? 'quest' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Probenmeisterin Ilva', ...l);
      if (questActive('q2', 2)) {
        await say(
          'Marens Schützling? Sie hat mir einen Raben geschickt. Und was du im Moosgrund gesehen hast, bestätigt meine Sorge.',
          'Der Graue Zirkel. Sie binden die fremden Runlinge mit dunklen Siegeln – gegen ihren Willen.',
          'Ihre Spur führt über den Glutkamm. Aber dort hinauf lasse ich nur, wer die Hüterprobe besteht.',
          'Bring mindestens drei Runlinge mit. Dann zeig mir, ob ihr ein Team seid.',
        );
        completeQuest('q2');
        setFlag('main2_done');
        startQuest('q3');
        game.save();
        return;
      }
      if (questActive('q3', 0)) {
        if (game.state.party.length < 3) return say('Drei Runlinge, nicht weniger. Rund um Talfurt und am Kristallsee findest du genug.');
        const c = await ui.choose(['Ich bin bereit.', 'Noch nicht.'], { prompt: 'Die Hüterprobe ist kein Spiel. Bist du bereit?', speaker: 'Probenmeisterin Ilva' });
        if (c !== 0) return;
        const won = await trainerFight('Probenmeisterin Ilva', [game.player.x, game.player.z - 5], [['kieselkroete', 12], ['pieplo', 12], ['aschling', 14]], 500, 'boss');
        if (!won) return;
        await say('Genug! Ihr kämpft füreinander, nicht nur nebeneinander. Das ist es, was eine Hüterin, einen Hüter ausmacht.', 'Nimm das Hütersiegel. Die Wache am Westtor lässt dich nun passieren.');
        game.giveItem('huetersiegel', 1, true);
        game.giveItem('grosssiegel', 3, true);
        audio.sfx('levelup');
        await ui.say('Du erhältst das Hütersiegel und 3 Großsiegel!');
        completeQuest('q3');
        setFlag('has_siegel');
        startQuest('q4');
        await say('Sanne führt jetzt auch Großsiegel für dich. Und: Auf dem Glutkamm brennt nichts – dort ist der Boden Asche und Fels.');
        game.save();
        return;
      }
      if (!F('main2_done')) return say('Talfurt steht jedem offen. Die Probenhalle hinter mir nicht.');
      if (F('game_complete')) return say('Der Risswächter selbst hat dich geprüft. Meine Probe war dagegen ein Spaziergang, hm?');
      return say('Der Glutkamm liegt hinter dem Westtor. Raste vorher am Brunnen.');
    },
  },
  {
    id: 'alrik', name: 'Gelehrter Alrik', look: 'scholar', pos: at(101.5, 42.6), face: WEST,
    marker: (s) => (s.quests.sq_kodex === undefined ? '!' : (s.quests.sq_kodex === 0 && s.caught.length >= 6) || (s.quests.sq_kodex === 1 && s.caught.length >= 12) ? 'quest' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Gelehrter Alrik', ...l);
      const q = questStep('sq_kodex');
      const n = game.state.caught.length;
      if (q === undefined) {
        await say('Faszinierend! Jeder Riss führt in eine andere Region. Die Runlinge bringen ihre Heimat gewissermaßen mit.', 'Manche Arten haben sich sogar angepasst – Regionalformen! Ein Wuschel aus Skjorn ist ein Frostwesen.', 'Hilf mir, das Bestiarium zu füllen. Binde sechs verschiedene Arten und komm wieder.');
        startQuest('sq_kodex');
        return;
      }
      if (q === 0) {
        if (n < 6) return say(`${n} von 6 Arten. Im Bestiarium (Menü) siehst du Herkunft und Element jedes Runlings.`);
        await say('Sechs Arten! Deine Aufzeichnungen sind Gold wert. Nimm diese Großsiegel.', 'Schaffst du zwölf, habe ich etwas ganz Besonderes für dich.');
        game.giveItem('grosssiegel', 5);
        setStep('sq_kodex', 1);
        return;
      }
      if (q === 1) {
        if (n < 12) return say(`${n} von 12 Arten. Am Glutkamm und auf der Frostkuppe leben Arten, die es sonst nirgends in Valmora gibt.`);
        await say('Zwölf! Du bist eine wandelnde Bibliothek.', 'Dieses Sternsiegel stammt aus Kristall der alten Sternwarte. Es bindet selbst uralte Wesen.');
        game.giveItem('meistersiegel', 1);
        completeQuest('sq_kodex');
        return;
      }
      return say(`Schon ${n} Arten im Bestiarium. Die Wissenschaft dankt!`);
    },
  },
  { id: 'sanne', name: 'Krämerin Sanne', look: 'merchant', pos: at(101, 45.3), face: SOUTH, marker: (s) => (s.flags.main2_done && s.quests.sq_paket === undefined ? '!' : '') },
  {
    id: 'gate_c', name: 'Torwache', look: 'guard', face: EAST,
    pos: (s) => (s.flags.has_siegel ? [79.5, 42.4] : [78.5, 44.5]),
    talk: async () => {
      if (!F('has_siegel')) await ui.talk('Torwache', 'Zum Glutkamm? Nur mit Hütersiegel. Befehl der Probenmeisterin.');
      else await ui.talk('Torwache', 'Ein Hütersiegel. Respekt. Der Weg ist frei – aber dort oben ist es heiß.');
    },
  },
  {
    id: 'odo', name: 'Fährmann Odo', look: 'villagerC', pos: at(93.5, 47.6), face: WEST,
    talk: async () => {
      await ui.talk('Fährmann Odo', 'Die Furt ist seicht, aber im Kampf merkst du Wasser sofort: Nasser Boden stärkt Flut-Attacken …', '… und wer in einer Pfütze steht, den trifft der Blitz doppelt so hart. Frost macht daraus Glatteis.');
    },
  },
  {
    id: 'lene', name: 'Lene', look: 'kid', pos: at(98.5, 47.4), face: SOUTH,
    talk: async () => {
      await ui.talk('Lene', 'Am Kristallsee schwebt nachts etwas Leuchtendes übers Wasser! Papa sagt, das sei ein Quellux von den Inseln.');
    },
  },

  // ── Glutkamm ──
  {
    id: 't_runa', name: 'Schmiedin Runa', look: 'smith', pos: at(67.5, 41.5), face: SOUTH,
    trainer: { id: 't_runa', team: [['kieselkroete_glut', 16], ['aschling', 17]], reward: 320, sight: 4.5, intro: ['Meine Runlinge heizen die Esse von ganz Talfurt. Mal sehen, ob ihr die Hitze aushaltet!'], lose: ['Ausgeglüht. Gute Arbeit.'], after: ['Die Kieselkröten hier sind anders als im Tal – glühende Schlacke statt Kiesel. Eine Brennmark-Form.'] },
  },
  {
    id: 't_spaeher2', name: 'Zirkel-Späher', look: 'grunt', pos: at(54.5, 42.5), face: EAST,
    trainer: { id: 't_spaeher2', team: [['sandrill', 17], ['schemel', 17], ['lichtel', 17]], reward: 360, sight: 5, intro: ['Kein Schritt weiter. Hauptmann Varn weitet den Riss.'], lose: ['Unmöglich …'], after: ['Wenn alle Risse offen stehen, gibt es keine Grenzen mehr. Ist das nicht … schön?'] },
  },
  { id: 'varn', name: 'Hauptmann Varn', look: 'varn', pos: (s) => (s.flags.has_siegel && !s.flags.main4_done ? [58.5, 29.5] : null), face: SOUTH },

  // ── Kristallsee ──
  {
    id: 't_nele', name: 'Anglerin Nele', look: 'angler', pos: at(31.5, 50.5), face: EAST,
    trainer: { id: 't_nele', team: [['tropfel', 12], ['quellux', 13]], reward: 240, sight: 4, intro: ['Nichts beißt heute. Dann eben ein Kampf!'], lose: ['Und wieder kein Fang.'], after: ['Kämpfst du am Ufer, ist der Boden von Anfang an nass. Gut für Flut, schlecht bei Blitzen.'] },
  },
  {
    id: 'maike', name: 'Fischerin Maike', look: 'angler', pos: at(27.5, 54.5), face: NORTH,
    marker: (s) => (s.quests.sq_see === undefined ? '!' : s.quests.sq_see === 0 && s.caught.includes('quellux') ? 'quest' : ''),
    talk: async () => {
      const say = (...l: string[]) => ui.talk('Fischerin Maike', ...l);
      const q = questStep('sq_see');
      if (q === undefined) {
        await say('Seit dem Riss am Nordufer schwebt ein Licht über dem See. Die Fische lieben es. Ich auch.', 'Man sagt, es sei ein Quellux. Wenn du eines bindest – zeigst du es mir aus der Nähe?');
        startQuest('sq_see');
        return;
      }
      if (q === 0) {
        if (!game.state.caught.includes('quellux')) return say('Quellux schweben nah am Wasser. Sie sind friedlich, aber flink.');
        await say('Oh! Es pulsiert wie ein kleines Herz. Danke, dass ich es sehen durfte.', 'Das hier hat mir der See geschenkt. Jetzt schenke ich es dir.');
        game.state.money += 300;
        game.giveItem('volltrank', 2, true);
        audio.sfx('coin');
        await ui.say('Du erhältst 300 Taler und 2 Quellelixiere.');
        completeQuest('sq_see');
        return;
      }
      return say('Der See leuchtet jetzt jede Nacht. Ich glaube, die Quellux bleiben.');
    },
  },

  // ── Frostkuppe ──
  {
    id: 't_ylva', name: 'Wanderin Ylva', look: 'wanderer', pos: at(50.5, 12.5), face: SOUTH,
    trainer: { id: 't_ylva', team: [['floeckel', 21], ['wuschel_skjorn', 21], ['glimmfalter', 22]], reward: 480, sight: 5, intro: ['Ich kam mit dem Schnee durch den Riss – aus Skjorn. Zeig mir, wie man hier kämpft!'], lose: ['Ihr im Süden seid zäher, als ihr ausseht.'], after: ['Auf Schnee und Eis sind Frost-Attacken stärker. Licht und Feuer schmelzen beides zu Pfützen.'] },
  },
  { id: 'grunt2', name: 'Zirkel-Wache', look: 'grunt', pos: (s) => (s.flags.main4_done && !s.flags.guard2 ? [26.5, 14.5] : null), face: EAST },

  // ── Sternwarte ──
  { id: 'selvar', name: 'Archon Selvar', look: 'selvar', pos: (s) => (s.flags.main4_done && !s.flags.selvar_done ? [14.5, 12.4] : null), face: SOUTH },
];

// ───────────────────────── Läden ─────────────────────────

export async function stallShop(index: number): Promise<void> {
  if (index === 0) {
    await ui.talk('Händler Fips', 'Siegelsteine, Tränke, alles was Hüter brauchen!');
    await shopScreen(['siegelstein', 'kraeutertrank', 'gegenmittel', 'glimmbeere']);
    return;
  }
  const name = 'Krämerin Sanne';
  if (F('main2_done') && questStep('sq_paket') === undefined) {
    await ui.talk(name, 'Du kommst aus dem Moosgrund? Dann kennst du den Weg zu Bero, dem Einsiedler.', 'Er wartet seit Wochen auf seine Kräuter, und ich komme hier nicht weg. Würdest du …?');
    game.giveItem('paket', 1);
    startQuest('sq_paket');
    overworld.refreshNpcs();
  }
  const stock = ['siegelstein', 'kraeutertrank', 'heiltrank', 'gegenmittel', 'beleber'];
  if (F('has_siegel')) stock.splice(1, 0, 'grosssiegel');
  if (F('main4_done')) stock.push('volltrank');
  await ui.talk(name, 'Willkommen in Talfurt! Was darf es sein?');
  await shopScreen(stock);
}

// ───────────────────────── Ereignisse ─────────────────────────

async function walkPlayerTo(x: number, z: number): Promise<void> {
  await overworld.walkActor(game.player, x, z, 3.2);
}

export const TRIGGERS: Trigger[] = [
  {
    id: 'ev_grunt1', rect: [90, 62, 95, 65.5], when: (s) => !!s.flags.main1_done && !s.flags.grunt1_done,
    run: async () => {
      const npc = overworld.npc('grunt1');
      if (!npc) return;
      game.player.faceTo(npc.actor.x, npc.actor.z);
      npc.actor.emote('!');
      audio.sfx('alert');
      await game.wait(0.6);
      npc.actor.emote('');
      await ui.talk('Zirkel-Handlanger', 'He! Der Riss dort hinten ist Sperrgebiet. Der Graue Zirkel sammelt hier die Fremden ein.', 'Was heißt „gegen ihren Willen"? Ein dunkles Siegel fragt nicht. Und ich frage auch nicht. Weg da!');
      const won = await trainerFight('Zirkel-Handlanger', [npc.actor.x, npc.actor.z + 1.2], [['schemel', 8], ['sandrill', 8]], 200);
      if (!won) return;
      await ui.talk('Zirkel-Handlanger', 'Tss. Halt dich fern von Hauptmann Varn, wenn dir dein Leben lieb ist. Er wartet am Glutkamm!');
      await fadeTo(1, 0.25);
      setStep('q2', 2);
      // Der Handlanger verschwindet, Juna holt auf
      npc.actor.visible = false;
      const juna = overworld.npc('juna');
      if (juna) {
        juna.actor.setPos(...game.world.findFree(game.player.x - 0.4, game.player.z + 1.6));
        juna.actor.faceTo(game.player.x, game.player.z);
        game.player.faceTo(juna.actor.x, juna.actor.z);
      }
      await fadeTo(0, 0.25);
      await ui.talk('Juna', 'Ich hab alles gesehen! Na ja, das Ende. Ich bin über eine Wurzel gestolpert.', 'Dunkle Siegel … das müssen wir der Probenmeisterin in Talfurt erzählen. Der Weg führt hier nach Norden.', 'Geh du vor. Ich sag Maren Bescheid und komme nach!');
      await fadeTo(1, 0.25);
      setFlag('grunt1_done');
      await fadeTo(0, 0.25);
      game.save();
    },
  },
  {
    id: 'ev_varn', rect: [55.5, 30.5, 61.5, 34], when: (s) => !!s.flags.has_siegel && !s.flags.main4_done,
    run: async () => {
      const npc = overworld.npc('varn');
      if (!npc) return;
      game.player.faceTo(npc.actor.x, npc.actor.z);
      audio.sfx('rift');
      game.fx.shake(0.35);
      await game.wait(0.8);
      await ui.talk('Hauptmann Varn', 'Spürst du das? Der Riss atmet. Noch ein paar Siegel, und er steht weit offen – ein Tor nach Brennmark.', 'Du bist das Kind aus Erlenhain. Der Handlanger hat von dir berichtet. Kläglich berichtet.', 'Der Archon duldet keine Störung. Ich auch nicht.');
      const won = await trainerFight('Hauptmann Varn', [npc.actor.x, npc.actor.z + 1.4], [['schemel', 18], ['aschling', 19], ['duenenwurm', 20]], 800, 'boss');
      if (!won) return;
      await ui.talk('Hauptmann Varn', 'Hm. Nicht kläglich. Gar nicht kläglich.', 'Es ändert nichts. Archon Selvar steht bereits in der Sternwarte. Wenn der Wächter erwacht, gehört er uns.');
      await fadeTo(1, 0.3);
      completeQuest('q4');
      setFlag('main4_done');
      startQuest('q5');
      await fadeTo(0, 0.3);
      audio.sfx('ice');
      game.fx.burst('shard', { x: 58.5, y: game.world.heightAt(58.5, 26.5) + 1, z: 26.5 }, 30, { speed: 5, up: 3, life: 1, size: 0.5, color: '#b890ff', gravity: 9, spin: 6 });
      await ui.say('Mit Varns Rückzug zerspringt die Kristallbarriere im Norden. Der Weg zur Frostkuppe ist frei!');
      game.save();
    },
  },
  {
    id: 'ev_guard2', rect: [27, 12.5, 30.5, 16], when: (s) => !!s.flags.main4_done && !s.flags.guard2,
    run: async () => {
      const npc = overworld.npc('grunt2');
      if (!npc) return;
      game.player.faceTo(npc.actor.x, npc.actor.z);
      await ui.talk('Zirkel-Wache', 'Der Archon vollzieht das Ritual. Niemand betritt die Sternwarte!');
      const won = await trainerFight('Zirkel-Wache', [npc.actor.x - 1.4, npc.actor.z], [['floeckel', 22], ['schemel', 22], ['nachtalb', 24]], 600);
      if (!won) return;
      await ui.talk('Zirkel-Wache', 'Er … er wird dich nicht einmal bemerken. Der Wächter gehört schon so gut wie uns.');
      setFlag('guard2');
      setStep('q5', 1);
      game.save();
    },
  },
  {
    id: 'ev_selvar', rect: [11.5, 13.2, 17.5, 16.5], when: (s) => !!s.flags.guard2 && !s.flags.selvar_done,
    run: async () => {
      const npc = overworld.npc('selvar');
      if (!npc) return;
      await walkPlayerTo(14.5, 15.2);
      game.player.faceTo(14.5, 12);
      audio.sfx('rift');
      game.fx.shake(0.4);
      await game.wait(0.9);
      await ui.talk(
        'Archon Selvar',
        'Sieh nach oben, Kind. Die Alten bauten diese Warte, um die Risse zu beobachten. Ich bin gekommen, um sie zu öffnen.',
        'Stell dir vor: keine Grenzen mehr. Skjorn, Azhar, Mirako, Valmora – ein einziges Reich. Unter einem einzigen Siegel. Meinem.',
        'Der Wächter Aethyr hält die Welten auseinander. Bindet man ihn, fallen sie ineinander. Die Fremden waren nur der Anfang.',
        'Du willst mich aufhalten? Dann zeig mir, was ein Bund wert ist.',
      );
      const won = await trainerFight('Archon Selvar', [14.5, 12.6], [['nachtalb', 26], ['glimmfalter', 26], ['firnpranke', 27], ['gewittrich', 28]], 2000, 'boss');
      if (!won) return;
      await ui.talk('Archon Selvar', 'Unmöglich. Meine Siegel sind vollkommen. Sie gehorchen …', '… und deine folgen dir. Aus freien Stücken. Das also ist der Unterschied.');
      setFlag('selvar_done');
      setStep('q5', 2);
      game.save();
      await aethyrEvent(true);
    },
  },
  {
    id: 'ev_aethyr', rect: [11.5, 11, 17.5, 16.5], when: (s) => !!s.flags.selvar_done && !s.flags.game_complete,
    run: async () => {
      await aethyrEvent(false);
    },
  },
];

async function aethyrEvent(first: boolean): Promise<void> {
  const riftX = 14.5;
  const riftZ = 9.9;
  audio.sfx('rift');
  ui.flash('#e8d8ff', 0.8);
  game.fx.shake(0.6);
  game.fx.ring(riftX, riftZ + 0.6, '#b890ff', 0.5, 7, 1.2);
  const actor = makeCreatureActor('aethyr', SPECIES.aethyr.scale, true);
  actor.setPos(riftX, riftZ + 0.8);
  actor.facing = SOUTH;
  actor.squash = 0.01;
  game.addActor(actor);
  // Kamera zeigt Wächter und Spielfigur gemeinsam
  game.followCam = false;
  const cy = game.world.heightAt(riftX, 12.5);
  game.cam.tLook.set(riftX, cy + 1.6, 12.6);
  game.cam.tPos.set(riftX, cy + 7.2, 21.5);
  await game.tween(1.0, (t) => (actor.squash = Math.max(0.01, t)));
  markSeen(game.state, 'aethyr');
  if (first) {
    await ui.talk('???', '… … …', 'Kleines Wesen. Du hast die dunklen Siegel gebrochen. Ich habe es gespürt, bis in den Riss hinein.');
    await ui.talk('Aethyr', 'Ich bin Aethyr. Ich halte die Welten auseinander – und verbunden.', 'Die Risse öffnete nicht ich. Es war die Gier dieses Mannes. Doch die Fremden, die kamen, haben hier ein Zuhause gefunden.', 'Soll ich die Risse schließen und sie fortreißen? Oder sollen sie bleiben? Zeig mir, wem ich diese Entscheidung anvertraue.');
  } else {
    await ui.talk('Aethyr', 'Du bist zurück. Dann zeig es mir noch einmal.');
  }
  const mon = makeMon('aethyr', 30);
  game.followCam = true;
  const result = await runBattle({ kind: 'wild', enemies: [mon], foePos: [riftX, riftZ + 0.8], roamerActor: actor, canFlee: false, canCatch: true, music: 'boss', prefix: '', legendary: true });
  if (result === 'lose') {
    game.removeActor(actor);
    return;
  }
  if (result === 'caught') {
    await ui.talk('Aethyr', '… Ein Bund. Aus freien Stücken, wie bei den anderen. So sei es. Ich gehe mit dir – und wache von dort, wo du bist.');
    game.state.flags.aethyr_caught = true;
  } else {
    actor.visible = true;
    actor.squash = 1;
    await ui.talk('Aethyr', 'Genug. Du kämpfst nicht, um zu beherrschen. Du kämpfst, um zu schützen.', 'Die Fremden sollen bleiben. Ich lasse die Risse offen, aber still – wie Fenster, nicht wie Wunden.', 'Wenn du mich suchst: Ich ruhe im großen Riss.');
    await game.tween(0.9, (t) => (actor.squash = Math.max(0.01, 1 - t)));
  }
  game.removeActor(actor);
  await fadeTo(1, 0.8);
  completeQuest('q5');
  setFlag('game_complete');
  healParty(game.state);
  overworld.teleportPlayer(20.5, 79.6);
  game.setZone(Z.ERLENHAIN, false);
  await fadeTo(0, 0.8);
  await ui.talk('Hüterin Maren', 'Der Himmel ist still. Ich habe es gespürt, noch bevor Junas Rabe kam.', 'Selvar hat seine Siegel abgelegt. Seine Leute bringen die gebundenen Runlinge zurück – wer bleiben will, bleibt.', 'Valmora hat jetzt Schnee im Norden, Leuchtkäfer am See und einen Hüter, eine Hüterin, auf den es zählen kann. Danke.');
  game.giveItem('meistersiegel', 1, true);
  game.save();
  await creditsScreen();
  ui.toast('Nachspiel: Erkunde Valmora frei. Aethyr ruht im großen Riss.', 5);
}

/** Interaktion mit einem Riss. */
export async function riftInteract(index: number): Promise<void> {
  const origins = ['Azhar und dem Zwischenreich', 'Brennmark', 'Mirako', ''];
  if (index === 3) {
    if (F('game_complete') && !F('aethyr_caught')) {
      const c = await ui.choose(['Herausfordern', 'Lieber nicht'], { prompt: 'Im großen Riss ruht Aethyr. Seine Gegenwart erfüllt die Luft.' });
      if (c === 0) await aethyrEvent(false);
      return;
    }
    await ui.say(F('aethyr_caught') ? 'Der große Riss ist still wie ein Fenster zur Nacht.' : 'Der große Riss pulsiert. Etwas Uraltes blickt hindurch.');
    return;
  }
  audio.sfx('rift');
  if (itemCount(st(), 'risskompass') > 0) await ui.say(`Der Riss flimmert. Die Nadel des Risskompasses zeigt auf eine ferne Heimat: ${origins[index]}.`);
  else await ui.say('Ein Riss in der Luft. Dahinter schimmert eine fremde Landschaft.');
}
