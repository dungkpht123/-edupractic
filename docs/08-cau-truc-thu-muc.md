# 8. Cấu trúc thư mục dự án

Dùng một repository với pnpm workspaces (máy bạn đã có pnpm). Không dùng Turborepo hay Nx vì chỉ có hai ứng dụng.

```
education/
├── docs/                         tài liệu PHASE 1
├── prototype/                    index.html và app.js gốc, giữ để đối chiếu giao diện
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/       migration đầu tiên gồm cả constraints.sql
│   │   │   └── seed.ts           chỉ tạo quản trị viên đầu tiên
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── config/           đọc và kiểm tra biến môi trường
│   │   │   ├── common/           guard, decorator, filter lỗi, phân trang
│   │   │   ├── access/           AccessScopeService
│   │   │   ├── prisma/
│   │   │   ├── audit/
│   │   │   ├── storage/
│   │   │   └── modules/
│   │   │       ├── auth/
│   │   │       ├── users/
│   │   │       ├── catalogs/
│   │   │       ├── people/
│   │   │       ├── host-schools/
│   │   │       ├── plans/
│   │   │       ├── assignments/
│   │   │       ├── activities/
│   │   │       ├── submissions/
│   │   │       ├── feedbacks/
│   │   │       ├── evaluations/
│   │   │       ├── notifications/
│   │   │       └── reports/
│   │   ├── test/                 test API trên PostgreSQL thật
│   │   └── prisma.config.ts
│   └── web/
│       ├── src/
│       │   ├── main.ts
│       │   ├── App.vue
│       │   ├── router/           route, navigation.ts
│       │   ├── stores/           session, plan đang chọn
│       │   ├── api/              client, kiểu sinh từ OpenAPI
│       │   ├── styles/           tokens, base, layout, components
│       │   ├── layouts/          AppLayout, AuthLayout
│       │   ├── components/       thành phần dùng chung từ prototype
│       │   └── features/         mỗi trang một thư mục
│       │       ├── dashboard/
│       │       ├── students/
│       │       ├── plans/
│       │       └── ...
│       └── vite.config.ts
├── e2e/                          Playwright
├── docker-compose.yml            PostgreSQL cho phát triển và test
├── .env.example
├── package.json
└── pnpm-workspace.yaml
```

## Bên trong một module backend

```
plans/
├── plans.module.ts
├── plans.controller.ts
├── plans.service.ts
├── plan-transitions.service.ts   trình, duyệt, trả lại, công bố, kết thúc, hủy
└── dto/
```

## Bên trong một thư mục tính năng frontend

```
plans/
├── PlanListPage.vue
├── PlanDetailPage.vue
├── components/                   chỉ dùng trong tính năng này
└── queries.ts                    các lời gọi API qua TanStack Query
```

Component chỉ chuyển sang `components/` chung khi có tính năng thứ hai cần đến.

## Lưu ý về Git

Thư mục `education` hiện nằm trong repository có gốc là **toàn bộ ổ `D:\`**, nhánh `check-chat`, cùng nhiều dự án khác. Nếu commit tại đây, lịch sử của EduPractic sẽ lẫn với các dự án đó, và lệnh `git add -A` chạy ở gốc repository sẽ thêm cả những thư mục không liên quan.

Đề xuất tạo repository riêng cho `education` khi bắt đầu PHASE 2. Tôi chưa thay đổi gì về Git.
