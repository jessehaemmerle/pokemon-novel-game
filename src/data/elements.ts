// Elemente und ihr Wirkungsgefüge – eigenes System von Valmora.

export type Element = 'wild' | 'flora' | 'glut' | 'flut' | 'funke' | 'erde' | 'frost' | 'sturm' | 'schatten' | 'licht';

export const ELEMENTS: Element[] = ['wild', 'flora', 'glut', 'flut', 'funke', 'erde', 'frost', 'sturm', 'schatten', 'licht'];

export const ELEMENT_INFO: Record<Element, { name: string; color: string; dark: string }> = {
  wild: { name: 'Wild', color: '#b8ae98', dark: '#6e6654' },
  flora: { name: 'Flora', color: '#6cc24a', dark: '#2f7a34' },
  glut: { name: 'Glut', color: '#f0762a', dark: '#a3301a' },
  flut: { name: 'Flut', color: '#3f9be0', dark: '#1f4f9a' },
  funke: { name: 'Funke', color: '#f2cf2e', dark: '#9a7a10' },
  erde: { name: 'Erde', color: '#b98a50', dark: '#6a4a26' },
  frost: { name: 'Frost', color: '#8fd8f0', dark: '#3a7ea6' },
  sturm: { name: 'Sturm', color: '#9fb6d8', dark: '#4e6488' },
  schatten: { name: 'Schatten', color: '#8a5ad0', dark: '#3c2470' },
  licht: { name: 'Licht', color: '#f6e27a', dark: '#b08a20' },
};

// STRONG[a] = Elemente, gegen die a sehr effektiv ist; WEAK[a] = wenig effektiv.
const STRONG: Record<Element, Element[]> = {
  wild: [],
  flora: ['flut', 'erde'],
  glut: ['flora', 'frost'],
  flut: ['glut', 'erde'],
  funke: ['flut', 'sturm'],
  erde: ['glut', 'funke', 'frost'],
  frost: ['flora', 'sturm', 'erde'],
  sturm: ['flora', 'schatten'],
  schatten: ['licht', 'wild'],
  licht: ['schatten', 'frost'],
};
const WEAK: Record<Element, Element[]> = {
  wild: ['schatten', 'erde'],
  flora: ['glut', 'flora', 'sturm'],
  glut: ['flut', 'glut', 'erde'],
  flut: ['flut', 'flora', 'frost'],
  funke: ['funke', 'erde', 'flora'],
  erde: ['flora', 'sturm'],
  frost: ['glut', 'frost', 'flut'],
  sturm: ['funke', 'frost', 'erde'],
  schatten: ['schatten', 'sturm'],
  licht: ['licht', 'flora'],
};

export function effectiveness(attack: Element, defender: readonly Element[]): number {
  let m = 1;
  for (const d of defender) {
    if (STRONG[attack].includes(d)) m *= 2;
    else if (WEAK[attack].includes(d)) m *= 0.5;
  }
  return m;
}

export type RegionId = 'valmora' | 'skjorn' | 'azhar' | 'mirako' | 'brennmark' | 'riss';

export const REGION_INFO: Record<RegionId, { name: string; desc: string }> = {
  valmora: { name: 'Valmora', desc: 'Heimisch im Tal von Valmora.' },
  skjorn: { name: 'Skjorn', desc: 'Stammt aus dem eisigen Nordreich Skjorn.' },
  azhar: { name: 'Azhar', desc: 'Stammt aus den Sonnenwüsten von Azhar.' },
  mirako: { name: 'Mirako', desc: 'Stammt von den Inseln des Mirako-Archipels.' },
  brennmark: { name: 'Brennmark', desc: 'Stammt aus dem Vulkanland Brennmark.' },
  riss: { name: 'Jenseits des Risses', desc: 'Herkunft unbekannt – kam durch einen Riss.' },
};
