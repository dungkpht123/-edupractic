import { IsObject } from 'class-validator';
import { ExportQuery, ListQuery, OptionalOneOf, OptionalText, RefId, Text } from '../../common/dto.ts';
import { SupervisorKind } from '../../generated/prisma/enums.ts';

export class ScoresDto {
  /** Criterion id to score. An empty value means "not scored yet". */
  @IsObject() scores: Record<string, unknown> = {};
  @OptionalText() comment: string | null = null;
  /** Super Admin chooses the side. Other roles ignore this and keep their own. */
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
export class EvaluationKindQuery {
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
export class ProposalDto {
  @RefId('mức xếp loại') gradeLevelId: string;
  @Text('nhận xét tổng hợp') note: string;
}
const forms = ['NOT_STARTED', 'DRAFT', 'SUBMITTED'] as const;
export class EvaluationsQuery extends ListQuery {
  @OptionalOneOf(forms) status?: (typeof forms)[number];
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
export class EvaluationsExportQuery extends ExportQuery {
  @OptionalOneOf(forms) status?: (typeof forms)[number];
  @OptionalOneOf(SupervisorKind) kind?: SupervisorKind;
}
const results = ['NONE', 'AGGREGATED', 'PUBLISHED'] as const;
export class ResultsQuery extends ListQuery {
  @OptionalOneOf(results) status?: (typeof results)[number];
}
export class ResultsExportQuery extends ExportQuery {
  @OptionalOneOf(results) status?: (typeof results)[number];
}
