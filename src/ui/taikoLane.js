import { NOTE_BY_ID, formatNoteLabel } from '../data/fingerings.js';

/**
 * Authentic Taiko no Tatsujin (太鼓之達人) Real-Time Rhythm Game Highway
 *
 * Smooth 60fps HTML5 Canvas lane modeled directly after the Taiko arcade stage:
 *  - Top Arcade HUD with segmented Soul Gauge (魂量表), Score, and Combo counter
 *  - Left-side decorative Taiko Drumhead (太鼓鼓面) that pulses on every note hit
 *  - Bold ink-outlined Don/Ka-inspired recorder orbs color-coded by register:
 *      Low (D, E):            Taiko Don Vermilion (#ef4444)
 *      Mid/Core (G..D'):      Festival Gold/Orange (#f59e0b)
 *      High Half-Hole (E'+):  Taiko Ka Sky Cyan (#12a5d9) with "半孔" badge
 *  - Long notes (>= 1.5 beats, e.g. 5-beat ties) drawn as Taiko Yellow Roll/Hold Bars
 *  - Slurred notes connected by a bright festival ribbon
 *  - Classic Taiko judgments ("良！", "可！", "↑ 偏高", "↓ 偏低", "不可 ×") + confetti bursts
 */

const HIT_X = 132;
const PX_PER_BEAT = 114;

function getNotePalette(noteId) {
  if (['C4', 'D4', 'E4'].includes(noteId)) {
    return { fill: '#f04438', rim: '#ffffff', dark: '#991b1b', tag: '低音' };
  }
  if (['E5', 'F5', 'F#5', 'G5', 'A5'].includes(noteId)) {
    return { fill: '#12a5d9', rim: '#ffffff', dark: '#075985', tag: '半孔' };
  }
  return { fill: '#f59e0b', rim: '#ffffff', dark: '#92400e', tag: '' };
}

export class TaikoGameLane {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.song = null;
    this.events = [];
    this.playableCount = 1;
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
    this.soul = 0; // 0..100 Taiko Soul Gauge
    this.counts = { perfect: 0, good: 0, off: 0, miss: 0 };

    // Visual effects
    this.hitPulse = 0;
    this.lastHitColor = '#ffcc29';
    this.popups = [];
    this.particles = [];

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
      const isRest = ev.note === 'REST';
      const noteObj = isRest ? null : NOTE_BY_ID[ev.note];
      this.events.push({
        index: idx,
        isRest,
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

    this.playableCount = Math.max(1, this.events.filter((e) => !e.isRest).length);
    this.resetStats();
  }

  setLabelMode(labelMode) {
    this.labelMode = labelMode;
  }

  resetStats() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.soul = 0;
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

  recordJudgment(noteIndex, status, cents = 0, rhythmMs = 0) {
    const ev = this.events[noteIndex];
    if (!ev || ev.isRest || ev.judged) return;

    const totalNotes = Math.max(1, this.playableCount);
    const soulStep = 100 / totalNotes;

    let label = '良！';
    let color = '#ffcc29';
    let points = 300;

    if (status === 'demo') {
      ev.judged = 'demo';
      this.hitPulse = 1.0;
      this.lastHitColor = ev.palette.fill;
      this.soul = Math.min(100, this.soul + soulStep);
      this._spawnParticles(ev.palette.fill, 10);
      return;
    }

    if (status === 'ok' && Math.abs(cents) <= 18 && Math.abs(rhythmMs) <= 130) {
      label = '良！';
      color = '#ffcc29';
      points = 300;
      this.counts.perfect += 1;
      this.combo += 1;
      this.soul = Math.min(100, this.soul + soulStep * 1.15);
      this.lastHitColor = '#ffcc29';
      this._spawnParticles('#ffcc29', 16);
    } else if (status === 'ok') {
      label = '可！';
      color = '#38bdf8';
      points = 180;
      this.counts.good += 1;
      this.combo += 1;
      this.soul = Math.min(100, this.soul + soulStep * 0.8);
      this.lastHitColor = '#38bdf8';
      this._spawnParticles('#38bdf8', 11);
    } else if (status === 'sharp') {
      label = `↑ 偏高 (+${cents})`;
      color = '#fb923c';
      points = 80;
      this.counts.off += 1;
      this.combo = 0;
      this.soul = Math.max(0, this.soul - soulStep * 0.35);
      this.lastHitColor = '#fb923c';
    } else if (status === 'flat') {
      label = `↓ 偏低 (${cents})`;
      color = '#60a5fa';
      points = 80;
      this.counts.off += 1;
      this.combo = 0;
      this.soul = Math.max(0, this.soul - soulStep * 0.35);
      this.lastHitColor = '#60a5fa';
    } else {
      label = '不可 ×';
      color = '#fb7185';
      points = 0;
      this.counts.miss += 1;
      this.combo = 0;
      this.soul = Math.max(0, this.soul - soulStep * 0.6);
      this.lastHitColor = '#fb7185';
    }

    ev.judged = status;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += points + this.combo * 15;
    this.hitPulse = 1.0;

    this.popups.push({
      text: label,
      color,
      y: 52,
      alpha: 1.0,
      scale: 1.35,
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
    const cy = 100;
    const palette = [color, '#ffcc29', '#ffffff', '#ff5442'];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 2.2 + Math.random() * 4.2;
      this.particles.push({
        x: HIT_X,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: palette[i % palette.length],
        life: 1.0,
        r: 2.5 + Math.random() * 3.5,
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

  _drawSoulGauge(ctx, x, y, width) {
    const segments = 20;
    const clearThreshold = 15; // 75% clear line like Taiko!
    const filled = Math.round((this.soul / 100) * segments);
    const segW = (width - 34) / segments;

    // Outer wooden/ink bar
    ctx.fillStyle = '#231815';
    ctx.beginPath();
    ctx.roundRect(x - 3, y - 3, width - 26, 20, 6);
    ctx.fill();

    for (let i = 0; i < segments; i++) {
      const sx = x + i * segW;
      const isClearZone = i >= clearThreshold;
      const isOn = i < filled;
      if (isOn) {
        ctx.fillStyle = isClearZone ? '#ff4b3a' : (i >= 10 ? '#ffcc29' : '#38bdf8');
      } else {
        ctx.fillStyle = isClearZone ? '#572621' : '#3d2c24';
      }
      ctx.fillRect(sx + 1, y, Math.max(2, segW - 2.5), 14);
    }

    // Glowing "魂" medallion at right end
    const cx = x + width - 14;
    const cy = y + 7;
    const soulFull = this.soul >= 75;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fillStyle = soulFull ? '#ff4b3a' : '#4a2511';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = soulFull ? '#ffcc29' : '#231815';
    ctx.stroke();

    ctx.fillStyle = soulFull ? '#fff8dc' : '#a88f7b';
    ctx.font = '900 12px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('魂', cx, cy + 1);
  }

  _drawMiniTaikoDrum(ctx, cx, cy) {
    const scale = 1 + this.hitPulse * 0.1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Outer wooden rim (Ka cyan flash on hit)
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fillStyle = this.hitPulse > 0.25 ? this.lastHitColor : '#d97706';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#231815';
    ctx.stroke();

    // Cream drumhead
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6d6';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#231815';
    ctx.stroke();

    // Cute Don face inside drumhead
    ctx.fillStyle = '#231815';
    ctx.beginPath();
    ctx.arc(-7, -3, 2.6, 0, Math.PI * 2);
    ctx.arc(7, -3, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = '#ff9e9e';
    ctx.beginPath();
    ctx.arc(-12, 2, 3, 0, Math.PI * 2);
    ctx.arc(12, 2, 3, 0, Math.PI * 2);
    ctx.fill();

    // Happy smile (opens wider on hit!)
    ctx.strokeStyle = '#e5392e';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (this.hitPulse > 0.25) {
      ctx.arc(0, 4, 6, 0, Math.PI, false);
    } else {
      ctx.moveTo(-5, 5);
      ctx.quadraticCurveTo(0, 10, 5, 5);
    }
    ctx.stroke();

    ctx.restore();
  }

  _draw() {
    const canvas = this.canvas;
    const parent = canvas.parentElement;
    if (!parent || parent.classList.contains('hidden')) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(280, Math.floor(parent.clientWidth || 760));
    const H = Math.max(134, Math.floor(parent.clientHeight || 176));
    const compactH = H < 162;

    if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Warm Wooden Cabinet Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#5a2e16');
    bgGrad.addColorStop(0.24, '#3b1d0d');
    bgGrad.addColorStop(1, '#23130b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Top HUD strip (Mode pill + Soul Gauge + Score/Combo)
    const hudY = compactH ? 5 : 7;
    const hudMidY = hudY + 10.5;
    const isGrade = this.mode === 'grade';
    ctx.fillStyle = isGrade ? '#e5392e' : '#12a5d9';
    ctx.beginPath();
    ctx.roundRect(10, hudY, 108, 21, 10.5);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#231815';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10.5px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isGrade ? '🎤 自己吹奏評分' : '🎧 示範吹奏模式', 64, hudMidY);

    // Soul Gauge in center-left of HUD
    const gaugeX = 128;
    const gaugeW = Math.min(220, Math.max(115, W - 350));
    if (W > 470) {
      this._drawSoulGauge(ctx, gaugeX, hudY + 3.5, gaugeW);
    }

    // Score & Combo on right
    if (isGrade) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffcc29';
      ctx.font = '900 14px "JetBrains Mono", monospace';
      ctx.fillText(`${String(this.score).padStart(6, '0')} 分`, W - 12, hudMidY);

      if (this.combo > 0 && W > 340) {
        ctx.fillStyle = '#4ade80';
        ctx.font = '900 12.5px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
        ctx.fillText(`${this.combo} 連擊！`, W - 114, hudMidY);
      }
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff3b0';
      ctx.font = '800 11px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
      const hintTxt = W < 420 ? '到達左圈時吹奏！' : '音符到達左方判定圈時吹奏！';
      ctx.fillText(hintTxt, W - 12, hudMidY);
    }

    // 2. Main Highway Track (Dark Lacquer with Gold Rails)
    const laneTop = compactH ? 31 : 44;
    const laneH = Math.max(82, H - laneTop - (compactH ? 21 : 28));
    const laneMidY = laneTop + laneH / 2;

    const trackGrad = ctx.createLinearGradient(0, laneTop, 0, laneTop + laneH);
    trackGrad.addColorStop(0, '#2c2623');
    trackGrad.addColorStop(0.5, '#1d1917');
    trackGrad.addColorStop(1, '#2c2623');
    ctx.fillStyle = trackGrad;
    ctx.fillRect(0, laneTop, W, laneH);

    // Gold top & bottom rails
    ctx.fillStyle = '#ffcc29';
    ctx.fillRect(0, laneTop, W, 3.5);
    ctx.fillRect(0, laneTop + laneH - 3.5, W, 3.5);

    // Left wood dock behind mini Taiko drum
    ctx.fillStyle = '#6e3719';
    ctx.fillRect(0, laneTop + 3.5, 88, laneH - 7);
    ctx.strokeStyle = '#231815';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(88, laneTop);
    ctx.lineTo(88, laneTop + laneH);
    ctx.stroke();

    const curBeat = this._getCurrentSongBeat();

    // 3. Beat / Measure Vertical Grid Lines scrolling right -> left
    const [bpb, bv] = this.song?.timeSig || [4, 4];
    const barQuarterBeats = bpb * (4 / bv);
    const pickup = this.song?.pickupBeats || 0;
    const gridStep = (bpb === 6 && bv === 8) ? 1.5 : 1;
    const startGridIdx = Math.floor((curBeat - 1) / gridStep);
    const endGridIdx = Math.ceil((curBeat + (W - HIT_X) / PX_PER_BEAT + 2) / gridStep);
    for (let gi = startGridIdx; gi <= endGridIdx; gi++) {
      const b = gi * gridStep;
      if (b < 0) continue;
      const x = HIT_X + (b - curBeat) * PX_PER_BEAT;
      if (x < 90 || x > W) continue;
      const rel = b - pickup;
      const isBar = rel >= -0.001 && Math.abs(rel - Math.round(rel / barQuarterBeats) * barQuarterBeats) < 0.01;
      ctx.strokeStyle = isBar ? 'rgba(255, 204, 41, 0.36)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = isBar ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, laneTop + 4);
      ctx.lineTo(x, laneTop + laneH - 4);
      ctx.stroke();
    }

    // 4. Hit Target Circle (判定圈) on the left of the highway
    this.hitPulse = Math.max(0, this.hitPulse - 0.065);
    const ringR = 28 + this.hitPulse * 5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(HIT_X, laneMidY, ringR + 6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 204, 41, ${0.14 + this.hitPulse * 0.35})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(HIT_X, laneMidY, ringR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(35, 24, 21, 0.85)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = this.hitPulse > 0.2 ? '#ffcc29' : '#f1f5f9';
    ctx.stroke();

    // Inner thin ring
    ctx.beginPath();
    ctx.arc(HIT_X, laneMidY, ringR - 7, 0, Math.PI * 2);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();
    ctx.restore();

    // 5. Render Scrolling Taiko Notes (back-to-front)
    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i];
      const xStart = HIT_X + (ev.startBeat - curBeat) * PX_PER_BEAT;
      const xEnd = HIT_X + (ev.endBeat - curBeat) * PX_PER_BEAT;

      if (xEnd < 80 || xStart > W + 80) continue;

      if (ev.isRest) {
        if (ev.breathAfter) {
          ctx.fillStyle = '#ffcc29';
          ctx.font = '900 12.5px "M PLUS Rounded 1c", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('V 吸氣', xEnd - 12, laneTop + 16);
        }
        continue;
      }

      const { fill, rim, tag } = ev.palette;
      const isLong = ev.beats >= 1.5;

      // Slur festival ribbon connecting to next note
      if (ev.slurStart && this.events[i + 1] && !this.events[i + 1].isRest) {
        const nextX = HIT_X + (this.events[i + 1].startBeat - curBeat) * PX_PER_BEAT;
        ctx.strokeStyle = '#ff6b9d';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(xStart, laneMidY - 26);
        ctx.quadraticCurveTo((xStart + nextX) / 2, laneMidY - 40, nextX, laneMidY - 26);
        ctx.stroke();
      }

      // Taiko Yellow/Colored Hold Bar (長音條)
      if (isLong) {
        const barLen = Math.max(26, xEnd - xStart - 14);
        ctx.fillStyle = '#ffcc29';
        ctx.beginPath();
        ctx.roundRect(xStart, laneMidY - 18, barLen, 36, 18);
        ctx.fill();
        ctx.strokeStyle = '#231815';
        ctx.lineWidth = 3;
        ctx.stroke();

        if (ev.beats >= 3) {
          ctx.fillStyle = '#231815';
          ctx.font = '900 11.5px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`長音 ${ev.beats} 拍`, xStart + barLen * 0.56, laneMidY + 1);
        }
      }

      // Iconic Taiko Note Orb (Thick Ink Outline + White Inner Rim + Glossy Top)
      const r = ev.beats <= 0.26 ? 18 : (ev.beats <= 0.51 ? 21 : 25);
      ctx.beginPath();
      ctx.arc(xStart, laneMidY, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = rim;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(xStart, laneMidY, r + 2, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#231815';
      ctx.stroke();

      // Glossy highlight arc
      ctx.beginPath();
      ctx.arc(xStart, laneMidY - 3, Math.max(6, r - 6), Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Inner crisp note label
      const lbl = ev.noteObj ? formatNoteLabel(ev.noteObj, this.labelMode) : '';
      ctx.fillStyle = '#ffffff';
      const fontPx = r <= 18 ? (lbl.length > 2 ? 10.5 : 13) : (lbl.length > 3 ? 11 : 15.5);
      ctx.font = `900 ${fontPx}px "M PLUS Rounded 1c", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#231815';
      ctx.lineWidth = 3;
      ctx.strokeText(lbl, xStart, laneMidY + 1);
      ctx.fillText(lbl, xStart, laneMidY + 1);

      // Half-hole badge for high E'+
      if (tag === '半孔') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(xStart - 17, laneMidY - r - 17, 34, 15, 7);
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#231815';
        ctx.stroke();
        ctx.fillStyle = '#231815';
        ctx.font = '900 9.5px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
        ctx.fillText('半孔', xStart, laneMidY - r - 9);
      }

      // Breath mark V after phrase
      if (ev.breathAfter) {
        ctx.fillStyle = '#ffcc29';
        ctx.font = '900 12.5px "M PLUS Rounded 1c", sans-serif';
        ctx.fillText('V 吸氣', xEnd - 12, laneTop + 16);
      }
    }

    // Draw Left-Side Mini Taiko Drumhead on top of the wooden dock
    this._drawMiniTaikoDrum(ctx, 44, laneMidY);

    // 6. Confetti & Spark Particles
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

    // 7. Classic Taiko Comic Judgment Popups ("良！", "可！", "不可 ×")
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 0.7;
      pop.alpha -= 0.024;
      pop.scale = Math.max(1.0, pop.scale - 0.035);
      if (pop.alpha <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = pop.alpha;
      ctx.translate(HIT_X, pop.y);
      ctx.scale(pop.scale, pop.scale);
      ctx.font = '900 19px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#231815';
      ctx.lineWidth = 5;
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }

    // Bottom legend strip
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 10.5px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🔴 低音 (D/E)   🟡 中音 (G–D\')   🔵 高音半孔 (E\')   💗 圓滑線', 12, H - 12);

    ctx.restore();
  }
}
