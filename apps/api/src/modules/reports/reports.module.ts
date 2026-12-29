import { Module } from '@nestjs/common';
import { CompareController } from './compare.controller.ts';
import { CompareService } from './compare.service.ts';
import { HomeworkStatsController } from './homework-stats.controller.ts';
import { HomeworkStatsService } from './homework-stats.service.ts';
import { ReportsController } from './reports.controller.ts';
import { ReportsService } from './reports.service.ts';
import { ScoresController } from './scores.controller.ts';
import { ScoresService } from './scores.service.ts';

@Module({ controllers: [ReportsController, CompareController, ScoresController, HomeworkStatsController], providers: [ReportsService, CompareService, ScoresService, HomeworkStatsService] })
export class ReportsModule {}
