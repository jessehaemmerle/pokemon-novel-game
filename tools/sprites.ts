import { ART, FORM_RECOLOR, renderCreature } from '../src/gfx/creatures';
const params = new URLSearchParams(location.search);
const only = params.get('only')?.split(',');
const scale = Number(params.get('scale') ?? 4);
const ids = [...Object.keys(ART), ...Object.keys(FORM_RECOLOR)].filter((id) => !only || only.includes(id));
for (const id of ids) {
  const frames = renderCreature(id);
  const d = document.createElement('div');
  d.className = 's';
  const row = document.createElement('div');
  row.style.display = 'flex';
  for (const f of frames) row.appendChild(f.toCanvas(scale));
  d.appendChild(row);
  d.appendChild(document.createTextNode(id));
  document.body.appendChild(d);
}
(window as any).__ready = true;
