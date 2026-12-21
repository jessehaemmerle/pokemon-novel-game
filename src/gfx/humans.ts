// Prozedurale Figuren (Spielerin/Spieler, Dorfbewohner, Zirkel). 24×32 px,
// Sheet: 3 Spalten (Stand, Schritt A, Schritt B) × 4 Zeilen (unten, links, rechts, oben).
import { PC, ramp, type Ramp } from './pixel';

export interface HumanLook {
  skin?: string;
  hair?: string;
  hairStyle?: 'short' | 'long' | 'bun' | 'spiky' | 'bald' | 'hood' | 'hat' | 'cap';
  shirt?: string;
  pants?: string;
  /** Langes Gewand (verdeckt Beine). */
  robe?: boolean;
  /** Hut-/Kapuzenfarbe. */
  accent?: string;
  /** Schal/Umhang-Akzent. */
  scarf?: string;
  beard?: boolean;
}

export const FW = 24;
export const FH = 32;
export const DIR_DOWN = 0;
export const DIR_LEFT = 1;
export const DIR_RIGHT = 2;
export const DIR_UP = 3;

function drawFrame(c: PC, ox: number, oy: number, dir: number, frame: number, L: Required<HumanLook>): void {
  const skin = ramp(L.skin, 4, 0.3);
  const hair = ramp(L.hair, 4, 0.36);
  const shirt = ramp(L.shirt, 4, 0.36);
  const pants = ramp(L.pants, 4, 0.34);
  const accent = ramp(L.accent, 4, 0.36);
  const shoe: Ramp = ['#2a2230', '#3c3444', '#544a5c'];
  const p = new PC(FW, FH);
  const step = frame === 0 ? 0 : frame === 1 ? 1 : -1;
  const bob = frame === 0 ? 0 : 1;
  const side = dir === DIR_LEFT || dir === DIR_RIGHT;

  if (!side) {
    const back = dir === DIR_UP;
    // Beine
    if (!L.robe) {
      p.limb(9.5, 23, 9.5, 28 + (step > 0 ? 1 : step < 0 ? -1 : 0), 4, pants);
      p.limb(14.5, 23, 14.5, 28 + (step < 0 ? 1 : step > 0 ? -1 : 0), 4, pants);
      p.rect(8, 29 + (step > 0 ? 1 : step < 0 ? -1 : 0), 4, 2, shoe[1]);
      p.rect(13, 29 + (step < 0 ? 1 : step > 0 ? -1 : 0), 4, 2, shoe[1]);
    }
    // Arme
    p.limb(6.5, 17 + bob, 5.5, 22 + bob + step, 3, shirt);
    p.limb(17.5, 17 + bob, 18.5, 22 + bob - step, 3, shirt);
    p.rect(4, 23 + bob + step, 3, 2, skin[2]);
    p.rect(17, 23 + bob - step, 3, 2, skin[2]);
    // Rumpf
    if (L.robe) {
      p.poly([[7, 15 + bob], [17, 15 + bob], [19, 30], [5, 30]], shirt);
      p.rect(11, 16 + bob, 2, 14 - bob, accent[1]);
      p.rect(7, 30, 4, 1, shoe[1]).rect(13, 30, 4, 1, shoe[1]);
    } else {
      p.ellipse(12, 19.5 + bob, 5.5, 5, shirt);
      p.rect(8, 22 + bob, 8, 2, pants[1]);
    }
    if (L.scarf !== 'none') {
      const sc = ramp(L.scarf, 3, 0.3);
      p.rect(8, 14 + bob, 8, 2, sc[1]);
      if (back) p.rect(13, 16 + bob, 2, 5, sc[0]);
    }
    // Kopf
    p.ellipse(12, 8.5 + bob, 6.5, 6.5, skin);
    drawHair(p, dir, bob, L, hair, accent);
    if (!back) {
      p.rect(9, 9 + bob, 2, 3, '#1c1824');
      p.rect(14, 9 + bob, 2, 3, '#1c1824');
      p.px(9, 9 + bob, '#ffffff').px(14, 9 + bob, '#ffffff');
      p.px(8, 12 + bob, '#e89090').px(16, 12 + bob, '#e89090');
      if (L.beard) p.rect(9, 12 + bob, 7, 3, hair[1]).rect(10, 15 + bob, 5, 1, hair[0]);
      else p.rect(11, 13 + bob, 2, 1, '#a05848');
    }
  } else {
    // Seitenansicht (nach LINKS gezeichnet, rechts = gespiegelt)
    if (!L.robe) {
      p.limb(12 + step * 2.5, 23, 12 + step * 3.5, 28, 4, pants);
      p.limb(12 - step * 2.5, 23, 12 - step * 3.5, 28, 4, pants);
      p.rect(9 + step * 3.5, 29, 5, 2, shoe[1]);
      p.rect(9 - step * 3.5, 29, 5, 2, shoe[0]);
    }
    if (L.robe) {
      p.poly([[8, 15 + bob], [16, 15 + bob], [18, 30], [6, 30]], shirt);
      p.rect(8, 30, 5, 1, shoe[1]);
    } else {
      p.ellipse(12, 19.5 + bob, 4.5, 5, shirt);
      p.rect(9, 22 + bob, 7, 2, pants[1]);
    }
    // Arm
    p.limb(12.5, 17 + bob, 12.5 - step * 3, 22 + bob, 3, shirt);
    p.rect(11 - step * 3, 23 + bob, 3, 2, skin[2]);
    if (L.scarf !== 'none') {
      const sc = ramp(L.scarf, 3, 0.3);
      p.rect(9, 14 + bob, 7, 2, sc[1]);
      p.rect(15, 15 + bob, 3, 4, sc[0]);
    }
    p.ellipse(12, 8.5 + bob, 6, 6.5, skin);
    drawHair(p, DIR_LEFT, bob, L, hair, accent);
    p.rect(8, 9 + bob, 2, 3, '#1c1824');
    p.px(8, 9 + bob, '#ffffff');
    p.px(6, 11 + bob, skin[1]);
    if (L.beard) p.rect(7, 12 + bob, 5, 3, hair[1]);
    else p.px(8, 13 + bob, '#a05848');
  }
  p.outline(0.28);
  c.blit(p, ox, oy, dir === DIR_RIGHT);
}

function drawHair(p: PC, dir: number, bob: number, L: Required<HumanLook>, hair: Ramp, accent: Ramp): void {
  const back = dir === DIR_UP;
  const side = dir === DIR_LEFT;
  const st = L.hairStyle;
  if (st === 'bald') return;
  if (st === 'hood') {
    p.ellipse(12, 7.5 + bob, 7.5, 7.5, accent);
    if (!back) {
      if (side) p.ellipse(9.5, 9.5 + bob, 4, 4.5, ['#1c1824', '#2a2434'], { noSep: true });
      else p.ellipse(12, 9.5 + bob, 4.5, 4.5, ['#1c1824', '#2a2434'], { noSep: true });
    }
    p.poly([[9, 0 + bob], [13, 1 + bob], [11, 3 + bob]], accent, { noSep: true });
    return;
  }
  if (back) {
    p.ellipse(12, 8 + bob, 7, 7, hair);
    if (st === 'long') p.rect(6, 9 + bob, 12, 9, hair[1]).rect(7, 17 + bob, 10, 1, hair[0]);
  } else if (side) {
    p.ellipse(13, 6 + bob, 6.5, 5, hair);
    p.rect(14, 7 + bob, 5, st === 'long' ? 11 : 6, hair[1]);
    p.rect(8, 4 + bob, 5, 2, hair[2]);
  } else {
    p.ellipse(12, 5 + bob, 7, 4.5, hair);
    p.rect(5, 5 + bob, 2, st === 'long' ? 12 : 5, hair[1]);
    p.rect(17, 5 + bob, 2, st === 'long' ? 12 : 5, hair[1]);
    p.rect(8, 6 + bob, 3, 1, hair[1]).rect(13, 6 + bob, 4, 1, hair[1]);
  }
  if (st === 'bun') p.ellipse(side ? 18 : 12, (side ? 5 : 1) + bob, 3, 3, hair);
  if (st === 'spiky') {
    p.poly([[7, 3 + bob], [9, -2 + bob], [11, 3 + bob]], hair, { noSep: true });
    p.poly([[10, 2 + bob], [13, -3 + bob], [15, 2 + bob]], hair, { noSep: true });
    p.poly([[14, 3 + bob], [17, -1 + bob], [18, 4 + bob]], hair, { noSep: true });
  }
  if (st === 'hat') {
    p.ellipse(12, 4 + bob, 10, 2.5, accent);
    p.ellipse(12, 2 + bob, 6, 3.5, accent);
  }
  if (st === 'cap') {
    p.ellipse(12, 3.5 + bob, 7, 4, accent);
    if (side) p.rect(3, 5 + bob, 6, 2, accent[1]);
    else if (!back) p.rect(7, 5 + bob, 10, 2, accent[1]);
  }
}

export function buildHumanSheet(look: HumanLook): PC {
  const L: Required<HumanLook> = {
    skin: look.skin ?? '#f0c8a0',
    hair: look.hair ?? '#5a3a24',
    hairStyle: look.hairStyle ?? 'short',
    shirt: look.shirt ?? '#3f78c8',
    pants: look.pants ?? '#4a4658',
    robe: look.robe ?? false,
    accent: look.accent ?? '#c8483c',
    scarf: look.scarf ?? 'none',
    beard: look.beard ?? false,
  };
  const sheet = new PC(FW * 3, FH * 4);
  for (let d = 0; d < 4; d++) for (let f = 0; f < 3; f++) drawFrame(sheet, f * FW, d * FH, d, f, L);
  return sheet;
}

/** Vordefinierte Aussehen. */
export const LOOKS: Record<string, HumanLook> = {
  player: { hair: '#7a3c28', hairStyle: 'cap', accent: '#d8483c', shirt: '#2f8a7a', pants: '#3a3c58', scarf: '#f2cf3a' },
  maren: { hair: '#d8d8e0', hairStyle: 'bun', shirt: '#5a4a9a', robe: true, accent: '#f2cf3a', skin: '#e8c0a0' },
  juna: { hair: '#f0c040', hairStyle: 'long', shirt: '#e86a4a', pants: '#5a4660', scarf: '#6ac8f0' },
  farmer: { hair: '#8a6a40', hairStyle: 'hat', accent: '#d8b860', shirt: '#7a9a4a', pants: '#6a5038', beard: true },
  villagerA: { hair: '#3a2c28', hairStyle: 'short', shirt: '#c86a8a', pants: '#4a4658' },
  villagerB: { hair: '#a85a30', hairStyle: 'long', shirt: '#e8d8a0', pants: '#5a6a8a', skin: '#d8a880' },
  villagerC: { hair: '#2a2a34', hairStyle: 'spiky', shirt: '#4a9ad8', pants: '#3a3a4a', skin: '#c89870' },
  kid: { hair: '#d87838', hairStyle: 'spiky', shirt: '#f2cf3a', pants: '#4a78c8' },
  merchant: { hair: '#5a3a24', hairStyle: 'bun', shirt: '#b84a6a', pants: '#3a3448', scarf: '#f0e8d8', skin: '#e0b088' },
  scholar: { hair: '#8a8a98', hairStyle: 'short', shirt: '#e8e8f0', robe: true, accent: '#4a78c8', beard: true },
  hermit: { hair: '#c8c8c8', hairStyle: 'long', shirt: '#6a7a4a', robe: true, accent: '#8a6a40', beard: true, skin: '#d8b090' },
  ranger: { hair: '#4a3020', hairStyle: 'cap', accent: '#3a6a3a', shirt: '#5a8a4a', pants: '#5a4a38' },
  guard: { hair: '#3a3a44', hairStyle: 'cap', accent: '#6a7088', shirt: '#8a90a8', pants: '#4a5068', scarf: '#c8483c' },
  ilva: { hair: '#c84a4a', hairStyle: 'long', shirt: '#f0e8d8', pants: '#8a3a3a', scarf: '#f2cf3a', skin: '#e8c0a0' },
  smith: { hair: '#2a2228', hairStyle: 'bun', shirt: '#8a5a3a', pants: '#3a3438', skin: '#c89070', scarf: '#e8782a' },
  angler: { hair: '#3a5a8a', hairStyle: 'hat', accent: '#e8d8a0', shirt: '#6ab0d8', pants: '#4a5a6a' },
  wanderer: { hair: '#e8e0d0', hairStyle: 'long', shirt: '#7ab0d8', pants: '#5a6a8a', scarf: '#f0f4f8', skin: '#f4d8c0' },
  grunt: { hairStyle: 'hood', accent: '#4a4458', shirt: '#3a3448', robe: true, skin: '#d8c0b0' },
  varn: { hairStyle: 'hood', accent: '#6a2838', shirt: '#4a2030', robe: true, skin: '#d8b8a0' },
  selvar: { hair: '#e8e8f0', hairStyle: 'long', shirt: '#2a2244', robe: true, accent: '#b890ff', skin: '#e8d8d0', scarf: '#8a5ad0' },
};
