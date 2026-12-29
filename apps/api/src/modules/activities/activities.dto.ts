import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { ExportQuery, ListQuery, Moment, OneOf, OptionalOneOf, OptionalRefId, OptionalText, ReasonDto, RefId, RefIds, Text } from '../../common/dto.ts';
import { t } from '../../common/i18n.ts';
import { AttendanceStatus } from '../../generated/prisma/enums.ts';

/** `reason` is needed when a published activity moves to another time. */
export class ActivityDto extends ReasonDto {
  @Text('nội dung hoạt động', 200) title: string;
  @OptionalText() description: string | null = null;
  @OptionalText(200) location: string | null = null;
  @Moment('giờ bắt đầu') startAt: Date;
  @Moment('giờ kết thúc') endAt: Date;
}
export class CreateActivityDto extends ActivityDto {
  /** One activity is created for each group. */
  @RefIds('Vui lòng chọn ít nhất một nhóm.') groupIds: string[];
}

const displays = ['UPCOMING', 'ONGOING', 'OVERDUE', 'COMPLETED', 'CANCELLED'] as const;
export class ActivitiesQuery extends ListQuery {
  @OptionalRefId() groupId?: string;
  @OptionalOneOf(displays) status?: (typeof displays)[number];
}
export class ActivitiesExportQuery extends ExportQuery {
  @OptionalRefId() groupId?: string;
  @OptionalOneOf(displays) status?: (typeof displays)[number];
}

class AttendanceItemDto {
  @RefId('sinh viên') enrollmentId: string;
  @OneOf(AttendanceStatus, 'tình trạng điểm danh') status: AttendanceStatus;
  @OptionalText(500) note: string | null = null;
  /** The `recordedAt` this was marked over. Without it nothing is compared. */
  @OptionalText(40) seenAt?: string | null;
}
export class AttendanceDto {
  @IsArray() @ArrayNotEmpty({ message: () => t('Vui lòng điểm danh ít nhất một sinh viên.') }) @ArrayMaxSize(500)
  @ValidateNested({ each: true }) @Type(() => AttendanceItemDto) items: AttendanceItemDto[];
}
