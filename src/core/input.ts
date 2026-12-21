// Eingabe: Tastatur, Maus (Zielen) und virtuelle Tasten (Touch) auf logische Knöpfe abgebildet.

export type Btn = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'throw' | 'menu' | 'run' | 'swap' | 'charge';

const KEYMAP: Record<string, Btn[]> = {
  ArrowUp: ['up'], KeyW: ['up'],
  ArrowDown: ['down'], KeyS: ['down'],
  ArrowLeft: ['left'], KeyA: ['left'],
  ArrowRight: ['right'], KeyD: ['right'],
  Enter: ['a'], KeyE: ['a'], KeyZ: ['a'],
  Space: ['a', 'charge'],
  Escape: ['b', 'menu'], KeyX: ['b'], Backspace: ['b'],
  KeyF: ['throw'], KeyQ: ['throw'],
  Tab: ['menu'], KeyM: ['menu'],
  ShiftLeft: ['run'], ShiftRight: ['run'],
  KeyR: ['swap'],
};

class Input {
  private held = new Set<Btn>();
  private justPressed = new Set<Btn>();
  private justReleased = new Set<Btn>();
  private keysDown = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  /** Analoge Achsen eines virtuellen Sticks (Touch), -1..1. */
  stickX = 0;
  stickY = 0;
  /** Wurde seit dem letzten Frame irgendetwas gedrückt? (für Audio-Freischaltung) */
  anyPress = false;
  pointerLocked = false;
  /** Wird direkt im Eingabe-Ereignis aufgerufen (z. B. um Audio freizuschalten). */
  onGesture: (() => void) | null = null;

  init(target: HTMLElement): void {
    window.addEventListener('keydown', (e) => {
      const btns = KEYMAP[e.code];
      if (!btns) return;
      e.preventDefault();
      if (this.keysDown.has(e.code)) return;
      this.keysDown.add(e.code);
      this.anyPress = true;
      this.onGesture?.();
      for (const b of btns) this.press(b);
    });
    window.addEventListener('keyup', (e) => {
      const btns = KEYMAP[e.code];
      if (!btns) return;
      this.keysDown.delete(e.code);
      for (const b of btns) {
        // nur loslassen, wenn keine andere Taste denselben Knopf hält
        let still = false;
        for (const k of this.keysDown) if (KEYMAP[k]?.includes(b)) still = true;
        if (!still) this.release(b);
      }
    });
    window.addEventListener('blur', () => {
      this.keysDown.clear();
      for (const b of [...this.held]) this.release(b);
    });
    target.addEventListener('mousemove', (e) => {
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    target.addEventListener('mousedown', (e) => {
      this.anyPress = true;
      this.onGesture?.();
      if (e.button === 0) this.press('charge');
      if (e.button === 2) this.press('b');
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.release('charge');
      if (e.button === 2) this.release('b');
    });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === target;
    });
  }

  press(b: Btn): void {
    if (!this.held.has(b)) this.justPressed.add(b);
    this.held.add(b);
    this.anyPress = true;
  }
  release(b: Btn): void {
    if (this.held.has(b)) this.justReleased.add(b);
    this.held.delete(b);
  }

  down(b: Btn): boolean {
    return this.held.has(b);
  }
  pressed(b: Btn): boolean {
    return this.justPressed.has(b);
  }
  released(b: Btn): boolean {
    return this.justReleased.has(b);
  }
  /** Verbraucht einen Tastendruck, damit ihn kein anderes System mehr sieht. */
  consume(b: Btn): boolean {
    if (!this.justPressed.has(b)) return false;
    this.justPressed.delete(b);
    return true;
  }

  axisX(): number {
    const k = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
    return k !== 0 ? k : this.stickX;
  }
  axisY(): number {
    const k = (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
    return k !== 0 ? k : this.stickY;
  }

  endFrame(): void {
    this.justPressed.clear();
    this.justReleased.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.anyPress = false;
  }
}

export const input = new Input();
