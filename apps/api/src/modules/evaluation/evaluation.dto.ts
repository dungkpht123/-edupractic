import { IsObject, IsOptional } from 'class-validator';
import { ExportQuery, ListQuery, OptionalOneOf, OptionalRefId, OptionalText, ReasonDto, RefIds } from '../../common/dto.ts';
import { SupervisorKind } from '../../generated/prisma/enums.ts';

export class ScoresDto {
  /** Criterion id to score. An empty value means "not scored yet". */
  @IsObject() scores: Record<string, unknown> = {};
  @OptionalText() comment: string | null = null;
  /** The `version` this was typed over. Without it nothing is compared. */
  @OptionalText(40) version?: string | null;
  /** Super Admin chooses the side. Other roles ignore this and keep their own. */
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
export class EvaluationKindQuery {
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
/** Without a list, every result that is ready and not held is published. */
export class PublishDto {
  @IsOptional() @RefIds('Vui lòng chọn ít nhất một sinh viên.') enrollmentIds?: string[];
}
export class HoldDto extends ReasonDto {
  @RefIds('Vui lòng chọn ít nhất một sinh viên.') enrollmentIds: string[];
}
const states = ['NOT_STARTED', 'DRAFT', 'SUBMITTED', 'WAITING', 'READY', 'HELD', 'PUBLISHED'] as const;
export class EvaluationsQuery extends ListQuery {
  @OptionalOneOf(states) status?: (typeof states)[number];
  @OptionalRefId() groupId?: string;
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
export class EvaluationsExportQuery extends ExportQuery {
  @OptionalOneOf(states) status?: (typeof states)[number];
  @OptionalRefId() groupId?: string;
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
const results = ['NONE', 'AGGREGATED', 'HELD', 'PUBLISHED'] as const;
export class ResultsQuery extends ListQuery {
  @OptionalOneOf(results) status?: (typeof results)[number];
}
export class ResultsExportQuery extends ExportQuery {
  @OptionalOneOf(results) status?: (typeof results)[number];
}
