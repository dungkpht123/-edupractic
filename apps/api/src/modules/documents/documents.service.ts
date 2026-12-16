import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { DocumentRow, Paged } from '@edupractic/contract';
import { currentUser } from '../../common/context.ts';
import { found, notFound, rule } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, page } from '../../common/list.ts';
import { audit, notify } from '../../db/log.ts';
import { groupPeople, participants } from '../../db/people.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { person, personName } from '../../db/rows.ts';
import { getGroup, getPlan, groupScope, isOffice, lockPlan, openPlans, planScope } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { PlanStatus } from '../../generated/prisma/enums.ts';
import { checkFile } from '../evidence/file-type.ts';
import { StorageService } from '../evidence/storage.service.ts';
import type { DocumentDto, DocumentsQuery } from './documents.dto.ts';

/** Files for the whole plan, and those of the reader's own group. */
const documentScope = (): Prisma.DocumentWhereInput =>
  isOffice() ? {} : { plan: planScope(), OR: [{ groupId: null }, { group: groupScope() }] };
/** Plans whose files the current user may change. */
const changeable = (): PlanStatus[] => (isOffice() ? openPlans : ['PUBLISHED']);
const mayRemove = ({ uploadedById }: { uploadedById: string }) => isOffice() || uploadedById === currentUser().id;

/** Forms and guides. The office hands them out to a whole plan, a supervisor to their own group (BR-30). */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async list(planId: string, query: DocumentsQuery): Promise<Paged<DocumentRow>> {
    const plan = await getPlan(this.db, planId);
    const records = await this.db.document.findMany({
      where: { AND: [{ planId: plan.id }, documentScope()] },
      include: { uploadedBy: person, group: { select: { name: true } }, requirement: { select: { title: true } } }, orderBy: [{ category: 'asc' }, { createdAt: 'desc' }],
    });
    const isOpen = changeable().includes(plan.status);
    const rows = records.map<DocumentRow>((d) => ({
      id: d.id, category: d.category, title: d.title, description: d.description, groupId: d.groupId, groupName: d.group?.name ?? null,
      requirementTitle: d.requirement?.title ?? null, originalName: d.originalName, sizeBytes: d.sizeBytes, uploadedBy: personName(d.uploadedBy), uploadedAt: d.createdAt.toISOString(),
      canRemove: isOpen && mayRemove(d),
    }));
    const data = rows.filter((row) => !query.category || row.category === query.category);
    return { ...page(query, data, (row) => [row.title, row.description, row.originalName, row.groupName, row.requirementTitle]), counts: countBy(rows, (row) => row.category) };
  }

  async create(planId: string, dto: DocumentDto, upload: Express.Multer.File | undefined) {
    const { content, originalName, mimeType } = checkFile(upload ?? rule(t('Vui lòng chọn một tệp.')));
    const { groupId, requirementId, title } = dto;
    if (!isOffice() && !groupId) rule(t('Bạn chỉ gửi tài liệu cho nhóm mình phụ trách. Vui lòng chọn nhóm.'));
    if (!isOffice() && requirementId) rule(t('Chỉ cán bộ quản lý gắn được biểu mẫu với hạng mục hồ sơ.'));
    const keys: string[] = [];
    try {
      return await this.db.write(async (tx) => {
        const plan = await lockPlan(tx, planId, changeable());
        const group = groupId ? await getGroup(tx, groupId) : null;
        if (group && group.planId !== planId) notFound();
        if (requirementId) found(await tx.evidenceRequirement.findFirst({ where: { id: requirementId, planId } }));
        const storageKey = await this.storage.save(content);
        keys.push(storageKey);
        const { id } = await tx.document.create({
          data: {
            ...dto, planId, storageKey, originalName, mimeType, sizeBytes: content.length, sha256: createHash('sha256').update(content).digest('hex'), uploadedById: currentUser().id,
          },
        });
        await audit(tx, 'document.create', stored('Tải lên tài liệu {title}', { title }), { planId, entityId: id });
        if (plan.status === 'PUBLISHED') {
          const people = group ? await groupPeople(tx, group) : await participants(tx, planId);
          await notify(tx, people.filter((one) => one !== currentUser().id), stored('Tài liệu mới: {title}', { title }), stored('{name} đã gửi tài liệu cho bạn.', { name: currentUser().fullName }));
        }
        return { id };
      });
    } catch (error) {
      // The row was rolled back, so the file would belong to nobody.
      await this.storage.remove(keys);
      throw error;
    }
  }

  async remove(id: string) {
    const key = await this.db.write(async (tx) => {
      const file = await this.read(tx, id);
      await lockPlan(tx, file.planId, changeable());
      if (!mayRemove(file)) rule(t('Chỉ người tải lên hoặc cán bộ quản lý xóa được tài liệu này.'));
      await tx.document.delete({ where: { id } });
      await audit(tx, 'document.delete', stored('Xóa tài liệu {title}', { title: file.title }), { planId: file.planId, entityId: id });
      return file.storageKey;
    });
    await this.storage.remove([key]);
  }

  async download(id: string) {
    const file = await this.read(this.db, id);
    return { content: await this.storage.open(file.storageKey), file };
  }

  private async read(db: Db, id: string) {
    return found(await db.document.findFirst({ where: { AND: [{ id }, documentScope()] } }));
  }
}
