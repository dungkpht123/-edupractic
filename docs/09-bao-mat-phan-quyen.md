# 9. Bảo mật và phân quyền

## 9.1. Mô hình phân quyền

Mỗi request phải qua hai lớp kiểm tra:

1. **Vai trò:** vai trò đang dùng có được làm thao tác này không. Không được thì trả 403.
2. **Phạm vi:** đối tượng có thuộc phạm vi của người này không. Không thuộc thì trả 404, để không lộ việc đối tượng có tồn tại.

Lớp thứ hai là phần dễ sai nhất. Một giảng viên có quyền duyệt minh chứng vẫn không được duyệt minh chứng của nhóm khác khi đổi `id` trên URL.

**Vai trò đang dùng.** Người có nhiều vai trò gửi kèm header `X-Active-Role`. Server xác nhận người đó thật sự có vai trò này và chỉ áp dụng quyền của vai trò đó. Vai trò được ghi vào nhật ký.

**Ma trận quyền mặc định nằm trong code** ([permissions.ts](../apps/api/src/modules/auth/permissions.ts)). Quản trị cấp cao sửa được ma trận này, bản đã sửa lưu ở bảng `role_permissions` và thay cho bản mặc định. Phạm vi dữ liệu ở lớp 2 và các quy tắc BR không phụ thuộc ma trận, nên cấp thêm quyền không cho ai duyệt bài của nhóm khác hoặc tự duyệt kế hoạch của mình.

**Thêm quyền mới phải thêm cả vào migration.** Khi bảng `role_permissions` đã có dữ liệu, quyền chỉ khai báo trong code sẽ bị từ chối. Quy tắc đường dẫn trong `permissions.ts` xét từ trên xuống, quy tắc riêng phải đứng trước quy tắc chung.

## 9.2. Ma trận quyền

T tạo và sửa, X xem, – không có quyền. "Nhóm" là nhóm được phân công, "Mình" là dữ liệu của chính người đó.

| Dữ liệu | QT | QL | LĐ | GV | CS | SV |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Tài khoản, vai trò | T | T, trừ tài khoản quản trị | X | – | – | – |
| Danh mục dùng chung | T | X | X | – | – | – |
| Lịch sử hoạt động | X | X | X | – | – | – |
| Hồ sơ sinh viên | – | T | X | X Nhóm | X Nhóm (rút gọn) | X Mình |
| Cơ sở tiếp nhận | – | T | X | – | – | – |
| Kế hoạch | – | T | X, duyệt, hủy | X | X | X |
| Ý kiến chỉ đạo | – | X, phản hồi | T | – | – | – |
| Ghi danh, đoàn, nhóm | – | T | X | X Nhóm | X Nhóm | X Mình |
| Lịch hoạt động | – | T | X | T Nhóm | T Nhóm | X Mình |
| Điểm danh | – | X | X | T Nhóm | T Nhóm | X Mình, tự xác nhận có mặt |
| Bài tập sau buổi | – | X | X | T Nhóm, bài phía mình giao | T Nhóm, bài phía mình giao | X, nộp bài của mình |
| Nhật ký kiến tập | – | X | X | X Nhóm, kiểm tra | X Nhóm, xác nhận | T Mình |
| Minh chứng, báo cáo | – | X | X | X Nhóm, duyệt, đóng hoặc mở nhận bài | X Nhóm, duyệt | T Mình |
| Tài liệu, biểu mẫu | – | T | X | T Nhóm | T Nhóm | X |
| Nhận xét | – | X | X | T Nhóm | T Nhóm | X Mình, đã gửi |
| Phiếu đánh giá | – | X, mở lại | X | T phiếu phía mình | T phiếu phía mình | – |
| Kết quả | – | X, công bố thay, thu hồi | X | X Nhóm, công bố, tạm giữ, thu hồi | – | X Mình, đã công bố |
| Báo cáo của đợt | – | X | X | X Nhóm | X Nhóm | – |
| Số liệu toàn trường, so sánh | – | X | X | – | – | – |
| Trao đổi | – | T | – | T Nhóm | T Nhóm | T Mình |
| Soạn thông báo | – | T | – | T Nhóm | – | – |

"Rút gọn" là mã sinh viên, họ tên, lớp, điện thoại. Giáo viên cơ sở không thấy ngày sinh.

### Tách biệt trách nhiệm

- Người trình kế hoạch không được tự duyệt, kể cả khi có cả hai vai trò. CSDL chặn trực tiếp.
- Quản trị viên cấp quyền nhưng không xem điểm và minh chứng.
- Cán bộ quản lý công bố thay và mở lại phiếu được, nhưng không nhập hay sửa được điểm của người chấm.
- Cán bộ quản lý quản lý tài khoản của mọi người trừ quản trị viên, không cấp được vai trò quản trị. Mọi thay đổi vai trò đều ghi vào lịch sử hoạt động.
- Giảng viên quyết định công bố kết quả của nhóm mình, nhưng không tự sửa được điểm đã nộp. Muốn sửa phải nhờ cán bộ quản lý mở lại phiếu.
- Giáo viên cơ sở chỉ thấy phần điểm của cơ sở. API không trả về điểm giảng viên, điểm tổng kết và kết quả của từng sinh viên cho vai trò này. Báo cáo của nhóm vẫn có số sinh viên theo từng mức xếp loại sau khi công bố.

## 9.3. Xác thực và phiên đăng nhập

| Nội dung | Thiết kế |
|---|---|
| Mật khẩu | Băm Argon2id, tối thiểu 10 ký tự, chặn mật khẩu phổ biến |
| Mật khẩu tạm | Sinh ngẫu nhiên, chỉ hiện một lần cho quản trị viên, bắt buộc đổi khi đăng nhập lần đầu |
| Access token | JWT 15 phút, chỉ giữ trong bộ nhớ trang, không lưu `localStorage` |
| Refresh token | Chuỗi ngẫu nhiên 1 ngày, cookie `HttpOnly`, `Secure`, `SameSite=Strict`. Làm mới không kéo dài hạn. Hết 1 ngày thì đăng nhập lại. CSDL chỉ lưu bản băm SHA-256 |
| Xoay vòng | Mỗi lần làm mới sinh token mới. Dùng lại token cũ sau 10 giây thì thu hồi toàn bộ phiên đó. Khoảng 10 giây dành cho trường hợp mở nhiều tab |
| Khóa tài khoản | Guard đọc trạng thái và vai trò từ CSDL ở mỗi request, nên khóa hoặc đổi quyền có hiệu lực ngay |
| Dò mật khẩu | Sai 5 lần thì khóa tạm 15 phút, kèm giới hạn tần suất theo IP. Thông báo lỗi không cho biết tài khoản có tồn tại hay không |
| Quên mật khẩu | Quản trị viên đặt lại, vì chưa có gửi email |

## 9.4. Các rủi ro chính và cách xử lý

| Rủi ro | Ở đâu | Cách xử lý |
|---|---|---|
| Xem dữ liệu người khác bằng cách đổi `id` | Mọi endpoint có `:id`, đặc biệt là tải file | `AccessScopeService` dùng chung, test từng endpoint với đối tượng ngoài phạm vi |
| XSS | Prototype ghép dữ liệu vào `innerHTML`, nhập tên có thẻ HTML sẽ chạy được | Vue tự thoát ký tự, cấm `v-html` bằng ESLint, thêm CSP |
| File tải lên độc hại | Minh chứng | Chỉ nhận PDF, DOCX, JPG, PNG. Kiểm tra nội dung đầu file, không tin phần mở rộng. Tối đa 10MB mỗi file, 5 file mỗi lần. Tên lưu ngẫu nhiên, nằm ngoài thư mục web, luôn trả về dạng tải xuống |
| Gán trường trái phép | Gửi thêm `status`, `approvedById` | DTO khai báo rõ trường, từ chối trường lạ |
| CSRF | Hai endpoint dùng cookie | `SameSite=Strict` và kiểm tra `Origin`. Các endpoint khác dùng header nên không bị ảnh hưởng |
| SQL injection | Truy vấn khóa dòng | Prisma tham số hóa, cấm `$queryRawUnsafe` |
| Sửa điểm sau công bố | Đánh giá | Chỉ qua luồng mở lại có lý do, lưu giá trị trước và sau |
| Xóa dấu vết | Nhật ký | Trigger chặn sửa, xóa. Tài khoản CSDL của ứng dụng không phải chủ sở hữu bảng, nên không tắt được trigger |
| Lộ dữ liệu trong log | Log ứng dụng | Che mật khẩu, token, email, điện thoại |

Giới hạn loại file và dung lượng là đề xuất, có thể đổi trong cấu hình.

## 9.5. Nhật ký thao tác

Ghi lại: đăng nhập và đăng nhập thất bại, thay đổi tài khoản và vai trò, mọi chuyển trạng thái kế hoạch, phân công và chuyển nhóm, đổi lịch, duyệt minh chứng, đóng và mở nhận bài, xác nhận và kiểm tra nhật ký, ý kiến chỉ đạo, nộp và mở lại phiếu, công bố, tạm giữ và thu hồi kết quả, tải file minh chứng.

Mỗi dòng gồm người thao tác, vai trò đang dùng, thời điểm, IP, đối tượng, giá trị trước và sau, lý do nếu có. Không ghi mật khẩu hoặc token.

Nhật ký có thể chứa điểm trong phần trước và sau. Vì quản trị viên không được xem điểm, màn hình nhật ký ẩn giá trị của các đối tượng đánh giá.

## 9.6. Dữ liệu cá nhân

Hệ thống lưu họ tên, ngày sinh, giới tính, điện thoại, email và kết quả học tập. Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 có hiệu lực từ 01/01/2026, kèm Nghị định 356/2025/NĐ-CP.

Về kỹ thuật, thiết kế chỉ thu thập trường cần dùng, giới hạn người xem theo phạm vi và ghi nhật ký truy cập file. Ba việc sau cần **nhà trường quyết định**, không phải quyết định kỹ thuật: căn cứ xử lý dữ liệu và thông báo cho sinh viên, thời hạn lưu trữ, người phụ trách bảo vệ dữ liệu. Tôi không đối chiếu từng điều khoản của luật, nên phần này cần người có chuyên môn pháp lý xem lại trước khi vận hành thật.

## 9.7. Vận hành

- Toàn bộ khóa bí mật nằm trong biến môi trường, không commit. Ứng dụng từ chối khởi động nếu thiếu.
- Bắt buộc HTTPS, bật HSTS.
- Sao lưu hằng ngày cả CSDL lẫn thư mục file, vì thiếu một trong hai thì minh chứng không dùng được. Phải thử khôi phục trước khi vận hành.
- CSDL không mở cổng ra ngoài.
- Quét lỗ hổng thư viện trong CI.
