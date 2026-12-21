// Kampfszene: findet direkt in der Oberwelt statt. Kamera schwenkt zur Seitenansicht,
// Attacken verändern das echte Gelände (Brand, Pfützen, Eis, Bewuchs, Geröll, Bäume, Felsen).
import * as THREE from 'three';
import { audio } from '../core/audio';
import { rng } from '../core/rng';
import { ELEMENT_INFO, effectiveness } from '../data/elements';
import { ITEMS } from '../data/items';
import { MOVES, STATUS_INFO } from '../data/moves';
import { SPECIES, artId } from '../data/species';
import { ease, game } from '../game/game';
import { calcStats, evolve, gainXp, maxHp, monName, xpForLevel, xpReward, type Mon } from '../game/monster';
import { addItem, addMon, firstAlive, itemCount, markCaught, markSeen } from '../game/state';
import { chooseMon, useItemOn } from '../ui/screens';
import { ui } from '../ui/ui';
import { makeCreatureActor, type Actor } from '../world/actors';
import { runAim, sealActor } from '../world/aim';
import { overworld } from '../world/overworld';
import { G, P, S } from '../world/world';
import { playMoveAnim } from './anims';
import { captureSequence } from './capture';
import { BattleCore, FIELD_NAMES, type Action, type BattleEvent, type FieldState, type SideEnv } from './core';

export interface BattleSetup {
  kind: 'wild' | 'trainer';
  enemies: Mon[];
  foePos: [number, number];
  roamerActor?: Actor;
  trainerName?: string;
  surprise?: boolean;
  canFlee: boolean;
  canCatch: boolean;
  music?: string;
  prefix?: string;
  reward?: number;
  legendary?: boolean;
}

export type BattleResult = 'win' | 'lose' | 'flee' | 'caught';

const FIELD_TO_S: Record<FieldState, number> = {
  grass: S.NONE, bare: S.NONE, overgrown: S.OVERGROWN, burning: S.BURNING, burnt: S.BURNT, wet: S.WET, frozen: S.FROZEN, rubble: S.RUBBLE, snow: S.SNOWED,
};

const TREES: number[] = [P.TREE, P.TREE2, P.PINE, P.SNOWPINE];
const ROCKS: number[] = [P.ROCK, P.BIGROCK, P.ASHROCK];

interface Env extends SideEnv {
  propTile: [number, number] | null;
}

/** Liest das Gelände an einer Position aus der Welt. */
export function envAt(x: number, z: number): Env {
  const w = game.world;
  const tx = Math.floor(x);
  const tz = Math.floor(z);
  const i = w.idx(Math.max(0, Math.min(111, tx)), Math.max(0, Math.min(95, tz)));
  const g = w.ground[i];
  const st = w.state[i];
  const pr = w.prop[i];
  const base = g === G.GRASS || g === G.FOREST ? 'grass' : g === G.SNOW ? 'snow' : 'bare';
  let tile: FieldState = base;
  if (st === S.BURNING) tile = 'burning';
  else if (st === S.BURNT) tile = 'burnt';
  else if (st === S.WET) tile = 'wet';
  else if (st === S.FROZEN) tile = 'frozen';
  else if (st === S.OVERGROWN) tile = 'overgrown';
  else if (st === S.RUBBLE) tile = 'rubble';
  else if (st === S.SNOWED) tile = 'snow';
  else if (g === G.ICE) tile = 'frozen';
  else if (pr === P.TALLGRASS || pr === P.REED) tile = 'overgrown';
  else {
    // Ufer: nasser Boden
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (w.inb(tx + dx, tz + dz) && w.ground[w.idx(tx + dx, tz + dz)] === G.WATER) tile = 'wet';
    }
  }
  let nearProp: Env['nearProp'] = null;
  let propTile: [number, number] | null = null;
  let best = 2.4;
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (!w.inb(tx + dx, tz + dz)) continue;
      const p = w.prop[w.idx(tx + dx, tz + dz)];
      const d = Math.hypot(tx + dx + 0.5 - x, tz + dz + 0.5 - z);
      if (d >= best) continue;
      if (TREES.includes(p)) {
        best = d;
        nearProp = 'tree';
        propTile = [tx + dx, tz + dz];
      } else if (ROCKS.includes(p)) {
        best = d;
        nearProp = 'rock';
        propTile = [tx + dx, tz + dz];
      }
    }
  }
  return { tile, base, nearProp, propTile };
}

export async function runBattle(setup: BattleSetup): Promise<BattleResult> {
  const b = new Battle(setup);
  return b.run();
}

class Battle {
  private core!: BattleCore;
  private actors: [Actor | null, Actor | null] = [null, null];
  private pos: [THREE.Vector2, THREE.Vector2] = [new THREE.Vector2(), new THREE.Vector2()];
  private envs: [Env, Env];
  private active: Mon;
  private enemyIdx = 0;
  private toEvolve = new Set<Mon>();
  private participants = new Set<Mon>();
  private perp = new THREE.Vector2();
  private dir = new THREE.Vector2();
  private fleeTries = 0;
  private prevMode = game.mode;
  private ownedEnemyActors: Actor[] = [];
  private hiddenActors: Actor[] = [];

  constructor(private setup: BattleSetup) {
    this.active = firstAlive(game.state)!;
    this.envs = [envAt(0, 0), envAt(0, 0)];
  }

  private get enemy(): Mon {
    return this.setup.enemies[this.enemyIdx];
  }

  private name(side: number): string {
    return this.core.sides[side].name;
  }

  // ───────────── Aufbau ─────────────

  private layout(): [number, number] {
    const w = game.world;
    const pl = game.player;
    const [ex, ez] = w.findFree(this.setup.foePos[0], this.setup.foePos[1], 4);
    let dx = ex - pl.x;
    let dz = ez - pl.z;
    let len = Math.hypot(dx, dz);
    if (len < 0.4) {
      dx = Math.cos(pl.facing);
      dz = Math.sin(pl.facing);
      len = 1;
    }
    dx /= len;
    dz /= len;
    this.dir.set(dx, dz);
    this.pos[1].set(ex, ez);
    const [ax, az] = w.findFree(ex - dx * 4.8, ez - dz * 4.8, 3);
    this.pos[0].set(ax, az);
    // tatsächliche Achse
    const ddx = ex - ax;
    const ddz = ez - az;
    const dl = Math.hypot(ddx, ddz) || 1;
    this.dir.set(ddx / dl, ddz / dl);
    const stand = w.findFree(ax - this.dir.x * 2.1, az - this.dir.y * 2.1, 3);
    // Kameraseite: die mit weniger Felsen/Häusern im Blick; bei Gleichstand Süden
    this.perp.set(-this.dir.y, this.dir.x);
    const mx = (ax + ex) / 2;
    const mz = (az + ez) / 2;
    const cost = (s: number) => {
      let n = 0;
      for (let k = 1.5; k <= 9; k += 1.5) {
        const tx = Math.floor(mx + this.perp.x * s * k - this.dir.x * 1.6 * (k / 9));
        const tz = Math.floor(mz + this.perp.y * s * k - this.dir.y * 1.6 * (k / 9));
        if (!w.inb(tx, tz)) { n += 3; continue; }
        const pr = w.prop[w.idx(tx, tz)];
        if (pr === P.CLIFF || pr === P.HOUSE || pr === P.PILLAR) n += 3;
        else if (!w.zone[w.idx(tx, tz)]) n += 1;
      }
      return n - this.perp.y * s * 0.5;
    };
    if (cost(-1) < cost(1)) this.perp.multiplyScalar(-1);
    // Steht der eigene Runling links im Bild?
    ui.battleEl.classList.toggle('flip', !(this.perp.y * this.dir.x - this.perp.x * this.dir.y > 0));
    return stand;
  }

  private setCamera(snapAfter = false): void {
    const mx = (this.pos[0].x + this.pos[1].x) / 2;
    const mz = (this.pos[0].y + this.pos[1].y) / 2;
    const y = Math.max(game.world.heightAt(mx, mz), game.world.heightAt(this.pos[0].x, this.pos[0].y), game.world.heightAt(this.pos[1].x, this.pos[1].y));
    game.cam.tLook.set(mx, y + 1.0, mz);
    game.cam.tPos.set(mx + this.perp.x * 8.6 - this.dir.x * 1.6, y + 4.4, mz + this.perp.y * 8.6 - this.dir.y * 1.6);
    game.cam.tFov = 40;
    game.cam.rate = 4.5;
    if (snapAfter) game.cam.snap();
  }

  private hideOccluders(): void {
    const mx = (this.pos[0].x + this.pos[1].x) / 2;
    const mz = (this.pos[0].y + this.pos[1].y) / 2;
    game.view.restoreProps();
    game.view.hideProps((x, z, type) => {
      if (!TREES.includes(type) && type !== P.DEADTREE && type !== P.BIGROCK) return false;
      const rx = x - mx;
      const rz = z - mz;
      const side = rx * this.perp.x + rz * this.perp.y;
      const along = rx * this.dir.x + rz * this.dir.y;
      return side > 0.9 && side < 11 && Math.abs(along) < 7;
    });
  }

  private info(side: number) {
    const s = this.core.sides[side];
    const sp = SPECIES[s.mon.species];
    const chips = sp.elements.map((e) => `<span class="chip" style="background:${ELEMENT_INFO[e].dark}">${ELEMENT_INFO[e].name}</span>`).join(' ');
    const lvl = s.mon.level;
    const xpFrac = side === 0 ? Math.max(0, Math.min(1, (s.mon.xp - xpForLevel(lvl)) / Math.max(1, xpForLevel(lvl + 1) - xpForLevel(lvl)))) : 0;
    return {
      name: s.name,
      level: lvl,
      hp: s.mon.hp,
      maxHp: s.stats.hp,
      status: s.mon.status ? STATUS_INFO[s.mon.status].short : '',
      statusColor: s.mon.status ? STATUS_INFO[s.mon.status].color : '#000',
      chips,
      xpFrac,
      field: FIELD_NAMES[s.tile],
      team: side === 1 && this.setup.kind === 'trainer' ? this.setup.enemies.map((m) => m.hp > 0) : side === 0 ? game.state.party.map((m) => m.hp > 0) : undefined,
      caught: side === 1 && game.state.caught.includes(s.mon.species),
    };
  }

  private refresh(): void {
    ui.setBattleBox(0, this.info(0));
    ui.setBattleBox(1, this.info(1));
  }

  private async sendOut(side: number, mon: Mon, thrown: boolean): Promise<void> {
    const sp = SPECIES[mon.species];
    const p = this.pos[side];
    if (thrown) {
      audio.sfx('throw');
      const stone = sealActor('partner', true);
      game.addActor(stone);
      const sx = game.player.x;
      const sz = game.player.z;
      await game.tween(0.32, (t) => {
        stone.setPos(sx + (p.x - sx) * t, sz + (p.y - sz) * t);
        stone.lift = 1.1 + Math.sin(t * Math.PI) * 1.4 - t * 1.0;
      }, ease.linear);
      game.removeActor(stone);
    }
    const actor = makeCreatureActor(artId(mon.species), sp.scale * (mon.alpha ? 1.45 : 1), !!sp.floats);
    actor.setPos(p.x, p.y);
    const o = this.pos[1 - side];
    actor.faceTo(o.x, o.y);
    actor.squash = 0.01;
    game.addActor(actor);
    this.actors[side] = actor;
    if (side === 1) this.ownedEnemyActors.push(actor);
    audio.sfx('light');
    game.fx.ring(p.x, p.y, side === 0 ? '#9ad8ff' : '#ff9a9a', 0.2, 1.8, 0.4);
    game.fx.burst('star', { x: p.x, y: game.world.heightAt(p.x, p.y) + 0.6, z: p.y }, 10, { speed: 3, life: 0.4, size: 0.26, color: '#ffffff', add: true });
    await game.tween(0.28, (t) => (actor.squash = Math.max(0.01, t)), ease.back);
    actor.squash = 1;
  }

  private async recall(side: number): Promise<void> {
    const a = this.actors[side];
    if (!a) return;
    audio.sfx('light');
    await game.tween(0.22, (t) => (a.squash = Math.max(0.01, 1 - t)));
    game.removeActor(a);
    this.actors[side] = null;
  }

  // ───────────── Ablauf ─────────────

  async run(): Promise<BattleResult> {
    const setup = this.setup;
    this.prevMode = game.mode;
    game.mode = 'battle';
    game.player.moving = false;
    ui.interactEl.style.display = 'none';
    ui.hud.style.display = 'none';
    audio.sfx('encounter');
    ui.flash('#ffffff', 0.35);
    audio.music(setup.music ?? 'battle');
    const stand = this.layout();
    this.hideOccluders();
    if (overworld.follower) overworld.follower.visible = false;
    {
      const mx = (this.pos[0].x + this.pos[1].x) / 2;
      const mz = (this.pos[0].y + this.pos[1].y) / 2;
      for (const r of overworld.roamers) {
        if (r.actor === setup.roamerActor || !r.actor.visible) continue;
        if (Math.hypot(r.actor.x - mx, r.actor.z - mz) < 8) {
          r.actor.visible = false;
          this.hiddenActors.push(r.actor);
        }
      }
    }
    // Spielfigur nimmt Aufstellung
    void overworld.walkActor(game.player, stand[0], stand[1], 7).then(() => game.player.faceTo(this.pos[1].x, this.pos[1].y));
    this.setCamera();
    this.envs = [envAt(this.pos[0].x, this.pos[0].y), envAt(this.pos[1].x, this.pos[1].y)];
    const prefix = setup.kind === 'trainer' ? 'Gegn. ' : setup.prefix ?? 'Wildes ';
    this.core = new BattleCore(this.active, this.enemy, [this.envs[0], this.envs[1]], prefix);
    this.core.surprise = !!setup.surprise;
    for (const m of setup.enemies) markSeen(game.state, m.species);
    ui.showBattle(true);
    ui.setBattleBox(0, null);
    ui.setBattleBox(1, null);

    if (setup.kind === 'wild' && setup.roamerActor) {
      const a = setup.roamerActor;
      a.visible = true;
      a.setPos(this.pos[1].x, this.pos[1].y);
      a.faceTo(this.pos[0].x, this.pos[0].y);
      a.moving = false;
      this.actors[1] = a;
      await game.wait(0.5);
      ui.setBattleBox(1, this.info(1));
      await ui.battleMsg(setup.legendary ? `${monName(this.enemy)} erhebt sich zur Prüfung!` : `${this.name(1)} stellt sich dir!`, 0.9);
    } else {
      await game.wait(0.4);
      await ui.battleMsg(`${setup.trainerName} fordert dich heraus!`, 0.9);
      await this.sendOut(1, this.enemy, false);
      ui.setBattleBox(1, this.info(1));
      await ui.battleMsg(`${setup.trainerName} schickt ${monName(this.enemy)}!`, 0.7);
    }
    await this.sendOut(0, this.active, true);
    this.participants.add(this.active);
    ui.setBattleBox(0, this.info(0));
    await ui.battleMsg(`Los, ${monName(this.active)}!`, 0.5);
    if (setup.surprise) await ui.battleMsg('Überraschungsangriff! Der Gegner ist überrumpelt.', 0.9);
    this.describeField();

    let result: BattleResult | null = null;
    while (!result) {
      this.refresh();
      const action = await this.chooseAction();
      result = await this.resolve(action);
    }
    await this.finish(result);
    return result;
  }

  private describeField(): void {
    const notes: string[] = [];
    for (let s = 0; s < 2; s++) {
      const t = this.core.sides[s].tile;
      if (t !== 'grass' && t !== 'bare') notes.push(`${s === 0 ? 'Dein Runling' : 'Der Gegner'} steht auf: ${FIELD_NAMES[t]}`);
    }
    if (notes.length) ui.toast(notes.join(' · '), 3.2);
  }

  private async chooseAction(): Promise<Action | { type: 'switch'; mon: Mon } | { type: 'item' } | { type: 'catch'; item: string } | { type: 'flee' }> {
    const st = game.state;
    let start = 0;
    for (;;) {
      ui.battlePrompt(`Was soll ${monName(this.active)} tun?`);
      const stones = ['siegelstein', 'grosssiegel', 'meistersiegel'].filter((s) => itemCount(st, s) > 0);
      const c = await ui.menu(
        [
          { label: 'Angriff' },
          { label: 'Siegelstein', disabled: !this.setup.canCatch || !stones.length, sub: this.setup.canCatch ? '×' + stones.reduce((n, s) => n + itemCount(st, s), 0) : '' },
          { label: 'Runlinge' },
          { label: 'Beutel' },
          { label: 'Flucht', disabled: !this.setup.canFlee },
        ],
        { cols: 2, cancel: false, parent: ui.battleEl, id: 'bact', start },
      );
      start = c;
      if (c === 0) {
        const mv = await this.chooseMove();
        if (mv) return { type: 'move', id: mv };
      } else if (c === 1) {
        let item = stones[0];
        if (stones.length > 1) {
          const k = await ui.menu(stones.map((s) => ({ label: ITEMS[s].name, sub: '×' + itemCount(st, s) })), { parent: ui.battleEl, style: { right: '20px', bottom: '96px', position: 'absolute' } });
          if (k < 0) continue;
          item = stones[k];
        }
        return { type: 'catch', item };
      } else if (c === 2) {
        const m = await chooseMon('Wen einwechseln?', (mon) => mon.hp > 0 && mon !== this.active);
        if (m) return { type: 'switch', mon: m };
      } else if (c === 3) {
        const used = await this.useBagItem();
        if (used) return { type: 'item' };
      } else if (c === 4) return { type: 'flee' };
    }
  }

  private async chooseMove(): Promise<string | null> {
    const moves = this.active.moves.map((m) => MOVES[m]).filter(Boolean);
    const info = document.createElement('div');
    info.className = 'win';
    info.id = 'bmoveinfo';
    info.style.display = 'block';
    ui.battleEl.appendChild(info);
    const foeEl = SPECIES[this.enemy.species].elements;
    const c = await ui.menu(
      moves.map((m) => ({ label: m.name, html: `<span class="chip" style="background:${ELEMENT_INFO[m.element].dark}">${ELEMENT_INFO[m.element].name}</span> ${m.name}`, sub: m.kind === 'status' ? 'Status' : 'Stärke ' + m.power })),
      {
        cols: 2,
        parent: ui.battleEl,
        id: 'bmoves',
        onFocus: (i) => {
          const m = moves[i];
          if (!m) return;
          let eff = '';
          if (m.kind !== 'status') {
            const e = effectiveness(m.element, foeEl);
            const est = this.core.estimate(0, m);
            eff = e > 1 ? ' · <b style="color:#8cf07a">sehr effektiv</b>' : e < 1 ? ' · <b style="color:#f0a07a">wenig effektiv</b>' : '';
            if (est.fieldMul > 1) eff += ' · <b style="color:#7ad8f0">Geländebonus</b>';
            else if (est.fieldMul < 1) eff += ' · <b style="color:#f0a07a">Geländemalus</b>';
          }
          info.innerHTML = `${m.kind === 'phys' ? 'Körperlich' : m.kind === 'myst' ? 'Mystisch' : 'Status'} · Genauigkeit ${m.acc}${eff}<br>${m.desc}`;
        },
      },
    );
    info.remove();
    return c >= 0 ? moves[c].id : null;
  }

  private async useBagItem(): Promise<boolean> {
    const st = game.state;
    const usable = Object.keys(st.items).filter((id) => ['heal', 'revive', 'cure'].includes(ITEMS[id]?.kind));
    if (!usable.length) {
      await ui.battleMsg('Im Beutel ist nichts, was jetzt hilft.', 0.8);
      return false;
    }
    const c = await ui.menu(usable.map((id) => ({ label: ITEMS[id].name, sub: '×' + st.items[id] })), { parent: ui.battleEl, title: 'Beutel', style: { right: '20px', bottom: '96px', position: 'absolute' } });
    if (c < 0) return false;
    const item = ITEMS[usable[c]];
    const mon = await chooseMon(`${item.name} für wen?`, (m) => (item.kind === 'revive' ? m.hp <= 0 : item.kind === 'cure' ? !!m.status && m.hp > 0 : m.hp > 0 && m.hp < maxHp(m)));
    if (!mon) return false;
    const msg = useItemOn(item.id, mon);
    if (!msg) return false;
    audio.sfx('heal');
    if (mon === this.active) {
      const a = this.actors[0];
      if (a) game.fx.burst('star', { x: a.x, y: game.world.heightAt(a.x, a.z) + 0.8, z: a.z }, 10, { speed: 2, up: 1.5, life: 0.6, size: 0.26, color: '#a0f090', add: true });
    }
    this.refresh();
    await ui.battleMsg(msg, 0.8);
    return true;
  }

  private enemyAction(): Action {
    return { type: 'move', id: this.core.chooseEnemyMove() };
  }

  private async resolve(action: Awaited<ReturnType<Battle['chooseAction']>>): Promise<BattleResult | null> {
    ui.battlePrompt('');
    if (action.type === 'flee') {
      const ps = this.core.speed(0);
      const es = this.core.speed(1);
      this.fleeTries++;
      if (rng.chance(ps >= es ? 0.95 : 0.5 + this.fleeTries * 0.18)) {
        audio.sfx('cancel');
        await ui.battleMsg('Du bist entkommen!', 0.8);
        return 'flee';
      }
      await ui.battleMsg('Die Flucht misslingt!', 0.7);
      await this.play(this.core.runTurn({ type: 'pass' }, this.enemyAction()));
    } else if (action.type === 'switch') {
      await ui.battleMsg(`${monName(this.active)}, komm zurück!`, 0.4);
      await this.recall(0);
      this.active = action.mon;
      this.participants.add(this.active);
      this.core.switchIn(0, this.active);
      await this.sendOut(0, this.active, true);
      this.refresh();
      await ui.battleMsg(`Los, ${monName(this.active)}!`, 0.4);
      await this.play(this.core.runTurn({ type: 'pass' }, this.enemyAction()));
    } else if (action.type === 'item') {
      this.core.refreshStats(0);
      await this.play(this.core.runTurn({ type: 'pass' }, this.enemyAction()));
    } else if (action.type === 'catch') {
      const caught = await this.tryCatch(action.item);
      if (caught === 'cancel') return null;
      if (caught === 'caught') return 'caught';
      await this.play(this.core.runTurn({ type: 'pass' }, this.enemyAction()));
    } else {
      await this.play(this.core.runTurn(action, this.enemyAction()));
    }
    return this.afterTurn();
  }

  private async afterTurn(): Promise<BattleResult | null> {
    // Gegner besiegt?
    if (this.enemy.hp <= 0) {
      await this.awardXp(this.enemy);
      if (this.enemyIdx < this.setup.enemies.length - 1) {
        this.enemyIdx++;
        this.core.switchIn(1, this.enemy);
        this.actors[1] = null;
        await this.sendOut(1, this.enemy, false);
        this.refresh();
        await ui.battleMsg(`${this.setup.trainerName} schickt ${monName(this.enemy)}!`, 0.7);
      } else return 'win';
    }
    // Eigener Runling besiegt?
    if (this.active.hp <= 0) {
      const a = this.actors[0];
      if (a) {
        game.removeActor(a);
        this.actors[0] = null;
      }
      if (!firstAlive(game.state)) return 'lose';
      let next: Mon | null = null;
      while (!next) next = await chooseMon('Wer kämpft weiter?', (m) => m.hp > 0);
      this.active = next;
      this.participants.add(next);
      this.core.switchIn(0, next);
      await this.sendOut(0, next, true);
      this.refresh();
      await ui.battleMsg(`Los, ${monName(next)}!`, 0.4);
    }
    return null;
  }

  // ───────────── Fangen im Kampf ─────────────

  private async tryCatch(item: string): Promise<'cancel' | 'caught' | 'failed'> {
    const foe = this.actors[1];
    if (!foe) return 'cancel';
    ui.showBattle(false);
    const baseX = foe.x;
    const baseZ = foe.z;
    const mon = this.enemy;
    const hpFrac = mon.hp / maxHp(mon);
    const still = mon.status === 'schlaf' || mon.status === 'starre';
    const amp = still ? 0 : (0.35 + hpFrac * 1.0) * (mon.status === 'laehmung' ? 0.5 : 1);
    let t = Math.random() * 6;
    const res = await runAim({
      targets: [{ actor: foe, radius: Math.max(0.7, foe.height * 0.45), name: this.name(1) }],
      item,
      faceTo: { x: baseX, z: baseZ },
      onFrame: (dt) => {
        t += dt * (1.6 + hpFrac * 1.4);
        const off = Math.sin(t) * amp + Math.sin(t * 2.3) * amp * 0.3;
        foe.setPos(baseX + this.perp.x * off, baseZ + this.perp.y * off);
        foe.moving = amp > 0.2;
        foe.facing = Math.atan2(game.player.z - foe.z, game.player.x - foe.x);
      },
    });
    foe.moving = false;
    this.hideOccluders();
    if (res.cancelled) {
      foe.setPos(baseX, baseZ);
      foe.faceTo(this.pos[0].x, this.pos[0].y);
      this.setCamera();
      ui.showBattle(true);
      this.refresh();
      return 'cancel';
    }
    addItem(game.state, item, -1);
    if (!res.hit) {
      foe.setPos(baseX, baseZ);
      foe.faceTo(this.pos[0].x, this.pos[0].y);
      this.setCamera();
      ui.showBattle(true);
      this.refresh();
      audio.sfx('fail');
      await ui.battleMsg('Daneben! Der Siegelstein zerspringt am Boden.', 0.9);
      return 'failed';
    }
    // Kamera auf das Ziel
    const gy = game.world.heightAt(foe.x, foe.z);
    game.cam.tLook.set(foe.x, gy + 0.8, foe.z);
    game.cam.tPos.set(foe.x + this.perp.x * 5.5 - this.dir.x * 2.5, gy + 3, foe.z + this.perp.y * 5.5 - this.dir.y * 2.5);
    game.cam.tFov = 38;
    if (res.quality > 1) ui.toast('Volltreffer!', 1.4);
    const ok = await captureSequence(foe, mon, { stone: ITEMS[item].value, hit: res.quality, context: 1 }, item);
    foe.setPos(baseX, baseZ);
    foe.faceTo(this.pos[0].x, this.pos[0].y);
    this.setCamera();
    ui.showBattle(true);
    this.refresh();
    if (ok) {
      const boxed = addMon(game.state, mon);
      const sp = SPECIES[mon.species];
      await ui.battleMsg(`${monName(mon)}${sp.formName ? ' (' + sp.formName + ')' : ''} hat den Bund mit dir geschlossen!`, 1.4);
      if (boxed) await ui.battleMsg('Dein Team ist voll – es wartet im Lager.', 1.0);
      return 'caught';
    }
    await ui.battleMsg(`${this.name(1)} hat sich befreit!`, 0.9);
    return 'failed';
  }

  // ───────────── Erfahrung ─────────────

  private async awardXp(defeated: Mon): Promise<void> {
    const base = xpReward(defeated, this.setup.kind === 'trainer');
    const party = game.state.party.filter((m) => m.hp > 0);
    for (const m of party) {
      const amount = this.participants.has(m) ? base : Math.max(1, Math.floor(base * 0.35));
      const events = gainXp(m, amount);
      if (m === this.active) {
        this.core.refreshStats(0);
        this.refresh();
        await ui.battleMsg(`${monName(m)} erhält ${amount} Erfahrung.`, 0.6);
      }
      for (const e of events) {
        if (e.type === 'level') {
          audio.sfx('levelup');
          if (m === this.active) {
            this.core.refreshStats(0);
            this.refresh();
            const a = this.actors[0];
            if (a) game.fx.burst('star', { x: a.x, y: game.world.heightAt(a.x, a.z) + 1, z: a.z }, 12, { speed: 2.5, up: 2, life: 0.7, size: 0.28, color: '#ffe27a', add: true });
          }
          await ui.battleMsg(`${monName(m)} erreicht Stufe ${e.level}!`, 0.8);
        } else if (e.type === 'move') {
          await ui.battleMsg(`${monName(m)} lernt ${MOVES[e.move!].name}!`, 0.9);
        } else if (e.type === 'movefull') {
          await this.learnPrompt(m, e.move!);
        } else if (e.type === 'evolve') {
          this.toEvolve.add(m);
        }
      }
    }
    if (party.length > 1) await ui.battleMsg('Der Rest des Teams lernt durch den Bund mit.', 0.5);
  }

  private async learnPrompt(m: Mon, moveId: string): Promise<void> {
    const mv = MOVES[moveId];
    await ui.battleMsg(`${monName(m)} möchte ${mv.name} lernen, kennt aber schon vier Attacken.`, 1.0);
    ui.battlePrompt(`Welche Attacke soll ${mv.name} (${ELEMENT_INFO[mv.element].name}${mv.power ? ', Stärke ' + mv.power : ''}) weichen?`);
    const c = await ui.menu(
      [...m.moves.map((id) => ({ label: MOVES[id].name, sub: MOVES[id].power ? 'Stärke ' + MOVES[id].power : 'Status' })), { label: `${mv.name} nicht lernen` }],
      { parent: ui.battleEl, cancel: false, style: { right: '20px', bottom: '96px', position: 'absolute' } },
    );
    if (c >= 0 && c < m.moves.length) {
      const old = MOVES[m.moves[c]].name;
      m.moves[c] = moveId;
      audio.sfx('item');
      await ui.battleMsg(`${monName(m)} vergisst ${old} und lernt ${mv.name}!`, 0.9);
    } else await ui.battleMsg(`${monName(m)} lernt ${mv.name} nicht.`, 0.6);
  }

  // ───────────── Ereignisse abspielen ─────────────

  private sidePos(side: number): THREE.Vector2 {
    return this.pos[side];
  }

  private async play(events: BattleEvent[]): Promise<void> {
    for (const e of events) {
      switch (e.t) {
        case 'msg':
          await ui.battleMsg(e.text, 0.8);
          break;
        case 'use': {
          const att = this.actors[e.side];
          const def = this.actors[1 - e.side];
          await ui.battleMsg(`${this.name(e.side)} setzt ${MOVES[e.move].name} ein!`, 0.3);
          if (att && def && att.visible) await playMoveAnim(e.move, att, def);
          break;
        }
        case 'miss': {
          const def = this.actors[1 - e.side];
          if (def) {
            const sx = def.x;
            const sz = def.z;
            await game.tween(0.25, (t) => def.setPos(sx + this.perp.x * Math.sin(t * Math.PI) * 0.7, sz + this.perp.y * Math.sin(t * Math.PI) * 0.7), ease.linear);
            def.setPos(sx, sz);
          }
          break;
        }
        case 'hit': {
          const a = this.actors[e.side];
          audio.sfx(e.crit ? 'crit' : e.eff < 1 ? 'weak' : 'hit');
          game.fx.shake(e.crit ? 0.4 : 0.2);
          if (a) {
            a.flash(0.4);
            const sx = a.x;
            const sz = a.z;
            const k = e.side === 1 ? 1 : -1;
            void game.tween(0.22, (t) => a.setPos(sx + this.dir.x * k * Math.sin(t * Math.PI) * 0.3, sz + this.dir.y * k * Math.sin(t * Math.PI) * 0.3), ease.linear).then(() => a.setPos(sx, sz));
          }
          this.refresh();
          await game.wait(0.45);
          break;
        }
        case 'field':
          this.applyField(e.side, e.to, e.from);
          this.refresh();
          await game.wait(0.35);
          break;
        case 'status': {
          const a = this.actors[e.side];
          if (a) {
            const c = STATUS_INFO[e.status].color;
            game.fx.burst(e.status === 'brand' ? 'flame' : e.status === 'starre' ? 'shard' : e.status === 'laehmung' ? 'bolt' : 'orb', { x: a.x, y: game.world.heightAt(a.x, a.z) + a.height * 0.6, z: a.z }, 8, { speed: 1.6, up: 1, life: 0.6, size: 0.3, color: c, add: true });
            a.emote(e.status === 'schlaf' ? 'z' : '');
            a.tint.set(e.status === 'starre' ? '#a8dcff' : e.status === 'brand' ? '#ffb090' : e.status === 'gift' ? '#d8a8f0' : e.status === 'laehmung' ? '#f0e890' : '#c8c8d8');
          }
          audio.sfx('debuff');
          this.refresh();
          break;
        }
        case 'statusEnd': {
          const a = this.actors[e.side];
          if (a) {
            a.emote('');
            a.tint.setRGB(1, 1, 1);
            if (this.core.sides[e.side].mon.alpha) a.tint.setRGB(1, 0.72, 0.72);
          }
          this.refresh();
          break;
        }
        case 'stage': {
          const a = this.actors[e.side];
          audio.sfx(e.n > 0 ? 'buff' : 'debuff');
          if (a) {
            const y = game.world.heightAt(a.x, a.z);
            for (let i = 0; i < 8; i++) game.fx.spawn('shard', a.x + (Math.random() - 0.5) * 1.2, y + (e.n > 0 ? 0.2 : 1.8), a.z + (Math.random() - 0.5) * 0.6, { vy: e.n > 0 ? 2.6 : -2.6, life: 0.55, size: 0.3, color: e.n > 0 ? '#ffd040' : '#6a8af0', add: true });
          }
          await game.wait(0.3);
          break;
        }
        case 'heal': {
          const a = this.actors[e.side];
          if (a) game.fx.burst('star', { x: a.x, y: game.world.heightAt(a.x, a.z) + 0.8, z: a.z }, 8, { speed: 1.5, up: 2, life: 0.6, size: 0.24, color: '#a0f090', add: true });
          this.refresh();
          await game.wait(0.4);
          break;
        }
        case 'chip': {
          const a = this.actors[e.side];
          if (a) {
            a.flash(0.25);
            if (e.cause === 'feld' || e.cause === 'brand') game.fx.burst('flame', { x: a.x, y: game.world.heightAt(a.x, a.z) + 0.5, z: a.z }, 6, { speed: 1.5, up: 2, life: 0.4, size: 0.4, color: '#ff8020', add: true });
            else game.fx.burst('orb', { x: a.x, y: game.world.heightAt(a.x, a.z) + 0.8, z: a.z }, 5, { speed: 1.2, up: 1, life: 0.5, size: 0.26, color: '#b060e0', add: true });
          }
          audio.sfx('weak');
          this.refresh();
          await game.wait(0.35);
          break;
        }
        case 'prop':
          await this.propEvent(e.side, e.kind, e.result);
          break;
        case 'faint': {
          const a = this.actors[e.side];
          audio.sfx('faint');
          if (a) {
            a.emote('');
            await game.tween(0.5, (t) => {
              a.squash = Math.max(0.01, 1 - t);
              a.lift = -t * 0.2;
            });
            a.visible = false;
            a.squash = 1;
            a.lift = 0;
            a.tint.setRGB(1, 1, 1);
          }
          this.refresh();
          break;
        }
      }
    }
  }

  /** Überträgt eine Geländeänderung in die echte Welt (Kacheln, Bewuchs, Effekte). */
  private applyField(side: number, to: FieldState, from: FieldState): void {
    const p = this.sidePos(side);
    const fx = game.fx;
    const y = game.world.heightAt(p.x, p.y) + 0.2;
    const tiles = game.view.setAreaState(p.x, p.y, 1.75, FIELD_TO_S[to]);
    if (from === 'burning' && to !== 'burning') for (const [tx, tz] of tiles) fx.stopFire(tx, tz);
    if (from === 'rubble' && to !== 'rubble') fx.clearSpikes(p.x, p.y, 2.6);
    const c = { x: p.x, y, z: p.y };
    switch (to) {
      case 'burning':
        audio.sfx('fire');
        for (const [tx, tz] of tiles) fx.fire(tx, tz);
        fx.burst('flame', c, 16, { speed: 3, up: 2.5, life: 0.6, size: 0.55, colors: ['#ffd040', '#ff6a20'], add: true });
        break;
      case 'burnt':
        fx.burst('smoke', c, 10, { speed: 1.5, up: 1.8, life: 1.1, size: 0.7, color: '#4a4448' });
        break;
      case 'wet':
        audio.sfx('water');
        fx.ring(p.x, p.y, '#8cd0ff', 0.3, 2.4, 0.5);
        fx.burst('drop', c, 14, { speed: 3, up: 3, life: 0.6, size: 0.26, colors: ['#4a96d4', '#c8ecff'], gravity: 10 });
        if (from === 'burning') fx.burst('smoke', c, 10, { speed: 1.5, up: 2.2, life: 1, size: 0.7, color: '#e0e0e8' });
        break;
      case 'frozen':
        audio.sfx('ice');
        fx.ring(p.x, p.y, '#c8f0ff', 0.3, 2.4, 0.5);
        fx.burst('shard', c, 12, { speed: 2.5, up: 2, life: 0.6, size: 0.3, color: '#c8f0ff', gravity: 7, spin: 8 });
        break;
      case 'snow':
        audio.sfx('ice');
        fx.burst('snow', c, 18, { speed: 2.5, up: 2, life: 0.9, size: 0.26, color: '#ffffff', gravity: 3 });
        break;
      case 'overgrown':
        audio.sfx('leaf');
        fx.ring(p.x, p.y, '#8cd850', 0.3, 2.4, 0.5);
        fx.burst('leaf', c, 16, { speed: 2.5, up: 2.5, life: 0.8, size: 0.3, colors: ['#8cd850', '#4ca040', '#f0a0b8'], gravity: 4, spin: 8 });
        break;
      case 'rubble':
        audio.sfx('rock');
        fx.rockSpikes(p.x, p.y, 7, this.envs[side].base === 'snow' ? '#b8c8d8' : '#8e897e', true);
        break;
      case 'grass':
      case 'bare':
        fx.burst('dust', c, 8, { speed: 2, up: 1, life: 0.6, size: 0.5, color: from === 'wet' ? '#e0e8f0' : '#b8a888' });
        break;
    }
  }

  private async propEvent(side: number, kind: 'tree' | 'rock', result: 'shake' | 'break' | 'burn'): Promise<void> {
    const tile = this.envs[side].propTile;
    if (!tile) return;
    const [tx, tz] = tile;
    const fx = game.fx;
    const y = game.world.heightAt(tx + 0.5, tz + 0.5);
    if (kind === 'tree' && result === 'shake') {
      audio.sfx('leaf');
      fx.shake(0.25);
      fx.burst('leaf', { x: tx + 0.5, y: y + 2.4, z: tz + 0.5 }, 22, { speed: 2.5, up: 0.5, life: 1.2, size: 0.3, colors: ['#8cd850', '#4ca040'], gravity: 3.5, spin: 8, ground: true });
      if (rng.chance(0.4)) {
        addItem(game.state, 'glimmbeere', 1);
        fx.burst('orb', { x: tx + 0.5, y: y + 2, z: tz + 0.5 }, 2, { speed: 0.8, life: 1, size: 0.24, color: '#ff5a7a', gravity: 8, ground: true });
        await ui.battleMsg('Eine Glimmbeere fällt aus der Baumkrone! Du hebst sie nach dem Kampf auf.', 0.9);
      }
    } else if (kind === 'tree' && result === 'burn') {
      audio.sfx('fire');
      fx.burst('flame', { x: tx + 0.5, y: y + 1.8, z: tz + 0.5 }, 26, { speed: 2.5, up: 2.5, life: 0.9, size: 0.7, colors: ['#ffd040', '#ff6a20', '#ff3a10'], add: true });
      fx.burst('smoke', { x: tx + 0.5, y: y + 2.5, z: tz + 0.5 }, 8, { speed: 1, up: 2, life: 1.4, size: 0.9, color: '#3a3438' });
      game.view.setProp(tx, tz, P.DEADTREE);
      this.envs[side].propTile = null;
    } else if (kind === 'rock') {
      audio.sfx('rock');
      fx.shake(0.4);
      fx.burst('rock', { x: tx + 0.5, y: y + 0.6, z: tz + 0.5 }, result === 'break' ? 16 : 6, { speed: 4, up: 3.5, life: 0.9, size: 0.34, color: '#9a948a', gravity: 11, spin: 9, ground: true });
      fx.burst('dust', { x: tx + 0.5, y: y + 0.4, z: tz + 0.5 }, 8, { speed: 2, up: 1, life: 0.8, size: 0.7, color: '#b8b0a0' });
      if (result === 'break') {
        game.view.setProp(tx, tz, P.NONE);
        game.view.setState(tx, tz, S.RUBBLE);
        this.envs[side].propTile = null;
      }
    }
    await game.wait(0.3);
  }

  // ───────────── Ende ─────────────

  private async finish(result: BattleResult): Promise<void> {
    const setup = this.setup;
    if (result === 'win') {
      audio.music('victory');
      if (setup.kind === 'trainer') {
        await ui.battleMsg(`${setup.trainerName} wurde besiegt!`, 1.0);
        if (setup.reward) {
          game.state.money += setup.reward;
          audio.sfx('coin');
          await ui.battleMsg(`Du erhältst ${setup.reward} Taler.`, 0.9);
        }
      }
    } else if (result === 'caught') {
      audio.music('victory');
      markCaught(game.state, this.enemy.species);
      await this.awardXp(this.enemy);
    } else if (result === 'lose') {
      await ui.battleMsg('Dein Team kann nicht mehr kämpfen …', 1.2);
    }
    // Status-Tönung zurücksetzen, eigene Kreatur einziehen
    await this.recall(0);
    for (const a of this.ownedEnemyActors) game.removeActor(a);
    const foe = setup.roamerActor;
    if (foe) {
      foe.emote('');
      foe.tint.setRGB(1, 1, 1);
      if (this.enemy.alpha) foe.tint.setRGB(1, 0.72, 0.72);
      if (result === 'flee' || result === 'lose') {
        foe.visible = true;
        foe.setPos(this.pos[1].x, this.pos[1].y);
      }
    }
    // Feuer brennt aus → verbrannte Erde bleibt in der Welt
    for (const [tx, tz] of game.fx.stopAllFires()) if (game.world.state[game.world.idx(tx, tz)] === S.BURNING) game.view.setState(tx, tz, S.BURNT);
    ui.showBattle(false);
    // Entwicklungen
    if (result === 'win' || result === 'caught') {
      for (const m of this.toEvolve) await this.evolveScene(m);
    }
    // nur vorübergehende Zustände enden mit dem Kampf
    for (const m of game.state.party) {
      if (m.status === 'schlaf' || m.status === 'starre') {
        m.status = null;
        m.statusTurns = 0;
      }
    }
    for (const a of this.hiddenActors) a.visible = true;
    game.view.restoreProps();
    game.cam.rate = 6;
    game.mode = this.prevMode === 'battle' ? 'explore' : this.prevMode;
    ui.hud.style.display = 'block';
    if (result === 'lose') await overworld.whiteout();
    audio.music(game.zoneMusic());
  }

  private async evolveScene(m: Mon): Promise<void> {
    const evo = SPECIES[m.species].evolve;
    if (!evo || m.level < evo.level || m.hp <= 0) return;
    const oldName = monName(m);
    const pl = game.player;
    const [x, z] = game.world.findFree(pl.x + this.dir.x * 2, pl.z + this.dir.y * 2, 3);
    const sp = SPECIES[m.species];
    const actor = makeCreatureActor(artId(m.species), sp.scale, !!sp.floats);
    actor.setPos(x, z);
    actor.faceTo(pl.x, pl.z);
    game.addActor(actor);
    const y = game.world.heightAt(x, z);
    game.cam.tLook.set(x, y + 1, z);
    game.cam.tPos.set(x + this.perp.x * 5, y + 2.8, z + this.perp.y * 5 + 0.01);
    ui.showBattle(true);
    ui.setBattleBox(0, null);
    ui.setBattleBox(1, null);
    await ui.battleMsg(`Was ist das? ${oldName} leuchtet auf …`, 1.0);
    audio.sfx('evolve');
    game.fx.pillar(x, z, '#fff6c0', 0.9, 6, 1.6);
    const em = game.fx.emit(1.4, 50, () => {
      const an = Math.random() * 6.28;
      game.fx.spawn('star', x + Math.cos(an) * 1.4, y + Math.random() * 2, z + Math.sin(an) * 1.4, { vx: -Math.cos(an) * 2, vz: -Math.sin(an) * 2, vy: 1, life: 0.6, size: 0.3, color: '#fff6c0', add: true });
    });
    actor.tint.setRGB(2, 2, 2);
    await game.tween(1.3, (t) => (actor.squash = 1 + Math.sin(t * Math.PI * 6) * 0.15 * (1 - t)));
    ui.flash('#ffffff', 0.5);
    evolve(m, evo.to);
    markCaught(game.state, m.species);
    const nsp = SPECIES[m.species];
    actor.setSheet((await import('../world/actors')).creatureSheet(artId(m.species)), nsp.scale);
    actor.floats = !!nsp.floats;
    actor.tint.setRGB(1, 1, 1);
    em.dead = true;
    game.fx.burst('star', { x, y: y + 1, z }, 24, { speed: 4, up: 1, life: 0.8, size: 0.34, color: '#ffe27a', add: true });
    await game.tween(0.3, (t) => (actor.squash = 0.6 + 0.4 * t), ease.back);
    audio.sfx('catch');
    await ui.battleMsg(`${oldName} hat sich zu ${monName(m)} entwickelt!`, 1.6);
    ui.showBattle(false);
    game.removeActor(actor);
    void calcStats;
  }
}
