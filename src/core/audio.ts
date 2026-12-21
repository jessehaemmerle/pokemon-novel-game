// Prozeduraler Klang: Soundeffekte und eigene kleine Musikstücke, live per WebAudio erzeugt.
// Keine Audiodateien – alle Melodien sind eigene Kompositionen als Notenmuster.

type Wave = OscillatorType;

interface Track {
  bpm: number;
  root: number; // MIDI
  scale: number[];
  lead: Wave;
  /** Takte: [Akkordstufe, Melodie] – Melodie: 16 Schritte, Stufe | '.' Pause | '-' halten */
  bars: [number, string][];
  drums: 0 | 1 | 2;
  arp: boolean;
  vol: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

const TRACKS: Record<string, Track> = {
  title: {
    bpm: 84, root: 62, scale: LYDIAN, lead: 'triangle', drums: 0, arp: true, vol: 0.9,
    bars: [
      [0, '4 - - - 7 - 6 - 4 - - - 2 - 4 -'], [3, '5 - - - 4 - 2 - 0 - - - - - . .'],
      [4, '4 - - - 8 - 7 - 6 - 4 - 6 - 7 -'], [0, '7 - - - - - 4 - 2 - - - - - . .'],
    ],
  },
  town: {
    bpm: 104, root: 60, scale: MAJOR, lead: 'square', drums: 1, arp: true, vol: 0.75,
    bars: [
      [0, '4 . 4 5 7 - 5 4 2 . 4 . 0 - . .'], [3, '5 . 5 7 9 - 7 5 4 . 5 . 3 - . .'],
      [4, '6 . 6 7 8 - 7 6 4 . 6 . 4 - 2 .'], [0, '4 - 2 - 0 - . 2 4 - - - . . . .'],
    ],
  },
  field: {
    bpm: 118, root: 57, scale: MAJOR, lead: 'square', drums: 1, arp: true, vol: 0.75,
    bars: [
      [0, '0 . 2 4 7 - - 4 5 - 4 2 4 - - .'], [5, '5 . 4 2 0 - - 2 4 - 2 0 -1 - - .'],
      [3, '3 . 5 7 10 - - 9 7 - 5 7 9 - - .'], [4, '8 - 7 - 6 - 4 - 6 - - - . . 4 6'],
      [0, '7 . 7 9 11 - - 9 7 - 9 7 4 - - .'], [5, '5 . 5 7 9 - - 7 5 - 4 2 4 - - .'],
      [3, '3 - 5 - 7 - 9 - 10 - 9 - 7 - 5 -'], [4, '4 - - - 6 - - - 7 - - - . . . .'],
    ],
  },
  forest: {
    bpm: 92, root: 57, scale: DORIAN, lead: 'triangle', drums: 0, arp: true, vol: 0.85,
    bars: [
      [0, '0 - . 2 3 - . 4 7 - - - 4 - 3 -'], [3, '5 - . 4 3 - . 2 0 - - - . . . .'],
      [6, '6 - . 7 9 - . 7 6 - 4 - 3 - 2 -'], [0, '0 - - - . . 2 3 4 - - - . . . .'],
    ],
  },
  ridge: {
    bpm: 126, root: 52, scale: MINOR, lead: 'sawtooth', drums: 2, arp: false, vol: 0.6,
    bars: [
      [0, '0 . 0 2 4 - 4 . 7 . 6 4 2 - . .'], [5, '5 . 5 4 2 - 2 . 4 . 2 0 -1 - . .'],
      [3, '3 . 3 4 7 - 7 . 9 . 7 6 4 - . .'], [4, '4 - 6 - 8 - 6 - 4 - - - . . 4 6'],
    ],
  },
  frost: {
    bpm: 80, root: 64, scale: MINOR, lead: 'triangle', drums: 0, arp: true, vol: 0.85,
    bars: [
      [0, '7 - - - 4 - - - 6 - 4 - 2 - - -'], [5, '5 - - - 2 - - - 4 - 2 - 0 - - -'],
      [3, '3 - - - 7 - - - 9 - 7 - 5 - - -'], [4, '6 - - - 4 - - - 1 - - - . . . .'],
    ],
  },
  ruin: {
    bpm: 72, root: 50, scale: MINOR, lead: 'sine', drums: 0, arp: true, vol: 1,
    bars: [
      [0, '0 - - - - - 4 - 3 - - - - - 1 -'], [5, '0 - - - - - 5 - 4 - - - - - . .'],
      [1, '1 - - - - - 5 - 4 - - - 3 - 1 -'], [0, '0 - - - - - - - . . . . . . . .'],
    ],
  },
  battle: {
    bpm: 152, root: 57, scale: MINOR, lead: 'square', drums: 2, arp: false, vol: 0.62,
    bars: [
      [0, '0 0 . 0 2 . 4 . 7 - 4 . 2 . 4 .'], [0, '0 0 . 0 2 . 4 . 7 - 9 . 7 . 4 .'],
      [5, '5 5 . 5 7 . 9 . 12 - 9 . 7 . 9 .'], [4, '4 4 . 4 6 . 8 . 11 - 8 . 6 - 4 -'],
      [3, '10 - 9 - 7 - 5 - 7 - 5 - 3 - 5 -'], [4, '8 - 6 - 4 - 6 - 8 - 11 - 13 - - -'],
    ],
  },
  boss: {
    bpm: 160, root: 54, scale: MINOR, lead: 'sawtooth', drums: 2, arp: false, vol: 0.56,
    bars: [
      [0, '0 . 0 . 7 - 6 . 4 . 4 . 6 - 2 .'], [5, '0 . 0 . 7 - 9 . 7 . 6 . 4 - 2 .'],
      [3, '3 . 3 . 10 - 9 . 7 . 7 . 9 - 5 .'], [4, '4 - 6 - 8 - 11 - 13 - 11 - 8 - 6 -'],
    ],
  },
  victory: {
    bpm: 132, root: 60, scale: MAJOR, lead: 'square', drums: 1, arp: true, vol: 0.75,
    bars: [
      [0, '0 2 4 7 9 - 7 - 11 - 9 - 7 - - -'], [3, '5 7 9 12 10 - 9 - 7 - 5 - 7 - - -'],
      [4, '4 6 8 11 13 - 11 - 8 - 6 - 8 - - -'], [0, '7 - 4 - 7 - 9 - 7 - - - . . . .'],
    ],
  },
};

class AudioSys {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;
  private current = '';
  private wanted = '';
  private step = 0;
  private nextTime = 0;
  muted = false;
  enabled = true;

  /** Muss nach einer Nutzereingabe aufgerufen werden. */
  unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.enabled = false;
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.34;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.master);
      const len = this.ctx.sampleRate * 0.6;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (this.wanted) this.music(this.wanted);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx) this.master.gain.value = m ? 0 : 0.5;
  }

  private tone(freq: number, t: number, dur: number, wave: Wave, vol: number, dest: GainNode, slideTo?: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(t: number, dur: number, vol: number, dest: GainNode, freq = 4000, type: BiquadFilterType = 'highpass', slideTo?: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  sfx(name: string): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const d = this.sfxGain;
    const T = (f: number, at: number, dur: number, w: Wave = 'square', v = 0.2, slide?: number) => this.tone(f, t + at, dur, w, v, d, slide);
    const N = (at: number, dur: number, v: number, f = 4000, type: BiquadFilterType = 'highpass', slide?: number) => this.noise(t + at, dur, v, d, f, type, slide);
    switch (name) {
      case 'blip': T(880, 0, 0.03, 'square', 0.05); break;
      case 'move': T(660, 0, 0.04, 'square', 0.1); break;
      case 'select': T(880, 0, 0.05, 'square', 0.14); T(1320, 0.05, 0.08, 'square', 0.14); break;
      case 'cancel': T(520, 0, 0.06, 'square', 0.12, 330); break;
      case 'hit': N(0, 0.12, 0.5, 900, 'lowpass'); T(180, 0, 0.12, 'square', 0.25, 60); break;
      case 'crit': N(0, 0.2, 0.6, 1400, 'lowpass'); T(260, 0, 0.2, 'sawtooth', 0.3, 50); T(1200, 0.02, 0.1, 'square', 0.12); break;
      case 'weak': N(0, 0.08, 0.25, 600, 'lowpass'); T(140, 0, 0.08, 'triangle', 0.2, 80); break;
      case 'throw': N(0, 0.25, 0.25, 800, 'bandpass', 3200); break;
      case 'bounce': T(300, 0, 0.07, 'triangle', 0.3, 160); break;
      case 'wobble': T(420, 0, 0.08, 'square', 0.14, 380); T(360, 0.1, 0.08, 'square', 0.14, 330); break;
      case 'catch': [660, 880, 1100, 1320].forEach((f, i) => T(f, i * 0.09, 0.14, 'square', 0.16)); T(1760, 0.36, 0.4, 'triangle', 0.2); break;
      case 'fail': T(500, 0, 0.12, 'sawtooth', 0.16, 200); N(0.05, 0.2, 0.3, 2000, 'highpass'); break;
      case 'heal': [523, 659, 784, 1047].forEach((f, i) => T(f, i * 0.07, 0.18, 'triangle', 0.2)); break;
      case 'levelup': [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, i * 0.08, 0.16, 'square', 0.15)); break;
      case 'evolve': [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => T(f, i * 0.1, 0.25, 'triangle', 0.2)); break;
      case 'fire': N(0, 0.45, 0.45, 500, 'bandpass', 2500); T(120, 0, 0.3, 'sawtooth', 0.08, 60); break;
      case 'water': N(0, 0.4, 0.4, 2600, 'bandpass', 500); T(700, 0, 0.2, 'sine', 0.12, 300); break;
      case 'zap': for (let i = 0; i < 5; i++) T(1400 - i * 180 + Math.random() * 200, i * 0.035, 0.04, 'sawtooth', 0.14); N(0, 0.2, 0.25, 5000); break;
      case 'rock': N(0, 0.35, 0.6, 500, 'lowpass', 120); T(90, 0, 0.3, 'square', 0.25, 40); break;
      case 'wind': N(0, 0.6, 0.35, 600, 'bandpass', 2400); break;
      case 'ice': [2200, 2600, 3100, 2400].forEach((f, i) => T(f, i * 0.04, 0.08, 'triangle', 0.12)); N(0, 0.15, 0.2, 6000); break;
      case 'dark': T(110, 0, 0.5, 'sawtooth', 0.2, 55); T(165, 0, 0.5, 'square', 0.1, 70); break;
      case 'light': [1047, 1319, 1568, 2093].forEach((f, i) => T(f, i * 0.04, 0.3, 'sine', 0.14)); break;
      case 'leaf': N(0, 0.25, 0.3, 3000, 'bandpass', 6000); T(900, 0.02, 0.08, 'triangle', 0.1, 1400); break;
      case 'buff': T(440, 0, 0.1, 'square', 0.12); T(660, 0.1, 0.1, 'square', 0.12); T(880, 0.2, 0.15, 'square', 0.12); break;
      case 'debuff': T(660, 0, 0.1, 'square', 0.12); T(440, 0.1, 0.1, 'square', 0.12); T(294, 0.2, 0.15, 'square', 0.12); break;
      case 'faint': T(600, 0, 0.5, 'square', 0.16, 80); break;
      case 'alert': T(1200, 0, 0.07, 'square', 0.16); T(1600, 0.08, 0.12, 'square', 0.16); break;
      case 'encounter': for (let i = 0; i < 6; i++) T(400 + i * 140, i * 0.06, 0.07, 'sawtooth', 0.14); break;
      case 'coin': T(1319, 0, 0.06, 'square', 0.12); T(1760, 0.06, 0.16, 'square', 0.12); break;
      case 'item': T(784, 0, 0.08, 'square', 0.14); T(988, 0.08, 0.08, 'square', 0.14); T(1175, 0.16, 0.2, 'square', 0.14); break;
      case 'rift': T(80, 0, 1.2, 'sawtooth', 0.2, 320); N(0, 1.2, 0.2, 300, 'bandpass', 3000); break;
      case 'step': N(0, 0.04, 0.05, 1200, 'lowpass'); break;
      case 'save': T(659, 0, 0.1, 'triangle', 0.18); T(988, 0.1, 0.25, 'triangle', 0.18); break;
    }
  }

  music(key: string): void {
    this.wanted = key;
    if (!this.ctx || !this.enabled) return;
    if (key === this.current) return;
    this.current = key;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.12;
    if (this.timer === null) this.timer = window.setInterval(() => this.schedule(), 40);
  }

  private freq(track: Track, degree: number, octave = 0): number {
    const n = track.scale.length;
    const oct = Math.floor(degree / n);
    const idx = ((degree % n) + n) % n;
    const midi = track.root + track.scale[idx] + (oct + octave) * 12;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const track = TRACKS[this.current];
    if (!track) return;
    if (ctx.state !== 'running') {
      this.nextTime = ctx.currentTime + 0.1;
      return;
    }
    if (this.nextTime < ctx.currentTime - 0.3) this.nextTime = ctx.currentTime + 0.05;
    const stepDur = 60 / track.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.18) {
      const barIdx = Math.floor(this.step / 16) % track.bars.length;
      const s = this.step % 16;
      const [chord, mel] = track.bars[barIdx];
      const toks = mel.split(' ');
      const tok = toks[s];
      const t = this.nextTime;
      const g = this.musicGain;
      const v = track.vol;
      if (tok !== undefined && tok !== '.' && tok !== '-') {
        let len = 1;
        while (s + len < 16 && toks[s + len] === '-') len++;
        this.tone(this.freq(track, parseInt(tok, 10), 1), t, stepDur * len * 0.95, track.lead, 0.16 * v, g);
      }
      // Bass
      if (s % 4 === 0 || (track.drums === 2 && s % 2 === 0)) this.tone(this.freq(track, chord, -1), t, stepDur * (track.drums === 2 ? 1.6 : 3.4), 'triangle', 0.3 * v, g);
      // Akkord-Arpeggio
      if (track.arp && s % 2 === 0) {
        const tone = [0, 2, 4, 2, 7, 4, 2, 4][(s / 2) % 8];
        this.tone(this.freq(track, chord + tone, 0), t, stepDur * 1.8, 'triangle', 0.09 * v, g);
      }
      // Schlagzeug
      if (track.drums) {
        if (s % 8 === 0) this.tone(120, t, 0.12, 'sine', 0.5 * v, g, 40);
        if (s % 8 === 4) this.noise(t, 0.09, 0.22 * v, g, 1800, 'bandpass');
        if (track.drums === 2 && s % 2 === 0) this.noise(t, 0.03, 0.08 * v, g, 7000);
        else if (s % 4 === 2) this.noise(t, 0.03, 0.06 * v, g, 7000);
      }
      this.step++;
      this.nextTime += stepDur;
    }
  }
}

export const audio = new AudioSys();
