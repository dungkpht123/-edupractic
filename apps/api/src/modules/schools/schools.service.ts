import { Injectable } from '@nestjs/common';
import type { HostSchoolDetail, HostSchoolRow, Items, Paged, PlanSchoolRow } from '@edupractic/contract';
import { statusCell } from '../../common/cells.ts';
import { currentUser } from '../../common/context.ts';
import { duplicate, fail, found, rule, stateChanged } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { ExportQuery } from '../../common/dto.ts';
import { matching, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { placedAt, placedBySchool } from '../../db/figures.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { getPlan, lockPlan, openPlans, working } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { PlanStatus } from '../../generated/prisma/enums.ts';
import { mentorInclude, mentorRow } from '../people/mentor-row.ts';
import type { AddReceptionDto, HostSchoolDto, ReceptionDto, SchoolsExportQuery, SchoolsQuery } from './schools.dto.ts';

const withPlanCount = { _count: { select: { plans: { where: { status: 'CONFIRMED' } } } } } satisfies Prisma.HostSchoolInclude;
const schoolRow = ({ _count, ...s }: Prisma.HostSchoolGetPayload<{ include: typeof withPlanCount }>): HostSchoolRow => ({
  id: s.id, code: s.code, name: s.name, address: s.address, contactName: s.contactName, contactPhone: s.contactPhone, contactEmail: s.contactEmail,
  receptionConditions: s.receptionConditions, isActive: s.isActive, planCount: _count.plans,
});

@Injectable()
export class SchoolsService {
  constructor(private readonly db: PrismaService) {}

  // Directory ------------------------------------------------------------------
  async list(query: SchoolsQuery): Promise<Paged<HostSchoolRow>> {
    const rows = await this.db.hostSchool.findMany({
      where: query.notInPlan ? { isActive: true, plans: { none: { planId: query.notInPlan } } } : {}, include: withPlanCount, orderBy: { code: 'asc' },
    });
    return page(query, rows.map(schoolRow), (s) => [s.code, s.name, s.address, s.contactName]);
  }

  async exportList(query: SchoolsExportQuery) {
    const rows = await this.db.hostSchool.findMany({
      where: query.notInPlan ? { isActive: true, plans: { none: { planId: query.notInPlan } } } : {}, include: withPlanCount, orderBy: { code: 'asc' },
    });
    const picked = pickRows(query, matching(query, rows.map(schoolRow), (row) => [row.code, row.name, row.address, row.contactName]), (row) => row.id);
    return deliver(this.db, {
      title: 'Cơ sở tiếp nhận', kind: 'Cơ sở', fileName: 'Co-so', format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã cơ sở', kind: 'text' }, { header: 'Tên cơ sở', kind: 'text' }, { header: 'Địa chỉ', kind: 'text' },
        { header: 'Đầu mối', kind: 'text' }, { header: 'Điện thoại', kind: 'text' }, { header: 'Số đợt', kind: 'int' },
      ],
      rows: picked.map((row) => [row.code, row.name, row.address, row.contactName, row.contactPhone, row.planCount]),
    });
  }

  async detail(id: string): Promise<HostSchoolDetail> {
    const school = found(await this.db.hostSchool.findUnique({
      where: { id },
      include: { ...withPlanCount, mentors: { include: mentorInclude }, plans: { include: { plan: true }, orderBy: { plan: { startDate: 'desc' } } } },
    }));
    const placed = await placedBySchool(this.db, { delegation: { hostSchoolId: id } });
    return {
      ...schoolRow(school), mentors: school.mentors.map(mentorRow),
      history: school.plans.map(({ plan, quota, status }) => ({ planId: plan.id, planCode: plan.code, planName: plan.name, quota, placed: placed(plan.id, id), status })),
    };
  }

  save(dto: HostSchoolDto, id?: string) {
    return this.db.write(async (tx) => {
      if (id) found(await tx.hostSchool.findUnique({ where: { id } }));
      if (await tx.hostSchool.findFirst({ where: { code: dto.code, id: { not: id } } })) duplicate(t('Mã cơ sở {code} đã tồn tại.', { code: dto.code }));
      if (id) {
        await tx.hostSchool.update({ where: { id }, data: dto });
        await audit(tx, 'school.update', stored('Cập nhật cơ sở tiếp nhận {name}', { name: dto.name }), { entityId: id });
      } else {
        const school = await tx.hostSchool.create({ data: dto });
        await audit(tx, 'school.create', stored('Thêm cơ sở tiếp nhận {name}', { name: dto.name }), { entityId: school.id });
      }
    });
  }

  // Schools in one plan --------------------------------------------------------
  async receptions(planId: string): Promise<Items<PlanSchoolRow>> {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.planHostSchool.findMany({ where: { planId: plan.id }, include: { hostSchool: true }, orderBy: { hostSchool: { code: 'asc' } } });
    const placed = await placedBySchool(this.db, { planId: plan.id });
    return {
      data: rows.map(({ hostSchool: s, quota, status, note }) => {
        const count = placed(plan.id, s.id);
        return { hostSchoolId: s.id, code: s.code, name: s.name, address: s.address, quota, placed: count, remaining: quota - count, status, note };
      }),
    };
  }

  async exportReceptions(planId: string, query: ExportQuery) {
    const plan = await getPlan(this.db, planId);
    const { data } = await this.receptions(plan.id);
    const picked = pickRows(query, matching(query, data, (row) => [row.code, row.name, row.address, row.note]), (row) => row.hostSchoolId);
    return deliver(this.db, {
      title: `Chỉ tiêu ${plan.code}`, kind: 'Chỉ tiêu', fileName: 'Chi-tieu', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã cơ sở', kind: 'text' }, { header: 'Tên cơ sở', kind: 'text' }, { header: 'Chỉ tiêu', kind: 'int' },
        { header: 'Đã xếp', kind: 'int' }, { header: 'Còn trống', kind: 'int' }, { header: 'Trạng thái', kind: 'text' },
      ],
      rows: picked.map((row) => [row.code, row.name, row.quota, row.placed, row.remaining, statusCell('reception', row.status)]),
    });
  }

  addReception(planId: string, { hostSchoolId, quota, note }: AddReceptionDto) {
    return this.db.write(async (tx) => {
      const plan = await lockPlan(tx, planId, openPlans);
      const school = found(await tx.hostSchool.findUnique({ where: { id: hostSchoolId } }));
      if (!school.isActive) rule(t('Cơ sở này đã ngừng hợp tác.'));
      if (await tx.planHostSchool.findUnique({ where: { planId_hostSchoolId: { planId, hostSchoolId } } })) duplicate(t('Cơ sở này đã có trong đợt.'));
      await tx.planHostSchool.create({ data: { planId, hostSchoolId, quota, note } });
      await audit(tx, 'reception.add', stored('Thêm {school} vào {plan}', { school: school.name, plan: plan.name }), { planId, entityId: hostSchoolId, after: { quota } });
    });
  }

  updateReception(planId: string, hostSchoolId: string, { quota, note }: ReceptionDto) {
    return this.db.write(async (tx) => {
      const reception = await this.lock(tx, planId, hostSchoolId, openPlans);
      const placed = await placedAt(tx, planId, hostSchoolId);
      if (quota < placed) fail(409, 'QUOTA_EXCEEDED', t('Đã xếp {placed} sinh viên nên không thể hạ chỉ tiêu xuống {quota}.', { placed, quota }));
      await tx.planHostSchool.update({ where: { planId_hostSchoolId: { planId, hostSchoolId } }, data: { quota, note } });
      await audit(tx, 'reception.update', stored('Cập nhật chỉ tiêu của {school}', { school: reception.hostSchool.name }), {
        planId, entityId: hostSchoolId, before: { quota: reception.quota }, after: { quota },
      });
    });
  }

  removeReception(planId: string, hostSchoolId: string) {
    return this.db.write(async (tx) => {
      const { hostSchool } = await this.lock(tx, planId, hostSchoolId, openPlans);
      if (await tx.delegation.findFirst({ where: { planId, hostSchoolId } })) rule(t('Cơ sở đã có đoàn nên không thể gỡ khỏi đợt.'));
      await tx.planHostSchool.delete({ where: { planId_hostSchoolId: { planId, hostSchoolId } } });
      await audit(tx, 'reception.remove', stored('Gỡ {school} khỏi đợt', { school: hostSchool.name }), { planId, entityId: hostSchoolId });
    });
  }

  confirm(planId: string, hostSchoolId: string) {
    return this.db.write(async (tx) => {
      const { status, quota, hostSchool } = await this.lock(tx, planId, hostSchoolId, working);
      if (status === 'CONFIRMED') stateChanged();
      await tx.planHostSchool.update({
        where: { planId_hostSchoolId: { planId, hostSchoolId } }, data: { status: 'CONFIRMED', confirmedById: currentUser().id, confirmedAt: new Date() },
      });
      await audit(tx, 'reception.confirm', stored('{school} xác nhận tiếp nhận {quota} sinh viên', { school: hostSchool.name, quota }), { planId, entityId: hostSchoolId });
    });
  }

  decline(planId: string, hostSchoolId: string) {
    return this.db.write(async (tx) => {
      const { status, hostSchool } = await this.lock(tx, planId, hostSchoolId, working);
      if (await placedAt(tx, planId, hostSchoolId)) rule(t('Còn sinh viên tại cơ sở này. Hãy chuyển nhóm trước khi ghi nhận từ chối.'));
      if (status === 'DECLINED') stateChanged();
      await tx.planHostSchool.update({
        where: { planId_hostSchoolId: { planId, hostSchoolId } }, data: { status: 'DECLINED', confirmedById: null, confirmedAt: null },
      });
      await audit(tx, 'reception.decline', stored('{school} từ chối tiếp nhận', { school: hostSchool.name }), { planId, entityId: hostSchoolId });
    });
  }

  private async lock(tx: Db, planId: string, hostSchoolId: string, allowed: PlanStatus[]) {
    await lockPlan(tx, planId, allowed);
    return lockReception(tx, planId, hostSchoolId);
  }
}

/** Everything that changes or fills the quota takes this lock, so two requests cannot both use the last place (BR-05). */
export async function lockReception(tx: Db, planId: string, hostSchoolId: string) {
  await tx.$queryRaw`SELECT quota FROM plan_host_schools WHERE plan_id = ${planId}::uuid AND host_school_id = ${hostSchoolId}::uuid FOR UPDATE`;
  return found(await tx.planHostSchool.findUnique({ where: { planId_hostSchoolId: { planId, hostSchoolId } }, include: { hostSchool: true } }));
}
