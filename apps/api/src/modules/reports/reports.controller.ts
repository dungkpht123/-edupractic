import { Controller, Get, Query } from '@nestjs/common';
import { Id } from '../../common/dto.ts';
import { Access, STAFF } from '../auth/access.ts';
import { ReportsExportQuery } from './reports.dto.ts';
import { ReportsService } from './reports.service.ts';

@Access(...STAFF)
@Controller('plans/:id/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('summary') summary(@Id() id: string) { return this.reports.summary(id); }
  @Get('by-school') bySchool(@Id() id: string) { return this.reports.bySchool(id); }
  @Get('by-group') byGroup(@Id() id: string) { return this.reports.byGroup(id); }
  @Get('export') exportReport(@Id() id: string, @Query() query: ReportsExportQuery) { return this.reports.exportReport(id, query); }
}
