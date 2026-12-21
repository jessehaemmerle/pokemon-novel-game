// Runlinge – Chroniken von Valmora. Einstiegspunkt.
import './style.css';
import { audio } from './core/audio';
import { input, type Btn } from './core/input';
import { refreshQuests } from './data/story';
import { game } from './game/game';
import { makeMon } from './game/monster';
import { addItem, addMon, deleteSave, loadState, newState } from './game/state';
import { loadAssets } from './gfx/assets';
import { loadSpriteOverrides } from './gfx/sprites';
import { titleScreen, updateHud } from './ui/screens';
import { ui } from './ui/ui';
import { overworld } from './world/overworld';
import { Z } from './world/world';

function setupTouch(): void {
  const root = document.getElementById('touch') as HTMLDivElement;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (!isTouch) return;
  root.classList.add('on');
  const pad = document.createElement('div');
  pad.className = 'pad';
  const knob = document.createElement('i');
  pad.appendChild(knob);
  root.appendChild(pad);
  let padId: number | null = null;
  const dirs: Btn[] = ['up', 'down', 'left', 'right'];
  let lastDir: Btn | null = null;
  const move = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy);
    if (l > 1) {
      dx /= l;
      dy /= l;
    }
    input.stickX = Math.abs(dx) > 0.18 ? dx : 0;
    input.stickY = Math.abs(dy) > 0.18 ? dy : 0;
    knob.style.transform = `translate(${dx * 36}px, ${dy * 36}px)`;
    // Für Menüs: Richtung als Tastendruck
    const d: Btn | null = l < 0.5 ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (d !== lastDir) {
      if (lastDir) input.release(lastDir);
      if (d && ui.busy) input.press(d);
      lastDir = d;
    }
  };
  const end = () => {
    padId = null;
    input.stickX = 0;
    input.stickY = 0;
    knob.style.transform = '';
    for (const d of dirs) input.release(d);
    lastDir = null;
  };
  pad.addEventListener('pointerdown', (e) => {
    padId = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    audio.unlock();
    move(e);
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === padId) move(e);
  });
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  const btn = (cls: string, label: string, btns: Btn[]) => {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = label;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      b.classList.add('on');
      for (const k of btns) input.press(k);
    });
    const up = () => {
      b.classList.remove('on');
      for (const k of btns) input.release(k);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
    root.appendChild(b);
  };
  btn('ba', 'A', ['a', 'charge']);
  btn('bb', 'B', ['b']);
  btn('bt', 'Wurf', ['throw']);
  btn('bs', 'Wechsel', ['swap']);
  btn('bm', 'Menü', ['menu']);
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  // Grafikdateien laden (public/assets), danach Einzel-Sprites (public/sprites)
  const loading = document.getElementById('loading');
  await loadAssets('./assets/', (done, total) => {
    if (loading) loading.textContent = `Lade Grafiken … ${Math.round((done / total) * 100)} %`;
  });
  await Promise.race([loadSpriteOverrides(), new Promise((res) => setTimeout(res, 4000))]);
  loading?.remove();
  game.init(canvas);
  overworld.init();
  game.onHud = updateHud;
  input.onGesture = () => audio.unlock();
  document.addEventListener('pointerdown', () => audio.unlock());
  setupTouch();
  game.start();

  // Titel: Kamerafahrt über dem Dorf
  game.mode = 'title';
  game.followCam = false;
  game.setZone(Z.ERLENHAIN, false);
  audio.music('title');
  let t = 0;
  const pan = (dt: number) => {
    t += dt;
    const cx = 20 + Math.sin(t * 0.12) * 5;
    const cz = 78 + Math.cos(t * 0.1) * 3;
    const y = game.world.heightAt(cx, cz);
    game.cam.tLook.set(cx, y + 1, cz);
    game.cam.tPos.set(cx + Math.sin(t * 0.07) * 4, y + 9, cz + 12);
  };
  game.updaters.push(pan);
  game.player.visible = false;
  const choice = await titleScreen();
  game.updaters.splice(game.updaters.indexOf(pan), 1);
  game.player.visible = true;
  await game.tween(0.4, (k) => ui.setFade(k));
  if (choice === 'continue') {
    const st = loadState();
    if (st) game.state = st;
  } else {
    deleteSave();
    game.state = newState();
  }
  game.syncGates();
  game.started = true;
  game.followCam = true;
  overworld.teleportPlayer(game.state.x, game.state.z);
  overworld.populate();
  game.mode = 'explore';
  game.zone = 0;
  game.setZone(game.world.zoneAt(game.player.x, game.player.z) || Z.ERLENHAIN);
  refreshQuests();
  updateHud();
  await game.tween(0.6, (k) => ui.setFade(1 - k));
  if (choice === 'new') {
    await game.run(async () => {
      await ui.say('Valmora – ein grünes Tal zwischen Glutkamm und Frostkuppe. Hier leben Menschen und Runlinge seit jeher im Bund.');
      await ui.say('Doch seit einigen Nächten flackert der Himmel. Hüterin Maren hat dich an den Runenbrunnen von Erlenhain gerufen …');
      ui.toast('Bewege dich mit WASD oder den Pfeiltasten. [E] spricht mit Leuten.', 5);
    });
  }
}

// Debug-/Test-Schnittstelle (für automatisierte Spieltests)
(window as unknown as Record<string, unknown>).__game = {
  game,
  overworld,
  ui,
  input,
  makeMon,
  addMon,
  addItem,
  /** Schnellstart für Tests: Starter + Ausrüstung, Geschichte bis zu einem Punkt freischalten. */
  debugStart(species = 'zuendel', level = 5, flags: string[] = ['hasStarter']) {
    const st = game.state;
    if (!st.party.length) addMon(st, makeMon(species, level));
    st.flags.starter = species;
    st.flags.rivalStarter = 'tropfel';
    for (const f of flags) st.flags[f] = true;
    addItem(st, 'siegelstein', 20);
    if (st.quests.q1 === undefined) st.quests.q1 = 1;
    game.syncGates();
    overworld.refreshNpcs();
    overworld.refreshSpecials();
  },
};

boot().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;left:8px;top:8px;color:#f88;z-index:99">Startfehler: ${String(e)}</pre>`);
});
