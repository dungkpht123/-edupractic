import { Body, Controller, Get, Put } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsIn, ValidateNested } from 'class-validator';
import type { Role } from '../../generated/prisma/enums.ts';
import { Access, EVERYONE } from './access.ts';
import { GrantsService } from './grants.service.ts';
import { editableRoles, permissions } from './permissions.ts';

class GrantItem {
  @IsIn(editableRoles) role: Role;
  @IsIn(permissions.map((item) => item.code)) code: string;
}
class ReplaceGrantsDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => GrantItem) grants: GrantItem[];
}

@Controller('role-permissions')
export class GrantsController {
  constructor(private readonly grants: GrantsService) {}

  @Access('ADMIN', ...EVERYONE) @Get('mine') mine() { return this.grants.mine(); }
  @Access('SUPER_ADMIN') @Get() matrix() { return this.grants.matrix(); }
  @Access('SUPER_ADMIN') @Put() replace(@Body() dto: ReplaceGrantsDto) { return this.grants.replace(dto.grants); }
}
