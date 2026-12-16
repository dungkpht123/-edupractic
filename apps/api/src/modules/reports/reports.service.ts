import { Injectable } from '@nestjs/common';
import type { Items, ReportBreakdownRow, ReportSummary } from '@edupractic/contract';
import { matching, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { t } from '../../common/i18n.ts';
import { placedBySchool, readFigures } from '../../db/figures.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { nameOrNull, person } from '../../db/rows.ts';
import { enrollmentScope, getPlan, groupScope, isOffice } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { ReportsExportQuery } from './reports.dto.ts';

const groupsOf = (planId: string): Prisma.InternshipGroupWhereInput => ({ AND: [{ planId }, groupScope()] });
/** The office counts every school that takes students. A supervisor counts the schools of their own groups. */
const schoolsOf = (planId: string): Prisma.PlanHostSchoolWhereInput =>
  ({ planId, status: 'CONFIRMED', ...(isOffice() ? {} : { delegations: { some: { groups: { some: groupScope() } } } }) });

/** Figures of one plan: the whole plan for the office, their own groups for a supervisor. */
@Injectable()
export class ReportsService {
  constructor(private readonly db: PrismaService) {}

  async summary(id: string): Promise<ReportSummary> {
    const { id: planId } = await getPlan(this.db, id);
    const [figures, schools, groups, levels] = await Promise.all([
      this.figures(planId), this.db.planHostSchool.count({ where: schoolsOf(planId) }), this.db.internshipGroup.count({ where: groupsOf(planId) }),
      this.db.gradeLevel.findMany({
        where: { planId }, orderBy: { minScore: 'desc' },
        // A supervisor learns the grades when the student does.
        include: { _count: { select: { results: isOffice() ? true : { where: { status: 'PUBLISHED', enrollment: enrollmentScope() } } } } },
      }),
    ]);
    const { students, activities, profiles, journals, evidence, results } = figures();
    return { students, schools, groups, progress: [activities, profiles, journals, evidence, results], grades: levels.map((g) => ({ label: g.label, count: g._count.results })) };
  }

  async bySchool(id: string): Promise<Items<ReportBreakdownRow>> {
    const { id: planId } = await getPlan(this.db, id);
    const [figures, placed, receptions, groups] = await Promise.all([
      this.figures(planId), placedBySchool(this.db, { planId }),
      this.db.planHostSchool.findMany({ where: schoolsOf(planId), include: { hostSchool: true }, orderBy: { hostSchool: { code: 'asc' } } }),
      this.db.internshipGroup.findMany({ where: groupsOf(planId), select: { id: true, delegation: { select: { hostSchoolId: true } } } }),
    ]);
    return {
      data: receptions.map(({ hostSchoolId, hostSchool, quota }) => {
        const { students, evidence, activities, journals, results } = figures(groups.filter((g) => g.delegation.hostSchoolId === hostSchoolId).map((g) => g.id));
        const sub = t('Đã xếp {placed}/{quota} chỉ tiêu', { placed: placed(planId, hostSchoolId), quota });
        return { id: hostSchoolId, name: hostSchool.name, sub, quota, students, evidence, activities, journals, results };
      }),
    };
  }

  async byGroup(id: string): Promise<Items<ReportBreakdownRow>> {
    const { id: planId } = await getPlan(this.db, id);
    const [figures, groups] = await Promise.all([
      this.figures(planId), this.db.internshipGroup.findMany({ where: groupsOf(planId), include: { lecturer: { select: { user: person } } }, orderBy: { name: 'asc' } }),
    ]);
    return {
      data: groups.map((g) => {
        const { students, evidence, activities, journals, results } = figures([g.id]);
        return { id: g.id, name: g.name, sub: nameOrNull(g.lecturer?.user) ?? t('Chưa có giảng viên'), quota: null, students, evidence, activities, journals, results };
      }),
    };
  }

  private figures(planId: string) {
    return readFigures(this.db, planId, enrollmentScope(), groupScope());
  }

  async exportReport(id: string, query: ReportsExportQuery) {
    const plan = await getPlan(this.db, id);
    const ratio = (metric: { done: number; total: number }) => `${metric.done}/${metric.total}`;
    if (query.part === 'summary') {
      const summary = await this.summary(plan.id);
      const rows = [
        { id: 'students', name: 'Sinh viên tham gia', detail: String(summary.students), extra: '' },
        { id: 'schools', name: 'Cơ sở tiếp nhận', detail: String(summary.schools), extra: '' },
        { id: 'groups', name: 'Nhóm kiến tập', detail: String(summary.groups), extra: '' },
        ...summary.progress.map((metric) => ({ id: metric.key, name: metric.label, detail: ratio(metric), extra: '' })),
        ...summary.grades.map((grade, index) => ({ id: `grade-${index}`, name: grade.label, detail: String(grade.count), extra: 'Xếp loại' })),
      ];
      const picked = pickRows(query, matching(query, rows, (row) => [row.name, row.detail, row.extra]), (row) => row.id);
      return deliver(this.db, {
        title: `Báo cáo ${plan.code}`, kind: 'Báo cáo', fileName: 'Bao-cao', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
        columns: [{ header: 'Mục', kind: 'text' }, { header: 'Số liệu', kind: 'text' }, { header: 'Ghi chú', kind: 'text' }],
        rows: picked.map((row) => [row.name, row.detail, row.extra]),
      });
    }
    const source = query.part === 'school' ? await this.bySchool(plan.id) : await this.byGroup(plan.id);
    const picked = pickRows(query, matching(query, source.data, (row) => [row.name, row.sub]), (row) => row.id);
    const title = query.part === 'school' ? `Báo cáo theo cơ sở ${plan.code}` : `Báo cáo theo nhóm ${plan.code}`;
    return deliver(this.db, {
      title, kind: 'Báo cáo', fileName: query.part === 'school' ? 'Bao-cao-co-so' : 'Bao-cao-nhom', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Tên', kind: 'text' }, { header: 'Ghi chú', kind: 'text' }, { header: 'Sinh viên', kind: 'int' }, { header: 'Chỉ tiêu', kind: 'int' },
        { header: 'Hoạt động', kind: 'text' }, { header: 'Nhật ký', kind: 'text' }, { header: 'Minh chứng', kind: 'text' }, { header: 'Kết quả', kind: 'text' },
      ],
      rows: picked.map((row) => [row.name, row.sub, row.students, row.quota, ratio(row.activities), ratio(row.journals), ratio(row.evidence), ratio(row.results)]),
    });
  }
}
