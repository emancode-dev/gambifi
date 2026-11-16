// Chiptune sound effects and music synthesized with the Web Audio API (no audio files).
// Adapted from Pixel Quest by StarKnightt (MIT License, see THIRD_PARTY_NOTICES.md).
// Changes: quieter mix (no sudden loud sounds), gentler music, sounds for this game, and an
// on/off switch driven by the player's Settings (off by default).

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private enabled = false;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private musicOn = false;

  /** Turn all sound on or off (from Settings). */
  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) this.stopMusic();
    if (this.master) this.master.gain.value = on ? 0.32 : 0;
  }

  /** Browsers only allow audio after a user gesture; call this from input handlers. */
  private ensure() {
    if (!this.enabled || typeof window === "undefined") return false;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return false;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.1;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return true;
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
    if (!this.ensure() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  gem() {
    [740, 988, 1319].forEach((f, i) => this.blip(f, i === 2 ? 0.14 : 0.05, "square", 0.18, undefined, i * 0.05));
  }
  coin() {
    this.blip(988, 0.06, "square", 0.18);
    this.blip(1319, 0.12, "square", 0.18, undefined, 0.06);
  }
  swing() {
    this.blip(600, 0.08, "triangle", 0.16, 260);
  }
  shoot() {
    this.blip(900, 0.1, "square", 0.12, 1400);
  }
  hit() {
    this.blip(260, 0.1, "square", 0.18, 120);
  }
  hurt() {
    this.blip(330, 0.25, "sawtooth", 0.14, 140);
  }
  clue() {
    [523, 659, 784, 1047].forEach((f, i) => this.blip(f, 0.09, "square", 0.16, undefined, i * 0.06));
  }
  fixed() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.blip(f, 0.1, "square", 0.18, undefined, i * 0.055));
    this.blip(1568, 0.22, "triangle", 0.16, 2093, 0.3);
  }
  ring() {
    for (let i = 0; i < 6; i++) this.blip(i % 2 ? 1175 : 1397, 0.07, "square", 0.12, undefined, i * 0.08);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.blip(f, 0.2, "square", 0.18, undefined, i * 0.13));
  }
  faint() {
    [392, 330, 262, 196].forEach((f, i) => this.blip(f, 0.25, "triangle", 0.16, f * 0.9, i * 0.16));
  }

  // --- gentle looping background tune ---
  private melody = [523, 0, 659, 0, 784, 0, 659, 587, 523, 0, 0, 0, 587, 0, 659, 0, 698, 0, 659, 0, 587, 0, 523, 0, 494, 0, 523, 0, 0, 0, 0, 0];
  private bass = [131, 131, 165, 165, 175, 175, 147, 147, 131, 131, 165, 165, 196, 196, 131, 131];

  startMusic() {
    if (this.musicOn || !this.ensure() || !this.ctx) return;
    this.musicOn = true;
    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    const tick = () => {
      if (!this.ctx || !this.musicGain || !this.musicOn) return;
      const stepDur = 0.22;
      while (this.nextNoteTime < this.ctx.currentTime + 0.3) {
        const m = this.melody[this.step % this.melody.length];
        if (m > 0) this.note(m, this.nextNoteTime, stepDur * 0.9, "triangle", 0.45);
        if (this.step % 2 === 0) this.note(this.bass[(this.step / 2) % this.bass.length], this.nextNoteTime, stepDur * 1.8, "triangle", 0.5);
        this.nextNoteTime += stepDur;
        this.step++;
      }
      this.musicTimer = window.setTimeout(tick, 80);
    };
    tick();
  }

  private note(freq: number, when: number, dur: number, type: OscillatorType, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer !== null) window.clearTimeout(this.musicTimer);
    this.musicTimer = null;
  }
}

export const sfx = new AudioEngine();
