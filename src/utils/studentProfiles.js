import { AUTH_SALT, SCHOOL_ROSTER, TEACHER_ACCOUNT } from '../data/schoolRoster.js';
import { NOTE_BY_ID } from '../data/fingerings.js';

/**
 * School Roster Login, Real-Data-Only Full-Grade Leaderboard,
 * XP Leveling System, Per-Note Difficulty Tracking, & Teacher Analytics Engine
 *
 * - NO student self-registration (students log in strictly from SCHOOL_ROSTER, or play as Guest).
 * - ZERO fake leaderboard data: only real recorded attempts appear on the leaderboard.
 * - Tracks per-note accuracy (`noteStats`) & per-song scores for Teacher Analytics Dashboard!
 */

const DATA_KEY = 'recorder_studio_school_data_v2';
const SESSION_KEY = 'recorder_studio_session_v2';

export const LEVEL_TABLE = [
  { level: 1, minXp: 0,    title: '牧笛新手',   badge: '🌱' },
  { level: 2, minXp: 120,  title: '節拍學徒',   badge: '🎵' },
  { level: 3, minXp: 280,  title: '音準達人',   badge: '⭐' },
  { level: 4, minXp: 500,  title: '樂壇小明星', badge: '🌟' },
  { level: 5, minXp: 800,  title: '牧笛大師',   badge: '👑' },
  { level: 6, minXp: 1200, title: '傳奇演奏家', badge: '🏆' },
];

export const MASCOTS = [
  {
    id: 'bunny',
    name: '笛笛兔',
    gradeDefault: 'p3',
    svg: `<svg viewBox="0 0 64 64" width="44" height="44"><circle cx="32" cy="32" r="30" fill="#fce7f3"/><ellipse cx="23" cy="17" rx="5.5" ry="12" fill="#fff" stroke="#f472b6" stroke-width="2"/><ellipse cx="41" cy="17" rx="5.5" ry="12" fill="#fff" stroke="#f472b6" stroke-width="2"/><ellipse cx="23" cy="18" rx="2.5" ry="7" fill="#fbcfe8"/><ellipse cx="41" cy="18" rx="2.5" ry="7" fill="#fbcfe8"/><circle cx="32" cy="37" r="15" fill="#fff" stroke="#f472b6" stroke-width="2"/><circle cx="26.5" cy="35" r="2.3" fill="#1e293b"/><circle cx="37.5" cy="35" r="2.3" fill="#1e293b"/><circle cx="22.5" cy="39" r="2.6" fill="#fbcfe8"/><circle cx="41.5" cy="39" r="2.6" fill="#fbcfe8"/><path d="M29 40 Q32 43 35 40" fill="none" stroke="#ec4899" stroke-width="2" stroke-linecap="round"/><text x="48" y="20" font-size="12" fill="#ec4899">♪</text></svg>`,
  },
  {
    id: 'bear',
    name: '樂樂熊',
    gradeDefault: 'p4',
    svg: `<svg viewBox="0 0 64 64" width="44" height="44"><circle cx="32" cy="32" r="30" fill="#fef3c7"/><circle cx="19" cy="21" r="7" fill="#d97706"/><circle cx="45" cy="21" r="7" fill="#d97706"/><circle cx="19" cy="21" r="3.5" fill="#fde68a"/><circle cx="45" cy="21" r="3.5" fill="#fde68a"/><circle cx="32" cy="35" r="16" fill="#e59a3a"/><ellipse cx="32" cy="40" rx="7" ry="5.5" fill="#fef3c7"/><circle cx="26" cy="33" r="2.3" fill="#1e293b"/><circle cx="38" cy="33" r="2.3" fill="#1e293b"/><circle cx="32" cy="38" r="2.4" fill="#78350f"/><path d="M29 42 Q32 45 35 42" fill="none" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><text x="48" y="18" font-size="12" fill="#d97706">♫</text></svg>`,
  },
  {
    id: 'cat',
    name: '音音貓',
    gradeDefault: 'p5',
    svg: `<svg viewBox="0 0 64 64" width="44" height="44"><circle cx="32" cy="32" r="30" fill="#e0f2fe"/><polygon points="17,29 20,14 30,23" fill="#fb923c"/><polygon points="47,29 44,14 34,23" fill="#fb923c"/><circle cx="32" cy="36" r="15" fill="#fdba74"/><circle cx="26.5" cy="34" r="2.3" fill="#1e293b"/><circle cx="37.5" cy="34" r="2.3" fill="#1e293b"/><polygon points="30,38 34,38 32,40.5" fill="#e11d48"/><path d="M28 42 Q32 45 36 42" fill="none" stroke="#9a3412" stroke-width="1.8" stroke-linecap="round"/><line x1="15" y1="36" x2="22" y2="37" stroke="#9a3412" stroke-width="1.4"/><line x1="42" y1="37" x2="49" y2="36" stroke="#9a3412" stroke-width="1.4"/><text x="48" y="19" font-size="12" fill="#0284c7">♪</text></svg>`,
  },
  {
    id: 'fox',
    name: '奏奏狐',
    gradeDefault: 'p6',
    svg: `<svg viewBox="0 0 64 64" width="44" height="44"><circle cx="32" cy="32" r="30" fill="#ede9fe"/><polygon points="16,28 19,12 31,23" fill="#ea580c"/><polygon points="48,28 45,12 33,23" fill="#ea580c"/><ellipse cx="32" cy="36" rx="16" ry="14" fill="#f97316"/><path d="M17 37 Q24 47 32 47 Q40 47 47 37 Q40 34 32 41 Q24 34 17 37 Z" fill="#fff7ed"/><circle cx="26" cy="33" r="2.2" fill="#1e293b"/><circle cx="38" cy="33" r="2.2" fill="#1e293b"/><circle cx="32" cy="40" r="2.3" fill="#1e293b"/><text x="48" y="19" font-size="12" fill="#7c3aed">♫</text></svg>`,
  },
  {
    id: 'bird',
    name: '吹笛小鳥',
    gradeDefault: 'p4',
    svg: `<svg viewBox="0 0 64 64" width="44" height="44"><circle cx="32" cy="32" r="30" fill="#dcfce7"/><circle cx="32" cy="35" r="15" fill="#facc15"/><ellipse cx="22" cy="38" rx="6" ry="9" fill="#f59e0b" transform="rotate(15 22 38)"/><ellipse cx="42" cy="38" rx="6" ry="9" fill="#f59e0b" transform="rotate(-15 42 38)"/><circle cx="27" cy="32" r="2.3" fill="#1e293b"/><circle cx="37" cy="32" r="2.3" fill="#1e293b"/><polygon points="29,36 35,36 32,41" fill="#ea580c"/><text x="47" y="19" font-size="12" fill="#16a34a">♪</text></svg>`,
  },
  {
    id: 'panda',
    name: '節拍熊貓',
    gradeDefault: 'p3',
    svg: `<svg viewBox="0 0 64 64" width="44" height="44"><circle cx="32" cy="32" r="30" fill="#f1f5f9"/><circle cx="19" cy="21" r="6.5" fill="#1e293b"/><circle cx="45" cy="21" r="6.5" fill="#1e293b"/><circle cx="32" cy="35" r="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/><ellipse cx="25.5" cy="34" rx="4.5" ry="5.2" fill="#1e293b" transform="rotate(-14 25.5 34)"/><ellipse cx="38.5" cy="34" rx="4.5" ry="5.2" fill="#1e293b" transform="rotate(14 38.5 34)"/><circle cx="26" cy="33" r="1.4" fill="#fff"/><circle cx="38" cy="33" r="1.4" fill="#fff"/><ellipse cx="32" cy="39" rx="2.6" ry="1.8" fill="#1e293b"/><path d="M29 42 Q32 45 35 42" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  },
];

export function getMascotById(id) {
  return MASCOTS.find((m) => m.id === id) || MASCOTS[1];
}

export function getGradeMascot(gradeId) {
  return MASCOTS.find((m) => m.gradeDefault === gradeId) || MASCOTS[1];
}

export function getLevelInfo(xp = 0) {
  let cur = LEVEL_TABLE[0];
  let next = LEVEL_TABLE[1];
  for (let i = 0; i < LEVEL_TABLE.length; i++) {
    if (xp >= LEVEL_TABLE[i].minXp) {
      cur = LEVEL_TABLE[i];
      next = LEVEL_TABLE[i + 1] || null;
    }
  }
  const span = next ? next.minXp - cur.minXp : 400;
  const into = xp - cur.minXp;
  const pct = next ? Math.min(100, Math.round((into / span) * 100)) : 100;
  return {
    level: cur.level,
    title: cur.title,
    badge: cur.badge,
    xp,
    xpToNext: next ? Math.max(0, next.minXp - xp) : 0,
    pct,
  };
}

export function computeEarnedXp(rank, pitchPct = 0, maxCombo = 0) {
  const base = rank === 'S' ? 160 : rank === 'A' ? 115 : rank === 'B' ? 75 : 40;
  return base + Math.round(pitchPct * 0.3) + Math.min(30, maxCombo * 2);
}

// ---- Storage Helpers ----
function loadStore() {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStore(store) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : { role: 'guest', id: null };
  } catch {
    return { role: 'guest', id: null };
  }
}

export function setSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore
  }
}

export function logoutSession() {
  setSession({ role: 'guest', id: null });
}

export function loginStudentFromRoster(studentId) {
  const stu = SCHOOL_ROSTER.find((s) => s.id.toUpperCase() === String(studentId || '').trim().toUpperCase());
  if (!stu) return null;
  setSession({ role: 'student', id: stu.id });
  return getActiveStudent();
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

export function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const bitLen = bytes.length * 8;
  const totalLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(totalLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(totalLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < totalLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0; let b = h1; let c = h2; let d = h3;
    let e = h4; let f = h5; let g = h6; let h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

export function loginStudentWithCredentials(username, password) {
  const u = String(username || '').trim().toLowerCase();
  const p = String(password || '').trim();
  if (!SCHOOL_ROSTER.length) {
    return { ok: false, error: '學校學生帳號名單尚未匯入，請先點選「免登入直接吹奏」練習！' };
  }
  if (!u || !p) {
    return { ok: false, error: '請輸入學生帳號及登入密碼。' };
  }
  const stu = SCHOOL_ROSTER.find((s) => {
    const unameMatch =
      String(s.username || '').toLowerCase() === u ||
      String(s.id || '').toLowerCase() === u ||
      (Array.isArray(s.aliases) && s.aliases.includes(u));
    if (!unameMatch) return false;
    if (s.passwordHash) {
      return sha256Hex(`${AUTH_SALT}:${s.id}:${p}`) === s.passwordHash;
    }
    return String(s.password || '') === p;
  });
  if (!stu) {
    return { ok: false, error: '學生帳號或密碼不正確，請重新輸入。' };
  }
  setSession({ role: 'student', id: stu.id });
  return { ok: true, student: getActiveStudent() };
}

export function loginTeacher(passcode) {
  const p = String(passcode || '').trim();
  if (!p) return false;
  if (TEACHER_ACCOUNT.passcodeHash) {
    if (sha256Hex(`${AUTH_SALT}:${TEACHER_ACCOUNT.id}:${p}`) !== TEACHER_ACCOUNT.passcodeHash) {
      return false;
    }
  } else if (p !== TEACHER_ACCOUNT.passcode) {
    return false;
  }
  setSession({ role: 'teacher', id: TEACHER_ACCOUNT.id });
  return true;
}

export function isTeacherLoggedIn() {
  return getSession().role === 'teacher';
}

export function getRosterForGrade(gradeId) {
  if (!gradeId || gradeId === 'all') return SCHOOL_ROSTER;
  return SCHOOL_ROSTER.filter((s) => s.grade === gradeId);
}

export function getStudentWithStats(studentId) {
  const base = SCHOOL_ROSTER.find((s) => s.id === studentId);
  if (!base) return null;
  const store = loadStore();
  const data = store[studentId] || { xp: 0, totalScore: 0, songBests: {}, noteStats: {}, records: [] };
  return { ...base, ...data };
}

export function getActiveStudent() {
  const ses = getSession();
  if (ses.role !== 'student' || !ses.id) return null;
  return getStudentWithStats(ses.id);
}

const RANK_ORDER = { S: 4, A: 3, B: 2, C: 1 };

/**
 * Record a completed graded song attempt + per-note breakdown (`noteBreakdown: [{ noteId, status }]`)
 */
export function addPracticeRecord(record) {
  const ses = getSession();
  if (ses.role !== 'student' || !ses.id) return null;

  const store = loadStore();
  const cur = store[ses.id] || { xp: 0, totalScore: 0, songBests: {}, noteStats: {}, records: [] };

  const prevLevel = getLevelInfo(cur.xp || 0).level;
  const earnedXp = computeEarnedXp(record.rank, record.pitchPct, record.maxCombo);
  cur.xp = (cur.xp || 0) + earnedXp;
  cur.totalScore = (cur.totalScore || 0) + (record.score || 0);

  // Per-song best
  cur.songBests = cur.songBests || {};
  const prevBest = cur.songBests[record.songId];
  if (!prevBest || record.score > prevBest.score || (RANK_ORDER[record.rank] || 0) > (RANK_ORDER[prevBest.rank] || 0)) {
    cur.songBests[record.songId] = {
      rank: prevBest && (RANK_ORDER[prevBest.rank] || 0) > (RANK_ORDER[record.rank] || 0) ? prevBest.rank : record.rank,
      score: Math.max(prevBest?.score || 0, record.score || 0),
    };
  }

  // Per-note accuracy stats for Teacher Analytics!
  cur.noteStats = cur.noteStats || {};
  (record.noteBreakdown || []).forEach(({ noteId, status }) => {
    if (!noteId) return;
    if (!cur.noteStats[noteId]) {
      cur.noteStats[noteId] = { attempts: 0, ok: 0, sharp: 0, flat: 0, wrong: 0 };
    }
    const ns = cur.noteStats[noteId];
    ns.attempts += 1;
    if (status === 'ok') ns.ok += 1;
    else if (status === 'sharp') ns.sharp += 1;
    else if (status === 'flat') ns.flat += 1;
    else ns.wrong += 1;
  });

  cur.records = cur.records || [];
  cur.records.unshift({
    songId: record.songId,
    songTitle: record.songTitle,
    grade: record.grade,
    rank: record.rank,
    score: record.score,
    pitchPct: record.pitchPct,
    maxCombo: record.maxCombo,
    earnedXp,
    dateStr: new Date().toLocaleString('zh-HK', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  });
  if (cur.records.length > 60) cur.records.length = 60;

  store[ses.id] = cur;
  saveStore(store);

  const newLv = getLevelInfo(cur.xp);
  return {
    earnedXp,
    prevLevel,
    newLevel: newLv.level,
    newTitle: newLv.title,
    leveledUp: newLv.level > prevLevel,
  };
}

const SONG_CHAMPIONS_KEY = 'recorder_studio_song_champions_v1';

function loadChampions() {
  try {
    const raw = localStorage.getItem(SONG_CHAMPIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveChampions(map) {
  try {
    localStorage.setItem(SONG_CHAMPIONS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSongBestForActiveProfile(songId) {
  const stu = getActiveStudent();
  return stu?.songBests?.[songId] || null;
}

/**
 * Returns the highest-scoring challenger record for a given songId
 * across all recorded attempts (zero fake data; null if unchallenged).
 */
export function getSongChampion(songId) {
  const store = loadStore();
  let best = loadChampions()[songId] || null;

  for (const s of SCHOOL_ROSTER) {
    const sb = store[s.id]?.songBests?.[songId];
    if (!sb) continue;
    if (!best || sb.score > best.score) {
      best = {
        holderName: `${s.className} ${s.name}`,
        score: sb.score,
        rank: sb.rank,
        pitchPct: sb.pitchPct,
        date: sb.date || '',
      };
    }
  }
  return best;
}

/**
 * Updates the song's all-time high-score holder if the new score beats the existing record.
 * Returns { isNewRecord, champion }.
 */
export function recordSongChampionIfHigher(songId, { holderName, score, rank, pitchPct }) {
  if (!songId || !score || score <= 0) {
    return { isNewRecord: false, champion: getSongChampion(songId) };
  }
  const current = getSongChampion(songId);
  if (!current || score > current.score) {
    const next = {
      holderName: holderName || '挑戰者',
      score,
      rank,
      pitchPct,
      date: new Date().toLocaleDateString('zh-HK'),
    };
    const all = loadChampions();
    all[songId] = next;
    saveChampions(all);
    return { isNewRecord: true, champion: next };
  }
  return { isNewRecord: false, champion: current };
}

/**
 * Real-Data-Only Full-Grade Leaderboard (ZERO fake data!)
 */
export function getGradeLeaderboard(gradeId) {
  const ses = getSession();
  const store = loadStore();

  const entries = SCHOOL_ROSTER
    .filter((s) => s.grade === gradeId)
    .map((s) => {
      const d = store[s.id];
      if (!d || !d.records || d.records.length === 0) return null;
      const bestRank = Object.values(d.songBests || {}).reduce((best, b) => {
        return (RANK_ORDER[b.rank] || 0) > (RANK_ORDER[best] || 0) ? b.rank : best;
      }, 'C');
      return {
        id: s.id,
        name: `${s.className} ${s.name}`,
        grade: s.grade,
        mascotId: s.mascotId,
        xp: d.xp || 0,
        totalScore: d.totalScore || 0,
        bestRank,
        isMe: ses.role === 'student' && ses.id === s.id,
      };
    })
    .filter(Boolean);

  entries.sort((a, b) => (b.totalScore - a.totalScore) || (b.xp - a.xp));
  return entries;
}

/**
 * Teacher Analytics Engine:
 * Aggregates ALL student progress, difficult notes (lowest accuracy / sharp / flat / wrong),
 * and weakest songs for the selected grade (or 'all').
 */
export function getTeacherAnalytics(gradeFilter = 'all') {
  const store = loadStore();
  const roster = getRosterForGrade(gradeFilter);

  let activeStudentCount = 0;
  let totalSessions = 0;
  let pitchSum = 0;

  const aggNotes = {}; // noteId -> { attempts, ok, sharp, flat, wrong }
  const aggSongs = {}; // songTitle -> { attempts, pitchSum, scoreSum }

  const studentRows = roster.map((s) => {
    const d = store[s.id] || { xp: 0, totalScore: 0, songBests: {}, noteStats: {}, records: [] };
    const recs = d.records || [];
    if (recs.length > 0) activeStudentCount += 1;
    totalSessions += recs.length;

    const avgPitch = recs.length
      ? Math.round(recs.reduce((acc, r) => acc + (r.pitchPct || 0), 0) / recs.length)
      : null;
    if (avgPitch !== null) pitchSum += avgPitch;

    // Aggregate per-note stats
    let weakestNote = '--';
    let weakestNoteRate = 2;
    Object.entries(d.noteStats || {}).forEach(([noteId, st]) => {
      if (!aggNotes[noteId]) aggNotes[noteId] = { attempts: 0, ok: 0, sharp: 0, flat: 0, wrong: 0 };
      aggNotes[noteId].attempts += st.attempts;
      aggNotes[noteId].ok += st.ok;
      aggNotes[noteId].sharp += st.sharp;
      aggNotes[noteId].flat += st.flat;
      aggNotes[noteId].wrong += st.wrong;

      const rate = st.attempts > 0 ? st.ok / st.attempts : 1;
      if (st.attempts >= 1 && rate < weakestNoteRate) {
        weakestNoteRate = rate;
        weakestNote = NOTE_BY_ID[noteId]?.name || noteId;
      }
    });

    // Aggregate per-song stats
    recs.forEach((r) => {
      if (!aggSongs[r.songTitle]) aggSongs[r.songTitle] = { title: r.songTitle, attempts: 0, pitchSum: 0, scoreSum: 0 };
      aggSongs[r.songTitle].attempts += 1;
      aggSongs[r.songTitle].pitchSum += r.pitchPct || 0;
      aggSongs[r.songTitle].scoreSum += r.score || 0;
    });

    const lv = getLevelInfo(d.xp || 0);
    return {
      id: s.id,
      className: s.className,
      name: s.name,
      grade: s.grade,
      level: lv.level,
      title: lv.title,
      xp: d.xp || 0,
      totalScore: d.totalScore || 0,
      sessions: recs.length,
      avgPitch,
      weakestNote: recs.length ? weakestNote : '--',
      latestDate: recs[0]?.dateStr || '未開始',
    };
  });

  // Sort difficult notes by lowest accuracy rate first
  const difficultNotes = Object.entries(aggNotes)
    .map(([noteId, st]) => {
      const accPct = st.attempts > 0 ? Math.round((st.ok / st.attempts) * 100) : 0;
      let issue = '音準穩定';
      if (accPct < 80) {
        if (st.wrong >= st.sharp && st.wrong >= st.flat) issue = '容易吹錯音／按錯孔';
        else if (st.sharp >= st.flat) issue = '偏高（吹氣過急）';
        else issue = '偏低（氣息不足／漏氣）';
      }
      return {
        noteId,
        noteName: NOTE_BY_ID[noteId]?.name || noteId,
        fullLabel: NOTE_BY_ID[noteId]?.fullLabel || noteId,
        attempts: st.attempts,
        accPct,
        issue,
      };
    })
    .sort((a, b) => a.accPct - b.accPct);

  // Sort songs by lowest average pitch accuracy first
  const weakSongs = Object.values(aggSongs)
    .map((s) => ({
      title: s.title,
      attempts: s.attempts,
      avgPitch: Math.round(s.pitchSum / s.attempts),
      avgScore: Math.round(s.scoreSum / s.attempts),
    }))
    .sort((a, b) => a.avgPitch - b.avgPitch);

  return {
    rosterCount: roster.length,
    activeStudentCount,
    totalSessions,
    avgClassPitch: activeStudentCount ? Math.round(pitchSum / activeStudentCount) : null,
    difficultNotes,
    weakSongs,
    studentRows,
  };
}
