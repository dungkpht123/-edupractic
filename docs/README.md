# EduPractic: tài liệu

Phân tích và thiết kế hệ thống quản lý kiến tập sư phạm. Ứng dụng đã có trong `apps/api` và `apps/web`. Tài liệu 1, 2, 4, 6 và 9 được cập nhật ngày 16/12/2026 theo đặc tả chức năng QL, LD, GV, GCS, SV.

| # | Tài liệu |
|---|---|
| 1 | [Phân tích nghiệp vụ và vai trò](01-phan-tich-nghiep-vu.md) |
| 2 | [Use Case Diagram](02-use-case.md) |
| 3 | [Activity Diagram quy trình kiến tập](03-activity-diagram.md) |
| 4 | [ERD PostgreSQL](04-erd.md) |
| 5 | [Database Schema bằng Prisma](05-prisma-schema.md) |
| 6 | [Danh sách API Endpoint](06-api-endpoints.md) |
| 7 | [Kiến trúc Frontend và Backend](07-kien-truc.md) |
| 8 | [Cấu trúc thư mục](08-cau-truc-thu-muc.md) |
| 9 | [Bảo mật và phân quyền](09-bao-mat-phan-quyen.md) |
| 10 | [Kế hoạch triển khai](10-ke-hoach-trien-khai.md) |
| 12 | [Dữ liệu dùng thử](12-du-lieu-demo.md) |
| 13 | [Bài tập sau buổi](13-bai-tap-sau-buoi.md) |

Đọc nhanh: mục 1.6 (quy tắc nghiệp vụ), mục 7.3 (giao diện theo prototype), và các câu hỏi dưới đây.

## Câu hỏi cần bạn xác nhận

Nếu không có ý kiến, tôi làm theo cột "Mặc định".

| # | Câu hỏi | Mặc định | Nếu khác thì ảnh hưởng |
|---|---|---|---|
| 1 | Trường bạn chấm kiến tập thế nào: ai chấm, trọng số, tiêu chí, thang xếp loại, làm tròn mấy chữ số? | Giảng viên và cơ sở cùng chấm, trọng số và thang nhập theo từng kế hoạch, làm tròn 2 chữ số | Công thức điểm, có thể cả bảng đánh giá |
| 2 | Mỗi nhóm có đúng một giảng viên và một giáo viên cơ sở phụ trách? | Đúng | Bảng nhóm, phiếu đánh giá, phân quyền |
| 3 | Lãnh đạo có phải duyệt kết quả trước khi công bố? | Không, chỉ duyệt kế hoạch | Thêm một trạng thái kết quả |
| 4 | Hệ thống phục vụ một đơn vị hay nhiều khoa? | Một đơn vị | Thêm bảng khoa và một lớp phạm vi dữ liệu |
| 5 | Ai ghi danh sinh viên? | Cán bộ quản lý thêm danh sách | Thêm luồng sinh viên đăng ký |
| 6 | "Trao đổi" trong trang Thông báo có nghĩa là chat hai chiều? | Đã chốt ngày 16/12/2026: có. Trang Trao đổi cho sinh viên, người hướng dẫn và cán bộ quản lý, xem BR-31 | Đã làm |
| 7 | Có cần xuất file, nhập Excel và gửi email? | Bắt buộc xuất file theo [YC01–YC05](Yeu-cau-Cursor-EduPractic.md). Nhập Excel và gửi email chưa được yêu cầu. | Danh sách nghiệp vụ, phiếu đánh giá và báo cáo |
| 8 | Đồng ý 5 điều chỉnh giao diện ở mục 7.3? | Đồng ý | Chỉ giao diện |
| 9 | Tách `education` thành repository Git riêng? | Có, xem [mục cuối tài liệu 8](08-cau-truc-thu-muc.md) | Cách làm việc với Git |

Câu 1 đến 4 nên chốt trước khi tạo migration đầu tiên, vì đổi sau sẽ phải sửa cấu trúc bảng.

## Sửa sơ đồ

Nguồn là các file `.puml` trong [diagrams/](diagrams/). Sau khi sửa, tạo lại SVG bằng Docker, chạy tại thư mục `education` trong PowerShell:

```powershell
docker run --rm -v "${PWD}/docs/diagrams:/data" plantuml/plantuml -tsvg -charset UTF-8 "/data/*.puml"
```
