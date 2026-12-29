import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsOptional } from 'class-validator';
import { Email, ExportQuery, ListQuery, OptionalDay, OptionalOneOf, OptionalRefId, OptionalText, Text, Username } from '../../common/dto.ts';
import { Role, UserStatus } from '../../generated/prisma/enums.ts';

const Roles = () =>
  applyDecorators(
    Transform(({ value }) => (Array.isArray(value) ? [...new Set(value)] : value)), IsArray(), IsIn(Object.values(Role), { each: true }),
  );

/** Contact details and name, the same for every kind of person. */
export class ContactDto {
  @Email() email: string | null = null;
  @OptionalText(20) phone: string | null = null;
}
export class PersonDto extends ContactDto {
  @Text('họ và tên', 120) fullName: string;
}
export class RolesDto {
  @Roles() roles: Role[];
}
export class UpdateUserDto extends PersonDto {
  /** Left out when only the person's details change. */
  @IsOptional() @Roles() roles?: Role[];
}
export class CreateUserDto extends PersonDto {
  @Username() username: string;
  @Roles() roles: Role[];
}
export class UsersQuery extends ListQuery {
  @OptionalOneOf(Role) role?: Role;
  @OptionalOneOf(UserStatus) status?: UserStatus;
}
export class UsersExportQuery extends ExportQuery {
  @OptionalOneOf(Role) role?: Role;
  @OptionalOneOf(UserStatus) status?: UserStatus;
}
export class AuditQuery extends ListQuery {
  @OptionalRefId() actorId?: string;
  @OptionalText(40) entityType: string | null = null;
  @OptionalText(60) action: string | null = null;
  @OptionalDay() from: Date | null = null;
  @OptionalDay() to: Date | null = null;
}
export class AuditExportQuery extends ExportQuery {
  @OptionalRefId() actorId?: string;
  @OptionalText(40) entityType: string | null = null;
  @OptionalText(60) action: string | null = null;
  @OptionalDay() from: Date | null = null;
  @OptionalDay() to: Date | null = null;
}
