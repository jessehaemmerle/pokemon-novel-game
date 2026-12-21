// Partikel- und Effektsystem. Pixel-Partikel (instanziert, kamerazugewandt), Strahlen,
// Bodenringe, Felsnadeln, Bodenfeuer. Wird von Attacken-Animationen und der Welt genutzt.
import * as THREE from 'three';
import { getPC, pcTexture, type ParticleKind } from '../gfx/assets';
import type { World } from '../world/world';

interface Particle {
  kind: ParticleKind;
  add: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  rot: number;
  spin: number;
  gravity: number;
  drag: number;
  color: THREE.Color;
  color1: THREE.Color | null;
  ground: boolean;
}

export interface SpawnOpts {
  vx?: number; vy?: number; vz?: number;
  life?: number;
  size?: number;
  size1?: number;
  color?: string | number;
  color1?: string | number;
  add?: boolean;
  gravity?: number;
  drag?: number;
  rot?: number;
  spin?: number;
  /** Am Boden abprallen/liegen bleiben. */
  ground?: boolean;
}

export interface BurstOpts extends SpawnOpts {
  speed?: number;
  up?: number;
  spread?: number;
  colors?: (string | number)[];
  sizeVar?: number;
  lifeVar?: number;
}

interface Emitter {
  fn: (dt: number) => void;
  time: number;
  dur: number;
  acc: number;
  rate: number;
  dead: boolean;
}

const CAP = 320;

export class FX {
  readonly group = new THREE.Group();
  private parts: Particle[] = [];
  private meshes = new Map<string, THREE.InstancedMesh>();
  private textures = new Map<ParticleKind, THREE.Texture>();
  private emitters: Emitter[] = [];
  private geo = new THREE.PlaneGeometry(1, 1);
  private tmpM = new THREE.Matrix4();
  private tmpQ = new THREE.Quaternion();
  private tmpQ2 = new THREE.Quaternion();
  private tmpS = new THREE.Vector3();
  private tmpP = new THREE.Vector3();
  private tmpC = new THREE.Color();
  private zAxis = new THREE.Vector3(0, 0, 1);
  private transient: { obj: THREE.Object3D; life: number; max: number; update: (t: number, obj: THREE.Object3D) => void }[] = [];
  private spikes: THREE.Mesh[] = [];
  shakeAmt = 0;
  private fires = new Map<number, Emitter>();

  constructor(readonly world: World) {}

  private mesh(kind: ParticleKind, add: boolean): THREE.InstancedMesh {
    const key = kind + (add ? '+' : '');
    let m = this.meshes.get(key);
    if (!m) {
      let t = this.textures.get(kind);
      if (!t) {
        t = pcTexture(getPC('fx/particle_' + kind));
        this.textures.set(kind, t);
      }
      const mat = add
        ? new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
        : new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, fog: false });
      m = new THREE.InstancedMesh(this.geo, mat, CAP);
      m.count = 0;
      m.frustumCulled = false;
      m.renderOrder = add ? 6 : 5;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      this.meshes.set(key, m);
      this.group.add(m);
    }
    return m;
  }

  spawn(kind: ParticleKind, x: number, y: number, z: number, o: SpawnOpts = {}): void {
    if (this.parts.length > 1400) return;
    this.parts.push({
      kind,
      add: !!o.add,
      x, y, z,
      vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0,
      life: o.life ?? 0.6,
      max: o.life ?? 0.6,
      s0: o.size ?? 0.3,
      s1: o.size1 ?? 0,
      rot: o.rot ?? 0,
      spin: o.spin ?? 0,
      gravity: o.gravity ?? 0,
      drag: o.drag ?? 0,
      color: new THREE.Color(o.color ?? 0xffffff),
      color1: o.color1 !== undefined ? new THREE.Color(o.color1) : null,
      ground: !!o.ground,
    });
  }

  burst(kind: ParticleKind, p: THREE.Vector3 | { x: number; y: number; z: number }, n: number, o: BurstOpts = {}): void {
    const speed = o.speed ?? 2.5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.5) * Math.PI * (o.spread ?? 1);
      const sp = speed * (0.4 + Math.random() * 0.8);
      const color = o.colors ? o.colors[Math.floor(Math.random() * o.colors.length)] : o.color;
      this.spawn(kind, p.x, p.y, p.z, {
        ...o,
        color,
        vx: Math.cos(a) * Math.cos(e) * sp + (o.vx ?? 0),
        vy: Math.sin(e) * sp + (o.up ?? 0) + (o.vy ?? 0),
        vz: Math.sin(a) * Math.cos(e) * sp + (o.vz ?? 0),
        life: (o.life ?? 0.6) * (1 - (o.lifeVar ?? 0.4) * Math.random()),
        size: (o.size ?? 0.3) * (1 - (o.sizeVar ?? 0.4) * Math.random()),
        rot: o.spin ? Math.random() * 6.28 : o.rot,
      });
    }
  }

  /** Dauerquelle: ruft fn mit `rate` pro Sekunde für `dur` Sekunden auf. */
  emit(dur: number, rate: number, fn: () => void): Emitter {
    const e: Emitter = { fn, time: 0, dur, acc: 0, rate, dead: false };
    this.emitters.push(e);
    return e;
  }

  /** Bodenfeuer auf einer Kachel (bis stopFire). */
  fire(tx: number, tz: number): void {
    const key = tz * 1000 + tx;
    if (this.fires.has(key)) return;
    const e = this.emit(9999, 7, () => {
      const x = tx + Math.random();
      const z = tz + Math.random();
      const y = this.world.heightAt(x, z) + 0.1;
      this.spawn('flame', x, y, z, { vy: 0.9 + Math.random() * 0.8, life: 0.55 + Math.random() * 0.3, size: 0.42, size1: 0.05, color: Math.random() > 0.5 ? '#ffb030' : '#ff6a20', color1: '#c82a10', add: true });
      if (Math.random() < 0.18) this.spawn('smoke', x, y + 0.5, z, { vy: 1.1, life: 1.1, size: 0.3, size1: 0.7, color: '#4a4448' });
    });
    this.fires.set(key, e);
  }

  stopFire(tx: number, tz: number): void {
    const key = tz * 1000 + tx;
    const e = this.fires.get(key);
    if (e) {
      e.dead = true;
      this.fires.delete(key);
    }
  }

  stopAllFires(): [number, number][] {
    const out: [number, number][] = [];
    for (const [key, e] of this.fires) {
      e.dead = true;
      out.push([key % 1000, Math.floor(key / 1000)]);
    }
    this.fires.clear();
    return out;
  }

  shake(amount: number): void {
    this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  /** Additiver Strahl zwischen zwei Punkten. */
  beam(from: THREE.Vector3, to: THREE.Vector3, color: string, width: number, dur: number): void {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const m = new THREE.Mesh(geo, mat);
    const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.scale.set(0.45, 0.45, 1.001);
    m.add(core);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    m.position.copy(mid);
    m.lookAt(to);
    const len = from.distanceTo(to);
    m.renderOrder = 7;
    this.group.add(m);
    this.transient.push({
      obj: m,
      life: dur,
      max: dur,
      update: (t) => {
        const w = width * Math.sin(Math.min(1, t * 1.15) * Math.PI) * (0.85 + Math.random() * 0.3);
        m.scale.set(Math.max(0.001, w), Math.max(0.001, w), len);
      },
    });
  }

  /** Flacher Ring am Boden, der sich ausdehnt. */
  ring(x: number, z: number, color: string, r0: number, r1: number, dur: number, yOff = 0.08): void {
    const geo = new THREE.RingGeometry(0.82, 1, 20);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, this.world.heightAt(x, z) + yOff, z);
    m.renderOrder = 4;
    this.group.add(m);
    this.transient.push({
      obj: m,
      life: dur,
      max: dur,
      update: (t) => {
        const r = r0 + (r1 - r0) * (1 - (1 - t) * (1 - t));
        m.scale.set(r, 1, r);
        mat.opacity = 1 - t;
      },
    });
  }

  /** Senkrechter Lichtkegel (z. B. Fang-Effekt, Heilung). */
  pillar(x: number, z: number, color: string, radius: number, height: number, dur: number): void {
    const geo = new THREE.CylinderGeometry(radius, radius, height, 8, 1, true);
    geo.translate(0, height / 2, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, this.world.heightAt(x, z), z);
    m.renderOrder = 6;
    this.group.add(m);
    this.transient.push({
      obj: m,
      life: dur,
      max: dur,
      update: (t) => {
        const k = Math.sin(t * Math.PI);
        m.scale.set(0.3 + k, 1, 0.3 + k);
        mat.opacity = k * 0.75;
      },
    });
  }

  /** Felsnadeln, die aus dem Boden schießen und (optional) stehen bleiben. */
  rockSpikes(x: number, z: number, n: number, color = '#8e897e', persist = true): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = i === 0 ? 0 : 0.3 + Math.random() * 0.9;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const h = 0.5 + Math.random() * 0.9;
      const geo = new THREE.ConeGeometry(0.16 + Math.random() * 0.16, h, 4);
      geo.translate(0, h / 2, 0);
      const c = new THREE.Color(color);
      const cols: number[] = [];
      const posAttr = geo.getAttribute('position');
      for (let k = 0; k < posAttr.count; k++) {
        const shade = 0.6 + ((posAttr.getX(k) < 0 ? 0.35 : 0) + (posAttr.getY(k) > h * 0.5 ? 0.2 : 0));
        cols.push(c.r * shade, c.g * shade, c.b * shade);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
      const gy = this.world.heightAt(px, pz);
      m.position.set(px, gy - h, pz);
      m.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.5);
      this.group.add(m);
      const delay = i * 0.04;
      this.transient.push({
        obj: m,
        life: persist ? 0.4 + delay : 1.4,
        max: persist ? 0.4 + delay : 1.4,
        update: (t, obj) => {
          const tt = Math.max(0, (t * (persist ? 0.4 + delay : 1.4) - delay) / 0.22);
          const k = Math.min(1, tt);
          let y = gy - h + h * (1 - (1 - k) * (1 - k));
          if (!persist && t > 0.75) y -= ((t - 0.75) / 0.25) * h;
          obj.position.y = y;
        },
      });
      if (persist) {
        // bleibt stehen – transient entfernt es nicht (siehe update)
        (m.userData as { keep?: boolean }).keep = true;
        this.spikes.push(m);
        if (this.spikes.length > 70) this.spikes.shift()!.removeFromParent();
      }
    }
    this.burst('dust', { x, y: this.world.heightAt(x, z) + 0.2, z }, 8, { speed: 2, up: 1.2, life: 0.6, size: 0.5, color: '#b8a888', gravity: -2 });
  }

  /** Entfernt Felsnadeln in einem Umkreis (z. B. durch Wirbelsturm). */
  clearSpikes(x: number, z: number, r: number): void {
    this.spikes = this.spikes.filter((m) => {
      if (Math.hypot(m.position.x - x, m.position.z - z) < r) {
        m.removeFromParent();
        return false;
      }
      return true;
    });
  }

  update(dt: number, camera: THREE.Camera): void {
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6 - this.shakeAmt * dt * 4);
    // Quellen
    for (const e of this.emitters) {
      if (e.dead) continue;
      e.time += dt;
      e.acc += dt * e.rate;
      while (e.acc >= 1) {
        e.acc -= 1;
        e.fn(dt);
      }
      if (e.time >= e.dur) e.dead = true;
    }
    if (this.emitters.length > 40 || this.emitters.some((e) => e.dead)) this.emitters = this.emitters.filter((e) => !e.dead);
    // Partikel
    const counts = new Map<THREE.InstancedMesh, number>();
    for (const m of this.meshes.values()) counts.set(m, 0);
    const camQ = camera.quaternion;
    let w = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.gravity * dt;
      if (p.drag) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.ground) {
        const gy = this.world.heightAt(p.x, p.z) + 0.05;
        if (p.y < gy) {
          p.y = gy;
          p.vy = -p.vy * 0.35;
          p.vx *= 0.6;
          p.vz *= 0.6;
          p.spin *= 0.5;
        }
      }
      p.rot += p.spin * dt;
      this.parts[w++] = p;
      const mesh = this.mesh(p.kind, p.add);
      const n = counts.get(mesh) ?? 0;
      if (n >= CAP) continue;
      const t = 1 - p.life / p.max;
      const s = Math.max(0.001, p.s0 + (p.s1 - p.s0) * t);
      this.tmpQ.copy(camQ);
      if (p.rot) {
        this.tmpQ2.setFromAxisAngle(this.zAxis, p.rot);
        this.tmpQ.multiply(this.tmpQ2);
      }
      this.tmpM.compose(this.tmpP.set(p.x, p.y, p.z), this.tmpQ, this.tmpS.set(s, s, s));
      mesh.setMatrixAt(n, this.tmpM);
      if (p.color1) this.tmpC.copy(p.color).lerp(p.color1, t);
      else this.tmpC.copy(p.color);
      mesh.setColorAt(n, this.tmpC);
      counts.set(mesh, n + 1);
    }
    this.parts.length = w;
    for (const [m, n] of counts) {
      m.count = n;
      if (n > 0) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    // Vergängliche Objekte
    for (const tr of this.transient) {
      tr.life -= dt;
      tr.update(Math.min(1, 1 - tr.life / tr.max), tr.obj);
      if (tr.life <= 0 && !(tr.obj.userData as { keep?: boolean }).keep) {
        tr.obj.removeFromParent();
        const mm = tr.obj as THREE.Mesh;
        mm.geometry?.dispose?.();
      }
    }
    if (this.transient.some((t) => t.life <= 0)) this.transient = this.transient.filter((t) => t.life > 0);
  }
}
