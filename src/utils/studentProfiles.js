/**
 * Student Profiles, XP Leveling System, Per-Song Best Records,
 * Full-Grade Leaderboard (P3–P6), & Cute Primary-School SVG Mascots
 *
 * - Students can play ALL songs immediately as Guests (zero login required).
 * - Logged-in students earn XP & Stars from graded performances, level up through
 *   primary-school recorder titles, and climb their Grade's Leaderboard!
 */

const PROFILES_KEY = 'recorder_studio_students_v1';
const ACTIVE_KEY = 'recorder_studio_active_student_v1';

export const LEVEL_TABLE = [
  { level: 1, minXp: 0,    title: '牧笛新手',   badge: '🌱' },
  { level: 2, minXp: 120,  title: '節拍學徒',   badge: '🎵' },
  { level: 3, minXp: 280,  title: '音準達人',   badge: '⭐' },
  { level: 4, minXp: 500,  title: '樂壇小明星', badge: '🌟' },
  { level: 5, minXp: 800,  title: '牧笛大師',   badge: '👑' },
  { level: 6, minXp: 1200, title: '傳奇演奏家', badge: '🏆' },
];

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
    nextLevelXp: next ? next.minXp : cur.minXp,
    xpToNext: next ? Math.max(0, next.minXp - xp) : 0,
    pct,
  };
}

export function computeEarnedXp(rank, pitchPct = 0, maxCombo = 0) {
  const base = rank === 'S' ? 160 : rank === 'A' ? 115 : rank === 'B' ? 75 : 40;
  const bonus = Math.round(pitchPct * 0.3) + Math.min(30, maxCombo * 2);
  return base + bonus;
}

export const MASCOTS = [
  {
    id: 'bunny',
    name: '笛笛兔',
    gradeDefault: 'p3',
    bg: '#fce7f3',
    accent: '#ec4899',
    svg: `<svg viewBox="0 0 64 64" width="40" height="40"><circle cx="32" cy="32" r="30" fill="#fce7f3"/><ellipse cx="23" cy="17" rx="5.5" ry="12" fill="#fff" stroke="#f472b6" stroke-width="2"/><ellipse cx="41" cy="17" rx="5.5" ry="12" fill="#fff" stroke="#f472b6" stroke-width="2"/><ellipse cx="23" cy="18" rx="2.5" ry="7" fill="#fbcfe8"/><ellipse cx="41" cy="18" rx="2.5" ry="7" fill="#fbcfe8"/><circle cx="32" cy="37" r="15" fill="#fff" stroke="#f472b6" stroke-width="2"/><circle cx="26.5" cy="35" r="2.3" fill="#1e293b"/><circle cx="37.5" cy="35" r="2.3" fill="#1e293b"/><circle cx="22.5" cy="39" r="2.6" fill="#fbcfe8"/><circle cx="41.5" cy="39" r="2.6" fill="#fbcfe8"/><path d="M29 40 Q32 43 35 40" fill="none" stroke="#ec4899" stroke-width="2" stroke-linecap="round"/><text x="48" y="20" font-size="12" fill="#ec4899">♪</text></svg>`,
  },
  {
    id: 'bear',
    name: '樂樂熊',
    gradeDefault: 'p4',
    bg: '#fef3c7',
    accent: '#d97706',
    svg: `<svg viewBox="0 0 64 64" width="40" height="40"><circle cx="32" cy="32" r="30" fill="#fef3c7"/><circle cx="19" cy="21" r="7" fill="#d97706"/><circle cx="45" cy="21" r="7" fill="#d97706"/><circle cx="19" cy="21" r="3.5" fill="#fde68a"/><circle cx="45" cy="21" r="3.5" fill="#fde68a"/><circle cx="32" cy="35" r="16" fill="#e59a3a"/><ellipse cx="32" cy="40" rx="7" ry="5.5" fill="#fef3c7"/><circle cx="26" cy="33" r="2.3" fill="#1e293b"/><circle cx="38" cy="33" r="2.3" fill="#1e293b"/><circle cx="32" cy="38" r="2.4" fill="#78350f"/><path d="M29 42 Q32 45 35 42" fill="none" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><text x="48" y="18" font-size="12" fill="#d97706">♫</text></svg>`,
  },
  {
    id: 'cat',
    name: '音音貓',
    gradeDefault: 'p5',
    bg: '#e0f2fe',
    accent: '#0284c7',
    svg: `<svg viewBox="0 0 64 64" width="40" height="40"><circle cx="32" cy="32" r="30" fill="#e0f2fe"/><polygon points="17,29 20,14 30,23" fill="#fb923c"/><polygon points="47,29 44,14 34,23" fill="#fb923c"/><circle cx="32" cy="36" r="15" fill="#fdba74"/><circle cx="26.5" cy="34" r="2.3" fill="#1e293b"/><circle cx="37.5" cy="34" r="2.3" fill="#1e293b"/><polygon points="30,38 34,38 32,40.5" fill="#e11d48"/><path d="M28 42 Q32 45 36 42" fill="none" stroke="#9a3412" stroke-width="1.8" stroke-linecap="round"/><line x1="15" y1="36" x2="22" y2="37" stroke="#9a3412" stroke-width="1.4"/><line x1="42" y1="37" x2="49" y2="36" stroke="#9a3412" stroke-width="1.4"/><text x="48" y="19" font-size="12" fill="#0284c7">♪</text></svg>`,
  },
  {
    id: 'fox',
    name: '奏奏狐',
    gradeDefault: 'p6',
    bg: '#ede9fe',
    accent: '#7c3aed',
    svg: `<svg viewBox="0 0 64 64" width="40" height="40"><circle cx="32" cy="32" r="30" fill="#ede9fe"/><polygon points="16,28 19,12 31,23" fill="#ea580c"/><polygon points="48,28 45,12 33,23" fill="#ea580c"/><ellipse cx="32" cy="36" rx="16" ry="14" fill="#f97316"/><path d="M17 37 Q24 47 32 47 Q40 47 47 37 Q40 34 32 41 Q24 34 17 37 Z" fill="#fff7ed"/><circle cx="26" cy="33" r="2.2" fill="#1e293b"/><circle cx="38" cy="33" r="2.2" fill="#1e293b"/><circle cx="32" cy="40" r="2.3" fill="#1e293b"/><text x="48" y="19" font-size="12" fill="#7c3aed">♫</text></svg>`,
  },
  {
    id: 'bird',
    name: '吹笛小鳥',
    gradeDefault: 'p4',
    bg: '#dcfce7',
    accent: '#16a34a',
    svg: `<svg viewBox="0 0 64 64" width="40" height="40"><circle cx="32" cy="32" r="30" fill="#dcfce7"/><circle cx="32" cy="35" r="15" fill="#facc15"/><ellipse cx="22" cy="38" rx="6" ry="9" fill="#f59e0b" transform="rotate(15 22 38)"/><ellipse cx="42" cy="38" rx="6" ry="9" fill="#f59e0b" transform="rotate(-15 42 38)"/><circle cx="27" cy="32" r="2.3" fill="#1e293b"/><circle cx="37" cy="32" r="2.3" fill="#1e293b"/><polygon points="29,36 35,36 32,41" fill="#ea580c"/><text x="47" y="19" font-size="12" fill="#16a34a">♪</text></svg>`,
  },
  {
    id: 'panda',
    name: '節拍熊貓',
    gradeDefault: 'p3',
    bg: '#f1f5f9',
    accent: '#0f766e',
    svg: `<svg viewBox="0 0 64 64" width="40" height="40"><circle cx="32" cy="32" r="30" fill="#f1f5f9"/><circle cx="19" cy="21" r="6.5" fill="#1e293b"/><circle cx="45" cy="21" r="6.5" fill="#1e293b"/><circle cx="32" cy="35" r="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/><ellipse cx="25.5" cy="34" rx="4.5" ry="5.2" fill="#1e293b" transform="rotate(-14 25.5 34)"/><ellipse cx="38.5" cy="34" rx="4.5" ry="5.2" fill="#1e293b" transform="rotate(14 38.5 34)"/><circle cx="26" cy="33" r="1.4" fill="#fff"/><circle cx="38" cy="33" r="1.4" fill="#fff"/><ellipse cx="32" cy="39" rx="2.6" ry="1.8" fill="#1e293b"/><path d="M29 42 Q32 45 35 42" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  },
];

// Friendly classroom demo classmates per grade so the Full-Grade Leaderboard is lively immediately
const DEMO_CLASSMATES = {
  p3: [
    { id: 'demo_p3_1', name: '3A 林樂兒', grade: 'p3', mascotId: 'bunny', xp: 340, totalScore: 14200, bestRank: 'S', isDemo: true },
    { id: 'demo_p3_2', name: '3B 陳梓軒', grade: 'p3', mascotId: 'panda', xp: 210, totalScore: 9800, bestRank: 'A', isDemo: true },
    { id: 'demo_p3_3', name: '3C 黃心悠', grade: 'p3', mascotId: 'bird', xp: 145, totalScore: 6900, bestRank: 'A', isDemo: true },
  ],
  p4: [
    { id: 'demo_p4_1', name: '4A 梁子朗', grade: 'p4', mascotId: 'bear', xp: 620, totalScore: 28450, bestRank: 'S', isDemo: true },
    { id: 'demo_p4_2', name: '4B 張凱晴', grade: 'p4', mascotId: 'bird', xp: 480, totalScore: 22900, bestRank: 'S', isDemo: true },
    { id: 'demo_p4_3', name: '4C 吳俊希', grade: 'p4', mascotId: 'cat', xp: 310, totalScore: 15600, bestRank: 'A', isDemo: true },
    { id: 'demo_p4_4', name: '4A 李芷澄', grade: 'p4', mascotId: 'bunny', xp: 190, totalScore: 10200, bestRank: 'A', isDemo: true },
  ],
  p5: [
    { id: 'demo_p5_1', name: '5A 鄭嘉軒', grade: 'p5', mascotId: 'cat', xp: 740, totalScore: 31200, bestRank: 'S', isDemo: true },
    { id: 'demo_p5_2', name: '5B 何思穎', grade: 'p5', mascotId: 'fox', xp: 520, totalScore: 24100, bestRank: 'A', isDemo: true },
  ],
  p6: [
    { id: 'demo_p6_1', name: '6A 劉柏宇', grade: 'p6', mascotId: 'fox', xp: 960, totalScore: 41800, bestRank: 'S', isDemo: true },
    { id: 'demo_p6_2', name: '6B 蔡詠琳', grade: 'p6', mascotId: 'panda', xp: 710, totalScore: 33500, bestRank: 'S', isDemo: true },
  ],
};

export function getMascotById(id) {
  return MASCOTS.find((m) => m.id === id) || MASCOTS[1];
}

export function getGradeMascot(gradeId) {
  return MASCOTS.find((m) => m.gradeDefault === gradeId) || MASCOTS[1];
}

export function loadAllProfiles() {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveAllProfiles(profiles) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota issues
  }
}

export function getActiveProfileId() {
  try {
    return localStorage.getItem(ACTIVE_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveProfileId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // Ignore
  }
}

export function getActiveProfile() {
  const id = getActiveProfileId();
  if (!id) return null;
  return loadAllProfiles().find((p) => p.id === id) || null;
}

export function loginOrCreateProfile({ name, grade, mascotId }) {
  const cleanName = (name || '').trim();
  if (!cleanName) return null;
  const profiles = loadAllProfiles();
  let existing = profiles.find((p) => p.name === cleanName && p.grade === grade);
  if (existing) {
    existing.mascotId = mascotId || existing.mascotId;
    existing.xp = existing.xp || 0;
    existing.totalScore = existing.totalScore || 0;
  } else {
    existing = {
      id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      grade,
      mascotId: mascotId || getGradeMascot(grade).id,
      xp: 0,
      totalScore: 0,
      songBests: {},
      records: [],
    };
    profiles.unshift(existing);
  }
  saveAllProfiles(profiles);
  setActiveProfileId(existing.id);
  return existing;
}

const RANK_ORDER = { S: 4, A: 3, B: 2, C: 1 };

/**
 * Save a graded song attempt, award XP, update per-song best rank/score, and detect level-up!
 * Returns { profile, earnedXp, prevLevel, newLevel, leveledUp }
 */
export function addPracticeRecord(record) {
  const id = getActiveProfileId();
  if (!id) return null;
  const profiles = loadAllProfiles();
  const profile = profiles.find((p) => p.id === id);
  if (!profile) return null;

  const prevLevel = getLevelInfo(profile.xp || 0).level;
  const earnedXp = computeEarnedXp(record.rank, record.pitchPct, record.maxCombo);
  profile.xp = (profile.xp || 0) + earnedXp;
  profile.totalScore = (profile.totalScore || 0) + (record.score || 0);

  // Update per-song best
  profile.songBests = profile.songBests || {};
  const prevBest = profile.songBests[record.songId];
  if (!prevBest || record.score > prevBest.score || (RANK_ORDER[record.rank] || 0) > (RANK_ORDER[prevBest.rank] || 0)) {
    profile.songBests[record.songId] = {
      rank: prevBest && (RANK_ORDER[prevBest.rank] || 0) > (RANK_ORDER[record.rank] || 0) ? prevBest.rank : record.rank,
      score: Math.max(prevBest?.score || 0, record.score || 0),
    };
  }

  profile.records = profile.records || [];
  profile.records.unshift({
    ...record,
    earnedXp,
    dateStr: new Date().toLocaleString('zh-HK', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  });
  if (profile.records.length > 50) profile.records.length = 50;

  saveAllProfiles(profiles);
  const newLevelInfo = getLevelInfo(profile.xp);
  return {
    profile,
    earnedXp,
    prevLevel,
    newLevel: newLevelInfo.level,
    newTitle: newLevelInfo.title,
    leveledUp: newLevelInfo.level > prevLevel,
  };
}

export function getSongBestForActiveProfile(songId) {
  const p = getActiveProfile();
  return p?.songBests?.[songId] || null;
}

/**
 * Full-Grade Leaderboard (全級排行榜) sorted by Total Score & XP
 */
export function getGradeLeaderboard(gradeId) {
  const activeId = getActiveProfileId();
  const realStudents = loadAllProfiles()
    .filter((p) => p.grade === gradeId)
    .map((p) => {
      const bestRank = Object.values(p.songBests || {}).reduce((best, b) => {
        return (RANK_ORDER[b.rank] || 0) > (RANK_ORDER[best] || 0) ? b.rank : best;
      }, 'C');
      return {
        id: p.id,
        name: p.name,
        grade: p.grade,
        mascotId: p.mascotId,
        xp: p.xp || 0,
        totalScore: p.totalScore || 0,
        bestRank: Object.keys(p.songBests || {}).length ? bestRank : '-',
        isMe: p.id === activeId,
        isDemo: false,
      };
    });

  const demos = (DEMO_CLASSMATES[gradeId] || []).map((d) => ({ ...d, isMe: false }));
  const combined = [...realStudents, ...demos];
  combined.sort((a, b) => (b.totalScore - a.totalScore) || (b.xp - a.xp));
  return combined;
}
