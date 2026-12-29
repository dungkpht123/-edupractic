# Dùng thử EduPractic với dữ liệu mô phỏng

Mở [trang đăng nhập](http://127.0.0.1:5173/login). Tra mật khẩu theo tên đăng nhập trong `apps/api/demo-accounts.local`. Mỗi tài khoản mẫu có mật khẩu riêng. Tệp này chỉ dùng trên máy phát triển và được Git bỏ qua. Không đưa tệp mật khẩu hay cơ sở dữ liệu mẫu vào bản bàn giao vận hành.

| Tài khoản | Vai trò | Thao tác gợi ý |
|---|---|---|
| `demo.ql` | Cán bộ quản lý | Mở đợt `DEMO-KT-26B`, tìm mã `65A140209001`, xem điểm danh, xuất tiến độ từng nhóm. |
| `demo.ld` | Lãnh đạo | Xem kế hoạch học kỳ II `DEMO-KT-27A` đang chờ phê duyệt. |
| `gvkt01` | Giảng viên | Xem báo cáo chờ duyệt và phiếu đánh giá nháp của nhóm Toán. |
| `demo.hd01` | Giáo viên hướng dẫn | Xem phiếu dự giờ và lịch hoạt động tại trường tiếp nhận. |
| `65a140209001` | Sinh viên khóa 65 | Xem lịch, tải phiếu dự giờ và theo dõi báo cáo chờ duyệt. |
| `65a140209007` | Sinh viên khóa 65 | Xem yêu cầu chỉnh sửa phiếu dự giờ và nộp lại. |
| `64a140209001` | Sinh viên khóa 64 | Mở kết quả đã công bố của `DEMO-KT-26A`. |

Các luồng mới cần hai tài khoản cùng nhóm, dữ liệu mẫu chưa có sẵn nên phải tự tạo:

| Luồng | Cách thử |
|---|---|
| Nhật ký | Sinh viên `65a140209001` viết và nộp nhật ký tuần này, `demo.hd01` xác nhận, `gvkt01` kiểm tra. |
| Đóng nhận bài | `gvkt01` mở Theo dõi & minh chứng, chọn "Đóng, mở nhận bài", đóng một hạng mục. Sinh viên của nhóm Toán chưa nộp sẽ nhận thông báo và không nộp được. |
| Nộp trễ | Sau hạn của hạng mục, sinh viên nộp bài. `gvkt01` nhận thông báo "Có bài nộp trễ hạn". |
| Bài tập sau buổi | `demo.hd01` mở Lịch trình & nhiệm vụ, chọn "Bài tập" ở một buổi và giao bài. `65a140209001` nộp link, `demo.hd01` duyệt. |
| Trao đổi | `65a140209001` gửi câu hỏi ở trang Trao đổi, `gvkt01` hoặc `demo.hd01` trả lời. |
| Chỉ đạo | `demo.ld` mở `DEMO-KT-27A`, gửi yêu cầu điều chỉnh. `demo.ql` phản hồi. |

Xem trước [danh sách tài khoản](Demo-giao-dien-tai-khoan.png) và [biểu mẫu thêm tài khoản](Demo-them-tai-khoan.png).

## Phạm vi

Dữ liệu mô phỏng theo thời điểm 16/12/2026. Tên và mã ngành, trường lấy từ [danh mục có sẵn](../apps/api/prisma/data/vinh-university.json). Hồ sơ cá nhân, hoạt động, phân công và kết quả đều là giả lập. Các địa chỉ email dùng miền `example.test`.

Mở [bảng kết quả khóa 64](Demo-ket-qua-khoa-64.xlsx) hoặc [báo cáo theo nhóm khóa 65](Demo-tien-do-khoa-65.pdf) để xem số liệu tại thời điểm nạp.

- Khóa 64 đã kết thúc đợt tháng 3/2026 với 58 sinh viên hoàn thành và 2 sinh viên chưa hoàn thành.
- Khóa 65 có 60 sinh viên trong 6 nhóm, mỗi nhóm 10 người. Đợt tháng 12/2026 có 4 buổi đã hoàn tất và 3 buổi sắp tới cho mỗi nhóm.
- Kế hoạch tháng 3/2027 chờ lãnh đạo duyệt, chưa phân nhóm.
- Ngoài ba đợt chính, có thêm các tình huống thử trạng thái như bản nháp, đã duyệt, đã hủy và sinh viên chưa xếp nhóm. Vì vậy tổng số hồ sơ trong danh sách có thể lớn hơn số sinh viên đã phân nhóm.
- Điểm mẫu tính theo tỷ trọng 40% giảng viên và 60% giáo viên hướng dẫn tại trường. Đây là cấu hình minh họa.

## Nạp trên máy phát triển khác

Sau khi cấu hình `apps/api/.env` cho PostgreSQL cục bộ của dự án, chạy tại thư mục gốc.

```powershell
pnpm db:up
pnpm db:migrate
pnpm db:import-vinh
pnpm db:demo
```

Lệnh cuối tạo riêng bộ mẫu cho cơ sở dữ liệu `edupractic` và lưu minh chứng trong `apps/api/storage`. Khi đã có ba kế hoạch chính, lệnh giữ nguyên bộ chính và kiểm tra các tình huống minh họa bổ sung trong `demo-gallery.ts`. Nếu trùng một phần, lệnh dừng để giữ nguyên dữ liệu. Chạy lại không đặt lại mật khẩu, không khôi phục tệp đã xóa và không đặt lại kết quả đã sửa. `pnpm dev` không tự nạp bộ mẫu.

## Bộ dữ liệu mở rộng

`pnpm --filter @edupractic/api db:demo-more` nạp thêm 50 sinh viên, 6 giảng viên, 9 giáo viên cơ sở tại 9 trường và 4 kế hoạch. Cần có sẵn tài khoản `demo.ql`, `demo.ld`, danh mục ngành, trường và năm học 2026-2027.

| Mã | Thời gian | Trạng thái | Quy mô |
|---|---|---|---|
| DEMO-KT-26C | 05/10–23/10/2026 | Đã kết thúc | 18 sinh viên, 3 trường |
| DEMO-KT-26D | 14/12–31/12/2026 | Đã công bố | 20 sinh viên, 4 trường, đủ các bước chấm điểm |
| DEMO-KT-27B | 22/02–12/03/2027 | Đã duyệt | 12 sinh viên, 2 trường |
| DEMO-KT-27C | 22/03–09/04/2027 | Dự thảo | Chưa xếp sinh viên |

- Thời gian nằm trong năm học 2026-2027 của Nghệ An theo Quyết định 3747/QĐ-UBND ngày 14/8/2026: khai giảng 05/9, học kỳ I kết thúc trước 17/01, kết thúc năm học trước 31/5. Các đợt tránh Tết Dương lịch, Tết Nguyên đán và Giỗ Tổ Hùng Vương.
- Đây là lịch minh họa, không phải kế hoạch kiến tập chính thức của Trường Đại học Vinh.
- Đánh giá web trong bộ này có chữ `[Dữ liệu mẫu]` ở đầu góp ý. Không dùng các đánh giá đó làm kết quả khảo sát.
- Bài nộp minh chứng trong bộ này không có tệp đính kèm.
- Tài khoản và mật khẩu nằm trong `apps/api/demo-more-accounts.local`, không đưa lên Git.
- Chạy lại thì lệnh dừng, không nạp lần hai. Cơ sở dữ liệu ngoài máy này cần thêm `--live`.
