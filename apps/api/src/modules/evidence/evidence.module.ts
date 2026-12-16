import { Module } from '@nestjs/common';
import { EvidenceController } from './evidence.controller.ts';
import { EvidenceService } from './evidence.service.ts';
import { StorageService } from './storage.service.ts';

@Module({ controllers: [EvidenceController], providers: [EvidenceService, StorageService] })
export class EvidenceModule {}
