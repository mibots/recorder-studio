/**
 * Built-in Hong Kong Primary 4 (小四) Soprano Recorder Textbook Pieces & Exercises
 * Includes:
 * 1. Amazing Grace (北美印第安民歌 · 陳健華編)
 * 2. 父母恩 (許冠傑曲 · 袁劍勝編 · 解難有法)
 * 3. 連貫吹一吹 (a & b — 運舌 "du" 與圓滑線練習)
 * 4. 高低音吹一吹 (D E G A B C' D' E' 音階及 D' ↔ E' 轉換專練)
 *
 * Each note event:
 *   note: Note ID in NOTE_BY_ID (e.g. 'D4', 'G4', 'E5') or 'REST'
 *   beats: duration in quarter-note beats (0.5 = eighth, 1 = quarter, 1.5 = dotted quarter, 2 = half, 3 = dotted half, 5 = tied 3+2)
 *   slurStart?: true  (start of a slur arc 圓滑線)
 *   slurEnd?: true    (end of a slur arc)
 *   breathAfter?: true (換氣記號 V)
 *   tongue?: 'du' | '-' (運舌提示)
 *   tip?: string      (解難小提示)
 *   tieSplit?: [3, 2] (display as tied notes, e.g., 5-beat long note)
 */

export const GRADES = [
  { id: 'p3', label: '小三 P3', subtitle: '入門左手 B · A · G 基礎', rangeIds: ['G4', 'A4', 'B4', 'C5', 'D5'] },
  { id: 'p4', label: '小四 P4', subtitle: '低音 D · E、高音 E\' 半孔與圓滑線', rangeIds: ['D4', 'E4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5'] },
  { id: 'p5', label: '小五 P5', subtitle: '變化音 F♯ · B♭ 與高音延伸', rangeIds: ['C4', 'D4', 'E4', 'F4', 'F#4', 'G4', 'A4', 'Bb4', 'B4', 'C5', 'D5', 'E5', 'F5'] },
  { id: 'p6', label: '小六 P6', subtitle: '全音域合奏與進階曲目', rangeIds: ['C4', 'D4', 'E4', 'F4', 'F#4', 'G4', 'A4', 'Bb4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5'] },
];

export const SONGS = [
  {
    id: 'p3-bag-warmup',
    grade: 'p3',
    title: '小三入門：B · A · G 熱身曲',
    subtitle: '小三預留單元 · 左手 0–3 孔基礎（之後可匯入小三課本曲目）',
    keySignature: 'C',
    timeSig: [4, 4],
    pickupBeats: 0,
    defaultBpm: 72,
    countInMode: 'standard-4-4',
    difficulty: '小三入門',
    focusTip: '左手輕輕蓋實 0–3 孔，氣息平穩輕唸 "du"！之後加入小三課本歌曲即可在此練習。',
    notes: [
      { note: 'B4', beats: 1, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'B4', beats: 1, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du', breathAfter: true },
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 0.5, tongue: 'du' },
      { note: 'B4', beats: 1, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du' },
    ],
  },
  {
    id: 'amazing-grace',
    grade: 'p4',
    title: 'Amazing Grace',
    subtitle: '小四教材主曲 · 充滿感情地 · G 大調 3/4',
    keySignature: 'G', // 1 sharp (F#)
    timeSig: [3, 4],
    pickupBeats: 1, // Beat 3 pickup -> Count-in: 點笛1, 點笛2, 點笛3, 點笛1, 吸氣2 -> Beat 3 play!
    defaultBpm: 76,
    countInMode: 'pickup-3-4',
    difficulty: '小四核心',
    focusTip: '留意領袖「點笛 4 下＋吸氣」後一同開始；帶圓滑線（B–G、B–D\'、G–E）只在第一個音運舌 "du"，遇到 V 記號記得換氣。',
    notes: [
      // Line 1: D | G(2) B-G(0.5+0.5) | B(2) A(1) | G(2) E(1) | D(2) [V]
      { note: 'D4', beats: 1, tongue: 'du', tip: '低音 D：氣息輕柔' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'B4', beats: 0.5, slurStart: true, tongue: 'du', tip: '圓滑線：只在 B 音運舌' },
      { note: 'G4', beats: 0.5, slurEnd: true, tongue: '-' },
      { note: 'B4', beats: 2, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'E4', beats: 1, tongue: 'du', tip: '低音 E：右手按 4–5 孔' },
      { note: 'D4', beats: 2, tongue: 'du', breathAfter: true, tip: '吹奏完畢後於 V 記號處吸氣' },

      // Line 2: D | G(2) B-G(0.5+0.5) | B(2) A(1) | D'(5 tied 3+2) [V]
      { note: 'D4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'B4', beats: 0.5, slurStart: true, tongue: 'du' },
      { note: 'G4', beats: 0.5, slurEnd: true, tongue: '-' },
      { note: 'B4', beats: 2, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'D5', beats: 5, tieSplit: [3, 2], tongue: 'du', breathAfter: true, tip: '高音 D\' 長音 5 拍（心數 1-2-3-4-5），放開 0 號拇指！' },

      // Line 3: B | D'(1) B-D'(0.5+0.5) B(1) | G(2) D(1) | E(2) G-E(0.5+0.5) | D(2) [V]
      { note: 'B4', beats: 1, tongue: 'du' },
      { note: 'D5', beats: 1, tongue: 'du' },
      { note: 'B4', beats: 0.5, slurStart: true, tongue: 'du', tip: '圓滑線連貫吹奏 B–D\'' },
      { note: 'D5', beats: 0.5, slurEnd: true, tongue: '-' },
      { note: 'B4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'D4', beats: 1, tongue: 'du', tip: '跳落低音 D，氣息收輕' },
      { note: 'E4', beats: 2, tongue: 'du' },
      { note: 'G4', beats: 0.5, slurStart: true, tongue: 'du', tip: '圓滑線：G 連到 E' },
      { note: 'E4', beats: 0.5, slurEnd: true, tongue: '-' },
      { note: 'D4', beats: 2, tongue: 'du', breathAfter: true, tip: '最後一句前吸夠氣' },

      // Line 4: D | G(2) B-G(0.5+0.5) | B(2) A(1) | G(5 tied 3+2)
      { note: 'D4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'B4', beats: 0.5, slurStart: true, tongue: 'du' },
      { note: 'G4', beats: 0.5, slurEnd: true, tongue: '-' },
      { note: 'B4', beats: 2, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 5, tieSplit: [3, 2], tongue: 'du', tip: '結尾 G 長音吹足 5 拍，聽從領袖示意同時結束！' },
    ],
  },
  {
    id: 'fu-mo-yan',
    grade: 'p4',
    title: '父母恩',
    subtitle: '解難有法 · 許冠傑曲 · G 大調 3/4',
    keySignature: 'G',
    timeSig: [3, 4],
    pickupBeats: 1, // Beat 3 has two eighth notes (B, C') = 1 beat
    defaultBpm: 72,
    countInMode: 'pickup-3-4',
    difficulty: '小四解難',
    focusTip: '重點練習：① 高音 E\' 左拇指按半孔、運氣集中；② 慢速練習 D\' ↔ E\' 指法轉換；③ 圓滑線 E–D 只運舌一次；④ 吹足 5 拍長音！',
    notes: [
      // Section 1 (mp)
      { note: 'B4', beats: 0.5, tongue: 'du', tip: '弱拍起音 B–C\'' },
      { note: 'C5', beats: 0.5, tongue: 'du' },
      { note: 'D5', beats: 2, tongue: 'du', tip: '預備轉高音 E\'！' },
      { note: 'E5', beats: 0.5, tongue: 'du', tip: '【高音 E\'】左拇指按半孔，運氣要集中！' },
      { note: 'D5', beats: 0.5, tongue: 'du', tip: '【指法轉換】E\' 快速轉回 D\'' },
      { note: 'B4', beats: 2, tongue: 'du' },
      { note: 'A4', beats: 0.5, tongue: 'du' },
      { note: 'B4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 1, tongue: 'du' },
      { note: 'E4', beats: 0.5, slurStart: true, tongue: 'du', tip: '【圓滑線】只在 E 音運舌，連貫到 D' },
      { note: 'D4', beats: 0.5, slurEnd: true, tongue: '-' },
      { note: 'D4', beats: 2, tongue: 'du', breathAfter: true, tip: '低音 D 氣息要輕，之後於 V 記號處吸氣' },

      // Section 2
      { note: 'B4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 0.5, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 0.5, tongue: 'du' },
      { note: 'B4', beats: 2, tongue: 'du' },
      { note: 'A4', beats: 0.5, tongue: 'du' },
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 5, tieSplit: [3, 2], tongue: 'du', breathAfter: true, tip: '【長音】A 吹足 5 拍（1-2-3-4-5），保持氣息穩定！' },

      // Section 3 (mf)
      { note: 'B4', beats: 0.5, tongue: 'du', tip: '中強 (mf) 充滿感情地吹奏' },
      { note: 'C5', beats: 0.5, tongue: 'du' },
      { note: 'D5', beats: 2, tongue: 'du', tip: '【指法轉換重點】D\' 準備轉 E\'' },
      { note: 'E5', beats: 0.5, tongue: 'du', tip: '【高音 E\'】左拇指半孔！' },
      { note: 'D5', beats: 0.5, tongue: 'du' },
      { note: 'B4', beats: 2, tongue: 'du' },
      { note: 'A4', beats: 0.5, tongue: 'du' },
      { note: 'B4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 1, tongue: 'du' },
      { note: 'E4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 2, tongue: 'du', breathAfter: true, tip: '【長句】於 V 記號處深呼吸預備最後樂句' },

      // Section 4
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'E4', beats: 0.5, tongue: 'du' },
      { note: 'D4', beats: 2, tongue: 'du', tip: '【低音 D】氣息要較輕，切勿吹奏過度用力' },
      { note: 'B4', beats: 1, tongue: 'du' },
      { note: 'A4', beats: 1.5, tongue: 'du' },
      { note: 'B4', beats: 0.5, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 5, tieSplit: [3, 2], tongue: 'du', tip: '【長音結尾】G 吹足 5 拍（1-2-3-4-5）！' },
    ],
  },
  {
    id: 'legato-slur',
    grade: 'p4',
    title: '連貫吹一吹 (a & b)',
    subtitle: '課本運舌 "du" 與圓滑線專練 · 3/4',
    keySignature: 'G',
    timeSig: [3, 4],
    pickupBeats: 1,
    defaultBpm: 72,
    countInMode: 'pickup-3-4',
    difficulty: '基礎暖身',
    focusTip: '第一段 (a) 每個音輕唸 "du" 運舌；第二段 (b) 加上圓滑線，G–E 之間只在第一個 G 音運舌，體會連貫圓滑的效果差異！',
    notes: [
      { note: 'D4', beats: 1, tongue: 'du', tip: '練習 a：每個音清楚輕唸 "du"' },
      { note: 'E4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'E4', beats: 1, tongue: 'du' },
      { note: 'D4', beats: 2, tongue: 'du', breathAfter: true, tip: '吸氣，準備練習 b（加圓滑線）' },
      { note: 'D4', beats: 1, tongue: 'du', tip: '練習 b：留意後面 G–E 有圓滑線！' },
      { note: 'E4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 0.5, tongue: 'du' },
      { note: 'G4', beats: 0.5, slurStart: true, tongue: 'du', tip: '圓滑線開始：輕唸 "du" 切勿中斷氣息' },
      { note: 'E4', beats: 1, slurEnd: true, tongue: '-', tip: '直接按指轉去 E，無須再次運舌' },
      { note: 'D4', beats: 2, tongue: 'du', tip: '低音 D 穩定收尾' },
    ],
  },
  {
    id: 'de-transition-drill',
    grade: 'p4',
    title: "高低音吹一吹 & D'↔E' 轉換",
    subtitle: '小四核心音階＋高音半孔指法轉換專練 · 4/4',
    keySignature: 'G',
    timeSig: [4, 4],
    pickupBeats: 0,
    defaultBpm: 68,
    countInMode: 'standard-4-4',
    difficulty: '指法專練',
    focusTip: '先由低音 D 吹上高音 E\'，再重點慢速反覆練習 D\' ↔ E\' 轉換（放開 0 號拇指 vs 左拇指半孔按 1–5 孔）。',
    notes: [
      { note: 'D4', beats: 1, tongue: 'du', tip: '低音 D（0–6 孔）氣息要輕' },
      { note: 'E4', beats: 1, tongue: 'du', tip: '低音 E（0–5 孔）抬起 6 號指' },
      { note: 'G4', beats: 1, tongue: 'du', tip: '中音 G（0–3 孔）' },
      { note: 'A4', beats: 1, tongue: 'du', tip: '中音 A（0–2 孔）' },
      { note: 'B4', beats: 1, tongue: 'du', tip: '中音 B（0–1 孔）' },
      { note: 'C5', beats: 1, tongue: 'du', tip: '高音 C\'（0、2 孔）' },
      { note: 'D5', beats: 1, tongue: 'du', tip: '高音 D\'（只按 2 孔，放開 0 號拇指）' },
      { note: 'E5', beats: 1, tongue: 'du', breathAfter: true, tip: '高音 E\'（0 號半孔＋1–5 孔）！' },
      { note: 'D5', beats: 2, tongue: 'du', tip: '慢速轉換：準備由 D\' 轉去 E\'' },
      { note: 'E5', beats: 2, tongue: 'du', tip: '0 號拇指滑去半孔，1、3、4、5 同時落下！' },
      { note: 'D5', beats: 1, tongue: 'du', tip: '再轉回 D\'（只留 2 號中指）' },
      { note: 'E5', beats: 1, tongue: 'du', tip: '高音 E\' 氣息集中' },
      { note: 'D5', beats: 2, tongue: 'du', tip: '做得好！穩定收尾' },
    ],
  },
  {
    id: 'p5-preview-scale',
    grade: 'p5',
    title: '小五預留：F♯ · B♭ 與高音延伸練習',
    subtitle: '小五預留單元 · 變化音與高音 F\'（之後加入小五課本樂譜）',
    keySignature: 'G',
    timeSig: [4, 4],
    pickupBeats: 0,
    defaultBpm: 76,
    countInMode: 'standard-4-4',
    difficulty: '小五預留',
    focusTip: '預留予小五同學練習 F♯、B♭ 及高音 F\'，之後加入課本與疊書樂譜即可直接演奏！',
    notes: [
      { note: 'G4', beats: 1, tongue: 'du' },
      { note: 'F#4', beats: 1, tongue: 'du', tip: '升 F：左手 0–3 孔，右手按 5–6 孔' },
      { note: 'G4', beats: 2, tongue: 'du' },
      { note: 'A4', beats: 1, tongue: 'du' },
      { note: 'Bb4', beats: 1, tongue: 'du', tip: '降 B：0、1、3、4 孔' },
      { note: 'A4', beats: 2, tongue: 'du', breathAfter: true },
      { note: 'D5', beats: 1, tongue: 'du' },
      { note: 'E5', beats: 1, tongue: 'du' },
      { note: 'F5', beats: 2, tongue: 'du', tip: '高音 F\'：0 號半孔' },
    ],
  },
  {
    id: 'p6-preview-ensemble',
    grade: 'p6',
    title: '小六預留：全音域高音 G\' · A\' 進階練習',
    subtitle: '小六預留單元 · 全音域合奏暖身（之後加入小六課本樂譜）',
    keySignature: 'G',
    timeSig: [4, 4],
    pickupBeats: 0,
    defaultBpm: 80,
    countInMode: 'standard-4-4',
    difficulty: '小六預留',
    focusTip: '預留予小六同學練習全音域及高音 G\'、A\'，之後加入小六課本與合奏譜！',
    notes: [
      { note: 'C4', beats: 1, tongue: 'du', tip: '低音 C 全按 0–7 孔' },
      { note: 'D4', beats: 1, tongue: 'du' },
      { note: 'E4', beats: 1, tongue: 'du' },
      { note: 'G4', beats: 1, tongue: 'du' },
      { note: 'C5', beats: 1, tongue: 'du' },
      { note: 'E5', beats: 1, tongue: 'du' },
      { note: 'G5', beats: 1, tongue: 'du', tip: '高音 G\'：0 號半孔' },
      { note: 'A5', beats: 1, tongue: 'du', tip: '高音 A\'：0 號半孔' },
      { note: 'G5', beats: 2, tongue: 'du' },
    ],
  },
];

/**
 * Parse a simple teacher/student custom melody string, e.g.:
 *   "G:2 B:1 D':2 C':1 B:2 A:1 G:3"
 * Supports: C, D, E, F, F#, G, A, Bb, B, C', D', E', F', G', A'
 * Optional duration after colon (default 1 beat). Optional "~" suffix for slur to next note.
 */
const ALIAS_MAP = {
  C: 'C4', D: 'D4', E: 'E4', F: 'F4', 'F#': 'F#4', G: 'G4', A: 'A4', BB: 'Bb4', B: 'B4',
  "C'": 'C5', "D'": 'D5', "E'": 'E5', "F'": 'F5', "G'": 'G5', "A'": 'A5',
  C4: 'C4', D4: 'D4', E4: 'E4', F4: 'F4', 'F#4': 'F#4', G4: 'G4', A4: 'A4', BB4: 'Bb4', B4: 'B4',
  C5: 'C5', D5: 'D5', E5: 'E5', F5: 'F5', G5: 'G5', A5: 'A5',
};

export function parseCustomScore(text, title = '自訂課堂樂譜', bpm = 76) {
  const tokens = text.trim().split(/[\s,|]+/).filter(Boolean);
  const notes = [];
  for (let i = 0; i < tokens.length; i++) {
    let raw = tokens[i];
    const hasSlur = raw.endsWith('~');
    if (hasSlur) raw = raw.slice(0, -1);
    const [pitchRaw, durRaw] = raw.split(':');
    const key = pitchRaw.toUpperCase();
    const noteId = ALIAS_MAP[key];
    if (!noteId) continue;
    const beats = Math.max(0.5, Math.min(6, parseFloat(durRaw) || 1));
    const ev = { note: noteId, beats, tongue: 'du' };
    if (hasSlur) ev.slurStart = true;
    notes.push(ev);
  }
  // Link slurEnd to the note right after slurStart
  for (let i = 0; i < notes.length - 1; i++) {
    if (notes[i].slurStart) {
      notes[i + 1].slurEnd = true;
      notes[i + 1].tongue = '-';
    }
  }
  if (!notes.length) return null;
  return {
    id: 'custom-score',
    title,
    subtitle: `自訂樂譜 · ${notes.length} 個音符`,
    keySignature: 'G',
    timeSig: [4, 4],
    pickupBeats: 0,
    defaultBpm: bpm,
    countInMode: 'standard-4-4',
    difficulty: '自訂',
    focusTip: '老師／學生自訂練習譜，支援即時音準與入拍評分！',
    notes,
  };
}
