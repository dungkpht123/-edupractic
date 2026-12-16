import { Body, Controller, Delete, Get, Patch, Post, Query } from '@nestjs/common';
import { ExportQuery, Id } from '../../common/dto.ts';
import { Access, EVERYONE, OFFICE } from '../auth/access.ts';
import { CreateDelegationDto, DelegationDto, GroupDto, MembersDto } from './groups.dto.ts';
import { GroupsService } from './groups.service.ts';

@Controller()
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Access(...OFFICE) @Get('plans/:id/delegations') delegations(@Id() id: string) { return this.groups.delegations(id); }
  @Access('MANAGER') @Post('plans/:id/delegations')
  createDelegation(@Id() id: string, @Body() dto: CreateDelegationDto) { return this.groups.createDelegation(id, dto); }
  @Access('MANAGER') @Patch('delegations/:id') updateDelegation(@Id() id: string, @Body() dto: DelegationDto) { return this.groups.updateDelegation(id, dto); }
  @Access('MANAGER') @Delete('delegations/:id') removeDelegation(@Id() id: string) { return this.groups.removeDelegation(id); }

  @Access('MANAGER') @Post('delegations/:id/groups') create(@Id() id: string, @Body() dto: GroupDto) { return this.groups.create(id, dto); }
  @Access(...EVERYONE) @Get('plans/:id/groups') list(@Id() id: string) { return this.groups.list(id); }
  @Access(...EVERYONE) @Get('plans/:id/groups/export') exportList(@Id() id: string, @Query() query: ExportQuery) { return this.groups.exportList(id, query); }
  @Access(...EVERYONE) @Get('groups/:id') detail(@Id() id: string) { return this.groups.detail(id); }
  @Access('MANAGER') @Patch('groups/:id') update(@Id() id: string, @Body() dto: GroupDto) { return this.groups.update(id, dto); }
  @Access('MANAGER') @Delete('groups/:id') remove(@Id() id: string) { return this.groups.remove(id); }
  @Access('MANAGER') @Post('groups/:id/members') addMembers(@Id() id: string, @Body() dto: MembersDto) { return this.groups.addMembers(id, dto); }
  @Access('MANAGER') @Delete('groups/:id/members/:enrollmentId')
  removeMember(@Id() id: string, @Id('enrollmentId') enrollmentId: string) { return this.groups.removeMember(id, enrollmentId); }
}
