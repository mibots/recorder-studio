import { NOTE_BY_ID, formatNoteLabel } from '../data/fingerings.js';

/**
 * Crisp SVG Musical Staff & Scrolling Score Renderer
 *
 * Renders:
 *  1. Single-note treble staff (for Learn Fingering & Quiz modes)
 *  2. Multi-measure scrolling score (for Play-Along & Pitch/Rhythm Analyzer)
 *     - Key signature (G major F#), Time signature (3/4, 4/4), Barlines
 *     - Noteheads (open for half/dotted-half, filled for quarter/eighth), Stems, Flags
 *     - Slur arcs (圓滑線), Breath marks (V), "du" tonguing cues
 *     - Moving playhead & per-note evaluation annotations:
 *         ✓ 準 (emerald), ↑ 偏高 (amber), ↓ 偏低 (sky), × 疑似錯音 (rose) + ±音分
 */

const LINE_GAP = 12; // px between staff lines
const HALF_GAP = LINE_GAP / 2; // 6px per diatonic step

/**
 * Convert note staffStep (C4 = 0, E4 bottom line = 2, F5 top line = 10) to SVG Y coordinate.
 */
function stepToY(staffStep, bottomLineY) {
  return bottomLineY - (staffStep - 2) * HALF_GAP;
}

export function renderSingleNoteStaff(container, note, { labelMode = 'pitch', showLabel = true } = {}) {
  const W = 230;
  const H = 104;
  const bottomLineY = 74;

  let lines = '';
  for (let i = 0; i < 5; i++) {
    const y = bottomLineY - i * LINE_GAP;
    lines += `<line x1="14" y1="${y}" x2="${W - 14}" y2="${y}" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>`;
  }

  let noteSvg = '';
  if (note) {
    const nx = 132;
    const ny = stepToY(note.staffStep, bottomLineY);

    // Ledger lines for C4 (step 0) or A5 (step 12)
    if (note.staffStep <= 0) {
      noteSvg += `<line x1="${nx - 14}" y1="${stepToY(0, bottomLineY)}" x2="${nx + 14}" y2="${stepToY(0, bottomLineY)}" stroke="#fbbf24" stroke-width="1.5"/>`;
    }
    if (note.staffStep >= 12) {
      noteSvg += `<line x1="${nx - 14}" y1="${stepToY(12, bottomLineY)}" x2="${nx + 14}" y2="${stepToY(12, bottomLineY)}" stroke="#fbbf24" stroke-width="1.5"/>`;
    }

    // Accidental
    if (note.accidental) {
      const sym = note.accidental === '#' ? '♯' : '♭';
      noteSvg += `<text x="${nx - 19}" y="${ny + 5}" fill="#fbbf24" font-size="18" font-weight="700">${sym}</text>`;
    }

    // Whole/Half-style bright notehead
    noteSvg += `<ellipse cx="${nx}" cy="${ny}" rx="8.5" ry="6" transform="rotate(-18 ${nx} ${ny})" fill="#fbbf24" stroke="#1b3022" stroke-width="1.5"/>`;

    // Stem
    const stemUp = note.staffStep < 6;
    const sx = stemUp ? nx + 7.5 : nx - 7.5;
    const sy2 = stemUp ? ny - 30 : ny + 30;
    noteSvg += `<line x1="${sx}" y1="${ny}" x2="${sx}" y2="${sy2}" stroke="#fbbf24" stroke-width="2"/>`;

    if (showLabel) {
      noteSvg += `<text x="${nx}" y="19" text-anchor="middle" fill="#fef3c7" font-size="14" font-weight="700">${formatNoteLabel(note, labelMode)}</text>`;
    }
  }

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="mini-staff-svg" aria-label="五線譜">
      ${lines}
      <text x="24" y="${bottomLineY - 4}" fill="rgba(255,255,255,0.85)" font-size="54" font-family="serif">𝄞</text>
      ${noteSvg}
    </svg>
  `;
}

/**
 * Compute layout coordinates for a song's notes so we can render the scrolling score
 * AND move the playhead smoothly during playback.
 */
export function computeScoreLayout(song) {
  const startX = 96;
  const pxPerBeat = 56;
  const beatsPerBar = song.timeSig[0];

  let cursorX = startX;
  let beatInBar = song.pickupBeats > 0 ? beatsPerBar - song.pickupBeats : 0;
  let measure = song.pickupBeats > 0 ? 0 : 1;
  let totalBeats = 0;

  const items = [];
  const barlines = [];

  song.notes.forEach((ev, idx) => {
    const startBeat = totalBeats;
    const width = Math.max(38, ev.beats * pxPerBeat);
    const x = cursorX + 18;

    items.push({
      index: idx,
      ...ev,
      noteObj: NOTE_BY_ID[ev.note] || null,
      startBeat,
      endBeat: startBeat + ev.beats,
      x,
      width,
      measure,
    });

    totalBeats += ev.beats;
    cursorX += width;
    beatInBar += ev.beats;

    // Insert barlines whenever a full measure completes
    while (beatInBar >= beatsPerBar - 0.001) {
      beatInBar -= beatsPerBar;
      measure += 1;
      barlines.push({ x: cursorX + 2, measure });
      cursorX += 14;
    }
  });

  return {
    items,
    barlines,
    totalBeats,
    totalWidth: Math.max(640, cursorX + 60),
    startX,
  };
}

export function renderScrollingScore(container, song, layout, {
  labelMode = 'pitch',
  activeIndex = -1,
  results = [],
} = {}) {
  const H = 164;
  const W = layout.totalWidth;
  const bottomLineY = 92;

  let svg = '';

  // Staff lines
  for (let i = 0; i < 5; i++) {
    const y = bottomLineY - i * LINE_GAP;
    svg += `<line x1="12" y1="${y}" x2="${W - 12}" y2="${y}" stroke="#cbd5e1" stroke-width="1.2"/>`;
  }

  // Treble Clef
  svg += `<text x="18" y="${bottomLineY - 3}" fill="#1e293b" font-size="54" font-family="serif">𝄞</text>`;

  // Key Signature (G major F# on top line, step 10)
  if (song.keySignature === 'G') {
    svg += `<text x="54" y="${stepToY(10, bottomLineY) + 6}" fill="#334155" font-size="18" font-weight="700">♯</text>`;
  }

  // Time Signature
  const [num, den] = song.timeSig;
  svg += `<text x="72" y="${bottomLineY - 26}" fill="#0f172a" font-size="18" font-weight="800" font-family="serif">${num}</text>`;
  svg += `<text x="72" y="${bottomLineY - 7}" fill="#0f172a" font-size="18" font-weight="800" font-family="serif">${den}</text>`;

  // Barlines + Measure Numbers
  layout.barlines.forEach((b, idx) => {
    const isFinal = idx === layout.barlines.length - 1;
    svg += `<line x1="${b.x}" y1="${bottomLineY - 4 * LINE_GAP}" x2="${b.x}" y2="${bottomLineY}" stroke="#64748b" stroke-width="${isFinal ? 2.5 : 1.2}"/>`;
    if (isFinal) {
      svg += `<line x1="${b.x - 5}" y1="${bottomLineY - 4 * LINE_GAP}" x2="${b.x - 5}" y2="${bottomLineY}" stroke="#64748b" stroke-width="1.2"/>`;
    } else {
      svg += `<text x="${b.x + 5}" y="${bottomLineY - 4 * LINE_GAP - 8}" fill="#94a3b8" font-size="10" font-weight="600">${b.measure}</text>`;
    }
  });

  // Notes, Slurs, Breath Marks, Tonguing, and Live Evaluation Badges
  layout.items.forEach((item, i) => {
    const note = item.noteObj;
    if (!note) return;
    const nx = item.x;
    const ny = stepToY(note.staffStep, bottomLineY);
    const isActive = i === activeIndex;
    const res = results[i];

    // Active highlight column
    if (isActive) {
      svg += `<rect x="${nx - 18}" y="22" width="${Math.max(36, item.width - 6)}" height="128" rx="8" fill="rgba(16, 185, 129, 0.14)" stroke="rgba(16, 185, 129, 0.55)" stroke-width="1.5"/>`;
    }

    // Color based on evaluation result or active state
    let fillColor = '#1e293b';
    if (isActive) fillColor = '#059669';
    else if (res) {
      if (res.status === 'ok') fillColor = '#10b981';
      else if (res.status === 'sharp') fillColor = '#f59e0b';
      else if (res.status === 'flat') fillColor = '#0284c7';
      else fillColor = '#e11d48';
    }

    // Ledger line for C4
    if (note.staffStep <= 0) {
      svg += `<line x1="${nx - 11}" y1="${stepToY(0, bottomLineY)}" x2="${nx + 11}" y2="${stepToY(0, bottomLineY)}" stroke="#64748b" stroke-width="1.3"/>`;
    }

    // Notehead (open for >= 2 beats, filled for < 2 beats)
    const isOpenHead = item.beats >= 2;
    svg += `<ellipse cx="${nx}" cy="${ny}" rx="6.8" ry="4.8" transform="rotate(-18 ${nx} ${ny})" fill="${isOpenHead ? '#ffffff' : fillColor}" stroke="${fillColor}" stroke-width="2"/>`;

    // Dotted note dot (1.5 or 3 or 5 beats)
    if (item.beats === 1.5 || item.beats === 3 || item.beats === 5) {
      svg += `<circle cx="${nx + 11}" cy="${ny - 2}" r="2.2" fill="${fillColor}"/>`;
    }

    // Stem
    const stemUp = note.staffStep < 6;
    const sx = stemUp ? nx + 6 : nx - 6;
    const sy2 = stemUp ? ny - 26 : ny + 26;
    svg += `<line x1="${sx}" y1="${ny}" x2="${sx}" y2="${sy2}" stroke="${fillColor}" stroke-width="1.6"/>`;

    // Eighth note flag
    if (item.beats <= 0.5) {
      const dir = stemUp ? 1 : -1;
      svg += `<path d="M ${sx} ${sy2} Q ${sx + 9} ${sy2 + dir * 7} ${sx + 5} ${sy2 + dir * 15}" fill="none" stroke="${fillColor}" stroke-width="1.8" stroke-linecap="round"/>`;
    }

    // Long tied note indicator (e.g., 5 beats: 1 2 3 4 5)
    if (item.tieSplit) {
      const tx2 = nx + item.width * 0.58;
      svg += `<ellipse cx="${tx2}" cy="${ny}" rx="6.5" ry="4.6" transform="rotate(-18 ${tx2} ${ny})" fill="#ffffff" stroke="${fillColor}" stroke-width="1.8"/>`;
      svg += `<path d="M ${nx + 4} ${ny + 9} Q ${(nx + tx2) / 2} ${ny + 20} ${tx2 - 4} ${ny + 9}" fill="none" stroke="${fillColor}" stroke-width="1.5"/>`;
      svg += `<text x="${(nx + tx2) / 2}" y="${ny + 26}" text-anchor="middle" fill="#2563eb" font-size="10" font-weight="700">1-2-3-4-5</text>`;
    }

    // Slur arc (圓滑線) to next note
    if (item.slurStart && layout.items[i + 1]?.noteObj) {
      const next = layout.items[i + 1];
      const ny2 = stepToY(next.noteObj.staffStep, bottomLineY);
      const midX = (nx + next.x) / 2;
      const arcY = Math.max(ny, ny2) + 18;
      svg += `<path d="M ${nx} ${ny + 9} Q ${midX} ${arcY} ${next.x} ${ny2 + 9}" fill="none" stroke="#e11d48" stroke-width="1.8" stroke-linecap="round"/>`;
    }

    // Breath mark (V)
    if (item.breathAfter) {
      svg += `<text x="${nx + item.width * 0.65}" y="${bottomLineY - 4 * LINE_GAP - 6}" fill="#d97706" font-size="13" font-weight="800">V</text>`;
    }

    // Pitch / Solfege name above staff
    svg += `<text x="${nx}" y="20" text-anchor="middle" fill="${isActive ? '#047857' : '#1e3a8a'}" font-size="12.5" font-weight="800">${formatNoteLabel(note, labelMode)}</text>`;

    // Tonguing cue ("du" or "-")
    if (item.tongue) {
      svg += `<text x="${nx}" y="122" text-anchor="middle" fill="#64748b" font-size="10.5" font-weight="600">${item.tongue}</text>`;
    }

    // Evaluation badge (✓ / ↑ / ↓ / × + cents)
    if (res) {
      const iconMap = { ok: '✓', sharp: '↑', flat: '↓', wrong: '×' };
      const colorMap = { ok: '#10b981', sharp: '#d97706', flat: '#0284c7', wrong: '#e11d48' };
      const c = colorMap[res.status] || '#64748b';
      const centsStr = typeof res.cents === 'number' ? `${res.cents > 0 ? '+' : ''}${res.cents}` : '';
      svg += `<text x="${nx}" y="140" text-anchor="middle" fill="${c}" font-size="13" font-weight="800">${iconMap[res.status]}</text>`;
      if (centsStr && res.status !== 'wrong') {
        svg += `<text x="${nx}" y="154" text-anchor="middle" fill="${c}" font-size="9.5" font-weight="700" font-family="monospace">${centsStr}</text>`;
      }
    }
  });

  // Playhead line
  const playheadX = activeIndex >= 0 && layout.items[activeIndex] ? layout.items[activeIndex].x : layout.startX;
  svg += `<line id="score-playhead" x1="${playheadX}" y1="14" x2="${playheadX}" y2="${H - 8}" stroke="#10b981" stroke-width="2.2" stroke-dasharray="4 3" opacity="${activeIndex >= 0 ? 1 : 0.35}"/>`;

  container.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="scrolling-score-svg">${svg}</svg>`;
}
