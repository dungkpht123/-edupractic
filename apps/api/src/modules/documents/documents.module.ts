import { Module } from '@nestjs/common';
import { StorageService } from '../evidence/storage.service.ts';
import { DocumentsController } from './documents.controller.ts';
import { DocumentsService } from './documents.service.ts';

@Module({ controllers: [DocumentsController], providers: [DocumentsService, StorageService] })
export class DocumentsModule {}
