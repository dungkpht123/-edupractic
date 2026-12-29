import { Controller, Get, Query } from '@nestjs/common';
import { Access } from '../auth/access.ts';
import { HomeworkStatsService } from './homework-stats.service.ts';
import { HomeworkStatsQuery } from './reports.dto.ts';

@Access('LECTURER')
@Controller('reports/homework')
export class HomeworkStatsController {
  constructor(private readonly stats: HomeworkStatsService) {}

  @Get() read(@Query() query: HomeworkStatsQuery) { return this.stats.read(query); }
}
