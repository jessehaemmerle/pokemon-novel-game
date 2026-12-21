// Spielkern: Renderer, Hauptschleife, Kamera, Tweens, gemeinsame Helfer.
import * as THREE from 'three';
import { audio } from '../core/audio';
import { input } from '../core/input';
import { FX } from '../battle/fx';
import { ITEMS } from '../data/items';
import { getPC } from '../gfx/assets';
import { RenderPipeline } from '../gfx/render';
import { ui } from '../ui/ui';
import { Actor, makeHumanActor, makeObjectActor, type CamInfo } from '../world/actors';
import { GATES, P, POI, World, ZONES } from '../world/world';
import { WorldView } from '../world/worldview';
import { addItem, flag, healParty, newState, saveState, type GameState } from './state';

export type Mode = 'title' | 'explore' | 'busy' | 'aim' | 'battle';

interface Tween {
  t: number;
  dur: number;
  fn: (t: number) => void;
  resolve: () => void;
  ease: (t: number) => number;
}

export const ease = {
  linear: (t: number) => t,
  inOut: (t: number) => t * t * (3 - 2 * t),
  out: (t: number) => 1 - (1 - t) * (1 - t),
  in: (t: number) => t * t,
  back: (t: number) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
};

export class CamCtl {
  pos = new THREE.Vector3();
  look = new THREE.Vector3();
  tPos = new THREE.Vector3();
  tLook = new THREE.Vector3();
  fov = 38;
  tFov = 38;
  rate = 6;

  snap(): void {
    this.pos.copy(this.tPos);
    this.look.copy(this.tLook);
    this.fov = this.tFov;
  }

  update(dt: number, camera: THREE.PerspectiveCamera, shake: number): void {
    const k = 1 - Math.exp(-this.rate * dt);
    this.pos.lerp(this.tPos, k);
    this.look.lerp(this.tLook, k);
    this.fov += (this.tFov - this.fov) * k;
    camera.position.copy(this.pos);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }
    camera.lookAt(this.look);
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }

  info(): CamInfo {
    const dx = this.look.x - this.pos.x;
    const dy = this.look.y - this.pos.y;
    const dz = this.look.z - this.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    const fx = dx / l;
    const fz = dz / l;
    return { fx, fz, rx: -fz, rz: fx, pitch: Math.atan2(-dy, l) };
  }
}

const ZONE_SKY: Record<string, string> = { town: '#a8d4ea', field: '#a8d4ea', forest: '#86b89a', ridge: '#d8a488', frost: '#d4e4f4', ruin: '#9a8cc8' };
const ZONE_TINT: Record<string, string> = { town: '#ffffff', field: '#ffffff', forest: '#e2f0e0', ridge: '#ffe8d8', frost: '#e8f2ff', ruin: '#e6dcff' };

export interface WorldObject {
  kind: 'well' | 'campfire' | 'rift' | 'stall' | 'sign';
  actor?: Actor;
  x: number;
  z: number;
  text?: string;
  index: number;
}

export class Game {
  renderer!: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 140);
  world!: World;
  view!: WorldView;
  fx!: FX;
  cam = new CamCtl();
  state: GameState = newState();
  player!: Actor;
  actors = new Set<Actor>();
  objects: WorldObject[] = [];
  mode: Mode = 'title';
  time = 0;
  timeScale = 1;
  zone = 0;
  private tweens: Tween[] = [];
  private busyDepth = 0;
  pipe!: RenderPipeline;
  private ambientAcc = 0;
  private hudTimer = 0;
  private last = 0;
  /** Wird jede Frame aufgerufen (Oberwelt, Zielen …). */
  updaters: ((dt: number) => void)[] = [];
  /** Kamera folgt der Spielfigur (Erkundung). */
  followCam = true;
  onHud: (() => void) | null = null;
  started = false;
  frames = 0;

  init(canvas: HTMLCanvasElement): void {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.pipe = new RenderPipeline(this.renderer, this.scene, this.camera);
    this.world = new World();
    this.view = new WorldView(this.world);
    this.fx = new FX(this.world);
    this.scene.add(this.view.group, this.fx.group);
    this.player = makeHumanActor('player');
    this.player.setPos(POI.playerStart[0], POI.playerStart[1]);
    this.addActor(this.player);
    this.buildObjects();
    ui.init();
    input.init(document.getElementById('stage') as HTMLElement);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private buildObjects(): void {
    POI.wells.forEach(([x, z], index) => {
      const a = makeObjectActor('well', [getPC('objects/well0'), getPC('objects/well1')], 2.6);
      a.setPos(x + 0.5, z + 0.5);
      this.addActor(a);
      this.objects.push({ kind: 'well', actor: a, x: x + 0.5, z: z + 0.5, index });
    });
    POI.campfires.forEach(([x, z], index) => {
      const a = makeObjectActor('campfire', [getPC('objects/campfire0'), getPC('objects/campfire1')], 1.25);
      a.mesh.castShadow = false;
      a.fps = 6;
      this.addGlow(x + 0.5, z + 0.5, 1.1, '#ffae5c', 16, 10, true);
      a.setPos(x + 0.5, z + 0.5);
      this.addActor(a);
      this.objects.push({ kind: 'campfire', actor: a, x: x + 0.5, z: z + 0.5, index });
    });
    POI.rifts.forEach(([x, z], index) => {
      const a = makeObjectActor('rift', [getPC('objects/rift0'), getPC('objects/rift1')], index === 3 ? 5 : 3.4);
      a.mesh.castShadow = false;
      a.fps = 5;
      this.addGlow(x + 0.5, z + 0.5, 1.8, '#b48cff', 18, 11, false);
      a.setPos(x + 0.5, z + 0.5);
      a.lift = 0.25;
      this.addActor(a);
      this.objects.push({ kind: 'rift', actor: a, x: x + 0.5, z: z + 0.5, index });
    });
    POI.stalls.forEach(([x, z], index) => {
      const a = makeObjectActor('stall', [getPC('objects/stall')], 2.2);
      a.setPos(x + 1, z + 0.5);
      this.addActor(a);
      this.objects.push({ kind: 'stall', actor: a, x: x + 1, z: z + 0.5, index });
    });
    POI.signs.forEach(([x, z, text], index) => {
      this.objects.push({ kind: 'sign', x: x + 0.5, z: z + 0.5, text, index });
    });
  }

  resize(): void {
    const st = document.getElementById('stage') as HTMLElement;
    this.pipe.resize(st.clientWidth || 640, st.clientHeight || 360);
  }

  /** Schwebeteilchen je Gebiet: Pollen, Glühwürmchen, Funken, Schnee. */
  private ambient(dt: number): void {
    const mood = ZONES[this.zone || 1].music;
    const rate = mood === 'frost' || mood === 'ruin' ? 26 : mood === 'forest' ? 7 : mood === 'ridge' ? 10 : 6;
    this.ambientAcc += dt * rate;
    while (this.ambientAcc >= 1) {
      this.ambientAcc -= 1;
      const x = this.cam.look.x + (Math.random() - 0.5) * 30;
      const z = this.cam.look.z + (Math.random() - 0.6) * 22;
      const y = this.world.heightAt(x, z);
      const fx = this.fx;
      if (mood === 'frost' || mood === 'ruin') fx.spawn('snow', x, y + 7 + Math.random() * 3, z, { vy: -1.6 - Math.random(), vx: -0.5, life: 5, size: 0.1 + Math.random() * 0.08, size1: 0.08, color: mood === 'ruin' ? '#d8c8ff' : '#ffffff', add: mood === 'ruin' });
      else if (mood === 'forest') fx.spawn('orb', x, y + 0.5 + Math.random() * 2.5, z, { vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.3) * 0.4, vz: (Math.random() - 0.5) * 0.5, life: 3.5, size: 0.02, size1: 0.16, color: '#d8ff80', add: true });
      else if (mood === 'ridge') fx.spawn('spark', x, y + 0.2, z, { vy: 1.2 + Math.random(), vx: (Math.random() - 0.5) * 0.6, life: 3, size: 0.12, size1: 0.02, color: Math.random() > 0.5 ? '#ff9a40' : '#ffd060', add: true });
      else fx.spawn('dust', x, y + 0.6 + Math.random() * 3, z, { vx: 0.5 + Math.random() * 0.5, vy: (Math.random() - 0.4) * 0.25, vz: (Math.random() - 0.5) * 0.3, life: 5, size: 0.03, size1: 0.11, color: '#fff6c8', add: true });
    }
  }

  private fireLights: THREE.PointLight[] = [];

  /** Warme Lichtquelle in der Welt (Rastfeuer, Risse). */
  private addGlow(x: number, z: number, up: number, color: string, intensity: number, dist: number, flicker: boolean): void {
    const l = new THREE.PointLight(color, intensity, dist, 1.5);
    l.position.set(x, this.world.heightAt(x, z) + up, z);
    this.scene.add(l);
    if (flicker) this.fireLights.push(l);
  }

  addActor(a: Actor): void {
    this.actors.add(a);
    this.scene.add(a.group);
  }

  removeActor(a: Actor): void {
    this.actors.delete(a);
    a.dispose();
  }

  // ───────────── Zeit ─────────────

  tween(dur: number, fn: (t: number) => void, e: (t: number) => number = ease.inOut): Promise<void> {
    return new Promise((resolve) => {
      if (dur <= 0) {
        fn(1);
        resolve();
        return;
      }
      fn(0);
      this.tweens.push({ t: 0, dur, fn, resolve, ease: e });
    });
  }

  wait(sec: number): Promise<void> {
    return this.tween(sec, () => {}, ease.linear);
  }

  /** Führt ein Skript aus; währenddessen ist die Steuerung gesperrt. */
  async run<T>(script: () => Promise<T>): Promise<T> {
    this.busyDepth++;
    const prev = this.mode;
    if (this.mode === 'explore') this.mode = 'busy';
    try {
      return await script();
    } catch (err) {
      console.error('Skriptfehler', err);
      throw err;
    } finally {
      this.busyDepth--;
      if (this.busyDepth === 0 && (this.mode === 'busy' || prev === 'explore')) this.mode = 'explore';
    }
  }

  // ───────────── Zustand ─────────────

  syncGates(): void {
    for (const g of GATES) {
      const open = flag(this.state, g.flag);
      this.world.gateOpen[g.id] = open;
      if (g.crystals && open) {
        for (const [x, z] of g.tiles) if (this.world.prop[this.world.idx(x, z)] === P.CRYSTAL) this.view.setProp(x, z, P.NONE);
      }
    }
  }

  giveItem(id: string, n = 1, quiet = false): void {
    addItem(this.state, id, n);
    if (!quiet) {
      audio.sfx('item');
      ui.toast(`Erhalten: ${ITEMS[id].name}${n > 1 ? ' ×' + n : ''}`);
    }
  }

  save(): boolean {
    this.state.x = this.player.x;
    this.state.z = this.player.z;
    return saveState(this.state);
  }

  /** Rasten: Team heilen, Rückkehrpunkt setzen, speichern. */
  rest(x: number, z: number): boolean {
    healParty(this.state);
    this.state.respawn = [x, z];
    return this.save();
  }

  setZone(zid: number, announce = true): void {
    if (zid === this.zone || !zid) return;
    this.zone = zid;
    const zd = ZONES[zid];
    if (announce) ui.banner(zd.name, zd.sub);
    this.pipe.setMood(zd.music);
    if (this.mode !== 'battle') audio.music(zd.music);
  }

  zoneMusic(): string {
    return ZONES[this.zone || 1].music;
  }

  camInfo(): CamInfo {
    return this.cam.info();
  }

  /** Standard-Erkundungskamera auf die Spielfigur ausrichten. */
  aimExploreCam(): void {
    const y = this.world.heightAt(this.player.x, this.player.z);
    this.cam.tLook.set(this.player.x, y + 0.9, this.player.z);
    // Tele-Perspektive von weiter weg: flacht die Szene ab wie ein Miniatur-Diorama
    this.cam.tPos.set(this.player.x, y + 10.9, this.player.z + 11.6);
    this.cam.tFov = 29;
  }

  // ───────────── Schleife ─────────────

  start(): void {
    this.last = performance.now();
    this.aimExploreCam();
    this.cam.snap();
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const raw = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      const steps = this.timeScale > 1 ? Math.round(this.timeScale) : 1;
      for (let i = 0; i < steps; i++) this.step(raw * (this.timeScale > 1 ? 1 : this.timeScale));
      // Schärfeebene liegt auf dem Blickpunkt (Spielfigur bzw. Kampfmitte)
      const fd = this.camera.position.distanceTo(this.cam.look);
      if (this.mode === 'aim') this.pipe.render(0.55, fd + 4, 13);
      else if (this.mode === 'battle') this.pipe.render(0.85, fd, 6.5);
      else this.pipe.render(1, fd, 6);
      this.frames++;
    };
    requestAnimationFrame(frame);
  }

  private step(dt: number): void {
    this.time += dt;
    if (input.anyPress) audio.unlock();
    ui.update(dt);
    // Tweens
    if (this.tweens.length) {
      const done: Tween[] = [];
      for (const tw of this.tweens) {
        tw.t += dt;
        const t = Math.min(1, tw.t / tw.dur);
        tw.fn(tw.ease(t));
        if (t >= 1) done.push(tw);
      }
      if (done.length) {
        this.tweens = this.tweens.filter((t) => !done.includes(t));
        for (const d of done) d.resolve();
      }
    }
    for (const u of this.updaters) u(dt);
    if (this.followCam && (this.mode === 'explore' || this.mode === 'busy')) this.aimExploreCam();
    this.cam.update(dt, this.camera, this.fx.shakeAmt);
    const ci = this.cam.info();
    for (const a of this.actors) a.update(dt, this.world, ci);
    this.fx.update(dt, this.camera);
    this.view.update(dt);
    this.pipe.update(dt, this.cam.look);
    for (let i = 0; i < this.fireLights.length; i++) this.fireLights[i].intensity = 15 + Math.sin(this.time * 9 + i * 2.1) * 2.5 + Math.sin(this.time * 23 + i) * 1.5;
    this.ambient(dt);
    if (this.started) {
      this.state.playtime += dt;
      this.hudTimer -= dt;
      if (this.hudTimer <= 0) {
        this.hudTimer = 0.25;
        this.onHud?.();
      }
    }
    input.endFrame();
  }
}

export const game = new Game();
