import { Body, Controller, Delete, Get, Patch, Post, Query } from '@nestjs/common';
import { ExportQuery, Id } from '../../common/dto.ts';
import { Access, OFFICE } from '../auth/access.ts';
import { AddReceptionDto, HostSchoolDto, ReceptionDto, SchoolsExportQuery, SchoolsQuery } from './schools.dto.ts';
import { SchoolsService } from './schools.service.ts';

@Controller()
export class SchoolsController {
  constructor(private readonly schools: SchoolsService) {}

  @Access(...OFFICE) @Get('host-schools') list(@Query() query: SchoolsQuery) { return this.schools.list(query); }
  @Access(...OFFICE) @Get('host-schools/export') exportList(@Query() query: SchoolsExportQuery) { return this.schools.exportList(query); }
  @Access('MANAGER') @Post('host-schools') create(@Body() dto: HostSchoolDto) { return this.schools.save(dto); }
  @Access(...OFFICE) @Get('host-schools/:id') detail(@Id() id: string) { return this.schools.detail(id); }
  @Access('MANAGER') @Patch('host-schools/:id') update(@Id() id: string, @Body() dto: HostSchoolDto) { return this.schools.save(dto, id); }

  @Access(...OFFICE) @Get('plans/:id/host-schools') receptions(@Id() id: string) { return this.schools.receptions(id); }
  @Access(...OFFICE) @Get('plans/:id/host-schools/export') exportReceptions(@Id() id: string, @Query() query: ExportQuery) { return this.schools.exportReceptions(id, query); }
  @Access('MANAGER') @Post('plans/:id/host-schools') add(@Id() id: string, @Body() dto: AddReceptionDto) { return this.schools.addReception(id, dto); }
  @Access('MANAGER') @Patch('plans/:id/host-schools/:schoolId')
  updateReception(@Id() id: string, @Id('schoolId') schoolId: string, @Body() dto: ReceptionDto) { return this.schools.updateReception(id, schoolId, dto); }
  @Access('MANAGER') @Delete('plans/:id/host-schools/:schoolId')
  remove(@Id() id: string, @Id('schoolId') schoolId: string) { return this.schools.removeReception(id, schoolId); }
  @Access('MANAGER') @Post('plans/:id/host-schools/:schoolId/confirm')
  confirm(@Id() id: string, @Id('schoolId') schoolId: string) { return this.schools.confirm(id, schoolId); }
  @Access('MANAGER') @Post('plans/:id/host-schools/:schoolId/decline')
  decline(@Id() id: string, @Id('schoolId') schoolId: string) { return this.schools.decline(id, schoolId); }
}
