import { Body, Controller, Delete, Get, Patch, Post, Query } from '@nestjs/common';
import { Id } from '../../common/dto.ts';
import { Access, EVERYONE, STAFF, SUPERVISORS } from '../auth/access.ts';
import { FeedbackDto, FeedbackExportQuery, FeedbackQuery } from './feedback.dto.ts';
import { FeedbackService } from './feedback.service.ts';

@Controller()
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Access(...STAFF) @Get('plans/:id/feedbacks') list(@Id() id: string, @Query() query: FeedbackQuery) { return this.feedback.list(id, query); }
  @Access(...STAFF) @Get('plans/:id/feedbacks/export') exportList(@Id() id: string, @Query() query: FeedbackExportQuery) { return this.feedback.exportList(id, query); }
  @Access(...EVERYONE) @Get('enrollments/:id/feedbacks') ofStudent(@Id() id: string) { return this.feedback.ofStudent(id); }
  @Access(...SUPERVISORS) @Post('enrollments/:id/feedbacks') create(@Id() id: string, @Body() dto: FeedbackDto) { return this.feedback.create(id, dto); }
  @Access(...SUPERVISORS) @Patch('feedbacks/:id') update(@Id() id: string, @Body() dto: FeedbackDto) { return this.feedback.update(id, dto); }
  @Access(...SUPERVISORS) @Delete('feedbacks/:id') remove(@Id() id: string) { return this.feedback.remove(id); }
  @Access(...SUPERVISORS) @Post('feedbacks/:id/send') send(@Id() id: string) { return this.feedback.send(id); }
}
