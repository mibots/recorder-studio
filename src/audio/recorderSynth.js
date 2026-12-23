/**
 * Web Audio API Soprano Recorder Synthesizer & Classroom Count-In ("點笛" + "吸氣")
 *
 * Produces a warm, woody baroque/school soprano recorder tone:
 *   - Pure fundamental sine + gentle 2nd/3rd harmonics
 *   - Filtered pink/white breath chiff on attack
 *   - Subtle natural vibrato
 *   - Supports legato (slur) pitch gliding without re-tonguing!
 */

export class RecorderSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.activeVoice = null;
    this.masterGain = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Start or glide to a continuous recorder note (for holding "吹氣" or Play-Along).
   * If `legato` is true and a voice is already sounding, smoothly change pitch without chiff!
   */
  startNote(freq, { legato = false, volume = 0.42 } = {}) {
    if (this.muted || !freq) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    if (legato && this.activeVoice) {
      const v = this.activeVoice;
      v.osc1.frequency.setTargetAtTime(freq, now, 0.018);
      v.osc2.frequency.setTargetAtTime(freq * 2, now, 0.018);
      v.osc3.frequency.setTargetAtTime(freq * 3, now, 0.018);
      v.breathFilter.frequency.setTargetAtTime(Math.min(freq * 2.2, 4200), now, 0.02);
      return;
    }

    this.stopNote(true);

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(volume, now + 0.035);
    voiceGain.connect(this.masterGain);

    // Warm lowpass to tame harshness
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 3.6, 5200), now);
    filter.Q.value = 1.2;
    filter.connect(voiceGain);

    // Fundamental + 2nd + 3rd harmonics (typical recorder spectrum)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    const g1 = ctx.createGain();
    g1.gain.value = 0.82;
    osc1.connect(g1).connect(filter);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g2 = ctx.createGain();
    g2.gain.value = 0.14;
    osc2.connect(g2).connect(filter);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    const g3 = ctx.createGain();
    g3.gain.value = 0.055;
    osc3.connect(g3).connect(filter);

    // Subtle vibrato
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.1;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = freq * 0.004;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    // Breath air noise & soft "du" chiff
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const breathFilter = ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.setValueAtTime(Math.min(freq * 2.1, 4000), now);
    breathFilter.Q.value = 4.0;

    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(0.11, now);
    breathGain.gain.exponentialRampToValueAtTime(0.025, now + 0.08);
    noise.connect(breathFilter).connect(breathGain).connect(voiceGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    lfo.start(now);
    noise.start(now);

    this.activeVoice = { osc1, osc2, osc3, lfo, noise, voiceGain, breathFilter };
  }

  stopNote(immediate = false) {
    if (!this.activeVoice || !this.ctx) return;
    const v = this.activeVoice;
    this.activeVoice = null;
    const now = this.ctx.currentTime;
    const release = immediate ? 0.02 : 0.065;
    try {
      v.voiceGain.gain.cancelScheduledValues(now);
      v.voiceGain.gain.setValueAtTime(Math.max(v.voiceGain.gain.value, 0.0001), now);
      v.voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + release);
      const stopAt = now + release + 0.02;
      v.osc1.stop(stopAt);
      v.osc2.stop(stopAt);
      v.osc3.stop(stopAt);
      v.lfo.stop(stopAt);
      v.noise.stop(stopAt);
    } catch {
      // Ignore already stopped oscillators
    }
  }

  /**
   * Short preview note (e.g. clicking a note in Learn mode)
   */
  playPreview(freq, durationSec = 0.55) {
    if (this.muted || !freq) return;
    this.startNote(freq, { legato: false, volume: 0.36 });
    clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => {
      this.stopNote(false);
    }, durationSec * 1000);
  }

  /**
   * Classroom wooden tap sound for "點笛" count-in
   */
  playTap(accent = false) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1040 : 780, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 520 : 410, now + 0.045);
    gain.gain.setValueAtTime(accent ? 0.32 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /**
   * Gentle soft inhale whoosh cue for "吸氣" beat
   */
  playBreathCue() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.32), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.linearRampToValueAtTime(2200, now + 0.28);
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(now);
  }
}
