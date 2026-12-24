import { Controller, Get, Query } from '@nestjs/common';
import { Access, OFFICE } from '../auth/access.ts';
import { ScoresExportQuery, ScoresQuery } from './reports.dto.ts';
import { ScoresService } from './scores.service.ts';

@Access(...OFFICE)
@Controller('reports/scores')
export class ScoresController {
  constructor(private readonly scores: ScoresService) {}

  @Get() read(@Query() query: ScoresQuery) { return this.scores.read(query); }
  @Get('export') exportScores(@Query() query: ScoresExportQuery) { return this.scores.exportScores(query); }
}
