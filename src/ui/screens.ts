// Menü-Bildschirme: Pause, Team, Lager, Beutel, Bestiarium, Aufgaben, Laden, Starterwahl, Titel.
import { audio } from '../core/audio';
import { input } from '../core/input';
import { ELEMENT_INFO, REGION_INFO } from '../data/elements';
import { ITEMS } from '../data/items';
import { MOVES, STATUS_INFO } from '../data/moves';
import { SPECIES, SPECIES_LIST, artId, dexNo } from '../data/species';
import { QUESTS, mainObjective } from '../data/story';
import { game } from '../game/game';
import { calcStats, healFull, maxHp, monName, xpForLevel, type Mon } from '../game/monster';
import { addItem, hasSave, itemCount } from '../game/state';
import { drawSeal } from '../gfx/textures';
import { creatureIcon, pcIcon } from '../world/actors';
import { W, H, G, P } from '../world/world';
import { el, esc, hpClass, ui } from './ui';

const chip = (e: keyof typeof ELEMENT_INFO) => `<span class="chip" style="background:${ELEMENT_INFO[e].dark}">${ELEMENT_INFO[e].name}</span>`;

function monRow(m: Mon): string {
  const f = m.hp / maxHp(m);
  const st = m.status ? `<span class="chip" style="background:${STATUS_INFO[m.status].color}">${STATUS_INFO[m.status].short}</span>` : '';
  return `<img class="px" src="${creatureIcon(artId(m.species))}"><span class="nm">${m.alpha ? 'α ' : ''}${esc(monName(m))} <small>St. ${m.level}</small></span>${st}<div class="bar"><i class="${hpClass(f)}" style="width:${f * 100}%"></i></div>`;
}

function monDetail(m: Mon | undefined): string {
  if (!m) return '<i>Noch kein Runling.</i>';
  const sp = SPECIES[m.species];
  const s = calcStats(m);
  const next = xpForLevel(m.level + 1) - m.xp;
  const stat = (name: string, v: number, max: number) => `<span>${name}</span><div class="sb"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></div><span>${v}</span>`;
  return (
    `<img class="big px" src="${creatureIcon(artId(m.species))}">` +
    `<h3>${m.alpha ? 'Alpha-' : ''}${esc(sp.name)} <small>St. ${m.level}</small></h3>` +
    `<div>${sp.elements.map(chip).join(' ')}${sp.formName ? ' <i>' + sp.formName + '</i>' : ''}</div>` +
    `<div style="margin-top:2px">Herkunft: <b>${REGION_INFO[sp.origin].name}</b></div>` +
    `<div>KP ${Math.max(0, m.hp)} / ${s.hp}${m.status ? ' · ' + STATUS_INFO[m.status].name : ''} · noch ${Math.max(0, next)} EP bis St. ${m.level + 1}</div>` +
    `<div class="stats">${stat('Angriff', s.atk, 160)}${stat('Abwehr', s.def, 160)}${stat('Mystik', s.mys, 160)}${stat('Tempo', s.spd, 160)}</div>` +
    m.moves.map((id) => MOVES[id]).filter(Boolean).map((mv) => `<div class="mv">${chip(mv.element)} <b>${mv.name}</b> <span style="opacity:.8">${mv.power ? 'Stärke ' + mv.power : 'Status'}</span></div>`).join('') +
    `<div style="margin-top:4px;opacity:.85;clear:both">${esc(sp.desc)}</div>`
  );
}

/** Generische Listenauswahl mit Detailspalte. Liefert Index oder -1. */
function pickList<T>(title: string, hint: string, items: T[], row: (it: T) => string, detail: (it: T | undefined) => string, opts: { start?: number; can?: (it: T) => boolean; empty?: string } = {}): Promise<number> {
  return new Promise((resolve) => {
    let sel = Math.max(0, Math.min(items.length - 1, opts.start ?? 0));
    if (opts.can && items[sel] !== undefined && !opts.can(items[sel])) {
      const k = items.findIndex((it) => opts.can!(it));
      if (k >= 0) sel = k;
    }
    const scr = ui.screen(title, hint, () => {
      if (input.consume('down') && items.length) {
        sel = (sel + 1) % items.length;
        audio.sfx('move');
        render();
      } else if (input.consume('up') && items.length) {
        sel = (sel - 1 + items.length) % items.length;
        audio.sfx('move');
        render();
      } else if (input.consume('a')) {
        if (items[sel] !== undefined && (!opts.can || opts.can(items[sel]))) finish(sel);
        else audio.sfx('cancel');
      } else if (input.consume('b') || input.consume('menu')) finish(-1);
    });
    const list = el('div', 'list', scr.body);
    const det = el('div', 'detail', scr.body);
    const rows = items.map((it, i) => {
      const r = el('div', 'row' + (opts.can && !opts.can(it) ? ' dim' : ''), list, row(it));
      r.onclick = () => {
        if (sel === i) {
          if (!opts.can || opts.can(it)) finish(i);
        } else {
          sel = i;
          render();
        }
      };
      return r;
    });
    if (!items.length) el('div', '', list, opts.empty ?? '<i>Leer.</i>');
    const render = () => {
      rows.forEach((r, i) => r.classList.toggle('sel', i === sel));
      det.innerHTML = detail(items[sel]);
      rows[sel]?.scrollIntoView?.({ block: 'nearest' });
    };
    const finish = (v: number) => {
      audio.sfx(v >= 0 ? 'select' : 'cancel');
      scr.close();
      resolve(v);
    };
    render();
  });
}

export async function chooseMon(prompt: string, can: (m: Mon) => boolean = () => true): Promise<Mon | null> {
  const party = game.state.party;
  const i = await pickList(prompt, '<kbd>E</kbd> wählen · <kbd>Esc</kbd> zurück', party, monRow, monDetail, { can });
  return i >= 0 ? party[i] : null;
}

/** Wendet ein Item an. Liefert die Meldung oder null, wenn es nicht wirkt. */
export function useItemOn(itemId: string, mon: Mon): string | null {
  const item = ITEMS[itemId];
  if (!item || itemCount(game.state, itemId) <= 0) return null;
  const mx = maxHp(mon);
  if (item.kind === 'heal') {
    if (mon.hp <= 0 || mon.hp >= mx) return null;
    const before = mon.hp;
    mon.hp = Math.min(mx, mon.hp + item.value);
    addItem(game.state, itemId, -1);
    return `${monName(mon)} erhält ${mon.hp - before} KP zurück.`;
  }
  if (item.kind === 'revive') {
    if (mon.hp > 0) return null;
    mon.hp = Math.max(1, Math.floor(mx * item.value));
    mon.status = null;
    addItem(game.state, itemId, -1);
    return `${monName(mon)} ist wieder auf den Beinen!`;
  }
  if (item.kind === 'cure') {
    if (!mon.status || mon.hp <= 0) return null;
    mon.status = null;
    mon.statusTurns = 0;
    addItem(game.state, itemId, -1);
    return `${monName(mon)} ist von allen Leiden geheilt.`;
  }
  return null;
}

async function partyScreen(): Promise<void> {
  const st = game.state;
  let start = 0;
  for (;;) {
    const i = await pickList('Dein Team', '<kbd>E</kbd> Aktionen · <kbd>Esc</kbd> zurück', st.party, monRow, monDetail, { start });
    if (i < 0) return;
    start = i;
    const m = st.party[i];
    const c = await ui.menu([{ label: 'An die Spitze', disabled: i === 0 }, { label: 'Ins Lager', disabled: st.party.length <= 1 }, { label: 'Zurück' }], { style: { left: '240px', top: '110px', position: 'absolute', zIndex: '12' } });
    if (c === 0) {
      st.party.splice(i, 1);
      st.party.unshift(m);
      start = 0;
    } else if (c === 1) {
      st.party.splice(i, 1);
      healFull(m);
      st.box.push(m);
      start = 0;
    }
  }
}

async function boxScreen(): Promise<void> {
  const st = game.state;
  for (;;) {
    const i = await pickList(`Lager (${st.box.length})`, '<kbd>E</kbd> ins Team · <kbd>Esc</kbd> zurück', st.box, monRow, monDetail, { empty: '<i>Das Lager ist leer. Fängst du mehr als sechs Runlinge, warten sie hier.</i>' });
    if (i < 0) return;
    const m = st.box[i];
    if (st.party.length < 6) {
      st.box.splice(i, 1);
      st.party.push(m);
      ui.toast(`${monName(m)} ist jetzt im Team.`);
    } else {
      const out = await chooseMon(`Wen gegen ${monName(m)} tauschen?`);
      if (out) {
        const k = st.party.indexOf(out);
        st.party[k] = m;
        healFull(out);
        st.box[i] = out;
      }
    }
  }
}

function itemIcon(id: string): string {
  const tier = id === 'grosssiegel' ? 1 : id === 'meistersiegel' ? 2 : 0;
  return ITEMS[id].kind === 'capture' ? `<img class="px" src="${pcIcon('seal' + tier, () => drawSeal(tier))}">` : '<span style="width:24px;text-align:center">◈</span>';
}

async function bagScreen(): Promise<void> {
  const st = game.state;
  let start = 0;
  for (;;) {
    const ids = Object.keys(st.items).filter((id) => ITEMS[id]);
    const i = await pickList(
      `Beutel · ${st.money} Taler`,
      '<kbd>E</kbd> benutzen · <kbd>Esc</kbd> zurück',
      ids,
      (id) => `${itemIcon(id)}<span class="nm">${ITEMS[id].name}</span><span>×${st.items[id]}</span>`,
      (id) => (id ? `<h3>${ITEMS[id].name}</h3><div>${ITEMS[id].desc}</div>` : '<i>Der Beutel ist leer.</i>'),
      { start, can: (id) => ['heal', 'revive', 'cure'].includes(ITEMS[id].kind), empty: '<i>Der Beutel ist leer.</i>' },
    );
    if (i < 0) return;
    start = i;
    const item = ITEMS[ids[i]];
    const mon = await chooseMon(`${item.name} für wen?`, (m) => (item.kind === 'revive' ? m.hp <= 0 : item.kind === 'cure' ? !!m.status && m.hp > 0 : m.hp > 0 && m.hp < maxHp(m)));
    if (!mon) continue;
    const msg = useItemOn(item.id, mon);
    if (msg) {
      audio.sfx('heal');
      ui.toast(msg);
    }
  }
}

async function dexScreen(): Promise<void> {
  const st = game.state;
  await new Promise<void>((resolve) => {
    let sel = 0;
    const n = SPECIES_LIST.length;
    const scr = ui.screen(`Bestiarium · ${st.caught.length} gebunden / ${st.seen.length} gesehen / ${n}`, '<kbd>←→↑↓</kbd> blättern · <kbd>Esc</kbd> zurück', () => {
      let d = 0;
      if (input.consume('right')) d = 1;
      else if (input.consume('left')) d = -1;
      else if (input.consume('down')) d = 6;
      else if (input.consume('up')) d = -6;
      if (d) {
        sel = Math.max(0, Math.min(n - 1, sel + d));
        audio.sfx('move');
        render();
      }
      if (input.consume('b') || input.consume('menu') || input.consume('a')) {
        audio.sfx('cancel');
        scr.close();
        resolve();
      }
    });
    const grid = el('div', 'dexgrid', scr.body);
    const det = el('div', 'detail', scr.body);
    const cells = SPECIES_LIST.map((sp, i) => {
      const seen = st.seen.includes(sp.id);
      const got = st.caught.includes(sp.id);
      const c = el('div', 'cell', grid, `<span class="no">${dexNo(sp.id)}</span>${seen ? `<img class="px ${got ? '' : 'unk'}" src="${creatureIcon(artId(sp.id))}">` : '?'}${got ? '<span class="got"></span>' : ''}`);
      c.onclick = () => {
        sel = i;
        render();
      };
      return c;
    });
    let prev = -1;
    const render = () => {
      if (prev >= 0) cells[prev].classList.remove('sel');
      cells[sel].classList.add('sel');
      prev = sel;
      cells[sel].scrollIntoView?.({ block: 'nearest' });
      const sp = SPECIES_LIST[sel];
      const seen = st.seen.includes(sp.id);
      const got = st.caught.includes(sp.id);
      if (!seen) {
        det.innerHTML = `<h3>Nr. ${dexNo(sp.id)} · ???</h3><div>Noch nicht gesehen.</div>`;
        return;
      }
      det.innerHTML =
        `<img class="big px ${got ? '' : 'unk'}" src="${creatureIcon(artId(sp.id))}">` +
        `<h3>Nr. ${dexNo(sp.id)} · ${sp.name}</h3>` +
        (sp.formName ? `<div><i>${sp.formName} von ${SPECIES[sp.formOf!].name}</i></div>` : '') +
        `<div>${sp.elements.map(chip).join(' ')}</div>` +
        `<div style="margin-top:3px">Herkunft: <b>${REGION_INFO[sp.origin].name}</b></div><div style="opacity:.85">${REGION_INFO[sp.origin].desc}</div>` +
        (got ? `<div style="margin-top:5px;clear:both">${esc(sp.desc)}</div>${sp.evolve ? `<div style="margin-top:3px">Entwickelt sich ab Stufe ${sp.evolve.level}.</div>` : ''}` : '<div style="margin-top:5px;clear:both"><i>Binde diesen Runling, um mehr zu erfahren.</i></div>');
    };
    render();
  });
}

async function questScreen(): Promise<void> {
  const st = game.state;
  await new Promise<void>((resolve) => {
    const scr = ui.screen('Aufgaben', '<kbd>Esc</kbd> zurück', () => {
      if (input.consume('b') || input.consume('menu') || input.consume('a')) {
        audio.sfx('cancel');
        scr.close();
        resolve();
      }
    });
    const col = el('div', 'detail', scr.body);
    col.style.overflow = 'auto';
    let html = '';
    const active = QUESTS.filter((q) => st.quests[q.id] !== undefined && st.quests[q.id] !== 'done');
    const done = QUESTS.filter((q) => st.quests[q.id] === 'done');
    if (!active.length && !done.length) html = '<i>Noch keine Aufgaben. Sprich mit Hüterin Maren am Brunnen.</i>';
    for (const q of active) html += `<div class="qitem ${q.main ? '' : 'side'}"><b>${q.main ? '★ ' : ''}${q.title}</b><div>${esc(q.steps[st.quests[q.id] as number].text(st))}</div></div>`;
    for (const q of done) html += `<div class="qitem done"><b>✔ ${q.title}</b></div>`;
    col.innerHTML = html;
  });
}

export async function shopScreen(stock: string[]): Promise<void> {
  const st = game.state;
  let start = 0;
  for (;;) {
    const i = await pickList(
      `Laden · ${st.money} Taler`,
      '<kbd>E</kbd> kaufen · <kbd>Esc</kbd> fertig',
      stock,
      (id) => `${itemIcon(id)}<span class="nm">${ITEMS[id].name}</span><span>${ITEMS[id].price} T</span>`,
      (id) => (id ? `<h3>${ITEMS[id].name}</h3><div>${ITEMS[id].desc}</div><div style="margin-top:6px">Im Beutel: ${itemCount(st, id)}</div>` : ''),
      { start, can: (id) => st.money >= ITEMS[id].price },
    );
    if (i < 0) return;
    start = i;
    const item = ITEMS[stock[i]];
    const max = Math.min(10, Math.floor(st.money / item.price));
    const opts = [1, 5, 10].filter((n) => n <= max);
    const c = await ui.menu(opts.map((n) => ({ label: `${n} Stück`, sub: `${n * item.price} T` })), { title: item.name, style: { left: '240px', top: '110px', position: 'absolute', zIndex: '12' } });
    if (c < 0) continue;
    st.money -= opts[c] * item.price;
    addItem(st, item.id, opts[c]);
    audio.sfx('coin');
  }
}

export async function starterChoice(): Promise<string> {
  const ids = ['moosel', 'zuendel', 'tropfel'];
  for (;;) {
    const pick = await new Promise<string>((resolve) => {
      const box = el('div', '', ui.root);
      box.id = 'starter';
      box.style.display = 'flex';
      let sel = 1;
      const close = ui.modal(() => {
        if (input.consume('right')) {
          sel = (sel + 1) % 3;
          audio.sfx('move');
          render();
        } else if (input.consume('left')) {
          sel = (sel + 2) % 3;
          audio.sfx('move');
          render();
        } else if (input.consume('a')) finish();
      });
      const cards = ids.map((id, i) => {
        const sp = SPECIES[id];
        const c = el('div', 'win card', box, `<img class="px" src="${creatureIcon(id)}"><b>${sp.name}</b>${sp.elements.map(chip).join(' ')}<p>${esc(sp.desc)}</p>`);
        c.onclick = () => {
          if (sel === i) finish();
          else {
            sel = i;
            render();
          }
        };
        return c;
      });
      const render = () => cards.forEach((c, i) => c.classList.toggle('sel', i === sel));
      const finish = () => {
        audio.sfx('select');
        close();
        box.remove();
        resolve(ids[sel]);
      };
      render();
    });
    const c = await ui.choose(['Ja!', 'Nein, noch einmal ansehen'], { prompt: `Möchtest du den Bund mit ${SPECIES[pick].name} schließen?`, speaker: 'Hüterin Maren' });
    if (c === 0) return pick;
  }
}

export async function titleScreen(): Promise<'new' | 'continue'> {
  const t = el('div', '', ui.root);
  t.id = 'title';
  t.style.display = 'flex';
  t.innerHTML = '<h1>Runlinge</h1><h2>CHRONIKEN VON VALMORA</h2><div class="foot">Ein eigenständiges 2.5D-Monster-Abenteuer · eigene, prozedural erzeugte Grafik und Musik · plus CC0-Sprites<br>Steuerung: WASD/Pfeile · E/Enter Aktion · F Zielwurf · R Wurfobjekt · Umschalt Schleichen · Tab Menü</div>';
  const save = hasSave();
  const c = await ui.menu([{ label: 'Neues Spiel' }, { label: 'Fortsetzen', disabled: !save }], { parent: t, cancel: false, start: save ? 1 : 0 });
  t.remove();
  return c === 1 ? 'continue' : 'new';
}

export async function creditsScreen(): Promise<void> {
  const c = el('div', '', ui.root);
  c.id = 'credits';
  c.style.display = 'flex';
  c.innerHTML =
    '<h1>Runlinge</h1><div>Chroniken von Valmora</div><br>' +
    '<div>Die Risse sind still. Valmora ist ein wenig größer geworden.</div><br>' +
    `<div>Gebundene Arten: ${game.state.caught.length} / ${SPECIES_LIST.length}<br>Spielzeit: ${Math.floor(game.state.playtime / 60)} Minuten</div><br>` +
    '<div style="opacity:.8">Welt, Musik und die meisten Kreaturen: prozedural im Code erzeugt.<br>Zusätzliche Kreaturen-Sprites: CC0-Kacheln des Projekts Dungeon Crawl Stone Soup.<br>Danke fürs Spielen!</div><br><div class="keys" style="position:static"><kbd>E</kbd> weiter</div>';
  audio.music('title');
  await new Promise<void>((resolve) => {
    let t = 0;
    const close = ui.modal((dt) => {
      t += dt;
      if (t > 1 && (input.consume('a') || input.consume('b'))) {
        close();
        resolve();
      }
    });
    c.onclick = () => input.press('a');
  });
  c.remove();
  audio.music(game.zoneMusic());
}

async function helpScreen(): Promise<void> {
  await new Promise<void>((resolve) => {
    const scr = ui.screen('Steuerung & Tipps', '<kbd>Esc</kbd> zurück', () => {
      if (input.consume('b') || input.consume('menu') || input.consume('a')) {
        scr.close();
        resolve();
      }
    });
    const col = el('div', 'detail', scr.body);
    col.innerHTML =
      '<div class="qitem"><b>Bewegen</b><div><kbd>WASD</kbd>/<kbd>Pfeile</kbd> laufen · <kbd>Umschalt</kbd> schleichen (Runlinge bemerken dich später)</div></div>' +
      '<div class="qitem"><b>Zielwurf</b><div><kbd>F</kbd> zielen – Blick über die Schulter · Richtung mit <kbd>WASD</kbd>/Maus · <kbd>Leertaste</kbd> halten lädt Kraft, loslassen wirft · <kbd>R</kbd> wechselt Siegelstein/Gefährte</div></div>' +
      '<div class="qitem"><b>Binden</b><div>Unbemerkte Runlinge von hinten treffen ist am sichersten. Treffer in die Mitte = Volltreffer. Im Kampf: schwächen, dann <i>Siegelstein</i> wählen und zielen – das Ziel weicht aus!</div></div>' +
      '<div class="qitem"><b>Gelände</b><div>Kämpfe finden in der echten Welt statt. Feuer brennt Wiesen nieder, Wasser hinterlässt Pfützen (Blitze ×1,5), Frost macht Glatteis, Flora überwuchert, Erde hinterlässt Geröll. Bäume und Felsen in der Nähe spielen mit.</div></div>' +
      '<div class="qitem side"><b>Sonstiges</b><div><kbd>E</kbd>/<kbd>Enter</kbd> sprechen · <kbd>Tab</kbd> Menü · Brunnen und Rastfeuer heilen und speichern.</div></div>';
  });
}

export async function openPauseMenu(): Promise<void> {
  let start = 0;
  for (;;) {
    const st = game.state;
    const c = await ui.menu(
      [
        { label: 'Runlinge', disabled: !st.party.length },
        { label: 'Lager', sub: String(st.box.length), disabled: !st.party.length },
        { label: 'Beutel' },
        { label: 'Bestiarium', sub: `${st.caught.length}/${SPECIES_LIST.length}` },
        { label: 'Aufgaben' },
        { label: 'Speichern' },
        { label: audio.muted ? 'Ton: aus' : 'Ton: an' },
        { label: 'Steuerung' },
        { label: game.pipe.quality === 'high' ? 'Grafik: hoch' : 'Grafik: niedrig' },
        { label: 'Schließen' },
      ],
      { title: `${st.money} Taler · ${Math.floor(st.playtime / 60)} min`, style: { right: '14px', top: '14px', position: 'absolute', zIndex: '9' }, start },
    );
    if (c < 0 || c === 9) return;
    start = c;
    if (c === 0) await partyScreen();
    else if (c === 1) await boxScreen();
    else if (c === 2) await bagScreen();
    else if (c === 3) await dexScreen();
    else if (c === 4) await questScreen();
    else if (c === 5) {
      const ok = game.save();
      audio.sfx('save');
      ui.toast(ok ? 'Spielstand gespeichert.' : 'Speichern ist in dieser Umgebung nicht möglich.');
    } else if (c === 6) audio.setMuted(!audio.muted);
    else if (c === 7) await helpScreen();
    else if (c === 8) {
      game.pipe.setQuality(game.pipe.quality === 'high' ? 'low' : 'high');
      game.resize();
    }
  }
}

// ───────────── HUD ─────────────

let mapCanvas: HTMLCanvasElement | null = null;
function buildMap(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  const w = game.world;
  const gc: Record<number, string> = { [G.GRASS]: '#5e9e48', [G.PATH]: '#d2b480', [G.SAND]: '#dcc584', [G.DIRT]: '#a07c54', [G.ROCK]: '#9a9488', [G.SNOW]: '#e6eef6', [G.ASH]: '#6c6468', [G.PLAZA]: '#b6ac9c', [G.WATER]: '#3a82c4', [G.FOREST]: '#3f7a3a', [G.LAVA]: '#e8621c', [G.RUIN]: '#9c98b0', [G.PLANKS]: '#a67848', [G.RUNE]: '#9a7af0', [G.ICE]: '#a8dcf0' };
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      const i = w.idx(x, z);
      ctx.fillStyle = w.zone[i] ? (w.prop[i] === P.HOUSE ? '#b5503c' : gc[w.ground[i]]) : '#141c24';
      ctx.fillRect(x, z, 1, 1);
    }
  }
  return cv;
}

let lastParty = '';
let lastQuest = '';
let lastThrow = '';

export function updateHud(): void {
  const st = game.state;
  const show = game.started && (game.mode === 'explore' || game.mode === 'busy' || game.mode === 'aim');
  ui.hud.style.display = show ? 'block' : 'none';
  if (!show) return;
  // Team
  const pk = st.party.map((m) => `${m.species}:${m.level}:${m.hp}:${m.status}`).join('|');
  if (pk !== lastParty) {
    lastParty = pk;
    ui.partyEl.innerHTML = st.party
      .map((m) => {
        const f = m.hp / maxHp(m);
        return `<div class="pmini"><img class="px" src="${creatureIcon(artId(m.species))}"><span>St.${m.level}</span><div class="bar"><i class="${hpClass(f)}" style="width:${f * 100}%"></i></div></div>`;
      })
      .join('');
  }
  // Aufgabe
  const obj = mainObjective(st);
  const side = QUESTS.filter((q) => !q.main && st.quests[q.id] !== undefined && st.quests[q.id] !== 'done').length;
  const qk = obj ? obj.title + obj.text + side : '';
  if (qk !== lastQuest) {
    lastQuest = qk;
    ui.questEl.innerHTML = obj ? `<b>★ ${esc(obj.title)}</b>${esc(obj.text)}${side ? `<div style="opacity:.8;margin-top:2px">+ ${side} Nebenaufgabe${side > 1 ? 'n' : ''} (Tab)</div>` : ''}` : '';
    ui.questEl.style.display = obj ? 'block' : 'none';
  }
  // Wurfobjekt
  const item = st.throwable;
  const tk = item + ':' + itemCount(st, item) + ':' + st.party.length;
  if (tk !== lastThrow) {
    lastThrow = tk;
    if (!st.party.length) ui.throwEl.style.display = 'none';
    else {
      ui.throwEl.style.display = 'flex';
      const tier = item === 'grosssiegel' ? 1 : item === 'meistersiegel' ? 2 : 0;
      const lead = st.party.find((m) => m.hp > 0);
      const icon = item === 'partner' && lead ? creatureIcon(artId(lead.species)) : pcIcon('seal' + tier, () => drawSeal(tier));
      const label = item === 'partner' ? 'Gefährte' : `${ITEMS[item].name} ×${itemCount(st, item)}`;
      ui.throwEl.innerHTML = `<img class="px" src="${icon}"><span>${label}</span><span><kbd>F</kbd> zielen · <kbd>R</kbd> wechseln</span>`;
    }
  }
  // Minikarte
  if (!mapCanvas) mapCanvas = buildMap();
  const ctx = ui.minimap.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(mapCanvas, 0, 0, ui.minimap.width, ui.minimap.height);
  const sx = ui.minimap.width / W;
  const sz = ui.minimap.height / H;
  const blink = Math.floor(game.time * 3) % 2 === 0;
  if (obj?.target && blink) {
    ctx.fillStyle = '#f2cf3a';
    ctx.fillRect(obj.target[0] * sx - 2, obj.target[1] * sz - 2, 4, 4);
    ctx.strokeStyle = '#000';
    ctx.strokeRect(obj.target[0] * sx - 2.5, obj.target[1] * sz - 2.5, 5, 5);
  }
  ctx.fillStyle = '#fff';
  ctx.fillRect(game.player.x * sx - 1.5, game.player.z * sz - 1.5, 3, 3);
  ctx.fillStyle = '#e8483c';
  ctx.fillRect(game.player.x * sx - 0.5, game.player.z * sz - 0.5, 1, 1);
}
