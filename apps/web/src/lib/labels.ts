import type {
  ActivityDisplay, AttendanceStatus, DirectiveKind, DocumentCategory, EnrollmentDisplay, EvaluationDisplay, EvidenceStatus, FeedbackStatus, Gender, HomeworkState, JournalStatus,
  NotificationStatus, PlanStatus, ReceptionStatus, ResultStatus, ScoreState, Role, Semester, SubmissionStatus, SupervisorKind, UserStatus,
} from '@/api/types';
import { t, type Label } from './i18n';

const roles: Record<Role, { label: Label; short: Label; initials: string }> = {
  LEADER: { label: 'Lãnh đạo đơn vị phụ trách', short: 'Lãnh đạo', initials: 'LD' },
  MANAGER: { label: 'Cán bộ quản lý kiến tập', short: 'Cán bộ quản lý', initials: 'QL' },
  LECTURER: { label: 'Giảng viên hướng dẫn', short: 'Giảng viên', initials: 'GV' },
  MENTOR: { label: 'Giáo viên/cán bộ tại cơ sở tiếp nhận', short: 'Giáo viên cơ sở', initials: 'CS' },
  STUDENT: { label: 'Sinh viên', short: 'Sinh viên', initials: 'SV' },
  ADMIN: { label: 'Quản trị viên', short: 'Quản trị viên', initials: 'QT' },
  SUPER_ADMIN: { label: 'Quản trị cấp cao', short: 'Quản trị cấp cao', initials: 'SA' },
};
export const allRoles = Object.keys(roles) as Role[];
export const roleLabel = (role: Role) => t(roles[role].label);
export const roleShort = (role: Role) => t(roles[role].short);
export const roleInitials = (role: Role) => roles[role].initials;

const supervisors: Record<SupervisorKind, Label> = { LECTURER: 'Giảng viên', MENTOR: 'Giáo viên cơ sở' };
export const supervisorLabel = (kind: SupervisorKind) => t(supervisors[kind]);
export const supervisorOptions = () => (Object.keys(supervisors) as SupervisorKind[]).map((value) => ({ value, label: supervisorLabel(value) }));

const genders: Record<Gender, Label> = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' };
export const genderLabel = (value: Gender | null) => (value ? t(genders[value]) : '—');
export const genderOptions = () => (Object.keys(genders) as Gender[]).map((value) => ({ value, label: t(genders[value]) }));

const semesters: Record<Semester, Label> = { 1: 'Học kỳ I', 2: 'Học kỳ II', 3: 'Học kỳ hè' };
export const semesterLabel = (value: Semester | null) => (value ? t(semesters[value]) : '—');
export const semesterOptions = () => ([1, 2, 3] as const).map((value) => ({ value: String(value), label: t(semesters[value]) }));

const documentCategories: Record<DocumentCategory, Label> = {
  EVALUATION_FORM: 'Phiếu đánh giá', JOURNAL_FORM: 'Mẫu nhật ký', REPORT_FORM: 'Mẫu báo cáo', OTHER_FORM: 'Biểu mẫu khác', GUIDE: 'Tài liệu hướng dẫn',
};
export const documentCategoryLabel = (value: DocumentCategory) => t(documentCategories[value]);
export const documentCategoryOptions = () => (Object.keys(documentCategories) as DocumentCategory[]).map((value) => ({ value, label: documentCategoryLabel(value) }));

const directives: Record<DirectiveKind, Label> = { GUIDANCE: 'Ý kiến chỉ đạo', ADJUSTMENT: 'Yêu cầu điều chỉnh' };
export const directiveLabel = (value: DirectiveKind) => t(directives[value]);
export const directiveOptions = () => (Object.keys(directives) as DirectiveKind[]).map((value) => ({ value, label: directiveLabel(value) }));

/** green: good or done. orange: needs someone to act. gray: neutral. */
export type Tone = 'green' | 'orange' | 'gray';
type StatusMap<T extends string> = Record<T, { label: Label; tone: Tone }>;
const s = (label: Label, tone: Tone) => ({ label, tone });

type CatalogStatus = 'ACTIVE' | 'INACTIVE';
const statusMaps = {
  user: { PENDING: s('Chưa kích hoạt', 'orange'), ACTIVE: s('Đang hoạt động', 'green'), LOCKED: s('Đã khóa', 'gray') } satisfies StatusMap<UserStatus>,
  plan: {
    DRAFT: s('Dự thảo', 'orange'), SUBMITTED: s('Chờ phê duyệt', 'orange'), APPROVED: s('Đã duyệt', 'green'),
    PUBLISHED: s('Đã công bố', 'green'), CLOSED: s('Đã kết thúc', 'gray'), CANCELLED: s('Đã hủy', 'gray'),
  } satisfies StatusMap<PlanStatus>,
  reception: {
    PENDING: s('Chờ xác nhận', 'orange'), CONFIRMED: s('Đang tiếp nhận', 'green'), DECLINED: s('Từ chối', 'gray'),
  } satisfies StatusMap<ReceptionStatus>,
  enrollment: {
    PENDING: s('Chờ xác nhận', 'orange'), CONFIRMED: s('Đã xác nhận', 'green'), ONGOING: s('Đang kiến tập', 'green'),
    COMPLETED: s('Đã hoàn thành', 'green'), NOT_COMPLETED: s('Không hoàn thành', 'gray'), WITHDRAWN: s('Đã rút', 'gray'),
  } satisfies StatusMap<EnrollmentDisplay>,
  activity: {
    UPCOMING: s('Sắp diễn ra', 'gray'), ONGOING: s('Đang diễn ra', 'green'), OVERDUE: s('Đã kết thúc', 'orange'),
    COMPLETED: s('Hoàn thành', 'green'), CANCELLED: s('Đã hủy', 'gray'),
  } satisfies StatusMap<ActivityDisplay>,
  attendance: { PRESENT: s('Có mặt', 'green'), EXCUSED: s('Vắng có phép', 'gray'), ABSENT: s('Vắng không phép', 'orange') } satisfies StatusMap<AttendanceStatus>,
  evidence: {
    NOT_SUBMITTED: s('Chưa nộp', 'gray'), SUBMITTED: s('Chờ duyệt', 'orange'), NEEDS_REVISION: s('Cần bổ sung', 'orange'), CONFIRMED: s('Đã xác nhận', 'green'),
  } satisfies StatusMap<EvidenceStatus>,
  submission: {
    SUBMITTED: s('Chờ duyệt', 'orange'), NEEDS_REVISION: s('Cần bổ sung', 'orange'), CONFIRMED: s('Đã xác nhận', 'green'), RECALLED: s('Đã thu hồi', 'gray'),
  } satisfies StatusMap<SubmissionStatus>,
  homework: {
    NOT_SUBMITTED: s('Chưa nộp', 'gray'), SUBMITTED: s('Chờ duyệt', 'orange'), NEEDS_REVISION: s('Cần sửa', 'orange'), CONFIRMED: s('Đạt', 'green'), RECALLED: s('Đã thu hồi', 'gray'),
  } satisfies StatusMap<EvidenceStatus | SubmissionStatus>,
  homeworkState: {
    COMPLETE: s('Nộp đủ', 'green'), MISSING: s('Thiếu bài', 'orange'), PENDING: s('Còn bài chưa đến hạn', 'gray'), NONE: s('Chưa có bài', 'gray'),
  } satisfies StatusMap<HomeworkState>,
  journal: {
    DRAFT: s('Bản nháp', 'gray'), SUBMITTED: s('Chờ xác nhận', 'orange'), NEEDS_REVISION: s('Cần sửa', 'orange'), CONFIRMED: s('Đã xác nhận', 'green'),
  } satisfies StatusMap<JournalStatus>,
  feedback: { DRAFT: s('Bản nháp', 'orange'), SENT: s('Đã gửi', 'green') } satisfies StatusMap<FeedbackStatus>,
  evaluation: { NOT_STARTED: s('Chưa đánh giá', 'gray'), DRAFT: s('Đang chấm', 'orange'), SUBMITTED: s('Đã nộp phiếu', 'green') } satisfies StatusMap<EvaluationDisplay>,
  score: {
    NOT_STARTED: s('Chưa chấm', 'gray'), DRAFT: s('Đang chấm', 'orange'), SUBMITTED: s('Đã nộp điểm', 'green'), WAITING: s('Chờ cơ sở chấm', 'gray'),
    READY: s('Chờ công bố', 'orange'), HELD: s('Tạm giữ', 'gray'), PUBLISHED: s('Đã công bố', 'green'),
  } satisfies StatusMap<ScoreState>,
  result: { NONE: s('Chưa đủ phiếu', 'gray'), AGGREGATED: s('Chờ công bố', 'orange'), HELD: s('Tạm giữ', 'gray'), PUBLISHED: s('Đã công bố', 'green') } satisfies StatusMap<ResultStatus | 'NONE'>,
  major: { ACTIVE: s('Đang đào tạo', 'green'), INACTIVE: s('Ngừng đào tạo', 'gray') } satisfies StatusMap<CatalogStatus>,
  class: { ACTIVE: s('Đang hoạt động', 'green'), INACTIVE: s('Ngừng hoạt động', 'gray') } satisfies StatusMap<CatalogStatus>,
  notification: { DRAFT: s('Bản nháp', 'orange'), SENT: s('Đã gửi', 'green') } satisfies StatusMap<NotificationStatus>,
};
export type StatusKind = keyof typeof statusMaps;

const entry = (kind: StatusKind, value: string) => (statusMaps[kind] as Record<string, { label: Label; tone: Tone }>)[value]!;
export const statusLabel = (kind: StatusKind, value: string) => t(entry(kind, value).label);
export const statusTone = (kind: StatusKind, value: string) => entry(kind, value).tone;
export const optionsOf = (kind: StatusKind) => Object.keys(statusMaps[kind]).map((value) => ({ value, label: statusLabel(kind, value) }));
