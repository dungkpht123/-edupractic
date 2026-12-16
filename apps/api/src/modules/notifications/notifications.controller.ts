import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { Id } from '../../common/dto.ts';
import type { Role } from '../../generated/prisma/enums.ts';
import { Access, EVERYONE } from '../auth/access.ts';
import { IdsDto, InboxQuery, NotificationDto, OutboxExportQuery, OutboxQuery } from './notifications.dto.ts';
import { NotificationsService } from './notifications.service.ts';

const SENDERS: Role[] = ['MANAGER', 'LECTURER'];
const MAILBOX: Role[] = ['ADMIN', ...EVERYONE];

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Access(...MAILBOX) @Get('inbox') inbox(@Query() query: InboxQuery) { return this.notifications.inbox(query); }
  @Access(...MAILBOX) @Get('unread-count') unreadCount() { return this.notifications.unreadCount(); }
  @Access(...MAILBOX) @Post('read-all') readAll() { return this.notifications.readAll(); }
  @Access(...MAILBOX) @Post('read-selected') readSelected(@Body() dto: IdsDto) { return this.notifications.readSelected(dto.ids); }
  @Access(...MAILBOX) @Post(':id/read') read(@Id() id: string) { return this.notifications.read(id); }

  @Access(...SENDERS) @Get() outbox(@Query() query: OutboxQuery) { return this.notifications.outbox(query); }
  @Access(...SENDERS) @Get('export') exportOutbox(@Query() query: OutboxExportQuery) { return this.notifications.exportOutbox(query); }
  @Access(...SENDERS) @Post() create(@Body() dto: NotificationDto) { return this.notifications.create(dto); }
  @Access(...SENDERS) @Patch(':id') update(@Id() id: string, @Body() dto: NotificationDto) { return this.notifications.update(id, dto); }
  @Access(...SENDERS) @Delete(':id') remove(@Id() id: string) { return this.notifications.remove(id); }
  @Access(...SENDERS) @Post(':id/send') @HttpCode(200) send(@Id() id: string) { return this.notifications.send(id); }
  @Access(...SENDERS) @Get(':id/recipients') recipients(@Id() id: string) { return this.notifications.recipients(id); }
}
