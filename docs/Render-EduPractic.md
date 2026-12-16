# Chạy EduPractic trên Render

Môi trường **Production** dùng một Web Service chạy cả Vue và NestJS, cùng một Render Postgres. Trên Render, `apps/api/src/main.ts` phục vụ giao diện ở `/`, các đường dẫn Vue như `/login` và API ở `/api/v1`. Đưa các thay đổi đã kiểm tra lên nhánh `main` trước khi triển khai. Chỉ chọn repository có `package.json`, `pnpm-lock.yaml`, `apps/` và `packages/` ở thư mục gốc.

## 1. Tạo PostgreSQL

Trong **edupractic → Production → Create new service**, chọn **Postgres**. Đặt Name là `edupractic-db`, Database là `edupractic`, chọn vùng Singapore và để Render tự tạo tài khoản. Dùng gói có lưu trữ và sao lưu phù hợp khi vận hành. Trong **Info** của database, sao chép **Internal Database URL**. Chỉ dùng URL nội bộ khi hai dịch vụ chung tài khoản và vùng. [Hướng dẫn Render Postgres](https://render.com/docs/postgresql-creating-connecting)

## 2. Tạo Web Service

Chọn **Create new service → Web Service → Git Provider**, kết nối repository và chọn cùng môi trường Production. [Hướng dẫn Web Service](https://render.com/docs/web-services)

| Trường | Giá trị |
|---|---|
| Name | `edupractic-web` hoặc tên còn trống |
| Language | Node |
| Branch | `main` |
| Region | Singapore, cùng vùng với database |
| Root Directory | Để trống |
| Build Command | `pnpm install --frozen-lockfile --prod=false && pnpm build` |
| Pre-Deploy Command | `pnpm db:migrate` |
| Start Command | `cd apps/api && node dist/main.js` |
| Health Check Path | `/login` |
| Persistent Disk → Mount Path | `/var/data` |

## 3. Environment Variables của Web Service

| Key | Value |
|---|---|
| NODE_ENV | `production` |
| NODE_VERSION | `24` |
| DATABASE_URL | Internal Database URL cho NestJS, seed và nhập danh mục |
| MIGRATE_DATABASE_URL | Internal Database URL cho Prisma CLI, có quyền tạo bảng, chỉ mục và extension |
| JWT_SECRET | Tạo chuỗi ngẫu nhiên riêng, tối thiểu 32 ký tự |
| ADMIN_USERNAME | `admin` hoặc tên đăng nhập quản trị bạn chọn |
| ADMIN_PASSWORD | Tạo mật khẩu tạm ngẫu nhiên, lưu vào trình quản lý mật khẩu |
| STORAGE_DIR | `/var/data/edupractic` |

Với database trống để thử, có thể dán cùng Internal Database URL vào hai biến kết nối. Khi dùng dữ liệu nhà trường, tách tài khoản chạy ứng dụng khỏi tài khoản chủ bảng như trong `docker/init.sql`. Cấp quyền sử dụng schema và sequence, đọc và ghi dữ liệu cho tài khoản ứng dụng, bao gồm các bảng tạo trong tương lai. Không chạy nguyên tệp khởi tạo Docker trên Render. Không đưa mật khẩu và chuỗi kết nối vào Git hoặc biến `VITE_*`.

Render tự đặt `PORT` và `RENDER`. Ứng dụng sử dụng cổng do Render cấp, còn dịch vụ cục bộ giữ nguyên cách chạy cũ. [Biến mặc định](https://render.com/docs/environment-variables) · [Phiên bản Node](https://render.com/docs/node-version)

## 4. Kiểm tra PostgreSQL đã nhập dữ liệu

Trên **Web Service → Environment**, mỗi biến kết nối phải chứa một URL PostgreSQL đầy đủ, trên một dòng. Hai URL cùng trỏ đến một database và schema. Tài khoản có thể khác nhau. Với bản demo dùng một tài khoản, đặt cả hai biến bằng cùng **Internal Database URL** nếu dịch vụ và Postgres cùng vùng và tài khoản Render. Nếu đã chia sẻ mật khẩu, [thay thông tin đăng nhập](https://render.com/docs/postgresql-credentials) rồi cập nhật cả hai biến và công cụ quản trị.

Render dùng biến môi trường của dịch vụ. Tệp `.env` trên máy chỉ phục vụ chạy cục bộ. Khi chạy Prisma trên máy, dùng **External Database URL**. Ứng dụng yêu cầu TLS cho cả hai địa chỉ Render. Với địa chỉ ngoài, driver kiểm tra chứng chỉ và tên máy chủ. Địa chỉ nội bộ dùng chứng chỉ tự ký theo [hướng dẫn Render](https://render.com/docs/postgresql-creating-connecting). Tránh đặt thêm `ssl=false`, `sslmode=disable` hoặc tắt kiểm tra chứng chỉ toàn bộ Node.js.

Sau khi build, chạy tại thư mục gốc để kiểm tra kết nối mà không chạy seed hoặc áp dụng migration.

```sh
pnpm --filter @edupractic/api exec prisma migrate status
pnpm db:check
```

- `migrate status` kiểm tra lịch sử migration qua `MIGRATE_DATABASE_URL`. Thông báo không còn migration chưa áp dụng chỉ xác nhận bước này.
- `db:check` mở giao dịch chỉ đọc cho từng URL qua PrismaPg. Trên Render, kiểm tra cả hai đều báo `TLS=true` và đọc được `user_roles`, `role_permissions`. Lệnh không hiển thị tài khoản, mật khẩu hoặc URL.
- `P1010` với `SQLSTATE 28000` cho biết PostgreSQL từ chối kết nối. Kiểm tra loại địa chỉ, TLS, vùng và quy tắc truy cập. [Prisma 7 và TLS](https://www.prisma.io/postgres/ssl-connection-error)
- `42501` là lỗi thiếu quyền. Kiểm tra quyền trên database, schema và bảng bằng đúng tài khoản ứng dụng. Khi kiểm tra, không chạy `migrate reset`, `db push`, `db:demo` hoặc import lại bản sao lưu.

## 5. Kiểm tra sau khi deploy

1. Chọn **Deploy Web Service**. Đợi trạng thái **Live** rồi mở liên kết dịch vụ kèm `/login`.
2. Đăng nhập bằng tài khoản khởi tạo, đổi mật khẩu khi được yêu cầu. Khi dùng database mới, có thể bỏ mật khẩu tạm khỏi cấu hình sau khi khởi tạo thành công.
3. Nếu cần danh mục ngành và trường, chạy `pnpm db:import-vinh` tại thư mục gốc trong Shell của dịch vụ. Dữ liệu demo cục bộ và file minh chứng trên máy không tự chuyển lên Render.
4. Kiểm tra tải lại đường dẫn `/accounts`, tải lên một tệp thử và thử tải xuống lại sau lần deploy tiếp theo. Sao lưu riêng tệp và dữ liệu Postgres.

**Nếu chỉ thử gói Free**, để trống Pre-Deploy Command và dùng Start Command `pnpm db:migrate && cd apps/api && node dist/main.js`. Đặt `STORAGE_DIR=./storage` khi chưa gắn disk. Lệnh migration lúc khởi động cũng chạy bước khởi tạo quản trị. Với gói này, tệp cục bộ có thể mất khi dịch vụ dừng hoặc triển khai lại và Postgres miễn phí hết hạn sau 30 ngày. [Lệnh triển khai](https://render.com/docs/deploys) · [Ổ đĩa lưu trữ](https://render.com/docs/disks) · [Giới hạn gói Free](https://render.com/docs/free)
