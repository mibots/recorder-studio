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
 *   0.5 = Half-hole / Pinched (半孔，常用於高音 E', F', G', A' 的 0 號拇指孔或半音雙孔)
 */

export const FINGER_META = [
  { id: 0, hand: 'left',  label: '0', name: '左拇指', key: 'V', desc: '背面拇指孔' },
  { id: 1, hand: 'left',  label: '1', name: '左食指', key: 'F', desc: '第 1 孔' },
  { id: 2, hand: 'left',  label: '2', name: '左中指', key: 'D', desc: '第 2 孔' },
  { id: 3, hand: 'left',  label: '3', name: '左無名指', key: 'S', desc: '第 3 孔' },
  { id: 4, hand: 'right', label: '4', name: '右食指', key: 'J', desc: '第 4 孔' },
  { id: 5, hand: 'right', label: '5', name: '右中指', key: 'K', desc: '第 5 孔' },
  { id: 6, hand: 'right', label: '6', name: '右無名指', key: 'L', desc: '第 6 孔' },
  { id: 7, hand: 'right', label: '7', name: '右小指', key: ';', desc: '第 7 孔（雙孔）' },
];

/**
 * staffStep: diatonic steps relative to C4 (Middle C = 0).
 * Treble clef bottom line (E4) = 2, middle line (B4) = 6, top line (F5) = 10.
 */
export const RECORDER_NOTES = [
  {
    id: 'C4',
    name: 'C',
    solfege: 'Do',
    fullLabel: '低音 C',
    midi: 72, // Sounding C5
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
    midi: 74, // Sounding D5
    freq: 587.33,
    staffStep: 1,
    accidental: null,
    grade4Core: true,
    grade4New: true,
    breath: '輕柔穩定',
    tip: '【小四重點新音】左手按 0–3 孔，右手按 4–6 孔（放開 7 號小指）。低音氣息要較輕！',
    baroque: [1, 1, 1, 1, 1, 1, 1, 0],
    german:  [1, 1, 1, 1, 1, 1, 1, 0],
  },
  {
    id: 'E4',
    name: 'E',
    solfege: 'Mi',
    fullLabel: '低音 E',
    midi: 76, // Sounding E5
    freq: 659.25,
    staffStep: 2,
    accidental: null,
    grade4Core: true,
    grade4New: true,
    breath: '輕柔平穩',
    tip: '【小四重點新音】左手按 0–3 孔，右手按 4–5 孔（放開 6、7 孔）。手指指腹要蓋實音孔。',
    baroque: [1, 1, 1, 1, 1, 1, 0, 0],
    german:  [1, 1, 1, 1, 1, 1, 0, 0],
  },
  {
    id: 'F4',
    name: 'F',
    solfege: 'Fa',
    fullLabel: '中音 F',
    midi: 77, // Sounding F5
    freq: 698.46,
    staffStep: 3,
    accidental: null,
    grade4Core: false,
    breath: '平穩適中',
    tip: '注意英式 (B) 需要叉指（按 0–4、6–7），德式 (G) 只需按 0–4 孔。',
    baroque: [1, 1, 1, 1, 1, 0, 1, 1],
    german:  [1, 1, 1, 1, 1, 0, 0, 0],
  },
  {
    id: 'F#4',
    name: 'F#',
    solfege: 'Fi',
    fullLabel: '升 F',
    midi: 78, // Sounding F#5
    freq: 739.99,
    staffStep: 3,
    accidental: '#',
    grade4Core: false,
    breath: '平穩適中',
    tip: 'G 大調特徵音：左手 0–3 孔，右手放開 4 孔、按 5–6 孔（英式）。',
    baroque: [1, 1, 1, 1, 0, 1, 1, 0],
    german:  [1, 1, 1, 1, 0, 1, 1, 1],
  },
  {
    id: 'G4',
    name: 'G',
    solfege: 'So',
    fullLabel: '中音 G',
    midi: 79, // Sounding G5
    freq: 783.99,
    staffStep: 4,
    accidental: null,
    grade4Core: true,
    breath: '自然平穩',
    tip: '左手全按 0–3 孔，右手完全放開（右拇指輕托笛身保持平衡）。',
    baroque: [1, 1, 1, 1, 0, 0, 0, 0],
    german:  [1, 1, 1, 1, 0, 0, 0, 0],
  },
  {
    id: 'A4',
    name: 'A',
    solfege: 'La',
    fullLabel: '中音 A',
    midi: 81, // Sounding A5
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
    midi: 82, // Sounding Bb5
    freq: 932.33,
    staffStep: 6,
    accidental: 'b',
    grade4Core: false,
    breath: '自然平穩',
    tip: '左手按 0、1、3 孔，加上右手食指 4 孔。',
    baroque: [1, 1, 0, 1, 1, 0, 0, 0],
    german:  [1, 1, 0, 1, 1, 0, 0, 0],
  },
  {
    id: 'B4',
    name: 'B',
    solfege: 'Ti',
    fullLabel: '中音 B',
    midi: 83, // Sounding B5
    freq: 987.77,
    staffStep: 6,
    accidental: null,
    grade4Core: true,
    breath: '自然平穩',
    tip: '左手只按 0 號拇指與 1 號食指，其餘手指保持在孔上方準備。',
    baroque: [1, 1, 0, 0, 0, 0, 0, 0],
    german:  [1, 1, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'C5',
    name: "C'",
    solfege: "Do'",
    fullLabel: "高音 C'",
    midi: 84, // Sounding C6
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
    id: 'D5',
    name: "D'",
    solfege: "Re'",
    fullLabel: "高音 D'",
    midi: 86, // Sounding D6
    freq: 1174.66,
    staffStep: 8,
    accidental: null,
    grade4Core: true,
    breath: '適中集中',
    tip: '只按左手 2 號中指！背面 0 號拇指孔要完全放開，右手輕托笛身防滑。',
    baroque: [0, 0, 1, 0, 0, 0, 0, 0],
    german:  [0, 0, 1, 0, 0, 0, 0, 0],
  },
  {
    id: 'E5',
    name: "E'",
    solfege: "Mi'",
    fullLabel: "高音 E'",
    midi: 88, // Sounding E6
    freq: 1318.51,
    staffStep: 9,
    accidental: null,
    grade4Core: true,
    grade4New: true,
    breath: '集中稍快',
    tip: '【《父母恩》解難重點】高音運氣要集中，背面 0 號左拇指按「半孔」，其餘跟低音 E（1–5 孔）一樣！',
    baroque: [0.5, 1, 1, 1, 1, 1, 0, 0],
    german:  [0.5, 1, 1, 1, 1, 1, 0, 0],
  },
  {
    id: 'F5',
    name: "F'",
    solfege: "Fa'",
    fullLabel: "高音 F'",
    midi: 89, // Sounding F6
    freq: 1396.91,
    staffStep: 10,
    accidental: null,
    grade4Core: false,
    breath: '集中稍快',
    tip: '0 號拇指按半孔，加上 1、2、3、4 及 6 孔（英式）。',
    baroque: [0.5, 1, 1, 1, 1, 0, 1, 0],
    german:  [0.5, 1, 1, 1, 1, 0, 0, 0],
  },
  {
    id: 'G5',
    name: "G'",
    solfege: "So'",
    fullLabel: "高音 G'",
    midi: 91, // Sounding G6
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
    midi: 93, // Sounding A6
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
