<div align="center">

# 🎓 EduPractic

**Hệ thống quản lý kiến tập sư phạm**

Từ lập kế hoạch, phân nhóm, theo dõi tại trường đến chấm điểm và công bố kết quả.

[![CI](https://github.com/dungkpht123/-edupractic/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dungkpht123/-edupractic/actions/workflows/ci.yml)

![Vue](https://img.shields.io/badge/Vue-3.5-42b883?logo=vuedotjs&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-e0234e?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169e1?logo=postgresql&logoColor=white)

[**Mở ứng dụng**](https://edupractic.onrender.com) · [Công nghệ](#-công-nghệ) · [Chạy trên máy](#-chạy-trên-máy) · [Tài liệu](#-tài-liệu) · [Triển khai](#-triển-khai)

</div>

---

## ✨ Tính năng

| Nhóm | Chức năng |
|---|---|
| 📋 **Tổ chức** | Kế hoạch kiến tập, hồ sơ sinh viên, cơ sở tiếp nhận, đoàn, nhóm và phân công |
| 📅 **Triển khai** | Lịch trình và nhiệm vụ, điểm danh, nhật ký kiến tập, nộp và duyệt minh chứng |
| 🏅 **Đánh giá** | Hướng dẫn và nhận xét, bảng điểm của nhóm, chấm theo tiêu chí và trọng số, giảng viên công bố hoặc tạm giữ kết quả |
| 📊 **Báo cáo** | Thống kê theo đợt, so sánh toàn trường, xuất Excel và PDF |
| 💬 **Trao đổi** | Nhắn tin theo nhóm, thông báo, tài liệu và biểu mẫu |
| ⚙️ **Hệ thống** | Tài khoản và phân quyền, nhật ký thao tác, đánh giá và góp ý về hệ thống |

Giao diện có tiếng Việt và tiếng Anh, chế độ sáng và tối, dùng được trên máy tính và điện thoại.

## 🔄 Quy trình

```mermaid
flowchart LR
    A[Lập kế hoạch] --> B[Lãnh đạo duyệt]
    B --> C[Phân nhóm]
    C --> D[Công bố]
    D --> E[Kiến tập tại trường]
    E --> F[Chấm điểm]
    F --> G[Giảng viên công bố kết quả]
    G --> H[Đóng kế hoạch]
```

## 👥 Vai trò

| Vai trò | Công việc chính |
|---|---|
| **Cán bộ quản lý** | Lập kế hoạch, quản lý hồ sơ, phân nhóm, theo dõi chấm điểm, mở lại phiếu |
| **Lãnh đạo** | Duyệt kế hoạch, gửi chỉ đạo, xem báo cáo |
| **Giảng viên** | Hướng dẫn nhóm, duyệt minh chứng, chấm điểm, công bố kết quả |
| **Giáo viên cơ sở** | Hướng dẫn tại trường tiếp nhận, xác nhận nhật ký, chấm điểm của cơ sở |
| **Sinh viên** | Xem lịch, viết nhật ký, nộp minh chứng, xem kết quả |
| **Quản trị viên** | Quản lý tài khoản, danh mục dùng chung và nhật ký thao tác |
| **Quản trị cấp cao** | Dùng mọi chức năng và chỉnh quyền của từng vai trò |

## 🛠 Công nghệ

| Phần | Đang dùng | Vai trò |
|---|---|---|
| 🖥 **Giao diện** | Vue 3.5, Vite 8, Tailwind CSS 4 | Xây dựng và đóng gói giao diện |
| | Vue Router, Pinia, TanStack Query | Điều hướng, trạng thái và dữ liệu từ API |
| ⚙️ **API** | NestJS 12, Node.js 24, TypeScript 5.9 | Xử lý nghiệp vụ và phân quyền |
| | Swagger | Tài liệu API khi phát triển |
| 🗄 **Dữ liệu** | PostgreSQL 18, Prisma 7 | Lưu trữ, truy vấn và migration |
| 🔐 **Bảo mật** | JWT, Argon2, Helmet, Throttler | Đăng nhập, băm mật khẩu, bảo vệ HTTP và giới hạn truy cập |
| 📄 **Xuất file** | ExcelJS, PDFKit | Báo cáo Excel và PDF |
| 🧪 **Kiểm thử** | Node test runner, Playwright | Test API trên PostgreSQL thật và test giao diện trên trình duyệt |
| 📦 **Công cụ** | pnpm 11, Docker, GitHub Actions | Quản lý monorepo, PostgreSQL cục bộ và CI |

### Dịch vụ đang chạy

| Dịch vụ | Dùng để |
|---|---|
| [Render](https://render.com) | Chạy giao diện và API trong một Web Service |
| [Neon](https://neon.com) | Cơ sở dữ liệu PostgreSQL |
| [GitHub Actions](https://github.com/dungkpht123/-edupractic/actions) | Tự động build và chạy test mỗi khi đẩy mã lên `main` |
| [cron-job.org](https://cron-job.org) | Gọi `/login` mỗi 10 phút để Web Service không ngủ |

```mermaid
flowchart LR
    U[Trình duyệt] -->|HTTPS| R
    C[cron-job.org] -->|10 phút một lần| R
    subgraph R[Render Web Service]
        V[Giao diện Vue]
        N[API NestJS]
    end
    N -->|Prisma, TLS| D[(PostgreSQL trên Neon)]
    N --> F[File minh chứng]
```

## 🚀 Chạy trên máy

**Cần có:** Node.js 24, [pnpm](https://pnpm.io) 11 và Docker.

**1. Tải mã nguồn và cài thư viện**

```sh
git clone https://github.com/dungkpht123/-edupractic.git edupractic
cd edupractic
pnpm install
```

**2. Tạo file cấu hình**

```sh
cp apps/api/.env.example apps/api/.env
```

Mở `apps/api/.env`, đặt `JWT_SECRET` dài ít nhất 32 ký tự. Có thể tạo bằng lệnh:

```sh
node -e "console.log(crypto.randomBytes(32).toString('hex'))"
```

**3. Khởi động**

```sh
pnpm dev
```

Lệnh này bật PostgreSQL, cập nhật cấu trúc dữ liệu, rồi chạy API và giao diện.

| Địa chỉ | Nội dung |
|---|---|
| <http://localhost:5173> | Giao diện |
| <http://localhost:3100/api/v1> | API |
| <http://localhost:3100/api/docs> | Tài liệu API (Swagger) |

Đăng nhập lần đầu bằng `ADMIN_USERNAME` và `ADMIN_PASSWORD` trong `apps/api/.env`.

<details>
<summary><b>Nạp dữ liệu mẫu để dùng thử</b></summary>

<br>

```sh
pnpm db:import-vinh
pnpm db:demo
```

Tài khoản mẫu và mật khẩu được lưu trong `apps/api/demo-accounts.local`, Git bỏ qua file này. Xem [hướng dẫn dùng thử](docs/12-du-lieu-demo.md).

</details>

## 🧰 Các lệnh

| Lệnh | Tác dụng |
|---|---|
| `pnpm dev` | Chạy toàn bộ hệ thống để phát triển |
| `pnpm build` | Build API và giao diện |
| `pnpm test` | Build API và chạy test trên PostgreSQL thật |
| `pnpm --filter @edupractic/web test:e2e` | Chạy test giao diện bằng Playwright, cần bật PostgreSQL và build API trước |
| `pnpm db:up` | Bật PostgreSQL bằng Docker |
| `pnpm db:migrate` | Cập nhật cấu trúc dữ liệu và tạo quản trị viên đầu tiên |
| `pnpm db:check` | Kiểm tra kết nối cơ sở dữ liệu, chỉ đọc |
| `pnpm db:import-vinh` | Nhập danh mục ngành và trường tiếp nhận |
| `pnpm db:demo` | Nạp dữ liệu mẫu, chỉ dùng trên máy phát triển |
| `pnpm --filter @edupractic/api db:demo-more` 

> [!WARNING]
> `pnpm test` tạo và xóa các database `edupractic_test_*` trên máy chủ ghi trong `apps/api/.env`. Trước khi chạy, kiểm tra cả `DATABASE_URL` và `MIGRATE_DATABASE_URL` đều trỏ về `127.0.0.1`.

## 🗂 Cấu trúc

```text
edupractic/
├── .github/          # CI trên GitHub Actions
├── apps/
│   ├── api/          # NestJS, Prisma, test
│   └── web/          # Vue, Vite, Tailwind CSS
├── packages/
│   └── contract/     # Kiểu dữ liệu dùng chung giữa API và giao diện
├── docker/           # Khởi tạo PostgreSQL
└── docs/             # Phân tích, thiết kế và hướng dẫn
```

## 📚 Tài liệu

| Chủ đề | Tài liệu |
|---|---|
| **Nghiệp vụ** | [Phân tích và vai trò](docs/01-phan-tich-nghiep-vu.md) · [Use case](docs/02-use-case.md) · [Quy trình](docs/03-activity-diagram.md) |
| **Dữ liệu** | [ERD](docs/04-erd.md) · [Prisma schema](docs/05-prisma-schema.md) |
| **Kỹ thuật** | [API](docs/06-api-endpoints.md) · [Kiến trúc](docs/07-kien-truc.md) · [Cấu trúc thư mục](docs/08-cau-truc-thu-muc.md) |
| **Bảo mật** | [Bảo mật và phân quyền](docs/09-bao-mat-phan-quyen.md) |

Xem toàn bộ tại [docs/README.md](docs/README.md).

## ☁️ Triển khai

Render phục vụ cả giao diện lẫn API, dữ liệu nằm trên Neon. Cấu hình chính của Web Service:

| Mục | Giá trị |
|---|---|
| **Build Command** | `pnpm install --frozen-lockfile --prod=false && pnpm build` |
| **Start Command** | `pnpm db:migrate && cd apps/api && node dist/main.js` |
| **Health Check Path** | `/login` |
| `DATABASE_URL` | Chuỗi kết nối Neon qua pooler, dùng cho ứng dụng |
| `MIGRATE_DATABASE_URL` | Chuỗi kết nối Neon trực tiếp, dùng cho migration |

Các biến môi trường còn lại có trong [hướng dẫn triển khai Render](docs/Render-EduPractic.md).

> [!NOTE]
> Trên gói Render Free, file minh chứng đã tải lên sẽ mất khi dịch vụ khởi động lại hoặc triển khai lại. Muốn giữ lâu dài cần gắn ổ đĩa riêng.

Không đưa `.env`, mật khẩu hoặc chuỗi kết nối vào Git.
