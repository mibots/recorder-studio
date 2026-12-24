/**
 * Soprano Recorder (高音牧童笛) Fingering Table
 *
 * Written pitch vs Sounding pitch:
 * A soprano recorder is a transposing instrument that sounds ONE OCTAVE HIGHER than written.
 * e.g. Written D4 ("D") sounds as D5 (587.33 Hz); Written D5 ("D'") sounds as D6 (1174.66 Hz).
 *
 * Hole indices (0-7):
 *   Left Hand (左手):  0 = Thumb (拇指, back), 1 = Index (食指), 2 = Middle (中指), 3 = Ring (無名指)
 *   Right Hand (右手): 4 = Index (食指), 5 = Middle (中指), 6 = Ring (無名指), 7 = Pinky (小指)
 *
 * Hole states:
 *   0   = Open (放開)
 *   1   = Closed (按實)
 *   0.5 = Half-hole / Pinched (半孔，常用於高音 E'–A' 的 0 號拇指孔或 G♯ 的 6 號雙孔)
 */

export const FINGER_META = [
  { id: 0, hand: 'left',  label: '0', name: '左拇指', key: 'V', desc: '背面拇指孔' },
  { id: 1, hand: 'left',  label: '1', name: '左食指', key: 'F', desc: '第 1 孔' },
  { id: 2, hand: 'left',  label: '2', name: '左中指', key: 'D', desc: '第 2 孔' },
  { id: 3, hand: 'left',  label: '3', name: '左無名指', key: 'S', desc: '第 3 孔' },
  { id: 4, hand: 'right', label: '4', name: '右食指', key: 'J', desc: '第 4 孔' },
  { id: 5, hand: 'right', label: '5', name: '右中指', key: 'K', desc: '第 5 孔' },
  { id: 6, hand: 'right', label: '6', name: '右無名指', key: 'L', desc: '第 6 孔（雙孔）' },
  { id: 7, hand: 'right', label: '7', name: '右小指', key: ';', desc: '第 7 孔（雙孔）' },
];

/**
 * Complete 19-note chromatic range C4–A5 matching the textbook 牧童笛指法圖 (Baroque & German).
 */
export const RECORDER_NOTES = [
  {
    id: 'C4',
    name: 'C',
    solfege: 'Do',
    fullLabel: '低音 C',
    midi: 72,
    freq: 523.25,
    staffStep: 0,
    accidental: null,
    grade4Core: false,
    breath: '極輕緩',
    tip: '全按 0–7 孔，氣息要非常輕柔穩定，避免吹爆高音。',
    baroque: [1, 1, 1, 1, 1, 1, 1, 1],
    german:  [1, 1, 1, 1, 1, 1, 1, 1],
  },
  {
    id: 'D4',
    name: 'D',
    solfege: 'Re',
    fullLabel: '低音 D',
    midi: 74,
    freq: 587.33,
    staffStep: 1,
    accidental: null,
    grade4Core: true,
    grade4New: true,
    breath: '輕柔穩定',
    tip: '【四上重點新音】左手按 0–3 孔，右手按 4–6 孔（放開 7 號小指）。低音氣息要較輕！',
    baroque: [1, 1, 1, 1, 1, 1, 1, 0],
    german:  [1, 1, 1, 1, 1, 1, 1, 0],
  },
  {
    id: 'E4',
    name: 'E',
    solfege: 'Mi',
    fullLabel: '低音 E',
    midi: 76,
    freq: 659.25,
    staffStep: 2,
    accidental: null,
    grade4Core: true,
    grade4New: true,
    breath: '輕柔平穩',
    tip: '【四上重點新音】左手按 0–3 孔，右手按 4–5 孔（放開 6、7 孔）。手指第一節指腹平貼蓋實音孔。',
    baroque: [1, 1, 1, 1, 1, 1, 0, 0],
    german:  [1, 1, 1, 1, 1, 1, 0, 0],
  },
  {
    id: 'F4',
    name: 'F',
    solfege: 'Fa',
    fullLabel: '中音 F',
    midi: 77,
    freq: 698.46,
    staffStep: 3,
    accidental: null,
    grade4Core: false,
    breath: '平穩適中',
    tip: '英式（巴羅克）需要叉指（按 0–4、6–7 孔），德式只需按 0–4 孔。',
    baroque: [1, 1, 1, 1, 1, 0, 1, 1],
    german:  [1, 1, 1, 1, 1, 0, 0, 0],
  },
  {
    id: 'F#4',
    name: 'F#',
    solfege: 'Fi',
    fullLabel: '升 F',
    midi: 78,
    freq: 739.99,
    staffStep: 3,
    accidental: '#',
    grade4Core: true,
    grade4New: true,
    breath: '平穩適中',
    tip: '【四下重點新音】左手全按 0–3 孔，右手放開 4 孔、按 5 及 6 孔（英式巴羅克指法）。',
    baroque: [1, 1, 1, 1, 0, 1, 1, 0],
    german:  [1, 1, 1, 1, 0, 1, 1, 1],
  },
  {
    id: 'G4',
    name: 'G',
    solfege: 'So',
    fullLabel: '中音 G',
    midi: 79,
    freq: 783.99,
    staffStep: 4,
    accidental: null,
    grade4Core: true,
    breath: '自然平穩',
    tip: '左手全按 0–3 孔，右手完全放開（右拇指輕托笛身下方保持平衡）。',
    baroque: [1, 1, 1, 1, 0, 0, 0, 0],
    german:  [1, 1, 1, 1, 0, 0, 0, 0],
  },
  {
    id: 'G#4',
    name: 'G#',
    solfege: 'Si',
    fullLabel: '升 G',
    midi: 80,
    freq: 830.61,
    staffStep: 4,
    accidental: '#',
    grade4Core: false,
    breath: '自然平穩',
    tip: '左手按 0、1、2 孔（放開 3 孔），右手按 4、5 孔及 6 號雙孔半孔。',
    baroque: [1, 1, 1, 0, 1, 1, 0.5, 0],
    german:  [1, 1, 1, 0, 1, 1, 0.5, 0],
  },
  {
    id: 'A4',
    name: 'A',
    solfege: 'La',
    fullLabel: '中音 A',
    midi: 81,
    freq: 880.00,
    staffStep: 5,
    accidental: null,
    grade4Core: true,
    breath: '自然平穩',
    tip: '左手按 0、1、2 孔，抬起 3 號無名指，輕唸 "du" 發音。',
    baroque: [1, 1, 1, 0, 0, 0, 0, 0],
    german:  [1, 1, 1, 0, 0, 0, 0, 0],
  },
  {
    id: 'Bb4',
    name: 'Bb',
    solfege: 'Te',
    fullLabel: '降 B',
    midi: 82,
    freq: 932.33,
    staffStep: 6,
    accidental: 'b',
    grade4Core: false,
    breath: '自然平穩',
    tip: '左手按 0、1、3 孔（放開 2 孔），加上右手食指 4 孔。',
    baroque: [1, 1, 0, 1, 1, 0, 0, 0],
    german:  [1, 1, 0, 1, 1, 0, 0, 0],
  },
  {
    id: 'B4',
    name: 'B',
    solfege: 'Ti',
    fullLabel: '中音 B',
    midi: 83,
    freq: 987.77,
    staffStep: 6,
    accidental: null,
    grade4Core: true,
    breath: '自然平穩',
    tip: '左手只按 0 號拇指與 1 號食指，其餘手指保持在音孔上方自然彎曲待命。',
    baroque: [1, 1, 0, 0, 0, 0, 0, 0],
    german:  [1, 1, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'C5',
    name: "C'",
    solfege: "Do'",
    fullLabel: "高音 C'",
    midi: 84,
    freq: 1046.50,
    staffStep: 7,
    accidental: null,
    grade4Core: true,
    breath: '適中集中',
    tip: '左手按 0 號拇指與 2 號中指，放開 1 號食指。由 B 轉 C\' 時留意食指與中指交替。',
    baroque: [1, 0, 1, 0, 0, 0, 0, 0],
    german:  [1, 0, 1, 0, 0, 0, 0, 0],
  },
  {
    id: 'C#5',
    name: "C#'",
    solfege: "Di'",
    fullLabel: "高音升 C'",
    midi: 85,
    freq: 1108.73,
    staffStep: 7,
    accidental: '#',
    grade4Core: false,
    breath: '適中集中',
    tip: '放開背面 0 號拇指孔，左手按 1、2 孔，右手完全放開。',
    baroque: [0, 1, 1, 0, 0, 0, 0, 0],
    german:  [0, 1, 1, 0, 0, 0, 0, 0],
  },
  {
    id: 'D5',
    name: "D'",
    solfege: "Re'",
    fullLabel: "高音 D'",
    midi: 86,
    freq: 1174.66,
    staffStep: 8,
    accidental: null,
    grade4Core: true,
    breath: '適中集中',
    tip: '只按左手 2 號中指！背面 0 號拇指孔要完全放開，右拇指輕托笛身下方保持穩定。',
    baroque: [0, 0, 1, 0, 0, 0, 0, 0],
    german:  [0, 0, 1, 0, 0, 0, 0, 0],
  },
  {
    id: 'D#5',
    name: "D#'",
    solfege: "Ri'",
    fullLabel: "高音升 D'",
    midi: 87,
    freq: 1244.51,
    staffStep: 8,
    accidental: '#',
    grade4Core: false,
    breath: '集中稍快',
    tip: '放開 0 號及 1 號孔，按左手 2、3 孔及右手 4、5、6 孔。',
    baroque: [0, 0, 1, 1, 1, 1, 1, 0],
    german:  [0, 0, 1, 1, 1, 1, 1, 0],
  },
  {
    id: 'E5',
    name: "E'",
    solfege: "Mi'",
    fullLabel: "高音 E'",
    midi: 88,
    freq: 1318.51,
    staffStep: 9,
    accidental: null,
    grade4Core: true,
    grade4New: true,
    breath: '集中稍快',
    tip: '【四上重點新音】高音運氣要集中，背面 0 號左拇指按「半孔」，其餘跟低音 E（1–5 孔）相同！',
    baroque: [0.5, 1, 1, 1, 1, 1, 0, 0],
    german:  [0.5, 1, 1, 1, 1, 1, 0, 0],
  },
  {
    id: 'F5',
    name: "F'",
    solfege: "Fa'",
    fullLabel: "高音 F'",
    midi: 89,
    freq: 1396.91,
    staffStep: 10,
    accidental: null,
    grade4Core: false,
    breath: '集中稍快',
    tip: '0 號拇指按半孔，加上 1、2、3、4 及 6 孔（英式巴羅克指法）。',
    baroque: [0.5, 1, 1, 1, 1, 0, 1, 0],
    german:  [0.5, 1, 1, 1, 1, 0, 0, 0],
  },
  {
    id: 'F#5',
    name: "F#'",
    solfege: "Fi'",
    fullLabel: "高音升 F'",
    midi: 90,
    freq: 1479.98,
    staffStep: 10,
    accidental: '#',
    grade4Core: false,
    breath: '集中明亮',
    tip: '0 號拇指按半孔，左手按 1、2、3 孔，右手按 5 號中指（英式巴羅克指法）。',
    baroque: [0.5, 1, 1, 1, 0, 1, 0, 0],
    german:  [0.5, 1, 1, 1, 0, 1, 0, 0],
  },
  {
    id: 'G5',
    name: "G'",
    solfege: "So'",
    fullLabel: "高音 G'",
    midi: 91,
    freq: 1567.98,
    staffStep: 11,
    accidental: null,
    grade4Core: false,
    breath: '集中明亮',
    tip: '0 號拇指按半孔，左手按 1、2、3 孔，氣息集中吹出高八度 G\'。',
    baroque: [0.5, 1, 1, 1, 0, 0, 0, 0],
    german:  [0.5, 1, 1, 1, 0, 0, 0, 0],
  },
  {
    id: 'A5',
    name: "A'",
    solfege: "La'",
    fullLabel: "高音 A'",
    midi: 93,
    freq: 1760.00,
    staffStep: 12,
    accidental: null,
    grade4Core: false,
    breath: '集中明亮',
    tip: '0 號拇指按半孔，左手按 1、2 孔，保持氣流穩定集中。',
    baroque: [0.5, 1, 1, 0, 0, 0, 0, 0],
    german:  [0.5, 1, 1, 0, 0, 0, 0, 0],
  },
];

export const NOTE_BY_ID = Object.fromEntries(RECORDER_NOTES.map((n) => [n.id, n]));

export function getFingering(noteId, system = 'baroque') {
  const note = NOTE_BY_ID[noteId];
  if (!note) return [0, 0, 0, 0, 0, 0, 0, 0];
  return system === 'german' ? note.german : note.baroque;
}

export function matchFingeringToNote(holes, system = 'baroque') {
  for (const note of RECORDER_NOTES) {
    const target = system === 'german' ? note.german : note.baroque;
    let exact = true;
    for (let i = 0; i < 8; i++) {
      if (Math.abs((holes[i] || 0) - target[i]) > 0.05) {
        exact = false;
        break;
      }
    }
    if (exact) return note;
  }
  return null;
}

export function formatNoteLabel(note, labelMode = 'pitch') {
  if (!note) return '--';
  if (labelMode === 'solfege') return note.solfege;
  if (labelMode === 'both') return `${note.name} (${note.solfege})`;
  return note.name;
}
