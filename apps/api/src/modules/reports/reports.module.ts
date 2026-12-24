import { Module } from '@nestjs/common';
import { CompareController } from './compare.controller.ts';
import { CompareService } from './compare.service.ts';
import { ReportsController } from './reports.controller.ts';
import { ReportsService } from './reports.service.ts';
import { ScoresController } from './scores.controller.ts';
import { ScoresService } from './scores.service.ts';

@Module({ controllers: [ReportsController, CompareController, ScoresController], providers: [ReportsService, CompareService, ScoresService] })
export class ReportsModule {}
