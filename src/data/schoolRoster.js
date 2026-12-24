/**
 * School Student Roster & Teacher Account Configuration (學校戶口名單設定)
 *
 * - Students do NOT self-register! They simply choose "登入戶口" using their
 *   pre-assigned Student ID / Name from this roster, OR click "免登入直接進入".
 * - Teacher can later replace/expand `SCHOOL_ROSTER` with the full P3–P6 class list.
 * - Teacher Account logs in to access the Teacher Analytics Dashboard (📊 老師數據後台).
 */

export const TEACHER_ACCOUNT = {
  id: 'teacher',
  name: '音樂科老師',
  passcode: '1234', // Teacher can ask to change this anytime
};

export const SCHOOL_ROSTER = [
  // 小三 P3 (預留名單範例，待老師提供全級名單替換)
  { id: '3A01', className: '3A', name: '陳樂天', grade: 'p3', mascotId: 'bunny' },
  { id: '3A02', className: '3A', name: '林心悠', grade: 'p3', mascotId: 'panda' },

  // 小四 P4 (實測名單範例，待老師提供全級名單替換)
  { id: '4A01', className: '4A', name: '張凱晴', grade: 'p4', mascotId: 'bear' },
  { id: '4A02', className: '4A', name: '梁子朗', grade: 'p4', mascotId: 'bird' },
  { id: '4B01', className: '4B', name: '吳俊希', grade: 'p4', mascotId: 'bear' },
  { id: '4B02', className: '4B', name: '李芷澄', grade: 'p4', mascotId: 'bunny' },

  // 小五 P5 (預留名單範例)
  { id: '5A01', className: '5A', name: '鄭嘉軒', grade: 'p5', mascotId: 'cat' },
  { id: '5A02', className: '5A', name: '何思穎', grade: 'p5', mascotId: 'bird' },

  // 小六 P6 (預留名單範例)
  { id: '6A01', className: '6A', name: '劉柏宇', grade: 'p6', mascotId: 'fox' },
  { id: '6A02', className: '6A', name: '蔡詠琳', grade: 'p6', mascotId: 'panda' },
];
