// Wurfmechanik: Die Kamera schwenkt über die Schulter der Spielfigur, man zielt frei,
// lädt die Wurfkraft auf und sieht die Flugbahn. Gilt in der Oberwelt und im Kampf.
import * as THREE from 'three';
import { audio } from '../core/audio';
import { input } from '../core/input';
import { ITEMS } from '../data/items';
import { game } from '../game/game';
import { monName } from '../game/monster';
import { firstAlive, itemCount } from '../game/state';
import { getPC } from '../gfx/assets';
import { ui } from '../ui/ui';
import { makeObjectActor, type Actor } from './actors';
import { P } from './world';

export interface AimTarget {
  actor: Actor;
  radius: number;
  name: string;
}

export interface AimOpts {
  targets: AimTarget[];
  item: string;
  label?: string;
  canSwap?: boolean;
  /** Blickrichtung zu Beginn (Standard: nächstes Ziel oder aktuelle Blickrichtung). */
  faceTo?: { x: number; z: number };
  onFrame?: (dt: number) => void;
}

export interface AimResult {
  cancelled: boolean;
  hit: Actor | null;
  quality: number;
  back: boolean;
  x: number;
  y: number;
  z: number;
  item: string;
}

const GRAVITY = 13;
const TALL: number[] = [P.TREE, P.TREE2, P.PINE, P.SNOWPINE, P.DEADTREE, P.BIGROCK];
const SEAL_TIER: Record<string, number> = { siegelstein: 0, grosssiegel: 1, meistersiegel: 2, partner: 0 };

export function sealActor(item: string, open = false): Actor {
  const tier = SEAL_TIER[item] ?? 0;
  const a = makeObjectActor('seal' + tier + (open ? 'o' : ''), [getPC('fx/seal_' + tier + (open ? '_open' : ''))], 0.42);
  a.shadow.visible = true;
  return a;
}

function labelFor(item: string): string {
  if (item === 'partner') {
    const m = firstAlive(game.state);
    return `Gefährte: ${m ? monName(m) : '–'}  (startet einen Kampf)`;
  }
  return `${ITEMS[item].name} ×${itemCount(game.state, item)}`;
}

function targetCenter(t: AimTarget, out: THREE.Vector3): THREE.Vector3 {
  const a = t.actor;
  return out.set(a.x, game.world.heightAt(a.x, a.z) + a.height * 0.5 + (a.floats ? 0.35 : 0) + a.lift, a.z);
}

export function runAim(opts: AimOpts): Promise<AimResult> {
  return new Promise((resolve) => {
    const pl = game.player;
    const world = game.world;
    let item = opts.item;
    // Anfangsrichtung
    let yaw = pl.facing;
    if (opts.faceTo) yaw = Math.atan2(opts.faceTo.z - pl.z, opts.faceTo.x - pl.x);
    else {
      let best = 9;
      for (const t of opts.targets) {
        const d = t.actor.dist(pl);
        const ang = Math.atan2(t.actor.z - pl.z, t.actor.x - pl.x);
        let da = Math.abs(ang - pl.facing);
        if (da > Math.PI) da = Math.PI * 2 - da;
        if (d < best && da < 1.1) {
          best = d;
          yaw = ang;
        }
      }
    }
    let pitch = 0.02;
    let charge = 0;
    let charging = false;
    let chargeT = 0;
    let flying = false;
    let done = false;
    const prevRate = game.cam.rate;
    game.cam.rate = 9;
    pl.moving = false;
    ui.showAim(true);
    ui.aimPw.style.width = '0%';
    const maxPts = 46;
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(maxPts * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const dots = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff2a0, size: Math.max(3, (3 * game.pipe.height) / 360), sizeAttenuation: false, depthTest: false, transparent: true }));
    dots.renderOrder = 20;
    dots.frustumCulled = false;
    game.scene.add(dots);
    const markGeo = new THREE.RingGeometry(0.28, 0.42, 14);
    markGeo.rotateX(-Math.PI / 2);
    const mark = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0xfff2a0, depthTest: false, transparent: true, side: THREE.DoubleSide }));
    mark.renderOrder = 19;
    game.scene.add(mark);
    const tmp = new THREE.Vector3();

    const dirs = () => {
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      return { fx, fz, rx: -fz, rz: fx };
    };
    const origin = () => {
      const { rx, rz } = dirs();
      const gy = world.heightAt(pl.x, pl.z);
      return new THREE.Vector3(pl.x + rx * 0.3, gy + 1.25, pl.z + rz * 0.3);
    };
    const velocity = (power: number) => {
      const { fx, fz } = dirs();
      const sp = 4.6 + power * 15;
      const p = pitch + 0.24;
      return new THREE.Vector3(fx * Math.cos(p) * sp, Math.sin(p) * sp, fz * Math.cos(p) * sp);
    };
    const powerNow = () => charge;

    /** Simuliert die Flugbahn; liefert Treffer-Infos. */
    const simulate = (write: boolean) => {
      const p = origin();
      const v = velocity(powerNow());
      const dt = 0.04;
      let n = 0;
      let hit: AimTarget | null = null;
      let hitDist = 0;
      for (let i = 0; i < 90; i++) {
        if (write && n < maxPts && i % 2 === 0) {
          posArr[n * 3] = p.x;
          posArr[n * 3 + 1] = p.y;
          posArr[n * 3 + 2] = p.z;
          n++;
        }
        v.y -= GRAVITY * dt;
        p.addScaledVector(v, dt);
        for (const t of opts.targets) {
          if (!t.actor.visible) continue;
          const d = p.distanceTo(targetCenter(t, tmp));
          if (d < t.radius) {
            hit = t;
            hitDist = d;
            break;
          }
        }
        if (hit) break;
        const gy = world.heightAt(p.x, p.z);
        if (p.y <= gy + 0.05) {
          p.y = gy + 0.05;
          break;
        }
        if (world.tileBlocked(Math.floor(p.x), Math.floor(p.z), true) && p.y < gy + 2.4 && world.zoneAt(p.x, p.z)) break;
      }
      if (write) {
        geo.setDrawRange(0, n);
        geo.attributes.position.needsUpdate = true;
        mark.position.copy(p);
        mark.position.y += 0.06;
      }
      return { hit, hitDist, end: p };
    };

    const finish = (r: AimResult) => {
      if (done) return;
      done = true;
      const i = game.updaters.indexOf(update);
      if (i >= 0) game.updaters.splice(i, 1);
      game.scene.remove(dots, mark);
      geo.dispose();
      markGeo.dispose();
      ui.showAim(false);
      game.cam.rate = prevRate;
      resolve(r);
    };

    const throwIt = () => {
      flying = true;
      charging = false;
      dots.visible = false;
      mark.visible = false;
      audio.sfx('throw');
      const p = origin();
      const v = velocity(powerNow());
      const v0 = v.clone().setY(0).normalize();
      const proj = sealActor(item, item === 'partner');
      game.addActor(proj);
      let t = 0;
      let spinT = 0;
      const fly = (dt: number) => {
        const sub = 3;
        let result: AimResult | null = null;
        for (let s = 0; s < sub && !result; s++) {
          const h = dt / sub;
          t += h;
          v.y -= GRAVITY * h;
          p.addScaledVector(v, h);
          for (const tg of opts.targets) {
            if (!tg.actor.visible) continue;
            const d = p.distanceTo(targetCenter(tg, tmp));
            if (d < tg.radius) {
              const fdx = Math.cos(tg.actor.facing);
              const fdz = Math.sin(tg.actor.facing);
              result = { cancelled: false, hit: tg.actor, quality: d < tg.radius * 0.5 ? 1.5 : 1, back: fdx * v0.x + fdz * v0.z > 0.3, x: p.x, y: p.y, z: p.z, item };
              break;
            }
          }
          if (result) break;
          const gy = world.heightAt(p.x, p.z);
          const blocked = world.tileBlocked(Math.floor(p.x), Math.floor(p.z), true) && p.y < gy + 2.4 && !!world.zoneAt(p.x, p.z);
          if (p.y <= gy + 0.05 || blocked || t > 3.5) result = { cancelled: false, hit: null, quality: 1, back: false, x: p.x, y: Math.max(p.y, gy), z: p.z, item };
        }
        const gy = world.heightAt(p.x, p.z);
        proj.setPos(p.x, p.z);
        proj.lift = p.y - gy - 0.2;
        spinT += dt;
        proj.squash = 0.85 + Math.sin(spinT * 30) * 0.15;
        if (Math.random() < 0.5) game.fx.spawn('spark', p.x, p.y, p.z, { life: 0.25, size: 0.16, color: item === 'grosssiegel' ? '#ffe27a' : item === 'meistersiegel' ? '#ffd0ff' : '#9ad8ff', add: true });
        if (result) {
          const i = game.updaters.indexOf(fly);
          if (i >= 0) game.updaters.splice(i, 1);
          game.removeActor(proj);
          audio.sfx('bounce');
          finish(result);
        }
      };
      game.updaters.push(fly);
    };

    let hideT = 0;
    const update = (dt: number) => {
      if (done) return;
      opts.onFrame?.(dt);
      hideT -= dt;
      if (hideT <= 0) {
        hideT = 0.25;
        const cx = game.cam.pos.x;
        const cz = game.cam.pos.z;
        game.view.hideProps((x, z, type) => TALL.includes(type) && (Math.hypot(x - cx, z - cz) < 4.2 || Math.hypot(x - pl.x, z - pl.z) < 2.6));
      }
      // Kamera über die Schulter
      const { fx, fz, rx, rz } = dirs();
      const gy = world.heightAt(pl.x, pl.z);
      pl.facing = yaw;
      const cp = Math.cos(pitch);
      game.cam.tPos.set(pl.x - fx * 3.7 + rx * 1.05, gy + 2.75 - Math.sin(pitch) * 0.8, pl.z - fz * 3.7 + rz * 1.05);
      game.cam.tLook.set(pl.x + rx * 0.5 + fx * cp * 9, gy + 0.7 + Math.sin(pitch) * 9, pl.z + rz * 0.5 + fz * cp * 9);
      game.cam.tFov = 46;
      if (flying) return;
      const fine = input.down('run') ? 0.4 : 1;
      yaw += input.axisX() * 1.7 * fine * dt + input.mouseDX * 0.004;
      pitch -= input.axisY() * 0.9 * fine * dt + input.mouseDY * 0.003;
      pitch = Math.max(-0.35, Math.min(0.85, pitch));
      if (input.pressed('charge')) charging = true;
      if (charging && input.down('charge')) {
        // Kraft pendelt auf und ab – so lässt sich der Wurf ohne Abbruch nachjustieren
        chargeT += dt / 1.7;
        const ph = chargeT % 2;
        charge = ph < 1 ? ph : 2 - ph;
      }
      const sim = simulate(true);
      ui.aimPw.style.width = Math.round(charge * 100) + '%';
      ui.aimRet.classList.toggle('lock', !!sim.hit);
      if (sim.hit) {
        ui.aimTgt.style.display = 'block';
        ui.aimTgt.textContent = sim.hit.name + (sim.hitDist < sim.hit.radius * 0.5 ? '  ★ Volltreffer-Linie' : '');
      } else ui.aimTgt.style.display = 'none';
      (mark.material as THREE.MeshBasicMaterial).color.set(sim.hit ? 0x6cf06a : 0xfff2a0);
      ui.aimInfo.innerHTML = `<b>${labelFor(item)}</b> · <kbd>←→↑↓</kbd>/Maus zielen · <kbd>Leertaste</kbd> halten = Kraft, loslassen = Wurf${opts.canSwap ? ' · <kbd>R</kbd> wechseln' : ''} · <kbd>Esc</kbd> abbrechen`;
      if (charging && input.released('charge')) {
        throwIt();
        return;
      }
      if (opts.canSwap && input.consume('swap')) {
        const order = ['siegelstein', 'grosssiegel', 'meistersiegel', 'partner'].filter((t) => t === 'partner' || itemCount(game.state, t) > 0);
        item = order[(order.indexOf(item) + 1) % order.length] ?? 'partner';
        game.state.throwable = item;
        audio.sfx('move');
      }
      if (input.consume('b') || input.consume('throw') || input.consume('menu')) {
        audio.sfx('cancel');
        finish({ cancelled: true, hit: null, quality: 1, back: false, x: pl.x, y: gy, z: pl.z, item });
      }
    };
    game.updaters.push(update);
  });
}
