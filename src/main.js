import {
  FINGER_META,
  RECORDER_NOTES,
  NOTE_BY_ID,
  getFingering,
  matchFingeringToNote,
  formatNoteLabel,
} from './data/fingerings.js';
import { GRADES, SONGS, parseCustomScore } from './data/songs.js';
import { Recorder3DScene } from './scene/recorder3D.js';
import { RecorderSynth } from './audio/recorderSynth.js';
import { PitchAnalyzer } from './audio/pitchAnalyzer.js';
import {
  renderSingleNoteStaff,
  computeScoreLayout,
  renderScrollingScore,
} from './ui/staffRenderer.js';
import { TaikoGameLane } from './ui/taikoLane.js';
import {
  MASCOTS,
  getLevelInfo,
  getMascotById,
  getGradeMascot,
  loadAllProfiles,
  getActiveProfile,
  setActiveProfileId,
  loginOrCreateProfile,
  addPracticeRecord,
  getSongBestForActiveProfile,
  getGradeLeaderboard,
} from './utils/studentProfiles.js';

// ---- Application State ----
const state = {
  grade: 'p4', // 'p3' | 'p4' | 'p5' | 'p6'
  mode: 'learn', // 'learn' | 'quiz' | 'play'
  playView: 'taiko', // 'taiko' | 'staff'
  playSessionMode: 'demo', // 'demo' | 'grade'
  system: 'baroque', // 'baroque' | 'german'
  labelMode: 'pitch', // 'pitch' | 'solfege' | 'both'
  selectedNoteId: 'G4',
  manualHoles: [1, 1, 1, 1, 0, 0, 0, 0],
  isBlowing: false,
  muted: false,
  micActive: false,
  micFollow3D: true,
  lastMicFollowNoteId: null,
  selectedMascotId: 'bear',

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

const taikoLane = new TaikoGameLane(document.getElementById('taiko-canvas'));

// ---- DOM References ----
const dom = {
  tabs: document.querySelectorAll('.mode-tab'),
  panels: {
    learn: document.getElementById('panel-learn'),
    quiz: document.getElementById('panel-quiz'),
    play: document.getElementById('panel-play'),
  },
  brandMascot: document.getElementById('brand-mascot'),
  gradeSubtitle: document.getElementById('grade-subtitle'),
  gradePills: document.querySelectorAll('.grade-pill'),
  btnStudentProfile: document.getElementById('btn-student-profile'),
  profileChipText: document.getElementById('profile-chip-text'),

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

  // Play-Along, Taiko & Analyzer
  songList: document.getElementById('song-list'),
  customScoreBox: document.getElementById('custom-score-box'),
  customScoreInput: document.getElementById('custom-score-input'),
  btnApplyCustom: document.getElementById('btn-apply-custom'),
  songFocusTip: document.getElementById('song-focus-tip'),
  btnPlayDemo: document.getElementById('btn-play-demo'),
  btnPlayGrade: document.getElementById('btn-play-grade'),
  btnPlayStop: document.getElementById('btn-play-stop'),
  chkCountin: document.getElementById('chk-countin'),
  chkMetronome: document.getElementById('chk-metronome'),
  speedButtons: document.querySelectorAll('#speed-selector .seg-btn'),
  btnViewTaiko: document.getElementById('btn-view-taiko'),
  btnViewStaff: document.getElementById('btn-view-staff'),
  taikoLaneWrap: document.getElementById('taiko-lane-wrap'),
  scoreDrawer: document.getElementById('score-drawer'),
  scoreActiveTitle: document.getElementById('score-active-title'),
  scoreLiveTip: document.getElementById('score-live-tip'),
  scoreProgressBadge: document.getElementById('score-progress-badge'),
  scoreScrollContainer: document.getElementById('score-scroll-container'),
  playSummary: document.getElementById('play-summary'),
  sumRank: document.getElementById('sum-rank'),
  sumScore: document.getElementById('sum-score'),
  sumPitch: document.getElementById('sum-pitch'),
  sumCombo: document.getElementById('sum-combo'),
  sumComment: document.getElementById('sum-comment'),
  sumXpBanner: document.getElementById('sum-xp-banner'),

  // Student Modal
  studentModal: document.getElementById('student-modal'),
  btnModalClose: document.getElementById('btn-modal-close'),
  modalLoginView: document.getElementById('modal-login-view'),
  modalHistoryView: document.getElementById('modal-history-view'),
  stuGradeSelect: document.getElementById('stu-grade-select'),
  stuNameInput: document.getElementById('stu-name-input'),
  mascotPicker: document.getElementById('mascot-picker'),
  quickProfilesWrap: document.getElementById('quick-profiles-wrap'),
  quickProfilesList: document.getElementById('quick-profiles-list'),
  btnStuLoginSubmit: document.getElementById('btn-stu-login-submit'),
  btnStuGuest: document.getElementById('btn-stu-guest'),
  histMascot: document.getElementById('hist-mascot'),
  histName: document.getElementById('hist-name'),
  histGradeBadge: document.getElementById('hist-grade-badge'),
  histXpFill: document.getElementById('hist-xp-fill'),
  histXpText: document.getElementById('hist-xp-text'),
  btnStuLogout: document.getElementById('btn-stu-logout'),
  histRecordsList: document.getElementById('hist-records-list'),

  // Full-Grade Leaderboard Modal
  btnLeaderboard: document.getElementById('btn-leaderboard'),
  leaderboardModal: document.getElementById('leaderboard-modal'),
  btnLbClose: document.getElementById('btn-lb-close'),
  lbTabs: document.querySelectorAll('.lb-tab'),
  lbPodium: document.getElementById('lb-podium'),
  lbList: document.getElementById('lb-list'),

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

function getSongsForCurrentGrade() {
  return SONGS.filter((s) => s.grade === state.grade);
}

function renderSongList() {
  dom.songList.innerHTML = '';
  const gradeSongs = getSongsForCurrentGrade();
  if (!gradeSongs.some((s) => s.id === state.selectedSongId) && state.selectedSongId !== 'custom-score') {
    state.selectedSongId = gradeSongs[0]?.id || SONGS[0].id;
  }

  const allEntries = [
    ...gradeSongs,
    {
      id: 'custom-score',
      title: '自訂課堂樂譜',
      subtitle: '老師／學生自行輸入音名與拍數',
      difficulty: '自訂',
    },
  ];

  const STAR_MAP = { '小三入門': '★☆☆☆☆', '基礎暖身': '★★☆☆☆', '指法專練': '★★★☆☆', '小四核心': '★★★☆☆', '小四解難': '★★★★☆', '小五預留': '★★★★☆', '小六預留': '★★★★★', '自訂': '★ 自訂' };

  allEntries.forEach((s) => {
    const best = getSongBestForActiveProfile(s.id);
    const stars = STAR_MAP[s.difficulty] || '★★★☆☆';
    const bestHtml = best ? `<span class="taiko-best-pill">最佳 ${best.rank} · ${best.score}</span>` : '';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `song-card taiko-card ${state.selectedSongId === s.id ? 'active' : ''}`;
    btn.innerHTML = `
      <div>
        <span class="song-card-title">${s.title}${bestHtml}</span>
        <span class="song-card-sub">${s.subtitle}</span>
        <span class="taiko-stars">${stars}</span>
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
  taikoLane.loadSong(song, state.labelMode);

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
  if (noteIndex < 0) return;
  if (state.playSessionMode !== 'grade') {
    taikoLane.recordJudgment(noteIndex, 'demo');
    return;
  }
  if (!state.micActive) return;

  const samples = state.playNoteSamples;
  if (!samples.length) {
    state.playResults[noteIndex] = { status: 'wrong', cents: 0, rhythmMs: null };
    taikoLane.recordJudgment(noteIndex, 'wrong', 0, 0);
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
  taikoLane.recordJudgment(noteIndex, status, medianCents, rhythmMs);
}

/**
 * Start Play-Along in either:
 *  - 'demo':  🎧 示範吹奏 (Synthesizer melody + 3D hands + Taiko/Staff playhead)
 *  - 'grade': 🎤 自己吹奏評分 (Live mic grading + Count-in + Metronome + Taiko judgments + Save record)
 */
async function startPlayback(sessionMode = 'demo') {
  stopPlayback();
  const song = getActiveSong();
  if (!song || !song.notes.length) return;

  state.playSessionMode = sessionMode;
  const isGradeMode = sessionMode === 'grade';

  // In Self-Play Grading mode, automatically activate microphone!
  if (isGradeMode && !state.micActive) {
    const ok = await toggleMic(true);
    if (!ok) return;
  }

  state.isPlaying = true;
  state.playResults = [];
  state.playNoteIndex = -1;
  dom.btnPlayDemo.disabled = true;
  dom.btnPlayGrade.disabled = true;
  dom.btnPlayStop.disabled = false;
  dom.playSummary.classList.add('hidden');
  dom.scoreDrawer.classList.remove('hidden');

  const beatMs = (60000 / song.defaultBpm) / state.speed;
  let offsetMs = 0;
  let countInBeats = 0;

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
    countInBeats = steps.length;

    dom.countinOverlay.classList.remove('hidden');
    dom.countinPills.innerHTML = steps
      .map((st, idx) => `<span class="countin-pill ${st.breath ? 'breath' : ''}" id="ci-pill-${idx}">${st.label}</span>`)
      .join('');
    dom.countinCaption.textContent = isGradeMode
      ? '🎤 預備自己吹奏評分！跟住點笛數拍，吸氣後開始～'
      : '🎧 示範吹奏即將開始，留意 3D 第一視角手指轉換！';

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

  // Launch smooth 60fps Taiko Game Lane synced to exact beat timeline!
  taikoLane.start({ mode: sessionMode, speed: state.speed, countInBeats });

  // Schedule gentle metronome beat clicks during Self-Play Grading if checked
  const totalSongBeats = song.notes.reduce((sum, n) => sum + n.beats, 0);
  if (isGradeMode && dom.chkMetronome.checked) {
    const beatsPerBar = song.timeSig?.[0] || 4;
    for (let b = 0; b < Math.ceil(totalSongBeats); b++) {
      const mt = setTimeout(() => {
        if (!state.isPlaying) return;
        synth.playTap(b % beatsPerBar === 0);
      }, offsetMs + b * beatMs);
      playbackTimers.push(mt);
    }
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

        // Only play synth melody in Demo Play mode (keep Self-Play Grading clean for mic!)
        if (!isGradeMode) {
          const isLegato = ev.tongue === '-' || Boolean(ev.slurEnd);
          synth.startNote(noteObj.freq, { legato: isLegato, volume: 0.34 });
          taikoLane.recordJudgment(idx, 'demo');
        }
      }

      dom.scoreProgressBadge.textContent = `${idx + 1} / ${song.notes.length} 音`;
      dom.scoreLiveTip.textContent = ev.tip || song.focusTip;
      updateTargetReadout();

      if (state.playView === 'staff') {
        renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
          labelMode: state.labelMode,
          activeIndex: idx,
          results: state.playResults,
        });
        const item = currentLayout.items[idx];
        if (item) {
          const targetScroll = Math.max(0, item.x - dom.scoreScrollContainer.clientWidth * 0.38);
          dom.scoreScrollContainer.scrollLeft = targetScroll;
        }
      }
    }, offsetMs);
    playbackTimers.push(startTimer);

    // Slight breath gap before next note unless slurred
    if (!ev.slurStart) {
      const releaseTimer = setTimeout(() => {
        if (!state.isPlaying) return;
        if (!isGradeMode) synth.stopNote(false);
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
  taikoLane.stop();
  synth.stopNote(false);
  recorder3D.setBlowing(false);
  dom.countinOverlay.classList.add('hidden');
  state.isPlaying = false;
  state.playNoteIndex = -1;
  dom.btnPlayDemo.disabled = false;
  dom.btnPlayGrade.disabled = false;
  dom.btnPlayStop.disabled = true;

  renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
    labelMode: state.labelMode,
    activeIndex: -1,
    results: state.playResults,
  });

  // Show evaluation summary & save record if Self-Play Grading mode was used
  const graded = state.playResults.filter(Boolean);
  if (state.playSessionMode === 'grade' && graded.length > 0) {
    const pitchOk = graded.filter((r) => r.status === 'ok').length;
    const pitchPct = Math.round((pitchOk / graded.length) * 100);
    const rank = taikoLane.getRank();

    dom.sumRank.textContent = rank;
    dom.sumScore.textContent = String(taikoLane.score);
    dom.sumPitch.textContent = `${pitchPct}%`;
    dom.sumCombo.textContent = String(taikoLane.maxCombo);

    if (rank === 'S' || rank === 'A') {
      dom.sumComment.textContent = '🌟 太叻喇！音準同節拍都非常出色，你已經係小小牧人笛達人！';
    } else if (rank === 'B') {
      dom.sumComment.textContent = '👏 唔錯喎！留意五線譜／太鼓上面 ↑（偏高）或 ↓（偏低）嘅音，再試一次拎 S 級！';
    } else {
      dom.sumComment.textContent = '💪 繼續加油！先撳「🎧 示範吹奏」並較慢去 0.6x 或 0.8x 熟習指法，好快就會大幅進步！';
    }
    dom.playSummary.classList.remove('hidden');

    // Save practice record & award XP to logged-in student's profile (if logged in)
    const activeStu = getActiveProfile();
    if (activeStu) {
      const xpRes = addPracticeRecord({
        songId: song.id,
        songTitle: song.title,
        grade: state.grade,
        rank,
        score: taikoLane.score,
        pitchPct,
        maxCombo: taikoLane.maxCombo,
      });
      refreshStudentProfileUI();
      renderSongList();
      if (xpRes) {
        dom.sumXpBanner.classList.remove('hidden');
        dom.sumXpBanner.textContent = xpRes.leveledUp
          ? `🎉 恭喜升級！獲得 +${xpRes.earnedXp} EXP，升上 Lv.${xpRes.newLevel} ${xpRes.newTitle}！`
          : `✨ 獲得 +${xpRes.earnedXp} EXP！已計入全級排行榜！`;
      }
    } else {
      dom.sumXpBanner.classList.remove('hidden');
      dom.sumXpBanner.textContent = '💡 按頂部「👤 登入 / 紀錄」登入即可儲 EXP 升級並登上全級排行榜！';
    }
  }
}

function stopPlayback() {
  clearPlaybackTimers();
  taikoLane.stop();
  synth.stopNote(true);
  recorder3D.setBlowing(false);
  dom.countinOverlay.classList.add('hidden');
  state.isPlaying = false;
  state.playNoteIndex = -1;
  dom.btnPlayDemo.disabled = false;
  dom.btnPlayGrade.disabled = false;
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
      dom.micBtnLabel.textContent = '偵測中';
      dom.liveBlowHud.classList.remove('hidden');
      return true;
    } catch (err) {
      alert('無法啟動麥克風，請確認瀏覽器已允許存取麥克風權限。');
      return false;
    }
  } else {
    analyzer.stop();
    state.micActive = false;
    state.lastMicFollowNoteId = null;
    dom.btnMicQuick.classList.remove('active');
    dom.micBtnLabel.textContent = '即時吹音';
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
    return false;
  }
}

let quizMicHoldFrames = 0;

function micAnalysisLoop() {
  requestAnimationFrame(micAnalysisLoop);
  if (!state.micActive) return;

  // Judge pitch against target note during Self-Play Grading or Quiz; otherwise against nearest blown note
  const isGuidedEvaluation = (state.mode === 'play' && state.isPlaying && state.playSessionMode === 'grade') || state.mode === 'quiz';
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

  // Live 3D Fingering Sync when blowing real recorder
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

  // Play-Along live recording (Self-Play Grading)
  if (state.mode === 'play' && state.isPlaying && state.playSessionMode === 'grade' && state.playNoteIndex >= 0) {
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

// ---- Grade Switching (P3–P6) & View Switching (Taiko / VexFlow Staff) ----
function setGrade(gradeId) {
  stopPlayback();
  state.grade = gradeId;
  const g = GRADES.find((x) => x.id === gradeId) || GRADES[1];

  dom.gradePills.forEach((p) => p.classList.toggle('active', p.dataset.grade === gradeId));
  dom.gradeSubtitle.textContent = `${g.label} · ${g.subtitle}`;

  // Update brand mascot if guest (logged-in student keeps their chosen mascot!)
  const activeStu = getActiveProfile();
  const mascot = activeStu ? getMascotById(activeStu.mascotId) : getGradeMascot(gradeId);
  dom.brandMascot.innerHTML = mascot.svg;

  if (state.mode === 'play') {
    renderSongList();
    loadSelectedSong();
  }
}

function setPlayView(view) {
  state.playView = view;
  const isTaiko = view === 'taiko';
  dom.btnViewTaiko.classList.toggle('active', isTaiko);
  dom.btnViewStaff.classList.toggle('active', !isTaiko);
  dom.taikoLaneWrap.classList.toggle('hidden', !isTaiko);
  dom.scoreScrollContainer.classList.toggle('hidden', isTaiko);

  if (!isTaiko) {
    const song = getActiveSong();
    renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
      labelMode: state.labelMode,
      activeIndex: state.playNoteIndex,
      results: state.playResults,
    });
  }
  recorder3D.resize();
}

// ---- Optional Student Profile, Leveling & Practice History Modal ----
function refreshStudentProfileUI() {
  const stu = getActiveProfile();
  if (stu) {
    const lv = getLevelInfo(stu.xp || 0);
    const m = getMascotById(stu.mascotId);
    dom.brandMascot.innerHTML = m.svg;
    dom.btnStudentProfile.classList.add('logged-in');
    dom.profileChipText.textContent = `${stu.name} · Lv.${lv.level}`;
  } else {
    const m = getGradeMascot(state.grade);
    dom.brandMascot.innerHTML = m.svg;
    dom.btnStudentProfile.classList.remove('logged-in');
    dom.profileChipText.textContent = '👤 登入 / 紀錄';
  }
}

function renderMascotPicker() {
  dom.mascotPicker.innerHTML = '';
  MASCOTS.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mascot-opt ${state.selectedMascotId === m.id ? 'active' : ''}`;
    btn.innerHTML = `${m.svg}<span>${m.name}</span>`;
    btn.addEventListener('click', () => {
      state.selectedMascotId = m.id;
      renderMascotPicker();
    });
    dom.mascotPicker.appendChild(btn);
  });
}

function openStudentModal() {
  const stu = getActiveProfile();
  dom.studentModal.classList.remove('hidden');

  if (stu) {
    dom.modalLoginView.classList.add('hidden');
    dom.modalHistoryView.classList.remove('hidden');

    const m = getMascotById(stu.mascotId);
    const g = GRADES.find((x) => x.id === stu.grade) || GRADES[1];
    const lv = getLevelInfo(stu.xp || 0);
    const records = stu.records || [];

    dom.histMascot.innerHTML = m.svg;
    dom.histName.textContent = `${stu.name}  ${lv.badge} Lv.${lv.level} ${lv.title}`;
    dom.histGradeBadge.textContent = `${g.label} · 總分 ${stu.totalScore || 0} · 完成 ${records.length} 次評分`;
    dom.histXpFill.style.width = `${lv.pct}%`;
    dom.histXpText.textContent = lv.xpToNext > 0 ? `${lv.xp} EXP (差 ${lv.xpToNext} 升級)` : `${lv.xp} EXP (滿級!)`;

    if (!records.length) {
      dom.histRecordsList.innerHTML = '<p class="modal-note">仲未有吹笛評分紀錄！去「跟著吹」按 <strong>🎤 自己吹奏評分</strong>，吹完就會自動獲得 EXP 升級並登上全級排行榜！</p>';
    } else {
      dom.histRecordsList.innerHTML = records.map((r) => `
        <div class="hist-row">
          <span class="hist-rank">${r.rank}</span>
          <div style="flex:1;">
            <strong>${r.songTitle}</strong>
            <div style="color:#64748b; font-size:11px;">${r.dateStr} · 音準 ${r.pitchPct}% · 連擊 ${r.maxCombo} · +${r.earnedXp || 0} EXP</div>
          </div>
          <strong style="font-family:monospace; color:#047857;">${r.score} 分</strong>
        </div>
      `).join('');
    }
  } else {
    dom.modalHistoryView.classList.add('hidden');
    dom.modalLoginView.classList.remove('hidden');
    dom.stuGradeSelect.value = state.grade;
    renderMascotPicker();

    const all = loadAllProfiles();
    if (all.length > 0) {
      dom.quickProfilesWrap.classList.remove('hidden');
      dom.quickProfilesList.innerHTML = '';
      all.slice(0, 6).forEach((p) => {
        const lv = getLevelInfo(p.xp || 0);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'quick-stu-btn';
        b.textContent = `${p.name} (Lv.${lv.level})`;
        b.addEventListener('click', () => {
          setActiveProfileId(p.id);
          setGrade(p.grade);
          refreshStudentProfileUI();
          openStudentModal();
        });
        dom.quickProfilesList.appendChild(b);
      });
    } else {
      dom.quickProfilesWrap.classList.add('hidden');
    }
  }
}

function closeStudentModal() {
  dom.studentModal.classList.add('hidden');
}

// ---- Full-Grade Leaderboard Modal (全級排行榜) ----
function renderLeaderboardForGrade(gradeId) {
  dom.lbTabs.forEach((t) => t.classList.toggle('active', t.dataset.lbGrade === gradeId));
  const entries = getGradeLeaderboard(gradeId);
  const top3 = entries.slice(0, 3);
  const medals = ['🥇', '🥈', '🥉'];

  // Podium order: 2nd, 1st, 3rd (if 3 exist)
  const podiumOrder = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;
  const podiumRanks = top3.length === 3 ? [2, 1, 3] : top3.map((_, i) => i + 1);

  dom.lbPodium.innerHTML = podiumOrder.map((entry, idx) => {
    const rankNum = podiumRanks[idx];
    const m = getMascotById(entry.mascotId);
    const lv = getLevelInfo(entry.xp);
    return `
      <div class="podium-item rank-${rankNum}">
        <span class="podium-medal">${medals[rankNum - 1]}</span>
        <div>${m.svg}</div>
        <span class="podium-name">${entry.name}${entry.isMe ? ' (我)' : ''}</span>
        <span class="podium-lv">${lv.badge} Lv.${lv.level} ${lv.title}</span>
        <span class="podium-score">${entry.totalScore.toLocaleString()} 分</span>
      </div>
    `;
  }).join('');

  dom.lbList.innerHTML = entries.map((entry, idx) => {
    const lv = getLevelInfo(entry.xp);
    return `
      <div class="lb-row ${entry.isMe ? 'is-me' : ''}">
        <span class="lb-num">${idx + 1}</span>
        <div style="flex:1;">
          <strong>${entry.name}${entry.isMe ? ' (你)' : ''}</strong>
          <span style="color:#64748b; font-size:11px; margin-left:6px;">${lv.badge} Lv.${lv.level} ${lv.title} · ${entry.xp} EXP</span>
        </div>
        <span class="hist-rank">${entry.bestRank}</span>
        <strong style="font-family:monospace; color:#047857; min-width:66px; text-align:right;">${entry.totalScore.toLocaleString()}</strong>
      </div>
    `;
  }).join('');
}

function openLeaderboardModal() {
  dom.leaderboardModal.classList.remove('hidden');
  renderLeaderboardForGrade(state.grade);
}

function closeLeaderboardModal() {
  dom.leaderboardModal.classList.add('hidden');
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
    renderSongList();
    loadSelectedSong();
    setPlayView(state.playView);
  }
}

function setSystem(sys) {
  state.system = sys;
  dom.btnSysBaroque.classList.toggle('active', sys === 'baroque');
  dom.btnSysGerman.classList.toggle('active', sys === 'german');
  if (state.mode === 'learn') {
    selectNote(state.selectedNoteId, { playSound: false });
  } else if (state.mode === 'play') {
    loadSelectedSong();
  }
}

function setLabelMode(mode) {
  state.labelMode = mode;
  dom.btnLblPitch.classList.toggle('active', mode === 'pitch');
  dom.btnLblSolfege.classList.toggle('active', mode === 'solfege');
  dom.btnLblBoth.classList.toggle('active', mode === 'both');
  taikoLane.setLabelMode(mode);
  renderNoteGrid();
  renderLearnHero();
  if (state.mode === 'quiz') renderQuizPrompt();
  if (state.mode === 'play') loadSelectedSong();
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

dom.gradePills.forEach((pill) => {
  pill.addEventListener('click', () => setGrade(pill.dataset.grade));
});

dom.btnViewTaiko.addEventListener('click', () => setPlayView('taiko'));
dom.btnViewStaff.addEventListener('click', () => setPlayView('staff'));

dom.btnLeaderboard.addEventListener('click', openLeaderboardModal);
dom.btnLbClose.addEventListener('click', closeLeaderboardModal);
dom.leaderboardModal.addEventListener('click', (e) => {
  if (e.target === dom.leaderboardModal) closeLeaderboardModal();
});
dom.lbTabs.forEach((tab) => {
  tab.addEventListener('click', () => renderLeaderboardForGrade(tab.dataset.lbGrade));
});

dom.btnStudentProfile.addEventListener('click', openStudentModal);
dom.btnModalClose.addEventListener('click', closeStudentModal);
dom.btnStuGuest.addEventListener('click', closeStudentModal);
dom.studentModal.addEventListener('click', (e) => {
  if (e.target === dom.studentModal) closeStudentModal();
});

dom.btnStuLoginSubmit.addEventListener('click', () => {
  const name = dom.stuNameInput.value.trim();
  if (!name) {
    alert('請輸入班別及姓名（例如：4A 陳小明），或者按「免登入直接吹奏」！');
    return;
  }
  const grade = dom.stuGradeSelect.value;
  loginOrCreateProfile({ name, grade, mascotId: state.selectedMascotId });
  setGrade(grade);
  refreshStudentProfileUI();
  closeStudentModal();
});

dom.btnStuLogout.addEventListener('click', () => {
  setActiveProfileId(null);
  refreshStudentProfileUI();
  openStudentModal();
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
  dom.btnMicFollow.textContent = state.micFollow3D ? '連動：開' : '連動：關';
});

dom.btnResetView.addEventListener('click', () => recorder3D.resetView());
dom.btnMute.addEventListener('click', () => {
  state.muted = !state.muted;
  synth.setMuted(state.muted);
  dom.btnMute.textContent = state.muted ? '聲：靜音' : '聲：開';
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

// Play-Along separated Demo vs Self-Play Grading buttons
dom.btnPlayDemo.addEventListener('click', () => startPlayback('demo'));
dom.btnPlayGrade.addEventListener('click', () => startPlayback('grade'));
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
const existingStu = getActiveProfile();
setGrade(existingStu ? existingStu.grade : 'p4');
refreshStudentProfileUI();
selectNote('D4', { playSound: false }); // Start on Grade 4 featured new note D!
micAnalysisLoop();
