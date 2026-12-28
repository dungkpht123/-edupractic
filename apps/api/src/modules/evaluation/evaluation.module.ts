import { Module } from '@nestjs/common';
import { EvaluationController } from './evaluation.controller.ts';
import { EvaluationService } from './evaluation.service.ts';
import { ResultsService } from './results.service.ts';

@Module({ controllers: [EvaluationController], providers: [EvaluationService, ResultsService] })
export class EvaluationModule {}
