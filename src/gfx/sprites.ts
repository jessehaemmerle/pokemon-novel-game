// Kreaturen-Sprites zur Laufzeit: kommen aus dem geladenen Atlas (assets/creatures.png)
// oder aus Einzeldateien unter public/sprites (CC0-Paket, eigene Sprites).
import { creatureFromAtlas } from './assets';
import { PC } from './pixel';

const cache = new Map<string, PC[]>();

export function setCreatureOverride(id: string, frames: PC[]): void {
  cache.set(id, frames);
}

/**
 * Lädt Sprite-Dateien: sprites/manifest.json = { "<art-id>": "datei.png" | { file, flip } , … }.
 * Ein PNG enthält 1 oder 2 Frames nebeneinander (quadratisch), Blick nach rechts.
 */
export async function loadSpriteOverrides(base = './sprites/'): Promise<number> {
  try {
    const res = await fetch(base + 'manifest.json');
    if (!res.ok) return 0;
    const manifest = (await res.json()) as Record<string, string | { file: string; flip?: boolean }>;
    let n = 0;
    await Promise.all(
      Object.entries(manifest).map(async ([id, entry]) => {
        try {
          const file = typeof entry === 'string' ? entry : entry.file;
          const flip = typeof entry !== 'string' && !!entry.flip;
          const img = new Image();
          img.src = base + file;
          await img.decode();
          const frames = img.width >= img.height * 2 ? 2 : 1;
          const fw = Math.floor(img.width / frames);
          const cv = document.createElement('canvas');
          cv.width = img.width;
          cv.height = img.height;
          const ctx = cv.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          const out: PC[] = [];
          for (let f = 0; f < 2; f++) {
            const pc = new PC(fw, img.height);
            pc.data.set(ctx.getImageData((f % frames) * fw, 0, fw, img.height).data);
            out.push(flip ? new PC(fw, img.height).blit(pc, 0, 0, true) : pc);
          }
          setCreatureOverride(id, out);
          n++;
        } catch {
          /* einzelne Datei fehlt – Platzhalter bleibt */
        }
      }),
    );
    return n;
  } catch {
    return 0;
  }
}

/** Beide Idle-Frames einer Kreatur. Fehlt die Grafik, erscheint ein Platzhalter. */
export function renderCreature(id: string): PC[] {
  let frames = cache.get(id);
  if (frames) return frames;
  const loaded = creatureFromAtlas(id) ?? creatureFromAtlas('moosel');
  if (!loaded) throw new Error('Kreaturen-Atlas nicht geladen');
  frames = loaded;
  cache.set(id, frames);
  return frames;
}

export function creatureSize(id: string): number {
  return renderCreature(id)[0].h;
}
