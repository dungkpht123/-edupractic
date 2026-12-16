# EduPractic · Đánh giá bàn giao quản lý kiến tập

**Ngày đánh giá 16/12/2026 · Phạm vi một đơn vị đào tạo · 25 use case · 6 vai trò**

**Đề nghị cho trường chạy thử có giám sát bằng dữ liệu mẫu. Chưa nên ký bàn giao để quản lý sinh viên và công bố điểm chính thức.** Luồng từ lập kế hoạch đến kết thúc đợt đã chạy trên API và PostgreSQL. Những lỗi cần xử lý trước liên quan đến quyền phê duyệt, dữ liệu cá nhân, hồ sơ sau khi chốt và khả năng tra cứu kết quả.

[Bảng Excel để nhà trường ghi nhận nghiệm thu](EduPractic-nghiem-thu-25-UC.xlsx) · [Danh sách use case gốc](02-use-case.md) · [Quy tắc nghiệp vụ](01-phan-tich-nghiep-vu.md) · [Ma trận quyền](09-bao-mat-phan-quyen.md) · [Tiêu chí nghiệm thu](10-ke-hoach-trien-khai.md)

| Mức đánh giá kỹ thuật | Số UC | Ý nghĩa |
|---|---:|---|
| Đạt luồng chính | 10 | Có chức năng và bằng chứng cho luồng chính trong phạm vi đã xem. Trường vẫn cần thử theo quy chế của mình. |
| Có điều kiện | 7 | Luồng chính hoạt động, còn quyết định nghiệp vụ hoặc trường hợp liên quan chưa xử lý trọn vẹn. |
| Chưa đạt | 8 | Đã xác nhận sai lệch trực tiếp ở nhiệm vụ chính hoặc quy tắc bắt buộc theo tài liệu hiện tại. |

Mỗi UC chỉ được xếp một mức. Một lỗi có thể ảnh hưởng nhiều UC. Các con số này không phải tỷ lệ hoàn thành dự án hay biên bản nghiệm thu của trường.

## 1. Các vấn đề cần xử lý trước khi bàn giao

Ưu tiên B1, B2, B6, B7 trước khi đưa dữ liệu sinh viên thật vào thử nghiệm. B3, B4, B5 cũng cần được khắc phục và thử lại trước khi trường vận hành chính thức. Thứ tự ưu tiên là đề xuất của người đánh giá.

### B1 · Tách trách nhiệm · UC02, UC08

Tài khoản chỉ giữ vai trò ADMIN có thể lập, trình, duyệt, công bố và hủy cùng một đợt. Chính bài kiểm thử của dự án yêu cầu hành vi này. ADMIN còn được cấp quyền đọc và xử lý như quản lý và lãnh đạo ở API, dù menu không hiển thị đủ các quyền đó.

**Cách xử lý và thử lại**

Lãnh đạo và tổ kỹ thuật thống nhất ma trận. Theo BR-08, bỏ ngoại lệ tự duyệt, tách quyền quản trị kỹ thuật, đồng bộ API, giao diện, ràng buộc dữ liệu và kiểm thử. Chỉ nhận khi lịch sử có hai người khác nhau và tài khoản quản trị thuần không đọc điểm hoặc minh chứng.

[context.ts dòng 22](../apps/api/src/common/context.ts#L22) · [plan-status.service.ts dòng 36](../apps/api/src/modules/plans/plan-status.service.ts#L36) · [Kiểm thử ADMIN](../apps/api/test/placement.test.ts#L273) · [Ràng buộc trong thiết kế](database/constraints.sql#L42)

### B2 · Hồ sơ rút gọn cho cơ sở · UC05

Mục 9.2 giới hạn thông tin nhận diện và liên hệ còn mã, họ tên, lớp và điện thoại. Chi tiết ghi danh vẫn trả email, giao diện ghép email vào dòng liên hệ. Ngày sinh đã được ẩn.

**Cách xử lý và thử lại**

Đơn vị phụ trách dữ liệu xác nhận danh sách trường. Nếu giữ đặc tả hiện tại, lọc email ở API và giao diện. Dùng hai nhóm để kiểm tra đúng phạm vi và từng trường được trả.

[enrollments.service.ts dòng 41](../apps/api/src/modules/enrollments/enrollments.service.ts#L41) · [EnrollmentPage.vue dòng 46](../apps/web/src/features/students/EnrollmentPage.vue#L46)

### B6 · Kết luận sau khi duyệt minh chứng · UC16, UC19, UC20

Sinh viên đạt 9,30 nhưng còn một minh chứng bắt buộc chờ duyệt. Khi công bố, hệ thống ghi Không hoàn thành. Sau khi người hướng dẫn duyệt thành công, danh sách thiếu về 0 nhưng kết luận vẫn là Không hoàn thành. API lấy căn cứ hiện tại và kết luận cũ.

**Cách xử lý và thử lại**

Phòng đào tạo chọn cách xử lý. Có thể chặn công bố khi còn hồ sơ đang duyệt hoặc lưu căn cứ tại ngày chốt và yêu cầu mở lại có lý do. Cần truy được phiên bản cũ, giải thích cho sinh viên và thông báo bản mới. Không tự ý đổi điểm đã công bố.

[results.service.ts dòng 72](../apps/api/src/modules/evaluation/results.service.ts#L72) · [evidence.service.ts dòng 129](../apps/api/src/modules/evidence/evidence.service.ts#L129)

### B7 · Hủy đợt đã công bố điểm · UC20, UC23, UC24, UC25

Lãnh đạo hủy được đợt đã có hai kết quả công bố. Sinh viên đã hoàn thành và không hoàn thành đều không nhận tin hủy, sinh viên ở trạng thái Đã xác nhận và hai người hướng dẫn có nhận. Sinh viên đã có điểm tra lại nhận HTTP 404. Chưa có bằng chứng điểm bị xóa.

**Cách xử lý và thử lại**

Khuyến nghị chặn hủy khi đã có điểm công bố cho đến khi trường phê duyệt quy trình thu hồi. Nếu cho hủy, phải thông báo đủ đối tượng, lưu quyết định và cho tra cứu lịch sử đúng thẩm quyền.

[plan-status.service.ts dòng 69](../apps/api/src/modules/plans/plan-status.service.ts#L69) · [scope.ts dòng 11](../apps/api/src/db/scope.ts#L11)

### B3 · Giảng viên không nhận đổi lịch · UC13, UC23

Cán bộ đổi giờ một buổi đã công bố. Sinh viên và giáo viên cơ sở nhận thông báo, giảng viên của nhóm không nhận. Hàm chọn người nhận không lấy giảng viên, cũng được dùng cho lịch mới và hủy lịch.

**Cách xử lý và thử lại**

Bổ sung giảng viên phụ trách vào danh sách, loại trùng. Thử tạo, đổi và hủy bằng tài khoản quản lý. Đối chiếu với danh sách đúng nhóm và quy định có gửi cho người thao tác hay không.

[activities.service.ts dòng 35](../apps/api/src/modules/activities/activities.service.ts#L35) · [activities.service.ts dòng 91](../apps/api/src/modules/activities/activities.service.ts#L91)

### B4 · Sai sĩ số buổi đã điểm danh · UC12, UC14

Hai người đã điểm danh. Chuyển một người sang nhóm khác, buổi cũ trả về 2/1 và danh sách chi tiết chỉ còn một dòng. Lịch sử cá nhân vẫn có dữ liệu. Nguyên nhân là số bản điểm danh của buổi cũ được so với sĩ số hiện tại.

**Cách xử lý và thử lại**

Lưu danh sách của buổi hoặc xác định thành viên theo thời gian hiệu lực. Kiểm tra cả chuyển đến, chuyển đi và rút. Sau thay đổi, danh sách lịch sử, tử số và mẫu số phải dùng cùng tập người.

[activities.service.ts dòng 24](../apps/api/src/modules/activities/activities.service.ts#L24) · [activities.service.ts dòng 116](../apps/api/src/modules/activities/activities.service.ts#L116)

### B5 · Đợt đã đóng vẫn sửa được nháp · UC09, UC17

Sau khi kết thúc đợt thành công, tác giả vẫn sửa và xóa được nhận xét nháp. Cả hai yêu cầu đều trả HTTP 204. Nhận xét đã gửi vẫn được khóa đúng. Hành vi với nháp chưa khớp BR-22.

**Cách xử lý và thử lại**

Kiểm tra trạng thái đợt trong cùng giao dịch khi sửa và xóa. Chốt quy tắc xử lý nháp trước khi đóng sổ. Thử lại với đợt đã kết thúc và đã hủy.

[feedback.service.ts](../apps/api/src/modules/feedback/feedback.service.ts) · [plan-status.service.ts dòng 61](../apps/api/src/modules/plans/plan-status.service.ts#L61)

## 2. Đánh giá từng nhiệm vụ

Cột cuối nêu cách thử lại và điều kiện đạt đề xuất. Ký hiệu **A** dẫn tới [kiểm thử tài khoản](../apps/api/test/access.test.ts), **P** dẫn tới [kiểm thử vòng đời đợt](../apps/api/test/placement.test.ts), **M** là đối chiếu mã và **T** là ca bổ sung. B1–B7 dẫn tới các tình huống ở mục 1. Các liên kết API và Web mở thư mục chức năng chính.

### Quản trị, hồ sơ và cơ sở

| Nhiệm vụ và người thực hiện | Đánh giá | Kết quả đối chiếu | Nhà trường thử lại |
|---|---|---|---|
| **UC01 · Đăng nhập, đổi mật khẩu**<br>Mọi vai trò | **Đạt luồng chính**<br>A | Có đăng nhập, đổi mật khẩu tạm, làm mới phiên và đăng xuất. Khóa tài khoản hoặc đặt lại mật khẩu làm mất hiệu lực phiên.<br>[API](../apps/api/src/modules/auth/) · [Web](../apps/web/src/features/auth/) | Thử tài khoản mới trên máy dùng chung. Chỉ được đổi mật khẩu trước khi vào nghiệp vụ. Sau khi đăng xuất, tải lại trang phải yêu cầu đăng nhập. |
| **UC02 · Quản lý tài khoản và vai trò**<br>Quản trị viên | **Chưa đạt**<br>A · B1 | Kích hoạt, khóa và gán vai trò hoạt động. API cấp thêm quyền quản lý và lãnh đạo cho ADMIN dù tài liệu tách ba vai trò.<br>[API](../apps/api/src/modules/users/) · [Web](../apps/web/src/features/accounts/) | Dùng tài khoản chỉ có quyền quản trị. Thử xem điểm, tải minh chứng, duyệt và hủy đợt. Tất cả phải bị từ chối theo ma trận đã duyệt. |
| **UC03 · Quản lý danh mục**<br>Quản trị viên | **Đạt luồng chính**<br>P · M | Tạo, sửa năm học, ngành và lớp. Có kiểm tra trùng mã, quan hệ lớp với ngành và thời gian năm học.<br>[API](../apps/api/src/modules/catalogs/) · [Web](../apps/web/src/features/settings/) | Tạo trùng mã ngành, gán lớp vào ngành không tồn tại rồi thu ngắn năm học khiến kế hoạch nằm ngoài kỳ. Cả ba thao tác sai phải bị chặn. |
| **UC04 · Tra cứu nhật ký**<br>Quản trị viên | **Có điều kiện**<br>P · M | Có tác nhân, vai trò, lý do và chống sửa xóa. Tìm kiếm chỉ lấy tối đa 5.000 kết quả khớp. Màn hình chưa phục vụ đối chiếu chi tiết điểm trước và sau.<br>[API](../apps/api/src/modules/users/) · [Web](../apps/web/src/features/accounts/) | Tra lại một lần mở điểm trong đợt cũ. Người được trường giao đối soát phải xem được phiên bản, người làm và lý do, trong khi quản trị kỹ thuật không thấy điểm. |
| **UC05 · Quản lý hồ sơ ba nhóm người**<br>Cán bộ quản lý | **Chưa đạt**<br>A · P · B2 | Tạo và tra cứu đủ ba loại hồ sơ. Có chặn trùng mã. API chi tiết ghi danh ẩn ngày sinh nhưng vẫn trả email sinh viên cho giáo viên cơ sở, vượt danh sách rút gọn mục 9.2.<br>[API](../apps/api/src/modules/people/) · [Web](../apps/web/src/features/students/) | Dùng tài khoản cơ sở xem một sinh viên trong nhóm. Đối chiếu cả phản hồi API và giao diện. Phần nhận diện và liên hệ chỉ có mã, họ tên, lớp, điện thoại như tài liệu. |
| **UC06 · Quản lý cơ sở tiếp nhận**<br>Cán bộ quản lý | **Đạt luồng chính**<br>A · P · M | Có mã cơ sở, đầu mối, trạng thái, giáo viên và lịch sử qua từng đợt. Danh mục mẫu cần nhà trường xác minh trước khi dùng.<br>[API](../apps/api/src/modules/schools/) · [Web](../apps/web/src/features/schools/) | Sửa liên hệ, ngừng sử dụng một cơ sở rồi lập đợt khác. Cơ sở phải còn trong lịch sử và không xuất hiện trong danh sách thêm mới. |

### Kế hoạch và phân công

| Nhiệm vụ và người thực hiện | Đánh giá | Kết quả đối chiếu | Nhà trường thử lại |
|---|---|---|---|
| **UC07 · Lập kế hoạch và cấu hình**<br>Cán bộ quản lý | **Đạt luồng chính**<br>P · M | Quản lý thời gian, trọng số, tiêu chí, thang loại và hạn hồ sơ. Thiếu cấu hình bị chặn khi trình. Sau khi trình, nội dung bị khóa.<br>[API](../apps/api/src/modules/plans/) · [Web](../apps/web/src/features/plans/) | Thử tổng trọng số sai, thiếu mức sàn 0, thiếu tiêu chí phía có trọng số. Trình lại bản hợp lệ và kiểm tra gia hạn có lý do. |
| **UC08 · Phê duyệt hoặc trả kế hoạch**<br>Lãnh đạo | **Chưa đạt**<br>P · B1 | Có trả kèm lý do, lịch sử và xử lý hai lần duyệt đồng thời. Ngoại lệ ADMIN cho phép người đã trình tự duyệt, trái BR-08.<br>[API](../apps/api/src/modules/plans/) · [Web](../apps/web/src/features/plans/) | Dùng cùng một người giữ nhiều vai trò để trình rồi duyệt. Mọi trường hợp tự duyệt đều phải bị chặn. Hai người xử lý đồng thời chỉ ghi một quyết định. |
| **UC09 · Công bố và kết thúc đợt**<br>Cán bộ quản lý | **Chưa đạt**<br>P · B5 | Chặn kết thúc nếu còn sinh viên chưa có kết quả. Sau khi đóng đợt vẫn có thể sửa và xóa bản nháp nhận xét qua API.<br>[API](../apps/api/src/modules/plans/) · [Web](../apps/web/src/features/plans/) | Kết thúc đợt còn một nháp. Kiểm tra tất cả thao tác ghi, kể cả sửa và xóa nháp, bị từ chối theo BR-22. Hồ sơ cũ vẫn tra được. |
| **UC10 · Ghi nhận chỉ tiêu cơ sở**<br>Cán bộ quản lý | **Đạt luồng chính**<br>P · M | Có xác nhận, từ chối và lưu người ghi nhận. Không giảm chỉ tiêu xuống dưới số đã xếp. Cán bộ nhập thay cơ sở theo đúng phạm vi.<br>[API](../apps/api/src/modules/schools/) · [Web](../apps/web/src/features/schools/) | Dùng hai đợt có chỉ tiêu khác nhau. Xác nhận một đợt, xếp đủ chỗ, thử hạ chỉ tiêu và từ chối tiếp nhận. Hai thao tác cuối phải bị chặn, đợt kia phải độc lập. |
| **UC11 · Ghi danh, xác nhận và rút**<br>Cán bộ quản lý | **Đạt luồng chính**<br>P · M | Có ghi danh theo danh sách, xác nhận, bỏ ghi danh chờ và rút có lý do. Chỉ tiêu và tỷ lệ loại người đã rút.<br>[API](../apps/api/src/modules/enrollments/) · [Web](../apps/web/src/features/students/) | Ghi danh trùng một sinh viên, thử xếp khi chưa xác nhận, sau đó rút một người đã xếp. Đối chiếu chỗ trống và mẫu số báo cáo. |
| **UC12 · Phân đoàn, nhóm và chuyển nhóm**<br>Cán bộ quản lý | **Có điều kiện**<br>P · B4 | Kiểm tra chỉ tiêu khi xếp đồng thời, đúng cơ sở và lý do chuyển nhóm. Chuyển sau điểm danh làm sai thống kê buổi cũ.<br>[API](../apps/api/src/modules/groups/) · [Web](../apps/web/src/features/groups/) | Chuyển sinh viên sau một buổi học, đổi người hướng dẫn. Phiếu nháp chuyển cho người mới, phiếu đã nộp giữ tác giả, danh sách buổi cũ giữ nguyên. |

### Triển khai và theo dõi

| Nhiệm vụ và người thực hiện | Đánh giá | Kết quả đối chiếu | Nhà trường thử lại |
|---|---|---|---|
| **UC13 · Lập, đổi và hủy lịch**<br>Cán bộ quản lý, giảng viên | **Chưa đạt**<br>P · B3 | Có kiểm tra thời gian, lý do và phạm vi nhóm. Khi cán bộ đổi giờ, giảng viên phụ trách bị bỏ khỏi danh sách nhận thông báo.<br>[API](../apps/api/src/modules/activities/) · [Web](../apps/web/src/features/schedule/) | Cán bộ đổi giờ và hủy buổi đã công bố. Giảng viên, giáo viên cơ sở và sinh viên liên quan đều phải nhận đúng lịch, lý do và thời điểm mới. |
| **UC14 · Điểm danh hoạt động**<br>Giảng viên, giáo viên cơ sở | **Chưa đạt**<br>P · B4 | Chặn điểm danh sớm và ngoài nhóm. Sau khi chuyển một người đã điểm danh, buổi cũ hiển thị 2/1 và chỉ còn một dòng trong danh sách.<br>[API](../apps/api/src/modules/activities/) · [Web](../apps/web/src/features/schedule/) | Điểm danh hai người rồi chuyển một người đi, thêm người khác vào nhóm. Buổi cũ giữ đúng hai tên, trạng thái và tỷ lệ 2/2. Buổi mới dùng danh sách mới. |
| **UC15 · Nộp hồ sơ, minh chứng**<br>Sinh viên | **Đạt luồng chính**<br>P · M | Có kiểm tra nội dung và kích thước tệp, thu hồi, nộp lại, lịch sử và đánh dấu muộn. Hai lần nộp đồng thời chỉ nhận một.<br>[API](../apps/api/src/modules/evidence/) · [Web](../apps/web/src/features/tracking/) | Nộp trước và sau hạn, thử tệp sai loại và quá dung lượng. Thu hồi, nộp lại, tải lại đúng bản cũ. Người khác không tải được. |
| **UC16 · Duyệt và yêu cầu bổ sung**<br>Giảng viên, giáo viên cơ sở | **Có điều kiện**<br>P · B6 | Kiểm tra đúng người, đúng phía, bắt buộc lý do trả và lưu lịch sử. Cần thống nhất cách xử lý hồ sơ chờ duyệt khi đã công bố kết quả.<br>[API](../apps/api/src/modules/evidence/) · [Web](../apps/web/src/features/tracking/) | Để một hồ sơ bắt buộc chờ duyệt rồi công bố điểm. Kiểm tra quy trình khóa hoặc mở lại trước khi thay đổi căn cứ xét hoàn thành. |
| **UC17 · Gửi hướng dẫn và nhận xét**<br>Giảng viên, giáo viên cơ sở | **Có điều kiện**<br>P · B5 | Bản nháp chỉ tác giả thấy. Đã gửi thì không sửa, xóa được. Cần khóa cả nháp khi đợt đã kết thúc.<br>[API](../apps/api/src/modules/feedback/) · [Web](../apps/web/src/features/feedback/) | Tạo hai nháp, gửi một. Sau khi kết thúc đợt, thử sửa hoặc xóa cả hai. Cả hai phải giữ nguyên, sinh viên chỉ thấy bản đã gửi. |

### Đánh giá và báo cáo

| Nhiệm vụ và người thực hiện | Đánh giá | Kết quả đối chiếu | Nhà trường thử lại |
|---|---|---|---|
| **UC18 · Chấm phiếu đánh giá**<br>Giảng viên, giáo viên cơ sở | **Có điều kiện**<br>P · M | Chấm theo tiêu chí từng phía, lưu nháp, chặn vượt điểm và thiếu tiêu chí khi nộp. Chưa có bộ điểm chuẩn do trường phê duyệt để đối chiếu.<br>[API](../apps/api/src/modules/evaluation/) · [Web](../apps/web/src/features/evaluation/) | Trường cung cấp phiếu mẫu cho từng phía. So kết quả khi một phía có trọng số 0%, điểm ngay dưới và đúng mức đạt, cùng trường hợp làm tròn sát ngưỡng. |
| **UC19 · Tổng hợp, công bố và mở kết quả**<br>Cán bộ quản lý | **Chưa đạt**<br>P · B6 | Tổng hợp đúng ca 8,73, bỏ qua sinh viên thiếu phiếu, có lý do mở lại. Có thể công bố khi minh chứng đang chờ, rồi duyệt sau khiến kết luận và căn cứ hiển thị lệch nhau.<br>[API](../apps/api/src/modules/evaluation/) · [Web](../apps/web/src/features/evaluation/) | Thử hồ sơ đang duyệt, hồ sơ thiếu và hồ sơ đã đủ. Nếu thay đổi căn cứ sau công bố, phải có phiên bản, lý do, người duyệt lại và thông báo cho sinh viên. |
| **UC20 · Xem nhận xét và kết quả cá nhân**<br>Sinh viên | **Có điều kiện**<br>P · B6 · B7 | Ẩn bản nháp và điểm chưa công bố. Có điểm từng phía, xếp loại và minh chứng thiếu. Cần bảo đảm giải thích được kết luận sau khi hồ sơ thay đổi hoặc đợt bị hủy.<br>[API](../apps/api/src/modules/evaluation/) · [Web](../apps/web/src/features/evaluation/) | So màn hình trước và sau công bố, sau mở lại và sau quyết định hủy. Trạng thái, lý do và phiên bản phải khớp hồ sơ cá nhân được phép tra cứu. |
| **UC21 · Xem báo cáo, thống kê**<br>Cán bộ quản lý, lãnh đạo | **Đạt luồng chính**<br>P · M | Tổng hợp toàn đợt, theo cơ sở, theo nhóm. Ca mẫu có 3 sinh viên, 2 cơ sở, 1 nhóm, 1/3 minh chứng bắt buộc và 2/3 kết quả. Xếp loại theo điểm khác với kết luận hoàn thành.<br>[API](../apps/api/src/modules/reports/) · [Web](../apps/web/src/features/reports/) | Đối chiếu báo cáo với sổ mẫu có sinh viên rút, chưa xếp, thiếu minh chứng và đợt rỗng. Kiểm tra riêng số được xếp loại và số hoàn thành. |

### Thông báo, hủy và tra cứu

| Nhiệm vụ và người thực hiện | Đánh giá | Kết quả đối chiếu | Nhà trường thử lại |
|---|---|---|---|
| **UC22 · Soạn và gửi thông báo**<br>Cán bộ quản lý, giảng viên | **Đạt luồng chính**<br>P · T | Có nháp, chọn người nhận theo vai trò, đợt, nhóm và ghi nhận danh sách lúc gửi. Giảng viên chỉ gửi cho nhóm phụ trách.<br>[API](../apps/api/src/modules/notifications/) · [Web](../apps/web/src/features/notifications/) | Gửi tới đúng một nhóm rồi thêm sinh viên mới. Người mới không được nhận thông báo cũ. Kiểm tra số người nhận và người đã đọc. |
| **UC23 · Nhận và đọc thông báo**<br>Mọi vai trò | **Đạt luồng chính**<br>P · T | Có hộp thư, số chưa đọc, đọc một và đọc tất cả. Việc bỏ sót người nhận ở bước tạo thông báo tự động được ghi riêng tại UC13 và UC24.<br>[API](../apps/api/src/modules/notifications/) · [Web](../apps/web/src/features/notifications/) | Đọc một tin, tải lại trang, đọc toàn bộ. Đối chiếu số chưa đọc và trạng thái bên gửi. Lặp lại sau đổi lịch và hủy đợt. |
| **UC24 · Hủy kế hoạch**<br>Lãnh đạo | **Chưa đạt**<br>P · B7 | Có lý do và nhật ký. Vẫn có thể hủy đợt đã công bố điểm. Sinh viên có điểm không tra cứu được điểm và không nhận thông báo hủy trong ca thử.<br>[API](../apps/api/src/modules/plans/) · [Web](../apps/web/src/features/plans/) | Thử hủy khi đã công bố điểm cho một phần danh sách. Chặn hoặc dùng thủ tục thu hồi được duyệt. Kiểm đủ người nhận, lịch sử và quyền tra cứu sau quyết định. |
| **UC25 · Tra cứu đợt, nhóm và lịch**<br>Giảng viên, giáo viên cơ sở, sinh viên | **Có điều kiện**<br>P · B7 | Có phân phạm vi và ẩn kế hoạch chưa công bố. Chỉ cho người tham gia xem đợt đã công bố và đã kết thúc. Cần chốt quyền xem đợt bị hủy.<br>[API](../apps/api/src/modules/groups/) · [Web](../apps/web/src/features/groups/) | Dùng hai nhóm khác nhau. Đối chiếu trước công bố, sau chuyển nhóm, kết thúc và hủy. Người tham gia cần tra được thông tin lịch sử theo quyết định nhà trường. |

## 3. Điều kiện để ký bàn giao

| Việc cần chốt | Đầu mối đề xuất | Công việc của hai bên | Bằng chứng cần lưu |
|---|---|---|---|
| Quy mô triển khai | Lãnh đạo đơn vị | Xác nhận áp dụng cho một đơn vị hay nhiều khoa. Hiện cán bộ quản lý và lãnh đạo xem mọi kế hoạch. Nếu cần tách theo khoa, phải bổ sung phạm vi dữ liệu trước khi mở rộng. | Danh sách đơn vị, người có quyền trên từng đợt và biên bản thử với hai đơn vị nếu áp dụng. |
| Quy chế đánh giá | Phòng đào tạo | Chốt số người hướng dẫn mỗi nhóm, người chấm, trọng số, cách làm tròn, ngưỡng đạt, minh chứng bắt buộc và có cần lãnh đạo duyệt điểm trước công bố. Hiện mặc định một người mỗi phía, làm tròn hai chữ số và cán bộ quản lý công bố trực tiếp. | Quy chế đã duyệt và bảng tính tay đối chiếu các trường hợp sát ngưỡng, thiếu phiếu, thiếu hồ sơ, phúc tra và hủy kết quả. |
| Dữ liệu đầu vào | Cán bộ kiến tập | Đối chiếu mã ngành, cơ sở đang hợp tác, người liên hệ, chỉ tiêu từng đợt. Chốt cách nhập hồ sơ và đối chiếu báo cáo với biểu mẫu trường. Danh mục mẫu không chứng minh cơ sở đã nhận sinh viên. | Danh sách và chỉ tiêu đã xác nhận, biên bản đối soát đợt thử và mẫu báo cáo được chấp thuận. |
| Nghiệm thu sử dụng | Đại diện sáu vai trò | Chạy đủ hai quy trình trong sơ đồ hoạt động trên bản HTTP với dữ liệu giả lập. Kiểm tra cả lỗi B1–B7, một lần trả kế hoạch, chuyển nhóm, nộp lại, mở kết quả và hủy đợt riêng. Ghi người thử, ngày, số liệu và ảnh đối chiếu. | Mỗi dòng UC có kết quả và người xác nhận. Không còn lỗi trọng yếu. Các ngoại lệ có quyết định bằng văn bản. |
| Sao lưu và khôi phục | Tổ công nghệ thông tin | Sao lưu đồng bộ PostgreSQL và tệp minh chứng. Khôi phục sang môi trường sạch, mở lại hồ sơ, tải đúng tệp và so sánh điểm, người duyệt, nhật ký. Chốt tần suất, thời gian khôi phục và người xử lý. | Biên bản khôi phục có thời gian và kết quả đối chiếu. Chưa thấy bằng chứng trong dự án. |
| Vận hành và hỗ trợ | Tổ công nghệ thông tin và phòng đào tạo | Bàn giao phiên bản cố định, cấu hình môi trường thật, HTTPS, đầu mối hỗ trợ, hướng dẫn 6 vai trò, cấp và thu hồi tài khoản. Chốt phạm vi, thời hạn lưu dữ liệu và đầu mối xử lý yêu cầu chỉnh sửa. Thử tải theo số sinh viên đồng thời dự kiến. | Hồ sơ triển khai, phân công trực, quy trình xử lý sự cố, báo cáo chạy thử và tiêu chí tải do trường thống nhất. |

**Giới hạn trong thiết kế**

 [Mục 1.2](01-phan-tich-nghiep-vu.md) để nhập xuất Excel đại trà, tích hợp hệ đào tạo, tự đăng ký cơ sở, email, SMS, chat và ứng dụng di động ngoài phạm vi cơ sở. Nếu trường cần nộp biểu mẫu hoặc nhập danh sách lớn, đưa mẫu thật vào phụ lục nghiệm thu và thống nhất trước khi ký. Công cụ nhập danh mục mẫu không thay thế quy trình nhập hồ sơ sinh viên.

## 4. Bằng chứng và giới hạn

- Đã rà soát [25 UC](02-use-case.md), [24 quy tắc](01-phan-tich-nghiep-vu.md), hai phía của từng chức năng và các điều kiện M0–M11. Có thể tra cứu mã tại [API](../apps/api/src/modules/) và [web](../apps/web/src/features/). Dùng phiên bản lấy trong ngày 16/12/2026. Mã đang thay đổi trong thời gian kiểm tra nên đã tách bản build và dữ liệu thử.
- Kiểm tra TypeScript API, TypeScript Vue và build Vite ở chế độ HTTP đều đạt. Bộ kiểm thử dự án được cập nhật từ 25 lên 28 bài khi đang rà soát. **28/28 bài của bản được kiểm tra đều đạt** trên cơ sở dữ liệu thử riêng. Bản sao bộ kiểm thử dùng tên database riêng và nạp bản build đã tách. Có cảnh báo thư viện PostgreSQL về thực thi truy vấn đồng thời trên cùng kết nối. Cần theo dõi khi nâng cấp.
- Bài kiểm thử cho phép quản trị viên tự điều hành cả đợt cũng đạt. Vì vậy phải đối chiếu thêm BR-08 và mục 9.2. Kết quả kiểm thử tự động không thay thế phê duyệt nghiệp vụ.
- Kiểm tra bằng Chromium qua HTTP với NestJS và PostgreSQL trên dữ liệu thử, không dùng chế độ demo. Đã đăng nhập và mở **58 lượt trang theo 6 vai trò**, gồm quản trị viên 4, quản lý 12, lãnh đạo 12, giảng viên 10, giáo viên cơ sở 10, sinh viên 10. Không ghi nhận lỗi tải trang trong lượt kiểm tra thành công. Đây là kiểm tra điều hướng trên máy tính, chưa thao tác hết biểu mẫu, chưa chứng minh đủ hai luồng Playwright ở M11.
- Các ca thử bổ sung dùng dữ liệu tổng hợp gồm hai cơ sở, ba sinh viên, hai giảng viên và hai giáo viên cơ sở. Ca điểm 8,33 × 40% + 9,00 × 60% trả 8,73. Ca gửi tin có hai người nhận, một người đọc, sau thao tác đọc tất cả số chưa đọc về 0. Người thêm vào nhóm sau đó không nhận tin cũ. Các phát hiện B1–B7 đã ghi cách tái hiện và kết quả cần đạt. Ca bổ sung được thực hiện tạm thời, chưa được đưa vào bộ kiểm thử hồi quy của dự án.
- Chưa có quy chế được trường ký xác nhận trong các tài liệu đã xem, chưa tổ chức nghiệm thu trực tiếp với cán bộ trường, chưa diễn tập phục hồi hoặc thử tải quy mô toàn trường. Đánh giá này giới hạn trong chức năng và khả năng bàn giao. Không kết luận về tuân thủ pháp lý, an toàn hệ thống toàn diện hay tính chính xác ngoài thực địa của danh mục mẫu.

**Quyết định đề xuất**

 Cho phép trình diễn và tập huấn bằng dữ liệu mẫu. Chỉ chuyển sang vận hành khi B1–B7 có bằng chứng xử lý, trường chốt các chính sách, kiểm thử lại trên bản phát hành cố định và xác nhận phục hồi thành công cả dữ liệu lẫn tệp.
