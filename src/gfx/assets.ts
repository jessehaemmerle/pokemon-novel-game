// Laufzeit-Zugriff auf die Grafik-Assets. Alle Grafiken liegen als PNG-Dateien unter
// public/assets/ und werden beim Start nur geladen – zur Laufzeit wird nichts gezeichnet.
// (Erzeugt wurden die Dateien einmalig mit tools/bake.*; siehe README.)
import * as THREE from 'three';
import { PC } from './pixel';
import { ATLAS_COLS, T, TILE_PX, pcTexture, textureFromCanvas, type ParticleKind } from './textures';

export { ATLAS_COLS, T, TILE_PX, pcTexture, textureFromCanvas, type ParticleKind };

interface Manifest {
  images: Record<string, string>;
  creatures: { file: string; cell: number; cols: number; index: Record<string, [number, number, number]> };
}

const store = new Map<string, PC>();
let creatureAtlas: { data: ImageData; cell: number; index: Record<string, [number, number, number]> } | null = null;

async function loadImageData(url: string): Promise<ImageData> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth;
  cv.height = img.naturalHeight;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, cv.width, cv.height);
}

/** Lädt alle Grafikdateien. Muss vor dem Spielstart abgeschlossen sein. */
export async function loadAssets(base = './assets/', onProgress?: (done: number, total: number) => void): Promise<void> {
  const res = await fetch(base + 'manifest.json');
  if (!res.ok) throw new Error('Grafik-Manifest fehlt (assets/manifest.json)');
  const manifest = (await res.json()) as Manifest;
  const entries = Object.entries(manifest.images);
  let done = 0;
  const total = entries.length + 1;
  await Promise.all([
    ...entries.map(async ([key, file]) => {
      const d = await loadImageData(base + file);
      const pc = new PC(d.width, d.height);
      pc.data.set(d.data);
      store.set(key, pc);
      onProgress?.(++done, total);
    }),
    (async () => {
      const data = await loadImageData(base + manifest.creatures.file);
      creatureAtlas = { data, cell: manifest.creatures.cell, index: manifest.creatures.index };
      onProgress?.(++done, total);
    })(),
  ]);
}

export function hasPC(key: string): boolean {
  return store.has(key);
}

export function getPC(key: string): PC {
  const pc = store.get(key);
  if (!pc) throw new Error('Grafik fehlt: ' + key);
  return pc;
}

/** Beide Idle-Frames einer Kreatur aus dem Atlas (oder null, wenn nicht enthalten). */
export function creatureFromAtlas(id: string): PC[] | null {
  const a = creatureAtlas;
  const e = a?.index[id];
  if (!a || !e) return null;
  const [col, row, size] = e;
  const frames: PC[] = [];
  for (let f = 0; f < 2; f++) {
    const pc = new PC(size, size);
    const x0 = (col * 2 + f) * a.cell;
    const y0 = row * a.cell;
    for (let y = 0; y < size; y++) {
      const src = ((y0 + y) * a.data.width + x0) * 4;
      pc.data.set(a.data.data.subarray(src, src + size * 4), y * size * 4);
    }
    frames.push(pc);
  }
  return frames;
}

export function creatureSizeInAtlas(id: string): number {
  return creatureAtlas?.index[id]?.[2] ?? 48;
}

export interface TileAtlas {
  canvas: HTMLCanvasElement;
  texture: THREE.Texture;
  uv(index: number): [number, number, number, number];
}

/** Bodenatlas aus der geladenen Datei world/tiles. */
export function loadTileAtlas(): TileAtlas {
  const canvas = getPC('world/tiles').toCanvas();
  const texture = textureFromCanvas(canvas);
  // 64-Bit-Look: Umgebungstexturen werden weich (bilinear) gefiltert, Figuren bleiben pixelscharf
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  const tp = canvas.width / ATLAS_COLS;
  const inset = 1.0;
  return {
    canvas,
    texture,
    uv(index: number) {
      const cx = index % ATLAS_COLS;
      const cy = Math.floor(index / ATLAS_COLS);
      const u0 = (cx * tp + inset) / canvas.width;
      const u1 = ((cx + 1) * tp - inset) / canvas.width;
      const v1 = 1 - (cy * tp + inset) / canvas.height;
      const v0 = 1 - ((cy + 1) * tp - inset) / canvas.height;
      return [u0, v0, u1, v1];
    },
  };
}

/** Kachelbare Textur (Wiederholung), wahlweise weich gefiltert. */
export function repeatTexture(key: string, linear = false, data = false): THREE.CanvasTexture {
  const t = pcTexture(getPC(key));
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  if (linear) {
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    if (data) t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
  }
  return t;
}

export function houseTextures(variant: number): { wallDoor: THREE.Texture; wallWindow: THREE.Texture; roof: THREE.Texture } {
  const v = variant % 4;
  return { wallDoor: repeatTexture('world/wall_door_' + v, true), wallWindow: repeatTexture('world/wall_window_' + v, true), roof: repeatTexture('world/roof_' + v, true) };
}

/** Weich gefilterte Sprite-Textur für Vegetation und Felsen. */
export function softTexture(key: string): THREE.CanvasTexture {
  const t = pcTexture(getPC(key));
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function bubbleKey(sym: string): string {
  return 'fx/bubble_' + (sym === '!' ? 'alert' : sym === '?' ? 'ask' : sym);
}
