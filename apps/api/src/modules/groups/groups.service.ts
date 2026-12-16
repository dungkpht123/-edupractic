import { Injectable } from '@nestjs/common';
import type { DelegationRow, GroupDetail, GroupRow, Items } from '@edupractic/contract';
import { acts } from '../../common/context.ts';
import { needReason } from '../../common/dto.ts';
import { duplicate, fail, found, notFound, rule } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { ExportQuery } from '../../common/dto.ts';
import { matching, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { placedAt, placedBySchool } from '../../db/figures.ts';
import { audit, notify } from '../../db/log.ts';
import { recordStay } from '../../db/membership.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { enrollmentDisplay, groupInclude, groupRow } from '../../db/rows.ts';
import { getGroup, getPlan, groupScope, lockEnrollments, lockPlan, working } from '../../db/scope.ts';
import { lockReception } from '../schools/schools.service.ts';
import type { CreateDelegationDto, DelegationDto, GroupDto, MembersDto } from './groups.dto.ts';

/** Delegations go to one school each, groups split a delegation between supervisors. */
@Injectable()
export class GroupsService {
  constructor(private readonly db: PrismaService) {}

  // Delegations ----------------------------------------------------------------
  async delegations(planId: string): Promise<Items<DelegationRow>> {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.delegation.findMany({
      where: { planId: plan.id }, orderBy: { code: 'asc' },
      include: { planHostSchool: { include: { hostSchool: true } }, groups: { include: groupInclude, orderBy: { name: 'asc' } } },
    });
    const placed = await placedBySchool(this.db, { planId: plan.id });
    return {
      data: rows.map(({ id, code, hostSchoolId, planHostSchool, groups }) => ({
        id, code, hostSchoolId, hostSchoolName: planHostSchool.hostSchool.name, quota: planHostSchool.quota, placed: placed(plan.id, hostSchoolId), groups: groups.map(groupRow),
      })),
    };
  }

  createDelegation(planId: string, { code, hostSchoolId }: CreateDelegationDto) {
    return this.db.write(async (tx) => {
      await lockPlan(tx, planId, working);
      const reception = await lockReception(tx, planId, hostSchoolId);
      if (reception.status !== 'CONFIRMED') rule(t('Cơ sở này chưa xác nhận tiếp nhận.'));
      await this.checkCode(tx, planId, code);
      const { id } = await tx.delegation.create({ data: { planId, hostSchoolId, code } });
      await audit(tx, 'delegation.create', stored('Lập đoàn {code} đến {school}', { code, school: reception.hostSchool.name }), { planId, entityId: id });
    });
  }

  updateDelegation(id: string, { code }: DelegationDto) {
    return this.db.write(async (tx) => {
      const { planId, code: before } = await this.openDelegation(tx, id);
      await this.checkCode(tx, planId, code, id);
      await tx.delegation.update({ where: { id }, data: { code } });
      await audit(tx, 'delegation.update', stored('Đổi mã đoàn {before} thành {code}', { before, code }), { planId, entityId: id });
    });
  }

  removeDelegation(id: string) {
    return this.db.write(async (tx) => {
      const { planId, code } = await this.openDelegation(tx, id);
      if (await tx.internshipGroup.findFirst({ where: { delegationId: id } })) rule(t('Đoàn còn nhóm nên không thể xóa.'));
      await tx.delegation.delete({ where: { id } });
      await audit(tx, 'delegation.delete', stored('Xóa đoàn {code}', { code }), { planId, entityId: id });
    });
  }

  private async openDelegation(tx: Db, id: string) {
    const delegation = found(await tx.delegation.findUnique({ where: { id } }));
    await lockPlan(tx, delegation.planId, working);
    return delegation;
  }
  private async checkCode(tx: Db, planId: string, code: string, exceptId?: string) {
    if (await tx.delegation.findFirst({ where: { planId, code, id: { not: exceptId } } })) duplicate(t('Mã đoàn {code} đã tồn tại.', { code }));
  }

  // Groups ---------------------------------------------------------------------
  async list(planId: string): Promise<Items<GroupRow>> {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.internshipGroup.findMany({ where: { AND: [{ planId: plan.id }, groupScope()] }, include: groupInclude, orderBy: { name: 'asc' } });
    return { data: rows.map(groupRow) };
  }

  async exportList(planId: string, query: ExportQuery) {
    const plan = await getPlan(this.db, planId);
    const { data } = await this.list(plan.id);
    const picked = pickRows(query, matching(query, data, (row) => [row.name, row.delegationCode, row.hostSchoolName, row.lecturerName, row.mentorName]), (row) => row.id);
    return deliver(this.db, {
      title: `Phân công ${plan.code}`, kind: 'Phân công', fileName: 'Phan-cong', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Đoàn', kind: 'text' }, { header: 'Nhóm', kind: 'text' }, { header: 'Cơ sở', kind: 'text' },
        { header: 'Giảng viên', kind: 'text' }, { header: 'Giáo viên cơ sở', kind: 'text' }, { header: 'Số sinh viên', kind: 'int' },
      ],
      rows: picked.map((row) => [row.delegationCode, row.name, row.hostSchoolName, row.lecturerName, row.mentorName, row.studentCount]),
    });
  }

  async detail(id: string): Promise<GroupDetail> {
    const group = found(await this.db.internshipGroup.findFirst({
      where: { AND: [{ id }, groupScope()] },
      include: {
        ...groupInclude,
        enrollments: { include: { plan: true, student: { include: { user: true, studentClass: true } } }, orderBy: { student: { studentCode: 'asc' } } },
      },
    }));
    return {
      ...groupRow(group),
      members: group.enrollments.map((e) => ({
        enrollmentId: e.id, studentCode: e.student.studentCode, fullName: e.student.user.fullName, className: e.student.studentClass.name, display: enrollmentDisplay(e),
        // Students do not see the contact details of their group mates.
        phone: acts('STUDENT') ? null : e.student.user.phone,
      })),
    };
  }

  create(delegationId: string, dto: GroupDto) {
    return this.db.write(async (tx) => {
      const { planId, hostSchoolId, code } = await this.openDelegation(tx, delegationId);
      await this.check(tx, dto, planId, hostSchoolId);
      const { id } = await tx.internshipGroup.create({ data: { ...dto, planId, delegationId } });
      await audit(tx, 'group.create', stored('Lập {name} thuộc đoàn {code}', { name: dto.name, code }), { planId, entityId: id, after: dto });
      return { id };
    });
  }

  update(id: string, dto: GroupDto) {
    return this.db.write(async (tx) => {
      const { planId } = await getGroup(tx, id);
      const plan = await lockPlan(tx, planId, working);
      await tx.$queryRaw`SELECT id FROM internship_groups WHERE id = ${id}::uuid FOR UPDATE`;
      const { name, lecturerId, mentorId, delegation } = await getGroup(tx, id);
      await this.check(tx, dto, planId, delegation.hostSchoolId, id);
      await tx.internshipGroup.update({ where: { id }, data: dto });
      // BR-24: open drafts move to the new supervisor, submitted work keeps its author.
      for (const [evaluatorKind, evaluatorId, previousId] of [['LECTURER', dto.lecturerId, lecturerId], ['MENTOR', dto.mentorId, mentorId]] as const) {
        if (!evaluatorId || evaluatorId === previousId) continue;
        await tx.evaluation.updateMany({ where: { evaluatorKind, status: 'DRAFT', enrollment: { groupId: id } }, data: { evaluatorId } });
        await tx.feedback.updateMany({ where: { authorKind: evaluatorKind, status: 'DRAFT', enrollment: { groupId: id } }, data: { authorId: evaluatorId } });
      }
      await audit(tx, 'group.update', stored('Cập nhật phân công {name}', { name: dto.name }), { planId, entityId: id, before: { name, lecturerId, mentorId }, after: dto });
      if (plan.status === 'PUBLISHED') {
        const added = [dto.lecturerId !== lecturerId ? dto.lecturerId : null, dto.mentorId !== mentorId ? dto.mentorId : null];
        await notify(tx, added, stored('Phân công hướng dẫn kiến tập'), stored('Bạn được phân công phụ trách {name}.', { name: dto.name }));
      }
    });
  }

  remove(id: string) {
    return this.db.write(async (tx) => {
      const { planId, name } = await getGroup(tx, id);
      await lockPlan(tx, planId, working);
      if ((await tx.enrollment.findFirst({ where: { groupId: id } })) || (await tx.activity.findFirst({ where: { groupId: id } }))) {
        rule(t('Nhóm đã có sinh viên hoặc hoạt động nên không thể xóa.'));
      }
      if ((await tx.document.findFirst({ where: { groupId: id } })) || (await tx.message.findFirst({ where: { groupId: id } }))) {
        rule(t('Nhóm đã có tài liệu hoặc tin nhắn nên không thể xóa.'));
      }
      await tx.notification.deleteMany({ where: { targetGroupId: id, status: 'DRAFT' } });
      await tx.groupMembership.deleteMany({ where: { groupId: id } });
      await tx.internshipGroup.delete({ where: { id } });
      await audit(tx, 'group.delete', stored('Xóa {name}', { name }), { planId, entityId: id });
    });
  }

  private async check(tx: Db, { name, lecturerId, mentorId }: GroupDto, planId: string, hostSchoolId: string, exceptId?: string) {
    if (await tx.internshipGroup.findFirst({ where: { planId, name, id: { not: exceptId } } })) duplicate(t('{name} đã tồn tại trong đợt.', { name }));
    if (lecturerId) found(await tx.lecturerProfile.findUnique({ where: { userId: lecturerId } }));
    if (mentorId) {
      const mentor = found(await tx.mentorProfile.findUnique({ where: { userId: mentorId } }));
      if (mentor.hostSchoolId !== hostSchoolId) rule(t('Giáo viên phụ trách phải thuộc đúng cơ sở của nhóm.'));
    }
  }

  // Members --------------------------------------------------------------------
  /** Places or moves students. Either all of them fit the quota or nobody is placed. */
  addMembers(id: string, dto: MembersDto) {
    return this.db.write(async (tx) => {
      const { planId, name, delegation } = await getGroup(tx, id);
      const plan = await lockPlan(tx, planId, working);
      const { status, quota, hostSchool } = await lockReception(tx, planId, delegation.hostSchoolId);
      if (status !== 'CONFIRMED') rule(t('Cơ sở của nhóm chưa xác nhận tiếp nhận.'));

      const ids = [...new Set(dto.enrollmentIds)];
      await lockEnrollments(tx, ids);
      const enrollments = await tx.enrollment.findMany({ where: { id: { in: ids }, planId }, include: { student: { include: { user: true } } } });
      if (enrollments.length < ids.length) notFound();
      const picked = enrollments.filter((e) => e.groupId !== id);
      if (picked.length === 0) rule(t('Vui lòng chọn ít nhất một sinh viên.'));
      const unfit = picked.find((e) => e.status !== 'CONFIRMED');
      if (unfit) rule(t('{name} chưa được xác nhận hoặc đã kết thúc.', { name: unfit.student.user.fullName }));
      const isMove = picked.some((e) => e.groupId);
      const why = isMove && plan.status === 'PUBLISHED' ? needReason(dto) : null;

      const pickedIds = picked.map((e) => e.id);
      const before = await placedAt(tx, planId, delegation.hostSchoolId);
      const at = new Date();
      for (const enrollmentId of pickedIds) await recordStay(tx, enrollmentId, id, at);
      await tx.enrollment.updateMany({ where: { id: { in: pickedIds } }, data: { groupId: id, groupedAt: at } });
      if ((await placedAt(tx, planId, delegation.hostSchoolId)) > quota) {
        const remaining = Math.max(0, quota - before);
        fail(409, 'QUOTA_EXCEEDED', t('Cơ sở chỉ tiếp nhận {quota} sinh viên, còn {remaining} chỗ. Chưa có ai được xếp.', { quota, remaining }), { remaining });
      }
      await this.handOver(tx, id, pickedIds);
      await audit(tx, 'group.members', stored('Xếp {count} sinh viên vào {name}', { count: picked.length, name }), {
        planId, entityId: id, reason: why, before: { groups: picked.map((e) => [e.id, e.groupId]) },
      });
      if (plan.status === 'PUBLISHED') {
        await notify(tx, picked.map((e) => e.studentId), stored('Bạn được xếp vào {name}', { name }), stored('Cơ sở tiếp nhận: {school}.', { school: hostSchool.name }));
      }
    });
  }

  /** BR-24: score forms still in draft go to the supervisors of the new group. */
  private async handOver(tx: Db, groupId: string, enrollmentIds: string[]) {
    const { lecturerId, mentorId } = await tx.internshipGroup.findUniqueOrThrow({ where: { id: groupId } });
    for (const [evaluatorKind, evaluatorId] of [['LECTURER', lecturerId], ['MENTOR', mentorId]] as const) {
      if (evaluatorId) await tx.evaluation.updateMany({ where: { evaluatorKind, status: 'DRAFT', enrollmentId: { in: enrollmentIds } }, data: { evaluatorId } });
    }
  }

  removeMember(id: string, enrollmentId: string) {
    return this.db.write(async (tx) => {
      const { planId, name: group } = await getGroup(tx, id);
      await lockPlan(tx, planId, working);
      await lockEnrollments(tx, [enrollmentId]);
      const enrollment = found(await tx.enrollment.findFirst({ where: { id: enrollmentId, groupId: id }, include: { student: { include: { user: true } } } }));
      if (enrollment.status !== 'CONFIRMED') rule(t('Sinh viên này đã kết thúc hoặc đã rút khỏi đợt.'));
      if (await tx.evaluation.findFirst({ where: { enrollmentId } })) rule(t('Sinh viên đã có phiếu đánh giá. Hãy dùng thao tác chuyển nhóm.'));
      await recordStay(tx, enrollmentId, null, new Date());
      await tx.enrollment.update({ where: { id: enrollmentId }, data: { groupId: null, groupedAt: null } });
      await audit(tx, 'group.remove-member', stored('Đưa {name} ra khỏi {group}', { name: enrollment.student.user.fullName, group }), { planId, entityId: id });
    });
  }
}
