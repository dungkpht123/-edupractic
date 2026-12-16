import { IsOptional, Matches } from 'class-validator';
import { ExportQuery, ListQuery, OptionalOneOf, RefIds } from '../../common/dto.ts';

export const enrollmentDisplays = ['PENDING', 'CONFIRMED', 'ONGOING', 'COMPLETED', 'NOT_COMPLETED', 'WITHDRAWN'] as const;

export class EnrollDto {
  @RefIds('Vui lòng chọn ít nhất một sinh viên.') studentIds: string[];
}
export class EnrollmentsQuery extends ListQuery {
  @OptionalOneOf(enrollmentDisplays) status?: (typeof enrollmentDisplays)[number];
  /** A group id, or "none" for students without a group. */
  @IsOptional() @Matches(/^(none|[0-9a-f-]{36})$/i) groupId?: string;
}
export class EnrollmentsExportQuery extends ExportQuery {
  @OptionalOneOf(enrollmentDisplays) status?: (typeof enrollmentDisplays)[number];
  @IsOptional() @Matches(/^(none|[0-9a-f-]{36})$/i) groupId?: string;
}
