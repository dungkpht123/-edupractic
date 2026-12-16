import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { Email, ExportQuery, Flag, ListQuery, OptionalRefId, OptionalText, RefId, Text } from '../../common/dto.ts';
import { t } from '../../common/i18n.ts';

export class HostSchoolDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value)) @Text('mã cơ sở', 20) code: string;
  @Text('tên cơ sở', 200) name: string;
  @Text('địa chỉ', 300) address: string;
  @OptionalText(120) contactName: string | null = null;
  @OptionalText(20) contactPhone: string | null = null;
  @Email() contactEmail: string | null = null;
  @OptionalText() receptionConditions: string | null = null;
  @Flag() isActive: boolean = true;
}
export class SchoolsQuery extends ListQuery {
  /** Leaves out schools that are already in this plan and schools that stopped taking part. */
  @OptionalRefId() notInPlan?: string;
}
export class SchoolsExportQuery extends ExportQuery {
  @OptionalRefId() notInPlan?: string;
}

const quotaMessage = { message: () => t('Chỉ tiêu phải là số nguyên lớn hơn 0.') };
export class ReceptionDto {
  @Transform(({ value }) => Number(value)) @IsInt(quotaMessage) @Min(1, quotaMessage) @Max(10_000) quota: number;
  @OptionalText(1000) note: string | null = null;
}
export class AddReceptionDto extends ReceptionDto {
  @RefId('cơ sở tiếp nhận') hostSchoolId: string;
}
