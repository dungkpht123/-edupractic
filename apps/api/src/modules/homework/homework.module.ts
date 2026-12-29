import { Module } from '@nestjs/common';
import { StorageService } from '../evidence/storage.service.ts';
import { HomeworkController } from './homework.controller.ts';
import { HomeworkService } from './homework.service.ts';

@Module({ controllers: [HomeworkController], providers: [HomeworkService, StorageService] })
export class HomeworkModule {}
