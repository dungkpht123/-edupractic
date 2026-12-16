import { Body, Controller, Get, Patch, Post, Put, Query } from '@nestjs/common';
import { ExportQuery, Id, needReason, ReasonDto } from '../../common/dto.ts';
import { Access, EVERYONE, STAFF, SUPERVISORS } from '../auth/access.ts';
import { ActivitiesExportQuery, ActivitiesQuery, ActivityDto, AttendanceDto, CreateActivityDto } from './activities.dto.ts';
import { ActivitiesService } from './activities.service.ts';

@Controller()
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}

  @Access(...EVERYONE) @Get('plans/:id/activities') list(@Id() id: string, @Query() query: ActivitiesQuery) { return this.activities.list(id, query); }
  @Access(...EVERYONE) @Get('plans/:id/activities/export') exportList(@Id() id: string, @Query() query: ActivitiesExportQuery) { return this.activities.exportList(id, query); }
  @Access('MANAGER', ...SUPERVISORS) @Post('plans/:id/activities') create(@Id() id: string, @Body() dto: CreateActivityDto) { return this.activities.create(id, dto); }
  @Access(...EVERYONE) @Get('activities/:id') detail(@Id() id: string) { return this.activities.detail(id); }
  @Access('MANAGER', ...SUPERVISORS) @Patch('activities/:id') update(@Id() id: string, @Body() dto: ActivityDto) { return this.activities.update(id, dto); }
  @Access('MANAGER', ...SUPERVISORS) @Post('activities/:id/complete') complete(@Id() id: string) { return this.activities.complete(id); }
  @Access('STUDENT') @Post('activities/:id/check-in') checkIn(@Id() id: string) { return this.activities.checkIn(id); }
  @Access('MANAGER', ...SUPERVISORS) @Post('activities/:id/cancel')
  cancel(@Id() id: string, @Body() dto: ReasonDto) { return this.activities.cancel(id, needReason(dto)); }
  @Access(...STAFF) @Get('activities/:id/attendances') attendance(@Id() id: string) { return this.activities.attendance(id); }
  @Access(...STAFF) @Get('activities/:id/attendances/export') exportAttendance(@Id() id: string, @Query() query: ExportQuery) { return this.activities.exportAttendance(id, query); }
  @Access(...SUPERVISORS) @Put('activities/:id/attendances') saveAttendance(@Id() id: string, @Body() dto: AttendanceDto) { return this.activities.saveAttendance(id, dto); }
}
