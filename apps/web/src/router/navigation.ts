import {
  Award, Bell, CalendarDays, ChartColumn, ClipboardList, FileText, FolderCheck, GraduationCap, Landmark, LayoutDashboard, MessageSquareText, MessagesSquare, NotebookPen,
  School, Settings, Star, UserCog, Users,
} from '@lucide/vue';
import type { Component } from 'vue';
import type { Role } from '@/api/types';
import type { Label } from '@/lib/i18n';

export interface PageDef {
  name: string;
  path: string;
  title: Label;
  description: Label;
  icon: Component;
  roles: Role[];
  /** Any one of these permissions shows the page. Super Admin sees every page. */
  permits: string[];
  /** The page shows one plan, so it cannot work without one. */
  needsPlan?: boolean;
}

const office: Role[] = ['MANAGER', 'LEADER'];
const staff: Role[] = [...office, 'LECTURER', 'MENTOR'];
const participants: Role[] = [...staff, 'STUDENT'];
const everyone: Role[] = [...participants, 'ADMIN'];

/** Order, names and grouping follow the prototype. */
export const navigation: { heading: Label; pages: PageDef[] }[] = [
  {
    heading: 'Tổng quan',
    pages: [
      { name: 'dashboard', path: '/', title: 'Tổng quan', description: 'Tổng quan', icon: LayoutDashboard, roles: everyone, permits: ['dashboard.view'] },
      {
        name: 'compare', path: '/compare', title: 'Toàn trường', icon: Landmark, roles: office, permits: ['reports.compare'],
        description: 'Số liệu mọi đợt theo năm học, học kỳ, ngành; so sánh giữa các khóa, ngành, khoa và cơ sở.',
      },
    ],
  },
  {
    heading: 'Quản lý kiến tập',
    pages: [
      {
        name: 'students', path: '/students', title: 'Hồ sơ sinh viên', icon: GraduationCap, roles: participants,
        permits: ['students.view', 'students.self', 'students.record', 'enrollments.view'],
        description: 'Tiếp nhận, tra cứu, kiểm tra và cập nhật hồ sơ sinh viên tham gia kiến tập.',
      },
      {
        name: 'schools', path: '/schools', title: 'Cơ sở tiếp nhận', icon: School, roles: office, permits: ['schools.view'],
        description: 'Quản lý thông tin, điều kiện tiếp nhận, khả năng phối hợp và lịch sử hợp tác của cơ sở kiến tập.',
      },
      {
        name: 'groups', path: '/groups', title: 'Đoàn, nhóm & phân công', icon: Users, roles: participants, permits: ['groups.view', 'delegations.view'],
        description: 'Tổ chức đoàn/nhóm; phân công sinh viên, giảng viên hướng dẫn và cơ sở tiếp nhận.',
      },
      {
        name: 'plans', path: '/plans', title: 'Kế hoạch kiến tập', icon: ClipboardList, roles: participants, permits: ['plans.view'],
        description: 'Xây dựng, cập nhật, rà soát, phê duyệt và công bố kế hoạch kiến tập.',
      },
      {
        name: 'schedule', path: '/schedule', title: 'Lịch trình & nhiệm vụ', icon: CalendarDays, roles: participants, permits: ['schedule.view'], needsPlan: true,
        description: 'Quản lý lịch hoạt động, nhiệm vụ và tiến độ trong đợt kiến tập.',
      },
      {
        name: 'journal', path: '/journal', title: 'Nhật ký kiến tập', icon: NotebookPen, roles: participants, permits: ['journal.view'], needsPlan: true,
        description: 'Sinh viên ghi nhật ký từng ngày; giáo viên cơ sở xác nhận, giảng viên kiểm tra.',
      },
      {
        name: 'tracking', path: '/tracking', title: 'Theo dõi & minh chứng', icon: FolderCheck, roles: participants, permits: ['evidence.staff', 'evidence.own'], needsPlan: true,
        description: 'Theo dõi tiến độ tham gia, tình trạng hồ sơ và minh chứng của sinh viên.',
      },
      {
        name: 'feedback', path: '/feedback', title: 'Hướng dẫn & nhận xét', icon: MessageSquareText, roles: participants, permits: ['feedback.staff', 'feedback.own'], needsPlan: true,
        description: 'Ghi nhận hoạt động hướng dẫn, nhận xét và xác nhận từ các bên có thẩm quyền.',
      },
      {
        name: 'evaluation', path: '/evaluation', title: 'Đánh giá & kết quả', icon: Award, roles: participants, permits: ['evaluation.forms', 'results.view', 'results.own'], needsPlan: true,
        description: 'Quản lý tiêu chí, phiếu đánh giá và tổng hợp kết quả theo quy định của nhà trường.',
      },
      {
        name: 'reports', path: '/reports', title: 'Báo cáo & thống kê', icon: ChartColumn, roles: staff, permits: ['reports.view'], needsPlan: true,
        description: 'Thống kê sinh viên, cơ sở tiếp nhận, phân công, tiến độ, minh chứng và kết quả.',
      },
      {
        name: 'documents', path: '/documents', title: 'Tài liệu & biểu mẫu', icon: FileText, roles: participants, permits: ['documents.view'], needsPlan: true,
        description: 'Phiếu đánh giá, mẫu nhật ký, mẫu báo cáo và tài liệu hướng dẫn dùng trong đợt.',
      },
    ],
  },
  {
    heading: 'Trao đổi thông tin',
    pages: [
      {
        name: 'messages', path: '/messages', title: 'Trao đổi', icon: MessagesSquare, roles: ['MANAGER', 'LECTURER', 'MENTOR', 'STUDENT'], permits: ['messages.use'], needsPlan: true,
        description: 'Hỏi đáp giữa sinh viên với người hướng dẫn, và giữa giảng viên với giáo viên cơ sở.',
      },
      {
        name: 'notifications', path: '/notifications', title: 'Thông báo', icon: Bell, roles: everyone, permits: ['mailbox.use', 'notifications.send'],
        description: 'Quản lý thông báo theo vai trò, nhóm và đợt kiến tập; theo dõi lịch sử gửi/nhận.',
      },
      {
        name: 'accounts', path: '/accounts', title: 'Tài khoản & phân quyền', icon: UserCog, roles: ['ADMIN', ...office], permits: ['accounts.view'],
        description: 'Quản lý tài khoản, vai trò, trạng thái và quyền truy cập hệ thống.',
      },
    ],
  },
  {
    heading: 'Hệ thống',
    pages: [
      {
        name: 'rating', path: '/rating', title: 'Đánh giá & góp ý', icon: Star, roles: everyone, permits: ['site.rate'],
        description: 'Ý kiến của bạn giúp EduPractic ngày càng hoàn thiện.',
      },
      { name: 'settings', path: '/settings', title: 'Cài đặt', description: 'Thông tin cá nhân và mật khẩu đăng nhập.', icon: Settings, roles: everyone, permits: ['profile.self', 'dashboard.view', 'mailbox.use'] },
    ],
  },
];

export const pages = navigation.flatMap((group) => group.pages);
export const pageNamed = (name: string) => pages.find((page) => page.name === name)!;
