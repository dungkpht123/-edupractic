// Fictional participants. The major and school codes refer to data/vinh-university.json.
export const departments = [
  { code: 'SPT', major: '7140209', school: 'NA142', subject: 'Toán', lesson: 'Hàm số bậc hai và đồ thị', lecturer: 'Phan Đức Minh', mentor: 'Nguyễn Thu Hà' },
  { code: 'SPV', major: '7140217', school: 'NA138', subject: 'Ngữ văn', lesson: 'Điểm nhìn của người kể chuyện', lecturer: 'Trần Thị Thanh Huyền', mentor: 'Bùi Ngọc Mai' },
  { code: 'SPA', major: '7140231', school: 'NA147', subject: 'Tiếng Anh', lesson: 'Giving opinions in a group discussion', lecturer: 'Võ Khánh Linh', mentor: 'Lê Quỳnh Trang' },
  { code: 'SPL', major: '7140211', school: 'NA123', subject: 'Vật lí', lesson: 'Vận tốc và đồ thị độ dịch chuyển', lecturer: 'Lê Trọng Nghĩa', mentor: 'Đặng Hoàng Nam' },
  { code: 'SPH', major: '7140212', school: 'NA161', subject: 'Hóa học', lesson: 'Liên kết ion và liên kết cộng hóa trị', lecturer: 'Đinh Minh Châu', mentor: 'Phạm Hồng Nhung' },
  { code: 'SPTH', major: '7140210', school: 'NA117', subject: 'Tin học', lesson: 'Cấu trúc rẽ nhánh trong Python', lecturer: 'Nguyễn Quốc Tuấn', mentor: 'Hồ Mạnh Hùng' },
];

export const plans = [
  { code: 'DEMO-KT-26A', name: 'Kiến tập sư phạm THPT – Khóa 64, học kỳ II', year: 2025, start: '2026-03-02', semester: 2, status: 'CLOSED', cohort: 64 },
  { code: 'DEMO-KT-26B', name: 'Kiến tập sư phạm THPT – Khóa 65, học kỳ I', year: 2026, start: '2026-12-07', semester: 1, status: 'PUBLISHED', cohort: 65 },
  { code: 'DEMO-KT-27A', name: 'Kiến tập công tác chủ nhiệm – Học kỳ II', year: 2026, start: '2027-03-08', semester: 2, status: 'SUBMITTED', cohort: null },
] as const;

// Days relative to the Monday each three-week placement starts. Times are local to Nghệ An.
export function at(start: string, offset: number, hour: number, minute = 0) {
  const date = new Date(start);
  date.setUTCDate(date.getUTCDate() + offset);
  date.setUTCHours(hour - 7, minute);
  return date;
}

export const schedule = [
  { day: 0, hour: 8, title: 'Gặp mặt ban giám hiệu và nhận lớp', room: 'Phòng hội đồng', task: 'Trao đổi về nội quy, lịch học và quy trình liên hệ với giáo viên hướng dẫn.' },
  { day: 2, hour: 7, title: 'Dự giờ chuyên môn', room: 'Lớp 10A1', task: 'Ghi chép cách giao nhiệm vụ, thời gian chờ và phản hồi của học sinh.' },
  { day: 4, hour: 15, title: 'Sinh hoạt lớp cùng giáo viên chủ nhiệm', room: 'Lớp 10A1', task: 'Quan sát cách lớp trưởng điều phối phần tự đánh giá cuối tuần.' },
  { day: 8, hour: 9, title: 'Thảo luận sau dự giờ', room: 'Phòng bộ môn', task: 'Đối chiếu phiếu dự giờ và thống nhất một điều chỉnh cho hoạt động nhóm.' },
  { day: 10, hour: 8, title: 'Tổ chức hoạt động trải nghiệm', room: 'Phòng đa năng', task: 'Hỗ trợ các nhóm chuẩn bị sản phẩm và trình bày trước lớp.' },
  { day: 14, hour: 14, title: 'Dự sinh hoạt tổ chuyên môn', room: 'Phòng bộ môn', task: 'Trình bày đề xuất cải tiến hoạt động khởi động của tiết học.' },
  { day: 18, hour: 9, title: 'Tổng kết tại trường tiếp nhận', room: 'Phòng hội đồng', task: 'Đối chiếu hồ sơ và nhận phản hồi cuối đợt.' },
];

export const requirements = [
  { title: 'Phiếu dự giờ chuyên môn', reviewerKind: 'MENTOR', day: 9, description: 'Ghi rõ tiến trình bài học, tương tác trong lớp và một đề xuất điều chỉnh.' },
  { title: 'Báo cáo thu hoạch kiến tập', reviewerKind: 'LECTURER', day: 18, description: 'Phân tích một tình huống sư phạm và nêu kế hoạch rèn luyện cá nhân.' },
] as const;
export const comments = [
  'Em ghi rõ thời điểm chuyển hoạt động. Lần tới hãy đối chiếu thời gian thực tế với dự kiến của giáo án.',
  'Phần nhận xét có dẫn chứng từ câu trả lời của học sinh. Em nên ghi thêm cách giáo viên gợi mở khi các em còn lúng túng.',
  'Em chuẩn bị phiếu quan sát chu đáo. Có thể dành thêm thời gian theo dõi những học sinh ít phát biểu.',
  'Em đã phân biệt được nhiệm vụ cá nhân và nhiệm vụ nhóm. Nên thử thiết kế một câu hỏi kiểm tra nhanh cuối tiết.',
  'Đề xuất chia nhóm hợp lý. Em cần nêu rõ sản phẩm cần thu sau mỗi hoạt động.',
  'Ghi chép mạch lạc, có chú ý đến phản hồi của lớp. Em hãy bổ sung một tình huống cụ thể để thảo luận cùng tổ.',
];

const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hồ', 'Đặng', 'Nguyễn', 'Võ', 'Hoàng', 'Phan', 'Đinh', 'Trần', 'Lê', 'Bùi', 'Cao', 'Nguyễn', 'Trương', 'Đỗ', 'Dương', 'Thái'];
const women = ['Thị Hồng Anh', 'Ngọc Hân', 'Khánh Vy', 'Phương Thảo', 'Minh Thư', 'Thị Thu Hiền', 'Hà My', 'Bảo Ngọc', 'Mai Hương', 'Thùy Dương', 'Ngọc Trâm', 'Anh Thư', 'Thị Hải Yến', 'Quỳnh Anh', 'Thị Kim Oanh', 'Tú Uyên', 'Thanh Tâm', 'Hoài An', 'Diệu Linh', 'Thị Như Quỳnh', 'Thùy Trang', 'Khánh Chi', 'Minh Anh', 'Thị Thanh Nga', 'Gia Hân', 'Hương Giang', 'Ngọc Diệp', 'Cẩm Tú', 'Thị Thùy Linh', 'Thanh Trúc', 'Thị Huyền Trang'];
const men = ['Văn Dũng', 'Minh Khang', 'Trọng Hiếu', 'Đức Anh', 'Đình Phúc', 'Nhật Minh', 'Gia Bảo', 'Văn Huy', 'Đăng Khoa', 'Quốc Bảo', 'Minh Quân', 'Anh Tuấn', 'Trung Kiên', 'Đức Long', 'Xuân Sơn', 'Hữu Phước', 'Quang Hưng', 'Văn Hoàng', 'Hoài Nam', 'Thành Đạt', 'Khắc Duy', 'Đình Thắng', 'Tuấn Anh'];

export function student(cohort: number, department: number, index: number) {
  const n = (cohort - 64) * 60 + department * 10 + index;
  const female = (n * 7 + department) % 10 < [6, 9, 8, 5, 7, 4][department]!;
  const given = female ? women : men;
  const fullName = `${surnames[n * 9 % surnames.length]} ${given[n * 11 % given.length]}`;
  const code = `${cohort}A${departments[department]!.major.slice(1)}${String(index + 1).padStart(3, '0')}`;
  const dateOfBirth = new Date(Date.UTC(2005 + cohort - 64, (n * 7 + 3) % 12, 1 + (n * 17 + 4) % 28));
  return { code, fullName, dateOfBirth, gender: female ? 'FEMALE' as const : 'MALE' as const };
}
