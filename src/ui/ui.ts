// DOM-Oberfläche: Dialoge, Menüs, HUD, Kampfanzeigen. Logische Größe 640×360, skaliert.
import { input } from '../core/input';
import { audio } from '../core/audio';

export interface MenuItem {
  label: string;
  sub?: string;
  icon?: string;
  disabled?: boolean;
  html?: string;
}

interface Modal {
  update(dt: number): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: HTMLElement, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function hpClass(frac: number): string {
  return frac > 0.5 ? '' : frac > 0.2 ? 'mid' : 'low';
}

export interface BattleBoxInfo {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  status: string;
  statusColor: string;
  chips: string;
  xpFrac?: number;
  field: string;
  team?: boolean[];
  caught?: boolean;
}

export class UI {
  root!: HTMLDivElement;
  stage!: HTMLDivElement;
  private stack: Modal[] = [];
  /** Schnellmodus (Tests): keine Schreibmaschine, kurze Pausen. */
  fast = false;
  scale = 1;

  private dlg!: HTMLDivElement;
  private dlgText!: HTMLSpanElement;
  private dlgWho!: HTMLDivElement;
  private dlgMore!: HTMLDivElement;
  private toastEl!: HTMLDivElement;
  private toastT = 0;
  private bannerEl!: HTMLDivElement;
  private bannerT = 0;
  private fadeEl!: HTMLDivElement;
  private flashEl!: HTMLDivElement;
  private flashT = 0;
  private flashDur = 0.3;
  hud!: HTMLDivElement;
  questEl!: HTMLDivElement;
  partyEl!: HTMLDivElement;
  throwEl!: HTMLDivElement;
  hintEl!: HTMLDivElement;
  interactEl!: HTMLDivElement;
  minimap!: HTMLCanvasElement;
  battleEl!: HTMLDivElement;
  private bfoe!: HTMLDivElement;
  private bown!: HTMLDivElement;
  private bmsg!: HTMLDivElement;
  private bmsgShown = false;
  aimEl!: HTMLDivElement;
  aimRet!: HTMLDivElement;
  aimPw!: HTMLElement;
  aimInfo!: HTMLDivElement;
  aimTgt!: HTMLDivElement;
  tintEl!: HTMLDivElement;

  init(): void {
    this.stage = document.getElementById('stage') as HTMLDivElement;
    this.root = document.getElementById('ui') as HTMLDivElement;
    this.tintEl = document.getElementById('tint') as HTMLDivElement;
    const r = this.root;
    this.hud = el('div', '', r);
    this.hud.id = 'hud';
    this.partyEl = el('div', '', this.hud);
    this.partyEl.id = 'partyhud';
    this.questEl = el('div', '', this.hud);
    this.questEl.id = 'quest';
    this.minimap = el('canvas', '', this.hud);
    this.minimap.id = 'minimap';
    this.minimap.width = 84;
    this.minimap.height = 72;
    this.throwEl = el('div', '', this.hud);
    this.throwEl.id = 'throwhud';
    this.hintEl = el('div', '', this.hud);
    this.hintEl.id = 'hint';
    this.interactEl = el('div', '', this.hud);
    this.interactEl.id = 'interact';
    this.hud.style.display = 'none';

    this.battleEl = el('div', '', r);
    this.battleEl.id = 'battle';
    this.bfoe = el('div', 'win bbox', this.battleEl);
    this.bfoe.id = 'bfoe';
    this.bown = el('div', 'win bbox', this.battleEl);
    this.bown.id = 'bown';
    this.bmsg = el('div', 'win', this.battleEl);
    this.bmsg.id = 'bmsg';

    this.aimEl = el('div', '', r);
    this.aimEl.id = 'aim';
    this.aimRet = el('div', 'ret', this.aimEl);
    const pw = el('div', 'pw', this.aimEl);
    this.aimPw = el('i', '', pw);
    this.aimTgt = el('div', 'tgt', this.aimEl);
    this.aimInfo = el('div', 'info', this.aimEl);

    this.dlg = el('div', 'win', r);
    this.dlg.id = 'dlg';
    this.dlgWho = el('div', 'who', this.dlg);
    this.dlgText = el('span', '', this.dlg);
    this.dlgMore = el('div', 'more', this.dlg, '▼');
    this.toastEl = el('div', 'win', r);
    this.toastEl.id = 'toast';
    this.bannerEl = el('div', 'win', r);
    this.bannerEl.id = 'banner';
    this.flashEl = el('div', '', r);
    this.flashEl.id = 'flash';
    this.fadeEl = el('div', '', r);
    this.fadeEl.id = 'fade';
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize(): void {
    const k = Math.min(window.innerWidth / 640, window.innerHeight / 360);
    this.scale = k;
    this.stage.style.width = Math.floor(640 * k) + 'px';
    this.stage.style.height = Math.floor(360 * k) + 'px';
    this.root.style.transform = `scale(${k})`;
  }

  get busy(): boolean {
    return this.stack.length > 0;
  }

  update(dt: number): void {
    const top = this.stack[this.stack.length - 1];
    if (top) top.update(dt);
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.toastEl.style.display = 'none';
    }
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.bannerEl.classList.remove('on');
    }
    if (this.flashT > 0) {
      this.flashT -= dt;
      this.flashEl.style.opacity = String(Math.max(0, this.flashT / this.flashDur) * 0.85);
    }
  }

  private push(m: Modal): void {
    this.stack.push(m);
  }
  private pop(m: Modal): void {
    const i = this.stack.indexOf(m);
    if (i >= 0) this.stack.splice(i, 1);
  }

  // ───────────── Dialog ─────────────

  /** Zeigt Text im Dialogfenster. `auto` (Sekunden) blendet ohne Tastendruck weiter. */
  say(text: string, speaker = '', auto = 0): Promise<void> {
    return new Promise((resolve) => {
      this.dlg.style.display = 'block';
      this.dlgWho.style.display = speaker ? 'block' : 'none';
      this.dlgWho.textContent = speaker;
      this.dlgMore.style.display = 'none';
      let shown = this.fast ? text.length : 0;
      let wait = 0;
      let blip = 0;
      this.dlgText.textContent = text.slice(0, shown);
      const modal: Modal = {
        update: (dt) => {
          if (shown < text.length) {
            shown = Math.min(text.length, shown + dt * 55);
            blip += dt;
            if (blip > 0.06) {
              blip = 0;
              audio.sfx('blip');
            }
            if (input.consume('a') || input.consume('b')) shown = text.length;
            this.dlgText.textContent = text.slice(0, Math.floor(shown));
            return;
          }
          this.dlgMore.style.display = auto ? 'none' : 'block';
          wait += dt;
          const autoDone = auto > 0 && wait >= (this.fast ? 0.05 : auto);
          if (autoDone || input.consume('a') || input.consume('b')) {
            if (!autoDone) audio.sfx('select');
            this.pop(modal);
            if (!this.stack.length || auto) this.dlg.style.display = 'none';
            this.dlg.style.display = 'none';
            resolve();
          }
        },
      };
      this.dlg.onclick = () => input.press('a');
      this.push(modal);
    });
  }

  /** Mehrere Zeilen nacheinander. */
  async talk(speaker: string, ...lines: string[]): Promise<void> {
    for (const l of lines) await this.say(l, speaker);
  }

  // ───────────── Menüs ─────────────

  menu(items: MenuItem[], opts: { title?: string; className?: string; style?: Partial<CSSStyleDeclaration>; cols?: number; cancel?: boolean; start?: number; onFocus?: (i: number) => void; parent?: HTMLElement; id?: string } = {}): Promise<number> {
    return new Promise((resolve) => {
      const box = el('div', 'win menu ' + (opts.cols && opts.cols > 1 ? 'grid ' : '') + (opts.className ?? ''), opts.parent ?? this.root);
      if (opts.id) box.id = opts.id;
      box.style.display = 'flex';
      if (opts.style) Object.assign(box.style, opts.style);
      if (opts.title) el('div', 'title', box).textContent = opts.title;
      const cols = opts.cols ?? 1;
      let sel = Math.max(0, Math.min(items.length - 1, opts.start ?? 0));
      if (items[sel]?.disabled) {
        const k = items.findIndex((it) => !it.disabled);
        if (k >= 0) sel = k;
      }
      const els = items.map((it, i) => {
        const d = el('div', 'item' + (it.disabled ? ' dis' : ''), box);
        if (it.icon) {
          const im = el('img', 'px', d);
          im.src = it.icon;
        }
        const s = el('span', '', d);
        if (it.html) s.innerHTML = it.html;
        else s.textContent = it.label;
        if (it.sub) el('span', 'sub', d).textContent = it.sub;
        d.onclick = (ev) => {
          ev.stopPropagation();
          if (it.disabled) return;
          sel = i;
          done(i);
        };
        d.onmouseenter = () => {
          if (sel !== i) {
            sel = i;
            render();
          }
        };
        return d;
      });
      const render = () => {
        els.forEach((e, i) => e.classList.toggle('sel', i === sel));
        opts.onFocus?.(sel);
      };
      const done = (v: number) => {
        audio.sfx(v >= 0 ? 'select' : 'cancel');
        this.pop(modal);
        box.remove();
        resolve(v);
      };
      const move = (d: number) => {
        if (!items.length) return;
        let n = sel;
        for (let k = 0; k < items.length; k++) {
          n = (n + d + items.length * 4) % items.length;
          if (!items[n].disabled || items.every((x) => x.disabled)) break;
        }
        if (n !== sel) {
          sel = n;
          audio.sfx('move');
          render();
        }
      };
      const modal: Modal = {
        update: () => {
          if (input.consume('down')) move(cols);
          else if (input.consume('up')) move(-cols);
          else if (input.consume('right')) move(1);
          else if (input.consume('left')) move(-1);
          else if (input.consume('a')) {
            if (items[sel] && !items[sel].disabled) done(sel);
            else audio.sfx('cancel');
          } else if (opts.cancel !== false && (input.consume('b') || input.consume('menu'))) done(-1);
        },
      };
      render();
      this.push(modal);
    });
  }

  /** Auswahl rechts über dem Dialogfenster. */
  async choose(options: string[], opts: { prompt?: string; speaker?: string; cancel?: boolean } = {}): Promise<number> {
    if (opts.prompt) {
      this.dlg.style.display = 'block';
      this.dlgWho.style.display = opts.speaker ? 'block' : 'none';
      this.dlgWho.textContent = opts.speaker ?? '';
      this.dlgText.textContent = opts.prompt;
      this.dlgMore.style.display = 'none';
    }
    const r = await this.menu(
      options.map((o) => ({ label: o })),
      { style: { right: '64px', bottom: opts.prompt ? '90px' : '20px' }, cancel: opts.cancel ?? false },
    );
    this.dlg.style.display = 'none';
    return r;
  }

  /** Vollbild-Panel; liefert Element + close(). Eingaben verarbeitet `onUpdate`. */
  screen(title: string, hint: string, onUpdate: (dt: number) => void): { el: HTMLDivElement; body: HTMLDivElement; close: () => void } {
    const s = el('div', 'win screen', this.root);
    s.style.display = 'block';
    const h = el('h2', '', s);
    h.innerHTML = `<span>${esc(title)}</span><small>${hint}</small>`;
    const body = el('div', 'cols', s);
    const modal: Modal = { update: onUpdate };
    this.push(modal);
    return {
      el: s,
      body,
      close: () => {
        this.pop(modal);
        s.remove();
      },
    };
  }

  /** Registriert ein freies Modal (für Spezialbildschirme). */
  modal(update: (dt: number) => void): () => void {
    const m: Modal = { update };
    this.push(m);
    return () => this.pop(m);
  }

  // ───────────── Hinweise ─────────────

  toast(text: string, sec = 2.4): void {
    this.toastEl.textContent = text;
    this.toastEl.style.display = 'block';
    this.toastT = sec;
  }

  banner(title: string, sub: string): void {
    this.bannerEl.innerHTML = `<b>${esc(title)}</b><span>${esc(sub)}</span>`;
    this.bannerEl.classList.add('on');
    this.bannerT = 3.2;
  }

  flash(color = '#ffffff', sec = 0.3): void {
    this.flashEl.style.background = color;
    this.flashDur = sec;
    this.flashT = sec;
  }

  setFade(v: number): void {
    this.fadeEl.style.opacity = String(v);
  }

  setTint(color: string): void {
    this.tintEl.style.background = color;
  }

  // ───────────── Kampf ─────────────

  showBattle(on: boolean): void {
    this.battleEl.style.display = on ? 'block' : 'none';
    if (!on) this.bmsgShown = false;
    this.bmsg.textContent = '';
  }

  setBattleBox(side: number, info: BattleBoxInfo | null): void {
    const box = side === 0 ? this.bown : this.bfoe;
    if (!info) {
      box.style.display = 'none';
      return;
    }
    box.style.display = 'block';
    const frac = Math.max(0, info.hp / info.maxHp);
    const dots = info.team ? `<span class="teamdots">${info.team.map((a) => `<i class="${a ? '' : 'out'}"></i>`).join('')}</span>` : '';
    box.innerHTML =
      `<div class="row"><span class="nm">${info.caught ? '◆ ' : ''}${esc(info.name)}</span>${info.status ? `<span class="chip" style="background:${info.statusColor}">${info.status}</span>` : ''}<span class="lv">St. ${info.level}</span></div>` +
      `<div class="row">${info.chips}${dots}</div>` +
      `<div class="bar"><i class="${hpClass(frac)}" style="width:${frac * 100}%"></i></div>` +
      (side === 0 ? `<div class="hpn">${Math.max(0, info.hp)} / ${info.maxHp} KP</div><div class="bar xp"><i style="width:${(info.xpFrac ?? 0) * 100}%"></i></div>` : '') +
      `<div class="fld">Boden: ${esc(info.field)}</div>`;
  }

  /** Kampfmeldung; blendet nach kurzer Zeit oder per Taste weiter. */
  battleMsg(text: string, hold = 1.0): Promise<void> {
    return new Promise((resolve) => {
      let shown = this.fast ? text.length : 0;
      let wait = 0;
      this.bmsg.textContent = '';
      const modal: Modal = {
        update: (dt) => {
          if (shown < text.length) {
            shown = Math.min(text.length, shown + dt * 70);
            if (input.consume('a')) shown = text.length;
            this.bmsg.textContent = text.slice(0, Math.floor(shown));
            return;
          }
          wait += dt;
          if (wait >= (this.fast ? 0.03 : hold) || (wait > 0.12 && input.consume('a'))) {
            this.pop(modal);
            resolve();
          }
        },
      };
      this.bmsg.onclick = () => input.press('a');
      this.push(modal);
    });
  }

  battlePrompt(text: string): void {
    this.bmsg.textContent = text;
  }

  // ───────────── Zielen ─────────────

  showAim(on: boolean): void {
    this.aimEl.style.display = on ? 'block' : 'none';
  }
}

export const ui = new UI();
export { el };
