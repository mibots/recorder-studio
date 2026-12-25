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
import { TaikoAudioEngine } from './audio/taikoAudio.js';
import {
  renderSingleNoteStaff,
  computeScoreLayout,
  renderScrollingScore,
  updateStaffPlayhead,
} from './ui/staffRenderer.js';
import { TaikoGameLane } from './ui/taikoLane.js';
import {
  getLevelInfo,
  getMascotById,
  getGradeMascot,
  getSession,
  logoutSession,
  loginStudentFromRoster,
  loginStudentWithCredentials,
  loginTeacher,
  isTeacherLoggedIn,
  getRosterForGrade,
  getActiveStudent,
  addPracticeRecord,
  getSongBestForActiveProfile,
  getSongChampion,
  recordSongChampionIfHigher,
  getGradeLeaderboard,
  getTeacherAnalytics,
} from './utils/studentProfiles.js';

// ---- Application State ----
const state = {
  screen: 'portal', // 'portal' | 'studio'
  portalStep: 'grade', // 'grade' | 'mode' | 'songs'
  grade: 'p4', // 'p3' | 'p4' | 'p5' | 'p6'
  termFilter: 'all', // 'all' | '上學期' | '下學期'
  mode: 'learn', // 'learn' | 'quiz' | 'play'
  learnSubTab: '3d', // '3d' | 'chart'
  playSessionMode: 'demo', // 'demo' | 'grade'
  system: 'baroque', // 'baroque' | 'german'
  labelMode: 'pitch', // 'pitch' | 'solfege' | 'both'
  staffZoom: 1.0,
  selectedNoteId: 'G4',
  manualHoles: [1, 1, 1, 1, 0, 0, 0, 0],
  isBlowing: false,
  muted: false,
  micActive: false,
  micFollow3D: true,
  lastMicFollowNoteId: null,
  teacherFilterGrade: 'all',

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
const taikoAudio = new TaikoAudioEngine();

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
  // Landing Portal
  portalScreen: document.getElementById('portal-screen'),
  studioShell: document.getElementById('studio-shell'),
  portalStepGrade: document.getElementById('portal-step-grade'),
  portalStepMode: document.getElementById('portal-step-mode'),
  portalStepSongs: document.getElementById('portal-step-songs'),
  portalGradeCards: document.querySelectorAll('[data-portal-grade]'),
  portalModeCards: document.querySelectorAll('[data-portal-mode]'),
  btnHubBack: document.getElementById('btn-hub-back'),
  btnSongsBack: document.getElementById('btn-songs-back'),
  hubMascot: document.getElementById('hub-mascot'),
  hubGradeTitle: document.getElementById('hub-grade-title'),
  hubGradeSub: document.getElementById('hub-grade-sub'),
  songsMascot: document.getElementById('songs-mascot'),
  songsStageTitle: document.getElementById('songs-stage-title'),
  songsPreviewPill: document.getElementById('songs-preview-pill'),
  portalSongBanners: document.getElementById('portal-song-banners'),
  portalTermPills: document.querySelectorAll('#portal-term-filter .term-pill'),
  studioTermPills: document.querySelectorAll('#studio-term-filter .term-pill'),
  ssDiffBadge: document.getElementById('ss-diff-badge'),
  ssTitle: document.getElementById('ss-title'),
  ssSubtitle: document.getElementById('ss-subtitle'),
  ssStars: document.getElementById('ss-stars'),
  ssBpm: document.getElementById('ss-bpm'),
  ssChampion: document.getElementById('ss-champion'),
  ssFocusTip: document.getElementById('ss-focus-tip'),
  ssSpeedBpmHint: document.getElementById('ss-speed-bpm-hint'),
  ssSpeedButtons: document.querySelectorAll('#ss-speed-selector .seg-btn'),
  btnSsDemo: document.getElementById('btn-ss-demo'),
  btnSsGrade: document.getElementById('btn-ss-grade'),
  btnSsEnter: document.getElementById('btn-ss-enter'),
  btnOpenSongSelect: document.getElementById('btn-open-song-select'),
  btnStaffZoomOut: document.getElementById('btn-staff-zoom-out'),
  btnStaffZoomIn: document.getElementById('btn-staff-zoom-in'),
  staffZoomLabel: document.getElementById('staff-zoom-label'),
  btnPortalBgm: document.getElementById('btn-portal-bgm'),
  btnPortalLogin: document.getElementById('btn-portal-login'),
  btnPortalLb: document.getElementById('btn-portal-lb'),
  btnPortalTeacher: document.getElementById('btn-portal-teacher'),
  btnGoHome: document.getElementById('btn-go-home'),

  tabs: document.querySelectorAll('.mode-tab'),
  panels: {
    learn: document.getElementById('panel-learn'),
    quiz: document.getElementById('panel-quiz'),
    play: document.getElementById('panel-play'),
  },
  brandMascot: document.getElementById('brand-mascot'),
  gradeSubtitle: document.getElementById('grade-subtitle'),
  gradePills: document.querySelectorAll('.grade-pill'),
  btnTeacherDash: document.getElementById('btn-teacher-dash'),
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

  // Learn (3D Interactive + Textbook Fingering Chart Sub-Tab)
  learnSubTabs: document.querySelectorAll('.learn-subtab[data-learn-sub]'),
  learnSub3d: document.getElementById('learn-sub-3d'),
  learnSubChart: document.getElementById('learn-sub-chart'),
  chartQuickNotes: document.getElementById('chart-quick-notes'),
  fingeringChartFrame: document.getElementById('fingering-chart-frame'),
  btnChartZoom: document.getElementById('btn-chart-zoom'),
  chartZoomModal: document.getElementById('chart-zoom-modal'),
  btnChartZoomClose: document.getElementById('btn-chart-zoom-close'),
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

  // Play-Along, Dual Staff + Taiko & Analyzer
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
  btnMetroToggle: document.getElementById('btn-metro-toggle'),
  btnMetroPreview: document.getElementById('btn-metro-preview'),
  metroBeatDots: document.getElementById('metro-beat-dots'),
  metroBpmLabel: document.getElementById('metro-bpm-label'),
  speedButtons: document.querySelectorAll('#speed-selector .seg-btn'),
  taikoLaneWrap: document.getElementById('taiko-lane-wrap'),
  scoreDrawer: document.getElementById('score-drawer'),
  scoreActiveTitle: document.getElementById('score-active-title'),
  scoreLiveTip: document.getElementById('score-live-tip'),
  scoreProgressBadge: document.getElementById('score-progress-badge'),
  scoreScrollContainer: document.getElementById('score-scroll-container'),
  btnMusicStand: document.getElementById('btn-music-stand'),
  standQuickBar: document.getElementById('stand-quick-bar'),
  btnStandDemo: document.getElementById('btn-stand-demo'),
  btnStandGrade: document.getElementById('btn-stand-grade'),
  btnStandStop: document.getElementById('btn-stand-stop'),
  btnStandMetro: document.getElementById('btn-stand-metro'),
  standSpeedButtons: document.querySelectorAll('.stand-spd-btn'),
  btnStandSongs: document.getElementById('btn-stand-songs'),
  btnStandExit: document.getElementById('btn-stand-exit'),
  playSummary: document.getElementById('play-summary'),
  sumRank: document.getElementById('sum-rank'),
  sumScore: document.getElementById('sum-score'),
  sumPitch: document.getElementById('sum-pitch'),
  sumCombo: document.getElementById('sum-combo'),
  sumComment: document.getElementById('sum-comment'),
  sumXpBanner: document.getElementById('sum-xp-banner'),

  // Roster Login & Student History Modal
  studentModal: document.getElementById('student-modal'),
  btnModalClose: document.getElementById('btn-modal-close'),
  modalLoginView: document.getElementById('modal-login-view'),
  modalHistoryView: document.getElementById('modal-history-view'),
  btnRoleStudent: document.getElementById('btn-role-student'),
  btnRoleTeacher: document.getElementById('btn-role-teacher'),
  loginStudentPane: document.getElementById('login-student-pane'),
  loginTeacherPane: document.getElementById('login-teacher-pane'),
  stuUsernameInput: document.getElementById('stu-username-input'),
  stuPasswordInput: document.getElementById('stu-password-input'),
  teacherPassInput: document.getElementById('teacher-pass-input'),
  btnStuLoginSubmit: document.getElementById('btn-stu-login-submit'),
  btnStuGuest: document.getElementById('btn-stu-guest'),
  btnTeacherLoginSubmit: document.getElementById('btn-teacher-login-submit'),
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
  lbTabs: document.querySelectorAll('.lb-tab[data-lb-grade]'),
  lbPodium: document.getElementById('lb-podium'),
  lbList: document.getElementById('lb-list'),

  // Teacher Analytics Dashboard Modal
  teacherModal: document.getElementById('teacher-modal'),
  btnTeacherClose: document.getElementById('btn-teacher-close'),
  btnTeacherLogout: document.getElementById('btn-teacher-logout'),
  btnExportCsv: document.getElementById('btn-export-csv'),
  tdGradeTabs: document.querySelectorAll('.lb-tab[data-td-grade]'),
  tdKpiRow: document.getElementById('td-kpi-row'),
  tdNotesList: document.getElementById('td-notes-list'),
  tdSongsList: document.getElementById('td-songs-list'),
  tdStudentTbody: document.getElementById('td-student-tbody'),

  // Taiko Post-Song Results Screen Modal
  taikoResultModal: document.getElementById('taiko-result-modal'),
  btnTrClose: document.getElementById('btn-tr-close'),
  btnTrReplay: document.getElementById('btn-tr-replay'),
  btnTrSongs: document.getElementById('btn-tr-songs'),
  trTitle: document.getElementById('tr-title'),
  trClearBadge: document.getElementById('tr-clear-badge'),
  trSoulFill: document.getElementById('tr-soul-fill'),
  trSoulOrb: document.getElementById('tr-soul-orb'),
  trCrownStamp: document.getElementById('tr-crown-stamp'),
  trCrownIcon: document.getElementById('tr-crown-icon'),
  trRankLetter: document.getElementById('tr-rank-letter'),
  trRankTitle: document.getElementById('tr-rank-title'),
  trMascot: document.getElementById('tr-mascot'),
  trComment: document.getElementById('tr-comment'),
  trScore: document.getElementById('tr-score'),
  trCntPerfect: document.getElementById('tr-cnt-perfect'),
  trCntGood: document.getElementById('tr-cnt-good'),
  trCntOff: document.getElementById('tr-cnt-off'),
  trCntMiss: document.getElementById('tr-cnt-miss'),
  trCombo: document.getElementById('tr-combo'),
  trPitch: document.getElementById('tr-pitch'),
  trXpMsg: document.getElementById('tr-xp-msg'),
  trXpLevel: document.getElementById('tr-xp-level'),
  trXpFill: document.getElementById('tr-xp-fill'),
  trChampionBox: document.getElementById('tr-champion-box'),
  trChampionBadge: document.getElementById('tr-champion-badge'),
  trChampionText: document.getElementById('tr-champion-text'),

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

function getPlayableNoteCount(song) {
  if (!song || !Array.isArray(song.notes)) return 0;
  return song.notes.filter((n) => n.note !== 'REST').length;
}

function getTargetNoteForAnalyzer() {
  if (state.mode === 'play') {
    const song = getActiveSong();
    if (state.playNoteIndex >= 0) {
      const ev = song.notes[state.playNoteIndex];
      if (!ev || ev.note === 'REST') return null;
      return NOTE_BY_ID[ev.note] || null;
    }
    const firstPlayable = song.notes.find((n) => n.note !== 'REST');
    return firstPlayable ? NOTE_BY_ID[firstPlayable.note] : NOTE_BY_ID[state.selectedNoteId];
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
  if (state.mode === 'play' && state.playNoteIndex >= 0) {
    const song = getActiveSong();
    const ev = song.notes[state.playNoteIndex];
    if (ev && ev.note === 'REST') {
      dom.readoutTarget.textContent = '休止符';
      dom.readoutTargetHz.textContent = '靜音休止';
      return;
    }
  }
  const target = getTargetNoteForAnalyzer();
  if (!target) return;
  dom.readoutTarget.textContent = formatNoteLabel(target, state.labelMode);
  dom.readoutTargetHz.textContent = `${target.freq.toFixed(1)} Hz`;
}

// ---- Learn Mode Rendering (3D Interactive + Textbook Fingering Chart Sub-Tab) ----
function setLearnSubTab(subTab = '3d') {
  state.learnSubTab = subTab === 'chart' ? 'chart' : '3d';
  if (dom.learnSubTabs) {
    dom.learnSubTabs.forEach((btn) => {
      const isAct = btn.dataset.learnSub === state.learnSubTab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
  }
  if (dom.learnSub3d) dom.learnSub3d.classList.toggle('hidden', state.learnSubTab !== '3d');
  if (dom.learnSubChart) dom.learnSubChart.classList.toggle('hidden', state.learnSubTab !== 'chart');
  if (state.learnSubTab === 'chart') {
    renderChartQuickNotes();
  }
}

function openChartZoomModal() {
  if (dom.chartZoomModal) dom.chartZoomModal.classList.remove('hidden');
}

function closeChartZoomModal() {
  if (dom.chartZoomModal) dom.chartZoomModal.classList.add('hidden');
}

function populateNoteButtons(container) {
  if (!container) return;
  container.innerHTML = '';
  const gradeMeta = GRADES.find((g) => g.id === state.grade);
  const gradeSet = new Set(gradeMeta?.rangeIds || []);
  RECORDER_NOTES.forEach((note) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'note-btn';
    if (gradeSet.has(note.id)) btn.classList.add('grade4-core');
    if (note.id === state.selectedNoteId) btn.classList.add('active');
    btn.dataset.noteId = note.id;

    const primary = state.labelMode === 'solfege' ? note.solfege : note.name;
    const secondary = state.labelMode === 'solfege' ? note.name : note.solfege;
    btn.innerHTML = `<span class="nb-main">${primary}</span><span class="nb-sub">${secondary}</span>`;

    btn.addEventListener('click', () => {
      selectNote(note.id, { playSound: true });
    });
    container.appendChild(btn);
  });
}

function renderNoteGrid() {
  populateNoteButtons(dom.noteGrid);
  populateNoteButtons(dom.chartQuickNotes);
}

function renderChartQuickNotes() {
  populateNoteButtons(dom.chartQuickNotes);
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
  const gradeMeta = GRADES.find((g) => g.id === state.grade);
  const inGrade = gradeMeta?.rangeIds?.includes(note?.id);

  if (note) {
    dom.learnNoteBadge.textContent = inGrade
      ? `★ ${gradeMeta.label} 教材音域`
      : (note.accidental ? '半音／變化音' : '進階延伸音域');
    dom.learnNoteTitle.textContent = formatNoteLabel(note, state.labelMode);
    dom.learnNoteSub.textContent = `${note.fullLabel} · ${note.solfege} (${note.freq.toFixed(0)} Hz)`;
    dom.learnBreath.textContent = note.breath;
    dom.learnTipBox.textContent = note.tip;
  } else {
    dom.learnNoteBadge.textContent = '自訂按指';
    dom.learnNoteTitle.textContent = '？';
    dom.learnNoteSub.textContent = '未對應標準指法';
    dom.learnBreath.textContent = '--';
    dom.learnTipBox.textContent = '請嘗試調整左／右手按孔，或者點上方音符格查看標準指法！';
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
      dom.learnTipBox.textContent = '此組按指未對應常用標準音，可以參考上方音符格或「牧童笛指法圖」再微調。';
    }
  } else if (state.mode === 'quiz' && matched && state.isBlowing) {
    synth.startNote(matched.freq, { legato: true });
  }
}

// ---- Quiz Mode ----
function getQuizPool() {
  const scope = dom.quizScope.value;
  if (scope === 'grade-current') {
    const gradeMeta = GRADES.find((g) => g.id === state.grade);
    const pool = RECORDER_NOTES.filter((n) => gradeMeta?.rangeIds?.includes(n.id));
    if (pool.length > 0) return pool;
  }
  if (scope === 'grade4-new') return RECORDER_NOTES.filter((n) => ['D4', 'E4', 'F#4', 'D5', 'E5'].includes(n.id));
  if (scope === 'grade4-core') return RECORDER_NOTES.filter((n) => ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5'].includes(n.id));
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
  dom.quizFeedback.textContent = '請按出正確指法後點擊「檢查指法」，或者開啟麥克風直接吹奏此音！';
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
    dom.quizFeedback.textContent = `尚欠一點！請留意背面 0 號拇指（${expected[0] === 0.5 ? '半孔' : expected[0] ? '按實' : '放開'}）及各手指位置，或點擊「顯示提示」。`;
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
  dom.quizFeedback.textContent = `✓ ${reason} 正是 ${target.fullLabel} (${target.name})！`;
  synth.playPreview(target.freq, 0.5);
}

// ---- Play-Along & Live Pitch/Rhythm Analyzer ----
let currentLayout = null;
let playbackTimers = [];

const SONG_STAR_MAP = {
  '三上核心': '★☆☆☆☆',
  '三上進階': '★★☆☆☆',
  '三上挑戰': '★★☆☆☆',
  '三下暖身': '★★☆☆☆',
  '三下核心': '★★☆☆☆',
  '三下名曲': '★★★☆☆',
  '四上暖身': '★★☆☆☆',
  '四上專練': '★★★☆☆',
  '四上核心': '★★★☆☆',
  '四上解難': '★★★★☆',
  '四上進階': '★★★☆☆',
  '四上輪奏': '★★★☆☆',
  '四上合奏': '★★★☆☆',
  '四下暖身': '★★★☆☆',
  '四下核心': '★★★☆☆',
  '四下名曲': '★★★★☆',
  '五上核心': '★★★★☆',
  '五上名曲': '★★★★☆',
  '五下暖身': '★★★☆☆',
  '五下名曲': '★★★★☆',
  '五下進階': '★★★★☆',
  '五下輪奏': '★★★★☆',
  '五下合奏': '★★★★★',
  '六上暖身': '★★★★☆',
  '六上核心': '★★★★☆',
  '六上挑戰': '★★★★★',
  '六上名曲': '★★★★★',
  '六下暖身': '★★★★☆',
  '六下核心': '★★★★☆',
  '六下名曲': '★★★★★',
  '六下合奏': '★★★★★',
  '自訂': '★ 自訂',
};

function getSongsForCurrentGrade({ applyTerm = true } = {}) {
  const gradeAll = SONGS.filter((s) => s.grade === state.grade);
  if (!applyTerm || state.termFilter === 'all') return gradeAll;
  const filtered = gradeAll.filter((s) => s.term === state.termFilter);
  return filtered.length ? filtered : gradeAll;
}

function refreshTermFilterUI() {
  const gradeAll = SONGS.filter((s) => s.grade === state.grade);
  const t1Count = gradeAll.filter((s) => s.term === '上學期').length;
  const t2Count = gradeAll.filter((s) => s.term === '下學期').length;

  const updatePills = (pills, withIcons) => {
    if (!pills) return;
    pills.forEach((p) => {
      const t = p.dataset.term;
      p.classList.toggle('active', t === state.termFilter);
      if (t === 'all') {
        p.textContent = withIcons ? `📚 全學年 (${gradeAll.length})` : `全部 (${gradeAll.length})`;
      } else if (t === '上學期') {
        p.textContent = withIcons ? `🌱 上學期 (${t1Count})` : `上學期 (${t1Count})`;
      } else if (t === '下學期') {
        p.textContent = withIcons ? `🍂 下學期 (${t2Count})` : `下學期 (${t2Count})`;
      }
    });
  };
  updatePills(dom.portalTermPills, true);
  updatePills(dom.studioTermPills, false);
}

function setTermFilter(nextTerm = 'all') {
  state.termFilter = ['all', '上學期', '下學期'].includes(nextTerm) ? nextTerm : 'all';
  refreshTermFilterUI();
  const visibleSongs = getSongsForCurrentGrade();
  if (state.selectedSongId !== 'custom-score' && !visibleSongs.some((s) => s.id === state.selectedSongId)) {
    state.selectedSongId = visibleSongs[0]?.id || SONGS[0].id;
    setPlaybackSpeed(1.0);
  }
  if (state.screen === 'portal' && state.portalStep === 'songs') {
    renderPortalSongSelect();
  }
  if (state.screen === 'studio' && state.mode === 'play') {
    renderSongList();
    loadSelectedSong();
  }
}

function renderSongList() {
  refreshTermFilterUI();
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
      term: '',
    },
  ];

  allEntries.forEach((s) => {
    const best = getSongBestForActiveProfile(s.id);
    const champ = getSongChampion(s.id);
    const stars = SONG_STAR_MAP[s.difficulty] || '★★★☆☆';
    const termBadge = s.term
      ? `<span class="song-term-badge ${s.term === '下學期' ? 'term-2' : 'term-1'}">${s.term}</span>`
      : '';
    const bestHtml = best ? `<span class="taiko-best-pill">個人最佳 ${best.rank} · ${best.score}</span>` : '';
    const champHtml = champ
      ? `<div class="taiko-champion-line">👑 最高紀錄：${champ.holderName} · ${champ.score.toLocaleString()} 分 (${champ.rank})</div>`
      : `<div class="taiko-champion-line empty">👑 最高紀錄：虛位以待</div>`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `song-card taiko-card ${state.selectedSongId === s.id ? 'active' : ''}`;
    btn.innerHTML = `
      <div>
        <span class="song-card-title">${termBadge}${s.title}${bestHtml}</span>
        <span class="song-card-sub">${s.subtitle}</span>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;">
          <span class="taiko-stars">${stars}</span>
          ${champHtml}
        </div>
      </div>
      <span class="song-diff">${s.difficulty}</span>
    `;
    btn.addEventListener('click', () => {
      const changedSong = state.selectedSongId !== s.id;
      stopPlayback();
      state.selectedSongId = s.id;
      if (changedSong) setPlaybackSpeed(1.0);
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

function setPlaybackSpeed(nextSpeed = 1.0, { restartIfPlaying = false, updateLivePreview = false } = {}) {
  const spd = Number.isFinite(nextSpeed) && nextSpeed > 0 ? nextSpeed : 1.0;
  state.speed = spd;
  const isDefault = Math.abs(spd - 1.0) < 0.01;

  const syncBtns = (nodeList) => {
    if (!nodeList) return;
    nodeList.forEach((b) => {
      const bSpd = parseFloat(b.dataset.speed) || 1.0;
      b.classList.toggle('active', Math.abs(bSpd - spd) < 0.01);
    });
  };
  syncBtns(dom.speedButtons);
  syncBtns(dom.ssSpeedButtons);
  syncBtns(dom.standSpeedButtons);

  const song = getActiveSong();
  const baseBpm = song?.defaultBpm || 76;
  const effBpm = Math.round(baseBpm * spd);

  if (dom.ssSpeedBpmHint) {
    dom.ssSpeedBpmHint.textContent = isDefault
      ? `預設原速 · ${effBpm} BPM`
      : `${spd.toFixed(1)}x · ${effBpm} BPM`;
  }
  if (dom.scoreActiveTitle && song) {
    dom.scoreActiveTitle.textContent = isDefault
      ? `${song.title}（${effBpm} BPM · 預設速度）`
      : `${song.title}（${effBpm} BPM · ${spd.toFixed(1)}x）`;
  }

  if (updateLivePreview && state.screen === 'portal' && state.portalStep === 'songs' && song) {
    taikoAudio.setPreviewSpeed(spd, song);
    if (!taikoAudio.bgmMuted && dom.songsPreviewPill) {
      const spdTag = isDefault ? '1.0x 預設' : `${spd.toFixed(1)}x`;
      dom.songsPreviewPill.textContent = `🎵 正在試聽：《${song.title}》 · ${effBpm} BPM（${spdTag}）`;
      dom.songsPreviewPill.classList.remove('paused');
    }
  }

  updateMetronomeUI();
  if (standaloneMetroTimer) {
    stopStandaloneMetronome();
    toggleStandaloneMetronome();
  }
  if (restartIfPlaying && state.isPlaying) {
    const modeToRestart = state.playSessionMode || 'demo';
    startPlayback(modeToRestart);
  }
}

function loadSelectedSong() {
  const song = getActiveSong();
  state.playNoteIndex = -1;
  state.playResults = [];
  currentLayout = computeScoreLayout(song);
  taikoLane.loadSong(song, state.labelMode);

  const isDefaultSpd = Math.abs(state.speed - 1.0) < 0.01;
  const effBpm = Math.round((song.defaultBpm || 76) * state.speed);
  const playableCount = getPlayableNoteCount(song);
  dom.songFocusTip.textContent = song.focusTip;
  dom.scoreActiveTitle.textContent = isDefaultSpd
    ? `${song.title}（${effBpm} BPM · 預設速度）`
    : `${song.title}（${effBpm} BPM · ${state.speed.toFixed(1)}x）`;
  dom.scoreLiveTip.textContent = song.focusTip;
  dom.scoreProgressBadge.textContent = `0 / ${playableCount} 音`;
  dom.playSummary.classList.add('hidden');
  renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
    labelMode: state.labelMode,
    activeIndex: -1,
    results: [],
    staffZoom: state.staffZoom,
  });
  dom.scoreScrollContainer.scrollLeft = 0;

  // Preview first playable note fingering on 3D recorder
  const firstPlayable = song.notes.find((n) => n.note !== 'REST');
  if (firstPlayable) {
    const firstHoles = getFingering(firstPlayable.note, state.system);
    recorder3D.setFingering(firstHoles, false);
    updateThumbBadge(firstHoles[0]);
  }
  updateMetronomeUI();
  updateTargetReadout();
}

let staffScrollRafId = null;

function clearPlaybackTimers() {
  playbackTimers.forEach((id) => clearTimeout(id));
  playbackTimers = [];
  if (staffScrollRafId !== null) {
    cancelAnimationFrame(staffScrollRafId);
    staffScrollRafId = null;
  }
}

function finalizeCurrentNoteEvaluation(noteIndex) {
  if (noteIndex < 0) return;
  const song = getActiveSong();
  const ev = song?.notes?.[noteIndex];
  if (!ev || ev.note === 'REST') return;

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

let standaloneMetroTimer = null;
let standaloneMetroBeat = 0;

function updateMetronomeUI() {
  const song = getActiveSong();
  const [beatsPerBar, beatValue] = song?.timeSig || [4, 4];
  const effBpm = Math.round((song?.defaultBpm || 76) * state.speed);

  if (dom.metroBpmLabel) {
    dom.metroBpmLabel.textContent = `${effBpm} BPM · ${beatsPerBar}/${beatValue}`;
  }
  if (dom.metroBeatDots) {
    const isCompound68 = beatsPerBar === 6 && beatValue === 8;
    dom.metroBeatDots.innerHTML = Array.from({ length: beatsPerBar }, (_, i) => {
      const isAccent = i === 0 || (isCompound68 && i === 3);
      return `<span class="metro-dot ${isAccent ? 'accent' : ''}" data-beat="${i}">${i + 1}</span>`;
    }).join('');
  }
}

function pulseMetronomeDot(beatInBar) {
  if (!dom.metroBeatDots) return;
  const dots = dom.metroBeatDots.querySelectorAll('.metro-dot');
  dots.forEach((d, idx) => {
    d.classList.toggle('pulse', idx === beatInBar);
  });
  setTimeout(() => {
    dots.forEach((d) => d.classList.remove('pulse'));
  }, 150);
}

function stopStandaloneMetronome() {
  if (standaloneMetroTimer) {
    clearInterval(standaloneMetroTimer);
    standaloneMetroTimer = null;
  }
  if (dom.btnMetroPreview) {
    dom.btnMetroPreview.classList.remove('running');
    dom.btnMetroPreview.textContent = '🔊 試聽拍子';
  }
}

function toggleStandaloneMetronome() {
  if (standaloneMetroTimer) {
    stopStandaloneMetronome();
    return;
  }
  const song = getActiveSong();
  const [beatsPerBar, beatValue] = song?.timeSig || [4, 4];
  const quarterMs = (60000 / (song?.defaultBpm || 76)) / state.speed;
  const tickMs = quarterMs * (4 / beatValue);
  standaloneMetroBeat = 0;

  if (dom.btnMetroPreview) {
    dom.btnMetroPreview.classList.add('running');
    dom.btnMetroPreview.textContent = '⏹ 停止拍子';
  }

  const tick = () => {
    const b = standaloneMetroBeat % beatsPerBar;
    synth.playTap(b === 0);
    pulseMetronomeDot(b);
    standaloneMetroBeat += 1;
  };
  tick();
  standaloneMetroTimer = setInterval(tick, tickMs);
}

/**
 * Start Play-Along in either:
 *  - 'demo':  🎧 示範吹奏 (Synthesizer melody + 3D hands + Taiko/Staff playhead)
 *  - 'grade': 🎤 自己吹奏評分 (Live mic grading + Count-in + Metronome + Taiko judgments + Save record)
 */
async function startPlayback(sessionMode = 'demo') {
  stopPlayback();
  stopStandaloneMetronome();
  const song = getActiveSong();
  if (!song || !song.notes.length) return;

  state.playSessionMode = sessionMode;
  const isGradeMode = sessionMode === 'grade';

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
  if (dom.btnStandDemo) dom.btnStandDemo.disabled = true;
  if (dom.btnStandGrade) dom.btnStandGrade.disabled = true;
  if (dom.btnStandStop) dom.btnStandStop.disabled = false;
  dom.playSummary.classList.add('hidden');
  dom.scoreDrawer.classList.remove('hidden');

  const [beatsPerBar, beatValue] = song.timeSig || [4, 4];
  const beatMs = (60000 / song.defaultBpm) / state.speed; // quarter-note ms
  const unitMs = beatMs * (4 / beatValue); // 1 pulse unit (eighth in 6/8, quarter in x/4)
  const fullBarQuarterBeats = beatsPerBar * (4 / beatValue);
  let offsetMs = 0;

  // Classroom Count-in adapted to 2/4, 3/4, 4/4, 6/8 & pickup beats!
  if (dom.chkCountin.checked) {
    const NUM_CIRCLES = ['①', '②', '③', '④', '⑤', '⑥'];
    let steps = [];
    if (beatsPerBar === 6 && beatValue === 8) {
      steps = [
        { label: '① 點笛', accent: true, breath: false, durMs: unitMs },
        { label: '② 點笛', accent: false, breath: false, durMs: unitMs },
        { label: '③ 點笛', accent: false, breath: false, durMs: unitMs },
        { label: '④ 點笛', accent: false, breath: false, durMs: unitMs },
        { label: '⑤ 點笛', accent: false, breath: false, durMs: unitMs },
        { label: '⑥ 吸氣', accent: false, breath: true, durMs: unitMs },
      ];
    } else if (song.pickupBeats > 0) {
      // Count 1 full bar + pre-pickup beats in next bar
      const prePickupBeats = Math.max(1, Math.floor(fullBarQuarterBeats - song.pickupBeats + 0.001));
      const remainMs = Math.max(0, (fullBarQuarterBeats - song.pickupBeats) * beatMs);
      for (let i = 0; i < beatsPerBar; i++) {
        steps.push({ label: `${NUM_CIRCLES[i] || i + 1} 點笛`, accent: i === 0, breath: false, durMs: beatMs });
      }
      for (let j = 0; j < prePickupBeats; j++) {
        const isLast = j === prePickupBeats - 1;
        const stepDur = isLast ? Math.max(beatMs * 0.5, remainMs - j * beatMs) : beatMs;
        steps.push({
          label: `${NUM_CIRCLES[j] || j + 1} ${isLast ? '吸氣' : '點笛'}`,
          accent: j === 0,
          breath: isLast,
          durMs: stepDur,
        });
      }
    } else {
      const countLen = beatsPerBar === 2 ? 4 : beatsPerBar;
      for (let i = 0; i < countLen; i++) {
        const isLast = i === countLen - 1;
        steps.push({
          label: `${NUM_CIRCLES[i] || i + 1} ${isLast ? '吸氣' : '點笛'}`,
          accent: i % beatsPerBar === 0,
          breath: isLast,
          durMs: beatMs,
        });
      }
    }

    dom.countinOverlay.classList.remove('hidden');
    dom.countinPills.innerHTML = steps
      .map((st, idx) => `<span class="countin-pill ${st.breath ? 'breath' : ''}" id="ci-pill-${idx}">${st.label}</span>`)
      .join('');
    dom.countinCaption.textContent = isGradeMode
      ? '🎤 準備開始自己吹奏評分！請跟隨點笛數拍，吸氣後開始～'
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
          dom.countinCaption.textContent = '吸氣！準備下一拍一同吹奏～';
        } else {
          synth.playTap(st.accent);
        }
      }, offsetMs);
      playbackTimers.push(t);
      offsetMs += st.durMs;
    });

    const hideTimer = setTimeout(() => {
      dom.countinOverlay.classList.add('hidden');
    }, offsetMs);
    playbackTimers.push(hideTimer);
  }

  const countInBeats = offsetMs / beatMs;
  taikoLane.start({ mode: sessionMode, speed: state.speed, countInBeats });

  // Schedule interactive Metronome Helper across the entire song
  const totalSongQuarterBeats = song.notes.reduce((sum, n) => sum + n.beats, 0);
  const totalUnits = Math.ceil(totalSongQuarterBeats / (4 / beatValue));
  const pickupUnits = song.pickupBeats ? Math.round((fullBarQuarterBeats - song.pickupBeats) / (4 / beatValue)) : 0;
  for (let u = 0; u < totalUnits; u++) {
    const mt = setTimeout(() => {
      if (!state.isPlaying) return;
      const beatInBar = (u + pickupUnits) % beatsPerBar;
      if (dom.chkMetronome.checked) {
        synth.playTap(beatInBar === 0);
        pulseMetronomeDot(beatInBar);
      }
    }, offsetMs + u * unitMs);
    playbackTimers.push(mt);
  }

  const countInMs = offsetMs;
  const noteTimeline = [];
  const totalPlayable = getPlayableNoteCount(song);
  let playedCounter = 0;

  // Schedule each note or rest in the song
  song.notes.forEach((ev, idx) => {
    const isRest = ev.note === 'REST';
    const noteObj = isRest ? null : NOTE_BY_ID[ev.note];
    const durMs = ev.beats * beatMs;
    const myPlayedNum = isRest ? playedCounter : ++playedCounter;
    noteTimeline.push({ idx, startMs: offsetMs, endMs: offsetMs + durMs });

    const startTimer = setTimeout(() => {
      if (!state.isPlaying) return;
      if (idx > 0) finalizeCurrentNoteEvaluation(idx - 1);

      state.playNoteIndex = idx;
      state.playNoteStartMs = performance.now();
      state.playNoteSamples = [];
      state.playNoteOnsetMs = null;

      if (isRest) {
        if (!isGradeMode) synth.stopNote(false);
        recorder3D.setBlowing(false);
      } else if (noteObj) {
        const holes = getFingering(noteObj.id, state.system);
        recorder3D.setFingering(holes, true);
        recorder3D.setBlowing(true);
        updateThumbBadge(holes[0]);

        if (!isGradeMode) {
          const isLegato = ev.tongue === '-' || Boolean(ev.slurEnd) || Boolean(idx > 0 && song.notes[idx - 1]?.tieToNext);
          synth.startNote(noteObj.freq, { legato: isLegato, volume: 0.34 });
          taikoLane.recordJudgment(idx, 'demo');
        }
      }

      dom.scoreProgressBadge.textContent = `${myPlayedNum} / ${totalPlayable} 音`;
      dom.scoreLiveTip.textContent = ev.tip || (isRest ? '休止符：保持安靜並自然換氣預備下一句' : song.focusTip);
      updateTargetReadout();

      renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
        labelMode: state.labelMode,
        activeIndex: idx,
        results: state.playResults,
        staffZoom: state.staffZoom,
      });
      const item = currentLayout.items[idx];
      if (item && typeof item.svgX === 'number') {
        updateStaffPlayhead(dom.scoreScrollContainer, currentLayout, item.svgX + 5, 124);
      }
    }, offsetMs);
    playbackTimers.push(startTimer);

    // Slight breath gap before next note unless slurred or tied
    if (!isRest && !ev.slurStart && !ev.tieToNext) {
      const releaseTimer = setTimeout(() => {
        if (!state.isPlaying) return;
        if (!isGradeMode) synth.stopNote(false);
        recorder3D.setBlowing(false);
      }, offsetMs + Math.max(55, durMs - (ev.breathAfter ? 130 : 38)));
      playbackTimers.push(releaseTimer);
    }

    offsetMs += durMs;
  });

  // Launch continuous 60fps VexFlow staff scroll & playhead cursor vertically synced with Taiko HIT_X (132px)
  const playbackEpoch = performance.now();
  renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
    labelMode: state.labelMode,
    activeIndex: -1,
    results: state.playResults,
    staffZoom: state.staffZoom,
  });

  const tickStaffScroll = () => {
    if (!state.isPlaying) return;
    const elapsed = performance.now() - playbackEpoch;
    const items = currentLayout?.items || [];
    if (items.length > 0) {
      const firstSvgX = (items[0].svgX ?? 116) + 5;
      let curSvgX = firstSvgX;

      if (elapsed < countInMs && countInMs > 0) {
        const p = Math.max(0, Math.min(1, elapsed / countInMs));
        const leadInX = Math.max(24, firstSvgX - 54);
        curSvgX = leadInX + (firstSvgX - leadInX) * p;
      } else {
        let slot = noteTimeline[noteTimeline.length - 1];
        for (let i = 0; i < noteTimeline.length; i++) {
          if (elapsed < noteTimeline[i].endMs) {
            slot = noteTimeline[i];
            break;
          }
        }
        if (slot) {
          const span = Math.max(1, slot.endMs - slot.startMs);
          const frac = Math.max(0, Math.min(1, (elapsed - slot.startMs) / span));
          const x0 = (items[slot.idx]?.svgX ?? 116) + 5;
          const x1 = slot.idx + 1 < items.length
            ? (items[slot.idx + 1].svgX ?? (x0 + 48)) + 5
            : Math.max(x0 + 52, currentLayout.endSvgX ?? (x0 + 64));
          curSvgX = x0 + (x1 - x0) * frac;
        }
      }

      updateStaffPlayhead(dom.scoreScrollContainer, currentLayout, curSvgX, 124);
    }
    staffScrollRafId = requestAnimationFrame(tickStaffScroll);
  };
  staffScrollRafId = requestAnimationFrame(tickStaffScroll);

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
  if (dom.btnStandDemo) dom.btnStandDemo.disabled = false;
  if (dom.btnStandGrade) dom.btnStandGrade.disabled = false;
  if (dom.btnStandStop) dom.btnStandStop.disabled = true;

  renderScrollingScore(dom.scoreScrollContainer, song, currentLayout, {
    labelMode: state.labelMode,
    activeIndex: -1,
    results: state.playResults,
    staffZoom: state.staffZoom,
  });

  // Show evaluation summary & save record + per-note analytics if Self-Play Grading mode was used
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
      dom.sumComment.textContent = '🌟 表現非常出色！音準與節拍均十分穩定，你已是小小牧童笛達人！';
    } else if (rank === 'B') {
      dom.sumComment.textContent = '👏 表現不錯！請留意五線譜及牧童笛軌道上方標示的 ↑（偏高）或 ↓（偏低）音符，再嘗試一次爭取 S 級！';
    } else {
      dom.sumComment.textContent = '💪 繼續加油！建議先點擊「🎧 示範吹奏」並將速度調慢至 0.6x 或 0.8x 熟習指法，很快便會大幅進步！';
    }
    dom.playSummary.classList.remove('hidden');

    // Collect per-note breakdown for Teacher Analytics!
    const noteBreakdown = song.notes
      .map((ev, i) => (state.playResults[i] ? { noteId: ev.note, status: state.playResults[i].status } : null))
      .filter(Boolean);

    let xpRes = null;
    const activeStu = getActiveStudent();
    if (activeStu) {
      xpRes = addPracticeRecord({
        songId: song.id,
        songTitle: song.title,
        grade: state.grade,
        rank,
        score: taikoLane.score,
        pitchPct,
        maxCombo: taikoLane.maxCombo,
        noteBreakdown,
      });
      refreshStudentProfileUI();
      renderSongList();
      if (xpRes) {
        dom.sumXpBanner.classList.remove('hidden');
        dom.sumXpBanner.textContent = xpRes.leveledUp
          ? `🎉 恭喜升級！獲得 +${xpRes.earnedXp} EXP，升上 Lv.${xpRes.newLevel} ${xpRes.newTitle}！`
          : `✨ 獲得 +${xpRes.earnedXp} EXP！已計入全級排行榜及老師紀錄！`;
      }
    } else {
      dom.sumXpBanner.classList.remove('hidden');
      dom.sumXpBanner.textContent = '💡 請點選頂部「👤 登入 / 紀錄」使用學校戶口登入，即可累積 EXP 升級並登上全級排行榜！';
    }

    const holderName = activeStu ? `${activeStu.className} ${activeStu.name}` : '匿名挑戰者';
    const champResult = recordSongChampionIfHigher(song.id, {
      holderName,
      score: taikoLane.score,
      rank,
      pitchPct,
    });
    renderSongList();

    openTaikoResultModal({
      song,
      rank,
      score: taikoLane.score,
      pitchPct,
      maxCombo: taikoLane.maxCombo,
      counts: taikoLane.counts,
      soul: Math.round(taikoLane.soul),
      comment: dom.sumComment.textContent,
      xpRes,
      champResult,
    });
  }
}

function openTaikoResultModal({ song, rank, score, pitchPct, maxCombo, counts, soul, comment, xpRes, champResult }) {
  if (!dom.taikoResultModal) return;

  dom.trTitle.textContent = song ? song.title : '牧童笛樂曲';
  const cleared = soul >= 75 || rank === 'S' || rank === 'A';
  dom.trClearBadge.textContent = cleared ? '🎉 合格！CLEAR' : '💪 再接再厲！';
  dom.trClearBadge.classList.toggle('cleared', cleared);
  dom.trSoulFill.style.width = `${Math.max(4, Math.min(100, soul))}%`;
  dom.trSoulOrb.classList.toggle('active', cleared);

  const RANK_META = {
    S: { cls: 'rank-s', icon: '👑', title: '金冠 · 牧童笛達人' },
    A: { cls: 'rank-a', icon: '👑', title: '銀冠 · 優秀演奏' },
    B: { cls: 'rank-b', icon: '⭐', title: '銅賞 · 表現良好' },
    C: { cls: 'rank-c', icon: '🌱', title: '加油賞 · 繼續練習' },
  };
  const rm = RANK_META[rank] || RANK_META.B;
  dom.trCrownStamp.className = `tr-crown-stamp ${rm.cls}`;
  dom.trCrownIcon.textContent = rm.icon;
  dom.trRankLetter.textContent = rank;
  dom.trRankTitle.textContent = rm.title;

  const activeStu = getActiveStudent();
  const mascot = activeStu ? getMascotById(activeStu.mascotId) : getGradeMascot(state.grade);
  dom.trMascot.innerHTML = mascot.svg;
  dom.trComment.textContent = comment;

  dom.trScore.textContent = String(score).padStart(6, '0');
  dom.trCntPerfect.textContent = String(counts?.perfect || 0);
  dom.trCntGood.textContent = String(counts?.good || 0);
  dom.trCntOff.textContent = String(counts?.off || 0);
  dom.trCntMiss.textContent = String(counts?.miss || 0);
  dom.trCombo.textContent = String(maxCombo);
  dom.trPitch.textContent = `${pitchPct}%`;

  // Song High-Score Champion Strip
  const champ = champResult?.champion || (song ? getSongChampion(song.id) : null);
  const isNewRec = Boolean(champResult?.isNewRecord);
  if (dom.trChampionBox) {
    dom.trChampionBox.classList.toggle('new-record', isNewRec);
    dom.trChampionBadge.textContent = isNewRec ? '🔥 刷新最高紀錄！' : '👑 最高紀錄保持者';
    dom.trChampionText.textContent = champ
      ? `${champ.holderName} · ${champ.score.toLocaleString()} 分 (${champ.rank})`
      : '虛位以待';
  }

  if (xpRes && activeStu) {
    const lvl = getLevelInfo(activeStu.xp);
    dom.trXpMsg.textContent = xpRes.leveledUp
      ? `🎉 恭喜升級！獲得 +${xpRes.earnedXp} EXP，晉升至 Lv.${xpRes.newLevel} ${xpRes.newTitle}！`
      : `✨ 獲得 +${xpRes.earnedXp} EXP！已自動記錄至全級排行榜與教師後台`;
    dom.trXpLevel.textContent = `Lv.${lvl.level} ${lvl.title} (${lvl.xp} EXP)`;
    dom.trXpFill.style.width = `${lvl.pct}%`;
  } else {
    dom.trXpMsg.textContent = '💡 登入學校戶口即可累積經驗值升級並登上全級牧童笛達人榜！';
    dom.trXpLevel.textContent = '免登入模式';
    dom.trXpFill.style.width = `${Math.min(100, pitchPct)}%`;
  }

  dom.taikoResultModal.classList.remove('hidden');
}

function closeTaikoResultModal() {
  if (dom.taikoResultModal) {
    dom.taikoResultModal.classList.add('hidden');
  }
}

function stopPlayback() {
  clearPlaybackTimers();
  taikoLane.stop();
  synth.stopNote(true);
  recorder3D.setBlowing(false);
  dom.countinOverlay.classList.add('hidden');
  const ph = dom.scoreScrollContainer?.querySelector('.staff-live-playhead');
  if (ph) ph.style.display = 'none';
  const svg = dom.scoreScrollContainer?.querySelector('.scrolling-score-svg');
  if (svg) svg.style.transform = '';
  state.isPlaying = false;
  state.playNoteIndex = -1;
  dom.btnPlayDemo.disabled = false;
  dom.btnPlayGrade.disabled = false;
  dom.btnPlayStop.disabled = true;
  if (dom.btnStandDemo) dom.btnStandDemo.disabled = false;
  if (dom.btnStandGrade) dom.btnStandGrade.disabled = false;
  if (dom.btnStandStop) dom.btnStandStop.disabled = true;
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
      markQuizCorrect('麥克風偵測到你的音準十分準確！');
      quizMicHoldFrames = 0;
    }
  } else {
    quizMicHoldFrames = 0;
  }
}

// ---- Landing Portal (Step 1 Grade -> Step 2 Mode Hub -> Studio) ----
function populatePortalMascots() {
  document.querySelectorAll('.adv-mascot[data-mascot]').forEach((el) => {
    const m = getMascotById(el.dataset.mascot);
    el.innerHTML = m.svg;
  });
}

function showPortalGradeStep() {
  stopPlayback();
  stopStandaloneMetronome();
  state.screen = 'portal';
  state.portalStep = 'grade';
  dom.studioShell.classList.add('hidden');
  dom.portalScreen.classList.remove('hidden');
  dom.portalStepGrade.classList.remove('hidden');
  dom.portalStepMode.classList.add('hidden');
  if (dom.portalStepSongs) dom.portalStepSongs.classList.add('hidden');
  taikoAudio.stopSongPreview();
  taikoAudio.startBgm();
}

function showPortalModeStep(gradeId) {
  stopPlayback();
  stopStandaloneMetronome();
  setGrade(gradeId);
  state.screen = 'portal';
  state.portalStep = 'mode';
  const g = GRADES.find((x) => x.id === gradeId) || GRADES[1];
  const m = getGradeMascot(gradeId);
  dom.hubMascot.innerHTML = m.svg;
  dom.hubGradeTitle.textContent = `${g.label} 牧童笛互動室`;
  dom.hubGradeSub.textContent = `${g.subtitle} · 請選擇你想練習的部分！`;
  dom.studioShell.classList.add('hidden');
  dom.portalScreen.classList.remove('hidden');
  dom.portalStepGrade.classList.add('hidden');
  dom.portalStepMode.classList.remove('hidden');
  if (dom.portalStepSongs) dom.portalStepSongs.classList.add('hidden');
  taikoAudio.stopSongPreview();
  taikoAudio.startBgm();
}

function renderPortalSongSelect() {
  if (!dom.portalSongBanners) return;
  refreshTermFilterUI();
  const gradeSongs = getSongsForCurrentGrade();
  if (!gradeSongs.some((s) => s.id === state.selectedSongId)) {
    state.selectedSongId = gradeSongs[0]?.id || SONGS[0].id;
  }

  dom.portalSongBanners.innerHTML = '';
  gradeSongs.forEach((s) => {
    const champ = getSongChampion(s.id);
    const stars = SONG_STAR_MAP[s.difficulty] || '★★★☆☆';
    const isActive = state.selectedSongId === s.id;
    const termBadge = s.term
      ? `<span class="song-term-badge ${s.term === '下學期' ? 'term-2' : 'term-1'}">${s.term}</span>`
      : '';
    const champTxt = champ
      ? `👑 ${champ.holderName} · ${champ.score.toLocaleString()} 分`
      : '👑 最高紀錄：虛位以待';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `portal-song-banner ${isActive ? 'active' : ''}`;
    btn.innerHTML = `
      <div>
        <span class="psb-title">${termBadge}${s.title}</span>
        <span class="psb-sub">${s.subtitle}</span>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px;">
          <span class="taiko-stars">${stars}</span>
          <span class="taiko-champion-line ${champ ? '' : 'empty'}">${champTxt}</span>
        </div>
      </div>
      <span class="song-diff">${s.difficulty}</span>
    `;
    btn.addEventListener('click', () => {
      taikoAudio.playKa();
      if (state.selectedSongId !== s.id) {
        state.selectedSongId = s.id;
        setPlaybackSpeed(1.0);
      }
      renderPortalSongSelect();
    });
    dom.portalSongBanners.appendChild(btn);
  });

  // Update Showcase Card & play live melody preview of the selected song!
  const activeSong = gradeSongs.find((s) => s.id === state.selectedSongId) || gradeSongs[0];
  if (activeSong) {
    const champ = getSongChampion(activeSong.id);
    const baseBpm = activeSong.defaultBpm || 76;
    const effBpm = Math.round(baseBpm * state.speed);
    const isDefaultSpd = Math.abs(state.speed - 1.0) < 0.01;
    dom.ssDiffBadge.textContent = activeSong.term
      ? `${activeSong.term} · ${activeSong.difficulty || '精選樂曲'}`
      : (activeSong.difficulty || '精選樂曲');
    dom.ssTitle.textContent = activeSong.title;
    dom.ssSubtitle.textContent = activeSong.subtitle;
    dom.ssStars.textContent = SONG_STAR_MAP[activeSong.difficulty] || '★★★☆☆';
    dom.ssBpm.textContent = `${baseBpm} BPM（預設）· ${(activeSong.timeSig || [4, 4]).join('/')} 拍`;
    if (dom.ssSpeedBpmHint) {
      dom.ssSpeedBpmHint.textContent = isDefaultSpd
        ? `預設原速 · ${effBpm} BPM`
        : `${state.speed.toFixed(1)}x · ${effBpm} BPM`;
    }
    dom.ssChampion.textContent = champ
      ? `👑 最高紀錄保持者：${champ.holderName} · ${champ.score.toLocaleString()} 分 (${champ.rank})`
      : '👑 最高紀錄：虛位以待，快來成為第一位挑戰者！';
    dom.ssFocusTip.textContent = activeSong.focusTip || '';

    if (!taikoAudio.bgmMuted) {
      const spdTag = isDefaultSpd ? '1.0x 預設' : `${state.speed.toFixed(1)}x`;
      dom.songsPreviewPill.textContent = `🎵 正在試聽：《${activeSong.title}》 · ${effBpm} BPM（${spdTag}）`;
      dom.songsPreviewPill.classList.remove('paused');
      taikoAudio.startSongPreview(activeSong, state.speed);
    } else {
      dom.songsPreviewPill.textContent = '🔇 音樂已靜音';
      dom.songsPreviewPill.classList.add('paused');
    }
  }
}

function showPortalSongSelectStep() {
  stopPlayback();
  stopStandaloneMetronome();
  setPlaybackSpeed(1.0);
  state.screen = 'portal';
  state.portalStep = 'songs';
  const g = GRADES.find((x) => x.id === state.grade) || GRADES[1];
  const m = getGradeMascot(state.grade);
  if (dom.songsMascot) dom.songsMascot.innerHTML = m.svg;
  if (dom.songsStageTitle) dom.songsStageTitle.textContent = `🎵 ${g.label} 牧童笛選歌舞台`;

  dom.studioShell.classList.add('hidden');
  dom.portalScreen.classList.remove('hidden');
  dom.portalStepGrade.classList.add('hidden');
  dom.portalStepMode.classList.add('hidden');
  if (dom.portalStepSongs) dom.portalStepSongs.classList.remove('hidden');

  taikoAudio.stopBgm();
  renderPortalSongSelect();
}

function enterStudio(mode, { autoStartMode = null } = {}) {
  taikoAudio.stopBgm();
  taikoAudio.stopSongPreview();

  state.screen = 'studio';
  dom.portalScreen.classList.add('hidden');
  dom.studioShell.classList.remove('hidden');
  setMode(mode);
  requestAnimationFrame(() => recorder3D.resize());

  if (mode === 'play' && autoStartMode) {
    setTimeout(() => startPlayback(autoStartMode), 180);
  }
}

function setStaffZoom(nextZoom) {
  state.staffZoom = Math.max(0.8, Math.min(1.25, Math.round(nextZoom * 20) / 20));
  if (dom.staffZoomLabel) {
    dom.staffZoomLabel.textContent = `${Math.round(state.staffZoom * 100)}%`;
  }
  if (state.mode === 'play' && currentLayout) {
    renderScrollingScore(dom.scoreScrollContainer, getActiveSong(), currentLayout, {
      labelMode: state.labelMode,
      activeIndex: state.playNoteIndex,
      results: state.playResults,
      staffZoom: state.staffZoom,
    });
  }
}

// ---- Grade Switching (P3–P6) ----
function setGrade(gradeId) {
  stopPlayback();
  state.grade = gradeId;
  const g = GRADES.find((x) => x.id === gradeId) || GRADES[1];

  dom.gradePills.forEach((p) => p.classList.toggle('active', p.dataset.grade === gradeId));
  dom.gradeSubtitle.textContent = `${g.label} · ${g.subtitle}`;
  refreshTermFilterUI();

  const activeStu = getActiveStudent();
  const mascot = activeStu ? getMascotById(activeStu.mascotId) : getGradeMascot(gradeId);
  dom.brandMascot.innerHTML = mascot.svg;

  renderNoteGrid();
  renderLearnHero();

  if (state.mode === 'play') {
    renderSongList();
    loadSelectedSong();
  }
}

// ---- School Roster Login (No Self-Registration) & Teacher Login ----
function refreshStudentProfileUI() {
  const isTeacher = isTeacherLoggedIn();
  dom.btnTeacherDash.classList.toggle('hidden', !isTeacher);
  dom.btnPortalTeacher.classList.toggle('hidden', !isTeacher);
  dom.btnStudentProfile.classList.toggle('hidden', isTeacher);
  dom.btnPortalLogin.classList.toggle('hidden', isTeacher);

  if (isTeacher) {
    return;
  }

  const stu = getActiveStudent();
  if (stu) {
    const lv = getLevelInfo(stu.xp || 0);
    const m = getMascotById(stu.mascotId);
    dom.brandMascot.innerHTML = m.svg;
    dom.btnStudentProfile.classList.add('logged-in');
    dom.profileChipText.textContent = `${stu.className} ${stu.name} · Lv.${lv.level}`;
    dom.btnPortalLogin.textContent = `🎓 ${stu.className} ${stu.name} (Lv.${lv.level})`;
  } else {
    const m = getGradeMascot(state.grade);
    dom.brandMascot.innerHTML = m.svg;
    dom.btnStudentProfile.classList.remove('logged-in');
    dom.profileChipText.textContent = '👤 登入 / 紀錄';
    dom.btnPortalLogin.textContent = '👤 登入戶口';
  }
}

function populateRosterDropdown(gradeId) {
  const list = getRosterForGrade(gradeId);
  if (!list.length) {
    dom.stuRosterSelect.innerHTML = '<option value="">（學校尚未匯入本年級學生名單）</option>';
    dom.btnStuLoginSubmit.disabled = true;
    return;
  }
  dom.btnStuLoginSubmit.disabled = false;
  dom.stuRosterSelect.innerHTML = list
    .map((s) => `<option value="${s.id}">${s.id} · ${s.className} ${s.name}</option>`)
    .join('');
}

function setLoginRoleTab(role) {
  const isStu = role === 'student';
  dom.loginStudentPane.classList.toggle('hidden', !isStu);
  dom.loginTeacherPane.classList.toggle('hidden', isStu);
  if (!dom.studentModal.classList.contains('hidden')) {
    setTimeout(() => {
      if (isStu) dom.stuUsernameInput?.focus();
      else dom.teacherPassInput?.focus();
    }, 30);
  }
}

function openStudentModal() {
  if (isTeacherLoggedIn()) {
    openTeacherDashboard();
    return;
  }

  const stu = getActiveStudent();
  dom.studentModal.classList.remove('hidden');

  if (stu) {
    dom.modalLoginView.classList.add('hidden');
    dom.modalHistoryView.classList.remove('hidden');

    const m = getMascotById(stu.mascotId);
    const g = GRADES.find((x) => x.id === stu.grade) || GRADES[1];
    const lv = getLevelInfo(stu.xp || 0);
    const records = stu.records || [];

    dom.histMascot.innerHTML = m.svg;
    dom.histName.textContent = `${stu.className} ${stu.name}  ${lv.badge} Lv.${lv.level} ${lv.title}`;
    dom.histGradeBadge.textContent = `${g.label} · 總分 ${stu.totalScore || 0} · 完成 ${records.length} 次評分`;
    dom.histXpFill.style.width = `${lv.pct}%`;
    dom.histXpText.textContent = lv.xpToNext > 0 ? `${lv.xp} EXP（尚差 ${lv.xpToNext} 升級）` : `${lv.xp} EXP（滿級）`;

    if (!records.length) {
      dom.histRecordsList.innerHTML = '<p class="modal-note">尚未有吹笛評分紀錄。請前往「跟著吹」點選 <strong>🎤 自己吹奏評分</strong>，完成後即會自動獲得經驗值（EXP）升級並登上全級排行榜。</p>';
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
    setLoginRoleTab('student');
    if (dom.stuUsernameInput) dom.stuUsernameInput.value = '';
    if (dom.stuPasswordInput) dom.stuPasswordInput.value = '';
  }
}

function closeStudentModal() {
  dom.studentModal.classList.add('hidden');
}

// ---- Real-Data-Only Full-Grade Leaderboard Modal (全級排行榜) ----
function renderLeaderboardForGrade(gradeId) {
  dom.lbTabs.forEach((t) => t.classList.toggle('active', t.dataset.lbGrade === gradeId));
  const entries = getGradeLeaderboard(gradeId);

  if (!entries.length) {
    dom.lbPodium.innerHTML = '';
    dom.lbList.innerHTML = '<p class="modal-note" style="text-align:center;">🏆 本年級暫時未有真實吹奏評分紀錄。<br/>同學以學校戶口登入並完成「🎤 自己吹奏評分」後，成績將即時顯示於全級排行榜。</p>';
    return;
  }

  const top3 = entries.slice(0, 3);
  const medals = ['🥇', '🥈', '🥉'];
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
        <span class="podium-name">${entry.name}${entry.isMe ? '（我）' : ''}</span>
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
          <strong>${entry.name}${entry.isMe ? '（你）' : ''}</strong>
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

// ---- Teacher Analytics Dashboard (老師數據分析後台) ----
function renderTeacherDashboard(gradeFilter = 'all') {
  state.teacherFilterGrade = gradeFilter;
  dom.tdGradeTabs.forEach((t) => t.classList.toggle('active', t.dataset.tdGrade === gradeFilter));

  const data = getTeacherAnalytics(gradeFilter);
  const hardestNote = data.difficultNotes[0] ? `${data.difficultNotes[0].noteName} (${data.difficultNotes[0].accPct}%)` : '暫無數據';
  const weakestSong = data.weakSongs[0] ? data.weakSongs[0].title : '暫無數據';

  dom.tdKpiRow.innerHTML = `
    <div class="td-kpi"><span>已練習學生</span><strong>${data.activeStudentCount} / ${data.rosterCount}</strong></div>
    <div class="td-kpi"><span>總評分次數</span><strong>${data.totalSessions}</strong></div>
    <div class="td-kpi"><span>平均音準</span><strong>${data.avgClassPitch !== null ? `${data.avgClassPitch}%` : '--'}</strong></div>
    <div class="td-kpi"><span>最需加強音符</span><strong style="color:#e11d48; font-size:16px;">${hardestNote}</strong></div>
  `;

  if (!data.difficultNotes.length) {
    dom.tdNotesList.innerHTML = '<p class="modal-note">暫未收集到學生吹奏音準數據。當學生登入並完成「自己吹奏評分」後，系統將自動分析學生較困難的音符。</p>';
  } else {
    dom.tdNotesList.innerHTML = data.difficultNotes.slice(0, 6).map((n) => {
      const cls = n.accPct >= 80 ? 'good' : (n.accPct >= 55 ? 'mid' : '');
      return `
        <div class="td-bar-item">
          <div class="td-bar-head">
            <span>${n.fullLabel} (${n.noteName}) · <em style="color:#64748b; font-style:normal;">${n.issue}</em></span>
            <span>${n.accPct}%（${n.attempts}次）</span>
          </div>
          <div class="td-bar-track"><div class="td-bar-fill ${cls}" style="width:${n.accPct}%"></div></div>
        </div>
      `;
    }).join('');
  }

  if (!data.weakSongs.length) {
    dom.tdSongsList.innerHTML = `<p class="modal-note">暫未有樂曲表現數據（目前最弱曲目：${weakestSong}）。</p>`;
  } else {
    dom.tdSongsList.innerHTML = data.weakSongs.map((s) => {
      const cls = s.avgPitch >= 80 ? 'good' : (s.avgPitch >= 55 ? 'mid' : '');
      return `
        <div class="td-bar-item">
          <div class="td-bar-head">
            <span>${s.title}（${s.attempts}次）</span>
            <span>音準 ${s.avgPitch}% · 均分 ${s.avgScore}</span>
          </div>
          <div class="td-bar-track"><div class="td-bar-fill ${cls}" style="width:${s.avgPitch}%"></div></div>
        </div>
      `;
    }).join('');
  }

  if (!data.studentRows.length) {
    dom.tdStudentTbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:#64748b; padding:16px;">尚未匯入學生名單（待老師提供各級正式學生名單後統一匯入）。</td></tr>';
  } else {
    dom.tdStudentTbody.innerHTML = data.studentRows.map((r) => `
      <tr>
        <td><code>${r.id}</code></td>
        <td><strong>${r.className} ${r.name}</strong></td>
        <td>Lv.${r.level} ${r.title}</td>
        <td>${r.sessions}</td>
        <td>${r.avgPitch !== null ? `${r.avgPitch}%` : '--'}</td>
        <td><strong>${r.totalScore.toLocaleString()}</strong></td>
        <td style="color:#e11d48; font-weight:700;">${r.weakestNote}</td>
        <td>${r.latestDate}</td>
      </tr>
    `).join('');
  }
}

function openTeacherDashboard() {
  dom.teacherModal.classList.remove('hidden');
  renderTeacherDashboard(state.teacherFilterGrade);
}

function closeTeacherDashboard() {
  dom.teacherModal.classList.add('hidden');
}

function exportTeacherCsv() {
  const data = getTeacherAnalytics(state.teacherFilterGrade);
  const header = ['學生編號', '班別', '姓名', '年級', '等級', '稱號', '練習次數', '平均音準%', '總分', '較弱音符', '最近練習'];
  const rows = data.studentRows.map((r) => [
    r.id, r.className, r.name, r.grade.toUpperCase(), `Lv.${r.level}`, r.title,
    r.sessions, r.avgPitch ?? '', r.totalScore, r.weakestNote, r.latestDate,
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `牧童笛學生進度_${state.teacherFilterGrade}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function setMusicStandMode(nextOn) {
  const on = Boolean(nextOn) && state.mode === 'play';
  state.musicStandMode = on;
  if (dom.studioShell) {
    dom.studioShell.classList.toggle('music-stand-mode', on);
  }
  if (dom.btnMusicStand) {
    dom.btnMusicStand.classList.toggle('active', on);
    dom.btnMusicStand.setAttribute('aria-pressed', String(on));
    dom.btnMusicStand.textContent = on ? '📖 譜架模式：開' : '📖 譜架模式';
  }
  recorder3D.resize();
  requestAnimationFrame(() => recorder3D.resize());
}

// ---- Mode Switching & Event Wiring ----
function setMode(mode) {
  stopPlayback();
  state.mode = mode;
  if (mode !== 'play' && state.musicStandMode) {
    setMusicStandMode(false);
  }

  dom.tabs.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  Object.entries(dom.panels).forEach(([k, el]) => {
    el.classList.toggle('active', k === mode);
  });

  const stagePane = document.querySelector('.stage-pane');
  if (stagePane) {
    stagePane.classList.toggle('play-mode-layout', mode === 'play');
  }

  dom.scoreDrawer.classList.toggle('hidden', mode !== 'play');
  recorder3D.resize();
  requestAnimationFrame(() => recorder3D.resize());

  if (mode === 'learn') {
    selectNote(state.selectedNoteId, { playSound: false });
  } else if (mode === 'quiz') {
    nextQuizQuestion();
  } else if (mode === 'play') {
    renderSongList();
    loadSelectedSong();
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

// ---- Bind All UI Controls ----
// Start Festival BGM on first user gesture while on Portal Grade/Mode screens
const unlockPortalBgm = () => {
  if (state.screen === 'portal' && state.portalStep !== 'songs' && !taikoAudio.bgmMuted) {
    taikoAudio.startBgm();
  }
};
window.addEventListener('pointerdown', unlockPortalBgm, { once: true });

// Taiko Arcade Button SFX ONLY on Portal & non-studio modals (NEVER inside 學指法, 考考我, 跟著吹!)
dom.portalScreen.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn || btn.id === 'btn-portal-bgm') return;
  if (btn.classList.contains('portal-song-banner')) return; // handled with Ka on banner click
  if (btn.matches('.grade-adv-card, .mode-adv-card, .ss-big-btn, .ss-enter-btn')) {
    taikoAudio.playDon();
  } else {
    taikoAudio.playKa();
  }
});

if (dom.btnPortalBgm) {
  dom.btnPortalBgm.addEventListener('click', () => {
    const nextMuted = !taikoAudio.bgmMuted;
    taikoAudio.setBgmMuted(nextMuted);
    dom.btnPortalBgm.textContent = nextMuted ? '🔇 音樂：關' : '🎵 音樂：開';
    dom.btnPortalBgm.classList.toggle('muted', nextMuted);
    if (!nextMuted && state.screen === 'portal') {
      if (state.portalStep === 'songs') {
        renderPortalSongSelect();
      } else {
        taikoAudio.startBgm();
      }
    } else if (nextMuted && dom.songsPreviewPill) {
      dom.songsPreviewPill.textContent = '🔇 音樂已靜音';
      dom.songsPreviewPill.classList.add('paused');
    }
  });
}

dom.portalGradeCards.forEach((card) => {
  card.addEventListener('click', () => showPortalModeStep(card.dataset.portalGrade));
});

dom.portalModeCards.forEach((card) => {
  card.addEventListener('click', () => {
    const mode = card.dataset.portalMode;
    // "跟著吹" goes to the Taiko Song Select Stage first (with song preview music!)
    if (mode === 'play') {
      showPortalSongSelectStep();
    } else {
      enterStudio(mode);
    }
  });
});

dom.btnHubBack.addEventListener('click', showPortalGradeStep);
const btnHubHome = document.getElementById('btn-hub-home');
if (btnHubHome) btnHubHome.addEventListener('click', showPortalGradeStep);

const btnSongsHome = document.getElementById('btn-songs-home');
if (btnSongsHome) btnSongsHome.addEventListener('click', showPortalGradeStep);
if (dom.btnSongsBack) dom.btnSongsBack.addEventListener('click', () => showPortalModeStep(state.grade));

const btnStudioBack = document.getElementById('btn-studio-back');
if (btnStudioBack) {
  btnStudioBack.addEventListener('click', () => {
    if (state.mode === 'play') {
      showPortalSongSelectStep();
    } else {
      showPortalModeStep(state.grade);
    }
  });
}
if (dom.btnSsDemo) dom.btnSsDemo.addEventListener('click', () => enterStudio('play', { autoStartMode: 'demo' }));
if (dom.btnSsGrade) dom.btnSsGrade.addEventListener('click', () => enterStudio('play', { autoStartMode: 'grade' }));
if (dom.btnSsEnter) dom.btnSsEnter.addEventListener('click', () => enterStudio('play'));
if (dom.btnOpenSongSelect) dom.btnOpenSongSelect.addEventListener('click', showPortalSongSelectStep);

if (dom.btnStaffZoomOut) dom.btnStaffZoomOut.addEventListener('click', () => setStaffZoom(state.staffZoom - 0.1));
if (dom.btnStaffZoomIn) dom.btnStaffZoomIn.addEventListener('click', () => setStaffZoom(state.staffZoom + 0.1));

dom.btnGoHome.addEventListener('click', showPortalGradeStep);
dom.btnPortalLogin.addEventListener('click', openStudentModal);
dom.btnPortalLb.addEventListener('click', openLeaderboardModal);
dom.btnPortalTeacher.addEventListener('click', openTeacherDashboard);
dom.btnTeacherDash.addEventListener('click', openTeacherDashboard);

dom.tabs.forEach((tab) => {
  tab.addEventListener('click', () => setMode(tab.dataset.mode));
});

dom.gradePills.forEach((pill) => {
  pill.addEventListener('click', () => setGrade(pill.dataset.grade));
});

dom.btnLeaderboard.addEventListener('click', openLeaderboardModal);
dom.btnLbClose.addEventListener('click', closeLeaderboardModal);
dom.leaderboardModal.addEventListener('click', (e) => {
  if (e.target === dom.leaderboardModal) closeLeaderboardModal();
});
dom.lbTabs.forEach((tab) => {
  tab.addEventListener('click', () => renderLeaderboardForGrade(tab.dataset.lbGrade));
});

// Taiko Post-Song Results Screen events
if (dom.btnTrClose) dom.btnTrClose.addEventListener('click', closeTaikoResultModal);
if (dom.btnTrSongs) {
  dom.btnTrSongs.addEventListener('click', () => {
    closeTaikoResultModal();
    showPortalSongSelectStep();
  });
}
if (dom.btnTrReplay) {
  dom.btnTrReplay.addEventListener('click', () => {
    closeTaikoResultModal();
    startPlayback('grade');
  });
}
if (dom.taikoResultModal) {
  dom.taikoResultModal.addEventListener('click', (e) => {
    if (e.target === dom.taikoResultModal) closeTaikoResultModal();
  });
}

// Roster Login & Teacher Login events
dom.btnStudentProfile.addEventListener('click', openStudentModal);
dom.btnModalClose.addEventListener('click', closeStudentModal);
dom.btnStuGuest.addEventListener('click', closeStudentModal);
dom.studentModal.addEventListener('click', (e) => {
  if (e.target === dom.studentModal) closeStudentModal();
});
dom.btnRoleStudent.addEventListener('click', () => setLoginRoleTab('student'));
dom.btnRoleTeacher.addEventListener('click', () => setLoginRoleTab('teacher'));

dom.btnStuLoginSubmit.addEventListener('click', () => {
  const res = loginStudentWithCredentials(
    dom.stuUsernameInput?.value,
    dom.stuPasswordInput?.value
  );
  if (!res.ok) {
    alert(res.error);
    return;
  }
  if (dom.stuUsernameInput) dom.stuUsernameInput.value = '';
  if (dom.stuPasswordInput) dom.stuPasswordInput.value = '';
  setGrade(res.student.grade);
  refreshStudentProfileUI();
  closeStudentModal();
});

// Interactive Metronome Helper & iPad Horizontal Music-Stand Mode buttons
const toggleMetronomeEnabled = () => {
  const next = !dom.chkMetronome.checked;
  dom.chkMetronome.checked = next;
  if (dom.btnMetroToggle) {
    dom.btnMetroToggle.classList.toggle('active', next);
    dom.btnMetroToggle.setAttribute('aria-pressed', String(next));
    dom.btnMetroToggle.textContent = next ? '⏱ 拍子機：開' : '⏱ 拍子機：關';
  }
  if (dom.btnStandMetro) {
    dom.btnStandMetro.classList.toggle('active', next);
    dom.btnStandMetro.setAttribute('aria-pressed', String(next));
    dom.btnStandMetro.textContent = next ? '⏱ 拍子機：開' : '⏱ 拍子機：關';
  }
  if (!next) stopStandaloneMetronome();
};

if (dom.btnMetroToggle) {
  dom.btnMetroToggle.addEventListener('click', toggleMetronomeEnabled);
}
if (dom.btnStandMetro) {
  dom.btnStandMetro.addEventListener('click', toggleMetronomeEnabled);
}
if (dom.btnMusicStand) {
  dom.btnMusicStand.addEventListener('click', () => setMusicStandMode(!state.musicStandMode));
}
if (dom.btnStandExit) {
  dom.btnStandExit.addEventListener('click', () => setMusicStandMode(false));
}
if (dom.btnStandSongs) {
  dom.btnStandSongs.addEventListener('click', () => {
    setMusicStandMode(false);
    showPortalSongSelectStep();
  });
}
if (dom.btnStandDemo) {
  dom.btnStandDemo.addEventListener('click', () => startPlayback('demo'));
}
if (dom.btnStandGrade) {
  dom.btnStandGrade.addEventListener('click', () => startPlayback('grade'));
}
if (dom.btnStandStop) {
  dom.btnStandStop.addEventListener('click', stopPlayback);
}
if (dom.standSpeedButtons) {
  dom.standSpeedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSpd = parseFloat(btn.dataset.speed) || 1.0;
      setPlaybackSpeed(nextSpd, { restartIfPlaying: true });
    });
  });
}

if (dom.btnMetroPreview) {
  dom.btnMetroPreview.addEventListener('click', toggleStandaloneMetronome);
}

dom.btnTeacherLoginSubmit.addEventListener('click', () => {
  const ok = loginTeacher(dom.teacherPassInput.value);
  if (!ok) {
    alert('教師登入密碼不正確，請重新輸入。');
    return;
  }
  dom.teacherPassInput.value = '';
  refreshStudentProfileUI();
  closeStudentModal();
  openTeacherDashboard();
});

// Allow pressing Enter in password / username inputs to log in directly on desktop
if (dom.teacherPassInput) {
  dom.teacherPassInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      dom.btnTeacherLoginSubmit.click();
    }
  });
}
if (dom.stuPasswordInput) {
  dom.stuPasswordInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      dom.btnStuLoginSubmit.click();
    }
  });
}
if (dom.stuUsernameInput) {
  dom.stuUsernameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (dom.stuPasswordInput && !dom.stuPasswordInput.value) {
        dom.stuPasswordInput.focus();
      } else {
        dom.btnStuLoginSubmit.click();
      }
    }
  });
}

dom.btnStuLogout.addEventListener('click', () => {
  logoutSession();
  refreshStudentProfileUI();
  openStudentModal();
});

// Teacher Analytics Dashboard events
dom.btnTeacherClose.addEventListener('click', closeTeacherDashboard);
dom.teacherModal.addEventListener('click', (e) => {
  if (e.target === dom.teacherModal) closeTeacherDashboard();
});
dom.tdGradeTabs.forEach((t) => {
  t.addEventListener('click', () => renderTeacherDashboard(t.dataset.tdGrade));
});
dom.btnExportCsv.addEventListener('click', exportTeacherCsv);
dom.btnTeacherLogout.addEventListener('click', () => {
  logoutSession();
  refreshStudentProfileUI();
  closeTeacherDashboard();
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
    const nextSpd = parseFloat(btn.dataset.speed) || 1.0;
    setPlaybackSpeed(nextSpd, { restartIfPlaying: true });
  });
});

if (dom.ssSpeedButtons) {
  dom.ssSpeedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      taikoAudio.playKa();
      const nextSpd = parseFloat(btn.dataset.speed) || 1.0;
      setPlaybackSpeed(nextSpd, { restartIfPlaying: false, updateLivePreview: true });
    });
  });
}

// Learn Fingering Sub-Tabs (互動學指法 vs 牧童笛指法圖) & Fullscreen Lightbox
if (dom.learnSubTabs) {
  dom.learnSubTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      setLearnSubTab(btn.dataset.learnSub);
    });
  });
}
if (dom.btnChartZoom) dom.btnChartZoom.addEventListener('click', openChartZoomModal);
if (dom.fingeringChartFrame) dom.fingeringChartFrame.addEventListener('click', openChartZoomModal);
if (dom.btnChartZoomClose) dom.btnChartZoomClose.addEventListener('click', closeChartZoomModal);
if (dom.chartZoomModal) {
  dom.chartZoomModal.addEventListener('click', (e) => {
    if (e.target === dom.chartZoomModal) closeChartZoomModal();
  });
}

// Term Filter Pills (全學年 / 上學期 / 下學期) on both Portal Song Select & Studio Play Panel
const bindTermPills = (pills, withSfx = false) => {
  if (!pills) return;
  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (withSfx) taikoAudio.playKa();
      setTermFilter(pill.dataset.term);
    });
  });
};
bindTermPills(dom.portalTermPills, true);
bindTermPills(dom.studioTermPills, false);

// Keyboard shortcuts: V F D S (Left 0-3), J K L ; (Right 4-7), Space (Blow), Escape (close chart zoom)
const KEY_TO_HOLE = { v: 0, f: 1, d: 2, s: 3, j: 4, k: 5, l: 6, ';': 7 };
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && dom.chartZoomModal && !dom.chartZoomModal.classList.contains('hidden')) {
    closeChartZoomModal();
    return;
  }
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  if (state.screen !== 'studio') return;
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

// iPadOS / iOS Safari Web Audio unlock on first touch/tap
const unlockTouchAudio = () => {
  try {
    if (synth && typeof synth._ensureCtx === 'function') {
      const sCtx = synth._ensureCtx();
      if (sCtx && sCtx.state === 'suspended') sCtx.resume();
    }
    if (taikoAudio && typeof taikoAudio._ensureCtx === 'function') {
      const tCtx = taikoAudio._ensureCtx();
      if (tCtx && tCtx.state === 'suspended') tCtx.resume();
    }
  } catch {
    // Ignore audio unlock errors before gesture
  }
};
window.addEventListener('pointerdown', unlockTouchAudio, { passive: true, once: true });
window.addEventListener('touchstart', unlockTouchAudio, { passive: true, once: true });

// ---- Initial Boot (Starts on Lively Grade Selection Portal!) ----
populatePortalMascots();
const existingStu = getActiveStudent();
setGrade(existingStu ? existingStu.grade : 'p4');
setPlaybackSpeed(1.0);
refreshStudentProfileUI();
selectNote('D4', { playSound: false });
showPortalGradeStep();
micAnalysisLoop();
