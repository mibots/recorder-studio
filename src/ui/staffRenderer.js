import {
  Renderer,
  Stave,
  StaveNote,
  Voice,
  Formatter,
  Beam,
  Curve,
  StaveTie,
  Dot,
  Annotation,
  Accidental,
  Articulation,
  Fraction,
  Barline,
} from 'vexflow';
import { NOTE_BY_ID, formatNoteLabel } from '../data/fingerings.js';

/**
 * Publication-Grade Sheet Music Engraving Renderer (powered by VexFlow 5)
 *
 * Produces printed-textbook quality notation across P3–P6:
 *  - Treble clef, key signatures (C, G major 1♯, F major 1♭), time signatures (2/4, 3/4, 4/4, 6/8)
 *  - Sixteenth notes, dotted eighths, rests, 6/8 compound beaming, staccato dots,
 *    intra-bar & cross-barline ties, curved slurs (圓滑線), breath marks (V), and "du" tonguing cues
 *  - Measure-aware inline accidentals (♯ / ♭ / ♮) relative to active key signature
 *  - Live 60 FPS continuous horizontal playhead & per-note pitch evaluation badges (✓ / ↑ / ↓ / ×)
 */

const VEX_KEY_MAP = {
  C4: 'c/4', D4: 'd/4', E4: 'e/4', F4: 'f/4', 'F#4': 'f#/4',
  G4: 'g/4', 'G#4': 'g#/4', A4: 'a/4', Bb4: 'bb/4', B4: 'b/4',
  C5: 'c/5', 'C#5': 'c#/5', D5: 'd/5', 'D#5': 'd#/5', E5: 'e/5',
  F5: 'f/5', 'F#5': 'f#/5', G5: 'g/5', A5: 'a/5',
};

const NOTE_PITCH_INFO = {
  C4: { step: 'C', alter: 0, oct: 4 },
  D4: { step: 'D', alter: 0, oct: 4 },
  E4: { step: 'E', alter: 0, oct: 4 },
  F4: { step: 'F', alter: 0, oct: 4 },
  'F#4': { step: 'F', alter: 1, oct: 4 },
  G4: { step: 'G', alter: 0, oct: 4 },
  'G#4': { step: 'G', alter: 1, oct: 4 },
  A4: { step: 'A', alter: 0, oct: 4 },
  Bb4: { step: 'B', alter: -1, oct: 4 },
  B4: { step: 'B', alter: 0, oct: 4 },
  C5: { step: 'C', alter: 0, oct: 5 },
  'C#5': { step: 'C', alter: 1, oct: 5 },
  D5: { step: 'D', alter: 0, oct: 5 },
  'D#5': { step: 'D', alter: 1, oct: 5 },
  E5: { step: 'E', alter: 0, oct: 5 },
  F5: { step: 'F', alter: 0, oct: 5 },
  'F#5': { step: 'F', alter: 1, oct: 5 },
  G5: { step: 'G', alter: 0, oct: 5 },
  A5: { step: 'A', alter: 0, oct: 5 },
};

const KEY_SIG_DEFAULTS = {
  C: {},
  G: { F: 1 },
  F: { B: -1 },
};

function beatsToVexDuration(beats, isRest = false) {
  let base = 'q';
  let dotted = false;
  if (beats <= 0.26) {
    base = '16';
  } else if (beats <= 0.51) {
    base = '8';
  } else if (beats <= 0.76) {
    base = '8';
    dotted = true;
  } else if (beats <= 1.01) {
    base = 'q';
  } else if (beats <= 1.51) {
    base = 'q';
    dotted = true;
  } else if (beats <= 2.01) {
    base = 'h';
  } else if (beats <= 3.01) {
    base = 'h';
    dotted = true;
  } else {
    base = 'w';
  }

  if (isRest) {
    return { dur: `${base}r`, dotted };
  }
  return { dur: dotted ? `${base}d` : base, dotted };
}

/**
 * Render single-note mini treble staff (Learn Fingering & Quiz panels) using VexFlow.
 */
export function renderSingleNoteStaff(container, note, { labelMode = 'pitch', showLabel = true } = {}) {
  container.innerHTML = '';
  const W = 148;
  const H = 122;

  const renderer = new Renderer(container, Renderer.Backends.SVG);
  renderer.resize(W, H);
  const ctx = renderer.getContext();
  ctx.setFillStyle('#231815');
  ctx.setStrokeStyle('#4a2511');

  const stave = new Stave(6, 22, W - 12);
  stave.setStyle({ strokeStyle: '#5c3a21', fillStyle: '#231815' });
  stave.addClef('treble');
  stave.setContext(ctx).draw();

  if (note) {
    const key = VEX_KEY_MAP[note.id] || 'g/4';
    const sn = new StaveNote({ keys: [key], duration: 'h', autoStem: true });
    sn.setStyle({ fillStyle: '#e5392e', strokeStyle: '#e5392e' });
    if (note.accidental) {
      sn.addModifier(new Accidental(note.accidental));
    }
    if (showLabel) {
      const ann = new Annotation(formatNoteLabel(note, labelMode))
        .setFont('M PLUS Rounded 1c', 13, 'bold')
        .setVerticalJustification(Annotation.VerticalJustify.TOP);
      sn.addModifier(ann);
    }

    const voice = new Voice({ numBeats: 2, beatValue: 4 }).setStrict(false);
    voice.addTickables([sn]);
    new Formatter().joinVoices([voice]).format([voice], W - 76);
    voice.draw(ctx, stave);
  }

  const svg = container.querySelector('svg');
  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.classList.add('mini-staff-svg');
  }
}

/**
 * Group a song's notes into measures (supporting 2/4, 3/4, 4/4, and 6/8 where 6/8 = 3.0 quarter-beats)
 * and split cross-barline tied notes cleanly across barlines.
 */
export function computeScoreLayout(song) {
  const [beatsPerBar, beatValue] = song.timeSig || [4, 4];
  const fullBarBeats = beatsPerBar * (4 / beatValue);
  const measures = [];
  let curNotes = [];
  let curBeats = 0;
  let barLimit = song.pickupBeats > 0 ? song.pickupBeats : fullBarBeats;
  let measureNum = song.pickupBeats > 0 ? 0 : 1;

  const flushMeasure = () => {
    if (!curNotes.length) return;
    measures.push({ measureNum, isPickup: measureNum === 0, notes: curNotes });
    curNotes = [];
    curBeats = 0;
    measureNum += 1;
    barLimit = fullBarBeats;
  };

  let prevIntraTied = false;
  song.notes.forEach((ev, origIdx) => {
    const isTiedEnd = prevIntraTied;
    prevIntraTied = Boolean(ev.tieToNext);

    if (ev.tieSplit && ev.tieSplit.length === 2) {
      curNotes.push({ ...ev, beats: ev.tieSplit[0], origIdx, tiePart: 'start', isIntraTieEnd: isTiedEnd });
      curBeats += ev.tieSplit[0];
      if (curBeats >= barLimit - 0.001) flushMeasure();

      curNotes.push({ ...ev, beats: ev.tieSplit[1], origIdx, tiePart: 'end', breathAfter: ev.breathAfter });
      curBeats += ev.tieSplit[1];
      if (curBeats >= barLimit - 0.001) flushMeasure();
    } else {
      curNotes.push({ ...ev, origIdx, tiePart: null, isIntraTieEnd: isTiedEnd });
      curBeats += ev.beats;
      if (curBeats >= barLimit - 0.001) flushMeasure();
    }
  });
  flushMeasure();

  let xCursor = 16;
  const measureMeta = measures.map((m, idx) => {
    const extraHeader = idx === 0 ? 104 : 20;
    const perNoteW = m.notes.some((n) => n.beats <= 0.26) ? 38 : 44;
    const width = Math.max(108, extraHeader + m.notes.length * perNoteW);
    const meta = { ...m, x: xCursor, width };
    xCursor += width;
    return meta;
  });

  const items = song.notes.map((ev, idx) => ({
    index: idx,
    ...ev,
    noteObj: NOTE_BY_ID[ev.note] || null,
    x: 100 + idx * 50,
  }));

  return {
    measures: measureMeta,
    items,
    totalWidth: Math.max(740, xCursor + 36),
  };
}

/**
 * Render the full engraved scrolling score using VexFlow SVG.
 */
export function renderScrollingScore(container, song, layout, {
  labelMode = 'pitch',
  activeIndex = -1,
  results = [],
  staffZoom = 1.0,
} = {}) {
  container.innerHTML = '';
  const W = layout.totalWidth;
  const H = 200;

  const renderer = new Renderer(container, Renderer.Backends.SVG);
  renderer.resize(W, H);
  const ctx = renderer.getContext();

  const [beatsPerBar, beatValue] = song.timeSig || [4, 4];
  const keySig = song.keySignature || 'C';
  const keyDefaults = KEY_SIG_DEFAULTS[keySig] || {};

  const allRenderedEntries = [];
  const slurPairs = [];
  const tiePairs = [];
  let pendingSlurStart = null;
  let pendingTieStart = null;
  let pendingIntraTieStart = null;

  layout.measures.forEach((m, mIdx) => {
    const isFirst = mIdx === 0;
    const isLast = mIdx === layout.measures.length - 1;

    const stave = new Stave(m.x, 40, m.width);
    if (isFirst) {
      stave.addClef('treble');
      if (keySig === 'G') stave.addKeySignature('G');
      else if (keySig === 'F') stave.addKeySignature('F');
      stave.addTimeSignature(`${beatsPerBar}/${beatValue}`);
    }
    if (isLast) {
      stave.setEndBarType(Barline.type.END);
    }
    if (!m.isPickup) {
      stave.setMeasure(m.measureNum);
    }
    stave.setContext(ctx).draw();

    const vfNotes = [];
    const measureAlter = {};

    m.notes.forEach((ev) => {
      const isRest = ev.note === 'REST';
      const noteObj = isRest ? null : NOTE_BY_ID[ev.note];
      const key = isRest ? 'b/4' : (VEX_KEY_MAP[ev.note] || 'g/4');
      const { dur, dotted } = beatsToVexDuration(ev.beats, isRest);

      const sn = new StaveNote(
        isRest
          ? { keys: [key], duration: dur }
          : { keys: [key], duration: dur, autoStem: true }
      );

      if (dotted) {
        Dot.buildAndAttach([sn], { all: true });
      }

      // Measure-aware inline accidental relative to key signature
      if (!isRest && ev.tiePart !== 'end' && !ev.isIntraTieEnd) {
        const pInfo = NOTE_PITCH_INFO[ev.note];
        if (pInfo) {
          const stepOct = `${pInfo.step}${pInfo.oct}`;
          const expectedAlter = stepOct in measureAlter
            ? measureAlter[stepOct]
            : (keyDefaults[pInfo.step] || 0);
          if (pInfo.alter !== expectedAlter) {
            const accSym = pInfo.alter === 1 ? '#' : (pInfo.alter === -1 ? 'b' : 'n');
            sn.addModifier(new Accidental(accSym));
            measureAlter[stepOct] = pInfo.alter;
          }
        }
      }

      if (!isRest && ev.staccato) {
        sn.addModifier(new Articulation('a.'));
      }

      // Color notehead / rest
      const isActive = ev.origIdx === activeIndex;
      const res = isRest ? null : results[ev.origIdx];
      let color = isRest ? '#475569' : '#1e293b';
      if (isActive) {
        color = '#059669';
      } else if (res) {
        if (res.status === 'ok') color = '#10b981';
        else if (res.status === 'sharp') color = '#d97706';
        else if (res.status === 'flat') color = '#0284c7';
        else color = '#e11d48';
      }
      sn.setStyle({ fillStyle: color, strokeStyle: color });

      // Pitch/Solfege name above (skip rests & tied continuation heads)
      if (noteObj && ev.tiePart !== 'end' && !ev.isIntraTieEnd) {
        const pitchAnn = new Annotation(formatNoteLabel(noteObj, labelMode))
          .setFont('Plus Jakarta Sans', 12, 'bold')
          .setVerticalJustification(Annotation.VerticalJustify.TOP);
        sn.addModifier(pitchAnn);
      }

      // Breath mark (V) above
      if (ev.breathAfter && ev.tiePart !== 'start') {
        const breathAnn = new Annotation('V')
          .setFont('Plus Jakarta Sans', 12, 'bold')
          .setVerticalJustification(Annotation.VerticalJustify.TOP);
        sn.addModifier(breathAnn);
      }

      // Bottom label: evaluation badge if graded, otherwise "du" / "-" or 5-beat count
      let bottomText = '';
      const isFiveBeatSplit = ev.tieSplit && ev.tieSplit[0] === 3 && ev.tieSplit[1] === 2;
      if (!isRest) {
        if (res && ev.tiePart !== 'end') {
          const iconMap = { ok: '✓', sharp: '↑', flat: '↓', wrong: '×' };
          const centsStr = typeof res.cents === 'number' && res.status !== 'wrong'
            ? ` ${res.cents >= 0 ? '+' : ''}${res.cents}`
            : '';
          bottomText = `${iconMap[res.status]}${centsStr}`;
        } else if (isFiveBeatSplit && ev.tiePart === 'start') {
          bottomText = '1 2 3';
        } else if (isFiveBeatSplit && ev.tiePart === 'end') {
          bottomText = '4 5';
        } else if (ev.tiePart !== 'end' && ev.tongue) {
          bottomText = ev.tongue;
        }
      }

      if (bottomText) {
        const botAnn = new Annotation(bottomText)
          .setFont('Plus Jakarta Sans', 11, 'bold')
          .setVerticalJustification(Annotation.VerticalJustify.BOTTOM);
        sn.addModifier(botAnn);
      }

      vfNotes.push(sn);
      allRenderedEntries.push({ origIdx: ev.origIdx, vfNote: sn, ev, stave });

      // Track slurs (圓滑線) & ties (跨小節或小節內連結線)
      if (!isRest) {
        if (pendingIntraTieStart) {
          tiePairs.push([pendingIntraTieStart, sn]);
          pendingIntraTieStart = null;
        }
        if (ev.tieToNext) {
          pendingIntraTieStart = sn;
        }
        if (ev.slurStart) pendingSlurStart = sn;
        if (ev.slurEnd && pendingSlurStart) {
          slurPairs.push([pendingSlurStart, sn]);
          pendingSlurStart = null;
        }
        if (ev.tiePart === 'start') pendingTieStart = sn;
        if (ev.tiePart === 'end' && pendingTieStart) {
          tiePairs.push([pendingTieStart, sn]);
          pendingTieStart = null;
        }
      }
    });

    // Generate authentic beamed groups (3+3 eighth-note compound grouping for 6/8)
    const beamConfig = (beatsPerBar === 6 && beatValue === 8)
      ? { groups: [new Fraction(3, 8), new Fraction(3, 8)] }
      : undefined;
    const beams = Beam.generateBeams(vfNotes, beamConfig);

    const voice = new Voice({ numBeats: beatsPerBar, beatValue }).setStrict(false);
    voice.addTickables(vfNotes);

    const usableWidth = Math.max(55, m.width - (isFirst ? 116 : 26));
    new Formatter().joinVoices([voice]).format([voice], usableWidth);
    voice.draw(ctx, stave);

    beams.forEach((b) => {
      b.setContext(ctx).draw();
    });
  });

  // Draw ties
  tiePairs.forEach(([fromNote, toNote]) => {
    const tie = new StaveTie({
      firstNote: fromNote,
      lastNote: toNote,
      firstIndexes: [0],
      lastIndexes: [0],
    });
    tie.setContext(ctx).draw();
  });

  // Draw red curved slurs (圓滑線): stem up -> curve below; stem down -> curve above
  slurPairs.forEach(([fromNote, toNote]) => {
    const stemsUp = (fromNote.getStemDirection?.() ?? 1) === 1;
    const curve = new Curve(fromNote, toNote, {
      cps: [{ x: 0, y: 14 }, { x: 0, y: 14 }],
      invert: !stemsUp,
      position: Curve.Position.NEAR_HEAD,
      positionEnd: Curve.Position.NEAR_HEAD,
      yShift: stemsUp ? 8 : -8,
    });
    ctx.save();
    ctx.setStrokeStyle('#e11d48');
    ctx.setFillStyle('#e11d48');
    curve.setContext(ctx).draw();
    ctx.restore();
  });

  const svg = container.querySelector('svg');
  if (svg) {
    const trailingRunway = 640;
    const totalSvgW = W + trailingRunway;
    const targetH = Math.round(154 * staffZoom);
    const scale = targetH / H;
    layout.scale = scale;
    layout.endSvgX = W - 18;
    layout.endX = (W - 18) * scale;

    svg.setAttribute('viewBox', `0 0 ${totalSvgW} ${H}`);
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.style.height = `${targetH}px`;
    svg.style.width = `${Math.round(totalSvgW * scale)}px`;
    svg.style.minWidth = `${Math.round(totalSvgW * scale)}px`;
    svg.style.flexShrink = '0';
    svg.style.display = 'block';
    svg.classList.add('scrolling-score-svg');

    let activeSvgX = null;
    allRenderedEntries.forEach(({ origIdx, vfNote, ev }) => {
      try {
        const absX = vfNote.getAbsoluteX();
        if (ev.tiePart !== 'end' && layout.items[origIdx]) {
          layout.items[origIdx].svgX = absX;
          layout.items[origIdx].x = absX * scale;
        }
        if (origIdx === activeIndex && ev.tiePart !== 'end') {
          activeSvgX = absX;
          const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          rect.setAttribute('x', String(absX - 14));
          rect.setAttribute('y', '12');
          rect.setAttribute('width', '34');
          rect.setAttribute('height', String(H - 22));
          rect.setAttribute('rx', '8');
          rect.setAttribute('fill', 'rgba(16, 185, 129, 0.16)');
          rect.setAttribute('stroke', 'rgba(16, 185, 129, 0.65)');
          rect.setAttribute('stroke-width', '1.5');
          svg.insertBefore(rect, svg.firstChild);
        }
      } catch {
        // Ignore if getAbsoluteX unavailable
      }
    });

    const phGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    phGroup.setAttribute('class', 'staff-live-playhead');
    phGroup.style.display = activeSvgX !== null ? '' : 'none';
    if (activeSvgX !== null) {
      phGroup.setAttribute('transform', `translate(${(activeSvgX + 5).toFixed(2)}, 0)`);
    }

    const phLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    phLine.setAttribute('x1', '0');
    phLine.setAttribute('y1', '14');
    phLine.setAttribute('x2', '0');
    phLine.setAttribute('y2', String(H - 12));
    phLine.setAttribute('stroke', '#e5392e');
    phLine.setAttribute('stroke-width', '2.6');
    phLine.setAttribute('stroke-linecap', 'round');
    phLine.setAttribute('opacity', '0.88');
    phGroup.appendChild(phLine);

    const phHead = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    phHead.setAttribute('points', '-6,10 6,10 0,19');
    phHead.setAttribute('fill', '#e5392e');
    phGroup.appendChild(phHead);

    svg.appendChild(phGroup);
  }
}

/**
 * Smoothly glide the live playhead cursor & horizontal SVG translation at 60 FPS
 * so the VexFlow five-line staff moves continuously in lockstep with the music & Taiko highway!
 */
export function updateStaffPlayhead(container, layout, curSvgX, anchorPx = 124) {
  if (!container || !layout) return;
  const scale = layout.scale || 0.77;
  const ph = container.querySelector('.staff-live-playhead');
  if (ph) {
    ph.style.display = '';
    ph.setAttribute('transform', `translate(${curSvgX.toFixed(2)}, 0)`);
  }
  const curPx = curSvgX * scale;
  const offsetPx = Math.max(0, curPx - anchorPx);
  const svg = container.querySelector('.scrolling-score-svg');
  if (svg) {
    if (container.scrollLeft !== 0) container.scrollLeft = 0;
    svg.style.willChange = 'transform';
    svg.style.transform = `translate3d(${(-offsetPx).toFixed(2)}px, 0, 0)`;
  }
}
