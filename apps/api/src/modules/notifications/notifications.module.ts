import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.ts';
import { NotificationsService } from './notifications.service.ts';
import { RemindersService } from './reminders.service.ts';

@Module({ controllers: [NotificationsController], providers: [NotificationsService, RemindersService] })
export class NotificationsModule {}
