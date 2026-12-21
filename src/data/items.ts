export type ItemKind = 'capture' | 'heal' | 'revive' | 'cure' | 'key';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  price: number;
  /** capture: Fangbonus · heal: KP (9999 = voll) · revive: Anteil KP */
  value: number;
  desc: string;
}

const list: ItemDef[] = [
  { id: 'siegelstein', name: 'Siegelstein', kind: 'capture', price: 60, value: 1, desc: 'Ein Runenstein, der einen Runling an seinen Hüter bindet. Wird geworfen.' },
  { id: 'grosssiegel', name: 'Großsiegel', kind: 'capture', price: 180, value: 1.6, desc: 'Ein sorgfältig gravierter Siegelstein mit stärkerer Bindung.' },
  { id: 'meistersiegel', name: 'Sternsiegel', kind: 'capture', price: 0, value: 3, desc: 'Aus Sternwarten-Kristall geschliffen. Bindet selbst uralte Wesen.' },
  { id: 'kraeutertrank', name: 'Kräutertrank', kind: 'heal', price: 40, value: 30, desc: 'Heilt 30 KP eines Runlings.' },
  { id: 'heiltrank', name: 'Heiltrank', kind: 'heal', price: 120, value: 80, desc: 'Heilt 80 KP eines Runlings.' },
  { id: 'volltrank', name: 'Quellelixier', kind: 'heal', price: 400, value: 9999, desc: 'Heilt alle KP eines Runlings.' },
  { id: 'glimmbeere', name: 'Glimmbeere', kind: 'heal', price: 15, value: 15, desc: 'Eine süße Beere. Heilt 15 KP. Fällt manchmal von Bäumen.' },
  { id: 'beleber', name: 'Weckwurz', kind: 'revive', price: 250, value: 0.5, desc: 'Belebt einen besiegten Runling mit halben KP.' },
  { id: 'gegenmittel', name: 'Klarsalbe', kind: 'cure', price: 50, value: 0, desc: 'Heilt alle Statusleiden.' },
  { id: 'paket', name: 'Kräuterpaket', kind: 'key', price: 0, value: 0, desc: 'Ein verschnürtes Paket für den Einsiedler im Moosgrund.' },
  { id: 'huetersiegel', name: 'Hütersiegel', kind: 'key', price: 0, value: 0, desc: 'Das Zeichen bestandener Probe. Öffnet den Weg zum Glutkamm.' },
  { id: 'risskompass', name: 'Risskompass', kind: 'key', price: 0, value: 0, desc: 'Seine Nadel zittert in der Nähe von Rissen.' },
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(list.map((i) => [i.id, i]));
export const ITEM_LIST = list;
