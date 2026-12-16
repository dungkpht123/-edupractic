# EduPractic · Yêu cầu cho Cursor hoàn thiện các use case trước bàn giao

**Ngày rà soát 16/12/2026** · Áp dụng cho dự án `D:\IT\education` · NestJS, Prisma, PostgreSQL, Vue 3, TypeScript.

## Lệnh có thể dán vào Cursor Agent

```text
Đọc @docs/Yeu-cau-Cursor-EduPractic.md và triển khai trực tiếp trên bản code mới nhất. Hoàn thiện B1–B7, UC04, UC18 và đủ YC01–YC05 trên mọi màn hình trong ma trận. Bắt buộc có tìm kiếm, lọc, đánh số thứ tự, phân trang, chọn nhiều bản ghi, thao tác hàng loạt đúng quyền, xuất Excel và PDF, in phiếu, đánh giá, chấm điểm và xếp loại. Giữ những phần đã đúng. Làm đồng bộ backend, frontend, kiểu dữ liệu, migration nếu cần và kiểm thử trên dữ liệu thử riêng. Chạy các ca T01–T07, mở lại file đã xuất và đối chiếu dữ liệu. Báo từng mã, file đã đổi, lệnh đã chạy, kết quả thực tế và việc còn cần trường quyết định. Không tự ký nghiệm thu thay nhà trường.
```

## Phạm vi và căn cứ

Đọc [báo cáo ban đầu](Danh-gia-ban-giao-EduPractic.md), [quy tắc BR-01 đến BR-24](01-phan-tich-nghiep-vu.md), [đặc tả use case](02-use-case.md), [API](06-api-endpoints.md), [ma trận quyền mục 9.2](09-bao-mat-phan-quyen.md) và [tiêu chí M0–M11](10-ke-hoach-trien-khai.md).

Báo cáo ban đầu ghi nhận 8 UC chưa đạt và 7 UC có điều kiện. Sau đó mã đã thay đổi. Cột hiện trạng dưới đây dựa trên việc đọc lại mã và test, chưa xác nhận các bản sửa mới bằng một lần chạy đầy đủ. UC23 là ca kiểm tra liên quan vì thông báo được tạo từ UC13 và UC24.

| Thứ tự | Mã | Hiện trạng khi giao việc | Việc Cursor cần làm |
|---|---|---|---|
| 1 | B1 · UC02, UC08 | API và Vue cùng cho ADMIN kiêm quyền quản lý và lãnh đạo. Test đang yêu cầu tự duyệt được. | Đưa quyền về đúng mục 9.2, chặn tự duyệt theo danh tính. |
| 2 | B2 · UC05 | Chi tiết ghi danh đã trả email và ngày sinh bằng null cho cơ sở. | Kiểm tra các màn hình, phạm vi nhóm và dữ liệu sau chuyển vai trò. |
| 3 | B6 · UC16, UC19, UC20 | API đã hỗ trợ công bố một phần. Giao diện đã liệt kê người chờ nhưng chưa dùng số lượng `published`. | Hiển thị đúng người chưa công bố và kiểm tra tính nhất quán khi duyệt hoặc mở lại. |
| 4 | B7 · UC24, UC25, UC20 | API đã chặn hủy khi còn kết quả công bố. | Kiểm tra giao diện, lịch sử, thông báo và trường hợp đã mở lại. |
| 5 | B4 · UC12, UC14 | Đã có mốc vào nhóm và test chuyển người đã điểm danh. | Kiểm tra lịch sử người chưa điểm danh, rút, đổi nhiều lần và chuyển người hướng dẫn. |
| 6 | B5 · UC09, UC17 | API đã khóa sửa, xóa nháp khi đợt đóng. Giao diện còn kiểm tra tác giả mà chưa kiểm tra đợt mở ở một số nút. | Đồng bộ trạng thái chỉ đọc và kiểm tra biểu mẫu đang mở. |
| 7 | B3 · UC13, UC23 | Đã bổ sung giảng viên vào danh sách và loại người thao tác. | Kiểm thử người nhận cả tạo, đổi, hủy. |
| 8 | UC04 | Tìm nhật ký bị giới hạn ở 5.000 dòng khớp. | Hoàn thiện lọc, phân trang và đối soát đúng quyền. |
| 9 | UC18 | Đã có hàm tính điểm và phiếu hai phía. | Kiểm thử ranh giới và chốt quy chế với trường. |

**Quy ước thực hiện.** Đường dẫn trong từng mục tính từ `apps/api/src/` cho API và `apps/web/src/` cho web. Các route HTTP có tiền tố `/api/v1`. Áp dụng phương án theo mục 9.2 và BR-08 khi chưa có quyết định khác của chủ dự án. Ghi rõ mọi điểm xung đột với quy chế mới nếu có.

Đợt bổ sung yêu cầu tìm kiếm, STT, phân trang, chọn nhiều dòng, xuất XLSX, PDF và chấm điểm áp dụng cho toàn bộ ma trận ở YC01–YC05. Xử lý B1 và B2 trước khi mở chức năng xuất dữ liệu, sau đó dùng chung điều kiện lọc của YC01 cho phân trang, lựa chọn và xuất file.

## B1 · Phân quyền và phê duyệt độc lập

**Xem trước** — API `common/context.ts`, `modules/auth/access.ts`, `db/scope.ts`, `modules/plans/plan-status.service.ts`, `modules/dashboard/dashboard.service.ts`. Web `stores/session.ts`, `router/index.ts`, `layouts/AppSidebar.vue`, `layouts/PlanSwitcher.vue`, `features/dashboard/DashboardPage.vue`, `features/plans/PlanPage.vue`.

- [ ] Bỏ quyền mặc định của ADMIN kế thừa MANAGER và LEADER trong cả `grantedBy` và `session.acts`. Người giữ nhiều vai trò chỉ dùng quyền của vai trò đang chọn. Khi đổi vai trò, bỏ lựa chọn đợt không hợp lệ, làm mới truy vấn và tránh hiển thị dữ liệu của vai trò cũ.
- [ ] Giữ quyền quản lý tài khoản, danh mục, nhật ký, tổng quan quản trị, hộp thư cá nhân và cài đặt. Rà lại quyền đọc danh mục, dashboard và thông báo. Hiện nhóm `EVERYONE` trong API không chứa ADMIN. Cấp quyền rõ ràng tại các route dùng chung cần thiết, tránh thêm ADMIN vào mọi route nghiệp vụ.
- [ ] ADMIN thuần không lập, trình, duyệt, công bố, đóng, hủy đợt, đọc hồ sơ nghiệp vụ, nhận xét, minh chứng, điểm hoặc báo cáo. Kiểm tra cả API, đường dẫn trực tiếp, menu, nút, nội dung chào và truy vấn nền. Tài khoản quản trị vẫn tạo được người quản lý và lãnh đạo đầu tiên.
- [ ] Với `POST /plans/:id/approve`, kiểm tra vai trò LEADER và `submittedById !== currentUser().id` cho mọi tài khoản. Không có ngoại lệ tự duyệt. Củng cố bằng ràng buộc PostgreSQL theo [thiết kế CSDL](database/constraints.sql). Nếu có dữ liệu tự duyệt cũ, báo số bản ghi và phương án chuyển đổi bảo toàn lịch sử. Không sửa tên người đã duyệt hoặc xóa lịch sử.
- [ ] Thay các kỳ vọng cũ trong `apps/api/test/access.test.ts` và `apps/api/test/placement.test.ts` yêu cầu ADMIN toàn quyền. Rà cả test và dữ liệu mẫu đang dùng ADMIN để nhập hồ sơ hoặc gọi dashboard theo đợt. Dùng tài khoản đúng vai trò cho từng bước.

**Nghiệm thu** — ADMIN thuần gọi duyệt trả 403. Một người trình dưới vai trò MANAGER rồi đổi sang LEADER tự duyệt bị từ chối với lỗi nghiệp vụ 422. Lãnh đạo khác duyệt được. Hai yêu cầu cùng duyệt chỉ có một lần thành công, một lần xung đột 409 và một bản ghi phê duyệt. Chạy lại luồng đăng nhập, tạo người dùng, quản lý danh mục và đọc thông báo của ADMIN.

## B2 · Hồ sơ rút gọn cho giáo viên cơ sở

**Xem trước** — API `modules/enrollments/enrollments.service.ts`, `modules/groups/groups.service.ts`, `modules/people/people.service.ts`. Web `features/students/EnrollmentPage.vue` và `features/groups/GroupPage.vue`.

- [ ] Giữ phần đã lọc trong `GET /enrollments/:id`. Với MENTOR, phần nhận diện và liên hệ sinh viên chỉ có mã, họ tên, lớp và điện thoại. Cho phép hiển thị thông tin đợt và công việc thuộc nhóm theo ma trận quyền. Không trả giá trị email hoặc ngày sinh trong danh sách, chi tiết, dữ liệu lồng hay gợi ý tìm kiếm.
- [ ] Kiểm tra Vue không hiển thị dữ liệu đã ẩn, nhãn trống hoặc dấu phân cách thừa. Dùng hai nhóm ở hai cơ sở. Giáo viên xem đúng nhóm, truy cập hồ sơ ngoài phạm vi trả 404. Giữ trường liên hệ cho vai trò được phép.

**Nghiệm thu** — Dùng hồ sơ thử có đủ email, ngày sinh và điện thoại. Đối chiếu phản hồi HTTP và màn hình. Bài test đã kiểm tra `[null, null, phone]` cần tiếp tục đạt.

## B6 · Công bố kết quả khi hồ sơ còn chờ duyệt

**Xem trước** — API `modules/evaluation/results.service.ts`, `modules/evidence/evidence.service.ts`, `db/figures.ts`. Web `features/evaluation/ResultsPanel.vue`, `features/evaluation/ResultPanel.vue` và `composables/confirm.ts`.

- [ ] Giữ cách công bố từng phần đang có. Đọc phản hồi `POST /plans/:id/results/publish` gồm `published` và `undecided`. Thêm kiểu phản hồi dùng chung nếu thiếu. Giữ danh sách `undecided` đang có. Bổ sung số người đã công bố và bước xử lý tiếp theo. Phân biệt thiếu phiếu khi tổng hợp với chờ duyệt minh chứng khi công bố. Xóa danh sách cũ khi đổi đợt hoặc xử lý xong.
- [ ] Minh chứng bắt buộc ở trạng thái `SUBMITTED` khiến kết quả của sinh viên đó tiếp tục ở `AGGREGATED`. Sinh viên chưa thấy điểm và chưa nhận tin công bố. Nếu tất cả đều chờ, hiển thị lỗi 422 có nội dung từ server. Minh chứng tùy chọn không chặn công bố. Giữ quy tắc BR-20 với hồ sơ chưa nộp hoặc bị yêu cầu bổ sung, đồng thời cảnh báo hậu quả trước khi xác nhận.
- [ ] Kiểm tra cả công bố đồng thời với duyệt, thu hồi hoặc nộp lại. Kết quả đã công bố phải giữ được căn cứ tại thời điểm chốt. Nếu có bản ghi cũ mâu thuẫn, liệt kê để đối soát và chỉ hiệu chỉnh qua mở lại có lý do. Lưu căn cứ, kết luận cũ, người thao tác và thời gian trước khi mở lại. Thông báo khi thay đổi trạng thái đã công bố.
- [ ] Tải lại danh sách, kết quả cá nhân và chỉ số liên quan sau hành động. Không gửi tin trùng cho người đã công bố trước đó.

**Nghiệm thu** — Hai sinh viên đủ phiếu, A đã đủ minh chứng, B đạt 9,30 và còn một tệp bắt buộc chờ duyệt. Lần đầu chỉ A được công bố, giao diện ghi đúng một người thành công và tên B đang chờ. Sau khi duyệt tệp của B và công bố lần hai, B thấy 9,30 và Hoàn thành nếu thang điểm đạt. A không nhận thêm tin. Kiểm tra nhánh yêu cầu bổ sung, mở lại kết quả trước khi mở phiếu và trường hợp hai người trùng họ tên.

## B7 · Hủy kế hoạch và tra cứu lịch sử

**Xem trước** — API `modules/plans/plan-status.service.ts`, `modules/evaluation/results.service.ts`, `db/scope.ts`. Web `features/plans/PlanPage.vue`, `features/evaluation/ResultPanel.vue`.

- [ ] Giữ kiểm tra ở server. Nếu còn ít nhất một kết quả `PUBLISHED`, từ chối hủy với 422, không thay đổi trạng thái, không gửi tin hủy. Giao diện giải thích số kết quả liên quan và giữ nguyên khả năng tra cứu điểm.
- [ ] Khi đủ điều kiện hủy, chỉ LEADER được thực hiện, phải có lý do. Lưu quyết định, thời điểm, người thực hiện. Với đợt đã công bố, gửi một thông báo cho từng người thuộc diện nhận, kể cả trường hợp đã mở lại điểm. Không đưa người ngoài đợt vào danh sách.
- [ ] **Đề xuất chờ trường chốt** — khi đã mở lại toàn bộ điểm, cần thống nhất có cho hủy hay phải qua thủ tục thu hồi riêng. Ghi rõ hành vi hiện hành và thử riêng trường hợp này. Giữ lịch sử cho người có thẩm quyền. Không tự mở quyền đọc toàn bộ đợt `CANCELLED` cho mọi vai trò.

**Nghiệm thu** — Thử hủy trước công bố điểm, sau khi một phần đã có điểm, sau khi mở lại và khi đã đóng đợt. Trong ca bị chặn, sinh viên vẫn đọc được điểm cũ. Trong ca hủy hợp lệ, kiểm tra lý do, người nhận và việc khóa ghi. Khi hủy và công bố điểm đồng thời, không được có đợt đã hủy chứa điểm vừa công bố.

## B4 · Danh sách điểm danh theo buổi và chuyển người hướng dẫn

**Xem trước** — API `db/rows.ts`, `modules/activities/activities.service.ts`, `modules/groups/groups.service.ts`, `modules/enrollments/enrollments.service.ts`. Web `features/schedule/AttendanceModal.vue`, `features/students/EnrollmentPage.vue`. Xem migration `apps/api/prisma/migrations/20261216140000_group_membership_time/migration.sql`.

- [ ] Giữ test hiện có về hai người đã điểm danh. Viết thêm ca sinh viên thuộc nhóm tại thời điểm buổi học nhưng chưa được đánh dấu rồi chuyển đi. Mốc `groupedAt` của nhóm hiện tại và các bản ghi đã điểm danh chưa đủ chứng minh toàn bộ lịch sử.
- [ ] Dùng cùng nguồn danh sách cho `attendanceDone`, `attendanceTotal`, chi tiết, lịch sử cá nhân và kiểm tra người được phép điểm danh. Nếu ca thử mới thất bại, bổ sung lịch sử khoảng thời gian ở từng nhóm hoặc chốt danh sách theo buổi. Xử lý cả buổi nhập bù và chuyển qua nhiều nhóm. Với dữ liệu cũ, giữ bản ghi chắc chắn và đánh dấu trường hợp thiếu căn cứ để đối chiếu.
- [ ] Tách lịch sử buổi học khỏi số đang tham gia theo BR-23. Sinh viên rút được trả chỉ tiêu và loại khỏi tỷ lệ tham gia hiện tại. Giữ dấu vết các lần điểm danh trước khi rút. Chốt với trường cách tính người rút trong mẫu số lịch sử trước khi thay đổi quy tắc báo cáo.
- [ ] Khi thay người hướng dẫn theo BR-24, phiếu nháp và việc chưa xử lý đến đúng người mới. Phiếu đã nộp, nhận xét đã gửi và các lần duyệt cũ giữ nguyên tác giả. Người cũ không xử lý được hồ sơ đã bàn giao.

**Nghiệm thu** — Buổi cũ của A, B đã điểm danh đủ vẫn là 2/2 khi B chuyển đi và C chuyển đến. Nếu chỉ A đã điểm danh, buổi cũ giữ 1/2 với B chưa đánh dấu. C không được thêm vào buổi cũ. Buổi mới dùng đúng A, C. Không cho tỷ lệ 2/1 hoặc che lỗi bằng cách giới hạn số hiển thị.

## B5 · Khóa nhận xét sau khi đóng hoặc hủy đợt

**Xem trước** — API `modules/feedback/feedback.service.ts`. Web `features/feedback/FeedbackPage.vue`, `features/feedback/FeedbackForm.vue`, `features/feedback/EnrollmentFeedback.vue`.

- [ ] Giữ kiểm tra trạng thái đợt trong giao dịch của `ownDraft`. Kiểm tra phạm vi nhóm hiện tại với cả sửa, xóa, gửi sau thay đổi phân công. Tác giả đã rời nhóm không tiếp tục xử lý hồ sơ chỉ vì còn giữ một nháp.
- [ ] Chỉ cho tạo, sửa, gửi, xóa khi đợt đang `PUBLISHED` và người dùng còn đủ quyền. Các nút thao tác nháp phải kiểm tra cả `isOpen`. Nếu đợt đóng khi biểu mẫu đang mở, hiển thị lý do, tải lại dữ liệu và chuyển sang chỉ đọc. Không báo lưu thành công khi API từ chối.

**Nghiệm thu** — Hai trình duyệt mở cùng đợt. Quản lý đóng đợt trong lúc giảng viên đang soạn. Sửa, gửi, xóa từ cửa sổ cũ đều bị chặn và nội dung trong CSDL không đổi. Thử cả đợt bị hủy. Giữ 404 với dữ liệu ngoài phạm vi, 422 `PLAN_LOCKED` khi người dùng còn quyền đọc nhưng đợt đã khóa.

## B3 · Thông báo lịch hoạt động

**Xem trước** — API `modules/activities/activities.service.ts`, `db/log.ts`, `modules/notifications/notifications.service.ts`. Web `features/schedule/SchedulePage.vue`, `features/notifications/NotificationsPage.vue`.

- [ ] Giữ cách lấy cả giảng viên và giáo viên cơ sở trong `groupPeople`. Cán bộ tạo, đổi giờ hoặc hủy lịch đã công bố thì hai người hướng dẫn và sinh viên đang thuộc nhóm đều nhận tin đúng một lần. Loại người thao tác, tài khoản không hoạt động, sinh viên đã rút và người ngoài nhóm.
- [ ] Kiểm tra lý do đổi hoặc hủy, thời gian và địa điểm khi có, bộ đếm chưa đọc và danh sách người nhận tại lúc gửi. Nhóm chưa công bố không phát tin lịch trước thời điểm cho phép.

**Nghiệm thu** — Thử từng thao tác bằng quản lý và giảng viên, kiểm tra hộp thư cả hai nhóm. Người mới vào nhóm không nhận lại tin cũ. Nếu tất cả ca đã đạt thì chỉ ghi bằng chứng, giữ nguyên logic.

## UC04 · Tra cứu nhật ký đủ phạm vi

**Xem trước** — API `modules/users/users.controller.ts`, `modules/users/users.service.ts`, `db/log.ts`. Web `features/accounts/AuditTab.vue`. Đối chiếu `GET /audit-logs` ở tài liệu API.

- [ ] Hỗ trợ lọc theo người thao tác, đối tượng, thời gian và từ khóa. Phân trang trên CSDL với thứ tự ổn định, đếm tổng theo cùng bộ lọc. Loại giới hạn cứng `LIMIT 5000` làm mất các kết quả khớp cũ mà vẫn giới hạn số dòng mỗi trang.
- [ ] ADMIN được tra cứu hành động, người thực hiện, thời điểm và lý do theo quyền. Không đưa điểm chi tiết, mật khẩu hoặc token vào phản hồi nhật ký quản trị. Đối soát điểm trước và sau mở lại chỉ dành cho vai trò nghiệp vụ được trường giao quyền. Không mở toàn bộ nhật ký cho vai trò đó.

**Nghiệm thu** — Tạo 5.001 bản ghi thử cùng khớp một từ khóa. Tìm được bản cũ nhất, tổng đúng 5.001, không trùng hoặc mất dòng giữa các trang của bộ dữ liệu cố định. Lọc kết hợp người, đối tượng và hai mốc thời gian. Kiểm tra quyền trên API và màn hình.

## UC18 · Phiếu đánh giá và kiểm thử điểm sát ngưỡng

**Xem trước** — API `common/score.ts`, `modules/evaluation/evaluation.service.ts`, `modules/evaluation/results.service.ts`. Web `features/evaluation/ScorePage.vue`, `features/evaluation/ResultPanel.vue`.

- [ ] Dùng quy tắc hiện hành làm chuẩn kiểm thử tạm thời. Từng phía quy đổi về thang 10, làm tròn nửa lên hai chữ số. Điểm tổng hợp dùng trọng số, làm tròn nửa lên hai chữ số rồi xếp theo mức sàn cao nhất đạt được. Điểm lưu và kết luận do server quyết định.
- [ ] Bổ sung kiểm thử hàm tính và API. Với trọng số 40/60, hai điểm 8,33 và 9,00 cho 8,73. Với 50/50, hai điểm 7,99 và 8,00 cho 8,00. Nếu mức đạt là 5,00 thì 4,99 chưa đạt và 5,00 đạt. Thử 0/100, 100/0, điểm bằng 0, tối đa, vượt tối đa và thiếu phiếu phía có trọng số.
- [ ] Phân biệt đạt ngưỡng điểm và hoàn thành đợt theo BR-20. Đối chiếu phiếu, kết quả cá nhân và báo cáo cùng đợt. Ghi rõ các trường hợp chưa có phiếu chuẩn được trường ký duyệt.

## Phần bổ sung bắt buộc · Tìm kiếm, xuất file và xử lý danh sách

Năm nhóm dưới đây áp dụng cùng các yêu cầu B1–B7, UC04 và UC18. Chủ dự án đã yêu cầu xuất file, tìm kiếm, đánh giá, chọn nhiều dòng, đánh số thứ tự và phân trang. Lấy mục này làm căn cứ hiện hành về xuất file khi đọc tài liệu cũ. Excel XLSX cho bảng dữ liệu và PDF A4 cho bản in là định dạng triển khai đề xuất. Dùng mẫu trung tính nếu trường chưa cung cấp biểu mẫu, không tự điền chữ ký, con dấu hoặc tên đơn vị chưa xác nhận.

**Điểm bắt đầu** — Vue đã có `components/DataTable.vue`, `components/ListToolbar.vue`, `components/PickList.vue`, `composables/useListQuery.ts` và `api/client.ts`. API có `common/dto.ts`, `common/list.ts`, `db/scope.ts` và các service theo nghiệp vụ. Tận dụng mã hiện có, đối chiếu từng route và màn hình. Một nút chỉ có giao diện, một file mẫu tĩnh hoặc thao tác chỉ chạy với dữ liệu trang đầu đều chưa đạt.

### Ma trận màn hình cần triển khai

Mọi bảng danh sách dưới đây đều cần tìm kiếm, lọc phù hợp, STT, tổng số và phân trang khi đủ dữ liệu. Chỉ hiện ô chọn nếu người dùng có thao tác hợp lệ. Các ô ghi “Xuất” ở cột thao tác cho phép xuất tập dòng đã chọn theo định dạng của cột cuối. Các thao tác ghi khác phải được nêu rõ trong từng dòng.

| Màn hình | Tìm theo và lọc theo | Thao tác với nhiều dòng | Tệp cần xuất |
|---|---|---|---|
| Tài khoản, vai trò · UC02 | Mã, tên đăng nhập, họ tên, vai trò, trạng thái | Xuất danh sách quản trị đã rút gọn | XLSX tài khoản, vai trò và trạng thái |
| Năm học, ngành, lớp · UC03 | Mã, tên, ngành, năm học khi có liên kết | Xuất từng danh mục | XLSX theo danh mục |
| Nhật ký · UC04 | Người thao tác, loại đối tượng, hành động, thời gian, từ khóa | Xuất theo quyền xem nhật ký | XLSX nhật ký đã lọc, không chứa chi tiết điểm |
| Sinh viên và ghi danh · UC05, UC11 | Mã SV, họ tên, ngành, lớp, đợt, nhóm, trạng thái | Ghi danh, xác nhận người đủ điều kiện, xuất | XLSX danh sách hồ sơ và danh sách từng đợt, PDF danh sách ký nhận |
| Giảng viên, giáo viên cơ sở · UC05 | Mã hoặc tên đăng nhập, họ tên, cơ sở, nhóm, trạng thái | Xuất | XLSX danh sách và phân công |
| Cơ sở và chỉ tiêu · UC06, UC10 | Mã, tên, địa chỉ, đợt, xác nhận, còn chỗ hoặc đủ chỗ | Xuất | XLSX và PDF bảng chỉ tiêu, đã xếp, còn trống |
| Kế hoạch và lịch sử · UC07–09, UC24–25 | Mã đợt, tên, năm học, thời gian, trạng thái | Xuất danh sách, không duyệt hoặc hủy hàng loạt | XLSX danh sách, PDF chi tiết một kế hoạch kèm tiêu chí và lịch sử được phép xem |
| Đoàn, nhóm · UC12, UC25 | Mã đoàn, tên nhóm, trường, người hướng dẫn, mã SV, họ tên | Xếp hoặc chuyển nhóm có kiểm tra chỉ tiêu, xuất | XLSX phân công, PDF danh sách từng đoàn hoặc nhóm |
| Lịch và điểm danh · UC13–14 | Tên hoạt động, nhóm, ngày, tình trạng, mã SV, trạng thái điểm danh | Gán trạng thái điểm danh cho dòng chọn rồi xem lại trước khi lưu, xuất | XLSX lịch, bảng điểm danh và PDF lịch hoặc phiếu điểm danh từng buổi |
| Hồ sơ, minh chứng · UC15–16 | Mã SV, tên, nhóm, hạng mục, bắt buộc, hạn, muộn, trạng thái duyệt | Xuất tình trạng hồ sơ, giữ duyệt từng lần nộp | XLSX tiến độ, PDF danh sách hồ sơ thiếu. Tải tệp gốc theo quyền riêng |
| Nhận xét · UC17, UC20 | Mã SV, tên, tác giả, hoạt động, ngày, trạng thái | Xuất các nhận xét đã gửi thuộc phạm vi được phép | XLSX danh sách đã gửi, PDF nhận xét cá nhân |
| Phiếu đánh giá · UC18 | Mã SV, tên, nhóm, phía chấm, chưa chấm, nháp, đã nộp | Chọn phiếu được phép in, chấm riêng từng sinh viên | PDF phiếu cá nhân hoặc nhiều phiếu, XLSX tiến độ chấm |
| Kết quả · UC19–20 | Mã SV, tên, lớp, trường, nhóm, điểm từ–đến, xếp loại, tình trạng công bố, hoàn thành, thiếu phiếu hoặc chờ duyệt | Xuất, in. Nếu cho tổng hợp hoặc công bố theo lựa chọn phải đáp ứng YC03 và YC05 | XLSX bảng điểm tổng hợp, PDF bảng kết quả và phiếu cá nhân |
| Báo cáo · UC21 | Năm học, đợt, cơ sở, nhóm, lớp, ngành, xếp loại và hoàn thành theo dữ liệu có liên kết | Xuất toàn báo cáo hoặc các dòng chi tiết đã chọn | XLSX các trang tổng hợp, theo trường, theo nhóm và PDF báo cáo có tiêu đề, chỉ số, bảng và biểu đồ |
| Thông báo · UC22–23 | Tiêu đề, nội dung được phép xem, người gửi, thời gian, đã đọc, chưa đọc, trạng thái gửi | Đánh dấu đã đọc các tin được chọn. Người gửi xuất tình trạng gửi và đọc trong phạm vi được cấp | XLSX thống kê tin đã gửi và số lượt đọc, không xuất nội dung hộp thư cá nhân của người khác |

Trang tổng quan liên kết tới đúng danh sách và báo cáo đã áp dụng bộ lọc tương ứng. Sinh viên chỉ được tra cứu thông tin thuộc phạm vi cá nhân, tải phiếu kết quả đã công bố và tài liệu cá nhân được phép. Không thêm các nút hàng loạt vào trang đăng nhập, đổi mật khẩu hoặc biểu mẫu một bản ghi.

### YC01 · Tìm kiếm và bộ lọc

- [ ] Tìm trên toàn tập dữ liệu được phép trước khi phân trang. Chuẩn hóa khoảng trắng, không phân biệt hoa thường và dấu tiếng Việt, kể cả Đ/đ. Tìm được theo một phần mã hoặc tên. Xử lý ký tự đặc biệt như nội dung tìm kiếm thông thường.
- [ ] Kết hợp từ khóa với mọi bộ lọc đang dùng theo điều kiện đồng thời. Bộ lọc phụ thuộc phải theo đúng đợt, cơ sở và nhóm. Kiểm tra khoảng thời gian, điểm đầu–cuối và xóa giá trị phụ thuộc đã mất hiệu lực. Có nút “Xóa bộ lọc”, số kết quả và trạng thái không tìm thấy.
- [ ] Giữ độ trễ nhập khoảng 250 ms, Enter tìm ngay, không để kết quả cũ ghi đè truy vấn mới. Đổi điều kiện đưa về trang 1. Giữ từ khóa, bộ lọc, sắp xếp và phân trang khi mở chi tiết rồi quay lại. Xóa trạng thái không còn hợp lệ khi đổi vai trò hoặc đợt.
- [ ] Tái sử dụng cùng điều kiện lọc và giới hạn phạm vi tại server cho danh sách, tổng số, báo cáo, chọn toàn bộ và xuất file. Không để lộ trường bị ẩn qua gợi ý hoặc số lượng kết quả. Các chỉ số và biểu đồ phải ghi rõ phạm vi đang tính nếu khác phạm vi của bảng chi tiết.

### YC02 · Đánh số thứ tự, phân trang và sắp xếp

- [ ] Hiện STT từ 1. Với chỉ số dòng bắt đầu bằng 0, dùng `(page - 1) * pageSize + index + 1`. STT chỉ dùng hiển thị, luôn dùng mã định danh ổn định để chọn, sửa và tải bản ghi.
- [ ] Có đầu, trước, sau, cuối, số trang hiện tại, tổng trang và khoảng dòng đang xem. Cho chọn 10, 20, 50, 100 dòng mỗi trang, mặc định 20 theo API hiện tại. Đổi cỡ trang về trang 1. Nếu trang cuối mất hết dữ liệu, chuyển về trang hợp lệ gần nhất. Không hiển thị khoảng dòng sai với tập rỗng.
- [ ] Cho sắp xếp tăng giảm theo các cột thích hợp như mã, tên, thời gian, điểm. Dùng khóa phụ duy nhất khi giá trị trùng. Xử lý sắp xếp số và ngày đúng kiểu. Hỗ trợ danh sách dài trong cửa sổ chọn sinh viên, không cắt tại hằng `EVERYTHING = 5000`.
- [ ] Giữ các điều khiển dùng được trên điện thoại và bằng bàn phím. Có nhãn rõ ràng cho nút chọn dòng, nút chuyển trang và trạng thái đang tải.

### YC03 · Đánh dấu và thao tác nhiều bản ghi

- [ ] Có ô chọn từng dòng, chọn trang hiện tại, trạng thái chọn một phần, “Chọn tất cả N kết quả phù hợp”, bỏ chọn từng dòng, bỏ chọn toàn bộ và thanh hiển thị số đã chọn. Phân biệt rõ “Chọn trang này” với “Chọn toàn bộ kết quả”.
- [ ] Giữ lựa chọn qua các trang trong cùng truy vấn. Dùng ID hoặc khóa ghép phù hợp như cặp ghi danh và hạng mục minh chứng. Xóa lựa chọn khi đổi điều kiện lọc, đợt, tab hoặc vai trò. Nếu người dùng chọn mọi kết quả rồi bỏ vài dòng, loại chính xác các dòng đó.
- [ ] Trước khi ghi, hiển thị hành động, số dòng, đối tượng, lý do theo nghiệp vụ và xác nhận. API kiểm tra lại quyền, phạm vi, trạng thái, dữ liệu thay đổi và chỉ tiêu. Nếu tập đối tượng đã thay đổi so với lần xác nhận, yêu cầu xem lại. Ngăn nhấn hai lần tạo dữ liệu hoặc thông báo trùng.
- [ ] Ghi danh và phân nhóm phải giữ tính toàn vẹn của cả danh sách. Khi vượt chỉ tiêu thì từ chối toàn bộ và báo số chỗ còn lại. Với thao tác cho phép xử lý một phần, trả số thành công, bỏ qua, thất bại và lý do từng dòng được phép xem. Có thể xuất danh sách lỗi. Không tự áp dụng hàng loạt việc xóa, duyệt kế hoạch, duyệt minh chứng, nhập cùng một điểm hay mở lại điểm.

### YC04 · Xuất Excel, PDF và in

- [ ] Đặt nút “Xuất file” ở thanh công cụ đúng màn hình. Chọn định dạng, phạm vi và xem số dòng trước khi tải. Mặc định xuất **tất cả kết quả sau lọc**. Có tùy chọn “Trang hiện tại” và “Các dòng đã chọn” cho bảng hỗ trợ chọn. Vô hiệu hóa phạm vi trống. Với phiếu cá nhân, xuất đúng đối tượng đang xem.
- [ ] Server tạo file từ dữ liệu được phép bằng cùng truy vấn với màn hình. Hỗ trợ xuất trên 5.000 dòng bằng cách đọc theo đợt hoặc luồng. Không dùng một trang API hoặc dữ liệu DOM làm nguồn cho toàn bộ danh sách. Tôn trọng thứ tự đang xem. STT của file chạy liên tục từ 1 theo tập được xuất.
- [ ] XLSX phải là sổ Excel thực, có tiêu đề, đợt, ngày xuất, điều kiện lọc, dòng tiêu đề cố định, bộ lọc cột, định dạng ngày và điểm. Giữ số 0 đầu mã sinh viên, mã lớp và số điện thoại. Ghi dữ liệu văn bản do người dùng nhập ở kiểu chuỗi, giữ điểm 0 khác với chưa chấm và không để chuỗi được hiểu thành công thức.
- [ ] PDF dùng font có đủ dấu tiếng Việt, chọn ngang hoặc dọc theo số cột, lặp tiêu đề bảng trên trang mới, đánh số trang, không cắt tên và nội dung dài. Mỗi phiếu cá nhân bắt đầu ở trang mới. Có xem trước và in. Phân biệt bản nháp, nội bộ và đã công bố. Dùng bản PDF đã tạo làm nguồn in để số liệu khớp.
- [ ] Tên tệp chứa loại tài liệu, mã đợt nếu có và thời điểm xuất. Trả đúng kiểu nội dung, tên tải và lỗi API. Tái sử dụng cơ chế gửi token và vai trò của `api/client.ts`. Hỗ trợ bộ lọc và danh sách chọn, trạng thái đang tạo tệp, lỗi có thể thử lại và dọn URL tạm. Khi tạo tệp thất bại không tải nội dung lỗi thành file giả.
- [ ] Kiểm tra quyền riêng cho từng loại file, từng bản ghi và từng trường ngay tại server. Quản trị kỹ thuật chỉ xuất tài khoản, danh mục và nhật ký theo B1. Cán bộ và lãnh đạo xuất trong quyền nghiệp vụ. Giảng viên và giáo viên cơ sở chỉ xuất nhóm phụ trách, đúng phía chấm và hồ sơ rút gọn theo B2. Sinh viên không được tải bảng điểm tập thể hoặc điểm chưa công bố. Ghi nhật ký người xuất, vai trò, loại tài liệu, đợt, số dòng, thời điểm và kết quả, tránh sao chép điểm hoặc nội dung riêng tư vào nhật ký.

### YC05 · Đánh giá, chấm điểm, xếp loại và xuất phiếu

- [ ] Hoàn thiện các trang `features/evaluation/FormsPanel.vue`, `features/evaluation/ScorePage.vue`, `features/evaluation/ResultsPanel.vue`, `features/evaluation/ResultPanel.vue` cùng module API `modules/evaluation`. Giữ công thức, khóa trạng thái, mở lại và kiểm tra quyền theo UC18 và B6. Có danh sách chưa chấm, nháp, đã nộp, còn thiếu phiếu, đang chờ minh chứng và đã công bố. Tách trạng thái phiếu khỏi trạng thái kết quả.
- [ ] Người chấm tìm đúng sinh viên, chấm từng tiêu chí theo giới hạn, nhập nhận xét, lưu nháp, tiếp tục chấm, xem trước điểm quy đổi và nộp có xác nhận. Lưu rõ phía chấm, người chấm và thời điểm. Không hiển thị điểm nháp của phía khác. Phiếu đã nộp chỉ đọc cho đến khi được mở lại đúng quyền.
- [ ] Cán bộ theo dõi đủ hai phía, trọng số, điểm quy đổi, tổng điểm, mức xếp loại, điều kiện hoàn thành và nguyên nhân chưa thể công bố. Áp dụng đúng cấu hình chỉ một phía chấm. Khi còn sinh viên chưa được công bố, hiển thị số đã công bố và danh sách còn chờ theo B6.
- [ ] Phân biệt thao tác toàn đợt với thao tác theo lựa chọn. API tổng hợp và công bố hiện có phạm vi toàn đợt. Đặt nhãn và hộp thoại đúng phạm vi. Nếu bổ sung thao tác chỉ cho các dòng chọn, phải truyền và kiểm tra tập ghi danh tại server, thử các dòng ngoài tập vẫn giữ nguyên. Không dùng nút “Công bố đã chọn” để gọi API xử lý toàn đợt.
- [ ] Phiếu chấm PDF có thông tin đợt, sinh viên, nhóm, cơ sở, phía chấm, tiêu chí, điểm tối đa, điểm đã chấm, nhận xét, người chấm và ngày nộp. Phiếu kết quả cá nhân chỉ hiển thị dữ liệu được phép sau công bố. Bảng tổng hợp có mã SV, họ tên, lớp, cơ sở, nhóm, điểm từng phía, trọng số, điểm cuối, xếp loại, hoàn thành và trạng thái công bố. Tất cả dùng dữ liệu do server tính và ghi rõ thời điểm.

### Kiểm thử bắt buộc cho YC01–YC05

| Ca thử | Dữ liệu và thao tác | Kết quả cần chứng minh |
|---|---|---|
| T01 | Tạo 53 dòng khớp bộ lọc và một số dòng ngoài phạm vi. Tìm “nguyen duc”, “Nguyễn Đức”, “ĐẶNG” và “dang”. | Các cặp có dấu và không dấu cho kết quả tương ứng như nhau. Tổng số và tệp loại đúng người ngoài phạm vi. |
| T02 | Với 53 kết quả, mở trang 3 ở cỡ 20 rồi đổi sang cỡ 50. | Trang 3 có STT 41–53. Đổi cỡ về trang 1 với 50 dòng, trang sau có 3 dòng. Sắp xếp lại không trùng hoặc thiếu dòng. |
| T03 | Chọn tất cả 53 dòng rồi bỏ hai dòng ở hai trang khác nhau. Xuất theo lựa chọn, theo bộ lọc và theo trang 3 ở cỡ 20. | Ba file lần lượt có 51, 53 và 13 dòng dữ liệu. Kiểm tra ID thực tế, thứ tự, STT, tiêu đề và tổng số. Đổi đợt không giữ lựa chọn cũ. |
| T04 | Xuất 5.001 bản ghi và một tập rỗng. Mở lại XLSX và PDF có tên tiếng Việt dài, mã 00123, điểm 0 và điểm chưa chấm. | Không cắt ở 5.000. Mã giữ số 0, điểm đúng kiểu, PDF không lỗi dấu hay mất cột. Tập rỗng có thông báo rõ. |
| T05 | Chọn nhiều sinh viên vượt chỉ tiêu, sau đó thử lại với số hợp lệ. Chọn ba tin trong hộp thư để đánh dấu đã đọc. | Lần vượt chỉ tiêu không ghi một phần. Lần hợp lệ ghi đúng người. Chỉ ba tin đã chọn đổi trạng thái. |
| T06 | Tạo hai nhóm, tài khoản sáu vai trò, hai sinh viên trùng tên và một kết quả chưa công bố. | File có đúng người, đúng trường dữ liệu, đúng trạng thái. Từ chối yêu cầu ngoài quyền ngay tại API. Không lộ dữ liệu cũ khi chuyển vai trò. |
| T07 | Lưu nháp, nộp, tính điểm, công bố một phần, duyệt bổ sung, công bố tiếp, mở lại và xuất lại. | Điểm và trạng thái trên giao diện, XLSX, PDF và báo cáo khớp cùng phiên bản. Không cấp lại bản cũ như kết quả hiện hành. Kiểm tra nhật ký xuất. |

## Hoàn tất và báo cáo kết quả

1. Trước khi sửa, đọc phiên bản hiện hành của các file liên quan và các thay đổi đang làm dở. Giữ nguyên các bản sửa đã đáp ứng tiêu chí. Không sửa `dist`, `node_modules` hoặc mã Prisma sinh tự động bằng tay.
2. Khi đổi phản hồi, cập nhật `packages/contract/index.ts`, DTO, tài liệu API và các nơi sử dụng. Giữ hỗ trợ tiếng Việt và tiếng Anh. Nếu cần đổi CSDL, tạo migration mới có phương án giữ dữ liệu, không sửa migration đã áp dụng.
3. Kiểm thử trên PostgreSQL riêng. Đọc `apps/api/test/server.ts` trước khi chạy vì bộ test tạo lại và xóa các database `edupractic_test_*`. Chỉ dùng môi trường thử tách biệt với dữ liệu sử dụng và phiên kiểm thử khác. Không reset cơ sở dữ liệu của trường.
4. Kiểm tra từ thư mục gốc với các lệnh phù hợp dưới đây. Lệnh test API đã gồm build NestJS. Nếu đang chạy máy chủ phát triển, tránh ghi đè bản build đang phục vụ bằng cách dùng môi trường thử riêng.

```powershell
pnpm --filter @edupractic/api db:generate
pnpm --filter @edupractic/api exec tsc --noEmit
pnpm --filter @edupractic/api test
pnpm --filter @edupractic/web build
```

5. Dùng trình duyệt với API thật và dữ liệu thử cho sáu vai trò. Chạy hai luồng theo [sơ đồ hoạt động](03-activity-diagram.md), bao gồm trả và duyệt kế hoạch, chuyển nhóm, nộp lại, công bố một phần, mở lại và kết thúc đợt. Dùng đợt riêng cho ca hủy. Lưu kịch bản kiểm thử để chạy lại.
6. Báo cáo theo bảng dưới đây, mỗi mã một dòng. Với YC01–YC05, liệt kê từng màn hình đã hoàn thành và kết quả T01–T07. Đính kèm tệp XLSX, PDF từ dữ liệu thử để đối chiếu. Nếu một bước chưa chạy, nêu nguyên nhân cụ thể. Chỉ ghi đạt kỹ thuật khi có bằng chứng. Giữ nguyên kết quả nghiệm thu dành cho nhà trường.

| Mã | Hiện trạng trước sửa | File đã đổi | Ca thử và kết quả thực tế | Phần còn lại |
|---|---|---|---|---|
| B1 | … | … | … | … |

## Việc cần nhà trường quyết định

- Chốt ma trận quản trị và ngoại lệ nếu có, quyền đối soát lịch sử điểm, phạm vi một đơn vị hay nhiều khoa.
- Chốt trọng số, làm tròn, hồ sơ thiếu hoặc đang bổ sung, quy trình mở lại, phúc khảo, thu hồi kết quả và quyền tra cứu đợt bị hủy.
- Chốt cách tính sĩ số lịch sử sau khi rút. Trước vận hành cần có biên bản thử phục hồi PostgreSQL cùng tệp minh chứng và thử tải theo quy mô trường.

Xuất file theo YC04 và YC05 là yêu cầu bắt buộc. Nhập dữ liệu hàng loạt từ Excel, tích hợp hệ đào tạo, xây quy trình phúc khảo mới và thay đổi quy chế chấm điểm cần được thống nhất riêng.

