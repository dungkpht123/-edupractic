import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Id } from '../../common/dto.ts';
import type { Role } from '../../generated/prisma/enums.ts';
import { Access, SUPERVISORS } from '../auth/access.ts';
import { MessageDto, ReadDto, ThreadsQuery } from './messages.dto.ts';
import { MessagesService } from './messages.service.ts';

const TALKERS: Role[] = ['MANAGER', ...SUPERVISORS, 'STUDENT'];

/** A thread has no row of its own: its id is the enrollment or the group that people talk about. */
@Access(...TALKERS)
@Controller()
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Get('plans/:id/threads') threads(@Id() id: string, @Query() query: ThreadsQuery) { return this.messages.threads(id, query); }
  @Get('threads/:id') thread(@Id() id: string) { return this.messages.thread(id); }
  @Post('threads/:id/messages') send(@Id() id: string, @Body() dto: MessageDto) { return this.messages.send(id, dto.content); }
  @Post('threads/:id/read') read(@Id() id: string, @Body() dto: ReadDto) { return this.messages.read(id, dto.until); }
}
