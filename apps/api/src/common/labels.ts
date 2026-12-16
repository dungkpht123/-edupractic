import type { PlanStatus, Role } from '../generated/prisma/enums.ts';
import { type Label, t } from './i18n.ts';

const planStatuses: Record<PlanStatus, Label> = {
  DRAFT: 'Dự thảo', SUBMITTED: 'Chờ phê duyệt', APPROVED: 'Đã duyệt', PUBLISHED: 'Đã công bố', CLOSED: 'Đã kết thúc', CANCELLED: 'Đã hủy',
};
export const planStatusLabel = (status: PlanStatus) => t(planStatuses[status]);

const roles: Record<Role, Label> = {
  LEADER: 'Lãnh đạo', MANAGER: 'Cán bộ quản lý', LECTURER: 'Giảng viên', MENTOR: 'Giáo viên cơ sở', STUDENT: 'Sinh viên', ADMIN: 'Quản trị viên',
  SUPER_ADMIN: 'Quản trị cấp cao',
};
export const roleLabel = (role: Role) => t(roles[role]);
