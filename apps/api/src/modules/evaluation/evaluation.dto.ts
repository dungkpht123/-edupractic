import { IsObject } from 'class-validator';
import { ExportQuery, ListQuery, OptionalOneOf, OptionalText, RefId, Text } from '../../common/dto.ts';

export class ScoresDto {
  /** Criterion id to score. An empty value means "not scored yet". */
  @IsObject() scores: Record<string, unknown> = {};
  @OptionalText() comment: string | null = null;
}
export class ProposalDto {
  @RefId('mức xếp loại') gradeLevelId: string;
  @Text('nhận xét tổng hợp') note: string;
}
const forms = ['NOT_STARTED', 'DRAFT', 'SUBMITTED'] as const;
export class EvaluationsQuery extends ListQuery {
  @OptionalOneOf(forms) status?: (typeof forms)[number];
}
export class EvaluationsExportQuery extends ExportQuery {
  @OptionalOneOf(forms) status?: (typeof forms)[number];
}
const results = ['NONE', 'AGGREGATED', 'PUBLISHED'] as const;
export class ResultsQuery extends ListQuery {
  @OptionalOneOf(results) status?: (typeof results)[number];
}
export class ResultsExportQuery extends ExportQuery {
  @OptionalOneOf(results) status?: (typeof results)[number];
}
