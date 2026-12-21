// Attacken-Animationen: Jede Attacke hat eine eigene kleine Inszenierung in der 3D-Welt.
import * as THREE from 'three';
import { audio } from '../core/audio';
import { ELEMENT_INFO } from '../data/elements';
import { MOVES, type AnimKind } from '../data/moves';
import { ease, game } from '../game/game';
import type { ParticleKind } from '../gfx/textures';
import { ui } from '../ui/ui';
import type { Actor } from '../world/actors';

type V3 = THREE.Vector3;

function center(a: Actor): V3 {
  return new THREE.Vector3(a.x, game.world.heightAt(a.x, a.z) + a.height * 0.5 + (a.floats ? 0.35 : 0), a.z);
}
function feet(a: Actor): V3 {
  return new THREE.Vector3(a.x, game.world.heightAt(a.x, a.z) + 0.1, a.z);
}

/** Angreifer springt zum Ziel und zurück. `at` (0..1) = wie nah. */
async function lunge(att: Actor, def: Actor, at = 0.75, dur = 0.16, hop = 0.3): Promise<() => Promise<void>> {
  const sx = att.x;
  const sz = att.z;
  const tx = sx + (def.x - sx) * at;
  const tz = sz + (def.z - sz) * at;
  att.moving = true;
  await game.tween(dur, (t) => {
    att.setPos(sx + (tx - sx) * t, sz + (tz - sz) * t);
    att.lift = Math.sin(t * Math.PI) * hop;
  }, ease.in);
  return async () => {
    await game.tween(dur * 1.4, (t) => {
      att.setPos(tx + (sx - tx) * t, tz + (sz - tz) * t);
      att.lift = Math.sin(t * Math.PI) * hop * 0.6;
    }, ease.out);
    att.lift = 0;
    att.moving = false;
  };
}

interface ProjOpts {
  kind: ParticleKind;
  color: string;
  size?: number;
  speed?: number;
  arc?: number;
  add?: boolean;
  trail?: ParticleKind;
  trailColor?: string;
  spin?: number;
  wobble?: number;
  offset?: V3;
}

/** Fliegendes Partikel-Geschoss vom Start zum Ziel. */
function projectile(from: V3, to: V3, o: ProjOpts): Promise<void> {
  const dist = from.distanceTo(to);
  const dur = dist / (o.speed ?? 10);
  const p = new THREE.Vector3();
  let rot = Math.random() * 6;
  const ph = Math.random() * 6;
  return game.tween(dur, (t) => {
    p.lerpVectors(from, to, t);
    p.y += Math.sin(t * Math.PI) * (o.arc ?? 0);
    if (o.wobble) {
      p.x += Math.sin(t * 14 + ph) * o.wobble;
      p.y += Math.cos(t * 11 + ph) * o.wobble;
    }
    rot += (o.spin ?? 0) * 0.016;
    game.fx.spawn(o.kind, p.x, p.y, p.z, { life: 0.05, size: o.size ?? 0.45, color: o.color, add: o.add, rot });
    if (o.trail && Math.random() < 0.7) game.fx.spawn(o.trail, p.x, p.y, p.z, { life: 0.3, size: (o.size ?? 0.45) * 0.6, size1: 0, color: o.trailColor ?? o.color, add: o.add, vy: 0.3 });
  }, ease.linear);
}

/** Partikelstrom (Flammen, Frost, Sand …) vom Angreifer zum Ziel. */
async function stream(from: V3, to: V3, dur: number, kind: ParticleKind, colors: string[], o: { size?: number; add?: boolean; spread?: number; rate?: number; speed?: number; gravity?: number } = {}): Promise<void> {
  const dir = to.clone().sub(from);
  const dist = dir.length();
  dir.normalize();
  const sp = o.speed ?? 11;
  const em = game.fx.emit(dur, o.rate ?? 70, () => {
    const s = o.spread ?? 1.2;
    game.fx.spawn(kind, from.x, from.y, from.z, {
      vx: dir.x * sp + (Math.random() - 0.5) * s,
      vy: dir.y * sp + (Math.random() - 0.5) * s,
      vz: dir.z * sp + (Math.random() - 0.5) * s,
      life: dist / sp,
      size: (o.size ?? 0.4) * 0.5,
      size1: o.size ?? 0.4,
      color: colors[Math.floor(Math.random() * colors.length)],
      add: o.add,
      gravity: o.gravity ?? 0,
    });
  });
  await game.wait(dur + dist / sp * 0.6);
  em.dead = true;
}

function impact(p: V3, color: string, n = 8, kind: ParticleKind = 'star', add = true): void {
  game.fx.burst(kind, p, n, { speed: 3.2, life: 0.4, size: 0.34, color, add });
}

async function shudder(a: Actor, times = 3, amp = 0.12): Promise<void> {
  const sx = a.x;
  await game.tween(0.08 * times, (t) => a.setPos(sx + Math.sin(t * Math.PI * 2 * times) * amp, a.z), ease.linear);
  a.setPos(sx, a.z);
}

/** Spielt die Animation einer Attacke. Kehrt im Moment des Einschlags zurück; Nachlauf läuft weiter. */
export async function playMoveAnim(moveId: string, att: Actor, def: Actor): Promise<void> {
  const move = MOVES[moveId];
  if (!move) return;
  const kind: AnimKind = move.anim;
  const fx = game.fx;
  const col = ELEMENT_INFO[move.element].color;
  const a = center(att);
  const d = center(def);
  const dFeet = feet(def);
  const aFeet = feet(att);
  switch (kind) {
    case 'lunge': {
      const back = await lunge(att, def);
      impact(d, '#ffffff');
      void back();
      break;
    }
    case 'slash': {
      const back = await lunge(att, def, 0.8, 0.13);
      audio.sfx('leaf');
      for (let i = 0; i < 3; i++) fx.spawn('slash', d.x + (i - 1) * 0.25, d.y + (i - 1) * 0.15, d.z, { life: 0.22, size: 1.2, size1: 1.5, color: '#ffffff', add: true, rot: 0.4 * (i - 1) });
      void back();
      break;
    }
    case 'slam': {
      const sx = att.x;
      const sz = att.z;
      att.moving = true;
      await game.tween(0.32, (t) => {
        att.setPos(sx + (def.x - sx) * t * 0.82, sz + (def.z - sz) * t * 0.82);
        att.lift = Math.sin(t * Math.PI) * 1.6;
      }, ease.inOut);
      fx.shake(0.35);
      audio.sfx('rock');
      fx.ring(def.x, def.z, '#fff0c0', 0.3, 2.4, 0.4);
      fx.burst('dust', dFeet, 12, { speed: 3, up: 1, life: 0.6, size: 0.5, color: '#c8b898' });
      void game.tween(0.3, (t) => {
        att.setPos(sx + (def.x - sx) * 0.82 * (1 - t), sz + (def.z - sz) * 0.82 * (1 - t));
        att.lift = Math.sin(t * Math.PI) * 0.5;
      }, ease.out).then(() => { att.lift = 0; att.moving = false; });
      break;
    }
    case 'roar': {
      audio.sfx('dark');
      const dir = d.clone().sub(a).normalize();
      for (let i = 0; i < 3; i++) {
        fx.spawn('ring', a.x + dir.x * 0.5, a.y + 0.2, a.z + dir.z * 0.5, { vx: dir.x * 7, vz: dir.z * 7, life: 0.55, size: 0.5, size1: 2.2, color: '#ffffff', add: true });
        await game.wait(0.11);
      }
      fx.shake(0.15);
      await shudder(def);
      break;
    }
    case 'buff': {
      audio.sfx('buff');
      fx.ring(att.x, att.z, col, 0.4, 1.6, 0.5);
      const em = fx.emit(0.5, 40, () => {
        const an = Math.random() * 6.28;
        fx.spawn('spark', att.x + Math.cos(an) * 0.6, aFeet.y, att.z + Math.sin(an) * 0.6, { vy: 3.2, life: 0.5, size: 0.24, color: col, add: true });
      });
      await game.wait(0.5);
      em.dead = true;
      break;
    }
    case 'heal': {
      audio.sfx('heal');
      fx.pillar(att.x, att.z, move.element === 'flut' ? '#8cd8ff' : move.element === 'licht' ? '#fff0a0' : '#a0f090', 0.7, 3.5, 0.8);
      const em = fx.emit(0.6, 36, () => {
        const an = Math.random() * 6.28;
        fx.spawn(move.element === 'flora' ? 'petal' : 'star', att.x + Math.cos(an) * 0.8, aFeet.y + Math.random(), att.z + Math.sin(an) * 0.8, { vy: 1.6, life: 0.7, size: 0.26, color: move.element === 'flut' ? '#b8e8ff' : move.element === 'licht' ? '#fff6c0' : '#f8b0c8', add: true, spin: 3 });
      });
      await game.wait(0.65);
      em.dead = true;
      break;
    }
    case 'leaves': {
      audio.sfx('leaf');
      const ps: Promise<void>[] = [];
      for (let i = 0; i < 7; i++) {
        const to = d.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8));
        ps.push(game.wait(i * 0.04).then(() => projectile(a, to, { kind: 'leaf', color: i % 2 ? '#8cd850' : '#4ca040', size: 0.42, speed: 13, arc: 0.6 + Math.random(), spin: 20 })));
      }
      await Promise.all(ps);
      fx.burst('leaf', d, 8, { speed: 3, life: 0.5, size: 0.3, colors: ['#8cd850', '#4ca040'], spin: 8, gravity: 4 });
      break;
    }
    case 'vine': {
      audio.sfx('leaf');
      // Ranken wachsen entlang des Bodens zum Ziel und peitschen hoch
      const steps = 9;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const x = att.x + (def.x - att.x) * t;
        const z = att.z + (def.z - att.z) * t;
        const y = game.world.heightAt(x, z);
        fx.spawn('shard', x, y + 0.25, z, { life: 0.5, size: 0.5, size1: 0.1, color: '#3f9a3a', vy: 1.2 });
        fx.spawn('leaf', x, y + 0.4, z, { life: 0.5, size: 0.3, color: '#8cd850', vy: 1.5, spin: 6 });
        await game.wait(0.03);
      }
      for (let i = 0; i < 4; i++) fx.spawn('slash', d.x, d.y - 0.3 + i * 0.25, d.z, { life: 0.25, size: 1.3, color: '#7ad048', add: true, rot: i * 1.3 });
      fx.burst('leaf', d, 6, { speed: 2.5, life: 0.5, size: 0.3, color: '#8cd850', spin: 8, gravity: 4 });
      break;
    }
    case 'spores': {
      audio.sfx('wind');
      await stream(a, d.clone().add(new THREE.Vector3(0, 0.6, 0)), 0.5, 'dust', ['#d8e070', '#a8c850', '#f0f0a0'], { size: 0.5, spread: 2.5, speed: 6, rate: 50 });
      fx.burst('dust', d, 14, { speed: 0.8, life: 1.1, size: 0.5, colors: ['#d8e070', '#a8c850'], up: 0.3 });
      break;
    }
    case 'roots': {
      audio.sfx('rock');
      fx.shake(0.3);
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * Math.PI * 2;
        const x = def.x + Math.cos(an) * 0.8;
        const z = def.z + Math.sin(an) * 0.8;
        const y = game.world.heightAt(x, z);
        for (let k = 0; k < 4; k++) fx.spawn('shard', x, y + k * 0.3, z, { life: 0.6 - k * 0.08, size: 0.55, size1: 0.15, color: k % 2 ? '#6a4a2a' : '#3f8a3a', vy: 2.2 - k * 0.3 });
        await game.wait(0.035);
      }
      fx.burst('rock', dFeet, 6, { speed: 3, up: 3, life: 0.6, size: 0.25, color: '#8a6a48', gravity: 10, spin: 6 });
      fx.burst('leaf', d, 10, { speed: 3, life: 0.6, size: 0.3, color: '#8cd850', spin: 8, gravity: 3 });
      break;
    }
    case 'embers': {
      audio.sfx('fire');
      const ps: Promise<void>[] = [];
      for (let i = 0; i < 6; i++) {
        const to = d.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.9));
        ps.push(game.wait(i * 0.05).then(() => projectile(a, to, { kind: 'flame', color: '#ffb030', size: 0.36, speed: 10, arc: 1 + Math.random(), add: true, trail: 'spark', trailColor: '#ff7020' })));
      }
      await Promise.all(ps);
      fx.burst('flame', d, 8, { speed: 2, up: 1.5, life: 0.45, size: 0.4, colors: ['#ffb030', '#ff6a20'], add: true });
      break;
    }
    case 'flame': {
      audio.sfx('fire');
      await stream(a, d, 0.6, 'flame', ['#ffd040', '#ff9020', '#ff5a18'], { size: 0.75, add: true, spread: 1.6, rate: 90 });
      fx.burst('flame', d, 14, { speed: 3, up: 2, life: 0.5, size: 0.55, colors: ['#ffd040', '#ff6a20'], add: true });
      fx.burst('smoke', d, 4, { speed: 1, up: 1.5, life: 0.9, size: 0.6, color: '#4a4448' });
      break;
    }
    case 'firecharge': {
      audio.sfx('fire');
      const em = fx.emit(0.7, 70, () => fx.spawn('flame', att.x + (Math.random() - 0.5) * 0.6, game.world.heightAt(att.x, att.z) + 0.3 + Math.random() * 0.8, att.z + (Math.random() - 0.5) * 0.6, { vy: 1.5, life: 0.45, size: 0.6, size1: 0.1, color: Math.random() > 0.5 ? '#ffd040' : '#ff6a20', add: true }));
      att.tint.setRGB(1.5, 0.9, 0.5);
      await game.wait(0.22);
      const back = await lunge(att, def, 0.95, 0.24, 0.15);
      fx.shake(0.4);
      audio.sfx('crit');
      fx.burst('flame', d, 20, { speed: 4.5, up: 2, life: 0.6, size: 0.6, colors: ['#ffd040', '#ff6a20', '#ff3a10'], add: true });
      fx.ring(def.x, def.z, '#ff9020', 0.3, 2.6, 0.45);
      void back().then(() => { em.dead = true; att.tint.setRGB(1, 1, 1); });
      break;
    }
    case 'smoke': {
      audio.sfx('wind');
      await stream(a, d, 0.4, 'smoke', ['#5a5458', '#3a3438', '#7a7478'], { size: 0.8, spread: 2, speed: 8, rate: 40 });
      fx.burst('smoke', d, 14, { speed: 1, life: 1.2, size: 0.9, colors: ['#5a5458', '#3a3438'], up: 0.4 });
      fx.burst('spark', d, 5, { speed: 2, life: 0.5, size: 0.16, color: '#ff8030', add: true });
      break;
    }
    case 'bubbles': {
      audio.sfx('water');
      const ps: Promise<void>[] = [];
      for (let i = 0; i < 8; i++) {
        const to = d.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8));
        ps.push(game.wait(i * 0.045).then(() => projectile(a, to, { kind: 'ring', color: '#a8e0ff', size: 0.34 + Math.random() * 0.2, speed: 8, wobble: 0.12, add: true })));
      }
      await Promise.all(ps);
      fx.burst('drop', d, 10, { speed: 3, up: 2, life: 0.5, size: 0.24, color: '#6ab8f0', gravity: 10 });
      break;
    }
    case 'wave': {
      audio.sfx('water');
      const dir = new THREE.Vector3(def.x - att.x, 0, def.z - att.z);
      const len = dir.length();
      dir.normalize();
      const perp = new THREE.Vector3(-dir.z, 0, dir.x);
      await game.tween(0.42, (t) => {
        for (let k = -3; k <= 3; k++) {
          const x = att.x + dir.x * len * t + perp.x * k * 0.32;
          const z = att.z + dir.z * len * t + perp.z * k * 0.32;
          const y = game.world.heightAt(x, z);
          const h = Math.sin(t * Math.PI) * 1.2 + 0.4 - Math.abs(k) * 0.1;
          fx.spawn('drop', x, y + h * Math.random(), z, { life: 0.22, size: 0.36, color: Math.random() > 0.3 ? '#4a96d4' : '#c8ecff', vy: 1 });
        }
      }, ease.in);
      fx.shake(0.2);
      fx.burst('drop', d, 16, { speed: 4, up: 3.5, life: 0.6, size: 0.28, colors: ['#4a96d4', '#c8ecff'], gravity: 11 });
      fx.ring(def.x, def.z, '#8cd0ff', 0.3, 2.2, 0.45);
      break;
    }
    case 'flood': {
      audio.sfx('water');
      ui.flash('#2a5aa0', 0.4);
      const cx = (att.x + def.x) / 2;
      const cz = (att.z + def.z) / 2;
      const em = fx.emit(0.8, 120, () => {
        const x = cx + (Math.random() - 0.5) * 9;
        const z = cz + (Math.random() - 0.5) * 6;
        fx.spawn('drop', x, game.world.heightAt(x, z) + 5, z, { vy: -13, life: 0.38, size: 0.24, color: '#8cc8f0' });
      });
      await game.wait(0.5);
      fx.shake(0.4);
      audio.sfx('water');
      for (const p of [def, att]) {
        fx.ring(p.x, p.z, '#8cd0ff', 0.3, 3, 0.6);
        fx.burst('drop', feet(p), 16, { speed: 4.5, up: 4, life: 0.7, size: 0.3, colors: ['#4a96d4', '#c8ecff'], gravity: 11 });
      }
      void game.wait(0.3).then(() => (em.dead = true));
      break;
    }
    case 'spark': {
      audio.sfx('zap');
      const n = 6;
      for (let i = 1; i <= n; i++) {
        const p = a.clone().lerp(d, i / n);
        p.y += (Math.random() - 0.5) * 0.8;
        p.x += (Math.random() - 0.5) * 0.5;
        fx.spawn('bolt', p.x, p.y, p.z, { life: 0.16, size: 0.7, color: '#fff27a', add: true, rot: Math.random() * 6 });
        await game.wait(0.025);
      }
      fx.burst('spark', d, 10, { speed: 4, life: 0.3, size: 0.26, color: '#fff27a', add: true });
      break;
    }
    case 'lightning': {
      ui.flash('#20243a', 0.35);
      await game.wait(0.22);
      audio.sfx('zap');
      audio.sfx('crit');
      ui.flash('#ffffff', 0.22);
      fx.beam(new THREE.Vector3(def.x + 0.6, dFeet.y + 11, def.z - 0.3), dFeet, '#fff27a', 0.45, 0.28);
      for (let y = 0; y < 10; y++) fx.spawn('bolt', def.x + (Math.random() - 0.5) * 0.7, dFeet.y + y * 1.0, def.z, { life: 0.22, size: 1.5, color: '#ffffff', add: true, rot: (Math.random() - 0.5) * 0.8 });
      fx.shake(0.45);
      fx.ring(def.x, def.z, '#fff27a', 0.3, 2.8, 0.4);
      fx.burst('spark', d, 16, { speed: 5.5, life: 0.4, size: 0.28, color: '#fff27a', add: true });
      break;
    }
    case 'thundercharge': {
      audio.sfx('zap');
      att.tint.setRGB(1.5, 1.4, 0.6);
      const em = fx.emit(0.6, 40, () => fx.spawn('bolt', att.x + (Math.random() - 0.5) * 1.2, a.y + (Math.random() - 0.5) * 1.2, att.z + (Math.random() - 0.5) * 0.8, { life: 0.12, size: 0.6, color: '#fff27a', add: true, rot: Math.random() * 6 }));
      await game.wait(0.25);
      const back = await lunge(att, def, 0.95, 0.14, 0.1);
      audio.sfx('crit');
      fx.shake(0.4);
      fx.burst('spark', d, 18, { speed: 5.5, life: 0.4, size: 0.3, color: '#fff27a', add: true });
      fx.ring(def.x, def.z, '#fff27a', 0.3, 2.4, 0.4);
      void back().then(() => { em.dead = true; att.tint.setRGB(1, 1, 1); });
      break;
    }
    case 'rockthrow': {
      audio.sfx('throw');
      const ps: Promise<void>[] = [];
      for (let i = 0; i < 3; i++) {
        const to = d.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5, 0));
        ps.push(game.wait(i * 0.1).then(() => projectile(a.clone().setY(a.y + 0.5), to, { kind: 'rock', color: '#a09888', size: 0.5, speed: 11, arc: 1.6, spin: 16 })));
      }
      await Promise.all(ps);
      audio.sfx('rock');
      fx.burst('rock', d, 8, { speed: 3, up: 2, life: 0.5, size: 0.22, color: '#a09888', gravity: 10, spin: 8 });
      break;
    }
    case 'spikes': {
      audio.sfx('rock');
      fx.shake(0.3);
      // Felsnadeln laufen auf das Ziel zu
      for (let i = 2; i <= 5; i++) {
        const t = i / 6;
        fx.rockSpikes(att.x + (def.x - att.x) * t, att.z + (def.z - att.z) * t, 1, '#8e897e', false);
        await game.wait(0.06);
      }
      fx.rockSpikes(def.x, def.z, 6, '#8e897e', false);
      fx.shake(0.35);
      break;
    }
    case 'quake': {
      audio.sfx('rock');
      const sx = att.x;
      const sz = att.z;
      await game.tween(0.25, (t) => (att.lift = Math.sin(t * Math.PI) * 1.2), ease.linear);
      att.lift = 0;
      att.setPos(sx, sz);
      fx.shake(0.8);
      audio.sfx('crit');
      const cx = (att.x + def.x) / 2;
      const cz = (att.z + def.z) / 2;
      fx.ring(att.x, att.z, '#d8c098', 0.5, 6, 0.7);
      for (let i = 0; i < 9; i++) {
        const x = cx + (Math.random() - 0.5) * 8;
        const z = cz + (Math.random() - 0.5) * 5;
        fx.burst('rock', { x, y: game.world.heightAt(x, z) + 0.1, z }, 3, { speed: 2, up: 5, life: 0.8, size: 0.3, color: '#8a7a68', gravity: 12, spin: 8 });
        fx.burst('dust', { x, y: game.world.heightAt(x, z) + 0.2, z }, 2, { speed: 1.5, up: 1, life: 0.8, size: 0.7, color: '#b8a888' });
      }
      await game.wait(0.25);
      break;
    }
    case 'sand': {
      audio.sfx('wind');
      await stream(aFeet.clone().setY(aFeet.y + 0.4), d, 0.5, 'dust', ['#d9b66a', '#c8a050', '#e8d090'], { size: 0.6, spread: 2.2, speed: 9, rate: 80 });
      fx.burst('dust', d, 12, { speed: 1.5, life: 0.9, size: 0.6, color: '#d9b66a' });
      break;
    }
    case 'iceshards': {
      audio.sfx('ice');
      const ps: Promise<void>[] = [];
      for (let i = 0; i < 5; i++) {
        const from = a.clone().add(new THREE.Vector3(0, 0.4 + i * 0.15, (i - 2) * 0.25));
        ps.push(game.wait(i * 0.035).then(() => projectile(from, d.clone().add(new THREE.Vector3(0, (i - 2) * 0.15, 0)), { kind: 'shard', color: '#c8f0ff', size: 0.5, speed: 19, add: true, trail: 'snow', trailColor: '#ffffff' })));
      }
      await Promise.all(ps);
      fx.burst('shard', d, 8, { speed: 3.5, life: 0.4, size: 0.26, color: '#c8f0ff', gravity: 8, spin: 10 });
      break;
    }
    case 'frostbreath': {
      audio.sfx('wind');
      audio.sfx('ice');
      await stream(a, d, 0.6, 'snow', ['#ffffff', '#c8f0ff', '#8cd8f8'], { size: 0.5, add: true, spread: 2, rate: 100 });
      fx.burst('shard', d, 10, { speed: 3, life: 0.5, size: 0.3, color: '#c8f0ff', gravity: 6, spin: 10 });
      fx.ring(def.x, def.z, '#c8f0ff', 0.3, 2.2, 0.5);
      break;
    }
    case 'avalanche': {
      audio.sfx('rock');
      ui.flash('#e8f4ff', 0.3);
      const cx = def.x;
      const cz = def.z;
      const em = fx.emit(0.7, 60, () => {
        const x = cx + (Math.random() - 0.5) * 4.5;
        const z = cz + (Math.random() - 0.5) * 3.5;
        fx.spawn(Math.random() > 0.4 ? 'orb' : 'rock', x, game.world.heightAt(x, z) + 6, z, { vy: -10, vx: (Math.random() - 0.5) * 2, life: 0.6, size: 0.5 + Math.random() * 0.5, color: Math.random() > 0.3 ? '#ffffff' : '#b8dcf0', ground: true });
      });
      await game.wait(0.55);
      fx.shake(0.6);
      audio.sfx('crit');
      fx.burst('snow', d, 20, { speed: 4, up: 2, life: 0.7, size: 0.3, color: '#ffffff', gravity: 5 });
      void game.wait(0.3).then(() => (em.dead = true));
      break;
    }
    case 'gust': {
      audio.sfx('wind');
      const dir = d.clone().sub(a).normalize();
      const em = fx.emit(0.45, 60, () => {
        const off = new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.5);
        fx.spawn(Math.random() > 0.7 ? 'leaf' : 'slash', a.x + off.x, a.y + off.y, a.z + off.z, { vx: dir.x * 15, vy: dir.y * 15, vz: dir.z * 15, life: 0.5, size: 0.6, color: '#e8f4ff', rot: Math.atan2(dir.y, 1) - 0.8, add: true });
      });
      await game.wait(0.4);
      void shudder(def, 2, 0.15);
      void game.wait(0.2).then(() => (em.dead = true));
      break;
    }
    case 'airblade': {
      audio.sfx('wind');
      await projectile(a, d, { kind: 'slash', color: '#e8f8ff', size: 1.6, speed: 22, add: true, trail: 'slash', trailColor: '#a8d8ff' });
      audio.sfx('leaf');
      for (let i = 0; i < 2; i++) fx.spawn('slash', d.x, d.y, d.z, { life: 0.25, size: 1.8, size1: 2.4, color: '#ffffff', add: true, rot: i * 1.57 });
      break;
    }
    case 'tornado': {
      audio.sfx('wind');
      let ang = 0;
      const em = fx.emit(0.9, 110, () => {
        ang += 0.6;
        const h = Math.random() * 3.2;
        const r = 0.4 + h * 0.35;
        fx.spawn(Math.random() > 0.6 ? 'leaf' : 'dust', def.x + Math.cos(ang) * r, dFeet.y + h, def.z + Math.sin(ang) * r, { vx: -Math.sin(ang) * 5, vz: Math.cos(ang) * 5, vy: 2.5, life: 0.35, size: 0.45, color: Math.random() > 0.5 ? '#e8f4ff' : '#b8c8d8', spin: 10 });
      });
      await game.tween(0.6, (t) => (def.lift = Math.sin(t * Math.PI * 0.5) * 1.6), ease.out);
      await game.tween(0.18, (t) => (def.lift = 1.6 * (1 - t)), ease.in);
      def.lift = 0;
      fx.shake(0.4);
      audio.sfx('hit');
      fx.burst('dust', dFeet, 12, { speed: 3.5, up: 1, life: 0.6, size: 0.55, color: '#c8c0b0' });
      em.dead = true;
      break;
    }
    case 'shadowclaw': {
      const back = await lunge(att, def, 0.8, 0.13);
      audio.sfx('dark');
      for (let i = 0; i < 3; i++) fx.spawn('slash', d.x + (i - 1) * 0.28, d.y, d.z, { life: 0.28, size: 1.5, size1: 1.9, color: '#b070ff', add: true, rot: 1.57 });
      fx.burst('orb', d, 8, { speed: 2.5, life: 0.5, size: 0.3, color: '#6a3ac0', add: true });
      void back();
      break;
    }
    case 'darkpulse': {
      audio.sfx('dark');
      fx.ring(att.x, att.z, '#8a5ad0', 0.3, 5.5, 0.6);
      const ps: Promise<void>[] = [];
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * Math.PI * 2;
        const from = a.clone().add(new THREE.Vector3(Math.cos(an) * 1.4, Math.sin(an) * 1.4 + 0.5, 0));
        ps.push(projectile(from, d, { kind: 'orb', color: '#9a60e8', size: 0.5, speed: 9, add: true, trail: 'orb', trailColor: '#5a2aa8' }));
      }
      await Promise.all(ps);
      fx.shake(0.3);
      fx.burst('orb', d, 14, { speed: 4, life: 0.5, size: 0.36, colors: ['#9a60e8', '#5a2aa8'], add: true });
      break;
    }
    case 'glare': {
      audio.sfx('dark');
      ui.flash('#1a1030', 0.4);
      fx.spawn('spark', a.x - 0.25, a.y + 0.6, a.z, { life: 0.6, size: 0.5, size1: 0.9, color: '#ff4060', add: true });
      fx.spawn('spark', a.x + 0.25, a.y + 0.6, a.z, { life: 0.6, size: 0.5, size1: 0.9, color: '#ff4060', add: true });
      await game.wait(0.4);
      await shudder(def, 4, 0.1);
      break;
    }
    case 'lightarrow': {
      audio.sfx('light');
      await projectile(a, d, { kind: 'shard', color: '#fff6c0', size: 0.7, speed: 21, add: true, trail: 'star', trailColor: '#ffe080' });
      fx.burst('star', d, 10, { speed: 4, life: 0.4, size: 0.3, color: '#fff6c0', add: true });
      break;
    }
    case 'beam': {
      audio.sfx('light');
      const em = fx.emit(0.3, 50, () => fx.spawn('star', a.x + (Math.random() - 0.5), a.y + (Math.random() - 0.5), a.z + (Math.random() - 0.5), { life: 0.25, size: 0.3, color: '#fff6c0', add: true }));
      await game.wait(0.3);
      em.dead = true;
      audio.sfx('crit');
      ui.flash('#fff8d0', 0.25);
      fx.beam(a, d, '#ffe27a', 0.6, 0.5);
      fx.shake(0.3);
      await game.wait(0.22);
      fx.burst('star', d, 16, { speed: 5, life: 0.5, size: 0.34, color: '#fff6c0', add: true });
      fx.ring(def.x, def.z, '#ffe27a', 0.3, 2.6, 0.5);
      break;
    }
    case 'rift': {
      audio.sfx('rift');
      ui.flash('#2a1850', 0.5);
      const top = new THREE.Vector3(def.x, dFeet.y + 7, def.z);
      const em = fx.emit(0.7, 60, () => {
        const an = Math.random() * 6.28;
        fx.spawn('rune', top.x + Math.cos(an) * 1.6, top.y + Math.sin(an) * 0.8, top.z, { vx: -Math.cos(an) * 2, vy: -Math.sin(an), life: 0.5, size: 0.4, color: Math.random() > 0.5 ? '#b890ff' : '#ffe27a', add: true });
      });
      await game.wait(0.7);
      em.dead = true;
      ui.flash('#ffffff', 0.3);
      audio.sfx('crit');
      fx.beam(top, dFeet, '#b890ff', 1.3, 0.6);
      fx.beam(top, dFeet, '#ffe27a', 0.6, 0.6);
      fx.shake(0.9);
      await game.wait(0.2);
      fx.ring(def.x, def.z, '#b890ff', 0.4, 5, 0.7);
      fx.burst('orb', d, 24, { speed: 6, life: 0.7, size: 0.4, colors: ['#b890ff', '#ffe27a', '#ffffff'], add: true });
      break;
    }
  }
}
