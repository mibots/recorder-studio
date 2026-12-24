import { NOTE_BY_ID, formatNoteLabel } from '../data/fingerings.js';

/**
 * Taiko no Tatsujin (太鼓達人) Style Real-Time Rhythm Game Highway
 *
 * Smooth 60fps HTML5 Canvas lane where recorder notes scroll right -> left
 * toward a glowing Hit Target Ring on the left:
 *  - Color-coded by register:
 *      Low (D, E):            Warm Coral (#ef4444)
 *      Mid/Core (G..D'):      Festival Amber/Gold (#f59e0b)
 *      High Half-Hole (E'+):  Electric Sky Blue (#0ea5e9) with "半孔" badge
 *  - Long notes (>= 2 beats, e.g. 5-beat ties) drawn as Taiko hold bars
 *  - Slurred notes connected by a bright pink ribbon
 *  - Real-time Score, Combo, Hit Judgment Popups ("良!", "可!", "↑ 偏高", "↓ 偏低", "×")
 *    and celebratory particle bursts!
 */

const HIT_X = 118;
const PX_PER_BEAT = 112;

function getNotePalette(noteId) {
  if (['C4', 'D4', 'E4'].includes(noteId)) {
    return { fill: '#ef4444', rim: '#fecaca', dark: '#991b1b', tag: '低音' };
  }
  if (['E5', 'F5', 'G5', 'A5'].includes(noteId)) {
    return { fill: '#0ea5e9', rim: '#bae6fd', dark: '#075985', tag: '半孔' };
  }
  return { fill: '#f59e0b', rim: '#fef08a', dark: '#92400e', tag: '' };
}

export class TaikoGameLane {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.song = null;
    this.events = []; // { index, noteId, noteObj, startBeat, beats, endBeat, slurStart, slurEnd, breathAfter, palette, judged }
    this.labelMode = 'pitch';
    this.mode = 'demo'; // 'demo' | 'grade'

    this.playing = false;
    this.startTimeMs = 0;
    this.countInBeats = 0;
    this.bpm = 76;
    this.speed = 1.0;

    // Live game stats
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.counts = { perfect: 0, good: 0, off: 0, miss: 0 };

    // Visual effects
    this.hitPulse = 0;
    this.popups = []; // { text, color, y, alpha, scale }
    this.particles = []; // { x, y, vx, vy, color, life, r }

    this._raf = null;
    this._startLoop();
  }

  loadSong(song, labelMode = 'pitch') {
    this.song = song;
    this.labelMode = labelMode;
    this.bpm = song.defaultBpm || 76;
    this.events = [];

    let beatCursor = 0;
    song.notes.forEach((ev, idx) => {
      const noteObj = NOTE_BY_ID[ev.note];
      this.events.push({
        index: idx,
        noteId: ev.note,
        noteObj,
        startBeat: beatCursor,
        beats: ev.beats,
        endBeat: beatCursor + ev.beats,
        slurStart: Boolean(ev.slurStart),
        slurEnd: Boolean(ev.slurEnd),
        breathAfter: Boolean(ev.breathAfter),
        palette: getNotePalette(ev.note),
        judged: null,
      });
      beatCursor += ev.beats;
    });

    this.resetStats();
  }

  setLabelMode(labelMode) {
    this.labelMode = labelMode;
  }

  resetStats() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.counts = { perfect: 0, good: 0, off: 0, miss: 0 };
    this.events.forEach((e) => { e.judged = null; });
    this.popups = [];
    this.particles = [];
  }

  start({ mode = 'demo', speed = 1.0, countInBeats = 0 } = {}) {
    this.mode = mode;
    this.speed = speed;
    this.countInBeats = countInBeats;
    this.resetStats();
    this.startTimeMs = performance.now();
    this.playing = true;
  }

  stop() {
    this.playing = false;
  }

  /**
   * Trigger a live Taiko judgment popup & particle burst for a note index.
   */
  recordJudgment(noteIndex, status, cents = 0, rhythmMs = 0) {
    const ev = this.events[noteIndex];
    if (!ev || ev.judged) return;

    let label = '良 PERFECT!';
    let color = '#fbbf24';
    let points = 300;

    if (status === 'demo') {
      ev.judged = 'demo';
      this.hitPulse = 1.0;
      this._spawnParticles(ev.palette.fill, 8);
      return;
    }

    if (status === 'ok' && Math.abs(cents) <= 18 && Math.abs(rhythmMs) <= 130) {
      label = '良 PERFECT!';
      color = '#fbbf24';
      points = 300;
      this.counts.perfect += 1;
      this.combo += 1;
      this._spawnParticles('#fbbf24', 14);
    } else if (status === 'ok') {
      label = '可 GOOD!';
      color = '#34d399';
      points = 180;
      this.counts.good += 1;
      this.combo += 1;
      this._spawnParticles('#34d399', 10);
    } else if (status === 'sharp') {
      label = `↑ 偏高 (+${cents})`;
      color = '#fb923c';
      points = 80;
      this.counts.off += 1;
      this.combo = 0;
    } else if (status === 'flat') {
      label = `↓ 偏低 (${cents})`;
      color = '#38bdf8';
      points = 80;
      this.counts.off += 1;
      this.combo = 0;
    } else {
      label = '× 漏音 / 錯音';
      color = '#fb7185';
      points = 0;
      this.counts.miss += 1;
      this.combo = 0;
    }

    ev.judged = status;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += points + this.combo * 15;
    this.hitPulse = 1.0;

    this.popups.push({
      text: label,
      color,
      y: 44,
      alpha: 1.0,
      scale: 1.25,
    });
  }

  getRank() {
    const total = this.counts.perfect + this.counts.good + this.counts.off + this.counts.miss;
    if (!total) return 'B';
    const pct = (this.counts.perfect + this.counts.good * 0.75) / total;
    if (pct >= 0.88) return 'S';
    if (pct >= 0.72) return 'A';
    if (pct >= 0.5) return 'B';
    return 'C';
  }

  _spawnParticles(color, count) {
    const cy = 96;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 2.0 + Math.random() * 3.8;
      this.particles.push({
        x: HIT_X,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life: 1.0,
        r: 2.5 + Math.random() * 3,
      });
    }
  }

  _getCurrentSongBeat() {
    if (!this.playing) return -0.5;
    const elapsedMs = performance.now() - this.startTimeMs;
    const beatMs = (60000 / this.bpm) / this.speed;
    return elapsedMs / beatMs - this.countInBeats;
  }

  _startLoop() {
    const render = () => {
      this._raf = requestAnimationFrame(render);
      this._draw();
    };
    render();
  }

  _draw() {
    const canvas = this.canvas;
    const parent = canvas.parentElement;
    if (!parent || parent.classList.contains('hidden')) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(320, Math.floor(parent.clientWidth || 760));
    const H = 176;

    if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Taiko Festival Dark-Wood Track Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#1e293b');
    bgGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Top HUD strip (Mode badge, Score, Combo)
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 0, W, 34);

    // Mode pill
    const isGrade = this.mode === 'grade';
    ctx.fillStyle = isGrade ? '#10b981' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(12, 7, 108, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isGrade ? '🎤 自己吹奏評分' : '🎧 示範吹奏模式', 66, 17);

    // Song title
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(this.song ? `${this.song.title}` : '', 130, 17);

    // Score & Combo on right
    if (isGrade) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.fillText(`SCORE ${String(this.score).padStart(6, '0')}`, W - 14, 17);

      if (this.combo > 0) {
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`${this.combo} COMBO!`, W - 165, 17);
      }
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11.5px "Noto Sans TC", sans-serif';
      ctx.fillText('音符到達左邊發光圈時吹奏！', W - 14, 17);
    }

    // 2. Main Taiko Highway Track
    const laneTop = 44;
    const laneH = 104;
    const laneMidY = laneTop + laneH / 2;

    ctx.fillStyle = '#182436';
    ctx.fillRect(0, laneTop, W, laneH);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, laneTop);
    ctx.lineTo(W, laneTop);
    ctx.moveTo(0, laneTop + laneH);
    ctx.lineTo(W, laneTop + laneH);
    ctx.stroke();

    // Subtle center guide rail
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(HIT_X, laneMidY);
    ctx.lineTo(W, laneMidY);
    ctx.stroke();
    ctx.setLineDash([]);

    const curBeat = this._getCurrentSongBeat();

    // 3. Beat / Measure Vertical Grid Lines scrolling right -> left
    const beatsPerBar = this.song?.timeSig?.[0] || 4;
    const startGridBeat = Math.floor(curBeat - 1);
    const endGridBeat = Math.ceil(curBeat + (W - HIT_X) / PX_PER_BEAT + 2);
    for (let b = startGridBeat; b <= endGridBeat; b++) {
      if (b < 0) continue;
      const x = HIT_X + (b - curBeat) * PX_PER_BEAT;
      if (x < 0 || x > W) continue;
      const isBar = b % beatsPerBar === 0;
      ctx.strokeStyle = isBar ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)';
      ctx.lineWidth = isBar ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(x, laneTop);
      ctx.lineTo(x, laneTop + laneH);
      ctx.stroke();
    }

    // 4. Hit Target Circle (判定圈) on the left
    this.hitPulse = Math.max(0, this.hitPulse - 0.06);
    const ringR = 29 + this.hitPulse * 5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(HIT_X, laneMidY, ringR + 5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(251, 191, 36, ${0.12 + this.hitPulse * 0.28})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(HIT_X, laneMidY, ringR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = this.hitPulse > 0.2 ? '#fbbf24' : '#e2e8f0';
    ctx.stroke();
    ctx.restore();

    // 5. Render Scrolling Taiko Notes (back-to-front so earlier notes sit cleanly on top)
    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i];
      const xStart = HIT_X + (ev.startBeat - curBeat) * PX_PER_BEAT;
      const xEnd = HIT_X + (ev.endBeat - curBeat) * PX_PER_BEAT;

      if (xEnd < -60 || xStart > W + 80) continue;

      const { fill, rim, dark, tag } = ev.palette;
      const isLong = ev.beats >= 1.5;

      // Slur ribbon connecting to next note
      if (ev.slurStart && this.events[i + 1]) {
        const nextX = HIT_X + (this.events[i + 1].startBeat - curBeat) * PX_PER_BEAT;
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(xStart, laneMidY - 26);
        ctx.quadraticCurveTo((xStart + nextX) / 2, laneMidY - 40, nextX, laneMidY - 26);
        ctx.stroke();
      }

      // Long-note Taiko hold bar (e.g., 2-beat half note or 5-beat long note!)
      if (isLong) {
        const barLen = Math.max(24, xEnd - xStart - 16);
        ctx.fillStyle = fill;
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.roundRect(xStart, laneMidY - 19, barLen, 38, 19);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = rim;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Beat count label inside long bar (e.g. "吹足 5 拍")
        if (ev.beats >= 3) {
          ctx.fillStyle = '#fef3c7';
          ctx.font = 'bold 11.5px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`長音 ${ev.beats} 拍`, xStart + barLen * 0.55, laneMidY + 1);
        }
      }

      // Main Taiko Note Orb
      const r = ev.beats <= 0.5 ? 20 : 24;
      ctx.beginPath();
      ctx.arc(xStart, laneMidY, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = rim;
      ctx.stroke();

      // Inner crisp note label (D, E, G, A, B, C', D', E')
      const lbl = formatNoteLabel(ev.noteObj, this.labelMode);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${lbl.length > 3 ? 11 : 15}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = dark;
      ctx.shadowBlur = 3;
      ctx.fillText(lbl, xStart, laneMidY + 1);
      ctx.shadowBlur = 0;

      // Special badge above orb for half-hole high notes (E' 半孔)
      if (tag === '半孔') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(xStart - 16, laneMidY - r - 16, 32, 14, 7);
        ctx.fill();
        ctx.fillStyle = '#082f49';
        ctx.font = 'bold 9.5px "Noto Sans TC", sans-serif';
        ctx.fillText('半孔', xStart, laneMidY - r - 9);
      }

      // Breath mark V after phrase
      if (ev.breathAfter) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText('V 吸氣', xEnd - 12, laneTop + 14);
      }
    }

    // 6. Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.04;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 7. Judgment Popups ("良 PERFECT!", "可 GOOD!", etc.)
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 0.65;
      pop.alpha -= 0.024;
      pop.scale = Math.max(1.0, pop.scale - 0.03);
      if (pop.alpha <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = pop.alpha;
      ctx.translate(HIT_X, pop.y);
      ctx.scale(pop.scale, pop.scale);
      ctx.font = '800 16px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }

    // Bottom legend strip
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🔴 低音 (D/E)   🟡 中音 (G–D\')   🔵 高音半孔 (E\')   💗 圓滑線', 12, H - 12);

    ctx.restore();
  }
}
