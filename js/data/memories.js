/* Ký ức của Trung. Đốt một ký ức sẽ bật cờ `flag`; các chương sau đọc cờ này để đổi thế giới.
   pages: số trang sổ tay (tổng 12) cần nhặt để khôi phục dần ký ức.
   fromChapter: chương bắt đầu có thể bị đốt (ở sân tập bỏ qua giới hạn này). */
export const MEMORIES = [
  { id: 'ban-than', name: 'Gương mặt người bạn thân', fromChapter: 0, pages: 2,
    text: 'Người đã cùng Trung chạy dọc bến thuyền mỗi sáng sớm.',
    effect: 'Bạn thân của Trung trở thành một người lạ.', flag: 'banThanLaNguoiLa' },
  { id: 'ban-do-lang', name: 'Con đường trong làng', fromChapter: 0, pages: 2,
    text: 'Từng ngõ nhỏ, từng mái nhà, lối ra bờ biển.',
    effect: 'Bản đồ làng bị xóa, Trung không còn nhớ đường.', flag: 'banDoLangBiXoa' },
  { id: 'nang-cap-den', name: 'Cách chăm ngọn đèn', fromChapter: 0, pages: 2,
    text: 'Bà từng cầm tay Trung, chỉ cách khơi bấc và thêm dầu.',
    effect: 'Không thể nâng cấp đèn nữa.', flag: 'khongNangCapDen' },
  { id: 'giong-diep', name: 'Tiếng cười của Diệp', fromChapter: 2, pages: 2,
    text: 'Lần đầu Diệp cười giữa trại lửa Hỏa quốc.',
    effect: 'Lời thoại của Diệp với Trung trở nên lạnh nhạt.', flag: 'diepLanhNhat' },
  { id: 'bai-ru', name: 'Bài hát bà ru', fromChapter: 0, pages: 1,
    text: 'Giai điệu cũ kỹ hát bên ngọn đèn lồng.',
    effect: 'Trung không còn nhớ bài hát ru.', flag: 'quenBaiRu' },
  { id: 'mui-bien', name: 'Mùi gió biển buổi sớm', fromChapter: 0, pages: 1,
    text: 'Muối, cá khô và khói bếp.',
    effect: 'Làng chài trở nên xa lạ, thiếu hơi ấm.', flag: 'quenMuiBien' },
  { id: 'ten-thuyen', name: 'Tên con thuyền nhỏ', fromChapter: 0, pages: 1,
    text: 'Con thuyền gỗ Trung từng gọi là bạn.',
    effect: 'Con thuyền của làng chài không còn tên.', flag: 'quenTenThuyen' },
  { id: 'bua-com', name: 'Bữa cơm đầu tiên', fromChapter: 0, pages: 1,
    text: 'Bát cháo nóng bà đưa khi Trung còn bé.',
    effect: 'Trung không nhớ mình từng được ai đó nuôi nấng.', flag: 'quenBuaCom' },
];

// Ký ức KHÔNG BAO GIỜ được đưa vào danh sách đốt.
export const LOCKED_MEMORY = {
  id: 'cau-cua-ba', name: 'Lời của bà Lụa',
  text: 'Đèn không đuổi được đêm, nó chỉ giúp người ta thấy đường.',
};
