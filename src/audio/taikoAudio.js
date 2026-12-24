/**
 * Taiko no Tatsujin (太鼓之達人) Web Audio BGM, Arcade SFX & Song Preview Engine
 *
 * - Festival BGM: Cheerful Japanese Matsuri pentatonic melody + soft Taiko groove
 *   (plays ONLY on Portal / Mode Hub / Song Select screens; NEVER during 學指法, 考考我, or 跟著吹 gameplay)
 * - Arcade SFX:
 *     playDon(): Warm Taiko drumhead thump ("ドン!") for primary card/confirm clicks
 *     playKa():  Crisp Taiko rim click ("カッ!") for navigation/hover/secondary clicks
 * - Song Preview:
 *     Plays the actual selected song's melody smoothly on the Taiko Song Select screen!
 */

import { NOTE_BY_ID } from '../data/fingerings.js';

// Cheerful Japanese festival pentatonic melody (C5, D5, E5, G5, A5, C6)
const BGM_MELODY = [
  523.25, 659.25, 783.99, 880.00, 783.99, 659.25, 587.33, 659.25,
  523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 880.00, 783.99,
  659.25, 783.99, 880.00, 783.99, 659.25, 587.33, 523.25, 587.33,
  659.25, 587.33, 523.25, 440.00, 523.25, 0,      523.25, 0,
];

const BGM_BASS = [
  130.81, 0, 196.00, 0, 146.83, 0, 196.00, 0,
  130.81, 0, 196.00, 0, 174.61, 0, 196.00, 0,
  164.81, 0, 196.00, 0, 146.83, 0, 196.00, 0,
  130.81, 0, 196.00, 0, 130.81, 0, 196.00, 0,
];

export class TaikoAudioEngine {
  constructor() {
    this.ctx = null;
    this.bgmMuted = false;
    this.sfxEnabled = true;

    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmRunning = false;

    this.previewTimers = [];
    this.previewRunning = false;
    this.previewSongId = null;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setBgmMuted(muted) {
    this.bgmMuted = Boolean(muted);
    if (this.bgmMuted) {
      this.stopBgm();
      this.stopSongPreview();
    }
  }

  /**
   * Warm Taiko center-drum thump ("ドン!")
   */
  playDon() {
    if (!this.sfxEnabled || this.bgmMuted) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.13);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * Crisp Taiko wooden rim click ("カッ!")
   */
  playKa() {
    if (!this.sfxEnabled || this.bgmMuted) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /**
   * Start looping cheerful Matsuri festival BGM (for Portal & Mode Select Hub)
   */
  startBgm() {
    if (this.bgmMuted) return;
    this.stopSongPreview();
    if (this.bgmRunning) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    this.bgmRunning = true;
    const stepMs = 230; // ~130 BPM eighth-note festival groove

    const tick = () => {
      if (!this.bgmRunning || this.bgmMuted) return;
      const c = this._ensureCtx();
      if (!c || c.state !== 'running') return;

      const idx = this.bgmStep % BGM_MELODY.length;
      const melFreq = BGM_MELODY[idx];
      const bassFreq = BGM_BASS[idx];
      const now = c.currentTime;

      // Soft festival flute/marimba lead
      if (melFreq > 0) {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(melFreq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.065, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      }

      // Soft bass pulse
      if (bassFreq > 0) {
        const bOsc = c.createOscillator();
        const bGain = c.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.07, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        bOsc.connect(bGain);
        bGain.connect(c.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.18);
      }

      // Gentle Taiko Don-Ka rhythm
      if (idx % 4 === 0) {
        this._softTaikoHit(c, now, 130, 0.07);
      } else if (idx % 4 === 2) {
        this._softTaikoHit(c, now, 680, 0.035);
      }

      this.bgmStep += 1;
    };

    tick();
    this.bgmTimer = setInterval(tick, stepMs);
  }

  _softTaikoHit(ctx, now, freq, vol) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = freq < 200 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.08);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  stopBgm() {
    this.bgmRunning = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  /**
   * Play a looping musical preview of the highlighted song on the Taiko Song Select screen!
   */
  startSongPreview(song) {
    this.stopBgm();
    this.stopSongPreview();
    if (this.bgmMuted || !song || !song.notes?.length) return;

    const ctx = this._ensureCtx();
    if (!ctx) return;

    this.previewRunning = true;
    this.previewSongId = song.id;

    const bpm = song.defaultBpm || 78;
    const beatMs = 60000 / bpm;
    // Preview first 16 notes smoothly in a loop
    const slice = song.notes.slice(0, 16);

    const scheduleLoop = () => {
      if (!this.previewRunning || this.bgmMuted) return;
      let offsetMs = 0;

      slice.forEach((ev) => {
        const noteObj = NOTE_BY_ID[ev.note];
        const durMs = ev.beats * beatMs;
        const t = setTimeout(() => {
          if (!this.previewRunning || this.bgmMuted || !noteObj) return;
          this._playPreviewRecorderTone(noteObj.freq, durMs * 0.88);
        }, offsetMs);
        this.previewTimers.push(t);
        offsetMs += durMs;
      });

      const loopTimer = setTimeout(() => {
        if (this.previewRunning && !this.bgmMuted) {
          this.previewTimers = [];
          scheduleLoop();
        }
      }, offsetMs + 650);
      this.previewTimers.push(loopTimer);
    };

    scheduleLoop();
  }

  _playPreviewRecorderTone(freq, durMs) {
    const ctx = this._ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const durSec = Math.max(0.12, durMs / 1000);

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.08, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.035);
    gain.gain.setValueAtTime(0.11, now + Math.max(0.05, durSec - 0.05));
    gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + durSec + 0.02);
    overtone.stop(now + durSec + 0.02);
  }

  stopSongPreview() {
    this.previewRunning = false;
    this.previewSongId = null;
    this.previewTimers.forEach((id) => clearTimeout(id));
    this.previewTimers = [];
  }
}
