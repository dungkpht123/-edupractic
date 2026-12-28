import { Injectable } from '@nestjs/common';
import type { AcademicYear, Items, Major, StudentClass } from '@edupractic/contract';
import { dayCell } from '../../common/cells.ts';
import type { ExportQuery } from '../../common/dto.ts';
import { duplicate, found, rule } from '../../common/errors.ts';
import { toDay } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { matching, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import type { AcademicYearDto, MajorDto, StudentClassDto } from './catalogs.dto.ts';

/** Shared lists. `id` is missing when a row is created. */
@Injectable()
export class CatalogsService {
  constructor(private readonly db: PrismaService) {}

  async years(): Promise<Items<AcademicYear>> {
    const rows = await this.db.academicYear.findMany({ orderBy: { startDate: 'desc' } });
    return { data: rows.map((y) => ({ ...y, startDate: toDay(y.startDate), endDate: toDay(y.endDate) })) };
  }
  saveYear(dto: AcademicYearDto, id?: string) {
    if (dto.endDate <= dto.startDate) rule(t('Ngày kết thúc phải sau ngày bắt đầu.'));
    return this.db.write(async (tx) => {
      if (id) found(await tx.academicYear.findUnique({ where: { id } }));
      if (await tx.academicYear.findFirst({ where: { name: dto.name, id: { not: id } } })) duplicate(t('Năm học này đã tồn tại.'));
      if (id) {
        const outside = { OR: [{ startDate: { lt: dto.startDate } }, { endDate: { gt: dto.endDate } }] };
        if (await tx.internshipPlan.findFirst({ where: { academicYearId: id, ...outside } })) rule(t('Đã có kế hoạch nằm ngoài khoảng thời gian mới của năm học.'));
        await tx.academicYear.update({ where: { id }, data: dto });
      } else await tx.academicYear.create({ data: dto });
      await this.log(tx, 'academic-year', dto.name, id);
    });
  }

  async majors(): Promise<Items<Major>> {
    return { data: await this.db.major.findMany({ orderBy: { code: 'asc' } }) };
  }
  saveMajor(dto: MajorDto, id?: string) {
    return this.db.write(async (tx) => {
      if (id) found(await tx.major.findUnique({ where: { id } }));
      if (await tx.major.findFirst({ where: { code: dto.code, id: { not: id } } })) duplicate(t('Mã ngành này đã tồn tại.'));
      if (id) await tx.major.update({ where: { id }, data: dto });
      else await tx.major.create({ data: dto });
      await this.log(tx, 'major', dto.name, id);
    });
  }

  async classes(): Promise<Items<StudentClass>> {
    const rows = await this.db.studentClass.findMany({ include: { major: true }, orderBy: { code: 'asc' } });
    return { data: rows.map(({ major, ...row }) => ({ ...row, majorName: major.name })) };
  }
  saveClass(dto: StudentClassDto, id?: string) {
    return this.db.write(async (tx) => {
      if (id) found(await tx.studentClass.findUnique({ where: { id } }));
      found(await tx.major.findUnique({ where: { id: dto.majorId } }));
      if (await tx.studentClass.findFirst({ where: { code: dto.code, id: { not: id } } })) duplicate(t('Mã lớp này đã tồn tại.'));
      if (id) await tx.studentClass.update({ where: { id }, data: dto });
      else await tx.studentClass.create({ data: dto });
      await this.log(tx, 'class', dto.name, id);
    });
  }

  exportYears(query: ExportQuery) { return this.exportCatalog(query, () => this.years(), 'Năm học', 'Nam-hoc', (row) => [row.name, dayCell(row.startDate), dayCell(row.endDate)], ['Năm học', 'Bắt đầu', 'Kết thúc']); }
  exportMajors(query: ExportQuery) { return this.exportCatalog(query, () => this.majors(), 'Ngành', 'Nganh', (row) => [row.code, row.name, row.faculty, row.isActive ? 'Đang đào tạo' : 'Ngừng đào tạo'], ['Mã ngành', 'Tên ngành', 'Khoa', 'Trạng thái']); }
  exportClasses(query: ExportQuery) { return this.exportCatalog(query, () => this.classes(), 'Lớp', 'Lop', (row) => [row.code, row.name, row.cohort, row.majorName, row.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'], ['Mã lớp', 'Tên lớp', 'Khóa học', 'Ngành', 'Trạng thái']); }

  private async exportCatalog<T extends { id: string; name: string }>(
    query: ExportQuery, load: () => Promise<Items<T>>, kind: string, fileName: string, values: (row: T) => (string | number | null)[], headers: string[],
  ) {
    const rows = pickRows(query, matching(query, (await load()).data, (row) => [row.name, 'code' in row ? String(row.code) : null]), (row) => row.id);
    return deliver(this.db, {
      title: kind, kind, fileName, format: query.format, filter: query.search ?? '',
      columns: headers.map((header) => ({ header, kind: 'text' as const })), rows: rows.map(values),
    });
  }

  private log(tx: Db, entity: string, name: string, id?: string) {
    return id
      ? audit(tx, `${entity}.update`, stored('Cập nhật danh mục {name}', { name }), { entityId: id })
      : audit(tx, `${entity}.create`, stored('Thêm danh mục {name}', { name }));
  }
}
