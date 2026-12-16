import { Day, ExportQuery, ListQuery, OptionalOneOf, OptionalText, Text } from '../../common/dto.ts';

export class JournalDto {
  @Day('ngày ghi nhật ký') day: Date;
  @Text('nội dung công việc') content: string;
  @OptionalText() reflection: string | null = null;
}
/** The comment is optional when an entry is confirmed or checked. */
export class ReviewDto {
  @OptionalText(2000) comment: string | null = null;
}
const statuses = ['DRAFT', 'SUBMITTED', 'NEEDS_REVISION', 'CONFIRMED'] as const;
export class JournalQuery extends ListQuery {
  @OptionalOneOf(statuses) status?: (typeof statuses)[number];
  /** Only what still waits for the current user. */
  @OptionalText(10) mine?: string | null;
}
export class JournalExportQuery extends ExportQuery {
  @OptionalOneOf(statuses) status?: (typeof statuses)[number];
  @OptionalText(10) mine?: string | null;
}
