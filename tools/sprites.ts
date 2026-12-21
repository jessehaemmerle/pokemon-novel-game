import { ART, FORM_RECOLOR, renderCreature } from '../src/gfx/creatures';
import { SPECIES_LIST, HANDMADE_COUNT } from '../src/data/species';
const params = new URLSearchParams(location.search);
const only = params.get('only')?.split(',');
const scale = Number(params.get('scale') ?? 4);
const gen = params.get('gen');
const ids = gen ? SPECIES_LIST.slice(HANDMADE_COUNT + Number(gen.split(',')[0]), HANDMADE_COUNT + Number(gen.split(',')[0]) + Number(gen.split(',')[1])).map((s) => s.id) : [...Object.keys(ART), ...Object.keys(FORM_RECOLOR)].filter((id) => !only || only.includes(id));
const nameOf = (id: string) => SPECIES_LIST.find((s) => s.id === id)?.name ?? id;
for (const id of ids) {
  const frames = renderCreature(id);
  const d = document.createElement('div');
  d.className = 's';
  const row = document.createElement('div');
  row.style.display = 'flex';
  for (const f of frames) row.appendChild(f.toCanvas(scale));
  d.appendChild(row);
  d.appendChild(document.createTextNode(nameOf(id)));
  document.body.appendChild(d);
}
(window as any).__ready = true;
