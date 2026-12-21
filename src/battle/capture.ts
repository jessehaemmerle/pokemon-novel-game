// Bund-Sequenz: Der Siegelstein trifft, das Wesen löst sich in Licht auf, der Stein
// fällt zu Boden und pulsiert – hält das Siegel?
import { audio } from '../core/audio';
import { game } from '../game/game';
import { attemptCapture, type CaptureCtx, type Mon } from '../game/monster';
import { ui } from '../ui/ui';
import type { Actor } from '../world/actors';
import { sealActor } from '../world/aim';

const GLOW: Record<string, string> = { siegelstein: '#9ad8ff', grosssiegel: '#ffe27a', meistersiegel: '#ffd0ff' };

export async function captureSequence(target: Actor, mon: Mon, ctx: CaptureCtx, item: string): Promise<boolean> {
  const world = game.world;
  const glow = GLOW[item] ?? '#9ad8ff';
  const x = target.x;
  const z = target.z;
  const gy = world.heightAt(x, z);
  const cy = gy + target.height * 0.5 + (target.floats ? 0.35 : 0);
  // Auflösen in Licht
  audio.sfx('light');
  ui.flash(glow, 0.25);
  game.fx.ring(x, z, glow, 0.3, 2.2, 0.5);
  const em = game.fx.emit(0.55, 60, () => {
    const a = Math.random() * Math.PI * 2;
    const r = 0.9 + Math.random() * 0.5;
    game.fx.spawn('spark', x + Math.cos(a) * r, cy + (Math.random() - 0.5) * 1.2, z + Math.sin(a) * r, { vx: -Math.cos(a) * 2.6, vz: -Math.sin(a) * 2.6, vy: 0.4, life: 0.32, size: 0.22, color: glow, add: true });
  });
  target.tint.setRGB(1.6, 1.6, 1.9);
  await game.tween(0.5, (t) => (target.squash = Math.max(0.01, 1 - t)));
  em.dead = true;
  target.visible = false;
  target.squash = 1;
  target.tint.setRGB(1, 1, 1);
  // Stein fällt
  const stone = sealActor(item);
  stone.setPos(x, z);
  game.addActor(stone);
  const h0 = Math.max(0.6, target.height * 0.5);
  await game.tween(0.35, (t) => (stone.lift = h0 * (1 - t * t)), (t) => t);
  audio.sfx('bounce');
  await game.tween(0.22, (t) => (stone.lift = Math.sin(t * Math.PI) * 0.3), (t) => t);
  const res = attemptCapture(mon, ctx);
  for (let i = 0; i < Math.min(3, res.wobbles); i++) {
    await game.wait(0.45);
    audio.sfx('wobble');
    game.fx.burst('rune', { x, y: gy + 0.4, z }, 3, { speed: 1.2, up: 1.5, life: 0.5, size: 0.22, color: glow, add: true });
    await game.tween(0.3, (t) => {
      stone.lift = Math.abs(Math.sin(t * Math.PI * 2)) * 0.16;
      stone.squash = 1 + Math.sin(t * Math.PI * 4) * 0.12;
    }, (t) => t);
    stone.squash = 1;
  }
  await game.wait(0.45);
  if (res.success) {
    audio.sfx('catch');
    game.fx.pillar(x, z, glow, 0.5, 5, 0.9);
    game.fx.burst('rune', { x, y: gy + 0.5, z }, 14, { speed: 2.4, up: 2.5, life: 0.9, size: 0.3, color: glow, add: true, gravity: 2 });
    game.fx.burst('star', { x, y: gy + 0.5, z }, 10, { speed: 3, up: 2, life: 0.7, size: 0.26, color: '#ffffff', add: true });
    await game.wait(0.9);
    game.removeActor(stone);
    return true;
  }
  audio.sfx('fail');
  game.fx.burst('shard', { x, y: gy + 0.3, z }, 9, { speed: 3, up: 2.5, life: 0.6, size: 0.26, color: glow, gravity: 9, spin: 8 });
  game.removeActor(stone);
  target.visible = true;
  target.flash(0.3);
  target.squash = 0.01;
  await game.tween(0.25, (t) => (target.squash = Math.max(0.01, t)));
  return false;
}
