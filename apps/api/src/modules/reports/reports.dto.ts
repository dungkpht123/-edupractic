import { IsIn } from 'class-validator';
import type { CompareBy, HomeworkState, Semester } from '@edupractic/contract';
import { ExportQuery, ListQuery, OptionalOneOf, OptionalRefId, OptionalText } from '../../common/dto.ts';
import { letterScale } from '../../common/score.ts';
import { OptionalSemester } from '../plans/plans.dto.ts';

export class ReportsExportQuery extends ExportQuery {
  @IsIn(['summary', 'school', 'group']) part: 'summary' | 'school' | 'group' = 'summary';
}

const compareBy: CompareBy[] = ['cohort', 'major', 'faculty', 'school', 'plan'];
export class CompareQuery extends ListQuery {
  @IsIn(compareBy) by: CompareBy = 'cohort';
  @OptionalRefId() academicYearId: string | null = null;
  @OptionalSemester() semester: Semester | null = null;
  @OptionalRefId() majorId: string | null = null;
}
export class CompareExportQuery extends ExportQuery {
  @IsIn(compareBy) by: CompareBy = 'cohort';
  @OptionalRefId() academicYearId: string | null = null;
  @OptionalSemester() semester: Semester | null = null;
  @OptionalRefId() majorId: string | null = null;
}

const letters = [...letterScale.map(({ label }) => label), 'NONE'];
export class ScoresQuery extends ListQuery {
  @OptionalText(20) cohort: string | null = null;
  @OptionalRefId() academicYearId: string | null = null;
  @OptionalSemester() semester: Semester | null = null;
  @OptionalRefId() majorId: string | null = null;
  @OptionalOneOf(letters) letter: string | null = null;
}
export class ScoresExportQuery extends ExportQuery {
  @OptionalText(20) cohort: string | null = null;
  @OptionalRefId() academicYearId: string | null = null;
  @OptionalSemester() semester: Semester | null = null;
  @OptionalRefId() majorId: string | null = null;
  @OptionalOneOf(letters) letter: string | null = null;
}

const homeworkStates: HomeworkState[] = ['COMPLETE', 'MISSING', 'PENDING', 'NONE'];
export class HomeworkStatsQuery extends ListQuery {
  @OptionalRefId() academicYearId: string | null = null;
  @OptionalOneOf(homeworkStates) state: HomeworkState | null = null;
}
