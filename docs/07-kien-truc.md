# 7. Kiến trúc Frontend Vue 3 và Backend NestJS

## 7.1. Tổng thể

```
Trình duyệt ── HTTPS ──> Nginx ──┬── /        file tĩnh của Vue
                                 └── /api     NestJS ──┬── PostgreSQL
                                                       └── Thư mục file minh chứng
```

Frontend và API dùng chung một tên miền, nên cookie đăng nhập dùng được `SameSite=Strict` và không cần mở CORS ở môi trường thật.

Hệ thống là **một ứng dụng NestJS chia module**, không tách microservice. Quy mô một khoa với vài chục đến vài nghìn sinh viên không cần hơn, còn nghiệp vụ thì cần transaction xuyên nhiều bảng. Chưa dùng Redis hay hàng đợi vì chưa có chức năng nào cần đến.

### Phiên bản đề xuất

| Thành phần | Phiên bản | Ghi chú |
|---|---|---|
| Node.js | 24 LTS | Đúng bản trên máy bạn |
| NestJS | 12 | Phân phối dạng ESM, dự án đặt `"type": "module"` |
| Prisma | 7.10.1 | Ghim chính xác, xem [mục 5.4](05-prisma-schema.md) |
| PostgreSQL | 18 | Đã kiểm chứng schema |
| Vue, Vite | 3.5, 8 | |
| Vue Router, Pinia, TanStack Query | 5, 4, 5 | |
| TypeScript | 5.9 | Bản `latest` là 7.0, nhưng `typescript-eslint` yêu cầu dưới 6.1 và `openapi-typescript` yêu cầu 5.x |

Các phiên bản lấy từ npm ngày 16/12/2026. Việc các gói chạy được cùng nhau sẽ được kiểm chứng ở module M0.

## 7.2. Backend NestJS

### Các lớp

```
Request → Guard (đăng nhập, vai trò) → ValidationPipe (DTO) → Controller → Service → Prisma
```

- **Controller** chỉ nhận request và gọi service.
- **Service** chứa quy tắc nghiệp vụ, transaction, kiểm tra phạm vi dữ liệu.
- **Không có lớp repository riêng.** Prisma Client đã là lớp truy cập dữ liệu có kiểu.

### Các module

| Module | Trách nhiệm | Phụ thuộc chính |
|---|---|---|
| `auth` | Đăng nhập, phiên, guard | `users` |
| `users` | Tài khoản, vai trò | `audit` |
| `catalogs` | Năm học, ngành, lớp | |
| `people` | Hồ sơ sinh viên, giảng viên, giáo viên cơ sở | `users` |
| `host-schools` | Cơ sở và lịch sử hợp tác | |
| `plans` | Kế hoạch, trạng thái, cấu hình đánh giá, hạng mục hồ sơ, cơ sở trong đợt | `notifications` |
| `assignments` | Ghi danh, đoàn, nhóm, chỉ tiêu | `plans` |
| `activities` | Lịch, điểm danh | `assignments` |
| `submissions` | Nộp và duyệt minh chứng | `assignments`, `storage` |
| `feedbacks` | Nhận xét | `assignments` |
| `evaluations` | Phiếu, tổng hợp, kết quả | `assignments` |
| `notifications` | Soạn, gửi, hộp thư | |
| `reports` | Tổng quan, báo cáo, định nghĩa chỉ số | |
| `audit`, `storage`, `prisma` | Hạ tầng dùng chung | |

### Các mẫu xử lý bắt buộc

**Phạm vi dữ liệu.** Một `AccessScopeService` duy nhất trả về điều kiện lọc theo vai trò đang dùng. Mọi truy vấn theo ghi danh, nhóm, kế hoạch đều phải ghép điều kiện này, không service nào tự viết lại.

```ts
// LECTURER
{ group: { lecturerId: user.id }, plan: { status: { in: ['PUBLISHED', 'CLOSED'] } } }
// STUDENT
{ studentId: user.id, plan: { status: { in: ['PUBLISHED', 'CLOSED'] } } }
```

**Chuyển trạng thái an toàn khi hai người cùng thao tác.** Cập nhật kèm trạng thái cũ, không có dòng nào bị ảnh hưởng thì trả 409.

```ts
const { count } = await tx.internshipPlan.updateMany({
  where: { id, status: 'SUBMITTED' },
  data: { status: 'APPROVED', approvedById: user.id },
});
if (count === 0) throw new ConflictException({ code: 'STATE_CHANGED' });
```

**Chỉ tiêu.** Khóa dòng `plan_host_schools` trước khi đếm, xem [mục 4.5](04-erd.md). Mọi thao tác làm tăng số sinh viên hoặc giảm chỉ tiêu đều đi qua cùng một hàm.

**Nhật ký và thông báo** được ghi trong cùng transaction với thao tác chính, nên không có thao tác nào thành công mà thiếu dấu vết.

**File.** `StorageService` có hai hàm lưu và đọc, bản đầu dùng thư mục trên máy chủ. Sau này đổi sang S3 chỉ cần viết lại service này. File được lưu trước, ghi CSDL sau. Nếu ghi CSDL thất bại thì xóa file vừa lưu.

## 7.3. Frontend Vue 3

### Giữ nguyên thiết kế của prototype

`index.html` và `app.js` là nguồn thiết kế chính thức. CSS được **chuyển nguyên văn** sang dự án Vue, giữ tên class, và không dùng thư viện giao diện nào, vì thư viện sẽ kéo giao diện lệch khỏi mẫu.

| Phần trong prototype | Chuyển thành |
|---|---|
| `:root{--green...}` | `styles/tokens.css` |
| `.app`, `.sidebar`, `main`, `.topbar` và 2 mốc responsive | `layouts/AppLayout.vue`, `AppSidebar.vue`, `AppTopbar.vue` |
| `roleSelect` | `RoleSwitcher.vue`, chỉ hiện khi có từ hai vai trò |
| Mảng `pages` và hàm `renderNav()` | `router/navigation.ts`, mỗi mục khai báo vai trò được thấy |
| `.welcome`, `.stat`, `.activity`, `.quick`, `.progress-row` | `WelcomeBanner`, `StatCard`, `ActivityFeed`, `QuickLinks`, `ProgressRow` |
| `.panel`, `.panel-head` | `BasePanel.vue` |
| `renderTable()`, `.toolbar`, `.table-wrap` | `DataTable.vue`, có thêm phân trang, trạng thái đang tải, rỗng, lỗi |
| `pill()` | `StatusPill.vue`, màu theo mã trạng thái thay vì dò chữ |
| `.modal`, `.form-grid`, `.field` | `BaseModal.vue`, `FormField.vue` |
| `toast()` | `composables/toast.ts`, dùng thư viện `vue3-toastify`, màu theo giao diện của hệ thống |
| `.notice` | `NoticeBox.vue`, dùng cho cảnh báo nghiệp vụ |

Hàm `pill()` hiện dò chuỗi nên cho màu không nhất quán: "Đang hoạt động" màu xanh nhưng "Đang kiến tập", "Đang tiếp nhận" màu xám. Bản Vue gán màu theo mã: xanh là tốt hoặc đã xong, cam là cần xử lý, xám là trung tính.

### Những chỗ cần bổ sung hoặc sửa so với prototype

| # | Vấn đề | Đề xuất |
|---|---|---|
| 1 | Ô nhập trong bảng và modal chưa có CSS, đang hiện kiểu mặc định của trình duyệt | Thêm viền `--line`, bo góc 10px, rộng 100%, cùng phong cách với nút |
| 2 | Chữ phụ `--muted` trên nền trắng có độ tương phản 3,66, dưới mức 4,5 của WCAG AA, lại dùng ở cỡ 10 đến 12px | Đổi `#7b8982` thành `#66746c` (4,91), chỉ đậm hơn một chút |
| 3 | Tên menu khác tiêu đề trang ở 6 mục | Dùng tiêu đề trang cho cả hai nơi |
| 4 | Chữ "minh họa", "dữ liệu mẫu", "prototype" | Bỏ ở bản thật |
| 5 | Ký tự Unicode làm biểu tượng, hai mục trùng ▦ và hai mục trùng ⚙ | Giữ ở bản đầu, có thể thay bằng SVG sau |

### Các màn hình cần thêm

Tất cả dùng lại thành phần đã có ở trên.

| Màn hình | Bố cục |
|---|---|
| Đăng nhập, đổi mật khẩu lần đầu | Thẻ `.panel` giữa trang, logo và màu xanh của sidebar |
| Chi tiết kế hoạch | Tiêu đề, trạng thái và nút thao tác, bên dưới là các tab: Thông tin, Cơ sở, Đánh giá, Hạng mục hồ sơ, Lịch sử |
| Chi tiết sinh viên trong đợt | Thẻ thông tin, các panel: Hoạt động, Minh chứng, Nhận xét, Kết quả |
| Nộp minh chứng | Modal chọn file, ghi chú, danh sách các lần nộp |
| Duyệt minh chứng | Panel thông tin lần nộp, nút tải file, hai nút Xác nhận và Yêu cầu bổ sung |
| Chấm phiếu | Bảng tiêu chí với ô điểm, tổng điểm tạm tính |

### Menu theo vai trò

"Xem" là chỉ đọc. Ô trống là không hiển thị.

| Trang | QL | LĐ | GV | CS | SV | QT |
|---|---|---|---|---|---|---|
| Tổng quan | Xem | Xem | Xem | Xem | Xem | Xem |
| Hồ sơ sinh viên | Sửa | Xem | Nhóm mình | Nhóm mình | Của mình | |
| Cơ sở tiếp nhận | Sửa | Xem | | | | |
| Đoàn, nhóm & phân công | Sửa | Xem | Nhóm mình | Nhóm mình | Nhóm mình | |
| Kế hoạch kiến tập | Sửa | Duyệt | Xem | Xem | Xem | |
| Lịch trình & nhiệm vụ | Sửa | Xem | Sửa | Điểm danh | Xem | |
| Theo dõi & minh chứng | Xem | Xem | Duyệt | Duyệt | Nộp | |
| Hướng dẫn & nhận xét | Xem | Xem | Viết | Viết | Xem | |
| Đánh giá & kết quả | Công bố thay, mở lại phiếu | Xem | Chấm, công bố | Chấm phần cơ sở | Xem | |
| Báo cáo & thống kê | Xem | Xem | | | | |
| Thông báo | Gửi, nhận | Nhận | Gửi, nhận | Nhận | Nhận | Nhận |
| Tài khoản & phân quyền | | | | | | Sửa |
| Cài đặt | Cá nhân | Cá nhân | Cá nhân | Cá nhân | Cá nhân | Cá nhân, danh mục |

Trên topbar có thêm ô chọn đợt kiến tập, vì hầu hết các trang làm việc trong một đợt. Ô này dùng kiểu của `.date-chip`.

### Quản lý trạng thái

| Loại | Công cụ |
|---|---|
| Dữ liệu từ server | TanStack Query: cache, tải lại sau khi ghi |
| Người dùng, vai trò đang dùng, đợt đang chọn | Pinia |
| Bộ lọc, phân trang | Query string trên URL, để tải lại trang và chia sẻ link không mất |
| Biểu mẫu | `reactive` trong component, lỗi lấy từ phản hồi của API |

Kiểu dữ liệu TypeScript của API được sinh từ OpenAPI bằng `openapi-typescript`. Backend đổi trường mà frontend chưa sửa thì lỗi ngay lúc build.

Router guard và menu chỉ để giao diện gọn. Quyền thật luôn do API quyết định.

## 7.4. Kiểm thử

Không dùng mock hay dữ liệu giả trong test, đúng quy tắc trong `CLAUDE.md`.

| Tầng | Cách làm |
|---|---|
| Quy tắc nghiệp vụ, API | Gọi HTTP thật vào ứng dụng NestJS, dùng PostgreSQL thật trong Docker |
| Phân quyền | Mỗi endpoint được thử với cả 6 vai trò, và với đối tượng ngoài phạm vi |
| Tranh chấp | Hai request song song: suất cuối của chỉ tiêu, hai người cùng duyệt |
| Công thức điểm | Test hàm thuần, gồm các ranh giới làm tròn và xếp loại |
| Giao diện | Playwright chạy trên hệ thống thật, theo hai sơ đồ hoạt động |
