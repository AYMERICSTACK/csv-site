// Original synthesized effects, no external audio or dependencies.
export class ProjectionSound {
  private context: AudioContext;
  private output: GainNode;
  constructor() {
    this.context = new AudioContext();
    this.output = this.context.createGain();
    this.output.gain.value = 0.32;
    this.output.connect(this.context.destination);
  }
  async enable() { await this.context.resume(); this.output.gain.value = 0.32; }
  mute() { this.output.gain.value = 0; }
  close() { void this.context.close().catch(() => {}); }
  private noise(at: number, duration: number, volume: number, frequency: number) {
    const c = this.context;
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * duration), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = c.createBufferSource(); source.buffer = buffer;
    const filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = frequency;
    const gain = c.createGain(); gain.gain.setValueAtTime(volume, at); gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    source.connect(filter).connect(gain).connect(this.output); source.start(at); source.stop(at + duration);
  }
  private tone(at: number, hz: number, duration: number, volume = 0.18) {
    const c = this.context; const osc = c.createOscillator(); const gain = c.createGain();
    osc.type = 'triangle'; osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.001, at); gain.gain.linearRampToValueAtTime(volume, at + 0.015); gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    osc.connect(gain).connect(this.output); osc.start(at); osc.stop(at + duration);
  }
  drum() { this.noise(this.context.currentTime, 0.085, 0.55, 1800); }
  reveal() { const t = this.context.currentTime; [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => this.tone(t + i * 0.13, hz, 0.48)); }
  confirmed() { const t = this.context.currentTime; for (let i = 0; i < 30; i++) this.noise(t + i * 0.055, 0.09, 0.22, 1300 + (i % 5) * 400); }
  absent() { const t = this.context.currentTime; this.tone(t, 440, 0.18); this.tone(t + 0.19, 330, 0.28); }
}
