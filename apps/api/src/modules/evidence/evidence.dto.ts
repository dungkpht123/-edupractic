import { ExportQuery, ListQuery, OptionalOneOf, OptionalRefId, OptionalText } from '../../common/dto.ts';

const statuses = ['NOT_SUBMITTED', 'SUBMITTED', 'NEEDS_REVISION', 'CONFIRMED'] as const;
export class EvidenceQuery extends ListQuery {
  @OptionalOneOf(statuses) status?: (typeof statuses)[number];
  @OptionalRefId() requirementId?: string;
  /** Only what the current user can review now. */
  @OptionalText(10) mine?: string | null;
}
export class EvidenceExportQuery extends ExportQuery {
  @OptionalOneOf(statuses) status?: (typeof statuses)[number];
  @OptionalRefId() requirementId?: string;
  @OptionalText(10) mine?: string | null;
}
/** Sent as multipart/form-data together with one to five files in the field "files". */
export class SubmitDto {
  @OptionalText(2000) note: string | null = null;
}
export class ConfirmDto {
  @OptionalText(2000) comment: string | null = null;
}
