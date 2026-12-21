// Kreaturen-Generator: baut aus einem Seed, einem Bauplan, Element und Entwicklungsstufe
// ein einzigartiges Sprite im selben 32-Bit-Stil wie die handgezeichneten Runlinge.
// Alle Formen sind eigene Entwürfe aus Grundformen – keine Vorlagen aus anderen Spielen.
import { mulberry32 } from '../core/rng';
import type { Element } from '../data/elements';
import { PC, ramp, hexToRgb, rgbToHex, type Ramp, type ShapeOpts } from './pixel';

export type Plan = 'quad' | 'biped' | 'blob' | 'serpent' | 'bird' | 'fish' | 'bug' | 'spirit' | 'plant' | 'golem' | 'shell' | 'winged';
export const PLANS: Plan[] = ['quad', 'biped', 'blob', 'serpent', 'bird', 'fish', 'bug', 'spirit', 'plant', 'golem', 'shell', 'winged'];

export interface GenSpec {
  seed: number;
  plan: Plan;
  /** 0 = Jungform, 1 = Mittelform, 2 = Endform */
  stage: number;
  element: Element;
  element2?: Element;
}

export const GEN_SPECS: Record<string, GenSpec> = {};

const BASE: Record<Element, string[]> = {
  wild: ['#b08a5a', '#c9a877', '#8a6a4a', '#a8a096', '#d8c8a8', '#b5653a', '#7a6858', '#c0785a'],
  flora: ['#5fa648', '#3f8a5a', '#8ccf4e', '#6a9a3a', '#4aa890', '#a8b848', '#2f7a4a'],
  glut: ['#c8402e', '#e8782a', '#4a4048', '#d85a3a', '#a83828', '#f0a030', '#6a3830'],
  flut: ['#3f8fd6', '#2c5aa8', '#58cfd8', '#4a78c8', '#2f9c8c', '#6aa8e8', '#3a6a9a'],
  funke: ['#f2cf3a', '#e8b020', '#3a3448', '#f0e060', '#d89818', '#5a4a78'],
  erde: ['#8f8676', '#a06a3c', '#d9b66a', '#7a6a5a', '#b98a50', '#6a5a4a', '#9a7a60'],
  frost: ['#a6dcf2', '#e0eef8', '#6fb4e0', '#b8c8f0', '#8cd0d8', '#c8e8f0'],
  sturm: ['#8cc4f0', '#dfe8f0', '#7a90b0', '#a8e0d0', '#b8b8d8', '#6a8ac0'],
  schatten: ['#4a3a78', '#6a3a8a', '#2a2244', '#8a5ad0', '#503058', '#3a3a5a', '#70407a'],
  licht: ['#f0d060', '#f8f0d0', '#f0b8a0', '#e8e0f8', '#f8d890', '#e8c8e0'],
};
const ADORN: Record<Element, Ramp> = {
  wild: ramp('#e8d8b8', 4, 0.4),
  flora: ramp('#8ccf4e', 4, 0.5),
  glut: ['#b3261e', '#e8521c', '#f79a1e', '#ffd84a', '#fff6c2'],
  flut: ramp('#58cfd8', 4, 0.5),
  funke: ['#c88a12', '#f2c81e', '#ffe95a', '#fff9b8'],
  erde: ramp('#9a9080', 4, 0.45),
  frost: ramp('#b8e8fa', 4, 0.4),
  sturm: ramp('#eef4fa', 4, 0.3),
  schatten: ['#2a1850', '#4a2a90', '#7a4ad8', '#b890ff'],
  licht: ['#e0a838', '#f6d860', '#fff0a0', '#ffffff'],
};

function jitter(hex: string, r: () => number, amt = 22): string {
  const c = hexToRgb(hex);
  const d = (r() - 0.5) * 2 * amt;
  return rgbToHex(c[0] + d + (r() - 0.5) * amt, c[1] + d + (r() - 0.5) * amt, c[2] + d + (r() - 0.5) * amt);
}

/** Zeichenfläche in 64er-Koordinaten, unabhängig von der echten Auflösung. */
class Pen {
  constructor(readonly c: PC, readonly u: number, readonly ox: number, readonly oy: number) {}
  X(x: number): number {
    return this.ox + x * this.u;
  }
  Y(y: number): number {
    return this.oy + y * this.u;
  }
  e(cx: number, cy: number, rx: number, ry: number, r: Ramp, o: ShapeOpts = {}): this {
    this.c.ellipse(this.X(cx), this.Y(cy), Math.max(1, rx * this.u), Math.max(1, ry * this.u), r, o);
    return this;
  }
  l(x1: number, y1: number, x2: number, y2: number, w: number, r: Ramp, o: ShapeOpts & { w1?: number } = {}): this {
    this.c.limb(this.X(x1), this.Y(y1), this.X(x2), this.Y(y2), Math.max(1.2, w * this.u), r, { ...o, w1: o.w1 !== undefined ? Math.max(1, o.w1 * this.u) : undefined });
    return this;
  }
  p(pts: number[][], r: Ramp, o: ShapeOpts = {}): this {
    this.c.poly(pts.map((q) => [this.X(q[0]), this.Y(q[1])]), r, o);
    return this;
  }
  eye(x: number, y: number, style: 'dot' | 'big' | 'fierce' | 'closed' | 'glow', iris: string): this {
    this.c.eye(this.X(x), this.Y(y), style, iris, this.u > 0.9 ? 1 : 0);
    return this;
  }
  px(x: number, y: number, hex: string): this {
    this.c.px(Math.round(this.X(x)), Math.round(this.Y(y)), hex);
    return this;
  }
}

interface Ctx {
  pen: Pen;
  r: () => number; // Formstrom (für die ganze Linie gleich)
  f: number;
  stage: number;
  el: Element;
  el2: Element;
  A: Ramp; // Hauptfarbe
  B: Ramp; // Zweitfarbe
  C: Ramp; // Bauch/Gesicht
  D: Ramp; // Schmuck (Element)
  iris: string;
  ears: number;
  horns: number;
  tail: number;
  eye: 'dot' | 'big' | 'fierce' | 'glow';
  pattern: number;
  adornKind: number;
}

/** Element-Schmuck an einer Stelle (Flamme, Blatt, Flosse, Kristall …). */
function adorn(k: Ctx, x: number, y: number, s: number, rot = 0, el: Element = k.el): void {
  const { pen, f } = k;
  const D = el === k.el ? k.D : ADORN[el];
  const v = k.adornKind;
  const w = f ? 0.6 : 0;
  switch (el) {
    case 'glut':
      if (v === 0) pen.e(x, y - s * 0.4 - w, s * 0.55, s * (0.95 + w * 0.2), D, { glow: true, rot });
      else pen.p([[x - s * 0.5, y], [x + rot * 0.02, y - s * 1.5 - w], [x + s * 0.5, y]], D, { glow: true });
      break;
    case 'flora':
      if (v === 0) pen.e(x, y - s * 0.5, s * 0.45, s * 1.0, D, { rot: rot + 20 - w * 8 });
      else {
        pen.l(x, y, x, y - s * 0.7, 1.4, ramp('#3f8a3a', 3));
        pen.e(x, y - s * 0.9 - w * 0.5, s * 0.6, s * 0.5, v === 1 ? ramp('#f0a0b8', 4, 0.4) : ramp('#d85a4a', 4, 0.4));
      }
      break;
    case 'flut':
      pen.p([[x - s * 0.55, y], [x - s * 0.1 + rot * 0.02, y - s * 1.4 - w], [x + s * 0.6, y]], D);
      break;
    case 'funke':
      pen.p([[x - s * 0.3, y], [x + s * 0.1, y - s * 0.7], [x - s * 0.25, y - s * 0.7], [x + s * 0.35, y - s * 1.6 - w], [x + s * 0.15, y - s * 0.95], [x + s * 0.5, y - s * 0.95]], D, { glow: true });
      break;
    case 'erde':
      if (v === 0) pen.e(x, y - s * 0.3, s * 0.7, s * 0.55, D, { dither: 0.5 });
      else pen.p([[x - s * 0.45, y], [x, y - s * 1.4], [x + s * 0.45, y]], ramp('#7ab0c8', 4, 0.5));
      break;
    case 'frost':
      pen.p([[x - s * 0.4, y], [x + rot * 0.02, y - s * 1.5], [x + s * 0.4, y]], D);
      break;
    case 'sturm':
      if (v === 0) pen.e(x, y - s * 0.4 - w * 0.4, s * 0.8, s * 0.55, D, { dither: 0.5 });
      else pen.e(x, y - s * 0.7, s * 0.35, s * 1.1, D, { rot: rot - 25 + w * 10 });
      break;
    case 'schatten':
      pen.e(x, y - s * 0.6 - w, s * 0.4, s * 1.0, D, { glow: true, rot: rot + 15 });
      break;
    case 'licht':
      if (v === 0) pen.e(x, y - s * 0.6 - w * 0.5, s * 0.55, s * 0.55, D, { glow: true });
      else pen.p([[x, y - s * 1.5 - w], [x + s * 0.3, y - s * 0.8], [x + s * 0.8, y - s * 0.6], [x + s * 0.3, y - s * 0.4], [x, y], [x - s * 0.3, y - s * 0.4], [x - s * 0.8, y - s * 0.6], [x - s * 0.3, y - s * 0.8]], D, { glow: true });
      break;
    default:
      pen.p([[x - s * 0.5, y], [x - s * 0.2, y - s * 1.1], [x + s * 0.1, y - s * 0.3], [x + s * 0.4, y - s * 1.0 - w], [x + s * 0.6, y]], k.B);
  }
}

/** Kopf mit Ohren, Hörnern, Auge. (cx,cy) Mitte, r Radius. */
function head(k: Ctx, cx: number, cy: number, r: number, snout = 0.5): void {
  const { pen, f } = k;
  const s = k.stage;
  // Ohren (hinter dem Kopf)
  const ey = cy - r * 0.7;
  switch (k.ears) {
    case 1:
      pen.e(cx - r * 0.6, ey, r * 0.38, r * 0.42, k.A);
      pen.e(cx + r * 0.25, ey - r * 0.12, r * 0.38, r * 0.42, k.A);
      break;
    case 2:
      pen.p([[cx - r * 0.85, cy - r * 0.35], [cx - r * 0.75, cy - r * 1.6 - f * 0.5], [cx - r * 0.15, cy - r * 0.75]], k.A);
      pen.p([[cx - r * 0.05, cy - r * 0.8], [cx + r * 0.25, cy - r * 1.7 - f * 0.5], [cx + r * 0.6, cy - r * 0.7]], k.A);
      pen.p([[cx + r * 0.1, cy - r * 0.9], [cx + r * 0.27, cy - r * 1.4], [cx + r * 0.45, cy - r * 0.85]], k.C, { noSep: true });
      break;
    case 3:
      pen.e(cx - r * 0.85, cy + r * 0.1 + f * 0.5, r * 0.3, r * 0.85, k.B, { rot: 18 });
      break;
    case 4:
      pen.p([[cx - r * 0.5, cy - r * 0.4], [cx - r * 1.5, cy - r * 1.0 - f], [cx - r * 0.95, cy - r * 0.1], [cx - r * 1.4, cy + r * 0.3], [cx - r * 0.5, cy + r * 0.3]], k.D);
      break;
    case 5:
      pen.e(cx - r * 0.5, cy - r * 1.15 - f * 0.5, r * 0.28, r * 0.75, ADORN.flora, { rot: -25 });
      pen.e(cx + r * 0.2, cy - r * 1.2 - f * 0.5, r * 0.28, r * 0.75, ADORN.flora, { rot: 20 });
      break;
  }
  // Hörner
  const hl = r * (0.7 + s * 0.35);
  if (k.horns === 1) pen.l(cx + r * 0.35, cy - r * 0.75, cx + r * 0.75, cy - r * 0.75 - hl, r * 0.34, ramp('#e6dcc0', 4, 0.38), { w1: 0.6 });
  else if (k.horns === 2) {
    pen.l(cx - r * 0.35, cy - r * 0.7, cx - r * 0.95, cy - r * 0.7 - hl, r * 0.3, ramp('#e6dcc0', 4, 0.38), { w1: 0.6 });
    pen.l(cx + r * 0.2, cy - r * 0.8, cx - r * 0.1, cy - r * 0.9 - hl, r * 0.3, ramp('#e6dcc0', 4, 0.38), { w1: 0.6 });
  } else if (k.horns === 3) {
    for (let i = 0; i < 2 + s; i++) adorn(k, cx - r * 0.6 + i * r * 0.5, cy - r * 0.75, r * (0.42 + s * 0.08), -20 + i * 15);
  }
  pen.e(cx, cy, r, r * 0.9, k.A);
  if (snout > 0) pen.e(cx + r * 0.62, cy + r * 0.3, r * snout, r * snout * 0.72, k.pattern === 2 ? k.A : k.C);
  if (k.pattern === 1) pen.e(cx + r * 0.25, cy + r * 0.15, r * 0.62, r * 0.6, k.C, { noSep: true });
  pen.eye(cx + r * 0.38, cy - r * 0.08, k.eye, k.iris);
  if (snout > 0) {
    pen.px(cx + r * (0.62 + snout * 0.75), cy + r * 0.18, '#1c1824');
    pen.px(cx + r * 0.55, cy + r * 0.62, '#5a3030').px(cx + r * 0.7, cy + r * 0.62, '#5a3030');
  }
}

function tail(k: Ctx, x: number, y: number, size: number): void {
  const { pen, f } = k;
  switch (k.tail) {
    case 1:
      pen.e(x - size * 0.2, y, size * 0.35, size * 0.3, k.A);
      break;
    case 2:
      pen.l(x, y, x - size * 0.8, y - size * 0.2, size * 0.3, k.A, { w1: size * 0.2 });
      pen.l(x - size * 0.8, y - size * 0.2, x - size * 0.7, y - size * 0.95 - f, size * 0.22, k.A, { w1: size * 0.12 });
      break;
    case 3:
      pen.e(x - size * 0.55, y - size * 0.3 - f * 0.5, size * 0.6, size * 0.42, k.B, { rot: 30, dither: 0.5 });
      break;
    case 4:
      pen.l(x, y, x - size * 0.9, y - size * 0.1, size * 0.26, k.A, { w1: size * 0.18 });
      if (k.el === 'glut') pen.e(x - size * 1.0, y - size * 0.15 - f * 0.5, size * 0.34, size * 0.3, ADORN.erde);
      else adorn(k, x - size * 0.95, y + size * 0.1, size * 0.4, -30);
      break;
    case 5:
      pen.l(x, y, x - size * 0.6, y - f * 0.5, size * 0.3, k.A, { w1: size * 0.18 });
      pen.p([[x - size * 0.5, y - f * 0.5], [x - size * 1.2, y - size * 0.7 - f], [x - size * 0.9, y], [x - size * 1.2, y + size * 0.6 - f]], k.D);
      break;
    case 6:
      pen.l(x, y, x - size * 0.7, y - size * 0.5 - f, size * 0.22, k.B, { w1: 1 });
      pen.l(x, y, x - size * 0.8, y + size * 0.1 - f, size * 0.22, k.B, { w1: 1 });
      break;
  }
}

function spots(k: Ctx, cx: number, cy: number, rx: number, ry: number, n: number): void {
  if (k.pattern !== 3) return;
  const dark = k.A[0];
  for (let i = 0; i < n; i++) {
    const a = k.r() * 6.28;
    const d = k.r() * 0.6;
    const x = cx + Math.cos(a) * rx * d - rx * 0.2;
    const y = cy + Math.sin(a) * ry * d - ry * 0.2;
    k.pen.px(x, y, dark).px(x + 1, y, dark).px(x, y + 1, dark);
  }
}

const PLAN_DRAW: Record<Plan, (k: Ctx) => void> = {
  quad(k) {
    const { pen, r, f, stage: s } = k;
    const bl = 15 + r() * 4 + s * 1.5;
    const bh = 9 + r() * 3 + s;
    const cx = 29;
    const cy = 40 + f;
    const leg = 11 + r() * 4;
    const lw = 4.5 + r() * 2 + s * 0.5;
    const hr = 8 + r() * 2 - s * 0.6;
    pen.l(cx - bl * 0.55, cy + 3, cx - bl * 0.6, cy + leg, lw, k.B, { w1: lw - 1 });
    pen.l(cx + bl * 0.55, cy + 3, cx + bl * 0.62, cy + leg, lw, k.B, { w1: lw - 1 });
    tail(k, cx - bl * 0.85, cy - 1, 11 + s * 2);
    pen.e(cx, cy, bl, bh, k.A, { dither: 0.45 });
    if (k.pattern !== 2) pen.e(cx + 2, cy + bh * 0.45, bl * 0.7, bh * 0.5, k.C);
    spots(k, cx, cy, bl, bh, 6);
    pen.l(cx - bl * 0.8, cy + 4, cx - bl * 0.9, cy + leg + 1, lw, k.A, { w1: lw - 1 });
    pen.l(cx + bl * 0.3, cy + 5, cx + bl * 0.34, cy + leg + 1, lw, k.A, { w1: lw - 1 });
    for (let i = 0; i <= s; i++) adorn(k, cx - bl * 0.45 + i * bl * 0.45, cy - bh * 0.8, 4.5 + s, -10 + i * 8);
    const hx = cx + bl * 0.95;
    const hy = cy - bh - 2 - r() * 3;
    pen.l(cx + bl * 0.7, cy - 2, hx - 2, hy + 3, hr * 1.1, k.A, { w1: hr });
    head(k, hx, hy, hr, 0.5);
  },
  biped(k) {
    const { pen, r, f, stage: s } = k;
    const bw = 8 + r() * 3 + s;
    const bh = 10 + r() * 3 + s;
    const cx = 28;
    const cy = 42 + f;
    const hr = 9.5 + r() * 2 - s;
    tail(k, cx - bw * 0.8, cy + 4, 11 + s * 2);
    pen.e(cx - 4, cy + bh + 3, 4.5, 2.6, k.B);
    pen.e(cx + 6, cy + bh + 3, 4.5, 2.6, k.B);
    pen.e(cx, cy, bw, bh, k.A);
    pen.e(cx + 2.5, cy + 2, bw * 0.62, bh * 0.68, k.C);
    spots(k, cx - 2, cy, bw, bh, 5);
    for (let i = 0; i <= s; i++) adorn(k, cx - bw * 0.9, cy - bh * 0.5 + i * 6, 4 + s, -50);
    pen.l(cx + bw * 0.6, cy - 2, cx + bw + 4, cy + 3 + f, 3.6 + s * 0.5, k.A);
    head(k, cx + 3, cy - bh - hr * 0.55, hr, 0.42);
  },
  blob(k) {
    const { pen, r, f, stage: s } = k;
    const rx = 14 + r() * 4 + s;
    const ry = 12 + r() * 3 + s;
    const cx = 30;
    const cy = 43 + f - s;
    pen.e(cx - rx * 0.45, cy + ry + 1 - f, 4.5, 2.8, k.B);
    pen.e(cx + rx * 0.4, cy + ry + 1 - f, 4.5, 2.8, k.B);
    tail(k, cx - rx * 0.85, cy + 2, 9 + s * 2);
    pen.e(cx, cy, rx, ry - f * 0.5, k.A, { dither: 0.5 });
    pen.e(cx + rx * 0.3, cy + ry * 0.15, rx * 0.58, ry * 0.6, k.C);
    spots(k, cx - 3, cy - 2, rx, ry, 7);
    const n = 2 + s;
    for (let i = 0; i < n; i++) adorn(k, cx - rx * 0.6 + (i * rx * 1.1) / Math.max(1, n - 1), cy - ry * (0.75 + (i % 2) * 0.15), 5 + s, -25 + i * 18);
    k.pen.eye(cx + rx * 0.42, cy - ry * 0.05, k.eye, k.iris);
    pen.px(cx + rx * 0.5, cy + ry * 0.42, '#5a3030').px(cx + rx * 0.5 + 1, cy + ry * 0.42, '#5a3030');
    if (k.horns) pen.l(cx + rx * 0.1, cy - ry * 0.9, cx + rx * 0.3, cy - ry * 1.5 - s * 2, 3.4, ramp('#e6dcc0', 4, 0.38), { w1: 0.6 });
  },
  serpent(k) {
    const { pen, r, f, stage: s } = k;
    const w = 6.5 + r() * 2 + s * 1.2;
    const segs = 6 + s;
    const amp = 5 + r() * 3;
    const ph = r() * 3;
    // Körper von hinten nach vorn
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1);
      const x = 8 + t * 30;
      const y = 53 - Math.sin(t * Math.PI * 1.6 + ph) * amp * (1 - t * 0.3) - t * t * 20 + (i % 2 ? f : 0);
      const ww = w * (0.55 + t * 0.5);
      pen.e(x, y, ww, ww * 0.9, i % 2 && k.pattern === 3 ? k.B : k.A);
      if (i > 1 && i < segs - 1 && (i % 2 === 0 || s === 2)) adorn(k, x, y - ww * 0.7, 3.5 + s, -15);
      if (k.pattern !== 2) pen.e(x + 0.5, y + ww * 0.45, ww * 0.6, ww * 0.35, k.C, { noSep: true });
    }
    const hy = 53 - Math.sin(Math.PI * 1.6 + ph) * amp * 0.7 - 20 - w * 0.6 + f;
    head(k, 45, hy, w * 1.15 + 1, 0.55);
    if (s > 0) adorn(k, 6, 52, 5, -60);
  },
  bird(k) {
    const { pen, r, f, stage: s } = k;
    const br = 10 + r() * 3 + s * 1.5;
    const cx = 28;
    const cy = 38 + f - s * 2;
    const beak = ramp(k.el === 'schatten' ? '#5a4a60' : '#f0b030', 4, 0.4);
    const legl = 6 + s * 3 + r() * 3;
    pen.l(cx - 2, cy + br * 0.8, cx - 3, cy + br + legl, 1.8, beak);
    pen.l(cx + 4, cy + br * 0.8, cx + 4, cy + br + legl, 1.8, beak);
    pen.l(cx - 3, cy + br + legl, cx + 0.5, cy + br + legl, 1.5, beak).l(cx + 4, cy + br + legl, cx + 7.5, cy + br + legl, 1.5, beak);
    // Schwanzfedern
    for (let i = 0; i < 2 + s; i++) pen.e(cx - br * 1.15, cy + 2 + i * 3.5 - s * 2, br * 0.6, 2.2, i % 2 ? k.B : k.D, { rot: 20 - i * 16 });
    pen.e(cx, cy, br, br * 0.88, k.A);
    pen.e(cx + br * 0.3, cy + br * 0.3, br * 0.6, br * 0.55, k.C);
    // Flügel
    const wl = br * (1.0 + s * 0.35);
    pen.e(cx - br * 0.35, cy - f * 1.5, wl * 0.8, br * 0.5, k.B, { rot: -25 + f * 14, dither: 0.5 });
    pen.e(cx - br * 0.6, cy + 1 - f * 1.5, wl * 0.6, br * 0.3, k.D, { rot: -30 + f * 14, noSep: true });
    const hr = 7.5 + r() * 1.5 - s * 0.5;
    const hx = cx + br * 0.65;
    const hy = cy - br * 0.85;
    k.ears = 0;
    if (k.horns === 0) k.horns = 3;
    head(k, hx, hy, hr, 0);
    pen.p([[hx + hr * 0.75, hy - 1], [hx + hr * 1.75 + s, hy + 1.5], [hx + hr * 0.75, hy + 3.5]], beak);
  },
  fish(k) {
    const { pen, r, f, stage: s } = k;
    const bl = 15 + r() * 4 + s * 2;
    const bh = 9 + r() * 4 + s;
    const cx = 32;
    const cy = 32 + f;
    pen.l(cx - bl * 0.8, cy, cx - bl * 1.15, cy - f, bh * 0.7, k.A, { w1: bh * 0.3 });
    pen.p([[cx - bl * 1.05, cy - f], [cx - bl * 1.6, cy - bh * 0.9 - f], [cx - bl * 1.3, cy], [cx - bl * 1.6, cy + bh * 0.9 - f]], k.D);
    pen.p([[cx - bl * 0.4, cy - bh * 0.7], [cx - bl * 0.1, cy - bh * 1.6 - s - f * 0.5], [cx + bl * 0.4, cy - bh * 0.75]], k.D);
    pen.e(cx, cy, bl, bh, k.A);
    if (k.pattern !== 2) pen.e(cx + 2, cy + bh * 0.4, bl * 0.75, bh * 0.5, k.C);
    spots(k, cx - 2, cy - 2, bl, bh, 6);
    for (let i = 0; i < s; i++) adorn(k, cx - bl * 0.3 + i * 6, cy + bh * 0.9, 4, 170);
    pen.e(cx - 1, cy + 3, bl * 0.3, bh * 0.28, k.D, { rot: 30 - f * 12 });
    k.pen.eye(cx + bl * 0.55, cy - bh * 0.15, k.eye, k.iris);
    pen.px(cx + bl * 0.9, cy + bh * 0.25, '#1c1824').px(cx + bl * 0.82, cy + bh * 0.25, '#1c1824');
    if (k.horns) pen.l(cx + bl * 0.6, cy - bh * 0.6, cx + bl * 1.0, cy - bh * 1.4, 2.4, k.B, { w1: 0.6 });
    if (k.horns > 1) pen.e(cx + bl * 1.05, cy - bh * 1.5 - f * 0.5, 2.6, 2.6, ADORN[k.el === 'flut' ? 'licht' : k.el], { glow: true });
  },
  bug(k) {
    const { pen, r, f, stage: s } = k;
    const cx = 28;
    const cy = 42;
    const ab = 11 + r() * 3 + s * 1.5;
    const dark = ramp('#3a3038', 4, 0.3);
    for (let i = 0; i < 3; i++) {
      const x = cx - 6 + i * 7;
      pen.l(x, cy + 3, x - 3 + i * 2, cy + 9, 1.6, dark).l(x - 3 + i * 2, cy + 9, x - 4 + i * 3 + (f && i % 2 ? 1 : 0), cy + 15, 1.6, dark);
    }
    pen.e(cx - ab * 0.5, cy - 1 + f * 0.5, ab, ab * 0.72, k.A, { dither: 0.5 });
    if (k.pattern === 3 || k.pattern === 1) for (let i = 0; i < 3; i++) pen.e(cx - ab * 1.0 + i * ab * 0.45, cy - 1 + f * 0.5, 1.4, ab * 0.6, k.B, { noSep: true });
    pen.e(cx + 5, cy + 1, 6.5 + s, 5.5 + s * 0.6, k.B);
    for (let i = 0; i <= s; i++) adorn(k, cx - ab * 0.9 + i * ab * 0.6, cy - ab * 0.55, 5 + s, -20 + i * 10);
    if (k.tail > 3) pen.e(cx - ab * 0.35, cy - ab * 0.7 - f * 2, ab * 0.9, ab * 0.4, ADORN.sturm, { rot: -15 - f * 10, dither: 0.7 });
    const hr = 6 + r() * 1.5;
    const hx = cx + 13 + s;
    const hy = cy - 2;
    pen.l(hx, hy - hr * 0.6, hx + 3, hy - hr * 2 - f, 1.2, dark).l(hx + 2, hy - hr * 0.6, hx + 7, hy - hr * 1.7 - f, 1.2, dark);
    k.ears = 0;
    head(k, hx, hy, hr, 0);
    if (k.horns) {
      pen.l(hx + hr * 0.7, hy + 2, hx + hr * 1.6 + s, hy + 4 - f, 2, ramp('#e6dcc0', 3, 0.4), { w1: 0.8 });
      pen.l(hx + hr * 0.7, hy + 4, hx + hr * 1.6 + s, hy + 6 + f, 2, ramp('#e6dcc0', 3, 0.4), { w1: 0.8 });
    }
  },
  spirit(k) {
    const { pen, r, f, stage: s } = k;
    const rx = 11 + r() * 3 + s * 1.5;
    const ry = 11 + r() * 3 + s;
    const cx = 32;
    const cy = 28 + f;
    // ausgefranster Unterleib
    const n = 3 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) {
      const x = cx - rx * 0.7 + (i * rx * 1.4) / (n - 1);
      pen.p([[x - rx * 0.32, cy + ry * 0.3], [x + (f ? 1.5 : -1.5), cy + ry * 1.4 + (i % 2) * 5 + s * 2], [x + rx * 0.32, cy + ry * 0.3]], i % 2 ? k.B : k.A);
    }
    for (let i = 0; i <= s; i++) adorn(k, cx - rx * 0.9 - i * 3, cy + 2 - i * 7, 5 + s, -40);
    if (s > 0) adorn(k, cx + rx * 0.95, cy - 2, 5, 40);
    pen.e(cx, cy, rx, ry, k.A, { dither: 0.5 });
    if (k.pattern === 1) pen.e(cx + rx * 0.2, cy + 1, rx * 0.65, ry * 0.6, k.C);
    // Ärmchen
    pen.l(cx + rx * 0.7, cy + 3, cx + rx * 1.3, cy + 6 + f, 3, k.A, { w1: 1.5 });
    if (k.ears === 2 || k.ears === 5) {
      pen.p([[cx - rx * 0.7, cy - ry * 0.6], [cx - rx * 0.6, cy - ry * 1.6 - f], [cx - rx * 0.1, cy - ry * 0.9]], k.A);
      pen.p([[cx + rx * 0.1, cy - ry * 0.9], [cx + rx * 0.5, cy - ry * 1.6 - f], [cx + rx * 0.7, cy - ry * 0.6]], k.A);
    }
    if (k.horns) adorn(k, cx, cy - ry * 0.85, 5.5 + s, 0, k.el2);
    k.pen.eye(cx + rx * 0.3, cy - 1, k.eye === 'dot' ? 'glow' : k.eye, k.iris);
    k.pen.eye(cx - rx * 0.25, cy - 1, 'glow', k.iris);
    if (k.tail % 2) pen.px(cx + 1, cy + ry * 0.45, '#1c1824').px(cx + 2, cy + ry * 0.45, '#1c1824').px(cx + 3, cy + ry * 0.45, '#1c1824');
  },
  plant(k) {
    const { pen, r, f, stage: s } = k;
    const cx = 30;
    const br = 10 + r() * 3 + s * 1.5;
    const cy = 46 - s * 2;
    const leafR = ADORN.flora;
    pen.e(cx - br * 0.5, cy + br * 0.8, 4.2, 2.6, k.B);
    pen.e(cx + br * 0.45, cy + br * 0.8, 4.2, 2.6, k.B);
    // Blätterkranz
    const n = 2 + s + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) {
      const a = -160 + (i * 140) / Math.max(1, n - 1);
      const rad = (a * Math.PI) / 180;
      pen.e(cx + Math.cos(rad) * br * 1.0, cy - br * 0.3 + Math.sin(rad) * br * 0.9 - f * (i % 2), br * 0.62, br * 0.26, k.el === 'flora' ? leafR : k.D, { rot: a });
    }
    pen.e(cx, cy + f * 0.5, br, br * 0.92, k.A, { dither: 0.5 });
    pen.e(cx + br * 0.25, cy + br * 0.2 + f * 0.5, br * 0.6, br * 0.55, k.C);
    spots(k, cx - 2, cy, br, br, 5);
    // Stiel + Blüte/Knospe
    const top = cy - br - 6 - s * 4 - r() * 4;
    pen.l(cx, cy - br * 0.8, cx + (f ? 1 : -1), top, 2.2, ramp('#3f8a3a', 3, 0.4));
    if (k.adornKind === 0 || k.el !== 'flora') adorn(k, cx + (f ? 1 : -1), top + 3, 6 + s * 1.5, 0);
    else {
      for (let i = 0; i < 5; i++) pen.e(cx + Math.cos(i * 1.26) * (4 + s), top + Math.sin(i * 1.26) * (4 + s), 3 + s * 0.6, 3 + s * 0.6, k.B);
      pen.e(cx, top, 2.6 + s * 0.5, 2.6 + s * 0.5, ADORN.licht);
    }
    k.pen.eye(cx + br * 0.4, cy - 1 + f * 0.5, k.eye, k.iris);
    pen.px(cx + br * 0.5, cy + br * 0.42, '#5a3030').px(cx + br * 0.5 + 1, cy + br * 0.42, '#5a3030');
  },
  golem(k) {
    const { pen, r, f, stage: s } = k;
    const cx = 30;
    const cy = 36 + f - s;
    const tw = 12 + r() * 3 + s * 1.5;
    const th = 11 + r() * 2 + s;
    const rock = k.el === 'erde' || k.el === 'glut' || k.el === 'frost';
    const opts: ShapeOpts = { dither: rock ? 0.6 : 0.3 };
    pen.l(cx - 5, cy + th * 0.7, cx - 6, cy + th + 9, 7 + s, k.B, { w1: 6 + s });
    pen.l(cx + 6, cy + th * 0.7, cx + 7, cy + th + 9, 7 + s, k.B, { w1: 6 + s });
    // hinterer Arm
    pen.l(cx - tw * 0.8, cy - th * 0.4, cx - tw * 1.2, cy + th * 0.9 + f, 7 + s, k.B, { w1: 8.5 + s });
    pen.p([[cx - tw, cy - th], [cx + tw * 0.9, cy - th * 0.9], [cx + tw * 0.7, cy + th * 0.8], [cx - tw * 0.75, cy + th * 0.9]], k.A, opts);
    pen.e(cx + 2, cy + 2, tw * 0.5, th * 0.5, k.C);
    if (k.pattern === 3) for (let i = 0; i < 5; i++) pen.px(cx - 6 + i * 3, cy - 4 + (i % 2) * 5, ADORN[k.el][2] ?? '#ffffff');
    for (let i = 0; i <= s; i++) adorn(k, cx - tw * 0.6 + i * tw * 0.6, cy - th * 0.95, 5 + s, -15 + i * 15);
    // vorderer Arm
    pen.l(cx + tw * 0.75, cy - th * 0.5, cx + tw * 1.15, cy + th * 0.9 - f, 7 + s, k.A, { w1: 9 + s });
    const hr = 6.5 + r() * 1.5 - s * 0.3;
    k.ears = 0;
    head(k, cx + 4, cy - th - hr * 0.5, hr, 0.3);
  },
  shell(k) {
    const { pen, r, f, stage: s } = k;
    const cx = 28;
    const cy = 44;
    const sw = 15 + r() * 3 + s * 1.5;
    const sh = 10 + r() * 3 + s * 1.5;
    pen.l(cx - sw * 0.6, cy + 3, cx - sw * 0.7, cy + 11, 5.5, k.B, { w1: 4.5 });
    pen.l(cx + sw * 0.5, cy + 3, cx + sw * 0.55, cy + 11, 5.5, k.B, { w1: 4.5 });
    tail(k, cx - sw * 0.9, cy + 3, 8 + s);
    pen.e(cx, cy + 2, sw * 0.95, 5.5, k.B);
    // Panzerkuppel
    pen.e(cx - 1, cy - 2 + f * 0.5, sw, sh, k.A, { dither: 0.6 });
    pen.e(cx - 1, cy - 2 + f * 0.5, sw * 0.6, sh * 0.6, k.pattern === 2 ? k.A : k.C, { noSep: true, dither: 0.5, bias: -0.12 });
    for (let i = 0; i < 2 + s; i++) adorn(k, cx - sw * 0.6 + (i * sw * 1.1) / (1 + s), cy - sh * (0.7 + (i === 1 ? 0.25 : 0)), 5 + s, -20 + i * 15);
    pen.l(cx - sw * 0.9, cy + 4, cx - sw * 1.0, cy + 12, 5.5, k.B, { w1: 4.5 });
    pen.l(cx + sw * 0.2, cy + 5, cx + sw * 0.22, cy + 12, 5.5, k.B, { w1: 4.5 });
    const hr = 6.5 + r() * 1.5;
    const tmpA = k.A;
    k.A = k.B;
    pen.l(cx + sw * 0.8, cy + 1, cx + sw + 4, cy - 2 + f, 6, k.B, { w1: 5.5 });
    k.ears = Math.min(k.ears, 1);
    head(k, cx + sw + 6, cy - 4 + f, hr, 0.45);
    k.A = tmpA;
  },
  winged(k) {
    const { pen, r, f, stage: s } = k;
    const cx = 32;
    const cy = 34 + f;
    const br = 8 + r() * 2.5 + s * 1.5;
    const ws = 16 + r() * 4 + s * 3;
    const lift = f ? -4 : 2;
    // Flügel hinten/vorn (Membran mit Fingern)
    const wing = (dir: number, R: Ramp) => {
      const x0 = cx + dir * br * 0.3;
      pen.p([[x0, cy - 2], [x0 + dir * ws * 0.5, cy - ws * 0.75 + lift], [x0 + dir * ws, cy - ws * 0.35 + lift], [x0 + dir * ws * 0.8, cy + 1], [x0 + dir * ws * 0.55, cy - 2], [x0 + dir * ws * 0.4, cy + 4], [x0 + dir * ws * 0.15, cy + 2]], R, { dither: 0.5 });
      pen.l(x0, cy - 2, x0 + dir * ws * 0.5, cy - ws * 0.75 + lift, 1.8, k.A, { noSep: true });
    };
    wing(-1, k.B);
    tail(k, cx - br * 0.5, cy + br * 0.8, 10 + s * 2);
    pen.e(cx - 3, cy + br + 2, 3.2, 2.2, k.A);
    pen.e(cx + 4, cy + br + 2, 3.2, 2.2, k.A);
    pen.e(cx, cy, br, br * 1.05, k.A);
    pen.e(cx + 1.5, cy + 2, br * 0.6, br * 0.7, k.C);
    wing(1, k.D);
    for (let i = 0; i < s; i++) adorn(k, cx - br * 0.8, cy - 2 + i * 6, 4 + s, -45);
    head(k, cx + 3, cy - br - 5 + s, 7.5 + r() * 1.5 - s * 0.4, 0.4);
  },
};

export function drawGenerated(c: PC, f: number, spec: GenSpec): void {
  const size = c.w;
  const stage = spec.stage;
  const r = mulberry32(spec.seed * 7919 + 13);
  const rs = mulberry32(spec.seed * 104729 + stage * 31 + 5);
  const el = spec.element;
  const el2 = spec.element2 ?? el;
  const baseList = BASE[el];
  const a = jitter(baseList[Math.floor(r() * baseList.length)], r);
  const bSrc = spec.element2 ? BASE[el2] : BASE[el];
  let b = jitter(bSrc[Math.floor(r() * bSrc.length)], r, 30);
  if (b === a) b = jitter(a, r, 50);
  const creamy = ['#f1e3bd', '#f4ece0', '#e8d8c8', '#f8f0d0', '#e0e8f0', '#f0d8d0'];
  const cc = r() < 0.75 ? creamy[Math.floor(r() * creamy.length)] : jitter(b, r, 40);
  const irises = ['#20242e', '#5a3a1c', '#1c3f8a', '#8a2a2a', '#2a6a3a', '#6a3a8a', '#f79a1e'];
  const eyeRoll = r();
  const k: Ctx = {
    pen: new Pen(c, (size / 64) * (stage === 0 ? 1.12 : 1), stage === 0 ? -size * 0.06 : 0, stage === 0 ? -size * 0.14 : 0),
    r: rs,
    f,
    stage,
    el,
    el2,
    A: ramp(a, 5, 0.5),
    B: ramp(b, 5, 0.46),
    C: ramp(cc, 5, 0.38),
    D: ADORN[el],
    iris: irises[Math.floor(r() * irises.length)],
    ears: Math.floor(r() * 6),
    horns: r() < 0.45 ? 0 : 1 + Math.floor(r() * 3),
    tail: Math.floor(r() * 7),
    eye: stage === 2 ? (eyeRoll < 0.6 ? 'fierce' : 'big') : eyeRoll < 0.45 ? 'big' : eyeRoll < 0.8 ? 'dot' : stage === 1 ? 'fierce' : 'big',
    pattern: Math.floor(r() * 4),
    adornKind: Math.floor(r() * 3) % (el === 'flora' ? 3 : 2),
  };
  if (stage === 0) k.horns = k.horns === 2 ? 0 : k.horns;
  if (el === 'schatten' && r() < 0.5) k.eye = 'glow';
  PLAN_DRAW[spec.plan](k);
}
