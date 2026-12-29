import { Body, Controller, Get, HttpCode, Patch, Post, Put, Query } from '@nestjs/common';
import { Id } from '../../common/dto.ts';
import type { Role } from '../../generated/prisma/enums.ts';
import { Access, OFFICE } from '../auth/access.ts';
import { AuditExportQuery, AuditQuery, CreateUserDto, RolesDto, UpdateUserDto, UsersExportQuery, UsersQuery } from './users.dto.ts';
import { UsersService } from './users.service.ts';

const READERS: Role[] = ['ADMIN', ...OFFICE];
const EDITORS: Role[] = ['ADMIN', 'MANAGER'];

@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Access(...READERS) @Get('users') list(@Query() query: UsersQuery) { return this.users.list(query); }
  @Access(...READERS) @Get('users/export') exportUsers(@Query() query: UsersExportQuery) { return this.users.exportUsers(query); }
  @Access(...EDITORS) @Post('users') create(@Body() dto: CreateUserDto) { return this.users.create(dto); }
  @Access(...EDITORS) @Patch('users/:id') update(@Id() id: string, @Body() dto: UpdateUserDto) { return this.users.update(id, dto); }
  @Access(...EDITORS) @Put('users/:id/roles') setRoles(@Id() id: string, @Body() dto: RolesDto) { return this.users.setRoles(id, dto.roles); }
  /** The temporary password is shown in this answer only. */
  @Access(...EDITORS) @Post('users/:id/activate') @HttpCode(200) activate(@Id() id: string) { return this.users.activate(id); }
  /** The temporary password is shown in this answer only. */
  @Access(...EDITORS) @Post('users/:id/reset-password') @HttpCode(200) resetPassword(@Id() id: string) { return this.users.resetPassword(id); }
  @Access(...EDITORS) @Post('users/:id/lock') lock(@Id() id: string) { return this.users.lock(id); }
  @Access(...EDITORS) @Post('users/:id/unlock') unlock(@Id() id: string) { return this.users.unlock(id); }
  @Access(...READERS) @Get('audit-logs') auditLogs(@Query() query: AuditQuery) { return this.users.auditLogs(query); }
  @Access(...READERS) @Get('audit-logs/export') exportAudit(@Query() query: AuditExportQuery) { return this.users.exportAudit(query); }
}
