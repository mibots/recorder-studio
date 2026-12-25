/**
 * 學校學生名單及教師戶口設定
 *
 * - 已開通小四 4D 班（1–32 號）測試學生戶口（不顯示學生真實姓名，僅顯示班別與學號）。
 * - 所有登入密碼均以 SHA-256 雜湊值儲存，不在前端原始碼公開明文密碼。
 */

export const AUTH_SALT = 'recorder-studio-hk-v1';

export const TEACHER_ACCOUNT = {
  id: 'teacher',
  name: '音樂科老師',
  passcodeHash: '03dc0f80400f626c36c63be9437b75406db3d98870ca86f2ade7a97b77e0d175',
};

export const SCHOOL_ROSTER = [
  { id: '4D-01', username: '4D01', aliases: ['4d-01', '4d-1', '4d01', '4d1'], grade: 'p4', className: '4D', name: '01號', mascotId: 'bear', passwordHash: 'd070dbd5a1c2d55ab1cd7a54457571f8f46c87928004f3ff776133f6e38e0ce3' },
  { id: '4D-02', username: '4D02', aliases: ['4d-02', '4d-2', '4d02', '4d2'], grade: 'p4', className: '4D', name: '02號', mascotId: 'bird', passwordHash: '1a7631a6e70e761eb41e067696ceced7e0b883757157cbc02f350771b2a6d3c9' },
  { id: '4D-03', username: '4D03', aliases: ['4d-03', '4d-3', '4d03', '4d3'], grade: 'p4', className: '4D', name: '03號', mascotId: 'bunny', passwordHash: 'e1da689c1e3e1813d59c3aeeea75eacbfe489354dd18398b77228d387d29d28f' },
  { id: '4D-04', username: '4D04', aliases: ['4d-04', '4d-4', '4d04', '4d4'], grade: 'p4', className: '4D', name: '04號', mascotId: 'cat', passwordHash: 'bcce4eb56957528eb239abba5ad1f25929da5564438bcb94bd97312a63eb2148' },
  { id: '4D-05', username: '4D05', aliases: ['4d-05', '4d-5', '4d05', '4d5'], grade: 'p4', className: '4D', name: '05號', mascotId: 'panda', passwordHash: '52ebe4e5ec853ca765713d4df336c0c4aec27cba7929ccc06801035229b26bba' },
  { id: '4D-06', username: '4D06', aliases: ['4d-06', '4d-6', '4d06', '4d6'], grade: 'p4', className: '4D', name: '06號', mascotId: 'fox', passwordHash: '4dfc2114674427e909b9969c7ef7f1a828cb843e39c35d1a21871fbdac65ccce' },
  { id: '4D-07', username: '4D07', aliases: ['4d-07', '4d-7', '4d07', '4d7'], grade: 'p4', className: '4D', name: '07號', mascotId: 'bear', passwordHash: '3de89febf43c550015f1dcfed577ecc5225450fde9debcf231026f4237fa1743' },
  { id: '4D-08', username: '4D08', aliases: ['4d-08', '4d-8', '4d08', '4d8'], grade: 'p4', className: '4D', name: '08號', mascotId: 'bird', passwordHash: '28b0ce562107d17a0eb1e218828419afbc9a200356b7d40574f709ef009c6cdc' },
  { id: '4D-09', username: '4D09', aliases: ['4d-09', '4d-9', '4d09', '4d9'], grade: 'p4', className: '4D', name: '09號', mascotId: 'bunny', passwordHash: '3f76c3d7aa5ff615093d15e485503c7f3f686315f04e980f92e9482c83a090f9' },
  { id: '4D-10', username: '4D10', aliases: ['4d-10', '4d10'], grade: 'p4', className: '4D', name: '10號', mascotId: 'cat', passwordHash: 'b9f4dcd23aeccda291ed25fc3252b384b448343e3631c4eb5af0ea2ee4af2c44' },
  { id: '4D-11', username: '4D11', aliases: ['4d-11', '4d11'], grade: 'p4', className: '4D', name: '11號', mascotId: 'panda', passwordHash: 'f50a638e31d36eac8f85546a8f19019b42dcc9ff77aea1fdfe59128ac6c75536' },
  { id: '4D-12', username: '4D12', aliases: ['4d-12', '4d12'], grade: 'p4', className: '4D', name: '12號', mascotId: 'fox', passwordHash: 'f15cb8c90c4bb592389c9a9f6dd527c9aad0aad2904e101d0615ef6d9e24aea9' },
  { id: '4D-13', username: '4D13', aliases: ['4d-13', '4d13'], grade: 'p4', className: '4D', name: '13號', mascotId: 'bear', passwordHash: '042334595e18c970bfe53c53bf3655bffc5e8f950d36f1d4f3379a1c917b5c12' },
  { id: '4D-14', username: '4D14', aliases: ['4d-14', '4d14'], grade: 'p4', className: '4D', name: '14號', mascotId: 'bird', passwordHash: '0430ea56dd36fc937632445c1c0ff9f0733e7616e622a0b308075cc86787b0ad' },
  { id: '4D-15', username: '4D15', aliases: ['4d-15', '4d15'], grade: 'p4', className: '4D', name: '15號', mascotId: 'bunny', passwordHash: '799dbd4fbc40e8565703a990a8532a6707817834ae2e2f55e2390a683542fe7f' },
  { id: '4D-16', username: '4D16', aliases: ['4d-16', '4d16'], grade: 'p4', className: '4D', name: '16號', mascotId: 'cat', passwordHash: '57195047ca1a38fcb251840c0bed6c86c9c6f0d738f6fa1147a4ba00b49ef8dd' },
  { id: '4D-17', username: '4D17', aliases: ['4d-17', '4d17'], grade: 'p4', className: '4D', name: '17號', mascotId: 'panda', passwordHash: '670bf306852eaa1f113ee27b1b8906d996efad5f14a71d47242460a1339d1b58' },
  { id: '4D-18', username: '4D18', aliases: ['4d-18', '4d18'], grade: 'p4', className: '4D', name: '18號', mascotId: 'fox', passwordHash: '407c7147e9e677bafcf4fab6bb52e15fc335985a4038a3916717b26c11fc4f32' },
  { id: '4D-19', username: '4D19', aliases: ['4d-19', '4d19'], grade: 'p4', className: '4D', name: '19號', mascotId: 'bear', passwordHash: '1a9b224c0ae0e0a239dbbfc774960649a3c2bae749a6728823497b3c38e3d5d4' },
  { id: '4D-20', username: '4D20', aliases: ['4d-20', '4d20'], grade: 'p4', className: '4D', name: '20號', mascotId: 'bird', passwordHash: '0e1d5ee99ccd46cb86c21c9502b637a60e112349b10de0ecfd415a6968846cb9' },
  { id: '4D-21', username: '4D21', aliases: ['4d-21', '4d21'], grade: 'p4', className: '4D', name: '21號', mascotId: 'bunny', passwordHash: 'f5a1d02498ff2eb9e1c1a5d9350efd0df35fbc78c8190466fcba860b9b5b77ce' },
  { id: '4D-22', username: '4D22', aliases: ['4d-22', '4d22'], grade: 'p4', className: '4D', name: '22號', mascotId: 'cat', passwordHash: '6b3b6f80f9d0bb073989d0cf45ec244c46bfa816460af279e4c76e357142dadd' },
  { id: '4D-23', username: '4D23', aliases: ['4d-23', '4d23'], grade: 'p4', className: '4D', name: '23號', mascotId: 'panda', passwordHash: 'cc57c4f30319b566341dbe3dac96ae608ba5387eb9faf78909c79a4ec9f53f11' },
  { id: '4D-24', username: '4D24', aliases: ['4d-24', '4d24'], grade: 'p4', className: '4D', name: '24號', mascotId: 'fox', passwordHash: '0882bd959a7bc16b44cdfc4b798417ba97fcc9b58d8b445d8c63a90f0a28778c' },
  { id: '4D-25', username: '4D25', aliases: ['4d-25', '4d25'], grade: 'p4', className: '4D', name: '25號', mascotId: 'bear', passwordHash: '41f44fc905db87acedfd165e46296e26e58a478d8a7f923afe4002f523830387' },
  { id: '4D-26', username: '4D26', aliases: ['4d-26', '4d26'], grade: 'p4', className: '4D', name: '26號', mascotId: 'bird', passwordHash: 'd0564a4cadd8572e93e690e945b9512b6a8cab20be3a3b50ed47391a38ef6f2e' },
  { id: '4D-27', username: '4D27', aliases: ['4d-27', '4d27'], grade: 'p4', className: '4D', name: '27號', mascotId: 'bunny', passwordHash: '47cdf189858033f9bcff02d81a28daaa96de7855ae19eec0cb32c73b040f0417' },
  { id: '4D-28', username: '4D28', aliases: ['4d-28', '4d28'], grade: 'p4', className: '4D', name: '28號', mascotId: 'cat', passwordHash: '8784b38a2425bc3c6185164f4f982981e3dfbe03659d7bf290cad6ad5906bd18' },
  { id: '4D-29', username: '4D29', aliases: ['4d-29', '4d29'], grade: 'p4', className: '4D', name: '29號', mascotId: 'panda', passwordHash: 'ae1af55c95f8dad1eae7593c4a7d4f4f8e176b97879412206205f6890b61d448' },
  { id: '4D-30', username: '4D30', aliases: ['4d-30', '4d30'], grade: 'p4', className: '4D', name: '30號', mascotId: 'fox', passwordHash: '037043a104d07257e695ed93c36894e8179d949640535ca8b7eab3c0e359b8de' },
  { id: '4D-31', username: '4D31', aliases: ['4d-31', '4d31'], grade: 'p4', className: '4D', name: '31號', mascotId: 'bear', passwordHash: '28dfbef44e7bc41ed0a11d145d9f67899929ea2edaf06b2f9e31eb8d88320a03' },
  { id: '4D-32', username: '4D32', aliases: ['4d-32', '4d32'], grade: 'p4', className: '4D', name: '32號', mascotId: 'bird', passwordHash: '54e882b7a4de86465e2122b2c9131eae144418c82f6f8a712ecc251555f2d991' },
];
