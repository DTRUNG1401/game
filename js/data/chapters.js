/* Các chương của game: bản đồ, quái, nhân vật, lời thoại, phần thưởng. Toàn bộ chữ tiếng Việt, sửa tại đây.
   Một lời thoại: { who, text, alt: [{ if: 'cờ', unless: 'cờ', who?, text }] }  (alt đầu tiên thỏa điều kiện sẽ thay lời gốc; cờ lấy từ data/memories.js).
   waves: quái sinh ra khi chương bắt đầu (hoặc sau cờ `spawnAfter`). boss: xuất hiện khi quái nhỏ hết và cổng (nếu có) đã mở.
   gates/crystals: tia sáng nảy trúng đủ tinh thể thì cổng mở. reward.up: nâng cấp chiêu sau khi thắng. */
const COL = {
  village: { floor: '#2a3040', tileA: '#3a4054', tileB: '#353b4e', line: '#232838', wall: '#161a26', wallTop: '#55607a', sigil: '#e8b84a' },
  water: { floor: '#1d3140', tileA: '#26455a', tileB: '#224055', line: '#17303f', wall: '#0e1d2a', wallTop: '#4f8aa6', sigil: '#7fe3ff' },
  fire: { floor: '#3a2220', tileA: '#552e28', tileB: '#4e2a24', line: '#341a17', wall: '#220f0d', wallTop: '#a85a3a', sigil: '#ff9a3a' },
  earth: { floor: '#352c20', tileA: '#51432f', tileB: '#4b3e2b', line: '#2e2519', wall: '#1d170e', wallTop: '#8a7448', sigil: '#e8c25a' },
  wind: { floor: '#2d3a44', tileA: '#4a6070', tileB: '#455a69', line: '#2a3944', wall: '#1a242b', wallTop: '#9ec3d6', sigil: '#d9f4ff' },
  dusk: { floor: '#2a1c33', tileA: '#40294d', tileB: '#3b2646', line: '#241630', wall: '#150c1c', wallTop: '#a86aa0', sigil: '#ffb05a' },
};

export const CHAPTERS = [
  // ------------------------------------------------------------------ Chương 0
  {
    name: 'Chương 0 · Làng chài', place: 'Làng chài ven biển', next: 'Cổng ánh sáng dẫn tới Thủy quốc',
    arena: {
      halfW: 16, halfD: 9, spawn: { x: -13, z: 5 }, colors: COL.village,
      lanterns: [{ x: -13.5, z: -6.5, light: true, save: true }, { x: 13.5, z: -6.5, light: true }, { x: -2, z: 7.5 }, { x: 5, z: -7.5 }],
      rocks: [{ x: 3, z: 3, s: 1.0 }, { x: 8.5, z: -2, s: 1.2 }, { x: -3, z: -4, s: 0.8 }],
      decor: [
        { kind: 'water', x: -3, z: 8.2, w: 14, d: 1.6, color: 0x2a5a86 }, { kind: 'boat', x: -4.5, z: 7.4, rot: 0.1 },
        { kind: 'barrel', x: -11.5, z: 2.5 }, { kind: 'barrel', x: -10.8, z: 3.2 }, { kind: 'crate', x: -9, z: -6.5 },
        { kind: 'stall', x: -9.5, z: -1.5, color: 0xc08a3a }, { kind: 'hut', x: -6.5, z: -6.8 }, { kind: 'hut', x: 0, z: -7, wall: 0x7a6e58 },
      ],
      exit: { x: 14.5, z: 0 },
    },
    intro: [
      { who: 'Giới thiệu', text: 'Bốn vương quốc sống dưới một mặt trời đang tắt dần. Ba trăm năm trước, bốn vị vua cắt mặt trời thành bốn Mảnh Nhật, và từ đó Bóng Thú ra đời.' },
      { who: 'Giới thiệu', text: 'Trung, mười bảy tuổi, bị cả làng coi là "kẻ rỗng" vì không mang nguyên tố nào. Chỉ có bà Lụa, bà lão mù làm đèn lồng, nuôi anh khôn lớn.' },
      { who: 'Trung', text: 'Đêm nay lạ thật... Bóng Thú đang kéo tới làng. Mình phải ra gặp bà.' },
    ],
    objectiveTalk: 'Nói chuyện với bà Lụa (lại gần, bấm E)',
    npcs: [
      {
        id: 'ba-lua', name: 'Bà Lụa', x: -10.2, z: 4.4, style: { robe: 0x7a4a6a, trim: 0xffc860, helm: 'hood', weapon: 'lamp', glow: 0x333333, scale: 0.95, cape: 0x4a2a3a }, give: 'sword', mustTalk: true,
        dialog: [
          { who: 'Bà Lụa', text: 'Trung đó hả con? Bà nghe tiếng bước chân con từ xa rồi.',
            alt: [{ if: 'quenBuaCom', text: 'Con của bà đó hả? Sao hôm nay con nhìn bà như người lạ vậy?' }] },
          { who: 'Bà Lụa', text: 'Đây, cầm lấy Kiếm Nhật Quang. Nó nằm dưới ngọn đèn của bà từ ngày bà nhặt được con.',
            alt: [{ if: 'quenBaiRu', text: 'Cầm lấy Kiếm Nhật Quang. Bà hát bài ru cũ cho con nhớ nhé... à, con không nhớ nữa sao?' }] },
          { who: 'Trung', text: 'Thanh kiếm... ấm quá. Nó phát sáng.' },
          { who: 'Bà Lụa', text: 'Đèn không đuổi được đêm, nó chỉ giúp người ta thấy đường. Đừng bao giờ quên câu đó, con.' },
          { who: 'Hệ thống', text: 'Trung nhận Kiếm Nhật Quang và đủ 4 chiêu: Chém (J), Tia sáng (K), Lao quang (L), Bừng Sáng (I).' },
        ],
        after: [{ who: 'Bà Lụa', text: 'Đi đi con. Bà tin ngọn đèn của con.' }],
      },
      {
        id: 'hai', name: 'Hải', x: -7, z: 4.8, style: { robe: 0x3a6a5a, trim: 0xe8d8a0, helm: 'none', weapon: 'none', glow: 0x222222, scale: 0.9, cape: 0x23403a },
        dialog: [
          { who: 'Hải', text: 'Trung! Sáng mai tụi mình chạy dọc bến thuyền tiếp nhé?',
            alt: [{ if: 'banThanLaNguoiLa', who: 'Người lạ', text: 'Này anh kia, đừng đứng đó! Quái sắp tới rồi.' }] },
          { who: 'Trung', text: 'Nếu qua được đêm nay thì tất nhiên.',
            alt: [{ if: 'banThanLaNguoiLa', text: '(Trung nhìn gương mặt ấy... và không nhớ mình đã gặp ở đâu.)' }] },
          { who: 'Hải', text: 'Mùi cá khô thơm thế mà bọn Bóng Thú cũng không buông tha.',
            alt: [{ if: 'quenMuiBien', text: 'Làng hôm nay lạnh lẽo thật, đúng không?' }] },
        ],
      },
    ],
    spawnAfter: 'sword',
    waves: [{ type: 'wolf', x: 2, z: -3 }, { type: 'wolf', x: 5, z: 4 }, { type: 'wolf', x: 9, z: 1 }, { type: 'bat', x: 7, z: -5 }, { type: 'bat', x: 11, z: 5 }],
    boss: {
      type: 'alpha', x: 10, z: -2,
      intro: [{ who: 'Bóng Thú đầu đàn', text: 'GRRRRR...' }, { who: 'Trung', text: 'Đừng lùi. Chỉ cần mình giữ ngọn đèn không tắt.' }],
      outro: [{ who: 'Trung', text: 'Nó tan thành khói rồi... Mảnh Nhật mờ nhạt ở phía chân trời đang gọi mình.' }],
    },
    pages: [{ x: -12.5, z: -3.5 }, { x: 1, z: -6 }, { x: 6.5, z: 6.5 }],
    reward: { lamp: 1, text: 'Ngọn đèn sáng hơn một chút.' },
  },
  // ------------------------------------------------------------------ Chương 1
  {
    name: 'Chương 1 · Thủy quốc', place: 'Điện Thủy trong lòng nước', next: 'Cổng ánh sáng dẫn tới Hỏa quốc',
    arena: {
      halfW: 16, halfD: 9, spawn: { x: -14, z: 0 }, colors: COL.water,
      lanterns: [{ x: -14.5, z: -7, light: true, save: true }, { x: 14.5, z: 7, light: true, save: true }, { x: -14.5, z: 7 }],
      rocks: [{ x: -8, z: -5.2, s: 1.3 }, { x: -2.5, z: 5.8, s: 1.3 }, { x: 8, z: 4, s: 1.0 }, { x: 9, z: -5, s: 1.1 }],
      decor: [
        { kind: 'water', x: -10, z: 0, w: 5, d: 3, color: 0x3a8ac0 }, { kind: 'pillar', x: -6, z: -8, h: 3.4, color: 0x6a9ab0 }, { kind: 'pillar', x: -6, z: 8, h: 3.4, color: 0x6a9ab0 },
        { kind: 'pillar', x: 6, z: -8, h: 3.4, color: 0x6a9ab0 }, { kind: 'pillar', x: 6, z: 8, h: 3.4, color: 0x6a9ab0 }, { kind: 'banner', x: 13, z: -8.2, color: 0x7fe3ff }, { kind: 'banner', x: 13, z: 8.2, color: 0x7fe3ff },
      ],
      gates: [{ id: 'g1', axis: 'z', x: 1.5, z: 0, len: 18, color: 0x3a7a9a }],
      crystals: [{ id: 'c1', x: -8, z: -7.4 }, { id: 'c2', x: -2.5, z: 7.6 }],
      exit: { x: 14.5, z: 0 },
    },
    intro: [
      { who: 'Giới thiệu', text: 'Thủy quốc: điện đá dưới đáy hồ, nơi Đại tư tế nắm giữ Mảnh Nhật Thủy. Một cổng nước chắn lối vào sâu bên trong.' },
      { who: 'Trung', text: 'Cổng chỉ mở khi hai tinh thể sáng lên. Tia sáng nảy qua tường... có lẽ mình bắn vòng được.' },
    ],
    objectiveTalk: '',
    npcs: [],
    waves: [{ type: 'bat', x: -5, z: -2 }, { type: 'bat', x: -4, z: 3 }, { type: 'wolf', x: -6, z: 1 }, { type: 'wolf', x: -9, z: 5 }],
    boss: {
      type: 'priest', x: 10, z: 0,
      intro: [{ who: 'Đại tư tế Thủy', text: 'Kẻ rỗng mang ánh sáng... Mảnh Nhật Thủy không thuộc về ngươi.' }, { who: 'Trung', text: 'Ta không đến để cướp. Ta đến để thắp đèn.' }],
      outro: [{ who: 'Đại tư tế Thủy', text: 'Ánh sáng của ngươi... ấm hơn ánh sáng của chúng ta.' }, { who: 'Trung', text: 'Mảnh Nhật Thủy đã theo ta. Còn ba nữa.' }],
    },
    hint: 'Gợi ý: tinh thể nấp sau tảng đá. Hãy bắn Tia sáng (K) vào tường để tia nảy trúng nó.',
    pages: [{ x: -12, z: 6.5 }, { x: 11, z: -6.5 }],
    reward: { lamp: 1, text: 'Mảnh Nhật Thủy hòa vào đèn.' },
  },
  // ------------------------------------------------------------------ Chương 2
  {
    name: 'Chương 2 · Hỏa quốc', place: 'Trại lửa Hỏa quốc', next: 'Cổng ánh sáng dẫn tới Thổ quốc',
    arena: {
      halfW: 16, halfD: 9, spawn: { x: -14, z: 4 }, colors: COL.fire,
      lanterns: [{ x: -14.5, z: -7, light: true, save: true }, { x: 14.5, z: -7, light: true, save: true }],
      rocks: [{ x: 0, z: 2.5, s: 1.3 }, { x: 5, z: -5, s: 1.0 }, { x: -4, z: -2, s: 0.9 }],
      decor: [
        { kind: 'brazier', x: -8, z: -7.8, light: true }, { kind: 'brazier', x: 0, z: -8, light: true }, { kind: 'brazier', x: 8, z: -7.8 }, { kind: 'brazier', x: -8, z: 7.8 }, { kind: 'brazier', x: 8, z: 7.8, light: true },
        { kind: 'crate', x: -11, z: 7 }, { kind: 'crate', x: -10.1, z: 7.4 }, { kind: 'stall', x: -11, z: -2, color: 0x9a3a2a }, { kind: 'banner', x: 14, z: 8, color: 0xff7a3a },
      ],
      exit: { x: 14.5, z: 0 },
    },
    intro: [
      { who: 'Giới thiệu', text: 'Hỏa quốc: trại lửa nơi binh lính canh giữ Mảnh Nhật Hỏa dưới trướng Tướng Hỏa.' },
      { who: 'Diệp', text: 'Này! Cậu có phải là kẻ mang ánh sáng mà họ đồn không? Tôi là Diệp, từng là lính Hỏa quốc.',
        alt: [{ if: 'diepLanhNhat', text: 'Cậu là Trung. Tôi là Diệp. Đi thôi, đừng làm tôi mất thời gian.' }] },
    ],
    npcs: [
      {
        id: 'diep', name: 'Diệp', x: -12, z: 3.5, style: { robe: 0xb03a2a, trim: 0xffc060, helm: 'none', weapon: 'none', glow: 0x222222, scale: 0.95, cape: 0x5a1a14 }, join: 'diep', mustTalk: true,
        dialog: [
          { who: 'Diệp', text: 'Tôi đào ngũ vì không muốn đốt thêm làng nào nữa. Cho tôi đi cùng cậu, tôi biết lối vào doanh trại Tướng Hỏa.',
            alt: [{ if: 'diepLanhNhat', text: 'Tôi đi cùng. Chỉ vì Tướng Hỏa, không phải vì cậu.' }] },
          { who: 'Trung', text: 'Cảm ơn cậu, Diệp.', alt: [{ if: 'diepLanhNhat', text: '(Trung thấy Diệp rất xa cách, dù anh không hiểu vì sao.)' }] },
          { who: 'Diệp', text: 'Đừng cảm ơn. Cứ đứng sau tôi, tôi sẽ ném lửa lo mấy con Bóng Thú.',
            alt: [{ if: 'diepLanhNhat', text: 'Lo mà tự đánh.' }] },
        ],
        after: [{ who: 'Diệp', text: 'Tôi đi theo cậu.', alt: [{ if: 'diepLanhNhat', text: '...' }] }],
      },
    ],
    waves: [{ type: 'wolf', x: -2, z: 5 }, { type: 'wolf', x: 3, z: -3 }, { type: 'bear', x: 5, z: 3 }, { type: 'bat', x: 2, z: -6 }, { type: 'bat', x: 9, z: 5 }],
    boss: {
      type: 'general', x: 10, z: 0,
      intro: [{ who: 'Tướng Hỏa', text: 'Kẻ phản bội và một thằng nhóc rỗng? Ta thiêu cả hai.' }, { who: 'Diệp', text: 'Cẩn thận Trung! Hắn đập đất, rồi vung kiếm thành vòng cung.', alt: [{ if: 'diepLanhNhat', text: 'Hắn đập đất. Tự tránh đi.' }] }],
      outro: [{ who: 'Tướng Hỏa', text: 'Ta... chỉ muốn lò lửa này không tắt...' }, { who: 'Trung', text: 'Nhát chém cuối của mình giờ có thể phóng ra sóng sáng!' }],
    },
    pages: [{ x: -11, z: -6 }, { x: 3, z: 7 }],
    reward: { lamp: 1, up: 'wave', text: 'Nâng cấp: nhát chém cuối phóng sóng sáng.' },
  },
  // ------------------------------------------------------------------ Chương 3
  {
    name: 'Chương 3 · Thổ quốc', place: 'Hang đá Thổ quốc', next: 'Cổng ánh sáng dẫn tới Phong quốc',
    arena: {
      halfW: 16, halfD: 9, spawn: { x: -14, z: 0 }, colors: COL.earth,
      lanterns: [{ x: -14.5, z: -7, light: true, save: true }, { x: 14.5, z: 7, light: true, save: true }],
      rocks: [{ x: -7, z: 4, s: 1.6 }, { x: 0, z: -4, s: 1.4 }, { x: 4, z: 5, s: 1.2 }, { x: -3, z: 0, s: 0.8 }],
      decor: [
        { kind: 'pillar', x: -9, z: -6, h: 3.8, color: 0x8a7448 }, { kind: 'pillar', x: -9, z: 6, h: 3.8, color: 0x8a7448 }, { kind: 'pillar', x: 2, z: 0, h: 3.8, color: 0x8a7448 },
        { kind: 'pillar', x: 9, z: -6, h: 3.8, color: 0x8a7448 }, { kind: 'pillar', x: 9, z: 6, h: 3.8, color: 0x8a7448 }, { kind: 'brazier', x: -12, z: 7.8, fire: 0xffc23a }, { kind: 'crate', x: 12.5, z: -7.5 },
      ],
      exit: { x: 14.5, z: 0 },
    },
    intro: [
      { who: 'Giới thiệu', text: 'Thổ quốc: hang đá khổng lồ nơi Vua Thổ khoác giáp đá canh giữ Mảnh Nhật Thổ.' },
      { who: 'Trầm', text: 'Dừng bước, hai đứa nhóc. Ta là Trầm, người vẽ bản đồ cả bốn nước. Muốn qua hang này thì phải nghe ta.' },
    ],
    npcs: [
      {
        id: 'tram', name: 'Trầm', x: -11.5, z: 0.5, style: { robe: 0x5a4a30, trim: 0xd9b25a, helm: 'hood', weapon: 'staff', glow: 0xffd24a, scale: 0.95, cape: 0x2e2416 }, join: 'tram', mustTalk: true,
        dialog: [
          { who: 'Trầm', text: 'Vua Thổ mặc giáp đá, đòn nào cũng nặng. Đánh vào lúc hắn đập xong, tay hắn nặng nên chậm.' },
          { who: 'Trầm', text: 'Bản đồ làng chài ta vẽ cho con còn không? Con luôn lạc đường...',
            alt: [{ if: 'banDoLangBiXoa', text: 'Ta vẽ tặng con bản đồ làng chài, mà trông con như chưa từng thấy nó bao giờ.' }] },
          { who: 'Trung', text: 'Cháu sẽ nhớ đường nhờ bà và đèn.', alt: [{ if: 'banDoLangBiXoa', text: 'Cháu... không nhớ đường nào trong làng cả.' }] },
          { who: 'Trầm', text: 'Ta ở lại cổng này một lát, rồi sẽ theo hai đứa tới Phong quốc.' },
        ],
        after: [{ who: 'Trầm', text: 'Hạ hắn đi, rồi ta đưa lối sang Phong quốc.' }],
      },
    ],
    waves: [{ type: 'bear', x: -2, z: 5 }, { type: 'bear', x: 3, z: -5 }, { type: 'wolf', x: 0, z: 1 }, { type: 'wolf', x: 6, z: 1 }, { type: 'bat', x: 8, z: -2 }],
    boss: {
      type: 'earthKing', x: 10, z: 0,
      intro: [{ who: 'Vua Thổ', text: 'Núi không bao giờ lùi bước trước một ngọn đèn.' }, { who: 'Diệp', text: 'Hắn bắn đá văng ra theo hình quạt. Dùng Lao quang xuyên qua!', alt: [{ if: 'diepLanhNhat', text: 'Hắn bắn đá. Tránh.' }] }],
      outro: [{ who: 'Vua Thổ', text: 'Ánh sáng này... không lạnh như Mảnh Nhật.' }, { who: 'Trung', text: 'Lao quang giờ để lại một tấm khiên sáng sau lưng mình.' }],
    },
    pages: [{ x: -13, z: 6.5 }, { x: 12, z: -2 }],
    reward: { lamp: 1, up: 'shield', text: 'Nâng cấp: Lao quang để lại khiên sáng chặn đạn.' },
  },
  // ------------------------------------------------------------------ Chương 4
  {
    name: 'Chương 4 · Phong quốc', place: 'Cầu gió trên vực', next: 'Cổng ánh sáng dẫn tới Đỉnh Nhật Lặn', survive: 60,
    arena: {
      halfW: 18, halfD: 5, spawn: { x: -16, z: 0 }, colors: COL.wind,
      lanterns: [{ x: -16.5, z: -3.5, light: true, save: true }, { x: 16.5, z: 3.5, light: true, save: true }],
      rocks: [{ x: -4, z: 2.5, s: 0.7 }, { x: 4, z: -2.5, s: 0.7 }],
      decor: [{ kind: 'banner', x: -11, z: -4.3, color: 0xd9f4ff }, { kind: 'banner', x: 0, z: 4.3, color: 0xd9f4ff }, { kind: 'banner', x: 11, z: -4.3, color: 0xd9f4ff }, { kind: 'pillar', x: -7, z: 4.4, h: 2.4, color: 0x9ec3d6 }, { kind: 'pillar', x: 7, z: -4.4, h: 2.4, color: 0x9ec3d6 }],
      exit: { x: 17, z: 0 },
    },
    intro: [
      { who: 'Giới thiệu', text: 'Phong quốc: cây cầu gió bắc qua vực sâu. Mảnh Nhật Phong ở phía bên kia, nơi Vô Danh đang chờ.' },
      { who: 'Trầm', text: 'Ta ở lại giữ đầu cầu. Hai đứa đi đi, nhưng nhớ: kẻ phía bên kia không thể bị đánh bại.' },
      { who: 'Vô Danh', text: 'Người giữ ánh sáng đời trước... ta đã quên cả tên mình. Đưa ngọn đèn đây.' },
    ],
    objectiveTalk: '',
    npcs: [
      { id: 'tram2', name: 'Trầm', x: -14, z: -1.5, style: { robe: 0x5a4a30, trim: 0xd9b25a, helm: 'hood', weapon: 'staff', glow: 0xffd24a, scale: 0.95, cape: 0x2e2416 }, stay: true,
        dialog: [{ who: 'Trầm', text: 'Cầm cự đi. Dùng Bừng Sáng để tránh đòn, nó bay được lâu hơn rồi. Sống sót là đủ.' }, { who: 'Trầm', text: 'Ta giữ cầu. Đừng ngoái lại.' }] },
    ],
    waves: [],
    boss: {
      type: 'nameless', x: 8, z: 0, hp: 1500, survive: true,
      intro: [{ who: 'Vô Danh', text: 'Ngươi cầm đèn mà không biết đèn để làm gì. Ta sẽ chỉ cho ngươi.' }, { who: 'Hệ thống', text: 'Vô Danh không thể bị hạ. Hãy cầm cự 60 giây, dùng Bừng Sáng để né đòn.' }],
      outro: [{ who: 'Vô Danh', text: 'Chạy đi. Ngọn đèn sẽ tự dẫn ngươi tới Đỉnh Nhật Lặn.' }, { who: 'Trung', text: 'Hắn mạnh hơn mọi thứ mình từng gặp... nhưng mình vẫn còn thở.' }],
    },
    pages: [{ x: -9, z: 3 }, { x: 10, z: -3 }],
    reward: { lamp: 1, up: 'fly', text: 'Nâng cấp: Bừng Sáng bay 6 giây.' },
  },
  // ------------------------------------------------------------------ Chương 5
  {
    name: 'Chương 5 · Đỉnh Nhật Lặn', place: 'Đỉnh Nhật Lặn', next: '', final: true,
    arena: {
      halfW: 13, halfD: 8, spawn: { x: -10, z: 4 }, colors: COL.dusk,
      lanterns: [{ x: -11.5, z: -6, light: true, save: true }, { x: 11.5, z: -6, light: true }],
      rocks: [{ x: -4, z: -3, s: 1.2 }, { x: 5, z: 3.5, s: 1.0 }, { x: 8, z: -4, s: 0.8 }],
      decor: [{ kind: 'pillar', x: -9, z: 0, h: 3.5, color: 0xa86aa0 }, { kind: 'pillar', x: 9, z: 0, h: 3.5, color: 0xa86aa0 }, { kind: 'brazier', x: 0, z: -7.5, fire: 0xff9a5a }],
    },
    intro: [
      { who: 'Giới thiệu', text: 'Đỉnh Nhật Lặn: nơi mặt trời bị cắt làm bốn từ ba trăm năm trước. Mọi thứ đều dẫn về đây.' },
      { who: 'Vô Danh', text: 'Ngươi tới rồi. Hãy giữ ánh sáng, và ngươi cũng sẽ không còn nhớ tên mình.' },
      { who: 'Trung', text: 'Bà từng nói: đèn không đuổi được đêm, nó chỉ giúp người ta thấy đường. Ta sẽ thắp nó.' },
    ],
    npcs: [],
    waves: [],
    boss: {
      type: 'nameless', x: 6, z: 0, hp: 1200, finale: true,
      intro: [{ who: 'Vô Danh', text: 'Hãy tới đây, người giữ ánh sáng mới.' }],
      outro: [],
    },
    pages: [{ x: -11, z: 2 }],
    reward: null,
  },
];

export const ENDINGS = {
  returnLess: {
    title: 'Kết thúc: Trả ánh sáng',
    text: 'Trung trả lại ánh sáng cho mặt trời. Bầu trời sáng lên, Bóng Thú tan biến. Nhưng anh quên hết mọi thứ: bà Lụa, làng chài, cả những người bạn. Diệp ngồi cạnh anh, mở cuốn sổ tay còn thiếu trang và đọc cho anh nghe từng câu chuyện cũ.',
  },
  returnFull: {
    title: 'Kết thúc: Nhớ tên',
    text: 'Trung trả lại ánh sáng, và mười hai trang sổ tay lấp lánh trong tay anh. Mặt trời sáng trở lại, và anh vẫn nhớ. Quay sang người bạn đồng hành, anh gọi đúng tên cô: "Diệp". Cô bật cười, lần đầu tiên.',
  },
  keep: {
    title: 'Kết thúc: Người giữ ánh sáng mới',
    text: 'Trung giữ ánh sáng cho riêng mình. Anh mạnh lên mỗi ngày, nhưng ký ức rơi rụng từng chút một. Nhiều năm sau, trên Đỉnh Nhật Lặn, có một người giữ đèn không còn nhớ tên mình. Người ta gọi anh là Vô Danh.',
  },
};
