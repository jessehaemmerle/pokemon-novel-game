// Sprite-Figuren in der 3D-Welt (Billboards): Menschen, Runlinge, Objekte wie Brunnen/Risse.
import * as THREE from 'three';
import { renderCreature, creatureSize } from '../gfx/creatures';
import { buildHumanSheet, LOOKS, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_UP, type HumanLook } from '../gfx/humans';
import { PC } from '../gfx/pixel';
import { depthMaterialFor } from '../gfx/render';
import { drawBubble, drawShadow, pcTexture } from '../gfx/textures';
import type { World } from './world';

export interface Sheet {
  texture: THREE.Texture;
  cols: number;
  rows: number;
  /** Pixelgröße eines Frames. */
  fw: number;
  fh: number;
}

const sheetCache = new Map<string, Sheet>();

export function sheetFromPC(key: string, frames: PC[], rows = 1): Sheet {
  let s = sheetCache.get(key);
  if (s) return s;
  const fw = frames[0].w;
  const fh = frames[0].h;
  const cols = frames.length / rows;
  const all = new PC(fw * cols, fh * rows);
  frames.forEach((f, i) => all.blit(f, (i % cols) * fw, Math.floor(i / cols) * fh));
  s = { texture: pcTexture(all), cols, rows, fw, fh };
  sheetCache.set(key, s);
  return s;
}

export function creatureSheet(artId: string): Sheet {
  const key = 'c:' + artId;
  return sheetCache.get(key) ?? sheetFromPC(key, renderCreature(artId));
}

export function humanSheet(lookId: string, look?: HumanLook): Sheet {
  const key = 'h:' + lookId;
  let s = sheetCache.get(key);
  if (s) return s;
  const pc = buildHumanSheet(look ?? LOOKS[lookId] ?? LOOKS.villagerA);
  s = { texture: pcTexture(pc), cols: 3, rows: 4, fw: 24, fh: 32 };
  sheetCache.set(key, s);
  return s;
}

/** Sprite einer Kreatur als Daten-URL (für UI). */
const urlCache = new Map<string, string>();
export function creatureIcon(artId: string, frame = 0): string {
  const key = artId + ':' + frame;
  let u = urlCache.get(key);
  if (!u) {
    u = renderCreature(artId)[frame].toCanvas().toDataURL();
    urlCache.set(key, u);
  }
  return u;
}
export function pcIcon(key: string, make: () => PC): string {
  let u = urlCache.get(key);
  if (!u) {
    u = make().toCanvas().toDataURL();
    urlCache.set(key, u);
  }
  return u;
}

const planeGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0, 0.5, 0);
  return g;
})();
const shadowGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
})();
let shadowMat: THREE.MeshBasicMaterial | null = null;
const bubbleTex = new Map<string, THREE.Texture>();

export type ActorKind = 'human' | 'creature' | 'object';

export interface CamInfo {
  /** Kamera-Rechtsvektor in der XZ-Ebene. */
  rx: number;
  rz: number;
  /** Kamera-Vorwärtsvektor in der XZ-Ebene. */
  fx: number;
  fz: number;
  pitch: number;
}

export class Actor {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly shadow: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  private tex: THREE.Texture;
  private bubble: THREE.Mesh | null = null;
  private bubbleSym = '';
  x = 0;
  z = 0;
  /** Zusatzhöhe (Schweben, Sprünge). */
  lift = 0;
  /** Blickrichtung als Winkel: (cos, sin) in XZ. */
  facing = Math.PI / 2;
  moving = false;
  animTime = 0;
  /** Welt-Höhe des Sprites. */
  height: number;
  width: number;
  floats = false;
  kind: ActorKind;
  sheet: Sheet;
  visible = true;
  /** fester Frame (überschreibt Animation), -1 = automatisch */
  fixedFrame = -1;
  flashTime = 0;
  tint = new THREE.Color(1, 1, 1);
  /** Skalierungs-Effekt (z. B. beim Einsaugen in den Siegelstein). */
  squash = 1;
  fps = 2.2;

  constructor(kind: ActorKind, sheet: Sheet, height: number) {
    this.kind = kind;
    this.sheet = sheet;
    this.height = height;
    this.width = (height * sheet.fw) / sheet.fh;
    this.tex = sheet.texture.clone();
    this.tex.needsUpdate = true;
    this.tex.repeat.set(1 / sheet.cols, 1 / sheet.rows);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(planeGeo, this.mat);
    this.mesh.rotation.order = 'YXZ';
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = depthMaterialFor(this.tex);
    if (!shadowMat) shadowMat = new THREE.MeshBasicMaterial({ map: pcTexture(drawShadow()), transparent: true, depthWrite: false, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.renderOrder = 2;
    this.group.add(this.shadow, this.mesh);
  }

  setSheet(sheet: Sheet, height?: number): void {
    this.sheet = sheet;
    if (height) this.height = height;
    this.width = (this.height * sheet.fw) / sheet.fh;
    this.tex.dispose();
    this.tex = sheet.texture.clone();
    this.tex.needsUpdate = true;
    this.tex.repeat.set(1 / sheet.cols, 1 / sheet.rows);
    this.mat.map = this.tex;
    this.mat.needsUpdate = true;
    (this.mesh.customDepthMaterial as THREE.MeshDepthMaterial).map = this.tex;
  }

  setPos(x: number, z: number): void {
    this.x = x;
    this.z = z;
  }

  faceTo(x: number, z: number): void {
    if (Math.abs(x - this.x) + Math.abs(z - this.z) > 0.001) this.facing = Math.atan2(z - this.z, x - this.x);
  }

  dist(o: { x: number; z: number }): number {
    return Math.hypot(o.x - this.x, o.z - this.z);
  }

  emote(sym: '' | '!' | '?' | 'z' | 'heart' | 'dots' | 'quest'): void {
    if (sym === this.bubbleSym) return;
    this.bubbleSym = sym;
    if (!sym) {
      if (this.bubble) this.bubble.visible = false;
      return;
    }
    let t = bubbleTex.get(sym);
    if (!t) {
      t = pcTexture(drawBubble(sym));
      bubbleTex.set(sym, t);
    }
    if (!this.bubble) {
      this.bubble = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, depthTest: false }));
      this.bubble.renderOrder = 10;
      this.group.add(this.bubble);
    }
    (this.bubble.material as THREE.MeshBasicMaterial).map = t;
    this.bubble.visible = true;
  }

  flash(time = 0.35): void {
    this.flashTime = time;
  }

  update(dt: number, world: World, cam: CamInfo): void {
    this.animTime += dt;
    this.group.visible = this.visible;
    if (!this.visible) return;
    const ground = world.heightAt(this.x, this.z);
    const hover = this.floats ? 0.35 + Math.sin(this.animTime * 2.4) * 0.08 : 0;
    this.group.position.set(this.x, ground, this.z);
    const yaw = Math.atan2(-cam.fx, -cam.fz);
    const tilt = cam.pitch * 0.42;
    this.mesh.rotation.set(-tilt, yaw, 0);
    const dx = Math.cos(this.facing);
    const dz = Math.sin(this.facing);
    const right = dx * cam.rx + dz * cam.rz;
    const fwd = dx * cam.fx + dz * cam.fz;
    let col = 0;
    let row = 0;
    let flip = false;
    if (this.kind === 'human') {
      if (Math.abs(right) > Math.abs(fwd) * 1.05) row = right > 0 ? DIR_RIGHT : DIR_LEFT;
      else row = fwd > 0 ? DIR_UP : DIR_DOWN;
      col = this.moving ? 1 + (Math.floor(this.animTime * 7) % 2) : 0;
      if (this.moving && Math.floor(this.animTime * 7) % 4 === 1) col = 0;
      if (this.moving) col = [1, 0, 2, 0][Math.floor(this.animTime * 8) % 4];
    } else if (this.kind === 'creature') {
      flip = right < -0.05 ? true : right > 0.05 ? false : this.mesh.scale.x < 0;
      col = Math.floor(this.animTime * (this.moving ? this.fps * 2.2 : this.fps)) % this.sheet.cols;
    } else {
      col = Math.floor(this.animTime * this.fps) % this.sheet.cols;
    }
    if (this.fixedFrame >= 0) col = this.fixedFrame % this.sheet.cols;
    this.tex.offset.set(col / this.sheet.cols, 1 - (row + 1) / this.sheet.rows);
    const hop = this.kind === 'creature' && this.moving && !this.floats ? Math.abs(Math.sin(this.animTime * 9)) * 0.12 : 0;
    this.mesh.position.y = hover + this.lift + hop;
    this.mesh.scale.set((flip ? -1 : 1) * this.width * this.squash, this.height * this.squash, 1);
    const sh = this.width * 0.8 * Math.max(0.3, 1 - (hover + this.lift) * 0.25) * this.squash;
    this.shadow.scale.set(sh, 1, sh * 0.5);
    this.shadow.position.y = 0.04;
    this.shadow.rotation.y = yaw;
    if (this.flashTime > 0) {
      this.flashTime -= dt;
      const on = Math.floor(this.flashTime * 16) % 2 === 0;
      this.mat.color.setRGB(on ? 1 : 1.0, on ? 0.35 : 1, on ? 0.35 : 1);
      this.mesh.visible = this.flashTime > 0.18 ? Math.floor(this.flashTime * 20) % 2 === 0 : true;
      if (this.flashTime <= 0) {
        this.mat.color.copy(this.tint);
        this.mesh.visible = true;
      }
    } else {
      this.mat.color.copy(this.tint);
    }
    if (this.bubble && this.bubble.visible) {
      this.bubble.rotation.set(0, yaw, 0);
      this.bubble.position.y = this.height + hover + this.lift + 0.1 + Math.sin(this.animTime * 4) * 0.04;
      this.bubble.scale.set(0.5, 0.56, 1);
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.tex.dispose();
    this.mat.dispose();
  }
}

export function makeCreatureActor(artId: string, scale: number, floats = false): Actor {
  const sheet = creatureSheet(artId);
  const a = new Actor('creature', sheet, scale * (creatureSize(artId) >= 64 ? 1 : 1));
  a.floats = floats;
  return a;
}

export function makeHumanActor(lookId: string): Actor {
  return new Actor('human', humanSheet(lookId), 1.55);
}

export function makeObjectActor(key: string, frames: PC[], height: number): Actor {
  const a = new Actor('object', sheetFromPC('o:' + key, frames), height);
  a.fps = 3;
  a.shadow.visible = false;
  return a;
}
