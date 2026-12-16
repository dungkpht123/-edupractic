import { Body, Controller, Delete, Get, Post, Query } from '@nestjs/common';
import { Id, needReason, ReasonDto } from '../../common/dto.ts';
import { Access, EVERYONE, STAFF } from '../auth/access.ts';
import { EnrollDto, EnrollmentsExportQuery, EnrollmentsQuery } from './enrollments.dto.ts';
import { EnrollmentsService } from './enrollments.service.ts';

@Controller()
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Access(...STAFF) @Get('plans/:id/enrollments') list(@Id() id: string, @Query() query: EnrollmentsQuery) { return this.enrollments.list(id, query); }
  @Access(...STAFF) @Get('plans/:id/enrollments/export') exportList(@Id() id: string, @Query() query: EnrollmentsExportQuery) { return this.enrollments.exportList(id, query); }
  @Access('MANAGER') @Post('plans/:id/enrollments') enroll(@Id() id: string, @Body() dto: EnrollDto) { return this.enrollments.enroll(id, dto); }
  @Access(...EVERYONE) @Get('enrollments/:id') detail(@Id() id: string) { return this.enrollments.detail(id); }
  @Access('MANAGER') @Delete('enrollments/:id') remove(@Id() id: string) { return this.enrollments.remove(id); }
  @Access('MANAGER') @Post('enrollments/:id/confirm') confirm(@Id() id: string) { return this.enrollments.confirm(id); }
  @Access('MANAGER') @Post('enrollments/:id/withdraw')
  withdraw(@Id() id: string, @Body() dto: ReasonDto) { return this.enrollments.withdraw(id, needReason(dto)); }
}
