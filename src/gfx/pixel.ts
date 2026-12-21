// Mini-Pixelart-Engine: Formen werden mit Farbrampen schattiert (Licht von oben links),
// leicht gedithert und automatisch konturiert. Daraus entstehen alle Sprites des Spiels –
// es gibt keine externen Bilddateien.

export type Ramp = string[];

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const LIGHT = (() => {
  const v = [-0.5, -0.68, 0.54];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

const rgbCache = new Map<string, [number, number, number]>();
export function hexToRgb(hex: string): [number, number, number] {
  let c = rgbCache.get(hex);
  if (!c) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, c);
  }
  return c;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 1) + 1) % 1;
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/**
 * Baut aus einer Grundfarbe eine Rampe (dunkel → hell) mit Farbtonverschiebung:
 * Schatten wandern ins Kühle, Lichter ins Warme – der typische 32-Bit-Sprite-Look.
 */
export function ramp(base: string, n = 5, spread = 0.5, hueShift = 0.07): Ramp {
  const [r, g, b] = hexToRgb(base);
  const [h, s, l] = rgbToHsl(r, g, b);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const d = t - 0.55;
    let li = l + d * spread;
    li = Math.max(0.04, Math.min(0.97, li));
    // Schatten Richtung Blau/Violett (0.7), Lichter Richtung Gelb (0.14)
    const target = d < 0 ? 0.7 : 0.14;
    let dh = target - h;
    if (dh > 0.5) dh -= 1;
    if (dh < -0.5) dh += 1;
    const hi = h + dh * Math.abs(d) * hueShift * 2.2;
    const si = Math.max(0, Math.min(1, s * (d < 0 ? 1 + -d * 0.25 : 1 - d * 0.35)));
    const [rr, gg, bb] = hslToRgb(hi, si, li);
    out.push(rgbToHex(rr, gg, bb));
  }
  return out;
}

export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex(ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t);
}

export interface ShapeOpts {
  /** Drehung in Grad (nur Ellipsen). */
  rot?: number;
  /** Selbstleuchtend: radiale Rampe statt Lichtschattierung. */
  glow?: boolean;
  /** Keine Trennkontur zu bereits gezeichneten Teilen. */
  noSep?: boolean;
  /** Dither-Stärke 0..1 (Standard 0.3). */
  dither?: number;
  /** Helligkeitsversatz -1..1. */
  bias?: number;
  /** Flach (keine Kugelschattierung), nur vertikaler Verlauf. */
  flat?: boolean;
}

export class PC {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  private idx(x: number, y: number): number {
    return (y * this.w + x) * 4;
  }

  alpha(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.data[this.idx(x, y) + 3];
  }

  set(x: number, y: number, hex: string, a = 255): void {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const c = hexToRgb(hex);
    const i = this.idx(x, y);
    if (a >= 255) {
      this.data[i] = c[0];
      this.data[i + 1] = c[1];
      this.data[i + 2] = c[2];
      this.data[i + 3] = 255;
    } else {
      const t = a / 255;
      const ea = this.data[i + 3] / 255;
      this.data[i] = c[0] * t + this.data[i] * (1 - t);
      this.data[i + 1] = c[1] * t + this.data[i + 1] * (1 - t);
      this.data[i + 2] = c[2] * t + this.data[i + 2] * (1 - t);
      this.data[i + 3] = Math.max(ea, t) * 255;
    }
  }

  /** Einzelne Pixel / kleine Details. */
  px(x: number, y: number, hex: string): this {
    this.set(x, y, hex);
    return this;
  }

  rect(x: number, y: number, w: number, h: number, hex: string, a = 255): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hex, a);
    return this;
  }

  clearPx(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[this.idx(x, y) + 3] = 0;
  }

  private darkenAt(x: number, y: number, f: number): void {
    const i = this.idx(x, y);
    this.data[i] *= f;
    this.data[i + 1] *= f * 0.96;
    this.data[i + 2] = Math.min(255, this.data[i + 2] * (f + 0.06));
  }

  /**
   * Generische Form: fn liefert pro Pixelzentrum eine Helligkeit 0..1 oder -1 (außerhalb).
   */
  shape(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => number, rmp: Ramp, opts: ShapeOpts = {}): this {
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(this.w - 1, Math.ceil(x1));
    y1 = Math.min(this.h - 1, Math.ceil(y1));
    if (x1 < x0 || y1 < y0) return this;
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    const vals = new Float32Array(bw * bh);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        vals[(y - y0) * bw + (x - x0)] = fn(x + 0.5, y + 0.5);
      }
    }
    const inside = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && vals[(y - y0) * bw + (x - x0)] >= 0;
    // Trennkontur: bereits vorhandene Pixel direkt neben der neuen Form abdunkeln
    if (!opts.noSep && !opts.glow) {
      for (let y = y0 - 1; y <= y1 + 1; y++) {
        for (let x = x0 - 1; x <= x1 + 1; x++) {
          if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
          if (inside(x, y) || this.alpha(x, y) === 0) continue;
          if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)) this.darkenAt(x, y, 0.62);
        }
      }
    }
    const n = rmp.length;
    const dither = opts.dither ?? 0.3;
    const bias = opts.bias ?? 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let v = vals[(y - y0) * bw + (x - x0)];
        if (v < 0) continue;
        v = Math.max(0, Math.min(0.999, v + bias));
        const th = (BAYER4[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * dither;
        let k = Math.floor(v * n + th);
        k = Math.max(0, Math.min(n - 1, k));
        this.set(x, y, rmp[k]);
      }
    }
    return this;
  }

  /** Schattierte Ellipse (Kugel-Normalen). */
  ellipse(cx: number, cy: number, rx: number, ry: number, rmp: Ramp, opts: ShapeOpts = {}): this {
    const rot = ((opts.rot ?? 0) * Math.PI) / 180;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const r = Math.max(rx, ry) + 1;
    return this.shape(
      cx - r,
      cy - r,
      cx + r,
      cy + r,
      (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const lx = (dx * cs + dy * sn) / rx;
        const ly = (-dx * sn + dy * cs) / ry;
        const d2 = lx * lx + ly * ly;
        if (d2 > 1) return -1;
        if (opts.glow) return 1 - Math.sqrt(d2);
        if (opts.flat) return 0.72 - (dy / (ry * 2) + 0.5) * 0.45;
        const nz = Math.sqrt(1 - d2);
        // Normale zurück in Bildraum drehen
        const nx = lx * cs - ly * sn;
        const ny = lx * sn + ly * cs;
        const dot = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
        return 0.18 + Math.max(0, dot) * 0.8;
      },
      rmp,
      opts,
    );
  }

  /** Dicke Linie / Kapsel – als Zylinder schattiert. Für Beine, Schweife, Hörner. w1 = Enddicke. */
  limb(x1: number, y1: number, x2: number, y2: number, w: number, rmp: Ramp, opts: ShapeOpts & { w1?: number } = {}): this {
    const w1 = opts.w1 ?? w;
    const r = Math.max(w, w1) / 2 + 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    return this.shape(
      Math.min(x1, x2) - r,
      Math.min(y1, y2) - r,
      Math.max(x1, x2) + r,
      Math.max(y1, y2) + r,
      (x, y) => {
        let t = ((x - x1) * dx + (y - y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const px = x1 + dx * t;
        const py = y1 + dy * t;
        const rad = (w + (w1 - w) * t) / 2;
        const ox = x - px;
        const oy = y - py;
        const d = Math.hypot(ox, oy);
        if (d > rad) return -1;
        if (opts.glow) return 1 - d / rad;
        const nx = ox / rad;
        const ny = oy / rad;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const dot = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
        return 0.18 + Math.max(0, dot) * 0.8;
      },
      rmp,
      opts,
    );
  }

  /** Polygon mit Verlauf (oben links hell). */
  poly(pts: number[][], rmp: Ramp, opts: ShapeOpts = {}): this {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p[0]);
      minY = Math.min(minY, p[1]);
      maxX = Math.max(maxX, p[0]);
      maxY = Math.max(maxY, p[1]);
    }
    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    return this.shape(
      minX,
      minY,
      maxX,
      maxY,
      (x, y) => {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const xi = pts[i][0];
          const yi = pts[i][1];
          const xj = pts[j][0];
          const yj = pts[j][1];
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (!inside) return -1;
        if (opts.glow) return 1 - Math.min(1, Math.hypot((x - (minX + bw / 2)) / (bw / 2), (y - (minY + bh / 2)) / (bh / 2)));
        const u = (x - minX) / bw;
        const v = (y - minY) / bh;
        return 0.82 - v * 0.42 - u * 0.22;
      },
      rmp,
      opts,
    );
  }

  /**
   * Auge. style: 'dot' (klein), 'big' (weiß + Iris), 'fierce' (mit Braue), 'closed'.
   */
  eye(x: number, y: number, style: 'dot' | 'big' | 'fierce' | 'closed' | 'glow' = 'dot', iris = '#20242e', size = 1): this {
    x = Math.round(x);
    y = Math.round(y);
    const dark = '#14121c';
    if (style === 'closed') {
      this.rect(x - 1, y, 3, 1, dark);
      return this;
    }
    if (style === 'glow') {
      this.rect(x - 1, y - 1, 2 + size, 2 + size, iris);
      this.set(x - 1, y - 1, '#ffffff');
      return this;
    }
    if (style === 'dot') {
      this.rect(x - 1, y - 1, 2, 3, dark);
      this.set(x - 1, y - 1, '#ffffff');
      return this;
    }
    const w = 3 + size;
    const h = 4 + size;
    // Sklera
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const corner = (i === 0 || i === w - 1) && (j === 0 || j === h - 1);
        if (!corner) this.set(x - 1 + i, y - 2 + j, '#f6f4ee');
      }
    }
    // Iris + Pupille (blickt nach rechts)
    this.rect(x + (w - 3), y - 1, 2, h - 1, iris);
    this.rect(x + (w - 3), y, 2, h - 3, dark);
    this.set(x + (w - 3), y - 1, '#ffffff');
    // Lidkante
    this.rect(x - 1, y - 3, w, 1, dark);
    if (style === 'fierce') {
      this.set(x - 1, y - 3, dark);
      this.set(x - 2, y - 4, dark);
      this.rect(x - 1, y - 2, 2, 1, dark);
    }
    return this;
  }

  /** Außenkontur: transparente Pixel neben Farbe werden dunkel (farbig, nicht schwarz). */
  outline(tint = 0.3): this {
    const src = new Uint8ClampedArray(this.data);
    const a = (x: number, y: number) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : src[(y * this.w + x) * 4 + 3]);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (a(x, y) > 0) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (a(x + dx, y + dy) > 0) {
            const i = ((y + dy) * this.w + (x + dx)) * 4;
            r += src[i];
            g += src[i + 1];
            b += src[i + 2];
            n++;
          }
        }
        if (n > 0) {
          const i = this.idx(x, y);
          this.data[i] = (r / n) * tint;
          this.data[i + 1] = (g / n) * tint * 0.9;
          this.data[i + 2] = Math.min(255, (b / n) * tint + 14);
          this.data[i + 3] = 255;
        }
      }
    }
    return this;
  }

  blit(src: PC, dx: number, dy: number, flipX = false): this {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const sx = flipX ? src.w - 1 - x : x;
        const si = (y * src.w + sx) * 4;
        const a = src.data[si + 3];
        if (a === 0) continue;
        const tx = dx + x;
        const ty = dy + y;
        if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
        const ti = this.idx(tx, ty);
        if (a === 255) {
          this.data[ti] = src.data[si];
          this.data[ti + 1] = src.data[si + 1];
          this.data[ti + 2] = src.data[si + 2];
          this.data[ti + 3] = 255;
        } else {
          const t = a / 255;
          this.data[ti] = src.data[si] * t + this.data[ti] * (1 - t);
          this.data[ti + 1] = src.data[si + 1] * t + this.data[ti + 1] * (1 - t);
          this.data[ti + 2] = src.data[si + 2] * t + this.data[ti + 2] * (1 - t);
          this.data[ti + 3] = Math.max(this.data[ti + 3], a);
        }
      }
    }
    return this;
  }

  /** Ersetzt Farben (für Regionalformen / Paletten-Varianten). map: hex → hex. */
  recolor(fn: (r: number, g: number, b: number) => [number, number, number]): this {
    for (let i = 0; i < this.data.length; i += 4) {
      if (this.data[i + 3] === 0) continue;
      const c = fn(this.data[i], this.data[i + 1], this.data[i + 2]);
      this.data[i] = c[0];
      this.data[i + 1] = c[1];
      this.data[i + 2] = c[2];
    }
    return this;
  }

  toCanvas(scale = 1): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    img.data.set(this.data);
    ctx.putImageData(img, 0, 0);
    if (scale === 1) return cv;
    const out = document.createElement('canvas');
    out.width = this.w * scale;
    out.height = this.h * scale;
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(cv, 0, 0, out.width, out.height);
    return out;
  }
}

/** Farbtonrotation (für Regionalformen). */
export function hueRotate(deg: number, satMul = 1, lightAdd = 0): (r: number, g: number, b: number) => [number, number, number] {
  return (r, g, b) => {
    const [h, s, l] = rgbToHsl(r, g, b);
    return hslToRgb(h + deg / 360, Math.max(0, Math.min(1, s * satMul)), Math.max(0, Math.min(1, l + lightAdd)));
  };
}

/** Färbt gezielt einen Farbtonbereich um (z. B. nur das Grün einer Kreatur). */
export function hueRemap(fromDeg: number, widthDeg: number, toDeg: number, satMul = 1, lightAdd = 0): (r: number, g: number, b: number) => [number, number, number] {
  return (r, g, b) => {
    const [h, s, l] = rgbToHsl(r, g, b);
    let d = h * 360 - fromDeg;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    if (Math.abs(d) > widthDeg || s < 0.12) return [r, g, b];
    return hslToRgb((toDeg + d * 0.5) / 360, Math.max(0, Math.min(1, s * satMul)), Math.max(0, Math.min(1, l + lightAdd)));
  };
}
