import { Body, Controller, Delete, Get, Patch, Post, Query } from '@nestjs/common';
import { Id, needReason, ReasonDto } from '../../common/dto.ts';
import { Access, EVERYONE, SUPERVISORS } from '../auth/access.ts';
import { JournalDto, JournalExportQuery, JournalQuery, ReviewDto } from './journal.dto.ts';
import { JournalService } from './journal.service.ts';

@Controller()
export class JournalController {
  constructor(private readonly journal: JournalService) {}

  @Access(...EVERYONE) @Get('plans/:id/journal') list(@Id() id: string, @Query() query: JournalQuery) { return this.journal.list(id, query); }
  @Access(...EVERYONE) @Get('plans/:id/journal/export') exportList(@Id() id: string, @Query() query: JournalExportQuery) { return this.journal.exportList(id, query); }

  @Access('STUDENT') @Post('enrollments/:id/journal') create(@Id() id: string, @Body() dto: JournalDto) { return this.journal.create(id, dto); }
  @Access(...EVERYONE) @Get('journal/:id') read(@Id() id: string) { return this.journal.read(id); }
  @Access('STUDENT') @Patch('journal/:id') update(@Id() id: string, @Body() dto: JournalDto) { return this.journal.update(id, dto); }
  @Access('STUDENT') @Delete('journal/:id') remove(@Id() id: string) { return this.journal.remove(id); }
  @Access('STUDENT') @Post('journal/:id/submit') submit(@Id() id: string) { return this.journal.submit(id); }

  @Access(...SUPERVISORS) @Post('journal/:id/confirm') confirm(@Id() id: string, @Body() dto: ReviewDto) { return this.journal.confirm(id, dto.comment); }
  @Access(...SUPERVISORS) @Post('journal/:id/request-revision')
  requestRevision(@Id() id: string, @Body() dto: ReasonDto) { return this.journal.requestRevision(id, needReason(dto)); }
  @Access(...SUPERVISORS) @Post('journal/:id/check') check(@Id() id: string, @Body() dto: ReviewDto) { return this.journal.check(id, dto.comment); }
}
