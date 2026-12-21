// Reine Kampflogik ohne Grafik: liefert eine Ereignisliste, die die Kampfszene abspielt.
// Besonderheit: Jede Seite steht auf einem Geländefeld der echten Welt, das Attacken
// verändern (Brand, Pfützen, Glatteis, Bewuchs, Geröll) – und das zurückwirkt.
import { rng } from '../core/rng';
import { effectiveness, type Element } from '../data/elements';
import { MOVES, type MoveDef, type StatKey, type Status, STATUS_INFO } from '../data/moves';
import { SPECIES, type Stats } from '../data/species';
import { calcStats, monName, type Mon } from '../game/monster';

export type FieldState = 'grass' | 'bare' | 'overgrown' | 'burning' | 'burnt' | 'wet' | 'frozen' | 'rubble' | 'snow';
export type BaseGround = 'grass' | 'bare' | 'snow';
export type PropKind = 'tree' | 'rock' | null;

export const FIELD_NAMES: Record<FieldState, string> = {
  grass: 'Wiese',
  bare: 'fester Boden',
  overgrown: 'Dickicht',
  burning: 'Flammen',
  burnt: 'verbrannte Erde',
  wet: 'Pfütze',
  frozen: 'Glatteis',
  rubble: 'Geröll',
  snow: 'Schnee',
};

export interface Side {
  mon: Mon;
  stats: Stats;
  stages: Record<StatKey, number>;
  tile: FieldState;
  base: BaseGround;
  tileTurns: number;
  nearProp: PropKind;
  flinch: boolean;
  name: string;
}

export type BattleEvent =
  | { t: 'msg'; text: string }
  | { t: 'use'; side: number; move: string }
  | { t: 'miss'; side: number }
  | { t: 'hit'; side: number; dmg: number; hp: number; eff: number; crit: boolean; move: string; note?: string }
  | { t: 'field'; side: number; from: FieldState; to: FieldState; cause: Element | 'time' }
  | { t: 'status'; side: number; status: Status }
  | { t: 'statusEnd'; side: number; status: Status }
  | { t: 'stage'; side: number; stat: StatKey; n: number }
  | { t: 'heal'; side: number; amount: number; hp: number }
  | { t: 'chip'; side: number; dmg: number; hp: number; cause: 'brand' | 'gift' | 'feld' }
  | { t: 'prop'; side: number; kind: 'tree' | 'rock'; result: 'shake' | 'break' | 'burn' }
  | { t: 'faint'; side: number };

export type Action = { type: 'move'; id: string } | { type: 'pass' };

const STAT_NAMES: Record<StatKey, string> = { atk: 'Angriff', def: 'Abwehr', mys: 'Mystik', spd: 'Tempo', acc: 'Genauigkeit' };

export function stageMul(n: number): number {
  return n >= 0 ? (2 + n) / 2 : 2 / (2 - n);
}

export interface SideEnv {
  tile: FieldState;
  base: BaseGround;
  nearProp: PropKind;
}

export class BattleCore {
  sides: [Side, Side];
  events: BattleEvent[] = [];
  turn = 0;
  /** Gegner ist beim ersten Zug überrascht (Überraschungsangriff aus der Oberwelt). */
  surprise = false;

  constructor(player: Mon, enemy: Mon, env: [SideEnv, SideEnv], private enemyPrefix = 'Wildes ') {
    this.sides = [this.makeSide(player, env[0], ''), this.makeSide(enemy, env[1], enemyPrefix)];
  }

  private makeSide(mon: Mon, env: SideEnv, prefix: string): Side {
    return {
      mon,
      stats: calcStats(mon),
      stages: { atk: 0, def: 0, mys: 0, spd: 0, acc: 0 },
      tile: env.tile,
      base: env.base,
      tileTurns: env.tile === 'burning' ? 3 : 0,
      nearProp: env.nearProp,
      flinch: false,
      name: prefix + monName(mon),
    };
  }

  /** Wechselt den aktiven Runling einer Seite (Gelände bleibt). */
  switchIn(side: number, mon: Mon): void {
    const old = this.sides[side];
    const s = this.makeSide(mon, { tile: old.tile, base: old.base, nearProp: old.nearProp }, side === 1 ? this.enemyPrefix : '');
    s.tileTurns = old.tileTurns;
    this.sides[side] = s;
  }

  refreshStats(side: number): void {
    this.sides[side].stats = calcStats(this.sides[side].mon);
  }

  private emit(e: BattleEvent): void {
    this.events.push(e);
  }
  private msg(text: string): void {
    this.emit({ t: 'msg', text });
  }

  speed(side: number): number {
    const s = this.sides[side];
    let v = s.stats.spd * stageMul(s.stages.spd);
    if (s.mon.status === 'laehmung') v *= 0.5;
    if (s.tile === 'frozen' && !SPECIES[s.mon.species].elements.includes('frost') && !SPECIES[s.mon.species].floats) v *= 0.5;
    return v;
  }

  /** Schadensvorschau (ohne Zufall) – auch für die Gegner-KI. */
  estimate(attSide: number, move: MoveDef): { dmg: number; eff: number; fieldMul: number; note?: string } {
    const a = this.sides[attSide];
    const d = this.sides[1 - attSide];
    if (move.kind === 'status' || move.power <= 0) return { dmg: 0, eff: 1, fieldMul: 1 };
    const phys = move.kind === 'phys';
    let A = (phys ? a.stats.atk : a.stats.mys) * stageMul(phys ? a.stages.atk : a.stages.mys);
    const D = (phys ? d.stats.def : d.stats.mys) * stageMul(phys ? d.stages.def : d.stages.mys);
    if (phys && a.mon.status === 'brand') A *= 0.7;
    const aEl = SPECIES[a.mon.species].elements;
    const dEl = SPECIES[d.mon.species].elements;
    const eff = effectiveness(move.element, dEl);
    const stab = aEl.includes(move.element) ? 1.5 : 1;
    let fieldMul = 1;
    let note: string | undefined;
    const el = move.element;
    const dFloat = !!SPECIES[d.mon.species].floats;
    if (!dFloat) {
      if (d.tile === 'wet' && el === 'funke') {
        fieldMul *= 1.5;
        note = 'Die Pfütze leitet den Strom!';
      } else if (d.tile === 'wet' && el === 'glut') {
        fieldMul *= 0.7;
        note = 'Das Wasser dämpft die Flammen.';
      } else if (d.tile === 'overgrown' && el === 'glut') {
        fieldMul *= 1.3;
        note = 'Das Dickicht fängt Feuer!';
      } else if ((d.tile === 'frozen' || d.tile === 'snow') && el === 'frost') {
        fieldMul *= 1.2;
        note = 'Die Kälte des Bodens verstärkt den Frost!';
      } else if (d.tile === 'rubble' && (el === 'sturm' || el === 'erde')) {
        fieldMul *= 1.25;
        note = 'Das Geröll wird mitgerissen!';
      }
    }
    if (a.tile === 'overgrown' && el === 'flora') {
      fieldMul *= 1.2;
      note = note ?? 'Das Dickicht nährt die Attacke!';
    } else if (a.tile === 'burning' && el === 'glut') {
      fieldMul *= 1.2;
      note = note ?? 'Die Flammen ringsum lodern mit!';
    } else if (a.tile === 'wet' && el === 'flut') {
      fieldMul *= 1.15;
      note = note ?? 'Die Pfütze speist die Flut!';
    }
    const base = ((0.4 * a.mon.level + 2) * move.power * (A / Math.max(1, D))) / 50 + 2;
    return { dmg: base * stab * eff * fieldMul, eff, fieldMul, note };
  }

  chooseEnemyMove(): string {
    const s = this.sides[1];
    const foe = this.sides[0];
    const moves = s.mon.moves.map((m) => MOVES[m]).filter(Boolean);
    if (!moves.length) return 'rempler';
    const hpFrac = s.mon.hp / s.stats.hp;
    return rng.weighted(moves, (m) => {
      if (m.kind === 'status') {
        if (m.heal) return hpFrac < 0.4 ? 60 : hpFrac < 0.7 ? 8 : 0.5;
        if (m.status) return foe.mon.status ? 0.5 : 22;
        if (m.stage) {
          const who = m.stage.who === 'self' ? s : foe;
          const cur = who.stages[m.stage.stat];
          return Math.abs(cur) >= 2 ? 1 : 14;
        }
        return 5;
      }
      const est = this.estimate(1, m);
      return 10 + est.dmg * (est.dmg >= foe.mon.hp ? 3 : 1);
    }).id;
  }

  /** Führt eine komplette Runde aus. */
  runTurn(pAction: Action, eAction: Action): BattleEvent[] {
    this.events = [];
    this.turn++;
    const order = this.order(pAction, eAction);
    for (const side of order) {
      const action = side === 0 ? pAction : eAction;
      if (action.type !== 'move') continue;
      if (this.sides[0].mon.hp <= 0 || this.sides[1].mon.hp <= 0) break;
      if (side === 1 && this.surprise && this.turn === 1) {
        this.msg(`${this.sides[1].name} ist überrumpelt und kann nicht reagieren!`);
        continue;
      }
      this.execMove(side, MOVES[action.id] ?? MOVES.rempler);
    }
    this.endOfTurn();
    for (const s of this.sides) s.flinch = false;
    return this.events;
  }

  private order(p: Action, e: Action): number[] {
    const pr = (a: Action) => (a.type === 'move' ? (MOVES[a.id]?.prio ?? 0) : 5);
    const pp = pr(p);
    const ep = pr(e);
    if (pp !== ep) return pp > ep ? [0, 1] : [1, 0];
    const ps = this.speed(0);
    const es = this.speed(1);
    if (ps === es) return rng.chance(0.5) ? [0, 1] : [1, 0];
    return ps > es ? [0, 1] : [1, 0];
  }

  private execMove(side: number, move: MoveDef): void {
    const a = this.sides[side];
    const d = this.sides[1 - side];
    // Status, die den Zug verhindern
    if (a.mon.status === 'schlaf') {
      if (a.mon.statusTurns <= 0) {
        a.mon.status = null;
        this.emit({ t: 'statusEnd', side, status: 'schlaf' });
        this.msg(`${a.name} wacht auf!`);
      } else {
        a.mon.statusTurns--;
        this.msg(`${a.name} schläft tief und fest.`);
        return;
      }
    }
    if (a.mon.status === 'starre') {
      if (a.mon.statusTurns <= 0 || a.tile === 'burning' || move.element === 'glut') {
        a.mon.status = null;
        this.emit({ t: 'statusEnd', side, status: 'starre' });
        this.msg(`${a.name} taut auf!`);
      } else {
        a.mon.statusTurns--;
        this.msg(`${a.name} ist starr vor Frost.`);
        return;
      }
    }
    if (a.mon.status === 'laehmung' && rng.chance(0.25)) {
      this.msg(`${a.name} ist gelähmt und kann sich nicht rühren!`);
      return;
    }
    if (a.flinch) {
      this.msg(`${a.name} schreckt zurück!`);
      return;
    }

    this.emit({ t: 'use', side, move: move.id });

    // Treffer?
    const targetsFoe = move.kind !== 'status' || !!move.status || move.stage?.who === 'foe';
    if (targetsFoe && move.acc < 100 + 1) {
      const accMul = stageMul(a.stages.acc);
      if (rng.next() * 100 >= move.acc * accMul) {
        this.emit({ t: 'miss', side });
        this.msg(`Die Attacke von ${a.name} geht daneben!`);
        return;
      }
    }

    if (move.kind !== 'status') {
      const est = this.estimate(side, move);
      if (est.eff === 0) {
        this.msg('Es hat keine Wirkung …');
        return;
      }
      const critChance = move.crit ? 1 / 5 : 1 / 16;
      const crit = rng.chance(critChance);
      let dmg = est.dmg * (crit ? 1.5 : 1) * rng.range(0.88, 1);
      let note = est.note;
      // Gegen Baum/Fels schleudern
      if (move.knock && d.nearProp && !SPECIES[d.mon.species].floats) {
        dmg *= 1.3;
        note = d.nearProp === 'tree' ? `${d.name} kracht gegen einen Baum!` : `${d.name} prallt gegen einen Felsen!`;
        this.emit({ t: 'prop', side: 1 - side, kind: d.nearProp, result: d.nearProp === 'rock' && move.power >= 85 ? 'break' : 'shake' });
        if (d.nearProp === 'rock' && move.power >= 85) d.nearProp = null;
      }
      const amount = Math.max(1, Math.floor(dmg));
      const dealt = Math.min(d.mon.hp, amount);
      d.mon.hp -= dealt;
      this.emit({ t: 'hit', side: 1 - side, dmg: dealt, hp: d.mon.hp, eff: est.eff, crit, move: move.id, note });
      if (crit) this.msg('Ein Volltreffer!');
      if (est.eff > 1) this.msg('Das ist sehr effektiv!');
      else if (est.eff < 1) this.msg('Das ist nicht sehr effektiv …');
      if (note) this.msg(note);
      if (move.drain && dealt > 0 && a.mon.hp > 0) {
        const heal = Math.min(a.stats.hp - a.mon.hp, Math.max(1, Math.floor(dealt * move.drain)));
        if (heal > 0) {
          a.mon.hp += heal;
          this.emit({ t: 'heal', side, amount: heal, hp: a.mon.hp });
          this.msg(`${a.name} saugt Kraft auf.`);
        }
      }
      // Glut taut eingefrorene Ziele auf
      if (move.element === 'glut' && d.mon.status === 'starre') {
        d.mon.status = null;
        this.emit({ t: 'statusEnd', side: 1 - side, status: 'starre' });
        this.msg(`${d.name} taut auf!`);
      }
    } else {
      if (move.heal) {
        const heal = Math.min(a.stats.hp - a.mon.hp, Math.floor(a.stats.hp * move.heal));
        if (heal > 0) {
          a.mon.hp += heal;
          this.emit({ t: 'heal', side, amount: heal, hp: a.mon.hp });
          this.msg(`${a.name} erholt sich.`);
        } else if (!move.cure || !a.mon.status) {
          this.msg(`${a.name} ist bereits bei voller Kraft.`);
        }
      }
      if (move.cure && a.mon.status) {
        const st = a.mon.status;
        a.mon.status = null;
        this.emit({ t: 'statusEnd', side, status: st });
        this.msg(`${a.name} ist von ${STATUS_INFO[st].name} geheilt.`);
      }
    }

    // Zusatzeffekte
    if (d.mon.hp > 0 && move.status && rng.chance(move.status.chance)) {
      this.applyStatus(1 - side, move.status.s, move.kind === 'status');
    }
    if (move.stage && rng.chance(move.stage.chance ?? 1)) {
      const tSide = move.stage.who === 'self' ? side : 1 - side;
      if (this.sides[tSide].mon.hp > 0) this.applyStage(tSide, move.stage.stat, move.stage.n);
    }
    if (move.field && rng.chance(move.field.chance ?? 1)) {
      const on = move.field.on ?? 'foe';
      if (on === 'foe' || on === 'both') this.applyField(1 - side, move.field.action, move.element);
      if (on === 'self' || on === 'both') this.applyField(side, move.field.action, move.element);
    }
    if (d.mon.hp <= 0) {
      this.emit({ t: 'faint', side: 1 - side });
      this.msg(`${d.name} ist besiegt!`);
    }
  }

  applyStatus(side: number, st: Status, announceFail: boolean): boolean {
    const s = this.sides[side];
    const els = SPECIES[s.mon.species].elements;
    const immune =
      (st === 'brand' && els.includes('glut')) ||
      (st === 'starre' && els.includes('frost')) ||
      (st === 'laehmung' && els.includes('funke')) ||
      (st === 'schlaf' && els.includes('flora')) ||
      (st === 'gift' && els.includes('schatten'));
    if (s.mon.status || immune) {
      if (announceFail) this.msg(immune ? `${s.name} ist dagegen gefeit!` : 'Es schlägt fehl!');
      return false;
    }
    s.mon.status = st;
    s.mon.statusTurns = st === 'schlaf' ? rng.int(1, 3) : st === 'starre' ? rng.int(1, 2) : 0;
    this.emit({ t: 'status', side, status: st });
    const texts: Record<Status, string> = {
      brand: 'steht in Brand!',
      gift: 'wurde vergiftet!',
      laehmung: 'ist gelähmt!',
      schlaf: 'schläft ein!',
      starre: 'erstarrt zu Eis!',
    };
    this.msg(`${s.name} ${texts[st]}`);
    return true;
  }

  private applyStage(side: number, stat: StatKey, n: number): void {
    const s = this.sides[side];
    const before = s.stages[stat];
    const after = Math.max(-6, Math.min(6, before + n));
    if (after === before) {
      this.msg(`${STAT_NAMES[stat]} von ${s.name} kann sich nicht weiter ändern.`);
      return;
    }
    s.stages[stat] = after;
    this.emit({ t: 'stage', side, stat, n: after - before });
    const amount = Math.abs(n) >= 2 ? ' stark' : '';
    this.msg(`${STAT_NAMES[stat]} von ${s.name} ${n > 0 ? 'steigt' : 'sinkt'}${amount}!`);
  }

  private setTile(side: number, to: FieldState, cause: Element | 'time', text?: string): void {
    const s = this.sides[side];
    if (s.tile === to) return;
    const from = s.tile;
    s.tile = to;
    s.tileTurns = to === 'burning' ? 3 : 0;
    this.emit({ t: 'field', side, from, to, cause });
    if (text) this.msg(text);
  }

  private baseTile(s: Side): FieldState {
    return s.base === 'snow' ? 'bare' : s.base;
  }

  /** Geländeveränderung durch eine Attacke. */
  applyField(side: number, action: NonNullable<MoveDef['field']>['action'], el: Element): void {
    const s = this.sides[side];
    const t = s.tile;
    const where = side === 0 ? 'auf deiner Seite' : 'unter dem Gegner';
    switch (action) {
      case 'ignite':
        if (t === 'grass' || t === 'overgrown') this.setTile(side, 'burning', el, `Der Boden ${where} steht in Flammen!`);
        else if (t === 'wet') this.setTile(side, this.baseTile(s), el, 'Die Pfütze verdampft zischend.');
        else if (t === 'frozen' || t === 'snow') this.setTile(side, 'wet', el, `Eis und Schnee ${where} schmelzen zu Pfützen.`);
        else if (t === 'burning') s.tileTurns = 3;
        if (s.nearProp === 'tree' && (t === 'grass' || t === 'overgrown') && rng.chance(0.5)) {
          this.emit({ t: 'prop', side, kind: 'tree', result: 'burn' });
          this.msg('Die Flammen greifen auf einen Baum über!');
          s.nearProp = null;
        }
        break;
      case 'wet':
      case 'flood':
        if (t === 'burning') this.setTile(side, 'wet', el, `Das Wasser löscht die Flammen ${where}.`);
        else if (t === 'frozen' || t === 'snow') {
          if (action === 'flood') this.setTile(side, 'wet', el, `Die Flut spült den Schnee ${where} fort.`);
        } else if (t !== 'wet') this.setTile(side, 'wet', el, `Der Boden ${where} ist durchnässt.`);
        break;
      case 'freeze':
        if (t === 'wet') this.setTile(side, 'frozen', el, `Die Pfütze ${where} gefriert zu Glatteis!`);
        else if (t === 'burning') this.setTile(side, 'burnt', el, `Der Frost erstickt die Flammen ${where}.`);
        else if (t !== 'frozen' && t !== 'snow') this.setTile(side, 'snow', el, `Schnee bedeckt den Boden ${where}.`);
        break;
      case 'grow':
        if (t === 'grass' || t === 'burnt' || t === 'bare' || t === 'wet' || t === 'rubble') this.setTile(side, 'overgrown', el, `Dichtes Grün überwuchert den Boden ${where}.`);
        break;
      case 'rubble':
        if (t !== 'rubble') this.setTile(side, 'rubble', el, `Felsnadeln und Geröll bleiben ${where} zurück.`);
        break;
      case 'quake':
        if (t === 'burning') this.setTile(side, 'burnt', el, `Aufgeworfene Erde erstickt die Flammen ${where}.`);
        else if (t === 'frozen') this.setTile(side, 'rubble', el, `Das Eis ${where} zerspringt!`);
        else if (t === 'overgrown') this.setTile(side, this.baseTile(s), el, `Das Dickicht ${where} wird entwurzelt.`);
        if (s.nearProp === 'rock') {
          this.emit({ t: 'prop', side, kind: 'rock', result: 'break' });
          this.msg('Ein Felsen in der Nähe zerbirst!');
          s.nearProp = null;
          if (s.tile !== 'rubble' && s.tile !== 'wet') this.setTile(side, 'rubble', el);
        }
        break;
      case 'gust': {
        const o = this.sides[1 - side];
        if (t === 'burning') {
          if (o.tile === 'grass' || o.tile === 'overgrown') this.setTile(1 - side, 'burning', el, 'Der Wind trägt die Flammen weiter!');
          else s.tileTurns = 3;
        } else if (o.tile === 'burning' && (t === 'grass' || t === 'overgrown')) {
          this.setTile(side, 'burning', el, 'Der Wind trägt die Flammen weiter!');
        } else if (t === 'snow') this.setTile(side, this.baseTile(s), el, `Der Wind fegt den Schnee ${where} fort.`);
        break;
      }
      case 'dry':
        if (t === 'frozen' || t === 'snow') this.setTile(side, 'wet', el, `Das Licht schmilzt das Eis ${where}.`);
        else if (t === 'wet') this.setTile(side, this.baseTile(s), el, `Die Pfütze ${where} verdunstet.`);
        break;
    }
  }

  private endOfTurn(): void {
    for (let side = 0; side < 2; side++) {
      const s = this.sides[side];
      if (s.mon.hp <= 0) continue;
      const els = SPECIES[s.mon.species].elements;
      const floats = !!SPECIES[s.mon.species].floats;
      // Status-Schaden
      if (s.mon.status === 'brand' || s.mon.status === 'gift') {
        const dmg = Math.min(s.mon.hp, Math.max(1, Math.floor(s.stats.hp / (s.mon.status === 'brand' ? 16 : 10))));
        s.mon.hp -= dmg;
        this.emit({ t: 'chip', side, dmg, hp: s.mon.hp, cause: s.mon.status });
        this.msg(`${s.name} leidet unter ${STATUS_INFO[s.mon.status].name}.`);
      }
      // Gelände
      if (s.mon.hp > 0 && s.tile === 'burning' && !els.includes('glut') && !floats) {
        const dmg = Math.min(s.mon.hp, Math.max(1, Math.floor(s.stats.hp / 12)));
        s.mon.hp -= dmg;
        this.emit({ t: 'chip', side, dmg, hp: s.mon.hp, cause: 'feld' });
        this.msg(`${s.name} wird von den Flammen am Boden versengt!`);
      }
      if (s.mon.hp > 0 && s.tile === 'overgrown' && els.includes('flora') && s.mon.hp < s.stats.hp) {
        const heal = Math.min(s.stats.hp - s.mon.hp, Math.max(1, Math.floor(s.stats.hp / 16)));
        s.mon.hp += heal;
        this.emit({ t: 'heal', side, amount: heal, hp: s.mon.hp });
        this.msg(`${s.name} schöpft Kraft aus dem Dickicht.`);
      }
      if (s.mon.hp <= 0) {
        this.emit({ t: 'faint', side });
        this.msg(`${s.name} ist besiegt!`);
      }
    }
    // Feuer brennt aus
    for (let side = 0; side < 2; side++) {
      const s = this.sides[side];
      if (s.tile === 'burning') {
        s.tileTurns--;
        if (s.tileTurns <= 0) this.setTile(side, 'burnt', 'time', side === 0 ? 'Das Feuer auf deiner Seite brennt aus.' : 'Das Feuer unter dem Gegner brennt aus.');
      }
    }
  }
}
