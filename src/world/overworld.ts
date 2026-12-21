// Oberwelt: Steuerung, Figuren, frei umherlaufende Runlinge mit eigenem Verhalten,
// Interaktionen, Hüter-Blickkontakt und Story-Auslöser.
import { audio } from '../core/audio';
import { input } from '../core/input';
import { rng } from '../core/rng';
import { runBattle } from '../battle/scene';
import { captureSequence } from '../battle/capture';
import { ITEMS } from '../data/items';
import { GEN_SPAWNS, SPECIES, artId } from '../data/species';
import { NPCS, TRIGGERS, refreshQuests, riftInteract, stallShop, questActive, type NpcDef } from '../data/story';
import { game } from '../game/game';
import { makeMon, monName, type Mon } from '../game/monster';
import { addItem, addMon, firstAlive, flag, itemCount, markSeen } from '../game/state';
import { openPauseMenu } from '../ui/screens';
import { ui } from '../ui/ui';
import { Actor, makeCreatureActor, makeHumanActor } from './actors';
import { runAim } from './aim';
import { G, P, W, H, ZONES, Z } from './world';

export interface Npc {
  def: NpcDef;
  actor: Actor;
  present: boolean;
}

type RoamState = 'idle' | 'walk' | 'alert' | 'flee' | 'chase' | 'curious' | 'stun';

export interface Roamer {
  actor: Actor;
  mon: Mon;
  zone: number;
  state: RoamState;
  timer: number;
  tx: number;
  tz: number;
  homeX: number;
  homeZ: number;
  temperament: string;
  /** Hat den Spieler bemerkt. */
  aware: boolean;
  cooldown: number;
  special?: string;
}

const THROWABLES = ['siegelstein', 'grosssiegel', 'meistersiegel', 'partner'];

export class Overworld {
  npcs: Npc[] = [];
  roamers: Roamer[] = [];
  private spawnTimer = 2;
  private triggerCooldown = 0;
  private stepTimer = 0;
  private interactTarget: (() => Promise<void>) | null = null;
  private fadeTimer = 0;
  follower: Actor | null = null;
  private trail: [number, number][] = [];
  private followerSpecies = '';

  init(): void {
    for (const def of NPCS) {
      const actor = makeHumanActor(def.look);
      actor.facing = def.face ?? Math.PI / 2;
      game.addActor(actor);
      this.npcs.push({ def, actor, present: false });
    }
    this.refreshNpcs();
    game.updaters.push((dt) => this.update(dt));
  }

  /** Nach Laden/Neustart: Welt bevölkern. */
  populate(): void {
    for (const r of [...this.roamers]) this.removeRoamer(r);
    for (const zd of ZONES) for (let i = 0; i < zd.population; i++) this.spawnIn(zd.id, false);
    this.refreshSpecials();
    this.refreshNpcs();
  }

  npc(id: string): Npc | undefined {
    return this.npcs.find((n) => n.def.id === id && n.present);
  }

  refreshNpcs(): void {
    for (const n of this.npcs) {
      const p = n.def.pos(game.state);
      n.present = !!p;
      n.actor.visible = !!p;
      if (p) {
        const [fx, fz] = game.world.findFree(p[0], p[1], 3);
        n.actor.setPos(fx, fz);
        n.actor.facing = n.def.face ?? Math.PI / 2;
      }
      this.updateMarker(n);
    }
  }

  private updateMarker(n: Npc): void {
    if (!n.present) return;
    let m = n.def.marker?.(game.state) ?? '';
    if (n.def.trainer && !game.state.defeatedTrainers.includes(n.def.trainer.id)) m = '';
    n.actor.emote(m);
  }

  // ───────────── Wilde Runlinge ─────────────

  private randomSpot(zid: number, minPlayerDist: number): [number, number] | null {
    const zd = ZONES[zid];
    const [x0, z0, x1, z1] = zd.rect;
    const w = game.world;
    for (let tries = 0; tries < 40; tries++) {
      const x = rng.int(x0, x1);
      const z = rng.int(z0, z1);
      if (!w.inb(x, z)) continue;
      const i = w.idx(x, z);
      if (w.zone[i] !== zid || !w.reach[i] || w.tileBlocked(x, z, true)) continue;
      const g = w.ground[i];
      if (g === G.PATH || g === G.PLAZA || g === G.RUIN || g === G.RUNE || g === G.PLANKS || g === G.DIRT) continue;
      if (Math.hypot(x + 0.5 - game.player.x, z + 0.5 - game.player.z) < minPlayerDist) continue;
      return [x + 0.5, z + 0.5];
    }
    return null;
  }

  private spawnIn(zid: number, awayFromPlayer: boolean): void {
    const zd = ZONES[zid];
    if (!zd.spawns.length) return;
    const spot = this.randomSpot(zid, awayFromPlayer ? 17 : 7);
    if (!spot) return;
    const pool = [...zd.spawns, ...(GEN_SPAWNS[zid] ?? [])];
    const species = rng.weighted(pool, (s) => s[1])[0];
    const alpha = rng.chance(0.045);
    const level = rng.int(zd.levels[0], zd.levels[1]) + (alpha ? 4 : 0);
    this.addRoamer(makeMon(species, level, alpha ? { alpha: true } : {}), spot[0], spot[1], zid);
  }

  addRoamer(mon: Mon, x: number, z: number, zid: number, special?: string): Roamer {
    const sp = SPECIES[mon.species];
    const actor = makeCreatureActor(artId(mon.species), sp.scale * (mon.alpha ? 1.45 : 1), !!sp.floats);
    actor.setPos(x, z);
    actor.facing = rng.range(0, Math.PI * 2);
    actor.animTime = rng.range(0, 5);
    if (mon.alpha) actor.tint.setRGB(1.0, 0.72, 0.72);
    game.addActor(actor);
    const r: Roamer = {
      actor, mon, zone: zid, state: 'idle', timer: rng.range(0.5, 4), tx: x, tz: z, homeX: x, homeZ: z,
      temperament: mon.alpha ? 'aggressiv' : sp.temperament, aware: false, cooldown: 0, special,
    };
    if (special?.startsWith('herd')) actor.emote('quest');
    this.roamers.push(r);
    return r;
  }

  removeRoamer(r: Roamer): void {
    const i = this.roamers.indexOf(r);
    if (i >= 0) this.roamers.splice(i, 1);
    game.removeActor(r.actor);
  }

  /** Quest-/Sonderwesen je nach Spielstand. */
  refreshSpecials(): void {
    const has = (id: string) => this.roamers.some((r) => r.special === id);
    const herd: [number, number][] = [[40.5, 86.5], [62.5, 66.5], [66.5, 86.5]];
    herd.forEach((p, i) => {
      const id = 'herd' + i;
      if (questActive('sq_herde', 0) && !flag(game.state, id) && !has(id)) {
        const [x, z] = game.world.findFree(p[0], p[1]);
        const r = this.addRoamer(makeMon('wuschel', 4), x, z, Z.WIESEN, id);
        r.temperament = 'ruhig';
      }
    });
    if (!flag(game.state, 'alpha_moos_done') && !has('alpha_moos')) {
      const [x, z] = game.world.findFree(100.5, 80.5);
      const r = this.addRoamer(makeMon('dornspinner', 14, { alpha: true }), x, z, Z.MOOS, 'alpha_moos');
      r.temperament = 'aggressiv';
    }
    if (flag(game.state, 'game_complete') && !flag(game.state, 'storm_done') && !has('storm')) {
      const [x, z] = game.world.findFree(65.5, 10.5);
      this.addRoamer(makeMon('gewittrich', 30, { alpha: true }), x, z, Z.FROST, 'storm');
    }
  }

  private inTallGrass(x: number, z: number): boolean {
    const w = game.world;
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (!w.inb(tx, tz)) return false;
    const p = w.prop[w.idx(tx, tz)];
    return p === P.TALLGRASS || p === P.REED;
  }

  private moveActor(a: Actor, dx: number, dz: number, dist: number, r = 0.3): boolean {
    const w = game.world;
    const nx = a.x + dx * dist;
    const nz = a.z + dz * dist;
    if (w.canStand(nx, nz, r)) {
      a.x = nx;
      a.z = nz;
      return true;
    }
    if (w.canStand(nx, a.z, r)) {
      a.x = nx;
      return true;
    }
    if (w.canStand(a.x, nz, r)) {
      a.z = nz;
      return true;
    }
    return false;
  }

  private updateRoamer(r: Roamer, dt: number, canReact: boolean): void {
    const a = r.actor;
    const pl = game.player;
    const dx = pl.x - a.x;
    const dz = pl.z - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 34) {
      a.moving = false;
      return;
    }
    r.cooldown = Math.max(0, r.cooldown - dt);
    const sneaking = input.down('run');
    // Wahrnehmung
    if (canReact && !r.aware && r.cooldown <= 0 && !r.special?.startsWith('herd')) {
      let range = r.mon.alpha ? 7.5 : 5.2;
      if (this.inTallGrass(pl.x, pl.z)) range *= 0.55;
      if (sneaking) range *= 0.55;
      // Rücken: Wesen sieht schlechter nach hinten
      const fx = Math.cos(a.facing);
      const fz = Math.sin(a.facing);
      const front = dist > 0.01 ? (fx * dx + fz * dz) / dist : 1;
      if (front < -0.2) range *= 0.45;
      else if (front < 0.4) range *= 0.8;
      if (dist < range && game.state.party.length > 0) {
        r.aware = true;
        r.state = 'alert';
        r.timer = 0.55;
        a.faceTo(pl.x, pl.z);
        a.emote('!');
        audio.sfx('alert');
        markSeen(game.state, r.mon.species);
      }
    }
    switch (r.state) {
      case 'idle':
        a.moving = false;
        r.timer -= dt;
        if (r.timer <= 0) {
          const an = rng.range(0, Math.PI * 2);
          const d = rng.range(1, 3.5);
          r.tx = r.homeX + Math.cos(an) * d;
          r.tz = r.homeZ + Math.sin(an) * d;
          r.state = 'walk';
          r.timer = rng.range(1.5, 4);
        }
        break;
      case 'walk': {
        const ddx = r.tx - a.x;
        const ddz = r.tz - a.z;
        const d = Math.hypot(ddx, ddz);
        r.timer -= dt;
        if (d < 0.2 || r.timer <= 0) {
          r.state = 'idle';
          r.timer = rng.range(1.2, 4.5);
          break;
        }
        a.facing = Math.atan2(ddz, ddx);
        a.moving = true;
        if (!this.moveActor(a, ddx / d, ddz / d, 1.1 * dt)) {
          r.state = 'idle';
          r.timer = rng.range(0.5, 2);
        }
        break;
      }
      case 'alert':
        a.moving = false;
        a.faceTo(pl.x, pl.z);
        r.timer -= dt;
        if (r.timer <= 0) {
          a.emote('');
          if (r.temperament === 'scheu') {
            r.state = 'flee';
            r.timer = 3.5;
          } else if (r.temperament === 'aggressiv') {
            r.state = 'chase';
            r.timer = 6.5;
          } else if (r.temperament === 'neugierig') {
            r.state = 'curious';
            r.timer = 6;
          } else {
            r.state = 'idle';
            r.timer = 2;
            r.aware = false;
            r.cooldown = 5;
          }
        }
        break;
      case 'flee': {
        r.timer -= dt;
        a.moving = true;
        const d = dist || 1;
        a.facing = Math.atan2(-dz, -dx);
        if (!this.moveActor(a, -dx / d, -dz / d, 3.7 * dt)) {
          // seitlich ausweichen
          this.moveActor(a, -dz / d, dx / d, 3.2 * dt);
        }
        if (r.timer <= 0 || dist > 13) {
          r.state = 'idle';
          r.timer = 2;
          r.aware = false;
          r.cooldown = 3;
          r.homeX = a.x;
          r.homeZ = a.z;
        }
        break;
      }
      case 'chase': {
        r.timer -= dt;
        a.moving = true;
        const d = dist || 1;
        a.facing = Math.atan2(dz, dx);
        if (!this.moveActor(a, dx / d, dz / d, (r.mon.alpha ? 4.4 : 3.5) * dt)) this.moveActor(a, -dz / d, dx / d, 2.5 * dt);
        if (r.timer <= 0 || dist > 12) {
          r.state = 'idle';
          r.timer = 2;
          r.aware = false;
          r.cooldown = 4;
          a.emote('dots');
          window.setTimeout(() => a.emote(r.special?.startsWith('herd') ? 'quest' : ''), 1200);
        }
        break;
      }
      case 'curious': {
        r.timer -= dt;
        a.faceTo(pl.x, pl.z);
        const d = dist || 1;
        if (dist > 2.6) {
          a.moving = true;
          this.moveActor(a, dx / d, dz / d, 1.8 * dt);
        } else a.moving = false;
        if (r.timer <= 0 || dist > 11) {
          r.state = 'idle';
          r.timer = 2;
          r.aware = false;
          r.cooldown = 6;
          r.homeX = a.x;
          r.homeZ = a.z;
        }
        break;
      }
      case 'stun':
        a.moving = false;
        r.timer -= dt;
        if (r.timer <= 0) {
          r.state = 'idle';
          r.timer = 1;
        }
        break;
    }
  }

  // ───────────── Bewegung & Interaktion ─────────────

  teleportPlayer(x: number, z: number): void {
    game.player.setPos(x, z);
    this.trail = [];
    if (this.follower) this.follower.setPos(x, z + 0.6);
    game.aimExploreCam();
    game.cam.snap();
    const zid = game.world.zoneAt(x, z);
    if (zid) game.setZone(zid, false);
  }

  /** Lässt eine Figur geradlinig zu einem Punkt laufen. */
  async walkActor(a: Actor, x: number, z: number, speed: number): Promise<void> {
    const sx = a.x;
    const sz = a.z;
    const d = Math.hypot(x - sx, z - sz);
    if (d < 0.05) return;
    a.faceTo(x, z);
    a.moving = true;
    await game.tween(d / speed, (t) => a.setPos(sx + (x - sx) * t, sz + (z - sz) * t), (t) => t);
    a.moving = false;
  }

  private updateFollower(dt: number): void {
    const lead = firstAlive(game.state);
    const want = lead ? lead.species : '';
    if (want !== this.followerSpecies) {
      if (this.follower) game.removeActor(this.follower);
      this.follower = null;
      this.followerSpecies = want;
      if (want) {
        const sp = SPECIES[want];
        this.follower = makeCreatureActor(artId(want), Math.min(1.5, sp.scale * 0.8), !!sp.floats);
        this.follower.setPos(game.player.x, game.player.z + 0.7);
        game.addActor(this.follower);
        this.trail = [];
      }
    }
    const f = this.follower;
    if (!f) return;
    f.visible = game.mode === 'explore' || game.mode === 'busy' || game.mode === 'aim';
    const pl = game.player;
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(last[0] - pl.x, last[1] - pl.z) > 0.15) this.trail.push([pl.x, pl.z]);
    // Dem Pfad mit Abstand folgen
    let moved = false;
    while (this.trail.length > 9) {
      const [tx, tz] = this.trail[0];
      const d = Math.hypot(tx - f.x, tz - f.z);
      const step = 7 * dt;
      if (d <= step) {
        f.setPos(tx, tz);
        this.trail.shift();
      } else {
        f.faceTo(tx, tz);
        f.setPos(f.x + ((tx - f.x) / d) * step, f.z + ((tz - f.z) / d) * step);
        moved = true;
        break;
      }
      moved = true;
    }
    f.moving = moved;
    if (!moved) f.faceTo(pl.x, pl.z);
  }

  private findInteraction(): { label: string; run: () => Promise<void> } | null {
    const pl = game.player;
    let best: { label: string; run: () => Promise<void>; d: number } | null = null;
    const consider = (x: number, z: number, range: number, label: string, run: () => Promise<void>) => {
      const d = Math.hypot(x - pl.x, z - pl.z);
      if (d > range) return;
      // leicht bevorzugt, was vor der Figur liegt
      const front = (Math.cos(pl.facing) * (x - pl.x) + Math.sin(pl.facing) * (z - pl.z)) / (d || 1);
      const score = d - front * 0.4;
      if (!best || score < best.d) best = { label, run, d: score };
    };
    for (const n of this.npcs) {
      if (!n.present || (!n.def.talk && !n.def.trainer)) continue;
      consider(n.actor.x, n.actor.z, 1.5, 'Sprechen', () => this.talkTo(n));
    }
    for (const o of game.objects) {
      if (o.kind === 'well') consider(o.x, o.z, 1.9, 'Runenbrunnen', () => this.useRest(o.x, o.z + 1.6, 'Du trinkst vom Runenbrunnen. Dein Team ist vollständig geheilt.'));
      else if (o.kind === 'campfire') consider(o.x, o.z, 1.7, 'Rasten', () => this.useRest(o.x, o.z + 1.4, 'Ihr wärmt euch am Rastfeuer. Dein Team ist vollständig geheilt.'));
      else if (o.kind === 'rift') consider(o.x, o.z, 2.2, 'Riss untersuchen', () => riftInteract(o.index));
      else if (o.kind === 'stall') consider(o.x, o.z + 0.6, 1.9, 'Handeln', () => stallShop(o.index));
      else if (o.kind === 'sign') consider(o.x, o.z, 1.4, 'Lesen', () => ui.say(o.text ?? ''));
    }
    for (const r of this.roamers) {
      if (!r.special?.startsWith('herd')) continue;
      consider(r.actor.x, r.actor.z, 1.7, 'Wuschel ansprechen', async () => {
        r.actor.emote('heart');
        audio.sfx('heal');
        await ui.say('Das Wuschel trägt ein Glöckchen von Hof Hinnerk. Es stupst dich an und trottet brav heimwärts.');
        game.state.flags[r.special!] = true;
        game.state.flags.herdFound = Number(game.state.flags.herdFound ?? 0) + 1;
        this.removeRoamer(r);
        refreshQuests();
      });
    }
    return best;
  }

  private async useRest(x: number, z: number, text: string): Promise<void> {
    audio.sfx('heal');
    ui.flash('#d8f0ff', 0.5);
    const saved = game.rest(...game.world.findFree(x, z));
    await ui.say(text + (saved ? '\nSpielstand gespeichert.' : ''));
  }

  private async talkTo(n: Npc): Promise<void> {
    n.actor.faceTo(game.player.x, game.player.z);
    game.player.faceTo(n.actor.x, n.actor.z);
    const tr = n.def.trainer;
    if (tr) {
      if (!game.state.defeatedTrainers.includes(tr.id)) await this.trainerEncounter(n);
      else await ui.talk(n.def.name, ...tr.after);
    } else if (n.def.talk) await n.def.talk(n);
    n.actor.facing = n.def.face ?? Math.PI / 2;
    this.refreshNpcs();
    refreshQuests();
  }

  private async trainerEncounter(n: Npc): Promise<void> {
    const tr = n.def.trainer!;
    if (!firstAlive(game.state)) return;
    await ui.talk(n.def.name, ...tr.intro);
    const dx = n.actor.x - game.player.x;
    const dz = n.actor.z - game.player.z;
    const d = Math.hypot(dx, dz) || 1;
    const foe: [number, number] = [game.player.x + (dx / d) * 4.6, game.player.z + (dz / d) * 4.6];
    const result = await runBattle({ kind: 'trainer', enemies: tr.team.map(([s, l]) => makeMon(s, l)), foePos: foe, trainerName: n.def.name, canFlee: false, canCatch: false, music: tr.music ?? 'battle', reward: tr.reward });
    if (result === 'win') {
      game.state.defeatedTrainers.push(tr.id);
      await ui.talk(n.def.name, ...tr.lose);
    }
  }

  private checkTrainerSight(): Npc | null {
    const pl = game.player;
    for (const n of this.npcs) {
      const tr = n.def.trainer;
      if (!tr || !n.present || game.state.defeatedTrainers.includes(tr.id)) continue;
      const dx = pl.x - n.actor.x;
      const dz = pl.z - n.actor.z;
      const d = Math.hypot(dx, dz);
      if (d > (tr.sight ?? 4) || d < 0.01) continue;
      const front = (Math.cos(n.actor.facing) * dx + Math.sin(n.actor.facing) * dz) / d;
      if (front < 0.45) continue;
      if (!game.world.lineClear(n.actor.x, n.actor.z, pl.x, pl.z)) continue;
      return n;
    }
    return null;
  }

  /** Niederlage: zurück zum letzten Rastplatz. */
  async whiteout(): Promise<void> {
    await game.tween(0.6, (t) => ui.setFade(t));
    const lost = Math.floor(game.state.money * 0.1);
    game.state.money -= lost;
    for (const m of game.state.party) {
      m.hp = Math.max(1, m.hp);
    }
    game.rest(game.state.respawn[0], game.state.respawn[1]);
    this.teleportPlayer(game.state.respawn[0], game.state.respawn[1]);
    for (const r of this.roamers) {
      r.aware = false;
      r.state = 'idle';
      r.cooldown = 4;
      r.actor.emote(r.special?.startsWith('herd') ? 'quest' : '');
    }
    await game.tween(0.6, (t) => ui.setFade(1 - t));
    await ui.say(`Dein Team war am Ende seiner Kräfte. Du hast dich zum letzten Rastplatz gerettet${lost > 0 ? ` und unterwegs ${lost} Taler verloren` : ''}.`);
  }

  // ───────────── Wurf ─────────────

  cycleThrowable(): void {
    const st = game.state;
    const avail = THROWABLES.filter((t) => t === 'partner' || itemCount(st, t) > 0);
    const i = avail.indexOf(st.throwable);
    st.throwable = avail[(i + 1) % avail.length] ?? 'partner';
    audio.sfx('move');
  }

  private async doThrow(): Promise<void> {
    const st = game.state;
    if (!firstAlive(st)) return;
    if (st.throwable !== 'partner' && itemCount(st, st.throwable) <= 0) {
      const other = THROWABLES.find((t) => t !== 'partner' && itemCount(st, t) > 0);
      st.throwable = other ?? 'partner';
    }
    const item = st.throwable;
    const targets = this.roamers.filter((r) => !r.special?.startsWith('herd') && r.actor.dist(game.player) < 26).map((r) => ({ actor: r.actor, radius: Math.max(0.7, r.actor.height * 0.45), name: (r.mon.alpha ? 'Alpha-' : '') + monName(r.mon) + ' St. ' + r.mon.level, ref: r }));
    game.mode = 'aim';
    const res = await runAim({ targets, item, label: item === 'partner' ? `Gefährte: ${monName(firstAlive(st)!)}` : `${ITEMS[item].name} ×${itemCount(st, item)}`, canSwap: true });
    game.mode = 'explore';
    if (res.cancelled) return;
    const usedItem = res.item;
    const hitRoamer = res.hit ? this.roamers.find((r) => r.actor === res.hit) ?? null : null;
    if (usedItem === 'partner') {
      // Gefährten werfen → Kampf mit dem getroffenen/nächsten Wesen
      let target = hitRoamer;
      if (!target) {
        let bd = 3.4;
        for (const r of this.roamers) {
          if (r.special?.startsWith('herd')) continue;
          const d = Math.hypot(r.actor.x - res.x, r.actor.z - res.z);
          if (d < bd) {
            bd = d;
            target = r;
          }
        }
      }
      if (!target) {
        ui.toast('Kein wilder Runling in der Nähe des Wurfs.');
        return;
      }
      await game.run(() => this.wildBattle(target!, !!hitRoamer && !target!.aware));
      return;
    }
    addItem(st, usedItem, -1);
    if (!hitRoamer) {
      game.fx.burst('shard', { x: res.x, y: res.y + 0.2, z: res.z }, 6, { speed: 2.5, up: 2, life: 0.5, size: 0.25, color: '#9ad8ff', gravity: 9 });
      audio.sfx('fail');
      ui.toast('Daneben! Der Siegelstein zerspringt.');
      // Schreckhafte Wesen in der Nähe fliehen
      for (const r of this.roamers) {
        if (Math.hypot(r.actor.x - res.x, r.actor.z - res.z) < 3.5 && !r.aware && !r.special?.startsWith('herd')) {
          r.aware = true;
          r.state = 'alert';
          r.timer = 0.4;
          r.actor.emote('!');
        }
      }
      return;
    }
    await game.run(async () => {
      const r = hitRoamer;
      markSeen(st, r.mon.species);
      const unaware = !r.aware;
      const context = unaware ? (res.back ? 2.3 : 1.5) : r.state === 'chase' ? 0.55 : 0.85;
      r.state = 'stun';
      r.timer = 99;
      r.actor.emote('');
      if (unaware && res.back) ui.toast('Rückentreffer! Der Runling hat nichts bemerkt.', 2);
      else if (res.quality > 1) ui.toast('Volltreffer!', 1.5);
      const ok = await captureSequence(r.actor, r.mon, { stone: ITEMS[usedItem].value, hit: res.quality, context }, usedItem);
      if (ok) {
        await this.onCaught(r);
      } else {
        r.aware = true;
        r.actor.emote('!');
        audio.sfx('alert');
        if (r.temperament === 'scheu') {
          r.state = 'flee';
          r.timer = 4;
          ui.toast(`${monName(r.mon)} hat sich befreit und flieht!`);
        } else {
          ui.toast(`${monName(r.mon)} hat sich befreit – es greift an!`);
          await game.wait(0.5);
          await this.wildBattle(r, false);
        }
      }
    });
  }

  private async onCaught(r: Roamer): Promise<void> {
    const boxed = addMon(game.state, r.mon);
    const sp = SPECIES[r.mon.species];
    await ui.say(`${monName(r.mon)}${sp.formName ? ' (' + sp.formName + ')' : ''} hat den Bund mit dir geschlossen!${boxed ? '\nDein Team ist voll – es wartet im Lager auf dich.' : ''}`);
    this.afterRoamerGone(r);
    this.removeRoamer(r);
    refreshQuests();
  }

  private afterRoamerGone(r: Roamer): void {
    if (r.special === 'alpha_moos') game.state.flags.alpha_moos_done = true;
    if (r.special === 'storm') game.state.flags.storm_done = true;
  }

  async wildBattle(r: Roamer, surprise: boolean): Promise<void> {
    r.state = 'stun';
    r.timer = 9999;
    r.actor.emote('');
    const result = await runBattle({ kind: 'wild', enemies: [r.mon], foePos: [r.actor.x, r.actor.z], roamerActor: r.actor, surprise, canFlee: true, canCatch: true, prefix: r.mon.alpha ? 'Alpha-' : 'Wildes ' });
    if (result === 'win' || result === 'caught') {
      this.afterRoamerGone(r);
      this.removeRoamer(r);
    } else if (result === 'flee') {
      r.state = 'idle';
      r.timer = 3;
      r.aware = false;
      r.cooldown = 7;
      r.actor.visible = true;
    } else {
      // Niederlage: Wesen erholt sich
      r.mon.hp = Math.max(r.mon.hp, 1);
      r.state = 'idle';
      r.timer = 3;
      r.aware = false;
      r.cooldown = 6;
      r.actor.visible = true;
    }
    refreshQuests();
  }

  // ───────────── Hauptupdate ─────────────

  update(dt: number): void {
    if (!game.started) return;
    const explore = game.mode === 'explore' && !ui.busy;
    const live = explore || game.mode === 'aim';
    // Wilde Runlinge leben auch beim Zielen weiter
    if (live) for (const r of this.roamers) this.updateRoamer(r, dt, game.mode === 'explore' || game.mode === 'aim');
    else for (const r of this.roamers) r.actor.moving = false;
    this.updateFollower(dt);
    if (!explore) {
      if (game.mode !== 'aim') game.player.moving = false;
      ui.interactEl.style.display = 'none';
      return;
    }
    const pl = game.player;
    // Bewegung
    let ax = input.axisX();
    let az = input.axisY();
    const len = Math.hypot(ax, az);
    if (len > 0.15) {
      if (len > 1) {
        ax /= len;
        az /= len;
      }
      const sneaking = input.down('run');
      const speed = sneaking ? 2.3 : 4.7;
      pl.facing = Math.atan2(az, ax);
      pl.moving = true;
      const w = game.world;
      const nx = pl.x + ax * speed * dt;
      const nz = pl.z + az * speed * dt;
      if (w.canStand(nx, pl.z)) pl.x = nx;
      if (w.canStand(pl.x, nz)) pl.z = nz;
      // Figuren blockieren
      for (const n of this.npcs) {
        if (!n.present) continue;
        const d = Math.hypot(pl.x - n.actor.x, pl.z - n.actor.z);
        if (d < 0.62 && d > 0.001) {
          pl.x = n.actor.x + ((pl.x - n.actor.x) / d) * 0.62;
          pl.z = n.actor.z + ((pl.z - n.actor.z) / d) * 0.62;
        }
      }
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = sneaking ? 0.5 : 0.3;
        audio.sfx('step');
        if (this.inTallGrass(pl.x, pl.z)) game.fx.burst('leaf', { x: pl.x, y: game.world.heightAt(pl.x, pl.z) + 0.3, z: pl.z }, 2, { speed: 1.2, up: 1.4, life: 0.5, size: 0.22, color: '#6cc24a', gravity: 5, spin: 5 });
      }
    } else pl.moving = false;

    // Zone
    const zid = game.world.zoneAt(pl.x, pl.z);
    if (zid && zid !== game.zone) {
      game.setZone(zid);
      refreshQuests();
    }

    // Bäume südlich der Figur ausblenden (Sicht)
    this.fadeTimer -= dt;
    if (this.fadeTimer <= 0) {
      this.fadeTimer = 0.2;
      game.view.restoreProps();
      game.view.hideProps((x, z, type) => (type === P.TREE || type === P.TREE2 || type === P.PINE || type === P.SNOWPINE || type === P.DEADTREE) && ((Math.abs(x - pl.x) < 2.1 && z > pl.z + 0.4 && z < pl.z + 5.2) || (Math.abs(x - pl.x) < 13 && z >= pl.z + 1.3 && z < pl.z + 12)));
    }

    // Berührung mit wilden Runlingen
    for (const r of this.roamers) {
      if (r.state === 'stun' || r.special?.startsWith('herd')) continue;
      const d = r.actor.dist(pl);
      if (d < 0.55 + r.actor.width * 0.28 && firstAlive(game.state)) {
        markSeen(game.state, r.mon.species);
        void game.run(() => this.wildBattle(r, false));
        return;
      }
    }

    // Hüter-Blickkontakt
    if (firstAlive(game.state)) {
      const tn = this.checkTrainerSight();
      if (tn) {
        void game.run(async () => {
          pl.moving = false;
          tn.actor.emote('!');
          audio.sfx('alert');
          await game.wait(0.6);
          tn.actor.emote('');
          const dx = pl.x - tn.actor.x;
          const dz = pl.z - tn.actor.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.8) await this.walkActor(tn.actor, tn.actor.x + (dx / d) * (d - 1.5), tn.actor.z + (dz / d) * (d - 1.5), 3);
          pl.faceTo(tn.actor.x, tn.actor.z);
          await this.trainerEncounter(tn);
          this.refreshNpcs();
          refreshQuests();
        });
        return;
      }
    }

    // Story-Auslöser
    this.triggerCooldown -= dt;
    if (this.triggerCooldown <= 0) {
      for (const t of TRIGGERS) {
        if (pl.x >= t.rect[0] && pl.x <= t.rect[2] && pl.z >= t.rect[1] && pl.z <= t.rect[3] && t.when(game.state)) {
          this.triggerCooldown = 1.5;
          pl.moving = false;
          void game.run(async () => {
            await t.run();
            this.refreshNpcs();
            refreshQuests();
            this.triggerCooldown = 2.5;
          });
          return;
        }
      }
    }

    // Interaktion
    const it = this.findInteraction();
    if (it) {
      ui.interactEl.style.display = 'block';
      ui.interactEl.innerHTML = `<kbd>E</kbd> ${it.label}`;
      if (input.consume('a')) {
        pl.moving = false;
        ui.interactEl.style.display = 'none';
        void game.run(async () => {
          await it.run();
          this.refreshNpcs();
          this.refreshSpecials();
          refreshQuests();
        });
        return;
      }
    } else ui.interactEl.style.display = 'none';

    if (input.consume('swap')) this.cycleThrowable();
    if (input.consume('throw') && game.state.party.length > 0) {
      pl.moving = false;
      void this.doThrow();
      return;
    }
    if (input.consume('menu')) {
      pl.moving = false;
      void game.run(() => openPauseMenu());
      return;
    }

    // Nachschub an wilden Runlingen
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 5;
      for (const zd of ZONES) {
        if (!zd.population) continue;
        const n = this.roamers.filter((r) => r.zone === zd.id && !r.special).length;
        if (n < zd.population) this.spawnIn(zd.id, true);
      }
    }
  }
}

export const overworld = new Overworld();
export { W, H };
