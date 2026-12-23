import { RECORDER_NOTES } from '../data/fingerings.js';

/**
 * Real-Time Microphone Pitch & Rhythm Analyzer (YIN Autocorrelation)
 *
 * Tuned for Soprano Recorder (C5 523 Hz – A6 1760 Hz, plus octave-tolerant fallback
 * if a student sings or tests with another instrument an octave lower).
 *
 * Outputs:
 *   - freq: detected fundamental Hz (or null if silent)
 *   - rms: input loudness (0..1)
 *   - nearestNote: closest RECORDER_NOTES entry
 *   - centsOffset: signed cents (-50..+50) relative to target or nearest note
 *   - onsetTimeMs: timestamp when a new note attack is detected (for 入拍 ±ms timing)
 */

export class PitchAnalyzer {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.stream = null;
    this.buffer = null;
    this.running = false;
    this.prevRms = 0;
    this.lastOnsetMs = 0;
    this.smoothFreq = null;
  }

  async start() {
    if (this.running) return true;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    const source = this.ctx.createMediaStreamSource(stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0;
    source.connect(this.analyser);

    this.stream = stream;
    this.buffer = new Float32Array(this.analyser.fftSize);
    this.running = true;
    this.smoothFreq = null;
    return true;
  }

  stop() {
    this.running = false;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.smoothFreq = null;
  }

  /**
   * Sample current microphone frame.
   * Returns { active, rms, freq, note, centsFromNearest, isOnset, timestampMs }
   */
  sample(targetNote = null) {
    if (!this.running || !this.analyser || !this.buffer) {
      return { active: false, rms: 0, freq: null, note: null, cents: 0, isOnset: false };
    }

    this.analyser.getFloatTimeDomainData(this.buffer);
    const rms = computeRms(this.buffer);
    const nowMs = performance.now();

    // Noise gate
    const gate = 0.015;
    const isOnset = rms > gate * 1.4 && (rms - this.prevRms > 0.012 || this.prevRms < gate) && (nowMs - this.lastOnsetMs > 120);
    if (isOnset) this.lastOnsetMs = nowMs;
    this.prevRms = rms;

    if (rms < gate) {
      this.smoothFreq = null;
      return { active: false, rms, freq: null, note: null, cents: 0, isOnset: false };
    }

    const rawFreq = detectPitchYIN(this.buffer, this.ctx.sampleRate, 240, 2100);
    if (!rawFreq) {
      return { active: true, rms, freq: null, note: null, cents: 0, isOnset };
    }

    // Light exponential smoothing for stable visual needle
    if (this.smoothFreq && Math.abs(centsBetween(rawFreq, this.smoothFreq)) < 80) {
      this.smoothFreq = this.smoothFreq * 0.65 + rawFreq * 0.35;
    } else {
      this.smoothFreq = rawFreq;
    }

    const freq = this.smoothFreq;
    const nearest = findNearestRecorderNote(freq);

    let targetCents = nearest.cents;
    let status = 'ok';
    if (targetNote) {
      // Compare against target note (also tolerate singing an octave below if freq < 490 Hz)
      const adjustedFreq = freq < 490 ? freq * 2 : freq;
      targetCents = centsBetween(adjustedFreq, targetNote.freq);
      if (Math.abs(targetCents) <= 28) status = 'ok';
      else if (Math.abs(targetCents) <= 75) status = targetCents > 0 ? 'sharp' : 'flat';
      else status = 'wrong';
    }

    return {
      active: true,
      rms,
      freq,
      note: nearest.note,
      cents: Math.round(targetCents),
      status,
      isOnset,
      timestampMs: nowMs,
    };
  }
}

export function centsBetween(freqA, freqB) {
  return 1200 * Math.log2(freqA / freqB);
}

export function findNearestRecorderNote(freq) {
  // If user hums/sings an octave lower, fold up into soprano recorder range
  const f = freq < 490 ? freq * 2 : freq;
  let best = RECORDER_NOTES[0];
  let bestAbs = Infinity;
  let bestSigned = 0;

  for (const n of RECORDER_NOTES) {
    const c = centsBetween(f, n.freq);
    if (Math.abs(c) < bestAbs) {
      bestAbs = Math.abs(c);
      bestSigned = c;
      best = n;
    }
  }
  return { note: best, cents: bestSigned };
}

function computeRms(buf) {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / buf.length);
}

/**
 * YIN fundamental frequency estimator (De Cheveigné & Kawahara, 2002)
 * Crisp, accurate for woodwind / recorder pure tones with minimal octave errors.
 */
function detectPitchYIN(buf, sampleRate, minFreq = 240, maxFreq = 2100) {
  const halfLen = Math.floor(buf.length / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxTau = Math.min(halfLen - 1, Math.floor(sampleRate / minFreq));
  if (maxTau <= minTau) return null;

  const diff = new Float32Array(maxTau + 1);
  for (let tau = minTau; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < halfLen; i++) {
      const d = buf[i] - buf[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  // Cumulative mean normalized difference (CMND)
  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Find first local minimum below threshold
  const threshold = 0.14;
  let tauEstimate = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  if (tauEstimate === -1) return null;

  // Parabolic interpolation for sub-sample frequency precision
  let betterTau = tauEstimate;
  if (tauEstimate > minTau && tauEstimate < maxTau) {
    const s0 = cmnd[tauEstimate - 1];
    const s1 = cmnd[tauEstimate];
    const s2 = cmnd[tauEstimate + 1];
    const denom = 2 * s1 - s2 - s0;
    if (Math.abs(denom) > 1e-6) {
      betterTau = tauEstimate + (s2 - s0) / (2 * denom);
    }
  }

  const freq = sampleRate / betterTau;
  return freq >= minFreq && freq <= maxFreq ? freq : null;
}
