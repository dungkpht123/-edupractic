import { IsIn } from 'class-validator';
import type { CompareBy, Semester } from '@edupractic/contract';
import { ExportQuery, ListQuery, OptionalRefId } from '../../common/dto.ts';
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
