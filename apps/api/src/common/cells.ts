import { formatDate, formatDateTime } from './format.ts';

// People read the exported files outside the system, so a cell holds no status code and no UTC time.
// The headers of these files are Vietnamese in both languages, and so are the words below.
const statuses = {
  enrollment: {
    PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', ONGOING: 'Đang kiến tập', COMPLETED: 'Đã hoàn thành', NOT_COMPLETED: 'Không hoàn thành', WITHDRAWN: 'Đã rút',
  },
  activity: { UPCOMING: 'Sắp diễn ra', ONGOING: 'Đang diễn ra', OVERDUE: 'Đã kết thúc', COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy' },
  attendance: { PRESENT: 'Có mặt', EXCUSED: 'Vắng có phép', ABSENT: 'Vắng không phép' },
  evidence: { NOT_SUBMITTED: 'Chưa nộp', SUBMITTED: 'Chờ duyệt', NEEDS_REVISION: 'Cần bổ sung', CONFIRMED: 'Đã xác nhận' },
  journal: { DRAFT: 'Bản nháp', SUBMITTED: 'Chờ xác nhận', NEEDS_REVISION: 'Cần sửa', CONFIRMED: 'Đã xác nhận' },
  feedback: { DRAFT: 'Bản nháp', SENT: 'Đã gửi' },
  evaluation: { NOT_STARTED: 'Chưa đánh giá', DRAFT: 'Đang chấm', SUBMITTED: 'Đã nộp phiếu' },
  score: {
    NOT_STARTED: 'Chưa chấm', DRAFT: 'Đang chấm', SUBMITTED: 'Đã nộp điểm', WAITING: 'Chờ cơ sở chấm', READY: 'Chờ công bố', HELD: 'Tạm giữ', PUBLISHED: 'Đã công bố',
  },
  result: { NONE: 'Chưa đủ phiếu', AGGREGATED: 'Chờ công bố', HELD: 'Tạm giữ', PUBLISHED: 'Đã công bố' },
  notification: { DRAFT: 'Bản nháp', SENT: 'Đã gửi' },
  reception: { PENDING: 'Chờ xác nhận', CONFIRMED: 'Đang tiếp nhận', DECLINED: 'Từ chối' },
  user: { PENDING: 'Chưa kích hoạt', ACTIVE: 'Đang hoạt động', LOCKED: 'Đã khóa' },
  supervisor: { LECTURER: 'Giảng viên', MENTOR: 'Giáo viên cơ sở' },
} as const;

export const statusCell = <K extends keyof typeof statuses>(kind: K, value: keyof (typeof statuses)[K] | null) =>
  value === null ? null : (statuses[kind][value] as string);
export const dayCell = (value: string | null) => (value ? formatDate(new Date(value)) : null);
export const timeCell = (value: string | null) => (value ? formatDateTime(new Date(value)) : null);
