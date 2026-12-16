import { Controller, Get, Query } from '@nestjs/common';
import { Access, OFFICE } from '../auth/access.ts';
import { CompareService } from './compare.service.ts';
import { CompareExportQuery, CompareQuery } from './reports.dto.ts';

@Access(...OFFICE)
@Controller('reports/compare')
export class CompareController {
  constructor(private readonly compare: CompareService) {}

  @Get() read(@Query() query: CompareQuery) { return this.compare.read(query); }
  @Get('export') exportReport(@Query() query: CompareExportQuery) { return this.compare.exportReport(query); }
}
