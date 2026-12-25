import { Body, Controller, Get, HttpCode, Post, Put, Query } from '@nestjs/common';
import { Id, needReason, ReasonDto } from '../../common/dto.ts';
import { Access, EVERYONE, OFFICE, SUPERVISORS } from '../auth/access.ts';
import { EvaluationKindQuery, EvaluationsExportQuery, EvaluationsQuery, ProposalDto, ResultsExportQuery, ResultsQuery, ScoresDto } from './evaluation.dto.ts';
import { EvaluationService } from './evaluation.service.ts';
import { ProposalsService } from './proposals.service.ts';
import { ResultsService } from './results.service.ts';

@Controller()
export class EvaluationController {
  constructor(
    private readonly evaluation: EvaluationService,
    private readonly proposals: ProposalsService,
    private readonly results: ResultsService,
  ) {}

  @Access(...SUPERVISORS) @Get('plans/:id/evaluations') forms(@Id() id: string, @Query() query: EvaluationsQuery) { return this.evaluation.list(id, query); }
  @Access(...SUPERVISORS) @Get('plans/:id/evaluations/export') exportForms(@Id() id: string, @Query() query: EvaluationsExportQuery) { return this.evaluation.exportList(id, query); }
  @Access(...SUPERVISORS) @Get('enrollments/:id/evaluation') form(@Id() id: string, @Query() query: EvaluationKindQuery) { return this.evaluation.form(id, query.kind); }
  @Access(...SUPERVISORS) @Put('enrollments/:id/evaluation') save(@Id() id: string, @Body() dto: ScoresDto) { return this.evaluation.save(id, dto); }
  @Access(...SUPERVISORS) @Post('enrollments/:id/evaluation/submit') submit(@Id() id: string, @Body() dto: ScoresDto) { return this.evaluation.submit(id, dto); }
  @Access('MANAGER') @Post('evaluations/:id/reopen')
  reopenForm(@Id() id: string, @Body() dto: ReasonDto) { return this.evaluation.reopen(id, needReason(dto)); }

  @Access(...OFFICE, 'LECTURER') @Get('enrollments/:id/proposal') proposal(@Id() id: string) { return this.proposals.form(id); }
  @Access('LECTURER') @Put('enrollments/:id/proposal') propose(@Id() id: string, @Body() dto: ProposalDto) { return this.proposals.save(id, dto); }

  @Access(...OFFICE) @Get('plans/:id/results') list(@Id() id: string, @Query() query: ResultsQuery) { return this.results.list(id, query); }
  @Access(...OFFICE) @Get('plans/:id/results/export') exportList(@Id() id: string, @Query() query: ResultsExportQuery) { return this.results.exportList(id, query); }
  @Access('MANAGER') @Post('plans/:id/results/aggregate') @HttpCode(200) aggregate(@Id() id: string) { return this.results.aggregate(id); }
  @Access('MANAGER') @Post('plans/:id/results/publish') @HttpCode(200) publish(@Id() id: string) { return this.results.publish(id); }
  @Access(...EVERYONE) @Get('enrollments/:id/result') ofStudent(@Id() id: string) { return this.results.ofStudent(id); }
  @Access('MANAGER') @Post('enrollments/:id/result/reopen')
  reopenResult(@Id() id: string, @Body() dto: ReasonDto) { return this.results.reopen(id, needReason(dto)); }
}
