import { Injectable } from '@nestjs/common';
import type { Dashboard, DashboardEvent, DashboardTask } from '@edupractic/contract';
import { acts, context, currentUser } from '../../common/context.ts';
import { formatPercent, formatScore, mondayOf, today } from '../../common/format.ts';
import { render, t } from '../../common/i18n.ts';
import { readFigures } from '../../db/figures.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { active, activityDisplay, identityRow, nameOrNull, person, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getPlan, groupScope, supervisorKind } from '../../db/scope.ts';
import type { InternshipPlan, Prisma } from '../../generated/prisma/client.ts';
import { submitBlock } from '../evidence/evidence.service.ts';
import { linkOf, textOf } from '../notifications/notifications.service.ts';

const two = (value: number) => String(value).padStart(2, '0');

/** The front page. What it shows depends on the role in use and on the plan that is selected. */
@Injectable()
export class DashboardService {
  constructor(private readonly db: PrismaService) {}

  async read(planId: string | undefined): Promise<Dashboard> {
    if (context().role === 'ADMIN') return this.forAdmin();
    if (context().role === 'SUPER_ADMIN') return this.forOffice(planId ? await getPlan(this.db, planId) : null);
    const plan = planId ? await getPlan(this.db, planId) : null;
    if (acts('STUDENT')) return this.forStudent(plan);
    if (acts('LECTURER', 'MENTOR')) return this.forSupervisor(plan);
    return this.forOffice(plan);
  }

  private async forAdmin(): Promise<Dashboard> {
    const rows = await this.db.user.groupBy({ by: ['status'], _count: true });
    const count = (status: string) => rows.find((row) => row.status === status)?._count ?? 0;
    return {
      stats: [
        { icon: 'users', label: t('Tài khoản'), value: two(rows.reduce((sum, row) => sum + row._count, 0)), hint: t('Tổng số người dùng') },
        { icon: 'check', label: t('Đang hoạt động'), value: two(count('ACTIVE')), hint: t('Đăng nhập được') },
        { icon: 'pending', label: t('Chưa kích hoạt'), value: two(count('PENDING')), hint: t('Cần cấp tài khoản') },
        { icon: 'lock', label: t('Đã khóa'), value: two(count('LOCKED')), hint: t('Không đăng nhập được') },
      ],
      recent: await this.logs({}),
      quick: [
        { page: 'accounts', title: t('Tài khoản'), hint: t('{count} tài khoản chờ kích hoạt', { count: count('PENDING') }) },
        { page: 'settings', title: t('Danh mục dùng chung'), hint: t('Năm học, ngành, lớp') },
        { page: 'notifications', title: t('Hộp thư'), hint: t('Thông báo gửi cho bạn') },
      ],
      progress: [],
      tasks: [],
      agenda: [],
    };
  }

  private async forOffice(plan: InternshipPlan | null): Promise<Dashboard> {
    const where = { planId: plan?.id ?? { in: [] } };
    const [figures, schools, groups, pending, waitingPlans, unanswered] = await Promise.all([
      plan ? readFigures(this.db, plan.id) : null,
      this.db.planHostSchool.findMany({ where, select: { status: true } }),
      this.db.internshipGroup.count({ where }),
      this.db.enrollment.count({ where: { ...where, status: 'PENDING' } }),
      this.db.internshipPlan.count({ where: { status: 'SUBMITTED' } }),
      this.db.planDirective.count({ where: { answer: null, plan: { status: { notIn: ['CLOSED', 'CANCELLED'] } } } }),
    ]);
    const m = figures?.();
    const waitingSchools = schools.filter((s) => s.status === 'PENDING').length;
    const approve = { page: 'plans', title: t('Duyệt kế hoạch'), hint: t('{count} kế hoạch đang chờ', { count: waitingPlans }) };
    const students = { page: 'students', title: t('Hồ sơ sinh viên'), hint: pending ? t('{count} sinh viên chờ xác nhận', { count: pending }) : t('Tra cứu danh sách') };
    return {
      stats: [
        { icon: 'students', label: t('Sinh viên tham gia'), value: two(m?.students ?? 0), hint: pending ? t('{count} sinh viên chờ xác nhận', { count: pending }) : t('Đã xác nhận') },
        { icon: 'school', label: t('Cơ sở tiếp nhận'), value: two(schools.filter((s) => s.status === 'CONFIRMED').length), hint: t('{count} cơ sở chờ xác nhận', { count: waitingSchools }) },
        { icon: 'groups', label: t('Nhóm kiến tập'), value: two(groups), hint: t('Đã thiết lập phân công') },
        {
          icon: 'check', label: t('Tiến độ minh chứng'), value: m ? formatPercent(m.evidence.done, m.evidence.total) : '—',
          hint: m ? t('{done}/{total} đã xác nhận', { done: m.evidence.done, total: m.evidence.total }) : '',
        },
      ],
      recent: plan ? await this.logs({ planId: plan.id }) : [],
      quick: [
        acts('LEADER') ? approve : students, { page: 'groups', title: t('Phân công nhóm'), hint: t('Xem đoàn và nhóm') },
        { page: 'schedule', title: t('Lịch hoạt động'), hint: t('Kiểm tra lịch trình') },
        { page: 'reports', title: t('Báo cáo thống kê'), hint: t('Xem số liệu tổng hợp') },
        ...(context().role === 'SUPER_ADMIN' ? [{ page: 'notifications', title: t('Thông báo'), hint: t('Soạn, gửi và đọc thông báo') }] : []),
      ],
      progress: m ? [m.activities, m.profiles, m.journals, m.evidence, m.results] : [],
      tasks: [
        ...(acts('LEADER') && waitingPlans ? [{
          title: t('{count} kế hoạch đang chờ', { count: waitingPlans }), detail: t('Cần phê duyệt'), detailKind: '' as const,
          at: null, badge: 'SUBMITTED', badgeKind: 'plan' as const, page: 'plans', query: {},
        }] : []),
        ...(acts('MANAGER') && pending ? [{
          title: t('{count} sinh viên chờ xác nhận', { count: pending }), detail: t('Trong đợt đang xem'), detailKind: '' as const,
          at: null, badge: null, badgeKind: null, page: 'students', query: {},
        }] : []),
        ...(acts('MANAGER') && unanswered ? [{
          title: t('{count} ý kiến chỉ đạo chưa phản hồi', { count: unanswered }), detail: t('Mở kế hoạch để xem và phản hồi'), detailKind: '' as const,
          at: null, badge: null, badgeKind: null, page: 'plans', query: {},
        }] : []),
      ],
      agenda: [],
    };
  }

  private async forSupervisor(plan: InternshipPlan | null): Promise<Dashboard> {
    const reviewerKind = supervisorKind();
    const inPlan = { planId: plan?.id ?? { in: [] } };
    const students = { AND: [{ ...inPlan, ...active }, enrollmentScope()] };
    const [figures, groups, total, waiting, scored, activities, waitingRows, entries] = await Promise.all([
      plan ? readFigures(this.db, plan.id, enrollmentScope(), groupScope()) : null,
      this.db.internshipGroup.findMany({ where: { AND: [inPlan, groupScope()] }, select: { name: true }, orderBy: { name: 'asc' } }),
      this.db.enrollment.count({ where: students }),
      this.db.submission.count({ where: { status: 'SUBMITTED', requirement: { reviewerKind }, enrollment: students } }),
      this.db.evaluation.count({ where: { status: 'SUBMITTED', evaluatorKind: reviewerKind, enrollment: students } }),
      this.db.activity.findMany({
        where: { status: 'PLANNED', group: { AND: [inPlan, groupScope()] } },
        include: { group: { select: { name: true } } }, orderBy: { endAt: 'asc' },
      }),
      this.db.submission.findMany({
        where: { status: 'SUBMITTED', requirement: { reviewerKind }, enrollment: students },
        include: { requirement: { select: { title: true, dueAt: true } }, enrollment: { include: studentIdentity } },
        orderBy: { requirement: { dueAt: 'asc' } }, take: 8,
      }),
      this.db.journalEntry.count({
        where: { enrollment: students, ...(reviewerKind === 'MENTOR' ? { status: 'SUBMITTED' } : { status: { in: ['SUBMITTED', 'CONFIRMED'] }, checkedAt: null }) },
      }),
    ]);
    const unscored = total - scored;
    const overdue = activities.filter((a) => activityDisplay(a) === 'OVERDUE').length;
    const m = figures?.();
    return {
      stats: [
        { icon: 'students', label: t('Sinh viên phụ trách'), value: two(total), hint: groups.map((g) => g.name).join(', ') || t('Chưa được phân công') },
        { icon: 'file', label: t('Minh chứng chờ duyệt'), value: two(waiting), hint: t('Thuộc phần bạn phụ trách') },
        { icon: 'calendar', label: t('Hoạt động đã kết thúc'), value: two(overdue), hint: t('Cần cập nhật tình trạng') },
        { icon: 'award', label: t('Phiếu chưa nộp'), value: two(unscored), hint: t('Phiếu đánh giá của bạn') },
      ],
      recent: await this.messages(),
      quick: [
        { page: 'tracking', title: t('Duyệt minh chứng'), hint: t('{count} hồ sơ đang chờ', { count: waiting }) },
        { page: 'schedule', title: t('Lịch hoạt động'), hint: t('Điểm danh, cập nhật') },
        { page: 'feedback', title: t('Gửi nhận xét'), hint: t('Góp ý cho sinh viên') },
        { page: 'evaluation', title: t('Chấm phiếu'), hint: t('{count} phiếu chưa nộp', { count: unscored }) },
      ],
      progress: m ? [m.activities, m.profiles, m.journals, m.evidence, m.results] : [],
      tasks: [
        ...waitingRows.map((row): DashboardTask => ({
          title: identityRow(row.enrollment).fullName, detail: row.requirement.title, detailKind: '',
          at: row.requirement.dueAt.toISOString(), badge: 'SUBMITTED', badgeKind: 'evidence', page: 'tracking', query: { status: 'SUBMITTED', mine: '1' },
        })),
        ...activities.filter((row) => activityDisplay(row) === 'OVERDUE').slice(0, 5).map((row): DashboardTask => ({
          title: row.title, detail: row.group.name, detailKind: '', at: row.endAt.toISOString(),
          badge: 'OVERDUE', badgeKind: 'activity', page: 'schedule', query: { activity: row.id },
        })),
        ...(entries > 0 ? [{
          title: t('{count} nhật ký đang chờ', { count: entries }), detail: reviewerKind === 'MENTOR' ? t('Cần bạn xác nhận') : t('Cần bạn kiểm tra'),
          detailKind: '' as const, at: null, badge: null, badgeKind: null, page: 'journal', query: { mine: '1' },
        }] : []),
        ...(unscored > 0 ? [{
          title: t('Phiếu chưa nộp'), detail: t('Phiếu đánh giá của bạn'), detailKind: '' as const, at: null,
          badge: null, badgeKind: null, page: 'evaluation', query: {},
        }] : []),
      ],
      agenda: [],
    };
  }

  private async forStudent(plan: InternshipPlan | null): Promise<Dashboard> {
    const mine = plan ? await this.db.enrollment.findFirst({ where: { AND: [{ planId: plan.id }, enrollmentScope()] }, include: { result: { include: { gradeLevel: true } } } }) : null;
    const enrollmentId = mine?.id ?? { in: [] };
    const [figures, required, done, feedbacks, activities, requirements, returned, written] = await Promise.all([
      plan && mine ? readFigures(this.db, plan.id, { id: mine.id }, { id: mine.groupId ?? { in: [] } }) : null,
      this.db.evidenceRequirement.count({ where: { planId: plan?.id ?? { in: [] } } }),
      // Handed in and not returned. At most one attempt for each requirement is in these two states.
      this.db.submission.count({ where: { enrollmentId, status: { in: ['SUBMITTED', 'CONFIRMED'] } } }),
      this.db.feedback.count({ where: { enrollmentId, status: 'SENT' } }),
      this.db.activity.findMany({
        where: { status: 'PLANNED', groupId: mine?.groupId ?? { in: [] } },
        include: { attendances: { where: { enrollmentId: mine?.id ?? { in: [] } }, select: { status: true } } },
        orderBy: { startAt: 'asc' },
      }),
      plan && mine ? this.db.evidenceRequirement.findMany({
        where: { planId: plan.id }, orderBy: { dueAt: 'asc' },
        include: { submissions: { where: { enrollmentId: mine.id }, orderBy: { attemptNo: 'desc' }, select: { status: true, reviewComment: true } }, closures: { where: { groupId: mine.groupId ?? { in: [] } } } },
      }) : [],
      this.db.journalEntry.count({ where: { enrollmentId, status: 'NEEDS_REVISION' } }),
      this.db.journalEntry.count({ where: { enrollmentId, weekStart: mondayOf(today()) } }),
    ]);
    const isWriting = plan?.status === 'PUBLISHED' && mine?.status === 'CONFIRMED' && !!mine.groupId;
    const journal: DashboardTask[] = [
      ...(isWriting && returned ? [{
        title: t('{count} nhật ký cần sửa', { count: returned }), detail: t('Xem nhận xét và nộp lại'), detailKind: '' as const,
        at: null, badge: 'NEEDS_REVISION', badgeKind: 'evidence' as const, page: 'journal', query: { status: 'NEEDS_REVISION' },
      }] : []),
      ...(isWriting && !written && today() >= plan.startDate && today() <= plan.endDate ? [{
        title: t('Nhật ký tuần này'), detail: t('Bạn chưa ghi nhật ký cho tuần này.'), detailKind: '' as const, at: null, badge: null, badgeKind: null, page: 'journal', query: {},
      }] : []),
    ];
    const upcoming = activities.filter((a) => activityDisplay(a) !== 'OVERDUE');
    const shown = (upcoming.length ? upcoming : [...activities].reverse()).slice(0, 4);
    const agenda: DashboardEvent[] = shown.map((row) => ({
      id: row.id, title: row.title, startAt: row.startAt.toISOString(), endAt: row.endAt.toISOString(), place: row.location, attendance: row.attendances[0]?.status ?? null,
    }));
    const rank = { NEEDS_REVISION: 0, NOT_SUBMITTED: 1, SUBMITTED: 2, CONFIRMED: 3 };
    const tasks: DashboardTask[] = plan && mine ? requirements.map((requirement): DashboardTask => {
      const current = requirement.submissions.find((row) => row.status !== 'RECALLED');
      const status = current?.status ?? 'NOT_SUBMITTED';
      const blocked = submitBlock(plan.status, mine.status, !!mine.groupId, current?.status, requirement.closures.length > 0);
      const comment = status === 'NEEDS_REVISION' ? current?.reviewComment : null;
      return {
        title: requirement.title,
        detail: blocked ?? comment ?? '',
        detailKind: blocked ? 'block' : comment ? 'comment' : '',
        at: requirement.dueAt.toISOString(),
        badge: status, badgeKind: 'evidence', page: 'tracking', query: { item: requirement.id },
      };
    }).sort((a, b) => rank[a.badge as keyof typeof rank] - rank[b.badge as keyof typeof rank]) : [];
    const toDo = required - done;
    const result = mine?.result?.status === 'PUBLISHED' ? mine.result : null;
    const m = figures?.();
    return {
      stats: [
        { icon: 'calendar', label: t('Hoạt động sắp tới'), value: two(upcoming.length), hint: t('Trong lịch của nhóm') },
        { icon: 'file', label: t('Hồ sơ cần nộp'), value: two(toDo), hint: t('Trên tổng số {count} hạng mục', { count: required }) },
        { icon: 'message', label: t('Nhận xét'), value: two(feedbacks), hint: t('Từ người hướng dẫn') },
        { icon: 'award', label: t('Kết quả'), value: result ? formatScore(Number(result.finalScore)) : '—', hint: result?.gradeLevel.label ?? t('Chưa công bố') },
      ],
      recent: await this.messages(),
      quick: [
        { page: 'tracking', title: t('Nộp minh chứng'), hint: t('{count} hạng mục cần nộp', { count: toDo }) },
        { page: 'schedule', title: t('Lịch hoạt động'), hint: t('Xem lịch của nhóm') },
        { page: 'feedback', title: t('Nhận xét'), hint: t('Xem góp ý của thầy cô') },
        { page: 'evaluation', title: t('Kết quả'), hint: t('Xem điểm và xếp loại') },
      ],
      // Group-wide figures would say nothing about this student.
      progress: m ? [m.evidence, m.journals, m.activities] : [],
      tasks: [...journal, ...tasks],
      agenda,
    };
  }

  private async logs(where: Prisma.AuditLogWhereInput) {
    const rows = await this.db.auditLog.findMany({ where, include: { actor: person }, orderBy: { id: 'desc' }, take: 5 });
    return rows.map((log) => ({ text: render(log.label, log.params), at: log.createdAt.toISOString(), source: nameOrNull(log.actor) ?? t('Hệ thống'), page: null, query: {} }));
  }
  private async messages() {
    const rows = await this.db.notificationRecipient.findMany({
      where: { userId: currentUser().id }, include: { notification: { include: { sender: person } } }, orderBy: { notification: { sentAt: 'desc' } }, take: 5,
    });
    return rows.map(({ notification: n }) => ({ text: textOf(n).title, at: n.sentAt!.toISOString(), source: nameOrNull(n.sender) ?? t('Hệ thống'), ...linkOf(n) }));
  }
}
