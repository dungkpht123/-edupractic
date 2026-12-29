import type { Label } from '../../common/i18n.ts';
import type { Role } from '../../generated/prisma/enums.ts';

const office: Role[] = ['MANAGER', 'LEADER'];
const supervisors: Role[] = ['LECTURER', 'MENTOR'];
const staff: Role[] = [...office, ...supervisors];
const everyone: Role[] = [...staff, 'STUDENT'];
const mailbox: Role[] = ['ADMIN', ...everyone];
const senders: Role[] = ['MANAGER', 'LECTURER'];
const talkers: Role[] = ['MANAGER', ...supervisors, 'STUDENT'];

/** Roles a super administrator may edit. The super administrator is not in this list. */
export const editableRoles: Role[] = ['ADMIN', 'MANAGER', 'LEADER', 'LECTURER', 'MENTOR', 'STUDENT'];

export interface PermissionDef {
  code: string;
  group: Label;
  label: Label;
  roles: Role[];
}

/** The default matrix. A database row replaces it once the table has been filled. */
export const permissions: PermissionDef[] = [
  { code: 'dashboard.view', group: 'Tổng quan', label: 'Xem tổng quan', roles: mailbox },
  { code: 'profile.self', group: 'Tài khoản', label: 'Xem và sửa thông tin cá nhân', roles: mailbox },
  { code: 'accounts.view', group: 'Tài khoản', label: 'Xem tài khoản và lịch sử hoạt động', roles: ['ADMIN', ...office] },
  { code: 'accounts.manage', group: 'Tài khoản', label: 'Tạo, sửa, khóa tài khoản và cấp vai trò', roles: ['ADMIN', 'MANAGER'] },
  { code: 'catalogs.view', group: 'Danh mục', label: 'Xem danh mục dùng chung', roles: ['ADMIN', ...office] },
  { code: 'catalogs.manage', group: 'Danh mục', label: 'Sửa danh mục dùng chung', roles: ['ADMIN'] },
  { code: 'students.self', group: 'Sinh viên', label: 'Xem và sửa hồ sơ của chính mình', roles: ['STUDENT'] },
  { code: 'students.view', group: 'Sinh viên', label: 'Xem danh sách sinh viên', roles: office },
  { code: 'students.record', group: 'Sinh viên', label: 'Xem một hồ sơ sinh viên', roles: [...office, 'STUDENT'] },
  { code: 'students.manage', group: 'Sinh viên', label: 'Tạo và sửa hồ sơ sinh viên', roles: ['MANAGER'] },
  { code: 'enrollments.view', group: 'Sinh viên', label: 'Xem danh sách tham gia đợt', roles: staff },
  { code: 'enrollments.own', group: 'Sinh viên', label: 'Xem một hồ sơ tham gia', roles: everyone },
  { code: 'enrollments.manage', group: 'Sinh viên', label: 'Thêm, xác nhận và rút sinh viên', roles: ['MANAGER'] },
  { code: 'people.view', group: 'Người hướng dẫn', label: 'Xem giảng viên và giáo viên cơ sở', roles: office },
  { code: 'people.manage', group: 'Người hướng dẫn', label: 'Tạo và sửa giảng viên, giáo viên cơ sở', roles: ['MANAGER'] },
  { code: 'schools.view', group: 'Cơ sở tiếp nhận', label: 'Xem cơ sở tiếp nhận', roles: office },
  { code: 'schools.manage', group: 'Cơ sở tiếp nhận', label: 'Sửa cơ sở và chỉ tiêu', roles: ['MANAGER'] },
  { code: 'groups.view', group: 'Đoàn và nhóm', label: 'Xem đoàn và nhóm', roles: everyone },
  { code: 'delegations.view', group: 'Đoàn và nhóm', label: 'Xem đoàn theo cơ sở', roles: office },
  { code: 'groups.manage', group: 'Đoàn và nhóm', label: 'Sửa đoàn, nhóm và thành viên', roles: ['MANAGER'] },
  { code: 'plans.view', group: 'Kế hoạch', label: 'Xem kế hoạch và hạng mục hồ sơ', roles: everyone },
  { code: 'plans.office', group: 'Kế hoạch', label: 'Xem lịch sử và điều kiện công bố', roles: office },
  { code: 'plans.config', group: 'Kế hoạch', label: 'Xem cấu hình đánh giá', roles: staff },
  { code: 'plans.manage', group: 'Kế hoạch', label: 'Lập, sửa, trình, công bố và đóng kế hoạch', roles: ['MANAGER'] },
  { code: 'plans.decide', group: 'Kế hoạch', label: 'Phê duyệt, trả lại và hủy kế hoạch', roles: ['LEADER'] },
  { code: 'directives.view', group: 'Kế hoạch', label: 'Xem ý kiến chỉ đạo', roles: office },
  { code: 'directives.write', group: 'Kế hoạch', label: 'Gửi ý kiến chỉ đạo, yêu cầu điều chỉnh', roles: ['LEADER'] },
  { code: 'directives.answer', group: 'Kế hoạch', label: 'Phản hồi ý kiến chỉ đạo', roles: ['MANAGER'] },
  { code: 'schedule.view', group: 'Lịch và điểm danh', label: 'Xem lịch hoạt động', roles: everyone },
  { code: 'schedule.manage', group: 'Lịch và điểm danh', label: 'Tạo, sửa và hủy hoạt động', roles: ['MANAGER', ...supervisors] },
  { code: 'schedule.complete', group: 'Lịch và điểm danh', label: 'Đánh dấu hoạt động đã xong', roles: ['MANAGER', ...supervisors] },
  { code: 'attendance.view', group: 'Lịch và điểm danh', label: 'Xem điểm danh', roles: staff },
  { code: 'attendance.mark', group: 'Lịch và điểm danh', label: 'Ghi điểm danh', roles: supervisors },
  { code: 'attendance.check-in', group: 'Lịch và điểm danh', label: 'Tự điểm danh', roles: ['STUDENT'] },
  { code: 'homework.view', group: 'Bài tập sau buổi', label: 'Xem bài tập và tải tệp', roles: everyone },
  { code: 'homework.staff', group: 'Bài tập sau buổi', label: 'Xem bài nộp của nhóm', roles: staff },
  { code: 'homework.give', group: 'Bài tập sau buổi', label: 'Giao và duyệt bài tập', roles: supervisors },
  { code: 'homework.stats', group: 'Bài tập sau buổi', label: 'Xem thống kê nộp bài cả năm', roles: ['LECTURER'] },
  { code: 'homework.submit', group: 'Bài tập sau buổi', label: 'Nộp và thu hồi bài tập', roles: ['STUDENT'] },
  { code: 'journal.view', group: 'Nhật ký kiến tập', label: 'Xem nhật ký kiến tập', roles: everyone },
  { code: 'journal.write', group: 'Nhật ký kiến tập', label: 'Viết và nộp nhật ký', roles: ['STUDENT'] },
  { code: 'journal.review', group: 'Nhật ký kiến tập', label: 'Xác nhận, kiểm tra nhật ký', roles: supervisors },
  { code: 'documents.view', group: 'Tài liệu', label: 'Xem và tải tài liệu, biểu mẫu', roles: everyone },
  { code: 'documents.manage', group: 'Tài liệu', label: 'Tải lên và xóa tài liệu, biểu mẫu', roles: ['MANAGER', ...supervisors] },
  { code: 'evidence.staff', group: 'Minh chứng', label: 'Xem minh chứng của đợt', roles: staff },
  { code: 'evidence.own', group: 'Minh chứng', label: 'Xem minh chứng của một sinh viên và tải tệp', roles: everyone },
  { code: 'evidence.submit', group: 'Minh chứng', label: 'Nộp và thu hồi minh chứng', roles: ['STUDENT'] },
  { code: 'evidence.review', group: 'Minh chứng', label: 'Duyệt minh chứng', roles: supervisors },
  { code: 'evidence.close', group: 'Minh chứng', label: 'Đóng, mở nhận bài của nhóm', roles: ['LECTURER'] },
  { code: 'feedback.staff', group: 'Nhận xét', label: 'Xem nhận xét của đợt', roles: staff },
  { code: 'feedback.own', group: 'Nhận xét', label: 'Xem nhận xét của một sinh viên', roles: everyone },
  { code: 'feedback.write', group: 'Nhận xét', label: 'Viết và gửi nhận xét', roles: supervisors },
  { code: 'evaluation.forms', group: 'Đánh giá', label: 'Chấm phiếu đánh giá', roles: supervisors },
  { code: 'results.view', group: 'Đánh giá', label: 'Xem kết quả của đợt', roles: office },
  { code: 'results.own', group: 'Đánh giá', label: 'Xem kết quả của một sinh viên', roles: everyone },
  { code: 'results.manage', group: 'Đánh giá', label: 'Mở lại phiếu đánh giá', roles: ['MANAGER'] },
  { code: 'results.publish', group: 'Đánh giá', label: 'Công bố, tạm giữ và thu hồi kết quả', roles: ['MANAGER', 'LECTURER'] },
  { code: 'reports.view', group: 'Báo cáo', label: 'Xem và xuất báo cáo', roles: staff },
  { code: 'reports.compare', group: 'Báo cáo', label: 'Xem số liệu toàn trường và so sánh', roles: office },
  { code: 'mailbox.use', group: 'Thông báo', label: 'Đọc hộp thư của mình', roles: mailbox },
  { code: 'notifications.send', group: 'Thông báo', label: 'Soạn và gửi thông báo', roles: senders },
  { code: 'messages.use', group: 'Thông báo', label: 'Trao đổi trong nhóm', roles: talkers },
  { code: 'site.rate', group: 'Trang web', label: 'Đánh giá & góp ý', roles: mailbox },
  { code: 'site.ratings', group: 'Trang web', label: 'Xem đánh giá & góp ý', roles: ['ADMIN'] },
];

const defaults = new Map(permissions.map((item) => [item.code, new Set(item.roles)]));

/** True when the table has not been filled yet, so the built-in matrix still applies. */
export function allowsByDefault(role: Role, code: string): boolean {
  return defaults.get(code)?.has(role) ?? false;
}

interface Rule { method?: string; test: RegExp; code: string }

// First match wins. More specific paths stay above the general ones.
const rules: Rule[] = [
  { method: 'GET', test: /^\/dashboard$/, code: 'dashboard.view' },
  { test: /^\/profile$/, code: 'profile.self' },
  { method: 'GET', test: /^\/(?:users|audit-logs)(?:\/|$)/, code: 'accounts.view' },
  { test: /^\/users(?:\/|$)/, code: 'accounts.manage' },
  { method: 'GET', test: /^\/(?:academic-years|majors|classes)(?:\/|$)/, code: 'catalogs.view' },
  { test: /^\/(?:academic-years|majors|classes)(?:\/|$)/, code: 'catalogs.manage' },
  { test: /^\/students\/me(?:\/|$)/, code: 'students.self' },
  { method: 'GET', test: /^\/students\/export$/, code: 'students.view' },
  { method: 'GET', test: /^\/students\/next-code$/, code: 'students.manage' },
  { method: 'GET', test: /^\/students$/, code: 'students.view' },
  { method: 'GET', test: /^\/students\/[^/]+$/, code: 'students.record' },
  { test: /^\/students(?:\/|$)/, code: 'students.manage' },
  { method: 'GET', test: /^\/lecturers\/next-code$/, code: 'people.manage' },
  { method: 'GET', test: /^\/lecturers(?:\/|$)/, code: 'people.view' },
  { test: /^\/lecturers(?:\/|$)/, code: 'people.manage' },
  { method: 'GET', test: /^\/mentors\/next-code$/, code: 'people.manage' },
  { method: 'GET', test: /^\/mentors(?:\/|$)/, code: 'people.view' },
  { test: /^\/mentors(?:\/|$)/, code: 'people.manage' },
  { method: 'GET', test: /^\/host-schools(?:\/|$)/, code: 'schools.view' },
  { test: /^\/host-schools(?:\/|$)/, code: 'schools.manage' },
  { method: 'GET', test: /^\/plans\/[^/]+\/host-schools(?:\/export)?$/, code: 'schools.view' },
  { test: /^\/plans\/[^/]+\/host-schools(?:\/|$)/, code: 'schools.manage' },
  { method: 'GET', test: /^\/plans\/[^/]+\/enrollments(?:\/export)?$/, code: 'enrollments.view' },
  { method: 'POST', test: /^\/plans\/[^/]+\/enrollments$/, code: 'enrollments.manage' },
  { method: 'GET', test: /^\/enrollments\/[^/]+$/, code: 'enrollments.own' },
  { test: /^\/enrollments\/[^/]+\/(?:confirm|withdraw)$/, code: 'enrollments.manage' },
  { method: 'DELETE', test: /^\/enrollments\/[^/]+$/, code: 'enrollments.manage' },
  { method: 'GET', test: /^\/plans\/[^/]+\/delegations$/, code: 'delegations.view' },
  { method: 'GET', test: /^\/plans\/[^/]+\/groups(?:\/export)?$/, code: 'groups.view' },
  { method: 'GET', test: /^\/groups\/[^/]+$/, code: 'groups.view' },
  { method: 'POST', test: /^\/groups\/[^/]+\/requirements\/[^/]+\/(?:close|reopen)$/, code: 'evidence.close' },
  { test: /^\/(?:plans\/[^/]+\/delegations|delegations(?:\/|$)|groups\/)/, code: 'groups.manage' },
  { method: 'GET', test: /^\/plans\/[^/]+\/history$/, code: 'plans.office' },
  { method: 'GET', test: /^\/plans\/[^/]+\/readiness$/, code: 'plans.office' },
  { method: 'GET', test: /^\/plans\/[^/]+\/evaluation-config$/, code: 'plans.config' },
  { method: 'PUT', test: /^\/plans\/[^/]+\/evaluation-config$/, code: 'plans.manage' },
  { method: 'GET', test: /^\/plans\/[^/]+\/requirements$/, code: 'plans.view' },
  { method: 'GET', test: /^\/requirements\/[^/]+$/, code: 'evidence.own' },
  { test: /^\/(?:plans\/[^/]+\/requirements|requirements\/)/, code: 'plans.manage' },
  { method: 'POST', test: /^\/plans\/[^/]+\/(?:approve|return|cancel)$/, code: 'plans.decide' },
  { method: 'POST', test: /^\/plans\/[^/]+\/(?:submit|publish|close)$/, code: 'plans.manage' },
  { method: 'GET', test: /^\/plans\/[^/]+\/directives$/, code: 'directives.view' },
  { method: 'POST', test: /^\/plans\/[^/]+\/directives$/, code: 'directives.write' },
  { method: 'POST', test: /^\/directives\/[^/]+\/answer$/, code: 'directives.answer' },
  { method: 'GET', test: /^\/plans\/[^/]+\/journal(?:\/export)?$/, code: 'journal.view' },
  { method: 'GET', test: /^\/journal\/[^/]+$/, code: 'journal.view' },
  { method: 'POST', test: /^\/enrollments\/[^/]+\/journal$/, code: 'journal.write' },
  { method: 'POST', test: /^\/journal\/[^/]+\/(?:confirm|request-revision|check)$/, code: 'journal.review' },
  { test: /^\/journal\//, code: 'journal.write' },
  { method: 'GET', test: /^\/(?:plans\/[^/]+\/documents|documents\/[^/]+\/download)$/, code: 'documents.view' },
  { test: /^\/(?:plans\/[^/]+\/documents$|documents\/)/, code: 'documents.manage' },
  { test: /^\/(?:plans\/[^/]+\/threads$|threads\/)/, code: 'messages.use' },
  { method: 'GET', test: /^\/plans\/[^/]+\/activities(?:\/export)?$/, code: 'schedule.view' },
  { method: 'POST', test: /^\/plans\/[^/]+\/activities$/, code: 'schedule.manage' },
  { method: 'GET', test: /^\/activities\/[^/]+$/, code: 'schedule.view' },
  { method: 'POST', test: /^\/activities\/[^/]+\/complete$/, code: 'schedule.complete' },
  { method: 'POST', test: /^\/activities\/[^/]+\/check-in$/, code: 'attendance.check-in' },
  { method: 'POST', test: /^\/activities\/[^/]+\/cancel$/, code: 'schedule.manage' },
  { method: 'PATCH', test: /^\/activities\/[^/]+$/, code: 'schedule.manage' },
  { method: 'GET', test: /^\/activities\/[^/]+\/attendances(?:\/export)?$/, code: 'attendance.view' },
  { method: 'PUT', test: /^\/activities\/[^/]+\/attendances$/, code: 'attendance.mark' },
  { method: 'GET', test: /^\/(?:activities\/[^/]+\/homework|homework\/[^/]+\/file|homework-files\/[^/]+\/download)$/, code: 'homework.view' },
  { method: 'GET', test: /^\/homework\/[^/]+\/submissions$/, code: 'homework.staff' },
  { method: 'POST', test: /^\/(?:homework\/[^/]+\/submissions|homework-submissions\/[^/]+\/recall)$/, code: 'homework.submit' },
  { test: /^\/(?:activities\/[^/]+\/homework$|homework\/|homework-submissions\/)/, code: 'homework.give' },
  { method: 'GET', test: /^\/plans\/[^/]+\/submissions(?:\/export)?$/, code: 'evidence.staff' },
  { method: 'GET', test: /^\/enrollments\/[^/]+\/submissions$/, code: 'evidence.own' },
  { method: 'POST', test: /^\/enrollments\/[^/]+\/requirements\/[^/]+\/submissions$/, code: 'evidence.submit' },
  { method: 'POST', test: /^\/submissions\/[^/]+\/recall$/, code: 'evidence.submit' },
  { method: 'POST', test: /^\/submissions\/[^/]+\/(?:confirm|request-revision)$/, code: 'evidence.review' },
  { test: /^\/plans\/[^/]+\/submission-closures$/, code: 'evidence.close' },
  { method: 'GET', test: /^\/submission-files\/[^/]+\/download$/, code: 'evidence.own' },
  { method: 'GET', test: /^\/plans\/[^/]+\/feedbacks(?:\/export)?$/, code: 'feedback.staff' },
  { method: 'GET', test: /^\/enrollments\/[^/]+\/feedbacks$/, code: 'feedback.own' },
  { test: /^\/(?:enrollments\/[^/]+\/feedbacks|feedbacks\/)/, code: 'feedback.write' },
  { test: /^\/plans\/[^/]+\/evaluations(?:\/export)?$/, code: 'evaluation.forms' },
  { test: /^\/enrollments\/[^/]+\/evaluation(?:\/submit)?$/, code: 'evaluation.forms' },
  { method: 'POST', test: /^\/evaluations\/[^/]+\/reopen$/, code: 'results.manage' },
  { method: 'GET', test: /^\/plans\/[^/]+\/results(?:\/export)?$/, code: 'results.view' },
  { method: 'POST', test: /^\/plans\/[^/]+\/results\/(?:publish|hold)$/, code: 'results.publish' },
  { method: 'GET', test: /^\/enrollments\/[^/]+\/result$/, code: 'results.own' },
  { method: 'POST', test: /^\/enrollments\/[^/]+\/result\/recall$/, code: 'results.publish' },
  { test: /^\/plans\/[^/]+\/reports(?:\/|$)/, code: 'reports.view' },
  { method: 'GET', test: /^\/reports\/homework$/, code: 'homework.stats' },
  { test: /^\/reports\//, code: 'reports.compare' },
  { method: 'GET', test: /^\/plans(?:\/export|\/[^/]+)?$/, code: 'plans.view' },
  { test: /^\/plans(?:\/|$)/, code: 'plans.manage' },
  { test: /^\/notifications\/(?:inbox|unread-count|read-all|read-selected)$/, code: 'mailbox.use' },
  { method: 'POST', test: /^\/notifications\/[^/]+\/read$/, code: 'mailbox.use' },
  { test: /^\/notifications(?:\/|$)/, code: 'notifications.send' },
  { test: /^\/site-ratings\/mine$/, code: 'site.rate' },
  { method: 'GET', test: /^\/site-ratings(?:\/export)?$/, code: 'site.ratings' },
];

/** The permission a route needs, or null when the route keeps its fixed role list. */
export function permissionOf(method: string, path: string): string | null {
  const cleaned = path.split('?')[0]!.replace(/^\/api\/v1/, '').replace(/:[^/]+/g, 'x');
  return rules.find((rule) => (!rule.method || rule.method === method) && rule.test.test(cleaned))?.code ?? null;
}
