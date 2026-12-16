import { Transform } from 'class-transformer';
import { OptionalRefId, ReasonDto, RefId, RefIds, Text } from '../../common/dto.ts';

export class DelegationDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value)) @Text('mã đoàn', 20) code: string;
}
export class CreateDelegationDto extends DelegationDto {
  @RefId('cơ sở tiếp nhận') hostSchoolId: string;
}
export class GroupDto {
  @Text('tên nhóm', 50) name: string;
  @OptionalRefId() lecturerId: string | null = null;
  @OptionalRefId() mentorId: string | null = null;
}
export class MembersDto extends ReasonDto {
  @RefIds('Vui lòng chọn ít nhất một sinh viên.') enrollmentIds: string[];
}
