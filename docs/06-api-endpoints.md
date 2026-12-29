# 6. Danh sách API Endpoint

Tiền tố chung: `/api/v1`. Tài liệu OpenAPI được sinh tự động từ code ở `/api/docs` (chỉ bật ở môi trường phát triển).

## 6.1. Quy ước

**Viết tắt vai trò:** QT quản trị viên, QL cán bộ quản lý, LĐ lãnh đạo, GV giảng viên, CS giáo viên cơ sở, SV sinh viên.

**Phạm vi:** GV và CS chỉ truy cập nhóm mình phụ trách, SV chỉ truy cập dữ liệu của mình, trừ khi ghi khác. Đối tượng ngoài phạm vi trả về 404.

**Header:** `Authorization: Bearer <access token>` và `X-Active-Role: MANAGER` (vai trò đang dùng, bắt buộc với người có nhiều vai trò).

**Danh sách:** nhận `page`, `pageSize` (tối đa 100), `search`, `status`, `sort`. Trả về:

```json
{ "data": [], "meta": { "page": 1, "pageSize": 20, "total": 40 } }
```

Danh sách hoạt động, nhật ký, minh chứng, nhận xét, ghi danh, phiếu, kết quả và tài liệu có thêm `counts`: số dòng theo từng trạng thái trong phạm vi người xem, không phụ thuộc `search` và bộ lọc. Giao diện dùng số này cho các ô số liệu phía trên bảng.

**Lỗi:** `message` là tiếng Việt để hiển thị, `code` để frontend xử lý.

```json
{ "statusCode": 409, "code": "QUOTA_EXCEEDED", "message": "Cơ sở chỉ còn 1 chỗ.", "details": { "remaining": 1 } }
```

| HTTP | Khi nào |
|---|---|
| 400 | Dữ liệu gửi lên sai định dạng |
| 401 | Chưa đăng nhập hoặc phiên hết hạn |
| 403 | Vai trò không có quyền thực hiện thao tác |
| 404 | Không tồn tại hoặc ngoài phạm vi |
| 409 | Trùng dữ liệu, hết chỉ tiêu, trạng thái đã thay đổi |
| 422 | Đúng định dạng nhưng vi phạm quy tắc nghiệp vụ |

**Chuyển trạng thái** dùng endpoint động từ riêng như `/submit`, `/approve`, không sửa `status` qua `PATCH`. Nhờ vậy mỗi bước có quyền và điều kiện rõ ràng.

## 6.2. Xác thực

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| POST | `/auth/login` | Công khai | Trả access token, đặt cookie refresh |
| POST | `/auth/refresh` | Cookie | Xoay vòng refresh token |
| POST | `/auth/logout` | Cookie | Thu hồi phiên |
| GET | `/auth/me` | Tất cả | Thông tin, các vai trò được cấp |
| POST | `/auth/change-password` | Tất cả | Thu hồi các phiên khác |
| GET | `/profile` | Tất cả | Thông tin cá nhân, nơi công tác |
| PATCH | `/profile` | Tất cả | Điện thoại, email. CS sửa được chức vụ |

## 6.3. Tài khoản, nhật ký

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/users` | QT, QL, LĐ | Lọc theo vai trò, trạng thái |
| GET | `/users/export` | QT, QL, LĐ | XLSX hoặc PDF cùng bộ lọc |
| POST | `/users` | QT, QL | Tạo tài khoản quản trị, quản lý, lãnh đạo |
| PATCH | `/users/:id` | QT, QL | Họ tên, email, điện thoại. Gửi kèm `roles` thì vai trò được đổi trong cùng giao dịch, sai một phần thì không lưu gì |
| PUT | `/users/:id/roles` | QT, QL | Thay toàn bộ danh sách vai trò |
| POST | `/users/:id/activate` | QT, QL | Cấp mật khẩu tạm, chỉ hiện một lần |
| POST | `/users/:id/reset-password` | QT, QL | Như trên, thu hồi mọi phiên |
| POST | `/users/:id/lock` | QT, QL | Có hiệu lực ngay |
| POST | `/users/:id/unlock` | QT, QL | |
| GET | `/audit-logs` | QT, QL, LĐ | Lọc theo người, đối tượng, hành động, thời gian; phân trang trên CSDL, không cắt ở 5.000 |
| GET | `/audit-logs/export` | QT, QL, LĐ | XLSX hoặc PDF của cùng bộ lọc, không kèm điểm chi tiết |
| GET | `/role-permissions/mine` | Tất cả | Các quyền của vai trò đang dùng |
| GET | `/role-permissions` | Quản trị cấp cao | Ma trận quyền |
| PUT | `/role-permissions` | Quản trị cấp cao | Thay toàn bộ ma trận |

QL không thao tác được với tài khoản quản trị viên và không cấp được vai trò này.

## 6.4. Danh mục và hồ sơ

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/academic-years` | QT, QL, LĐ | |
| GET | `/academic-years/export` | QT, QL, LĐ | |
| POST | `/academic-years` | QT | |
| PATCH | `/academic-years/:id` | QT | |
| GET | `/majors` | QT, QL, LĐ | |
| GET | `/majors/export` | QT, QL, LĐ | |
| POST | `/majors` | QT | |
| PATCH | `/majors/:id` | QT | Gồm ngừng sử dụng |
| GET | `/classes` | QT, QL, LĐ | |
| GET | `/classes/export` | QT, QL, LĐ | |
| POST | `/classes` | QT | |
| PATCH | `/classes/:id` | QT | |
| GET | `/students` | QL, LĐ | Toàn bộ hồ sơ sinh viên |
| GET | `/students/export` | QL, LĐ | XLSX hoặc PDF cùng bộ lọc |
| POST | `/students` | QL | Tạo người dùng `PENDING` kèm hồ sơ |
| GET | `/students/:id` | QL, LĐ, SV | SV chỉ xem hồ sơ của mình |
| PATCH | `/students/:id` | QL | |
| GET | `/students/me` | SV | Hồ sơ của mình |
| PATCH | `/students/me/contact` | SV | Chỉ điện thoại và email |
| GET | `/lecturers` | QL, LĐ | |
| GET | `/lecturers/export` | QL, LĐ | |
| POST | `/lecturers` | QL | |
| PATCH | `/lecturers/:id` | QL | |
| GET | `/mentors` | QL, LĐ | Lọc theo cơ sở |
| GET | `/mentors/export` | QL, LĐ | |
| POST | `/mentors` | QL | Phải chọn cơ sở |
| PATCH | `/mentors/:id` | QL | |
| GET | `/host-schools` | QL, LĐ | |
| GET | `/host-schools/export` | QL, LĐ | |
| POST | `/host-schools` | QL | |
| GET | `/host-schools/:id` | QL, LĐ | Kèm lịch sử hợp tác |
| PATCH | `/host-schools/:id` | QL | Gồm ngừng hợp tác |

## 6.5. Kế hoạch

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans` | QL, LĐ, GV, CS, SV | GV, CS, SV chỉ thấy kế hoạch mình tham gia, đã công bố |
| GET | `/plans/export` | QL, LĐ, GV, CS, SV | Cùng phạm vi danh sách |
| POST | `/plans` | QL | Tạo dự thảo |
| GET | `/plans/:id` | QL, LĐ, GV, CS, SV | |
| PATCH | `/plans/:id` | QL | Chỉ khi dự thảo |
| DELETE | `/plans/:id` | QL | Chỉ khi dự thảo và chưa từng trình |
| GET | `/plans/:id/evaluation-config` | QL, LĐ, GV, CS | Trọng số, tiêu chí, thang xếp loại |
| PUT | `/plans/:id/evaluation-config` | QL | Thay toàn bộ, chỉ khi dự thảo |
| GET | `/plans/:id/requirements` | QL, LĐ, GV, CS, SV | Hạng mục hồ sơ |
| POST | `/plans/:id/requirements` | QL | Chỉ khi dự thảo |
| PATCH | `/requirements/:id` | QL | Sau khi duyệt chỉ được gia hạn, kèm lý do |
| DELETE | `/requirements/:id` | QL | Chỉ khi dự thảo |
| GET | `/plans/:id/readiness` | QL, LĐ | Các phần còn thiếu trước khi trình, công bố, kết thúc |
| POST | `/plans/:id/submit` | QL | Dự thảo → chờ duyệt |
| POST | `/plans/:id/approve` | LĐ | Không được là người trình |
| POST | `/plans/:id/return` | LĐ | Bắt buộc lý do |
| POST | `/plans/:id/publish` | QL | Gửi thông báo cho các bên |
| POST | `/plans/:id/close` | QL | Điều kiện BR-22 |
| POST | `/plans/:id/cancel` | LĐ | Bắt buộc lý do |
| GET | `/plans/:id/history` | QL, LĐ | Lịch sử trạng thái |
| GET | `/plans/:id/directives` | QL, LĐ | Ý kiến chỉ đạo kèm phản hồi |
| POST | `/plans/:id/directives` | LĐ | `GUIDANCE` hoặc `ADJUSTMENT`, từ khi kế hoạch được trình |
| POST | `/directives/:id/answer` | QL | Phản hồi một lần |

`GET /plans` trả thêm `schoolCount` và `groupCount` trong phạm vi người xem. Nhận bộ lọc `academicYearId` và `semester`.

## 6.6. Cơ sở trong đợt, ghi danh, phân công

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/host-schools` | QL, LĐ | Kèm chỉ tiêu, số đã xếp, số còn lại |
| GET | `/plans/:id/host-schools/export` | QL, LĐ | XLSX hoặc PDF chỉ tiêu, đã xếp, còn trống |
| POST | `/plans/:id/host-schools` | QL | Thêm cơ sở dự kiến |
| PATCH | `/plans/:id/host-schools/:schoolId` | QL | Không hạ chỉ tiêu dưới số đã xếp |
| DELETE | `/plans/:id/host-schools/:schoolId` | QL | Chỉ khi chưa có đoàn |
| POST | `/plans/:id/host-schools/:schoolId/confirm` | QL | |
| POST | `/plans/:id/host-schools/:schoolId/decline` | QL | Chặn nếu còn sinh viên tại đó |
| GET | `/plans/:id/enrollments` | QL, LĐ, GV, CS | Lọc theo nhóm, cơ sở, trạng thái |
| GET | `/plans/:id/enrollments/export` | QL, LĐ, GV, CS | Cơ sở không có email và ngày sinh |
| POST | `/plans/:id/enrollments` | QL | Nhận danh sách sinh viên |
| GET | `/enrollments/:id` | QL, LĐ, GV, CS, SV | Trang chi tiết một sinh viên trong đợt |
| DELETE | `/enrollments/:id` | QL | Chỉ khi chờ xác nhận |
| POST | `/enrollments/:id/confirm` | QL | |
| POST | `/enrollments/:id/withdraw` | QL | Bắt buộc lý do |
| GET | `/plans/:id/delegations` | QL, LĐ | Kèm các nhóm |
| POST | `/plans/:id/delegations` | QL | |
| PATCH | `/delegations/:id` | QL | |
| DELETE | `/delegations/:id` | QL | Chỉ khi chưa có nhóm |
| POST | `/delegations/:id/groups` | QL | |
| GET | `/plans/:id/groups` | QL, LĐ, GV, CS, SV | |
| GET | `/plans/:id/groups/export` | QL, LĐ, GV, CS, SV | Phân công trong phạm vi được xem |
| GET | `/groups/:id` | QL, LĐ, GV, CS, SV | Kèm thành viên. SV không thấy liên hệ của bạn cùng nhóm |
| PATCH | `/groups/:id` | QL | Tên, giảng viên, giáo viên cơ sở |
| DELETE | `/groups/:id` | QL | Chỉ khi chưa có thành viên, hoạt động |
| POST | `/groups/:id/members` | QL | Xếp hoặc chuyển nhóm, cả danh sách hoặc không |
| DELETE | `/groups/:id/members/:enrollmentId` | QL | |

## 6.7. Lịch và điểm danh

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/activities` | QL, LĐ, GV, CS, SV | Lọc theo nhóm, khoảng ngày |
| GET | `/plans/:id/activities/export` | QL, LĐ, GV, CS, SV | |
| POST | `/plans/:id/activities` | QL, GV, CS | Nhận nhiều nhóm, tạo mỗi nhóm một bản |
| GET | `/activities/:id` | QL, LĐ, GV, CS, SV | |
| PATCH | `/activities/:id` | QL, GV, CS | Sau công bố cần lý do khi đổi giờ |
| POST | `/activities/:id/complete` | QL, GV, CS | |
| POST | `/activities/:id/cancel` | QL, GV, CS | Bắt buộc lý do |
| GET | `/activities/:id/attendances` | QL, LĐ, GV, CS | |
| GET | `/activities/:id/attendances/export` | QL, LĐ, GV, CS | |
| PUT | `/activities/:id/attendances` | GV, CS | Chỉ gửi các dòng đã đổi, kèm `seenAt` (`recordedAt` đã đọc). Người khác vừa ghi dòng đó thì trả 409 |
| POST | `/activities/:id/check-in` | SV | Tự xác nhận có mặt, BR-27 |

Bài tập sau buổi có 12 endpoint, xem [mục 13.7](13-bai-tap-sau-buoi.md).

## 6.8. Minh chứng

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/submissions` | QL, LĐ, GV, CS | Trạng thái hiện tại của từng sinh viên và hạng mục |
| GET | `/plans/:id/submissions/export` | QL, LĐ, GV, CS | Không kèm tệp gốc |
| GET | `/enrollments/:id/submissions` | QL, LĐ, GV, CS, SV | Mọi lần nộp |
| POST | `/enrollments/:id/requirements/:requirementId/submissions` | SV | `multipart/form-data`: ghi chú và file. Nộp sau hạn vẫn nhận và báo cho giảng viên. Trả 422 khi hạng mục đã đóng |
| POST | `/submissions/:id/recall` | SV | Chỉ khi chưa duyệt và hạng mục chưa đóng |
| POST | `/submissions/:id/confirm` | GV, CS | Đúng phía phụ trách hạng mục |
| POST | `/submissions/:id/request-revision` | GV, CS | Bắt buộc lý do, chỉ khi hạng mục chưa đóng |
| GET | `/submission-files/:id/download` | QL, LĐ, GV, CS, SV | Kiểm tra quyền mỗi lần tải |
| GET | `/plans/:id/submission-closures` | GV | Từng hạng mục của từng nhóm mình phụ trách: hạn, số đã nộp, đã đóng hay chưa |
| POST | `/groups/:id/requirements/:requirementId/close` | GV | Đóng nhận bài, báo cho sinh viên chưa nộp |
| POST | `/groups/:id/requirements/:requirementId/reopen` | GV | Mở lại, báo cho sinh viên chưa nộp |

## 6.9. Nhận xét

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/feedbacks` | QL, LĐ, GV, CS | Bản nháp chỉ tác giả thấy |
| GET | `/plans/:id/feedbacks/export` | QL, LĐ, GV, CS | Cùng phạm vi danh sách |
| GET | `/enrollments/:id/feedbacks` | QL, LĐ, GV, CS, SV | SV chỉ thấy nhận xét đã gửi |
| POST | `/enrollments/:id/feedbacks` | GV, CS | Tạo bản nháp |
| PATCH | `/feedbacks/:id` | GV, CS | Tác giả, chỉ bản nháp |
| DELETE | `/feedbacks/:id` | GV, CS | Tác giả, chỉ bản nháp |
| POST | `/feedbacks/:id/send` | GV, CS | Sau đó không sửa được |

## 6.10. Đánh giá và kết quả

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/evaluations` | GV, CS | Bảng điểm của nhóm, kèm tiêu chí và điểm từng tiêu chí. GV có thêm `overall`: điểm cơ sở, tổng kết, xếp loại. CS nhận `overall` bằng `null` |
| GET | `/plans/:id/evaluations/export` | GV, CS | Cùng phạm vi bảng điểm |
| GET | `/enrollments/:id/evaluation` | GV, CS | Phiếu của phía mình, kèm tiêu chí. GV thấy điểm cơ sở sau khi nộp phiếu |
| PUT | `/enrollments/:id/evaluation` | GV, CS | Lưu nháp, phía chấm lấy theo vai trò đang dùng. Gửi kèm `version` đã đọc, phiếu đã đổi thì trả 409. Trả về `version` mới |
| POST | `/enrollments/:id/evaluation/submit` | GV, CS | Phải chấm đủ tiêu chí. Đủ phiếu hai phía thì tính luôn kết quả |
| POST | `/evaluations/:id/reopen` | QL | Bắt buộc lý do. Kết quả đã công bố phải thu hồi trước, kết quả chưa công bố bị bỏ để tính lại |
| GET | `/plans/:id/results` | QL, LĐ | |
| GET | `/plans/:id/results/export` | QL, LĐ | Điểm 0 khác ô trống chưa chấm |
| POST | `/plans/:id/results/publish` | QL, GV | `enrollmentIds` tùy chọn, bỏ trống là mọi kết quả đang chờ trừ kết quả tạm giữ. GV chỉ trong nhóm mình. Cập nhật ghi danh, gửi thông báo |
| POST | `/plans/:id/results/hold` | QL, GV | Tạm giữ, bắt buộc `enrollmentIds` và lý do |
| GET | `/enrollments/:id/result` | QL, LĐ, GV, CS, SV | SV chỉ thấy khi đã công bố, CS luôn nhận `null`. `history` chỉ có dữ liệu với QL, LĐ |
| POST | `/enrollments/:id/result/recall` | QL, GV | Thu hồi kết quả đã công bố, bắt buộc lý do. Lưu bản cũ, báo sinh viên, chuyển sang tạm giữ |

## 6.11. Thông báo

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/notifications/inbox` | Tất cả | |
| GET | `/notifications/unread-count` | Tất cả | |
| POST | `/notifications/:id/read` | Tất cả | |
| POST | `/notifications/read-all` | Tất cả | |
| POST | `/notifications/read-selected` | Tất cả | |
| GET | `/notifications` | QL, GV | Thông báo do mình soạn |
| GET | `/notifications/export` | QL, GV | Số người nhận và lượt đọc, không kèm nội dung |
| POST | `/notifications` | QL, GV | GV chỉ gửi cho nhóm mình phụ trách |
| PATCH | `/notifications/:id` | QL, GV | Chỉ bản nháp |
| DELETE | `/notifications/:id` | QL, GV | Chỉ bản nháp |
| POST | `/notifications/:id/send` | QL, GV | Chốt danh sách người nhận |
| GET | `/notifications/:id/recipients` | QL, GV | Ai đã đọc |

## 6.12. Tổng quan, báo cáo, hệ thống

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/dashboard` | Tất cả | Nội dung theo vai trò và `planId` |
| GET | `/plans/:id/reports/summary` | QL, LĐ, GV, CS | Các chỉ số ở mục 1.7 |
| GET | `/plans/:id/reports/by-school` | QL, LĐ, GV, CS | |
| GET | `/plans/:id/reports/by-group` | QL, LĐ, GV, CS | |
| GET | `/plans/:id/reports/export` | QL, LĐ, GV, CS | `part` là summary, school hoặc group |
| GET | `/reports/compare` | QL, LĐ | `by` là cohort, major, faculty, school hoặc plan. Lọc theo năm học, học kỳ, ngành |
| GET | `/reports/compare/export` | QL, LĐ | XLSX hoặc PDF cùng bộ lọc |
| GET | `/health` | Công khai | Kiểm tra API và CSDL |

GV, CS nhận số liệu của các nhóm mình phụ trách, phân bố xếp loại chỉ tính kết quả đã công bố.

## 6.13. Nhật ký kiến tập

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/journal` | QL, LĐ, GV, CS, SV | Bản nháp chỉ sinh viên thấy |
| GET | `/plans/:id/journal/export` | QL, LĐ, GV, CS, SV | Cùng phạm vi danh sách |
| POST | `/enrollments/:id/journal` | SV | `weekStart` là một ngày bất kỳ trong tuần, server đưa về thứ Hai. Mỗi tuần một bản, BR-28 |
| GET | `/journal/:id` | QL, LĐ, GV, CS, SV | Một nhật ký kèm `content` (HTML, ảnh nằm trong nội dung). Danh sách chỉ có `contentText` |
| PATCH | `/journal/:id` | SV | Bản nháp hoặc cần sửa |
| DELETE | `/journal/:id` | SV | Bản nháp |
| POST | `/journal/:id/submit` | SV | Báo cho giáo viên cơ sở |
| POST | `/journal/:id/confirm` | GV, CS | Chỉ CS của nhóm, BR-29 |
| POST | `/journal/:id/request-revision` | GV, CS | Cả hai phía, bắt buộc lý do |
| POST | `/journal/:id/check` | GV, CS | Chỉ GV của nhóm, kèm nhận xét |

## 6.14. Tài liệu, biểu mẫu

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/documents` | QL, LĐ, GV, CS, SV | Tài liệu của cả đợt và của nhóm mình |
| POST | `/plans/:id/documents` | QL, GV, CS | `multipart/form-data`, BR-30 |
| DELETE | `/documents/:id` | QL, GV, CS | Người tải lên hoặc QL |
| GET | `/documents/:id/download` | QL, LĐ, GV, CS, SV | Kiểm tra phạm vi mỗi lần tải |

## 6.15. Trao đổi

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/plans/:id/threads` | QL, GV, CS, SV | Các cuộc trao đổi được tham gia, kèm số tin chưa đọc |
| GET | `/threads/:id` | QL, GV, CS, SV | `id` là ghi danh hoặc nhóm |
| POST | `/threads/:id/messages` | QL, GV, CS, SV | Chỉ khi đợt đang diễn ra, BR-31 |
| POST | `/threads/:id/read` | QL, GV, CS, SV | Đánh dấu đã đọc |
