# 3. Activity Diagram cho quy trình kiến tập

Quy trình được chia thành hai giai đoạn, ngăn cách bởi thời điểm công bố kế hoạch. Mỗi cột là một vai trò.

## 3.1. Giai đoạn 1: lập kế hoạch và tổ chức

![Giai đoạn 1](diagrams/activity-1-to-chuc.svg)

- Liên hệ cơ sở và ghi danh sinh viên diễn ra song song. Cả hai có thể chuẩn bị từ lúc kế hoạch còn là dự thảo, nhưng chỉ được **phân công** sau khi kế hoạch đã duyệt.
- Phân công có thể bổ sung sau khi công bố, ví dụ khi một cơ sở xác nhận muộn.

## 3.2. Giai đoạn 2: triển khai, đánh giá và kết thúc

![Giai đoạn 2](diagrams/activity-2-trien-khai.svg)

Sơ đồ vẽ đường đi của **một hoạt động và một hạng mục hồ sơ**. Trong thực tế:

- Phần hoạt động và phần minh chứng lặp lại nhiều lần và độc lập với nhau. Nộp một hạng mục không cần chờ hoạt động nào hoàn thành.
- Nhận xét có thể gửi bất cứ lúc nào trong đợt.
- Giảng viên và giáo viên cơ sở chấm phiếu độc lập. Giảng viên thấy điểm cơ sở sau khi nộp điểm của mình, giáo viên cơ sở không thấy điểm giảng viên.

## 3.3. Các nhánh ngoại lệ

| Tình huống | Xử lý |
|---|---|
| Sinh viên rút giữa đợt | Cán bộ quản lý ghi lý do. Chỗ được trả lại cho cơ sở, dữ liệu đã có vẫn giữ |
| Cơ sở từ chối tiếp nhận | Chuyển sang Từ chối. Nếu đã có sinh viên tại đó thì phải chuyển nhóm trước |
| Đổi giảng viên, giáo viên cơ sở | Gán người mới cho nhóm, dữ liệu cũ giữ nguyên tác giả (BR-24) |
| Đổi lịch, hủy hoạt động | Phải có lý do, cả nhóm nhận thông báo (BR-11) |
| Sinh viên thiếu minh chứng bắt buộc | Vẫn có điểm, nhưng kết quả là Không hoàn thành (BR-20) |
| Chấm nhầm sau khi công bố | Giảng viên hoặc cán bộ quản lý thu hồi kết quả, cán bộ quản lý mở lại phiếu, người chấm sửa và nộp lại (BR-21) |
| Chưa muốn công bố điểm của một sinh viên | Giảng viên tạm giữ kèm lý do, công bố sau (BR-33) |
| Hủy cả đợt | Lãnh đạo hủy kèm lý do. Dữ liệu chỉ còn đọc, không bị xóa |
