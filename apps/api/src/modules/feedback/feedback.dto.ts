import { ExportQuery, ListQuery, OptionalOneOf, OptionalRefId, Text } from '../../common/dto.ts';
import { FeedbackStatus, SupervisorKind } from '../../generated/prisma/enums.ts';

export class FeedbackDto {
  @Text('nội dung nhận xét') content: string;
  @OptionalRefId() activityId: string | null = null;
  /** Super Admin chooses the side. Other roles ignore this and keep their own. */
  @OptionalOneOf(SupervisorKind) authorKind?: SupervisorKind | null = null;
}
export class FeedbackQuery extends ListQuery {
  @OptionalOneOf(FeedbackStatus) status?: FeedbackStatus;
  @OptionalOneOf(SupervisorKind) authorKind?: SupervisorKind;
}
export class FeedbackExportQuery extends ExportQuery {
  @OptionalOneOf(FeedbackStatus) status?: FeedbackStatus;
  @OptionalOneOf(SupervisorKind) authorKind?: SupervisorKind;
}
