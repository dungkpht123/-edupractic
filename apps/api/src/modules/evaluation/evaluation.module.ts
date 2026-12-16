import { Module } from '@nestjs/common';
import { EvaluationController } from './evaluation.controller.ts';
import { EvaluationService } from './evaluation.service.ts';
import { ProposalsService } from './proposals.service.ts';
import { ResultsService } from './results.service.ts';

@Module({ controllers: [EvaluationController], providers: [EvaluationService, ProposalsService, ResultsService] })
export class EvaluationModule {}
