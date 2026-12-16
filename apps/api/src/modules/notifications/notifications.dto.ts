import { ExportQuery, ListQuery, OptionalOneOf, OptionalRefId, RefIds, Text } from '../../common/dto.ts';
import { NotificationStatus, Role } from '../../generated/prisma/enums.ts';

/** The three targets are combined with AND. No target at all means everyone. */
export class NotificationDto {
  @Text('tiêu đề', 200) title: string;
  @Text('nội dung') content: string;
  @OptionalOneOf(Role) targetRole: Role | null = null;
  @OptionalRefId() targetPlanId: string | null = null;
  @OptionalRefId() targetGroupId: string | null = null;
}
export class InboxQuery extends ListQuery {
  @OptionalOneOf(['UNREAD']) status?: 'UNREAD';
}
export class IdsDto {
  @RefIds('Vui lòng chọn ít nhất một thông báo.') ids: string[];
}
export class OutboxQuery extends ListQuery {
  @OptionalOneOf(NotificationStatus) status?: NotificationStatus;
}
export class OutboxExportQuery extends ExportQuery {
  @OptionalOneOf(NotificationStatus) status?: NotificationStatus;
}
