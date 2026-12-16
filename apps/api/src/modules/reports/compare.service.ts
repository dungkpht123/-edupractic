import { Injectable } from '@nestjs/common';
import type { CompareBy, CompareReport, CompareRow } from '@edupractic/contract';
import { t } from '../../common/i18n.ts';
import { matching } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { active } from '../../db/rows.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { CompareExportQuery, CompareQuery } from './reports.dto.ts';

const compared = {
  plan: { select: { id: true, code: true, _count: { select: { requirements: { where: { isMandatory: true } } } } } },
  student: { select: { studentClass: { select: { cohort: true, major: { select: { id: true, name: true, faculty: true } } } } } },
  group: { select: { delegation: { select: { planHostSchool: { select: { hostSchool: { select: { id: true, name: true } } } } } } } },
  result: { select: { status: true, finalScore: true, gradeLevel: { select: { label: true, minScore: true } } } },
  _count: { select: { submissions: { where: { status: 'CONFIRMED', requirement: { isMandatory: true } } } } },
} satisfies Prisma.EnrollmentInclude;
type Compared = Prisma.EnrollmentGetPayload<{ include: typeof compared }>;

const schoolOf = (e: Compared) => e.group?.delegation.planHostSchool.hostSchool ?? null;
/** The row a student belongs to. No id: the record does not say, and the row comes last. */
function keyOf(by: CompareBy, e: Compared): { id: string; name: string } {
  const { cohort, major } = e.student.studentClass;
  if (by === 'major') return { id: major.id, name: major.name };
  if (by === 'plan') return { id: e.plan.id, name: e.plan.code };
  if (by === 'school') return schoolOf(e) ?? { id: '', name: t('Chưa xếp cơ sở') };
  const name = by === 'cohort' ? cohort : major.faculty;
  return name ? { id: name, name } : { id: '', name: by === 'cohort' ? t('Chưa ghi khóa') : t('Chưa ghi khoa') };
}

/**
 * Figures of the whole university: every plan that has been published, students who take part.
 * Scores and grades come from published results only, so a result under review does not move the averages.
 */
@Injectable()
export class CompareService {
  constructor(private readonly db: PrismaService) {}

  async read({ by, academicYearId, semester, majorId }: Pick<CompareQuery, 'by' | 'academicYearId' | 'semester' | 'majorId'>): Promise<CompareReport> {
    const enrollments = await this.db.enrollment.findMany({
      where: {
        ...active, plan: { status: { in: ['PUBLISHED', 'CLOSED'] }, academicYearId: academicYearId ?? undefined, semester: semester ?? undefined },
        student: majorId ? { studentClass: { majorId } } : undefined,
      },
      include: compared,
    });
    const floors = new Map<string, number>();
    for (const { result } of enrollments) {
      if (result?.status === 'PUBLISHED') floors.set(result.gradeLevel.label, Math.max(floors.get(result.gradeLevel.label) ?? 0, Number(result.gradeLevel.minScore)));
    }
    const labels = [...floors.keys()].sort((a, b) => floors.get(b)! - floors.get(a)!);

    const row = (id: string, name: string, own: Compared[]): CompareRow => {
      const results = own.flatMap((e) => (e.result?.status === 'PUBLISHED' ? [e.result] : []));
      const sum = results.reduce((total, r) => total + Math.round(Number(r.finalScore) * 100), 0);
      return {
        id, name, students: own.length, graded: results.length, completed: own.filter((e) => e.status === 'COMPLETED').length,
        averageScore: results.length ? Math.round(sum / results.length) / 100 : null,
        evidenceDone: own.reduce((total, e) => total + e._count.submissions, 0), evidenceTotal: own.reduce((total, e) => total + e.plan._count.requirements, 0),
        grades: labels.map((label) => ({ label, count: results.filter((r) => r.gradeLevel.label === label).length })),
      };
    };
    const parts = new Map<string, { name: string; own: Compared[] }>();
    for (const e of enrollments) {
      const { id, name } = keyOf(by, e);
      const part = parts.get(id) ?? { name, own: [] };
      part.own.push(e);
      parts.set(id, part);
    }
    return {
      plans: new Set(enrollments.map((e) => e.planId)).size,
      schools: new Set(enrollments.flatMap((e) => schoolOf(e)?.id ?? [])).size,
      total: row('total', t('Toàn trường'), enrollments),
      data: [...parts].map(([id, { name, own }]) => row(id, name, own))
        .sort((a, b) => Number(!a.id) - Number(!b.id) || a.name.localeCompare(b.name, 'vi', { numeric: true })),
    };
  }

  async exportReport(query: CompareExportQuery) {
    const { data, total } = await this.read(query);
    const names: Record<CompareBy, string> = { cohort: 'khóa', major: 'ngành', faculty: 'khoa', school: 'cơ sở', plan: 'đợt' };
    const what = names[query.by];
    return deliver(this.db, {
      title: `So sánh kết quả theo ${what}`, kind: 'So sánh kết quả', fileName: 'So-sanh-ket-qua', format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Tên', kind: 'text' }, { header: 'Sinh viên', kind: 'int' }, { header: 'Đã có kết quả', kind: 'int' }, { header: 'Hoàn thành', kind: 'int' },
        { header: 'Điểm trung bình', kind: 'score' }, { header: 'Minh chứng', kind: 'text' }, ...total.grades.map((g) => ({ header: g.label, kind: 'int' as const })),
      ],
      rows: [...matching(query, data, (row) => [row.name]), total].map((row) => [
        row.name, row.students, row.graded, row.completed, row.averageScore, `${row.evidenceDone}/${row.evidenceTotal}`, ...row.grades.map((g) => g.count),
      ]),
    });
  }
}
