# 2. Use Case Diagram

Hệ thống có 33 use case. Hai sơ đồ dưới đây vẽ 25 use case ban đầu, UC26 đến UC33 được bổ sung ngày 16/12/2026 và có trong bảng ở mục 2.3. File nguồn PlantUML nằm cạnh file SVG trong [diagrams/](diagrams/).

## 2.1. Quản trị và tổ chức đợt kiến tập

![Use case quản trị và tổ chức](diagrams/use-case-1-to-chuc.svg)

## 2.2. Triển khai, theo dõi và đánh giá

![Use case triển khai và đánh giá](diagrams/use-case-2-trien-khai.svg)

"Người hướng dẫn" là tác nhân trừu tượng, gom phần việc chung của giảng viên và giáo viên cơ sở. Đăng nhập (UC01) là điều kiện trước của mọi use case khác.

## 2.3. Danh sách use case

| Mã | Use case | Tác nhân | Trang trên giao diện |
|---|---|---|---|
| UC01 | Đăng nhập, đổi mật khẩu | Tất cả | Đăng nhập, Cài đặt |
| UC02 | Quản lý tài khoản và vai trò | Quản trị viên, cán bộ quản lý (trừ tài khoản quản trị) | Tài khoản & phân quyền |
| UC03 | Quản lý danh mục dùng chung | Quản trị viên | Cài đặt |
| UC04 | Tra cứu lịch sử hoạt động | Quản trị viên, cán bộ quản lý, lãnh đạo | Tài khoản & phân quyền |
| UC05 | Quản lý hồ sơ sinh viên, giảng viên, giáo viên cơ sở | Cán bộ quản lý | Hồ sơ sinh viên, Cơ sở tiếp nhận |
| UC06 | Quản lý cơ sở tiếp nhận | Cán bộ quản lý | Cơ sở tiếp nhận |
| UC07 | Lập kế hoạch, tiêu chí, hạng mục hồ sơ | Cán bộ quản lý | Kế hoạch kiến tập |
| UC08 | Phê duyệt kế hoạch | Lãnh đạo | Kế hoạch kiến tập |
| UC09 | Công bố, kết thúc kế hoạch | Cán bộ quản lý | Kế hoạch kiến tập |
| UC10 | Ghi nhận cơ sở xác nhận chỉ tiêu | Cán bộ quản lý | Cơ sở tiếp nhận |
| UC11 | Ghi danh và xác nhận sinh viên | Cán bộ quản lý | Hồ sơ sinh viên |
| UC12 | Phân công đoàn, nhóm | Cán bộ quản lý | Đoàn, nhóm & phân công |
| UC13 | Quản lý lịch hoạt động | Cán bộ quản lý, giảng viên, giáo viên cơ sở | Lịch trình & nhiệm vụ |
| UC14 | Xác nhận tham gia hoạt động | Giảng viên, giáo viên cơ sở | Lịch trình & nhiệm vụ |
| UC15 | Nộp hồ sơ, minh chứng | Sinh viên | Theo dõi & minh chứng |
| UC16 | Duyệt hồ sơ, minh chứng | Giảng viên, giáo viên cơ sở | Theo dõi & minh chứng |
| UC17 | Gửi hướng dẫn, nhận xét | Giảng viên, giáo viên cơ sở | Hướng dẫn & nhận xét |
| UC18 | Chấm phiếu đánh giá | Giảng viên, giáo viên cơ sở | Đánh giá & kết quả |
| UC19 | Công bố, tạm giữ, thu hồi kết quả | Giảng viên, cán bộ quản lý | Đánh giá & kết quả |
| UC20 | Xem nhận xét và kết quả của mình | Sinh viên | Hướng dẫn & nhận xét, Đánh giá & kết quả |
| UC21 | Xem báo cáo, thống kê | Cán bộ quản lý, lãnh đạo, người hướng dẫn trong nhóm của mình | Báo cáo & thống kê |
| UC22 | Soạn và gửi thông báo | Cán bộ quản lý, giảng viên | Thông báo |
| UC23 | Nhận thông báo | Tất cả | Thông báo |
| UC24 | Hủy kế hoạch | Lãnh đạo | Kế hoạch kiến tập |
| UC25 | Xem kế hoạch, nhóm, lịch trong phạm vi của mình | Giảng viên, giáo viên cơ sở, sinh viên | Kế hoạch, Đoàn nhóm, Lịch trình |
| UC26 | Viết, nộp nhật ký từng ngày; xác nhận và kiểm tra nhật ký | Sinh viên, giáo viên cơ sở, giảng viên | Nhật ký kiến tập |
| UC27 | Tự xác nhận có mặt | Sinh viên | Lịch trình & nhiệm vụ |
| UC28 | Quản lý biểu mẫu, gửi tài liệu hướng dẫn | Cán bộ quản lý, giảng viên, giáo viên cơ sở | Tài liệu & biểu mẫu |
| UC29 | Hỏi đáp, trao đổi | Sinh viên, giảng viên, giáo viên cơ sở, cán bộ quản lý | Trao đổi |
| UC30 | Gửi và phản hồi ý kiến chỉ đạo | Lãnh đạo, cán bộ quản lý | Kế hoạch kiến tập |
| UC31 | Xem bảng điểm của nhóm: điểm hai phía, tổng kết, xếp loại | Giảng viên | Đánh giá & kết quả |
| UC32 | Xem số liệu toàn trường, so sánh khóa, ngành, khoa, cơ sở | Cán bộ quản lý, lãnh đạo | Toàn trường |
| UC33 | Đóng, mở lại nhận bài của nhóm | Giảng viên | Theo dõi & minh chứng |
| UC34 | Giao, nộp và duyệt [bài tập sau buổi](13-bai-tap-sau-buoi.md) | Giảng viên, giáo viên cơ sở, sinh viên | Lịch trình & nhiệm vụ |

Lãnh đạo ngoài UC08, UC21, UC24, UC30, UC32 còn có quyền xem mọi dữ liệu điều hành của kế hoạch.

## 2.4. Đặc tả các use case quan trọng

Bốn use case dưới đây quyết định tính đúng đắn của dữ liệu. Các use case còn lại là thao tác danh sách và biểu mẫu thông thường.

### UC08 Phê duyệt kế hoạch

| | |
|---|---|
| Điều kiện trước | Kế hoạch đang chờ duyệt. Người duyệt có vai trò lãnh đạo và không phải người trình |
| Luồng chính | 1. Lãnh đạo mở kế hoạch, xem nội dung, trọng số, tiêu chí, cơ sở dự kiến. 2. Chọn phê duyệt. 3. Hệ thống chuyển sang Đã duyệt, ghi lịch sử, thông báo cho người trình |
| Luồng thay thế | 2a. Trả lại: bắt buộc nhập lý do, kế hoạch về Dự thảo và sửa được |
| Ngoại lệ | Người khác đã xử lý trước: báo "Trạng thái đã thay đổi", tải lại dữ liệu |
| Quy tắc | BR-07, BR-08, BR-09 |

### UC12 Phân công đoàn, nhóm

| | |
|---|---|
| Điều kiện trước | Kế hoạch đã duyệt hoặc đã công bố. Cơ sở đã xác nhận tiếp nhận |
| Luồng chính | 1. Tạo đoàn cho cơ sở. 2. Tạo nhóm trong đoàn, chọn giảng viên và giáo viên của cơ sở đó. 3. Chọn các sinh viên đã xác nhận, xếp vào nhóm. 4. Hệ thống khóa dòng chỉ tiêu, đếm lại, ghi nhận cả danh sách hoặc không ghi gì |
| Luồng thay thế | 3a. Sinh viên đang ở nhóm khác: đây là chuyển nhóm, phải có lý do nếu kế hoạch đã công bố |
| Ngoại lệ | Vượt chỉ tiêu: từ chối toàn bộ, cho biết còn bao nhiêu chỗ |
| Quy tắc | BR-02 đến BR-06 |

### UC16 Duyệt hồ sơ, minh chứng

| | |
|---|---|
| Điều kiện trước | Có lần nộp đang chờ duyệt, thuộc nhóm mình phụ trách, hạng mục do phía mình duyệt |
| Luồng chính | 1. Mở lần nộp, tải file. 2. Xác nhận. 3. Hệ thống ghi người duyệt, thời điểm, thông báo cho sinh viên |
| Luồng thay thế | 2a. Yêu cầu bổ sung: bắt buộc nhập lý do. Sinh viên nộp lần mới, lần cũ vẫn được lưu |
| Ngoại lệ | Sinh viên vừa thu hồi: báo trạng thái đã thay đổi |
| Quy tắc | BR-13, BR-14, BR-15 |

### UC33 Đóng, mở lại nhận bài của nhóm

| | |
|---|---|
| Điều kiện trước | Kế hoạch đã công bố. Giảng viên phụ trách nhóm |
| Luồng chính | 1. Sinh viên nộp sau hạn: bài được nhận, ghi là nộp trễ, giảng viên nhận thông báo. 2. Giảng viên mở "Đóng, mở nhận bài", chọn hạng mục của nhóm và đóng. 3. Sinh viên chưa nộp nhận thông báo và không nộp được nữa |
| Luồng thay thế | Mở lại: sinh viên chưa nộp nhận thông báo và nộp được |
| Ngoại lệ | Sinh viên đang nộp đúng lúc đóng: hai thao tác xếp hàng, bài đến trước được nhận, bài đến sau bị từ chối |
| Quy tắc | BR-15, BR-34 |

### UC19 Công bố, tạm giữ, thu hồi kết quả

| | |
|---|---|
| Điều kiện trước | Kế hoạch đã công bố. Đã nộp đủ phiếu của các phía có trọng số lớn hơn 0 |
| Luồng chính | 1. Hệ thống tính điểm, xếp loại ngay khi đủ phiếu. 2. Giảng viên xem bảng điểm của nhóm, chọn một hoặc nhiều sinh viên. 3. Giảng viên công bố. 4. Ghi danh chuyển thành Hoàn thành hoặc Không hoàn thành, sinh viên nhận thông báo |
| Luồng thay thế | 3a. Tạm giữ: bắt buộc có lý do, sinh viên chưa thấy điểm. 3b. Cán bộ quản lý công bố thay. 4a. Thu hồi: bắt buộc có lý do, bản cũ được lưu, ghi danh trở về Đã xác nhận |
| Ngoại lệ | Còn minh chứng bắt buộc chờ duyệt: chưa công bố được. Giáo viên cơ sở và giảng viên ngoài nhóm bị từ chối |
| Quy tắc | BR-18 đến BR-22, BR-33 |
