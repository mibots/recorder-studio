import {
  FINGER_META,
  RECORDER_NOTES,
  NOTE_BY_ID,
  getFingering,
  matchFingeringToNote,
  formatNoteLabel,
} from './data/fingerings.js';
import { SONGS, parseCustomScore } from './data/songs.js';
import { Recorder3DScene } from './scene/recorder3D.js';
import { RecorderSynth } from './audio/recorderSynth.js';
import { PitchAnalyzer } from './audio/pitchAnalyzer.js';
import {
  renderSingleNoteStaff,
  computeScoreLayout,
  renderScrollingScore,
} from './ui/staffRenderer.js';
import {
  NoteflightEmbedController,
  parseNoteflightInput,
  buildNoteflightImportUrl,
  loadSavedNoteflightLibrary,
  saveNoteflightLibrary,
} from './ui/noteflightBridge.js';

// ---- Application State ----
const savedNf = loadSavedNoteflightLibrary();

const state = {
  mode: 'learn', // 'learn' | 'quiz' | 'play'
  playSource: 'noteflight', // 'noteflight' | 'builtin'
  system: 'baroque', // 'baroque' | 'german'
  labelMode: 'pitch', // 'pitch' | 'solfege' | 'both'
  selectedNoteId: 'G4',
  manualHoles: [1, 1, 1, 1, 0, 0, 0, 0],
  isBlowing: false,
  muted: false,
  micActive: false,
  micFollow3D: true,
  lastMicFollowNoteId: null,

  // Noteflight library
  nfHost: savedNf.host || 'www.noteflight.com',
  nfScores: savedNf.scores || [],
  activeNfScoreId: null,

  // Quiz state
  quizTargetId: 'E4',
  quizScore: 0,
  quizStreak: 0,
  quizAnswered: false,

  // Play-Along state
  selectedSongId: 'amazing-grace',
  customSong: null,
  speed: 1.0,
  isPlaying: false,
  playNoteIndex: -1,
  playResults: [],
  playNoteStartMs: 0,
  playNoteSamples: [],
  playNoteOnsetMs: null,
};

// ---- Core Engines ----
const synth = new RecorderSynth();
const analyzer = new PitchAnalyzer();

const recorder3D = new Recorder3DScene(
  document.getElementById('recorder-canvas'),
  document.getElementById('pip-canvas'),
  {
    onHoleClick: (holeIndex) => handleToggleHole(holeIndex),
  }
);

const noteflightCtrl = new NoteflightEmbedController(
  document.getElementById('noteflight-embed-container'),
  {
    onStatus: (_status, msg) => {
      const tip = document.getElementById('score-live-tip');
      if (tip) tip.textContent = msg;
    },
  }
);

// ---- DOM References ----
const dom = {
  tabs: document.querySelectorAll('.mode-tab'),
  panels: {
    learn: document.getElementById('panel-learn'),
    quiz: document.getElementById('panel-quiz'),
    play: document.getElementById('panel-play'),
  },
  btnMicQuick: document.getElementById('btn-mic-quick'),
  micBtnLabel: document.getElementById('mic-btn-label'),
  btnMicFollow: document.getElementById('btn-mic-follow'),
  liveBlowHud: document.getElementById('live-blow-hud'),
  hudDetectedNote: document.getElementById('hud-detected-note'),
  hudDetectedHz: document.getElementById('hud-detected-hz'),
  hudPitchBadge: document.getElementById('hud-pitch-badge'),
  hudRmsFill: document.getElementById('hud-rms-fill'),

  btnResetView: document.getElementById('btn-reset-view'),
  btnMute: document.getElementById('btn-mute'),
  btnTransparentBack: document.getElementById('btn-transparent-back'),
  btnPipZoom: document.getElementById('btn-pip-zoom'),
  thumbStateBadge: document.getElementById('thumb-state-badge'),
  btnBlow: document.getElementById('btn-blow'),

  // Noteflight UI
  btnSrcNoteflight: document.getElementById('btn-src-noteflight'),
  btnSrcBuiltin: document.getElementById('btn-src-builtin'),
  noteflightPanel: document.getElementById('noteflight-panel'),
  builtinPlayPanel: document.getElementById('builtin-play-panel'),
  noteflightEmbedContainer: document.getElementById('noteflight-embed-container'),
  btnNfLogin: document.getElementById('btn-nf-login'),
  nfHostInput: document.getElementById('nf-host-input'),
  nfTitleInput: document.getElementById('nf-title-input'),
  nfUrlInput: document.getElementById('nf-url-input'),
  btnNfAdd: document.getElementById('btn-nf-add'),
  nfSavedList: document.getElementById('nf-saved-list'),
  nfImportList: document.getElementById('nf-import-list'),

  // Count-in overlay
  countinOverlay: document.getElementById('countin-overlay'),
  countinPills: document.getElementById('countin-pills'),
  countinCaption: document.getElementById('countin-caption'),

  // Settings
  btnSysBaroque: document.getElementById('btn-sys-baroque'),
  btnSysGerman: document.getElementById('btn-sys-german'),
  btnLblPitch: document.getElementById('btn-lbl-pitch'),
  btnLblSolfege: document.getElementById('btn-lbl-solfege'),
  btnLblBoth: document.getElementById('btn-lbl-both'),

  // Learn
  learnMiniStaff: document.getElementById('learn-mini-staff'),
  learnNoteBadge: document.getElementById('learn-note-badge'),
  learnNoteTitle: document.getElementById('learn-note-title'),
  learnNoteSub: document.getElementById('learn-note-sub'),
  learnBreath: document.getElementById('learn-breath'),
  learnTipBox: document.getElementById('learn-tip-box'),
  noteGrid: document.getElementById('note-grid'),
  leftFingerBtns: document.getElementById('left-finger-btns'),
  rightFingerBtns: document.getElementById('right-finger-btns'),

  // Quiz
  quizScore: document.getElementById('quiz-score'),
  quizStreak: document.getElementById('quiz-streak'),
  quizScope: document.getElementById('quiz-scope'),
  quizMiniStaff: document.getElementById('quiz-mini-staff'),
  quizTargetName: document.getElementById('quiz-target-name'),
  quizTargetSub: document.getElementById('quiz-target-sub'),
  quizFeedback: document.getElementById('quiz-feedback'),
  btnQuizCheck: document.getElementById('btn-quiz-check'),
  btnQuizHint: document.getElementById('btn-quiz-hint'),
  btnQuizNext: document.getElementById('btn-quiz-next'),
  quizLeftBtns: document.getElementById('quiz-left-btns'),
  quizRightBtns: document.getElementById('quiz-right-btns'),

  // Play-Along & Analyzer
  songList: document.getElementById('song-list'),
  customScoreBox: document.getElementById('custom-score-box'),
  customScoreInput: document.getElementById('custom-score-input'),
  btnApplyCustom: document.getElementById('btn-apply-custom'),
  songFocusTip: document.getElementById('song-focus-tip'),
  btnPlayStart: document.getElementById('btn-play-start'),
  btnPlayStop: document.getElementById('btn-play-stop'),
  chkGuideSynth: document.getElementById('chk-guide-synth'),
  chkCountin: document.getElementById('chk-countin'),
  chkMicGrade: document.getElementById('chk-mic-grade'),
  speedButtons: document.querySelectorAll('#speed-selector .seg-btn'),
  scoreDrawer: document.getElementById('score-drawer'),
  scoreActiveTitle: document.getElementById('score-active-title'),
  scoreLiveTip: document.getElementById('score-live-tip'),
  scoreProgressBadge: document.getElementById('score-progress-badge'),
  scoreScrollContainer: document.getElementById('score-scroll-container'),
  playSummary: document.getElementById('play-summary'),
  sumPitch: document.getElementById('sum-pitch'),
  sumRhythm: document.getElementById('sum-rhythm'),
  sumCount: document.getElementById('sum-count'),
  sumComment: document.getElementById('sum-comment'),

  // Live meters
  readoutTarget: document.getElementById('readout-target'),
  readoutTargetHz: document.getElementById('readout-target-hz'),
  readoutActual: document.getElementById('readout-actual'),
  readoutActualHz: document.getElementById('readout-actual-hz'),
  meterPitchText: document.getElementById('meter-pitch-text'),
  meterPitchNeedle: document.getElementById('meter-pitch-needle'),
  meterRhythmText: document.getElementById('meter-rhythm-text'),
  meterRhythmNeedle: document.getElementById('meter-rhythm-needle'),
};

// ---- Helpers ----
function getActiveSong() {
  if (state.selectedSongId === 'custom-score' && state.customSong) {
    return state.customSong;
  }
  return SONGS.find((s) => s.id === state.selectedSongId) || SONGS[0];
}

function getTargetNoteForAnalyzer() {
  if (state.mode === 'play') {
    const song = getActiveSong();
    const ev = song.notes[state.playNoteIndex >= 0 ? state.playNoteIndex : 0];
    return ev ? NOTE_BY_ID[ev.note] : NOTE_BY_ID[state.selectedNoteId];
  }
  if (state.mode === 'quiz') {
    return NOTE_BY_ID[state.quizTargetId];
  }
  return NOTE_BY_ID[state.selectedNoteId];
}

function updateThumbBadge(val) {
  dom.thumbStateBadge.classList.remove('closed', 'half', 'open');
  if (Math.abs(val - 0.5) < 0.1) {
    dom.thumbStateBadge.textContent = '半孔（高音）';
    dom.thumbStateBadge.classList.add('half');
  } else if (val > 0.5) {
    dom.thumbStateBadge.textContent = '按實';
    dom.thumbStateBadge.classList.add('closed');
  } else {
    dom.thumbStateBadge.textContent = '放開';
    dom.thumbStateBadge.classList.add('open');
  }
}

function updateTargetReadout() {
  const target = getTargetNoteForAnalyzer();
  if (!target) return;
  dom.readoutTarget.textContent = formatNoteLabel(target, state.labelMode);
  dom.readoutTargetHz.textContent = `${target.freq.toFixed(1)} Hz`;
}

// ---- Learn Mode Rendering ----
function renderNoteGrid() {
  dom.noteGrid.innerHTML = '';
  RECORDER_NOTES.forEach((note) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'note-btn';
    if (note.grade4Core) btn.classList.add('grade4-core');
    if (note.id === state.selectedNoteId) btn.classList.add('active');
    btn.dataset.noteId = note.id;

    const primary = state.labelMode === 'solfege' ? note.solfege : note.name;
    const secondary = state.labelMode === 'solfege' ? note.name : note.solfege;
    btn.innerHTML = `<span class="nb-main">${primary}</span><span class="nb-sub">${secondary}</span>`;

    btn.addEventListener('click', () => {
      selectNote(note.id, { playSound: true });
    });
    dom.noteGrid.appendChild(btn);
  });
}

function renderFingerButtons(leftContainer, rightContainer) {
  leftContainer.innerHTML = '';
  rightContainer.innerHTML = '';

  FINGER_META.forEach((f) => {
    const val = state.manualHoles[f.id] || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `finger-btn ${f.hand}`;
    if (Math.abs(val - 0.5) < 0.1) btn.classList.add('half');
    else if (val > 0.5) btn.classList.add('closed');

    const statusTag = Math.abs(val - 0.5) < 0.1 ? '半孔' : (val > 0.5 ? '按實' : '放開');
    btn.innerHTML = `<span>${f.label} ${f.name}</span><span class="kbd-badge">${f.id === 0 ? `${statusTag} · ${f.key}` : f.key}</span>`;
    btn.addEventListener('click', () => handleToggleHole(f.id));

    if (f.hand === 'left') leftContainer.appendChild(btn);
    else rightContainer.appendChild(btn);
  });
}

function renderLearnHero() {
  const note = NOTE_BY_ID[state.selectedNoteId];
  renderSingleNoteStaff(dom.learnMiniStaff, note, { labelMode: state.labelMode });

  if (note) {
    dom.learnNoteBadge.textContent = note.grade4New
      ? '★ 小四教材重點新音'
      : (note.grade4Core ? '小四核心音' : '延伸音域');
    dom.learnNoteTitle.textContent = formatNoteLabel(note, state.labelMode);
    dom.learnNoteSub.textContent = `${note.fullLabel} · ${note.solfege} (${note.freq.toFixed(0)} Hz)`;
    dom.learnBreath.textContent = note.breath;
    dom.learnTipBox.textContent = note.tip;
  } else {
    dom.learnNoteBadge.textContent = '自訂按指';
    dom.learnNoteTitle.textContent = '？';
    dom.learnNoteSub.textContent = '未對應標準指法';
    dom.learnBreath.textContent = '--';
    dom.learnTipBox.textContent = '試下調整左／右手按孔，或者點上方音符格查看標準指法！';
  }
}

function selectNote(noteId, { playSound = false } = {}) {
  const note = NOTE_BY_ID[noteId];
  if (!note) return;
  state.selectedNoteId = noteId;
  state.manualHoles = [...getFingering(noteId, state.system)];
  recorder3D.setFingering(state.manualHoles, true);
  updateThumbBadge(state.manualHoles[0]);
  renderNoteGrid();
  renderLearnHero();
  renderFingerButtons(dom.leftFingerBtns, dom.rightFingerBtns);
  updateTargetReadout();

  if (playSound) {
    recorder3D.setBlowing(true);
    synth.playPreview(note.freq, 0.55);
    clearTimeout(selectNote._blowTimer);
    selectNote._blowTimer = setTimeout(() => {
      if (!state.isBlowing) recorder3D.setBlowing(false);
    }, 550);
  }
}

function handleToggleHole(holeIndex) {
  const cur = state.manualHoles[holeIndex] || 0;
  // Hole 0 (Left Thumb) cycles: 0 (open) -> 1 (closed) -> 0.5 (half-hole) -> 0
  if (holeIndex === 0) {
    if (cur === 0) state.manualHoles[0] = 1;
    else if (cur === 1) state.manualHoles[0] = 0.5;
    else state.manualHoles[0] = 0;
  } else {
    state.manualHoles[holeIndex] = cur > 0.5 ? 0 : 1;
  }

  recorder3D.setFingering(state.manualHoles, true);
  updateThumbBadge(state.manualHoles[0]);
  renderFingerButtons(dom.leftFingerBtns, dom.rightFingerBtns);
  renderFingerButtons(dom.quizLeftBtns, dom.quizRightBtns);

  const matched = matchFingeringToNote(state.manualHoles, state.system);
  if (state.mode === 'learn') {
    if (matched) {
      state.selectedNoteId = matched.id;
      renderNoteGrid();
      renderLearnHero();
      updateTargetReadout();
      if (state.isBlowing) synth.startNote(matched.freq, { legato: true });
    } else {
      dom.learnNoteBadge.textContent = '自訂按指';
      dom.learnNoteTitle.textContent = '？';
      dom.learnNoteSub.textContent = '未對應標準高音笛指法';
      dom.learnTipBox.textContent = '呢組按指未對應常用標準音，可以參考上方音符格再微調。';
    }
  } else if (state.mode === 'quiz' && matched && state.isBlowing) {
    synth.startNote(matched.freq, { legato: true });
  }
}

// ---- Quiz Mode ----
function getQuizPool() {
  const scope = dom.quizScope.value;
  if (scope === 'grade4-new') return RECORDER_NOTES.filter((n) => ['D4', 'E4', 'D5', 'E5'].includes(n.id));
  if (scope === 'grade4-core') return RECORDER_NOTES.filter((n) => n.grade4Core);
  return RECORDER_NOTES;
}

function nextQuizQuestion() {
  const pool = getQuizPool();
  let pick = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && pick.id === state.quizTargetId) {
    pick = pool[(pool.indexOf(pick) + 1) % pool.length];
  }
  state.quizTargetId = pick.id;
  state.quizAnswered = false;
  // Reset fingers to open so student builds fingering from scratch
  state.manualHoles = [0, 0, 0, 0, 0, 0, 0, 0];
  recorder3D.setFingering(state.manualHoles, false);
  updateThumbBadge(0);
  renderFingerButtons(dom.quizLeftBtns, dom.quizRightBtns);
  renderQuizPrompt();
  updateTargetReadout();
}

function renderQuizPrompt() {
  const note = NOTE_BY_ID[state.quizTargetId];
  renderSingleNoteStaff(dom.quizMiniStaff, note, { labelMode: state.labelMode, showLabel: false });
  dom.quizTargetName.textContent = formatNoteLabel(note, state.labelMode);
  dom.quizTargetSub.textContent = `${note.fullLabel} · ${note.solfege}`;
  dom.quizFeedback.className = 'quiz-feedback';
  dom.quizFeedback.textContent = '按出正確指法再撳「檢查指法」，或者開啟麥克風直接吹出呢粒音！';
}

function checkQuizFingering() {
  const target = NOTE_BY_ID[state.quizTargetId];
  const expected = getFingering(target.id, state.system);
  let ok = true;
  for (let i = 0; i < 8; i++) {
    if (Math.abs((state.manualHoles[i] || 0) - expected[i]) > 0.05) {
      ok = false;
      break;
    }
  }
  if (ok) {
    markQuizCorrect('指法完全正確！');
  } else {
    state.quizStreak = 0;
    dom.quizStreak.textContent = '0';
    dom.quizFeedback.className = 'quiz-feedback wrong';
    dom.quizFeedback.textContent = `仲差少少！留意背面 0 號拇指（${expected[0] === 0.5 ? '半孔' : expected[0] ? '按實' : '放開'}）同各手指位置，或者撳「顯示提示」。`;
  }
}

function markQuizCorrect(reason) {
  if (state.quizAnswered) return;
  state.quizAnswered = true;
  state.quizScore += 1;
  state.quizStreak += 1;
  dom.quizScore.textContent = String(state.quizScore);
  dom.quizStreak.textContent = String(state.quizStreak);

  const target = NOTE_BY_ID[state.quizTargetId];
  state.manualHoles = [...getFingering(target.id, state.system)];
  recorder3D.setFingering(state.manualHoles, true);
  updateThumbBadge(state.manualHoles[0]);
  renderFingerButtons(dom.quizLeftBtns, dom.quizRightBtns);

  dom.quizFeedback.className = 'quiz-feedback correct';
  dom.quizFeedback.textContent = `✓ ${reason} 正係 ${target.fullLabel} (${target.name})！`;
  synth.playPreview(target.freq, 0.5);
}

// ---- Play-Along & Live Pitch/Rhythm Analyzer ----
let currentLayout = null;
let playbackTimers = [];

function renderSongList() {
  dom.songList.innerHTML = '';
  const allEntries = [
    ...SONGS,
    {
      id: 'custom-score',
      title: '自訂課堂樂譜',
      subtitle: '老師／學生自行輸入音名與拍數',
      difficulty: '自訂',
    },
  ];

  allEntries.forEach((s) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `song-card ${state.selectedSongId === s.id ? 'active' : ''}`;
    btn.innerHTML = `
      <div>
        <span class="song-card-title">${s.title}</span>
        <span class="song-card-sub">${s.subtitle}</span>
      </div>
      <span class="song-diff">${s.difficulty}</span>
    `;
    btn.addEventListener('click', () => {
      stopPlayback();
      state.selectedSongId = s.id;
      if (s.id === 'custom-score' && !state.customSong) {
        state.customSong = parseCustomScore(dom.customScoreInput.value);
      }
      dom.customScoreBox.classList.toggle('hidden', s.id !== 'custom-score');
      renderSongList();
      loadSelectedSong();
    });
    dom.songList.appendChild(btn);
  });
}

function loadSelectedSong() {
  const song = getActiveSong();
  state.playNoteIndex = -1;
  state.playResults = [];
  currentLayout = computeScoreLayout(song);
  dom.songFocusTip.textContent = song.focusTip;
  dom.scoreActiveTitle.textContent = `${song.title}（${song.defaultBpm} BPM）`;
  dom.scoreLiveTip.textContent = song.focusTip;
  dom.scoreProgressBadge.textContent = `0 / ${song.notes.length} 音`;
  dom.playSummary.classList.add('hidden');
  renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
    labelMode: state.labelMode,
    activeIndex: -1,
    results: [],
  });
  // Preview first note fingering on 3D recorder
  if (song.notes[0]) {
    const firstHoles = getFingering(song.notes[0].note, state.system);
    recorder3D.setFingering(firstHoles, false);
    updateThumbBadge(firstHoles[0]);
  }
  updateTargetReadout();
}

function clearPlaybackTimers() {
  playbackTimers.forEach((id) => clearTimeout(id));
  playbackTimers = [];
}

function finalizeCurrentNoteEvaluation(noteIndex) {
  if (noteIndex < 0 || !state.micActive || !dom.chkMicGrade.checked) return;
  const samples = state.playNoteSamples;
  if (!samples.length) {
    state.playResults[noteIndex] = { status: 'wrong', cents: 0, rhythmMs: null };
    return;
  }
  // Median cents across samples
  const sortedCents = samples.map((s) => s.cents).sort((a, b) => a - b);
  const medianCents = sortedCents[Math.floor(sortedCents.length / 2)];

  let status = 'ok';
  if (Math.abs(medianCents) <= 30) status = 'ok';
  else if (Math.abs(medianCents) <= 80) status = medianCents > 0 ? 'sharp' : 'flat';
  else status = 'wrong';

  const rhythmMs = state.playNoteOnsetMs !== null
    ? Math.round(state.playNoteOnsetMs - state.playNoteStartMs)
    : 0;

  state.playResults[noteIndex] = { status, cents: medianCents, rhythmMs };
}

async function startPlayback() {
  stopPlayback();
  const song = getActiveSong();
  if (!song || !song.notes.length) return;

  // Auto-start mic if user ticked 麥克風評分
  if (dom.chkMicGrade.checked && !state.micActive) {
    await toggleMic(true);
  }

  state.isPlaying = true;
  state.playResults = [];
  state.playNoteIndex = -1;
  dom.btnPlayStart.disabled = true;
  dom.btnPlayStop.disabled = false;
  dom.playSummary.classList.add('hidden');
  dom.scoreDrawer.classList.remove('hidden');

  const beatMs = (60000 / song.defaultBpm) / state.speed;
  let offsetMs = 0;

  // Classroom Count-in ("① 點笛 → ② 點笛 → ③ 點笛 → ① 點笛 → ② 吸氣")
  if (dom.chkCountin.checked) {
    const steps = song.countInMode === 'pickup-3-4'
      ? [
          { label: '① 點笛', accent: true, breath: false },
          { label: '② 點笛', accent: false, breath: false },
          { label: '③ 點笛', accent: false, breath: false },
          { label: '① 點笛', accent: true, breath: false },
          { label: '② 吸氣', accent: false, breath: true },
        ]
      : [
          { label: '① 點笛', accent: true, breath: false },
          { label: '② 點笛', accent: false, breath: false },
          { label: '③ 點笛', accent: false, breath: false },
          { label: '④ 吸氣', accent: false, breath: true },
        ];

    dom.countinOverlay.classList.remove('hidden');
    dom.countinPills.innerHTML = steps
      .map((st, idx) => `<span class="countin-pill ${st.breath ? 'breath' : ''}" id="ci-pill-${idx}">${st.label}</span>`)
      .join('');
    dom.countinCaption.textContent = '留意領袖以左手食指點笛打拍子，吸氣後一齊吹奏！';

    steps.forEach((st, idx) => {
      const t = setTimeout(() => {
        if (!state.isPlaying) return;
        steps.forEach((_, j) => {
          const el = document.getElementById(`ci-pill-${j}`);
          if (el) el.classList.toggle('active', j === idx);
        });
        if (st.breath) {
          synth.playBreathCue();
          dom.countinCaption.textContent = '吸氣！準備下一拍一齊吹奏～';
        } else {
          synth.playTap(st.accent);
        }
      }, offsetMs);
      playbackTimers.push(t);
      offsetMs += beatMs;
    });

    const hideTimer = setTimeout(() => {
      dom.countinOverlay.classList.add('hidden');
    }, offsetMs);
    playbackTimers.push(hideTimer);
  }

  // Schedule each note in the song
  song.notes.forEach((ev, idx) => {
    const noteObj = NOTE_BY_ID[ev.note];
    const durMs = ev.beats * beatMs;

    const startTimer = setTimeout(() => {
      if (!state.isPlaying) return;
      if (idx > 0) finalizeCurrentNoteEvaluation(idx - 1);

      state.playNoteIndex = idx;
      state.playNoteStartMs = performance.now();
      state.playNoteSamples = [];
      state.playNoteOnsetMs = null;

      if (noteObj) {
        const holes = getFingering(noteObj.id, state.system);
        recorder3D.setFingering(holes, true);
        recorder3D.setBlowing(true);
        updateThumbBadge(holes[0]);

        if (dom.chkGuideSynth.checked) {
          const isLegato = ev.tongue === '-' || Boolean(ev.slurEnd);
          synth.startNote(noteObj.freq, { legato: isLegato, volume: 0.34 });
        }
      }

      dom.scoreProgressBadge.textContent = `${idx + 1} / ${song.notes.length} 音`;
      dom.scoreLiveTip.textContent = ev.tip || song.focusTip;
      updateTargetReadout();

      renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
        labelMode: state.labelMode,
        activeIndex: idx,
        results: state.playResults,
      });

      // Keep active note smoothly scrolled into view
      const item = currentLayout.items[idx];
      if (item) {
        const targetScroll = Math.max(0, item.x - dom.scoreScrollContainer.clientWidth * 0.38);
        dom.scoreScrollContainer.scrollLeft = targetScroll;
      }
    }, offsetMs);
    playbackTimers.push(startTimer);

    // Slight breath gap before next note unless slurred
    if (!ev.slurStart) {
      const releaseTimer = setTimeout(() => {
        if (!state.isPlaying) return;
        if (dom.chkGuideSynth.checked) synth.stopNote(false);
        recorder3D.setBlowing(false);
      }, offsetMs + Math.max(80, durMs - (ev.breathAfter ? 140 : 45)));
      playbackTimers.push(releaseTimer);
    }

    offsetMs += durMs;
  });

  // End of song
  const endTimer = setTimeout(() => {
    if (!state.isPlaying) return;
    finalizeCurrentNoteEvaluation(song.notes.length - 1);
    finishPlayback();
  }, offsetMs + 60);
  playbackTimers.push(endTimer);
}

function finishPlayback() {
  const song = getActiveSong();
  clearPlaybackTimers();
  synth.stopNote(false);
  recorder3D.setBlowing(false);
  dom.countinOverlay.classList.add('hidden');
  state.isPlaying = false;
  state.playNoteIndex = -1;
  dom.btnPlayStart.disabled = false;
  dom.btnPlayStop.disabled = true;

  renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
    labelMode: state.labelMode,
    activeIndex: -1,
    results: state.playResults,
  });

  // Show evaluation summary if mic grading was active
  const graded = state.playResults.filter(Boolean);
  if (graded.length > 0) {
    const pitchOk = graded.filter((r) => r.status === 'ok').length;
    const rhythmOk = graded.filter((r) => r.rhythmMs === null || Math.abs(r.rhythmMs) <= 180).length;
    const pitchPct = Math.round((pitchOk / graded.length) * 100);
    const rhythmPct = Math.round((rhythmOk / graded.length) * 100);

    dom.sumPitch.textContent = `${pitchPct}%`;
    dom.sumRhythm.textContent = `${rhythmPct}%`;
    dom.sumCount.textContent = String(graded.length);

    if (pitchPct >= 80 && rhythmPct >= 80) {
      dom.sumComment.textContent = '表現非常出色！音準同入拍都好穩，可以試下加快速度或者挑戰下一首！';
    } else if (pitchPct >= 55) {
      dom.sumComment.textContent = '唔錯喎！睇下五線譜上面標示 ↑（偏高）或 ↓（偏低）嘅音，留意低音放輕氣息、高音按實半孔再練一次。';
    } else {
      dom.sumComment.textContent = '建議先較慢去 0.6x 或 0.8x 練習，逐粒音對好 3D 手指位置同背面 0 號拇指孔，好快就會順手！';
    }
    dom.playSummary.classList.remove('hidden');
  }
}

function stopPlayback() {
  clearPlaybackTimers();
  synth.stopNote(true);
  recorder3D.setBlowing(false);
  dom.countinOverlay.classList.add('hidden');
  state.isPlaying = false;
  state.playNoteIndex = -1;
  dom.btnPlayStart.disabled = false;
  dom.btnPlayStop.disabled = true;
}

// ---- Microphone Live Loop (Real-Time Blown-Note Detection) ----
async function toggleMic(forceOn = null) {
  const wantOn = forceOn !== null ? forceOn : !state.micActive;
  if (wantOn) {
    try {
      await analyzer.start();
      state.micActive = true;
      dom.btnMicQuick.classList.add('active');
      dom.micBtnLabel.textContent = '即時偵測中';
      dom.liveBlowHud.classList.remove('hidden');
      dom.chkMicGrade.checked = true;
    } catch (err) {
      alert('無法啟動麥克風，請確認瀏覽器已允許存取麥克風權限。');
      dom.chkMicGrade.checked = false;
    }
  } else {
    analyzer.stop();
    state.micActive = false;
    state.lastMicFollowNoteId = null;
    dom.btnMicQuick.classList.remove('active');
    dom.micBtnLabel.textContent = '即時偵測吹音';
    dom.liveBlowHud.classList.add('hidden');
    dom.hudDetectedNote.textContent = '--';
    dom.hudDetectedHz.textContent = '等待吹奏…';
    dom.hudPitchBadge.textContent = '收音中';
    dom.hudPitchBadge.className = 'hud-badge';
    dom.hudRmsFill.style.width = '0%';
    dom.readoutActual.textContent = '--';
    dom.readoutActual.classList.add('muted');
    dom.readoutActualHz.textContent = '未收音';
    dom.meterPitchText.textContent = '--';
    dom.meterPitchText.className = 'meter-status';
    dom.meterPitchNeedle.style.left = '50%';
    dom.meterRhythmText.textContent = '--';
    dom.meterRhythmText.className = 'meter-status';
    dom.meterRhythmNeedle.style.left = '50%';
    if (!state.isBlowing && !state.isPlaying) recorder3D.setBlowing(false);
  }
}

let quizMicHoldFrames = 0;

function micAnalysisLoop() {
  requestAnimationFrame(micAnalysisLoop);
  if (!state.micActive) return;

  // In Noteflight mode or free Learn mode with micFollow3D, judge pitch against the nearest blown note
  const isGuidedEvaluation = (state.mode === 'play' && state.playSource === 'builtin' && state.isPlaying) || state.mode === 'quiz';
  const target = isGuidedEvaluation ? getTargetNoteForAnalyzer() : null;
  const sample = analyzer.sample(target);

  // Update breath RMS volume bar smoothly
  const rmsPct = Math.min(100, Math.round((sample.rms || 0) * 650));
  dom.hudRmsFill.style.width = `${rmsPct}%`;

  if (!sample.active || !sample.freq || !sample.note) {
    quizMicHoldFrames = 0;
    if (!state.isBlowing && !state.isPlaying) recorder3D.setBlowing(false);
    return;
  }

  const noteLabel = formatNoteLabel(sample.note, state.labelMode);

  // Compute accuracy status when free-blowing (against nearest note)
  let status = sample.status;
  if (!target) {
    if (Math.abs(sample.cents) <= 22) status = 'ok';
    else status = sample.cents > 0 ? 'sharp' : 'flat';
  }

  // Update Live Blown-Note HUD on 3D Viewport
  dom.hudDetectedNote.textContent = noteLabel;
  dom.hudDetectedHz.textContent = `${sample.freq.toFixed(1)} Hz`;
  const hudBadgeMap = {
    ok: `✓ 音準 (${sample.cents >= 0 ? '+' : ''}${sample.cents} 音分)`,
    sharp: `↑ 偏高 (+${sample.cents} 音分)`,
    flat: `↓ 偏低 (${sample.cents} 音分)`,
    wrong: `× 偏離 (${sample.note.name})`,
  };
  dom.hudPitchBadge.textContent = hudBadgeMap[status] || '--';
  dom.hudPitchBadge.className = `hud-badge ${status}`;

  // Update Bottom Analyzer Actual Readout
  dom.readoutActual.textContent = noteLabel;
  dom.readoutActual.classList.remove('muted');
  dom.readoutActualHz.textContent = `${sample.freq.toFixed(1)} Hz`;

  // Update Pitch Meter (-50..+50 cents mapped to 5%..95%)
  const clampedCents = Math.max(-50, Math.min(50, sample.cents));
  const pct = 50 + (clampedCents / 50) * 45;
  dom.meterPitchNeedle.style.left = `${pct}%`;

  const statusTextMap = {
    ok: `✓ 準 (${sample.cents >= 0 ? '+' : ''}${sample.cents} 音分)`,
    sharp: `↑ 偏高 (+${sample.cents} 音分)`,
    flat: `↓ 偏低 (${sample.cents} 音分)`,
    wrong: `× 疑似錯音 (${sample.note.name})`,
  };
  dom.meterPitchText.textContent = statusTextMap[status] || '--';
  dom.meterPitchText.className = `meter-status ${status}`;

  // Live 3D Fingering Sync when blowing real recorder (in Learn or Noteflight mode!)
  if (state.micFollow3D && !isGuidedEvaluation) {
    recorder3D.setBlowing(true);
    if (sample.note.id !== state.lastMicFollowNoteId) {
      state.lastMicFollowNoteId = sample.note.id;
      const holes = getFingering(sample.note.id, state.system);
      state.manualHoles = [...holes];
      recorder3D.setFingering(holes, true);
      updateThumbBadge(holes[0]);
      if (state.mode === 'learn') {
        state.selectedNoteId = sample.note.id;
        renderNoteGrid();
        renderLearnHero();
        renderFingerButtons(dom.leftFingerBtns, dom.rightFingerBtns);
      }
      dom.readoutTarget.textContent = noteLabel;
      dom.readoutTargetHz.textContent = `${sample.note.freq.toFixed(1)} Hz`;
    }
  }

  // Play-Along live recording (Built-in interactive score)
  if (state.mode === 'play' && state.playSource === 'builtin' && state.isPlaying && state.playNoteIndex >= 0) {
    state.playNoteSamples.push({ cents: sample.cents, status });

    if (state.playNoteOnsetMs === null && (sample.isOnset || state.playNoteSamples.length === 1)) {
      state.playNoteOnsetMs = sample.timestampMs;
      const diffMs = Math.round(state.playNoteOnsetMs - state.playNoteStartMs);
      const clampedMs = Math.max(-250, Math.min(250, diffMs));
      dom.meterRhythmNeedle.style.left = `${50 + (clampedMs / 250) * 45}%`;

      if (Math.abs(diffMs) <= 130) {
        dom.meterRhythmText.textContent = `✓ 準 (${diffMs >= 0 ? '+' : ''}${diffMs} ms)`;
        dom.meterRhythmText.className = 'meter-status ok';
      } else if (diffMs > 0) {
        dom.meterRhythmText.textContent = `偏慢 (+${diffMs} ms)`;
        dom.meterRhythmText.className = 'meter-status sharp';
      } else {
        dom.meterRhythmText.textContent = `偏快 (${diffMs} ms)`;
        dom.meterRhythmText.className = 'meter-status flat';
      }
    }
  }

  // Quiz mode: blow the right note into the mic for ~10 frames to auto-pass!
  if (state.mode === 'quiz' && !state.quizAnswered && status === 'ok') {
    quizMicHoldFrames += 1;
    if (quizMicHoldFrames >= 10) {
      markQuizCorrect('麥克風偵測到你吹得好準！');
      quizMicHoldFrames = 0;
    }
  } else {
    quizMicHoldFrames = 0;
  }
}

// ---- Noteflight Account & Library Handlers ----
function setPlaySource(source) {
  stopPlayback();
  state.playSource = source;
  const isNf = source === 'noteflight';

  dom.btnSrcNoteflight.classList.toggle('active', isNf);
  dom.btnSrcBuiltin.classList.toggle('active', !isNf);
  dom.noteflightPanel.classList.toggle('hidden', !isNf);
  dom.builtinPlayPanel.classList.toggle('hidden', isNf);

  dom.scoreScrollContainer.classList.toggle('hidden', isNf);
  dom.noteflightEmbedContainer.classList.toggle('hidden', !isNf);

  if (isNf) {
    renderNoteflightLibrary();
    renderNoteflightImportButtons();
    if (state.activeNfScoreId) {
      const entry = state.nfScores.find((s) => s.scoreId === state.activeNfScoreId);
      if (entry) openNoteflightScore(entry);
    } else if (state.nfScores.length > 0) {
      openNoteflightScore(state.nfScores[0]);
    } else {
      dom.scoreActiveTitle.textContent = 'Noteflight 戶口樂譜';
      dom.scoreLiveTip.textContent = '請先喺右側登入 Noteflight 戶口並貼上你的樂譜網址／ID，或一鍵匯入小四教材！';
      dom.scoreProgressBadge.textContent = 'Noteflight';
      dom.noteflightEmbedContainer.innerHTML = '<div class="nf-embed-placeholder">尚未選擇 Noteflight 樂譜 — 請喺右側貼上你的 Noteflight 樂譜網址，或按下方一鍵匯入小四教材到你的戶口。</div>';
    }
  } else {
    noteflightCtrl.unmount();
    renderSongList();
    loadSelectedSong();
  }
  recorder3D.resize();
}

function openNoteflightScore(entry) {
  state.activeNfScoreId = entry.scoreId;
  dom.scoreActiveTitle.textContent = `${entry.title}（Noteflight）`;
  dom.scoreProgressBadge.textContent = 'Noteflight';
  renderNoteflightLibrary();
  noteflightCtrl.mount(entry.scoreId, entry.host || state.nfHost);
}

function renderNoteflightLibrary() {
  dom.nfSavedList.innerHTML = '';
  if (!state.nfScores.length) {
    dom.nfSavedList.innerHTML = '<p class="nf-empty-hint">暫時未有已綁定嘅 Noteflight 樂譜。你可以先按下方「一鍵匯入小四教材到 Noteflight」存入自己戶口，再貼上該譜網址。</p>';
    return;
  }

  state.nfScores.forEach((item) => {
    const row = document.createElement('div');
    row.className = `song-card ${state.activeNfScoreId === item.scoreId ? 'active' : ''}`;
    row.innerHTML = `
      <div style="flex:1; min-width:0; cursor:pointer;">
        <span class="song-card-title">${item.title}</span>
        <span class="song-card-sub">${item.host} · ${item.scoreId.slice(0, 12)}…</span>
      </div>
      <button type="button" class="nf-del-btn" title="移除">移除</button>
    `;

    row.firstElementChild.addEventListener('click', () => openNoteflightScore(item));
    row.querySelector('.nf-del-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      state.nfScores = state.nfScores.filter((s) => s.scoreId !== item.scoreId);
      if (state.activeNfScoreId === item.scoreId) {
        state.activeNfScoreId = null;
        noteflightCtrl.unmount();
      }
      saveNoteflightLibrary({ host: state.nfHost, scores: state.nfScores });
      renderNoteflightLibrary();
    });

    dom.nfSavedList.appendChild(row);
  });
}

function renderNoteflightImportButtons() {
  dom.nfImportList.innerHTML = '';
  const baseUrl = new URL('./', window.location.href).href;
  SONGS.forEach((song) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nf-import-btn';
    btn.textContent = `↗ 匯入《${song.title}》`;
    btn.addEventListener('click', () => {
      const host = (dom.nfHostInput.value || 'www.noteflight.com').trim();
      const xmlUrl = `${baseUrl}scores/${song.id}.musicxml`;
      const launchUrl = buildNoteflightImportUrl(xmlUrl, host);
      window.open(launchUrl, '_blank', 'noopener');
    });
    dom.nfImportList.appendChild(btn);
  });
}

// ---- Mode Switching & Event Wiring ----
function setMode(mode) {
  stopPlayback();
  state.mode = mode;

  dom.tabs.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  Object.entries(dom.panels).forEach(([k, el]) => {
    el.classList.toggle('active', k === mode);
  });

  dom.scoreDrawer.classList.toggle('hidden', mode !== 'play');
  recorder3D.resize();

  if (mode === 'learn') {
    selectNote(state.selectedNoteId, { playSound: false });
  } else if (mode === 'quiz') {
    nextQuizQuestion();
  } else if (mode === 'play') {
    setPlaySource(state.playSource);
  }
}

function setSystem(sys) {
  state.system = sys;
  dom.btnSysBaroque.classList.toggle('active', sys === 'baroque');
  dom.btnSysGerman.classList.toggle('active', sys === 'german');
  if (state.mode === 'learn') {
    selectNote(state.selectedNoteId, { playSound: false });
  } else if (state.mode === 'play' && state.playSource === 'builtin') {
    loadSelectedSong();
  }
}

function setLabelMode(mode) {
  state.labelMode = mode;
  dom.btnLblPitch.classList.toggle('active', mode === 'pitch');
  dom.btnLblSolfege.classList.toggle('active', mode === 'solfege');
  dom.btnLblBoth.classList.toggle('active', mode === 'both');
  renderNoteGrid();
  renderLearnHero();
  if (state.mode === 'quiz') renderQuizPrompt();
  if (state.mode === 'play' && state.playSource === 'builtin') loadSelectedSong();
  updateTargetReadout();
}

// Blow button (Mouse / Touch / Space)
function startBlowing() {
  if (state.isBlowing) return;
  state.isBlowing = true;
  dom.btnBlow.classList.add('blowing');
  recorder3D.setBlowing(true);
  const matched = matchFingeringToNote(state.manualHoles, state.system);
  if (matched) synth.startNote(matched.freq, { legato: false });
}

function stopBlowing() {
  if (!state.isBlowing) return;
  state.isBlowing = false;
  dom.btnBlow.classList.remove('blowing');
  recorder3D.setBlowing(false);
  synth.stopNote(false);
}

// Bind all UI controls
dom.tabs.forEach((tab) => {
  tab.addEventListener('click', () => setMode(tab.dataset.mode));
});

dom.btnSysBaroque.addEventListener('click', () => setSystem('baroque'));
dom.btnSysGerman.addEventListener('click', () => setSystem('german'));
dom.btnLblPitch.addEventListener('click', () => setLabelMode('pitch'));
dom.btnLblSolfege.addEventListener('click', () => setLabelMode('solfege'));
dom.btnLblBoth.addEventListener('click', () => setLabelMode('both'));

dom.btnMicQuick.addEventListener('click', () => toggleMic());
dom.btnMicFollow.addEventListener('click', () => {
  state.micFollow3D = !state.micFollow3D;
  dom.btnMicFollow.classList.toggle('active', state.micFollow3D);
  dom.btnMicFollow.textContent = state.micFollow3D ? '吹音連動指法：開' : '吹音連動指法：關';
});

dom.btnResetView.addEventListener('click', () => recorder3D.resetView());
dom.btnMute.addEventListener('click', () => {
  state.muted = !state.muted;
  synth.setMuted(state.muted);
  dom.btnMute.textContent = state.muted ? '聲音：靜音' : '聲音：開';
  dom.btnMute.classList.toggle('active', state.muted);
});

dom.btnTransparentBack.addEventListener('click', () => {
  const next = !recorder3D.transparentBack;
  recorder3D.setTransparentBack(next);
  dom.btnTransparentBack.classList.toggle('active', next);
});

dom.btnPipZoom.addEventListener('click', () => {
  const next = !recorder3D.pipZoomed;
  recorder3D.setPipZoomed(next);
  dom.btnPipZoom.classList.toggle('active', next);
});

dom.btnBlow.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  startBlowing();
});
window.addEventListener('pointerup', stopBlowing);
window.addEventListener('pointercancel', stopBlowing);

// Noteflight controls
dom.nfHostInput.value = state.nfHost;
dom.btnSrcNoteflight.addEventListener('click', () => setPlaySource('noteflight'));
dom.btnSrcBuiltin.addEventListener('click', () => setPlaySource('builtin'));

dom.btnNfLogin.addEventListener('click', () => {
  const host = (dom.nfHostInput.value || 'www.noteflight.com').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  state.nfHost = host;
  saveNoteflightLibrary({ host: state.nfHost, scores: state.nfScores });
  window.open(`https://${host}/login`, '_blank', 'noopener');
});

dom.btnNfAdd.addEventListener('click', () => {
  const host = (dom.nfHostInput.value || 'www.noteflight.com').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const parsed = parseNoteflightInput(dom.nfUrlInput.value, host);
  if (!parsed) {
    alert('請貼上有效的 Noteflight 樂譜網址（例如 https://www.noteflight.com/scores/view/...）或 Score ID。');
    return;
  }
  const title = dom.nfTitleInput.value.trim() || `Noteflight 樂譜 ${state.nfScores.length + 1}`;
  state.nfHost = parsed.host;
  const existingIdx = state.nfScores.findIndex((s) => s.scoreId === parsed.scoreId);
  const entry = { title, scoreId: parsed.scoreId, host: parsed.host };
  if (existingIdx >= 0) state.nfScores[existingIdx] = entry;
  else state.nfScores.unshift(entry);

  saveNoteflightLibrary({ host: state.nfHost, scores: state.nfScores });
  dom.nfTitleInput.value = '';
  dom.nfUrlInput.value = '';
  openNoteflightScore(entry);
});

// Quiz buttons
dom.quizScope.addEventListener('change', nextQuizQuestion);
dom.btnQuizCheck.addEventListener('click', checkQuizFingering);
dom.btnQuizNext.addEventListener('click', nextQuizQuestion);
dom.btnQuizHint.addEventListener('click', () => {
  const target = NOTE_BY_ID[state.quizTargetId];
  state.manualHoles = [...getFingering(target.id, state.system)];
  recorder3D.setFingering(state.manualHoles, true);
  updateThumbBadge(state.manualHoles[0]);
  renderFingerButtons(dom.quizLeftBtns, dom.quizRightBtns);
  dom.quizFeedback.className = 'quiz-feedback';
  dom.quizFeedback.textContent = `提示：${target.tip}`;
});

// Play-Along buttons
dom.btnPlayStart.addEventListener('click', startPlayback);
dom.btnPlayStop.addEventListener('click', stopPlayback);
dom.btnApplyCustom.addEventListener('click', () => {
  const parsed = parseCustomScore(dom.customScoreInput.value);
  if (!parsed) {
    alert('無法解析音符，請使用例如：D:1 G:2 B:0.5~ G:0.5 A:1');
    return;
  }
  state.customSong = parsed;
  loadSelectedSong();
});

dom.speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.speed = parseFloat(btn.dataset.speed) || 1.0;
    dom.speedButtons.forEach((b) => b.classList.toggle('active', b === btn));
  });
});

// Keyboard shortcuts: V F D S (Left 0-3), J K L ; (Right 4-7), Space (Blow)
const KEY_TO_HOLE = { v: 0, f: 1, d: 2, s: 3, j: 4, k: 5, l: 6, ';': 7 };
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    startBlowing();
    return;
  }
  const hole = KEY_TO_HOLE[e.key.toLowerCase()];
  if (typeof hole === 'number' && !e.repeat) {
    handleToggleHole(hole);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') stopBlowing();
});

// ---- Initial Boot ----
selectNote('D4', { playSound: false }); // Start on Grade 4 featured new note D!
micAnalysisLoop();
