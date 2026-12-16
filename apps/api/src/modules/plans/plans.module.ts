import { Module } from '@nestjs/common';
import { StorageService } from '../evidence/storage.service.ts';
import { DirectivesController } from './directives.controller.ts';
import { DirectivesService } from './directives.service.ts';
import { PlanConfigService } from './plan-config.service.ts';
import { PlanStatusService } from './plan-status.service.ts';
import { PlansController } from './plans.controller.ts';
import { PlansService } from './plans.service.ts';

@Module({ controllers: [PlansController, DirectivesController], providers: [PlansService, PlanConfigService, PlanStatusService, DirectivesService, StorageService] })
export class PlansModule {}
