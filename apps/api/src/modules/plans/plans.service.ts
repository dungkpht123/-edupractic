import { Injectable } from '@nestjs/common';
import type { Paged, PlanDetail, PlanRow, Semester } from '@edupractic/contract';
import { dayCell } from '../../common/cells.ts';
import { duplicate, found, rule } from '../../common/errors.ts';
import { formatDate, toDay } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { matching, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { planStatusLabel } from '../../common/labels.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { person, refOrNull } from '../../db/rows.ts';
import { getPlan, groupScope, lockPlan, planScope, schoolScope } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { StorageService } from '../evidence/storage.service.ts';
import type { PlanDto, PlansExportQuery, PlansQuery } from './plans.dto.ts';

const planInclude = () => ({ academicYear: true, _count: { select: { hostSchools: { where: schoolScope() }, groups: { where: groupScope() } } } }) satisfies Prisma.InternshipPlanInclude;
const planRow = (p: Prisma.InternshipPlanGetPayload<{ include: ReturnType<typeof planInclude> }>): PlanRow => ({
  id: p.id, code: p.code, name: p.name, academicYearId: p.academicYearId, academicYear: p.academicYear.name,
  semester: p.semester as Semester | null, startDate: toDay(p.startDate), endDate: toDay(p.endDate), status: p.status,
  schoolCount: p._count.hostSchools, groupCount: p._count.groups,
});

const filterOf = (query: Pick<PlansQuery, 'status' | 'academicYearId' | 'semester'>): Prisma.InternshipPlanWhereInput =>
  ({ status: query.status ?? undefined, academicYearId: query.academicYearId ?? undefined, semester: query.semester ?? undefined });

@Injectable()
export class PlansService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async list(query: PlansQuery): Promise<Paged<PlanRow>> {
    const rows = await this.db.internshipPlan.findMany({
      where: { AND: [filterOf(query), planScope()] }, include: planInclude(), orderBy: [{ startDate: 'desc' }, { code: 'desc' }],
    });
    return page(query, rows.map(planRow), (p) => [p.code, p.name, p.academicYear]);
  }

  async exportList(query: PlansExportQuery) {
    const rows = await this.db.internshipPlan.findMany({
      where: { AND: [filterOf(query), planScope()] }, include: planInclude(), orderBy: [{ startDate: 'desc' }, { code: 'desc' }],
    });
    const picked = pickRows(query, matching(query, rows.map(planRow), (row) => [row.code, row.name, row.academicYear]), (row) => row.id);
    return deliver(this.db, {
      title: 'Danh sách kế hoạch', kind: 'Kế hoạch', fileName: 'Ke-hoach', format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã kế hoạch', kind: 'text' }, { header: 'Tên kế hoạch', kind: 'text' }, { header: 'Năm học', kind: 'text' },
        { header: 'Học kỳ', kind: 'text' }, { header: 'Bắt đầu', kind: 'text' }, { header: 'Kết thúc', kind: 'text' }, { header: 'Trạng thái', kind: 'text' },
      ],
      rows: picked.map((row) => [row.code, row.name, row.academicYear, row.semester && ['I', 'II', 'Hè'][row.semester - 1]!, dayCell(row.startDate), dayCell(row.endDate), planStatusLabel(row.status)]),
    });
  }

  async detail(id: string): Promise<PlanDetail> {
    const plan = found(await this.db.internshipPlan.findFirst({
      where: { AND: [{ id }, planScope()] }, include: { ...planInclude(), submittedBy: person, approvedBy: person },
    }));
    return {
      ...planRow(plan), objectives: plan.objectives, content: plan.content, submittedBy: refOrNull(plan.submittedBy), approvedBy: refOrNull(plan.approvedBy),
    };
  }

  create(dto: PlanDto) {
    return this.db.write(async (tx) => {
      await this.check(tx, dto);
      const { id } = await tx.internshipPlan.create({ data: dto });
      await audit(tx, 'plan.create', stored('Tạo kế hoạch {name}', { name: dto.name }), { planId: id, entityId: id });
      return { id };
    });
  }

  update(id: string, dto: PlanDto) {
    return this.db.write(async (tx) => {
      const { code, name, startDate, endDate } = await lockPlan(tx, id, ['DRAFT'], 'UPDATE');
      await this.check(tx, dto, id);
      await tx.internshipPlan.update({ where: { id }, data: dto });
      await audit(tx, 'plan.update', stored('Cập nhật kế hoạch {name}', { name: dto.name }), {
        planId: id, entityId: id, before: { code, name, startDate, endDate },
        after: { code: dto.code, name: dto.name, startDate: dto.startDate, endDate: dto.endDate },
      });
      return { id };
    });
  }

  /** A draft that nobody has reviewed yet can go, with its settings and enrollments. The audit log keeps its trail. */
  async remove(id: string) {
    const files = await this.db.write(async (tx) => {
      const { name } = await lockPlan(tx, id, ['DRAFT'], 'UPDATE');
      const where = { planId: id };
      if (await tx.planStatusHistory.findFirst({ where })) rule(t('Kế hoạch đã từng được trình duyệt nên không thể xóa.'));
      await tx.notification.deleteMany({ where: { targetPlanId: id, status: 'DRAFT' } });
      await tx.evaluationCriterion.deleteMany({ where });
      await tx.gradeLevel.deleteMany({ where });
      const documents = await tx.document.findMany({ where, select: { storageKey: true } });
      await tx.document.deleteMany({ where });
      await tx.evidenceRequirement.deleteMany({ where });
      await tx.enrollment.deleteMany({ where });
      await tx.planHostSchool.deleteMany({ where });
      await tx.internshipPlan.delete({ where: { id } });
      await audit(tx, 'plan.delete', stored('Xóa bản dự thảo {name}', { name }), { planId: id, entityId: id });
      return documents.map((row) => row.storageKey);
    });
    await this.storage.remove(files);
  }

  async history(id: string) {
    const plan = await getPlan(this.db, id);
    const rows = await this.db.planStatusHistory.findMany({ where: { planId: plan.id }, include: { actor: person }, orderBy: { createdAt: 'desc' } });
    return {
      data: rows.map((h) => ({ id: h.id, fromStatus: h.fromStatus, toStatus: h.toStatus, actor: refOrNull(h.actor)!.name, comment: h.comment, at: h.createdAt.toISOString() })),
    };
  }

  private async check(tx: Db, dto: PlanDto, exceptId?: string) {
    if (dto.endDate < dto.startDate) rule(t('Ngày kết thúc phải từ ngày bắt đầu trở đi.'));
    const year = found(await tx.academicYear.findUnique({ where: { id: dto.academicYearId } }));
    if (dto.startDate < year.startDate || dto.endDate > year.endDate) {
      rule(t('Thời gian phải nằm trong năm học {name} ({startDate} – {endDate}).', { name: year.name, startDate: formatDate(year.startDate), endDate: formatDate(year.endDate) }));
    }
    if (await tx.internshipPlan.findFirst({ where: { code: dto.code, id: { not: exceptId } } })) duplicate(t('Mã kế hoạch {code} đã tồn tại.', { code: dto.code }));
  }
}
