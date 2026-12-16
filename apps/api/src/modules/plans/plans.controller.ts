import { Body, Controller, Delete, Get, Patch, Post, Put, Query } from '@nestjs/common';
import { Id, needReason, ReasonDto } from '../../common/dto.ts';
import { Access, EVERYONE, OFFICE, STAFF } from '../auth/access.ts';
import { PlanConfigService } from './plan-config.service.ts';
import { PlanStatusService } from './plan-status.service.ts';
import { EvaluationConfigDto, PlanDto, PlansExportQuery, PlansQuery, RequirementDto } from './plans.dto.ts';
import { PlansService } from './plans.service.ts';

@Controller()
export class PlansController {
  constructor(
    private readonly plans: PlansService,
    private readonly settings: PlanConfigService,
    private readonly status: PlanStatusService,
  ) {}

  @Access(...EVERYONE) @Get('plans') list(@Query() query: PlansQuery) { return this.plans.list(query); }
  @Access(...EVERYONE) @Get('plans/export') exportList(@Query() query: PlansExportQuery) { return this.plans.exportList(query); }
  @Access('MANAGER') @Post('plans') create(@Body() dto: PlanDto) { return this.plans.create(dto); }
  @Access(...EVERYONE) @Get('plans/:id') detail(@Id() id: string) { return this.plans.detail(id); }
  @Access('MANAGER') @Patch('plans/:id') update(@Id() id: string, @Body() dto: PlanDto) { return this.plans.update(id, dto); }
  @Access('MANAGER') @Delete('plans/:id') remove(@Id() id: string) { return this.plans.remove(id); }
  @Access(...OFFICE) @Get('plans/:id/history') history(@Id() id: string) { return this.plans.history(id); }

  @Access(...STAFF) @Get('plans/:id/evaluation-config') evaluation(@Id() id: string) { return this.settings.evaluation(id); }
  @Access('MANAGER') @Put('plans/:id/evaluation-config')
  saveEvaluation(@Id() id: string, @Body() dto: EvaluationConfigDto) { return this.settings.saveEvaluation(id, dto); }
  @Access(...EVERYONE) @Get('plans/:id/requirements') requirements(@Id() id: string) { return this.settings.requirements(id); }
  @Access('MANAGER') @Post('plans/:id/requirements')
  addRequirement(@Id() id: string, @Body() dto: RequirementDto) { return this.settings.addRequirement(id, dto); }
  @Access('MANAGER') @Patch('requirements/:id')
  updateRequirement(@Id() id: string, @Body() dto: RequirementDto) { return this.settings.updateRequirement(id, dto); }
  @Access('MANAGER') @Delete('requirements/:id') removeRequirement(@Id() id: string) { return this.settings.removeRequirement(id); }

  @Access(...OFFICE) @Get('plans/:id/readiness') readiness(@Id() id: string) { return this.status.readiness(id); }
  @Access('MANAGER') @Post('plans/:id/submit') submit(@Id() id: string) { return this.status.submit(id); }
  @Access('LEADER') @Post('plans/:id/approve') approve(@Id() id: string) { return this.status.approve(id); }
  @Access('LEADER') @Post('plans/:id/return') return(@Id() id: string, @Body() dto: ReasonDto) { return this.status.return(id, needReason(dto)); }
  @Access('MANAGER') @Post('plans/:id/publish') publish(@Id() id: string) { return this.status.publish(id); }
  @Access('MANAGER') @Post('plans/:id/close') close(@Id() id: string) { return this.status.close(id); }
  @Access('LEADER') @Post('plans/:id/cancel') cancel(@Id() id: string, @Body() dto: ReasonDto) { return this.status.cancel(id, needReason(dto)); }
}
