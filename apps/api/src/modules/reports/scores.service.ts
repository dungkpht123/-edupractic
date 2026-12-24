import { Injectable } from '@nestjs/common';
import type { CohortScores, ScoreBoard, ScoreRow, ScoreSummary } from '@edupractic/contract';
import { matching, page } from '../../common/list.ts';
import { letterFor, letterScale } from '../../common/score.ts';
import { deliver } from '../../common/table-file.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { active } from '../../db/rows.ts';
import type { ScoresExportQuery, ScoresQuery } from './reports.dto.ts';

/** Stands for a class without a cohort, or a student without a score. */
const NONE = 'NONE';
type Filters = Pick<ScoresQuery, 'cohort' | 'academicYearId' | 'semester' | 'majorId' | 'letter'>;
const searchable = (row: ScoreRow) => [row.studentCode, row.fullName, row.className];

/** With two decimals, summed in whole hundredths. */
const averageOf = (values: number[]) => (values.length ? Math.round(values.reduce((total, value) => total + Math.round(value * 100), 0) / values.length) / 100 : null);

function summaryOf(rows: ScoreRow[]): ScoreSummary {
  const scores = rows.flatMap((row) => row.finalScore ?? []);
  return {
    students: rows.length, graded: scores.length, averageScore: averageOf(scores), averagePoint: averageOf(rows.flatMap((row) => row.point ?? [])),
    letters: letterScale.map(({ label }) => ({ label, count: rows.filter((row) => row.letter === label).length })),
  };
}

/** The scores of whole cohorts, over every plan that has been published. Only published results show a score. */
@Injectable()
export class ScoresService {
  constructor(private readonly db: PrismaService) {}

  async read(query: ScoresQuery): Promise<ScoreBoard> {
    const { all, own, listed } = await this.rows(query);
    const cohorts = [...new Set(all.map((row) => row.cohort ?? NONE))]
      .sort((a, b) => Number(a === NONE) - Number(b === NONE) || b.localeCompare(a, 'vi', { numeric: true }))
      .map<CohortScores>((cohort) => ({ cohort, ...summaryOf(all.filter((row) => (row.cohort ?? NONE) === cohort)) }));
    return { ...page(query, listed, searchable), scale: letterScale, cohorts, summary: summaryOf(own) };
  }

  async exportScores(query: ScoresExportQuery) {
    const rows = matching(query, (await this.rows(query)).listed, searchable);
    const cohort = query.cohort && query.cohort !== NONE ? query.cohort : '';
    return deliver(this.db, {
      title: cohort ? `Bảng điểm khóa ${cohort}` : 'Bảng điểm toàn khóa', kind: 'Bảng điểm toàn khóa', fileName: 'Bang-diem-toan-khoa', format: query.format,
      filter: [cohort, query.letter ?? '', query.search ?? ''].filter(Boolean).join(' · '),
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Lớp', kind: 'text' }, { header: 'Khóa', kind: 'text' }, { header: 'Ngành', kind: 'text' },
        { header: 'Đợt', kind: 'text' }, { header: 'Điểm giảng viên', kind: 'score' }, { header: 'Điểm cơ sở', kind: 'score' }, { header: 'Điểm cuối', kind: 'score' },
        { header: 'Điểm chữ', kind: 'text' }, { header: 'Thang 4', kind: 'score' }, { header: 'Xếp loại', kind: 'text' },
      ],
      rows: rows.map((row) => [
        row.studentCode, row.fullName, row.className, row.cohort, row.majorName, row.planCode, row.lecturerScore, row.mentorScore, row.finalScore, row.letter, row.point, row.gradeLabel,
      ]),
    });
  }

  /** all = every cohort, own = the chosen cohort, listed = also narrowed to one letter. */
  private async rows({ cohort, academicYearId, semester, majorId, letter }: Filters) {
    const enrollments = await this.db.enrollment.findMany({
      where: {
        ...active, plan: { status: { in: ['PUBLISHED', 'CLOSED'] }, academicYearId: academicYearId ?? undefined, semester: semester ?? undefined },
        student: majorId ? { studentClass: { majorId } } : undefined,
      },
      select: {
        id: true, plan: { select: { code: true } }, result: { include: { gradeLevel: { select: { label: true } } } },
        student: { select: { studentCode: true, user: { select: { fullName: true } }, studentClass: { select: { name: true, cohort: true, major: { select: { name: true } } } } } },
      },
      orderBy: [{ student: { studentCode: 'asc' } }, { plan: { startDate: 'asc' } }],
    });
    const all = enrollments.map<ScoreRow>(({ id, plan, student, result }) => {
      const shown = result?.status === 'PUBLISHED' ? result : null;
      const scoreOf = (value: { toString(): string } | null | undefined) => (value == null ? null : Number(value));
      const finalScore = scoreOf(shown?.finalScore);
      return {
        enrollmentId: id, studentCode: student.studentCode, fullName: student.user.fullName, className: student.studentClass.name, cohort: student.studentClass.cohort,
        majorName: student.studentClass.major.name, planCode: plan.code, lecturerScore: scoreOf(shown?.lecturerScore), mentorScore: scoreOf(shown?.mentorScore),
        finalScore, ...(finalScore === null ? { letter: null, point: null } : letterFor(finalScore)), gradeLabel: shown?.gradeLevel.label ?? null,
      };
    });
    const own = cohort ? all.filter((row) => (row.cohort ?? NONE) === cohort) : all;
    return { all, own, listed: letter ? own.filter((row) => (row.letter ?? NONE) === letter) : own };
  }
}
