# 10. Kế hoạch triển khai theo module

## 10.1. Nguyên tắc

- Mỗi module làm trọn từ CSDL, API đến giao diện, và dùng được khi kết thúc. Không làm hết backend rồi mới làm frontend.
- Thứ tự theo phụ thuộc dữ liệu: có kế hoạch mới phân công được, có phân công mới có minh chứng.
- Một module chỉ xong khi đạt tiêu chí nghiệm thu, test chạy qua, và giao diện khớp prototype.

## 10.2. Các module

| Module | Nội dung | Use case | Cần có trước |
|---|---|---|---|
| **M0** Nền tảng | Repository, Docker, migration đầu tiên, khung NestJS, khung Vue với giao diện chuyển từ prototype, CI | | |
| **M1** Xác thực, tài khoản | Đăng nhập, phiên, vai trò, chuyển vai trò, nhật ký | UC01, UC02, UC04 | M0 |
| **M2** Danh mục, hồ sơ, cơ sở | Năm học, ngành, lớp, sinh viên, giảng viên, giáo viên cơ sở, trường tiếp nhận | UC03, UC05, UC06 | M1 |
| **M3** Thông báo | Hộp thư, soạn và gửi, dịch vụ gửi cho các module sau | UC22, UC23 | M1 |
| **M4** Kế hoạch | Lập, cấu hình đánh giá, hạng mục, trình, duyệt, trả lại, công bố, hủy | UC07, UC08, UC09, UC24, UC25 | M2, M3 |
| **M5** Phân công | Cơ sở trong đợt, ghi danh, đoàn, nhóm, chỉ tiêu | UC10, UC11, UC12 | M4 |
| **M6** Lịch, điểm danh | Hoạt động, đổi lịch, điểm danh | UC13, UC14 | M5 |
| **M7** Minh chứng | Nộp file, duyệt, bổ sung, lịch sử | UC15, UC16 | M5 |
| **M8** Nhận xét | Nháp, gửi, xem | UC17, UC20 (nhận xét) | M5 |
| **M9** Đánh giá, kết quả | Chấm phiếu, tổng hợp, công bố, mở lại, kết thúc kế hoạch | UC18, UC19, UC20 (kết quả), UC09 (kết thúc) | M7 |
| **M10** Tổng quan, báo cáo | Dashboard theo vai trò, các chỉ số ở mục 1.7 | UC21 | M6, M7, M9 |
| **M11** Hoàn thiện, triển khai | Kiểm thử toàn quy trình, rà soát bảo mật, sao lưu, hướng dẫn vận hành | | M10 |

M6, M7, M8 không phụ thuộc nhau nên có thể làm song song.

Dashboard ở M10 cần dữ liệu của các module khác. Từ M0 đến M9, trang Tổng quan chỉ có lời chào và truy cập nhanh, không hiển thị số liệu giả.

## 10.3. Tiêu chí nghiệm thu

| Module | Phải chứng minh được |
|---|---|
| M0 | Một lệnh dựng được môi trường. Khung trang, sidebar, responsive khớp ảnh chụp prototype ở 1440px, 1050px, 390px |
| M1 | Khóa tài khoản có hiệu lực ngay ở request tiếp theo. Dùng lại refresh token cũ thì mất phiên. Header vai trò giả bị từ chối |
| M2 | Trùng mã sinh viên bị từ chối. Hồ sơ mới chưa đăng nhập được cho đến khi kích hoạt |
| M3 | Chỉ người thuộc đối tượng nhận được thông báo. Người vào nhóm sau khi gửi không nhận thông báo cũ |
| M4 | Đủ các bước chuyển trạng thái, mọi bước sai bị từ chối. Người trình không tự duyệt được. Hai lãnh đạo cùng duyệt thì chỉ một người thành công |
| M5 | Hai request song song không vượt chỉ tiêu. Không xếp được vào cơ sở chưa xác nhận |
| M6 | Giảng viên không sửa được lịch nhóm khác. Đổi lịch thì cả nhóm nhận thông báo |
| M7 | File sai loại bị từ chối dù đổi phần mở rộng. Sinh viên khác không tải được file. Các lần nộp cũ còn nguyên |
| M8 | Sinh viên không thấy bản nháp. Nhận xét đã gửi không sửa được |
| M9 | Điểm khớp bảng tính tay, gồm các ca ranh giới. Thiếu phiếu thì không tổng hợp được. Mở lại có lý do và dấu vết |
| M10 | Mỗi chỉ số cho cùng một giá trị ở mọi nơi hiển thị, khớp với truy vấn đối chiếu |
| M11 | Chạy trọn hai sơ đồ hoạt động bằng Playwright. Khôi phục thành công từ bản sao lưu |

## 10.4. Đề xuất phạm vi PHASE 2

**PHASE 2 gồm M0 và M1.** Kết thúc phase bạn có giao diện EduPractic chạy bằng Vue, đăng nhập thật với 6 vai trò, menu đúng theo vai trò và trang quản lý tài khoản. Đây là nền cho mọi module sau, nên cần duyệt riêng trước khi xây tiếp.

## 10.5. Rủi ro của kế hoạch

| Rủi ro | Cách giảm |
|---|---|
| Quy định chấm điểm của trường khác thiết kế | Xác nhận câu hỏi 1 trong [README](README.md) trước M4 |
| Các gói phiên bản mới không tương thích nhau | M0 kiểm chứng bằng build thật, ghim phiên bản bằng lockfile |
| Giao diện lệch dần khỏi prototype | So ảnh chụp ở mỗi module |
| Phân quyền thiếu ở một endpoint mới | Test tự động liệt kê mọi route, route nào chưa khai báo vai trò thì build thất bại |
