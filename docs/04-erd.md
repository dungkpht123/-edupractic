# 4. ERD PostgreSQL

Cơ sở dữ liệu có 47 bảng. Ba sơ đồ dưới đây bao quát toàn bộ các bảng hiện hành; mục 4.3 nhóm chúng theo chức năng. Dấu chấm đầu dòng là cột bắt buộc, `<<UK>>` là duy nhất, cặp cột trong ngoặc là khóa ghép.

Để sơ đồ dễ đọc, một số khóa ngoại chỉ ghi "ai thực hiện" (người duyệt, người chấm, người điểm danh) trong danh sách cột mà không vẽ đường nối về `users`.

## 4.1. Người dùng, kế hoạch và phân công

![ERD phần 1](diagrams/erd-1-to-chuc.svg)

## 4.2. Lịch, hồ sơ, bài tập, nhật ký và trao đổi

![ERD phần 2](diagrams/erd-2-trien-khai.svg)

## 4.3. Đánh giá, kết quả và hệ thống

![ERD phần 3](diagrams/erd-3-danh-gia-he-thong.svg)

Ô màu cam là bảng đã có ở sơ đồ 1.

## 4.4. Các bảng theo nhóm

| Nhóm | Bảng |
|---|---|
| Định danh | `users`, `user_roles`, `refresh_tokens`, `role_permissions` |
| Hồ sơ | `student_profiles`, `lecturer_profiles`, `mentor_profiles` |
| Danh mục | `academic_years`, `majors`, `student_classes`, `host_schools` |
| Kế hoạch | `internship_plans`, `plan_status_history`, `plan_host_schools`, `plan_directives` |
| Phân công | `delegations`, `internship_groups`, `enrollments`, `group_memberships` |
| Lịch | `activities`, `attendances`, `check_ins` |
| Bài tập sau buổi | `homework`, `homework_submissions`, `homework_files` |
| Nhật ký kiến tập | `journal_entries` |
| Minh chứng | `evidence_requirements`, `submissions`, `submission_files`, `submission_closures` |
| Tài liệu | `documents` |
| Nhận xét | `feedbacks` |
| Đánh giá | `evaluation_criteria`, `grade_levels`, `evaluations`, `evaluation_scores`, `grade_proposals`, `enrollment_results`, `result_versions` |
| Trao đổi | `messages`, `message_reads` |
| Hệ thống | `notifications`, `notification_recipients`, `reminder_sends`, `audit_logs`, `site_ratings`, `site_rating_scores` |

## 4.5. Các quyết định thiết kế

**Ghi danh là trung tâm.** Minh chứng, điểm danh, nhận xét, phiếu và kết quả đều gắn vào `enrollments`, không gắn thẳng vào sinh viên. Nhờ vậy một sinh viên tham gia nhiều đợt vẫn có dữ liệu tách bạch.

**Họ tên, email, điện thoại chỉ nằm ở `users`.** Ba bảng hồ sơ chỉ chứa phần riêng của từng loại người. Cán bộ quản lý tạo hồ sơ trước, tài khoản ở trạng thái `PENDING` và chưa đăng nhập được cho đến khi quản trị viên kích hoạt.

**Khóa ngoại ghép mang theo `plan_id`.** Cách này để CSDL tự từ chối dữ liệu trộn giữa hai đợt, ví dụ xếp sinh viên đợt 1 vào nhóm của đợt 2, hoặc chấm theo tiêu chí của kế hoạch khác. Đổi lại, vài bảng có thêm một cột `plan_id` lặp lại. Cột này không bao giờ đổi giá trị nên không có nguy cơ lệch.

**Chỉ tiêu nằm ở `plan_host_schools`.** Lịch sử hợp tác của cơ sở được suy ra từ bảng này, không cần bảng riêng.

**Mỗi lần nộp là một dòng trong `submissions`.** Trạng thái hiện tại của hạng mục là lần nộp có số thứ tự lớn nhất, bỏ qua các lần sinh viên đã thu hồi. Không có cột trạng thái tổng hợp nên không thể lệch với lịch sử.

**Một hoạt động thuộc một nhóm.** Khi tạo cho nhiều nhóm, hệ thống tạo mỗi nhóm một bản, vì mỗi nhóm có trạng thái hoàn thành và điểm danh riêng.

**Không có bảng thread riêng.** Mỗi tin nhắn thuộc một ghi danh (trao đổi của sinh viên) hoặc một nhóm (trao đổi giữa người hướng dẫn), CHECK bảo đảm đúng một trong hai. `message_reads` ghi mỗi người đã đọc đến đâu.

**Đóng nhận bài là một dòng trong `submission_closures`.** Có dòng cho cặp nhóm và hạng mục nghĩa là đã đóng, mở lại thì xóa dòng. Lịch sử đóng, mở nằm trong `audit_logs`.

**Học kỳ, khoa, khóa học** là ba cột `internship_plans.semester`, `majors.faculty`, `student_classes.cohort`, đều để trống được. Trang so sánh gom dòng trống vào "Chưa ghi khóa" và "Chưa ghi khoa".

**Tiêu chí và thang xếp loại thuộc từng kế hoạch.** Trường đổi quy định năm sau thì kết quả năm trước không bị ảnh hưởng.

## 4.6. Những điều CSDL không tự bảo đảm

Các quy tắc sau phụ thuộc thời điểm hoặc nhiều dòng dữ liệu, nên do service kiểm tra trong transaction và phải có test riêng:

- **Chỉ tiêu (BR-05).** Service phải khóa dòng `plan_host_schools` bằng `SELECT ... FOR UPDATE` trước khi đếm. Tôi đã chạy thử hai người cùng xếp vào suất cuối của cơ sở có chỉ tiêu 2: không khóa thì thành 3 sinh viên, có khóa thì một người bị từ chối.
- **Giáo viên đúng cơ sở (BR-06).** Không dùng khóa ngoại, vì giáo viên có thể chuyển trường về sau mà lịch sử cũ vẫn phải đúng.
- **Khóa dữ liệu theo trạng thái kế hoạch (BR-09, BR-22).** Service kiểm tra trạng thái kế hoạch trước mọi thao tác ghi.

## 4.7. Hướng mở rộng

| Nhu cầu sau này | Thay đổi cần làm |
|---|---|
| Nhiều khoa dùng chung hệ thống | Thêm bảng `departments`, thêm khóa ngoại ở `internship_plans` và `users` |
| Một nhóm nhiều giáo viên hướng dẫn | Thay `lecturer_id`, `mentor_id` bằng bảng nối, thêm người phụ trách vào phiếu đánh giá |
| Thêm phía chấm thứ ba | Thêm giá trị vào `supervisor_kind`, chuyển hai cột trọng số thành bảng |
| Gửi email | Thêm bảng hàng đợi gửi, ghi cùng transaction với thông báo |
