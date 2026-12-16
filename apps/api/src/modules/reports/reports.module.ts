import { Module } from '@nestjs/common';
import { CompareController } from './compare.controller.ts';
import { CompareService } from './compare.service.ts';
import { ReportsController } from './reports.controller.ts';
import { ReportsService } from './reports.service.ts';

@Module({ controllers: [ReportsController, CompareController], providers: [ReportsService, CompareService] })
export class ReportsModule {}
