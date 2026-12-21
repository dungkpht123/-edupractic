# EduPractic · Sửa lại luồng thêm sinh viên

**Ngày rà soát 21/12/2026** · Áp dụng cho dự án `D:\IT\education` · NestJS, Prisma, PostgreSQL, Vue 3, TypeScript.

Tài liệu này là căn cứ để Cursor sửa luồng thêm sinh viên. Đọc hết trước khi sửa. Giữ những phần đã đúng. Không mở rộng sang nhập Excel, gửi email hay sinh viên tự đăng ký.

## Lệnh có thể dán vào Cursor Agent

```text
Đọc @docs/Yeu-cau-Cursor-them-sinh-vien.md và sửa luồng thêm sinh viên trên bản code mới nhất. Làm đúng ba bước: tạo hồ sơ, kích hoạt tài khoản, rồi mới thêm vào đợt. Hoàn tác phần đang sửa dở trên form Thêm tài khoản. Không tạo sinh viên bằng POST /users. Không cho ADMIN thuần tạo hồ sơ sinh viên. Giữ POST /students tạo user PENDING kèm hồ sơ, tên đăng nhập là mã sinh viên viết thường. Đồng bộ giao diện, API, test và bản dịch. Chạy các ca S01–S10. Báo file đã đổi, lệnh đã chạy, kết quả thực tế. Không tự ký nghiệm thu thay nhà trường.
```

## 1. Việc đang sai

Người dùng đang mở **Tài khoản & phân quyền → Thêm tài khoản** để tạo sinh viên. Form đó chỉ hiện vai trò cấp cao: cán bộ quản lý, lãnh đạo, quản trị viên, quản trị cấp cao. Không có Sinh viên, Giảng viên hay Giáo viên cơ sở. Vì vậy chỉ tạo được tài khoản điều hành.

Đó là hành vi đúng của form tài khoản, nhưng luồng thêm sinh viên trên sản phẩm đang bị hiểu sai và đang bị vá sai.

### 1.1. Ba việc khác nhau, đang bị gộp

| Việc người dùng muốn | Đúng ra làm ở đâu | API |
|---|---|---|
| Tạo sinh viên mới trong hệ thống | Hồ sơ sinh viên → tab **Tất cả hồ sơ** → **Thêm hồ sơ** | `POST /students` |
| Cho sinh viên đăng nhập | Tài khoản & phân quyền → **Kích hoạt** | `POST /users/:id/activate` |
| Đưa sinh viên đã có hồ sơ vào một đợt | Hồ sơ sinh viên → tab **Trong đợt** → **Thêm vào đợt** | `POST /plans/:id/enrollments` |

**Thêm vào đợt** không tạo sinh viên mới. Cửa sổ đó chỉ chọn hồ sơ đã có mà chưa thuộc đợt đang chọn.

### 1.2. Bản vá đang dở trên form Thêm tài khoản

Working tree hiện có sửa chưa commit ở:

- `apps/web/src/features/accounts/UserForm.vue`
- `apps/web/src/lib/en.ts`

Bản vá này thêm vai trò Sinh viên vào form tạo tài khoản, lấy tên đăng nhập làm mã sinh viên, rồi gọi `POST /students`. Cách này sai vì:

1. Trộn UC02 (tài khoản điều hành) với UC05 (hồ sơ sinh viên).
2. Giảng viên và giáo viên cơ sở vẫn phải tạo từ trang hồ sơ, nên ba loại người không còn cùng một quy tắc.
3. `POST /users` đang từ chối vai trò `STUDENT`, `LECTURER`, `MENTOR` với thông báo hồ sơ phải được tạo trước. Bản vá đi vòng qua quy tắc đó trên giao diện, không sửa hợp đồng API.
4. Ô **Tên đăng nhập** bị dùng như mã sinh viên. `StudentDto` nhận tối đa 20 ký tự và chuyển thành chữ hoa. `Username` của tài khoản điều hành nhận 3–50 ký tự, chữ thường, số, `.`, `_`, `-`. Hai quy tắc khác nhau.
5. `canCreateStudent` chỉ mở cho `MANAGER` và `SUPER_ADMIN`. Người đang đăng nhập vai trò `ADMIN` vẫn không thấy Sinh viên, đúng với ảnh lỗi đã gửi.
6. Form không có ô **Mã sinh viên** riêng, trong khi `StudentForm.vue` đã có đủ trường hồ sơ.

**Việc bắt buộc:** hoàn tác hai file trên về bản đã commit, trừ khi một thay đổi khác trên cùng file đã được yêu cầu riêng. Không tiếp tục hoàn thiện bản vá này.

### 1.3. Vì sao quản trị viên không thêm được sinh viên

Ma trận [mục 9.2](09-bao-mat-phan-quyen.md):

| Vai trò đang dùng | Tạo hồ sơ sinh viên | Kích hoạt tài khoản | Thêm vào đợt |
|---|:---:|:---:|:---:|
| `MANAGER` | Có | Có | Có |
| `SUPER_ADMIN` | Có, vì vai trò này bỏ qua ma trận | Có | Có |
| `ADMIN` | Không | Có | Không |
| `LEADER` | Không, chỉ xem | Không | Không |
| `LECTURER`, `MENTOR`, `STUDENT` | Không | Không | Không |

`POST /students` đang `@Access('MANAGER')`. Test đã yêu cầu `ADMIN` gọi route này bị 403, `SUPER_ADMIN` gọi được.

Tài khoản `admin` thường có cả `ADMIN` và `SUPER_ADMIN`. Quyền lấy theo **vai trò đang chọn**, không cộng dồn. Muốn tạo hồ sơ bằng tài khoản đó thì phải chuyển sang **Quản trị cấp cao**. Đang ở **Quản trị viên** thì chỉ kích hoạt, khóa, đặt lại mật khẩu.

Không cấp `students.manage` cho `ADMIN` để “cho tiện”. Quản trị viên cấp quyền và kích hoạt tài khoản, không nhập hồ sơ nghiệp vụ.

## 2. Luồng đúng cần giữ

Căn cứ: [ERD mục 4.4](04-erd.md), [UC05 và UC11](02-use-case.md), [API mục 6.3–6.4](06-api-endpoints.md), `PeopleService.createStudent`.

```text
Cán bộ quản lý hoặc quản trị cấp cao
  → Hồ sơ sinh viên
  → tab Tất cả hồ sơ
  → Thêm hồ sơ
  → nhập mã SV, họ tên, lớp, ngày sinh, giới tính, email, điện thoại
  → POST /students
  → hệ thống tạo user PENDING, username = mã SV viết thường, vai trò STUDENT, kèm student_profiles
  → hồ sơ hiện trong danh sách, trạng thái tài khoản Chưa kích hoạt

Quản trị viên hoặc cán bộ quản lý
  → Tài khoản & phân quyền
  → tìm mã SV hoặc họ tên
  → Kích hoạt
  → nhận mật khẩu tạm, hiện một lần
  → sinh viên đăng nhập bằng mã SV viết thường, đổi mật khẩu

Cán bộ quản lý, khi đã có đợt ở Dự thảo / Đã duyệt / Đã công bố
  → Hồ sơ sinh viên
  → tab Trong đợt
  → Thêm vào đợt
  → chọn hồ sơ chưa thuộc đợt
  → POST /plans/:id/enrollments
  → ghi danh ở trạng thái Chờ xác nhận
```

Quy tắc kèm theo:

- Một hồ sơ dùng cho mọi đợt. Không tạo hồ sơ mới khi chỉ muốn đưa sinh viên vào đợt khác.
- Tên đăng nhập của sinh viên do server đặt từ mã sinh viên. Người nhập không tự chọn username khác.
- Tài khoản mới chưa đăng nhập được cho đến khi kích hoạt.
- `POST /users` chỉ tạo `MANAGER`, `LEADER`, `ADMIN`, `SUPER_ADMIN`.
- Sửa hồ sơ dùng `PATCH /students/:id` trên tab Tất cả hồ sơ, không sửa mã hay lớp từ form tài khoản.
- Form **Thêm tài khoản** giữ nguyên: không có checkbox Sinh viên, Giảng viên, Giáo viên cơ sở. Dòng chú thích giữ ý: ba loại này được tạo cùng hồ sơ, do cán bộ quản lý nhập.

## 3. Việc Cursor cần làm

Đường dẫn API tính từ `apps/api/src/`. Đường dẫn web tính từ `apps/web/src/`. Route HTTP có tiền tố `/api/v1`. Đọc file hiện hành trước khi sửa.

### 3.1. Hoàn tác bản vá sai

- [ ] Đưa `features/accounts/UserForm.vue` về cách tạo tài khoản điều hành như bản đã commit: `POST /users`, không gọi `POST /students`, không tải `/classes`, không hiện lớp, ngày sinh, giới tính.
- [ ] Đưa các chuỗi mới trong `lib/en.ts` về trạng thái không còn dùng, hoặc xóa nếu không còn chỗ nào tham chiếu. Giữ bản dịch `'Tài khoản của giảng viên, giáo viên cơ sở và sinh viên được tạo cùng hồ sơ, do cán bộ quản lý nhập.'`
- [ ] Không thêm vai trò `STUDENT` vào `choices` của form tạo tài khoản.

### 3.2. Làm rõ chỗ tạo hồ sơ

- [ ] Giữ nút **Thêm hồ sơ** trên `features/students/ProfilesTab.vue` cho `MANAGER` và `SUPER_ADMIN`.
- [ ] Giữ `features/students/StudentForm.vue` là form tạo và sửa hồ sơ. Trường bắt buộc: mã sinh viên, họ tên, lớp. Trường không bắt buộc: ngày sinh, giới tính, email, điện thoại. Chỉ hiện lớp đang dùng, trừ lớp hiện tại khi sửa.
- [ ] `StudentsPage.vue`: `MANAGER`, `LEADER`, `SUPER_ADMIN` thấy hai tab **Trong đợt** và **Tất cả hồ sơ**. `ADMIN` thuần không vào trang này.
- [ ] Trên tab Tất cả hồ sơ, giữ câu hướng dẫn hiện có: một hồ sơ dùng cho mọi đợt, kích hoạt tài khoản ở mục Tài khoản & phân quyền. Nếu câu này chưa đủ để người đang ở trang Tài khoản biết phải sang Hồ sơ sinh viên, thêm một câu ngắn trên form Thêm tài khoản hoặc trên trang Tài khoản, có liên kết tới `/students` khi vai trò đang dùng mở được trang đó. Không nhúng form hồ sơ vào form tài khoản.
- [ ] Sau khi lưu hồ sơ, danh sách sinh viên và danh sách tài khoản phải thấy người mới ở trạng thái `PENDING`. Thông báo thành công nói rõ bước tiếp theo là kích hoạt tài khoản.

### 3.3. Giữ hợp đồng API

- [ ] Giữ `POST /students` tạo user + hồ sơ trong một transaction. Username = `studentCode.toLowerCase()`. Vai trò = `STUDENT`. Status mặc định `PENDING`.
- [ ] Giữ `POST /users` từ chối `STUDENT`, `LECTURER`, `MENTOR`.
- [ ] Giữ `ADMIN` gọi `POST /students` bị 403. Giữ `SUPER_ADMIN` gọi được.
- [ ] Không đổi `createStudent` để nhận `username` riêng.
- [ ] Trùng mã sinh viên hoặc username đã có: 409, không tạo nửa hồ sơ.
- [ ] Lớp không tồn tại: 404. Ngày sinh ở tương lai: 422.

### 3.4. Tách với bước ghi danh

- [ ] Nút **Thêm vào đợt** trên `EnrollmentsTab.vue` chỉ mở `AddEnrollments.vue`.
- [ ] `AddEnrollments.vue` chỉ liệt kê sinh viên `notInPlan`. Không có nút tạo hồ sơ mới trong cửa sổ này, trừ khi sau này có yêu cầu riêng.
- [ ] Nếu danh sách chọn trống, câu hiện có vẫn đúng: mọi sinh viên có hồ sơ đều đã ở trong đợt. Khi chưa có hồ sơ nào, người quản lý phải sang tab Tất cả hồ sơ để tạo trước.
- [ ] Chỉ ghi danh khi đợt đang `DRAFT`, `APPROVED` hoặc `PUBLISHED`.

### 3.5. Quyền trên giao diện

- [ ] Nút tạo, sửa hồ sơ và ghi danh theo `session.acts('MANAGER', 'SUPER_ADMIN')` hoặc `session.canOpen` tương đương. Không dùng `session.user.roles` để cộng quyền.
- [ ] Đổi vai trò từ `SUPER_ADMIN` sang `ADMIN` thì nút Thêm hồ sơ biến mất, gọi lại `POST /students` bị 403.
- [ ] `MANAGER` tạo được hồ sơ và kích hoạt được tài khoản sinh viên. `MANAGER` không thao tác tài khoản `ADMIN` hay `SUPER_ADMIN`.

## 4. File cần xem trước

| Việc | File |
|---|---|
| Form tài khoản đang bị vá | `apps/web/src/features/accounts/UserForm.vue`, `UsersTab.vue` |
| Tạo và sửa hồ sơ | `apps/web/src/features/students/StudentForm.vue`, `ProfilesTab.vue`, `StudentsPage.vue` |
| Ghi danh vào đợt | `apps/web/src/features/students/AddEnrollments.vue`, `EnrollmentsTab.vue` |
| API hồ sơ | `apps/api/src/modules/people/people.controller.ts`, `people.service.ts`, `people.dto.ts` |
| API tài khoản | `apps/api/src/modules/users/users.service.ts`, `accounts.ts` |
| Quyền | `apps/api/src/modules/auth/permissions.ts`, `access.ts`, `apps/web/src/stores/session.ts` |
| Test | `apps/api/test/access.test.ts`, `apps/api/test/placement.test.ts` |
| Tài liệu | `docs/04-erd.md`, `docs/06-api-endpoints.md`, `docs/09-bao-mat-phan-quyen.md` |

Không sửa `dist`, `node_modules` hay mã Prisma sinh tự động. Không reset CSDL của trường. Test API tạo và xóa database `edupractic_test_*`; đọc `apps/api/test/server.ts` trước khi chạy.

## 5. Ca thử bắt buộc

Dùng PostgreSQL thử và tài khoản đúng vai trò. Không dùng dữ liệu giả trong test.

| Ca | Thao tác | Kết quả cần có |
|---|---|---|
| S01 | `MANAGER` mở Hồ sơ sinh viên → Tất cả hồ sơ → Thêm hồ sơ, nhập mã mới, họ tên, lớp hợp lệ | Có hồ sơ mới. Có user `PENDING`, username là mã SV viết thường, vai trò `STUDENT`. Chưa đăng nhập được. |
| S02 | Cùng mã SV gửi `POST /students` lần hai | 409. Không thêm user hay hồ sơ thứ hai. |
| S03 | `ADMIN` mở Tài khoản → Thêm tài khoản | Không có vai trò Sinh viên. `POST /users` với `roles: ['STUDENT']` bị từ chối. `POST /students` bị 403. |
| S04 | `ADMIN` tìm tài khoản vừa tạo ở S01, bấm Kích hoạt | Có mật khẩu tạm hiện một lần. Sinh viên đăng nhập được bằng mã SV viết thường. |
| S05 | `SUPER_ADMIN` tạo hồ sơ bằng `POST /students` | Thành công, giống S01. |
| S06 | Cùng người, đổi từ `SUPER_ADMIN` sang `ADMIN` | Mất nút Thêm hồ sơ. `POST /students` 403. Vẫn kích hoạt được tài khoản. |
| S07 | `LEADER` mở Hồ sơ sinh viên | Xem được danh sách. Không có Thêm hồ sơ, không có Thêm vào đợt. `POST /students` 403. |
| S08 | `MANAGER` mở tab Trong đợt → Thêm vào đợt, chọn sinh viên vừa tạo | Ghi danh `PENDING`. Hồ sơ không bị tạo thêm. Chọn lại người đã trong đợt thì không còn trong danh sách. |
| S09 | Sinh viên chưa có hồ sơ | Không xuất hiện ở Thêm vào đợt. Muốn vào đợt phải tạo hồ sơ trước. |
| S10 | Form Thêm tài khoản sau khi sửa | Tạo được `MANAGER` hoặc `LEADER` như cũ. Không gọi `/students`. Giảng viên và giáo viên cơ sở vẫn tạo từ trang hồ sơ của họ. |

Chạy tối thiểu:

```powershell
pnpm --filter @edupractic/api exec tsc --noEmit
pnpm --filter @edupractic/api test
pnpm --filter @edupractic/web build
```

Sau đó mở trình duyệt với API thật, đi hết S01 → S04 → S08 bằng `MANAGER`, rồi lặp S03 và S06 bằng tài khoản có `ADMIN` và `SUPER_ADMIN`.

## 6. Báo cáo khi xong

Báo bằng bảng:

| Hạng mục | Hiện trạng trước sửa | File đã đổi | Ca thử và kết quả | Phần còn lại |
|---|---|---|---|---|
| Hoàn tác form Thêm tài khoản | … | … | S03, S10 | … |
| Tạo hồ sơ sinh viên | … | … | S01, S02, S05 | … |
| Kích hoạt tài khoản | … | … | S04 | … |
| Ghi danh vào đợt | … | … | S08, S09 | … |
| Đổi vai trò và quyền | … | … | S06, S07 | … |

Chỉ ghi đạt khi đã chạy ca thử. Nếu một bước chưa chạy, nêu lý do.

## 7. Việc không làm trong lần này

- Không cho sinh viên tự đăng ký.
- Không nhập danh sách sinh viên từ Excel.
- Không gộp tạo hồ sơ, kích hoạt và ghi danh thành một nút.
- Không cho `ADMIN` tạo hồ sơ sinh viên.
- Không đổi tên đăng nhập sinh viên sang email hay mã tài khoản `TKxxx`.
- Không sửa ma trận quyền trong CSDL để mở `students.manage` cho vai trò khác, trừ khi chủ dự án yêu cầu riêng.
