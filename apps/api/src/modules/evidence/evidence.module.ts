import { Module } from '@nestjs/common';
import { ClosuresService } from './closures.service.ts';
import { EvidenceController } from './evidence.controller.ts';
import { EvidenceService } from './evidence.service.ts';
import { StorageService } from './storage.service.ts';

@Module({ controllers: [EvidenceController], providers: [EvidenceService, ClosuresService, StorageService] })
export class EvidenceModule {}
