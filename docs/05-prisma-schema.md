# 5. Database Schema bằng Prisma

| File | Nội dung |
|---|---|
| [database/schema.prisma](database/schema.prisma) | 30 model, 14 enum, khóa, chỉ mục |
| [database/constraints.sql](database/constraints.sql) | CHECK, chỉ mục duy nhất có điều kiện, trigger mà Prisma không diễn đạt được |

Hai file này là bản thiết kế. Ở PHASE 2 chúng được chép vào `apps/api/prisma` và `constraints.sql` được gộp vào migration đầu tiên.

Các bảng thêm sau thiết kế chỉ có trong [schema đang chạy](../apps/api/prisma/schema.prisma) (40 model) và [các migration](../apps/api/prisma/migrations/).

## 5.1. Đã kiểm chứng

Kiểm tra ngày 16/12/2026 với Prisma 7.10.1 và PostgreSQL 18.7 chạy trong container tạm:

- `prisma validate` hợp lệ, `prisma generate` sinh client thành công, SQL sinh ra chạy được.
- 54 trên 54 ca kiểm tra đạt. Các ca gồm một kịch bản hợp lệ từ lập kế hoạch đến kết quả, và các lần cố tình vi phạm để xác nhận đúng ràng buộc chặn lại.
- Quá trình này phát hiện một lỗi thiết kế và đã sửa: phiếu đánh giá từng có thể được nộp khi chưa có điểm, vì CHECK trong PostgreSQL cho qua khi biểu thức ra `NULL`.

| Nhóm | Ví dụ vi phạm đã bị CSDL chặn |
|---|---|
| Tài khoản | Tên đăng nhập trùng khác chữ hoa thường, tài khoản hoạt động không có mật khẩu |
| Kế hoạch | Trọng số 60/60, tự duyệt kế hoạch mình trình, công bố khi chưa duyệt |
| Phân công | Đoàn đến cơ sở ngoài kế hoạch, xếp vào nhóm của đợt khác, ghi danh hai lần |
| Minh chứng | Nộp lần hai khi lần một đang chờ, trả lại không có lý do |
| Đánh giá | Điểm vượt tối đa, tiêu chí của phía khác, hai kết quả cho một sinh viên |
| Lịch sử | Sửa, xóa nhật ký, xóa kế hoạch hoặc sinh viên đã có dữ liệu |

Chưa kiểm chứng ở giai đoạn này: hiệu năng với dữ liệu lớn, và các quy tắc do service bảo đảm, vì chưa có code.

## 5.2. Quy ước

- **Khóa chính** là UUID v7: không đoán được số lượng bản ghi qua URL và vẫn tăng dần theo thời gian.
- **Mã hiển thị** như SV001, KH-2026-01, CS01, ĐK01 do người dùng nhập và là duy nhất. TK, HD, TB là số tự tăng (`seq`), giao diện tự thêm tiền tố.
- **Thời điểm** lưu bằng `timestamptz`, hiển thị theo giờ Việt Nam. Ngày không có giờ dùng `date`.
- **Điểm** dùng `numeric`, không dùng số thực.
- **Xóa** mặc định bị chặn (`Restrict`). Chỉ xóa dây chuyền ở bốn bảng phụ thuộc hoàn toàn vào bảng cha: vai trò, phiên đăng nhập, điểm chi tiết, người nhận thông báo.

## 5.3. Ánh xạ từ biểu mẫu prototype sang CSDL

| Trường trên prototype | Lưu ở đâu |
|---|---|
| Sinh viên: mã, họ tên | `student_profiles.student_code`, `users.full_name` |
| Sinh viên: ngành/lớp | `student_profiles.class_id`, ngành suy ra từ lớp |
| Sinh viên: nhóm, cơ sở | `enrollments.group_id`, cơ sở suy ra từ nhóm và đoàn |
| Kế hoạch: thời gian | Tách thành `start_date` và `end_date` |
| Cơ sở: chỉ tiêu, trạng thái | `plan_host_schools.quota` và `status` |
| Đoàn: mã, tên nhóm | `delegations.code`, `internship_groups.name` |
| Đoàn: số sinh viên | Không lưu, đếm từ `enrollments` |
| Đoàn: giảng viên phụ trách | `internship_groups.lecturer_id` |
| Hoạt động: thời gian, nhóm | `activities.start_at`, `end_at`, `group_id` |
| Minh chứng: tình trạng nộp, xác nhận | Một trạng thái duy nhất ở `submissions.status` |
| Đánh giá: mức | `enrollment_results.grade_level_id` |
| Thông báo: đối tượng nhận | `target_role`, `target_plan_id`, `target_group_id` kết hợp bằng AND. Danh sách người nhận chốt lúc gửi |

## 5.4. Lưu ý phiên bản

Tại ngày 16/12/2026, nhãn `latest` của gói `prisma` trên npm trỏ tới **8.0.0-rc.43** (bản thử nghiệm), trong khi `@prisma/client` vẫn là **7.10.1**. Nếu cài `prisma` mà không ghi phiên bản thì hai gói lệch nhau. Vì vậy phải ghim cả hai ở `7.10.1`.

Prisma 7 cũng khác các bản cũ ở hai điểm: chuỗi kết nối nằm trong `prisma.config.ts` thay vì file schema, và client cần driver adapter `@prisma/adapter-pg`.
