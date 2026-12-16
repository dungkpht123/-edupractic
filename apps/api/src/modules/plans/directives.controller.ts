import { Body, Controller, Get, Post } from '@nestjs/common';
import { Id } from '../../common/dto.ts';
import { Access, OFFICE } from '../auth/access.ts';
import { DirectivesService } from './directives.service.ts';
import { AnswerDto, DirectiveDto } from './plans.dto.ts';

@Controller()
export class DirectivesController {
  constructor(private readonly directives: DirectivesService) {}

  @Access(...OFFICE) @Get('plans/:id/directives') list(@Id() id: string) { return this.directives.list(id); }
  @Access('LEADER') @Post('plans/:id/directives') create(@Id() id: string, @Body() dto: DirectiveDto) { return this.directives.create(id, dto); }
  @Access('MANAGER') @Post('directives/:id/answer') answer(@Id() id: string, @Body() dto: AnswerDto) { return this.directives.answer(id, dto.answer); }
}
